import { momentNamer } from "./moment-names";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";
import { predictionKind } from "./game-view";

// What a game's own page reads about this week beyond the game's table (the design round's step 2, docs/design-round/
// step2-game-page-spec.md): the side bets (posting, calling, settling) and, once an episode's lineups have locked, both sides of
// your matchup. Read from the viewer's own copy (GhostLogic.viewFor), so nothing past their mark is in it. Pure, for the tests.

/** Someone's call on a side bet, shown once its episode has started (a call is secret until then, as a lineup is). */
export interface SideBetCall {
  predId: string;
  playerId: string;
  name: string;
  you: boolean;
  guess: string;
  correct: boolean | null;
}

export interface SideBet {
  epId: string;
  episode: number;
  betId: string;
  label: string;
  points: number;
  /** Who posted it (null: nobody recorded, an older bet); `byYou` when it was you. */
  by: string | null;
  byYou: boolean;
  /** Whoever posted it may take it down while fewer than two have called it (the route's rule). */
  removable: boolean;
  mine: { id: string; text: string; correct: boolean | null } | null;
  /** How many have called it (it pays once two have). */
  calls: number;
  /** Still open for calls: its episode hasn't started. */
  open: boolean;
  /** Everyone's calls once its episode has started; null before. */
  everyone: SideBetCall[] | null;
  /** Its episode is one you've seen with results, so its calls can be marked (and their marks shown). */
  played: boolean;
  /** Every call marked right or wrong. */
  settled: boolean;
  /** Its episode's results stage once played: early (who went home) or final, when the AI settles it (BACKLOG 87). */
  stage: "early" | "final" | null;
  /**
   * The AI's call once played (BetLogic.settleByAI): its answer (null: the research couldn't settle it), why, and whether it was
   * sure enough to mark the calls. Null when the research hasn't answered it.
   */
  ai: { answer: string | null; evidence: string | null; settled: boolean } | null;
  /** Who settled it (BetLogic.decision): the AI, a person who changed the AI's call, or a person. `who`: their name, if they play. */
  decided: { by: "ai" | "changed" | "person"; who: string | null; you: boolean } | null;
  /** The answers as chips (who for "Who ...?", yes and no for "Will ...?"); null: answered in words. */
  options: string[] | null;
}

export interface SideBets {
  /** The episode a new bet goes on, while it's open for them; null when none can be posted (it's started, or the game's over). */
  postTo: number | null;
  /** The bets worth showing now: the episode a new bet goes on, and the latest you've seen with bets on it, newest first. */
  bets: SideBet[];
  /** Calls on episodes you've seen still waiting to be marked (whoever runs the game settles them). */
  unsettled: number;
}

/**
 * The side bets the page shows. `names`: each seat's name; `through`: the latest episode with results in this copy (the viewer's
 * mark); `now` for the lock (tests).
 */
export function sideBetsOf(view: LeagueState, me: string, names: Map<string, string>, through: number, now?: number): SideBets | null {
  if (!StateLogic.betsOn(view)) return null;
  const at = now ?? Date.now();
  const target = StateLogic.betTarget(view);
  const targetEp = target === null ? null : view.episodes.find((e) => e.number === target) ?? null;
  // A bet goes on the episode about to be played until it starts (BetLogic.add), even before that episode exists in the state.
  const postTo = target === null ? null : targetEp && closed(targetEp, at) ? null : target;
  const stillIn = view.castaways.filter((c) => c.status !== "eliminated").map((c) => c.name);
  const optionsFor = (label: string) => {
    const kind = predictionKind(label);
    return kind === "cast" ? (stillIn.length ? stillIn : null) : kind === "yesno" ? ["Yes", "No"] : null;
  };
  const withBets = view.episodes.filter((ep) => (ep.bets || []).length && !ep.resultsHidden && StateLogic.inPlay(view, ep.number));
  const latestSeen = withBets.filter((ep) => ep.number <= through).sort((a, b) => b.number - a.number)[0] ?? null;
  const shown = withBets.filter((ep) => ep === latestSeen || ep.number > through).sort((a, b) => b.number - a.number);
  const bets: SideBet[] = shown.flatMap((ep) => {
    const locked = closed(ep, at);
    const played = ep.number <= through && StateLogic.episodeHasResults(ep);
    return (ep.bets || []).map((bet) => {
      const preds = bet.predictions || [];
      const mine = preds.find((p) => p.playerId === me);
      return {
        epId: ep.id,
        episode: ep.number,
        betId: bet.id,
        label: bet.label,
        points: bet.points || 0,
        by: bet.createdByPlayerId ? (names.get(bet.createdByPlayerId) ?? null) : null,
        byYou: !!bet.createdByPlayerId && bet.createdByPlayerId === me,
        removable: !locked && preds.length < 2,
        mine: mine ? { id: mine.id, text: mine.guess, correct: played ? mine.correct : null } : null,
        calls: preds.length,
        open: !locked,
        everyone: locked
          ? preds.map((p) => ({ predId: p.id, playerId: p.playerId, name: names.get(p.playerId) ?? "Someone", you: p.playerId === me, guess: p.guess, correct: played ? p.correct : null }))
          : null,
        played,
        settled: played && preds.length > 0 && preds.every((p) => p.correct !== null),
        stage: played ? StateLogic.resultsStage(ep) : null,
        ai: played && bet.ai ? { answer: bet.ai.answer, evidence: bet.ai.evidence, settled: bet.ai.settled } : null,
        decided: played ? decidedOf(bet, names, me) : null,
        options: optionsFor(bet.label),
      };
    });
  });
  const unsettled = bets.filter((b) => b.played).reduce((n, b) => n + (b.everyone ?? []).filter((c) => c.correct === null).length, 0);
  return { postTo, bets, unsettled };
}

