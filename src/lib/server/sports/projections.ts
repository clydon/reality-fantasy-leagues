import fs from "fs";
import os from "os";
import path from "path";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { sportOf } from "@/lib/sports";
import { weekAt } from "@/lib/sports/league-now";
import { ruledOut } from "@/lib/sports/ruled-out";
import { matchSleeper, slimSleeper, type CastFor, type SleeperRow } from "@/lib/sports/projections";
import { pool } from "../db";
import { cached } from "./cache";
import { sportsProviders, sportsTape } from "./index";
import type { SportsProvider } from "./types";
import { leagueNow } from "./league-now";

// Projected stat lines for a game's people (the user, 2026-12-13: "a pretty important stat before a game starts, even during, we'd like
// to know if they reach their projected stats"): for the season's next game, or the one being played, each player's projected line in
// the sport's keys (lib/sports/projections.ts), stamped on the read as `castProjections` (castaway id to { episode, stats }), never saved
// (StatsLogic.stampedKeys); the game's table scores it (StatsLogic.projectedPoints). NFL only so far: Sleeper's weekly projections
// (Rotowire's numbers; undocumented; non-commercial terms: the user's call before production), kept six hours. Under E3's sports tape
// (sportsTape()) the week's projections are a file recorded once beside the tape (~/rfl-tapes/sports/projections/sleeper-nfl-<season>-
// <week>.json), never asked. Nobody projected (another sport, a week with none): nothing stamped, and the screens say nothing.

type Db = { query: typeof pool.query };
const KEEP_MS = 6 * 3_600_000;
const TAPE_DIR = path.join(os.homedir(), "rfl-tapes", "sports", "projections");

/** NFL leagues Sleeper projects: the NFL, and E3's tape's copies of it. */
export const projects = (league: string) => league === "football/nfl" || /^football\/zt-/.test(league);

/** Sleeper's projected rows for an NFL week (the tape's file under E3's tape), or null. A check's stand-in league (`football/zt-`:
 *  the real teams and players under other ids, its weeks not the NFL's) reads the recorded week of its number, else the latest
 *  recorded, and never asks Sleeper. */
export async function sleeperWeek(season: string, week: number, league = "football/nfl", begun = false): Promise<SleeperRow[] | null> {
  const standIn = /^football\/zt-/.test(league);
  if (sportsTape() || standIn) {
    const files = fs.existsSync(TAPE_DIR) ? fs.readdirSync(TAPE_DIR).filter((f) => /^sleeper-nfl-\d{4}-\d+\.json$/.test(f)).sort() : [];
    const file = files.find((f) => new RegExp(`^sleeper-nfl-\\d{4}-${week}\\.json$`).test(f)) ?? (standIn ? files[files.length - 1] : undefined);
    return file ? (JSON.parse(fs.readFileSync(path.join(TAPE_DIR, file), "utf8")) as SleeperRow[]) : null;
  }
  // Lane 6 part 9 (the part 6 check: Sleeper's line moves mid-game): once the week has kicked off, the projection it kicked off with,
  // kept for good from the first read after its first kickoff (a slimmed week, about the size of a few box scores), so a tick says
  // "did he reach what he was projected", never a number revised as he plays.
  if (begun) {
    const fkey = `sleeper:frozen:nfl:${season}:${week}`;
    const mem = MEMORY.get(fkey);
    if (mem) return mem.rows;
    const rows = await cached(
      fkey,
      async () => {
        const r = await sleeperWeek(season, week, league);
        if (!r) throw new Error("no projections to keep");
        return r;
      },
      () => null
    ).catch(() => null);
    if (rows) MEMORY.set(fkey, { at: Date.now(), rows });
    return rows;
  }
  // Kept in this function's memory too: a hub's read readies several football games, each asking for the same week.
  const key = `sleeper:proj2:nfl:${season}:${week}`;
  const mem = MEMORY.get(key);
  if (mem && Date.now() - mem.at < MEMORY_MS) return mem.rows;
  const pos = ["QB", "RB", "WR", "TE", "K", "DEF"].map((p) => `position[]=${p}`).join("&");
  const rows = await cached(
    key,
    async () => {
      const res = await fetch(`https://api.sleeper.app/projections/nfl/${season}/${week}?season_type=regular&${pos}`, { headers: { "user-agent": "gameyourshow" } });
      if (!res.ok) throw new Error(`sleeper ${res.status}`);
      // Only what we read (slimSleeper): about 2 MB as sent, kept and read back a small part of it.
      return slimSleeper((await res.json()) as SleeperRow[]);
    },
    () => KEEP_MS
  ).catch(() => null);
  if (rows) MEMORY.set(key, { at: Date.now(), rows });
  return rows;
}
const MEMORY = new Map<string, { at: number; rows: SleeperRow[] }>();
const MEMORY_MS = 10 * 60_000;

