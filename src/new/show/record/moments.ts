// The Episodes tab's one reading of an episode (docs/PLAN-episodes-tab.md; the design: docs/design-round/episodes-round2.md): the results
// as they're stored (a person each) into moments as a person says them (a tribe's win once, two winners of one thing as two), under the
// show's own parts in the order its rulebook runs them; and what each was worth in your game, from the lines the game itself scored.
// Pure (tests/episode-moments.test.js).
import { calledOf } from "@/lib/game/cast-name.js";
import { FINISHED_IT, type Finish } from "@/lib/game/finished";
import { rankedBy, type Ranked } from "@/lib/game/night-board";
import { pairedWith } from "@/lib/game/pairs";
import { partName, wonWords } from "@/lib/game/part-words";
import { stagesOf } from "@/lib/game/score-stages";
import { isReturn } from "@/lib/game/stints.js";
import { TOLD_LATER_KEY } from "@/lib/game/told-later";
import { plainStat } from "@/lib/stats/plain";
import { shortFlags } from "@/lib/stats/words";
import type { Entry } from "@/lib/game/formats/rulebook-entry";
import type { RecordFact, RecordNight, ResultsRecord } from "@/lib/server/episode-record";
import type { ScoreIt } from "@/lib/server/score-it";

/** Who, as one thing to tap: a person, or a whole tribe. */
export interface Unit {
  name: string;
  group: boolean;
  people: string[];
}
export interface Moment {
  key: string;
  ep: number;
  /** The event's id, "out:<method>" for a way out, "group:<name>" for a new tribe. */
  type: string;
  kind: "event" | "elimination" | "group";
  label: string;
  units: Unit[];
  part: string;
  /** Never a line of its own at the top: four or more did it, or it's how the vote fell, or it's worth nothing and happens most weeks. */
  minor: boolean;
  /** A way out: how they finished, by the show's rules and as that night told it; null for someone who went home. */
  finish?: Finish | null;
  /** What a part puts everybody in order by, each one's number: said as theirs on their own card, and all of them together on the night's board. */
  board?: { kind: "score" | "order"; of: Record<string, number> };
  /** The stored results it's made of. */
  facts: RecordFact[];
}
export interface Part {
  id: string;
  name: string;
  moments: Moment[];
  /** The part's own result has nobody in it: a gap to fill. */
  gap: { type: string; label: string } | null;
}
/** What the season calls someone ("Kilby"): lib/game/cast-name.js. */
export type Call = (name: string) => string;

// ---------- words ----------

const SITES: Record<string, string> = {
  "ew.com": "Entertainment Weekly", "tvline.com": "TVLine", "paramountplus.com": "Paramount+", "paramountpressexpress.com": "CBS Press", "insidesurvivor.com": "Inside Survivor",
  "vulture.com": "Vulture", "tvinsider.com": "TV Insider", "parade.com": "Parade", "reddit.com": "Reddit", "truedorktimes.com": "True Dork Times", "survivortribes.com": "Survivor Tribes",
  "survivorcastaways.com": "Survivor Castaways", "survivingtribal.com": "Surviving Tribal", "dknetwork.draftkings.com": "DraftKings", "realityblurred.com": "Reality Blurred", "aol.com": "AOL",
  "northjersey.com": "NorthJersey", "soapcentral.com": "Soap Central", "survivor.fandom.com": "Survivor Wiki", "thetraitors.fandom.com": "Traitors Wiki", "en.wikipedia.org": "Wikipedia", "mortystv.com": "Morty's TV",
  "youtube.com": "YouTube", "tvmaze.com": "TVmaze", "peacocktv.com": "Peacock", "bravotv.com": "Bravo", "eonline.com": "E! News", "people.com": "People", "goldderby.com": "Gold Derby",
};
const KNOWN = Object.values(SITES);
/** Pages by their site's name ("TVLine"), each site once, the ones people know first. */
export function sitesOf(urls: string[]): { name: string; url: string }[] {
  const out = new Map<string, { name: string; url: string }>();
  for (const url of urls) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, "");
      const name = SITES[host] ?? host;
      if (!out.has(name)) out.set(name, { name, url });
    } catch {
      /* not an address: nothing to open */
    }
  }
  const rank = (n: string) => (KNOWN.includes(n) ? KNOWN.indexOf(n) : KNOWN.length);
  return [...out.values()].sort((a, b) => rank(a.name) - rank(b.name));
}
/** "Jelly", "Jelly and Devin", "Abbey, Jay and Wyatt", "Devin, Jelly and 3 more" (never "and 1 more": the name fits as well). */
export const listed = (xs: string[], max = 2) => (xs.length < 2 ? xs.join("") : xs.length <= max + 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : `${xs.slice(0, max).join(", ")} and ${xs.length - max} more`);
/** "Carter", "Toka and Dina", "Devin, Jelly and 3 more". */
export const whoOf = (units: Unit[], call: Call, max = 2) => listed(units.map((u) => (u.group ? u.name : call(u.name))), max);
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
export const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
/** An id as words ("tribeImmunity" → "Tribe immunity"), where the rulebook has none for it. */
const readable = (id: string) => id.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).replace(/ (\w)/g, (_, c: string) => ` ${c.toLowerCase()}`);
/** A part by the show's own name for it: "Reward", "Immunity", "Tribal Council", "Daily Challenge" (lib/game/part-words.ts). */
export { partName };

