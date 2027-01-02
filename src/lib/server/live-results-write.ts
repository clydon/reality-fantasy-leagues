import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { agreesWith, liveRecord, type LiveRecord } from "@/lib/game/live-results";
import { sureAt, type Where } from "@/lib/game/two-copies";
import { isUuid, type SessionUser } from "./auth-helpers";
import { tapOf } from "@/lib/sports/late";
import { HttpError, pool } from "./db";
import { sharesSql } from "./guard";
import { couchResults, groupsAt, RESEARCH_ITEM, scoreBook, waysOf } from "./live-results";
import { isKey, keepMade, madeBefore, takeBackSent } from "./said-once";
import { watchAccess } from "./watch-along";
import { keptOf, stampOf, whereOf, type SaysCopy } from "./whose-copy";

// Community scoring, the writes (docs/PLAN-community-scoring.md; the rules are src/lib/game/live-results.ts; the read is
// live-results.ts): add a result at a moment (or agree with the same one: no doubling, at the latest moment), confirm a side
// of a split, take yours back, open one or hide it for yourself (one of research's results nobody scored too). Each is made with
// one of Score it's entries from the season's rulebook (formats/rulebook-entry.js, the rules' liveRecord) and checked against
// the season: the moment is one of the entry's; the people are in its cast and as many as the entry takes; a group is one in
// the game at the episode. Only on an episode you may watch that has aired, at a moment that has. Research's results being in
// doesn't stop it (the user, 2026-12-02: research has no timing; a result scored after gives later viewers its moment): research
// still judges it, so one it agrees with reaches them as research's at the moment scored, and one it contradicts reaches nobody
// who hasn't seen it.
//
// Each counts from when the thumb came down (`tapped`; docs/PLAN-lost-signal.md), never later than now: one kept on a phone with no signal, sent hours
// after, isn't the couch's last word over what's been said since. Sent again, by its key, it's once.

const AHEAD_SLACK_MS = 5000;
/** The most people one vote sends home (two at one vote happens; more is a typo). */
const OUT_AT_ONCE = 4;
const BURST_MAX = 12;
const PER_EPISODE_MAX = 400;

function msParam(v: unknown, name: string): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > 21_600_000) throw new HttpError(400, `${name} must be a moment of the episode, in ms`);
  return Math.floor(ms);
}

/** An add's body: its entry and moment (or `out`), whom it names, and when on your clock. */
export interface AddBody extends SaysCopy {
  entry?: unknown;
  moment?: unknown;
  out?: unknown;
  people?: unknown;
  group?: unknown;
  on?: unknown;
  member?: unknown;
  votes?: unknown;
  amount?: unknown;
  /** Which way out, where a vote has several (banished as a Traitor, as a Faithful): its id. */
  way?: unknown;
  /** Who went home at a vote: which vote of the night (1, the first, by default), and `nobody` for a vote nobody left at. */
  vote?: unknown;
  /** A one-answer moment: which time tonight it happened (1, the first, by default): Immunity 2 on a finale (BACKLOG 569). */
  nth?: unknown;
  nobody?: unknown;
  at?: unknown;
  mode?: unknown;
  replaces?: unknown;
  /** When the thumb came down, by the server's clock carried on, and the phone's own key for it (src/lib/outbox.ts). */
  tapped?: unknown;
  key?: unknown;
  /** A show call it answers (its shortcut in Score it, or its card's What happened?): it settles that call only (show-calls.ts). */
  call?: unknown;
}

/** What an add names, checked against the season: its people, and its group, whom, member, votes or number. */
interface Said {
  people: string[];
  group: string | null;
  on: string[];
  member: string | null;
  votes: number | null;
  units: number | null;
}

const words = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

/** The season's cast by name, any case. */
async function castNames(seasonId: string): Promise<Map<string, string>> {
  const { rows } = await pool.query<{ name: string }>("SELECT name FROM season_cast WHERE season_id = $1", [seasonId]);
  return new Map(rows.map((r) => [r.name.toLowerCase(), r.name]));
}

