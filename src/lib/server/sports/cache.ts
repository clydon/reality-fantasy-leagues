import { easternDay } from "@/lib/game/tv-listings";
import { pool } from "../db";
import { seenOver } from "./finals-now";
import { SportsUnavailable, type SportsEvent, type SportsProvider } from "./types";

// The sports cache (db/migrations/0148 sports_cache; docs/HOSTING.md): every provider answer, already read into the provider
// shapes (types.ts, a few KB, never the provider's raw answer: an ESPN game summary is ~1 MB), kept in Postgres because a
// serverless function's memory doesn't outlive its request, and Vercel's own data cache is already over its free storage.
// How long each answer is good for comes from the answer itself:
//   leagues, search      a week
//   a league's teams     a week (L7: finding a game by team)
//   a league's standings 15 minutes (B1's Standings tab: a final moves it); an hour for a league of more than 100 teams (college:
//                        its answer is 2.6-6 MB raw) and for a league with none
//   a league's calendar  a day (L8: a league's slate: its season's stages and days or weeks)
//   a month's games      as a team's schedule; 30 days once the month is a week gone and every game in it over (L8)
//   a day's games        3 minutes while one is being played; 30 days once the day is two days gone and every game on it is over;
//                        an hour otherwise (today's, a future day's: games get added and moved)
//   a roster             a day
//   a depth chart        6 hours (~5 KB a football team's: a game's Players sheet)
//   a game's own list    a day once it says who started (~10 KB a football team's; read anew once the game's final); 2 minutes before, asked for from an
//                        hour before the start
//   a team's schedule    3 minutes while one of its games is being played; an hour when one starts within the day; else 12
//                        hours (times move, games get added)
//   a game's box score   for good once it's final; 3 minutes while it's being played; an hour before it starts
//   a game's counts      a day once it's final (L3 part 1: finals.ts saves them with the game, for good); else an hour
//   a season line        a day
//   a league's leaders   3 hours (every player's season in the sport's keys: the NFL's ~200 KB, from ~25 MB raw over three asks);
//                        the answer before it kept a week as leaders-before (docs/PLAN-player-stats.md: a hidden game's numbers)
//   a player's game log  3 hours (a few KB)
//   a team's season      12 hours (its numbers a game: the stats panel)
// When the provider doesn't answer (SportsUnavailable), an answer past its time is served instead (stale beats nothing); with
// none, the caller sees the error. A broken cache (the table missing, the database slow) never breaks a call: it just asks.
// Rows past their time for a week are pruned by the daily listings job (pruneSportsCache).

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

type Queryable = { query: typeof pool.query };

/** How long an answer is good for, in ms; null: for good. */
type Keep = number | null;

/**
 * `key`'s answer from the cache while it's good, else `ask()` (kept for as long as `keep` says). `db` and `now` are for checks.
 */
export async function cached<T>(key: string, ask: () => Promise<T>, keep: (value: T) => Keep, opts: { db?: Queryable; now?: number; fresh?: boolean } = {}): Promise<T> {
  const db = opts.db ?? pool;
  const now = opts.now ?? Date.now();
  let hit: { value: T; expires_at: Date | null } | undefined;
  // `fresh`: asked again whatever's kept (a final read again for a correction: finals.ts), and kept as the new answer.
  if (!opts.fresh) {
    try {
      hit = (await db.query("SELECT value, expires_at FROM sports_cache WHERE key = $1", [key])).rows[0];
    } catch (e) {
      console.error("[sports] cache read:", (e as Error).message);
    }
  }
  if (hit && (hit.expires_at === null || hit.expires_at.getTime() > now)) return hit.value;
  let value: T;
  try {
    value = await ask();
  } catch (e) {
    if (e instanceof SportsUnavailable && hit) return hit.value;
    throw e;
  }
  const ms = keep(value);
  try {
    await db.query(
      `INSERT INTO sports_cache (key, value, fetched_at, expires_at) VALUES ($1, $2::jsonb, now(), $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, fetched_at = now(), expires_at = EXCLUDED.expires_at`,
      [key, JSON.stringify(value ?? null), ms == null ? null : new Date(now + ms)]
    );
  } catch (e) {
    console.error("[sports] cache write:", (e as Error).message);
  }
  return value;
}

