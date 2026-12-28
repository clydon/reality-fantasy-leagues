// The lobby's trivia (docs/PLAN-guests.md, "Trivia in the lobby"): who has more of something this season, one player from each of tonight's two
// teams. Made on the phone from ESPN's own page of what each team's players have done (espn.ts teamPages, which the night's questions read
// already), so none is written and none can be wrong. Whoever's hosting hands the room which ones, by what they're about and nothing else, and
// every phone writes them out from its own numbers: somebody's made-up one can't be shown. The room only keeps the time, and who tapped what.
// Half-time's are the same (half.ts). Pure.
import { surname } from "../../lib/sports/matchup-game";
import type { Stats } from "../../lib/sports/sport";
import { runOf } from "../../../rooms/src/protocol";
import type { TeamPage } from "../espn";

export interface Answer {
  label: string;
  /** Their number at ESPN: their face. */
  who: string;
  /** The number behind it, shown once it's over. */
  n: string;
}
export interface Question {
  id: string;
  ask: string;
  answers: [Answer, Answer];
  right: 0 | 1;
}
interface Counted {
  id: string;
  name: string;
  side: 0 | 1;
  n: Record<string, number>;
  /** All else their page has for them, as ESPN has it: what the two are compared by once it's answered. */
  more?: Record<string, number>;
}
export type Pool = Counted[];

/** What there is to ask about: ESPN's table, its name for it, ours, as it ends "Who has more … this season?", and what a game's own plays count of it
 *  (yards after a catch aren't in them: no more than the catch's own). Counts, more is better, and nobody's judgment. The next sport is its own few
 *  lines. */
const STATS: [table: string, stat: string, words: string, play: string][] = [
  ["passing", "passingYards", "passing yards", "PYDS"],
  ["passing", "passingTouchdowns", "touchdown passes", "PTD"],
  ["passing", "completions", "completions", "CMP"],
  ["rushing", "rushingYards", "rushing yards", "RYDS"],
  ["rushing", "rushingAttempts", "carries", "RATT"],
  ["rushing", "rushingTouchdowns", "rushing touchdowns", "RTD"],
  ["receiving", "receptions", "catches", "REC"],
  ["receiving", "receivingYards", "receiving yards", "RECYDS"],
  ["receiving", "receivingTouchdowns", "touchdown catches", "RECTD"],
  ["receiving", "receivingYardsAfterCatch", "yards after the catch", "RECYDS"],
  ["defensive", "sacks", "sacks", "SACK"],
  ["kicking", "fieldGoalsMade", "field goals", "FGM"],
];

/** By ESPN's names for them: the ones a night's record knows (rooms/src/night.ts TRIVIA). */
export const STAT_NAMES = STATS.map((s) => s[1]);

/** Both teams' players with what they've done this season; empty where ESPN's page isn't what it was. */
export function poolOf(pages: (TeamPage | null)[]): Pool {
  const by = new Map<string, Counted>();
  pages.forEach((page, side) => {
    for (const [table, stat] of STATS)
      for (const l of page?.results?.find((r) => r.name === table)?.leaders ?? []) {
        const id = String(l.athlete?.id ?? "");
        const n = l.statistics?.flatMap((s) => s.stats ?? []).find((s) => s.name === stat)?.value;
        const name = l.athlete?.displayName;
        if (!/^\d+$/.test(id) || !name || typeof n !== "number" || !Number.isFinite(n)) continue;
        const p = by.get(id) ?? { id, name, side: side as 0 | 1, n: {} };
        if (p.side !== side) continue;
        p.n[stat] = Math.round(n);
        by.set(id, p);
      }
  });
  pages.forEach((page, side) => {
    for (const table of new Set(STATS.map((s) => s[0])))
      for (const l of page?.results?.find((r) => r.name === table)?.leaders ?? []) {
        const p = by.get(String(l.athlete?.id ?? ""));
        if (!p || p.side !== side) continue;
        const more = (p.more ??= {});
        for (const s of l.statistics?.flatMap((x) => x.stats ?? []) ?? []) if (s.name && typeof s.value === "number" && Number.isFinite(s.value)) more[s.name] ??= s.value;
      }
  });
  return [...by.values()];
}

