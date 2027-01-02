// What the page asks ESPN, from the phone (docs/PLAN-guests.md, "How it runs": nothing of ours is asked for anything): the day's games, one
// game's plays, and what its players have made this season. ESPN's feeds answer any page. Two addresses for the same pages: one that refuses
// or says nothing is left alone a while, twice as long each time, as direct.ts does for the app.
import { ESPN_SITE, type Answer, type Poller } from "../lib/sports/live";
import { averagesOf as makesOf, readsSeasons } from "../lib/sports/pace-breaks";
import type { ProjectedPlayer } from "../lib/sports/projections";
import type { Stats } from "../lib/sports/sport";
import type { Side } from "../new/sports/live-strip";
import type { Facts } from "./facts";
import { NFL } from "./sports";
import { secsOf } from "./times";
import type { Trouble } from "./use-game";

const HOSTS = [ESPN_SITE, "https://site.web.api.espn.com"];
const pathOf = (league: string) => `/apis/site/v2/sports/${league}`;
const WAIT_MS = 10_000;
/** Just back, one that says nothing is given up on sooner: the line it was asked on may never have come up. */
const QUICK_MS = 4_000;
const HOLD_MS = 15_000;
const HOLD_MAX_MS = 5 * 60_000;
/** A game's plays are read again at least this often while it's on, new play or not: ESPN puts a play right after it's filed. */
const AGAIN_MS = 60_000;

const held = new Map<string, { until: number; ms: number }>();

let era = 0;
/** Out of a tunnel: it was the signal that wasn't answering, and neither address has to wait for it (nor for what was asked in there and fails now). */
export const forgive = () => (era++, held.clear());
/** One of ESPN's pages as it answers, from whichever address does. */
export async function ask<T>(path: string, hosts = HOSTS, wait = WAIT_MS): Promise<T> {
  const asked = era;
  let why = "ESPN isn't answering";
  // Every address on hold: the one whose wait is up soonest, rather than nothing.
  const free = hosts.filter((h) => (held.get(h)?.until ?? 0) <= Date.now());
  const order = free.length ? free : [...hosts].sort((a, b) => held.get(a)!.until - held.get(b)!.until).slice(0, 1);
  for (const host of order) {
    try {
      const r = await fetch(host + path, { signal: AbortSignal.timeout?.(wait), credentials: "omit", referrerPolicy: "no-referrer" });
      if (r.status === 404) throw Object.assign(new Error("ESPN has no such page"), { gone: true });
      if (!r.ok) throw new Error(`ESPN answered ${r.status}`);
      const out = (await r.json()) as T;
      held.delete(host);
      return out;
    } catch (e) {
      why = (e as Error).message;
      if ((e as { gone?: boolean }).gone) throw e;
      // No signal isn't ESPN's doing.
      if (navigator.onLine === false || asked !== era) break;
      const ms = Math.min((held.get(host)?.ms ?? HOLD_MS / 2) * 2, HOLD_MAX_MS);
      held.set(host, { until: Date.now() + ms, ms });
    }
  }
  throw new Error(why);
}

/** A day's games, or a week's, or whatever's on now. */
export const scoreboard = <T>(query = "", wait?: number, league = NFL) => ask<T>(`${pathOf(league)}/scoreboard${query}`, HOSTS, wait);
export const summary = (event: string, wait?: number, league = NFL) => ask<Record<string, unknown>>(`${pathOf(league)}/summary?event=${encodeURIComponent(event)}`, HOSTS, wait);

/** The day a game is on ESPN's lists: the one it starts on in the East. */
export const dayOf = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms).replace(/-/g, "");

type Now = { id?: string; competitions?: { status?: { period?: number; displayClock?: string; type?: { name?: string } }; situation?: { lastPlay?: { id?: string } }; competitors?: { score?: string }[] }[] };
type Drive = { plays?: { id?: string }[] };

/** The game's clock by the day's scores, which have it 5 to 17 seconds before the game's own page has the play (measured over three games, 2026-12-27). */
export interface DayClock {
  period: number;
  /** "5:12", a last minute's "45.3"; "0:00" between quarters. */
  clock: string;
  /** Between quarters, or at the half. */
  between: "end" | "half" | null;
  /** When it was asked for. */
  at: number;
}
const clockOn = (c: NonNullable<Now["competitions"]>[number] | undefined, at: number): DayClock | null => {
  const [period, clock, name] = [c?.status?.period, c?.status?.displayClock, c?.status?.type?.name];
  if (!period) return null;
  if (name === "STATUS_HALFTIME" || name === "STATUS_END_PERIOD") return { period, clock: "0:00", between: name === "STATUS_HALFTIME" ? "half" : "end", at };
  return name === "STATUS_IN_PROGRESS" && clock && secsOf(clock) != null ? { period, clock, between: null, at } : null;
};

