import { dayOnly } from "@/lib/game/day-only";
import { calledOf } from "@/lib/game/cast-name.js";
import StateLogic from "@/lib/game/state-logic.js";
import { episodesSeen, revealAcross, revealIn, seasonEpisodesSeen, type BackFace, type EpisodeSeen, type Happened, type OutFace, type RevealGame, type RevealPart, type RevealSheet, type RevealSlide, type RevealTable } from "@/lib/game/episode-view";
import { publicMediaSrc } from "@/lib/game/selectors";
import { asShown, plainHeadline, plainRecap } from "@/lib/game/recap-text";
import { latestIn, resultsDueOf, stageAcross, stagedAcross, stagedOf, type Staged } from "@/lib/game/results-due";
import { copyState } from "@/lib/game/copy-state.js";
import type { GameRefIn } from "@/lib/game/game-view";
import type { LeagueState } from "@/lib/game/types";
import type { AnswerRow } from "./answer-points";
import { ALL, episodesCards, resultsOf, type CardColumn } from "./cards";
import type { Game } from "./show-space";
import type { SessionUser } from "./auth-helpers";
import { couchFillsResults } from "./community-results";
import { fillPeople, pool, HttpError } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { lateMark } from "./late-join";
import { picksAfter, type PickToMake } from "./replace";
import { markRevealed, paceRefusal, tellReveal } from "./reveal";
import { revealNight, type RevealNight } from "./reveal-night";
import { weekShown } from "./sport-pace";
import { seasonGifs, type EpisodeGifLine } from "./episode-gifs";
import { seasonFor } from "./said-out";
import { DEFAULT_RUNTIME_MIN, finalAtOf, seasonSchedules } from "./schedule";
import type { ReadOnly } from "./read-only";
import { archivedOf, gamesHere, listedOnly, viewWithCalls, wantsHere, type ArchivedGame, type GameHere, type GamesVia } from "./season-games";
import type { MarkMemo } from "./own-pace-seats";
import { seasonFactsFor } from "./season-stats";
import { accountsOn, stillToWatch } from "./still-to-watch";
import { keepsAnswers, leagueAnswers, sheetNights, storedAnswers } from "./answer-points";
import { remember } from "./sports/held";
import { revealAnswers } from "./answers";
import type { AskedNight, RevealFacts } from "@/lib/game/reveal-facts";
import { callsOn, type NightCalls } from "./night-calls";
import { cardsOf, stoodIn, watchedIn, type Stood, type ToldGame, type Watched } from "./reveal-cards";
import { episodeBingo, leagueBingo } from "./bingo";
import { FREE_KEY } from "@/lib/game/bingo";
import { episodeCalls, leagueCalls } from "./calls";

// A season's episodes and its one reveal, for the new design's show space (docs/PLAN-new-design.md step 2):
//   GET  /api/seasons/[id]/episodes   every episode as far as you've seen (who went home, what happened, the top
//        scorers, your line in each game), the ones whose results are in but hidden until you reveal, the one
//        that's aired and waiting for results, and what's still to air.
//   POST /api/seasons/[id]/reveal     reveal episode n for every game you play on the couch's season, at once
//        (reveal.ts per league, so classic's rules hold: linked leagues together, the chat line, a late joiner a
//        week at a time; progress moves show_follows with each mark), then its beats.
//
// Results arrive in stages (StateLogic.resultsStage): early (who went home: Survival Pool and Outlast settle,
// Weekly Lineup so far) and final (every point). Revealing an early episode leaves show_follows.early_seen at it,
// so when its final scores land the show space says so once (the morning update), with nothing new to spoil; and
// early_night (step 8) keeps what your Weekly Lineup stood at, so the morning update shows so far → final.
//
// Spoiler-safe through guard.ts: everything is read from your own copy of each league at your mark (game-view.ts,
// episode-view.ts). A hidden episode says only that its results are in, and at which stage.

export type EpisodeStatus = "seen" | "hidden" | "waiting" | "aired";

export interface EpisodeRow extends Partial<Omit<EpisodeSeen, "number" | "stage">> {
  number: number;
  airAt: string | null;
  /** aired (step 10): a show you only watch, an episode that's aired with no results to show; `watched` says whether
   *  you've seen it (by where you are). */
  status: EpisodeStatus;
  stage: "early" | "final" | null;
  /** When its final results are in for players (12:00 noon the day after it airs, the season's zone: final-results.js). */
  finalAt?: string | null;
  watched?: boolean;
  /** Its title from the listings, once you've seen it (a title can give an episode away). */
  title?: string | null;
  /** A picture from it (0532), once you've seen it. */
  still?: string | null;
  /** What happened (Fill in what happened: episode-recaps.ts, 0143), once you've seen it. */
  summary?: string | null;
  /** Its headline, one line over the write-up in Tonight's Last time (0456), once you've seen it. The reveal never shows it. */
  headline?: string | null;
  /** React with a GIF (docs/PLAN-gif-reactions.md): how many GIFs and a few of them, on an episode you've seen (episode-gifs.ts
   *  seasonGifs; the couch's people who share the show, or only yours with nobody else on the couch). */
  gifs?: EpisodeGifLine;
}

export interface SeasonEpisodes {
  seenThrough: number | null;
  /** Newest first: hidden ones, the one waiting, then every one you've seen. */
  episodes: EpisodeRow[];
  /** The next episode to reveal (the first whose results are in past your mark), how far its results are, and when its
   *  final results are in. */
  reveal: { episode: number; stage: "early" | "final"; finalAt: string | null } | null;
  /** An episode that's finished airing with nothing in yet, and when its final results are due. */
  waiting: { episode: number; airAt: string | null; finalAt?: string | null } | null;
  /** The morning update: the episode you revealed early whose final scores are in now. */
  final: { episode: number; finalAt: string | null } | null;
  stillIn: number | null;
  toAir: { from: number; to: number | null } | null;
  /** When the ones still to come air, by number, where somebody has said (never a guess): the season strip's days. */
  dates?: Record<number, string>;
  /** A player's quiet "Full scores need one paste" (step 6b): the newest episode you've seen with only its early results, when the couch lets anyone fill them in. */
  fill: { episode: number } | null;
  /** A fix changed your points on an episode you've seen (result-fixes.ts fixNews; put on by the route, whichever way the rest was read). */
  fixed?: { ids: string[]; ep: number; games: { name: string; points: number }[] } | null;
}

/** A game you joined late and are still catching up in (StateLogic.GhostLogic). */
const catchingUpIn = (h: GameHere) => StateLogic.GhostLogic.isCatchingUp(h.state, h.playerId);

/** A Prediction Sheet's points around episode n and its nights, for the reveal (step A4 part 2); step C2 part 4c, a draft's own
 *  questions' lines around it (its table adds them); undefined for any other game. */
async function revealSheet(h: GameHere, n: number, late: Watched["late"]): Promise<RevealSheet | undefined> {
  if (!keepsAnswers(h.state)) return undefined;
  try {
    const o = { leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, rows: h.answers ?? (await storedAnswers(h.game.leagueId)) };
    // A draft's own questions: their lines only (the reveal's night line is a Prediction Sheet's).
    const sheet = StateLogic.piecesOf(h.state).hasQuestions;
    const [was, now, nights] = await Promise.all([leagueAnswers({ ...o, mark: n - 1 }), leagueAnswers({ ...o, mark: n }), sheet ? sheetNights({ ...o, mark: n }) : new Map()]);
    // The seat's own calls asked once (Outlast's "Who wins?"), so the finale's beat says how its call went (round e3o).
    const called = Object.fromEntries(o.rows.filter((r) => r.playerId === h.playerId && r.episode === 0 && typeof r.answer === "string").map((r) => [r.question, r.answer as string]));
    // Lane 5 (C39): a game of questions' answers that episode, for its slide (never a draft's own questions: its slide is its team's).
    const answers = sheet && h.game.seasonId && !StateLogic.piecesOf(h.state).hasRoster && !StateLogic.piecesOf(h.state).hasActiveRoster ? await revealAnswers(h, h.game.seasonId, n, late).catch(() => undefined) : undefined;
    return { was, now, nights, called, ...(answers?.answers.length ? { answers: answers.answers } : {}), ...(answers?.news ? { news: answers.news } : {}), ...(answers?.note ? { note: answers.note } : {}), ...(answers?.asked ? { asked: answers.asked } : {}) };
  } catch (e) {
    // The mark has moved already: the reveal goes on without the sheet's points rather than failing.
    console.error(`[season-episodes] reveal sheet ${h.game.leagueId}:`, e);
    return undefined;
  }
}

