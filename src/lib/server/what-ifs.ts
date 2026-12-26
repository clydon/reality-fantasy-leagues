import { spawn } from "node:child_process";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { happensAt, WALL_KINDS } from "@/lib/game/wall-kinds";
import { factAt, wouldAt, type Said, type Would } from "@/lib/game/what-if-words";
import type { SessionUser } from "./auth-helpers";
import { ENGINE } from "./cards";
import { couchMembers, requireCouch } from "./couches";
import { pool } from "./db";
import { stageContext } from "./engine-lab";
import { EVERYTHING, seenThrough } from "./guard";
import { HttpError } from "./http-error";
import { madeAhead } from "./cards-warm-start";
import { personLast } from "./looks";
import { lastInLine, whatIfSeason, type WhatIfSeason } from "./play-wall";

// What if you'd played it (docs/PLAN-play.md, "Kept for everyone"): a season you watch, played back by the engine as each kind of game, for
// the wall anybody sees (Games, the front of Start a game). A run belongs to nobody: it's made for a season, a kind and a number of seats, so every
// couch of that size reads the same one, with its own people's names and faces put on as it's read and cut at the reader's own mark. Kept
// in a table (0498), one run each, the furthest anyone's got.
//
// Made by a process of its own at the lowest priority, one kind at a time with a rest between (never inside a request: a two-second game
// would stop the site for six on the server), and only for a season somebody has opened: reading the wall asks for what's missing or
// behind. Until a kind's is in, its picture on the wall keeps its own line. A release with another engine makes them
// again (`engine`), since the card that draws a run is that release's. How each would be going (what-if-words.ts factAt: a sentence on the Games
// page) needs no card, so the last release's says it till this one's own is in, wherever its weeks still hold what that goes by.
//
// Made ahead too, where WHAT_IFS_AHEAD=on (warmWalls; off till it's been tried on the live server), so the first to open Games after a release, or on a show just started, doesn't wait a minute for it: as the
// server starts and on the bot clock's calls, for what somebody here has watched in the last two weeks. One of these waits until nobody's
// on the site, and is put back if somebody comes while it's being made.

/** The most seats a run is made for; a bigger couch sees its first six. */
const SEATS = 6;
/** A rest between two, so a season's dozen never hold the machine. */
const REST_MS = Number(process.env.WHAT_IF_REST_MS) || 8_000;
/** Longer than this and the process is stopped. On the server's one slow core, with the app busy beside it, the slowest kind took 40 seconds (a Betting
 *  pool for six on a cast of 22: docs/HOSTING.md); one that has used up its burst has 2.5 times less, so there's room for that. */
const LONGEST_MS = Number(process.env.WHAT_IF_LONGEST_MS) || 180_000;
/** The most a kind's engine may keep in memory. Measured on a season of 22 people (2026-12-23): at 96 it ran out; at 160 with the space for new
 *  objects held small the process peaks at 135 MB, less than it did at 96 without. One that wants more is stopped, never the machine. */
const HEAP = ["--max-old-space-size=160", "--max-semi-space-size=4"];
/** Asked-for work past this many is left for the next look. */
const MOST = 60;
/** Made ahead: only once nobody has been here this long, asked again this often till then. */
const NOBODY_MS = Number(process.env.WHAT_IF_NOBODY_MS) || 5 * 60_000;
const LOOK_AGAIN_MS = Math.min(30_000, NOBODY_MS);

export interface WhatIfs {
  /** How far the reader has seen: every run is cut here. */
  through: number;
  seats: number;
  /** The kinds with something to show, and whether more are on their way. `would`: how it would be going where the reader is, and for whom; absent where
   *  nobody's ahead of anybody. `old`: played by an earlier release, so it has that to say and no season to draw (readWhatIf). */
  kinds: { id: string; picture: string | null; would?: Would; old?: true }[];
  making: boolean;
}

interface Job {
  seasonId: string;
  base: string;
  seats: number;
  /** Whose view of the season it's made from: the furthest along of those who've asked. */
  user: SessionUser;
  couchId: string;
}
/** `queue`: asked for by somebody looking; `ahead`: made before anybody does, only while nobody's here (`waiting`: till they've gone). */
interface Work {
  queue: Job[];
  ahead: Job[];
  busy: boolean;
  waiting: boolean;
  /** Below: gaveUp, saidOf. */
  stopped: Map<string, number>;
  said: Map<string, Said>;
}
const g = globalThis as { __whatIfs?: Work };
const work: Work = (g.__whatIfs ??= { queue: [], ahead: [], busy: false, waiting: false, stopped: new Map<string, number>(), said: new Map<string, Said>() });
const same = (a: Job) => (b: Job) => a.seasonId === b.seasonId && a.base === b.base && a.seats === b.seats;
const keyOf = (j: Pick<Job, "seasonId" | "base" | "seats">) => `${j.seasonId}|${j.base}|${j.seats}`;
/** One that stopped partway (too much memory, too long), and how far it was being played: not tried again by this server till there's a new episode. In memory alone, so the next release
 *  tries it, whatever it changed, and what was kept of it before still stands. */
