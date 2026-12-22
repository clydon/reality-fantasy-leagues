// Every stat of a season (docs/design-round/every-stat.md): built from what its rulebook counts, the results up to your mark and its votes,
// never typed by hand. A stat says what someone has on a night (a cell), what that adds up to, who leads it and where anyone stands. Pure.
// Development only.
import { listed, nth, partName, sum, type Call, type SeasonRecord } from "./moments";

/** What a night says: a number, a yes, a miss (a wrong vote), none, not there at all (a vote they weren't at), or "not in yet" (never a zero
 *  for what nobody knows). */
export type Cell = { k: "num" | "yes" | "miss"; v: number } | { k: "none" } | { k: "away" } | { k: "unknown" };
/** How its nights read: a count a night, yes or no, right out of tries, or who was written down. */
export type Unit = "count" | "once" | "share" | "faces";

export interface Stat {
  key: string;
  label: string;
  /** Under its name, only where the name doesn't say it all. */
  def?: string;
  /** The table's head. */
  short: string;
  part: string;
  unit: Unit;
  /** What the number is, when it isn't times: "votes", "points". */
  noun?: [string, string];
  /** Everything someone might type for it. */
  words: string;
  cell: (name: string, ep: number) => Cell;
  /** Whose number doesn't add up (the most in one night). */
  most?: boolean;
  /** The results that are this stat: what the Episodes tab calls it. */
  types: string[];
}
export interface StatPart {
  id: string;
  label: string;
  stats: Stat[];
}
export interface Person {
  name: string;
  /** The last episode they were in. */
  last: number;
  home: boolean;
  /** Drawn in grey: they've gone home and others are still in. Once the season's over everyone's in colour again. */
  grey: boolean;
}
export interface Book {
  parts: StatPart[];
  all: Stat[];
  by: Map<string, Stat>;
  favourites: Stat[];
  people: Person[];
  mark: number;
  /** A result's own type to the stat that counts it (votes survived is counted in votes, not nights). */
  statOf: (type: string) => Stat | undefined;
  wrote: Map<number, [string, string][]>;
  gone: Map<number, string[]>;
  /** Whoever the vote sent home each night. */
  votedOut: Map<number, string[]>;
  /** Nights whose pages count votes against someone without saying whose (two votes in one night, usually). */
  unnamed: number[];
  winner: Person | null;
}