// ---------- an event ----------

export interface EventInfo {
  /** Its name as the show says it: a part's own result is "Won Immunity". */
  label: string;
  /** The rulebook's whole name for it. */
  full: string;
  part: { id: string; name: string } | null;
  entry: Entry | null;
  /** The part's own result (who won it). */
  outcome: boolean;
}
export function eventOf(sc: ScoreIt, type: string): EventInfo {
  const found = [...sc.shapes.segments.flatMap((seg) => seg.entries.map((entry) => ({ entry, seg: seg as { id: string } | null }))), ...sc.shapes.anyTime.map((entry) => ({ entry, seg: null }))];
  for (const { entry, seg } of found) {
    const moment = entry.moments.find((m) => (sc.events[m] ?? m) === type);
    if (!moment) continue;
    const stage = seg ? stagesOf(sc).find((s) => s.id === seg.id) : null;
    const full = sc.labels[moment] ?? entry.label;
    // Winning the part itself, by the show's rules ("Won the Mission", first in the Pit Stop), or in words of its own ("Won a Mission individually"),
    // never something else won in it ("Won a special power").
    const rule = stage ? sc.parts?.[stage.id] : null;
    const says = !!stage && /^(\w+\s+)?won\b/i.test(full);
    const won = !!rule?.won.includes(type) || (says && ((!rule && entry === stage!.outcome) || full.toLowerCase().includes(partName(stage!.segName).replace(/^the /i, "").toLowerCase())));
    return { label: won && says ? wonWords(stage!.segName, sc.words?.person) : plainStat(voteWords({ label: full }, rule?.vote === "up")), full, part: stage ? { id: stage.id, name: partName(stage.segName) } : null, entry, outcome: won };
  }
  const label = sc.labels[type] ?? readable(type);
  return { label: plainStat(label), full: label, part: null, entry: null, outcome: false };
}

// ---------- the episode ----------

/** The people of a moment as units: each tribe that has it once (three in four of its members, less whoever sat out: someone who quit or
 *  changed tribes that night isn't in its win), then everyone else by name. */
export function unitsOf(people: string[], sc: Pick<ScoreIt, "groups" | "cast">, satOut: Set<string> = new Set()): Unit[] {
  const left = new Set(people);
  const out: Unit[] = [];
  for (const g of sc.groups) {
    const all = sc.cast.filter((c) => c.group === g.name).map((c) => c.name);
    const has = all.filter((n) => left.has(n));
    const could = all.filter((n) => left.has(n) || !satOut.has(n)).length;
    if (has.length > 1 && has.length >= could * 0.75) {
      out.push({ name: g.name, group: true, people: has });
      has.forEach((n) => left.delete(n));
    }
  }
  return [...out, ...people.filter((n) => left.has(n)).map((n) => ({ name: n, group: false, people: [n] }))];
}

/** Entries one person answers: on the night the season ends, two people in one are two of it (a finale's two immunities); any other night they won it
 *  together. Which came first isn't in the results, so it's never said. */
