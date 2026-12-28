import { deviceName } from "@/lib/device-name";
import { SEASON_NAME_SQL } from "@/lib/game/season-name.js";
import { sportsGameName } from "@/lib/sports/play-name";
import { stepSaid, VISIT_GAP_MS, visitsOf, type Did, type Names, type Visit } from "@/lib/visits";
import { cameSaid } from "@/lib/new-account";
import { placeSaid, type About, type Place } from "@/lib/whereabouts";
import { howTheyCame } from "./new-accounts";
import { ABOUT } from "./whereabouts";
import type { SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { PERSON_NAME_SQL } from "./person-name";
import { inChat, inNight, quickOf } from "./said";
import { flushSteps } from "./visits";

// What they've been doing (docs/RELEASE-ARRIVALS.md): somebody's last thirty days on the desk, by visit, a time and one plain line each; and who's
// here now, first on the desk's People. Site admins alone (the routes ask requireDesk).
//
// The pages they opened and the moves a game keeps no time for are user_steps (visits.ts); everything else is read where it's kept already.
// Whoever reads it plays in the same games and may be behind on the same shows, so ACTS takes times, a season, a game and an episode's number and
// nothing more: never an answer, a claim, a bet, a role, a result, or a word anybody wrote. A pick, a lineup, a claim and a draft pick all say "Saved
// a pick", so which kind it was gives nothing away. Two things are left out whole: a note left for a friend (its module promises nobody else
// hears there is one: episode-notes.ts) and a sport's season moving on, which the app does by itself. And what they do on an episode by themselves, on no
// couch, is said without which show (src/new/just-me.ts: "Nobody can see you").

const DAYS = 30;
/** The most lines a read takes, newest first. */
const MOST = 1500;
/** Heard from this lately is here now (an open page is stamped once a minute). */
const HERE_MS = 5 * 60_000;

/** They started the couch `c` themselves: on it as it was made. */
const THEIR_COUCH = "(c.created_by IS NOT DISTINCT FROM $1 AND m.joined_at < c.created_at + interval '1 minute')";
/** Everything kept with its time: what, when, the season or game it was in, an episode's number, and whether somebody else could have done it for
 *  them (`maybe`). $1: who; $2: since when. */
const ACTS = `
  SELECT 'seen' AS what, f.seen_at AS at, f.season_id AS season, NULL::uuid AS game, f.seen_through AS n, false AS maybe, NULL::text AS agent
    FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 AND s.kind IS DISTINCT FROM 'sport'
  UNION ALL SELECT 'added', created_at, season_id, NULL, NULL, true, NULL FROM show_follows WHERE user_id = $1 AND following
  UNION ALL SELECT 'started', created_at, NULL, id, NULL, false, NULL FROM leagues WHERE created_by = $1 AND stage_of IS NULL
  UNION ALL SELECT 'joined', m.created_at, NULL, m.league_id, NULL, true, NULL FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.created_by IS DISTINCT FROM $1 AND l.stage_of IS NULL
  UNION ALL SELECT 'pick', created_at, NULL, league_id, NULL, false, NULL FROM game_answers WHERE answered_by = $1
  UNION ALL SELECT 'pick', updated_at, NULL, league_id, NULL, false, NULL FROM game_answers WHERE answered_by = $1
  UNION ALL SELECT 'pick', updated_at, NULL, league_id, NULL, false, NULL FROM waiver_claims WHERE updated_by = $1
  UNION ALL SELECT 'ran', created_at, NULL, league_id, NULL, false, NULL FROM league_changes WHERE user_id = $1
  UNION ALL SELECT 'call', updated_at, season_id, NULL, NULL, false, NULL FROM episode_calls WHERE user_id = $1
  UNION ALL SELECT 'call', a.answered_at, c.season_id, NULL, NULL, false, NULL FROM show_call_answers a JOIN show_calls c ON c.id = a.call_id WHERE a.user_id = $1 AND c.couch_id IS NOT NULL
  UNION ALL SELECT 'call', a.answered_at, NULL, NULL, NULL, false, NULL FROM show_call_answers a JOIN show_calls c ON c.id = a.call_id WHERE a.user_id = $1 AND c.couch_id IS NULL
  UNION ALL SELECT 'call', answered_at, NULL, NULL, NULL, false, NULL FROM midgame_call_answers WHERE user_id = $1
  UNION ALL SELECT 'chat', created_at, NULL, NULL, NULL, false, NULL FROM chat_messages WHERE user_id = $1 AND type = 'message' AND ${inChat("chat_messages")}
  UNION ALL SELECT 'reacted', created_at, NULL, NULL, NULL, false, NULL FROM chat_reactions WHERE user_id = $1
  UNION ALL SELECT 'poll', created_at, NULL, NULL, NULL, false, NULL FROM couch_polls WHERE created_by = $1
  UNION ALL SELECT 'vote', voted_at, NULL, NULL, NULL, false, NULL FROM couch_poll_votes WHERE user_id = $1
  UNION ALL SELECT 'gif', updated_at, season_id, NULL, episode, false, NULL FROM episode_gifs WHERE user_id = $1
  UNION ALL SELECT 'plan', created_at, season_id, NULL, NULL, false, NULL FROM watch_plans WHERE created_by = $1
  UNION ALL SELECT 'watch', p.joined_at, s.season_id, NULL, NULL, false, NULL FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id WHERE p.user_id = $1 AND s.couch_id IS NOT NULL
  UNION ALL SELECT 'watch', p.joined_at, NULL, NULL, NULL, false, NULL FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id WHERE p.user_id = $1 AND s.couch_id IS NULL
  UNION ALL SELECT 'live', created_at, season_id, NULL, NULL, false, NULL FROM chat_messages WHERE user_id = $1 AND ${inNight("chat_messages")} AND couch_id IS NOT NULL
  UNION ALL SELECT 'live', created_at, NULL, NULL, NULL, false, NULL FROM chat_messages WHERE user_id = $1 AND ${inNight("chat_messages")} AND couch_id IS NULL
  UNION ALL SELECT 'live', created_at, season_id, NULL, NULL, false, NULL FROM watch_reactions WHERE user_id = $1 AND ${quickOf("watch_reactions")} AND couch_id IS NOT NULL
  UNION ALL SELECT 'live', created_at, NULL, NULL, NULL, false, NULL FROM watch_reactions WHERE user_id = $1 AND ${quickOf("watch_reactions")} AND couch_id IS NULL
  UNION ALL SELECT 'trivia', played_at, NULL, NULL, NULL, false, NULL FROM trivia_plays WHERE user_id = $1
  UNION ALL SELECT 'flag', created_at, season_id, NULL, NULL, false, NULL FROM fact_disputes WHERE user_id = $1
  UNION ALL SELECT 'opinion', answered_at, season_id, NULL, NULL, false, NULL FROM result_opinions WHERE asked_of = $1
  UNION ALL SELECT 'score', shown_at, NULL, NULL, NULL, false, NULL FROM sports_shown WHERE user_id = $1
  UNION ALL SELECT 'report', created_at, NULL, NULL, NULL, false, NULL FROM issue_reports WHERE user_id = $1
  UNION ALL SELECT 'couch', m.joined_at, NULL, NULL, NULL, true, NULL FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1 AND NOT ${THEIR_COUCH}
  UNION ALL SELECT 'ownCouch', m.joined_at, NULL, NULL, NULL, true, NULL FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1 AND ${THEIR_COUCH}
  UNION ALL SELECT 'signin', "createdAt", NULL, NULL, NULL, false, "userAgent" FROM session WHERE "userId" = $1 AND "impersonatedBy" IS NULL
  UNION ALL SELECT 'account', "createdAt", NULL, NULL, NULL, false, NULL FROM "user" WHERE id = $1`;

interface Act {
  what: string;
  at: Date;
  season: string | null;
  game: string | null;
  n: number | null;
  maybe: boolean;
  agent: string | null;
}

function actSaid(a: Act, names: Names): string {
  const s = a.season ? names.seasons.get(a.season) : null;
  const on = s ? ` on ${s.name}` : "";
  const of = s ? ` of ${s.name}` : "";
  const ep = `${s?.episode || "Episode"} ${a.n}`;
  const game = (a.game && names.games.get(a.game)) || "a game that's gone";
  switch (a.what) {
    case "seen":
      return a.n ? `Said they've seen ${ep}${of}` : `Said where they are${on}`;
    case "added":
      return `Added ${s?.name ?? "a show"}`;
    case "started":
      return `Started ${game}`;
    case "joined":
      return `Joined ${game}`;
    case "pick":
      return `Saved a pick in ${game}`;
    case "ran":
      return `Changed something in ${game}`;
    case "call":
      return `Answered a call${on}`;
    case "chat":
      return "Wrote in the couch chat";
    case "reacted":
      return "Reacted in the couch chat";
    case "poll":
      return "Started a poll";
    case "vote":
      return "Voted in a poll";
    case "gif":
      return `Put a GIF on ${ep}${of}`;
    case "plan":
      return `Planned a watch along${on}`;
    case "watch":
      return `Opened a watch along${on}`;
    case "live":
      return `Reacted in a watch along${on}`;
    case "trivia":
      return "Played trivia";
    case "flag":
      return `Flagged a result${on}`;
    case "opinion":
      return `Gave a second opinion${on}`;
    case "score":
      return "Looked at a score";
    case "report":
      return "Reported a problem";
    case "ownCouch":
      return "Started a couch";
    case "couch":
      return "Joined a couch";
    case "signin":
      return "Signed in";
    default:
      return "Made an account";
  }
}

/** The names these steps and acts are said with: seasons and games, two reads side by side. */
async function namesFor(seasons: string[], games: string[]): Promise<Names> {
  const [{ rows: ss }, { rows: gs }] = await Promise.all([
    seasons.length
      ? pool.query(
          `SELECT ss.id, COALESCE(${SEASON_NAME_SQL}, s.name) AS name, s.castaway_term AS castaway, s.castaway_plural AS people, s.episode_term AS episode
             FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = ANY($1::uuid[])`,
          [seasons]
        )
      : { rows: [] },
    games.length ? pool.query("SELECT l.id, l.name, EXISTS (SELECT 1 FROM shows s WHERE s.slug = l.settings->>'showId' AND s.kind = 'sport') AS sport FROM leagues l WHERE l.id = ANY($1::uuid[])", [games]) : { rows: [] },
  ]);
  return {
    seasons: new Map(ss.map((r) => [r.id as string, { name: (r.name as string).replace(/\s*\([^)]*\)/, ""), castaway: r.castaway, people: r.people, episode: r.episode }])),
    // A sport's game by the one name every list gives it, as a push has it (push-events.ts).
    games: new Map(gs.map((r) => [r.id as string, r.sport ? sportsGameName({ name: r.name, on: / · (.+)$/.test(r.name) ? { what: r.name.replace(/^.* · /, "") } : null }) : (r.name as string)])),
  };
}

