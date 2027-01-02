import { called, calledOf } from "./cast-name.js";
import type { MainBlock } from "./game-page/grammar";
import type { GamePage } from "./game-page/compile";
import type { RowPick } from "./game-plays";
import type { GameView, TableRow } from "./game-view";
import { pickAsk, pickSet } from "./move-words";
import { matchOf } from "./match-words";
import { nextUp } from "./next-up";
import { cutFact, cutLineAt, cutRule, cutSide } from "./cut-stand";
import { runWords } from "./playoff-runs";
import { levelWords } from "./level-split";
import { recordSaid } from "./h2h/match";

// Every game's glance, generated (docs/design-round/game-glance.md, round 2; game-compare.md, round 3; the league page,
// game-page-league.md). Every game the engine makes resolves to a main block (game-page/grammar.ts mainOf); GLANCE says, per main
// block, how its glance answers the same five questions (where am I, against whom, what just happened, what's on now, do it) and how
// everyone's choices compare, and the spec's places add marks (a cut line, a finish, a playoff line, lives). glanceOf() turns a game's
// production GameView (the games read, already cut at the viewer's own mark) into one model every surface draws at its own density:
// the game page's header, tabs and ladder now; Tonight's board and the Games tab's card next (slice 2). A `Record` over every main
// block, so a new kind of game doesn't compile until it has a glance; tests/glance.test.js runs glance-world.js's games through it.
// Grown from NIGHT_ROWS (night-rows.ts), which keeps Tonight's row until slice 2 draws it from here. Pure: no React, no fetching.
// The prototype: .impeccable/mocks/glance/glance.js and compare.js.

/** How the field is drawn: everyone on the game's scale; this episode's two, then the records; the couch's shared lives; a pip a win. */
export type Measure = "rail" | "pair" | "hearts" | "tally";
/** What places people. */
export type Value = "total" | "streak" | "weeks" | "record" | "worth" | "lines" | "calls";
/** The nearest goal, in words. `line` (a cut) and `alive` (a pool's lives) come from the spec's places, never a block. */
export type Goal = "catch" | "streak" | "target" | "opponent" | "lives" | "line" | "alive";
/** What the last episode did to you. */
export type Last = "points" | "night" | "result" | "lives" | "week" | "lines";
/** A move the next episode asks of you; each has its editor, a sheet over wherever you are. */
export type MoveKind = "lineup" | "waivers" | "pick" | "trade" | "answers" | "tick" | "squares" | "stage";
/** How everyone's choices an episode are shown side by side: everyone's plays and points; who picked whom; who said what; who kept
 *  the couch's life; you and this episode's opponent, slot by slot. */
export type Compare = "box" | "picked" | "said" | "called" | "pair";

export interface GlanceDesign {
  measure: Measure;
  value: Value;
  goal: Goal;
  last: Last;
  moves: MoveKind[];
  compare: Compare;
}

export const GLANCE: Record<MainBlock, GlanceDesign> = {
  team: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["lineup", "waivers"], compare: "box" },
  picks: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["pick"], compare: "box" },
  objectives: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["pick"], compare: "box" },
  ladder: { measure: "rail", value: "streak", goal: "streak", last: "night", moves: ["pick"], compare: "picked" },
  week: { measure: "tally", value: "weeks", goal: "catch", last: "week", moves: ["pick"], compare: "box" },
  race: { measure: "rail", value: "total", goal: "target", last: "points", moves: ["lineup"], compare: "box" },
  matchup: { measure: "pair", value: "record", goal: "opponent", last: "result", moves: ["lineup"], compare: "pair" },
  categories: { measure: "pair", value: "record", goal: "opponent", last: "result", moves: ["lineup"], compare: "pair" },
  worth: { measure: "rail", value: "worth", goal: "catch", last: "points", moves: ["lineup", "trade"], compare: "box" },
  together: { measure: "hearts", value: "total", goal: "lives", last: "lives", moves: ["answers"], compare: "called" },
  card: { measure: "rail", value: "lines", goal: "catch", last: "lines", moves: ["tick"], compare: "box" },
  ballot: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["answers"], compare: "said" },
  slate: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["answers"], compare: "said" },
  board: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["squares"], compare: "box" },
  stages: { measure: "rail", value: "total", goal: "catch", last: "points", moves: ["stage"], compare: "box" },
};

/** Every move's editor: where making it opens (a sheet over wherever you are, the move in place on its tab, or a page of its own).
 *  A `Record`, so a new move doesn't compile without one. */
export const EDITOR_OF: Record<MoveKind, string> = {
  lineup: "the lineup sheet (Your moves)",
  waivers: "the pick someone new sheet (replace/pick-someone.tsx); a sport's, the Waivers page",
  pick: "the pick, in place on My pick (Pick · Stats)",
  trade: "the same sheet, to swap one of yours; a sport's, the Waivers page (the market)",
  answers: "the questions, in place on My answers",
  tick: "the bingo card",
  squares: "the squares sheet",
  stage: "the stage's own page",
};

/** A main block's design; an unknown one (a page from before a block existed) reads as a game of questions. */
export const glanceDesignOf = (main: string | null | undefined): GlanceDesign => GLANCE[(main ?? "ballot") as MainBlock] ?? GLANCE.ballot;

// ---------- words ----------

/** A number as the page says it (Lane B round 3's pass on every frame): a true minus, and quarter points exact (a halved episode's
 *  cells add up to its total), anything finer to one place; thousands grouped ("1,113.8", as the race says "1,114"). */
export const num = (n: number) =>
  (Number.isInteger(n) || Number.isInteger(n * 4) ? n : Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 2 }).replace(/^-/, "−");
