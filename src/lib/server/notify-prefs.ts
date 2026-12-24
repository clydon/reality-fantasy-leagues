import { CHAT_CHOICES, chatMode, MOMENTS, momentOn, momentOf, mutedNow, showOffSet, type ChatMode, type MomentId } from "@/lib/moments";
import { nextMorning } from "@/lib/next-morning";
import { cardArtSql } from "./art-sql";
import { pool, HttpError } from "./db";
import { seenThroughAll } from "./guard";
import { isUuid } from "./auth-helpers";
import { seasonSchedules } from "./schedule";
import { stampAirTimes } from "./air-times";
import { behindOn, momentsOn } from "./sports/places";
import { scoresFor } from "./sports/score-switch";
import { shownAt, waitedAt, type Waits } from "@/lib/sports/moment-table";
import { waitedLine } from "@/lib/sports/game-push";
import { matchupOver } from "@/lib/sports/bell-fold";
import { askWord, nightPlace, type BellAct, type BellPlace } from "@/lib/game/bell-row";
import { askedOf } from "./bell-asks";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";

// Notifications by moment, the settings and the bell (docs/PLAN-new-design.md step 15 part 2; the mock's settings.js "What we
// notify you about", index.html notesSheet and show.js showMenu's Notifications):
//   - Your moments (Settings): each of moments.js's on or off (its notification types in notification_prefs.disabled, the
//     switches classic's Account settings has always written), and Couch chat's choice (notification_prefs.chat).
//   - A show's own (its ⋯ menu): the moments turned off for that show alone (notification_prefs.shows), and muting it, for a day,
//     a week or until you turn it back on (notification_prefs.muted, settings Round 1: A6).
//   - A couch's own chat choice (couch_members.chat_notify, A9), over your account's.
//   - What you've set on a show or a couch, gathered for Your settings (`elsewhere`), so "where did I turn that off?" has one
//     answer.
//   - The bell: what's happened, kept per person (the `notifications` table push-core.js writes), read back through the guard,
//     and when you last looked (user_settings.notes_read_at): its count rides on the home read, never polled.
//   - Your time zone, kept from your phone (user_settings.tz), so a push says your time.

/** A show where you've set something of its own: muted (until an ISO time, or "forever"), or some kinds off. */
export interface ShowException {
  showId: string;
  /** "Survivor" (a show's notifications cover every season of it). */
  show: string;
  /** The season to open it on: the latest of it you follow, else null. */
  seasonId: string | null;
  muted: string | null;
  off: MomentId[];
}

/** A couch whose chat you've set apart from your account's choice. */
export interface CouchException {
  couchId: string;
  name: string;
  chat: ChatMode;
}

export interface NotifySettings {
  /** `arrivals`: a site admin's alone, left out for anyone else. */
  moments: Record<Exclude<MomentId, "chat" | "arrivals">, boolean> & { arrivals?: boolean };
  chat: ChatMode;
  /** Everything's off until this time (ISO; "All off until morning"), else null. */
  paused: string | null;
  /** How many devices you've turned notifications on for (this one's own state is the browser's). */
  devices: number;
  /** What you've set on a show or a couch (Your settings lists them, each a link). */
  elsewhere: { shows: ShowException[]; couches: CouchException[] };
}

const isChat = (x: unknown): x is ChatMode => x === "all" || x === "quiet" || x === "off";

/** Your moments, Couch chat's choice and what you've set elsewhere (the profile read's `notify`). */
export async function readNotify(userId: string, admin = false): Promise<NotifySettings> {
  const [{ rows }, { rows: couches }] = await Promise.all([
    pool.query(
      `SELECT p.disabled, p.chat, p.shows, p.muted, (SELECT count(*)::int FROM push_subscriptions s WHERE s.user_id = $1) AS devices
         FROM (SELECT 1) one LEFT JOIN notification_prefs p ON p.user_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT c.id, c.name, cm.chat_notify FROM couch_members cm JOIN couches c ON c.id = cm.couch_id
        WHERE cm.user_id = $1 AND cm.chat_notify IS NOT NULL ORDER BY c.name`,
      [userId]
    ),
  ]);
  const disabled = (rows[0]?.disabled as Record<string, boolean> | null) ?? {};
  const moments = Object.fromEntries(MOMENTS.filter((m) => m.id !== "chat" && (admin || !m.admin)).map((m) => [m.id, momentOn(m.id, disabled)])) as NotifySettings["moments"];
  return {
    moments,
    chat: chatMode(disabled, rows[0]?.chat),
    paused: mutedNow(rows[0]?.muted?.all) ? (rows[0].muted.all as string) : null,
    devices: rows[0]?.devices ?? 0,
    elsewhere: {
      shows: await showExceptions(userId, (rows[0]?.shows as Record<string, unknown> | null) ?? {}, (rows[0]?.muted as Record<string, string> | null) ?? {}),
      couches: couches.filter((c) => isChat(c.chat_notify)).map((c) => ({ couchId: c.id, name: c.name, chat: c.chat_notify as ChatMode })),
    },
  };
}

