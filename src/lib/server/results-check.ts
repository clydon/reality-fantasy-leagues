import { goneResults, stillCounted } from "@db/rulebooks.js";
import * as EpisodeResearch from "@db/episode-research.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import { askedAs } from "@/lib/game/show-asked.js";
import { buildPasteImportPrompt, researchItems, resolveSeasonResearchContext } from "@db/episode-research.js";
import { createHash } from "crypto";
import { buildQuestion, makeBook, toPayload } from "@/lib/game/formats/answer-codes.js";
import { checkFacts, keyOf, layOver, type CheckedFact } from "@/lib/game/sources/check.js";
import { covers, feedsFor, pagesFor, tablesOf } from "@/lib/game/sources/index.js";
import { askByRun, createAsk, keepLook, serverRand, type Ask, type Book } from "./ai-asks";
import { saveBrief } from "./ai-briefs";
import { askBot, askBotConfigured } from "./ask-bot";
import type { SessionUser } from "./auth-helpers";
import { problemsIn, settlePicks, type SanityRules } from "@/lib/game/results-sanity.js";
import { oddWorth, rulesFor } from "./results-odd";
import { lockEpisode, placedBy, saidSince, settleIn, turnExits, withNobodyOut, type SubmittedFact } from "./community-results";
import { holdingLabel, propLabel } from "@/lib/game/dated-fact-words";
import { closeRound, roundAnswers } from "./episode-ask";
import { seenThrough } from "./guard";
import { tx, pool, HttpError } from "./db";
import { CHANGED_SINCE, heldOn, undoOf, writeFix } from "./fix-write";
import { refuseTestPlayer } from "./test-players";

import { deskEpisode, logEpisode } from "./desk-episode";
import { putBack, putBackWhole, type Before, type WholeBefore } from "./desk-facts";
import { aboutOthers, saveRecaps } from "./episode-recaps";
import { calledIn, type Called } from "@/lib/game/formats/cast-listed.js";
import { capRecap, plainHeadline, plainRecap } from "@/lib/game/recap-text";
import { syncSeasonLeagues } from "./season-decisions";
import { TELL_HOLD_MS } from "./start-spec";

// Check the results (docs/PLAN-diy.md decisions 11, 13 and 14; the user, 2026-12-14: "an easier way to correct the results
// ... that doesnt involve pasting anything. Itll graphically show us cast faces and the moments. clearly tell us what is
// missed, what was incorrect, etc. then a toggle of whether or not we send 'results changed' updates").
//
//   checkResults   reads the show's own sources for the episode itself (src/lib/game/sources: a program, no AI, nothing
//                  pasted), and says of every result in the games and every result a source reports whether it's missed,
//                  wrong, fine, split or unchecked (sources/check.js), by person. A show with no sources still gets its
//                  people and what's in the games: the by-hand way works everywhere.
//   fixResults     ONE change for everything chosen: results added (filed as an answer by hand of the person's own, then
//                  decided: canonical, locked) and results taken out (decided: removed, locked), then one season sync.
//                  `tell` off: no "results changed" notice; each game's History line is still written. Undo puts it all back.
//
// The desk's for now (an admin decides). The couch's "Something wrong?" and the hourly job use the same check; what they may
// apply waits on trust per couch (PLAN-diy round 1, steps 5 and 6).

/** The parts of db/episode-research.js its types don't name: a cut-down question (only some of the checklist) and its answer read. */
const Research = EpisodeResearch as unknown as {
  buildPastePrompt: (ctx: unknown, bets: unknown[], opts: { structured: boolean }) => string;
  onlyFormat: (format: unknown, keys: string[]) => unknown;
  researchFromPaste: (pool: unknown, slug: string, season: number, episode: number, notes: string, opts: Record<string, unknown>) => Promise<unknown>;
};
/** Checklist entries that aren't questions about the episode. */
const NOT_ASKED = new Set(["name", "sources", "confidence"]);

type Answer = {
  found: boolean;
  through?: number;
  why?: string;
  people: Record<string, unknown>[];
  episode: Record<string, unknown>;
  /** The checklist's questions it answers. */
  answered?: string[];
};
type Source = { id: string; name: string; credit: string; feed: { read: (tables: Record<string, unknown>, ask: unknown) => Answer } };
type Fact = { kind: string; name: string; eventType: string | null; method: string | null; units: number | null; juryVotes: number | null; postMerge: boolean };

export type CheckMark = "missed" | "wrong" | "ok" | "split" | "unchecked" | "differs";

export interface CheckMoment extends Fact {
  key: string;
  /** "Chosen for reward", "Voted Out". */
  label: string;
  /** Its result in the games (to take out), or null: not in them. */
  factId: string | null;
  inGames: boolean;
  /** An admin decided it. */
  locked: boolean;
  /** The sources that say it happened, and that say it didn't (their ids). */
  yes: string[];
  no: string[];
  mark: CheckMark;
  /** What a fix takes unless it's unticked. */
  pick: boolean;
  /** It rests on the AI's look alone. */
  soft: boolean;
  /** The sources' count or way out, where it isn't the games' (said, not changed here). */
  theirUnits: number | null;
  theirMethod: string | null;
  /** The new answer contradicts itself on it (an episode looked up again). */
  clash?: true;
  /** The old answer and the new one don't agree on who left: never ticked by itself. */
  exits?: true;
  /** Its opposite in the other answer ("Picked", "Not picked"): one choice between the two. */
  pair?: string;
  /** What it can't be so beside, by key; and the question they're answers to ("Immunity challenge: who won?"). */
  against?: string[];
  ask?: string;
  /** A person took it out by hand. */
  struck?: true;
}

