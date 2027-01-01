import { listed } from "./list-order";
import StateLogic from "./state-logic.js";
import { draftKindOf } from "./action-items.js";
import { draftSoonOf } from "./draft-soon";
import { sortByTribe } from "./sort-by-tribe";
import { castOf, type CastFace, type GameRefIn, type UserOf } from "./game-view";
import type { LeagueState } from "./types";

// The draft room and the blind draft, for one viewer (docs/PLAN-new-design.md step 7; the mock's draft.js). Pure: the
// server reads the league, your queue and your own blind picks (season-draft.ts), and this says what the screens show.
//
// Casual first: no timer by default and nobody is picked for automatically; whoever runs the game (a Commissioner or a
// Game admin) can always pick for someone, which is how you help a friend over the phone. A turn-based draft (each
// castaway on one team) keeps its own log of picks (state-logic.js draftLog): the ticker, the order strip's faces and
// "made for someone else" come from it. A blind draft (castaways on several teams) never shows anyone's picks before
// the reveal: only who has locked in, and your own picks back to you.
//
// Spoiler-safe: faces come from your copy of the league at your mark (GhostLogic.viewFor). A draft that opens after
// episodes have results you haven't revealed (a late league) asks you to reveal them first, since who's still
// available would say who went home.

// A10 part 3's draw: nobody picks; the teams are dealt at random when it starts (state-logic.js DrawLogic). Its screens are U1's:
// here it reads as a blind draft does once revealed (the teams, no turns or clock). Part 3b's auction (AuctionLogic): sealed
// bids, read as a blind draft is (who's locked in; the teams once it settles), with the budget and what each spent.
export type DraftKind = "snake" | "blind" | "draw" | "auction";
export type DraftPhase = "waiting" | "live" | "done";

export interface DraftFace {
  id: string;
  name: string;
  photo: string | null;
  tribe: { name: string; colour: string } | null;
  /** Points so far as this game counts them, once any episode has scored; null before the season starts. */
  points: number | null;
  /** Out of the game, as far as you've seen (only on a finished draft's teams). */
  left: boolean;
  /** BACKLOG 471: their projected points for the game at this game's table (never a spoiler: the list leads with it), when projected. */
  projected?: number;
  /** The pool's own order (the cast as the season lists it: a sport's best first), for a list that ranks rather than groups. */
  rank?: number;
  /** A sport's player's jersey number (CastFace.number), shown and searched by. */
  number?: string;
}

export interface DraftSeat {
  playerId: string;
  name: string;
  userId: string | null;
  you: boolean;
  /** A computer player (bot-logic.js). */
  bot: boolean;
}

export interface DraftPick {
  /** The overall pick (1-based), its round and its place in the round. */
  n: number;
  round: number;
  inRound: number;
  playerId: string;
  /** Null for a pick made before the draft kept its log. */
  castawayId: string | null;
  /** Who made it for them (a name), when it wasn't them. */
  by: string | null;
  /** The pick timer ran out and it came from their queue. */
  auto: boolean;
}

export interface DraftClock {
  playerId: string;
  n: number;
  round: number;
  /** When this turn began (the last pick, or the start). */
  since: string | null;
  /** When the pick timer runs out; null with no timer. */
  endsAt: string | null;
  nudged: boolean;
}

/** One castaway at the auction's opening: who got them, the price (the lowest, for a place no bid filled), and the bids they beat,
 *  highest first. `why`: a bid as high that couldn't be used, their team already full or the money spent on others; in a sport's, a backup whose
 *  place they'd won, or one that would have left them short of a position (AuctionLogic). */
export interface AuctionLot {
  castawayId: string;
  playerId: string;
  price: number;
  filled: boolean;
  others: { playerId: string; bid: number; why?: "full" | "spent" | "behind" | "place" }[];
  /** The next highest bid was the same: a draw decided it. */
  tied: boolean;
}

