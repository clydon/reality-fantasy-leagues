import { fold } from "./formats/cast-listed.js";
import { firstNamed, namesIn, sentencesOf, type Named } from "./recap-text";
import { shuffled as shuffle } from "./seeded";

// A season as far as one episode, told to a writer who mustn't know what it is (BACKLOG 1096; docs/PLAN-story-games.md, "What the other guesses go by", C; the user, 2026-12-26: "the writer makes a prediction
// for episode 4 without any knowledge of what actually happened in episode four"). It's how "What happens next?" was first written (its last days: story-notes.ts, December 26), for what an AI still
// writes: a season's own bingo squares, trivia on an episode with later ones out, and made-for games.
//
//   blindOf    our own record as far as that episode (server/blind.ts reads it, and can't be handed more), with every name in it changed and nothing left that says which show or season it is
//   .change    a line of ours with the names changed; null where a name in it could be two people's
//   .back      what came home, with everybody's own names in it again
//
// The names come off because a finished season is in every AI's memory: "Kit has won twice" is something to wonder about, and the same of a name it knows is an ending. The real ones are never sent.
// Pure; tests/blind.test.js. That nothing later gets into any of it is scripts/dev-test/check-guesses-past.js's, over a real database.

/** A season as far as an episode, as it's read for this. */
export interface BlindPast {
  /** A scripted show: nobody plays. */
  story: boolean;
  people: (Named & { called: string; gone: boolean })[];
  /** Its tribes, teams, houses. */
  groups: string[];
  /** The parts of an episode, by the show's own names for them. One nobody's seen yet (`seen` false) has its name changed like any other, and isn't told of: it's what's still to come. */
  parts: { name: string; by: string | null; every: boolean; seen: boolean }[];
  /** Each episode so far, the first first: its write-up, and what its results say happened to whom (a moment's label, in the past). */
  nights: { n: number; words: string | null; did: { label: string; who: string[] }[] }[];
}
export interface Blind {
  /** The last episode any of it's from; 0 for a season nobody's told anything of. */
  through: number;
  /** What happened, episode by episode, in the names given. */
  nights: { n: number; lines: string[] }[];
  /** Who's still in it and who's gone, by the names they were given, and who each is really. */
  still: string[];
  gone: string[];
  /** The parts of an episode there's no harm in telling of: what's in every one, and what's come up. */
  parts: string[];
  /** The names given, each with what goes back in its place, and whose it is. */
  names: { to: string; real: string; name?: string }[];
  change(line: string): string | null;
  /** The same of a moment's label ("Received votes at Tribal Council"), whose first word is nobody's name. */
  label(text: string): string | null;
  back(text: string): string;
}

/** Names anybody could have, for whoever they're given to, with nothing to say he or she. */
const PEOPLE = "Alex Sam Robin Casey Jordan Morgan Riley Quinn Avery Rowan Sage Kit Blake Drew Jules Lane Reese Remy Skyler Toby Kerry Lee Nicky Pat Terry Jess Charlie Frankie Ashley Dana Dale Ellis Emery Finley Hayden Harley Jamie Jody Kelly Kim Leslie Lou Marley Mel Micah Oakley Parker Peyton Phoenix Rory Shannon Shay Sidney Spencer Stevie Tatum Taylor Teagan Tracy Val Wren".split(" ");
/** Names of nowhere and nothing, for a place, a thing or somebody who isn't one of the people. */
const THINGS = "Vesper Quillon Ostrand Farrow Belmere Corvane Dunmere Haldon Istra Kelmar Lorrin Mirefell Norwick Pellan Rothby Sarnel Thessen Umbral Varnish Wexmoor Yarrel Zephrin Aldane Brackwell Cindral Drostan Elverne Fenwick Gorsel Hythe Ingmere Jorvin".split(" ");
const TEAMS = ["Team Oak", "Team Elm", "Team Ash", "Team Fir", "Team Yew", "Team Bay", "Team Larch", "Team Rowanberry"];

