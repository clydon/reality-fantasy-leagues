import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { cardOf, dealIn, dealOut, known, onTable, put, sipOf, sipsIn, tallied, wontDo, WORDS_MOST, type Card, type Dealt, type Put, type Tap } from "@/lib/game/sip/deal";
import { bankOf, hasOf, kindOfShow, ownCards, sportOfLeague, type Come, type SipCard } from "@/lib/game/sip/own";
import { lookAgain } from "@/lib/game/said";
import { tapOf } from "@/lib/sports/late";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool, tx } from "./db";
import { keepsTo, seenThrough, switchOn } from "./guard";
import { scoreBook } from "./live-results";
import { firstAfter } from "./night";
import { PERSON_NAME_SQL } from "./person-name";
import { DEFAULT_RUNTIME_MIN, seasonSchedules } from "./schedule";
import { leaguePath } from "./sports/find";
import { hereNow } from "./sports/here";
import { nightAccess } from "./watch-along";
import { whoIsOn } from "./watch-sessions";
import { keptOf, placeOn, readerOf, stampOf, type Airing, type Reader, type SaysCopy } from "./whose-copy";

// Take a sip, the server (docs/PLAN-show-calls.md, "Take a sip"; the rules: src/lib/game/sip; migration 0531). A night is an episode (/api/seasons/[seasonId]/watch/[n]/sip) or one real game
// (/api/sports/sip?league=&event=), on a couch (`?couch=`; none: yours alone):
//   GET    ?at=                the table as you may see it from where you are (`at`: ms into the episode, or the game's own time), or null. It comes with the watch along's own reads too, so an open one
//                              asks for nothing more: a show's calls (show-calls.ts callsRead), a game's talk (/api/sports/league/chat)
//   GET    ?bank=1             what a deal's made from, who's on it now, and last time's cards
//   POST   { put: [{ words, who }], round, at }   the table laid: a deal, another, one put back, your own words in place of a card. `round`: the one it's laid over (0: none yet)
//   POST   { in: true } | { out: true }           dealt in; sitting it out
//   POST   { tap: card, at, key, tapped }         it happened (`at` none: live in a real game, so when it was tapped)
//   POST   { again: boolean }                     at the end: the same cards next time, or new ones
//   DELETE .../[key]?at=                          that tap of yours taken back, whether it had got here or not
//
// Whoever taps is believed. A tap reaches somebody else once they've got to where it was tapped, never before; two people who saw the same thing are one sip (deal.ts sipOf). Watched privately, or not
// on your shows, it's a table of your own, as what you say there is (watch-along.ts). Nothing here says who had what, and nothing counts it.

export interface SipNight {
  season?: { id: string; n: number };
  sport?: { league: string; event: string };
  couch: string | null;
  /** How much of it there's been (ms, or the time now for a real game); null: it hasn't started. */
  aired: number | null;
  /** An episode's airing, and what the phone asking says of its copy of it: where on its clock somebody else's tap is (two-copies.ts). */
  airing?: Airing;
  says?: SaysCopy;
}

export interface SipRead {
  id: string;
  v: number;
  round: number;
  cards: { id: string; words: string; n: number | null; who: string[] | "all"; by?: string }[];
  people: { id: string; name: string }[];
  /** You've a card. */
  in: boolean;
  /** You said you'd sit it out. */
  out: boolean;
  /** You've When I'm watching off: a card would tell the couch you're here, so it's yours to ask for, and you're never just dealt in. */
  quiet?: true;
  /** How many times each has come, by where you are. */
  counts: Record<string, number>;
  /** The last few of them, for whose sip it is. */
  sips: { id: string; card: string; at: number; who: string }[];
  /** Your own last taps, for Undo. */
  yours: { key: string; card: string; sip: string; wall: number }[];
  /** What the show's done, by where you are: the end's. */
  did: { words: string; n: number }[];
  again: boolean | null;
}
export interface SipBank {
  bank: SipCard[];
  /** You first, then who else has it open. */
  people: { id: string; name: string }[];
  /** Last time's, where they're to come out again. */
  same: string[] | null;
  /** Last time's, so a new deal isn't them. */
  not: string[];
}

