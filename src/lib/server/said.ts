import { foldFor, revealedBy, type AirTime } from "@/lib/game/chat-fold";
import { gameReach, gameReached, heardBy, heldBy, mayRead, nextHeard, type HeldBy, type SaidIn, type SaidLine, type SaidReader } from "@/lib/game/said";
import type { Gif, ReactionKind } from "@/lib/game/watch-along";
import { isReadyQuestion } from "@/lib/hub/questions";
import { agedOut } from "@/lib/sports/hold";
import { seenAt } from "@/lib/sports/moment-read";
import { behindAt, ownMoment } from "@/lib/sports/moment-table";
import { isUuid } from "./auth-helpers";
import { AUTHOR_MARK, REVEAL_SHARED } from "./chat";
import { HttpError, pool } from "./db";
import { followsOpenly, resultsNow, seenThrough, sharesSql, switchOn } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { seasonSchedules } from "./schedule";
import { providersFor } from "./sports";
import { holdWindows } from "./sports/held";
import { clockOf, placeOf } from "./sports/places";
import { requestSports } from "./sports/request-sports";
import { scoresWait } from "./sports/score-switch";

// The one way out for anything anybody typed (docs/PLAN-talk.md, "The one guard"): the only file that may select somebody's `text` or `gif`
// from chat_messages (tests/said-one-reader.test.js says so). It reads the rows, builds who's asking (SaidReader: how far
// they've seen, their clock, whose watch along lines they may hear, the games whose score they're holding) and hands on only the rows
// lib/game/said.ts mayRead lets them read. Everything else in the app counts lines, moves them or deletes them, by id.
//
// One table holds them all since migration 0510, chat_messages: a line says where it was typed (`said_in`), its episode, and its minute when
// there was a clock (said-write.ts writes them). watch_reactions, where a watch along's were kept, holds only the quick reactions nobody's shown.
//
// What's only counted or compared (a version, a badge, who's waiting) is worked out in the database by the same rule said in SQL (Room.waits),
// so a poll stays 32 characters (docs/HOSTING.md). It never decides whose words go out: mayRead does, row by row.

/** A condition on chat_messages (unaliased), its parameters from $n on. */
type Sql = (n: number) => [string, unknown[]];

/** One conversation as one person may have it: a couch's about a show, or its room about a league. */
export interface Room {
  couchId: string;
  /** Which lines are this conversation's: a condition on chat_messages, unaliased, parameters from $1. */
  where: string;
  params: unknown[];
  reader: SaidReader;
  /** The lines that wait for them: mayRead's no, in SQL. */
  waits: Sql;
}

/** SQL: a line typed in a watch along, or its "Note it" (`t`: chat_messages' name in the query). */
export const inNight = (t: string) => `${t}.said_in IN ('watch', 'note')`;
/** SQL: one that wasn't. A show's Chat and Home leave out what's said in a watch along till slice 4 of docs/PLAN-talk.md, when a night is drawn
 *  as one: before that it would turn up there by its date, with nothing said of what it's on. */
export const inChat = (t: string) => `(${t}.said_in IS NULL OR ${t}.said_in NOT IN ('watch', 'note'))`;

/** SQL: a quick reaction, still in watch_reactions (`t`) and shown to nobody since the split; what was typed there is in chat_messages too, and
 *  counted there. */
export const quickOf = (t: string) => `${t}.kind NOT IN ('text', 'note', 'gif')`;

/** What judging a line takes, and never a word of it. */
const JUDGED = `id, user_id, type, created_at, created_at::text AS place, ${AUTHOR_MARK} AS author_seen, episode, at_ms, said_in, sports_league, sports_event, sports_event_at, sports_moment`;
/** A line whole. Only ever selected here. */
const WHOLE = `${JUDGED}, author_name, text, gif, edited_at, sports_event_name, sports_call`;

/** A chat_messages row its reader may read. */
export interface SaidRow {
  id: string;
  user_id: string | null;
  author_name: string;
  type: "message" | "reveal";
  text: string;
  gif: Gif | null;
  created_at: Date;
  edited_at: Date | null;
  /** When it was said to the microsecond, as the database writes it: a place to read on from. */
  place: string;
  author_seen: number | null;
  episode: number | null;
  at_ms: number | null;
  said_in: SaidIn | null;
  sports_league: string | null;
  sports_event: string | null;
  sports_event_at: Date | null;
  sports_event_name: string | null;
  sports_moment: string | null;
  sports_call: string | null;
}
type JudgedRow = Pick<SaidRow, "id" | "user_id" | "type" | "created_at" | "place" | "author_seen" | "episode" | "at_ms" | "said_in" | "sports_league" | "sports_event" | "sports_event_at" | "sports_moment">;

/** A row as the rule reads it. One from before 0510 may say only its game, so the couch is the one it was asked for. */
const lineOf = (r: Omit<JudgedRow, "id" | "place">, couchId: string | null): SaidLine => ({
  user_id: r.user_id,
  type: r.type,
  created_at: r.created_at,
  author_seen: r.author_seen,
  couch_id: couchId,
  episode: r.episode,
  at_ms: r.at_ms,
  said_in: r.said_in,
  sports_league: r.sports_league,
  sports_event: r.sports_event,
  sports_event_at: r.sports_event_at,
  sports_moment: r.sports_moment,
});