/** Sleeper's rows for the NFL week a game at `at` is in (the league's own weeks: leagueNow), or null. */
export async function gameWeekRows(league: string, at: Date | null, providers: SportsProvider[] = sportsProviders(), begun = false): Promise<SleeperRow[] | null> {
  if (!projects(league) || !at) return null;
  const now = await leagueNow(league, { providers }).catch(() => null);
  const day = eastDay(at);
  const wk = now ? weekAt(now.weeks, day) : null;
  const week = wk ? Number(/(\d+)/.exec(wk.label)?.[1]) : NaN;
  // A check's stand-in league whose restored weeks don't line up with the clock (E3's tape moves times): its latest recorded week.
  if (!Number.isInteger(week)) return /^football\/zt-/.test(league) ? sleeperWeek(now?.season ?? "", 0, league) : null;
  return sleeperWeek(now?.season ?? String(new Date().getUTCFullYear()), week, league, begun);
}

/** The East's day of a time ("2026-12-14"). */
const eastDay = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** Whether a player's projection for a week doesn't stand: his roster rules him out (O, IR, PUP, a suspension, the IL: ruled-out.js) and
 *  he hasn't played in it (one hurt in the game keeps what he was projected). So a ruled-out starter shows no projection and counts for
 *  none of a matchup's, as Sleeper and Yahoo have it (the main session, lane 6 part 58: "Out" beside 9.4 points in the side's 88.5).
 *  Reads the state as stamped: its week's lines, its people's injuries. */
export function sitsOut(state: LeagueState, episode: number, castawayId: string): boolean {
  const code = (state as { castInjuries?: Record<string, { code: string }> }).castInjuries?.[castawayId]?.code;
  if (!ruledOut(code)) return false;
  const ep = state.episodes.find((e) => e.number === episode) as { statLines?: Record<string, unknown> } | undefined;
  return !ep?.statLines?.[castawayId];
}

export async function stampProjections<S extends LeagueState>(state: S, db: Db = pool): Promise<S> {
  try {
    if (!StateLogic.StatsLogic.on(state)) return state;
    const links = (state.castaways ?? []).filter((c) => c.seasonCastId);
    if (!links.length) return state;
    const { rows: cast } = await db.query("SELECT id, season_id, name, role, tribe_name FROM season_cast WHERE id = ANY($1::uuid[])", [links.map((c) => c.seasonCastId)]);
    if (!cast.length) return state;
    const seasonId = cast[0].season_id as string;
    // The season's next game, or the one being played: its episode's games, not final; with none left, its last (whether each player
    // reached their projection stays to be seen after it).
    const q = (final: boolean) =>
      db.query(
        `SELECT e.episode, e.league, e.event_id, COALESCE(f.starts_at, e.starts_at) AS at, COALESCE(f.teams, e.teams) AS teams
           FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
          WHERE e.season_id = $1 AND ${final ? "TRUE" : "NOT COALESCE(f.final, false)"}
          ORDER BY e.episode ${final ? "DESC" : ""}, at LIMIT 40`,
        [seasonId]
      );
    let { rows: games } = await q(false);
    if (!games.length) games = (await q(true)).rows;
    if (!games.length) return state;
    const n = Number(games[0].episode);
    const these = games.filter((g) => Number(g.episode) === n);
    const league = String(these[0].league);
    if (!projects(league) || !sportOf(league)) return state;
    // A week under way reads the projections it kicked off with (sleeperWeek's kept copy).
    const begun = these.some((g) => !!g.at && new Date(g.at).getTime() <= Date.now());
    const rows = await gameWeekRows(league, these[0].at ? new Date(these[0].at) : null, sportsProviders(), begun);
    if (!rows?.length) return state;
    // Each person's team's abbreviation, from the games' own sides ("Buffalo Bills" is BUF).
    const abbr = new Map<string, string>();
    for (const g of these) for (const t of (Array.isArray(g.teams) ? g.teams : []) as { name?: string; abbreviation?: string }[]) if (t?.name && t.abbreviation) abbr.set(t.name, t.abbreviation);
    const people: CastFor[] = cast.map((r) => ({ id: r.id as string, name: r.name as string, team: abbr.get(r.tribe_name as string) ?? null, dst: r.role === "DEF" || /D\/ST$/.test(String(r.name)) }));
    const lines = matchSleeper(rows, people);
    const sport = sportOf(league)!;
    const out: Record<string, { episode: number; stats: Record<string, number> }> = {};
    for (const c of links) {
      const line = lines.get(c.seasonCastId!);
      if (line && !sitsOut(state, n, c.id)) out[c.id] = { episode: n, stats: sport.full(line) as Record<string, number> };
    }
    if (Object.keys(out).length) (state as S & { castProjections?: typeof out }).castProjections = out;
  } catch (e) {
    console.error("[projections]", (e as Error).message);
  }
  return state;
}