const LAST = 12;
/** Nobody taps this often: something's stuck. */
const MOST_TAPS = 300;
const AHEAD_SLACK_MS = 5_000;
const EVENT = /^[\w.-]{1,40}$/;

interface Row {
  id: string;
  made_by: string | null;
  cards: Card[];
  sat_out: string[];
  round: number;
  v: number;
  again: boolean | null;
}
type Queryable = { query: typeof pool.query };

// ---------- which night ----------

/** An episode's: whoever may watch it along, on the couch they'd be heard by. */
export async function showNight(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, says: SaysCopy = {}, now = new Date()): Promise<SipNight> {
  const { n, couch, aired, airing } = await nightAccess(user, seasonId, couchId, nIn, now);
  return { season: { id: seasonId, n }, couch: await heardBy(user.id, seasonId, couch), aired, airing, says };
}
export const heardBy = async (userId: string, seasonId: string, couch: string | null) => (couch && !(await keepsTo(userId, seasonId)) ? couch : null);

export async function sportNight(user: SessionUser, league: unknown, event: unknown, couchId: string | null, now = new Date()): Promise<SipNight> {
  const at = leaguePath(league);
  if (!at || typeof event !== "string" || !EVENT.test(event)) throw new HttpError(400, "Say which game: ?league=&event=");
  if (couchId && (await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "You're not on that couch");
  return { sport: { league: at, event }, couch: couchId, aired: now.getTime() };
}

/** The night's table, by whose it is. */
const whereOf = (t: SipNight, me: string): [string, unknown[]] => {
  const [night, p] = t.season ? ["season_id = $1 AND episode = $2", [t.season.id, t.season.n]] : ["league = $1 AND event = $2", [t.sport!.league, t.sport!.event]];
  return t.couch ? [`${night} AND couch_id = $3`, [...p, t.couch]] : [`${night} AND couch_id IS NULL AND made_by = $3`, [...p, me]];
};
const keyOf = (t: SipNight, me: string) => `sip:${t.season ? `${t.season.id}:${t.season.n}` : `${t.sport!.league}:${t.sport!.event}`}:${t.couch ?? me}`;
const dealtOf = (r: Row): Dealt => ({ cards: r.cards, round: r.round });

// ---------- reading ----------

type TapRow = { key: string; card: string; user_id: string; at_ms: string; wall: string; sip: string; copy_ms: number | null; aired_ms: number | null; late_ms: number | null };
/** A tap, at its minute on the clock of whoever's asking. */
const asTap =
  (to: Reader | null) =>
  (r: TapRow): Tap & { key: string } => ({ key: r.key, card: r.card, who: r.user_id, at: to ? placeOn(to, stampOf(Number(r.at_ms), r), r.user_id, Number(r.wall)) : Number(r.at_ms), wall: Number(r.wall), sip: r.sip });
const readerFor = async (me: string, t: SipNight, at: number | null, ago = 0): Promise<Reader | null> => (t.airing && at !== null ? readerOf(me, t.says ?? {}, at, t.airing, ago) : null);
const TAPS = `SELECT key, card, user_id, at_ms::text AS at_ms, (extract(epoch FROM wall) * 1000)::text AS wall, sip, copy_ms, aired_ms, late_ms FROM sip_taps WHERE game_id = $1 AND gone_at IS NULL`;

/** The table from where somebody is; `next`, the moment of theirs at which it says something more with nothing written (night.ts). */
export async function sipRead(user: Pick<SessionUser, "id">, t: SipNight, atIn: number | null, db: Queryable = pool): Promise<{ sip: SipRead | null; next: number | null }> {
  const [where, params] = whereOf(t, user.id);
  const { rows } = await db.query<Row>(`SELECT id, made_by, cards, sat_out, round, v, again FROM sip_games WHERE ${where}`, params);
  const row = rows[0];
  if (!row) return { sip: null, next: null };
  const at = atIn === null || t.aired === null ? null : Math.min(atIn, t.aired + AHEAD_SLACK_MS);
  const to = await readerFor(user.id, t, at);
  const taps = (await db.query<TapRow>(TAPS, [row.id])).rows.map(asTap(to));
  const table = to ? row.cards.map((c) => (c.at ? { ...c, at: placeOn(to, { at: c.at, copy: c.copy, aired: c.aired, late: c.late }, c.by ?? null, 0) } : c)) : row.cards;
  const seen = at === null && t.season ? (await seenThrough(user.id, t.season.id)) >= t.season.n : false;
  const reached = taps.filter((x) => x.who === user.id || seen || (at !== null && x.at <= at));
  const sips = sipsIn(reached);
  const last = sips.slice(-LAST);
  const mine = !!cardOf(row.cards, user.id);
  const out = row.sat_out.includes(user.id);
  const quiet = !!t.couch && !mine && !out && !(await db.query<{ on: boolean }>(`SELECT ${switchOn("now", "$1")} AS on`, [user.id])).rows[0].on;
  const cards = onTable(table, { me: user.id, at, seen });
  const counts: Record<string, number> = {};
  for (const s of sips) counts[s.card] = (counts[s.card] ?? 0) + 1;
  return {
    sip: {
      id: row.id,
      v: row.v,
      round: row.round,
      cards,
      // (Whoever saw something and has gone since is somebody still.)
      people: await namesOf([...new Set([...cards.flatMap((c) => (c.who === "all" ? [] : c.who)), ...last.map((s) => s.who)])], db),
      in: mine,
      out,
      ...(quiet ? { quiet: true as const } : {}),
      counts,
      sips: last,
      yours: reached
        .filter((x) => x.who === user.id)
        .sort((a, b) => a.wall - b.wall)
        .slice(-4)
        .map(({ key, card, sip, wall }) => ({ key, card, sip, wall })),
      did: tallied(row.cards, sips),
      again: row.again,
    },
    next: at === null ? null : lookAgain(firstAfter([...taps.map((x) => x.at), ...table.map((c) => c.at ?? null)], at), at),
  };
}

async function namesOf(ids: string[], db: Queryable): Promise<{ id: string; name: string }[]> {
  if (!ids.length) return [];
  const { rows } = await db.query<{ id: string; name: string }>(`SELECT u.id, ${PERSON_NAME_SQL("u")} AS name FROM "user" u WHERE u.id = ANY($1::text[])`, [ids]);
  return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

/** Who else on the couch has it open now, as this person may be told. */
async function othersOn(user: SessionUser, t: SipNight): Promise<string[]> {
  if (!t.couch) return [];
  if (t.season) return (await whoIsOn(user.id, t.couch, { seasonId: t.season.id, episode: t.season.n })).now.map((w) => w.userId);
  return hereNow({ couchId: t.couch, league: t.sport!.league, event: t.sport!.event })
    .filter((x) => !x.guest && x.userId !== user.id)
    .map((x) => x.userId);
}

// ---------- the bank ----------

const BANK_MS = 5 * 60_000;
const banks = new Map<string, { at: number; bank: Promise<SipCard[]> }>();
/** What a night's cards are dealt from. Kept a few minutes: it's the same for everybody, since it reads only the episodes before it, which anybody who may watch it along has seen. */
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

export async function sipBank(user: SessionUser, t: SipNight): Promise<SipBank> {
  const [bank, others, last] = await Promise.all([bankFor(t), othersOn(user, t), lastTime(user.id, t)]);
  const words = (last?.cards ?? []).filter((c) => !c.off).map((c) => c.words);
  return { bank, people: await namesOf([user.id, ...others], pool), same: last?.again && words.length ? words : null, not: last?.again ? [] : words };
}
/** The couch's table on the episode before this one of the season, or on the last game of the league. */
async function lastTime(me: string, t: SipNight): Promise<Pick<Row, "cards" | "again"> | null> {
  const whose = t.couch ? "couch_id = $3" : "couch_id IS NULL AND made_by = $3";
  const { rows } = t.season
    ? await pool.query<Pick<Row, "cards" | "again">>(`SELECT cards, again FROM sip_games WHERE season_id = $1 AND episode < $2 AND ${whose} ORDER BY episode DESC LIMIT 1`, [t.season.id, t.season.n, t.couch ?? me])
    : await pool.query<Pick<Row, "cards" | "again">>(`SELECT cards, again FROM sip_games WHERE league = $1 AND event <> $2 AND ${whose} ORDER BY created_at DESC LIMIT 1`, [t.sport!.league, t.sport!.event, t.couch ?? me]);
  return rows[0] ?? null;
}

// ---------- writing ----------

type Change = Partial<Pick<Row, "cards" | "sat_out" | "round" | "again">>;
/** One at a time on a night's table; what it does to it (null: nothing), then the table as they see it. */
async function change(user: SessionUser, t: SipNight, at: number | null, f: (db: Queryable, row: Row | null) => Promise<Change | null>): Promise<{ sip: SipRead | null }> {
  return tx(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [keyOf(t, user.id)]);
    const [where, params] = whereOf(t, user.id);
    const { rows } = await db.query<Row>(`SELECT id, made_by, cards, sat_out, round, v, again FROM sip_games WHERE ${where}`, params);
    const to = await f(db, rows[0] ?? null);
    if (to && rows[0]) {
      const r = { ...rows[0], ...to };
      await db.query("UPDATE sip_games SET cards = $2, sat_out = $3, round = $4, again = $5, v = v + 1 WHERE id = $1", [r.id, JSON.stringify(r.cards), JSON.stringify(r.sat_out), r.round, r.again]);
    } else if (to?.cards)
      await db.query("INSERT INTO sip_games (season_id, episode, league, event, couch_id, made_by, cards, round) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [
        t.season?.id ?? null,
        t.season?.n ?? null,
        t.sport?.league ?? null,
        t.sport?.event ?? null,
        t.couch,
        user.id,
        JSON.stringify(to.cards),
        to.round ?? 1,
      ]);
    return { sip: (await sipRead(user, t, at, db)).sip };
  });
}