/** The lines that are told of at all: never the app's old result lines, and "riley revealed episode 5" only from someone who shares it. */
const LISTED = (me: string) => `chat_messages.type <> 'system' AND ${REVEAL_SHARED(me)}`;
/** How the couch names somebody: their first name, else their username (person-name.ts, couches.ts couchMembers). */
const NAME = `left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15)`;
/** The couch's people in its own order (couches.ts couchMembers). */
const COUCH_ORDER = "(cm.role = 'owner') DESC, cm.joined_at, cm.user_id";

// ---------- who's asking, on a show ----------

// Air times only change when research or an admin moves them, and the fold only needs to know which episodes have
// started, so a season's are kept a minute per server rather than worked out on every poll.
const AIR_TTL_MS = 60_000;
const airKept = new Map<string, { at: number; episodes: AirTime[] }>();

async function airTimes(seasonId: string): Promise<AirTime[]> {
  const kept = airKept.get(seasonId);
  if (kept && Date.now() - kept.at < AIR_TTL_MS) return kept.episodes;
  const schedule = (await seasonSchedules([seasonId])).get(seasonId);
  const episodes = (schedule?.episodes ?? []).map((e) => ({ number: e.number, airAt: e.airAt }));
  airKept.set(seasonId, { at: Date.now(), episodes });
  return episodes;
}

/** The last episode out on a season, or 0. */
export const lastOut = async (seasonId: string, now = Date.now()): Promise<number> =>
  (await airTimes(seasonId)).reduce((n, e) => (e.airAt && Date.parse(e.airAt) <= now ? Math.max(n, e.number) : n), 0);

/** Somebody at `seen` on a season whose episodes are `episodes`. `here`: on the couch, and in its conversation. */
export const readerAt = (me: string, seen: number, episodes: AirTime[], here = true): SaidReader => ({ me, here, mark: seen, fold: foldFor(episodes, seen, null), shares: () => true });

/**
 * Somebody asking about a season (null: about none, where nothing's held). `asked`: the episode they've asked to have shown through (Chat's
 * "Show them anyway", which goes with slice 4), never past the last one out.
 */
export async function seasonReader(me: string, seasonId: string | null, o: { asked?: number | null; here?: boolean } = {}): Promise<SaidReader> {
  if (!seasonId) return readerAt(me, Infinity, [], o.here);
  const [seen, episodes] = await Promise.all([seenThrough(me, seasonId), airTimes(seasonId)]);
  const reader = readerAt(me, seen, episodes, o.here);
  if (!o.asked || !reader.fold || o.asked < reader.fold.episode) return reader;
  const through = Math.min(o.asked, reader.fold.latest);
  return { ...reader, mark: through, fold: foldFor(episodes, seen, through) };
}

/** A couch's conversation about a show, as somebody may have it: `where` its lines (couch-chat.ts inScope). */
export async function seasonRoom(me: string, s: { couchId: string; seasonId: string; where: string; params: unknown[]; out: boolean }, asked: number | null = null): Promise<Room> {
  const reader = await seasonReader(me, s.seasonId, { asked, here: !s.out });
  const { fold, mark } = reader;
  // lib/game/said.ts mayRead's no to a line of a show's Chat, in SQL: past your mark; and one typed there, or from before 0510, by its old lock
  // too, which is chat-fold.ts isFolded.
  const old = (n: number) => `CASE WHEN ${AUTHOR_MARK} IS NOT NULL THEN ${AUTHOR_MARK} > $${n}::int ELSE COALESCE(chat_messages.created_at >= $${n + 1}::timestamptz, false) END`;
  const waits: Sql = (n) => [
    `(chat_messages.type = 'message' AND chat_messages.user_id IS DISTINCT FROM $${n}
       AND (COALESCE(chat_messages.episode > $${n + 1}::float8, chat_messages.said_in IS NOT NULL)${fold ? ` OR (COALESCE(chat_messages.said_in, 'show') = 'show' AND ${old(n + 2)})` : ""}))`,
    [me, mark, ...(fold ? [fold.mark, fold.from] : [])],
  ];
  return { couchId: s.couchId, where: s.where, params: s.params, reader, waits };
}

// ---------- who's asking, on a sport ----------

// A league's hold window (sports/held.ts), kept here as well: a poll is never made to wait on the sports data. A window only moves on, so one
// that's a few minutes old holds a little more than it need, never less.
const WINDOW_TTL_MS = 2 * 60_000;
const WINDOW_WAIT_MS = 2_000;
/** Not answered: not asked again for this long, however often a room polls. */
const WINDOW_AGAIN_MS = 30_000;
const windows = new Map<string, { at: number; from: number }>();
const windowAsked = new Map<string, number>();

/** When the league's hold window starts (ms), or null when nobody knows: then every game begun is held. */
async function windowFrom(league: string): Promise<number | null> {
  const standIn = requestSports.getStore();
  const key = `${standIn ?? ""}|${league}`;
  const had = windows.get(key);
  if (had && Date.now() - had.at < WINDOW_TTL_MS) return had.from;
  if (Date.now() - (windowAsked.get(key) ?? 0) < WINDOW_AGAIN_MS) return had?.from ?? null;
  windowAsked.set(key, Date.now());
  const read = holdWindows([league], { providers: providersFor(standIn), tag: standIn ?? "" })
    .then((w) => {
      const from = w[league] ? Date.parse(w[league]) : null;
      if (from !== null) windows.set(key, { at: Date.now(), from });
      return from;
    })
    .catch(() => null);
  if (had) return had.from;
  return Promise.race([read, new Promise<null>((r) => setTimeout(() => r(null), WINDOW_WAIT_MS))]);
}

