import { sendAuthEmail } from "@/lib/auth";
import { AGAIN_MS, isOut, look, signedOutWords, SURE_MS, type Door } from "@/lib/bot-door";
import { realEmail } from "@/lib/no-email";
import { askBotConfigured, botAllowance, websiteSeen } from "./ask-bot";
import { letter } from "./letter";
import { pool } from "./pool";
import { sendPush, type PushReader } from "./push-core";

// Whether our bot's signed in to ChatGPT's website, looked at after each question it's asked and each time its clock calls (lib/bot-door.ts decides; app_settings 'bot_door' keeps it, so a
// server starting over neither forgets nor says it twice). Its own hourly question means what's read is never old. When it's dropped, every site admin has a notification and an email.

const KEY = "bot_door";
/** In production, and for a check that asks for it by name. Never a real one from a check: with no key an email's only logged. */
const on = () => process.env.NODE_ENV === "production" || process.env.BOT_DOOR === "on";
let again: NodeJS.Timeout | null = null;

export async function doorNow(): Promise<Door | null> {
  const { rows } = await pool.query<{ value: Door }>("SELECT value FROM app_settings WHERE key = $1", [KEY]);
  return rows[0]?.value ?? null;
}

/** Look now. Never throws, and nobody waits for it. `bot`: a check's stand-in. */
export async function lookAtDoor(o: { bot?: string; now?: number } = {}): Promise<void> {
  if (!on() || !(o.bot || askBotConfigured)) return;
  try {
    const now = o.now ?? Date.now();
    const [was, seen] = await Promise.all([doorNow(), websiteSeen(o)]);
    const { is, tell } = look(was, seen, now);
    // Not sure yet: looked at again once it would be.
    if (isOut(is) && is.told === null && !again) {
      again = setTimeout(() => ((again = null), void lookAtDoor(o.bot ? { bot: o.bot } : {})), SURE_MS + 30_000);
      again.unref();
    }
    if (JSON.stringify(is) === JSON.stringify(was)) return;
    // Whoever's first to write it is who tells: two looks at once are one email.
    const { rowCount } = await pool.query(
      was
        ? "UPDATE app_settings SET value = $2::jsonb, updated_at = now() WHERE key = $1 AND value = $3::jsonb"
        : "INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING",
      was ? [KEY, JSON.stringify(is), JSON.stringify(was)] : [KEY, JSON.stringify(is)]
    );
    if (!rowCount || !tell || !isOut(is)) return;
    // No email went (Resend's away, or the day's are used up): again in an hour.
    if (!(await say(is, o.bot, seen?.still))) await pool.query("UPDATE app_settings SET value = $2::jsonb WHERE key = $1 AND value = $3::jsonb", [KEY, JSON.stringify({ ...is, told: now - AGAIN_MS + 3_600_000 }), JSON.stringify(is)]);
  } catch (e) {
    console.error("[bot-door]", (e as Error).message);
  }
}

/** To every site admin, both ways. False when there are addresses to write to and no email went. */
async function say(d: { since: number }, bot?: string, still = false): Promise<boolean> {
  const { rows: admins } = await pool.query<{ id: string; email: string; tz: string | null }>(
    `SELECT u.id, u.email, s.tz FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.role = 'admin' AND u.banned IS NOT TRUE`
  );
  const backup = await botAllowance({ bot });
  const words = (tz: string | null | undefined) => signedOutWords(d, backup, tz || "America/New_York", still);
  const home = (process.env.BETTER_AUTH_URL || "").replace(/\/+$/, "");
  // (Whatever else they've turned off: only they can put it right. It never throws.)
  await sendPush(pool, admins.map((a) => a.id), "arrival", (r: PushReader) => ({ ...words(r.tz).push, next: "/desk/settings", tag: "bot-door" }), { bell: false, ignorePrefs: true });
  const mail = admins.filter((a) => realEmail(a.email));
  let went = 0;
  for (const a of mail) {
    const m = words(a.tz).mail;
    await sendAuthEmail({ to: a.email, kind: "admins", subject: m.subject, ...letter({ lines: m.lines, button: m.button, url: `${home}/desk/settings`, small: m.small }) }).then(
      () => went++,
      (e: Error) => console.error("[bot-door] an email that wasn't sent:", e.message)
    );
  }
  return went > 0 || !mail.length;
}
