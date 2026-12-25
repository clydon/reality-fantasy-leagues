// An episode told with what was said on it (docs/PLAN-talk.md slice 3; the rules: docs/design-round/talk/shape.md): which moment a line's
// about, what was said away from any of them, what was said once it was over, and the lines that stand for the rest. Pure
// (tests/told-night.test.js). Who may read a line is lib/game/said.ts's; every line here has been let through already.
//
// The page keeps its own groups and order (new/show/record/moments.ts); a moment with talk holds it where it stands. A moment's minute is the
// one somebody scored it at (live_result_taps): a call is decided by the same tap, and says no other minute. Never guessed from a name in the
// words: "how do you not pick Devin" was about the reward, not what Devin did an hour later.

/** A line, as much of it as telling takes. */
export interface ToldLine {
  id: string;
  /** Null: they've deleted their account, and their name's still on it. */
  userId: string | null;
  /** Its minute, on its writer's clock; null once it was over. */
  at: number | null;
  /** Empty for a GIF. */
  text: string;
  gif?: unknown;
  /** The line it answers. */
  answers?: string | null;
  /** How many people have an emoji on it. */
  taps?: number;
}
export interface Said<L extends ToldLine = ToldLine> {
  line: L;
  answers: L[];
}
/** People talking at a minute nothing we know of happened at. */
export interface Burst<L extends ToldLine = ToldLine> {
  key: string;
  at: number;
  said: Said<L>[];
}
export interface Told<L extends ToldLine = ToldLine> {
  /** What was said at each moment, by its key: only those anybody spoke at. */
  at: Map<string, Said<L>[]>;
  /** Away from any of them, by its minute. */
  loose: Burst<L>[];
  /** Once it was over: how it was. */
  after: Said<L>[];
}

/** How long after something happened a line's still about it. */
const NEAR_MS = 3 * 60_000;
/** Scoring something takes longer than shouting about it: a line this much before the tap is about it too. */
const BEFORE_MS = 30_000;
/** How close together people are talking at once, and the most of the episode one burst of it takes in. */
const BURST_MS = 90_000;
const BURST_MAX_MS = 5 * 60_000;

/** A minute something was scored at: what (the season's event id; "" for a way out) and who. */
export interface KnownMinute {
  kind: "event" | "elimination";
  type: string;
  people: string[];
  at: number;
}
/** A moment on the page, as much as finding its minute takes (record/moments.ts Moment). */
interface Happened {
  kind: string;
  type: string;
  units: { people: string[] }[];
}

/** When something on the page happened, where somebody scored it as it did: the first they did. Null when nobody has. */
export function minuteOf(mo: Happened, known: KnownMinute[]): number | null {
  const people = new Set(mo.units.flatMap((u) => u.people));
  const same = known.filter((k) => k.kind === mo.kind && (mo.kind === "elimination" || k.type === mo.type) && k.people.some((p) => people.has(p)));
  return same.length ? Math.min(...same.map((k) => k.at)) : null;
}

/** Lines with their answers under them, however long the chain: an answer lives where the line it answers does. One whose line isn't here (it
 *  isn't yours to read, or it's gone) stands as its own. */
export function threads<L extends ToldLine>(lines: L[]): Said<L>[] {
  const by = new Map(lines.map((l) => [l.id, l]));
  const root = (l: L): L => {
    let at = l;
    for (let hops = 0; at.answers && by.has(at.answers) && hops < lines.length; hops++) at = by.get(at.answers)!;
    return at;
  };
  const out = new Map<string, Said<L>>();
  for (const l of lines) if (root(l) === l) out.set(l.id, { line: l, answers: [] });
  for (const l of lines) if (root(l) !== l) out.get(root(l).id)?.answers.push(l);
  return [...out.values()];
}

/** The moment a line's about: the last thing we know happened in the three minutes before it. Null for none. */
export function momentAt<M extends { at: number | null }>(at: number | null, moments: M[]): M | null {
  if (at === null) return null;
  let last: M | null = null;
  for (const m of moments) {
    if (m.at === null || at < m.at - BEFORE_MS || at - m.at >= NEAR_MS) continue;
    if (!last || m.at >= last.at!) last = m;
  }
  return last;
}

