// A season as one file (docs/PLAN-show-library.md, docs/IMPORT-A-SHOW.md): everything the app would have after Getting it ready ran its course,
// made on our side by Claude sessions and imported whole (server/library/import.ts). The show and its season as TVmaze has them, its art and
// photos by address, and the answers themselves, in the shapes our bot's are in: how it's played, what scores, who's in it, and what happened
// in each episode that's aired, by each reader who looked it up. So the import reads them with the same code, and the same checks, as an
// answer from our bot or a person. No real season's file is ever in this repo (it's public, and results are spoilers); tests make one up.
//
// Pure: the shape, what's wrong with one before anything's asked of the database, and its hash. tests/season-file.test.js.

import type { TvEpisode, TvSeason, TvShow } from "./listing";
import { seasonTail } from "./season-name.js";

export const FILE_VERSION = 1;
/** The readers of an episode: two who looked it up each on their own, and a third asked only where they disagreed. */
export const READERS = ["a", "b", "c"] as const;
export type Reader = (typeof READERS)[number];

export interface FileEpisode {
  n: number;
  /** What happened, as the write-ups say it: one line of 45 letters, and two or three sentences. */
  recap: { headline: string | null; summary: string } | null;
  /** Each reader's answer, in the shape the episode's own question asks for (db/episode-research.js). None: not known, and said in `unknown`. */
  readers: { by: Reader; answer: Record<string, unknown>; /** Read by program: the sources it was put together from (sources/survivor-season.js), where it isn't one reader's own look. */ from?: string[] }[];
}

/**
 * What the show sprang on everybody partway through a season (a way back in, an early merge, a second exit in a night), kept out of the rules as
 * they're told from Episode 1 (docs/SHOW-GAPS.md row 26): somebody who hasn't seen `from` is told nothing of it, nor that there's anything to tell.
 */
export interface LaterRules {
  /** The episode that tells it: the first one it's true in. */
  from: number;
  /** What changed, in a line, as somebody who's just seen it would be told ("Everybody voted out has been waiting on the Edge, and one of them is back"). */
  says: string;
  /** The parts of the rulebook that are different from then on, and only those. In a list (twists, segments, waysOut, customMoments, season.phases) an item
   *  with an id the rules have takes its place, and any other is new; prices (`points`) are added to the rules' own; anything else is put in place whole. */
  blocks: Record<string, unknown>;
}

