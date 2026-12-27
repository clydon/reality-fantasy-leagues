import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { switchOn } from "./guard";
import { easternDay } from "@/lib/game/tv-listings";
import { keptPrefix, sportsProviders } from "./sports";
import { keptDay } from "./sports/cache";
import { SportsUnavailable, type SportsProvider } from "./sports/types";
import { JUST_ME, ONLY_IN, OUT } from "./sports/watching";
import { couchOnNow } from "./watch-along";
import { seasonTail } from "@/lib/game/season-name.js";

// Who on the couch is watching something right now (docs/design-round/couch-quiet-journey.md; the user, 2026-12-06: "we can always
// mention 'User_X is currently watching' if they are watching live (or at own pace) any show or sport"). The one piece of sports
// activity the couch's feed carries. Presence only: what they're watching and whether it's live, never a score or a moment.
//   a show: an open watch along (watch-along.ts couchOnNow: someone sharing When I'm watching, its clock seen in the last 45 s);
//   a game: an I'm watching mark (sports/watching.ts) in the last 5 hours on a game not over, or the live view open on it (sports_places,
//           its place saved in the last 20 minutes; mode "synced" is behind live: their own pace).
// Only couch members who share When I'm watching, and haven't the couch's switch off on it (Just me: sports/watching.ts); never you.

export interface WatchingNow {
  userId: string;
  name: string;
  kind: "show" | "sport";
  /** What they're watching: "ZT Survivor 51 · Ep 6", "Bills at Chiefs". */
  what: string;
  /** Live (the airing, or the game live); else at their own pace. */
  live: boolean;
  /** A show's season (it opens its Tonight); a game's league, event and home team (it opens the game's sheet: the user took the
   *  recommendation, 2026-12-06). */
  seasonId?: string;
  league?: string;
  game?: string;
  team?: string | null;
}

const plain = (s: string) => s.replace(/^The /, "").replace(/\s*\([^)]*\)\s*$/, "");
/** "Kansas City Chiefs" as people say it ("Chiefs"): the provider's short name, else its last word. */
const nickOf = (name: string, nicks: Map<string, string>, id: string) => nicks.get(id) ?? name.split(" ").slice(-1)[0] ?? name;

export async function watchingNow(user: SessionUser, couchId: string, providers: SportsProvider[] = sportsProviders()): Promise<WatchingNow[]> {
  const [shows, { rows: sports }] = await Promise.all([
    couchOnNow(user, couchId).then((r) => r.now).catch(() => []),
    pool.query(
      `SELECT DISTINCT ON (x.user_id) x.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, x.league, x.game_id, x.live,
              e.teams, e.name AS event_name
         FROM (
           SELECT w.user_id, w.league, w.game_id, true AS live, w.created_at AS at FROM sports_watching w
            WHERE w.couch_id = $1 AND w.created_at > now() - interval '5 hours' AND NOT ${ONLY_IN}
           UNION ALL
           SELECT p.user_id, p.league, p.game_id, COALESCE(p.place->>'mode', 'live') = 'live' AS live, p.updated_at AS at FROM sports_places p
            WHERE p.updated_at > now() - interval '20 minutes' AND NOT ${OUT}
         ) x
         JOIN "user" u ON u.id = x.user_id
         LEFT JOIN LATERAL (SELECT se.teams, se.name FROM season_events se WHERE se.league = x.league AND se.event_id = x.game_id LIMIT 1) e ON true
         LEFT JOIN sports_events f ON f.league = x.league AND f.event_id = x.game_id
        WHERE x.user_id <> $2 AND x.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $1)
          AND ${switchOn("now", "x.user_id")}
          AND NOT ${JUST_ME("x.user_id", "x.game_id")}
          -- A game that's over isn't watched live any more (someone behind it still is).
          AND NOT (x.live AND COALESCE(f.state, '') = 'post')
        ORDER BY x.user_id, x.at DESC`,
      [couchId, user.id]
    ),
  ]);
  // The teams' short names from each league's team list (cached by the provider; an outage falls back to the last word), by its league: a
  // team's id is its league's own (sports/game-names.ts).
  const nicks = new Map<string, string>();
  for (const league of new Set(sports.map((r) => r.league as string))) {
    for (const p of providers)
      try {
        for (const t of (await p.teams(league))?.teams ?? []) if (t.also[0]) nicks.set(`${league}|${t.id}`, t.also[0]);
      } catch (e) {
        if (!(e instanceof SportsUnavailable)) console.error("[watching-now] team names:", e);
      }
  }
  // A game no season here has (someone's own team's, watched from its page) goes by the league's own day, as someone's screen last read it.
  for (const r of sports.filter((x) => !x.event_name)) {
    for (const n of [0, -1]) {
      const e = (await keptDay(r.league, easternDay(new Date(), n), { prefix: keptPrefix() }).catch(() => null))?.find((x) => x.id === r.game_id);
      if (e) Object.assign(r, { event_name: e.name, teams: e.competitors.flatMap((c) => (c.team ? [{ id: c.team.id, name: c.team.name }] : [])) });
      if (e) break;
    }
  }
  const out: WatchingNow[] = [];
  const seen = new Set<string>();
  for (const s of shows) {
    if (seen.has(s.userId)) continue;
    seen.add(s.userId);
    const h = s.header;
    out.push({
      userId: s.userId,
      name: s.name,
      kind: "show",
      what: `${plain(h.show.name)}${seasonTail(h)} · Ep ${s.episode}`,
      // The live airing, watched live; a stream or a recording is their own pace.
      live: s.live && s.mode === "live",
      seasonId: s.seasonId,
    });
  }
  for (const r of sports) {
    if (seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    const teams = (Array.isArray(r.teams) ? r.teams : []) as { id?: unknown; name?: unknown }[];
    // In the order the game's own name gives them ("Buffalo Bills at Kansas City Chiefs"): a provider lists its sides home first.
    const name = String(r.event_name ?? "");
    const at = (t: { name?: unknown }) => (name.indexOf(String(t.name ?? "")) + 1 || 999);
    const sides = [...teams].sort((a, b) => at(a) - at(b));
    const names = sides.map((t) => nickOf(String(t.name ?? ""), nicks, `${r.league}|${t.id ?? ""}`));
    const what = names.length === 2 && names.every(Boolean) ? `${names[0]} at ${names[1]}` : name || "a game";
    const team = sides.length === 2 && sides[1].id != null ? String(sides[1].id) : null;
    out.push({ userId: r.user_id, name: r.name, kind: "sport", what, live: !!r.live, league: r.league, game: r.game_id, team });
  }
  return out;
}
