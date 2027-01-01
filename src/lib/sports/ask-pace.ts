import { FOOTBALL_PACE } from "./ask-football";
import { changesAt, playOf } from "./call-fair";
import { nextCall, SETTLE_MS, type CallPrompt, type NextCall, type PromptIn, type PromptKind } from "./call-prompt";
import { CHIPS, DOUBLE } from "./call-points";
import { standingOf } from "./call-view";
import { BASKETBALL_PACE, HOCKEY_PACE } from "./pace-breaks";
import type { MakeAsk } from "./make-game";
import type { Play } from "./sport";

// How often a game asks (docs/design-round/football-questions-spec.md; the user, 2026-12-31: yes to about eighteen a game, one at each of television's breaks). What every sport's have in
// common is here, with nothing of any one of them; which of its breaks are ad breaks, what it can ask at one, when it's quiet and how likely each answer is, is a sport's own, in a file of its own
// (ask-football.ts) that's added to `paces` below. Pure, from the plays up to your moment, as call-prompt.ts is: the same plays give the same questions on every phone.
//
// The rule: one at every ad break. If nothing that's already on will be known in the next few minutes, a quick one (quick.ts); if something will, a long one, while there are fewer than
// `LONG` of those. So there's always one on what's about to happen, and two or three on the game.

/** Real time from one to the next, at the least. (In football it's what a touchdown, its extra point and the stop after it need to be one break.) */
export const GAP_MS = 4 * 60_000;
/** The most of the long ones on at once. */
export const LONG = 3;
/** A quick one isn't asked when one answer's likelier than this: nearer even than a long one has to be (call-prompt.ts FAIR), since it's over in minutes and there's another along. */
export const EVEN = 0.63;
/** One that somebody asked for can lean more: it's theirs, and it has to still fit when its turn comes, a drive or an hour after they picked it. (In football a line to get to fits 56 turns in 100 at 63,
 *  and 89 at this.) */
export const THEIRS = 0.75;

export type QuickMade = { kind: PromptKind; make: MakeAsk; odds: Record<string, number>; team: string | null; people: string[]; /** What its odds are fitted on (scripts/dev-test/call-odds.js --quick). */ fit?: { key: string; x: number[] } };

/** Whichever hasn't been asked for longest first, never the last one's again; the list's own order settles a tie. */
export function byTurn<K extends PromptKind>(kinds: readonly K[], asked: { kind: PromptKind }[]): K[] {
  const since = (k: K) => asked.map((x) => x.kind).lastIndexOf(k);
  return kinds.filter((k) => k !== asked[asked.length - 1]?.kind).sort((a, b) => since(a) - since(b));
}
/** One with the chips there are for it: double in the game's last part. */
export const chipped = (q: CallPrompt, late: boolean): CallPrompt => ({ ...q, make: { ...q.make, chips: late ? DOUBLE : CHIPS } });

/** A sport's own: what it asks, and when. */
export interface PaceSport {
  /** Its leagues': "football" of "football/nfl". */
  family: string;
  /** Which of them, where it isn't every one: the NBA's quarters are twelve minutes, and nobody else's are. */
  only?: (league: string) => boolean;
  /** Every question of the game so far, in order. */
  questions: (o: PromptIn) => CallPrompt[];
  /** Every quick one there could be after a play. `even`: none with an answer likelier than this; not said, a little more than one of ours can be, for holding another phone's to. */
  quick: (o: PromptIn, i: number, even?: number) => CallPrompt[];
  /** The first of a night that starts while they're playing. */
  first: (o: PromptIn, moment: number) => CallPrompt | null;
  /** Every one that could have been, for holding another phone's to (`quick`); not said, and it's by football's own rules. */
  firsts?: (o: PromptIn, moment: number) => CallPrompt[];
  /** When the next one comes. `starts`: when it was to begin. */
  next: (o: Parameters<typeof nextCall>[0] & { starts?: number | null }) => NextCall | null;
  /** Which of its kinds are about the next few minutes, and not one of the big ones. */
  soon: (kind: PromptKind) => boolean;
  /** How it's said: where they come, about how many a game there are and how many of them are big ones, and the last part of the game, when chips are double; and an answer that came after it began, where that isn't a snap. */
  words: { every: string; all: number; big: number; late: string; began?: string };
  /** What anybody watching can ask, for a sport that has it. */
  asks?: PaceAsks;
}

/** What somebody can ask for, as it's offered: about whatever's next and not the break you're in, so it's as good in ten minutes as it is now. */
export interface AskItem {
  kind: PromptKind;
  /** Whoever it's about, by ESPN's number, where it's about somebody. */
  man?: string;
  words: string;
  /** What's true so far, or how often it happens. */
  says: string;
}
/** A sport's own part of people asking (docs/design-round/football-questions-spec.md, section 4). The line, whose turn it is and what's said of it have nothing of any sport in them: ask-line.ts, ask-words.ts. */
export interface PaceAsks {
  /** What there is to ask from where the game is, in the order it's offered. */
  menu: (o: PromptIn) => AskItem[];
  /** One that's been asked for, as the menu would say it; null for one it couldn't. */
  say: (o: PromptIn, kind: string, man?: string) => AskItem | null;
  /** Whether a break's question of ours is one that somebody's can come in the place of. */
  turn: (o: PromptIn, i: number, q: CallPrompt) => boolean;
  /** Whether one about him has to wait: it's the other side's turn at it. */
  waits: (o: PromptIn, i: number, man: string) => boolean;
  /** Which of them are about somebody, and have to say who. */
  men: PromptKind[];
  /** What's asked where one doesn't fit as its turn comes, the nearest first. */
  near: Partial<Record<PromptKind, PromptKind[]>>;
  /** There'll be no more turns in this game. */
  over: (plays: Play[]) => boolean;
  /** Where they come, more than one of them: "ad breaks". */
  at: string;
  /** A party's rooms have it, and a couch doesn't yet: what's asked there goes straight up. */
  rooms?: true;
}
/** A sport that asks at its breaks adds its own here, and its quick ones to quick.ts. (As it's asked for: each of them reads this file too.) */
const paces = (): PaceSport[] => [FOOTBALL_PACE, BASKETBALL_PACE, HOCKEY_PACE];
const paceOf = (league: string): PaceSport | undefined => paces().find((s) => s.family === league.split("/")[0] && (s.only?.(league) ?? true));
/** Whether a game of this league's has questions at its breaks. */
export const asksIn = (league: string): boolean => !!paceOf(league);
export const paceWords = (league: string): PaceSport["words"] => (paceOf(league) ?? FOOTBALL_PACE).words;

