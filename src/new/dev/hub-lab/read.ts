// The hub lab's own read (local development only: docs/design-round/hub-i-shape.md): what today's hub read doesn't say yet and the three
// directions need, by the app's own rules. Built plain, one small query a part, so the paper can price each: what a real hub would carry.
//   last     each friend's newest move, on which show and when (show_follows.updated_at: a column more on the home read's follows)
//   bits     what they said lately (folded past where you are: the hub's feed reads these rows today) and their episode GIFs, only on
//            episodes you've seen
//   sealed   how many of those wait at an episode you haven't reached: a count and whose, never a word
//   stats    one stat a show, at your mark (the season's stats; a real hub keeps it with the season's card, once a mark)
//   sport    your team's last game and its next (sports_events), for someone who follows one
import { pool } from "@/lib/server/db";
import { switchOn } from "@/lib/server/guard";
import type { SessionUser } from "@/lib/server/auth-helpers";
import { seasonStats, type SeasonStats } from "@/lib/server/season-stats";

export interface Bit {
  userId: string;
  seasonId: string;
  episode: number;
  /** When it was said; "" for an episode's GIF (it's kept by episode, not by time). */
  at: string;
  text?: string;
  gif?: { url: string; w: number; h: number; title: string };
}

export interface StatPick {
  seasonId: string;
  key: string;
  name: string;
  /** Who leads it, their photo, how many, and the next best's. */
  who: string;
  photo: string | null;
  n: number;
  unit: string;
  second: { who: string; n: number } | null;
  out: boolean;
  won: boolean;
  through: number;
  /** Each episode's count, from 1 to your mark. */
  per: number[];
  /** How far it stands out (pickOf): the page leads with the highest. */
  score: number;
}

interface Side {
  id: string;
  name: string;
  abbr: string;
  score: number | null;
}

export interface Game {
  at: string;
  state: string;
  away: Side;
  home: Side;
}

export interface Sealed {
  userId: string;
  seasonId: string;
  episode: number;
  n: number;
}

export interface HubExtra {
  now: string;
  last: Record<string, { seasonId: string; seen: number; at: string }>;
  bits: Bit[];
  sealed: Sealed[];
  /** Who hides where they are: never placed, never "waiting" anywhere. */
  hidden: string[];
  stats: StatPick[];
  /** Your shows' and the couch's airings from eight days back to nine on, and each one's next after that: when, never a title. */
  airs: { seasonId: string; episode: number; at: string }[];
  sport: { fan: boolean; last: Game | null; next: Game | null };
}

const nick = (n: string) => n.split(" ").slice(-1)[0];
const TEAM = "6";

export async function hubExtra(user: SessionUser, couchId: string, opts: { fan: boolean }): Promise<HubExtra> {
  const now = new Date();
  const { rows: mine } = await pool.query<{ season_id: string; seen_through: number; kind: string }>(
    "SELECT f.season_id, f.seen_through, s.kind FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 AND f.following",
    [user.id]
  );
  const mark = new Map(mine.filter((r) => r.kind !== "sport").map((r) => [r.season_id, r.seen_through]));
  const [last, said, gifs, off, airs] = await Promise.all([
    pool.query(
      `SELECT DISTINCT ON (f.user_id) f.user_id, f.season_id, f.seen_through, f.updated_at
         FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
        WHERE f.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $1) AND f.following AND NOT f.private AND s.kind <> 'sport' AND f.seen_through > 0
          AND (f.user_id = $2 OR ${switchOn("where", "f.user_id")})
        ORDER BY f.user_id, f.updated_at DESC`,
      [couchId, user.id]
    ),
    pool.query("SELECT user_id, season_id, author_seen, text, gif, created_at FROM chat_messages WHERE couch_id = $1 AND season_id IS NOT NULL AND type = 'message' ORDER BY created_at DESC LIMIT 40", [couchId]),
    pool.query("SELECT user_id, season_id, episode, gif FROM episode_gifs WHERE user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $1)", [couchId]),
    pool.query(`SELECT m.user_id FROM couch_members m WHERE m.couch_id = $1 AND NOT (${switchOn("where", "m.user_id")})`, [couchId]),
    pool.query(
      `SELECT e.season_id, e.number, e.air_at FROM season_episodes e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id
        WHERE s.kind <> 'sport' AND e.season_id IN (SELECT season_id FROM show_follows WHERE following AND NOT private AND user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $1))
          AND e.air_at > $2::timestamptz - interval '8 days'
        ORDER BY e.air_at LIMIT 80`,
      [couchId, now]
    ),
  ]);
  const hidden = off.rows.map((r) => r.user_id as string);
  const bits: Bit[] = [];
  const waiting = new Map<string, Sealed>();
  const add = (b: Bit) => {
    const at = mark.get(b.seasonId);
    if (at === undefined) return;
    if (b.episode <= at || b.userId === user.id) return void bits.push(b);
    if (hidden.includes(b.userId)) return;
    const k = `${b.userId}|${b.seasonId}|${b.episode}`;
    waiting.set(k, { userId: b.userId, seasonId: b.seasonId, episode: b.episode, n: (waiting.get(k)?.n ?? 0) + 1 });
  };
  for (const m of said.rows) add({ userId: m.user_id, seasonId: m.season_id, episode: m.author_seen ?? 0, at: new Date(m.created_at).toISOString(), ...(m.gif ? { gif: m.gif } : { text: m.text }) });
  for (const g of gifs.rows) add({ userId: g.user_id, seasonId: g.season_id, episode: g.episode, at: "", gif: g.gif });
  const read = await Promise.all(
    [...mark].filter(([, seen]) => seen > 0).map(([id]) =>
      seasonStats(user, id, couchId, {})
        .then((d) => pickOf(id, d))
        .catch(() => null)
    )
  );
  return {
    now: now.toISOString(),
    last: Object.fromEntries(last.rows.map((r) => [r.user_id, { seasonId: r.season_id, seen: r.seen_through, at: new Date(r.updated_at).toISOString() }])),
    bits: bits.sort((a, b) => b.at.localeCompare(a.at)),
    sealed: [...waiting.values()],
    hidden,
    airs: airs.rows.map((r) => ({ seasonId: r.season_id, episode: r.number, at: new Date(r.air_at).toISOString() })),
    stats: read.filter((x): x is StatPick => !!x),
    sport: opts.fan ? { fan: true, ...(await games(now)) } : { fan: false, last: null, next: null },
  };
}

