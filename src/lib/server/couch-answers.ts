import crypto from "crypto";
import type { CouchPick } from "@/lib/game/couch-answers";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { LeagueState } from "@/lib/game/types";
import { inForceEdits } from "@db/rulebooks.js";
import { isUuid, isSuperAdminUser, type SessionUser } from "./auth-helpers";
import { pool, withLeagueLock, HttpError } from "./db";
import { seenThrough } from "./guard";
import { couchGames } from "./league-changes";
import { leagueStates } from "./league-states";
import { copyOf, gamesOn, ownMoments } from "./ours";
import { checksOf } from "./own-looks";
import { applyOwnMoments, ownOf, standsOf } from "./own-settled";

// The couch's own moments, answered by the couch (docs/PLAN-new-design.md step 6b part 3; migration 0114): the moments a
// couch added to its own copy of the rulebook (Make it ours, ours.ts), on the episode page once you've seen it. Anyone
// who plays here ticks who did it; whoever runs the games settles it alone, otherwise two agreeing do
// (src/lib/game/couch-answers.ts). One our AI looks for (own-looks.ts) is settled by what it found until somebody here puts it right;
// where it couldn't tell, whoever says first does. What's settled goes into each game on the copy as that moment's results (scoring
// events marked `couch`, replaced as the answers change), with a line in its Recent changes; nothing leaves the couch.

export interface CouchMoments {
  episode: number;
  moments: {
    id: string;
    label: string;
    counted: "yesNo" | "eachTime";
    points: number;
    /** Your answer, or null when you haven't given one. */
    yours: CouchPick[] | null;
    settled: CouchPick[];
    by: "runner" | "agreed" | "person" | "ai" | null;
    /** Our AI's part in this episode: it's to look yet, it couldn't tell, or it found out (settled `by` it unless somebody said
     *  otherwise); `before`: it was added after this one, so nobody has looked. Absent: the couch's word alone. */
    ai?: "waiting" | "unsure" | "found" | "before";
    /** Recaps hardly ever say such a thing, by the check as it was added. */
    rare?: true;
    waiting: { name: string; votes: number }[];
    answers: number;
  }[];
  /** Who was still in at that episode: who can be ticked. */
  cast: { name: string; photo: string | null }[];
  /** You run a game here: your answer settles it. */
  runs: boolean;
}

async function context(user: SessionUser, seasonId: string, couchId: string | null, episode: number) {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (!couchId) throw new HttpError(400, "couch required");
  if (!Number.isInteger(episode) || episode < 1) throw new HttpError(400, "episode required");
  const { here, runs } = await couchGames(user, seasonId, couchId);
  if (!here.some((g) => g.yourRole) && !isSuperAdminUser(user)) throw new HttpError(403, "The couch's own moments are for whoever plays here");
  if ((await seenThrough(user.id, seasonId)) < episode) throw new HttpError(403, `Reveal Episode ${episode} first`);
  const copy = await copyOf(here.map((g) => g.leagueId));
  if (!copy) return null;
  const games = (await gamesOn(copy.id)).map((g) => g.id);
  const blocks = blocksAt(copy.blocks, await inForceEdits(pool, copy.id), episode);
  const moments = ownMoments(blocks).filter((m) => !blocks.momentNotes?.[m.id]?.off);
  const { rows: runners } = await pool.query(
    "SELECT DISTINCT user_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND role IN ('commissioner', 'admin')",
    [games]
  );
  const runSet = new Set(runners.map((r) => r.user_id as string));
  const states = await leagueStates(games);
  const first = states.get(games[0]) as LeagueState | undefined;
  return { here, runs, copy, games, blocks, moments, runSet, states, first };
}

/** Who was still in at an episode, in a game's own copy of the cast. */
function castIn(state: LeagueState | undefined, episode: number) {
  if (!state) return [];
  const before = new Set(state.episodes.filter((e) => e.number < episode).flatMap((e) => (e.events ?? []).map((ev: { castawayId: string }) => ev.castawayId)));
  return state.castaways.filter((c) => !before.has(c.id)).map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl) }));
}