/** How long a day's games are good for (see the top). */
export function keepDay(events: SportsEvent[], date: string, now: number): Keep {
  if (events.some((e) => e.state === "in" || e.parts.some((p) => p.state === "in"))) return 3 * MIN;
  const past = date < easternDay(new Date(now), -1);
  if (past && events.every((e) => e.state === "post")) return 30 * DAY;
  // To the next one's start and no further: a day read ten minutes before tip-off said "to come" of a game most of an hour old, so a score
  // someone asked for never came. One that should have begun and hasn't (a delay): a few minutes at a time.
  const starts = events.filter((e) => e.state === "pre" && e.at && !e.called && !e.tbd).map((e) => Date.parse(e.at!) - now);
  return starts.length ? Math.min(HOUR, Math.max(3 * MIN, Math.min(...starts) + MIN)) : HOUR;
}

/** How long a team's schedule is good for (see the top). */
export function keepSchedule(events: SportsEvent[] | null, now: number): Keep {
  if (events?.some((e) => e.state === "in")) return 3 * MIN;
  if (events?.some((e) => e.state === "pre" && e.at && Date.parse(e.at) < now + DAY)) return HOUR;
  return 12 * HOUR;
}

/** How long a month's games are good for (L8): a team's schedule's, and 30 days once the month's a week gone and every game over. */
export function keepMonth(events: SportsEvent[], month: string, now: number): Keep {
  const [y, m] = month.split("-").map(Number);
  if (Date.UTC(y, m, 8) < now && events.every((e) => e.state === "post")) return 30 * DAY;
  return keepSchedule(events, now);
}

/** The last day's games of a league kept from anyone's asking, however old: for who plays who, never how it stands. Null: never asked. */
export async function keptDay(league: string, date: string, opts: { providerId?: string; prefix?: string; db?: Queryable } = {}): Promise<SportsEvent[] | null> {
  const { rows } = await (opts.db ?? pool).query("SELECT value FROM sports_cache WHERE key = $1", [`${opts.prefix ?? ""}${opts.providerId ?? "espn"}:events:${league}:${date}`]);
  return (rows[0]?.value as SportsEvent[] | undefined) ?? null;
}

/**
 * These leagues' calendars, days and teams (whose colours a day comes without) as they're kept, whatever their age, all read in one go: a
 * provider that answers from that alone and never asks anyone (a page that can't wait: first.ts). What isn't kept is SportsUnavailable, and so is
 * every day of a league after its first missing one, so the next game found is the next there is. `fresh`: the days are all there and still in
 * their time.
 */
export async function keptAlone(leagues: string[], days: string[], o: { providerId?: string; prefix?: string; now?: number; db?: Queryable } = {}): Promise<{ provider: SportsProvider; fresh: boolean }> {
  const db = o.db ?? pool;
  const id = o.providerId ?? "espn";
  const key = (...parts: string[]) => `${o.prefix ?? ""}${id}:${parts.join(":")}`;
  const { rows } = await db.query("SELECT key, value, expires_at FROM sports_cache WHERE key = ANY($1::text[])", [leagues.flatMap((l) => [key("calendar", l), key("teams", l), ...days.map((d) => key("events", l, d))])]);
  const kept = new Map((rows as { key: string; value: unknown; expires_at: Date | null }[]).map((r) => [r.key, r]));
  const of = async <T>(k: string): Promise<T> => {
    const r = kept.get(k);
    if (!r) throw new SportsUnavailable(`not kept: ${k}`);
    return r.value as T;
  };
  const gap = new Map(leagues.map((l) => [l, days.find((d) => !kept.has(key("events", l, d)))]));
  const provider: Pick<SportsProvider, "id" | "calendar" | "eventsOn" | "teams"> = {
    id,
    calendar: (l) => of(key("calendar", l)),
    eventsOn: async (l, d) => {
      const from = gap.get(l);
      if (from && d >= from) throw new SportsUnavailable(`not kept from ${from}: ${l}`);
      return of(key("events", l, d));
    },
    teams: (l) => of(key("teams", l)),
  };
  const now = o.now ?? Date.now();
  return { provider: provider as SportsProvider, fresh: leagues.every((l) => days.every((d) => ((r) => !!r && (!r.expires_at || r.expires_at.getTime() > now))(kept.get(key("events", l, d))))) };
}

