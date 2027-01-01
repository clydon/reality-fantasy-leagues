import { castOrder } from "@/lib/game/cast-order.js";
import { after } from "next/server";
import { calledOf } from "@/lib/game/cast-name.js";
import { readAnswer } from "@/lib/game/formats/answer-codes.js";
import { makeOne, makeSee, storyQuestion } from "@/lib/game/formats/story-codes.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import { askedAs } from "@/lib/game/show-asked.js";
import StateLogic from "@/lib/game/state-logic.js";
import { crowdSays, pastOf, settleOne, UNSURE, WAIT_MS, type Says } from "@/lib/game/story-rules";
import { fiveOf, openerOf, packed, type Asked } from "@/lib/game/story-shapes";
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
import { latestAired, seasonSchedules } from "./schedule";
import { seasonHeaders } from "./show-space";
import { asksAwards, choicesOf, keysOf, storyKeyFor, takesBook, type ChoiceView } from "./story-key";
import { pastThrough } from "./story-past";
import { settleByResults } from "./story-record";

// "What happens next?" (docs/PLAN-story-games.md; migrations 0530 and 0536): the five questions a game asks about each episode, on any show. What's asked, how it's answered, and how the people who
// watched settle one. Answering before you watch is the engine's (answers.ts); a game's own copy of them for its grade is story-key.ts's.
//
// SPOILERS. No AI writes them. They come round by the show's rules and the episode's number (game/story-shapes.ts), from our own record as far as the episode before (story-past.ts), and none is about
// somebody we chose: so nothing can be read into what's asked, or why now. One's never shown to anybody who hasn't seen that far.
//
//   ensureFive     an episode's questions, before anybody's up to it. At once, and never none
//   storyAhead     one of the next episode's, for a show nobody's playing on yet: only read. Answered there, it's in the game that starts (saidAhead)
//   storyPage      the page: before it, yours to answer; once you've seen it, what happened and who said so
//   getAnswers     Ask ChatGPT, for everything still open or for one alone: our bot, or a link somebody carries themselves (landStory reads it home). What our own results say never gets that far: it's
//                  answered as they come in (story-record.ts), so it's mostly a story's that are asked for
//   sayIt          Ask the couch: what you saw, and the rest of the game's asked. settleAsk is the rule at work
//   asksFor        "Rose is asking": what somebody's being asked, for Tonight
//
// Nothing here ever says what ChatGPT can or can't find: one it couldn't tell is simply still open.

const LINK = "story";
/** How long our bot may take over an episode's, and over one alone. */
const ALL_MS = 200_000;
const ONE_MS = 110_000;
/** More people than this in a game, and it's settled by whoever's said (a crowd), never by waiting to hear who's left. */
const MANY = 40;
/** Where our bot's link would go: it's only read, never opened. */
const OURS = "https://www.gameyourshow.com/r";

/**
 * Whether our bot can be asked for these: it's there, and they haven't had their share of it today. Its allowance is one for the whole site, by the month (docs/HOSTING.md), and an episode's
 * answers are the same for everybody on it, so this is a night's worth of different episodes. Past it: your own ChatGPT. STORY_BOT=off: never.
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
    pool.query<{ name: string; goesBy: string | null }>(`SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1 ORDER BY ${castOrder()}`, [seasonId]),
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

/** An episode's questions, as the show's rules and its number have them (game/story-shapes.ts): the same every time, and the same whatever's come after. `skip`: others, for somebody who asked. `book`:
 *  a game that takes the book too. */
const fiveFor = async (seasonId: string, n: number, o: { skip?: number; book?: boolean } = {}): Promise<Asked[]> => fiveOf(await pastThrough(seasonId, n - 1), n, o);
/** Those, for a check of what they go by (scripts/dev-test/check-story-past.js) and of whether either answer's a habit (story-even.js). */
export const listFor = fiveFor;

const ADD = `INSERT INTO story_questions (season_id, episode_number, league_id, position, question, small, source, made_by, book, shape, options, about, points) VALUES ($1, $2, $3, $4, $5, $6, 'list', $7, $8, $9, $10, $11, $12)`;
const added = (seasonId: string, n: number, position: number, q: Asked, o: { book: boolean; leagueId?: string; by?: string }) => [
  seasonId, n, o.leagueId ?? null, position, q.question, !!q.small, o.by ?? null, o.book, q.shape, q.options && JSON.stringify(q.options), q.about && JSON.stringify(q.about), q.points,
];
/**
 * An episode's questions, if it has none: worked out from what's been, at once. One set for everybody on that season. While nobody's answered any they keep up with the record: whoever went home last time
 * comes off the wall of faces as soon as that's in, and somebody left hanging is asked about once it's been written.
 */
