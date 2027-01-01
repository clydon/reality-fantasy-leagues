import { randomUUID } from "node:crypto";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { fromDeal, listOf, swapped, typedAs, type DealtCard, type Line } from "@/lib/game/sip/list";
import { bankOf, hasOf, kindOfShow, ownCards, sportOfLeague, type Come, type SipCard } from "@/lib/game/sip/own";
import type { SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool, tx } from "./db";
import { keepsTo } from "./guard";
import { scoreBook } from "./live-results";
import { DEFAULT_RUNTIME_MIN, seasonSchedules } from "./schedule";
import { leaguePath } from "./sports/find";
import { nightAccess } from "./watch-along";

// Take a sip, the server (docs/design-round/take-a-sip-list-spec.md; the rules: src/lib/game/sip/list.ts; migrations 0531, 0585). A night is an episode (/api/seasons/[seasonId]/watch/[n]/sip) or one
// real game (/api/sports/sip?league=&event=), on a couch (`?couch=`; none: yours alone), and there's one list for it, the same for everybody on the couch:
//   GET                        the list, or null. It comes with the watch along's own reads too: a show's calls (show-calls.ts callsRead), a game's talk (/api/sports/league/chat)
//   GET    ?bank=1             what a line can be swapped for
//   POST   { list: "new", round }    another list; `round`: the one it's in place of (0: there's none yet). Somebody else's new one since, and it's theirs
//   POST   { undo: round }           the one before that new one, back
//   POST   { line, words }           one line another's, or somebody's own words
//
// It's made from what usually happens and never from what has: nothing in it waits for anybody, wherever they are. Watched privately, or not on your shows, it's a list of your own, as what you say
// there is (watch-along.ts). Nobody taps anything and nothing's counted.

export interface SipNight {
  season?: { id: string; n: number };
  sport?: { league: string; event: string };
  couch: string | null;
}

export interface SipRead {
  id: string;
  /** Goes up with anything at all, so a phone knows which of two answers is the newer. */
  v: number;
  /** Goes up with each new list. */
  round: number;
  list: Line[];
  /** There's one before it to go back to. */
  undo: boolean;
}
export interface SipBank {
  bank: SipCard[];
}
/** What a page from before this was a list asks of an answer, so one that's open as it changes draws nothing: no cards, and sitting it out. Goes with sip_taps. */
const BEFORE = { cards: [], people: [], in: false, out: true, counts: {}, sips: [], yours: [], did: [], again: null, same: null, not: [] };
const BEFORES = ["put", "tap", "in", "out", "again"];

const EVENT = /^[\w.-]{1,40}$/;

interface Row {
  id: string;
  cards: DealtCard[];
  list: Line[] | null;
  was: Line[] | null;
  round: number;
  v: number;
}
type Held = Row & { list: Line[] };
type Queryable = { query: typeof pool.query };
const COLUMNS = "id, cards, list, was, round, v";

// ---------- which night ----------

