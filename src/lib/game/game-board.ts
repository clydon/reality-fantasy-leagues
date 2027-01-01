// A game's settings at a glance (docs/design-round/game-board-shape.md): one block of parts, read off the game's own spec, so any kind of game has one, and a kind nobody has made
// yet has one too. This says which parts, in the order somebody asks (what do I have, how do I win, when's it due, what makes it itself, how long, what's worth points, the rest),
// how wide each is, and every word on it. What it's drawn as is a name here and a picture in src/new/manage/board; the lab (src/new/dev/board-lab) draws from the same two.
//
// Pure, and small: it reads a spec and never the catalogue (start-gallery), which only comes with the sheets (game-levers.ts). A name is three words at most, four with its number
// (tests/game-board.test.js holds every kind there is to it). Nothing here explains anything.

import type { BotLevel } from "./computer-players";
import { askNow } from "./does-what.js";
import type { SetKey } from "./scoring-worth";
import { endOf, startOf } from "./spans";

/* eslint-disable @typescript-eslint/no-explicit-any -- a spec is read loosely here, as the catalogue does */
export type Spec = any;

export interface BoardSeason {
  /** An episode, a week, a leg: the show's own word, and for more than one. */
  part: string;
  parts: string;
  /** The last there is, as far as anybody knows. */
  total: number;
  /** Nobody has said how many there'll be: the line says none. */
  open?: boolean;
  /** The next for whoever's looking; past the last once they've seen it all. */
  next: number;
  /** What it ends on ("finale"); null: a sport's, which runs all season. */
  end: string | null;
  /** A sport's that goes on into its playoffs: the last of its regular season, which is where a game of it ends unless somebody says. And how many before that one won by its players' stats is
   *  over (the NFL's: a week, so nobody's final is played by teams resting their starters). */
  regular?: number;
  rest?: number;
}
/** The season's line as the catalogue reads it (start-gallery PageFacts `line`). */
export const lineOf = (se: BoardSeason): { next: number; total: number | null; regular: number | null; rest: number } => ({ next: Math.min(se.next, se.total), total: se.open ? null : se.total, regular: se.regular ?? null, rest: se.rest ?? 0 });
/** Where a sport's game that's to run all season ends, as it starts: with its regular season, and a week before that where it's won by its players' stats and its league's own final is. Null: at the
 *  season's own end. */
export const endUsual = (se: BoardSeason, s: Spec): number | null => { const last = se.regular ?? (se.rest ? se.total : null); return last === null ? null : s.score?.by === "stats" ? last - (se.rest ?? 0) : (se.regular ?? null); };
/** What the spec can't say by itself: the sport's words, the season's stages by name, this game's own points, how it ended. */
export interface BoardFacts {
  /** A sport's league ("football/nfl"); null for a show. */
  sport?: string | null;
  /** When its games begin, as the sport says it ("kickoff", "the first pitch"). */
  starts?: string | null;
  /** Everybody's moves close when it airs, watched or not. */
  strict?: boolean;
  /** Each of them at their own pace. */
  own?: boolean;
  /** How it ended, as whoever's looking has seen it: who won, by their seats, and that said ("Rose won"). */
  won?: { ids: string[]; says: string } | null;
  /** The season's stages as they're said ("the merge"), by id; and the episode each starts with, where that's known to whoever's looking. */
  phases?: Record<string, string>;
  at?: Record<string, number>;
  /** A sport's season that goes on into its playoffs: the last of its regular season, and what its final's called ("the Super Bowl"). */
  runs?: { regular: number; final: string } | null;
  /** Where on the line a game in stages turns, once that's known to them. */
  turns?: number | null;
  points?: BoardPoints | null;
  /** Everything a sport's game pays for; or each stat it's won by, and whether the least of it wins. For whoever can't change it. */
  table?: { n: string; says: string; least?: true }[] | null;
  /** The categories a sport's game is won by ("HR", "SB"). */
  stats?: string[] | null;
  /** The day a sport's waivers go through ("Wed"). */
  waivers?: string | null;
  /** Dealt out of a hat: how many are left in it, where they don't go round evenly. */
  hat?: number | null;
  /** How many games a part has, where each one's asked about. */
  games?: number | null;
  /** What the show calls one of its groups ("tribe"). */
  group?: string | null;
  /** Of a game with a place for one of them on every team: whether the show has put its people in pairs, as far as whoever's looking has seen. Else it's a tribe's place, or a team's. */
  pairs?: boolean | null;
}
/** One thing that scores: its number, as it's written too ("+3½"), and in a word or two. */
export interface BoardWorth {
  id: string;
  v: number;
  n: string;
  says: string;
  /** A show's: what the show gives it, so another set of points can be tried where it's drawn; the part of the show it's from ("out": a way out); and one a season has only once. */
  show?: number;
  of?: string;
  last?: true;
}
export interface BoardPoints {
  /** What scores, the most telling first: what pays, then what costs (one the show has cost, too, where this game's points don't). All of a show's; the few a sport's fans say. */
  things: BoardWorth[];
  /** How many things score in all. */
  all: number;
  /** What this scoring goes by: "Half PPR", "Default", "Mom rules". Null: it hasn't a name. */
  name: string | null;
  /** Which of the show's sets of points it's on, as its Scoring page has them. */
  set?: SetKey | "own";
  /** The six its sheet has, by their ids, while another scoring's being tried: the same ones, each where it was. */
  six?: string[];
}
const costs = (x: BoardWorth) => x.v < 0 || (x.show ?? 0) < 0;
/** No two of them said the same. */
const apart = (xs: BoardWorth[]) => xs.filter((x, i) => xs.findIndex((y) => y.says === x.says) === i);
/** What of it is on the block: three that pay and the one that costs, or four that pay. */
export function fewOf(p: BoardPoints): BoardWorth[] {
  const scores = apart(p.things.filter((x) => x.v));
  const [pays, takes] = [scores.filter((x) => x.v > 0), scores.filter((x) => x.v < 0)];
  return [...pays.slice(0, takes.length ? 3 : 4), ...takes.slice(0, 1)];
}
/** And in its sheet: six, what costs last. Each stays in its place whichever set is tried, worth nothing there and all. */
export function mostOf(p: BoardPoints): BoardWorth[] {
  if (p.six) return p.six.flatMap((id) => p.things.find((x) => x.id === id) ?? []);
  const all = apart(p.things.filter((x) => x.v || costs(x)));
  const takes = all.filter(costs).slice(0, 2);
  return [...all.filter((x) => !costs(x)).slice(0, 6 - takes.length), ...takes];
}