export async function ensureFive(seasonId: string, n: number, o: { book: boolean }): Promise<void> {
  const s = await seasonOf(seasonId);
  if (s.sport || (s.episodes !== null && n > s.episodes)) return;
  /** What's there, and whether it's done with: somebody's answered one, or it was asked the way they used to be. */
  const there = async (db: Pick<typeof pool, "query">) => {
    const { rows } = await db.query<{ id: string; question: string; keys: string | null; fixed: boolean }>(
      `SELECT q.id, q.question, (SELECT string_agg(x->>'key', '+' ORDER BY i) FROM jsonb_array_elements(q.options) WITH ORDINALITY y(x, i)) AS keys,
              q.shape IS NULL OR EXISTS (SELECT 1 FROM game_answers a WHERE a.episode = $2 AND a.answer ? q.id::text) AS fixed
         FROM story_questions q WHERE q.season_id = $1 AND q.episode_number = $2 AND q.book = $3 AND q.dropped_at IS NULL AND q.league_id IS NULL ORDER BY q.position`,
      [seasonId, n, o.book]
    );
    return rows;
  };
  const now = await there(pool);
  if (now.some((x) => x.fixed)) return;
  const five = await fiveFor(seasonId, n, { book: o.book });
  const same = (rows: typeof now) => rows.length === five.length && rows.every((x, i) => x.question === five[i].question && (x.keys ?? "") === (five[i].options ?? []).map((k) => k.key).join("+"));
  if (same(now)) return;
  const put = await tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`story:${seasonId}:${n}:${o.book}`]);
    const rows = await there(client as never);
    if (rows.some((x) => x.fixed) || same(rows)) return false;
    await client.query("UPDATE story_questions SET dropped_at = now() WHERE id = ANY($1::uuid[])", [rows.map((x) => x.id)]);
    for (const [i, q] of five.entries()) await client.query(ADD, added(seasonId, n, i + 1, q, o));
    return true;
  });
  // (On a season that's been, its results may be in already: answered now, for whoever comes to have seen it.)
  if (put) await settleByResults(seasonId, n);
}
/** The address in a reply, as our bot reads one: from the "?r=" of this ask on. */
const addressIn = (said: string, run: string) => (said.includes(`?r=${run}`) ? said.slice(said.indexOf(`?r=${run}`)) : "");
type Read = { ok: boolean; found: boolean; refused: string | null; episode: Record<string, unknown>; why?: Record<string, string> };

/** The first of the next episode's questions with a side to take in one tap, before there's a game to ask it in (a show's Games tab: src/new/show/us/play-here.tsx). */
export interface StoryAhead {
  episode: number;
  question: string;
  points: number;
  options: ChoiceView[];
}
/**
 * What could be asked about the episode somebody's up to: one of that episode's five where they've been kept, else of the same five a game started now would have. Null for a sport, and once there's
 * nothing left of the season to ask about. A read and no more: opening a tab writes nothing down and asks nobody.
 */
export async function storyAhead(user: SessionUser, seasonId: string): Promise<StoryAhead | null> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [s, mark] = await Promise.all([seasonOf(seasonId), seenThrough(user.id, seasonId)]);
  const n = (Number.isFinite(mark) ? mark : s.aired) + 1;
  if (s.sport || (s.episodes !== null ? n > s.episodes : s.over && n > s.aired)) return null;
  const [{ rows }, { rows: cast }] = await Promise.all([
    pool.query<Asked>("SELECT question, shape, options, about, points, small FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND league_id IS NULL AND NOT book AND shape IS NOT NULL AND dropped_at IS NULL ORDER BY position, created_at, id", [seasonId, n]),
    pool.query<{ id: string; name: string; goesBy: string | null; photo: string | null }>('SELECT id, name, goes_by AS "goesBy", photo_url AS photo FROM season_cast WHERE season_id = $1', [seasonId]),
  ]);
  const q = openerOf(rows.length ? rows : await fiveFor(seasonId, n));
  return q ? { episode: n, question: q.question, points: q.points ?? 1, options: choicesOf(q, cast) } : null;
}
/**
 * What somebody said to one of those, as an answer in the game they've just started: by its words, since it may not have been kept till now. {}: it asks others by now, and theirs isn't one of them.
 */
