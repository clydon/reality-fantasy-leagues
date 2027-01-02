import * as Air from "@/lib/game/air-schedule.js";
import { airingLengths, showAlone } from "@/lib/game/airing-length";
import { dayBegun, dayNoon, dayOf, dayOnly, dayStart, dropNoHour, saysNoHour, seenFrom } from "@/lib/game/day-only";
import { once } from "./request-once";
import { finalResultsAt } from "@/lib/game/final-results.js";
import { pool } from "./db";
import { ask } from "./ask";

// A season's episodes as the new design lists them (the show header, Home, its week), on the same
// clock lineups lock by: air-schedule.js episodeAirTime over the season_air_dates view (research's exact
// starts, then the wiki's dates, then weekly from the premiere). With each episode's length (research), and
// its title and note (season_episodes, else the wiki's title). Nothing here is a spoiler: when it airs, how
// long it runs and the title the listings carry.
//
// Weekly guesses are computed here, never stored (db/migrations/0104 says why).

export interface ScheduledEpisode {
  number: number;
  /** When it starts (UTC ISO), or null when there's nothing to go on. One known only by its day is marked as that (lib/game/day-only.ts). */
  airAt: string | null;
  /** When a live game closes for it, where that isn't as it starts: midnight as its day begins, for one with no hour (air-schedule.js dayLock). */
  locksAt?: string;
  /** Somebody gave this date (a listing, research, a drop); false: it's weekly from the one before. */
  said: boolean;
  /** How long it runs: research's figure for this episode, else the season's episode length (0066). */
  runtimeMin: number | null;
  /** How long the show is without its ads, where that's known (airing-length.ts). */
  showMin?: number;
  title: string | null;
  note: string | null;
}

export interface SeasonSchedule {
  release: "weekly" | "nightly" | "binge";
  dropAt: string | null;
  airTz: string;
  episodeCount: number | null;
  episodes: ScheduledEpisode[];
  /** A sport's weeks with a linked game in progress when it was read (sports_events: in, not final), for onNow. */
  underway?: number[];
}

/** How long an episode is taken to run when neither research nor the season says (0066: null means an hour). */
export const DEFAULT_RUNTIME_MIN = 60;
// How far ahead a season with no episode count lists episodes, and its most.
export const LOOKAHEAD_MS = 8 * 24 * 3600 * 1000;
const MAX_EPISODES = 100;

const keys = (o: Record<string, unknown> | null | undefined) => Object.keys(o || {}).map(Number).filter((n) => Number.isInteger(n) && n > 0);

/** The schedules of these seasons, by season id (a season that doesn't exist is absent). */
export function seasonSchedules(seasonIds: string[], now?: Date): Promise<Map<string, SeasonSchedule>> {
  // Once a request (request-once.ts) when it's for now; each caller gets its own Map (the schedules in it are shared: read only).
  if (now) return readSchedules(seasonIds, now);
  return once(`schedules:${[...new Set(seasonIds)].sort().join(",")}`, () => readSchedules(seasonIds, new Date())).then((m) => new Map(m));
}

