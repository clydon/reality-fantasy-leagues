import { addDays, localDate, zonedToUtc } from "@/lib/game/air-schedule.js";
import { saysAnything } from "@/lib/game/formats/answer-says.js";
import StateLogic from "@/lib/game/state-logic.js";
import { ASKED_SLOT, askedNext, loadSeasonForJob, resultsAhead, RUNNING_STALE_MS, runJob, usualSchedule, WATCHED_SLOT, type BotRunOutcome } from "@db/bot-research.js";
import { seasonFormat } from "@db/season-rule-changes.js";
import { recordAiUse } from "./ai-usage";
import { askBot } from "./ask-bot";
import { botSend, factsOfRun } from "./bot-results";
import { settleNow } from "./community-results";
import { pool } from "./db";
import { heldNow } from "./newcomers";
import { SEASON_NAME } from "./desk";
import { seenThrough } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { statesAt } from "./league-states";
import { failedAsk, SAYS_SOMETHING, SEASON_PLAYED, settleFailedAsk } from "./research-asks";
import { DEFAULT_RUNTIME_MIN, seasonSchedules } from "./schedule";

// Every aired episode of a show somebody watches or plays has its results looked up by our own bot, by itself (2026-12-22: the user
// only watches Below Deck 13, and its last six episodes said "Nobody left", "Watched" and "No results for this episode yet"). Until then
// results came in when a show was added, on a season's own schedule, or when someone tapped for them (research-asks.ts), and one
// asked twice in vain was given up for good. The write-ups have asked by themselves since 2026-11-23 (episode-recaps.ts runDueRecaps);
// this is the same for results, on the same clock (cron/bot-research), behind them and everything a person asked for.
//
//   A season nobody plays     each episode once, the morning after (twelve hours after it ends), when the recaps are out; and the older ones
//                             with nothing, or only who went home. One whose answer found nothing but that nobody left, on a show with
//                             more than that to find, is looked up once more the next morning, whatever day it aired, then left: that
//                             look-up adds to what's there and takes nothing back.
//   A season somebody plays   its games' own (Backstage, One tap, a schedule), but for an episode two days old with nothing at all, in the
//                             season or in any game: nobody can reveal it, and a game at its own pace stops there (season-episodes.ts
//                             refuseHole). Never once someone in its games has seen a later episode's results, which filling it in could
//                             change: that one is the desk's. An answer that found nothing but nobody leaving is never put in a game.
//                             (Where everybody in its games is there by themselves, computers beside them, it's the morning after, as for one nobody plays: they've no couch to bring
//                             the results, and two days with nothing was a new person's first game standing still. 2026-12-27.)
//   One that wasn't found     again after 6 hours, a day and three days, then left to the desk's Inbox and the page's own Get them. A
//                             person's ask that failed counts as the first look-up, and starts the count over.
//
// The order: an episode at or before where somebody watching is (they're looking at a blank page), the two after it, then the rest,
// oldest first. One at a time, A_DAY at most, and only for people seen in the app in the last two weeks. Our bot only, never the
// site's paid keys (docs/HOSTING.md). A sport never, nor a season with no rulebook or no cast. Nobody's told that one came in, but
// people in a live game who have come to that episode, as with any results (SyncOptions.reached).
//
// What's been tried is the runs themselves (bot_research_runs, slot 'watched'): no table of its own, and the same plan says what's due
// and when to come back, so the bot is never told to call for a look-up that then isn't due.

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** After an episode ends: the recaps are out. */
export const MORNING_MS = 12 * HOUR;
/** After a played season's episode ends, with nothing from anyone. */
export const HOLE_MS = 2 * DAY;
/** After each look-up that found nothing; then it's left. */
export const AGAIN_MS = [6 * HOUR, DAY, 3 * DAY];
export const A_DAY = 40;
/** Seen in the app on one of the last this many days (user_days, which are Eastern's). */
export const SEEN_DAYS = 14;
const ZONE = "America/New_York";
/** The episodes after where somebody is that go before the rest. */
const NEXT_FEW = 2;
/** A look-up isn't started with less of the call than this left. */
const NEEDS_MS = 100_000;

