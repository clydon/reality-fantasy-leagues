// A show's Games tab by who's in what (docs/design-round/show-games-tab-spec.md): the games two of us are in, yours against bots, and a friend's. Worked out
// from what the server already answers for this tab (GameView, cut at the reader's own episode), so there's nothing here to hold back. Pure
// (tests/show-us.test.js); src/new/show/us/ draws it.
import type { GameView, TableRow } from "./game-view";
import { num, recordWords, type GlanceM } from "./glance";
import { amountOf } from "./modules";

/** The couch's people in a game: never its bots. */
export const usIn = (g: Pick<GameView, "table">): TableRow[] => g.table.filter((r) => !!r.userId && !r.bot);
/** Whether two of us are in any of these: the tab is about all of us then. Not one that's been put away, nor a stage of another. */
export const anyShared = (games: Pick<GameView, "table" | "stageOf" | "archived">[]): boolean => games.some((g) => !g.stageOf && !g.archived && usIn(g).length > 1);
/** It has counted an episode, as far as the reader's seen: there's a place to have. Never one that's all of you against the show, where nobody's ahead of
 *  anybody. */
export const counting = (g: Pick<GameView, "from" | "through" | "drafting" | "coop" | "table">): boolean => g.from !== null && g.through >= g.from && !g.drafting && !g.coop && g.table.length > 0;

/** Everybody in it's on one place (nothing scored, or nobody's slipped): nobody's first, so nobody's said to be. */
export const allLevel = (g: Pick<GameView, "table">): boolean => g.table.length > 1 && g.table.every((r) => r.place === g.table[0].place);

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** Somebody's number in a game, in that game's own words, which is what its place is from: "22 points", "Best run 5", "2 wins, 1 tie". A run is the best one
 *  they've had: "5 in a row" was read as one that's still going. */
export function numberWords(gl: Pick<GlanceM, "you" | "design">, g: Pick<GameView, "page">): string | null {
  const p = gl.you;
  if (!p) return null;
  if (p.lives != null) return `${num(p.lives)} ${p.lives === 1 ? "life" : "lives"} left`;
  switch (gl.design.value) {
    case "streak":
      return `Best run ${num(p.value)}`;
    case "weeks":
      return `${num(p.value)} ${p.value === 1 ? "episode" : "episodes"} won`;
    case "record": {
      // (Drawn every time: "0 wins" beside a 1st is a question.)
      const r = p.record;
      return r && !r.wins && !r.losses && r.ties ? `${r.ties} ${r.ties === 1 ? "tie" : "ties"}` : cap(recordWords(r));
    }
    case "worth":
      return amountOf(p.value, "worth");
    case "lines":
      return amountOf(p.value, "lines");
    case "calls":
      return `${num(p.value)} right ${p.value === 1 ? "call" : "calls"}`;
    default:
      return g.page.facts.bank != null ? `${amountOf(p.value, "bank")} in the bank` : amountOf(p.value, "points");
  }
}

/** How far ahead you are, or behind the next one up, out of a game's own words ("33 points · 12.5 ahead of Max": "12.5 ahead"): nobody here has to be told
 *  a bot's name. Null where they don't say. */
export const apartIn = (fact: string): string | null => / · ([^·]*? (?:ahead|behind))\b/.exec(fact)?.[1] ?? null;

/** Your place in a game, as a line of your own list says it. */
export interface SoloPlace {
  word: string;
  /** Alone or level at the top, with somebody under it. */
  first: boolean;
  /** Somebody else is on it too: nobody else is on your line to see it by. */
  tied: boolean;
  /** Of how many, bots counted. */
  of: number | null;
}
/** `ordinal`: "2nd". Null in a game with nobody else in it. */
export function soloPlace(g: Pick<GameView, "table" | "players" | "over">, you: { place: number; out: boolean }, ordinal: (n: number) => string): SoloPlace | null {
  if (g.table.length < 2) return null;
  const first = you.place === 1;
  const tied = g.table.filter((r) => r.place === you.place).length > 1;
  if (g.over) return { word: first && !tied ? "Won" : ordinal(you.place), first, tied, of: g.players };
  if (allLevel(g)) return { word: "Level", first: false, tied, of: null };
  if (you.out) return { word: "Out", first: false, tied: false, of: g.players };
  return { word: ordinal(you.place), first, tied, of: g.players };
}
/** Best first: 1sts (alone before level with somebody), then where everybody's level, then by place; out of it, then nobody else in it, last. Ties as they
 *  were started. */
export function bestFirst<T extends { place: SoloPlace | null; n: number }>(xs: T[]): T[] {
  const at = (x: T) => (!x.place ? 999 : x.place.word === "Out" ? 900 + x.n : x.place.word === "Level" ? 1.5 : x.n + (x.place.tied ? 0.25 : 0));
  return xs.map((x, i) => ({ x, i })).sort((a, b) => at(a.x) - at(b.x) || a.i - b.i).map((y) => y.x);
}

/** One of somebody's people in a game: on the bench (it didn't count), or gone (a pick that missed, or one of a team's who's left). */
export interface Held {
  id: string;
  sat?: true;
  gone?: true;
}
/** Whose people somebody has, as of the last episode it's counted: the lineup that played then who sat; a pool's picks so far; else the team. None in a game
 *  of questions or bets. */
export function heldBy(g: Pick<GameView, "cast" | "through">, r: Pick<TableRow, "weeks" | "picks" | "team">): Held[] {
  const w = [...r.weeks].sort((a, b) => b.episode - a.episode)[0];
  if (w) return [...w.started.map((x) => ({ id: x.id })), ...w.bench.map((x) => ({ id: x.id, sat: true as const }))];
  if (r.picks.length) return r.picks.flatMap((p) => (p.episode <= g.through && p.castawayId ? [{ id: p.castawayId, ...(p.correct === false ? { gone: true as const } : {}) }] : []));
  const left = (id: string) => ((c) => !!c && !c.won && c.knocked !== false && c.out != null && c.out <= g.through)(g.cast.find((c) => c.id === id));
  return r.team.map((id) => ({ id, ...(left(id) ? { gone: true as const } : {}) }));
}

/** Friends' games with nobody else on the couch in them, whoever has the most first: said in a line a person, whatever they are. */
export function friendsAlone<G extends Pick<GameView, "table" | "stageOf" | "archived" | "leagueId">>(games: G[], me: string): { userId: string; name: string; games: G[] }[] {
  const by = new Map<string, { userId: string; name: string; games: G[] }>();
  for (const g of games) {
    const us = usIn(g);
    if (g.stageOf || g.archived || us.length !== 1 || us[0].userId === me || !g.table.some((r) => r.bot)) continue;
    const who = by.get(us[0].userId!) ?? { userId: us[0].userId!, name: us[0].name, games: [] };
    who.games.push(g);
    by.set(who.userId, who);
  }
  return [...by.values()].sort((a, b) => b.games.length - a.games.length || a.name.localeCompare(b.name));
}

export type Length = "night" | "few" | "season";
/** How long a game lasts, as What's on is kept: one episode, a few, or to the season's end. `last`: the season's last episode. */
export const lengthOf = (g: { from: number | null; to: number | null }, last: number | null): Length => (g.to != null && g.to === g.from ? "night" : g.to != null && (last == null || g.to < last) ? "few" : "season");