/** The auction as it opens: each castaway won, dearest first, then the places no bid filled. */
export function auctionLots(state: LeagueState): AuctionLot[] {
  const a = state.auction;
  if (!a?.at) return [];
  const log = state.draftLog ?? [];
  const each = StateLogic.rosterSize(state);
  // A keeper came with its price but was never bid for.
  const kept = new Set(Object.entries(state.keepers?.kept ?? {}).flatMap(([p, ks]) => ks.map((k) => `${p}|${k.castawayId}`)));
  const won = log.filter((e) => typeof e.price === "number" && !kept.has(`${e.playerId}|${e.castawayId}`));
  const passed = new Map((a.passed ?? []).map((x) => [`${x.playerId}|${x.castawayId}`, x.why]));
  return won
    .map((e, i) => {
      const others = (a.bids?.[e.castawayId] ?? [])
        .filter(([p]) => p !== e.playerId && !e.filled)
        .map(([playerId, bid]): AuctionLot["others"][number] => {
          // Bids are settled from the highest down, so a higher one that lost had a full team by then, or not enough left to pay.
          const full = won.slice(0, i).filter((x) => x.playerId === playerId && !x.filled).length >= each;
          const why = passed.get(`${playerId}|${e.castawayId}`);
          return { playerId, bid, ...(why ? { why } : full && bid >= e.price! ? { why: "full" as const } : bid > e.price! ? { why: "spent" as const } : {}) };
        });
      return { castawayId: e.castawayId, playerId: e.playerId, price: e.price!, filled: !!e.filled, others, tied: others.some((o) => o.bid === e.price && !o.why) };
    })
    .sort((x, y) => Number(x.filled) - Number(y.filled) || y.price - x.price);
}

/** A sport's lineup places, and each of the cast's by the set he belongs to (hundreds of players, a dozen sets). */
function placesFor(state: LeagueState, ids: string[]): { labels: string[]; kinds: number[][]; of: number[] } {
  const { labels, kindOf } = StateLogic.AuctionLogic.places(state);
  const kinds: number[][] = [];
  const at = new Map<string, number>();
  const of = ids.map((id) => {
    const kind = kindOf(id);
    const key = kind.join();
    if (!at.has(key)) at.set(key, kinds.push(kind) - 1);
    return at.get(key)!;
  });
  return { labels, kinds, of };
}

