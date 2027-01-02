// A ballot as its pages have it (docs/PLAN-award-shows.md section 6; the design: docs/design-round/award-shows-spec.md). The server's page (src/lib/server/ballot.ts) with each nominee knowing what
// kind of thing it is, and everybody in it by their seat. Nothing here names a show.
import type { BallotAward, BallotNominee, BallotPage, BallotPerson, Night } from "@/lib/server/ballot";

export type Nominee = BallotNominee & { kind: "person" | "work" | "cover" | "song" };
export type Award = Omit<BallotAward, "nominees"> & { nominees: Nominee[] };
export type Friend = BallotPerson;
export interface Ballot {
  page: BallotPage;
  awards: Award[];
  byKey: Record<string, Award>;
  /** The five everybody's asked first. */
  first: Award[];
  you: Friend | null;
  /** Everybody else who's in it, on a phone of their own or not. */
  others: Friend[];
  /** What you have in every award: what you picked, and our guess in any you've left. */
  whole: Record<string, string>;
  /** Only what you picked. */
  mine: Record<string, string>;
}

/** A song's is its film's picture with a name of its own; an album or a podcast is its cover. */
const kindOf = (kind: string | null, n: BallotNominee): Nominee["kind"] => (kind === "person" ? "person" : kind === "song" ? (n.still ? "song" : "cover") : kind === "album" || kind === "podcast" ? "cover" : "work");
const byName = (n: Nominee) => (n.kind === "person" ? (n.name.split(" ").pop() ?? n.name) : n.name.replace(/^(The|A|An) /i, "")).toLowerCase();

const made = new WeakMap<BallotPage, Ballot>();
/** The nominees in the order of their names, never by who's likely. */
export function ballotFrom(page: BallotPage): Ballot {
  const had = made.get(page);
  if (had) return had;
  const awards = page.awards.map((a): Award => ({ ...a, nominees: a.nominees.map((n): Nominee => ({ ...n, kind: kindOf(a.kind, n) })).sort((x, y) => byName(x).localeCompare(byName(y))) }));
  const mine = Object.fromEntries(awards.flatMap((a) => (a.pick ? [[a.key, a.pick]] : [])));
  const b: Ballot = {
    page, awards, mine, byKey: Object.fromEntries(awards.map((a) => [a.key, a])), first: awards.filter((a) => a.first), you: page.people.find((p) => p.you) ?? null, others: page.people.filter((p) => !p.you),
    whole: { ...Object.fromEntries(awards.flatMap((a) => (a.guess ? [[a.key, a.guess]] : []))), ...mine },
  };
  made.set(page, b);
  return b;
}

export const nomineeOf = (a: Award | undefined, key: string | null | undefined): Nominee | undefined => (key ? a?.nominees.find((n) => n.key === key) : undefined);
/** Who picked one of them, but for you. */
export const pickedBy = (b: Ballot, a: Award, key: string): Friend[] => (a.on?.[key] ?? []).flatMap((id) => b.others.find((f) => f.id === id) ?? []);
/** Of the awards you've picked, how many you and somebody both have, and how many of those are the same. */
export function besides(b: Ballot, who: Friend, over: Award[] = b.awards): { same: number; both: number } {
  let same = 0, both = 0;
  for (const a of over) {
    if (!a.pick || !a.on) continue;
    const theirs = Object.keys(a.on).find((k) => a.on![k].includes(who.id));
    if (theirs) { both++; if (theirs === a.pick) same++; }
  }
  return { same, both };
}
/** How many of everybody else have picked it. */
export const votedOn = (b: Ballot, a: Award): number => Math.max(0, a.picked - (b.you && a.pick ? 1 : 0));

export const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
/** It pays by how unlikely they are. */
export const weighed = (b: Ballot, a: Award) => b.page.longShots && !a.flat;
/** What the one button that plays says. */
export const playWord = (n: Nominee) => (n.play?.is === "listen" ? "Listen" : n.play?.is === "scene" ? "Scene" : "Trailer");
/** "Walt's", "Chris'". */
export const possessive = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);
export const listed = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
/** What it's called on a lettering or a tile: a film's own name, or the film somebody's up for. */
export const titleOf = (n: Nominee) => (n.kind === "work" || n.kind === "cover" ? n.name : n.for || n.name);
/** The one everybody waits for: the last of the first five, unless that's a person's. */
export const filmOf = (five: Award[]): Award | undefined => { const last = five[five.length - 1]; return last && last.kind !== "person" ? last : (five.find((a) => a.kind !== "person") ?? last); };