async function readSchedules(seasonIds: string[], now: Date): Promise<Map<string, SeasonSchedule>> {
  const out = new Map<string, SeasonSchedule>();
  const ids = [...new Set(seasonIds)].sort();
  if (!ids.length) return out;
  const { rows } = await ask(
    pool,
    `SELECT ss.id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz,
            ss.release, ss.drop_at, ss.episode_count, ss.episode_minutes, ss.status, sad.air_dates, sad.runtimes, (SELECT s.kind FROM shows s WHERE s.id = ss.show_id) AS kind, (SELECT s.listing->>'network' FROM shows s WHERE s.id = ss.show_id) AS network,
            (SELECT jsonb_object_agg(se.number::text, jsonb_build_object('title', se.title, 'note', se.note))
               FROM season_episodes se WHERE se.season_id = ss.id AND (se.title IS NOT NULL OR se.note IS NOT NULL)) AS extra,
            (SELECT jsonb_object_agg(e->>'number', e->>'title')
               FROM wiki_extractions we, jsonb_array_elements(we.payload->'episodes') e
              WHERE we.show_id = ss.show_id AND we.season_number = ss.season_number AND we.kind = 'episodes'
                AND e->>'title' IS NOT NULL AND e->>'number' IS NOT NULL) AS wiki_titles,
            (SELECT array_agg(DISTINCT e.episode ORDER BY e.episode) FROM season_events e
               JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
              WHERE e.season_id = ss.id AND f.state = 'in' AND NOT f.final) AS underway
       FROM show_seasons ss LEFT JOIN season_air_dates sad ON sad.season_id = ss.id
      WHERE ss.id = ANY($1::uuid[])`,
    [ids]
  );
  for (const r of rows) {
    const season = { premiereDate: r.premiere_date, airTime: r.air_time, airTz: r.air_tz, release: r.release, dropAt: r.drop_at, sport: r.kind === "sport" };
    const dates = (r.air_dates || {}) as Record<string, string>;
    const runtimes = (r.runtimes || {}) as Record<string, number>;
    const extra = (r.extra || {}) as Record<string, { title: string | null; note: string | null }>;
    const wikiTitles = (r.wiki_titles || {}) as Record<string, string>;
    const dropAt = r.drop_at ? new Date(r.drop_at).toISOString() : null;
    // A listing with a day and no hour: its own starts come marked as that (day-only.js), and the ones worked out from them are as well, by the day they
    // fall on where it airs. (A sport's games say their own hours.)
    const noHour = r.kind !== "sport" && saysNoHour(r.air_time, Object.values(dates));
    const bareDrop = r.kind !== "sport" && r.release === "binge" && dropNoHour(r.air_time, dropAt);
    const airAt = (n: number) => {
      const at = Air.episodeAirTime(season, n, dates);
      if (!at || dates[n] != null || dayOnly(at.getTime())) return at;
      if (r.release === "binge") return bareDrop ? dayNoon(at.toISOString()) : at;
      return noHour ? dayStart(Air.localDate(at, r.air_tz || "America/New_York")) : at;
    };

    let last = r.episode_count as number | null;
    if (!last) {
      last = Math.max(0, ...keys(dates), ...keys(runtimes), ...keys(extra), ...keys(wikiTitles));
      // A season still on the air lists through what's coming up in the next week, so Up next has it.
      if (r.status !== "completed" && r.release !== "binge") {
        const horizon = now.getTime() + LOOKAHEAD_MS;
        for (let n = last + 1; n <= MAX_EPISODES; n++) {
          const at = airAt(n);
          if (!at) break;
          last = n;
          if (at.getTime() > horizon) break;
        }
      }
    }
    const listed = Array.from({ length: Math.min(last, MAX_EPISODES) }, (_, i) => (Number.isInteger(runtimes[i + 1]) ? runtimes[i + 1] : ((r.episode_minutes as number | null) ?? null)));
    // (Some are listed without their ads: airing-length.ts. All at once, or a game, and there's no usual night.)
    const once = r.release === "binge" || r.kind === "sport";
    const aired = once ? listed : airingLengths(listed, r.network as string | null);
    const episodes: ScheduledEpisode[] = [];
    for (let n = 1; n <= Math.min(last, MAX_EPISODES); n++) {
      const at = airAt(n);
      // (One the listing hasn't dated yet closes at the start it's worked out to have, till it's dated.)
      const locks = at && dayOnly(at.getTime()) ? (Air.dayLock(season, n, dates) ?? Air.episodeAirTime(season, n, dates)) : null;
      episodes.push({
        number: n,
        airAt: at ? at.toISOString() : null,
        ...(locks ? { locksAt: locks.toISOString() } : {}),
        said: dates[n] != null || r.release === "binge",
        runtimeMin: aired[n - 1],
        ...((min) => (min ? { showMin: min } : {}))(once ? null : showAlone(listed[n - 1], aired[n - 1], r.network as string | null)),
        title: extra[n]?.title ?? wikiTitles[n] ?? null,
        note: extra[n]?.note ?? null,
      });
    }
    out.set(r.id, {
      release: r.release,
      dropAt: dropAt && bareDrop ? dayNoon(dropAt).toISOString() : dropAt,
      airTz: r.air_tz,
      episodeCount: r.episode_count ?? null,
      episodes,
      underway: ((r.underway ?? []) as number[]).filter((n) => Number.isInteger(n)),
    });
  }
  return out;
}

/** When each episode's final results are in for players (final-results.js: 12:00 noon the day after it airs, the season's zone). */
export function finalAtOf(schedule: SeasonSchedule | undefined): (n: number) => string | null {
  return (n) => {
    const airAt = schedule?.episodes.find((e) => e.number === n)?.airAt;
    return airAt ? (finalResultsAt(airAt, schedule!.airTz)?.toISOString() ?? null) : null;
  };
}

/** Something says when its episodes air (a premiere, a listing's dates, research's starts, or a drop): the desk's "no schedule". */
export function hasSchedule(schedule: SeasonSchedule | undefined): boolean {
  return !!schedule && (schedule.episodes.some((e) => e.airAt) || !!schedule.dropAt);
}

/**
 * The episode on now or coming up next (the first that hasn't finished), and whether it's on now. A streaming season that drops
 * every episode at once (step 14) is never on: before the drop its first episode is up next, from the drop on nothing is (they're
 * all out, to watch at your own pace), so no On now, no live watch along and no live airing to plan.
 */
