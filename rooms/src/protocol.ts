// What a phone and its room say to each other (docs/PLAN-guests.md, "How it runs"). Types and a few numbers, nothing that runs: the page
// (src/play/room) and the room (room.ts) both read it. A room is a clock and a notebook: it stamps what arrives, and never says what came of it.

/** Four letters of eighteen: no vowel, nor what looks like another (S and 5, V and U, Y and a vowel). About 104,000, never three the same. */
export const LETTERS = "BCDFGHJKLMNPQRTWXZ";
export const NAME_MAX = 15;
export const TEXT_MAX = 140;
/** How long a question's open, live and played back: played back nothing's hurrying anyone, and it shuts once everyone's in. */
export const ASK_MS = { live: 25_000, back: 30_000 };
/** The last word stands this long once everyone's in, so it can still be changed. */
export const SETTLED_MS = 1_800;
/** From Start it to the first of it, on every phone at once. */
export const COUNT_MS = 3_600;
/** The furthest behind a television can be and still answer in its own time. */
export const BEHIND_MAX = 60;
/** An answer tapped in time with no signal counts this long after its question shut, from a phone whose connection was down as it did (the user,
 *  2026-12-23: "so brief disconnections like this don't ruin their experience"). */
export const LATE_MS = 5 * 60_000;
/** Two questions this near each other are at the same break, as every phone has it (src/lib/sports/call-prompt.ts SAME_BREAK_MS). */
export const SAME_BREAK_MS = 4 * 60_000;
/** Most in a friends' room; past it is the audience. */
export const FULL = 25;
export const SAY_EVERY_MS = 5_000;
/** Past a friends' room's size, somebody who goes on typing waits twice as long each time past their second line in four minutes, up to two minutes:
 *  with a hundred in, six people typing as fast as they were let was all anybody could read (2026-12-24). Friends are never slowed. */
export const CROWD = { from: 26, lines: 2, within: 4 * 60_000, most: 2 * 60_000, votes: 2 * 60_000 };
/** How many have to say somebody goes, of everyone who could answer: more than half of a friends' room, never fewer than three. In a crowd most never
 *  answer, so it's a quarter of it, and more of them than said keep. */
export const needsOf = (of: number) => (of < CROWD.from ? Math.max(3, Math.floor(of / 2) + 1) : Math.max(13, Math.ceil(of / 4)));
export const UNDO_MS = 10_000;
export const TALL = 5;

/** The lobby's trivia: a question's time, everyone's run to their answers, and how long the answer's up. */
export const QUIZ = { ask: 12_000, settle: 350, over: 4_300, first: 3_500, most: 40 };
/** Trivia waits for whoever's only just come to tap one, this long. */
export const JUST_MS = 3 * QUIZ.ask;
/** Trivia at half-time, on the game's own card (docs/design-round/halftime-trivia.md): how many in a round, how many more a phone names in case some can't
 *  be asked, and the fewest there's a round of; how long one can be answered, everyone's answers, which it was, and then nothing but the talk, with never
 *  two inside `every`; the card that starts a round, and the one its crown's handed over on. The room holds a round back: `wait` from when enough phones
 *  have said it's half-time, for the half's own question to have come up, and `after` that one's shut on everybody's. */
export const HALF = { round: 10, spare: 4, least: 3, ask: 15_000, closed: 1_800, told: 4_700, gap: 6_000, every: 20_000, title: 6_000, crown: 7_000, wait: 12_000, after: 8_000 };
/** Trivia's run to the two answers: over in this long whoever took how long over it, a hop across, and the stage to themselves for whoever's last. */
const RUN = { most: 3_500, hop: 460, alone: 520, first: 600 };
/** When each sets off (ms after it's up), from how long they took to tap, soonest first. As far apart as they really were: at full speed where the
 *  slowest took three seconds or less, squeezed to fit where they took longer. Nobody watches a still pile for long, so the first is off within
 *  RUN.first; and the last goes with nobody else moving. */