/** Who settled a bet, with the person's name (a commissioner who doesn't play has none here). */
function decidedOf(bet: LeagueState["episodes"][number]["bets"][number], names: Map<string, string>, me: string): SideBet["decided"] {
  const d = StateLogic.betDecision(bet);
  return d ? { by: d.by, who: d.who ? (names.get(d.who) ?? null) : null, you: !!d.who && d.who === me } : null;
}

/** A bet's lock (BetLogic.closed): its episode's start, unless whoever runs the game kept it open or locked it early, and for good
 *  once it has results. */
function closed(ep: LeagueState["episodes"][number], now: number): boolean {
  return !!StateLogic.closedForPlay(ep, now) || StateLogic.episodeHasResults(ep);
}

/** Both sides of your matchup before its results: who each of you started. Before the week's lock too (`open`), unless the game
 *  keeps starters secret till then (settings.hideStartersUntilLock, off by default: "starters show the moment they're set"; the user,
 *  piece 1: "Don't hide picks until kickoff"; every fantasy app shows your opponent's lineup all week). Null after results (the week's
 *  own lines say it) and while secret. */
export function lockedMatchup(view: LeagueState, me: string, next: { episode: number; opponent: string | null } | null | undefined, now?: number): { episode: number; mine: string[]; theirs: string[] | null; open?: boolean; hidden?: number } | null {
  if (!next) return null;
  const ep = view.episodes.find((e) => e.number === next.episode);
  if (!ep || StateLogic.episodeHasResults(ep)) return null;
  const open = !StateLogic.ActiveRosterLogic.isLineupLocked(view, ep.id, now);
  if (open && view.settings?.hideStartersUntilLock) {
    // Lane 6 part 9: a lineup locking game by game shows each of theirs at his own kickoff (a kickoff is no secret), the rest a count.
    const begun = next.opponent ? begunHoldings(ep, now) : null;
    if (!begun) return null;
    const all = StateLogic.activeRosterLineupFor(view, ep.id, next.opponent!) as string[];
    const theirs = all.filter((id) => begun(id));
    if (!theirs.length) return null;
    return { open: true, episode: ep.number, mine: StateLogic.activeRosterLineupFor(view, ep.id, me), theirs, hidden: all.length - theirs.length };
  }
  return {
    ...(open ? { open: true } : {}),
    episode: ep.number,
    mine: StateLogic.activeRosterLineupFor(view, ep.id, me),
    theirs: next.opponent ? StateLogic.activeRosterLineupFor(view, ep.id, next.opponent) : null,
  };
}

/** A week of a sport's games (its starts stamped: air-times.ts, a held copy's under shownGames): whether a holding's game has
 *  begun; null for a week with none stamped. */
export function begunHoldings(ep: LeagueState["episodes"][number], now?: number): ((id: string) => boolean) | null {
  const e = ep as typeof ep & { gameStarts?: Record<string, { at: string }>; holdingGames?: Record<string, string[]>; shownGames?: { gameStarts?: Record<string, { at: string }>; holdingGames?: Record<string, string[]> } };
  const starts = e.gameStarts ?? e.shownGames?.gameStarts ?? {};
  const holding = e.holdingGames ?? e.shownGames?.holdingGames ?? {};
  if (!Object.keys(starts).length) return null;
  const t = now ?? Date.now();
  return (id) => (holding[id] ?? []).some((x) => !!starts[x]?.at && Date.parse(starts[x].at) <= t);
}

/** One game of a head-to-head week: its two seats (b null: the odd one out plays the median, or has a bye), whether each has a
 *  lineup in, and once the week's lineups have locked, who each started. */
export interface WeekGame {
  a: string;
  b: string | null;
  stand: "median" | "bye" | null;
  set: { a: boolean; b: boolean | null };
  locked: { a: string[]; b: string[] | null } | null;
}

