import { statPoints, statTable } from "@/lib/sports/points-glance";
import { sportOf } from "@/lib/sports";
import { inOrder } from "./board-points";
import { endUsual, type BoardFace, type BoardFacts, type BoardPictures, type BoardPoints, type BoardSeason, type BoardSeat, type BoardWorth, type Spec } from "./game-board";
import type { BoardRun, BoardState, Edge, Open } from "./game-taps";
import type { BotLevel } from "./computer-players";
import { pts } from "./scoring-words";
import { LEAST, MOST, POINTS_NAMES, setWorth, STEP, type SavedPoints, type SetKey } from "./scoring-worth";

// The block for a game nobody's made yet (docs/design-round/game-board-shape.md): the one its settings page is afterwards, drawn before there's a league to read. The server says what a
// season and a couch are (`StartBoard`, server/start-board.ts, with Start a game's own read); the game itself is on the phone (`Making`), and whatever's said of it that a running game's
// page is told by the server is worked out here from its spec, as it's tapped: what scores and what it's worth, who's in the pictures, what can change. Starting it sends the spec, and the
// server makes that game and nothing the phone says of it (server/start-spec.ts).
//
// Pure, but for the sports' own tables (lib/sports), which Start a game has already. tests/start-board.test.js.

type Pace = BoardRun["pace"];
/** One thing that scores on this show, as the block says it, and what the show gives it: one number, or one for each way a team can be had. */
export interface StartWorth {
  id: string;
  says: string;
  show: number | { exclusive: number; shared: number };
  of?: string;
  last?: true;
}
/** What a season and a couch give the block before there's a game on them. */
export interface StartBoard {
  season: BoardSeason;
  /** Its words, its stages, its sport. Nothing in it is any one game's. */
  facts: BoardFacts;
  /** You, who'll run it, then whoever would be asked in. */
  people: BoardSeat[];
  /** Whoever's still in, as far as they've watched, and somebody who isn't: a picture drawn with them says nothing of them. */
  cast: BoardFace[];
  gone: BoardFace | null;
  match?: BoardPictures["match"];
  /** Where a game can start from here, and end. */
  starts: Edge[];
  ends: Edge[];
  /** How it can run: the ways there are, and the one a game opens on, where a team can be anybody's, where nobody shares, and for somebody playing alone (start-game.ts StartOptions). */
  runs: { choices: Pace[]; recommended: Pace; exclusive: Pace; alone: Pace | null };
  /** What scores on it, the most telling first; none for a sport, whose points are its own. */
  worth: StartWorth[];
  /** Points somebody saved with a name for this show. */
  saved: SavedPoints[];
  /** What else could score on it, in their own words: ideas, for a couch that can add its own; null where nobody can (a sport's, somebody with no couch). */
  hints: string[] | null;
  /** How a game like it comes where that isn't the catalogue's own default (game-levers.ts advancedOf). */
  usual: Record<string, unknown>;
  /** When the one it starts with airs. */
  airsAt: string | null;
}
/** Something of their own that scores for whoever has the person it happens to ("Somebody cries"): once an episode, or every time (server/own-moments.ts, which adds it to their copy of the show's
 *  rules, and has our AI look for it after each one). */
export interface OwnMoment {
  label: string;
  counted: "yesNo" | "eachTime";
  points: number;
}
/** A game being made: what it is, how it's run, and who plays beside you. */
export interface Making extends BoardState {
  bots: { n: number; level: BotLevel } | null;
  /** The points it's on, where that's a name somebody saved; else it's read off its numbers. */
  saved: string | null;
  /** What they've added to what scores. */
  own: OwnMoment[];
  /** Its season goes on into its playoffs, so one with no end of its own runs through them. */
  playoffs: boolean;
  /** When its moves are due has been picked: till then it's however a game like it runs, and goes with what's changed in it. */
  paced: boolean;
}

