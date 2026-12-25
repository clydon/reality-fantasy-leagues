import crypto from "crypto";
import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { pointGroups } from "@/lib/game/formats/rulebook-describe.js";
import type { PointGroup } from "@/lib/game/formats/rulebook-describe";
import { calledOf } from "@/lib/game/cast-name.js";
import { castOf } from "@/lib/game/game-view";
import { gameRules } from "@/lib/game/game-rules";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { AddedMoment, LeagueState, ReplaceRule, WaiverFeel, WaiverWindows } from "@/lib/game/types";
import { askedToReplace } from "@/lib/game/seat-done.js";
import { waiverHow, waiverWeek, type WaiverWeek } from "@/lib/game/waiver-view";
import { windowLine } from "@/lib/game/waiver-words.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { inForceEdits, lineage, rulebookForLeague } from "@db/rulebooks.js";
import { untoldMoments } from "@/lib/game/formats/told.js";
import { isSuperAdminUser } from "./auth-helpers";
import type { BackstageScope } from "./backstage";
import { plainChange, settingsSetChange, type ChangeSpec } from "./change-log";
import { pool, withLeagueLock, HttpError } from "./db";
import { applySettings, FROZEN, lockOf, spanOf } from "./game-set";
import { refused } from "./game-writes";
import { EVERYTHING, seenThrough } from "./guard";
import { readyLeague } from "./league-read";
import { leagueStates } from "./league-states";
import { leaguePhases, seasonBlocks, settleIn, type SeasonPhase } from "./phase-starts";
import { notifyWaiverWindow } from "./push-events";
import { seasonSchedules } from "./schedule";
import type { Game } from "./show-space";
import { windowSnapshot, type WindowSnapshot } from "./waiver-pushes";
import { currentWeek, openWindow, processNow, saveClaim, undoRun } from "./waivers";
import { ourRules, type OurRules } from "./ours";

// Backstage II (docs/PLAN-new-design.md step 6a): the game's own pages for whoever runs it. Waivers (the week running,
// who has picks in, Run now, a window, the feel and Fine-tune), the games you run with what each is waiting on, and Scoring
// rules' read side (the rulebook the games follow, and each game's points). One game's settings are game-board.ts, and what can
// be set in it game-set.ts; Members & roles are backstage-members.ts. A Game admin runs results and waivers; settings, rules and
// roles are a Commissioner's. Lock it down (step 15 part 4, the mock's competitive mode): one switch for every game you run here,
// nobody new joins (GhostLogic.allowed), and the rules are frozen for the season: a game's settings, the points and Make it ours
// refuse changes.
//
// Every write is one batch in Recent changes (change-log.ts) and answers its id, so the toast's Undo can take it back
// (tier 1); running waivers moves standings, so it's previewed first (tier 2) and carries its own Undo while free agency
// is open. Nothing here names who went home: a run's moves come from the reader's own copy at their mark.

const FEELS: WaiverFeel[] = ["casual", "balanced", "competitive"];

export interface Loaded {
  game: Game;
  state: LeagueState;
  commissioner: boolean;
}

async function load(scope: BackstageScope): Promise<Loaded[]> {
  const states = await leagueStates(scope.games.map((g) => g.leagueId));
  const out: Loaded[] = [];
  for (const game of scope.games) {
    const s = states.get(game.leagueId);
    if (!s) continue;
    out.push({ game, state: await readyLeague(game.leagueId, s), commissioner: game.yourRole === "commissioner" || isSuperAdminUser(scope.user) });
  }
  return out;
}

/** One of the games you run here; `commissioner`: a write only a Commissioner may make (settings, rules, roles). */
export function gameIn(scope: BackstageScope, leagueId: unknown, opts: { commissioner?: boolean } = {}): Game {
  const game = scope.games.find((g) => g.leagueId === leagueId);
  if (!game) throw new HttpError(404, "That game isn't one you run here");
  if (opts.commissioner && game.yourRole !== "commissioner" && !isSuperAdminUser(scope.user)) throw new HttpError(403, "Only a Commissioner changes this");
  return game;
}

/** Where you are on the season, for a run's moves (who came in for whom says who left). */
async function markOf(scope: BackstageScope): Promise<number | null> {
  const seen = await seenThrough(scope.user.id, scope.seasonId);
  return seen === EVERYTHING ? null : seen;
}

async function seatOf(userId: string, leagueId: string): Promise<string | null> {
  const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, userId]);
  return rows[0]?.player_id ?? null;
}

// ---- Waivers ----

// Start a game's words (settings Round 3a: one name per thing, the wizard's).
const RULE_WORDS: Record<ReplaceRule, string> = {
  always: "Whenever one goes home",
  whenShort: "When your team is short",
  windows: "In set windows",
  never: "No replacements",
};
/** A waiver feel's name (Round 0's names, 2026-11-20): Relaxed · Standard · Strict. */
export const FEEL_NAMES = { casual: "Relaxed", balanced: "Standard", competitive: "Strict" } as const;

