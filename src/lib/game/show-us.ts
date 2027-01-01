// A show's Games tab by who's in what (docs/design-round/show-games-tab-spec.md): the games two of us are in, yours against bots, and a friend's. Worked out
// from what the server already answers for this tab (GameView, cut at the reader's own episode), so there's nothing here to hold back. Pure
// (tests/show-us.test.js); src/new/show/us/ draws it.
import type { GameView, TableRow } from "./game-view";
import { goneBefore, nothingIn, num, recordWords, type GlanceM } from "./glance";
import { amountOf } from "./modules";

/** The couch's people in a game: never its bots. */
export const usIn = (g: Pick<GameView, "table">): TableRow[] => g.table.filter((r) => !!r.userId && !r.bot);
/** Whether two of us are in any of these: the tab is about all of us then. Not one that's been put away, nor a stage of another. */
export const anyShared = (games: Pick<GameView, "table" | "stageOf" | "archived">[]): boolean => games.some((g) => !g.stageOf && !g.archived && usIn(g).length > 1);
/** It has counted an episode, as far as the reader's seen: there's a place to have. Never one that's all of you against the show, where nobody's ahead of
 *  anybody. */
export const counting = (g: Pick<GameView, "from" | "through" | "drafting" | "coop" | "table"> & Partial<Pick<GameView, "toGet">>): boolean => g.from !== null && g.through >= g.from && !g.drafting && !g.coop && g.table.length > 0 && !nothingIn(g);

/** Everybody in it's on one place (nothing scored, or nobody's slipped): nobody's first, so nobody's said to be. */
export const allLevel = (g: Pick<GameView, "table">): boolean => g.table.length > 1 && g.table.every((r) => r.place === g.table[0].place);

// ---------- the table: a line a person, a column a game ----------

type Told = Pick<GameView, "table" | "from" | "to" | "through">;
const seatIn = (g: Pick<GameView, "table">, who: string): TableRow | null => g.table.find((r) => r.userId === who && !r.bot) ?? null;
const CAME = { W: "win", L: "loss", T: "tie" } as const;
/** A game as one of its people has it: every word the app has for you is theirs then (what their last episode gave them, their number, how they stand, whose
 *  they have). */
export function asSeat(g: GameView, playerId: string): GameView {
  const table = g.table.map((r) => (r.you === (r.playerId === playerId) ? r : { ...r, you: r.playerId === playerId }));
  const x = g.plays.rows[playerId]?.find((s) => s.episode === g.through)?.result;
  return {
    ...g,
    table,
    you: table.find((r) => r.you) ?? null,
    matchups: g.matchups && { ...g.matchups, last: x ? { ...(g.matchups.last ?? { episode: g.through }), result: CAME[x.r], points: x.us, against: x.them, opponent: x.against } : null } as GameView["matchups"],
  };
}

/** Our games: the ones two or more of us are in that have a place to have. The one most of us play first, then the longest, then as they were started: the
 *  order never changes with who's ahead. */
export const ours = <G extends Told & Pick<GameView, "stageOf" | "archived" | "drafting" | "coop">>(games: G[]): G[] =>
  games
    .map((g, i) => ({ g, i, n: usIn(g).length }))
    .filter(({ g, n }) => n > 1 && !g.stageOf && !g.archived && counting(g))
    .sort((a, b) => b.n - a.n || (b.g.to ?? 999) - b.g.from! - ((a.g.to ?? 999) - a.g.from!) || a.i - b.i)
    .map((x) => x.g);
/** The table's columns: our games, or the three played last where there are more, always in the one order. */
export const COLS = 3;
export function columns<G extends Told>(all: G[]): G[] {
  if (all.length <= COLS) return all;
  const last = new Set([...all].sort((a, b) => b.through - a.through).slice(0, COLS));
  return all.filter((g) => last.has(g));
}
/** The episodes our games have counted, as far as you've seen: what the arrows on How Ep 5 went step through. */
export const nightsOfUs = (all: Pick<GameView, "plays">[], seen: number): number[] => [...new Set(all.flatMap((g) => g.plays.episodes))].filter((n) => n <= seen).sort((a, b) => a - b);
/** The order down the table, over all our games, on show or not: whoever's alone in first in the most of them (so each game's leader is always near the top,
 *  whoever else is level at the top of a pool), then as a medal table goes, the most 1sts, the most 2nds and so on. Places are counted, and no two games'
 *  numbers are ever added. A game where everybody's level puts nobody ahead. Level on all of it: the first game's place, then you, then by name. */
