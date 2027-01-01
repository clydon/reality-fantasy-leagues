import type { Pool, PoolClient } from "pg";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import * as SP from "@/lib/game/start-gallery/sports.js";
import { fullSpec, type SpecContext } from "@/lib/game/game-spec/index.js";
import type { Spec } from "@/lib/game/game-board";
import { EXTRAS, extrasOf, optionOf, sayOf, usualOf, valueOf, type LeverWords } from "@/lib/game/game-levers";
import { winOf } from "@/lib/game/game-board";
import { lastOfEach, tapped, type Tap } from "@/lib/game/game-taps";
import Bots from "@/lib/game/bot-logic.js";
import StateLogic from "@/lib/game/state-logic.js";
import { sportOf } from "@/lib/sports";
import { captainTimes } from "@/lib/sports/game-ways";
import { statGames } from "@/lib/sports/your-way";
import type { LeagueState } from "@/lib/game/types";
import { settingsDiff } from "./change-log";
import { HttpError } from "./db";
import { scorePool } from "./sports/scope";

// A game that's been started and that nobody has moved in yet (docs/design-round/game-board-shape.md, "Building it", piece B): nobody has drafted, picked or answered, and none of it has aired. It can
// still be made into any other, by the very taps Start a game takes and on the game as it's stored: the phone sends what was tapped, and the catalogue makes the change here (game-taps.ts `tapped`),
// checked as a started game's always is (StateLogic.setGame). From the first move on it's what the settings page of a game that's on can change, and no more (game-board.ts openOf).
//
// What a computer player has done isn't a move: it does it again by the game as it is now, in the write that changed it (bots.ts, inside withLeagueLock).

const botsIn = (s: LeagueState): string[] => Bots.botIds(s);

