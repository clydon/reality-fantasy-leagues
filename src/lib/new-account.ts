// A new account, as the site's admins are told of it: how they came, and the email. Pure: server/new-accounts.ts notices and sends, tests/new-accounts.test.js checks.
//
// Nothing of theirs but their name, and roughly where they are and what on (whereabouts.ts): never a password, a pick, a show, or the address they gave.
import { fromSaid } from "./whereabouts";

export type Way = "password" | "google" | "letters" | "party" | "lobby" | "game";

export interface Came {
  way: Way;
  /** They made it on an invite; one that's run out since leads nowhere. */
  invited?: boolean;
  /** The site their first page was opened from (whereabouts.ts); "" or null: they didn't say. */
  site?: string | null;
  /** Whose invite, and to which couch or game; or whose watch along the letters are for. */
  from?: string | null;
  to?: string | null;
}

export interface NewAccount extends Came {
  userId: string;
  name: string;
  /** When (ms). */
  at: number;
  /** Not let in: they're on the list. */
  waiting: boolean;
  /** "Columbus, Ohio, on an Android phone" (whereabouts.ts aboutSaid), and "English (United States)"; null where their phone hasn't said. */
  about?: string | null;
  language?: string | null;
}

/** "Rose's invite to Movie Night, with Google", "By themselves": how they came. */
export function cameSaid({ way, invited, from, to, site }: Came): string {
  if (way === "party") return "From the party game";
  if (way === "lobby") return "In a public lobby, with no account";
  if (way === "game") return "By a game’s link, with only a name";
  if (way === "letters") return to ? `To watch along with ${to}` : "To a watch along";
  if (!invited && site) return `${fromSaid(site)}${way === "google" ? ", signed in with Google" : ""}`;
  const how = invited ? `${from ? `${from}’s` : "An"} invite${to ? ` to ${to}` : ""}` : "By themselves";
  return way === "google" ? `${how}, with Google` : how;
}

/** The same, in a sentence of its own. */
const cameBy = (c: Came) => {
  const how = cameSaid(c);
  if (c.way === "party") return "They came from the party game.";
  if (c.way === "lobby") return "They walked into a public lobby.";
  if (c.way === "game") return "They came by a game’s link, with only a name.";
  if (how.startsWith("From ")) return `They came ${how.replace(/^F/, "f")}.`;
  return `They came ${c.way === "letters" ? how.replace(/^To/, "to") : how === "An invite" || how.startsWith("An ") ? `by an${how.slice(2)}` : c.invited ? `by ${how}` : how.replace(/^By/, "by")}.`;
};

const timeAt = (at: number, tz: string, day: boolean) => new Intl.DateTimeFormat("en-US", { timeZone: tz, ...(day && { weekday: "long" }), hour: "numeric", minute: "2-digit" }).format(new Date(at)).replace(/[  ]/g, " ");
const dayAt = (at: number, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(at));
const when = (at: number, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at)).replace(/[  ]/g, " ");
/** Named in one email; the rest are how many. */
const NAMED = 12;

export interface AdminLetter {
  subject: string;
  lines: string[];
  button: string;
  path: string;
  small: string[];
}

/** The email about them: one person's own, or everybody since the last one. `held`: so many have come today that new ones wait. */
export function newAccountsLetter(all: NewAccount[], tz: string, { held = false }: { held?: boolean } = {}): AdminLetter {
  const small = ["You get this because you run Game Your Show."];
  const hold = held ? ["That’s a lot for one day, so anybody else who comes today waits for you to let them in."] : [];
  if (all.length === 1) {
    const [a] = all;
    return {
      subject: `${a.name} made an account`,
      lines: [`${a.name} made an account.`, cameBy(a), `${when(a.at, tz)}.`, ...(a.about || a.language ? [[a.about, a.language].filter(Boolean).map((x) => `${x}.`).join(" ")] : []), ...(a.waiting ? ["They’re waiting for you to let them in."] : []), ...hold],
      button: a.waiting ? "Let them in" : `See ${a.name}`,
      path: `/desk/person/${a.userId}`,
      small,
    };
  }
  const waiting = all.filter((a) => a.waiting).length;
  const today = dayAt(all[all.length - 1].at, tz);
  const rest = all.length - NAMED;
  return {
    subject: `${all.length} people made accounts`,
    lines: [
      `${all.length} people made accounts.`,
      ...all.slice(0, NAMED).map((a) => `${a.name}, ${timeAt(a.at, tz, dayAt(a.at, tz) !== today)}. ${cameSaid(a)}.${a.about ? ` ${a.about}.` : ""}`),
      ...(rest > 0 ? [`And ${rest} more.`] : []),
      ...(waiting ? [waiting === all.length ? "They’re all waiting for you to let them in." : `${waiting} of them ${waiting === 1 ? "is" : "are"} waiting for you to let them in.`] : []),
      ...hold,
    ],
    button: waiting ? "See who’s waiting" : "See who they are",
    path: waiting ? "/desk/people?f=waiting" : "/desk/people",
    small,
  };
}

/** How long the next email waits: an hour after the last, and a day after the first of four. Null: now. */
export const MAIL_GAP_MS = 60 * 60_000;
export const MAILS_A_DAY = 4;
export function mailAt(sent: number[], now: number): number | null {
  const day = sent.filter((t) => now - t < 86_400_000).sort((a, b) => a - b);
  const at = Math.max(day.length ? day[day.length - 1] + MAIL_GAP_MS : 0, day.length >= MAILS_A_DAY ? day[day.length - MAILS_A_DAY] + 86_400_000 : 0);
  return at > now ? at : null;
}
