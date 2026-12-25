import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";
import { isReturn } from "./stints.js";

// One accepted season decision (db/migrations/0019) applied to, or taken off, a league's state. Pure, so the
// classic sync (src/lib/server/season-decisions.ts, which keeps the ledger) and the new design's stats
// (cast-stats.ts, which builds a season's facts from its decisions alone) apply a result the same way.

export interface DecisionRow {
  id: string;
  episode_number: number;
  post_merge: boolean;
  /** `noexit`: nobody went home in the episode (step 6c; no castaway, castaway_name ''). */
  kind: "elimination" | "event" | "exiled" | "role" | "group" | "noexit" | "prop" | "holding";
  castaway_name: string;
  method: string;
  event_type: string;
  /** A finalist elimination's jury votes received (0036), when research found them. */
  jury_votes: number | null;
  /** An event's count (0106: 3 home runs), when research reported one. NUMERIC, so text. */
  units: string | null;
  applied: { castawayName?: string; method?: string; eventType?: string } | null;
  decided_at: Date;
  /** When the season first had it: its place in the season's order (a night's exits in the order they came). */
  created_at?: Date;
}

export interface LedgerDetail {
  episodeNumber: number;
  castawayId: string;
  kind: DecisionRow["kind"];
  eventType?: string;
  eventId?: string;
  /** The league already had this result, so undoing the decision leaves it alone. */
  preexisting?: boolean;
  /** It put someone who'd left back in the game (docs/PLAN-returns.md). */
  returned?: true;
}

/** What applying a decision reads of it (the ledger's id and when it was decided aside). */
export type DecisionFact = Omit<DecisionRow, "id" | "decided_at" | "created_at">;

/** The season's cast rows, for resolving staged names through each league's link (findSeasonCastaway). */
export type CastRef = { id: string; name: string }[];

export const unitsOf = (d: DecisionFact): number | null => (d.units != null ? Number(d.units) : null);

export function applyDecision(state: LeagueState, d: DecisionFact, cast: CastRef): { detail?: LedgerDetail; skip?: string } {
  if (d.kind === "noexit") {
    // Nobody went home: the episode has results with no one out (EpisodeLogic.hasResults reads the mark).
    const n = d.episode_number;
    const ep = StateLogic.ensureEpisodeNumber(state, n, d.post_merge);
    const detail: LedgerDetail = { episodeNumber: n, castawayId: "", kind: "noexit" };
    if (ep.noExit) return { detail: { ...detail, preexisting: true } };
    StateLogic.setNoExit(state, ep.id, true);
    return { detail };
  }
  const name = d.applied?.castawayName || d.castaway_name;
  // By the season cast link first (docs/PLAN-universal-season-cast.md, piece 7); the loose name match
  // only for a league not linked yet.
  const { castaway, ambiguous } = StateLogic.Core.findSeasonCastaway(state, name, cast);
  if (!castaway) return { skip: ambiguous ? `matches more than one castaway (${ambiguous.join(", ")})` : "not in this league's cast" };

  const ep = StateLogic.ensureEpisodeNumber(state, d.episode_number, d.post_merge);
  const base = { episodeNumber: d.episode_number, castawayId: castaway.id, kind: d.kind };

  if (d.kind === "elimination") {
    const method = d.applied?.method || d.method;
    const ev = (ep.events || []).find((e) => e.castawayId === castaway.id);
    if (ev) {
      // Already there (entered by hand, say): still take a jury count it doesn't have yet.
      if (ev.juryVotes == null && d.jury_votes != null) StateLogic.setJuryVotes(state, ep.id, castaway.id, d.jury_votes);
      return { detail: { ...base, preexisting: true } };
    }
    // Out already, and nothing says they came back between the two.
    if (!StateLogic.addElimination(state, ep.id, castaway.id, method, d.jury_votes)) return { skip: "already eliminated in a different episode in this league" };
    return { detail: base };
  }
  if (d.kind === "event") {
    const type = d.applied?.eventType || d.event_type;
    const existing = (ep.scoringEvents || []).find((e) => e.type === type && e.castawayId === castaway.id);
    if (existing) {
      // Already there (entered by hand, say): still take a count it doesn't have yet.
      if (existing.units == null && unitsOf(d) != null) StateLogic.ActiveRosterLogic.setEventUnits(state, ep.id, existing.id, unitsOf(d));
      if (isReturn(type)) StateLogic.addReturn(state, ep.id, castaway.id);
      return { detail: { ...base, eventType: type, eventId: existing.id, preexisting: true } };
    }
    // Somebody who'd left is back in the game, whether or not this league's rules score the moment that says so.
    const returned = isReturn(type) ? { returned: true as const } : {};
    if (isReturn(type)) {
      const had = (ep.returns ?? []).some((r) => r.castawayId === castaway.id);
      if (!StateLogic.addReturn(state, ep.id, castaway.id)) return { skip: "came back without having left" };
      if (!StateLogic.formatOf(state).events.some((e) => e.id === type)) return { detail: { ...base, eventType: type, ...(had ? { preexisting: true } : returned) } };
    }
    const ev = StateLogic.ActiveRosterLogic.addEvent(state, ep.id, type, castaway.id, unitsOf(d));
    if (!ev) return { skip: `"${type}" isn't a recognized scoring event` };
    return { detail: { ...base, eventType: type, eventId: ev.id, ...returned } };
  }
  if (d.kind === "group") {
    // `applied.method` can legitimately be "" (corrected to "no group"), so it's checked for presence
    // rather than truthiness.
    const group = d.applied && d.applied.method !== undefined ? d.applied.method : d.method;
    if ((ep.groups || []).some((g) => g.castawayId === castaway.id)) return { detail: { ...base, preexisting: true } };
    StateLogic.addGroupChange(state, ep.id, castaway.id, group || null);
    return { detail: base };
  }
  // Cast properties (chunk 6): a property's new value from this episode (event_type its key, method the value).
  if (d.kind === "prop") {
    const value = d.applied?.method || d.method;
    if ((ep.props || []).some((p) => p.castawayId === castaway.id && p.key === d.event_type)) return { detail: { ...base, preexisting: true } };
    if (!StateLogic.addPropChange(state, ep.id, castaway.id, d.event_type, value)) return { skip: `"${d.event_type}" couldn't change` };
    return { detail: { ...base, eventType: d.event_type } };
  }
  // Chunk 6b: a holding is the season's ledger (holdings.ts), never a league's: nothing in a game changes.
  if (d.kind === "holding") return { detail: { ...base, preexisting: true } };
  if (d.kind === "role") {
    const role = d.applied?.method || d.method;
    if ((ep.roles || []).some((r) => r.castawayId === castaway.id)) return { detail: { ...base, preexisting: true } };
    if (!StateLogic.addRole(state, ep.id, castaway.id, role)) return { skip: `"${role}" isn't a role this league's show has` };
    return { detail: base };
  }
  if ((ep.exiled || []).some((x) => x.castawayId === castaway.id)) return { detail: { ...base, preexisting: true } };
  StateLogic.addExiled(state, ep.id, castaway.id);
  return { detail: base };
}