const gaveUp = (j: Pick<Job, "seasonId" | "base" | "seats">, mark: number) => (work.stopped.get(keyOf(j)) ?? 0) >= mark;
/** As they were kept before that: a row that says only that it stopped. */
const STOPPED = /^It stopped/;

/** Seasons, sizes and kinds held at once; past it, the ones looked at longest ago go. */
const SAID = 600;

/** Seat names no show or person has, swapped for the couch's own wherever a run says one. */
const PLACE = ["Seatone", "Seattwo", "Seatthree", "Seatfour", "Seatfive", "Seatsix"];

async function markOf(user: SessionUser, seasonId: string): Promise<number> {
  const [{ rows: [r] }, seen] = await Promise.all([pool.query("SELECT COALESCE(max(number), 0)::int AS n FROM season_episodes WHERE season_id = $1 AND air_at <= now()", [seasonId]), seenThrough(user.id, seasonId)]);
  return seen === EVERYTHING ? r.n : Math.min(seen, r.n);
}

/** The reader's couch, them first, then by who joined it first. */
async function seatsOf(user: SessionUser, couchId: string): Promise<{ id: string; name: string }[]> {
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Not your couch");
  const all = ((await couchMembers([couchId])).get(couchId) ?? []).map((m) => ({ id: m.userId, name: m.name }));
  const me = all.find((m) => m.id === user.id);
  return [...(me ? [me] : []), ...all.filter((m) => m !== me)].slice(0, SEATS);
}

/** What's kept for this season at this size, and what's asked for because it's missing or behind. */
export async function readWhatIfs(user: SessionUser, seasonId: string, couchId: string): Promise<WhatIfs> {
  const [mark, seats] = await Promise.all([markOf(user, seasonId), seatsOf(user, couchId)]);
  const n = seats.length;
  if (!mark || !n) return { through: mark, seats: n, kinds: [], making: false };
  const { rows } = await pool.query<KeptRow>("SELECT base, through, picture, happens, why, engine, made_at FROM what_ifs WHERE season_id = $1 AND seats = $2", [seasonId, n]);
  const have = new Map(rows.filter((r) => !STOPPED.test(r.why ?? "")).map((r) => [r.base, r]));
  const wanted = WALL_KINDS.filter((id) => ((r) => !r || r.engine !== ENGINE || r.through < mark)(have.get(id)) && !gaveUp({ seasonId, base: id, seats: n }, mark));
  for (const base of wanted) ask({ seasonId, base, seats: n, user, couchId });
  // Two episodes at least, and something has happened by the reader's own mark: nobody's shown a game standing still.
  const shown = mark < 2 ? [] : WALL_KINDS.flatMap((id) => ((r) => (r && !r.why && (r.happens ?? Infinity) <= mark ? [r] : []))(have.get(id)));
  const said = await saidOf(seasonId, n, shown);
  const kinds = shown.flatMap((r) => {
    const would = wouldAt(said.get(r.base), mark, seats);
    const old = r.engine !== ENGINE;
    return old && !would ? [] : [{ id: r.base, picture: r.picture ?? null, ...(would ? { would } : {}), ...(old ? { old: true as const } : {}) }];
  });
  // On their way only where they're made as they're asked for: the page says "in a minute", and asks again every few seconds.
  return { through: mark, seats: n, kinds, making: wanted.length > 0 && whatIfsMode() === "on" };
}

interface KeptRow {
  base: string;
  through: number;
  picture: string | null;
  happens: number | null;
  why: string | null;
  engine: string;
  made_at: Date;
}

