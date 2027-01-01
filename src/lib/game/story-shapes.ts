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
//          (where nobody's ever sent home there's one an episode too, of what comes round most weeks there: who gets told off)
//   few    somebody of the few the last episode left hanging, said so in its write-up       those faces, and no more: the one place what's been written chooses
//   many   how many leave, or how many get votes: nobody, one, two or more              three choices, where it isn't nearly always the same
//   any    whether it happens at all                                                       yes or no, near even by how often it has here
//
// No AI writes any of it. Pure; tests/story-shapes.test.js.

export type Shape = "team" | "sort" | "who" | "few" | "many" | "any";
export interface Option {
  key: string;
  label: string;
  /** Who it stands for, by their names in the cast; none on yes and no, and none on a team (`team`: whoever's on it that night). */
  who?: string[];
  team?: string;
  /** One person's own: their row in the season's cast, so a name put right since is still theirs. */
  cast?: string;
  /** How many of them it is, from and to; no end: that many or more. */
  n?: [number, number | null];
}
/** What settles it: a moment of our results ("out": they went home). */
export interface About {
  m: string;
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
  /** What the show's own points make of it, the size of them: a big moment, or a small one. */
  size?: number;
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

/** How often it's happened to anybody, the latest episodes counting most. */
export function rateOf(p: Past, id: string): number {
  const start = id === "out" ? (p.goes ? 0.95 : 0.6) : 0.45;
  let [got, all] = [start * 0.8, 0.8];
  known(p).forEach((x, i) => {
    const w = FADE ** i;
    all += w;
    if (x.did.some((d) => d.id === id && d.who.length)) got += w;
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

/** Nobody, one, two or more, around how many it usually is here: "How many go home?" Null where it's nearly always the same, which is no question. */
const MANY_OF: Record<number, Option[]> = {
  1: [{ key: "n0", label: "Nobody", n: [0, 0] }, { key: "n1", label: "One", n: [1, 1] }, { key: "n2", label: "Two or more", n: [2, null] }],
  2: [{ key: "n0", label: "One", n: [1, 1] }, { key: "n1", label: "Two", n: [2, 2] }, { key: "n2", label: "Three or more", n: [3, null] }],
  3: [{ key: "n0", label: "One or two", n: [1, 2] }, { key: "n1", label: "Three", n: [3, 3] }, { key: "n2", label: "Four or more", n: [4, null] }],
};
const holds = (o: Option, k: number) => !!o.n && k >= o.n[0] && (o.n[1] === null || k <= o.n[1]);
function howMany(p: Past, t: Target): Asked | null {
  const nights = known(p).slice(0, 6).map((x) => x.did.find((d) => d.id === t.id)?.who.length ?? 0);
  if (nights.length < 2) return null;
  const usual = nights.reduce((n, k) => n + k, 0) / nights.length;
  const options = MANY_OF[Math.min(3, Math.max(1, Math.round(usual)))];
  if (options.some((o) => nights.filter((k) => holds(o, k)).length > 0.67 * nights.length)) return null;
  return { shape: "many", question: `How many ${t.does}?`, options, about: { m: t.id }, points: 2 };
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
/** After "Which team": "Blue", "Hunahpu", "The Villains". */
export const teamName = (team: string): string => {
  const kind = /^(?:the )?(.+) (team|tribe|side|squad|crew|house)$/i.exec(team.trim());
  return kind ? kind[1] : /[^s]s$/.test(team) ? `The ${team.replace(/^the /i, "")}` : team;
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const a = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;
/** Somebody's face each, by what they're called: never in the order they came here in, which can be the order they leave (cast-order.js). */
const faces = (who: Past["people"]): Option[] => [...who].sort((x, y) => x.called.toLowerCase().localeCompare(y.called.toLowerCase(), "en")).map((x) => ({ key: x.id, label: x.called, who: [x.name], cast: x.id }));

/**
 * The few the last episode left hanging, where its write-up says so in its last breath: "Luke and Josh were sent into a duel that ended on a cliffhanger". Two to six people, all still in, and only those
 * it's hanging over: whoever's still deciding, or accusing somebody, isn't one. Our recap question asks for that last sentence, in those
 * words, where an episode ended so ("It ended with A, B and C up for murder.": server/episode-recaps.ts recapPrompt); of nearly 2,000 written before it did, three say it, and nothing that wasn't is found.
 * With one of them down as gone already, it was settled in that episode after all: nobody's asked about, since the ones left would say who it was.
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
  const few = everyNamed(`${before} ${after}`, p.people).map((i) => p.people[i]);
  if (few.some((x) => x.gone)) return [];
  return few.length >= 2 && few.length <= 6 && few.length < inOf(p).length ? few : [];
}
const HANGS = /\bcliff-?hanger\b|\bto be continued\b|\bleft hanging\b|\b(?:episode|show|night|it) end(?:s|ed) (?:before|as|with)\b/i;
const OVER =
  /\b(?:(?:were|are|was|is) )?(?:(?:sent|put|placed|drawn|thrown) (?:in|into|up for|at risk)|up for (?:the )?(?:murder|banishment|elimination|eviction|vote|chop)\b|(?:at|on) (?:risk|the block|trial)|tied\b|left (?:waiting|hanging|facing)|facing (?:murder|banishment|elimination|eviction|each other)|still (?:battling|fighting|racing|waiting) (?:to (?:avoid|find out|learn|hear|stay)|for)|about to (?:find out|learn|hear|face|take on))/i;

// ---------- which five ----------

// What anybody would nudge somebody about: seen in a second, honestly in doubt, and never the plot. (The user, 2026-12-26, of what a story counts: "used magic is fun, discovered a secret is not.") Nothing
// that's certain any week, that you'd have to argue about, or that couldn't be asked of a small child's show and of a dark one. Each list's long enough that nothing in it comes round again within four
// episodes, however many of it an episode takes: tests/story-shapes.test.js.

/** Any show's: always one of these, about how they get on, which is what anybody'd want to guess at. It's what somebody new to it is asked first, where there's nothing better (openerOf). */
const PEOPLE = [
  "Does somebody cry?", "Do two people fall out?", "Do two people hug?", "Does somebody get told off?", "Does somebody get the giggles?", "Do two people make up?", "Does somebody get bleeped?", "Does somebody storm off?", "Does somebody play a prank?",
  "Does somebody make a toast?",
];
/** And the rest where there isn't enough the results would settle, up to five an episode. */
const ANY = [
  "Does somebody fall over?", "Does an animal turn up?", "Does somebody sing?", "Do two people kiss?", "Does somebody break something?", "Does somebody get hurt?", "Does it rain?", "Does somebody dance?", "Does somebody slam a door?",
  "Does somebody drop something?", "Does somebody scream?", "Does somebody fall asleep?", "Does somebody throw something?", "Does somebody do an impression?", "Does somebody get soaked?", "Does somebody talk with their mouth full?", "Does something catch fire?",
  "Does somebody spill something?", "Does somebody get lost?", "Does somebody get woken up?",
];
/** A story's: two an episode of what a recap would say, the first of the two between its people. (A kiss is well on and second: it's no first question to ask of a child's show.) */
const STORY = [
  "Does somebody get into a fight?", "Does somebody new turn up?", "Does somebody get hurt?", "Does it end on a cliffhanger?", "Does somebody cry?", "Does somebody run away?", "Do two people hug?", "Does something catch fire?", "Does somebody sneak out?",
  "Do two people kiss?", "Do two people make up?", "Does somebody get locked in?",
];
/** Two of what you only catch by watching. */
const STORY_SMALL = [
  "Does it rain?", "Does somebody slam a door?", "Does somebody sing?", "Does somebody fall over?", "Does somebody drop something?", "Does somebody hide?", "Does somebody dance?", "Does somebody break something?", "Does somebody get woken up?",
  "Does somebody throw something?", "Does somebody get soaked?", "Does somebody get the giggles?",
];
/** And one of who it is: never beside the same thing asked for a yes or no. */
const STORY_WHO = ["Who gets hurt?", "Who saves somebody?", "Who gets in trouble?", "Who cries?", "Who falls over?", "Who gets shouted at?"];
/** In its place, where there's nobody we've met to choose from yet. */
const STORY_SPARE = ["Does somebody get in trouble?", "Does somebody save somebody?", "Does somebody get lost?", "Does somebody get shouted at?", "Does somebody play a prank?"];
/**
 * About the book as a whole, on a game that takes it too: two an episode of a story's, one of anything else's. Nobody's singled out in one, and none gives away what's in it. (The user asked for the book,
 * 2026-12-26: it's their game's own choice, and it says so at the door.)
 */
const BOOK = [
  "Does something happen that isn’t in the book?", "Does somebody say a line right out of the book?", "Does it leave out something from the book?", "Does it end where a chapter ends?", "Does somebody turn up who isn’t in the book?",
  "Do things happen in another order than in the book?", "Does it skip a whole chapter?", "Does a whole scene come straight out of the book?", "Does it start where a chapter starts?", "Does it show something the book only mentions?",
];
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

/** What a rulebook writes for whoever scores it, as somebody would say it to a friend. Only ever another way to say the same thing, never less or more than it: it's still that moment that settles it. */
const FRIEND: [RegExp, string][] = [
  [/^get (?:in|into|involved in) (?:an? )?(?:heated |verbal )?(?:argument|confrontation|altercation|dispute|row)\b/i, "argue"],
  [/^receive (?:praise|recognition|praise or recognition) from\b/i, "get praised by"],
  [/^(?:receive an? (?:reprimand or warning|warning or reprimand|reprimand)|get reprimanded) (?:from|by)\b/i, "get told off by"],
  [/^receive\b/i, "get"],
  [/ about their (?:work|service|job|performance)$/i, ""],
];
export const asAFriend = (does: string): string => FRIEND.reduce((s, [is, to]) => s.replace(is, to), does);
/** Between its people, or one of them's big moment: a falling out, a falling for, tears, a telling off, somebody walking. What anybody'd want to guess at, before how the show's work gets done. */
const BETWEEN =
  /\b(?:argue|fight|fall out|feud|kiss|flirt|love|date|propos(?:e|al)|partner|couple|engaged|wedding|marriage|turned down|turn down|dumped|break up|cry|tears|hug|make up|storm|quit|walk out|move out|fired|sacked|told off|secret|lie|lies|betray|blindside|accuse|blame|confess|apologi[sz]e|unmask|sneak|run away|hurt|injured|shouted|trouble)\b/i;
/** How the work's going for one of them: about people, and milder. */
const MILD = /\b(?:criticized|criticised|praised|promoted)\b/i;
/** The same thing twice in an episode, once by our results and once not: "told off by the captain" and "told off". */
const SAME = [/told off/i, /fall out|argue|fight/i];
/** Two things at once are nobody's one question: "make a service or operational mistake". */
const TWO = / or /;

/** Being named, chosen or put up for something: the show's paperwork, and nothing you'd nudge anybody about. */
const PAPERWORK = /^(?:get (?:named|chosen|picked|selected|made|nominated|appointed)|be(?:come)?|name|receive multiple) /i;
/**
 * An episode's five, for the episode after `past`. By the rules and its number: who leaves; two of what's won or who ends up where; one that may or may not happen, out of the show's own results; and one to
 * nudge somebody about, on every show. Each list's taken up where the last episode's left off. Somebody left hanging goes first, in place of who leaves. `skip`: how far on in the turn to start (somebody's
 * asked for others). `book`: a game that takes the book too.
 *
 * `settled`: only what our results answer by themselves, for people who've nobody to ask what happened (a public lobby: server/lobby-board.ts). Nothing to nudge somebody about, then, and nothing about a
 * moment in it: the ones a recap often leaves out, where nobody down for it isn't nobody. By the moment and never by how it turned out, so what's asked still says nothing. As many as there are, up to five.
 */
export function fiveOf(past: Past, n: number, { skip = 0, book = false, settled }: { skip?: number; book?: boolean; settled?: ReadonlySet<string> } = {}): Asked[] {
  const p = settled ? { ...past, targets: past.targets.filter((t) => !settled.has(t.id) && !settled.has(t.teamId ?? t.id)) } : past;
  const most = 5;
  const at = n - 1 + skip * 3;
  const out: Asked[] = [];
  const put = (x: Asked | null) => {
    if (x && out.length < most && !out.some((y) => y.question === x.question || (!!y.about && y.about.m === x.about?.m))) out.push(x);
  };
  if (p.story && settled) return out;
  if (p.story) {
    const who = p.people.filter((x) => !x.gone);
    const each = book ? 1 : 2;
    turnOf(STORY, at * 2, each).forEach((q) => put(yesNo(q, null)));
    if (who.length >= 3) put({ shape: "who", question: turnOf(STORY_WHO, at, 1)[0], options: faces(who.slice(0, 24)), about: null, points: pointsFor(Math.min(who.length, 24), 2) });
    else put(yesNo(turnOf(STORY_SPARE, at, 1)[0], null));
    turnOf(STORY_SMALL, at * 2, each).forEach((q) => put(yesNo(q, null, true)));
    if (book) turnOf(BOOK, at * 2, 2).forEach((q) => put(yesNo(q, null)));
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
  const last = settled ? most : most - (book ? 2 : 1);
  const can = p.targets.map((t) => ({ ...t, does: asAFriend(t.does) })).filter((t) => t.kind !== "out" && t.does.length <= 38 && !TWO.test(t.does) && !PAPERWORK.test(t.does) && !/^get votes\b/.test(t.does) && !out.some((y) => y.about?.m === t.id));
  // The rest but one: whether something happens, by the results. Only what has here lately, near enough even that it's anybody's guess; and never two an episode, since they're what reads driest.
  const may = can.filter(
    (t) =>
      // (Held against what happened, a thing comes round a little less than it has: MIDDLE is what comes out even. And one that takes a line to say is a scorer's, not anybody's on a couch.)
      !(t.every && (t.kind === "contest" || t.kind === "in")) && lately(p, t.id, 6) && Math.abs(rateOf(p, t.id) - MIDDLE) <= 0.16
  );
  // Between its people first. Then the ones the show's own points make the most of, in turn; a small one only where there's no big one.
  const of = [BETWEEN, MILD, /./].map((is) => may.filter((t) => is.test(t.does))).find((xs) => xs.length) ?? [];
  const top = Math.max(0, ...of.map((t) => t.size ?? 0));
  const big = of.filter((t) => (t.size ?? 0) >= top / 2);
  // (Something it only does now and then is "a" one: "Does somebody win a Reward challenge?")
  const [t] = turnOf(big, at, 1);
  // Nobody's ever sent home here: who does something that comes round most weeks goes first, so there's always a harder one with everybody's faces to pick from. Another thing than the one just picked, where there is one.
  if ((!leaves || (!p.goes && !lately(p, leaves.id, 6))) && !out.some((x) => x.shape === "who") && inOf(p).length >= 3 && inOf(p).length <= 40) {
    const often = can.filter((x) => x.kind === "event" && lately(p, x.id) && rateOf(p, x.id) >= 0.5 && manyOf(p, x.id) <= Math.max(3, inOf(p).length / 3) && doesNow(x.does));
    const others = often.length > 1 ? often.filter((x) => x.id !== t?.id) : often;
    const first = [(x: Target) => BETWEEN.test(x.does) || MILD.test(x.does), () => true].map((is) => others.filter(is)).find((xs) => xs.length) ?? [];
    for (const x of turnOf(first, at, 1)) put({ shape: "who", question: `Who ${doesNow(x.does)}?`, options: faces(inOf(p)), about: { m: x.id }, points: pointsFor(inOf(p).length, manyOf(p, x.id)) });
  }
  if (t && out.length < last) put(yesNo(`Does somebody ${t.kind === "contest" ? t.does.replace(/ the /, " a ") : t.does}?`, { m: t.id }));
  // Else how many, of the two anybody'd ask it of: who gets votes, and who leaves (beside who it is, too). Else one more of what's won.
  const many = p.targets.filter((x) => x.kind === "out" || /^get votes\b/.test(x.does)).flatMap((x) => howMany(p, x) ?? []);
  for (const x of turnOf(many, at, many.length)) if (out.length < last) out.push(x);
  turnOf(won, at * 2, won.length).forEach((x, i) => out.length < last && put(askedAs(p, x, at + i + 1, had())));
  if (settled) {
    // A second that may or may not happen, where there's room: they read driest, so it's the last thing it's filled with, and never a third.
    const [second] = turnOf(big.length > 1 ? big : may.filter((x) => x !== t), at + 1, 1);
    if (t && second && second !== t) put(yesNo(`Does somebody ${second.kind === "contest" ? second.does.replace(/ the /, " a ") : second.does}?`, { m: second.id }));
    return out;
  }
  if (book) turnOf(BOOK, at, 1).forEach((q) => put(yesNo(q, null)));
  // And always one to nudge somebody about: more of them where the results have too little to go on.
  turnOf(PEOPLE, at, PEOPLE.length).filter((q) => !SAME.some((is) => is.test(q) && out.some((x) => is.test(x.question)))).slice(0, 1).forEach((q) => put(yesNo(q, null)));
  turnOf(ANY, at * 4, ANY.length).forEach((q) => put(yesNo(q, null)));
  return out;
}

/**
 * Which of an episode's five somebody's asked before there's a game, the first thing the show ever asks them: one with a side to take in one tap. The few it's hanging over; then something between its people that it's known to do; which team; then anything between its
 * people. What's dry (how many get votes, who wins what) only where there's nothing else. Null: a wall of faces, or something as small as whether it rains, is no way to be asked in.
 */
export function openerOf(five: readonly Asked[]): Asked | null {
  const can = five.filter((q) => !q.small && (q.options?.length ?? 2) <= 6);
  const rank = (q: Asked) => (q.shape === "few" ? 0 : q.shape === "any" ? (BETWEEN.test(q.question) || PEOPLE.includes(q.question) ? (q.about ? 1 : 3) : q.about ? 7 : 5) : q.shape === "team" ? 2 : q.shape === "sort" ? 4 : 6);
  return [...can].sort((x, y) => rank(x) - rank(y))[0] ?? null;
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
  if (!q.options) return { right: [who.length ? "yes" : "no"], who };
  const has = (o: Option) => {
    if (o.n) return holds(o, who.length);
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
