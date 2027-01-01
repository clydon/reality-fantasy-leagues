// What a phone and its room say to each other (docs/PLAN-guests.md, "How it runs"). Types and a few numbers, nothing that runs: the page
// (src/play/room) and the room (room.ts) both read it. A room is a clock and a notebook: it stamps what arrives, and never says what came of it.

/** Four letters of eighteen: no vowel, nor what looks like another (S and 5, V and U, Y and a vowel). About 104,000, never three the same. */
export const LETTERS = "BCDFGHJKLMNPQRTWXZ";
export const NAME_MAX = 15;
export const TEXT_MAX = 140;
/** How long a question's open, live and played back: played back nothing's hurrying anyone, and it shuts once everyone's in. Live it was 25 seconds till 2026-12-27 ("We need some extra time to
 *  answer. A minute is probably fine"); a phone has it from the room (Call.whole), and from a room that doesn't say, it's what it was (ASK_WAS_MS). An answer that comes after the snap that settles
 *  it is given back, by every phone for itself (src/lib/sports/call-fair.ts): the room can't tell. */
export const ASK_MS = { live: 60_000, back: 30_000 };
export const ASK_WAS_MS = 25_000;
/** Played back, it shuts this long after the last touch once everyone's in: time for another chip. It was 1.8 seconds while one tap said how much. Live, nothing shuts one but its own minute (the
 *  user, 2026-12-31: "The window should close when it's set to"): the ads are on, and whoever's in can still change theirs. */
export const SETTLED_MS = 4_000;
/** What can be put on a question, held to by the room: a whole number, to twice the biggest of the chips it says it has, and to 40 where it says nothing (a page from before they added up asks
 *  those). Never more than `all`, whatever it says. The chips themselves are src/lib/sports/call-points.ts's. */
export const BET = { all: 80, was: 40 };
/** What an answer was before it was changed, with this on the end of it: a chip at a time is a change each, and forty's as many as are kept. Past that one goes from the middle, never the first of
 *  them: whoever's seen the snap can't tap what they'd said before it off the end, and have it count for nothing. */
export const changed = <T extends [answer: string, bet: number | null, t: number]>(was: T[] | undefined, x: T): T[] => ((a) => (a.length > 40 ? [...a.slice(0, 20), ...a.slice(21)] : a))([...(was ?? []), x]);
/** The page that asks a question at every ad break, and has the quick ones (src/lib/sports/quick.ts). Each phone says which it is as it comes in (In `v`), and everybody's told (Who.v): where somebody in a
 *  private room has an older one, the rest ask what theirs can (PACED), and it's one night for all of them. */
export const PAGE = 3;
/** The first of them that could be asked at every ad break; and the first that knows of questions people ask for, and whose (`want`). */
export const PACED = 2;
export const ASKS = 3;
/** From Start it to the first of it, on every phone at once. */
export const COUNT_MS = 3_600;
/** The furthest behind a television can be and still answer in its own time. */
export const BEHIND_MAX = 60;
/** An answer tapped in time with no signal counts this long after its question shut, from a phone whose connection was down as it did (the user,
 *  2026-12-23: "so brief disconnections like this don't ruin their experience"). */
export const LATE_MS = 5 * 60_000;
/** Two questions this near each other are at the same break, as every phone has it (src/lib/sports/call-prompt.ts SAME_BREAK_MS). */
export const SAME_BREAK_MS = 4 * 60_000;
/** A public lobby (docs/PLAN-guests.md, "The public lobby"): one room of a game on tonight, made as the first person joins it, with no host. How many the page puts in it, and how many times
 *  that it holds of whoever comes by its letters (the user, 2026-12-27: "allow the lobby capacity to grow up to double only if they join by code"); how many come in from one connection (a family on one couch, a bar), past `quick` of them one every `pace`, and from one
 *  provider's corner of the net (an IPv6 /48); how long after a question's shut an answer tapped before it still counts; how long a seat's kept
 *  for a phone that's been given it and is on its way; how many questions gone by without somebody give their place in the count up; how long
 *  somebody's lost before they've left; the most it ever keeps, whoever counts; how long the talk goes on after the final; and what no
 *  game's over inside of. */