const ONE_PERSON = new Set(["one", "faceOff", "order", "save"]);
/** Someone who won the season. */
export const ended = (m: Pick<Moment, "kind" | "finish">) => m.kind === "elimination" && m.finish === "won";
/** They reached the end without winning it: not someone sent home. */
export const finalist = (m: Pick<Moment, "kind" | "finish">) => m.kind === "elimination" && m.finish === "final";
/** Someone sent home, or cut on a night of the final that went on to another. */
export const leaving = (m: Pick<Moment, "kind" | "finish">) => m.kind === "elimination" && !m.finish;
/** What a way out is by the show's rules (score-it.ts); by its words only on a phone that kept an episode from before it was told. */
const wayIn = (sc: ScoreIt, method: string | null): { word: string; finish: Finish | null } => {
  const said = method ?? "";
  const word = Object.values(sc.labels).find((l) => l.toLowerCase() === said.toLowerCase()) ?? (said || "Out");
  return sc.ways?.[said.toLowerCase()] ?? { word, finish: sc.ways ? null : /sole survivor|winner|^won/i.test(word) ? "won" : /final tribal|jury|runner|finalist/i.test(word) ? "final" : null };
};
/** Somebody back in the game that night (docs/PLAN-returns.md): news of the size of somebody leaving. */
export const cameBack = (m: Pick<Moment, "kind" | "type">) => m.kind === "event" && isReturn(m.type);
export const isVote = (sc: ScoreIt, m: Moment) => m.kind === "event" && eventOf(sc, m.type).entry?.type === "votes";
export const isOutcome = (sc: ScoreIt, m: Moment) => m.kind === "event" && eventOf(sc, m.type).outcome;

// ---------- a night's scores, or its order ----------

/** A part that ends in a score or an order, on one night: everybody known in it, the best first; ties share a place. */
export interface Board {
  part: string;
  name: string;
  kind: "score" | "order";
  rows: Ranked[];
}
/** The night's boards, in the show's own order: one a part, wherever its rules put people in order (part-rules.ts) and three or more of them are
 *  known. */
export function boardsOf(facts: RecordFact[], ep: number, sc: ScoreIt): Board[] {
  const here = facts.filter((f) => f.ep === ep && f.kind === "event");
  return sc.shapes.segments.flatMap((s): Board[] => {
    const rule = sc.parts?.[s.id]?.board;
    if (!rule) return [];
    const rows = rankedBy(rule, here);
    return rows ? [{ part: s.id, name: partName(s.name), kind: rule.kind, rows }] : [];
  });
}
const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;

/** Whether somebody won a part on three of the season's last four nights. One that's on one night in three (a week over three episodes), or that's
 *  stopped, isn't missing anybody. */
function usuallyWon(facts: RecordFact[], ep: number, won: string[]): boolean {
  const nights = [...new Set(facts.filter((f) => f.ep < ep).map((f) => f.ep))].sort((a, b) => b - a).slice(0, 4);
  return nights.filter((n) => facts.some((f) => f.ep === n && won.includes(f.type))).length > 2;
}

/** An episode's record: everyone who left, whoever changed tribes, the show's parts in its own order, then what happened along the way. `early`: only
 *  who left is in so far. */