/**
 * How far into each game its talk reaches each of these people (lib/game/said.ts gameReach). `games`: a query of `event` and `at` (its
 * start), its parameters from $2 on.
 */
async function reachOf(users: string[], league: string, games: string, params: unknown[]): Promise<Map<string, Map<string, number>>> {
  const out = new Map<string, Map<string, number>>(users.map((id) => [id, new Map()]));
  const { rows } = await pool.query(
    `SELECT w.id AS user_id, g.event, g.at, ${scoresWait("w.id", `$${params.length + 2}`, "g.event")} AS hides,
            EXISTS (SELECT 1 FROM sports_shown s WHERE s.user_id = w.id AND s.event_id = g.event) AS shown,
            EXISTS (SELECT 1 FROM sports_recordings r WHERE r.user_id = w.id AND r.game_id = g.event) AS recorded,
            p.place, p.clock, (SELECT max(f.final_at) FROM sports_events f WHERE f.event_id = g.event AND f.final) AS final_at
       FROM unnest($1::text[]) AS w(id) CROSS JOIN (${games}) g
       LEFT JOIN sports_places p ON p.user_id = w.id AND p.game_id = g.event AND p.updated_at > now() - interval '3 days'`,
    [users, ...params, league]
  );
  const from = rows.some((r) => r.hides && !r.shown) ? await windowFrom(league) : null;
  const now = Date.now();
  for (const r of rows) {
    const [clock, place] = [clockOf(r.clock) as Parameters<typeof ownMoment>[0], placeOf(r.place)];
    const seen = seenAt(place, now);
    const behind = behindAt(clock, place, r.final_at ? new Date(r.final_at).getTime() : null, seen);
    out.get(r.user_id)!.set(
      r.event,
      gameReach({ hides: r.hides, shown: r.shown, recorded: r.recorded, aged: agedOut(r.at ? new Date(r.at).toISOString() : null, from), moment: behind ? ownMoment(clock, place, seen) : null })
    );
  }
  return out;
}

/** A game of a sport, and how far their own clock on it is: their phone says, as its watch along is open. */
export interface OnGameNow {
  event: string;
  clock: number;
}

const gameReader = (me: string, reach: ReadonlyMap<string, number>): SaidReader => ({ me, here: true, mark: Infinity, fold: null, shares: () => true, game: (l) => gameReached(l, reach) });

