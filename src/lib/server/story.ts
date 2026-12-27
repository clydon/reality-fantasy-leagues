import { after } from "next/server";
import { calledOf } from "@/lib/game/cast-name.js";
import { readAnswer } from "@/lib/game/formats/answer-codes.js";
import { makeFive, makeOne, makeSee, notesQuestion, storyQuestion } from "@/lib/game/formats/story-codes.js";
import { callMoments } from "@/lib/game/calls";
import { doesThat } from "@/lib/game/does-what";
import { kindOf } from "@/lib/game/formats/rulebook-schema.js";
import { isStory } from "@/lib/game/formats/story-moments.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { randomFrom } from "@/lib/game/seeded";
import { publicMediaSrc } from "@/lib/game/selectors";
import { askedAs } from "@/lib/game/show-asked.js";
import StateLogic from "@/lib/game/state-logic.js";
import { fillFrom } from "@/lib/game/story-fill";
import { kept as keptOf, type Notes } from "@/lib/game/story-notes";
import { askable, crowdSays, pastOf, settleOne, WAIT_MS, whoIn, type About, type Says } from "@/lib/game/story-rules";
import type { LeagueState } from "@/lib/game/types";
import { hateful } from "../../../rooms/src/filter";
import { askByRun, bringHome, createAsk, serverRand, type Ask, type Book } from "./ai-asks";
import { saveBrief } from "./ai-briefs";
import { gameHere, gameQuestions, type SeeItem } from "./answers";
import type { GameHere } from "./season-games";
import { askBot } from "./ask-bot";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool, tx } from "./db";
import { botAvailable } from "./episode-recaps";
import { seenThrough } from "./guard";
import { notifyStoryAsk } from "./push-events";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { seasonBook } from "./calls";
import { latestAired, seasonSchedules } from "./schedule";
import { seasonHeaders } from "./show-space";
import { storyKeyFor, takesBook } from "./story-key";
import { notesThrough, pastThrough } from "./story-notes";
import { askRecord, recordNight, settleByResults } from "./story-record";

// "Will we see it?" (docs/PLAN-story-games.md; docs/design-round/scripted-games-shape.md; migration 0530): the few yes or no's a game asks about each episode, on any show. What's asked, how
// it's answered, and how the people who watched settle one. Answering before you watch is the engine's (answers.ts); a game's own copy of them for its grade is story-key.ts's.
//
// SPOILERS. Whoever writes them can't know how the episode goes: they're told only our own record as far as the one before, with every name in it changed, and nothing to search (story-notes.ts). So
// a question's never shown to anybody who hasn't seen that far, and what the answers turn out to be never goes back to whoever writes the next.
//
//   ensureFive     an episode's questions, before anybody's up to it: our bot's where it can be asked, else what fits any season of the show (game/story-fill.ts). Never none
//   storyAhead     one of the next episode's, for a show nobody's playing on yet: only read, nothing's written and our bot isn't asked. Answered there, it's in the game that starts (saidAhead)
//   storyPage      the page: before it, yours to answer; once you've seen it, what everybody said and how it came out
//   getAnswers     Ask ChatGPT, for everything still open or for one alone: our bot, or a link somebody carries themselves (landStory reads it home). What our own results say never gets that far:
//                  they're answered as the results come in, and what our write-up and results say between them is asked before anything's looked up (story-record.ts)
//   sayIt          Ask the couch: what you saw, and the rest of the game's asked. settleAsk is the rule at work
//   asksFor        "Rose is asking": what somebody's being asked, for Tonight
//   runDueStory    the clock's: the next episode's five, written ahead once the one before it is settled, and the last one's open ones read out of our own record of it
//
// Nothing here ever says what ChatGPT can or can't find: one it couldn't tell is simply still open.

const LINK = "story";
const LINK_FIVE = "story-five";
/** How long our bot may take over an episode's, and over one alone. */
const ALL_MS = 200_000;
const ONE_MS = 110_000;
/** More people than this in a game, and it's settled by whoever's said (a crowd), never by waiting to hear who's left. */
const MANY = 40;
/** Where our bot's link would go: it's only read, never opened. */
const OURS = "https://www.gameyourshow.com/r";

/**
 * Whether our bot can be asked for these: it's there, and they haven't had their share of it today. Its allowance is one for the whole site, by the month (docs/HOSTING.md), and an episode's five
 * and its answers are the same for everybody on it, so this is a night's worth of different episodes. Past it: the list, and your own ChatGPT. STORY_BOT=off: never.
 */
const BOT_A_DAY = 15;
async function botMay(bot?: string): Promise<boolean> {
  if (process.env.STORY_BOT === "off" || !(await botAvailable(bot).catch(() => false))) return false;
  // (A check's stand-in costs nobody anything.)
  if (bot) return true;
  const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM ai_usage WHERE feature LIKE 'story-%' AND way = 'bot' AND at > now() - interval '24 hours'");
  return rows[0].n < BOT_A_DAY;
}