/** A feel's four lines (the mock's WV_FEEL_S), for a league's shape: what the feel would set. */
function feelLines(state: LeagueState, feel: WaiverFeel): string[] | null {
  const r = StateLogic.WaiverLogic.recommendFor(state, feel);
  if (!r || !r.feasible) return null;
  const s = r.settings;
  const w = s.waiverWindows;
  const out =
    s.replaceRule === "always"
      ? "Someone out? Replace them after any episode."
      : s.replaceRule === "whenShort"
        ? `Someone out? Replace them once you're down to ${s.replenishAt}.`
        : s.replaceRule === "windows"
          ? "Someone out? Replace them at the next waiver window."
          : "Out is out: no replacements.";
  const swaps =
    w.swaps <= 0
      ? "No optional add/drops."
      : w.schedule === "manual"
        ? "Optional add/drops when you open a window."
        : w.schedule === "everyEpisode"
          ? `${w.swaps} optional swap${w.swaps === 1 ? "" : "s"} every episode.`
          : `${w.swaps} optional swap${w.swaps === 1 ? "" : "s"} every ${w.every} episodes.`;
  return [out, swaps, "Fewest points picks first.", s.autoFill ? "Forget to pick? You get the most points left." : "Forget to pick? The spot stays empty."];
}

export interface WaiverAdminGame {
  leagueId: string;
  name: string;
  gameName: string;
  shared: boolean;
  commissioner: boolean;
  feel: WaiverFeel;
  /** On the feel's own settings (else "Customized"). */
  recommended: boolean;
  feels: { key: WaiverFeel; lines: string[] }[];
  settings: {
    replaceRule: ReplaceRule;
    windows: WaiverWindows;
    autoFill: boolean;
    orderBy: string;
    processHours: number;
    freeAgency: boolean;
    roster: number;
  };
  /** "Balanced · Wait for a waiver window · every 3 episodes". */
  summary: string;
  /** When waivers start (WaiverLogic.startsAt): from the start (phase null), or when a later phase of the season starts. `at`: its
   *  first episode, once you've seen it; `phases`: the later phases they could start with (the rulebook the game plays by). */
  start: { phase: string | null; name: string | null; at: number | null; phases: { id: string; name: string }[] };
  period: {
    id: string;
    episode: number;
    phase: "open" | "processed";
    window: boolean;
    swaps: number;
    /** What the window allows, with no names: "Replace who's out · Swap 1". */
    line: string;
    due: string | null;
    until: string | null;
    /** Opened (or changed) by whoever runs the game. */
    byHand: boolean;
  } | null;
  /** The week's episode you haven't revealed: its run's moves stay hidden from you. */
  revealFirst: number | null;
  /** BACKLOG 71: the game's over (crowned, or its span's last episode in), as the page's other lines have it: no window to open, for somebody behind too. */
  over: boolean;
  claims: { playerId: string; userId: string | null; name: string; in: boolean; you: boolean }[];
  /** Who still has somebody to replace in the open week, as far as you've watched: how many, of how many who had to, who left where it's the same one
   *  for all of them, whose it is where only one of them has (`by`), and whether you're one of them, with who yours is (null: more than one). Null with no
   *  week open, nobody to replace, or an episode of it you haven't seen. */
  owing: { out: number; of: number; who: string | null; by: string | null; you: boolean; yours: string | null } | null;
  run: {
    periodId: string;
    episode: number;
    at: string;
    /** Who got whom, in picking order; null while you haven't revealed the week's episode. */
    moves: { name: string; userId: string | null; add: string | null; drop: string | null; photo: string | null; why: string }[] | null;
    /** Its line in Recent changes, while Undo is open there. */
    batch: string | null;
    undoable: boolean;
  } | null;
  latest: number;
  /** What players see: How waivers work here. */
  how: WaiverWeek["how"];
}

