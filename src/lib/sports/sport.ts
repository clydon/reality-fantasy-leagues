// Sports as code (docs/PLAN-start-a-game-gpt.md track L, step L1; the details in docs/PLAN-sports-live.md, "The design:
// classes"). A Sport is what a sport *is*: its positions and how they group, its stat keys (each with a label, a short label
// and whether higher or lower is better), its periods, how often its lineups lock, and how ESPN's box score and plays read into
// our shapes. Never what a game is: that's a spec (docs/PLAN-start-a-game-gpt.md, "The game spec"), and a sport's defaults
// (scoring, slots, locks) are default specs stored as data beside it (./defaults/*.json), never `if (sport === ...)` in a
// format.
//
// Pure, and shared by the server, the phone and the tests. Nothing here asks ESPN: the readers take an answer someone already
// has (the phone's poll, the server's cache, a recorded fixture in tests/fixtures/espn/).
//
// The one idea: a game is its plays. Each Play carries its wallclock, period and clock, the people in it and its stat deltas,
// so `reduce(plays, t)` is the box score at any moment t, and the live view, a later watch and the final are one code path
// (`stateAt(t)`). The final box score is the truth: `timeline()` ends a finished game with one more play, the final's
// correction, that makes the plays' box score ESPN's own (a scoring change after the play, a pitcher's win). The proof, per
// sport: for a recorded finished game, the plays alone reduce to ESPN's own box score (tests/sports-*.test.js).
import { ordinal } from "@/lib/game/sports-stats";
import { rateOf } from "@/lib/game/sequence/categories";
import type { CategoryDefs, RateParts } from "@/lib/game/sequence/categories";
import type { SportLeaders } from "./leaders";
import type { ListedPlayer } from "./players-sheet";

export { ordinal };

/** What's better for a stat: more (home runs) or fewer (a pitcher's walks). */
export type Better = "higher" | "lower";

/** How often a sport's lineups lock, like Yahoo's: each day (baseball, basketball, hockey), each week (football), each event
 *  (golf, racing, a fight card). */
export type LockCadence = "daily" | "weekly" | "event";

/** A person's or a team's numbers: stat key to value. */
export type Stats = Record<string, number>;

export interface StatDef {
  /** Unique in the sport: what a spec scores and asks about ({ HR: 5 }, { by: "stat", stat: "PTS" }). */
  key: string;
  /** "Home runs". */
  label: string;
  /** As a column says it: "HR". Two groups can share one ("H" for a hitter's hits and a pitcher's hits allowed). */
  short: string;
  /** A singular noun for a sentence, "5 a home run": the game spec's ctx.stats label. */
  noun: string;
  better: Better;
  /** Which of the sport's stat groups it's in ("batting", "pitching"). */
  group: string;
  /**
   * "count": a whole number that adds, play by play and game by game (it's what plays' deltas carry). "derived": worked out
   * from a game's counts (total bases, innings pitched, a quality start), and over several games, added game by game. "rate":
   * worked out from counts and never added (AVG, ERA: over several games, from their counts added).
   */
  kind: "count" | "derived" | "rate";
  /** How a rate that's a share is said, the sport's own way (lane 6 part 36, the main session: each stat's format here, never a
   *  one-off): "percent" a percentage ("40.9%": FG%, a completion rate, a faceoff share); "average" three places with no leading
   *  zero (".300": baseball's AVG, OBP, SLG, hockey's SV%). Another rate (ERA, yards a carry) as its digits say. */
  shows?: "percent" | "average";
  /** "final": known only once the game is over, from the final box score (a pitcher's win or save); else play by play. */
  known?: "final";
  /** Its value is a place (golf's and racing's POS, a qualifying place): 1 the best, scored only by place (a spec's byPlace). */
  place?: true;
  /** The official scorer's call (an earned run, a run batted in on an error): read from the plays as the rules say, but the
   *  scorer can judge it otherwise, so live it's provisional and the final's correction settles it. */
  judged?: true;
  /** The plays carry only some of it live (the final box score's correction adds the rest: scripts/dev-test/stat-frequency.js's
   *  live share), so a part of the game, decided from its plays, can't count it (docs/PLAN-make-a-game.md step 1). */
  partial?: true;
  /** A derived or rate stat from someone's counts; null when it can't be said (an AVG with no at-bats). */
  of?: (s: Stats) => number | null;
  /** A rate's parts, as data (every rate has them, its `of` made from them: per): its weighted counts over its weighted counts, so
   *  a window of games works it out from their counts added, never an average of each game's (a categories game: L4 part 1b). */
  parts?: RateParts;
}

/** A group of positions that share stats and slots ("Batters", "Pitchers"; "Forwards", "Defense", "Goalies"). */
export interface PositionGroup {
  key: string;
  label: string;
  /** The stat groups its people have lines in. */
  stats: string[];
}

export interface Position {
  /** "SS", "RP". */
  key: string;
  /** "Shortstop", "Relief pitcher". */
  label: string;
  /** Its PositionGroup. */
  group: string;
}

/**
 * A part of a team its players are looked at by (football's offense, defense and special teams: the Players sheet, players-sheet.ts), its
 * places in the order the sport says them: a depth chart's spots ("LT", "KR") and a roster's positions ("OT") alike.
 */
export interface TeamUnit {
  key: string;
  label: string;
  places: string[];
  /** How a place is said on the sheet, where its own letters aren't what people call it: a chart's code ("LILB", an ILB), a job few
   *  know by its letters ("KR", a kick returner). */
  says?: Record<string, string>;
  /** The depth chart alone says who starts here (a game's own list never names a kicker), and one person can hold two of its places
   *  (kicks and punts returned). */
  charted?: true;
}

/** How a team's players read for one game (players-sheet.ts), as the sport says it; what's left out is the general rule's. */
export interface SheetShape {
  /** The parts looked at apart, in order; none: the whole team as one, in `positions`' order. */
  units?: TeamUnit[];
  /** Where who starts comes from: the game's own list, each team's depth chart before it ("list"), or the game's box score ("box":
   *  TeamSport.listed). Left out where nobody says (hockey's). */
  starts?: "list" | "box";
  /** For a sport of one unit, its depth chart's places that say who's expected to start, in order (basketball's PG to C); none of the
   *  rest is read (baseball's pitchers: the chart's first is the rotation's best, not today's). */
  charts?: string[];
  /** Its starters' own word ("Batting order"), else "Starters". */
  startWord?: string;
  /** Position groups listed on their own (hockey's three; baseball's pitchers), `opener` what the one who starts there is called. */
  apart?: { group: string; opener?: string }[];
}

/** A sport's word for a part of its game, and how many make a game before extra time. */
export interface Periods {
  /** "inning", "quarter", "period". */
  word: string;
  plural: string;
  /** How many make a regulation game: 9 innings, 4 quarters, 3 periods. */
  regulation: number;
  /** What comes after them: "extra innings", "overtime". */
  extra: string;
}

/** One moment of a game, as ESPN records it, with what it adds to whose line. */
export interface Play {
  /** ESPN's id for it (the final's correction: "<event>:final"). */
  id: string;
  /**
   * When it became known: ESPN's wallclock (ISO 8601), but never before the play before it (inOrder), since ESPN stamps a
   * change made between innings with when it was made, before the inning's own start. Null only when nothing before it has a
   * time either.
   */
  at: string | null;
  /** When it was run, where `at` has been moved on to when TV told what came of it (holdOutcomes: a flag, a review). */
  ran?: string;
  /** The inning, quarter or period (1-based; past regulation is extra time). */
  period: number;
  /** Baseball's half of the inning; null for a sport without halves. */
  half: "top" | "bottom" | null;
  /** The game clock at it as ESPN shows it ("5:32": basketball's counts down, hockey's up), for a sport with one; null for
   *  baseball. */
  clock: string | null;
  text: string;
  /** What kind of play it is, in the sport's words ("single", "strikeout", "ball", "pitching-change", "final"). */
  kind: string;
  /** The team it's for (the batting side, the offense, the side that scored), by ESPN's team id; null when neither's. */
  team: string | null;
  /** The at-bat, drive or possession it's part of, when the sport has them (live calls: "this at-bat", "the next drive"). */
  unit: string | null;
  /** The people in it, by ESPN's athlete ids. */
  people: string[];
  /** Each team's score after it, by ESPN's team id. */
  score: Record<string, number>;
  /** What it adds to whose line: { [athlete]: { [stat key]: n } }. Empty when it changes nothing (a ball, a substitution). */
  deltas: Record<string, Stats>;
  /** The final's correction (Sport.timeline): its deltas make the plays' box score the final box score. Or what else only the
   *  final says (soccer's minutes to the end, in a feed with no event for it). */
  final?: boolean;
  /** Part of a shootout after extra time (hockey's; soccer's penalties in L5): its goals and saves aren't the game's, and its
   *  winner's one goal comes at its end. */
  shootout?: boolean;
  /** Where the game stands once it's happened, for the live view's strip under the score (the user, 2026-11-29: "that field
   *  view" for every major sport). Each sport's reader sets its own; a sport without one leaves it out. */
  spot?: Spot;
}

/** A shot's place: ESPN's coordinate, kept as given (basketball: x 0-50 across the court, y feet out from the baseline; hockey:
 *  x -100 to 100 down the rink, y -42.5 to 42.5 across it). */
export interface ShotAt {
  x: number;
  y: number;
  /** Basketball: it went in. Hockey: a goal. */
  made: boolean;
}

/**
 * Football: a flag on a play, from its words ("PENALTY on TB-Y.Diaby, Defensive Offside, 5 yards, enforced at CAR 26 - No Play.";
 * ESPN's `penalty` fills what they leave out): the side it's on (ESPN's team id), who (the words' name, "Y.Diaby", and ESPN's
 * athlete id when the box score knows them; neither for a side's own, a delay of game), the foul, its yards and the spot
 * they're walked off from (yards from the home side's goal line; null between downs). Declined or offsetting: no yards.
 */