export function partsOf(facts: RecordFact[], ep: number, sc: ScoreIt, night?: RecordNight | null, turn?: string | null, early = false): Part[] {
  const here = facts.filter((f) => f.ep === ep);
  const satOut = new Set(here.filter((f) => /satout/i.test(f.type)).map((f) => f.name));
  const stages = stagesOf(sc);
  const parts = new Map<string, Part>(stages.map((s) => [s.id, { id: s.id, name: partName(s.segName), moments: [], gap: null }]));
  const left: Part = { id: "left", name: "Who left", moments: [], gap: null };
  const moved: Part = { id: "moved", name: turn ?? "Moved", moments: [], gap: null };
  const along: Part = { id: "along", name: stages.length ? "Along the way" : "What happened", moments: [], gap: null };
  const add = (p: Part, m: Omit<Moment, "part">) => p.moments.push({ ...m, part: p.id });

  const exits = here.filter((x) => x.kind === "elimination").map((f) => ({ f, way: wayIn(sc, f.method) }));
  // A final that goes on to another night without them (nobody's won, and somebody's still in it): whoever it cut is out that night.
  const goesOn = !early && !exits.some((x) => x.way.finish === "won") && sc.cast.some((c) => !exits.some((x) => x.f.name === c.name));
  for (const { f, way } of exits) {
    const finish = way.finish === "final" && goesOn ? null : way.finish;
    add(left, { key: `${ep}:out:${f.name}`, ep, type: `out:${f.method ?? ""}`, kind: "elimination", label: way.word, finish, units: [{ name: f.name, group: false, people: [f.name] }], minor: false, facts: [f] });
  }
  // Whoever changed tribes: a moment a new tribe, its people in it.
  const joined = new Map<string, RecordFact[]>();
  for (const f of here) if (f.kind === "group" && f.method) joined.set(f.method, [...(joined.get(f.method) ?? []), f]);
  // (A pair is named for the two of them: "Ann and Bo joined Ann & Bo" says nothing.)
  for (const [g, fs] of joined) add(moved, { key: `${ep}:group:${g}`, ep, type: `group:${g}`, kind: "group", label: fs.length === 2 && / & /.test(g) ? "Paired up" : `Joined ${g}`, units: fs.map((f) => ({ name: f.name, group: false, people: [f.name] })), minor: false, facts: fs });

  // How many episodes each kind had happened in by this one: what's worth nothing and happens most weeks isn't news (a mutiny is). By this one,
  // never by how far you've watched: everyone who has seen an episode sees the same night.
  const till = facts.filter((f) => f.ep <= ep);
  const weeks = new Map<string, Set<number>>();
  for (const f of till) if (f.kind === "event") weeks.set(f.type, (weeks.get(f.type) ?? new Set()).add(f.ep));
  const all = new Set(till.map((f) => f.ep)).size;
  const usual = (type: string) => (weeks.get(type)?.size ?? 0) > 1 && weeks.get(type)!.size * 3 >= all;
  const by = new Map<string, RecordFact[]>();
  // Out of the place people wait for good the very night they leave is only leaving: the last way back had gone, and they never waited there.
  const goes = new Set(exits.map((x) => x.f.name));
  for (const f of here) if (f.kind === "event" && f.type && !(/OutForGood$/.test(f.type) && goes.has(f.name))) by.set(f.type, [...(by.get(f.type) ?? []), f]);
  const finale = left.moments.some(ended);
  const outcomes = [...by.keys()].map((t) => eventOf(sc, t)).filter((e) => e.outcome).map((e) => e.part?.id);
  for (const [type, fs] of by) {
    const e = eventOf(sc, type);
    const into = (e.part && parts.get(e.part.id)) || along;
    // Two kinds of winning in one part (a Mission won together, and alone): each by its whole name.
    const twoKinds = e.outcome && outcomes.filter((id) => id === e.part?.id).length > 1;
    const people = [...new Set(fs.map((f) => f.name))];
    const base = { ep, type, kind: "event" as const, label: twoKinds ? e.full : e.label };
    if (finale && e.outcome && !twoKinds && !sc.groups.length && people.length > 1 && people.length < 4 && ONE_PERSON.has(e.entry?.type ?? "")) {
      people.forEach((n) => add(into, { ...base, key: `${ep}:${type}:${n}`, units: [{ name: n, group: false, people: [n] }], minor: false, facts: fs.filter((f) => f.name === n) }));
      continue;
    }
    const zero = !!night && !night.lines.some(([, t, p]) => t === type && p);
    const units = unitsOf(people, sc, satOut);
    const [seg, rule] = Object.entries(sc.parts ?? {}).find(([, p]) => p.board?.key === type) ?? [];
    if (rule) {
      add(parts.get(seg!) ?? into, { ...base, key: `${ep}:${type}`, units, minor: true, board: { kind: rule.board!.kind, of: Object.fromEntries(fs.map((f) => [f.name, f.n ?? 1])) }, facts: fs });
      continue;
    }
    add(into, { ...base, key: `${ep}:${type}`, units, minor: !e.outcome && (people.length > 3 || e.entry?.type === "votes" || (zero && usual(type))), facts: fs });
  }
  for (const s of stages) {
    const p = parts.get(s.id)!;
    // The part's own result first, then what only a few did.
    p.moments.sort((a, b) => Number(isOutcome(sc, b)) - Number(isOutcome(sc, a)) || Number(a.minor) - Number(b.minor));
    // Nobody recorded as winning it, on an episode the results are in for: only of a part somebody wins, that the show has every time, and nearly
    // always has had; never on the season's last night.
    const won = sc.shapes.segments.find((x) => x.id === s.id)?.often === "someEpisodes" ? [] : (sc.parts?.[s.id]?.won ?? []);
    if (here.length && won.length && !finale && !p.moments.some((m) => isOutcome(sc, m)) && usuallyWon(facts, ep, won)) {
      const type = (s.outcome?.moments ?? []).map((m) => sc.events[m] ?? m).find((m) => won.includes(m)) ?? won[0];
      p.gap = { type, label: partName(s.segName) };
    }
  }
  const top = (m: Moment) => Math.max(0, ...(night?.lines ?? []).filter(([n, t]) => t === m.type && m.units[0].people.includes(n)).map(([, , p]) => Math.abs(p)));
  along.moments.sort((a, b) => Number(a.minor) - Number(b.minor) || top(b) - top(a) || a.type.localeCompare(b.type));
  // Whoever won it, who else reached the end, who left; and, on a show nobody wins, whoever was there when it ended.
  const rank = (m: Moment) => (m.finish ? ["won", "final", "", "end"].indexOf(m.finish) : 2);
  left.moments.sort((a, b) => rank(a) - rank(b));
  // A part with nothing in it after the ones with something (a short phone's first view shows a winner, never a gap).
  const run = [...parts.values()];
  return [left, moved, ...run.filter((p) => p.moments.length), ...run.filter((p) => !p.moments.length), along].filter((p) => p.moments.length || p.gap);
}

