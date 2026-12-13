import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { Question, Verdict } from "@/lib/game/game-spec/index.js";
import type { SessionUser } from "../auth-helpers";
import { pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { keepsAnswers, walked } from "../answer-points";
import { gamesHere, viewWithCalls, type GameHere } from "../season-games";
import { shortOf } from "@/lib/sports/teams";
import { sportsProviders } from "./index";
import { stopwatch } from "../timing";
import type { SportsProvider } from "./types";

// A sports league's results for you (docs/design-round/sports-results-spec.md; the user, 2026-12-06, on production's Week 13 Games
// tab: "even tho I see the games I don't know the results. Did I win, lose, my picks? ... how often am I right in my guesses"). Each
// of your games in the league, graded as its own page grades it (answers.ts: the same walk at your mark, the same verdicts), kept
// small: each answer of yours with its game, what it named and how it went; your points and place, and who won it. Nothing here is
// held back for a hidden score: the client holds a game's result exactly where it holds its score (scores.tsx useGameScore), and the
// record counts only what it shows. Read whole each time (a game costs about 10 ms twice: its view and its grade).

export type PickOutcome = "right" | "wrong" | "off" | "waiting";

/** One answer of yours, about one game. */
export interface SportPick {
  /** The question's id. */
  q: string;
  /** How it's answered (side, overUnder, yesNo, choice, person, number...). */
  answer: string;
  /** The game it's about (the provider's id): each game's own for a question about each game, else the game's when it's on one. */
  event: string | null;
  /** What you named: a side's team id, "over" or "under", "yes" or "no", an option, a person's id. */
  mine: string | null;
  /** A person's name when it named one. */
  name: string | null;
  /** An over/under's line, as it played. */
  line: number | null;
  /** Right or wrong once known; off (a push, called off, a voided pick); waiting (not played or not settled yet). */
  outcome: PickOutcome;
  /** What it earned (null: counted on the question's whole, a week's pick). */
  points: number | null;
}

/** One of the games your results are on: its sides as the league lists them, away first, with the score once it's final. */
export interface ResultGame {
  id: string;
  at: string | null;
  final: boolean;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; home: boolean; score: number | null; winner: boolean | null }[];
}

