import { byTurn, chipped, EVEN, GAP_MS, LONG, type AskItem, type PaceAsks, type PaceSport, type QuickMade } from "./ask-pace";
import { ballAt, type Ball } from "./call-odds";
import { addLines, bestCalls, breakOf, built, calledNow, fairOf, nextCall, offOf, ofKind, playersNow, SAME_BREAK_MS, SETTLE_MS, standAt, stillUp, type Break, type CallPrompt, type NextCall, type Now, type PromptIn, type PromptKind, type Stand } from "./call-prompt";
import { standingOf } from "./call-view";
import { makeWords, nextDrive, type MakeAsk } from "./make-game";
import { driveOver, hereOf, snap, type FootballQuick } from "./quick-football";
import { QUICK_WORDS, type QuickAsk } from "./quick";
import type { Play, Stats } from "./sport";
import type { PlayWindow } from "./window";
import FIT from "./quick-odds.json";

// Football's questions, one at each of television's breaks (docs/design-round/football-questions-spec.md; the rule every sport shares: ask-pace.ts). The long ones are call-prompt.ts's, word for
// word: a player's number, both teams' points, the 2nd half. The quick ones are about the drive that's about to start, or the down that's coming up (quick-football.ts), at odds fitted on the
// 2025 season (quick-odds.json, by scripts/dev-test/call-odds.js --quick). Counted by scripts/dev-test/calls-how-many.js --pace.
//
// Television's breaks: a score, a quarter's end, the half, the two-minute warning and the league's own timeout. Never a punt, a turnover or a side's own timeout, which mostly aren't; never while
// somebody's hurt. Quiet for the first two and a half minutes, the half's last one and a quarter and the game's last two and a half (call-prompt.ts breakOf).

/** This far apart in the 4th quarter and nobody's waiting to see who scores: only who does what. */
const GONE = 17;
/** How long before the kickoff the night's first comes up; and the 2nd half's, after the half's end: the shortest half-time of 2025's ran thirteen and a half minutes. */
const OPENS_MS = 3 * 60_000;
const THIRD_MS = 11 * 60_000;
/** How long one's worth bringing up, by its break: gone at the next snap whatever this says. */
const LIFE_MS: Record<Break, number> = { score: 90_000, turnover: 90_000, timeout: 90_000, "two-minute": 90_000, quarter: 110_000, half: 9 * 60_000 };
/** The quick ones, in the order that settles a tie: between two drives, and in the middle of one. */
type Quick = Exclude<FootballQuick, "football-opens"> | "drive";
const QUICK_AT: Record<"next" | "here", Quick[]> = {
  next: ["football-before", "football-line", "football-first", "football-catch", "drive", "football-how", "football-ball"],
  here: ["football-before", "football-down", "football-ball", "football-how"],
};
const QUICKS: ReadonlySet<PromptKind> = new Set<PromptKind>([...QUICK_AT.next, ...QUICK_AT.here, "next", "touchdown", "football-opens"]);
/** The long ones; a half's and the two-minute warning's own first. */
const LONG_AT: Record<Exclude<Break, "turnover">, PromptKind[]> = { score: ["player", "again", "pair", "points", "next"], timeout: ["player", "pair", "again", "points"], "two-minute": ["touchdown", "again"], quarter: ["player", "pair", "points"], half: ["half", "player", "pair", "points"] };

const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const W = FIT as unknown as Record<string, number[]>;
/** How likely the first of a quick one's answers is. */
export const chanceOf = (key: string, x: number[]) => (W[key] ? Math.min(0.95, Math.max(0.05, sig(W[key].reduce((n, w, i) => n + w * x[i], 0)))) : 0.5);
const leadOf = (p: Play, team: string) => Object.entries(p.score ?? {}).reduce((n, [t, v]) => n + (t === team ? v : -v), 0);

