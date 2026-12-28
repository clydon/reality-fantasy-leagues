import { sharesSql } from "./guard";
import { pool } from "./db";
import { openNow, roomsAddress } from "./lobbies";
import { everybodyHere } from "./sports/here";

// How many people are playing right now, over the whole site (the user, 2026-12-28: "how many people are playing now (real number)"): everybody with a watch along open who's been heard from in the last two minutes.
//   a show's, from a lobby       lobby_seats.here_at (show-lobbies.ts `here`), public or private
//   a show's, with a couch       watch_session_people (watch-sessions.ts). One on no couch, which is what Just me and a show watched privately are, writes nothing there
//   a game's, with a couch       sports/here.ts, in this process: whoever's on Just me is there with `shares` false
//   football's public rooms      the rooms' desk at Cloudflare, which says how many are in each and never who
// The first three know who, so somebody in two of them is one. The rooms' can't be told from them, and are added. No computer player has a seat in any of these with a phone behind it.
// NOT COUNTED: friends' own football rooms. They tell nobody how many are in them (rooms/src/worker.ts), so the number's never more than there are, and can be fewer.

const WITHIN_MS = 2 * 60_000;
const KEEP_MS = 10_000;
interface Now {
  who: Set<string>;
  rooms: number;
}
const store = globalThis as { gysPlayingNow?: { at: number; value: Promise<Now> } | null };

/** What the rooms last said: good for a minute where they don't answer, so the number doesn't drop and come back. */
let heard = { n: 0, at: 0 };
async function inRooms(): Promise<number> {
  const [base, key] = [roomsAddress(), process.env.LOBBIES_KEY];
  // (What the pages' own ways in are told, lobbies.ts lobbiesNow, can be from whenever somebody last looked, and is only the one of each game's lobbies you'd be put in: neither's this number.)
  if (!base || !key) return 0;
  try {
    heard = { n: (await openNow(base, key)).reduce((n, g) => n + g.here, 0), at: Date.now() };
  } catch (e) {
    console.error("[playing] the rooms:", (e as Error).message);
  }
  return Date.now() - heard.at < 60_000 ? heard.n : 0;
}
async function read(): Promise<Now> {
  const [{ rows }, rooms] = await Promise.all([
    pool.query<{ id: string }>(
      `SELECT user_id AS id FROM lobby_seats WHERE here_at > now() - $1 * interval '1 millisecond'
       UNION
       SELECT p.user_id FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id
        WHERE p.seen_at > now() - $1 * interval '1 millisecond' AND p.left_at IS NULL AND s.couch_id IS NOT NULL AND ${sharesSql("now", "p.user_id", "s.season_id")}`,
      [WITHIN_MS]
    ),
    inRooms(),
  ]);
  return { who: new Set([...rows.map((r) => r.id), ...everybodyHere(WITHIN_MS)]), rooms };
}
/** The number, for this reader: 0 where they're the only one, and then nothing's said. */
export async function playingNow(readerId: string | null, now = Date.now()): Promise<number> {
  if (!store.gysPlayingNow || now - store.gysPlayingNow.at >= KEEP_MS) {
    const value = read();
    store.gysPlayingNow = { at: now, value };
    value.catch(() => (store.gysPlayingNow = null));
  }
  const { who, rooms } = await store.gysPlayingNow.value;
  const n = who.size + rooms;
  return n === 1 && readerId && who.has(readerId) ? 0 : n;
}