export function waiverAdmin(l: Loaded, me: string, mark: number | null, users: Map<string, string>, batches: Map<string, string>, phases: SeasonPhase[]): WaiverAdminGame | null {
  const W = StateLogic.WaiverLogic;
  const s = l.state;
  if (!W.supported(s)) return null;
  const c = W.config(s);
  const R = StateLogic.rosterSize(s);
  const current = W.current(s);
  const seat = s.players.find((p) => users.get(p.id) === me)?.id ?? null;
  const view = StateLogic.GhostLogic.viewFor(s, seat, mark);
  const hidden = !!current && mark !== null && current.episode > mark;
  const faces = new Map(castOf(view).map((f) => [f.id, f]));
  const ran = W.periods(s).filter((p) => p.run);
  const last = ran[ran.length - 1];
  const lastHidden = !!last && mark !== null && last.episode > mark;
  const nameOf = (id: string) => s.players.find((p) => p.id === id)?.name ?? "someone";
  const rule = c.replaceRule;
  const w = c.waiverWindows;
  const feelWord = FEEL_NAMES[c.waiverFeel as keyof typeof FEEL_NAMES] ?? c.waiverFeel;
  const recommended = W.isRecommended(s);
  // Read as the runner's jobs are (backstage.ts waiverJob): a loss past where you've watched isn't there to count.
  const all = StateLogic.GhostLogic.viewFor(s, null, mark);
  const open = W.current(all);
  const owe =
    open?.phase === "open" && !hidden
      ? W.rotation(all)
          .filter((id) => !all.players.find((p) => p.id === id)?.automated)
          .map((id) => ({ id, ...askedToReplace(all, id, open) }))
          .filter((x) => x.count > 0)
      : [];
  const left = owe.filter((x) => !(open?.claimsIn ?? []).includes(x.id));
  const lost = (of: typeof owe) => {
    const ids = [...new Set(of.flatMap((x) => x.lossIds))];
    return ids.length === 1 ? calledOf(faces.get(ids[0]) ?? all.castaways.find((x) => x.id === ids[0])) || null : null;
  };
  const mine = left.filter((x) => users.get(x.id) === me);
  // When they start: the phase by its name, and where it started only once you've seen it (`at` below).
  const starts = W.startsAt(view);
  const startName = starts ? (phases.find((p) => p.id === starts.phase)?.name ?? starts.phase) : null;
  return {
    leagueId: l.game.leagueId,
    name: l.game.name,
    gameName: l.game.gameName,
    shared: s.settings.ownershipMode === "shared",
    commissioner: l.commissioner,
    feel: c.waiverFeel,
    recommended,
    feels: FEELS.map((k) => ({ key: k, lines: feelLines(s, k) })).filter((f): f is { key: WaiverFeel; lines: string[] } => !!f.lines),
    settings: {
      replaceRule: rule,
      windows: w,
      autoFill: c.autoFill,
      orderBy: s.settings.replenishOrderBy || "rolling",
      processHours: W.processHours(s),
      freeAgency: W.freeAgencyOn(s),
      roster: R,
    },
    summary: [
      recommended ? feelWord : "Customized",
      ...(startName ? [`Starts with ${startName}`] : []),
      RULE_WORDS[rule],
      w.schedule === "manual" ? "you open windows" : w.schedule === "everyEpisode" ? "a window every episode" : `every ${w.every} episodes`,
    ].join(" · "),
    period:
      current && (current.phase === "open" || current.phase === "processed")
        ? {
            id: current.id,
            episode: current.episode,
            phase: current.phase,
            window: !!current.window,
            swaps: current.swaps ?? 0,
            line: windowLine(s, current),
            due: current.phase === "open" ? current.processAt : null,
            until: current.closesAt,
            byHand: current.openedBy === "commissioner",
          }
        : null,
    revealFirst: hidden ? current!.episode : null,
    over: StateLogic.gameOver(s),
    owing: owe.length ? { out: left.length, of: owe.length, who: lost(left.length ? left : owe), by: left.length === 1 ? nameOf(left[0].id) : null, you: mine.length > 0, yours: lost(mine) } : null,
    claims: current
      ? W.rotation(s).map((id) => ({ playerId: id, userId: users.get(id) ?? null, name: nameOf(id), in: current.claimsIn.includes(id), you: users.get(id) === me }))
      : [],
    run: last?.run
      ? {
          periodId: last.id,
          episode: last.episode,
          at: last.run.at,
          moves: lastHidden
            ? null
            : last.run.results
                .filter((r) => r.outcome === "got" && r.castawayId)
                .map((r) => ({
                  name: nameOf(r.playerId),
                  userId: users.get(r.playerId) ?? null,
                  add: faces.get(r.castawayId!)?.name ?? null,
                  drop: r.droppedCastawayId ? (faces.get(r.droppedCastawayId)?.name ?? null) : null,
                  photo: faces.get(r.castawayId!)?.photo ?? null,
                  why: r.kind === "pickup" ? "replaced" : "swapped",
                })),
          batch: batches.get(last.id) ?? null,
          undoable: current?.id === last.id && current.phase === "processed",
        }
      : null,
    latest: Math.max(0, StateLogic.SpoilerLogic.latestWithResults(s)),
    how: waiverHow(view, phases),
    start: {
      phase: starts?.phase ?? null,
      name: startName,
      at: starts && starts.at !== null && (mark === null || starts.at <= mark) ? starts.at : null,
      phases: phases.filter((p) => !p.first).map((p) => ({ id: p.id, name: p.name })),
    },
  };
}

/** Who each seat is, by league (for faces and "you"): a team two people share (step A10 part 4b) is its first account's, except
 *  to `me` when they're on it. */
async function usersByLeague(leagueIds: string[], me: string | null = null): Promise<Map<string, Map<string, string>>> {
  const out = new Map<string, Map<string, string>>(leagueIds.map((id) => [id, new Map()]));
  if (!leagueIds.length) return out;
  const { rows } = await pool.query("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND player_id IS NOT NULL ORDER BY seat_slot, created_at", [leagueIds]);
  for (const r of rows) {
    const seats = out.get(r.league_id);
    if (seats && (!seats.has(r.player_id) || r.user_id === me)) seats.set(r.player_id, r.user_id);
  }
  return out;
}

