import { randomInt } from "node:crypto";
import type { PoolClient } from "pg";
import { alike, nameOf } from "../../../rooms/src/filter";
import { isOurs, tidyLetters } from "@/lib/letters";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool, tx } from "./db";
import { Door, newLetters } from "./letters-gate";
import { PERSON_NAME_SQL } from "./person-name";
import { liftLines, putLines } from "./said-write";
import { remember } from "./sports/held";
import { couchGone, couchHere, dropHere, hereNow, letBack, type Room } from "./sports/here";
import { locksFor } from "./sports/lock-in";

// Letters, on the couch's own watch along of a game (docs/design-round/one-room-shape.md, step 3; migration 0522): four of them, and somebody who isn't on
// the couch is in it too, while it's on. The user: "any and every watch along starts a private lobby"; the main session, 2026-12-25, for what follows.
//
//   who      anybody on the couch turns them on, sends them, turns them off and takes somebody out. Off, nobody new comes in; whoever's in stays
//   in       a guest is in that one game's watch along: its talk from the second they came, and who's on it. Nothing else of the couch's, nor its name or id:
//            their phone says `pass`, which only this file knows the couch by (guestIn)
//   out      taken out: at once, and the letters change, so nobody comes back in by the old ones. What they'd said that night goes with them, with an Undo
//   over     half an hour after the final, or as the last of the couch has gone (sports/here.ts couchGone): it's the couch's
//
// What stops them being tried till they work, and the talk being filled, is letters-gate.ts. scripts/dev-test/check-letters.js tries each of these on purpose.

/** At once, by the letters. */
export const MOST = 25;
/** New letters are ones nobody's had for this long: an old message never opens somebody else's. */
const REST = "90 days";
/** What's said of a game is over this long after it is; and with nothing kept of when that was, this long after its letters were made. */
const AFTER = "30 minutes";
const OLDEST = "12 hours";
const OVER = (t: string) =>
  `(${t}.made_at < now() - interval '${OLDEST}' OR EXISTS (SELECT 1 FROM sports_events e_ WHERE e_.league = ${t}.league AND e_.event_id = ${t}.event_id AND e_.final_at < now() - interval '${AFTER}'))`;

type Queryable = Pick<PoolClient, "query">;

export interface Side {
  id: string;
  short: string;
  abbr: string | null;
  color: string | null;
  alt?: string | null;
}
/** The game, as its door says it: never its score. Away, then home. */
export interface GameSaid {
  name: string;
  at: string | null;
  sides: Side[];
}
export interface Face {
  userId: string;
  name: string;
  face: string | null;
  colour: string | null;
}

const words = (x: unknown, most: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, most) : "");
/** The game, from the phone of somebody on the couch who has it open. */
function gameFrom(x: unknown): GameSaid {
  const g = (x ?? {}) as { name?: unknown; at?: unknown; sides?: unknown };
  const at = typeof g.at === "string" ? new Date(g.at) : null;
  const sides = (Array.isArray(g.sides) ? g.sides : []).slice(0, 2).map((s) => ({
    id: words((s as Side)?.id, 40),
    short: words((s as Side)?.short, 24),
    abbr: words((s as Side)?.abbr, 5) || null,
    color: /^[0-9a-f]{6}$/i.test(String((s as Side)?.color)) ? String((s as Side).color) : null,
    ...(/^[0-9a-f]{6}$/i.test(String((s as Side)?.alt)) && { alt: String((s as Side).alt) }),
  }));
  const name = words(g.name, 80);
  if (!name || sides.length !== 2 || sides.some((s) => !s.id || !s.short)) throw new HttpError(400, "Which game?");
  return { name, at: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null, sides };
}
function nightFrom(couchId: unknown, league: unknown, event: unknown): Room {
  if (typeof couchId !== "string" || !isUuid(couchId)) throw new HttpError(400, "couch required");
  if (typeof league !== "string" || !/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || typeof event !== "string" || !/^[\w.-]{1,40}$/.test(event)) throw new HttpError(400, "Which game?");
  return { couchId, league, event };
}