export function runOf(took: number[]): { at: number[]; whole: number } {
  if (!took.length) return { at: [], whole: 0 };
  const last = took.length - 1;
  const by = Math.min(1, (RUN.most - RUN.hop) / Math.max(1, took[last]));
  const early = Math.max(0, took[0] * by - RUN.first);
  const at = took.map((ms) => ms * by - early);
  if (last) {
    // Two who tapped together still go one after the other at the end; if that's past the time there is, the rest close up for it.
    at[last] = Math.max(at[last], at[last - 1] + RUN.alone);
    const over = at[last] + RUN.hop - RUN.most;
    if (over > 0) {
      at[last] -= over;
      const fit = (at[last] - RUN.alone) / Math.max(1, at[last - 1]);
      for (let i = 0; i < last; i++) at[i] *= Math.min(1, fit);
    }
  }
  return { at: at.map(Math.round), whole: Math.round(at[last]) + RUN.hop };
}

export type Door = "yes" | "ask" | "no";
export interface GameOn {
  event: string;
  league: string;
  mode: "live" | "back";
  /** Away first: "Cowboys", "002a5c". */
  teams: [name: string, colour: string][];
  /** When it starts, or started (ms). */
  starts: number;
}

/** Somebody in the room, as every phone has them. */
export interface Who {
  id: string;
  name: string;
  /** Their face, by its code (src/lib/faces.ts). A room kept since before there were any has somebody without: whoever draws them deals one (link.ts faceOf). */
  face: string;
  /** What a page from before faces draws them as, till none is open. */
  animal?: string;
  colour: string;
  came: number;
  /** Came once it was on. */
  late?: boolean;
  /** Connected; put away; the connection's gone with nothing said; left. Since when. */
  line: "here" | "away" | "lost" | "left";
  since: number;
  /** How far behind their television is, in seconds. */
  behind?: number;
  /** Taken out, and when. Their row in the table stays. */
  out?: number;
  /** The host's turned their typing off. */
  hush?: boolean;
}

/** A question as the phones name it: call-prompt.ts's own, whole. The room keeps it and never reads it. */
export type Body = Record<string, unknown> & { id: string; at: number; text: string };
export interface Said {
  who: string;
  answer: string;
  bet: number;
  /** When it was tapped, by the room's clock: as it reached the room, but for one that was held up. */
  t: number;
  /** Held up by no signal: when it came. */
  late?: number;
}
export interface Call {
  id: string;
  /** Left out of what's sent once it's been given. */
  body: Body;
  /** Opened, and when it shut for whoever isn't behind. */
  t: number;
  closes: number;
  shut?: boolean;
  /** The one asked as it started. */
  first?: boolean;
  /** Who's answered so far (never what), then what everyone said. */
  in: string[];
  said?: Said[];
}
export interface Line {
  id: number;
  who: string;
  text: string;
  t: number;
  /** How far behind whoever said it was. */
  b?: number;
  /** Before it started. */
  lobby?: boolean;
}
export interface Vote {
  who: string;
  by: string;
  /** The line it was asked from. */
  about?: string;
  t: number;
  ends: number;
  needs: number;
  of: number;
  /** Whether you're one who can answer. */
  you?: boolean;
  /** How it went, and when. */
  came?: "out" | "kept";
  done?: number;
  yes?: number;
}
export interface Meta {
  code: string;
  host: string;
  /** The host's connection's gone: whoever can start it instead. */
  keys: string | null;
  game: GameOn;
  door: Door;
  /** New people can type. */
  type: boolean;
  /** Nobody can: the word filter isn't running. */
  mute?: boolean;
  climb: boolean;
  /** The lobby's trivia is on. */
  quiz: boolean;
  /** How many it holds, where that isn't FULL. */
  holds?: number;
  /** When it starts, on every phone (a moment still to come while it counts down). */
  started: number | null;
  ended: number | null;
  /** Played back: the plays run from `from`, and reach the next question (or the end) at `next`; `skip`: hurried on from then. */
  run?: { from: number; next: number | null; k: number; of: number; skip?: number; list: { body: Body; after: number; quick: number }[] };
}
/** A round at half-time: from which question, how many of them, when it was called, and when it's over (known as the last of them shuts). */
export interface Round {
  k: number;
  of: number;
  t: number;
  over?: number;
}
export interface Quiz {
  /** Which they are, by what each is about: the phones write them out. Given once, and again as a round's called at half-time. */
  ids: string[];
  /** The one that's up, or was. */
  k: number;
  t: number;
  closes: number;
  /** When it shut. */
  shut?: number;
  /** Who's tapped, never what. */
  in: string[];
  /** What everyone said to each that's shut, and how long into it. */
  said: Record<number, [who: string, a: 0 | 1, ms: number][]>;
  /** Nobody's tapped for three of them: it waits to be asked for. */
  rest?: boolean;
  rounds?: Round[];
  /** When each of theirs opened: which of them count is each phone's to say, by its own plays (src/play/room/half.ts). */
  at?: Record<number, number>;
  /** Who'd have another round, and how many it takes. */
  want?: { who: string[]; needs: number } | null;
}
export interface Asker {
  id: string;
  name: string;
  face: string;
  animal?: string;
  colour: string;
  /** New here; one of a lot from one connection; taken out before. */
  why: "new" | "many" | "back";
}