/** What people call them: the season's word, a name billed in quotes (Victoria “Tori” Deal), else their first. */
const callOf = (c: { name: string; first: string; goesBy?: string }) => c.goesBy ?? /[“"]([^”"]+)[”"]/.exec(c.name)?.[1] ?? c.first;

/** The one stat a season leads with: a clear leader (well ahead of the next), a thing few people have before a common one; never points. */
function pickOf(seasonId: string, d: SeasonStats): StatPick | null {
  const boards = d.stats
    .filter((s) => s.key !== "points" && !s.amount)
    .map((s) => ({ s, rows: d.cast.map((c) => ({ c, n: c.counts[s.key] ?? 0 })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n) }))
    .filter((b) => b.rows.length > 1 && b.rows[0].n >= 3 && b.rows[0].n > b.rows[1].n)
    .map((b) => {
      const [a, z] = b.rows;
      const inIt = a.c.out === null || !!a.c.finish;
      return { ...b, score: ((a.n - z.n) / a.n) * Math.log2(1 + a.n) * (1 + 1 / b.rows.length) * (inIt ? 1.15 : 0.7) };
    })
    .sort((a, b) => b.score - a.score);
  const top = boards[0];
  if (!top) return null;
  const { c, n } = top.rows[0];
  const next = top.rows[1];
  const per = Array.from({ length: d.through }, (_, i) => c.events.filter((e) => e[0] === i + 1 && e[1] === top.s.key).reduce((t, e) => t + (e[3] || 1), 0));
  return {
    seasonId,
    key: top.s.key,
    name: top.s.name,
    who: callOf(c),
    photo: c.photo,
    n,
    unit: top.s.unit,
    second: { who: callOf(next.c), n: next.n },
    out: c.out !== null && !c.finish,
    won: c.finish === "won",
    through: d.through,
    per,
    score: top.score,
  };
}

async function games(now: Date): Promise<{ last: Game | null; next: Game | null }> {
  const { rows } = await pool.query("SELECT starts_at, state, teams FROM sports_events WHERE league = 'football/nfl' AND provider = 'zt-hi' AND teams @> $1::jsonb ORDER BY starts_at", [JSON.stringify([{ id: TEAM }])]);
  const of = (r: (typeof rows)[number]): Game => {
    const side = (home: boolean): Side => {
      const t = r.teams.find((x: { home: boolean }) => x.home === home);
      return { id: t.id, name: nick(t.name), abbr: t.abbreviation, score: r.state === "post" ? t.score : null };
    };
    return { at: new Date(r.starts_at).toISOString(), state: r.state, away: side(false), home: side(true) };
  };
  const done = rows.filter((r) => r.state === "post").map(of);
  const ahead = rows.filter((r) => r.state !== "post" && new Date(r.starts_at).getTime() > now.getTime() - 5 * 3600_000).map(of);
  return { last: done[done.length - 1] ?? null, next: ahead[0] ?? null };
}
