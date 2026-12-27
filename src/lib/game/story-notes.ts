import { hateful } from "../../../rooms/src/filter";
import { didWhat, isSmallPrint, stemsOf } from "./does-what";
import { fold } from "./formats/cast-listed.js";
import { firstNamed, namesIn, sentencesOf, type Named } from "./recap-text";
import { askable, type About } from "./story-rules";

// What the writer of an episode's yes or no's is told, and what's made of what it says (docs/PLAN-story-games.md, "A writer that can't know"; the user, 2026-12-26: "we need to make sure the
// question and predictions come from the context of the previous episode with no knowledge of the upcoming episode").
//
//   notesOf       a season's own record as far as one episode (server/story-notes.ts reads it, and can't be handed more), with every name in it changed and nothing left that says which show or
//                 season it is. The real ones are kept here, never sent
//   notesQuestion the words sent: the notes, and how to answer
//   kept          what came home, less whatever the notes don't bear out: code's to say, never the writer's
//
// The names come off because a finished season is in every AI's memory. "Kit has won twice and nobody's voted for them" is something to wonder about; the same of a name it knows is an ending.
// Pure; tests/story-notes.test.js.

/** A season as far as an episode, as our own record has it. */
export interface Past {
  /** A scripted show: nobody plays, and who's gone is written out. */
  story: boolean;
  /** Somebody goes home every episode. */
  goes: boolean;
  /** Somebody can leave at all, by its rules. */
  leaves: boolean;
  people: (Named & { called: string; gone: boolean })[];
  /** Its tribes, teams, houses. */
  groups: string[];
  /** The parts of an episode, by the show's own names for them. One nobody's seen yet (`seen` false) has its name changed like any other, and isn't told of: it's what's still to come. */
  parts: { name: string; by: string | null; every: boolean; seen: boolean }[];
  /** Each episode so far, the first first: its write-up, and what its results say happened to whom (a moment's label, in the past). */
  nights: { n: number; words: string | null; did: { id: string; label: string; does: string | null; who: string[] }[] }[];
}
interface Line {
  /** As it's sent. */
  text: string;
  /** As it was: the line a question grew from, for whoever's asked it. Null for one we worked out (how many somebody's won). */
  was: string | null;
  /** The episode it's from. */
  n: number | null;
  who: string[];
}
export interface Notes {
  lines: Line[];
  /** Everybody still in it and everybody who's gone, by the names they were given. */
  still: string[];
  gone: string[];
  how: string[];
  /** What can happen to somebody, a short list: by code, its words, and our own results' name for it where they have it. */
  happens: { code: string; words: string; id: string | null }[];
  /** Everything our results have had to say of anybody here, in the notes' words: what a question can be settled by. */
  told: { id: string; words: string }[];
  /** The names given, each with what goes back in its place, and whose it is. It fills as names are met. */
  back: { to: string; real: string; name?: string }[];
  /** What nearly every episode so far has had. */
  always: string[];
  story: boolean;
}

/** Whether something's come up nearly every episode so far: asking whether anybody does it is no question. */
export const nearlyAlways = (p: Pick<Past, "nights">, id: string): boolean => p.nights.length > 1 && p.nights.filter((x) => x.did.some((d) => d.id === id)).length >= 0.75 * p.nights.length;

/** Names anybody could have, for whoever they're given to, with nothing to say he or she. */
const PEOPLE = "Alex Sam Robin Casey Jordan Morgan Riley Quinn Avery Rowan Sage Kit Blake Drew Jules Lane Reese Remy Skyler Toby Kerry Lee Nicky Pat Terry Jess Charlie Frankie Ashley Dana Dale Ellis Emery Finley Hayden Harley Jamie Jody Kelly Kim Leslie Lou Marley Mel Micah Oakley Parker Peyton Phoenix Rory Shannon Shay Sidney Spencer Stevie Tatum Taylor Teagan Tracy Val Wren".split(" ");
/** Names of nowhere and nothing, for a place, a thing or somebody who isn't one of the people. */
const THINGS = "Vesper Quillon Ostrand Farrow Belmere Corvane Dunmere Haldon Istra Kelmar Lorrin Mirefell Norwick Pellan Rothby Sarnel Thessen Umbral Varnish Wexmoor Yarrel Zephrin Aldane Brackwell Cindral Drostan Elverne Fenwick Gorsel Hythe Ingmere Jorvin".split(" ");
const TEAMS = ["Team Oak", "Team Elm", "Team Ash", "Team Fir", "Team Yew", "Team Bay", "Team Larch", "Team Rowanberry"];

