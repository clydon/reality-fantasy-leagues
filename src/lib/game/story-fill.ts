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
  const late = past.nights.slice(-2);
  const did = late.flatMap((x) => x.did);
  // Whoever's been in the thick of it, a little shuffled.
  const heat = new Map(all.map((c) => [c.name, late.reduce((n, x) => n + (x.words?.includes(c.called) ? 2 : 0) + x.did.filter((d) => d.who.length <= FEW && d.who.includes(c.name)).length, 0) + rand() * 3]));
  const people = [...all].sort((a, b) => heat.get(b.name)! - heat.get(a.name)!);
  const next = () => people.shift() ?? null;
  const out: Dealt[] = [];
  const put = (words: string, about: About | null, who: { name: string; called: string } | null = null) => {
    const q = askable(words);
    const same = (x: Dealt) => x.question === q || (!!about && about.m !== "out" && x.about?.m === about.m);
    if (q && out.length < most && !out.some(same)) out.push({ question: q, who: who?.name ?? null, small: false, about: about && who ? { ...about, who: who.name } : about });
  };
  const goes = past.goes || nearlyAlways(past, "out");
  const theirs = deal([...new Map(did.filter((d) => d.id !== "out" && d.does && !isSmallPrint(d.does) && d.who.length <= FEW).map((d) => [d.id, d])).values()]);
  const theirsNow = (n: number) => {
    for (const d of theirs.splice(0, n)) {
      const c = next();
      if (c) put(`Does ${called(c)} ${d.does}`, { m: d.id }, c);
    }
  };
  const ever = new Map(past.nights.flatMap((x) => x.did).filter((d) => d.id !== "out" && d.does && !isSmallPrint(d.does) && !/^win the /i.test(d.does) && !nearlyAlways(past, d.id)).map((d) => [d.id, d.does!]));
  const anybody: [string, About | null][] = deal([...[...ever].map(([id, does]): [string, About | null] => [`Does somebody ${does}`, { m: id }]), ...parts.map((x): [string, About | null] => [`Does ${x}`, null])]);
  const anybodyNow = (n: number) => {
    for (const [q, about] of anybody.splice(0, n)) put(q, about);
  };
  const first = goes ? next() : null;
  if (first) put(`Does ${called(first)} go home`, { m: "out" }, first);
  theirsNow(2);
  anybodyNow(2);
  if (past.leaves && !goes) put("Does somebody go home", { m: "out" });
  theirsNow(1);
  anybodyNow(1);
  const second = goes && out.length < most ? next() : null;
  if (second) put(`Does ${called(second)} go home`, { m: "out" }, second);
  for (const q of deal(ANY)) {
    const c = q.includes("{}") && out.length < most ? next() : null;
    if (!q.includes("{}") || c) put(c ? q.replace("{}", called(c)) : q, null, c);
  }
  return out;
}
