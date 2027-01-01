import { fold } from "@/lib/game/formats/cast-listed.js";
import type { Finish } from "@/lib/game/finished";
import { partName } from "@/lib/game/part-words";
import type { Told } from "@/lib/game/story-told";
import { plainStat, saysLess } from "./plain";
import { listed, sum, voteWords } from "./say";
import { VOTES_THROWN_OUT } from "./vote-names";

// Every stat of a season (docs/PLAN-every-stat.md; the design: docs/design-round/every-stat.md), worked out of one read of it
// (server/every-stat.ts): what someone has on a night (a cell), what that adds up to, who leads it and where anyone stands. The list is what
// the season's rulebook counts, never typed by hand; four more are worked out for any show whose people vote someone out (votes survived,
// votes against, the most in a night, voted right) and one is who voted for whom. Pure (tests/every-stat.test.js).

// ---------- the read ----------

/** One thing the season's rulebook counts, whether or not anyone has it yet. */
export interface StatRead {
  key: string;
  label: string;
  /** The rulebook's whole sentence, and its short name. */
  full: string;
  short: string;
  /** A setback (the rulebook's: it costs points, or says they were in danger). */
  bad?: true;
  /** It gives away a secret role, so it's only told of people who've left. */
  secret?: true;
}
/** A part of the show and what it counts. */
export interface PartRead {
  id: string;
  label: string;
  full: string;
  stats: StatRead[];
  /** The show's vote: its four counts by what they are (got none, got some and stayed, with and against the majority), where it has them. */
  vote?: { none: string | null; stayed: string | null; right: string | null; wrong: string | null; /** It only puts people up for going home, so nobody survives it. */ up?: true; /** Some of
   *  them are secretly on another side, so voting the way most did isn't voting right. */ sides?: true };
  /** The part puts everybody in it in order: by a score (`key`, the result whose number it is), or by where they came. */
  board?: { kind: "score" | "order"; key: string };
}
/** One night's votes: how many against each person, and who wrote down whom where the pages say. */
export interface VoteNight {
  ep: number;
  /** Someone was voted out (or could have been) and the votes are in: never read an absent one as nobody getting any. */
  known: boolean;
  against: [who: number, votes: number][];
  wrote: [by: number, to: number][];
  /** Whoever left by the vote (never someone murdered or who quit the same night). */
  out: number[];
}
export interface EveryStat {
  /** The last episode you've seen. */
  mark: number;
  people: { name: string; first: string; photo: string | null; out: number | null; /** Each time they were gone and back: the episode they left in, and the one they came back in. */ away?: [number, number][]; finish: Finish | null }[];
  parts: PartRead[];
  /** Who did what on which night, and how many: people by their place in `people`. */
  did: [ep: number, who: number, key: string, n: number][];
  left: [ep: number, who: number][];
  /** Episodes you've seen with no results in, and with only who went home. */
  missing: number[];
  early: number[];
  votes: VoteNight[];
  /** Your own games' points, a night at a time. */
  games: { id: string; name: string; nights: [ep: number, who: number, points: number][] }[];
  /** The season's turning points, for the span ("Merged"). */
  turns: { label: string; from: number }[];
  /** On a show where a win or a naming makes somebody something until the next one leaves, which moments do (lib/stats/holds.ts). */
  holds?: Holds | null;
  /** On a story: what its write-ups say of its people, by episode, first to last (lib/game/story-told.ts). Its people are told in words, not counted. Absent on any other show. */
  story?: { told: Told[] };
}
/** What a win or a naming makes somebody until somebody leaves: Big Brother's Head of Household, whoever's nominated. By moment. */
export type Holds = { title: Record<string, string>; risk: Record<string, string>; clear: string[] };

// ---------- the book ----------

/** What a night says: a number, a yes, a miss (a wrong vote), none, not there at all (a vote they weren't at), or "not in yet" (never a zero
 *  for what nobody knows). */
export type Cell = { k: "num" | "yes" | "miss"; v: number } | { k: "none" } | { k: "away" } | { k: "unknown" };
/** How its nights read: a count a night, yes or no, right out of tries, who was written down, or a number a night that's averaged (a judge's score,
 *  where they came). */
