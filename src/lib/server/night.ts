import { createHmac, timingSafeEqual } from "crypto";
import { isUuid } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { asWatcher, beatOwnSession, beatTogether, watchersOn } from "./watch-sessions";
import type { Watcher } from "@/lib/game/watch-along";

// Live nights (docs/PLAN-settle-once.md step 4a): one cheap ask for the night in place of the watch along's polls (its reactions
// every 5 s, its calls every 8 s, the chat's badge every 30 s). The watch along's full reads (watchRead, callsRead) hand the phone
// a ticket and the room's version; the phone then asks `GET /api/night/[seasonId]/[n]?t=` for the version alone, and reads the
// night again only when it moves, or when its clock reaches the moment the reads said the next thing already said is due (their
// `next`). The ask checks the ticket's signature instead of the session table, and reads one row (migration 0479's room_versions).
// Who's on rides along every 30 s (`on=1`), the watch along's heartbeat every 20 s (`beat=1`).
//
// Off (`NIGHT_ASK=off`, or no BETTER_AUTH_SECRET): the reads hand out no ticket, so the phone keeps its polls.

/** The season's own room (migration 0479): what reaches every couch on it (research's results, others' marks once it's in). */
export const SEASON_ROOM = "00000000-0000-0000-0000-000000000000";
/** A ticket is good for an hour; every full read hands out a fresh one, and the phone reads at least once a minute while it runs. */
const TICKET_MS = 60 * 60_000;

/** What a ticket says: who, the couch (null: alone), the season and episode, whether who's on is theirs to be told, until when. */
export interface NightTicket {
  u: string;
  c: string | null;
  s: string;
  n: number;
  /** Told who's on (a member of a couch with others on it): watch-along.ts nowOn's rule. */
  w: boolean;
  /** Good until (ms since 1970). */
  x: number;
}

function key(): Buffer | null {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || process.env.NIGHT_ASK === "off") return null;
  return createHmac("sha256", secret).update("gys night ticket v1").digest();
}

/** A ticket for the night's ask, or null while the ask is off (the phone keeps its polls). */
export function signTicket(t: Omit<NightTicket, "x">, now = Date.now()): string | null {
  const k = key();
  if (!k) return null;
  const body = Buffer.from(JSON.stringify({ ...t, x: now + TICKET_MS })).toString("base64url");
  return `${body}.${createHmac("sha256", k).update(body).digest("base64url")}`;
}

/** The ticket, checked: signed here, for this season and episode, not expired. 401 otherwise (the phone reads again for a fresh one). */
export function readTicket(raw: unknown, seasonId: string, n: number, now = Date.now()): NightTicket {
  const k = key();
  // Turned off since the ticket was handed out: the phone goes back to its polls.
  if (!k) throw new HttpError(404, "Not here");
  if (typeof raw !== "string" || raw.length > 1000) throw new HttpError(401, "No ticket");
  const [body, sig, extra] = raw.split(".");
  if (!body || !sig || extra !== undefined) throw new HttpError(401, "Not a ticket");
  const want = createHmac("sha256", k).update(body).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new HttpError(401, "Not a ticket");
  let t: NightTicket;
  try {
    t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as NightTicket;
  } catch {
    throw new HttpError(401, "Not a ticket");
  }
  if (t.s !== seasonId || t.n !== n) throw new HttpError(401, "Another night's ticket");
  if (!(t.x > now)) throw new HttpError(401, "Ticket expired");
  return t;
}

/** The room's version and the season's, as one string ("room.season"); alone, only the season's moves anything. */
export async function roomVersion(seasonId: string, couchId: string | null): Promise<string> {
  const { rows } = await pool.query<{ couch_id: string; v: string }>(
    "SELECT couch_id, v::text AS v FROM room_versions WHERE season_id = $1 AND couch_id = ANY($2::uuid[])",
    [seasonId, couchId ? [couchId, SEASON_ROOM] : [SEASON_ROOM]]
  );
  const of = (c: string) => rows.find((r) => r.couch_id === c)?.v ?? "0";
  return `${couchId ? of(couchId) : "0"}.${of(SEASON_ROOM)}`;
}

/** What a full read hands the phone for the night's ask: the ticket, and the room's version as the read saw it. */
export interface NightStart {
  ticket: string;
  v: string;
}

/** The night's ask's answer: the room's version; with `on`, who else on the couch is watching this episode along now. */
export interface NightAnswer {
  v: string;
  now?: Watcher[];
}

/** The night's ask: the room's version, the heartbeat when it's due (`beat`; together, the session's), who's on with `on`. */
export async function nightAsk(t: NightTicket, q: { beat?: boolean; on?: boolean; together?: string | null }): Promise<NightAnswer> {
  const together = q.together && isUuid(q.together) ? q.together : null;
  const [v, now] = await Promise.all([
    roomVersion(t.s, t.c),
    q.on && t.c && t.w ? watchersOn(t.u, t.c, { seasonId: t.s, episode: t.n }).then((rows) => rows.map(asWatcher)) : Promise.resolve(undefined),
    // The heartbeat writes seen_at, which moves no version (migration 0479): who's on is read every 30 s instead.
    q.beat && t.c ? (together ? beatTogether(t.u, together, false) : beatOwnSession(t.u, t.s, t.n, t.c, false)) : Promise.resolve(false),
  ]);
  return now ? { v, now } : { v };
}

/**
 * The next moment a read's answer changes with nothing written: on your clock (`ms`, into the episode) and on the wall's (`wall`,
 * ms since 1970), each null when there's none. Generous on purpose: an extra moment costs one read, a missed one waits for the
 * phone's once-a-minute read.
 */
export interface NightNext {
  ms: number | null;
  wall: number | null;
}

/** The earliest of `xs` after `after` (null for none). */
export function firstAfter(xs: Iterable<number | null | undefined>, after: number): number | null {
  let best: number | null = null;
  for (const x of xs) if (x != null && Number.isFinite(x) && x > after && (best === null || x < best)) best = x;
  return best;
}

/** Two reads' next moments as one: the earlier of each. */
export function sooner(a: NightNext, b: NightNext): NightNext {
  const min = (x: number | null, y: number | null) => (x === null ? y : y === null ? x : Math.min(x, y));
  return { ms: min(a.ms, b.ms), wall: min(a.wall, b.wall) };
}