/** With this left of a half a drive may not end before it does: none's asked about the next one. */
const LAST_S = 180;
/** Every quick one there could be after a play. `even`: none with an answer likelier than this (1: whatever its odds, for whoever fits them). */
export function quickOnes(o: PromptIn, at: Stand, even = EVEN): QuickMade[] {
  const { plays, now } = at;
  const last = plays[plays.length - 1];
  const home = o.sides[1].id;
  const next = nextDrive(plays, o.sides);
  // Between two drives, or in the middle of one that goes on after the break.
  const here = hereOf(plays, home);
  const going = !!here && !driveOver(plays);
  const side = going ? o.sides.find((s) => s.id === here.team)! : next;
  if (!side || (now.between && now.period === 2 && !next)) return [];
  const ball: Ball = going ? { team: here.team, toGo: here.toGo } : ballAt(plays, home, side.id);
  const known = going || ball.toGo !== 75;
  const toGo = known ? ball.toGo : 70;
  const half = now.period <= 2 ? 1 : 0;
  const left = (now.between ? 0 : now.left) + (now.period % 2 === 1 ? 900 : 0);
  const short = now.between && now.period === 2 ? 0 : Math.max(0, 1 - left / 600);
  const up = leadOf(last, side.id);
  const pts = o.total == null || o.homeBy == null ? 0 : ((o.total + (side.id === home ? o.homeBy : -o.homeBy)) / 2 - 22.5) / 5;
  const from: PlayWindow["from"] = { kind: "moment", at: at.from, ...(at.after && { after: at.after }) };
  const out: QuickMade[] = [];
  const put = (kind: PromptKind, ask: Omit<QuickAsk, "kind" | "of">, to: PlayWindow["to"], key: string, x: number[], answers: [string, string], who?: { name: string; id: string }) => {
    const p = chanceOf(key, x);
    if (Math.max(p, 1 - p) > even) return;
    const pc = Math.round(100 * p);
    const odds = { [answers[0]]: pc, [answers[1]]: 100 - pc };
    const named = who?.name ?? (ask.team ? side.short : null);
    const make: MakeAsk = { kind: "call", stat: "", call: "quick", part: { from, to, asks: { kind: "quick", of: kind, ...ask } }, words: QUICK_WORDS, ...(named && { ofName: named }), odds };
    out.push({ kind, make, odds, team: ask.team ?? null, people: who ? [who.id] : [], fit: { key, x } });
  };
  const YESNO: [string, string] = ["yes", "no"];
  const drive: PlayWindow["to"] = { kind: "unit" };
  // A half's last three minutes can end before a drive does.
  const room = roomIn(now);
  if (!going && room) {
    // A line to get to, on the field for everybody to see: the middle of it, or their 20 for a side that starts near it.
    const line = toGo >= 60 ? 50 : toGo > 38 ? 20 : 0;
    if (line) put("football-line", { team: side.id, home, line }, drive, `line${line}`, [1, (toGo - (line === 50 ? 70 : 50)) / 10, half * short, known ? 0 : 1, pts], YESNO);
    put("football-first", { team: side.id }, drive, "first", [1, Math.max(-2, Math.min(2, up / 8)), now.period === 4 && up < 0 ? 1 : 0, half * short], ["run", "throw"]);
    for (const q of ofKind(o, "drive", at, [])) if (Math.max(...q.chances) <= even && q.odds) out.push({ kind: "drive", make: { ...q.make, odds: q.odds }, odds: q.odds, team: q.team, people: [] });
    // Somebody to watch: whoever's thrown to most on the side with the ball.
    for (const x of playersNow(o, at, true).filter((z) => z.team === side.id && z.num.stat === "RECYDS" && z.pr.RECYDS >= 35)) {
      const drives = Math.max(1, new Set(plays.filter((p) => p.team === side.id && snap(p)).map((p) => p.unit)).size);
      const tgt = at.lines[x.who.id]?.TGT ?? 0;
      put("football-catch", { team: side.id, who: `espn:${x.who.id}` }, drive, "catch", [1, Math.sqrt(x.pr.RECYDS / 60) - 1, (tgt + 2 * (x.pr.RECYDS / 90)) / (drives + 2) - 0.6, (toGo - 70) / 20], YESNO, { name: x.name, id: x.who.id });
    }
  }
  if (going && here.down >= 1 && here.distance <= 20 && !(now.period === 4 && now.left < 150)) {
    const goal = here.toGo <= here.distance;
    put("football-down", { team: side.id, home, ...(goal && { line: 0 }) }, drive, goal ? "goal" : `down${Math.min(3, here.down)}`, [1, (here.distance - 6) / 5, here.toGo < 40 ? 1 : 0], YESNO);
  }
  // The half's nearly over: whoever has it, or is about to, before it is.
  if (now.period === 2 && !now.between && now.left < 180 && now.left >= 75) put("football-before", { team: side.id }, { kind: "period", period: 2 }, "before", [1, (toGo - 60) / 20, (now.left - 120) / 60, known ? 0 : 1], YESNO);
  // The next to score, either side.
  if (!(now.period % 2 === 0 && !now.between && now.left < 300)) put("football-how", {}, { kind: "score" }, "how", [1, Math.max(0, 1 - toGo / 75), pts, now.period === 4 ? 1 : 0], ["td", "fg"]);
  if (now.period % 2 === 1 && !now.between && now.left > 120 && now.left < 600) {
    const m = now.left / 60;
    // Fitted as the side that has it, or is about to.
    put("football-ball", {}, { kind: "period", period: now.period }, "ball", [1, m - 4, (m - 4) ** 2, (toGo - 70) / 20, going ? 1 : 0], [side.id, o.sides.find((s) => s.id !== side.id)!.id]);
  }
  return even < 1 && now.period === 4 && Math.abs(up) >= GONE ? out.filter((q) => q.kind === "football-first" || q.kind === "football-catch") : out;
}