/** A couch's room about a league, as somebody may have it: `where` its lines, $1 the couch and $2 the league (league-chat.ts WHERE). */
/** `more`: what else `where` names, from $3 on (somebody who came by the letters has the one game, from when they came: letters.ts). */
export async function leagueRoom(me: string, s: { couchId: string; league: string; where: string; more?: unknown[] }, on: OnGameNow | null = null): Promise<Room> {
  const params = [s.couchId, s.league, ...(s.more ?? [])];
  const reach = (
    await reachOf(
      [me],
      s.league,
      `SELECT sports_event AS event, min(sports_event_at) AS at FROM chat_messages
        WHERE ${s.where.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + 1}`)} AND sports_event IS NOT NULL GROUP BY sports_event`,
      params
    )
  ).get(me)!;
  // Watching it on a clock of their own: that's how far they are, whatever this server last heard.
  if (on) reach.set(on.event, on.clock);
  const games = [...reach];
  // lib/game/said.ts gameReached, said in SQL.
  const waits: Sql = (n) => [
    `(chat_messages.sports_event IS NOT NULL AND chat_messages.user_id IS DISTINCT FROM $${n} AND NOT COALESCE((
        SELECT (chat_messages.sports_moment IS NULL AND chat_messages.created_at < chat_messages.sports_event_at)
            OR COALESCE(chat_messages.sports_moment, floor(extract(epoch FROM chat_messages.created_at) * 1000)) <= h.up_to
          FROM unnest($${n + 1}::text[], $${n + 2}::float8[]) AS h(event, up_to) WHERE h.event = chat_messages.sports_event), false))`,
    [me, games.map(([event]) => event), games.map(([, upTo]) => (upTo === Infinity ? 1e18 : upTo === -Infinity ? -1e18 : upTo))],
  ];
  return { couchId: s.couchId, where: s.where, params, reader: gameReader(me, reach), waits };
}

/** Each of these people, asking about one game of a league (a push to them all: null for its room, and no game). */
export async function gameReaders(users: string[], league: string, game: { event: string; at: Date | string | null } | null): Promise<Map<string, SaidReader>> {
  const reach = game ? await reachOf(users, league, "SELECT $2::text AS event, $3::timestamptz AS at", [game.event, game.at]) : new Map<string, Map<string, number>>();
  return new Map(users.map((id) => [id, gameReader(id, reach.get(id) ?? new Map())]));
}

// ---------- a conversation, read ----------

/** Whose words wait, and on which game (null: on the show). `who` their names, `ids` theirs in the same order. */
export interface HeldIn extends HeldBy {
  ids: string[];
  event: string | null;
  /** The game in words, and its start. */
  name: string | null;
  at: string | null;
  /** Every one of them is held by how far its writer had seen, not by when it was said. */
  marked: boolean;
}

/** What the conversation is for them, in 32 characters: the same until something they may be told of changes. And whose words wait. */
export async function roomState(room: Room): Promise<{ v: string; held: HeldIn[] }> {
  const n = room.params.length + 1;
  const [waits, more] = room.waits(n + 2);
  const { rows } = await pool.query(
    `WITH said AS (
       SELECT id, user_id, edited_at, sports_event, sports_event_name, sports_event_at, ${AUTHOR_MARK} AS mark, ${waits} AS waits
         FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)})
     SELECT md5(concat_ws('|',
              (SELECT string_agg(id::text || ':' || coalesce(edited_at::text, ''), ',' ORDER BY id) FROM said WHERE NOT waits),
              (SELECT string_agg(r.id::text, ',' ORDER BY r.id) FROM chat_reactions r JOIN said ON said.id = r.message_id WHERE NOT said.waits))) AS v,
            (SELECT json_agg(h ORDER BY h.at, h.event) FROM (
               SELECT sports_event AS event, min(sports_event_name) AS name, min(sports_event_at) AS at, array_agg(DISTINCT user_id) AS ids, bool_and(mark IS NOT NULL) AS marked
                 FROM said WHERE waits GROUP BY sports_event) h) AS held,
            CASE WHEN EXISTS (SELECT 1 FROM said WHERE waits) THEN (
              SELECT json_agg(json_build_object('id', cm.user_id, 'name', ${NAME}) ORDER BY ${COUCH_ORDER})
                FROM couch_members cm JOIN "user" u ON u.id = cm.user_id WHERE cm.couch_id = $${n + 1}) END AS people`,
    [...room.params, room.reader.me, room.couchId, ...more]
  );
  const people = (rows[0].people ?? []) as { id: string; name: string }[];
  const held = ((rows[0].held ?? []) as { event: string | null; name: string | null; at: string | null; ids: string[]; marked: boolean }[]).flatMap((h): HeldIn[] => {
    const by = heldBy(new Set(h.ids), people.map((p) => p.id));
    // Somebody who's left the couch isn't named, so theirs alone say nothing.
    if (!by.couch && !by.who.length) return [];
    return [{ ...by, who: by.who.map((id) => people.find((p) => p.id === id)!.name), ids: by.who, event: h.event, name: h.name, at: h.at ? new Date(h.at).toISOString() : null, marked: h.marked }];
  });
  return { v: rows[0].v as string, held };
}

/** A place in a conversation to read from: a line's own time, and its id where two were said at once. */
export interface Place {
  at: string;
  id: string;
}

/**
 * A line of this conversation, as a place. One that's gone (deleted while someone had it open) is its place still, from the time the reader
 * had for it (`at`); so is one they may not read, which is answered as if it weren't there. Null with neither.
 */
export async function placeIn(room: Room, id: string | null | undefined, at?: string | null): Promise<Place | null> {
  if (!id || !isUuid(id)) return null;
  const row = await judged(room, id);
  if (row) return { at: row.place, id };
  const was = at ? new Date(at) : null;
  return was && !Number.isNaN(was.getTime()) ? { at: was.toISOString(), id } : null;
}

/** A line of this conversation they may read, by its id, without its words; null for one they may not, as for one that isn't there. */
async function judged(room: Room, id: string): Promise<JudgedRow | null> {
  const n = room.params.length + 1;
  const { rows } = await pool.query<JudgedRow>(`SELECT ${JUDGED} FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)} AND id = $${n + 1}`, [...room.params, room.reader.me, id]);
  return rows[0] && mayRead(lineOf(rows[0], room.couchId), room.reader) ? rows[0] : null;
}

/** A line of this conversation for an emoji, an edit or a delete: 404 for one that isn't there, and for one they may not read. `asked`: one of
 *  Home's ready questions, about its episode as it stands and in no other words. */
export async function lineToChange(room: Room, id: string): Promise<{ user_id: string | null; type: string; asked: boolean }> {
  const row = isUuid(id) ? await judged(room, id) : null;
  if (!row) throw new HttpError(404, "Message not found");
  const { rows } = row.said_in === "episode" && mayRead(lineOf(row, room.couchId), room.reader) ? await pool.query<{ text: string }>("SELECT text FROM chat_messages WHERE id = $1", [id]) : { rows: [] };
  return { user_id: row.user_id, type: row.type, asked: !!rows[0] && isReadyQuestion(rows[0].text) };
}

/** The newest `need` lines they may read, from `from` on or before `before`, oldest first; and whether there are more behind them. */
export async function linesIn(room: Room, o: { need: number; from?: Place | null; before?: Place | null }): Promise<{ rows: SaidRow[]; more: boolean }> {
  const n = room.params.length + 1;
  const rows: SaidRow[] = [];
  let before = o.before ?? null;
  // One look, nearly always: another only where a page's worth of lines wait for them.
  for (;;) {
    const params: unknown[] = [...room.params, room.reader.me];
    const past = (op: string, p: Place) => (params.push(p.at, p.id), `AND (created_at, id) ${op} ($${params.length - 1}::timestamptz, $${params.length}::uuid)`);
    const { rows: got } = await pool.query<SaidRow>(
      `SELECT ${WHOLE} FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)} ${o.from ? past(">=", o.from) : ""} ${before ? past("<", before) : ""}
        ORDER BY created_at DESC, id DESC LIMIT ${o.need + 1}`,
      params
    );
    rows.push(...got.filter((r) => mayRead(lineOf(r, room.couchId), room.reader)));
    if (got.length <= o.need || rows.length > o.need) break;
    const last = got[got.length - 1];
    before = { at: last.place, id: last.id };
  }
  return { rows: rows.slice(0, o.need).reverse(), more: rows.length > o.need };
}

/** Whether there's a line they may read from before `p`. */
export async function earlierThan(room: Room, p: Place): Promise<boolean> {
  const n = room.params.length + 1;
  const [waits, more] = room.waits(n + 3);
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)} AND (created_at, id) < ($${n + 1}::timestamptz, $${n + 2}::uuid) AND NOT ${waits}) AS more`,
    [...room.params, room.reader.me, p.at, p.id, ...more]
  );
  return !!rows[0]?.more;
}

