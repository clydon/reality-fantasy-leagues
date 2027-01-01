import { ballAt, type Ball } from "../../../lib/sports/call-odds";
import { SAME_BREAK_MS, addLines, breakOf, built, fairOf, ofKind, playersNow, promptsOf, standAt, stillUp, type Break, type CallPrompt, type Now, type PromptIn, type PromptKind, type Stand, type Used } from "@/lib/sports/call-prompt";
import { changesAt, snapOf } from "@/lib/sports/call-fair";
import { standingOf, viewOf } from "@/lib/sports/call-view";
import { nextDrive } from "@/lib/sports/make-game";
import type { Play, Stats } from "@/lib/sports/sport";
import FIT from "../../../lib/sports/quick-odds.json";

// Football's questions more often (docs/design-round/football-questions-spec.md; BACKLOG 1126 and 796): the drawing's picker, for the lab and for the
// counts (scripts/dev-test/calls-how-many.js --pace, night-numbers.js --pace). Nothing live reads it. If it's yes, its rule and its kinds go into
// src/lib/sports/call-prompt.ts, which stays the only picker there is.
//
// Two halves. The long ones are today's, word for word (call-prompt.ts ofKind): a player's number, both teams' points, the 2nd half. The quick ones are new: about the drive that's about to
// start, or the down that's coming up, known in a few minutes. The rule: a question at each of television's own breaks, and if nothing of the last ones will be known on this drive, a quick
// one. So there's always one on the drive you're looking at, and two or three on the game.
// Pure, from the plays up to the break, as the app's own are.

export type QuickKind = "line" | "score" | "first" | "catch" | "how" | "ball" | "down" | "before" | "opens";
export type Kind = QuickKind | PromptKind;
/** Whose drive a quick one's about: the one about to start, or the one that's stopped. */
type Drive = "next" | "here" | null;

export interface Question {
  /** The break it came at (its play's), and where that is among the plays. */
  id: string;
  i: number;
  at: number;
  brk: Break | "other" | "start";
  kind: Kind;
  quick: boolean;
  /** What's true now, and the question; the question on one line. */
  lead: string;
  ask: string;
  short: string;
  answers: { value: string; label: string; team?: string; person?: string }[];
  odds: Record<string, number>;
  team: string | null;
  people: string[];
  drive: Drive;
  /** The home side, which the ball's place is measured from. */
  home: string;
  /** A line to get to: yards from the end zone they're after. */
  line?: number;
  /** The period it's over with. */
  period?: number;
  /** One of today's, whole. */
  prompt?: CallPrompt;
  /** Of who has the ball at a quarter's end: whose its odds are worked out for. */
  mine?: string;
  /** What its odds were read from (call-odds.js --quick fits them). */
  fit?: { key: string; x: number[] };
}

export interface Pace {
  /** Real time from one question to the next, at the least. */
  gapMs: number;
  /** Which breaks: television's own; those and every time the ball changes hands; those and a team's own timeout. */
  at: "tv" | "ball" | "all";
  /** The most of the long ones open at once. */
  long: number;
  /** One before the kickoff, and one before the 2nd half's: nothing's shutting either. */
  starts?: boolean;
  /** Two at every break: a quick one and a long one. The only way there is to more than there are breaks. */
  two?: boolean;
}
/** What was counted beside today's: every one of television's breaks; those, and whenever the ball changes hands or a side takes a timeout; and two at every break. */
export const PACES: Record<string, Pace> = {
  "18": { gapMs: 4 * 60_000, at: "tv", long: 3, starts: true },
  "25": { gapMs: 1.5 * 60_000, at: "all", long: 4, starts: true },
  "35": { gapMs: 3 * 60_000, at: "tv", long: 6, starts: true, two: true },
};
/** Not asked when one answer's likelier than this: nearer even than a long one has to be, since it's over in minutes and there's another along. */
const EVEN = 0.63;
/** One a person picked may lean more: it's theirs, and it has to still fit when its turn comes (at 63 a line to get to fits 56% of turns; at 75, 89%). */
const THEIRS = 0.75;
/** This far apart in the 4th quarter and nobody's waiting to see who scores: only who does what. */
const GONE = 17;
/** The one that's drawn. */
export const PACE = PACES["18"];

