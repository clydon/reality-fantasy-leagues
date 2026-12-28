import { sendAuthEmail } from "@/lib/auth";
import { mailAt, MAIL_GAP_MS, newAccountsLetter, type Came, type NewAccount, type Way } from "@/lib/new-account";
import { aboutSaid, localeSaid } from "@/lib/whereabouts";
import { realEmail } from "@/lib/no-email";
import { letter } from "./letter";
import { PERSON_NAME_SQL } from "./person-name";
import { pool } from "./pool";
import { FROM_LOBBY, MADE_A_DAY } from "./sign-ups";
import { madeUp, newHere } from "./visits";

// Somebody's made an account, and the site's admins are told (the user, 2026-12-27): on their phones as it's made (visits.ts, whose alert it joins: their first visit says no more of it), and by email a
// couple of minutes on, by when they've joined what they were invited to. A flood is one email with how many: an hour between them, four in a day at most.
//
// Somebody who's only walked into a public lobby (way "lobby") is said on their phones, once and without a sound, and never by email.
//
// Each is a row (new_accounts, 0541), so nobody's told of twice, and one whose email was still to go when this server was started over goes with the next (or as the bot's clock comes round).

const SETTLE_MS = 3_000;
/** Their phone says where it is a moment after they're in (lib/say-where.ts): the alert waits this much longer for it, and no more. */
const WHERE_MS = 8_000;
const MAIL_MS = 2 * 60_000;
/** A development check's own clock (scripts/dev-test/check-new-people.js); nothing in production. */
const dev = (name: string, otherwise: number) => (process.env.NODE_ENV !== "production" && Number(process.env[name])) || otherwise;

/** The invite in the address of the page they made it on: "/join/K7Q2XZ?welcome=1". */
export function inviteIn(address: string | null | undefined): string | null {
  try {
    return address ? (/^\/join\/([A-Za-z0-9]{4,12})\/?$/.exec(new URL(address, "http://x").pathname)?.[1].toUpperCase() ?? null) : null;
  } catch {
    return null;
  }
}

/** One's just been made. Never throws: nobody's kept from an account by our not hearing of it. */
export async function accountMade(userId: string, way: Way, page?: string | null): Promise<void> {
  try {
    const { rowCount } = await pool.query("INSERT INTO new_accounts (user_id, way, code) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING", [userId, way, inviteIn(page)]);
    if (!rowCount) return;
    setTimeout(() => void tell(userId).catch((e) => console.warn("[new-accounts] telling:", (e as Error).message)), dev("NEW_ACCOUNT_SETTLE_MS", SETTLE_MS)).unref();
    if (way !== "lobby") mailIn(dev("NEW_ACCOUNT_MAIL_MS", MAIL_MS));
  } catch (e) {
    console.warn("[new-accounts] one made:", (e as Error).message);
  }
}

/** A guest of a public lobby's has made the account theirs (guests.ts asOneOfTheirOwn; or by Google: auth.ts): that's somebody new, and said as anybody's is. Never throws. */
export async function accountKept(userId: string, way: Way = "password"): Promise<void> {
  const { rowCount } = await pool.query("DELETE FROM new_accounts WHERE user_id = $1 AND way = 'lobby'", [userId]).catch(() => ({ rowCount: 0 }));
  if (rowCount) await accountMade(userId, way);
}

/** These accounts as they're said. An invite's whose it is and where it leads, as its page has them; somebody by letters, the couch they're watching with. */
async function read(ids: string[]): Promise<(NewAccount & { username: string | null })[]> {
  const { rows } = await pool.query(
    `SELECT n.user_id, n.made_at, n.way, n.code, CASE WHEN n.way = 'lobby' THEN u.name ELSE ${PERSON_NAME_SQL("u")} END AS name, u.username, u.approved = false AND u.role IS DISTINCT FROM 'admin' AS waiting,
            ab.town, ab.region, ab.country, ab.device, ab.locale, ab.came_from, COALESCE(gb.name, cb.name) AS from_name, COALESCE(gl.name, cc.name, lc.name, w.name) AS to_name
       FROM new_accounts n JOIN "user" u ON u.id = n.user_id LEFT JOIN user_about ab ON ab.user_id = n.user_id
       LEFT JOIN game_invites gi ON gi.code = n.code LEFT JOIN leagues gl ON gl.id = gi.league_id
       LEFT JOIN LATERAL (SELECT ${PERSON_NAME_SQL("x")} AS name FROM "user" x WHERE x.id = gi.created_by) gb ON true
       LEFT JOIN couch_invites ci ON ci.code = n.code AND gi.code IS NULL LEFT JOIN couches cc ON cc.id = ci.couch_id
       LEFT JOIN LATERAL (SELECT ${PERSON_NAME_SQL("x")} AS name FROM "user" x WHERE x.id = ci.created_by) cb ON true
       LEFT JOIN LATERAL (SELECT c.name FROM leagues l JOIN couches c ON c.id = l.couch_id WHERE l.join_code = n.code LIMIT 1) lc ON true
       LEFT JOIN LATERAL (SELECT c.name FROM watch_guests g JOIN couches c ON c.id = g.couch_id WHERE g.user_id = n.user_id ORDER BY g.came_at LIMIT 1) w ON n.way = 'letters'
      WHERE n.user_id = ANY($1::text[]) ORDER BY n.made_at`,
    [ids]
  );
  return rows.map((r) => ({ userId: r.user_id, username: r.username, name: r.name || "Somebody", at: r.made_at.getTime(), way: r.way, invited: !!r.code, from: r.from_name, to: r.to_name, site: r.came_from, about: aboutSaid(r), language: localeSaid(r.locale), waiting: r.waiting }));
}