const wordsOf = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, WORDS_MOST + 1) : "");
function putOf(v: unknown): Put[] {
  if (!Array.isArray(v) || v.length > 12) throw new HttpError(400, "put: [{ words, who }]");
  return v.map((x: { words?: unknown; who?: unknown }) => ({
    words: wordsOf(x?.words),
    who: x?.who === "all" ? "all" : Array.isArray(x?.who) ? [...new Set(x.who.filter((y: unknown): y is string => typeof y === "string"))].slice(0, 100) : [],
  }));
}
/** Where a phone says it is, or null. */
export const sipAt = (v: unknown): number | null => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.floor(Number(v)));

export async function sipAct(user: SessionUser, t: SipNight, body: Record<string, unknown>, now = Date.now()): Promise<{ sip: SipRead | null }> {
  const at = sipAt(body.at);
  if (body.put !== undefined) return lay(user, t, putOf(body.put), Number(body.round) || 0, at);
  if (body.tap !== undefined) return tap(user, t, body, at, now);
  if (body.in === true) {
    const bank = await bankFor(t);
    return change(user, t, at, async (_, row) => {
      if (!row || cardOf(row.cards, user.id)) return null;
      return { cards: dealIn(dealtOf(row), user.id, bank, row.id), sat_out: row.sat_out.filter((x) => x !== user.id) };
    });
  }
  if (body.out === true)
    return change(user, t, at, async (_, row) => (row && !(row.sat_out.includes(user.id) && !cardOf(row.cards, user.id)) ? { cards: dealOut(row.cards, user.id), sat_out: [...new Set([...row.sat_out, user.id])] } : null));
  if (typeof body.again === "boolean") return change(user, t, at, async (_, row) => (row ? { again: body.again as boolean } : null));
  throw new HttpError(400, "put, in, out, tap or again");
}

