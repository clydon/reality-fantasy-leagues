import { readWinners } from "@/lib/game/awards/ask.js";
import { GIVE_UP_DAYS, giveUp, wayOf } from "@/lib/game/awards/ballot.js";
import { sheetOf } from "@/lib/game/awards/works.js";
import { readPage } from "@/lib/game/awards/page.js";
import { decide, givenAt, MOST_WINNERS, onPage, reached } from "@/lib/game/awards/winners.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import StateLogic from "@/lib/game/state-logic.js";
type SeeKeyItem = Spec.SeeKeyItem;
import type { LeagueState } from "@/lib/game/types";
import { isUuid, type SessionUser } from "./auth-helpers";
import { askBot } from "./ask-bot";
import { askableAwards, awardsOf, findPage, pageNow, winnersPrompt, type Award } from "./awards";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { seenThrough } from "./guard";

// An award show on the night (docs/PLAN-award-shows.md, sections 4 and 5; migration 0565): who won, from everybody who says so; what each person's been told; and the ballot's answers made from both.
// The rules are src/lib/game/awards/winners.js.
//
// **Nothing here says who won to anybody who hasn't been told.** Everything that's for somebody goes through `toldTo`: an award they tapped open or said themselves, and all of them once they've marked
// the show seen. Their clock going past one only says there's a winner to open. Another couch's word is never shown, nor that there is one.

/** One award's answer, for one couch's eyes. */
export interface Won {
  winners: string[];
  /** Two agree, or the desk says so; else it's the one that counts for now. */
  final: boolean;
  /** Who says so, and who says otherwise (never another couch). */
  by: string[];
  against: string[][];
  /** When it was read out, as near as anybody knows (ms). */
  given: number;
}
interface Voice {
  source: string;
  couch: string | null;
  by: string | null;
  keys: string[];
  since: number;
  last: number;
}
interface Decided {
  winners: string[];
  how: "final" | "standing";
  who: Voice[];
  against: Voice[];
}

/** What somebody said for their own screen alone stands as a couch of one, called this. */
const ME = "me";
/** Everybody's word, and `me`'s own for their own screen: nobody else's of those is ever read. */
async function voicesOf(seasonId: string, me: string | null): Promise<Map<string, Voice[]>> {
  const { rows } = await pool.query<{ award_key: string; source: string; couch_id: string | null; by_user: string | null; keys: string[]; since: Date; last: Date }>(
    "SELECT award_key, source, couch_id, by_user, keys, since, last FROM award_voices WHERE season_id = $1 AND (source <> 'self' OR by_user = $2)",
    [seasonId, me]
  );
  const out = new Map<string, Voice[]>();
  for (const r of rows) out.set(r.award_key, [...(out.get(r.award_key) ?? []), { source: r.source, couch: r.source === "self" ? ME : r.couch_id, by: r.by_user, keys: r.keys, since: r.since.getTime(), last: r.last.getTime() }]);
  return out;
}
/**
 * Every award that's been given, as one couch has it (null: nobody's, only what counts for everybody), with what `me` said for their own screen over it. NOT for anybody's eyes as it is: cut it by `toldTo`.
 */
export async function wonOf(seasonId: string, couchId: string | null, me: string | null = null): Promise<Map<string, Won>> {
  const out = new Map<string, Won>();
  for (const [award, all] of await voicesOf(seasonId, me)) {
    // (Theirs alone settles nothing: it's over the rest on their own screen till two agree without it.)
    const [mine, voices] = [all.find((v) => v.couch === ME), all.filter((v) => v.couch !== ME)];
    const settled = decide(voices, { couch: couchId }) as Decided | null;
    const d = mine && settled?.how !== "final" ? ({ ...(decide([mine], { couch: ME }) as Decided), against: settled && settled.winners.join() !== mine.keys.join() ? settled.who : [] }) : settled;
    if (d) out.set(award, { winners: d.winners, final: d.how === "final", by: [...new Set(d.who.filter((v) => !v.couch || v.couch === couchId || v.couch === ME).map((v) => v.source))], against: d.against.map((v) => v.keys), given: givenAt(all, d.winners) });
  }
  return out;
}

