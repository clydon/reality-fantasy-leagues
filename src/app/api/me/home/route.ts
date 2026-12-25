import { NextResponse } from "next/server";
import StateLogic from "@/lib/game/state-logic.js";
import { apiRoute } from "@/lib/server/api-route";
import { pool } from "@/lib/server/db";
import { couchMembers, healCouches } from "@/lib/server/couches";
import { weeklyCallMoves } from "@/lib/server/calls";
import { questionMoves } from "@/lib/server/answers";
import { stillAsking } from "@/lib/server/still-asking";
import { dueMoves } from "@/lib/server/due-moves";
import { seenThrough } from "@/lib/server/guard";
import { couchShown, followsOf, games, seasonHeaders, type Game } from "@/lib/server/show-space";
import { finalAtOf, latestAired, latestEnded, seasonSchedules, onNow, titledFor } from "@/lib/server/schedule";
import { seenItAsk, type KeepUp } from "@/lib/server/keep-up";
import { hiddenFor, weekOf } from "@/lib/server/guide";
import { plansFor } from "@/lib/server/watch-plans";
import { progressOf } from "@/lib/server/season-games";
import { leagueStates } from "@/lib/server/league-states";
import { resultsDue } from "@/lib/game/results-due";
import { asksOf, playsOn, runnerItems } from "@/lib/game/action-items.js";
import { stampAirTimes } from "@/lib/server/air-times";
import { draftSoonOf } from "@/lib/game/draft-soon";
import type { LeagueState } from "@/lib/game/types";
import { isTimeZone, keepTimeZone, unreadNotes } from "@/lib/server/notify-prefs";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { stopwatch } from "@/lib/server/timing";
import { cardsMode, differences, fallBack, shadowNow } from "@/lib/server/cards";
import * as Cards from "@/lib/server/home-cards";
import { seasonMarks } from "@/lib/server/marks";
import { ASK_COLUMNS } from "@/lib/server/watch-ask";
import { sportsFor, sportsTape } from "@/lib/server/sports";
import { firstSport } from "@/lib/server/sports/first";
import { seasonTail } from "@/lib/game/season-name.js";
import { ownOf, ownSwitches } from "@/lib/server/sports/score-switch";
import { onNewHome } from "@/lib/hub/whose";
import { isTurnPicks } from "@/lib/sports/play-name";
import { picksIn } from "@/lib/server/sports/picks-in";
import { gameMates } from "@/lib/server/own-face";
import { leagueOf } from "@/new/couch/where";