const PAUSE = /timeout|warning|^end/;
const kick = (p: Play) => p.kind === "kickoff" || /\bkicks (onside )?-?\d+ yards? from\b/.test(p.text);
const snap = (p: Play) => !PAUSE.test(p.kind) && !kick(p);
const spotOf = (p: Play | undefined) => (p?.spot?.sport === "football" ? p.spot : null);
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const kept = (p: number) => Math.min(0.95, Math.max(0.05, p));
const W = FIT as unknown as Record<string, number[]>;
/** How likely the first of a quick one's answers is. */
export const chanceOf = (key: string, x: number[]) => (W[key] ? kept(sig(W[key].reduce((n, w, i) => n + w * x[i], 0))) : 0.5);

/** The last snap there's been, and the yards its side has to go. */
function hereOf(plays: Play[], home: string) {
  const i = plays.findLastIndex(snap);
  const s = spotOf(plays[i]);
  if (!s?.ball || s.yardLine == null || s.down == null || s.distance == null || s.ball !== plays[i].team) return null;
  return { team: s.ball, toGo: s.ball === home ? 100 - s.yardLine : s.yardLine, down: s.down, distance: s.distance };
}
const leadOf = (p: Play, team: string) => Object.entries(p.score ?? {}).reduce((n, [t, v]) => n + (t === team ? v : -v), 0);