/** What each of these says, episode by episode: from memory, or out of the seasons kept, all in one read. */
async function saidOf(seasonId: string, seats: number, rows: KeptRow[]): Promise<Map<string, Said>> {
  const at = (r: { base: string }) => keyOf({ seasonId, base: r.base, seats });
  const had = (r: KeptRow) => ((x) => (x && x.made === r.made_at.getTime() ? x : null))(work.said.get(at(r)));
  const missing = rows.filter((r) => !had(r));
  if (missing.length) {
    const read = await pool.query<{ base: string; run: Buffer; made_at: Date }>("SELECT base, run, made_at FROM what_ifs WHERE season_id = $1 AND seats = $2 AND base = ANY($3::text[]) AND run IS NOT NULL", [seasonId, seats, missing.map((r) => r.base)]);
    for (const r of read.rows) {
      let said: Said = { made: r.made_at.getTime(), from: 0, facts: [] };
      try {
        const run = JSON.parse(gunzipSync(r.run).toString("utf8")) as Run;
        if (Number.isInteger(run.from) && Array.isArray(run.weeks)) said = { ...said, from: run.from, facts: run.weeks.map((w, i) => (i ? factAt(r.base, w) : null)) };
      } catch (e) {
        console.error(`[what-ifs] ${r.base} on ${seasonId}, reading what it says:`, (e as Error).message);
      }
      work.said.delete(at(r));
      work.said.set(at(r), said);
    }
    while (work.said.size > SAID) work.said.delete(work.said.keys().next().value!);
  }
  return new Map(rows.flatMap((r) => ((x) => (x ? [[r.base, x] as const] : []))(work.said.get(at(r)))));
}

type Run = { from: number; through: number; ended?: number | null; weeks: unknown[]; acts?: unknown[]; seasonId?: string };

/** One kind's run, as far as the reader has seen, with their couch in it. */
export async function readWhatIf(user: SessionUser, seasonId: string, couchId: string, base: string): Promise<unknown> {
  const [mark, seats] = await Promise.all([markOf(user, seasonId), seatsOf(user, couchId)]);
  const { rows } = await pool.query("SELECT run FROM what_ifs WHERE season_id = $1 AND base = $2 AND seats = $3 AND engine = $4 AND run IS NOT NULL", [seasonId, base, seats.length, ENGINE]);
  if (!rows.length || mark < 2) throw new HttpError(404, "Not played yet");
  const run = JSON.parse(gunzipSync(rows[0].run as Buffer).toString("utf8")) as Run;
  // weeks[0] is before its first episode, weeks[k] after episode from + k - 1: nothing past the reader's own mark leaves here.
  const upTo = mark - run.from + 1;
  if (upTo < 1) throw new HttpError(404, "Not played yet");
  const cut: Run = { ...run, weeks: run.weeks.slice(0, upTo + 1), ...(run.acts ? { acts: run.acts.slice(0, upTo + 1) } : {}), through: Math.min(run.through, mark), ended: run.ended != null && run.ended <= mark ? run.ended : null };
  let text = JSON.stringify(cut);
  // JSON inside JSON: a name goes in as its own string's inside, never as raw text.
  const inside = (x: string) => JSON.stringify(x).slice(1, -1);
  seats.forEach((s, i) => {
    text = text.replaceAll(`"seat-${i + 1}-user"`, JSON.stringify(s.id)).replaceAll(PLACE[i], inside(s.name));
  });
  return JSON.parse(text);
}

// ---------- making them ----------

/** WHAT_IFS: `on` (or nothing said), made as they're asked for, whoever's about; `quiet`, asked for now and made once nobody's here, since on the
 *  live server's one slow core a replay makes somebody's Home about a second and a half slower; `off`, none. */
export const whatIfsMode = (env: NodeJS.ProcessEnv = process.env): "on" | "quiet" | "off" => {
  const v = (env.WHAT_IFS ?? "").trim().toLowerCase();
  return v === "off" || v === "quiet" ? v : "on";
};

function ask(job: Job) {
  const mode = whatIfsMode();
  const list = mode === "quiet" ? work.ahead : work.queue;
  if (mode === "off" || list.length >= MOST || list.some(same(job))) return;
  list.push(job);
  void next();
}

/** Somebody's here: a person has asked for anything in the last few minutes (their pages ask by themselves while they're open). */
const somebodyHere = () => Date.now() - personLast() < NOBODY_MS;

/**
 * The walls of what's being watched here, made before anybody opens them: every show somebody here in the last two weeks is on, as their own couch would see
 * it. On: they've moved on it in that time, or it has had an episode in it, since what's on now is what the Games page opens on however long ago they last
 * said where they were. One each of a season and a size of couch, from whoever of them is furthest along (everybody else's is cut from that one at their own
 * mark), what's on now first, then whatever was moved on last. Only what this release hasn't made, or what's behind where they are now; one that
 * can't get that far yet (its episode's results aren't in) is tried twice a day. Returns how many it put down to make.
 */
