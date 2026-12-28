import { deviceName } from "@/lib/device-name";
import { cameSaid, type Came } from "@/lib/new-account";
import { ALONE_HEADER } from "@/lib/alone-header";
import { arrivalWords, AWAY_MS, deviceKind, isDoor, placeOf, type Arrived } from "@/lib/visits";
import { GUEST_SQL } from "./guests";
import { pool } from "./pool";
import { sendPush, type PushReader } from "./push-core";
import { personName } from "./person-name";

// Somebody's here (docs/RELEASE-ARRIVALS.md; the user, 2026-12-23: "an admin only push alert, when someone logs in ... I can then tap on it to
// see there timeline of what they've been doing"). Two things, both noticed where a visit already was (auth-helpers.ts touchLastSeen), from
// what every request says of itself, and both done after the answer:
//   - an arrival (came): back after an hour away, a new account (as it's made: new-accounts.ts), or signed in on something new. A push to site admins, never kept in the bell.
//   - where they are (step): the page a request came from (its Referer), a row in user_steps (0505) as they go somewhere different. While they watch
//     something by themselves (src/new/just-me.ts: "Nobody can see you"), nothing's kept at all: no page, no arrival, and the page they chose it on goes.
//
// What it costs the live server: nothing a visitor waits for, and no trip of its own for a request. A request is a look in a map here; a row waits
// up to 5 seconds and goes with everybody else's in one statement (a trip of 16 ms), at most one a minute for people who stay where they are. An
// arrival is three reads and a push. A failure is logged and dropped.
//
// One server process (looks.ts says why it's kept on globalThis): a restart forgets who's where, so a gathered alert starts over and a page is
// written again. ARRIVALS=off turns both off; the preview service's made-up people never come here.

const on = () => process.env.ARRIVALS !== "off" && process.env.PREVIEW_SERVICE !== "1";
/** A development check's own clock (scripts/dev-test/check-arrivals.js); nothing in production. */
const dev = (name: string, otherwise: number) => (process.env.NODE_ENV !== "production" && Number(process.env[name])) || otherwise;

/** Arrivals this close to a first one are the one alert, grown. */
export const gatherFor = () => dev("ARRIVALS_GATHER_MS", 15 * 60_000);
/** And it grows at most this often. */
export const growEvery = () => dev("ARRIVALS_GROW_MS", 60_000);
/** After the answer, and the rest of the burst a page opens with. */
const SETTLE_MS = 2000;
/** A session made this lately is a sign-in, not somebody still signed in. */
const FRESH_MS = 10 * 60_000;
/** A new account's first visit; one older with nothing kept (a restored database) is only somebody here. */
const NEW_ACCOUNT_MS = 7 * 86_400_000;

const FLUSH_MS = 5000;
/** While they stay on one page, how often its row is told so. */
const STAY_MS = 60_000;
/** Back on a page this soon is still on it: two windows side by side, each asking for itself, aren't somebody going to and fro. */
const SAME_MS = 60_000;
/** A request sent before the last one may be met after it, by this much at the most. */
const LATE_MS = 10_000;
/** The most rows one sign-in makes in an hour. */
const MOST_AN_HOUR = 200;
const KEEP_DAYS = 30;

interface Row {
  userId: string;
  at: number;
  until: number;
  device: string | null;
  step: string;
  saved: number;
}
interface Here {
  userId: string;
  referer: string | null;
  device: string;
  row: Row | null;
  recent: Map<string, Row>;
  seen: number;
  /** When their phone last said they're watching something by themselves (0: never, or they aren't now). */
  alone: number;
  hour: number;
  made: number;
}
interface Gathering {
  id: string;
  from: number;
  who: Arrived[];
  sent: number;
  told: Set<string>;
  timer: NodeJS.Timeout | null;
}

const shared = ((globalThis as { __gysVisits?: { here: Map<string, Here>; dirty: Set<Row>; flush: NodeJS.Timeout | null; due: number; last: Map<string, number>; gathering: Gathering | null; gone: Row[] } }).__gysVisits ??= {
  here: new Map(),
  dirty: new Set(),
  flush: null,
  due: 0,
  last: new Map(),
  gathering: null,
  gone: [] as Row[],
});

