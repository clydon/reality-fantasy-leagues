import { pool } from "@/lib/server/db";
import { switchOn } from "@/lib/server/guard";
import { JUST_ME } from "./watching";
import { GONE_MS, PRESENT_MS } from "@/lib/game/watch-along";

// Who on the couch has a game's watch along open right now, and where their clock is (docs/PLAN-watch-along-talk.md, slice 5). It rides the
// room's own poll (the chat's, every 5 s while it's open: /api/sports/league/chat `on=`), and it's kept in this process and nowhere else:
// a heartbeat's no use a minute later, so it costs the database no write (production is one process; a restart is refilled by the next
// poll, 5 s on). On globalThis, since two routes may each have a copy of this module.
//
// Somebody who came by the letters (letters.ts) is on it with them, as a guest: always seen, whatever their own settings say, since whoever's there sees what's
// said. And it's the couch's, so they're only on it while somebody from the couch is (couchGone).

export type HereOn = {
  userId: string;
  name: string;
  /** Live, or a clock of their own at `at` (the game's time, ms) that runs or stands. */
  live: boolean;
  at: number | null;
  running: boolean;
  /** How long since they were last heard from (ms); past PRESENT_MS they've dropped off without closing it. */
  agoMs: number;
  /** They came by the letters: not on the couch. */
  guest?: true;
};
type Seen = Omit<HereOn, "agoMs"> & { seen: number; left: boolean; asked: number; shares: boolean };
/** A game's watch along, on a couch. */
export type Room = { couchId: string; league: string; event: string };

const store = globalThis as unknown as { gysSportsHere?: Map<string, Map<string, Seen>>; gysToldLive?: Map<string, number>; gysJustMe?: Map<string, number> };
const rooms = (store.gysSportsHere ??= new Map());
/** When each person last had a game as it stood live, on any phone and couch, wherever they put their clock after. */
const toldLive = (store.gysToldLive ??= new Map());
/** The last word on the couch's switch on a game, as this process has heard it (switched). */
const words = (store.gysJustMe ??= new Map());
const keyOf = (couchId: string, league: string, event: string) => `${couchId}|${league}|${event}`;
/** Who isn't in by the letters any more (dropHere): a poll of theirs already on its way would put them back on the list. */
const putOut = ((store as { gysPutOut?: Set<string> }).gysPutOut ??= new Set<string>());
/** Who of the couch was last there, and when: heard from, or closing it. */
type Last = { userId: string; name: string; at: number; closed: boolean };
const lasts = ((store as { gysLastOfCouch?: Map<string, Last> }).gysLastOfCouch ??= new Map<string, Last>());
/** Closed, or turned to Just me, this long ago with nobody else from the couch there, they've gone: long enough to look at something else and come back. */
const GONE_AFTER_MS = 5 * 60_000;
/** And somebody whose phone has only gone quiet (in a pocket, with the TV on), this long. */
const QUIET_AFTER_MS = 20 * 60_000;
/** A name, and whether they're told of (the When I'm watching switch, and the couch's on this game), are read again this often. */
const ASK_MS = 60_000;
const ROOMS_MOST = 2_000;
const TOLD_MOST = 5_000;

/** Their phone says they're on it, and hears who else is. */
export async function hereOn(userId: string, room: Room, { told: hasIt, ...place }: { live: boolean; at: number | null; running: boolean; told?: boolean }, guest = false): Promise<HereOn[]> {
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
    who = { userId, name: (rows[0]?.name as string) ?? "", shares: guest || rows[0]?.shares === true, asked: now, ...place, seen: now, left: false, ...(guest ? { guest: true as const } : {}) };
  }
  // (Put out, or gone, while this was on its way.)
  if (!guest || !putOut.has(`${key}|${userId}`)) here.set(userId, { ...who!, ...place, seen: now, left: false });
  if (!guest) {
    lasts.delete(key);
    lasts.set(key, { userId, name: who!.name, at: now, closed: false });
    if (lasts.size > ROOMS_MOST) lasts.delete(lasts.keys().next().value!);
  }
  return [...here.values()]
    .filter((x) => x.userId !== userId && x.shares && !x.left && now - x.seen < GONE_MS)
    .map(({ userId, name, live, at, running, seen, guest }) => ({ userId, name, live, at, running, agoMs: now - seen, ...(guest ? { guest } : {}) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** They closed it: not dropped off, gone. */
export function leftHere(userId: string, room: Room): void {
  const key = keyOf(room.couchId, room.league, room.event);
  const x = rooms.get(key)?.get(userId);
  if (x) x.left = true;
  const last = lasts.get(key);
  if (last && last.userId === userId) Object.assign(last, { at: Date.now(), closed: true });
}

/** Everybody on it now who's told of, from the couch or by its letters. */
export const hereNow = (room: Room, now = Date.now()): { userId: string; guest: boolean }[] =>
  [...(rooms.get(keyOf(room.couchId, room.league, room.event))?.values() ?? [])].filter((x) => x.shares && !x.left && now - x.seen < GONE_MS).map((x) => ({ userId: x.userId, guest: !!x.guest }));
/** Everybody who has it open, heard from this lately, and where they are in it: for what the server does by who's there, never for anybody to be told. `told`: whether the couch is ever told they're on it. */
export const onItNow = (room: Room, withinMs: number, now = Date.now()): Map<string, { live: boolean; at: number | null; told: boolean }> =>
  new Map([...(rooms.get(keyOf(room.couchId, room.league, room.event))?.values() ?? [])].filter((x) => !x.guest && !x.left && now - x.seen < withinMs).map((x) => [x.userId, { live: x.live, at: x.at, told: x.shares }]));
/** Everybody on any game's, whichever couch's, heard from this lately: for how many are playing (playing-now.ts). Whoever isn't told of (Just me, or When I'm watching off) isn't in it. */
export const everybodyHere = (withinMs: number, now = Date.now()): string[] => [...rooms.values()].flatMap((r) => [...r.values()].filter((x) => x.shares && !x.left && now - x.seen < withinMs).map((x) => x.userId));
/** Whether anybody from the couch but `but` has it open, told of or not. */
export const couchHere = (room: Room, but: string | null = null, now = Date.now()): boolean =>
  [...(rooms.get(keyOf(room.couchId, room.league, room.event))?.values() ?? [])].some((x) => !x.guest && x.userId !== but && !x.left && now - x.seen < QUIET_AFTER_MS);
/** Nobody from the couch is there any more, and who the last of them was: whoever came by the letters goes too. A process that's just started knows of nobody,
 *  so it's counted from the first it hears of the room. */
export function couchGone(room: Room, now = Date.now()): { by: string | null } | null {
  const key = keyOf(room.couchId, room.league, room.event);
  if (couchHere(room, null, now)) return null;
  const last = lasts.get(key);
  if (!last) {
    lasts.set(key, { userId: "", name: "", at: now, closed: false });
    return null;
  }
  return now - last.at >= (last.closed ? GONE_AFTER_MS : QUIET_AFTER_MS) ? { by: last.name || null } : null;
}
/** Somebody who came by the letters, put out or gone of their own accord: on nobody's list from now, till they're let back in. */
export function dropHere(userId: string, room: Room): void {
  const key = keyOf(room.couchId, room.league, room.event);
  rooms.get(key)?.delete(userId);
  putOut.add(`${key}|${userId}`);
  if (putOut.size > TOLD_MOST) putOut.delete(putOut.values().next().value!);
}
export const letBack = (userId: string, room: Room): void => void putOut.delete(`${keyOf(room.couchId, room.league, room.event)}|${userId}`);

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
