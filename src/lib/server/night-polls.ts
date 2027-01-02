import { goneBefore } from "@/lib/game/calls";
import { askable, type Viewer } from "@/lib/game/askable";
import { called } from "@/lib/game/cast-name.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { canSay, nightPolls, stillAsked, type Given, type NightPoll } from "@/lib/game/night-polls";
import { publicMediaSrc } from "@/lib/game/selectors";
import { kindOfShow } from "@/lib/game/sip/own";
import { SLOW } from "@/lib/game/tv-clock";
import { LATE_MS, MAX_RUNTIME_MS } from "@/lib/game/watch-along";
import { tapOf } from "@/lib/sports/late";
import { isUuid, type SessionUser } from "./auth-helpers";
import { episodeFacts, seasonBook } from "./calls";
import { SHOWN } from "./came-in";
import { HttpError, pool } from "./db";
import { followsOpenly } from "./guard";
import { researchFinalAt, scoreBook } from "./live-results";
import { PERSON_NAME_SQL } from "./person-name";
import { DEFAULT_RUNTIME_MIN, seasonSchedules } from "./schedule";
import { heardBy } from "./sip";
import { watchAccess } from "./watch-along";
import { keptOf, placeOn, readerOf, stampOf, type Reader } from "./whose-copy";

// The polls a night of a show asks, the server (docs/PLAN-show-nights.md step 1; the questions and when they're due: src/lib/game/night-polls.ts; migration 0545). They come with the
// watch along's own read of its calls (show-calls.ts callsRead `polls`), so an open one asks for nothing more, and a new answer moves the couch's room as a line does (night.ts).
//   POST /api/seasons/[seasonId]/watch/[n]/polls?couch=   { poll, answer, at, asked, shut? } -> { polls }     yours; said again, it's changed
//
// Nobody's told what anybody else said till they've said theirs, or put it away (`shut`: the phone's word, kept nowhere here). One said long after its moment, by somebody who'd seen what
// happened, reaches the couch where they were when they said it, as a line does. Watched privately, or not on your shows, it's said to nobody else.

/** Somebody it could be. */
export interface PollFace {
  key: string;
  name: string;
  photo: string | null;
}
export interface PollView extends NightPoll {
  /** What you said, and where you were as it came up. */
  yours: { answer: string; asked: number } | null;
  /** Everybody's, yours among them, as far as you may see; null till you've said yours or put it away. */
  given: Given[] | null;
}
export interface PollsRead {
  polls: PollView[];
  people: PollFace[];
}

const KEPT_MS = 60_000;
/** Said within this of its coming up, it's about the question; after, it may be about what came of it. */
const ABOUT_MS = 120_000;
const keep = <T>(of: Map<string, { at: number; it: Promise<T> }>, key: string, ms: number, make: () => Promise<T>): Promise<T> => {
  const have = of.get(key);
  if (have && Date.now() - have.at < ms) return have.it;
  const it = make();
  of.delete(key);
  of.set(key, { at: Date.now(), it });
  it.catch(() => of.delete(key));
  if (of.size > 200) of.delete(of.keys().next().value as string);
  return it;
};

const resultsKept = new Map<string, { at: number; it: Promise<Viewer["results"]> }>();
/** Whether this episode's results are in, for askable(): none, early (they can move till noon the day after), or in. */
export const resultsIn = (seasonId: string, n: number): Promise<Viewer["results"]> =>
  keep(resultsKept, `${seasonId}:${n}`, 15_000, async () => {
    const { rows } = await pool.query("SELECT 1 FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit') LIMIT 1", [seasonId, n]);
    if (!rows.length) return "none";
    const finalAt = await researchFinalAt(seasonId, n);
    return finalAt !== null && Date.now() < finalAt ? "early" : "in";
  });

