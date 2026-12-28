import { isOut, type Door } from "@/lib/bot-door";
import { aiRequestNow } from "./ai-usage";
import { HttpError } from "./http-error";
import { pool } from "./pool";

// Anybody can make an account since December 27, 2026 (lib/signups.ts), so what a stranger's can set off has an end to it, and nothing here reaches anybody who was here before.
//
//   who's new     an account made since the doors opened, on no couch with somebody from before: a friend brought in by a friend is never one, however late they come
//   our AI        its allowance is a month's, one for everybody and just enough as it is (docs/HOSTING.md). A new account asks it so many times a day at most, and all of them together, with
//                 what the bot's clock looks up for a show nobody but they watch, so many more (SHARE): one new show is three or four questions before its episodes. ChatGPT's website has no month
//                 we've met, so there's more of it to give than of its backup's (bot-door.ts knows which it's on; till it's said, it's the backup's share). Past that a tap's told so, and the clock leaves their shows until there's room (`heldNow`)
//   results       one answer about an episode reaches every couch's games (community-results.ts), and so do a season's write-ups and its people: on a season somebody from before is on, a new
//                 account doesn't write them (`sharedIsnt`). On one that's only theirs, they do
//   invitations   by somebody's username, which their phone buzzes for: INVITES_A_DAY. A link they send themselves has no end to it
//
// A development server has nobody new, so a check's made-up people do what they always did; NEWCOMERS_FROM (a time) is for a check of this.

/** When the doors opened: 7 PM Eastern, December 27, 2026. */
const OPENED = new Date("2026-12-28T00:00:00Z");
const from = (): Date | null => (process.env.NODE_ENV === "production" ? OPENED : process.env.NEWCOMERS_FROM ? new Date(process.env.NEWCOMERS_FROM) : null);

export const SHARE = { website: { each: 12, all: 48 }, backup: { each: 6, all: 12 } };
export const INVITES_A_DAY = 10;

export const NO_MORE_TODAY = "That’s all our bot can do for new people today. Try again tomorrow.";
/** A show's being got ready, and waits. */
export const CARRIES_ON = "That’s all our bot can do for new people today. It carries on by itself tomorrow.";
const NOT_YET = "Other couches go by this too, so a new account can’t change it yet.";
const LOTS_ASKED = "That’s a lot of invites for one day. Send them the link instead.";

/** SQL: account `u` was here before `$1`, or is on a couch with somebody who was. */
const SETTLED = `(u.role = 'admin' OR u."createdAt" < $1 OR EXISTS (
    SELECT 1 FROM couch_members a JOIN couch_members b ON b.couch_id = a.couch_id JOIN "user" o ON o.id = b.user_id
     WHERE a.user_id = u.id AND (o.role = 'admin' OR o."createdAt" < $1)))`;

export async function isNew(userId: string | null | undefined): Promise<boolean> {
  const since = from();
  if (!since || !userId) return false;
  const { rows } = await pool.query<{ isnew: boolean }>(`SELECT NOT ${SETTLED} AS isnew FROM "user" u WHERE u.id = $2`, [since, userId]);
  return !!rows[0]?.isnew;
}

/** SQL, with NEW (new_people): every season somebody watches or plays, and whether only new people do. */
const NEW = `new_people AS (SELECT u.id FROM "user" u WHERE u."createdAt" >= $1 AND NOT ${SETTLED})`;
const ON = `on_it AS (
    SELECT f.season_id, f.user_id FROM show_follows f WHERE f.following
    UNION
    SELECT ss.id, m.user_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId'
      JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
     WHERE l.deleted_at IS NULL AND m.user_id IS NOT NULL)`;
const THEIRS = `${NEW}, ${ON},
  their_seasons AS (SELECT season_id FROM on_it GROUP BY season_id HAVING bool_and(user_id IN (SELECT id FROM new_people))),
  their_couches AS (SELECT couch_id FROM couch_members GROUP BY couch_id HAVING bool_and(user_id IN (SELECT id FROM new_people)))`;

