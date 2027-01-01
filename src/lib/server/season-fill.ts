import { castOrder } from "@/lib/game/cast-order.js";
import { after } from "next/server";
import { ensureSeasonRulebook } from "@db/rulebooks.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import { showWords } from "@/lib/game/show-words";
import { CAST_ASKED_FROM, EXPECT_MS, FILL_STEPS, stepAction, stepsShown, tileIn, tileState, type FillFacts, type FillStep, type StepState, type TileState } from "@/lib/season-fill";
import { askBotStatus, tellBotClock } from "./ask-bot";
import { SHOWN } from "./came-in";
import { isUuid, type SessionUser } from "./auth-helpers";
import { pool, HttpError } from "./db";
import { askedOut, CARRIES_ON, heldNow, sharedIsnt } from "./newcomers";
import { gamesOn } from "./desk-cast";
import { castByItself, castPastedByItself, castQuestion } from "./desk-cast-page";
import { mayFill, pasteRecaps, recapPromptFor, recapsByItself, recapsMissing } from "./episode-recaps";
import { autoMake, castAtOnce, makeAwards, makePrompt, pasteMake } from "./make-game";
import { fillAwardFacts, factsDue } from "./award-facts";
import { askAwards, awardAskDue } from "./award-asks";
import { askWinners, winnersDue } from "./award-night";
import { askNominees, dueOn, nomineesIn, nomineesPrompt, NOT_OUT, pasteNominees, readNominations, seasonsToName } from "./awards";
import { nextAsk, waitsLine } from "@/lib/game/awards/due.js";
import { easternDay } from "@/lib/game/tv-listings";
import { notifyReady } from "./push-events";
import { askResults, notFound, resultsResearch } from "./research-asks";
import { isTvmaze } from "./listings";
import { latestEnded, seasonSchedules } from "./schedule";
import { fillCastPhotos } from "./show-art";
import { seasonHeaders } from "./show-space";

// Getting it ready (docs/PLAN-getting-it-ready.md, db/migrations/0160): a season someone adds gets ready by itself, in order:
//   rules     how it's played: a show that's a game plays by its rulebook (ensureSeasonRulebook, no bot); a brand-new show is made
//             a game by our bot (make-game.ts autoMake: how it works, then who's in it), applied when our check passes, else asked
//             again, told what was wrong; only then does it wait for a person in Make it a game. A scripted show's characters are
//             there before any of it, from the listing;
//   cast      who's in it, for a show that's a game with nobody in this season's cast and no game on it (desk-cast-page.ts
//             castByItself: our bot's answer, sent);
//   nominees  who's nominated, for an award show (awards.ts): its own page first, which asks nobody, then our question, asked by our
//             bot even when the page had the list (only its answer knows what's likely, and the order people care about). Not
//             announced yet is an answer: the job's done, says so (`waits`), and the clock asks again on the day (askNamesAgain);
//   episodes  each aired episode's results queued when they're ours to look up (research-asks.ts: one at a time on the bot's
//             clock), then what happened in each (episode-recaps.ts: one ask), unless whoever added it switched them off.
// What's done is read from the data each time (season-fill.ts in lib, stepAction); the row is the job: the step it's on, the ask
// going now, tries at this step. Runs: after Add's answer (POST .../fill start), the page that's open when a run stopped partway
// (POST go), and the bot's clock (cron/bot-research: one due job a call, when no research run is due), which also fills seasons
// nobody has open. Our bot only: never the site's paid keys (docs/HOSTING.md, paid services contained).

import { pasteScoresByItself, rulebookPrompt, scoreRulebookByItself } from "./desk-rulebooks";
import { seasonTail } from "@/lib/game/season-name.js";
const ASK_STALE_MS = 6 * 60_000;
const BUDGET_MS = 280_000;
/** A step that asks our bot isn't started with less than this left: the next run carries on. */
const STEP_NEEDS_MS = 100_000;
/** Tries at one step before it stops (Try again starts it over). */
const TRIES = 3;
const RETRY_MS = 3 * 60_000;
/** The bot was away: look again after this. */
const AWAY_MS = 2 * 60_000;
/** Whoever added it is new, and there's no more for new people today (newcomers.ts): looked at again after this. */
const TOMORROW_MS = 60 * 60_000;
/** A run that stopped between steps (out of time, or waiting on someone's ask): carried on after this. */
const CARRY_MS = 30_000;

const AWAY = "Our bot's away right now. It carries on when it's back.";
/** Nothing's left of its allowance (bot-month.ts): looked at again after this, or by the clock when there is. */
const SPENT_MS = 60 * 60_000;
const isSpent = (message: string | null) => !!message?.startsWith("That’s all our bot can do for now.");
const NEEDS_LOOK = "ChatGPT's answer needs a look before it's a game.";
/** When this release started: whatever was waiting for a look from before it is tried once more by it, since its check, or what it asks, may be another one now. */
const STARTED = new Date();
/** A season that hasn't started, whose people nobody could find: they haven't been announced. The job's done as far as it can be, and the clock
 *  asks again every few days until they are, or it starts. Nobody's told either time. */