const peopleKept = new Map<string, { at: number; it: Promise<(PollFace & { gone: boolean })[]> }>();
/** Everybody anybody's met by the start of the episode, by name, and who'd gone by then. */
const castFor = (seasonId: string, n: number): Promise<(PollFace & { gone: boolean })[]> =>
  keep(peopleKept, `${seasonId}:${n}`, KEPT_MS, async () => {
    const [{ rows }, book] = await Promise.all([
      pool.query<{ id: string; name: string; photo_url: string | null }>(`SELECT c.id, c.name, c.photo_url FROM season_cast c WHERE c.season_id = $1 AND ${SHOWN("c", "$2")}`, [seasonId, n - 1]),
      seasonBook(seasonId, n - 1),
    ]);
    if (!rows.length) return [];
    const cast = rows.map((r) => ({ id: r.id, name: r.name, photo: publicMediaSrc(r.photo_url), from: null }));
    const gone = goneBefore(await episodeFacts(seasonId, book, n - 1, cast), n);
    return cast.map((c) => ({ key: c.id, name: c.name, photo: c.photo, gone: gone.has(c.id) })).sort((a, b) => called(a.name).localeCompare(called(b.name)));
  });
/** Everybody who was in as it began: whoever goes in it is still there after, and whoever comes in is nobody anybody's met. `also`: somebody one of you has said, whatever the results of the
 *  episode before have said of them since. */
const peopleFor = async (seasonId: string, n: number, also: ReadonlySet<string> = new Set()): Promise<PollFace[]> =>
  (await castFor(seasonId, n)).filter((c) => !c.gone || also.has(c.key)).map(({ key, name, photo }) => ({ key, name, photo }));