/** A night, told. `moments`: the page's, each with the minute it happened where that's known. `lines`: in the order they were said. */
export function tell<L extends ToldLine>(moments: { key: string; at: number | null }[], lines: L[]): Told<L> {
  const at = new Map<string, Said<L>[]>();
  const loose: Burst<L>[] = [];
  const after: Said<L>[] = [];
  const all = threads(lines);
  for (const s of all.filter((x) => x.line.at !== null).sort((a, b) => a.line.at! - b.line.at!)) {
    const m = momentAt(s.line.at, moments);
    if (m) {
      at.set(m.key, [...(at.get(m.key) ?? []), s]);
      continue;
    }
    const open = loose[loose.length - 1];
    const last = open?.said[open.said.length - 1].line.at;
    // Something we know of between the two: they weren't talking about the same thing.
    const between = open && moments.some((x) => x.at !== null && x.at > last! && x.at <= s.line.at!);
    if (open && !between && s.line.at! - last! < BURST_MS && s.line.at! - open.at < BURST_MAX_MS) open.said.push(s);
    else loose.push({ key: `at-${s.line.id}`, at: s.line.at!, said: [s] });
  }
  for (const s of all) if (s.line.at === null) after.push(s);
  return { at, loose, after };
}

/** What makes one line stand for others: somebody answered it, then somebody has an emoji on it, then there's something in it. */
const worth = (s: Said) => s.answers.length * 100 + (s.line.taps ?? 0) * 40 + Math.min(60, s.line.text.length);

/** The lines of a moment that stand for the rest, in the order they were said: all of them where that's one more than `n`, and one of yours that
 *  was answered always. */
export function threeOf<L extends ToldLine>(said: Said<L>[], me: string, n = 3): Said<L>[] {
  if (said.length <= n + 1) return said;
  const rank = said.map((s, i) => ({ s, i, yours: s.line.userId === me && s.answers.some((a) => a.userId !== me) }));
  const kept = [...rank].sort((a, b) => Number(b.yours) - Number(a.yours) || worth(b.s) - worth(a.s) || a.i - b.i).slice(0, Math.max(n, rank.filter((x) => x.yours).length));
  return kept.sort((a, b) => a.i - b.i).map((x) => x.s);
}

/** Of `groups` of lines, in their order, the `n` that stand for the rest (all of them where that's one more): those with the most in one line. */
export function bestOf<G extends { said: Said[] }>(groups: G[], n: number): G[] {
  if (groups.length <= n + 1) return groups;
  const best = groups.map((g, i) => ({ i, of: Math.max(...g.said.map(worth)) })).sort((a, b) => b.of - a.of || a.i - b.i).slice(0, n);
  const kept = new Set(best.map((x) => x.i));
  return groups.filter((_, i) => kept.has(i));
}

/** One of a night's lines on its card, and the moment it was said at (null: away from any, or once it was over). */
export interface Picked<L extends ToldLine = ToldLine> {
  said: Said<L>;
  moment: string | null;
}
/** The lines a night's card shows, in the order they were said: never two about one moment, somebody else's each time where somebody else spoke,
 *  never a picture alone; and yours only where there's nothing else, or somebody answered it. */
export function twoOf<L extends ToldLine>(told: Told<L>, me: string, n = 2): Picked<L>[] {
  const all = [
    ...[...told.at].flatMap(([key, said]) => said.map((s) => ({ said: s, moment: key as string | null, about: key }))),
    ...told.loose.flatMap((b) => b.said.map((s) => ({ said: s, moment: null, about: b.key }))),
    ...told.after.map((s) => ({ said: s, moment: null, about: s.line.id })),
  ].filter((x) => x.said.line.text);
  type One = (typeof all)[number];
  const own = (x: One) => Number(x.said.line.userId === me && !x.said.answers.length);
  // One said when something happened stands for more than one said on the way there.
  const of = (x: One) => worth(x.said) + (x.moment ? 50 : 0);
  all.sort((a, b) => own(a) - own(b) || of(b) - of(a));
  const picked: One[] = [];
  while (picked.length < n) {
    const left = all.filter((x) => !picked.some((p) => p.about === x.about));
    const next = left.find((x) => !own(x) && !picked.some((p) => p.said.line.userId === x.said.line.userId)) ?? left[0];
    if (!next) break;
    picked.push(next);
  }
  return picked.sort((a, b) => (a.said.line.at ?? Infinity) - (b.said.line.at ?? Infinity)).map(({ said, moment }) => ({ said, moment }));
}