export interface CheckSource {
  id: string;
  name: string;
  /** It had the episode. */
  has: boolean;
  /** The last episode it has, when it doesn't have this one yet. */
  through: number | null;
  /** It couldn't be reached. */
  failed: boolean;
  /** An AI's fresh look at what no source answers (the chain's last link), not a source of the show's own. */
  ai: boolean;
}

export interface ResultsCheck {
  /** ready: at least one source had the episode. none: the show has no sources of its own. not-yet: none has the episode
   *  yet. failed: none could be reached. */
  state: "ready" | "none" | "not-yet" | "failed";
  sources: CheckSource[];
  people: { name: string; photo: string | null; moments: CheckMoment[] }[];
  /** The show's moments, for adding one by hand. */
  events: { id: string; label: string }[];
  counts: { missed: number; wrong: number; split: number };
  /** How many of the show's questions no source answers (all of them, with no sources): what the AI can be asked. */
  uncovered: number;
  /** The AI's part: whether our bot can be asked here; off (not asked), asked (its answer is in), down (it couldn't be
   *  asked), or unread (it answered in a form that couldn't be read). */
  ai: { can: boolean; state: "off" | "asked" | "down" | "unread"; asked: number; looks: string[] };
  games: number;
  /** Past the episode's final results: a change is told (unless Tell players is off). */
  finalPassed: boolean;
  /** The viewer has seen the episode (else the desk hides names). */
  seen: boolean;
  n: number;
  /** What's in the games as this was read: a fix sends it back, and is refused if they've moved since. */
  version: string;
  /** How long a fix's notice waits for its Undo. */
  holdMs: number;
  /** An episode looked up again: which new answer this compares with what's in (a fix sends it back), else null. */
  again: string | null;
  /** Its write-up, beside the one there now; null when it has none, or the viewer hasn't seen the episode. */
  recap: { was: string | null; now: string } | null;
  /** What results can't be all at once on this show, and what a big night is: the button says so before a save is refused (lib/game/results-sanity.js). */
  sanity: { rules: SanityRules; worth: Record<string, number>; best: number };
}

/** A new answer to compare: the parts of one go by link (`round:<id>`), or a look our bot took (`run:<run>`). */
interface NewAnswer {
  people: Record<string, unknown>[];
  episode: Record<string, unknown>;
  /** Who it says both left and didn't. */
  clash: { name: string; method: string | null }[];
  story: { headline: string | null; summary: string | null } | null;
  asks: Ask[];
}
const said = (v: unknown) => v != null && v !== "" && v !== "unknown" && !(Array.isArray(v) && !v.length);

async function newAnswer(seasonId: string, n: number, again: string): Promise<NewAnswer> {
  const [how, id] = again.split(":");
  const one = how === "run" ? await askByRun(id ?? "") : null;
  const asks = how === "round" ? await roundAnswers(seasonId, n, id ?? "") : one && one.seasonId === seasonId && one.episode === n && one.answer ? [one] : [];
  if (!asks.length) throw new HttpError(404, "That answer has expired. Look the episode up again.");
  const by = new Map<string, Record<string, unknown>>();
  const episode: Record<string, unknown> = {};
  const clash = new Set<string>();
  // Part by part: the first says who went home, each group's part says everything about its people.
  for (const a of asks) {
    for (const name of (a.answer!.clash as string[] | undefined) ?? []) clash.add(name);
    for (const [k, v] of Object.entries(a.answer!.episode ?? {})) if (said(v)) episode[k] = v;
    for (const p of a.answer!.people) {
      const name = String(p.name);
      const was = by.get(name) ?? { name };
      if (said(was.leftTheGame) && said(p.leftTheGame) && was.leftTheGame !== p.leftTheGame) clash.add(name);
      by.set(name, { ...was, ...Object.fromEntries(Object.entries(p).filter(([k, v]) => said(v) || !(k in was))) });
    }
  }
  // Said both ways: neither is taken. The person decides.
  const both = [...clash].map((name) => ({ name, method: (by.get(name)?.exitMethod as string | null | undefined) ?? null }));
  for (const { name } of both) if (by.has(name)) Object.assign(by.get(name)!, { leftTheGame: "unknown", exitMethod: null });
  return { people: [...by.values()], episode, clash: both, story: asks.map((a) => a.answer!.story).find((x) => x?.summary) ?? null, asks };
}

/** What a result that isn't a moment or a way out reads as. */
const wordsOf = (f: { kind: string; method: string | null; eventType: string | null }) =>
  f.kind === "noexit" ? "Nobody went home" : f.kind === "exiled" ? "Exiled" : f.kind === "group" ? `Moved to ${f.method}` : f.kind === "prop" ? propLabel(f.eventType ?? "", f.method ?? "") : f.kind === "holding" ? holdingLabel(f.eventType ?? "", f.method ?? "") : (f.method ?? "Left the game");
/** Whose a result about nobody is listed under. */
const EVERYONE = "The episode";

/** The results in the games, as one short word: the same results, the same word. */
const versionOf = (ids: string[]) => createHash("sha256").update([...ids].sort().join(",")).digest("base64url").slice(0, 12);

const UA = "Mozilla/5.0 (compatible; GameYourShow-show-sources/1.0; +https://www.gameyourshow.com; reads a page an hour at most)";
const KEEP_MS = 10 * 60 * 1000;
/** A source's answer for an episode, kept ten minutes (survivoR's files are 18 MB together: the files themselves aren't kept). */
const kept = new Map<string, { at: number; answer: Answer }>();