/** Who an add names, as the season has them, as many as its entry takes (rec.wants). */
async function saidOf(seasonId: string, n: number, rec: LiveRecord, body: AddBody): Promise<Said> {
  const said: Said = { people: [], group: null, on: [], member: null, votes: null, units: rec.eachTime ? 1 : null };
  const list = strings(body.people);
  if (rec.wants === "none") {
    if (list.length) throw new HttpError(400, "That's about the night, not anyone in it");
    return said;
  }
  if (rec.wants === "oneOrNone" && !list.length) return said;
  // Nobody went home at that vote (an idol, a tie broken another way): said as such, never as an empty answer.
  if (rec.wants === "out" && body.nobody === true) {
    if (list.length) throw new HttpError(400, "Nobody, or who went home: not both");
    return said;
  }
  // A group's win: the group as the season has it at the episode, and its members then.
  if ((rec.wants === "group" || rec.wants === "groupOrOne") && body.group !== undefined) {
    const named = words(body.group).toLowerCase();
    const members = [...(await groupsAt(seasonId, n, n, false))].filter(([, g]) => !!g && g.toLowerCase() === named);
    if (!named || !members.length) throw new HttpError(400, "That group isn't in the game now");
    return { ...said, group: members[0][1], people: members.map(([name]) => name).sort() };
  }
  if (rec.wants === "group") throw new HttpError(400, "Name the group that won it");
  const cast = await castNames(seasonId);
  const inCast = (xs: string[]) => {
    const names = [...new Set(xs.map((x) => cast.get(x.trim().toLowerCase()) ?? null))];
    if (!names.length || names.includes(null)) throw new HttpError(400, "Name someone in the cast");
    return (names as string[]).sort();
  };
  said.people = inCast(list);
  if (rec.wants === "out" && said.people.length > OUT_AT_ONCE) throw new HttpError(400, `At most ${OUT_AT_ONCE} go home at one vote`);
  if (rec.wants !== "any" && rec.wants !== "exactly" && rec.wants !== "out" && said.people.length !== 1) throw new HttpError(400, "That one is one person");
  if (rec.wants === "exactly" && said.people.length !== rec.count) throw new HttpError(400, `That one is ${rec.count} people`);
  if (rec.wants === "votes") {
    const v = Number(body.votes);
    if (!Number.isInteger(v) || v < 1 || v > 99) throw new HttpError(400, "votes: how many they have now, 1 or more");
    said.votes = v;
  } else if (rec.wants === "amount") {
    const a = Number(body.amount);
    if (!Number.isInteger(a) || a < 1 || a > 1_000_000) throw new HttpError(400, "amount: a whole number, 1 or more");
    said.units = a;
  } else if (rec.wants === "member") {
    const m = words(body.member);
    if (!m || m.length > 40) throw new HttpError(400, "member: which of the two, by first name");
    said.member = m;
  } else if (rec.wants === "whom") {
    said.on = inCast(strings(body.on));
    if (said.on.includes(said.people[0])) throw new HttpError(400, "On someone else");
  }
  return said;
}

/**
 * Add a result at a moment (or agree with the same one already in: one result, at the latest moment), as one of Score it's
 * entries. `replaces`: one of yours it changes (taken back in the same step: approach B, tap another to change it; a vote read
 * is your count going up).
 */
