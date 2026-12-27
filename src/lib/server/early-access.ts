import { sendAuthEmail } from "@/lib/auth";
import { realEmail } from "@/lib/no-email";
import { HEARD, heardLabel, OTHER_MAX, SHOW_MAX, SHOWS_MAX, type EarlyAccessAnswers, type HeardKey } from "@/lib/early-access";
import type { SessionUser } from "./auth-helpers";
import { pool, HttpError } from "./db";
import { plainShow } from "./way-in";

// Early access's two questions (db/migrations/0471_early_access_answers.sql; src/lib/early-access.ts): an account waiting to
// get in says which shows it would make a game of and where it heard about us, before first run says it's on the list. Each
// answer is emailed to the site's admins, and the desk reads them on its Waiting list and as a tally (earlyAccessTally).

/** Their answers (null until they've answered), and the shows they follow: the answer's likely shows, preset in the step. */
export async function earlyAccessOf(userId: string): Promise<{ answers: EarlyAccessAnswers | null; watching: string[] }> {
  const [{ rows }, { rows: follows }] = await Promise.all([
    pool.query(`SELECT shows, heard, heard_other FROM early_access_answers WHERE user_id = $1`, [userId]),
    pool.query(
      `SELECT s.name FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
        WHERE f.user_id = $1 AND f.following ORDER BY f.created_at`,
      [userId]
    ),
  ]);
  const r = rows[0];
  return {
    answers: r ? { shows: r.shows, heard: r.heard, heardOther: r.heard_other } : null,
    watching: uniqueShows(follows.map((f) => plainShow(f.name as string))),
  };
}

/** Names once each, whatever their case or spacing, in the order first said. */
function uniqueShows(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.replace(/\s+/g, " ").trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Checks an answer: at least one show, a place we know (and "Somewhere else" may say where). */
export function answersFrom(body: unknown): EarlyAccessAnswers {
  const b = (body ?? {}) as { shows?: unknown; heard?: unknown; heardOther?: unknown };
  if (!Array.isArray(b.shows) || b.shows.some((s) => typeof s !== "string")) throw new HttpError(400, "Say a show or two");
  const shows = uniqueShows(b.shows as string[]);
  if (!shows.length) throw new HttpError(400, "Say a show or two");
  if (shows.length > SHOWS_MAX) throw new HttpError(400, `At most ${SHOWS_MAX} shows`);
  if (shows.some((s) => s.length > SHOW_MAX)) throw new HttpError(400, `A show's name is at most ${SHOW_MAX} characters`);
  if (!HEARD.some((h) => h.key === b.heard)) throw new HttpError(400, "Say where you heard about us");
  const heard = b.heard as HeardKey;
  const other = heard === "other" && typeof b.heardOther === "string" ? b.heardOther.replace(/\s+/g, " ").trim() : "";
  if (other.length > OTHER_MAX) throw new HttpError(400, `At most ${OTHER_MAX} characters`);
  return { shows, heard, heardOther: other || null };
}

/** Saves their answers (a change replaces them) and emails the site's admins. */
export async function saveEarlyAccess(user: SessionUser, body: unknown): Promise<{ answers: EarlyAccessAnswers }> {
  const answers = answersFrom(body);
  const { rows } = await pool.query(
    `INSERT INTO early_access_answers (user_id, shows, heard, heard_other) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET shows = $2, heard = $3, heard_other = $4, updated_at = now()
     RETURNING created_at = updated_at AS first`,
    [user.id, answers.shows, answers.heard, answers.heardOther]
  );
  // Told after the answer's saved, never holding it up; a failed email is logged, not the person's problem.
  tellAdmins(user, answers, !!rows[0]?.first).catch((e) => console.error(`[early-access] couldn't email the admins about ${user.id}:`, e));
  return { answers };
}

async function tellAdmins(user: SessionUser, a: EarlyAccessAnswers, first: boolean) {
  const { rows } = await pool.query(`SELECT email FROM "user" WHERE role = 'admin' AND banned IS NOT TRUE`);
  const to = rows.map((r) => realEmail(r.email as string)).filter((e): e is string => !!e);
  if (!to.length) return;
  const u = user as SessionUser & { username?: string | null };
  const name = u.username || user.name || "Someone";
  const home = (process.env.BETTER_AUTH_URL || "").replace(/\/+$/, "");
  const text = [
    `${name} ${first ? "is waiting to get in" : "changed their answers"}.`,
    "",
    `They'd make a game of: ${a.shows.join(", ")}`,
    `Heard about us: ${heardLabel(a.heard, a.heardOther)}`,
    ...(home ? ["", `Let them in: ${home}/desk/person/${user.id}`] : []),
  ].join("\n");
  for (const email of to) await sendAuthEmail({ to: email, kind: "admins", subject: `${name} would make a game of ${a.shows[0]}${a.shows.length > 1 ? ` +${a.shows.length - 1}` : ""}`, text });
}

export interface EarlyAccessTally {
  /** Everyone who's answered, waiting or let in since. */
  answered: number;
  /** Each show asked for, most first (its most common spelling), with how many asked and how many of them still wait. */
  shows: { name: string; n: number; waiting: number }[];
  /** Where they heard about us, most first. */
  heard: { key: HeardKey; label: string; n: number }[];
}

/** The desk's tally of every answer: which shows people would make a game of, and where they heard about us. */
export async function earlyAccessTally(): Promise<EarlyAccessTally> {
  const [{ rows: shows }, { rows: heard }] = await Promise.all([
    pool.query(
      `WITH said AS (
         SELECT a.user_id, btrim(s) AS name, lower(btrim(s)) AS key, u.approved = false AS waiting
           FROM early_access_answers a JOIN "user" u ON u.id = a.user_id, unnest(a.shows) s
       ), spelt AS (
         SELECT key, name, count(*) AS n, row_number() OVER (PARTITION BY key ORDER BY count(*) DESC, name) AS rank FROM said GROUP BY key, name
       )
       SELECT sp.name, count(DISTINCT s.user_id)::int AS n, count(DISTINCT s.user_id) FILTER (WHERE s.waiting)::int AS waiting
         FROM said s JOIN spelt sp ON sp.key = s.key AND sp.rank = 1
        GROUP BY sp.name ORDER BY n DESC, waiting DESC, lower(sp.name)`
    ),
    pool.query(`SELECT heard AS key, count(*)::int AS n FROM early_access_answers GROUP BY heard ORDER BY n DESC, heard`),
  ]);
  return {
    answered: heard.reduce((n, r) => n + (r.n as number), 0),
    shows: shows.map((r) => ({ name: r.name as string, n: r.n as number, waiting: r.waiting as number })),
    heard: heard.map((r) => ({ key: r.key as HeardKey, label: heardLabel(r.key as string), n: r.n as number })),
  };
}