async function readFeed(source: Source, ask: { season: number; episode: number } & Record<string, unknown>): Promise<Answer> {
  const key = `${source.id}|${ask.season}|${ask.episode}|${(ask.people as string[]).join(",")}`;
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.answer;
  const wanted = tablesOf(source, ask) as { name: string; url: string }[];
  if (!wanted.length) return { found: false, through: 0, people: [], episode: {} };
  const tables = Object.fromEntries(
    await Promise.all(
      wanted.map(async (t) => {
        const res = await fetch(t.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45_000), cache: "no-store" });
        if (!res.ok) throw new Error(`${source.id}: ${t.name} answered ${res.status}`);
        return [t.name, await res.json()] as const;
      })
    )
  );
  const answer = source.feed.read(tables, ask);
  if (answer.found) kept.set(key, { at: Date.now(), answer });
  return answer;
}

const lower = (s: string) => s.trim().toLowerCase();

/** The episode's results beside what the show's own sources say. Reads; writes nothing. */
export async function checkResults(user: SessionUser, seasonId: string, nIn: unknown, opts: { ai?: boolean; ask?: string | null; again?: string | null; plan?: (p: AskPlan) => void } = {}): Promise<ResultsCheck> {
  const page = await deskEpisode(user, seasonId, nIn);
  const n = page.n;
  if (!page.aired) throw new HttpError(400, `Episode ${n} hasn't aired yet`);
  const { rows: seasons } = await pool.query<{ slug: string; name: string; listing: unknown; number: number; show_id: string }>(
    "SELECT s.slug, s.name, s.listing, ss.season_number AS number, ss.show_id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
    [seasonId]
  );
  const season = seasons[0];
  const { rows: live } = await pool.query<{ id: string; kind: string; event_type: string | null; castaway_name: string; method: string | null; units: string | number | null; jury_votes: number | null; post_merge: boolean | null; locked: boolean }>(
    `SELECT id, kind, event_type, castaway_name, COALESCE(applied->>'method', method) AS method, units, jury_votes, post_merge, locked_at IS NOT NULL AS locked
       FROM season_decisions d WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND ${stillCounted("d", 3)} ORDER BY created_at`,
    [seasonId, n, await goneResults(pool, seasonId)]
  );
  const inGames = live.map((f) => ({
    id: f.id,
    kind: f.kind,
    name: f.castaway_name,
    eventType: f.event_type || null,
    method: f.method || null,
    units: f.units == null ? null : Number(f.units),
    juryVotes: f.jury_votes,
    postMerge: !!f.post_merge,
    locked: f.locked,
  }));

  const show = { name: season.name };
  // Looked up again: the one thing to compare with is the new answer (our bot's, asked now, or the one that came home).
  let again = opts.again && opts.again !== "bot" ? opts.again : null;
  let fresh = again ? await newAnswer(seasonId, n, again) : null;
  const feeds = (opts.again ? [] : feedsFor(show)) as unknown as Source[];
  const sources: CheckSource[] = [];
  const read: { id: string; answer: Answer; soft?: boolean }[] = [];
  let held: Fact[] = [];
  const marks: CheckedFact[] = [];
  let uncovered = 0;
  /** What each moment is worth on this show. */
  const worth = new Map<string, unknown>();
  let ai: ResultsCheck["ai"] = { can: askBotConfigured, state: "off", asked: 0, looks: [] };
  /** The AI's looks counted in this read (their runs): ones taken before (`ask`), then one taken now (`ai`). */
  const looks: string[] = [];
  {
    const ctx = (await resolveSeasonResearchContext(pool, season.slug, season.number, n)) as Awaited<ReturnType<typeof resolveSeasonResearchContext>> & {
      showId: string;
      format: { data?: { research?: { checklist?: { key: string }[]; episodeFields?: { key: string }[] }; exitMethods?: string[] }; hasMerge?: boolean };
    };
    const data = ctx.format.data;
    for (const e of (data as { events?: { id: string; defaultPoints?: unknown }[] } | undefined)?.events ?? []) worth.set(e.id, e.defaultPoints);
    const checklist = data?.research?.checklist;
    if (checklist) {
      const episodeFields = data?.research?.episodeFields ?? [];
      await Promise.all(
        feeds.map(async (source) => {
          const ask = { show: covers(source, show), season: season.number, episode: n, people: ctx.castNames, called: ctx.called, checklist, episodeFields, exitMethods: data?.exitMethods ?? [], hasMerge: !!ctx.format.hasMerge };
          try {
            const answer = await readFeed(source, ask);
            sources.push({ id: source.id, name: source.name, has: !!answer.found, through: answer.found ? null : (answer.through ?? null), failed: false, ai: false });
            if (answer.found) read.push({ id: source.id, answer });
          } catch (e) {
            console.error(`[results-check] ${source.id} couldn't be read:`, e instanceof Error ? e.message : e);
            sources.push({ id: source.id, name: source.name, has: false, through: null, failed: true, ai: false });
          }
        })
      );
      // In the registry's order, whatever order they answered in.
      const order = new Map(feeds.map((f, i) => [f.id, i]));
      const at = (id: string) => order.get(id) ?? 99;
      sources.sort((x, y) => at(x.id) - at(y.id));
      read.sort((x, y) => at(x.id) - at(y.id));
      // What no source that had the episode answers: the AI's part (every question, for a show with no sources of its own).
      const answered = new Set(read.flatMap((r) => r.answer.answered ?? []));
      const rest = checklist.map((f) => f.key).filter((k) => !NOT_ASKED.has(k) && !answered.has(k));
      uncovered = opts.again ? 0 : rest.length;
      if (opts.again === "bot") {
        if (!askBotConfigured) throw new HttpError(503, "Our bot can't be asked here. Ask ChatGPT yourself.");
        const prompt = (await buildPasteImportPrompt(pool, season.slug, season.number, n, { structured: true })).prompt as string;
        const { answer } = await askBot(prompt, { budgetMs: 240_000, use: { feature: "results-check-again", seasonId, episode: n } }).catch((e) => {
          console.error("[results-check] our bot couldn't look again:", e instanceof Error ? e.message : e);
          throw new HttpError(503, "Our bot didn't answer. Nothing was changed. Try again, or ask ChatGPT yourself.");
        });
        const run = (await Research.researchFromPaste(pool, season.slug, season.number, n, answer, { structured: true, dry: true, merge: true, fill: true, checkEpisode: true })) as { submitted?: { castaways?: Record<string, unknown>[] } & Record<string, unknown> };
        const { castaways = [], ...whole } = run.submitted ?? {};
        const keys = new Set(episodeFields.map((f) => f.key).concat("merged"));
        again = `run:${await keepLook({ kind: "results-check-bot", seasonId, episode: n, userId: user.id, keys: rest, answer: { people: castaways, episode: Object.fromEntries(Object.entries(whole).filter(([k]) => keys.has(k))) } })}`;
        fresh = await newAnswer(seasonId, n, again);
      }
      if (fresh) {
        read.push({ id: "again", answer: { found: true, people: fresh.people, episode: fresh.episode } });
        sources.push({ id: "again", name: "the new answer", has: true, through: null, failed: false, ai: false });
      } else if (opts.ai && rest.length) {
        ai = { can: askBotConfigured, state: "down", asked: rest.length, looks: [] };
        if (askBotConfigured) {
          try {
            // No source had the episode: the whole question, as the bot's own runs ask it. Else only what's left.
            const whole = !answered.size;
            const prompt = whole
              ? ((await buildPasteImportPrompt(pool, season.slug, season.number, n, { structured: true })).prompt as string)
              : Research.buildPastePrompt({ ...ctx, format: Research.onlyFormat(ctx.format, rest) }, [], { structured: true });
            // The ladder (docs/AI-USAGE.md): what the show's own sources answered isn't asked.
            const questions = checklist.filter((f) => !NOT_ASKED.has(f.key)).length;
            const asked = whole ? questions : rest.length;
            const ladder = { questions, asked, reused: questions - asked, reusedBy: { sources: questions - asked } };
            const { answer } = await askBot(prompt, { budgetMs: 240_000, use: { feature: "results-check", seasonId, episode: n, ladder } });
            ai = { can: true, state: "unread", asked: rest.length, looks: [] };
            // Read as any pasted answer is (for just those questions, when it was only asked those); nothing is filed (dry).
            const run = (await Research.researchFromPaste(pool, season.slug, season.number, n, answer, { structured: true, ...(whole ? {} : { only: rest }), dry: true, merge: true, fill: true, checkEpisode: true })) as { submitted?: { castaways?: Record<string, unknown>[] } };
            const people = (run.submitted?.castaways ?? []).map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k === "name" || rest.includes(k))));
            // Kept, so the next read (the second look, or the check opened again) counts it beside the others.
            const kept = await keepLook({ kind: "results-check-bot", seasonId, episode: n, userId: user.id, keys: rest, answer: { people, episode: {} } });
            looks.push(kept);
            read.push({ id: `ai:${kept}`, answer: { found: true, people, episode: {} }, soft: true });
            sources.push({ id: `ai:${kept}`, name: "AI", has: true, through: null, failed: false, ai: true });
            ai = { can: true, state: "asked", asked: rest.length, looks: [] };
          } catch (e) {
            console.error("[results-check] the AI couldn't be asked:", e instanceof Error ? e.message : e);
          }
        }
      } else if (opts.ai) ai = { can: askBotConfigured, state: "asked", asked: 0, looks: [] };
      // The same look, carried to ChatGPT by the person and brought home in its link's address (ai-asks.ts).
      // Each is a look of its own: two that agree are what's trusted (sources/check.js).
      for (const run of [...new Set((opts.ask ?? "").split(",").filter(Boolean))].slice(0, 6)) {
        const asked = await askByRun(run);
        if (!asked || asked.seasonId !== seasonId || asked.episode !== n || !asked.answer) continue;
        const keys = new Set(asked.keys);
        const people = asked.answer.people.map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k === "name" || keys.has(k))));
        looks.unshift(run);
        read.unshift({ id: `ai:${run}`, answer: { found: true, people, episode: {} }, soft: true });
        sources.push({ id: `ai:${run}`, name: "AI", has: true, through: null, failed: false, ai: true });
        if (ai.state === "off") ai = { can: askBotConfigured, state: "asked", asked: asked.keys.length, looks: [] };
      }
      ai = { ...ai, looks };
      // What a question to carry would ask, for askYourself.
      opts.plan?.({ ctx, checklist, episodeFields, exitMethods: data?.exitMethods ?? [], answered: [...answered], rest, showName: season.name, askedAs: askedAs(season), seasonNumber: season.number });
      if (read.length) {
        const { rows: stored } = await pool.query<{ payload: { castaways?: unknown[] } }>(
          "SELECT payload FROM episode_research WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source = 'combined'",
          [season.show_id, season.number, n]
        );
        const heldPayload = stored[0]?.payload?.castaways?.length ? stored[0].payload : null;
        // Looked up again, an answer with nobody out says so, as it would when it's filed (never when it's unsure who): its link names who
        // left with a code, and one for nobody.
        const whole = (list: Fact[]) => (fresh && !fresh.clash.length ? (withNobodyOut(list.map((f) => ({ ...f, castawayName: f.name }) as unknown as SubmittedFact), { exitMethods: data?.exitMethods }, true) as unknown as Fact[]).map((f) => ({ ...f, name: f.name ?? "", eventType: f.eventType ?? null, method: f.method ?? null, units: f.units ?? null, juryVotes: f.juryVotes ?? null, postMerge: !!f.postMerge })) : list);
        const items = async (payload: unknown): Promise<Fact[]> =>
          whole((await researchItems(pool, seasonId, ctx as never, payload)).map((i) => ({
            kind: i.kind,
            name: i.name,
            eventType: i.eventType || null,
            method: i.method || null,
            units: i.units == null ? null : Number(i.units),
            juryVotes: i.juryVotes ?? null,
            postMerge: !!i.postMerge,
          })));
        const payloadOf = toPayload as unknown as (read: Answer, o: { checklist: unknown[]; episodeFields: unknown[]; confidence: string }) => unknown;
        const own = new Map<string, unknown>(read.map((r) => [r.id, payloadOf(r.answer, { checklist, episodeFields, confidence: "high" })]));
        held = heldPayload ? await items(heldPayload) : [];
        const each = [];
        for (const r of read) {
          const onOthers: Record<string, Fact[]> = {};
          for (const o of read) if (o.id !== r.id) onOthers[o.id] = await items(layOver(own.get(o.id), r.answer));
          each.push({ id: r.id, soft: !!r.soft, own: await items(own.get(r.id)), onHeld: heldPayload ? await items(layOver(heldPayload, r.answer)) : [], onOthers });
        }
        marks.push(...checkFacts({ live: inGames, held, sources: each, again: !!fresh }));
      }
    }
  }
  // A new moment worth nothing on this show changes nobody's score: not something to decide.
  if (fresh) {
    for (const m of marks) if (m.mark === "missed" && m.kind === "event" && !m.pair && worth.get(m.eventType ?? "") === 0) Object.assign(m, { mark: "unchecked", pick: false });
  }
  // Whoever the new answer says both about: shown, never ticked by itself.
  const clashing = new Set<string>();
  for (const c of fresh?.clash ?? []) {
    const key = keyOf({ kind: "elimination", name: c.name });
    clashing.add(key);
    const there = marks.find((m) => m.key === key);
    if (there) Object.assign(there, { mark: "split", pick: false });
    // Not said how: it would go in as the show's Other.
    else if (c.method || page.choices.methods.includes("Other")) marks.push({ key, kind: "elimination", name: c.name, eventType: null, method: c.method ?? "Other", units: null, juryVotes: null, postMerge: inGames.some((f) => f.postMerge), factId: null, inGames: false, locked: false, yes: ["again"], no: ["again"], mark: "split", pick: false, soft: false, theirUnits: null, theirMethod: null });
  }
  if (!marks.length) marks.push(...checkFacts({ live: inGames, held, sources: [] }));
  // What goes against a result that's settled, or can't be so beside another, is never ticked; nor is one a person took out.
  const [rules, odd, { rows: struck }] = await Promise.all([
    rulesFor(seasonId, n),
    oddWorth(seasonId, n),
    pool.query<{ kind: string; name: string; eventType: string | null }>(
      `SELECT kind, castaway_name AS name, event_type AS "eventType" FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'rejected' AND locked_at IS NOT NULL AND locked_by IS NOT NULL`,
      [seasonId, n]
    ),
  ]);
  settlePicks(marks, rules, { again: !!fresh, struck: new Set(struck.map(keyOf)) });

  const eventLabel = new Map(page.choices.events.map((e) => [e.id, e.label]));
  const factLabel = new Map(page.facts.map((f) => [f.id, f.label]));
  const photos = new Map<string, string | null>();
  for (const f of page.facts) if (f.name) photos.set(lower(f.name), f.photo);
  for (const c of page.choices.cast) photos.set(lower(c.name), c.photo);
  // Someone who left is no longer one of the choices, and a result new to the games brings no face: the season's own cast has it.
  const { rows: faces } = await pool.query<{ name: string; photo_url: string | null }>("SELECT name, photo_url FROM season_cast WHERE season_id = $1", [seasonId]);
  for (const c of faces) if (!photos.get(lower(c.name))) photos.set(lower(c.name), publicMediaSrc(c.photo_url));
  const RANK: Record<CheckMark, number> = { wrong: 0, missed: 1, differs: 1, split: 2, ok: 3, unchecked: 4 };
  const moments: CheckMoment[] = marks.map((m) => ({
    ...m,
    name: m.name || EVERYONE,
    mark: m.mark as CheckMark,
    ...(clashing.has(m.key) ? { clash: true as const } : {}),
    label: (m.factId && factLabel.get(m.factId)) || (m.kind === "event" ? (eventLabel.get(m.eventType ?? "") ?? m.eventType ?? "") : clashing.has(m.key) && m.method === "Other" ? "Left the game" : wordsOf(m)),
  }));
  const names = [...new Set([...page.choices.cast.map((c) => c.name), ...moments.map((m) => m.name)])].filter(Boolean);
  const people = names.map((name) => ({
    name,
    photo: photos.get(lower(name)) ?? null,
    moments: moments.filter((m) => lower(m.name) === lower(name)).sort((a, b) => RANK[a.mark] - RANK[b.mark]),
  }));
  // The new write-up beside the one there, for someone who has seen it.
  let recap: ResultsCheck["recap"] = null;
  const told = fresh?.story?.summary ? capRecap(plainRecap(fresh.story.summary), 1000) : null;
  const { rows: known } = told ? await pool.query<{ name: string; goesBy: string | null }>('SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1', [seasonId]) : { rows: [] };
  if (told && (await seenThrough(user.id, seasonId)) >= n && !aboutOthers([told], known.map((r) => r.name), calledIn(known))) {
    const { rows } = await pool.query<{ summary: string | null }>("SELECT summary FROM season_episodes WHERE season_id = $1 AND number = $2", [seasonId, n]);
    if (rows[0]?.summary !== told) recap = { was: rows[0]?.summary ?? null, now: told };
  }
  const count = (mark: CheckMark) => moments.filter((m) => m.mark === mark).length;
  return {
    state: read.length ? "ready" : !feeds.length ? "none" : sources.length && sources.every((s) => s.failed) ? "failed" : "not-yet",
    sources,
    people,
    events: page.choices.events,
    counts: { missed: count("missed"), wrong: count("wrong"), split: count("split") },
    uncovered,
    ai,
    games: page.games,
    finalPassed: !!page.finalAt?.passed,
    seen: page.seen,
    n,
    version: versionOf(live.map((f) => f.id)),
    holdMs: TELL_HOLD_MS,
    again,
    recap,
    sanity: { rules, ...odd },
  };
}

