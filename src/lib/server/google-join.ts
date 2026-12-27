import { pool } from "./pool";

/**
 * Somebody has come by Google with the address of an account here, and Google's word is that it's theirs. Where the account's own address was confirmed, it's joined to it and nothing's taken away. Where it
 * never was, anybody could have typed that address as they made it, so whatever got in before goes first: its password, any other way in that was put on it, every phone that's signed in and what they're sent,
 * and any link that's out. The account, its games and what's in them stay. True where it was put right.
 */
export async function googleTakesOver(userId: string, email: string): Promise<boolean> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    // (Asked and marked at once: two taps at the same moment do it once, and nothing's cleared off one that's confirmed.)
    const { rowCount } = await db.query(`UPDATE "user" SET "emailVerified" = true, "updatedAt" = now() WHERE id = $1 AND lower(email) = lower($2) AND "emailVerified" IS NOT TRUE`, [userId, email]);
    if (rowCount) {
      await db.query(`DELETE FROM account WHERE "userId" = $1`, [userId]);
      await db.query(`DELETE FROM session WHERE "userId" = $1`, [userId]);
      await db.query(`DELETE FROM push_subscriptions WHERE user_id = $1`, [userId]);
      await db.query(`DELETE FROM verification WHERE identifier LIKE 'reset-password:%' AND value = $1`, [userId]);
    }
    await db.query("COMMIT");
    return !!rowCount;
  } catch (e) {
    await db.query("ROLLBACK").catch(() => null);
    throw e;
  } finally {
    db.release();
  }
}
