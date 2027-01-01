import crypto from "node:crypto";
import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { isPlaceholderEmail, realEmail } from "@/lib/no-email";
import { hasPlayed } from "./backstage-members";
import { roleChange } from "./change-log";
import { ensureOwner } from "./couches";
import { pool, tx } from "./db";
import { letSeatGo } from "./desk-seats";
import { LAST_ACTIVE } from "./last-active";
import { leagueStates } from "./league-states";
import { personName, PERSON_NAME_SQL } from "./person-name";
import { notifyHandedOn } from "./push-events";
import { setLeagueRole } from "./roles";

// An account deleted for good: by whoever it is (my-account.ts, Settings, Account, Delete my account), or a site admin for them (desk-person-actions.ts). /privacy says what goes and what stays, so
// what's here and what's there change together. scripts/dev-test/check-account-gone.js walks it on a made-up couch, every table before and after.
//
//   1  out             signed out everywhere and not let in, so nothing of theirs moves meanwhile. A deletion that's cut off is finished by the daily job (finishGone), or by the desk's Delete again
//   2  handed on       (their own deletion alone; the desk asks whoever's there) a game they ran by themselves goes to somebody who plays it, who's told
//   3  their seats     a seat with a team, or that's played, stays in the standings, unplayed from here on; one with nothing in it goes (desk-seats.ts letSeatGo). A game nobody else plays goes with them
//   4  what others     what they'd started for a couch stays, started by nobody; what they said happened stays under a name made up for this alone, so nobody else's night or table moves (0544)
//      are in
//   5  their name      out of the desk's history and the reports they sent, and any email with it (forgetByName)
//   6  the account     and with it, by the database's own rules, everything else that's theirs
//
// Their name stays where it's somebody else's record too: on what they wrote to a couch, and on their seat in a game others play.

type Db = Pick<PoolClient, "query">;

/** Who the history says it was, once they've gone. */
export const GONE = "somebody who's deleted their account";
const GONE_BY_US = "somebody whose account was deleted";
/** Why they can't sign in while it's going on. `OWN` is one the daily job finishes. */
const OWN = "Deleting their own account";
const OURS = "Being deleted";

export interface Going {
  id: string;
  name: string;
  username: string | null;
  email: string;
}

/** Signs them out on every device: their sessions go. An hour as them begun on the desk goes too, and ends in their History there and then. */
export async function signOutEverywhere(db: Db, id: string): Promise<void> {
  const { rows } = await db.query(`DELETE FROM session WHERE "userId" = $1 RETURNING id, "impersonatedBy" AS by`, [id]);
  for (const s of rows.filter((r) => r.by))
    await db.query(
      `INSERT INTO admin_changes (entity, entity_id, action, text, after, user_id)
       SELECT 'person', $1, 'act-end', 'Acting as them ended: they were signed out', jsonb_build_object('sessionId', $2::text), $3
        WHERE EXISTS (SELECT 1 FROM admin_changes a WHERE a.entity = 'person' AND a.entity_id = $1 AND a.action = 'act' AND a.after->>'sessionId' = $2)
          AND NOT EXISTS (SELECT 1 FROM admin_changes e WHERE e.entity = 'person' AND e.entity_id = $1 AND e.action = 'act-end' AND e.after->>'sessionId' = $2)`,
      [id, s.id, s.by]
    );
}

// ---------- what happens to what they run ----------

export interface HandedOn {
  leagueId: string;
  game: string;
  to: string;
  name: string;
}

/** Games they run by themselves that somebody else plays, each with who'd run it: a Game admin of it first, then whoever started its couch, then whoever's been here last. Somebody who can't sign in, or
 *  isn't let in yet, only where there's nobody else. (A stage of a game follows its game: stages.ts.) */
export async function whoRunsNext(id: string): Promise<HandedOn[]> {
  const { rows } = await pool.query(
    `SELECT l.id, l.name, n.id AS to, n.name AS to_name
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id
       JOIN LATERAL (SELECT u.id, ${PERSON_NAME_SQL("u")} AS name FROM league_memberships o JOIN "user" u ON u.id = o.user_id
                       LEFT JOIN couch_members c ON c.couch_id = l.couch_id AND c.user_id = u.id
                      WHERE o.league_id = l.id AND u.id <> $1
                      ORDER BY u.banned IS TRUE OR u.approved IS FALSE, o.role = 'admin' DESC, COALESCE(c.role = 'owner', false) DESC, ${LAST_ACTIVE} DESC NULLS LAST, o.created_at, u.id LIMIT 1) n ON true
      WHERE m.user_id = $1 AND m.role = 'commissioner' AND l.stage_of IS NULL AND l.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM league_memberships o WHERE o.league_id = l.id AND o.user_id <> $1 AND o.role = 'commissioner')
      ORDER BY l.created_at`,
    [id]
  );
  return rows.map((r) => ({ leagueId: r.id, game: r.name, to: r.to, name: r.to_name }));
}