interface Season {
  id: string;
  /** As an AI's asked about it: "The Traitors (Australia)". */
  show: string;
  number: number;
  /** It's over, or a later one's begun. */
  over: boolean;
  /** Everybody in it, in the show's own order: their name, what they go by, and whether anybody's said so (else it's only their name cut short). */
  cast: { name: string; called: string; said: boolean }[];
  /** The last episode that's aired. */
  aired: number;
  episodes: number | null;
  /** A sport's: its games are asked about their own way. */
  sport: boolean;
}
async function seasonOf(seasonId: string): Promise<Season> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [{ rows }, cast, schedules] = await Promise.all([
    pool.query<{ name: string; listing: unknown; number: number; done: boolean; later: boolean; count: number | null; sport: boolean }>(
      `SELECT s.name, s.listing, s.kind = 'sport' AS sport, ss.season_number AS number, ss.status = 'completed' AS done, ss.episode_count AS count,
              EXISTS (SELECT 1 FROM show_seasons b WHERE b.show_id = ss.show_id AND b.season_number > ss.season_number AND b.premiere_date < now()) AS later
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    ),
    pool.query<{ name: string; goesBy: string | null }>('SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1 ORDER BY sort_order, lower(name)', [seasonId]),
    seasonSchedules([seasonId]),
  ]);
  const s = rows[0];
  if (!s) throw new HttpError(404, "Season not found");
  const aired = latestAired(schedules.get(seasonId));
  return {
    id: seasonId, show: askedAs(s), number: s.number, over: s.done || s.later, episodes: s.count, sport: s.sport,
    cast: cast.rows.map((c) => ({ name: c.name, called: calledOf({ name: c.name, goesBy: c.goesBy }), said: !!c.goesBy })),
    aired: s.done ? Math.max(aired, s.count ?? 0) : aired,
  };
}
/** Whether anything after this episode is out: then no words of why come back with an answer (one gave a later episode away). */
const laterOut = (s: Season, n: number) => s.over || s.aired > n;

// ---------- an episode's five ----------

/** `about`: what our results would settle it by; `line`: what in our record it grew from. */
type Written = { question: string; who: string | null; small: boolean; about?: About | null; line?: string | null; from?: number | null };
/** A question as ChatGPT sent it home, with the full stops its address couldn't carry put back in the names ("JD" is J.D., "Dr Cox" is Dr. Cox). */
function named(q: string, cast: Season["cast"]): string {
  const all = cast.flatMap((c) => [c.called, c.name, ...(/["“]([^"”]+)["”]/.exec(c.name)?.slice(1) ?? [])]);
  const dotted = [...new Set(all.flatMap((n) => [n, ...n.replace(/["“”]/g, "").split(" ")]))].filter((n) => n.includes(".") && n.length > 2).sort((a, b) => b.length - a.length);
  return dotted.reduce((t, n) => t.replace(new RegExp(`\\b${n.replace(/\./g, "").replace(/[^\w ]/g, "\\$&")}\\b(?!\\.)`, "g"), n), q);
}
/** Whose picture a question wears, by their name in the cast: by what they go by first. */
function whoOf(q: string, s: Season): string | null {
  const by = whoIn(q, s.cast.map((c) => c.called));
  return by ? (s.cast.find((c) => c.called === by)?.name ?? null) : whoIn(q, s.cast.map((c) => c.name));
}
/** What came home as questions, kept to what we'd ask, each with whose picture it wears; the last two are the small ones. Null when fewer than three are any good. */
function asFive(raw: unknown, s: Season): Written[] | null {
  if (!Array.isArray(raw)) return null;
  const good = raw.flatMap((x, i) => {
    const q = typeof x === "string" ? askable(named(x, s.cast)) : null;
    return q && !hateful(q) ? [{ question: q, who: whoOf(q, s), small: i >= raw.length - 2 }] : [];
  });
  const once = good.filter((x, i) => good.findIndex((y) => y.question.toLowerCase() === x.question.toLowerCase()) === i);
  return once.length >= 3 ? once.slice(0, 5) : null;
}
/** What fits any season of the show, dealt for this episode from what's been happening as far as the one before: the same every time, and the same whatever's come after. */
async function fromList(s: Season, n: number, seed = "story"): Promise<Written[]> {
  const [past, book] = await Promise.all([pastThrough(s.id, n - 1), seasonBook(s.id, n - 1)]);
  const parts = kindOf(book.blocks) === "talk" ? callMoments(book, 6).flatMap((m) => doesThat(m.label) ?? []) : [];
  return fillFrom(past, parts, s.cast, randomFrom(`${seed}|${s.id}|${n}`));
}

async function keepFive(s: Season, n: number, five: Written[], source: "bot" | "link" | "list", o: { book: boolean; leagueId?: string; by?: string }): Promise<boolean> {
  return tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`story:${s.id}:${n}:${o.leagueId ?? ""}:${o.book}`]);
    // Somebody's already said yes or no to what's there: it stays.
    const { rows } = await client.query<{ id: string; said: boolean }>(
      `SELECT q.id, EXISTS (SELECT 1 FROM game_answers a WHERE a.episode = $2 AND a.answer ? q.id::text) AS said FROM story_questions q
        WHERE q.season_id = $1 AND q.episode_number = $2 AND q.dropped_at IS NULL AND q.league_id IS NOT DISTINCT FROM $3::uuid AND q.book = $4`,
      [s.id, n, o.leagueId ?? null, o.book]
    );
    if (rows.some((r) => r.said) || (rows.length && source === "list")) return false;
    await client.query("UPDATE story_questions SET dropped_at = now() WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    for (const [i, q] of five.entries())
      await client.query("INSERT INTO story_questions (season_id, episode_number, league_id, position, question, who, small, source, made_by, book, about, grew_from, grew_in) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)", [
        s.id, n, o.leagueId ?? null, i + 1, q.question, q.who, q.small, source, o.by ?? null, o.book, q.about ? JSON.stringify(q.about) : null, q.line?.slice(0, 600) ?? null, q.from ?? null,
      ]);
    return true;
  // (On a season that's been, its results may be in already: answered now, for whoever comes to have seen it.)
  }).then(async (put) => (put ? (await settleByResults(s.id, n), put) : put));
}
/** What this season's been asked in its last few episodes. (Nothing that came by somebody's own link, which might know more than it should.) */
async function hadLately(seasonId: string, n: number): Promise<string[]> {
  const { rows } = await pool.query<{ question: string }>("SELECT DISTINCT question FROM story_questions WHERE season_id = $1 AND episode_number BETWEEN $2 AND $3 AND dropped_at IS NULL AND league_id IS NULL AND source <> 'link'", [seasonId, n - 3, n - 1]);
  return rows.map((r) => r.question);
}
/** How many are asked for: more than go in, since what the notes don't bear out is left out. */
const TEN = 10;
/**
 * An episode's questions asked for: from our own record through the one before and nothing else, the same for our bot and for anybody's own ChatGPT. Null for a season's first episode, and where
 * there's no record of the one before yet: there's nothing to ask it from.
 */
async function askFromNotes(s: Season, n: number, origin: string, plain: boolean): Promise<{ book: Book; text: string; notes: Notes; had: string[] } | null> {
  if (n < 2 || !(await recordNight(s.id, n - 1)).ready) return null;
  const { change, ...notes } = await notesThrough(s.id, n - 1);
  if (!notes.lines.length) return null;
  const had = (await hadLately(s.id, n)).flatMap((q) => ((x) => (x ? [x] : []))(change(q)));
  const book = makeFive({ rand: serverRand, many: TEN } as never) as Book;
  return { book, text: notesQuestion(book, notes, { origin, plain, had }), notes, had };
}
/** What came home from them that stands up, filled to five with what fits any season. Null when none did. */
async function fiveFrom(s: Season, n: number, raw: unknown, told: { notes: Notes; had: string[] }): Promise<Written[] | null> {
  if (!Array.isArray(raw)) return null;
  const { kept, dropped } = keptOf(raw.filter((x): x is string => typeof x === "string"), told.notes, { had: told.had });
  if (dropped.length) console.log(`[story] ${s.id} ${n}: ${kept.length} of ${raw.length} stood up; left out: ${dropped.map((d) => d.why).join(", ")}`);
  if (!kept.length) return null;
  const five: Written[] = kept.map((k) => ({ ...k, small: false }));
  for (const x of kept.length < 5 ? await fromList(s, n) : []) if (five.length < 5 && !five.some((y) => y.question === x.question || (x.about && y.about?.m === x.about.m && x.about.m !== "out"))) five.push(x);
  return five;
}
/** The other way, for a game that takes what's in the book the show's from, and says so: there's no knowing that without knowing the book. */
const fiveAsk = async (s: Season, n: number, withBook: boolean, origin: string, plain: boolean) => {
  const book = makeFive({ rand: serverRand }) as Book;
  const text = storyQuestion(book, { show: s.show, season: s.number, episode: n, aired: s.aired >= n, who: s.cast.slice(0, 12).map((c) => (c.said ? c.called : c.name)), book: withBook, had: await hadLately(s.id, n), origin, plain });
  return { book, text };
};

/**
 * An episode's questions, if it has none: our bot writes them where it can be asked (`writing`: it is, now), else the list that fits any story. Never waits for the bot: it's asked once the
 * request has answered, and if it comes to nothing the list's go in. One at a time an episode, whoever wants them.
 */
export async function ensureFive(seasonId: string, n: number, o: { book: boolean; bot?: string; /** Over the list's, where nobody's answered them and our bot hasn't been asked (the clock's: never while somebody's looking). */ again?: boolean }): Promise<{ writing: boolean }> {
  const { rows } = await pool.query<{ have: boolean; writing: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND book = $3 AND dropped_at IS NULL AND league_id IS NULL) AS have,
            COALESCE((SELECT writing_until > now() FROM story_sets WHERE season_id = $1 AND episode_number = $2 AND book = $3), false) AS writing`,
    [seasonId, n, o.book]
  );
  if ((rows[0].have && !o.again) || rows[0].writing) return { writing: rows[0].writing && !rows[0].have };
  const s = await seasonOf(seasonId);
  if (s.sport || (s.episodes !== null && n > s.episodes)) return { writing: false };
  // Its first episode has nothing before it to ask from, and neither has one whose last isn't settled: the list's go in, and once it is, our bot's take their place (runDueStory) if nobody's answered.
  if (!(await botMay(o.bot)) || (!o.book && (n < 2 || !(await recordNight(seasonId, n - 1)).ready))) {
    if (!rows[0].have) await keepFive(s, n, await fromList(s, n), "list", { book: o.book });
    return { writing: false };
  }
  const got = await pool.query(
    `INSERT INTO story_sets (season_id, episode_number, book, writing_until) VALUES ($1, $2, $4, now() + $3 * interval '1 millisecond')
     ON CONFLICT (season_id, episode_number, book) DO UPDATE SET writing_until = EXCLUDED.writing_until WHERE story_sets.writing_until IS NULL OR story_sets.writing_until < now() RETURNING 1`,
    [seasonId, n, ONE_MS + 10_000, o.book]
  );
  if (got.rowCount) after(() => writeFive(s, n, o.book, o.bot));
  return { writing: true };
}
async function writeFive(s: Season, n: number, withBook: boolean, bot?: string): Promise<void> {
  let kept: Written[] | null = null;
  try {
    const told = withBook ? null : await askFromNotes(s, n, OURS, true);
    const { book, text } = told ?? (await fiveAsk(s, n, withBook, OURS, true));
    const { answer } = await askBot(text, { bot, budgetMs: ONE_MS, priority: "now", search: !told, use: { feature: "story-five", seasonId: s.id, episode: n } });
    const read = readAnswer(book, addressIn(answer, book.run)) as Read;
    kept = !read.ok ? null : told ? await fiveFrom(s, n, read.episode.five, told) : asFive(read.episode.five, s);
    if (!kept) console.error(`[story] ${s.show} ${s.number}x${n}: its five weren't usable:`, answer.slice(0, 300));
  } catch (e) {
    console.error(`[story] ${s.show} ${s.number}x${n}: our bot couldn't write its five:`, e instanceof Error ? e.message : e);
  }
  await keepFive(s, n, kept ?? (await fromList(s, n)), kept ? "bot" : "list", { book: withBook }).catch((e) => console.error("[story] keeping them:", e));
  await pool.query("UPDATE story_sets SET writing_until = NULL, written_at = now() WHERE season_id = $1 AND episode_number = $2 AND book = $3", [s.id, n, withBook]).catch(() => undefined);
}
/** The address in a reply, as our bot reads one: from the "?r=" of this ask on. */
const addressIn = (said: string, run: string) => (said.includes(`?r=${run}`) ? said.slice(said.indexOf(`?r=${run}`)) : "");
type Read = { ok: boolean; found: boolean; refused: string | null; episode: Record<string, unknown>; why?: Record<string, string> };

/** One of the next episode's yes or no's, before there's a game to ask it in (a show's Games tab: src/new/show/us/play-here.tsx). */
export interface StoryAhead {
  episode: number;
  question: string;
  /** Whose picture it wears, by their name in the cast. */
  who: string | null;
  photo: string | null;
  /** The other one's, where it's about either of two. */
  other: string | null;
}
/**
 * What could be asked about the episode somebody's up to: one of that episode's five where they've been written, else of the list's, the same ones a game started now would have. Null for a
 * sport, and once there's nothing left of the season to ask about. A read and no more: opening a tab writes nothing down and asks nobody.
 */
export async function storyAhead(user: SessionUser, seasonId: string): Promise<StoryAhead | null> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [s, mark] = await Promise.all([seasonOf(seasonId), seenThrough(user.id, seasonId)]);
  const n = (Number.isFinite(mark) ? mark : s.aired) + 1;
  if (s.sport || (s.episodes !== null ? n > s.episodes : s.over && n > s.aired)) return null;
  const [{ rows }, { rows: cast }] = await Promise.all([
    pool.query<Written>("SELECT question, who, small, about FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND league_id IS NULL AND NOT book AND dropped_at IS NULL ORDER BY position, created_at, id", [seasonId, n]),
    pool.query<{ name: string; photo: string | null }>("SELECT name, photo_url AS photo FROM season_cast WHERE season_id = $1", [seasonId]),
  ]);
  const face = (name: string | null | undefined) => publicMediaSrc(cast.find((c) => c.name === name)?.photo ?? null) || null;
  const five = (rows.length ? rows : await fromList(s, n)).map((q) => ({ ...q, photo: face(q.who), other: Array.isArray(q.about?.who) ? face(q.about.who[1]) : null }));
  // One of the big ones, about somebody where one is: whether a door gets slammed is no way to be asked in.
  const big = five.filter((x) => !x.small);
  const q = big.find((x) => x.photo) ?? big[0] ?? five[0];
  return q ? { episode: n, question: q.question, who: q.who, photo: q.photo, other: q.photo ? q.other : null } : null;
}
/**
 * What somebody said to one of those, as an answer in the game they've just started: by its words, since it may not have been kept yet. Where nobody's written that episode's five, the list's go in
 * as this game's own, the ones they were shown, so what they answered is what it asks. {}: it asks others by now, and theirs isn't one of them.
 */