/** Scored by the show's calls or by bingo lines, outside its own state. */
function scoredOutside(h: GameHere): boolean {
  const p = StateLogic.piecesOf(h.state);
  return p.hasBingo || (p.hasCalls && !StateLogic.pickEmCallsOn(h.state));
}
/** One of those as it stood at a mark. */
function outsideAt(user: SessionUser, seasonId: string, couchId: string | null, h: GameHere, mark: number) {
  // The game's own couch, as its page reads it (season-games.ts): the link's was often none, and with nobody to agree with your own
  // ticks settled alone, so the slide said 28 lines and the page 21 (lane 8 part 1).
  const o = { state: h.state, couchId: h.game.couchId ?? couchId, seasonId, playerId: h.playerId, userId: user.id, mark, userOf: h.userOf };
  return StateLogic.piecesOf(h.state).hasBingo ? leagueBingo(o) : leagueCalls(o);
}

/** A game scored by the show's calls or by bingo lines (lane 5): its reads before and after the episode (outside its state), as its page
 *  reads them (season-games.ts viewWithCalls), so its slide's table counts them. */
async function outsideSheet(user: SessionUser, seasonId: string, couchId: string | null, h: GameHere, n: number, late: Watched["late"]): Promise<RevealSheet | undefined> {
  if (!scoredOutside(h)) return undefined;
  const at = (mark: number) => outsideAt(user, seasonId, couchId, h, mark).catch(() => null);
  const bingo = StateLogic.piecesOf(h.state).hasBingo, on = h.game.couchId ?? couchId;
  const [was, now, said] = await Promise.all([
    at(n - 1),
    at(n),
    (bingo ? episodeBingo(user, seasonId, on, n).then((b) => (b.squares.length ? { card: { words: b.squares.map((s) => (s.key === FREE_KEY ? "Free" : s.label)), waits: b.truth ? b.lines.waiting : 0 } } : null)) : callsSaid(user, seasonId, on, n, h, late)).catch(() => null),
  ]);
  return now ? { was, now, nights: new Map(), ...(said ?? {}) } : undefined;
}

/** One game's part in the reveal of episode `n`, its last night saying who won only once everyone in it has watched (still-to-watch.ts). */
async function partOf(h: GameHere, n: number, sheet: RevealSheet | undefined, { marks, late }: Watched, { held }: Stood): Promise<RevealPart | null> {
  const view = StateLogic.spanView(StateLogic.GhostLogic.viewFor(h.state, h.playerId, n));
  const over = StateLogic.piecesOf(h.state).hasBingo ? !!sheet?.now?.ended : StateLogic.gameOver(view);
  const waits = !over
    ? false
    : sheet?.now?.waiting
      ? sheet.now.waiting.length > 0
      : (await stillToWatch({ full: h.state, view, through: n, seasonId: h.game.seasonId, accounts: () => accountsOn(h.game.leagueId) }).catch(() => [])).length > 0;
  // Head to head: a game isn't a win until both have watched it. (Marks that can't be read: nothing's said to wait, and who somebody starts stays theirs.)
  return revealIn(h.ref, h.state, h.playerId, n, h.userOf, sheet, waits, StateLogic.MatchupLogic.on(h.state) ? marks : null, late, held);
}

/** Your calls of the night, which the reveal goes on without when they can't be read. */
const called = (user: SessionUser, seasonId: string, couchId: string | null, n: number, told: ToldGame[]) =>
  callsOn(user, seasonId, couchId, n, told).catch((e) => {
    console.error(`[reveal] calls ${seasonId} ${n}:`, e);
    return null;
  });

/** One of your games that night, with who in it has watched it, for its part and its card (reveal-cards.ts). Null with nothing of it to tell. */
async function toldOf(user: SessionUser, seasonId: string, couchId: string | null, h: GameHere, n: number, memo?: MarkMemo): Promise<ToldGame | null> {
  const watched = await watchedIn(h, n, memo);
  const at = async (mark: number) =>
    keepsAnswers(h.state) ? leagueAnswers({ leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, rows: h.answers ?? (await storedAnswers(h.game.leagueId)), mark }) : scoredOutside(h) ? outsideAt(user, seasonId, couchId, h, mark) : undefined;
  const [sheet, stood] = await Promise.all([
    revealSheet(h, n, watched.late).then((s) => s ?? outsideSheet(user, seasonId, couchId, h, n, watched.late)),
    // (Where they've got to can't be read: where they stood before tonight, and nothing said of how far.)
    stoodIn(h, n, watched.late, at).catch((e): Stood => {
      console.error(`[reveal] standing ${h.game.leagueId}:`, e);
      return { held: new Map(), told: new Set() };
    }),
  ]);
  const part = await partOf(h, n, sheet, watched, stood);
  return part && { h, part, sheet, watched, stood };
}

/** One of your games' part in the reveal of an episode you've seen, for the bell (push-events.ts; lane 7 part 14): the slide's own read, your
 *  copy of the game at it, and your seat. Null short of the episode, or with no results of it. */
export async function nightPart(user: SessionUser, seasonId: string, leagueId: string, n: number): Promise<{ part: RevealPart; view: LeagueState; playerId: string } | null> {
  const { here } = await gamesHere(user, seasonId, null, null, leagueId);
  const h = here.find((x) => x.game.leagueId === leagueId);
  if (!h || (h.mark !== null && h.mark < n)) return null;
  const told = await toldOf(user, seasonId, null, h, n);
  return told && { part: told.part, view: StateLogic.GhostLogic.viewFor(h.state, h.playerId, n), playerId: h.playerId };
}

/** Your calls on an episode for its slide (lane 8 part 1: Weekly Calls showed a table and not one of your calls): what each asked, what you
 *  said, right or not, who else said the same, and the night's news ("2 of 2 right"). Null when you made none. */
async function callsSaid(user: SessionUser, seasonId: string, couchId: string | null, n: number, h: GameHere, late: Watched["late"]): Promise<Pick<RevealSheet, "answers" | "news" | "asked"> | null> {
  const d = await episodeCalls(user, seasonId, couchId, n);
  const seats = new Set(h.state.players.filter((p) => !late.has(p.id)).map((p) => h.userOf(p.id)).filter(Boolean));
  const short = (o: { label: string; goesBy?: string }) => calledOf({ name: o.label, goesBy: o.goesBy });
  const answers = d.questions.flatMap((q) => {
    const mine = d.mine[q.key];
    if (!mine) return [];
    const v = d.verdicts?.[q.key] ?? null;
    const said = q.options.find((o) => o.key === mine);
    const mark = v?.state === "known" ? (v.right.includes(mine) ? ("right" as const) : ("wrong" as const)) : v?.state === "off" ? ("off" as const) : ("open" as const);
    const right = v?.state === "known" ? q.options.filter((o) => v.right.includes(o.key)).map(short) : [];
    const was = q.kind === "yesno" ? (right[0] === "Yes" ? "It happened" : "It didn't happen") : right.length ? `It was ${right.length > 1 ? `${right.slice(0, -1).join(", ")} and ${right.at(-1)}` : right[0]}` : null;
    const also = d.people.filter((p) => p.userId !== user.id && seats.has(p.userId) && p.calls[q.key] === mine).map((p) => ({ id: p.userId, name: p.name }));
    const rule = mark === "wrong" ? was : mark === "off" ? (v as { why: string }).why : mark === "open" ? "Still to settle" : null;
    return [{ ask: q.what ? `${q.what}?` : q.lead, said: q.kind === "yesno" ? (said?.label ?? mine) : said ? short(said) : "Answered", photo: said?.photo ?? null, mark, payoff: mark === "right" ? "+1" : "", amount: mark === "right" ? "+1" : null, ...(rule ? { rule } : {}), ...(also.length ? { also } : {}) }];
  });
  // Everybody's, for its card: what each said, and nothing of whoever hasn't watched.
  const asked: AskedNight = { asks: [], by: {}, guessed: [], cast: {}, covered: {} }, seatOf = new Map(h.state.players.map((p) => [h.userOf(p.id), p.id]));
  const outAt = (id: string) => { const c = h.state.castaways.find((x) => x.id === id), e = c?.status === "eliminated" ? h.state.episodes.find((x) => x.id === c.exitEpisodeId)?.number : undefined; return e !== undefined && e <= n ? e : undefined; };
  for (const q of d.questions) {
    const v = d.verdicts?.[q.key] ?? null, say = (x: string) => { const o = q.options.find((y) => y.key === x), key = q.kind === "yesno" ? x : `${x}`, out = outAt(x); asked.cast[key] ??= { name: o ? (q.kind === "yesno" ? o.label : short(o)) : x, photo: o?.photo ?? null, ...(out !== undefined ? { out } : {}) }; return key; };
    asked.asks.push({ id: q.key, ask: q.what ? `${q.what}?` : q.lead, was: v?.state === "known" ? v.right.map(say) : null, ...(v?.state === "off" ? { off: true as const } : {}) });
    for (const p of [{ userId: user.id, calls: d.mine }, ...d.people.filter((x) => x.userId !== user.id && seats.has(x.userId))]) {
      const seat = seatOf.get(p.userId), x = p.calls[q.key];
      if (!seat || !x) continue;
      const right = v?.state === "known" ? v.right.includes(x) : null;
      (asked.by[seat] ??= []).push({ ask: q.key, ids: [say(x)], right, net: right ? 1 : 0 });
    }
  }
  if (!answers.length) return asked.asks.length ? { asked } : null;
  const known = answers.filter((a) => a.mark === "right" || a.mark === "wrong");
  const right = known.filter((a) => a.mark === "right").length;
  return { answers, asked, ...(known.length ? { news: { head: known.length === d.questions.length ? `${right} of ${known.length} right` : `${right} right` } } : {}) };
}

