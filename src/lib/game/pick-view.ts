import { inOrder } from "./list-order";
import type { Castaway, LeagueState, MidSeasonLogEntry, PickAsk } from "./types";
import StateLogic from "./state-logic.js";
import { askedToPick, seatDone } from "./seat-done.js";
import { calledOf } from "./cast-name.js";
import { publicMediaSrc } from "./selectors";
import { telling } from "./episode-view";
import { startWord } from "./waiver-sentences";
import { momentNamer, plainMoment } from "./moment-names";

// Somebody of yours is out: pick someone new, in a game that replaces as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-spec.md).
// Two readings of one league: a seat's turn (its places, who it could have, who comes in if it doesn't pick, till when), and the list of everybody who's
// been replaced, as far as whoever's reading has watched. Both from their own copy at their own episode, so nothing here says what they haven't seen.
// Pure, for the tests; the server says who's asking and how far they've watched (season-waivers.ts, replace.ts).

const A = StateLogic.AsYouGoLogic;
const G = StateLogic.GhostLogic;

/** Somebody, as the pick and the list draw them (src/new/show/replace/types.ts Someone). */
export interface PickFace {
  id: string;
  /** What they go by; `full`: their whole name, which opens their card. */
  name: string;
  full: string;
  photo: string | null;
  /** Their points in this game so far, and each episode's, oldest first (null once they'd gone). */
  points: number;
  weeks: (number | null)[];
  /** What earned the most, never one that tells a secret role while they're in. */
  why: string | null;
  /** What they'd cost, in a game played within a cap or with money. */
  price?: number;
}

export interface PickPlace {
  out: PickFace;
  now: PickFace | null;
  /** Somebody still in, swapped. */
  swap: boolean;
  /** How whoever's in came in: your own pick, a friend's for you, or the app's because you hadn't. Null while it's empty. */
  how: "you" | "friend" | "app" | null;
  /** Picked, and not theirs yet, since somebody who goes first hasn't: who they want (and who they'd have instead: the turn's `instead`, or, a swap's, whoever
   *  it's for, who stays). */
  asked: PickFace | null;
  /** Who goes before them for this one and hasn't picked yet, first first. Nobody, and a tap is theirs there and then. */
  first: Who[];
  /** Whoever they'd have had sooner, and who picked them first: "Rose picked Kilby first". */
  beat: Beat | null;
}
/** Somebody they'd picked who'd gone by their turn: who, and whose team they're on now. */
export interface Beat {
  who: string;
  by: string | null;
}

/** A seat's turn: what it can still choose, and by when; or, once that's closed, who came in. */
export interface PickTurn {
  playerId: string;
  /** Whose it is, for their face beside a friend's. */
  seat: Who;
  /** Its places can still be filled or changed. */
  open: boolean;
  /** The moves are made after this episode, and whoever comes in plays from `from`. */
  after: number;
  from: number;
  /** What closes it: `from`'s airtime (ISO), or, with `watch`, them starting to watch it. */
  until: string | null;
  watch: boolean;
  /** Yours still in, but whoever came in this turn (they're in `places`). */
  team: PickFace[];
  /** The places, whoever went first first, empty or filled this turn (they keep their order as they're filled); then swaps. */
  places: PickPlace[];
  /** Who comes in for the first empty one if they don't pick. */
  ifNot: string | null;
  /** Everybody they could have, and whoever came in this turn, most points first. */
  free: PickFace[];
  /** Someone of theirs is out and nobody can come in: nobody's `left`, or nobody they could `afford`. */
  nobodyFree: "left" | "afford" | null;
  /** Where a cap, money or what a team needs says who can come in: for each of theirs who's out, and where there are swaps each still in, everybody who could
   *  come in for them and the most there is to spend. Null where anybody can. */
  room: Record<string, { fits: string[]; spend: number | null }> | null;
  /** Everybody on a team here scores; else only the ones you play do. */
  all: boolean;
  /** An Outlast: whoever has somebody has all they've lasted, so nobody starts counting "from" an episode. */
  lasts: boolean;
  /** Swaps, where the game has them. `first`: who has a place to fill before one could settle, as a place's. */
  swaps: { left: number; of: number; every: number; first: Who[]; /** Put away ("If you like": season-waivers.ts), so only the game's own page has it. */ away?: boolean; /** You've swapped before in this game. */ uses?: boolean } | null;
  /** Who comes in where somebody takes one they've picked first: the best one left till they say who (`chosen`). Null with nothing waiting, or nobody else left. */
  instead: { who: PickFace; chosen: boolean } | null;
  /** When whoever goes first has had their chance, so what's waiting is settled by then (ISO); null where nobody waits for anybody. */
  knows: string | null;
  /** Swaps they asked for that didn't happen: who stays, and why. */
  stayed: { out: PickFace; beat: Beat | null }[];
  /** The game waited for this and everybody fills their team up now ("the merge"); null any other time. */
  fills: string | null;
  /** One of a kind at your own pace, where two of them can have the same new person: who else has each of these, as far as this seat has watched. */
  both: Record<string, Who[]>;
}

