import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import * as Seq from "@/lib/game/sequence/index.js";
import type { SheetNights } from "@/lib/game/episode-view";
import { levelBy, withLeft } from "@/lib/game/awards/ballot.js";
import { gameView, type BotLine, type GameCalls, type Right } from "@/lib/game/game-view";
import { episodesOfEarned } from "@/lib/game/game-plays";
import { pairNights } from "@/lib/game/outlast";
import { askedNights } from "@/lib/game/asked-nights";
import { pointsPerLine } from "@/lib/game/bingo";
import type { AnswerFacts, FormatGroups, Question, Verdict } from "@/lib/game/game-spec/index.js";
import type { AnswerLines, AnswerWalk, StageWalk } from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { CallBook } from "@/lib/game/calls";
import { leagueGroupFacts } from "@db/format-timeline.js";
import { pool } from "./db";
import { stagesOf } from "./stages";
import { triviaKeyFor } from "./trivia-key";
import { storyKeyFor } from "./story-key";
import { episodeFactsFor } from "./episode-facts";
import { unsureMomentsFor } from "./added-moments";
import { outsideNumbersFor } from "./outside-numbers";
import { couchWordsFor } from "./couch-words";
import type { SeasonSchedule } from "./schedule";
import { leagueGames, partOf } from "./sports/score";
import { keptLines } from "./question-lines";

// A game of questions' points, for its tables (step A4 of docs/PLAN-start-a-game-gpt.md; answers.ts reads and writes the
// answers): graded on read from the league's results at the viewer's mark (StateLogic.AnswerLogic), never stored. Step C2 part 4c:
// a draft's own questions (beyond its finale predictions) too, graded the same way and handed to the draft's walk as a line of their
// own (StateLogic.AnswerLogic.lines, on the copy it reads: withLines).

export interface AnswerRow {
  playerId: string;
  question: string;
  episode: number;
  answer: unknown;
  /** Step A9 (migration 0201): how many of the game's episodes had started when it was last changed, and how many times it was
   *  changed once the game had started (a call whose points shrink). */
  late?: number;
  changes?: number;
  /** On a call on a part of a game: it came after that had closed, tapped in time with no signal (docs/PLAN-lost-signal.md). */
  cameLate?: true;
  /** Nobody gave it: they'd left it, and a guess was put in for them (guesses.ts). */
  guessed?: true;
}

/** Every answer stored for a game (game_answers, migrations 0200 and 0201). */
export async function storedAnswers(leagueId: string, client: { query: typeof pool.query } = pool): Promise<AnswerRow[]> {
  const { rows } = await client.query("SELECT player_id, question, episode, answer, late, changes, late_at IS NOT NULL AS came_late, guessed FROM game_answers WHERE league_id = $1", [leagueId]);
  return rows.map((r) => ({ playerId: r.player_id as string, question: r.question as string, episode: r.episode as number, answer: r.answer, late: r.late as number, changes: r.changes as number, ...(r.came_late ? { cameLate: true as const } : {}), ...(r.guessed ? { guessed: true as const } : {}) }));
}

/** Whether a game keeps answers in game_answers (step C2 part 4c): a game of questions, or a draft with its own questions (beyond its
 *  finale predictions, which its state keeps). */
export function keepsAnswers(state: LeagueState): boolean {
  const p = StateLogic.piecesOf(state);
  return !!p.hasQuestions || !!p.hasDraftQuestions;
}

/**
 * A seat's room to stake (E1b's second slice: a computer player's, read as answers.ts reads a person's, stakeRoom): its points as they
 * stand at `mark` (null: as they come; a catching-up seat's own week before), less its stakes of them still on the line. `rows`: the
 * game's answers, read on the caller's transaction. Round e3b: and what its bonus bets have covered so far, by episode (`covered`).
 */
export async function seatStakeRoom(leagueId: string, state: LeagueState, playerId: string, mark: number | null, rows: AnswerRow[]): Promise<{ points: number; held: Map<string, number>; covered: Map<number, number> }> {
  const w = await walked({ leagueId, state, playerId, mark, rows });
  const all = keepsAnswers(state) ? w.rows : [];
  const graded = StateLogic.AnswerLogic.grade(w.view, all, w.facts);
  const points = w.walk ? (w.walk.totals[playerId] ?? 0) : (graded.points.get(playerId) ?? 0);
  const qs = StateLogic.AnswerLogic.questions(state).filter((q) => !Spec.isCalls(q));
  return { points, held: Spec.heldStakes(qs, all, graded.verdicts, playerId, Spec.bankOf(StateLogic.gameOf(state))), covered: Spec.bonusCovered(graded.earned, playerId) };
}

/** The season's last episode, when the season says how many it has: what finale predictions wait for. */
export function finaleEpisode(schedule: SeasonSchedule | undefined): { number: number; airAt: string | null } | null {
  const n = schedule?.episodeCount ?? null;
  if (!n) return null;
  return { number: n, airAt: schedule?.episodes.find((e) => e.number === n)?.airAt ?? null };
}

/** A game of questions as someone may see it (walked): its view, the facts its questions are graded on there, the answers that
 *  count (none of someone's for an episode after they went out) and its walk (null for a game that neither races nor knocks
 *  players out). Step C2 part 4c: a draft with its own questions, their lines (on `view`: StateLogic.AnswerLogic.withLines), else
 *  none. */
export interface Walked {
  view: LeagueState;
  facts: AnswerFacts;
  rows: AnswerRow[];
  walk: AnswerWalk | null;
  lines?: AnswerLines | null;
}