/** What the episodes read takes of one of your games here: today's from the game read in full (todayItem), cards' from its card
 *  (seasonEpisodesViaCards). */
interface EpisodesGame {
  leagueId: string;
  yourRole: string | null;
  /** Weekly Calls or Weekly Bingo: scored from calls or bingo cards, with no results of its own, so left out. */
  skip: boolean;
  /** It scores by moments: its episodes are told first. */
  moments: boolean;
  /** You joined late and are catching up in it: it reveals from its own strip. */
  catchingUp: boolean;
  staged: Staged;
  /** Each episode seen in it at your mark (episodesSeen), new objects each time (the merge adds to them). */
  seen: () => Promise<EpisodeSeen[]>;
  /** How many of its people are still in at your mark (asked of the first game alone). */
  stillIn: () => Promise<number | null>;
}

/** One of your games read in full, as the episodes read takes it. `caught`: told when its sheet's nights can't be read (it goes on
 *  without them: a card's making isn't kept). */
function todayItem(h: GameHere, caught?: () => void): EpisodesGame {
  const pieces = StateLogic.piecesOf(h.state);
  return {
    leagueId: h.game.leagueId,
    yourRole: h.game.yourRole,
    skip: pieces.hasCalls || pieces.hasBingo,
    moments: pieces.scores === "moments",
    catchingUp: catchingUpIn(h),
    staged: stagedOf(h.state),
    seen: async () => {
      // A Prediction Sheet's nights come from its answers (step A4 part 2: answer-points.ts sheetNights); read-only, nobody's.
      const sheet = !h.readOnly && pieces.hasQuestions
        ? await sheetNights({ leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, mark: h.mark, rows: h.answers }).catch((e) => {
            console.error(`[season-episodes] sheet nights ${h.game.leagueId}:`, e);
            caught?.();
            return undefined;
          })
        : undefined;
      return episodesSeen(h.ref, h.state, h.readOnly ? null : h.playerId, h.mark, sheet);
    },
    stillIn: async () => {
      // Who's still in: one stored without its people (a Pick'em: db.ts fillPeople) given its season's first, on a copy: the state is the
      // request's (request-once), and filling it in place gave the other parts of the request (the Games tab, in the show's screen call)
      // the people too, or not, by which read first.
      const state = h.state.castaways?.length ? h.state : copyState(h.state);
      await fillPeople(pool, state);
      return StateLogic.GhostLogic.viewFor(state, h.playerId, h.mark).castaways.filter((c) => c.status !== "eliminated").length;
    },
  };
}

/** The episodes you may be told about, merged across your games here (or, playing none, the season's own results). `ro`:
 *  told from the game open read-only (read-only.ts), as its couch has it: nobody's own line, and no Fill it in. */
export async function seasonEpisodes(user: SessionUser, seasonId: string, couchId: string | null, ro: ReadOnly | null = null): Promise<SeasonEpisodes> {
  return episodesFrom(
    user,
    seasonId,
    couchId,
    ro,
    gamesHere(user, seasonId, couchId, ro).then(({ seen, here }) => ({ seen, all: here.map((h) => todayItem(h)) }))
  );
}