/** Whether it can wait for each of them: not one in stages, nor one that starts when a stage does. */
const waits = (s: Spec) => !Array.isArray(s.stages) && typeof s.span?.from !== "object";
/** How a game like it runs, till somebody says. */
export function paceOf(on: Pick<StartBoard, "runs" | "people">, s: Spec): Pace {
  const { recommended, exclusive, alone } = on.runs;
  const pace = alone && on.people.length < 2 ? alone : s.get?.by === "draft" && s.get.own !== "shared" ? exclusive : recommended;
  return pace === "own" && !waits(s) ? "live" : pace;
}
/** A game as it's opened, from the spec of the kind that was picked, on the length it's to run. */
export function making(given: Spec, on: Pick<StartBoard, "runs" | "people" | "season" | "facts">, bots: Making["bots"] = null): Making {
  // (A sport's that's to run all season ends where one like it does, and says so: to the end of the playoffs only once somebody asks for that.)
  const to = given.span?.to === null && typeof given.span.from === "number" ? endUsual(on.season, given) : null;
  const spec = to !== null && to >= given.span.from ? { ...given, span: { ...given.span, to } } : given;
  return { playoffs: !!on.facts.runs, spec, run: { pace: paceOf(on, spec), lock: null, hidden: spec.count?.start ? !!spec.extras?.hideStarters : null }, offered: [], bots, saved: null, own: [], paced: false };
}
/** It with a change made on it: how it runs goes with it till that's been picked, and there's only something to hide while there are lineups. */
export function changed(on: Pick<StartBoard, "runs" | "people">, was: Making, next: BoardState): Making {
  const paced = was.paced || next.run.pace !== was.run.pace;
  const hidden = next.spec.count?.start ? (next.run.hidden ?? false) : null;
  const pace = !paced ? paceOf(on, next.spec) : next.run.pace === "own" && !waits(next.spec) ? "live" : next.run.pace;
  return { ...was, ...next, run: { ...next.run, pace, hidden }, paced };
}
/** What Start it sends of it (server/start-spec.ts): the spec with how its lineups are kept in it, when moves are due, and the name its points go by. */
export function startWith(g: Making): { spec: Spec; pace: BoardRun["pace"]; points?: { set: string }; own?: OwnMoment[]; bots?: number; level?: BotLevel; timing?: "final" } {
  const spec = g.run.hidden === null ? g.spec : { ...g.spec, extras: { ...g.spec.extras, hideStarters: g.run.hidden } };
  return { spec, pace: g.run.pace, ...(g.saved ? { points: { set: g.saved } } : {}), ...(g.own.length && ownFits(spec) ? { own: g.own } : {}), ...(g.bots ? { bots: g.bots.n, level: g.bots.level } : {}), ...(g.playoffs && spec.span?.to === null ? { timing: "final" as const } : {}) };
}

/** What of it can change: everything the catalogue has, where it starts and ends held to what this season has left. */
export const openOf = (on: Pick<StartBoard, "starts" | "ends" | "runs">, s: Spec): Open => ({
  "*": true,
  byhand: false,
  // Which of its questions it asks is said with the questions themselves (a tap opens each), not as a list of switches.
  asked: false,
  pace: { only: on.runs.choices.filter((p) => p !== "own" || waits(s)) },
  "span.from": on.starts.length > 1 && !Array.isArray(s.stages) ? { only: on.starts } : false,
  "span.to": on.ends.length > 1 && !Array.isArray(s.stages) ? { only: endsFrom(on.ends, s) } : false,
});
/** Never before it starts. */
const endsFrom = (ends: Edge[], s: Spec): Edge[] => {
  const from = s.span?.from;
  return ends.filter((e) => typeof e !== "number" || typeof from !== "number" || e >= from);
};

// ---------- what's worth points ----------

const isSet = (v: unknown): v is Record<string, number> => !!v && typeof v === "object" && !Array.isArray(v);
/** What the show gives one thing in this game. */
const theirs = (x: StartWorth, s: Spec) => (typeof x.show === "number" ? x.show : x.show[s.get?.own === "shared" ? "shared" : "exclusive"]);
/** Which moments count, where only some do. */
const only = (s: Spec): string[] | null => (Array.isArray(s.score?.only) ? s.score.only : s.score?.only === "card" ? (s.card?.of ?? []) : null);