/**
 * The game as a viewer sees it: at their mark (the spoiler guard's view), as it stood at its end. A game of questions that races
 * or knocks players out (step A11 part 2b: Spec.answerParts) is walked over its graded answers on the viewer's own copy first
 * (StateLogic.AnswerLogic.walk), so it ends, and knocks anyone out, only as far as they've seen, and the copy carries the walk
 * (withWalk) for everything the engine reads of it: its end (lastEpisode, gameOver, spanView), the scores' `out` and the rank. A
 * state that already carries the walk of exactly what this viewer sees (asItStands', nothing hidden from them) keeps it. `rows`:
 * the game's answers when they've been read already; `extra`: what the server adds to its facts (serverFacts), when that has.
 */
export async function walked(o: { leagueId: string; state: LeagueState; playerId: string | null; mark: number | null; rows?: AnswerRow[]; extra?: Partial<AnswerFacts> }): Promise<Walked> {
  const A = StateLogic.AnswerLogic;
  const seen = StateLogic.GhostLogic.viewFor(o.state, o.playerId, o.mark);
  // Its answers; and the format's groups, the trivia key and the episode facts (A13), read once (the seen copy and the one cut at the
  // game's end have the same cast).
  const [stored, extra] = await Promise.all([o.rows ?? (keepsAnswers(o.state) ? storedAnswers(o.leagueId) : []), o.extra ?? serverFacts(o.state, seen, o.leagueId, o.mark, o.playerId)]);
  // (A guess put in for this viewer waits while the question's still theirs to answer: StateLogic.GuessLogic.)
  const all = StateLogic.GuessLogic.answersFor(o.state, stored, o.playerId, o.mark);
  const factsOf = (v: LeagueState): AnswerFacts => ({ ...A.facts(v), ...extra });
  // Step C2 part 4c: a draft's own questions, graded on the viewer's own copy and carried on it as the draft's lines, so its table, its
  // series and what reads them (its knockouts, head to head, teams, a handicap) count them as far as they've seen.
  if (StateLogic.piecesOf(o.state).hasDraftQuestions) {
    const lines = A.lines(seen, all, factsOf(seen));
    const view = StateLogic.spanView(A.withLines(seen, lines));
    return { view, facts: factsOf(view), rows: all, walk: null, lines };
  }
  if (!Spec.answerParts(StateLogic.gameOf(seen))) {
    const view = StateLogic.spanView(seen);
    return { view, facts: factsOf(view), rows: all, walk: null };
  }
  const walk = A.walkOf(seen) ?? A.walk(seen, all, factsOf(seen));
  const view = StateLogic.spanView(A.withWalk(seen, walk));
  return { view, facts: factsOf(view), rows: walk ? A.liveRows(seen, all, walk.out) : all, walk };
}

/**
 * A game of questions that races or knocks players out (step A11 part 2b), as it stands: the league walked over all its answers and
 * every result (StateLogic.AnswerLogic.walk), on a copy that carries the walk, for what reads the league itself: whether someone is
 * out or the game has ended (answers.ts refuses their answers; the questions close), and which results are its to reveal. Any
 * other game, the state as it is. `rows`: the answers read (to reuse), when it read them.
 */
export async function asItStands(leagueId: string, state: LeagueState, rows?: AnswerRow[], viewer?: StageViewer): Promise<{ state: LeagueState; rows?: AnswerRow[] }> {
  // Step A12 part 1: a game in stages, its stages' tables (stageWalk), so its own table is the overall (part 4b: a stage on another
  // season at `viewer`'s mark there).
  if (StateLogic.StageLogic.on(state)) return { state: StateLogic.StageLogic.withWalk(state, await stageWalk(leagueId, state, viewer)), rows };
  // Step C2 part 4c: a draft's own questions, graded on every answer and result, as lines its walk reads (who's out, where it ends).
  if (StateLogic.piecesOf(state).hasDraftQuestions) {
    const all = rows ?? (await storedAnswers(leagueId));
    const lines = StateLogic.AnswerLogic.lines(state, all, await answerFacts(state, state, leagueId));
    return { state: StateLogic.AnswerLogic.withLines(state, lines), rows: all };
  }
  if (!Spec.answerParts(StateLogic.gameOf(state))) return { state, rows };
  const all = rows ?? (await storedAnswers(leagueId));
  const walk = StateLogic.AnswerLogic.walk(state, all, await answerFacts(state, state, leagueId));
  return { state: StateLogic.AnswerLogic.withWalk(state, walk), rows: all };
}

/** What a stage's table is read as: anyone on its couch, no seat (game-view.ts gameView's `playerId` null). */
const STAGE_REF = { leagueId: "", name: "", gameType: "", gameName: "", yourRole: null };

/**
 * Step A12 part 4b: whose marks a stage on another season is cut at (its episodes are that season's, so the game's own mark can't
 * cut it): a person's (`userId`: their mark on that season, guard.ts seenThrough), or "all", the server's own read (everything, as a
 * game's own state is before a viewer's cut). Left out, nothing of such a stage is in the walk (spoiler-safe: a reader that forgot
 * to say whose read it is shows it not started).
 */
export type StageViewer = { userId: string } | "all";

/** A league's season as its settings say it ("<show>/<number>", Spec.seasonKey's), or null. */
const seasonKeyOf = (s: LeagueState): string | null => (s.settings?.showId && s.settings.wikiSeason != null ? `${s.settings.showId}/${s.settings.wikiSeason}` : null);

/**
 * A game in stages' stages' tables (step A12 part 1: StateLogic.StageLogic reads them): each stage league as it stands (a game of
 * questions graded and walked on its answers, as its own table is, and a draft's own questions (C2 part 4c) as its lines; part 4a:
 * bingo's lines and Weekly Calls' right calls counted as
 * their own tables count them, outsideCounts), its table as it stood after each episode it played, the table anyone on its couch sees
 * at that mark (game-view.ts gameView, no seat), up to the episode it's over at; so the game's overall reads at any viewer's mark. One
 * query for the stages, one for each game of questions' answers and a few for each stage of bingo or Calls (each season's schedule
 * and calls book read once); worked out on read, never stored.
 */