/** The episodes read over each game's items (today's, or cards'), in the listing's order, with your season mark. */
async function episodesFrom(user: SessionUser, seasonId: string, couchId: string | null, ro: ReadOnly | null, games: Promise<{ seen: number; all: EpisodesGame[] }>): Promise<SeasonEpisodes> {
  const [{ seen, all }, schedules, follow, recapRows] = await Promise.all([
    games,
    seasonSchedules([seasonId]),
    pool.query("SELECT early_seen FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]),
    pool.query(
      `SELECT se.number, se.summary, se.headline, se.still_url, s.kind FROM season_episodes se JOIN show_seasons ss ON ss.id = se.season_id JOIN shows s ON s.id = ss.show_id
        WHERE se.season_id = $1 AND (se.summary IS NOT NULL OR se.still_url IS NOT NULL)`,
      [seasonId]
    ),
  ]);
  const stillOf = new Map(recapRows.rows.map((r) => [r.number as number, (r.still_url as string | null) ?? null]));
  // As people read them: a show's without its vote tallies (unchecked AI counts), a sport's with its score (recap-text.ts asShown).
  const written = recapRows.rows.filter((r) => r.summary);
  const recaps = new Map(written.map((r) => [r.number as number, asShown(plainRecap(r.summary as string), r.kind)]));
  const headlines = new Map(
    written.map((r) => {
      const h = plainHeadline(r.headline);
      return [r.number as number, h ? plainHeadline(asShown(h, r.kind)) : null];
    })
  );
  // A game scored from calls or bingo cards (Weekly Calls, Weekly Bingo: step 12) has no results of its own: its show's episodes
  // list as a show you only watch does, every one that's aired.
  // Step R1: each game's pieces (what its spec is made of), read once (todayItem).
  const here = all.filter((h) => !h.skip);
  const schedule = await seasonFor(user.id, seasonId, schedules.get(seasonId), seen);
  const airAt = (n: number) => schedule?.episodes.find((e) => e.number === n)?.airAt ?? null;
  const finalAt = finalAtOf(schedule);
  // Its title from the listings: only on an episode you've seen (a title can give one away), so Tonight's recap cards can say it.
  const titleOf = (n: number) => schedule?.episodes.find((e) => e.number === n)?.title ?? null;
  const now = Date.now();
  const finished = (n: number) => {
    const ep = schedule?.episodes.find((e) => e.number === n);
    return !!ep?.airAt && Date.parse(ep.airAt) + (dayOnly(Date.parse(ep.airAt)) ? 0 : (ep.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000) <= now;
  };
  const mark = seen === EVERYTHING ? Number.POSITIVE_INFINITY : seen;
  // A game you're catching up in (step 9) reveals one episode at a time from its own strip on Tonight (catchUpReveal),
  // so what's hidden and the reveal are the other games'.
  const states = here.filter((h) => !h.catchingUp).map((h) => h.staged);

  // What you've seen: each episode once, its people and recap from the first game that has them (a Weekly Lineup's
  // for the scorers), every game's line.
  const seenRows = new Map<number, EpisodeSeen>();
  // Step R1: a game that scores by moments first (its spec's score.by), never a type compared by name.
  const moments = (h: (typeof here)[number]) => Number(h.moments);
  const order = [...here].sort((a, b) => moments(b) - moments(a));
  // Read side by side, merged in order.
  const read = await Promise.all(order.map((h) => h.seen()));
  for (const eps of read) {
    for (const ep of eps) {
      const had = seenRows.get(ep.number);
      if (!had) seenRows.set(ep.number, ep);
      else {
        had.lines.push(...ep.lines);
        if (ep.stage === "early") had.stage = "early";
      }
    }
  }
  // Each game's lines in the couch's order, whichever game was read first.
  const rank = new Map(here.map((h, i) => [h.leagueId, i]));
  for (const ep of seenRows.values()) {
    ep.lines.sort((a, b) => (rank.get(a.leagueId) ?? 0) - (rank.get(b.leagueId) ?? 0));
    // Linked games often ask the same prediction: say it once.
    ep.lines = ep.lines.filter((l, i) => l.gameType !== "predictions" || ep.lines.findIndex((x) => x.gameType === l.gameType && x.big === l.big && x.line === l.line) === i);
  }
  if (!here.length) for (const ep of await notPlaying(user, seasonId, couchId, mark)) seenRows.set(ep.number, ep);

  // An episode you've seen carries its write-up too (Tonight's Last time, the episode's page: docs/design-round/tonight-writeup-spec.md),
  // not only a show's with no results: a competition's says how the vote went, which its Out plate can't.
  const rows: EpisodeRow[] = [...seenRows.values()].map((ep) => ({ ...ep, airAt: airAt(ep.number), finalAt: finalAt(ep.number), status: "seen" as const, title: titleOf(ep.number), still: stillOf.get(ep.number) ?? null, summary: recaps.get(ep.number) ?? null, headline: headlines.get(ep.number) ?? null }));
  // A show you only watch (step 10): every episode that's aired is listed, with results or not, seen by you or not yet.
  if (!here.length) {
    for (const e of schedule?.episodes ?? []) {
      if (finished(e.number) && !seenRows.has(e.number)) {
        const watched = e.number <= mark;
        rows.push({ number: e.number, airAt: e.airAt, status: "aired", stage: null, watched, title: watched ? e.title : null, still: watched ? (stillOf.get(e.number) ?? null) : null, summary: watched ? (recaps.get(e.number) ?? null) : null, headline: watched ? (headlines.get(e.number) ?? null) : null });
      }
    }
  }
  const latestOf = (games: Staged[]) => Math.max(0, ...games.map((g) => g.latest));
  const latest = latestOf(states);
  const hiddenFrom = Number.isFinite(mark) ? mark + 1 : latest + 1;
  for (let n = hiddenFrom; n <= latest; n++) {
    const stage = stagedAcross(states, n);
    if (stage && !seenRows.has(n)) rows.push({ number: n, airAt: airAt(n), finalAt: finalAt(n), status: "hidden", stage });
  }
  // The latest episode that's finished airing with no results in any of your games yet.
  const aired = (schedule?.episodes ?? []).filter((e) => finished(e.number)).map((e) => e.number);
  const last = aired.length ? Math.max(...aired) : 0;
  const waiting = here.length && last > latestOf(here.map((h) => h.staged)) && !rows.some((r) => r.number === last) ? { episode: last, airAt: airAt(last), finalAt: finalAt(last) } : null;
  if (waiting) rows.push({ number: waiting.episode, airAt: waiting.airAt, status: "waiting", stage: null });
  rows.sort((a, b) => b.number - a.number);

  const due = resultsDueOf(states, mark, follow.rows[0]?.early_seen as number | null | undefined, finalAt);
  const count = schedule?.episodeCount ?? null;
  const highest = Math.max(0, ...rows.map((r) => r.number), last);
  // Who's still in, from your first game (todayItem's stillIn).
  const stillIn = here[0] ? await here[0].stillIn() : null;
  // Whoever runs a game fills results in from Backstage; anyone else gets the quiet ask, once they've seen the episode.
  const runs = here.some((h) => h.yourRole === "commissioner" || h.yourRole === "admin");
  const earlySeen = rows.filter((r) => r.status === "seen" && r.stage === "early").map((r) => r.number);
  const fill = couchId && here.length && !runs && !ro && earlySeen.length && (await couchFillsResults(couchId)) ? { episode: Math.max(...earlySeen) } : null;
  // Each episode you've seen with its GIFs (only through your mark: seasonGifs reads nothing past it).
  const gifs = await seasonGifs(user.id, seasonId, couchId, mark);
  for (const r of rows) if (r.status === "seen" || (r.status === "aired" && r.watched)) r.gifs = gifs.get(r.number) ?? { n: 0, mine: false, urls: [] };
  return {
    seenThrough: Number.isFinite(seen) ? seen : null,
    episodes: rows,
    reveal: due.reveal,
    waiting,
    final: due.final,
    stillIn,
    toAir: count === null || highest < count ? { from: highest + 1, to: count } : null,
    dates: Object.fromEntries((schedule?.episodes ?? []).flatMap((e) => (e.said && e.airAt && e.number > highest ? [[e.number, e.airAt] as const] : []))),
    fill,
  };
}

// The episodes read through cards (docs/PLAN-settle-once.md step 3, "a game's page, the reveal and `episodes`"; CARDS_EPISODES): a card's
// `episodes` part (cards.ts HomeList) keeps what the read takes of a game at a seat and mark, and the episodes seen go in the card's
// column. Read today's way, the card saying so or the read: a game at its own pace, in stages, a part that failed, no card, a listing that
// says otherwise. Today's way is today's code (gamesHere with `only` set to those games); the merge over them all is episodesFrom.

/** What the episodes read takes of a game at one seat and mark, besides its episodes seen (cards.ts HomeList `episodes`). */
export interface EpisodesPart {
  /** Read today's way, never from the card: "pace", a game at its own pace (the listing readies a sport's such game before it reads your
   *  mark); "stages", a game in stages (its standing reads your account's mark on its stages' seasons: standingHere); "failed", making it
   *  failed (logged). */
  today: "pace" | "stages" | "failed" | null;
  /** Weekly Calls or Weekly Bingo, which the read leaves out. */
  skip: boolean;
  /** The listing's type and kind the lines were made with: the read reads the game today's way where its listing says otherwise. */
  made: { gameType: string; gameName: string } | null;
  moments: boolean;
  catchingUp: boolean;
  /** Its results as the walked state has them (cards.ts resultsOf: stagedOf's). */
  results: { latest: number; stages: Record<string, "early" | "final"> };
  stillIn: number | null;
}

/**
 * A card's part for the episodes read (cards.ts homeList), for one seat at one mark (null: everything): from the state as stored, and the
 * game readied and walked (`ready`, shared with the other parts that read it so), as todayItem takes it of a game read in full. The
 * episodes seen go back as their JSON, for the card's column.
 */
export async function episodesCard(
  leagueId: string,
  state: LeagueState,
  seat: string,
  mark: number | null,
  o: { gameType: string; gameName: string; name: string; ready: () => Promise<{ state: LeagueState; answers?: AnswerRow[] }> }
): Promise<{ part: EpisodesPart; seen: string | null; caught: boolean }> {
  const pieces = StateLogic.piecesOf(state);
  const made = { gameType: o.gameType, gameName: o.gameName };
  const part: EpisodesPart = { today: null, skip: false, made, moments: pieces.scores === "moments", catchingUp: false, results: { latest: 0, stages: {} }, stillIn: null };
  if (pieces.hasCalls || pieces.hasBingo) return { part: { ...part, skip: true }, seen: null, caught: false };
  const today = StateLogic.GhostLogic.ownPace(state) ? "pace" : StateLogic.StageLogic.on(state) ? "stages" : null;
  if (today) return { part: { ...part, today }, seen: null, caught: false };
  let caught = false;
  const walked = await o.ready();
  const ref: GameRefIn = { leagueId, name: o.name, gameType: o.gameType, gameName: o.gameName, yourRole: null, solo: null };
  const h = todayItem({ game: { leagueId, yourRole: null } as Game, ref, state: walked.state, playerId: seat, mark, userOf: () => null, ...(walked.answers ? { answers: walked.answers } : {}) }, () => (caught = true));
  const seen = await h.seen();
  const stillIn = await h.stillIn();
  return { part: { ...part, catchingUp: h.catchingUp, results: resultsOf(walked.state), stillIn }, seen: JSON.stringify(seen), caught };
}

/**
 * The episodes read through cards (seasonEpisodes' answer): your games on the season, each from its card, or read in full today's way
 * (gamesHere with `only` set to them): those at their own pace first (the listing readies a sport's such game before it reads your mark),
 * then the others the cards say; then today's merge over them all, in the listing's order.
 */
export async function seasonEpisodesViaCards(user: SessionUser, seasonId: string, couchId: string | null, via: GamesVia): Promise<SeasonEpisodes> {
  const games = (async () => {
    const { list, paced } = await listedOnly(user, seasonId, couchId);
    const first = paced.size ? await gamesHere(user, seasonId, couchId, null, paced) : null;
    const rest = list.filter((g) => !paced.has(g.leagueId));
    const { seat, seen, wants } = await wantsHere(user, seasonId, rest, via);
    const cards = await episodesCards(wants, { readOnly: via.readOnly });
    const carded = new Map<string, EpisodesGame>();
    for (const g of rest) {
      const mine = seat.get(g.leagueId);
      const c = mine ? cards.get(`${g.leagueId}|${mine.playerId}`) : undefined;
      const p = c?.list.episodes;
      if (!mine || !c || !p || p.today || !p.made || p.made.gameType !== g.gameType || p.made.gameName !== g.gameName) continue;
      // This read's own copy: the merge adds to the episodes it's given.
      const column = !p.skip && c.view ? (JSON.parse(c.view) as CardColumn) : null;
      if (!p.skip && !column?.episodes) continue;
      const episodes = (column?.episodes ?? []) as EpisodeSeen[];
      carded.set(g.leagueId, {
        leagueId: g.leagueId,
        yourRole: g.yourRole,
        skip: p.skip,
        moments: p.moments,
        catchingUp: p.catchingUp,
        staged: { latest: p.results.latest, stage: (n) => p.results.stages[n] ?? null },
        seen: async () => episodes,
        stillIn: async () => p.stillIn,
      });
      via.where?.set(g.leagueId, `game=${g.leagueId} seat=${mine.playerId} mark=${c.mark === ALL ? "all" : c.mark}`);
    }
    const todays = new Set(rest.filter((g) => seat.has(g.leagueId) && !carded.has(g.leagueId)).map((g) => g.leagueId));
    const then = todays.size ? await gamesHere(user, seasonId, couchId, null, todays) : null;
    const read = new Map([...(first?.here ?? []), ...(then?.here ?? [])].map((h) => [h.game.leagueId, h]));
    const all: EpisodesGame[] = [];
    for (const g of list) {
      const h = read.get(g.leagueId);
      const c = carded.get(g.leagueId);
      if (h) all.push(todayItem(h));
      else if (c) all.push(c);
    }
    return { seen, all };
  })();
  return episodesFrom(user, seasonId, couchId, null, games);
}

/** Playing nothing here: each episode of the season's results up to your mark, who went home and what happened (the facts
 *  the stats count, season-stats.ts); with no approved cast to apply them to, who went home from the accepted results. */
async function notPlaying(user: SessionUser, seasonId: string, couchId: string | null, mark: number): Promise<EpisodeSeen[]> {
  const seen = seasonEpisodesSeen((await seasonFactsFor(user, seasonId, couchId)).facts);
  return seen.length ? seen : seasonResults(seasonId, mark);
}

/** Who went home each episode up to your mark, from the season's accepted results. */
async function seasonResults(seasonId: string, mark: number): Promise<EpisodeSeen[]> {
  const { rows } = await pool.query(
    `SELECT d.episode_number AS n, COALESCE(d.applied->>'castawayName', d.castaway_name) AS name, COALESCE(d.applied->>'method', d.method) AS method,
            c.photo_url AS photo
       FROM season_decisions d LEFT JOIN season_cast c ON c.season_id = d.season_id AND c.name = COALESCE(d.applied->>'castawayName', d.castaway_name)
      WHERE d.season_id = $1 AND d.status = 'accepted' AND d.kind = 'elimination' AND d.episode_number <= $2
      ORDER BY d.episode_number DESC, d.created_at`,
    [seasonId, Number.isFinite(mark) ? mark : 100000]
  );
  const by = new Map<number, EpisodeSeen>();
  for (const r of rows) {
    const ep: EpisodeSeen = by.get(r.n) ?? { number: r.n, stage: "final", out: [], happened: [], scorers: [], lines: [] };
    ep.out.push({ id: `${r.n}-${r.name}`, name: r.name, photo: publicMediaSrc(r.photo), method: r.method || null, place: null, knocked: true });
    by.set(r.n, ep);
  }
  return [...by.values()];
}

// ---------- the reveal ----------

export interface SeasonReveal {
  episode: number;
  /** Its title and when it aired, for its first card: only ever sent to someone who's seen it. */
  title?: string | null;
  airAt?: string | null;
  stage: "early" | "final";
  /** When its final results are in for players (final-results.js), for the early reveal's word on it. */
  finalAt: string | null;
  /** Revealed before: watching it again (or, early_seen, its final scores). */
  again: boolean;
  out: OutFace[];
  /** Who came back into the game in it; absent when nobody did. */
  back?: BackFace[];
  happened: Happened[];
  lineup: RevealPart["lineup"];
  games: RevealGame[];
  predictions: RevealGame[];
  /** Round 3: the one-episode games that ended on this episode, kept small (who won, your place), for one beat of the night's games
   *  (docs/design-round/round3-short-games-spec.md, "The reveal with many games in a night"). */
  nights?: ArchivedGame[];
  /** The table that moves on the last beat: Weekly Lineup once final, else Survival Pool's streaks, else Outlast. */
  table: RevealTable | null;
  /** A slide a game (episode-view.ts slidesOf): each game's own lineup, part and table, in the page's order. Absent on a reveal kept
   *  from before (the reveal then draws its old beats). */
  slides?: RevealSlide[];
  /** What everybody did in each of your games that night, for its card (reveal-facts.ts), in the same order: nothing of anybody's who hasn't watched it. A sport's games have none. Absent on a
   *  reveal kept from before. */
  cards?: RevealFacts[];
  /** What you called while you watched, and how many of them everybody else who's watched had right (night-calls.ts); absent with none of yours. */
  calls?: NightCalls | null;
  /** Each game of yours it's emptied a place in, to pick someone new for on the spot (replace.ts picksAfter): the slides after the games' own. */
  picks?: PickToMake[];
  /** Another episode whose results are in past this one. */
  next: number | null;
  /** The morning update: your Weekly Lineup as it stood when you revealed this episode early (show_follows.early_night),
   *  now that its final scores are in. `table`'s before is then that early table. */
  soFar: EarlyNight | null;
  /** What happened in it, in a few sentences (Fill in what happened: season_episodes.summary, 0143), when it's been written up:
   *  the reveal's "In this episode" beat, so a show with nobody going home still has something to reveal. */
  summary: string | null;
  /** What it tells of the show itself (reveal-night.ts); absent where that couldn't be read. */
  night?: RevealNight | null;
}

/** One episode's write-up (season_episodes.summary), for the reveal: only ever read for someone who's seen it. */
async function recapOf(seasonId: string, n: number): Promise<string | null> {
  const { rows } = await pool.query(
    `SELECT se.summary, s.kind FROM season_episodes se JOIN show_seasons ss ON ss.id = se.season_id JOIN shows s ON s.id = ss.show_id
      WHERE se.season_id = $1 AND se.number = $2`,
    [seasonId, n]
  );
  const s = rows[0]?.summary as string | null | undefined;
  return s ? asShown(plainRecap(s), rows[0]?.kind as string | null) : null;
}

/** Your first Weekly Lineup's night at an early reveal (show_follows.early_night, migration 0118), kept until its final
 *  scores are seen so the morning update can say what changed: so far +14, final +22. */
export interface EarlyNight {
  leagueId: string;
  total: number;
  starters: { name: string; points: number }[];
  table: { playerId: string; place: number; rank: string; total: number }[];
}

function earlyNight(parts: RevealPart[]): EarlyNight | null {
  const p = parts.find((x) => x.lineup);
  if (!p?.lineup) return null;
  return {
    leagueId: p.leagueId,
    total: p.lineup.total,
    starters: p.lineup.starters.map((s) => ({ name: s.name, points: s.points })),
    table: p.table.rows.map((r) => ({ playerId: r.playerId, place: r.after.place, rank: r.after.rank, total: r.after.total })),
  };
}

/** The game whose table moves: a lineup's (scored by moments) once its scores are final; else the pool's (who survives); else
 *  Outlast's (the boot order); else whatever. Step R1: by how each game scores, never a type compared by name. */
/**
 * An episode whose results never came while later ones are in (a finished season one answer is missing from): refused, nothing moved.
 * A reveal of it moved every game's mark and then said there was nothing to reveal, so a pick for it never settled and whoever left in
 * it still read as in (2026-12-15). Not a sport's game, whose results are its own final's: a game called off has none, ever.
 */
function refuseHole(here: GameHere[], n: number): void {
  const states = here.map((h) => h.state).filter((s) => !StateLogic.StatsLogic.readsGames(s));
  if (!states.length || n >= latestIn(states)) return;
  const inFor = (s: (typeof states)[number]) => {
    const ep = s.episodes.find((e) => e.number === n);
    return !!ep && StateLogic.episodeHasResults(ep);
  };
  if (!states.some(inFor)) throw new HttpError(409, `Episode ${n}'s results aren't in yet`);
}

/** A game whose own state lacks episode `n`'s results (one reading a sport's stats has them as its games finish): revealing it there
 *  would move past them. The own-pace Reveal's check, each game alone (refuseHole passes when any one of the games has them). */
function lacksEpisode(h: GameHere, n: number): boolean {
  if (StateLogic.StatsLogic.readsGames(h.state)) return false;
  const ep = h.state.episodes.find((e) => e.number === n);
  return !ep || !StateLogic.episodeHasResults(ep);
}

/**
 * Reveals episode `n` in every game you play on this season, then returns its beats from `couchId`'s games. An
 * episode you've already revealed comes back as it is now (again: true): its final scores, after an early reveal.
 * `replay` (Replay the reveal) only plays one you've revealed: nothing is written (no league's mark, no early night), and
 * one you haven't is refused.
 */
export async function revealSeason(user: SessionUser, seasonId: string, couchId: string | null, n: number, { replay = false }: { replay?: boolean } = {}): Promise<SeasonReveal> {
  // Where you are is yours, not a couch's (show_follows): the reveal moves every league of yours on the season, on
  // any couch. The beats are this couch's games.
  const before = await gamesHere(user, seasonId, null);
  // A show you only watch: what happened and who went home, no games (Up next's I watched it moved where you are first).
  if (!before.here.length) return watchedReveal(user, seasonId, couchId, n);
  // (A game of theirs on none of their couches is theirs here too, as every list of the season's has it: show-space.ts games `withSolo`.)
  if (!before.here.some((h) => !couchId || h.game.couchId === couchId || h.game.guest || h.game.solo)) throw new HttpError(404, "You don't play a game on this show");
  const latest = latestIn(before.here.map((h) => h.state));
  if (!Number.isInteger(n) || n < 1 || n > latest) throw new HttpError(400, "Nothing to reveal for that episode yet");
  const again = before.seen !== EVERYTHING && n <= before.seen;
  if (replay && !again && before.seen !== EVERYTHING) throw new HttpError(400, "Only an episode you've revealed plays again");
  if (!again) refuseHole(before.here, n);
  // Each league once (reveal.ts moves its linked leagues too, and a second call for one of those is a no-op).
  const tell = new Map<string, number>();
  try {
    for (const h of replay ? [] : before.here) {
      if (h.mark !== null && n > h.mark) {
        try {
          await markRevealed(user, h.game.leagueId, h.playerId, n, false, [], tell);
        } catch (e) {
          // A late joiner's league that isn't in step: left at its own week (it reveals one at a time).
          if (!(e instanceof HttpError)) throw e;
        }
      }
    }
  } finally {
    // The games that moved are told even when a later one broke: asked again, they're there already and say nothing.
    tellReveal(user.id, tell, n);
  }

  // What the show itself says of the night, read beside the games (at the new mark, as they are).
  const told = nightTold(revealNight(user, seasonId, couchId, n));
  // The beats, from each game as it stands now (at the new mark): only games that have reached episode n.
  const { here } = await gamesHere(user, seasonId, couchId);
  // One marks memo across the night's games (each account's mark read once, as the archive's read does: the branch review).
  const memo: MarkMemo = new Map();
  const tales = (await Promise.all(here.filter((h) => h.mark === null || h.mark >= n).map((h: GameHere) => toldOf(user, seasonId, couchId, h, n, memo)))).filter((p) => !!p);
  const parts = tales.map((t) => t.part), cards = cardsOf(tales, n), calling = called(user, seasonId, couchId, n, tales);
  if (!parts.length) throw new HttpError(400, "Nothing to reveal for that episode yet");
  const beats = revealAcross(parts);
  const stage = beats.stage;
  // Round 3: the night's games, the one-episode games that ended on n, as the archive keeps them.
  const once = here.filter((h) => (h.mark === null || h.mark >= n) && StateLogic.startEpisode(h.state) === n && StateLogic.lastEpisode(h.state) === n);
  const nights: ArchivedGame[] = [];
  for (const h of once) {
    try {
      const view = await viewWithCalls(user, seasonId, h, memo);
      if (view.over) nights.push(archivedOf(view, n));
    } catch (e) {
      console.error(`[reveal] night ${h.game.leagueId}:`, e);
    }
  }
  const states = here.map((h) => h.state);
  // Seen early: the morning update waits for its final scores. Seen final: the one waiting is done if its own
  // final scores are in too (it's this episode, or an earlier one that has since been finished).
  // The early night goes with it: your Weekly Lineup as it stood, for the morning update's "so far → final".
  const { rows: was } = await pool.query("SELECT early_seen, early_night FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]);
  const waitingOn = (was[0]?.early_seen as number | null | undefined) ?? null;
  const kept = (was[0]?.early_night as EarlyNight | null | undefined) ?? null;
  const early = stage === "early" ? n : waitingOn !== null && stageAcross(states, waitingOn) !== "final" ? waitingOn : null;
  if (!replay && (early !== waitingOn || stage === "early")) {
    const night = stage === "early" ? earlyNight(parts) : early === waitingOn ? kept : null;
    await pool.query(
      `INSERT INTO show_follows (user_id, season_id, early_seen, early_night) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, season_id) DO UPDATE SET early_seen = EXCLUDED.early_seen, early_night = EXCLUDED.early_night, updated_at = now()`,
      [user.id, seasonId, early, night ? JSON.stringify(night) : null]
    );
  }
  // The final scores of the episode you revealed early: the table moves from where it stood that night.
  const soFar = again && stage === "final" && waitingOn === n ? kept : null;
  let table = beats.table;
  if (soFar && table?.leagueId === soFar.leagueId) {
    const then = new Map(soFar.table.map((r) => [r.playerId, r]));
    table = { ...table, rows: table.rows.map((r) => ({ ...r, before: then.get(r.playerId) ?? r.before })) };
  }
  // Round e3x: a sport's episode revealed here is its games' scores shown too (the spoiler shield: sports/held.ts), so the league's
  // Games tab and results stop holding a score you've just seen ("Hidden · Show" after the game's reveal).
  if (!replay) {
    const { rows: evs } = await pool.query("SELECT league, event_id FROM season_events WHERE season_id = $1 AND episode = $2", [seasonId, n]);
    for (const e of evs) await remember(user.id, e.league as string, String(e.event_id)).catch(() => {});
  }
  const nextUp = latestIn(states) > n ? n + 1 : null;
  const [schedules, summary, night, calls] = await Promise.all([seasonSchedules([seasonId]), recapOf(seasonId, n), told, calling]);
  const schedule = schedules.get(seasonId);
  const finalAt = finalAtOf(schedule)(n);
  const aired = schedule?.episodes.find((e) => e.number === n);
  return {
    episode: n,
    title: aired?.title ?? null,
    airAt: aired?.airAt ?? null,
    stage,
    finalAt,
    again,
    out: beats.out,
    ...(beats.back ? { back: beats.back } : {}),
    happened: beats.happened,
    lineup: beats.lineup,
    games: beats.games,
    predictions: beats.predictions,
    slides: beats.slides,
    cards,
    ...(calls ? { calls } : {}),
    ...(replay ? {} : { picks: picksAfter(here, n) }),
    nights,
    table,
    next: nextUp && stageAcross(states, nextUp) ? nextUp : null,
    soFar,
    summary,
    night,
  };
}

/** A reveal plays without what it tells of the show itself, where that can't be read. */
const nightTold = (night: Promise<RevealNight>) =>
  night.catch((e) => {
    console.error("[reveal] the show's own night:", e);
    return null;
  });

/**
 * The reveal of a show you only watch (docs/PLAN-up-next.md; the user, 2026-11-02: "Shouldn't I have gotten that full screen
 * reveal?", and "some shows might not have an elimination but we should still expect that summary reveal including everyone's
 * gifs"): the episode's write-up, what happened and who went home where the season's accepted results say (as the Episodes tab
 * reads them: season-stats.ts seasonFactsFor, only through your mark), and no games; the couch's GIFs are the reveal's own slide.
 * Always something to play, results or not. It writes nothing: Up next's I watched it moved where you are first. 403 past your mark.
 */
async function watchedReveal(user: SessionUser, seasonId: string, couchId: string | null, n: number): Promise<SeasonReveal> {
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "Nothing to reveal for that episode yet");
  const seen = await seenThrough(user.id, seasonId);
  if (!(n <= seen)) throw new HttpError(403, `You haven't seen Episode ${n} yet`);
  const [facts, schedules, summary] = await Promise.all([seasonFactsFor(user, seasonId, couchId), seasonSchedules([seasonId]), recapOf(seasonId, n)]);
  const ep = seasonEpisodesSeen(facts.facts).find((e) => e.number === n);
  const finalAt = finalAtOf(schedules.get(seasonId))(n);
  const aired = schedules.get(seasonId)?.episodes.find((e) => e.number === n);
  return {
    episode: n,
    title: aired?.title ?? null,
    airAt: aired?.airAt ?? null,
    stage: ep?.stage ?? "final",
    finalAt,
    again: false,
    out: ep?.out ?? [],
    ...(ep?.back ? { back: ep.back } : {}),
    happened: ep?.happened ?? [],
    lineup: null,
    games: [],
    predictions: [],
    nights: [],
    table: null,
    next: null,
    soFar: null,
    summary,
    night: await nightTold(revealNight(user, seasonId, couchId, n, facts)),
  };
}

export interface CatchUpReveal {
  episode: number;
  leagueId: string;
  out: OutFace[];
  game: RevealGame | null;
  lineup: RevealPart["lineup"];
  /** The next episode to catch up on, or null: caught up, playing live from here. */
  next: number | null;
}

/**
 * Where a catch-up write has a seat: its mark as the write reads it (lateMark; a seat with no start chosen has only a mark of its own, if
 * any) and as its view does (h.mark: markFor, which the games read offers the next episode from). The write checks against both, so
 * a game there already needs nothing, and nothing it must do first holds up the rest (the third review, finding 3: a draft not done in a
 * game already at the episode refused the whole reveal); and a game the write has there but its view doesn't is never a success that
 * changes nothing (finding 4: the control offered the episode again, and again).
 */
async function catchUpMarks(user: SessionUser, h: GameHere, late: { startEpisode: number | null }, marked: number | null | undefined) {
  const mark = Number.isInteger(late.startEpisode) ? await lateMark(user.id, h.game.leagueId, h.state, late.startEpisode as number, marked) : Number.isInteger(marked) ? (marked as number) : null;
  return { mark, view: h.mark ?? Infinity };
}

/** A game has the episode, where you are on the show doesn't (moved back below it: a game started from an earlier episode, start-game.ts's
 *  LEAST): it moves on to it, as a reveal of it does (follows.ts followLeagueProgress), forward only. */
async function showCatchesUp(user: SessionUser, seasonId: string, n: number): Promise<void> {
  await pool.query(
    `UPDATE show_follows f SET seen_through = $3, updated_at = now(),
            finished_at = COALESCE(f.finished_at, CASE WHEN ss.episode_count > 0 AND $3 >= ss.episode_count THEN now() END)
       FROM show_seasons ss WHERE ss.id = f.season_id AND f.user_id = $1 AND f.season_id = $2 AND f.seen_through < $3`,
    [user.id, seasonId, n]
  );
}

/** Why a game's view stays behind an episode the write has it past: its seat is shared, and its mark is the lowest on it. */
const TEAM_BEHIND = "Waiting for the other person on your team";

/**
 * Whether someone you share this game's seat with is behind episode `n` (shared-seats.ts: a seat's mark is the lowest on it), read from
 * the seat's memberships themselves: the one reason a view short of an episode the write has you past is said as a refusal. A view held
 * short by where you are on the show (guard.ts seenThrough: never past your own-pace games there, so another game of yours further
 * behind holds it) is no refusal: the write is done and its beats are yours (the branch review, 2026-12-18: a late joiner with an
 * own-pace game behind was told about a team they don't have, after the write).
 */
async function teamBehind(user: SessionUser, h: GameHere, n: number): Promise<boolean> {
  const { rows } = await pool.query("SELECT user_id, results_seen_through FROM league_memberships WHERE league_id = $1 AND player_id = $2", [h.game.leagueId, h.playerId]);
  const start = StateLogic.GhostLogic.lateJoinOf(h.state, h.playerId)?.startEpisode;
  const unset = Number.isInteger(start) ? (start as number) - 1 : 0;
  return rows.some((r) => r.user_id !== user.id && (Number.isInteger(r.results_seen_through) ? (r.results_seen_through as number) : unset) < n);
}

/**
 * Catching up (step 9, the mock's catchupStep): reveal the next episode of your own season in one game you joined late,
 * once you've made your move for it, and its beats in that game. One episode at a time (reveal.ts holds that line).
 *
 * `episode` is the one the person asked for. Linked games move together (late-join.ts revealAcrossGroup), so revealing an episode in
 * several of them, one call each, finds the later ones already there: those only answer their beats. Without it each call was "the
 * next one", and ten linked games carried someone from Episode 2 to Episode 8 on one tap (2026-12-16).
 */
export async function catchUpReveal(user: SessionUser, seasonId: string, couchId: string | null, leagueId: unknown, episode: number | null = null): Promise<CatchUpReveal> {
  const { here } = await gamesHere(user, seasonId, couchId);
  const h = here.find((x) => x.game.leagueId === leagueId);
  if (!h) throw new HttpError(404, "You don't play that game here");
  const late = StateLogic.GhostLogic.lateJoinOf(h.state, h.playerId);
  if (!late) throw new HttpError(409, "You're caught up");
  const { rows } = await pool.query("SELECT results_seen_through FROM league_memberships WHERE league_id = $1 AND user_id = $2", [h.game.leagueId, user.id]);
  // Where it is first: there already, nothing is asked of it (catchUpMarks). Then what the seat must do first, before where it would
  // go: a seat with no start chosen has no mark (the second review, 2026-12-18).
  const { mark, view } = await catchUpMarks(user, h, late, rows[0]?.results_seen_through);
  const already = episode !== null && mark !== null && episode <= mark;
  if (!already) {
    const why = paceRefusal(h.state, h.playerId);
    if (why || mark === null) throw new HttpError(400, `${why ?? "Choose where to start"} first`);
  }
  if (!already && !late.catchingUp) throw new HttpError(409, "You're caught up");
  const n = episode ?? (mark as number) + 1;
  if (!already) {
    if (n > (mark as number) + 1) throw new HttpError(409, `You're on episode ${(mark as number) + 1}: reveal that one first`);
    refuseHole([h], n);
    await markRevealed(user, h.game.leagueId, h.playerId, n);
  } else if (view < n) await showCatchesUp(user, seasonId, n);
  await weekShown(user.id, seasonId, n);
  const after = (await gamesHere(user, seasonId, couchId)).here.find((x) => x.game.leagueId === h.game.leagueId);
  if (!after) throw new HttpError(404, "You don't play that game here");
  // Its view still short of it, someone on your seat behind: said, never a success the control then offers again. Short of it for
  // where you are on the show (teamBehind) is no refusal.
  if (after.mark !== null && after.mark < n && (await teamBehind(user, after, n))) throw new HttpError(409, TEAM_BEHIND);
  const part = (await toldOf(user, seasonId, couchId, after, n))?.part;
  const still = StateLogic.GhostLogic.isCatchingUp(after.state, after.playerId);
  return { episode: n, leagueId: h.game.leagueId, out: part?.out ?? [], game: part?.game ?? null, lineup: part?.lineup ?? null, next: still ? n + 1 : null };
}

export interface CatchUpMany {
  /** Each game that reached the episode, with its beats, in the order asked. */
  reveals: CatchUpReveal[];
  /** Each game that didn't, and why (Tonight's Tonight critique, 2026-12-18: "a clear account of what happens when one fails"). */
  /** `retry`: asking again may work (a write that broke); otherwise `error` says what to do first. */
  failed: { leagueId: string; error: string; retry: boolean }[];
  /** The night across those games, as the show's own reveal and Replay tell it (revealAcross): what happened, the write-up, and each game's
   *  slide with its opponent, its why and its table. Null when none moved. */
  night: PaceNight | null;
}
export type PaceNight = Pick<SeasonReveal, "title" | "airAt" | "stage" | "out" | "happened" | "lineup" | "games" | "predictions" | "table" | "slides" | "cards" | "calls" | "picks" | "summary">;

async function paceNight(user: SessionUser, seasonId: string, couchId: string | null, n: number, told: ToldGame[], picks: PickToMake[]): Promise<PaceNight> {
  const [schedules, summary, calls] = await Promise.all([seasonSchedules([seasonId]), recapOf(seasonId, n), called(user, seasonId, couchId, n, told)]);
  const aired = schedules.get(seasonId)?.episodes.find((e) => e.number === n);
  return { title: aired?.title ?? null, airAt: aired?.airAt ?? null, ...revealAcross(told.map((t) => t.part)), cards: cardsOf(told, n), ...(calls ? { calls } : {}), picks, summary };
}

/**
 * The own-pace Reveal's one write (the Tonight critique, 2026-12-18: ten games were ten calls in a row, each reading every game twice):
 * episode `n` in every game asked for, at once. Every game is checked first, each alone: one there already needs nothing and is asked
 * nothing (where you are on the show moves on to it if its view is behind: catchUpMarks); one that refuses (not yours, caught up, out of
 * turn, its results not in, a team to pick or a draft together first) moves none of them. Each is then written in turn (reveal.ts
 * markRevealed; linked games outside the write move with them, never one inside it: each is its own). A write that fails part way leaves the others
 * revealed: they come back in `reveals` and the rest in `failed`, so asking again for the same episode finishes them (one already there
 * only answers its beats). A game whose view still falls short of the episode after because a seat you share is behind (teamBehind) is
 * in `failed`, with why.
 */
export async function catchUpRevealMany(user: SessionUser, seasonId: string, couchId: string | null, leagueIds: string[], n: number): Promise<CatchUpMany> {
  const ids = [...new Set(leagueIds)];
  const { here, unread = [] } = await gamesHere(user, seasonId, couchId);
  const { rows } = await pool.query("SELECT league_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, user.id]);
  const marks = new Map(rows.map((r) => [r.league_id as string, r.results_seen_through as number | null]));
  const todo: GameHere[] = [];
  let behind = false;
  // Each game alone, before any is written: markRevealed's own refusals (where to start, a team to pick, a draft together) would
  // otherwise come only part way through the writes. Where the seat is comes first (catchUpMarks: one there already is asked nothing,
  // the third review), then what it must do first, then where it would go (a seat with no start has no mark: the second review,
  // 2026-12-18, it was refused "You're caught up"). Its mark is the one markRevealed reads (late-join.ts lateMark: a seat with no mark of
  // its own, behind its start on the show, read as there already and was skipped with nothing written).
  const where = (h: GameHere) => (ids.length > 1 ? ` in ${h.game.name}` : "");
  // A game whose read failed (gamesHere's unread: its state couldn't be read) can't be revealed now, and asking again may work: said
  // as that, the others revealed (the final review, finding 4: it refused the whole write, "You don't play that game here").
  const failed: CatchUpMany["failed"] = [];
  const cant = (leagueId: string) => failed.push({ leagueId, error: "Couldn't reveal it", retry: true });
  for (const id of ids) {
    const h = here.find((x) => x.game.leagueId === id);
    if (!h && unread.includes(id)) {
      cant(id);
      continue;
    }
    if (!h) throw new HttpError(404, "You don't play that game here");
    const late = StateLogic.GhostLogic.lateJoinOf(h.state, h.playerId);
    if (!late) throw new HttpError(409, "You're caught up");
    const { mark, view } = await catchUpMarks(user, h, late, marks.get(id));
    if (mark !== null && n <= mark) {
      if (view < n) behind = true;
      continue;
    }
    const why = paceRefusal(h.state, h.playerId);
    if (why || mark === null) throw new HttpError(400, `${why ?? "Choose where to start"}${where(h)} first`);
    if (!late.catchingUp) throw new HttpError(409, "You're caught up");
    if (n > mark + 1) throw new HttpError(409, `You're on episode ${mark + 1} in ${h.game.name}: reveal that one first`);
    todo.push(h);
  }
  // Then each game's results: one with the episode's missing would move past them (a pick that never settles, someone who left still
  // reading as in: refuseHole, 2026-12-15).
  for (const h of todo) if (lacksEpisode(h, n)) throw new HttpError(409, `Episode ${n}'s results aren't in yet${where(h)}`);
  if (behind) await showCatchesUp(user, seasonId, n);
  // Each game asked for is written by its own markRevealed, so none carries into another (revealAcrossGroup's skip, with the games that
  // couldn't be read): a carry into one whose write breaks failed the game carrying it, its own write done, and named the broken one
  // revealed (the review of the three asks, finding 2). The others linked to them still move with them.
  const asked = todo.map((h) => h.game.leagueId);
  const tell = new Map<string, number>();
  for (const h of todo) {
    try {
      await markRevealed(user, h.game.leagueId, h.playerId, n, false, [...unread, ...asked.filter((id) => id !== h.game.leagueId)], tell);
    } catch (e) {
      // A refusal here (the game changed since the check) says why, and asking again won't help; anything else may.
      if (!(e instanceof HttpError)) console.error(`[catchup] ${h.game.leagueId}:`, e);
      failed.push({ leagueId: h.game.leagueId, error: e instanceof HttpError ? e.message : "Couldn't reveal it", retry: !(e instanceof HttpError) });
    }
  }
  if (ids.some((id) => !failed.some((f) => f.leagueId === id))) await weekShown(user.id, seasonId, n);
  tellReveal(user.id, tell, n);
  const after = await gamesHere(user, seasonId, couchId);
  const reveals: CatchUpReveal[] = [];
  const parts = new Map<string, ToldGame>();
  const memo: MarkMemo = new Map();
  for (const id of ids) {
    if (failed.some((f) => f.leagueId === id)) continue;
    const a = after.here.find((x) => x.game.leagueId === id);
    if (!a) {
      if (after.unread?.includes(id)) cant(id);
      else failed.push({ leagueId: id, error: "You don't play that game here", retry: false });
      continue;
    }
    // Its view still short of it, someone on your seat behind: said, never a success the control then offers again (finding 4). Short
    // of it for where you are on the show (teamBehind) is no refusal.
    if (a.mark !== null && a.mark < n && (await teamBehind(user, a, n))) {
      failed.push({ leagueId: id, error: TEAM_BEHIND, retry: false });
      continue;
    }
    const told = await toldOf(user, seasonId, couchId, a, n, memo);
    const part = told?.part;
    if (told) parts.set(id, told);
    const still = StateLogic.GhostLogic.isCatchingUp(a.state, a.playerId);
    reveals.push({ episode: n, leagueId: id, out: part?.out ?? [], game: part?.game ?? null, lineup: part?.lineup ?? null, next: still ? n + 1 : null });
  }
  // In the page's order, as the show's reveal has them.
  const inOrder = after.here.flatMap((h) => parts.get(h.game.leagueId) ?? []);
  return { reveals, failed, night: inOrder.length ? await paceNight(user, seasonId, couchId, n, inOrder, picksAfter(after.here.filter((h) => parts.has(h.game.leagueId)), n)) : null };
}