// ---------- who's in the pictures ----------

/** Somebody you could have: a castaway, a pair, a player on their team's colour. */
export interface BoardFace {
  id: string;
  name: string;
  photo: string | null;
  /** A sport's: their team's own colour, for behind them. */
  colour?: string | null;
  /** Gone, as far as whoever's looking has seen. */
  out?: true;
}
/** Somebody playing: you first, then everybody by their seat, never in the order they stand. */
export interface BoardPerson {
  /** Their seat. */
  id: string;
  /** Their account; null: a bot, or a seat with nobody in it. */
  userId: string | null;
  name: string;
  you?: true;
  bot?: true;
  /** Knocked out, as far as whoever's looking has seen. */
  out?: true;
}
/** Somebody in it, as whoever runs it has them: what they do, whether theirs is in, how good a bot is. */
export interface BoardSeat extends BoardPerson {
  role?: "runs" | "helps";
  /** Theirs isn't in for the one that's next: only whoever runs it is told. */
  due?: true;
  /** They'll hear of it once it's started, and come in themselves: it's nobody's game yet. */
  asked?: true;
  level?: BotLevel;
}
/**
 * Who a game is drawn with. **What a picture says of somebody is so, or it's nobody:** nobody's struck out who hasn't been seen to go, no friend is shown knocked out, on a side, drafting
 * first or playing for it at the end unless they are; a blank stands there instead. Only a picture that says nothing of them (three of you on a podium) has anybody in it.
 */
export interface BoardPictures {
  people: BoardPerson[];
  /** Yours in this game: whoever plays first (null: nobody put in there), then whoever sits. `price`: what they cost where there are prices; `best`: one of the few that counted last. */
  team: ((BoardFace & { price?: number; best?: true }) | null)[];
  captain?: BoardFace | null;
  /** Still in, none of them yours while there's a choice. */
  others: BoardFace[];
  /** Somebody who's gone, one of yours before anybody's; and whoever came in for them. */
  gone?: BoardFace | null;
  came?: BoardFace | null;
  /** On somebody else's team, and gone: whose they were, by their seat. */
  theirs?: { face: BoardFace; who: string } | null;
  /** The last few you picked, oldest first. */
  picks?: (BoardFace & { right: boolean })[];
  /** Three of them where a place is points: how far each got, of the whole way, and what that's worth so far. */
  places?: { face: BoardFace | null; far: number; points: number }[];
  /** Who's on each side, once there are sides. */
  sides?: string[][] | null;
  /** Who drafts first, once that's known. */
  order?: string[] | null;
  /** Who won each of the last few. */
  weeks?: { at: number; who: string | null }[] | null;
  /** Who plays for it at the end, once that's known. */
  finals?: string[] | null;
  /** What yours is worth, in a game won by it. */
  worth?: number | null;
  /** One of the games a week of them is about, and which side is yours once it is. */
  match?: { away: BoardTeam; home: BoardTeam; mine?: "away" | "home" | null } | null;
  /** A game in stages: yours in each that's been drafted, by its id. */
  stages?: Record<string, BoardFace[]>;
}
/** A team by its letters and its colour (your couch's own picture of it, by its key, where there is one: never a league's logo). */
export interface BoardTeam {
  key: string;
  short: string;
  colour: string | null;
}

