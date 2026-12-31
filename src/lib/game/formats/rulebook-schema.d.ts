// Types for formats/rulebook-schema.js: a rulebook's blocks (docs/PLAN-rulebooks-implementation.md section 3).
import type { MomentTag } from "./moment-tags";

export type RulebookKind = "competition" | "series" | "talk" | "sport";
export type BlockKey = "cast" | "season" | "segments" | "waysOut" | "twists" | "points";
export type Points = number | { exclusive: number; shared: number };

/** What a cast is split into: tribes, teams, pairs that play as one for a while (couples). */
export interface RulebookGroups {
  type: "sides" | "couples" | "coachTeams";
  singular: string;
  change: "never" | "atPhases" | "often";
}

export interface RulebookPhase {
  id: string;
  name: string;
  starts: { type: "episode" | "remaining" | "announced"; n?: number };
  changes?: ("groupsEnd" | "groupsReshuffle" | "juryStarts" | "viewersVote" | "arrivals" | "segmentsChange")[];
  /** What they're in from this phase on: null, each on their own; another kind of group; absent, as they were. */
  groups?: RulebookGroups | null;
  summary?: string;
}

export interface RulebookSegment {
  id: string;
  name: string;
  summary?: string;
  decidedBy: "result" | "judges" | "vote" | "pick" | "headToHead" | "nobody";
  voters?: "cast" | "viewers" | "jury" | "judges" | "secretGroup";
  pickers?: "onePerson" | "eachPerson" | "panel";
  /** drawn: teams made for this one alone, and gone after it. */
  takesPart?: "everyone" | "groups" | "groupsThenEach" | "atRisk" | "drawn";
  decides?: "winner" | "topThree" | "bestAndWorst" | "fullOrder" | "score";
  onTheLine?: "nothing" | "reward" | "advantage" | "safety" | "atRisk" | "goingHome" | "points";
  often: "everyEpisode" | "someEpisodes" | "onePhase";
  /** A phase id, or "finale", when `often` is onePhase. */
  phase?: string;
  /** For a part that runs through several phases: the one it starts with, and the one it's over by (a phase id each, never the first). */
  from?: string;
  until?: string;
  momentsOff?: string[];
  /** When groups take part and someone wins it: "won" counts a group's win as winning it (one moment, either answer). */
  groupWin?: "own" | "won";
  /** For the top three: "place" asks one finishing place for 2nd and 3rd. With the full order: "place" asks everybody's, which is recorded and
   *  scores nothing of its own. */
  places?: "each" | "place";
  /** For a vote: the segment whose winning group doesn't take part in it (the tribe that wins immunity skips Tribal Council). */
  skippedBy?: string;
  /** For a pick: how many it picks (Big Brother's 2 nominees), 1 to 20. */
  picks?: number;
  /** For a pick among those at risk, for safety: whoever is saved is replaced (Big Brother's Veto meeting). Builds Saved and
   *  Replacement in place of Picked, Picked first and Not picked. */
  replaced?: boolean;
  /** For a cast of pairs: one member of each team does it (The Amazing Race's Roadblock); research says which, the team scores. */
  /** What being picked means, where the pick sends someone home. */
  picked?: "leaves" | "stays";
  oneMember?: boolean;
  /** For one person picking: the segment whose winner picks (the Head of Household nominates; the Veto's winner holds the Veto
   *  meeting), so a screen can say who ("Angela holds the Veto"). */
  pickedBy?: string;
  /** For something that sends people home: how many at once, 1 to 50. */
  cuts?: number;
}

/** How often a moment or a way out comes up on the show (rulebook-schema.js OPT.happens). Never a word on what's coming in a given episode. */
export type Happens = "everyEpisode" | "someEpisodes" | "onceASeason";

