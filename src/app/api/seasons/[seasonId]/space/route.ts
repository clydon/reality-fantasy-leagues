import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { pool, HttpError } from "@/lib/server/db";
import { couchMembers, healCouches, requireCouch } from "@/lib/server/couches";
import { seenThrough } from "@/lib/server/guard";
import { comersOf, toCome } from "@/lib/server/came-in";
import { couchShown, followsOf, games, playersOf, seasonHeaders } from "@/lib/server/show-space";
import { begunOf, latestAired, latestEnded, seasonSchedules, onNow, titledFor } from "@/lib/server/schedule";
import { seasonFor } from "@/lib/server/said-out";
import { seenItAsk } from "@/lib/server/keep-up";
import { LEAGUE_SEASON_JOIN } from "@/lib/server/league-season";
import { readOnlyFor } from "@/lib/server/read-only";
import { sportsFor, sportsProviders } from "@/lib/server/sports";

// A show space's frame (docs/PLAN-new-design.md step 0b; the screens are steps 0d and 1): the show bar's
// header, the schedule (Up next, the episodes and when they air), where you are, and the games on it, with
// `?couch=` that couch's games and people (who plays which, who watches it), else just your own games.
//
// Spoiler-safe through guard.ts: no results, only air times, titles and your own progress. Someone's follow
// shows only if they share it, with how far they are (step 15 part 3: Where I am shares both, or neither).
//
// Open read-only from the desk (read-only.ts): the couch's people and that one game of theirs, none of it yours.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  // A check's stand-in for the sports provider (its header) names a team's games by its own calendar; else the providers as they are.
  const sports = sportsFor(req);
  const header = (await seasonHeaders([seasonId], sports ? sportsProviders({ base: sports }) : undefined)).get(seasonId);
  if (!header) throw new HttpError(404, "Season not found");
  const couchId = new URL(req.url).searchParams.get("couch");
  if (couchId) await requireCouch(user, couchId);
  await healCouches(user.id);

  // A couch's games here, and your own solo games (a public pool, a practice couch: step 9 part 3) after them.
  const ro = await readOnlyFor(req, user, seasonId, couchId);
  // A call (BACKLOG 308) is a moment of its game's watch along, not a game of the season's.
  const gamesHere = (
    ro
      ? await games(user.id, { leagueId: ro.leagueId, seasonId })
      : await games(user.id, couchId ? { couchIds: [couchId], seasonId, withSolo: true } : { mine: true, seasonId })
  ).filter((g) => !g.liveCall);
  const [schedules, seen, { rows: follow }] = await Promise.all([
    seasonSchedules([seasonId]),
    seenThrough(user.id, seasonId),
    pool.query(
      `SELECT following, private, COALESCE(keep_up, 'off') AS keep_up, not_yet, results, COALESCE(watch_only, false) AS watch_only,
              EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} WHERE m.user_id = $1 AND ss.id = $2) AS plays
         FROM (SELECT 1) one LEFT JOIN show_follows f ON f.user_id = $1 AND f.season_id = $2`,
      [user.id, seasonId]
    ),
  ]);
  // (One you've said is out on its day, before anybody could say so, is out for you: said-out.ts.)
  const schedule = await seasonFor(user.id, seasonId, schedules.get(seasonId), seen);

  let people = null;
  if (couchId) {
    const members = (await couchMembers([couchId])).get(couchId) ?? [];
    const [follows, players] = await Promise.all([followsOf(user.id, members.map((m) => m.userId)), playersOf(gamesHere.map((g) => g.leagueId))]);
    people = members.map((m) => ({
      userId: m.userId,
      name: m.name,
      role: m.role,
      watching: follows.some((f) => f.userId === m.userId && f.seasonId === seasonId && f.following && (!f.private || m.userId === user.id)),
      // How far they are, where they share it (never your own here: that's `you`).
      seen: m.userId === user.id ? null : (follows.find((f) => f.userId === m.userId && f.seasonId === seasonId && f.following && !f.private)?.seen ?? null),
      playing: gamesHere.filter((g) => players.get(g.leagueId)?.includes(m.userId)).map((g) => g.leagueId),
    }));
  }

  const now = new Date();
  // What people go by, with whoever's come in partway that you've got to (the header has only those there from the start: show-space.ts).
  const comers = header.show.kind === "sport" ? [] : await comersOf(seasonId);
  const later = new Set(toCome(comers, seen));
  const came = comers.filter((c) => c.goesBy && !later.has(c)).map((c) => [c.name, c.goesBy as string]);
  return NextResponse.json({
    ...header,
    ...(came.length ? { called: { ...header.called, ...Object.fromEntries(came) } } : {}),
    couchId,
    you: {
      following: follow[0]?.following ?? false,
      private: follow[0]?.private ?? false,
      // You play this season (any couch, or solo): where you are moves with your games' reveals (step 10's Where you are).
      plays: !!follow[0]?.plays,
      // null: they see results straight away (spoiler protection off in Account settings).
      seenThrough: Number.isFinite(seen) ? seen : null,
      // How where you are keeps up (keep-up.ts; off on a season you play), and Live's "Seen it?" episode when there's one.
      keepUp: follow[0]?.plays ? "off" : follow[0]?.keep_up,
      // "Not yet": Live's answer on a show you watch, the behind question's on one you play (behind-ask.tsx).
      notYet: follow[0]?.not_yet ?? null,
      // "Just watching": its page doesn't ask you to play (tonight/coming.tsx).
      watchOnly: !!follow[0]?.watch_only,
      // When results show on this season, set on its settings page (settings Round 2, A7): "wait", "now", or null for your default.
      results: (follow[0]?.results as "wait" | "now" | null) ?? null,
      seenIt:
        follow[0]?.plays || !Number.isFinite(seen)
          ? null
          : seenItAsk({ keepUp: follow[0]?.keep_up, seen, notYet: follow[0]?.not_yet ?? null }, latestEnded(schedule, new Date())),
    },
    schedule: schedule
      ? {
          release: schedule.release,
          dropAt: schedule.dropAt,
          airTz: schedule.airTz,
          upNext: ((u) => (u ? titledFor(u, seen) : null))(onNow(schedule, now)),
          latestAired: latestAired(schedule, now),
          // How far you may say you've watched, where that's further: its day has begun, and nobody has said its hour.
          ...begunOf(schedule, now),
          // Titles only for what you've seen (step 10: a listing's title can give an episode away).
          episodes: schedule.episodes.map((e) => titledFor(e, seen)),
        }
      : null,
    // (Whose couch a game's on isn't a guest's to be told: show-space.ts couchShown.)
    games: gamesHere.map(({ guest, ...g }) => ({ ...g, ...couchShown({ couchId: g.couchId, guest }) })),
    people,
  });
});