export type WinWay = "points" | "chips" | "lines" | "stages" | "places" | "race" | "cut" | "matchups" | "weeks" | "streak" | "standing" | "coop" | "worth" | "teams" | "categories" | "roto";
export interface BoardAsk {
  id: string;
  says: string;
  /** How it's answered, for its picture. */
  answer: string;
  line: number | null;
  worth: string;
  /** After its worth ("a spot"). */
  each: string | null;
}
/** What a part is drawn as, and from what. */
export type Draw =
  | { as: "team"; each: number; play: number; best: boolean; priced: boolean; /** One of them is captain: how many times over they score. */ captain?: number; lead: string; beside: Beside | null }
  | { as: "places"; tiles: { label: string; n: number }[]; start: number; lead: string; beside: Beside[] }
  | { as: "picks"; n: number; ask: string | null; lead: string }
  | { as: "asks"; asks: BoardAsk[]; more: number; bank: { start: number; bonus: number; each: string } | null; n: number | null; lead: string | null }
  | { as: "games"; surest: boolean; games: number | null; lead: string }
  | { as: "lines"; lead: string }
  | { as: "squares"; n: number; lead: string }
  | { as: "stages"; stages: { id: string; name: string; each: number }[] }
  | { as: "win"; way: WinWay; to?: number; sides?: number }
  | { as: "due" }
  | { as: "season"; from: number; to: number | null; times: { at: number; /** The last of a run of them. */ to?: number; says: string }[]; turns: number | null; finals: number; meet: number; open: boolean; won: string[] }
  | { as: "points"; points: BoardPoints }
  | { as: "stats"; stats: string[] }
  | { as: "place" }
  | { as: "hearts"; n: number }
  | { as: "back" }
  | { as: "own"; shared: boolean }
  | { as: "out"; to: "new" | "short" | "later" | "none" | "swap" }
  | { as: "way"; way: "snake" | "blind" | "draw" | "auction" }
  | { as: "money"; n: number }
  | { as: "prices" }
  | { as: "again"; same: boolean }
  | { as: "captain"; times: number }
  | { as: "masks"; n: number }
  | { as: "bounty"; points: number }
  | { as: "right"; n: number; times: number | null }
  | { as: "start"; points: number }
  | { as: "book" }
  | { as: "twist" }
  | { as: "spread" }
  | { as: "pair"; n: number; /** How many it's drawn as: two, or a few. */ of: 2 | 3 }
  | { as: "keep"; n: number };
export interface Beside {
  n: number;
  says: string;
}
export type CellId =
  | "team" | "pick" | "asks" | "card" | "squares" | "stages" | "win" | "due" | "season" | "points" | "lives" | "buyback" | "own" | "out" | "way" | "cap" | "repeat" | "captain" | "roles" | "bounty" | "odds" | "handicap" | "book" | "twist" | "spread" | "slots" | "keepers";
export interface Cell {
  id: CellId;
  /** Of twelve across. */
  w: 12 | 6 | 4;
  /** What it says under its picture; "" where its picture has the words in it. */
  name: string;
  draw: Draw;
  /** Its picture is the whole of it, the words among it. */
  whole?: boolean;
  /** A word over it, where the picture can't say which question it answers. */
  over?: string;
}

const has = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
export const kindOf = (s: Spec): "draft" | "pick" | "asks" | "card" | "squares" | "stages" =>
  Array.isArray(s.stages) ? "stages" : s.get?.by === "draft" ? "draft" : s.get?.by === "pick" ? "pick" : s.get?.by === "card" ? "card" : s.get?.by === "squares" ? "squares" : "asks";

/** A game of one episode, or one game. */
const once = (s: Spec) => startOf(s) !== null && startOf(s) === endOf(s);
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);
const bare = (stage: string) => stage.replace(/^the /i, "");