export const LOBBY = { holds: 100, letters: 2, house: 8, quick: 3, pace: 4_000, net: 40, late: 10_000, hold: 60_000, idle: 3, gone: 10 * 60_000, most: 160, ever: 400, lone: 45_000, after: 60 * 60_000, whole: 2 * 3_600_000 };
/** What a lobby's called: never four letters, and nobody guesses one. Its letters (Meta.letters) are only a way to be given a seat in it. */
export const isLobby = (id: string) => /^[a-z0-9]{14}$/.test(id);
/** How many have to say something's so before a lobby does it, where one stranger's word is nobody's: itself alone, two, then one in ten. */
export const enoughOf = (here: number) => (here < 2 ? 1 : Math.max(2, Math.ceil(here / 10)));
/** Trouble among strangers: this many lines the filter stopped and nobody hears them for the night; how many different people it takes to have somebody
 *  silenced, and how long they've to have been there (or there before them); how far apart one person's reactions are, and the most of them. */
export const TROUBLE = { strikes: 3, least: 3, of: 10, been: 10 * 60_000, cheer: 3_000, cheers: 60 };
export const reportsOf = (here: number) => Math.max(TROUBLE.least, Math.ceil(here / TROUBLE.of));
/** What can be played along with (docs/PLAN-guests.md, "Playing along"): what each pick is, which the room keeps, and never says who's right. */
export const ALONG = ["few", "winner", "three", "td", "squares"] as const;
export type Along = (typeof ALONG)[number];
/** Somebody's pick, and when it reached the room. */
export interface Picked {
  x: string[];
  t: number;
}
export interface Picks {
  /** How many are in each. */
  in: Partial<Record<Along, number>>;
  /** Your own. */
  mine?: Partial<Record<Along, string[]>>;
  /** Whose square is whose, by its number (0 to 99): a taken one has to be seen. */
  squares?: Record<number, string>;
  /** Everybody's, once it's begun; and what the squares' numbers are drawn from, which nobody has till then. */
  all?: Partial<Record<Along, Record<string, Picked>>>;
  seed?: string;
}
/** What somebody on a team's subreddit said about a play: our server's to pick (src/lib/server/lobby-reddit.ts), the room's to pass on. */
export interface Reddit {
  /** Whose subreddit, by ESPN's number for the team, and its name. */
  team: string;
  sub: string;
  text: string;
  /** When it was said (ms). */
  at: number;
  /** Too few had upvoted it when it was picked for it to be one of the best (lobby-reddit.ts LIKED): a phone that's asked for the best ones leaves it out. Not said is that they had, which is what a room or
   *  a server from before this (2026-12-26) comes to. */
  unliked?: true;
}
/** Beside what's hung on a play there's the fans' own stream, each at its own moment, for whoever's asked for All (Out.fans). The newest of it that are kept: four minutes of one every four
 *  seconds. A room or a page from before it (2026-12-26) has none, and is as it was. */
export const STREAM = 60;
/** With this many lines from people since the play, there's no need of anybody else's: only a score still has one. */
export const TALKING = 8;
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

/** The lobby's trivia: a question's time, and everyone's run to their answers. Then how the two compare is up (src/play/room/compare.tsx) for `stay` times what the question
 *  was, never under `least` nor over `longest`, or till everybody playing has tapped Next: then it folds away (`fold`) and the next one's up. (The user, 2026-12-27: "The
 *  questions move too fast.") */
export const QUIZ = { ask: 24_000, settle: 350, stay: 1.5, least: 8_000, longest: 36_000, fold: 450, first: 3_500, most: 40, ever: 120 };
/** Trivia waits for whoever's only just come to tap one, this long. */
export const JUST_MS = 36_000;
/** With fewer than this in a public lobby, a computer's in each place nobody has, and they run to an answer too: every phone draws them, and the room only leaves them the time. */
export const SEATS = 5;
/** Trivia at half-time, on the game's own card (docs/design-round/halftime-trivia.md): how many in a round, how many more a phone names in case some can't
 *  be asked, and the fewest there's a round of; how long one can be answered, everyone's answers, which it was, and then nothing but the talk, with never
 *  two inside `every`; the card that starts a round, and the one its crown's handed over on. The room holds a round back: `wait` from when enough phones
 *  have said it's half-time, for the half's own question to have come up, and `after` that one's shut on everybody's. */