/** Every quick one there could be after a play, each with how likely its first answer is. */
export function quickOnes(o: PromptIn, at: Stand, fair: boolean | number = true): Omit<Question, "id" | "i" | "at" | "brk">[] {
  const even = fair === true ? EVEN : fair || 1;
  const { plays, now } = at;
  const last = plays[plays.length - 1];
  const home = o.sides[1].id;
  const next = nextDrive(plays, o.sides);
  // (Between two drives, or in the middle of one that goes on after the break.)
  const here = hereOf(plays, home);
  const going = !!here && here.team === plays[plays.findLastIndex(snap)]?.team && !over(plays);
  const side = going ? o.sides.find((s) => s.id === here!.team)! : next;
  if (!side || (now.between && now.period === 2 && !next)) return [];
  const ball: Ball = going ? { team: here!.team, toGo: here!.toGo } : ballAt(plays, home, side.id);
  const known = going || !(ball.toGo === 75);
  const toGo = known ? ball.toGo : 70;
  const half = now.period <= 2 ? 1 : 0;
  const left = (now.between ? 0 : now.left) + (now.period % 2 === 1 ? 900 : 0);
  const short = now.between && now.period === 2 ? 0 : Math.max(0, 1 - left / 600);
  const up = leadOf(last, side.id);
  const pts = o.total == null || o.homeBy == null ? 0 : ((o.total + (side.id === home ? o.homeBy : -o.homeBy)) / 2 - 22.5) / 5;
  const out: Omit<Question, "id" | "i" | "at" | "brk">[] = [];
  const put = (q: Partial<Question> & Pick<Question, "kind" | "lead" | "ask" | "short">, key: string, x: number[], two: [Question["answers"][number], Question["answers"][number]]) => {
    const p = chanceOf(key, x);
    if (Math.max(p, 1 - p) > even) return;
    const pc = Math.round(100 * p);
    out.push({ quick: true, team: side.id, people: [], drive: going ? "here" : "next", home, ...q, answers: two, odds: { [two[0].value]: pc, [two[1].value]: 100 - pc }, fit: { key, x } });
  };
  const yesNo: [Question["answers"][number], Question["answers"][number]] = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
  const has = `${side.short} ball`;
  // A half's last three minutes can end before a drive does.
  const room = !(now.period % 2 === 0 && !now.between && now.left < 180);
  if (!going && room) {
    // A line to get to, on the field for everybody to see: the middle of it, or their 20 for a side that starts near it.
    const line = toGo >= 60 ? 50 : toGo > 38 ? 20 : 0;
    if (line) put({ kind: "line", line, lead: has, ask: `Do the ${side.short} ${line === 50 ? "get past midfield" : `get inside the ${line}`}?`, short: `${side.short} past ${line === 50 ? "midfield" : `the ${line}`}?` }, `line${line}`, [1, (toGo - (line === 50 ? 70 : 50)) / 10, half * short, known ? 0 : 1, pts], yesNo);
    put({ kind: "score", lead: has, ask: `Do the ${side.short} score on this drive?`, short: `${side.short} score on this drive?` }, "score", [1, (toGo - 70) / 20, ((toGo - 70) / 20) ** 2, half * short, known ? 0 : 1, pts], yesNo);
    put({ kind: "first", lead: has, ask: "First play: do they run or throw?", short: "First play: run or throw?" }, "first", [1, Math.max(-2, Math.min(2, up / 8)), now.period === 4 && up < 0 ? 1 : 0, half * short], [{ value: "run", label: "Run" }, { value: "throw", label: "Throw" }]);
    // Somebody to watch: whoever's thrown to most on the side with the ball.
    for (const x of playersNow(o, at, true).filter((z) => z.team === side.id && z.num.stat === "RECYDS" && z.pr.RECYDS >= 35)) {
      const drives = Math.max(1, new Set(plays.filter((p) => p.team === side.id && snap(p)).map((p) => p.unit)).size);
      const tgt = at.lines[x.who.id]?.TGT ?? 0;
      put({ kind: "catch", people: [x.who.id], lead: `${x.name} has ${at.lines[x.who.id]?.REC ?? 0} catches`.replace(/ 1 catches/, " 1 catch").replace(/has 0 catches/, "has no catches yet"), ask: `Does ${x.name} catch one on this drive?`, short: `${x.name} catches one?` }, "catch", [1, Math.sqrt(x.pr.RECYDS / 60) - 1, (tgt + 2 * (x.pr.RECYDS / 90)) / (drives + 2) - 0.6, (toGo - 70) / 20], yesNo);
    }
  }
  if (going && here!.down >= 1 && here!.distance <= 20 && !(now.period === 4 && now.left < 150)) {
    const n = ["", "1st", "2nd", "3rd", "4th"][here!.down];
    const goal = here!.toGo <= here!.distance;
    put({ kind: "down", lead: `${n} & ${goal ? "goal" : here!.distance}, ${side.short}`, ask: goal ? "Do they get a touchdown from here?" : "Do they get the 1st down?", short: goal ? `${side.short} touchdown from here?` : `${side.short} get the 1st down?` }, goal ? "goal" : `down${Math.min(3, here!.down)}`, [1, (here!.distance - 6) / 5, here!.toGo < 40 ? 1 : 0], yesNo);
  }
  // The half's nearly over: whoever has it, or is about to, before it is.
  if (now.period === 2 && !now.between && now.left < 180 && now.left >= 75)
    put({ kind: "before", period: 2, lead: `${now.left === 120 ? "Two minutes" : `${Math.floor(now.left / 60)}:${String(now.left % 60).padStart(2, "0")}`} left in the half`, ask: `Do the ${side.short} score before halftime?`, short: `${side.short} score before halftime?` }, "before", [1, (toGo - 60) / 20, (now.left - 120) / 60, known ? 0 : 1], yesNo);
  // The next to score, either side.
  if (!(now.period % 2 === 0 && !now.between && now.left < 300)) {
    const ballIn = Math.max(0, 1 - toGo / 75);
    put({ kind: "how", team: null, drive: null, lead: going || next ? has : "", ask: "What’s the next score?", short: "Next score: touchdown or field goal?" }, "how", [1, ballIn, pts, now.period === 4 ? 1 : 0], [{ value: "td", label: "Touchdown" }, { value: "fg", label: "Field goal" }]);
  }
  if (now.period % 2 === 1 && !now.between && now.left > 120 && now.left < 600) {
    const m = now.left / 60;
    const two = o.sides.map((s) => ({ value: s.id, label: s.short, team: s.id })) as [Question["answers"][number], Question["answers"][number]];
    // Said as the side that has it, or is about to.
    const x = [1, m - 4, (m - 4) ** 2, (toGo - 70) / 20, going ? 1 : 0];
    const p = chanceOf("ball", x);
    if (Math.max(p, 1 - p) <= even) {
      const pc = Math.round(100 * p);
      const mine = Object.fromEntries(o.sides.map((s) => [s.id, s.id === side.id ? pc : 100 - pc]));
      out.push({ kind: "ball", quick: true, team: null, people: [], drive: null, home, period: now.period, lead: `${Math.floor(now.left / 60)}:${String(now.left % 60).padStart(2, "0")} left in the ${now.period === 1 ? "1st" : "3rd"}`, ask: "Who has the ball as the quarter ends?", short: "Who has it as the quarter ends?", answers: two, odds: mine, mine: side.id, fit: { key: "ball", x } });
    }
  }
  return fair && now.period === 4 && Math.abs(up) >= GONE ? out.filter((q) => q.kind === "first" || q.kind === "catch") : out;
}
/** Whether the drive that was on is done with: a score, a kick, or the ball gone over. */
function over(plays: Play[]): boolean {
  const i = plays.findLastIndex(snap);
  if (i < 0) return true;
  const p = plays[i];
  const s = spotOf(p);
  const sum = (x: Play | undefined) => Object.values(x?.score ?? {}).reduce((n, v) => n + v, 0);
  return sum(p) !== sum(plays[i - 1]) || p.kind === "punt" || p.kind === "field-goal" || (!!s?.ball && !!p.team && s.ball !== p.team) || plays.slice(i + 1).some((x) => kick(x) || x.kind === "end-of-half");
}