const NOT_SAID = "Who's in it hasn't been announced yet.";
const SAID_AGAIN_DAYS = 3;

interface FillRow {
  season_id: string;
  started_by: string | null;
  episodes: boolean;
  step: FillStep | null;
  tries: number;
  asking_at: Date | null;
  tried_at: Date | null;
  message: string | null;
  stuck_at: Date | null;
  done_at: Date | null;
  created_at: Date;
  updated_at: Date;
  /** When the step it's on began (0161: the call sheet's estimate). */
  step_at: Date | null;
  /** When whoever added it was told it's all in (0161). */
  told_at: Date | null;
}

const rowOf = async (seasonId: string): Promise<FillRow | null> => (await pool.query<FillRow>("SELECT * FROM season_fills WHERE season_id = $1", [seasonId])).rows[0] ?? null;
const askingNow = (r: FillRow, now = Date.now()) => !!r.asking_at && now - r.asking_at.getTime() < ASK_STALE_MS;

/** When an open job should run again (null: running now, or not open). */
function dueAt(r: FillRow): Date | null {
  if (r.done_at || r.stuck_at || askingNow(r)) return null;
  if (!r.tried_at) return r.created_at;
  const wait = r.message === AWAY ? AWAY_MS : r.message === CARRIES_ON ? TOMORROW_MS : isSpent(r.message) ? SPENT_MS : r.tries > 0 ? RETRY_MS : CARRY_MS;
  return new Date(r.tried_at.getTime() + wait);
}

async function factsOf(seasonId: string, row: Pick<FillRow, "episodes">): Promise<FillFacts & { aired: number }> {
  const { rows } = await pool.query(
    `SELECT s.kind, s.set_up_at IS NOT NULL AS set_up, ss.rulebook_id IS NOT NULL AS has_rulebook,
            (SELECT r.provenance->>'ladderAt' FROM rulebooks r WHERE r.id = ss.rulebook_id) IS NOT NULL AS scored,
            (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS cast,
            ss.status = 'upcoming' AS coming, (ss.premiere_date - current_date)::int AS starts_in
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
    [seasonId]
  );
  if (!rows[0]) throw new HttpError(404, "Season not found");
  const r = rows[0];
  const [games, missing, results, schedules, nominees] = await Promise.all([gamesOn(seasonId), recapsMissing(seasonId), resultsResearch(seasonId), seasonSchedules([seasonId]), r.kind === "awards" ? nomineesIn(seasonId) : undefined]);
  const theirs = r.coming && !r.cast && games ? await gamesWithPeople(seasonId) : games;
  return {
    kind: r.kind,
    setUp: r.set_up,
    hasRulebook: r.has_rulebook,
    scored: r.scored,
    cast: r.cast,
    games: theirs,
    startsIn: r.coming ? (r.starts_in ?? Infinity) : null,
    episodes: row.episodes,
    nominees,
    recapsMissing: missing.length,
    resultsMissing: results?.missing.length ?? 0,
    aired: latestEnded(schedules.get(seasonId)),
  };
}

// The bot's health, asked at most every 20 s (pages poll while a job's going). A check's stand-in listings with no stand-in bot
// never reach the real one (as add-show.ts keeps them from the real ESPN): it's away.
let health: { at: number; available: boolean } | null = null;
async function botUp(bot: string | undefined, base: string): Promise<boolean> {
  if (bot) return (await askBotStatus({ bot })).available;
  if (!isTvmaze(base)) return false;
  if (health && Date.now() - health.at < 20_000) return health.available;
  const { available } = await askBotStatus();
  health = { at: Date.now(), available };
  return available;
}

/** Games on a season with somebody in them already. */
export const gamesWithPeople = async (seasonId: string): Promise<number> =>
  (
    await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM leagues l JOIN show_seasons ss ON ss.id = $1 JOIN shows s ON s.id = ss.show_id
        WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text
          AND jsonb_array_length(COALESCE(l.state->'castaways', '[]'::jsonb)) > 0`,
      [seasonId]
    )
  ).rows[0].n;

interface RunOpts {
  base: string;
  bot?: string;
  budgetMs?: number;
}

/** One step's work: on to the next, stop this run (the next carries on), or wait for a person. A failed ask throws. `ask`
 *  false: our bot's away, so only what needs none (what's been pasted goes in; anything else waits). */
