import { resultsDueOf, type FinalAtOf, type ResultsDue, type Staged } from "@/lib/game/results-due";
import type { DraftSoon } from "@/lib/game/draft-soon";
import type { WeekProgress } from "@/lib/game/game-view";
import type { ActionItem } from "@/lib/game/action-items.js";
import { sheetMoveText, gameQuestions, summaryOf } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { callsMade } from "./calls";
import { ALL, homeCards, type HomeList, type Reading } from "./cards";
import { pool } from "./db";
import type { LeagueJob, LeagueMove } from "./due-moves";
import { EVERYTHING, MEMBER_IMMEDIATE_SQL } from "./guard";
import { watchMark } from "./own-pace-seats";
import type { Game } from "./show-space";

// Home read through cards (docs/PLAN-settle-once.md step 3, Home's moves, progress and results due): /api/me/home asks this in place of
// reading every game of yours in full. Each part here is the part of today's read it stands in for, step by step, over what a card keeps
// of the game (cards.ts HomeList) instead of the game's state:
//   moves               due-moves.ts dueMoves (the moves due and the to-dos of the games you run)
//   callMoves           calls.ts weeklyCallMoves
//   sheetMoves          still-asking.ts stillAsking, then answers.ts questionMoves (a sheet still asking is read as it always was)
//   progress            season-games.ts progressOf
//   runnerMoves         the home's own runner's moves (a draft that waits for whoever runs it)
//   draftSoon, live     the home's gameOut and live
//   results             results-due.ts resultsDue
// The viewer's own parts go on here, never in a card: their role, their name on a shared seat, a public pool's people left out.

interface Membership {
  id: string;
  name: string;
  player_id: string | null;
  role: string;
  results_seen_through: number | null;
  immediate: boolean;
}

export interface HomeRead {
  memberships: Membership[];
  lists: Map<string, HomeList>;
  /** Each game's card as the shadow's log names it: "game=… seat=… mark=…" (ids and numbers only). */
  where: Map<string, string>;
  /** How many of the cards were made on this read (misses). */
  made: number;
}

/** Your seat in each of your games, and its card: one read of cards for everything Home asks of your games (for an admin looking as you,
 *  no game settled and no card kept: cards.ts Reading, which says what such a look still writes). */
export async function readHome(userId: string, o: Reading = {}): Promise<HomeRead> {
  // dueMoves' own read of your seats, as it is: each game's mark is worked out from it as dueMoves works it out.
  const { rows } = await pool.query(
    `SELECT l.id, l.name, m.player_id, m.role, m.results_seen_through, ${MEMBER_IMMEDIATE_SQL} AS immediate FROM league_memberships m
     JOIN leagues l ON l.id = m.league_id LEFT JOIN user_settings us ON us.user_id = m.user_id WHERE m.user_id=$1
     ORDER BY l.name`,
    [userId]
  );
  const memberships = rows as Membership[];
  const cards = await homeCards(
    memberships.map((r) => ({
      leagueId: r.id,
      seat: r.player_id ?? "",
      // dueMoves' mark: a late joiner who hasn't revealed anything is at the episode before their start; anyone else at theirs, or
      // everything if they see results straight away.
      markOf: (lj) => {
        if (!r.player_id) return ALL;
        const seen = lj ? (r.results_seen_through ?? (lj.start !== null ? lj.start - 1 : null)) : r.immediate ? null : (r.results_seen_through ?? 0);
        return seen ?? ALL;
      },
    })),
    o
  );
  const lists = new Map<string, HomeList>();
  const where = new Map<string, string>();
  for (const r of memberships) {
    const got = cards.get(`${r.id}|${r.player_id ?? ""}`);
    if (!got) continue;
    lists.set(r.id, got.list);
    where.set(r.id, `game=${r.id} seat=${r.player_id ?? "-"} mark=${got.mark === ALL ? "all" : got.mark}`);
  }
  return { memberships, lists, where, made: [...cards.values()].filter((g) => g.made).length };
}

const weekly = (it: { kind: string }) => it.kind === "lineup" || it.kind === "pick";