/** A show's points in this game, for the block: the show's own, or the game's where it has some. Null: it isn't scored by what happens. */
export function pointsOf(worth: StartWorth[], s: Spec, saved: SavedPoints[] = [], on: string | null = null): BoardPoints | null {
  if (s.score?.by !== "moments") return null;
  const some = only(s);
  const own = isSet(s.score.points) ? s.score.points : {};
  // (A game where each thing's worth one has no numbers of its own, so no set of them.)
  const one = s.score.hits !== undefined;
  const things = worth
    .filter((x) => !some || some.includes(x.id))
    .flatMap((x): BoardWorth[] => {
      const show = theirs(x, s);
      const v = one ? 1 : (own[x.id] ?? show);
      return v || show ? [{ id: x.id, v, n: pts(v), says: x.says, show, ...(x.of ? { of: x.of } : {}), ...(x.last ? { last: true as const } : {}) }] : [];
    });
  // (One where only some count goes on having its points when none of those is worth anything: they're where another's ticked.)
  if (!things.some((x) => x.v)) return some && !one ? { things: [], all: 0, set: "own", name: POINTS_NAMES.own } : null;
  const all = things.filter((x) => x.v).length;
  if (one) return { things: inOrder(things), all, name: null };
  const kept = saved.find((x) => `saved:${x.id}` === on);
  if (kept) return { things: inOrder(things), all, set: on as SetKey, name: kept.name };
  const set = things.every((x) => x.v === x.show) ? ("show" as const) : things.every((x) => x.v === setWorth("nominus", x.id, x.show!)) ? ("nominus" as const) : ("own" as const);
  return { things: inOrder(things), all, set, name: POINTS_NAMES[set] };
}
/** Its points put on a set: the show's own again, none that cost, or a saved one's numbers. The rest of its scoring (a captain, what counts double) stays. */
export function onSet(g: Making, worth: StartWorth[], saved: SavedPoints[], key: string): Making {
  const kept = saved.find((x) => `saved:${x.id}` === key) ?? null;
  if (!kept && key !== "show" && key !== "nominus") return g;
  const at = kept ?? (key as "show" | "nominus");
  const points = Object.fromEntries(worth.flatMap((x) => { const show = theirs(x, g.spec); const v = setWorth(at, x.id, show); return v === show ? [] : [[x.id, v]]; }));
  return { ...g, saved: kept ? key : null, spec: { ...g.spec, score: { ...g.spec.score, points: Object.keys(points).length ? points : null } } };
}

/** Whether something of their own could score in it: a game scored by what people do, whichever of it counts. */
export const ownFits = (s: Spec): boolean => s.score?.by === "moments" && !Array.isArray(s.stages) && s.score.hits === undefined && s.score.only !== "card";
/** One thing that scores or could, with its number to change. */
export interface PointLine {
  id: string;
  says: string;
  v: number;
  /** It written: "+3½", "1 per 25". */
  n: string;
  /** What it's under in a long list: "Rushing". */
  of?: string;
  /** Whether it counts, in a game where only some do. */
  counts?: boolean;
}
/** Everything there is to pay for in a show's game, each with its number, the most telling first (a sport's are its box score's: lib/sports/stat-lines.ts). */
export function linesOf(on: Pick<StartBoard, "worth">, s: Spec): PointLine[] {
  if (s.score?.by !== "moments") return [];
  const own = isSet(s.score.points) ? s.score.points : {};
  const card = s.score.only === "card" ? new Set<string>(s.card?.of ?? []) : null;
  const things = on.worth.filter((x) => !card || card.has(x.id)).map((x): BoardWorth => {
    const show = theirs(x, s);
    const v = s.score.hits !== undefined ? 1 : (own[x.id] ?? show);
    return { id: x.id, v, n: pts(v), says: x.says, show, ...(x.of ? { of: x.of } : {}) };
  });
  const some = Array.isArray(s.score.only) ? new Set<string>(s.score.only) : null;
  return inOrder(things).map(({ id, says, v, n }) => ({ id, says, v, n, ...(some ? { counts: some.has(id) } : {}) })).sort((a, b) => Number(b.counts ?? true) - Number(a.counts ?? true));
}
/** One tap up or down on one of them; null where it goes no further. */
export function nextOf(line: Pick<PointLine, "v">, dir: 1 | -1): number | null {
  const to = line.v + dir * STEP;
  return to < LEAST || to > MOST ? null : to;
}