async function doStep(step: FillStep, row: FillRow, f: FillFacts, o: RunOpts, left: () => number, ask = true): Promise<"next" | "stop" | "needs" | "waits"> {
  const by = row.started_by;
  if (step === "rules") {
    if (f.setUp) {
      // Its rulebook is made as any game's would be later on: one that can't be made here never holds the cast back.
      await ensureSeasonRulebook(pool, row.season_id).catch((e: unknown) => console.error("[season-fill] rulebook:", row.season_id, e));
      return "next";
    }
    if (f.kind === "awards") {
      await makeAwards(row.season_id);
      return "next";
    }
    if (!by) return "needs";
    // Who's in it, where the listing knows: there from the start, whatever becomes of the rest.
    if (!f.cast && (await castAtOnce(row.season_id, o.base).catch((e) => (console.error("[season-fill] cast at once:", row.season_id, e), 0)))) await photos(row.season_id, o.base);
    const made = await autoMake(by, row.season_id, o.base, o.bot, { ask, again: row.tries + 1 < TRIES });
    if (made === "done") await photos(row.season_id, o.base);
    return made === "done" ? "next" : made === "needs" ? "needs" : "stop";
  }
  if (step === "scores") {
    // Every moment priced on the ladder, applied by itself: nobody plays it yet (docs/PLAN-rulebook-research.md).
    if (!ask) return "stop";
    if (!by) return "needs";
    const rb = await rulebookIdOf(row.season_id);
    if (!rb) return "next";
    await scoreRulebookByItself(rb, by, o.bot, left() - 5_000);
    return "next";
  }
  if (step === "cast") {
    if (!ask) return "stop";
    if (!by) return "needs";
    await castByItself(row.season_id, { id: by } as SessionUser, o.bot, left() - 5_000, o.base);
    await photos(row.season_id, o.base);
    return "next";
  }
  if (step === "nominees") {
    // A page that isn't there, or doesn't answer, is only one voice fewer: it never throws.
    const listed = (await readNominations(row.season_id)) || f.nominees === "listed";
    if (stepAction(step, f) === "now") return listed ? "next" : "waits";
    // With the list in, nobody waits for the rest: the clock asks again in a few days (askNamesAgain).
    if (!ask) return listed ? "next" : "stop";
    try {
      const { out } = await askNominees(row.season_id, by, { bot: o.bot, budgetMs: left() - 5_000 });
      return out || listed ? "next" : "waits";
    } catch (e) {
      if (!listed) throw e;
      console.error("[season-fill] nominees:", row.season_id, e);
      return "next";
    }
  }
  // The results first (queued: the bot's clock asks them one at a time), then what happened, in one ask.
  // Quiet: one notification when everything's in (tellReady), not one an episode.
  if (f.resultsMissing > 0 && by) await askResults(by, row.season_id, new Date(), { quiet: true }).catch((e) => console.error("[season-fill] results:", row.season_id, e));
  if (f.recapsMissing > 0) {
    if (!ask) return "stop";
    const filled = await recapsByItself(row.season_id, by, o.bot, left() - 5_000);
    // Someone's own ask is going: theirs fills them in, and the next run sees it.
    if (filled === null) return "stop";
  }
  return "next";
}

const rulebookIdOf = async (seasonId: string): Promise<string | null> => (await pool.query("SELECT rulebook_id FROM show_seasons WHERE id = $1", [seasonId])).rows[0]?.rulebook_id ?? null;

/** The cast's photos, looked up before its step is checked (the user, 2026-11-01: a check with one photo of 30 read as done). What
 *  the credits don't have stays the person's initial; it never holds the job up. */
async function photos(seasonId: string, base: string): Promise<void> {
  await fillCastPhotos(seasonId, base).catch((e) => console.error("[season-fill] photos:", seasonId, e));
}

/**
 * The job's done, and no episode's results still have their turn to come: whoever added it is told, once (notifyReady), in place of a
 * notification an episode, how many are in. One our bot couldn't find comes in later, by itself (watched-results.ts), with no more said.
 * Called as a run ends and as each asked episode's run ends (cron/bot-research).
 */
export async function tellReady(seasonId: string): Promise<void> {
  const { rows } = await pool.query(
    `UPDATE season_fills f SET told_at = now()
      WHERE f.season_id = $1 AND f.done_at IS NOT NULL AND f.told_at IS NULL AND f.started_by IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM research_asks a WHERE a.season_id = f.season_id AND a.done_at IS NULL)
      RETURNING f.started_by, f.episodes`,
    [seasonId]
  );
  if (!rows[0]) return;
  const episodes = rows[0].episodes ? (await fillState(seasonId)).episodes : [];
  notifyReady({ userId: rows[0].started_by, seasonId, episodes: episodes.length, full: episodes.filter((e) => e.in).length });
}

/** Every job that's all in and nobody's been told about (an episode given up after its tries ends without its own run's call):
 *  the bot clock's sweep, each call. */
export async function tellAllReady(): Promise<void> {
  const { rows } = await pool.query(
    `SELECT f.season_id FROM season_fills f
      WHERE f.done_at IS NOT NULL AND f.told_at IS NULL AND f.started_by IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM research_asks a WHERE a.season_id = f.season_id AND a.done_at IS NULL)`
  );
  for (const r of rows) await tellReady(r.season_id);
}