/** dueMoves, from cards. */
export async function movesOf(h: HomeRead): Promise<{ items: LeagueMove[]; commish: LeagueJob[] }> {
  const each = await Promise.all(
    h.memberships.map(async (r) => {
      const items: LeagueMove[] = [];
      const commish: LeagueJob[] = [];
      const list = h.lists.get(r.id);
      if (!list || !r.player_id) return { items, commish };
      // dueMoves' catch: a game whose moves fail (here, a seat whose watch mark can't be read) is left out, logged as it logs it.
      try {
        const run = r.role === "commissioner";
        if (run && list.runFailed) return { items, commish };
        let own: ActionItem[] = run && list.movesRun ? list.movesRun : list.moves;
        if (list.late && (await watchMark(r.id, r.player_id)) === list.late.at) {
          // Its late moves failed for the mark they're for: dueMoves' catch there leaves this game nothing (logged as the card was made).
          if (list.late.failed) return { items, commish };
          own = [...list.late.items, ...own.filter((it) => !weekly(it))];
        }
        items.push(...own.map((it) => ({ ...it, leagueId: r.id, leagueName: r.name })));
        if (run) commish.push(...list.commish.map((it) => ({ ...it, leagueId: r.id, leagueName: r.name })));
      } catch (e) {
        console.error(`[actions] league ${r.id}:`, e);
      }
      return { items, commish };
    })
  );
  return { items: each.flatMap((e) => e.items), commish: each.flatMap((e) => e.commish) };
}

/** The list a game you play on a season has (the home's own states are your games on a season). */
const onSeason = (h: HomeRead, g: Game) => (g.seasonId ? h.lists.get(g.leagueId) : undefined);

/** calls.ts weeklyCallMoves, from cards. */
export async function callMovesOf(h: HomeRead, userId: string, games: Game[], now = new Date()) {
  const out = [];
  for (const g of games) {
    const list = onSeason(h, g);
    if (!list || !list.calls || !g.seasonId || g.archived) continue;
    const made = await callsMade(userId, g.seasonId, now).catch(() => null);
    if (!made || !made.of || made.made >= made.of) continue;
    if (g.span && made.episode > g.span.to) continue;
    out.push({
      kind: "calls" as const,
      text: made.of - made.made === 1 && made.made ? "Make your last call" : `Make this week's ${made.of === 1 ? "call" : `${made.of === 2 ? "two" : made.of} calls`}`,
      href: `/show/${g.seasonId}/tonight`,
      leagueId: g.leagueId,
      leagueName: g.name,
      episode: made.episode,
      deadline: made.airAt,
      who: "you" as const,
    });
  }
  return out;
}

/** still-asking.ts stillAsking, from cards: which of your games could still have a question open to you. */
async function stillAskingOf(h: HomeRead, userId: string, games: Game[], seen: Promise<(readonly [string, number])[]>): Promise<Game[]> {
  try {
    const ends = games.filter((g) => g.seasonId && g.span && onSeason(h, g) && !onSeason(h, g)!.ask.replay);
    const [overRead, seatRead, seenRead] = await Promise.all([
      ends.length
        ? pool.query(
            `SELECT g.league_id
               FROM unnest($1::uuid[], $2::uuid[], $3::int[]) AS g(league_id, season_id, episode)
              WHERE EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = g.season_id AND e.episode = g.episode)
                AND NOT EXISTS (
                  SELECT 1 FROM season_events e
                    LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                   WHERE e.season_id = g.season_id AND e.episode = g.episode
                     AND (NOT COALESCE((f.final AND f.lines IS NOT NULL) OR (NOT f.final AND f.state = 'post'), false)
                          OR EXISTS (SELECT 1 FROM season_events x WHERE x.season_id = e.season_id AND x.provider = e.provider AND x.league = e.league
                                      AND x.event_id = e.event_id AND x.episode > e.episode)))`,
            [ends.map((g) => g.leagueId), ends.map((g) => g.seasonId), ends.map((g) => g.span!.to)]
          )
        : { rows: [] },
      pool.query("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE user_id = $1 AND player_id IS NOT NULL", [userId]),
      seen,
    ]);
    const over = new Set(overRead.rows.map((r) => r.league_id as string));
    const seats = new Map(seatRead.rows.map((r) => [r.league_id as string, { playerId: r.player_id as string, marked: r.results_seen_through as number | null }]));
    const seenOn = new Map(seenRead);
    return games.filter((g) => {
      const list = onSeason(h, g);
      const seat = seats.get(g.leagueId);
      const through = g.seasonId ? seenOn.get(g.seasonId) : undefined;
      if (!list || !seat || through === undefined) return true;
      // season-games.ts markFor, then still-asking.ts nothingLeft.
      const lj = list.ask.lj;
      const mark = lj?.catchingUp ? Math.min(seat.marked ?? (lj.startEpisode !== null ? lj.startEpisode - 1 : 0), through) : through === EVERYTHING ? null : through;
      const to = g.span?.to ?? null;
      const left = !list.ask.over && !over.has(g.leagueId) ? true : !list.ask.ownPace ? false : !(to !== null && mark !== null && mark >= to);
      return left;
    });
  } catch (e) {
    console.error("[still-asking]", e);
    return games;
  }
}