/** Whether nobody has done anything in it. Whether any of it has aired is the caller's to have asked (span). */
export async function untouched(db: Pool | PoolClient, leagueId: string, s: LeagueState): Promise<boolean> {
  const bots = new Set(botsIn(s));
  const anybody = (ids: readonly string[] | undefined) => (ids ?? []).some((id) => !bots.has(id));
  if (s.draftPicksMade > 0 || s.draw || s.auction?.at || s.blindDraft?.revealedAt) return false;
  // (Where what you paid holds there's no draft to start: it's whether anybody has somebody on their team.)
  if (StateLogic.PaidLogic.on(s) ? StateLogic.PaidLogic.picked(s, bots) : StateLogic.DraftLogic.isStarted(s)) return false;
  if (anybody(s.blindDraft?.lockedPlayerIds) || anybody(s.auction?.lockedPlayerIds) || anybody(Object.keys(s.squares?.picks ?? {})) || anybody(Object.keys(s.keepers?.chosen ?? {})) || anybody((s.finalePredictions ?? []).map((p) => p.playerId))) return false;
  if (s.midSeason?.log?.length || s.midSeason?.waivers?.periods?.length) return false;
  if ((s.episodes ?? []).some((e) => anybody((e.picks ?? []).map((p) => p.playerId)) || anybody((e.calls ?? []).map((p) => p.playerId)) || anybody(Object.keys(e.lineups ?? {})))) return false;
  const { rows } = await db.query<{ moved: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM blind_draft_picks WHERE league_id = $1 AND player_id <> ALL($2))
         OR EXISTS (SELECT 1 FROM game_answers WHERE league_id = $1 AND player_id <> ALL($2))
         OR EXISTS (SELECT 1 FROM host_cards WHERE league_id = $1 AND player_id <> ALL($2))
         OR EXISTS (SELECT 1 FROM twist_choices WHERE league_id = $1 AND player_id <> ALL($2))
         OR EXISTS (SELECT 1 FROM waiver_claims WHERE league_id = $1 AND player_id <> ALL($2))
         OR EXISTS (SELECT 1 FROM couch_words WHERE league_id = $1)
         OR EXISTS (SELECT 1 FROM secret_role_deals WHERE league_id = $1) AS moved`,
    [leagueId, [...bots]]
  );
  return !rows[0].moved;
}

/** What its computer players had done, taken back: they do it again by the game as it is now. */
export async function botsAgain(client: PoolClient, leagueId: string, s: LeagueState): Promise<void> {
  const bots = botsIn(s);
  if (!bots.length) return;
  const is = new Set(bots);
  const theirs = <T>(o: Record<string, T> | undefined) => o && bots.forEach((id) => delete o[id]);
  for (const table of ["blind_draft_picks", "game_answers", "host_cards", "twist_choices"]) await client.query(`DELETE FROM ${table} WHERE league_id = $1 AND player_id = ANY($2)`, [leagueId, bots]);
  if (s.blindDraft) s.blindDraft.lockedPlayerIds = s.blindDraft.lockedPlayerIds.filter((id) => !is.has(id));
  if (s.auction) s.auction.lockedPlayerIds = s.auction.lockedPlayerIds.filter((id) => !is.has(id));
  theirs(s.squares?.picks);
  StateLogic.PaidLogic.unpick(s, bots);
  s.finalePredictions = (s.finalePredictions ?? []).filter((p) => !is.has(p.playerId));
  for (const e of s.episodes ?? []) {
    e.picks = (e.picks ?? []).filter((p) => !is.has(p.playerId));
    if (e.calls) e.calls = e.calls.filter((p) => !is.has(p.playerId));
    theirs(e.lineups);
    theirs(e.captains);
  }
}

/** Whether it's something this game's page could have shown: a control of something it has, one of its questions. (Whether it can be put to that is our check's to say. How many swaps is there to be set
 *  whether or not anybody's replaced.) */
function shown(spec: Spec, tap: Tap, pg: PageFacts): boolean {
  if ("run" in tap || "asked" in tap) return false;
  if ("set" in tap) {
    if (!Array.isArray(tap.set)) return false;
    const [change, control] = tap.set.map(String);
    const has = change === "waivers" || !!(C.changeById(change) as unknown as { on?: (s: Spec, pg: PageFacts) => boolean } | null)?.on?.(spec, pg);
    return C.controlsFor(spec as C.Spec, change, pg).some((c) => c.id === control && (has || c.asleep));
  }
  if ("ask" in tap) return Array.isArray(tap.ask) && !!(spec.ask ?? [])[tap.ask[0]] && C.questionControls(spec.ask[tap.ask[0]], pg, spec as C.Spec).some((c) => c.id === tap.ask[1]);
  return !("drop" in tap) || !!(spec.ask ?? [])[tap.drop];
}
/** One tap, made on the game as it's stored. False where it changed nothing. */
export function putFresh(s: LeagueState, tap: Tap, pg: PageFacts, ctx: SpecContext): boolean {
  const spec = StateLogic.gameOf(s) as unknown as Spec;
  if (!shown(spec, tap, pg)) throw new HttpError(409, "This game hasn’t got that");
  let next: Spec;
  try {
    next = tapped(C, { spec: structuredClone(spec), run: { pace: "live", lock: null, hidden: null }, offered: [] }, tap, pg).spec;
  } catch {
    // (It's what somebody's phone sent: one that isn't any of the catalogue's is nobody's tap.)
    throw new HttpError(400, "taps: what was tapped");
  }
  if (JSON.stringify(next) === JSON.stringify(spec)) return false;
  const nowhere = pg.holds?.(next as C.Spec);
  if (nowhere) throw new HttpError(409, nowhere);
  if (botsIn(s).length && C.botsFit(next)) throw new HttpError(409, "A bot can’t play that. Take it out first");
  const problems = StateLogic.setGame(s, next as never, { ctx } as never);
  if (problems.length) throw new HttpError(409, problems[0].problem ?? "That doesn’t make a game");
  return true;
}

type Settings = Record<string, unknown>;
/** What's different of its settings, for its Undo: its points too, which go with whose its players are (a running game's are the Scoring page's to put back). */
export function freshDiff(before: Settings, after: Settings): { before: Settings; after: Settings } | null {
  const diff = settingsDiff(before, after);
  const points = ["eventPoints", "pointsSet"].filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
  if (!diff && !points.length) return null;
  const and = (s: Settings, d: Settings | undefined) => ({ ...d, ...Object.fromEntries(points.map((k) => [k, s[k] ?? null])) });
  return { before: and(before, diff?.before), after: and(after, diff?.after) };
}

// ---------- what its page says of it ----------

const leaves = (v: unknown, at = "", out = new Map<string, string>()): Map<string, string> => {
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) leaves(x, at ? `${at}.${k}` : k, out);
  else out.set(at, JSON.stringify(v));
  return out;
};
/** One of a sport's kinds as this league has it, picking from the positions the app gives it (sports/scope.ts scorePool); null: not one of its. */
function ofSport(id: string, league: string, span: { from: number; to: number | null } | null): Spec | null {
  try {
    const s = SP.sportSpec(id, league, span ?? undefined);
    if (s) scorePool(s, league);
    return s as Spec | null;
  } catch {
    return null;
  }
}
/** How a game like it comes: as the nearest of the catalogue's kinds does, so what Advanced says has been changed is what somebody changed. */
export function usualFor(s: Spec, pg: PageFacts, usual: Record<string, unknown>): Record<string, unknown> {
  const span = typeof s.span?.from === "number" ? { from: s.span.from, to: s.span.to ?? null } : null;
  // (By what kind of game it is: not its numbers, which are the show's, nor how long it runs.)
  const shape = (x: Spec) => leaves({ ...x, span: null, score: { ...x.score, points: null } });
  const mine = shape(fullSpec(s as never) as Spec);
  let best: { spec: Spec; off: number } | null = null;
  const league = pg.league;
  // (A sport's own kinds, as its league has them; some aren't every league's.)
  const kinds: (Spec | null)[] = league ? SP.SPORT_BASES.map((b) => ofSport(b.id, league, span)) : C.BASES.map((b) => (b.spec ? (C.baseSpec(b, span, pg) as Spec | null) : null));
  for (const like of kinds) {
    if (!like || C.kindOf(like as C.Spec) !== C.kindOf(s as C.Spec)) continue;
    const full = fullSpec(like as never) as Spec;
    const theirs = shape(full);
    const off = [...new Set([...mine.keys(), ...theirs.keys()])].filter((k) => mine.get(k) !== theirs.get(k)).length;
    if (!best || off < best.off) best = { spec: full, off };
  }
  return { ...(best ? { ...usualOf(C, best.spec, pg), asks: best.spec.ask ?? [] } : {}), ...usual };
}
/** What else it could have (a bot is somebody in it, not something of it: gameBots says). */
export const extrasFor = (s: Spec, pg: PageFacts): string[] => extrasOf(C, s, pg).filter((id) => id !== "bot");

const low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** What was tapped, for Recent changes: "Captain, how you win: Head to head, 5 on your team". */
export function tapsSaid(taps: readonly Tap[], s: Spec, pg: PageFacts, w: LeverWords): string {
  const names = new Map(EXTRAS);
  const way = (id: string) => C.changeStates(s, "compete", pg).some((c) => c.id === id);
  const said = lastOfEach(taps, (t) => t).flatMap((t): string[] => {
    if ("put" in t) return [way(t.put) ? `how you win: ${winOf(s).name}` : (names.get(t.put) ?? C.changeById(t.put)?.name ?? "")];
    if ("take" in t) return t.take.slice(0, 1).map((id) => `no ${(names.get(id) ?? C.changeById(id)?.name ?? "").toLowerCase()}`);
    if ("ask" in t || "another" in t || "own" in t || "drop" in t) return ["the questions"];
    if ("from" in t) return [t.from?.length === 1 ? "picked from one team" : "picked from both teams"];
    if ("counts" in t) return [`what counts: ${low(statGames(sportOf(pg.league ?? "")).find((g) => g.id === t.counts?.by)?.label ?? "fantasy points")}${captainTimes(s as C.Spec) ? `, a captain at ×${captainTimes(s as C.Spec)}` : ""}`];
    if (!("set" in t)) return [];
    const [change, control, v] = t.set;
    const c = C.controlsFor(s, change, pg).find((x) => x.id === control);
    if (!c) return [];
    if (["moments", "stats"].includes(c.kind as string)) return ["what scores"];
    const value = valueOf({ change, c }, w) || optionOf(change, control, v, String(v), w);
    return [`${sayOf(change, c, w, s)}: ${value}`];
  });
  return [...new Set(said.filter(Boolean))].join(", ").replace(/\{(\w+)\}/g, (_, k: string) => String((w as unknown as Record<string, unknown>)[k] ?? k));
}
