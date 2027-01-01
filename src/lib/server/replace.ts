import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { capTurn, type CapTurn } from "@/lib/game/cap-view";
import { lasts, pickTurn, replacedRows, type PickTurn, type ReplacedRow } from "@/lib/game/pick-view";
import type { LeagueState, PickAsk } from "@/lib/game/types";
import type { LeagueMembership, SessionUser } from "./auth-helpers";
import type { ChangeSpec, ReplaceUndo } from "./change-log";
import { withLeagueLock, pool, HttpError } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { paceMarks, watchMark } from "./own-pace-seats";
import { roleAtLeast } from "./roles";
import { gamesHere, type GameHere } from "./season-games";
import { seeFirst } from "./waiver-actor";
import { readAsks, writeAsks } from "./waivers";

// Somebody of yours is out: pick someone new, in a game that replaces as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-build.md). One
// write (POST /api/leagues/[id]/replace): who's out and who's in, or nobody, to take it back; whoever runs the game sends a friend's seat, or puts one move
// back. And one read (GET /api/seasons/[id]/replacements): everybody a game has replaced, as far as you've watched, and a friend's turn to pick for them.
// Your own turn comes with the season's waivers (season-waivers.ts) and with a reveal.
//
// Where teams are one of a kind and somebody who goes first hasn't picked, a tap is kept waiting instead (AsYouGoLogic.before; waivers.js readAsks), with who
// they'd have instead (`ifNot`), and settles by itself. Only they can read it, and a friend who picked it for them.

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
  // One of a kind, live, a night behind: the next one's results are in, so nothing of the one before it is open any more (AsYouGoLogic.window).
  if (!whose && A.inTurn(state) && mark === last - 1) return `Too late: Episode ${last}’s results are in`;
  if (!G.isCatchingUp(state, playerId) && mark !== null && mark < last) return whose ? `${whose} hasn’t watched Episode ${last} yet` : seeFirst(state, last);
  const after = G.isCatchingUp(state, playerId) ? G.lateJoinOf(state, playerId)?.seenThrough : last;
  if (!Number.isInteger(after) || StateLogic.gameOver(G.viewFor(state, playerId, after as number))) return "This game’s over";
  return `Too late: ${whose ? `${whose}’s` : "you’re"} on Episode ${(after as number) + 1} now`;
}

/**
 * Whose turn a tap is, and that they can have it: your own seat's or, where you run the game, a friend's; still open, at the episode it's after; and nothing you haven't
 * watched yourself. Else what to say to whoever asked. `mark`: how far that seat has watched.
 */
export async function openTurn(s: LeagueState, client: PoolClient, user: SessionUser, leagueId: string, membership: LeagueMembership, playerId: string, runsOnly = false): Promise<{ own: boolean; name: string; mark: number | null; after: number; until: string | null; watch: boolean }> {
  const own = playerId === membership.playerId;
  const seat = StateLogic.getPlayer(s, playerId);
  if (!seat) throw new HttpError(404, "No such player");
  if ((!own || runsOnly) && !roleAtLeast(membership.role, "admin")) throw new HttpError(403, "Only whoever runs the game can do that");
  const mark = own ? await markOf(s, leagueId, user, playerId, client) : G.isCatchingUp(s, playerId) ? markOr(G.lateJoinOf(s, playerId)?.seenThrough) : markOr(await watchMark(leagueId, playerId, client));
  const turn = A.window(s, playerId, mark);
  if (!turn) throw new HttpError(409, closedWhy(s, playerId, mark, own ? null : seat.name));
  if (!own) {
    // Whose place is empty is that episode's news: whoever runs it sees it first.
    const mine = await markOf(s, leagueId, user, membership.playerId, client);
    if (mine !== null && mine < turn.after) throw new HttpError(409, seeFirst(s, turn.after));
  }
  return { own, name: seat.name, mark, after: turn.after, until: turn.until, watch: turn.watch };
}

/**
 * One tap of a pick. Body: { drop, add } (add null: whoever came in for them goes back, or whoever they'd picked), with `ifNot`, who they'd have instead where
 * somebody goes first, and `playerId` where whoever runs the game picks for a friend; or { undo }, one move put back by whoever runs it. Saved there and then, at
 * the seat's own episode, so nothing that's been played moves. A friend's is a line in Recent changes that names nobody, with its Undo.
 */
