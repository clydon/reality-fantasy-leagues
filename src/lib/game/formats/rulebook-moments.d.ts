// Types for formats/rulebook-moments.js: what a rulebook's answers build.
import type { MomentTag } from "./moment-tags";
import type { Points, RulebookBlocks } from "./rulebook-schema";

/** A question a moment is known by, or one its condition reads. */
export interface MomentAsk {
  key: string;
  type: "answer" | "integer" | "number" | "string";
  question: string;
  /** What it's called in a condition's own question ("Tribe won the Immunity challenge"). */
  label?: string;
  /** A number's own test, scored once (came 2nd: { equals: 2 }); without it a number scores per unit. */
  when?: { equals: number } | { greaterThan: number };
}

export interface Moment {
  id: string;
  label: string;
  /** Two words or so (a stats column's head, a pick's number: "Survived votes"): the rulebook's own (momentNotes), else from what built it. */
  short: string;
  /** Where it comes from; `custom` for a moment added by hand, with its segment or twist when it happens during one. */
  from: { segment?: string; twist?: string; wayOut?: string; finale?: true; custom?: string };
  defaultPoints: Points;
  /** What research asks to know it. Several moments can share one question. */
  ask?: MomentAsk;
  /** Yes-or-no answers that score it too, any one of them (a group's win counted as winning). */
  also?: MomentAsk[];
  /** Answers that must be yes as well (an advantage played). */
  needs?: MomentAsk[];
  /** Answers that mustn't be yes (a group's win that skips the vote; the segment's winners). */
  unless?: MomentAsk[];
  /** Its words in a question, where its label says how it turned out. */
  asks?: string;
  /** The moment this one stands in for: the same thing said better, so where both are recorded for one person in an episode only this scores. */
  instead?: string;
  /** Recorded as the episode's exile, and scored from that record. */
  exile?: true;
  /** Known without asking about it: how someone left, a role, other answers. */
  auto?: true;
  custom?: true;
  /** A custom moment scored from a question the rulebook already asks: that question's key (ask.key). */
  uses?: string;
  /** G1 part 4: a season's added moment, asked from this episode on (formats/added-moments.js). */
  addedFrom?: number;
  /** A couch's own moment our AI looks up from this episode on; a person's answer stands over it. */
  aiFrom?: number;
  answeredBy?: "research" | "league";
  reliability?: "reliable" | "usually" | "patchy";
  /** What it says about someone's place in the game (moment-tags.js): its structure's, or the rulebook's own for it. */
  tags?: MomentTag[];
  /** Only with includeOff: built, but switched off. */
  off?: true;
  /** A per-amount moment's unit (customMoment: the amount research answers is divided by it before it scores). */
  per?: number;
  /** A finishing place, everybody's: its number is where they came, so it's never added up like a count. */
  place?: true;
}

export function momentsFor(
  blocks: RulebookBlocks,
  opts?: { includeOff?: boolean; /** With where everybody came in a full order: a result, never one to score or offer. */ places?: boolean; /** What each started at before points were scaled (scale.js). */ asWas?: boolean }
): Moment[];
/** The vote an advantage that cancels votes takes them from, when what that did can be worked out. */
export function cancelsAt(twist: RulebookBlocks["twists"][number], blocks: RulebookBlocks): RulebookBlocks["segments"][number] | null;
export function questionFor(
  moment: { label: string; question?: string; counted?: "yesNo" | "eachTime" | "perUnit"; where?: string | null },
  blocks: RulebookBlocks
): string;
