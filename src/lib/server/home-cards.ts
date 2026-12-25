import { resultsDueOf, type FinalAtOf, type ResultsDue, type Staged } from "@/lib/game/results-due";
import type { DraftSoon } from "@/lib/game/draft-soon";
import type { SheetMove } from "@/lib/game/game-view";
import type { WeekProgress } from "@/lib/game/game-view";
import type { ActionItem } from "@/lib/game/action-items.js";
import { sheetMoves } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { callMoves } from "./calls";
import { ALL, homeCards, homeMark, type HomeList, type Reading, type Want } from "./cards";
import { pool } from "./db";
import type { LeagueJob, LeagueMove } from "./due-moves";
import { MEMBER_IMMEDIATE_SQL } from "./guard";
import { watchMark } from "./own-pace-seats";
import type { Game } from "./show-space";
import { markOver } from "./season-games";
import { momentsIn } from "./sports/places";
import { stillAskingOf } from "./still-asking";

// Home read through cards (docs/PLAN-settle-once.md step 3, Home's moves, progress and results due): /api/me/home asks this in place of
// reading every game of yours in full. Each part here is the part of today's read it stands in for, step by step, over what a card keeps
// of the game (cards.ts HomeList) instead of the game's state:
//   moves               due-moves.ts dueMoves (the moves due and the to-dos of the games you run)
//   callMoves           calls.ts weeklyCallMoves (its making, callMoves, shared)
//   sheetMoves          still-asking.ts stillAsking, then answers.ts questionMoves (their making, stillAskingOf and sheetMoves, shared;
//                       a sheet still asking is its card's move where the card can say it, else read as it always was)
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
  /** How many of the cards were made on this read (misses), and how many another request's making made while this one waited. */
  made: number;
  joined: number;
  /** Each game's card as it was asked for, and whether it was made on this read: a card whose sheet was said at a mark you've moved
   *  from since is asked for again (sheetsKept). */
  asked: Map<string, { want: Want; made: boolean }>;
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
  const wants = memberships.map((r): Want => ({
    leagueId: r.id,
    seat: r.player_id ?? "",
    // dueMoves' mark (cards.ts homeMark: another screen's making says a sheet only at it).
    markOf: (lj) => homeMark({ playerId: r.player_id, marked: r.results_seen_through, immediate: r.immediate }, lj),
  }));
  const cards = await homeCards(wants, o);
  const lists = new Map<string, HomeList>();
  const where = new Map<string, string>();
  const asked = new Map<string, { want: Want; made: boolean }>();
  for (const [i, r] of memberships.entries()) {
    const got = cards.get(`${r.id}|${r.player_id ?? ""}`);
    if (!got) continue;
    lists.set(r.id, got.list);
    asked.set(r.id, { want: wants[i], made: got.made });
    where.set(r.id, `game=${r.id} seat=${r.player_id ?? "-"} mark=${got.mark === ALL ? "all" : got.mark}`);
  }
  return { memberships, lists, where, asked, made: [...cards.values()].filter((g) => g.made && !g.joined).length, joined: [...cards.values()].filter((g) => g.joined).length };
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

/** calls.ts weeklyCallMoves, from cards: the same making (callMoves) over whether each card says it's Weekly Calls. */
export function callMovesOf(h: HomeRead, userId: string, games: Game[], now = new Date()) {
  return callMoves(userId, games, (g) => !!onSeason(h, g)?.calls, now);
}

/** The home's sheet moves (still-asking.ts stillAsking, then answers.ts questionMoves), from cards: the same making (stillAskingOf, then
 *  sheetMoves) over what each card says of its game. A sheet still asking is its card's move (sheetsKept), else read in full,
 *  as it was. */
export async function sheetMovesOf(h: HomeRead, user: SessionUser, games: Game[], seen: Promise<(readonly [string, number])[]>, now = new Date(), o: Reading = {}) {
  const of = (g: Game) => onSeason(h, g)!;
  // A card says its own seat's late join: asked of another seat (it moved between the two reads), it can't say, so the game is kept in.
  const seatOf = new Map(h.memberships.map((m) => [m.id, m.player_id ?? ""]));
  const asking = await stillAskingOf(
    user.id,
    games,
    { has: (g) => !!onSeason(h, g), replay: (g) => of(g).ask.replay, late: (g, id) => (seatOf.get(g.leagueId) === id ? of(g).ask.lj : undefined), over: (g) => of(g).ask.over, ownPace: (g) => of(g).ask.ownPace },
    seen
  );
  const kept = o.readOnly ? new Map<string, SheetMove | null>() : await sheetsKept(h, user, asking, seen);
  return sheetMoves(user, asking, { keeps: (g) => !!onSeason(h, g)?.sheet.keeps, finale: (g) => of(g).sheet.finale, call: (g) => of(g).sheet.call, summary: (g) => kept.get(g.leagueId) }, now);
}

