import type { LeagueState, WaiverPair, WaiverPeriod, WaiverResult } from "./types";
import StateLogic from "./state-logic.js";
import { seatDone, type SeatDone } from "./seat-done.js";
import { castawayEventStats } from "./active-roster-rows";
import { telling } from "./episode-view";
import { castOf, type CastFace, type GameRefIn, type UserOf } from "./game-view";
import { ruleAnswers } from "@/lib/game/waiver-sentences";
import { movesMade, type PickTurn } from "./pick-view";

// A sport's waivers as one player reads them (docs/PLAN-new-design.md step 6a; the mock's waivers.js, "simple"): the week that's running in one of your
// games, how many you can drop for somebody free, your whole team, who's free, your own claim (one spot at a time), the picking order, and the last run
// in picking order. Built from your copy of the league at your mark (GhostLogic.viewFor), so a week opened by an episode you haven't revealed is only
// "reveal Episode N first". Your claim is passed in: it's private (src/lib/server/waivers.js), read for you alone. A show's game has no week: what's
// here of one is whoever's yours to pick (pick-view.ts). Pure, for the tests.

export interface WaiverFace {
  id: string;
  name: string;
  photo: string | null;
  group: { name: string; colour: string } | null;
  /** Points as this game counts them. */
  points: number;
  /** The episode they left in, when out. */
  out: number | null;
  /** One quiet positive thing they've done, by the rulebook's words ("Individual immunity win ×2"). */
  tag: string | null;
  /** A game scored by moments: its own points by episode, its last eight through the latest with results (null once out), so the
   *  page's bars add up to `points` (lane 3 part 5: the season's stats read the couch's first moments game's table, Jelly 7.5 on
   *  Best Ball's waivers where its own table and My team said 6). */
  weeks?: (number | null)[];
}

export interface WaiverMove {
  playerId: string;
  userId: string | null;
  name: string;
  you: boolean;
  add: WaiverFace | null;
  drop: WaiverFace | null;
  /** Which choice it was, 1-based (exclusive leagues only say it when it wasn't the first). */
  choice: number | null;
  /** "2nd choice: jordan got Sharonda first." */
  why: string;
}

export interface WaiverRunView {
  periodId: string;
  /** The episode whose results opened the week. */
  episode: number;
  at: string;
  /** In picking order: who got whom, and why. */
  moves: WaiverMove[];
  /** Free agency's moves since, newest last. */
  freeAgency: WaiverMove[];
}

export interface WaiverWeek extends GameRefIn {
  playerId: string;
  /** You can't score any more, as far as you've seen (seat-done.js): nothing here is asked of you, and a claim would count for nothing. */
  done: SeatDone | null;
  /** Shared ownership: anyone can have the same castaway, so no order and no backups. */
  shared: boolean;
  /** A show's, which replaces as you go (StateLogic.AsYouGoLogic): no weeks, so nothing below about one is ever set. `turn`: what's yours to choose now, or
   *  who's just come in (pick-view.ts pickTurn); `replaced`: how many it's replaced as far as you've watched, on the Replacements page. */
  asYouGo: boolean;
  turn: PickTurn | null;
  replaced: number;
  /** The week's episode isn't revealed yet: reveal it first. */
  revealFirst: number | null;
  /** When the week's claims run (open) or it closes (a held week), said to every seat, revealed or not: the schedule sets it (a day
   *  before the next episode airs), never a result (round e3m: a seat behind was told nothing until it revealed). */
  closes: string | null;
  /** A swap window open this week (optional swaps), said to every seat, revealed or not: when one opens is the schedule's or whoever
   *  runs the game's, never a result's. `left`: your swaps still unused (none claimed, none made); null behind, when who's free depends
   *  on an episode you haven't seen (the user, 2026-12-10: "even if someone's team is full, are they appropriately alerted that they
   *  could swap players?"). */
  window: { swaps: number; left: number | null } | null;
  /** The latest swap window you may see that closed with none of your swaps used, and how many it had. */
  missedWindow: { episode: number; swaps: number } | null;
  /** The next episode whose results open a window on the schedule, or null (windows by hand only, or none left). */
  nextWindow: number | null;
  /** none: no week running; open: picks in until `due`; processed: free agency until `until`. */
  stage: "none" | "open" | "processed";
  period: { id: string; episode: number; window: boolean; swaps: number; due: string | null; until: string | null } | null;
  swapsAllowed: number;
  swapsLeft: number;
  /** Your team: still in first, then who's out. */
  team: WaiverFace[];
  /** The episode the faces' `weeks` end at (the latest with results), when they carry the game's own. */
  weeksThrough: number | null;
  /** Who you may pick: free agents (shared: anyone still in who isn't yours), most points first. */
  free: WaiverFace[];
  /** Lane 2 (the user's third waiver question, "is the player pool shared or exclusive"): who holds each castaway still in that isn't
   *  yours, by castaway id (shared: every holder of someone free; exclusive: the one team of someone taken), and the taken ones
   *  (exclusive only), most points first. As far as your mark shows (only while `free` is). */
  holders: Record<string, { playerId: string; userId: string | null; name: string }[]>;
  taken: WaiverFace[];
  /** Your own pick for each spot, first choice first. */
  spots: { dropId: string; addIds: string[] }[];
  /** Picking order, first pick first (exclusive leagues). */
  order: { playerId: string; userId: string | null; name: string; you: boolean; points: number }[];
  orderBy: "leastPoints" | "rolling" | "mostPoints";
  /** Free agency after a run, first come, first served. */
  freeAgency: boolean;
  /** The last run you may see. */
  run: WaiverRunView | null;
  /** Every run you may see, oldest first (each week's moves where they happened: Episodes, 2026-10-31). */
  runs: WaiverRunView[];
  /** The game's over as far as you've seen (lane 7 part 7 (2)): its last episode with results, else null. The page then says it's
   *  over and lists `season`, never "Nothing to do this week". */
  over: number | null;
  /** Every move the season logged that you may see (a run's, free agency's), oldest first, each with the episode whose results opened it. */
  season: (WaiverMove & { episode: number | null })[];
  /** How it works here: the two answers and When moves happen. */
  how: {
    swap: string;
    order: string;
    lanes: { episodes: number[]; now: number; swap: boolean[] };
  };
}