export function undoDetail(state: LeagueState, detail: LedgerDetail) {
  if (detail.preexisting) return;
  const ep = state.episodes.find((e) => e.number === detail.episodeNumber);
  if (!ep) return;
  if (detail.kind === "noexit") {
    StateLogic.setNoExit(state, ep.id, false);
  } else if (detail.kind === "elimination") {
    if ((ep.events || []).some((e) => e.castawayId === detail.castawayId)) {
      StateLogic.removeElimination(state, ep.id, detail.castawayId);
    }
  } else if (detail.kind === "event") {
    if (detail.eventId) StateLogic.removeScoringEvent(state, ep.id, detail.eventId);
    if (detail.returned) StateLogic.removeReturn(state, ep.id, detail.castawayId);
  } else if (detail.kind === "role") {
    StateLogic.removeRole(state, ep.id, detail.castawayId);
  } else if (detail.kind === "group") {
    StateLogic.removeGroupChange(state, ep.id, detail.castawayId);
  } else if (detail.kind === "prop") {
    StateLogic.removePropChange(state, ep.id, detail.castawayId, detail.eventType);
  } else if (detail.kind === "holding") {
    return;
  } else {
    StateLogic.removeExiled(state, ep.id, detail.castawayId);
  }
}

/** One of somebody's exits or returns lifted out of a league while the results around it are put right, as it was. */
export interface Lifted {
  detail: LedgerDetail;
  /** An exit's own record and its place in the night's. */
  ev: LeagueState["episodes"][number]["events"][number] | null;
  at: number;
}

/**
 * Takes somebody's exits and returns (a return's moment stays where it is) out of a league, to go back in turn with whatever has changed
 * among them (putBack): one put right can leave the ones after it standing on nothing, or on something else.
 */
export function lift(state: LeagueState, details: LedgerDetail[]): Lifted[] {
  const out: Lifted[] = [];
  for (const detail of [...details].sort((a, b) => b.episodeNumber - a.episodeNumber)) {
    const ep = state.episodes.find((e) => e.number === detail.episodeNumber);
    if (!ep) continue;
    const at = detail.kind === "elimination" ? ep.events.findIndex((e) => e.castawayId === detail.castawayId) : -1;
    if (detail.kind === "elimination" ? at < 0 : !(ep.returns ?? []).some((r) => r.castawayId === detail.castawayId)) continue;
    out.push({ detail, ev: at < 0 ? null : ep.events[at], at });
    if (at < 0) StateLogic.removeReturn(state, ep.id, detail.castawayId);
    else StateLogic.removeElimination(state, ep.id, detail.castawayId);
  }
  return out;
}

