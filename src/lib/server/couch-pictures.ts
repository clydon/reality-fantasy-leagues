import { pool, HttpError } from "./db";
import { isSuperAdminUser, type SessionUser } from "./auth-helpers";

// A couch's own pictures (docs/PLAN-team-logos.md L4; db/migrations/0450): a picture someone on the couch set for a team, shown only
// to that couch's members in place of our badge (src/lib/sports/team-badge.ts). The app never supplies one. Each is a finished
// 256 by 256 square, so every place a team's photo shows draws it as it is.
//
// Which picture you see for a team: one set on a couch you're on. When two of your couches set the same team, the one the hub
// shows (user_settings.hub_couch) wins, then the newest. (A recommendation for the design round to confirm: the plan's "Next".)

export const COUCH_PICTURE_MAX = 100 * 1024;
const TYPES = new Set(["image/webp", "image/png", "image/jpeg"]);
const KEY = /^team:[a-z0-9-]+\/[a-z0-9.-]+:[A-Za-z0-9_-]{1,40}$/;

/** A team's key, as the sports provider names it ("team:football/nfl:12"). */
export const teamKey = (league: string, teamId: string) => `team:${league}:${teamId}`;
export const isPictureKey = (key: string) => KEY.test(key);
/** A team's logo by itself, nothing behind it, as it's drawn on one of its team's colors: kept beside the team's finished square, which has its first color in it for good. In a game the color behind it is the one
 *  its team has that night (src/new/sports/parts.tsx). Only logos the owner loaded have these (scripts/couch-team-pictures.js): a picture somebody puts up themselves stays as it is. */
export const logoKey = (key: string, color: string) => `${key}-on-${color.replace("#", "").toLowerCase()}`;
/** The team a key's for, whichever of its pictures it is. */
const teamOf = (key: string) => key.replace(/-on-[0-9a-f]{6}$/, "");
/** A logo by itself goes with the square it was loaded with: never one couch's over another's picture. */
const together = <T extends { key: string; couch_id: string }>(rows: T[]) => {
  const from = new Map(rows.map((r) => [r.key, r.couch_id]));
  return rows.filter((r) => from.get(teamOf(r.key)) === r.couch_id);
};

/** Set (or replace) a couch's picture: a finished square, already checked. Answers its version. */
export async function setCouchPicture(
  couchId: string,
  key: string,
  picture: { bytes: Buffer; type: string },
  setBy: string,
  source: "upload" | "load"
): Promise<number> {
  if (!isPictureKey(key)) throw new HttpError(400, "Say which team");
  if (!TYPES.has(picture.type)) throw new HttpError(415, "That kind of picture isn't one we keep");
  if (!picture.bytes.length || picture.bytes.length > COUCH_PICTURE_MAX) throw new HttpError(413, "That picture is too big. Try another.");
  const { rows } = await pool.query(
    `WITH gone AS (DELETE FROM couch_pictures WHERE couch_id = $1 AND starts_with(key, $2 || '-on-') AND $6::text = 'upload')
     INSERT INTO couch_pictures (couch_id, key, picture, type, set_by, source) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (couch_id, key) DO UPDATE SET picture = EXCLUDED.picture, type = EXCLUDED.type, set_by = EXCLUDED.set_by,
       source = EXCLUDED.source, set_at = now(), version = couch_pictures.version + 1
     RETURNING version`,
    [couchId, key, picture.bytes, picture.type, setBy, source]
  );
  return rows[0].version as number;
}

/** Take a couch's picture away (its badge shows again), and the logo by itself that went with it. */
export async function removeCouchPicture(couchId: string, key: string): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM couch_pictures WHERE couch_id = $1 AND (key = $2 OR starts_with(key, $2 || '-on-'))", [couchId, key]);
  return !!rowCount;
}

/** One couch's picture, for someone on that couch (or a super-admin: the desk's takedown). Null when it isn't theirs to see. */
export async function couchPictureOf(viewer: SessionUser, couchId: string, key: string): Promise<{ bytes: Buffer; type: string } | null> {
  const { rows } = await pool.query(
    `SELECT p.picture, p.type FROM couch_pictures p
      WHERE p.couch_id = $1 AND p.key = $2
        AND ($4 OR EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = p.couch_id AND m.user_id = $3))`,
    [couchId, key, viewer.id, isSuperAdminUser(viewer)]
  );
  return rows[0] ? { bytes: rows[0].picture as Buffer, type: rows[0].type as string } : null;
}