/** What an optimistic tap makes of the page: the pick, whoever's on whom, and the guess that was standing there gone. */
export function withPick(page: BallotPage, award: string, pick: string): BallotPage {
  const you = page.you;
  return {
    ...page,
    awards: page.awards.map((a) => {
      if (a.key !== award) return a;
      const on = a.on && you ? Object.fromEntries(Object.entries(a.on).map(([k, ids]) => [k, ids.filter((x) => x !== you)])) : null;
      if (on && you) on[pick] = [...(on[pick] ?? []), you];
      return { ...a, pick, guess: null, on, picked: a.picked + (a.pick ? 0 : 1) };
    }),
    people: page.people.map((p) => (p.you ? { ...p, playing: true, picked: p.picked + (page.awards.find((a) => a.key === award)?.pick ? 0 : 1) } : p)),
  };
}
/** What the server said back: whoever's on that award, and our guess at every one you've left. */
export function withSaid(page: BallotPage, said: { key: string; pick: string | null; picked: number; on: Record<string, string[]> | null; guesses: Record<string, string> }): BallotPage {
  return { ...page, awards: page.awards.map((a) => (a.key === said.key ? { ...a, pick: said.pick, picked: said.picked, on: said.on, guess: said.pick ? null : (said.guesses[a.key] ?? null) } : a.pick ? a : { ...a, guess: said.guesses[a.key] ?? null })) };
}

// ---------- the night ----------

/** What a right one pays. */
export const paysFor = (a: Award, key: string): number => (a.flat ? 1 : (nomineeOf(a, key)?.worth ?? 1));
/** What somebody has in an award, as far as you may know: what they picked, or the guess at one they left. */
export function hasIn(b: Ballot, a: Award, who: Friend): { key: string; left: boolean } | null {
  if (who.you) return a.pick ? { key: a.pick, left: false } : a.left && a.guess ? { key: a.guess, left: true } : null;
  const at = (m: Record<string, string[]> | null) => m && Object.keys(m).find((k) => m[k].includes(who.id));
  const own = at(a.on), left = own ? null : at(a.leftOn);
  return own ? { key: own, left: false } : left ? { key: left, left: true } : null;
}
export const winnersOf = (a: Award | undefined): Nominee[] => (a?.won?.winners ?? []).flatMap((k) => nomineeOf(a, k) ?? []);
/** What an award paid somebody, once you've been told who won it. */
export function paidTo(b: Ballot, a: Award, who: Friend): number {
  const had = a.won && hasIn(b, a, who);
  return had && a.won!.winners.includes(had.key) ? paysFor(a, had.key) : 0;
}
/** Whoever picked a winner for themselves, you first: a guess of ours that came in is nobody's call. */
export const calledIt = (b: Ballot, a: Award): Friend[] => b.page.people.filter((p) => { const h = hasIn(b, a, p); return h && !h.left && a.won?.winners.includes(h.key); }).sort((x, y) => Number(y.you) - Number(x.you));
/** The night's awards in the order they were given, as far as you've been told. */
export const nightOf = (b: Ballot): Award[] => b.awards.filter((a) => a.won).sort((x, y) => x.won!.given - y.won!.given);
/** Nobody was expecting it. */
export const isUpset = (a: Award): boolean => !!a.won?.favorite && !a.won.winners.includes(a.won.favorite);
/** Theirs apart from our guesses: how many of each, and how many of each were right. */
export function madeOf(b: Ballot, who: Friend): { own: number; mine: number; ours: number; guessed: number; /** points the guesses got */ paid: number } {
  const m = { own: 0, mine: 0, ours: 0, guessed: 0, paid: 0 };
  for (const a of b.awards) {
    const h = a.won && hasIn(b, a, who);
    if (!h) continue;
    const pay = paidTo(b, a, who);
    if (h.left) { m.ours++; if (pay) { m.guessed++; m.paid += pay; } } else { m.own++; if (pay) m.mine++; }
  }
  return m;
}
export const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
/** What a tap on the night changes, on the page that's there. */
export function withNight(page: BallotPage, n: Night): BallotPage {
  const on = new Map(n.awards.map((a) => [a.key, a]));
  return { ...page, people: n.people, settledBy: n.settledBy, waits: n.waits, ended: n.ended, favorites: n.favorites, awards: page.awards.map((a) => ({ ...a, ...on.get(a.key) })) };
}

/** The end of the night, with some of its awards still to come: nobody's won yet, they're ahead. `names`: whoever's on top. */
export const onTop = (names: string, o: { many: boolean; you: boolean; waits: number }): string =>
  o.many ? `${names} ${o.waits ? "are level" : "share it"}` : o.you ? (o.waits ? "You’re ahead" : "You win") : `${names} ${o.waits ? "is ahead" : "wins"}`;
export const stillOut = (waits: number): string => (waits ? ` ${waits === 1 ? "One award isn’t" : `${waits} awards aren’t`} in yet.` : "");