/**
 * The sheet moves your games' cards say (cards.ts HomeList `sheetMove`: answers.ts homeSheetOf, the summary sheetMoves makes of
 * gameQuestions' read), by league: each where the mark it was said at is the one the full read would read it at now (gameQuestions'
 * gamesHere: markOver, from your seat, its own reveal mark and your season mark). One said at a mark you've moved from since (your
 * season mark moves on writes of your own that move no game's version: a held sports game you've shown, a spoiler setting) asks for its
 * card again, which says it at this one and is kept (the review of the CPU pass, finding 5: every look read that sheet in full until the
 * card's next moment, up to six hours); not a card made on this read (made at this mark, something else differs), nor one asked again for
 * this mark in the last ten minutes. Left out, so read in full as before: a game whose card says none (over, a seat two share, or saying
 * it threw), one still said at another mark, one where you hold two seats, and one at its own pace on a season you're behind live on. An admin's look as you never reads these
 * (sheetMovesOf).
 */
async function sheetsKept(h: HomeRead, user: SessionUser, games: Game[], seen: Promise<(readonly [string, number])[]>): Promise<Map<string, SheetMove | null>> {
  const out = new Map<string, SheetMove | null>();
  const again: { g: Game; at: number; want: Want }[] = [];
  const sheets = games.filter((g) => onSeason(h, g)?.sheetMove !== undefined && !g.archived);
  if (!sheets.length) return out;
  const [marks, behind] = await Promise.all([seen, sheets.some((g) => g.ownPace && g.on) ? momentsIn(user.id) : null]);
  const seenOn = new Map(marks);
  const seats = new Map<string, Membership[]>();
  for (const m of h.memberships) if (m.player_id) seats.set(m.id, [...(seats.get(m.id) ?? []), m]);
  for (const g of sheets) {
    const list = h.lists.get(g.leagueId)!;
    const mine = seats.get(g.leagueId);
    const through = seenOn.get(g.seasonId!);
    if (mine?.length !== 1 || through === undefined || (g.ownPace && behind?.has(g.seasonId!))) continue;
    const seat = { playerId: mine[0].player_id!, marked: mine[0].results_seen_through };
    const at = markOver(list.lj && { catchingUp: list.lj.catchingUp, startEpisode: list.lj.start }, seat, through) ?? ALL;
    const holders = list.progress.holders[seat.playerId];
    if (holders && holders[0] !== user.id) continue;
    const asked = h.asked.get(g.leagueId);
    if (at === list.sheetMove!.at) out.set(g.leagueId, list.sheetMove!.move);
    else if (asked && !asked.made && askAgain(g.leagueId, seat.playerId, at)) again.push({ g, at, want: asked.want });
  }
  if (!again.length) return out;
  try {
    const remade = await homeCards(again.map(({ want }) => ({ ...want, remake: true })));
    for (const { g, at, want } of again) {
      const said = remade.get(`${g.leagueId}|${want.seat}`)?.list.sheetMove;
      if (said && said.at === at) out.set(g.leagueId, said.move);
    }
  } catch (e) {
    // Read in full, as before.
    console.error("[cards] saying sheets again:", e);
  }
  return out;
}

/** When a card was asked for again for its sheet at a mark (sheetsKept), by game, seat and mark: once in ten minutes at most, so a sheet
 *  whose card can't say it at the mark it's read at is read in full, never made again on every look. */
const askedAgain = new Map<string, number>();
function askAgain(leagueId: string, seat: string, at: number): boolean {
  const k = `${leagueId}|${seat}|${at}`;
  const t = askedAgain.get(k);
  if (t !== undefined && Date.now() - t < 10 * 60_000) return false;
  askedAgain.delete(k);
  askedAgain.set(k, Date.now());
  if (askedAgain.size > 2000) askedAgain.delete(askedAgain.keys().next().value!);
  return true;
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

/** The home's gameOut's `asks` and `plays` for one of your games (action-items.js asksOf, playsOn), as its card says them. */
export function asksOfGame(h: HomeRead, g: Game): { asks?: "each" | "finale" | null; plays?: boolean } {
  const list = onSeason(h, g);
  return { ...(list && list.asks !== undefined ? { asks: list.asks } : {}), ...(list && list.plays !== undefined ? { plays: list.plays } : {}) };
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