/** One lifted result back where it was; false when nothing it stood on is there any more, and then it (a return's moment too) is out. */
export function putBack(state: LeagueState, x: Lifted): boolean {
  const ep = state.episodes.find((e) => e.number === x.detail.episodeNumber)!;
  if (!x.ev) {
    if (StateLogic.addReturn(state, ep.id, x.detail.castawayId)) return true;
    undoDetail(state, x.detail);
    return false;
  }
  if (!StateLogic.addElimination(state, ep.id, x.detail.castawayId, x.ev.method, x.ev.juryVotes)) return false;
  ep.events.pop();
  ep.events.splice(Math.min(x.at, ep.events.length), 0, x.ev);
  StateLogic.StintLogic.settle(state);
  return true;
}

/** One result in a league's episode that no season decision gave it or found there (its own: a commissioner's, classic's). */
export interface OwnResult {
  kind: DecisionRow["kind"];
  castawayId: string;
  eventType?: string;
  eventId?: string;
}

/**
 * The results in episode `n` of a league that its ledger (the details the sync recorded, preexisting ones too) doesn't
 * cover: what the league has of its own, beyond the season's. Making every game match the season takes these out.
 */
export function ownResults(state: LeagueState, details: LedgerDetail[], n: number): OwnResult[] {
  const ep = state.episodes.find((e) => e.number === n);
  if (!ep) return [];
  const mine = details.filter((d) => d.episodeNumber === n);
  const has = (kind: LedgerDetail["kind"], castawayId: string) => mine.some((d) => d.kind === kind && d.castawayId === castawayId);
  const eventIds = new Set(mine.filter((d) => d.kind === "event" && d.eventId).map((d) => d.eventId));
  const out: OwnResult[] = [];
  if (ep.noExit && !mine.some((d) => d.kind === "noexit")) out.push({ kind: "noexit", castawayId: "" });
  for (const e of ep.events || []) if (!has("elimination", e.castawayId)) out.push({ kind: "elimination", castawayId: e.castawayId });
  // The couch's own moments (couch-answers.ts) are its own to say, never results apart from the season's.
  for (const e of ep.scoringEvents || []) if (!eventIds.has(e.id) && !e.couch) out.push({ kind: "event", castawayId: e.castawayId, eventType: e.type, eventId: e.id });
  for (const x of ep.exiled || []) if (!has("exiled", x.castawayId)) out.push({ kind: "exiled", castawayId: x.castawayId });
  for (const r of ep.roles || []) if (!has("role", r.castawayId)) out.push({ kind: "role", castawayId: r.castawayId });
  for (const g of ep.groups || []) if (!has("group", g.castawayId)) out.push({ kind: "group", castawayId: g.castawayId });
  for (const p of ep.props || []) if (!mine.some((d) => d.kind === "prop" && d.castawayId === p.castawayId && d.eventType === p.key)) out.push({ kind: "prop", castawayId: p.castawayId, eventType: p.key });
  return out;
}

/**
 * The kinds of result the season has settled for an episode (who went home counting "nobody" too): making a game match takes
 * out only its own results of these kinds, never a kind the season says nothing about (a tribe swap research didn't report).
 */
export function settledKinds(decisions: Pick<DecisionRow, "episode_number" | "kind">[], n: number): Set<DecisionRow["kind"]> {
  const kinds = new Set<DecisionRow["kind"]>(decisions.filter((d) => d.episode_number === n).map((d) => (d.kind === "noexit" ? "elimination" : d.kind)));
  if (kinds.has("elimination")) kinds.add("noexit");
  return kinds;
}

/** Takes one of a league's own results out (as undoDetail takes out what a decision gave it). */
export function removeOwn(state: LeagueState, n: number, own: OwnResult) {
  undoDetail(state, { episodeNumber: n, castawayId: own.castawayId, kind: own.kind, eventType: own.eventType, eventId: own.eventId });
}

/** Where an exit ranks within its night (BACKLOG 116): the engine's (StintLogic.finishRank). */
export const finishRank = (state: LeagueState) => StateLogic.StintLogic.finishRank(state);