/** Whether what stopped the game is somebody hurt on the play before: nobody's asked to bet while he's on the grass. */
export function hurtAt(plays: Play[], i: number): boolean {
  if (plays[i]?.kind !== "official-timeout") return false;
  const p = plays.slice(0, i).findLast((x) => !/timeout|warning|^end/.test(x.kind));
  return /\binjur/i.test(p?.text ?? "");
}
/** Time for a drive to end before the half does. */
const roomIn = (now: Now) => !(now.period % 2 === 0 && !now.between && now.left < LAST_S);
/** An ad break at a play, or null. */
function adsAt(o: PromptIn, plays: Play[], i: number): { kind: Exclude<Break, "turnover">; at: number; now: Now } | null {
  const b = breakOf(plays, i, o.sides);
  return !b || b.kind === "turnover" || hurtAt(plays, i) ? null : { ...b, kind: b.kind };
}
const late = (now: { period: number; between: boolean }) => now.period > 3 || (now.period === 3 && now.between);
const made = (o: PromptIn, q: QuickMade, id: string, at: number, until: number, now: Now): CallPrompt => {
  const { kind, make, odds, team, people } = q;
  return chipped({ id, kind, at, until, text: makeWords(o.league, make).sentence, odds, make, team, people }, late(now));
};

/** Before it begins: who's first on the board, by what the book makes of the two of them. `id`: its own, live; the first play's where the plays are all there already. */
function opening(o: PromptIn, kickoff: number, id: string): CallPrompt {
  const [away, home] = o.sides;
  // (Never past what any question's odds can be, for a side that's giving seventeen: call-prompt.ts FAIR.)
  const pc = Math.max(33, Math.min(67, Math.round(100 * chanceOf("opens", [1, (o.homeBy ?? 0) / 7]))));
  const odds = { [away.id]: 100 - pc, [home.id]: pc };
  const make: MakeAsk = { kind: "call", stat: "", call: "quick", part: { from: { kind: "start" }, to: { kind: "score" }, asks: { kind: "quick", of: "football-opens" } }, words: QUICK_WORDS, odds };
  return chipped({ id, kind: "football-opens", at: kickoff - OPENS_MS, until: kickoff, text: makeWords(o.league, make).sentence, odds, make, team: null, people: [] }, false);
}
const OPENS = "opens";
/** When the next one comes at the soonest, for whoever's looked away: call-prompt.ts nextCall, at this pace, and the two that come by the clock. `starts`: when it was to begin. */
function next(o: Parameters<PaceSport["next"]>[0]): NextCall | null {
  const last = o.plays.findLast((p) => !p.final);
  const asked = (from: number) => o.asked.some((a) => a.at >= from);
  if (!last) return o.starts == null ? null : asked(-Infinity) ? { k: "break" } : { k: "break", at: o.starts - OPENS_MS + SETTLE_MS };
  const third = last.kind === "end-of-half" && last.period === 2 ? timeOf(last) + THIRD_MS : null;
  return third != null && asked(timeOf(last) - 1_000) && !asked(third - 1_000) ? { k: "break", at: third + SETTLE_MS } : nextCall(o, { gap: GAP_MS, quiet: GAP_MS });
}
/** What one that isn't called by its play's number is called: the 2nd half's, by the half's end. */
const thirdId = (half: string) => `${half}.3`;