export function inOrder<P extends { id: string; name: string; you?: boolean }>(people: P[], all: Pick<GameView, "table">[]): P[] {
  const told = all.filter((g) => !allLevel(g));
  const alone = (g: Pick<GameView, "table">, id: string) => seatIn(g, id)?.place === 1 && g.table.filter((r) => r.place === 1).length === 1;
  const had = new Map(people.map((p) => [p.id, [-told.filter((g) => alone(g, p.id)).length, ...told.map((g) => seatIn(g, p.id)?.place ?? 999).sort((a, b) => a - b)]]));
  return people
    .filter((p) => all.some((g) => seatIn(g, p.id)))
    .sort((a, b) => {
      const [x, y] = [had.get(a.id)!, had.get(b.id)!];
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
      for (const g of all) {
        const by = (seatIn(g, a.id)?.place ?? 999) - (seatIn(g, b.id)?.place ?? 999);
        if (by) return by;
      }
      return Number(!!b.you) - Number(!!a.you) || a.name.localeCompare(b.name);
    });
}
/** Where bots stand above any of us in a game, that, said: "Max, a bot, is 1st in Couch Cup." A 2nd with no 1st over it is a question. Null where every
 *  place over ours is one of us. `name`: somebody of ours, as they're called here. */
export function botsSay(g: Pick<GameView, "table">, called: string, ordinal: (n: number) => string, name: (r: TableRow) => string): string | null {
  if (allLevel(g)) return null;
  const last = [...usIn(g)].sort((a, b) => b.place - a.place)[0];
  const xs = g.table.filter((r) => r.bot && r.place < last.place).sort((a, b) => a.place - b.place);
  if (!xs.length) return null;
  if (xs.length === 1) return `${xs[0].name}, a bot, is ${ordinal(xs[0].place)} in ${called}.`;
  if (xs.length === 2) return `${xs[0].name} and ${xs[1].name}, both bots, are ${xs[0].place === xs[1].place ? ordinal(xs[0].place) : `${ordinal(xs[0].place)} and ${ordinal(xs[1].place)}`} in ${called}.`;
  return `${["Three", "Four", "Five", "Six", "Seven", "Eight"][xs.length - 3] ?? xs.length} bots are above ${last.you ? "you" : name(last)} in ${called}.`;
}

export interface PairOf<G> {
  /** The games you're above them in, they're above you in, and that you're level in. */
  you: G[];
  them: G[];
  level: G[];
  onlyYou: G[];
  onlyThem: G[];
}
/** You against somebody, game by game: who's above whom in each one you're both in, our games first and in their order; then the games only one of you is
 *  in. Games that count, and nothing added up. */