export type Unit = "count" | "once" | "share" | "faces" | "average";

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
  noun?: [one: string, many: string];
  /** Its name on one night, where that differs from a season's ("Got no votes"). */
  night?: string;
  /** Everything someone might type for it. */
  words: string;
  cell: (name: string, ep: number) => Cell;
  /** Whose number doesn't add up (the most in one night). */
  most?: boolean;
  /** The lower the better: where they came. */
  low?: boolean;
  /** The nights that could have been this one, for a count said out of them ("9 of 12"): it's still the count that ranks, and the higher share comes first of two level ones. */
  of?: (name: string, ep: number) => boolean;
  /** How the nights of a share, or of one said out of how many, are put where it isn't about being right: the ones that count toward it, the ones that don't, and having none of those. */
  nights?: { hit: string; miss: string; never: string };
  bad?: boolean;
  /** Told only of people who've left, so whoever has the most isn't known: it never says who leads. */
  secret?: boolean;
  /** The results that are this stat, by the id the Episodes tab knows them by. */
  types: string[];
}
export interface StatPart {
  id: string;
  label: string;
  stats: Stat[];
}
export interface Person {
  name: string;
  /** What the season calls them ("Kilby"). */
  first: string;
  photo: string | null;
  /** The last episode they were in. */
  last: number;
  /** Gone and back since: the nights between weren't theirs. */
  away?: [number, number][];
  home: boolean;
  /** Drawn in grey: they've gone home and others are still in. Once the season's over everyone's in colour again. */
  grey: boolean;
}
export interface Book {
  parts: StatPart[];
  all: Stat[];
  by: Map<string, Stat>;
  /** The four parts with the most going on, each by its own result: who leads what. */
  favourites: Stat[];
  people: Person[];
  who: Map<string, Person>;
  mark: number;
  /** A result's own type to the stat that counts it (votes survived is counted in votes, not nights). */
  statOf: (type: string) => Stat | undefined;
  wrote: Map<number, [by: string, to: string][]>;
  gone: Map<number, string[]>;
  /** Whoever the vote sent home each night. */
  votedOut: Map<number, string[]>;
  /** Who cancelled votes each night: "survived" means something else then. */
  cancelled: Map<number, string[]>;
  /** Nights whose pages count votes against someone without saying whose (two votes in one night, usually). */
  unnamed: number[];
  /** Everybody who won it, once it's over: two can share it, and nobody wins some. */
  winners: Person[];
  turns: EveryStat["turns"];
}