export const HALF = { round: 10, spare: 4, least: 3, ask: 15_000, closed: 1_800, told: 4_700, gap: 6_000, every: 20_000, title: 6_000, crown: 7_000, wait: 12_000, after: 8_000 };
/** Trivia's run to the two answers: over in this long whoever took how long over it, a hop across, and the stage to themselves for whoever's last. */
export const RUN = { most: 3_500, hop: 460, alone: 520, first: 600 };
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
  /** Nobody's to be told they came ("Riley joined", src/play/room/joined.ts). Said to everybody but them. */
  still?: true;
  /** Which page they have open (PAGE). Not there for one from before it was said. */
  v?: number;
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
  /** How far behind their television was (seconds), as they'd said before it was asked: what they'd seen by `t`. */
  b?: number;
  /** What they'd said before they changed it, the first first: an answer changed once the ball's been snapped is the one it was changed from. */
  was?: [answer: string, bet: number, t: number][];
}
/** Why a question's stopped making sense, as the phones make it out from their own plays (src/lib/sports/call-fair.ts). */
export const OFF_WHY = ["hurt", "back", "none", "late"] as const;
/** Whoever's asking. Friends are told who, whoever's turn it was first. In a public room nobody is: how many, and where that's three or more a few of their faces, as on the chips. */
export interface Askers {
  n: number;
  who?: string[];
  some?: string[];
}
/** One that somebody's waiting to ask (docs/design-round/football-questions-spec.md, section 4): a kind of question, and for some a player, by ESPN's number. Nothing else of it is anybody's to send,
 *  and nothing in it can be read. Its place in the line is every phone's to work out (src/lib/sports/ask-line.ts `inOrder`). */
