import type { PlayAsk, PlayWindow } from "./window";
import { lineFor, partShare } from "./lines";
import { quickOf as quickAsk } from "./quick";
import { sportOf } from "./index";
import type { Play, StatDef, TeamSport } from "./sport";
import FREQ from "./stat-frequency.json";

// Make a game on the game you're watching (docs/PLAN-make-a-game.md step 4; the design: docs/design-round/make-a-game-journey.md,
// rounds 1 to 6). What the sheet offers at your moment (the parts of the game still to start, the stats most likely first, the
// lines), the game a choice makes (its spec: a pool, an over/under, who wins a part, who has the most) and the one sentence the
// sheet, the push and the game's card all say. Pure: the sheet and the server share it, and the server builds the spec from the
// ask, never from a spec the sheet sends.

export type MakeKind = "pool" | "ou" | "winner" | "most" | "call";

/** What the person chose: the kind, what counts, how many, the line, whose number, and when. */
export interface MakeAsk {
  kind: MakeKind;
  /** A pool's: a quick choice's id ("td") or a stat's key; an over/under's or the most's: a stat's key, or "score" (the part's points). */
  stat: string;
  /** A pool's players each (1 to 5). */
  count?: number;
  /** A pool's way of picking (round 7): in private, two of you can share a player (the default); or a draft in turns, nobody shares. */
  how?: "pick" | "draft";
  /** An over/under's line (a half point). */
  line?: number;
  /** An over/under's person (their provider id, `espn:4426515`), else the game's (everyone's). */
  of?: string | null;
  /** Whose name an over/under says ("Jeanty"): the sentence's, never trusted for anything else. */
  ofName?: string | null;
  /** The most's, between these players alone (their provider ids): who has more of the two, whoever leads the game. */
  between?: string[];
  /** The part of the game and its window (a PartChoice's at the moment it was made); null: the whole game, before it starts. */
  part: PlayWindow | null;
  /** The part's words, as the sheet showed them (the sentence's: never trusted for anything else). */
  words: PartWords;
  /** A call's (step 5): which one; and first to how many (`reach`). Its side's name (the half inning's batting team) is `ofName`. */
  call?: CallKind;
  points?: number;
  /** On a few games of 2026-12-21 alone, the first version's (a prompt's call was a game then; now server/sports/midgame.ts keeps them): a
   *  call whatever its kind, its over/under in plain words ("55 or more"). Nothing sets it any more. */
  prompt?: boolean;
  /** How likely each answer was as it was asked, whole percent by its value: what the computer players answer by. */
  odds?: Record<string, number>;
  /** The chips there are to put on it, where a break's has its own (call-points.ts): the 4th quarter's are double. */
  chips?: number[];
}

/**
 * A call (step 5, docs/PLAN-make-a-game.md; the journey's "Calls go into the chat"): one question everyone answers in a tap on what
 * happens next, settled the moment it plays out. Football: how the next drive ends, who scores next. Hockey and soccer: who scores
 * the next goal. Basketball: first to a number. Baseball: whether they score this half inning (an over/under at half a run). A prompt's
 * call (`MakeAsk.prompt`) may be an over/under or a part's winner too. The two-answer ones (window.ts PlayAsk): `yes` (do they score on
 * this drive, does he get to 60, a touchdown before the half), `more` (one player against another) and `outscores` (the 2nd half).
 */
export type CallKind = "drive" | "next" | "reach" | "half" | "ou" | "winner" | "yes" | "more" | "outscores" | "quick";

/** How a drive ends, its call's four answers (schema.js DRIVE_ENDS; window.ts windowCall's words). */
export const DRIVE_ENDS = ["Touchdown", "Field goal", "Punt", "Turnover"] as const;

/** A call's answers, as its card and your call show them: a drive's four ends, each side (and Nobody, for who scores next), or a
 *  half inning's Yes or No (its over or under half a run). `sides` away first; `ask`: its question, where the answers are its number. */
