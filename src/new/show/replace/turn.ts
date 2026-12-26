import type { Beat, PickFace, PickPlace, PickTurn, Who } from "@/lib/game/pick-view";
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

/** What's tapped for who they'd have instead (a one-of-a-kind game: whoever goes first may take theirs) is kept beside the places, under this. */
export const INSTEAD = "instead";

/** Whether somebody's been picked for `out` on your own team here since `read`: a list of what's due read before that still asks for it. */
export const pickedSince = (leagueId: string, out: string, read: number): boolean =>
  [...all].some(([key, of]) => key.startsWith(`${leagueId}:`) && !!of.get(out)?.now && !!of.get(out)?.mine && of.get(out)!.at > read);

/** The turn with what's been tapped since `read` (when it came from the server) laid over it. */
export function withTaps(t: PickTurn, leagueId: string, read: number, swap?: string): PickTurn {
  const taps = [...(all.get(turnKey(leagueId, t)) ?? [])].filter(([, x]) => x.at > read);
  if (!taps.length && !swap) return t;
  const faces = new Map<string, PickFace>([...t.free, ...t.team, ...t.places.flatMap((p) => [p.out, p.now, p.asked])].flatMap((f) => (f ? [[f.id, f] as const] : [])));
  const faceOf = (id: string | null) => (id ? (faces.get(id) ?? null) : null);
  const on = new Map(taps);
  // Theirs there and then; or, while somebody who goes first hasn't picked, kept for them (the server says who: `first`).
  const put = (p: PickPlace, who: string | null): PickPlace => {
    const waits = !!who && !p.now && p.first.length > 0;
    return { ...p, now: waits ? null : faceOf(who), asked: waits ? faceOf(who) : null, how: who && !waits ? "you" : null, beat: null };
  };
  const places: PickPlace[] = t.places.map((p) => (on.has(p.out.id) ? put(p, on.get(p.out.id)!.now) : p));
  // Somebody still in, swapped: a place of their own; one taken back is no place at all, but for the one being chosen for now.
  const swapped = (out: string): PickPlace => ({ out: faceOf(out)!, now: null, swap: true, how: null, asked: null, first: t.swaps?.first ?? [], beat: null });
  for (const [out, x] of on) if (x.now && faceOf(out) && !places.some((p) => p.out.id === out)) places.push(put(swapped(out), x.now));
  if (swap && faceOf(swap) && !places.some((p) => p.out.id === swap)) places.push(swapped(swap));
  const kept = places.filter((p) => p.now || p.asked || !p.swap || p.out.id === swap);
  const gone = new Set(kept.flatMap((p) => (p.now ? [p.out.id, p.now.id] : [p.out.id])));
  const back = t.places.filter((p) => p.swap && !kept.includes(p) && !kept.some((k) => k.out.id === p.out.id)).map((p) => p.out);
  const swaps = (ps: PickPlace[]) => ps.filter((p) => p.swap && (p.now || p.asked)).length;
  const next: PickTurn = {
    ...t,
    places: kept,
    team: [...t.team.filter((f) => !gone.has(f.id)), ...back],
    ...(t.swaps ? { swaps: { ...t.swaps, left: Math.max(0, t.swaps.left - swaps(kept) + swaps(t.places)) } } : {}),
  };
  // Who they'd have instead: whoever they've said, while that isn't somebody they've picked; else the best one left.
  if (!placesWaiting(next).some((p) => !p.swap)) return { ...next, instead: null };
  const could = insteadOf(next), said = on.has(INSTEAD) ? on.get(INSTEAD)!.now : t.instead?.chosen ? t.instead.who.id : null;
  const chosen = could.find((f) => f.id === said);
  return { ...next, instead: chosen ? { who: chosen, chosen: true } : could.length ? { who: could[0], chosen: false } : null };
}

/** The places nobody's been picked for; the ones they've picked for and are waiting on (somebody who goes first hasn't picked yet); the ones filled. */
export const placesLeft = (t: PickTurn) => t.places.filter((p) => !p.now && !p.asked);
export const placesWaiting = (t: PickTurn) => t.places.filter((p) => !p.now && p.asked);
export const placesIn = (t: PickTurn) => t.places.filter((p) => p.now);
/** Whoever's been picked, theirs already or not. */
const picksOf = (t: PickTurn) => new Set(t.places.flatMap((p) => (p.now ?? p.asked ? [(p.now ?? p.asked)!.id] : [])));

