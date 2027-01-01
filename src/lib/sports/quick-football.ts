import type { MakeAsk } from "./make-game";
import type { QuickAsk, QuickCame, QuickSays, QuickSide, QuickSport } from "./quick";
import type { Play } from "./sport";

// Football's quick questions (docs/design-round/football-questions-spec.md): what each one says and what came of it, from the plays alone. Which are asked, when, and how likely each answer
// is: ask-football.ts. What every sport's share: quick.ts.
//
//   line    a line to get to on the drive that's about to start: midfield, or the 20
//   first   its first play: a run or a throw
//   catch   whether somebody catches one on it
//   down    the down that's coming up: a 1st down, or the goal
//   before  whether whoever has it scores before halftime
//   how     the next score, either side's: a touchdown or a field goal
//   ball    who has it as the quarter ends
//   opens   who's first on the board
//
// (Whether the next drive scores, and who scores next, were asked already, and are asked by their own words: call-prompt.ts.)

/** As they're kept and sent they've football's name in front, `football-first` (quick.ts); in here they go by the rest of it. */
const NAMES = ["line", "first", "catch", "down", "before", "how", "ball", "opens"] as const;
export type FootballQuick = `football-${(typeof NAMES)[number]}`;

const PAUSE = /timeout|warning|^end/;
/** A kick that begins a drive: nobody's snapped it. One a flag's made them do again is filed as something else. */
const kick = (p: Play) => p.kind === "kickoff" || /\bkicks (onside )?-?\d+ yards? from\b/.test(p.text);
export const snap = (p: Play) => !PAUSE.test(p.kind) && !kick(p);
export const spotOf = (p: Play | undefined) => (p?.spot?.sport === "football" ? p.spot : null);
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const sum = (p: Play | undefined) => Object.values(p?.score ?? {}).reduce((n, v) => n + v, 0);
const ORDER = ["", "1st", "2nd", "3rd", "4th"];
const YESNO = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
const where = (line: number | undefined) => (line === 50 ? "past midfield" : `inside the ${line}`);

/** The last snap there's been, and how far its side has to go. */
export function hereOf(plays: Play[], home: string): { team: string; toGo: number; down: number; distance: number } | null {
  const i = plays.findLastIndex(snap);
  const s = spotOf(plays[i]);
  if (!s?.ball || s.yardLine == null || s.down == null || s.distance == null || s.ball !== plays[i].team) return null;
  return { team: s.ball, toGo: s.ball === home ? 100 - s.yardLine : s.yardLine, down: s.down, distance: s.distance };
}
/** Whether the drive that was on is done with: a score, a kick, the ball gone over, or the half. */
export function driveOver(plays: Play[]): boolean {
  const i = plays.findLastIndex(snap);
  if (i < 0) return true;
  const p = plays[i];
  const s = spotOf(p);
  return sum(p) !== sum(plays[i - 1]) || p.kind === "punt" || p.kind === "field-goal" || (!!s?.ball && !!p.team && s.ball !== p.team) || plays.slice(i + 1).some((x) => kick(x) || x.kind === "end-of-half");
}
const clockOf = (p: Play | undefined) => (p?.clock ?? "").replace(/^0(\d:)/, "$1");

function fine(a: QuickAsk, sides: string[]): boolean {
  const has = (k: "team" | "who" | "home" | "line", on: boolean) => (a[k] !== undefined) === on;
  const two = a.home !== undefined && sides.includes(a.home);
  const theirs = a.team !== undefined && sides.includes(a.team);
  if (a.of === "line") return theirs && two && has("who", false) && (a.line === 50 || a.line === 20);
  if (a.of === "down") return theirs && two && has("who", false) && (a.line === undefined || a.line === 0);
  if (!has("line", false) || !has("home", false)) return false;
  if (a.of === "catch") return theirs && /^espn:\d{1,12}$/.test(a.who ?? "");
  if (a.of === "first" || a.of === "before") return theirs && has("who", false);
  return ["how", "ball", "opens"].includes(a.of) && has("team", false) && has("who", false);
}

function text(a: QuickAsk, name: string | null): string | null {
  if (a.of === "how") return "Is the next score a touchdown or a field goal?";
  if (a.of === "ball") return "Who has the ball as the quarter ends?";
  if (a.of === "opens") return "Who scores first?";
  if (!name) return null;
  if (a.of === "line") return `Do the ${name} get ${where(a.line)} on their next drive?`;
  if (a.of === "first") return `Do the ${name} run or throw first on their next drive?`;
  if (a.of === "catch") return `Does ${name} catch one on the next drive?`;
  if (a.of === "down") return a.line === 0 ? `Do the ${name} get a touchdown from here?` : `Do the ${name} get this 1st down?`;
  return a.of === "before" ? `Do the ${name} score before halftime?` : null;
}

