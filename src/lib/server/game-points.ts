import crypto from "crypto";
import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { pointGroups } from "@/lib/game/formats/rulebook-describe.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import type { StatsBook } from "@/lib/game/cast-stats";
import { SET_NAMES } from "@/lib/game/board-points";
import type { BoardPoints } from "@/lib/game/game-board";
import * as Spec from "@/lib/game/game-spec/index.js";
import { momentPoints } from "@/lib/game/points-glance";
import { scoringPage, setOn, type PointsChanged, type ScoringRead } from "@/lib/game/scoring-page";
import { anythingScores, applyPoints, effectOf, pointChanges, standingsOf } from "@/lib/game/scoring-sets";
import { savedLine } from "@/lib/game/scoring-words";
import { LEAST, MOST, type PointsBase, type PointsDraft, type PointsEffect, type SavedPoints, type SetKey, type SetSaid } from "@/lib/game/scoring-worth";
import type { LeagueState } from "@/lib/game/types";
import { inForceEdits, rulebookForLeague } from "@db/rulebooks.js";
import { untoldMoments } from "@/lib/game/formats/told.js";
import type { SessionUser } from "./auth-helpers";
import { FROZEN } from "./game-set";
import type { SettingsSetUndo } from "./change-log";
import { pool, withLeagueLock, HttpError } from "./db";
import { EVERYTHING } from "./guard";
import { readyLeague } from "./league-read";
import { leagueState } from "./league-states";
import { leagueShow, savedSets, saveSet, type SavedSet } from "./point-sets";
import { PERSON_NAME_SQL } from "./person-name";
import { notifyPointsBack, notifyPointsChanged } from "./push-events";
import { seatMark } from "./seat-mark";
import { TELL_HOLD_MS } from "./start-spec";

// A game's points, for its Scoring page (docs/design-round/scoring-spec.md): read at one person's mark (release 1), and changed by whoever
// runs the game (release 2). A change is written once, in the game alone: only the numbers that aren't the show's (scoring-sets.ts
// settingsFor), a line in Recent changes with its Undo, and everybody in the game told after the toast's Undo has gone, each in their own
// numbers (push-events.ts notifyPointsChanged). The engine keeps one number a moment, so every episode counts again: what that would do
// is worked out the same way, on a copy, before anybody saves.

type Seat = { user: SessionUser; seat: string | null };
interface Loaded {
  state: LeagueState;
  /** The last episode whoever's reading has seen (EVERYTHING: all of them). */
  mark: number;
  book: (state: LeagueState, mark: number) => { format: ReturnType<typeof StateLogic.formatOf>; book: StatsBook & { blocks: Parameters<typeof blocksAt>[0]; aliases?: Record<string, string> | null } };
}

/** A game scored by moments, ready to read, with its rules as they stood at any mark; null for one scored another way. */
async function load(leagueId: string, who: Seat): Promise<Loaded | null> {
  const raw = await leagueState(leagueId);
  if (!raw) throw new HttpError(404, "League not found");
  const state = await readyLeague(leagueId, raw);
  if (StateLogic.piecesOf(state).scores !== "moments") return null;
  const [mark, book] = await Promise.all([seatMark(who.user.id, leagueId, state, who.seat), booksOf(leagueId, state)]);
  return { state, mark, book };
}
async function booksOf(leagueId: string, state: LeagueState): Promise<Loaded["book"]> {
  const row = await rulebookForLeague(pool, { leagueId, settings: state.settings });
  const edits = row?.blocks ? await inForceEdits(pool, row.id) : [];
  return (s, mark) => {
    const format = StateLogic.formatOf(s);
    return { format, book: row?.blocks ? { blocks: blocksAt(row.blocks, edits, mark === EVERYTHING ? Infinity : mark), aliases: row.aliases } : rulebookFor(format.id, format.data) } as ReturnType<Loaded["book"]>;
  };
}
/** What a game scored by moments pays for, at a glance, as whoever has seen through `mark` may know it, and which of the show's sets of points it's on: its settings' block (game-board.ts).
 *  `view`: their copy. */