export async function addLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, body: AddBody, now = new Date()): Promise<{ id: string; agreed: boolean; sure?: number }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = msParam(body.at, "at");
  if (at > aired + AHEAD_SLACK_MS) throw new HttpError(409, "That moment hasn't aired yet");
  const mode = body.mode === "live" ? "live" : "stream";
  const book = await scoreBook(seasonId, n);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const got = liveRecord(entryShapes(book.blocks as never), book.aliases as never, waysOf(book), body);
  if ("error" in got) throw new HttpError(got.error[0], got.error[1]);
  const rec = got.record;
  const said = await saidOf(seasonId, n, rec, body);
  const tapped = tapOf(body.tapped, now.getTime()) ?? now.getTime();
  const kept = keptOf(body, Math.min(at, aired), airing, now.getTime() - tapped);
  const slot = rec.slot && rec.slotByPerson ? `${rec.slot}:${said.people[0]}` : rec.slot;
  const replaces = typeof body.replaces === "string" && isUuid(body.replaces) ? body.replaces : null;
  // A call it answers: one on this episode and couch (or yours alone), made from this entry.
  let call: string | null = null;
  if (body.call !== undefined && body.call !== null) {
    const id = typeof body.call === "string" && isUuid(body.call) ? body.call : null;
    const { rows } = id
      ? await pool.query<{ entry: string | null }>(
          "SELECT ask->>'entry' AS entry FROM show_calls WHERE id = $1 AND season_id = $2 AND episode = $3 AND ((couch_id IS NOT NULL AND couch_id = $4::uuid) OR (couch_id IS NULL AND made_by = $5))",
          [id, seasonId, n, couch, user.id]
        )
      : { rows: [] };
    if (!rows[0]) throw new HttpError(404, "Call not found");
    if (rows[0].entry && rows[0].entry !== rec.entry) throw new HttpError(400, "That isn't what the call asks");
    call = id;
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // One add at a time an episode a couch: agreeing is read and written whole.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`live:${seasonId}:${n}:${couch ?? user.id}`]);
    const had = isKey(body.key) ? await madeBefore(client, user.id, body.key) : null;
    if (had) {
      await client.query("COMMIT");
      return { id: had.line, agreed: false };
    }
    const { rows: counts } = await client.query(
      `SELECT count(*) FILTER (WHERE t.confirmed_at > now() - interval '10 seconds')::int AS burst, count(*)::int AS total
         FROM live_result_taps t JOIN live_results r ON r.id = t.result_id WHERE t.user_id = $1 AND r.season_id = $2 AND r.episode = $3`,
      [user.id, seasonId, n]
    );
    if (counts[0].burst >= BURST_MAX) throw new HttpError(429, "Slow down a little");
    // (A no for good: a 429's asked again.)
    if (counts[0].total >= PER_EPISODE_MAX) throw new HttpError(409, "That's a lot for one episode");
    if (replaces) {
      await client.query(
        `UPDATE live_result_taps t SET taken_back_at = ${WHEN("$6")} FROM live_results r
          WHERE t.result_id = $1 AND t.user_id = $2 AND r.id = t.result_id AND r.season_id = $3 AND r.episode = $4 AND r.couch_id IS NOT DISTINCT FROM $5::uuid
            AND t.confirmed_at <= ${WHEN("$6")} + ${NEAR}`,
        [replaces, user.id, seasonId, n, couch, tapped]
      );
    }
    // Every tap on the couch's, not only those you may see: the same result is one, whoever shares their watch along.
    const { results } = await couchResults(seasonId, n, couch, user.id, { db: client, all: true });
    const add = { kind: rec.kind, moment: rec.moment, method: rec.method, segment: rec.segment, onMoment: rec.onMoment, slot, ...said };
    const match = agreesWith(results, { ...add, at: Math.min(at, aired) }, rec.eachTime);
    let id = match?.id ?? null;
    if (!id) {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, method, people, segment, slot, units, group_name, on_people, on_moment, member, votes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
        [seasonId, n, couch, rec.entry, rec.kind, rec.moment, rec.method, said.people, rec.segment, slot, said.units, said.group, said.on, said.on.length ? rec.onMoment : null, said.member, said.votes]
      );
      id = rows[0].id;
    }
    await client.query(
      `INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode, confirmed_at, copy_ms, aired_ms, late_ms, show_ms) VALUES ($1, $2, $3, $4, ${WHEN("$5")}, $6, $7, $8, $9)
       ON CONFLICT (result_id, user_id) DO UPDATE SET ${LATER}, mode = EXCLUDED.mode, ${AGAIN}`,
      [id, user.id, Math.min(at, aired), mode, tapped, kept.copy, kept.aired, kept.late, kept.show]
    );
    if (isKey(body.key)) await keepMade(client, user.id, body.key, id);
    // Scored from a call: the result is that call's answer (one already tied to a call keeps it).
    if (call) await client.query("UPDATE live_results SET call_id = $2 WHERE id = $1 AND call_id IS NULL", [id, call]);
    await client.query("COMMIT");
    const sure = await sureFor(user.id, id, whereOf(body, Math.min(at, aired), airing, now.getTime() - tapped), body).catch(() => null);
    return { id, agreed: !!match, ...(sure !== null && { sure }) };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Where their own clock should have been, by somebody who had the same thing and whose clock is sure (two-copies.ts sureAt): only where that's further on than they'd got, and by no more than their phone says it could be
 *  (tv-clock.ts scoredAt puts it there). From the people who share what they score, as everything of theirs does; a time and nothing else. */