/**
 * A badge: how many of the conversation's newest 300 are someone else's, readable now, and newer than what they've read. One that waits isn't
 * counted: a number that grows says more has been said. `read`: SQL for when they last read it, parameters from $n on.
 */
export async function unreadIn(room: Room, read: Sql): Promise<number> {
  const n = room.params.length + 1;
  const [since, sp] = read(n + 1);
  const [waits, wp] = room.waits(n + 1 + sp.length);
  const { rows } = await pool.query(
    `SELECT count(*)::int AS unread FROM (
       SELECT user_id, created_at, ${waits} AS waits FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)} ORDER BY created_at DESC LIMIT 300) recent
      WHERE NOT recent.waits AND recent.user_id IS DISTINCT FROM $${n} AND date_trunc('milliseconds', recent.created_at) > COALESCE(${since}, '-infinity')`,
    [...room.params, room.reader.me, ...sp, ...wp]
  );
  return rows[0].unread as number;
}

/** How many lines they may read each game's thread has had in the last two weeks. */
export async function countsByGame(room: Room): Promise<Record<string, number>> {
  const [waits, more] = room.waits(room.params.length + 1);
  const { rows } = await pool.query(
    `SELECT sports_event, count(*)::int AS n FROM chat_messages
      WHERE ${room.where} AND sports_event IS NOT NULL AND created_at > now() - interval '14 days' AND NOT ${waits} GROUP BY sports_event`,
    [...room.params, ...more]
  );
  return Object.fromEntries(rows.map((r) => [r.sports_event as string, r.n as number]));
}

/** Of these lines, the ones they may read, by id (a victory lap's: sports/laps.ts). */
export async function linesById(room: Room, ids: string[]): Promise<Map<string, SaidRow>> {
  if (!ids.length) return new Map();
  const n = room.params.length + 1;
  const { rows } = await pool.query<SaidRow>(`SELECT ${WHOLE} FROM chat_messages WHERE ${room.where} AND id = ANY($${n}::uuid[])`, [...room.params, ids]);
  return new Map(rows.filter((r) => mayRead(lineOf(r, room.couchId), room.reader)).map((r) => [r.id, r]));
}

/** Who the conversation's own reveal lines say has revealed episode `episode` or past it, of those who share where they are. */
export async function revealedIn(room: Room, episode: number): Promise<string[]> {
  const n = room.params.length + 1;
  const { rows } = await pool.query<SaidRow>(
    `SELECT * FROM (SELECT ${WHOLE} FROM chat_messages WHERE ${room.where} AND ${LISTED(`$${n}`)} AND type = 'reveal' ORDER BY created_at DESC LIMIT 200) recent ORDER BY created_at`,
    [...room.params, room.reader.me]
  );
  return revealedBy(rows.filter((r) => mayRead(lineOf(r, room.couchId), room.reader)), episode, room.reader.me);
}

/** A line just said, for whoever may be told of it (push-events.ts): what judging it takes and no word. `couchId`: whose conversation. */
export async function lineToTell(id: string, couchId: string): Promise<SaidLine | null> {
  const { rows } = await pool.query<JudgedRow>(`SELECT ${JUDGED} FROM chat_messages WHERE id = $1`, [id]);
  return rows[0] ? lineOf(rows[0], couchId) : null;
}

// ---------- Home ----------

/** SQL: every sport's season (a team's, a league's slate, a matchup's): the couch's shield from sports. */
export const SPORT_SEASONS = "SELECT ss_.id FROM show_seasons ss_ JOIN shows s_ ON s_.id = ss_.show_id WHERE s_.kind = 'sport'";

/** Something said on one of the couch's shows. `held`: its reader may not read it yet, so it's here without its words. */
export interface CouchLine {
  id: string;
  league_id: string | null;
  season_id: string | null;
  user_id: string | null;
  author_name: string;
  type: "message" | "reveal";
  created_at: Date;
  author_seen: number | null;
  /** How far its writer is on that show, where they share it. */
  author_at: number | null;
  held: boolean;
  text: string | null;
  gif: Gif | null;
}

type HomeRow = JudgedRow & Omit<CouchLine, "held">;

const COUCH_LINES = 40;