export type Who = { playerId: string; userId: string | null; name: string; you: boolean; bot: boolean };

/** A replacement or a swap that's been made, or (`now` null) a place somebody has still to fill. */
export interface ReplacedRow {
  id: string;
  episode: number;
  whose: Who;
  out: PickFace;
  now: PickFace | null;
  swap: boolean;
  /** Who chose: them, the app because they hadn't, or a friend for them (`by`, where we know who). */
  how: "them" | "app" | "friend" | null;
  by: Who | null;
  at: string | null;
  /** What they've scored since they came in, over how many episodes (nothing in an Outlast, which scores how long they last). */
  since: { points: number; episodes: number } | null;
  /** Who else has them now. */
  also: Who[];
  /** A place still empty whose holder hasn't watched the episode yet. */
  unseen: boolean;
  /** One still empty that they've picked for, and who goes first and hasn't (who they've picked is theirs alone till it's settled). */
  asked: { first: Who | null } | null;
  /** Whoever they'd picked who'd gone first, and to whom; and who else had picked whoever came in here, and missed out. */
  beat: Beat | null;
  wanted: Who[];
  /** You can still change it: it's yours, or you run the game; and (for whoever runs it) put it back, so it's theirs to pick again. */
  change: boolean;
  undo: boolean;
}

const round = (n: number) => Math.round(n * 10) / 10;
const byPoints = (a: PickFace, b: PickFace) => b.points - a.points || a.name.localeCompare(b.name);
const isIn = (view: LeagueState, id: string) => StateLogic.getCastaway(view, id)?.status === "active";

/** Everybody's points on one copy of the league, by episode and by what earned them: one walk of it. */
function tally(view: LeagueState) {
  const by = new Map<string, { total: number; weeks: Map<number, number>; types: Map<string, number> }>();
  for (const ep of view.episodes) {
    if (!StateLogic.inPlay(view, ep.number)) continue;
    for (const sev of StateLogic.ActiveRosterLogic.episodeEvents(view, ep)) {
      let t = by.get(sev.castawayId);
      if (!t) by.set(sev.castawayId, (t = { total: 0, weeks: new Map(), types: new Map() }));
      const pts = StateLogic.ActiveRosterLogic.eventPoints(view, sev, ep.number);
      t.total = StateLogic.roundPoints(t.total + pts);
      t.weeks.set(ep.number, StateLogic.roundPoints((t.weeks.get(ep.number) ?? 0) + pts));
      t.types.set(sev.type, (t.types.get(sev.type) ?? 0) + (sev.units ?? 1));
    }
  }
  return by;
}