/**
 * What a live game's poller (live.ts LiveGame) asks through. The day's scores are a quarter of a game's page, so they're asked first, and
 * the game itself only once they say something's new on it, or a minute has gone by; otherwise it's handed the last answer again.
 * (Football's page has its plays by the drive, and the others' in one list.)
 * Begun afresh (`again`: back after a while), both at once, whichever's first: the clock's right before the plays are. `clock`: each time the scores have it.
 */
export function liveFetch(event: string, took: (summary: Record<string, unknown>) => void, clock: (c: DayClock) => void, league = NFL): { fetch: () => Promise<Answer>; again: () => void } {
  /** Quick asks left, since it was begun afresh. */
  let quick = 0;
  /** Each ask's own number: one that's been dropped for a newer has nothing to say when it lands. */
  let turn = 0;
  let last: { body: Record<string, unknown>; key: string | null; at: number } | null = null;
  let starts = NaN;
  const whole = async (key: string | null, mine: number, wait?: number) => {
    const body = await summary(event, wait, league);
    if (mine !== turn) throw new Error("asked again since");
    const drives = (body.drives ?? {}) as { current?: Drive; previous?: Drive[] };
    const has = (id: string) => [{ plays: body.plays } as Drive, drives.current, ...(drives.previous ?? [])].some((d) => d?.plays?.some((p) => String(p.id) === id));
    // The page can come a few seconds behind the scores: asked again next time until it has the play they named.
    const play = key?.split("|")[0];
    last = { body, key: play && !has(play) ? null : key, at: Date.now() };
    starts = Date.parse((body as { header?: { competitions?: { date?: string }[] } }).header?.competitions?.[0]?.date ?? "");
    took(body);
    return body;
  };
  const scores = async (mine: number, wait?: number): Promise<string | null> => {
    if (!last || !Number.isFinite(starts)) return null;
    const at = Date.now();
    try {
      const day = await scoreboard<{ events?: Now[] }>(`?dates=${dayOf(starts)}`, wait, league);
      if (mine !== turn) return null;
      const c = day.events?.find((e) => String(e.id) === event)?.competitions?.[0];
      const said = clockOn(c, at);
      if (said) clock(said);
      return c?.situation?.lastPlay?.id ? [c.situation.lastPlay.id, c.status?.type?.name, c.status?.period, ...(c.competitors ?? []).map((x) => x.score)].join("|") : null;
    } catch {
      // The scores didn't come: the game's own page may.
      return null;
    }
  };
  const answer = (body: Record<string, unknown>): Answer => ({ ok: true, status: 200, json: async () => body });
  return {
    again: () => {
      quick = 4;
      forgive();
    },
    fetch: async () => {
      const mine = ++turn;
      if (quick > 0) {
        quick--;
        // The last try's failures were the line's, not an address's.
        forgive();
        void scores(mine, QUICK_MS);
        const body = await whole(null, mine, QUICK_MS);
        quick = 0;
        return answer(body);
      }
      const key = await scores(mine);
      const same = last && key != null && key === last.key && Date.now() - last.at < AGAIN_MS;
      return answer(same ? last!.body : await whole(key, mine));
    },
  };
}

/** What's said of a game that isn't answering: nothing as you come back till the quick asks have failed too, and what was said stands till something comes. */
export const troubleOf = (x: Poller, was: Trouble): Trouble => (!x.failures ? (x.catching ? was : null) : navigator.onLine === false ? "signal" : x.failing ? "plays" : was);

export type TeamPage = { results?: { name?: string; leaders?: { value?: number; athlete?: { id?: string | number; displayName?: string; position?: { abbreviation?: string } }; statistics?: { name?: string; stats?: { name?: string; value?: number }[] }[] }[] }[] };
/** Where the page of a team in a sport that asks by what somebody makes a game has it (pace-breaks.ts averagesOf): its table, how many games, and its own word for each. */
const MAKES: Record<string, { table: string; games: string; stats: Record<string, string> }> = {
  basketball: { table: "game", games: "gamesPlayed", stats: { PTS: "points", FGA: "fieldGoalsAttempted", "3PA": "threePointFieldGoalsAttempted", "3PM": "threePointFieldGoalsMade" } },
  hockey: { table: "team", games: "games", stats: { SOG: "shotsTotal", G: "goals", A: "assists" } },
};
const YARDS = [["passing", "PYDS"], ["rushing", "RYDS"], ["receiving", "RECYDS"]] as const;
/** Fewer games than this and a player's average says nothing yet. */
const GAMES = 3;