export async function saidAhead(seasonId: string, leagueId: string, state: LeagueState, said: unknown): Promise<Record<string, "yes" | "no">> {
  const given = new Map(Object.entries(said && typeof said === "object" ? said : {}).filter((x): x is [string, "yes" | "no"] => x[1] === "yes" || x[1] === "no"));
  const n = StateLogic.startEpisode(state) ?? 1;
  const five = async () => (await storyKeyFor(state, leagueId, n - 1))?.get(n) ?? [];
  let has = await five();
  if (!has.length) {
    const s = await seasonOf(seasonId);
    await keepFive(s, n, await fromList(s, n), "list", { book: takesBook(state), leagueId });
    has = await five();
  }
  return Object.fromEntries(has.flatMap((q) => ((v) => (v ? [[q.id, v]] : []))(given.get(q.question ?? ""))));
}

/** One of them somebody doesn't like, for another from the list, while nobody in the game's answered any. The rest of the season keeps the ones it has: these are this game's own from here. */
export async function swapOne(user: SessionUser, seasonId: string, leagueId: unknown, id: unknown): Promise<void> {
  const { h, q: qn } = await storyGame(user, seasonId, leagueId);
  if (typeof id !== "string" || !isUuid(id)) throw new HttpError(400, "Which one?");
  const [s, withBook] = [await seasonOf(seasonId), takesBook(h.state)];
  let swapped = 0;
  await tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`story-swap:${h.game.leagueId}`]);
    const { rows } = await client.query<{ n: number; small: boolean; own: boolean; question: string }>(
      "SELECT episode_number AS n, small, league_id IS NOT NULL AS own, question FROM story_questions WHERE id = $1 AND season_id = $2 AND (league_id IS NULL OR league_id = $3) AND dropped_at IS NULL AND book = $4",
      [id, seasonId, h.game.leagueId, withBook]
    );
    const q = rows[0];
    if (!q) throw new HttpError(404, "That one's gone");
    const { rows: said } = await client.query("SELECT 1 FROM game_answers WHERE league_id = $1 AND episode = $2 AND question = $3 AND answer <> '{}'::jsonb LIMIT 1", [h.game.leagueId, q.n, qn.id]);
    if (said.length) throw new HttpError(409, "Somebody's answered already");
    // This game's own, copied from everybody's the first time.
    if (!q.own)
      await client.query(
        `INSERT INTO story_questions (season_id, episode_number, league_id, position, question, who, small, source, made_by, book, about, grew_from, grew_in)
         SELECT season_id, episode_number, $3, position, question, who, small, source, $4, book, about, grew_from, grew_in FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND league_id IS NULL AND dropped_at IS NULL AND book = $5`,
        [seasonId, q.n, h.game.leagueId, user.id, withBook]
      );
    const { rows: used } = await client.query<{ question: string }>("SELECT question FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND (league_id IS NULL OR league_id = $3)", [seasonId, q.n, h.game.leagueId]);
    const had = new Set(used.map((u) => u.question));
    // As many deals of the list as it takes to find one it hasn't had.
    let next: Written | undefined;
    for (let i = 0; i < 40 && !next; i++) next = (await fromList(s, q.n, `swap${i}|${id}`)).find((x) => x.small === q.small && !had.has(x.question));
    if (!next) throw new HttpError(409, "There isn't another to swap it for");
    await client.query(
      `WITH gone AS (UPDATE story_questions SET dropped_at = now() WHERE season_id = $1 AND episode_number = $2 AND league_id = $3 AND question = $4 AND dropped_at IS NULL RETURNING position)
       INSERT INTO story_questions (season_id, episode_number, league_id, position, question, who, small, source, made_by, book, about) SELECT $1, $2, $3, position, $5, $6, $7, 'list', $8, $9, $10 FROM gone`,
      [seasonId, q.n, h.game.leagueId, q.question, next.question, next.who, next.small, user.id, withBook, next.about ? JSON.stringify(next.about) : null]
    );
    swapped = q.n;
  });
  await settleByResults(seasonId, swapped);
}