export interface DraftGame extends GameRefIn {
  kind: DraftKind;
  /** Your seat. */
  you: string | null;
  /** Cast properties (chunk 4): what your team still needs ("Needs: 1 Interior, 1 Deck"), or null (none, or it has them). */
  needs: string | null;
  /** You run this game (Commissioner or Game admin): you can pick for anyone. */
  runs: boolean;
  /** A game scored by a sport's stats: what each stat is worth (its spec's score.points, by the sport's keys), so the room's list
   *  leads with points a game in this game's scoring (BACKLOG 350); null for any other game. */
  scoring: Record<string, number> | null;
  /** What a team's captain scores, times over, in a game with one (the first of a team picked, until they choose: BACKLOG 1186); null without. */
  captain: number | null;
  /** The draft's settings (the order, the start, the timer) are a Commissioner's. */
  commissioner: boolean;
  phase: DraftPhase;
  /** Rule 2 for a draft (lane 6 part 22): the kickoff a one-game draft closed at, once it has (its picks left unmade stay empty). */
  shut: string | null;
  scheduledAt: string | null;
  /** Before it starts (draftSoonOf): whether it's yours to start now, why it can't start yet, and who starts it. */
  startDue: boolean;
  waits: string | null;
  runBy: string | null;
  /** A time set at or after the game's first episode airs: that episode (draft-soon.ts). */
  late: number | null;
  /** What the draft can't start without (draft-soon.ts needs): Backstage's Add the cast or Invite people. */
  startNeeds: "cast" | "players" | null;
  /** The cast is in: nothing to draft until it is. */
  castReady: boolean;
  /** How many each team drafts. */
  size: number;
  /** Turn-based: everyone in the draft order; blind: everyone who has to lock in. */
  seats: DraftSeat[];
  /** Who can be drafted (everyone still in), grouped by tribe; on a finished draft, everyone on a team too. */
  cast: DraftFace[];
  /** Results you haven't revealed stand in the way of seeing who's left to draft (someone left in them): the first of them. */
  revealFirst: number | null;
  /** Turn-based: who picks at each overall pick (0-based), the picks made, and who's on the clock. */
  turns: string[];
  picks: DraftPick[];
  made: number;
  clock: DraftClock | null;
  timer: number;
  away: "wait" | "queue";
  /** Who has each castaway (turn-based: one each). */
  owners: Record<string, string[]>;
  /** Each seat's draft, in the order they picked. */
  teams: { playerId: string; castawayIds: string[] }[];
  /** The last pick can be taken back from Draft settings (it's in the log). */
  canUndo: boolean;
  /** Picks someone else made for them (or the timer did). */
  madeFor: number;
  /** Your queue: castaways you starred, in order (private). */
  queue: string[];
  /** Blind: who has locked in, your own picks (null: not locked in), and when it revealed. */
  locked: string[];
  /** An auction (step A10 part 3b): everyone's budget and the lowest bid; once it's settled, what each seat spent and the seats
   *  it left short (each pick's price is in the draft's log). */
  auction?: {
    total: number;
    floor: number;
    spent: Record<string, number> | null;
    short: string[];
    /** Places with no winning bid are filled from who's left at the lowest price, else left empty (the spec's fallback). */
    fill: boolean;
    /** The most bids one sheet holds. */
    most: number;
    /** When the bidding closes with sheets still out: the game's first episode's start; null when that isn't known. */
    closesAt: string | null;
    /** Your own sheet, once it's locked in and till it settles (nobody else's is ever read). */
    mine: { castawayId: string; bid: number; place?: number }[] | null;
    /** A sport's (lane 7 part 21): the lineup's places by their words, and which of them each of the cast can start in (`kinds`, the sets of
     *  places there are, by index into `labels`; `of`, whose is whose in the cast's order). While it can be bid in only. */
    places?: { labels: string[]; kinds: number[][]; of: number[] };
    /** Once it's settled: who went to whom and for how much, dearest first, with every other bid on them (lane 7 part 15). */
    lots: AuctionLot[];
    /** Everyone's bids are kept with it (false for one settled before they were): it can be told one castaway at a time. */
    opened: boolean;
  };
  mine: string[] | null;
  revealedAt: string | null;
}

/** Who makes overall pick `index` (0-based) in a snake draft over `order` (the classic draft-helpers' rule). */
export function snakeOwner(order: string[], index: number): string | undefined {
  const n = order.length;
  if (!n) return undefined;
  const round = Math.floor(index / n);
  const pos = index % n;
  return round % 2 === 0 ? order[pos] : order[n - 1 - pos];
}

/** The draft's kind, or null for a game with no draft (Survival Pool): the engine's (action-items.js draftKindOf). */
export function draftKind(state: LeagueState): DraftKind | null {
  return draftKindOf(state);
}


/** The pick timer in seconds (0: off), and what happens when it runs out: the game spec's draft room. */
export function draftTimer(state: LeagueState): { timer: number; away: "wait" | "queue" } {
  const room = StateLogic.gameOf(state).extras.draft;
  return { timer: room ? room.timer : 0, away: room?.away === "queue" ? "queue" : "wait" };
}

/** Who's on the clock in a live turn-based draft, since when, and when the timer runs out. Mutates nothing it shouldn't:
 *  currentDraftTurn keeps the order in step with the seats, as every read of it does. */
