import type { PoolClient } from "pg";
import { buildCastPrompt } from "@/lib/game/formats/cast-prompt.js";
import { episodesOf, kindOf, pickSeason, seasonSpan, seasonStatus, type TvEpisode, type TvSeason, type TvShow } from "@/lib/game/listing";
import { FILE_VERSION, fileLabel, heldTogether, openAnswer, READERS, saidKey, type Compact, type Full, type Reader, type Said, type SeasonFile } from "@/lib/game/season-file";
import { askedAs } from "@/lib/game/show-asked.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { buildPasteImportPrompt, pasteSkeleton, researchFromPaste, resolveSeasonResearchContext } from "@db/episode-research.js";
import { comebackFrom } from "@db/rulebooks.js";
import { listedSeason, makeShow, showForListing } from "../add-show";
import type { SessionUser } from "../auth-helpers";
import { factsOfRun } from "../bot-results";
import { pool } from "../db";
import { castQuestion } from "../desk-cast-page";
import { rulebookPrompt } from "../desk-rulebooks";
import { recapQuestion } from "../episode-recaps";
import { seasonListing, showCast, showListing } from "../listings";
import { makePrompt } from "../make-game";
import { castFromListing } from "@/lib/game/make-game";
import { artChoices, castAnchor, castPhotosFor, charactersOf, fillSeasonArt, fillShowArt } from "../show-art";
import { layDown, putEpisode, type Laid } from "./import";
import { inOneTx } from "./one-tx";

// Making a season's file, on our side (docs/IMPORT-A-SHOW.md; scripts/library.js, never a route: nothing in the app calls this). A file is laid
// down whole in a local database, inside a transaction that's always taken back, and the app is asked what it would ask our bot next: so a
// file's questions are the app's own, word for word, with a year of lessons in them, and nothing's left behind. The readers' answers come back
// here to be opened out (openAnswer), held beside each other, and put in the file.

const NOBODY = { id: null as unknown as string } as SessionUser;
const never = () => false;
const today = () => new Date().toISOString().slice(0, 10);

const trimShow = (s: TvShow): TvShow => ({
  id: s.id, name: s.name, type: s.type, language: s.language, genres: s.genres, status: s.status, premiered: s.premiered, ended: s.ended, url: s.url, averageRuntime: s.averageRuntime,
  runtime: s.runtime, schedule: s.schedule, network: s.network && { name: s.network.name, country: s.network.country }, webChannel: s.webChannel && { name: s.webChannel.name, country: s.webChannel.country },
  image: s.image, externals: s.externals,
});
const trimSeason = (s: TvSeason): TvSeason => ({ id: s.id, number: s.number, name: s.name, episodeOrder: s.episodeOrder, premiereDate: s.premiereDate, endDate: s.endDate, image: s.image });
const trimEpisode = (e: TvEpisode): TvEpisode => ({ id: e.id, season: e.season, number: e.number, type: e.type, name: e.name, airdate: e.airdate, airtime: e.airtime, airstamp: e.airstamp, runtime: e.runtime });

