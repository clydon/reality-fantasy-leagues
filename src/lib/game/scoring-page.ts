import { inOrder } from "./list-order";
import StateLogic from "./state-logic.js";
import * as Seq from "./sequence/index.js";
import * as Spec from "./game-spec/index.js";
import { secretEvents, type StatsBook } from "./cast-stats";
import { telling } from "./episode-view";
import type { PointGroup } from "./formats/rulebook-describe.js";
import { momentNamer } from "./moment-names";
import { teamEpisodeBreakdown } from "./team-episode-breakdown";
import type { SetKey } from "./scoring-worth";
import { TOLD_LATER } from "./told-later";
import type { Episode, LeagueState } from "./types";

// The Scoring page's sums (docs/design-round/scoring-spec.md, "Release 1"): what each moment is worth in this game, who's done it by
// episode, and each of your episodes added up, a line a moment. Everything's read from one viewer's copy of the game (`view`:
// GhostLogic.viewFor at their mark), never the season's results, which know neither the game's own changes nor the viewer's mark.
// Pure; the route is api/leagues/[leagueId]/points, the page show/scoring-page.tsx.
//
// A receipt is the engine's own number taken apart, never a second way to score: ActiveRosterLogic.episodeScore has the total and each
// person's line, and what's here has to add up to them (tests/scoring-page.test.js, over every shape the engine plays). Where a person's
// lines don't, their total is told alone.

/** Why a line isn't a moment's own points: said in words by the page (scoring-words.ts whyWords). */
export type Why =
  /** Your captain counts more. */
  | { k: "captain"; times: number }
  /** The whole episode counts more (a double night), or the top scorer's twist does (`name`). */
  | { k: "night"; times: number; name?: string }
  /** How they came onto your team counts more or less. */
  | { k: "joined"; times: number; how: "draft" | "replacement" | "swap" }
  /** What tells a secret role, until they've left. */
  | { k: "later" }
  /** Side bets, from before they were dropped. */
  | { k: "bets" };
/** What's odd about a moment's own line. */
export type LineNote =
  /** Counted once however often they did it. */
  | { k: "once" }
  /** Already counted for another of yours. */
  | { k: "counted"; by: string }
  /** The top scorer's twist, on this one moment. */
  | { k: "twist"; times: number; name: string };
export interface ReceiptLine {
  points: number;
  /** The moment it is (its row on the page), how many times, and what it's called where the page has no row for it. */
  id?: string;
  n?: number;
  label?: string;
  note?: LineNote;
  why?: Why;
  /** A group's line: whose it is. */
  who?: string;
}
export interface ReceiptPerson {
  id: string;
  total: number;
  /** Doesn't count: best ball counts your best few. */
  out?: true;
  /** Empty with a total: it's told alone. */
  lines: ReceiptLine[];
}
export interface ReceiptGroup {
  name: string | null;
  members: string[];
  total: number;
  lines: ReceiptLine[];
  /** Its people's points shared out between how many. */
  mean?: number;
  /** It counted for nothing that episode, or nobody's in it. */
  empty?: true;
}
export interface Receipt {
  ep: number;
  /** As every other screen of the game says it. */
  total: number;
  people: ReceiptPerson[];
  groups: ReceiptGroup[];
  extras: ReceiptLine[];
  /** Best ball: how many count. */
  best?: number;
}

export interface ScoringMoment {
  id: string;
  label: string;
  points: number;
  /** What the show gives it now, where this game doesn't: changed by somebody, or held since the game was made (nothing here says which). */
  was?: number;
  /** Only the last episode has it. */
  end?: true;
  /** One of the couch's own: our AI looks for it each episode, or a person says who did it. */
  own?: "ai" | "person";
  /** The season's rulebook marks it as one recaps often leave out: said where its points are, so nobody gives it many without knowing. */
  rare?: true;
  /** This game doesn't count it at all, whatever its number (score.only): nobody gives it points here. */
  out?: true;
  /** It would tell a secret role, so who did it waits till they've left: said of the moment whether or not anybody has. */
  secret?: true;
  /** Who's done it, by episode, the newest first. */
  did: [ep: number, ids: string[]][];
}
export interface ScoringRead {
  moments: ScoringMoment[];
  /** The last episode with results as far as they've seen. */
  through: number;
  /** Yours that could score, by episode. */
  yours: Record<number, string[]>;
  /** Your episodes added up, oldest first; none for somebody who isn't playing. */
  receipts: Receipt[];
  /** Knocked out after this episode. */
  outAfter?: number;
  /** Nobody can change the points any more. */
  frozen?: true;
  /** Only some of what happens counts, or a point for each: the game's own way, not the show's points changed. */
  some?: true;
  /** Each thing done is worth one here, so there's no number to change (score.hits). */
  fixed?: true;
  /** The saved name these are exactly ("Mom rules"), or No negative points. */
  set?: { key: "nominus" } | { key: `saved:${string}`; name: string };
  /** The game's finished, as far as they've seen: its points stay as they are. */
  over?: true;
  /** What whoever runs it last changed, for a couple of weeks. */
  changed?: PointsChanged;
}
export interface PointsChanged {
  /** Who changed them; null: you. */
  who: string | null;
  at: string;
  things: { id: string; from: number; to: number }[];
  /** Your season before it and since, where points are what the game's won on. */
  total?: { was: number; now: number };
  /** Yours to take back: its batch. */
  undo?: string;
}