// ---------- what somebody's been told ----------

/** The awards somebody may be told of: everything once they've seen the show (`all`). */
export async function toldTo(userId: string | null, seasonId: string, mark?: number | null): Promise<"all" | Set<string>> {
  if (!userId) return new Set();
  if ((mark ?? (await seenThrough(userId, seasonId))) >= 1) return "all";
  const { rows } = await pool.query<{ award_key: string }>("SELECT award_key FROM award_told WHERE user_id = $1 AND season_id = $2", [userId, seasonId]);
  return new Set(rows.map((r) => r.award_key));
}
const tell = (userId: string, seasonId: string, awards: string[]) =>
  pool.query("INSERT INTO award_told (user_id, season_id, award_key) SELECT $1, $2, a.key FROM season_awards a WHERE a.season_id = $2 AND a.key = ANY($3::text[]) ON CONFLICT DO NOTHING", [userId, seasonId, awards]);
/**
 * They tapped one open (`"all"`: everything there is), and that's the only way anybody's told. Only what's been given and their clock has reached (ready), by what their couch has: what's told, in no order.
 * Whoever asks has been let in to this couch's game already.
 */
export async function openAwards(user: SessionUser, seasonId: string, couchId: string | null, award: unknown, at: number | null = null): Promise<string[]> {
  if (!isUuid(seasonId) || typeof award !== "string") throw new HttpError(400, "Which award?");
  const won = await wonOf(seasonId, couchId, user.id);
  const keys = ready(won, at).filter((k) => award === "all" || k === award);
  if (keys.length) await tell(user.id, seasonId, keys);
  return keys;
}
/**
 * The ones with a winner in, still covered: given half a minute before the moment somebody's watching (`at`, the broadcast's clock in ms; null: now). Nobody's told who by their clock going past it,
 * only that there's one to open.
 */
export const ready = (won: Map<string, Won>, at: number | null = null, now = Date.now()): string[] => [...won].filter(([, w]) => reached(w.given, Math.min(at ?? now, now))).map(([k]) => k);

// ---------- who says so ----------

/** `keys` in one order, so what's said twice is the same twice. Said again, it's been saying it since it began to. */
const SAY = {
  one: "ON CONFLICT (season_id, award_key, source) WHERE couch_id IS NULL AND source <> 'self'",
  self: "ON CONFLICT (season_id, award_key, by_user) WHERE source = 'self'",
  couch: "ON CONFLICT (season_id, award_key, couch_id) WHERE couch_id IS NOT NULL",
};
async function say(seasonId: string, source: string, winners: Record<string, string[]>, at: Date, o: { couch?: string; by?: string } = {}): Promise<void> {
  const rows = Object.entries(winners).filter(([, k]) => k.length && k.length <= MOST_WINNERS).map(([award, k]) => ({ award, keys: [...new Set(k)].sort() }));
  if (!rows.length) return;
  await pool.query(
    `INSERT INTO award_voices (season_id, award_key, source, couch_id, by_user, keys, since, last)
     SELECT $1, x.award, $2, $3, $4, x.keys, $5, $5 FROM jsonb_to_recordset($6::jsonb) AS x(award text, keys text[])
     ${o.couch ? SAY.couch : source === "self" ? SAY.self : SAY.one} DO UPDATE SET keys = EXCLUDED.keys, last = EXCLUDED.last,
       since = CASE WHEN award_voices.keys = EXCLUDED.keys THEN award_voices.since ELSE EXCLUDED.since END, by_user = CASE WHEN award_voices.keys = EXCLUDED.keys THEN COALESCE(award_voices.by_user, EXCLUDED.by_user) ELSE EXCLUDED.by_user END`,
    [seasonId, source, o.couch ?? null, o.by ?? null, at, JSON.stringify(rows)]
  );
}
/** Whether it's begun, by its own hour: nobody says who won before anything's been read out. */
async function hasBegun(seasonId: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT 1 FROM season_episodes WHERE season_id = $1 AND air_at <= now() LIMIT 1", [seasonId]);
  return rows.length > 0;
}
/**
 * Somebody on a couch says who won (one, or two that tied), or takes back what their couch said (none). It counts for their couch at once, and they've been told that award. Anybody on the couch can, and
 * anybody can undo it. `guest`: they're in its game and not on the couch, so it's for their own screen and nobody hears of it.
 */