/**
 * The league's games for the week about to be played (the design round's step 2b: "This week's games"), every seat's pairing as
 * the schedule sets it (MatchupLogic.view per seat: the same round robin the engine plays, nothing re-derived). Who's set comes
 * from `set` (the table's next-week marks); lineups only once the week has locked. Null outside head to head or between weeks.
 */
export function leagueWeek(view: LeagueState, seats: string[], set: Record<string, boolean | null> | null, now?: number): { episode: number; games: WeekGame[] } | null {
  const ML = StateLogic.MatchupLogic;
  const nexts = seats.map((id) => ({ id, next: ML.view(view, id)?.next ?? null })).filter((x) => x.next);
  if (!nexts.length) return null;
  const episode = Math.min(...nexts.map((x) => x.next!.episode));
  const ep = view.episodes.find((e) => e.number === episode);
  const locked = !!ep && !StateLogic.episodeHasResults(ep) && StateLogic.ActiveRosterLogic.isLineupLocked(view, ep.id, now);
  const lineupOf = (id: string) => (ep ? StateLogic.activeRosterLineupFor(view, ep.id, id) : []);
  const seen = new Set<string>();
  const games: WeekGame[] = [];
  for (const { id, next } of nexts) {
    if (next!.episode !== episode || seen.has(id)) continue;
    const b = next!.opponent && next!.opponent !== id ? next!.opponent : null;
    seen.add(id);
    if (b) seen.add(b);
    games.push({
      a: id,
      b,
      stand: next!.stand,
      set: { a: !!set?.[id], b: b ? !!set?.[b] : null },
      locked: locked ? { a: lineupOf(id), b: b ? lineupOf(b) : null } : null,
    });
  }
  return { episode, games };
}

/**
 * Every player's points each week at this game's own scoring (step 2c: the game's scoring table and the two-player compare): a
 * show's from each episode's events at the game's points (a maker's changed points included), a sport's from each game's stat
 * line at the game's table (StatsLogic.scored: everyone the league has, held or not). Only episodes with results in this copy,
 * so nothing past the viewer's mark. Null before any.
 */
export interface CastWeeks {
  episodes: number[];
  points: Record<string, number[]>;
  /** BACKLOG 251 (a castaway's sheet opened from a week leads with it): a show's moments behind each week's points, per castaway and
   *  episode (`episodes`' order), each [its name's index in `labels`, its points at the game's scoring, how many]; every moment,
   *  those this game gives nothing for too; `keys[i]` is `labels[i]`'s moment key (the show's stats key it the same way). Absent for
   *  a sport (its lines are stats, not moments). */
  moments?: { labels: string[]; keys: string[]; of: Record<string, [number, number, number][][]> };
  /** What each episode's points multiply by (a finale's double, a phase's window, the top scorer's twist), only when one isn't 1. */
  times?: number[];
  /** Best ball: how many of a team count each week. */
  best?: number;
}

export function castWeeks(view: LeagueState): CastWeeks | null {
  // Never past what this copy counts as results (a viewer's copy can keep a sport's lines past their mark: the campaign's
  // history-past-mark oracle).
  const latest = StateLogic.SpoilerLogic.latestWithResults(view);
  const eps = view.episodes.filter((ep) => ep.number <= latest && StateLogic.inPlay(view, ep.number) && StateLogic.episodeHasResults(ep) && !ep.resultsHidden).sort((a, b) => a.number - b.number);
  if (!eps.length) return null;
  // An Outlast (score.by place) scores how long each lasts, never the moments: each week what that episode's boot added to their
  // place points, by the engine's own rule (EliminationOrderScoringStrategy.castawayPoints) on the season as it stood after it.
  if ((StateLogic.gameOf(view) as { score?: { by?: string } }).score?.by === "place") return placeWeeks(view, eps);
  const points: Record<string, number[]> = {};
  for (const c of view.castaways) points[c.id] = eps.map(() => 0);
  const add = (id: string, i: number, p: number) => {
    const row = (points[id] ??= eps.map(() => 0));
    row[i] = StateLogic.roundPoints(row[i] + p);
  };
  const nameOf = momentNamer(view);
  const labels: string[] = [];
  const keys: string[] = [];
  const of: Record<string, [number, number, number][][]> = {};
  let shows = false;
  eps.forEach((ep, i) => {
    const stats = StateLogic.StatsLogic.scored(view, ep);
    if (stats) {
      for (const m of stats) add(m.castawayId, i, m.points);
      return;
    }
    shows = true;
    for (const ev of StateLogic.ActiveRosterLogic.episodeEvents(view, ep)) {
      if (!ev.castawayId) continue;
      const p = StateLogic.ActiveRosterLogic.eventPoints(view, ev, ep.number);
      add(ev.castawayId, i, p);
      // The moment in the show's words (the Started card's reason is the same string), one entry a name and its count.
      const label = nameOf(ev.type);
      let at = labels.indexOf(label);
      if (at < 0) {
        at = labels.push(label) - 1;
        keys.push(ev.type);
      }
      const week = ((of[ev.castawayId] ??= eps.map(() => []))[i] ??= []);
      const had = week.find((x) => x[0] === at);
      if (had) {
        had[1] = StateLogic.roundPoints(had[1] + p);
        had[2] += 1;
      } else week.push([at, p, 1]);
    }
  });
  const times = eps.map((ep) => StateLogic.ActiveRosterLogic.timesFor(view, ep.number) as number);
  const best = StateLogic.ActiveRosterLogic.bestOf(view) as number | null;
  return {
    episodes: eps.map((e) => e.number),
    points,
    ...(shows ? { moments: { labels, keys, of } } : {}),
    ...(times.some((t) => t !== 1) ? { times } : {}),
    ...(best ? { best } : {}),
  };
}

