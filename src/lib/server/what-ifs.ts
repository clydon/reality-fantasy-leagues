import { spawn } from "node:child_process";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { happensAt, WALL_KINDS } from "@/lib/game/wall-kinds";
import type { SessionUser } from "./auth-helpers";
import { ENGINE } from "./cards";
import { couchMembers, requireCouch } from "./couches";
import { pool } from "./db";
import { stageContext } from "./engine-lab";
import { EVERYTHING, seenThrough } from "./guard";
import { HttpError } from "./http-error";
import { whatIfSeason, type WhatIfSeason } from "./play-wall";

// What if you'd played it (docs/PLAN-play.md, "Kept for everyone"): a season you watch, played back by the engine as each kind of game, for
// the wall anybody sees (Games, the front of Start a game). A run belongs to nobody: it's made for a season, a kind and a number of seats, so every
// couch of that size reads the same one, with its own people's names and faces put on as it's read and cut at the reader's own mark. Kept
// in a table (0498), one run each, the furthest anyone's got.
//
// Made by a process of its own at the lowest priority, one kind at a time with a rest between (never inside a request: a two-second game
// would stop the site for six on the server), and only for a season somebody has opened: reading the wall asks for what's missing or
// behind. Until a kind's is in, the wall shows its first move alone, which needs nothing made. A release with another engine makes them
// again (`engine`), since the card that draws a run is that release's.

/** The most seats a run is made for; a bigger couch sees its first six. */
const SEATS = 6;
/** A rest between two, so a season's dozen never hold the machine. */
const REST_MS = Number(process.env.WHAT_IF_REST_MS) || 8_000;
/** Longer than this and the process is stopped. On the server's one slow core, with the app busy beside it, the slowest kind took 40 seconds (a Betting
 *  pool for six on a cast of 22: docs/HOSTING.md); one that has used up its burst has 2.5 times less, so there's room for that. */
const LONGEST_MS = 180_000;
/** The most a kind's engine may keep in memory. Measured on a season of 22 people (2026-12-23): at 96 it ran out; at 160 with the space for new
 *  objects held small the process peaks at 135 MB, less than it did at 96 without. One that wants more is stopped, never the machine. */
const HEAP = ["--max-old-space-size=160", "--max-semi-space-size=4"];
/** Asked-for work past this many is left for the next look. */
const MOST = 60;