// ---------- the page ----------

export interface StoryPerson {
  playerId: string;
  userId: string | null;
  name: string;
  you: boolean;
}
export interface StoryPageItem extends SeeItem {
  /** It, once it's been: "Did Dr. Cox call J.D. a girl's name?" */
  past: string;
  /** Who said which, by player; only once you've seen it. */
  yes: string[];
  no: string[];
  /** Your own, while it's yours to answer. */
  mine: "yes" | "no" | null;
  /** This game's people being asked, or asked, what they saw: `said` and `left` by account; what each said only once you have, or it's settled. `others`: everybody else's, where they broke a tie. */
  asked: null | { by: string | null; you: Says | null; said: string[]; left: string[]; sides: Record<Says, string[]> | null; others: { yes: number; no: number } | null };
  /** Our bot's being asked for this one alone. */
  asking: boolean;
}
export interface StoryPage {
  leagueId: string;
  game: string;
  /** The show and its art; once you've seen it, the episode's name and a picture from it. */
  show: string;
  art: string | null;
  title: string | null;
  still: string | null;
  airAt: string | null;
  book: boolean;
  /** You've a seat in it: else you read it, and there's nothing to do. */
  you: boolean;
  episode: number;
  /** before: yours to answer. after: you've seen it. behind: see the one before it first. */
  moment: "before" | "after" | "behind";
  points: number;
  items: StoryPageItem[];
  /** Everybody who answered. */
  people: StoryPerson[];
  /** Everybody in the game, by account: who's asked and who's said. */
  accounts: Record<string, string>;
  /** Who's answered all of them, by player: "Rose has done hers", before anybody's watched. */
  done: string[];
  /** Everybody else in the game who's seen it, by account: who'd be asked. */
  saw: string[];
  /** Our bot can be asked: no sheet, they just come. */
  bot: boolean;
  /** Our bot's writing them, or finding their answers, now. */
  writing: boolean;
  getting: boolean;
  /** They've been asked for before: it's "again". */
  got: boolean;
  /** The episodes there's a page of these for, as far as you may look. */
  episodes: number[];
}

/** One game's people, by account: everybody with a place in it. */
async function accountsOf(leagueId: string): Promise<{ id: string; name: string }[]> {
  const { rows } = await pool.query<{ id: string; name: string }>(
    `SELECT DISTINCT u.id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`,
    [leagueId]
  );
  return rows;
}
/** Which of them have seen an episode. */
async function whoSaw(ids: string[], seasonId: string, n: number): Promise<string[]> {
  const seen = await Promise.all(ids.slice(0, MANY).map(async (id) => ((await seenThrough(id, seasonId)) >= n ? id : null)));
  return seen.filter((x): x is string => !!x);
}
/** A game that asks these, for somebody in it: its question. */
async function storyGame(user: SessionUser, seasonId: string, leagueId: unknown, o: { watching?: boolean } = {}) {
  const h = await gameHere(user, seasonId, leagueId, o);
  const q = StateLogic.AnswerLogic.questions(h.state).find((x) => Spec.isSee(x));
  if (!q) throw new HttpError(404, "This game doesn't ask that");
  return { h, q };
}
const episodeOf = (v: unknown): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 200) throw new HttpError(400, "Which episode?");
  return n;
};
const markOf = async (user: SessionUser, h: { mark: number | null }, seasonId: string) => h.mark ?? (await seenThrough(user.id, seasonId));
async function mustHaveSeen(user: SessionUser, h: { mark: number | null }, seasonId: string, n: number): Promise<void> {
  if ((await markOf(user, h, seasonId)) < n) throw new HttpError(403, `See Episode ${n} first`);
}

/** Everybody with a seat in the game, before anybody's answers are shown. */
const seatsOf = (h: GameHere): StoryPerson[] =>
  h.state.players.filter((p) => !p.disabled).map((p) => ({ playerId: p.id, userId: h.userOf(p.id), name: p.name, you: p.id === h.playerId }));

export async function storyPage(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn: unknown, o: { bot?: string } = {}): Promise<StoryPage> {
  const { h, q } = await storyGame(user, seasonId, leagueId, { watching: true });
  const id = h.game.leagueId;
  const withBook = takesBook(h.state);
  const start = StateLogic.startEpisode(h.state) ?? 1;
  const last = StateLogic.endEpisode(h.state) ?? Infinity;
  const mark = await markOf(user, h, seasonId);
  const upTo = Math.min(last, Math.max(start, (Number.isFinite(mark) ? mark : start - 1) + 1));
  const n = episodeIn === undefined || episodeIn === null || episodeIn === "" ? upTo : episodeOf(episodeIn);
  const seen = mark >= n;
  // Up to it, and nobody's written them: they're written now (or the list's go in).
  const making = n >= start && n <= last && mark >= n - 1 ? await ensureFive(seasonId, n, { book: withBook, bot: o.bot }) : { writing: false };
  if (seen) await Promise.all([settleLate(id, seasonId, n), settleByResults(seasonId, n)]);
  const [g, accounts, set, asks, bot, eps, headers, schedules, given, own] = await Promise.all([
    gameQuestions(user, seasonId, id, n),
    accountsOf(id),
    // Asked for before: by our bot (for everybody), or by somebody's own link for this game, whether or not it found the episode.
    pool.query<{ getting: boolean; got: boolean }>(
      `SELECT COALESCE((SELECT getting_until > now() FROM story_sets WHERE season_id = $1 AND episode_number = $2 AND book = $5), false) AS getting,
              COALESCE((SELECT got_at IS NOT NULL FROM story_sets WHERE season_id = $1 AND episode_number = $2 AND book = $5), false)
                OR EXISTS (SELECT 1 FROM ai_asks WHERE kind = $4 AND season_id = $1 AND episode_number = $2 AND book->'ask'->>'league' = $3 AND book->'ask'->>'one' IS NULL AND (answered_at IS NOT NULL OR refused = 'not-found')) AS got`,
      [seasonId, n, id, LINK, withBook]
    ),
    seen ? asksOn(id, seasonId, n) : Promise.resolve(new Map<string, AskRow>()),
    botMay(o.bot),
    pool.query<{ n: number }>("SELECT DISTINCT episode_number AS n FROM story_questions WHERE season_id = $1 AND dropped_at IS NULL AND (league_id IS NULL OR league_id = $2) AND book = $3 ORDER BY 1", [seasonId, id, withBook]),
    seasonHeaders([seasonId]),
    seasonSchedules([seasonId]),
    seen ? null : pool.query<{ player_id: string; answer: Record<string, string> }>("SELECT player_id, answer FROM game_answers WHERE league_id = $1 AND question = $2 AND episode = $3", [id, q.id, n]),
    pool.query<{ still: string | null }>("SELECT still_url AS still FROM season_episodes WHERE season_id = $1 AND number = $2", [seasonId, n]),
  ]);
  const header = headers.get(seasonId)?.show;
  const ep = schedules.get(seasonId)?.episodes.find((e) => e.number === n);
  const view = g.questions.find((x) => x.id === q.id && x.episode === n);
  const saw = seen ? await whoSaw(accounts.filter((a) => a.id !== user.id).map((a) => a.id), seasonId, n) : [];
  const mine = (view?.mine && typeof view.mine === "object" ? view.mine : {}) as Record<string, "yes" | "no">;
  const side = (qid: string, v: "yes" | "no") => (seen ? (view?.people ?? []).filter((p) => (p.answer as Record<string, string> | null)?.[qid] === v).map((p) => p.playerId) : []);
  const items: StoryPageItem[] = (view?.see ?? []).map((t) => {
    const a = asks.get(t.id);
    const says = a?.says ?? [];
    const you = says.find((x) => x.userId === user.id)?.says ?? null;
    const of = (v: Says) => says.filter((x) => x.says === v).map((x) => x.userId);
    return {
      ...t, past: pastOf(t.question), mine: mine[t.id] ?? null, yes: side(t.id, "yes"), no: side(t.id, "no"), asking: !!a?.asking,
      asked: !a?.asked
        ? null
        : { by: a.by, you, said: says.map((x) => x.userId), left: a.answer ? [] : saw.filter((x) => !says.some((y) => y.userId === x)), sides: you || a.answer ? { yes: of("yes"), no: of("no"), unsure: of("unsure") } : null, others: a.how === "everyone" ? a.others : null },
    };
  });
  const all = view?.see ?? [];
  return {
    leagueId: id, game: h.game.name, show: header?.name ?? "", art: header?.backdropUrl ?? header?.artUrl ?? null, title: seen ? (ep?.title ?? null) : null, still: seen ? (own.rows[0]?.still ?? null) : null, airAt: ep?.airAt ?? null,
    done: (given?.rows ?? []).filter((r) => all.length && all.every((t) => r.answer?.[t.id])).map((r) => r.player_id), saw,
    book: withBook, you: !h.readOnly, episode: n, moment: seen ? "after" : mark < n - 1 ? "behind" : "before", points: q.points, items,
    people: (view?.people.length ? view.people : seatsOf(h)).map((p) => ({ playerId: p.playerId, userId: p.userId, name: p.name, you: p.you })),
    accounts: Object.fromEntries(accounts.map((a) => [a.id, a.name])),
    bot, writing: making.writing && !items.length, getting: !!set.rows[0]?.getting, got: !!set.rows[0]?.got || items.some((t) => !!t.answer),
    episodes: eps.rows.map((r) => r.n).filter((x) => x >= start && x <= last && x <= upTo),
  };
}