async function read(couchId: string, seasonId: string, episode: number, ctx: NonNullable<Awaited<ReturnType<typeof context>>>, userId: string): Promise<CouchMoments> {
  const stands = await standsOf(pool, { copyId: ctx.copy.id, couchId, seasonId, moments: ownOf(ctx.blocks) }, episode);
  const checks = ctx.moments.some((m) => m.aiFrom) ? await checksOf(couchId, seasonId) : null;
  return {
    episode,
    runs: ctx.runSet.has(userId),
    cast: castIn(ctx.first, episode),
    moments: ctx.moments.map((m) => {
      const counted = m.counted === "eachTime" ? "eachTime" : "yesNo";
      const { look, answers, ...s } = stands.at(episode, m.id);
      const ai = !m.aiFrom ? undefined : episode < m.aiFrom ? "before" : look?.happened === "unknown" ? "unsure" : look?.happened ? "found" : "waiting";
      const mine = answers.find((a) => a.userId === userId);
      const pts = ctx.blocks.points?.[m.id];
      return { id: m.id, label: m.label, counted, points: typeof pts === "number" ? pts : 0, yours: mine ? mine.picks : null, ...s, ...(ai ? { ai } : {}), ...(ai && checks?.get(m.id)?.reliable === "low" ? { rare: true as const } : {}), answers: answers.length };
    }),
  };
}

/** The couch's own moments for an episode you've seen, with your answer and what's settled (null: the couch has none). */
export async function couchMoments(user: SessionUser, seasonId: string, couchId: string | null, episode: number): Promise<CouchMoments | null> {
  const ctx = await context(user, seasonId, couchId, episode);
  if (!ctx || !ctx.moments.length) return null;
  return read(couchId!, seasonId, episode, ctx, user.id);
}

/**
 * Your answer for one of the couch's own moments in an episode (the people who did it, each with a count when it's
 * counted every time); then what's settled goes into every game on the couch's copy.
 */
export async function answerCouchMoment(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  episode: number,
  body: { moment?: unknown; picks?: unknown }
): Promise<CouchMoments> {
  const ctx = await context(user, seasonId, couchId, episode);
  if (!ctx) throw new HttpError(404, "This couch has no moments of its own");
  const m = ctx.moments.find((x) => x.id === body.moment);
  if (!m) throw new HttpError(404, "That isn't one of the couch's own moments");
  const counted = m.counted === "eachTime" ? "eachTime" : "yesNo";
  const names = new Set(castIn(ctx.first, episode).map((c) => c.name));
  const picks: CouchPick[] = [];
  for (const p of Array.isArray(body.picks) ? (body.picks as { name?: unknown; times?: unknown }[]) : []) {
    const name = typeof p?.name === "string" ? p.name : "";
    if (!names.has(name)) throw new HttpError(400, `${name || "Someone"} wasn't in this episode`);
    if (picks.some((x) => x.name === name)) continue;
    const times = Number(p.times);
    if (counted === "eachTime" && Number.isInteger(times) && times > 1) {
      if (times > 20) throw new HttpError(400, "That's a lot of times: 20 at most");
      picks.push({ name, times });
    } else picks.push({ name });
  }
  await pool.query(
    `INSERT INTO couch_answers (couch_id, season_id, episode_number, moment_id, user_id, picks) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (couch_id, season_id, episode_number, moment_id, user_id) DO UPDATE SET picks = EXCLUDED.picks, updated_at = now()`,
    [couchId, seasonId, episode, m.id, user.id, JSON.stringify(picks)]
  );
  const view = await read(couchId!, seasonId, episode, ctx, user.id);
  await applyCouchMoment(ctx.games, episode, m.id, m.label, user.id);
  return view;
}

/** Each game on the copy gets exactly what's settled for the moment in that episode (own-settled.ts), with a line where it changed. */
async function applyCouchMoment(games: string[], episode: number, momentId: string, label: string, userId: string): Promise<void> {
  const batch = crypto.randomUUID();
  for (const id of games) {
    let changed = false;
    await withLeagueLock(
      id,
      async (s, client) => {
        changed = (await applyOwnMoments(client, id, s, { episode, moment: momentId })).length > 0;
      },
      () => (changed ? { userId, kind: "results.couch", tier: 2, episode, text: `Episode ${episode}: the couch's answer for one of its own moments is in`, batch, detail: { moment: momentId, label } } : null)
    );
  }
}