export interface WhatIfs {
  /** How far the reader has seen: every run is cut here. */
  through: number;
  seats: number;
  /** The kinds with something to show, and whether more are on their way. */
  kinds: { id: string; picture: string | null }[];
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
const g = globalThis as { __whatIfs?: { queue: Job[]; busy: boolean } };
const work = (g.__whatIfs ??= { queue: [], busy: false });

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
  const { rows } = await pool.query("SELECT base, through, picture, happens, why, engine FROM what_ifs WHERE season_id = $1 AND seats = $2", [seasonId, n]);
  const now = rows.filter((r) => r.engine === ENGINE);
  const have = new Map(now.map((r) => [r.base as string, r]));
  const wanted = WALL_KINDS.filter((id) => (have.get(id)?.through ?? 0) < mark);
  for (const base of wanted) ask({ seasonId, base, seats: n, user, couchId });
  // Two episodes at least, and something has happened by the reader's own mark: nobody's shown a game standing still.
  const kinds = mark < 2 ? [] : WALL_KINDS.flatMap((id) => (have.has(id) && !have.get(id)!.why && (have.get(id)!.happens ?? Infinity) <= mark ? [{ id, picture: (have.get(id)!.picture as string | null) ?? null }] : []));
  return { through: mark, seats: n, kinds, making: wanted.length > 0 };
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

function ask(job: Job) {
  if (process.env.WHAT_IFS === "off" || work.queue.length >= MOST) return;
  if (work.queue.some((j) => j.seasonId === job.seasonId && j.base === job.base && j.seats === job.seats)) return;
  work.queue.push(job);
  void next();
}

async function next() {
  if (work.busy) return;
  const job = work.queue[0];
  if (!job) return;
  work.busy = true;
  try {
    await make(job);
  } catch (e) {
    console.error(`[what-ifs] ${job.base} on ${job.seasonId}:`, e);
  }
  work.queue.shift();
  setTimeout(() => {
    work.busy = false;
    void next();
  }, REST_MS).unref();
}

/** The season as everyone sees it: its own rules, never one couch's copy of them (their own moments are theirs). */
async function seasonFor(job: Job): Promise<WhatIfSeason> {
  const season = await whatIfSeason(job.user, job.seasonId, job.couchId);
  const rules = JSON.parse(JSON.stringify(await stageContext(job.seasonId, null))) as Record<string, unknown>;
  season.page.ctx = { ...season.page.ctx, ...rules, couch: job.seats };
  return season;
}

async function make(job: Job) {
  const mark = await markOf(job.user, job.seasonId);
  const { rows: [kept] } = await pool.query("SELECT through FROM what_ifs WHERE season_id = $1 AND base = $2 AND seats = $3 AND engine = $4", [job.seasonId, job.base, job.seats, ENGINE]);
  if (kept && kept.through >= mark) return;
  const season = await seasonFor(job);
  if (!season.mark) return;
  const people = PLACE.slice(0, job.seats).map((name, i) => ({ id: `seat-${i + 1}`, name }));
  // Stopped partway (too much memory, too long): kept as that, so a look doesn't start it again until there's a new episode or a new engine.
  const stopped = (e: Error): Played => {
    console.error(`[what-ifs] ${job.base} on ${job.seasonId}: ${e.message.slice(0, 200)}`);
    return { row: { id: job.base, ok: false, why: "It stopped partway", picture: null, ms: null }, run: null };
  };
  const out = await played({ season, seasonId: job.seasonId, label: season.label, seed: 51, people, users: Object.fromEntries(people.map((p) => [p.id, `${p.id}-user`])), kinds: [job.base], now: Date.now() }).catch(stopped);
  if (out?.run) console.log(`[what-ifs] ${job.base} on ${job.seasonId}: ${out.row.ms} ms, ${out.mb} MB`);
  const run = out?.run ? gzipSync(JSON.stringify(out.run)) : null;
  await pool.query(
    `INSERT INTO what_ifs (season_id, base, seats, through, picture, why, engine, run, happens, made_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
     ON CONFLICT (season_id, base, seats) DO UPDATE SET through = $4, picture = $5, why = $6, engine = $7, run = $8, happens = $9, made_at = now()`,
    [job.seasonId, job.base, job.seats, season.mark, out?.row.picture ?? null, run ? null : (out?.row.why ?? "It stopped").slice(0, 300), ENGINE, run, out?.run ? happensAt(out.run as Run, out.row.picture) : null]
  );
}

interface Played {
  row: { id: string; ok: boolean; why: string | null; picture: string | null; ms: number | null };
  run: unknown | null;
  mb?: number;
}
/** One kind, in a process of its own: none of the site's settings, and little memory (the server has 1 GB). */
function played(job: object): Promise<Played | null> {
  const env = Object.fromEntries(["PATH", "Path", "SystemRoot", "TEMP", "TMP", "TMPDIR", "HOME", "NODE_ENV"].flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
  const script = path.join(/* turbopackIgnore: true */ process.cwd(), "tools", "gameplay-bench", "preview", "what-if-run.cjs");
  return new Promise((done, no) => {
    const child = spawn(process.execPath, [...HEAP, script, "--stdout"], { env: env as NodeJS.ProcessEnv, stdio: ["pipe", "pipe", "pipe"] });
    let said = "", wrong = "";
    const late = setTimeout(() => child.kill(), LONGEST_MS);
    child.stdout.setEncoding("utf8").on("data", (x: string) => (said += x));
    child.stderr.setEncoding("utf8").on("data", (x: string) => (wrong = (wrong + x).slice(-1000)));
    child.stdin.on("error", () => {});
    child.on("error", (e) => (clearTimeout(late), no(e)));
    child.on("close", (code) => {
      clearTimeout(late);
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