export interface Flag {
  team: string | null;
  person: string | null;
  name: string | null;
  foul: string;
  yards: number | null;
  from: number | null;
  call: "accepted" | "declined" | "offsetting";
}

/** Where a game stands after a play (Play.spot), each sport's own. */
export type Spot =
  /** Football: who has the ball for the next snap, where (yards from the home side's goal line), its down and distance (none
   *  for a kickoff or a try), and the drive's start; and the flag on the play, if one was thrown (the one that counted). */
  | { sport: "football"; ball: string | null; yardLine: number | null; down: number | null; distance: number | null; driveFrom: number | null; drivePlays: number; flag?: Flag }
  /** Baseball: who's on (first, second, third), the outs, the count after the pitch, and who's pitching to whom. Between half
   *  innings (`next`: from the third out to the next batter), the half that's coming and that side's nine by their ids, whoever's up first in front
   *  (nobody where the box score has no batting order). */
  | { sport: "baseball"; bases: [boolean, boolean, boolean]; outs: number; balls: number; strikes: number; pitcher: string | null; batter: string | null; next?: { half: "top" | "bottom"; inning: number; due: string[] } }
  /** Basketball: who has the ball after it (null while it's loose; absent: the plays don't say, so nothing's said), and the shot's
   *  place if it was one. */
  | { sport: "basketball"; ball?: string | null; shot: ShotAt | null }
  /** Hockey: the side on a power play (null at even strength; absent: the play didn't say), and the shot's place if it was one
   *  on goal or a goal. */
  | { sport: "hockey"; powerPlay?: string | null; shot: ShotAt | null };

/** One side of a game in a box score. */
export interface BoxTeam {
  id: string;
  name: string;
  abbreviation: string | null;
  home: boolean | null;
  score: number;
  winner: boolean | null;
  /** The team's own totals, in the sport's keys, as far as ESPN gives them (a team's doubles and total bases in baseball,
   *  which its players' lines don't have). */
  stats: Stats;
}

export interface BoxPerson {
  id: string;
  name: string;
  /** Their last name as ESPN gives it ("Gyllenborg"; lane 6 part 53), for their surname (matchup-game.ts surname); absent when
   *  it gives none. */
  last?: string;
  /** His number, as the box score has it: the NFL's, the NBA's and the NHL's do, baseball's doesn't. What he's known by where there's no picture of him. */
  number?: string;
  /** ESPN's team id. */
  team: string;
  /** The sport's position key, when it's one the sport knows ("SS"); else ESPN's own abbreviation. */
  position: string | null;
  /**
   * Their counts as far as ESPN's box score has them, in the sport's keys, zeros kept. Not every count the sport has (baseball's
   * batting lines have no doubles or triples), so derived stats come from the plays' counts (reduce, the timeline), never from
   * a box line alone: Sport.full on one would count every hit as a single.
   */
  stats: Stats;
}

/** A game's box score in the sport's keys: ESPN's own, read by Sport.readBox. */
export interface Box {
  event: string;
  final: boolean;
  teams: BoxTeam[];
  people: Record<string, BoxPerson>;
}

/** A game as of a moment: the plays up to it, added up (Sport.reduce). */
export interface GameState {
  /** How many plays it counts. */
  plays: number;
  /** The latest of them: the score, period, half and clock now. */
  last: Play | null;
  score: Record<string, number>;
  /** Each person's counts so far. */
  lines: Record<string, Stats>;
}

/** ESPN's summary for a game (site.api …/summary?event=), only the parts the sports read; each reader adds its own. */
export interface EspnSummary {
  header?: {
    id?: string | number;
    /** ESPN's season type: 1 preseason, 2 regular season, 3 postseason. */
    season?: { year?: number; type?: number };
    competitions?: {
      /** When it starts (ISO 8601): the scheduled time before it, the first pitch or tip-off's after. */
      date?: string;
      status?: {
        /** The period it's in or ended in (past regulation: extra time, a shootout). */
        period?: number;
        /** `name`: ESPN's status ("STATUS_HALFTIME", "STATUS_END_PERIOD": between periods). */
        type?: { state?: string; completed?: boolean; detail?: string; name?: string };
        /** A finished hockey game's goalies of record ("winningGoalie", "losingGoalie"). */
        featuredAthletes?: { name?: string; athlete?: { id?: string | number }; team?: { id?: string | number } }[];
      };
      /** `shootoutScore`: a soccer match's penalty shootout, apart from its score. */
      competitors?: { homeAway?: string; winner?: boolean; score?: string | number; shootoutScore?: number; team?: EspnTeam }[];
    }[];
  };
  boxscore?: {
    // Baseball's come in groups (batting's stats, pitching's); basketball's and hockey's as one list.
    teams?: { team?: EspnTeam; statistics?: { name?: string; value?: number; displayValue?: string; stats?: { name?: string; value?: number; displayValue?: string }[] }[] }[];
    players?: { team?: EspnTeam; statistics?: EspnTable[] }[];
  };
  plays?: EspnPlay[];
  /** Football's plays sit in its drives: the finished ones, and live, the one going on. */
  drives?: { previous?: EspnDrive[]; current?: EspnDrive };
}

/** A football drive: its team (the offense) and its plays, in order. */
export interface EspnDrive {
  id?: string | number;
  team?: { id?: string | number; abbreviation?: string };
  plays?: EspnPlay[];
}

export interface EspnTeam {
  id?: string | number;
  displayName?: string;
  abbreviation?: string;
}

/** One of a team's tables in a box score (baseball's batting and pitching). */
export interface EspnTable {
  type?: string;
  name?: string;
  labels?: string[];
  keys?: string[];
  totals?: (string | number)[];
  athletes?: {
    athlete?: { id?: string | number; displayName?: string; lastName?: string; jersey?: string; headshot?: { href?: string }; position?: { abbreviation?: string } };
    position?: { abbreviation?: string; name?: string };
    starter?: boolean;
    didNotPlay?: boolean;
    batOrder?: number;
    stats?: (string | number)[];
    notes?: { type?: string; text?: string }[];
  }[];
}

export interface EspnPlay {
  id?: string | number;
  type?: { id?: string | number; text?: string; type?: string; abbreviation?: string; penaltyMinutes?: string | number; penaltyType?: string };
  text?: string;
  awayScore?: number;
  homeScore?: number;
  period?: { type?: string; number?: number; displayValue?: string };
  clock?: { displayValue?: string };
  scoringPlay?: boolean;
  scoreValue?: number;
  team?: { id?: string | number };
  wallclock?: string;
  participants?: { athlete?: { id?: string | number }; type?: string }[];
  // Baseball's.
  atBatId?: string;
  summaryType?: string;
  atBatPitchNumber?: number;
  pitchCount?: { balls?: number; strikes?: number };
  resultCount?: { balls?: number; strikes?: number };
  outs?: number;
  // Basketball's.
  shootingPlay?: boolean;
  pointsAttempted?: number;
  /** Basketball's and hockey's: where it happened (a shot's spot); ESPN's -214748340 when nowhere. */
  coordinate?: { x?: number; y?: number };
  // Hockey's: the scoring or shooting side's strength ("power-play"), and the net ("empty-net").
  strength?: { abbreviation?: string };
  shotInfo?: { abbreviation?: string };
  // Football's: who had the ball when it began, on which down and distance, and where (yardLine: from the home side's goal
  // line).
  start?: { team?: { id?: string | number }; yardLine?: number; down?: number; distance?: number };
  /** ESPN's yards for it (college: an intentional grounding's loss, which its text doesn't say). */
  statYardage?: number;
  /** Where it ended (college: its yard line after "to the ALA43"). */
  end?: { team?: { id?: string | number }; yardLine?: number; down?: number; distance?: number };
  /** The NFL's flag on it, as ESPN's live summary gives it (a recording trimmed before 2026-11-30 has none; the words say it too). */
  penalty?: { yards?: number; type?: { text?: string }; status?: { slug?: string } };
}