/** What's been asked for new people in a day: all of it, and by one of them. An ask nobody answered is nobody's. */
async function asked(since: Date, userId: string | null): Promise<{ all: number; mine: number }> {
  const { rows } = await pool.query<{ all: number; mine: number }>(
    `WITH ${THEIRS}
     SELECT count(*)::int AS all, count(*) FILTER (WHERE a.user_id = $2)::int AS mine FROM ai_usage a
      WHERE a.at > now() - interval '24 hours' AND a.way = 'bot' AND a.ok IS NOT FALSE
        AND (a.user_id IN (SELECT id FROM new_people)
             OR a.trigger = 'schedule' AND (a.season_id IN (SELECT season_id FROM their_seasons) OR a.couch_id IN (SELECT couch_id FROM their_couches)))`,
    [since, userId]
  );
  return rows[0];
}

/** A day's share as things are: on ChatGPT's website, or on its backup's month. */
async function share(): Promise<{ each: number; all: number }> {
  const { rows } = await pool.query<{ value: Door }>("SELECT value FROM app_settings WHERE key = 'bot_door'");
  return rows[0] && !isOut(rows[0].value) ? SHARE.website : SHARE.backup;
}

/** Whether somebody new has asked our AI for all they may today, or new people have between them. */
export async function askedOut(userId: string | null | undefined): Promise<boolean> {
  const since = from();
  if (!since || !userId || !(await isNew(userId))) return false;
  const [n, most] = await Promise.all([asked(since, userId), share()]);
  return n.mine >= most.each || n.all >= most.all;
}

/** An ask on its way to our AI (ask-bot.ts): refused where it's a new account's in this request, and there's no more today. The clock's own come by `heldNow`. */
export async function mayAsk(): Promise<void> {
  const who = aiRequestNow();
  if (who?.userId && !who.admin && (await askedOut(who.userId))) throw new HttpError(429, NO_MORE_TODAY, { why: "new" });
}

export interface Held {
  seasons: Set<string>;
  couches: Set<string>;
}
let kept: { at: number; held: Promise<Held> } | null = null;
/** The seasons and couches that are only new people's, while there's no more for them today; none otherwise. The clock asks many times in a call, so it's kept a few seconds. */
export function heldNow(): Promise<Held> {
  if (kept && Date.now() - kept.at < 5_000) return kept.held;
  const held = (async (): Promise<Held> => {
    const since = from();
    if (!since) return { seasons: new Set(), couches: new Set() };
    const [n, most] = await Promise.all([asked(since, null), share()]);
    if (n.all < most.all) return { seasons: new Set(), couches: new Set() };
    const { rows } = await pool.query<{ kind: string; id: string }>(`WITH ${THEIRS} SELECT 'season' AS kind, season_id::text AS id FROM their_seasons UNION ALL SELECT 'couch', couch_id::text FROM their_couches`, [since]);
    const of = (kind: string) => new Set(rows.filter((r) => r.kind === kind).map((r) => r.id));
    return { seasons: of("season"), couches: of("couch") };
  })();
  kept = { at: Date.now(), held };
  held.catch(() => (kept = null));
  return held;
}
/** For a check: what's held is asked again. */
export const forgetHeld = () => void (kept = null);

/** Something every couch on a season goes by, about to be written by somebody: refused where they're new and it isn't theirs alone. */
export async function sharedIsnt(userId: string | null | undefined, seasonId: string): Promise<void> {
  const since = from();
  if (!since || !(await isNew(userId))) return;
  const { rowCount } = await pool.query(`WITH ${NEW}, ${ON} SELECT 1 FROM on_it WHERE season_id = $2 AND user_id NOT IN (SELECT id FROM new_people) LIMIT 1`, [since, seasonId]);
  if (rowCount) throw new HttpError(403, NOT_YET, { why: "new" });
}

/** Somebody's phone is about to buzz with an invitation from them. */
export async function mayInvite(userId: string): Promise<void> {
  if (!(await isNew(userId))) return;
  const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM league_invites WHERE invited_by = $1 AND created_at > now() - interval '1 day'", [userId]);
  if (rows[0].n >= INVITES_A_DAY) throw new HttpError(429, LOTS_ASKED, { why: "new" });
}