export interface RulebookWayOut {
  id: string;
  name: string;
  means: "out" | "finalist" | "winner" | "ending" | "outForOne";
  cause?: { segment: string } | "ownChoice" | "medical" | "removed" | "story";
  /** How often anybody goes this way, by the show's own habit. */
  happens?: Happens;
  /** For a finalist way out: the winner reached the end too, so it scores for them as well. */
  winnerToo?: boolean;
}

export type RulebookTwist = { id: string; name: string; summary?: string; momentsOff?: string[] } & (
  | { type: "secretRole"; roles: string[]; revealed: "whenTheyLeave" | "atFinale" | "never"; canSwitch: "never" | "recruited"; /** The show keeps its viewers guessing who it is too. Unsaid: they're told. */ viewersGuess?: boolean }
  | {
      type: "advantage";
      oneIsCalled: string;
      gotBy: "found" | "wonAt" | "given" | "chosenByShow";
      wonAt?: string;
      does: ("keepsSafe" | "cancelsVotes" | "savesSomeone" | "hurtsSomeone" | "extraVote" | "skipsATask")[];
      lasts: "untilPlayed" | "oneUse" | "oneEpisode";
      /** With cancelsVotes: "count" asks how many votes it cancelled, of whoever played one. */
      cancelled?: "yesNo" | "count";
      /** With savesSomeone or hurtsSomeone: research says whom it was played on, and the other side's moment is built (a U-Turn). */
      onWhom?: boolean;
    }
  | {
      type: "comeback";
      who: "peopleWhoLeft" | "newPeople";
      how: "winHeadToHead" | "viewersVote" | "theShow";
      /** With peopleWhoLeft: where they live till they're back or out for good, as the show says it ("Redemption Island"); left out where they
       *  just go home. */
      place?: string;
    }
  | {
      type: "sideTrip";
      oneIsCalled: string;
      who: "chosen" | "random" | "won";
      canGet: ("advantage" | "disadvantage" | "nothing")[];
      /** "yes": away from their group while still in the game (Exile Island), recorded as the episode's exile. */
      away?: "no" | "yes";
    }
);

export interface RulebookCustomMoment {
  id: string;
  label: string;
  question?: string;
  /** Scored from a question the rulebook already asks (its key) instead of one of its own (docs/PLAN-maker-scoring.md). */
  uses?: string;
  during?: { segment: string } | { twist: string } | null;
  counted: "yesNo" | "eachTime" | "perUnit";
  answeredBy: "research" | "league";
  reliability?: "reliable" | "usually" | "patchy";
  /** During a segment someone wins: whoever won it, alone or in the winning group, can't have it. */
  exceptWinners?: boolean;
  /** How often it comes up, by the show's own habit. */
  happens?: Happens;
  /** Its name in two or three words, a stats column's head (research writes it; docs/PLAN-player-stats.md 1.4). */
  short?: string;
  /** G1 part 4, a season's added moment (formats/added-moments.js): the first episode research asks it about (yes or no, research's). */
  addedFrom?: number;
  /** A couch's own moment (answeredBy 'league') our AI looks up from this episode on; a person's answer stands over it (own-looks.ts). */
  aiFrom?: number;
  /** A talk show's moment that can be about one of the cast: research says which, if one (the night scores it either way). */
  who?: "optional";
}

/** How research asks one question: its own words, whether a yes needs a source, or (with a type) a question asked besides;
 *  and how its answer reads to a reviewer (a template of it, research-review.js), and when that's said. */
export interface RulebookQuestion {
  words?: string;
  needsSource?: boolean;
  type?: "answer" | "string" | "integer";
  of?: "person" | "episode";
  note?: string | false;
  sentence?: string | false;
  shown?: Record<string, unknown>;
}

/** One of research's checks, by its id (rulebook-compile.js): its own words or condition for one the compiler makes from the
 *  blocks, off, or one of the rulebook's own (a condition on one person's answers, and its words). */
export interface RulebookCheck {
  words?: string;
  when?: Record<string, unknown>;
  set?: Record<string, string | number | null>;
  off?: boolean;
}