// ---------- the plan (pure: tests/watched-results.test.js) ----------

/** What there is about an episode, from anyone. */
export interface Has {
  /** Anything at all: an answer that says something, or a result (one taken out too: someone decided that). */
  any: boolean;
  /** Its answers about everything: when the first and the newest came in (ms); null with none. */
  full: { first: number; newest: number } | null;
  exits: boolean;
  /** Anything but who went home. */
  moments: boolean;
}

/** A full research run about an episode. `own`: one of these, else someone's ask, a tap or a schedule's. */
export interface Run {
  own: boolean;
  at: number;
  ok: boolean | null;
}

/** The next morning: the first 9 AM in the season's zone a few hours on. */
export function morningAfter(t: number, tz: string): number {
  const day = localDate(new Date(t), tz);
  const nine = (d: string) => zonedToUtc(d, "09:00", tz).getTime();
  return nine(day) >= t + 4 * HOUR ? nine(day) : nine(addDays(day, 1));
}

/** When an episode's look-up comes due, or null when it wants none. `more`: its show has more to find than who leaves. */
export function lookUpDue(s: { played: boolean; alone?: boolean; tz: string; more: boolean }, ends: number, has: Has | undefined): number | null {
  if (!has?.any) return ends + (s.played && !s.alone ? HOLE_MS : MORNING_MS);
  if (s.played || has.moments) return null;
  // Only who went home, from a quick look or a tap.
  if (!has.full) return ends + MORNING_MS;
  // Only that nobody left: once more the next morning, unless an answer has come in since then.
  if (has.exits || !s.more) return null;
  const due = Math.max(ends + MORNING_MS, morningAfter(has.full.first, s.tz));
  return has.full.newest < due ? due : null;
}

/** When a wanted episode may next be asked about, from when it came due and its runs so far; `left`: it's had its look-ups, the last then. */
export function nextLookUp(due: number, runs: Run[], now: number): { at: number } | { left: number } | null {
  const worked = Math.max(-Infinity, ...runs.filter((r) => r.ok === true).map((r) => r.at));
  // One worked since it came due and it's still wanted: someone took what it found out.
  if (worked >= due) return null;
  const since = runs.filter((r) => r.at > worked);
  const going = since.filter((r) => r.ok === null && r.at + RUNNING_STALE_MS > now);
  if (going.length) return { at: Math.max(...going.map((r) => r.at)) + RUNNING_STALE_MS };
  const theirs = Math.max(-Infinity, ...since.filter((r) => !r.own).map((r) => r.at));
  const ours = since.filter((r) => r.own && r.at > theirs).map((r) => r.at);
  const failed = ours.length + (theirs > -Infinity ? 1 : 0);
  if (!failed) return { at: due };
  const last = Math.max(theirs, ...ours);
  return failed > AGAIN_MS.length ? { left: last } : { at: Math.max(due, last + AGAIN_MS[failed - 1]) };
}

export interface WatchedSeason {
  id: string;
  /** Somebody plays a game on it. */
  played: boolean;
  /** And nobody plays one with anybody. */
  alone?: boolean;
  tz: string;
  more: boolean;
  /** Where each person who watches or plays it, and has been seen lately, is. */
  marks: number[];
  /** When the last of them stops counting as seen lately. */
  until: number;
  episodes: { n: number; airs: number; ends: number }[];
  has: Map<number, Has>;
  runs: Map<number, Run[]>;
  /** Somebody else's to ask: a person's ask with a try still to come, or the season's own schedule. */
  theirs: Set<number>;
  /** A played season's episodes that its games are past (playedHoles): never filled in by themselves. */
  past: Set<number>;
}

export interface LookUp {
  seasonId: string;
  episode: number;
  ends: number;
  /** When it may start. */
  at: number;
}
/** An episode the clock is done with and nobody has filled in: its look-ups found nothing, or its games are past it. */
export interface LeftEpisode {
  seasonId: string;
  episode: number;
  why: "not-found" | "past";
}