/** "+2", "−1.5", "0" (a true minus). */
export const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
export const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${Math.abs(n) === 1 ? one : many}`;
/** Anyone's short name: a cast member's by what they go by (cast-name.js), else the first name. */
export const firstName = (n: string | null | undefined) => called(n);
/** A record in figures alone, "4–3–1" (ties only when there are any): only where a column has no room for the words. */
export const rec = (r: TableRow["record"]) => (r ? `${r.wins}–${r.losses}${r.ties ? `–${r.ties}` : ""}` : "0–0");
/** A record as it's said everywhere (docs/design-round/h2h-spec.md): "Won 3 · Lost 1 · Tied 6", the word before every number and a tie only where
 *  there's been one. */
export const recordWords = (r: { wins: number; losses: number; ties: number } | null | undefined) => recordSaid({ won: r?.wins ?? 0, lost: r?.losses ?? 0, tied: r?.ties ?? 0 });

/** The game's kind in two words, from its compiled page (how you play · how you win): never the base game's name. */
export function kindOf(page: Pick<GamePage, "main" | "rank" | "get" | "facts">): string {
  const f = page.facts;
  const get =
    page.get === "card" ? "bingo" : page.get === "none" ? "questions" : page.get === "pick" ? (page.main === "ladder" ? "pool" : "picks") : f.start ? "lineup" : f.auction ? "auction" : f.best && f.best !== f.each ? "best ball" : "draft";
  const r = page.rank;
  const win = f.cut
    ? f.cut.every
      ? `a cut every ${f.cut.every} ${f.cut.every === 1 ? "episode" : "episodes"}`
      : "a cut"
    : f.raceTo
      ? `first to ${num(f.raceTo)}`
      : r === "matchups"
        ? "head to head"
        : r === "worth"
          ? "stock market"
          : r === "coop"
            ? `co-op${f.lives ? ` · ${f.lives} lives` : ""}`
            : r === "weeks"
              ? "most episodes won"
              : r === "standing" && f.lives
                ? `${f.lives} lives`
                : r === "streak"
                  ? "longest streak"
                  : f.scoreBy === "place"
                    ? "how far yours go"
                    : page.get === "card"
                      ? "lines"
                      : "points";
  return `${get.charAt(0).toUpperCase()}${get.slice(1)} · ${win}`;
}

const WORD_NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const NUMBER_WORDS = ["", "one", "two", "three", "four", "five", "six"];

/** A season call's short name (lane 5, C1: "Winner, final three and boot order"): the winner, the final N, the boot order, else the ask. */
function callName(q: GamePage["questions"][number]): string {
  if (q.control === "order") return "boot order";
  if (q.pick > 1) return `final ${NUMBER_WORDS[q.pick] ?? q.pick}`;
  if (/\bwin/i.test(q.ask)) return "winner";
  return q.ask.replace(/\?$/, "");
}

/**
 * A game's line under its name, its ask (lane 5, C1; l5-intent.md B1: "Questions · points" said nothing): a game of questions says
 * what it asks of you ("4 questions an episode", "2 calls an episode", "Winner, final three and boot order, called once", "Rank who
 * goes home, surest first"), a card game and a bank theirs; every other game keeps its kind in two words (kindOf).
 */
export function askLine(page: Pick<GamePage, "main" | "rank" | "get" | "facts" | "questions">): string {
  const f = page.facts;
  if (page.get === "card") return "A bingo card an episode";
  if (page.get !== "none") return kindOf(page);
  if (f.bank != null) return f.bankBonus ? `Bet from your bank · ${num(f.bankBonus)} free chips an episode` : "Bet from your bank";
  const qs = page.questions ?? [];
  if (!qs.length) return kindOf(page);
  if (qs.some((q) => q.control === "ballot")) return f.films ? "A point for every award yours win" : "Pick who wins each award";
  const calls = qs.find((q) => q.control === "calls");
  if (calls) {
    const n = WORD_NUMBERS[(/^(\w+) calls/i.exec(calls.ask)?.[1] ?? "").toLowerCase()] ?? 2;
    return `${n} ${n === 1 ? "call" : "calls"} an episode`;
  }
  if (qs.every((q) => q.section === "once")) {
    const names = qs.map(callName);
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
    return `${list.charAt(0).toUpperCase()}${list.slice(1)}, called once`;
  }
  const each = qs.filter((q) => q.section !== "once");
  if (each.length === 1 && (each[0].control === "confidence" || each[0].riders.some((r) => r.kind === "rank"))) return "Rank who goes home, surest first";
  if (each.length === 1 && each[0].control === "trivia") return "Trivia on each episode";
  // (An episode's questions are one question of its spec, and five to whoever answers them: docs/PLAN-story-games.md.)
  return `${plural(each.reduce((n, q) => n + (q.control === "see" ? 5 : 1), 0), "question")} an episode`;
}

/** Lane 5, C13: your call for the season's winner in a game of season calls (GameView.calls), as far as you've seen: who, and whether
 *  they've gone home. Null in any other game, or with no call. */
export function seasonWinnerOf(g: Pick<GameView, "page" | "cast"> & { calls?: Record<string, unknown> | null }): { id: string; name: string; goesBy?: string; out: boolean } | null {
  const c = g.calls;
  if (!c) return null;
  const q = (g.page.questions ?? []).find((x) => x.control === "person" && x.pick <= 1 && /\bwin/i.test(x.ask));
  const id = q ? c[q.id] : null;
  const f = typeof id === "string" ? g.cast.find((x) => x.id === id) : null;
  return f ? { id: f.id, name: f.name, ...(f.goesBy ? { goesBy: f.goesBy } : {}), out: f.left && !f.won } : null;
}

// ---------- the model ----------

export interface GPerson {
  playerId: string;
  userId: string | null;
  name: string;
  first: string;
  you: boolean;
  bot: boolean;
  place: number;
  tied: boolean;
  /** In the game's own measure (points, a streak, episodes won, wins with ties half). */
  value: number;
  total: number;
  /** What the last episode added (a streak's now for a pool). */
  week: number | null;
  record: TableRow["record"];
  out: boolean;
  /** A pool's lives left; null without lives. */
  lives: number | null;
  /** Their place before the last episode; null before a second. */
  was: number | null;
  picks: RowPick[];
  team: string[];
  row: TableRow;
}

export type LineKind = "cut" | "finish" | "playoffs";
export interface GLine {
  kind: LineKind;
  label: string;
  /** cut: the ids still in that go at it, and `after` when they're the bottom of the table (else each wears its own mark: the cut goes by
   *  the points since the last one, the table by the season's); playoffs: how many rows (by place) it follows; finish: the target. */
  going?: string[];
  after?: number;
  at?: number;
}

export type Tone = "up" | "down" | "flat";
export interface LastM {
  ep: number;
  words: string;
  tone: Tone;
  /** Places you moved (up is positive). */
  moved: number;
  unit: string;
  best: { name: string; value: string; /** Everyone else on it ("You" for you): a best shared says so. */ also?: string[]; /** Everyone in the game had it. */ all?: boolean } | null;
  vs: string | null;
  score: string | null;
  /** A pool's pick that night (castaway id). */
  pick: string | null;
}

export type NowState = "due" | "set" | "none" | "out" | "join" | "locked";
export type Editor = "lineup" | "pick" | "answers" | "tick";
export interface NowM {
  ep: number;
  state: NowState;
  title: string;
  sub: string;
  editor: Editor | null;
  opponent: string | null;
  /** The move in a word or two ("lineup", "2 picks", "answer"), for the strip's list. */
  short: string;
  /** A lineup that can't fill: how many are still in, of the team. */
  thin: { still: number; of: number } | null;
  /** When it locks (ISO), when that's known; null: it locks when you reveal it, or the time isn't known. */
  locks: string | null;
}

export type TabKey = "mine" | "scores" | "matchup" | "picks" | "answers" | "couch" | "standings" | "castaways" | "prices" | "board";
export interface TabM {
  key: TabKey;
  label: string;
}

export interface GlanceM {
  main: MainBlock;
  design: GlanceDesign;
  kind: string;
  field: GPerson[];
  byPlace: GPerson[];
  you: GPerson | null;
  leader: GPerson | null;
  lines: GLine[];
  /** Nobody has anything to be placed by yet (nothingYet): no view says a place. */
  yet: boolean;
  /** Where you stand in words ("6th", "Best streak · 8 in a row"), and the nearest goal ("2 pts to catch Alex"). */
  standing: string;
  goal: string;
  last: LastM;
  now: NowM;
  through: number;
  watcher: boolean;
  /** The amount in the game's unit ("2 pts", "1 episode won"). */
  amount: (n: number) => string;
  /** The unit under a total ("pts", "in a row", "won", "W–L", "lines", "worth"). */
  unit: string;
}

export interface GlanceCtx {
  /** A couch member who plays none of it: nobody is "you", and the first tab is Join. */
  watcher?: boolean;
  /** The next episode to air (the schedule's), when the game has no move of its own to name one. */
  next?: number | null;
  /** A game of questions' open questions, when its sheet isn't read (the dev world): each one's words, episode and whether answered. */
  asks?: { ask: string; episode: number | null; answered: boolean }[] | null;
}

/** A game's glance, as the GameView's viewer sees it at their own mark. */
/** Outlast's reach for your seat (round e3o; the race's own "could reach": OutlastStandings): your total, plus a point a boot for each of
 *  your people still in as long as they last (the best of them outlasting every boot left), plus the finale call's points while it's
 *  unsettled. Null for any other game, a reversed Outlast, and while a refill at a later stage is still to come. */
export function outlastReachOf(g: GameView, value: number): { most: number; stillIn: number; call: number } | null {
  if (g.page.facts.scoreBy !== "place" || g.page.facts.reverse || g.refill?.pending) return null;
  const team = new Set(g.table.find((r) => r.you)?.team ?? []);
  const stillIn = g.cast.filter((c) => team.has(c.id) && !c.left).length;
  const onShow = g.cast.filter((c) => !c.left).length;
  let more = 0;
  for (let j = 0; j < stillIn; j++) more += Math.max(0, onShow - 1 - j);
  const crowned = g.cast.some((c) => c.won);
  const call = crowned ? 0 : g.page.questions.filter((q) => q.lock === "finale").reduce((n, q) => n + (q.points ?? 0), 0);
  return { most: value + more + call, stillIn, call };
}

/** Who else had the night's best (nobody: nothing), and whether everyone did. */
function levelWith(field: GPerson[], best: GPerson, nameOf: (p: GPerson) => string): { also?: string[]; all?: boolean } {
  const there = field.filter((p) => p.week != null);
  const also = there.filter((p) => p !== best && p.week === best.week);
  return also.length ? { also: also.map(nameOf), ...(also.length === there.length - 1 ? { all: true } : {}) } : {};
}

/** Whether a seat was already out of the game (a cut, its lives, a race lost) before episode `ep`: cut at the end of that very episode, it
 *  still had the night. */
export function goneBefore(g: Pick<GameView, "table"> & Partial<Pick<GameView, "season">>, playerId: string, ep: number): boolean {
  const at = g.table.find((r) => r.playerId === playerId)?.outAt ?? g.season?.cutAt?.[playerId] ?? null;
  return at != null && at < ep;
}

/** A market's night is what a seat's worth did in it, in its money, never points ("no change" beside a team that rose $35); null where the
 *  read carries no worth by episode (someone else's games). */
function worthMove(g: GameView, playerId: string): number | null {
  const w = g.season?.worth;
  const i = w?.episodes.indexOf(g.through) ?? -1;
  if (!w || i < 0) return null;
  return Math.round(((w.seats[playerId]?.[i] ?? 0) - (i ? (w.seats[playerId]?.[i - 1] ?? 0) : (g.prices?.budget ?? 0))) * 100) / 100;
}

/** docs/PLAN-story-games.md: everything it's asked so far is still to be got, so nobody's anywhere in it: said in place of "Tied 1st". */
export const TO_COME = "Answers to come";
export const nothingIn = (g: { toGet?: unknown; table: { total: number }[] }): boolean => !!g.toGet && g.table.every((r) => !r.total);

/** Nobody has anything to be placed by yet: they're all on one place with nothing to their names, so nobody's first ("Tied 1st with everybody" said nothing of a game nobody had picked in). One rule for every view that
 *  says a place. `held`: a game everybody starts with something in (a bank, a market), where level is nothing yet. */
export const nothingYet = (rows: { place: number; value: number; out?: boolean; lives?: number | null; record?: { wins: number; losses: number; ties: number } | null }[], held = false): boolean =>
  rows.length > 1 && rows.every((r) => r.place === rows[0].place && !r.out && r.value === rows[0].value && (held || !r.value) && (r.lives ?? null) === (rows[0].lives ?? null) && !(r.record && r.record.wins + r.record.losses + r.record.ties > 0));
/** What's said there in place of one. `once`: all it asks is asked once, and settled at the end. */
export const YET = { once: "Points at the finale", each: "No points yet" };
export const askedOnce = (page: Partial<Pick<GameView["page"], "questions">>): boolean => !!page.questions?.length && page.questions.every((q) => q.section === "once");

export function glanceOf(g: GameView, ctx: GlanceCtx = {}): GlanceM {
  const watcher = !!ctx.watcher;
  const page = g.page;
  const main = page.main;
  const design: GlanceDesign = { ...glanceDesignOf(main) };
  const facts = page.facts;
  const lives = page.rank === "standing" && facts.lives ? facts.lives : null;
  const cut = g.twists?.cut ?? null;
  if (facts.cut || cut) design.goal = "line";
  if (lives) design.goal = "alive";
  // Lane 5, C17: a game scored by the show's calls (Weekly Calls) counts right calls, never points ("1 right call behind Jordan").
  if (page.get === "none" && page.questions.some((q) => q.control === "calls")) design.value = "calls";
  const unitPair: [string, string] =
    design.value === "streak" ? ["in a row", "in a row"] : design.value === "weeks" ? ["episode won", "episodes won"] : design.value === "lines" ? ["line", "lines"] : design.value === "calls" ? ["right call", "right calls"] : design.value === "record" ? ["win", "wins"] : design.value === "worth" ? ["", ""] : ["point", "points"];
  // A market's worth is in its money (lane 3 part 3, W18: "$74 behind Riley", never a bare "74").
  // A bank's gap is its own number, whole with a comma ("Alex leads by 380", "380 ahead of Riley"), never points (lane 5's end).
  const banked = g.page?.facts.bank != null;
  const amount = (n: number) => (design.value === "worth" ? `$${num(n)}` : design.value === "streak" ? num(n) : banked ? Math.round(n).toLocaleString("en-US") : plural(n, unitPair[0], unitPair[1]));
  // A gap in episodes won is a bare count after the plate's "3 episodes won" ("1 behind Jordan", never "1 episode won behind": lane 2).
  const gapOf = (n: number) => (design.value === "weeks" ? num(n) : amount(n));
  const unit = design.value === "record" ? "W–L" : design.value === "streak" ? "in a row" : design.value === "weeks" ? "won" : design.value === "worth" ? "worth" : design.value === "lines" ? "lines" : design.value === "calls" ? "right" : "pts";
  const outIds = new Set(g.twists?.out ?? []);

  const field: GPerson[] = g.table.map((r) => {
    const lost = r.picks.filter((p) => p.lifeLost).length;
    // The engine's lives where the row carries them (a buyback brings someone back with one: E3, the Survival pool), else worked out.
    const left = lives ? (r.lives !== undefined ? (r.lives ?? 0) : Math.max(0, lives - lost)) : null;
    const gone = r.outAt !== undefined ? r.outAt != null : left === 0;
    // Outlast: what the episode did to the total, somebody new to the team's points with it, as the page and the season's line count it (+11,
    // never +6 on one view and +11 on another).
    const at = facts.scoreBy === "place" ? (g.plays?.rows?.[r.playerId]?.find((s) => s.episode === g.through)?.points ?? r.week) : r.week;
    const value = design.value === "weeks" ? (g.weeksWon?.[r.playerId] ?? 0) : design.value === "record" ? (r.record ? r.record.wins + r.record.ties / 2 : 0) : r.total;
    return {
      playerId: r.playerId,
      userId: r.userId,
      name: r.name,
      first: firstName(r.name),
      you: !watcher && r.you,
      bot: r.bot,
      place: r.place,
      tied: String(r.rank).startsWith("T"),
      value,
      total: r.total,
      // (Out before that episode, nothing they'd have scored in it counts: they can't have the night's best, nor be level with it.)
      week: goneBefore(g, r.playerId, g.through) ? null : design.value === "worth" ? worthMove(g, r.playerId) : at,
      record: r.record,
      out: outIds.has(r.playerId) || gone,
      lives: left,
      was: g.was?.[r.playerId] ?? null,
      picks: r.picks,
      team: r.team,
      row: r,
    };
  });
  const you = field.find((p) => p.you) ?? null;
  const byPlace = [...field].sort((a, b) => a.place - b.place || b.value - a.value);
  const leader = byPlace[0] ?? null;

  const yet = !g.coop && nothingYet(field, banked || design.value === "worth");

  // ---- the lines a spec draws into the field ----
  const lines: GLine[] = [];
  if (cut) {
    // (By what the engine will cut by, cut-stand.ts: right after a cut nobody's in danger, so there's no line to draw.)
    if (cut.stand?.going.length) lines.push({ kind: "cut", label: `Cut after Ep ${cut.after}`, going: cut.stand.going, after: cutLineAt(byPlace.filter((p) => !p.out).map((p) => p.playerId), cut.stand.going) ?? undefined });
  }
  if (facts.raceTo) lines.push({ kind: "finish", at: facts.raceTo, label: `First to ${num(facts.raceTo)}` });
  const po = g.matchups?.playoffs ?? null;
  if (page.rank === "matchups" && po && field.length > po.teams) lines.push({ kind: "playoffs", after: po.teams, label: po.seeds?.length ? "Missed the playoffs" : `Top ${po.teams} make the playoffs` });

  // ---- the standing line: the nearest goal, in the game's own words ----
  let standing = "";
  let goal = "";
  const above = (p: GPerson, valueOf: (q: GPerson) => number = (q) => q.value) => nextUp(byPlace.filter((q) => !q.out), valueOf(p), valueOf, (q) => q.first);
  const below = (p: GPerson) => byPlace.filter((q) => q.value < p.value && !q.out).sort((a, b) => b.value - a.value)[0] ?? null;
  // (Sharing the place, never level on the number alone: what split them is said, level-split.ts.)
  const tiedWith = (p: GPerson) => field.filter((q) => q !== p && q.value === p.value && q.place === p.place && !q.out);
  const nameOf = (p: GPerson) => (p.you ? "You" : p.first);
  const winner = !watcher ? seasonWinnerOf(g) : null;
  const picked = g.winners?.length && !field.some((p) => p.value !== 0) ? g.winners : null;
  if (!you && picked) {
    // "Sharonda and Mike picked to win · 2 each"; "All 4 picked Sharonda to win"; "Sharonda picked to win by 3 · Mike 1".
    const named = picked.slice(0, 2);
    const firsts = named.map((w) => called(w.name));
    const all = picked.reduce((n, w) => n + w.n, 0);
    if (picked.length === 1) standing = `${all > 1 ? `All ${all}` : "1"} picked ${firsts[0]} to win`;
    else {
      standing = `${firsts.join(" and ")}${picked.length > 2 ? ` and ${plural(picked.length - 2, "other")}` : ""} picked to win`;
      goal = named.every((w) => w.n === named[0].n) && picked.length === 2 ? `${named[0].n} each` : named.map((w) => `${called(w.name)} ${w.n}`).join(", ");
    }
  } else if (nothingIn(g)) {
    // docs/PLAN-story-games.md: nobody's said yet what happened: no place, only what it's waiting on.
    standing = TO_COME;
    goal = "";
  } else if (winner && !field.some((p) => p.value !== 0)) {
    // Lane 5, C13: a game whose points all settle at the finale, before a point: no place ("Tied 1st with everyone" said nothing),
    // your winner and whether they're still in.
    standing = `Your pick to win: ${calledOf(winner)}`;
    goal = winner.out ? "out" : "still in";
  } else if (yet && design.goal !== "line" && design.goal !== "opponent" && design.goal !== "target") {
    // Nobody's in a place yet; what they all have still is said where it's the game's own (lives, a bank).
    const alive = you?.lives != null;
    standing = alive ? "Still in" : YET[askedOnce(page) ? "once" : "each"];
    goal = alive ? `${plural(you.lives!, "life", "lives")} left` : "";
  } else if (design.measure === "hearts") {
    const c = g.coop;
    standing = c ? (c.result === "lost" ? "The couch lost" : c.result === "won" ? "The couch won" : "The couch together") : "";
    goal = c ? `${plural(c.lives, "life", "lives")} left of ${c.of}` : "";
  } else if (!you) {
    if (leader) {
      const ties = tiedWith(leader);
      const second = byPlace.find((p) => p !== leader && p.value < leader.value);
      standing = ties.length ? `${leader.first} and ${ties.length === 1 ? ties[0].first : plural(ties.length, "other")} lead` : `${leader.first} leads`;
      // A streak's bare number reads oddly ("lead · on 5"): it says what it is (piece 6's cold read).
      goal = design.value === "record" ? recordWords(leader.record) : design.value === "streak" ? `streak of ${num(leader.value)}` : ties.length ? `on ${amount(leader.value)}` : second ? `by ${design.value === "weeks" ? plural(leader.value - second.value, "episode") : gapOf(leader.value - second.value)}` : "";
    }
  } else if (design.goal === "line") {
    if (you.out) {
      standing = "Cut";
      goal = `your ${plural(you.total, "pt")} stand`;
    } else {
      const side = cutSide(cut?.stand, you.playerId);
      const danger = side?.side === "going";
      // Lane 3 part 3 (W17, the catalog's cut-line: "Safe or not"): at risk or safe in words, never a place that hides it ("2nd" of
      // two left was the one the next cut takes).
      standing = danger ? "At risk" : yet ? "Nobody's at risk yet" : `${ord(you.place)}${side?.side === "safe" ? " · safe" : ""}`;
      // At risk says when the cut lands (lane 3 part 4's check: the plate gave the standing, not the episode it's decided after).
      // (Someone still catching up can't be cut yet: what the next one takes, as right after a cut.)
      goal = cutFact(cut ? { ...(side ?? { side: "fresh", margin: null }), after: cut.after ?? null, rule: cutRule(cut.stand, cut.after, cut.out) } : null, amount) ?? "";
    }
  } else if (design.goal === "alive") {
    standing = you.out ? "Out" : "Still in";
    goal = you.out ? "" : `${plural(you.lives ?? 0, "life", "lives")} left`;
    // A pool on lives with others still in (lane 4, part 3: Tonight's card said "Still in · 3 lives left" beside its "3 lives" chip):
    // the place by lives and the gap in lives, as the page's plate says it (pool-words.ts livesWords).
    const alive = field.filter((p) => !p.out);
    if (!you.out && you.lives != null && alive.length > 1) {
      const lv = (p: GPerson) => p.lives ?? 0;
      // The place is the engine's (lives, then points), as the page's plate says it (lane 4 part 5's check: sam's Games row said
      // "Tied 1st with Alex and Riley" where Standings said "Tied 2nd with Riley"); the gap is in lives.
      const ties = alive.filter((p) => p !== you && p.place === you.place);
      const ahead = above(you, lv);
      const behind = alive.filter((p) => lv(p) < lv(you)).sort((a, b) => lv(b) - lv(a));
      const place = ord(you.place);
      standing = ties.length ? `Tied ${place} with ${ties.length > 2 ? plural(ties.length, "other") : ties.map(nameOf).join(" and ")}` : place;
      goal = ahead ? `${plural(ahead.by, "life", "lives")} behind ${ahead.who}` : behind[0] ? `${plural(lv(you) - lv(behind[0]), "life", "lives")} ahead of ${behind[0].first}` : `${plural(lv(you), "life", "lives")} left`;
    }
    // An extra only while it can save you (A11): a mulligan unspent; on your last life, a buyback unspent.
    const pl = g.twists?.pool;
    const extra = you.out || !pl ? null : (pl.mulligans ?? 0) > 0 ? "mulligan ready" : you.lives === 1 && (pl.buybacks?.left ?? 0) > 0 ? `buyback ready · ${plural(pl.buybacks!.cost, "point")}` : null;
    if (extra) goal = [goal, extra].filter(Boolean).join(" · ");
  } else if (design.goal === "target") {
    const to = facts.raceTo ?? 0;
    standing = `${yet ? "" : `${ord(you.place)} · `}${num(Math.max(0, to - you.value))} to go`;
    // Lane 3 part 3 (W14): yours to go first, then the leader's ("29 to go · Jordan needs 28"), never only theirs.
    goal = yet ? "" : leader && leader !== you && leader.value > you.value ? `${num(Math.max(0, to - you.value))} to go · ${leader.first} needs ${num(Math.max(0, to - leader.value))}` : `${num(Math.max(0, to - you.value))} to go · nearest to the finish`;
  } else if (design.goal === "opponent") {
    // Lane 2 (l2-shape.md §D): the place (or the playoffs' round) and who's next in words; the record in words is the plate's second
    // part, never "0–2–2". Out of the playoffs says so alone.
    const m = matchOf(g.matchups, you.playerId, (id) => field.find((p) => p.playerId === id)?.first ?? "Someone");
    standing = m?.out ? (m.run && m.run.how !== "in" ? runWords(m.run) : "Out of the playoffs") : (m?.round ?? (yet ? "No games yet" : ord(you.place)));
    goal = m?.out ? "" : m?.next ? `${m.next} next` : m?.bye ? `you sit out Ep ${m.bye}` : "";
  } else if (you.row.alone !== undefined && you.lives == null) {
    // Nobody else in it: the number, then what it's measured against (modules.ts leadWords has the same two for every other view).
    standing = design.value === "streak" ? `${num(you.value)} in a row` : amount(you.value);
    goal = you.row.alone ?? "";
  } else if (design.goal === "streak") {
    const best = Math.max(...field.map((p) => p.value));
    standing = you.value === best ? `Best streak · ${num(you.value)} in a row` : `${num(you.value)} in a row`;
    const next = below(you);
    goal = you.value === best ? (tiedWith(you).length ? `tied with ${tiedWith(you).map(nameOf).join(", ")}` : next ? `${num(you.value - next.value)} ahead of ${next.first}` : "") : leader ? `${leader.first} has ${num(leader.value)}` : "";
  } else {
    const ties = tiedWith(you);
    const a = above(you);
    // Nobody has more, but someone level is placed apart: whom, and what split them (level-split.ts), never "1st" of a 2nd.
    const same = ties.length ? [] : byPlace.filter((q) => q !== you && !q.out && q.value === you.value);
    const over = same.filter((q) => q.place < you.place).at(-1) ?? null;
    if (!a && same.length && design.value !== "record") {
      standing = ord(you.place);
      goal = levelWords(over ? over.row.split : you.row.split, nameOf(over ?? same[0]), !over).replace(/^./, (c) => c.toLowerCase());
    } else if (!a) {
      const b = below(you);
      standing = ties.length ? "Tied 1st" : "1st";
      goal = ties.length ? `with ${ties.map(nameOf).join(", ")}` : b ? `${gapOf(you.value - b.value)} ahead of ${b.first}` : "";
    } else {
      standing = ties.length ? `Tied ${ord(you.place)}` : ord(you.place);
      const reach = outlastReachOf(g, you.value);
      // Outlast (round e3o): a chase only where this seat's reach (boots left for its people still in, and the finale call while it's
      // unsettled) can close it; never before a refill at a later stage has run (a refilled team can come back).
      goal =
        reach && reach.most < a.seat.value
          ? reach.stillIn === 0 && reach.call > 0
            ? `can't catch ${a.seat.first} · the call is your last ${amount(reach.call)}`
            : `can't catch ${a.seat.first}`
          : `${gapOf(a.by)} behind ${a.who}`;
    }
  }

  // ---- the last episode (at your mark) ----
  const ep = g.through;
  const moved = (p: GPerson) => (p.was != null ? p.was - p.place : 0);
  const best = design.last === "points" || design.last === "week" ? [...field].filter((p) => p.week != null).sort((a, b) => (b.week ?? 0) - (a.week ?? 0))[0] : null;
  const last: LastM = { ep, words: "", tone: "flat", moved: you ? moved(you) : 0, unit: "", best: best && (best.week ?? 0) > 0 ? { name: nameOf(best), value: signed(best.week ?? 0), ...levelWith(field, best, nameOf) } : null, vs: null, score: null, pick: null };
 if (you && goneBefore(g, you.playerId, ep) && (design.last === "points" || design.last === "week")) last.words = "Out";
  else if (you) {
    const w = you.week ?? 0;
    if (design.last === "points" || design.last === "week") {
      last.words = signed(w);
      last.tone = w > 0 ? "up" : w < 0 ? "down" : "flat";
      // (A bank's night is the bank's move, never "pts".)
      last.unit = design.value === "worth" || g.page?.facts.bank != null ? "" : Math.abs(w) === 1 ? "pt" : "pts";
    }
    if (design.last === "week" && best && best.week === w && w > 0) {
      last.words = "Won it";
      last.tone = "up";
      last.unit = "";
    }
    if (design.last === "night") {
      // That episode's own pick: a night with none (missed, or out of the pool by then) isn't "your pick went home" (E3).
      const p = you.picks.find((x) => x.correct !== null && x.episode === ep && !!x.castawayId);
      last.words = p ? (p.correct ? "Stayed" : "Went home") : you.out ? "Out" : "No pick";
      last.tone = p?.correct ? "up" : "down";
      last.pick = p?.castawayId ?? null;
    }
    if (design.last === "result") {
      const l = g.matchups?.last ?? null;
      last.words = l?.result ? ({ win: "W", loss: "L", tie: "T" } as const)[l.result] : "–";
      last.score = l && l.points != null && l.against != null ? `${signed(l.points)} to ${signed(l.against)}` : null;
      last.vs = l?.opponent ? (field.find((p) => p.playerId === l.opponent)?.first ?? null) : null;
      last.tone = l?.result === "win" ? "up" : l?.result === "loss" ? "down" : "flat";
    }
    if (design.last === "lines") {
      last.words = w > 0 ? `+${plural(w, "line")}` : "No lines";
      last.tone = w > 0 ? "up" : "flat";
    }
  }
  if (design.last === "lives" && g.coop) {
    const lost = g.coop.lost.some((x) => x.episode === ep);
    last.words = lost ? "−1 life" : "No lives lost";
    last.tone = lost ? "down" : "up";
  }

  return { main, design, kind: askLine(page), field, byPlace, you, leader, lines, yet, standing, goal, last, now: calm(nowOf(g, design, you, watcher, ctx), g), through: g.through, watcher, amount, unit };
}