/**
 * What a team's players make a game this season: what the questions about them are asked from here, where the app has projections (ours are
 * another service's, which this page may not ask). As honest over 2025: scripts/dev-test/call-odds.js --check --averages. `less`: a game
 * that's over is in its own season's numbers, so what they made in it comes off.
 */
export function averagesOf(page: TeamPage, side: string, less: Record<string, Stats> | null, league = NFL): ProjectedPlayer[] {
  const makes = readsSeasons(league) ? MAKES[league.split("/")[0]] : undefined;
  if (makes) {
    const season = (page.results?.find((r) => r.name === makes.table)?.leaders ?? []).flatMap((l) => {
      const said = new Map((l.statistics ?? []).flatMap((c) => c.stats ?? []).map((s) => [s.name, s.value ?? 0]));
      const [id, line] = [String(l.athlete?.id ?? ""), less?.[String(l.athlete?.id ?? "")]];
      if (!id) return [];
      return [{ id, name: l.athlete?.displayName ?? "", position: l.athlete?.position?.abbreviation ?? null, games: (said.get(makes.games) ?? 0) - (line ? 1 : 0), stats: Object.fromEntries(Object.entries(makes.stats).map(([k, x]) => [k, Math.max(0, (said.get(x) ?? 0) - (line?.[k] ?? 0))])) as Stats }];
    });
    const each = makesOf(league, season, new Set(season.map((p) => p.id)));
    return season.flatMap((p) => (each[p.id] && p.name ? [{ id: p.id, name: p.name, side, position: p.position, PYDS: 0, RYDS: 0, RECYDS: 0, makes: each[p.id] }] : []));
  }
  const by = new Map<string, ProjectedPlayer>();
  for (const [table, stat] of YARDS)
    for (const l of page.results?.find((r) => r.name === table)?.leaders ?? []) {
      const id = String(l.athlete?.id ?? "");
      const games = l.statistics?.find((c) => c.name === "general")?.stats?.find((s) => s.name === "gamesPlayed")?.value ?? 0;
      const line = less?.[id];
      const n = games - (line ? 1 : 0);
      if (!id || typeof l.value !== "number" || n < GAMES) continue;
      const p = by.get(id) ?? { id, name: l.athlete?.displayName ?? "", side, position: l.athlete?.position?.abbreviation ?? null, PYDS: 0, RYDS: 0, RECYDS: 0 };
      p[stat] = Math.max(0, l.value - (line?.[stat] ?? 0)) / n;
      by.set(id, p);
    }
  const all = (p: ProjectedPlayer) => p.PYDS + p.RYDS + p.RECYDS;
  return [...by.values()].filter((p) => p.name && all(p) >= 1).sort((a, b) => all(b) - all(a)).slice(0, 12);
}

/** ESPN's page of what each team's players have done, or null for one that didn't come. Asked for once: the averages and a lobby's trivia
 *  (room/trivia.ts) are both off it. */
const teams = new Map<string, Promise<TeamPage>>();
export function teamPages(sides: { id: string }[], year: number | null, league = NFL): Promise<(TeamPage | null)[]> {
  return Promise.all(
    sides.map((s) => {
      const at = `${pathOf(league)}/teams/${s.id}/athletes/statistics${year ? `?season=${year}&seasontype=2` : ""}`;
      const page = teams.get(at) ?? ask<TeamPage>(at, [...HOSTS].reverse());
      teams.set(at, page);
      return page.catch(() => (teams.delete(at), null));
    })
  );
}
/** Both teams', or whichever came (`whole`: both did, and there's nothing to ask for again): without them the questions are about the teams alone. */
export async function averages(sides: Side[], year: number | null, less: Record<string, Stats> | null, league = NFL): Promise<{ players: ProjectedPlayer[]; whole: boolean }> {
  const pages = await teamPages(sides, year, league);
  return { players: pages.flatMap((p, i) => (p ? averagesOf(p, sides[i].id, less, league) : [])), whole: pages.every((p) => p) };
}

/** Everyone's numbers over a game's plays. */
export function linesOf(f: Pick<Facts, "plays">): Record<string, Stats> {
  const out: Record<string, Stats> = {};
  for (const p of f.plays) for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (out[who] ??= {})[k] = (out[who][k] ?? 0) + v;
  return out;
}
export const seasonOf = (s: unknown) => (s as { header?: { season?: { year?: number } } })?.header?.season?.year ?? null;
