// A couch's sports game named by what you do in it (the redesign's piece 3, docs/design-round/piece3-intent.md §5): one name a game
// wherever it's offered, no jargon a non-fan has to learn ("Call it", "Pick'em", "squares", "a draft"), and never its maker's name (the
// faces say who's in). A game typed as a question keeps its question ("More than 44 points?"). Pure.

import { isNamedDay } from "./big-days";
import { leagueName } from "./matchup";
import { surname } from "./matchup-game";

export interface Nameable {
  /** A game of public picks: the couch's one-game who-wins ("call") or two fans' sides ("rivalry"). */
  picked?: "rivalry" | "call" | null;
  sport?: boolean;
  /** A one-game game's event (absent for a game over several). */
  event?: string | null;
  /** What it's on ("Week 12", "Every Giants game", "Cowboys at Giants"). */
  on: { what: string } | null;
  gameName: string;
  name: string;
}

/** One turn of a league: a week of it, or a day by its date or its name. */
const A_TURN = (what: string) => /^Week \d+$/.test(what) || /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), [A-Z][a-z]{2} \d+$/.test(what) || isNamedDay(what);

/** The turn a game's own name says it's on: "Week 12" of "Pick'em · Week 12", "Christmas" of "Pick'em · Christmas"; null for any other. */
export function turnIn(name: string): string | null {
  const week = /\b(?:Week|Wk)\s*(\d+)/i.exec(name);
  const last = name.split(" · ").slice(1).pop()?.trim() ?? "";
  return week ? `Week ${week[1]}` : A_TURN(last) ? last : null;
}

/** The picks of one turn of a league: "Week 16 picks", "Christmas picks". */
export const isTurnPicks = (g: Pick<Nameable, "on" | "gameName" | "name"> & { event?: string | null }): boolean => !g.event && !!g.on?.what && A_TURN(g.on.what) && /pick'?em/i.test(g.gameName || g.name);

/** Who wins one real game and nothing more ("Texans at Eagles"), or every game of a team's: how many it's on says which. */
export const isOnePick = (g: Pick<Nameable, "on" | "gameName" | "name">): boolean => !!g.on?.what && !A_TURN(g.on.what) && /pick'?em/i.test(g.gameName || g.name);

/** When the one real game a game's on starts, and it's closed; null for one over several. (A week's picks have a first kickoff too, and fifteen games after it.) */
export const closesAt = (g: { sport?: boolean; event?: string | null; kickoff?: string | null }): number | null => (g.sport && g.event && g.kickoff ? Date.parse(g.kickoff) : null);

/** Who wins one real game, put to somebody who's never been here: the game by its name ("Pick'em · Texans at Eagles" told them nothing), when it starts, what
 *  there is to do till then, and what the message that brings it asks. Null for any other game. */
export function oneAsked(g: Pick<Nameable, "on" | "gameName" | "name"> & Parameters<typeof closesAt>[0]): { name: string; line: string; message: string } | null {
  if (!isOnePick(g) || closesAt(g) === null) return null;
  return { name: g.on!.what, line: "Tap who you think wins", message: `Who wins, ${g.on!.what}? Pick it with me.` };
}

/** A turn's picks, to somebody who's never been here: what they're on and what there is to do, on the invitation, and what the message that brings it asks.
 *  Null for any other game. (Said as a show's game they were "Answer questions each episode".) */
export function picksAsked(g: Parameters<typeof isTurnPicks>[0] & { many?: { league: string; games: number } }): { of: string; line: string; message: string } | null {
  if (!isTurnPicks(g) || !g.many) return null;
  const league = leagueName(g.many.league);
  return { of: `${league}, ${g.many.games} games`, line: "Tap who you think wins", message: `Pick the winners with me: ${league}, ${g.on!.what}.` };
}