/** The games over in a day's scores just asked for, begun in the last half a day: each one's final is kept and told now, not at the hour (finals-now.ts). */
const justOver = (league: string, events: SportsEvent[]) => events.filter((e) => e.final && e.at && Date.now() - Date.parse(e.at) < DAY / 2).forEach((e) => void seenOver(league, e.id));

/**
 * A provider whose every answer goes through the cache. `prefix` keeps a check's rows apart ("zt-sports:"), so it can remove
 * them after; `db` and `now` are for checks too.
 */
export function withCache(p: SportsProvider, opts: { prefix?: string; db?: Queryable; now?: () => number } = {}): SportsProvider {
  const key = (...parts: (string | number)[]) => `${opts.prefix ?? ""}${p.id}:${parts.join(":")}`;
  const at = () => ({ db: opts.db, now: opts.now?.() });
  return {
    id: p.id,
    name: p.name,
    leagues: () => cached(key("leagues"), () => p.leagues(), () => 7 * DAY, at()),
    find: (text) => cached(key("find", text.trim().toLowerCase().replace(/\s+/g, " ")), () => p.find(text), () => 7 * DAY, at()),
    eventsOn: (league, date) => {
      const o = at();
      return cached(key("events", league, date), () => p.eventsOn(league, date).then((events) => (opts.prefix || justOver(league, events), events)), (events) => keepDay(events, date, o.now ?? Date.now()), o);
    },
    // L8: a month's games (a slate's fixtures) keep as a team's schedule does, and for good-ish once the month's long over.
    eventsIn: (league, month) => {
      const o = at();
      return cached(key("month", league, month), () => p.eventsIn(league, month), (events) => keepMonth(events, month, o.now ?? Date.now()), o);
    },
    calendar: (league) => cached(key("calendar", league), () => p.calendar(league), (c) => (c ? DAY : HOUR), at()),
    schedule: (league, team, sopts = {}) => {
      const o = at();
      return cached(key("schedule", league, team, sopts.season ?? "now", sopts.type ?? "now"), () => p.schedule(league, team, sopts), (events) => keepSchedule(events, o.now ?? Date.now()), o);
    },
    teams: (league) => cached(key("teams", league), () => p.teams(league), () => 7 * DAY, at()),
    standings: (league) => cached(key("standings", league), () => p.standings(league), (s) => (s && s.groups.reduce((n, g) => n + g.entries.length, 0) <= 100 ? 15 * MIN : HOUR), at()),
    roster: (league, team) => cached(key("roster", league, team), () => p.roster(league, team), () => DAY, at()),
    ...(p.depthChart ? { depthChart: (league: string, team: string) => cached(key("depth", league, team), async () => (await p.depthChart!(league, team)) ?? null, () => 6 * HOUR, at()) } : {}),
    ...(p.gameList
      ? {
          gameList: (league: string, event: string, team: string, go?: { over?: boolean }) =>
            cached(key("list", league, event, team, ...(go?.over ? ["final"] : [])), async () => (await p.gameList!(league, event, team, go)) ?? null, (l) => (l?.some((x) => x.started) ? DAY : 2 * MIN), at()),
        }
      : {}),
    boxScore: (league, event) =>
      cached(key("box", league, event), () => p.boxScore(league, event), (b) => (b?.final ? null : b?.state === "in" ? 3 * MIN : b?.state === "post" ? DAY : HOUR), at()),
    // L3 parts 1 and 3: a game's or an event's counts, asked once it's final and saved with it (finals.ts), so the cache keeps
    // them a day.
    game: (league, event, go) => cached(key("game", league, event), () => p.game(league, event), (g) => (g?.final ? DAY : HOUR), { ...at(), fresh: go?.fresh }),
    seasonStats: (league, athlete, season) => cached(key("season", league, athlete, season), () => p.seasonStats(league, athlete, season), () => DAY, at()),
    // docs/PLAN-player-stats.md 1.1: a league's leaders, 3 hours (~200 KB for the NFL); before asking again the answer it replaces
    // is kept as `leaders-before` (a week), so someone hiding a game that's started since still has the numbers from before it.
    ...(p.leaders
      ? {
          leaders: (league: string, season?: number) => {
            const o = at();
            // A season that's over doesn't move: a week.
            if (season) return cached(key("leaders", league, season), async () => (await p.leaders!(league, season)) ?? null, (l) => (l ? 7 * DAY : HOUR), o);
            return cached(key("leaders", league), async () => {
              await keepBefore(key("leaders", league), key("leaders-before", league), o.db);
              return (await p.leaders!(league)) ?? null;
            }, (l) => (l ? 3 * HOUR : HOUR), o);
          },
        }
      : {}),
    // The stats panel's season a game (~1 KB a team): 12 hours (a week's games move it once).
    ...(p.teamSeason ? { teamSeason: (league: string, team: string) => cached(key("team-season", league, team), async () => (await p.teamSeason!(league, team)) ?? null, (s) => (s ? 12 * HOUR : HOUR), at()) } : {}),
    // 1.2: a player's game log, 3 hours (a few KB).
    ...(p.gameLog ? { gameLog: (league: string, athlete: string) => cached(key("gamelog", league, athlete), async () => (await p.gameLog!(league, athlete)) ?? null, () => 3 * HOUR, at()) } : {}),
    // A final's plays for a part of the game, asked once and kept in sports_plays (finals.ts keepPlays): passed through, not cached
    // (lane 6 part 41: left out here, no part game's plays were ever kept, and a "1st half" question unsettled at the final).
    ...(p.plays ? { plays: (league: string, event: string) => p.plays!(league, event) } : {}),
  };
}

