import type { GameCalls } from "@/lib/game/game-view";
import { gameView } from "@/lib/game/game-view";
import type { RevealPart, RevealSheet } from "@/lib/game/episode-view";
import { factsIn, lateSeats, type RevealFacts } from "@/lib/game/reveal-facts";
import StateLogic from "@/lib/game/state-logic.js";
import { pool } from "./db";
import { sharesSql } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { paceMarks, type MarkMemo } from "./own-pace-seats";
import type { GameHere } from "./season-games";

// What the reveal's cards are made from (lib/game/reveal-facts.ts), a game at a time: who in it has watched the episode, what everybody who has did, and where whoever hasn't has got to. Read from
// each account's own mark, so nobody's answers, lineup or stakes leave here before that person's past the episode themselves.

/** How far everybody in a game has watched, and who of them hasn't watched episode `n`. Marks that can't be read: everybody else is taken not to have. */
export interface Watched {
  marks: ReadonlyMap<string, number> | null;
  late: ReadonlyMap<string, number | null>;
}
export async function watchedIn(h: GameHere, n: number, memo?: MarkMemo): Promise<Watched> {
  // (A sport's results are everybody's as they come in, and its reveal is as it was.)
  if (StateLogic.StatsLogic.readsGames(h.state)) return { marks: await paceMarks(h.game.leagueId, h.state, pool, memo).catch(() => null), late: new Map() };
  const marks = await paceMarks(h.game.leagueId, h.state, pool, memo, true).catch((e) => {
    console.error(`[reveal] marks ${h.game.leagueId}:`, e);
    return null;
  });
  return { marks, late: lateSeats(h.state, h.playerId, n, marks) };
}

/** One of your games that night, as it was read for the reveal. */
export interface ToldGame {
  h: GameHere;
  part: RevealPart;
  sheet?: RevealSheet;
  watched: Watched;
  stood: Stood;
}
/** What each of them who hasn't watched has, where they've got to (who isn't here: what they had before tonight); and who of them lets how far be told. */
export interface Stood {
  held: Map<string, number>;
  told: Set<string>;
}

/** Where whoever hasn't watched it stands. `at`: the game's answers as they stood at a mark, for one further back than the episode before (season-episodes.ts). */
export async function stoodIn(h: GameHere, n: number, late: Watched["late"], at: (mark: number) => Promise<GameCalls | null | undefined>): Promise<Stood> {
  const held = new Map<string, number>(), told = new Set<string>();
  if (!late.size) return { held, told };
  const { rows } = await pool.query(
    `SELECT m.player_id, bool_and(${sharesSql("where", "m.user_id", "ss.id")}) AS told FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.league_id = $1 AND m.player_id = ANY($2::text[]) GROUP BY m.player_id`,
    [h.game.leagueId, [...late.keys()]]
  );
  for (const r of rows) if (r.told) told.add(r.player_id as string);
  // (A game won by episodes counts those: the table has both.)
  const back = [...new Set([...late.values()].filter((m): m is number => m !== null && m < n - 1))];
  for (const mark of back) {
    const then = gameView(h.ref, h.state, h.playerId, mark, h.userOf, (await at(mark).catch(() => null)) ?? undefined);
    for (const [id, m] of late) if (m === mark) held.set(id, then.weeksWon ? (then.weeksWon[id] ?? 0) : (then.table.find((r) => r.playerId === id)?.total ?? 0));
  }
  return { held, told };
}

/**
 * Each game's card, in the page's order. A sport's reveal keeps its own slides (nobody's drawn it). A game in stages is told by the stage played that night, and counted by the whole.
 */
export function cardsOf(games: ToldGame[], n: number): RevealFacts[] {
  const ids = new Set(games.map((x) => x.part.leagueId));
  return games
    .filter((x) => !(x.part.stageOf && ids.has(x.part.stageOf)) && !StateLogic.StatsLogic.readsGames(x.h.state))
    .flatMap((whole): RevealFacts[] => {
      const stage = whole.part.stages ? games.find((x) => x.part.stageOf === whole.part.leagueId && !x.part.ended && (x.part.lineup || x.part.game)) : undefined;
      const { h, part, sheet, watched, stood } = stage ?? whole;
      // (A stage has its own seats: the whole's totals, by who's in them.)
      const seats = new Map(stage ? part.table.rows.map((r) => [r.userId ?? r.playerId, r.playerId] as const) : []);
      const table = stage ? { ...whole.part.table, rows: whole.part.table.rows.map((r) => ({ ...r, playerId: seats.get(r.userId ?? r.playerId) ?? r.playerId })) } : undefined;
      const facts = factsIn({ full: h.state, me: h.playerId, n, part, sheet, late: watched.late, tells: (id) => stood.told.has(id), table });
      return facts ? [{ ...facts, leagueId: whole.part.leagueId, name: whole.part.name ?? facts.name }] : [];
    });
}