export async function replaceSomebody(user: SessionUser, leagueId: string, membership: LeagueMembership, body: { drop?: unknown; add?: unknown; ifNot?: unknown; playerId?: unknown; undo?: unknown }): Promise<void> {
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
      const turn = await openTurn(s, client, user, leagueId, membership, who, !!undone);
      const { own, name, mark } = turn;
      after = turn.after;
      if (undone) {
        if (!A.isOne(undone) || undone.episode !== turn.after) throw new HttpError(409, "Too late: they’ve played on with them");
        const why = A.backProblem(s, undone);
        if (why) throw new HttpError(409, why);
        A.unmake(s, undone.id);
        if (!own) line = "undo";
        return;
      }
      if (typeof body.drop !== "string" || !body.drop) throw new HttpError(400, "drop: who’s out");
      const drop = body.drop, add = typeof body.add === "string" && body.add ? body.add : null;
      // Anybody's picks still waiting (their own among them), read only where the game has any.
      const waits = A.inTurn(s) && !!A.queueOf(s, turn.after);
      const asks: Record<string, PickAsk[]> = waits ? await readAsks(client, leagueId, turn.after) : {};
      const had = asks[who] ?? [], asked = had.find((a) => a.dropId === drop);
      if (asked && !own && !asked.by) throw new HttpError(409, `${name} has picked already`);
      // What's waiting is kept as it now is, where the tap changed it.
      const keep = async () => void (asks[who] !== undefined && asks[who] !== had && (await writeAsks(client, leagueId, s, turn.after, asks, who, user.id)));
      if (!add) {
        const { error } = A.unpick(s, who, turn.after, drop, asks);
        if (error) throw new HttpError(409, error);
        return keep();
      }
      // Picked for a friend: said once a turn, however many times it's changed.
      const said = A.made(s, who, turn.after).some((tx) => tx.via === "for") || had.some((a) => a.by);
      // Theirs there and then; or, while somebody who goes first hasn't picked, kept for them with who they'd have instead, till it's their turn (A.settle).
      const ifNot = body.ifNot === undefined ? undefined : typeof body.ifNot === "string" && body.ifNot ? body.ifNot : null;
      const { error } = A.pick(s, who, turn.after, drop, add, asks, { ifNot, by: own ? null : membership.playerId });
      // (A friend further back: they're not out yet, as far as that friend knows.)
      if (error) throw new HttpError(409, !own && mark !== null && mark < StateLogic.SpoilerLogic.latestWithResults(s) ? closedWhy(s, who, mark, name) : error);
      await keep();
      if (!own && !said) line = "pick";
    },
    mine ? Object.assign(change, { seatMove: { userId: user.id, playerId: mine, kind: "replace" as const } }) : change
  );
}

/** Recent changes' Undo of a friend's pick: who came in goes back, while it's still their turn and nobody's played with them. */
export async function undoReplace(client: PoolClient, leagueId: string, s: LeagueState, undo: ReplaceUndo): Promise<void> {
  const theirs = A.made(s, undo.playerId, undo.episode).filter((tx) => tx.via === "for");
  // And what's still waiting its turn, that a friend picked for them.
  const asks: Record<string, PickAsk[]> = A.queueOf(s, undo.episode) ? await readAsks(client, leagueId, undo.episode) : {};
  const waiting = (asks[undo.playerId] ?? []).filter((a) => a.by);
  if (!theirs.length && !waiting.length) throw new HttpError(409, "It’s been changed since");
  const turn = A.window(s, undo.playerId, markOr(await watchMark(leagueId, undo.playerId, client)));
  if (turn?.after !== undo.episode) throw new HttpError(409, "Too late to undo: they’ve played on with them");
  const why = theirs.map((tx) => A.backProblem(s, tx)).find(Boolean);
  if (why) throw new HttpError(409, why);
  [...theirs].reverse().forEach((tx) => A.unmake(s, tx.id));
  if (waiting.length) {
    asks[undo.playerId] = asks[undo.playerId].filter((a) => !a.by);
    await writeAsks(client, leagueId, s, undo.episode, asks, undo.playerId, null);
  }
}

/** What a seat has picked that's still waiting its turn, for the seat itself (or, `forThem`, only what a friend picked for it); none, and nothing's read, in
 *  every game but a one-of-a-kind one where somebody goes first. */
export async function waitingPicks(leagueId: string, state: LeagueState, playerId: string, forThem = false): Promise<PickAsk[]> {
  const q = A.inTurn(state) ? state.midSeason?.queue : undefined;
  if (!q?.in[playerId]) return [];
  const list = (await readAsks(pool, leagueId, q.after, playerId))[playerId] ?? [];
  return forThem ? list.filter((a) => a.by) : list;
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
    // (Three people for $100: that's its own page, with what everybody costs, and the reveal's last button opens it.)
    if (StateLogic.PaidLogic.on(h.state)) return [];
    const turn = pickTurn(h.state, h.playerId, h.mark, { userOf: h.userOf });
    return turn?.open && turn.after === n && turn.places.some((p) => !p.now || p.how === "app") ? [{ leagueId: h.game.leagueId, game: h.game.name, turn }] : [];
  });

export interface Replacements {
  leagueId: string;
  /** You run it: you can pick for a friend, and put one back. */
  runs: boolean;
  /** An Outlast (pick-view.ts lasts): putting somebody back moves what the team's worth. */
  lasts: boolean;
  list: ReplacedRow[];
  /** A friend's turn, asked for (`player`), to pick for them. */
  turn: PickTurn | null;
  /** The same friend's, where what you paid is what they cost (cap-view.ts). Absent in any other game. */
  cap?: CapTurn | null;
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
  const says = { leagueId, runs, lasts: lasts(h.state), list };
  if (!player) return { ...says, turn: null };
  // What they've picked and is waiting is theirs alone, but for one a friend picked for them.
  const asks = await waitingPicks(leagueId, h.state, player, true);
  const turn = pickTurn(h.state, player, markOr(marks.get(player)), { userOf: h.userOf, asks });
  if (turn && h.mark !== null && h.mark < turn.after) throw new HttpError(409, seeFirst(h.state, turn.after));
  return { ...says, turn, ...(StateLogic.PaidLogic.on(h.state) ? { cap: capTurn(h.state, player, A.window(h.state, player, markOr(marks.get(player)))) } : {}) };
}
