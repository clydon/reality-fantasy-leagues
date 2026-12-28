import { castOrder } from "@/lib/game/cast-order.js";
import { randomBytes } from "crypto";
import { askedAs } from "@/lib/game/show-asked.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { researchFromPaste, researchItems, resolveSeasonResearchContext } from "@db/episode-research.js";
import { buildQuestion, makeBook, planParts, toPayload, mendAddress } from "@/lib/game/formats/answer-codes.js";
import { calledIn, type Called } from "@/lib/game/formats/cast-listed.js";
import { capRecap, plainHeadline, plainRecap } from "@/lib/game/recap-text";
import { pagesFor } from "@/lib/game/sources/index.js";
import { asksOn, createAsk, noteOnAsk, refuseAsk, serverRand, type Ask, type Book, bringHome } from "./ai-asks";
import { comersOf, SHOWN, toCome, upTo } from "./came-in";
import { saveBrief } from "./ai-briefs";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { couchFillsResults, fullCovers, sendResults, withdrawResults, withNobodyOut, type SubmittedFact } from "./community-results";
import { pool, HttpError } from "./db";
import { aboutOthers, askRecapOf, botAvailable, mayFill, recapAsking, saveRecaps } from "./episode-recaps";
import { seenThrough } from "./guard";
import { couchGames } from "./league-changes";
import { askEpisode, episodeAsked, openToWatchers } from "./research-asks";
import { tapPlan } from "./results-ways";
import { latestBegun, latestEnded, seasonSchedules } from "./schedule";
import { BEFORE_FIXES } from "./season-decisions";

// One episode looked up from the show's own page (the user, 2026-12-15: "i want the episode research to be available on the
// show's page ... i might want to re-research an episode straight from the page rather than the admin settings (and this will
// eventually be for all users too, so ... a completely diy couch and show isnt waiting on the couch owner or game creator)").
// docs/PLAN-diy.md round 1, steps 3 and 9; docs/design-round/episode-ask-shape.md.
//
// What an episode can lack: its results (who went home, then the full scores) and its write-up (What happened). One ask gets
// whatever it lacks; asked `again`, everything, over what's there. Two ways:
//   link   the question in codes, carried to ChatGPT, whose reply is one link that brings the answer home (ai-asks.ts, /r).
//          A big cast's comes in parts (answer-codes.js planParts): who went home and the write-up first, which count at once
//          as early results do, then a group of people a link; those are kept, and the full results are filed when the last
//          group is in. The parts are the couch's, not the person's: anyone on it can bring the next.
//   bot    our bot, in its own queue (research-asks.ts, episode-recaps.ts).
//
// Who: the results, anyone on the couch that plays it, in the game or not (unless the couch says only whoever runs the games),
// watched or not: the answer is codes nobody can read. Someone who only watches, when nobody plays the season. Over results already in: whoever runs a game
// here, for now. The write-up, only someone who has seen the episode (it comes in words); over one that's there, as results.

const KIND = "episode";

type Answered = NonNullable<Ask["answer"]> & {
  filed?: Filed;
  /** Who it contradicts itself on (ai-asks.ts). */
  clash?: string[];
  /** Kept, not counted: the episode was looked up again, and what's different is chosen first (results-check.ts `again`). */
  held?: true;
  /** That's been done: what was chosen is in, or it was all left as it was. */
  reviewed?: true;
};
/** What an ask was filed as, for its Undo. */
interface Filed {
  researchIds: string[];
  recap: { was: { summary: string | null; headline: string | null } | null; now: string } | null;
}
/** What an ask keeps about itself (its book's `ask`). */
interface About {
  /** The couch, or the person when there's none: whose parts these are. */
  whose: string;
  couchId: string | null;
  /** One go at the episode: every part of it. */
  round: string;
  part: number;
  of: number;
  kind: "whole" | "who" | "group" | "recap";
  again: boolean;
}