async function handOn(id: string, batch: string): Promise<void> {
  const next = await whoRunsNext(id);
  for (const h of next) await setLeagueRole(h.leagueId, h.to, "commissioner", (client, before) => roleChange(client, h.leagueId, id, h.to, before, "commissioner", batch));
  for (const to of new Set(next.map((h) => h.to))) {
    const theirs = next.filter((h) => h.to === to);
    notifyHandedOn({ userId: to, leagueIds: theirs.map((h) => h.leagueId), games: theirs.map((h) => h.game).join(", ").replace(/, ([^,]*)$/, " and $1"), key: batch });
  }
}

export interface Seat {
  id: string;
  name: string;
  couch_id: string | null;
  /** Nobody else plays it. (A season's open pool is everybody's.) */
  alone: boolean;
  player_id: string | null;
  /** One of the stages of another of them (stages.ts), which isn't a game of its own to anybody. */
  stage: boolean;
}
/** Every game they're in, a deleted one that can still come back too. */
export async function seatsOf(id: string): Promise<Seat[]> {
  const { rows } = await pool.query<Seat>(
    `SELECT l.id, l.name, l.couch_id, l.solo IS DISTINCT FROM 'public' AND NOT EXISTS (SELECT 1 FROM league_memberships o WHERE o.league_id = l.id AND o.user_id <> $1) AS alone,
            m.player_id, l.stage_of IS NOT NULL AS stage
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 ORDER BY l.created_at`,
    [id]
  );
  return rows;
}

/** The games of these whose table keeps their seat (desk-seats.ts letSeatGo, backstage-members.ts freeSeat): one with a team, or that they've played in. */
export async function staysIn(seats: { id: string; player_id: string | null }[]): Promise<Set<string>> {
  const states = await leagueStates(seats.map((s) => s.id));
  const out = new Set<string>();
  await Promise.all(
    seats.map(async (s) => {
      const state = states.get(s.id);
      if (state && s.player_id && (StateLogic.MatchupLogic.holdsSeat(state, s.player_id) || !StateLogic.GhostLogic.isCatchingUp(state, s.player_id)) && (StateLogic.StageLogic.on(state) || state.draftPicksMade || (await hasPlayed(pool, s.id, state, s.player_id)))) out.add(s.id);
    })
  );
  return out;
}

// ---------- what they'd said happened ----------

/** The games of a couch's copy of a season's rules, and who runs them, as own-settled.ts reads it: whether `who` settles this answer alone. */
const RUNS_COPY = (a: string, who: string) =>
  `EXISTS (SELECT 1 FROM rulebooks r_ JOIN leagues l_ ON l_.rulebook_id = r_.id JOIN league_memberships m_ ON m_.league_id = l_.id
            WHERE r_.owner_kind = 'league' AND r_.status <> 'archived' AND r_.provenance->>'ours' = 'true' AND r_.provenance->>'couchId' = ${a}.couch_id::text AND r_.provenance->>'seasonId' = ${a}.season_id::text
              AND m_.user_id = ${who} AND m_.role IN ('commissioner', 'admin'))`;
const RUNS_GAME = (w: string, who: string) => `EXISTS (SELECT 1 FROM league_memberships m_ WHERE m_.league_id = ${w}.league_id AND m_.user_id = ${who} AND m_.role IN ('commissioner', 'admin'))`;

/** What they settled by running a game goes on being settled so: marked while they still run it. Where theirs is the word that counts (the newest of whoever runs it), it's the newest from here on too, or
 *  somebody who only runs the game now would have settled it with something they said long ago. */