export async function saidAhead(seasonId: string, leagueId: string, state: LeagueState, said: unknown): Promise<Record<string, string>> {
  const given = new Map(Object.entries(said && typeof said === "object" ? said : {}).filter((x): x is [string, string] => typeof x[1] === "string"));
  const n = StateLogic.startEpisode(state) ?? 1;
  // (A ceremony's awards are its list: nothing to work out.)
  if (!asksAwards(state)) await ensureFive(seasonId, n, { book: takesBook(state) });
  const has = (await storyKeyFor(state, leagueId, n - 1))?.get(n) ?? [];
  return Object.fromEntries(has.flatMap((q) => ((v) => (v && keysOf(q).includes(v) ? [[q.id, v]] : []))(given.get(q.question ?? ""))));
}

/** One of them somebody doesn't like, for the next in the show's own turn, while nobody in the game's answered any. The rest of the season keeps the ones it has: these are this game's own from here. */
export async function swapOne(user: SessionUser, seasonId: string, leagueId: unknown, id: unknown): Promise<void> {
  const { h, q: qn } = await storyGame(user, seasonId, leagueId);
  if (typeof id !== "string" || !isUuid(id)) throw new HttpError(400, "Which one?");
  const withBook = takesBook(h.state);
  let swapped = 0;
  await tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`story-swap:${h.game.leagueId}`]);
    const { rows } = await client.query<{ n: number; own: boolean; question: string }>(
      "SELECT episode_number AS n, league_id IS NOT NULL AS own, question FROM story_questions WHERE id = $1 AND season_id = $2 AND (league_id IS NULL OR league_id = $3) AND dropped_at IS NULL AND book = $4",
      [id, seasonId, h.game.leagueId, withBook]
    );
    const q = rows[0];
    if (!q) throw new HttpError(404, "That one's gone");
    const { rows: said } = await client.query("SELECT 1 FROM game_answers WHERE league_id = $1 AND episode = $2 AND question = $3 AND answer <> '{}'::jsonb LIMIT 1", [h.game.leagueId, q.n, qn.id]);
    if (said.length) throw new HttpError(409, "Somebody's answered already");
    // This game's own, copied from everybody's the first time.
    if (!q.own)
      await client.query(
        `INSERT INTO story_questions (season_id, episode_number, league_id, position, question, who, small, source, made_by, book, shape, options, about, points)
         SELECT season_id, episode_number, $3, position, question, who, small, source, $4, book, shape, options, about, points FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND league_id IS NULL AND dropped_at IS NULL AND book = $5`,
        [seasonId, q.n, h.game.leagueId, user.id, withBook]
      );
    const { rows: used } = await client.query<{ question: string }>("SELECT question FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND (league_id IS NULL OR league_id = $3)", [seasonId, q.n, h.game.leagueId]);
    const had = new Set(used.map((u) => u.question));
    let next: Asked | undefined;
    for (let i = 1; i < 12 && !next; i++) next = (await fiveFor(seasonId, q.n, { skip: i, book: withBook })).find((x) => !had.has(x.question));
    if (!next) throw new HttpError(409, "There isn't another to swap it for");
    const { rows: gone } = await client.query<{ position: number }>("UPDATE story_questions SET dropped_at = now() WHERE season_id = $1 AND episode_number = $2 AND league_id = $3 AND question = $4 AND dropped_at IS NULL RETURNING position", [seasonId, q.n, h.game.leagueId, q.question]);
    await client.query(ADD, added(seasonId, q.n, gone[0].position, next, { book: withBook, leagueId: h.game.leagueId, by: user.id }));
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
  /** It, once it's been: "Who went home?" */
  past: string;
  /** Who picked which, by the choice's key: players; only once you've seen it. */
  picks: Record<string, string[]>;
  /** Your own guess, the choice's key. */
  mine: string | null;
  /** This game's people being asked, or asked, what they saw: `said` and `left` by account; what each said only once you have, or it's settled (`sides`: an answer as it's kept, "unsure", each with who
   *  said it). `others`: how many of everybody else said each, where they broke a tie. */
  asked: null | { by: string | null; you: Says | null; said: string[]; left: string[]; sides: Record<Says, string[]> | null; others: Record<Says, number> | null };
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
  /** Nobody can change what they said any more, so the episode has its winner (words.ts episodeWon). */
  shut?: true;
  /** Our bot can be asked: no sheet, they just come. */
  bot: boolean;
  /** Our bot's finding their answers, now. */
  getting: boolean;
  /** Some of them are in, or they've been asked for: what's left is looked for one way or another. */
  got: boolean;
  /** ChatGPT's been asked for them before: it's "again". */
  asked: boolean;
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
  // Up to it: they're there now.
  if (n >= start && n <= last && mark >= n - 1 && !asksAwards(h.state)) await ensureFive(seasonId, n, { book: withBook });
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
  // (Somebody who hasn't watched it may still have theirs to make: whoever's ahead is only ahead.)
  const late = seen ? await Promise.all(h.state.players.filter((p) => !p.disabled && !p.automated && h.userOf(p.id) && h.userOf(p.id) !== user.id && !saw.includes(h.userOf(p.id)!)).map(async (p) => !StateLogic.AnswerLogic.closed(h.state, q, n, { player: p.id, mark: await seenThrough(h.userOf(p.id)!, seasonId), airAt: ep?.airAt ?? null }))) : [true];
  const mine = (view?.mine && typeof view.mine === "object" ? view.mine : {}) as Record<string, string>;
  const picks = (qid: string) => {
    const out: Record<string, string[]> = {};
    for (const p of seen ? (view?.people ?? []) : []) {
      const key = (p.answer as Record<string, string> | null)?.[qid];
      if (key) (out[key] ??= []).push(p.playerId);
    }
    return out;
  };
  const items: StoryPageItem[] = (view?.see ?? []).map((t) => {
    const a = asks.get(t.id);
    const says = a?.says ?? [];
    const you = says.find((x) => x.userId === user.id)?.says ?? null;
    const sides: Record<Says, string[]> = {};
    for (const x of says) (sides[x.says] ??= []).push(x.userId);
    return {
      ...t, past: pastOf(t.question), mine: mine[t.id] ?? null, picks: picks(t.id), asking: !!a?.asking,
      asked: !a?.asked
        ? null
        : { by: a.by, you, said: says.map((x) => x.userId), left: a.answer ? [] : saw.filter((x) => !says.some((y) => y.userId === x)), sides: you || a.answer ? sides : null, others: a.how === "everyone" ? tally(a.others) : null },
    };
  });
  const all = view?.see ?? [];
  return {
    ...(late.some(Boolean) ? {} : { shut: true as const }),
    leagueId: id, game: h.game.name, show: header?.name ?? "", art: header?.backdropUrl ?? header?.artUrl ?? null, title: seen ? (ep?.title ?? null) : null, still: seen ? (own.rows[0]?.still ?? null) : null, airAt: ep?.airAt ?? null,
    done: (given?.rows ?? []).filter((r) => all.length && (view?.ballot ? all.some((t) => r.answer?.[t.id]) : all.every((t) => r.answer?.[t.id]))).map((r) => r.player_id), saw,
    book: withBook, you: !h.readOnly, episode: n, moment: seen ? "after" : mark < n - 1 ? "behind" : "before", points: q.points, items,
    people: (view?.people.length ? view.people : seatsOf(h)).map((p) => ({ playerId: p.playerId, userId: p.userId, name: p.name, you: p.you })),
    accounts: Object.fromEntries(accounts.map((a) => [a.id, a.name])),
    bot, getting: !!set.rows[0]?.getting, got: !!set.rows[0]?.got || items.some((t) => !!t.right), asked: !!set.rows[0]?.got,
    episodes: eps.rows.map((r) => r.n).filter((x) => x >= start && x <= last && x <= upTo),
  };
}