// The new design's home (docs/PLAN-new-design.md step 0b; the hub, step 8): your couches with their people and
// games, the shows you follow or play with where you are in each and what's on next (and who's set for it, step 1),
// and the moves due across your leagues (due-moves.ts, the same items as the classic action bar), and per show what
// its results ask of you (step 8: results in to reveal, or the morning update's final scores; results-due.ts), and the
// couches' shows you don't follow (step 10: The couch is watching). The guide (step 11): each show's episodes around this
// week (when each starts, never a title) and what you've hidden from it; and your couches' planned nights still to come (part
// 3, watch-plans.ts: when, which episode and who's in).
//
// Spoiler-safe through guard.ts: it says nothing about results beyond that they're in (and at which stage), only when
// episodes air and how far you are.
// Others' follows are only those they share (a show watched privately isn't, nor anything of someone who doesn't share Where I am:
// step 15 part 3's What your couch sees), each with how far they are (`at`), which is what Where I am shares.
// Not polled yet: a screen that polls it should poll something smaller.
//
// Notifications (step 15 part 2): how many notices are new in the bell since you last looked (`notes`), and `?tz=` keeps the
// time zone your phone is in, so a push says your time (written only when it's changed).
//
// Channels' first visit (docs/PLAN-hub.md): `?first=<the phone's couch, or 1>` from a phone on Channels that has none of its sport yet, and the
// answer carries `first` (sports/first.ts: my teams and their leagues' days as they're kept, never a score), read beside the steps below so it
// adds no wait. Someone with nothing of theirs a sport, or on the older Home, is answered as ever.
//
// Cards (docs/PLAN-settle-once.md step 3): with CARDS_HOME=on your games' moves, progress and results due are read from cards
// (home-cards.ts) instead of from every game read in full; =shadow serves today's read and, one read in twenty (CARDS_SHADOW_EVERY), makes
// it both ways and logs `[cards] differs` with each game, seat, mark and path that differ; unset or off, today's read alone; and off
// whatever it says while 0480's versions are off (cardsMode: CARDS_VERSIONS, card-switch.ts). What GET writes itself (your time zone, a
// couch healed) is written once, before either way reads. An admin looking as someone (Act as them) reads cards without settling a game
// or keeping a card or a mark (cards.ts Reading), and their look is never one the shadow samples; but it isn't read only, as today's read
// isn't: a card's making stamps air times, which deal a secret role and file a host's card or a twist come due (air-times.ts), and a
// mark worked out runs seenThrough, which moves a follow that keeps up by itself (keep-up.ts advanceAuto). BACKLOG 505.
export const GET = apiRoute(async (req) => {
  const sw = stopwatch("home");
  const session = await requireAuthSession(req);
  sw.mark("auth");
  // BACKLOG 343: each await below is a round trip to the database on production; what doesn't wait on another goes side by side. These two
  // go beside the read's first step, which waits for them before it uses what they could change.
  const written = Promise.all([healCouches(session.user.id), isImpersonating(session) ? null : keepTimeZone(session.user.id, new URL(req.url).searchParams.get("tz"))]).then(([healed]) => healed);
  written.catch(() => {}); // awaited in home()
  const flag = await cardsMode("CARDS_HOME");
  if (flag === "on") {
    const got = await home(req, session, sw, true, written).catch(fallBack("[cards] home fell back to today's read:"));
    if (got) return got.res;
    // Today's read on a stopwatch of its own: the failed read's marks are on `sw`, so its `home` line would have every step twice.
    return (await home(req, session, stopwatch("home"), false, written)).res;
  } else if (flag === "shadow" && !isImpersonating(session) && shadowNow()) {
    // Cards first: a miss settles what's due in a game (as a look at a game does today, and as `on` will), and today's read then sees the
    // same games, so a settle never shows as a difference.
    const viaCards = await home(req, session, null, true, written).catch(fallBack("[cards] home's shadow failed:"));
    // Today's read on a stopwatch of its own: on the request's, its first step would hold the whole cards read before it.
    const today = await home(req, session, stopwatch("home"), false, written);
    if (viaCards) for (const d of differences(today.body, viaCards.body, viaCards.where)) console.warn(`[cards] differs home ${d}`);
    return today.res;
  }
  return (await home(req, session, sw, false, written)).res;
});

/** Home's answer, today's way or through cards (`viaCards`); `body` for the shadow to compare and `where` for its log. What GET writes
 *  itself, it doesn't. But a read settles what's due in a game, as a look at the game does: today's way the sheets still asking and the
 *  own-pace sports games (gamesHere readies them), through cards every game whose card it makes (bots, a next episode, waivers, a
 *  draft's pushes), and it keeps the cards and marks it makes; both stamp air times, which can deal a secret role or file a host's card
 *  or a twist come due (air-times.ts), and both work out marks through seenThrough, which moves a follow that keeps up by itself
 *  (advanceAuto). Through cards, an admin looking as someone settles no game and keeps no card or mark (Reading), but the stamps and
 *  advanceAuto still write, as today's read does for them (BACKLOG 505). */