const FACE = `u.id AS user_id, ${PERSON_NAME_SQL("u")} AS name, s_.face, s_.colour`;
const faceOf = (r: { user_id: string; name: string; face: string | null; colour: string | null }): Face => ({ userId: r.user_id, name: r.name, face: r.face, colour: r.colour });

// ---------- a night, as the couch has it ----------

/** Somebody who's in it by the letters, or was. */
export interface Guest extends Face {
  /** Whose letters they came by. */
  by: { userId: string; name: string } | null;
  cameAt: string;
  /** Who they say wins: a side's id. */
  pick: string | null;
  in: boolean;
}
export interface Night {
  /** The letters there are, whether or not they're letting anybody in. */
  letters: string | null;
  open: boolean;
  guests: Guest[];
}

// Every phone on it asks every five seconds, and it hardly ever changes: kept here a while, and read again as soon as this process changes it.
const kept = ((globalThis as { gysNights?: Map<string, { at: number; night: Night }> }).gysNights ??= new Map());
const KEEP_MS = 20_000;
const keyOf = (n: Room) => `${n.couchId}|${n.league}|${n.event}`;
const changed = (n: Room) => void kept.delete(keyOf(n));

export async function nightOn(n: Room): Promise<Night> {
  const had = kept.get(keyOf(n));
  if (had && Date.now() - had.at < KEEP_MS) return had.night;
  const [{ rows: ls }, { rows: gs }] = await Promise.all([
    pool.query(`SELECT letters, open AND NOT ${OVER("l")} AS open FROM watch_letters l WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL`, [n.couchId, n.event]),
    pool.query(
      `SELECT ${FACE}, g.came_at, g.pick, g.out_at IS NULL AS here, b.id AS by_id, ${PERSON_NAME_SQL("b")} AS by_name
         FROM watch_guests g JOIN "user" u ON u.id = g.user_id LEFT JOIN user_settings s_ ON s_.user_id = u.id LEFT JOIN "user" b ON b.id = g.sent_by
        WHERE g.couch_id = $1 AND g.event_id = $2 AND g.out_why IS DISTINCT FROM 'taken' ORDER BY g.came_at`,
      [n.couchId, n.event]
    ),
  ]);
  const night: Night = {
    letters: (ls[0]?.letters as string) ?? null,
    open: !!ls[0]?.open,
    guests: gs.map((g) => ({ ...faceOf(g), by: g.by_id ? { userId: g.by_id, name: g.by_name } : null, cameAt: g.came_at.toISOString(), pick: g.pick, in: g.here })),
  };
  kept.set(keyOf(n), { at: Date.now(), night });
  if (kept.size > 2_000) kept.delete(kept.keys().next().value!);
  return night;
}

