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
/** Most in a friends' room; past it is the audience. */
export const FULL = 25;
export const SAY_EVERY_MS = 5_000;
export const UNDO_MS = 10_000;
export const TALL = 5;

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
  animal: string;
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
  /** When it reached the room. */
  t: number;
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
  /** When it starts, on every phone (a moment still to come while it counts down). */
  started: number | null;
  ended: number | null;
  /** Played back: the plays run from `from`, and reach the next question (or the end) at `next`; `skip`: hurried on from then. */
  run?: { from: number; next: number | null; k: number; of: number; skip?: number; list: { body: Body; after: number; quick: number }[] };
}
export interface Asker {
  id: string;
  name: string;
  animal: string;
  colour: string;
  /** New here; one of a lot from one connection; taken out before. */
  why: "new" | "many" | "back";
}

/** Phone to room. */
export type In =
  | { k: "join"; key: string; name: string; animal: string; colour: string; auto?: boolean }
  | { k: "start"; list?: { body: Body; after: number; quick: number }[]; tail?: number }
  | { k: "q"; body: Body; first?: boolean }
  | { k: "a"; q: string; a: string; b: number }
  | { k: "say"; x: string }
  | { k: "up"; who: string }
  | { k: "down" }
  | { k: "away"; on: boolean }
  | { k: "behind"; s: number }
  | { k: "set"; door?: Door; type?: boolean; climb?: boolean }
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
export type No = "name-taken" | "name-host" | "name-word" | "full" | "shut" | "over" | "wait" | "word" | "soon" | "lots" | "link" | "vote-soon" | "vote-few" | "vote-kept" | "not-now";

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
  host: { name: string; animal: string; colour: string };
  game: GameOn;
  here: number;
  door: Door;
  full: boolean;
  started: boolean;
}

/** Why a socket was closed for good (the rest are tried again). */
export const CLOSED = { elsewhere: 4001, over: 4002, lots: 4003, none: 4004 } as const;