/** Run the job as far as the time allows: each step in turn, skipping what's there. Never throws. */
async function run(seasonId: string, o: RunOpts): Promise<void> {
  const t0 = Date.now();
  const left = () => (o.budgetMs ?? BUDGET_MS) - (Date.now() - t0);
  const { rows } = await pool.query<FillRow>(
    `UPDATE season_fills SET asking_at = now(), step_at = COALESCE(step_at, now()), updated_at = now()
      WHERE season_id = $1 AND done_at IS NULL AND stuck_at IS NULL AND (asking_at IS NULL OR asking_at < now() - make_interval(secs => $2))
      RETURNING *`,
    [seasonId, ASK_STALE_MS / 1000]
  );
  let row = rows[0];
  if (!row) return;
  let awards = false;
  const set = (fields: string, values: unknown[] = []) =>
    pool.query<FillRow>(`UPDATE season_fills SET ${fields}, updated_at = now() WHERE season_id = $1 RETURNING *`, [seasonId, ...values]);
  try {
    for (;;) {
      const step = row.step ?? "rules";
      const f = await factsOf(seasonId, row);
      awards = f.kind === "awards";
      const action = stepAction(step, f);
      // Our bot's away (or there's no time left for an ask): what's been pasted still goes in, and the rest waits, saying so.
      const enough = action === "bot" && (await askedOut(row.started_by));
      const ask = action !== "bot" || (!enough && left() >= STEP_NEEDS_MS && (await botUp(o.bot, o.base)));
      if (action !== "skip") {
        let outcome: Awaited<ReturnType<typeof doStep>>;
        try {
          outcome = await doStep(step, row, f, o, left, ask);
        } catch (e) {
          const message = (e instanceof Error ? e.message : "ChatGPT didn't answer").slice(0, 300);
          console.error("[season-fill]", seasonId, step, message);
          // Refused for want of any allowance isn't a try: it waits, and says so. (By its words: Make it a game keeps an ask's failure as them.)
          if (isSpent(message)) return void (await set("message = $2", [message]));
          if (step === "cast" && f.startsIn !== null && row.tries + 1 >= TRIES) {
            await set("tries = 0, message = $2, done_at = now(), told_at = COALESCE(told_at, now())", [NOT_SAID]);
            return;
          }
          await set(`tries = tries + 1, message = $2, stuck_at = CASE WHEN tries + 1 >= $3 THEN now() END`, [message, TRIES]);
          return;
        }
        if (outcome === "stop") return void (await set("message = $2", [ask ? null : enough ? CARRIES_ON : left() < STEP_NEEDS_MS ? null : AWAY]));
        // Nobody's been named yet: as far as it can go for now. Nobody's told it's ready.
        if (outcome === "waits") return void (await set("step = NULL, tries = 0, message = $2, done_at = now(), told_at = COALESCE(told_at, now())", [NOT_OUT]));
        if (outcome === "needs") return void (await set("message = $2, stuck_at = now()", [NEEDS_LOOK]));
      }
      const next = FILL_STEPS[FILL_STEPS.indexOf(step) + 1] ?? null;
      row = (await set(`step = $2, step_at = now(), tries = 0, message = NULL, done_at = CASE WHEN $2::text IS NULL THEN now() END`, [next])).rows[0];
      if (row.done_at) return;
    }
  } catch (e) {
    console.error("[season-fill] run:", seasonId, e);
  } finally {
    const { rows: after_ } = await set("asking_at = NULL, tried_at = now()").catch(() => ({ rows: [] as FillRow[] }));
    // Not done: the bot's clock is told when to call again (production only), so nobody needs to have the page open.
    const due = after_[0] ? dueAt(after_[0]) : null;
    if (due) await tellBotClock(due).catch(() => undefined);
    await tellReady(seasonId).catch((e) => console.error("[season-fill] tell:", seasonId, e));
    // Nominees' pictures, trailers and the rest, after it's said to be in: nobody waits for them, and what this run has no time for the clock does.
    if (awards && left() > 20_000) await fillAwardFacts(seasonId, { budgetMs: left() - 10_000 }).catch((e) => console.error("[season-fill] nominees' facts:", seasonId, e));
  }
}

// ---------- what the page reads ----------

export interface FillState {
  seasonId: string;
  /** "The Challenge 42", its art and its words, so the call sheet stands on its own (Add a show's, before any show read). */
  label: string;
  artUrl: string | null;
  backdropUrl: string | null;
  words: { people: string; episode: string; episodes: string };
  /** No job: nothing to get ready (or it was all here already). Going: still getting it; results still coming in count. */
  status: "none" | "going" | "stuck" | "done";
  /** A step is being worked on right now. */
  asking: boolean;
  /** The page that's open should carry it on (POST go): it's due, and nothing's running it. */
  due: boolean;
  /** Our bot isn't answering: it carries on when it's back. Or it's done all it can today for somebody new, and `message` says so. */
  away: boolean;
  /** The step it's on (a brand-new show's cast, while Make it a game asks for it, counts as the cast's). */
  step: FillStep | null;
  steps: { key: FillStep; state: StepState }[];
  /** The cast once it's in. */
  cast: { count: number; faces: { name: string; photo: string | null }[] };
  /** Each aired episode's tile, when the episodes are looked up, and whether it's in (lib/season-fill.ts tileIn). */
  episodes: { number: number; state: TileState; in: boolean }[];
  message: string | null;
  /** An award show whose nominees aren't in: when they will be, in words. Its question can be pasted all the same. */
  waits: string | null;
  /** A brand-new show's answer needs a person: Make it a game shows the review. */
  needsLook: boolean;
  /** The step shown, as it's going: when it began (the call sheet's estimate, lib/season-fill.ts stepShare) and what it usually
   *  takes; `phase` "photos" once the cast is in and its photos are being looked up. */
  since: string | null;
  expectMs: number | null;
  phase: "photos" | null;
  /** The episodes' results still to come (each on the bot's clock, RESULT_MS), and the one being looked up now with how far its
   *  answer has got (0 to 1; null while it hasn't said). */
  resultsLeft: number;
  now: { episode: number; share: number | null } | null;
  /** Changes when anything here does. */
  v: string;
}