export async function pointsGlance(leagueId: string, state: LeagueState, view: LeagueState, mark: number): Promise<BoardPoints | null> {
  const { groups, book } = groupsAt({ state, mark, book: await booksOf(leagueId, state) }, view, mark);
  const counted = Spec.onlyAt(StateLogic.gameOf(view)) as string[] | undefined;
  const items = groups.flatMap((g) => g.items).filter((i) => !counted || counted.includes(i.id));
  const defaults = StateLogic.defaultEventPoints(view);
  const worth = (id: string) => StateLogic.ActiveRosterLogic.pointsFor(view, id);
  const said = momentPoints(counted ? groups.map((g) => ({ ...g, items: g.items.filter((i) => counted.includes(i.id)) })) : groups, book.blocks, worth, (id) => defaults[id] ?? worth(id));
  if (!said) return null;
  // (A game where each thing's worth one has no numbers, so no set of them.)
  if ((StateLogic.gameOf(view) as { score: { hits?: unknown } }).score.hits !== undefined) return { ...said, name: null };
  const set = setOn(view.settings.pointsSet, items.map((i) => ({ points: worth(i.id), ...(defaults[i.id] !== undefined && defaults[i.id] !== worth(i.id) ? { was: defaults[i.id] } : {}) })));
  return { ...said, set, name: set.startsWith("saved:") ? view.settings.pointsSet!.name! : SET_NAMES[set as keyof typeof SET_NAMES] };
}
const viewAt = (s: LeagueState, seat: string | null, mark: number) => StateLogic.spanView(StateLogic.GhostLogic.viewFor(s, seat, mark === EVERYTHING ? null : mark)) as LeagueState;
/** The things a reader's page lists, in the show's own words, as their rules stood at `mark` (one the show added later isn't there yet). */
function groupsAt(l: Loaded, view: LeagueState, mark: number) {
  const { format, book } = l.book(view, mark);
  const groups = pointGroups(book.blocks, { compiled: format.data, aliases: book.aliases, points: view.settings.eventPoints, ownership: view.settings.ownershipMode, seen: mark === EVERYTHING ? Infinity : mark, names: true });
  return { groups, book };
}
function readOf(l: Loaded, state: LeagueState, seat: string | null): { view: LeagueState; read: ScoringRead } {
  const view = viewAt(state, seat, l.mark);
  const { groups, book } = groupsAt(l, view, l.mark);
  return { view, read: scoringPage(view, seat, groups, book) };
}
/** The game with other numbers in it, on a copy. */
function drafted(state: LeagueState, draft: PointsDraft, saved: SavedPoints | null): LeagueState {
  const next = structuredClone(state);
  const problem = applyPoints(next, draft, saved);
  if (problem) throw new HttpError(400, problem);
  return next;
}

// ---------- reading ----------

/** The page: what everything's worth, who's done it, your episodes, and what whoever runs it last changed (null: not scored by moments). */
export async function gamePoints(leagueId: string, who: Seat, runs: boolean): Promise<ScoringRead | null> {
  const l = await load(leagueId, who);
  if (!l) return null;
  const { view, read } = readOf(l, l.state, who.seat);
  const changed = await lastChange(leagueId, l, view, read, who, runs);
  return { ...read, ...(StateLogic.gameOver(view) ? { over: true as const } : {}), ...(changed ? { changed } : {}) };
}

/** How long the page says the points were changed: as long as somebody who watches a week late would want it. */
const SAID_DAYS = 14;
interface ChangeRow {
  batch: string;
  who: string | null;
  user_id: string | null;
  at: Date;
  undo: SettingsSetUndo | null;
  undo_until: Date | null;
}
/** The last time somebody changed them: who, what each was, and what your season was before it. Never a number anybody's been told moved
 *  without it saying so. */
