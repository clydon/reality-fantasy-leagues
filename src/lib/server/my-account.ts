import { auth } from "@/lib/auth";
import { isImpersonating, isSuperAdminUser, type Session } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { deleteFor, seatsOf, staysIn, whoRunsNext, type Going } from "./gone";
import { theirPassword } from "./my-email";

// Your account, deleted by you (Settings, Account): what would go, what would stay and who'd run what you run, said before anything's done; then your password, and it's gone (gone.ts). An account with no
// password (Google, or a name alone) types its username. Never a site admin's, nor one an admin's acting as.

export interface MyEnd {
  /** What they say it's them by: their password, or the name in `name`, typed. */
  proof: "password" | "name";
  name: string;
  /** A site admin's can't be. */
  admin: boolean;
  /** Games that go with it: nobody else plays them. */
  alone: string[];
  /** How many games others play their seat stays in. */
  stays: number;
  /** Who'd run what they run by themselves. */
  next: { name: string; games: string[] }[];
  /** Couches they started that have somebody else on them. */
  couches: string[];
}

const typedName = (user: Session["user"]) => (user as { username?: string | null }).username || user.name;
const hasPassword = async (id: string) => !!(await pool.query(`SELECT 1 FROM account WHERE "userId" = $1 AND "providerId" = 'credential' AND password IS NOT NULL`, [id])).rowCount;

export async function myEnd({ user }: Session): Promise<MyEnd> {
  const [password, seats, next, { rows: couches }] = await Promise.all([
    hasPassword(user.id),
    seatsOf(user.id),
    whoRunsNext(user.id),
    pool.query<{ name: string }>(
      `SELECT c.name FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1 AND m.role = 'owner' AND c.deleted_at IS NULL
          AND EXISTS (SELECT 1 FROM couch_members o WHERE o.couch_id = c.id AND o.user_id <> $1) ORDER BY c.created_at`,
      [user.id]
    ),
  ]);
  const games = seats.filter((s) => !s.stage);
  const shared = games.filter((s) => !s.alone);
  return {
    proof: password ? "password" : "name",
    name: typedName(user),
    admin: isSuperAdminUser(user),
    alone: games.filter((s) => s.alone).map((s) => s.name),
    stays: (await staysIn(shared)).size,
    next: [...new Set(next.map((h) => h.to))].map((to) => ({ name: next.find((h) => h.to === to)!.name, games: next.filter((h) => h.to === to).map((h) => h.game) })),
    couches: couches.map((c) => c.name),
  };
}

/** Gone, and the cookies that take this phone out. `finishing`: it's closed and they're out, but it was stopped partway, and the daily job does the rest (gone.ts finishGone). */
export async function endMine(req: Request, session: Session, body: { password?: unknown; code?: unknown }): Promise<{ finishing: boolean; cookies: string[] }> {
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their account is theirs to delete");
  const { user } = session;
  if (isSuperAdminUser(user)) throw new HttpError(409, "A site admin’s account can’t be deleted here.");
  if (await hasPassword(user.id)) await theirPassword(req, user.id, body.password);
  else if (typeof body.code !== "string" || body.code.trim().toLowerCase() !== typedName(user).trim().toLowerCase()) throw new HttpError(403, "That isn’t it. Type it as it’s shown.", { why: "name" });
  const { rows } = await pool.query<Going>(`SELECT id, name, username, email FROM "user" WHERE id = $1`, [user.id]);
  if (!rows[0]) throw new HttpError(401, "Not logged in");
  let finishing = false;
  await deleteFor(rows[0], null).catch((e) => {
    console.error(`[gone] ${user.id} stopped partway:`, e);
    finishing = true;
  });
  if (finishing && !(await pool.query(`SELECT 1 FROM "user" WHERE id = $1 AND banned`, [user.id])).rowCount) throw new HttpError(500, "Couldn’t delete it. Nothing’s changed. Try again.");
  const out = await auth.api.signOut({ headers: req.headers, asResponse: true }).catch(() => null);
  return { finishing, cookies: out?.headers.getSetCookie() ?? [] };
}