/** An episode's: whoever may watch it along, on the couch they'd be heard by. */
export async function showNight(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<SipNight> {
  const { n, couch } = await nightAccess(user, seasonId, couchId, nIn, now);
  return { season: { id: seasonId, n }, couch: await heardBy(user.id, seasonId, couch) };
}
export const heardBy = async (userId: string, seasonId: string, couch: string | null) => (couch && !(await keepsTo(userId, seasonId)) ? couch : null);

export async function sportNight(user: SessionUser, league: unknown, event: unknown, couchId: string | null): Promise<SipNight> {
  const at = leaguePath(league);
  if (!at || typeof event !== "string" || !EVENT.test(event)) throw new HttpError(400, "Say which game: ?league=&event=");
  if (couchId && (await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "You're not on that couch");
  return { sport: { league: at, event }, couch: couchId };
}

/** The night's list, by whose it is. */
const whereOf = (t: SipNight, me: string): [string, unknown[]] => {
  const [night, p] = t.season ? ["season_id = $1 AND episode = $2", [t.season.id, t.season.n]] : ["league = $1 AND event = $2", [t.sport!.league, t.sport!.event]];
  return t.couch ? [`${night} AND couch_id = $3`, [...p, t.couch]] : [`${night} AND couch_id IS NULL AND made_by = $3`, [...p, me]];
};
const keyOf = (t: SipNight, me: string) => `sip:${t.season ? `${t.season.id}:${t.season.n}` : `${t.sport!.league}:${t.sport!.event}`}:${t.couch ?? me}`;

// ---------- reading ----------

/** The night's row, and one that was dealt before this was a list made one: once, whoever reads it first. */
async function rowOf(t: SipNight, me: string, db: Queryable): Promise<Held | null> {
  const [where, params] = whereOf(t, me);
  const ask = async () => (await db.query<Row>(`SELECT ${COLUMNS} FROM sip_games WHERE ${where}`, params)).rows[0] ?? null;
  const row = await ask();
  if (!row || row.list) return row as Held | null;
  const list = fromDeal(row.cards, await bankFor(t), row.id);
  const { rows } = await db.query<Row>(`UPDATE sip_games SET list = $2, v = v + 1 WHERE id = $1 AND list IS NULL RETURNING ${COLUMNS}`, [row.id, JSON.stringify(list)]);
  return (rows[0] ?? (await ask())) as Held | null;
}
const asRead = (r: Held): SipRead => ({ ...BEFORE, id: r.id, v: r.v, round: r.round, list: r.list, undo: !!r.was });

export async function sipRead(user: Pick<SessionUser, "id">, t: SipNight): Promise<SipRead | null> {
  const row = await rowOf(t, user.id, pool);
  return row && asRead(row);
}

// ---------- the bank ----------

const BANK_MS = 5 * 60_000;
const banks = new Map<string, { at: number; bank: Promise<SipCard[]> }>();
/** What a night's list is made from. Kept a few minutes: it's the same for everybody, since it reads only the episodes before it, which anybody who may watch it along has seen. */
function bankFor(t: SipNight): Promise<SipCard[]> {
  if (t.sport) return Promise.resolve(bankOf({ kind: sportOfLeague(t.sport.league) }));
  const key = `${t.season!.id}:${t.season!.n}`;
  const kept = banks.get(key);
  if (kept && Date.now() - kept.at < BANK_MS) return kept.bank;
  const bank = showBank(t.season!.id, t.season!.n);
  banks.delete(key);
  banks.set(key, { at: Date.now(), bank });
  bank.catch(() => banks.delete(key));
  if (banks.size > 200) banks.delete(banks.keys().next().value as string);
  return bank;
}
async function showBank(seasonId: string, n: number): Promise<SipCard[]> {
  const [{ rows: show }, book, { rows: came }, schedules] = await Promise.all([
    pool.query<{ kind: string | null; type: string | null }>("SELECT sh.kind, sh.listing->>'type' AS type FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [seasonId]),
    // (As it was known going into it: never what the show's about to spring.)
    scoreBook(seasonId, n - 1),
    pool.query<{ t: string; n: number; eps: number; of: number }>(
      `SELECT event_type AS t, count(*)::int AS n, count(DISTINCT episode_number)::int AS eps,
              (SELECT count(DISTINCT episode_number)::int FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted') AS of
         FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted' AND kind = 'event' AND event_type IS NOT NULL GROUP BY event_type`,
      [seasonId, n]
    ),
    seasonSchedules([seasonId]),
  ]);
  if (!show[0]) throw new HttpError(404, "Season not found");
  const blocks = (book?.blocks ?? null) as RulebookBlocks | null;
  const kind = kindOfShow({ ...show[0], blocks });
  const come: Record<string, Come> = Object.fromEntries(came.map((r) => [r.t, { n: r.n, in: r.eps }]));
  const own = blocks ? ownCards(blocks, { come, episodes: came[0]?.of ?? 0, aliases: (book?.aliases as { events?: Record<string, string> } | null)?.events }) : [];
  return bankOf({ kind, has: kind === "competition" ? hasOf(blocks) : [], own, runtimeMin: schedules.get(seasonId)?.episodes.find((e) => e.number === n)?.runtimeMin ?? DEFAULT_RUNTIME_MIN });
}

export const sipBank = async (t: SipNight): Promise<SipBank> => ({ ...BEFORE, bank: await bankFor(t) });

/** What was on the list on the episode before this one of the season, or on the last game of the league: this one's others. */
async function lastTime(me: string, t: SipNight): Promise<string[]> {
  const whose = t.couch ? "couch_id = $3" : "couch_id IS NULL AND made_by = $3";
  const { rows } = t.season
    ? await pool.query<Pick<Row, "list">>(`SELECT list FROM sip_games WHERE season_id = $1 AND episode < $2 AND ${whose} ORDER BY episode DESC LIMIT 1`, [t.season.id, t.season.n, t.couch ?? me])
    : await pool.query<Pick<Row, "list">>(`SELECT list FROM sip_games WHERE league = $1 AND event <> $2 AND ${whose} ORDER BY created_at DESC LIMIT 1`, [t.sport!.league, t.sport!.event, t.couch ?? me]);
  return (rows[0]?.list ?? []).map((l) => l.words);
}

// ---------- writing ----------

/** One at a time on a night's list; what it does to it (null: nothing), then the list as it is. */
async function change(user: SessionUser, t: SipNight, f: (row: Held | null) => Partial<Pick<Row, "list" | "was" | "round">> | null): Promise<{ sip: SipRead | null }> {
  return tx(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [keyOf(t, user.id)]);
    const row = await rowOf(t, user.id, db);
    const to = f(row);
    if (to && row) {
      const r = { ...row, ...to };
      await db.query("UPDATE sip_games SET list = $2, was = $3, round = $4, v = v + 1 WHERE id = $1", [r.id, JSON.stringify(r.list), r.was && JSON.stringify(r.was), r.round]);
    } else if (to?.list)
      // (`cards` is the release before's, which has none of this night's.)
      await db.query("INSERT INTO sip_games (season_id, episode, league, event, couch_id, made_by, cards, list) VALUES ($1, $2, $3, $4, $5, $6, '[]', $7)", [
        t.season?.id ?? null,
        t.season?.n ?? null,
        t.sport?.league ?? null,
        t.sport?.event ?? null,
        t.couch,
        user.id,
        JSON.stringify(to.list),
      ]);
    const now = to ? await rowOf(t, user.id, db) : row;
    return { sip: now && asRead(now) };
  });
}

export async function sipAct(user: SessionUser, t: SipNight, body: Record<string, unknown>): Promise<{ sip: SipRead | null }> {
  if (body.list === "new") {
    const round = Number(body.round) || 0;
    const [bank, last] = await Promise.all([bankFor(t), round ? [] : lastTime(user.id, t)]);
    return change(user, t, (row) => {
      // Somebody else has one out since: theirs is the list.
      if (row && row.round !== round) return null;
      const list = listOf(bank, { seed: randomUUID(), not: row ? [...row.list, ...(row.was ?? [])].map((l) => l.words) : last });
      return row ? { list, was: row.list, round: row.round + 1 } : { list };
    });
  }
  if (body.undo !== undefined) return change(user, t, (row) => (row?.was && row.round === Number(body.undo) ? { list: row.was, was: null, round: row.round + 1 } : null));
  if (body.line !== undefined) {
    const words = typedAs(body.words);
    return change(user, t, (row) => {
      const list = row && swapped(row.list, typedAs(body.line), words);
      if (!list) throw new HttpError(409, "Somebody just changed that one");
      if (typeof list === "string") throw new HttpError(400, list);
      return { list };
    });
  }
  // A page from before this was a list, and what it had still to send: nothing's done, and it's told how it is.
  if (BEFORES.some((k) => body[k] !== undefined)) return { sip: await sipRead(user, t) };
  throw new HttpError(400, "list, undo or line");
}
