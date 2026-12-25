import type { Lobbies as Told } from "../../../rooms/src/protocol";
import { roomsOn } from "./front";

// Which games have a public lobby open at gameyourshow.com/play, and how many are in each (docs/PLAN-guests.md, "The public lobby"), for the ways into one
// from inside the app. The rooms are at Cloudflare and every ask of them is some of a free day, so this machine asks for all of them at once, for everybody,
// at most once in KEEP_MS while anybody's looking, and not at all while nobody is.

export interface LobbyNow {
  /** ESPN's: "football/nfl", "401873137". */
  league: string;
  event: string;
  /** How many people are in the one you'd be put in: never nobody, and never a computer. */
  here: number;
  /** Straight into it. */
  href: string;
}
export interface LobbiesNow {
  /** There are lobbies tonight, for any football game that's on or to come today, whether or not anybody's in its yet: its way in is `/play#join-<event>`. */
  open: boolean;
  /** Those with somebody in them. */
  games: LobbyNow[];
}
const NONE: LobbiesNow = { open: false, games: [] };
const KEEP_MS = 10_000;
/** With them off, or not answering: asked again in a while. */
const QUIET_MS = 60_000;
/** Where the rooms are. Nowhere on a development PC, or it would ask the real ones: ROOMS_URL=http://localhost:8787 there. */
export const roomsAddress = () => process.env.ROOMS_URL ?? (process.env.NODE_ENV === "production" ? "https://room.gameyourshow.com" : null);
/** The rooms answer our own pages and nobody else. */
const FROM = "https://www.gameyourshow.com";

let kept: { is: LobbiesNow; till: number } | null = null;
let asking: Promise<LobbiesNow> | null = null;

async function ask(base: string): Promise<LobbiesNow> {
  const r = await fetch(`${base}/lobbies`, { headers: { origin: process.env.ROOMS_ORIGIN ?? FROM }, cache: "no-store", signal: AbortSignal.timeout(2_500) });
  const x = (await r.json()) as Told;
  if (!r.ok || !x.on || x.full) return NONE;
  // Ids and whole numbers, whatever it says: this goes out as ours.
  const games = Object.entries(x.games ?? {}).flatMap(([event, g]) => (/^\d{6,12}$/.test(event) && Number.isInteger(g?.n) && g.n > 0 ? [{ league: "football/nfl", event, here: Math.min(g.n, 999), href: `/play#join-${event}` }] : []));
  return { open: true, games: games.sort((a, b) => b.here - a.here) };
}
/** The lobbies as they were a few seconds ago. Never waits longer than the first ask, and never throws. */
export async function lobbiesNow(now = Date.now()): Promise<LobbiesNow> {
  if (kept && now < kept.till) return kept.is;
  const base = roomsAddress();
  if (!base || !(await roomsOn())) return NONE;
  asking ??= ask(base)
    .catch(() => NONE)
    .then((is) => ((kept = { is, till: Date.now() + (is.open ? KEEP_MS : QUIET_MS) }), (asking = null), is));
  // One that's gone by is good enough while the next is on its way.
  return kept?.is.open ? kept.is : asking;
}