/** Best ball's glance (lane 3 part 3, the catalog's `best-ball`; l3-shape.md A13): the last scored episode in words, "Ep 5: your best
 *  2 scored 4 points", and who counted under it ("Danny and Maggie counted"); before any, the rule. Side bets aren't the team's. */
export function bestWords(best: number | null | undefined, week: { episode: number; total: number; predictions: number; started: { id: string; points: number }[] } | null | undefined, nameOf: (id: string) => string, all = false): { line: string; sub: string } {
  // `all`: everybody on the team counts (a Fantasy draft), so there's no best of them.
  const n = all ? "team" : best ? `best ${best}` : "best";
  if (!week) return { line: all ? "Everybody you have counts" : `Your ${n} count each episode`, sub: "Nothing to set" };
  const who = week.started.filter((s) => s.points !== 0).map((s) => firstName(nameOf(s.id)));
  const pts = Math.round((week.total - week.predictions) * 100) / 100;
  if (!who.length) return { line: `Ep ${week.episode}: none of yours scored`, sub: "" };
  return { line: `Ep ${week.episode}: your ${n} scored ${num(pts)} ${Math.abs(pts) === 1 ? "point" : "points"}`, sub: `${who.length <= 2 ? who.join(" and ") : `${who.slice(0, -1).join(", ")} and ${who[who.length - 1]}`} counted` };
}

