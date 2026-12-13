import StateLogic from "@/lib/game/state-logic.js";
import * as Seq from "@/lib/game/sequence/index.js";
import type { AnswerLines, AnswerWalk } from "@/lib/game/state-logic.js";
import { answerStanding, asItStands, draftLines, keepsAnswers, storedAnswers } from "./answer-points";
import { foldFor, isFolded, revealedThrough } from "@/lib/game/chat-fold";
import { accoladesOf, fieldOf, rankingsOf, trophiesOf, yourNumbers, type Accolade, type GameStanding, type Person, type Rankings, type StandingRow, type TrophyShelf, type YourNumbers } from "@/lib/game/couch-standings";
import { tableOf } from "@/lib/game/game-view";
import { showWords } from "@/lib/game/show-words";
import { spanName } from "@/lib/game/spans";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "./auth-helpers";
import { bingoLines } from "./bingo";
import { pointsPerLine } from "@/lib/game/bingo";
import { callRights, endedThrough } from "./calls";
import { AUTHOR_SEEN, REVEAL_SHARED, withReactions } from "./chat";
import { couchPointCounts } from "./couch-points";
import { movesCounted, stateMoves } from "@/lib/game/couch-moves";
import { couchMembers, requireCouch } from "./couches";
import { stopwatch } from "./timing";
import { pool } from "./db";
import { EVERYTHING, seenThrough, sharesSql, switchOn } from "./guard";
import { hiddenFromGroup } from "./late-join";
import { gameName } from "./league-season";
import { leagueStates } from "./league-states";
import { latestAired, seasonSchedules } from "./schedule";
import { runItBack } from "./start-game";
import { followsOf, games, seasonHeaders, type Game } from "./show-space";
import { plansLately, type PlanHow } from "./watch-plans";
import type { SportsProvider } from "./sports/types";
import { watchingNow, type WatchingNow } from "./watching-now";

// The hub's couch, for More on the couch, your profile's numbers and the feed (docs/PLAN-new-design.md step 8; GET
// /api/couches/[id]/hub): every game the couch plays, read as you may see it, turned into head to head, the trophy
// shelf, Commercial break's "You're playing", By the numbers' couch accolades and your numbers (couch-standings.ts); power
// rankings are Couch points since 2026-10-31, what everyone has done on the couch (couch-points.ts);
// and On the couch, what the couch has been up to and said lately. (Step 12 part 1's taste twin, agreeing with the couch and the
// rating accolades went with Rate it's stars on 2026-11-01: docs/PLAN-gif-reactions.md.)
//
// Spoiler-safe through guard.ts: each game's table is your copy of it at your mark on its season (GhostLogic.viewFor), so
// a place, a title or a streak is never past where you are, and a season only ends for you once you've seen it end. The
// feed's messages fold as the couch chat does (chat-fold.ts): someone else's words since an episode you haven't seen
// aired never leave the server. Only what people share: follows watched privately aren't counted or shown.
//
// Read when the hub opens, never polled (docs/HOSTING.md): each league's state through league-states.ts (a hash each
// when nothing has moved), a few small queries, and the newest 40 messages of the couch's chats.

export interface PlayingGame {
  leagueId: string;
  seasonId: string;
  name: string;
  gameName: string;
  gameType: string;
  label: string;
  /** A sport's one game's when ("Week 12"; BACKLOG 305), else null. */
  when: string | null;
  artUrl: string | null;
  /** Your place as far as you've seen ("T2"), and of how many; null before anything has scored. */
  rank: string | null;
  of: number;
  through: number;
  /** Its season has ended, as far as you've seen: the place is where you finished. */
  ended: boolean;
  /** A game at your own pace (docs/PLAN-own-pace-games.md): its season stays watched at your own pace. */
  ownPace: boolean;
  /** Step A11 part 3: a co-op game's result and lives (everyone shares its place, `rank`); null for any other game. */
  coop?: GameStanding["coop"];
}

export interface FeedItem {
  id: string;
  /** started: someone started a game on the couch (step 10 part 2b; `text` is the game, "Weekly Lineup"). planned: someone
   *  planned a watch along (step 11 part 3; `episode`, `how`, `startsAt`, `going`). bingo: someone called BINGO on an episode
   *  (docs/PLAN-bingo-bank.md step 3; `episode`), opening their card. Never a sport's (the shield: feedFor). */
  kind: "said" | "revealed" | "joined" | "watching" | "started" | "planned" | "bingo";
  userId: string | null;
  name: string;
  at: string;
  /** What they said; the episode they revealed. */
  text?: string;
  /** A GIF they sent (0156): drawn instead of the text. */
  gif?: { id: string; url: string; w: number; h: number; title: string };
  episode?: number;
  /** The show it's about, and where it opens. */
  seasonId?: string;
  label?: string;
  reactions?: { emoji: string; n: number; mine: boolean }[];
  /** A planned night: the live airing or a shared start, when it starts, and how many are in so far. */
  how?: PlanHow;
  startsAt?: string;
  going?: number;
}