/**
 * The couch's newest 40 lines on its shows that this person may read, never a sport's (couch-hub.ts feedFor), newest first; and among them, without
 * their words, those that wait. The 40 are counted past what waits: counted with it, fifty lines on an episode you haven't seen would push
 * everything else off Home, and so say there had been fifty. `readerOf`: who's asking, on a line's show; null where that conversation is closed
 * to them, and its lines aren't there at all.
 */
export async function couchLines(me: string, couchId: string, games: { leagueId: string; seasonId: string }[], readerOf: (l: { league_id: string | null; season_id: string | null }) => Promise<SaidReader | null>): Promise<CouchLine[]> {
  const out: CouchLine[] = [];
  let open = 0;
  let before: Place | null = null;
  for (let take = COUCH_LINES; ; take = COUCH_LINES * 5) {
    const got: { rows: HomeRow[] } = await pool.query<HomeRow>(
      `SELECT ${WHOLE}, league_id, season_id,
              CASE WHEN ${switchOn("where", "chat_messages.user_id")} THEN (SELECT f.seen_through FROM show_follows f
                WHERE f.user_id = chat_messages.user_id AND f.season_id = COALESCE(gs.gs_season, chat_messages.season_id) AND f.following AND NOT f.private) END AS author_at
         FROM chat_messages LEFT JOIN unnest($1::uuid[], $4::uuid[]) AS gs(gs_league, gs_season) ON gs.gs_league = chat_messages.league_id
        WHERE (league_id = ANY($1::uuid[]) OR (league_id IS NULL AND couch_id = $2 AND sports_league IS NULL AND (season_id IS NULL OR season_id NOT IN (${SPORT_SEASONS}))))
          AND ${inChat("chat_messages")} AND type IN ('message', 'reveal') AND ${REVEAL_SHARED("$3")} AND ($5::timestamptz IS NULL OR (created_at, id) < ($5::timestamptz, $6::uuid))
        ORDER BY created_at DESC, id DESC LIMIT ${take}`,
      [games.map((g) => g.leagueId), couchId, me, games.map((g) => g.seasonId), before?.at ?? null, before?.id ?? null]
    );
    const rows: HomeRow[] = got.rows;
    const readers = await Promise.all(rows.map(readerOf));
    for (const [i, r] of rows.entries()) {
      const reader = readers[i];
      if (!reader) continue;
      const may = mayRead(lineOf(r, couchId), reader);
      out.push({ id: r.id, league_id: r.league_id, season_id: r.season_id, user_id: r.user_id, author_name: r.author_name, type: r.type, created_at: r.created_at, author_seen: r.author_seen, author_at: r.author_at, held: !may, text: may ? r.text : null, gif: may ? r.gif : null });
      if (may && ++open === COUCH_LINES) return out;
    }
    const last = rows[rows.length - 1];
    if (rows.length < take) return out;
    before = { at: last.place, id: last.id };
  }
}

// ---------- a show's watch along ----------

/** Something said at a moment of an episode. */
export interface NightRow {
  id: string;
  runtime_ms: number;
  user_id: string;
  name: string;
  kind: ReactionKind;
  text: string | null;
  gif: Gif | null;
  /** Yours, said to nobody, among what the couch says. */
  alone?: true;
}

/** Said to couch $c by someone on it who isn't $me. */
const COUCH_MATE = (couch: string, me: string) => `r.couch_id = ${couch} AND r.user_id <> ${me} AND r.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = ${couch})`;

/**
 * What's been said on an episode as your clock on it stands: `lines`, what's reached you since `since` (exclusive; -1, from the start) or,
 * with `heard`, been written since then (ms since 1970) at a moment you'd passed; `minutes`, every line's that has reached you; and `next`, the
 * moment of your clock at which the next one already said does (lib/game/said.ts lookAgain before it's told).
 *
 * `couch`: said to it, and to nobody (null) alone; what you said to nobody comes back to you on any. `others`: the couch's other people's too. `session`: the one you're watching it in together.
 */