/** The newest run's line in Recent changes per waiver week, still open to Undo. */
export async function runBatches(leagueIds: string[]): Promise<Map<string, string>> {
  if (!leagueIds.length) return new Map();
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (undo->>'periodId') undo->>'periodId' AS period, batch FROM league_changes
      WHERE league_id = ANY($1::uuid[]) AND kind = 'waivers' AND undo->>'type' = 'waivers' AND undone_at IS NULL AND undo_until > now()
      ORDER BY undo->>'periodId', created_at DESC`,
    [leagueIds]
  );
  return new Map(rows.map((r) => [r.period, r.batch]));
}

export async function waiversAdmin(scope: BackstageScope): Promise<{ games: WaiverAdminGame[] }> {
  const loaded = await load(scope);
  const ids = loaded.map((l) => l.game.leagueId);
  const [mark, users, batches] = await Promise.all([markOf(scope), usersByLeague(ids, scope.user.id), runBatches(ids)]);
  // Each game's phases (the rulebook it plays by, the season's read once): When waivers start's choices.
  const W = StateLogic.WaiverLogic;
  const season = loaded.some((l) => W.supported(l.state)) ? await seasonBlocks(scope.seasonId, mark ?? Infinity) : null;
  const phases = await Promise.all(loaded.map((l) => (season && W.supported(l.state) ? leaguePhases(pool, l.game.leagueId, scope.seasonId, season, mark ?? Infinity) : Promise.resolve([]))));
  const games: WaiverAdminGame[] = [];
  for (const [i, l] of loaded.entries()) {
    const g = waiverAdmin(l, scope.user.id, mark, users.get(l.game.leagueId) ?? new Map(), batches, phases[i]);
    if (g) games.push(g);
  }
  return { games };
}

export type WaiverAction =
  | { action: "window"; swaps: number | null; replace?: boolean }
  | { action: "preview" }
  | { action: "run" }
  | { action: "undo" }
  | { action: "feel"; feel: WaiverFeel }
  | { action: "set"; set: Record<string, unknown> }
  | { action: "claimView"; playerId: string }
  | { action: "claimFor"; playerId: string; dropId: string; addIds: string[] };

// Fine-tune's fields, and what each may be (WaiverLogic.updateSetting checks the values), and when waivers start: a later phase of
// the season the game plays by, or null for from the start (checked here, against its phases).
const WAIVER_FIELDS = ["replaceRule", "waiverWindows", "autoFill", "waiverProcessHours", "replenishOrderBy", "freeAgencyEnabled", "waiverStartPhase"];

/** A waiver write for one game you run: answers its batch in Recent changes (null when nothing changed), or the preview. */
export async function waiverWrite(scope: BackstageScope, leagueId: unknown, body: WaiverAction): Promise<Record<string, unknown>> {
  const game = gameIn(scope, leagueId);
  const id = game.leagueId;
  const user = scope.user.id;
  const batch = crypto.randomUUID();
  const W = StateLogic.WaiverLogic;

  if (body.action === "preview") {
    // Tier 2, with nothing private in it: how many picks are in, never what they are (claims stay private until they run).
    const state = await readyLeague(id, (await leagueStates([id])).get(id)!);
    const p = W.current(state);
    if (!p || p.phase !== "open") throw new HttpError(409, "Waivers aren't open");
    const rotation = W.rotation(state);
    return {
      claimsIn: p.claimsIn.length,
      of: rotation.length,
      fallback: W.autoFillOn(state),
      orderBy: state.settings.replenishOrderBy || "rolling",
      until: p.closesAt,
      shared: state.settings.ownershipMode === "shared",
    };
  }

  // Claim for them (step 7; classic's commissioner "Claim for"): someone who hasn't put picks in, helped over the phone.
  // Their week as they'd see it (their spots, who's free), never their claim; then one spot's picks sent for them, the
  // rest of their claim kept (waivers.js saveClaim { spot }). Only once you've seen the week's episode yourself.
  if (body.action === "claimView" || body.action === "claimFor") {
    const mark = await markOf(scope);
    const check = (s: LeagueState) => {
      const p = W.current(s);
      if (!p || p.phase !== "open") throw new HttpError(409, "Waivers aren't open");
      if (mark !== null && p.episode > mark) throw new HttpError(409, `Reveal Episode ${p.episode} first`);
      if (!W.rotation(s).includes(body.playerId)) throw new HttpError(404, "They aren't in this week's waivers");
    };
    if (body.action === "claimView") {
      const state = await readyLeague(id, (await leagueStates([id])).get(id)!);
      check(state);
      const users = (await usersByLeague([id], scope.user.id)).get(id) ?? new Map();
      const week = waiverWeek({ leagueId: id, name: game.name, gameType: game.gameType, gameName: game.gameName, yourRole: game.yourRole }, state, body.playerId, mark, (p) => users.get(p) ?? null, null);
      if (!week) throw new HttpError(409, "Waivers aren't open");
      return { week };
    }
    if (typeof body.dropId !== "string" || !Array.isArray(body.addIds)) throw new HttpError(400, "Choose who to drop and who to add");
    let name = "someone";
    await withLeagueLock(
      id,
      async (s, client) => {
        check(s);
        name = s.players.find((x) => x.id === body.playerId)?.name ?? name;
        const saved = await saveClaim(client, id, s, body.playerId, { spot: { dropId: body.dropId, addIds: body.addIds } }, user);
        if (saved.error) throw new HttpError(400, saved.error);
      },
      // Nobody's names: the picks are private until they run, theirs and whoever sent them.
      () => plainChange(user, "waivers", `Sent ${name}'s waiver pick`)
    );
    return { batch: null };
  }

  if (body.action === "window") {
    if (body.swaps !== null && !Number.isInteger(body.swaps)) throw new HttpError(400, "swaps must be a whole number, or null to turn the window off");
    const done: { before: WindowSnapshot | null; periodId?: string; trimmed: string[]; fresh: boolean } = { before: null, trimmed: [], fresh: false };
    const state = await withLeagueLock(
      id,
      async (s, client) => {
        if (!W.supported(s)) throw new HttpError(400, "This game doesn't use waivers");
        done.before = windowSnapshot(s);
        done.fresh = !currentWeek(s);
        const r = await openWindow(client, id, s, body.swaps, undefined, { replace: body.replace });
        if (r.error !== undefined) throw new HttpError(/processed/.test(r.error) ? 409 : 400, r.error);
        done.periodId = r.period.id;
        done.trimmed = r.trimmed;
      },
      (_b, after): ChangeSpec => {
        const p = W.periods(after).find((x) => x.id === done.periodId);
        const line = p && body.swaps !== null ? windowLine(after, p) : "";
        return { ...plainChange(user, "waivers", body.swaps === null ? "Turned the waiver window off" : `Opened a waiver window: ${line}`), batch };
      }
    );
    if (done.periodId) notifyWaiverWindow(id, state, done.before, done.periodId, done.trimmed, user);
    return { batch, fresh: done.fresh };
  }

  if (body.action === "run") {
    let periodId = "";
    await withLeagueLock(
      id,
      async (s, client) => {
        if (!W.enabled(s)) throw new HttpError(400, "This game doesn't use waivers");
        periodId = currentWeek(s)?.id ?? "";
        const refused = await processNow(client, id, s);
        if (refused) throw new HttpError(409, refused);
      },
      (_b, after): ChangeSpec => {
        const p = W.periods(after).find((x) => x.id === periodId);
        const moves = p?.run?.results.filter((r) => r.outcome === "got").length ?? 0;
        return {
          userId: user,
          kind: "waivers",
          tier: 2,
          text: `Ran waivers: ${moves} ${moves === 1 ? "move" : "moves"}`,
          batch,
          undo: { type: "waivers", periodId },
        };
      }
    );
    return { batch };
  }

  if (body.action === "undo") {
    // A run the hourly job made (no line of its own to undo): taken back here, and logged.
    await withLeagueLock(
      id,
      (s) => {
        const refused = undoRun(s);
        if (refused) throw new HttpError(409, refused);
      },
      { ...plainChange(user, "waivers", "Took back the last waiver run", 2), batch }
    );
    return { batch };
  }

  // Settings: a feel (the mock's Casual · Balanced · Competitive, applied on tap) or Fine-tune.
  gameIn(scope, leagueId, { commissioner: true });
  if (body.action === "feel" && !FEELS.includes(body.feel)) throw new HttpError(400, "feel must be casual, balanced or competitive");
  if (body.action === "set" && (!body.set || typeof body.set !== "object" || Object.keys(body.set).some((k) => !WAIVER_FIELDS.includes(k))))
    throw new HttpError(400, `set may change ${WAIVER_FIELDS.join(", ")}`);
  const feel = body.action === "feel" ? body.feel : null;
  const set = body.action === "set" ? body.set : {};
  const starting = "waiverStartPhase" in set;
  const startTo = typeof set.waiverStartPhase === "string" && set.waiverStartPhase ? set.waiverStartPhase : null;
  const phases = starting ? await leaguePhases(pool, id, scope.seasonId) : [];
  const startName = startTo ? phases.find((p) => p.id === startTo && !p.first)?.name : null;
  if (startTo && !startName) throw new HttpError(400, "Waivers start with a later phase of the season, or from the start");
  const label = feel
    ? `Waivers on ${feel[0].toUpperCase()}${feel.slice(1)}`
    : starting && Object.keys(set).length === 1
      ? startName
        ? `Waivers start when ${startName} starts`
        : "Waivers run from the start"
      : "Changed how waivers work";
  const schedule = starting ? (await seasonSchedules([scope.seasonId])).get(scope.seasonId) : undefined;
  let changed = false;
  await withLeagueLock(
    id,
    (s) => {
      if (!W.supported(s)) throw new HttpError(400, "This game doesn't use waivers");
      if (feel) {
        refused(W.writeRecommendation(s, feel), 409);
      } else for (const [k, v] of Object.entries(set)) refused(StateLogic.updateSettings(s, k, v));
      // Where their phase starts, recorded now (the season sync does after every result): the waiver clock, run after this
      // write, opens the window they start with when it's already in.
      if (starting) settleIn(s, phases, schedule);
    },
    (b, a) => {
      const spec = settingsSetChange(user, label, { kind: "settings", batch });
      const out = typeof spec === "function" ? spec(b, a) : spec;
      changed = !!out;
      return out;
    }
  );
  return { batch: changed ? batch : null, text: label };
}