const A = StateLogic.ActiveRosterLogic;
const r2 = (n: number) => StateLogic.roundPoints(n) as number;
type Scored = { castawayId: string; points: number; type?: string; worth?: number };

export function scoringPage(view: LeagueState, playerId: string | null, groups: PointGroup[], book: StatsBook): ScoringRead {
  const tells = tellsOf(view, book);
  const through = StateLogic.SpoilerLogic.latestWithResults(view);
  const byId = new Map(view.castaways.map((c) => [c.id, c]));
  const did = new Map<string, Map<number, string[]>>();
  for (const ep of view.episodes) {
    if (ep.number > through) continue;
    for (const ev of A.episodeEvents(view, ep)) {
      const c = byId.get(ev.castawayId);
      if (!c || tells(c, ev.type)) continue;
      const eps = did.get(ev.type) ?? did.set(ev.type, new Map()).get(ev.type)!;
      const ids = eps.get(ep.number) ?? eps.set(ep.number, []).get(ep.number)!;
      if (!ids.includes(c.id)) ids.push(c.id);
    }
  }
  const game = StateLogic.gameOf(view);
  const score = (game as { score: { only?: unknown; hits?: unknown } }).score;
  const secret = secretEvents(StateLogic.formatOf(view), book);
  // Where only some moments count, or each is a hit, the game's own way isn't the show's points changed.
  const plain = score.only === undefined && score.hits === undefined;
  const counted = Spec.onlyAt(game) as string[] | undefined;
  const moments = groups.flatMap((g) =>
    g.items.map((i): ScoringMoment => {
      const points = A.pointsFor(view, i.id);
      const def = i.defaultPoints as number | { shared: number; exclusive: number } | undefined;
      const was = def && typeof def === "object" ? def[view.settings.ownershipMode === "shared" ? "shared" : "exclusive"] : def;
      return {
        id: i.id,
        label: i.label,
        points,
        ...(score.hits === undefined && (!counted || counted.includes(i.id)) && typeof was === "number" && was !== points ? { was } : {}),
        ...(counted && !counted.includes(i.id) ? { out: true as const } : {}),
        ...(i.end ? { end: true as const } : {}),
        ...(i.league ? { own: i.ai ? ("ai" as const) : ("person" as const) } : {}),
        ...(i.rare ? { rare: true as const } : {}),
        ...(secret.has(i.id) ? { secret: true as const } : {}),
        did: [...(did.get(i.id) ?? [])].sort((a, b) => b[0] - a[0]).map(([ep, ids]): [number, string[]] => [ep, inOrder(view, ids)]),
      };
    })
  );
  const known = new Set(moments.map((m) => m.id));
  const receipts = playerId ? receiptsOf(view, playerId, book).map((r) => ({ ...r, people: r.people.map((p) => ({ ...p, lines: p.lines.map((l) => (l.id && known.has(l.id) ? { ...l, label: undefined } : l)) })) })) : [];
  const set = view.settings.pointsSet;
  const on = setOn(set, moments);
  const outAfter = playerId ? StateLogic.KnockoutLogic.outOf(view, playerId) : null;
  return {
    moments,
    through,
    yours: Object.fromEntries(receipts.map((r) => [r.ep, [...r.people.map((p) => p.id), ...r.groups.flatMap((g) => g.members)]])),
    receipts,
    ...(outAfter !== null ? { outAfter } : {}),
    ...(StateLogic.GhostLogic.lockedDown(view) ? { frozen: true as const } : {}),
    ...(plain ? {} : { some: true as const }),
    ...(score.hits !== undefined ? { fixed: true as const } : {}),
    ...(on === "nominus" ? { set: { key: on } } : on !== "own" && on !== "show" ? { set: { key: on as `saved:${string}`, name: set!.name! } } : {}),
  };
}