/** Faces on one copy of the league, each made once: their points at this game's own table (an Outlast's, how they've done on the show). */
function facesOn(view: LeagueState, points = tally(view)) {
  const tells = telling(view);
  const events = StateLogic.formatOf(view).events;
  const named = momentNamer(view);
  const through = StateLogic.SpoilerLogic.latestWithResults(view);
  const eps = view.episodes.filter((e) => e.number <= through && StateLogic.inPlay(view, e.number)).sort((a, b) => a.number - b.number);
  const stints = StateLogic.StintLogic.at(view);
  const prices = StateLogic.BudgetLogic.priced(view) ? StateLogic.PriceLogic.prices(view) : null;
  const made = new Map<string, PickFace>();
  // The two things that earned them the most, in the few words every screen has for them: "Won immunity ×2, Found an idol".
  const whyOf = (c: Castaway) =>
    events
      .map((e) => ({ label: plainMoment(named(e.id)), n: points.get(c.id)?.types.get(e.id) ?? 0, points: StateLogic.ActiveRosterLogic.pointsFor(view, e.id), type: e.id }))
      .filter((x) => x.n > 0 && x.points > 0 && !tells(c, x.type))
      .sort((a, b) => b.points * b.n - a.points * a.n)
      .slice(0, 2)
      .map((x) => `${x.label}${x.n > 1 ? ` ×${x.n}` : ""}`)
      .join(", ") || null;
  return (id: string | null | undefined): PickFace | null => {
    const c = id ? StateLogic.getCastaway(view, id) : null;
    if (!c) return null;
    let f = made.get(c.id);
    if (!f) {
      const t = points.get(c.id);
      f = {
        id: c.id,
        name: calledOf(c),
        full: c.name,
        photo: publicMediaSrc(c.photoUrl),
        points: t?.total ?? 0,
        weeks: eps.map((e) => (stints.playedIn(c, e.number) ? (t?.weeks.get(e.number) ?? 0) : null)),
        why: whyOf(c),
        ...(prices ? { price: round(prices.get(c.id) ?? 0) } : {}),
      };
      made.set(c.id, f);
    }
    return f;
  };
}

/**
 * A seat's turn in a game that replaces as you go, or null with nothing to say: nobody of theirs is out, and nobody's come in since the last episode they've
 * seen. `open`: they can still pick, or change it (AsYouGoLogic.window). `mark`: how far they've watched; null sees everything. `asks`: what they've picked
 * that's still waiting its turn (waivers.js readAsks: theirs alone, so only ever their own); `userOf`: whose account a seat is, for a friend's face.
 */