export interface EpisodeAsk {
  episode: number;
  /** How far its results are: none, who went home, or everything. */
  results: "none" | "early" | "final";
  /** It has a write-up; null when you haven't seen the episode (it isn't said). */
  recap: boolean | null;
  /** What an ask would get now; with nothing lacking, what asking again would. Null: there's nothing here for you to ask. */
  gets: { results: boolean; recap: boolean; again: boolean } | null;
  bot: { can: boolean; results: "waiting" | "asking" | null; recap: boolean; message: string | null };
  /** A cast too big for one link: how many it takes, and which are in. Null when one does it. */
  parts: { of: number; in: number; again: boolean } | null;
  /** Your own question out with ChatGPT: which part it is, and why its last answer couldn't be used. */
  out: { run: string; code: string; refused: string | null } | null;
  /** The last one you brought in (its Undo). */
  /** Looked up again: the new answer is whole and waits to be compared with what's in (the desk's check, `again=<this>`). */
  review: string | null;
  /** Looking it up again shows what's different before anything changes (an admin's, for now). */
  compares: boolean;
  mine: { run: string; results: boolean; recap: boolean; undoable: boolean } | null;
}

interface Season {
  id: string;
  showId: string;
  slug: string;
  name: string;
  /** Its name as ChatGPT is asked about it: with its country (show-asked.js). */
  askedAs: string;
  number: number;
  /** Its number, or its name in quotes, as people say it (season-name.js). */
  asked: number | string;
  kind: string;
  ready: boolean;
}

async function seasonOf(seasonId: string): Promise<Season> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query(
    "SELECT ss.id, s.id AS show_id, s.slug, s.name, s.listing, ss.season_number, ss.called, s.kind, s.set_up_at IS NOT NULL AS ready FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
    [seasonId]
  );
  const r = rows[0];
  if (!r) throw new HttpError(404, "Season not found");
  return { id: r.id, showId: r.show_id, slug: r.slug, name: r.name, askedAs: askedAs(r as { name: string }), number: r.season_number, asked: askedSeason({ season_number: r.season_number, called: r.called }), kind: r.kind, ready: r.ready };
}

/** How far an episode's results are, from what's been sent for it: a moment someone added isn't all of them (season-decisions.ts, the same of a game's). */
async function resultsOf(s: Season, n: number): Promise<"none" | "early" | "final"> {
  const { rows } = await pool.query(
    `WITH f AS (${BEFORE_FIXES})
     SELECT EXISTS (SELECT 1 FROM episode_research er WHERE er.show_id = $2 AND er.season_number = $3 AND er.episode_number = $4 AND er.source <> 'combined'
                       AND er.withdrawn_at IS NULL AND (er.covers IS NULL OR jsonb_typeof(er.covers->'kinds') = 'null')) AS full,
            EXISTS (SELECT 1 FROM season_decisions d LEFT JOIN f ON f.id = d.id::text WHERE d.season_id = $1 AND d.episode_number = $4 AND COALESCE(f.was, d.status = 'accepted') AND d.kind NOT IN ('elimination', 'noexit')) AS moments,
            EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = $1 AND d.episode_number = $4 AND d.status = 'accepted') AS any`,
    [s.id, s.showId, s.number, n]
  );
  const r = rows[0];
  return r.full || r.moments ? "final" : r.any ? "early" : "none";
}

interface Scope {
  season: Season;
  n: number;
  couchId: string | null;
  seen: boolean;
  /** The last episode they've seen. */
  mark: number;
  results: "none" | "early" | "final";
  hasRecap: boolean;
  /** What you may ask for, and whether over what's there. */
  may: { results: boolean; over: boolean };
  /** Our bot may be asked for results here. */
  tap: boolean;
}