/** What anybody watching a show of its kind could wonder, whatever else is in the notes: said the way a write-up would. */
const ANY_HAPPENS = ["get into an argument", "get hurt"];
const STORY_HAPPENS = [...ANY_HAPPENS, "make peace with somebody", "get caught out in a lie", "kiss somebody", "find out a secret", "tell somebody the truth", "get into danger", "leave home", "make a new friend", "save somebody", "disappear"];
const GAME_HAPPENS = [...ANY_HAPPENS, "quit"];

/** Words a sentence can open on that are nobody's name. Any other word with a capital is taken for one: a word too many changed does no harm, and a name left in does. */
const OPENS = new Set(
  "a an the after although and another as at back because before both but by despite during each early even everybody everyone finally first for from he her his however if in instead it its just last later meanwhile most nearly neither nobody none nothing now of on once one only other others she since so some somebody someone soon still that the their then there these they this those though three to together two under until up what when where which while who with within without yet you your i no not after four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen several many half next all any every more much few there everything something viewers strangers players guests bakers judges couples teams people friends voting votes do does did is are was were will has have had can"
    .split(" ")
);
/** Before somebody's name, and nobody's by itself. */
const TITLES = new Set("captain chef dr doctor mr mrs ms miss coach judge professor aunt uncle king queen sir lady lord prince princess mom dad mum".split(" "));
/** Words a part of an episode is named with that any show could use: said small, it's what it is. One with any other word in it (a place, a joke of the show's own) loses its name. */
const PLAIN = new Set("the a of and in for at challenge challenges contest competition reward immunity daily weekly nightly main mini maxi mission vote voting secret public nomination nominations elimination eliminations ceremony round breakfast dinner charter technical signature showstopper judges judge total team dance night out meeting task tasks test final battle duel story opening closing performance performances audition auditions interview group date dates game games quiz race leg detour penalty safety power veto house".split(" ").concat("dance-off", "judges'"));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(s)}(?![\\p{L}\\p{N}])`, "gu");
const shuffled = <T,>(xs: T[], rand: () => number) => xs.map((x) => ({ x, k: rand() })).sort((a, b) => a.k - b.k).map((o) => o.x);
/** A moment's label after whoever it happened to. */
const lower = (s: string) => (/^\p{Lu}\p{Lu}/u.test(s) ? s : s.replace(/^\p{Lu}/u, (c) => c.toLowerCase()));
const and = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** What a part of an episode is, once it's lost its name. */
const PART: Record<string, string> = { headToHead: "duel", vote: "vote", pick: "choosing", judges: "judging", result: "contest", nobody: "part" };

/** Everything that changes names, for one set of notes: the same name always becomes the same other one. */
function changer(p: Past, rand: () => number) {
  const theirs = new Set(p.people.flatMap((c) => fold(`${c.name} ${c.called}`).split(" ")));
  const free = (xs: string[]) => shuffled(xs.filter((x) => !fold(x).split(" ").some((w) => theirs.has(w) && w !== "team")), rand);
  const [names, things, teams] = [free(PEOPLE), free(THINGS), free(TEAMS)];
  const back: Notes["back"] = [];
  const person = new Map(p.people.map((c, i) => [c.name, names[i] ?? `Player ${String.fromCharCode(65 + (i % 26))}${i}`]));
  for (const c of p.people) back.push({ to: person.get(c.name)!, real: c.called.replace(/^The /, "the "), name: c.name });
  // ("Blue Team" is Blue as often as not.)
  const bare = (g: string) => g.replace(/^the /i, "").replace(/ (?:team|tribe|side|squad|crew|house)$/i, "");
  const group = new Map(p.groups.map((g, i) => [bare(g), teams[i] ?? `Team ${i + 1}`]));
  // ("The Villains" are more than one, Hunahpu's a name, and Blue is "the Blue team" to whoever writes about it.)
  const said = p.nights.map((x) => x.words ?? "").join(" ");
  const kind = (g: string) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(g)} (team|tribe|side|squad|crew|house|camp)\\b`, "u").exec(said)?.[1] ?? (p.groups.some((x) => x !== g && bare(x) === g) ? "team" : null);
  for (const [g, to] of group) back.push({ to, real: kind(g) ? `the ${g} ${kind(g)}` : /[^s]s$/.test(g) ? `the ${g.replace(/^the /i, "")}` : g });
  const dotted = new Set(p.people.flatMap((c) => [c.name, c.called]).filter((n) => n.endsWith(".")));
  const known = namesIn(p.nights.flatMap((x) => (x.words ? [x.words] : [])));
  // A part by what it is ("the vote"), numbered where there are two of a kind.
  const parts = new Map<string, string>();
  const kinds = new Map<string, number>();
  const plain = (name: string) => name.toLowerCase().split(/\s+/).every((w) => PLAIN.has(w.replace(/’/g, "'")));
  for (const x of [...p.parts].sort((a, b) => Number(b.every) - Number(a.every))) {
    const own = x.name.replace(/^the /i, "");
    if (plain(own)) {
      parts.set(own, own.toLowerCase());
      if (own !== own.toLowerCase()) back.push({ to: `the ${own.toLowerCase()}`, real: `the ${own}` });
      continue;
    }
    const kind = PART[x.by ?? "nobody"] ?? "part";
    const n = (kinds.get(kind) ?? 0) + 1;
    kinds.set(kind, n);
    const to = n === 1 ? (kind === "contest" || kind === "part" ? `main ${kind}` : kind) : `${["", "", "second", "third", "fourth", "fifth"][n] ?? "other"} ${kind}`;
    parts.set(own, to);
    // (A vote's a vote to anybody, and reads better so than by the room it's held in.)
    if (kind !== "vote" && kind !== "choosing") back.push({ to: `the ${to}`, real: kind === "judging" ? own : `the ${own}` });
  }
  const other = new Map<string, string>();
  const thing = (said: string) => {
    const at = said.replace(/['’]s$/, "");
    if (!other.has(at)) {
      const to = things[other.size] ?? `Thing${other.size}`;
      other.set(at, to);
      back.push({ to, real: at });
    }
    return other.get(at)! + said.slice(at.length);
  };
  const given = () => new Set(back.flatMap((b) => b.to.split(" ")));

  /** A line with nothing in it that says whose it is; null where a name in it could be two people's. */
  const change = (line: string): string | null => {
    let t = line.replace(/\s+/g, " ").trim();
    // When, how far on and how much: no name, and as good as one.
    t = t.replace(/[$£€]\s?\d(?:[\d.,]*\d)?(?:\s?(?:million|thousand|k|m))?/gi, "the money").replace(/\b(?:season|series|episode|day|night|week)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, "then");
    t = t.replace(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)(?= \d)\s+\d+(?:st|nd|rd|th)?\b/g, "then").replace(/\b(?:19|20)\d\d\b/g, "then").replace(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:years|seasons|series)\b/gi, "years").replace(/\b\d+(?:\s*[–-]\s*\d+)+\b/g, "close").replace(/(?:\s*\b(?:in|on|by|of|during)\s+then\b)+/gi, "");
    // The parts first: they're the longest, and may have somebody's name in them.
    for (const [name, to] of [...parts].sort((a, b) => b[0].length - a[0].length)) t = t.replace(new RegExp(`(\\b[Tt]he )?(?<![\\p{L}\\p{N}])${esc(name)}(?![\\p{L}\\p{N}])`, plain(name) ? "giu" : "gu"), (_, the?: string) => (plain(name) ? `${the ?? ""}${to}` : `the ${to}`));
    for (const [g, to] of [...group].sort((a, b) => b[0].length - a[0].length)) t = t.replace(new RegExp(`(?:\\b[Tt]he )?(?<![\\p{L}\\p{N}])${esc(g)}(?: (?:[Tt]eam|[Tt]ribe|[Ss]ide|[Ss]quad|[Cc]rew))?(?![\\p{L}\\p{N}])`, "gu"), to);
    let out = "";
    for (let hit; (hit = firstNamed(t, p.people, known)); ) {
      if (hit === "unsure") return null;
      out += t.slice(0, hit.at) + person.get(hit.name)!;
      t = t.slice(hit.at + hit.said.length);
      // ("Derrick K." has a full stop of his own.)
      if (t[0] === "." && dotted.has(`${hit.said}.`)) t = t.slice(1);
    }
    t = out + t;
    // Whatever still has a capital is a name of something: a place, a prize, the host. Two together are one.
    const safe = given();
    const low = (w: string) => w.toLowerCase().replace(/['’].*$/, "");
    t = t.replace(/(?<![\p{L}\p{N}'’])\p{Lu}[\p{L}\p{N}'’.-]*(?: \p{Lu}[\p{L}\p{N}'’-]*)*/gu, (run, at: number, all: string) => {
      const opens = at === 0 || /[.!?:]["”’]?\s+["“‘(]?$/.test(all.slice(0, at)) || /^["“‘(]+$/.test(all.slice(0, at));
      const ws = run.split(" ");
      let i = 0;
      const said: string[] = [];
      while (i < ws.length) {
        if (safe.has(ws[i].replace(/['’.].*$/, "")) || (i === 0 && opens && OPENS.has(low(ws[i]))) || /^I(?:['’]|$)/.test(ws[i]) || TITLES.has(low(ws[i]).replace(/\.$/, ""))) said.push(ws[i++]);
        else {
          let j = i;
          while (j < ws.length && !safe.has(ws[j].replace(/['’.].*$/, "")) && !TITLES.has(low(ws[j]).replace(/\.$/, ""))) j++;
          const name = ws.slice(i, j).join(" ");
          said.push(thing(name.replace(/[.-]+$/, "")) + (/[.]$/.test(name) && j === ws.length ? "." : ""));
          i = j;
        }
      }
      return said.join(" ");
    });
    // ("A Hollywood handshake" is an Elverne one.)
    const vowel = new Set(back.filter((b) => /^[AEIOU]/.test(b.to)).map((b) => b.to.split(" ")[0]));
    return t.replace(/\b([Aa])n? (?=(\p{Lu}[\p{L}]*))/gu, (as: string, a: string, next: string) => (safe.has(next) || given().has(next) ? `${a}${vowel.has(next) ? "n" : ""} ` : as));
  };
  return { change, back };
}

/** How many episodes back it's told of a line at a time: further than that, only what somebody's done again and again. */
const BACK = 3;
/** More people than this did it, and it says nothing of any of them. */
const FEW = 5;
const CODES = "BCDFGHJKLMNPQRSTVWZ";

/** A season so far as somebody who mustn't know what it is can be told it. `rand` is seeded, so the same record always makes the same notes. */
export function notesOf(p: Past, rand: () => number): Notes & { change: (line: string) => string | null } {
  const { change, back } = changer(p, rand);
  const nights = [...p.nights].sort((a, b) => b.n - a.n);
  const lines: Line[] = [];
  const still = p.people.filter((c) => !c.gone);
  const by = (names: string[]) => p.people.filter((c) => names.includes(c.name));
  const add = (text: string | null, was: string | null, who: string[], n: number | null) => text && lines.push({ text, was, who, n });
  const when = ["Last time", "The time before", "Before that"];
  nights.slice(0, BACK).forEach((x, i) => {
    for (const s of sentencesOf(x.words ?? "")) add(change(s), s, [], x.n);
    // Every line says when it was: told after its own sentences are changed, so the word isn't taken for a name.
    for (let j = lines.length - 1; j >= 0 && !WHEN.test(lines[j].text); j--) lines[j].text = `${when[i]}: ${lines[j].text}`;
    if (p.story || i > 1) return;
    for (const d of x.did) {
      const who = by(d.who);
      if (!who.length || who.length > FEW || (d.does && isSmallPrint(d.does))) continue;
      const names = shuffled(who.map((c) => c.called), rand);
      const said = `${and(names)}: ${lower(d.label)}`;
      const as = change(said);
      if (as) add(`${when[i]}: ${as}`, didWhat(and(names), names.length > 1, d.label), who.map((c) => c.name), x.n);
    }
  });
  // What somebody's done more than once, of those still in it.
  if (!p.story) {
    const times = new Map<string, number>();
    for (const x of p.nights) for (const d of x.did) if (d.who.length <= FEW && d.does && !isSmallPrint(d.does)) for (const w of d.who) times.set(`${d.label}|${w}`, (times.get(`${d.label}|${w}`) ?? 0) + 1);
    const most = [...times].filter(([k, n]) => n > 1 && still.some((c) => c.name === k.slice(k.indexOf("|") + 1))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
    for (const [k, n] of most) {
      const [label, name] = [k.slice(0, k.indexOf("|")), k.slice(k.indexOf("|") + 1)];
      add(change(`${p.people.find((c) => c.name === name)!.called}: ${lower(label)}, ${n} times so far`), null, [name], null);
    }
  }
  const seen = new Map<string, { label: string; does: string; nights: number }>();
  for (const x of nights) for (const d of x.did) if (d.does && d.id !== "out") seen.set(d.id, { label: d.label, does: d.does, nights: (seen.get(d.id)?.nights ?? 0) + 1 });
  // What could happen: leaving, what's happened here already, and what anybody would wonder of a show like it. Nothing its rules have that hasn't come up: that'd say what's still to come.
  const codes = shuffled([...CODES].flatMap((a) => [...CODES].map((b) => a + b)).filter((c) => c !== "XX"), rand);
  const happens: Notes["happens"] = [];
  const offer = (words: string | null, id: string | null) => words && !happens.some((h) => h.words === words) && happens.push({ code: codes[happens.length], words, id });
  if (p.leaves) offer(p.story ? "be written out" : "go home", "out");
  for (const [id, m] of [...seen].filter(([, x]) => !isSmallPrint(x.does)).slice(0, 12)) offer(change(`Then ${m.does}`)?.replace(/^Then /, "") ?? null, id);
  // (A team's win isn't anybody's own: it's read, not looked up.)
  if (p.groups.length) for (const x of p.parts) if (x.seen && x.by === "result") offer(`${change(`Then win the ${x.name.replace(/^the /i, "")}`)?.replace(/^Then /, "") ?? ""}`.trim() || null, null);
  for (const h of p.story ? STORY_HAPPENS : GAME_HAPPENS) offer(h, null);
  const call = (c: Past["people"][number]) => change(c.called);
  const list = (xs: Past["people"]) => xs.map(call).filter((x): x is string => !!x).sort();
  const parts = p.story ? [] : p.parts.filter((x) => x.seen).map((x) => `The ${change(x.name)?.replace(/^the /i, "")}: ${x.every ? "every episode" : "some episodes"}`);
  return {
    lines, still: list(still), gone: list(p.people.filter((c) => c.gone)),
    how: [...new Set(parts), ...(p.goes ? ["Somebody goes home every episode"] : p.story ? ["It's a story with actors: nobody plays for anything"] : [])],
    happens, story: p.story,
    told: [...(p.leaves ? [{ id: "out", words: "go home" }] : []), ...[...seen].flatMap(([id, m]) => ((w) => (w ? [{ id, words: w }] : []))(change(`Then ${m.does}`)?.replace(/^Then /, "") ?? null))],
    always: [...(p.goes || nearlyAlways(p, "out") ? ["out"] : []), ...[...seen].filter(([id]) => nearlyAlways(p, id)).map(([id]) => id)],
    back, change,
  };
}
const WHEN = /^(?:Last time|The time before|Before that): /;

// ---------- what comes home ----------

/** One that stands up: as it's asked, with everybody's own names back in it. */
export interface Kept {
  question: string;
  /** Whose picture it wears: their name in the cast. */
  who: string | null;
  about: About | null;
  /** The line of our own record it grew from, as it's written there, and the episode that's from. */
  line: string | null;
  from: number | null;
}
/** Why one was left out, for whoever's trying the writer. */
export type Dropped = { question: string; why: "unreadable" | "not one we'd ask" | "no such line" | "a name that isn't in the notes" | "somebody who's gone" | "a happening that isn't in the notes" | "too small for a write-up" | "certain" | "about the whole season" | "asked already" };

/** What nobody writes down: something said, eaten, worn, thought. A recap leaves it out whether it happened or not. */
const SMALL = /\b(?:says?|mentions?|thinks?|wants?|looks?|smiles?|laughs?|eats?|drinks?|wears?|drops?|slams?|plans?|hopes?|considers?|decides?|talks?|notices?|hears?|watch(?:es)?|sleeps?|waits?|worr(?:y|ies)|wonders?|discuss(?:es)?|tr(?:y|ies)|starts?|keeps?|continues?|apologi[sz]es?|sorry)\b/i;
/** Further on than the next episode: not this one's to answer. */
const LATER = /\b(?:season|finale?|finals|winner|eventually|ever|by the end|next week|in the end|whole (?:thing|game|show)|make it to)\b/i;
/** How a thing's said again without its being another thing. */
const AGAIN = new Set(stemsOf("again another next time win game contest episode"));

/** The names in a line that were given to somebody or something. */
function givenIn(text: string, notes: Pick<Notes, "back">) {
  return notes.back.filter((b) => word(b.to).test(text));
}
/** The same line with the real names back where the others stood. All at once, so one that's put back is never taken for another that was given. */
export function named(text: string, notes: Pick<Notes, "back">): string {
  const to = new Map(notes.back.map((b) => [b.to, b.real]));
  if (!to.size) return text;
  const any = new RegExp(`(?:\\b([Aa])n? )?(?<![\\p{L}\\p{N}])(${[...to.keys()].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  // ("An Elverne handshake" is a Hollywood one. And an address has no apostrophe to say whose score it is.)
  const real = (_: string, a: string | undefined, x: string) => ((r) => `${a ? `${a}${/^[aeiou]/i.test(r) ? "n" : ""} ` : ""}${r}`)(to.get(x) ?? x);
  return text.replace(any, real).replace(/\bjudges (?=scores?\b|total\b|favou?rites?\b)/gi, "judges’ ").replace(/^Does (the \p{Lu}[\p{L}-]*[^s]s)\b(?!['’])/u, "Do $1");
}

/**
 * What the writer sent ("4 KB Does Kit win the main contest", a line's number, what happens by its code or XX, the question), less what the notes don't bear out. One stays only where
 *   - it grew from a line that's there, and that line's about it
 *   - everybody and everything it names is in the notes, and nobody it names has gone
 *   - what happens in it is in the notes, or on the short list
 *   - it's one yes or no about the next episode, that a write-up would settle, and nobody could be sure of
 *   - nothing else here asks the same, nor did the last few episodes' (`had`, in the notes' own names).
 * About different people and different things first; `most` of them.
 */
export function kept(raw: string[], notes: Notes, o: { had?: string[]; most?: number } = {}): { kept: Kept[]; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const text = [...notes.lines.map((l) => l.text), ...notes.still, ...notes.how].join("\n");
  const there = new Set([...stemsOf(text), ...stemsOf(notes.happens.map((h) => h.words).join(" "))]);
  const before = (o.had ?? []).map((q) => new Set(stemsOf(q)));
  const people = new Set(notes.back.filter((b) => /^\p{Lu}/u.test(b.to)).flatMap((b) => stemsOf(b.to)));
  // (The same of two different people is two questions.)
  const near = (a: Set<string>, b: Set<string>) => {
    const whose = (x: Set<string>) => [...x].filter((w) => people.has(w)).sort().join();
    const both = [...a].filter((x) => b.has(x)).length;
    return whose(a) === whose(b) && both >= 0.75 * Math.min(a.size, b.size) && both >= 0.6 * Math.max(a.size, b.size);
  };
  const good: (Kept & { stems: Set<string>; key: string })[] = [];
  for (const r of raw) {
    const m = /^\W*L?(\d{1,2})\W+([A-Z]{2})\W+(do(?:es)? .+)$/i.exec(r.replace(/_/g, " ").trim());
    const no = (why: Dropped["why"]) => void dropped.push({ question: m?.[3] ?? r, why });
    if (!m) {
      no("unreadable");
      continue;
    }
    const q = askable(m[3]);
    if (!q || hateful(q)) {
      no("not one we'd ask");
      continue;
    }
    const names = givenIn(q, notes).filter((b) => /^\p{Lu}/u.test(b.to));
    // The line it says it grew from; or, where it's counted wrong, the one that's really about it. With none, it came from nowhere.
    const words = stemsOf(q);
    const fits = (l: Line | undefined) => !!l && (names.length ? names.some((b) => word(b.to).test(l.text)) : words.some((x) => stemsOf(l.text).includes(x)));
    const line = [notes.lines[Number(m[1]) - 1], ...[...notes.lines].sort((a, b) => words.filter((x) => stemsOf(b.text).includes(x)).length - words.filter((x) => stemsOf(a.text).includes(x)).length)].find(fits);
    if (!line) no("no such line");
    // (Every capital past the first word is a name, and has to be one that was given.)
    else if ([...q.slice(q.indexOf(" ")).matchAll(/(?<![\p{L}\p{N}'’])\p{Lu}[\p{L}\p{N}-]*/gu)].some((w) => !names.some((b) => b.to.split(" ").includes(w[0]) && word(b.to).test(text)))) no("a name that isn't in the notes");
    else if (names.some((b) => notes.gone.includes(b.to))) no("somebody who's gone");
    else if (!names.length && /^do(?:es)? (?:the |all |any )?(?:teams|players|contestants|competitors|couples|bakers|tribes|castaways|cast)\b/i.test(q)) no("certain");
    else if (LATER.test(q)) no("about the whole season");
    else if (SMALL.test(q)) no("too small for a write-up");
    else {
      const theirs = new Set(names.flatMap((b) => stemsOf(b.to)));
      const stems = stemsOf(q).filter((x) => !theirs.has(x));
      if (!stems.length || stems.some((x) => !there.has(x) && !AGAIN.has(x))) no("a happening that isn't in the notes");
      else {
        const about = aboutOf(q, stems, names, notes);
        if (about && !about.who && notes.always.includes(about.m)) no("certain");
        else {
          const all = new Set(stemsOf(q));
          const key = about ? `${about.m}|${about.who ?? ""}` : "";
          if (good.some((g) => (key && g.key === key) || near(g.stems, all)) || before.some((b) => near(b, all))) no("asked already");
          else good.push({ question: named(q, notes), who: names.find((b) => b.name)?.name ?? null, about, line: line.was, from: line.was ? line.n : null, stems: all, key });
        }
      }
    }
  }
  const most = o.most ?? 5;
  const out: typeof good = [];
  const count = (f: (g: (typeof good)[number]) => unknown, g: (typeof good)[number]) => (f(g) ? out.filter((x) => f(x) === f(g)).length : 0);
  for (const at of [1, 2]) for (const g of good) if (out.length < most && !out.includes(g) && count((x) => x.who, g) < at && count((x) => x.about?.m, g) < at) out.push(g);
  return { kept: out.map(({ question, who, about, line, from }) => ({ question, who, about, line, from })), dropped };
}
/** What our own results would say of it: only where its words are the moment's own and nothing more, about one person or nobody in particular. */
function aboutOf(q: string, stems: string[], names: Notes["back"], notes: Notes): About | null {
  const people = names.filter((b) => b.name);
  const teams = names.filter((b) => !b.name && /^\p{Lu}/u.test(b.to));
  if (people.length > 1 || /\b(?:two|three|more than|twice|both)\b/i.test(q)) return null;
  const who = people[0] ? { who: people[0].name! } : {};
  // ("Does Team Oak vote Kit out" is whether Kit goes, whoever's vote it is.)
  if (notes.told.some((t) => t.id === "out") && (/\b(?:go(?:es)?|sent) home\b|\bwritten out\b|\bvoted? out\b|\bvoted? \S+(?: \S+)? out\b|\bget eliminated\b/i.test(q)) && stems.every((x) => GOES.has(x)) && (people.length || !teams.length)) return { m: "out", ...who };
  // ("Does Kit get no votes", "Does Kit avoid the vote": the same words, the other way up.)
  const turned = (x: string) => /\b(?:no|not|never|without|avoid\w*|surviv\w*|escape\w*|safe)\b/i.test(x);
  // Nothing in it the moment doesn't say, and most of what it does; and only one moment that's so.
  const told = notes.told.filter((t) => {
    if (t.id === "out") return false;
    const words = stemsOf(teams.reduce((w, b) => w.replace(word(b.to), " "), t.words));
    const said = words.filter((x) => stems.includes(x));
    // (A place or a prize it names has to be the moment's own: "get nominated for the Arena".)
    return teams.every((b) => word(b.to).test(t.words)) && turned(q) === turned(t.words) && stems.every((x) => words.includes(x) || AGAIN.has(x)) && said.length >= 0.6 * words.length && said.some((x) => !AGAIN.has(x) && !LOOSE.has(x));
  });
  return told.length === 1 ? { m: told[0].id, ...who } : null;
}
const GOES = new Set(stemsOf("go sent send home written write vote voted eliminated eliminate tonight"));
/** Words that say which moment it is only with another beside them. */
const LOOSE = new Set(stemsOf("challenge vote highest lowest score"));