export interface SeasonFile {
  v: number;
  /** The day it was made: what aired after it isn't in it. */
  made: string;
  show: {
    tv: TvShow;
    tmdb: number | null;
    art: { poster: string | null; backdrop: string | null; logo: string | null };
    subreddit?: string | null;
  };
  /** `called`: what its own network calls it, where that isn't TVmaze's number: "5" for the sixth, or a name, "New Blood" (season-name.js). */
  season: {
    tv: TvSeason;
    episodes: TvEpisode[];
    art: string | null;
    called?: string | null;
    /** TMDB's number for it, where that isn't the listing's: Australian Survivor's third is its first there. 0: it has none. */
    tmdb?: number | null;
    /** The listing's episodes after the last of the game, left out: the reunion. The season's count holds without them, whatever the listing says later. */
    leftOut?: number[];
    /** How this one season was played, where the show's own rules today would say what wasn't so (no idols yet, a final two): its rulebook's blocks, and the
     *  episode each phase began in, which is told only to somebody who's got there. */
    rules?: { /** (Left out: it's played as the show is, but for `later`.) */ blocks?: Record<string, unknown>; phaseStarts?: Record<string, number>; later?: LaterRules[]; /** How many points a step was where its prices were written (formats/scale.js); left out: one, from before they were scaled. */ scale?: number } | null;
  };
  /** How it's played and what scores, for a show that isn't a game here yet; null: it plays as the show's other seasons do. */
  rules: { answer: Record<string, unknown>; sources?: string[] } | null;
  scores: { answer: Record<string, unknown> } | null;
  /** Who's in it (photos by address in the answer, each with the page or the site it's from, `photoFrom`); null: nobody's said yet, and why in `unknown`. `credits`: who the TV listings credit.
   *  `again`: the site has this season's people wrong, and they're to come out for these (26 people for 13 teams of two): only where nobody has used the season. */
  cast: { from: "chat" | "listing"; answer: unknown; credits: { names: string[]; photo: string | null }[]; again?: boolean } | null;
  episodes: FileEpisode[];
  /** What couldn't be found, said as not known. */
  unknown: string[];
  /** The front page's words for the show, when it has its own (docs/FRONT-SHOWS.md on the front page's branch). */
  front?: Record<string, unknown>;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS = /^https:\/\/[^\s"'<>]+$/;

/** What's wrong with what it says the show sprang later: told in an episode there is, in order, and never given away by the rules told from the start. */
function laterProblems(f: SeasonFile): string[] {
  const later = isObj(f.season.rules) ? f.season.rules.later : undefined;
  if (later === undefined) return [];
  if (!Array.isArray(later)) return ["season.rules.later: a list"];
  const out: string[] = [];
  let last = 1;
  for (const l of later) {
    const at = `season.rules.later, Episode ${String(l?.from)}`;
    if (!isObj(l) || !Number.isInteger(l.from) || l.from <= last) {
      out.push(`${at}: each from an episode after the first, the earliest first`);
      continue;
    }
    last = l.from;
    if (!f.season.episodes.some((e) => e.number === l.from)) out.push(`${at}: isn't in the season's listing`);
    if (typeof l.says !== "string" || !l.says.trim() || l.says.length > 200) out.push(`${at}: says: what changed, in a line of 200 letters or fewer`);
    if (!isObj(l.blocks) || !Object.keys(l.blocks).length) out.push(`${at}: blocks: the parts of the rulebook that are different from then on`);
  }
  return out;
}

const LISTS = ["segments", "waysOut", "twists", "customMoments"] as const;
type Item = { id: string };
/** The rules from a later change on: `blocks` as they were, with only what it says is different (LaterRules.blocks). */
export function withLater<T extends object>(blocks: T, later: Record<string, unknown>): T {
  const out = structuredClone(blocks) as Record<string, unknown>;
  const put = (was: unknown, now: unknown): Item[] => {
    const items = [...((was as Item[] | undefined) ?? [])];
    for (const x of (now as Item[] | undefined) ?? []) {
      const i = items.findIndex((y) => y.id === x.id);
      if (i < 0) items.push(x);
      else items[i] = x;
    }
    return items;
  };
  for (const [k, v] of Object.entries(later)) {
    if ((LISTS as readonly string[]).includes(k)) out[k] = put(out[k], v);
    else if (k === "season") out.season = { ...(out.season as object | undefined), ...(v as object), phases: put((out.season as { phases?: Item[] } | undefined)?.phases, (v as { phases?: Item[] }).phases) };
    else if (k === "points" || k === "momentNotes") out[k] = { ...(out[k] as object | undefined), ...(v as object) };
    else out[k] = v;
  }
  return out as T;
}

/** What's wrong with a file, a line each (none: it can be tried). It says nothing yet of whether its answers can be read: the import does. */
export function fileProblems(raw: unknown): string[] {
  const out: string[] = [];
  if (!isObj(raw)) return ["It isn't a season's file"];
  if (raw.v !== FILE_VERSION) return [`It's version ${String(raw.v)}, and this reads version ${FILE_VERSION}`];
  const f = raw as unknown as SeasonFile;
  if (!DAY.test(String(f.made))) out.push("made: the day it was made");
  if (!isObj(f.show) || !isObj(f.show.tv) || !Number.isInteger(f.show.tv.id) || !f.show.tv.name) return [...out, "show.tv: the show as TVmaze has it"];
  if (!isObj(f.season) || !isObj(f.season.tv) || !Number.isInteger(f.season.tv.id) || !Number.isInteger(f.season.tv.number) || !Array.isArray(f.season.episodes)) return [...out, "season.tv: the season as TVmaze has it, with its episodes"];
  const art = { ...(f.show.art ?? {}), season: f.season.art };
  for (const [k, v] of Object.entries(art)) if (v != null && !HTTPS.test(String(v))) out.push(`art.${k} isn't an https address`);
  if (f.season.tmdb != null && !(Number.isInteger(f.season.tmdb) && f.season.tmdb >= 0)) out.push("season.tmdb: TMDB's number for the season");
  if (f.rules && !isObj(f.rules.answer)) out.push("rules.answer: how it's played");
  if (f.scores && !isObj(f.scores.answer)) out.push("scores.answer: what scores");
  // (Rules made by program carry their own prices.)
  if (f.rules && !f.scores && !(isObj(f.rules.answer) && isObj(f.rules.answer.points) && Object.keys(f.rules.answer.points).length)) out.push("It says how it's played and not what scores");
  if (f.cast && (f.cast.from === "chat" ? !isObj(f.cast.answer) : !Array.isArray(f.cast.answer))) out.push("cast.answer: who's in it");
  if (f.cast?.again && f.cast.from !== "chat") out.push("cast.again: only a cast somebody looked up is put in another's place");
  if (f.season.called != null && (typeof f.season.called !== "string" || !f.season.called.trim() || f.season.called.length > 40)) out.push("season.called: what its network calls it, 40 letters or fewer");
  if (f.season.leftOut != null && !(Array.isArray(f.season.leftOut) && f.season.leftOut.every((n) => Number.isInteger(n) && n > Math.max(0, ...f.season.episodes.map((e) => e.number ?? 0))))) out.push("season.leftOut: the listing's episodes after the last one here");
  if (f.season.rules != null && !(isObj(f.season.rules) && (isObj(f.season.rules.blocks) || (f.season.rules.blocks === undefined && f.season.rules.later?.length)))) out.push("season.rules: how this season was played, as a rulebook's blocks");
  out.push(...laterProblems(f));
  if (!Array.isArray(f.unknown)) out.push("unknown: what couldn't be found (none: [])");
  if (!Array.isArray(f.episodes)) return [...out, "episodes: a list"];
  const seen = new Set<number>();
  for (const e of f.episodes) {
    const at = `Episode ${String(e?.n)}`;
    if (!isObj(e) || !Number.isInteger(e.n) || e.n < 1) return [...out, "An episode without its number"];
    if (seen.has(e.n)) out.push(`${at} is there twice`);
    seen.add(e.n);
    const listed = f.season.episodes.find((x) => x.number === e.n && (!x.type || x.type === "regular"));
    if (!listed) out.push(`${at} isn't in the season's listing`);
    else if (!listed.airdate || listed.airdate > f.made) out.push(`${at} hadn't aired when the file was made`);
    const by = (e.readers ?? []).map((r) => r?.by);
    if (new Set(by).size !== by.length || by.some((b) => !READERS.includes(b))) out.push(`${at}: its readers are a, b and c, once each`);
    if (by.length && !(by.includes("a") && by.includes("b"))) out.push(`${at} was looked up by one reader: it takes two`);
    if ((e.readers ?? []).some((r) => !isObj(r.answer) || !Array.isArray(r.answer.castaways))) out.push(`${at}: an answer that isn't one`);
    if (e.recap && (!e.recap.summary || (e.recap.headline ?? "").length > 45)) out.push(`${at}: its write-up needs a summary, and a headline of 45 letters or fewer`);
  }
  if (f.episodes.some((e) => e.readers?.length) && !f.cast) out.push("It has results and nobody in it");
  return out;
}

/** "The Great British Bake Off 17", "The Traitors: New Blood", as people say it. */
export const fileLabel = (f: Pick<SeasonFile, "show" | "season">) =>
  `${f.show.tv.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || f.show.tv.name}${seasonTail({ seasonNumber: f.season.tv.number, seasonCalled: f.season.called ?? null })}`;

/** The same whatever order its keys are in: what an import is known by. */
export const canonical = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canonical).join(",")}]` : isObj(v) ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}` : JSON.stringify(v ?? null);