function says(a: QuickAsk, name: string, seen: Play[], sides: QuickSide[]): QuickSays {
  const last = seen[seen.length - 1];
  const has = name ? `${name} ball` : "";
  const two = sides.map((s) => ({ value: s.id, label: s.short, team: s.id }));
  if (a.of === "line") return { lead: has, ask: `Do the ${name} get ${where(a.line)}?`, short: `${name} get ${where(a.line)}?`, title: `${name} ${where(a.line)}`, chip: `${name} ${where(a.line)}`, answers: YESNO };
  if (a.of === "first") return { lead: has, ask: "First play: do they run or throw?", short: "First play: run or throw?", title: `${name}, first play`, chip: "First play", answers: [{ value: "run", label: "Run" }, { value: "throw", label: "Throw" }] };
  if (a.of === "catch") {
    const n = seen.reduce((k, p) => k + (p.deltas?.[bare(a.who)]?.REC ?? 0), 0);
    return { lead: n ? `${name} has ${n} ${n === 1 ? "catch" : "catches"}` : `${name} has no catches yet`, ask: `Does ${name} catch one on this drive?`, short: `${name} catches one?`, title: `${name} catches one`, chip: `${name} catches one`, answers: YESNO };
  }
  if (a.of === "down") {
    const s = spotOf(seen.findLast((p) => spotOf(p)?.down != null && snap(p)));
    const goal = a.line === 0;
    const lead = s?.down ? `${ORDER[s.down] ?? `${s.down}th`} & ${goal ? "goal" : s.distance}, ${name}` : has;
    return { lead, ask: goal ? "Do they get a touchdown from here?" : "Do they get the 1st down?", short: goal ? `${name} touchdown from here?` : `${name} get the 1st down?`, title: goal ? `${name} touchdown` : `${name} 1st down`, chip: goal ? `${name} touchdown` : `${name} 1st down`, answers: YESNO };
  }
  if (a.of === "before") return { lead: /^0?2:00/.test(last?.clock ?? "") ? "Two minutes left in the half" : `${clockOf(last)} left in the half`, ask: `Do the ${name} score before halftime?`, short: `${name} score before halftime?`, title: `${name} score before halftime`, chip: `${name} by halftime`, answers: YESNO };
  if (a.of === "ball") {
    const q = ORDER[last?.period ?? 1] ?? "quarter";
    return { lead: `${clockOf(last)} left in the ${q}`, ask: "Who has the ball as the quarter ends?", short: "Who has it as the quarter ends?", title: `The ball as the ${q} ends`, chip: "Ball at the quarter", answers: two };
  }
  if (a.of === "opens") return { lead: sides.map((s) => s.short).join(" at "), ask: "Who scores first?", short: "Who scores first?", title: "Who scores first", chip: "First to score", answers: two };
  const [x, y] = sides.map((s) => ({ ...s, n: last?.score?.[s.id] ?? 0 })).sort((p, q) => q.n - p.n);
  return { lead: !sum(last) || !x || !y ? "No score yet" : x.n === y.n ? `Level at ${x.n}` : `${x.short} up ${x.n}-${y.n}`, ask: "What\u2019s the next score?", short: "Next score: touchdown or field goal?", title: "The next score", chip: "Next score", answers: [{ value: "td", label: "Touchdown" }, { value: "fg", label: "Field goal" }] };
}
const bare = (id: string | undefined) => (id ?? "").replace(/^[a-z]+:/, "");

function when(a: QuickAsk, seen: Play[]): string {
  if (a.of === "first") return "on their first play";
  if (a.of === "how" || a.of === "opens") return a.of === "how" ? "at the next score" : "at the first score";
  if (a.of === "before") return "by halftime";
  if (a.of === "ball") return `as the ${ORDER[seen[seen.length - 1]?.period ?? 1] ?? "quarter"} ends`;
  return "on this drive";
}
function near(a: QuickAsk, plays: Play[], i: number): string | null {
  if (a.of !== "line" || !plays.slice(i + 1).some(snap)) return null;
  const s = spotOf(plays[plays.length - 1]);
  if (s?.yardLine == null || s.ball !== a.team) return null;
  const n = Math.max(1, (a.team === a.home ? 100 - s.yardLine : s.yardLine) - a.line! + 1);
  return `${n} ${n === 1 ? "yard" : "yards"} to go`;
}

function result(a: QuickAsk, name: string, answer: string, sides: QuickSide[]): string {
  const yes = answer === "yes";
  const side = sides.find((s) => s.id === answer)?.short ?? "";
  if (a.of === "line") return yes ? `The ${name} got ${where(a.line)}` : `The ${name} didn\u2019t get ${where(a.line)}`;
  if (a.of === "first") return `The ${name} ${answer === "run" ? "ran it" : "threw it"} first`;
  if (a.of === "catch") return yes ? `${name} caught one` : `${name} didn\u2019t catch one`;
  if (a.of === "down") return a.line === 0 ? (yes ? `Touchdown, ${name}` : `No touchdown for the ${name}`) : yes ? `1st down, ${name}` : `The ${name} didn\u2019t get it`;
  if (a.of === "before") return yes ? `The ${name} scored before halftime` : `The ${name} didn\u2019t score before halftime`;
  if (a.of === "ball") return `The ${side} had the ball as it ended`;
  if (a.of === "opens") return `The ${side} scored first`;
  return answer === "td" ? "It was a touchdown" : "It was a field goal";
}

