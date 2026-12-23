// The hub stage's own read (local development only: docs/design-round/hub-j-shape.md, round 3): the hub lab's (../hub-lab/read.ts: words
// and GIFs up to your mark, what's sealed past it, a stat a show), and what round 3 draws beside it:
//   recent   each friend's newest moves, a show each, this last week (the follows the home read makes, with their time)
//   cuts     a show's figure cut out of its own backdrop (scripts/dev-test/hub-j-cutouts.py, in public/test-art/: never committed), and
//            where it stands in the picture, so a title can go behind it
//   sport    your team's real game and the rest of its league's week, as they stood that minute (scripts/dev-test/hub-j-sports.js)
import fs from "node:fs";
import path from "node:path";
import { pool } from "@/lib/server/db";
import { switchOn } from "@/lib/server/guard";
import type { SessionUser } from "@/lib/server/auth-helpers";
import { seasonStats } from "@/lib/server/season-stats";
import { hubExtra, type HubExtra } from "../hub-lab/read";

export interface Side {
  id: string;
  name: string;
  abbr: string;
  color: string;
  alt: string;
  logo: string;
  score: number | null;
  record?: string;
}
export interface TeamGame {
  id: string;
  at: string;
  network: string | null;
  /** The city, where neither team is at home. */
  place: string | null;
  state: "pre" | "in" | "post";
  clock: string | null;
  away: Side;
  home: Side;
  line?: string | null;
  /** Once it's over: the one after it. */
  next?: { at: string; home: boolean; name: string } | null;
  /** The next score after this minute, for the lab to play as it happens. */
  then: { away: number; home: number; clock: string; what: string; team: "away" | "home" } | null;
}
export interface Sport {
  team: string;
  mine: TeamGame;
  league: { name: string; week: number; games: TeamGame[] };
  /** You follow the team; the others who do; who's watching it now. */
  you: boolean;
  fans: string[];
  watching: string[];
}
export interface Cut {
  src: string;
  /** The figure's middle across and its top, as shares of the picture. */
  x: number;
  top: number;
  /** The whole cast, not one person: a title goes in front of it, clear of the faces. */
  crowd: boolean;
  /** The share of the name the figure would hide. */
  cover: number;
  /** The picture without the figure, for what's behind it. */
  far: string;
}
export interface StageExtra extends HubExtra {
  recent: { userId: string; seasonId: string; seen: number; at: string }[];
  cuts: Record<string, Cut>;
  team: Sport | null;
  surprise: Surprise | null;
  /** When you started each show, and finished it. */
  mine: Record<string, { started: string; finished: string | null; moved: string }>;
}

/** A number worth stopping for: it surprises, or it isn't shown. Someone on your team who's the only one with it, or who leads it alone;
 *  on any show of yours, something only one person has done, just now; else a lead nobody's near. */
export interface Surprise {
  seasonId: string;
  key: string;
  name: string;
  who: string;
  photo: string | null;
  n: number;
  why: string;
  rank: number;
}
async function surprise(user: SessionUser, couchId: string, seasons: string[]): Promise<Surprise | null> {
  const { rows } = await pool.query("SELECT l.state, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND l.slug LIKE 'zt-hi-%'", [user.id]);
  const team = new Set<string>();
  for (const { state, player_id } of rows) {
    const last = [...(state.episodes ?? [])].reverse().find((e: { lineups?: Record<string, string[]> }) => (e.lineups?.[player_id] ?? []).length > 1);
    for (const id of last?.lineups?.[player_id] ?? []) team.add(state.castaways.find((c: { id: string }) => c.id === id)?.name);
  }
  const all: Surprise[] = [];
  for (const id of seasons) {
    const d = await seasonStats(user, id, couchId, {}).catch(() => null);
    if (!d || d.through < 4) continue;
    for (const st of d.stats) {
      if (st.key === "points" || st.amount) continue;
      const rows = d.cast.map((c) => ({ c, n: c.counts[st.key] ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
      const [a, z] = rows;
      if (!a || (z && z.n === a.n)) continue;
      const mine = team.has(a.c.name);
      const only = rows.length === 1;
      const lately = a.c.events.some((e) => e[0] >= d.through - 1 && e[1] === st.key);
      // Small counts don't stop anyone, however rare.
      const rank = a.n < 3 ? 0 : mine ? 3 : only && lately ? 2 : z && a.n >= 5 && a.n >= 2 * z.n ? 1 : 0;
      if (!rank) continue;
      const who = a.c.goesBy ?? a.c.first;
      const next = z ? `Next is ${z.c.goesBy ?? z.c.first} with ${z.n}` : "Nobody else has";
      all.push({ seasonId: id, key: st.key, name: st.name, who, photo: a.c.photo, n: a.n, why: mine ? `They're on your team. ${next}` : next, rank: rank + a.n / 100 });
    }
  }
  return all.sort((a, b) => b.rank - a.rank)[0] ?? null;
}

const json = <T,>(f: string): T | null => {
  try {
    return JSON.parse(fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), f), "utf8")) as T;
  } catch {
    return null;
  }
};

export async function stageExtra(user: SessionUser, couchId: string): Promise<StageExtra> {
  const [base, recent, slugs, mine] = await Promise.all([
    hubExtra(user, couchId, { fan: false }),
    pool.query(
      `SELECT f.user_id, f.season_id, f.seen_through, f.updated_at
         FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
        WHERE f.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $1) AND f.user_id <> $2 AND f.following AND NOT f.private
          AND s.kind <> 'sport' AND f.seen_through > 0 AND f.updated_at > $3::timestamptz - interval '7 days' AND ${switchOn("where", "f.user_id")}
        ORDER BY f.updated_at DESC LIMIT 24`,
      [couchId, user.id, new Date()]
    ),
    pool.query("SELECT ss.id, s.slug FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE 'zt-hi-%'"),
    pool.query("SELECT season_id, created_at, finished_at, updated_at FROM show_follows WHERE user_id = $1 AND following", [user.id]),
  ]);
  const cuts = json<Record<string, Cut>>("public/test-art/hub-j/cuts.json") ?? {};
  const world = json<{ stage: string; users: Record<string, string>; fans: string[]; watchingTeam: string | null }>(".ui-atlas/hub-i/world.json");
  const s = world ? (json<Record<string, Pick<Sport, "team" | "mine" | "league">>>(".ui-atlas/hub-j/sports.json") ?? {})[world.stage] : undefined;
  const fans = world ? world.fans.map((w) => world.users[w]).filter(Boolean) : [];
  return {
    ...base,
    surprise: await surprise(user, couchId, mine.rows.map((x) => x.season_id)),
    mine: Object.fromEntries(mine.rows.map((r) => [r.season_id, { started: new Date(r.created_at).toISOString(), finished: r.finished_at ? new Date(r.finished_at).toISOString() : null, moved: new Date(r.updated_at).toISOString() }])),
    recent: recent.rows.map((r) => ({ userId: r.user_id, seasonId: r.season_id, seen: r.seen_through, at: new Date(r.updated_at).toISOString() })),
    cuts: Object.fromEntries(slugs.rows.map((r) => [r.id, cuts[String(r.slug).replace("zt-hi-", "")]]).filter((x) => x[1])),
    team: world && s ? { ...s, you: fans.includes(user.id), fans: fans.filter((f) => f !== user.id), watching: world.watchingTeam ? [world.users[world.watchingTeam]] : [] } : null,
  };
}