export interface Came {
  /** What was right; "off" where it counts for nobody; null while it isn't known. */
  answer: string | "off" | null;
  at: number | null;
  i: number | null;
}
const OPEN: Came = { answer: null, at: null, i: null };
/** What came of one, by these plays. `over`: that's all of them there'll be. */
export function cameOf(q: Question, plays: Play[], done: boolean): Came {
  if (q.prompt) {
    const s = standingOf(q.prompt.make, plays, done);
    return s.answer == null ? OPEN : { answer: s.answer, at: s.at, i: plays.findLastIndex((p) => timeOf(p) <= (s.at ?? 0)) };
  }
  const end = (answer: Came["answer"], i: number): Came => ({ answer, i, at: timeOf(plays[i]) });
  const none = (): Came => (done ? end("off", plays.length - 1) : OPEN);
  const was = plays[q.i];
  if (q.kind === "opens") {
    const i = plays.findIndex((p) => Object.values(p.score ?? {}).some((n) => n > 0));
    return i < 0 ? none() : end(Object.keys(plays[i].score).find((t) => plays[i].score[t] > 0)!, i);
  }
  if (q.kind === "how") {
    for (let i = q.i + 1; i < plays.length; i++) {
      const more = Object.entries(plays[i].score ?? {}).map(([t, n]) => n - (plays[i - 1].score?.[t] ?? 0)).find((n) => n > 0);
      if (more) return end(more >= 6 ? "td" : more === 3 ? "fg" : "off", i);
    }
    return none();
  }
  if (q.kind === "ball") {
    const i = plays.findIndex((p, k) => k > q.i && p.period === q.period && /^end/.test(p.kind));
    if (i < 0) return plays.at(-1)!.period > q.period! || done ? end("off", plays.length - 1) : OPEN;
    return end(spotOf(plays.slice(0, i).findLast((p) => spotOf(p)?.ball))?.ball ?? "off", i);
  }
  if (q.kind === "before") {
    for (let i = q.i + 1; i < plays.length; i++) {
      if ((plays[i].score?.[q.team!] ?? 0) > (was.score?.[q.team!] ?? 0)) return end("yes", i);
      if (plays[i].kind === "end-of-half" || plays[i].period > 2) return end("no", i);
    }
    return none();
  }
  // A drive: the next one's from its first snap, this one's from the next.
  const from = plays.findIndex((p, k) => k > q.i && snap(p));
  if (from < 0) return none();
  const unit = plays[from].unit;
  if (plays[from].team && plays[from].team !== q.team) return end("off", from);
  const base = was.score?.[q.team!] ?? 0;
  for (let i = from; i < plays.length; i++) {
    const p = plays[i];
    const s = spotOf(p);
    const gone = p.unit !== unit || (/^end-of/.test(p.kind) && p.period % 2 === 0);
    if (gone) return end(q.kind === "first" ? "off" : "no", Math.max(from, i - 1));
    if (!snap(p)) continue;
    const scored = (p.score?.[q.team!] ?? 0) - base;
    const lost = (!!s?.ball && s.ball !== q.team) || p.kind === "punt";
    const toGo = s?.yardLine == null || s.ball !== q.team ? null : q.team === q.home ? 100 - s.yardLine : s.yardLine;
    if (q.kind === "first") {
      const ds = Object.values(p.deltas ?? {});
      if (p.kind === "sack" || p.kind === "spike" || ds.some((d) => d.PATT)) return end("throw", i);
      if (ds.some((d) => d.RATT)) return end("run", i);
      if (lost) return end("off", i);
      continue;
    }
    if (q.kind === "catch" && p.deltas?.[q.people[0]]?.REC) return end("yes", i);
    if (scored >= 6) return end(q.kind === "catch" ? "no" : "yes", i);
    if (scored > 0) return end(q.kind === "score" ? "yes" : "no", i);
    if (lost || p.kind === "field-goal") return end("no", i);
    if (q.kind === "line" && toGo != null && toGo < q.line!) return end("yes", i);
    if (q.kind === "down" && s?.down === 1 && (s.distance ?? 10) !== 0 && !/goal$/.test(q.fit!.key) && p.kind !== "no-play" && (s.driveFrom == null || (s.drivePlays ?? 0) > 0) && gained(plays, i)) return end("yes", i);
  }
  return none();
}
/** A fresh set of downs, by where the last one was to get to. */
function gained(plays: Play[], i: number): boolean {
  const was = plays.slice(0, i).findLast((p) => spotOf(p)?.down != null);
  const [a, b] = [spotOf(was), spotOf(plays[i])];
  return !!a && !!b && (a.down !== 1 || Math.abs((a.yardLine ?? 0) - (b.yardLine ?? 0)) >= (a.distance ?? 10));
}

