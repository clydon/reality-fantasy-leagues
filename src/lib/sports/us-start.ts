// What a league's Start a game offers first, by how long it lasts (docs/design-round/league-games-spec.md, 6; src/new/sports/us/start-here.tsx): a few of
// the catalog's games (src/lib/game/start-gallery/sports.json, by their ids there), each with a line that says what you do. Every other one is a tap on.
// Pure: tests/league-us.test.js holds each to the catalog.

import type { LeagueNow } from "./league-now";

export type HowLong = "night" | "week" | "season";
export interface StartKindOf {
  /** The catalog's own id. */
  id: string;
  /** Its picture (couch/gallery-bold/icons.tsx). */
  icon: string;
  name: string;
  line: string;
  long: HowLong;
}

const TEAMS = ["football", "basketball", "baseball", "hockey", "soccer"];
/** What a sport's score is counted in (make-game.ts scoreWord's words, but that file brings every stat's odds along). */
const SCORE: Record<string, string> = { baseball: "runs", hockey: "goals", soccer: "goals" };
type Said = string | ((league: string) => string);
const KINDS: { id: string; icon: string; name: Said; line: Said; long: HowLong; sports?: string[] }[] = [
  { id: "sp-squares", icon: "s-squares", name: "Squares", line: "You win if the score lands on your square", long: "night", sports: ["football", "basketball", "hockey"] },
  { id: "sp-game-draft", icon: "fantasy", name: "Game-night draft", line: "Three players each, this one game", long: "night" },
  { id: "sp-ou", icon: "overunder", name: "Over or under", line: (l) => `More ${SCORE[l.split("/")[0]] ?? "points"} than expected, or fewer?`, long: "night" },
  { id: "sp-pick-a-few", icon: "most", name: "Pick a few", line: (l) => (l.startsWith("football") ? "Three players: who gets the most yards?" : "Three players: whose night is it?"), long: "night" },
  { id: "sp-bank", icon: "bank", name: "Betting pool", line: "Everybody gets 500 points to bet", long: "night" },
  { id: "sp-pickem", icon: "picks", name: "Pick’em", line: "Tap who wins each game", long: "week" },
  { id: "sp-confidence", icon: "confidence", name: "Confidence pool", line: "Who wins, and how sure you are", long: "week", sports: ["football"] },
  { id: "sp-week-draft", icon: "fantasy", name: "One-week draft", line: "Three players each, this week only", long: "week" },
  { id: "sp-league", icon: "fantasy", name: (l) => (l.startsWith("football") ? "Fantasy football" : "Season league"), line: "Draft a team, face a friend each week", long: "season" },
  { id: "sp-guillotine", icon: "guillotine", name: "Guillotine league", line: "Lowest score each week is out", long: "season" },
  { id: "sp-bestball", icon: "bestball", name: "Best ball", line: "Draft once, no lineups to set", long: "season" },
  { id: "sp-cats", icon: "s-cats", name: "Head-to-head categories", line: "Win more of the stats than a friend each week", long: "season", sports: ["basketball", "baseball", "hockey"] },
  { id: "sp-h2h-pickem", icon: "h2hpicks", name: "Head-to-head picks", line: "Your picks against a friend’s each week", long: "season", sports: ["football", "soccer"] },
];
const said = (x: Said, league: string) => (typeof x === "string" ? x : x(league));
/** What this league can start, in the order it's offered; nothing for a sport with no teams (golf, a race): it has the whole list alone. */
export function kindsFor(league: string): StartKindOf[] {
  const sport = league.split("/")[0];
  return KINDS.filter((k) => (k.sports ?? TEAMS).includes(sport)).map((k) => ({ id: k.id, icon: k.icon, long: k.long, name: said(k.name, league), line: said(k.line, league) }));
}

/** The real game Start a game opens on: one of this turn's before any later one (`soon`: football's week, the next days of a league with a game most
 *  nights), and of those yours against one of theirs, then yours, then two of theirs, then whatever's next. */
export function firstGame<G>(games: G[], o: { soon: (g: G) => boolean; yours: (g: G) => boolean; between: (g: G) => boolean }): G | null {
  const best = (xs: G[]) => xs.find((g) => o.yours(g) && o.between(g)) ?? xs.find(o.yours) ?? xs.find(o.between) ?? xs[0] ?? null;
  return best(games.filter(o.soon)) ?? best(games);
}

/** The games to put in front of somebody who wants one to play on: the next day's that has any still to start, yours before the rest and `most` of them at the
 *  most; with nothing left to start today, what's on now. `all`: how many there are of those. */
export function nextUp<G extends { at: string | null }>(up: G[], live: G[], o: { day: (at: string) => string; today: string; yours: (g: G) => boolean; most: number }): { games: G[]; first: G | null; all: number; live: boolean } {
  const soon = up[0]?.at ? up.filter((g) => g.at && o.day(g.at) === o.day(up[0].at!)) : [];
  const on = live.length > 0 && (!soon.length || o.day(soon[0].at!) !== o.today);
  const from = on ? live : soon;
  return { games: [...from.filter(o.yours), ...from.filter((g) => !o.yours(g))].slice(0, o.most), first: from[0] ?? null, all: from.length, live: on };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "September 9". */
export const monthDay = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
/** From when to when "All season" is, said: "Week 16 to Week 18", "The playoffs", "From now to April 11", "It starts September 9". */
export function seasonCovers(n: Pick<LeagueNow, "pre" | "back" | "stage" | "week" | "weeks" | "regular"> | null): string {
  if (!n) return "From now to the end";
  if (n.pre) return n.back ? `It starts ${monthDay(n.back)}` : "The season to come";
  if (n.stage === "post") return "The playoffs";
  const last = n.weeks.filter((w) => /^Week \d+$/.test(w.label)).pop()?.label;
  if (n.week && last) return last === n.week ? n.week : `${n.week} to ${last}`;
  return n.regular ? `From now to ${monthDay(n.regular.to)}` : "From now to the end";
}
