import { nameOf, textOf } from "../../../rooms/src/filter";
import { LETTERS } from "../../../rooms/src/protocol";
import { faceFrom } from "@/lib/faces";
import { asHere, isOver, type Here, type Night, type NightPerson } from "@/lib/party";
import { colourName, colourOf, isPaletteColour } from "@/lib/people";
import { HttpError, pool, tx } from "./db";
import { readOwnFace } from "./own-face";

// A party's night, kept for whoever was in it (docs/PLAN-guests.md, "A night kept"; migration 0521). All of it is their own phone's word, and nothing can check
// it: a room keeps no scores and is gone the next day. So it's theirs alone to see, nothing counts it (tests/nights.test.js reads who asks), and it's gone
// through as it comes: every name and line by the party's own filter, every number held to what a night can be, and a few a day.

/** Somebody's, in a day: a party's an evening. */
export const A_DAY = 6;
/** The table can move a few minutes after the end: an answer that was held up. As long as that, and as often. */
const SETTLES_MS = 30 * 60_000;
const WRITES = 12;
/** The most a body can be: a hundred people come to about 14,000. */
export const MOST_BYTES = 30_000;

const PEOPLE = 100;
const HOUR = 3_600_000;
/** 200 to start, and at 40 a question nobody's ever got near it. */
const POINTS = 99_999;
/** No football game's come to it. */
const SCORE = 199;
const ROOM = new RegExp(`^[${LETTERS}]{4}$`);

