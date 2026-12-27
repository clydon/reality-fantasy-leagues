import { readNight } from "./party";

// The lobby or the room you were just in, to go back to (the user, 2026-12-27, back from their messages in the middle of a game: "It should be clear wherever appropriate that I can rejoin the
// lobby I was just in"). gameyourshow.com/play keeps each one on the phone (src/play/keep.ts); the app's on the same address and reads the same thing, so both know it before they've drawn
// anything, and neither asks anybody. It's brought up while its game's on and for the talk after, and never once they've pressed Leave: going in again is still their seat, but it isn't pushed
// at them. What's said is which game and that their place is kept, and no number of theirs: points move while they're out. tests/rejoin.test.js.

export interface Back {
  /** A lobby's own id, or a room's four letters. */
  id: string;
  event: string;
  /** A public lobby; else a room of friends. */
  open: boolean;
  /** Away first: "Patriots", "002a5c". */
  teams: [name: string, colour: string][];
  /** "Rejoin the lobby", "Rejoin Sam’s room". */
  title: string;
  /** What it is, under its game: "Public lobby", "Sam’s room". */
  what: string;
  /** Straight in. */
  href: string;
  /** When this phone last did anything in it. */
  at: number;
}

export const KEPT_PLACE = "Your place is kept";
/** No more than two are ever brought up: the newest, and the one before it. */
const MOST = 2;
const HOUR = 3_600_000;
/** From its start: the longest a game goes on, and the hour's talk after it (rooms/src/protocol.ts LOBBY.after). */
const LIVE_FOR = 4.5 * HOUR;
/** One that's played back has no hour of its own: from when this phone was last in it. */
const BACK_FOR = 2 * HOUR;
/** A lobby's seat is this phone's for so long (keep.ts lobbyFor): past it, going in would be somebody new. */
const SEAT_FOR = 8 * HOUR;

interface Kept {
  at: number;
  was?: boolean;
  left?: boolean;
  open?: boolean;
  own?: boolean;
  host?: string;
  game?: { event: string; mode: string; teams: [string, string][]; starts: number };
}
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(`gys-play:${key}`) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** Those there are to go back to, the newest first. */
export function backs(now = Date.now()): Back[] {
  const ids = read<string[]>("rooms");
  if (!Array.isArray(ids)) return [];
  const all = ids.flatMap((id): Back[] => {
    const k = read<Kept>(`room:${id}`);
    const g = k?.game;
    if (!k?.was || k.left || !g || g.teams?.length !== 2 || now - k.at > SEAT_FOR) return [];
    if (g.mode === "live" ? now > g.starts + LIVE_FOR : now - k.at > BACK_FOR) return [];
    // A friends' night is written down as it goes (src/play/room/kept-night.ts): closed by its host, or an hour past its game, there's nobody there.
    const night = k.open ? null : readNight(id)?.night;
    if (night && (night.end === "early" || night.end === "off" || (night.end === "final" && now - night.at > HOUR))) return [];
    const whose = k.own ? "your" : k.host ? `${k.host}’s` : "the";
    const room = `${whose} room`;
    return [{ id, event: g.event, open: !!k.open, teams: g.teams, title: k.open ? "Rejoin the lobby" : `Rejoin ${room}`, what: k.open ? "Public lobby" : room.charAt(0).toUpperCase() + room.slice(1), href: k.open ? `/play#join-${g.event}` : `/play#back-${id}`, at: k.at }];
  });
  // Two lobbies of one game (a friend's letters, from inside another) are one to go back to, the last they were in: that's where its address goes (keep.ts lobbyFor).
  const seen = new Set<string>();
  return all.sort((a, b) => b.at - a.at).filter((b) => !b.open || (!seen.has(b.event) && !!seen.add(b.event))).slice(0, MOST);
}

/** They may have changed: this page is come back to, as the browser kept it or from behind another app, or another tab's been in one. */
export function onBacks(fn: () => void) {
  const on = [["pageshow", window], ["storage", window], ["visibilitychange", document]] as const;
  for (const [e, at] of on) at.addEventListener(e, fn);
  return () => {
    for (const [e, at] of on) at.removeEventListener(e, fn);
  };
}
