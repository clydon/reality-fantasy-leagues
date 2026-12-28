import * as Gallery from "./start-gallery/index.js";

// Which public lobbies a season's episode has (docs/PLAN-lobbies.md, "Which games"): what a stranger can walk into, in the order it's shown. By the show's own rules and what we hold of it, never by its
// name, and NEVER BY WHAT HAPPENED IN THE EPISODE: somebody who hasn't seen it reads this list, so a game that's here on every episode but one would tell them about that one. (Nobody goes home some weeks.
// The elimination pool's still there.) Pure; server/lobby-board.ts reads the facts, tests/lobby-kinds.test.js checks.
//
// A kind is open once it's been played to the end on finished seasons of three shows with nobody's help, its points the same as the real game's (scripts/dev-test/lobby-play.js). To add one: say when it fits in
// OPEN, how it's picked and scored in lobby-score.ts, and run that check on it.

export type LobbyGroup = "watch" | "episode" | "season" | "own";
/** The ones with seats and picks. */
export type LobbyGame = "few" | "pot" | "see";
export type LobbyKind = "watch" | LobbyGame;

export interface LobbyOn {
  /** One of LobbyKind where it's open; a base's id (start-gallery/bases.json) where it's still to come; "own": your own rules. */
  kind: string;
  name: string;
  /** What you do in it, in a line. */
  line: string;
  group: LobbyGroup;
  /** A name does (and none has to be typed), or it wants a free account. */
  needs: "name" | "account";
  /** "soon": being built. */
  open: true | "soon";
}

/** What there is to know of an episode before anybody watches it. */
export interface LobbyFacts {
  /** played: it's out and its results are in. next: it's the next to air. out: it's out and its results aren't in. */
  state: "played" | "next" | "out";
  /** The one before it has its results in, so who's still in it is known: till then nobody picks for it, since the list would have somebody on it who's gone. */
  ready: boolean;
  /** Somebody goes home most episodes, by the show's rules. */
  goes: boolean;
  /** The season's moments score points: a season with results has them; one that's just starting, by its rules. */
  points: boolean;
  /** How many are still in it as it starts. */
  people: number;
  /** How many questions it's asked. */
  asks: number;
  /** Some of them are for whoever watched to answer (lobby-board.ts): it waits for no results, so it can be played on any episode of any show, from before it airs. */
  own: boolean;
  /** The season's last, as far as it's known: who goes home isn't that night's question. */
  last: boolean;
}

/** How many somebody picks in Pick 3. */
export const FEW = 3;
/** Fewer than twice as many people as places, and everybody has nearly the same three. */
const FEW_LEAST = FEW * 2;
/** Fewer questions than this isn't a game. */
export const ASKS_LEAST = 3;
/** Seats in a lobby, and how many of them bots keep warm until people come: four, as in football's (src/play/computers.ts), so with you it's a table of five. */
export const SEATS = 10;
export const BOTS = 4;
/** And in friends' own, where there are none. */
export const PRIVATE_SEATS = 25;
/** How many bots are in one with so many people in it: the first in has all of them, and one goes as each comes after. (One made while there were five has five kept; whoever was first in it had four of them too,
 *  so it's the same table.) Somebody who isn't in it yet is told who they'd be with: botsWith(people + 1). */
export const botsWith = (people: number): number => Math.min(BOTS, Math.max(0, BOTS + 1 - people));

const base = (id: string): string => (Gallery.BASES.find((b) => b.id === id)?.name ?? id).replace(/'/g, "’");
const LINES = {
  watch: "Just the show, and what everybody said",
  few: "Pick any three. Most points wins",
  see: "A few quick guesses",
  pot: "Guess who goes home. Everybody right shares it",
  own: "Thousands of games. You make the rules",
};
export const NAMES: Record<LobbyKind, string> = { watch: "Watch along", few: `Pick ${FEW}`, pot: "Elimination pool", see: base("see") };
/** What you do in one, in a line. The same on every episode: how many it asks goes by the ones before it, and "Four guesses" where it's always five said something of the last. */
export const lineOf = (kind: LobbyKind): string => LINES[kind];

const row = (kind: string, group: LobbyGroup, name: string, line: string, needs: LobbyOn["needs"], open: LobbyOn["open"]): LobbyOn => ({ kind, name, line, group, needs, open });

/** Whether one of them can be played on an episode. (Not whether anybody new may come in: one that's next shuts as it airs.) */
export function fits(kind: LobbyKind, f: LobbyFacts): boolean {
  if (kind === "watch" || (kind === "see" && f.own)) return true;
  if (f.state === "out" || (f.state === "next" && !f.ready)) return false;
  if (kind === "few") return f.points && f.people >= FEW_LEAST;
  if (kind === "pot") return f.goes && !f.last && f.people > 2;
  return f.asks >= ASKS_LEAST;
}

/** What's still to come, after everything that's open. */
const SOON: [string, LobbyGroup, string][] = [
  ["bank", "episode", "500 chips to bet on it"],
  ["trivia", "episode", "A quiz on the one before"],
  ["pool", "season", "Pick who stays. Longest run wins"],
  ["fantasy", "season", "Anybody can have anybody"],
  ["outlast", "season", "Pick three. The longer they last, the better"],
];

/** The lobbies on an episode, in order: the show and the crowd first, then its games, then your own rules, and whatever's still to come after all of it. */
export function lobbiesOn(f: LobbyFacts): LobbyOn[] {
  const games: LobbyGame[] = ["see", "few", "pot"];
  return [
    ...(fits("watch", f) ? [row("watch", "watch", NAMES.watch, lineOf("watch"), "name", true)] : []),
    ...games.filter((k) => fits(k, f)).map((k) => row(k, "episode", NAMES[k], lineOf(k), "name", true)),
    row("own", "own", "Your own rules", LINES.own, "account", true),
    ...SOON.filter(([k]) => k !== "outlast" && k !== "pool" ? true : f.goes).map(([k, group, line]) => row(k, group, base(k), line, group === "season" ? "account" : "name", "soon")),
  ];
}

export const isGame = (kind: unknown): kind is LobbyGame => kind === "few" || kind === "pot" || kind === "see";
export const isKind = (kind: unknown): kind is LobbyKind => kind === "watch" || isGame(kind);