export function pickTurn(full: LeagueState, playerId: string, mark: number | null, o: { now?: number; asks?: PickAsk[]; userOf?: (playerId: string) => string | null } = {}): PickTurn | null {
  if (!A.on(full)) return null;
  const now = o.now ?? Date.now();
  const w = A.window(full, playerId, mark, now);
  const seen = G.isCatchingUp(full, playerId) ? G.lateJoinOf(full, playerId)?.seenThrough : mark;
  const after = w?.after ?? Math.min(Number.isInteger(seen) ? (seen as number) : Infinity, StateLogic.SpoilerLogic.latestWithResults(full));
  if (!after) return null;
  const view = G.viewFor(full, playerId, after);
  if (seatDone(view, playerId) || StateLogic.gameOver(view)) return null;
  const made = A.made(view, playerId, after).filter((tx) => tx.droppedCastawayId && tx.addedCastawayId);
  const asked = w ? askedToPick(view, playerId, after) : { count: 0, lossIds: [] as string[], outIds: [] as string[] };
  const nobodyFree = !("nobodyFree" in asked && asked.nobodyFree) ? null : A.open(view, playerId, after).nobodyFree ? "left" : "afford";
  const s = w ? A.swapsAt(view, after) : null;
  const stayed = (A.queueOf(view, after)?.stayed ?? []).filter((x) => x.playerId === playerId);
  if (!asked.count && !nobodyFree && !made.length && !stayed.length && !s) return null;
  const face = facesOn(view);
  const came = new Set(made.map((tx) => tx.addedCastawayId as string));
  const mine = view.castaways.filter((c) => c.status === "active" && c.ownerIds.includes(playerId) && !came.has(c.id));
  // In the order they went, so nobody moves as a place is filled.
  const stints = StateLogic.StintLogic.at(view);
  const went = (id: string) => {
    const c = StateLogic.getCastaway(view, id);
    const x = stints.exit(c, after);
    return x ? x.episode * 1000 + (stints.place(c, after) ?? 0) : Infinity;
  };
  // (Somebody they swapped this turn isn't one of them: tapping whoever's in for them again brings them back.)
  const let_ = A.letGo(view, playerId, after);
  const canHave = (kind: "replace" | "swap") => inOrder(view, StateLogic.availableFor(view, playerId, kind).map((c) => c.id).filter((id) => !came.has(id) && !let_.has(id)));
  const forPlace = w ? canHave("replace") : [];
  const swapsLeft = s ? A.swapsLeft(view, playerId, after) : 0;
  const forSwap = s && StateLogic.MidSeasonLogic.ownOf(view, "replace") !== StateLogic.MidSeasonLogic.ownOf(view, "swap") ? canHave("swap") : forPlace;
  const free = forSwap === forPlace ? forPlace : [...new Set([...forPlace, ...forSwap])];
  // Who could come in for each, by the engine's own refusals; for a place already filled, as if that pick were taken back first.
  let room: PickTurn["room"] = null;
  if (w && (StateLogic.BudgetLogic.priced(view) || StateLogic.CompositionLogic.config(view) || forSwap !== forPlace)) {
    room = {};
    for (const id of asked.lossIds) room[id] = roomFor(view, playerId, id, forPlace);
    for (const tx of made) {
      const on = A.copyAt(full, playerId, after);
      A.unmake(on, tx.id);
      room[tx.droppedCastawayId as string] = roomFor(on, playerId, tx.droppedCastawayId as string, [...(tx.type === "trade" ? forSwap : forPlace), ...came]);
    }
    if (swapsLeft) for (const c of mine) room[c.id] = roomFor(view, playerId, c.id, forSwap);
  }
  // One of a kind, live: who goes before each, and what's picked and waiting (the best one left comes in instead till they've said who).
  const inTurn = !!w && A.inTurn(full);
  const who = (id: string): Who => ({ playerId: id, userId: o.userOf?.(id) ?? null, name: full.players.find((p) => p.id === id)?.name ?? "Someone", you: false, bot: false });
  const beatOf = (x: { castawayId: string; byPlayerId?: string | null } | undefined): Beat | null =>
    x ? { who: face(x.castawayId)?.name ?? "Somebody", by: x.byPlayerId ? who(x.byPlayerId).name : null } : null;
  const asks = (o.asks ?? []).filter((a) => face(a.adds[0]));
  const waiting = inTurn && asked.count ? A.waitsFor(full, playerId, after, now) : [];
  // (The empty ones they haven't picked for, in the order they went, take the turns left in the order they come.)
  const turns = waiting.filter((x) => !x.asked).map((x) => x.first);
  // (And one a friend has picked for themselves isn't whoever runs the game's to fill, nor to know of: `asks` hasn't got it.)
  const theirs = inTurn ? A.askedBy(full, playerId, after).out : [];
  const emptied = asked.lossIds.filter((id) => !theirs.includes(id) || asks.some((a) => a.dropId === id)).sort((a, b) => (went(a) === went(b) ? 0 : went(a) - went(b)));
  const placeOf = (id: string): PickPlace => {
    const a = asks.find((x) => x.dropId === id && !x.swap);
    const first = a ? waiting.find((x) => x.asked && x.dropId === id)?.first : turns.shift();
    return { out: face(id)!, now: null, swap: false, how: null, asked: a ? face(a.adds[0]) : null, first: (first ?? []).map(who), beat: null };
  };
  const swapping = asks.filter((a) => a.swap && mine.some((c) => c.id === a.dropId));
  const swapFirst = s && A.inTurn(full, "swap") && mine.length ? A.before(full, playerId, after, mine[0].id, now).map(who) : [];
  const forPlaces = asks.filter((a) => !a.swap);
  const chosen = forPlaces.map((a) => a.adds[1]).find((id) => id && forPlace.includes(id));
  const picked = new Set(asks.map((a) => a.adds[0]));
  const best = forPlace.filter((id) => !picked.has(id) && (!room || room[forPlaces[0]?.dropId]?.fits.includes(id))).map((id) => face(id)!).sort(byPoints)[0];
  const instead = !forPlaces.length ? null : chosen ? { who: face(chosen)!, chosen: true } : best ? { who: best, chosen: false } : null;
  const till = inTurn ? A.waitsTill(full, after) : Infinity;
  return {
    playerId,
    seat: { ...who(playerId), you: true },
    open: !!w,
    after,
    from: after + 1,
    until: w?.until ?? null,
    watch: !!w?.watch,
    team: mine.filter((c) => !swapping.some((a) => a.dropId === c.id)).map((c) => face(c.id)!),
    places: [
      ...emptied.map(placeOf),
      ...swapping.map((a): PickPlace => ({ out: face(a.dropId)!, now: null, swap: true, how: null, asked: face(a.adds[0]), first: swapFirst, beat: null })),
      ...made.map((tx): PickPlace => ({ out: face(tx.droppedCastawayId)!, now: face(tx.addedCastawayId), swap: tx.type === "trade", how: tx.via === "auto" ? "app" : tx.via === "for" ? "friend" : "you", asked: null, first: [], beat: beatOf(tx.passed?.[0]) })),
    ].sort((a, b) => Number(a.swap) - Number(b.swap) || (went(a.out.id) === went(b.out.id) ? 0 : went(a.out.id) - went(b.out.id))),
    ifNot: !asked.count ? null : inTurn ? A.ifNobody(full, playerId, after, waiting.find((x) => !x.asked)?.dropId ?? asked.lossIds[0]) : A.nextBest(view, playerId, after, asked.lossIds[0]),
    free: w ? [...free, ...came].map((id) => face(id)!).sort(byPoints) : [],
    nobodyFree,
    room,
    all: StateLogic.piecesOf(view).counts !== "start",
    lasts: lasts(view),
    swaps: s ? { left: Math.max(0, swapsLeft - swapping.length), of: s.of, every: s.every, first: swapFirst } : null,
    instead,
    fills: w && A.fills(view) === after ? startWord(view, StateLogic.WaiverLogic.startsAt(view)!.phase) : null,
    both: !StateLogic.MidSeasonLogic.bothGet(view)
      ? {}
      : Object.fromEntries(
          [...free, ...came]
            .map((id) => [id, (StateLogic.getCastaway(view, id)?.ownerIds ?? []).filter((x) => x !== playerId && view.players.some((p) => p.id === x)).map(who)] as const)
            .filter(([, xs]) => xs.length)
        ),
    knows: Number.isFinite(till) && till > now ? new Date(till).toISOString() : null,
    stayed: stayed.map((x) => ({ out: face(x.castawayId)!, beat: beatOf(x.wanted ? { castawayId: x.wanted, byPlayerId: x.byPlayerId } : undefined) })).filter((x) => x.out),
  };
}