export interface Visitor {
  userId: string;
  sessionId: string;
  /** When they signed in. */
  signedInAt: number;
}

// ---------- where they are ----------

function write(row: Row, wait = FLUSH_MS) {
  shared.dirty.add(row);
  const due = Date.now() + wait;
  if (shared.flush && shared.due <= due) return;
  if (shared.flush) clearTimeout(shared.flush);
  shared.due = due;
  shared.flush = setTimeout(() => void flushSteps(), wait).unref();
}

/** Somebody's request: the page it came from. True as a sign-in is first met. */
export function step(req: Request, who: Visitor): boolean {
  if (!on()) return false;
  const now = Date.now();
  let h = shared.here.get(who.sessionId);
  const met = !h;
  if (!h) shared.here.set(who.sessionId, (h = { userId: who.userId, referer: null, device: deviceName(req.headers.get("user-agent")).slice(0, 60), row: null, recent: new Map(), seen: now, alone: 0, hour: now, made: 0 }));
  h.seen = now;
  if (req.headers.get(ALONE_HEADER)) {
    h.alone = now;
    // The page they chose it on goes: it would have said which.
    if (h.row && isDoor(h.row.step)) forget(h, h.row);
    h.row = null;
    h.referer = null;
    return false;
  }
  const from = req.headers.get("referer");
  const place = from && from !== h.referer ? placeOf(from) : null;
  // One sent just before they chose it, answered just after, isn't them going back to its page.
  if (from && !(place && isDoor(place) && now - h.alone < LATE_MS)) {
    h.referer = from;
    if (place && place !== h.row?.step) {
      const was = h.recent.get(place);
      h.row = was && now - was.until < SAME_MS ? was : add(h, place, now);
    }
  }
  const row = h.row;
  if (row) {
    row.until = Math.max(row.until, now);
    if (now - row.saved >= STAY_MS) {
      row.saved = now;
      write(row, STAY_MS);
    }
  }
  return met && now - who.signedInAt < FRESH_MS;
}

/** A row taken back, written or not. */
function forget(h: Here, row: Row) {
  h.recent.delete(row.step);
  shared.dirty.delete(row);
  shared.gone.push(row);
  if (!shared.flush) {
    shared.due = Date.now() + FLUSH_MS;
    shared.flush = setTimeout(() => void flushSteps(), FLUSH_MS).unref();
  }
}

function add(h: Here, place: string, now: number): Row | null {
  if (now - h.hour >= 3_600_000) {
    h.hour = now;
    h.made = 0;
  }
  if (++h.made > MOST_AN_HOUR) return h.row;
  // One person's rows never share a moment (the table's key).
  const at = Math.max(now, (shared.last.get(h.userId) ?? 0) + 1);
  shared.last.set(h.userId, at);
  const row: Row = { userId: h.userId, at, until: at, device: h.device, step: place, saved: now };
  if (!place.startsWith("move:")) h.recent.set(place, row);
  write(row);
  return row;
}

/** Somebody saved a pick, a lineup or a draft pick in a game (db.ts withLeagueLock, once it's committed). Only their own doing: an admin acting as
 *  them was never met here as them. */
export function moved(userId: string, leagueId: string): void {
  try {
    if (!on()) return;
    const now = Date.now();
    const h = [...shared.here.values()].filter((x) => x.userId === userId && now - x.seen < 60_000).sort((a, b) => b.seen - a.seen)[0];
    // (By themselves, a pick is part of what they're watching.)
    if (h && now - h.alone > 60_000) add(h, `move:${leagueId}`, now);
  } catch (e) {
    console.warn("[visits] a move:", (e as Error).message);
  }
}