export interface CouchHub {
  couchId: string;
  rankings: Rankings | null;
  trophies: TrophyShelf | null;
  /** Every game of yours on the couch (Commercial break's "You're playing" is the ones still going; each poster's best). */
  games: PlayingGame[];
  accolades: Accolade[];
  you: YourNumbers;
  feed: FeedItem[];
  /** Who on the couch is watching something right now, a show or a game, live or at their own pace (watching-now.ts): the top of On
   *  the couch, and the one piece of sports activity it carries (docs/design-round/couch-quiet-journey.md). */
  watching: WatchingNow[];
  /** Run it back (step 10 part 2b): a finished game of yours, and the show's next season to play it again on. */
  again: { leagueId: string; seasonId: string; label: string }[];
}

/** What a game's table says, for one viewer at their mark: who placed where, the streaks, predictions called. `calls`: Weekly
 *  Calls' or Weekly Bingo's (step 12), each player's right calls or lines, the episode they're through and whether the season's
 *  over (neither is in the state). `usersOf`: every account on a seat; a team two people share (step A10 part 4b) is a row for
 *  each of them, each credited with its place, and one team in the field (couch-standings.ts fieldOf: the rows' `seat`). `lines`:
 *  a draft's own questions' (step C2 part 4c: answer-points.ts draftLines, on the same copy), which its table adds. */
function standingOf(
  state: LeagueState,
  playerId: string | null,
  mark: number | null,
  userOf: (p: string) => string | null,
  calls?: { right: (p: string) => number; through: number; ended: boolean; walk?: AnswerWalk | null },
  usersOf: (p: string) => string[] = () => [],
  lines: AnswerLines | null = null
): { rows: StandingRow[]; through: number; ended: boolean; coop: GameStanding["coop"]; matchups: boolean; teams: boolean; pool: boolean } {
  // Step A11 part 2b: a game of questions' walk on your copy (answer-points.ts answerStanding): who's out, ranked as it ranks.
  const seenView = StateLogic.GhostLogic.viewFor(state, playerId, mark);
  const view = calls?.walk ? StateLogic.AnswerLogic.withWalk(seenView, calls.walk) : lines ? StateLogic.AnswerLogic.withLines(seenView, lines) : seenView;
  const pool = StateLogic.piecesOf(view).hasWeeklyPicks;
  const called = new Map<string, number>();
  // Side bets called right, where they count (beside a draft: a pool's or Weekly Calls' never scored).
  if (StateLogic.betsOn(view)) for (const ep of view.episodes) for (const b of ep.bets || []) for (const p of b.predictions || []) if (p.correct === true) called.set(p.playerId, (called.get(p.playerId) ?? 0) + 1);
  // Step A11 part 5: teams of players: each member's place is their team's (every one of them shares it), and a team is one in the
  // field (couch-standings.ts fieldOf: the rows' `side`); someone on no team after every team, in the table's order.
  const table = tableOf(view, playerId ?? "", userOf, calls?.right);
  const teamsGame = StateLogic.TeamLogic.on(view);
  const teamPlaces = teamsGame ? Math.max(0, ...table.map((r) => r.side?.place ?? 0)) : 0;
  let lone = 0;
  const rows = table.map((r) => ({ r, place: r.side ? r.side.place : teamsGame ? teamPlaces + ++lone : r.place })).map(({ r, place }) => ({
    userId: r.userId,
    name: r.name,
    place,
    rank: r.side ? r.side.rank : teamsGame ? String(place) : r.rank,
    total: r.total,
    ...(pool ? { best: r.total, streak: r.week ?? 0 } : {}),
    called: called.get(r.playerId) ?? 0,
    seat: r.playerId,
    ...(r.side ? { side: r.side.id } : {}),
  })).flatMap((row) => {
    const on = usersOf(row.seat);
    return on.length > 1 ? on.map((u) => ({ ...row, userId: u })) : [row];
  });
  // A game over a span stands at its last episode (StateLogic.spanView), and is over once that's in (gameOver); step A11 part 4, or
  // where it ended early (a final played, a race won, one left: lastEpisode).
  const end = StateLogic.lastEpisode(view);
  const seen = StateLogic.SpoilerLogic.latestWithResults(view);
  // Step A11 part 3: a co-op game's result and lives, as far as you've seen (its walk on your copy).
  const coop = calls?.walk?.coop ? { result: calls.walk.coop.result, lives: calls.walk.coop.lives, of: calls.walk.coop.of } : null;
  // Step A11 part 4: a head-to-head game ranks by its playoffs and record (its table's order), so no margin in points.
  const matchups = StateLogic.MatchupLogic.on(view);
  // Step A11 part 5: teams of players rank by their teams (its points, or its record), so no margin in anyone's own points.
  const teams = StateLogic.TeamLogic.on(view);
  return { rows, through: calls ? calls.through : end === null ? seen : Math.min(seen, end), ended: calls ? calls.ended : StateLogic.gameOver(view), coop, matchups, teams, pool };
}