// ---------- the questions ----------

/** A question the app writes the long way, said in a few words; anybody's own as it is. */
const SHORT: [RegExp, string][] = [
  [/^Rank everyone.*$/i, "Rank who’s going"],
  [/^The host's questions$/i, "The host asks"],
  [/^This (episode|week)[’']s sheet$/i, "A new sheet"],
  [/^Two calls before each episode$/i, "Two calls"],
  [/^Who (goes home|has the best episode)\? Pick who most of us will$/i, "Who will most of you say?"],
  [/^Who wins\? Rank your picks.*$/i, "Who wins? Surest first"],
  [/^The boot order$/i, "Who goes, in order"],
];
const askSays = (q: any): string => SHORT.reduce((t, [was, now]) => t.replace(was, now), String(askNow(q) ?? ""));
/** (Pick a few adds up what they do: nobody's right, so it's worth no number of its own.) */
const worthOf = (q: any): string => (q.settle?.by === "stat" && q.settle.take === "sum" ? "" : typeof q.odds === "number" ? `×${q.odds}` : q.odds === "pool" ? "Pot" : q.odds === "likely" ? "Odds" : q.wager !== undefined ? "×2" : q.answer === "confidence" && q.pick > 1 ? `${q.pick * (q.points ?? 1)}–${q.points ?? 1}` : `+${q.points ?? 1}`);
/** One of a game's questions, as its settings say it. `s`: the game, where nobody's points are counted in it (together against the show), so it's worth no number. */
export const askOf = (q: Spec, s?: Spec): BoardAsk => ({ id: String(q.id), says: askSays(q), answer: String(q.answer ?? "person"), line: typeof q.line === "number" ? q.line : null, worth: s?.rank?.by === "coop" ? "" : worthOf(q), each: q.answer === "order" ? "a spot" : q.share === "split" ? "to share" : null });
/** What it asks, its tickets aside (they're made of the rest). A game of guesses that says none of its own is the show's calls: what those ask is said here. */
const askedOf = (s: Spec): any[] => ((s.ask ?? (kindOf(s) === "asks" ? [{ id: "calls", ask: "Two calls before each episode", answer: "calls", points: 1, asked: "each" }] : [])) as any[]).filter((q) => q.answer !== "ticket");
export const asksOf = (s: Spec): BoardAsk[] => askedOf(s).map((q) => askOf(q, s));

/** How many are on the block itself, of a long sheet. */
const ASKS = 3;
function asksCell(s: Spec, se: BoardSeason, bank: any): Cell {
  const asks = asksOf(s);
  const first = askedOf(s)[0];
  const season = !first || first.asked === "once" || !first.asked;
  // (Calls are one line that's two of them, and an episode's questions one that's five: docs/PLAN-story-games.md.)
  const calls = first?.answer === "calls";
  const ballot = (first as { awards?: boolean } | undefined)?.awards === true;
  const films = ballot && !!(first as { films?: string }).films;
  const n = calls ? 2 : first?.answer === "see" ? 5 : asks.length;
  const lead = bank ? null : films ? "A point for every award yours win" : ballot ? ((first as { longShots?: boolean }).longShots ? "Long shots pay more" : "Most right wins") : `${calls ? "calls" : n === 1 ? "question" : "questions"}${once(s) ? "" : season ? ", once" : ` each ${se.part}`}`;
  return {
    id: "asks",
    w: 12,
    name: "",
    whole: true,
    draw: { as: "asks", asks: asks.slice(0, ASKS), more: Math.max(0, asks.length - ASKS), bank: bank ? { start: bank.start ?? 0, bonus: bank.bonus ?? 0, each: se.part } : null, n: ballot ? null : n, lead },
  };
}

// ---------- what you hold ----------

/** FLEX is what everybody calls it. */
const placeSays = (l: string) => (l === "W/R/T" ? "FLEX" : l.length > 4 ? l.slice(0, 4) : l);
function hold(s: Spec, se: BoardSeason, f: BoardFacts): Cell {
  const kind = kindOf(s);
  const one = once(s);
  const each = one ? "" : ` each ${se.part}`;
  const whole = (id: CellId, draw: Draw): Cell => ({ id, w: 12, name: "", whole: true, draw });
  if (Array.isArray(s.stages)) return whole("stages", { as: "stages", stages: (s.stages as any[]).map((x) => ({ id: String(x.id), name: String(x.name ?? ""), each: x.game?.get?.by === "draft" ? (x.game.get.each ?? 1) : 1 })) });
  if (kind === "draft") {
    const size: number = s.get.each ?? 1;
    const best = s.count?.best != null && s.count.best < size;
    const play: number = Math.min(size, s.count?.start ?? s.count?.best ?? size);
    const sit = Math.max(0, size - play);
    if (Array.isArray(s.count?.slots) && s.count.slots.length) {
      const places = (s.count.slots as { label: string; n: number }[]).map((x) => ({ label: placeSays(x.label), n: x.n }));
      // A long one says each place once, with how many.
      const tiles = places.reduce((t, x) => t + x.n, 0) > 10 ? places : places.flatMap((x) => Array.from({ length: x.n }, () => ({ label: x.label, n: 1 })));
      const beside = [sit > 0 ? { n: sit, says: "bench" } : null, s.get.ir?.n > 0 ? { n: s.get.ir.n, says: "injured" } : null].filter((x) => !!x);
      return whole("team", { as: "places", tiles, start: play, lead: best ? "best count" : "start", beside });
    }
    const lead = best ? "best count" : sit ? `${play === 1 ? "plays" : "play"}${each}` : "on your team";
    const beside = best ? { n: size, says: "on your team" } : sit ? { n: sit, says: sit === 1 ? "sits" : "sit" } : s.get.order === "draw" && f.hat ? { n: f.hat, says: f.hat === 1 ? "stays in the hat" : "stay in the hat" } : null;
    return whole("team", { as: "team", each: size, play, best, priced: has(s.get.budget), ...(has(s.score?.captain) ? { captain: s.score.captain.times } : {}), lead, beside });
  }
  if (kind === "pick") {
    const n: number = s.get.each ?? 1;
    return whole("pick", { as: "picks", n, ask: s.score?.by === "survive" ? (s.score.means === "scores" ? "Who’ll score?" : "Who’s safe?") : null, lead: `${n === 1 ? "pick" : "picks"}${each}` });
  }
  if (kind === "card") return whole("card", { as: "lines", lead: "in a row" });
  if (kind === "squares") return whole("squares", { as: "squares", n: (s.get.grid ?? 10) ** 2, lead: "squares" });
  const q = ((s.ask ?? []) as any[])[0];
  if (q?.each === "game") return whole("asks", { as: "games", surest: !!q.confidence, games: f.games ?? null, lead: q.answer === "overUnder" ? "Every game’s total" : q.confidence ? "Winners, surest first" : "Every game’s winner" });
  return asksCell(s, se, s.score?.bank);
}

// ---------- how it's won ----------

export function winOf(s: Spec): { name: string; draw: Extract<Draw, { as: "win" }> } {
  const r = s.rank ?? {};
  const win = (way: WinWay, name: string, more: { to?: number; sides?: number } = {}) => ({ name, draw: { as: "win" as const, way, ...more } });
  if (Array.isArray(s.stages)) return s.overall?.by === "wins" ? win("stages", "Most stages won") : s.overall?.by === "places" ? win("places", "Best places") : win("points", "Most points");
  if (r.race) return win("race", `First to ${r.race.to}`, { to: r.race.to });
  if (Array.isArray(r.cut) && r.cut.length) return win("cut", "Lowest is out");
  switch (r.by) {
    case "matchups":
      return win("matchups", "Head to head", r.teams ? { sides: r.teams.of } : {});
    case "weeks":
      return win("weeks", "Most weeks won");
    case "streak":
      return win("streak", "Longest run");
    case "standing":
      return win("standing", "Last one standing");
    case "coop":
      return win("coop", "All together");
    case "worth":
      return win("worth", "Worth the most");
    case "categories":
      return win("categories", "Categories won");
    case "roto":
      return win("roto", "Best all round");
    default:
      return s.score?.bank ? win("chips", "Most chips") : r.teams ? win("teams", `${r.teams.of === 2 ? "Two" : r.teams.of} teams`, { sides: r.teams.of }) : s.score?.by === "lines" ? win("lines", "Most lines") : isBallot(s) && (s.ask as { films?: string }[])[0].films ? win("points", "Most awards") : isBallot(s) && !(s.ask as { longShots?: boolean }[])[0].longShots ? win("points", "Most right") : win("points", "Most points");
  }
}

// ---------- when ----------

/** An award show's ballot: shut whole as it starts, and on once. */
const isBallot = (s: Spec): boolean => (s.ask as { awards?: boolean }[] | undefined)?.[0]?.awards === true;
function dueSays(s: Spec, f: BoardFacts): string {
  if (isBallot(s)) return f.own ? "Before you watch" : "Before it starts";
  if (s.part) return "Before it starts";
  const asks = (s.ask ?? []) as any[];
  if (!f.sport) return asks.length > 0 && kindOf(s) === "asks" && asks.every((q) => q.closes === "finale" && !q.early) ? "Till the finale" : f.strict ? "Before it airs" : "Before you watch";
  const full = f.starts ?? "the start";
  const start = bare(full);
  if (s.closes === "game") return start.includes(" ") ? `Each ${start}` : `Each one’s ${start}`;
  return s.closes === "daily" ? "Day’s first game" : s.closes === "weekly" ? "Week’s first game" : `By ${full.split(" ").length < 3 ? full : start}`;
}
function seasonCell(s: Spec, se: BoardSeason, f: BoardFacts): Cell {
  const r = s.rank ?? {};
  const [from, to] = [startOf(s), endOf(s)];
  const stage = (v: unknown) => (has(v) && typeof v.phase === "string" ? (f.phases?.[v.phase] ?? "the next stage") : null);
  const [starts, ends] = [stage(s.span?.from), stage(s.span?.to)];
  const top: number = r.playoffs?.teams ?? 0;
  // "To the merge", "To final four"; one said in more words than that would run past three.
  const till = (name: string) => (name.split(" ").length < 3 ? `To ${name}` : bare(name).split(" ").length < 3 ? `To ${bare(name)}` : "Ends partway");
  const name = f.won
    ? f.won.says
    : from === null
      ? (starts && bare(starts).split(" ").length === 1 ? `Starts at ${bare(starts)}` : "Starts later")
      : once(s)
        ? f.sport ? `One ${se.part}` : to === se.next ? `This ${se.part}` : `${cap(se.part)} ${to}`
        : r.race
          ? `Till someone hits ${r.race.to}`
          : top
            ? `Top ${top} play off`
            : ends
              ? till(ends)
              : to !== null && to < se.total
                ? `To ${se.part} ${to}`
                : se.end
                  ? `To the ${se.end}`
                  : "All season";
  const last = to ?? se.total;
  const times = (Array.isArray(s.score?.times) ? (s.score.times as any[]) : []).flatMap((t) => {
    const at = t.finale ? last : (t.episode ?? t.from ?? null);
    const upTo = typeof t.from === "number" && !t.episode ? Math.min(last, t.to ?? last) : 0;
    return typeof at === "number" ? [{ at, ...(upTo > at ? { to: upTo } : {}), says: `×${t.times === 0.5 ? "½" : t.times}` }] : [];
  });
  return {
    id: "season",
    w: 12,
    name,
    whole: true,
    draw: { as: "season", from: from ?? se.total + 1, to, times, turns: Array.isArray(s.stages) ? (f.turns ?? null) : null, finals: top ? Math.ceil(Math.log2(top)) : 0, meet: f.won ? 0 : top, open: !!r.race && !f.won, won: f.won?.ids ?? [] },
  };
}

// ---------- the rest ----------

const WAYS = { snake: "Draft in turns", blind: "Secret draft", draw: "From a hat", auction: "Draft by bids" } as const;
/** Three people for $100: what you paid is what they cost while they're yours (game-spec paidOf). */
export const holdsPaid = (s: Spec): boolean => s.get?.budget?.holds === "paid";
/** What happens when somebody of yours is out; null where nothing could (one night, a sport's game with no waivers). */
function outCell(s: Spec, se: BoardSeason, f: BoardFacts): Cell | null {
  if (once(s)) return null;
  const w = has(s.extras?.waivers) ? s.extras.waivers : null;
  const swaps: number = w && w.windows?.schedule !== "manual" ? (w.windows?.swaps ?? 0) : 0;
  const cell = (name: string, to: Extract<Draw, { as: "out" }>["to"]): Cell => ({ id: "out", w: 4, name, draw: { as: "out", to } });
  // What you paid holds: whoever goes home's always replaced, and what's yours to choose is how many can be changed besides.
  if (holdsPaid(s)) {
    const n = w ? swaps : 1;
    return n ? cell(n >= (s.get.each ?? 3) ? "Change anybody" : `Change ${n} each ${se.part}`, "swap") : cell("Pick new", "new");
  }
  if (f.sport) return w && (swaps > 0 || w.replace !== "never") ? cell(w.daily ? "Waivers, daily" : f.waivers ? `Waivers, ${f.waivers}` : "Waivers", "swap") : null;
  if (!w) return cell("Out is out", "none");
  if (has(w.from)) {
    const at = typeof w.from.episode === "number" ? "halfway" : bare(f.phases?.[w.from.phase] ?? "");
    return cell(`${at && !at.includes(" ") ? cap(at) : "Later"}: back to ${s.get.each ?? 1}`, "later");
  }
  if (w.replace === "whenShort") return cell("New when short", "short");
  if (w.replace === "windows") return cell("At set times", "new");
  if (w.replace === "always") return cell("Pick new", "new");
  // (Nobody's replaced, and one of yours can still be swapped: after every one, or every third.)
  return swaps > 0 ? cell(`${swaps} ${swaps === 1 ? "swap" : "swaps"} ${w.windows?.schedule === "every" ? `every ${w.windows.every ?? 3}` : `each ${se.part}`}`, "swap") : cell("Out is out", "none");
}
/** A group's word as one of them is said: "One a tribe". */
const groupSays = (f: BoardFacts): string => (f.group ?? "group").toLowerCase().split(" ").pop()!;
const spreadSays = (s: Spec, f: BoardFacts) => (s.get.across.of === "gender" ? "Men and women" : `One a ${groupSays(f)}`);
/** What a group's place on a team holds, in a season's own word: "pair", or its "tribe" where it's never had pairs. */
export const slotSays = (f: BoardFacts): string => (f.pairs === false ? groupSays(f) : "pair");

/** What makes this game itself: straight after how it's won and when it's due. */
const OWN: readonly CellId[] = ["roles", "lives", "buyback", "cap", "bounty", "captain", "twist", "odds", "asks"];

/** What this game's block says, in the order somebody asks it. */
export function cellsOf(s: Spec, se: BoardSeason, f: BoardFacts = {}): Cell[] {
  const kind = kindOf(s);
  const st = s.score ?? {};
  const r = s.rank ?? {};
  const win = winOf(s);
  const top: Cell[] = [hold(s, se, f), { id: "win", w: 6, over: "To win", name: win.name, draw: win.draw }, { id: "due", w: 6, over: "Due", name: dueSays(s, f), draw: { as: "due" } }];
  const small: Cell[] = [];
  const put = (id: CellId, name: string, draw: Draw, w: 4 | 12 = 4) => small.push({ id, w, name, draw, ...(w === 12 ? { whole: true } : {}) });

  if (has(st.roles)) put("roles", `${st.roles.count} ${rolesSay(st.roles)}`, { as: "masks", n: Math.min(3, st.roles.count) });
  if (kind === "pick" && st.lives) put("lives", st.lives === 1 ? "One life" : "Lives", { as: "hearts", n: st.lives });
  else if (r.by === "coop") put("lives", "Lives, shared", { as: "hearts", n: st.lives ?? 3 });
  else if (st.lives) put("lives", st.lives === 1 ? "One life" : "Lives", { as: "hearts", n: st.lives });
  if (st.buyback) put("buyback", "Way back in", { as: "back" });
  if (kind === "draft" && has(s.get.budget)) put("cap", s.get.budget.trade ? "Prices move" : s.get.order === "auction" ? "To bid with" : "To spend", s.get.budget.trade ? { as: "prices" } : { as: "money", n: s.get.budget.total ?? 100 });
  if (has(st.bounty)) put("bounty", "Get theirs out", { as: "bounty", points: st.bounty.points });
  if (has(st.captain)) put("captain", "Captain", { as: "captain", times: st.captain.times });
  if (has(st.twist)) put("twist", `Twist each ${se.part}`, { as: "twist" });
  const right = allRight(s);
  if (right) put("odds", right.n > 2 ? "All right" : "Both right", { as: "right", ...right });
  // Asked beside a team or a pick: who wins, who goes home.
  if ((kind === "draft" || kind === "pick") && asksOf(s).length) small.push(asksCell(s, se, null));

  if (!isBallot(s)) small.push(seasonCell(s, se, f));
  if (st.by === "stats" && Array.isArray(st.categories)) small.push({ id: "points", w: 12, name: "", whole: true, draw: { as: "stats", stats: f.stats ?? (st.categories as string[]) } });
  else if ((st.by === "moments" || st.by === "stats") && f.points) small.push({ id: "points", w: 12, name: "", whole: true, draw: { as: "points", points: f.points } });
  else if (st.by === "place") small.push({ id: "points", w: 12, name: st.reverse ? "Early exits pay" : "1 point a place", whole: true, draw: { as: "place" } });

  if (kind === "draft") {
    put("own", s.get.own === "shared" ? "Anyone’s" : "Yours alone", { as: "own", shared: s.get.own === "shared" });
    const out = outCell(s, se, f);
    if (out) small.push(out);
    const way = (s.get.order ?? "snake") as keyof typeof WAYS;
    // (There's no draft where you pay for who you want: you pick them.)
    if (!holdsPaid(s)) put("way", WAYS[way] ?? WAYS.snake, { as: "way", way: way in WAYS ? way : "snake" });
    if (has(s.get.across)) put("spread", spreadSays(s, f), { as: "spread" });
    if (has(s.get.groups)) put("slots", s.get.groups.slots > 1 ? `Plus ${s.get.groups.slots} ${slotSays(f)}s` : `Plus a ${slotSays(f)}`, { as: "pair", n: s.get.groups.slots ?? 1, of: f.pairs === false ? 3 : 2 });
    if (has(s.get.keep)) put("keepers", `Keep ${s.get.keep.each}`, { as: "keep", n: s.get.keep.each });
  }
  if (kind === "pick" && !once(s)) {
    const again = s.get.repeat ?? "any";
    put("repeat", again === "never" ? "Never twice" : again === "cycle" ? "New each time" : "Repeats are fine", { as: "again", same: again === "any" });
  }
  if (((s.ask ?? []) as any[]).some((q) => q.book)) put("book", "Book spoilers", { as: "book" });
  if (has(r.handicap)) put("handicap", "Head start", { as: "start", points: r.handicap.points });
  return [...top, ...small.filter((c) => OWN.includes(c.id)), ...small.filter((c) => !OWN.includes(c.id))];
}

/** "secret traitors", in the show's own word for one. */
function rolesSay(roles: any): string {
  const one = String(roles.name ?? "Traitor").trim().toLowerCase() || "traitor";
  const many = roles.count === 1 ? one : one.replace(/([^aeiou])y$/, "$1ie").replace(/s?$/, "s");
  return one.includes(" ") ? many : `secret ${many}`;
}
/** Several right together pay more: a ticket's most, or a parlay's. */
function allRight(s: Spec): { n: number; times: number | null } | null {
  const ticket = ((s.ask ?? []) as any[]).find((q) => q.answer === "ticket");
  const n: number = ticket ? Math.min(4, ticket.legs?.max ?? ticket.settle?.of?.length ?? 2) : 0;
  if (ticket) return { n, times: ticket.odds === "likely" ? null : Array.isArray(ticket.pays) && ticket.pays.length ? ticket.pays[ticket.pays.length - 1] : 2 ** n };
  const p = Array.isArray(s.score?.parlays) ? s.score.parlays[0] : null;
  return p ? { n: Math.min(4, p.of?.length ?? 2), times: p.times } : null;
}

/** Every word a part says that's the app's own (a question's and a stage's are the game's): for whoever reads it out, and the check. */
export function saidOf(c: Cell): string[] {
  const d = c.draw;
  const out = [c.over ?? "", c.name];
  if (d.as === "team") out.push(`${d.play} ${d.lead}`, d.beside ? `${d.beside.n} ${d.beside.says}` : "");
  if (d.as === "places") out.push(`${d.start} ${d.lead}`, ...d.beside.map((b) => `${b.n} ${b.says}`));
  if (d.as === "picks") out.push(`${d.n} ${d.lead}`, d.ask ?? "");
  if (d.as === "asks") out.push(d.lead ? `${d.n === null ? "" : `${d.n} `}${d.lead}` : "", ...(d.bank ? [`${d.bank.start} chips`, d.bank.bonus ? `+${d.bank.bonus} each ${d.bank.each}` : ""] : []));
  if (d.as === "games") out.push(d.lead);
  if (d.as === "lines") out.push(`3 ${d.lead}`);
  if (d.as === "squares") out.push(`${d.n} ${d.lead}`);
  if (d.as === "points") out.push(...mostOf(d.points).map((x) => x.says));
  return out.filter(Boolean);
}

/** Rows that fill: the small ones three across, two where two are left, one alone the whole way. */
export function packed(cells: Cell[]): Cell[] {
  const out: Cell[] = [];
  let run: Cell[] = [];
  const flush = () => {
    const n = run.length;
    run.forEach((c, i) => {
      // Four are two and two; one over is never left alone.
      const w = n === 1 ? 12 : n === 2 || n === 4 ? 6 : n % 3 === 0 ? 4 : n % 3 === 2 ? (i >= n - 2 ? 6 : 4) : i >= n - 4 ? 6 : 4;
      out.push({ ...c, w });
    });
    run = [];
  };
  for (const c of cells) {
    if (c.w === 4) run.push(c);
    else {
      flush();
      out.push(c);
    }
  }
  flush();
  return out;
}