/** Something one reader said happened, as it's held beside another's: what, who and how. */
export interface Said {
  kind: string;
  name: string;
  method: string;
  eventType: string;
  /** How many, of a moment that's counted (a judges' total, three handshakes): two readers with two numbers haven't said the same. */
  units?: number | null;
}
export const saidKey = (s: Said, counted = true) =>
  `${s.kind}|${s.name.trim().toLowerCase()}|${s.eventType}|${["elimination", "role", "group", "prop", "holding"].includes(s.kind) ? s.method : ""}${counted && s.units != null ? `|${s.units}` : ""}`;

/** What two readers of an episode at least say (`agreed`), and what only one does (`alone`, with who): the third reader's questions. */
export function heldTogether(readers: { by: Reader; said: Said[] }[]): { agreed: Said[]; alone: (Said & { by: Reader })[] } {
  const all = new Map<string, { said: Said; by: Set<Reader> }>();
  for (const r of readers)
    for (const s of r.said) {
      const k = saidKey(s);
      const at = all.get(k) ?? { said: s, by: new Set<Reader>() };
      at.by.add(r.by);
      all.set(k, at);
    }
  const each = [...all.values()];
  return { agreed: each.filter((x) => x.by.size >= 2).map((x) => x.said), alone: each.filter((x) => x.by.size === 1).map((x) => ({ ...x.said, by: [...x.by][0] })) };
}