/** What goes with what was asked, by the table it's out of: ESPN's name for it and ours, more of it always the better (so the longer bar is). A rate's as ESPN works it out, or
 *  over the games he's played (`a game`). */
const BESIDE: Record<string, [stat: string, words: string, how?: "%" | "avg" | "a game"][]> = {
  passing: [["passingYards", "passing yards"], ["passingTouchdowns", "touchdown passes"], ["completions", "completions"], ["yardsPerPassAttempt", "yards a throw", "avg"], ["completionPct", "completed", "%"], ["passingYards", "yards a game", "a game"]],
  rushing: [["rushingYards", "rushing yards"], ["rushingAttempts", "carries"], ["rushingTouchdowns", "rushing touchdowns"], ["yardsPerRushAttempt", "yards a carry", "avg"], ["rushingYards", "yards a game", "a game"]],
  receiving: [["receptions", "catches"], ["receivingYards", "receiving yards"], ["receivingTouchdowns", "touchdown catches"], ["receivingYardsAfterCatch", "yards after the catch"], ["receivingYards", "yards a game", "a game"], ["yardsPerReception", "yards a catch", "avg"]],
  defensive: [["sacks", "sacks"], ["totalTackles", "tackles"], ["tacklesForLoss", "tackles for a loss"], ["passesDefended", "passes knocked down"], ["fumblesForced", "fumbles forced"], ["interceptions", "interceptions"]],
  kicking: [["fieldGoalsMade", "field goals"], ["fieldGoalPct", "field goals made", "%"], ["longFieldGoalMade", "longest, in yards"], ["fieldGoalsMade50", "made from 50 or more"], ["totalKickingPoints", "points"]],
};
export interface Compared {
  name: string;
  /** As they're read, the visitors' first, and what the bars are drawn from. */
  n: [string, string];
  v: [number, number];
  better: 0 | 1 | null;
}
/** The two of a question side by side: what was asked first, then what goes with it. What either of them has no number for is left out, and so is what neither has done. */
export function comparedOf(id: string, pool: Pool): Compared[] {
  const [stat, x, y] = id.split(":");
  const of = STATS.find((s) => s[1] === stat);
  const [a, b] = [pool.find((p) => p.id === x && p.side === 0), pool.find((p) => p.id === y && p.side === 1)];
  if (!of || !a || !b) return [];
  const list = BESIDE[of[0]];
  const row = ([key, name, how]: (typeof list)[number]): Compared[] => {
    const v = [a, b].map((p) => ((n) => (n == null ? null : how !== "a game" ? n : p.more?.gamesPlayed ? n / p.more.gamesPlayed : null))(p.more?.[key] ?? p.n[key]));
    if (v[0] == null || v[1] == null || Math.min(v[0], v[1]) < 0 || Math.max(v[0], v[1]) === 0) return [];
    const [l, r] = v.map((n) => (how === "%" ? Math.round(n!) : Math.round(n! * 10) / 10)) as [number, number];
    // A rate's to one place on both sides ("8.0" beside "7.4"); a count's as it is.
    const n = (z: number) => (how === "%" ? `${z}%` : how ? z.toFixed(1) : z.toLocaleString("en-US"));
    return [{ name, n: [n(l), n(r)], v: [l, r], better: l === r ? null : l > r ? 0 : 1 }];
  };
  const asked = list.find((s) => s[0] === stat && !s[2]) ?? [stat, of[2]];
  return [asked, ...list.filter((s) => s !== asked)].flatMap((s) => row(s as (typeof list)[number]));
}

/** Close enough to be a question, far enough apart to have an answer. */
const fair = (a: number, b: number) => a !== b && Math.min(a, b) > 0 && Math.max(a, b) >= 3 && Math.max(a, b) / Math.min(a, b) <= 1.75;
const lastOf = (p: Counted) => surname(p.name.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, ""));
/** "Smith", and "D. Smith" where there's a Nolan Smith Jr. on his team, as the game's own questions have it (call-prompt.ts). */
const said = (p: Counted, pool: Pool) => {
  const last = lastOf(p);
  return pool.some((x) => x !== p && x.side === p.side && lastOf(x) === last) ? `${p.name[0]}. ${last}` : last;
};
const known = (pool: Pool, stat: string, side: 0 | 1) => {
  const most = Math.max(...pool.map((p) => p.n[stat] ?? 0));
  // What neither of them is known for ("carries", 2 and 3, for two receivers) is nobody's question.
  return pool.filter((p) => p.side === side && (p.n[stat] ?? 0) * 5 >= most);
};