// ---------- ask the couch ----------

interface AskRow {
  /** Its people have been asked (not only what somebody's ChatGPT said). */
  asked: boolean;
  by: string | null;
  at: Date | null;
  answer: "yes" | "no" | "none" | null;
  how: "couch" | "everyone" | "gpt" | null;
  asking: boolean;
  says: { userId: string; says: Says }[];
  others: { yes: number; no: number };
}
/** What this game's people have been asked about an episode, and what each has said. */
async function asksOn(leagueId: string, seasonId: string, n: number): Promise<Map<string, AskRow>> {
  const { rows } = await pool.query<{ id: string; row: boolean; asked_by: string | null; asked_at: Date | null; answer: AskRow["answer"]; how: AskRow["how"]; asking: boolean; says: { userId: string; says: Says; here: boolean }[] | null }>(
    `SELECT q.id, a.question_id IS NOT NULL AS row, a.asked_by, a.asked_at, a.answer, a.how, COALESCE(q.asking_until > now(), false) AS asking,
            (SELECT jsonb_agg(jsonb_build_object('userId', s.user_id, 'says', s.says, 'here', EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = $1 AND m.user_id = s.user_id)) ORDER BY s.said_at)
               FROM story_says s WHERE s.question_id = q.id) AS says
       FROM story_questions q LEFT JOIN story_asks a ON a.question_id = q.id AND a.league_id = $1
      WHERE q.season_id = $2 AND q.episode_number = $3 AND q.dropped_at IS NULL AND (q.league_id IS NULL OR q.league_id = $1) AND (a.question_id IS NOT NULL OR q.asking_until > now())`,
    [leagueId, seasonId, n]
  );
  return new Map(
    rows.map((r) => {
      const all = r.says ?? [];
      const others = all.filter((x) => !x.here);
      const count = (v: Says) => others.filter((x) => x.says === v).length;
      return [r.id, { asked: r.row && r.how !== "gpt", by: r.asked_by, at: r.asked_at, answer: r.answer, how: r.how, asking: r.asking, says: all.filter((x) => x.here), others: { yes: count("yes"), no: count("no") } }];
    })
  );
}

