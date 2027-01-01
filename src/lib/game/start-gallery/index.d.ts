import type { SpecContext } from "../game-spec/index.js";
import type { Pack } from "../game-words/index.js";

export type Spec = Record<string, unknown> & {
  preset?: string;
  span?: { from: number | { phase: string }; to: number | { phase: string } | null };
  get?: Record<string, unknown> & { by?: string; each?: number; order?: string; own?: string };
  count?: Record<string, unknown> | null;
  score?: Record<string, unknown> & { by?: string };
  rank?: Record<string, unknown> & { by?: string };
  ask?: Record<string, unknown>[];
  stages?: { id: string; name: string; game: Spec; on?: unknown; alongside?: boolean }[];
};

export interface Cat {
  id: string;
  short: string;
  name: string;
  says: string;
  /** The category's lead games, the first that plays drawn with the season. */
  leads?: string[];
  /** A story show's leads instead. */
  storyLeads?: string[];
}

export interface Base {
  id: string;
  cat: string;
  also?: string;
  /** What fans also call it ("survivor pool", "eliminator"): said once on its screen, read by search. */
  aka?: string[];
  /** Other categories it sits on too, where a person would look for it. */
  shelves?: string[];
  name: string;
  plain: string;
  /** What you do and what decides it, for someone who's never heard of it (Play, the wall): no one show's words. */
  line?: string;
  about: string;
  effort: string;
  len: string;
  ref: string;
  coming?: string;
  needs?: string;
  /** Why it isn't offered: the engine plays it and the app has no screen for its next move yet (no-screen.js). */
  noScreen?: string;
  from?: string;
  moment?: boolean;
  /** Start a game doesn't lead with it (index.js goneHere); 'along': only the watch along does. */
  gone?: true | "scored" | "along";
  /** What it is where nobody's voted out. */
  stays?: { line: string; about: string; spec: Spec };
  /** The same with two picks an episode, where fewer than two people in three score in an ordinary one (index.js baseHere). */
  few?: { plain: string; line: string; about: string; effort: string; spec: Spec };
  /** The fewest it's a game with. */
  people?: number;
  /** How many it asks an episode, where its name says so (Three guesses): it finds that many on any show that has them. */
  asks?: number;
  /** Everybody's dealt out evenly; back up to three at the merge; the couch's misses go by how long it is. */
  deal?: true;
  refill?: true;
  together?: true;
  spec: Spec | null;
}

export interface PageFacts {
  ctx: SpecContext;
  /** Computer players seated beside the couch's people (the sheet's), counted as players by check and the couch's limits. */
  bots?: number;
  /** The game as it is, where it's one that's going: what it has that no new game can, it keeps (no-screen.js). */
  had?: unknown;
  /** It's to be played at everybody's own pace: nobody waits for anybody, so nobody goes first, and the rules say so. */
  ownPace?: boolean;
  from: number;
  left: number | null;
  later: { id: string; name: string; merge?: true }[];
  moments: { id: string; label?: string; answeredBy?: string }[];
  couchWord: string[];
  couch: number | null;
  pool: number | null;
  results: boolean;
  winner: boolean;
  grouped: boolean;
  votes: boolean;
  trivia: boolean;
  calls: boolean;
  sport: boolean;
  show: string;
  phases: { id: string; name?: string; summary?: string }[];
  properties: { key: string; name: string; values: string[] }[];
  lastSeason?: string;
  /** Who's still in as the starter has seen them (the page's pack): a question about one of them (B0). */
  cast: { id: string; name: string }[];
  /** What whoever draws the page knows of the season that the page doesn't say: the next part of it, the last there is, a sport's regular season's last and how many before that a league's own final is (game-board.ts lineOf).
   *  And the positions a sport's draft can ask for (lib/sports your-way.ts needPositions). */
  line?: { next: number; total: number | null; regular?: number | null; rest: number };
  needs?: { value: string; label: string; takes?: string[] }[];
  /** Why this one's sport can't have a game that works anywhere else (a screen it hasn't got: block-facts.ts), or null. */
  holds?: (spec: Spec) => string | null;
  /** A sport's league ("football/nfl"), and what its own two taps make of a game (whose players, what counts: block-facts.ts). */
  league?: string;
  sportWay?: (spec: Spec, tap: { from: readonly string[] | null } | { counts: { by: string; too: boolean; captain: number } }) => Spec;
}