// ---- the games you run, listed ----

/** A game on Games you run: what it's waiting on next, and who still has to. How it plays, and changing it, is its settings page's (game-board.ts). */
export interface GameSettings {
  leagueId: string;
  name: string;
  commissioner: boolean;
  /** From its start to its last episode (null: the season's end; `from` null while it waits for its stage of the season); `over` once that's in. */
  span: { from: number | null; to: number | null; over: boolean; phase: string | null };
  /** Its current episode's lineups or picks (null: it has neither, or that one's results are in). */
  lock: { episode: number; what: "lineups" | "picks"; closed: boolean; airsAt: string | null } | null;
  /** How many of whoever could haven't set theirs for it: never whoever's asking, their own strip says so. */
  missing: { kind: "lineup" | "pick"; n: number; of: number } | null;
  /** It has waivers, whose week can come due before the episode does. */
  waivers: boolean;
  /** It has a team to draft, and hasn't. */
  toDraft: boolean;
  /** Frozen for the season. */
  frozen: boolean;
}

export async function gameSettings(scope: BackstageScope): Promise<{ games: GameSettings[] }> {
  const ids = scope.games.map((g) => g.leagueId);
  const [loaded, schedules, mark, users, season] = await Promise.all([load(scope), seasonSchedules([scope.seasonId]), markOf(scope), usersByLeague(ids, scope.user.id), seasonBlocks(scope.seasonId, Infinity)]);
  const schedule = schedules.get(scope.seasonId);
  const phases = await Promise.all(loaded.map((l) => (StateLogic.startPhase(l.state) ? leaguePhases(pool, l.game.leagueId, scope.seasonId, season, mark ?? Infinity) : Promise.resolve([]))));
  return {
    games: loaded.map((l, i): GameSettings => {
      const s = l.state;
      const span = spanOf(s, schedule, phases[i]);
      const lock = lockOf(s);
      const missing = missingOf(s, mark, users.get(l.game.leagueId) ?? new Map(), scope.user.id);
      const type = StateLogic.getLeagueType(s);
      return {
        leagueId: l.game.leagueId,
        name: l.game.name,
        commissioner: l.commissioner,
        span: { from: span.from, to: span.to, over: span.over, phase: span.phase?.name ?? null },
        lock: lock && { episode: lock.episode, what: lock.what, closed: lock.closed, airsAt: lock.airsAt },
        missing: missing && { kind: missing.kind, n: missing.people.length, of: missing.of },
        waivers: StateLogic.WaiverLogic.supported(s),
        toDraft: !!type.hasRoster && !type.hasActiveRoster && !StateLogic.DraftLogic.isStarted(s),
        frozen: StateLogic.GhostLogic.lockedDown(s),
      };
    }),
  };
}