/** What's waiting, written: one statement for everybody. A read of the timeline does it first, so a tap on the alert finds them. */
export async function flushSteps(): Promise<void> {
  if (shared.flush) clearTimeout(shared.flush);
  shared.flush = null;
  const now = Date.now();
  for (const [id, h] of shared.here) {
    if (now - h.seen > AWAY_MS) shared.here.delete(id);
    else for (const [place, r] of h.recent) if (now - r.until > SAME_MS && r !== h.row) h.recent.delete(place);
  }
  const rows = [...shared.dirty];
  shared.dirty.clear();
  const gone = shared.gone.splice(0);
  if (!rows.length && !gone.length) return;
  try {
    const iso = (ms: number) => new Date(ms).toISOString();
    if (gone.length)
      await pool.query("DELETE FROM user_steps s USING unnest($1::text[], $2::timestamptz[]) AS x(user_id, at) WHERE s.user_id = x.user_id AND s.at = x.at", [gone.map((r) => r.userId), gone.map((r) => iso(r.at))]);
    if (!rows.length) return;
    // Somebody whose account went meanwhile has no row to hold up the rest.
    await pool.query(
      `INSERT INTO user_steps (user_id, at, until, device, step)
       SELECT x.user_id, x.at, x.until, x.device, x.step FROM unnest($1::text[], $2::timestamptz[], $3::timestamptz[], $4::text[], $5::text[]) AS x(user_id, at, until, device, step)
         JOIN "user" u ON u.id = x.user_id
       ON CONFLICT (user_id, at) DO UPDATE SET until = GREATEST(user_steps.until, EXCLUDED.until), step = EXCLUDED.step`,
      [rows.map((r) => r.userId), rows.map((r) => iso(r.at)), rows.map((r) => iso(r.until)), rows.map((r) => r.device), rows.map((r) => r.step)]
    );
  } catch (e) {
    console.warn(`[visits] ${rows.length} not written:`, (e as Error).message);
  }
}

/** Sign-ins that have run out, and links to a new password (the daily job): nobody can come in by one, and it says which browser it was. (Somebody never seen since we've kept that was last here as they signed
 *  in: last-active.ts.) */
export async function pruneSignIns(): Promise<void> {
  await pool.query(`INSERT INTO user_last_seen (user_id, last_seen_at) SELECT "userId", max("createdAt") FROM session WHERE "impersonatedBy" IS NULL GROUP BY "userId" ON CONFLICT (user_id) DO NOTHING`);
  await pool.query(`DELETE FROM session WHERE "expiresAt" < now()`);
  await pool.query(`DELETE FROM verification WHERE "expiresAt" < now()`);
}

/** Rows past their thirty days (the daily listings job): the pages, and what each visit said of itself (whereabouts.ts). */
export async function pruneSteps(): Promise<void> {
  await pool.query("DELETE FROM user_steps WHERE at < now() - make_interval(days => $1)", [KEEP_DAYS]);
  await pool.query("DELETE FROM visit_about WHERE at < now() - make_interval(days => $1)", [KEEP_DAYS]);
}

// ---------- an arrival ----------

/** Somebody's here, as touchLastSeen stamped them: `last`, when they were before this (null: never); `fresh`, they've just signed in. */
export function came(who: Visitor, last: number | null, fresh: boolean): void {
  if (!on()) return;
  const at = Date.now();
  const away = last === null || at - last >= AWAY_MS;
  if (!away && !fresh) return;
  setTimeout(() => {
    arrived(who, at, last, away, fresh).catch((e) => console.warn("[visits] an arrival:", (e as Error).message));
  }, SETTLE_MS).unref();
}

/** A check's account (zt-), which nobody's told about; a check of this names the ones that count. */
export function madeUp(id: string, username: string | null): boolean {
  const counts = process.env.NODE_ENV !== "production" ? process.env.ARRIVALS_COUNT : undefined;
  if (counts && username?.startsWith(counts)) return false;
  return /^zt[-_]/i.test(id) || /^zt[-_]/i.test(username ?? "");
}