export const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : null);
export const idOf = (v: unknown): string => str(v) ?? "";
/** A number from ESPN's string or number, else null ("", "-", "--"). */
export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^[+-]?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** A shot's place from ESPN's coordinate (Spot), null when it has none (ESPN's -214748340 for a play that happened nowhere). */
export const shotAt = (p: EspnPlay, made: boolean): ShotAt | null => {
  const x = num(p.coordinate?.x);
  const y = num(p.coordinate?.y);
  return x != null && y != null && Math.abs(x) < 1000 && Math.abs(y) < 1000 ? { x, y, made } : null;
};

/** A made-attempted pair from ESPN's "6-10" (or "27/40"), else null. */
export const pair = (v: unknown): [number, number] | null => {
  const m = /^\s*(\d+)\s*[-/]\s*(\d+)\s*$/.exec(String(v ?? ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
};

/* ---- What every sport's vocabulary and readers share. ---- */

/** A count stat (it adds, and plays carry it), in a stat group. */
export const count = (key: string, label: string, short: string, noun: string, group: string, better: Better = "higher", known?: "final"): StatDef => ({ key, label, short, noun, group, better, kind: "count", ...(known ? { known } : {}) });

/**
 * A kind of play ESPN names that no reader counts (docs/PLAN-make-a-game.md step 3; BACKLOG 301: penalties, timeouts, challenges,
 * dunks, fights, errors, wild pitches), as a count on the play: the team's, or a person's on it. Live as any play is (it's never in
 * the final box score, so the final's correction leaves it as the plays have it). The words are the sport's (its vocabulary).
 */
export interface PlayKind {
  key: string;
  label: string;
  short: string;
  noun: string;
  /** ESPN's kind of play (its type's text; baseball's type key too). */
  match: RegExp;
  /** Counted each time these words appear in the play's text instead (a global pattern, its first group a team code: a flag can
   *  be inside any kind of play, "PENALTY on CLE-..."), each one's team from its code. */
  words?: RegExp;
  /** Whose count it is: the team the play names in its words (`code`: the text's team code, matched to ESPN's abbreviation, else
   *  the other side), else the play's team; or a person on it (`as`: ESPN's participant type, a pitcher or a batter; else the first). */
  to: { team: true; code?: RegExp } | { person: true; as?: string };
  /** Only a play that scores (a made dunk, not a missed one). */
  made?: true;
  better?: Better;
}
/** A sport's kinds as its stats (counts in the "plays" group). */
export const kindStats = (kinds: PlayKind[]): StatDef[] => kinds.map((k) => count(k.key, k.label, k.short, k.noun, "plays", k.better ?? "higher"));
/** One of ESPN's plays as the kinds read it. */
interface RawPlay {
  id?: string | number;
  type?: { text?: string; type?: string };
  text?: string;
  team?: { id?: string | number };
  start?: { team?: { id?: string | number } };
  participants?: { athlete?: { id?: string | number }; type?: string }[];
  scoringPlay?: boolean;
}
/** A position in a position group. */
export const position = (key: string, label: string, group: string): Position => ({ key, label, group });
/** Someone's count of a stat, 0 when they have none. */
export const val = (s: Stats, k: string) => s[k] ?? 0;
/** A rate's fraction, null when there's nothing to divide by (an AVG with no at-bats). */
export const ratio = (top: number, bottom: number) => (bottom > 0 ? top / bottom : null);
/** A rate stat's parts (weighted counts over weighted counts: ERA's { ER: 27 } over { OUTS: 1 }) and its `of` from them, one
 *  definition for a game's line and a window's (src/lib/game/sequence/categories.js rateOf). */
export const per = (top: Stats, bottom: Stats): Pick<StatDef, "parts" | "of"> => ({ parts: { top, bottom }, of: (s) => rateOf({ top, bottom }, s) });

/** Everyone in a game's box score, by ESPN's athlete id, to their team's id: who's on which side. */
export function rosterOf(summary: EspnSummary): Map<string, string> {
  const out = new Map<string, string>();
  for (const side of summary.boxscore?.players ?? []) {
    for (const table of side.statistics ?? []) {
      for (const row of table.athletes ?? []) if (idOf(row.athlete?.id)) out.set(idOf(row.athlete?.id), idOf(side.team?.id));
    }
  }
  return out;
}

/** A play's deltas with nothing empty: no person with no counts, no zero. */
export function cleanDeltas(deltas: Record<string, Stats>): Record<string, Stats> {
  const out: Record<string, Stats> = {};
  for (const [who, d] of Object.entries(deltas)) {
    const s = addStats({}, d);
    if (who && Object.keys(s).length) out[who] = s;
  }
  return out;
}

/** Add `d` into `into` (a person's counts), dropping zeros. */
export function addStats(into: Stats, d: Stats): Stats {
  for (const [k, v] of Object.entries(d)) {
    if (!v) continue;
    const n = (into[k] ?? 0) + v;
    if (n) into[k] = n;
    else delete into[k];
  }
  return into;
}

/** A moment (ms) as ISO 8601 without its zero milliseconds ("2026-01-25T05:29:42Z"), the way ESPN writes a wallclock; null for
 *  none. */
export const isoOf = (t: number | null) => (t == null ? null : new Date(t).toISOString().replace(".000Z", "Z"));

/** Someone's counts without the zeros (and anything that isn't a number). */
export const nonzero = (s: Stats): Stats => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== 0 && Number.isFinite(v)));

/** A wallclock as milliseconds, or null. */
export const msOf = (t: string | number | Date | null | undefined): number | null => {
  if (t == null) return null;
  const ms = t instanceof Date ? t.getTime() : typeof t === "number" ? t : Date.parse(t);
  return Number.isFinite(ms) ? ms : null;
};

/**
 * A sport: its vocabulary (groups, positions, stats, periods, locks) and its readers. One subclass per sport (Baseball,
 * Basketball, Football, Hockey), grouped by shape: TeamSport for a box score and timestamped plays; FieldSport for a field of
 * competitors and its standings (golf, racing); BoutSport for one-on-one bouts, a fight card or a tennis event's draws (MMA,
 * tennis).
 */
export abstract class Sport {
  /** ESPN's sport slug, the first half of its league paths ("baseball" of "baseball/mlb"): its defaults' key. A slug's sports
   *  share it (basketball's NBA and college's two), so a sport is found by its league (index.ts's sportOf), never its id alone. */
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly groups: PositionGroup[];
  abstract readonly positions: Position[];
  /** The stat groups, in the order they show ("batting", "pitching"), each with its label. */
  abstract readonly statGroups: { key: string; label: string }[];
  abstract readonly stats: StatDef[];
  /** The kinds of play it counts besides its reader's stats (PlayKind: step 3); none unless the sport says. */
  readonly kinds: PlayKind[] = [];
  abstract readonly periods: Periods;
  abstract readonly lock: LockCadence;
  /** The ESPN leagues it reads (the second half of "basketball/nba"), when not every league of its sport plays the same way
   *  (college basketball plays halves); null for every one. */
  readonly leagues: string[] | null = null;
  /** How long a game's broadcast usually runs, in minutes: a matchup's episodes' length on Home's week (L7; a TV listing's
   *  episodes have their own). Three hours unless the sport says. */
  readonly runtime: number = 180;
  /** How a team's players read for one game (players-sheet.ts). */
  readonly sheet: SheetShape = {};
  /** Its leaders (leaders.ts: the Players tab's chips and the provider's league-wide numbers in the sport's keys); null for a
   *  sport whose places come from its results (a field's, a card's), or one not mapped yet. */
  readonly leaders: SportLeaders | null = null;
  /** The positions one man of a team plays a whole game at, his backup sitting (a goalie, a quarterback: leaders.ts backupsOf). */
  readonly oneStarts: string[] = [];

  private byKey: Map<string, StatDef> | null = null;

  /** A stat by its key, or null. */
  stat(key: string): StatDef | null {
    if (!this.byKey) this.byKey = new Map(this.stats.map((s) => [s.key, s]));
    return this.byKey.get(key) ?? null;
  }

  position(key: string): Position | null {
    return this.positions.find((p) => p.key === key) ?? null;
  }

  /** A position from ESPN's abbreviation: the sports' keys are ESPN's own ("SS", "PG", "LW"). */
  positionKey(abbreviation: string | null | undefined): string | null {
    return str(abbreviation)?.toUpperCase() ?? null;
  }

  /** The stats a spec can name, for the game spec's context pack (ctx.stats: [{ key, label: "home run" }], a place's with
   *  `place`: it scores only by place). */
  specStats(): { key: string; label: string; place?: true; live?: false }[] {
    // `live: false`: known only at the final, or only partly as it's played (a part of the game can't count it: schema.js partProblems).
    return this.stats.filter((s) => s.kind !== "rate").map((s) => ({ key: s.key, label: s.noun, ...(s.place ? { place: true as const } : {}), ...(s.known === "final" || s.partial ? { live: false as const } : {}) }));
  }

  /** What a categories game reads of each stat (L4 part 1b: src/lib/game/sequence/categories.js), every one but a place's: which
   *  way is better, its stat group (a rate adds only its group's lines) and a rate's parts. The server hands them to the engine
   *  beside a league's lines, so the engine works a window's rates out without the sport's code. */
  categoryDefs(): CategoryDefs {
    const out: CategoryDefs = {};
    for (const s of this.stats) if (!s.place) out[s.key] = { better: s.better, group: s.group, ...(s.parts ? { parts: s.parts } : {}) };
    return out;
  }

  /** The stats a categories game can name (ctx.categories: [{ key, label, better, rate? }]), every one but a place's: a rate's too,
   *  worked out over the window. Its label is the stat's own ("Turnovers": a category is a total, said in a list). */
  specCategories(): { key: string; label: string; better: Better; rate?: true }[] {
    return this.stats.filter((s) => !s.place).map((s) => ({ key: s.key, label: s.label, better: s.better, ...(s.kind === "rate" ? { rate: true as const } : {}) }));
  }

  /** The formats its bouts are scheduled for (their rounds or sets: a spec's byFormat names them); none for a sport without
   *  bouts. */
  readonly formats: number[] = [];

  /**
   * Someone's counts in one game with the derived and rate stats worked out from them (TB, IP, AVG), for the stat groups they
   * have counts in (a hitter has no innings pitched); one that can't be said (an AVG with no at-bats) is left out. Over several
   * games, add each game's (a quality start is a game's), and work rates out from the counts added.
   */
  full(counts: Stats): Stats {
    const out: Stats = { ...counts };
    const groups = new Set(Object.keys(counts).map((k) => this.stat(k)?.group));
    for (const s of this.stats) {
      if (s.kind === "count" || !s.of || !groups.has(s.group)) continue;
      const v = s.of(counts);
      if (v != null && Number.isFinite(v)) out[s.key] = v;
    }
    return out;
  }

  /** Where a play is, in the sport's words: "2nd quarter, 5:32", "overtime", "2nd overtime" (Baseball's own: "Top 3rd";
   *  Hockey's: "5:32 into the 2nd period", "shootout"). */
  where(play: Pick<Play, "period" | "half" | "clock" | "shootout">): string {
    const over = play.period - this.periods.regulation;
    const name = over > 1 ? `${ordinal(over)} ${this.periods.extra}` : over === 1 ? this.periods.extra : `${ordinal(play.period)} ${this.periods.word}`;
    return play.clock ? `${name}, ${play.clock}` : name;
  }
}

/**
 * Plays in ESPN's order with times that never go back: each play's `at` is its own, or the play before it's when that's later
 * (or when it has none). ESPN's sequence is the game's order, and its stamps can step back minutes (a pitching change stamped
 * in the break, filed after the next inning's start), so a moment's plays are always the first so many (TeamSport.reduce).
 */
export function inOrder(plays: Play[]): Play[] {
  let last: number | null = null;
  for (const p of plays) {
    const t = msOf(p.at);
    if (last != null && (t == null || t < last)) p.at = isoOf(last);
    else if (t != null) last = t;
  }
  return plays;
}

/** How long a play's outcome waits after ESPN's stamp (a sport's `heldFor`): at least `least` ms and at most `most` (a TV break
 *  after it, or a period's end, puts the next snap minutes off, but TV announced it before the break), and `alone` ms while no
 *  snap after it in its period is known yet. */
export type Hold = { least: number; most: number; alone: number };

/** A held play's outcome shows this long before the next play's stamp: the NFL starts a 25 s play clock once the referee has
 *  announced a flag or a review, so that's about when TV says it. */
export const HOLD_BEFORE_NEXT_MS = 25_000;
/** And never later than this before the next play (times never go back: inOrder). */
const HOLD_SAFETY_MS = 5_000;

/**
 * Plays whose outcome TV only announces later (football's flags and replay reviews; the user, 2026-12-06: "own pace I realized
 * replay and penalties show up right away"): ESPN stamps them when they're run, with the outcome already in, so a later watch saw
 * "PENALTY ... No Play" or "the play was REVERSED" while its TV still showed the flag or the review. Each is moved on to about when
 * it's announced: HOLD_BEFORE_NEXT_MS before the next snap's stamp in its period (`pause` entries between, a timeout, a TV
 * break, the period's end, are looked past and come with it), between `least` and `most` after its own, never past the next snap;
 * with no snap after it in its period yet, `alone` after its own. In the four football recordings the next snap came a median 40 s
 * after a play, 56 s after a flag and 165 s after a review. Live, the view shows everything known whatever its moment
 * (live-view.tsx), so this only moves what a later watch reaches.
 */
export function holdOutcomes(plays: Play[], heldFor: (p: Play) => Hold | null, pause: (p: Play) => boolean = () => false): Play[] {
  for (let i = 0; i < plays.length; i++) {
    const h = heldFor(plays[i]);
    const t = msOf(plays[i].at);
    if (!h || t == null) continue;
    let j = i + 1;
    while (j < plays.length && (pause(plays[j]) || msOf(plays[j].at) == null)) j++;
    const next = j < plays.length && plays[j].period === plays[i].period ? msOf(plays[j].at) : null;
    const want = next == null ? t + h.alone : Math.min(Math.max(t + h.least, next - HOLD_BEFORE_NEXT_MS), t + h.most);
    const to = j < plays.length ? Math.min(want, (msOf(plays[j].at) ?? Infinity) - HOLD_SAFETY_MS) : want;
    if (to <= t) continue;
    // The play, and the pauses stamped between it and then, which come with it.
    for (let k = i; k < j; k++) {
      const tk = msOf(plays[k].at);
      if (tk != null && tk < to) (plays[k].ran ??= plays[k].at!), (plays[k].at = isoOf(to));
    }
  }
  return plays;
}


/**
 * A team sport: a box score and every play timestamped (football, baseball, basketball, hockey; soccer's key events in L5).
 * A subclass reads ESPN's summary into a Box (`readBox`) and Plays (`readPlays`); reducing, the final's correction and the
 * timeline are the same for all of them.
 */
export abstract class TeamSport extends Sport {
  /**
   * A team's own people, beside its roster's: whoever a final scores as the team itself (football's defense and special teams,
   * one line a side: football.ts defenseId), so a season's cast has them to draft and their lines have someone to belong to
   * (docs/PLAN-sports-ready.md step 1.3). Each one's id is the final's, its position the sport's key. None unless the sport says.
   */
  teamPeople(team: { id: string; name: string }): { id: string; name: string; position: string }[] {
    void team;
    return [];
  }

  /** A play whose outcome TV announces after it's run, and how long it waits (holdOutcomes); null for most. None unless the
   *  sport says (football: a flag's, a replay review's). */
  heldFor(play: Play): Hold | null {
    void play;
    return null;
  }

  /** An entry that isn't a play run (a timeout, a TV break, a period's end): a held play's wait looks past it. */
  isPause(play: Play): boolean {
    void play;
    return false;
  }

  /** Everyone a game's box score lists for `team`, and who of them started it (the Players sheet of a sport whose `sheet.starts` is "box");
   *  none before it has any. */
  listed(summary: EspnSummary, team: string): ListedPlayer[] {
    return boxTables(summary, team).flatMap((t) => (t.athletes ?? []).flatMap((row) => listedRow(row) ?? []));
  }

  /**
   * Who says who got into a game (lane 6 part 63): "box", its box score has everyone who did (basketball's, with those who sat marked;
   * hockey's; baseball's); "list", only the provider's own list of the game (football: a lineman, or a receiver nobody threw to, is in
   * no table); null, nobody.
   */
  readonly whoPlayed: "box" | "list" | null = null;

  /** Everyone a final's box score says got into it, or null where it can't say (`whoPlayed`). */
  playedIn(summary: EspnSummary): string[] | null {
    if (this.whoPlayed !== "box") return null;
    const rows = (summary.boxscore?.players ?? []).flatMap((s) => s.statistics ?? []).flatMap((t) => t.athletes ?? []);
    const got = [...new Set(rows.flatMap((r) => (r.didNotPlay === true || !idOf(r.athlete?.id) ? [] : [idOf(r.athlete!.id)])))];
    return got.length ? got : null;
  }

  /** ESPN's own box score, in the sport's keys; null when the summary has none. */
  abstract readBox(summary: EspnSummary): Box | null;
  /** ESPN's plays, in order (times that never go back: inOrder), each with its stat deltas. `issues` collects what the reader
   *  couldn't read as it should (a run it couldn't place), for checks. */
  abstract readPlays(summary: EspnSummary, issues?: string[]): Play[];

  /**
   * The game as of a moment: the plays up to `at` (their times never go back: inOrder), added up. No `at`: every play. A play
   * with no time (only when none before it has one: a final with no timed plays, its correction) counts only then, so a moment
   * never sees what can't be placed before it. Infinity is the end too; a moment that isn't one (NaN, a date that doesn't parse:
   * a clock stored badly) counts nothing, never the whole game (a later watch's spoiler). `sides` (the teams' ids, from the
   * header: headerTeams) start the score at 0 each, so a game before its first play still has one (a scorebug's 0-0), never the
   * header's own.
   */
  reduce(plays: Play[], at?: string | number | Date | null, sides: string[] = []): GameState {
    const end = at == null || at === Infinity;
    const until = end ? null : msOf(at);
    const state: GameState = { plays: 0, last: null, score: Object.fromEntries(sides.map((id) => [id, 0])), lines: {} };
    if (!end && until == null) return state;
    for (const p of plays) {
      const t = msOf(p.at);
      if (until != null && (t == null || t > until)) break;
      state.plays++;
      state.last = p;
      state.score = { ...p.score };
      for (const [who, d] of Object.entries(p.deltas)) state.lines[who] = addStats(state.lines[who] ?? {}, d);
    }
    for (const [who, s] of Object.entries(state.lines)) if (!Object.keys(s).length) delete state.lines[who];
    return state;
  }

  /**
   * What the final box score says that the plays don't: for each person, every count ESPN's box score has, less what the
   * plays added up to. Counts ESPN's box score doesn't carry (baseball's doubles: its batting lines have none) are left as the
   * plays have them. Empty when the plays tell it all.
   */
  correction(state: GameState, box: Box): Record<string, Stats> {
    const out: Record<string, Stats> = {};
    // A kind of play's count (step 3) is never in the box score: the plays are all there is of it, left as they have it.
    const kinds = new Set(this.kinds.map((k) => k.key));
    // Someone the plays credited who isn't in ESPN's box score at all, or is there with no line (a basketball player who
    // didn't play): every count taken back.
    for (const [who, have] of Object.entries(state.lines)) {
      if (box.people[who] && Object.keys(box.people[who].stats).length) continue;
      const d = Object.fromEntries(Object.entries(have).filter(([k]) => !kinds.has(k)).map(([k, v]) => [k, -v]));
      if (Object.keys(d).length) out[who] = d;
    }
    for (const [who, person] of Object.entries(box.people)) {
      const have = state.lines[who] ?? {};
      const d: Stats = {};
      for (const [k, v] of Object.entries(person.stats)) {
        const diff = v - (have[k] ?? 0);
        if (diff) d[k] = diff;
      }
      if (Object.keys(d).length) out[who] = d;
    }
    return out;
  }

  /**
   * The game's plays, and once it's final, the final's correction after them (a play at the last one's time, `final: true`,
   * with the final score), so a finished game reduces to ESPN's own box score whatever the plays missed. Live, just the plays:
   * provisional until the final.
   */
  timeline(summary: EspnSummary): Play[] {
    const plays = holdOutcomes(this.readPlays(summary), (p) => this.heldFor(p), (p) => this.isPause(p));
    this.addKinds(plays, summary);
    const box = this.readBox(summary);
    if (!box?.final) return plays;
    const deltas = this.correction(this.reduce(plays), box);
    const last = plays[plays.length - 1] ?? null;
    const score = Object.fromEntries(box.teams.map((t) => [t.id, t.score]));
    plays.push({ id: `${box.event}:final`, at: last?.at ?? null, period: last?.period ?? this.periods.regulation, half: last?.half ?? null, clock: null, text: "Final", kind: "final", team: null, unit: null, people: Object.keys(deltas), score, deltas, final: true, ...(last?.shootout ? { shootout: true } : {}) });
    return plays;
  }

  /** When each of ESPN's plays (`summary.plays`, in its order) happened: its wallclock, unless a feed's stamps aren't the time
   *  (college baseball's stat crew's). A recording's replay (scripts/dev-test/espn-replay.js) cuts it by them. */
  playTimes(summary: EspnSummary): (string | null)[] {
    return (summary.plays ?? []).map((p) => str(p.wallclock));
  }

  /** The game as of a moment, from ESPN's summary: `reduce(timeline(summary), at)`, its score 0-0 before the first play. */
  stateAt(summary: EspnSummary, at?: string | number | Date | null): GameState {
    return this.reduce(this.timeline(summary), at, headerTeams(summary).map((t) => t.id));
  }

  /** ESPN's plays as they came, for the kinds (football's are by drive: Football's own). */
  protected rawPlays(summary: EspnSummary): RawPlay[] {
    return ((summary as { plays?: RawPlay[] }).plays ?? []) as RawPlay[];
  }

  /**
   * Each kind of play's count on the plays it names (PlayKind), in place: the team's, or the person's on it.
   */
  addKinds(plays: Play[], summary: EspnSummary): void {
    if (!this.kinds.length) return;
    const byId = new Map(plays.map((p) => [p.id, p]));
    const teams = headerTeams(summary);
    /** A team code in a play's words: ESPN's abbreviation, or a text's own code for it ("CLV" for CLE, "HST" for HOU, "BLT" for BAL):
     *  the one side whose abbreviation starts with its letter; null when that isn't one side. */
    const teamByCode = (code: string): string | null => {
      const hit = teams.find((t) => t.abbreviation === code);
      if (hit) return hit.id;
      const same = teams.filter((t) => t.abbreviation && t.abbreviation[0] === code[0]);
      return same.length === 1 ? same[0].id : null;
    };
    // A play the reader folded into another (baseball's wild pitch, balk or pickoff, read with the pitch around it): its kind goes on
    // the last play read before it, the same moment.
    let last: Play | null = null;
    for (const raw of this.rawPlays(summary)) {
      const own = byId.get(String(raw.id ?? ""));
      if (own) last = own;
      const play = own ?? last;
      if (!play) continue;
      const kind = `${raw.type?.text ?? ""}|${raw.type?.type ?? ""}`;
      const add = (who: string, key: string) => {
        const deltas = { ...play.deltas, [who]: { ...(play.deltas?.[who] ?? {}) } };
        deltas[who][key] = (deltas[who][key] ?? 0) + 1;
        play.deltas = deltas;
        if (!play.people.includes(who) && !teams.some((t) => t.id === who)) play.people = [...play.people, who];
      };
      const playTeam = raw.team?.id != null ? String(raw.team.id) : raw.start?.team?.id != null ? String(raw.start.team.id) : play.team;
      for (const k of this.kinds) {
        if (!k.match.test(kind)) continue;
        if (k.made && !raw.scoringPlay) continue;
        if (k.words) {
          for (const m of (raw.text ?? play.text ?? "").matchAll(k.words)) {
            const who = (m[1] ? teamByCode(m[1]) : null) ?? playTeam;
            if (who) add(who, k.key);
          }
          continue;
        }
        let who: string | null = null;
        if ("team" in k.to) {
          const m = k.to.code ? k.to.code.exec(raw.text ?? play.text ?? "") : null;
          who = (m ? teamByCode(m[1]) : null) ?? playTeam;
        } else {
          const as = k.to.as;
          const p = (as ? raw.participants?.find((x) => x.type === as) : null) ?? raw.participants?.[0];
          who = p?.athlete?.id != null ? String(p.athlete.id) : null;
        }
        if (who) add(who, k.key);
      }
    }
  }

  /**
   * Each period's end as of a moment (squares' pays: L4 part 2), from ESPN's summary: periodEnds over its timeline up to `at`. Now
   * (no `at`), ESPN's status between periods (halftime, the end of a period) ends the one it's in, so a pay comes when the period
   * does, not with the next one's first play; and a period under way ends every one before it (the live test, 2026-12-20: at
   * "15:00 - 2nd" before its first snap, the 1st quarter's pay was still to come). As of an earlier moment, only the plays say.
   */
  periodScores(summary: EspnSummary, at?: string | number | Date | null): Record<string, number>[] {
    const sides = headerTeams(summary).map((t) => t.id);
    const now = at == null || at === Infinity;
    const until = now ? null : msOf(at);
    if (!now && until == null) return [];
    const plays = this.timeline(summary).filter((p) => now || (msOf(p.at) != null && msOf(p.at)! <= until!));
    const st = summary.header?.competitions?.[0]?.status;
    const period = num(st?.period);
    const between = !now || period == null ? null : st?.type?.name === "STATUS_HALFTIME" || st?.type?.name === "STATUS_END_PERIOD" ? period : st?.type?.state === "in" ? period - 1 : null;
    return periodEnds(plays, sides, { final: plays.some((p) => p.final), ended: between });
  }
}

/**
 * Each period's end (squares' pays: L4 part 2), each side's score then, in order, for every period the game has finished: one a
 * later period's play has begun after, or `ended` (ESPN's status between periods: halftime, the end of the 3rd), and once it's
 * final, every period its plays reached (every sport's feed has plays in each period played: soccer's a half's start, hockey's a
 * period's; a shootout's aren't a period's). A game called before a regulation period has no end read for it, nor does a summary
 * with no plays (unread: a squares spec says what then). A period's end is the score after its last play; the final's correction
 * makes the last period's the final score, unless a shootout followed it (hockey's: the shootout's winning goal is the final's,
 * never a period's).
 */
export function periodEnds(plays: Play[], sides: string[], o: { final: boolean; ended?: number | null }): Record<string, number>[] {
  const real = plays.filter((p) => !p.final && !p.shootout);
  if (!real.length) return [];
  const begun = Math.max(...real.map((p) => p.period));
  const through = o.final ? begun : Math.max(begun - 1, Math.min(o.ended ?? 0, begun));
  const out: Record<string, number>[] = [];
  let score: Record<string, number> = Object.fromEntries(sides.map((id) => [id, 0]));
  let i = 0;
  for (let n = 1; n <= through; n++) {
    while (i < real.length && real[i].period <= n) score = { ...score, ...real[i++].score };
    out.push({ ...score });
  }
  const fin = plays.find((p) => p.final);
  if (o.final && fin && !fin.shootout) out[through - 1] = { ...out[through - 1], ...fin.score };
  return out;
}

/** A team's tables in a game's box score. */
export const boxTables = (summary: EspnSummary, team: string): EspnTable[] => (summary.boxscore?.players ?? []).find((s) => idOf(s.team?.id) === team)?.statistics ?? [];

/** His number out of a box score's row, for `BoxPerson.number`. */
export const numberIn = (row: NonNullable<EspnTable["athletes"]>[number]): { number?: string } => ((n) => (n ? { number: n } : {}))(str(row.athlete?.jersey));
/** Someone in a box score's table as the Players sheet lists them (TeamSport.listed), or null for a row that names nobody. */
export function listedRow(row: NonNullable<EspnTable["athletes"]>[number]): ListedPlayer | null {
  const id = idOf(row.athlete?.id);
  const name = str(row.athlete?.displayName);
  if (!id || !name) return null;
  const last = str(row.athlete?.lastName);
  const position = str(row.athlete?.position?.abbreviation) ?? str(row.position?.abbreviation);
  return { id, name, ...(last ? { last } : {}), position: position?.toUpperCase() ?? null, jersey: str(row.athlete?.jersey), photo: str(row.athlete?.headshot?.href), started: row.starter === true, sat: row.didNotPlay === true };
}

/** The box score's two sides from its header: each team's id, name, home or away, score and winner. */
export function headerTeams(summary: EspnSummary): BoxTeam[] {
  const comp = summary.header?.competitions?.[0];
  return (comp?.competitors ?? [])
    .filter((c) => c.team)
    .map((c) => ({
      id: idOf(c.team!.id),
      name: str(c.team!.displayName) ?? "",
      abbreviation: str(c.team!.abbreviation),
      home: c.homeAway === "home" ? true : c.homeAway === "away" ? false : null,
      score: num(c.score) ?? 0,
      winner: typeof c.winner === "boolean" ? c.winner : null,
      stats: {},
    }));
}

/** Whether ESPN's header says the game is over and final. */
export function isFinal(summary: EspnSummary): boolean {
  const st = summary.header?.competitions?.[0]?.status?.type;
  return st?.state === "post" && st?.completed === true;
}

/* ---- A field: golf's tournament, racing's race weekend (L5 part 3). ---- */

/** ESPN's answers for a field's event, asked together: a field has no summary (golf's `summary?event=` is a 404, racing's a 404
 *  or 502). Golf's are its event board (`golf/<tour>/scoreboard/<event>`: every hole, in the order played, where the tour's feed
 *  has them) and its leaderboard (`golf/leaderboard?event=`: places, tee times, who's cut or withdrew, the cut, a playoff).
 *  Racing's are its event board (`racing/<series>/scoreboard/<event>`: each session in finishing order) and, from ESPN's core
 *  API, each session's competitors with their statistics and status (`core`, by the session's id: racing.ts says what's in
 *  them). `_asked`: when they were had (a live answer's poll, a recording's), which is when anything ESPN gives no time for
 *  became known. */
export interface FieldAnswer {
  _asked?: string;
  board?: EspnFieldEvent | { events?: EspnFieldEvent[] };
  leaderboard?: { events?: EspnFieldEvent[] };
  core?: Record<string, EspnCoreSession>;
}

/** One session of a race weekend from ESPN's core API (`sports.core.api.espn.com/v2/sports/racing/leagues/<series>/events/<id>/
 *  competitions/<id>`): its competitors (`/competitors?limit=200`, one call) with each one's statistics (`/competitors/<id>/
 *  statistics`) and, for F1, status (`/competitors/<id>/status`) put in place of ESPN's links (a call each). */
export interface EspnCoreSession {
  competitors?: EspnCoreCompetitor[];
}

export interface EspnCoreCompetitor {
  id?: string | number;
  order?: number;
  /** The grid: where they started the session (a race's or a sprint's). */
  startOrder?: number;
  winner?: boolean;
  vehicle?: { number?: string; manufacturer?: string; team?: string; sponsor?: string };
  /** Null: asked, and ESPN has none (a 404: live-event.ts's raceFeed keeps it so, so it isn't asked again). */
  statistics?: { splits?: { categories?: { stats?: { name?: string; value?: number }[] }[] } } | null;
  status?: { period?: number; type?: { name?: string; state?: string } } | null;
}

/** ESPN's event on a field's board or leaderboard, only the parts the readers read. */
export interface EspnFieldEvent {
  id?: string | number;
  name?: string;
  date?: string;
  endDate?: string;
  status?: { type?: { state?: string; completed?: boolean; name?: string; detail?: string } };
  /** Golf's: how many rounds, which one the field is cut after and at what (cutCount 0: not made yet), and how it's scored
   *  ("Medal", "Teamstroke"; "Match" is match play, not a field). */
  tournament?: { numberOfRounds?: number; cutRound?: number; cutScore?: number; cutCount?: number; scoringSystem?: { name?: string }; major?: boolean };
  courses?: { id?: string | number; shotsToPar?: number; holes?: { number?: number; shotsToPar?: number }[] }[];
  competitions?: {
    id?: string | number;
    date?: string;
    type?: { abbreviation?: string };
    status?: { period?: number; type?: { state?: string; completed?: boolean; name?: string; detail?: string } };
    scoringSystem?: { name?: string };
    competitors?: EspnFieldCompetitor[];
  }[];
}

/** One line of a competitor's: golf's round (its holes in `linescores`), or a hole (its strokes, and its score to par as ESPN
 *  types it). */
export interface EspnLinescore {
  value?: number;
  displayValue?: string;
  period?: number;
  /** Tennis's set: who won it, and its tiebreak's points (a match tiebreak's too, when ESPN writes it "1-0 (10-8)"). */
  winner?: boolean;
  tiebreak?: number;
  linescores?: EspnLinescore[];
  scoreType?: { name?: string; displayValue?: string };
  par?: number;
  inScore?: number;
  outScore?: number;
  startPosition?: number;
  currentPosition?: number;
  teeTime?: string;
  isPlayoff?: boolean;
  statistics?: { categories?: { stats?: { name?: string; value?: number; displayValue?: string }[] }[] };
}

export interface EspnFieldCompetitor {
  id?: string | number;
  type?: string;
  order?: number;
  winner?: boolean;
  amateur?: boolean;
  earnings?: number;
  athlete?: { id?: string | number; displayName?: string; shortName?: string; flag?: { alt?: string } };
  team?: { id?: string | number; displayName?: string };
  roster?: { athlete?: { id?: string | number; displayName?: string } }[];
  /** The board's: the score to par as text ("-9"); the leaderboard's: the total strokes and their score to par. */
  score?: string | { value?: number; displayValue?: string };
  linescores?: EspnLinescore[];
  statistics?: { name?: string; value?: number; displayValue?: string }[];
  status?: {
    period?: number;
    thru?: number;
    teeTime?: string;
    playoff?: boolean;
    type?: { name?: string; state?: string; completed?: boolean; description?: string; shortDetail?: string };
    position?: { id?: string | number; displayName?: string; isTie?: boolean };
  };
}

/** One of a field's competitors: a golfer, a pair playing as one (golf's team events), a driver. */
export interface FieldEntry {
  id: string;
  name: string;
  type: "athlete" | "team";
  /** A team's people, by ESPN's athlete ids. */
  members: string[];
  /** As ESPN's flag says ("Australia"), or null. */
  country: string | null;
  /** A driver's car: its number and its team as ESPN names it (F1's constructor, NASCAR's team or else its maker). */
  car?: { number: string | null; team: string | null };
}

/** Still in it, or out of it: golf's cut, a withdrawal, a disqualification. */
export type FieldStatus = "in" | "cut" | "wd" | "dq";

/** A competitor's place in the standings at a moment. */
export interface Standing {
  id: string;
  /** 1-based; the tied share it (T9: 9). Null when out of the places (cut, withdrew, disqualified). */
  place: number | null;
  tied: boolean;
  status: FieldStatus;
  /** Once a cut's been made: whether they made it (golf's; a withdrawal who played on after it made it too, one between the
   *  cut and the next round's tee isn't told apart from one before it: ESPN's status says neither). */
  madeCut?: boolean;
}

/** What a field's standings need besides the plays: its competitors, how many parts make it (golf's rounds) and its cut (after
 *  which part, at what score; a null score: not made yet). The team sports' sides, for a field. */
export interface FieldEvent {
  event: string;
  field: string[];
  parts: number;
  cut: { after: number; score: number | null } | null;
}

/** A field event in ESPN's own numbers (a box score's like, FieldSport.readBox): each competitor's counts and parts (golf's
 *  rounds) as ESPN gives them, and its standings. */
export interface FieldBox extends FieldEvent {
  final: boolean;
  people: Record<string, FieldEntry & { stats: Stats; parts: Record<number, Stats>; standing: Standing }>;
  standings: Standing[];
}

/** A field's play: one competitor's (golf's hole), in its part (`period`: golf's round, racing's session), and golf's hole or
 *  racing's session (ESPN's abbreviation: "FP1", "Qual", "SS", "SR", "Race"). The final's correction carries ESPN's final
 *  standings (`places`), which then stand. */
export interface FieldPlay extends Play {
  who: string;
  hole?: number;
  session?: string;
  places?: Standing[];
}

/** A field as of a moment (FieldSport.reduce): everyone's counts, their numbers part by part, their score (golf's to par) and
 *  the standings, each one's place in their line too (POS and the like: placeStats). */
export interface FieldState {
  plays: number;
  last: FieldPlay | null;
  lines: Record<string, Stats>;
  parts: Record<string, Record<number, Stats>>;
  score: Record<string, number>;
  standings: Standing[];
}

/**
 * A field sport: competitors in a field and their standings (golf, racing). ESPN times nothing in a field, so a play's `at` is
 * when it was known by at the latest (golf: a round's holes by the next round's first tee time; racing: a session's results by
 * the next session's start; the last part's at the final, or at a live answer's `_asked`), and a later watch moves part by
 * part. A subclass reads ESPN's answers into a FieldBox
 * and plays and says how its standings rank; reducing, the final's correction and the timeline are the same for all of them.
 */
export abstract class FieldSport extends Sport {
  /** ESPN's own numbers for the event; null when the answers have no field. */
  abstract readBox(answer: FieldAnswer): FieldBox | null;
  /** The event's plays in order (times that never go back: inOrder). `issues` collects what the reader couldn't read as it
   *  should, for checks. */
  abstract readPlays(answer: FieldAnswer, issues?: string[]): FieldPlay[];
  /** The field, its parts and its cut, from the answers; null when they have no field. */
  abstract fieldEvent(answer: FieldAnswer): FieldEvent | null;
  /** The standings from everyone's lines and parts, as the sport ranks them. */
  abstract rank(state: Omit<FieldState, "standings">, event: FieldEvent): Standing[];
  /** What a place puts in someone's line (golf's POS, W, TOP10, CUT; racing's POS, W, PODIUM). */
  abstract placeStats(standing: Standing, event: FieldEvent): Stats;
  /** The stats placeStats puts in a line: the final's correction leaves them to the standings (`places`). */
  abstract readonly placeKeys: string[];

  /** The field as of `at` (as TeamSport.reduce: no `at` or Infinity the end, a moment that isn't one nothing): the plays up to
   *  it added up, part by part, and the standings, which after the final's correction are ESPN's own. */
  reduce(plays: FieldPlay[], at: string | number | Date | null | undefined, event: FieldEvent): FieldState {
    const end = at == null || at === Infinity;
    const until = end ? null : msOf(at);
    const state: FieldState = { plays: 0, last: null, lines: {}, parts: {}, score: Object.fromEntries(event.field.map((id) => [id, 0])), standings: [] };
    let places: Standing[] | null = null;
    if (end || until != null) {
      for (const p of plays) {
        const t = msOf(p.at);
        if (until != null && (t == null || t > until)) break;
        state.plays++;
        state.last = p;
        Object.assign(state.score, p.score);
        if (p.places) places = p.places;
        for (const [who, d] of Object.entries(p.deltas)) {
          state.lines[who] = addStats(state.lines[who] ?? {}, d);
          if (p.final) continue;
          const parts = (state.parts[who] ??= {});
          parts[p.period] = addStats(parts[p.period] ?? {}, d);
        }
      }
    }
    // ESPN's final places as a copy (a consumer sorting them mustn't change the timeline's); a place in the line of whoever's
    // played (before anything's known everyone's level, and nobody's won).
    state.standings = places ? places.map((s) => ({ ...s })) : this.rank(state, event);
    for (const s of state.standings) if (state.lines[s.id]) addStats(state.lines[s.id], this.placeStats(s, event));
    for (const [who, s] of Object.entries(state.lines)) if (!Object.keys(s).length) delete state.lines[who];
    return state;
  }

  /** What ESPN's numbers say that the plays don't: for each competitor, every count ESPN gives (not a place's: the standings
   *  carry those), less what the plays added up to; and someone the plays credited who isn't in ESPN's field, taken back. */
  correction(state: FieldState, box: FieldBox): Record<string, Stats> {
    const out: Record<string, Stats> = {};
    const placed = new Set(this.placeKeys);
    for (const [who, have] of Object.entries(state.lines)) {
      if (box.people[who]) continue;
      const d = Object.fromEntries(Object.entries(have).filter(([k]) => !placed.has(k)).map(([k, v]) => [k, -v]));
      if (Object.keys(d).length) out[who] = d;
    }
    for (const [who, person] of Object.entries(box.people)) {
      const have = state.lines[who] ?? {};
      const d: Stats = {};
      for (const [k, v] of Object.entries(person.stats)) {
        if (placed.has(k)) continue;
        const diff = v - (have[k] ?? 0);
        if (Math.abs(diff) > 1e-9) d[k] = diff;
      }
      if (Object.keys(d).length) out[who] = d;
    }
    return out;
  }

  /** The event's plays and, once it's final, the final's correction after them (at the last play's time, with ESPN's final
   *  standings), so a finished event reduces to ESPN's own numbers and places. Live, the plays: provisional until the final. */
  timeline(answer: FieldAnswer): FieldPlay[] {
    const plays = this.readPlays(answer);
    const box = this.readBox(answer);
    if (!box?.final) return plays;
    const deltas = this.correction(this.reduce(plays, null, box), box);
    const last = plays[plays.length - 1] ?? null;
    plays.push({ id: `${box.event}:final`, who: "", at: last?.at ?? null, period: last?.period ?? box.parts, half: null, clock: null, text: "Final", kind: "final", team: null, unit: null, people: Object.keys(deltas), score: {}, deltas, final: true, places: box.standings });
    return plays;
  }

  /** The event as of a moment, from ESPN's answers. */
  stateAt(answer: FieldAnswer, at?: string | number | Date | null): FieldState {
    return this.reduce(this.timeline(answer), at, this.fieldEvent(answer) ?? { event: "", field: [], parts: 0, cut: null });
  }
}

/** A field's event from ESPN's answers: the board's or the leaderboard's (golf's `scoreboard/<event>` is the event itself; a
 *  tour's `scoreboard` a list of them, two in a week with an opposite-field event: the leaderboard's, by its id). */
export function fieldEventOf(answer: FieldAnswer, which: "board" | "leaderboard"): EspnFieldEvent | null {
  const a = answer[which] as (EspnFieldEvent & { events?: EspnFieldEvent[] }) | undefined;
  if (!a) return null;
  if (!a.events) return a;
  const id = which === "board" ? answer.leaderboard?.events?.[0]?.id : null;
  return (id != null ? a.events.find((e) => String(e.id) === String(id)) : null) ?? a.events[0] ?? null;
}

/* ---- Bouts: MMA's fight night (L5 part 4a) and a tennis event's draws (4b). ---- */

/** ESPN's answers for a fight card, asked together: a card has no summary (`mma/<league>/summary?event=` is a 404). Its board
 *  (`mma/<league>/scoreboard/<event>`: the bouts in the order fought, each fighter, who won, the round and time it ended, the
 *  judges' scores), its FightCenter (`site.web.api.espn.com/apis/common/v3/sports/mma/<league>/fightcenter/<event>`: each bout's
 *  result and how, each fighter's totals, the card's segments), and from ESPN's core API each bout's rounds as ESPN describes
 *  them (`event`: its event's competitions) and its status, timed plays and each fighter's statistics (`core`, by the bout's
 *  id): mma.ts says what's in them. A tennis event is its board alone (`tennis/<tour>/scoreboard/<event>`: every draw's matches
 *  in `groupings`): tennis.ts says what's in it. `_asked`: when they were had (a live answer's poll, a recording's). */
export interface BoutAnswer {
  _asked?: string;
  board?: EspnBoutCard;
  fightcenter?: { cards?: Record<string, { name?: string; competitions?: EspnBoutCompetition[] }> } | null;
  event?: { competitions?: { id?: string | number; description?: string | null; format?: { regulation?: { periods?: number; clock?: number } } }[] } | null;
  core?: Record<string, EspnBoutCore>;
}

/** A card on ESPN's board, only the parts the readers read: a fight card's bouts in `competitions`, a tennis event's matches in
 *  its draws (`groupings`: men's singles, women's doubles...), `major` a Grand Slam's. */
export interface EspnBoutCard {
  id?: string | number;
  name?: string;
  date?: string;
  endDate?: string;
  major?: boolean;
  status?: { type?: { state?: string; completed?: boolean; name?: string; detail?: string } };
  competitions?: EspnBoutCompetition[];
  groupings?: { grouping?: { id?: string | number; slug?: string; displayName?: string }; competitions?: EspnBoutCompetition[] }[];
}

/** How a bout ended, as ESPN names it (`kotko`, `decision---split`, `submission-armbar`) and says it ("Punches"). */
export interface EspnBoutResult {
  name?: string;
  displayName?: string;
  shortDisplayName?: string;
  description?: string;
  target?: { name?: string };
}

export interface EspnBoutStatus {
  /** Seconds into the round it's in or ended in (the FightCenter's as text: "300.0"). */
  clock?: number | string;
  /** The same as a time into the round ("4:59"). */
  displayClock?: string;
  period?: number;
  type?: { state?: string; completed?: boolean; name?: string; detail?: string };
  result?: EspnBoutResult;
}

/** A bout on the board or the FightCenter. */
export interface EspnBoutCompetition {
  id?: string | number;
  date?: string;
  type?: { abbreviation?: string; text?: string };
  /** A title on the line ("UFC Interim Lightweight Title"): the FightCenter's. */
  types?: { id?: string | number; text?: string }[];
  status?: EspnBoutStatus;
  format?: { regulation?: { periods?: number; clock?: number } };
  /** The FightCenter's: the card's segment ("main", "prelims1"), the bout's number counted from the main event (1), its note
   *  ("Lightweight - Main Event - Title Fight") and the judges' scores as text ("48-47 | 49-46 | 49-46"). */
  cardSegment?: { name?: string; description?: string };
  matchNumber?: number;
  note?: string;
  judgesScores?: string;
  competitors?: EspnBoutCompetitor[];
  /** Tennis's: whether `date` is a real start (false: a match not yet scheduled, at ESPN's placeholder, the day's 04:00 UTC), the
   *  draw's round ("Quarterfinal", "Qualifying Final", "Group Stage"), the court, ESPN's result in words ("Jerome Kym (SUI) bt
   *  (1) Ben Shelton (USA) 6-3 6-7 (4-7) 7-6 (7-1)"), a match suspended and resumed. */
  timeValid?: boolean;
  round?: { id?: string | number; displayName?: string };
  venue?: { fullName?: string; court?: string };
  notes?: { text?: string; type?: string }[];
  wasSuspended?: boolean;
}

export interface EspnBoutCompetitor {
  id?: string | number;
  order?: number;
  winner?: boolean;
  /** Tennis's: "athlete", or "team" for a doubles pair (its id its two athletes' joined, "1627-2695", its people in `roster`), and
   *  its seed (`curatedRank.current`). */
  type?: string;
  curatedRank?: { current?: number };
  roster?: { displayName?: string; athletes?: { displayName?: string; flag?: { alt?: string } }[] };
  athlete?: { displayName?: string; flag?: { alt?: string } };
  /** The board's: the judges' scores, each judge's under its one line (`linescores[0].linescores`); tennis's sets, a line each
   *  (its games, who won it, its tiebreak's points). */
  linescores?: EspnLinescore[];
  /** The FightCenter's: the fighter's totals ("144/254"). */
  stats?: { name?: string; value?: number | string; displayValue?: string }[];
}

/** A bout from ESPN's core API: its status (with its result), its plays (`.../competitions/<id>/plays`: each with its round,
 *  clock and wallclock, never whose it is) and each fighter's statistics (`.../competitors/<id>/statistics`: their totals). */
export interface EspnBoutCore {
  status?: EspnBoutStatus | null;
  plays?: EspnBoutPlay[];
  competitors?: { id?: string | number; order?: number; winner?: boolean; statistics?: { splits?: { categories?: { stats?: { name?: string; value?: number }[] }[] } } | null }[];
}

export interface EspnBoutPlay {
  id?: string | number;
  sequenceNumber?: string | number;
  type?: { id?: string | number; text?: string };
  period?: { number?: number };
  clock?: { value?: number; displayValue?: string };
  wallclock?: string;
}

/** One bout on a card. */
export interface Bout {
  /** ESPN's competition id. */
  id: string;
  /** Its place on the card, 1 the first fought (ESPN's board lists them so); the main event is the last. */
  order: number;
  /** Its two sides, by ESPN's athlete ids, in ESPN's order (`order` 1 first). */
  sides: string[];
  /** The rounds it's scheduled for (3, or 5 for a main event or a title) and each one's length in seconds; `overtime`: a
   *  tournament's extra round if it's level after them (its length the last of `lengths`). */
  rounds: number;
  lengths: number[];
  overtime: boolean;
  /** The card's segment as ESPN names it ("main", "prelims1", "prelims2"), or null. */
  segment: string | null;
  main: boolean;
  /** A title on the line. */
  title: boolean;
  /** ESPN's scheduled start: its segment's, not its own (MMA's); tennis's its own, as ESPN lists it. */
  start: string | null;
  /** The sport's position key for it (MMA's weight class, tennis's draw: men's singles), or null. */
  class: string | null;
  /** Where it is in a draw (tennis's), or none (a fight card's bouts aren't in one). */
  place?: DrawPlace | null;
  /** Each side's seed in its draw, as `sides` (null: unseeded); tennis's. */
  seeds?: (number | null)[];
}

/** Where a bout is in a draw (tennis's): the draw (ESPN's slug: "mens-singles"), its round as ESPN names it ("Quarterfinal"), how
 *  many rounds it is from the draw's final (1 the final; null in qualifying, a group stage or a round ESPN doesn't name), and
 *  whether it's qualifying or a group stage (the ATP and WTA Finals' round robin). */
export interface DrawPlace {
  draw: string;
  round: string | null;
  fromFinal: number | null;
  qualifying: boolean;
  group: boolean;
}

/** A card's bouts in the order fought, and everyone on it: a card's field. */
export interface BoutCard {
  event: string;
  bouts: Bout[];
  field: string[];
}

export type BoutOutcome = "win" | "draw" | "nc";

/** How a bout ended. */
export interface BoutResult {
  bout: string;
  outcome: BoutOutcome;
  /** The winner and the loser, by ESPN's athlete ids; null for a draw or a no contest. */
  winner: string | null;
  loser: string | null;
  /** How it was won, as the sport's stat key (MMA's KO, SUB, UD, SD, MD, DEC, DQ); null for a draw, a no contest or a win ESPN
   *  doesn't say how of. */
  method: string | null;
  /** ESPN's words for it ("Punches", "Rear Naked Choke"), or null. */
  how: string | null;
  /** Where it ended: the round and the time into it ("4:59"). */
  round: number | null;
  time: string | null;
  /** The judges' scores, each [the first side's, the second's] (Bout.sides); empty when it didn't go to them. */
  cards: number[][];
  /** Tennis's sets, each in Bout.sides' order. */
  sets?: SetScore[];
}

/** A tennis set: each side's games and tiebreak points (a match tiebreak is a set of one game, "1-0 (10-8)"), in Bout.sides'
 *  order; who won it (0 or 1, the side's index), null while it's unfinished (on, or the set a retirement stopped). */
export interface SetScore {
  games: number[];
  tiebreak: (number | null)[] | null;
  winner: number | null;
  /** A match tiebreak (doubles' deciding set, to 10 points), however ESPN wrote it. */
  matchTiebreak: boolean;
}

/** A card in ESPN's own numbers (BoutSport.readBox): each fighter's totals with their result's counts (over every bout they fought
 *  on it: a one-night tournament's semifinal and final), and the results. */
export interface BoutBox extends BoutCard {
  final: boolean;
  people: Record<string, FieldEntry & { bouts: string[]; stats: Stats }>;
  results: BoutResult[];
  /** Each bout's own numbers, by who (tennis's: each match's), where the sport gives them apart. */
  byBout?: Record<string, Record<string, Stats>>;
}

/**
 * A bout's play: one of its moments (a round's start, a knockdown, the end, the result), in its round (`period`: 0 before the
 * first or after the last), for one fighter when it's theirs (`who`), its `unit` the bout. `tally`: what it adds to the bout's
 * own count for its round (a knockdown ESPN doesn't say whose). What the reduce reads: any play in a round, or "so-far" (each
 * fighter's totals so far, live), puts the bout on; "bout-end" (each fighter's totals in its deltas) has it over; "result" (how
 * it ended: `result`) done; the final's correction carries ESPN's `results`, which then stand.
 */
export interface BoutPlay extends Play {
  bout: string;
  who: string | null;
  tally?: Stats;
  result?: BoutResult;
  results?: BoutResult[];
}

/** Where a bout is: not started, on, over (its result still to be said: a decision's cards being read), done. */
export type BoutStage = "pre" | "in" | "over" | "done";

export interface BoutLine {
  stage: BoutStage;
  /** The round it's in or ended in. */
  round: number | null;
  /** Its own counts round by round (the plays' tallies: its knockdowns, takedowns). */
  rounds: Record<number, Stats>;
  result: BoutResult | null;
}

/** A card as of a moment (BoutSport.reduce): each fighter's counts, each bout's own (`byBout`: its plays', by who; the final's
 *  correction is the card's, no bout's), each bout's stage, rounds and result, and the results known in the card's order. */
export interface BoutState {
  plays: number;
  last: BoutPlay | null;
  lines: Record<string, Stats>;
  byBout: Record<string, Record<string, Stats>>;
  bouts: Record<string, BoutLine>;
  results: BoutResult[];
}

/**
 * A bout sport: one-on-one bouts, a fight card (MMA) or a tennis event's draws (a player in several matches of it, a match over
 * days apart from the next). ESPN times an MMA bout's moments (its rounds' starts and ends, its knockdowns) but never says whose
 * they are, and gives each fighter's numbers as totals: so a fighter's numbers are known when the bout ends (live, as far as the
 * answers have them, at their `_asked`), its result when it's announced, and a bout ESPN times nothing of when the answers were
 * had (or the next bout's first moment, or for a finished card read with none, hours after it started). ESPN times nothing of a
 * tennis match: it's known when the answers were had, or by the next match either side plays. A later watch moves bout by bout,
 * and round by round where ESPN times the rounds. A subclass reads ESPN's answers into a BoutBox and plays; reducing, the final's
 * correction and the timeline are the same for all of them.
 */
export abstract class BoutSport extends Sport {
  /** ESPN's own numbers for the card; null when the answers have no bouts. */
  abstract readBox(answer: BoutAnswer): BoutBox | null;
  /** The card's plays in order (times that never go back: inOrder). `issues` collects what the reader couldn't read as it
   *  should, for checks. */
  abstract readPlays(answer: BoutAnswer, issues?: string[]): BoutPlay[];
  /** The card's bouts and field from the answers; null when they have none. */
  abstract card(answer: BoutAnswer): BoutCard | null;

  /** The card as of `at` (as TeamSport.reduce: no `at` or Infinity the end, a moment that isn't one nothing): the plays up to it
   *  added up, and each bout's stage, rounds and result; after the final's correction, ESPN's own results. */
  reduce(plays: BoutPlay[], at: string | number | Date | null | undefined, card: BoutCard): BoutState {
    const end = at == null || at === Infinity;
    const until = end ? null : msOf(at);
    const bouts: Record<string, BoutLine> = Object.fromEntries(card.bouts.map((b) => [b.id, { stage: "pre", round: null, rounds: {}, result: null }]));
    const state: BoutState = { plays: 0, last: null, lines: {}, byBout: {}, bouts, results: [] };
    let espn: BoutResult[] | null = null;
    if (end || until != null) {
      for (const p of plays) {
        const t = msOf(p.at);
        if (until != null && (t == null || t > until)) break;
        state.plays++;
        state.last = p;
        for (const [who, d] of Object.entries(p.deltas)) {
          state.lines[who] = addStats(state.lines[who] ?? {}, d);
          if (p.bout) (state.byBout[p.bout] ??= {})[who] = addStats(state.byBout[p.bout][who] ?? {}, d);
        }
        if (p.results) espn = p.results;
        const b = bouts[p.bout];
        if (!b) continue;
        if (p.period > 0) b.round = p.period;
        if (b.stage === "pre" && (p.period > 0 || p.kind === "so-far")) b.stage = "in";
        if (p.kind === "bout-end" && b.stage !== "done") b.stage = "over";
        if (p.tally && p.period > 0) b.rounds[p.period] = addStats(b.rounds[p.period] ?? {}, p.tally);
        if (p.result) {
          b.stage = "done";
          b.result = p.result;
        }
      }
    }
    // ESPN's final results, as copies (a consumer changing them mustn't change the timeline's); else the plays'.
    for (const r of espn ?? []) {
      if (!bouts[r.bout]) continue;
      bouts[r.bout].result = { ...r, cards: r.cards.map((c) => [...c]), ...(r.sets ? { sets: r.sets.map((x) => ({ ...x, games: [...x.games], tiebreak: x.tiebreak ? [...x.tiebreak] : null })) } : {}) };
      bouts[r.bout].stage = "done";
    }
    state.results = card.bouts.map((b) => bouts[b.id].result).filter((r): r is BoutResult => r != null);
    for (const [who, s] of Object.entries(state.lines)) if (!Object.keys(s).length) delete state.lines[who];
    for (const lines of Object.values(state.byBout)) for (const [who, s] of Object.entries(lines)) if (!Object.keys(s).length) delete lines[who];
    return state;
  }

  /** What ESPN's numbers say that the plays don't: for each fighter, every count ESPN gives less what the plays added up to; and
   *  someone the plays credited who isn't on ESPN's card, taken back. */
  correction(state: BoutState, box: BoutBox): Record<string, Stats> {
    const out: Record<string, Stats> = {};
    for (const [who, have] of Object.entries(state.lines)) {
      if (box.people[who]) continue;
      const d = Object.fromEntries(Object.entries(have).map(([k, v]) => [k, -v]));
      if (Object.keys(d).length) out[who] = d;
    }
    for (const [who, person] of Object.entries(box.people)) {
      const have = state.lines[who] ?? {};
      const d: Stats = {};
      for (const k of new Set([...Object.keys(person.stats), ...Object.keys(have)])) {
        const diff = (person.stats[k] ?? 0) - (have[k] ?? 0);
        if (Math.abs(diff) > 1e-9) d[k] = diff;
      }
      if (Object.keys(d).length) out[who] = d;
    }
    return out;
  }

  /** The card's plays and, once it's final, the final's correction after them (at the last play's time, with ESPN's results),
   *  so a finished card reduces to ESPN's own numbers and results. Live, the plays: provisional until the final. */
  timeline(answer: BoutAnswer): BoutPlay[] {
    const plays = this.readPlays(answer);
    const box = this.readBox(answer);
    if (!box?.final) return plays;
    const deltas = this.correction(this.reduce(plays, null, box), box);
    const last = plays[plays.length - 1] ?? null;
    plays.push({ id: `${box.event}:final`, bout: "", who: null, at: last?.at ?? null, period: 0, half: null, clock: null, text: "Final", kind: "final", team: null, unit: null, people: Object.keys(deltas), score: {}, deltas, final: true, results: box.results });
    return plays;
  }

  /** The card as of a moment, from ESPN's answers. */
  stateAt(answer: BoutAnswer, at?: string | number | Date | null): BoutState {
    return this.reduce(this.timeline(answer), at, this.card(answer) ?? { event: "", bouts: [], field: [] });
  }
}