export async function warmWalls(): Promise<number> {
  if (whatIfsMode() === "off" || !madeAhead()) return 0;
  const { rows } = await pool.query(
    `SELECT f.season_id, to_jsonb(u) AS person, c.couch_id
       FROM show_follows f JOIN "user" u ON u.id = f.user_id JOIN show_seasons s ON s.id = f.season_id JOIN shows sh ON sh.id = s.show_id
       JOIN user_last_seen l ON l.user_id = f.user_id AND l.last_seen_at > now() - interval '14 days'
       LEFT JOIN user_settings us ON us.user_id = f.user_id
       JOIN LATERAL (SELECT m.couch_id FROM couch_members m WHERE m.user_id = f.user_id AND m.role <> 'viewer' ORDER BY (m.couch_id = us.hub_couch) DESC NULLS LAST, m.joined_at LIMIT 1) c ON true
       CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = f.season_id AND e.air_at BETWEEN now() - interval '14 days' AND now()) AS now) o
      WHERE sh.kind <> 'sport' AND f.seen_through >= 2 AND (o.now OR COALESCE(f.seen_at, f.updated_at) > now() - interval '14 days')
      ORDER BY o.now DESC, COALESCE(f.seen_at, f.updated_at) DESC`
  );
  const sizes = await couchMembers([...new Set(rows.map((r) => r.couch_id as string))]);
  const walls = new Map<string, { user: SessionUser; seasonId: string; couchId: string; seats: number; mark: number }>();
  for (const r of rows) {
    const user = r.person as SessionUser;
    const seats = Math.min(SEATS, sizes.get(r.couch_id)?.length ?? 0);
    const mark = seats ? await markOf(user, r.season_id) : 0;
    const key = `${r.season_id}|${seats}`;
    // (One already down keeps its turn: only who it's played for changes.)
    if (mark >= 2 && mark > (walls.get(key)?.mark ?? 0)) walls.set(key, { user, seasonId: r.season_id, couchId: r.couch_id, seats, mark });
  }
  let put = 0;
  for (const { user, seasonId, couchId, seats, mark } of walls.values()) {
    const { rows: kept } = await pool.query<{ base: string }>("SELECT base FROM what_ifs WHERE season_id = $1 AND seats = $2 AND engine = $3 AND COALESCE(why, '') NOT LIKE 'It stopped%' AND (through >= $4 OR made_at > now() - interval '12 hours')", [
      seasonId,
      seats,
      ENGINE,
      mark,
    ]);
    for (const base of WALL_KINDS) {
      const job: Job = { seasonId, base, seats, user, couchId };
      if (kept.some((k) => k.base === base) || gaveUp(job, mark) || work.ahead.length >= MOST || work.ahead.some(same(job))) continue;
      work.ahead.push(job);
      put++;
    }
  }
  if (put) console.log(`[what-ifs] ${put} to make ahead, while nobody's here`);
  void next();
  return put;
}

async function next() {
  if (work.busy) return;
  const ahead = !work.queue.length;
  if (ahead && work.ahead.length && somebodyHere()) {
    if (!work.waiting)
      setTimeout(() => {
        work.waiting = false;
        void next();
      }, LOOK_AGAIN_MS).unref();
    work.waiting = true;
    return;
  }
  const list = ahead ? work.ahead : work.queue;
  const job = list[0];
  if (!job) return;
  work.busy = true;
  const made = await make(job, ahead).catch((e) => {
    console.error(`[what-ifs] ${job.base} on ${job.seasonId}:`, e);
    return true;
  });
  if (made) list.shift();
  setTimeout(() => {
    work.busy = false;
    void next();
  }, REST_MS).unref();
}

/** The season as everyone sees it: its own rules, never one couch's copy of them (their own moments are theirs), nor what
 *  the show sprang partway through (whoever they're shown to may not have got there). */
async function seasonFor(job: Job): Promise<WhatIfSeason> {
  const season = await whatIfSeason(job.user, job.seasonId, job.couchId);
  const rules = JSON.parse(JSON.stringify(await stageContext(job.seasonId, null, 1))) as Record<string, unknown>;
  season.page.ctx = { ...season.page.ctx, ...rules, couch: job.seats };
  return season;
}

class PutBack extends Error {}