export interface RulebookBlocks {
  schema: 1;
  kind: RulebookKind;
  /** A series' starting point. */
  start?: "reality" | "scripted";
  show?: string;
  tagline?: string;
  premise?: string;
  /** What one part of the season is called (a sport's race), and the rundown's own heading ("Each leg"). */
  parts?: { singular: string; plural: string; label?: string };
  /** The format id these blocks were read back from (rulebook-from-format.js). */
  derivedFrom?: string;
  cast: {
    unit: "people" | "pairs" | "panel";
    singular: string;
    plural: string;
    usualSize?: number;
    groups: null | RulebookGroups;
    /** The one who's with each of them and isn't playing for themselves (a dancer's pro): what the show calls them. Who it is, is that person's own
     *  (season_cast.bio.partner). */
    partner?: { singular: string };
    /** What else the show itself sorts its people by (docs/PLAN-cast-properties.md). */
    properties?: RulebookCastProperty[];
  };
  season: {
    phases: RulebookPhase[];
    finale?: {
      decidedBy: "juryVote" | "judges" | "viewersVote" | "castVote" | "lastStanding" | "firstToFinish" | "mostPoints" | "groupWins" | "nobody";
      finalists?: number;
      summary?: string;
      momentsOff?: string[];
    } | null;
  };
  segments: RulebookSegment[];
  waysOut: RulebookWayOut[];
  twists?: RulebookTwist[];
  customMoments?: RulebookCustomMoment[];
  /** A story's: up to five things it's known for that whoever's watching can count by eye ("Used magic"). Never researched, never a moment (story-moments.js; fun-counts.js picks them). */
  watchFor?: { id: string; label: string; kind?: "signature" | "habit" | "line" }[];
  points?: Record<string, Points>;
  /** off: a couch's own copy doesn't count it (Make it ours). */
  momentNotes?: Record<string, { reliability?: "reliable" | "usually" | "patchy"; answeredBy?: "research" | "league"; off?: boolean; tags?: MomentTag[]; short?: string; /** Its points were chosen by a person: no pricing of ours moves them. */ fixed?: true }>;
  /** How research asks: the search hint's lines, and each question by the blocks' own key. */
  research?: { searchHint?: string[]; questions?: Record<string, RulebookQuestion>; checks?: Record<string, RulebookCheck> };
  leftOut?: string[];
  /** Only ever in memory, never saved: a game on a story made when its rules had more than recaps can be trusted with, read whole (story-moments.js). */
  everything?: true;
}

/** One thing a show sorts its people by, in its own words: Below Deck's department, a job inside it, The Challenge's status. */
export interface RulebookCastProperty {
  /** Stable camelCase id: a game's rule and a person's value (season_cast.props) name it. */
  key: string;
  name: string;
  /** What more than one are called; made from the name when left out. */
  plural?: string;
  /** The values it can take, or null for free text in the show's words (a job title). */
  values: string[] | null;
  changes: "never" | "sometimes";
  /** The one shown under a person's name (one per rulebook). */
  main?: true;
  /** A property it sits inside (a job inside a department): that one's key. */
  of?: string;
  /** A value that also counts as others, for rules and filters (Gender's Nonbinary as a man or a woman). */
  flex?: Record<string, string[]>;
  /** A value's word for more than one, where it isn't the value itself (Gender's Men, Women): "Needs: 2 Men". */
  plurals?: Record<string, string>;
}

/**
 * Ties a rulebook's moments to what leagues have recorded: moment id -> legacy event id, way out id -> exit method, and a
 * question the blocks build -> the key stored research answers use.
 */
export interface RulebookAliases {
  events: Record<string, string>;
  exits: Record<string, string>;
  questions?: Record<string, string>;
}

/** [stored value, label people see, help]. */
export type Option = [string, string, string];