/** Cards that never came and aren't out any more: this many are kept, so the last deal or two can be put back. */
const KEPT_OFF = 12;
async function lay(user: SessionUser, t: SipNight, next: Put[], round: number, at: number | null): Promise<{ sip: SipRead | null }> {
  const who = next.flatMap((x) => (x.who === "all" ? [] : x.who));
  if (who.some((x) => x !== user.id)) {
    const { rows } = t.couch ? await pool.query<{ user_id: string }>("SELECT user_id FROM couch_members WHERE couch_id = $1 AND user_id = ANY($2::text[])", [t.couch, who]) : { rows: [] };
    if (who.some((x) => x !== user.id && !rows.some((r) => r.user_id === x))) throw new HttpError(400, "Only people on the couch");
  }
  const bank = await bankFor(t);
  return change(user, t, at, async (db, row) => {
    // Somebody else has dealt since: theirs is what's out.
    if ((row?.round ?? 0) !== round) throw new HttpError(409, "Somebody just dealt");
    const why = wontDo(next, bank);
    if (why) throw new HttpError(400, why);
    const d = put(row ? dealtOf(row) : { cards: [], round: 0 }, next, { by: user.id, at: at || null, bank, ...(at && t.airing ? { kept: keptOf(t.says ?? {}, at, t.airing) } : {}) });
    const { rows: came } = row ? await db.query<{ card: string }>("SELECT DISTINCT card FROM sip_taps WHERE game_id = $1", [row.id]) : { rows: [] };
    const keep = new Set([...came.map((x) => x.card), ...d.cards.flatMap((c) => (!c.off && c.was ? [c.was.id] : [])), ...d.cards.filter((c) => c.off).slice(0, KEPT_OFF).map((c) => c.id)]);
    return { cards: d.cards.filter((c) => !c.off || keep.has(c.id)), round: d.round, sat_out: (row?.sat_out ?? []).filter((x) => !who.includes(x)) };
  });
}