type Numbered = Pick<ScoringMoment, "points" | "was" | "out">;
/** The show's points with nothing taking any off, whoever chose them and however. */
const noMinus = (moments: Numbered[]) => moments.some((m) => m.was !== undefined) && moments.every((m) => m.out || m.points === Math.max(0, m.was ?? m.points));
/** Which points a game is on: a saved name's exactly, the show's with none that take any off, its own numbers, or the show's. Its settings say so too (server/game-points.ts pointsGlance). */
export const setOn = (set: LeagueState["settings"]["pointsSet"], moments: Numbered[]): SetKey | "own" => (set?.id && set.name ? `saved:${set.id}` : noMinus(moments) ? "nominus" : moments.some((m) => m.was !== undefined) ? "own" : "show");

/** Every episode of a seat's that counts, added up, oldest first. */
export function receiptsOf(view: LeagueState, playerId: string, book: StatsBook | null): Receipt[] {
  const through = StateLogic.SpoilerLogic.latestWithResults(view);
  const late = StateLogic.GhostLogic.lateJoinOf(view, playerId)?.startEpisode;
  const from = Number.isInteger(late) ? (late as number) : 1;
  const out = StateLogic.KnockoutLogic.outOf(view, playerId);
  const holds = view.castaways.some((c) => c.ownerIds.includes(playerId)) || StateLogic.piecesOf(view).holds === "pick";
  return view.episodes
    .filter((ep) => ep.number <= through && ep.number >= from && (out === null || ep.number <= out) && StateLogic.inPlay(view, ep.number) && StateLogic.episodeHasResults(ep))
    .sort((a, b) => a.number - b.number)
    .map((ep) => receiptOf(view, ep, playerId, book))
    .filter((r) => r.people.length > 0 || r.groups.length > 0 || r.total !== 0 || holds);
}

/** What gives away the secret role of somebody still in: exactly what the season's stats leave out (cast-stats.ts), by the season's rules and
 *  by the game's own. */
function tellsOf(view: LeagueState, book: StatsBook | null) {
  const secret = secretEvents(StateLogic.formatOf(view), book);
  const plain = telling(view);
  return (c: LeagueState["castaways"][number], type: string) => plain(c, type) || (secret.has(type) && c.status !== "eliminated");
}