export const VOTES = { stayed: "votes:stayed", against: "votes:against", most: "votes:most", right: "votes:right", chart: "votes:chart" };
const NONE: Cell = { k: "none" };
const AWAY: Cell = { k: "away" };
const UNKNOWN: Cell = { k: "unknown" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The rulebook's sentence as a person says it: less what its part already says. */
export function sayStat(label: string): string {
  return label
    .replace(/^received votes at .+ and survived$/i, "Got votes and stayed")
    .replace(/^zero votes at .+$/i, "Nights with no votes")
    .replace(/^each (.+?) received$/i, (_, x: string) => `${cap(x)}s`)
    .replace(/ the ([\w-]+(?: [\w-]+)?) (challenge|competition|ceremony)\b/i, " $1");
}
const sayPart = (id: string, label: string) => (id === "anyTime" ? "Along the way" : id === "waysOut" && label === "Ways out" ? "How they left" : cap(partName(label)));
/** A setback, by its words: never one of the four favourites. */
const SETBACK = /reprimand|complaint|mistake|critici|late |blamed|incident|altercation|confrontation/i;

export function bookOf(rec: SeasonRecord, cast: { name: string; out: number | null; finish?: unknown }[], complete: boolean): Book {
  const { mark, facts } = rec;
  const people = cast.map((c) => ({ name: c.name, last: c.out ?? mark, home: c.out != null && !c.finish, grey: !complete && c.out != null && !c.finish }));
  // How many times each thing happened to each person each night.
  const count = new Map<string, number>();
  const add = (type: string, name: string, ep: number) => count.set(`${type}|${name}|${ep}`, (count.get(`${type}|${name}|${ep}`) ?? 0) + 1);
  const out = rec.parts.find((p) => p.id === "waysOut");
  const wayOf = (method: string) => {
    const said = method.toLowerCase();
    const own = out?.stats.find((s) => s.label.toLowerCase() === said) ?? (/final tribal|jury|runner|finalist/.test(said) ? out?.stats.find((s) => /^finalist$/i.test(s.label)) : undefined);
    return own?.id ?? "out:other";
  };
  const gone = new Map<number, string[]>();
  for (const f of facts) {
    if (f.kind === "event") add(f.type, f.name, f.ep);
    if (f.kind === "elimination") {
      add(wayOf(f.method ?? ""), f.name, f.ep);
      gone.set(f.ep, [...(gone.get(f.ep) ?? []), f.name]);
    }
  }
  const had = (type: string, name: string, ep: number) => count.get(`${type}|${name}|${ep}`) ?? 0;
  const busiest = (type: string) => Math.max(0, ...[...count].filter(([k]) => k.startsWith(`${type}|`)).map(([, n]) => n));
  const votes = new Map(rec.votes.map((v) => [v.ep, v]));
  const four = rec.parts.find((p) => p.vote)?.vote;
  const has = (type: string, ep: number) => facts.some((f) => f.ep === ep && f.type === type);
  /** A night with a vote where nobody's recorded for this: its answer isn't in. */
  const missing = (type: string, ep: number) => !!four && (has(four.right, ep) || has(four.none, ep) || has(four.stayed, ep) || votes.get(ep)?.known === false) && !has(type, ep);
  const counted = rec.votes.some((v) => Object.keys(v.against).length);
  const wrote = new Map(rec.votes.map((v) => [v.ep, v.wrote]));
  const went = (name: string, ep: number) => !!gone.get(ep)?.includes(name);
  const votedOut = new Map(rec.votes.map((v) => [v.ep, v.out]));
  /** They were at that night's vote: they voted, got votes, or the record says how it went for them. */
  const there = (n: string, ep: number) => !!four && (!!votes.get(ep)?.against[n] || !!wrote.get(ep)?.some(([by]) => by === n) || [four.none, four.stayed, four.right, four.wrong].some((t) => had(t, n, ep)));
  const named = rec.votes.some((v) => v.wrote.length);

  const parts: StatPart[] = rec.parts.map((p) => {
    const part = sayPart(p.id, p.label);
    const own = p.stats.map((s): Stat => {
      const label = sayStat(s.label);
      const top = busiest(s.id);
      const unsure = four && p.vote ? (s.id === four.right || s.id === four.wrong ? four.right : s.id === four.none ? four.none : null) : null;
      return {
        key: s.id,
        label,
        def: s.secret ? "Told once someone has left" : undefined,
        short: sayStat(s.short),
        part,
        unit: top > 1 ? "count" : "once",
        words: `${s.label} ${label} ${s.short} ${p.label} ${part} ${s.id.replace(/([A-Z])/g, " $1")}`,
        types: [s.id],
        cell: (n, ep) => {
          const v = had(s.id, n, ep);
          return v ? { k: top > 1 ? "num" : "yes", v } : unsure && missing(unsure, ep) ? UNKNOWN : unsure && !there(n, ep) ? AWAY : NONE;
        },
      };
    });
    if (!p.vote || !four) return { id: p.id, label: part, stats: own };
    const say = (words: string) => `${words} vote votes voted ${p.label}`;
    const against =
      (keep: (n: string, ep: number) => boolean) =>
      (n: string, ep: number): Cell => {
        const night = votes.get(ep);
        if (night && !night.known) return UNKNOWN;
        const v = night?.against[n] ?? 0;
        return v && keep(n, ep) ? { k: "num", v } : there(n, ep) ? NONE : AWAY;
      };
    const vote: [string, string] = ["vote", "votes"];
    const worked: Stat[] = counted
      ? [
          { key: VOTES.stayed, label: "Votes survived", def: "Votes against them, on nights they stayed", short: "Votes survived", part, unit: "count", noun: vote, words: say("got received votes against and stayed survived safe"), types: [four.stayed], cell: against((n, ep) => !went(n, ep)) },
          { key: VOTES.against, label: "Votes against", def: "Every vote against them, the night they left too", short: "Votes against", part, unit: "count", noun: vote, words: say("votes against total received got all name written down"), types: [], cell: against(() => true) },
          { key: VOTES.most, label: "Most votes survived in a night", def: "Their biggest night that didn’t send them home", short: "Most survived in a night", part, unit: "count", noun: vote, most: true, words: say("most in one night survived biggest record single"), types: [], cell: against((n, ep) => !went(n, ep)) },
        ]
      : [];
    const chart: Stat = {
      key: VOTES.chart,
      label: "Who voted for whom",
      short: "",
      part,
      unit: "faces",
      words: say("who voted for whom wrote name down history chart table"),
      types: [],
      cell: (n, ep) => (votes.get(ep)?.known === false ? UNKNOWN : wrote.get(ep)?.some(([by]) => by === n) ? { k: "yes", v: 1 } : there(n, ep) ? NONE : AWAY),
    };
    const right: Stat = {
      key: VOTES.right,
      label: "Voted right",
      def: "Voted for whoever went home",
      short: "Voted right",
      part,
      unit: "share",
      words: say("voted right correct correctly majority accuracy share percent"),
      types: [],
      // From the names themselves where the pages give them, so this and the voting table can never disagree; else as the record counts it.
      cell: (n, ep) => {
        if (!named) return had(four.right, n, ep) ? { k: "yes", v: 1 } : had(four.wrong, n, ep) ? { k: "miss", v: 0 } : missing(four.right, ep) ? UNKNOWN : NONE;
        if (votes.get(ep)?.known === false) return UNKNOWN;
        const to = wrote.get(ep)?.find(([by]) => by === n)?.[1];
        return to ? (votedOut.get(ep)?.includes(to) ? { k: "yes", v: 1 } : { k: "miss", v: 0 }) : there(n, ep) ? NONE : AWAY;
      },
    };
    return { id: p.id, label: part, stats: [...worked, ...(counted ? [chart] : []), right, ...own.filter((s) => !(counted && s.key === four.stayed))] };
  });
  if ([...count.keys()].some((k) => k.startsWith("out:other|"))) {
    const ways = parts.find((p) => p.id === "waysOut");
    ways?.stats.push({ key: "out:other", label: "Left another way", short: "Another way", part: ways.label, unit: "once", words: "left another way other went home", types: [], cell: (n, ep) => (had("out:other", n, ep) ? { k: "yes", v: 1 } : NONE) });
  }
  if (rec.games.length)
    parts.push({
      id: "games",
      label: "Your games",
      stats: rec.games.map((g): Stat => {
        const night = new Map<string, number>();
        for (const [ep, lines] of Object.entries(g.points)) for (const [n, , p] of lines) night.set(`${n}|${ep}`, sum([night.get(`${n}|${ep}`) ?? 0, p]));
        return {
          key: `points:${g.id}`,
          label: `Points in ${g.name}`,
          short: g.name,
          part: "Your games",
          unit: "count",
          noun: ["point", "points"],
          words: `points score ${g.name} game`,
          types: [],
          cell: (n, ep) => {
            const v = night.get(`${n}|${ep}`) ?? 0;
            return v ? { k: "num", v } : NONE;
          },
        };
      }),
    });

  const tally = (s: Stat) => sum(people.map((p) => Math.abs(totalOf(s, p, allOf(mark)))));
  // Whatever anyone has first, the rest under it in the same order.
  for (const p of parts) p.stats = [...p.stats.filter((s) => tally(s) > 0), ...p.stats.filter((s) => !tally(s))];
  // A part nobody has anything in yet goes under the ones they do.
  const any = (p: StatPart) => p.stats.some((s) => tally(s) > 0);
  const kept = [...parts.filter((p) => p.stats.length && any(p) && p.id !== "games"), ...parts.filter((p) => p.id === "games"), ...parts.filter((p) => p.stats.length && !any(p) && p.id !== "games")];
  const all = kept.flatMap((p) => p.stats);
  // The four parts with the most going on, each by its own result: the votes, what's won, the first thing got, else its good news that
  // happens most.
  const facing = kept.filter((p) => !["waysOut", "finale", "games"].includes(p.id) && tally(p.stats[0]) > 0);
  const size = (p: StatPart) => sum(p.stats.filter((s) => s.key !== VOTES.against && s.key !== VOTES.most).map(tally));
  const lead = (p: StatPart) =>
    p.stats.find((s) => s.key === VOTES.stayed) ??
    p.stats.find((s) => /^won /i.test(s.label) && tally(s)) ??
    (p.id.startsWith("twist:") ? p.stats[0] : (p.stats.filter((s) => !SETBACK.test(s.words)).sort((a, b) => tally(b) - tally(a))[0] ?? p.stats[0]));
  // Someone has to lead it: a thing six people did once each says nothing about anyone.
  const led = (s: Stat) => {
    const rank = rankOf(s, people, allOf(mark));
    return rank.length === 1 || topOf(s, rank).length < rank.length;
  };
  const favourites = facing
    .map((p) => ({ p, s: lead(p) }))
    .filter((x) => led(x.s))
    .sort((a, b) => size(b.p) - size(a.p))
    .slice(0, 4)
    .sort((a, b) => facing.indexOf(a.p) - facing.indexOf(b.p))
    .map((x) => x.s);
  const by = new Map(all.map((s) => [s.key, s]));
  return { parts: kept, all, by, favourites, people, mark, wrote, gone, votedOut, unnamed: rec.votes.filter((v) => v.known && Object.keys(v.against).some((n) => !v.wrote.some(([, to]) => to === n))).map((v) => v.ep), winner: people.find((p) => facts.some((f) => f.kind === "elimination" && f.name === p.name && /sole survivor|^winner|^won/i.test(f.method ?? ""))) ?? null, statOf: (type) => all.find((s) => s.types.includes(type)) ?? by.get(type) };
}

export const allOf = (mark: number) => Array.from({ length: mark }, (_, i) => i + 1);
export const valueOf = (c: Cell) => (c.k === "num" || c.k === "yes" || c.k === "miss" ? c.v : 0);

/** What someone's nights add up to: a sum, the most in one night, or (a share) how many were right. */
export function totalOf(s: Stat, p: Person, eps: number[]): number {
  const vs = eps.filter((e) => e <= p.last).map((e) => valueOf(s.cell(p.name, e)));
  return s.most ? Math.max(0, ...vs) : sum(vs);
}
/** A share's tries. */
const triesOf = (s: Stat, p: Person, eps: number[]) => eps.filter((e) => e <= p.last && ["yes", "miss"].includes(s.cell(p.name, e).k)).length;
/** Fewer tries than this is luck: they're listed after everyone with more. */
export const FEW = 3;

export interface Standing extends Person {
  v: number;
  tries: number;
}
/** Everyone with any of it, most first; a share by its rate, whoever had more tries first at a tie. */
export function rankOf(s: Stat, people: Person[], eps: number[]): Standing[] {
  const rows = people.map((p) => ({ ...p, v: totalOf(s, p, eps), tries: s.unit === "share" ? triesOf(s, p, eps) : 0 })).filter((r) => (s.unit === "share" ? r.tries > 0 : r.v !== 0));
  if (s.unit === "share") return rows.sort((a, b) => Number(b.tries >= FEW) - Number(a.tries >= FEW) || b.v / b.tries - a.v / a.tries || b.tries - a.tries || a.name.localeCompare(b.name));
  return rows.sort((a, b) => b.v - a.v || b.last - a.last || a.name.localeCompare(b.name));
}
const same = (s: Stat, a: Standing, b: Standing) => a.v === b.v && a.tries === b.tries;
/** Whoever's on top, all of them at a tie. */
export const topOf = (s: Stat, rank: Standing[]) => rank.filter((r) => same(s, r, rank[0]));
/** Where someone stands: "Most of anyone", "Tied for the most", "3rd", "Tied 3rd". */
export function placeWords(s: Stat, rank: Standing[], name: string): string {
  const me = rank.find((r) => r.name === name);
  if (!me) return "None";
  if (rank.length === 1) return "The only one";
  if (s.unit === "share" && me.tries < FEW) return `Only ${me.tries} ${me.tries === 1 ? "vote" : "votes"}`;
  const above = rank.filter((r) => rank.indexOf(r) < rank.indexOf(me) && !same(s, r, me)).length;
  const tied = rank.filter((r) => r !== me && same(s, r, me)).length;
  if (!above) return `${tied ? "Tied for the" : ""}${s.unit === "share" ? " best" : " most"}${tied ? "" : " of anyone"}`.trim().replace(/^./, (c) => c.toUpperCase());
  return `${tied ? "Tied " : ""}${nth(above + 1)}`;
}
/** First, alone or tied, of enough people for that to mean something. */
export const leads = (s: Stat, rank: Standing[], name: string) => rank.length > 1 && rank.length > topOf(s, rank).length && topOf(s, rank).some((r) => r.name === name) && (s.unit !== "share" || rank[0].tries >= FEW);
/** A number as it's written: "10", "8 of 9", "−1.5". */
export const numberOf = (s: Stat, r: { v: number; tries: number }) => (s.unit === "share" ? `${r.v} of ${r.tries}` : `${r.v < 0 ? "−" : ""}${Math.abs(r.v)}`);

const epsWords = (xs: number[]) => (xs.length ? `Ep ${listed(xs.map(String), 9)}` : "");
/** Where a total came from, in words: "8 in Ep 8, 1 in Ep 5, 1 in Ep 10"; a yes or no by its nights, "Ep 2, 7 and 10". */
export function nightsOf(s: Stat, p: Person, over: number[]): string {
  const at = over.filter((e) => e <= p.last).map((e) => ({ e, c: s.cell(p.name, e) }));
  if (s.unit === "share") {
    const wrong = at.filter((x) => x.c.k === "miss").map((x) => x.e);
    return wrong.length ? `Wrong in ${epsWords(wrong)}` : "Never wrong";
  }
  const hits = at.filter((x) => valueOf(x.c)).map((x) => ({ e: x.e, v: valueOf(x.c) }));
  if (s.most) return epsWords(hits.filter((x) => x.v === Math.max(...hits.map((h) => h.v))).map((x) => x.e));
  if (s.unit === "once" || hits.every((x) => x.v === 1)) return hits.length > 6 ? `${hits.length} episodes` : epsWords(hits.map((x) => x.e));
  const top = hits.slice().sort((a, b) => b.v - a.v || a.e - b.e);
  if (hits.length > 3) return `Most in Ep ${top[0].e}: ${top[0].v}`;
  // In the order they happened, as the bar beside it is cut.
  return hits.map((x) => `${x.v} in Ep ${x.e}`).join(", ");
}
/** Who leads, in words: "Devin", "Mike and Lewis", "Lewis, Maggie and 3 more". */
export function leadWords(s: Stat, rank: Standing[], call: Call): string {
  const top = topOf(s, rank);
  if (rank.length === 1) return `Only ${call(rank[0].name)}`;
  return listed(top.map((r) => call(r.name)));
}
/** The nights this stat isn't in for. */
export const missingOf = (s: Stat, people: Person[], over: number[]) => over.filter((e) => people.some((p) => p.last >= e && s.cell(p.name, e).k === "unknown"));

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const SKIP = new Set(["the", "a", "an", "and", "of", "to", "in", "on", "had", "has", "did"]);
/** Stats that answer what was typed: every word of it, in any order and ending; the ones whose own name says it first. */
export function findStats(book: Book, q: string): Stat[] {
  const ws = q.toLowerCase().split(/[^\w]+/).filter((w) => w && !SKIP.has(w)).map(stem).filter(Boolean);
  if (!ws.length) return [];
  const hit = (text: string) => {
    const have = text.toLowerCase().split(/[^\w]+/);
    return ws.every((w) => have.some((h) => h.startsWith(w)));
  };
  return book.all.filter((s) => hit(s.words) || hit(s.label)).sort((a, b) => Number(hit(b.label)) - Number(hit(a.label)));
}