async function keepTheirWord(db: Db, id: string): Promise<void> {
  await db.query(
    `UPDATE couch_answers a SET ran = true, updated_at = CASE WHEN EXISTS (SELECT 1 FROM couch_answers b WHERE b.couch_id = a.couch_id AND b.season_id = a.season_id AND b.episode_number = a.episode_number
              AND b.moment_id = a.moment_id AND b.user_id <> a.user_id AND b.updated_at > a.updated_at AND (b.ran OR ${RUNS_COPY("b", "b.user_id")})) THEN a.updated_at ELSE now() END
      WHERE a.user_id = $1 AND NOT a.ran AND ${RUNS_COPY("a", "$1")}`,
    [id]
  );
  await db.query(
    `UPDATE couch_words a SET ran = true, said_at = CASE WHEN EXISTS (SELECT 1 FROM couch_words b WHERE b.league_id = a.league_id AND b.question = a.question AND b.episode = a.episode
              AND b.said_by <> a.said_by AND b.said_at > a.said_at AND (b.ran OR ${RUNS_GAME("b", "b.said_by")})) THEN a.said_at ELSE now() END
      WHERE a.said_by = $1 AND NOT a.ran AND ${RUNS_GAME("a", "$1")}`,
    [id]
  );
}

/** What others are in that they'd begun, and what others go by that they'd said. Their own nights by themselves go. */
async function leaveToOthers(db: Db, id: string): Promise<void> {
  const nobody = `gone:${crypto.randomBytes(12).toString("hex")}`;
  await db.query("UPDATE couch_answers SET user_id = $2 WHERE user_id = $1", [id, nobody]);
  await db.query("UPDATE couch_words SET said_by = $2 WHERE said_by = $1", [id, nobody]);
  await db.query("DELETE FROM show_calls WHERE made_by = $1 AND couch_id IS NULL", [id]);
  await db.query("UPDATE show_call_said SET user_id = $2 WHERE user_id = $1", [id, nobody]);
  await db.query("DELETE FROM live_results r WHERE r.couch_id IS NULL AND EXISTS (SELECT 1 FROM live_result_taps t WHERE t.result_id = r.id AND t.user_id = $1) AND NOT EXISTS (SELECT 1 FROM live_result_taps t WHERE t.result_id = r.id AND t.user_id <> $1)", [id]);
  await db.query("UPDATE live_result_taps SET user_id = $2 WHERE user_id = $1", [id, nobody]);
  await db.query("DELETE FROM sip_games WHERE made_by = $1 AND couch_id IS NULL", [id]);
  await db.query("DELETE FROM watch_sessions s WHERE s.started_by = $1 AND NOT (s.together AND EXISTS (SELECT 1 FROM watch_session_people p WHERE p.session_id = s.id AND p.user_id <> $1))", [id]);
  // The four letters of a watch along that's on: whoever the couch is now, so a guest's still in and the door still says whose it is.
  await db.query(
    "UPDATE watch_letters w SET made_by = c.user_id FROM couch_members c WHERE w.made_by = $1 AND c.couch_id = w.couch_id AND c.role = 'owner' AND c.user_id <> $1",
    [id]
  );
  // A picture they put on a couch's team, and a claim they sent for a team they shared.
  await db.query("UPDATE couch_pictures SET set_by = $2 WHERE set_by = $1", [id, nobody]);
  await db.query("UPDATE waiver_claims SET updated_by = NULL WHERE updated_by = $1", [id]);
  await db.query("UPDATE season_moment_suggestions SET made_by = NULL WHERE made_by = $1", [id]);
}

// ---------- their name ----------

const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const EMAIL = /[^\s@<>"'()]+@[^\s@<>"'(),;]+\.[^\s@<>"'(),;]+/g;