/** A game over a span (docs/PLAN-sports-data.md step 6), named in the show's own word ("Games 4–6"); null for a season game. */
function spanOf(state: LeagueState, episodeTerm: string | null | undefined): GameStanding["span"] {
  const to = StateLogic.endEpisode(state);
  const from = StateLogic.startEpisode(state);
  // A game still waiting for its phase (step A3) has no span to name yet.
  if (to === null || from === null) return null;
  const w = showWords({ episode: episodeTerm });
  return { from, to, name: spanName(from, to, { singular: w.episode.toLowerCase(), plural: w.episodes.toLowerCase() }) };
}

/** A Weekly Calls game's right calls, or a Weekly Bingo game's lines (at its points per line), through `through`, by player (on its
 *  couch); over once the season's last episode is within it. */
async function callsThrough(state: LeagueState, g: Game & { seasonId: string }, who: (p: string) => string | null, through: number, schedule: Parameters<typeof endedThrough>[0]) {
  const userIds = state.players.map((p) => who(p.id)).filter((id): id is string => !!id);
  // A game over a span counts its own episodes only.
  const end = StateLogic.endEpisode(state);
  const upTo = end === null ? through : Math.min(through, end);
  // Nothing counts while it waits for its phase (step A3).
  const from = StateLogic.startEpisode(state);
  const opts = { from: from ?? 0, through: upTo, couchId: g.couchId };
  const bingo = StateLogic.piecesOf(state).hasBingo;
  const rights = from === null ? new Map<string, number>() : bingo ? await bingoLines(g.seasonId, userIds, opts) : await callRights(g.seasonId, userIds, opts);
  // A bingo line's points (step A9), as its table counts them (the scoring sequence's count at a line's points).
  const each = bingo ? pointsPerLine(state) : 1;
  return { right: (p: string) => Seq.counted(rights.get(who(p) ?? "") ?? 0, each), through: upTo, ended: endedThrough(schedule, through, end) };
}