/** What a question someone carries to ChatGPT would ask (checkResults hands it to askYourself). */
type AskPlan = { ctx: { castNames: string[]; called: Called }; checklist: { key: string }[]; episodeFields: { key: string }[]; exitMethods: string[]; answered: string[]; rest: string[]; showName: string; askedAs: string; seasonNumber: number };

/**
 * The AI's look by hand (the user, 2026-12-14: "a parallel short link 3 button press option in case i dont want to use our
 * bot"): the same cut-down question, in codes, parked as a brief; ChatGPT answers with one link whose address carries the
 * answer home (src/app/r/route.ts). Answers `{ run, code }`: the page's own address makes the link (`/b/<code>`), and the
 * check read with `ask: run` includes the answer once it's back. `origin`: the site, for the address inside the question.
 */
export async function askYourself(user: SessionUser, seasonId: string, nIn: unknown, origin: string): Promise<{ run: string; code: string; asked: number; skipped: number }> {
  let plan: AskPlan | null = null;
  const page = await checkResults(user, seasonId, nIn, { plan: (p) => (plan = p) });
  const p = plan as AskPlan | null;
  if (!p || !p.rest.length) throw new HttpError(409, "There's nothing left to ask: the sources answer every question");
  const n = page.n;
  const book = (makeBook as unknown as (o: Record<string, unknown>) => Book)({ checklist: p.checklist, episodeFields: p.episodeFields, exitMethods: p.exitMethods, people: p.ctx.castNames, drop: p.answered, rand: serverRand });
  if (!book.questions.length) throw new HttpError(409, "What's left to ask needs an answer in words, which a link can't carry. Ask our bot instead.");
  const whole = !p.answered.length;
  const question = (buildQuestion as unknown as (book: Book, o: Record<string, unknown>) => string)(book, {
    show: p.askedAs,
    called: p.ctx.called,
    season: p.seasonNumber,
    episode: n,
    origin: `${origin}/r`,
    pages: whole ? pagesFor({ name: p.showName }, { season: p.seasonNumber, episode: n }) : [],
  });
  const code = await saveBrief(question, user.id);
  // The ladder (docs/AI-USAGE.md): what the show's own sources answered isn't asked.
  const questions = p.answered.length + p.rest.length;
  const ladder = { questions, asked: p.rest.length, reused: p.answered.length, reusedBy: { sources: p.answered.length } };
  await createAsk({ kind: "results-check", seasonId, episode: page.n, userId: user.id, book, keys: book.questions.map((q) => q.key), briefCode: code, promptChars: question.length, use: { ladder } });
  return { run: book.run, code, asked: book.questions.length, skipped: book.skipped.length };
}