/** Every look-up to come, what's due first in its order and the rest by when; when the first comes (`now` if one's due); what's left. */
export function planLookUps(seasons: WatchedSeason[], own: { started: number[]; going: number | null }, now: number): { lookUps: LookUp[]; next: number | null; left: LeftEpisode[] } {
  // Nothing starts beside one of ours that's going, nor the one after the day's last until a day after the first.
  const today = own.started.filter((t) => t > now - DAY).sort((a, b) => b - a);
  const floor = Math.max(own.going === null ? 0 : own.going + RUNNING_STALE_MS, today.length < A_DAY ? 0 : today[A_DAY - 1] + DAY);
  const all: (LookUp & { near: number; airs: number })[] = [];
  const left: LeftEpisode[] = [];
  for (const s of seasons) {
    for (const e of s.episodes) {
      const has = s.has.get(e.n);
      const due = lookUpDue(s, e.ends, has);
      // A played season's to come is its games' until it's two days old with nothing: nothing to come back for before it airs.
      if (due === null || s.theirs.has(e.n) || (s.played && e.ends > now)) continue;
      if (s.past.has(e.n)) {
        if (due <= now) left.push({ seasonId: s.id, episode: e.n, why: "past" });
        continue;
      }
      const next = nextLookUp(due, s.runs.get(e.n) ?? [], now);
      if (!next) continue;
      if ("left" in next) {
        // One that has an answer (nobody left) is left at that.
        if (!has?.full) left.push({ seasonId: s.id, episode: e.n, why: "not-found" });
        continue;
      }
      const at = Math.max(next.at, floor);
      if (Math.max(at, now) >= s.until) continue;
      const near = s.marks.some((m) => e.n <= m) ? 0 : s.marks.some((m) => e.n <= m + NEXT_FEW) ? 1 : 2;
      all.push({ seasonId: s.id, episode: e.n, ends: e.ends, at, near, airs: e.airs });
    }
  }
  const due = (l: LookUp) => l.at <= now;
  all.sort((a, b) => Number(due(b)) - Number(due(a)) || (due(a) ? a.near - b.near : a.at - b.at) || a.airs - b.airs || a.episode - b.episode);
  return {
    lookUps: all.map(({ seasonId, episode, ends, at }) => ({ seasonId, episode, ends, at })),
    next: all.length ? Math.max(all[0].at, now) : null,
    left,
  };
}

// ---------- what it's planned from ----------

interface Known {
  has: Map<number, Has>;
  /** By episode, answers filed before 2026-12-22 that said they couldn't tell anything, and were read as "nobody went home". */
  blank: Map<number, string[]>;
}