/** The shows you've muted (still muted now) or turned kinds off for, named, each with the season of it you follow latest. */
async function showExceptions(userId: string, shows: Record<string, unknown>, muted: Record<string, string>): Promise<ShowException[]> {
  const ids = [...new Set([...Object.keys(shows), ...Object.keys(muted)])].filter(isUuid);
  if (!ids.length) return [];
  const { rows } = await pool.query(
    `SELECT s.id, s.name,
            (SELECT ss.id FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id
              WHERE f.user_id = $1 AND f.following AND ss.show_id = s.id ORDER BY ss.premiere_date DESC NULLS LAST, ss.season_number DESC NULLS LAST LIMIT 1) AS season_id
       FROM shows s WHERE s.id = ANY($2::uuid[]) ORDER BY s.name`,
    [userId, ids]
  );
  return rows
    .map((r) => {
      const off = [...showOffSet(shows[r.id])].filter((m): m is MomentId => MOMENTS.some((x) => x.id === m && x.perShow));
      const until = mutedNow(muted[r.id]) ? muted[r.id] : null;
      return { showId: r.id as string, show: (r.name as string).replace(/\s*\([^)]*\)\s*$/, ""), seasonId: (r.season_id as string | null) ?? null, muted: until, off };
    })
    .filter((x) => x.muted || x.off.length);
}

/** Writes a set of types on or off in notification_prefs.disabled (stored inverted: only what's off is kept). */
async function setTypes(userId: string, types: string[], on: boolean) {
  const off = on ? {} : Object.fromEntries(types.map((t) => [t, true]));
  await pool.query(
    `INSERT INTO notification_prefs (user_id, disabled) VALUES ($1, $2::jsonb)
     ON CONFLICT (user_id) DO UPDATE SET disabled = (notification_prefs.disabled || $2::jsonb) - $3::text[], updated_at = now()`,
    [userId, JSON.stringify(off), on ? types : []]
  );
}

/** A moment on or off (all of its types), Couch chat's choice, or everything off until morning (`pause`: kept beside the shows' mutes, as
 *  "all") (PUT /api/me/profile { notify }). */
export async function saveNotify(userId: string, body: { moment?: unknown; on?: unknown; chat?: unknown; pause?: unknown }, admin = false): Promise<void> {
  if (body.pause !== undefined) {
    if (typeof body.pause !== "boolean") throw new HttpError(400, "pause must be true or false");
    if (!body.pause) {
      await pool.query("UPDATE notification_prefs SET muted = muted - 'all', updated_at = now() WHERE user_id = $1", [userId]);
      return;
    }
    const { rows } = await pool.query("SELECT tz FROM user_settings WHERE user_id = $1", [userId]);
    await pool.query(
      `INSERT INTO notification_prefs (user_id, muted) VALUES ($1, jsonb_build_object('all', $2::text))
       ON CONFLICT (user_id) DO UPDATE SET muted = notification_prefs.muted || jsonb_build_object('all', $2::text), updated_at = now()`,
      [userId, nextMorning(rows[0]?.tz)]
    );
    return;
  }
  if (body.chat !== undefined) {
    if (!CHAT_CHOICES.some((c) => c.id === body.chat)) throw new HttpError(400, "chat must be all, quiet or off");
    await setTypes(userId, ["chat"], body.chat !== "off");
    if (body.chat !== "off") await pool.query("UPDATE notification_prefs SET chat = $2, updated_at = now() WHERE user_id = $1", [userId, body.chat === "all" ? "all" : null]);
    return;
  }
  const m = MOMENTS.find((x) => x.id === body.moment && x.id !== "chat" && !x.fixed && (admin || !x.admin));
  if (!m) throw new HttpError(400, "Which moment?");
  if (typeof body.on !== "boolean") throw new HttpError(400, "on must be true or false");
  await setTypes(userId, m.types, body.on);
}

export interface ShowNotify {
  showId: string;
  /** "Survivor": what the sheet is about (a show's switches cover every season of it). */
  show: string;
  /** Muted until this ISO time, or "forever"; null when it isn't (or a mute has run out). */
  muted: string | null;
  moments: { id: MomentId; title: string; line: string; on: boolean; here: boolean }[];
}

/** How long a mute lasts, from now: "next" until the season's next episode starts (settings Round 2, the user's pick). */
export type MuteFor = "next" | "day" | "week" | "forever";

async function showOf(seasonId: string): Promise<{ id: string; name: string }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT s.id, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  return { id: rows[0].id, name: (rows[0].name as string).replace(/\s*\([^)]*\)\s*$/, "") };
}

/**
 * A show's Notifications (its ⋯ menu; GET /api/seasons/[id]/notifications): each moment a show can have, whether it's on for you
 * at all (`on`, Settings) and for this show (`here`). Couch chat here is on or off; its Every message / Quiet is yours everywhere.
 */
