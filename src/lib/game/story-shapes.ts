import { doesNow } from "./does-what";
import { sentencesOf } from "./recap-text";
import { everyNamed } from "./story-told";

// "What happens next?": which five an episode asks, in what shape, with whose faces, and what each is worth (docs/PLAN-story-games.md, "On every show").
//
// BEING ASKED TELLS YOU NOTHING. The user, 2026-12-26, of a question about one person who'd been in the elimination the week before: "it would make us feel like this was a leading question. It makes us
// suspicious of questions being a red herring or a spoiler." So no question is about somebody we chose: everybody it could be is a choice in it. And the kinds come round by the show's rules and the
// episode's number, whatever's ahead. What the record so far decides is only what can be asked at all (there are no teams once they've gone; a thing that happens every week isn't asked "does it"), who's
// still in, and what a guess is worth. Every one of those stops at the episode before (server/story-past.ts), and scripts/dev-test/check-story-past.js proves it.
//
//   team   which of the teams wins what every team's in                                    a choice each
//   sort   one of two kinds: a woman or a man, a rookie or a veteran                       where that splits everybody still in near enough even
//   who    somebody of everybody still in                                                  a wall of faces, pick one
//   few    somebody of the few the last episode left hanging, said so in its write-up       those faces, and no more: the one place what's been written chooses
//   any    whether it happens at all                                                       yes or no, near even by how often it has here
//
// No AI writes any of it. Pure; tests/story-shapes.test.js.

export type Shape = "team" | "sort" | "who" | "few" | "any";
export interface Option {
  key: string;
  label: string;
  /** Who it stands for, by their names in the cast; none on yes and no, and none on a team (`team`: whoever's on it that night). */
  who?: string[];
  team?: string;
  /** One person's own: their row in the season's cast, so a name put right since is still theirs. */
  cast?: string;
}
/** What settles it: a moment of our results ("out": they went home), and at least how many people it takes. */
export interface About {
  m: string;
  n?: number;
}
export interface Asked {
  shape: Shape;
  question: string;
  /** None: yes and no. */
  options: Option[] | null;
  about: About | null;
  points: number;
  /** Something nobody writes up (what somebody eats): likelier to come back open. A story's. */
  small?: boolean;
}

/** Something that comes round on the show, as its rules have it. */
export interface Target {
  /** The moment in our results, and a whole team's, where a team can do it too. */
  id: string;
  teamId?: string;
  /** What it is to do it: "win the Immunity challenge", "go home". */
  does: string;
  /** out: they leave. contest: somebody (or a team) wins it, every episode. in: they end up in something only some people are in. event: it may happen or not. */
  kind: "out" | "contest" | "in" | "event";
  /** It's on every episode, by the rules. */
  every: boolean;
}
/** A season as our record has it through an episode: all any of this goes by. */
export interface Past {
  story: boolean;
  /** Somebody goes home every episode, by its rules. */
  goes: boolean;
  people: { id: string; name: string; goesBy?: string | null; called: string; gone: boolean; props?: Record<string, string>; team?: string | null }[];
  /** The two-way sorts its people come in: "a woman or a man". */
  sorts: { key: string; values: { value: string; noun: string }[] }[];
  /** What it calls a team ("tribe"), where it has them. */
  teamWord: string | null;
  targets: Target[];
  /** Each episode so far, the first first. `whole`: every result's in, so what isn't there didn't happen. */
  nights: { n: number; words: string | null; whole: boolean; did: { id: string; who: string[] }[] }[];
}

const FADE = 0.75;
/** The episodes with results, the latest first. */
const known = (p: Past) => [...p.nights].filter((x) => x.whole || x.did.length).sort((x, y) => y.n - x.n);
const inOf = (p: Past) => p.people.filter((x) => !x.gone);