/** Someone who can't score any more is asked for nothing (GameView.done, seat-done.js): a move that would be due is only open. */
const calm = (now: NowM, g: GameView): NowM => (g.done && now.state === "due" ? { ...now, state: "none", title: "Nothing to set", sub: "" } : now);

/** What a sheet asks where it's more than some questions, in the words every view of it says: "Rank who goes home", "Play the trivia", "Make your 2
 *  season calls". Null for plain ones. */
export const sheetAsk = (s: Pick<NonNullable<GameView["sheet"]>, "rank" | "once" | "trivia" | "see" | "pairs"> | null | undefined, of: number, answered: number): string | null =>
  s?.rank ? "Rank who goes home" : s?.trivia ? "Play the trivia" : s?.see ? (s.see.films ? "Deal them out" : s.see.ballot ? (s.see.said ? `Pick the other ${s.see.of - s.see.said}` : "Make your picks") : s.see.said ? `Answer ${s.see.of - s.see.said} more` : `Answer ${s.see.of} questions`) : s?.pairs && !answered ? (s.pairs.picked ? `Pick ${s.pairs.of - s.pairs.picked} more` : "Say who outlasts whom") : s?.once ? (answered ? `Make ${of - answered} more` : of === 1 ? "Make your season call" : `Make your ${of} season calls`) : null;