async function lastChange(leagueId: string, l: Loaded, view: LeagueState, read: ScoringRead, who: Seat, runs: boolean): Promise<PointsChanged | null> {
  const { rows } = await pool.query<ChangeRow>(
    `SELECT c.batch, c.user_id, ${PERSON_NAME_SQL("u")} AS who, c.created_at AS at, c.undo, c.undo_until FROM league_changes c LEFT JOIN "user" u ON u.id = c.user_id
      WHERE c.league_id = $1 AND c.kind = 'rules.points' AND c.undone_at IS NULL AND c.created_at > now() - make_interval(days => $2) ORDER BY c.created_at DESC LIMIT 1`,
    [leagueId, SAID_DAYS]
  );
  const r = rows[0];
  if (r?.undo?.type !== "settingsSet" || !("eventPoints" in r.undo.before)) return null;
  const before = structuredClone(l.state);
  restore(before, r.undo.before);
  const old = viewAt(before, who.seat, l.mark);
  const said = new Set(read.moments.map((m) => m.id));
  const things = pointChanges(old, view).filter((x) => said.has(x.id));
  if (!things.length) return null;
  const mine = (v: LeagueState) => (who.seat ? standingsOf(v).get(who.seat)?.total : undefined);
  const [was, now] = [mine(old), mine(view)];
  return {
    who: r.user_id === who.user.id ? null : (r.who ?? "Somebody"),
    at: r.at.toISOString(),
    things,
    ...(was !== undefined && now !== undefined && read.through > 0 ? { total: { was, now } } : {}),
    ...(runs && r.undo_until && r.undo_until.getTime() > Date.now() ? { undo: r.batch } : {}),
  };
}
/** Settings as an Undo has them (league-changes.ts does the same for a line taken back from Recent changes). */
function restore(state: LeagueState, before: Record<string, unknown>) {
  const settings = state.settings as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(before)) {
    if (v === null) delete settings[k];
    else settings[k] = v;
  }
  StateLogic.syncGame(state);
}

// ---------- changing ----------

export interface PointsAsk {
  set?: unknown;
  points?: unknown;
}
/** What was asked, checked: a set we know (a saved one belongs to the game's couch and show) and numbers the page could have made. */
async function draftOf(leagueId: string, user: SessionUser, state: LeagueState, ask: PointsAsk): Promise<{ draft: PointsDraft; saved: SavedPoints | null }> {
  const set = typeof ask.set === "string" ? ask.set : null;
  let saved: SavedPoints | null = null;
  if (set?.startsWith("saved:")) {
    saved = (await savedSets(await leagueShow(leagueId), user.id)).find((x) => x.id === set.slice(6)) ?? null;
    if (!saved) throw new HttpError(404, "Those saved points are gone");
  } else if (set !== null && !["show", "nominus", "clear"].includes(set)) throw new HttpError(400, "Pick which points to use");
  const known = new Set(Object.keys(StateLogic.defaultEventPoints(state)));
  const points: Record<string, number> = {};
  for (const [id, v] of Object.entries(ask.points && typeof ask.points === "object" ? (ask.points as Record<string, unknown>) : {})) {
    if (!known.has(id)) throw new HttpError(400, "That isn’t something this game scores");
    if (typeof v !== "number" || !Number.isFinite(v) || v < LEAST || v > MOST) throw new HttpError(400, `Between ${LEAST} and ${MOST} points`);
    points[id] = StateLogic.roundPoints(v);
  }
  return { draft: { set: set as SetKey | null, points }, saved };
}
/** Why nobody can change these now, or null. */
function closed(state: LeagueState): string | null {
  if (StateLogic.GhostLogic.lockedDown(state)) return FROZEN;
  if (state.settings.archivedAt || StateLogic.gameOver(state)) return "These points can’t be changed any more";
  if ((StateLogic.gameOf(state) as { score: { hits?: unknown } }).score.hits !== undefined) return "Everything’s worth one here";
  return null;
}
async function changeable(leagueId: string, who: Seat): Promise<Loaded> {
  const l = await load(leagueId, who);
  if (!l) throw new HttpError(400, "This game isn’t scored by what people do");
  return l;
}

/** What a draft would do, as whoever's changing it would see it: at their own mark, so it tells them nothing they haven't watched. */
export async function pointsPreview(leagueId: string, who: Seat, ask: PointsAsk): Promise<PointsEffect> {
  const l = await changeable(leagueId, who);
  const { draft, saved } = await draftOf(leagueId, who.user, l.state, ask);
  const [was, now] = [readOf(l, l.state, who.seat), readOf(l, drafted(l.state, draft, saved), who.seat)];
  return effectOf(was.view, now.view, who.seat, { before: was.read.receipts, after: now.read.receipts });
}