/** What a win is called on its lower third: its part ("Immunity"); where the part was won two ways that night, which ("Mission individually"). */
export function wonWord(mo: Moment, part: Pick<Part, "name" | "moments">, sc: ScoreIt): string {
  if (part.moments.filter((x) => isOutcome(sc, x)).length < 2) return part.name;
  const word = partName(mo.label.replace(/^(\w+\s+)?won\s+(the\s+|an?\s+)?/i, ""));
  return word ? word[0].toUpperCase() + word.slice(1) : part.name;
}

/** The same way out on one night is one plate ("Kristin and Kilby"); each still opens as itself. */
export function together(moments: Moment[]): Moment[] {
  const by = new Map<string, Moment>();
  for (const x of moments) {
    const k = `${x.type}:${x.finish ?? ""}`;
    const had = by.get(k);
    by.set(k, had ? { ...had, key: `${had.key}+`, units: [...had.units, ...x.units], facts: [...had.facts, ...x.facts] } : x);
  }
  return [...by.values()];
}

/** How someone left, as the red word on a small face: the show's own where it's short ("Banished", "Murdered", "Quit"), else Out. */
export function wayOf(mo: Pick<Moment, "label">): string {
  if (mo.label.length <= 9 && !/^other$/i.test(mo.label)) return mo.label;
  // "Banished at the Round Table": the way itself.
  return /^(?:\w{5,8}ed|cut|quit|left)(?=\s|$)/i.exec(mo.label)?.[0] ?? "Out";
}
/** The whole of it, on their picture. */
export const wayWords = (mo: Pick<Moment, "label">) => (/^other$/i.test(mo.label) ? "Went home" : mo.label);

/** The rulebook's long line for a vote count, short enough to scan; anything else as the rulebook says it. `up`: a vote that only puts people up,
 *  so nobody "stayed" at it. */
export const voteWords = (mo: Pick<Moment, "label">, up = false) => (/^received votes/i.test(mo.label) ? (up ? "Got votes" : "Got votes and stayed") : /^zero votes/i.test(mo.label) ? "Got no votes" : mo.label);
/**
 * The rulebook's words without their alternatives ("Named a team or side", "Named a team"). An idol is one kind of advantage, so of those two it's the
 * wider word that stays: a Block a Vote was never "Played an idol" (the walk of Survivor 48, 2026-12-24).
 */
export const plainly = (label: string) =>
  voteWords({ label })
    .replace(/\ban? idol or advantage\b/gi, "an advantage")
    .replace(/ or \w+(?=$| (?:that|to|used|from|in|on|privately)\b)/g, "")
    .replace(/ privately$/, "");
/** A moment as a line on a card (`name`: whose): the rulebook's own words without their alternatives ("Played an advantage", not "an idol or advantage"), or its
 *  mark where those run long ("Cancelled votes") and the mark says the same thing: never one cut off ("Made a service"), nor a bare "Was safe". */