export async function sayWon(user: SessionUser, seasonId: string, couchId: string, award: unknown, keys: unknown, o: { guest?: boolean } = {}): Promise<Won | null> {
  if (!isUuid(seasonId) || typeof award !== "string" || !Array.isArray(keys)) throw new HttpError(400, "Which award?");
  if (!o.guest && (await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to say who won");
  const a = (await askableAwards(seasonId)).find((x) => x.key === award);
  if (!a) throw new HttpError(404, "No such award");
  if (!keys.length) {
    if (o.guest) await pool.query("DELETE FROM award_voices WHERE season_id = $1 AND award_key = $2 AND source = 'self' AND by_user = $3", [seasonId, award, user.id]);
    else await pool.query("DELETE FROM award_voices WHERE season_id = $1 AND award_key = $2 AND couch_id = $3", [seasonId, award, couchId]);
    // (What they were told was wrong: it's covered again for everybody who had it from this couch, and a page's own word is there to open.)
    await pool.query(
      `DELETE FROM award_told t WHERE t.season_id = $1 AND t.award_key = $2 AND (t.user_id = $3 OR ($4::boolean AND (EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = $5 AND m.user_id = t.user_id)
         OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE l.couch_id = $5 AND m.user_id = t.user_id))
         AND NOT EXISTS (SELECT 1 FROM award_voices v WHERE v.season_id = $1 AND v.award_key = $2 AND v.source = 'self' AND v.by_user = t.user_id)))`,
      [seasonId, award, user.id, !o.guest, couchId]
    );
  } else {
    const up = new Set(a.nominees.filter((n) => n.state === "in").map((n) => n.key));
    if (keys.length > MOST_WINNERS || keys.some((k) => !up.has(k))) throw new HttpError(400, "Pick who won");
    if (!(await hasBegun(seasonId))) throw new HttpError(409, "The show hasn’t started");
    await say(seasonId, o.guest ? "self" : "couch", { [award]: keys }, new Date(), { couch: o.guest ? undefined : couchId, by: user.id });
    await tell(user.id, seasonId, [award]);
  }
  return (await wonOf(seasonId, couchId, user.id)).get(award) ?? null;
}
/** What our question's answer said, asked by our bot or pasted (ask.js readWinners); or a person at the desk, over everybody. */
export const answerSaid = (seasonId: string, source: "bot" | "paste" | "desk", winners: Record<string, string[]>, by: string | null = null) => say(seasonId, source, winners, new Date(), { by: by ?? undefined });
export const deskUnsaid = (seasonId: string, award: string) => pool.query("DELETE FROM award_voices WHERE season_id = $1 AND award_key = $2 AND source = 'desk'", [seasonId, award]);

/** What isn't settled is asked about this long after it ended, the next morning, and once a day for three. */
const MORNING_HOURS = 6;
/** The ceremony that's over with an award not settled yet, and when our bot's next asked about it (ms); null: none. */
export async function winnersDue(now = new Date()): Promise<{ seasonId: string; at: number } | null> {
  const { rows } = await pool.query<{ id: string; at: Date }>(
    `SELECT ss.id, GREATEST(e.air_at + make_interval(mins => e.runtime, hours => ${MORNING_HOURS}), (SELECT max(u.at) FROM ai_usage u WHERE u.season_id = ss.id AND u.feature = 'ready-winners') + interval '20 hours') AS at
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       JOIN LATERAL (SELECT air_at, COALESCE(runtime_min, 180) AS runtime FROM season_episodes WHERE season_id = ss.id AND air_at IS NOT NULL ORDER BY number LIMIT 1) e ON true
      WHERE s.kind = 'awards' AND NOT s.archived AND e.air_at BETWEEN $1::timestamptz - interval '${GIVE_UP_DAYS} days' AND $1
        AND EXISTS (SELECT 1 FROM season_awards a WHERE a.season_id = ss.id AND a.state = 'in') AND EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
      ORDER BY 2 LIMIT 10`,
    [now]
  );
  for (const r of rows) if ((await unsettled(r.id)).length) return { seasonId: r.id, at: r.at.getTime() };
  return null;
}
/** The awards nobody's settled for everybody: none said, or one source so far. */
async function unsettled(seasonId: string): Promise<string[]> {
  const [list, won] = await Promise.all([askableAwards(seasonId), wonOf(seasonId, null)]);
  return list.filter((a) => !won.get(a.key)?.final).map((a) => a.key);
}
/** Our question's own address (formats/story-codes.js): nobody opens it. */
const OURS = "https://www.gameyourshow.com/r";
/** Our bot asked who won what isn't settled: one voice beside the page's. How many it knew. */
export async function askWinners(seasonId: string, o: { bot?: string; budgetMs: number }): Promise<number> {
  const open = await unsettled(seasonId);
  if (!open.length) return 0;
  const { book, prompt } = await winnersPrompt(seasonId, open, { origin: OURS, plain: true });
  const { answer } = await askBot(prompt, { bot: o.bot, budgetMs: o.budgetMs, use: { feature: "ready-winners", seasonId } });
  const got = readWinners(book, answer) as { ok: boolean; winners: Record<string, string[]>; problems: string[] };
  if (!got.ok) console.error("[awards] the winners' answer:", seasonId, got.problems.join("; "));
  else await answerSaid(seasonId, "bot", got.winners);
  return Object.keys(got.winners).length;
}

// ---------- the ballot's answers ----------

/** The game's question that's its ballot, if it has one. */
export const ballotAsk = (state: LeagueState) => StateLogic.AnswerLogic.questions(state).find((q) => Spec.isSee(q) && q.awards === true);
/**
 * story-key.ts storyKeyFor's twin: the ballot's awards, in order, as the one episode's questions. An award's winner only where whoever's asking has been told it: `mark` null is the game as it stands,
 * 1 and on the whole show, and before that what this player's been told.
 */
export async function awardKeyFor(state: LeagueState, leagueId: string, mark: number | null, playerId: string | null): Promise<Map<number, SeeKeyItem[]> | undefined> {
  const s = state.settings ?? {};
  if (!s.showId || s.wikiSeason == null) return undefined;
  const { rows } = await pool.query<{ season: string; couch: string | null; user: string | null; starts: Date | null; called: Record<string, string> | null }>(
    `SELECT ss.id AS season, l.couch_id AS couch, (SELECT m.user_id FROM league_memberships m WHERE m.league_id = l.id AND m.player_id = $4) AS user,
            (SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = ss.id) AS starts, (SELECT jsonb_object_agg(w.key, w.called) FROM award_words w WHERE w.season_id = ss.id AND w.what = 'award' AND w.called <> '') AS called
       FROM leagues l, show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE l.id = $3 AND sh.slug = $1 AND ss.season_number::text = $2::text`,
    [s.showId, String(s.wikiSeason), leagueId, playerId]
  );
  if (!rows[0]) return undefined;
  const { season, couch, user, starts, called } = rows[0];
  const [awards, won, told] = await Promise.all([askableAwards(season), wonOf(season, couch, user), mark === null || mark >= 1 ? "all" as const : toldTo(user, season, mark)]);
  const known = [...won].filter(([k]) => told === "all" || told.has(k));
  const sheet = sheetOf(awards, Object.fromEntries(known.map(([k, w]) => [k, w.winners])), Object.fromEntries(known.map(([k, w]) => [k, w.given])), wayOf(ballotAsk(state))) as SeeKeyItem[];
  return new Map([[1, giveUp(sheet, (k) => won.has(k), starts?.getTime()).map((q) => (called?.[q.id] ? { ...q, called: called[q.id] } : q))]]);
}

// ---------- the reader ----------

/** Once a minute: what the rule about a page being steady goes by (winners.js STEADY_MS). */
const EVERY_MS = 60_000;
/** It goes on this long past the end, or till every award's settled. */
const AFTER_MS = 60 * 60_000;
/** With no show on, it looks again when the next one starts, and this often at the least. */
const IDLE_MS = 6 * 3_600_000;

/** What each page said last, so one nobody's touched isn't read whole again: it's still saying it. */
const last = new Map<string, { page: string; revision: number; winners: Record<string, string[]> }>();
/** One ceremony's page, read for who's won so far. True when it read as this ceremony. */
export async function readNight(seasonId: string, list?: Award[]): Promise<boolean> {
  const had = last.get(seasonId);
  let page = had?.page ?? null;
  if (!page) {
    const { rows } = await pool.query<{ page: string | null; show_name: string; title: string | null; day: string | null; year: number }>(
      `SELECT (SELECT r.page FROM award_reads r WHERE r.season_id = ss.id AND r.source = 'page') AS page, COALESCE(s.listing->>'name', s.name) AS show_name, to_char(ss.premiere_date, 'YYYY-MM-DD') AS day,
              COALESCE(extract(year FROM ss.premiere_date)::int, ss.season_number) AS year, (SELECT e.title FROM season_episodes e WHERE e.season_id = ss.id ORDER BY e.number LIMIT 1) AS title
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    );
    page = rows[0]?.page ?? (rows[0] ? await findPage(rows[0]) : null);
  }
  if (!page) return false;
  const now = await pageNow(page, had?.revision ?? null);
  if (!now) return false;
  let winners = had?.winners ?? {};
  if (now !== "same") {
    const got = onPage(list ?? (await awardsOf(seasonId)), readPage(now.text)) as { winners: Record<string, string[]> } | null;
    // (It doesn't read as this ceremony just now: somebody's in the middle of it. What it said before, it isn't saying.)
    if (!got) return false;
    winners = got.winners;
    last.set(seasonId, { page, revision: now.revision, winners });
  }
  await say(seasonId, "page", winners, new Date());
  return true;
}

/** The ceremonies on now with an award still to settle, and when the next one starts. */
export async function nightsOn(now = new Date()): Promise<{ on: string[]; next: number | null }> {
  const { rows } = await pool.query<{ id: string; on: boolean; at: Date }>(
    `SELECT ss.id, e.air_at AS at, e.air_at <= $1 AS on FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       JOIN LATERAL (SELECT air_at, COALESCE(runtime_min, 180) AS runtime FROM season_episodes WHERE season_id = ss.id AND air_at IS NOT NULL ORDER BY number LIMIT 1) e ON true
      WHERE s.kind = 'awards' AND NOT s.archived AND e.air_at + make_interval(mins => e.runtime) + $2::int * interval '1 millisecond' > $1 AND e.air_at < $1::timestamptz + interval '30 days'
        AND EXISTS (SELECT 1 FROM season_awards a WHERE a.season_id = ss.id AND a.state = 'in')
      ORDER BY e.air_at LIMIT 20`,
    [now, AFTER_MS]
  );
  const on: string[] = [];
  for (const r of rows.filter((x) => x.on)) {
    const [list, won] = await Promise.all([askableAwards(r.id), wonOf(r.id, null)]);
    if (list.some((a) => !won.get(a.key)?.final || !won.get(a.key)!.by.includes("page"))) on.push(r.id);
  }
  return { on, next: rows.find((x) => !x.on)?.at.getTime() ?? null };
}
/** One look at every ceremony that's on. How long till the next. */
export async function lookAtNights(now = new Date()): Promise<number> {
  const { on, next } = await nightsOn(now);
  for (const id of on) await readNight(id).catch((e) => console.error("[awards] on the night:", id, (e as Error).message));
  return on.length ? EVERY_MS : Math.max(1000, Math.min(IDLE_MS, next === null ? IDLE_MS : next - now.getTime()));
}
let timer: NodeJS.Timeout | null = null;
/** Started with the server (src/instrumentation.ts), on the live site alone. */
export function awardNights(inMs = 5_000): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    void lookAtNights()
      .catch((e) => (console.error("[awards] the night's reader:", (e as Error).message), EVERY_MS * 5))
      .then((ms) => awardNights(ms));
  }, inMs);
  timer.unref?.();
}
/** A ceremony's list has just come in (awards.ts hear): one added this afternoon is read tonight. Nothing where the reader isn't running. */
export const awardNightSoon = (): void => void (timer && awardNights());