/** A file with everything the listings and TMDB know of a season, and nothing else yet. */
export async function begin(tvmaze: number, number: number | null): Promise<SeasonFile> {
  const found = await showListing(tvmaze);
  if (!found) throw new Error("TVmaze has no such show");
  const season = number != null ? found.seasons.find((s) => s.number === number) : pickSeason(found.seasons);
  if (!season) throw new Error(`TVmaze has no season ${number} of ${found.show.name}`);
  const episodes = (await seasonListing(season.id)).map(trimEpisode);
  const file: SeasonFile = {
    v: FILE_VERSION, made: today(), show: { tv: trimShow(found.show), tmdb: null, art: { poster: null, backdrop: null, logo: null }, subreddit: null }, season: { tv: trimSeason(season), episodes, art: null },
    rules: null, scores: null, cast: null, episodes: [], unknown: [],
  };
  return inOneTx(async (db) => {
    const { showId, seasonId } = await bare(db, file);
    await fillShowArt(showId);
    await fillSeasonArt(seasonId);
    const { rows } = await db.query("SELECT s.tmdb_id, s.art_url, s.backdrop_url, s.logo_url, s.subreddit, ss.art_url AS season_art FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [seasonId]);
    const r = rows[0];
    const https = (u: string | null) => (u && u.startsWith("https://") ? u : null);
    file.show.tmdb = r.tmdb_id;
    file.show.art = { poster: https(r.art_url), backdrop: https(r.backdrop_url), logo: https(r.logo_url) };
    file.show.subreddit = r.subreddit;
    file.season.art = https(r.season_art);
    return file;
  }, never);
}

/** The show and its season alone, as they'd be made. */
async function bare(db: PoolClient, file: SeasonFile): Promise<{ showId: string; seasonId: string; slug: string }> {
  const { hitOf } = await import("@/lib/game/listing");
  const hit = hitOf(file.show.tv);
  const showId = (await showForListing(hit, new Date().toISOString())) ?? (await makeShow(db, null, hit.name, { hit, fetchedAt: new Date().toISOString() }, false));
  const { rows } = await db.query("SELECT id FROM show_seasons WHERE show_id = $1 AND season_number = $2", [showId, file.season.tv.number]);
  const seasonId = rows[0]?.id ?? (await listedSeason(showId, file.show.tv, file.season.tv, "", new Date(), null, file.season.episodes));
  if (file.season.tmdb != null) await db.query("UPDATE show_seasons SET tmdb_season = $2 WHERE id = $1", [seasonId, file.season.tmdb]);
  const { rows: s } = await db.query("SELECT slug FROM shows WHERE id = $1", [showId]);
  return { showId, seasonId, slug: s[0].slug };
}

/** The regular episodes that have aired, by the day the file was made. */
export const airedIn = (file: SeasonFile) => episodesOf(file.season.episodes, kindOf(file.show.tv.type, file.show.tv.genres) === "sport").filter((e) => e.airAt && Date.parse(e.airAt) + 6 * 3600_000 < Date.now()).map((e) => e.number);

export interface Question {
  name: "rules" | "scores" | "cast" | "episodes" | "recaps";
  text: string;
}

/** What the file still needs, as the app asks it. In order: how it's played before what scores and who's in it, and those before its episodes. */
export async function questions(file: SeasonFile, want: string[] = []): Promise<{ label: string; status: string; ask: Question[]; people: string[] }> {
  return inOneTx(async (db) => {
    const at = await bare(db, file);
    const { rows } = await db.query("SELECT set_up_at IS NOT NULL AS up FROM shows WHERE id = $1", [at.showId]);
    const ask: Question[] = [];
    const wants = (n: string, missing: boolean) => (want.length ? want.includes(n) : missing);
    const status = seasonStatus({ ...seasonSpan(file.season.tv, file.season.episodes) });
    const out = { label: fileLabel(file), status, ask, people: [] as string[] };
    if (!rows[0].up && !file.rules) {
      if (wants("rules", true)) ask.push({ name: "rules", text: (await makePrompt(NOBODY, at.seasonId, "rules")).prompt });
      // Who's in it alone, before how it's played (a season that's only listed): with no groups, roles or properties, which its rulebook says.
      if (want.includes("cast")) {
        const a = await castAnchor(at.seasonId);
        const { rows: s } = await db.query("SELECT name, listing FROM shows WHERE id = $1", [at.showId]);
        const format = { terms: { castaway: "Contestant" } } as Parameters<typeof buildCastPrompt>[0];
        ask.push({ name: "cast", text: buildCastPrompt(format, { seasonName: a.season ?? `season ${askedSeason({ season_number: file.season.tv.number, called: file.season.called })}`, showName: askedAs(s[0]), year: a.year, known: a.credits.map((c) => c.names[0]) }) });
      }
      return out;
    }
    if (!rows[0].up && want.includes("rules")) ask.push({ name: "rules", text: (await makePrompt(NOBODY, at.seasonId, "rules")).prompt });
    const laid = await layDown(db, { ...file, episodes: [] });
    if (wants("scores", !!file.rules && !file.scores)) {
      const { rows: rb } = await db.query("SELECT rulebook_id FROM show_seasons WHERE id = $1", [laid.seasonId]);
      ask.push({ name: "scores", text: (await rulebookPrompt(rb[0].rulebook_id, "scores")).prompt });
    }
    if (wants("cast", !file.cast) && !isScripted(file)) ask.push({ name: "cast", text: asBilled((await castQuestion(laid.seasonId)).prompt) });
    const eps = airedIn(file);
    // What scores comes first: it adds moments to the question.
    if (file.cast && eps.length && (rows[0].up || file.scores || want.includes("episodes"))) {
      out.people = (await db.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [laid.seasonId])).rows.map((r) => r.name);
      const lacking = eps.filter((n) => !file.episodes.some((e) => e.n === n && e.readers.length));
      if (lacking.length && wants("episodes", true)) ask.push({ name: "episodes", text: await seasonQuestion(laid, file, lacking) });
      const unwritten = eps.filter((n) => !file.episodes.some((e) => e.n === n && e.recap));
      if (unwritten.length && wants("recaps", true)) ask.push({ name: "recaps", text: `${await recapQuestion(laid.seasonId, unwritten)}\n\nWrite what happened, and nothing about where you read it: never that recaps leave something out or don't agree.` });
    }
    return out;
  }, never);
}

