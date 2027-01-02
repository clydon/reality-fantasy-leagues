// The games played with films (src/lib/server/ballot.ts BallotFilms), as their pages have them: what there is, whose each is, and how every award it's up for stands. However somebody came by theirs,
// it's one game from the first winner on: one of yours wins an award, and it's a point. A film here is a show too.
import type { BallotFilm, BallotFilms } from "@/lib/server/ballot";
import { possessive, type Award, type Ballot, type Friend, type Nominee } from "../model";

export interface Film extends Omit<BallotFilm, "up" | "favorite"> {
  n: Nominee;
  up: Award[];
  favorite: Award[];
}
export interface Films extends Omit<BallotFilms, "list"> {
  all: Film[];
  by: Map<string, Film>;
}
const made = new WeakMap<Ballot, Films | null>();
export function filmsIn(b: Ballot): Films | null {
  const had = made.get(b), on = b.page.films;
  if (had !== undefined) return had;
  const all = (on?.list ?? []).map((f): Film => ({ ...f, n: { ...f.look, kind: "work" }, up: f.up.flatMap((k) => b.byKey[k] ?? []), favorite: f.favorite.flatMap((k) => b.byKey[k] ?? []) }));
  const got = on && { ...on, all, by: new Map(all.map((f) => [f.key, f])) };
  made.set(b, got);
  return got;
}
/** Somebody's, the one up for the most first. */
export const handOf = (x: Films, who: Friend | null | undefined): Film[] => (who ? (x.hands[who.id] ?? []).flatMap((k) => x.by.get(k) ?? []) : []);
export const ownersOf = (b: Ballot, x: Films, key: string): Friend[] => b.page.people.filter((p) => x.hands[p.id]?.includes(key)).sort((p, q) => Number(q.you) - Number(p.you));
/** Whose a nominee is: whoever has what they're up for it with. */
export const ownersFor = (b: Ballot, x: Films, n: Nominee): Friend[] => b.page.people.filter((p) => n.films?.some((k) => x.hands[p.id]?.includes(k))).sort((p, q) => Number(q.you) - Number(p.you));
/** Given out before somebody came into it: nobody's point of theirs. */
export const before = (x: Films, a: Award, who: Friend | null | undefined): boolean => !!who && !!a.won && !!x.from[who.id] && !!a.won.given && a.won.given < x.from[who.id];
/** How an award stands for one of them, as far as you've been told: won, lost, or still to come. `who`: whose it's being counted for. */
export function stands(x: Films, a: Award, f: Film, who?: Friend | null): "open" | "won" | "lost" {
  if (!a.won) return "open";
  return a.nominees.some((n) => a.won!.winners.includes(n.key) && n.films?.includes(f.key)) && !before(x, a, who) ? "won" : "lost";
}
export const wonOf = (x: Films, f: Film, who?: Friend | null): number => f.up.filter((a) => stands(x, a, f, who) === "won").length;
/** Every award it's up for is given. */
export const isOver = (f: Film): boolean => f.up.every((a) => a.won);

/** What they're called, by what the night's for: at one for films and television they aren't all films, and nobody says "films and shows" twice. */
export function wordsFor(are: BallotFilms["are"]) {
  const of = are === "both" ? null : are, some = of ?? "films and shows";
  return {
    line: `We deal you ${some}. A point for every award yours win.`,
    yours: of ? `Your ${of}` : "Yours",
    see: of ? `See your ${of}` : "See yours",
    count: (n: number) => (of ? `${n} ${n === 1 ? of.slice(0, -1) : of}` : `${n} of them`),
    each: (n: number) => (of ? `${n} ${of} each` : `${n} each`),
    theirs: (name: string) => (of ? `${possessive(name)} ${of}` : possessive(name)),
    all: of ? `Everybody’s ${of}` : "Who had what",
  };
}
