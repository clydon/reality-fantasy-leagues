// Our bot asks ChatGPT on its website, signed in, and answers from its backup (Codex, which has a month's allowance) when it's been signed out there. It was, from December 15 to 27, 2026,
// and nobody was told (the user: "I want an email whenever I get logged out or I need to sign in again"). When somebody's told, and the words. Pure: tests/bot-door.test.js; server/bot-door.ts
// keeps it and sends it.

/** What the bot's /health last says of the website: when an answer last came, when one last didn't, and whether that was for being signed out (ms). */
export interface Seen {
  ok: number | null;
  error: number | null;
  out: boolean;
  /** Signed out, and answering all the same, without its account. */
  still?: boolean;
}
/** Kept between looks. `since`: the first ask that found it signed out, `told`: when the admins last were. `back`: signed in again, and when it first answered. */
export type Door = { since: number; told: number | null } | { back: number };

export const SURE_MS = 10 * 60_000;
export const AGAIN_MS = 3 * 86_400_000;
export const isOut = (d: Door | null): d is { since: number; told: number | null } => !!d && "since" in d;

/** The next look. Told once for each time it drops, when two asks in a row have found it so or it's been ten minutes; and again each three days it stays so. Anything else that went wrong
 *  there (a slow page, a bot starting over) neither starts it nor ends it: only an answer does. */
export function look(was: Door | null, seen: Seen | null, now: number): { is: Door | null; tell: boolean } {
  if (!seen) return { is: was, tell: false };
  const [ok, error] = [seen.ok ?? 0, seen.error ?? 0];
  if (ok > error) return isOut(was) ? (ok > was.since ? { is: { back: ok }, tell: false } : { is: was, tell: false }) : { is: was ?? { back: ok }, tell: false };
  if (!seen.out) return { is: was, tell: false };
  const is = isOut(was) ? was : { since: error, told: null };
  const sure = error > is.since || now - is.since >= SURE_MS;
  const tell = sure && (is.told === null || now - is.told >= AGAIN_MS);
  return { is: tell ? { ...is, told: now } : is, tell };
}

const at = (t: number, tz: string) => `${new Date(t).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: tz })} at ${new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })}`;
/** How it's put right. */
export const SIGN_IN = "To sign it in, be at the PC and ask Claude for “the bot’s sign-in window”.";
/** What the backup has: "10% of its month left, and starts again on Thursday, December 31 at 8:02 PM". Null where it hasn't said. */
function left(backup: { used: number; resetsAt: string | null } | null, tz: string): string | null {
  if (!backup) return null;
  const again = backup.resetsAt ? at(Date.parse(backup.resetsAt), tz) : null;
  const n = Math.max(0, Math.round(100 - backup.used));
  return n > 0 ? `has ${n}% of its month left${again ? `, and starts again on ${again}` : ""}` : `has nothing left${again ? ` till ${again}` : ""}, so nothing’s being looked up`;
}

export function signedOutWords(d: { since: number }, backup: { used: number; resetsAt: string | null } | null, tz: string, still = false) {
  const has = left(backup, tz);
  const n = backup && Math.max(0, Math.round(100 - backup.used));
  return {
    push: { title: "Our bot’s been signed out of ChatGPT", body: still ? `It’s still answering, without its account. ${SIGN_IN}` : `${n === null ? "It’s on its backup" : n > 0 ? `It’s on its backup, with ${n}% of the month left` : "Its backup has nothing left"}. ${SIGN_IN}` },
    mail: {
      subject: "Our bot’s been signed out of ChatGPT",
      lines: [`Our bot’s been signed out of ChatGPT, since ${at(d.since, tz)}.`, still ? "It’s still answering, without its account, which ChatGPT only allows for so long." : has ? `It’s answering from its backup, which ${has}.` : "It’s answering from its backup.", SIGN_IN],
      button: "See our bot",
      small: ["You get this because you run Game Your Show. If it’s still signed out in three days, we’ll say so again."],
    },
  };
}
