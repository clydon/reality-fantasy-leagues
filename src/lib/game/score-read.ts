// Score it, typed (docs/design-round/watch-show-intent.md section 5; its round: .session-loop/inputs/score-it/score-it-typed-spec.md):
// what someone typed in the watch along, read on the phone into what it would save. No AI and nothing sent: the season's own cast and
// groups, the rulebook's own words for each moment, and a small bank of everyday words people use for them ("won", "went home",
// "found"), the same for every show (memory universal-not-curated). A read is sure only when one moment takes every word typed beyond
// the names; a tie is a choice of two or three; words no moment takes are a note, which never scores; names alone, or no names, are
// chat. Nothing here completes a name or a moment that wasn't typed in part, and nothing leans on a result (spoilers).

import { fromName, plainName, quotedName } from "./cast-name.js";
import type { Entry, EntryShapes } from "./formats/rulebook-entry";

/** What the reader needs of Score it's read (server/score-it.ts ScoreIt) and of the stages (score-stages.ts). */
export interface ReadSource {
  shapes: EntryShapes;
  labels: Record<string, string>;
  cast: { name: string; goesBy?: string | null; photo: string | null; group: string | null }[];
  groups: { name: string; color: string | null }[];
  /** The stages on tonight, in the night's order: their outcomes rank first and name a moment the way the stages row does. */
  stages: { id: string; name: string; outcome: Entry | null }[];
  /** The stage that's next (nothing seen in it yet), ranked first of all. */
  next?: string | null;
  /** Which vote of the night a vote-out would be (1 unless one's been seen). */
  vote?: number;
}

/** One save, as Score it's add takes it (less the time, which is when you started typing). */
export interface ReadBody {
  entry: string;
  moment?: string;
  out?: boolean;
  /** Which way out, where a vote has several ("Banished as a Traitor"). */
  way?: string;
  people?: string[];
  group?: string;
  vote?: number;
  /** Which time tonight a one-answer moment happened (Another immunity: the 2nd), and one of yours it replaces (a fix). */
  nth?: number;
  replaces?: string;
}

export interface ReadChoice {
  /** In the show's words, short: "Won Reward", "Voted out", "Got an idol or advantage". */
  label: string;
  entry: string;
  /** One save, or one a person for a moment each person has on their own (found an idol). */
  bodies: ReadBody[];
  /** How its save is made for whoever's named, so a face picked after (Who?) makes it: bodiesFor. */
  how: { moment?: string; way?: string; as: "vote" | "none" | "group" | "each" | "all" };
}

export type Read =
  /** One moment, every word taken: the yellow Score it. */
  | { kind: "sure"; people: string[]; group: string | null; choice: ReadChoice; words: string }
  /** Two or three moments as likely: equal choices, no yellow. */
  | { kind: "pick"; people: string[]; group: string | null; choices: ReadChoice[]; words: string }
  /** A moment the games don't track ("jelly cried"): Note it, never points. */
  | { kind: "note"; people: string[]; group: string | null; words: string }
  /** A moment read, but nobody named for one that needs someone: the moments the words can mean (one to three, "idol": got one,
   *  played one, learned of one), each asking who with the cast's faces once picked (BACKLOG 569; the user, 2026-12-19). */
  | { kind: "who"; choices: ReadChoice[]; words: string };

// ---------- words ----------

/** Everyday words for what happens, each to one stem the rulebook's own labels share (theirs go through the same map). */
const BANK: Record<string, string> = {};
const stem = (s: string, words: string[]) => words.forEach((w) => (BANK[w] = s));
stem("win", ["won", "wins", "win", "winning", "winner", "winners"]);
stem("find", ["found", "finds", "find", "got", "gets", "get", "grabbed", "grabs", "dug", "digs"]);
stem("play", ["played", "plays", "play", "playing", "used", "uses", "use", "using"]);
stem("out", ["out", "home", "booted", "boot", "boots", "eliminated", "eliminates", "elim", "gone", "voted", "sent"]);
stem("quit", ["quit", "quits", "quitting", "quitted"]);
stem("evac", ["evac", "evacuated", "medevac", "medevaced", "medically", "medical"]);
stem("sit", ["sat", "sits", "sit", "sitting"]);
stem("choose", ["chosen", "chose", "choose", "chooses", "picked", "picks", "brought", "brings", "joined", "joins"]);
stem("learn", ["learned", "learns", "learnt", "learn"]);
stem("idol", ["idol", "idols"]);
stem("advantage", ["advantage", "advantages", "adv"]);
stem("reward", ["reward", "rewards", "rew"]);
stem("immunity", ["immunity", "imm", "immune", "necklace"]);
stem("journey", ["journey", "journeys"]);
stem("exile", ["exile", "exiled"]);
stem("tribe", ["tribe", "tribes", "tribal"]);
stem("fire", ["fire", "firemaking"]);
stem("second", ["second", "2nd"]);
stem("third", ["third", "3rd"]);