/** Words a sentence can open on that are nobody's name. Any other word with a capital is taken for one: a word too many changed does no harm, and a name left in does. */
const OPENS = new Set(
  "a an the after although and another as at back because before both but by despite during each early even everybody everyone finally first for from he her his however if in instead it its just last later meanwhile most nearly neither nobody none nothing now of on once one only other others she since so some somebody someone soon still that the their then there these they this those though three to together two under until up what when where which while who with within without yet you your i no not after four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen several many half next all any every more much few there everything something viewers strangers players guests bakers judges couples teams people friends voting votes"
    .split(" ")
    .concat("two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty contestants players castaways people teams pairs couples strangers celebrities".split(" "))
);
/** Before somebody's name, and nobody's by itself. */
const TITLES = new Set("captain chef dr doctor mr mrs ms miss coach judge professor aunt uncle king queen sir lady lord prince princess mom dad mum".split(" "));
/** Words a part of an episode is named with that any show could use: said small, it's what it is. One with any other word in it (a place, a joke of the show's own) loses its name. */
const PLAIN = new Set("the a of and in for at challenge challenges contest competition reward immunity daily weekly nightly main mini maxi mission vote voting secret public nomination nominations elimination eliminations ceremony round breakfast dinner charter technical signature showstopper judges judge total team dance night out meeting task tasks test final battle duel story opening closing performance performances audition auditions interview group date dates game games quiz race leg detour penalty safety power veto house".split(" ").concat("dance-off", "judges'"));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(s)}(?![\\p{L}\\p{N}])`, "gu");
/** A moment's label after whoever it happened to. */
const lower = (s: string) => (/^\p{Lu}\p{Lu}/u.test(s) ? s : s.replace(/^\p{Lu}/u, (c) => c.toLowerCase()));
const and = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** What a part of an episode is, once it's lost its name. */
const PART: Record<string, string> = { headToHead: "duel", vote: "vote", pick: "choosing", judges: "judging", result: "contest", nobody: "part" };

/** Everything that changes names, for one set of notes: the same name always becomes the same other one. */
function changer(p: BlindPast, rand: () => number) {
  const theirs = new Set(p.people.flatMap((c) => fold(`${c.name} ${c.called}`).split(" ")));
  const free = (xs: string[]) => shuffle(xs.filter((x) => !fold(x).split(" ").some((w) => theirs.has(w) && w !== "team")), rand);
  const [names, things, teams] = [free(PEOPLE), free(THINGS), free(TEAMS)];
  const back: Blind["names"] = [];
  const person = new Map(p.people.map((c, i) => [c.name, names[i] ?? `Player ${String.fromCharCode(65 + (i % 26))}${i}`]));
  for (const c of p.people) back.push({ to: person.get(c.name)!, real: c.called.replace(/^The /, "the "), name: c.name });
  const group = new Map(p.groups.map((g, i) => [g, teams[i] ?? `Team ${i + 1}`]));
  // ("The Villains" are more than one, and Hunahpu's a name.)
  for (const [g, to] of group) back.push({ to, real: /[^s]s$/.test(g) ? `the ${g.replace(/^the /i, "")}` : g });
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
    for (const [g, to] of [...group].sort((a, b) => b[0].length - a[0].length)) t = t.replace(new RegExp(`(?:\\b[Tt]he )?(?<![\\p{L}\\p{N}])${esc(g)}(?![\\p{L}\\p{N}])`, "gu"), to);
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

/** The same line with the real names back where the others stood. All at once, so one that's put back is never taken for another that was given. */
export function named(text: string, names: Blind["names"]): string {
  const to = new Map(names.map((b) => [b.to, b.real]));
  if (!to.size) return text;
  const any = new RegExp(`(?:\\b([Aa])n? )?(?<![\\p{L}\\p{N}])(${[...to.keys()].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  // ("An Elverne handshake" is a Hollywood one. And an address has no apostrophe to say whose score it is.)
  const real = (_: string, a: string | undefined, x: string) => ((r) => `${a ? `${a}${/^[aeiou]/i.test(r) ? "n" : ""} ` : ""}${r}`)(to.get(x) ?? x);
  return text.replace(any, real).replace(/\bjudges (?=scores?\b|total\b|favou?rites?\b)/gi, "judges’ ").replace(/^Does (the \p{Lu}[\p{L}-]*[^s]s)\b(?!['’])/u, "Do $1");
}


/** More people than this did it, and it says nothing of any of them. */
const FEW = 5;

/** A season so far as somebody who mustn't know what it is can be told it. `rand` is seeded, so the same record always makes the same names. */
export function blindOf(p: BlindPast, through: number, rand: () => number): Blind {
  const { change, back: names } = changer(p, rand);
  const nights = [...p.nights].sort((a, b) => a.n - b.n).map((x) => {
    const lines = sentencesOf(x.words ?? "").map(change);
    if (!p.story)
      for (const d of x.did) {
        const who = p.people.filter((c) => d.who.includes(c.name)).map((c) => c.called);
        if (who.length && who.length <= FEW) lines.push(change(`${and(who)}: ${lower(d.label)}`));
      }
    return { n: x.n, lines: [...new Set(lines.filter((l): l is string => !!l))] };
  });
  const list = (xs: BlindPast["people"]) => xs.map((c) => change(c.called)).filter((x): x is string => !!x);
  // (Told of last, so a part's own name is one of those given.)
  const parts = p.parts.filter((x) => x.seen).map((x) => `The ${change(x.name)?.replace(/^the /i, "")}: ${x.every ? "every episode" : "some episodes"}`);
  return { through, nights: nights.filter((x) => x.lines.length), still: list(p.people.filter((c) => !c.gone)), gone: list(p.people.filter((c) => c.gone)), parts: p.story ? [] : [...new Set(parts)], names, change, label: (text) => change(lower(text.trim()))?.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) ?? null, back: (text) => named(text, names) };
}