/** What the block's told of this game: the season's own facts, and what its spec says of it. */
export function factsOf(on: Pick<StartBoard, "people" | "cast" | "season" | "facts" | "worth" | "saved">, g: Making): BoardFacts {
  const s = g.spec;
  const sport = on.facts.sport ?? null;
  // (Nobody shares in a hat: whoever's over, once they've gone round, is nobody's.)
  const hat = s.get?.by === "draft" && s.get.order === "draw" && s.get.own !== "shared" ? Math.max(0, on.cast.length - Number(s.get.each ?? 1) * Math.max(2, seatsOf(on, g).length)) : null;
  if (!sport) return { ...on.facts, hat, strict: g.run.pace === "strict", points: pointsOf(on.worth, s, on.saved, g.saved) };
  const short = (k: string) => sportOf(sport)?.stats.find((x) => x.key === k)?.short ?? k;
  // (One won by its players' stats ends a week sooner, where its league's own final does: that's its regular season.)
  const runs = on.facts.runs ? { ...on.facts.runs, regular: endUsual(on.season, s) ?? on.facts.runs.regular } : on.facts.runs;
  return { ...on.facts, runs, points: statPoints(sport, s.score), table: statTable(sport, s.score), stats: Array.isArray(s.score?.categories) ? (s.score.categories as string[]).map(short) : null };
}

// ---------- who's in the pictures ----------

const BOT = (i: number, level: BotLevel): BoardSeat => ({ id: `bot-${i + 1}`, userId: null, name: i ? `Bot ${i + 1}` : "Bot", bot: true, level });
/** Everybody in it once it's started: you, whoever's asked in, and the bots beside you. */
export const seatsOf = (on: Pick<StartBoard, "people">, g: Pick<Making, "bots">): BoardSeat[] => [...on.people, ...Array.from({ length: g.bots?.n ?? 0 }, (_, i) => BOT(i, g.bots!.level))];

/** Who it's drawn with: anybody still in stands for a team nobody has yet. Nobody's struck out who hasn't been seen to go, and no friend is on a side, drafting first or knocked out. */
export function picturesOf(on: Pick<StartBoard, "people" | "cast" | "gone" | "match">, g: Making): BoardPictures {
  const s = g.spec;
  const each = s.get?.by === "draft" ? Number(s.get.each ?? 1) : 0;
  // (Past the last there is, a blank: the same face twice on one team would be a mistake.)
  const team = Array.from({ length: Math.min(each, 30) }, (_, i) => on.cast[i] ?? null);
  const rest = on.cast.slice(Math.min(each, Math.max(0, on.cast.length - 6)));
  return {
    people: seatsOf(on, g),
    team,
    captain: team[0] ?? null,
    others: rest.length ? rest : on.cast,
    gone: on.gone,
    ...(on.match ? { match: on.match } : {}),
    ...(s.score?.by === "place" ? { places: placesOf(Math.max(1, on.cast.length), !!s.score.reverse) } : {}),
  };
}
/** What a place is worth before anybody's got anywhere: the winner's, the middle's, the first to go's (board-pictures.ts says the same of a game with no teams yet). */
const placesOf = (most: number, reverse: boolean) => [most, Math.ceil(most / 2), 1].map((points, i) => ({ face: null, points, far: reverse ? [0.04, 0.5, 1][i] : points / most }));