/** Where a set would put whoever's looking, and how much of what happens it counts. */
export interface PointsSetSaid {
  /** "own": the game's as they stand. */
  key: SetKey | "own";
  counts: number;
  place?: number;
  total?: number;
}
export interface PointsSets {
  sets: PointsSetSaid[];
  saved: SavedSet[];
}
/** The sets to pick from, each with what it'd do to them; the saved ones are the couch's, for this show. */
export async function pointsSets(leagueId: string, who: Seat): Promise<PointsSets> {
  const l = await changeable(leagueId, who);
  const saved = await savedSets(await leagueShow(leagueId), who.user.id);
  const say = (key: SetKey | "own", state: LeagueState): PointsSetSaid => {
    const view = viewAt(state, who.seat, l.mark);
    const { groups } = groupsAt(l, view, l.mark);
    const counts = groups.flatMap((g) => g.items).filter((i) => StateLogic.ActiveRosterLogic.pointsFor(view, i.id) !== 0).length;
    const mine = who.seat && StateLogic.SpoilerLogic.latestWithResults(view) > 0 ? standingsOf(view).get(who.seat) : undefined;
    return { key, counts, ...(mine ? { place: mine.place, ...(mine.total !== undefined ? { total: mine.total } : {}) } : {}) };
  };
  return {
    sets: [say("own", l.state), ...(["show", "nominus"] as const).map((k) => say(k, drafted(l.state, { set: k, points: {} }, null))), ...saved.map((x) => say(`saved:${x.id}`, drafted(l.state, { set: `saved:${x.id}`, points: {} }, x)))],
    saved,
  };
}

/**
 * Saves a draft in the game, and with a name too when one's given (a new one, or its maker's own changed: point-sets.ts). One batch in
 * Recent changes with its Undo, open till the next episode airs; everybody else in the game is told once the toast's Undo has gone.
 */
