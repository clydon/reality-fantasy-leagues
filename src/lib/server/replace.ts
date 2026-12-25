import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { pickTurn, replacedRows, type PickTurn, type ReplacedRow } from "@/lib/game/pick-view";
import type { LeagueState } from "@/lib/game/types";
import type { LeagueMembership, SessionUser } from "./auth-helpers";
import type { ChangeSpec, ReplaceUndo } from "./change-log";
import { withLeagueLock, pool, HttpError } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { paceMarks, watchMark } from "./own-pace-seats";
import { roleAtLeast } from "./roles";
import { gamesHere, type GameHere } from "./season-games";
import { seeFirst } from "./waiver-actor";

// Somebody of yours is out: pick someone new, in a game that replaces as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-build.md). One
// write (POST /api/leagues/[id]/replace): who's out and who's in, or nobody, to take it back; whoever runs the game sends a friend's seat, or puts one move
// back. And one read (GET /api/seasons/[id]/replacements): everybody a game has replaced, as far as you've watched, and a friend's turn to pick for them.
// Your own turn comes with the season's waivers (season-waivers.ts) and with a reveal.

const A = StateLogic.AsYouGoLogic;
const G = StateLogic.GhostLogic;

/** A mark as the engine reads it: null sees everything. */
const markOr = (n: number | null | undefined): number | null => (n === undefined || n === null || n === EVERYTHING ? null : n);

/** How far somebody has watched this game's season: their seat's own while it's catching up, else theirs on the season. */
async function markOf(state: LeagueState, leagueId: string, user: SessionUser, playerId: string | null, db: PoolClient): Promise<number | null> {
  if (playerId && G.isCatchingUp(state, playerId)) return markOr(G.lateJoinOf(state, playerId)?.seenThrough);
  const { rows } = await db.query(`SELECT ss.id FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE l.id = $1`, [leagueId]);
  return rows.length ? markOr(await seenThrough(user.id, rows[0].id, db)) : null;
}

/** Why a seat has nothing open to choose, said to whoever asked. `whose`: a friend's name. */
function closedWhy(state: LeagueState, playerId: string, mark: number | null, whose: string | null): string {
  const last = StateLogic.SpoilerLogic.latestWithResults(state);
  if (!G.isCatchingUp(state, playerId) && mark !== null && mark < last) return whose ? `${whose} hasn’t watched Episode ${last} yet` : seeFirst(state, last);
  const after = G.isCatchingUp(state, playerId) ? G.lateJoinOf(state, playerId)?.seenThrough : last;
  if (!Number.isInteger(after) || StateLogic.gameOver(G.viewFor(state, playerId, after as number))) return "This game’s over";
  return `Too late: ${whose ? `${whose}’s` : "you’re"} on Episode ${(after as number) + 1} now`;
}

/**
 * One tap of a pick. Body: { drop, add } (add null: whoever came in for them goes back), with `playerId` where whoever runs the game picks for a friend; or
 * { undo }, one move put back by whoever runs it. Saved there and then, at the seat's own episode, so nothing that's been played moves. A friend's is a line
 * in Recent changes that names nobody, with its Undo.
 */