export async function couchHub(user: SessionUser, couchId: string, opts: { providers?: SportsProvider[] } = {}): Promise<CouchHub> {
  const sw = stopwatch("hub");
  await requireCouch(user, couchId);
  const [members, everything] = await Promise.all([couchMembers([couchId]), games(user.id, { couchIds: [couchId] })]);
  sw.mark("games");
  // A call (BACKLOG 308) is a moment of its game's watch along, not one of the couch's games.
  const all = everything.filter((g) => !g.liveCall);
  const people: Person[] = (members.get(couchId) ?? []).map((m) => ({ userId: m.userId, name: m.name }));
  const list = all.filter((g): g is Game & { seasonId: string } => !!g.seasonId);
  const seasonIds = [...new Set(list.map((g) => g.seasonId))];
  const ids = list.map((g) => g.leagueId);
  const [headers, states, seats, marks, schedules, points, made] = await Promise.all([
    seasonHeaders(seasonIds),
    leagueStates(ids),
    ids.length ? pool.query("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) ORDER BY seat_slot, created_at", [ids]) : { rows: [] },
    Promise.all(seasonIds.map(async (id) => [id, await seenThrough(user.id, id)] as const)).then((xs) => new Map(xs)),
    seasonSchedules(seasonIds),
    couchPointCounts(couchId, people.map((p) => p.userId)),
    ids.length ? pool.query("SELECT id, created_at FROM leagues WHERE id = ANY($1::uuid[])", [ids]) : { rows: [] },
  ]);
  sw.mark("states");
  // Each seat's accounts, its first first (a team two people share: step A10 part 4b); a seat's face is its first's.
  const usersOf = new Map<string, Map<string, string[]>>(ids.map((id) => [id, new Map()]));
  const mine = new Map<string, string>();
  for (const r of seats.rows) {
    if (r.player_id) {
      const on = usersOf.get(r.league_id);
      on?.set(r.player_id, [...(on.get(r.player_id) ?? []), r.user_id]);
    }
    if (r.user_id === user.id && r.player_id) mine.set(r.league_id, r.player_id);
  }
  const userOf = new Map<string, Map<string, string>>(ids.map((id) => [id, new Map([...(usersOf.get(id) ?? new Map<string, string[]>())].map(([p, us]) => [p, us[0]]))]));

  // Each game as you may see it: now, and one episode back (who moved). The games read side by side, in their order (the hub's speed
  // pass, 2026-12-13: one after another, each game's answers and calls were several database round trips in a row, a dozen games'
  // worth before the hub could answer).
  const standingOf1 = async (g: (typeof list)[number]): Promise<GameStanding | null> => {
    // Step A12 part 1: a stage counts inside its game in stages, whose table (the overall, its stages' tables read as they stand) is
    // the one the couch's standings read.
    if (g.stageOf) return null;
    const stored = states.get(g.leagueId);
    // Step A12 part 4b: a stage on another season at your mark there.
    const state = stored && StateLogic.StageLogic.on(stored) ? (await asItStands(g.leagueId, stored, undefined, { userId: user.id })).state : stored;
    const header = headers.get(g.seasonId);
    if (!state || !header) return null;
    const seen = marks.get(g.seasonId) ?? 0;
    const mark = seen === EVERYTHING ? null : seen;
    const who = (p: string) => userOf.get(g.leagueId)?.get(p) ?? null;
    const onSeat = (p: string) => usersOf.get(g.leagueId)?.get(p) ?? [];
    try {
      // Weekly Calls and Weekly Bingo are through the latest show that's aired and you've seen, scored from the couch's calls or cards.
      const pieces = StateLogic.piecesOf(state);
      const schedule = schedules.get(g.seasonId);
      const me = mine.get(g.leagueId) ?? null;
      // A game of questions (step A4) by its answers' points, graded at the mark, as its own table is; step C2 part 4c, a draft's
      // own questions as its lines.
      const rows = keepsAnswers(state) ? await storedAnswers(g.leagueId) : [];
      const answers = (m: number | null) => answerStanding({ leagueId: g.leagueId, state, playerId: me, mark: m, rows });
      const lined = (m: number | null) => draftLines({ leagueId: g.leagueId, state, playerId: me, mark: m, rows });
      const calls = pieces.hasQuestions ? await answers(mark) : pieces.hasCalls || pieces.hasBingo ? await callsThrough(state, g, who, Math.min(seen, latestAired(schedule)), schedule) : undefined;
      const now = standingOf(state, me, mark, who, calls, onSeat, await lined(mark));
      const back = calls && now.through >= 2 ? (pieces.hasQuestions ? await answers(now.through - 1) : await callsThrough(state, g, who, now.through - 1, schedule)) : undefined;
      const before = now.through >= 2 ? standingOf(state, mine.get(g.leagueId) ?? null, now.through - 1, who, back, onSeat, await lined(now.through - 1)).rows : null;
      return {
        leagueId: g.leagueId,
        name: g.name,
        gameName: g.gameName,
        gameType: g.gameType,
        seasonId: g.seasonId,
        showId: header.show.id,
        showName: header.show.name.replace(/^The /, ""),
        // A sport's game by what it's on ("Cowboys at Eagles": BACKLOG 305), never the team season it's filed under.
        label: g.on?.what ?? `${header.show.name.replace(/^The /, "")}${header.seasonNumber ? ` ${header.seasonNumber}` : ""}`,
        when: g.on ? g.on.when : null,
        span: spanOf(state, header.show.terms.episode),
        artUrl: header.show.artUrl,
        year: header.premiereDate ? Number(header.premiereDate.slice(0, 4)) : null,
        through: now.through,
        // The episode it starts counting with (null: waiting for its phase): no place before it (round 5's check).
        from: StateLogic.startEpisode(state),
        // An archived game (step 10 part 2b) is over where it stood: it keeps its place on the trophy shelf.
        ended: now.ended || g.archived,
        ownPace: StateLogic.GhostLogic.ownPace(state),
        rows: now.rows,
        before,
        coop: now.coop,
        ...(now.pool ? { pool: true } : {}),
        ...(now.matchups ? { matchups: true } : {}),
        ...(now.teams ? { teams: true } : {}),
      };
    } catch (e) {
      // One unreadable league costs its game, not the hub.
      console.error(`[couch-hub] league ${g.leagueId}:`, e);
      return null;
    }
  };
  const standings: GameStanding[] = (await Promise.all(list.map(standingOf1))).filter((x): x is GameStanding => !!x);
  sw.mark(`standings(${list.length})`);

  // Couch points' moves kept in the games' states (couch-moves.ts), each credited to everyone on its seat: pool picks and lineups at
  // their episode's airtime, draft picks when the log says (else the season's first airtime), never before the game was made (a
  // catch-up game plays an old season's episodes now).
  const member = new Set(people.map((p) => p.userId));
  const madeAt = new Map(made.rows.map((r) => [r.id as string, new Date(r.created_at).getTime()]));
  const moves = list
    .filter((g) => !g.stageOf)
    .flatMap((g) => {
      const state = states.get(g.leagueId);
      if (!state) return [];
      const air = new Map((schedules.get(g.seasonId)?.episodes ?? []).map((e) => [e.number, e.airAt ? Date.parse(e.airAt) : null]));
      const since = madeAt.get(g.leagueId) ?? points.yearStart;
      const first = [...air.values()].find((x) => x !== null) ?? since;
      return stateMoves(state, (n) => air.get(n) ?? null, first).flatMap((m) =>
        (usersOf.get(g.leagueId)?.get(m.playerId) ?? []).filter((u) => member.has(u)).map((userId) => ({ userId, at: Math.max(m.at, since) }))
      );
    });
  const rankings = rankingsOf(standings, people, user.id, [...points.counts, ...movesCounted(moves, points.yearStart)], points.weekInYear);
  const trophies = trophiesOf(standings, people, user.id);
  const yours = standings
    .filter((g) => mine.has(g.leagueId))
    .map((g) => {
      const me = g.rows.find((r) => r.userId === user.id);
      return {
        leagueId: g.leagueId,
        seasonId: g.seasonId,
        name: g.name,
        gameName: g.gameName,
        gameType: g.gameType,
        label: g.label,
        when: g.when ?? null,
        artUrl: g.artUrl,
        // A place only once the game has counted an episode you've seen: before its start everyone's level (no "Best 1st").
        rank: me && g.from != null && g.through >= g.from ? me.rank : null,
        // Teams, not rows: a team two people share is one (step A10 part 4b).
        of: fieldOf(g.rows),
        through: g.through,
        ended: g.ended,
        ownPace: g.ownPace,
        coop: g.coop ?? null,
      };
    });

  const finished = standings.filter((g) => g.ended && yours.some((y) => y.leagueId === g.leagueId));
  sw.mark("rank");
  const [accolades, feed, again, watching] = await Promise.all([
    sw.time("accolades", accoladesFor(user, couchId, people, list, standings)),
    sw.time("feed", feedFor(user, couchId, people, list, marks, schedules)),
    sw.time("again", runItBack(user, couchId, finished.map((g) => ({ leagueId: g.leagueId, seasonId: g.seasonId, gameType: g.gameType, span: g.span ?? null })))),
    sw.time(
      "watching",
      watchingNow(user, couchId, opts.providers).catch((e) => {
        console.error("[couch-hub] watching now:", e);
        return [] as WatchingNow[];
      })
    ),
  ]);
  sw.done();
  return {
    couchId,
    rankings,
    trophies,
    games: yours,
    accolades,
    you: yourNumbers(standings, rankings, trophies, user.id),
    feed,
    watching,
    again,
  };
}