/** How often it's happened to at least `n` people, the latest episodes counting most. */
export function rateOf(p: Past, id: string, n = 1): number {
  const start = id === "out" ? (p.goes ? 0.95 : 0.6) : 0.45;
  let [got, all] = [start * 0.8, 0.8];
  known(p).forEach((x, i) => {
    const w = FADE ** i;
    all += w;
    if ((x.did.find((d) => d.id === id)?.who.length ?? 0) >= n) got += w;
  });
  return got / all;
}
/** How many it happens to, when it does, lately. */
function manyOf(p: Past, id: string): number {
  const ks = known(p).flatMap((x) => x.did.find((d) => d.id === id)?.who.length ?? []).slice(0, 4);
  return ks.length ? ks.reduce((s, k) => s + k, 0) / ks.length : 1;
}
/** It's happened in one of the last few episodes: what's stopped being part of the show isn't asked about. */
const lately = (p: Past, id: string, back = 3) => known(p).slice(0, back).some((x) => x.did.some((d) => d.id === id && d.who.length > 0));

/**
 * What a right guess is worth, so that guessing blind earns about the same whichever it's of: `choices` to pick from, `right` of them likely to be. One for two choices, up to eight for one face of
 * twenty or more.
 */
export function pointsFor(choices: number, right: number): number {
  const even = 0.5 * (choices / Math.max(right, 0.5));
  return even < 1.4 ? 1 : even < 2.5 ? 2 : even < 4 ? 3 : even < 6.5 ? 5 : 8;
}

/** The teams as they stand, while they're what wins: each with who's on it still. */
function teamsOf(p: Past, t: Target): { team: string; who: string[] }[] {
  const by = new Map<string, string[]>();
  for (const x of inOf(p)) if (x.team) by.set(x.team, [...(by.get(x.team) ?? []), x.name]);
  const teams = [...by].map(([team, who]) => ({ team, who })).sort((a, b) => a.team.localeCompare(b.team));
  if (teams.length < 2 || teams.length > 6 || teams.some((x) => x.who.length < 2) || teams.reduce((n, x) => n + x.who.length, 0) < 0.9 * inOf(p).length) return [];
  if (!known(p).length) return t.teamId ? teams : [];
  // Whole teams won it last time it was on.
  const id = t.teamId ?? t.id;
  const last = known(p).slice(0, 2).map((x) => x.did.find((d) => d.id === id)).find((d) => d && d.who.length > 2);
  if (!last) return [];
  const share = teams.map((x) => x.who.filter((n) => last.who.includes(n)).length / x.who.length);
  return share.some((s) => s >= 0.6) && share.some((s) => s <= 0.4) ? teams : [];
}
/** How many of the teams win it, when it's on. */
function teamsWin(p: Past, id: string, teams: { who: string[] }[]): number {
  const last = known(p).map((x) => x.did.find((d) => d.id === id)).find((d) => d && d.who.length > 2);
  return Math.max(1, last ? teams.filter((t) => t.who.filter((n) => last.who.includes(n)).length >= 0.6 * t.who.length).length : 1);
}
/** "The Blue team", "Hunahpu", "The Villains". */
export const teamName = (team: string): string => {
  const kind = /^(?:the )?(.+) (team|tribe|side|squad|crew|house)$/i.exec(team.trim());
  return kind ? `The ${kind[1]} ${kind[2].toLowerCase()}` : /[^s]s$/.test(team) ? `The ${team.replace(/^the /i, "")}` : team;
};