type Dated = Pick<DecisionRow, "episode_number" | "kind" | "event_type" | "castaway_name" | "applied">;
/** Whether a result says someone came back into the game. */
export const isReturnRow = (d: Pick<DecisionRow, "kind" | "event_type" | "applied">) => d.kind === "event" && isReturn(d.applied?.eventType || d.event_type);

/**
 * Results in the order they're applied: episode by episode, who went home before everything else (placements count up in the order
 * they're applied), as given where two are the same. Somebody's return comes before the night's exits, since they can come back and go
 * the same night; somebody who went into the night in goes first, and their return follows their exit. `out`: who was out before the
 * first of these, where they aren't the whole season's.
 */
export function inTurn<T extends Dated>(rows: T[], out: Iterable<string> = []): T[] {
  const who = (d: T) => (d.applied?.castawayName || d.castaway_name).toLowerCase();
  const rank = (d: T) => (d.kind === "elimination" ? 0 : 1);
  const sorted = [...rows].sort((a, b) => a.episode_number - b.episode_number || rank(a) - rank(b));
  if (!sorted.some(isReturnRow)) return sorted;
  const gone = new Set([...out].map((n) => n.toLowerCase()));
  const nights = new Map<number, T[]>();
  for (const d of sorted) nights.set(d.episode_number, [...(nights.get(d.episode_number) ?? []), d]);
  return [...nights.values()].flatMap((night) => {
    const back = night.filter(isReturnRow);
    const first = back.filter((d) => gone.has(who(d)));
    const later = back.filter((d) => !first.includes(d));
    const exits = night.filter((d) => d.kind === "elimination");
    for (const d of first) gone.delete(who(d));
    for (const d of exits) gone.add(who(d));
    for (const d of later) gone.delete(who(d));
    return [...first, ...exits, ...later, ...night.filter((d) => d.kind !== "elimination" && !isReturnRow(d))];
  });
}

// Placement is "order of elimination", and addElimination hands out the next number -- so a season
// whose episodes were accepted out of order (episode 3 before 2) would rank the episode-3 boot above
// the episode-2 one. Re-deriving it from episode order after a sync keeps it right whatever order
// the admin worked in. Only when every eliminated castaway has a known exit episode, so a league with
// hand-entered history from before exit episodes were recorded is left exactly as it is.
//
// `within`: a night's exits in the season's order (episode number → castaway ids, the first out first), for a night whose
// exits a sync took off and put back (a correction, a decision rejected and accepted again, a house ruling): put back, one
// would otherwise come after the night's others. Those castaways take the night's places they hold, and its list of exits,
// in that order; anyone else out that night (a league's own result) keeps theirs.
export function orderPlacementsByEpisode(state: LeagueState, within?: Map<number, string[]>) {
  placeByEpisode(state, within);
  // Where somebody's come back, everyone's place is worked out from the nights as they now stand (StintLogic).
  StateLogic.StintLogic.settle(state);
}

function placeByEpisode(state: LeagueState, within?: Map<number, string[]>) {
  const epNumber = new Map(state.episodes.map((e) => [e.id, e.number]));
  const out = state.castaways.filter((c) => c.status === "eliminated" && typeof c.placementOrder === "number");
  const finish = finishRank(state);
  const finishOf = (id: string) => finish(state.castaways.find((c) => c.id === id)?.exitMethod);
  if (!out.some((c) => !c.exitEpisodeId || !epNumber.has(c.exitEpisodeId))) {
    out.sort((a, b) => epNumber.get(a.exitEpisodeId!)! - epNumber.get(b.exitEpisodeId!)! || finish(a.exitMethod) - finish(b.exitMethod) || a.placementOrder! - b.placementOrder!);
    out.forEach((c, i) => (c.placementOrder = i + 1));
  }
  for (const [n, ids] of within ?? []) {
    const rank = new Map(ids.map((id, i) => [id, i]));
    // BACKLOG 116: how they finished first (a finale's places by rank), the season's order between two of the same.
    const byRank = (a: string, b: string) => finishOf(a) - finishOf(b) || rank.get(a)! - rank.get(b)!;
    const night = out.filter((c) => rank.has(c.id) && c.exitEpisodeId && epNumber.get(c.exitEpisodeId) === n);
    const places = night.map((c) => c.placementOrder!).sort((a, b) => a - b);
    night.sort((a, b) => byRank(a.id, b.id)).forEach((c, i) => (c.placementOrder = places[i]));
    const ep = state.episodes.find((e) => e.number === n);
    if (!ep) continue;
    const slots = ep.events.flatMap((e, i) => (rank.has(e.castawayId) ? [i] : []));
    const ordered = slots.map((i) => ep.events[i]).sort((a, b) => byRank(a.castawayId, b.castawayId));
    slots.forEach((slot, i) => (ep.events[slot] = ordered[i]));
  }
}