export async function stageWalk(parentId: string, parent: LeagueState, viewer?: StageViewer): Promise<StageWalk | null> {
  if (!StateLogic.StageLogic.on(parent)) return null;
  const seasons = new Map<string, Promise<SeasonReads>>();
  // Step A12 part 4b: a game on more than one season: each stage's season (`season` on one that isn't the game's own), when each of its
  // episodes aired (`at`, from its season's schedule: stampAirTimes), and the viewer's mark there.
  const multi = Spec.onSeasons(StateLogic.StageLogic.stages(parent));
  const home = seasonKeyOf(parent);
  const marks = new Map<string, Promise<number | null>>();
  const all = await stagesOf(pool, parentId);
  const { seasonIds, airs } = multi ? await stageSeasons(all.map((r) => r.id)) : { seasonIds: new Map<string, string>(), airs: new Map<string, Map<number, string>>() };
  // Each stage's walk side by side.
  const stages: StageWalk["stages"] = await Promise.all(
    all.map(async (r) => {
      const questions = keepsAnswers(r.state);
      const answers = questions ? await storedAnswers(r.id) : undefined;
      const { state } = await asItStands(r.id, r.state, answers);
      const from = StateLogic.startEpisode(state);
      const latest = StateLogic.SpoilerLogic.latestWithResults(state);
      const there = multi && seasonKeyOf(state) !== home ? seasonKeyOf(state) : null;
      const seasonId = seasonIds.get(r.id) ?? null;
      const aired = seasonId ? airs.get(seasonId) : undefined;
      // A stage on another season, through the viewer's mark there (null: everything).
      if (there && !marks.has(there)) marks.set(there, markThere(seasonId, viewer));
      const cut = there ? await (marks.get(there) as Promise<number | null>) : null;
      const entries: StageWalk["stages"][number]["entries"] = [];
      // Step A12 part 4a: a stage of bingo or Weekly Calls, scored outside its state: an entry at each episode with results or aired
      // (a talk show's lines and calls are the couch's say, with no results).
      const outside = await outsideCounts(r.id, state, seasons);
      const through = Math.min(outside ? Math.max(latest, outside.aired) : latest, cut ?? Number.POSITIVE_INFINITY);
      for (let n = from ?? through + 1; n <= through; n++) {
        if (!state.episodes.some((e) => e.number === n && StateLogic.episodeHasResults(e)) && !(outside && n <= outside.aired)) continue;
        const calls = questions ? await leagueAnswers({ leagueId: r.id, state, playerId: null, mark: n, rows: answers }) : outside ? outside.at(n) : null;
        const v = gameView(STAGE_REF, state, null, n, () => null, calls ?? undefined);
        const at = aired?.get(n);
        entries.push({ episode: n, ...(at ? { at } : {}), over: v.over, rows: v.table.map((t) => ({ playerId: t.playerId, points: t.total, place: t.place })) });
        if (v.over) break;
      }
      // Step A12 part 4c: how the stage takes someone new now (StageLogic.joinsOf, on it as it stands: a game of questions' walk says
      // who's out), for the game's join rule (StageLogic.closed); and, on another season, whether its league is over as far as the
      // viewer has seen there (one that never started then counts as over: part 4b's item 8).
      const ended = there && (cut === null || cut >= latest) && StateLogic.gameOver(state);
      const joins = entries.length && entries[entries.length - 1].over ? "over" : StateLogic.StageLogic.joinsOf(state);
      return { key: r.key, leagueId: r.id, from, to: StateLogic.lastEpisode(state), ...(outside ? { outside: true } : {}), ...(there ? { season: there } : {}), joins, ...(ended ? { ended: true } : {}), entries };
    })
  );
  return { stages };
}

/** Step A12 part 4b: each stage league's season (one query) and when each of each season's episodes airs (its schedule, read once a
 *  season: schedule.ts seasonSchedules). */
async function stageSeasons(ids: string[]): Promise<{ seasonIds: Map<string, string>; airs: Map<string, Map<number, string>> }> {
  const { rows } = await pool.query(
    `SELECT l.id, ss.id AS season_id FROM leagues l
       JOIN shows s ON s.slug = l.settings->>'showId'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.id = ANY($1::uuid[])`,
    [ids]
  );
  const seasonIds = new Map(rows.map((x) => [x.id as string, x.season_id as string]));
  const { seasonSchedules } = await import("./schedule");
  const schedules = await seasonSchedules([...new Set(seasonIds.values())]);
  const airs = new Map([...schedules].map(([id, s]) => [id, new Map((s?.episodes ?? []).filter((e) => e.airAt).map((e) => [e.number, e.airAt as string]))]));
  return { seasonIds, airs };
}

/** Step A12 part 4b: how far a viewer may see a stage on another season (`seasonId`, its league's): nothing without a viewer, everything
 *  for the server's own read (null), else their mark there (null when they see everything). */
async function markThere(seasonId: string | null, viewer: StageViewer | undefined): Promise<number | null> {
  if (viewer === "all") return null;
  if (!viewer || !seasonId) return 0;
  const { EVERYTHING, seenThrough } = await import("./guard");
  const seen = await seenThrough(viewer.userId, seasonId);
  return seen === EVERYTHING ? null : seen;
}

/** A season's schedule and calls book, read once for every stage of bingo or Calls on it (stageWalk). */
type SeasonReads = { schedule: SeasonSchedule | undefined; book: CallBook };

