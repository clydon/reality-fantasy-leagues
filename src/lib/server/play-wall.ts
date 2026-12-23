import { spawn, type ChildProcess } from "node:child_process";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { NO_PICTURE, whyNot } from "@/lib/game/play-notes";
import * as Formats from "@/lib/game/formats/index.js";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { seenThrough } from "./guard";
import { HttpError } from "./http-error";
import { previewSeason, type PreviewSeason } from "./preview-definition";

// The wall (docs/PLAN-play.md slice 2): every kind of game, played by the engine over a season the admin watches, for the page under the
// desk. The playing is a process of its own at the lowest priority (tools/gameplay-bench/preview/what-if-run.cjs), never this request:
// the request reads the season as the person may see it, hands it over and answers. The process writes a file a kind, and the page
// reads what's there, saying when it was made.
//
// Kept in the release's own folder, one season a person (their couch is in it, and their mark), so a new release starts with nothing: what
// the wall shows was played by the code that's live. Slice 4's table, for everyone, takes the same runs.

/** A season as the replays take it: a preview's, with the season's own rulebook, and who voted for whom where research says. */
export type WhatIfSeason = PreviewSeason & { rulebook?: { data: Parameters<typeof Formats.formatForRulebook>[0]; reader: string | null }; votes?: Record<number, { name: string; votedFor: string | null; votesReceived: number | null }[]> };

/** The season for `user`, through their own mark and never past it. */
export async function whatIfSeason(user: SessionUser, seasonId: string, couchId: string | null): Promise<WhatIfSeason> {
  const season: WhatIfSeason = await previewSeason(user, seasonId, couchId, new Date(), { allSeen: true });
  // The season's own rulebook, as the server puts it on a game (the preview's reader doesn't send it: the preview service may be older).
  // Survivor's too: a season's research has added moments the built-in format never had, and every kind on it was refused for them.
  const { rows: [s] } = await pool.query(
    "SELECT s.show_id, s.season_number, r.compiled AS data, r.reader FROM show_seasons s LEFT JOIN rulebooks r ON r.id = s.rulebook_id WHERE s.id = $1",
    [seasonId]
  );
  if (s?.data) season.rulebook = { data: s.data, reader: s.reader };
  // Who voted for whom, for a bounty (vote-records.ts reads the same answers for a real game).
  const format = season.rulebook ? Formats.formatForRulebook(season.rulebook.data, season.rulebook.reader) : Formats.formatFor(season.format);
  const vote = Formats.votesOf(format)[0];
  if (vote) {
    const { rows } = await pool.query(
      "SELECT episode_number AS n, payload->'castaways' AS people FROM episode_research WHERE show_id = $1 AND season_number = $2 AND source = 'combined' AND episode_number <= $3",
      [s.show_id, s.season_number, season.mark]
    );
    season.votes = Object.fromEntries(
      rows.filter((r) => Array.isArray(r.people)).map((r) => [r.n, (r.people as Record<string, unknown>[]).map((c) => ({ name: String(c.name), votedFor: ([c[vote.key]].flat()[0] as string) ?? null, votesReceived: vote.count ? ((c[vote.count] as number) ?? null) : null }))])
    );
  }
  return season;
}

/** A replay's process, the last in line for the processor: the site always goes first. Set here, as it starts: it lowers itself too, but on Linux that's
 *  its one thread, and the six Node had begun by then (clearing memory, compiling) went on as the site's equals. */
export function lastInLine<C extends ChildProcess>(child: C): C {
  try {
    if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW);
  } catch {
    // Not allowed here, or gone already: it still has a process of its own.
  }
  return child;
}

const ROOT = () => path.join(/* turbopackIgnore: true */ process.cwd(), ".what-ifs");
const safe = (id: string) => {
  if (!/^[A-Za-z0-9-]+$/.test(id)) throw new HttpError(404, "Not found");
  return id;
};
const dirOf = (user: SessionUser, seasonId: string) => path.join(ROOT(), safe(seasonId), safe(user.id));
const readJson = <T>(file: string) => readFile(/* turbopackIgnore: true */ file, "utf8").then((x) => JSON.parse(x) as T, () => null);

interface Index {
  seasonId: string;
  label: string;
  through: number;
  startedAt: string;
  beat: string;
  doneAt: string | null;
  of: number;
  games: { id: string; ok: boolean; why: string | null; picture: string | null; ms: number | null }[];
}
/** The slowest kind takes some seconds on the server at the lowest priority: silent for longer than this, the process is gone. */
const GONE_MS = 120_000;

export interface PlayWall {
  /** none: nothing played (or only further than you've seen); playing: arriving now; stopped: it ended partway; ready. */
  state: "none" | "playing" | "stopped" | "ready";
  label: string | null;
  /** The last episode played, and the last you've seen: behind, there's a newer episode to add. */
  through: number | null;
  behind: boolean;
  at: string | null;
  of: number;
  games: {
    id: string;
    name: string;
    line: string | null;
    /** null: not played yet. */
    ok: boolean | null;
    /** Why it can't play, or why it has no picture of its own, in plain words. */
    why: string | null;
    picture: string | null;
  }[];
}