/** One game's word on one, as its people have said it (story-rules.ts settleOne), written if it's changed. */
async function settleAsk(leagueId: string, seasonId: string, n: number, questionId: string): Promise<void> {
  const row = (await asksOn(leagueId, seasonId, n)).get(questionId);
  if (!row?.asked) return;
  const count = (v: Says) => row.says.filter((x) => x.says === v).length;
  const accounts = (await accountsOf(leagueId)).map((a) => a.id);
  let to: ReturnType<typeof settleOne>;
  if (accounts.length > MANY) {
    const most = crowdSays(count("yes"), count("no"));
    to = most ? { answer: most, how: "couch" } : null;
  } else {
    const waited = !!row.at && Date.now() - new Date(row.at).getTime() > WAIT_MS;
    const left = waited ? 0 : (await whoSaw(accounts, seasonId, n)).filter((id) => !row.says.some((x) => x.userId === id)).length;
    to = settleOne({ yes: count("yes"), no: count("no"), unsure: count("unsure"), left, others: row.others });
  }
  await pool.query(
    `UPDATE story_asks SET answer = $3, how = $4, why = NULL, settled_at = CASE WHEN $3::text IS NULL THEN NULL ELSE now() END
      WHERE league_id = $1 AND question_id = $2 AND (answer, how) IS DISTINCT FROM ($3::text, $4::text)`,
    [leagueId, questionId, to?.answer ?? null, to?.how ?? null]
  );
}
/** Asks that have waited a day: settled by whoever did say. */
async function settleLate(leagueId: string, seasonId: string, n: number): Promise<void> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT a.question_id AS id FROM story_asks a JOIN story_questions q ON q.id = a.question_id
      WHERE a.league_id = $1 AND q.season_id = $2 AND q.episode_number = $3 AND a.answer IS NULL AND a.asked_at < now() - $4 * interval '1 millisecond'`,
    [leagueId, seasonId, n, WAIT_MS]
  );
  for (const r of rows) await settleAsk(leagueId, seasonId, n, r.id);
}

/** What somebody who's seen it saw, for one or for several at once ({ [id]: yes | no | unsure }): kept as theirs, the rest of the game's people asked, and settled where that settles it. */
export async function sayIt(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn: unknown, raw: unknown): Promise<void> {
  const { h } = await storyGame(user, seasonId, leagueId);
  const n = episodeOf(episodeIn);
  await mustHaveSeen(user, h, seasonId, n);
  const says = Object.entries((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>).filter((x): x is [string, Says] => isUuid(x[0]) && (x[1] === "yes" || x[1] === "no" || x[1] === "unsure"));
  if (!says.length || says.length > 20) throw new HttpError(400, "Yes, no, or not sure");
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM story_questions WHERE id = ANY($1::uuid[]) AND season_id = $2 AND episode_number = $3 AND dropped_at IS NULL AND (league_id IS NULL OR league_id = $4)", [
    says.map(([id]) => id), seasonId, n, h.game.leagueId,
  ]);
  const here = new Set(rows.map((r) => r.id));
  const mine = says.filter(([id]) => here.has(id));
  if (!mine.length) throw new HttpError(404, "That one's gone");
  /** The ones this asks the rest of the game about: nobody had. */
  const asked: string[] = [];
  await tx(async (client) => {
    for (const [id, v] of mine) {
      await client.query("INSERT INTO story_says (question_id, user_id, says) VALUES ($1, $2, $3) ON CONFLICT (question_id, user_id) DO UPDATE SET says = EXCLUDED.says, said_at = now()", [id, user.id, v]);
      // One ChatGPT had answered for this game (somebody says it's wrong): its people are asked now, from here.
      const { rowCount } = await client.query(
        `INSERT INTO story_asks AS a (league_id, question_id, asked_by) VALUES ($1, $2, $3)
         ON CONFLICT (league_id, question_id) DO UPDATE SET asked_by = EXCLUDED.asked_by, asked_at = now(), answer = NULL, how = NULL, why = NULL, settled_at = NULL WHERE a.how = 'gpt'`,
        [h.game.leagueId, id, user.id]
      );
      if (rowCount) asked.push(id);
    }
  });
  for (const [id] of mine) await settleEverywhere(seasonId, n, id, user.id);
  if (asked.length) await tellAsked(user, h.game.leagueId, seasonId, n, asked);
}
/** Whoever's seen it and hasn't said hears they're being asked (push-events.ts notifyStoryAsk), where one of these is still open. */
async function tellAsked(user: SessionUser, leagueId: string, seasonId: string, n: number, ids: string[]): Promise<void> {
  const [on, accounts] = await Promise.all([asksOn(leagueId, seasonId, n), accountsOf(leagueId)]);
  const open = ids.filter((id) => on.get(id) && !on.get(id)!.answer);
  if (!open.length || accounts.length > MANY) return;
  const said = new Set(on.get(open[0])!.says.map((x) => x.userId));
  const to = (await whoSaw(accounts.map((a) => a.id), seasonId, n)).filter((id) => id !== user.id && !said.has(id));
  if (!to.length) return;
  const { rows } = await pool.query<{ question: string }>("SELECT question FROM story_questions WHERE id = $1", [open[0]]);
  notifyStoryAsk({ leagueId, seasonId, episode: n, past: pastOf(rows[0].question), more: open.length - 1, byName: accounts.find((a) => a.id === user.id)?.name ?? "Somebody", to });
}
/** A new say settles it in the games they're in, and where a tie was waiting on everybody else; and for everybody, once enough who saw it agree. */
async function settleEverywhere(seasonId: string, n: number, id: string, userId: string): Promise<void> {
  const { rows } = await pool.query<{ league_id: string }>(
    `SELECT a.league_id FROM story_asks a WHERE a.question_id = $1 AND a.how IS DISTINCT FROM 'gpt'
        AND (a.answer = 'none' OR EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = a.league_id AND m.user_id = $2)) LIMIT 200`,
    [id, userId]
  );
  for (const r of rows) await settleAsk(r.league_id, seasonId, n, id);
  const { rows: all } = await pool.query<{ yes: number; no: number }>(
    `SELECT count(*) FILTER (WHERE s.says = 'yes')::int AS yes, count(*) FILTER (WHERE s.says = 'no')::int AS no
       FROM story_says s JOIN story_questions q ON q.id = s.question_id AND q.league_id IS NULL WHERE s.question_id = $1`,
    [id]
  );
  const most = crowdSays(all[0]?.yes ?? 0, all[0]?.no ?? 0);
  if (most)
    await pool.query("UPDATE story_questions SET answer = $2, why = CASE WHEN answer = $2 THEN why END, settled_by = 'people', settled_at = now() WHERE id = $1 AND answer IS DISTINCT FROM $2", [id, most]);
}

export interface StoryAsk {
  leagueId: string;
  game: string;
  episode: number;
  id: string;
  /** "Did Turk ask for food?" */
  past: string;
  photo: string | null;
  /** Who's asking. */
  by: { id: string; name: string } | null;
}
/** What somebody's being asked about a season, as far as they've seen: "Rose is asking". The oldest first, a few at most. */
export async function asksFor(user: SessionUser, seasonId: string): Promise<StoryAsk[]> {
  if (!isUuid(seasonId)) return [];
  const { rows } = await pool.query<{ league_id: string; game: string; n: number; id: string; question: string; photo: string | null; by_id: string | null; by_name: string | null }>(
    `SELECT a.league_id, l.name AS game, q.episode_number AS n, q.id, q.question, c.photo_url AS photo, u.id AS by_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS by_name
       FROM story_asks a JOIN story_questions q ON q.id = a.question_id JOIN leagues l ON l.id = a.league_id AND l.deleted_at IS NULL
       JOIN league_memberships m ON m.league_id = a.league_id AND m.user_id = $1
       LEFT JOIN "user" u ON u.id = a.asked_by LEFT JOIN season_cast c ON c.season_id = q.season_id AND c.name = q.who
      WHERE q.season_id = $2 AND a.answer IS NULL AND q.dropped_at IS NULL AND a.asked_by IS DISTINCT FROM $1 AND NOT EXISTS (SELECT 1 FROM story_says s WHERE s.question_id = q.id AND s.user_id = $1)
      ORDER BY a.asked_at LIMIT 12`,
    [user.id, seasonId]
  );
  if (!rows.length) return [];
  const mark = await seenThrough(user.id, seasonId);
  return rows
    .filter((r) => r.n <= mark)
    .slice(0, 5)
    .map((r) => ({ leagueId: r.league_id, game: r.game, episode: r.n, id: r.id, past: pastOf(r.question), photo: publicMediaSrc(r.photo) || null, by: r.by_id ? { id: r.by_id, name: r.by_name ?? "Someone" } : null }));
}

// ---------- ask ChatGPT ----------

type ToAsk = { id: string; text: string; shared: boolean };
/** What's still open of an episode in a game, or the one tapped into (open or not). */
async function toAsk(leagueId: string, seasonId: string, n: number, withBook: boolean, one: string | null): Promise<ToAsk[]> {
  const { rows } = await pool.query<{ id: string; question: string; own: boolean; answer: string | null; word: string | null }>(
    `SELECT q.id, q.question, q.league_id IS NOT NULL AS own, q.answer, a.answer AS word
       FROM story_questions q LEFT JOIN story_asks a ON a.question_id = q.id AND a.league_id = $1
      WHERE q.season_id = $2 AND q.episode_number = $3 AND q.dropped_at IS NULL AND (q.league_id IS NULL OR q.league_id = $1) AND q.book = $4 ORDER BY q.position`,
    [leagueId, seasonId, n, withBook]
  );
  const own = rows.some((r) => r.own);
  const open = (r: (typeof rows)[number]) => (r.word ? r.word === "none" : !r.answer);
  return rows.filter((r) => r.own === own && (one ? r.id === one : open(r))).map((r) => ({ id: r.id, text: r.question, shared: !r.own }));
}
const bookFor = (s: Season, n: number, items: ToAsk[], one: string | null) =>
  (one ? makeOne({ item: items[0], rand: serverRand }) : (makeSee as unknown as (o: { items: ToAsk[]; why: boolean; rand: () => number }) => unknown)({ items, why: !laterOut(s, n), rand: serverRand })) as Book;

/**
 * Ask ChatGPT, for everything still open or for one alone. `way` "bot": ours, asked once this has answered (the page watches for them); else a link of its own for whoever asked to carry
 * ({ run, code }: its page's code, as any other question's).
 */
export async function getAnswers(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn: unknown, o: { one?: unknown; way: unknown; origin: string; bot?: string }): Promise<{ run: string; code: string } | null> {
  const { h } = await storyGame(user, seasonId, leagueId);
  const n = episodeOf(episodeIn);
  await mustHaveSeen(user, h, seasonId, n);
  await settleByResults(seasonId, n);
  const one = typeof o.one === "string" && isUuid(o.one) ? o.one : null;
  const withBook = takesBook(h.state);
  const [s, items] = await Promise.all([seasonOf(seasonId), toAsk(h.game.leagueId, seasonId, n, withBook, one)]);
  if (!items.length) throw new HttpError(409, one ? "That one's gone" : "They're all answered");
  if (o.way === "bot") {
    if (!(await botMay(o.bot))) throw new HttpError(503, "ChatGPT isn't answering right now. Open it yourself, or try again in a bit");
    const until = one ? ONE_MS : ALL_MS;
    const { rowCount } = one
      ? await pool.query("UPDATE story_questions SET asking_until = now() + $2 * interval '1 millisecond' WHERE id = $1 AND (asking_until IS NULL OR asking_until < now())", [one, until])
      : await pool.query(
          `INSERT INTO story_sets (season_id, episode_number, book, getting_until) VALUES ($1, $2, $4, now() + $3 * interval '1 millisecond')
           ON CONFLICT (season_id, episode_number, book) DO UPDATE SET getting_until = EXCLUDED.getting_until WHERE story_sets.getting_until IS NULL OR story_sets.getting_until < now() RETURNING 1`,
          [seasonId, n, until, withBook]
        );
    if (rowCount) after(() => botAnswers(s, n, withBook, h.game.leagueId, items, one, user.id, o.bot));
    return null;
  }
  const book = bookFor(s, n, items, one);
  const text = storyQuestion(book, { show: s.show, season: s.number, episode: n, origin: `${o.origin}/r` });
  const code = await saveBrief(text, user.id);
  await createAsk({
    kind: LINK, seasonId, episode: n, userId: user.id, book: { ...book, ask: { league: h.game.leagueId, one } }, keys: items.map((i) => i.id), briefCode: code, promptChars: text.length,
    use: { feature: one ? "story-one" : "story-answers", leagueId: h.game.leagueId },
  });
  return { run: book.run, code };
}

async function botAnswers(s: Season, n: number, withBook: boolean, leagueId: string, items: ToAsk[], one: string | null, userId: string, bot?: string): Promise<void> {
  try {
    // What our own write-up and results of it say, first, and only what they don't is looked up (never of a story, whose write-up is a line or two; nor twice).
    if (!one && (await readRecord(s, n, withBook, items, { bot, leagueId, userId }))) items = await toAsk(leagueId, s.id, n, withBook, null);
    if (!items.length) return;
    const book = bookFor(s, n, items, one);
    const { answer } = await askBot(storyQuestion(book, { show: s.show, season: s.number, episode: n, origin: OURS, plain: true }), {
      bot, budgetMs: (one ? ONE_MS : ALL_MS) - 10_000, priority: "now", use: { feature: one ? "story-one" : "story-answers", seasonId: s.id, episode: n, leagueId, userId },
    });
    const read = readAnswer(book, addressIn(answer, book.run)) as Read;
    if (!read.ok) console.error(`[story] ${s.show} ${s.number}x${n}: nothing usable (${read.refused ?? "not found"}):`, answer.slice(0, 200));
    else
      for (const x of answersOf(read)) {
        const shared = items.find((i) => i.id === x.id)?.shared;
        if (shared) await pool.query("UPDATE story_questions SET answer = $2, why = $3, settled_by = 'gpt', settled_at = now() WHERE id = $1 AND (answer IS NULL OR $4)", [x.id, x.answer, clip(x.why, s), !!one]);
        // One of its own, or one this game asked about again (it had settled it another way): its own word, the latest.
        if (!shared || one) await linkWord(leagueId, x, userId, s);
      }
  } catch (e) {
    console.error(`[story] ${s.show} ${s.number}x${n}: our bot couldn't answer:`, e instanceof Error ? e.message : e);
  } finally {
    await (one
      ? pool.query("UPDATE story_questions SET asking_until = NULL WHERE id = $1", [one])
      : pool.query("UPDATE story_sets SET getting_until = NULL, got_at = now() WHERE season_id = $1 AND episode_number = $2 AND book = $3", [s.id, n, withBook])
    ).catch(() => undefined);
  }
}
/** An episode's open ones read out of our own record of it by our bot, once. True where that settled any. */
async function readRecord(s: Season, n: number, withBook: boolean, items: ToAsk[], o: { bot?: string; leagueId?: string; userId?: string }): Promise<boolean> {
  const [book, { rows }] = await Promise.all([seasonBook(s.id, n), pool.query("SELECT 1 FROM story_sets WHERE season_id = $1 AND episode_number = $2 AND book = $3 AND recorded_at IS NOT NULL", [s.id, n, withBook])]);
  const night = isStory(book.blocks) || rows.length ? null : await recordNight(s.id, n);
  // (Every result in: asked before, it'd say it doesn't know, and that's the one time it's asked.)
  if (!night?.did || !night.lines.length) return false;
  try {
    return (await askRecord({ seasonId: s.id, n, items: items.map(({ id, text }) => ({ id, text: pastOf(text) })), night, origin: OURS, budgetMs: ONE_MS, addressIn, ...o })) > 0;
  } finally {
    await pool.query("INSERT INTO story_sets (season_id, episode_number, book, recorded_at) VALUES ($1, $2, $3, now()) ON CONFLICT (season_id, episode_number, book) DO UPDATE SET recorded_at = now()", [s.id, n, withBook]);
  }
}
type Answered = { id: string; answer: "yes" | "no"; why: string | null };
const answersOf = (read: Pick<Read, "episode" | "why">): Answered[] => Object.entries(read.episode).flatMap(([id, v]) => (v === "yes" || v === "no" ? [{ id, answer: v, why: read.why?.[id] ?? null }] : []));
/** A few words of why as we show them: the names' full stops back, a capital first; nothing at all where they're not fit to show. */
function clip(why: string | null, s: Season): string | null {
  const w = why ? named(why, s.cast).replace(/\s+/g, " ").trim().slice(0, 110) : "";
  return w && !hateful(w) ? `${w[0].toUpperCase()}${w.slice(1)}` : null;
}
/** What ChatGPT said, as this game's own word on one. */
const linkWord = (leagueId: string, x: Answered, userId: string | null, s: Season) =>
  pool.query(
    `INSERT INTO story_asks (league_id, question_id, asked_by, answer, how, why, settled_at) VALUES ($1, $2, $3, $4, 'gpt', $5, now())
     ON CONFLICT (league_id, question_id) DO UPDATE SET asked_by = EXCLUDED.asked_by, answer = EXCLUDED.answer, how = 'gpt', why = EXCLUDED.why, settled_at = now()`,
    [leagueId, x.id, userId, x.answer, clip(x.why, s)]
  );

