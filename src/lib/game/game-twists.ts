import type { LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import type { CutStand } from "./cut-stand";
import { scoredEpisodes } from "./team-episode-breakdown";

// A game's twists as one seat may see them (docs/PLAN-start-a-game-gpt.md U1 step 2; BACKLOG 40): what the engine already works out
// on the viewer's own copy (game-view.ts's `view`, cut at their mark), for the game's own page to draw where the grammar puts each
// one (src/lib/game/game-page): your captain for the next episode, a pool's lives and mulligans and whether you can buy back in, your
// group slots, the next cut and who it has knocked out, the next episode whose points multiply, what bounties have moved, and the
// budget each team has left. Secret roles and a twist chosen by the top scorer live on the server (secret-roles.ts, twists.ts):
// their own routes, read by the page. Each field null when the game doesn't have it. Pure, for the tests.

export interface GameTwists {
  /** Your captain going into the next episode and what they score at (score.captain). BACKLOG 471 (13): a team's with no lineup (best
   *  ball, a sport's draft where everyone counts) for its episode, the last one once it's played. There's always one (BACKLOG 1186):
   *  `named`, whoever you last chose, while they're playing; else your first pick who is. */
  captain: {
    episode: number;
    epId: string;
    castawayId: string | null;
    times: number;
    /** Whoever you last chose, playing or not; null: nobody yet. */
    named: string | null;
    /** Who it can be as things stand: your starters, or your team with no lineup. */
    among: string[];
    /** Your team, first picked first: who it falls to. */
    order: string[];
    /** Last time's captain, in a game where nobody is twice in a row (score.captain.rest); null anywhere else. */
    rests: string | null;
    /** A team with no lineup: chosen on its own (the captain route), not with a lineup. */
    team: boolean;
    /** While it can still change. */
    open: boolean;
    /** A sport's whole team: what each of them has brought you so far, the weeks they were captain multiplied. Null anywhere else (a lineup's weeks say theirs). */
    made: Record<string, number> | null;
  } | null;
  /** A Survival Pool's lives or mulligans (score.lives, score.mulligans, score.buyback): what's left, out since when, and whether
   *  buying back in is open to you now. */
  pool: { lives: number | null; livesOf: number | null; mulligans: number | null; mulligansOf: number; out: number | null; buyBack: boolean; buybacks?: { left: number; of: number; cost: number; open?: boolean } | null } | null;
  /** Your group slots going into the next episode (get.groups): each slot's standing and its group's name. */
  slots: { slot: number; status: "held" | "void" | "dropped" | "waiting" | "empty"; group: string | null; groupId: string | null; members: string[]; endedAt?: number | null; why?: string[] }[] | null;
  /** The groups a slot can pick going into the next episode, and that episode's id (the group-slots route's). Round 5 (B2): each
   *  group's people (castaway ids) and, in an exclusive game, the seats already holding it for that episode (`heldBy`). */
  offered: { epId: string; groups: { id: string; name: string; size: number; members?: string[]; heldBy?: string[] }[] } | null;
  /** The next cut (rank.cut): the episode it falls after (null: at a phase, or none left), the phase by name, how many go. */
  /** `stand`: what that cut goes by as things stand, seat by seat (cut-stand.ts), as far as you've seen. */
  cut: { after: number | null; phase: string | null; out: number | "half"; stand?: CutStand | null } | null;
  /** Seats knocked out (a cut, a race won, a pool's lives), as far as you've seen. */
  out: string[];
  /** Round 5 (B2, Designs needed 10): the episode you were knocked out after (a cut, a race won), as far as you've seen; null while
   *  you're in, or in a game that knocks nobody out. */
  outAfter?: number | null;
  /** The next episode whose points multiply (score.times), and by how much. */
  times: { episode: number; times: number } | null;
  /** Bounties (score.bounty): each seat's points from them so far, by player id. */
  bounty: Record<string, number> | null;
  /** A salary cap's room left or a stock market's cash, by player id. */
  budget: Record<string, number> | null;
}

/** The game's twists for `me` (no seat: "") at the viewer's mark; `next` the episode moves are for now; `last` the season's (or
 *  span's) last episode, so a multiplied finale is found though your copy stops at your mark (which episode multiplies is the
 *  spec's, not a result). */
/** The next cut of a game's first cut rule (rank.cut) after `through` (the latest results): the episode it falls after (null: at a
 *  phase), how many go. None past the game's own last episode (a stage, or a game that ends before the season does: no "Next cut ·
 *  after Ep 6" on a guillotine over Ep 1 to 4). The page's, the Games row's and the watch along's (couch-hub.ts, live-games.ts). */
export function nextCut(rule: { at: { every?: number | null; episode?: number | null; phase?: string | null }; out: number | "half" }, from: number, through: number, last: number | null): GameTwists["cut"] {
  const every = rule.at.every;
  const after = every ? from - 1 + every * Math.max(1, Math.ceil((through - (from - 1) + 1) / every)) : rule.at.episode && rule.at.episode > through ? rule.at.episode : null;
  return after != null && last != null && after > last ? null : { after: after ?? null, phase: rule.at.phase ?? null, out: rule.out };
}

/** What each of a seat's whole team has brought it, up to and with episode `to`: each episode as the engine counts it, its captain's multiplied. */
function madeBy(view: LeagueState, me: string, to: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ep of view.episodes ?? []) {
    if (ep.number > to || !ep.statLines || !StateLogic.inPlay(view, ep.number)) continue;
    const { lines } = StateLogic.ActiveRosterLogic.episodeScore(view, ep, me) as { lines: { castawayId: string; points: number }[] };
    for (const l of lines) out[l.castawayId] = StateLogic.roundPoints((out[l.castawayId] ?? 0) + l.points);
  }
  return out;
}