async function tap(user: SessionUser, t: SipNight, body: Record<string, unknown>, said: number | null, now: number): Promise<{ sip: SipRead | null }> {
  const { key, tap: card } = body;
  const wall = tapOf(body.tapped, now) ?? now;
  // Live in a real game, a phone says no place: it's when the thumb came down.
  const at = said ?? (t.sport ? Math.floor(wall) : null);
  if (typeof key !== "string" || !isUuid(key) || typeof card !== "string" || at === null) throw new HttpError(400, "tap: a card, at and key");
  if (t.aired === null || at > t.aired + (t.sport ? 60_000 : AHEAD_SLACK_MS)) throw new HttpError(409, "That moment hasn't aired yet");
  const kept = t.airing ? keptOf(t.says ?? {}, at, t.airing, now - wall) : null;
  // (What's come since it was tapped is theirs to see too, where it's been a while on its way.)
  return change(user, t, said ?? (t.sport ? now : null), async (db, row) => {
    if (!row || !known(row.cards, card)) throw new HttpError(404, "That card isn't on the table");
    // Said again, its answer lost on the way; or taken back before it ever got here.
    if ((await db.query("SELECT 1 FROM sip_taps WHERE user_id = $1 AND key = $2", [user.id, key])).rows.length) return null;
    const taps = (await db.query<TapRow>(TAPS, [row.id])).rows.map(asTap(await readerFor(user.id, t, at, now - wall)));
    if (taps.filter((x) => x.who === user.id).length >= MOST_TAPS) throw new HttpError(429, "That's a lot of sips");
    const sip = sipOf(taps, { card, who: user.id, at, wall });
    // (One thumb down twice is the tap it was.)
    if (sip && taps.some((x) => x.sip === sip && x.who === user.id)) return null;
    await db.query(
      `INSERT INTO sip_taps (user_id, key, game_id, card, at_ms, wall, sip, copy_ms, aired_ms, late_ms) VALUES ($1, $2, $3, $4, $5, to_timestamp($6::float8 / 1000), COALESCE($7::uuid, gen_random_uuid()), $8, $9, $10)`,
      [user.id, key, row.id, card, at, wall, sip, kept?.copy ?? null, kept?.aired ?? null, kept?.late ?? null]
    );
    return {};
  });
}

/** Taken back by the phone's own key: gone, and should it only now be on its way, it never comes. */
export async function sipUndo(user: SessionUser, t: SipNight, key: string, at: number | null): Promise<{ sip: SipRead | null }> {
  if (!isUuid(key)) throw new HttpError(404, "Not one of yours");
  return change(user, t, at, async (db, row) => {
    if (!row) return null;
    await db.query(
      `INSERT INTO sip_taps (user_id, key, game_id, card, at_ms, gone_at) VALUES ($1, $2, $3, '', 0, now())
       ON CONFLICT (user_id, key) DO UPDATE SET gone_at = COALESCE(sip_taps.gone_at, now())`,
      [user.id, key, row.id]
    );
    return {};
  });
}