/** The job's state, for the page (no follow needed to read it: it says nothing that isn't public). */
export async function fillState(seasonId: string): Promise<FillState> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [row, headers] = await Promise.all([rowOf(seasonId), seasonHeaders([seasonId])]);
  const h = headers.get(seasonId);
  if (!h) throw new HttpError(404, "Season not found");
  const w = showWords(h.show.terms);
  const show = {
    label: `${h.show.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || h.show.name}${seasonTail(h)}`,
    artUrl: h.show.artUrl,
    backdropUrl: h.show.backdropUrl,
    words: { people: w.people, episode: w.episode, episodes: w.episodes },
  };
  const none: FillState = { seasonId, ...show, status: "none", asking: false, due: false, away: false, step: null, steps: [], cast: { count: 0, faces: [] }, episodes: [], message: null, waits: null, needsLook: false, since: null, expectMs: null, phase: null, resultsLeft: 0, now: null, v: "none" };
  if (!row) return none;
  const [f, { rows: cast }, { rows: sums }, { rows: recapAsk }, results, lost] = await Promise.all([
    factsOf(seasonId, row),
    // (Anybody may look, however far they are: nobody who only comes in partway.)
    pool.query(`SELECT name, photo_url FROM season_cast c WHERE season_id = $1 AND ${SHOWN("c", "1")} ORDER BY ${castOrder()}`, [seasonId]),
    pool.query("SELECT number FROM season_episodes WHERE season_id = $1 AND summary IS NOT NULL", [seasonId]),
    pool.query("SELECT asking_at FROM episode_fills WHERE season_id = $1", [seasonId]),
    resultsResearch(seasonId),
    notFound(seasonId),
  ]);
  const summed = new Set(sums.map((s) => s.number as number));
  const recapAsking = !!recapAsk[0]?.asking_at && Date.now() - new Date(recapAsk[0].asking_at).getTime() < ASK_STALE_MS;
  const asks = new Map((results?.asked ?? []).map((a) => [a.episode, a.status]));
  const step = await shownStep(row, f);
  const settled = !!row.done_at || !!row.stuck_at;
  const tiles = f.episodes
    ? Array.from({ length: f.aired }, (_, i) => i + 1).map((n) => {
        const state = tileState({
          summary: summed.has(n),
          recapAsking,
          results: !!results,
          ask: results?.now?.episode === n ? "asking" : (asks.get(n) ?? null),
          settled,
        });
        return { number: n, state, in: tileIn(state, { results: !!results, notFound: lost.includes(n) }) };
      })
    : [];
  const resultsGoing = [...asks.values()].some((s) => s === "waiting" || s === "asking");
  const status: FillState["status"] = row.stuck_at ? "stuck" : !row.done_at || resultsGoing ? "going" : "done";
  const waits = f.kind === "awards" && row.done_at && f.nominees === "none" && f.startsIn !== null ? waitsLine(await dueOn(seasonId), easternDay(new Date())) : null;
  const shown = stepsShown(f, f.aired);
  const at = step ? FILL_STEPS.indexOf(step) : FILL_STEPS.length;
  const steps = shown.map((key) => {
    const i = FILL_STEPS.indexOf(key);
    const state: StepState =
      key === "nominees" && waits ? "next" : key === "episodes" && status === "going" && resultsGoing && !step ? "working" : i < at ? "done" : i > at ? "next" : row.stuck_at ? "stuck" : "working";
    return { key, state };
  });
  const asking = askingNow(row);
  const away = status === "going" && !asking && (row.message === AWAY || row.message === CARRIES_ON || isSpent(row.message));
  const due = dueAt(row);
  // When the step shown began: a brand-new show's cast (Make it a game's second ask) from when its first answer came in, the
  // photos from when the cast did, else the step's own start.
  const phase = step === "cast" && cast.length > 0 ? "photos" : null;
  let since = row.step_at;
  if (phase) {
    const { rows: s } = await pool.query("SELECT cast_approved_at FROM show_seasons WHERE id = $1", [seasonId]);
    since = s[0]?.cast_approved_at ?? since;
  } else if (step === "cast" && !f.setUp) {
    const { rows: s } = await pool.query("SELECT updated_at FROM show_setups WHERE season_id = $1 AND done_at IS NULL", [seasonId]);
    since = s[0]?.updated_at ?? since;
  }
  const resultsLeft = [...asks.values()].filter((x) => x === "waiting" || x === "asking").length;
  return {
    seasonId,
    ...show,
    status,
    asking,
    due: !!due && due.getTime() <= Date.now(),
    away,
    step: status === "going" ? (step ?? "episodes") : step,
    steps,
    cast: { count: cast.length, faces: cast.map((c) => ({ name: c.name, photo: publicMediaSrc(c.photo_url) })) },
    episodes: tiles,
    waits,
    message: row.stuck_at || row.message === CARRIES_ON || isSpent(row.message) ? row.message : null,
    needsLook: !!row.stuck_at && row.message === NEEDS_LOOK,
    since: step && since ? new Date(since).toISOString() : null,
    expectMs: step ? (phase ? 20_000 : step === "rules" && f.setUp ? 5_000 : EXPECT_MS[step]) : null,
    phase,
    resultsLeft,
    now: results?.now ? { episode: results.now.episode, share: results.now.share } : null,
    v: [status, step, phase ?? "", cast.filter((c) => c.photo_url).length, asking ? 1 : 0, cast.length, tiles.map((t) => t.state[0]).join(""), row.updated_at.getTime()].join(":"),
  };
}