/**
 * By the numbers' couch accolades: what people share (open follows, of those who share Where I am), how much they've said this
 * month, the games; and the watch along's (step 13 part 3): reactions said to the couch and episodes watched along on it this
 * month, only on shows each follows openly and only from those who share them (My watch along reactions, When I'm watching: step
 * 15 part 3's What your couch sees, as their reactions and who's on now are heard), counted, never which. First to finish (step 14
 * part 2): each streaming season's earliest on the couch to reach its last episode (show_follows.finished_at), among you and those
 * who follow it openly and share Where I am, only on seasons you've finished yourself (so it says nothing your finale's verdict
 * doesn't) and two or more of them watch.
 */
async function accoladesFor(user: SessionUser, couchId: string, people: Person[], list: Game[], standings: GameStanding[]): Promise<Accolade[]> {
  const follows = (await followsOf(user.id, people.map((p) => p.userId))).filter((f) => f.following && !f.private);
  const [headers, { rows }, { rows: reacted }, { rows: along }, { rows: finishes }] = await Promise.all([
    seasonHeaders(follows.map((f) => f.seasonId)),
    pool.query(
      `SELECT user_id, count(*)::int AS n FROM chat_messages
        WHERE type = 'message' AND created_at > now() - interval '30 days'
          AND (league_id = ANY($1::uuid[]) OR (league_id IS NULL AND couch_id = $2))
        GROUP BY user_id`,
      [list.map((g) => g.leagueId), couchId]
    ),
    pool.query(
      `SELECT r.user_id, count(*)::int AS n FROM watch_reactions r
        WHERE r.couch_id = $1 AND r.created_at > now() - interval '30 days' AND ${sharesSql("reactions", "r.user_id", "r.season_id")}
        GROUP BY r.user_id`,
      [couchId]
    ),
    // A watch along counts once its clock has run a minute (opening one and closing it isn't watching along).
    pool.query(
      `SELECT p.user_id, count(DISTINCT (s.season_id, s.episode))::int AS n
         FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id
        WHERE s.couch_id = $1 AND p.joined_at > now() - interval '30 days' AND ${sharesSql("now", "p.user_id", "s.season_id")}
          AND s.clock_ms + CASE WHEN s.running_since IS NULL OR s.running_since > now() THEN 0
                ELSE EXTRACT(EPOCH FROM (now() - s.running_since)) * 1000 END >= 60000
        GROUP BY p.user_id`,
      [couchId]
    ),
    pool.query(
      `WITH counted AS (
         SELECT f.season_id, f.user_id, f.finished_at FROM show_follows f
          WHERE f.user_id = ANY($1::text[]) AND (f.user_id = $2 OR (f.following AND NOT f.private AND ${switchOn("where", "f.user_id")})))
       SELECT DISTINCT ON (c.season_id) c.user_id, c.finished_at, ss.drop_at, s.name AS show_name
         FROM counted c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id
        WHERE ss.release = 'binge' AND c.finished_at IS NOT NULL AND ss.episode_count > 0
          AND EXISTS (SELECT 1 FROM show_follows me WHERE me.user_id = $2 AND me.season_id = c.season_id AND me.seen_through >= ss.episode_count)
          AND (SELECT count(*) FROM counted o WHERE o.season_id = c.season_id) >= 2
        ORDER BY c.season_id, c.finished_at`,
      [[...new Set([user.id, ...people.map((p) => p.userId)])], user.id]
    ),
  ]);
  return accoladesOf({
    firstFinishes: finishes.map((r) => ({
      userId: r.user_id as string,
      showName: (r.show_name as string).replace(/^The /, ""),
      at: new Date(r.finished_at).getTime(),
      dropAt: r.drop_at ? new Date(r.drop_at).getTime() : null,
    })),
    reactions: new Map(reacted.map((r) => [r.user_id as string, r.n as number])),
    watchAlongs: new Map(along.map((r) => [r.user_id as string, r.n as number])),
    people,
    follows: follows.flatMap((f) => {
      const h = headers.get(f.seasonId);
      return h ? [{ userId: f.userId, showId: h.show.id, showName: h.show.name.replace(/^The /, "") }] : [];
    }),
    messages: new Map(rows.map((r) => [r.user_id as string, r.n as number])),
    games: standings,
  });
}