const idsIn = (steps: string[]) => {
  const seasons = new Set<string>();
  const games = new Set<string>();
  for (const s of steps) {
    if (s.startsWith("move:")) games.add(s.slice(5));
    else if (s.startsWith("/show/")) {
      const [, id, at, n] = s.split("/").filter(Boolean);
      seasons.add(id);
      if (at === "game" && n) games.add(n);
    }
  }
  return { seasons, games };
};

export interface PersonVisits {
  id: string;
  name: string;
  colour: string | null;
  you: boolean;
  here: boolean;
  /** Roughly where they are and what they're on, and how they came (whereabouts.ts). */
  about: About | null;
  came: string | null;
  /** Newest first; and where each was from, where their phone said. */
  visits: (Visit & { place: string | null })[];
  days: number;
}

/** Somebody's visits (GET /api/desk/people/[id]/visits). */
export async function deskVisits(user: SessionUser, id: string): Promise<PersonVisits> {
  // Where they are this minute, too: a tap on the alert comes seconds after they did.
  await flushSteps();
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const [{ rows: who }, { rows: steps }, { rows: acts }, { rows: hours }, { rows: said }, how] = await Promise.all([
    pool.query(
      `SELECT u.id, ${PERSON_NAME_SQL("u")} AS name, st.colour, (SELECT x.last_seen_at FROM user_last_seen x WHERE x.user_id = u.id) AS last, (${ABOUT}) AS about
         FROM "user" u LEFT JOIN user_settings st ON st.user_id = u.id WHERE u.id = $1`,
      [id]
    ),
    pool.query(`SELECT at, until, device, step FROM user_steps WHERE user_id = $1 AND at > $2 ORDER BY at DESC LIMIT ${MOST}`, [id, since]),
    pool.query<Act>(`SELECT * FROM (${ACTS}) x WHERE x.at > $2 ORDER BY x.at DESC LIMIT ${MOST}`, [id, since]),
    // The hours an admin was acting as them: what was done in them wasn't theirs.
    pool.query(
      `SELECT a.created_at AS "from", LEAST((a.after->>'until')::timestamptz, (SELECT min(e.created_at) FROM admin_changes e WHERE e.entity = 'person' AND e.entity_id = $1 AND e.action = 'act-end'
                AND e.after->>'sessionId' = a.after->>'sessionId')) AS "to"
         FROM admin_changes a WHERE a.entity = 'person' AND a.entity_id = $1 AND a.action = 'act' AND a.created_at > $2::timestamptz - interval '1 day'`,
      [id, since]
    ),
    pool.query<Place & { at: Date }>("SELECT at, town, region, country FROM visit_about WHERE user_id = $1 AND at > $2 AND country IS NOT NULL ORDER BY at DESC", [id, since]),
    howTheyCame(id),
  ]);
  const p = who[0];
  if (!p) throw new HttpError(404, "Nobody by that id");
  const acted = hours.map((h) => [h.from.getTime(), h.to ? h.to.getTime() : Infinity] as const);
  const theirs = acts.filter((a) => !acted.some(([from, to]) => a.at.getTime() >= from && a.at.getTime() <= to));
  const { seasons, games } = idsIn(steps.map((s) => s.step as string));
  for (const a of theirs) {
    if (a.season) seasons.add(a.season);
    if (a.game) games.add(a.game);
  }
  const names = await namesFor([...seasons], [...games]);
  const did: Did[] = [
    ...steps.map((s) => ({ at: s.at.getTime(), until: s.until.getTime(), device: s.device, text: stepSaid(s.step, names) })),
    ...theirs.map((a) => ({ at: a.at.getTime(), text: actSaid(a, names), device: a.agent ? deviceName(a.agent) : null, maybe: a.maybe })),
  ];
  return {
    id: p.id,
    name: p.name,
    colour: p.colour ?? null,
    you: p.id === user.id,
    here: !!p.last && Date.now() - p.last.getTime() < HERE_MS,
    about: (p.about as About | null) ?? null,
    came: how && cameSaid(how),
    // (Said a moment after they're in: whichever was said while they were here, the latest.)
    visits: visitsOf(did).map((v) => ({ ...v, place: ((s) => (s ? placeSaid(s) : null))(said.find((s) => s.at.getTime() > v.from - VISIT_GAP_MS / 2 && s.at.getTime() < v.to + VISIT_GAP_MS / 2)) })),
    days: DAYS,
  };
}