// ---------- what starts it ----------

/**
 * Get a season ready (POST .../fill { action: "start", episodes }): Add a show's, after it's added; the show's page's, when a
 * season someone follows, of a show that's a game, has nobody in its cast and no job yet (show-space.ts filling "missing"). A stopped job starts over (Try again: { action:
 * "retry" } is the same). Runs after the answer. Only someone who follows the season or plays it.
 */
export async function startFill(user: SessionUser, seasonId: string, body: { episodes?: unknown }, o: RunOpts): Promise<FillState> {
  await mayFill(user.id, seasonId);
  const row = await rowOf(seasonId);
  // Said (Add's switch), else as the job had it (Try again, the show's page), else on.
  const said = typeof body.episodes === "boolean" ? body.episodes : null;
  const f = await factsOf(seasonId, { episodes: said ?? row?.episodes ?? true });
  const todo = FILL_STEPS.some((s) => stepAction(s, f) !== "skip");
  // Nothing to get, and no job to start over: nothing's written.
  if (!todo && (!row || (!row.stuck_at && row.done_at))) return fillState(seasonId);
  await pool.query(
    `INSERT INTO season_fills (season_id, started_by, episodes) VALUES ($1, $2, COALESCE($3::boolean, true))
     ON CONFLICT (season_id) DO UPDATE SET
       started_by = COALESCE(season_fills.started_by, EXCLUDED.started_by),
       episodes = CASE WHEN $3::boolean IS NULL THEN season_fills.episodes ELSE season_fills.episodes OR $3::boolean END,
       step = CASE WHEN season_fills.asking_at IS NULL OR season_fills.asking_at < now() - make_interval(secs => $4) THEN NULL ELSE season_fills.step END,
       tries = 0, message = NULL, stuck_at = NULL, done_at = NULL, tried_at = NULL, step_at = NULL, told_at = NULL, updated_at = now()`,
    [seasonId, user.id, said, ASK_STALE_MS / 1000]
  );
  after(() => run(seasonId, o));
  return fillState(seasonId);
}

/** The page that's open carries a job on that stopped partway (POST .../fill { action: "go" }), when it's due. */
export async function goFill(seasonId: string, o: RunOpts): Promise<FillState> {
  const row = isUuid(seasonId) ? await rowOf(seasonId) : null;
  const due = row ? dueAt(row) : null;
  if (due && due.getTime() <= Date.now()) after(() => run(seasonId, o));
  return fillState(seasonId);
}

// ---------- copy and paste: the free way, for everyone ----------

/** The step a job is on as it's shown: a brand-new show's cast, while Make it a game waits for it, is the cast's. */
async function shownStep(row: FillRow, f: FillFacts): Promise<FillStep | null> {
  if (row.done_at) return null;
  const step = row.step ?? "rules";
  // (An award show's rules are there in a moment, and aren't a step anybody's shown.)
  if (f.kind === "awards" && step !== "episodes") return "nominees";
  // A brand-new show made a game: its cast is in and its photos are being looked up, still the cast's step.
  if (step === "rules" && f.setUp && f.cast > 0) return "cast";
  if (step !== "rules" || f.setUp) return step;
  const { rows } = await pool.query("SELECT stage FROM show_setups WHERE season_id = $1 AND done_at IS NULL", [row.season_id]);
  return rows[0]?.stage === "cast" ? "cast" : "rules";
}

/** The step to copy and paste now, and whether it's a brand-new show's (Make it a game's answers) or its own. */
async function pasteStep(seasonId: string): Promise<{ row: FillRow; f: FillFacts; step: FillStep; made: boolean }> {
  const row = await rowOf(seasonId);
  // (An award show's question is there to paste till somebody's answer is in, whatever the job's done: before anybody's named, and where only the page has had its say.)
  const f = row && (await factsOf(seasonId, row));
  if (row && f?.kind === "awards" && f.nominees !== "asked" && row.step !== "episodes") return { row, f, step: "nominees", made: false };
  if (!row || !f || row.done_at) throw new HttpError(409, "It's all in already");
  const step = await shownStep(row, f);
  if (!step) throw new HttpError(409, "It's all in already");
  // Only what this job gets: never a cast a game already has, nor episodes switched off.
  const pastable = step === "episodes" || step === "scores" ? stepAction(step, f) !== "skip" : step === "rules" ? !f.setUp : !f.setUp || stepAction(step, f) !== "skip";
  if (!pastable) throw new HttpError(409, "Nothing to paste for that");
  return { row, f, step, made: !f.setUp && step !== "episodes" && step !== "scores" };
}