export async function readShowNotify(userId: string, seasonId: string): Promise<ShowNotify> {
  const show = await showOf(seasonId);
  const [notify, { rows }] = await Promise.all([
    readNotify(userId),
    pool.query("SELECT shows -> $2 AS off, muted ->> $2 AS muted FROM notification_prefs WHERE user_id = $1", [userId, show.id]),
  ]);
  const off = showOffSet(rows[0]?.off);
  return {
    showId: show.id,
    show: show.name,
    muted: mutedNow(rows[0]?.muted) ? (rows[0].muted as string) : null,
    moments: MOMENTS.filter((m) => m.perShow).map((m) => ({
      id: m.id,
      title: m.title,
      // Couch chat here is on or off; how much of it is your account's choice (or a couch's own).
      line: m.id === "chat" ? `${CHAT_CHOICES.find((c) => c.id === notify.chat)?.title ?? "Skip possible spoilers"} is your choice for every couch` : m.line,
      on: m.id === "chat" ? notify.chat !== "off" : !!notify.moments[m.id as Exclude<MomentId, "chat">],
      here: !off.has(m.id),
    })),
  };
}

/** Mutes a show for a day, a week or until it's turned back on, or unmutes it (`null`) (PUT /api/seasons/[id]/notifications { mute }). */
export async function muteShow(userId: string, seasonId: string, mute: unknown): Promise<ShowNotify> {
  const show = await showOf(seasonId);
  if (mute !== null && mute !== "next" && mute !== "day" && mute !== "week" && mute !== "forever") throw new HttpError(400, "mute must be next, day, week, forever or null");
  // It ends on the hour after a day or a week from now: a minute is noise on a mute (settings Round 1's check). Until the next
  // episode: when it starts (the one on now doesn't count: muting during it means the one after).
  let until: string | null;
  if (mute === "next") {
    until = await nextEpisodeStart(seasonId);
    if (!until) throw new HttpError(409, "There's no next episode scheduled");
  } else until = mute === "forever" ? "forever" : mute ? new Date(Math.ceil((Date.now() + (mute === "day" ? 1 : 7) * 86_400_000) / 3_600_000) * 3_600_000).toISOString() : null;
  if (until) {
    await pool.query(
      `INSERT INTO notification_prefs (user_id, muted) VALUES ($1, jsonb_build_object($2::text, $3::text))
       ON CONFLICT (user_id) DO UPDATE SET muted = notification_prefs.muted || jsonb_build_object($2::text, $3::text), updated_at = now()`,
      [userId, show.id, until]
    );
  } else {
    await pool.query("UPDATE notification_prefs SET muted = muted - $2, updated_at = now() WHERE user_id = $1", [userId, show.id]);
  }
  return readShowNotify(userId, seasonId);
}

/**
 * Every notification from a show, off or on at once (your page's Notifications, a switch a show; PUT /api/seasons/[id]/notifications
 * { all }). Off is off: the mute, and the reminders a mute lets through too (both cold walkers of 2026-12-23 took "muted" for off). On
 * brings both back; `lineup: false` keeps the reminders off, for an Undo of someone who had them off already.
 */
export async function setShowAll(userId: string, seasonId: string, on: unknown, lineup: unknown = true): Promise<ShowNotify> {
  if (typeof on !== "boolean") throw new HttpError(400, "all must be true or false");
  await muteShow(userId, seasonId, on ? null : "forever");
  return saveShowNotify(userId, seasonId, { moment: "lineup", on: on && lineup !== false });
}

/** When this season's next episode starts (the first that hasn't begun), or null when none is scheduled. */
export async function nextEpisodeStart(seasonId: string, now = new Date()): Promise<string | null> {
  const schedule = (await seasonSchedules([seasonId], now)).get(seasonId);
  if (schedule?.release === "binge") return null;
  const ep = (schedule?.episodes ?? []).find((e) => e.airAt && Date.parse(e.airAt) > now.getTime());
  return ep?.airAt ? new Date(ep.airAt).toISOString() : null;
}

/** Puts a mute back exactly as it was (Undo): an ISO end, "forever", or none. */
export async function restoreMute(userId: string, seasonId: string, until: unknown): Promise<ShowNotify> {
  const show = await showOf(seasonId);
  if (until !== null && until !== "forever" && !(typeof until === "string" && Number.isFinite(Date.parse(until)))) throw new HttpError(400, "until must be a time, forever or null");
  if (until === null) return muteShow(userId, seasonId, null);
  await pool.query(
    `INSERT INTO notification_prefs (user_id, muted) VALUES ($1, jsonb_build_object($2::text, $3::text))
     ON CONFLICT (user_id) DO UPDATE SET muted = notification_prefs.muted || jsonb_build_object($2::text, $3::text), updated_at = now()`,
    [userId, show.id, until]
  );
  return readShowNotify(userId, seasonId);
}