/**
 * Lock it down (step 15 part 4; the mock's settings.js "Competitive mode"): on or off for every game you run here as a
 * Commissioner, in one batch with Undo, a line each in Recent changes for the whole couch to see.
 */
export async function lockDownWrite(scope: BackstageScope, on: unknown): Promise<{ batch: string | null; games: number }> {
  if (typeof on !== "boolean") throw new HttpError(400, "lockDown must be true or false");
  const mine = ownedBy(scope);
  if (!mine.length) throw new HttpError(403, "Only a Commissioner changes this");
  const batch = crypto.randomUUID();
  let changed = 0;
  for (const game of mine) {
    await withLeagueLock(
      game.leagueId,
      (s) => refused(StateLogic.updateSettings(s, "lockedDown", on)),
      (b, a) => {
        const spec = settingsSetChange(scope.user.id, on ? "Froze it for the season: nobody new, and nothing changes" : "Unfroze it: settings and joining are open again", { batch });
        const out = typeof spec === "function" ? spec(b, a) : spec;
        if (out) changed++;
        return out;
      }
    );
  }
  return { batch: changed ? batch : null, games: changed };
}

/** The games here that are theirs to freeze: every one they run. */
const ownedBy = (scope: BackstageScope) => scope.games.filter((g) => g.yourRole === "commissioner" || isSuperAdminUser(scope.user));

/** Whether any of these games is locked down: Make it ours and the couch's rules are frozen while one is. */
export async function anyLockedDown(leagueIds: string[]): Promise<boolean> {
  const states = await leagueStates(leagueIds);
  return leagueIds.some((id) => {
    const s = states.get(id) as LeagueState | undefined;
    return !!s && StateLogic.GhostLogic.lockedDown(s);
  });
}