/** How often somebody would be asked, on their own phone: at every ad break, only the big ones (football's: a player's number, both teams' points, the 2nd half), or never. */
export type Often = "all" | "big" | "none";
/** Whether one's for them. */
export const wants = (often: Often, q: Pick<CallPrompt, "kind">): boolean => often === "all" || (often === "big" && !paces().some((s) => s.soon(q.kind)));

const two = (o: PromptIn) => (o.sides.length === 2 ? paceOf(o.league) : undefined);
/** Every question of the game so far, in order. */
export const questionsOf = (o: PromptIn): CallPrompt[] => two(o)?.questions(o) ?? [];
/** Every quick one there could be after a play, whatever's been asked: what a room's question is held to (play/room/questions.ts). */
export const quickAt = (o: PromptIn, i: number, even?: number): CallPrompt[] => two(o)?.quick(o, i, even) ?? [];
/** What a sport says of people asking; undefined where nobody can. */
export const asksOf = (league: string): PaceAsks | undefined => paceOf(league)?.asks;
/** And on a game with your couch. */
export const asksOnCouch = (league: string): PaceAsks | undefined => ((x) => (x?.rooms ? undefined : x))(asksOf(league));
/** One of the line. */
export interface Ahead {
  id: string;
  kind: string;
  man?: string;
}
/** Whose turn it is at a break, and what they ask: where the question we'd have asked there is one that gives its place up, whoever's first in the line has it. Theirs as they picked it if it fits; if it
 *  doesn't, the nearest to it that does. One about somebody whose side hasn't the ball keeps its place and waits. Null where it's ours to ask. `line`: first first, as it was when the break came;
 *  `all`: every question of the game so far, ours and theirs: nothing's asked twice at once. */
export function theirTurn(o: PromptIn, q: CallPrompt, line: Ahead[], all: CallPrompt[], even = THEIRS): { q: CallPrompt; want: string } | null {
  const sport = two(o);
  const i = sport?.asks && line.length ? askedAt(q, o.plays) : null;
  if (!sport?.asks || i == null || i < 0 || !sport.asks.turn(o, i, q)) return null;
  const upTo = o.plays.slice(0, i + 1);
  const on = all.filter((x) => x.at < q.at && standingOf(x.make, upTo, false).answer == null);
  const can = sport.quick(o, i, even).filter((x) => !on.some((y) => y.kind === x.kind && y.people[0] === x.people[0] && y.team === x.team));
  for (const w of line) {
    const own = can.find((x) => x.kind === w.kind && (!w.man || x.people[0] === w.man));
    if (own) return { q: own, want: w.id };
    if (w.man && sport.asks.waits(o, i, w.man)) continue;
    const near = sport.asks.near[w.kind as PromptKind] ?? Object.values(sport.asks.near)[0] ?? [];
    const next = near.map((k) => can.find((x) => x.kind === k)).find((x) => x);
    if (next) return { q: next, want: w.id };
  }
  return null;
}
/** The first of a night that starts while they're playing, before any break; null where there's nothing near even to ask. */
export const firstAt = (o: PromptIn, moment: number): CallPrompt | null => two(o)?.first(o, moment) ?? null;
/** Every one it could have been; null where the sport doesn't say. */
export const firstsAt = (o: PromptIn, moment: number): CallPrompt[] | null => two(o)?.firsts?.(o, moment) ?? null;
/** When the next one comes, for whoever's looked away; null where there's nothing to say yet. */
export const nextAsk = (league: string, o: Parameters<PaceSport["next"]>[0]): NextCall | null => (paceOf(league)?.next ?? nextCall)(o);
/** Where among the plays one was asked: its break's own, or -1 for one from before the first of them. Null for a play that hasn't come. */
export function askedAt(q: Pick<CallPrompt, "id" | "make">, plays: Play[]): number | null {
  if (q.make.part?.from.kind === "start") return -1;
  const i = plays.findIndex((p) => p.id === playOf(q.id));
  return i < 0 ? null : i;
}

/** The last whose time has come at `moment`, once the play's been seen, while it's still worth bringing up. */
export function dueAt(all: CallPrompt[], moment: number): CallPrompt | null {
  const q = all.findLast((x) => x.at + SETTLE_MS <= moment);
  return q && moment < q.until ? q : null;
}
/** The one to bring up: that, where nothing's been played since that changes it. */
export const questionNow = (all: CallPrompt[], plays: Play[], moment: number): CallPrompt | null => ((q) => (q && changesAt(q, plays) == null ? q : null))(dueAt(all, moment));