export interface Wanted extends Askers {
  id: string;
  kind: string;
  man?: string;
  /** When it was asked for, and the place that gave it: how many of everybody who's waiting have gone longer. Never the time itself, which would be somebody's. */
  turns: [asked: number, since: number][];
}
/** What's yours of it, and only you're told: the one you're waiting on, the questions that were yours, and which of those weren't the one you picked, since it didn't fit. */
export interface Yours {
  id?: string;
  calls: string[];
  swapped: string[];
}
export interface Call {
  id: string;
  /** Left out of what's sent once it's been given. */
  body: Body;
  /** Whose it is, where it's somebody's and not ours. The room says so, and no phone can. */
  by?: Askers;
  /** Opened, and when it shut for whoever isn't behind. */
  t: number;
  closes: number;
  /** When it shuts whoever's in. A room from before the minute (2026-12-27) doesn't say. */
  whole?: number;
  shut?: boolean;
  /** Called off, by enough of the phones: it's shut, and the next break's can come at once. What that does to anybody's points each phone says for itself. */
  off?: (typeof OFF_WHY)[number];
  /** The one asked as it started. */
  first?: boolean;
  /** Who's answered so far, then what everyone said. */
  in: string[];
  said?: Said[];
  /** While it's open, what's been said since a phone was last told (all of it, to somebody who's just come in): their chips land as they put them down (the user, 2026-12-27). Under a name of its
   *  own: a page from before it has everybody's answers from `said`, as it shuts, and takes one with `said` for over. A room from before it never sends any, and they all land as it shuts. */
  yet?: Said[];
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
  /** Open to anybody: no host, and it starts itself. */
  public?: true;
  /** A public one's four letters, for somebody to send. None from before there were any (2026-12-27). */
  letters?: string;
  /** A private room on a live game that can be told what Reddit makes of it. Not said by one from before it could: the page has no button for it there. */
  fans?: true;
  /** People can ask for a question here: on a live game. Not said by a room from before they could (2027-01-01), and the page has no button for it there. */
  asks?: true;
  /** Its game's over, and this is when it closes. */
  closes?: number;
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
  /** The lobby's: when the next one's up, once this one's shut (the answer folds away just before), and who's tapped Next. No room from before 2026-12-27 says either. */
  until?: number | null;
  go?: string[];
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

/** How much of Reddit a phone in a private room is asking for: none; what enough of its fans have upvoted; one a play; and their own stream too (src/play/room/fans.ts). */
export type Fan = 0 | 1 | 2 | 3;
/** What a private room asks for of it is good for `stays`, and asked again with this much of that left (`renew`), so one that fell over is forgotten; somebody whose phone's been put away counts
 *  for `away`, in case they're only getting a drink. */
export const FANS = { stays: 45 * 60_000, renew: 15 * 60_000, away: 10 * 60_000 };
/** What the front desk's told of it: how much, and till when. */
export interface Want {
  level: Exclude<Fan, 0>;
  till: number;
}

/** Phone to room. */
export type In =
  | { k: "join"; key: string; name: string; /** A page from before faces sends an animal in its place. */ face?: string; animal?: string; colour: string; auto?: boolean; /** A private room's: what this phone's asking for of Reddit. */ fans?: Fan; /** A phone of whoever runs the site: nobody's told it came (worker.ts `tellCame`). */ own?: true; /** Which page this is (PAGE). */ v?: number }
  /** The host's; in a public lobby, anybody's: their plays say the game's begun. */
  | { k: "start"; list?: { body: Body; after: number; quick: number }[]; tail?: number }
  | { k: "q"; body: Body; first?: boolean; /** Which of the line it's taken from (Wanted.id), where it is. */ want?: string }
  /** Waiting to ask one: this kind, about him; in place of the one they were waiting on. And not any more. */
  | { k: "want"; kind: string; man?: string }
  | { k: "unwant" }
  | { k: "a"; q: string; a: string; b: number; /** When it was tapped, by the room's clock: read only where the connection was down. */ at?: number }
  /** This phone's plays say that one makes no sense any more. A room from before it takes no notice, and the next question waits its four minutes there. */
  | { k: "off"; q: string; why: (typeof OFF_WHY)[number] }
  /** `tap`: it's the emoji somebody's just tapped, and nothing they typed (night.ts keeps those, and no line anybody wrote). A room from before it takes it for a line like any other, which it is. */
  | { k: "say"; x: string; tap?: true }
  /** Whoever this is, nothing they do tonight is in what's kept of how it was played (night.ts). It says no more than that, not whose choice it was nor whether they're signed in, and nobody else is told. */
  | { k: "apart" }
  | { k: "up"; who: string }
  | { k: "down" }
  | { k: "away"; on: boolean }
  | { k: "behind"; s: number }
  /** That, changed. */
  | { k: "fans"; on: Fan }
  | { k: "set"; door?: Door; type?: boolean; climb?: boolean; quiz?: boolean }
  | { k: "quiz"; ids: string[] }
  | { k: "t"; n: number; a: 0 | 1 }
  /** Done with the answer: on to the next, once everybody playing is. */
  | { k: "next"; n: number }
  /** Another face, and another name with it, before it starts. `auto`: no name, so the room's own for them. It's answered with who they are now, or why not. */
  | { k: "me"; name: string; face: string; colour: string; auto?: boolean }
  | { k: "more"; /** What to ask, where all there was has been asked (questions by what each is about, as the first ones were). */ ids?: string[] }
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
  | { k: "leave" }
  /** In on something to play along with, changed, or out of it (`x` empty). A square: its number, or "deal". */
  | { k: "pick"; g: Along; x: string[] }
  /** A reaction to a play: a cheer, a laugh, an ouch. No page has sent one since 2026-12-26 (the emoji are lines of the talk); it's taken quietly from one somebody's had open since before. */
  | { k: "cheer"; p: string; e: 0 | 1 | 2 }
  /** In a public lobby, that somebody shouldn't be in it, and the line of theirs it's about. */
  | { k: "report"; who: string; line?: number }
  /** A public lobby's: this phone's plays say the game's over. */
  | { k: "final" };

/** Why something didn't go. */
export type No = "house" | "name-taken" | "name-host" | "name-word" | "full" | "shut" | "over" | "wait" | "word" | "soon" | "again" | "lots" | "link" | "vote-soon" | "vote-few" | "vote-kept" | "not-now";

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
  /** The whole line, first first, whenever any of it's changed. */
  wants?: Wanted[];
  yours?: Yours;
  picks?: Picks;
  /** Who's reacted to which plays, each of those that's changed whole. */
  cheers?: Record<string, [who: string, e: 0 | 1 | 2][]>;
  /** What Reddit made of a play, one or two of them, by its number. */
  reddit?: Record<string, Reddit[]>;
  /** What's new of the fans' own stream, once a look of our server's and never one at a time. */
  fans?: Reddit[];
  /** Lines that have been taken back. */
  gone?: number[];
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

/** What four letters find where they're a public lobby's: the game, how many, a few of their faces, and nobody's name. Said only to a page that asks for it (`?open=1`): one from before
 *  there were any wouldn't know what it was. */
export interface FoundOpen {
  code: string;
  public: true;
  game: GameOn;
  here: number;
  faces: [face: string, colour: string][];
  /** Even by its letters. */
  full: boolean;
  started: boolean;
  /** It's finished, and nobody's let in: said for a while after, since a link's tapped days later. */
  over?: true;
}

/** The public lobbies, as the door has them: whether there are any, whether tonight's are used up, and who's in the one you'd be put in, a game each. */
export interface Lobbies {
  on: boolean;
  full?: boolean;
  /** From 70 on, how much of what they may have today is gone, in hundredths: our own server's to tell whoever runs the site before it's 100. */
  used?: number;
  games: Record<string, { /** Where it isn't football. */ league?: string; n: number; faces: [face: string, colour: string][] }>;
}

// ---- what our own server's told, with its key ----

/** What a public lobby's taken of the day: requests, rows written, and milliseconds awake. */
export interface Spent {
  req: number;
  rows: number;
  ms: number;
}
/** What the front desk's told of trouble: kept for whoever runs the site, with the line and the two before it. */
export interface Note {
  k: "report" | "quiet";
  t: number;
  who: string;
  name: string;
  mark?: string;
  why?: "words" | "reports";
  /** How many different people have said so. */
  by?: number;
  line?: string;
  before?: string[];
}
/** Trouble, as whoever runs the site sees it. */
export interface Trouble extends Note {
  id: string;
  lobby: string;
  event: string;
  /** Taken back at the desk. */
  undone?: number;
  /** Nobody hears them now, whoever or whatever it was that silenced them. */
  silenced?: boolean;
}
export interface Desk {
  on: boolean;
  /** Whether the switch has been touched, or it's only what the settings say. */
  set: boolean;
  /** `n`: playing; `near`: with whoever's only watching. (Not said by the rooms from before it.) `league`: where it isn't football. */
  lobbies: { id: string; letters?: string; event: string; league?: string; teams: string[]; starts: number; n: number; near?: number; full: boolean; opened: number; closes?: number }[];
  /** Newest first. */
  trouble: Trouble[];
  /** How much of what lobbies may have of the day is gone or spoken for, in hundredths. */
  used: number;
  /** OpenAI's read of a line is asked for as well as the filter's (meaning.ts). Not said by the rooms from before it. */
  reads?: boolean;
  /** Only where our server asks which games to read for (`do: "games"`), and never on the desk's own page: those somebody in a private room wants Reddit for. The games and no more: not how many
   *  rooms, nor which, nor who. */
  asks?: string[];
}

/** Why a socket was closed for good (the rest are tried again). */
export const CLOSED = { elsewhere: 4001, over: 4002, lots: 4003, none: 4004 } as const;

/** What our own server's told as somebody comes in (worker.ts `tellCame`, lobbies.ts `came`; it's src/app/api/rooms/came that hears), so whoever runs the site can: which game it is, and never how it's going.
 *  A public lobby's says who and its letters. A friends' room's says only that there's one and how many are in it: `room` is a name for it that nobody can join by, or read its letters from. */
export type CameTo = { event: string; /** Where it isn't football. */ league?: string; teams: string[]; at: number } & ({ open: true; letters?: string } | { open: false; room: string; n: number });
export interface Area {
  region?: string;
  /** Two letters. */
  country?: string;
}
/** `name`: a public lobby's, where it's one that can be said; `area`: and roughly where they are. */
export type Came = CameTo & { name?: string | null; area?: Area };