/** The answer `from` holds now, copied to `to` before `from` is asked again (kept a week, then pruned). */
async function keepBefore(from: string, to: string, db: Queryable = pool): Promise<void> {
  try {
    await db.query(
      `INSERT INTO sports_cache (key, value, fetched_at, expires_at) SELECT $2, value, fetched_at, now() + interval '7 days' FROM sports_cache WHERE key = $1 AND value IS NOT NULL AND value <> 'null'::jsonb
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, fetched_at = EXCLUDED.fetched_at, expires_at = EXCLUDED.expires_at`,
      [from, to]
    );
  } catch (e) {
    console.error("[sports] cache keep:", (e as Error).message);
  }
}

/** A league's leaders as they were before the latest ask (cache.ts keepBefore), or null. */
export async function leadersBefore<T>(providerId: string, league: string, o: { prefix?: string; db?: Queryable } = {}): Promise<T | null> {
  try {
    const { rows } = await (o.db ?? pool).query("SELECT value FROM sports_cache WHERE key = $1", [`${o.prefix ?? ""}${providerId}:leaders-before:${league}`]);
    return (rows[0]?.value as T | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Rows a week past their time (the daily listings job). */
export async function pruneSportsCache(db: Queryable = pool): Promise<number> {
  const { rowCount } = await db.query("DELETE FROM sports_cache WHERE expires_at < now() - interval '7 days'");
  return rowCount ?? 0;
}