export async function replaceSomebody(user: SessionUser, leagueId: string, membership: LeagueMembership, body: { drop?: unknown; add?: unknown; playerId?: unknown; undo?: unknown }): Promise<void> {
  let who = "";
  let after = 0;
  let line: "pick" | "undo" | null = null;
  const change = (_before: LeagueState, state: LeagueState): ChangeSpec | null => {
    if (!line) return null;
    const name = StateLogic.getPlayer(state, who)?.name ?? "someone";
    if (line === "undo") return { userId: user.id, kind: "waivers", tier: 1, text: `Took back who came in for ${name}` };
    const undo: ReplaceUndo = { type: "replace", playerId: who, episode: after };
    return { userId: user.id, kind: "waivers", tier: 1, text: `Picked someone new for ${name}`, undo };
  };
  // Your own: who made it, on a team two of you share, and that something was saved, for the desk's timeline (db.ts).
  const mine = body.undo === undefined && (!body.playerId || body.playerId === membership.playerId) ? membership.playerId : null;
  await withLeagueLock(
    leagueId,
    async (s, client) => {
      if (!A.on(s)) throw new HttpError(400, "Nobody’s replaced in this game");
      const undone = typeof body.undo === "string" ? (s.midSeason?.log ?? []).find((tx) => tx.id === body.undo) : undefined;
      if (body.undo !== undefined && !undone) throw new HttpError(409, "That’s been changed since");
      who = undone ? undone.playerId : typeof body.playerId === "string" && body.playerId ? body.playerId : (membership.playerId ?? "");
      if (!who) throw new HttpError(400, "You don’t have a team in this game");
      const own = who === membership.playerId;
      const seat = StateLogic.getPlayer(s, who);
      if (!seat) throw new HttpError(404, "No such player");
      if ((!own || undone) && !roleAtLeast(membership.role, "admin")) throw new HttpError(403, "Only whoever runs the game can do that");
      const mark = own ? await markOf(s, leagueId, user, who, client) : G.isCatchingUp(s, who) ? markOr(G.lateJoinOf(s, who)?.seenThrough) : markOr(await watchMark(leagueId, who, client));
      const turn = A.window(s, who, mark);
      if (!turn) throw new HttpError(409, closedWhy(s, who, mark, own ? null : seat.name));
      after = turn.after;
      if (!own) {
        // Whose place is empty is that episode's news: whoever runs it sees it first.
        const mine = await markOf(s, leagueId, user, membership.playerId, client);
        if (mine !== null && mine < turn.after) throw new HttpError(409, seeFirst(s, turn.after));
      }
      if (undone) {
        if (!A.isOne(undone) || undone.episode !== turn.after) throw new HttpError(409, "Too late: they’ve played on with them");
        A.unmake(s, undone.id);
        if (!own) line = "undo";
        return;
      }
      if (typeof body.drop !== "string" || !body.drop) throw new HttpError(400, "drop: who’s out");
      if (typeof body.add !== "string" || !body.add) {
        if (!A.giveBack(s, who, turn.after, body.drop)) throw new HttpError(409, "Nobody’s in for them");
        return;
      }
      // Picked for a friend: said once a turn, however many times it's changed.
      const said = A.made(s, who, turn.after).some((tx) => tx.via === "for");
      const { error } = A.take(s, who, turn.after, body.drop, body.add, own ? { via: "pick" } : { via: "for", by: membership.playerId });
      // (A friend further back: they're not out yet, as far as that friend knows.)
      if (error) throw new HttpError(409, !own && mark !== null && mark < StateLogic.SpoilerLogic.latestWithResults(s) ? closedWhy(s, who, mark, seat.name) : error);
      if (!own && !said) line = "pick";
    },
    mine ? Object.assign(change, { seatMove: { userId: user.id, playerId: mine, kind: "replace" as const } }) : change
  );
}

/** Recent changes' Undo of a friend's pick: who came in goes back, while it's still their turn and nobody's played with them. */
export async function undoReplace(client: PoolClient, leagueId: string, s: LeagueState, undo: ReplaceUndo): Promise<void> {
  const theirs = A.made(s, undo.playerId, undo.episode).filter((tx) => tx.via === "for");
  if (!theirs.length) throw new HttpError(409, "It’s been changed since");
  const turn = A.window(s, undo.playerId, markOr(await watchMark(leagueId, undo.playerId, client)));
  if (turn?.after !== undo.episode) throw new HttpError(409, "Too late to undo: they’ve played on with them");
  [...theirs].reverse().forEach((tx) => A.unmake(s, tx.id));
}

/** One game of yours with a place to fill, as a reveal ends on it. */
export interface PickToMake {
  leagueId: string;
  game: string;
  turn: PickTurn;
}

/** What a reveal of episode `n` ends on: each game of yours it's emptied a place in, to fill there and then; or, where the next one has aired already and the app
 *  has filled it, to change while you still can. (Read from the games as they stand after it.) */
export const picksAfter = (here: GameHere[], n: number): PickToMake[] =>
  here.flatMap((h) => {
    const turn = pickTurn(h.state, h.playerId, h.mark);
    return turn?.open && turn.after === n && turn.places.some((p) => !p.now || p.how === "app") ? [{ leagueId: h.game.leagueId, game: h.game.name, turn }] : [];
  });

export interface Replacements {
  leagueId: string;
  /** You run it: you can pick for a friend, and put one back. */
  runs: boolean;
  list: ReplacedRow[];
  /** A friend's turn, asked for (`player`), to pick for them. */
  turn: PickTurn | null;
}

/** Everybody one game of yours has replaced, as far as you've watched; with `player`, that friend's turn too, for whoever runs it. */
export async function replacements(user: SessionUser, seasonId: string, couchId: string | null, leagueId: string, player: string | null): Promise<Replacements> {
  const { here } = await gamesHere(user, seasonId, couchId, null, leagueId);
  const h = here[0];
  if (!h) throw new HttpError(404, "Not a game of yours");
  const runs = roleAtLeast(h.game.yourRole, "admin");
  if (player && !runs) throw new HttpError(403, "Only whoever runs the game can do that");
  const marks = runs && A.on(h.state) ? await paceMarks(leagueId, h.state, pool, undefined, true) : new Map<string, number>();
  const list = replacedRows(h.state, { me: h.playerId, mark: h.mark, runs, marks: new Map([...marks].filter(([, n]) => n !== EVERYTHING)), userOf: h.userOf });
  if (!player) return { leagueId, runs, list, turn: null };
  const turn = pickTurn(h.state, player, markOr(marks.get(player)));
  if (turn && h.mark !== null && h.mark < turn.after) throw new HttpError(409, seeFirst(h.state, turn.after));
  return { leagueId, runs, list, turn };
}