const whole = (x: unknown, least: number, most: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= least && x <= most;
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** The night as it'll be kept, or null for one that can't have been. Only what's named here is ever kept of what came. */
export function nightOf(raw: unknown, now = Date.now()): Night | null {
  if (!obj(raw)) return null;
  const n = raw as Partial<Record<keyof Night, unknown>>;
  if (typeof n.letters !== "string" || !ROOM.test(n.letters) || typeof n.event !== "string" || !/^\d{6,12}$/.test(n.event)) return null;
  if (n.mode !== "live" && n.mode !== "back") return null;
  if (n.end !== "final" && n.end !== "early" && n.end !== "off" && n.end !== "left") return null;
  // A phone's clock can be out by a bit; the room's isn't.
  if (!whole(n.started, now - 8 * 24 * HOUR, now + HOUR) || !whole(n.at, n.started - HOUR, Math.min(now + HOUR, n.started + 30 * HOUR))) return null;
  if (!whole(n.starts, Date.UTC(2000, 0, 1), now + 24 * HOUR)) return null;
  if (!Array.isArray(n.teams) || n.teams.length !== 2 || !Array.isArray(n.score) || n.score.length !== 2 || !n.score.every((s) => whole(s, 0, SCORE))) return null;
  const teams = n.teams.map((t: unknown) => (Array.isArray(t) && typeof t[0] === "string" && /^[A-Za-z0-9 .'&-]{2,24}$/.test(t[0]) && typeof t[1] === "string" && /^([0-9a-f]{6})?$/i.test(t[1]) ? ([t[0], t[1].toLowerCase()] as [string, string]) : null));
  if (teams.some((t) => !t || "why" in textOf(t[0]))) return null;
  if (typeof n.played !== "boolean" || !whole(n.of, 0, 200) || !whole(n.right, 0, n.of)) return null;
  if (!Array.isArray(n.people) || !n.people.length || n.people.length > PEOPLE) return null;
  const people: NightPerson[] = [];
  for (const p of n.people as unknown[]) {
    if (!obj(p) || !whole(p.points, 0, POINTS) || !(p.place === null || whole(p.place, 1, PEOPLE))) return null;
    // (Only ever parts from the lists, and one of the colors there are.)
    const colour = isPaletteColour(p.colour) ? p.colour : colourOf(String(p.name));
    people.push({ name: nameOf(p.name) ?? `Quick ${colourName(colour)}`, face: faceFrom({ face: p.face, animal: typeof p.animal === "string" ? p.animal.slice(0, 24) : "", name: String(p.name).slice(0, 40) }), colour, points: p.points, place: p.place as number | null, ...(p.you === true && { you: true as const }) });
  }
  if (people.filter((p) => p.you).length !== 1) return null;
  return { letters: n.letters, started: n.started, at: n.at, event: n.event, mode: n.mode, starts: n.starts, teams: teams as [string, string][], score: n.score as [number, number], end: n.end, played: n.played, right: n.right, of: n.of, best: bestOf(n.best), people };
}
function bestOf(raw: unknown): Night["best"] {
  if (!obj(raw) || !whole(raw.pc, 0, 100) || !whole(raw.win, 0, POINTS)) return null;
  const [what, said] = [textOf(raw.what), textOf(raw.said)];
  return "text" in what && "text" in said ? { what: what.text, said: said.text.slice(0, 40), pc: raw.pc, win: raw.win } : null;
}

/** Written down, once a room: a night that's over is what it was, but for the few minutes its table can still move. One they've taken out stays out. */
export async function keepNight(userId: string, night: Night): Promise<string> {
  return tx(async (db) => {
    // Theirs one at a time, so a few at once are still a few a day.
    await db.query(`SELECT 1 FROM "user" WHERE id = $1 FOR UPDATE`, [userId]);
    const { rows } = await db.query<{ id: string; over: boolean; out: boolean; settling: boolean; writes: number }>(
      "SELECT id, over, writes, out_at IS NOT NULL AS out, kept_at > now() - $4 * interval '1 millisecond' AS settling FROM kept_nights WHERE user_id = $1 AND letters = $2 AND started = to_timestamp($3 / 1000.0)",
      [userId, night.letters, night.started, SETTLES_MS]
    );
    const had = rows[0];
    if (had) {
      const moves = !had.out && had.writes < WRITES && (had.over ? had.settling && isOver(night) : true);
      if (moves) await db.query("UPDATE kept_nights SET night = $2, over = $3, writes = writes + 1, kept_at = CASE WHEN over THEN kept_at ELSE now() END WHERE id = $1", [had.id, JSON.stringify(night), isOver(night)]);
      return had.id;
    }
    const { rows: day } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM kept_nights WHERE user_id = $1 AND kept_at > now() - interval '1 day'", [userId]);
    if (day[0].n >= A_DAY) throw new HttpError(429, "That's as many as a day can keep.", { why: "lots" });
    const { rows: made } = await db.query<{ id: string }>("INSERT INTO kept_nights (user_id, letters, started, night, over) VALUES ($1, $2, to_timestamp($3 / 1000.0), $4, $5) RETURNING id", [userId, night.letters, night.started, JSON.stringify(night), isOver(night)]);
    return made[0].id;
  });
}

export interface KeptNight extends Night {
  id: string;
}
/** Yours, the newest first. */
export async function readNights(userId: string): Promise<KeptNight[]> {
  const { rows } = await pool.query<{ id: string; night: Night }>("SELECT id, night FROM kept_nights WHERE user_id = $1 AND out_at IS NULL AND night IS NOT NULL ORDER BY started DESC LIMIT 400", [userId]);
  return rows.map((r) => ({ ...r.night, id: r.id }));
}
/** Taken out: the night's gone, and the phone it came from can't put it back. */
export async function takeOut(userId: string, id: string): Promise<void> {
  const { rowCount } = await pool.query("UPDATE kept_nights SET night = NULL, out_at = now() WHERE id = $2 AND user_id = $1 AND out_at IS NULL", [userId, id]);
  if (!rowCount) throw new HttpError(404, "That night isn't here");
}

/** Who they are as a party has people, and whether their picks may fill a seat: what the phone writes down (src/lib/party.ts). */
export async function hereOf(user: { id: string; name?: string | null; username?: string | null }): Promise<{ here: Here; fills?: boolean }> {
  const face = await readOwnFace(user.id);
  return { here: asHere({ id: user.id, name: user.name?.trim() || user.username || "", face: face?.face, colour: face?.colour }), ...(face && { fills: face.fills }) };
}

/** Asked by one of our own pages, in a browser: another site's can't say so, and what isn't a browser has nobody's cookies to use. */
export function ownPage(req: Request): boolean {
  const from = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  return !!from && URL.canParse(from) && new URL(from).host === req.headers.get("host") && (!site || site === "same-origin") && /^application\/json\b/i.test(req.headers.get("content-type") ?? "");
}