const nightKept = new Map<string, { at: number; it: Promise<NightPoll[]> }>();
/** An episode's, as they were first made. Two at once make the same ones, and the first in is what's kept. */
const nightFor = (seasonId: string, n: number): Promise<NightPoll[]> =>
  keep(nightKept, `${seasonId}:${n}`, KEPT_MS, async () => {
    const read = async () => (await pool.query<{ polls: NightPoll[] }>("SELECT polls FROM night_polls WHERE season_id = $1 AND episode = $2", [seasonId, n])).rows[0]?.polls ?? null;
    const had = await read();
    if (had) return stillAsked(had);
    const [{ rows: show }, book, schedules, people] = await Promise.all([
      pool.query<{ kind: string | null; type: string | null }>("SELECT sh.kind, sh.listing->>'type' AS type FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [seasonId]),
      // (As its rules were known going into it: a question never says what the show's about to spring.)
      scoreBook(seasonId, n - 1),
      seasonSchedules([seasonId]),
      peopleFor(seasonId, n),
    ]);
    if (!show[0]) return [];
    const blocks = (book?.blocks ?? null) as RulebookBlocks | null;
    const kind = kindOfShow({ ...show[0], blocks });
    if (askable({ by: "app", opinion: true }, { sport: kind === "sport", results: "none" }) !== "poll") return [];
    const schedule = schedules.get(seasonId);
    const polls = nightPolls({ kind, blocks, episode: n, lastEpisode: schedule?.episodeCount ?? null, phaseStarts: book?.phaseStarts, runtimeMin: schedule?.episodes.find((e) => e.number === n)?.runtimeMin ?? DEFAULT_RUNTIME_MIN, people: people.length });
    await pool.query("INSERT INTO night_polls (season_id, episode, polls) VALUES ($1, $2, $3) ON CONFLICT (season_id, episode) DO NOTHING", [seasonId, n, JSON.stringify(polls)]);
    return stillAsked((await read()) ?? polls);
  });

/** Which ones the phone says were put away. */
export const shutOf = (v: unknown): Set<string> => new Set((typeof v === "string" ? v.split(",") : Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && /^\w{1,40}$/.test(x)).slice(0, 12));

/**
 * The night's as this person may see them from where they are (`at`, ms in), and the next moment of theirs somebody's late word reaches them. `couch`: the one they're watching with, or none.
 */
export async function pollsRead(user: Pick<SessionUser, "id">, seasonId: string, n: number, couch: string | null, q: { at: number; seen: boolean; shut: ReadonlySet<string>; where: Reader }): Promise<PollsRead & { next: number[] }> {
  const polls = await nightFor(seasonId, n);
  if (!polls.length) return { polls: [], people: [], next: [] };
  const [, { rows }] = await Promise.all([
    castFor(seasonId, n),
    // (Somebody watching privately, or who has it off their shows since, is theirs to see alone.)
    pool.query<{ poll: string; user_id: string; name: string; answer: string; asked_ms: number; at_ms: number; copy_ms: number | null; aired_ms: number | null; late_ms: number | null; show_ms: number | null; said_at: Date }>(
      `SELECT a.poll, a.user_id, ${PERSON_NAME_SQL("u")} AS name, a.answer, a.asked_ms, a.at_ms, a.copy_ms, a.aired_ms, a.late_ms, a.show_ms, a.said_at FROM night_poll_answers a JOIN "user" u ON u.id = a.user_id
        WHERE a.season_id = $1 AND a.episode = $2 AND (a.user_id = $3 OR (a.couch_id = $4::uuid AND ${followsOpenly("a.user_id", "$1::uuid")} AND a.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $4::uuid)))
        ORDER BY a.said_at, a.user_id`,
      [seasonId, n, user.id, couch]
    ),
  ]);
  const next: number[] = [];
  return {
    people: await peopleFor(seasonId, n, new Set(rows.map((r) => r.answer))),
    polls: polls.map((p) => {
      const all = rows.filter((r) => r.poll === p.key);
      const mine = all.find((r) => r.user_id === user.id) ?? null;
      const open = !!mine || q.shut.has(p.key);
      const reached = (r: (typeof all)[number]) => {
        if (r.user_id === user.id || q.seen) return true;
        // At its minute on your clock. (Everybody's asked at the same minute of their own: somebody whose copy has no ads has seen more of it by then.)
        // A minute or two either way doesn't come into it for two on the same kind: it's what they thought of a question you've just had yourself. (Breaks they've skipped and not said so do: they'd seen that much more of it.)
        const at = placeOn(q.where, stampOf(r.at_ms, r), r.user_id, r.said_at), alike = placeOn({ ...q.where, hold: 0 }, { ...stampOf(r.at_ms, r), late: null }, r.user_id, r.said_at);
        const near = (r.late_ms ?? 0) <= r.at_ms * (1 / SLOW - 1) + 60_000;
        if ((near && alike <= r.at_ms && r.at_ms - r.asked_ms <= ABOUT_MS) || q.at >= at + LATE_MS) return true;
        next.push(at + LATE_MS);
        return false;
      };
      return { ...p, yours: mine ? { answer: mine.answer, asked: mine.asked_ms } : null, given: open ? all.filter(reached).map((r) => ({ userId: r.user_id, name: r.name, you: r.user_id === user.id, answer: r.answer })) : null };
    }),
    next,
  };
}

/** Yours. Said again it's changed; where the first of it was asked stays. */
export async function sayPoll(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, body: Record<string, unknown>, now = new Date()): Promise<PollsRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  const p = (await nightFor(seasonId, n)).find((x) => x.key === body.poll);
  if (!p) throw new HttpError(404, "That isn't one of tonight's");
  const people = await peopleFor(seasonId, n);
  if (!canSay(p, body.answer, new Set(people.map((x) => x.key)))) throw new HttpError(400, "That isn't one of its answers");
  const ms = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Math.floor(Number(v)), aired, MAX_RUNTIME_MS) : null);
  const at = ms(body.at);
  if (at === null) throw new HttpError(400, "at: where you are in it, in ms");
  const to = await heardBy(user.id, seasonId, couch);
  const ago = now.getTime() - (tapOf(body.tapped, now.getTime()) ?? now.getTime());
  const kept = keptOf(body, at, airing, ago);
  await pool.query(
    `INSERT INTO night_poll_answers (user_id, season_id, episode, poll, couch_id, answer, asked_ms, at_ms, copy_ms, aired_ms, late_ms, show_ms) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (user_id, season_id, episode, poll) DO UPDATE SET answer = EXCLUDED.answer, couch_id = EXCLUDED.couch_id, at_ms = EXCLUDED.at_ms, copy_ms = EXCLUDED.copy_ms, aired_ms = EXCLUDED.aired_ms, late_ms = EXCLUDED.late_ms, show_ms = EXCLUDED.show_ms, said_at = now()`,
    [user.id, seasonId, n, p.key, to, body.answer, Math.min(ms(body.asked) ?? at, at), at, kept.copy, kept.aired, kept.late, kept.show]
  );
  const { polls, people: faces } = await pollsRead(user, seasonId, n, to, { at, seen: false, shut: shutOf(body.shut), where: await readerOf(user.id, body, at, airing, ago) });
  return { polls, people: faces };
}