export interface SportResult {
  leagueId: string;
  seasonId: string;
  name: string;
  /** Its games (provider ids), in the order they start, and the last one's start. */
  events: string[];
  at: string | null;
  over: boolean;
  players: number;
  /** Your points and place (null place: alone, or nothing scored yet). */
  you: { points: number; place: number | null; rank: string | null };
  /** Who's first (ties share it), when more than one plays. */
  winners: { id: string; name: string; you: boolean; bot: boolean }[];
  /** Everyone level (nobody won outright). */
  level: boolean;
  picks: SportPick[];
  /** Whether it's a game of questions (picks); a draft or Squares is by place only. */
  asks: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** What an answer named: a wager's or a ranked pick's own answer, else itself. */
const named = (a: unknown): string | null => {
  const x = isObj(a) && "answer" in a ? a.answer : a;
  return x == null ? null : typeof x === "string" || typeof x === "number" ? String(x) : null;
};
const outcomeOf = (v: Verdict | undefined, right: () => boolean | null): PickOutcome => {
  if (!v || v.state === "waiting") return "waiting";
  if (v.state === "off") return "off";
  const r = right();
  return r === null ? "off" : r ? "right" : "wrong";
};

/** Your sports seasons in a league ("football/nfl"): the seasons your games there are on. */
async function seasonsIn(userId: string, league: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ss.id AS season_id
       FROM league_memberships m
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND s.kind = 'sport' AND regexp_replace(s.sports_league, '^[a-z]+:', '') = $2
        AND l.state->'settings'->>'archivedAt' IS NULL`,
    [userId, league]
  );
  return rows.map((r) => r.season_id as string);
}

/** Each episode's games on a season (provider ids, in the order they start) and each game's start. */
async function eventsOf(seasonId: string): Promise<{ byEp: Map<number, string[]>; at: Map<string, string | null>; raw: Map<string, { final: boolean; teams: unknown }> }> {
  const { rows } = await pool.query(
    `SELECT e.episode, e.event_id, COALESCE(f.starts_at, e.starts_at) AS at, COALESCE(f.final, false) AS final, COALESCE(f.teams, e.teams) AS teams
       FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 ORDER BY e.episode, at NULLS LAST, e.event_id`,
    [seasonId]
  );
  const byEp = new Map<number, string[]>();
  const at = new Map<string, string | null>();
  const raw = new Map<string, { final: boolean; teams: unknown }>();
  for (const r of rows) {
    const list = byEp.get(r.episode) ?? [];
    if (!list.includes(r.event_id)) list.push(r.event_id);
    byEp.set(r.episode, list);
    at.set(r.event_id, r.at ? new Date(r.at).toISOString() : null);
    raw.set(r.event_id, { final: !!r.final, teams: r.teams });
  }
  return { byEp, at, raw };
}

/** A game's sides, away first, named and coloured from the league's own list (its team ids are the provider's). */
function gameOf(id: string, at: string | null, raw: { final: boolean; teams: unknown } | undefined, listed: Map<string, { short: string; abbreviation: string | null; color: string | null }>): ResultGame {
  const teams = Array.isArray(raw?.teams) ? (raw!.teams as { id?: unknown; name?: unknown; abbreviation?: unknown; home?: unknown; score?: unknown; winner?: unknown }[]) : [];
  const sides = teams
    .map((t) => {
      const tid = String(t.id ?? "");
      const l = listed.get(tid);
      const score = raw?.final && t.score != null && Number.isFinite(Number(t.score)) ? Number(t.score) : null;
      return { id: tid, short: l?.short ?? String(t.name ?? tid), abbreviation: l?.abbreviation ?? (typeof t.abbreviation === "string" ? t.abbreviation : null), color: l?.color ?? null, home: t.home === true, score, winner: raw?.final && typeof t.winner === "boolean" ? t.winner : null };
    })
    .sort((a, b) => Number(a.home) - Number(b.home));
  return { id, at, final: !!raw?.final, sides };
}

/** One game's result for you. */
async function resultOf(user: SessionUser, seasonId: string, h: GameHere, events: Awaited<ReturnType<typeof eventsOf>>): Promise<SportResult> {
  const g = await viewWithCalls(user, seasonId, h);
  const from = StateLogic.startEpisode(h.state) ?? 1;
  const to = StateLogic.endEpisode(h.state);
  const eps = [...events.byEp.keys()].filter((n) => n >= from && (to == null || n <= to)).sort((a, b) => a - b);
  const mine = [...new Set(eps.flatMap((n) => events.byEp.get(n) ?? []))];
  const one = mine.length === 1 ? mine[0] : null;
  const picks: SportPick[] = [];
  const asks = keepsAnswers(h.state) && !!StateLogic.piecesOf(h.state).hasQuestions;
  if (asks && h.playerId) {
    const w = await walked({ leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, mark: h.mark, rows: h.answers });
    const qs = new Map<string, Question>(StateLogic.AnswerLogic.questions(w.view).map((q: Question) => [q.id, q]));
    const { verdicts, earned } = StateLogic.AnswerLogic.grade(w.view, w.rows, w.facts);
    const cast = new Map((w.view.castaways ?? []).map((c) => [c.id, c.name]));
    for (const a of w.rows.filter((r) => r.playerId === h.playerId)) {
      const q = qs.get(a.question);
      if (!q) continue;
      const list = w.rows.filter((r) => r.question === a.question && r.episode === a.episode).map((r) => ({ playerId: r.playerId, answer: r.answer }));
      const me = { playerId: a.playerId, answer: a.answer };
      const v: Verdict | undefined = verdicts.get(`${q.id}|${a.episode}`) ?? Spec.verdictOf(q, a.episode, w.facts);
      const lineOf = (x: Verdict | undefined) => (x && "line" in x && typeof x.line === "number" ? x.line : typeof (q as { line?: unknown }).line === "number" ? ((q as { line?: number }).line as number) : null);
      // A question about each game: one pick a game, each graded alone (its own verdict, the rest of the week's left out).
      if (q.each === "game" && isObj(a.answer)) {
        for (const [event, pick] of Object.entries(a.answer)) {
          // The week's verdict once every game of it is final; until then each game settled so far is in its `live.each` (a game on
          // now is there too, still waiting).
          const each = v?.state === "known" ? v.each : v?.state === "waiting" ? v.live?.each : undefined;
          const own = isObj(each) ? (each[event] as Verdict | undefined) : undefined;
          const pv = own ?? (v && v.state !== "known" ? v : undefined);
          const outcome = outcomeOf(pv, () => Spec.isRight(q, { state: "known", right: [], each: { [event]: pv as Verdict } }, me, list, w.facts));
          picks.push({ q: q.id, answer: q.answer, event, mine: named(pick), name: null, line: lineOf(pv), outcome, points: null });
        }
        continue;
      }
      const it = named(a.answer);
      const outcome = outcomeOf(v, () => Spec.isRight(q, v as Verdict, me, list, w.facts));
      const points = outcome === "right" || outcome === "wrong" ? (earned.get(`${q.id}|${a.episode}`)?.get(h.playerId) ?? 0) : null;
      picks.push({ q: q.id, answer: q.answer, event: one ?? events.byEp.get(a.episode)?.[0] ?? null, mine: it, name: q.answer === "person" && it ? (cast.get(it) ?? null) : null, line: lineOf(v), outcome, points });
    }
  }
  const top = g.table.filter((r) => r.place === 1);
  const scored = g.table.some((r) => r.total !== 0);
  const last = mine.map((e) => events.at.get(e) ?? null).filter((x): x is string => !!x).sort().pop() ?? null;
  return {
    leagueId: h.game.leagueId,
    seasonId,
    name: h.game.name,
    events: mine,
    at: last,
    over: g.over,
    players: g.players,
    you: { points: g.you?.total ?? 0, place: g.players > 1 && scored ? (g.you?.place ?? null) : null, rank: g.players > 1 && scored ? (g.you?.rank ?? null) : null },
    winners: g.players > 1 && scored ? top.map((r) => ({ id: r.userId ?? r.playerId, name: r.name, you: r.you, bot: !!r.bot })) : [],
    level: g.players > 1 && scored && top.length === g.table.length,
    picks,
    asks,
  };
}

/** Your games in a sports league, each graded as far as you've seen; one that can't be read costs only itself. */
export async function sportsResults(user: SessionUser, league: string, providers: SportsProvider[] = sportsProviders()): Promise<{ results: SportResult[]; games: ResultGame[] }> {
  const sw = stopwatch(`results ${league}`);
  const out: SportResult[] = [];
  const games = new Map<string, ResultGame>();
  // The league's teams by id, for a game's sides (cached by the provider's wrapper; none: the stored names).
  const listed = new Map<string, { short: string; abbreviation: string | null; color: string | null }>();
  try {
    for (const t of (await providers[0]?.teams(league))?.teams ?? []) listed.set(t.id, { short: shortOf(t), abbreviation: t.abbreviation, color: t.color ?? null });
  } catch (e) {
    console.error("[sports-results] teams:", (e as Error).message);
  }
  sw.mark("teams");
  // Every season, and every game on it, side by side (BACKLOG 475: one after another, five seasons took 2 to 4.5 s on production).
  const seasons = await seasonsIn(user.id, league);
  const read = await Promise.all(
    seasons.map(async (seasonId) => {
      const [{ here }, events] = await Promise.all([sw.time(`gamesHere`, gamesHere(user, seasonId, null)), eventsOf(seasonId)]);
      const played = here.filter((h) => !h.readOnly && !h.watcher && !!h.playerId && !(h.state.settings as { archivedAt?: string | null } | undefined)?.archivedAt);
      const results = await Promise.all(
        played.map((h) =>
          sw.time("resultOf", resultOf(user, seasonId, h, events)).catch((e) => {
            console.error(`[sports-results] league ${h.game.leagueId}:`, e);
            return null;
          })
        )
      );
      return { events, results: results.filter((r): r is SportResult => !!r) };
    })
  );
  for (const { events, results } of read)
    for (const r of results) {
      out.push(r);
      for (const id of r.events) if (!games.has(id)) games.set(id, gameOf(id, events.at.get(id) ?? null, events.raw.get(id), listed));
    }
  sw.done();
  return { results: out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "") || a.name.localeCompare(b.name)), games: [...games.values()] };
}
