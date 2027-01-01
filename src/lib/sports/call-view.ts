import { keptPlays } from "./final";
import { byWords, callKindOf, callOptions, makeWords, nextDrive, pluralOf, type MakeAsk } from "./make-game";
import { quickCame, quickOf } from "./quick";
import type { Play } from "./sport";
import { statBy, windowCall, windowDecidedAt, windowFirst, windowOpenedAt, type PlayWindow } from "./window";

// A mid-game call as its screens say it (docs/design-round/midgame-calls.md): what's true now and the question, its answers, what to
// watch climb, how it stands at your moment and what came of it, and the night's count. All of it from what the call was made of
// (MakeAsk) and the plays up to your moment, so a phone live, one behind and one opened again say the same. Pure; tests/call-view.test.js.

/** A side as these words need it. */
export interface ViewSide {
  id: string;
  short: string;
}

export interface CallView {
  /** What's true as it's asked ("J. Williams has 45 rushing yards"), and the question ("Gets to 60 by the end of the game?"). */
  lead: string;
  ask: string;
  /** The question on one line of the strip, and what it's about once you've answered ("J. Williams, rushing yards"). */
  short: string;
  title: string;
  /** `has`: what a player had as it was asked, between two. */
  answers: { value: string; label: string; team?: string; person?: string; has?: number }[];
  /** Whose it is: a side's, or a player's by their provider id, bare. */
  team: string | null;
  person: string | null;
  /** The other of them, where it's about two. */
  and?: string;
  /** The number to watch: what was there as it was asked, and where it has to get. */
  track: { from: number; to: number; unit: string } | null;
}

const bare = (id: string) => id.replace(/^[a-z]+:/, "");
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const total = (p: Play | undefined) => Object.values(p?.score ?? {}).reduce((n, v) => n + v, 0);
/** The plays there were as it was asked: up to the play it came after, where it says, else up to its time (a flagged play's moves on). */
const upTo = (plays: Play[], at: number, make: MakeAsk) => {
  const from = make.part?.from;
  const i = from && "after" in from && from.after ? plays.findIndex((p) => p.id === from.after) : -1;
  return i >= 0 ? plays.slice(0, i + 1).filter((p) => !p.final) : plays.filter((p) => !p.final && !(timeOf(p) > at));
};