export function twistsOf(view: LeagueState, me: string, next: number, teams: Map<string, string[]>, last: number | null = null): GameTwists {
  const S = StateLogic;
  const seat = me !== "";
  const through = S.SpoilerLogic.latestWithResults(view);
  const episodes = [...(view.episodes ?? [])].sort((a, b) => a.number - b.number);
  const nextEp = episodes.find((e) => e.number === next) ?? null;

  const times = S.ActiveRosterLogic.captainTimes(view);
  // A captain of a team with no lineup: the episode to play, else the last there is (its game under way or played, its captain as it counted).
  const A = S.ActiveRosterLogic;
  const team = times > 0 && !A.activeSlots(view);
  const capEp = nextEp ?? (team ? (episodes.filter((e) => e.number <= (last ?? next)).at(-1) ?? null) : null);
  const captain = seat && times > 0 && capEp && A.captainIn(view, capEp.number) && S.Core.ownedCastawayIds(view, me).length
    ? {
        episode: capEp.number,
        epId: capEp.id,
        castawayId: A.captainFor(view, capEp.id, me),
        times,
        named: [...episodes].reverse().find((e) => e.number <= capEp.number && e.captains && me in e.captains)?.captains?.[me] ?? null,
        among: A.captainChoices(view, capEp, me).map((x) => x.castawayId),
        order: S.PickOrder.of(view, me),
        rests: A.captainBefore(view, capEp, me),
        team,
        open: !A.isLineupLocked(view, capEp.id),
        made: team && S.StatsLogic.wholeTeam(view) ? madeBy(view, me, capEp.number) : null,
      }
    : null;

  const parts = S.PickEmLogic.parts(view);
  let pool: GameTwists["pool"] = null;
  if (seat && parts && (parts.lives || parts.mulligans || parts.buyback)) {
    const h = S.pickEmHistory(view, me);
    const out = h.out ?? null;
    pool = {
      lives: parts.lives ? (h.lives ?? parts.lives) : null,
      livesOf: parts.lives,
      // The history carries the mulligans LEFT (Seq.poolTally counts them down), not those used.
      mulligans: parts.mulligans ? Math.max(0, h.mulligans ?? parts.mulligans) : null,
      mulligansOf: parts.mulligans,
      out,
      // A buyback is automatic (Seq.poolEmptied, the night the lives run out): someone out had none left or was past its deadline
      // that night, so this holds only should a buyback still be left and in time for the night they went out.
      buyBack: !!parts.buyback && out !== null && (h.buybacks ?? 0) > 0 && S.PickEmLogic.canBuyBack(view, parts.buyback, out),
      // Round 5 (B2): the buy-backs left, of how many, and what one costs, for the pick sheet's line.
      // `open`: whether a night that empties your lives in the next episode would still buy back (E3: "Buy back once" offered at Ep 12
      // and 13, long after the merge closed it).
      buybacks: parts.buyback ? { left: Math.max(0, h.buybacks ?? parts.buyback.times), of: parts.buyback.times, cost: parts.buyback.cost, open: S.PickEmLogic.canBuyBack(view, parts.buyback, next) } : null,
    };
  }

  const cfg = S.GroupSlotLogic.config(view);
  let slots: GameTwists["slots"] = null;
  let offeredOut: GameTwists["offered"] = null;
  // (Knocked out, Round 5's review: no slot is theirs to fill, as no lineup is.)
  if (seat && cfg && nextEp && !(S.KnockoutLogic.on(view) && S.KnockoutLogic.isOut(view, me))) {
    const on = S.GroupSlotLogic.offered(view, next);
    const offered = on.groups;
    // In an exclusive game (while the groups cover everyone), who already holds each group for the episode, by the route's own rule.
    const holders = (id: string) => {
      const o = S.GroupSlotLogic.heldBy(view, me, next, id);
      return o ? [o.id] : [];
    };
    offeredOut = { epId: nextEp.id, groups: offered.map((g) => ({ id: g.id, name: g.name, size: g.members.length, members: g.members.slice(), heldBy: holders(g.id) })) };
    slots = Array.from({ length: cfg.slots }, (_, slot) => {
      const st = S.GroupSlotLogic.standing(view, me, slot, next);
      const id = st.pick?.id ?? null;
      // A group no longer on offer (dropped: re-paired) is named as it was when it was picked.
      const then = id && st.from ? S.GroupSlotLogic.record(view, st.from - 1)?.end.groups.find((g) => g.id === id)?.name : null;
      return { slot, status: st.status, group: id ? (offered.find((g) => g.id === id)?.name ?? then ?? null) : null, groupId: id, members: st.members.length ? st.members : (st.pick?.members ?? []), endedAt: st.endedAt ?? null, why: st.why ?? [] };
    });
  }

  const ko = S.KnockoutLogic.parts(view);
  const first = ko?.cuts?.[0];
  const cut0: GameTwists["cut"] = first ? nextCut(first, S.GhostLogic.startFor(view, me) ?? 1, through, last) : null;
  const stand = first ? S.KnockoutLogic.standing(view) : null;
  // One that waits for somebody to watch its episode is still the next (KnockoutLogic.waitsForAll), however far you've seen.
  const cut: GameTwists["cut"] = first && stand?.waits ? { after: stand.waits.after, phase: null, out: first.out, stand } : cut0 ? { ...cut0, stand } : null;
  const out = ko ? (view.players ?? []).map((p) => p.id).filter((id) => S.KnockoutLogic.isOut(view, id)) : [];
  const outAfter = ko && seat ? S.KnockoutLogic.outOf(view, me) : null;

  let multiplied: GameTwists["times"] = null;
  const lastN = Math.max(last ?? 0, episodes.at(-1)?.number ?? 0);
  for (let n = through + 1; n <= lastN; n++) {
    const t = S.ActiveRosterLogic.timesFor(view, n);
    if (t !== 1) {
      multiplied = { episode: n, times: t };
      break;
    }
  }

  const b = S.BountyLogic.of(view);
  let bounty: GameTwists["bounty"] = null;
  if (b) {
    const exits = S.BountyLogic.exitsOf(view);
    bounty = {};
    for (const ep of scoredEpisodes(view)) for (const [pid, pts] of S.BountyLogic.episodeLines(view, ep, b, exits) ?? []) bounty[pid] = (bounty[pid] ?? 0) + pts;
  }

  let budget: GameTwists["budget"] = null;
  if (S.MarketLogic.on(view)) {
    budget = {};
    for (const p of view.players ?? []) {
      const c = S.MarketLogic.cash(view, p.id);
      if (c !== null) budget[p.id] = c;
    }
  } else if (!S.PaidLogic.on(view)) {
    const cap = S.BudgetLogic.cap(view);
    if (cap !== null) {
      const prices = S.PriceLogic.prices(view);
      budget = Object.fromEntries([...teams].map(([pid, team]) => [pid, cap - S.BudgetLogic.cost(team, prices)]));
    }
  }

  return { captain, pool, slots, offered: offeredOut, cut, out, outAfter, times: multiplied, bounty, budget };
}