/** What there is about each episode of these seasons, by season. */
async function knownOf(seasonIds: string[]): Promise<Map<string, Known>> {
  const [{ rows: answers }, { rows: results }] = await Promise.all([
    pool.query<{ season: string; n: number; first: Date | null; newest: Date | null; ids: string[] | null; others: boolean }>(
      `SELECT ss.id::text AS season, er.episode_number AS n, min(er.researched_at) FILTER (WHERE f.whole) AS first, max(er.researched_at) FILTER (WHERE f.whole) AS newest,
              array_agg(er.id::text) FILTER (WHERE f.whole) AS ids, bool_or(NOT f.whole) AS others
         FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
        CROSS JOIN LATERAL (SELECT er.covers IS NULL OR COALESCE(jsonb_typeof(er.covers->'kinds') = 'null', false) AS whole) f
        WHERE ss.id = ANY($1::uuid[]) AND er.source <> 'combined' AND er.withdrawn_at IS NULL GROUP BY 1, 2`,
      [seasonIds]
    ),
    pool.query<{ season: string; n: number; exits: boolean; moments: boolean; decided: boolean }>(
      `SELECT d.season_id::text AS season, d.episode_number AS n, bool_or(d.kind = 'elimination') AS exits, bool_or(d.kind NOT IN ('elimination', 'noexit')) AS moments, bool_or(d.locked_at IS NOT NULL) AS decided
         FROM season_decisions d WHERE d.season_id = ANY($1::uuid[]) AND ${SAYS_SOMETHING} GROUP BY 1, 2`,
      [seasonIds]
    ),
  ]);
  const out = new Map<string, Known>(seasonIds.map((id) => [id, { has: new Map(), blank: new Map() }]));
  for (const a of answers) out.get(a.season)!.has.set(a.n, { any: true, full: a.first && a.newest ? { first: a.first.getTime(), newest: a.newest.getTime() } : null, exits: false, moments: false });
  for (const r of results) {
    const { has } = out.get(r.season)!;
    has.set(r.n, { any: true, full: has.get(r.n)?.full ?? null, exits: r.exits, moments: r.moments });
  }
  // Nobody left and nothing else, going by its answers: did they say so? (A handful of episodes, so their answers are read whole.)
  const thin = answers.filter((a) => {
    const h = out.get(a.season)!.has.get(a.n)!;
    return h.full && !h.exits && !h.moments;
  });
  if (!thin.length) return out;
  const { rows: read } = await pool.query<{ id: string; at: Date; payload: unknown }>("SELECT id::text AS id, researched_at AS at, payload FROM episode_research WHERE id = ANY($1::uuid[])", [thin.flatMap((a) => a.ids ?? [])]);
  for (const a of thin) {
    const mine = read.filter((r) => a.ids?.includes(r.id));
    const said = mine.filter((r) => saysAnything(r.payload)).map((r) => r.at.getTime());
    if (said.length === mine.length) continue;
    const { has, blank } = out.get(a.season)!;
    blank.set(a.n, mine.filter((r) => !saysAnything(r.payload)).map((r) => r.id));
    // (Decided on the desk, "nobody went home" is a person's word.)
    const decided = results.some((r) => r.season === a.season && r.n === a.n && r.decided);
    has.set(a.n, { any: a.others || decided || said.length > 0, full: said.length ? { first: Math.min(...said), newest: Math.max(...said) } : null, exits: false, moments: false });
  }
  return out;
}

/** A season's rulebook has something to find besides who leaves: what one more look-up of an episode where nobody did is for. */
async function moreToFind(seasonId: string): Promise<boolean> {
  const { data } = await seasonFormat(pool, seasonId);
  const rules = (data.rules as { research?: { award?: string; builtIn?: string }[] } | undefined)?.research ?? [];
  return rules.some((r) => !!r.award || !!r.builtIn);
}

/**
 * Of a played season's episodes with nothing in the season from anyone: the ones a game has results of its own for (its Commissioner's,
 * from before results were shared), which aren't missing; and the ones someone playing has seen past, whose results could change what
 * they've been shown (a pick that lost, a place). While nobody has, nothing anyone has seen moves.
 */
async function playedHoles(seasonId: string, episodes: number[]): Promise<{ own: Set<number>; past: Set<number> }> {
  if (!episodes.length) return { own: new Set(), past: new Set() };
  const { rows: games } = await pool.query<{ id: string; hash: string }>(
    `SELECT l.id, l.updated_at::text AS hash FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE ss.id = $1 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''`,
    [seasonId]
  );
  const { rows: people } = await pool.query<{ user_id: string; mark: number | null }>(
    "SELECT user_id, max(results_seen_through) AS mark FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id IS NOT NULL GROUP BY user_id",
    [games.map((g) => g.id)]
  );
  const states = [...(await statesAt(games)).values()];
  const seen = Math.max(0, ...people.map((p) => p.mark ?? 0), ...(await Promise.all(people.map((p) => seenThrough(p.user_id, seasonId)))));
  const latest = Math.max(0, ...states.map((s) => StateLogic.SpoilerLogic.latestWithResults(s)));
  const own = new Set(episodes.filter((n) => states.some((s) => s.episodes.some((e) => e.number === n && StateLogic.episodeHasResults(e)))));
  return { own, past: new Set(episodes.filter((n) => !own.has(n) && latest > n && seen > n)) };
}