async function scopeOf(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown): Promise<Scope> {
  const n = Number(nIn);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "Which episode?");
  const season = await seasonOf(seasonId);
  await mayFill(user.id, seasonId);
  const [schedules, seen, results, { rows: recap }] = await Promise.all([
    seasonSchedules([seasonId]),
    seenThrough(user.id, seasonId),
    resultsOf(season, n),
    pool.query("SELECT 1 FROM season_episodes WHERE season_id = $1 AND number = $2 AND summary IS NOT NULL", [seasonId, n]),
  ]);
  // Whoever's seen it says so before we could: on its day, where nobody has said its hour. Our bot isn't sent looking till it's out.
  const ended = n <= latestEnded(schedules.get(seasonId));
  if (!ended && !(seen >= n && n <= latestBegun(schedules.get(seasonId)))) throw new HttpError(409, `Episode ${n} hasn't aired yet`);
  const admin = isSuperAdminUser(user);
  let may = false;
  let over = admin;
  let tap = admin;
  if (season.kind !== "sport" && season.ready) {
    if (couchId) {
      const { here, runs } = await couchGames(user, seasonId, couchId);
      // Anyone on the couch, in the game or not: it never waits on one person (the user, 2026-12-13 and 15).
      const games = here.some((g) => !g.archived);
      const run = here.some((g) => runs.has(g.leagueId));
      may = run || (games && (await couchFillsResults(couchId)));
      over ||= run;
      tap ||= may && (await tapPlan(couchId, seasonId)).unlocked;
    }
    // Nobody plays it: whoever watches looks it up (as Fill in what happened does), our bot included.
    if (!may && (await openToWatchers(seasonId))) may = tap = true;
    may ||= admin;
  }
  return { season, n, couchId, seen: seen >= n, mark: upTo(seen), results, hasRecap: recap.length > 0, may: { results: may, over }, tap: tap && ended };
}

/** What an ask would get: what's lacking; with nothing lacking, everything again, for someone who may. */
function getsOf(s: Scope, again = false): EpisodeAsk["gets"] {
  const lacks = { results: s.may.results && s.results !== "final", recap: s.seen && !s.hasRecap };
  if (!again && (lacks.results || lacks.recap)) return { ...lacks, again: false };
  if (!s.may.over) return null;
  return { results: s.may.results, recap: s.seen, again: true };
}

const aboutOf = (a: Ask) => a.about as About | null;
const whoseOf = (user: SessionUser, couchId: string | null) => couchId ?? `user:${user.id}`;

/** The couch's latest go at the episode: its parts, and which have an answer. Null when it has none open. */
function roundOf(asks: Ask[], whose: string): { about: About; answered: Map<number, Ask>; whole: boolean } | null {
  const mine = asks.filter((a) => aboutOf(a)?.whose === whose);
  const last = mine.at(-1);
  if (!last) return null;
  const about = aboutOf(last)!;
  const answered = new Map<number, Ask>();
  for (const a of mine) if (aboutOf(a)!.round === about.round && a.answered) answered.set(aboutOf(a)!.part, a);
  return { about, answered, whole: answered.size >= about.of };
}

const waitsForReview = (r: { whole: boolean; answered: Map<number, Ask> }) => {
  const all = [...r.answered.values()].map((a) => a.answer as Answered);
  return r.whole && all.some((a) => a.held) && !all.some((a) => a.reviewed);
};

/** Every answer of one go at an episode, its parts in order. */
export async function roundAnswers(seasonId: string, n: number, round: string): Promise<Ask[]> {
  const all = (await asksOn(KIND, seasonId, n)).filter((a) => a.answered && aboutOf(a)?.round === round && aboutOf(a)?.kind !== "recap");
  const by = new Map(all.map((a) => [aboutOf(a)!.part, a]));
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, a]) => a);
}

/** A compared answer is done with: nothing waits any more. */
export const closeRound = async (asks: Ask[]) => void (await Promise.all(asks.map((a) => noteOnAsk(a.id, { reviewed: true }))));