export function callOptions(call: CallKind | undefined, sides: { id: string; short: string }[], ask?: string): { value: string; label: string }[] {
  if (call === "drive") return DRIVE_ENDS.map((x) => ({ value: x, label: x }));
  if (call === "yes") return [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
  if (call === "more") {
    const m = /, (.+) or (.+)\?$/.exec(ask ?? "");
    return m ? [m[1], m[2]].map((x) => ({ value: x, label: x })) : [];
  }
  if (call === "half") return [{ value: "over", label: "Yes" }, { value: "under", label: "No" }];
  if (call === "ou") {
    const n = Number(/(\d+) or more /.exec(ask ?? "")?.[1]);
    return Number.isFinite(n) ? [{ value: "over", label: `${n} or more` }, { value: "under", label: `${n - 1} or fewer` }] : [{ value: "over", label: "Over" }, { value: "under", label: "Under" }];
  }
  const two = sides.map((s) => ({ value: s.id, label: s.short }));
  // Asked between the two sides alone, Nobody isn't one.
  return call === "next" && !/ or .+\?$/.test(ask ?? "") ? [...two, { value: "draw", label: "Nobody" }] : two;
}

/** Which call a question is, from its words (makeSpec's): a card knows it before you're in the game. */
export function callKindOf(ask: string): CallKind {
  if (/^How does (the|the [^?]+['’]s?) next drive end/i.test(ask)) return "drive";
  if (/^Do the .+ score (on their next drive|again )|^.+ gets to \d+ |^Do the two teams get to \d+ |^A touchdown /i.test(ask)) return "yes";
  if (/^Who has more .+, .+ or .+\?$/i.test(ask)) return "more";
  if (/^Who scores more /i.test(ask)) return "outscores";
  if (/^(Over or under |(.+ gets )?\d+ or more )/i.test(ask)) return "ou";
  if (/^Who wins /i.test(ask)) return "winner";
  if (/^Do the .+ score in /i.test(ask)) return "half";
  if (/^First to /i.test(ask)) return "reach";
  return "next";
}

/** A call as the menu offers it at your moment: its question, its part of the game, when calls close. */
export interface CallChoice {
  id: CallKind;
  /** The question ("How does the next drive end?"). */
  ask: string;
  /** Its square's name ("Next drive"). */
  title: string;
  closes: string;
  part: PlayWindow;
  /** Its words as a part's (the sentence's and the server's). */
  words: PartWords;
  points?: number;
  ofName?: string;
}

/** "Chiefs'", "Heat's": a name owning something. */
export const owns = (name: string) => `${name}${/s$/i.test(name) ? "'" : "'s"}`;
const TEAM_NAME = /^[\p{L}\p{N} .'’&-]{1,30}$/u;
/** The next drive with its team named (the user, 2026-12-21: "'Next drive' is hard to decipher sometimes"): "the Chiefs' next drive";
 *  where nobody can say whose it is yet, "the next drive, either team". */
const driveThe = (team: string | null | undefined) => (team ? `the ${owns(team)} next drive` : "the next drive, either team");
/** Its question: "How does the Chiefs' next drive end?". */
export const driveAsk = (team: string | null | undefined) => (team ? `How does ${driveThe(team)} end?` : "How does the next drive end, either team?");

/** What a stoppage is to the drives: no play of either side's. */
const STOPPAGE = /timeout|warning|^end/;

/**
 * Whose drive comes next after the last of these plays (football's, up to your moment), or null when it isn't known: during a drive
 * the other side's; after a score whoever receives (a safety's, the side that got it); after a punt or a turnover the side with the
 * ball; at the half the side that kicked off to start the game. Not known in a half's last two minutes during a drive (the half can
 * end first), before the first play, or going into overtime.
 */
export function nextDrive<S extends { id: string }>(plays: Pick<Play, "kind" | "team" | "unit" | "period" | "clock" | "score" | "spot" | "final">[], sides: S[]): S | null {
  if (sides.length !== 2) return null;
  const all = plays.filter((p) => !p.final);
  const end = all[all.length - 1];
  if (!end) return null;
  const side = (id: string | null | undefined) => sides.find((s) => s.id === id) ?? null;
  const other = (id: string | null | undefined) => (side(id) ? (sides.find((s) => s.id !== id) ?? null) : null);
  // A play at 0:00 ends the half as its own end play does (a field goal as time runs out).
  const out = /^0?0:00/.test(end.clock ?? "") && end.period % 2 === 0;
  if (end.kind === "end-of-half" || (out && end.period === 2)) return side(all.find((p) => p.kind === "kickoff")?.team);
  if (/^end-of/.test(end.kind) || out) return null;
  let i = all.length - 1;
  while (i >= 0 && STOPPAGE.test(all[i].kind)) i--;
  const p = all[i];
  if (!p) return null;
  const before = all[i - 1];
  const up = sides.find((s) => (p.score?.[s.id] ?? 0) > (before?.score?.[s.id] ?? 0));
  if (up) return p.kind === "safety" || (p.score[up.id] ?? 0) - (before?.score?.[up.id] ?? 0) === 2 ? up : other(up.id);
  const ball = p.spot?.sport === "football" ? p.spot.ball : null;
  // The side whose drive this is: its snaps' (a kickoff is filed in the receiving side's drive).
  const has = p.kind === "kickoff" ? (ball ?? other(p.team)?.id ?? null) : p.team;
  if (p.kind !== "kickoff" && ball && ball !== has) return side(ball);
  const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
  const left = m ? Number(m[1]) * 60 + Number(m[2]) : 900;
  return p.period % 2 === 0 && left <= 120 ? null : other(has);
}

export type PartWords = Pick<PartChoice, "label" | "in" | "the" | "closes">;

export const MAX_EACH = 5;

/** The family a league's sport is ("football"), for its words. */
const familyOf = (league: string) => league.split("/")[0];

// ---- what counts ----

/** A pool's quick choice: one stat or a few (a touchdown is a run's or a catch's), in the sport's words, with its picture. */
export interface Counted {
  id: string;
  label: string;
  /** After "to": "score a touchdown". */
  verb: string;
  points: Record<string, number>;
  /** The picture's name (the sheet's icons). */
  icon: string;
  /** Who's picked: "player", "hitter", "pitcher". */
  who: string;
  /** The positions that usually get one, first in Your pick. */
  positions: string[];
}

const QUICK: Record<string, Counted[]> = {
  football: [
    { id: "td", label: "Touchdown", verb: "score a touchdown", points: { RTD: 1, RECTD: 1 }, icon: "football", who: "player", positions: ["RB", "WR", "TE", "QB", "FB"] },
    { id: "sack", label: "Sack", verb: "get a sack", points: { SACK: 1 }, icon: "sack", who: "player", positions: ["DE", "DT", "LB", "DL", "NT"] },
    { id: "dint", label: "Interception", verb: "make an interception", points: { DINT: 1 }, icon: "shield", who: "player", positions: ["CB", "S", "DB", "LB"] },
    { id: "fg", label: "Field goal", verb: "make a field goal", points: { FGM: 1 }, icon: "goalposts", who: "kicker", positions: ["PK"] },
    { id: "fum", label: "Fumble", verb: "fumble", points: { FUM: 1 }, icon: "fumble", who: "player", positions: ["QB", "RB", "WR"] },
  ],
  baseball: [
    { id: "hr", label: "Home run", verb: "hit a home run", points: { HR: 1 }, icon: "homer", who: "hitter", positions: ["1B", "DH", "RF", "LF", "3B", "CF", "C", "2B", "SS"] },
    { id: "hit", label: "Hit", verb: "get a hit", points: { H: 1 }, icon: "bat", who: "hitter", positions: ["CF", "2B", "SS", "RF", "LF", "1B", "3B", "DH", "C"] },
    { id: "bb", label: "Walk", verb: "draw a walk", points: { BB: 1 }, icon: "walk", who: "hitter", positions: ["1B", "DH", "LF", "RF", "C", "3B", "CF", "2B", "SS"] },
    { id: "sb", label: "Stolen base", verb: "steal a base", points: { SB: 1 }, icon: "steal", who: "hitter", positions: ["CF", "SS", "2B", "LF", "RF"] },
    { id: "pk", label: "Strikeout", verb: "strike someone out", points: { PK: 1 }, icon: "strikeout", who: "pitcher", positions: ["SP", "RP", "P"] },
  ],
  basketball: [
    { id: "three", label: "Three", verb: "hit a three", points: { "3PM": 1 }, icon: "three", who: "player", positions: ["SG", "G", "SF", "PG", "F"] },
    { id: "dunk", label: "Dunk", verb: "dunk", points: { DUNK: 1 }, icon: "dunk", who: "player", positions: ["C", "PF", "F", "SF"] },
    { id: "blk", label: "Block", verb: "block a shot", points: { BLK: 1 }, icon: "block", who: "player", positions: ["C", "PF", "F"] },
    { id: "stl", label: "Steal", verb: "get a steal", points: { STL: 1 }, icon: "steal", who: "player", positions: ["PG", "SG", "G", "SF"] },
  ],
  hockey: [
    { id: "goal", label: "Goal", verb: "score a goal", points: { G: 1 }, icon: "puck", who: "player", positions: ["C", "LW", "RW", "W", "F"] },
    { id: "ast", label: "Assist", verb: "get an assist", points: { A: 1 }, icon: "assist", who: "player", positions: ["C", "D", "LW", "RW"] },
    { id: "hit", label: "Hit", verb: "throw a hit", points: { HIT: 1 }, icon: "hit", who: "player", positions: ["D", "LW", "RW", "C"] },
    { id: "fight", label: "Fight", verb: "drop the gloves", points: { FIGHT: 1 }, icon: "fight", who: "player", positions: ["D", "LW", "RW"] },
  ],
};

/** A player's number for an over/under or the most: the sport's amounts, in its words, and who usually has them. */
export interface Amount {
  key: string;
  /** "rushing yards" */
  plural: string;
  positions: string[];
}

const AMOUNTS: Record<string, Amount[]> = {
  football: [
    { key: "RYDS", plural: "rushing yards", positions: ["RB", "QB", "FB"] },
    { key: "RECYDS", plural: "receiving yards", positions: ["WR", "TE", "RB"] },
    { key: "PYDS", plural: "passing yards", positions: ["QB"] },
    { key: "REC", plural: "catches", positions: ["WR", "TE", "RB"] },
  ],
  baseball: [
    { key: "H", plural: "hits", positions: ["CF", "2B", "SS", "RF", "LF", "1B", "3B", "DH", "C"] },
    { key: "TB", plural: "total bases", positions: ["1B", "DH", "RF", "LF", "3B", "CF", "C", "2B", "SS"] },
    { key: "PK", plural: "strikeouts", positions: ["SP"] },
  ],
  basketball: [
    { key: "PTS", plural: "points", positions: ["G", "F", "SG", "PG", "SF", "PF", "C"] },
    { key: "REB", plural: "rebounds", positions: ["C", "PF", "F"] },
    { key: "AST", plural: "assists", positions: ["PG", "G", "SG"] },
    { key: "3PM", plural: "threes", positions: ["SG", "G", "SF", "PG"] },
  ],
  hockey: [
    { key: "SOG", plural: "shots on goal", positions: ["C", "LW", "RW", "D"] },
    { key: "PTS", plural: "points", positions: ["C", "LW", "RW", "D"] },
    { key: "SV", plural: "saves", positions: ["G"] },
  ],
};

/** The part's own score, as a sport says its points. */
const SCORE_WORD: Record<string, string> = { football: "points", basketball: "points", baseball: "runs", hockey: "goals" };

export const quickOf = (league: string): Counted[] => QUICK[familyOf(league)] ?? [];
export const amountsOf = (league: string): Amount[] => AMOUNTS[familyOf(league)] ?? [];
/** A score counted in the sport's own word, one of it as one ("1 goal", "6 goals": "1 goals so far" on the live test of 12-22). */
export const scoreSaid = (n: number, league: string): string => `${n} ${n === 1 ? scoreWord(league).replace(/s$/, "") : scoreWord(league)}`;

export const scoreWord = (league: string) => SCORE_WORD[familyOf(league)] ?? "points";

/** A game's start, as its sport says it ("from tip-off"): football's and soccer's kickoff, basketball's tip-off, hockey's puck drop,
 *  baseball's first pitch; any other sport's start. */
const START_WORD: Record<string, string> = { football: "kickoff", soccer: "kickoff", basketball: "tip-off", hockey: "puck drop", baseball: "the first pitch" };
/** A game's start, as its sport says it ("from tip-off"): every word on a screen or a refusal that names a game's start reads it here
 *  (release 1.1, the NBA live test: basketball read "Closed at kickoff" in about ten places), and tests/sports-start-word.test.js
 *  fails on a "kickoff" typed anywhere else. A verb ("his game kicks off") says "starts" instead, for every sport. */
export const startWord = (league: string | null | undefined) => START_WORD[familyOf(league ?? "")] ?? "the start";
/** startWord as a line's first word, without its article: "Tip-off 7:30 PM", "First pitch 7:05 PM". */
export const StartWord = (league: string | null | undefined) => {
  const w = startWord(league).replace(/^the /, "");
  return w.charAt(0).toUpperCase() + w.slice(1);
};

const teamOf = (league: string): TeamSport | null => {
  const s = sportOf(league);
  return s && "kinds" in s ? (s as TeamSport) : null;
};

/** Whether a stat is a team's (a flag on a side, a team defense's sack), not a player's: a pool picks players, so it's left out. */
export function teamStat(league: string, key: string): boolean {
  const s = teamOf(league);
  const kind = s?.kinds.find((k) => k.key === key);
  if (kind) return "team" in kind.to;
  return s?.stat(key)?.group === "team-defense";
}

/** Whether a stat is counted from the plays as they happen (a game made mid-game, or on part of one, counts only those). */
export function liveStat(league: string, key: string): boolean {
  const s = sportOf(league);
  return !!s && s.specStats().some((x) => x.key === key && (x as { live?: boolean }).live !== false);
}

type Freq = Record<string, { games: number; points: number; stats: Record<string, [number, number, number | null]> }>;
const FREQS = FREQ as unknown as Freq;
/** The table measured for each sport's main league: another league of the sport (a college's, a check's stand-in) reads its sport's. */
const MAIN: Record<string, string> = { football: "football/nfl", baseball: "baseball/mlb", basketball: "basketball/nba", hockey: "hockey/nhl" };
const freq = new Proxy(FREQS, { get: (t, league: string) => t[league] ?? t[MAIN[familyOf(league)] ?? ""] });

/** How often a stat comes in a game of a league (stat-frequency.json: real finished games), null when it wasn't counted. */
export function perGameOf(league: string, key: string): { perGame: number; share: number } | null {
  const f = freq[league]?.stats[key];
  return f ? { perGame: f[0], share: f[1] } : null;
}
/** A pool choice's per game: its stats' added up. */
export function countedPerGame(league: string, c: Pick<Counted, "points">): number {
  return Object.keys(c.points).reduce((n, k) => n + (perGameOf(league, k)?.perGame ?? 0), 0);
}
/** The game's own points a game (both sides), from the same games. */
export const pointsPerGame = (league: string): number | null => freq[league]?.points ?? null;
export const freqGames = (league: string): number => freq[league]?.games ?? 0;

export type Tier = "often" | "few" | "once" | "long";
export const TIER_WORDS: Record<Tier, string> = { often: "Every few plays", few: "A few times a game", once: "Once or twice a game", long: "Long shots" };

export interface StatRow {
  key: string;
  label: string;
  noun: string;
  perGame: number;
  share: number;
  tier: Tier;
  /** An amount (yards, total bases, points), for an over/under or the most, not a pool's points. */
  amount: boolean;
}

/** The kinds of amounts: a number that's big by nature (yards, bases, points, seconds), never a count of a thing that happens. */
const AMOUNT_KEYS = new Set(["PYDS", "RYDS", "RECYDS", "NPYDS", "SACKYDS", "KRYDS", "PRYDS", "PUNTYDS", "DINTYDS", "KPTS", "TB", "PTS", "PIM", "NP", "PC", "PST", "OUTS", "IP", "TCK", "SOLO"]);

/**
 * Every stat a game can count, most a game first (All stats: the round 5 list): from the frequency table, a pool's (people only)
 * or any (`for: "any"`, an over/under on the game). `live`: only what the plays carry as they happen (a game made mid-game).
 */
export function statRows(league: string, o: { for: "pool" | "any"; live: boolean }): StatRow[] {
  const s = sportOf(league);
  const f = freq[league];
  if (!s || !f) return [];
  const out: StatRow[] = [];
  for (const def of s.stats as StatDef[]) {
    if (def.kind !== "count" || def.place) continue;
    const n = f.stats[def.key];
    if (!n || n[0] <= 0) continue;
    if (o.live && !liveStat(league, def.key)) continue;
    if (o.for === "pool" && teamStat(league, def.key)) continue;
    // A pool's points are a thing that happens, never yards: the amounts are an over/under's (the list's last section).
    if (o.for === "pool" && AMOUNT_KEYS.has(def.key)) continue;
    // A bracket of a stat (a field goal from 40-49 yards, a game allowing 7 to 13) or an attempt beside its make is left to the
    // whole one: the list is what happens, not the book's every column.
    if (/^(PA\d|FGM\d|DSTG|GS|XPA|FGA|FTA|3PA|FGA|AB|PA)$/.test(def.key) || /_/.test(def.key)) continue;
    const amount = AMOUNT_KEYS.has(def.key);
    const per = n[0];
    const tier: Tier = per >= 20 ? "often" : per >= 3 ? "few" : per >= 0.9 ? "once" : "long";
    out.push({ key: def.key, label: def.label, noun: def.noun ?? def.label.toLowerCase(), perGame: per, share: n[1], tier, amount });
  }
  return out.sort((a, b) => b.perGame - a.perGame);
}

/** A pool's choice by its id: a quick one, else one stat by its key (All stats), in its own words. */
export function countedOf(league: string, id: string): Counted | null {
  const q = quickOf(league).find((c) => c.id === id);
  if (q) return q;
  const def = sportOf(league)?.stat(id);
  if (!def || def.kind !== "count") return null;
  const noun = def.noun ?? def.label.toLowerCase();
  void noun;
  return { id: def.key, label: def.label, verb: "", points: { [def.key]: 1 }, icon: "stat", who: familyOf(league) === "baseball" && /^P[A-Z]/.test(def.key) ? "pitcher" : "player", positions: [] };
}

/** "a rushing yard" → "rushing yards": a stat's noun made plural, as its label is. */
export const pluralOf = (league: string, key: string): string => {
  const a = amountsOf(league).find((x) => x.key === key);
  if (a) return a.plural;
  if (key === "score") return scoreWord(league);
  const def = sportOf(league)?.stat(key);
  return (def?.label ?? key).toLowerCase();
};
const nounOf = (league: string, key: string): string => sportOf(league)?.stat(key)?.noun ?? key.toLowerCase();

// ---- when ----

/** Where the game is at your moment (the live view's clock, or live). */
export interface GameAt {
  status: "pre" | "in" | "post";
  /** The period your moment is in (1 before it starts), and its half (baseball's). */
  period: number;
  half?: "top" | "bottom" | null;
  /** Between periods (the last play the period's end): halftime, an intermission, the middle of an inning. */
  between?: boolean;
  /** How much of the period is left (0 to 1), for a share from now. */
  left: number;
  /** The last play at your moment: the next drive is the next one after it. */
  lastPlay: string | null;
  /** Football: whose drive that is (nextDrive), as its side is called ("Chiefs"); null or left out where it isn't known. */
  next?: { id: string; short: string } | null;
  /** Your moment (ms): a part from a moment starts 2 minutes after it. */
  moment: number;
}

/** One of the parts still to start, as the sheet offers it. */
export interface PartChoice {
  id: string;
  /** The chip's words: "2nd half", "From the next drive". */
  label: string;
  /** In a sentence: "in the 2nd half", "from the next drive on". */
  in: string;
  /** Its name with "the": "the 2nd half", "the rest of the game". */
  the: string;
  /** When picks close: "at the 2nd-half kickoff", "in 2 minutes". */
  closes: string;
  /** Null: the whole game, before it starts (a game as any other, its final's stats too). */
  part: PlayWindow | null;
  /** The timeline's lit periods, first to last (whole ones). */
  lit: [number, number];
}

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** Two minutes after Start: basketball's and hockey's stoppages come too fast to pick before (the user, 2026-11-29). */
export const FROM_NOW_MS = 2 * 60_000;

/**
 * The parts of the game still to start at `at` (only those: R5), and the default by the moment (before it starts the whole game;
 * the first half on or at halftime, the 2nd half; later, the rest of the game).
 */
export function partChoices(league: string, at: GameAt): { choices: PartChoice[]; def: string } {
  const s = sportOf(league);
  const fam = familyOf(league);
  const reg = s && "periods" in s ? (s as TeamSport).periods.regulation : 4;
  const word = s && "periods" in s ? (s as TeamSport).periods.word : "quarter";
  const out: PartChoice[] = [];
  const whole: PartChoice = { id: "whole", label: "Whole game", in: "in the game", the: "the game", closes: "at the start", part: null, lit: [1, reg] };
  const p = at.status === "pre" ? 0 : at.period;
  const per = (n: number, label?: string): PartChoice => ({
    id: `p${n}`,
    label: label ?? `${ord(n)} ${word}`,
    in: `in the ${ord(n)} ${word}`,
    the: `the ${ord(n)} ${word}`,
    closes: `when the ${ord(n)} ${word} starts`,
    part: { from: { kind: "period", period: n }, to: { kind: "period", period: n } },
    lit: [n, n],
  });
  if (fam === "baseball") {
    const inning = (n: number, half: "top" | "bottom"): PartChoice => ({
      id: `h${n}${half[0]}`,
      label: `${half === "top" ? "Top" : "Bottom"} ${ord(n)}`,
      in: `in the ${half} of the ${ord(n)}`,
      the: `the ${half} of the ${ord(n)}`,
      closes: `when the ${half} of the ${ord(n)} starts`,
      part: { from: { kind: "period", period: n, half }, to: { kind: "period", period: n, half } },
      lit: [n, n],
    });
    if (at.status === "pre") {
      out.push(whole, { id: "f5", label: "First 5 innings", in: "in the first 5 innings", the: "the first 5 innings", closes: "at the first pitch", part: { from: { kind: "start" }, to: { kind: "period", period: 5, half: "bottom" } }, lit: [1, 5] });
      out.push({ id: "l4", label: "From the 6th", in: "from the 6th on", the: "the 6th on", closes: "when the 6th starts", part: { from: { kind: "period", period: 6, half: "top" }, to: { kind: "end" } }, lit: [6, reg] });
      return { choices: out, def: "whole" };
    }
    // The next half inning: the bottom of this one, or the top of the next.
    const [ni, nh]: [number, "top" | "bottom"] = at.half === "top" ? [p, "bottom"] : [p + 1, "top"];
    out.push({ ...inning(ni, nh) });
    if (p + 1 <= reg) {
      const to = Math.min(reg, p + 3);
      if (to > p + 1) out.push({ id: `n${p + 1}`, label: `Next ${to - p} innings`, in: `in the ${ord(p + 1)} to the ${ord(to)}`, the: `the ${ord(p + 1)} to the ${ord(to)}`, closes: `when the ${ord(p + 1)} starts`, part: { from: { kind: "period", period: p + 1, half: "top" }, to: { kind: "period", period: to, half: "bottom" } }, lit: [p + 1, to] });
    }
    out.push({ id: "rest", label: "The rest of the game", in: nh === "top" ? `from the ${ord(ni)} on` : `from the bottom of the ${ord(ni)} on`, the: "the rest of the game", closes: `when the ${nh} of the ${ord(ni)} starts`, part: { from: { kind: "period", period: ni, half: nh }, to: { kind: "end" } }, lit: [ni, Math.max(ni, reg)] });
    return { choices: out, def: "rest" };
  }
  const halves = reg % 2 === 0;
  const H = reg / 2;
  if (at.status === "pre") {
    out.push(whole);
    if (halves) {
      out.push({ id: "h1", label: "1st half", in: "in the 1st half", the: "the 1st half", closes: "at the start", part: { from: { kind: "start" }, to: { kind: "period", period: H } }, lit: [1, H] });
      out.push({ id: "h2", label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: fam === "football" ? "at the 2nd-half kickoff" : "when the 2nd half starts", part: { from: { kind: "period", period: H + 1 }, to: { kind: "end" } }, lit: [H + 1, reg] }); // start-word: football
    } else out.push(per(1));
    out.push(per(reg, `${ord(reg)} ${word}`));
    return { choices: out, def: "whole" };
  }
  if (halves && p <= H) out.push({ id: "h2", label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: fam === "football" ? "at the 2nd-half kickoff" : "when the 2nd half starts", part: { from: { kind: "period", period: H + 1 }, to: { kind: "end" } }, lit: [H + 1, reg] }); // start-word: football
  // The next period alone (the 3rd quarter at halftime; hockey's next), and the last.
  if (p + 1 <= reg) out.push(per(p + 1));
  if (p + 1 < reg) out.push(per(reg));
  if (fam === "football") {
    if (at.lastPlay) out.push({ id: "rest", label: at.next ? `From the ${owns(at.next.short)} next drive` : "From the next drive", in: at.next ? `from ${driveThe(at.next.short)} on` : "from the next drive on", the: "the rest of the game", closes: at.next ? "at its first snap" : "at the next drive's first snap", part: { from: { kind: "next-unit", after: at.lastPlay }, to: { kind: "end" } }, lit: [Math.max(1, p), reg] });
  } else {
    out.push({ id: "rest", label: "The rest of the game", in: "in the rest of the game", the: "the rest of the game", closes: "in 2 minutes", part: { from: { kind: "moment", at: at.moment + FROM_NOW_MS }, to: { kind: "end" } }, lit: [Math.max(1, p), reg] });
  }
  const def = halves && p <= H && out.some((c) => c.id === "h2") ? "h2" : out.some((c) => c.id === "rest") ? "rest" : (out[0]?.id ?? "rest");
  return { choices: out, def };
}

/**
 * The calls on offer at `at` (only while the game's on): `sides` away first, then home; `score` each side's at your moment. Football
 * needs your moment's last play (the next drive is the one after it).
 */
export function callChoices(league: string, at: GameAt, sides: { id: string; short: string }[], score: Record<string, number> = {}): CallChoice[] {
  if (at.status !== "in") return [];
  const fam = familyOf(league);
  const next: PlayWindow = { from: { kind: "moment", at: at.moment + 1, ...(at.lastPlay ? { after: at.lastPlay } : {}) }, to: { kind: "score" } };
  const words = (label: string, the: string, closes: string): PartWords => ({ label, in: `on ${the}`, the, closes });
  const out: CallChoice[] = [];
  if (fam === "football") {
    if (at.lastPlay) out.push({ id: "drive", ask: driveAsk(at.next?.short), title: at.next ? `${owns(at.next.short)} next drive` : "Next drive, either team", closes: "at the drive's first snap", part: { from: { kind: "next-unit", after: at.lastPlay }, to: { kind: "unit" } }, words: words(at.next ? `${owns(at.next.short)} next drive` : "Next drive, either team", driveThe(at.next?.short), "at the drive's first snap"), ...(at.next ? { ofName: at.next.short } : {}) });
    out.push({ id: "next", ask: "Who scores next?", title: "Next score", closes: "at the next play", part: next, words: words("Next score", "the next score", "at the next play") });
  } else if (fam === "hockey" || fam === "soccer") {
    out.push({ id: "next", ask: "Who scores the next goal?", title: "Next goal", closes: "at the next play", part: next, words: words("Next goal", "the next goal", "at the next play") });
  } else if (fam === "basketball") {
    // First to the next ten points past the leader's, with ten to go at least: "First to 60?" at 48-45.
    const top = Math.max(0, ...sides.map((x) => score[x.id] ?? 0));
    const points = Math.ceil((top + 10) / 10) * 10;
    out.push({ id: "reach", ask: `First to ${points}?`, title: `First to ${points}`, closes: "in 2 minutes", part: { from: { kind: "moment", at: at.moment + FROM_NOW_MS }, to: { kind: "reach", points } }, words: words(`First to ${points}`, `first to ${points}`, "in 2 minutes"), points });
  } else if (fam === "baseball") {
    // The next half inning, its batting side (the away side bats in the top).
    const [inning, half]: [number, "top" | "bottom"] = at.half === "top" ? [at.period, "bottom"] : [at.period + 1, "top"];
    const bats = half === "top" ? sides[0] : sides[1];
    const where = `the ${half} of the ${ord(inning)}`;
    out.push({ id: "half", ask: `Do the ${bats?.short ?? "batters"} score in ${where}?`, title: `${half === "top" ? "Top" : "Bottom"} ${ord(inning)}: a run?`, closes: `when ${where} starts`, part: { from: { kind: "period", period: inning, half }, to: { kind: "period", period: inning, half } }, words: words(`${half === "top" ? "Top" : "Bottom"} ${ord(inning)}`, where, `when ${where} starts`), ofName: bats?.short });
  }
  return out;
}

/** How much of a regulation game a choice covers (for a line), at `at`. */
export function shareOf(league: string, c: PartChoice, at: GameAt): number {
  const s = sportOf(league);
  const reg = s && "periods" in s ? (s as TeamSport).periods.regulation : 4;
  if (!c.part) return 1;
  return partShare(reg, c.part, { period: Math.max(1, at.period), left: at.left });
}

/** An over/under's line: a whole game's number over the part's share, a half point (lines.ts). */
export const lineOver = (perGame: number, share: number) => lineFor(perGame, share);

// ---- the game ----

const QUESTION_BASE = { spec: 1, pool: { of: "cast", where: null }, get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: "total" }, closes: "start" };

/**
 * The spec a choice makes (its span is the starter's: the one game), or why it can't be made. A part of the game counts only what
 * the plays carry as they happen; the whole game made before it starts is any game.
 */
export function makeSpec(league: string, ask: MakeAsk): { spec: Record<string, unknown> } | { why: string } {
  const s = sportOf(league);
  if (!s) return { why: "That sport isn't one a game is made on here" };
  const part = ask.part ? { part: ask.part } : {};
  if (ask.kind === "pool") {
    const c = countedOf(league, ask.stat);
    if (!c) return { why: "Say what counts" };
    const n = ask.count ?? 1;
    if (!Number.isInteger(n) || n < 1 || n > MAX_EACH) return { why: `Each of you picks 1 to ${MAX_EACH}` };
    if (Object.keys(c.points).some((k) => teamStat(league, k))) return { why: "A pool picks players: that one's a team's" };
    // A draft in turns (round 7): nobody shares, a minute a pick, someone away drafted for from their queue.
    const turns = ask.how === "draft";
    const get = turns ? { by: "draft", each: n, order: "snake", own: "exclusive" } : { by: "draft", each: n, order: "blind", own: "shared" };
    const room = turns ? { extras: { draft: { at: null, timer: 60, away: "queue" } } } : {};
    return { spec: { spec: 1, pool: { of: "cast", where: c.who === "hitter" ? { positions: ["batters"] } : c.who === "pitcher" ? { positions: ["pitchers"] } : null }, get, count: { all: true }, score: { by: "stats", points: c.points }, rank: { by: "total" }, closes: "start", ...room, ...part } };
  }
  const w = wordsOk(ask.words);
  if (!w) return { why: "Say when" };
  // Its picks show as they're made, as every sports pick game's do (the user, 2026-12-19: "Don't hide picks until kickoff").
  const q = { id: ask.kind, points: 1, asked: "each", closes: "start", shown: "picked" };
  if (ask.kind === "call") {
    const t = ask.part?.to.kind;
    const said = callAsk(ask, w, league);
    if (ask.call === "drive" && t === "unit") return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: said, answer: "choice", options: [...DRIVE_ENDS], settle: { by: "final", take: "call" } }], ...part } };
    if (ask.call === "next" && t === "score") return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: said, answer: "side", ...(/ or /.test(ask.ofName ?? "") ? {} : { draw: true }), settle: { by: "final", take: "call" } }], ...part } };
    if (ask.call === "reach" && t === "reach") return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: said, answer: "side", settle: { by: "final", take: "call" } }], ...part } };
    const w2 = ask.part?.asks;
    if (w2) {
      const stat = "stat" in w2 ? w2.stat : undefined;
      if (!said || (stat !== undefined && !s.stat(stat))) return { why: "That call isn't one on this game" };
      const call = { ...q, ask: said, settle: { by: "final", take: "call" } };
      if (ask.call === "yes" && (w2.kind === "scores" || w2.kind === "total")) return { spec: { ...QUESTION_BASE, ask: [{ ...call, answer: "yesNo" }], ...part } };
      if (ask.call === "more" && w2.kind === "more") return { spec: { ...QUESTION_BASE, ask: [{ ...call, answer: "choice", options: w2.of.map((x) => x.name) }], ...part } };
      if (ask.call === "outscores" && w2.kind === "outscores") return { spec: { ...QUESTION_BASE, ask: [{ ...call, answer: "side" }], ...part } };
      return { why: "That call isn't one on this game" };
    }
    if (ask.call === "half" && t === "period") return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: said, answer: "overUnder", line: 0.5, settle: { by: "final", take: "total" } }], ...part } };
    return { why: "That call isn't one on this game" };
  }
  if (ask.kind === "winner") return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: `Who wins ${w.the}?`, answer: "side", settle: { by: "final", take: "winner" } }], ...part } };
  if (ask.kind === "most") {
    if (!s.stat(ask.stat)) return { why: "Say which number" };
    const of = ask.between;
    if (of !== undefined && !(Array.isArray(of) && of.length >= 2 && of.every((x) => typeof x === "string" && /^[a-z]+:[\w.-]{1,40}$/.test(x)))) return { why: "Say whose number" };
    return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: `Who has ${of ? "more" : "the most"} ${pluralOf(league, ask.stat)} ${w.in}?`, answer: "person", from: "cast", settle: { by: "stat", stat: ask.stat, take: "most", ...(of ? { of } : {}) } }], ...part } };
  }
  if (ask.kind === "ou") {
    const line = ask.line;
    if (typeof line !== "number" || !Number.isFinite(line) || line <= 0 || Math.abs(line * 2 - Math.round(line * 2)) > 1e-9 || Number.isInteger(line)) return { why: "A line is a half point, so nobody pushes" };
    if (ask.stat !== "score" && !s.stat(ask.stat)) return { why: "Say which number" };
    if (ask.of != null && (typeof ask.of !== "string" || !/^[a-z]+:[\w.-]{1,40}$/.test(ask.of))) return { why: "Say whose number" };
    const settle = ask.stat === "score" ? { by: "final", take: "total" } : { by: "stat", stat: ask.stat, take: "value", ...(ask.of ? { of: ask.of } : {}) };
    return { spec: { ...QUESTION_BASE, ask: [{ ...q, ask: ouQuestion(league, ask, w), answer: "overUnder", line, settle }], ...part } };
  }
  return { why: "Say what kind of game" };
}