// A reader answers a whole season at once and says only what happened: an answer of "no" for each of twenty people and thirty questions is a page
// of nothing, and most of what an answer costs. openAnswer writes it out in full again: everything not mentioned is a no the reader looked for,
// everything named under `unsure` is one they couldn't tell.

/** A reader's answer about one episode, as it's written. */
export interface Compact {
  episode: number;
  title?: string | null;
  airDate?: string | null;
  top?: Record<string, unknown>;
  people?: Record<string, Record<string, unknown>>;
  unsure?: Record<string, string[]>;
  sources?: string[];
}

export type Person = Record<string, unknown> & { name: string };
export type Full = Record<string, unknown> & { castaways: Person[] };

/** It written out in full, for the people asked about: no where nothing's said, "unknown" where they couldn't tell. `third`: everything they
 *  weren't asked is unknown, so it says nothing of it. */
export function openAnswer(skeleton: Full, a: Compact, o: { third?: boolean } = {}): { full: Full; problems: string[] } {
  const problems: string[] = [];
  const full = structuredClone(skeleton);
  const top = a.top ?? {};
  for (const [k, v] of Object.entries(top)) {
    if (!(k in full) || k === "castaways") problems.push(`"${k}" isn't one of the answer's fields`);
    else full[k] = v;
  }
  if ("episodeTitle" in full) full.episodeTitle = a.title ?? null;
  if ("airDate" in full) full.airDate = a.airDate ?? null;
  if ("sourcesRead" in full) full.sourcesRead = (a.sources ?? []).map((url) => ({ url, published: null, updated: null }));
  // When the next one airs is the listing's to say: these have all aired.
  if (full.nextEpisode && typeof full.nextEpisode === "object") full.nextEpisode = Object.fromEntries(Object.keys(full.nextEpisode).map((k) => [k, null]));
  // ("Danny Kilby (the show says Kilby)" is how the question lists him, and readers copy it.)
  const key = (s: string) => s.replace(/\s*\(the show says [^)]*\)/i, "").trim().toLowerCase();
  const said = new Map(Object.entries(a.people ?? {}).map(([n, v]) => [key(n), v]));
  const unsure = new Map(Object.entries(a.unsure ?? {}).map(([n, v]) => [key(n), new Set(v)]));
  for (const c of full.castaways) {
    const mine = said.get(key(c.name)) ?? {};
    const doubts = new Set([...(unsure.get(key(c.name)) ?? []), ...(unsure.get("*") ?? [])]);
    for (const [k, v] of Object.entries(c)) if (v === "unknown" && !o.third && !doubts.has(k)) c[k] = "no";
    for (const [k, v] of Object.entries(mine)) {
      if (!(k in c)) problems.push(`${c.name}: "${k}" isn't one of the fields`);
      // Not known, of a number or a name: that's the field's own blank.
      else if (v === "unknown" && c[k] === null) continue;
      else c[k] = v === true ? "yes" : v === false ? "no" : v;
    }
    if ("confidence" in c && !mine.confidence) c.confidence = o.third ? "low" : "high";
    said.delete(key(c.name));
  }
  for (const n of Object.keys(a.people ?? {})) if (said.has(key(n))) problems.push(`${n} isn't in the episode: already gone, or not a name on the list`);
  return { full, problems };
}

/** Where somebody's photo is from: the page the reader found it on, else the site it's kept on. */
const photoFrom = (c: { photoUrl?: string; photoFrom?: string }): string => {
  if (!c.photoUrl) return "";
  if (c.photoFrom) return c.photoFrom;
  try {
    return new URL(c.photoUrl).hostname;
  } catch {
    return "";
  }
};

type CastRow = { name: string; goesBy?: string; photoUrl?: string; photoFrom?: string; startingGroup?: string; startingRole?: string; properties?: Record<string, unknown>; bio?: Record<string, unknown>; /** A team of two: each of them. */ two?: { name?: string; photoUrl?: string }[] };

/**
 * Two readers' casts as one: the same people, or it can't be (`apart`: who's only in one). Somebody written two ways is one person where nobody
 * else could be meant (a nickname in quotes, a first name alone, a letter's difference), by the fuller of the two (`named`). What's asked of a
 * game, or said of a person, is only what both found: a group, a role, a property, a name they go by, an age. Where they don't agree it's left blank and said (`blank`). A photo or
 * a line about them is either's, the first reader's before the second's.
 */