export async function episodeAsk(user: SessionUser, seasonId: string, couchId: string | null, n: unknown, bot?: string): Promise<EpisodeAsk> {
  const s = await scopeOf(user, seasonId, couchId, n);
  const [can, asked, recap, asks] = await Promise.all([botAvailable(bot), episodeAsked(seasonId, s.n), recapAsking(seasonId), asksOn(KIND, seasonId, s.n)]);
  const gets = getsOf(s);
  const round = roundOf(asks, whoseOf(user, couchId));
  const yours = asks.filter((a) => a.userId === user.id);
  const out = yours.filter((a) => !a.answered && a.refused !== "undone").at(-1);
  // Only a question newer than your last answer is out: an older one was left for it.
  const landed = yours.filter((a) => a.answered).at(-1);
  const waiting = out && (!landed || yours.indexOf(out) > yours.indexOf(landed)) ? out : null;
  const filed = (landed?.answer as Answered | undefined)?.filed;
  return {
    episode: s.n,
    results: s.results,
    recap: s.seen ? s.hasRecap : null,
    gets,
    bot: {
      can: can && (!gets?.results || s.tap),
      results: asked === "waiting" || asked === "asking" ? asked : null,
      recap: recap.asking && s.seen && !s.hasRecap,
      message: recap.message,
    },
    parts: round && !round.whole && round.about.of > 1 ? { of: round.about.of, in: round.answered.size, again: round.about.again } : null,
    review: isSuperAdminUser(user) && round && waitsForReview(round) ? `round:${round.about.round}` : null,
    compares: isSuperAdminUser(user) && s.results !== "none",
    out: waiting ? { run: waiting.run, code: waiting.briefCode, refused: waiting.refused } : null,
    mine: landed && filed ? { run: landed.run, results: filed.researchIds.length > 0, recap: !!filed.recap, undoable: true } : null,
  };
}

type Context = {
  castNames: string[];
  called: Called;
  showName: string;
  format: { exitMethods?: string[]; data?: { exitMethods?: string[]; research?: { checklist?: { key: string }[]; episodeFields?: { key: string }[] } } };
};
/** What an ask about an episode goes by. Whoever sends it reads it, so nobody they haven't got to is on its list (came-in.ts; `mark`: the last they've seen); the question asks who's new. */
const contextOf = async (s: Season, n: number, mark = n): Promise<Context> => {
  const [ctx, comers] = await Promise.all([resolveSeasonResearchContext(pool, s.slug, s.number, n) as unknown as Promise<Context>, comersOf(s.id)]);
  const later = new Set(toCome(comers, Math.min(n, mark)).map((c) => c.name));
  return later.size ? { ...ctx, castNames: ctx.castNames.filter((x) => !later.has(x)) } : ctx;
};
/** The checklist's questions a big cast's first link asks: who went home, and how. */
const WHO_KEYS = new Set(["name", "leftTheGame", "exitMethod"]);

/**
 * The question to carry: the next part of the couch's go at the episode (a new one when none is open). Answers its run and the
 * brief's code: the page makes the link from its own address.
 */
