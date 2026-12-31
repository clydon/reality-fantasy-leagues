import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { MOMENT_POINTS } from "@/lib/game/moment-points.js";
import { after } from "next/server";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import type { SessionUser } from "./auth-helpers";
import { backstageScope } from "./backstage";
import { HttpError, withLeagueLock } from "./db";
import { packFor } from "./game-words";
import { canLook, checkOwn, lookSoon } from "./own-looks";
import { changeOurs, copyOf, makeOurs } from "./ours";

// Your own moments when starting a game (docs/PLAN-create-a-game.md B0, the plan's E8; BACKLOG 431; the user, 2026-12-07: "the
// couch's copy, worth 0"). A moment of your own that happens to someone, scoring whoever holds them (the user's 2026-11-18 rule),
// lives where the couch's own moments already do: the couch's copy of the season's rulebook (Make it ours, ours.ts). Our AI looks for it
// from the game's first episode on (own-looks.ts; the user, 2026-12-23: "We add it and ai researches it"), and a person puts it right, or
// answers where our AI couldn't tell, on the episode's page (couch-answers.ts); a sport's is the couch's word. Added worth 0 there, so the couch's other
// games on the copy ask it but score nothing for it, and worth its points in the game being started (its score.points). A couch with
// no copy gets one first, for the games the starter runs (an unedited copy scores exactly the same). A moment about the game, not
// someone, is your own yes or no question (start-gallery addOwnQuestion), not this.
//
//   ownMomentsOf(v, spec)   Start's `own` checked: [{ label, counted, points }], at most MAX_OWN, for a couch's game scored by moments
//   addOwnMoments(...)      each added to the couch's copy and given its points in the new game -> their ids

export interface OwnMoment {
  label: string;
  counted: "yesNo" | "eachTime";
  points: number;
}
/** The most own moments one start adds. */
export const MAX_OWN = 5;

/** Start's `own`, checked against the spec it comes with: null when there are none. */
export function ownMomentsOf(v: unknown, spec: unknown, couchId: string | null): OwnMoment[] | null {
  if (v === undefined || v === null || (Array.isArray(v) && !v.length)) return null;
  if (!Array.isArray(v) || v.length > MAX_OWN) throw new HttpError(400, `own: up to ${MAX_OWN} moments of your own`);
  if (!couchId) throw new HttpError(409, "Your own moments are a couch's: start it on a couch");
  const full = Spec.fullSpec(spec as never) as { score?: { by?: string }; stages?: unknown };
  if (Array.isArray(full.stages)) throw new HttpError(409, "A game in stages can't take moments of your own yet");
  if (full.score?.by !== "moments") throw new HttpError(409, "Your own moments score in a game scored by what people do; a moment about the game is your own question");
  return v.map((m) => {
    const o = (m ?? {}) as Record<string, unknown>;
    const label = typeof o.label === "string" ? o.label.trim().replace(/\s+/g, " ").slice(0, 80) : "";
    if (label.length < 3) throw new HttpError(400, "Say each moment in a few words");
    const points = Number(o.points);
    if (!Number.isFinite(points) || Math.abs(points) > MOMENT_POINTS.limit) throw new HttpError(400, `Points are −${MOMENT_POINTS.limit} to ${MOMENT_POINTS.limit}`);
    return { label, counted: o.counted === "eachTime" ? "eachTime" : "yesNo", points: Math.round(points / MOMENT_POINTS.grain) * MOMENT_POINTS.grain };
  });
}

/** Each own moment onto the couch's copy (made first if there's none), worth 0 there, and its points in the game `leagueId`. `from`: the
 *  game's first episode, which our AI looks for them from. */
export async function addOwnMoments(user: SessionUser, seasonId: string, couchId: string, leagueId: string, own: OwnMoment[], from: number, bot?: string): Promise<string[]> {
  let scope = await backstageScope(user, seasonId, couchId);
  if (!scope.games.some((g) => g.leagueId === leagueId)) throw new HttpError(409, "The game isn't on the couch yet");
  if (!(await copyOf(scope.games.map((g) => g.leagueId)))) {
    await makeOurs(scope);
    scope = await backstageScope(user, seasonId, couchId);
  }
  const copy = await copyOf(scope.games.map((g) => g.leagueId));
  const looks = !!copy && (await canLook(seasonId, copy.blocks as RulebookBlocks));
  const ids: string[] = [];
  for (const m of own) {
    const r = await changeOurs(scope, { add: { label: m.label, counted: m.counted, points: 0 } }, { from: looks ? from : null, check: false });
    if (!("added" in r) || !r.added) throw new HttpError(500, "Couldn't add the moment");
    ids.push(r.added);
  }
  // The rules as the couch now plays them, its new moments in, for our check.
  const { ctx } = await packFor(user, seasonId, couchId);
  await withLeagueLock(leagueId, (s) => {
    const g = StateLogic.gameOf(s) as { score: { points?: unknown } };
    const was = g.score.points && typeof g.score.points === "object" ? (g.score.points as Record<string, number>) : {};
    const points = { ...was, ...Object.fromEntries(ids.map((id, i) => [id, own[i].points])) };
    // (Where only some things count, theirs do too: it's what they were added for.)
    const only = (g.score as { only?: unknown }).only;
    const problems = StateLogic.setGame(s, { ...g, score: { ...g.score, points, ...(Array.isArray(only) ? { only: [...only, ...ids] } : {}) } } as never, { ctx });
    if (problems.length) throw new HttpError(409, problems[0].problem ?? "Our check won't take those moments");
  });
  // Behind the answer: whether recaps say such things, then, where the game starts on an episode that's aired, a look at it.
  if (looks)
    after(async () => {
      await checkOwn(user, couchId, seasonId, { bot });
      await lookSoon(couchId, seasonId, from, bot);
    });
  return ids;
}
