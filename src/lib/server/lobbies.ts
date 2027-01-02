import type { Desk, Lobbies as Told } from "../../../rooms/src/protocol";
import { hasLobbies } from "@/lib/sports/lobbies";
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
  /** There are lobbies tonight, for any game of theirs (lib/sports/lobbies.ts WITH_LOBBIES) that's on or to come today, whether or not anybody's in its yet: its way in is `/play#join-<event>`. */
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

/** The most of the day's share the lobbies have said is gone (rooms/src/lobbies.ts usedOf), from 70 on, and which day's. */
let used: { day: string; most: number } | null = null;
const today = () => new Date().toISOString().slice(0, 10);
/** 70 and up, or null: nothing's asked for it, it's as this machine last heard, which is within half a minute while anybody's in one (lobby-reddit.ts). */
export const lobbiesUsed = (): number | null => (used?.day === today() ? used.most : null);

function noted(n: number | undefined) {
  if (!Number.isInteger(n) || n! < 70) return;
  const was = lobbiesUsed() ?? 0;
  used = { day: today(), most: Math.max(was, Math.min(100, n!)) };
  // Once at 70 and once at 90: the log has when.
  for (const at of [70, 90, 100]) if (was < at && used.most >= at) console.warn(`[lobbies] ${at}% of today's share used`);
}
/** The games with somebody in their lobby this moment, playing or only watching (somebody who let three questions go by was nobody, and the comments stopped for them: 2026-12-26), the fullest first, for lobby-reddit.ts: by our key, since what the doors are told is up to a minute old while
 *  they're quiet, and somebody who's just walked into the first is who it's for. After them the games somebody in a private room wants it for, which is all this machine's ever told of those:
 *  `here` is 0. (Rooms from before there were any take `games` for a look, and say nothing of them.) None with the rooms off, or not answering. */
export async function openNow(base: string, key: string): Promise<{ event: string; /** Where it isn't football. */ league?: string; here: number }[]> {
  if (!(await roomsOn())) return [];
  const r = await fetch(`${base}/desk`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ do: "games" }), cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!r.ok) throw new Error(`the rooms said ${r.status}`);
  const x = (await r.json()) as Desk;
  noted(x.used);
  const here = new Map<string, number>();
  const whose = new Map((x.on ? x.lobbies : []).flatMap((l) => (l.league && hasLobbies(l.league) ? [[l.event, l.league] as const] : [])));
  for (const l of x.on ? x.lobbies : []) if (/^\d{6,12}$/.test(l.event) && (l.near ?? l.n) > 0 && !l.closes) here.set(l.event, (here.get(l.event) ?? 0) + (l.near ?? l.n));
  const more = (Array.isArray(x.asks) ? x.asks : []).filter((event) => /^\d{6,12}$/.test(event) && !here.has(event));
  return [...[...here].map(([event, n]) => ({ event, ...(whose.has(event) && { league: whose.get(event) }), here: n })).sort((a, b) => b.here - a.here), ...more.map((event) => ({ event, here: 0 }))];
}

let kept: { is: LobbiesNow; till: number } | null = null;
let asking: Promise<LobbiesNow> | null = null;

async function ask(base: string): Promise<LobbiesNow> {
  const r = await fetch(`${base}/lobbies`, { headers: { origin: process.env.ROOMS_ORIGIN ?? FROM }, cache: "no-store", signal: AbortSignal.timeout(2_500) });
  const x = (await r.json()) as Told;
  if (r.ok) noted(x.full ? 100 : x.used);
  if (!r.ok || !x.on || x.full) return NONE;
  // Ids and whole numbers, whatever it says: this goes out as ours.
  const games = Object.entries(x.games ?? {}).flatMap(([event, g]) => (/^\d{6,12}$/.test(event) && Number.isInteger(g?.n) && g.n > 0 ? [{ league: g.league && hasLobbies(g.league) ? g.league : "football/nfl", event, here: Math.min(g.n, 999), href: `/play#join-${event}` }] : []));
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