/** Its letters now, locked for whoever's changing them. */
async function lettersNow(db: Queryable, n: Room): Promise<{ letters: string; open: boolean; made_by: string; game: GameSaid; made_at: Date } | null> {
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`letters:${n.couchId}:${n.event}`]);
  return (await db.query("SELECT letters, open, made_by, game, made_at FROM watch_letters WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event])).rows[0] ?? null;
}
async function make(db: Queryable, n: Room, game: GameSaid, by: string, open: boolean): Promise<string> {
  // Whatever's left on from a night long over is let go of.
  await db.query(`UPDATE watch_letters SET ended_at = now() WHERE ended_at IS NULL AND made_at < now() - interval '${OLDEST}'`);
  for (let i = 0; i < 40; i++) {
    const letters = newLetters(() => randomInt(1 << 30) / (1 << 30));
    const { rowCount } = await db.query(
      `INSERT INTO watch_letters (letters, couch_id, league, event_id, game, made_by, open)
       SELECT $1, $2, $3, $4, $5, $6, $7 WHERE NOT EXISTS (SELECT 1 FROM watch_letters WHERE letters = $1 AND made_at > now() - interval '${REST}')
       ON CONFLICT DO NOTHING`,
      [letters, n.couchId, n.league, n.event, JSON.stringify(game), by, open]
    );
    if (rowCount) return letters;
  }
  throw new HttpError(500, "Couldn't make the letters. Try again.");
}

/** The switch: on, there are letters, the same ones as before it was off; off, nobody new comes in by them, and whoever's in stays. */
export async function setLetters(user: SessionUser, body: { couch?: unknown; league?: unknown; event?: unknown; on?: unknown; game?: unknown }): Promise<Night> {
  const n = nightFrom(body.couch, body.league, body.event);
  if ((await requireCouch(user, n.couchId)) === "viewer") throw new HttpError(403, "Only people on the couch let people in");
  const game = body.on === false ? null : gameFrom(body.game);
  await tx(async (db) => {
    const now = await lettersNow(db, n);
    if (!game) return void (now && (await db.query("UPDATE watch_letters SET open = false WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event])));
    const { rows } = await db.query(`SELECT EXISTS (SELECT 1 FROM sports_events e WHERE e.league = $1 AND e.event_id = $2 AND e.final_at < now() - interval '${AFTER}') AS over`, [n.league, n.event]);
    if (rows[0].over) throw new HttpError(409, "That game's over");
    if (now && Date.now() - now.made_at.getTime() < 12 * 3_600_000) await db.query("UPDATE watch_letters SET open = true WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event]);
    else await make(db, n, game, user.id, true);
  });
  changed(n);
  return nightOn(n);
}
/** Somebody's turned to Just me on a game (src/new/just-me.ts): its letters let nobody else in, unless there's anybody else from that couch on it. */
export async function shutBehind(userId: string, event: string): Promise<void> {
  const { rows } = await pool.query("SELECT l.couch_id, l.league FROM watch_letters l JOIN couch_members cm ON cm.couch_id = l.couch_id AND cm.user_id = $1 WHERE l.event_id = $2 AND l.ended_at IS NULL AND l.open", [userId, event]);
  for (const r of rows) {
    const n: Room = { couchId: r.couch_id, league: r.league, event };
    if (couchHere(n, userId)) continue;
    await pool.query("UPDATE watch_letters SET open = false WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, event]);
    changed(n);
  }
}

/** Out, by anybody on the couch: at once, with what they'd said tonight, and new letters, since they had the old ones. */
export async function takeOut(user: SessionUser, body: { couch?: unknown; league?: unknown; event?: unknown; who?: unknown }): Promise<Night> {
  const n = nightFrom(body.couch, body.league, body.event);
  if ((await requireCouch(user, n.couchId)) === "viewer") throw new HttpError(403, "Only people on the couch take somebody out");
  const who = typeof body.who === "string" ? body.who : "";
  await tx(async (db) => {
    const now = await lettersNow(db, n);
    const { rows: g } = await db.query("SELECT id FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND user_id = $3 AND out_at IS NULL FOR UPDATE", [n.couchId, n.event, who]);
    if (!g.length) throw new HttpError(404, "They're not in it now");
    const gone = await liftLines(db, { couchId: n.couchId, league: n.league, event: n.event, userId: who });
    await db.query("UPDATE watch_guests SET out_at = now(), out_why = 'taken', lines = $2 WHERE id = $1", [g[0].id, JSON.stringify(gone)]);
    if (!now) return;
    await db.query("UPDATE watch_letters SET ended_at = now() WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event]);
    await make(db, n, now.game, now.made_by, now.open);
  });
  dropHere(who, n);
  changed(n);
  return nightOn(n);
}
/** Taken out by mistake: back in as they were, what they'd said with them, and the letters as they were too, if it's their going that changed them and nobody's
 *  come by the new ones. (As they were as they went, never the ones they came by: somebody taken out before them has those.) */
export async function putBack(user: SessionUser, body: { couch?: unknown; league?: unknown; event?: unknown; who?: unknown }): Promise<Night> {
  const n = nightFrom(body.couch, body.league, body.event);
  if ((await requireCouch(user, n.couchId)) === "viewer") throw new HttpError(403, "Only people on the couch let people in");
  const who = typeof body.who === "string" ? body.who : "";
  await tx(async (db) => {
    const now = await lettersNow(db, n);
    // (takeOut does it all in one go, so the old ones ended, and these were made, the moment they went.)
    const { rows: before } = await db.query(
      `SELECT l.letters FROM watch_letters cur JOIN watch_letters l ON l.couch_id = cur.couch_id AND l.event_id = cur.event_id AND l.ended_at = cur.made_at
         JOIN watch_guests g ON g.couch_id = cur.couch_id AND g.event_id = cur.event_id AND g.user_id = $3 AND g.out_at = cur.made_at
        WHERE cur.couch_id = $1 AND cur.event_id = $2 AND cur.ended_at IS NULL AND NOT EXISTS (SELECT 1 FROM watch_guests x WHERE x.couch_id = $1 AND x.event_id = $2 AND x.letters = cur.letters)`,
      [n.couchId, n.event, who]
    );
    const { rows } = await db.query(
      "UPDATE watch_guests w SET out_at = NULL, out_why = NULL, lines = NULL FROM watch_guests was WHERE was.id = w.id AND w.couch_id = $1 AND w.event_id = $2 AND w.user_id = $3 AND w.out_why = 'taken' AND w.out_at > now() - interval '2 minutes' RETURNING was.lines",
      [n.couchId, n.event, who]
    );
    if (!rows.length) throw new HttpError(409, "That's too long ago to undo. Send them the letters again.");
    await putLines(db, rows[0].lines ?? []);
    if (!now || !before.length) return;
    await db.query("DELETE FROM watch_letters WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event]);
    await db.query("UPDATE watch_letters SET ended_at = NULL, open = $4 WHERE couch_id = $1 AND event_id = $2 AND letters = $3", [n.couchId, n.event, before[0].letters, now.open]);
  });
  letBack(who, n);
  changed(n);
  return nightOn(n);
}

// ---------- the door ----------

const door = ((globalThis as { gysLettersDoor?: Door }).gysLettersDoor ??= new Door());

/** What the letters open, as they're told at the door: whose it is, the game and how many are there. Nobody else's name, and nothing of the couch. */
export interface AtDoor {
  letters: string;
  by: Face;
  league: string;
  event: string;
  game: GameSaid;
  /** It's just finished: there's no saying who wins, and they're still talking. */
  final: boolean;
  here: number;
  /** open; no: they're letting nobody new in; full. */
  door: "open" | "no" | "full";
  /** You're on the couch, or in it by the letters already (`pass`). */
  you: "couch" | "in" | null;
  pass?: string;
}
/** none: nobody has them. over: somebody did. wait: too many wrong ones from here, and for how long (ms). */
export type NoDoor = { why: "none" | "over" } | { why: "wait"; wait: number };

interface Found extends Room {
  letters: string;
  game: GameSaid;
  open: boolean;
  by: Face;
}
async function find(raw: unknown, from: string): Promise<{ found: Found } | { no: NoDoor }> {
  const wait = door.wait(from);
  if (wait) return { no: { why: "wait", wait } };
  const letters = tidyLetters(typeof raw === "string" ? raw : "");
  const { rows } = isOurs(letters)
    ? await pool.query(
        `SELECT l.couch_id, l.league, l.event_id, l.game, l.open, l.ended_at IS NOT NULL OR ${OVER("l")} AS over, ${FACE}
           FROM watch_letters l JOIN couches c ON c.id = l.couch_id AND c.deleted_at IS NULL JOIN couch_members cm ON cm.couch_id = l.couch_id AND cm.user_id = l.made_by
           JOIN "user" u ON u.id = l.made_by LEFT JOIN user_settings s_ ON s_.user_id = u.id
          WHERE l.letters = $1 AND l.made_at > now() - interval '${REST}' ORDER BY l.made_at DESC LIMIT 1`,
        [letters]
      )
    : { rows: [] };
  if (!rows.length) {
    const w = door.wrong(from);
    return { no: w ? { why: "wait", wait: w } : { why: "none" } };
  }
  const r = rows[0];
  if (r.over) return { no: { why: "over" } };
  return { found: { letters, couchId: r.couch_id, league: r.league, event: r.event_id, game: r.game, open: r.open, by: faceOf(r) } };
}

/** `from`: where it's asked from (letters-gate.ts whence). */
export async function atDoor(raw: unknown, me: string | null, from: string): Promise<{ found: AtDoor } | NoDoor> {
  const r = await find(raw, from);
  if ("no" in r) return r.no;
  const f = r.found;
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $3) AS couch, (SELECT id FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND user_id = $3 AND out_at IS NULL) AS pass,
            (SELECT count(*)::int FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND out_at IS NULL) AS guests,
            EXISTS (SELECT 1 FROM sports_events WHERE league = $4 AND event_id = $2 AND final) AS final`,
    [f.couchId, f.event, me, f.league]
  );
  const { couch, pass, guests, final } = rows[0] as { couch: boolean; pass: string | null; guests: number; final: boolean };
  return {
    found: {
      letters: f.letters, by: f.by, league: f.league, event: f.event, game: f.game, final,
      here: hereNow(f).length,
      door: !f.open ? "no" : guests >= MOST ? "full" : "open",
      you: couch ? "couch" : pass ? "in" : null,
      ...(pass && !couch ? { pass } : {}),
    },
  };
}

/** Nobody new, in words: the letters are off, or it's full. */
const notNow = (f: Found, open: boolean, guests: number): HttpError | null =>
  !open ? new HttpError(403, `${f.by.name} isn't letting anybody new in`, { why: "no" }) : guests >= MOST ? new HttpError(403, "It's full", { why: "full" }) : null;

/** A name to come in by, for somebody with no account yet: one that won't do is a no in words, and so is a door that's shut, since the account's made next.
 *  Never one that looks like anybody's on the couch or in it. */
export async function nameFor(raw: unknown, letters: unknown, from: string): Promise<string> {
  const r = await find(letters, from);
  if ("no" in r) throw noDoor(r.no);
  const at = [r.found.couchId, r.found.event];
  const [{ rows }, { rows: g }] = await Promise.all([
    pool.query(
      `SELECT ${PERSON_NAME_SQL("u")} AS name FROM couch_members cm JOIN "user" u ON u.id = cm.user_id WHERE cm.couch_id = $1
       UNION SELECT ${PERSON_NAME_SQL("u")} FROM watch_guests g JOIN "user" u ON u.id = g.user_id WHERE g.couch_id = $1 AND g.event_id = $2 AND g.out_at IS NULL`,
      at
    ),
    pool.query("SELECT count(*)::int AS n FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND out_at IS NULL", at),
  ]);
  const shut = notNow(r.found, r.found.open, g[0].n);
  if (shut) throw shut;
  const name = nameOf(raw);
  if (!name) throw new HttpError(400, "Not that one. Try another.", { field: "name" });
  // (All of it as one word too: "R i l e y" goes by R, and reads as Riley.)
  const [as, whole] = [alike(name.split(/\s+/)[0]), alike(name)];
  if (rows.some((x) => alike(x.name) === as || alike(x.name) === whole)) throw new HttpError(409, "Taken here. Add a letter.", { field: "name" });
  return name;
}
const noDoor = (x: NoDoor) => (x.why === "wait" ? new HttpError(429, "That's a few wrong ones. Try again in a minute.", { why: "wait", wait: x.wait }) : new HttpError(404, x.why === "over" ? "That one's over. Ask for new letters." : "Nobody has those letters.", { why: x.why }));

/** In. `pick`: who they say wins. For somebody on the couch it's theirs already. They're in it live, as the door says, so the score shows for them (`live`),
 *  unless a game of theirs at their own pace is on this one: then their phone asks first, as it always does. */
export async function comeIn(userId: string, raw: unknown, o: { pick?: unknown }, from: string): Promise<{ league: string; event: string; pass: string | null; live: boolean }> {
  const r = await find(raw, from);
  if ("no" in r) throw noDoor(r.no);
  const f = r.found;
  const pick = typeof o.pick === "string" && f.game.sides.some((s) => s.id === o.pick) ? o.pick : null;
  const pass = await tx(async (db) => {
    if ((await db.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [f.couchId, userId])).rows.length) return null;
    const now = await lettersNow(db, f);
    const { rows } = await db.query(
      "SELECT (SELECT out_at IS NULL FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND user_id = $3) AS already, (SELECT count(*)::int FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND out_at IS NULL) AS guests",
      [f.couchId, f.event, userId]
    );
    const shut = rows[0].already ? null : notNow(f, !!now?.open && now.letters === f.letters, rows[0].guests);
    if (shut) throw shut;
    const { rows: g } = await db.query(
      `INSERT INTO watch_guests AS g (couch_id, league, event_id, user_id, letters, sent_by, pick) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (couch_id, event_id, user_id) DO UPDATE SET letters = EXCLUDED.letters, sent_by = EXCLUDED.sent_by, pick = COALESCE(EXCLUDED.pick, g.pick), lines = NULL,
         came_at = CASE WHEN g.out_at IS NULL THEN g.came_at ELSE now() END, out_at = NULL, out_why = NULL RETURNING id`,
      [f.couchId, f.league, f.event, userId, f.letters, f.by.userId, pick]
    );
    return g[0].id as string;
  });
  letBack(userId, f);
  changed(f);
  const live = !!pass && !(await locksFor(userId, f.event)).games.length;
  if (live) await remember(userId, f.league, f.event);
  return { league: f.league, event: f.event, pass, live };
}

// ---------- somebody who came by them ----------

/** What a guest is in: the room to read, and since when. */
export interface GuestIn extends Room {
  pass: string;
  since: string;
  by: string | null;
  game: GameSaid;
}
/** What to say to somebody who isn't in it any more. */
const OUT = {
  gone: (by: string | null) => `${by ? `${by}'s gone. ` : ""}That's it for tonight`,
  taken: (by: string | null) => `You're out of ${by ? `${by}'s` : "this"} watch along`,
  over: () => "That's it for tonight",
  left: () => "You left this one",
};
const out = (why: keyof typeof OUT, by: string | null) => new HttpError(403, OUT[why](by), { out: why, by });

/** The watch along a pass is for, while they're in it: asked at every read and every word of theirs. Theirs alone: somebody else's pass is nobody's. */
export async function guestIn(userId: string, pass: string): Promise<GuestIn> {
  const { rows } = isUuid(pass)
    ? await pool.query(
        `SELECT g.couch_id, g.league, g.event_id, g.came_at::text AS came_at, g.out_at IS NOT NULL AS is_out, g.out_why, ${PERSON_NAME_SQL("b")} AS by_name,
                l.game, COALESCE(${OVER("l")}, true) AS over
           FROM watch_guests g JOIN couches c ON c.id = g.couch_id AND c.deleted_at IS NULL LEFT JOIN "user" b ON b.id = g.sent_by
           LEFT JOIN watch_letters l ON l.couch_id = g.couch_id AND l.event_id = g.event_id AND l.ended_at IS NULL WHERE g.id = $1 AND g.user_id = $2`,
        [pass, userId]
      )
    : { rows: [] };
  const g = rows[0];
  if (!g) throw new HttpError(404, "Nobody's let you into that one", { out: "over" });
  const n: Room = { couchId: g.couch_id, league: g.league, event: g.event_id };
  if (g.is_out) throw out(g.out_why ?? "over", g.by_name);
  if (g.over || !g.game) throw out("over", g.by_name);
  const gone = couchGone(n);
  if (gone) {
    // It's the couch's: nobody of theirs is there, so it's over for everybody who came by the letters, and the letters with it.
    await pool.query("UPDATE watch_guests SET out_at = now(), out_why = 'gone' WHERE couch_id = $1 AND event_id = $2 AND out_at IS NULL", [n.couchId, n.event]);
    await pool.query("UPDATE watch_letters SET open = false WHERE couch_id = $1 AND event_id = $2 AND ended_at IS NULL", [n.couchId, n.event]);
    changed(n);
    throw out("gone", gone.by ?? g.by_name);
  }
  return { ...n, pass, since: g.came_at, by: g.by_name, game: g.game };
}
/** They've gone, of their own accord. Whether the letters they came by would let them in again, now. */
export async function leaveNight(userId: string, pass: string): Promise<boolean> {
  const { rows } = isUuid(pass)
    ? await pool.query(
        `UPDATE watch_guests g SET out_at = now(), out_why = 'left' WHERE g.id = $1 AND g.user_id = $2 AND g.out_at IS NULL
         RETURNING g.couch_id, g.league, g.event_id, EXISTS (SELECT 1 FROM watch_letters l WHERE l.letters = g.letters AND l.ended_at IS NULL AND l.open AND NOT ${OVER("l")}) AS back`,
        [pass, userId]
      )
    : { rows: [] };
  for (const r of rows) {
    const n: Room = { couchId: r.couch_id, league: r.league, event: r.event_id };
    dropHere(userId, n);
    changed(n);
  }
  return !!rows[0]?.back;
}
/** Whether somebody's on one of a league's games by somebody else's letters now, or was tonight till they were taken out: nothing they find goes in front of
 *  anybody on it (a Reddit thread: api/reddit/pick), whatever couch of their own they say it's for. */
export async function guestOn(userId: string, league: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM watch_guests g LEFT JOIN watch_letters l ON l.couch_id = g.couch_id AND l.event_id = g.event_id AND l.ended_at IS NULL
      WHERE g.user_id = $1 AND g.league = $2 AND ((g.out_at IS NULL AND l.letters IS NOT NULL AND NOT ${OVER("l")}) OR (g.out_why = 'taken' AND g.out_at > now() - interval '${OLDEST}')) LIMIT 1`,
    [userId, league]
  );
  return rows.length > 0;
}
/** The ones they're in, and could go back into now. */
export async function passesOf(userId: string): Promise<{ pass: string; league: string; event: string; by: string | null }[]> {
  const { rows } = await pool.query(
    `SELECT g.id, g.couch_id, g.league, g.event_id, ${PERSON_NAME_SQL("b")} AS by_name FROM watch_guests g JOIN watch_letters l ON l.couch_id = g.couch_id AND l.event_id = g.event_id AND l.ended_at IS NULL
       LEFT JOIN "user" b ON b.id = g.sent_by WHERE g.user_id = $1 AND g.out_at IS NULL AND NOT ${OVER("l")} ORDER BY g.came_at DESC`,
    [userId]
  );
  return rows.filter((r) => !couchGone({ couchId: r.couch_id, league: r.league, event: r.event_id })).map((r) => ({ pass: r.id, league: r.league, event: r.event_id, by: r.by_name }));
}

// Who somebody is, for whoever isn't on a couch with them: a first name, and their face; never a photo. Kept a minute.
const faces = new Map<string, { at: number; face: Face }>();
export async function facesFor(ids: string[]): Promise<Face[]> {
  const now = Date.now();
  const want = [...new Set(ids)];
  const missing = want.filter((id) => now - (faces.get(id)?.at ?? 0) > 60_000);
  if (missing.length) {
    const { rows } = await pool.query(`SELECT ${FACE} FROM "user" u LEFT JOIN user_settings s_ ON s_.user_id = u.id WHERE u.id = ANY($1::text[])`, [missing]);
    for (const r of rows) faces.set(r.user_id, { at: now, face: faceOf(r) });
    if (faces.size > 5_000) faces.clear();
  }
  return want.flatMap((id) => faces.get(id)?.face ?? []);
}

/** What somebody taken out had said is gone for good a day on, and a night a month old altogether (the daily listings job). */
export async function pruneLetters(): Promise<void> {
  await pool.query("UPDATE watch_guests SET lines = NULL WHERE lines IS NOT NULL AND out_at < now() - interval '1 day'");
  await pool.query("DELETE FROM watch_guests WHERE came_at < now() - interval '30 days'");
  await pool.query(`DELETE FROM watch_letters WHERE made_at < now() - interval '${REST}'`);
}
