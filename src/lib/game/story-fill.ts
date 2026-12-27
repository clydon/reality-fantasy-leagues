import { isSmallPrint } from "./does-what";
import { askable, anyFive, type About } from "./story-rules";
import { nearlyAlways, type Past } from "./story-notes";

// The questions of an episode nobody's written any for, or not enough (docs/PLAN-story-games.md, "On every show"): what's been happening on this season so far, asked of the next one, dealt the same
// for everybody. Nearly all of them are about something the results record, so they answer themselves and nobody can tell our bot wasn't asked. A story's are the list that fits any story
// (story-rules.ts anyFive). Pure; tests/story-notes.test.js.
//
// ONLY WHAT'S BEEN SEEN. Which are asked, about whom, how many and in what order go by `past` alone, which stops at the episode before (server/story-notes.ts). A moment the show's rules have and nobody's
// done yet isn't offered: a season's rules are written by whoever's looked at the whole of it, and "Does somebody beat a Mercenary?" says there'll be one.

export interface Dealt {
  question: string;
  who: string | null;
  small: boolean;
  about: About | null;
}
/** Where there isn't enough else to ask. */
const ANY: string[] = ["Does {} get into an argument?", "Does somebody cry?", "Does somebody get hurt?", "Does {} make peace with somebody?", "Does {} say sorry?", "Does {} get hurt?", "Do two people fall out?"];
/** As few as this did it, and it's something one person does rather than a whole team. */
const FEW = 5;

/**
 * Five for the episode after `past`: one or two about whether somebody goes home, a couple about what people here have been doing, and one or two of anybody. About the people the last
 * episode was about first. `cast`: who's in it, for its first episode, when nothing's been seen. `parts`: what a talk show does, each said after "Does" ("the host break character"): it has no
 * results, so the couch says.
 */
export function fillFrom(past: Past, parts: string[], cast: { name: string; called: string }[], rand: () => number, most = 5): Dealt[] {
  const called = (c: { called: string }) => c.called.replace(/^The /, "the ");
  const all = past.nights.length ? past.people.filter((p) => !p.gone) : cast;
  if (past.story) return anyFive(all.slice(0, 8).map((c) => c.called), rand).map((x) => ({ ...x, who: all.find((c) => c.called === x.who)?.name ?? null, about: null }));
  const deal = <T,>(xs: T[]) => xs.map((x) => ({ x, k: rand() })).sort((a, b) => a.k - b.k).map((o) => o.x);
  // As near even as what's been happening makes them, a little shuffled: a question nearly everybody says no to is no game.
  const evenest = <T,>(xs: T[], chance: (x: T) => number) => xs.map((x) => ({ x, k: Math.abs(chance(x) - 0.5) + rand() * 0.15 })).sort((a, b) => a.k - b.k).map((o) => o.x);
  const goes = past.goes || nearlyAlways(past, "out");
  const late = past.nights.slice(-2);
  // Whoever's been in the thick of it, a little shuffled.
  const heat = new Map(all.map((c) => [c.name, late.reduce((n, x) => n + (x.words?.includes(c.called) ? 2 : 0) + x.did.filter((d) => d.who.length <= FEW && d.who.includes(c.name)).length, 0) + rand() * 3]));
  const people = [...all].sort((a, b) => heat.get(b.name)! - heat.get(a.name)!);
  const next = () => people.shift() ?? null;
  const out: Dealt[] = [];
  const put = (words: string, about: About | null, who: { name: string; called: string } | null = null, or: { name: string } | null = null) => {
    const q = askable(words);
    const same = (x: Dealt) => x.question === q || (!!about && about.m !== "out" && x.about?.m === about.m);
    if (!q || out.length >= most || out.some(same)) return false;
    out.push({ question: q, who: who?.name ?? null, small: false, about: about && who ? { ...about, who: or ? [who.name, or.name] : who.name } : about });
    return true;
  };
  // What people here do, that's one person's doing: how often anybody has, and how often each has.
  const ever = [...new Map(past.nights.flatMap((x) => x.did).filter((d) => d.id !== "out" && d.does && !isSmallPrint(d.does)).map((d) => [d.id, d.does!]))];
  const rate = (id: string, name?: string) => past.nights.filter((x) => x.did.some((d) => d.id === id && (name ? d.who.length <= FEW && d.who.includes(name) : true))).length / past.nights.length;
  const theirs = evenest(ever.flatMap(([id, does]) => all.filter((c) => rate(id, c.name) > 0).map((c) => ({ id, does, c }))), (x) => rate(x.id, x.c.name));
  const asked = new Set<string>();
  const take = (c: { name: string }) => {
    asked.add(c.name);
    people.splice(people.findIndex((x) => x.name === c.name), 1);
  };
  const theirsNow = (n: number) => {
    while (n > 0 && theirs.length) {
      const { id, does, c } = theirs.shift()!;
      if (asked.has(c.name)) continue;
      // Either of two, where one alone hasn't done it most times: nearer even, and two people to watch.
      const or = rate(id, c.name) < 0.45 ? (theirs.find((x) => x.id === id && !asked.has(x.c.name))?.c ?? null) : null;
      if (!put(`Does ${called(c)}${or ? ` or ${called(or)}` : ""} ${does}`, { m: id }, c, or)) continue;
      take(c);
      if (or) take(or);
      n--;
    }
  };
  const anybody: [string, About | null][] = [
    ...evenest(ever.filter(([id, does]) => !/^win the /i.test(does) && !nearlyAlways(past, id)), ([id]) => rate(id)).map(([id, does]): [string, About | null] => [`Does somebody ${does}`, { m: id }]),
    ...deal(parts).map((x): [string, About | null] => [`Does ${x}`, null]),
  ];
  const anybodyNow = (n: number) => {
    while (n > 0 && anybody.length) if (put(...anybody.shift()!)) n--;
  };
  const leaves = () => {
    const [one, two] = [next(), next()];
    if (one && put(`Does ${called(one)}${two ? ` or ${called(two)}` : ""} go home`, { m: "out" }, one, two)) [one, two].forEach((c) => c && asked.add(c.name));
  };
  if (goes) leaves();
  theirsNow(2);
  anybodyNow(2);
  if (past.leaves && !goes) put("Does somebody go home", { m: "out" });
  theirsNow(1);
  anybodyNow(1);
  if (goes && out.length < most) leaves();
  for (const q of deal(ANY)) {
    const c = q.includes("{}") && out.length < most ? next() : null;
    if (!q.includes("{}") || c) put(c ? q.replace("{}", called(c)) : q, null, c);
  }
  return out;
}