export function playName(g: Nameable): string {
  if (g.picked) return "Who wins";
  const what = g.on?.what ?? null;
  // A week's sheet by its week, before, during and after ("This week's picks" on one screen was "Week 12 picks" on the next: lane 6 part 63), and
  // a day's by its day ("Christmas picks"). The picks alone: a one-week draft and a confidence pool were each "Week 16 picks" too.
  if (g.sport && isTurnPicks(g)) return `${what} picks`;
  // A show's game by its own name ("Lineup League"), never its kind ("Weekly Lineup"): one name a game (the census's first answer).
  if (!g.sport) return g.name.trim() || g.gameName;
  const kind = (g.gameName || g.name).replace(/\s*·.*$/, "");
  // A draft by its kind as its page titles it ("A draft", "Riley's draft"), never piece 3's "Build a team": two drafts on one game
  // read as two of the same, and the bell's "joined Build a team" named no game the page has (lane 6 part 28).
  if (/squares/i.test(kind)) return "Squares";
  if (/pick'?em/i.test(kind) && what && /^Every /.test(what)) return what;
  return kind;
}

/** A sports game's name in any list from its name and what it's on (Home's rows, the league's Games tab, the results): playName's one
 *  name, so a week reads "Week 12 picks" on every surface, never "Pick'em · Week 12" beside it (lane 6 part 2; the main session's
 *  critique of part 1's frames). A one-game game keeps its matchup after the name ("Who wins · Eagles at Jets"), which the matchup
 *  groups read off. */
export function sportsGameName(g: { name: string; gameName?: string; on: { what: string } | null; event?: string | null }): string {
  const kind = g.name.replace(/\s*·.*$/, "");
  const what = g.on?.what ?? null;
  const name = playName({ picked: /^call it$/i.test(kind) ? "call" : null, sport: true, event: g.event ?? null, on: g.on, gameName: g.gameName ?? kind, name: g.name });
  if (!what || name === what || name === `${what} picks`) return name;
  return `${name} · ${what}`;
}

/** How an over/under was asked: the total as a question (true), a player to a number ("reach": "Mahomes gets 246 or more passing
 *  yards?", lane 6 part 61), else a line you picked over or under yourself. */
export type Asked = boolean | "reach";
/** A question's (game-asks.ts's ids: "total", "line.PYDS"), shown as its answers are made. */
export const askedAs = (q: { id: string; shown?: unknown }): Asked => (q.shown !== "picked" && q.shown !== true ? false : q.id === "total" ? true : /^line\./.test(q.id) ? "reach" : false);

/** Why a question about players it names was called off (lane 6 part 63): "Maye didn't play". */
export function satWords(names: string[]): string {
  return names.length ? `${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]} didn't play` : "A player didn't play";
}

/** Those players' surnames (a verdict's `sat`: the league's ids for them, or their provider's): from the question's own kept people, else
 *  the league's cast; one nobody names left out, so with none of them the words say "A player". */
export function satNames(state: { settings?: unknown; castaways?: { id: string; name: string }[]; castLast?: Record<string, string> }, sat: string[]): string[] {
  const kept = (state.settings as { askPeople?: unknown } | null | undefined)?.askPeople;
  const people = (Array.isArray(kept) ? kept : []) as { id?: unknown; castaway?: unknown; name?: unknown }[];
  return sat.flatMap((id) => {
    const p = people.find((x) => x && (x.id === id || x.castaway === id));
    if (typeof p?.name === "string" && p.name) return [p.name];
    const c = state.castaways?.find((x) => x.id === id);
    return c ? [surname(c.name, state.castLast?.[c.id])] : [];
  });
}

/** What someone said to a total. Asked as "More than 44 points?" (`asked`), its answers in the same whole numbers, "More than 44" and
 *  "44 or fewer": "Under 44.5" under that question took a second to square (lane 6 part 59). Any other line keeps its over and under. */
export function totalSaid(mine: string, line: number | null, asked: Asked = false): string {
  const over = mine === "over";
  if (asked === "reach" && line !== null) return over ? `${Math.ceil(line)} or more` : `${Math.floor(line)} or fewer`;
  if (asked && line !== null) return over ? `More than ${Math.floor(line)}` : `${Math.floor(line)} or fewer`;
  return `${over ? "Over" : "Under"}${line !== null ? ` ${line}` : ""}`;
}
