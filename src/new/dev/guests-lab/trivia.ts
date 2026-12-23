// The lobby's trivia (docs/PLAN-guests.md, "Trivia in the lobby"): two answers a question, made on the phone from numbers the page already has, so none is
// written and none can be wrong: this season's for the players in tonight's game, or the season's own results for whoever's still in. A show's
// bank gives the rest, cut to two. Pure. Local development only.
import type { StatDef } from "@/lib/sports/sport";
import { seeded, type Drafted, type Guest } from "./night";
import type { NightFile } from "./glass-parts";

export interface Answer {
  label: string;
  photo: string | null;
  /** The number behind it, shown once it's over. */
  n: string | null;
}
export interface Question {
  id: string;
  ask: string;
  answers: [Answer, Answer];
  right: 0 | 1;
  /** Said once it's over, where a number isn't the whole of it. */
  why: string | null;
}
const shuffle = <T,>(xs: T[], next: () => number) => xs.map((x) => [next(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** Close enough to be a question, far enough apart to have an answer. */
const fair = (a: number, b: number) => a !== b && Math.min(a, b) > 0 && Math.max(a, b) >= 3 && Math.max(a, b) / Math.min(a, b) <= 1.75;

/** One player from each side, on whichever count both have some of; the visitors' always on the left, where their half of the page is. */
export function fromStats(pool: (Drafted & { was: Record<string, number> })[], stats: Pick<StatDef, "key" | "label" | "kind" | "better" | "judged">[], many = 12, seed = 7): Question[] {
  const next = seeded(seed);
  // What neither of them is known for ("rushing attempts", 2 and 3, for two receivers) is nobody's question.
  const most = new Map(stats.map((s) => [s.key, Math.max(...pool.map((p) => p.was[s.key] ?? 0))]));
  const all = stats
    .filter((s) => s.kind === "count" && s.better === "higher" && !s.judged)
    .flatMap((s) => pool.filter((p) => p.side === 0).flatMap((a) => pool.filter((p) => p.side === 1).map((b) => ({ s, a, b, x: a.was[s.key] ?? 0, y: b.was[s.key] ?? 0 }))))
    // Two of the same name would be the same answer twice.
    .filter(({ s, a, b, x, y }) => fair(x, y) && a.name !== b.name && Math.min(x, y) * 5 >= most.get(s.key)!);
  const used = new Map<string, number>();
  const out: Question[] = [];
  for (const { s, a, b, x, y } of shuffle(all, next)) {
    // Nobody and nothing comes round more than twice.
    if ([s.key, a.id, b.id].some((k) => (used.get(k) ?? 0) >= 2)) continue;
    for (const k of [s.key, a.id, b.id]) used.set(k, (used.get(k) ?? 0) + 1);
    out.push({ id: `${s.key}:${a.id}:${b.id}`, ask: `Who has more ${s.label.toLowerCase()} this season?`, answers: [a, b].map((p, i) => ({ label: p.name, photo: p.photo, n: (i ? y : x).toLocaleString("en-US") })) as [Answer, Answer], right: x > y ? 0 : 1, why: null });
    if (out.length === many) break;
  }
  return out;
}

/** What the season's own results count, of two who are still in; and its bank, where the two answers have room. Only from episodes before tonight's. */
export function fromSeason(f: NightFile, many = 12, seed = 9): Question[] {
  const next = seeded(seed);
  const face = (s: string) => f.cast.find((c) => c.s === s || c.n === s)?.p ?? null;
  const counts = shuffle(
    // "Won the Immunity challenge" makes a question; "Zero votes at Tribal Council" doesn't, and nor does what only happens once, or a secret role.
    f.stats.filter((s) => s.often && /^(\w+ed|won|got|went|lost|found|sat|had|gave) /i.test(s.label) && s.label.length <= 44).flatMap((s) => {
      const xs = Object.entries(s.n).filter(([, n]) => n < 20);
      return xs.flatMap(([a, x], i) => xs.slice(i + 1).filter(([, y]) => x !== y && Math.max(x, y) >= 2).map(([b, y]) => ({ s, a, b, x, y })));
    }),
    next
  );
  const used = new Map<string, number>();
  const stats: Question[] = [];
  for (const { s, a, b, x, y } of counts) {
    if ([s.id, a, b].some((k) => (used.get(k) ?? 0) >= 2)) continue;
    for (const k of [s.id, a, b]) used.set(k, (used.get(k) ?? 0) + 1);
    const label = /^\w+ed (by|to|for|from|at) /i.test(s.label) ? `was ${s.label[0].toLowerCase()}${s.label.slice(1)}` : `${s.label[0].toLowerCase()}${s.label.slice(1)}`;
    stats.push({ id: `${s.id}:${a}:${b}`, ask: `Who ${label} more often this season?`, answers: [{ label: a, photo: face(a), n: `${x}` }, { label: b, photo: face(b), n: `${y}` }], right: x > y ? 0 : 1, why: null });
  }
  const bank = shuffle(
    f.bank.filter((q) => q.question.length <= 96 && q.options.every((o) => o.length <= 20)),
    next
  ).map((q): Question => {
    const wrong = shuffle(q.options.filter((o) => o !== q.answer), next)[0];
    const right = next() < 0.5 ? 0 : 1;
    const of = (o: string): Answer => ({ label: q.kind === "cast" ? (f.cast.find((c) => c.n === o)?.s ?? o.split(" ")[0]) : o, photo: q.kind === "cast" ? face(o) : null, n: null });
    return { id: q.question, ask: q.question, answers: (right ? [of(wrong), of(q.answer)] : [of(q.answer), of(wrong)]) as [Answer, Answer], right, why: `Episode ${q.episode}` };
  });
  // Turn about, for as long as there are both.
  const out: Question[] = [];
  for (let i = 0; out.length < many && (i < stats.length || i < bank.length); i++) out.push(...[stats[i], bank[i]].filter((x) => !!x));
  return out.slice(0, many);
}

/** What somebody said to one question, and how long into it. */
export interface Went {
  a: 0 | 1;
  ms: number;
}
/** How long they all take to run to their sides, whoever tapped first going first and as far apart as they tapped, sped up: a couple of seconds for a
 *  few, about three for a crowd. Whoever was last goes by themselves. By person, ms after the time's up; and who was last. */
export function runsOf(went: [id: string, ms: number][]): { at: Map<string, number>; whole: number; last: string | null } {
  const xs = [...went].sort((a, b) => a[1] - b[1]);
  const whole = Math.round(1500 + 260 * Math.log2(Math.max(2, xs.length)));
  const alone = 650;
  const span = Math.max(1, (xs.at(-2)?.[1] ?? 1) - (xs[0]?.[1] ?? 0));
  const at = new Map(xs.map(([id, ms], i) => [id, xs.length > 1 && i === xs.length - 1 ? whole - 460 : Math.round(((ms - xs[0][1]) / span) * (whole - 460 - alone))]));
  return { at, whole, last: xs.length > 2 ? xs.at(-1)![0] : null };
}
/** Everybody but you, the same every time: some know, some guess, one in six sits it out, and each has their own way of taking for ever. */
export function roomSays(room: Guest[], qs: Question[], ask: number): Map<string, (Went | null)[]> {
  const next = seeded(room.length + 3);
  return new Map(
    room.map((g) => {
      const plays = g.you || g.id === "g:mo" || next() > 0.16;
      const slow = g.id === "g:mo" ? 1.1 : next();
      const knows = 0.42 + next() * 0.5;
      return [g.id, qs.map((q) => ((r, t) => (!plays ? null : { a: (r < knows ? q.right : 1 - q.right) as 0 | 1, ms: ask * Math.min(0.93, 0.12 + 0.5 * slow + 0.26 * t) }))(next(), next()))];
    })
  );
}
export interface Scored {
  id: string;
  right: number;
  of: number;
  ms: number;
}
/** The table after so many: most right, then whoever got there quickest. */
export function tableOf(said: Map<string, (Went | null)[]>, qs: Question[], done: number): Scored[] {
  return [...said]
    .map(([id, xs]) => {
      const mine = xs.slice(0, done);
      return { id, right: mine.filter((x, i) => x && x.a === qs[i].right).length, of: mine.filter((x) => !!x).length, ms: mine.reduce((t, x, i) => t + (x && x.a === qs[i].right ? x.ms : 0), 0) };
    })
    .filter((x) => x.of > 0)
    .sort((a, b) => b.right - a.right || a.ms - b.ms);
}
/** Five in a hundred of whoever's played, and always one, once somebody has three right. */
export const crownsOf = (table: Scored[]): string[] => table.slice(0, Math.max(1, Math.ceil(table.length * 0.05))).filter((x) => x.right >= 3).map((x) => x.id);
/** Each side's own share of right answers, in a hundred: by average, so four against forty is fair. */
export function sideOf(table: Scored[], who: (id: string) => boolean): number | null {
  const xs = table.filter((x) => who(x.id));
  const of = xs.reduce((t, x) => t + x.of, 0);
  return of ? Math.round((100 * xs.reduce((t, x) => t + x.right, 0)) / of) : null;
}