/** Words that carry nothing of what happened. */
const STOP = new Set(
  "a an and the at to of in on for with from about by into onto his her their its it this that these those he she they them him is was were be been being just so then has have had did do does went go goes going there here what who wow omg lol lmao haha yes no ok okay oh my me i we us our you your one or someone somebody".split(" ")
);

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const tokens = (s: string) => norm(s).split(" ").filter(Boolean);
const stemOf = (w: string) => BANK[w] ?? w;
/** A label's stems: every word but the stop words ("Won the Reward challenge": win, reward, challenge). */
const stemsOf = (label: string) => new Set(tokens(label).filter((w) => !STOP.has(w)).map(stemOf));

/** Edit distance, capped (a near spelling is one letter off, two for a long name). */
function near(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      low = Math.min(low, cur[j]);
    }
    if (low > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

/** Whether a typed word names a name part: the whole of it, its start (3 letters or more), or one letter off (two for 7+). */
function names(word: string, part: string): boolean {
  if (word.length < 3 || part.length < 3) return word === part;
  if (word === part || part.startsWith(word)) return true;
  return word.length >= 4 && near(word, part, part.length >= 7 ? 2 : 1);
}

/** A person's name parts: first, last, a nickname in quotes ('Kristina "Kris" Chen'), and what the show calls them ("Boston Rob"). */
function partsOf(name: string, goesBy?: string | null): string[] {
  return [...new Set([...tokens(plainName(name)), ...tokens(quotedName(name) ?? ""), ...tokens(goesBy ?? "")])].filter((p) => p.length >= 2);
}

// ---------- the moments ----------

/** The kinds a typed line can save whole: one save of who and what. A tally, an amount, places past first, a vote's count or a
 *  face-off still go through their own sheets (the stage chips). */
const TYPED = new Set(["lands", "tally", "tallyWho", "one", "any", "group", "order"]);
const NO_ONE = new Set(["lands", "tally"]);
/** And by a tap on somebody's face, where what's left to say is who: one more of something they keep doing, which of two it was, who they saved. */
const TAPPED = new Set([...TYPED, "count", "faceOff", "save"]);

interface Candidate {
  entry: Entry;
  moment: string | null;
  label: string;
  stems: Set<string>;
  /** Night order: the next stage first, then the stages, then anything any time. */
  rank: number;
  /** The question its stage asks tonight (with tribes, Immunity is the tribe's win; merged, each person's). */
  outcome: boolean;
  vote?: boolean;
  /** Which of a vote's ways out it is, where it has several. */
  way?: string;
}

/** "Won the Reward challenge" as a stage would say it, "Won Reward"; anything else in the rulebook's words. */
function shortLabel(label: string, stage: { name: string } | null): string {
  if (stage && /^(tribe\s+)?won\b/i.test(label)) return `Won ${stage.name}`;
  return label;
}

function candidates(src: ReadSource, kinds = TYPED): Candidate[] {
  const out: Candidate[] = [];
  const stageOf = new Map<string, { name: string; i: number }>();
  const outcomes = new Set(src.stages.map((s) => s.outcome?.key).filter(Boolean));
  src.stages.forEach((s, i) => {
    const seg = src.shapes.segments.find((g) => g.id === s.id);
    for (const e of seg?.entries ?? []) stageOf.set(e.key, { name: s.name, i });
  });
  const onTonight = new Set(src.stages.map((s) => s.id));
  const segs = src.shapes.segments.filter((g) => onTonight.has(g.id));
  const add = (e: Entry, i: number) => {
    const st = stageOf.get(e.key) ?? null;
    const rank = st ? (src.stages[st.i].id === src.next ? 0 : 1 + st.i) : 50 + i;
    if (e.wayOut?.length && !TYPED.has(e.type)) {
      // A vote that sends someone home (Survivor's Tribal Council): its way out is the save.
      // By the show's own word ("Banished"), and always by the everyday ones too. One that says more than where they went (as a Traitor, as a Faithful) is a
      // choice of its own where the show has several, since which it was is part of what happened.
      const home = e.out?.word ?? src.labels.votedOut ?? "Voted out";
      const ways = e.wayOut.length > 1 ? e.wayOut.filter((w) => src.labels[w]) : [];
      const everyday = [...stemsOf("Voted out"), ...stemsOf(home)];
      if (ways.length > 1) for (const w of ways) out.push({ entry: e, moment: null, way: w, label: src.labels[w], stems: new Set([...stemsOf(src.labels[w]), ...everyday]), rank, outcome: true, vote: true });
      else out.push({ entry: e, moment: null, label: home, stems: new Set(everyday), rank, outcome: true, vote: true });
      return;
    }
    if (!kinds.has(e.type)) return;
    // Places past first ask for a whole order: only the win is typed.
    const moments = e.type === "order" ? e.moments.slice(0, 1) : e.moments;
    for (const m of moments) {
      const label = src.labels[m] ?? e.label;
      out.push({ entry: e, moment: m, label: shortLabel(label, st), stems: stemsOf(label), rank, outcome: outcomes.has(e.key) });
    }
  };
  segs.forEach((g, gi) => g.entries.forEach((e) => add(e, gi)));
  src.shapes.anyTime.forEach((e, i) => add(e, 20 + i));
  return out;
}

// ---------- reading ----------

/** Split a line into the moments it says: on punctuation, and on "then" / "but". */
const clauses = (text: string) =>
  text
    .split(/[,;.!?\n]+|\b(?:then|but)\b/i)
    .map((s) => s.trim())
    .filter(Boolean);

/** Each of a typed line's moments with who it names, and the words left over for what happened. */
function whoIn(text: string, src: Pick<ReadSource, "cast" | "groups">): { words: string; named: string[]; group: string | null; rest: string[] }[] {
  const people = src.cast.map((c) => ({ name: c.name, parts: partsOf(c.name, c.goesBy), called: norm(c.goesBy || fromName(c.name)) }));
  const groups = src.groups.map((g) => ({ name: g.name, parts: tokens(g.name) }));
  return clauses(text).map((words) => {
    // "Got voted out", "gets booted": a passive going home, not a find.
    const ws = tokens(words).filter((w, i, all) => !(BANK[w] === "find" && /^(get|gets|got)$/.test(w) && BANK[all[i + 1]] === "out"));
    const named: string[] = [];
    let group: string | null = null;
    const rest: string[] = [];
    for (const w of ws) {
      // A group by its name first (a tribe's name is never a person's), then the people a word names: one, or nobody if it names
      // several (two Erics: the word reads as nobody rather than a guess, and isn't a moment's word either).
      const g = groups.find((x) => x.parts.some((p) => names(w, p)));
      if (g && !BANK[w]) {
        group ??= g.name;
        continue;
      }
      // A whole name part beats a start of one ("kristin" is Kristin, not Kristina).
      // What someone's called is theirs, though another has the word in their name: "Chris" beside a Chris who's only ever CT.
      const called = people.filter((p) => p.called === w);
      const exact = called.length === 1 ? called : people.filter((p) => p.parts.includes(w));
      const hits = exact.length ? exact : people.filter((p) => p.parts.some((part) => names(w, part)));
      if (hits.length && !BANK[w] && !STOP.has(w)) {
        if (hits.length === 1 && !named.includes(hits[0].name)) named.push(hits[0].name);
        continue;
      }
      if (!STOP.has(w)) rest.push(stemOf(w));
    }
    return { words, named, group, rest };
  });
}

/** Who a line that says nobody did anything names ("Sharonda", "Sharonda and Devin", "Toka"): what they did is still to ask. Null for a line that says
 *  what happened, or names nobody. */
export function namesAlone(text: string, src: Pick<ReadSource, "cast" | "groups">): { people: string[]; group: string | null } | null {
  const all = whoIn(text, src);
  if (all.some((x) => x.rest.length)) return null;
  const people = [...new Set(all.flatMap((x) => x.named))];
  const group = all.find((x) => x.group)?.group ?? null;
  return people.length || group ? { people, group } : null;
}

/** Read what was typed into what it would save: a read a moment said, in the order typed. */
export function readTyped(text: string, src: ReadSource): Read[] {
  const all = candidates(src);
  const reads: Read[] = [];
  for (const { words, named, group, rest } of whoIn(text, src)) {
    const said = new Set(rest);
    // Names alone, or nothing but chat words without anyone: chat.
    if (!said.size) continue;
    const who = named.length > 0 || group != null;
    const scored = all
      .map((c) => {
        const took = [...said].filter((s) => c.stems.has(s)).length;
        return { c, took, fit: took / new Set([...said, ...c.stems]).size };
      })
      .filter((x) => x.took > 0)
      // A group named: its own moments (a tribe's win); people named: never a group's alone.
      .map((x) => ({ ...x, fit: x.fit + (group && x.c.entry.type === "group" ? 0.2 : 0) + (x.c.outcome ? 0.25 : 0) }))
      .sort((a, b) => b.took - a.took || b.fit - a.fit || a.c.rank - b.c.rank);
    const whole = scored.filter((x) => x.took === said.size);
    if (!whole.length) {
      if (who) reads.push({ kind: "note", people: named, group, words });
      continue;
    }
    const best = whole[0];
    const close = whole.filter((x) => x.fit >= best.fit * 0.8).slice(0, 3);
    const choice = (c: Candidate): ReadChoice => {
      const how = howOf(c);
      return { label: c.label, entry: c.entry.key, bodies: bodiesFor(c.entry.key, how, named, group, src.vote ?? 1), how };
    };
    // One label said twice (the tribe's win and each person's both "Won Immunity"): the one that fits who was named.
    const once = (xs: typeof whole) => xs.filter((x, i) => xs.findIndex((y) => y.c.label === x.c.label) === i);
    // A moment for someone, with nobody named: never guess who. The moments the words can mean (a wider net than a pick's: "idol"
    // alone is got, played or learned of one), the next stage's first; picking one asks who (the card's faces).
    if (!who && !NO_ONE.has(best.c.entry.type)) {
      const may = once(whole.filter((x) => x.fit >= best.fit * 0.7 && !NO_ONE.has(x.c.entry.type) && !x.c.vote === !best.c.vote)).slice(0, 3);
      reads.push({ kind: "who", choices: may.map((x) => choice(x.c)), words });
      continue;
    }
    const distinct = once(close).sort((a, b) => a.c.rank - b.c.rank);
    if (distinct.length === 1) reads.push({ kind: "sure", people: named, group, choice: choice(best.c), words });
    else reads.push({ kind: "pick", people: named, group, choices: distinct.map((x) => choice(x.c)), words });
  }
  return reads;
}

/** One of the night's moments for somebody (or a group) already named, as it would be saved. */
export interface MomentChoice extends ReadChoice {
  of: Entry;
  /** The stage it's in, by its place tonight; null for what can happen any time. */
  stage: number | null;
  /** It's what its stage asks (who won it, who went home). */
  outcome: boolean;
}
/** Every moment there is to score by a tap, for whoever's named (score-likely.ts puts them in order): one of each, and of a stage's two halves (the tribe's win, each person's) the one it asks tonight. */
export function momentsOf(src: ReadSource, people: string[], group: string | null): MomentChoice[] {
  const place = new Map<string, number>();
  src.stages.forEach((s, i) => src.shapes.segments.find((g) => g.id === s.id)?.entries.forEach((e) => place.set(e.key, i)));
  const halves = new Map(src.stages.flatMap((s) => (s.outcome ? [s.id, `${s.id}Group`].filter((k) => k !== s.outcome!.key).map((k) => [k, s.outcome!.key] as const) : [])));
  const seen = new Set<string>();
  return candidates(src, TAPPED)
    .filter((c) => !halves.has(c.entry.key))
    .filter((c) => !seen.has(c.label) && !!seen.add(c.label))
    .map((c) => {
      const how = howOf(c);
      return { label: c.label, entry: c.entry.key, how, of: c.entry, stage: place.get(c.entry.key) ?? null, outcome: c.outcome, bodies: bodiesFor(c.entry.key, how, how.as === "group" && group ? [] : people, group, src.vote ?? 1) };
    });
}

/** How a moment's save is made: a vote's, nobody's, a group's, one each (a moment each person has on their own), or everyone's in one. */
function howOf(c: Candidate): ReadChoice["how"] {
  const e = c.entry;
  const moment = c.moment ?? undefined;
  if (c.vote) return { ...(c.way ? { way: c.way } : {}), as: "vote" };
  if (NO_ONE.has(e.type)) return { moment, as: "none" };
  if (e.type === "group") return { moment, as: "group" };
  if (e.type === "any" || e.type === "one" || e.type === "count" || e.type === "faceOff" || e.type === "save") return { moment, as: "each" };
  return { moment, as: "all" };
}

/** The save (or saves) a moment makes for who was named: on the read, or once a face is picked for a Who? (BACKLOG 569). */
export function bodiesFor(entry: string, how: ReadChoice["how"], people: string[], group: string | null, vote: number): ReadBody[] {
  const { moment } = how;
  if (how.as === "vote") return people.map((p, i) => ({ entry, out: true, ...(how.way ? { way: how.way } : {}), people: [p], vote: vote + i }));
  if (how.as === "none") return [{ entry, moment }];
  if (how.as === "group") return [group && !people.length ? { entry, moment, group } : { entry, moment, people }];
  if (how.as === "each") return people.map((p) => ({ entry, moment, people: [p] }));
  return [{ entry, moment, people }];
}