async function arrived(who: Visitor, at: number, last: number | null, away: boolean, fresh: boolean) {
  const { rows } = await pool.query(
    `SELECT u.name, u.username, u."createdAt" AS made, u.approved, u.role,
            EXISTS (SELECT 1 FROM new_accounts n WHERE n.user_id = u.id) AS told, ${GUEST_SQL("u")} AS guest,
            (SELECT s."userAgent" FROM session s WHERE s.id = $2) AS here,
            ARRAY(SELECT s."userAgent" FROM session s WHERE s."userId" = u.id AND s.id <> $2 AND s."impersonatedBy" IS NULL AND s."userAgent" IS NOT NULL
                  UNION SELECT p.user_agent FROM push_subscriptions p WHERE p.user_id = u.id AND p.user_agent IS NOT NULL) AS agents,
            ARRAY(SELECT DISTINCT x.device FROM user_steps x WHERE x.user_id = u.id AND x.at < $3 AND x.device IS NOT NULL) AS devices
       FROM "user" u WHERE u.id = $1`,
    [who.userId, who.sessionId, new Date(Math.min(at, who.signedInAt)).toISOString()]
  );
  const u = rows[0];
  // Their account was told of as it was made (new-accounts.ts): its first visit's the same news. (And a lobby's guest is said that once, however often they're back.)
  if (!u || u.guest || madeUp(who.userId, u.username) || (u.told && last === null)) return;
  const device = deviceKind(deviceName(u.here));
  const known = new Set([...(u.agents as string[]).map(deviceName), ...(u.devices as string[])].map(deviceKind));
  const how: Arrived["how"] = last === null && at - new Date(u.made).getTime() < NEW_ACCOUNT_MS ? "new" : fresh && known.size && !known.has(device) ? "device" : "back";
  if (how === "back" && !away) return;
  gather({ userId: who.userId, name: personName(u), at, last, how, device, waiting: u.approved === false && u.role !== "admin" });
}

/** An account that's just been made (new-accounts.ts), however soon they're here with it. */
export function newHere(a: { userId: string; name: string; at: number; waiting: boolean; about?: string | null } & Came): void {
  if (on()) gather({ userId: a.userId, name: a.name, at: a.at, last: null, how: "new", came: [cameSaid(a), a.about].filter(Boolean).join(". "), waiting: a.waiting, ...(a.way === "lobby" ? { guest: true } : {}) });
}

/** The first to come is told of at once. Whoever comes in the quarter of an hour after joins that alert, which grows on the phone without buzzing
 *  again, once a minute at most: three friends on a Wednesday are one. */
function gather(a: Arrived) {
  let g = shared.gathering;
  if (!g || a.at - g.from >= gatherFor()) shared.gathering = g = { id: a.at.toString(36), from: a.at, who: [], sent: 0, told: new Set(), timer: null };
  if (g.who.some((x) => x.userId === a.userId)) return;
  g.who.push(a);
  if (g.timer) return;
  const now = g;
  g.timer = setTimeout(() => void tell(now), Math.max(0, g.sent + growEvery() - Date.now()));
  g.timer.unref();
}

/** What a tap opens: what they've been doing; for somebody new, or waiting, their page, where Let in is; for several, who's here. */
const opens = (who: Arrived[]) => (who.length > 1 ? "/desk/people" : `/desk/person/${who[0].userId}${who[0].waiting || who[0].how === "new" ? "" : "/visits"}`);

async function tell(g: Gathering) {
  g.timer = null;
  g.sent = Date.now();
  await tellAdmins(`here-${g.id}`, g.told, (reader, tz) => {
    // Never about yourself.
    const who = g.who.filter((a) => a.userId !== reader.userId);
    return who.length ? { ...arrivalWords(who, tz), next: opens(who), quiet: who.every((a) => a.guest) } : null;
  });
}

/** One alert to every site admin whose "Somebody's here" is on, grown quietly for whoever's had it (`told`). Never throws. The party game's come by here too (party-came.ts). */
export async function tellAdmins(tag: string, told: Set<string>, words: (reader: PushReader, tz: string) => { title: string; body: string; next: string; /** Without a sound, the first time too. */ quiet?: boolean } | null): Promise<void> {
  if (!on()) return;
  try {
    const { rows } = await pool.query(`SELECT id FROM "user" WHERE role = 'admin' AND banned IS NOT TRUE`);
    const ids = rows.map((r) => r.id as string);
    const had = new Set(told);
    await sendPush(
      pool,
      ids,
      "arrival",
      (reader: PushReader) => {
        const w = words(reader, reader.tz || "America/New_York");
        if (!w) return null;
        told.add(reader.userId);
        return { ...w, tag, quiet: !!w.quiet || had.has(reader.userId) };
      },
      // Only a push: the timeline is what's kept.
      { bell: false }
    );
  } catch (e) {
    console.warn("[visits] telling:", (e as Error).message);
  }
}