/** Made and kept, or already so. False: made ahead, and somebody came, so it's put back. */
async function make(job: Job, ahead: boolean): Promise<boolean> {
  const mark = await markOf(job.user, job.seasonId);
  const { rows: [kept] } = await pool.query("SELECT through FROM what_ifs WHERE season_id = $1 AND base = $2 AND seats = $3 AND engine = $4 AND COALESCE(why, '') NOT LIKE 'It stopped%'", [job.seasonId, job.base, job.seats, ENGINE]);
  if (kept && kept.through >= mark) return true;
  const season = await seasonFor(job);
  if (!season.mark) {
    // It said there was something to make (readWhatIfs), so this is a fault, and one the wall can't tell from a slow one: "on their way", for good.
    console.error(`[what-ifs] ${job.base} on ${job.seasonId}: nothing to play it on, though they're at ${mark}`);
    return true;
  }
  const people = PLACE.slice(0, job.seats).map((name, i) => ({ id: `seat-${i + 1}`, name }));
  // Stopped partway (too much memory, too long): remembered as that (gaveUp), and what was kept of it before stays.
  const stopped = (why: string): true => {
    console.error(`[what-ifs] ${job.base} on ${job.seasonId}: ${why.slice(0, 200)}`);
    work.stopped.set(keyOf(job), Math.max(mark, season.mark));
    return true;
  };
  const toPlay = { season, seasonId: job.seasonId, label: season.label, seed: 51, people, users: Object.fromEntries(people.map((p) => [p.id, `${p.id}-user`])), kinds: [job.base], now: Date.now() };
  let out: Played | null;
  try {
    out = await played(toPlay, ahead ? somebodyHere : null);
  } catch (e) {
    if (e instanceof PutBack) return false;
    return stopped((e as Error).message);
  }
  if (!out) return stopped("it said nothing");
  if (out.run) console.log(`[what-ifs] ${job.base} on ${job.seasonId}: ${out.row.ms} ms, ${out.mb} MB`);
  const run = out.run ? gzipSync(JSON.stringify(out.run)) : null;
  await pool.query(
    `INSERT INTO what_ifs (season_id, base, seats, through, picture, why, engine, run, happens, made_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
     ON CONFLICT (season_id, base, seats) DO UPDATE SET through = $4, picture = $5, why = $6, engine = $7, run = $8, happens = $9, made_at = now()`,
    [job.seasonId, job.base, job.seats, season.mark, out.row.picture ?? null, run ? null : (out.row.why ?? "It can’t be played here").slice(0, 300), ENGINE, run, out.run ? happensAt(out.run as Run, out.row.picture) : null]
  );
  return true;
}

interface Played {
  row: { id: string; ok: boolean; why: string | null; picture: string | null; ms: number | null };
  run: unknown | null;
  mb?: number;
}
/** One kind, in a process of its own: none of the site's settings, and little memory (the server has 1 GB). `stop`: asked every second whether
 *  to give it up (PutBack). */
function played(job: object, stop: (() => boolean) | null): Promise<Played | null> {
  const env = Object.fromEntries(["PATH", "Path", "SystemRoot", "TEMP", "TMP", "TMPDIR", "HOME", "NODE_ENV"].flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
  const script = path.join(/* turbopackIgnore: true */ process.cwd(), "tools", "gameplay-bench", "preview", "what-if-run.cjs");
  return new Promise((done, no) => {
    const child = lastInLine(spawn(process.execPath, [...HEAP, script, "--stdout"], { env: env as NodeJS.ProcessEnv, stdio: ["pipe", "pipe", "pipe"] }));
    let said = "", wrong = "";
    const late = setTimeout(() => child.kill(), LONGEST_MS);
    let put = false;
    const watch = setInterval(() => stop?.() && ((put = true), child.kill()), 1000);
    const over = () => (clearTimeout(late), clearInterval(watch));
    child.stdout.setEncoding("utf8").on("data", (x: string) => (said += x));
    child.stderr.setEncoding("utf8").on("data", (x: string) => (wrong = (wrong + x).slice(-1000)));
    child.stdin.on("error", () => {});
    child.on("error", (e) => (over(), no(e)));
    child.on("close", (code) => {
      over();
      if (put) return no(new PutBack());
      if (code) return no(new Error(`stopped (${code}): ${wrong}`));
      try {
        done(said ? (JSON.parse(said) as Played) : null);
      } catch (e) {
        no(e);
      }
    });
    child.stdin.end(JSON.stringify(job));
  });
}

/** The kinds the wall shows, by their own names (a check that each is in the gallery: tests/wall-kinds.test.js). */
export const wallBases = () => WALL_KINDS.map((id) => Gallery.BASES.find((b) => b.id === id)!).filter(Boolean);