const FEED_SIZE = 6;
/** SQL: every sport's season (a team's, a league's slate, a matchup's): the feed's shield. */
const SPORT_SEASONS = "SELECT ss_.id FROM show_seasons ss_ JOIN shows s_ ON s_.id = ss_.show_id WHERE s_.kind = 'sport'";

/**
 * On the couch: the newest of what's been said in the couch's chats (folded past where you are, as the chat folds:
 * someone's words since an episode you haven't seen aired are left out), who revealed what, who joined, who
 * started watching a show they don't play (openly), and who planned a watch along (step 11 part 3). Who revealed what and who
 * started watching what only from those who share Where I am (step 15 part 3).
 *
 * Shielded from sports (docs/design-round/couch-quiet-journey.md; the user, 2026-12-06: "I almost want the couch to be shielded from
 * the majority of sports activity"): nothing said in a sport's season or its games, no sports game started, no victory lap, no league
 * followed. A league's talk stays in its own Chat; the one sports line the couch gets is who's watching now (watching-now.ts).
 */
async function feedFor(
  user: SessionUser,
  couchId: string,
  people: Person[],
  list: (Game & { seasonId: string })[],
  marks: Map<string, number>,
  schedules: Awaited<ReturnType<typeof seasonSchedules>>
): Promise<FeedItem[]> {
  // A sport's seasons (a team's, a league's slate, a matchup's) and their games are left out from the start (the shield, above).
  const { rows: sporting } = await pool.query(
    "SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind = 'sport' AND ss.id = ANY($1::uuid[])",
    [[...new Set(list.map((g) => g.seasonId))]]
  );
  const sport = new Set(sporting.map((r) => r.id as string));
  const shows = list.filter((g) => !sport.has(g.seasonId));
  const seasonOf = new Map(shows.map((g) => [g.leagueId, g.seasonId]));
  const ids = shows.map((g) => g.leagueId);
  const { rows: said } = await pool.query(
    `SELECT id, league_id, season_id, user_id, author_name, type, text, gif, created_at, ${AUTHOR_SEEN} FROM chat_messages
      WHERE (league_id = ANY($1::uuid[]) OR (league_id IS NULL AND couch_id = $2 AND sports_league IS NULL AND (season_id IS NULL OR season_id NOT IN (${SPORT_SEASONS}))))
        AND type IN ('message', 'reveal') AND ${REVEAL_SHARED("$3")}
      ORDER BY created_at DESC LIMIT 40`,
    [ids, couchId, user.id]
  );
  // Seasons a chat mentions that the couch has no game on (a show it only watches) need their own marks and schedules.
  const extra = [...new Set(said.map((m) => m.season_id as string | null).filter((id): id is string => !!id && !marks.has(id)))];
  const [moreMarks, moreSchedules, headers, out] = await Promise.all([
    Promise.all(extra.map(async (id) => [id, await seenThrough(user.id, id)] as const)),
    seasonSchedules(extra),
    seasonHeaders([...new Set([...shows.map((g) => g.seasonId), ...extra])]),
    // Per season, as its chat decides (couch-chat.ts chatScope): out of the conversation of the couch's games there.
    Promise.all(
      [...new Set(shows.map((g) => g.seasonId))].map(async (id) => [id, (await hiddenFromGroup(shows.filter((g) => g.seasonId === id).map((g) => g.leagueId))).has(user.id)] as const)
    ).then((xs) => new Set(xs.filter(([, o]) => o).map(([id]) => id))),
  ]);
  const markOf = new Map([...marks, ...moreMarks]);
  const label = (seasonId: string) => {
    const h = headers.get(seasonId);
    return h ? `${h.show.name.replace(/^The /, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}` : "";
  };
  const folds = new Map<string, ReturnType<typeof foldFor>>();
  const foldOf = (seasonId: string) => {
    if (!folds.has(seasonId)) {
      const schedule = schedules.get(seasonId) ?? moreSchedules.get(seasonId);
      folds.set(seasonId, foldFor((schedule?.episodes ?? []).map((e) => ({ number: e.number, airAt: e.airAt })), markOf.get(seasonId) ?? 0, null));
    }
    return folds.get(seasonId)!;
  };
  const items: FeedItem[] = [];
  const shown = said.filter((m) => {
    const seasonId = m.league_id ? seasonOf.get(m.league_id) : m.season_id;
    // A late joiner catching up has no chat in the couch's games yet (Chat opens later), and folded words stay folded.
    if (!seasonId || (m.league_id && out.has(seasonId))) return false;
    return !isFolded(m, foldOf(seasonId), user.id);
  });
  const reacted = new Map((await withReactions(shown.filter((m) => m.type === "message"))).map((m) => [m.id, m.reactions]));
  for (const m of shown) {
    const seasonId = (m.league_id ? seasonOf.get(m.league_id) : m.season_id) as string;
    const base = { id: m.id, userId: m.user_id, name: m.author_name, at: new Date(m.created_at).toISOString(), seasonId, label: label(seasonId) };
    if (m.type === "reveal") {
      const n = revealedThrough(m.text ?? "");
      if (n !== null && m.user_id !== user.id) items.push({ ...base, kind: "revealed", episode: n });
    } else {
      const r = reacted.get(m.id) ?? {};
      items.push({
        ...base,
        kind: "said",
        text: m.text,
        ...(m.gif ? { gif: m.gif } : {}),
        reactions: Object.entries(r).map(([emoji, x]) => ({ emoji, n: x.count, mine: x.userIds.includes(user.id) })),
      });
    }
  }

  // Who joined the couch lately, who started a game, and who started watching something openly that they don't play: a show, or a
  // sport's league; never a season made for a game (a team's season, a matchup: sports_matchups), which is a game's scope, not
  // something anyone set out to watch (the user, 2026-11-29: "noise the couch doesn't need to know about").
  const member = new Map(people.map((p) => [p.userId, p.name]));
  const [{ rows: joined }, { rows: watching }, { rows: started }, planned, { rows: called }] = await Promise.all([
    // Someone joining a couch that was already going: not its founders (on it from the start), and not you.
    pool.query(
      `SELECT m.user_id, m.joined_at FROM couch_members m JOIN couches c ON c.id = m.couch_id
        WHERE m.couch_id = $1 AND m.user_id <> $2 AND m.joined_at > now() - interval '60 days' AND m.joined_at > c.created_at + interval '1 minute'`,
      [couchId, user.id]
    ),
    pool.query(
      `SELECT f.user_id, f.season_id, f.created_at FROM show_follows f
        WHERE f.user_id = ANY($1::text[]) AND f.following AND NOT f.private AND ${switchOn("where", "f.user_id")} AND f.created_at > now() - interval '60 days'
          AND NOT EXISTS (SELECT 1 FROM sports_matchups sm WHERE sm.season_id = f.season_id)
          AND f.season_id NOT IN (${SPORT_SEASONS})
          AND NOT EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id
                           JOIN shows s ON s.slug = l.state->'settings'->>'showId'
                           JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.state->'settings'->>'wikiSeason'
                          WHERE m.user_id = f.user_id AND ss.id = f.season_id)`,
      [people.map((p) => p.userId)]
    ),
    // Games started in the new design (step 10 part 2b): their first line in Recent changes.
    pool.query(
      `SELECT c.league_id, c.user_id, c.created_at, l.name, l.state->'settings'->>'leagueTypeId' AS type FROM league_changes c JOIN leagues l ON l.id = c.league_id
        WHERE c.league_id = ANY($1::uuid[]) AND c.kind = 'game.start' AND c.created_at > now() - interval '60 days'`,
      [ids]
    ),
    // Planned nights (step 11 part 3): never a title, only when and who's in.
    plansLately(couchId),
    // BINGO called (bingo step 3), as the call's notice goes: on a show you follow, an episode you've seen or have a card on,
    // by someone who shares their games on it. The words say nothing of what happened; their card is spoiler-guarded.
    pool.query(
      `SELECT c.user_id, c.season_id, c.episode, (SELECT min((x->>'at')::timestamptz) FROM jsonb_array_elements(c.called_lines) x) AS at
         FROM bingo_cards c
        WHERE c.user_id = ANY($1::text[]) AND c.user_id <> $2 AND jsonb_array_length(c.called_lines) > 0 AND ${sharesSql("play", "c.user_id", "c.season_id")}
          AND EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = $2 AND f.season_id = c.season_id AND f.following
                        AND (f.seen_through >= c.episode OR EXISTS (SELECT 1 FROM bingo_cards m WHERE m.user_id = $2 AND m.season_id = c.season_id AND m.episode = c.episode)))`,
      [people.map((p) => p.userId), user.id]
    ),
  ]);
  for (const s of started) {
    const seasonId = seasonOf.get(s.league_id) as string;
    items.push({
      id: `start-${s.league_id}`,
      kind: "started",
      userId: s.user_id,
      name: member.get(s.user_id) ?? "",
      at: new Date(s.created_at).toISOString(),
      text: gameName(s.type),
      seasonId,
      label: label(seasonId),
    });
  }
  const planLabels = await seasonHeaders(planned.map((p) => p.seasonId).filter((id) => !headers.has(id)));
  for (const p of planned) {
    const h = headers.get(p.seasonId) ?? planLabels.get(p.seasonId);
    if (!h || h.show.kind === "sport") continue;
    items.push({
      id: `plan-${p.id}`,
      kind: "planned",
      userId: p.userId,
      name: (p.userId && member.get(p.userId)) || "",
      at: p.at,
      seasonId: p.seasonId,
      label: `${h.show.name.replace(/^The /, "").replace(/\s*\([^)]*\)\s*$/, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`,
      episode: p.episode,
      how: p.how,
      startsAt: p.startsAt,
      going: p.going,
    });
  }
  for (const j of joined) items.push({ id: `join-${j.user_id}`, kind: "joined", userId: j.user_id, name: member.get(j.user_id) ?? "", at: new Date(j.joined_at).toISOString() });
  const calledLabels = await seasonHeaders(called.map((c) => c.season_id as string).filter((id) => !headers.has(id)));
  for (const c of called) {
    const h = headers.get(c.season_id) ?? calledLabels.get(c.season_id);
    if (!h || !c.at || Date.now() - new Date(c.at).getTime() > 60 * 24 * 60 * 60 * 1000) continue;
    items.push({
      id: `bingo-${c.user_id}-${c.season_id}-${c.episode}`,
      kind: "bingo",
      userId: c.user_id,
      name: member.get(c.user_id) ?? "",
      at: new Date(c.at).toISOString(),
      seasonId: c.season_id,
      label: `${h.show.name.replace(/^The /, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`,
      episode: c.episode,
    });
  }
  const watchLabels = await seasonHeaders(watching.map((w) => w.season_id));
  for (const w of watching) {
    const h = watchLabels.get(w.season_id);
    if (!h || h.show.kind === "sport") continue;
    items.push({
      id: `watch-${w.user_id}-${w.season_id}`,
      kind: "watching",
      userId: w.user_id,
      name: member.get(w.user_id) ?? "",
      at: new Date(w.created_at).toISOString(),
      seasonId: w.season_id,
      label: `${h.show.name.replace(/^The /, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`,
    });
  }
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, FEED_SIZE);
}
