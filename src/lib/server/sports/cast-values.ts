import StateLogic from "@/lib/game/state-logic.js";
import { statLine } from "@/lib/game/sequence/stats.js";
import { playsOf } from "@/lib/game/auction-team.js";
import type { LeagueState } from "@/lib/game/types";
import { sportOf } from "@/lib/sports";
import { backupsOf } from "@/lib/sports/leaders";
import { pool } from "../db";
import { sportsProviders } from "./index";

// Each player's season so far at a game's own table (round e3x, BACKLOG 471): points a game, from the provider's league leaders (their
// games played and season totals), scored by the game's points (sequence/stats.js statLine, the sport's derived stats added). A game on
// one game has no points of its own before it's played, so its draft list said "–" for everyone and a computer player drafted in roster
// order (backups: Trubisky, Coleman, Jennings, 0 points). Each is brought to how often his position plays (auction-team.js playsOf: a
// starting pitcher's 20 a game, one day in five, was worth five hitters). Stamped per read and per write as `castValues` (castaway id to points a game),
// never saved (StatsLogic.stampedKeys); the bots' ratings read it (bot-logic.js), and the draft room shows it while the game has none.
// A team defense isn't one of the leaders (no line), so it has none. The leaders are read at most once an hour a league.

type Db = { query: typeof pool.query };
type Person = { games: number; stats: Record<string, number>; pos: string; backup: boolean };
const MEMO_MS = 3_600_000;
const memo = new Map<string, { at: number; people: Map<string, Person> | null }>();

async function peopleOf(league: string): Promise<Map<string, Person> | null> {
  const hit = memo.get(league);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.people;
  let people: Map<string, Person> | null = null;
  try {
    const p = sportsProviders()[0];
    const got = p?.leaders ? await p.leaders(league) : null;
    const backups = got ? backupsOf(sportOf(league)?.oneStarts ?? [], got.people) : new Set<string>();
    people = got ? new Map(got.people.map((x) => [String(x.id), { games: x.games, stats: x.stats, pos: x.position ?? "", backup: backups.has(x.id) }])) : null;
  } catch {
    people = null;
  }
  memo.set(league, { at: Date.now(), people });
  if (memo.size > 40) memo.delete(memo.keys().next().value!);
  return people;
}

export async function stampCastValues<S extends LeagueState>(state: S, db: Db = pool): Promise<S> {
  if (!StateLogic.StatsLogic.on(state)) return state;
  const links = (state.castaways ?? []).filter((c) => c.seasonCastId);
  if (!links.length) return state;
  const { rows } = await db.query("SELECT id, season_id, provider_ids->>'espn' AS espn FROM season_cast WHERE id = ANY($1::uuid[])", [links.map((c) => c.seasonCastId)]);
  if (!rows.length) return state;
  // Its league, from its games, else from the league's own season (a slate's games are linked a week ahead: a draft in the preseason has none).
  const { rows: lg } = await db.query(
    "SELECT league FROM (SELECT league, 1 AS n FROM season_events WHERE season_id = $1 UNION ALL SELECT league, 2 FROM sports_slates WHERE season_id = $1) x WHERE league IS NOT NULL ORDER BY n LIMIT 1",
    [rows[0].season_id]
  );
  const league = lg[0]?.league as string | undefined;
  const sport = league ? sportOf(league) : null;
  if (!league || !sport) return state;
  const people = await peopleOf(league);
  if (!people) return state;
  const score = StateLogic.gameOf(state).score as never;
  const espn = new Map(rows.map((r) => [r.id as string, r.espn as string | null]));
  const plays = playsOf([...people.values()]);
  const out: Record<string, number> = {};
  for (const c of links) {
    const id = espn.get(c.seasonCastId!);
    const p = id ? people.get(id) : undefined;
    // A backup goalie or quarterback most likely sits: no number, so a computer player never leads with him (leaders.ts backupsOf).
    if (!p || !(p.games > 0) || p.backup) continue;
    const total = statLine(score, sport.full(p.stats)).points;
    out[c.id] = Math.round((total / p.games) * (plays.get(p.pos) ?? 1) * 10) / 10;
  }
  (state as S & { castValues?: Record<string, number> }).castValues = out;
  return state;
}