export interface Verdict {
  ok: boolean;
  problems: string[];
  waits: string[];
  type: string | null;
  short: { title: string; line: string; more: number } | null;
  sentence: string | null;
  rules: string[] | null;
  /** B5b: each rule's part, when it happens (start, each, win, odd), one per rule. */
  ruleAt: RulePart[] | null;
  /** A stat table too long for the sentence (describe.js `table`), as rows to lay out. */
  table?: { stat: string; label: string; points: number | null; note: string | null }[] | null;
}

export type RulePart = "start" | "each" | "win" | "odd";

/** What a value is. One of a few (`segment`, `chips`), a number, on or off, words; some of a few ticked ([key]); some of many, each with how many ({ key: n }); a part of the season still to
 *  come (12 | { phase } | null) or some of them ([12, "finale", { phase }]); a day and a time (an ISO time, or null); a number for each place ([n]), or words for each (["Reds"]). All but the first five are written whole. */
export type ControlKind = "segment" | "chips" | "stepper" | "switch" | "text" | "checklist" | "counts" | "part" | "parts" | "when" | "amounts" | "texts";
export interface Control {
  id: string;
  label: string;
  kind: ControlKind;
  vocab?: string | null;
  options?: [unknown, string, string?][];
  other?: { min: number; max: number; step?: number };
  range?: [number, number];
  max?: number;
  def: unknown;
  /** The recommended option, tagged under it (settings Round 4); left out where the control marks none. */
  rec?: unknown;
  /** Round e3b: a line under its label ("Lost if unused"), where a control has one. */
  sub?: string;
  /** A stepper's step (a line steps by 1 from a half). */
  step?: number;
  /** B0: what this couch or cast holds it to (limitsFor): its most (or least) and why, said under its label. */
  limit?: Limit;
  /** It's there while its change is off, and setting it puts the change in (what counts double: nothing, till an episode's tapped). */
  asleep?: boolean;
  /** Of a long list, any of them is as good as another to the game. */
  alike?: boolean;
  /** A part of the season that can be none of them; and whether the last of its episodes is the show's finale. */
  none?: boolean;
  finale?: boolean;
  /** B0: a control on what Start sends (computer players), read and written on { bots: { n, level } }, not the spec. */
  on?: "start";
  more: boolean;
  value?: unknown;
}

export interface ChangeState {
  id: string;
  name: string;
  line: string;
  icon: string;
  on: boolean;
  why: string | null;
  coming: string | null;
  sheet: string | null;
  start: string | null;
  controls: Control[];
}

export interface Row {
  id: string;
  name: string;
  headline: boolean;
}

export interface QuestionKind {
  id: string;
  name: string;
  answer: string;
  settle: Record<string, unknown>;
  asked: string;
  points: number;
  moment?: boolean | string;
  needs?: string;
  sport?: boolean;
  show?: boolean;
  closes?: string;
}

export const CATS: Cat[];
export const BASES: Base[];
export const SPORT: Base[];
export const ROWS: Row[];
export const CHANGES: { id: string; row: string; name: string; line: string; icon: string; kinds?: string[]; coming?: string; controls?: Control[]; aka?: string }[];
/** A spec's kinds of game the catalog names by constant (a game of questions, a game in stages). */
export const KIND: { questions: "questions"; stages: "stages" };
export const QUESTION_KINDS: QuestionKind[];
export const QUESTION_CONTROLS: Control[];