/** One written out, or null where this phone's own numbers don't make it one. The visitors' player is always on the left, as their half of the page is.
 *  `on`: asked with the game on, and ESPN's numbers are of the ones before it. */
export function written(id: string, pool: Pool, on = false): Question | null {
  const [stat, x, y] = id.split(":");
  const words = STATS.find((s) => s[1] === stat)?.[2];
  const [a, b] = [pool.find((p) => p.id === x && p.side === 0), pool.find((p) => p.id === y && p.side === 1)];
  if (!words || !a || !b || !fair(a.n[stat] ?? 0, b.n[stat] ?? 0)) return null;
  const of = (p: Counted): Answer => ({ label: said(p, pool), who: p.id, n: ((n) => (n != null && Math.round(n) === p.n[stat] ? n : p.n[stat]))(p.more?.[stat]).toLocaleString("en-US") });
  const answers: [Answer, Answer] = [of(a), of(b)];
  return answers[0].label === answers[1].label ? null : { id, ask: on ? `Who had more ${words} this season, before today?` : `Who has more ${words} this season?`, answers, right: a.n[stat] > b.n[stat] ? 0 : 1 };
}

/** The same number for the same letters, every time: which ones, and in what order. */
function dice(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Asked about players people have heard of first: whoever does the most of the biggest things. */
const fame = (p: Counted) => Math.max((p.n.passingYards ?? 0) / 3000, (p.n.rushingYards ?? 0) / 900, (p.n.receivingYards ?? 0) / 800, (p.n.sacks ?? 0) / 14, (p.n.fieldGoalsMade ?? 0) / 60);
/** More of it, once all there was has been asked: others, as long as there are any. */
export const moreOf = (pool: Pool, code: string, had: string[]): string[] => ((x) => (x.length >= 3 ? x : dealt(pool, `${code}:${had.length}`, 36, { told: had.slice(-10) })))(dealt(pool, `${code}:${had.length}`, 36, { not: had, told: had.slice(-10) }));
/** A lobby's worth: nobody more than four times, nothing more than four, and never the same thing or person twice running, nor one
 *  side right three times if it can be helped, nor somebody's number again once it's been on the screen: that's half the answer. With the game on (`today`:
 *  everyone's numbers in it so far), whoever's been in it is asked about first, and never something it's turned round since: "Smith had more" while
 *  Collins has caught him up is an argument. `not`: asked already; `told`: which of those a few minutes ago. `apart`: two who aren't put against each other. */
export function dealt(pool: Pool, seed: string, many = 36, { not = [], told = [], today = null, apart = [] }: { not?: string[]; told?: string[]; today?: Record<string, Stats> | null; apart?: string[][] } = {}): string[] {
  const next = dice(seed);
  const seen = new Set(told.flatMap((id) => (([stat, a, b]) => [`${stat}:${a}`, `${stat}:${b}`])(id.split(":"))));
  const stands = (stat: string, play: string, a: Counted, b: Counted): boolean => {
    const [hi, lo] = a.n[stat] > b.n[stat] ? [a, b] : [b, a];
    const now = (p: Counted) => p.n[stat] + (today?.[p.id]?.[play] ?? 0);
    return now(lo) < (stat === "receivingYardsAfterCatch" ? hi.n[stat] : now(hi));
  };
  const all = STATS.flatMap(([, stat, , play]) =>
    known(pool, stat, 0).flatMap((a) =>
      known(pool, stat, 1).map((b) => ({ stat, a: a.id, b: b.id, id: `${stat}:${a.id}:${b.id}`, ok: stands(stat, play, a, b), r: next() - Math.min(1, fame(a)) * 0.6 - Math.min(1, fame(b)) * 0.6 + (!today || (today[a.id] && today[b.id]) ? 0 : 9) }))
    )
  ).flatMap((q) => ((w) => (w && q.ok && !not.includes(q.id) && !apart.some((two) => two.length === 2 && two.includes(q.a) && two.includes(q.b)) ? [{ ...q, right: w.right }] : []))(written(q.id, pool)));
  all.sort((x, y) => x.r - y.r);
  const used = new Map<string, number>();
  const out: typeof all = [];
  while (out.length < many) {
    const last = out[out.length - 1];
    const twice = last && out[out.length - 2]?.right === last.right;
    const may = all.filter((x) => !out.includes(x) && (used.get(x.stat) ?? 0) < 4 && [x.a, x.b].every((p) => (used.get(p) ?? 0) < 4) && (!last || (x.stat !== last.stat && x.a !== last.a && x.b !== last.b)));
    const news = may.filter((x) => !seen.has(`${x.stat}:${x.a}`) && !seen.has(`${x.stat}:${x.b}`));
    const from = news.length ? news : may;
    // One side has more of everything, some games: then it's asked anyway.
    const q = from.find((x) => !twice || x.right !== last.right) ?? from[0];
    if (!q) break;
    for (const k of [`${q.stat}:${q.a}`, `${q.stat}:${q.b}`]) seen.add(k);
    for (const k of [q.stat, q.a, q.b]) used.set(k, (used.get(k) ?? 0) + 1);
    out.push(q);
  }
  return out.map((q) => q.id);
}

// ---- who tapped what, and when ----

/** What one person said to one, and how long into it (ms): the room's own time. */
export type Went = [who: string, a: 0 | 1, ms: number];

/** What the computers in a public lobby's empty places say, and when: spread over the question as people are, the same on every phone, and right a little more often than not. */
export function botsSay(id: string, seats: string[], right: 0 | 1): Went[] {
  const next = dice(`bots:${id}`);
  const slots = seats.map((_, i) => i).map((i) => ({ i, r: next() })).sort((a, b) => a.r - b.r).map((x) => x.i);
  return seats.map((who, i) => [who, next() < 0.6 ? right : ((1 - right) as 0 | 1), Math.round(2_600 + ((slots[i] + next()) / seats.length) * 16_000)]);
}
/** As it shut after `took`: any still thinking said theirs in the last of it, one after another. */
export const inBy = (said: Went[], took: number): Went[] => said.map(([who, a, ms]) => [who, a, ms < took - 700 ? ms : Math.max(0, took - 650 + [...said].sort((x, y) => x[2] - y[2]).findIndex((x) => x[0] === who) * 130)]);

/** Everyone's run to their side, in the order they tapped and as far apart (protocol.ts runOf): by person, ms after it's up; and how long it all takes. */
export function runsOf(went: Went[]): { at: Map<string, number>; whole: number } {
  const xs = [...went].sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0]));
  const { at, whole } = runOf(xs.map((x) => x[2]));
  return { at: new Map(xs.map(([id], i) => [id, at[i]])), whole };
}
export interface Scored {
  id: string;
  right: number;
  of: number;
  ms: number;
}
/** The table after these: most right, then whoever got there quickest. `rights`: each one's answer, by its place; null for one this phone hasn't. */
export function tableOf(log: Record<number, Went[]>, rights: (0 | 1 | null)[]): Scored[] {
  const by = new Map<string, Scored>();
  for (const [k, went] of Object.entries(log)) {
    const right = rights[Number(k)];
    if (right == null) continue;
    for (const [id, a, ms] of went) {
      const x = by.get(id) ?? { id, right: 0, of: 0, ms: 0 };
      x.of++;
      if (a === right) (x.right++, (x.ms += ms));
      by.set(id, x);
    }
  }
  return [...by.values()].sort((a, b) => b.right - a.right || a.ms - b.ms || a.id.localeCompare(b.id));
}
/** Five in a hundred of whoever's played, and always one, once somebody has three right. */
export const crownsOf = (table: Scored[]): string[] => table.slice(0, Math.max(1, Math.ceil(table.length * 0.05))).filter((x) => x.right >= 3).map((x) => x.id);