export interface HereNow {
  id: string;
  name: string;
  colour: string | null;
  /** "Survivor 51, Castaways"; null when nothing's kept yet. */
  on: string | null;
}

/** Everybody here now but you, the latest to do something first (GET /api/desk/people/here). */
export async function deskHere(user: SessionUser): Promise<{ here: HereNow[] }> {
  await flushSteps();
  const { rows } = await pool.query(
    `SELECT u.id, ${PERSON_NAME_SQL("u")} AS name, st.colour, x.step
       FROM user_last_seen l JOIN "user" u ON u.id = l.user_id LEFT JOIN user_settings st ON st.user_id = u.id
       LEFT JOIN LATERAL (SELECT s.step FROM user_steps s WHERE s.user_id = u.id AND s.step LIKE '/%' AND s.until > now() - interval '1 hour' ORDER BY s.at DESC LIMIT 1) x ON true
      WHERE l.last_seen_at > now() - make_interval(secs => $2) AND u.id <> $1 ORDER BY l.last_seen_at DESC, u.id LIMIT 30`,
    [user.id, HERE_MS / 1000]
  );
  const { seasons, games } = idsIn(rows.map((r) => r.step as string | null).filter((s): s is string => !!s));
  const names = await namesFor([...seasons], [...games]);
  return { here: rows.map((r) => ({ id: r.id, name: r.name, colour: r.colour ?? null, on: r.step ? stepSaid(r.step, names) : null })) };
}