async function sureFor(me: string, id: string, v: Where, says: SaysCopy): Promise<number | null> {
  const most = Math.min(v.slot, Math.floor(Number(says.late) || 0));
  if (v.aired != null || most <= 0) return null;
  const { rows } = await pool.query<{ runtime_ms: number; copy_ms: number | null; aired_ms: number | null; late_ms: number | null; show_ms: number | null }>(
    `SELECT t.runtime_ms, t.copy_ms, t.aired_ms, t.late_ms, t.show_ms
       FROM live_results mine
       JOIN live_results r ON r.season_id = mine.season_id AND r.episode = mine.episode AND r.entry = mine.entry AND r.kind = mine.kind AND r.moment = mine.moment
        AND r.method IS NOT DISTINCT FROM mine.method AND r.people = mine.people AND r.group_name IS NOT DISTINCT FROM mine.group_name AND r.slot IS NOT DISTINCT FROM mine.slot
       JOIN live_result_taps t ON t.result_id = r.id AND t.user_id <> $2 AND t.taken_back_at IS NULL
      WHERE mine.id = $1 AND (t.aired_ms IS NOT NULL OR t.copy_ms IS NOT NULL) AND ${sharesSql("reactions", "t.user_id", "r.season_id")}
      LIMIT 200`,
    [id, me]
  );
  const at = sureAt(rows.map((r) => stampOf(r.runtime_ms, r)), v);
  return at !== null && at > v.at && at - v.at <= most ? at : null;
}

/** A tap's time as SQL has it. */
const WHEN = (ms: string) => `to_timestamp(${ms}::float8 / 1000)`;
/** A phone has the server's time to a second or so. */
const NEAR = "interval '2 seconds'";
/** The later of the two minutes, with the copy it was a minute of. */
const LATER = `runtime_ms = GREATEST(live_result_taps.runtime_ms, EXCLUDED.runtime_ms),
             copy_ms = CASE WHEN EXCLUDED.runtime_ms >= live_result_taps.runtime_ms THEN EXCLUDED.copy_ms ELSE live_result_taps.copy_ms END,
             aired_ms = CASE WHEN EXCLUDED.runtime_ms >= live_result_taps.runtime_ms THEN EXCLUDED.aired_ms ELSE live_result_taps.aired_ms END,
             late_ms = CASE WHEN EXCLUDED.runtime_ms >= live_result_taps.runtime_ms THEN EXCLUDED.late_ms ELSE live_result_taps.late_ms END,
             show_ms = CASE WHEN EXCLUDED.runtime_ms >= live_result_taps.runtime_ms THEN EXCLUDED.show_ms ELSE live_result_taps.show_ms END`;
/** Yours again: from the later of the two, and never over a taking back that came after it. */
const AGAIN = `confirmed_at = GREATEST(live_result_taps.confirmed_at, EXCLUDED.confirmed_at),
             taken_back_at = CASE WHEN live_result_taps.taken_back_at > EXCLUDED.confirmed_at THEN live_result_taps.taken_back_at END`;