/** The snap from which an answer's no longer a guess: a quick one's, the next from scrimmage. */
export const changesOf = (q: Question, plays: Play[]): number | null => (q.prompt ? changesAt(q.prompt, plays) : ((p) => (p ? snapOf(p) : null))(plays.slice(q.i + 1).find(snap)));

const QUICK_AT: Record<"next" | "here", QuickKind[]> = { next: ["before", "line", "first", "catch", "score", "how", "ball"], here: ["before", "down", "ball", "how"] };
/** The long ones, in the order today's has them; a half's and the two-minute warning's own first. */
const LONG_AT: Record<Break, PromptKind[]> = { score: ["player", "again", "pair", "points", "next"], turnover: ["again", "player", "pair", "points"], timeout: ["player", "pair", "again", "points"], "two-minute": ["touchdown", "again"], quarter: ["player", "pair", "points"], half: ["half", "player", "pair", "points"] };

const MADE: PromptKind[] = ["player", "pair", "points", "half", "again", "touchdown", "next", "drive"];
const ofPrompt = (o: PromptIn, c: CallPrompt, i: number, brk: Question["brk"]): Question => {
  const v = viewOf(c.make, c.at, o.plays, o.sides, Object.fromEntries(o.people.map((p) => [p.id, p])));
  return { id: c.id, i, at: c.at, brk, kind: c.kind, quick: ["drive", "next", "touchdown"].includes(c.kind), lead: v.lead, ask: v.ask, short: v.short, answers: v.answers, odds: c.odds ?? {}, team: c.team, people: c.people, drive: null, home: o.sides[1].id, prompt: c };
};
/** Today's, as the same thing. */
export const todays = (o: PromptIn): Question[] => promptsOf(o).map((c) => ((i) => ofPrompt(o, c, i, breakOf(o.plays, i, o.sides)!.kind))(o.plays.findIndex((p) => p.id === c.id)));