// ---------- ask the couch ----------

interface AskRow {
  /** Its people have been asked (not only what somebody's ChatGPT said). */
  asked: boolean;
  by: string | null;
  at: Date | null;
  answer: string | null;
  how: "couch" | "everyone" | "gpt" | null;
  asking: boolean;
  says: { userId: string; says: Says }[];
  /** What everybody else who was sure said. */
  others: Says[];
}
const tally = (says: Says[]) => says.reduce<Record<Says, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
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
      const others = all.filter((x) => !x.here && x.says !== UNSURE).map((x) => x.says);
      return [r.id, { asked: r.row && r.how !== "gpt", by: r.asked_by, at: r.asked_at, answer: r.answer, how: r.how, asking: r.asking, says: all.filter((x) => x.here), others }];
    })
  );
}

/** One game's word on one, as its people have said it (story-rules.ts settleOne), written if it's changed. */
async function settleAsk(leagueId: string, seasonId: string, n: number, questionId: string): Promise<void> {
  const row = (await asksOn(leagueId, seasonId, n)).get(questionId);
  if (!row?.asked) return;
  const sure = row.says.filter((x) => x.says !== UNSURE).map((x) => x.says);
  const accounts = (await accountsOf(leagueId)).map((a) => a.id);
  let to: ReturnType<typeof settleOne>;
  if (accounts.length > MANY) {
    const most = crowdSays(sure);
    to = most ? { answer: most, how: "couch" } : null;
  } else {
    const waited = !!row.at && Date.now() - new Date(row.at).getTime() > WAIT_MS;
    const left = waited ? 0 : (await whoSaw(accounts, seasonId, n)).filter((id) => !row.says.some((x) => x.userId === id)).length;
    to = settleOne({ says: sure, unsure: row.says.length - sure.length, left, others: row.others });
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

/** What somebody who's seen it saw, for one or for several at once ({ [id]: "unsure", or the choices it was, by key: more than one where two did it, none where nobody did }): kept as theirs, the rest of the game's people asked, and settled where that settles it. */
export async function sayIt(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn: unknown, raw: unknown): Promise<void> {
  const { h } = await storyGame(user, seasonId, leagueId);
  const n = episodeOf(episodeIn);
  await mustHaveSeen(user, h, seasonId, n);
  const given = Object.entries((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>).filter(([id]) => isUuid(id));
  if (!given.length || given.length > 20) throw new HttpError(400, "What did you see?");
  const { rows } = await pool.query<{ id: string; options: Asked["options"] }>("SELECT id, options FROM story_questions WHERE id = ANY($1::uuid[]) AND season_id = $2 AND episode_number = $3 AND dropped_at IS NULL AND (league_id IS NULL OR league_id = $4)", [
    given.map(([id]) => id), seasonId, n, h.game.leagueId,
  ]);
  const here = new Map(rows.map((r) => [r.id, r]));
  if (!given.some(([id]) => here.has(id))) throw new HttpError(404, "That one's gone");
  const mine = given.flatMap(([id, v]): [string, Says][] => {
    const q = here.get(id);
    if (!q) return [];
    if (v === UNSURE) return [[id, UNSURE]];
    // In the choices' own order, so two people who saw the same two things said the same. Yes or no is one of them.
    const all = keysOf(q);
    const picked = Array.isArray(v) ? all.filter((k) => v.includes(k)) : typeof v === "string" && all.includes(v) ? [v] : null;
    if (!picked || (Array.isArray(v) && picked.length !== new Set(v).size) || (!q.options && picked.length !== 1)) throw new HttpError(400, "One of its own choices, or not sure");
    return [[id, packed(picked)]];
  });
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
  const { rows: all } = await pool.query<{ says: Says }>(
    `SELECT s.says FROM story_says s JOIN story_questions q ON q.id = s.question_id AND q.league_id IS NULL WHERE s.question_id = $1 AND s.says <> 'unsure'`,
    [id]
  );
  const most = crowdSays(all.map((x) => x.says));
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
  /** The choices there are. */
  choices: ChoiceView[];
  /** More than one of them can be so: two went home. */
  many: boolean;
  /** Who's asking. */
  by: { id: string; name: string } | null;
}
/** What somebody's being asked about a season, as far as they've seen: "Rose is asking". The oldest first, a few at most. */
export async function asksFor(user: SessionUser, seasonId: string): Promise<StoryAsk[]> {
  if (!isUuid(seasonId)) return [];
  const { rows } = await pool.query<{ league_id: string; game: string; n: number; id: string; question: string; options: Asked["options"]; photo: string | null; by_id: string | null; by_name: string | null }>(
    `SELECT a.league_id, l.name AS game, q.episode_number AS n, q.id, q.question, q.options, c.photo_url AS photo, u.id AS by_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS by_name
       FROM story_asks a JOIN story_questions q ON q.id = a.question_id JOIN leagues l ON l.id = a.league_id AND l.deleted_at IS NULL
       JOIN league_memberships m ON m.league_id = a.league_id AND m.user_id = $1
       LEFT JOIN "user" u ON u.id = a.asked_by LEFT JOIN season_cast c ON c.season_id = q.season_id AND c.name = q.who
      WHERE q.season_id = $2 AND a.answer IS NULL AND q.dropped_at IS NULL AND a.asked_by IS DISTINCT FROM $1 AND NOT EXISTS (SELECT 1 FROM story_says s WHERE s.question_id = q.id AND s.user_id = $1)
      ORDER BY a.asked_at LIMIT 12`,
    [user.id, seasonId]
  );
  if (!rows.length) return [];
  const [mark, { rows: cast }] = await Promise.all([
    seenThrough(user.id, seasonId),
    pool.query<{ id: string; name: string; goesBy: string | null; photo: string | null }>('SELECT id, name, goes_by AS "goesBy", photo_url AS photo FROM season_cast WHERE season_id = $1', [seasonId]),
  ]);
  return rows
    .filter((r) => r.n <= mark)
    .slice(0, 5)
    .map((r) => ({ leagueId: r.league_id, game: r.game, episode: r.n, id: r.id, past: pastOf(r.question), photo: publicMediaSrc(r.photo) || null, choices: choicesOf(r, cast), many: !!r.options, by: r.by_id ? { id: r.by_id, name: r.by_name ?? "Someone" } : null }));
}

// ---------- ask ChatGPT ----------

type ToAsk = { id: string; text: string; shared: boolean; /** By name, where it's one of several. */ options: { key: string; label: string }[] | null };
/** What's still open of an episode in a game, or the one tapped into (open or not). */
async function toAsk(leagueId: string, seasonId: string, n: number, withBook: boolean, one: string | null): Promise<ToAsk[]> {
  const { rows } = await pool.query<{ id: string; question: string; options: Asked["options"]; own: boolean; answer: string | null; word: string | null }>(
    `SELECT q.id, q.question, q.options, q.league_id IS NOT NULL AS own, q.answer, a.answer AS word
       FROM story_questions q LEFT JOIN story_asks a ON a.question_id = q.id AND a.league_id = $1
      WHERE q.season_id = $2 AND q.episode_number = $3 AND q.dropped_at IS NULL AND (q.league_id IS NULL OR q.league_id = $1) AND q.book = $4 ORDER BY q.position`,
    [leagueId, seasonId, n, withBook]
  );
  const own = rows.some((r) => r.own);
  const open = (r: (typeof rows)[number]) => (r.word ? r.word === "none" : !r.answer);
  return rows.filter((r) => r.own === own && (one ? r.id === one : open(r))).map((r) => ({ id: r.id, text: r.question, shared: !r.own, options: r.options?.map((x) => ({ key: x.key, label: x.who?.length === 1 ? x.who[0] : x.label })) ?? null }));
}
const bookFor = (s: Season, n: number, items: ToAsk[], one: string | null) =>
  (one && !items[0].options ? makeOne({ item: items[0], rand: serverRand }) : (makeSee as unknown as (o: { items: ToAsk[]; why: boolean; rand: () => number }) => unknown)({ items, why: !one && !laterOut(s, n), rand: serverRand })) as Book;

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
type Answered = { id: string; answer: string; why: string | null };
const answersOf = (read: Pick<Read, "episode" | "why">): Answered[] => Object.entries(read.episode).flatMap(([id, v]) => (typeof v === "string" && v !== "unknown" ? [{ id, answer: v, why: read.why?.[id] ?? null }] : []));
/** A question or a why with the full stops its address couldn't carry put back in the names ("JD" is J.D., "Dr Cox" is Dr. Cox). */
function named(q: string, cast: Season["cast"]): string {
  const all = cast.flatMap((c) => [c.called, c.name, ...(/["“]([^"”]+)["”]/.exec(c.name)?.slice(1) ?? [])]);
  const dotted = [...new Set(all.flatMap((n) => [n, ...n.replace(/["“”]/g, "").split(" ")]))].filter((n) => n.includes(".") && n.length > 2).sort((a, b) => b.length - a.length);
  return dotted.reduce((t, n) => t.replace(new RegExp(`\\b${n.replace(/\./g, "").replace(/[^\w ]/g, "\\$&")}\\b(?!\\.)`, "g"), n), q);
}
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

export const isStoryAsk = (ask: Pick<Ask, "kind">) => ask.kind === LINK;
/** Where whoever asked goes back to. */
export const storyAt = (ask: Ask) => {
  const game = (ask.about as { league?: string } | null)?.league ?? "";
  return `/show/${ask.seasonId}/game/${game}?page=story&season=${ask.seasonId}&game=${game}&ep=${ask.episode}`;
};
/**
 * An address ChatGPT wrote for somebody, home (src/app/r/route.ts): this game's word on each it answered, and everybody's once a second person's agrees and nobody's says otherwise.
 */
export async function landStory(ask: Ask): Promise<void> {
  const about = ask.about as { league?: string } | null;
  if (!about?.league || !ask.answer) return;
  const s = await seasonOf(ask.seasonId);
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