/** Swaps every way they were called for `by`: whole words, as written; a sentence that began with them begins with it. */
export function withoutName(text: string, names: string[], by: string): string {
  let out = text;
  for (const n of [...names].sort((a, b) => b.length - a.length)) {
    const email = n.includes("@");
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}_@.-])${escape(n)}(?![\\p{L}\\p{N}_@])`, email ? "giu" : "gu"), (_m, at: number) => (at === 0 ? by[0].toUpperCase() + by.slice(1) : by));
  }
  return out;
}
/** The same through whatever's in a line's before and after. */
function without(x: unknown, names: string[], id: string, by: string): unknown {
  if (typeof x === "string") return x === id ? null : withoutName(x, names, by);
  if (Array.isArray(x)) return x.map((y) => without(y, names, id, by));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, without(v, names, id, by)]));
  return x;
}

/** Everything they've been called here: their name and its first word (which is what most lines say), their username, their email, and what those were before. */
async function calledAll(db: Db, p: Going): Promise<string[]> {
  const { rows: lines } = await db.query("SELECT before, undo FROM admin_changes WHERE entity = 'person' AND entity_id = $1", [p.id]);
  const { rows: wrote } = await db.query("SELECT DISTINCT author_name AS n FROM chat_messages WHERE user_id = $1 UNION SELECT DISTINCT username FROM issue_reports WHERE user_id = $1", [p.id]);
  const was = lines.flatMap((l) => [l.before?.name, l.undo?.name, l.undo?.username, l.undo?.set, l.undo?.email, l.undo?.setEmail]);
  const all = [p.name, personName(p), p.username, p.email, ...was, ...wrote.map((r) => r.n)].filter((x): x is string => typeof x === "string").map((x) => x.trim());
  return [...new Set(all.flatMap((x) => (x.includes("@") ? [x] : [x, x.split(/\s+/)[0], x.split(/\s+/)[0].slice(0, 15)])))].filter((x) => x.length > 1 && !isPlaceholderEmail(x));
}

/**
 * Their name out of what's kept once they've gone: every line of theirs in the desk's history, any other that names them (a couch's or a game's they were in, another person's it was handed to), and the
 * reports they sent; their email out of all of it, and out of anything still waiting on it. Nothing else a line says changes, but its Undo goes where it would have put them back.
 */
async function forgetByName(db: Db, p: Going, near: string[], by: string): Promise<void> {
  const names = await calledAll(db, p);
  const { rows: reports } = await db.query("SELECT id::text FROM issue_reports WHERE user_id = $1", [p.id]);
  const ids = [p.id, ...near, ...reports.map((r) => r.id as string)];
  const { rows } = await db.query(
    // (A season's, a show's and a result's lines are about the people on it, who can have the same name.)
    `SELECT id, entity, entity_id, text, before, after, undo FROM admin_changes
      WHERE entity IN ('person', 'couch', 'game', 'report')
        AND (entity_id = ANY($1::text[]) OR EXISTS (SELECT 1 FROM unnest($1::text[]) i WHERE strpos(concat(before::text, after::text, undo::text), i) > 0) OR (entity = 'report' AND before->>'username' = ANY($2::text[])))`,
    [ids, names]
  );
  for (const r of rows) {
    const theirs = r.entity === "person" && r.entity_id === p.id;
    const text = withoutName(theirs ? (r.text as string).replace(EMAIL, "an email") : r.text, names, by);
    const undo = theirs || JSON.stringify(r.undo ?? null).includes(p.id) ? null : r.undo;
    await db.query("UPDATE admin_changes SET text = $2, before = $3::jsonb, after = $4::jsonb, undo = $5::jsonb WHERE id = $1", [
      r.id,
      text,
      theirs || r.before == null ? null : JSON.stringify(without(r.before, names, p.id, by)),
      theirs || r.after == null ? null : JSON.stringify(without(r.after, names, p.id, by)),
      undo == null ? null : JSON.stringify(undo),
    ]);
  }
  const { rows: sent } = await db.query("SELECT id, message FROM issue_reports WHERE user_id = $1", [p.id]);
  for (const r of sent) await db.query("UPDATE issue_reports SET username = $2, message = $3 WHERE id = $1", [r.id, by, withoutName(r.message, names, by)]);
  const low = names.map((n) => n.toLowerCase());
  await db.query("DELETE FROM league_invites WHERE lower(identifier) = ANY($1::text[])", [[p.username, realEmail(p.email)].filter((x): x is string => !!x).map((x) => x.toLowerCase())]);
  await db.query("DELETE FROM verification WHERE value = $1 OR lower(identifier) = ANY($2::text[]) OR lower(value) = ANY($2::text[])", [p.id, low.filter((x) => x.includes("@"))]);
  // A game's own Recent changes keep their words, as its table keeps their seat; what would have put them back has nobody to put.
  await db.query("UPDATE league_changes SET undo = NULL, undo_until = NULL WHERE undo->>'userId' = $1", [p.id]);
}

// ---------- all of it ----------

/** Deletes it. `actor`: a site admin doing it for them; none, they're doing it themselves, and what they run is handed on. Stopped partway it throws, and doing it again finishes it. */
export async function deleteFor(p: Going, actor: string | null): Promise<void> {
  const by = actor ? GONE_BY_US : GONE;
  const name = personName(p);
  await tx(async (db) => {
    await db.query(`UPDATE "user" SET banned = true, "banReason" = COALESCE("banReason", $2), "updatedAt" = now() WHERE id = $1`, [p.id, actor ? OURS : OWN]);
    await keepTheirWord(db, p.id);
    await signOutEverywhere(db, p.id);
  });
  const batch = crypto.randomUUID();
  if (!actor) await handOn(p.id, batch);
  const seats = await seatsOf(p.id);
  for (const s of seats.filter((x) => !x.alone)) await letSeatGo(s.id, p.id, name, actor ?? p.id, batch);
  // Everywhere they've been: a game or a couch they left before today can name them too.
  const { rows: been } = await pool.query<{ id: string }>(
    `SELECT couch_id::text AS id FROM couch_members WHERE user_id = $1 UNION SELECT id::text FROM couches WHERE created_by = $1
     UNION SELECT league_id::text FROM league_changes WHERE user_id = $1 OR undo->>'userId' = $1 UNION SELECT id::text FROM leagues WHERE created_by = $1
     UNION SELECT l.couch_id::text FROM league_changes x JOIN leagues l ON l.id = x.league_id WHERE x.user_id = $1 AND l.couch_id IS NOT NULL`,
    [p.id]
  );
  await tx(async (db) => {
    const { rows: couches } = await db.query("SELECT couch_id FROM couch_members WHERE user_id = $1", [p.id]);
    // The games only they play: nobody could ever play them again.
    const { rows: gone } = await db.query(
      `DELETE FROM leagues l WHERE l.id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM league_memberships o WHERE o.league_id = l.id AND o.user_id <> $2) RETURNING l.name, l.couch_id`,
      [seats.filter((s) => s.alone).map((s) => s.id), p.id]
    );
    // Off their couches, each with somebody it's left to; one with nobody on it and no games goes.
    await db.query("DELETE FROM couch_members WHERE user_id = $1", [p.id]);
    for (const c of couches) await ensureOwner(db as PoolClient, c.couch_id);
    await leaveToOthers(db, p.id);
    await forgetByName(db, p, [...new Set([...been.map((r) => r.id), ...seats.map((s) => s.id), ...seats.flatMap((s) => (s.couch_id ? [s.couch_id] : [])), ...couches.map((c) => c.couch_id as string)])], by);
    const log = (entity: string, entityId: string, action: string, text: string) => db.query("INSERT INTO admin_changes (entity, entity_id, action, text, user_id) VALUES ($1, $2, $3, $4, $5)", [entity, entityId, action, text, actor]);
    for (const g of gone.filter((r) => r.couch_id)) await log("couch", g.couch_id, "game-gone", `${g.name} went with ${by}: nobody else played it`);
    await log("person", p.id, "delete", actor ? "Deleted the account" : "Deleted their own account");
    // What they said watching alone was only ever theirs: it goes with them, not left under their name with nobody to read it.
    await db.query("DELETE FROM chat_messages WHERE user_id = $1 AND couch_id IS NULL AND league_id IS NULL", [p.id]);
    await db.query(`DELETE FROM "user" WHERE id = $1`, [p.id]);
    for (const c of couches)
      await db.query("DELETE FROM couches c WHERE c.id = $1 AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id) AND NOT EXISTS (SELECT 1 FROM leagues l WHERE l.couch_id = c.id)", [c.couch_id]);
  });
  // Kept by their id with nothing pointing at them, and written once more as all that was committed (0480's triggers).
  for (const t of ["user_hidden_again", "user_versions"]) await pool.query(`DELETE FROM ${t} WHERE user_id = $1`, [p.id]);
}

/** Deletions somebody began themselves that never finished (the server went away partway, a game wouldn't let go), each tried again (the daily job); and accounts deleted before their names were taken out of
 *  the desk's history (December 2026), whose line still says who it was. */
export async function finishGone(): Promise<{ finished: number }> {
  let finished = 0;
  const { rows } = await pool.query<Going>(`SELECT id, name, username, email FROM "user" WHERE banned AND "banReason" = $1`, [OWN]);
  for (const p of rows)
    try {
      await deleteFor(p, null);
      finished++;
    } catch (e) {
      console.error(`[gone] ${p.id} still isn't finished:`, (e as Error).message);
    }
  const { rows: old } = await pool.query<{ entity_id: string; name: string }>(
    `SELECT DISTINCT entity_id, before->>'name' AS name FROM admin_changes c WHERE entity = 'person' AND action = 'delete' AND before->>'name' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = c.entity_id)`
  );
  for (const o of old)
    await tx(async (db) => {
      // Which couches and games were theirs went with them: the lines that say whose seat was erased are found by the name they give.
      const { rows: near } = await db.query("SELECT DISTINCT entity_id FROM admin_changes WHERE entity IN ('couch', 'game') AND (before->>'name' = $1 OR text LIKE '%went with ' || $1 || '''s account%')", [o.name]);
      await forgetByName(db, { id: o.entity_id, name: o.name, username: o.name, email: "" }, near.map((r) => r.entity_id), GONE_BY_US);
    });
  return { finished };
}