/**
 * A stage of bingo or Weekly Calls (step A12 part 4a): its table at each episode `n` as its own table counts it (bingo.ts leagueBingo,
 * calls.ts leagueCalls): each seat's lines (at the game's points per line) or right calls from its start through n, on its couch, by
 * the seat's first account; over once its last episode (or the season's, or its winner crowned) is within n. Read once, each line or call by its episode,
 * through the later of its latest results and the latest aired (`aired`). `seasons`: each season's schedule and book, shared by the
 * stages. Null for any other game, or one on no season.
 */
async function outsideCounts(leagueId: string, state: LeagueState, seasons: Map<string, Promise<SeasonReads>>): Promise<{ at: (n: number) => GameCalls; aired: number } | null> {
  const pieces = StateLogic.piecesOf(state);
  if (!pieces.hasBingo && !pieces.hasCalls) return null;
  const [{ leagueSeason }, { seasonSchedules, latestAired }, { bingoLines }, { callRights, endedThrough, seasonBook }] = await Promise.all([
    import("./push-events"),
    import("./schedule"),
    import("./bingo"),
    import("./calls"),
  ]);
  const { seasonId, couchId } = await leagueSeason(leagueId);
  if (!seasonId) return null;
  if (!seasons.has(seasonId)) seasons.set(seasonId, (async () => ({ schedule: (await seasonSchedules([seasonId])).get(seasonId), book: await seasonBook(seasonId, Infinity) }))());
  const { schedule, book } = (await seasons.get(seasonId)) as SeasonReads;
  const aired = latestAired(schedule);
  const start = StateLogic.startEpisode(state);
  const end = StateLogic.endEpisode(state);
  const upTo = Math.min(Math.max(StateLogic.SpoilerLogic.latestWithResults(state), aired), end ?? Number.POSITIVE_INFINITY);
  const { rows } = await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND player_id IS NOT NULL ORDER BY seat_slot, created_at", [leagueId]);
  const userOf = new Map<string, string>();
  for (const m of rows) if (!userOf.has(m.player_id)) userOf.set(m.player_id as string, m.user_id as string);
  const byEpisode = new Map<number, Map<string, number>>();
  if (start !== null && upTo >= start) {
    const opts = { from: start, through: upTo, couchId, book, byEpisode };
    const users = [...new Set(userOf.values())];
    await (pieces.hasBingo ? bingoLines(seasonId, users, opts) : callRights(seasonId, users, opts));
  }
  // Each account's count through each episode, added up once (C2 part 3: the scoring sequence's running count), times a line's
  // points (a call's 1).
  const through = Seq.through(byEpisode, start ?? upTo + 1, upTo);
  const each = pieces.hasBingo ? pointsPerLine(state) : 1;
  return {
    aired,
    at: (n) => {
      const counts = through.get(Math.min(n, upTo));
      const right = (p: string) => Seq.counted(counts?.get(userOf.get(p) ?? "") ?? 0, each);
      // Over once its last episode or the season's is within n, or, as the engine knows a season is over, its winner crowned by n (a
      // schedule's episode count can run past the final).
      const ended = endedThrough(schedule, n, end) || StateLogic.gameOver(StateLogic.GhostLogic.viewFor(state, null, n));
      return { right, move: null, through: end === null ? n : Math.min(n, end), ended };
    },
  };
}

/** Whether a question reads its groups from the format's state over time where the season has them (A6 on F3 part 2): the
 *  grader's own test (game-spec answers.js). */
export const readsTimeline = Spec.readsTimeline;

/**
 * The groups a game's group questions read from the season's format state over time (F3 part 2: format-timeline.js groupFacts),
 * by episode, when it asks one each episode and its season is played in groups the league doesn't hold (The Challenge's pairs:
 * research's format section, never staged as moves); undefined otherwise. A season in named tribes or teams (Survivor) reads
 * the league's own while they're played, and since F4 an episode the timeline knows nobody played in them (after a merge, The
 * Challenge 40's eras outside 3-9) is off, with nothing offered. Worked out on read from the season's stored research (one query each
 * time: research that just landed is read at once), never stored. Members are matched to the view's castaways the forgiving way (Core.findCastawayByName), and
 * every lock up to the league's latest episode is covered: one past the last report is the timeline's, unsure.
 */
export async function formatGroupsFor(state: LeagueState, view: LeagueState): Promise<Map<number, FormatGroups> | undefined> {
  if (!StateLogic.AnswerLogic.questions(state).some(readsTimeline)) return undefined;
  // A14 part 2: db/format-timeline.js's, which the bot's calls read too (db/bot-calls.js), so both offer the same groups at a lock.
  return leagueGroupFacts(pool, state, view);
}

/**
 * Step A14 part 2: the bot's own calls on a game's questions played against it (bot_calls, migration 0206: db/bot-calls.js files
 * them), by window ("question|episode", 0 asked once): `bot`, each call once that window has locked for everyone as the players'
 * questions do (StateLogic.AnswerLogic.closed with the schedule's air time and finale, as answers.ts isClosed reads it, nobody's late
 * lock), so nothing graded or shown carries a call sooner; `botCalled`, every window the game still asks that has one (nothing of
 * what it said: what the questions show before the lock). A window the game no longer plays (its span moved) is neither. Undefined
 * for a game with no such question. Read on each read (a call filed just now is in at once), never kept in the state; the schedule is
 * read only while a call's window is still open as the league's own state has it.
 */
