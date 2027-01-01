import StateLogic from "@/lib/game/state-logic.js";
import { capTurn, type CapTurn } from "@/lib/game/cap-view";
import type { PaidMove } from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { LeagueMembership, SessionUser } from "./auth-helpers";
import type { ChangeSpec, ReplaceUndo } from "./change-log";
import { withLeagueLock, HttpError } from "./db";
import { openTurn } from "./replace";

// A team where what you paid is what they cost ("Three people for $100. Change one each episode.": state-logic.js PaidLogic). One write, for everything there is to do with
// one: somebody picked, somebody taken out, one for another, the empty places left to the app, and Back. The answer is the turn as it then is, every sum done here, so the phone
// shows what the game says and never works one out. Your own says nothing to anybody; a friend's, picked for them by whoever runs it, is a line in Recent changes naming nobody.

const P = StateLogic.PaidLogic;

/** What was tapped, or why it isn't anything. */
function moveOf(body: Record<string, unknown>): PaidMove {
  const id = (x: unknown): x is string => typeof x === "string" && !!x;
  if (id(body.buy)) return { buy: body.buy };
  if (id(body.out)) return { out: body.out };
  if (Array.isArray(body.swap) && body.swap.length === 2 && body.swap.every(id)) return { swap: body.swap as [string, string] };
  if (body.fill === true) return { fill: true };
  if (Number.isInteger(body.back)) return { back: body.back as number };
  throw new HttpError(400, "buy, out, swap, fill or back");
}

/**
 * One thing done. Body: the move, `after` (the episode the page's turn was after: a phone still on the last one is told, and changes nothing) and, where whoever runs the game
 * does it for a friend, `playerId`. Saved there and then. The same thing twice is the same as once.
 */
export async function capMove(user: SessionUser, leagueId: string, membership: LeagueMembership, body: Record<string, unknown>): Promise<CapTurn> {
  const move = moveOf(body);
  const who = typeof body.playerId === "string" && body.playerId ? body.playerId : membership.playerId;
  if (!who) throw new HttpError(403, "You don’t have a team in this game");
  const own = who === membership.playerId;
  let turn: CapTurn | null = null;
  let said: ChangeSpec | null = null;
  const change = () => said;
  await withLeagueLock(
    leagueId,
    async (s: LeagueState, client) => {
      if (!P.on(s)) throw new HttpError(400, "This game has no prices to hold");
      const open = await openTurn(s, client, user, leagueId, membership, who);
      if (Number.isInteger(body.after) && body.after !== open.after) throw new HttpError(409, `Too late: Episode ${(body.after as number) + 1} has started`);
      const before = P.at(s, who, open.after);
      const r = P.act(s, who, open.after, move, own ? { via: "pick" } : { via: "for", by: membership.playerId ?? undefined });
      if (r.error !== undefined) throw new HttpError(409, r.error);
      // Once a turn, however many things are done in it (a first team says who the app picked, and not who a friend did: from its first one).
      const theirs = (x: typeof before) => (x?.first ? x.team.length : (x?.team.filter((h) => h.via === "for").length ?? 0));
      if (!own && !theirs(before) && theirs(r.seat)) {
        const undo: ReplaceUndo = { type: "replace", playerId: who, episode: open.after };
        said = { userId: user.id, kind: "waivers", tier: 1, text: `Picked for ${open.name}`, ...(r.seat.first ? {} : { undo }) };
      }
      turn = capTurn(s, who, open);
    },
    own ? Object.assign(change, { seatMove: { userId: user.id, playerId: who, kind: "replace" as const } }) : change
  );
  if (!turn) throw new HttpError(409, "Nothing’s open here yet");
  return turn;
}
