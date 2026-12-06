// Types for Describe's small ask (index.js; docs/PLAN-describe-anything.md D3): GPT picks from the Start-a-game gallery's menu (an
// order), our catalog builds the game, our check judges it, and Describe's route keeps that answer or asks today's request instead.
import type { SpecContext } from "../../game-spec/index.js";
import type { PageFacts, Spec } from "../../start-gallery/index.js";
import type { CheckResult, Pack } from "../index.js";

/** Where an order's game runs: one episode, or from and to (an episode, "next", or a phase); left out, the base's own. */
export type OrderLength = { one: true } | { from?: number | "next" | { phase: string }; to?: number | "next" | { phase: string } };

/** A choice from the menu (order.js): a base, its moment and span, and its changes and questions in the menu's row order. */
export interface Order {
  base: string;
  moment?: string;
  length?: OrderLength;
  changes?: { id: string; controls?: Record<string, unknown>; drop?: true; option?: string; moment?: string; moments?: string[] }[];
}

/** The answer's lines (parse): chatter, code fences and anything after "end" skipped. */
export interface ParsedAnswer {
  fit: string | null;
  base: string | null;
  moment: string | null;
  length: OrderLength | null;
  items: (
    | { kind: "add"; change: string; controls: Record<string, unknown>; moments: string[] | null }
    | { kind: "drop"; change: string }
    | { kind: "addq"; option: string; moment: string | null; controls: Record<string, unknown> }
    | { kind: "dropq"; option: string }
    | { kind: "setq"; option: string; controls: Record<string, unknown> }
  )[];
  or: { base: string; why: string }[];
  said: { part: string; quote: string }[];
  /** What can't be made yet; `newMoment`, a moment the show doesn't track that research could answer (rated and offered). */
  cant: { what: string; why: string; newMoment?: string }[];
}

/** An answer read and built (read): sure only when it says fit: yes and its order builds and plays. */
export interface ReadAnswer {
  fit: string | null;
  order: Order | null;
  built: { ok: boolean; problems: string[] } | null;
  spec: Spec | null;
  sure: boolean;
  /** Its game and its or-lines' games, when it isn't sure. */
  choices: string[];
  or?: ParsedAnswer["or"];
  said: ParsedAnswer["said"];
  cant: ParsedAnswer["cant"];
  why: string[];
}

/** Describe's result from a small answer (toResult): our check's shape, a game or D4's choice (`choices`, `meant`). */
export type SmallResult = CheckResult & { notes: string[]; botSummary: string };

/** The worked examples the prompt teaches with (on Survivor 51's page; every one builds and plays there). */
export const EXAMPLES: { words: string; answer: string }[];
/** The page the small ask is asked on: the catalog's facts of Start a game's page (packFor's { ctx, pack }), with its cast. */
export function pageFor(page: { ctx: SpecContext; pack: Pack }): PageFacts;
/** The menu, the answer's form and the worked examples: the prompt's part that's the same on every page. */
export function menuText(): string;
/** The page's part of the prompt: the show, where it is, its groups, the stages to come and the moments research answers. */
export function pageText(pg: PageFacts): string;
/**
 * The whole request for their words on a page, their words fenced as data. With a shortlist (base ids, likeliest first: the
 * cheaper readers'), the menu is cut to it and the draft (a cheaper reader's answer lines) goes in to be checked; `full` names the
 * changes that keep their controls (by default the draft's).
 */
export function prompt(words: string, pg: PageFacts, o?: { shortlist?: string[]; draft?: string; full?: string[] }): string;
export function parse(text: string): ParsedAnswer;
export function orderOf(p: ParsedAnswer): Order;
export function read(answer: string, pg: PageFacts): ReadAnswer;
/** An answer as Describe's result: a game, a choice of games built on this page, the game they mean not built yet, or none. */
export function toResult(answer: string, pg: PageFacts, words: string): SmallResult;
/** Why Describe's route asks today's request instead of keeping this result (null: it keeps it). */
export function refusal(result: SmallResult | null): string | null;
/** The small ask's answer as the route takes it: its result, and why the route falls back to today's request (null: it doesn't). */
export function checkOrder(answer: string, pg: PageFacts, words: string): { result: SmallResult | null; refused: string | null };
