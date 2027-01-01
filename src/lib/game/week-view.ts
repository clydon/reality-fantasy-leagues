import { listed } from "./list-order";
import { telling } from "./episode-view";
import { TOLD_LATER, TOLD_LATER_KEY } from "./told-later";
import { isPlace, momentNamer, plainMoment } from "./moment-names";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";
import * as Seq from "./sequence/index.js";
// What a game's own page reads about this week beyond the game's table (the design round's step 2, docs/design-round/
// step2-game-page-spec.md): the side bets a game had before they were dropped (BACKLOG 607) and, once an episode's lineups have
// locked, both sides of your matchup. Read from the viewer's own copy (GhostLogic.viewFor), so nothing past their mark is in it.
// Pure, for the tests.

/**
 * Side bets, kept as history (BACKLOG 607, the user 2026-12-20: "drop side bets in lane 5"): nobody posts or calls one any more,
 * and every point one paid stays in its game's totals. Each episode you've seen whose side bets paid someone, with each seat's
 * points from them that episode: the lines the table counts (Seq.betLines, addSideLayers), so the history and the totals can't
 * disagree. Newest last.
 */
export interface SideBetHistory {
  episodes: { episode: number; points: Record<string, number> }[];
}

/** A game's side bets as history (null: it never had them on, or none paid anyone up to `through`, the viewer's mark). */
export function sideBetHistory(view: LeagueState, through: number): SideBetHistory | null {
  if (!StateLogic.betsOn(view)) return null;
  const episodes = [...view.episodes]
    .filter((ep) => ep.number <= through && !ep.resultsHidden && StateLogic.inPlay(view, ep.number) && StateLogic.episodeHasResults(ep))
    .sort((a, b) => a.number - b.number)
    .flatMap((ep) => {
      const points: Record<string, number> = {};
      for (const l of Seq.betLines(ep.bets)) points[l.playerId] = (points[l.playerId] ?? 0) + l.points;
      return Object.values(points).some((p) => p !== 0) ? [{ episode: ep.number, points }] : [];
    });
  return episodes.length ? { episodes } : null;
}

/** Both sides of your matchup before its results: who each of you started. On a show, who they start is theirs until it locks, whatever
 *  the game's settings say (docs/design-round/h2h-spec.md, settled: somebody ahead could copy a lineup and be safe), so `theirs` is null
 *  while it's open, and so is their captain. A sport's show the moment they're set (`open`), unless the game keeps them secret till kickoff
 *  (settings.hideStartersUntilLock, off by default; the user, piece 1: "Don't hide picks until kickoff"; every fantasy app shows your
 *  opponent's lineup all week). Null after results (the week's own lines say it). */
export function lockedMatchup(view: LeagueState, me: string, next: { episode: number; opponent: string | null } | null | undefined, now?: number, canChange: CanChange = () => null): { episode: number; mine: string[]; theirs: string[] | null; open?: boolean; hidden?: number; captains?: { mine: string | null; theirs: string | null } } | null {
  if (!next) return null;
  const ep = view.episodes.find((e) => e.number === next.episode);
  if (!ep || StateLogic.episodeHasResults(ep)) return null;
  const open = !StateLogic.ActiveRosterLogic.isLineupLocked(view, ep.id, now);
  // Each side's captain (BACKLOG 1186), wherever that side's lineup shows and only there: one whose game hasn't begun stays a secret with it.
  const captain = captainOf(view, ep.id);
  const captains = (theirs: string[] | null) => (captain ? { captains: { mine: captain(me), theirs: next.opponent && theirs ? ((id) => (id && theirs.includes(id) ? id : null))(captain(next.opponent)) : null } } : {});
  if (open && view.settings?.hideStartersUntilLock) {
    // Lane 6 part 9: a lineup locking game by game shows each of theirs at his own kickoff (a kickoff is no secret), the rest a count.
    const begun = next.opponent ? begunHoldings(ep, now) : null;
    if (!begun) return null;
    const all = StateLogic.activeRosterLineupFor(view, ep.id, next.opponent!) as string[];
    const theirs = all.filter((id) => begun(id));
    if (!theirs.length) return null;
    return { open: true, episode: ep.number, mine: StateLogic.activeRosterLineupFor(view, ep.id, me), theirs, hidden: all.length - theirs.length, ...captains(theirs) };
  }
  const secret = !StateLogic.StatsLogic.on(view) && (open || (!!next.opponent && canChange(next.opponent, next.episode) !== false));
  const theirs = next.opponent && !secret ? (StateLogic.activeRosterLineupFor(view, ep.id, next.opponent) as string[]) : null;
  return {
    ...(open ? { open: true } : {}),
    episode: ep.number,
    mine: StateLogic.activeRosterLineupFor(view, ep.id, me),
    theirs,
    ...captains(theirs),
  };
}

/** Whether somebody can still change who they start in an episode that's aired (still-to-watch.ts othersCanSet): they haven't watched it, or whoever's reading hasn't. Null where nobody can say, and
 *  a secret is kept on a doubt. */