export async function pointsSave(leagueId: string, who: Seat, ask: PointsAsk & { name?: unknown; into?: unknown }): Promise<{ batch: string | null; named: string | null }> {
  const l = await changeable(leagueId, who);
  const { draft, saved } = await draftOf(leagueId, who.user, l.state, ask);
  const check = (s: LeagueState) => {
    const problem = closed(s);
    if (problem) throw new HttpError(409, problem);
  };
  check(l.state);
  const next = drafted(l.state, draft, saved);
  if (!anythingScores(next)) throw new HttpError(400, "Count at least one thing");
  // With a name: kept first, so the game can say whose points it's on; a name that's refused changes nothing.
  let kept = saved;
  if (ask.name !== undefined || ask.into !== undefined) {
    const show = StateLogic.defaultEventPoints(next);
    const all = Object.fromEntries(Object.keys(show).map((id) => [id, next.settings.eventPoints?.[id] ?? show[id]]));
    kept = await saveSet(await leagueShow(leagueId), who.user.id, { name: ask.name, into: ask.into, base: next.settings.pointsSet?.base ?? "show", points: all });
  }
  const batch = crypto.randomUUID();
  let changed: { before: LeagueState; after: LeagueState } | null = null;
  await withLeagueLock(
    leagueId,
    (s) => {
      check(s);
      // As it was asked, on the game as it is now; then, kept with a name, it's that name's exactly.
      let problem = applyPoints(s, draft, saved);
      if (!problem && kept && kept !== saved) problem = applyPoints(s, { set: `saved:${kept.id}`, points: {} }, kept);
      if (problem) throw new HttpError(400, problem);
    },
    (b, a) => {
      const same = (k: "eventPoints" | "pointsSet") => JSON.stringify(b.settings[k] ?? null) === JSON.stringify(a.settings[k] ?? null);
      if (same("eventPoints") && same("pointsSet")) return null;
      const things = pointChanges(b, a);
      // Nothing's worth anything else (a name for the points it had): saved, with nothing to tell or take back.
      if (!things.length) return null;
      changed = { before: b, after: a };
      // Recent changes is everybody's: what a later change to the show brought isn't counted in it, and where that's all it was, the line is that episode's.
      const rules = a.settings.rulebook?.data as { told?: { from: number }[] } | undefined;
      const later = new Set(untoldMoments(rules, 1));
      const known = things.filter((x) => !later.has(x.id));
      const pick = (s: LeagueState) => ({ eventPoints: s.settings.eventPoints ?? null, pointsSet: s.settings.pointsSet ?? null });
      return {
        userId: who.user.id,
        kind: "rules.points",
        tier: 2,
        text: savedLine({ set: said(draft, a), things: (known.length ? known : things).length, scored: a.episodes.some((e) => StateLogic.episodeHasResults(e)) }),
        batch,
        ...(known.length ? {} : { episode: rules!.told!.find((t) => things.some((x) => !untoldMoments(rules, t.from).includes(x.id)))?.from ?? null }),
        detail: { fields: ["eventPoints"] },
        undo: { type: "settingsSet", before: pick(b), after: pick(a) },
      };
    }
  );
  if (changed) {
    const { before, after } = changed as { before: LeagueState; after: LeagueState };
    notifyPointsChanged({ leagueId, batch, actor: who.user.id, before, after, set: said(draft, after), wordsAt: wordsAt(leagueId, after), hold: { ms: TELL_HOLD_MS, still: async () => !(await undone(batch)) } });
  }
  return { batch: changed ? batch : null, named: kept && kept !== saved ? kept.name : null };
}
/** What it was, to say: the name they're on, or the set they went to when nothing else was changed with it. */
const said = (draft: PointsDraft, after: LeagueState): SetSaid => {
  const name = after.settings.pointsSet?.name;
  if (name) return { name };
  return draft.set !== null && !draft.set.startsWith("saved:") && (draft.set === "clear" || !Object.keys(draft.points).length) ? { to: draft.set as PointsBase } : null;
};
const undone = async (batch: string) => (await pool.query("SELECT 1 FROM league_changes WHERE batch = $1 AND undone_at IS NOT NULL", [batch])).rows.length > 0;
/** What a thing is called for somebody at `mark`, and undefined for one the show hadn't yet as far as they've seen. */
function wordsAt(leagueId: string, state: LeagueState) {
  let book: Promise<Loaded["book"]> | null = null;
  return async (mark: number): Promise<Map<string, string>> => {
    const l: Loaded = { state, mark, book: await (book ??= booksOf(leagueId, state)) };
    return new Map(groupsAt(l, state, mark).groups.flatMap((g) => g.items.map((i) => [i.id, i.label] as const)));
  };
}

/** Takes a change back, from the toast or the page: its Commissioner's, while it's open and nothing's been changed since. */
export async function pointsUndo(leagueId: string, user: SessionUser, batch: unknown): Promise<void> {
  if (typeof batch !== "string" || !/^[0-9a-f-]{36}$/i.test(batch)) throw new HttpError(400, "Which change?");
  const { rows } = await pool.query<{ id: string; undo: SettingsSetUndo | null; undo_until: Date | null; undone_at: Date | null }>("SELECT id, undo, undo_until, undone_at FROM league_changes WHERE league_id = $1 AND batch = $2 AND kind = 'rules.points'", [leagueId, batch]);
  const r = rows[0];
  if (r?.undo?.type !== "settingsSet") throw new HttpError(404, "That change isn’t here");
  if (r.undone_at) throw new HttpError(409, "That’s already been undone");
  if (!r.undo_until || r.undo_until.getTime() <= Date.now()) throw new HttpError(409, "It’s too late to undo that: the next episode has aired");
  const undo = r.undo;
  await withLeagueLock(leagueId, async (s, client) => {
    if (StateLogic.GhostLogic.lockedDown(s)) throw new HttpError(409, FROZEN);
    const settings = s.settings as unknown as Record<string, unknown>;
    if (Object.keys(undo.after).some((k) => JSON.stringify(settings[k] ?? null) !== JSON.stringify(undo.after[k]))) throw new HttpError(409, "The points have been changed since");
    restore(s, undo.before);
    const { rowCount } = await client.query("UPDATE league_changes SET undone_at = now(), undone_by = $2 WHERE id = $1 AND undone_at IS NULL", [r.id, user.id]);
    if (!rowCount) throw new HttpError(409, "That’s already been undone");
  });
  notifyPointsBack({ leagueId, batch });
}