/** How a call reads. `at`: when it was asked on the game's timeline (ms); `people`: the game's, for whose side a player's on. */
export function viewOf(make: MakeAsk, at: number, plays: Play[], sides: ViewSide[], people: Record<string, { team: string | null }> = {}, league = "football/nfl"): CallView {
  const seen = upTo(plays, at, make);
  const last = seen[seen.length - 1];
  const quick = quickOf(make.part?.asks);
  if (quick) {
    const { chip: _, ...says } = quick.sport.says(quick.a, make.ofName ?? "", seen, sides);
    return { ...says, team: quick.a.team ?? null, person: quick.a.who ? bare(quick.a.who) : null, ...(quick.a.and && { and: bare(quick.a.and) }), track: ((t) => (t ? { from: t.now, to: t.to, unit: t.unit } : null))(quick.sport.standing?.(quick.a, seen)) };
  }
  const text = makeWords(league, make).sentence;
  const kind = callKindOf(text);
  const a = make.part?.asks;
  const by = make.part ? byWords(make.part) : "";
  const soon = by.replace("by the end of the game", "by the end");
  /** On the strip's one line. */
  const row = soon.replace("by the end of the 1st quarter", "by the 2nd").replace("by the end of the 3rd quarter", "by the 4th");
  const side = (id: string | undefined) => sides.find((s) => s.id === id) ?? null;
  const next = nextDrive(seen, sides);
  const plain = { lead: "", ask: text, short: text, title: text.replace(/\?$/, ""), team: null, person: null, track: null };
  const options = callOptions(kind, sides, text).map((o) => ({ ...o, ...(side(o.value) ? { team: o.value } : {}) }));
  const base: CallView = { ...plain, answers: options };
  if (a?.kind === "scores" && a.team) {
    const name = side(a.team)?.short ?? make.ofName ?? "They";
    if (make.part?.to.kind === "unit") return { ...base, lead: `${name} get the ball`, ask: "Do they score on this drive?", short: "Score on this drive?", title: `${name} score on this drive`, team: a.team };
    const down = sides.reduce((n, s) => n + (s.id === a.team ? -1 : 1) * (last?.score?.[s.id] ?? 0), 0);
    return { ...base, lead: down > 0 ? `${name} are down ${down}` : name, ask: `Do they score again ${soon}?`, short: `Score again ${row}?`, title: `${name} score again`, team: a.team };
  }
  if (a?.kind === "scores") {
    const clock = last && !/^0?0:00/.test(last.clock ?? "") ? (/^2:00/.test(last.clock ?? "") ? "Two minutes" : last.clock) : null;
    return { ...base, lead: clock ? `${clock} left, either team` : "Either team", ask: text, short: text.replace(/^A touchdown/, "TD"), title: text.replace(/\?$/, "") };
  }
  if (a?.kind === "total" && a.of && a.stat) {
    const unit = pluralOf(league, a.stat);
    const from = statBy(seen, a.of, a.stat);
    const name = make.ofName ?? "";
    return { ...base, lead: from ? `${name} has ${from} ${unit}` : `${name} has no ${unit} yet`, ask: `Gets to ${a.to} ${by}?`, short: `Gets to ${a.to} ${row}?`, title: `${name}, ${unit}`, team: people[bare(a.of)]?.team ?? null, person: bare(a.of), track: { from, to: a.to, unit } };
  }
  if (a?.kind === "total") {
    const from = total(last);
    return { ...base, lead: from ? `${from} points so far, both teams together` : "No points yet", ask: `Do they get to ${a.to} ${by}?`, short: `${a.to} in all ${row}?`, title: "Both teams' points", track: { from, to: a.to, unit: "points" } };
  }
  if (a?.kind === "more") {
    const [x, y] = a.of.map((p) => ({ ...p, has: statBy(seen, p.id, a.stat) }));
    const unit = pluralOf(league, a.stat);
    return {
      ...base,
      lead: x.has || y.has ? `${x.name} has ${x.has}, ${y.name} ${y.has}` : "Neither has any yet",
      ask: `Who has more ${unit} ${soon}?`,
      short: `More ${unit} ${row}?`,
      title: `More ${unit}`,
      answers: [x, y].map((p) => ({ value: p.name, label: p.name, person: bare(p.id), has: p.has })),
    };
  }
  if (a?.kind === "outscores") {
    const [x, y] = sides.map((s) => ({ ...s, n: last?.score?.[s.id] ?? 0 })).sort((p, q) => q.n - p.n);
    return { ...base, lead: !x || !y ? "" : x.n === y.n ? `Level at ${x.n}` : `${x.short} up ${x.n}-${y.n}`, ask: text, short: "More points in the 2nd half?", title: "More points in the 2nd half" };
  }
  if (kind === "next") return { ...base, lead: next ? `${next.short} get the ball` : "", ask: "Who scores next?", short: "Who scores next?", title: "Who scores next" };
  if (kind === "drive") {
    const name = make.ofName ?? "";
    const theirs = sides.find((s) => s.short === name) ?? null;
    return { ...base, lead: name ? `${name}' next drive`.replace(/([^s])' next/, "$1's next") : "The next drive", ask: "How does it end?", short: "How does it end?", title: name ? `${name}' next drive`.replace(/([^s])' next/, "$1's next") : "The next drive", team: theirs?.id ?? null };
  }
  return base;
}

export interface Standing {
  /** What was right once it's known: an answer's value; "off" when it counts for nobody (level, or nothing came of it). Null before. */
  answer: string | "off" | null;
  /** The play that settled it, on the game's timeline (ms). */
  at: number | null;
  /** The number watched, now or where it ended, and a pair's two. */
  now: number | null;
  both: [number, number] | null;
}

/** How a call stands after these plays (all of them up to your moment). `over`: the game is, at your moment. A yes is known at the play
 *  that does it; a part's end at its own end play, never the next one's kickoff; a drive at the kick or the turnover that ends it. */
export function standingOf(make: MakeAsk, plays: Play[], over: boolean): Standing {
  const w = make.part;
  const real = plays.filter((p) => !p.final);
  if (!w) return { answer: null, at: null, now: null, both: null };
  const quick = quickCame(w, real, over);
  // (A number that's climbing stops where it was settled.)
  if (quick) return { ...quick, now: ((q) => q?.sport.standing?.(q.a, quick.at == null ? real : real.filter((p) => !(timeOf(p) > quick.at!)))?.now ?? null)(quickOf(w.asks)), both: null };
  const kept = keptPlays(real);
  const ended = over || partEnded(real, w);
  const call = windowCall(kept, w, ended, { kicks: "FGA", punts: "PUNT" });
  // Known: what happened, or, with its window over (or never begun by the game's end), nothing that counts.
  const done = call != null || windowDecidedAt(kept, w, false) != null || over || (ended && windowFirst(kept, w) != null);
  const two = make.call === "next" && / or /.test(make.ofName ?? "");
  const answer = !done ? null : call == null || (call === "draw" && two) ? "off" : call;
  const at = done ? windowDecidedAt(kept, w, true) : null;
  // The numbers as they were when it was settled.
  const to = w.to.kind === "period" ? w.to.period : Infinity;
  const counted = real.filter((p) => p.period <= to && !(at != null && timeOf(p) > at));
  const a = w.asks;
  return {
    answer,
    at,
    now: a?.kind === "total" ? (a.of && a.stat ? statBy(counted, a.of, a.stat) : total(counted.at(-1))) : null,
    both: a?.kind === "more" ? [statBy(counted, a.of[0].id, a.stat), statBy(counted, a.of[1].id, a.stat)] : null,
  };
}

/** Whether a call's part is over though the next hasn't begun: the period's own end play, or the drive's (a punt, a try missed, the ball
 *  gone over). */
function partEnded(plays: Play[], w: PlayWindow): boolean {
  const t = w.to;
  if (t.kind === "period") return plays.some((p) => p.period === t.period && /^end/.test(p.kind));
  if (t.kind !== "unit" || w.from.kind !== "next-unit") return false;
  const opens = windowOpenedAt(keptPlays(plays), w);
  if (opens == null) return false;
  const first = plays.find((p) => timeOf(p) >= opens && !!p.unit);
  const drive = plays.filter((p) => timeOf(p) >= opens && p.unit === first?.unit && p.kind !== "kickoff" && !/timeout|warning/.test(p.kind));
  return drive.some((p) => p.kind === "punt" || (p.spot?.sport === "football" && !!p.team && !!p.spot.ball && p.spot.ball !== p.team && p.team === drive[0].team));
}

/** What came of it, in a line, and how it went for you (`mine`: your answer). */
export function resultOf(v: CallView, make: MakeAsk, s: Standing, sides: ViewSide[], mine: string | null): { what: string; how: string; right: boolean | null } {
  const side = (id: string | null) => sides.find((x) => x.id === id)?.short ?? "";
  const yes = s.answer === "yes";
  const a = make.part?.asks;
  const quick = s.answer && s.answer !== "off" ? quickOf(a) : null;
  const what = quick
    ? quick.sport.result(quick.a, make.ofName ?? "", s.answer!, sides)
    : s.answer === "off"
      ? a?.kind === "more" || a?.kind === "outscores"
        ? "Level: it counts for nobody"
        : "It counts for nobody"
      : a?.kind === "total"
        ? `${a.of ? make.ofName : "They"} got to ${s.now ?? a.to}${a.of ? "" : " together"}${!yes ? `, ${a.to - (s.now ?? 0)} short` : (s.now ?? a.to) > a.to ? `, past ${a.to}` : ""}`
        : a?.kind === "scores"
          ? a.team
            ? `${side(a.team)} ${yes ? "scored" : "didn't score"}${make.part?.to.kind === "unit" ? "" : " again"}`
            : `${yes ? "A" : "No"} ${v.ask.replace(/^A |\?$/g, "")}`
          : a?.kind === "more"
            ? `${s.answer} had more, ${[...(s.both ?? [])].sort((x, y) => y - x).join(" to ")}`
            : a?.kind === "outscores"
              ? `${side(s.answer)} scored more`
              : make.call === "next"
                ? s.answer === "draw" ? "Nobody scored again" : `${side(s.answer)} scored next`
                : `${v.title}: ${(s.answer ?? "").toLowerCase()}`;
  const right = !mine || !s.answer || s.answer === "off" ? null : mine === s.answer;
  const label = v.answers.find((x) => x.value === mine)?.label ?? mine;
  return { what, right, how: right == null ? (mine && s.answer === "off" ? `You said ${label}` : "") : right ? "You called it" : `Not this time. You said ${label}` };
}

/** A call in the three or four words a chip has ("Corum to 80", "Rams to score", "TD by halftime"). */
export function chipOf(make: MakeAsk, v: CallView, sides: ViewSide[]): string {
  const a = make.part?.asks;
  const team = sides.find((s) => s.id === v.team)?.short ?? make.ofName ?? "";
  const quick = quickOf(a);
  if (quick) return quick.sport.says(quick.a, make.ofName ?? "", [], sides).chip;
  if (a?.kind === "total") return a.of ? `${make.ofName} to ${a.to}` : `${a.to} points in all`;
  if (a?.kind === "scores") return a.team ? `${team} to score${make.part?.to.kind === "unit" ? "" : " again"}` : "TD by halftime";
  if (a?.kind === "more") return a.of.map((x) => x.name).join(" or ");
  if (a?.kind === "outscores") return "2nd half";
  return make.call === "next" ? "Next score" : v.title;
}

/** Whether these words can say a call (its answers are this file's): any a call is made of now, never an old over/under or a winner. */
export const viewable = (make: MakeAsk | null | undefined): make is MakeAsk => !!make?.part && make.kind === "call" && (!!make.part.asks || make.call === "drive" || make.call === "next");

/** What a call's about, short, beside your answer to it ("Rams' next drive", "J. Williams, 60 rushing yards", "2nd half"). */
export function callAbout(text: string): string {
  const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
  const m = (re: RegExp) => re.exec(text);
  let x: RegExpExecArray | null;
  if ((x = m(/^How does the (.+?['’]s? next drive) end/i))) return x[1];
  if ((x = m(/^Do the (.+) score on their next drive/i))) return `${x[1]} score, next drive`;
  if ((x = m(/^Do the (.+) score again /i))) return `${x[1]} score again`;
  if ((x = m(/^Do the two teams get to (\d+)/i))) return `${x[1]} points between them`;
  if ((x = m(/^(.+) gets to (\d+) (.+?) by /i))) return `${x[1]}, ${x[2]} ${x[3]}`;
  if ((x = m(/^Who has more (.+?) by /i))) return `More ${x[1]}`;
  if (/^Who scores more in the 2nd half/i.test(text)) return "2nd half";
  if (/^Who scores next/i.test(text)) return "Next score";
  if ((x = m(/^(?:(.+) gets )?\d+ or more (.+?) in (?:the )?(.+)\?$/i))) return x[1] ? `${x[1]}, ${x[2]}` : cap(`${x[2]}, ${x[3]}`);
  if ((x = m(/^Who wins (?:the )?(.+)\?$/i))) return cap(x[1]);
  return cap(text.replace(/\?$/, ""));
}

// ---- the night's count ----

/** A call at your moment: what was right once it's settled (null before; nothing in it when nobody's answer was), whether it counts for
 *  nobody, and everyone's answers. */
export interface NightCall {
  right: string[] | null;
  off?: boolean;
  answers: { who: string; name: string; you: boolean; answer: string }[];
}

/** The night's calls, counted once for the Calls chip and for "Calls tonight": yours that are settled and yours that were right, and how
 *  many each person had right of how many, most first, you first on a tie. Someone who answered none that's settled isn't in it, never a zero. */
export function countOf(calls: NightCall[]): { right: number; decided: number; rows: { who: string; name: string; you: boolean; points: number; of: number }[] } {
  const by = new Map<string, { who: string; name: string; you: boolean; points: number; of: number }>();
  let decided = 0;
  for (const c of calls) {
    if (!c.right || c.off) continue;
    for (const a of c.answers) {
      const was = by.get(a.who) ?? { who: a.who, name: a.name, you: a.you, points: 0, of: 0 };
      by.set(a.who, { ...was, of: was.of + 1, points: was.points + (c.right.includes(a.answer) ? 1 : 0) });
      if (a.you) decided++;
    }
  }
  const rows = [...by.values()].sort((a, b) => b.points - a.points || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  return { right: rows.find((r) => r.you)?.points ?? 0, decided, rows };
}

