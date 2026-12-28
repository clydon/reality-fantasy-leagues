import { HttpError } from "./http-error";
import { pool } from "./pool";
import { countMade, notMade, takeOne } from "./sign-ups";

// A guest: somebody who's walked into a public lobby and has done nothing else (docs/PLAN-lobbies.md; guest-account.ts way "lobby"). Signed in on their phone like anybody, so every page they open knows them;
// but nobody chose that account, so it may do what a lobby and a watch along need, and no more. Not add a show, ask our AI for anything, start a game or make a couch. A password makes it theirs and ends
// this, and so does a place on a couch or in somebody's game, which somebody gave them.
//
// Held to in one place, as a request is known to be theirs (auth-helpers.ts requireSession), by what they MAY do: a route nobody thought of is shut to them.

/** What a guest may write to. */
const MAY = [
  /^\/api\/lobbies(\/|$)/,
  // The watch along: its clock, what they say to themselves, its polls. And where they are on the show, as it ends.
  /^\/api\/seasons\/[^/]+\/watch\/\d+(\/session|\/polls)?$/,
  /^\/api\/me\/follows\/[^/]+$/,
  // Making it theirs, or taking it away; their face; where their phone is.
  /^\/api\/me\/(password|account|profile|where)$/,
  /^\/api\/username$/,
  // Somebody's asked them in.
  /^\/api\/(invites|games\/invite|couches\/invite|letters)(\/|$)/,
  /^\/api\/(games|couches)\/join$/,
  /^\/api\/party\//,
  /^\/api\/reports$/,
];
export const guestMay = (path: string): boolean => MAY.some((r) => r.test(path));
export const NEEDS_ACCOUNT = "Make a free account to do that. A name and a password, and everything you’ve played stays.";

/** SQL: account `u` is a guest's still. */
export const GUEST_SQL = (u: string) => `(EXISTS (SELECT 1 FROM new_accounts g_ WHERE g_.user_id = ${u}.id AND g_.way = 'lobby')
  AND NOT EXISTS (SELECT 1 FROM account a_ WHERE a_."userId" = ${u}.id) AND NOT EXISTS (SELECT 1 FROM couch_members c_ WHERE c_.user_id = ${u}.id) AND NOT EXISTS (SELECT 1 FROM league_memberships m_ WHERE m_.user_id = ${u}.id))`;

/** Whoever isn't one never becomes one, so that's known for good; whoever is, is asked about each time. */
const known = new Set<string>();
export async function isGuest(userId: string): Promise<boolean> {
  if (known.has(userId)) return false;
  const { rows } = await pool.query<{ guest: boolean }>(`SELECT ${GUEST_SQL("u")} AS guest FROM "user" u WHERE u.id = $1`, [userId]);
  if (rows[0]?.guest) return true;
  if (known.size > 20_000) known.clear();
  if (rows[0]) known.add(userId);
  return false;
}

/** A write by somebody signed in: a guest's goes no further where it isn't theirs to make. */
export async function holdGuest(userId: string, path: string): Promise<void> {
  if (!guestMay(path) && (await isGuest(userId))) throw new HttpError(403, NEEDS_ACCOUNT, { why: "account" });
}

/**
 * A guest's account made one of their own (`make`: what gives it a way in), whichever page they do it on: it's somebody new from then on, so it's one of what their connection may make, and the admins are told as
 * of anybody (new-accounts.ts). One at a time for an account, so two taps with two passwords are one of them. Somebody who isn't a guest: only `make`.
 */
const keeping = new Set<string>();
export async function asOneOfTheirOwn(userId: string, from: string, make: () => Promise<void>): Promise<void> {
  if (!(await isGuest(userId))) return make();
  if (keeping.has(userId)) throw new HttpError(409, "One moment: that’s being done.", { why: "twice" });
  keeping.add(userId);
  try {
    const lots = takeOne(from);
    if (lots) throw new HttpError(429, lots, { why: "lots" });
    await make().catch((e) => {
      notMade(from);
      throw e;
    });
    countMade(from);
    // (Loaded as it's wanted: it brings the sign-in with it, which asks auth-helpers.ts, which asks here.)
    await (await import("./new-accounts")).accountKept(userId);
  } finally {
    keeping.delete(userId);
  }
}

/** A lobby nobody's come back to is kept this long, and so is a guest. */
const KEEP_DAYS = 30;
/**
 * The daily job's (tv-listings.ts): lobbies where everybody was a guest and none of them has been here in thirty days, and then the guests in none that's left. One with somebody who has an account in it, or a
 * guest who still comes, is kept whole: everybody's picks in it are part of its table.
 */
export async function pruneLobbies(): Promise<{ lobbies: number; guests: number }> {
  // (Somebody who only ever watches by themselves is never said to be here, so nothing's written of when: their phone's own sign-in is renewed as it's used, a day at the most, and that's a visit too.)
  const gone = (u: string) => `(${GUEST_SQL(u)} AND COALESCE((SELECT l_.last_seen_at FROM user_last_seen l_ WHERE l_.user_id = ${u}.id), ${u}."createdAt") < now() - make_interval(days => ${KEEP_DAYS})
    AND NOT EXISTS (SELECT 1 FROM session s_ WHERE s_."userId" = ${u}.id AND s_."updatedAt" > now() - make_interval(days => ${KEEP_DAYS})))`;
  const { rowCount: lobbies } = await pool.query(
    `DELETE FROM lobbies l WHERE l.kind <> 'watch' AND l.made_at < now() - make_interval(days => ${KEEP_DAYS})
        AND NOT EXISTS (SELECT 1 FROM lobby_seats s JOIN "user" u ON u.id = s.user_id WHERE s.lobby_id = l.id AND NOT ${gone("u")})`
  );
  // A private one's letters, once they've stopped working (show-lobbies.ts LETTERS_DAYS): there are only so many.
  await pool.query("UPDATE lobbies SET letters = NULL WHERE letters IS NOT NULL AND made_at < now() - interval '60 days'");
  // (A watch along is one for everybody, so there it's only whoever's gone.)
  const { rows } = await pool.query<{ id: string }>(`SELECT u.id FROM "user" u WHERE ${gone("u")} AND NOT EXISTS (SELECT 1 FROM lobby_seats s WHERE s.user_id = u.id AND s.kind <> 'watch') LIMIT 2000`);
  const ids = rows.map((r) => r.id);
  if (ids.length) {
    // What they said watching alone was only ever theirs (gone.ts deleteFor, which is for somebody with games and couches to leave).
    await pool.query("DELETE FROM chat_messages WHERE user_id = ANY($1::text[]) AND couch_id IS NULL AND league_id IS NULL", [ids]);
    await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [ids]);
    for (const t of ["user_hidden_again", "user_versions"]) await pool.query(`DELETE FROM ${t} WHERE user_id = ANY($1::text[])`, [ids]);
  }
  return { lobbies: lobbies ?? 0, guests: ids.length };
}