export function castOfTwo(a: { castaways?: CastRow[]; sources?: string[] }, b: { castaways?: CastRow[]; sources?: string[] }): { cast: { castaways: CastRow[]; sources: string[] }; apart: string[]; blank: string[]; named: string[]; one: string[] } {
  const key = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const [xs, ys] = [a.castaways ?? [], b.castaways ?? []];
  // Who's who, by the plainest way first: each way only takes a pair when it's the one it could be.
  const plain = (s: string) => key(s.replace(/["\u201c\u201d][^"\u201c\u201d]*["\u201c\u201d]/g, " "));
  const parts = (s: string) => plain(s).split(" ");
  const ways: ((p: string, q: string) => boolean)[] = [
    (p, q) => key(p) === key(q),
    (p, q) => plain(p) === plain(q),
    (p, q) => parts(p)[0] === parts(q)[0] && (parts(p).length === 1 || parts(q).length === 1),
    (p, q) => parts(p).length > 1 && parts(p).at(-1) === parts(q).at(-1) && parts(p)[0].slice(0, 3) === parts(q)[0].slice(0, 3),
  ];
  const pairs = new Map<CastRow, CastRow>();
  // A team of two is the same team by its two people, however its name puts them ("Erin & Javi", "Javi & Erin").
  const team = (c: CastRow) => (c.two?.length === 2 ? c.two.map((m) => key(m.name)).sort().join("|") : null);
  for (const x of xs) {
    const them = team(x) && ys.filter((y) => team(y) === team(x));
    if (them && them.length === 1 && xs.filter((z) => team(z) === team(x)).length === 1) pairs.set(x, them[0]);
  }
  for (const way of ways) {
    const [px, py] = [xs.filter((x) => !pairs.has(x)), ys.filter((y) => ![...pairs.values()].includes(y))];
    for (const x of px) {
      const them = py.filter((y) => way(x.name, y.name));
      if (them.length === 1 && px.filter((z) => way(z.name, them[0].name)).length === 1) pairs.set(x, them[0]);
    }
  }
  const apart = [...xs.filter((x) => !pairs.has(x)), ...ys.filter((y) => ![...pairs.values()].includes(y))].map((c) => c.name);
  const blank: string[] = [];
  const named: string[] = [];
  const one: string[] = [];
  const castaways = xs.flatMap((x) => {
    const y = pairs.get(x);
    if (!y) return [];
    const name = parts(y.name).length > parts(x.name).length ? y.name : x.name;
    if (key(x.name) !== key(y.name) && !team(x)) named.push(`${name} ("${x.name}" and "${y.name}")`);
    const both = (what: string, p: unknown, q: unknown, none: unknown) => {
      if (key(p) === key(q)) return p ?? none;
      blank.push(`${x.name}: ${what} ("${String(p ?? "")}" and "${String(q ?? "")}")`);
      return none;
    };
    const props = Object.fromEntries(
      [...new Set([...Object.keys(x.properties ?? {}), ...Object.keys(y.properties ?? {})])].filter((k) => k !== "genderFrom").map((k) => [k, both(k, x.properties?.[k], y.properties?.[k], "")])
    );
    if (props.gender) props.genderFrom = "billed";
    // Where they're from and what they do: kept from whoever found it, and said.
    for (const k of new Set([...Object.keys(x.bio ?? {}), ...Object.keys(y.bio ?? {})])) if (k !== "age" && !key(x.bio?.[k as "age"]) !== !key(y.bio?.[k as "age"])) one.push(`${name}: ${k}`);
    return [
      {
        ...x,
        name: team(x) ? x.name : name,
        ...(x.two ? { two: x.two.map((m) => ({ ...m, photoUrl: m.photoUrl || y.two?.find((o) => key(o.name) === key(m.name))?.photoUrl || "" })) } : {}),
        goesBy: String(both("goes by", x.goesBy, y.goesBy, "")),
        photoUrl: x.photoUrl || y.photoUrl || "",
        photoFrom: photoFrom(x.photoUrl ? x : y),
        ...(x.startingGroup != null || y.startingGroup != null ? { startingGroup: String(both("group", x.startingGroup, y.startingGroup, "")) } : {}),
        ...(x.startingRole != null || y.startingRole != null ? { startingRole: String(both("role", x.startingRole, y.startingRole, "")) } : {}),
        properties: props,
        bio: { ...(y.bio ?? {}), ...Object.fromEntries(Object.entries(x.bio ?? {}).filter(([, v]) => v !== "" && v != null)), age: both("age", x.bio?.age, y.bio?.age, null) },
      },
    ];
  });
  return { cast: { castaways, sources: [...new Set([...(a.sources ?? []), ...(b.sources ?? [])])] }, apart, blank, named, one };
}