export async function nightLines(o: {
  me: string;
  seasonId: string;
  episode: number;
  couch: string | null;
  others: boolean;
  mark: number;
  /** Where your clock is, never past what has aired (ms). */
  ms: number;
  session: string | null;
  since: number;
  heard?: number | null;
}): Promise<{ lines: NightRow[]; minutes: number[]; next: number | null }> {
  // The words only of what's new to you: a poll reads the night's places, not all it said.
  const fresh = "(r.at_ms > $5 OR r.created_at > to_timestamp($6::float8 / 1000))";
  const { rows } = await pool.query(
    `SELECT r.id, r.at_ms, r.user_id, ${NAME} AS name, r.type, r.said_in, r.episode, r.created_at, r.couch_id, ${fresh} AS fresh,
            CASE WHEN ${fresh} AND r.gif IS NULL THEN r.text END AS text, CASE WHEN ${fresh} THEN r.gif END AS gif,
            ${sharesSql("reactions", "r.user_id", "r.season_id")} AS shares,
            ($7::uuid IS NOT NULL AND ${followsOpenly("r.user_id", "r.season_id")}
              AND EXISTS (SELECT 1 FROM watch_session_people p WHERE p.session_id = $7::uuid AND p.user_id = r.user_id AND p.left_at IS NULL)) AS beside,
            (SELECT created_at FROM watch_sessions WHERE id = $7::uuid) AS began
       FROM chat_messages r JOIN "user" u ON u.id = r.user_id
      WHERE r.season_id = $1 AND r.episode = $2 AND ${inNight("r")}
        AND ((r.user_id = $3 AND (r.couch_id = $4::uuid OR r.couch_id IS NULL)) OR ($8::boolean AND ${COUCH_MATE("$4::uuid", "$3")}))
      ORDER BY r.at_ms, r.created_at`,
    [o.seasonId, o.episode, o.me, o.couch, o.since, o.heard ?? null, o.session, o.others]
  );
  const shares = new Set(rows.filter((r) => r.shares).map((r) => r.user_id as string));
  const beside = new Set(rows.filter((r) => r.beside).map((r) => r.user_id as string));
  const began = rows[0]?.began ? new Date(rows[0].began).getTime() : Infinity;
  const reader: SaidReader = {
    me: o.me,
    here: o.others,
    mark: o.mark,
    fold: null,
    watching: { episode: o.episode, ms: o.ms, together: beside.size ? { who: beside, since: began } : null },
    shares: (id) => shares.has(id),
  };
  const lines = rows.map((r) => ({
    r,
    l: { user_id: r.user_id, type: r.type, created_at: r.created_at, author_seen: null, couch_id: r.couch_id, episode: r.episode, at_ms: r.at_ms, said_in: r.said_in } as SaidLine,
  }));
  // Seen the episode already, you may read it all: here it still comes as your clock reaches it.
  const heard = lines.filter(({ l }) => mayRead(l, reader) && heardBy(l, reader)).map(({ r }) => r);
  return {
    lines: heard.filter((r) => r.fresh).map((r) => ({ id: r.id, runtime_ms: r.at_ms, user_id: r.user_id, name: r.name, kind: r.gif ? "gif" : r.said_in === "note" ? "note" : "text", text: r.text, gif: r.gif, ...(o.couch && r.couch_id === null ? { alone: true as const } : {}) })),
    minutes: heard.map((r) => r.at_ms as number),
    next: nextHeard(lines.map(({ l }) => l), reader),
  };
}

/** Whose words wait on an episode, for somebody who hasn't seen it: names, as it may be told. `where`: in its watch along (somebody who hasn't
 *  started that), or on it anywhere (its page). Never somebody who hides where they are: to have talked about it is to have got there. */
export async function nightHeld(me: string, seasonId: string, episode: number, couchId: string, where: "watch" | "episode" = "watch"): Promise<HeldBy> {
  const { rows } = await pool.query(
    `SELECT cm.user_id, ${NAME} AS name, cm.user_id <> $4 AND EXISTS (
              SELECT 1 FROM chat_messages r WHERE r.season_id = $1 AND r.episode = $2 AND r.couch_id = $3 AND r.user_id = cm.user_id AND r.type = 'message'
                 AND ((${inNight("r")} AND ${sharesSql("reactions", "cm.user_id", "$1::uuid")})${where === "episode" ? " OR r.said_in = 'episode'" : ""})) AND ${switchOn("where", "cm.user_id")} AS said
       FROM couch_members cm JOIN "user" u ON u.id = cm.user_id WHERE cm.couch_id = $3 ORDER BY ${COUCH_ORDER}`,
    [seasonId, episode, couchId, me]
  );
  const by = heldBy(new Set(rows.filter((r) => r.said).map((r) => r.user_id as string)), rows.map((r) => r.user_id as string));
  return { ...by, who: by.who.map((id) => rows.find((r) => r.user_id === id)!.name as string) };
}

// ---------- an episode's page ----------

/** Something said on an episode, wherever it was typed: in its watch along (`at`, its minute) or on its page. */
export interface EpisodeLine {
  id: string;
  userId: string | null;
  name: string;
  at: number | null;
  text: string;
  gif: Gif | null;
  answers: string | null;
  /** In its watch along, or on its page. */
  from: "watch" | "episode";
  /** When it was sent. */
  sent: string;
  /** Who has which emoji on it. */
  emoji: Record<string, string[]>;
}

/** The most of a night a page is sent: its newest. */
const EPISODE_MAX = 600;

/**
 * What's been said on an episode, for somebody who's seen it, in the order it was said. Only what says it's on it: a line typed in Chat is held
 * to an episode we reckon, and is never shown with it. `couch`: said to it, and to nobody (null) alone; what they said to nobody is there on any. `here`: in its conversation.
 */