export function kindOf(spec: Spec | null): "draft" | "pick" | "card" | "squares" | "stages" | "questions";
export function expand(spec: Spec): Spec;
export function pageFacts(page: { ctx: SpecContext; pack: Pack } | SpecContext, extra?: Record<string, unknown>): PageFacts;
export function check(spec: Spec, pg: PageFacts): Verdict;
export function baseById(id: string): Base | null;
/** The moments only the couch can say that the rulebook scores and this game leaves out of its points: said on its Scoring page. */
export function leftOut(spec: Spec, pg: PageFacts): { id: string; label?: string }[];
export function baseSpec(base: Base, span: { from: number | { phase: string }; to: number | { phase: string } | null } | null, pg?: PageFacts, moment?: string): Spec | null;
/** A game after how many of you there are, or how long it is, has changed: what we'd worked out from those (lives together, a deal's so many each, the halfway) worked out again, unless it's been set by hand. */
export function refit(spec: Spec, was: Spec, wasPg: PageFacts, pg: PageFacts): Spec;
/** When everybody's team is filled up again: at the merge, or halfway where there's none; null: never. */
export function fillsUpAt(span: unknown, pg: PageFacts): { phase: string } | { episode: number } | null;
/** Whether a game is about who goes home or who's left and nothing else in it moves: of a game as fitted to a season, what happens in it there; of a kind's own, what its words are about. */
/** Whether Start a game has stopped leading with a kind on this season: still found by typing it, or only in the watch along. */
export function goneHere(base: Base | null | undefined, pg: Pick<PageFacts, "moments" | "sport"> | null): "typed" | "along" | null;
/** The same draft where anybody can have anybody, each picked in private. */
export function shareOut(spec: Spec): Spec;
/** A kind as it is on this season. */
export function baseHere(base: Base, pg: PageFacts | null): Base;
/** What this show leads with for a game on `span`, and the order of the rest (leads.js). `part`: what an episode's called there. */
export function leadsHere(pg: PageFacts, span: { from: number; to: number | { phase: string } | null }, part?: string): import("./leads.js").Leads | null;
export function aboutLeaving(spec: Spec | undefined | null): boolean;
export function galleryFor(page: PageFacts, span?: { from: number; to: null }): { id: string; state: "plays" | "off" | "coming" | "needs" | "small"; why: string | null; short?: Verdict["short"]; need?: number; bots?: number; /** It plays, and Start a game doesn't lead with it here (goneHere). */ gone?: "typed" | "along"; fitted?: { each: number; to: number | "shared"; pool: number; people: number } | null }[];
export function playRow(spec: Spec): { name: string; headline: boolean };
export function changeStates(spec: Spec, row: string, pg: PageFacts): ChangeState[];
/** Whether a change could be put in: this game hasn't got it, and with it, it's a game that works. */
export function canPut(spec: Spec, id: string, pg: PageFacts): boolean;
export function changeById(id: string): (typeof CHANGES)[number] | null;
export function applyChange(spec: Spec, id: string, pg: PageFacts): Spec;
export function dropChange(spec: Spec, id: string, pg: PageFacts): Spec;
export function setControl(spec: Spec, id: string, controlId: string, value: unknown, pg: PageFacts): Spec;
export function rowLine(row: string, spec: Spec, pg: PageFacts): string | null;
export function betOn(spec: Spec): boolean;
export function offBets(spec: Spec): Spec;
/** No side bets (BACKLOG 607): a game being made, and each of its stages, with extras.bets off; changes it in place and returns it. */
export function noSideBets<T>(spec: T): T;
export function everybodyPaired<T>(spec: T): T;
/** Bases matching what was typed, best first, by their own words and what fans call them; `aka` the fan's name that matched. */
export function searchKnown<B extends { id: string; name: string; plain: string; about: string; aka?: string[] }>(q: string, bases: B[]): { base: B; score: number; aka: string | null }[];
/** Why computer players can't play this game yet, or null (E1a). */
export function botsFit(spec: Spec): string | null;
/** The couch's size on a page (pg.couch), or null. */
export function couchOf(pg: PageFacts | null | undefined): number | null;
/** The question kinds Add a question offers on this page (a sport's or a show's, each one the season can settle). */
export function questionKindsFor(pg: PageFacts): QuestionKind[];
/** Add a question: the spec with it added and the question, so the screen opens it; a question asking the same as one there isn't
 *  added again (`added` false, `index` the one there); past the most questions, or a kind this season can't settle, `why`. */