/** Whether what stopped the game is somebody hurt on the play before: nobody's asked to bet while he's on the grass. */
export function hurtAt(plays: Play[], i: number): boolean {
  if (plays[i]?.kind !== "official-timeout") return false;
  const p = plays.slice(0, i).findLast((x) => !PAUSE.test(x.kind));
  return /\binjur/i.test(p?.text ?? "");
}

/** A break of any sort, for the paces that count more than television's: after a punt or the ball going over, or a team's own timeout. */
function momentOf(o: PromptIn, i: number, at: Pace["at"]): { kind: Break | "other"; at: number; now: Now } | null {
  const b = breakOf(o.plays, i, o.sides);
  if (b && hurtAt(o.plays, i)) return null;
  if (b && (b.kind !== "turnover" || at !== "tv")) return b;
  const p = o.plays[i];
  if (at === "tv" || p.period > 4 || !(p.kind === "punt" || (at === "all" && p.kind === "timeout"))) return null;
  const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
  if (!m) return null;
  const left = Number(m[1]) * 60 + Number(m[2]);
  const gone = (p.period - 1) * 900 + 900 - left;
  return (p.period === 2 && left < 75) || gone < 150 || (p.period === 4 && left < 150) ? null : { kind: "other", at: timeOf(p), now: { period: p.period, left, gone, between: false } };
}

/** What a person can ask: five anybody knows, every one of them about whatever drive comes next, so it's as good in ten minutes as it is now. */
export const THEIR_KINDS = ["line", "first", "score", "catch", "how"] as const;
/** The nearest to one that doesn't fit when its turn comes. */
export const NEAREST: Record<(typeof THEIR_KINDS)[number], QuickKind[]> = { line: ["score", "first", "how", "down"], score: ["line", "how", "first", "down"], first: ["line", "score", "how", "down"], catch: ["first", "line", "how", "down"], how: ["score", "line", "first", "down"] };
/** Every one of theirs that fits a break, its men included: a kind can be there more than once. */
export function toAsk(o: PromptIn, i: number): Omit<Question, "id" | "i" | "at" | "brk">[] {
  const lines: Record<string, Stats> = {};
  for (const p of o.plays.slice(0, i + 1)) addLines(lines, p);
  const p = o.plays[i];
  const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
  const between = /^end/.test(p.kind);
  const left = between ? 0 : m ? Number(m[1]) * 60 + Number(m[2]) : 900;
  const all = quickOnes(o, standAt(o.plays, i, { at: timeOf(p), now: { period: p.period, left, gone: (p.period - 1) * 900 + 900 - left, between } }, lines), THEIRS);
  return all.filter((q) => q.kind === "down" || (THEIR_KINDS as readonly string[]).includes(q.kind));
}

/** Before it begins: who's first on the board, by what the book makes of the two of them. */
export function opening(o: PromptIn): Question {
  const [away, home] = o.sides;
  const x = [1, (o.homeBy ?? 0) / 7];
  const pc = Math.round(100 * chanceOf("opens", x));
  const at = timeOf(o.plays.find((p) => p.at)!) - OPENS_MS;
  return { id: "opens", i: 0, at, brk: "start", kind: "opens", quick: true, lead: `${away.short} at ${home.short}`, ask: "Who scores first?", short: "Who scores first?", answers: [away, home].map((s) => ({ value: s.id, label: s.short, team: s.id })), odds: { [away.id]: 100 - pc, [home.id]: pc }, team: null, people: [], drive: null, home: home.id, fit: { key: "opens", x } };
}
/** How long before the kickoff that comes up. */
const OPENS_MS = 3 * 60_000;
/** And the 2nd half's, after the half's end: the shortest half-time of 2025's ran thirteen and a half minutes (halftime-trivia.md). */
const THIRD_MS = 11 * 60_000;