/** A result you may act on: on an episode you may score, on this couch (or yours alone), and its episode. */
async function resultFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, now: Date) {
  if (!isUuid(seasonId) || !isUuid(resultId)) throw new HttpError(404, "Result not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  // On a couch, any of its results; on your own, only yours.
  const { rows } = await pool.query(
    `SELECT id FROM live_results r WHERE id = $1 AND season_id = $2 AND episode = $3 AND couch_id IS NOT DISTINCT FROM $4::uuid
        AND (couch_id IS NOT NULL OR EXISTS (SELECT 1 FROM live_result_taps t WHERE t.result_id = r.id AND t.user_id = $5))`,
    [resultId, seasonId, n, couch, user.id]
  );
  if (!rows.length) throw new HttpError(404, "Result not found");
  return { n, aired, airing };
}

/** Confirm a side of a split (or agree with a friend's): it's the most recently confirmed, so it counts (B1b). */
export async function confirmLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, body: { at?: unknown; mode?: unknown; tapped?: unknown } & SaysCopy, now = new Date()) {
  const { aired, airing } = await resultFor(user, seasonId, couchId, nIn, resultId, now);
  const at = Math.min(msParam(body.at, "at"), aired);
  const tapped = tapOf(body.tapped, now.getTime()) ?? now.getTime();
  const kept = keptOf(body, at, airing, now.getTime() - tapped);
  await pool.query(
    `INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode, confirmed_at, copy_ms, aired_ms, late_ms, show_ms) VALUES ($1, $2, $3, $4, ${WHEN("$5")}, $6, $7, $8, $9)
     ON CONFLICT (result_id, user_id) DO UPDATE SET ${LATER}, ${AGAIN}`,
    [resultId, user.id, at, body.mode === "live" ? "live" : "stream", tapped, kept.copy, kept.aired, kept.late, kept.show]
  );
  return { ok: true };
}

/** Take yours back: a result nobody stands behind is gone (approach B: tap yours again to take it off). `sent`: `resultId` is the key it was sent
 *  under, from a phone that never heard whether it got in (said-once.ts). */
export async function takeBackLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, o: { sent?: boolean; tapped?: unknown } = {}, now = new Date()) {
  const back = (db: { query: typeof pool.query }, id: string) =>
    db.query(`UPDATE live_result_taps SET taken_back_at = ${WHEN("$3")} WHERE result_id = $1 AND user_id = $2 AND taken_back_at IS NULL AND confirmed_at <= ${WHEN("$3")} + ${NEAR}`, [id, user.id, tapOf(Number(o.tapped), now.getTime()) ?? now.getTime()]);
  if (o.sent) {
    if (!isKey(resultId)) throw new HttpError(404, "Result not found");
    await takeBackSent(user.id, resultId, back);
    return { ok: true };
  }
  await resultFor(user, seasonId, couchId, nIn, resultId, now);
  const { rowCount } = await back(pool, resultId);
  if (!rowCount) throw new HttpError(404, "That one isn't yours to take back");
  return { ok: true };
}

/** Open a covered result, or hide one for yourself alone (approach B: Hide Jordan's for me); one of research's too. */
export async function markLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, mark: unknown, now = new Date()) {
  if (mark !== "reveal" && mark !== "hide") throw new HttpError(400, "reveal or hide");
  const col = mark === "reveal" ? "revealed_at" : "hidden_at";
  if (RESEARCH_ITEM.test(resultId)) {
    if (!isUuid(seasonId)) throw new HttpError(404, "Result not found");
    const { n } = await watchAccess(user, seasonId, couchId, nIn, now);
    await pool.query(
      `INSERT INTO live_research_marks (season_id, episode, item, user_id, ${col}) VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (season_id, episode, item, user_id) DO UPDATE SET ${col} = COALESCE(live_research_marks.${col}, now())`,
      [seasonId, n, resultId, user.id]
    );
    return { ok: true };
  }
  await resultFor(user, seasonId, couchId, nIn, resultId, now);
  await pool.query(
    `INSERT INTO live_result_marks (result_id, user_id, ${col}) VALUES ($1, $2, now())
     ON CONFLICT (result_id, user_id) DO UPDATE SET ${col} = COALESCE(live_result_marks.${col}, now())`,
    [resultId, user.id]
  );
  return { ok: true };
}