/** This episode: your state and your move (the editor it opens). */
function nowOf(g: GameView, design: GlanceDesign, you: GPerson | null, watcher: boolean, ctx: GlanceCtx): NowM {
  const castName = (id: string) => calledOf(g.cast.find((c) => c.id === id));
  const ownEp = g.lineup?.episode ?? g.pick?.episode ?? g.sheet?.episode ?? g.bingo?.episode ?? null;
  const ep = ownEp ?? Math.max(ctx.next ?? 0, g.through + 1);
  const now: NowM = { ep, state: "none", title: "", sub: "", editor: null, opponent: null, short: "", thin: null, locks: null };
  if (watcher) {
    now.state = "join";
    now.title = "Join from where you've watched";
    now.sub = "Anyone on the couch can";
    return now;
  }
  if (!you) return now;
  const opp = g.matchups?.next?.opponent ?? null;
  if (opp) now.opponent = firstName(g.table.find((r) => r.playerId === opp)?.name) || null;
  if (you.out) {
    now.state = "out";
    now.title = g.twists?.cut || g.page.facts.cut ? `Cut${g.twists?.outAfter ? ` after Ep ${g.twists.outAfter}` : ""}` : you.lives === 0 ? "Out of lives" : "Out";
    now.sub = design.value === "streak" ? "Your streak stands" : "Watching the rest";
    return now;
  }
  // At your own pace, with no team picked or the draft still to come: that's before anything an episode asks (a lineup out of nobody read "Lineup set").
  if (g.pace?.team || g.pace?.draft) {
    now.state = g.pace.team ? "due" : "none";
    now.title = g.pace.team ? "Pick your team" : "";
    now.short = g.pace.team ? "team" : "";
    return now;
  }
  const L = g.lineup;
  if (L) {
    now.editor = "lineup";
    now.short = "lineup";
    now.locks = L.locksAt ?? L.airsAt;
    const still = L.roster.filter((id) => !g.cast.find((c) => c.id === id)?.left);
    now.thin = still.length < L.slots ? { still: still.length, of: L.roster.length } : null;
    if (L.locked) {
      now.state = "locked";
      now.title = "Lineup locked";
      now.sub = L.starters.map(castName).join(", ");
    } else if (L.starters.length < L.need) {
      const short = L.need - L.starters.length;
      now.state = "due";
      now.title = L.starters.length === 0 ? "Set your lineup" : `Lineup ${short} short`;
      const gone = L.roster.filter((id) => g.cast.find((c) => c.id === id)?.out === g.through).map(castName);
      now.sub = gone.length ? `${gone.join(" and ")} went home` : "";
    } else if (now.thin) {
      now.state = "set";
      now.title = `${L.starters.length} of ${L.slots} starting`;
      now.sub = `Only ${now.thin.still} of your ${now.thin.of} are still in`;
    } else {
      now.state = "set";
      now.title = L.carried ? "Last lineup stands" : "Lineup set";
      now.sub = L.starters.map(castName).join(", ");
    }
    return now;
  }
  const P = g.pick;
  if (P) {
    now.editor = "pick";
    now.short = P.each > 1 ? `${P.each} picks` : "pick";
    now.locks = P.airsAt;
    const chosen = P.picks.length ? P.picks : P.pick ? [P.pick] : [];
    if (!P.open) {
      now.state = chosen.length ? "locked" : "none";
      now.title = chosen.length ? "Picked" : "Picks are closed";
      now.sub = chosen.map(castName).join(", ");
    } else if (chosen.length < P.each) {
      now.state = "due";
      now.title = pickAsk({ each: P.each, second: !!P.second, stays: g.page.main === "ladder" || g.page.facts.scoreBy === "survive" });
      now.sub = g.page.main === "ladder" ? `${P.available.length} you haven't used` : "";
    } else {
      now.state = "set";
      // Set: who, in names (A1: "Your pick: Danny", "Your picks: Danny and Ori").
      now.title = pickSet(chosen.map(castName));
      now.sub = "";
    }
    return now;
  }
  const S = g.sheet;
  const asks = ctx.asks ?? null;
  if (S || asks?.length) {
    now.editor = "answers";
    const of = S ? S.of : asks!.length;
    const answered = S ? S.answered : asks!.filter((a) => a.answered).length;
    const ask = S ? (S.ask ?? null) : asks!.length === 1 ? asks![0].ask : null;
    now.locks = S?.closesAt ?? null;
    now.short = of - answered > 1 ? `${of - answered} answers` : "answer";
    if (S?.bank) {
      // Round e3b: a bank's bets, one move: place them (the bank beside it), then placed (what's on them).
      now.short = "bets";
      now.state = answered ? "set" : "due";
      now.title = answered ? "Bets placed" : "Place your bets";
      // With bonus bets (the user, 2026-12-11): the move is theirs to place, and the ones still unplaced are said beside "placed".
      now.sub = S.bank.bonus ? (answered ? ((S.bank.left ?? S.bank.bonus - S.bank.staked) > 0 ? `${S.bank.left ?? S.bank.bonus - S.bank.staked} free chips left` : "All your free chips are down") : `${S.bank.bonus} free chips`) : answered ? `${S.bank.staked} on these` : `Bank ${S.bank.balance}`;
      return now;
    }
    if (answered < of) {
      now.state = "due";
      // Lane 5 (C37): the verb and the count, as the strip and the moves say ("Answer 4 questions", "Answer 1 more").
      now.title = sheetAsk(S, of, answered) ?? (of === 1 && ask ? ask : answered ? `Answer ${of - answered} more` : `Answer ${of} ${of === 1 ? "question" : "questions"}`);
      now.sub = design.measure === "hearts" && g.coop?.lives === 1 ? "The couch's last life rides on it" : answered ? `${answered} of ${of} ${S?.once ? "made" : "answered"}` : "";
    } else {
      now.state = "set";
      now.title = S?.see?.films ? `Yours are up for ${S.see.said} of the ${S.see.of}` : S?.see?.ballot ? (S.see.said < S.see.of ? `${S.see.said} of ${S.see.of} picked` : `All ${S.see.of} picked`) : "Answered";
      now.sub = "";
    }
    return now;
  }
  if (g.bingo) {
    now.editor = "tick";
    now.short = "card";
    now.locks = g.bingo.airsAt;
    // Ticking is for while you watch, never something owed (Home and the strip never said it was: the due check, 2026-12-23).
    now.state = "none";
    now.title = g.bingo.open && !g.bingo.none ? "Tick your card" : "Your card";
    now.sub = g.bingo.none ? "Its squares aren't written yet" : g.bingo.open ? "Tick a square when it happens" : "";
    return now;
  }
  if (g.page.facts.best) {
    // Best ball (the catalog's `best-ball`): who counted last time, never Outlast's "2 of 3 still in".
    const w = you.row.weeks.length ? you.row.weeks[you.row.weeks.length - 1] : null;
    const b = bestWords(g.page.facts.best, w, (id) => g.cast.find((c) => c.id === id)?.name ?? "", g.page.facts.best === g.page.facts.each);
    now.title = b.line;
    now.sub = b.sub;
  } else if (design.moves.includes("lineup") && g.page.main === "team") {
    const still = you.team.filter((id) => !g.cast.find((c) => c.id === id)?.left);
    now.title = `${still.length} of ${you.team.length} still in`;
    now.sub = "Nothing to set";
  }
  if (g.blocked) {
    now.title = g.blocked;
    now.sub = "";
  }
  return now;
}