const OPEN: QuickCame = { answer: null, at: null };
const NEXT = ["line", "first", "catch"];
/** A fresh set of downs, by where the last one was to get to. */
function gained(plays: Play[], i: number): boolean {
  const was = plays.slice(0, i).findLast((p) => spotOf(p)?.down != null);
  const [a, b] = [spotOf(was), spotOf(plays[i])];
  return !!a && !!b && (a.down !== 1 || Math.abs((a.yardLine ?? 0) - (b.yardLine ?? 0)) >= (a.distance ?? 10));
}
function came(a: QuickAsk, plays: Play[], i0: number, over: boolean): QuickCame {
  const end = (answer: QuickCame["answer"], i: number): QuickCame => ({ answer, at: timeOf(plays[i]) });
  const none = (): QuickCame => (over && plays.length ? end("off", plays.length - 1) : OPEN);
  const was = plays[i0];
  if (a.of === "opens" || a.of === "how") {
    for (let i = i0 + 1; i < plays.length; i++) {
      const [by, more] = Object.entries(plays[i].score ?? {}).map(([t, n]) => [t, n - (plays[i - 1]?.score?.[t] ?? 0)] as const).find(([, n]) => n > 0) ?? ["", 0];
      // (A safety is neither.)
      if (more) return end(a.of === "opens" ? by : more >= 6 ? "td" : more === 3 ? "fg" : "off", i);
    }
    return none();
  }
  if (a.of === "ball") {
    const period = was?.period ?? 1;
    const i = plays.findIndex((p, k) => k > i0 && p.period === period && /^end/.test(p.kind));
    if (i < 0) return plays.some((p) => p.period > period) || over ? end("off", plays.length - 1) : OPEN;
    return end(spotOf(plays.slice(0, i).findLast((p) => spotOf(p)?.ball))?.ball ?? "off", i);
  }
  const theirs = (p: Play | undefined) => p?.score?.[a.team!] ?? 0;
  if (a.of === "before") {
    for (let i = i0 + 1; i < plays.length; i++) {
      if (plays[i].period <= 2 && theirs(plays[i]) > theirs(was)) return end("yes", i);
      if (plays[i].kind === "end-of-half" || plays[i].period > 2) return end("no", i);
    }
    return none();
  }
  // A drive: the next one's from its first snap, this one's from the next.
  const from = plays.findIndex((p, k) => k > i0 && snap(p));
  // (A kickoff run all the way back is a drive nobody had, and so is a half that ends before there's a snap.)
  if (from < 0) return none();
  const unit = plays[from].unit;
  if (plays[from].team && plays[from].team !== a.team) return end("off", from);
  for (let i = from; i < plays.length; i++) {
    const p = plays[i];
    const s = spotOf(p);
    if (p.unit !== unit || (/^end-of/.test(p.kind) && p.period % 2 === 0)) return end(a.of === "first" ? "off" : "no", Math.max(from, i - 1));
    if (!snap(p)) continue;
    const scored = theirs(p) - theirs(was);
    const lost = (!!s?.ball && s.ball !== a.team) || p.kind === "punt";
    if (a.of === "first") {
      const ds = Object.values(p.deltas ?? {});
      if (p.kind === "sack" || p.kind === "spike" || ds.some((d) => d.PATT)) return end("throw", i);
      if (ds.some((d) => d.RATT)) return end("run", i);
      if (lost) return end("off", i);
      // (A flag and no play: the next one's the first.)
      continue;
    }
    if (a.of === "catch" && p.deltas?.[bare(a.who)]?.REC) return end("yes", i);
    if (scored >= 6) return end(a.of === "catch" ? "no" : "yes", i);
    if (scored > 0 || lost || p.kind === "field-goal" || sum(p) !== sum(plays[i - 1])) return end("no", i);
    const toGo = s?.yardLine == null || s.ball !== a.team ? null : a.team === a.home ? 100 - s.yardLine : s.yardLine;
    if (a.of === "line" && toGo != null && toGo < a.line!) return end("yes", i);
    if (a.of === "down" && a.line !== 0 && s?.down === 1 && (s.distance ?? 10) !== 0 && p.kind !== "no-play" && (s.driveFrom == null || (s.drivePlays ?? 0) > 0) && gained(plays, i)) return end("yes", i);
  }
  return none();
}

export const FOOTBALL: QuickSport = {
  name: "football",
  of: NAMES,
  fine, text, says, when, near, result, came, snap,
  about: (a) => (a.of === "catch" ? "player" : ["how", "opens", "before"].includes(a.of) ? "score" : "drive"),
  far: (a) => (a.of === "first" ? 0 : ["line", "catch", "down"].includes(a.of) ? 1 : 2),
  next: (a) => NEXT.includes(a.of),
  touch: "REC",
};

/** The line on the grass one's about, from the away side's end of the field (the left of it); null where it's about none. `home`: the home side. */
export function lineOn({ part }: Pick<MakeAsk, "part">, home: string | undefined): number | null {
  const a = part?.asks?.kind === "quick" && part.asks.of.startsWith("football-") ? part.asks : null;
  return !a?.line ? null : a.team === home ? a.line : 100 - a.line;
}