export function addQuestion(spec: Spec, kindId: string, pg: PageFacts): { spec: Spec; question: Record<string, unknown> | null; index: number; added: boolean; why: string | null };
/** A question's controls on this page that apply to it, each with its value and (a slot's) the season's options (B0). `spec`: the game it's in, for how big its points come beside its own. */
export function questionControls(q: Record<string, unknown>, pg: PageFacts, spec?: Spec | null): Control[];
/** One of a question's controls set: the question at `index` written and, unless in its own words, reworded (askWords). */
export function setQuestion(spec: Spec, index: number, controlId: string, value: unknown, pg: PageFacts): Spec;
/** A counted question's words from its slots: what's counted, about whom, the line. */
export function askWords(q: Record<string, unknown>, pg: PageFacts): string;
export interface Limit {
  max?: number;
  min?: number;
  why: string;
}
/** Computer players' most seats (computer-players.ts MAX_BOTS). */
export const MAX_BOTS: number;
/** Round e3b: a bank's numbers worked through with the settings as they stand, for Start a game's example (pure numbers: the card
 *  and its words are the screen's): its start, bonus bets (0: none) and limit an episode (null: none); the payout of the bet a great
 *  night is on (times; null with no fixed one), the most that bet can take on the first night, what it wins right (a great night
 *  without a ticket), and where never betting leaves you. Null for a game with no bank. */
export function bankExample(spec: Spec): { start: number; bonus: number; most: number | null; best: number | null; stake: number | null; great: number | null; never: number } | null;
/** The limits this couch (with its computer players, pg.bots) and cast put on a game's controls, by 'change.control'. */
export function limitsFor(spec: Spec, pg: PageFacts & { bots?: number }): Record<string, Limit>;
/** A change's controls as this game has them, each with its value. */
export function controlsFor(spec: Spec, id: string, pg: PageFacts & { bots?: number }): Control[];
/** What a control can really be put to in this game, on this couch, with what's left of the season: every value in it is a game that works. Null for a control this
 *  game hasn't got, and for a switch that can only be as it is. `say`: why it stops at its most, in a few words. */
export interface Reach {
  min?: number;
  max?: number;
  options?: [unknown, string, string?][];
  other?: { min: number; max: number; step: number } | null;
  /** Each of a list with a number: its key, its words, and whether that number can go down and up from where it is. */
  rows?: [key: string, words: string, down: boolean, up: boolean][];
  /** The parts of the season it can be, or can have in it. */
  only?: unknown[];
  /** Of what's ticked, what can't be unticked. */
  stuck?: unknown[];
  say?: string | null;
}
export function reachOf(spec: Spec, id: string, control: string, pg: PageFacts & { bots?: number }): Reach | null;
/** The same of one of a question's own controls. */
export function reachOfQuestion(spec: Spec, index: number, control: string, pg: PageFacts & { bots?: number }): Reach | null;
/** A game held to its limits, and what changed in words for the toast with Undo. */
export function fitToLimits(spec: Spec, pg: PageFacts & { bots?: number }): { spec: Spec; fitted: { key: string; was: number; now: number; said: string }[] };
/** Your own question's answers, and how it's settled: the couch's word, or research through a moment its research answers. */
export const OWN_ANSWERS: ("yesNo" | "choice" | "person" | "number" | "overUnder")[];
export interface OwnQuestion {
  answer?: (typeof OWN_ANSWERS)[number];
  options?: string[];
  line?: number;
  unit?: "minutes" | "votes" | "times";
  asked?: "each" | "once";
  points?: number;
  by?: "couch" | "research";
  /** By research: the moment its research answers (one of the page's). */
  moment?: string;
}
/** Your own question in a season game, or why not (in words). */
export function ownQuestion(words: string, o: OwnQuestion, pg: PageFacts): { question: Record<string, unknown> | null; why: string | null };
/** Which of the season's moments a question in somebody's own words sounds like, by its id; null where none does. */
export function momentFor(words: string, pg: PageFacts): string | null;
/** Your own question added (as addQuestion: never a silent duplicate). */
export function addOwnQuestion(spec: Spec, words: string, o: OwnQuestion, pg: PageFacts): { spec: Spec; question: Record<string, unknown> | null; index: number; added: boolean; why: string | null };
export function homesOf(): { key: string; value: string; row: string; change: string | null; control: string | null }[];