export function pairOf<G extends Told & Pick<GameView, "stageOf" | "archived" | "drafting" | "coop">>(games: G[], you: string, who: string): PairOf<G> {
  const out: PairOf<G> = { you: [], them: [], level: [], onlyYou: [], onlyThem: [] };
  const shared = ours(games);
  for (const g of [...shared, ...games.filter((x) => !shared.includes(x) && !x.stageOf && !x.archived && counting(x))]) {
    const [m, t] = [seatIn(g, you), seatIn(g, who)];
    if (m && t) (m.place < t.place ? out.you : t.place < m.place ? out.them : out.level).push(g);
    else if (t) out.onlyThem.push(g);
    else if (m) out.onlyYou.push(g);
  }
  return out;
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** Somebody's number in a game, in that game's own words, which is what its place is from: "22 points", "Best run 5", "2 wins, 1 tie". A run is the best one
 *  they've had: "5 in a row" was read as one that's still going. `cell`: under a place, in a column of the table ("best run 5", "2 wins"). */
export function numberWords(gl: Pick<GlanceM, "you" | "design">, g: Pick<GameView, "page">, cell = false): string | null {
  const p = gl.you;
  if (!p) return null;
  const lives = p.lives != null ? `${num(p.lives)} ${p.lives === 1 ? "life" : "lives"}` : null;
  if (lives) return cell ? lives : `${lives} left`;
  const one = p.value === 1;
  if (cell)
    switch (gl.design.value) {
      case "streak":
        return `best run ${num(p.value)}`;
      case "weeks":
        return `${num(p.value)} won`;
      case "record":
        return p.record && !p.record.wins && !p.record.losses && p.record.ties ? `${p.record.ties} ${p.record.ties === 1 ? "tie" : "ties"}` : `${p.record?.wins ?? 0} ${p.record?.wins === 1 ? "win" : "wins"}`;
      case "calls":
        return `${num(p.value)} right`;
      case "worth":
      case "lines":
        return amountOf(p.value, gl.design.value);
      default:
        return `${num(p.value)} ${one ? "point" : "points"}`;
    }
  switch (gl.design.value) {
    case "streak":
      return `Best run ${num(p.value)}`;
    case "weeks":
      return `${num(p.value)} ${one ? "episode" : "episodes"} won`;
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

/** How far apart two of us are in a game, by its own measure: "3 points", "1 life", "$4", "2" of a run; null where a number says nothing of it, or there's
 *  nothing in it. */
export function gapWords(value: string, a: { value: number; lives: number | null }, b: { value: number; lives: number | null }): string | null {
  const [x, y] = a.lives != null && b.lives != null ? [a.lives, b.lives] : [a.value, b.value];
  const by = Math.round(Math.abs(x - y) * 100) / 100;
  if (!by) return null;
  if (a.lives != null && b.lives != null) return `${num(by)} ${by === 1 ? "life" : "lives"}`;
  if (value === "record") return Number.isInteger(by) ? `${num(by)} ${by === 1 ? "win" : "wins"}` : null;
  if (value === "streak" || value === "weeks" || value === "calls") return num(by);
  if (value === "worth" || value === "lines") return amountOf(by, value);
  return `${num(by)} ${by === 1 ? "point" : "points"}`;
}

/** What one episode gave somebody. */
export interface Night {
  /** "+7", "0", "Won"; "" for a tick or a cross. */
  text: string;
  mark: "right" | "wrong" | null;
  say: string;
}
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
const CAME_TO = { W: "Won", L: "Lost", T: "Tied" } as const;
/** What episode `n` gave somebody in a game, whichever episode: null where it isn't one of the game's, they were out of it by then, or it isn't theirs yet
 *  (they haven't watched it, and their move for it can still change). `design`: the game's own (glance.ts), for what a night of it is. */
export function nightAt(g: GameView, design: Pick<GlanceM["design"], "last" | "value">, playerId: string, n: number): Night | null {
  const { last, value } = design;
  const sq = g.plays.rows[playerId]?.find((s) => s.episode === n);
  if (!sq || sq.provisional || sq.waiting || goneBefore(g, playerId, n)) return null;
  if (last === "night") {
    if (!sq.pick?.id || sq.pick.correct === null) return null;
    return sq.pick.correct ? { text: "", mark: "right", say: "the pick stayed" } : { text: "", mark: "wrong", say: "the pick went home" };
  }
  if (last === "result") return sq.result ? { text: CAME_TO[sq.result.r], mark: null, say: CAME_TO[sq.result.r].toLowerCase() } : null;
  if (value === "worth") {
    // A market's night is what theirs came to be worth in it.
    const w = g.season?.worth;
    const i = w?.episodes.indexOf(n) ?? -1;
    if (!w || i < 0) return null;
    const by = Math.round(((w.seats[playerId]?.[i] ?? 0) - (i ? (w.seats[playerId]?.[i - 1] ?? 0) : (g.prices?.budget ?? 0))) * 100) / 100;
    const text = by ? signed(by).replace(/^([+−])/, "$1$$") : "0";
    return { text, mark: null, say: text };
  }
  if (sq.points === null) return null;
  if (last === "week" && sq.won) return { text: "Won", mark: null, say: "won the episode" };
  return { text: signed(sq.points), mark: null, say: signed(sq.points) };
}

/** How you stand in a game the two of you share, beside its name, where the table over it has the places: "1 ahead of Riley", "Level with Sam", and a bot as
 *  what it is, "3 behind Max, a bot". Out of the game's own words; null where they don't say. */
export function apartFrom(fact: string, table: Pick<TableRow, "name" | "bot">[]): string | null {
  const m = / · (?:([^·]*? (?:ahead of|behind)) |with )([^·]+)$/.exec(fact);
  if (!m) return null;
  const who = m[2].replace(/ in \d+(st|nd|rd|th)$/, "");
  const bot = table.some((r) => r.bot && r.name.split(" ")[0] === who);
  return `${m[1] ?? "Level with"} ${who}${bot ? ", a bot" : ""}`;
}
/** The same worked out from the table, for a game whose own words tell only how you did (a streak's "4 episodes survived"): "1 behind Riley". Null where
 *  you're out, and head to head, whose record and who's next say more than a count of wins. */
export function apartOf(value: string, field: { name: string; place: number; value: number; lives: number | null; you: boolean; bot: boolean; out: boolean }[]): string | null {
  const me = field.find((f) => f.you);
  const others = field.filter((f) => f !== me).sort((a, b) => a.place - b.place);
  if (!me || me.out || !others.length || value === "record") return null;
  if (others.every((f) => f.place === me.place)) return "All level";
  const above = others.filter((f) => f.place < me.place);
  const next = me.place === 1 ? others[0].place : above[above.length - 1].place;
  const there = others.filter((f) => f.place === next);
  // One of us before a bot at the same place: it's us the line's about.
  const who = there.some((f) => !f.bot) ? there.filter((f) => !f.bot) : there;
  const names = who.length > 2 ? `${who.length} others` : who.map((f) => `${f.name.split(" ")[0]}${f.bot ? ", a bot" : ""}`).join(" and ");
  if (next === me.place) return `Level with ${names}`;
  const far = gapWords(value, me, there[0]);
  // The same number and still placed apart: the season's points split them (level-split.ts splitOf), in its words for it.
  if (!far) return SPLIT_ON_POINTS.has(value) ? `${me.place === 1 ? "Ahead of" : "Behind"} ${names} on points` : null;
  return `${far.replace(/ points?$/, "")} ${me.place === 1 ? "ahead of" : "behind"} ${names}`;
}
const SPLIT_ON_POINTS = new Set(["weeks", "streak", "worth"]);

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
  return r.team.map((id) => ({ id, ...(outBy(g, id) ? { gone: true as const } : {}) }));
}
/** The episode they left in, as far as this game's gone; null for whoever's still in it. (A finalist is a place, never gone home.) */
const outBy = (g: Pick<GameView, "cast" | "through">, id: string): number | null => ((c) => (c && !c.won && c.knocked !== false && c.out != null && c.out <= g.through ? c.out : null))(g.cast.find((c) => c.id === id));
/** How many of somebody's people there's room for on a line. */
export const HANDS = 6;
/** Whose people somebody ended with, once a game's over: their team, whoever was still there at the end first, then who'd gone, the last to go first; the
 *  last of a pool's run of picks, in the order they were made. */
export function heldAtEnd(g: Pick<GameView, "cast" | "through">, r: Pick<TableRow, "weeks" | "picks" | "team">): Held[] {
  const as = (id: string): Held => ({ id, ...(outBy(g, id) !== null ? { gone: true as const } : {}) });
  const w = [...r.weeks].sort((a, b) => b.episode - a.episode)[0];
  const team = r.team.length ? r.team : w ? [...w.started, ...w.bench].map((x) => x.id) : [];
  if (team.length) return [...team].sort((a, b) => (outBy(g, b) ?? 999) - (outBy(g, a) ?? 999)).slice(0, HANDS).map(as);
  return r.picks.flatMap((p) => (p.episode <= g.through && p.castawayId ? [as(p.castawayId)] : [])).slice(-HANDS);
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