export async function askByLink(user: SessionUser, seasonId: string, couchId: string | null, n: unknown, again: boolean, origin: string): Promise<{ run: string; code: string }> {
  const s = await scopeOf(user, seasonId, couchId, n);
  const gets = getsOf(s, again);
  if (!gets) throw new HttpError(409, `Episode ${s.n} has everything already`);
  const whose = whoseOf(user, couchId);
  const open = roundOf(await asksOn(KIND, seasonId, s.n), whose);
  const going = open && !open.whole && open.about.kind !== "recap" && gets.results ? open : null;

  const ctx = gets.results ? await contextOf(s.season, s.n, s.mark) : null;
  const data = ctx?.format.data;
  const checklist = data?.research?.checklist ?? [];
  const results = gets.results && checklist.length > 0 && (ctx?.castNames.length ?? 0) > 0;
  if (!results && !gets.recap) throw new HttpError(409, "There's nobody in this season's cast to ask about yet");

  const parts = results ? (planParts as unknown as (o: { checklist: unknown[]; people: string[] }) => { kind: About["kind"]; people: string[] }[])({ checklist, people: ctx!.castNames }) : [];
  // Who went home is in already (someone's tap, or our bot's quick look): straight on to the groups.
  const skipWho = parts.length > 1 && s.results === "early" && !gets.again && !gets.recap;
  const same = going && going.about.of === parts.length;
  let part = 0;
  if (same) while (going.answered.has(part)) part++;
  else if (skipWho) part = 1;
  const about: About = {
    whose,
    couchId,
    round: same ? going.about.round : randomBytes(6).toString("hex"),
    part,
    of: Math.max(1, parts.length),
    kind: results ? parts[part].kind : "recap",
    again: same ? going.about.again : gets.again,
  };
  const story = gets.recap && part === 0;
  const people = results ? parts[part].people : [];
  const make = makeBook as unknown as (o: Record<string, unknown>) => Book;
  const book = results
    ? make({
        checklist: about.kind === "who" ? checklist.filter((f) => WHO_KEYS.has(f.key)) : checklist,
        // The episode's own questions once: with who went home, or with everything.
        episodeFields: part === 0 ? (data?.research?.episodeFields ?? []) : [],
        exitMethods: data?.exitMethods ?? ctx!.format.exitMethods ?? [],
        people,
        others: about.kind === "group" ? ctx!.castNames.filter((x) => !people.includes(x)) : [],
        story,
        rand: serverRand,
      })
    : make({ story: true, rand: serverRand });
  const show = { name: s.season.name };
  const who = book.questions.length ? [] : await castOf(seasonId, Math.min(s.n, s.mark));
  const question = (buildQuestion as unknown as (book: Book, o: Record<string, unknown>) => string)(book, {
    show: s.season.askedAs,
    cast: book.questions.length ? [] : who.map((c) => c.name).slice(0, 40),
    called: ctx?.called ?? calledIn(who),
    season: s.season.asked,
    episode: s.n,
    origin: `${origin}/r`,
    pages: pagesFor(show, { season: s.season.number, episode: s.n }),
  });
  const code = await saveBrief(question, user.id);
  await createAsk({ kind: KIND, seasonId, episode: s.n, userId: user.id, book: { ...book, ask: about }, keys: book.questions.map((q) => q.key), briefCode: code, promptChars: question.length, use: { couchId } });
  return { run: book.run, code };
}

/** Our bot asked for what the episode lacks (everything again, with `again`). */
export async function askByBot(user: SessionUser, seasonId: string, couchId: string | null, n: unknown, again: boolean, bot?: string): Promise<EpisodeAsk> {
  const s = await scopeOf(user, seasonId, couchId, n);
  const gets = getsOf(s, again);
  if (!gets) throw new HttpError(409, `Episode ${s.n} has everything already`);
  if (gets.results && !s.tap) throw new HttpError(403, "Our bot isn't switched on for this couch. Ask ChatGPT yourself: it's free.");
  if (!(await botAvailable(bot))) throw new HttpError(503, "Our bot isn't answering right now. Ask ChatGPT yourself: it works the same.");
  if (gets.results) await askEpisode(user.id, seasonId, s.n, gets.again && s.results === "final");
  if (gets.recap) await askRecapOf(user.id, seasonId, s.n, bot);
  return episodeAsk(user, seasonId, couchId, s.n, bot);
}

const isAdmin = async (userId: string) => (await pool.query(`SELECT 1 FROM "user" WHERE id = $1 AND role = 'admin'`, [userId])).rows.length > 0;

/** Who's in the season, by name, and what the show calls them: everybody, or as of an episode for whoever reads the list. */
const castOf = async (seasonId: string, n = 100_000): Promise<{ name: string; goesBy: string | null }[]> => (await pool.query(`SELECT name, goes_by AS "goesBy" FROM season_cast c WHERE season_id = $1 AND ${SHOWN("c", "$2")} ORDER BY ${castOrder()}`, [seasonId, n])).rows;