/** A night's questions at a pace, in order. */
export function questionsAt(o: PromptIn, pace: Pace = PACE): Question[] {
  const plays = o.plays;
  const out: Question[] = [];
  const lines: Record<string, Stats> = {};
  let last = -Infinity;
  if (pace.starts) out.push(opening(o));
  /** The half's end, till the 2nd half's own has been asked. */
  let half: { i: number; at: number } | null = null;
  for (let i = 0; i < plays.length; i++) {
    if (half && pace.starts && plays[i].period > 2) {
      const at = half.at + THIRD_MS;
      const all = quickOnes(o, standAt(plays, half.i, { at, now: { period: 2, left: 0, gone: 1800, between: true } }, lines));
      const q = (["line", "score", "first", "how"] as const).map((k) => all.find((x) => x.kind === k)).find((x) => x && x.kind !== out.findLast((u) => u.quick)?.kind);
      if (q && at < timeOf(plays[i])) {
        out.push({ ...q, id: `${plays[half.i].id}:3`, i: half.i, at, brk: "half" });
        last = at;
      }
      half = null;
    }
    addLines(lines, plays[i]);
    const b = momentOf(o, i, pace.at);
    if (b?.kind === "half") half = { i, at: b.at };
    if (!b) continue;
    // (A touchdown's written twice, and a score's followed by the break's own stop.)
    if (b.at - last < (b.kind === "half" ? SAME_BREAK_MS : pace.gapMs)) continue;
    const upTo = plays.slice(0, i + 1);
    const open = out.filter((q) => cameOf(q, upTo, false).answer == null);
    const stand = standAt(plays, i, b, lines);
    const soon = open.some((q) => q.quick);
    const used: Used = out.map((q) => ({ kind: q.kind as PromptKind, team: q.team, people: q.people }));
    const since = (k: Kind) => out.map((x) => x.kind).lastIndexOf(k);
    const byTurn = <K extends Kind>(ks: K[]) => ks.filter((k) => k !== out.at(-1)?.kind).sort((x, y) => since(x) - since(y));
    const quick = (): Question | undefined => {
      const all = quickOnes(o, stand).filter((q) => !open.some((u) => u.kind === q.kind && (q.kind === "how" || q.kind === "ball")));
      const ks = byTurn(QUICK_AT[all.some((q) => q.drive === "here") ? "here" : "next"]);
      for (const k of ks) {
        const of = all.filter((q) => q.kind === k);
        // Whoever hasn't been asked about.
        const q = of.sort((x, y) => out.filter((u) => u.kind === k && u.people[0] === x.people[0]).length - out.filter((u) => u.kind === k && u.people[0] === y.people[0]).length)[0];
        if (q) return { ...q, id: plays[i].id, i, at: b.at, brk: b.kind };
      }
    };
    const long = (): Question | undefined => {
      if (open.filter((q) => !q.quick).length >= pace.long && b.kind !== "half") return;
      const apart = Math.abs(leadOf(plays[i], o.sides[0].id));
      const ks = (b.kind === "other" ? (["player", "pair", "points"] as PromptKind[]) : LONG_AT[b.kind]).filter((k) => !(b.now.period === 4 && apart >= GONE) || k === "player" || k === "pair");
      const late = (k: PromptKind) => k === "again" || k === "touchdown" || k === "half";
      const order = byTurn(ks);
      const asCalls = out.flatMap((q) => (q.prompt ? [q.prompt] : []));
      for (const k of [...order.filter(late), ...order.filter((x) => !late(x))]) {
        const m = ofKind(o, k, stand, used.filter((u) => MADE.includes(u.kind))).find((x) => fairOf(o, x) && !stillUp(o, x, stand, asCalls));
        if (m) return ofPrompt(o, built(o, m, plays[i].id, b.at, b.at + 90_000), i, b.kind);
      }
    };
    // The half and the two-minute warning have their own.
    const own = b.kind === "half" || b.kind === "two-minute";
    const first = own || soon ? (long() ?? quick()) : (quick() ?? long());
    if (!first) continue;
    out.push(first);
    const more = pace.two ? (first.quick ? long() : quick()) : undefined;
    if (more) out.push(more);
    last = b.at;
  }
  return out;
}