export async function botCallsFor(leagueId: string, state: LeagueState, now = new Date()): Promise<Pick<AnswerFacts, "bot" | "botCalled"> | undefined> {
  const A = StateLogic.AnswerLogic;
  const qs = new Map(A.questions(state).filter((q) => Spec.isBeat(q)).map((q) => [q.id, q]));
  if (!qs.size) return undefined;
  const { rows } = await pool.query("SELECT question, episode, answer FROM bot_calls WHERE league_id = $1", [leagueId]);
  const bot = new Map<string, unknown>();
  const botCalled = new Set<string>();
  let lockOf: ((q: Question, ep: number) => { finale: number | null; airAt: string | null }) | null = null;
  for (const r of rows) {
    const q = qs.get(r.question as string);
    const ep = r.episode as number;
    if (!q || (q.asked !== "once" && !A.opensAt(state, q, ep))) continue;
    const key = Spec.botKey(q, ep);
    botCalled.add(key);
    let shut = A.closed(state, q, ep, { now: now.getTime() });
    if (!shut) {
      lockOf ??= await scheduleLock(leagueId, state, now);
      shut = A.closed(state, q, ep, { now: now.getTime(), ...lockOf(q, ep) });
    }
    if (shut) bot.set(key, r.answer);
  }
  return { bot, botCalled };
}

/** A league's season schedule as a question's lock reads it (answers.ts closing's): the finale's episode, and the air time of the
 *  episode that closes a window, for one the league hasn't stamped. */
async function scheduleLock(leagueId: string, state: LeagueState, now: Date): Promise<(q: Question, ep: number) => { finale: number | null; airAt: string | null }> {
  const { leagueSeason } = await import("./push-events");
  const { seasonSchedules } = await import("./schedule");
  const { seasonId } = await leagueSeason(leagueId);
  const schedule = seasonId ? (await seasonSchedules([seasonId], now)).get(seasonId) : undefined;
  const finale = finaleEpisode(schedule)?.number ?? null;
  return (q, ep) => {
    const at = StateLogic.AnswerLogic.closesAt(state, q, ep, finale);
    return { finale, airAt: at === null ? null : (schedule?.episodes.find((e) => e.number === at)?.airAt ?? null) };
  };
}

/** What only the server knows of a game's facts: the timeline's groups (F3 part 2), for a game that asks trivia each round's
 *  trivia key (A13: trivia-key.ts triviaKeyFor), for one an episode fact settles each episode's facts as research said them
 *  (A13 part 2: episode-facts.ts episodeFactsFor), for one played against the bot its calls (A14 part 2: botCallsFor), for one
 *  an outside number settles the numbers stored for its season (A14 part 7: outside-numbers.ts outsideNumbersFor), and for one a
 *  sport's games settle those games (L3: sportsGamesFor), and (G1 part 4) for one a season's added moment settles what research
 *  couldn't settle of it (added-moments.ts unsureMomentsFor). Each only when the game reads it. */
export async function serverFacts(state: LeagueState, view: LeagueState, leagueId: string, mark: number | null = null, playerId: string | null = null): Promise<Pick<AnswerFacts, "formatGroups" | "trivia" | "see" | "episodeFacts" | "unsureMoments" | "bot" | "botCalled" | "outside" | "games" | "slate" | "missed" | "playoffs" | "lines" | "couch">> {
  // B0: and for one the couch's word settles, its word as far as `view` has seen (couch-words.ts couchWordsFor).
  const [formatGroups, trivia, episodeFacts, unsureMoments, bot, outside, games, couch, see] = await Promise.all([formatGroupsFor(state, view), triviaKeyFor(state), episodeFactsFor(state, view), unsureMomentsFor(state), botCallsFor(leagueId, state), outsideNumbersFor(state), sportsGamesFor(state, mark, leagueId), couchWordsFor(leagueId, state, view), storyKeyFor(state, leagueId, mark, playerId)]);
  return { ...(formatGroups ? { formatGroups } : {}), ...(trivia ? { trivia } : {}), ...(see ? { see } : {}), ...(episodeFacts ? { episodeFacts } : {}), ...(unsureMoments ? { unsureMoments } : {}), ...(bot ?? {}), ...(outside ? { outside } : {}), ...(games ?? {}), ...(couch ? { couch } : {}) };
}

/**
 * The games of a week's picks that had begun before the game was made and nobody has a pick on: they aren't in it (the main session,
 * 2026-12-22, from the live test: an NBA week's picks started on its Tuesday said "43 of 53 picked" and "10 finals · you had 0 right" of
 * games nobody could have picked).
 */
const missedGames = ({ rows }: { rows: { created_at: string | Date; picked: string[] }[] }, each: Map<number, Map<string, { listing?: { startsAt?: string | null } | null }>>): string[] => {
  if (!rows[0]) return [];
  const made = new Date(rows[0].created_at).getTime();
  const picked = new Set(rows[0].picked);
  return [...each.values()].flatMap((m) => [...m].filter(([id, g]) => !picked.has(id) && !!g.listing?.startsAt && Date.parse(g.listing.startsAt) < made).map(([id]) => id));
};
/** When a game was made, and which games anybody in it has picked. */
const madeAndPicked = (leagueId: string) =>
  pool.query(
    `SELECT l.created_at, ARRAY(SELECT DISTINCT k FROM game_answers a, jsonb_object_keys(CASE WHEN jsonb_typeof(a.answer) = 'object' THEN a.answer ELSE '{}'::jsonb END) k WHERE a.league_id = l.id) AS picked
       FROM leagues l WHERE l.id = $1`,
    [leagueId]
  );
const withoutGames = <G>(each: Map<number, Map<string, G>>, out: string[]): Map<number, Map<string, G>> => new Map([...each].map(([n, m]) => [n, new Map([...m].filter(([id]) => !out.includes(id)))]));

/** L3 part 1: each episode's game as of the viewer's mark (null: as it stands), for a game that asks a question a sport's game
 *  settles (sports/score.ts leagueGames: from the counts saved at its final), only when it asks one. L3 part 2f part 2: a question
 *  about each game, each episode's games by event id too (`slate`, with each one's listing). L8 part 1's engine items, part 2: a
 *  bracket of the playoffs, a playoffs slate's series as one card (`playoffs`). */