// ---- Scoring rules: the read side ----

export interface GameRules {
  leagueId: string;
  name: string;
  gameName: string;
  gameType: string;
  /** Weekly Lineup's points, grouped as How it works groups them. */
  points: PointGroup[] | null;
  /** The other games, in plain words. */
  lines: string[];
}

export interface ScoringRules {
  /** "ZT Survivor 51" (a rulebook row) or the show's format ("Survivor"). */
  rulebook: { name: string; season: boolean; following: number };
  games: GameRules[];
  /** Make it ours (step 6b part 3): following the season's rulebook or the couch's own copy, and the copy's choices. */
  ours: OurRules;
  /** A game here is locked down (step 15 part 4): the rules are frozen for the season, nothing on this page changes. */
  frozen: boolean;
  /** How many games here Freeze for the season would freeze: every one they run. 0: it isn't theirs to. */
  freezes: number;
}

export async function scoringRules(scope: BackstageScope): Promise<ScoringRules> {
  const loaded = await load(scope);
  const mark = await markOf(scope);
  let rulebook: ScoringRules["rulebook"] | null = null;
  const games: GameRules[] = [];
  for (const l of loaded) {
    const seat = await seatOf(scope.user.id, l.game.leagueId);
    const view = StateLogic.GhostLogic.viewFor(l.state, seat, mark);
    const format = StateLogic.formatOf(view);
    const row = await rulebookForLeague(pool, { leagueId: l.game.leagueId, settings: l.state.settings });
    if (!rulebook) {
      const line = row ? await lineage(pool, row.id) : null;
      rulebook = row
        ? { name: row.name, season: true, following: line?.following ?? 1 }
        : { name: format.name.replace(/^The /, ""), season: false, following: 0 };
    }
    // The rulebook as it stood at your episode: a show change from a later one isn't on the page yet.
    const book = row?.blocks ? { blocks: blocksAt(row.blocks, await inForceEdits(pool, row.id), mark ?? Infinity), aliases: row.aliases } : rulebookFor(format.id, format.data);
    const weekly = StateLogic.piecesOf(l.state).scores === "moments";
    games.push({
      leagueId: l.game.leagueId,
      name: l.game.name,
      gameName: l.game.gameName,
      gameType: l.game.gameType,
      points: weekly
        ? pointGroups(book.blocks, {
            compiled: format.data,
            aliases: book.aliases,
            points: l.state.settings.eventPoints,
            ownership: l.state.settings.ownershipMode,
            seen: mark ?? Infinity,
          })
        : null,
      lines: weekly ? [] : gameRules(view),
    });
  }
  return {
    rulebook: rulebook ?? { name: "this show", season: false, following: 0 },
    games,
    ours: await ourRules(scope),
    frozen: loaded.some((l) => StateLogic.GhostLogic.lockedDown(l.state)),
    freezes: ownedBy(scope).length,
  };
}

/** Who hasn't set this episode's lineup or pick, and who each could put in it, for whoever runs the game to set for them (Settings Round 3b, A16's 166): never anybody's move itself. */
export interface MissingMoves {
  episode: number;
  epId: string;
  kind: "lineup" | "pick";
  starters: number;
  /** How many could: the people `people` is some of (never whoever's asking). */
  of: number;
  /** Whoever anybody here could choose, by id. */
  faces: Record<string, { name: string; photo: string | null }>;
  people: { playerId: string; userId: string | null; name: string; options: string[] }[];
}
/** Only before it airs, only people (not bots or empty seats), and only when whoever's asking has seen what comes before it (their choices would say who's gone). */
export function missingOf(s: LeagueState, seen: number | null, users: Map<string, string>, me: string): MissingMoves | null {
  const pieces = StateLogic.piecesOf(s);
  const lineup = !!pieces.hasActiveRoster;
  const pick = !lineup && !!pieces.hasWeeklyPicks;
  if (!lineup && !pick) return null;
  const ep = StateLogic.currentEpisode(s);
  if (!ep || StateLogic.closedForPlay(ep) || StateLogic.episodeHasResults(ep)) return null;
  if (seen !== null && seen !== Infinity && seen < ep.number - 1) return null;
  const view = StateLogic.GhostLogic.viewFor(s, null, seen);
  // Not whoever's asking: their own is their strip's move (the check's fix: the count matched the rows).
  const others = view.players.filter((p) => !p.automated && !p.disabled && users.has(p.id) && users.get(p.id) !== me);
  const people = others
    .filter((p) => !StateLogic.GhostLogic.movedFor(view, p.id, ep.id))
    .map((p) => {
      const options = lineup
        ? view.castaways.filter((c) => c.status === "active" && (c.ownerIds ?? []).includes(p.id)).map((c) => c.id)
        : (StateLogic.PickEmLogic as unknown as { eligibility: (s: LeagueState, e: string, p: string) => { available: string[] } }).eligibility(view, ep.id, p.id).available;
      return { playerId: p.id, userId: users.get(p.id) ?? null, name: p.name, options };
    })
    .filter((x) => x.options.length > 0);
  if (!people.length) return null;
  const named = new Set(people.flatMap((p) => p.options));
  return {
    episode: ep.number,
    epId: ep.id,
    kind: lineup ? "lineup" : "pick",
    starters: lineup ? StateLogic.ActiveRosterLogic.activeSlots(s) : 1,
    of: others.length,
    faces: Object.fromEntries(view.castaways.filter((c) => named.has(c.id)).map((c) => [c.id, { name: c.name, photo: publicMediaSrc(c.photoUrl) }])),
    people,
  };
}