/** What's kept for `user` on this season, never past what they've seen since. */
async function kept(user: SessionUser, seasonId: string): Promise<{ index: Index; seen: number } | null> {
  const [index, seen] = [await readJson<Index>(path.join(dirOf(user, seasonId), "index.json")), await seenThrough(user.id, seasonId)];
  return index && index.through <= seen ? { index, seen } : null;
}

export async function readWall(user: SessionUser, seasonId: string): Promise<PlayWall> {
  const k = await kept(user, seasonId);
  const by = new Map(k?.index.games.map((g) => [g.id, g]));
  const { rows: [aired] } = await pool.query("SELECT COALESCE(max(number), 0)::int AS n FROM season_episodes WHERE season_id = $1 AND air_at <= now()", [seasonId]);
  return {
    state: !k ? "none" : k.index.doneAt ? "ready" : Date.now() - Date.parse(k.index.beat) > GONE_MS ? "stopped" : "playing",
    label: k?.index.label ?? null,
    through: k?.index.through ?? null,
    behind: !!k && Math.min(k.seen, aired.n) > k.index.through,
    at: k ? (k.index.doneAt ?? k.index.beat) : null,
    of: k?.index.of ?? Gallery.BASES.length,
    games: Gallery.BASES.map((b) => {
      const g = by.get(b.id);
      return { id: b.id, name: b.name, line: b.line ?? null, ok: g?.ok ?? null, why: !g ? null : g.ok ? (g.picture ? null : (NO_PICTURE[b.id] ?? null)) : whyNot(b.id, g.why), picture: g?.picture ?? null };
    }),
  };
}

/** One kind's run, whole. */
export async function readRun(user: SessionUser, seasonId: string, kind: string): Promise<unknown> {
  const k = await kept(user, seasonId);
  const run = k?.index.games.some((g) => g.id === kind && g.ok) ? await readJson(path.join(dirOf(user, seasonId), `${safe(kind)}.json`)) : null;
  if (!run) throw new HttpError(404, "That one hasn't been played yet");
  return run;
}

/** The most of a couch that plays: the plan keeps runs for couches of one to six. */
const SEATS = 6;
const underWay = globalThis as { __playWall?: boolean };

/** Plays every kind on the season, from now, in its own process. Answers once it has started. */
export async function playWall(user: SessionUser, seasonId: string): Promise<void> {
  if (underWay.__playWall) throw new HttpError(409, "It's playing a season already. Give it a minute");
  underWay.__playWall = true;
  const free = () => void (underWay.__playWall = false);
  try {
    // The couch most of whom follow the season; whoever asked sits first, then by who joined it first.
    const { rows } = await pool.query(
      `SELECT m.couch_id, m.user_id AS id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
         FROM couch_members m JOIN "user" u ON u.id = m.user_id
        WHERE m.role <> 'viewer' AND m.couch_id = (
          SELECT x.couch_id FROM couch_members x WHERE x.user_id = $1 AND x.role <> 'viewer'
           ORDER BY (SELECT count(*) FROM couch_members y JOIN show_follows f ON f.user_id = y.user_id AND f.season_id = $2 WHERE y.couch_id = x.couch_id) DESC, x.joined_at LIMIT 1)
        ORDER BY (m.user_id = $1) DESC, m.joined_at, m.user_id LIMIT ${SEATS}`,
      [user.id, seasonId]
    );
    if (!rows.length) throw new HttpError(422, "You need a couch to play these with");
    const season = await whatIfSeason(user, seasonId, rows[0].couch_id);
    if (!season.mark) throw new HttpError(422, "You haven't seen an episode of this one yet");
    // The deal goes by the seat, never by who's in it, so a run could be kept for every couch of the same size (slice 4).
    const seat = (i: number) => `seat-${i + 1}`;
    const job = {
      dir: dirOf(user, seasonId),
      season,
      seasonId,
      label: season.label,
      seed: 51,
      // The site's clock, which a check's own moves.
      now: Date.now(),
      people: rows.map((r, i) => ({ id: seat(i), name: r.name as string })),
      users: Object.fromEntries(rows.map((r, i) => [seat(i), r.id as string])),
    };
    // Its own environment: none of the site's settings, and little memory (the server has 1 GB).
    const env = Object.fromEntries(["PATH", "Path", "SystemRoot", "TEMP", "TMP", "TMPDIR", "HOME", "NODE_ENV"].flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
    const script = path.join(/* turbopackIgnore: true */ process.cwd(), "tools", "gameplay-bench", "preview", "what-if-run.cjs");
    const child = lastInLine(spawn(process.execPath, ["--max-old-space-size=200", script], { env: env as NodeJS.ProcessEnv, stdio: ["pipe", "ignore", "pipe"] }));
    let said = "";
    child.stderr.setEncoding("utf8").on("data", (x: string) => (said = (said + x).slice(-2000)));
    child.stdin.on("error", () => {});
    child.on("error", (e) => (console.error("[play-wall] couldn't start:", e), free()));
    child.on("close", (code) => {
      if (code) console.error(`[play-wall] stopped (${code}):`, said);
      free();
    });
    await new Promise<void>((done, no) => (child.once("spawn", done), child.once("error", no)));
    child.stdin.end(JSON.stringify(job));
  } catch (e) {
    free();
    throw e;
  }
}