async function sportsGamesFor(state: LeagueState, mark: number | null, leagueId: string): Promise<Pick<AnswerFacts, "games" | "slate" | "missed" | "playoffs" | "lines"> | undefined> {
  const qs = StateLogic.AnswerLogic.questions(state).filter((q) => q.settle?.by === "final" || q.settle?.by === "stat");
  if (!qs.length) return undefined;
  // L3 part 3b: an over/under on a game's own line, the lines kept when each opened (question-lines.ts).
  // A part of the game (docs/PLAN-make-a-game.md step 2): graded from its plays as they come, so it's decided when the part ends.
  const each = qs.some((q) => q.each === "game");
  const [g, lines, made] = await Promise.all([leagueGames(state, { mark, live: !!partOf(state) }), qs.some((q) => q.line === Spec.LINE_GAME) ? keptLines(leagueId) : undefined, each ? madeAndPicked(leagueId) : null]);
  if (!g) return undefined;
  const missed = made ? missedGames(made, g.eachGame) : [];
  // A question whose table gives a stat more by position (Pick a few, soccer's goal) reads everyone's position group.
  if (state.statGroups && qs.some((q) => q.settle?.by === "stat" && q.settle.take === "sum" && q.settle.byPosition)) for (const f of g.games.values()) f.positions = state.statGroups;
  return { games: g.games, ...(each ? { slate: missed.length ? withoutGames(g.eachGame, missed) : g.eachGame } : {}), ...(missed.length ? { missed } : {}), ...(g.playoffs ? { playoffs: g.playoffs } : {}), ...(lines ? { lines } : {}) };
}

/** The facts a game's questions are graded on as a viewer sees them (StateLogic.AnswerLogic.facts), the timeline's groups, the
 *  trivia key, the episode facts, the bot's calls and a sport's games (as they stand) in. */
export async function answerFacts(state: LeagueState, view: LeagueState, leagueId: string): Promise<AnswerFacts> {
  return { ...StateLogic.AnswerLogic.facts(view), ...(await serverFacts(state, view, leagueId)) };
}

/**
 * A game of questions' points by player, as `playerId` sees it at `mark` (the spoiler guard's view: nothing past it is
 * graded), for its table (game-view.ts tableOf ranks it by them, as Weekly Calls' by its calls). Step C2 part 4c: a draft with its
 * own questions, their lines for its table (gameView carries them on the viewer's copy: its own scores add them), and how the couch
 * did against the bot where they're played against it. Null for any other game: a draft's finale predictions are in its own scores.
 */
export async function leagueAnswers(o: { leagueId: string; state: LeagueState; playerId: string | null; mark: number | null; rows?: AnswerRow[] }): Promise<GameCalls | null> {
  const pieces = StateLogic.piecesOf(o.state);
  if (pieces.hasDraftQuestions) {
    const w = await walked(o);
    return { right: () => 0, move: null, lines: w.lines ?? null, bot: botLine(w) };
  }
  if (!pieces.hasQuestions) return null;
  const w = await walked(o);
  // Step A11 part 2b: a game that races or knocks players out has its points in its walk (frozen once someone's out), and the
  // table reads who's out from the walk (gameView puts it on its copy of the league).
  // Graded once, for the table (unless its walk has the points), the bot's line and (U1 step 2b) the season grid's squares.
  const graded = StateLogic.AnswerLogic.grade(w.view, w.rows, w.facts);
  return { right: pointsOf(w, w.walk && !w.facts.bot ? null : graded), move: null, walk: w.walk, bot: botLine(w, graded), episodes: withPairs(episodesOfEarned(graded.earned), w, graded.verdicts), ...storyOpen(w), next: answersIn(w), asked: askedNights(w.view, w.rows, graded, w.facts) };
}

/** Who outlasts whom is asked once and settled a pair at a time: each pair's points are the episode's that settled it, as its reveal says them (a season's other
 *  calls are no episode's, and stay in the total). */
function withPairs(episodes: Map<string, Map<number, number>>, w: Walked, verdicts: Map<string, Verdict>): Map<string, Map<number, number>> {
  const asked = StateLogic.AnswerLogic.questions(w.view).filter((q) => q.answer === "pairs");
  if (!asked.length) return episodes;
  const at = new Map(w.view.episodes.map((e) => [e.id, e.number]));
  const outAt = new Map(w.view.castaways.flatMap((c) => (c.status !== "active" && c.exitEpisodeId && at.has(c.exitEpisodeId) ? [[c.id, at.get(c.exitEpisodeId)!] as const] : [])));
  const last = StateLogic.SpoilerLogic.latestWithResults(w.view);
  for (const q of asked) {
    const pairs = Spec.pairsFrom(q, w.facts.startIn ?? []).map((ids) => ({ key: Spec.pairKey(ids), faces: ids.map((id) => ({ id })) }));
    for (const r of w.rows.filter((x) => x.question === q.id))
      for (const p of pairNights(pairs, r.answer, verdicts.get(`${q.id}|0`), outAt, last)) {
        if (p.mine !== p.won) continue;
        const mine = episodes.get(r.playerId) ?? new Map<number, number>();
        episodes.set(r.playerId, mine.set(p.night, (mine.get(p.night) ?? 0) + q.points));
      }
  }
  return episodes;
}

/** docs/PLAN-story-games.md: on a game that asks an episode's questions and nothing else, the episodes nobody's said yet what happened in; and the last one you've seen, where it's one of
 *  them: its answers are what's next to get. */