/** Everybody they could have instead, where somebody takes one they've picked: best first. */
export function insteadOf(t: PickTurn): PickFace[] {
  const picks = picksOf(t), out = placesWaiting(t).find((p) => !p.swap)?.out.id;
  return out ? freeFor(t, out).filter((f) => !picks.has(f.id)) : [];
}

/** The places a sheet's about: the one that's being swapped, where that's what they came to do (whoever's out waits their turn), else all of them. */
export const placesAsked = (t: PickTurn, swap?: string): PickPlace[] => (swap ? t.places.filter((p) => p.out.id === swap) : t.places);

/** The place a tap on a face is for: the first still empty; with none, the one filled last changes. A swap's own, where that's what they came to do. */
export const placeFor = (t: PickTurn, last?: string | null, swap?: string): PickPlace | null => {
  const of = placesAsked(t, swap);
  return of.find((p) => !p.now && !p.asked) ?? of.find((p) => p.out.id === last) ?? of.at(-1) ?? null;
};

/** Everybody who could come in for `out`, and whoever's already in somewhere: all of them, but where money or what a team needs says who. */
export function freeFor(t: PickTurn, out: string | null | undefined): PickFace[] {
  const room = out ? t.room?.[out] : null;
  if (!room) return t.free;
  const on = picksOf(t);
  return t.free.filter((f) => on.has(f.id) || room.fits.includes(f.id));
}
/** The most there is to spend on whoever comes in for `out`, or null where nobody costs anything. */
export const spendFor = (t: PickTurn, out: string | null | undefined): number | null => (out ? (t.room?.[out]?.spend ?? null) : null);

/** Whoever comes in for the first place still empty if nobody's picked for it: the server's word, unless they've been picked since. */
export function ifNotOf(t: PickTurn): PickFace | null {
  const to = placesLeft(t).find((p) => !p.swap);
  if (!to) return null;
  const taken = picksOf(t);
  const could = freeFor(t, to.out.id).filter((f) => !taken.has(f.id));
  return could.find((f) => f.id === t.ifNot) ?? could[0] ?? null;
}

/** What a tap on a face does: whose place, and who's in it now (null: they were tapped again, so they go back). */
export function tapOn(t: PickTurn, id: string, last?: string | null, swap?: string): { out: string; now: string | null } | null {
  const has = t.places.find((p) => (p.now ?? p.asked)?.id === id);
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
  /** When whoever goes first has had their chance, so they'll know who they've got: "Tue 8 PM". Null where nobody waits for anybody. */
  knows: string | null;
}
export function whenOf(t: Pick<PickTurn, "from" | "until" | "watch"> & Partial<Pick<PickTurn, "knows">>, words: Pick<ShowWords, "episode" | "ep" | "names">, whose?: string): When {
  const from = epName(words, t.from, "long"), knows = t.knows ? lockTime(Date.parse(t.knows)) : null;
  if (t.watch) return { by: `before ${whose ? `${whose} watches` : "you watch"} ${from}`, until: `${whose ? `${whose} watches` : "you watch"} ${from}`, from, knows };
  if (!t.until) return { by: `before ${from}`, until: `${from} airs`, from, knows };
  const at = lockTime(Date.parse(t.until));
  return { by: `by ${at}`, until: at, from, knows };
}

/** One of a kind at your own pace: whoever's in now that a friend picked too, and which friends, as far as you've watched; null with nobody. */
export function sharedNow(t: PickTurn): { now: PickFace; who: Who[] } | null {
  const p = placesIn(t).find((x) => (t.both?.[x.now!.id] ?? []).length);
  return p ? { now: p.now!, who: t.both[p.now!.id] } : null;
}
/** "Rose picked Kilby first": why whoever's in isn't who they'd picked. */
export const beatWords = (b: Beat): string => (b.by ? `${b.by} picked ${b.who} first` : `${b.who} had gone`);