function questions(o: PromptIn): CallPrompt[] {
  const plays = o.plays.filter((p) => !p.final);
  const out: CallPrompt[] = [];
  const lines: Record<string, Stats> = {};
  /** When the last one was, and before that: one that's called off is as if it had never been asked. */
  let [last, was] = [-Infinity, -Infinity];
  const begun = plays.find((p) => p.at);
  const kickoff = begun ? timeOf(begun) : (o.starts ?? NaN);
  if (Number.isFinite(kickoff)) out.push(opening(o, kickoff, OPENS));
  /** The half's end, till the 2nd half's own has been asked. */
  let half: { i: number; at: number } | null = null;
  const quickOf = (at: Stand, upTo: Play[], kinds?: Quick[]): QuickMade | undefined => {
    const open = out.filter((q) => standingOf(q.make, upTo, false).answer == null);
    const all = quickOnes(o, at).filter((q) => !(q.kind === "football-how" || q.kind === "football-ball") || !open.some((u) => u.kind === q.kind));
    const here = !!hereOf(upTo, o.sides[1].id) && !driveOver(upTo);
    const asked = (x: QuickMade) => out.filter((u) => u.kind === x.kind && u.people[0] === x.people[0]).length;
    for (const k of kinds ?? byTurn(QUICK_AT[here ? "here" : "next"], out)) {
      // Whoever hasn't been asked about.
      const q = all.filter((x) => x.kind === k).sort((x, y) => asked(x) - asked(y))[0];
      if (q) return q;
    }
  };
  /** The 2nd half's own, in the half-time's last minutes: it comes by the clock, so it's there as soon as the half's over. */
  const third = (): void => {
    if (!half || o.calls.some((c) => Math.abs(c.at - (half!.at + THIRD_MS)) < GAP_MS)) return;
    const at = half.at + THIRD_MS;
    const upTo = plays.slice(0, half.i + 1);
    const now: Now = { period: 2, left: 0, gone: 1800, between: true };
    const not = out.findLast((u) => QUICKS.has(u.kind))?.kind;
    const q = quickOf(standAt(plays, half.i, { at, now }, lines), upTo, (["football-line", "drive", "football-first", "football-how"] as Quick[]).filter((k) => k !== not));
    if (q) out.push(made(o, q, thirdId(plays[half.i].id), at, at + 6 * 60_000, now)), ([was, last] = [last, at]);
  };
  for (let i = 0; i < plays.length; i++) {
    addLines(lines, plays[i]);
    const b = adsAt(o, plays, i);
    if (!b) continue;
    const upTo = plays.slice(0, i + 1);
    if (out.length && last !== was && offOf(o, out[out.length - 1], upTo)) last = was;
    // (A touchdown's written twice, and a score's followed by the break's own stop.)
    if (b.at - last < (b.kind === "half" ? SAME_BREAK_MS : GAP_MS)) continue;
    // A call a person made, or the one a night began with, is one of these: as long to itself as any.
    if (o.calls.some((c) => c.at <= b.at && b.at - c.at < GAP_MS)) continue;
    const open = out.filter((q) => standingOf(q.make, upTo, false).answer == null);
    const stand = standAt(plays, i, b, lines);
    const id = plays[i].id;
    const until = b.at + LIFE_MS[b.kind];
    const quick = () => ((q) => q && made(o, q, id, b.at, until, b.now))(quickOf(stand, upTo));
    const long = (): CallPrompt | undefined => {
      if (b.kind !== "half" && open.filter((q) => !QUICKS.has(q.kind)).length >= LONG) return;
      const apart = Math.abs(leadOf(plays[i], o.sides[0].id));
      const order = byTurn(LONG_AT[b.kind].filter((k) => !(b.now.period === 4 && apart >= GONE) || k === "player" || k === "pair"), out);
      const own = (k: PromptKind) => k === "again" || k === "touchdown" || k === "half";
      for (const k of [...order.filter(own), ...order.filter((x) => !own(x))]) {
        const m = ofKind(o, k, stand, out).find((x) => fairOf(o, x) && !stillUp(o, x, stand, out));
        if (m) return chipped(built(o, m, id, b.at, until), late(b.now));
      }
    };
    const soon = open.some((q) => QUICKS.has(q.kind));
    const asked = o.theirs?.find((x) => x.id === id);
    const q = asked ? { ...asked, until } : (b.kind === "half" || b.kind === "two-minute" || soon ? (long() ?? quick()) : (quick() ?? long()));
    if (q) out.push(q), ([was, last] = [last, b.at]);
    if (b.kind === "half") (half = { i, at: b.at }), third(), (half = null);
  }
  return out;
}

// (Another phone's numbers are a few either side of this one's: what's just too likely here can be just near enough there.)
function quick(o: PromptIn, i: number, even = EVEN + 0.06): CallPrompt[] {
  const plays = o.plays.filter((p) => !p.final);
  if (i < 0) return [opening(o, 0, OPENS)];
  const b = adsAt(o, plays, i);
  if (!b) return [];
  const lines: Record<string, Stats> = {};
  for (const p of plays.slice(0, i + 1)) addLines(lines, p);
  return quickOnes(o, standAt(plays, i, b, lines), even).map((q) => made(o, q, plays[i].id, b.at, b.at, b.now));
}