function storyOpen(w: Walked): Pick<GameCalls, "open" | "toGet"> {
  const qs = StateLogic.AnswerLogic.questions(w.view);
  if (!qs.length || !qs.every(Spec.isSee)) return {};
  const been = w.view.episodes.filter((e) => StateLogic.inPlay(w.view, e.number) && StateLogic.episodeHasResults(e)).map((e) => e.number).sort((a, b) => a - b);
  const open = been.filter((n) => qs.every((q) => Spec.verdictOf(q, n, w.facts).state === "waiting"));
  const last = been.at(-1);
  const of = last === undefined ? 0 : (w.facts.see?.get(last) ?? []).length;
  return { open, ...(of && open.includes(last!) ? { toGet: { episode: last!, of } } : {}) };
}

/** U1 step 2b: whose answers are in for the next episode's questions (who, never what), for the season grid's next column; null
 *  when the game asks nothing each episode, or it's over. */
function answersIn(w: Walked): { episode: number; set: Record<string, boolean | null> } | null {
  if (StateLogic.gameOver(w.view) || !StateLogic.AnswerLogic.questions(w.view).some((q) => q.asked === "each")) return null;
  const n = StateLogic.SpoilerLogic.latestWithResults(w.view) + 1;
  if (!StateLogic.inPlay(w.view, n)) return null;
  const with_ = new Set(w.rows.filter((a) => a.episode === n).map((a) => a.playerId));
  return { episode: n, set: Object.fromEntries(w.view.players.map((p) => [p.id, with_.has(p.id)])) };
}

/**
 * Step A14 part 2: how the couch did against the bot on a game's questions played against it, as far as the viewer has seen: the
 * windows its call is settled on (a void call isn't one), how many it got right, and each seat's record against it (`beat`: the
 * windows you scored on, right where it wasn't; `level`: both of you right, so nothing scored; `beaten`: it right and you not, of the
 * windows you answered). Round 5 (B2): a level window was counted as beaten.
 * Null for a game with none. The bot is never a seat on the table, nor a place on it: this is a line beside it.
 */
export function botLine(w: Walked, graded?: { verdicts: Map<string, Verdict>; earned: Map<string, Map<string, number>> } | null): BotLine | null {
  const qs = new Map(StateLogic.AnswerLogic.questions(w.view).filter((q) => Spec.isBeat(q)).map((q) => [q.id, q]));
  const calls = w.facts.bot;
  if (!qs.size || !calls) return null;
  // The grade's own (it counts this copy's seats only), and each window's answers, grouped once.
  const { verdicts, earned } = graded ?? StateLogic.AnswerLogic.grade(w.view, w.rows, w.facts);
  const seats = new Set(w.view.players.map((p) => p.id));
  const byWindow = new Map<string, { playerId: string; answer: unknown }[]>();
  for (const a of w.rows) {
    const q = qs.get(a.question);
    if (!q || !seats.has(a.playerId)) continue;
    const key = Spec.botKey(q, a.episode);
    byWindow.set(key, [...(byWindow.get(key) ?? []), { playerId: a.playerId, answer: a.answer }]);
  }
  const line: BotLine = { called: 0, right: 0, vs: {} };
  for (const [key, call] of calls) {
    const cut = key.lastIndexOf("|");
    const q = qs.get(key.slice(0, cut));
    if (!q) continue;
    const ep = Number(key.slice(cut + 1));
    const list = byWindow.get(key) ?? [];
    const v = verdicts.get(key) ?? Spec.verdictOf(q, ep, w.facts);
    const right = Spec.botRight(q, v, call, list, w.facts);
    if (right === null) continue;
    line.called++;
    if (right) line.right++;
    const got = earned.get(key);
    for (const a of list) {
      const r = (line.vs[a.playerId] ??= { beat: 0, beaten: 0, level: 0 });
      if ((got?.get(a.playerId) ?? 0) > 0) r.beat++;
      else if (right && levelWith(q, v, a, list, call, w.facts)) r.level = (r.level ?? 0) + 1;
      else if (right) r.beaten++;
    }
  }
  return line;
}

/** Round 5 (B2): whether an answer was right where the bot's call was right too (level, nobody scores): a number, among the closest
 *  with the bot's call counted beside the couch's (it beat you if it was closer); any other, right by itself. */
export function levelWith(q: Question, v: Verdict, a: { playerId: string; answer: unknown }, list: { playerId: string; answer: unknown }[], call: unknown, facts: AnswerFacts): boolean {
  if (q.answer === "number") return Spec.pointsFor({ ...q, points: 1 } as Question, v, [...list, { playerId: "\u0000bot", answer: call }], facts).has(a.playerId);
  return Spec.isRight(q, v, a, list, facts) === true;
}

/** Each one's points as the table shows them: a walk's (frozen once out), else graded on the view (`graded`, when it has been). */
function pointsOf(w: Walked, graded?: { points: Map<string, number> } | null): Right {
  if (w.walk) {
    const totals = w.walk.totals;
    return (p) => totals[p] ?? 0;
  }
  const { points } = graded ?? StateLogic.AnswerLogic.grade(w.view, w.rows, w.facts);
  const right: Right = (p) => points.get(p) ?? 0;
  const level = ballotLevel(w) ?? lastedLevel(w);
  return level ? Object.assign(right, { level }) : right;
}
/** Whose picks for the end lasted longest (rank.level 'lasted'), where the game goes by it. */
function lastedLevel(w: Walked): Right["level"] {
  const lasted = StateLogic.AnswerLogic.lasted(w.view, w.rows);
  return lasted ? { on: ["how long the picks lasted"], key: (p) => [lasted.get(p) ?? 0] } : undefined;
}
/** A ballot's (docs/PLAN-award-shows.md, section 6): people level at the end, by the last award that told them apart, as far as this viewer's been told. */
function ballotLevel(w: Walked): Right["level"] {
  const q = StateLogic.AnswerLogic.questions(w.view).find((x) => Spec.isSee(x) && x.awards === true);
  const [n, ballot] = (q && [...(w.facts.see ?? [])][0]) || [];
  const by = ballot && levelBy(ballot);
  if (!q || !by) return undefined;
  const picks = new Map(w.rows.filter((r) => r.question === q.id && r.episode === n).map((r) => [r.playerId, r.answer as Record<string, string>]));
  return { on: by.on, settles: true, key: (p) => by.key(withLeft(ballot, picks.get(p), p).had) };
}

