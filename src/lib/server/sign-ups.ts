import { signupModeOf } from "@/lib/signups";
import { Made } from "./letters-gate";
import { pool } from "./pool";

// Accounts made here, and the letters that go out because of them: what one connection may do, and what there is in a day. Anybody can make one (lib/signups.ts), and somebody may be a program.
// Counted by connection in this process and nowhere else, as the letters' door is (letters-gate.ts); the day's letters are counted in the database (letters_sent, 0540), since releases start this over.
//
//   accounts   ten an hour and twenty-five a day from one connection, however they're made: a houseful, or a party on one Wi-Fi, and not a program. Past MADE_A_DAY in a day from anywhere, a new
//              one waits for a site admin as it did before the doors opened, and an invite still lets it straight in
//   guests     somebody who's walked into a public lobby (show-lobbies.ts) has an account they never asked for. As many from one connection as real ones may be, in a count of their own, and they're no part of
//              the day's hundred: a busy night in the lobbies mustn't shut the door on somebody who's come to stay
//   a party    by a game's link, twenty-five a day to one game that starts within a day, whatever its Wi-Fi has made already: a houseful picking winners an hour before a show is past ten (game-guest.ts)
//   letters    Resend gives a hundred a day and 3,000 a month. "Confirm your email" may have thirty of a day and the admins' own ten, so a forgotten password always has the most of them.
//              Three a day to any one address, whoever asks, twelve from one connection, six for one account: nobody's inbox is filled from here

const DAY = 86_400_000;
interface Counts {
  hour: Made;
  day: Made;
  guestHour: Made;
  guestDay: Made;
  party: Made;
  to: Made;
  from: Made;
  reset: Made;
}
const at = ((globalThis as { gysSignUps?: Counts }).gysSignUps ??= { hour: new Made(10), day: new Made(25, DAY), guestHour: new Made(10), guestDay: new Made(25, DAY), party: new Made(25, DAY), to: new Made(3, DAY), from: new Made(12, DAY), reset: new Made(5, DAY) });

export const LOTS_FROM_HERE = "That’s a lot of new people from one place. Try again in an hour, or sign in.";
export const LOTS_TODAY = "That’s a lot of new people from one place. Try again tomorrow, or sign in.";

/** Whether another account may be made from this connection: null, or why not. Only a look: `takeOne` is what lets one be made. */
export const mayMakeOne = (from: string): string | null => (!at.day.may(from) ? LOTS_TODAY : !at.hour.may(from) ? LOTS_FROM_HERE : null);
/** One of them, taken as it's asked for: null, or why there's none. Then countMade as it's made, or notMade. (Neither, and it's given back in a minute.) */
export function takeOne(from: string): string | null {
  const no = mayMakeOne(from);
  if (!no) [at.hour, at.day].forEach((m) => m.take(from));
  return no;
}
export function countMade(from: string): void {
  at.hour.keep(from);
  at.day.keep(from);
}
export function notMade(from: string): void {
  at.hour.back(from);
  at.day.back(from);
}

/** The same of a lobby's guest. */
export const LOTS_OF_GUESTS = "That’s a lot of new people from one place. Try again in a while, or sign in.";
/** Only a look, as mayMakeOne is. */
export const mayGuest = (from: string): string | null => (at.guestDay.may(from) && at.guestHour.may(from) ? null : LOTS_OF_GUESTS);
export function takeGuest(from: string): string | null {
  const no = mayGuest(from);
  if (!no) [at.guestHour, at.guestDay].forEach((m) => m.take(from));
  return no;
}
export function countGuest(from: string): void {
  at.guestHour.keep(from);
  at.guestDay.keep(from);
}
export function notGuest(from: string): void {
  at.guestHour.back(from);
  at.guestDay.back(from);
}
/** The same of a party's: counted by its game alone. */
export function takeParty(game: string): string | null {
  return party().take(game) ? null : LOTS_FROM_HERE;
}
export const countParty = (game: string): void => party().keep(game);
export const notParty = (game: string): void => party().back(game);
/** (A server that was up before there was one has a count without it.) */
const party = () => (at.party ??= new Made(25, DAY));
/** SQL: account `u` was made by walking into a public lobby. */
export const FROM_LOBBY = (u: string) => `EXISTS (SELECT 1 FROM new_accounts lobby_ WHERE lobby_.user_id = ${u}.id AND lobby_.way = 'lobby')`;

/** So many new accounts in a day are let in as they're made, from anywhere at all: past it they wait, and an admin's been told (new-accounts.ts). */
export const MADE_A_DAY = 100;

/** Whether an account made this moment is let in as it's made (the desk's Who gets in). The setting can't be read: it waits. */
export async function openNow(): Promise<boolean> {
  try {
    const { rows } = await pool.query<{ value: unknown; made: number }>(
      `SELECT (SELECT value FROM app_settings WHERE key = 'signups') AS value, (SELECT count(*)::int FROM "user" u WHERE u."createdAt" > now() - interval '1 day' AND NOT ${FROM_LOBBY("u")}) AS made`
    );
    return signupModeOf(rows[0].value) === "open" && rows[0].made < MADE_A_DAY;
  } catch {
    return false;
  }
}

// ---------- letters ----------

/** confirm: is this address yours. password: a forgotten one's link. admins: ours, about somebody new. you: to somebody an admin let in. */
export type LetterKind = "confirm" | "password" | "admins" | "you";
export const LETTERS_A_DAY: Partial<Record<LetterKind, number>> = { confirm: 30, admins: 10 };

export const LETTERS_OUT = "We’ve sent all the emails we can today. Try again tomorrow.";
export const LETTERS_TO_THERE = "That’s a few emails to one address. Try again tomorrow.";

/** Whether a letter asking about an address may go there from here (`from`: the connection, when it's known). Counted if it may. */
export function mayWriteTo(kind: "confirm" | "password", to: string, from: string | null): boolean {
  const [mail, door] = [`${kind}:${to.trim().toLowerCase()}`, from];
  const box = kind === "password" ? at.reset : at.to;
  if (!box.may(mail) || (door && !at.from.may(door))) return false;
  box.one(mail);
  if (door) at.from.one(door);
  return true;
}

/** One more of its kind today, if there's one left. The count that can't be kept stops no letter. */
export async function oneMoreLetter(kind: LetterKind): Promise<boolean> {
  try {
    const { rowCount } = await pool.query(
      `INSERT INTO letters_sent AS l (day, kind, n) VALUES ((now() AT TIME ZONE 'UTC')::date, $1, 1)
       ON CONFLICT (day, kind) DO UPDATE SET n = l.n + 1 WHERE $2::int IS NULL OR l.n < $2::int`,
      [kind, LETTERS_A_DAY[kind] ?? null]
    );
    return !!rowCount;
  } catch (e) {
    console.warn("[email] not counted:", (e as Error).message);
    return true;
  }
}