/** The question for the step it's on (GET .../fill?prompt=1), to ask in your own chat: free, always there, our bot or not. */
export async function fillPrompt(user: SessionUser, seasonId: string): Promise<{ prompt: string; task: string; step: FillStep }> {
  await mayFill(user.id, seasonId);
  const { step, made } = await pasteStep(seasonId);
  if (made) return { ...(await makePrompt(user, seasonId, step)), step };
  if (step === "scores") {
    const rb = await rulebookIdOf(seasonId);
    if (!rb) throw new HttpError(409, "Nothing to paste for that");
    const q = await rulebookPrompt(rb, "scores");
    return { prompt: q.prompt, task: q.task, step };
  }
  if (step === "cast") return { ...(await castQuestion(seasonId)), step };
  if (step === "nominees") return { ...(await nomineesPrompt(seasonId)), step };
  return { prompt: (await recapPromptFor(user, seasonId)).prompt, task: "finding out what happened in each episode", step };
}

/**
 * A pasted answer for the step it's on (POST .../fill { action: "paste", answer }): how it works or who's in it for a brand-new
 * show (Make it a game's, set up once both are in and our check passes), who's in it for a show that's a game (sent as its
 * cast), or what happened in each episode (the episodes are done with then: anything still missing is the card's). Then the job
 * carries on after the answer.
 */
export async function fillPaste(user: SessionUser, seasonId: string, answer: unknown, o: RunOpts): Promise<FillState> {
  await mayFill(user.id, seasonId);
  await sharedIsnt(user.id, seasonId);
  const { step, made } = await pasteStep(seasonId);
  if (made) await pasteMake(user, seasonId, null, { part: step, answer }, o.base);
  else if (step === "scores") {
    const rb = await rulebookIdOf(seasonId);
    if (!rb) throw new HttpError(409, "Nothing to paste for that");
    await pasteScoresByItself(rb, user, answer);
  } else if (step === "nominees") {
    // (Its rules first, where the paste came before the job got to them: it's a game once they're in.)
    const { out } = await pasteNominees(user, seasonId, answer);
    await pool.query("UPDATE season_fills SET step = CASE WHEN $2 THEN NULL ELSE step END, done_at = CASE WHEN $2 THEN NULL ELSE now() END, told_at = CASE WHEN $2 THEN told_at ELSE COALESCE(told_at, now()) END, message = $3, stuck_at = NULL, updated_at = now() WHERE season_id = $1", [seasonId, out, out ? null : NOT_OUT]);
  } else if (step === "cast") await castPastedByItself(seasonId, user, answer, o.base);
  else {
    await pasteRecaps(user, seasonId, answer);
    await askResults(user.id, seasonId).catch((e) => console.error("[season-fill] results:", seasonId, e));
    await pool.query("UPDATE season_fills SET done_at = now(), updated_at = now() WHERE season_id = $1", [seasonId]);
  }
  await pool.query("UPDATE season_fills SET tries = 0, message = NULL, stuck_at = NULL, tried_at = NULL, updated_at = now() WHERE season_id = $1 AND done_at IS NULL", [seasonId]);
  after(() => run(seasonId, o));
  return fillState(seasonId);
}

// ---------- the bot's clock ----------

const openRows = async (): Promise<FillRow[]> => (await pool.query<FillRow>("SELECT * FROM season_fills WHERE done_at IS NULL AND stuck_at IS NULL ORDER BY created_at")).rows;

/** But for new people's while there's no more for them today (newcomers.ts). */
const askableRows = async (): Promise<FillRow[]> => ((held) => openRows().then((rows) => rows.filter((r) => !held.seasons.has(r.season_id))))(await heldNow());

/**
 * Seasons that are coming and have nobody in them, to ask about again or for the first time (docs/PLAN-show-library.md): one whose people weren't
 * announced when it was last asked, a few days on; and one somebody follows that has come within CAST_ASKED_FROM days of starting with nobody
 * having asked. As whoever followed it first, and quietly.
 */
const TO_ASK = `SELECT ss.id AS season_id, f.updated_at, (SELECT x.user_id FROM show_follows x WHERE x.season_id = ss.id AND x.following ORDER BY x.created_at LIMIT 1) AS follower
    FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN season_fills f ON f.season_id = ss.id
   WHERE ss.status = 'upcoming' AND ss.premiere_date <= current_date + ${CAST_ASKED_FROM} AND s.set_up_at IS NOT NULL AND s.kind NOT IN ('sport', 'talk', 'awards') AND NOT s.archived
     AND NOT EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id)
     AND ((f.season_id IS NULL AND EXISTS (SELECT 1 FROM show_follows x WHERE x.season_id = ss.id AND x.following)) OR f.message = '${NOT_SAID.replace(/'/g, "''")}')`;