/** Everybody of `ids` who could come in for `drop` on this copy of the league, and the most there is to spend on them: a market's cash and what `drop` sells
 *  for less the fee, or what's left under the cap without them. */
function roomFor(view: LeagueState, playerId: string, drop: string, ids: string[]): { fits: string[]; spend: number | null } {
  const { BudgetLogic: B, MarketLogic: M, CompositionLogic: C } = StateLogic;
  const prices = B.priced(view) ? StateLogic.PriceLogic.prices(view) : null;
  const mine = view.castaways.filter((c) => c.ownerIds.includes(playerId)).map((c) => c.id);
  const fits = ids.filter((id) => !mine.includes(id) && !C.moveProblem(view, playerId, drop, id) && !(prices && B.moveProblem(view, playerId, drop, id, prices)));
  if (!prices) return { fits, spend: null };
  const sells = prices.get(drop) ?? 0;
  const cap = B.cap(view);
  const spend = M.on(view) ? (M.cash(view, playerId) ?? 0) + sells - (M.config(view)?.trade?.fee ?? 0) : (cap ?? 0) - (B.cost(mine, prices) - sells);
  return { fits, spend: Math.max(0, round(spend)) };
}

/** Whether a game scores how long people last (an Outlast): a place is worth what it is to whoever has them, so a replacement moves it whole. */
export const lasts = (state: LeagueState): boolean => StateLogic.piecesOf(state).scores === "place";

