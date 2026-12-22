// A couch's sports game named by what you do in it (the redesign's piece 3, docs/design-round/piece3-intent.md §5): one name a game
// wherever it's offered, no jargon a non-fan has to learn ("Call it", "Pick'em", "squares", "a draft"), and never its maker's name (the
// faces say who's in). A game typed as a question keeps its question ("More than 44 points?"). Pure.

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
  /** Its next lock. */
  kickoff?: string | null;
  /** Over (as far as you've seen): a week is named by its week then, however recent its kickoff (lane 6 part 11: "This week's
   *  picks · Jordan won" on the Games sheet beside the page's "Week 12 picks"). */
  over?: boolean;
}

const DAY = 86_400_000;

export function playName(g: Nameable, now = Date.now()): string {
  if (g.picked) return "Who wins";
  const what = g.on?.what ?? null;
  // A week's sheet: this week's while its next lock is within the week, else its week's.
  if (g.sport && !g.event && what && /^Week \d+$/.test(what)) {
    const at = g.kickoff ? Date.parse(g.kickoff) : NaN;
    return !g.over && Number.isFinite(at) && at - now < 7 * DAY && at - now > -4 * DAY ? "This week's picks" : `${what} picks`;
  }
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
 *  name, so a week reads "This week's picks" (or "Week 12 picks") on every surface, never "Pick'em · Week 12" beside it (lane 6 part
 *  2; the main session's critique of part 1's frames). A one-game game keeps its matchup after the name ("Who wins · Eagles at Jets"),
 *  which the matchup groups read off. `kickoff`: its next lock, where the list knows it. */
export function sportsGameName(g: { name: string; gameName?: string; on: { what: string } | null; kickoff?: string | null; event?: string | null }, now = Date.now()): string {
  const kind = g.name.replace(/\s*·.*$/, "");
  const what = g.on?.what ?? null;
  const name = playName({ picked: /^call it$/i.test(kind) ? "call" : null, sport: true, event: g.event ?? null, on: g.on, gameName: g.gameName ?? kind, name: g.name, kickoff: g.kickoff ?? null }, now);
  if (!what || /^Week \d+$/.test(what) || name === what) return name;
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