/** A sort that splits everybody still in near enough even: nobody left out of it, and neither side more than three in five. */
function evenSort(p: Past, turn: number): { values: { value: string; noun: string }[]; who: string[][] } | null {
  const all = inOf(p);
  const fits = p.sorts.flatMap((s) => {
    const who = s.values.map((v) => all.filter((x) => x.props?.[s.key] === v.value).map((x) => x.name));
    return s.values.length === 2 && who[0].length + who[1].length === all.length && Math.max(who[0].length, who[1].length) <= 0.6 * all.length ? [{ values: s.values, who }] : [];
  });
  return fits.length ? fits[turn % fits.length] : null;
}
const MIDDLE = 0.57;
const WORDS = ["", "", "two", "three", "four"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const a = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;
const faces = (who: Past["people"]): Option[] => who.map((x) => ({ key: x.id, label: x.called, who: [x.name], cast: x.id }));

/**
 * The few the last episode left hanging, where its write-up says so in its last breath: "Luke and Josh were sent into a duel that ended on a cliffhanger". Two to six people, all still in, and only those
 * it's hanging over: whoever's still deciding, or accusing somebody, isn't one. Of nearly 2,000 write-ups it finds three, and nothing that wasn't.
 */
export function leftHanging(p: Past): Past["people"] {
  const last = [...p.nights].sort((x, y) => y.n - x.n)[0];
  const end = sentencesOf(last?.words ?? "").at(-1);
  if (!end || !HANGS.test(end)) return [];
  const over = OVER.exec(end);
  if (!over) return [];
  // Whoever it's said of: from where that part of the sentence starts, up to what's hanging over them; and whoever they're about to face.
  const before = end.slice(0, over.index).split(/, (?:and|but|while) |; |\bend(?:s|ed) (?:with|as|before) /).at(-1) ?? "";
  const after = /\b(?:face|take on)$/i.test(over[0]) ? end.slice(over.index + over[0].length) : "";
  const few = everyNamed(`${before} ${after}`, p.people).map((i) => p.people[i]).filter((x) => !x.gone);
  return few.length >= 2 && few.length <= 6 && few.length < inOf(p).length ? few : [];
}
const HANGS = /\bcliff-?hanger\b|\bto be continued\b|\bleft hanging\b|\b(?:episode|show|night|it) end(?:s|ed) (?:before|as|with)\b/i;
const OVER =
  /\b(?:(?:were|are|was|is) )?(?:(?:sent|put|placed|drawn|thrown) (?:in|into|up for|at risk)|up for (?:murder|banishment|elimination|eviction|the vote)|(?:at|on) (?:risk|the block|trial)|tied\b|left (?:waiting|hanging|facing)|facing (?:murder|banishment|elimination|eviction|each other)|still (?:battling|fighting|racing|waiting) (?:to (?:avoid|find out|learn|hear|stay)|for)|about to (?:find out|learn|hear|face|take on))/i;

// ---------- which five ----------

/** What anybody could wonder of any show, for people to say: where there isn't enough the results would settle. */
const ANY = [
  "Does somebody cry?", "Do two people fall out?", "Does somebody get caught in a lie?", "Does somebody get hurt?", "Do two people make up?", "Does somebody storm off?", "Does somebody say sorry?", "Does somebody break a rule?", "Do two people kiss?",
];
/** A story's, big enough for a recap to say. */
const STORY = [
  "Does somebody get hurt?", "Does somebody tell a lie?", "Do two people kiss?", "Does somebody new turn up?", "Does somebody get into a fight?", "Does somebody find something hidden?", "Does somebody say sorry?", "Does somebody cry?",
  "Does somebody go somewhere they shouldn't?", "Does it end on a cliffhanger?", "Does somebody find out a secret?", "Does somebody run away?",
];
/** And the small things you only catch by watching. */
const STORY_SMALL = ["Does somebody eat something?", "Does somebody drop something?", "Does somebody slam a door?", "Does somebody write something down?", "Does it rain?", "Does somebody laugh out loud?", "Does somebody knock on a door?", "Does somebody drink something?"];
/** One that a recap would name somebody for. */
const STORY_WHO = ["Who gets hurt?", "Who finds out a secret?", "Who saves somebody?"];
/** `n` of a list from where this episode comes in it, round and round. */
const turnOf = <T,>(xs: T[], from: number, n: number): T[] => Array.from({ length: Math.min(n, xs.length) }, (_, i) => xs[(((from + i) % xs.length) + xs.length) % xs.length]);
const yesNo = (question: string, about: About | null, small = false): Asked => ({ shape: "any", question, options: null, about, points: 1, ...(small ? { small } : {}) });

/** One thing the show does, in one of the shapes it can be asked in, or null where it can't be: the shapes come round by `turn`. */
function askedAs(p: Past, t: Target, turn: number, had: Set<string>): Asked | null {
  const all = inOf(p);
  const now = doesNow(t.does);
  if (!now || all.length < 3) return null;
  const teams = t.kind === "contest" ? teamsOf(p, t) : [];
  // (The teams', while they're what wins; each for themselves, once somebody's won it alone.)
  const alone = t.kind === "out" ? rateOf(p, "out") >= 0.6 : !known(p).length ? t.kind !== "contest" || !t.teamId : lately(p, t.id) && manyOf(p, t.id) <= Math.max(4, all.length / 3);
  const right = manyOf(p, t.id);
  // (With two or three of them at a time, there's nearly always one of each.)
  const sort = alone && right <= 1.35 ? evenSort(p, turn) : null;
  const ways: (() => Asked)[] = [];
  if (teams.length)
    ways.push(() => {
      const id = t.teamId ?? t.id;
      return { shape: "team", question: `Which ${p.teamWord ?? "team"} ${now}?`, options: teams.map((x, i) => ({ key: `t${i}`, label: teamName(x.team), team: x.team })), about: { m: id }, points: pointsFor(teams.length, teamsWin(p, id, teams)) };
    });
  if (alone && all.length <= 40 && !had.has("who")) ways.push(() => ({ shape: "who", question: `Who ${now}?`, options: faces(all), about: { m: t.id }, points: pointsFor(all.length, right) }));
  if (sort) ways.push(() => ({ shape: "sort", question: `Who ${now}, ${sort.values.map((v) => a(v.noun)).join(" or ")}?`, options: sort.values.map((v, i) => ({ key: `s${i}`, label: cap(a(v.noun)), who: sort.who[i] })), about: { m: t.id }, points: 1 }));
  return ways.length ? ways[turn % ways.length]() : null;
}

/**
 * An episode's five, for the episode after `past`. By the rules and its number: who leaves; two of what's won or who ends up where; two of what may or may not happen; each list taken up where the last
 * episode's left off. Somebody left hanging goes first, in place of who leaves. `skip`: how far on in the turn to start (somebody's asked for others).
 */
export function fiveOf(p: Past, n: number, most = 5, skip = 0): Asked[] {
  const at = n - 1 + skip * 3;
  const out: Asked[] = [];
  const put = (x: Asked | null) => {
    if (x && out.length < most && !out.some((y) => y.question === x.question || (!!y.about && y.about.m === x.about?.m))) out.push(x);
  };
  if (p.story) {
    const who = p.people.filter((x) => !x.gone);
    turnOf(STORY, at * 2, 2).forEach((q) => put(yesNo(q, null)));
    if (who.length >= 3) put({ shape: "who", question: turnOf(STORY_WHO, at, 1)[0], options: faces(who.slice(0, 24)), about: null, points: pointsFor(Math.min(who.length, 24), 2) });
    turnOf(STORY_SMALL, at * 2, 2).forEach((q) => put(yesNo(q, null, true)));
    turnOf(STORY, at * 2 + 2, 3).forEach((q) => put(yesNo(q, null)));
    return out;
  }
  const leaves = p.targets.find((t) => t.kind === "out") ?? null;
  const few = leaves ? leftHanging(p) : [];
  if (leaves && few.length) put({ shape: "few", question: `Who ${doesNow(leaves.does)}?`, options: faces(few), about: { m: leaves.id }, points: pointsFor(few.length, 1) });
  else if (leaves) put(askedAs(p, leaves, at, new Set()));
  // What's won every episode, and who ends up where.
  const won = p.targets.filter((t) => t.every && (t.kind === "contest" || t.kind === "in"));
  // (Two walls of faces an episode at the most.)
  const had = () => new Set<string>(out.filter((x) => x.shape === "who").length > 1 ? ["who"] : []);
  turnOf(won, at * 2, won.length).forEach((t, i) => out.length < 3 && put(askedAs(p, t, at + i, had())));
  // Whether it happens, or to how many: only what has here, at the number that makes it anybody's guess. What's asked about already comes last.
  const may: Asked[] = p.targets.flatMap((t) => {
    if ((t.kind === "contest" && t.every) || (t.kind !== "out" && !lately(p, t.id, 6))) return [];
    // (Held against what happened, a thing comes round a little less than it has: MIDDLE is what comes out even.)
    const near = [1, 2, 3, 4].map((k) => ({ k, off: Math.abs(rateOf(p, t.id, k) - MIDDLE) })).sort((x, y) => x.off - y.off)[0];
    if (near.off > 0.16 || (near.k === 1 && t.every && t.kind !== "out") || (t.kind === "contest" && near.k > 1)) return [];
    // (Something it only does now and then is "a" one: "Does somebody win a Reward challenge?")
    const does = t.kind === "contest" ? t.does.replace(/ the /, " a ") : t.does;
    return [yesNo(near.k === 1 ? `Does somebody ${does}?` : `Do ${WORDS[near.k]} or more people ${does}?`, { m: t.id, ...(near.k > 1 ? { n: near.k } : {}) })];
  });
  const fresh = may.filter((x) => !out.some((y) => y.about?.m === x.about!.m));
  turnOf(fresh, at * 2, fresh.length).forEach((x) => out.length < 5 && put(x));
  turnOf(won, at * 2, won.length).forEach((t, i) => put(askedAs(p, t, at + i + 1, had())));
  // (How many, beside who: "Who goes home?" and "Do two or more people go home?". Never whether anybody does, beside who it is.)
  for (const x of turnOf(may, at, may.length)) if (out.length < most && !out.some((y) => y.question === x.question || (y.about?.m === x.about?.m && !x.about?.n))) out.push(x);
  turnOf(ANY, at * 2, ANY.length).forEach((q) => put(yesNo(q, null)));
  return out;
}

// ---------- what came of it ----------

/** What our results have of an episode. */
export interface Night {
  /** Who went home; null: not in yet. */
  out: string[] | null;
  /** Who did what; null: not every result's in. */
  did: Map<string, string[]> | null;
  /** Moments a recap often leaves out: nobody down for one isn't nobody. */
  patchy: Set<string>;
  /** The team everybody was on that night. */
  teams: Map<string, string>;
  /** Whoever's in the season's cast now, by their row: a name put right since. */
  names: Map<string, string>;
}
/** The choices that turned out right, by key: more than one where two did it, none where nobody did. Null: not in yet, or nothing the results would say. */
export function rightOf(q: Pick<Asked, "options" | "about">, x: Night): { right: string[]; who: string[] } | null {
  if (!q.about) return null;
  const who = q.about.m === "out" ? x.out : x.did ? (x.did.get(q.about.m) ?? []) : null;
  if (!who || (!who.length && x.patchy.has(q.about.m))) return null;
  if (!q.options) return { right: [who.length >= (q.about.n ?? 1) ? "yes" : "no"], who };
  const has = (o: Option) => {
    if (o.team !== undefined) {
      const on = [...x.teams].filter(([, t]) => t === o.team).map(([n]) => n);
      return on.length > 0 && on.filter((n) => who.includes(n)).length >= 0.6 * on.length;
    }
    return [...(o.who ?? []), ...(o.cast ? [x.names.get(o.cast) ?? ""] : [])].some((n) => who.includes(n));
  };
  return { right: q.options.filter(has).map((o) => o.key), who };
}

/** How an answer's kept, in one word: "yes", "no", the keys of the choices with a + between, or 0: nobody. */
export const packed = (right: string[]): string => (right.length ? right.join("+") : NOBODY);
export const unpacked = (answer: string | null | undefined): string[] | null => (answer == null || answer === "none" ? null : answer === NOBODY ? [] : answer.split("+"));
export const NOBODY = "0";