/** How many moves a game has made, as far as this copy goes: whether there's a list to open. */
export const movesMade = (view: LeagueState): number => (view.midSeason?.log ?? []).filter((tx) => tx.addedCastawayId && tx.droppedCastawayId && Number.isInteger(tx.episode)).length;

export interface ReplacedFor {
  /** Whoever's reading: their seat, and how far they've watched (null: everything). */
  me: string | null;
  mark: number | null;
  /** They run the game: they can pick for a friend, and put one back. */
  runs: boolean;
  /** How far everybody else has watched, for whoever runs it. */
  marks?: Map<string, number>;
  userOf: (playerId: string) => string | null;
  now?: number;
}

/**
 * Everybody a game has replaced, newest first, as far as whoever's reading has watched, and for whoever runs it the places still empty, to pick for a friend.
 */
export function replacedRows(full: LeagueState, o: ReplacedFor): ReplacedRow[] {
  const view = G.viewFor(full, o.me ?? "", o.mark);
  const through = StateLogic.SpoilerLogic.latestWithResults(view);
  const points = tally(view);
  const face = facesOn(view, points);
  const now = o.now ?? Date.now();
  const person = (id: string): Who => ({ playerId: id, userId: o.userOf(id), name: full.players.find((p) => p.id === id)?.name ?? "Someone", you: id === o.me, bot: !!StateLogic.getPlayer(full, id)?.automated });
  // Each seat's own turn, at its own mark: its state's while it's catching up, else the one the server read.
  const markOf = (id: string): number | null => (G.isCatchingUp(full, id) ? (G.lateJoinOf(full, id)?.seenThrough ?? null) : id === o.me ? o.mark : (o.marks?.get(id) ?? null));
  const turns = new Map<string, ReturnType<typeof A.window>>();
  const turnOf = (id: string) => {
    if (!turns.has(id)) turns.set(id, A.window(full, id, markOf(id), now));
    return turns.get(id) ?? null;
  };
  // A place that's empty once its next episode has started is filled there and then, so there's nothing to put back.
  const refills = (id: string) => !!turnOf(id)?.watch && !G.isCatchingUp(full, id) && !G.ownPace(full);
  const log = view.midSeason?.log ?? [];
  const rows = log.flatMap((tx, i): ReplacedRow[] => {
    const [out, came] = [face(tx.droppedCastawayId), face(tx.addedCastawayId)];
    if (!out || !came || !Number.isInteger(tx.episode)) return [];
    const whose = person(tx.playerId);
    // Theirs from the episode after it was made (or after the last played, where it was late), till a later move of the same seat let them go.
    const from = Math.max(tx.episode as number, tx.seen ?? 0) + 1;
    const gone = log.slice(i + 1).find((x) => x.playerId === tx.playerId && x.droppedCastawayId === tx.addedCastawayId);
    const to = Math.min(through, Number.isInteger(gone?.episode) ? (gone!.episode as number) : through);
    const played = view.episodes.filter((e) => e.number >= from && e.number <= to && StateLogic.inPlay(view, e.number));
    const still = A.isOne(tx) && !whose.bot && (whose.you || o.runs) && turnOf(tx.playerId)?.after === tx.episode;
    return [
      {
        id: tx.id,
        episode: tx.episode as number,
        whose,
        out,
        now: came,
        swap: tx.type === "trade",
        how: tx.via === "auto" || isFilled(full, tx) ? "app" : tx.via === "for" ? "friend" : "them",
        by: tx.via === "for" && tx.by ? person(tx.by) : null,
        at: tx.at ?? null,
        since: played.length && !lasts(view) ? { points: round(played.reduce((t, e) => t + (points.get(came.id)?.weeks.get(e.number) ?? 0), 0)), episodes: played.length } : null,
        also: isIn(view, came.id) ? (StateLogic.getCastaway(view, came.id)?.ownerIds ?? []).filter((id) => id !== tx.playerId && view.players.some((p) => p.id === id)).map(person) : [],
        unseen: false,
        asked: null,
        beat: tx.passed?.[0] ? { who: face(tx.passed[0].castawayId)?.name ?? "Somebody", by: tx.passed[0].byPlayerId ? person(tx.passed[0].byPlayerId).name : null } : null,
        wanted: [...new Set(log.filter((x) => x.episode === tx.episode && x.passed?.some((p) => p.castawayId === came.id && p.byPlayerId === tx.playerId)).map((x) => x.playerId))].map(person),
        change: still,
        undo: still && o.runs && !refills(tx.playerId),
      },
    ];
  });
  // (Whoever goes first, first.)
  const goes = A.queueOf(full, through)?.order ?? [];
  const movers = [...StateLogic.WaiverLogic.movers(full)].sort((a, b) => goes.indexOf(a) - goes.indexOf(b));
  const open = o.runs && A.on(full) && !StateLogic.gameOver(view) ? movers.filter((id) => id !== o.me && !StateLogic.getPlayer(full, id)?.automated).flatMap((id) => emptyPlaces(id)) : [];
  return [...open, ...rows.reverse()].sort((a, b) => b.episode - a.episode || Number(!b.now) - Number(!a.now));

  // What's still empty on somebody else's team, as far as whoever runs it has watched: theirs to pick now, or not yet, where they haven't watched it.
  function emptyPlaces(id: string): ReplacedRow[] {
    const mark = markOf(id);
    const turn = turnOf(id);
    const stints = StateLogic.StintLogic.at(view);
    const wentIn = (c: string) => stints.exit(StateLogic.getCastaway(view, c)!, through)?.episode ?? 0;
    const mine = turn && turn.after <= through ? askedToPick(G.viewFor(full, id, turn.after), id, turn.after).lossIds : [];
    const later = mark !== null && mark < through ? A.open(full, id, through).lossIds.filter((c) => wentIn(c) > mark && !mine.includes(c)) : [];
    // One of a kind, live: the ones they've picked for, waiting on somebody who goes first.
    const waits = turn && mine.length && A.inTurn(full, "replace") ? A.waitsFor(full, id, turn.after, now).filter((x) => x.asked) : [];
    return [...mine.map((c) => [c, false] as const), ...later.map((c) => [c, true] as const)].flatMap(([c, unseen]) => {
      const out = face(c);
      const episode = wentIn(c);
      const w = waits.find((x) => x.dropId === c);
      const asked = w ? { first: w.first[0] ? person(w.first[0]) : null } : null;
      return out && episode ? [{ id: `open:${id}:${c}`, episode, whose: person(id), out, now: null, swap: false, how: null, by: null, at: null, since: null, also: [], unseen, asked, beat: null, wanted: [], change: false, undo: false }] : [];
    });
  }
}

/** Filled by the app in a waiver week, before the game went as you go: the week says so, not the move. */
const isFilled = (state: LeagueState, tx: MidSeasonLogEntry): boolean => !!tx.periodId && !!StateLogic.WaiverLogic.periods(state).find((p) => p.id === tx.periodId)?.autoFills?.includes(tx.id);