/** One episode of a seat's, the engine's number taken apart. */
export function receiptOf(view: LeagueState, ep: Episode, playerId: string, book: StatsBook | null): Receipt {
  const score = A.episodeScore(view, ep, playerId);
  const events = A.episodeEvents(view, ep);
  const scored = (events.length ? A.scoredEvents(view, events, ep.number) : []) as Scored[];
  const hits = A.hits(view);
  const twist = StateLogic.TwistLogic.at(view, ep.number);
  const tells = tellsOf(view, book);
  const nameOf = momentNamer(view);
  const byId = new Map(view.castaways.map((c) => [c.id, c]));
  const ids = score.lines.map((l) => l.castawayId);
  // Each objective once: the hit that counted is the one the engine took (Seq.momentRaw), the first of yours in its order that did it.
  const taken = new Map<string, string>();
  if (hits === "objective") for (const id of ids) events.forEach((ev, i) => { if (ev.castawayId === id && scored[i].worth && !taken.has(ev.type)) taken.set(ev.type, id); });

  const momentLines = (id: string): { raw: number; lines: ReceiptLine[] } => {
    const lines = new Map<string, ReceiptLine>();
    const c = byId.get(id);
    let raw = 0;
    let held = 0;
    events.forEach((ev, i) => {
      if (ev.castawayId !== id) return;
      const once = hits === "pick" || hits === "objective";
      const had = lines.get(ev.type);
      const by = taken.get(ev.type);
      const pays = once ? (had || (by !== undefined && by !== id) ? 0 : (scored[i].worth ?? 0)) : scored[i].points;
      // Rounded as the engine adds them up, moment by moment, so the lines come to its number to the cent.
      const next = r2(raw + pays);
      const step = r2(next - raw);
      raw = next;
      if (c && tells(c, ev.type)) {
        held = r2(held + step);
        return;
      }
      if (had) {
        had.points = r2(had.points + step);
        had.n = (had.n ?? 1) + 1;
        if (once && had.points) had.note = { k: "once" };
        return;
      }
      const line: ReceiptLine = { id: ev.type, label: nameOf(ev.type), n: 1, points: step };
      if (once && !step && by !== undefined && by !== id) line.note = { k: "counted", by };
      else if (twist?.moment === ev.type) line.note = { k: "twist", times: twist.times, name: twist.name };
      lines.set(ev.type, line);
    });
    const told = [...lines.values()].filter((l) => l.points !== 0 || l.note?.k === "counted").sort((a, b) => b.points - a.points);
    return { raw, lines: held ? [...told, { label: TOLD_LATER, points: held, why: { k: "later" } }] : told };
  };

  // What the whole line multiplies by, in the engine's order, each with the points it added: the last takes what rounding leaves.
  const night: Why[] = [];
  const twistTimes = StateLogic.TwistLogic.timesAt(view, ep.number);
  const windows = twistTimes ? score.times / twistTimes : score.times;
  if (windows !== 1) night.push({ k: "night", times: r2(windows) });
  if (twist && !twist.moment && twistTimes !== 1) night.push({ k: "night", times: twistTimes, name: twist.name });
  const joined = joinedOf(view, ep, playerId);
  const multiplied = (raw: number, factors: Why[], total: number): ReceiptLine[] => {
    const out: ReceiptLine[] = [];
    let at = raw;
    factors.forEach((why, i) => {
      const next = i === factors.length - 1 ? total : r2(at * (why as { times: number }).times);
      if (next !== at) out.push({ points: r2(next - at), why });
      at = next;
    });
    return out;
  };
  const adds = (lines: ReceiptLine[], total: number) => r2(lines.reduce((t, l) => t + l.points, 0)) === r2(total);

  const people = score.lines
    .map((l): ReceiptPerson => {
      const { raw, lines } = momentLines(l.castawayId);
      const captain = l.captain ? A.captainTimes(view) : 1;
      const factors: Why[] = [...(captain !== 1 ? [{ k: "captain" as const, times: captain }] : []), ...night, ...(joined(l.castawayId) ? [joined(l.castawayId)!] : [])];
      const all = [...lines, ...multiplied(raw, factors, l.points)];
      return { id: l.castawayId, total: r2(l.points), ...(l.counted ? {} : { out: true as const }), lines: adds(all, l.points) ? all : [] };
    })
    .sort((a, b) => Number(!!a.out) - Number(!!b.out) || b.total - a.total);

  const cfg = StateLogic.GroupSlotLogic.config(view);
  const groups = score.slots.map((s): ReceiptGroup => {
    const name = groupName(view, ep, s.pick?.id);
    if (s.status !== "held" || !s.members.length) return { name, members: [], total: 0, lines: [], empty: true };
    if (cfg?.points !== "sum") return { name, members: s.members, total: r2(s.points), lines: [], mean: Math.max(s.size, s.members.length) };
    let raw = 0;
    const lines = s.members.map((who): ReceiptLine => {
      const mine = scored.filter((x) => x.castawayId === who).reduce((t, x) => t + x.points, 0);
      raw += mine;
      return { who, points: r2(mine) };
    });
    const all = [...lines.filter((l) => l.points !== 0), ...multiplied(r2(raw), night, r2(s.points))];
    return { name, members: s.members, total: r2(s.points), lines: adds(all, s.points) ? all : [] };
  });

  // As every other screen says the episode: a lineup's with its side bets, from when a game had them.
  const pieces = StateLogic.piecesOf(view);
  const total = pieces.hasActiveRoster || pieces.hasBestBall ? teamEpisodeBreakdown(view, ep.id, playerId).total : r2(score.total);
  const bets = r2(total - score.total);
  const best = A.bestOf(view);
  return { ep: ep.number, total, people, groups, extras: bets ? [{ points: bets, why: { k: "bets" } }] : [], ...(best ? { best } : {}) };
}

/** What someone's points multiply by for how they came onto the team, or null where it's nothing. */
function joinedOf(view: LeagueState, ep: Episode, playerId: string): (id: string) => Why | null {
  const factors = Spec.multipliersOf(StateLogic.gameOf(view)).filter((f: { on: string }) => f.on === "joined");
  if (!factors.length) return () => null;
  const owned = view.castaways.filter((c) => c.ownerIds.includes(playerId)).map((c) => c.id);
  const stints = Seq.stints(owned, view.midSeason?.log ?? [], playerId);
  return (id) => {
    const s = stints.find((x) => x.id === id && Seq.heldIn(x, ep.number));
    if (!s) return null;
    const times = factors.reduce((x: number, f: Parameters<typeof Seq.factorOf>[0]) => x * Seq.factorOf(f, { stint: s }), 1);
    return times === 1 ? null : { k: "joined", times, how: s.kind };
  };
}

/** A group's name as it was offered, where the episode's records have one. */
function groupName(view: LeagueState, ep: Episode, id: string | undefined): string | null {
  if (!id) return null;
  const known = [ep.formatGroups?.played?.groups, StateLogic.GroupSlotLogic.record(view, ep.number - 1)?.end.groups].flatMap((g) => g ?? []);
  return known.find((g) => g.id === id)?.name ?? null;
}