/** Who's in it, without the one guess the app's question allows our bot: a gender is what the show's billing says, or nothing. */
const asBilled = (q: string) =>
  q
    .replace("else your best inference from their name and photo", "else blank, never inferred")
    .replace(/Gender is the one exception: [^\n]*/, "Gender too: only where the billing states it for that person, else blank.")
    .replace(/, [^,]*when you inferred it/, ", else blank");

/** The app's own question for an episode, turned into one for the whole season, answered by what happened. */
async function seasonQuestion(at: Laid, file: SeasonFile, eps: number[]): Promise<string> {
  const { prompt } = await buildPasteImportPrompt(pool, at.slug, at.number, eps[0], { structured: true });
  const own = String(prompt);
  // The app's skeleton (a "don't know" for everybody) and what follows it are left out: a reader here says only what happened.
  const cut = own.search(/^Start from this skeleton/m);
  const listed = file.season.episodes.filter((e) => (!e.type || e.type === "regular") && eps.includes(e.number as number));
  // What its rulebook means by each part of an episode: the checklist only has their names.
  const { rows } = await pool.query("SELECT r.blocks FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [at.seasonId]);
  const comesBack = (await comebackFrom(pool, at.seasonId)) !== null;
  const means = ((rows[0]?.blocks?.segments ?? []) as { name?: string; summary?: string }[]).filter((s) => s.name && s.summary).map((s) => `  ${s.name}: ${s.summary}`);
  return [
    `This is one season's worth of the question below: ${plural(eps.length, "episode")} of ${file.show.tv.name}, season ${askedSeason({ season_number: file.season.tv.number, called: file.season.called })}. The question is written for Episode ${eps[0]}; ask yourself the same of each of these:`,
    ...listed.map((e) => `  Episode ${e.number}${e.name ? ` "${e.name}"` : ""}, aired ${e.airdate}`),
    "",
    "HOW TO ANSWER (this replaces what the question says about its answer's form)",
    "One JSON file an episode, saying only what happened:",
    "{",
    '  "episode": 3, "title": "...", "airDate": "October 6, 2026",',
    '  "top": { any of the answer\'s own fields that aren\'t about one person, as the schema has them: summary always; formatState in full when the show plays in groups; the yes/no ones },',
    '  "people": { "Full Name": { only the fields that are yes, a number, a name or words; "sources": ["https://..."], "confidence": "high|medium|low" } },',
    '  "unsure": { "Full Name": ["field", ...], "*": ["field", ...] },',
    '  "sources": ["every page you read for this episode"]',
    "}",
    "- Whatever you leave out is a NO that you looked for. What you couldn't establish goes under unsure (\"*\": nobody could be told). Never leave a doubt out: a silent no and a silent don't-know can't be told apart.",
    comesBack
      ? "- Only people still in as the episode begins, and anybody who comes back in it. Whoever leaves is in that episode's file and in none after it, unless they come back: then they're in the one they return in (with the moment that says so) and in every one after, until they leave again."
      : "- Only people still in as the episode begins. Whoever leaves is in that episode's file and in none after it.",
    "- Somebody who arrives partway is in the file from the episode they arrive in, that one too, and under formatState's newcomers there.",
    "- Everybody who scored anything has a source beside their name.",
    "- Use the names exactly as listed. Quote no page at length: facts, in your own words.",
    "",
    ...(means.length ? ["WHAT THE RULEBOOK MEANS BY EACH PART OF AN EPISODE", ...means, ""] : []),
    "THE QUESTION",
    (cut > 0 ? own.slice(0, cut) : own).trim(),
  ].join("\n");
}
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** One thing the two first readers don't both say, to ask a third. */
export interface Open {
  n: number;
  /** "Nancy", or null for the episode's own fields. */
  who: string | null;
  field: string;
  a: unknown;
  b: unknown;
  /** What it decides ("event star-baker"). */
  decides: string[];
}

export interface Read {
  file: SeasonFile;
  /** What's still to ask a third reader. */
  open: Open[];
  /** Answers that can't be read, by episode and reader. */
  problems: string[];
  /** What nobody could settle: taken out of both answers and said as not known. */
  dropped: string[];
  /** Small things only one of them noticed, out of the answers with no third asked. */
  small: number;
  results: { n: number; by: Record<string, number>; agreed: number }[];
}

interface Asking {
  castNames: string[];
  format: { exitMethods?: string[]; research?: Partial<AskedNow>; data?: { exitMethods?: string[]; research?: Partial<AskedNow> } };
}
const askedNow = (ctx: Asking): AskedNow => {
  const d = ctx.format.data ?? ctx.format;
  return { people: ctx.castNames, checklist: d.research?.checklist ?? [], episodeFields: d.research?.episodeFields ?? [], exitMethods: d.exitMethods ?? [] };
};

const NOTES = new Set(["name", "sources", "confidence", "notableTwist"]);
const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
const saidOf = (f: { kind: string; castawayName: string; method?: string | null; eventType?: string | null; units?: number | null }): Said => ({ kind: f.kind, name: f.castawayName, method: f.method ?? "", eventType: f.eventType ?? "", units: f.units ?? null });

/**
 * The readers' answers, episode by episode in order (who's in one follows from who left before it), opened out, read by the app's own code and
 * held beside each other. Where two agree they go in the file. Where they don't, the fields they differ on are the third reader's to answer;
 * what the third couldn't tell either comes out of both, and is said as not known. Who left has to be settled: an episode can't stand on it.
 *
 * A moment the rulebook leaves to the couch ("the league says": a bake that collapsed, somebody in tears) is one recaps mention by chance, so
 * where only one reader has it nobody's sent to look again: it's left as not known, and a couch that saw it says so.
 */
export type Given = Partial<Record<Reader, Compact>>;
/** What a season's questions are at one episode, for answers made by program as it's reached (who's in one follows from who left before it). */
export interface AskedNow {
  people: string[];
  checklist: { key: string; type?: string }[];
  episodeFields: { key: string }[];
  exitMethods: string[];
}
export async function readAnswers(file: SeasonFile, answers: Map<number, Given> | ((n: number, asked: AskedNow) => Given | null), from: string[] = []): Promise<Read> {
  const out: Read = { file: structuredClone(file), open: [], problems: [], dropped: [], small: 0, results: [] };
  return inOneTx(async (db) => {
    const at = await layDown(db, { ...file, episodes: [] });
    const { rows: rb } = await db.query("SELECT r.blocks FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [at.seasonId]);
    if (at.otherRules) out.problems.push("This database plays the show its own way, so these are read by its rules and not the file's: is it the database you meant (--db=)?");
    // Who has left so far, by the episode, on a show that brings people back: nothing drops them from its questions, so a second exit with no
    // return before it is caught here.
    const comesBack = (await comebackFrom(db, at.seasonId)) !== null;
    const left = new Map<string, number>();
    const missing = new Set<string>();
    const inCast = new Set((await db.query("SELECT lower(name) AS n FROM season_cast WHERE season_id = $1", [at.seasonId])).rows.map((r) => r.n));
    let halted = false;
    const couchSays = new Set(((rb[0]?.blocks?.customMoments ?? []) as { id: string; answeredBy?: string }[]).filter((m) => m.answeredBy === "league").map((m) => m.id));
    for (const n of airedIn(file)) {
      const had = file.episodes.find((e) => e.n === n);
      const own = typeof answers === "function" ? await resolveSeasonResearchContext(pool, at.slug, at.number, n) : null;
      const given = typeof answers === "function" ? answers(n, askedNow(own as unknown as Asking)) : answers.get(n);
      if (!given?.a || !given?.b) {
        if (had?.readers.length) await putEpisode(db, at, had, file.made);
        else out.problems.push(`Episode ${n}: ${!given?.a && !given?.b ? "nobody has answered" : `reader ${given.a ? "b" : "a"} hasn't answered`}`);
        continue;
      }
      const ctx = own ?? (await resolveSeasonResearchContext(pool, at.slug, at.number, n));
      const skeleton = pasteSkeleton(ctx, []) as Full;
      const full: Partial<Record<Reader, Full>> = {};
      const said = async (by: Reader): Promise<Said[]> => {
        const run = await researchFromPaste(pool, at.slug, at.number, n, JSON.stringify(full[by]), { structured: true, dry: true, via: "library", checkEpisode: true });
        // (A third reader answers for a few people, so what a whole episode has to add up to isn't theirs to meet.)
        for (const p of by === "c" ? [] : (run as unknown as { problems: string[] }).problems) if (!/no source cited|isn't in the cast|^formatState/.test(p)) out.problems.push(`Episode ${n}, reader ${by}: ${p}`);
        return (await factsOfRun(at.seasonId, run)).map(saidOf);
      };
      let stop = false;
      const reads = new Map<Reader, Said[]>();
      for (const by of READERS) {
        if (!given[by]) continue;
        // Somebody new has to be on the cast, or nothing they do reaches a game.
        for (const x of ((given[by]!.top?.formatState as { newcomers?: { name?: string }[] } | undefined)?.newcomers ?? [])) {
          const who = String(x?.name ?? "").trim();
          if (who && !inCast.has(who.toLowerCase())) missing.add(`${who} (Episode ${n})`);
        }
        const o = openAnswer(skeleton, given[by]!, { third: by === "c" });
        full[by] = o.full;
        out.problems.push(...o.problems.map((p) => `Episode ${n}, reader ${by}: ${p}`));
        try {
          reads.set(by, await said(by));
        } catch (e) {
          out.problems.push(`Episode ${n}, reader ${by}: ${(e as Error).message}`);
          stop = true;
        }
      }
      // An answer that can't be read: nothing after it can be held together, but what's wrong with each is still said, all at once.
      if (stop) halted = true;
      if (halted) continue;
      // Who's concerned in anything only one of the first two says, and the fields they differ on there.
      const { alone } = heldTogether([{ by: "a", said: reads.get("a")! }, { by: "b", said: reads.get("b")! }]);
      const third = given.c && full.c;
      const about = new Map<string, string[]>();
      for (const s of alone) about.set(s.name.toLowerCase(), [...(about.get(s.name.toLowerCase()) ?? []), [s.kind, s.eventType || s.method].filter(Boolean).join(" ")]);
      const [A, B] = [full.a!, full.b!];
      for (const [who, decides] of about) {
        const [x, y] = [A, B].map((f) => f.castaways.find((c) => c.name.toLowerCase() === who));
        const differ = x && y ? Object.keys(x).filter((k) => !NOTES.has(k) && !same(x[k], y[k])) : [];
        for (const k of differ.filter((d) => couchSays.has(d))) {
          // Both have it, and count it differently: at least the fewer. Only one has it: not known.
          const [p, q] = [x![k], y![k]];
          x![k] = y![k] = typeof p === "number" && typeof q === "number" && p > 0 && q > 0 ? Math.min(p, q) : skeleton.castaways.find((c) => c.name.toLowerCase() === who)![k];
          out.small++;
        }
        // A moment is asked about by its own field, where it has one: a count they differ on beside it decides nothing.
        const left = differ.filter((k) => !couchSays.has(k));
        const own = left.filter((k) => decides.some((d) => d.endsWith(` ${k}`)));
        const settled = decides.every((d) => couchSays.has(d.split(" ").pop()!));
        const fields = settled ? [] : own.length && own.length === decides.length ? own : left;
        // Decided by the episode's own fields (its groups, what people hold), not by theirs.
        const whole = fields.length || settled ? [] : Object.keys(A).filter((k) => !["castaways", "summary", "episodeTitle", "airDate", "sourcesRead", "episodeFacts", "rulesNote", "nextEpisode"].includes(k) && !same(A[k], B[k]));
        for (const field of fields) {
          const theirs = third?.castaways.find((c) => c.name.toLowerCase() === who)?.[field];
          if (!third) out.open.push({ n, who: x!.name, field, a: x![field], b: y![field], decides });
          else if (theirs === "unknown" || theirs == null) {
            if (["leftTheGame", "exitMethod"].includes(field) && !(field === "exitMethod" && theirs === null && third.castaways.find((c) => c.name.toLowerCase() === who)?.leftTheGame === "no")) out.problems.push(`Episode ${n}: whether ${x!.name} left (${field}) has to be settled`);
            const blank = skeleton.castaways.find((c) => c.name.toLowerCase() === who)![field];
            if (blank !== "unknown" && blank !== null) continue;
            if (blank === "unknown") out.dropped.push(`Episode ${n}: ${field} for ${x!.name}`);
            x![field] = blank;
            y![field] = blank;
          } else if (typeof theirs === "number" && (same(x![field], theirs) || same(y![field], theirs))) {
            // A number two of the three have: the odd one out takes it, so whoever's answer is read first says the same.
            x![field] = theirs;
            y![field] = theirs;
          }
        }
        for (const field of whole) if (!third) out.open.push({ n, who: null, field, a: A[field], b: B[field], decides: [`${who}: ${decides.join(", ")}`] });
      }
      for (const by of ["a", "b"] as const) reads.set(by, await said(by));
      const now = [...reads].map(([by, s]) => ({ by, said: s }));
      const held = heldTogether(now);
      if (comesBack)
        for (const x of full.a!.castaways) {
          const k = x.name.toLowerCase();
          const back = Object.entries(x).some(([f, v]) => /CameBack$/.test(f) && v === "yes");
          // Out and back the one night (somebody took their place): in one night whoever went into it in goes first.
          if (back && !left.has(k) && x.leftTheGame === "yes") continue;
          if (back) left.delete(k);
          if (x.leftTheGame !== "yes") continue;
          if (left.has(k)) out.problems.push(`Episode ${n}: ${x.name} leaves again after leaving in Episode ${left.get(k)}, and neither reader says they came back: whether they left has to be settled`);
          left.set(k, n);
        }
      out.results.push({ n, by: Object.fromEntries(now.map((r) => [r.by, r.said.length])), agreed: held.agreed.length });
      // One reader alone, the third saying nothing of it, and no field of theirs to take back.
      if (third) {
        const agreed = new Set(held.agreed.map((x) => saidKey(x)));
        for (const s of held.alone) if (s.by === "c" && !agreed.has(saidKey(s))) out.problems.push(`Episode ${n}: the third reader says something neither of the first two did: ${s.name}, ${s.eventType || s.method || s.kind}`);
      }
      const e = { n, recap: had?.recap ?? null, readers: READERS.filter((by) => full[by]).map((by) => ({ by, answer: full[by]!, ...(from.length ? { from } : {}) })) };
      await putEpisode(db, at, e, file.made);
      out.file.episodes = [...out.file.episodes.filter((x) => x.n !== n), e].sort((p, q) => p.n - q.n);
    }
    if (missing.size) out.problems.push(`Came in partway and aren't in the cast, so nothing they do counts: ${[...missing].join(", ")}. Add them to both readers' casts and take the cast again, before their episodes`);
    if (halted) out.problems.push("Some of it can't be read (above), so nothing after that is held together yet");
    return out;
  }, never);
}

/** A scripted season's people: its characters, by TMDB's credits for that season (make-game.ts listingCast), and for a show's first season TVmaze's.
 *  None for a later one nobody's credited in yet: TVmaze's are everyone the show ever had, and the wrong people are worse than nobody. */
export async function listedCast(file: SeasonFile) {
  const own = await inOneTx(async (db) => {
    const at = await bare(db, file);
    if (file.show.tmdb) await db.query("UPDATE shows SET tmdb_id = COALESCE(tmdb_id, $2) WHERE id = $1", [at.showId, file.show.tmdb]);
    return charactersOf(at.seasonId);
  }, never);
  return own.length >= 3 ? own : file.season.tv.number === 1 ? castFromListing(await showCast(file.show.tv.id), "scripted") : [];
}
/** Who's in it is the listings' to say: nobody looks it up. */
export const isScripted = (file: SeasonFile) => /^(scripted|animation)$/i.test(file.show.tv.type ?? "");

/** Every wide picture TMDB has of the show, most liked first: the first can be years old, with somebody in it who isn't. */
export const pictures = (file: SeasonFile) =>
  inOneTx(async (db) => {
    const at = await bare(db, file);
    if (file.show.tmdb) await db.query("UPDATE shows SET tmdb_id = COALESCE(tmdb_id, $2) WHERE id = $1", [at.showId, file.show.tmdb]);
    return (await artChoices(at.showId, null)).show.filter((a) => a.kind === "backdrop").map((a) => a.url);
  }, never);

/** Who the TV listings credit in the season: what a cast is held against. */
export const creditsOf = (file: SeasonFile) =>
  inOneTx(async (db) => {
    const at = await bare(db, file);
    if (file.show.tmdb) await db.query("UPDATE shows SET tmdb_id = COALESCE(tmdb_id, $2) WHERE id = $1", [at.showId, file.show.tmdb]);
    return (await castAnchor(at.seasonId)).credits;
  }, never);

/** A photo for each of these people, looked for as the site looks: this season's credits, then the whole show's (somebody on five seasons is credited in one). */
export const photosOf = (file: SeasonFile, names: string[]) =>
  inOneTx(async (db) => {
    const at = await bare(db, file);
    if (file.show.tmdb) await db.query("UPDATE shows SET tmdb_id = COALESCE(tmdb_id, $2) WHERE id = $1", [at.showId, file.show.tmdb]);
    return castPhotosFor(at.seasonId, names);
  }, never);