function first(o: PromptIn, moment: number): CallPrompt | null {
  const last = o.plays.findLast((p) => !p.final);
  const q = bestCalls(o, moment, []).find((x) => !!x.odds && Object.keys(x.odds).length === 2);
  return q && last ? chipped(q, last.period > 3) : null;
}

// ---- what anybody watching can ask ----

const LINE = { kind: "football-line", words: "Does the next drive get past midfield?", says: "It does 58 times in 100" } as const;
/** Each about a drive that hasn't started, with how often it happens: every next drive at an ad break of the 2025 season's 272 games. */
const MENU: AskItem[] = [
  LINE,
  { kind: "football-first", words: "Next drive: run or throw first?", says: "They run 56 times in 100" },
  { kind: "drive", words: "Does the next drive score?", says: "It does 42 times in 100" },
  { kind: "football-how", words: "Next score: touchdown or field goal?", says: "It’s a touchdown 59 times in 100" },
];
/** Who has the next drive, from where the game is. */
function nextSide(o: PromptIn, plays: Play[]): string | null {
  const here = hereOf(plays, o.sides[1].id);
  return here && !driveOver(plays) ? (o.sides.find((s) => s.id !== here.team)?.id ?? null) : (nextDrive(plays, o.sides)?.id ?? null);
}
const caught = (name: string, n: number) => (n ? `${name} has ${n} ${n === 1 ? "catch" : "catches"}` : `${name} has no catches yet`);
const ofMan = (man: string, name: string, catches: number): AskItem => ({ kind: "football-catch", man, words: `Does ${name} catch one on their next drive?`, says: caught(name, catches) });
const linesOf = (plays: Play[]) => plays.reduce<Record<string, Stats>>((all, p) => (addLines(all, p), all), {});
const ASKS: PaceAsks = {
  menu(o) {
    const plays = o.plays.filter((p) => !p.final);
    const last = plays[plays.length - 1];
    const side = last && nextSide(o, plays);
    if (!side) return MENU;
    const lines = linesOf(plays);
    const [m, s] = (last.clock ?? "0:00").split(":").map(Number);
    const left = m * 60 + (s || 0);
    // Whoever's been thrown to most, of the side that has it next.
    const who = playersNow(o, { now: { period: last.period, left, gone: (last.period - 1) * 900 + 900 - left, between: false }, plays, lines }, true)
      .filter((x) => x.team === side && x.num.stat === "RECYDS" && x.pr.RECYDS >= 35)
      .sort((a, b) => (lines[b.who.id]?.TGT ?? 0) - (lines[a.who.id]?.TGT ?? 0) || b.pr.RECYDS - a.pr.RECYDS)[0];
    return who ? [...MENU.slice(0, 3), ofMan(who.who.id, who.name, lines[who.who.id]?.REC ?? 0), ...MENU.slice(3)] : MENU;
  },
  say(o, kind, man) {
    if (kind !== "football-catch") return man ? null : (MENU.find((x) => x.kind === kind) ?? null);
    const who = man ? o.people.find((p) => p.id === man && o.sides.some((s) => s.id === p.team)) : undefined;
    if (!who) return null;
    const lines = linesOf(o.plays);
    return ofMan(who.id, calledNow(o, who, lines), lines[who.id]?.REC ?? 0);
  },
  turn(o, i, q) {
    const plays = o.plays.slice(0, i + 1);
    const b = adsAt(o, plays, i);
    return !!b && b.kind !== "half" && b.kind !== "two-minute" && q.id === plays[i].id && QUICKS.has(q.kind) && driveOver(plays) && roomIn(b.now);
  },
  waits(o, i, man) {
    const team = o.people.find((p) => p.id === man)?.team;
    const next = nextDrive(o.plays.slice(0, i + 1), o.sides);
    return !!next && o.sides.some((s) => s.id === team) && team !== next.id;
  },
  men: ["football-catch"],
  near: {
    "football-line": ["drive", "football-first", "football-how"],
    drive: ["football-line", "football-first", "football-how"],
    "football-first": ["football-line", "drive", "football-how"],
    "football-catch": ["football-first", "football-line", "drive"],
    "football-how": ["drive", "football-line", "football-first"],
  },
  over(plays) {
    const last = plays.findLast((p) => !p.final);
    const [m, s] = (last?.clock ?? "15:00").split(":").map(Number);
    return !!last && (last.period > 4 || (last.period === 4 && m * 60 + (s || 0) < LAST_S));
  },
  at: "ad breaks",
};

export const FOOTBALL_PACE: PaceSport = {
  family: "football",
  questions, quick, first, next,
  soon: (kind) => QUICKS.has(kind),
  words: { every: "Every ad break", all: 18, big: 5, late: "4th quarter" },
  asks: ASKS,
};