/** A part's words, as short plain text (the sheet's; they only ever go into a sentence). */
function wordsOk(w: unknown): PartWords | null {
  if (!w || typeof w !== "object") return null;
  const o = w as Record<string, unknown>;
  const ok = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 60 && /^[\w .,'’-]+$/.test(v);
  return ok(o.label) && ok(o.in) && ok(o.the) && ok(o.closes) ? { label: o.label as string, in: o.in as string, the: o.the as string, closes: o.closes as string } : null;
}

function ouQuestion(league: string, ask: MakeAsk, words?: Pick<PartChoice, "in">): string {
  const what = pluralOf(league, ask.stat);
  const when = words?.in ?? "";
  const name = typeof ask.ofName === "string" && /^[\p{L} .'’-]{1,40}$/u.test(ask.ofName) ? ask.ofName : null;
  // A prompt's says the whole number over the line, with no half and no over or under to work out (the same answers underneath).
  if (ask.prompt && typeof ask.line === "number") return `${name ? `${name} gets ` : ""}${Math.floor(ask.line) + 1} or more ${what}${when ? ` ${when}` : ""}?`;
  return `Over or under ${ask.line} ${what}${name ? ` for ${name}` : ""}${when ? ` ${when}` : ""}?`;
}

/** A call's question, from its kind (and a half inning's batting side, a first-to's number): never the sheet's own words. */
function callAsk(ask: MakeAsk, w: PartWords, league: string): string {
  const name = typeof ask.ofName === "string" && TEAM_NAME.test(ask.ofName) ? ask.ofName : null;
  if (ask.part?.asks) return askedOf(league, ask.part, ask.part.asks, name) ?? "";
  if (ask.call === "drive") return driveAsk(name);
  if (ask.call === "reach") return Number.isInteger(ask.points) ? `First to ${ask.points}?` : "Who gets there first?";
  if (ask.call === "half") return `Do the ${name ?? "batters"} score in ${w.the}?`;
  if (ask.call === "next" && name && / or /.test(name)) return `Who scores next, ${name}?`;
  return w.the === "the next goal" ? "Who scores the next goal?" : "Who scores next?";
}

/** When a part's over, as a question says it: "by halftime", "by the end of the game". */
export function byWords(part: Pick<PlayWindow, "to">): string {
  const t = part.to;
  if (t.kind !== "period") return "by the end of the game";
  return t.period === 2 ? "by halftime" : `by the end of the ${ord(t.period)} quarter`;
}
/** A two-answer call's question, whole, as every screen away from the plate says it; null where a name it needs isn't one. */
function askedOf(league: string, part: PlayWindow, a: PlayAsk, name: string | null): string | null {
  const quick = quickAsk(a);
  if (quick || a.kind === "quick") return quick && quick.sport.text(quick.a, name);
  const by = byWords(part);
  if (a.kind === "outscores") return "Who scores more in the 2nd half?";
  if (a.kind === "scores") {
    if (!a.team) return `A touchdown ${by === "by halftime" ? "before halftime" : by}?`;
    return name && `Do the ${name} score ${part.to.kind === "unit" ? "on their next drive" : `again ${by}`}?`;
  }
  if (a.kind === "total") return a.of && a.stat ? name && `${name} gets to ${a.to} ${pluralOf(league, a.stat)} ${by}?` : `Do the two teams get to ${a.to} ${scoreWord(league)} between them ${by}?`;
  return a.of?.length === 2 && a.of.every((x) => TEAM_NAME.test(x.name)) ? `Who has more ${pluralOf(league, a.stat)} ${by}, ${a.of[0].name} or ${a.of[1].name}?` : null;
}

/** The game in one sentence, the same on the sheet, the push and the card (R3), and its name and close. */
export function makeWords(league: string, ask: MakeAsk, part: PartWords = ask.words): { name: string; sentence: string; closes: string; how: string } {
  if (ask.kind === "call") return { name: `Call · ${part.label}`, sentence: callAsk(ask, part, league), closes: `Calls close ${part.closes}`, how: "One tap each: everyone calls it" };
  if (ask.kind === "pool") {
    const c = countedOf(league, ask.stat);
    const n = ask.count ?? 1;
    const who = c?.who ?? "player";
    const whom = `${n} ${n === 1 ? who : `${who}s`}`;
    const turns = ask.how === "draft";
    const picks = turns ? "drafts" : "picks";
    const sentence = c?.verb ? `Each of us ${picks} ${whom} to ${c.verb} ${part.in}.` : `Each of us ${picks} ${whom}: a point for every ${nounOf(league, ask.stat)} ${part.in}.`;
    return {
      name: `${c?.label ?? "Stat"} ${turns ? "draft" : "pool"} · ${part.label}`,
      sentence,
      closes: turns ? `The draft is before ${part.the} starts` : `Picks close ${part.closes}`,
      how: turns ? "Everyone drafts together · a minute a pick" : "Picked in private · two of you can share a player",
    };
  }
  if (ask.kind === "ou") return { name: `Over/under · ${part.label}`, sentence: ouQuestion(league, ask, part), closes: `Calls close ${part.closes}`, how: "Over or under: everyone calls it" };
  if (ask.kind === "winner") return { name: `Who wins ${part.the}`, sentence: `Who wins ${part.the}?`, closes: `Calls close ${part.closes}`, how: "Pick a side: everyone calls it" };
  return { name: `Most ${pluralOf(league, ask.stat)} · ${part.label}`, sentence: `Who has the most ${pluralOf(league, ask.stat)} ${part.in}?`, closes: `Calls close ${part.closes}`, how: "Name one player: everyone calls it" };
}