export function upNext(schedule: SeasonSchedule | undefined, now = new Date()): (ScheduledEpisode & { live: boolean }) | null {
  const binge = schedule?.release === "binge";
  for (const ep of schedule?.episodes ?? []) {
    if (!ep.airAt) continue;
    const start = new Date(ep.airAt).getTime();
    // (One whose hour nobody has said is out that day, to watch when you like: it's never on.)
    if (binge || dayOnly(start)) {
      if (start > now.getTime()) return { ...ep, live: false };
      continue;
    }
    const end = start + (ep.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000;
    if (end > now.getTime()) return { ...ep, live: start <= now.getTime() };
  }
  return null;
}

/**
 * The episode Up next says (Home's hero, the show's header): a sport's week with a game under way, else upNext. A week of several
 * games runs past its first game's window (its air time: slate.ts), so upNext alone passes to the week after while the week's later
 * games are on, and Home's hero said "All set for Wk 4" with the week's game live on the strip under it (the sports lane, part 48).
 * While a game of yours is on, Up next names its week, never a later one.
 */
export function onNow(schedule: SeasonSchedule | undefined, now = new Date()): (ScheduledEpisode & { live: boolean }) | null {
  const on = schedule?.underway?.length ? schedule.episodes.find((e) => schedule.underway!.includes(e.number)) : undefined;
  return on ? { ...on, live: true } : upNext(schedule, now);
}

/**
 * An episode as someone may be told about it: its title only once they've seen it (step 10: the TV listings carry a title
 * for every episode, and one that's aired can give it away). `seen` is guard.ts' seenThrough (Infinity: everything).
 */
export function titledFor<T extends { number: number; title: string | null }>(ep: T, seen: number): T {
  return ep.number <= seen || !ep.title ? ep : { ...ep, title: null };
}

/** An aired episode as the where stepper shows it (watching/where.tsx), so stepping says which one it is. */
export interface StepEpisode {
  number: number;
  airAt: string | null;
  title: string | null;
}

/**
 * The aired episodes for the where stepper: when each aired, and its title as titledFor lets it out, except a sport's, whose
 * titles are the matchups listed before each game ("Game 4: Brewers at Rays") and give nothing away.
 */
export function stepEpisodes(episodes: { number: number; airAt: string | null; title: string | null }[], aired: number, seen: number, kind: string | null): StepEpisode[] {
  return episodes
    .filter((e) => e.number <= aired)
    .map((e) => ({ number: e.number, airAt: e.airAt, title: kind === "sport" || e.number <= seen ? e.title : null }));
}

/** The latest episode that has aired (started), or 0. */
export function latestAired(schedule: SeasonSchedule | undefined, now = new Date()): number {
  let n = 0;
  for (const ep of schedule?.episodes ?? []) if (ep.airAt && new Date(ep.airAt).getTime() <= now.getTime()) n = ep.number;
  return n;
}

/**
 * How far somebody may say they've watched: the latest that's out, or whose day has begun where nobody has said its hour. A streamer's can come out at three in
 * the morning, and whoever's seen it knows that better than we do. Nothing's said to be out by this, and nobody's offered it.
 */
export function latestBegun(schedule: SeasonSchedule | undefined, now = new Date()): number {
  let n = 0;
  for (const ep of schedule?.episodes ?? []) if (ep.airAt && seenFrom(Date.parse(ep.airAt)) <= now.getTime()) n = ep.number;
  return n;
}

/** That, for a show's own page and Home (`begun`): only while there is one, past the latest that's out. */
export function begunOf(schedule: SeasonSchedule | undefined, now = new Date()): { begun?: number } {
  const n = latestBegun(schedule, now);
  return n > latestAired(schedule, now) ? { begun: n } : {};
}

/**
 * A season as it stands for somebody who's watched through `seen`, or said that far is out (said-out.ts seasonFor): one on its day, before the evening we'd call
 * it out by, is out for them from as that day began (what's next is the one after). Anybody else's is as it was, and so is theirs on every other day: the same
 * schedule, not a copy.
 */
export function outFor(schedule: SeasonSchedule | undefined, seen: number, now = new Date()): SeasonSchedule | undefined {
  const early = (e: ScheduledEpisode) => {
    if (!e.airAt || !Number.isFinite(seen) || e.number > seen) return false;
    const at = Date.parse(e.airAt);
    return at > now.getTime() && seenFrom(at) <= now.getTime();
  };
  if (!schedule?.episodes.some(early)) return schedule;
  return { ...schedule, episodes: schedule.episodes.map((e) => (early(e) ? { ...e, airAt: dayBegun(dayOf(Date.parse(e.airAt!))).toISOString() } : e)) };
}

/** The latest episode that has finished (started and run its length; a streaming season's are out as they drop), or 0: what
 *  Live's "Seen it?" asks about (keep-up.ts). */
export function latestEnded(schedule: SeasonSchedule | undefined, now = new Date()): number {
  const binge = schedule?.release === "binge";
  let n = 0;
  for (const ep of schedule?.episodes ?? []) {
    if (!ep.airAt) continue;
    const end = new Date(ep.airAt).getTime() + (binge || dayOnly(Date.parse(ep.airAt)) ? 0 : (ep.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000);
    if (end <= now.getTime()) n = ep.number;
  }
  return n;
}