async function askWhoAgain(): Promise<void> {
  await pool.query(
    `INSERT INTO season_fills (season_id, started_by, episodes, step, told_at) SELECT a.season_id, a.follower, true, 'cast', now() FROM (${TO_ASK}) a WHERE a.updated_at IS NULL OR a.updated_at < now() - interval '${SAID_AGAIN_DAYS} days'
     ON CONFLICT (season_id) DO UPDATE SET done_at = NULL, step = 'cast', tries = 0, message = NULL, tried_at = NULL, step_at = NULL, updated_at = now()`
  );
}
async function whoAgainAt(): Promise<number | null> {
  const { rows } = await pool.query<{ updated_at: Date | null }>(TO_ASK);
  const at = rows.map((r) => (r.updated_at ? r.updated_at.getTime() + SAID_AGAIN_DAYS * 86_400_000 : Date.now()));
  return at.length ? Math.min(...at) : null;
}

/**
 * Award shows whose nominees our question hasn't been answered for, each with when to ask (lib/game/awards/due.js): on the day they're announced, as soon as the ceremony's own page has them, and
 * every few days where nobody knows the day. As whoever followed it first, and quietly.
 */
const namesDue = async (now = Date.now()) =>
  (await seasonsToName()).flatMap((s) => ((at) => (at === null ? [] : [{ ...s, at }]))(nextAsk({ now, airs: s.airs, asked: s.asked, listed: s.listed, due: s.due })));
async function askNamesAgain(): Promise<void> {
  for (const s of await namesDue())
    if (s.at <= Date.now())
      await pool.query(
        `INSERT INTO season_fills (season_id, started_by, episodes, step, told_at) VALUES ($1, $2, true, NULL, now())
         ON CONFLICT (season_id) DO UPDATE SET started_by = COALESCE(season_fills.started_by, EXCLUDED.started_by), done_at = NULL, step = NULL, tries = 0, message = NULL, tried_at = NULL, step_at = NULL, updated_at = now() WHERE season_fills.done_at IS NOT NULL`,
        [s.seasonId, s.follower]
      );
}

/** Those that were waiting for a look when this release started, back in line (STARTED). How many. */
async function lookAgain(): Promise<number> {
  const { rowCount } = await pool.query("UPDATE season_fills SET stuck_at = NULL, tries = 0, message = NULL, tried_at = NULL, updated_at = now() WHERE done_at IS NULL AND message = $1 AND stuck_at < $2", [NEEDS_LOOK, STARTED]);
  return rowCount ?? 0;
}

/** When the next job comes due (null: none), for the clock's `next`. */
export async function fillsNextAt(added: Date | null = null): Promise<Date | null> {
  await lookAgain();
  let next: number | null = added ? null : ([await whoAgainAt(), ...(await namesDue()).map((s) => s.at), (await winnersDue())?.at, (await awardAskDue())?.at, (await factsDue()) && Date.now()].filter((x): x is number => typeof x === "number").sort((a, b) => a - b)[0] ?? null);
  for (const r of await askableRows()) {
    if (added && r.created_at < added) continue;
    const at = dueAt(r);
    if (at && (next === null || at.getTime() < next)) next = at.getTime();
  }
  return next === null ? null : new Date(Math.max(next, Date.now()));
}

/** One run of the earliest job that's due, within `budgetMs` (a clock call that ran no research). The season it ran, or null. `added`: only one somebody added since then
 *  (bot-month.ts: the last of the bot's allowance is for people who are waiting). */
export async function runDueFill(o: RunOpts & { added?: Date | null }): Promise<string | null> {
  const now = Date.now();
  await lookAgain();
  if (!o.added) {
    await askWhoAgain();
    await askNamesAgain();
  }
  const due = (await askableRows()).find((r) => {
    if (o.added && r.created_at < o.added) return false;
    const at = dueAt(r);
    return !!at && at.getTime() <= now;
  });
  if (!due) {
    // An award show that's over with somebody's win still to settle: asked the next morning.
    const night = o.added ? null : await winnersDue();
    if (night && night.at <= now && (await botUp(o.bot, o.base))) {
      await askWinners(night.seasonId, { bot: o.bot, budgetMs: (o.budgetMs ?? 240_000) - 5_000 }).catch((e) => console.error("[season-fill] winners:", night.seasonId, e));
      return night.seasonId;
    }
    // A ceremony's two smaller questions, with its nominees in: how likely each is, where they came without it, and the short words on a card.
    const small = o.added ? null : await awardAskDue();
    if (small && small.at <= now && (await botUp(o.bot, o.base))) {
      await askAwards(small.ask, small.seasonId, { bot: o.bot, budgetMs: (o.budgetMs ?? 240_000) - 5_000 }).catch((e) => console.error("[season-fill]", small.ask, small.seasonId, e));
      return small.seasonId;
    }
    // Nothing to ask anybody: nominees still to be looked up (that's free, and only takes time).
    const faces = o.added ? null : await factsDue();
    if (faces) await fillAwardFacts(faces, { budgetMs: o.budgetMs ? o.budgetMs - 10_000 : undefined }).catch((e) => console.error("[season-fill] nominees' facts:", faces, e));
    return faces;
  }
  await run(due.season_id, o);
  return due.season_id;
}