export type CanChange = (id: string, n: number) => boolean | null;

/** Whose points count more for a seat that episode, in a game with a captain; null where it has none. */
const captainOf = (view: LeagueState, epId: string): ((id: string) => string | null) | null => (StateLogic.ActiveRosterLogic.captainTimes(view) ? (id) => StateLogic.ActiveRosterLogic.captainFor(view, epId, id) : null);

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
  locked: { a: string[]; b: string[] | null; captains?: { a: string | null; b: string | null } } | null;
}

/**
 * The league's games for the week about to be played (the design round's step 2b: "This week's games"), every seat's pairing as
 * the schedule sets it (MatchupLogic.view per seat: the same round robin the engine plays, nothing re-derived). Who's set comes
 * from `set` (the table's next-week marks); lineups only once the week has locked. Null outside head to head or between weeks.
 */
export function leagueWeek(view: LeagueState, seats: string[], set: Record<string, boolean | null> | null, now?: number, canChange: CanChange = () => null): { episode: number; games: WeekGame[] } | null {
  const ML = StateLogic.MatchupLogic;
  const nexts = seats.map((id) => ({ id, next: ML.view(view, id)?.next ?? null })).filter((x) => x.next);
  if (!nexts.length) return null;
  const episode = Math.min(...nexts.map((x) => x.next!.episode));
  const ep = view.episodes.find((e) => e.number === episode);
  const locked = !!ep && !StateLogic.episodeHasResults(ep) && StateLogic.ActiveRosterLogic.isLineupLocked(view, ep.id, now);
  const sport = StateLogic.StatsLogic.on(view);
  const shut = (id: string) => sport || canChange(id, episode) === false;
  const lineupOf = (id: string) => (ep ? StateLogic.activeRosterLineupFor(view, ep.id, id) : []);
  const captain = ep && locked ? captainOf(view, ep.id) : null;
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
      locked: locked && shut(id) && (!b || shut(b)) ? { a: lineupOf(id), b: b ? lineupOf(b) : null, ...(captain ? { captains: { a: captain(id), b: b ? captain(b) : null } } : {}) } : null,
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
   *  those this game gives nothing for too; `keys[i]` is `labels[i]`'s moment key (the show's stats key it the same way). Never one
   *  that tells a still-in castaway's secret role (episode-view.ts telling): its points go under TOLD_LATER until they've left, so a
   *  week still adds up. Absent for a sport (its lines are stats, not moments). */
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
  // Only who could be picked here, and anyone on a team (the live test of 12-22: a draft of one game's two teams listed the league's 530).
  const inPool = StateLogic.PoolLogic.test(view);
  for (const c of listed(view)) if (inPool(c) || c.ownerIds?.length) points[c.id] = eps.map(() => 0);
  const add = (id: string, i: number, p: number) => {
    const row = (points[id] ??= eps.map(() => 0));
    row[i] = StateLogic.roundPoints(row[i] + p);
  };
  const nameOf = momentNamer(view);
  const place = isPlace(view);
  const tells = telling(view);
  const byId = new Map(view.castaways.map((c) => [c.id, c]));
  const labels: string[] = [];
  const keys: string[] = [];
  const of: Record<string, [number, number, number][][]> = {};
  let shows = false;
  eps.forEach((ep, i) => {
    const stats = StateLogic.StatsLogic.scored(view, ep);
    if (stats) {
      for (const m of stats) if (points[m.castawayId]) add(m.castawayId, i, m.points);
      return;
    }
    shows = true;
    for (const ev of StateLogic.ActiveRosterLogic.episodeEvents(view, ep)) {
      if (!ev.castawayId) continue;
      const p = StateLogic.ActiveRosterLogic.eventPoints(view, ev, ep.number);
      add(ev.castawayId, i, p);
      // Counted, never named, while it would tell a secret role (nor said at all where it's worth nothing here).
      const who = byId.get(ev.castawayId);
      const later = !!who && tells(who, ev.type);
      if (later && p === 0) continue;
      // (Where they came that week is no thing they've done so many times.)
      if (p === 0 && place(ev.type)) continue;
      // The moment in the show's words (the Started card's reason is the same string), one entry a moment and its count.
      const label = later ? TOLD_LATER : plainMoment(nameOf(ev.type));
      const key = later ? TOLD_LATER_KEY : ev.type;
      let at = keys.indexOf(key);
      if (at < 0) {
        at = labels.push(label) - 1;
        keys.push(key);
      }
      const week = ((of[ev.castawayId] ??= eps.map(() => []))[i] ??= []);
      const had = week.find((x) => x[0] === at);
      if (had) {
        had[1] = StateLogic.roundPoints(had[1] + p);
        if (!later) had[2] += 1;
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
  const after = (n: number) => ({
    ...view,
    castaways: view.castaways.map((c) => StateLogic.StintLogic.asOf(view, c, n)),
  });
  const points: Record<string, number[]> = {};
  const was: Record<string, number> = {};
  eps.forEach((ep, i) => {
    const s = after(ep.number) as LeagueState;
    for (const c of listed(s)) {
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