/** A castaway's points and tag by name, counted from the season's facts (the Cast tab's numbers), when the server has them. */
export type FactsOf = (name: string) => { points: number; tag: string | null } | null;

/** FactsOf over a facts state (season-stats.ts seasonFactsFor): points and the best positive moment, as the Cast tab counts them. */
export function factsOf(facts: LeagueState): FactsOf {
  const byName = new Map(facts.castaways.map((c) => [c.name, c.id]));
  const memo = new Map<string, { points: number; tag: string | null }>();
  return (name) => {
    const id = byName.get(name);
    if (!id) return null;
    if (!memo.has(name)) memo.set(name, { points: castawayEventStats(facts, id).total, tag: tagOf(facts, id) });
    return memo.get(name)!;
  };
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

/** One quiet positive tag: the moment that's earned them the most, in the rulebook's words; never one that tells a secret role while
 *  they're still in (episode-view.ts telling). */
function tagOf(view: LeagueState, castawayId: string): string | null {
  const tells = telling(view);
  const who = view.castaways.find((c) => c.id === castawayId);
  const best = castawayEventStats(view, castawayId)
    .byType.filter((s) => s.points > 0 && !(who && tells(who, s.type)))
    .sort((a, b) => b.points * b.count - a.points * a.count)[0];
  return best ? `${best.label}${best.count > 1 ? ` ×${best.count}` : ""}` : null;
}

function faceOf(view: LeagueState, c: CastFace | undefined, scored: FactsOf | null): WaiverFace | null {
  if (!c) return null;
  const f = scored?.(c.name);
  // A game scored by moments: its own points (lane 3 part 2: one number a fact; the season's facts at the show's default table read
  // Danny "2 points" here where the game's board said 1.5). Else the season's (an Outlast's free castaways all earn alike).
  const pieces = StateLogic.piecesOf(view);
  const own = pieces.hasActiveRoster || pieces.hasBestBall ? c.points : null;
  return {
    id: c.id,
    name: c.name,
    photo: c.photo,
    group: c.tribe,
    points: own ?? f?.points ?? c.points ?? 0,
    out: c.out,
    tag: c.left ? null : f ? f.tag : tagOf(view, c.id),
    ...(own != null ? { weeks: ownWeeks(view, c.id, c.out) } : {}),
  };
}

/** A castaway's points by episode at the game's own scoring (castawayEventStats' count, one episode at a time): the last eight
 *  through the latest with results, null after the episode they left in (while they were gone, for one who came back). */
function ownWeeks(view: LeagueState, castawayId: string, out: number | null): (number | null)[] {
  const latest = StateLogic.SpoilerLogic.latestWithResults(view);
  const byNumber = new Map(view.episodes.map((e) => [e.number, e]));
  const weeks: (number | null)[] = [];
  const c = StateLogic.getCastaway(view, castawayId);
  const stints = c?.stints ? StateLogic.StintLogic.at(view) : null;
  for (let n = Math.max(1, latest - 7); n <= latest; n++) {
    const ep = byNumber.get(n);
    if (stints ? !stints.playedIn(c, n) : out != null && n > out) weeks.push(null);
    else if (!ep || !StateLogic.inPlay(view, n)) weeks.push(0);
    else
      weeks.push(
        StateLogic.ActiveRosterLogic.episodeEvents(view, ep)
          .filter((sev) => sev.castawayId === castawayId)
          .reduce((t: number, sev) => StateLogic.roundPoints(t + StateLogic.ActiveRosterLogic.eventPoints(view, sev, n)), 0)
      );
  }
  return weeks;
}

/** A run's results as moves, in picking order: whoever got somebody. */
function movesOf(view: LeagueState, results: WaiverResult[], me: string, faces: Map<string, CastFace>, userOf: UserOf, scored: FactsOf | null): WaiverMove[] {
  const shared = view.settings.ownershipMode === "shared";
  const name = (id: string | undefined | null) => (id ? (faces.get(id)?.name ?? "someone") : "someone");
  const who = (id: string | undefined) => (id === me ? "you" : (view.players.find((p) => p.id === id)?.name ?? "someone"));
  return results
    .filter((r) => r.outcome === "got")
    .map((r) => {
      const player = view.players.find((p) => p.id === r.playerId);
      const pass = r.passed[0];
      const lost = pass
        ? pass.reason === "ahead"
          ? `${who(pass.byPlayerId)} got ${name(pass.castawayId)} first`
          : pass.reason === "cap"
            ? `${name(pass.castawayId)} would have taken the team past the cap`
            : pass.reason === "cash"
              ? `${name(pass.castawayId)} cost more than the cash on hand`
              : `${name(pass.castawayId)} was already gone`
        : "";
      const choice = r.choice ?? 1;
      return {
        playerId: r.playerId,
        userId: userOf(r.playerId),
        name: player?.name ?? "someone",
        you: r.playerId === me,
        add: faceOf(view, r.castawayId ? faces.get(r.castawayId) : undefined, scored),
        drop: faceOf(view, r.droppedCastawayId ? faces.get(r.droppedCastawayId) : undefined, scored),
        choice,
        why: shared || choice === 1 ? "1st choice" : `${ordinal(choice)} choice: ${lost}`.replace(/: $/, ""),
      } satisfies WaiverMove;
    });
}

/** How waivers work in this game, as players read it: the two answers and When moves happen (Backstage's What players see too). */
export function waiverHow(view: LeagueState): WaiverWeek["how"] {
  const answers = ruleAnswers(view);
  const by = view.settings.replenishOrderBy || "rolling";
  const shared = view.settings.ownershipMode === "shared";
  return {
    swap: answers.swap,
    // Simple waivers' words for the standings orders; rolling keeps classic's.
    order: shared ? answers.order : by === "leastPoints" ? "Fewest points picks first." : by === "mostPoints" ? "Most points picks first." : answers.order,
    lanes: lanesOf(view, Math.max(0, StateLogic.SpoilerLogic.latestWithResults(view))),
  };
}

/** When moves happen: a few episodes either side of now, and which ones open a window. */
function lanesOf(view: LeagueState, now: number) {
  const W = StateLogic.WaiverLogic;
  const total = Math.max(13, ...view.episodes.map((e) => e.number));
  const first = Math.max(1, now - 2);
  const episodes = Array.from({ length: 10 }, (_, i) => first + i).filter((n) => n < total);
  return { episodes, now, swap: episodes.map((n) => W.windows(view).swaps > 0 && W.isWindowEpisode(view, n)) };
}

/** A show's game has no week: its turn (the server's to work out) and how many it's replaced, and nothing else to say here. */
function noWeek(game: GameRefIn, view: LeagueState, playerId: string): WaiverWeek {
  return {
    ...game, playerId, done: seatDone(view, playerId), shared: StateLogic.MidSeasonLogic.isShared(view, "replace"), asYouGo: true, turn: null, replaced: movesMade(view),
    window: null, missedWindow: null, nextWindow: null, over: null, season: [], revealFirst: null, closes: null, stage: "none", period: null, swapsAllowed: 0, swapsLeft: 0,
    team: [], weeksThrough: null, free: [], holders: {}, taken: [], spots: [], order: [], orderBy: "leastPoints", freeAgency: false, run: null, runs: [],
    how: { swap: "", order: "", lanes: { episodes: [], now: 0, swap: [] } },
  };
}

/**
 * Your waiver week in one game, or null when the game has no waivers (a show's: when it never replaces anybody, and hasn't). `full`: the league's state (its waiver clock run);
 * `seen`: your mark (null: everything); `pairs`: your own claim for the week running, read for you alone; `scored`: points and
 * tags from the season's facts (else the game's own, which Outlast doesn't count by moments).
 */
export function waiverWeek(game: GameRefIn, full: LeagueState, playerId: string, seen: number | null, userOf: UserOf, pairs: WaiverPair[] | null, scored: FactsOf | null = null): WaiverWeek | null {
  const W = StateLogic.WaiverLogic;
  if (!W.supported(full)) return null;
  const view = StateLogic.GhostLogic.viewFor(full, playerId, seen);
  const A = StateLogic.AsYouGoLogic;
  if (A.kind(full)) return A.on(full) || movesMade(view) ? noWeek(game, view, playerId) : null;
  const current = W.current(view);
  // At your own pace a seat's copy stops at its mark, so a week opened by an episode further on isn't in it at all, while a shared game
  // runs it on the clock (round e3m: the Fan, at Ep 1, was told nothing before Ep 4's week ran). Its time and whether it's a window
  // are the schedule's, never a result's: said from the full season, like a week the copy holds but hides.
  const fullCur = W.current(full);
  // (Whatever older week the copy still holds, hidden: the open one is the game's.)
  const ahead = fullCur && fullCur.phase === "open" && Number.isInteger(seen) && fullCur.episode > (seen as number) && (!current || current.id !== fullCur.id) ? fullCur : null;
  const week = ahead ?? current;
  if (!W.enabled(view) && !week) return null;
  const faces = new Map(castOf(view).map((c) => [c.id, c]));
  const shared = view.settings.ownershipMode === "shared";
  const done = seatDone(view, playerId);
  const inRotation = W.rotation(view).includes(playerId) && !done;
  const hidden = !!current?.hidden || !!ahead;
  const live = !!current && !hidden && inRotation;
  const stage: WaiverWeek["stage"] = !current || hidden || done ? "none" : current.phase === "open" ? "open" : "processed";
  const mine = view.castaways.filter((c) => c.ownerIds.includes(playerId));
  const team = [...mine.filter((c) => c.status !== "eliminated"), ...mine.filter((c) => c.status === "eliminated")]
    .map((c) => faceOf(view, faces.get(c.id), scored))
    .filter((f): f is WaiverFace => !!f);
  const free = live
    ? StateLogic.availableFor(view, playerId)
        .map((c) => faceOf(view, faces.get(c.id), scored))
        .filter((f): f is WaiverFace => !!f)
        .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    : [];
  // Who holds whom (still in, not yours): the pool's sharing shown, never told.
  const holders: WaiverWeek["holders"] = {};
  const taken: WaiverFace[] = [];
  if (live) {
    const freeIds = new Set(free.map((f) => f.id));
    for (const c of view.castaways) {
      if (c.status === "eliminated" || c.ownerIds.includes(playerId) || !c.ownerIds.length) continue;
      holders[c.id] = c.ownerIds.map((id) => ({ playerId: id, userId: userOf(id), name: view.players.find((p) => p.id === id)?.name ?? "Someone" }));
      if (!shared && !freeIds.has(c.id)) {
        const f = faceOf(view, faces.get(c.id), scored);
        if (f) taken.push(f);
      }
    }
    taken.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  }
  const grouped = live && stage === "open" && pairs?.length ? W.groupPairs(view, current, playerId, pairs) : [];
  const spots: WaiverWeek["spots"] = [];
  for (const p of grouped) {
    const spot = spots.find((s) => s.dropId === p.dropId);
    if (spot) spot.addIds.push(p.addId);
    else spots.push({ dropId: p.dropId, addIds: [p.addId] });
  }
  const scores = StateLogic.computeScores(view);
  const pointsOf = (id: string) => scores.find((r) => r.playerId === id)?.total ?? 0;
  const order = shared
    ? []
    : StateLogic.MidSeasonLogic.order(view, W.rotation(view)).map((id) => ({
        playerId: id,
        userId: userOf(id),
        name: view.players.find((p) => p.id === id)?.name ?? "someone",
        you: id === playerId,
        points: pointsOf(id),
      }));
  // Every run you may see, and free agency's moves in each week since; the last is the week's.
  const runs: WaiverRunView[] = W.periods(view)
    .filter((p: WaiverPeriod) => p.run && !p.hidden)
    .map((p: WaiverPeriod) => ({
      periodId: p.id,
      episode: p.episode,
      at: p.run!.at,
      moves: movesOf(view, p.run!.results, playerId, faces, userOf, scored),
      freeAgency: (view.midSeason.log ?? [])
        .filter((tx) => tx.periodId === p.id && tx.via === "freeAgency")
        .map((tx) => ({
          playerId: tx.playerId,
          userId: userOf(tx.playerId),
          name: view.players.find((pl) => pl.id === tx.playerId)?.name ?? "someone",
          you: tx.playerId === playerId,
          add: faceOf(view, tx.addedCastawayId ? faces.get(tx.addedCastawayId) : undefined, scored),
          drop: faceOf(view, tx.droppedCastawayId ? faces.get(tx.droppedCastawayId) : undefined, scored),
          choice: null,
          why: "Free agency",
        })),
    }));
  const run = runs[runs.length - 1] ?? null;
  const seenTo = StateLogic.SpoilerLogic.latestWithResults(view);
  const over = StateLogic.gameOver(view) ? seenTo || null : null;
  const season = (view.midSeason?.log ?? [])
    .filter((tx) => tx.addedCastawayId && (typeof tx.episode !== "number" || tx.episode <= seenTo))
    .map((tx) => ({
      playerId: tx.playerId,
      userId: userOf(tx.playerId),
      name: view.players.find((pl) => pl.id === tx.playerId)?.name ?? "someone",
      you: tx.playerId === playerId,
      add: faceOf(view, faces.get(tx.addedCastawayId!), scored),
      drop: faceOf(view, tx.droppedCastawayId ? faces.get(tx.droppedCastawayId) : undefined, scored),
      choice: null,
      why: tx.via === "freeAgency" ? "Free agency" : "",
      episode: typeof tx.episode === "number" ? tx.episode : null,
    }));
  // A week you haven't revealed still has its time (the schedule's).
  const open = !!week && inRotation && week.phase === "open";
  // Swap windows (round e3m, the user's follow-up): one open now, the last one you let pass, and when the next opens.
  const winOpen = open && W.isWindow(week) && W.swapsAllowed(week) > 0;
  const window = winOpen ? { swaps: W.swapsAllowed(week), left: live && current ? (W.couldSwap(view, current, playerId) ? Math.max(0, W.swapsLeft(view, current, playerId) - spots.length) : 0) : null } : null;
  const lastWin = [...W.periods(view)].reverse().find((p: WaiverPeriod) => p.run && !p.hidden && p.id !== current?.id && W.isWindow(p) && W.swapsAllowed(p) > 0 && p.run.results.some((r) => r.playerId === playerId && r.kind === "addDrop"));
  const missedWindow =
    lastWin && lastWin.run!.results.some((r) => r.playerId === playerId && r.kind === "addDrop" && r.outcome === "noClaim") && W.swapsMade(view, lastWin, playerId) === 0
      ? { episode: lastWin.episode, swaps: W.swapsAllowed(lastWin) }
      : null;
  const nextWindow = W.nextWindowEpisode(view, Math.max(week?.episode ?? 0, StateLogic.SpoilerLogic.latestWithResults(view)), 0);
  return {
    ...game,
    playerId,
    done,
    shared,
    asYouGo: false,
    turn: null,
    replaced: 0,
    window,
    missedWindow,
    nextWindow,
    over,
    season,
    revealFirst: hidden && !done ? week!.episode : null,
    closes: open ? (week!.hold ? week!.closesAt : week!.processAt) || null : null,
    stage,
    period:
      current && !hidden
        ? {
            id: current.id,
            episode: current.episode,
            window: !!current.window,
            swaps: current.swaps ?? 0,
            due: current.phase === "open" ? current.processAt : null,
            until: current.closesAt,
          }
        : null,
    swapsAllowed: live ? W.swapsAllowed(current) : 0,
    swapsLeft: live ? W.swapsLeft(view, current, playerId) : 0,
    team,
    weeksThrough: team.some((f) => f.weeks) ? StateLogic.SpoilerLogic.latestWithResults(view) : null,
    free,
    holders,
    taken,
    spots,
    order,
    orderBy: (view.settings.replenishOrderBy || "rolling") as WaiverWeek["orderBy"],
    freeAgency: W.freeAgencyOn(view),
    run,
    runs,
    how: waiverHow(view),
  };
}