/** Where somebody's own trip to ChatGPT has got to: out, home, or why what came back couldn't be used. */
export async function storyRun(user: SessionUser, run: string): Promise<"out" | "in" | "not-found" | "part"> {
  const ask = await askByRun(run);
  if (!ask || ask.userId !== user.id || !isStoryAsk(ask)) throw new HttpError(404, "That one's gone. Ask again");
  return ask.answered ? "in" : ask.refused === "not-found" ? "not-found" : ask.refused ? "part" : "out";
}
/** ChatGPT's whole reply, copied: its link read out of it, where the link itself didn't open or came home cut. */
export async function pasteStory(user: SessionUser, run: unknown, text: unknown): Promise<void> {
  if (typeof run !== "string" || typeof text !== "string") throw new HttpError(400, "Copy ChatGPT's whole reply first");
  await storyRun(user, run);
  const address = addressIn(text.slice(0, 20_000), run);
  if (!address) throw new HttpError(400, "That isn't ChatGPT's reply to this one. In ChatGPT, tap Copy under its reply");
  // As far as its address goes: a reply that carries on after it is no part of it.
  const out = await bringHome(address.split(/[\s)\]>"`]/)[0]);
  if (out.state === "not-found") throw new HttpError(409, "ChatGPT couldn't find that episode yet. Try again in an hour");
  if (out.state !== "in" && out.state !== "already") throw new HttpError(409, "Part of it's missing. Ask ChatGPT again");
  if (out.ask && out.state === "in") await landStory(out.ask);
}

export const isStoryAsk = (ask: Pick<Ask, "kind">) => ask.kind === LINK || ask.kind === LINK_FIVE;
/** Where whoever asked goes back to. */
export const storyAt = (ask: Ask) => {
  const game = (ask.about as { league?: string } | null)?.league ?? "";
  return `/show/${ask.seasonId}/game/${game}?page=story&season=${ask.seasonId}&game=${game}&ep=${ask.episode}`;
};
/**
 * An address ChatGPT wrote for somebody, home (src/app/r/route.ts): this game's word on each it answered, and everybody's once a second person's agrees and nobody's says otherwise. The
 * questions it wrote: this game's own.
 */
export async function landStory(ask: Ask): Promise<void> {
  const about = ask.about as { league?: string; book?: boolean; told?: { notes: Notes; had: string[] } } | null;
  if (!about?.league || !ask.answer) return;
  const s = await seasonOf(ask.seasonId);
  if (ask.kind === LINK_FIVE) {
    const { five } = ask.answer.episode as { five?: unknown };
    const mine = about.told ? await fiveFrom(s, ask.episode, five, about.told) : asFive(five, s);
    if (!mine) throw new HttpError(422, "Those weren't questions we could ask");
    await keepFive(s, ask.episode, mine, "link", { book: about.book === true, leagueId: about.league, by: ask.userId ?? undefined });
    return;
  }
  for (const x of answersOf({ episode: ask.answer.episode, why: (ask.answer as { why?: Record<string, string> }).why })) {
    await linkWord(about.league, x, ask.userId, s);
    await pool.query(
      `UPDATE story_questions q SET answer = $2, why = $3, settled_by = 'gpt', settled_at = now()
        WHERE q.id = $1 AND q.league_id IS NULL AND q.answer IS NULL
          AND (SELECT count(DISTINCT a.asked_by) FROM story_asks a WHERE a.question_id = q.id AND a.how = 'gpt' AND a.answer = $2) >= 2
          AND NOT EXISTS (SELECT 1 FROM story_asks a WHERE a.question_id = q.id AND a.how = 'gpt' AND a.answer <> $2)`,
      [x.id, x.answer, clip(x.why, s)]
    );
  }
}

/** ChatGPT's own five, by somebody's link: this game's in place of everybody's, while nobody in it has answered. */
export async function fiveByLink(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn: unknown, origin: string): Promise<{ run: string; code: string }> {
  const { h } = await storyGame(user, seasonId, leagueId);
  const n = episodeOf(episodeIn);
  const [s, withBook] = [await seasonOf(seasonId), takesBook(h.state)];
  const told = withBook ? null : await askFromNotes(s, n, `${origin}/r`, false);
  if (!told && !withBook) throw new HttpError(409, n < 2 ? "Its first episode has nothing before it to ask from" : `Episode ${n - 1} isn’t settled yet`);
  const { book, text } = told ?? (await fiveAsk(s, n, withBook, `${origin}/r`, false));
  const code = await saveBrief(text, user.id);
  await createAsk({ kind: LINK_FIVE, seasonId, episode: n, userId: user.id, book: { ...book, ask: { league: h.game.leagueId, book: withBook, ...(told ? { told: { notes: told.notes, had: told.had } } : {}) } }, keys: ["five"], briefCode: code, promptChars: text.length, use: { feature: "story-five", leagueId: h.game.leagueId } });
  return { run: book.run, code };
}

// ---------- the clock's ----------

/** The games that ask these and are still going, by season: where they start and end, and how far each of their people is. */
async function seasonsOn(): Promise<{ seasonId: string; book: boolean; from: number; to: number | null; marks: number[] }[]> {
  const { rows } = await pool.query<{ season_id: string; state: LeagueState; users: string[] }>(
    `SELECT ss.id AS season_id, l.state, ARRAY(SELECT m.user_id FROM league_memberships m WHERE m.league_id = l.id) AS users
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE l.deleted_at IS NULL AND (l.settings->'questions' @> '[{"answer":"see"}]'::jsonb OR l.settings->'game'->'ask' @> '[{"answer":"see"}]'::jsonb) LIMIT 300`
  );
  // (Those with the book and those without are asked apart.)
  const by = new Map<string, { from: number; to: number | null; users: Set<string> }>();
  for (const r of rows) {
    const from = StateLogic.startEpisode(r.state) ?? 1;
    const to = StateLogic.endEpisode(r.state);
    const key = `${r.season_id}|${takesBook(r.state)}`;
    const g = by.get(key) ?? { from, to, users: new Set<string>() };
    g.from = Math.min(g.from, from);
    g.to = g.to === null || to === null ? null : Math.max(g.to, to);
    r.users.slice(0, MANY).forEach((u) => g.users.add(u));
    by.set(key, g);
  }
  return Promise.all(
    [...by].map(async ([key, g]) => {
      const [seasonId, book] = key.split("|");
      return { seasonId, book: book === "true", from: g.from, to: g.to, marks: await Promise.all([...g.users].map((u) => seenThrough(u, seasonId))) };
    })
  );
}
/**
 * Our bot's clock (cron/bot-research), one thing each time it comes round. The next episode somebody's up to with nothing asked about it yet: written now; or with only the list's, since the one
 * before wasn't settled when they were wanted, and nobody's answered any: written over them. Then the last one anybody's seen, with something open that our own record of it might say: read.
 */
export async function runDueStory(o: { bot?: string } = {}): Promise<{ seasonId: string; episode: number; read?: true } | null> {
  const on = await seasonsOn();
  for (const g of on) {
    const next = [...new Set(g.marks.map((m) => Math.max(g.from, (Number.isFinite(m) ? m : g.from - 1) + 1)))].filter((n) => g.to === null || n <= g.to).sort((a, b) => a - b);
    for (const n of next.slice(0, 6)) {
      const { rows } = await pool.query<{ have: boolean; again: boolean }>(
        `SELECT count(*) > 0 AS have, COALESCE(bool_and(q.source = 'list'), false) AND NOT EXISTS (SELECT 1 FROM story_sets t WHERE t.season_id = $1 AND t.episode_number = $2 AND t.book = $3 AND t.written_at IS NOT NULL)
                AND NOT EXISTS (SELECT 1 FROM game_answers a JOIN story_questions x ON x.season_id = $1 AND x.episode_number = $2 AND a.answer ? x.id::text WHERE a.episode = $2) AS again
           FROM story_questions q WHERE q.season_id = $1 AND q.episode_number = $2 AND q.book = $3 AND q.dropped_at IS NULL AND q.league_id IS NULL`,
        [g.seasonId, n, g.book]
      );
      if (rows[0].have && !(rows[0].again && !g.book && n > 1 && (await recordNight(g.seasonId, n - 1)).ready && (await botMay(o.bot)))) continue;
      const { writing } = await ensureFive(g.seasonId, n, { book: g.book, bot: o.bot, again: rows[0].have });
      if (writing || !rows[0].have) return { seasonId: g.seasonId, episode: n };
    }
  }
  for (const g of on) {
    for (const n of [...new Set(g.marks.filter((m) => Number.isFinite(m) && m >= g.from && (g.to === null || m <= g.to)))]) {
      const { rows } = await pool.query<{ id: string; text: string }>(
        `SELECT id, question AS text FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND book = $3 AND dropped_at IS NULL AND league_id IS NULL AND answer IS NULL
            AND NOT EXISTS (SELECT 1 FROM story_sets t WHERE t.season_id = $1 AND t.episode_number = $2 AND t.book = $3 AND t.recorded_at IS NOT NULL) ORDER BY position`,
        [g.seasonId, n, g.book]
      );
      if (!rows.length || !(await botMay(o.bot))) continue;
      const night = await recordNight(g.seasonId, n);
      if (!night.did) continue;
      const s = await seasonOf(g.seasonId);
      if (await readRecord(s, n, g.book, rows.map((r) => ({ ...r, shared: true })), { bot: o.bot }).catch((e) => (console.error("[story] reading our record:", e), false))) return { seasonId: g.seasonId, episode: n, read: true };
    }
  }
  return null;
}

/** The questions that fit any season, for an episode, as they would go in: for a check of what they go by (scripts/dev-test/check-story-notes.js). */
export const listFor = async (seasonId: string, n: number) => fromList(await seasonOf(seasonId), n);