export function draftClock(state: LeagueState): DraftClock | null {
  if (draftKind(state) !== "snake" || !StateLogic.isDraftStarted(state)) return null;
  const turn = StateLogic.currentDraftTurn(state);
  if (!turn || turn.isComplete || !turn.playerId) return null;
  const since = state.draftTurnAt ?? state.draftStartedAt ?? state.settings.draftScheduledAt ?? null;
  const { timer } = draftTimer(state);
  const n = turn.overallPickNumber!;
  return {
    playerId: turn.playerId,
    n,
    round: turn.personalPickNumber!,
    since,
    endsAt: timer && since ? new Date(Date.parse(since) + timer * 1000).toISOString() : null,
    nudged: state.draftNudge?.n === n,
  };
}

function phaseOf(state: LeagueState, kind: DraftKind): DraftPhase {
  // Rule 2 for a draft (lane 6 part 22): shut at its game's kickoff, it's over, started or not.
  if (StateLogic.DraftLogic.shut(state)) return "done";
  if (!StateLogic.isDraftStarted(state)) return "waiting";
  if (kind === "blind") return StateLogic.BlindDraftLogic.isRevealed(state) ? "done" : "live";
  if (kind === "draw") return StateLogic.DrawLogic.drawn(state) ? "done" : "live";
  if (kind === "auction") return StateLogic.AuctionLogic.settled(state) ? "done" : "live";
  const turn = StateLogic.currentDraftTurn(state);
  return !turn || turn.isComplete ? "done" : "live";
}

function faceOf(c: CastFace, scored: boolean): DraftFace {
  return { id: c.id, name: c.name, photo: c.photo, tribe: c.tribe, points: scored ? (c.points ?? 0) : null, left: c.left, ...(c.number ? { number: c.number } : {}), ...(c.projected != null ? { projected: c.projected } : {}) };
}

/**
 * The draft as `playerId` sees it in one game. `full`: the league with air times stamped; `seen`: their mark there
 * (null: everything); `queue` and `mine`: their own queue and blind picks, read by the server for their seat only;
 * `nameOfUser`: a name for whoever made a pick for someone.
 */
