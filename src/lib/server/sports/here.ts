import { pool } from "@/lib/server/db";
import { switchOn } from "@/lib/server/guard";
import { JUST_ME } from "./watching";
import { GONE_MS, PRESENT_MS } from "@/lib/game/watch-along";

// Who on the couch has a game's watch along open right now, and where their clock is (docs/PLAN-watch-along-talk.md, slice 5). It rides the
// room's own poll (the chat's, every 5 s while it's open: /api/sports/league/chat `on=`), and it's kept in this process and nowhere else:
// a heartbeat's no use a minute later, so it costs the database no write (production is one process; a restart is refilled by the next
// poll, 5 s on). On globalThis, since two routes may each have a copy of this module.

export type HereOn = {
  userId: string;
  name: string;
  /** Live, or a clock of their own at `at` (the game's time, ms) that runs or stands. */
  live: boolean;
  at: number | null;
  running: boolean;
  /** How long since they were last heard from (ms); past PRESENT_MS they've dropped off without closing it. */
  agoMs: number;
};
type Seen = Omit<HereOn, "agoMs"> & { seen: number; left: boolean; asked: number; shares: boolean };

const store = globalThis as unknown as { gysSportsHere?: Map<string, Map<string, Seen>>; gysToldLive?: Map<string, number>; gysJustMe?: Map<string, number> };
const rooms = (store.gysSportsHere ??= new Map());
/** When each person last had a game as it stood live, on any phone and couch, wherever they put their clock after. */
const toldLive = (store.gysToldLive ??= new Map());
/** The last word on the couch's switch on a game, as this process has heard it (switched). */
const words = (store.gysJustMe ??= new Map());
const keyOf = (couchId: string, league: string, event: string) => `${couchId}|${league}|${event}`;
/** A name, and whether they're told of (the When I'm watching switch, and the couch's on this game), are read again this often. */
const ASK_MS = 60_000;
const ROOMS_MOST = 2_000;
const TOLD_MOST = 5_000;

/** Their phone says they're on it, and hears who else is. */
export async function hereOn(userId: string, room: { couchId: string; league: string; event: string }, { told: hasIt, ...place }: { live: boolean; at: number | null; running: boolean; told?: boolean }): Promise<HereOn[]> {
  const now = Date.now();
  const key = keyOf(room.couchId, room.league, room.event);
  if (rooms.size > ROOMS_MOST) for (const [k, r] of rooms) if ([...r.values()].every((x) => now - x.seen > GONE_MS)) rooms.delete(k);
  if (place.live && hasIt) {
    const told = `${userId}|${room.event}`;
    // The latest last, so the oldest is what goes.
    toldLive.delete(told);
    toldLive.set(told, now);
    if (toldLive.size > TOLD_MOST) toldLive.delete(toldLive.keys().next().value!);
  }
  const here = rooms.get(key) ?? new Map<string, Seen>();
  rooms.set(key, here);
  const was = here.get(userId);
  let who = was;
  if (!was || now - was.asked > ASK_MS) {
    const { rows } = await pool.query(
      `SELECT left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, ${switchOn("now", "u.id")} AND NOT ${JUST_ME("u.id", "$2")} AS shares FROM "user" u WHERE u.id = $1`,
      [userId, room.event]
    );
    who = { userId, name: (rows[0]?.name as string) ?? "", shares: rows[0]?.shares === true, asked: now, ...place, seen: now, left: false };
  }
  here.set(userId, { ...who!, ...place, seen: now, left: false });
  return [...here.values()]
    .filter((x) => x.userId !== userId && x.shares && !x.left && now - x.seen < GONE_MS)
    .map(({ userId, name, live, at, running, seen }) => ({ userId, name, live, at, running, agoMs: now - seen }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** They closed it: not dropped off, gone. */
export function leftHere(userId: string, room: { couchId: string; league: string; event: string }): void {
  const x = rooms.get(keyOf(room.couchId, room.league, room.event))?.get(userId);
  if (x) x.left = true;
}

/** They've turned the couch's switch on a game, on whichever screen (places.ts setPlace has it by now): out of who's here at once, and a screen of theirs still
 *  saying it's on is asked for again, at its next poll, whether it's told of. */
export function switched(userId: string, event: string, word: number): void {
  const key = `${userId}|${event}`;
  if (words.get(key) === word) return;
  words.delete(key);
  words.set(key, word);
  if (words.size > TOLD_MOST) words.delete(words.keys().next().value!);
  for (const [k, r] of rooms) if (k.endsWith(`|${event}`)) r.delete(userId);
}

/** When a phone of theirs last had the game as it stands live (ms); 0: never, that this process knows. */
export const toldTill = (userId: string, event: string): number => toldLive.get(`${userId}|${event}`) ?? 0;

/** Whether someone heard from `agoMs` ago is still on it. */
export const stillOn = (agoMs: number) => agoMs < PRESENT_MS;