/** Step C2 part 4c: a draft's own questions' lines as `playerId` sees it at `mark`, for a reader that carries them on its own copy (the
 *  hub's standings: couch-hub.ts standingOf), or null for any other game. `rows`: the game's answers when they've been read already. */
export async function draftLines(o: { leagueId: string; state: LeagueState; playerId: string | null; mark: number | null; rows?: AnswerRow[] }): Promise<AnswerLines | null> {
  if (!StateLogic.piecesOf(o.state).hasDraftQuestions) return null;
  return (await walked(o)).lines ?? null;
}

/**
 * The same for the hub's standings (couch-hub.ts standingOf), with the episode it's through and whether it's over. `rows`:
 * the game's answers when they've been read already (the hub reads its standing now and one episode back).
 */
export async function answerStanding(o: Parameters<typeof walked>[0]) {
  if (!StateLogic.piecesOf(o.state).hasQuestions) return undefined;
  const w = await walked(o);
  // Through its last episode: its span's end, or where it ended early (step A11 part 2b).
  const end = StateLogic.lastEpisode(w.view);
  const seen = StateLogic.SpoilerLogic.latestWithResults(w.view);
  return { view: w.view, right: pointsOf(w), through: end === null ? seen : Math.min(seen, end), ended: StateLogic.gameOver(w.view), walk: w.walk };
}

/**
 * A Prediction Sheet's nights for one player (step A4 part 2), by episode: the questions asked that episode they answered, how
 * many of those are settled as far as they've seen (the view at their mark), right, and what they earned. For the episodes'
 * "Your night" line (episode-view.ts nightIn); the game's own questions (asked once) are the sheet's, not a night's.
 */
export async function sheetNights(o: { leagueId: string; state: LeagueState; playerId: string; mark: number | null; rows?: AnswerRow[] }): Promise<SheetNights> {
  // Step A11 part 2b: as walked (an answer of someone's for an episode after they went out counts for nobody).
  const { view, facts, rows: live } = await walked(o);
  const seats = new Set(view.players.map((p) => p.id));
  const rows = live.filter((r) => r.episode > 0 && seats.has(r.playerId));
  // What each window earned, A9's ways of combining in (a split pot, a rollover's jackpot, a parlay).
  const { earned, verdicts } = StateLogic.AnswerLogic.grade(view, rows, facts);
  const out: SheetNights = new Map();
  // Asked each episode, or over a run or a phase (A7: a night is the episode its window opens at).
  for (const q of StateLogic.AnswerLogic.questions(view).filter((x) => x.asked !== "once" && !Spec.isCalls(x))) {
    for (const ep of new Set(rows.filter((r) => r.question === q.id).map((r) => r.episode))) {
      const list = rows.filter((r) => r.question === q.id && r.episode === ep).map((r) => ({ playerId: r.playerId, answer: r.answer, guessed: r.guessed }));
      const mine = list.find((r) => r.playerId === o.playerId);
      if (!mine) continue;
      const n = out.get(ep) ?? { answered: 0, settled: 0, off: 0, right: 0, earned: 0 };
      // As the grade has it (A14 part 1: a question the players settle, on the window's answers).
      const v = verdicts.get(`${q.id}|${ep}`) ?? Spec.verdictOf(q, ep, facts);
      // docs/PLAN-story-games.md: an episode's questions, counted one by one ("3 of 5 right").
      if (Spec.isSee(q)) {
        // (A ballot's are all its awards: one they left was filled in, and counts for them as it does in their points.)
        const ballot = q.awards === true ? (facts.see?.get(ep) ?? []) : null;
        const said = Object.entries(ballot ? withLeft(ballot, mine.answer as Record<string, string> | null, mine.playerId).had : ((mine.answer ?? {}) as Record<string, string>));
        const each = v.state === "known" ? (v.each ?? {}) : {};
        n.answered += said.length;
        n.settled += v.state === "off" ? said.length : said.filter(([id]) => each[id]).length;
        if (v.state === "off") n.off += said.length;
        n.right += said.filter(([id, a]) => (each[id] as { right?: string[] } | undefined)?.right?.includes(a)).length;
        n.earned += earned.get(`${q.id}|${ep}`)?.get(o.playerId) ?? 0;
        out.set(ep, n);
        continue;
      }
      n.answered++;
      if (mine.guessed) n.guessed = (n.guessed ?? 0) + 1;
      // Off (nobody went home, right on the line): settled, but it doesn't count either way.
      if (v.state !== "waiting") n.settled++;
      if (v.state === "off") n.off++;
      if (v.state === "known") {
        const right = Spec.isRight(q, v, mine, list, facts);
        // A void pick (F3 part 2: a pair that didn't play as offered) didn't count either way, as an off question doesn't.
        if (right === null) n.off++;
        else if (right) n.right++;
        n.earned += earned.get(`${q.id}|${ep}`)?.get(o.playerId) ?? 0;
      }
      out.set(ep, n);
    }
  }
  // Round e3b: what a night's bonus bets covered of its losing stakes is the night's too (the grade's own line, Spec.BONUS_LINE).
  for (const [ep, n] of out) {
    const cover = earned.get(`${Spec.BONUS_LINE}|${ep}`)?.get(o.playerId) ?? 0;
    n.earned += cover;
    if (cover) n.covered = cover;
  }
  return out;
}