/** Everything said on a night, answers and all. */
export const howMany = (told: Told): number => [...[...told.at.values()].flat(), ...told.loose.flatMap((b) => b.said), ...told.after].reduce((n, s) => n + 1 + s.answers.length, 0);

/** Whoever spoke on a night, in the order they first did. */
export function talkers<L extends ToldLine>(lines: L[]): string[] {
  return [...new Set(lines.flatMap((l) => (l.userId ? [l.userId] : [])))];
}

/** A minute in words: a number alone reads as the time of day. "12 minutes in", "1 hr 15 min in". */
export function minutesIn(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} ${m === 1 ? "minute" : "minutes"} in`;
  return m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min in` : `${m / 60} hr in`;
}

/** Whoever may read what you say about an episode and not have seen what you have. `names`: those who can read it now, and the first `episode` of
 *  yours they haven't seen. `others`: anybody else it could reach, who's never named: somebody further back, who reads it as they get here, or
 *  somebody whose place isn't shared (`seen` null), who may be anywhere, so nothing's said of where. Null: nobody, or it's the latest you've seen.
 *  `mark`: how far that is. */
export function behindYou(marks: { name: string; seen: number | null }[], episode: number, mark: number): { episode: number; names: string[]; others: boolean } | null {
  if (episode >= mark) return null;
  const here = marks.flatMap((m) => (m.seen !== null && m.seen >= episode && m.seen < mark ? [{ name: m.name, seen: m.seen }] : []));
  const others = marks.some((m) => m.seen === null || m.seen < episode);
  if (!here.length) return others ? { episode: episode + 1, names: [], others } : null;
  const next = Math.min(...here.map((m) => m.seen)) + 1;
  return { episode: next, names: here.filter((m) => m.seen < next).map((m) => m.name), others };
}

/** The warning in words, its first part the loud one. `names`: the ones it names, joined (couch/where.ts namesLine). */
export function giveAwayWords(b: { episode: number; names: string[]; others: boolean }, names: string): [string, string] {
  if (!b.names.length) return ["Don’t give away what comes next.", "Some of you may not have seen it"];
  const has = `${names} ${b.names.length === 1 ? "hasn’t" : "haven’t"} seen`;
  return b.others ? ["Don’t give away what comes next.", `${has} Episode ${b.episode}, and others may be further back`] : [`Don’t give away Episode ${b.episode}.`, `${has} it`];
}

/** Where a GIF for an episode goes, to follow "Your GIF": the couch, once they've watched, or not (yet). */
export function gifGoes(o: Parameters<typeof whoHears>[0]): string {
  if (o.couch && !o.following) return "only you see it while this isn’t on your shows";
  if (o.couch && o.watchingPrivately) return "only you see it while you watch privately";
  if (o.solo) return o.couch ? "it waits for whoever joins your couch" : "just for you";
  return "the couch sees it once they’ve watched";
}

/** Who hears what's said in the box, where it isn't the couch as it stands. (The watch along says it on the couch's row, under who's here: ui/here.tsx.) Null: the couch
 *  does. The server keeps to it (server/guard.ts keepsTo): what stays theirs is written on no couch. */
export function whoHears(o: { couch: unknown; solo: boolean; following: boolean; watchingPrivately: boolean }): string | null {
  if (o.couch && !o.following) return "Not on your shows: what you say stays yours";
  if (o.couch && o.watchingPrivately) return "Watching privately: what you say stays yours";
  if (!o.solo) return null;
  return o.couch ? "Just you on this couch so far: what you say waits for whoever joins" : "Just you here: what you say stays yours";
}