/** The page's pill tabs, generated from the game, yours first (game-page-league.md): a state renames a tab (watching: Join); it never
 *  adds one. */
/** The main blocks whose first tab is your team (a page's block, never a game type: tests/pieces.test.js). */
const TEAM_MAINS: string[] = ["team", "race", "worth", "stages"];

export function tabsOf(gl: Pick<GlanceM, "main" | "design" | "watcher">, g: Pick<GameView, "lineup"> & { table?: unknown[]; page?: Pick<GameView["page"], "facts"> & Partial<Pick<GameView["page"], "questions" | "get">> }): TabM[] {
  const k = gl.design.compare;
  // Round e3b: a bank's answers are bets (a bank of nothing with bonus bets too: its start is 0, never null).
  const bank = g.page?.facts.bank != null;
  // Lane 5, C2: the game's own noun. Calls for a game of season calls (asked once) or scored by calls; a ranking for a game whose one
  // question is an order of confidence.
  const qs = g.page?.questions ?? [];
  const said = bank ? "bets" : qs.length && (qs.every((q) => q.section === "once") || qs.some((q) => q.control === "calls")) ? "calls" : qs.length === 1 && (qs[0].control === "confidence" || qs[0].riders.some((r) => r.kind === "rank")) ? "ranking" : "answers";
  const Said = said === "ranking" ? "Rankings" : `${said.charAt(0).toUpperCase()}${said.slice(1)}`;
  const mine = gl.main === "card" ? "My card" : k === "pair" ? (g.page?.get === "pick" ? "My pick" : "My team") : k === "picked" ? "My pick" : k === "said" ? `My ${said}` : k === "called" ? "My answer" : g.lineup || TEAM_MAINS.includes(gl.main) ? "My team" : "My picks";
  // Alone, your nights stand where the standings would (lane 7 part 19).
  const table = !gl.watcher && g.table?.length === 1 ? "My season" : "Standings";
  const tabs: TabM[] = [{ key: "mine", label: gl.watcher ? "Join" : mine }];
  if (gl.main === "card") tabs.push({ key: "scores", label: "Cards" }, { key: "standings", label: table });
  else if (k === "pair") tabs.push({ key: "matchup", label: "Matchup" }, { key: "standings", label: "Standings" }, { key: "castaways", label: "Castaways" });
  else if (k === "picked") tabs.push({ key: "picks", label: "Picks" }, { key: "standings", label: table }, { key: "castaways", label: "Castaways" });
  else if (k === "said") tabs.push({ key: "answers", label: Said }, { key: "standings", label: table });
  else if (k === "called") tabs.push({ key: "couch", label: table === "Standings" ? "The couch" : table });
  else tabs.push({ key: "scores", label: "Scores" }, { key: "standings", label: table }, { key: "castaways", label: "Castaways" });
  return tabs;
}