export function draftView(
  game: GameRefIn,
  full: LeagueState,
  playerId: string | null,
  seen: number | null,
  userOf: UserOf,
  own: { queue: string[]; mine: string[] | null; bids?: { castawayId: string; bid: number; place?: number }[] | null },
  nameOfUser: (userId: string) => string | null
): DraftGame | null {
  const kind = draftKind(full);
  if (!kind) return null;
  const phase = phaseOf(full, kind);
  const view = StateLogic.GhostLogic.viewFor(full, playerId, seen) as LeagueState;
  const hidden = StateLogic.SpoilerLogic.hiddenEpisodes(full, seen);
  // Results past your mark only shut the draft when someone left (or came back) in them: who's left to draft would give it away. Otherwise
  // (a sport, whose games fill in live; an episode nobody went home in) you draft from the cast and points as you've seen them.
  const hiddenIds = new Set(hidden.map((e) => e.id));
  const leftUnseen = full.castaways.some((c) => (c.exitEpisodeId && hiddenIds.has(c.exitEpisodeId)) || (c.stints ?? []).some((s) => hiddenIds.has(s.from ?? "") || hiddenIds.has(s.out ?? "")));
  const size = StateLogic.rosterSize(full);
  const role = game.yourRole;
  const nameOf = (id: string) => full.players.find((p) => p.id === id)?.name ?? "someone";
  const seat = (id: string): DraftSeat => ({ playerId: id, name: nameOf(id), userId: userOf(id), you: id === playerId, bot: !!full.players.find((p) => p.id === id)?.automated });

  // The cast as you've seen it, tribe by tribe. Points only once an episode has scored: before that it's the tribe.
  const faces = new Map(castOf(view).map((c) => [c.id, c]));
  const scored = StateLogic.SpoilerLogic.latestWithResults(view) > 0;
  const order = sortByTribe(listed(view), view).map((c) => c.id);
  // Each team as it was drafted (whatever happened to them since), in the order they were picked where the log says.
  const log = kind !== "blind" ? (full.draftLog ?? []) : [];
  // By seat and castaway: in a shared draw the same castaway is dealt to several (step A10 part 3).
  const pickedAt = new Map(log.map((e) => [`${e.playerId}|${e.castawayId}`, e.n]));
  const places = new Map(listed(view).map((c, i) => [c.id, i]));
  // Yours as you picked it, whatever way that was: the first is your captain (BACKLOG 1186). Nobody else's private picks say their order: who their captain is stays theirs.
  const yours = new Map(playerId ? StateLogic.PickOrder.drafted(full, playerId).map((id, i) => [id, i]) : []);
  const teams =
    phase === "waiting"
      ? []
      : full.players
          .map((p) => ({
            playerId: p.id,
            castawayIds: StateLogic.originalDraftPicks(full, p.id)
              .map((c) => c.id)
              .sort((a, b) => (p.id === playerId ? (yours.get(a) ?? 1e9) - (yours.get(b) ?? 1e9) : 0) || (pickedAt.get(`${p.id}|${a}`) ?? 1e9) - (pickedAt.get(`${p.id}|${b}`) ?? 1e9) || (places.get(a) ?? 1e9) - (places.get(b) ?? 1e9)),
          }))
          .filter((t) => t.castawayIds.length);
  const onTeams = new Set(teams.flatMap((t) => t.castawayIds));
  // Round e3x: only the game's pool (PoolLogic: its teams, the positions that score at its table, a property), as the engine's free
  // agents are; someone already on a team stays listed with them.
  const inPool = StateLogic.PoolLogic.test(full);
  const cast = order.filter((id) => (!faces.get(id)?.left || (phase === "done" && onTeams.has(id))) && (inPool(id) || onTeams.has(id))).map((id) => ({ ...faceOf(faces.get(id)!, scored), rank: places.get(id) }));

  const owners: Record<string, string[]> = {};
  for (const c of listed(full)) if ((c.ownerIds ?? []).length) owners[c.id] = [...c.ownerIds];

  const base = {
    ...game,
    kind,
    you: playerId,
    needs: playerId ? StateLogic.CompositionLogic.needsLine(full, StateLogic.Core.ownedCastawayIds(full, playerId)) : null,
    runs: role === "commissioner" || role === "admin",
    commissioner: role === "commissioner",
    phase,
    shut: StateLogic.DraftLogic.shut(full) ? StateLogic.DraftLogic.shutsAt(full) : null,
    scheduledAt: full.settings.draftScheduledAt ?? null,
    ...((soon) => ({ startDue: !!soon?.startDue && role === "commissioner", waits: soon?.waits ?? null, runBy: soon?.runBy ?? null, late: soon?.late ?? null, startNeeds: soon?.needs ?? null }))(phase === "waiting" ? draftSoonOf(full, game.runnerIds) : null),
    castReady: view.castaways.some((c) => c.status === "active"),
    captain: StateLogic.ActiveRosterLogic.captainTimes(full) || null,
    scoring: ((sc) => (sc?.by === "stats" && sc.points && Object.keys(sc.points).length ? sc.points : null))(StateLogic.gameOf(full).score as { by?: string; points?: Record<string, number> } | undefined),
    size,
    cast,
    // A game at your own pace drafts together at its start, on the cast as it stood then (sync point 1): what's past it never
    // shuts the room.
    revealFirst: phase !== "done" && leftUnseen && !StateLogic.GhostLogic.ownPace(full) ? hidden[0].number : null,
    ...draftTimer(full),
    owners,
    queue: own.queue.filter((id) => faces.has(id)),
  };

  if (kind === "blind") {
    const B = StateLogic.BlindDraftLogic;
    const seats = B.eligiblePlayers(full).map((p) => seat(p.id));
    return {
      ...base,
      seats,
      turns: [],
      picks: [],
      made: full.draftPicksMade,
      clock: null,
      // Nothing about anyone's picks before the reveal.
      teams: phase === "done" ? teams : [],
      canUndo: false,
      madeFor: 0,
      locked: B.lockedPlayerIds(full),
      mine: phase === "live" ? own.mine : null,
      revealedAt: full.blindDraft?.revealedAt ?? null,
    };
  }

  if (kind === "auction") {
    const A = StateLogic.AuctionLogic;
    return {
      ...base,
      seats: A.eligiblePlayers(full).map((p) => seat(p.id)),
      turns: [],
      picks: [],
      made: full.draftPicksMade,
      clock: null,
      // Nothing about anyone's bids before it settles.
      teams: phase === "done" ? teams : [],
      canUndo: false,
      madeFor: 0,
      locked: A.lockedPlayerIds(full),
      mine: null,
      revealedAt: full.auction?.at ?? null,
      auction: {
        total: StateLogic.PriceLogic.config(full)?.total ?? 0,
        floor: StateLogic.PriceLogic.config(full)?.floor ?? 0,
        spent: phase === "done" ? (full.auction?.spent ?? {}) : null,
        short: phase === "done" ? (full.auction?.short ?? []) : [],
        fill: StateLogic.PriceLogic.config(full)?.fallback !== "short",
        most: A.maxBids(full),
        // (From an episode that had aired, at your own pace, no airtime closes it: AuctionLogic.due.)
        closesAt: phase === "live" && !(StateLogic.GhostLogic.ownPace(full) && !full.settings.startedTogether) ? (full.episodes.find((e) => e.number === StateLogic.startEpisode(full))?.airsAt ?? null) : null,
        mine: phase === "live" ? (own.bids ?? null) : null,
        ...(phase !== "done" && A.byPosition(full) ? { places: placesFor(full, cast.map((c) => c.id)) } : {}),
        lots: phase === "done" ? auctionLots(full) : [],
        opened: phase === "done" && !!full.auction?.bids,
      },
    };
  }

  if (kind === "draw") {
    return {
      ...base,
      seats: StateLogic.BlindDraftLogic.eligiblePlayers(full).map((p) => seat(p.id)),
      turns: [],
      picks: [],
      made: full.draftPicksMade,
      clock: null,
      teams,
      canUndo: false,
      madeFor: 0,
      locked: [],
      mine: null,
      revealedAt: full.draw?.at ?? null,
    };
  }

  const clock = draftClock(full);
  const draftOrder = [...full.draftOrder];
  // Step A10 part 4: with keepers, a seat takes a turn only in the rounds they leave it (the engine's own turns).
  const kept = StateLogic.KeeperLogic.anyKept(full) ? StateLogic.KeeperLogic.turns(full, draftOrder) : null;
  const turns = kept ? kept.map((t) => t.playerId) : Array.from({ length: draftOrder.length * size }, (_, i) => snakeOwner(draftOrder, i)!);
  const at = new Map(log.map((e) => [e.n, e]));
  const made = full.draftPicksMade;
  const n = draftOrder.length || 1;
  const picks: DraftPick[] = Array.from({ length: made }, (_, i) => {
    const e = at.get(i + 1);
    const t = kept?.[i];
    return {
      n: i + 1,
      round: t ? t.round + 1 : Math.floor(i / n) + 1,
      inRound: t ? kept!.slice(0, i).filter((x) => x.round === t.round).length + 1 : (i % n) + 1,
      playerId: e?.playerId ?? turns[i],
      castawayId: e?.castawayId ?? null,
      by: e?.by ? (nameOfUser(e.by) ?? "someone") : null,
      auto: !!e?.auto,
    };
  });
  const last = log[log.length - 1];
  return {
    ...base,
    seats: draftOrder.map(seat),
    turns,
    picks,
    made,
    clock,
    teams,
    canUndo: !!last && last.n === made && (full.castaways.find((c) => c.id === last.castawayId)?.ownerIds ?? []).includes(last.playerId),
    madeFor: log.filter((e) => e.by || e.auto).length,
    locked: [],
    mine: null,
    revealedAt: null,
  };
}