async function home(req: Request, session: Awaited<ReturnType<typeof requireAuthSession>>, timing: ReturnType<typeof stopwatch> | null, viaCards: boolean, written: Promise<boolean>) {
  const sw = timing ?? stopwatch("home-shadow", Infinity);
  const user = session.user;
  // What waits on nothing, all asked at once. Your couches, and through cards your games' cards in one read (home-cards.ts), in place of
  // their states: both asked again in the rare case a couch of yours was just put right (healCouches).
  const asCards = () => {
    const read = viaCards ? Cards.readHome(user.id, { readOnly: isImpersonating(session) }) : null;
    read?.catch(() => {}); // awaited below; a failure surfaces there
    return read;
  };
  const myCouches = async () =>
    (await pool.query("SELECT c.id, c.name, cm.role FROM couch_members cm JOIN couches c ON c.id = cm.couch_id WHERE cm.user_id = $1 AND c.deleted_at IS NULL ORDER BY c.name, c.id", [user.id])).rows;
  let viaRead = asCards();
  let couchesRead = myCouches();
  couchesRead.catch(() => {}); // awaited below
  const about = Promise.all([
    // Your own face (step 15 part 1): your colour and picture, for your avatar wherever it shows; and your theme (part 4). And
    // whether you've seen the first-time tour (docs/PLAN-first-time-tour.md, 0158). And whether you share Where I am (0137), so
    // your own person sheet says what the couch really sees of you (couch/person-sheet.tsx).
    pool.query(
      `SELECT s.colour, s.face, s.tour_seen_at IS NOT NULL AS tour_seen, COALESCE(s.share_where, true) AS share_where, s.hub_couch, s.hub, s.champ_closed, COALESCE(s.hide_sports_scores, true) AS holds, ${ownSwitches("u.id")} AS own_scores,
              (EXTRACT(EPOCH FROM p.updated_at) * 1000)::bigint AS picture, (SELECT count(*) FROM user_hidden_again h WHERE h.user_id = u.id)::int AS hidden,
              ${ASK_COLUMNS}
         FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id LEFT JOIN user_pictures p ON p.user_id = u.id WHERE u.id = $1`,
      [user.id]
    ),
    unreadNotes(user.id),
    // The leagues you follow, or follow a team in (`sports`, below).
    pool
      .query("SELECT league FROM league_follows WHERE user_id = $1 UNION SELECT league FROM team_follows WHERE user_id = $1", [user.id])
      .then((r) => new Set(r.rows.map((x) => x.league as string)))
      // Unknown: the hub asks its sports reads, as it always did.
      .catch(() => null),
    hiddenFor(user.id),
    // Who you play with and share no couch with: their faces, with everybody else's (own-face.ts).
    gameMates(user.id),
  ]);
  about.catch(() => {}); // awaited below
  if (await written) {
    viaRead = asCards();
    couchesRead = myCouches();
  }
  const couchRows = await couchesRead;
  const couchIds = couchRows.map((c) => c.id as string);
  sw.mark("couches");
  // Who's on them, and what they and you follow, beside your games.
  const membersRead = couchMembers(couchIds);
  const followsRead = membersRead.then((on) => {
    const people = [user.id, ...[...on.values()].flat().map((m) => m.userId)];
    const others = people.filter((id) => id !== user.id);
    return Promise.all([
      followsOf(user.id, people),
      others.length
        ? pool.query<{ user_id: string; at: Date }>("SELECT user_id, last_seen_at AS at FROM user_last_seen WHERE user_id = ANY($1::text[])", [others]).catch(() => ({ rows: [] as { user_id: string; at: Date }[] }))
        : { rows: [] as { user_id: string; at: Date }[] },
    ]);
  });
  followsRead.catch(() => {}); // awaited below
  const [members, couchGamesAll, myGamesAll, [face, notes, leagues, guideHidden, mates]] = await Promise.all([membersRead, games(user.id, { couchIds }), games(user.id, { mine: true }), about]);
  const fan = !leagues || leagues.size > 0;
  // A call (BACKLOG 308) is a moment of a game's watch along, not a game: never one of your shows' games or moves, nor a show of
  // yours because of it (docs/design-round/call-elsewhere-journey.md).
  const callIds = new Set([...couchGamesAll, ...myGamesAll].filter((g) => g.liveCall).map((g) => g.leagueId));
  const couchGames = couchGamesAll.filter((g) => !g.liveCall);
  const myGames = myGamesAll.filter((g) => !g.liveCall);
  // The week's picks, yours and your couches' in a league of yours: how many you've made, and who else has (sports/picks-in.ts).
  const picksRead = picksIn(user.id, [...myGames, ...couchGames].filter((g) => !g.archived && isTurnPicks(g)), new Set(myGames.map((g) => g.leagueId)), leagues).catch((e) => (console.error("[home] picks:", e), []));
  const query = new URL(req.url).searchParams;
  const asked = query.get("first");
  const first =
    asked && onNewHome(face.rows[0]?.hub) && (fan || myGames.some((g) => g.on && !g.archived && !isTurnPicks(g))) && sportsFor(req) === (sportsTape() ?? undefined)
      ? sw.time("first", firstSport({
          userId: user.id,
          // The couch the phone will open on (data.ts useCurrentCouch).
          couchId: [face.rows[0].hub_couch, asked].find((id) => couchIds.includes(id)) ?? busiest(couchIds, (id) => [couchGames.filter((g) => g.couchId === id).length, members.get(id)?.length ?? 0]),
          tz: ((tz) => (isTimeZone(tz) ? tz : null))(query.get("tz")),
          games: myGames,
          scores: { hides: face.rows[0].holds !== false, own: ownOf(face.rows[0].own_scores) },
          // Without it the page asks for itself, as it did.
        })).catch((e) => void console.error("[home] first:", e))
      : null;
  sw.mark("games");
  const [follows, lastSeen] = await followsRead;
  const open = (userId: string) => follows.filter((f) => f.userId === userId && f.following && !f.private);
  const watching = (userId: string) => open(userId).map((f) => f.seasonId);
  // How far each is in what they watch openly (Where I am: followsOf has left out anyone who doesn't share it).
  const at = (userId: string) => Object.fromEntries(open(userId).map((f) => [f.seasonId, f.seen ?? 0]));
  // When each last moved on in it (0497), this last week's: Channels' "Riley just watched" (docs/PLAN-hub.md).
  const weekAgo = Date.now() - 7 * 86_400_000;
  const moved = (userId: string) => Object.fromEntries(open(userId).flatMap((f) => (f.movedAt && f.movedAt.getTime() > weekAgo ? [[f.seasonId, f.movedAt.toISOString()]] : [])));
  // What each took up this last week, and when: said below Home's first screen.
  const began = (userId: string) => Object.fromEntries(open(userId).flatMap((f) => (f.startedAt.getTime() > weekAgo ? [[f.seasonId, f.startedAt.toISOString()]] : [])));
  // Away (the design round's step 7, the user's Joanna: "she hasn't recorded a watched episode, but she also hasn't logged in since
  // the new one aired, maybe she's up to date, who knows"): the shows someone shares where they're behind the latest aired episode
  // and haven't been on the app since it aired. Only that list leaves the server, never when anyone was last on.
  // The latest aired episode and its air time come from each season's schedule (read below with the shows').
  // (lastSeen: read beside the follows, above.)
  const seenAt = new Map(lastSeen.rows.map((r) => [r.user_id, new Date(r.at).getTime()]));
  const away = (userId: string) =>
    open(userId)
      .filter((f) => {
        const schedule = schedules.get(f.seasonId);
        const n = latestAired(schedule, now);
        const airAt = schedule?.episodes.find((e) => e.number === n)?.airAt;
        if (!n || !airAt || (f.seen ?? 0) >= n) return false;
        const on = seenAt.get(userId);
        return on == null || on < new Date(airAt).getTime();
      })
      .map((f) => f.seasonId);

  // Your shows: the seasons you follow, and those you play whether or not you follow them.
  const mine = follows.filter((f) => f.userId === user.id);
  const seasonIds = [...new Set([...mine.filter((f) => f.following).map((f) => f.seasonId), ...myGames.map((g) => g.seasonId).filter((id): id is string => !!id)])];
  // The couches' seasons too, for each couch's line in the switcher ("Survivor 51 · Traitors 5 · 4 people").
  const couchSeasonIds = couchGames.map((g) => g.seasonId).filter((id): id is string => !!id);
  // What the couches' people watch openly that you don't follow (step 10: The couch is watching, Add to my shows).
  const theirs = [...new Set(follows.filter((f) => f.userId !== user.id && f.following && !f.private).map((f) => f.seasonId))].filter(
    (id) => !seasonIds.includes(id)
  );
  sw.mark("follows");
  const schedulesRead = seasonSchedules([...seasonIds, ...theirs]);
  schedulesRead.catch(() => {}); // awaited below
  // Where you are on each show (two round trips a show), started now beside what follows, awaited where the shows are made. Through
  // cards, kept marks (marks.ts), once the cards are read: a miss settles its game (keepSportPace moves a seat's mark and its follow),
  // and a mark worked out before that settle would be kept for the request (guard.ts once), leaving results due and the sheets one mark
  // behind the cards beside them.
  const seenOnRead = viaRead
    ? viaRead.then(() => seasonMarks(user.id, seasonIds, schedulesRead, { readOnly: isImpersonating(session) })).then((m) => seasonIds.map((id) => [id, m.get(id)!] as const))
    : Promise.all(seasonIds.map(async (id) => [id, await seenThrough(user.id, id)] as const));
  seenOnRead.catch(() => {}); // awaited below; a failure surfaces there
  // A Prediction Sheet's questions (step A4 part 2 of docs/PLAN-start-a-game-gpt.md) aren't in a game's state. Through cards they're begun as
  // soon as the cards are there: a sheet its card can't say is read in full, the longest of what's below.
  const sheetsVia = viaRead?.then((via) => Cards.sheetMovesOf(via, user, myGames, seenOnRead, undefined, { readOnly: isImpersonating(session) }));
  sheetsVia?.catch(() => {}); // awaited below
  // What you've said of each show (its nudge, how it keeps up, an early look), and your seats (through cards, each card knows its own).
  const saidRead = Promise.all([
    pool.query(
      "SELECT season_id, early_seen, nudge_off_at IS NOT NULL AS nudge_off, keep_up, not_yet FROM show_follows WHERE user_id = $1 AND (early_seen IS NOT NULL OR nudge_off_at IS NOT NULL OR keep_up <> 'off')",
      [user.id]
    ),
    viaCards ? { rows: [] } : pool.query("SELECT league_id, player_id FROM league_memberships WHERE user_id = $1", [user.id]),
  ]);
  saidRead.catch(() => {}); // awaited below
  const [headers, schedules, moves] = await Promise.all([seasonHeaders([...seasonIds, ...couchSeasonIds, ...theirs]), schedulesRead, viaRead ? viaRead.then(Cards.movesOf) : dueMoves(user.id)]);
  // Your games' states, read after dueMoves read them so each costs a hash (league-states.ts): which games the moves below are
  // for is in each one's pieces (step R1 part 2 of docs/PLAN-start-a-game-gpt.md), and what its results ask of you further down.
  sw.mark("headers+moves");
  const via = viaRead ? await viaRead : null;
  const states = via ? new Map<string, LeagueState>() : await leagueStates(myGames.filter((g) => g.seasonId).map((g) => g.leagueId));
  sw.mark("states");
  // The couches' planned nights (step 11 part 3), with what's been read already; and Weekly Calls' moves (step 12 part 2), whose
  // calls aren't in a league's state for actionItems to see.
  // Who's set this week in your games with a weekly move (progressOf), read after the moves so each state costs a hash, beside them.
  const [plans, callMoves, sheetMoves, progress, [said, seats]] = await Promise.all([
    sw.time("plans", plansFor(user.id, couchIds, new Date(), { members, schedules, headers })),
    sw.time("callMoves", via ? Cards.callMovesOf(via, user.id, myGames) : weeklyCallMoves(user.id, myGames, states)),
    sw.time(
      "sheetMoves",
      sheetsVia ?? stillAsking(user.id, myGames, states, seenOnRead).then((asking) => questionMoves(user, asking, states))
    ),
    sw.time("progress", via ? Promise.resolve(Cards.progressOf(via, user.id, myGames)) : progressOf(user, myGames)),
    saidRead,
  ]);
  // Whoever runs a game's own move (docs/design-round/draft-start-spec.md): a draft with no time set that waits for them to start
  // it (action-items.js runnerItems). The classic bar's control room says it its own way, so it's added here, not in dueMoves.
  const runnerMoves: (ReturnType<typeof runnerItems>[number] & { leagueId: string; leagueName: string })[] = via ? Cards.runnerMovesOf(via, myGames) : [];
  for (const g of via ? [] : myGames) {
    const st = g.yourRole === "commissioner" ? states.get(g.leagueId) : undefined;
    if (!st || !draftSoonOf(st, g.runnerIds)) continue;
    // A draft set after the game's first episode airs is late: the air times first (due-moves.ts does the same for its moves).
    await stampAirTimes(pool, st, g.leagueId).catch(() => {});
    runnerMoves.push(...runnerItems(st).map((it) => ({ ...it, leagueId: g.leagueId, leagueName: g.name })));
  }
  sw.mark("moves+progress");
  const KEEP_OFF = { keepUp: "off" as KeepUp, notYet: null };
  const keepUp = new Map(said.rows.filter((r) => r.keep_up !== "off").map((r) => [r.season_id as string, { keepUp: r.keep_up as KeepUp, notYet: r.not_yet as number | null }]));
  // A game you're catching up in (step 9) reveals from its own strip, not the hub's "Results are in".
  const seatIn = new Map(seats.rows.map((r) => [r.league_id as string, r.player_id as string | null]));
  const live = (g: Game) => {
    if (via) return Cards.liveOf(via, g);
    const st = states.get(g.leagueId);
    return !!st && !StateLogic.GhostLogic.isCatchingUp(st, seatIn.get(g.leagueId) ?? null);
  };
  const earlySeen = new Map(said.rows.filter((r) => r.early_seen != null).map((r) => [r.season_id as string, r.early_seen as number]));
  const nudged = new Set(said.rows.filter((r) => r.nudge_off).map((r) => r.season_id as string));
  const now = new Date();
  const seenOn = new Map(await seenOnRead);
  /** When a season's latest aired episode came out. */
  const airedAt = (id: string) => {
    const schedule = schedules.get(id);
    const n = latestAired(schedule, now);
    return (n && schedule?.episodes.find((e) => e.number === n)?.airAt) || null;
  };
  const shows = [];
  for (const id of seasonIds) {
    const header = headers.get(id);
    if (!header) continue;
    const follow = mine.find((f) => f.seasonId === id);
    // A winner or two tapped in a league you don't follow (Christmas's: sports/week-picks.ts) isn't a sport of yours: Home stays as it was, till there's
    // something of a week begun on left to do. Your games on Games has them (play/your-row.tsx).
    const here = myGames.filter((g) => g.seasonId === id);
    if (header.show.kind === "sport" && leagues && !leagues.has(header.sportsLeague ?? "") && !follow?.following && here.every((g) => isTurnPicks(g) && !sheetMoves.some((m) => m.leagueId === g.leagueId))) continue;
    const seen = seenOn.get(id)!;
    // Off on a season you play: where you are moves with your games' reveals.
    const keeps = myGames.some((g) => g.seasonId === id) ? KEEP_OFF : (keepUp.get(id) ?? KEEP_OFF);
    const schedule = schedules.get(id);
    shows.push({
      ...header,
      following: follow?.following ?? false,
      private: follow?.private ?? false,
      // The hub's "you both watch" nudge was answered for this show (step 10).
      nudgeOff: nudged.has(id),
      // null: they see results straight away (spoiler protection off in Account settings).
      seenThrough: Number.isFinite(seen) ? seen : null,
      // How where you are keeps up (keep-up.ts), and Live's "Seen it?" episode when there's one to ask about.
      keepUp: keeps.keepUp,
      seenIt: Number.isFinite(seen) ? seenItAsk({ ...keeps, seen }, latestEnded(schedule, now)) : null,
      upNext: ((u) => (u ? titledFor(u, seen) : null))(onNow(schedule, now)),
      latestAired: latestAired(schedule, now),
      latestAt: airedAt(id),
      // When you took it up, last moved on in it, and finished it (Channels: the row's order, "You left off Sunday", "In September").
      ...(follow ? { startedAt: follow.startedAt.toISOString(), movedAt: follow.movedAt?.toISOString() ?? null, finishedAt: follow.finishedAt?.toISOString() ?? null } : {}),
      // The guide's episodes (step 11): when each airs around this week, no titles.
      week: weekOf(schedule, now),
      games: myGames.filter((g) => g.seasonId === id).map((g) => (via ? { ...gameOut(g), ...Cards.draftSoonOf(via, g), ...Cards.asksOfGame(via, g) } : gameOut(g, states.get(g.leagueId), { playerId: seatIn.get(g.leagueId) ?? null, seen: Number.isFinite(seen) ? seen : null }))),
      // Who's set for the next episode, per game with a weekly move (Up next shows the current couch's).
      progress: myGames.filter((g) => g.seasonId === id && progress.has(g.leagueId)).map((g) => ({ leagueId: g.leagueId, ...progress.get(g.leagueId)! })),
      // Results in past where you are (the hub leads with them), or the final scores of one you revealed early.
      results: via
        ? Cards.resultsOf(via, myGames.filter((g) => g.seasonId === id && live(g)), seen, earlySeen.get(id), finalAtOf(schedule))
        : resultsDue(
            myGames.filter((g) => g.seasonId === id && live(g)).map((g) => states.get(g.leagueId)).filter((st) => !!st),
            seen,
            earlySeen.get(id),
            finalAtOf(schedule)
          ),
    });
  }

  const sport = await first;
  sw.mark(via ? `shows(${via.lists.size} cards, ${via.made} made${via.joined ? `, ${via.joined} joined` : ""})` : "shows");
  sw.done();
  const body = {
    user: {
      id: user.id,
      // By first name, as the couch sees you (round e3r §8), the username only where there's none.
      name: user.name || (user as { username?: string | null }).username || "",
      colour: (face.rows[0]?.colour as string | null) ?? null,
      picture: face.rows[0]?.picture == null ? null : Number(face.rows[0].picture),
      face: (face.rows[0]?.face as string | null) ?? null,
      // A check's browser says gys_tour=off (scripts/dev-test/browser.js): Home as it is, as if the tour were seen.
      tourSeen: !!face.rows[0]?.tour_seen || /(?:^|;\s*)gys_tour=off(?:;|$)/.test(req.headers.get("cookie") ?? ""),
      shareWhere: face.rows[0]?.share_where !== false,
      // Which couch the hub shows, for your account (settings Round 2, C25): a new phone opens on it.
      hubCouch: (face.rows[0]?.hub_couch as string | null) ?? null,
      // Which Home they've asked for (lib/hub/whose.ts).
      hub: (face.rows[0]?.hub as string | null) ?? null,
      // Home's champion plates you closed (0484), by season: closed on every device.
      champClosed: (face.rows[0]?.champ_closed as string[] | null) ?? [],
      // How many times something you'd been shown was hidden again (0493): the phone forgets the pages it kept when it moves.
      hidden: Number(face.rows[0]?.hidden ?? 0),
      // Somebody on a couch asked what they watch, and it isn't answered yet: who (watch-ask.ts). Theirs alone to be told: not an admin looking as them.
      ...(face.rows[0]?.asked_by == null || isImpersonating(session) ? {} : { watchAsk: face.rows[0].asked_by as string }),
    },
    couches: couchRows.map((c) => ({
      id: c.id,
      name: c.name,
      yourRole: c.role,
      members: (members.get(c.id) ?? []).map((m) => ({
        userId: m.userId,
        name: m.name,
        role: m.role,
        joinedAt: m.joinedAt,
        colour: m.colour,
        picture: m.picture,
        face: m.face,
        watching: watching(m.userId),
        at: at(m.userId),
        away: away(m.userId),
        moved: moved(m.userId),
        began: began(m.userId),
      })),
      games: couchGames.filter((g) => g.couchId === c.id).map((g) => gameOut(g)),
      seasons: [...new Set(couchGames.filter((g) => g.couchId === c.id && g.seasonId).map((g) => g.seasonId as string))]
        .map((id) => headers.get(id))
        .filter((h) => !!h)
        .sort((a, b) => (b.premiereDate ?? "").localeCompare(a.premiereDate ?? ""))
        // (A sport's with its league, one row on the couch's sheet however many teams' seasons its games are on: couch/where.ts playedRows.)
        .map((h) => ({ seasonId: h.seasonId, label: `${h.show.name.replace(/^The /, "")}${seasonTail(h)}`, status: h.status, ...((league) => (league ? { league } : {}))(leagueOf(h)) })),
    })),
    // In your games, or your couches', and on none of your couches: who they are and the face they chose, for wherever a game shows them.
    ...(mates.length ? { mates } : {}),
    shows,
    // The couches' shows you don't follow (step 10's The couch is watching): who watches each is in the couch's members.
    couchShows: theirs
      .map((id) => headers.get(id))
      .filter((h) => !!h)
      // Not yours: nothing seen, so no episode's title.
      .map((h) => ({
        ...h,
        upNext: ((u) => (u ? titledFor(u, 0) : null))(onNow(schedules.get(h.seasonId), now)),
        latestAired: latestAired(schedules.get(h.seasonId), now),
        latestAt: airedAt(h.seasonId),
        week: weekOf(schedules.get(h.seasonId), now),
      })),
    // Leagues with no season in the catalog (a league still being set up), so they're not lost.
    unscheduled: myGames.filter((g) => !g.seasonId).map((g) => gameOut(g)),
    moves: [...runnerMoves, ...moves.items.filter((m) => !callIds.has(m.leagueId)), ...callMoves, ...sheetMoves],
    // The leagues you run's own to-dos: Backstage and the dot on a show's menu (step 5), never Tonight.
    backstage: moves.commish,
    // What you've hidden from the guide (step 11): shows here and TV listings; your own shows always show.
    guideHidden,
    // Your couches' planned nights still to come (step 11 part 3): the guide, a show's Tonight.
    plans,
    // The couches where there's somebody who's never been asked what they watch; none while that's off.
    ...(face.rows[0]?.askable?.length ? { askable: face.rows[0].askable as string[] } : {}),
    // The bell (step 15 part 2): how many notices are new since you last looked.
    notes: { unread: notes },
    // Whether anything of yours is a sport (a team or league you follow, a sport's season among your shows): false, and the hub asks
    // none of its sports reads (the scores strip's, the league cards', the spoiler shield's: BACKLOG 475, "only use calls we need").
    sports: fan || shows.some((s) => s.show.kind === "sport"),
    ...((picks) => (picks.length ? { picks } : {}))(await picksRead),
    ...(sport ? { first: sport } : {}),
  };
  const res = NextResponse.json(body);
  return { body, where: via?.where ?? new Map<string, string>(), res: res };
}

/** The couch with the most going on (data.ts busiest): the most games, then the most people. */
const busiest = (ids: string[], of: (id: string) => number[]) => [...ids].sort((a, b) => of(b)[0] - of(a)[0] || of(b)[1] - of(a)[1])[0] ?? null;

/** A game as the home lists it. `state` (your own games'): its draft before it starts (draft-soon.ts), for the hub's plate. */
function gameOut(g: Game, state?: LeagueState, seat?: { playerId: string | null; seen: number | null }) {
  return {
    leagueId: g.leagueId, name: g.name, gameType: g.gameType, gameName: g.gameName, ...couchShown(g), seasonId: g.seasonId, groupId: g.groupId, yourRole: g.yourRole, solo: g.solo, span: g.span, start: g.start, on: g.on,
    ...(state ? { draftSoon: draftSoonOf(state, g.runnerIds), asks: asksOf(state), ...(seat?.playerId ? { plays: playsOn(state, seat.playerId, seat.seen) } : {}) } : {}),
    // An archived game says so (lane 6 part 11: the league's Games tab, which leaves them out, listed an archived Call it as a longer game).
    ...(g.archived ? { archived: true } : {}),
  };
}