export function chipOf(mo: Moment, sc: Pick<ScoreIt, "marks" | "labels"> & Partial<Pick<ScoreIt, "cast">>, name?: string): string {
  // Their own score, or where they came ("4th in the Pit Stop", "7th in the Technical").
  const n = name ? mo.board?.of[name] : undefined;
  if (mo.board && n !== undefined) return mo.board.kind === "score" ? `Scored ${n}` : `${nth(n)} ${/^place (?=in|at|on)/i.test(mo.label) ? mo.label.slice(6).replace(/ (?:challenge|competition)$/i, "") : ""}`.trim();
  // Put in a pair, whose name is theirs already: who with.
  // (The night's own two of them say who; the cast's groups are the ones they went into the night with, and serve only where they're this pair.)
  const two = mo.kind === "group" && name && / & /.test(mo.type) ? [...new Set(mo.units.flatMap((u) => u.people))] : [];
  const other = two.length === 2 && two.includes(name!) ? two.find((n) => n !== name)! : null;
  const mate = other
    ? (sc.cast?.find((c) => c.name === other) ?? { name: other })
    : mo.kind === "group" && name && sc.cast?.find((c) => c.name === name)?.group === mo.type.slice("group:".length)
      ? pairedWith(sc.cast, name)
      : null;
  if (mate) return `With ${calledOf(mate)}`;
  if (mo.kind === "elimination") return ended(mo) ? "Won the season" : finalist(mo) ? "Finalist" : mo.finish === "end" ? mo.label || FINISHED_IT : "For leaving";
  const { marks = {}, labels } = sc;
  const mark = marks[mo.type];
  const plain = plainly(mo.label);
  const twin = Object.entries(marks).some(([k, v]) => v === mark && labels[k] !== labels[mo.type]);
  const says = !!mark && /\s/.test(mark) && !/\bthem$/.test(mark) && !/^was \w+$/i.test(mark) && !shortFlags(mark, labels[mo.type] ?? mo.label).length;
  return plain.length > 30 && says && !twin ? mark : plain;
}

// ---------- points ----------

/** What a moment scored for one person, plainly (before a captain or a night that counts double). A way out's are the lines it makes itself,
 *  and what the game scored for them that no result accounts for, so a person's lines always add up. */
export function pointsFor(m: Pick<Moment, "kind" | "type" | "ep">, night: RecordNight | null | undefined, name: string, facts: RecordFact[]): number {
  if (!night) return 0;
  const mine = night.lines.filter(([n]) => n === name);
  if (m.kind === "group") return 0;
  if (m.kind === "event") return sum(mine.filter(([, t, , exit]) => t === m.type && !exit).map(([, , p]) => p));
  const own = new Set(facts.filter((f) => f.ep === m.ep && f.name === name && f.kind === "event").map((f) => f.type));
  return sum(mine.filter(([, t, , exit]) => exit || !own.has(t)).map(([, , p]) => p));
}
/** A night's lines as they may be told: what gives away a secret role of someone still in as one line of its points (none where it's worth
 *  nothing here), the rest as they are, as every sheet of the game says them (episode-view.ts toldItems). */
export function toldLines(lines: RecordNight["lines"], told: (type: string, name: string) => boolean): RecordNight["lines"] {
  const held = new Map<string, number>();
  const out = lines.filter(([name, type, points]) => {
    if (told(type, name)) return true;
    held.set(name, sum([held.get(name) ?? 0, points]));
    return false;
  });
  return [...out, ...[...held].filter(([, points]) => points).map(([name, points]): RecordNight["lines"][number] => [name, TOLD_LATER_KEY, points])];
}
/** What of someone's night the game counted and can't say what for yet (toldLines). */
export const heldOf = (night: RecordNight | null | undefined, name: string) => sum((night?.lines ?? []).filter(([n, t]) => n === name && t === TOLD_LATER_KEY).map(([, , p]) => p));
/** Everything someone scored that night, plainly. */
export const nightOf = (night: RecordNight | null | undefined, name: string) => sum((night?.lines ?? []).filter(([n]) => n === name).map(([, , p]) => p));
/** What a moment is worth to each person in it (they all score the same for the same moment); null without a game. */
export function worthOf(m: Moment, night: RecordNight | null | undefined, facts: RecordFact[]): number | null {
  const name = m.units[0]?.people[0];
  return night && name && m.kind !== "group" ? pointsFor(m, night, name, facts) : null;
}
/** What a moment brought you: its points for everyone in it you had in, times what they counted for. */
export function paidOf(m: Moment, night: RecordNight | null | undefined, facts: RecordFact[]): number {
  if (!night) return 0;
  const mine = new Map(night.yours.map(([n, , cap]) => [n, night.times * (cap ? night.captainTimes : 1)]));
  return sum(m.units.flatMap((u) => u.people).filter((n) => mine.has(n)).map((n) => pointsFor(m, night, n, facts) * mine.get(n)!));
}
/** What someone's night came to in your game: what they brought you if they were in, else what they'd have scored. */
export function broughtBy(night: RecordNight, name: string): { points: number; yours: boolean; times: number } {
  const y = night.yours.find(([n]) => n === name);
  return y ? { points: y[1], yours: true, times: night.times * (y[2] ? night.captainTimes : 1) } : { points: nightOf(night, name), yours: false, times: 1 };
}

export type { RecordFact, RecordNight, ResultsRecord };