export interface KindInfo {
  name: string;
  blurb: string;
  like: string;
  /** Each block's heading; null where the kind hides it. */
  labels: Record<BlockKey, string | null>;
  part: [string, string];
  /** Where results come from by default, in a sentence. */
  results: string;
  /** The season games that fit, as GAME_LABELS keys. */
  games: string[];
}

export interface BlocksProblem {
  /** The row and field: "segments[tribalCouncil].voters". */
  at: string;
  message: string;
}

export const SCHEMA_VERSION: 1;
export const OPT: Record<string, Option[]>;
export const KINDS: Record<RulebookKind, KindInfo>;
export const BLOCKS: BlockKey[];
export const GAME_LABELS: Record<string, string>;
export const DECIDED_TAG: Record<RulebookSegment["decidedBy"], string>;
export const QUESTIONS: Record<string, Record<string, string>>;
export const TWIST_FIELDS: Record<string, Record<string, string | [string]>>;
export function labelOf(key: string, value: unknown): string;
export function helpOf(key: string, value: unknown): string;
export function valuesOf(key: string): string[];
export function optionsFor(key: string, blocks: RulebookBlocks): Option[];
export function partWord(blocks: Partial<RulebookBlocks> | null | undefined): { singular: string; plural: string };
export function blockLabel(blocks: Partial<RulebookBlocks> | null | undefined, block: BlockKey): string | null;
export function blocksProblems(blocks: unknown): BlocksProblem[];
export function kindOf(blocks: Partial<RulebookBlocks> | null | undefined): RulebookKind;
export function camelId(label: string): string;
export function cap(s: string): string;
export function pluralOf(word: string): string;
/** The kinds of groups a season has, in the order it has them: what they start in, then each phase's of its own. */
export function groupKinds(blocks: Partial<RulebookBlocks> | null | undefined): RulebookGroups[];
/** Whether groups take part in a segment decided by a result: it builds a group's win. */
export function hasGroupWin(segment: Partial<RulebookSegment> | null | undefined, blocks: Partial<RulebookBlocks> | null | undefined): boolean;
/** Whether a segment has a winner: it builds "Won the <segment>". */
export function winsOf(segment: Partial<RulebookSegment> | null | undefined): boolean;
/** The optional refinements an item can carry (groupWin, places, skippedBy, winnerToo, cancelled, away, exceptWinners, picks,
 *  replaced, oneMember, onWhom, who, pickedBy). */
export const REFINEMENTS: string[];
/** Takes out, in place, each refinement that doesn't go with its item; the item stays. */
export function dropMisfitRefinements(blocks: unknown): { dropped: BlocksProblem[]; problems: BlocksProblem[] };
/** A rulebook's cast properties ([] for none). */
export function castProperties(blocks: Partial<RulebookBlocks> | null | undefined): RulebookCastProperty[];
/** The property shown under a name: the one marked main, else the first; null with none. */
export function mainProperty(blocks: Partial<RulebookBlocks> | null | undefined): RulebookCastProperty | null;
/** "Departments": a property's own plural, else made from its name. */
export function propertyPlural(prop: Partial<RulebookCastProperty> | null | undefined): string;
/** What a property's words say it is that a property may never be ("ethnicity", "age"), or null. */
export function forbiddenPropertyKind(prop: unknown): string | null;
export const RESERVED_PROPERTY_KEYS: string[];
/** Values that only say nobody knows ("not stated"): never a value, left empty. */
export const NOT_STATED: string[];
/** Gender, the property every season has (the user, 2026-11-16). */
export const GENDER_PROPERTY: RulebookCastProperty;
/** A season's properties: its rulebook's, then Gender unless the rulebook has its own. */
export function withGender(props: RulebookCastProperty[]): RulebookCastProperty[];
/** Whether someone whose value is `has` counts as `wanted`: the same value, or one that flexes to it. */
export function propertyMatches(prop: { flex?: Record<string, string[]> | null } | null | undefined, has: string | null | undefined, wanted: string): boolean;