const factsOf = (items: Awaited<ReturnType<typeof researchItems>>): SubmittedFact[] =>
  items.map((i) => ({ kind: i.kind, castawayName: i.name, method: i.method, eventType: i.eventType, units: i.units, juryVotes: i.juryVotes, postMerge: i.postMerge, confidence: i.confidence, sources: i.sources }) as SubmittedFact);

/**
 * An answer that came home (src/app/r/route.ts): its write-up saved, who went home sent at once for a big cast's first part, and
 * the full results once every part is in. A part that says someone else went home than the first one did is refused: ask it again.
 */
export async function landEpisodeAsk(ask: Ask): Promise<"in" | "refused"> {
  const about = aboutOf(ask);
  if (ask.kind !== KIND || !about || !ask.answer || !ask.userId) return "in";
  const answer = ask.answer as Answered;
  const s = await seasonOf(ask.seasonId);
  const n = ask.episode;
  const filed: Filed = { researchIds: [], recap: null };
  // Looked up again by someone who can choose: nothing counts yet. Once every part is in, what's different is shown and chosen.
  if (about.again && about.kind !== "recap" && (await isAdmin(ask.userId))) {
    await noteOnAsk(ask.id, { held: true, filed });
    return "in";
  }
  if (answer.clash?.length) {
    await refuseAsk(ask.id, "mixed-up");
    return "refused";
  }
  const round = about.kind === "recap" ? null : roundOf((await asksOn(KIND, ask.seasonId, n)).filter((a) => aboutOf(a)?.round === about.round), about.whose);

  const first = round?.answered.get(0);
  if (about.kind === "group" && first) {
    const left = (a: Ask) => new Set(a.answer!.people.filter((p) => p.leftTheGame === "yes").map((p) => String(p.name)));
    const said = left(first);
    if (answer.people.some((p) => said.has(String(p.name)) !== (p.leftTheGame === "yes"))) {
      await refuseAsk(ask.id, "mixed-up");
      return "refused";
    }
  }

  const told = answer.story?.summary ? capRecap(plainRecap(answer.story.summary), 1000) : null;
  // A write-up about another country's version is never kept (2026-12-15); results beside it were asked by name, so they stand.
  const cast = told ? await castOf(ask.seasonId) : [];
  const others = !!told && aboutOthers([told], cast.map((c) => c.name), calledIn(cast));
  if (others && about.kind === "recap") {
    await refuseAsk(ask.id, "other-show");
    return "refused";
  }
  const summary = others ? null : told;
  if (summary) {
    const { rows } = await pool.query("SELECT summary, headline FROM season_episodes WHERE season_id = $1 AND number = $2", [ask.seasonId, n]);
    const was = { summary: (rows[0]?.summary as string | null) ?? null, headline: (rows[0]?.headline as string | null) ?? null };
    const headline = plainHeadline(answer.story?.headline);
    const wrote = await saveRecaps(ask.seasonId, new Map([[n, summary]]), headline ? new Map([[n, headline]]) : new Map(), pool, { over: about.again });
    if (wrote) filed.recap = { was, now: summary };
  }

  if (about.kind === "who") {
    const ctx = await contextOf(s, n);
    const out = answer.people.filter((p) => p.leftTheGame === "yes");
    const facts = withNobodyOut(
      out.map((p) => ({ kind: "elimination" as const, castawayName: String(p.name), method: (p.exitMethod as string | null) ?? null, confidence: "high" as const })),
      ctx.format as { exitMethods?: string[] },
      // Its link names who left with a code, and one for nobody (answer-codes.js readAnswer): naming nobody is saying so.
      true
    );
    const r = await sendResults(
      { seasonId: ask.seasonId, episode: n, source: "quick", userId: ask.userId, couchId: about.couchId, covers: { people: answer.people.map((p) => String(p.name)), kinds: ["elimination"] }, facts, provenance: { via: "link" } },
      { kind: "results.quick", text: () => `Episode ${n}: who went home is in`, detail: { own: true, via: "link" } }
    );
    filed.researchIds.push(r.researchId);
  } else if (round?.whole) {
    const inOrder = [...round.answered.entries()].sort((a, b) => a[0] - b[0]).map(([, a]) => a);
    const full = inOrder.filter((a) => aboutOf(a)!.kind !== "who");
    const read = { people: full.flatMap((a) => a.answer!.people), episode: Object.assign({}, ...inOrder.map((a) => a.answer!.episode)) as Record<string, unknown> };
    const ctx = await contextOf(s, n);
    const research = ctx.format.data?.research ?? {};
    const payload = (toPayload as unknown as (read: unknown, o: unknown) => Record<string, unknown>)(read, { checklist: research.checklist ?? [], episodeFields: research.episodeFields ?? [], confidence: "high" });
    const { rows: prior } = await pool.query("SELECT 1 FROM episode_research WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source = 'combined'", [s.showId, s.number, n]);
    const again = prior.length > 0;
    const run = await researchFromPaste(pool, s.slug, s.number, n, JSON.stringify({ sourcesRead: [], ...payload }), { structured: true, merge: again, fill: again, via: "link" });
    const facts = withNobodyOut(factsOf(await researchItems(pool, ask.seasonId, run, run.submitted)), run.format as { exitMethods?: string[] }, true);
    const r = await sendResults(
      { seasonId: ask.seasonId, episode: n, source: "paste", userId: ask.userId, couchId: about.couchId, covers: fullCovers(run, run.submitted), facts, payload: run.submitted, provenance: { ...(run.provenance as unknown as Record<string, unknown>), pastedNotes: undefined, via: "link", parts: round.about.of } },
      { kind: "results.full", text: () => `Episode ${n}: the points are in`, detail: { own: true, via: "link" } }
    );
    filed.researchIds.push(r.researchId);
  }
  await noteOnAsk(ask.id, { filed });
  return "in";
}