/** An Outlast's weeks: a castaway's place points after each episode, less after the one before (still in after k boots = k + 1; in
 *  reverse what they'd score going home next), so the weeks add up to their points now. Boots after an episode are taken back for
 *  it. */
function placeWeeks(view: LeagueState, eps: LeagueState["episodes"]): CastWeeks {
  const E = StateLogic.EliminationOrderScoringStrategy;
  const numberOf = new Map(view.episodes.map((e) => [e.id, e.number]));
  const after = (n: number) => ({
    ...view,
    castaways: view.castaways.map((c) => (c.status === "eliminated" && (numberOf.get(c.exitEpisodeId as string) ?? 0) > n ? { ...c, status: "active", placementOrder: null } : c)),
  });
  const points: Record<string, number[]> = {};
  const was: Record<string, number> = {};
  eps.forEach((ep, i) => {
    const s = after(ep.number) as LeagueState;
    for (const c of s.castaways) {
      const now = Number(E.castawayPoints(s, c)) || 0;
      (points[c.id] ??= eps.map(() => 0))[i] = StateLogic.roundPoints(now - (was[c.id] ?? 0));
      was[c.id] = now;
    }
  });
  return { episodes: eps.map((e) => e.number), points };
}

/**
 * A sport's weeks for one seat (BACKLOG 74: a game scored by stats has no events, so weeksOf had nothing): who started each game
 * week, the bench, and each line's points at the game's table (StatsLogic.lineOf). Its reasons stay empty (a stat's own words are
 * the sport's, read on the page from the game log). The matchup's total is the week's result where there is one.
 */
export function statWeeksOf(view: LeagueState, playerId: string): import("./game-view").LineupWeek[] {
  const team = view.castaways.filter((c) => c.ownerIds.includes(playerId)).map((c) => c.id);
  const latest = StateLogic.SpoilerLogic.latestWithResults(view);
  const whole = !!StateLogic.ActiveRosterLogic.bestOf(view) || StateLogic.StatsLogic.wholeTeam(view);
  return view.episodes
    .filter((ep) => ep.number <= latest && StateLogic.inPlay(view, ep.number) && StateLogic.episodeHasResults(ep) && !ep.resultsHidden && !!ep.statLines)
    .sort((a, b) => a.number - b.number)
    .map((ep) => {
      // A whole team (best ball's best n, or a draft where everyone counts: lane 6 part 20): the engine's own count, each line
      // counted or not ("started" is who counted, "bench" who just missed), never a lineup nobody sets.
      if (whole) {
        const sc = StateLogic.ActiveRosterLogic.episodeScore(view, ep, playerId) as { total: number; lines: { castawayId: string; points: number; counted: boolean }[] };
        const line = (l: { castawayId: string; points: number }) => ({ id: l.castawayId, points: StateLogic.roundPoints(l.points) });
        return {
          episode: ep.number,
          total: StateLogic.roundPoints(sc.total),
          predictions: 0,
          started: sc.lines.filter((l) => l.counted).map((l) => ({ ...line(l), why: [] as string[] })).sort((a, b) => b.points - a.points),
          bench: sc.lines.filter((l) => !l.counted).map(line).sort((a, b) => b.points - a.points),
        };
      }
      const started = StateLogic.activeRosterLineupFor(view, ep.id, playerId);
      const pts = (id: string) => StateLogic.roundPoints(StateLogic.StatsLogic.lineOf(view, ep, id)?.points ?? 0);
      const st = started.map((id) => ({ id, points: pts(id), why: [] as string[] })).sort((a, b) => b.points - a.points);
      return {
        episode: ep.number,
        total: StateLogic.roundPoints(st.reduce((t, x) => t + x.points, 0)),
        predictions: 0,
        started: st,
        bench: team.filter((id) => !started.includes(id)).map((id) => ({ id, points: pts(id) })),
      };
    });
}
