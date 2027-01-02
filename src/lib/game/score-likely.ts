// What somebody has most likely just done (docs/design-round/watch-along-one-spec.md, "The cast and Score it"): the night's moments for one face, or for nobody in particular, likeliest first. By where in an episode
// each usually comes, and by what hasn't happened yet tonight; never by anything we know of this episode. The show's own stages say where: in their order, each with its share of the night, or where the last of
// them fell if that's been seen (usual). Pure: the watch along's card, the box you type in and the tests read it.

import { momentsOf, type MomentChoice, type ReadSource } from "./score-read";
import type { Entry } from "./formats/rulebook-entry";
import type { Seen } from "./live-results";

export interface Likely extends MomentChoice {
  /** As the card says it: a group's win is the group's ("Toka won Immunity"). */
  card: string;
  /** It's been scored already, here or for them: still there, under everything that hasn't. */
  done: boolean;
  /** Nobody's been chosen and it needs somebody. */
  asks: boolean;
}
export interface LikelyAt {
  /** How far into the episode they could be by now, 0 to 1. */
  far: number;
  /** What's been seen tonight. */
  results: Pick<Seen, "covered" | "verdict" | "result">[];
  /** Where a stage's answer usually comes on this show, 0 to 1, by the stage's id. */
  usual?: Record<string, number | null>;
  /** Whether somebody can be in it at all (live-view.tsx whoCan). */
  can?: (e: Entry) => boolean;
  /** What a moment's worth, where that's known: of two as likely, the bigger. */
  worth?: (m: MomentChoice) => number | null;
  /** The ways out of the show by themselves (ScoreIt.waysOut). */
  leaves?: Set<string>;
  /** The entries a night like this has two of. */
  twice?: string[];
}

/** From here to there of a night is the stages': what comes before the first of them, and the last runs to the end. */
const FROM = 0.1;
/** Rarer than what the night's made of, by how much later it's offered. */
const RARE: Record<string, number> = { everyEpisode: 0, someEpisodes: 0.06, onceASeason: 0.35 };

/** Where in the night a stage is, by its place among them. */
function spanOf(i: number, of: number, usual: number | null | undefined): [number, number] {
  if (usual != null) return [Math.max(0, usual - 0.07), Math.min(1, usual + 0.07)];
  const each = (1 - FROM) / of;
  return [FROM + i * each, i === of - 1 ? 1 : FROM + (i + 1) * each];
}

/** `who`: a face, by name, and the group they're in; null for what nobody in particular did. */
export function likelyFor(src: ReadSource, who: { name: string; group: string | null } | null, at: LikelyAt): Likely[] {
  const seen = at.results.filter((r) => !r.covered && r.result && r.verdict !== "contradicts").map((r) => r.result!);
  const one = (m: MomentChoice, group: string | null): Likely & { far: number } => {
    const [from, to] = m.stage === null ? [0.05, 1] : spanOf(m.stage, src.stages.length, at.usual?.[src.stages[m.stage].id]);
    const off = at.far < from ? from - at.far : at.far > to ? (at.far - to) * 1.4 : Math.abs(at.far - (from + to) / 2) * 0.1;
    // (What a stage asks is what it's for; the rest of it and what can come any time sit under it while it's on.)
    const under = m.stage === null ? 0.12 : m.outcome ? 0 : 0.05;
    // (A way out that isn't a part of the night, a quit or a doctor's: once in a while, whatever its rulebook says of it.)
    const often = Math.max(m.stage === null && at.leaves?.has(m.entry) ? RARE.onceASeason : 0, RARE[m.of.happens ?? ""] ?? 0);
    const mine = seen.filter((x) => x.entry === m.entry && (!m.how.moment || x.moment === m.how.moment || !x.moment) && (!m.how.way || x.method === m.how.way));
    // (What they keep doing is as likely again.)
    const had = m.of.type === "count" ? false : group ? mine.some((x) => x.group === group) : !!who && mine.some((x) => x.people.includes(who.name));
    const answered = m.outcome && mine.length > 0 && !(at.twice ?? []).includes(m.entry);
    return { ...m, card: group && m.how.as === "group" ? groupSays(m.label, group) : cardSays(m.label), done: had || answered, asks: !who && m.how.as !== "none" && !group, far: off + under + often + (had || answered ? 2 : 0) };
  };
  // (Once there are no tribes, what was a tribe's to win is somebody's: the reward after the merge.)
  const theirs = who && src.groups.some((g) => g.name === who.group) ? who.group : null;
  const all = who
    ? momentsOf(src, [who.name], theirs).filter((m) => m.how.as !== "none" && (m.how.as !== "group" || !!theirs || m.of.orOne) && (at.can?.(m.of) ?? true)).map((m) => one(m, m.how.as === "group" ? theirs : null))
    : momentsOf(src, [], null).flatMap((m) => (m.how.as === "group" && src.groups.length ? src.groups.map((g) => one({ ...m, bodies: m.bodies.map((b) => ({ ...b, people: undefined, group: g.name })) }, g.name)) : [one(m, null)]));
  return all
    .map((x, i) => ({ x, i }))
    .sort((a, b) => a.x.far - b.x.far || (at.worth?.(b.x) ?? 0) - (at.worth?.(a.x) ?? 0) || a.i - b.i)
    .map(({ x: { far: _, ...x } }) => x);
}

/** A moment in as many words as a button holds. What a play did is what tells two of them apart, and it's at the end: "Played an idol or advantage that saved someone from going home" is "Saved someone from going home". */
export function cardSays(label: string): string {
  const did = /^Played .+? that (?!was|were|is\b|did|had|has\b|got)(\w.+)$/i.exec(label.trim())?.[1];
  return did ? did[0].toUpperCase() + did.slice(1) : label;
}

/** "Won Immunity" of a group: "Toka won Immunity". */
function groupSays(label: string, group: string): string {
  const rest = label.replace(/^(tribe|team|house|group)\s+/i, "");
  return `${group} ${rest[0].toLowerCase()}${rest.slice(1)}`;
}