interface Loaded {
  seasons: WatchedSeason[];
  own: { started: number[]; going: number | null };
  /** By season, Known's. */
  blank: Map<string, Map<number, string[]>>;
}

/** `since`: only episodes that ended after it (bot-month.ts: the last of the bot's allowance is for last night's). */
async function load(now: Date, since: Date | null = null): Promise<Loaded> {
  const [{ rows: every }, { rows: mine }, held] = await Promise.all([
    pool.query<{ id: string; bot: boolean; played: boolean; alone: boolean; marks: number[]; day: string }>(
      `WITH seen AS (SELECT user_id, max(day) AS day FROM user_days WHERE day >= ($1::timestamptz AT TIME ZONE '${ZONE}')::date - ${SEEN_DAYS} GROUP BY user_id),
            people AS (
              SELECT f.season_id, COALESCE(f.seen_through, 0) AS mark, x.day FROM show_follows f JOIN seen x ON x.user_id = f.user_id WHERE f.following
              UNION ALL
              SELECT ss.id, COALESCE(m.results_seen_through, 0), x.day FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} JOIN seen x ON x.user_id = m.user_id
               WHERE l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '')
       SELECT ss.id::text AS id, ss.bot_research_on AS bot, ${SEASON_PLAYED} AS played,
              NOT EXISTS (SELECT 1 FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text
                           GROUP BY l.id HAVING count(*) > 1) AS alone, p.marks, to_char(p.day, 'YYYY-MM-DD') AS day
         FROM (SELECT season_id, array_agg(DISTINCT mark) AS marks, max(day) AS day FROM people GROUP BY season_id) p
         JOIN show_seasons ss ON ss.id = p.season_id JOIN shows s ON s.id = ss.show_id
        WHERE s.kind IS DISTINCT FROM 'sport' AND s.set_up_at IS NOT NULL AND NOT s.archived AND ss.rulebook_id IS NOT NULL
          AND EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id)
          -- Getting it ready and the catch-up ask about every episode themselves.
          AND NOT EXISTS (SELECT 1 FROM season_fills f WHERE f.season_id = ss.id AND f.done_at IS NULL AND f.stuck_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM season_catchups k WHERE k.season_id = ss.id AND k.done_at IS NULL AND k.stuck_at IS NULL)`,
      [now]
    ),
    pool.query<{ at: Date; going: boolean }>("SELECT started_at AS at, finished_at IS NULL AS going FROM bot_research_runs WHERE slot = $1 AND started_at > $2", [WATCHED_SLOT, new Date(now.getTime() - DAY)]),
    heldNow(),
  ]);
  const seasons = every.filter((s) => !held.seasons.has(s.id));
  const going = mine.filter((r) => r.going && r.at.getTime() + RUNNING_STALE_MS > now.getTime()).map((r) => r.at.getTime());
  const own = { started: mine.map((r) => r.at.getTime()), going: going.length ? Math.max(...going) : null };
  const blank: Loaded["blank"] = new Map();
  if (!seasons.length) return { seasons: [], own, blank };
  const ids = seasons.map((s) => s.id);
  const [schedules, known, { rows: runs }, { rows: asks }, usual] = await Promise.all([
    seasonSchedules(ids, now),
    knownOf(ids),
    pool.query<{ season: string; episode_number: number; slot: string; kind: string; started_at: Date; ok: boolean | null }>(
      "SELECT season_id::text AS season, episode_number, slot, kind, started_at, ok FROM bot_research_runs WHERE season_id = ANY($1::uuid[]) AND kind IN ('quick', 'full')",
      [ids]
    ),
    pool.query<{ season: string; n: number; asked_at: Date }>("SELECT season_id::text AS season, episode_number AS n, asked_at FROM research_asks WHERE season_id = ANY($1::uuid[]) AND done_at IS NULL", [ids]),
    seasons.some((s) => s.bot) ? usualSchedule(pool) : undefined,
  ]);
  const out: WatchedSeason[] = [];
  for (const s of seasons) {
    const schedule = schedules.get(s.id);
    if (!schedule) continue;
    const { has, blank: unsaid } = known.get(s.id)!;
    // In a game, "nobody went home" is what its players have been shown, whatever its answer meant: theirs, never taken back here.
    if (s.played) for (const n of unsaid.keys()) has.set(n, { ...has.get(n)!, any: true });
    else blank.set(s.id, unsaid);
    const ran = runs.filter((r) => r.season === s.id);
    const episodes = schedule.episodes
      .filter((e) => e.airAt)
      .map((e) => {
        const airs = Date.parse(e.airAt!);
        return { n: e.number, airs, ends: airs + (schedule.release === "binge" ? 0 : (e.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000) };
      })
      .filter((e) => !since || e.ends > since.getTime());
    const theirs = new Set<number>();
    // One whose last try was cut off is still open with none to come: a look-up that failed.
    for (const a of asks.filter((x) => x.season === s.id))
      if (askedNext(a.asked_at, ran.filter((r) => r.slot === ASKED_SLOT && r.episode_number === a.n && r.started_at >= a.asked_at), now)) theirs.add(a.n);
    if (s.bot) {
      const season = await loadSeasonForJob(pool, s.id);
      for (const e of episodes) if (resultsAhead(season, e.n, ran, now, usual)) theirs.add(e.n);
    }
    const holes = await playedHoles(s.id, s.played ? episodes.filter((e) => e.ends <= now.getTime() && !has.get(e.n)?.any && !theirs.has(e.n)).map((e) => e.n) : []);
    for (const n of holes.own) has.set(n, { any: true, full: null, exits: false, moments: false });
    const full = new Map<number, Run[]>();
    for (const r of ran.filter((x) => x.kind === "full")) {
      // One that "worked" where there's nothing from anyone (its answer couldn't tell, or the desk cleared the episode) found nothing.
      const ok = r.ok && !has.get(r.episode_number)?.any ? false : r.ok;
      full.set(r.episode_number, [...(full.get(r.episode_number) ?? []), { own: r.slot === WATCHED_SLOT, at: r.started_at.getTime(), ok }]);
    }
    // Whether there's more to find is read off the season's rulebook, so only while one that found nobody leaving would be asked again.
    const tz = schedule.airTz;
    const thin = !s.played && episodes.some((e) => has.get(e.n)?.full && lookUpDue({ played: false, tz, more: true }, e.ends, has.get(e.n)) !== null);
    out.push({
      id: s.id,
      played: s.played,
      alone: s.alone,
      tz,
      more: thin && (await moreToFind(s.id)),
      marks: s.marks,
      until: zonedToUtc(addDays(s.day, SEEN_DAYS + 1), "00:00", ZONE).getTime(),
      episodes,
      has,
      runs: full,
      theirs,
      past: holes.past,
    });
  }
  return { seasons: out, own, blank };
}

// ---------- the clock's turn ----------

/** What's due now, in the order it's asked, and when the next comes due (now if one is; null: none to come). */
export async function lookUpsPlan(now = new Date(), since: Date | null = null): Promise<{ due: LookUp[]; next: Date | null }> {
  const { seasons, own } = await load(now, since);
  const { lookUps, next } = planLookUps(seasons, own, now.getTime());
  return { due: lookUps.filter((l) => l.at <= now.getTime()), next: next === null ? null : new Date(next) };
}

/** Whether an answer goes in, asked once it's read and before anything's stored: the season as it is now, a few minutes on. */
async function mayFile(l: LookUp, run: unknown): Promise<{ file: boolean; ok: boolean; message: string }> {
  const [has, { rows }, facts, more, schedules] = await Promise.all([
    knownOf([l.seasonId]).then((m) => m.get(l.seasonId)!.has.get(l.episode)),
    pool.query<{ played: boolean }>(`SELECT ${SEASON_PLAYED} AS played FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`, [l.seasonId]),
    factsOfRun(l.seasonId, run),
    moreToFind(l.seasonId),
    seasonSchedules([l.seasonId]),
  ]);
  const played = !!rows[0]?.played;
  const wanted = lookUpDue({ played, more, tz: schedules.get(l.seasonId)?.airTz ?? ZONE }, l.ends, has) !== null;
  const holes = played ? await playedHoles(l.seasonId, [l.episode]) : null;
  if (!wanted || holes?.own.size || holes?.past.size) return { file: false, ok: true, message: `Episode ${l.episode}: left as it is, someone filled it in or went past it meanwhile` };
  if (played && !facts.some((f) => f.kind !== "noexit")) return { file: false, ok: false, message: `Nothing found about Episode ${l.episode} but that nobody left, which isn't put in a game by itself` };
  return { file: true, ok: true, message: "" };
}

export type LookUpRun = BotRunOutcome & { job: { season: string; seasonNumber: number; seasonId: string; episode: number; slot: string; kind: "full" } };

/** The clock's turn: the look-up that's due first, asked now within `budgetMs`. Null when none is. How it went is on its run. */
export async function runDueLookUp(o: { bot?: string; budgetMs: number; now?: Date; since?: Date | null }): Promise<LookUpRun | null> {
  const t0 = Date.now();
  const now = o.now ?? new Date();
  if (o.budgetMs < NEEDS_MS) return null;
  const { seasons, own, blank } = await load(now, o.since);
  const l = planLookUps(seasons, own, now.getTime()).lookUps.find((x) => x.at <= now.getTime());
  const season = l && ((await loadSeasonForJob(pool, l.seasonId)) as { slug: string; season_number: number } | undefined);
  if (!l || !season) return null;
  const label = `${season.slug} season ${season.season_number} episode ${l.episode}`;
  console.log(`[watched-results] looking up ${label}`);
  // "Nobody left", from answers that said they couldn't tell: nobody has said it, so it goes as the episode's asked about again.
  const unsaid = blank.get(l.seasonId)?.get(l.episode);
  if (unsaid) await settleNow(l.seasonId, l.episode, async (c) => void (await c.query("UPDATE episode_research SET withdrawn_at = now() WHERE id = ANY($1::uuid[])", [unsaid])));
  const asked = await failedAsk(l.seasonId, l.episode);
  const out = await runJob(
    pool,
    { season, episode: l.episode, kind: "full", slot: WATCHED_SLOT },
    {
      ask: (prompt, x) => askBot(prompt, { ...x, budgetMs: Math.min(x?.budgetMs ?? Infinity, o.budgetMs - (Date.now() - t0)), bot: o.bot }),
      send: { ...botSend, mayFile: ({ run }) => mayFile(l, run) },
      record: recordAiUse,
    }
  );
  console.log(`[watched-results] ${label}: ${out.ok ? "ok" : "not found"} in ${out.seconds}s: ${out.message}`);
  if (asked) await settleFailedAsk(l.seasonId, l.episode, asked, { ok: out.ok, message: out.message, found: Number.isInteger(out.result?.live) ? (out.result!.live as number) : null });
  return { job: { season: season.slug, seasonNumber: season.season_number, seasonId: l.seasonId, episode: l.episode, slot: WATCHED_SLOT, kind: "full" }, ...out };
}

// ---------- the desk's ----------

export interface LeftSeason {
  seasonId: string;
  season: string;
  notFound: number[];
  past: number[];
}

/** The episodes the clock is done with that nobody has filled in, a season each (the desk's Inbox). */
export async function episodesLeft(now = new Date()): Promise<LeftSeason[]> {
  const { seasons, own } = await load(now);
  const { left } = planLookUps(seasons, own, now.getTime());
  if (!left.length) return [];
  const { rows } = await pool.query<{ id: string; season: string }>(`SELECT ss.id::text AS id, ${SEASON_NAME} AS season FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = ANY($1::uuid[]) ORDER BY 2`, [
    [...new Set(left.map((l) => l.seasonId))],
  ]);
  const of = (id: string, why: LeftEpisode["why"]) => left.filter((l) => l.seasonId === id && l.why === why).map((l) => l.episode);
  return rows.map((r) => ({ seasonId: r.id, season: r.season, notFound: of(r.id, "not-found"), past: of(r.id, "past") }));
}