/** The home's sheet moves (stillAsking, then answers.ts questionMoves), from cards: a sheet still asking is read in full, as it was. */
export async function sheetMovesOf(h: HomeRead, user: SessionUser, games: Game[], seen: Promise<(readonly [string, number])[]>, now = new Date()) {
  const asking = await stillAskingOf(h, user.id, games, seen);
  const sheets = asking.filter((g) => {
    const list = onSeason(h, g);
    return !!list && list.sheet.keeps && !!g.seasonId && !g.archived;
  });
  const reads = await Promise.all(
    sheets.map((g) =>
      gameQuestions(user, g.seasonId!, g.leagueId, undefined, now)
        .then((q) => summaryOf(q, false, new Set(onSeason(h, g)!.sheet.finale ? ["top3", "winner"] : [])))
        .catch((e) => {
          console.error(`[answers] home move ${g.leagueId}:`, e);
          return null;
        })
    )
  );
  const callOf = (g: Game) => {
    if (!onSeason(h, g)!.sheet.call) return null;
    const team = /^(.+) calls$/.exec(g.name)?.[1];
    return team ? `Call the ${team} game` : "Make your call";
  };
  const out = [];
  for (const [i, g] of sheets.entries()) {
    const m = reads[i];
    if (!m || m.answered >= m.of) continue;
    const call = callOf(g);
    out.push({
      kind: "questions" as const,
      text: call ? call : sheetMoveText(m),
      href: `/show/${g.seasonId}/tonight`,
      leagueId: g.leagueId,
      leagueName: g.name,
      ...(m.episode !== null ? { episode: m.episode } : {}),
      ...(m.picks && m.games?.next ? { deadline: m.games.next, nextLock: true } : { deadline: m.closesAt }),
      who: "you" as const,
    });
  }
  return out;
}

/** season-games.ts progressOf, from cards: who's set for the next episode, with your own name on a seat you share. */
export function progressOf(h: HomeRead, userId: string, games: Game[]): Map<string, WeekProgress> {
  const out = new Map<string, WeekProgress>();
  for (const g of games) {
    const list = h.lists.get(g.leagueId);
    const p = list?.progress.weekly ? list.progress.of : null;
    if (!list || !p) continue;
    const holders = list.progress.holders;
    const people = g.solo === "public" ? [] : p.people.map((x) => (holders[x.playerId]?.includes(userId) ? { ...x, userId } : x));
    out.set(g.leagueId, { ...p, people });
  }
  return out;
}

/** The home's runner's moves: a draft with no time set that waits for whoever runs it. */
export function runnerMovesOf(h: HomeRead, games: Game[]) {
  const out: (ActionItem & { leagueId: string; leagueName: string })[] = [];
  for (const g of games) {
    const list = g.yourRole === "commissioner" ? onSeason(h, g) : undefined;
    if (!list || !list.draftSoon) continue;
    out.push(...list.runner.map((it) => ({ ...it, leagueId: g.leagueId, leagueName: g.name })));
  }
  return out;
}

/** The home's gameOut's draft for one of your games (read after the runner's moves stamped its air times, for a game you run). */
export function draftSoonOf(h: HomeRead, g: Game): { draftSoon: DraftSoon | null } | Record<string, never> {
  const list = onSeason(h, g);
  if (!list) return {};
  return { draftSoon: g.yourRole === "commissioner" && list.draftSoon ? list.draftSoonStamped : list.draftSoon };
}

/** The home's live: a game you're not catching up in. */
export const liveOf = (h: HomeRead, g: Game) => {
  const list = onSeason(h, g);
  return !!list && !list.catchingUp;
};

/** resultsDue over these games' cards. */
export function resultsOf(h: HomeRead, games: Game[], mark: number, earlySeen: number | null | undefined, finalAtOf: FinalAtOf): ResultsDue {
  const staged: Staged[] = games
    .map((g) => onSeason(h, g))
    .filter((l): l is HomeList => !!l)
    .map((l) => ({ latest: l.results.latest, stage: (n: number) => l.results.stages[n] ?? null }));
  return resultsDueOf(staged, mark, earlySeen, finalAtOf);
}