/** Your chat choice on one couch (null: your account's) (GET /api/couches/[id]/chat-notify). */
export async function readCouchChat(userId: string, couchId: string): Promise<{ chat: ChatMode | null }> {
  if (!isUuid(couchId)) throw new HttpError(404, "Couch not found");
  const { rows } = await pool.query("SELECT chat_notify FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, userId]);
  if (!rows.length) throw new HttpError(404, "Couch not found");
  return { chat: isChat(rows[0].chat_notify) ? rows[0].chat_notify : null };
}

/** Sets your chat choice on one couch, or back to your account's (`null`) (PUT /api/couches/[id]/chat-notify { chat }). */
export async function saveCouchChat(userId: string, couchId: string, chat: unknown): Promise<{ chat: ChatMode | null }> {
  if (chat !== null && !isChat(chat)) throw new HttpError(400, "chat must be all, quiet, off or null");
  if (!isUuid(couchId)) throw new HttpError(404, "Couch not found");
  const { rowCount } = await pool.query("UPDATE couch_members SET chat_notify = $3 WHERE couch_id = $1 AND user_id = $2", [couchId, userId, chat]);
  if (!rowCount) throw new HttpError(404, "Couch not found");
  return { chat: chat as ChatMode | null };
}

/** One of a show's moments on or off for that show alone (PUT /api/seasons/[id]/notifications { moment, on }). */
export async function saveShowNotify(userId: string, seasonId: string, body: { moment?: unknown; on?: unknown }): Promise<ShowNotify> {
  const show = await showOf(seasonId);
  const m = MOMENTS.find((x) => x.id === body.moment && x.perShow);
  if (!m) throw new HttpError(400, "Which moment?");
  if (typeof body.on !== "boolean") throw new HttpError(400, "on must be true or false");
  await pool.query(
    `INSERT INTO notification_prefs (user_id, shows) VALUES ($1, jsonb_build_object($2::text, CASE WHEN $4 THEN '[]'::jsonb ELSE jsonb_build_array($3::text) END))
     ON CONFLICT (user_id) DO UPDATE SET updated_at = now(), shows = CASE
       WHEN $4 THEN jsonb_set(notification_prefs.shows, ARRAY[$2::text], COALESCE(notification_prefs.shows -> $2, '[]'::jsonb) - $3::text)
       ELSE jsonb_set(notification_prefs.shows, ARRAY[$2::text], (COALESCE(notification_prefs.shows -> $2, '[]'::jsonb) - $3::text) || jsonb_build_array($3::text))
     END`,
    [userId, show.id, m.id, body.on]
  );
  // Nothing turned off for a show: no key left for it.
  await pool.query("UPDATE notification_prefs SET shows = shows - $2 WHERE user_id = $1 AND shows -> $2 = '[]'::jsonb", [userId, show.id]);
  return readShowNotify(userId, seasonId);
}

// ---------- the bell ----------

export interface Note {
  id: string;
  /** Its moment (moments.js), for the row's icon. */
  moment: MomentId | null;
  title: string;
  body: string;
  /** Where tapping it goes. */
  link: string;
  at: string;
  /** Newer than when you last looked. */
  unread: boolean;
  seasonId: string | null;
  /** The show's art (the bell no longer draws it on every row: step 8; kept for other readers). */
  art: string | null;
  /** Its push type (push-core.js TYPE_IDS), for the row's icon. */
  type: string;
  /** It waits on you (somebody asking to join, a night you're asked to, a pick still open): first in the bell, whatever you've seen, till it's
   *  done or its moment has gone. */
  needs: boolean;
  /** One of your own moves on its season: it waits on you only while Home still lists one there (the bell reads that off the home read). */
  move?: boolean;
  /** Who did it, for their face. */
  who?: { userId: string; name: string; couchId?: string };
  /** Where a game's night left you, drawn as the row's picture, `body` without it (bell-row.ts). */
  place?: BellPlace;
  /** What there is to do, on the row itself. */
  act?: BellAct;
  /** How it came out, in the button's place; `did`: you did it. */
  done?: { said: string; did: boolean };
  /** Its words are the held ones (a result behind your spoiler shield): the bell folds a matchup's into one line (lane 6 part 12). */
  held?: boolean;
  /** Held, the morning after a final its reader never caught up to (sports/moment-table.ts waitedAt). */
  waited?: boolean;
  /** A sports game's end on one matchup: which, over, and its screen (the bell folds them into one row: sports/bell-fold.ts). */
  on?: { event: string; name: string; link: string };
}

/** A second opinion somebody wants from you. */
const ASKED = /^opinion:([^:]+):ask$/;
/** Your own moves, each with the word on its button: a reminder's off its own title. */
const MOVES: [RegExp, (title: string) => string][] = [
  [/^(?:remind|wremind|spick):/, askWord],
  [/^slineup:/, () => "Fix it"],
  [/^twist:/, () => "Choose"],
  [/^(?:dturn|dopen):/, (t) => (/bidding/.test(t) ? "Bid" : "Pick")],
];
/** The ones Home's own list settles: made, they're still in the bell till they lock. (A draft's turn and a twist go by themselves: holding.) */
const BY_HOME = /^(?:remind|wremind|spick|slineup):/;
/** Something you asked for, ready to look at. */
const READY = /^(?:ready|research):/;
/** Where a game's night, its finale's eve or its end left you. */
const NIGHT = /^(?:night|finale|end|stage):/;

/**
 * Whether a reminder still holds (the design round's step 8: an instruction for a moment that's gone is noise). Its key says what
 * it's about (db/reminders.js and move-nudge.ts: `remind:<season>:<episode>:before|aired:<window>`; waiver-pushes.js:
 * `wremind:<league>:<week>:<claims due, ms>`): a "before" one goes once that episode has aired or you've watched it, an "aired" one
 * once you've watched it, a waiver one once its claims were due. Anything else always holds.
 */
export function reminderHolds(key: string | null, seen: (seasonId: string) => number, airedAt: (seasonId: string, n: number) => number | null, now = Date.now()): boolean {
  if (!key) return true;
  // A waiver's claims due, a sports pick's lock (sports/pick-pushes.ts `spick:<league>:<kind>:<lock ms>`) or a lineup's (lineup-pushes.ts
  // `slineup:<league>:w<week>-<problems>:<lock ms>`): gone once it's passed.
  const w = /^(?:wremind|spick|slineup):[^:]+:[^:]+:(\d+)$/.exec(key);
  if (w) return now < Number(w[1]);
  // The top scorer's twist to choose (db/reminders.js remindTwist): gone once it has closed.
  const t = /^twist:[^:]+:\d+:[^:]+:(\d+)$/.exec(key);
  if (t) return now < Number(t[1]);
  const r = /^remind:([^:]+):(\d+):(before|aired):/.exec(key);
  if (!r) return true;
  const n = Number(r[2]);
  if (n && seen(r[1]) >= n) return false;
  if (r[3] === "before") {
    const at = airedAt(r[1], n);
    if (at !== null && at <= now) return false;
  }
  return true;
}

/** The notices whose moment can go (holding, below), by their keys, a pattern both JavaScript and Postgres read: a draft's turn or one that's opened,
 *  a reminder, a claim's, a pick's or a lineup's lock, a twist to choose, a call said again at the final, a second opinion asked of you. **A kind
 *  holding learns to drop goes here too:** the dot's count (unreadNotes) asks it of these alone, and else the bell has a dot over an empty list. */
export const LAPSES = "^((dturn|dopen|remind|wremind|spick|slineup|twist|sportscall):|opinion:[^:]+:ask$)";
/** The notices whose coming takes one of those away: a turn's nudge, a week's waivers run, a draft done, a sports game's final. */
const ENDS = "^(dturn:.+:nudge$|wran:|ddone:|sportsdone:)";

/** How long the bell keeps a notice (push-core.js takes older ones away as it writes newer ones). */
export const NOTES_KEPT_DAYS = 30;
const NOTES_SHOWN = 50;

/**
 * Which of these notices still hold: a reminder whose moment hasn't gone (reminderHolds; `markOn`: your mark on a season), a draft's turn
 * still to take, a second opinion you haven't given, a twist you haven't chosen, one nothing since has taken the place of (`keys`: every
 * notice you have, by its key). The list leaves the others out, and so does the dot's count (unreadNotes).
 */
async function holding(rows: { key: string | null }[], markOn: (seasonId: string) => number, keys = rows.map((r) => r.key ?? "")): Promise<(key: string | null) => boolean> {
  // A reminder's episode times, only for the seasons a reminder in the list is about.
  const reminded = [...new Set(rows.map((r) => /^remind:([^:]+):/.exec(r.key ?? "")?.[1]).filter((id): id is string => !!id && isUuid(id)))];
  // What the lines below still hang on, each only where a line of its kind is among them, asked together: up to four waits in a row.
  const asks = rows.map((r) => ASKED.exec(r.key ?? "")?.[1]).filter((id): id is string => !!id && isUuid(id));
  const twists = rows.map((r) => /^twist:([^:]+):(\d+):/.exec(r.key ?? "")).filter((m): m is RegExpExecArray => !!m && isUuid(m[1]));
  const turns = rows.map((r) => /^dturn:([^:]+):(\d+)(?::nudge)?$/.exec(r.key ?? "")).filter((m): m is RegExpExecArray => !!m && isUuid(m[1]));
  const [schedules, made, open, chosen] = await Promise.all([
    reminded.length ? seasonSchedules(reminded) : (new Map() as Awaited<ReturnType<typeof seasonSchedules>>),
    turns.length ? picksMade([...new Set(turns.map((m) => m[1]))]) : new Map<string, number>(),
    asks.length ? pool.query<{ id: string }>("SELECT id FROM result_opinions WHERE id = ANY($1::uuid[]) AND answer IS NULL", [asks]).then((x) => new Set(x.rows.map((o) => o.id))) : new Set<string>(),
    twists.length ? pool.query("SELECT league_id, episode FROM twist_choices WHERE league_id = ANY($1::uuid[])", [[...new Set(twists.map((m) => m[1]))]]).then((x) => new Set(x.rows.map((y) => `${y.league_id}:${y.episode}`))) : new Set<string>(),
  ]);
  const airedAt = (seasonId: string, n: number) => {
    const at = schedules.get(seasonId)?.episodes.find((e) => e.number === n)?.airAt;
    return at ? Date.parse(at) : null;
  };
  // A draft's turn (push-events.ts notifyDraftTurn, `dturn:<league>:<pick>`, and its nudge's `…:nudge`): gone once that pick is made (lane 6 part 21: three
  // "Your turn in the draft" lines sat in New after every one of those turns had passed and one draft was done: picksMade).
  // A turn its runner has nudged is said once, by the nudge (lane 6 part 27: two "Your turn in the draft" lines for one pick).
  const nudged = new Set(keys.map((k) => /^(dturn:[^:]+:\d+):nudge$/.exec(k)?.[1]).filter(Boolean));
  const turnHolds = (key: string | null) => {
    const m = /^dturn:([^:]+):(\d+)(?::nudge)?$/.exec(key ?? "");
    return !m || ((made.get(m[1]) ?? 0) < Number(m[2]) && !nudged.has(key ?? ""));
  };
  // A second opinion asked of you (push-events.ts notifyOpinion): gone once you've answered it.
  const askHolds = (key: string | null) => {
    const m = ASKED.exec(key ?? "");
    return !m || open.has(m[1]);
  };
  // A reminder of claims due once that week has run (waiver-pushes.js `wran:<league>:<week>:<run>`), however early: "Fill 2 spots by 8 PM" sat
  // under what the run did (lane 7 part 14's check).
  const ran = new Set(keys.map((k) => /^wran:([^:]+:[^:]+):/.exec(k)?.[1]).filter(Boolean));
  // And a secret draft that opened (push-events.ts notifyDraftOpen) once it's done.
  const drafted = new Set(keys.map((k) => /^ddone:(.+)$/.exec(k)?.[1]).filter(Boolean));
  const dueHolds = (key: string | null) => !ran.has(/^wremind:([^:]+:[^:]+):/.exec(key ?? "")?.[1]) && !drafted.has(/^dopen:(.+)$/.exec(key ?? "")?.[1]);
  // A twist to choose, once their choice is in.
  const twistHolds = (key: string | null) => {
    const m = /^twist:([^:]+):(\d+):/.exec(key ?? "");
    return !m || !chosen.has(`${m[1]}:${m[2]}`);
  };
  // A call that came true mid-game is said again at the game's final ("Right: you said Jets"): once, by the final (lane 6 part 61).
  const ended = new Set(keys.map((k) => /^sportsdone:([^:]+:\d+)$/.exec(k)?.[1]).filter(Boolean));
  const callHolds = (key: string | null) => !ended.has(/^sportscall:([^:]+:\d+):/.exec(key ?? "")?.[1]);
  return (key) => reminderHolds(key, markOn, airedAt) && turnHolds(key) && callHolds(key) && askHolds(key) && dueHolds(key) && twistHolds(key);
}

/**
 * The bell (GET /api/me/notifications): your notices, newest first, each as the guard lets it out now: one whose words give
 * away an episode you're not past (you moved where you are back, or turned Hide scores on since) reads as its safe words.
 */
export async function readNotes(userId: string): Promise<{ notes: Note[]; readAt: string | null; asOf: string }> {
  const asOf = new Date();
  const [{ rows }, { rows: read }, seen] = await Promise.all([
    pool.query(
      `SELECT n.id, n.type, n.key, n.title, n.body, n.link, n.created_at, n.season_id, n.spoils, n.safe, ${cardArtSql()} AS art_url,
              regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
         FROM notifications n LEFT JOIN show_seasons ss ON ss.id = n.season_id LEFT JOIN shows s ON s.id = ss.show_id
        WHERE n.user_id = $1 AND n.created_at > now() - interval '${NOTES_KEPT_DAYS} days'
        ORDER BY n.created_at DESC LIMIT ${NOTES_SHOWN}`,
      [userId]
    ),
    pool.query("SELECT notes_read_at FROM user_settings WHERE user_id = $1", [userId]),
    seenThroughAll(userId),
  ]);
  const readAt = (read[0]?.notes_read_at as Date | null) ?? null;
  const sportsHeld = rows.filter((r) => eventsOf(r).length);
  const [holds, [shownEvents, scores, behind]] = await Promise.all([
    holding(rows, (seasonId) => seen.get(seasonId) ?? 0),
    sportsHeld.length
      ? Promise.all([
          shownGames(userId),
          scoresFor(userId, sportsHeld.flatMap((r) => eventsOf(r).map((event) => ({ league: (r.league as string | null) ?? null, event })))),
          behindOn(userId, [...new Set(sportsHeld.flatMap(eventsOf))]),
        ])
      : ([new Map<string, number>(), new Map<string, { waits: boolean; shown: boolean }>(), new Set<string>()] as const),
  ]);
  // A sports game's held result (lane 6, sports/game-pushes.ts: safe.events): the result once each of its games is shown, or its score
  // doesn't wait for you (sports/score-switch.ts); and, held or not, not before your own clock has passed each one's final (lane 6 part 33, the NFL live
  // test's bug 3: behindOn). One that waited for someone behind (`safe.wait`) is out of the list till they've caught up or the morning.
  // A pay kept till your own clock reaches its period's end (lane 6 part 34, sports/game-pushes.ts: safe.until): out of the list till
  // then, and new from when your clock got there.
  const [shown, asks] = await Promise.all([heldShown(userId, rows, { shown: shownEvents, behind }), askedOf(userId, rows as { id: string; key: string | null; link: string; season_id: string | null }[], asOf)]);
  const heldNow = (r: (typeof rows)[number]) => {
    const events = (r.safe as { events?: string[] } | null)?.events;
    if (!Array.isArray(events)) return false;
    return events.some((e) => !shownEvents.has(String(e)) && ((scores.get(String(e))?.waits ?? true) || behind.has(String(e))));
  };
  return {
    readAt: readAt ? readAt.toISOString() : null,
    asOf: asOf.toISOString(),
    notes: rows
      .filter((r) => holds(r.key) && shown(r) !== null)
      .sort((a, b) => shown(b)!.at - shown(a)!.at)
      .map((r) => {
        const past = (Number.isInteger(r.spoils) && (!r.season_id || (seen.get(r.season_id) ?? 0) < r.spoils)) || shown(r)!.waiting || heldNow(r);
        const on = matchupOver(r.safe as { title?: unknown; events?: unknown } | null, r.league ?? null);
        const safe = (r.safe as { title: string; body: string } | null) ?? { title: "Results are in", body: "Reveal when you've watched." };
        const waited = past && shown(r)!.waiting;
        const words = waited ? waitedLine(safe) : past ? safe : { title: r.title, body: r.body };
        const key = (r.key as string | null) ?? "";
        const night = !past && NIGHT.test(key) ? nightPlace(words.title, words.body) : null;
        const asked = asks.get(r.id);
        const move = MOVES.find(([re]) => re.test(key));
        // A held result says nothing but that there's something to see, and opens where it asks first.
        const act = asked?.act ?? (move ? { do: "go" as const, label: move[1](words.title), href: r.link as string } : past || (READY.test(key) && !/couldn't/.test(words.title)) ? { do: "go" as const, label: "See it", href: r.link as string } : null);
        return {
          id: r.id,
          moment: momentOf(r.type),
          title: words.title,
          body: night?.body ?? words.body,
          link: r.link,
          at: new Date(shown(r)!.at).toISOString(),
          unread: !readAt || shown(r)!.at > readAt.getTime(),
          seasonId: r.season_id,
          art: r.art_url ?? null,
          // A sports game's end (game-pushes.ts) says right or wrong: its icon carries no verdict (part 4's check: a trophy on "You were
          // wrong"), so it reads as its own type here, the push's switch unchanged.
          // Lane 6 part 15: a season game's week and Squares' results too (a trophy sat on a lost week).
          type: /^(sportsdone|sportsweek|sportssq):/.test(r.key ?? "") ? "sportsFinal" : r.type,
          needs: !!asked?.needs || !!move,
          ...(BY_HOME.test(key) ? { move: true } : {}),
          ...(asked?.who ? { who: asked.who } : {}),
          // (A team's place is out of its teams, which nothing here counts.)
          ...(night ? { place: { ...night.place, ...(asked?.of && !/\bteam's\b/.test(`${words.title} ${words.body}`) ? { of: asked.of } : {}) } } : {}),
          ...(act ? { act } : {}),
          ...(asked?.done ? { done: asked.done } : {}),
          ...(past ? { held: true } : {}),
          ...(waited ? { waited: true } : {}),
          ...(on ? { on } : {}),
        };
      }),
  };
}

/** You've looked (POST /api/me/notifications { read, asOf }): the count starts again from when the list you looked at was read, so what came in
 *  while it was open is still new (left out, or not a time: now). It never goes back. */
export async function markNotesRead(userId: string, asOf?: unknown): Promise<void> {
  const at = typeof asOf === "string" && Number.isFinite(Date.parse(asOf)) ? new Date(asOf) : null;
  await pool.query(
    `INSERT INTO user_settings (user_id, notes_read_at) VALUES ($1, LEAST($2::timestamptz, now()))
     ON CONFLICT (user_id) DO UPDATE SET notes_read_at = GREATEST(user_settings.notes_read_at, EXCLUDED.notes_read_at), updated_at = now()`,
    [userId, at]
  );
}

type Kept = { created_at: Date | string; safe: unknown };
const waitOf = (r: { safe: unknown }) => (r.safe as { wait?: Waits } | null)?.wait ?? null;
/** The sports games a notice's words wait on: those whose scores it says, and those it waited for someone behind on. */
const eventsOf = (r: { safe: unknown }) => [...((r.safe as { events?: unknown[] } | null)?.events ?? []), ...(waitOf(r)?.events ?? [])].map(String);

/** How many picks each of these drafts has made, every one once its game's kickoff closed it (rule 2 for a draft, lane 6 part 22: the pick
 *  was never made), read from the league with its air times stamped, as every read is. */
const picksMade = async (leagueIds: string[]): Promise<Map<string, number>> =>
  new Map(
    await Promise.all(
      (await pool.query<{ id: string; state: LeagueState }>("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [leagueIds])).rows.map(async (x) => {
        await stampAirTimes(pool, x.state, x.id);
        return [x.id, StateLogic.DraftLogic.shut(x.state) ? Infinity : (x.state.draftPicksMade ?? 0)] as const;
      })
    )
  );

/** The sports games someone has shown, each with when (ms). */
const shownGames = (userId: string): Promise<Map<string, number>> =>
  pool.query("SELECT event_id, shown_at FROM sports_shown WHERE user_id = $1", [userId]).then((x) => new Map(x.rows.map((y) => [String(y.event_id), new Date(y.shown_at).getTime()])));

/** When each notice shows in the bell (ms), or null while it's kept: till your own clock reaches a moment (lane 6 part 34, Squares'
 *  pays: `safe.until`; moment-table.ts shownAt), or, a final you were behind on, till you've caught up or the next morning (part 65:
 *  `safe.wait`; waitedAt), `waiting` where it's the morning's and you're still behind. `had`: what the caller has read already. */
async function heldShown(userId: string, rows: Kept[], had?: { shown: Map<string, number>; behind: Set<string> }): Promise<(r: Kept) => { at: number; waiting: boolean } | null> {
  const waiting = [...new Set(rows.flatMap((r) => waitOf(r)?.events ?? []))];
  const now = Date.now();
  const [seen, behind] = !waiting.length
    ? [new Map<string, number>(), new Set<string>()]
    : had
      ? [had.shown, had.behind]
      : await Promise.all([shownGames(userId), behindOn(userId, waiting, now)]);
  const untilOf = (r: { safe: unknown }) => {
    const u = (r.safe as { until?: { event?: unknown; at?: unknown } } | null)?.until;
    return u && typeof u.event === "string" && typeof u.at === "number" ? { event: u.event, at: u.at } : null;
  };
  const events = [...new Set(rows.map(untilOf).filter((u) => !!u).map((u) => u!.event))];
  const moments = events.length ? await momentsOn(userId, events) : new Map<string, { moment: number; reached: (m: number) => number }>();
  return (r) => {
    const kept = new Date(r.created_at).getTime();
    const w = waitOf(r);
    if (w) return waitedAt(kept, w, (e) => behind.has(e) && !seen.has(e), (e) => seen.get(e) ?? null, now);
    const u = untilOf(r);
    const at = shownAt(kept, u, u ? moments.get(u.event) : undefined);
    return at === null ? null : { at, waiting: false };
  };
}

/** How many notices are newer than when you last looked (the home read's `notes`); a pay kept till your clock reaches it, or a final till
 *  you've caught up, once it's shown (lane 6 parts 34 and 65). As the list has them: one whose moment has gone (a draft's turn already
 *  taken) isn't new either (the live test of 12-22: a dot over an empty list). */
export async function unreadNotes(userId: string): Promise<number> {
  const since = `GREATEST(now() - interval '${NOTES_KEPT_DAYS} days', COALESCE((SELECT notes_read_at FROM user_settings WHERE user_id = $1), '-infinity'))`;
  const [{ rows }, { rows: lapsing }, { rows: kept }, { rows: read }] = await Promise.all([
    pool.query(`SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT COALESCE(safe ?| ARRAY['until', 'wait'], false) AND created_at > ${since}`, [userId]),
    pool.query(
      `SELECT n.key, ss.show_id FROM notifications n LEFT JOIN show_seasons ss ON ss.id = n.season_id
        WHERE n.user_id = $1 AND n.key ~ '${LAPSES}' AND NOT COALESCE(n.safe ?| ARRAY['until', 'wait'], false) AND n.created_at > ${since}`,
      [userId]
    ),
    pool.query(
      `SELECT n.key, n.created_at, n.safe, ss.show_id FROM notifications n LEFT JOIN show_seasons ss ON ss.id = n.season_id
        WHERE n.user_id = $1 AND n.safe ?| ARRAY['until', 'wait'] AND n.created_at > now() - interval '${NOTES_KEPT_DAYS} days'`,
      [userId]
    ),
    pool.query("SELECT notes_read_at FROM user_settings WHERE user_id = $1", [userId]),
  ]);
  const shown = kept.length ? await heldShown(userId, kept) : null;
  const readAt = read[0]?.notes_read_at ? new Date(read[0].notes_read_at).getTime() : -Infinity;
  const come = shown ? kept.filter((r) => (shown(r)?.at ?? -Infinity) > readAt) : [];
  // (One kept till your clock got there can have gone too: a call that came true, once its game's final says it.)
  const may = [...lapsing, ...come.filter((r) => new RegExp(LAPSES).test(r.key ?? ""))];
  return (rows[0]?.n ?? 0) + come.length - (may.length ? await gone(userId, may) : 0);
}

/** How many of these notices' moments have gone (holding). Your marks are read for the shows a reminder's about alone, never every season you
 *  follow: Home asks this each time it opens. */
async function gone(userId: string, rows: { key: string | null; show_id: string | null }[]): Promise<number> {
  const shows = [...new Set(rows.filter((r) => r.key?.startsWith("remind:") && r.show_id).map((r) => r.show_id!))];
  const [marks, ends] = await Promise.all([
    Promise.all(shows.map((id) => seenThroughAll(userId, pool, id))),
    pool.query<{ key: string }>(`SELECT key FROM notifications WHERE user_id = $1 AND key ~ '${ENDS}' AND created_at > now() - interval '${NOTES_KEPT_DAYS} days'`, [userId]),
  ]);
  const seen = new Map(marks.flatMap((m) => [...m]));
  const holds = await holding(rows, (seasonId) => seen.get(seasonId) ?? 0, ends.rows.map((r) => r.key));
  return rows.filter((r) => !holds(r.key)).length;
}

// ---------- your time zone ----------

/** Whether a string is a time zone this server knows ("America/Los_Angeles"). */
export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Keeps the time zone your phone says (the home read's and classic's /api/me `?tz=`), so a push says your time: written only
 * when it's new or changed (a row the update leaves alone isn't written at all).
 */
export async function keepTimeZone(userId: string, tz: unknown): Promise<void> {
  if (!isTimeZone(tz)) return;
  await pool.query(
    `INSERT INTO user_settings (user_id, tz) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET tz = EXCLUDED.tz, updated_at = now() WHERE user_settings.tz IS DISTINCT FROM EXCLUDED.tz`,
    [userId, tz]
  );
}