/** Whether an ask's answer has come home yet (the sheet asks every few seconds while it waits). */
export async function askState(seasonId: string, run: string): Promise<{ answered: boolean; refused: string | null }> {
  const asked = await askByRun(run);
  if (!asked || asked.seasonId !== seasonId) throw new HttpError(404, "That question has expired");
  return { answered: asked.answered, refused: asked.refused };
}

type AddIn = { kind?: unknown; name?: unknown; eventType?: unknown; method?: unknown; units?: unknown; juryVotes?: unknown; postMerge?: unknown };

/**
 * Fix the episode's results in one go (tier 2, Undo): `add` results (each a person in the cast and one of the show's moments,
 * or a way out) and `remove` results in the games (their ids). A "results changed" notice goes only when `tell` is true. What can't be so is refused,
 * with why; what only might not be (another winner, a night far over anybody's best) is too, until `sure` says a person means it.
 */
export async function fixResults(
  user: SessionUser,
  seasonId: string,
  nIn: unknown,
  body: { add?: unknown; remove?: unknown; tell?: unknown; sources?: unknown; version?: unknown; again?: unknown; take?: unknown; recap?: unknown; sure?: unknown }
): Promise<{ changeId: string; text: string; added: number; removed: number; changed: number }> {
  const page = await deskEpisode(user, seasonId, nIn);
  const n = page.n;
  if (!page.aired) throw new HttpError(400, `Episode ${n} hasn't aired yet`);
  const tell = body.tell === true;
  const { rows: live } = await pool.query<{ id: string; kind: string; event_type: string | null; castaway_name: string; method: string | null; units: string | null; post_merge: boolean | null }>(
    `SELECT id, kind, event_type, castaway_name, COALESCE(applied->>'method', method) AS method, units, post_merge FROM season_decisions d WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND ${stillCounted("d", 3)}`,
    [seasonId, n, await goneResults(pool, seasonId)]
  );
  if (typeof body.version === "string" && body.version !== versionOf(live.map((f) => f.id))) throw new HttpError(409, "The results changed while this was open. This is how they stand now.");
  // An episode looked up again: what was chosen is named by key, and read again here from the answer itself.
  const again = typeof body.again === "string" ? body.again : null;
  const compared = again ? await checkResults(user, seasonId, n, { again }) : null;
  const take = new Set(Array.isArray(body.take) ? (body.take as unknown[]).filter((x): x is string => typeof x === "string") : []);
  const chosen = (compared?.people.flatMap((p) => p.moments) ?? []).filter((m) => take.has(m.key));
  const changed = chosen.filter((m) => m.inGames && m.factId && m.mark === "differs");
  const recap = body.recap === true ? (compared?.recap ?? null) : null;
  const liveKeys = new Set(live.map((f) => `${f.kind}|${lower(f.castaway_name)}|${f.event_type ?? ""}`));
  // Anyone on the season's cast (someone voted out this episode is no longer "still in").
  const { rows: castRows } = await pool.query<{ name: string }>("SELECT name FROM season_cast WHERE season_id = $1", [seasonId]);
  const cast = new Map([...castRows.map((c) => c.name), ...page.choices.cast.map((c) => c.name), ...page.facts.map((f) => f.name).filter(Boolean)].map((name) => [lower(name), name]));
  const events = new Set(page.choices.events.map((e) => e.id));
  const postMerge = live.some((f) => f.post_merge);

  const adds: SubmittedFact[] = [];
  const seen = new Set<string>();
  for (const a of Array.isArray(body.add) ? (body.add as AddIn[]) : []) {
    const name = typeof a?.name === "string" ? cast.get(lower(a.name)) : undefined;
    if (!name) throw new HttpError(400, `${typeof a?.name === "string" ? a.name : "That person"} isn't in this season's cast`);
    const units = Number.isFinite(Number(a.units)) && a.units != null ? Number(a.units) : null;
    let fact: SubmittedFact;
    if (a.kind === "event") {
      if (typeof a.eventType !== "string" || !events.has(a.eventType)) throw new HttpError(400, "That isn't one of this show's moments");
      fact = { kind: "event", castawayName: name, eventType: a.eventType, units, juryVotes: Number.isInteger(a.juryVotes) ? (a.juryVotes as number) : null, postMerge: typeof a.postMerge === "boolean" ? a.postMerge : postMerge, confidence: "high" };
    } else if (a.kind === "elimination") {
      if (typeof a.method !== "string" || !page.choices.methods.includes(a.method)) throw new HttpError(400, "That isn't a way to leave this show");
      fact = { kind: "elimination", castawayName: name, method: a.method, juryVotes: Number.isInteger(a.juryVotes) ? (a.juryVotes as number) : null, postMerge: typeof a.postMerge === "boolean" ? a.postMerge : postMerge, confidence: "high" };
    } else throw new HttpError(400, "A moment or a way out");
    const key = `${fact.kind}|${lower(name)}|${fact.eventType ?? ""}`;
    if (liveKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    adds.push(fact);
  }
  for (const m of chosen) {
    if (m.inGames || seen.has(m.key)) continue;
    seen.add(m.key);
    adds.push({ kind: m.kind as SubmittedFact["kind"], castawayName: m.kind === "noexit" ? "" : m.name, eventType: m.eventType, method: m.method, units: m.units, juryVotes: m.juryVotes, postMerge: m.postMerge, confidence: "high" });
  }
  const removeIds = [...new Set(Array.isArray(body.remove) ? (body.remove as unknown[]).filter((x): x is string => typeof x === "string") : [])].filter((id) => live.some((f) => f.id === id));
  if (!adds.length && !removeIds.length && !changed.length && !recap) throw new HttpError(409, "Nothing to change: it's all as it is in the games already");

  // How it would all stand, by the same rules the page asks by.
  const before = live.map((f) => ({ id: f.id, kind: f.kind, name: f.castaway_name, eventType: f.event_type, method: f.method, units: f.units == null ? null : Number(f.units) }));
  const after = [
    ...before.filter((f) => !removeIds.includes(f.id)).map((f) => ((c) => (c ? { ...f, method: c.theirMethod ?? f.method, units: c.theirUnits ?? f.units } : f))(changed.find((m) => m.factId === f.id))),
    ...adds.map((a) => ({ kind: a.kind, name: a.castawayName, eventType: a.eventType ?? null, method: a.method ?? null, units: a.units ?? null })),
  ];
  const [rules, odd] = await Promise.all([rulesFor(seasonId, n), oddWorth(seasonId, n)]);
  const wrong = problemsIn(after, rules, { before, ...odd, labels: Object.fromEntries(page.choices.events.map((x) => [x.id, x.label])) }).filter((p) => !p.sure || body.sure !== true);
  if (wrong.length) throw new HttpError(422, [...wrong].sort((a, b) => Number(a.sure) - Number(b.sure)).map((p) => p.text).join(" "));

  let told: { was: { summary: string | null; headline: string | null }; now: string } | null = null;
  if (recap && again) {
    const { rows } = await pool.query<{ summary: string | null; headline: string | null }>("SELECT summary, headline FROM season_episodes WHERE season_id = $1 AND number = $2", [seasonId, n]);
    told = { was: { summary: rows[0]?.summary ?? null, headline: rows[0]?.headline ?? null }, now: recap.now };
    const headline = plainHeadline((await newAnswer(seasonId, n, again)).story?.headline);
    await saveRecaps(seasonId, new Map([[n, recap.now]]), headline ? new Map([[n, headline]]) : new Map(), pool, { over: true });
  }
  await refuseTestPlayer(user.id, "fill in results");
  const from = Array.isArray(body.sources) ? (body.sources as unknown[]).filter((s): s is string => typeof s === "string").slice(0, 8) : [];
  // Its line in History with what it wrote: the line is how anything else knows whose locks those are (community-results.ts decidedOn).
  const { changeId, addIds } = await tx(async (client) => {
    const w = await writeFix(client, {
      seasonId,
      episode: n,
      add: adds,
      remove: removeIds,
      change: changed.map((m) => ({ id: m.factId!, method: m.theirMethod, units: m.theirUnits })),
      by: user.id,
      sender: { userId: user.id, couchId: null },
      provenance: { via: "desk", check: true, sources: from },
    });
    const what = [w.addIds.length && `${w.addIds.length} added`, removeIds.length && `${removeIds.length} taken out`, changed.length && `${changed.length} changed`, told && "a new recap"].filter(Boolean).join(", ");
    const text = `Episode ${n} corrected: ${what}, by you${tell ? "" : " · nobody told"}`;
    return { changeId: await logEpisode(user, seasonId, n, text, { ...undoOf(w), quiet: !tell, at: Date.now(), recap: told && { seasonId, n, ...told } }, undefined, client), addIds: w.addIds };
  });
  if (again) await closeRound((await newAnswer(seasonId, n, again)).asks);
  // Told once its Undo has left the toast, and only if it wasn't used.
  const still = async () => (await pool.query("SELECT 1 FROM admin_changes WHERE id = $1 AND undone_at IS NULL", [changeId])).rows.length > 0;
  await syncSeasonLeagues(seasonId, user.id, { quiet: !tell, hold: { ms: TELL_HOLD_MS, still } });
  return { changeId, text: `Episode ${n} corrected · ${tell ? `players hear in ${TELL_HOLD_MS / 1000} seconds` : "nobody is told"}`, added: addIds.length, removed: removeIds.length, changed: changed.length };
}

/** An episode looked up again and left as it was: the new answer is done with, nothing changes. */
export async function keepAsIs(user: SessionUser, seasonId: string, nIn: unknown, again: string): Promise<{ kept: true }> {
  const page = await deskEpisode(user, seasonId, nIn);
  await closeRound((await newAnswer(seasonId, page.n, again)).asks);
  return { kept: true };
}

/**
 * A fix's Undo (`changeId`, its line in the desk's History; `u`, how that says it's taken back): its answer by hand stops counting, every result
 * goes back as it was, and every league follows (told or not, as the fix was). Refused while a later change to one of the same results stands:
 * what this one found would go back over it. All of it in one transaction under the episode's lock, its line marked undone with it, so two taps
 * at once, or a fix landing as one is undone, can't cross.
 *
 * It changes what the fix changed and nothing else on the episode. What was there is the row it was, and is settled again only if something has
 * been said of the episode since; what the fix made goes, now its answer is withdrawn, unless somebody else has reported it too.
 */
export async function restoreFix(changeId: string, u: Record<string, unknown>, userId: string): Promise<void> {
  // Taken back while its notice was still held: nobody was told, so nobody is told of the Undo either.
  const held = typeof u.at === "number" && Date.now() - u.at < TELL_HOLD_MS + 2000;
  const researchId = typeof u.researchId === "string" ? u.researchId : null;
  const fixId = typeof u.fixId === "string" ? u.fixId : null;
  const line = (await pool.query<{ season: string; episode: number; at: Date }>("SELECT entity_id AS season, (after->>'episode')::int AS episode, created_at AS at FROM admin_changes WHERE id = $1", [changeId])).rows[0];
  await tx(async (client) => {
    await lockEpisode(client, line.season, line.episode);
    if (!(await client.query("SELECT 1 FROM admin_changes WHERE id = $1 AND undone_at IS NULL", [changeId])).rowCount) throw new HttpError(409, "That's already been undone");
    if ((await heldOn(client, line.season)).has(changeId)) throw new HttpError(409, CHANGED_SINCE);
    if (researchId && !(await client.query("UPDATE episode_research SET withdrawn_at = COALESCE(withdrawn_at, now()) WHERE id = $1", [researchId])).rowCount) throw new HttpError(404, "That answer isn't here any more");
    const r = u.recap as { seasonId: string; n: number; was: { summary: string | null; headline: string | null }; now: string } | null | undefined;
    // Only while it's still the one this fix wrote.
    if (r) await client.query("UPDATE season_episodes SET summary = $3, headline = $4, summary_at = now() WHERE season_id = $1 AND number = $2 AND summary = $5", [r.seasonId, r.n, r.was.summary, r.was.headline, r.now]);
    // One that's gone since (its episode cleared) has nothing to go back to. (A line written before 2026-12-22 keeps less of each: its count apart, and
    // not which ones it made.)
    const list = u.list as { id: string; before: Before | WholeBefore }[];
    const made = u.made as string[] | undefined;
    for (const { id, before } of list) {
      if ("sources" in before) await putBackWhole(client, id, before);
      else await putBack(id, before, client).catch((e) => (e instanceof HttpError && e.status === 404 ? null : Promise.reject(e)));
    }
    for (const c of (u.counts as { id: string; units: number | null }[] | undefined) ?? []) await client.query("UPDATE season_decisions SET units = $2 WHERE id = $1", [c.id, c.units]);
    await client.query("UPDATE fact_disputes SET status = 'open', settled_at = NULL, told_at = NULL WHERE id = ANY($1::uuid[]) AND status IN ('kept', 'upheld')", [(u.flags as string[] | undefined) ?? []]);
    const ids = list.map((x) => x.id);
    const again = !made || (await saidSince(client, line.season, line.episode, ids, line.at)) ? ids : made;
    if (again.length) await settleIn(client, line.season, line.episode, new Set(again));
    await turnExits(line.season, await placedBy(client, ids), client);
    // One sent from the Episodes tab (result-fixes.ts) is taken back with it.
    if (fixId) await client.query("UPDATE result_fixes SET state = 'back', settled_by = $2, settled_at = now() WHERE id = $1", [fixId, userId]);
    await client.query("UPDATE admin_changes SET undone_at = now(), undone_by = $2 WHERE id = $1", [changeId, userId]);
  });
  await syncSeasonLeagues(line.season, userId, { quiet: !!u.quiet || held || !!fixId });
  // Whoever was told of it hears that it was undone.
  if (fixId) await (await import("./result-fixes")).tellFix(fixId);
}
