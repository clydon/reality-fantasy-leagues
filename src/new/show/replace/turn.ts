import type { PickFace, PickPlace, PickTurn } from "@/lib/game/pick-view";
import { epName, type ShowWords } from "@/lib/game/show-words";
import { lockTime } from "../../clock";

// A turn as it's being chosen (docs/design-round/replacements-spec.md): the server's, with what's been tapped since laid over it, so a face lands where the
// other one was the moment it's tapped, on every screen that draws your team. Pure but for the taps kept here: nothing reads or writes the server (host.tsx).

/** Somebody tapped for a place (null: taken back). `at`: when the server had it, Infinity while it's on its way; a turn read since then has it already. */
export interface Tapped {
  now: string | null;
  at: number;
  n: number;
  /** Your own team's, not one you picked for a friend. */
  mine: boolean;
}
type Taps = Map<string, Tapped>;

const all = new Map<string, Taps>();
const listeners = new Set<() => void>();
let version = 0;
const said = () => (version++, listeners.forEach((f) => f()));
export const tapsHeard = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const tapsVersion = () => version;

export const turnKey = (leagueId: string, t: Pick<PickTurn, "playerId" | "after">) => `${leagueId}:${t.playerId}:${t.after}`;

let n = 0;
/** Tapped: drawn at once. Its number, for settling it. */
export function tap(key: string, out: string, now: string | null, mine = true): number {
  const of = all.get(key) ?? new Map<string, Tapped>();
  all.set(key, of.set(out, { now, at: Infinity, n: ++n, mine }));
  said();
  return n;
}
/** The server has it (`ok`), or wouldn't: gone, unless something's been tapped for the same place since. */
export function settle(key: string, out: string, which: number, ok: boolean) {
  const of = all.get(key);
  const t = of?.get(out);
  if (!of || t?.n !== which) return;
  if (ok) of.set(out, { ...t, at: Date.now() });
  else of.delete(out);
  said();
}

/** Whether somebody's been picked for `out` on your own team here since `read`: a list of what's due read before that still asks for it. */
export const pickedSince = (leagueId: string, out: string, read: number): boolean =>
  [...all].some(([key, of]) => key.startsWith(`${leagueId}:`) && !!of.get(out)?.now && !!of.get(out)?.mine && of.get(out)!.at > read);

/** The turn with what's been tapped since `read` (when it came from the server) laid over it. */
export function withTaps(t: PickTurn, leagueId: string, read: number, swap?: string): PickTurn {
  const taps = [...(all.get(turnKey(leagueId, t)) ?? [])].filter(([, x]) => x.at > read);
  if (!taps.length && !swap) return t;
  const faces = new Map<string, PickFace>([...t.free, ...t.team, ...t.places.flatMap((p) => (p.now ? [p.out, p.now] : [p.out]))].map((f) => [f.id, f]));
  const faceOf = (id: string | null) => (id ? (faces.get(id) ?? null) : null);
  const on = new Map(taps);
  const places: PickPlace[] = t.places.map((p) => {
    const x = on.get(p.out.id);
    return x ? { ...p, now: faceOf(x.now), how: x.now ? "you" : null } : p;
  });
  // Somebody still in, swapped: a place of their own; one taken back is no place at all, but for the one being chosen for now.
  for (const [out, x] of on) if (x.now && faceOf(out) && !places.some((p) => p.out.id === out)) places.push({ out: faceOf(out)!, now: faceOf(x.now), swap: true, how: "you" });
  if (swap && faceOf(swap) && !places.some((p) => p.out.id === swap)) places.push({ out: faceOf(swap)!, now: null, swap: true, how: null });
  const kept = places.filter((p) => p.now || !p.swap || p.out.id === swap);
  const gone = new Set(kept.flatMap((p) => (p.now ? [p.out.id, p.now.id] : [p.out.id])));
  const back = t.places.filter((p) => p.swap && !kept.includes(p) && !kept.some((k) => k.out.id === p.out.id)).map((p) => p.out);
  const swaps = (ps: PickPlace[]) => ps.filter((p) => p.swap && p.now).length;
  return {
    ...t,
    places: kept,
    team: [...t.team.filter((f) => !gone.has(f.id)), ...back],
    ...(t.swaps ? { swaps: { ...t.swaps, left: Math.max(0, t.swaps.left - swaps(kept) + swaps(t.places)) } } : {}),
  };
}

export const placesLeft = (t: PickTurn) => t.places.filter((p) => !p.now);
export const placesIn = (t: PickTurn) => t.places.filter((p) => p.now);

/** The places a sheet's about: the one that's being swapped, where that's what they came to do (whoever's out waits their turn), else all of them. */
export const placesAsked = (t: PickTurn, swap?: string): PickPlace[] => (swap ? t.places.filter((p) => p.out.id === swap) : t.places);

/** The place a tap on a face is for: the first still empty; with none, the one filled last changes. A swap's own, where that's what they came to do. */
export const placeFor = (t: PickTurn, last?: string | null, swap?: string): PickPlace | null => {
  const of = placesAsked(t, swap);
  return of.find((p) => !p.now) ?? of.find((p) => p.out.id === last) ?? of.at(-1) ?? null;
};

/** Everybody who could come in for `out`, and whoever's already in somewhere: all of them, but where money or what a team needs says who. */
export function freeFor(t: PickTurn, out: string | null | undefined): PickFace[] {
  const room = out ? t.room?.[out] : null;
  if (!room) return t.free;
  const on = new Set(placesIn(t).map((p) => p.now!.id));
  return t.free.filter((f) => on.has(f.id) || room.fits.includes(f.id));
}
/** The most there is to spend on whoever comes in for `out`, or null where nobody costs anything. */
export const spendFor = (t: PickTurn, out: string | null | undefined): number | null => (out ? (t.room?.[out]?.spend ?? null) : null);

/** Whoever comes in for the first place still empty if nobody's picked for it: the server's word, unless they've been picked since. */
export function ifNotOf(t: PickTurn): PickFace | null {
  const to = placesLeft(t).find((p) => !p.swap);
  if (!to) return null;
  const taken = new Set(placesIn(t).map((p) => p.now!.id));
  const could = freeFor(t, to.out.id).filter((f) => !taken.has(f.id));
  return could.find((f) => f.id === t.ifNot) ?? could[0] ?? null;
}

/** What a tap on a face does: whose place, and who's in it now (null: they were tapped again, so they go back). */
export function tapOn(t: PickTurn, id: string, last?: string | null, swap?: string): { out: string; now: string | null } | null {
  const has = t.places.find((p) => p.now?.id === id);
  if (has) return { out: has.out.id, now: null };
  const to = placeFor(t, last, swap);
  return to ? { out: to.out.id, now: id } : null;
}

/** When it's by, as this game has it: a clock, or your own next episode. */
export interface When {
  /** "by Wed 8 PM" · "before you watch Episode 6". */
  by: string;
  /** "Wed 8 PM" · "you watch Episode 6". */
  until: string;
  /** The first one whoever comes in plays in: "Episode 8". */
  from: string;
}
export function whenOf(t: Pick<PickTurn, "from" | "until" | "watch">, words: Pick<ShowWords, "episode" | "ep" | "names">, whose?: string): When {
  const from = epName(words, t.from, "long");
  if (t.watch) return { by: `before ${whose ? `${whose} watches` : "you watch"} ${from}`, until: `${whose ? `${whose} watches` : "you watch"} ${from}`, from };
  if (!t.until) return { by: `before ${from}`, until: `${from} airs`, from };
  const at = lockTime(Date.parse(t.until));
  return { by: `by ${at}`, until: at, from };
}