// ---------- everyone's plays (round 3: game-compare.md) ----------

export interface Play {
  id: string;
  pts: number;
  why: string[];
  /** What its points were multiplied by (a captain's, the episode's double points: "+9 (×2)"); absent at 1. */
  times?: number;
  /** Their captain: how many times over that alone is, worn on their face. */
  captain?: number;
}
export interface PlayRow {
  person: GPerson;
  plays: Play[];
  total: number;
  bench: { id: string; pts: number }[];
  played: boolean;
}

/** A castaway's points that episode at this game's scoring (castWeeks), 0 when unknown. */
export function castPointsOf(g: GameView, id: string, ep: number): number {
  const cw = g.castWeeks;
  if (!cw) return 0;
  const i = cw.episodes.indexOf(ep);
  return i >= 0 ? (cw.points[id]?.[i] ?? 0) : 0;
}

/** Everyone's plays in episode `ep`: what each chose, what each choice scored, their night; their bench (what they left out). */
export function playsOf(gl: GlanceM, g: GameView, ep: number): PlayRow[] {
  return gl.field.map((p) => {
    const wk = p.row.weeks.find((w) => w.episode === ep);
    const timesOf = (id: string) => (wk?.captain?.id === id ? wk.captain.times : 1) * (wk?.times ?? 1);
    let plays: Play[] = wk?.started.map((s) => ({ id: s.id, pts: s.points, why: s.why, ...(timesOf(s.id) !== 1 ? { times: timesOf(s.id) } : {}), ...(wk.captain?.id === s.id ? { captain: wk.captain.times } : {}) })) ?? [];
    if (goneBefore(g, p.playerId, ep)) return { person: p, plays: [], total: 0, bench: [], played: false };
    if (!plays.length && p.picks.length) plays = p.picks.filter((x) => x.episode === ep && x.castawayId).map((x) => ({ id: x.castawayId!, pts: castPointsOf(g, x.castawayId!, ep), why: [] }));
    const sq = g.plays.rows[p.playerId]?.find((s) => s.episode === ep);
    const total = wk?.total ?? sq?.points ?? plays.reduce((s, x) => s + x.pts, 0);
    const bench = wk?.bench.map((b) => ({ id: b.id, pts: b.points })) ?? [];
    return { person: p, plays, total, bench, played: plays.length > 0 };
  });
}