/** How somebody came, for their page on the desk; null for an account from before anybody kept it. */
export async function howTheyCame(userId: string): Promise<Came | null> {
  return (await read([userId]))[0] ?? null;
}

/** On their phones. Taken as it goes, so it's said once. */
async function tell(userId: string): Promise<void> {
  for (const end = Date.now() + dev("NEW_ACCOUNT_WHERE_MS", WHERE_MS); Date.now() < end; await new Promise((ok) => setTimeout(ok, 1_000))) if ((await pool.query("SELECT 1 FROM user_about WHERE user_id = $1", [userId])).rowCount) break;
  const { rowCount } = await pool.query("UPDATE new_accounts SET told_at = now() WHERE user_id = $1 AND told_at IS NULL", [userId]);
  if (!rowCount) return;
  const [a] = await read([userId]);
  if (a && !madeUp(a.userId, a.username)) newHere(a);
}

// ---------- the email ----------

const clock = ((globalThis as { gysNewAccountsMail?: { timer: NodeJS.Timeout | null; due: number } }).gysNewAccountsMail ??= { timer: null, due: 0 });
function mailIn(ms: number) {
  const due = Date.now() + ms;
  if (clock.timer && clock.due <= due) return;
  if (clock.timer) clearTimeout(clock.timer);
  clock.due = due;
  clock.timer = setTimeout(() => {
    clock.timer = null;
    mailNewAccounts().catch((e) => console.error("[new-accounts] the email:", (e as Error).message));
  }, ms);
  clock.timer.unref();
}

/** Everybody no email has said yet, in one, if it's time for one: how many it was about. */
export async function mailNewAccounts(now = Date.now()): Promise<number> {
  const { rows: [s] } = await pool.query<{ waiting: number; sent: Date[] | null }>(
    `SELECT count(*) FILTER (WHERE mailed_at IS NULL)::int AS waiting, array_agg(DISTINCT mailed_at) FILTER (WHERE mailed_at > now() - interval '1 day') AS sent FROM new_accounts WHERE way <> 'lobby'`
  );
  if (!s.waiting) return 0;
  const at = mailAt((s.sent ?? []).map((d) => d.getTime()), now);
  if (at !== null) return (mailIn(at - now), 0);
  // Taken together under one moment: two servers, or two timers, are still one email.
  const when = new Date(now);
  const { rows: taken } = await pool.query<{ user_id: string }>("UPDATE new_accounts SET mailed_at = $1 WHERE mailed_at IS NULL AND way <> 'lobby' RETURNING user_id", [when]);
  const all = (await read(taken.map((r) => r.user_id))).filter((a) => !madeUp(a.userId, a.username));
  if (!all.length) return 0;
  const { rows: admins } = await pool.query<{ email: string; tz: string | null; made: number }>(
    `SELECT u.email, s.tz, (SELECT count(*)::int FROM "user" x WHERE x."createdAt" > now() - interval '1 day' AND NOT ${FROM_LOBBY("x")}) AS made FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.role = 'admin' AND u.banned IS NOT TRUE`
  );
  const home = (process.env.BETTER_AUTH_URL || "").replace(/\/+$/, "");
  let went = 0;
  const to = admins.filter((a) => realEmail(a.email));
  for (const a of to) {
    const m = newAccountsLetter(all, a.tz || "America/New_York", { held: a.made >= MADE_A_DAY });
    await sendAuthEmail({ to: a.email, kind: "admins", subject: m.subject, ...letter({ lines: m.lines, button: m.button, url: `${home}${m.path}`, small: m.small }) }).then(
      () => went++,
      (e) => console.error("[new-accounts] an email that wasn't sent:", (e as Error).message)
    );
  }
  // None went (Resend's away, or the day's are used up): they're in the next.
  if (to.length && !went) {
    await pool.query("UPDATE new_accounts SET mailed_at = NULL WHERE mailed_at = $1", [when]);
    mailIn(MAIL_GAP_MS);
    return 0;
  }
  return all.length;
}