/** Which picture somebody sees for each team (above): `$1` is them, and only a couch they're on is ever looked at. */
const YOURS = `
       FROM couch_pictures p
       JOIN couch_members m ON m.couch_id = p.couch_id AND m.user_id = $1
       LEFT JOIN user_settings s ON s.user_id = $1
      WHERE p.key LIKE 'team:%'`;
const FIRST = "ORDER BY p.key, (p.couch_id = s.hub_couch) DESC NULLS LAST, p.set_at DESC";

/** Your team pictures: each team's key to its picture's link (with its version, so a browser keeps it for good), and its logo's by itself (logoKey), where it has one. */
export async function yourTeamPictures(viewerId: string): Promise<Record<string, string>> {
  const { rows } = await pool.query(`SELECT DISTINCT ON (p.key) p.key, p.couch_id, p.version ${YOURS} ${FIRST}`, [viewerId]);
  return Object.fromEntries(together(rows).map((r) => [r.key as string, `/api/couches/${r.couch_id}/pictures?key=${encodeURIComponent(r.key as string)}&v=${r.version}`]));
}

// ---- for the party's page (gameyourshow.com/play) ----

/** Drawn there at 26 to 64 px: twice that, which is 2 or 3 KB of a logo. */
const SMALL = 128;
/** As a `data:` address, the most one may be. */
const SMALL_MAX = 6 * 1024;
/** Each made small once while the server's up, by whose it is and its version. Only ever read after the query has said it's theirs to see. */
const small = new Map<string, string | null>();
const SMALL_KEPT = 400;

/** One picture small, as a `data:` address; null where it can't be made so, and the letters stay. */
async function shrunk(id: string, bytes: Buffer): Promise<string | null> {
  const had = small.get(id);
  if (had !== undefined) return had;
  let made: string | null = null;
  try {
    const sharp = (await import("sharp")).default;
    for (const [size, quality] of [[SMALL, 80], [SMALL, 55], [96, 60], [64, 50]]) {
      const at = `data:image/webp;base64,${(await sharp(bytes).resize(size, size, { fit: "cover" }).webp({ quality, alphaQuality: 80 }).toBuffer()).toString("base64")}`;
      if (at.length > SMALL_MAX) continue;
      made = at;
      break;
    }
  } catch (e) {
    console.error(`[party-pictures] ${id}:`, e);
  }
  if (small.size >= SMALL_KEPT) small.delete(small.keys().next().value!);
  small.set(id, made);
  return made;
}

/** Your pictures for these teams of a league, by the team's id ("19", and "19-on-a71930" for its logo by itself), each one whole in the answer: the party's page may reach no picture of the app's by its link. */
export async function partyPictures(viewerId: string, league: string, teams: string[]): Promise<Record<string, string>> {
  const { rows } = await pool.query<{ key: string; couch_id: string; version: number; set_at: Date }>(`SELECT DISTINCT ON (p.key) p.key, p.couch_id, p.version, p.set_at ${YOURS} AND regexp_replace(p.key, '-on-[0-9a-f]{6}$', '') = ANY($2) ${FIRST}`, [viewerId, teams.map((t) => teamKey(league, t))]);
  // (When it was set too: one taken away and another put there begins its versions again.)
  const all = together(rows).map((r) => ({ ...r, id: `${r.couch_id} ${r.key} ${r.version} ${r.set_at.getTime()}`, team: r.key.slice(teamKey(league, "").length) }));
  const need = all.filter((r) => !small.has(r.id));
  const bytes = need.length
    ? new Map((await pool.query<{ couch_id: string; key: string; picture: Buffer }>("SELECT p.couch_id, p.key, p.picture FROM couch_pictures p JOIN unnest($1::uuid[], $2::text[]) AS n(couch_id, key) USING (couch_id, key)", [need.map((r) => r.couch_id), need.map((r) => r.key)])).rows.map((r) => [`${r.couch_id} ${r.key}`, r.picture]))
    : null;
  const out: Record<string, string> = {};
  // One at a time: the server's a small one.
  for (const r of all) {
    const b = bytes?.get(`${r.couch_id} ${r.key}`);
    const src = small.get(r.id) ?? (b ? await shrunk(r.id, b) : null);
    if (src) out[r.team] = src;
  }
  return out;
}