export const VOTES = { stayed: "votes:stayed", against: "votes:against", most: "votes:most", right: "votes:right", chart: "votes:chart" };
export const isPoints = (s: Stat) => s.key.startsWith("points:");
const NONE: Cell = { k: "none" };
const AWAY: Cell = { k: "away" };
const UNKNOWN: Cell = { k: "unknown" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The rulebook's sentence as a person says it over a season, its part by the name people use ("Tribe won the Immunity challenge": "Tribe won
 *  Immunity"). `part`: the part's own whole name. */
export function sayStat(label: string, part = ""): string {
  return plainStat(sayPartIn(label, part));
}
function sayPartIn(label: string, part: string): string {
  const said = label
    .replace(/^received votes at .+ and survived$/i, "Got votes and stayed")
    .replace(/^zero votes at .+$/i, "Nights with no votes")
    .replace(/^each (.+?) received$/i, (_, x: string) => `${cap(x)}s`);
  const at = part && partName(part) !== part ? said.toLowerCase().indexOf(` the ${part.toLowerCase()}`) : -1;
  return at < 0 ? said : `${said.slice(0, at)} ${partName(part)}${said.slice(at + part.length + 5)}`;
}
export const sayPart = (id: string, label: string) => (id === "anyTime" ? "Along the way" : id === "waysOut" && label === "Ways out" ? "How they left" : cap(partName(label)));

/** What the vote's own counts mean, where their names could be taken two ways. */
const sayVote = (four: NonNullable<PartRead["vote"]>, key: string): { def?: string } =>
  key === four.none ? { def: "At the vote, and nobody voted for them" } : key === four.right ? { def: "Voted the way most people did" } : key === four.wrong ? { def: "Voted another way from most people" } : {};

/** How many voted against each person that night: the count the pages give, or the names written down where there are more of those (a page often
 *  counts only whoever left, so Kirby's two that night read as none beside the table that names both). A night with no count stays without one. */
function countOf(v: VoteNight, at: (i: number) => string): Map<string, number> {
  const out = new Map(v.against.map(([who, n]) => [at(who), n]));
  if (!v.known) return out;
  const named = new Map<string, number>();
  for (const [, to] of v.wrote) named.set(at(to), (named.get(at(to)) ?? 0) + 1);
  for (const [who, n] of named) if (n > (out.get(who) ?? 0)) out.set(who, n);
  return out;
}

/** They were in the game for that night. */
export const inFor = (p: Pick<Person, "last" | "away">, e: number) => e <= p.last && !(p.away ?? []).some(([out, back]) => e > out && e < back);

/** `complete`: you've seen the season's last episode. */
export function bookOf(read: EveryStat, complete: boolean): Book {
  const { mark } = read;
  const people = read.people.map((c): Person => ({ name: c.name, first: c.first, photo: c.photo, last: c.out ?? mark, ...(c.away ? { away: c.away } : {}), home: c.out !== null && !c.finish, grey: !complete && c.out !== null && !c.finish }));
  const at = (i: number) => people[i].name;
  const count = new Map<string, number>();
  const busiest = new Map<string, number>();
  const nights = new Set<string>();
  for (const [ep, who, key, n] of read.did) {
    count.set(`${key}|${at(who)}|${ep}`, n);
    busiest.set(key, Math.max(busiest.get(key) ?? 0, n));
    nights.add(`${key}|${ep}`);
  }
  const had = (key: string | null, name: string, ep: number) => (key ? (count.get(`${key}|${name}|${ep}`) ?? 0) : 0);
  const has = (key: string | null, ep: number) => !!key && nights.has(`${key}|${ep}`);
  const missing = new Set(read.missing);
  const early = new Set(read.early);
  const group = <T,>(xs: [number, T][]) => {
    const out = new Map<number, T[]>();
    for (const [ep, x] of xs) out.set(ep, [...(out.get(ep) ?? []), x]);
    return out;
  };
  const gone = group(read.left.map(([ep, who]) => [ep, at(who)]));
  const votes = new Map(read.votes.map((v) => [v.ep, { known: v.known, against: countOf(v, at), wrote: v.wrote.map(([a, b]): [string, string] => [at(a), at(b)]), out: v.out.map(at) }]));
  const wrote = new Map([...votes].map(([ep, v]) => [ep, v.wrote]));
  const votedOut = new Map([...votes].map(([ep, v]) => [ep, v.out]));
  const four = read.parts.find((p) => p.vote)?.vote;
  /** A night with a vote where nobody's recorded for this: its answer isn't in. */
  const lacking = (key: string | null, ep: number) => !!four && ([four.right, four.none, four.stayed].some((k) => has(k, ep)) || votes.get(ep)?.known === false) && !has(key, ep);
  const counted = [...votes.values()].some((v) => v.against.size);
  const named = [...votes.values()].some((v) => v.wrote.length);
  const went = (name: string, ep: number) => !!gone.get(ep)?.includes(name);
  /** They were at that night's vote: they voted, got votes, or the record says how it went for them. */
  const there = (n: string, ep: number) => !!four && (!!votes.get(ep)?.against.get(n) || !!wrote.get(ep)?.some(([by]) => by === n) || [four.none, four.stayed, four.right, four.wrong].some((k) => had(k, n, ep)));
  /** A night at the vote whose votes are known for them: none, some, or enough to go. (There, and nobody saying whether anybody named them, is neither.) */
  const atVote = (n: string, ep: number) => !!four && (had(four.none, n, ep) > 0 || had(four.stayed, n, ep) > 0 || !!votes.get(ep)?.against.get(n) || !!votedOut.get(ep)?.includes(n));

  const parts = read.parts.map((p): StatPart => {
    const own = p.stats.map((s): Stat => {
      const many = (busiest.get(s.key) ?? 0) > 1;
      // A vote's own counts say more than none: the night's aren't in, or they weren't there.
      const vote = !four || !p.vote ? null : s.key === four.right || s.key === four.wrong ? four.right : s.key === four.none ? four.none : null;
      return {
        key: s.key,
        label: s.label,
        ...(s.secret ? { def: "Told once someone has left", secret: true } : four && p.vote ? sayVote(four, s.key) : saysLess(s.label, s.full) && !s.full.toLowerCase().includes(p.full.toLowerCase()) ? { def: s.full } : {}),
        short: s.short,
        part: p.label,
        unit: many ? "count" : "once",
        words: `${s.full} ${s.label} ${s.short} ${p.full} ${p.label} ${s.key.replace(/([A-Z])/g, " $1")}`,
        types: [s.key],
        ...(s.bad ? { bad: true } : {}),
        ...(four && p.vote && s.key === four.none ? { of: atVote, nights: { hit: "No votes", miss: "Got votes", never: "Never got a vote" } } : {}),
        ...(voteWords({ label: s.full }) !== s.full ? { night: voteWords({ label: s.full }) } : four?.up && s.key === four.stayed ? { night: s.label } : {}),
        cell: (n, ep) => {
          const v = had(s.key, n, ep);
          if (v) return { k: many ? "num" : "yes", v };
          if (missing.has(ep) || (early.has(ep) && p.id !== "waysOut")) return UNKNOWN;
          return vote && lacking(vote, ep) ? UNKNOWN : vote && !there(n, ep) ? AWAY : NONE;
        },
      };
    });
    if (p.board) {
      const { kind, key } = p.board;
      const the = /^the /i.test(p.full) ? p.full : `the ${p.full}`;
      const order = kind === "order";
      const average: Stat = {
        key: `average:${key}`,
        label: `Average ${order ? "place" : "score"}`,
        def: order ? `Where they came in ${the}, over the nights it’s known` : `Over every night they were scored at ${the}`,
        short: order ? "Average place" : "Average score",
        part: p.label,
        unit: "average",
        ...(order ? { low: true } : {}),
        words: `average mean ${order ? "place position finish order came" : "score points marks judges"} ${p.full} ${p.label}`,
        types: [key],
        cell: (n, ep) => {
          const v = had(key, n, ep);
          return v ? { k: "num", v } : missing.has(ep) || early.has(ep) ? UNKNOWN : has(key, ep) ? AWAY : NONE;
        },
      };
      return { id: p.id, label: p.label, stats: [average, ...own] };
    }
    if (!p.vote || !four || (!counted && !named)) return { id: p.id, label: p.label, stats: own };
    const say = (words: string) => `${words} vote votes voted ${p.full}`;
    const out = (ep: number) => missing.has(ep) || votes.get(ep)?.known === false;
    const against =
      (keep: (n: string, ep: number) => boolean) =>
      (n: string, ep: number): Cell => {
        // The count isn't in, but the results can say someone got none.
        if (out(ep)) return had(four.none, n, ep) ? NONE : UNKNOWN;
        const v = votes.get(ep)?.against.get(n) ?? 0;
        if (v) return keep(n, ep) ? { k: "num", v } : AWAY;
        return there(n, ep) ? NONE : AWAY;
      };
    /** Who wrote whose name down isn't in for that night: what the names alone say needs no count beside them. */
    const unwritten = (ep: number) => out(ep) && !wrote.get(ep)?.length;
    const vote: [string, string] = ["vote", "votes"];
    const worked: Stat[] = counted
      ? [
          { key: VOTES.stayed, label: "Votes survived", def: "Votes against them, on nights they stayed", short: "Votes survived", part: p.label, unit: "count", noun: vote, words: say("got received votes against and stayed survived safe"), types: four.stayed ? [four.stayed] : [], cell: against((n, ep) => !went(n, ep)) },
          { key: VOTES.against, label: "Votes against", def: "Every vote against them, the night they left too", short: "Votes against", part: p.label, unit: "count", noun: vote, words: say("votes against total received got all name written down"), types: [], bad: true, cell: against(() => true) },
          { key: VOTES.most, label: "Most votes survived in a night", def: "Their biggest night that didn’t send them home", short: "Most survived in a night", part: p.label, unit: "count", noun: vote, most: true, words: say("most in one night survived biggest record single"), types: [], cell: against((n, ep) => !went(n, ep)) },
        ]
      : [];
    const chart: Stat = {
      key: VOTES.chart,
      label: "Who voted for whom",
      short: "",
      part: p.label,
      unit: "faces",
      words: say("who voted for whom wrote name down history chart table"),
      types: [],
      cell: (n, ep) => (unwritten(ep) ? UNKNOWN : wrote.get(ep)?.some(([by]) => by === n) ? { k: "yes", v: 1 } : there(n, ep) ? NONE : AWAY),
    };
    // A vote that sends nobody home itself (it puts people up for what does) is nobody's to survive, and no way to vote is the right one.
    if (four.up) {
      const [all, most] = [worked.find((s) => s.key === VOTES.against), worked.find((s) => s.key === VOTES.most)];
      const put: Stat[] = all && most ? [{ ...all, def: `Every vote against them at ${/^the /i.test(p.full) ? p.full : `the ${p.full}`}`, types: four.stayed ? [four.stayed] : [] }, { ...most, label: "Most votes in a night", def: "Their biggest night", short: "Most in a night", cell: against(() => true) }] : [];
      return { id: p.id, label: p.label, stats: [...put, ...(named ? [chart] : []), ...own.filter((s) => !(counted && s.key === four.stayed))] };
    }
    // From the names themselves, so this and the voting table can never disagree. Nobody "voted right" by sending home one of their own: where the
    // show has secret sides it's what the rulebook's moment says it is, voting with the majority, and stands in for that moment's own count.
    const sides = named && !!four.sides && p.stats.some((s) => s.key === four.right);
    const right: Stat = {
      key: VOTES.right,
      label: four.sides ? "Voted with the majority" : "Voted right",
      def: `Voted for whoever ${four.sides ? "left" : "went home"}`,
      short: four.sides ? "With the majority" : "Voted right",
      part: p.label,
      unit: "share",
      ...(four.sides ? { nights: { hit: "Did", miss: "Didn’t", never: "Every time" } } : {}),
      words: say("voted right correct correctly majority accuracy share percent"),
      types: sides ? [four.right!] : [],
      cell: (n, ep) => {
        if (unwritten(ep)) return UNKNOWN;
        const to = wrote.get(ep)?.find(([by]) => by === n)?.[1];
        return to ? (votedOut.get(ep)?.includes(to) ? { k: "yes", v: 1 } : { k: "miss", v: 0 }) : there(n, ep) ? NONE : AWAY;
      },
    };
    return { id: p.id, label: p.label, stats: [...worked, ...(named ? [chart, right] : []), ...own.filter((s) => !(counted && s.key === four.stayed) && !(sides && s.key === four.right))] };
  });
  if (read.games.length)
    parts.push({
      id: "games",
      label: "Your games",
      stats: read.games.map((g): Stat => {
        const points = new Map(g.nights.map(([ep, who, v]) => [`${at(who)}|${ep}`, v]));
        return {
          key: `points:${g.id}`,
          label: `Points in ${g.name}`,
          short: g.name,
          part: "Your games",
          unit: "count",
          noun: ["point", "points"],
          words: `points score scored ${g.name} game`,
          types: [],
          cell: (n, ep) => {
            const v = points.get(`${n}|${ep}`) ?? 0;
            return v ? { k: "num", v } : missing.has(ep) ? UNKNOWN : NONE;
          },
        };
      }),
    });

  const over = allOf(mark);
  const tally = (s: Stat) => sum(people.map((p) => Math.abs(totalOf(s, p, over))));
  const tallies = new Map(parts.flatMap((p) => p.stats).map((s) => [s, tally(s)]));
  // Whatever anyone has first, the rest under it in the same order; a part nobody has anything in yet goes under the ones they do.
  for (const p of parts) p.stats = [...p.stats.filter((s) => tallies.get(s)! > 0), ...p.stats.filter((s) => !tallies.get(s))];
  const any = (p: StatPart) => p.stats.some((s) => tallies.get(s)! > 0);
  const full = parts.filter((p) => p.stats.length);
  const kept = [...full.filter((p) => any(p) && p.id !== "games"), ...full.filter((p) => p.id === "games"), ...full.filter((p) => !any(p) && p.id !== "games")];
  const all = kept.flatMap((p) => p.stats);
  // The parts with the most going on, each by its own result: the votes, what's won, the first thing got, else its good news that happens most.
  const facing = kept.filter((p) => !["waysOut", "finale", "games"].includes(p.id) && any(p)).map((p) => ({ ...p, stats: p.stats.filter((s) => !s.secret) }));
  const size = (p: StatPart) => sum(p.stats.filter((s) => s.key !== VOTES.against && s.key !== VOTES.most).map((s) => tallies.get(s)!));
  const lead = (p: StatPart) =>
    p.stats.find((s) => s.key === VOTES.stayed) ??
    p.stats.find((s) => s.key === VOTES.against) ??
    p.stats.find((s) => /^won /i.test(s.label) && tallies.get(s)) ??
    // (Scored every week, or put in order: who's best at it over the season, never whose numbers come to the most.)
    p.stats.find((s) => s.unit === "average" && tallies.get(s)) ??
    (p.id.startsWith("twist:") ? (p.stats[0] ?? null) : (p.stats.filter((s) => !s.bad).sort((a, b) => tallies.get(b)! - tallies.get(a)!)[0] ?? null));
  // Someone has to lead it: a thing six people did once each says nothing about anyone.
  const led = (s: Stat) => {
    const rank = rankOf(s, people, over);
    return rank.length === 1 || (rank.length > 0 && topOf(s, rank).length < rank.length);
  };
  const favourites = facing
    .flatMap((p) => {
      const s = lead(p);
      return s && led(s) ? [{ p, s }] : [];
    })
    .sort((a, b) => size(b.p) - size(a.p))
    .slice(0, 4)
    .sort((a, b) => facing.indexOf(a.p) - facing.indexOf(b.p))
    .map((x) => x.s);
  const by = new Map(all.map((s) => [s.key, s]));
  const cancels = new Set(read.parts.flatMap((p) => p.stats).filter((s) => VOTES_THROWN_OUT.test(s.full)).map((s) => s.key));
  return {
    parts: kept,
    all,
    by,
    favourites,
    people,
    who: new Map(people.map((p) => [p.name, p])),
    mark,
    wrote,
    gone,
    votedOut,
    cancelled: group(read.did.filter(([, , key]) => cancels.has(key)).map(([ep, who]) => [ep, at(who)])),
    unnamed: read.votes.filter((v) => v.known && v.against.some(([w]) => !v.wrote.some(([, to]) => to === w))).map((v) => v.ep),
    winners: people.filter((_, i) => read.people[i].finish === "won"),
    turns: read.turns,
    statOf: (type) => all.find((s) => s.types.includes(type)) ?? by.get(type),
  };
}

// ---------- numbers ----------

export const allOf = (mark: number) => Array.from({ length: mark }, (_, i) => i + 1);
export const valueOf = (c: Cell) => (c.k === "num" || c.k === "yes" || c.k === "miss" ? c.v : 0);

/** What someone's nights add up to: a sum, the most in one night, (a share) how many were right, or their average, to a tenth. */
export function totalOf(s: Stat, p: Person, eps: number[]): number {
  const vs = eps.filter((e) => inFor(p, e)).map((e) => valueOf(s.cell(p.name, e)));
  if (s.unit === "average") return ((xs) => (xs.length ? Math.round((sum(xs) / xs.length) * 10) / 10 : 0))(vs.filter(Boolean));
  return s.most ? Math.max(0, ...vs) : sum(vs);
}
const triesOf = (s: Stat, p: Person, eps: number[]) => eps.filter((e) => inFor(p, e) && (s.of ? s.of(p.name, e) : ["yes", "miss", ...(s.unit === "average" ? ["num"] : [])].includes(s.cell(p.name, e).k))).length;
/** Fewer tries than this is luck: they're listed after everyone with more. */
export const FEW = 3;

export interface Standing extends Person {
  v: number;
  /** A share's tries, or how many nights a count is out of; for an average, its nights as far as it takes to count (FEW). */
  tries: number;
}
/** Everyone with any of it, most first; a share by its rate, whoever had more tries first at a tie, and nobody on none ahead of somebody with any
 *  (0 of 3 led 2 of 2). A share nobody has any of is nobody's yet, like any other stat. */
export function rankOf(s: Stat, people: Person[], eps: number[]): Standing[] {
  const share = s.unit === "share";
  const rows = people.map((p) => ({ ...p, v: totalOf(s, p, eps), tries: share || s.of ? triesOf(s, p, eps) : 0 })).filter((r) => (share ? r.tries > 0 : r.v !== 0));
  if (s.unit === "average") {
    // Fewer nights than it takes is luck, as a share's few votes are: they're listed after everyone with more.
    const told = rows.map((r) => ({ ...r, tries: Math.min(FEW, triesOf(s, r, eps)) }));
    return told.sort((a, b) => b.tries - a.tries || (s.low ? a.v - b.v : b.v - a.v) || b.last - a.last || a.name.localeCompare(b.name));
  }
  if (share) {
    if (!rows.some((r) => r.v)) return [];
    const solid = (r: Standing) => Number(r.v > 0 && r.tries >= FEW);
    return rows.sort((a, b) => solid(b) - solid(a) || b.v / b.tries - a.v / a.tries || (a.v ? b.tries - a.tries : a.tries - b.tries) || a.name.localeCompare(b.name));
  }
  return rows.sort((a, b) => b.v - a.v || a.tries - b.tries || b.last - a.last || a.name.localeCompare(b.name));
}
const same = (a: Standing, b: Standing) => a.v === b.v && a.tries === b.tries;
/** Where somebody came each night, on a show that puts everybody in order (or what they were scored), and how many there were: their card's own count of
 *  it (new/face/model.ts Places). Null on any other show. */
export function placesOf(read: EveryStat, name: string): { kind: "score" | "order"; part: string; of: (number | null)[]; field: number[]; best: number } | null {
  const p = read.parts.find((x) => x.board);
  const who = read.people.findIndex((x) => x.name === name);
  if (!p?.board || who < 0) return null;
  const rows = read.did.filter(([, , key]) => key === p.board!.key);
  const nights = allOf(read.mark);
  // (A part of a night or two, the final's first day, is no count of a season.)
  if (rows.length < 3 || new Set(rows.map(([ep]) => ep)).size * 2 < nights.length) return null;
  return {
    kind: p.board.kind,
    part: p.label,
    of: nights.map((n) => rows.find(([ep, i]) => ep === n && i === who)?.[3] ?? null),
    field: nights.map((n) => rows.filter(([ep]) => ep === n).length),
    best: Math.max(...rows.map((r) => r[3])),
  };
}

/** Whoever's on top, all of them at a tie. */
export const topOf = (_: Stat, rank: Standing[]) => rank.filter((r) => same(r, rank[0]));
export const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
/** Where someone stands: "Most of anyone", "Tied for the most", "3rd", "Tied 3rd". */
export function placeWords(s: Stat, rank: Standing[], name: string): string {
  const i = rank.findIndex((r) => r.name === name);
  if (i < 0) return "None";
  const me = rank[i];
  if (rank.length === 1) return "The only one";
  if (s.unit === "share" && me.tries < FEW) return `Only ${me.tries} ${me.tries === 1 ? "vote" : "votes"}`;
  if (s.unit === "average" && me.tries < FEW && rank[0].tries > me.tries) return `Only ${me.tries} ${me.tries === 1 ? "night" : "nights"}`;
  const above = rank.slice(0, i).filter((r) => !same(r, me)).length;
  const tied = rank.some((r) => r !== me && same(r, me));
  const top = s.unit === "share" || s.unit === "average" ? "best" : "most";
  if (!above) return tied ? `Tied for the ${top}` : `${cap(top)} of anyone`;
  return `${tied ? "Tied " : ""}${nth(above + 1)}`;
}
/** First, alone or tied, of enough people for that to mean something. */
export const leads = (s: Stat, rank: Standing[], name: string) => {
  const top = topOf(s, rank);
  return rank.length > top.length && top.some((r) => r.name === name) && (!["share", "average"].includes(s.unit) || rank[0].tries >= FEW);
};
const plain = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
/** A number as it's written: "10", "8 of 9", "−1.5", "12,500". */
export const numberOf = (s: Stat, r: { v: number; tries: number }) => (s.unit === "share" || (s.of && r.tries) ? `${r.v} of ${r.tries}` : plain(r.v));
/** A night's number, for a square 20 px wide: "12.5k" where the whole of it can't fit. */
export const nightNumber = (v: number) => (Math.abs(v) < 1000 ? plain(v) : `${v < 0 ? "−" : ""}${Math.abs(v) < 9950 ? Math.round(Math.abs(v) / 100) / 10 : Math.round(Math.abs(v) / 1000)}k`);

const epsWords = (xs: number[], ep: string) => (xs.length ? `${ep} ${listed(xs.map(String), 9)}` : "");
/** Where a total came from, in words: "1 in Ep 5, 8 in Ep 8"; a yes or no by its nights, "Ep 2, 7 and 10". `ep`: the show's word. */
export function nightsOf(s: Stat, p: Person, over: number[], ep = "Ep"): string {
  const at = over.filter((e) => inFor(p, e)).map((e) => ({ e, c: s.cell(p.name, e) }));
  if (s.unit === "share" || s.of) {
    const wrong = at.filter((x) => (s.of ? s.of(p.name, x.e) && !valueOf(x.c) : x.c.k === "miss")).map((x) => x.e);
    return wrong.length ? `${s.nights?.miss ?? "Wrong"} in ${epsWords(wrong, ep)}` : (s.nights?.never ?? "Never wrong");
  }
  const hits = at.filter((x) => valueOf(x.c)).map((x) => ({ e: x.e, v: valueOf(x.c) }));
  if (!hits.length) return "";
  if (s.unit === "average") {
    const best = (s.low ? Math.min : Math.max)(...hits.map((h) => h.v));
    return `Best ${s.low ? nth(best) : plain(best)} in ${epsWords(hits.filter((x) => x.v === best).map((x) => x.e), ep)}`;
  }
  const most = Math.max(...hits.map((h) => h.v));
  if (s.most) return epsWords(hits.filter((x) => x.v === most).map((x) => x.e), ep);
  if (s.unit === "once" || hits.every((x) => x.v === 1)) return hits.length > 6 ? `${hits.length} episodes` : epsWords(hits.map((x) => x.e), ep);
  if (hits.length > 3) return `Most in ${ep} ${hits.find((x) => x.v === most)!.e}: ${plain(most)}`;
  // In the order they happened, as the bar beside it is cut.
  return hits.map((x) => `${plain(x.v)} in ${ep} ${x.e}`).join(", ");
}
/** Who leads, in words: "Devin", "Mike and Lewis", "Lewis, Maggie and 3 more". */
export function leadWords(s: Stat, rank: Standing[]): string {
  const top = topOf(s, rank);
  return rank.length === 1 ? `Only ${rank[0].first}` : listed(top.map((r) => r.first));
}
/**
 * Whoever has none of it, as it's said of them ("2 never did"): [words, who]. Of one that's out of how many (nights with no votes), having none of them is two
 * different things: votes every time they were at one, and never at one. `yet`: some of its nights aren't in, so nobody's never.
 */
export function noneSaid(s: Stat, none: Person[], eps: number[], yet: boolean): [words: string, who: Person[]][] {
  if (!none.length) return [];
  if (s.of && !yet) {
    const was = (p: Person) => eps.some((ep) => s.of!(p.name, ep));
    const [there, not] = [none.filter(was), none.filter((p) => !was(p))];
    return ([[`${(s.nights?.miss ?? "Missed").toLowerCase()} every time`, there], [`${not.length === 1 ? "was" : "were"} never at a vote`, not]] as [string, Person[]][]).filter(([, who]) => who.length);
  }
  const words = yet && s.unit !== "share" ? "with none so far" : isPoints(s) ? "scored nothing" : s.unit === "share" ? "have no vote known" : s.key === VOTES.stayed || s.key === VOTES.most ? "never survived a vote against them" : s.noun ? `never got a ${s.noun[0]}` : "never did";
  return [[words, none]];
}
/** What tells of the season someone had, so a screen can say who leads it: never how they left, a game's points, who voted for whom, a secret's
 *  half-told count, or the votes against someone told again. */
export const tellingOf = (book: Pick<Book, "parts">): Stat[] =>
  book.parts
    .filter((p) => p.id !== "waysOut" && p.id !== "games")
    .flatMap((p) => p.stats)
    .filter((s) => s.unit !== "faces" && !s.secret && s.key !== VOTES.most && s.key !== VOTES.against);
/** The stats worth a headline (Tonight's stat of the week, the hub's deck), best first: one your latest episode moved with one person alone
 *  in front on two or more, then any with someone alone in front, then the rest by how many the leader has. A share's never one: right 3 of 3
 *  isn't more than right 8 of 9. */
export function newsOf(book: Pick<Book, "parts" | "people" | "mark" | "favourites">): { s: Stat; rank: Standing[]; clear: boolean }[] {
  const over = allOf(book.mark);
  return tellingOf(book)
    .filter((s) => s.unit !== "share" && s.unit !== "average")
    .map((s, i) => {
      const rank = rankOf(s, book.people, over);
      const clear = rank.length > 0 && rank[0].v >= 2 && topOf(s, rank).length === 1;
      const fresh = book.people.some((p) => p.last >= book.mark && valueOf(s.cell(p.name, book.mark)));
      return { s, rank, clear, i, score: clear ? (fresh ? 2 : 1) : 0 };
    })
    .filter((x) => (x.rank[0]?.v ?? 0) > 0)
    .sort((a, b) => b.score - a.score || b.rank[0].v - a.rank[0].v || a.i - b.i)
    // Two that come to the same people and numbers ("Won a shield", "Got a shield") are one headline: the one that leads Stats, else the first.
    .filter((x, i, all) => {
      const says = (y: typeof x) => y.rank.map((r) => `${r.name}:${r.v}`).join();
      const same = all.filter((y) => says(y) === says(x));
      return x === (same.find((y) => book.favourites.includes(y.s)) ?? same[0]);
    })
    .map(({ s, rank, clear }) => ({ s, rank, clear }));
}
/** What a number of it is, in words: "votes", "vote", "times", "time". */
export const unitOf = (s: Stat, v: number) => (s.noun ? s.noun[Math.abs(v) === 1 ? 0 : 1] : v === 1 ? "time" : "times");
/** The nights this stat isn't in for. */
export const missingOf = (s: Stat, people: Person[], over: number[]) => over.filter((e) => people.some((p) => inFor(p, e) && s.cell(p.name, e).k === "unknown"));
/** What else someone did on a night, by the stats' own names: never this one, how the vote's counts put it again, or how they left. */
export function alsoOn(book: Book, s: Stat, name: string, ep: number): string[] {
  return book.parts
    .filter((p) => p.id !== "waysOut" && p.id !== "games")
    .flatMap((p) => p.stats)
    .filter((x) => x !== s && !x.key.startsWith("votes:") && !s.types.includes(x.key) && valueOf(x.cell(name, ep)))
    .map((x) => x.night ?? x.label);
}

// ---------- finding one ----------

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const SKIP = new Set(["the", "a", "an", "and", "of", "to", "in", "on", "had", "has", "did", "who", "was"]);
/** Stats that answer what was typed: every word of it, in any order and ending; the ones whose own name says it first. */
export function findStats(book: Pick<Book, "all">, q: string): Stat[] {
  const all = q.toLowerCase().split(/[^\w]+/).filter(Boolean);
  const said = all.filter((w) => !SKIP.has(w));
  const ws = (said.length ? said : all).map(stem).filter(Boolean);
  if (!ws.length) return [];
  const hit = (text: string) => {
    const have = text.toLowerCase().split(/[^\w]+/);
    return ws.every((w) => have.some((h) => h.startsWith(w)));
  };
  return book.all.filter((s) => hit(s.words) || hit(s.label)).sort((a, b) => Number(hit(b.label)) - Number(hit(a.label)));
}
/** People whose name was typed, from its second letter: any word of it, or of what the show calls them, quotes and accents aside ("CT",
 *  "boston", "johnny b"). */
export function findPeople(book: Pick<Book, "people">, q: string): Person[] {
  const said = fold(q);
  if (said.length < 2) return [];
  return book.people.filter((p) => [p.name, p.first].some((n) => ` ${fold(n)}`.includes(` ${said}`)));
}