/** ChatGPT's reply, copied, when the link in it came broken: the address is mended and lands as the tap would have. */
export async function pasteReply(user: SessionUser, seasonId: string, couchId: string | null, n: unknown, text: unknown): Promise<EpisodeAsk> {
  const s = await scopeOf(user, seasonId, couchId, n);
  const address = typeof text === "string" && text.length < 50_000 ? mendAddress(text) : null;
  if (!address) throw new HttpError(400, "That isn't ChatGPT's answer. Copy the whole reply, then try again.");
  const run = /[?&]r=([A-Z0-9]+)-/.exec(address)?.[1] ?? "";
  const asked = (await asksOn(KIND, seasonId, s.n)).find((a) => a.run === run && a.userId === user.id);
  if (!asked) throw new HttpError(400, "That's the answer to another question. Copy the last reply, then try again.");
  const out = await bringHome(address);
  if (out.state === "in" && out.ask) await landEpisodeAsk(out.ask);
  return episodeAsk(user, seasonId, couchId, s.n);
}

/** Undo what you last brought in: its results stop counting, and the write-up goes back to what it was. */
export async function undoEpisodeAsk(user: SessionUser, seasonId: string, couchId: string | null, n: unknown, run: unknown): Promise<EpisodeAsk> {
  const s = await scopeOf(user, seasonId, couchId, n);
  const ask = (await asksOn(KIND, seasonId, s.n)).find((a) => a.run === run && a.userId === user.id);
  const filed = (ask?.answer as Answered | undefined)?.filed;
  if (!ask || !filed) throw new HttpError(404, "That answer isn't here any more");
  for (const id of filed.researchIds) await withdrawResults(id, aboutOf(ask)?.couchId ?? null, user.id);
  if (filed.recap)
    // Only while it's still the one this answer wrote.
    await pool.query("UPDATE season_episodes SET summary = $3, headline = $4, summary_at = now() WHERE season_id = $1 AND number = $2 AND summary = $5", [
      seasonId,
      s.n,
      filed.recap.was?.summary ?? null,
      filed.recap.was?.headline ?? null,
      filed.recap.now,
    ]);
  await refuseAsk(ask.id, "undone");
  return episodeAsk(user, seasonId, couchId, s.n);
}