export async function episodeLines(me: string, o: { seasonId: string; episode: number; couch: string | null; here: boolean; mark: number }): Promise<EpisodeLine[]> {
  const { rows } = await pool.query(
    `SELECT r.id, r.at_ms, r.user_id, COALESCE(${NAME}, r.author_name) AS name, r.type, r.said_in, r.episode, r.created_at, r.couch_id, r.text, r.gif, r.answers,
            r.said_in = 'episode' OR ${sharesSql("reactions", "r.user_id", "r.season_id")} AS shares,
            (SELECT json_object_agg(e.emoji, e.who) FROM (SELECT c.emoji, array_agg(c.user_id ORDER BY c.created_at) AS who FROM chat_reactions c WHERE c.message_id = r.id GROUP BY c.emoji) e) AS emoji
       FROM chat_messages r LEFT JOIN "user" u ON u.id = r.user_id
      WHERE r.season_id = $1 AND r.episode = $2 AND r.type = 'message' AND r.sports_league IS NULL AND (r.couch_id = $4::uuid OR (r.couch_id IS NULL AND r.user_id = $3))
        AND (r.said_in = 'episode' OR (${inNight("r")} AND (r.user_id = $3 OR r.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $4::uuid))))
      ORDER BY r.created_at DESC, r.id DESC LIMIT ${EPISODE_MAX}`,
    [o.seasonId, o.episode, me, o.couch]
  );
  const shares = new Set(rows.filter((r) => r.shares).map((r) => r.id as string));
  const reader = (id: string): SaidReader => ({ me, here: o.here, mark: o.mark, fold: null, shares: () => shares.has(id) });
  return rows
    .filter((r) => mayRead({ user_id: r.user_id, type: r.type, created_at: r.created_at, author_seen: null, couch_id: r.couch_id, episode: r.episode, at_ms: r.at_ms, said_in: r.said_in }, reader(r.id)))
    .reverse()
    .map((r) => ({
      id: r.id,
      userId: r.user_id,
      name: r.name,
      at: r.at_ms,
      text: r.gif ? "" : r.text,
      gif: r.gif,
      answers: r.answers,
      from: r.said_in === "episode" ? "episode" : "watch",
      sent: new Date(r.created_at).toISOString(),
      emoji: r.emoji ?? {},
    }));
}

// ---------- counted, for somebody ----------

/** Past any episode: a mark of everything as it comes, as a number the database keeps. */
const EVERY = 1_000_000;
/** LINES_COUNTED's `at`, from marks by season. */
export const marksAt = (marks: ReadonlyMap<string, number>): [string[], number[]] => [[...marks.keys()], [...marks.values()].map((m) => Math.min(m, EVERY))];

/**
 * SQL: a couch's lines as they may be counted for somebody (By the numbers, Couch points): who said each, where and when, and never one on an episode
 * they've still to see, or on a sport's game that may be keeping its score from them. A count that moved with those would say more has come. On a
 * show they don't watch, all of them; one that knows no episode at all, only its writer's. `me` and `couch`: parameters. `at`: how far they are on
 * seasons somebody's worked that out for already (seenThrough's answer, marksAt), two parameters: a game at their own pace can be behind the show.
 */
export const LINES_COUNTED = (me: string, couch: string, at: [string, string]) => `(
  SELECT c.user_id, c.season_id, c.episode, c.said_in, c.created_at FROM chat_messages c
    LEFT JOIN (
      SELECT s_.id, LEAST(CASE WHEN ${resultsNow(me, "s_.id")} THEN ${EVERY} ELSE COALESCE(f_.seen_through, 0) END,
                          (SELECT k_.mark FROM unnest(${at[0]}::uuid[], ${at[1]}::int[]) AS k_(season, mark) WHERE k_.season = s_.id)) AS mark
        FROM (SELECT DISTINCT season_id AS id FROM chat_messages WHERE couch_id = ${couch} AND season_id IS NOT NULL) s_
        LEFT JOIN show_follows f_ ON f_.user_id = ${me} AND f_.season_id = s_.id
       WHERE f_.user_id IS NOT NULL OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} WHERE m.user_id = ${me} AND ss.id = s_.id)
    ) mine ON mine.id = c.season_id
   WHERE c.type = 'message' AND (c.couch_id = ${couch} OR (c.couch_id IS NULL AND c.league_id IN (SELECT l_.id FROM leagues l_ WHERE l_.couch_id = ${couch})))
     AND (c.user_id = ${me} OR ((c.sports_league IS NOT NULL OR c.episode IS NOT NULL) AND COALESCE(c.episode <= mine.mark, true)
       AND (c.sports_event IS NULL OR c.sports_event_at < now() - interval '8 days'
         OR (EXISTS (SELECT 1 FROM sports_shown w_ WHERE w_.user_id = ${me} AND w_.event_id = c.sports_event)
             AND NOT EXISTS (SELECT 1 FROM sports_recordings r_ WHERE r_.user_id = ${me} AND r_.game_id = c.sports_event))
         OR NOT ${scoresWait(me, "c.sports_league", "c.sports_event")}))))`;

// ---------- a call ----------

/** What a call made on a sport's game asks, and who made it, by the call's game (sports/calls.ts). The question is the game's own words, as its
 *  name is, told with the game wherever a game is (couch-joins.ts); the line it left in the room is held as any line there is. */
export async function callLines(callIds: string[]): Promise<Map<string, { league: string; event: string; eventName: string | null; by: string; byId: string | null; text: string; at: number }>> {
  if (!callIds.length) return new Map();
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (sports_call) sports_call, sports_league, sports_event, sports_event_name, user_id, author_name, text,
            COALESCE(sports_moment, (EXTRACT(EPOCH FROM created_at) * 1000)::bigint) AS at
       FROM chat_messages WHERE sports_call = ANY($1::uuid[]) ORDER BY sports_call, created_at`,
    [callIds]
  );
  return new Map(rows.map((r) => [r.sports_call as string, { league: r.sports_league, event: r.sports_event, eventName: r.sports_event_name ?? null, by: r.author_name, byId: r.user_id ?? null, text: r.text, at: Number(r.at) }]));
}