/** Phone to room. */
export type In =
  | { k: "join"; key: string; name: string; /** A page from before faces sends an animal in its place. */ face?: string; animal?: string; colour: string; auto?: boolean }
  | { k: "start"; list?: { body: Body; after: number; quick: number }[]; tail?: number }
  | { k: "q"; body: Body; first?: boolean }
  | { k: "a"; q: string; a: string; b: number; /** When it was tapped, by the room's clock: read only where the connection was down. */ at?: number }
  | { k: "say"; x: string }
  | { k: "up"; who: string }
  | { k: "down" }
  | { k: "away"; on: boolean }
  | { k: "behind"; s: number }
  | { k: "set"; door?: Door; type?: boolean; climb?: boolean; quiz?: boolean }
  | { k: "quiz"; ids: string[] }
  | { k: "t"; n: number; a: 0 | 1 }
  | { k: "more" }
  /** This phone's own plays have got to half-time, or somebody's tapped Another round: what it would ask. `n`: how many rounds there've been, so that
   *  what's said about one isn't taken for the next. */
  | { k: "half"; n: number; ids: string[] }
  | { k: "out"; who: string[] }
  | { k: "undo" }
  | { k: "hush"; who: string; on: boolean }
  | { k: "let"; who: string; yes: boolean }
  | { k: "ask" }
  | { k: "vote"; who: string; line?: number }
  | { k: "ballot"; out: boolean }
  | { k: "skip" }
  | { k: "end" }
  | { k: "leave" };

/** Why something didn't go. */
export type No = "name-taken" | "name-host" | "name-word" | "full" | "shut" | "over" | "wait" | "word" | "soon" | "again" | "lots" | "link" | "vote-soon" | "vote-few" | "vote-kept" | "not-now";

/** Room to phone: what's changed, each thing whole, so the same one twice does nothing. `all`: everything, in place of what was had. */
export interface Out {
  now: number;
  all?: boolean;
  me?: string;
  /** Your number here: what you've left to type. */
  who?: Who[];
  calls?: Call[];
  lines?: Line[];
  meta?: Partial<Meta>;
  on?: Record<string, string>;
  vote?: Vote | null;
  quiz?: Partial<Quiz>;
  /** The host's: who's at the door, and whether the last removal can be taken back. */
  asks?: Asker[];
  undo?: { who: string[]; until: number } | null;
  no?: { k: In["k"]; why: No; wait?: number };
  /** Yours alone: waiting for the host, or taken out. */
  you?: { at: "in" | "asking" | "refused" | "out"; by?: "host" | "vote"; asked?: boolean; no?: boolean; host?: string };
}

/** What four letters find, before anyone's joined: whose it is, what's on and how many, and nobody else's name. */
export interface Found {
  code: string;
  host: { name: string; face: string; animal?: string; colour: string };
  game: GameOn;
  here: number;
  door: Door;
  full: boolean;
  started: boolean;
}

/** Why a socket was closed for good (the rest are tried again). */
export const CLOSED = { elsewhere: 4001, over: 4002, lots: 4003, none: 4004 } as const;