/** What a game does when the show springs a new moment mid-season (Settings Round 3b, A17), and each it's gained: from when it counts here, and how a vote stands. */
export interface NewMoments {
  rule: "start" | "next" | "vote";
  rec: "start" | "next";
  added: { id: string; name: string; points: number; from: number; rule: "next" | "vote"; closes: string | null; settled: AddedMoment["settled"] | null; tally: { start: number; next: number; of: number; tie: boolean } | null }[];
}
/** Only a game scored by the rulebook's moments. */
export function momentsOf(s: LeagueState, rec: "start" | "next", tallies: Map<string, { start: number; next: number; of: number; tie: boolean }>, told: number): NewMoments | null {
  if (!s.settings.rulebook || StateLogic.gameOf(s).score.by !== "moments") return null;
  const set = s.settings.newMoments === "start" || s.settings.newMoments === "next" || s.settings.newMoments === "vote";
  // (One a later change to the show brought isn't there yet for whoever runs it and hasn't got there.)
  const later = new Set(untoldMoments(s.settings.rulebook.data, told));
  const added = Object.entries(s.settings.momentsFrom ?? {})
    .filter(([id]) => !later.has(id))
    .map(([id, m]) => ({ id, name: m.name, points: StateLogic.ActiveRosterLogic.pointsFor(s, id), from: m.from, rule: m.rule, closes: m.closes, settled: m.settled ?? null, tally: tallies.get(id) ?? null }))
    .sort((a, b) => b.from - a.from || a.name.localeCompare(b.name));
  return { rule: set ? s.settings.newMoments! : rec, rec, added };
}

/** Settings Round 3b (A17): what the game does when the show springs a new moment mid-season: from the start, from the next episode, or the players vote. */
export async function newMomentsWrite(scope: BackstageScope, leagueId: unknown, rule: unknown): Promise<{ batch: string | null }> {
  const game = gameIn(scope, leagueId, { commissioner: true });
  const batch = crypto.randomUUID();
  const said = { start: "count from the start", next: "count from the next episode", vote: "go to the players’ vote" }[String(rule)];
  let changed = false;
  await withLeagueLock(
    game.leagueId,
    async (s) => {
      if (StateLogic.GhostLogic.lockedDown(s)) throw new HttpError(409, FROZEN);
      await applySettings(s, { newMoments: rule }, { seasonId: scope.seasonId, schedule: undefined, phases: [] });
    },
    (b, a) => {
      const spec = settingsSetChange(scope.user.id, `New twists ${said}`, { batch });
      const out = typeof spec === "function" ? spec(b, a) : spec;
      changed = !!out;
      return out;
    }
  );
  return { batch: changed ? batch : null };
}

/**
 * Settings Round 3b (A17): a moment the game gained mid-season counted from the start, or from the episode it was recorded from, by
 * whoever runs the game's Commissioner (a tie in the players' vote waits for one; until a vote's decided it can be called early).
 * Saved with Undo (settings.momentsFrom is a setting: settingsSetChange) and a line everyone reads.
 */
export async function momentWrite(scope: BackstageScope, leagueId: unknown, body: unknown): Promise<{ batch: string }> {
  const game = gameIn(scope, leagueId, { commissioner: true });
  const b = (body ?? {}) as { id?: unknown; to?: unknown };
  if (typeof b.id !== "string" || (b.to !== "start" && b.to !== "next")) throw new HttpError(400, "moment: { id, to: start | next }");
  const batch = crypto.randomUUID();
  let text = "";
  await withLeagueLock(
    game.leagueId,
    (s) => {
      if (StateLogic.GhostLogic.lockedDown(s)) throw new HttpError(409, FROZEN);
      const m = s.settings.momentsFrom?.[b.id as string];
      if (!m) throw new HttpError(404, "That moment isn't one this game gained mid-season");
      s.settings.momentsFrom = { ...s.settings.momentsFrom, [b.id as string]: { ...m, settled: { to: b.to as "start" | "next", by: "runner", at: new Date().toISOString() } } };
      text = b.to === "start" ? `Counted "${m.name}" from the start` : `Counted "${m.name}" from Episode ${m.from}`;
    },
    (before: LeagueState, after: LeagueState) => (settingsSetChange(scope.user.id, text, { batch, kind: "rules.moment" }) as (b: LeagueState, a: LeagueState) => ChangeSpec | null)(before, after)
  );
  return { batch };
}