export interface Award {
  tag: string;
  tone: "good" | "chy" | "bad";
  text: string;
}

/** The night's awards, from everyone's choices: who won the night, the call only one person made that paid, and your own miss beside
 *  whose bench it sat on (else your bench's best). */
export function awardsOf(g: GameView, rows: PlayRow[]): Award[] {
  const out: Award[] = [];
  const played = rows.filter((r) => r.played);
  if (!played.length) return out;
  const name = (id: string) => calledOf(g.cast.find((c) => c.id === id));
  const who = (r: PlayRow) => (r.person.you ? "You" : r.person.first);
  const top = Math.max(...played.map((r) => r.total));
  const best = played.filter((r) => r.total === top);
  const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  out.push({ tag: "The night", tone: "good", text: `${and(best.map(who).map((w, i) => (i && w === "You" ? "you" : w)))} ${signed(top)}` });
  const counts = new Map<string, number>();
  for (const r of played) for (const x of r.plays) counts.set(x.id, (counts.get(x.id) ?? 0) + 1);
  const lone = played.flatMap((r) => r.plays.filter((x) => counts.get(x.id) === 1 && x.pts > 0).map((x) => ({ r, x }))).sort((a, b) => b.x.pts - a.x.pts)[0];
  // A lineup's starters were started; a pick's, picked.
  const verb = g.lineup || rows.some((r) => r.bench.length) ? "started" : "picked";
  if (lone) out.push({ tag: "Only one", tone: "chy", text: `${lone.r.person.you ? "Only you" : `Only ${lone.r.person.first}`} ${verb} ${name(lone.x.id)} (${signed(lone.x.pts)})` });
  const me = rows.find((r) => r.person.you);
  if (me?.played) {
    const worst = [...me.plays].sort((a, b) => a.pts - b.pts)[0];
    const dodged = worst && worst.pts < 0 ? played.find((r) => !r.person.you && r.bench.some((b) => b.id === worst.id)) : null;
    const benchBest = [...me.bench].sort((a, b) => b.pts - a.pts)[0];
    if (worst && worst.pts < 0) out.push({ tag: "Your miss", tone: "bad", text: `${name(worst.id)} ${signed(worst.pts)}${worst.why[0] ? ` (${worst.why[0].toLowerCase()})` : ""}${dodged ? ` · on ${dodged.person.first}'s bench` : ""}` });
    else if (benchBest && benchBest.pts > 0) out.push({ tag: "Left on your bench", tone: "bad", text: `${name(benchBest.id)} ${signed(benchBest.pts)}` });
  }
  return out;
}

/** A pool's night: who picked whom, grouped by castaway, stayed or went home; who has no decided pick for it. */
export function pickedOf(gl: GlanceM, ep: number): { groups: { id: string; ok: boolean | null; people: GPerson[]; also: string[] }[]; none: GPerson[] } {
  const groups = new Map<string, { id: string; ok: boolean | null; people: GPerson[]; also: string[] }>();
  const none: GPerson[] = [];
  const into = (id: string, ok: boolean | null, p: GPerson, also: boolean) => {
    const grp = groups.get(id) ?? { id, ok, people: [], also: [] };
    grp.people.push(p);
    if (also) grp.also.push(p.playerId);
    groups.set(id, grp);
  };
  for (const p of gl.byPlace) {
    const pk = p.picks.find((x) => x.episode === ep && x.castawayId);
    if (!pk || !pk.castawayId) {
      none.push(p);
      continue;
    }
    // Each castaway's own fate; a second pick that counted sits under its castaway too, "also" (lane 4, part 3: A12).
    into(pk.castawayId, pk.correct, p, false);
    if (pk.second && !pk.second.void) into(pk.second.id, pk.second.correct, p, true);
  }
  return { groups: [...groups.values()].sort((a, b) => (a.ok === b.ok ? b.people.length - a.people.length : a.ok === false ? -1 : 1)), none };
}

/** You and someone, over the game: each episode's points side by side and who won each. */
export function versusOf(gl: GlanceM, g: GameView, otherId: string) {
  const you = gl.you;
  const them = gl.field.find((p) => p.playerId === otherId) ?? null;
  const ptsOf = (p: GPerson | null, ep: number) => (p ? (g.plays.rows[p.playerId]?.find((s) => s.episode === ep)?.points ?? null) : null);
  const series = g.plays.episodes.map((ep) => ({ ep, a: ptsOf(you, ep), b: ptsOf(them, ep) }));
  const both = series.filter((x) => x.a != null && x.b != null) as { ep: number; a: number; b: number }[];
  const wins = { you: both.filter((x) => x.a > x.b).length, them: both.filter((x) => x.b > x.a).length, tie: both.filter((x) => x.a === x.b).length };
  return { you, them, series, wins };
}

// ---------- the card (Tonight A 2.0's part 3: board.tsx GameCard) ----------

/** The board row's second line: this episode's state in a word or a line (due ones yellow); a watcher, who leads. */
export function boardState(gl: GlanceM, ep: (n: number) => string = (n) => `Ep ${n}`): { words: string; due: boolean } {
  const n = gl.now;
  if (gl.watcher) return { words: gl.standing, due: false };
  if (n.state === "due") return { words: n.title, due: true };
  if (n.state === "set" || n.state === "locked") return { words: `${ep(n.ep)}: ${n.title.charAt(0).toLowerCase()}${n.title.slice(1)}`, due: false };
  if (n.state === "out") return { words: n.title, due: false };
  if (n.opponent) return { words: `vs ${n.opponent} in ${ep(n.ep)}`, due: false };
  return { words: n.title || gl.kind, due: false };
}

/** A seat's pick for an episode was left, and it's the guess put in for them (extras.forgot). */
export const guessedAt = (wg: GameView, playerId: string | null | undefined, ep: number): boolean =>
  !!playerId && !!wg.plays.rows[playerId]?.find((x) => x.episode === ep)?.guessed;
