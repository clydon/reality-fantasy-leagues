import { teamEpisodeBreakdown } from "../team-episode-breakdown";
import { telling, toldItems } from "../episode-view";
import { listed } from "../list-order";
import type { MatchupParts } from "../game-spec/index.js";
import StateLogic, { type MatchupWalk } from "../state-logic.js";
import type { Episode, LeagueState } from "../types";
import type { CastWeeks } from "../week-view";
import { across, bestPaper, countsTimes, paperOf, type DuelNight, type GameRead, type H2HRead, type Line, type MatchRead, type Phase, type Rec, type Row, type SideRead, type WeekRead, type Why } from "./match";

// Where a game of head to head is worked out, once, off the league's engine (MatchupLogic: who plays whom, each one's points, who won), from the copy of the league
// the person reading may see. The page, its rows, the season, the tile, Tonight's line, the watch along's and the reveal's all read this (match.ts has its shape and
// its words); none of them adds anything up.
//
// Two rules it keeps for everybody:
//   1. Who somebody starts is theirs until it locks. Before then the other side goes out as their whole team in the cast's order with no starters, no captain, no
//      count of them, and a sum on paper that's the same whoever they've picked. Somebody who hasn't watched an episode can still change theirs after it's aired, so
//      it isn't locked till they have (or the next one airs); and nobody's shown anybody's for an episode they can still set their own in.
//   2. A game isn't a win until both have watched it. Somebody who can still change theirs (still-to-watch.ts canStillSet) leaves it `soFar`: on nobody's record, in nobody's
//      place, and said as a lead.

export interface H2HAsk {
  me: string | null;
  /** Whether somebody can still change who they start in an episode that's aired, as it's told to whoever's reading (still-to-watch.ts othersCanSet): they haven't watched
   *  it, or the one reading hasn't. Null where nobody can say: who they start stays theirs, and nothing's said to wait for them. */
  canChange?: (id: string, n: number) => boolean | null;
  /** Who has a lineup in for the next one; null where nobody can say. */
  set?: Record<string, boolean | null> | null;
  /** Whether your own lineup for an episode can still be changed, where the game has read it. */
  open?: (n: number) => boolean | null;
  castWeeks: CastWeeks | null;
  now?: number;
}

const r1 = (x: number) => StateLogic.roundPoints(x) as number;

/** Whether a game's head to head is drawn from its people: two lineups (or two best fews) scored by what happens on a show. Sports, teams of players, categories, picks
 *  and questions keep the page they have. */
export function h2hReads(view: LeagueState): boolean {
  const p = StateLogic.piecesOf(view);
  return (
    !!StateLogic.MatchupLogic.on(view) && !!(p.hasActiveRoster || p.hasBestBall) && (StateLogic.gameOf(view) as { score?: { by?: string } }).score?.by === "moments" &&
    !StateLogic.StatsLogic.on(view) && !StateLogic.TeamLogic.on(view) && !StateLogic.GroupSlotLogic.config(view)
  );
}

interface Played {
  n: number;
  a: string;
  b: string | null;
  ap: number | null;
  bp: number | null;
  mid: boolean;
  won: "a" | "b" | "tie" | null;
  level: "season" | "seed" | null;
  soFar: boolean;
}

class Reader {
  readonly w: MatchupWalk;
  readonly parts: MatchupParts;
  readonly seats: { id: string }[];
  readonly games = new Map<number, Played[]>();
  /** The newest episode scored here. */
  readonly newest: number;
  readonly from: number | null;
  /** Somebody chooses who starts (not a best few, which count themselves), and how many do. */
  readonly lineups: boolean;
  readonly slots: number;
  private readonly start: number;
  private readonly tells: ReturnType<typeof telling>;
  private readonly stints: ReturnType<typeof StateLogic.StintLogic.at>;
  private readonly order: string[];
  constructor(readonly view: LeagueState, readonly o: H2HAsk) {
    const M = StateLogic.MatchupLogic;
    this.w = M.run(view)!;
    const starts = StateLogic.ActiveRosterLogic.activeSlots(view);
    this.lineups = !!starts;
    this.slots = starts || StateLogic.ActiveRosterLogic.bestOf(view);
    this.parts = M.parts(view)!;
    this.seats = (view.players ?? []).filter((p) => !p.ghost);
    this.start = StateLogic.startEpisode(view) ?? 1;
    this.from = M.playoffsFrom(view, this.parts);
    this.tells = telling(view);
    this.stints = StateLogic.StintLogic.at(view);
    for (const x of this.w.weeks)
      this.games.set(x.number, x.games.map((g) =>
        this.played(x.number, { a: g.a, b: g.b, ap: g.aPoints, bp: g.bPoints, mid: g.b === null && g.bPoints !== null, won: g.result, level: g.level ? "season" : null })));
    for (const x of this.w.rounds)
      this.games.set(x.number, x.games.filter((g) => g.a || g.b).map((g) => {
        const [a, b] = g.a ? [g.a, g.b] : [g.b!, null];
        const won = !x.played || !b ? null : g.winner === a ? ("a" as const) : g.winner === b ? ("b" as const) : null;
        return this.played(x.number, { a, b, ap: x.played ? (b ? g.aPoints : null) : null, bp: x.played ? g.bPoints : null, mid: false, won, level: won && g.aPoints === g.bPoints ? (g.level ? "season" : "seed") : null });
      }));
    const scored = [...this.w.weeks.map((x) => x.number), ...this.w.rounds.filter((x) => x.played).map((x) => x.number)];
    this.newest = scored.length ? Math.max(...scored) : this.start - 1;
    this.ahead();
    // The engine's own order, for whoever's level on everything.
    this.order = StateLogic.computeScores(view).map((x) => x.playerId);
  }
  private waits = (id: string, n: number) => this.o.canChange?.(id, n) === true;
  private played(n: number, g: Omit<Played, "n" | "soFar">): Played {
    const waits = (id: string) => this.waits(id, n);
    // (The middle score is everybody's: it moves while any of them can.)
    const soFar = g.ap !== null && (waits(g.a) || (g.b !== null ? waits(g.b) : g.mid && this.seats.some((s) => waits(s.id))));
    return { n, ...g, soFar, ...(soFar ? { won: null, level: null } : {}) };
  }
  /** Who plays whom in the episodes to come, as the schedule stands: the regular season's, and a playoff round once it's drawn. */
  private ahead() {
    const M = StateLogic.MatchupLogic;
    if (StateLogic.gameOver(this.view)) return;
    const last = this.from !== null ? this.from - 1 : (StateLogic.lastEpisode(this.view) ?? M.lastOf(this.view) ?? Math.max(this.newest + 1, ...this.view.episodes.map((e) => e.number)));
    for (let n = this.newest + 1; n <= Math.min(last, this.start + 59); n++) {
      const list: Played[] = [];
      const done = new Set<string>();
      for (const { id } of this.seats) {
        const at = done.has(id) ? null : M.gameAt(this.view, this.w, this.parts, id, n);
        if (!at) continue;
        done.add(id);
        if (at.opponent) done.add(at.opponent);
        list.push({ n, a: id, b: at.opponent, ap: null, bp: null, mid: at.stand === "median", won: null, level: null, soFar: false });
      }
      if (list.length) this.games.set(n, list);
    }
  }
  round(n: number): string | null {
    if (this.from === null || n < this.from || !this.parts.playoffs) return null;
    const left = this.from + this.parts.playoffs.rounds - 1 - n;
    return left === 0 ? "Final" : left === 1 ? "Semifinal" : "Playoffs";
  }
  private ep = (n: number): Episode | undefined => this.view.episodes.find((e) => e.number === n);
  /** `g`: locked is both of theirs, so one of them still to watch it keeps it as it was. */
  phase(n: number, g?: Played): Phase {
    if (n <= this.newest) return "after";
    const ep = this.ep(n);
    if (!ep || !this.lineups || StateLogic.episodeHasResults(ep) || this.o.open?.(n) === true || !StateLogic.ActiveRosterLogic.isLineupLocked(this.view, ep.id, this.o.now)) return "before";
    const shut = (id: string) => this.o.canChange?.(id, n) === false;
    return !g || (shut(g.a) && (g.b === null || shut(g.b))) ? "locked" : "before";
  }

  /** Everybody's record, points and place by the end of Episode `n` (the regular season's: nothing after it moves them), less any game still to settle. */
  rows(n: number): Row[] {
    const all = new Map<string, { rec: Rec; points: number }>(this.seats.map((s) => [s.id, { rec: { won: 0, lost: 0, tied: 0 }, points: 0 }]));
    let any = false;
    for (const [k, games] of this.games) {
      if (k > n || k > this.newest || (this.from !== null && k >= this.from)) continue;
      for (const g of games) {
        if (g.soFar) continue;
        any = true;
        const sides = [[g.a, g.ap, "a"], ...(g.b ? [[g.b, g.bp, "b"]] : [])] as [string, number | null, "a" | "b"][];
        for (const [id, points, side] of sides) {
          const x = all.get(id);
          if (!x) continue;
          x.points = r1(x.points + (points ?? 0));
          if (g.won) x.rec[g.won === "tie" ? "tied" : g.won === side ? "won" : "lost"]++;
        }
      }
    }
    const now = n >= this.newest;
    // How far they went in the playoffs comes first, once this is as far as the copy goes.
    const tier = (id: string) => (now ? (this.w.tiers.get(id) ?? 0) : 0);
    const key = (id: string) => { const x = all.get(id)!; return [tier(id), x.rec.won * 2 + x.rec.tied, x.points, tier(id) ? -this.w.seeds!.indexOf(id) : 0]; };
    const cmp = (x: string, y: string) => { const [p, q] = [key(x), key(y)]; const i = p.findIndex((v, j) => v !== q[j]); return i < 0 ? 0 : q[i] - p[i]; };
    const ids = this.seats.map((s) => s.id).filter((id) => this.order.includes(id)).sort((x, y) => cmp(x, y) || this.order.indexOf(x) - this.order.indexOf(y));
    return ids.map((id) => ({
      id, ...all.get(id)!, place: any ? 1 + ids.filter((x) => cmp(x, id) < 0).length : null,
      ...(now && this.w.alive.has(id) ? { alive: true as const } : {}), ...(now && this.w.champion === id ? { champion: true as const } : {}),
    }));
  }

  /** Somebody's points a night so far, over the nights they've been in it. Null before two of them, and for the season's last, which is worth several times any
   *  other night. */
  nightly(id: string, n: number): number | null {
    const c = this.view.castaways.find((x) => x.id === id);
    const w = this.o.castWeeks;
    const eps = (w?.episodes ?? []).filter((k) => k < n);
    const end = this.view.seasonEpisodes ?? null;
    if (!c || !w || eps.length < 2 || (end !== null && n >= end)) return null;
    const nights = eps.flatMap((k, i) => (this.stints.playedIn(c, k) ? [w.points[id]?.[i] ?? 0] : []));
    return nights.length ? nights.reduce((t, x) => t + x, 0) / nights.length : null;
  }
  /** The episodes each of the cast wasn't in it for. (In none of them is left out: somebody still to come in isn't news to give.) */
  away(): Record<string, number[]> {
    const eps = this.o.castWeeks?.episodes ?? [];
    return Object.fromEntries(this.view.castaways.map((c) => [c.id, eps.filter((n) => !this.stints.playedIn(c, n))] as const).filter(([, ns]) => ns.length && ns.length < eps.length));
  }
  /** Who somebody has for an episode to come, in the cast's order. */
  private teamAt(id: string, n: number): string[] {
    const held: Set<string> = StateLogic.ActiveRosterLogic.heldFor(this.view, id, n);
    return listed(this.view).filter((c) => held.has(c.id) && !this.stints.goneBefore(c, n)).map((c) => c.id);
  }
  private side(g: Played, k: "a" | "b", phase: Phase, rows: Row[]): SideRead {
    const id = k === "a" ? g.a : g.b!;
    const ep = this.ep(g.n);
    const row = rows.find((x) => x.id === id);
    const A = StateLogic.ActiveRosterLogic;
    const head = { id, rec: row?.rec ?? { won: 0, lost: 0, tied: 0 }, place: row?.place ?? null };
    if (phase === "after" && ep) {
      const b = teamEpisodeBreakdown(this.view, ep.id, id);
      const line = (l: (typeof b.started)[number]): Line => {
        const cap = b.captain === l.c.id ? b.captainTimes : 1;
        const why = this.whys(toldItems(l.items, (t) => this.tells(l.c, t)), b.times, cap, l.points);
        return { id: l.c.id, points: l.points, ...(why.length ? { why } : {}), ...(cap !== 1 ? { times: cap } : {}) };
      };
      const [starters, bench] = [b.started.map(line), b.benched.map(line)];
      // (A bye in the playoffs has no score in the walk: what theirs came to.)
      const total = (k === "a" ? g.ap : g.bp) ?? b.total;
      const beside = r1(total - starters.reduce((t, l) => t + (l.points ?? 0), 0));
      return { ...head, team: [...starters, ...bench].map((l) => l.id), starters, bench, total, paper: null, ...(beside ? { beside } : {}), ...(this.waits(id, g.n) ? { waiting: true as const } : {}) };
    }
    const team = this.teamAt(id, g.n);
    const you = id === this.o.me;
    // (Few leagues have a captain, and one that does can start having them partway.)
    const times = (A.captainIn(this.view, g.n) && A.captainTimes(this.view)) || 1;
    const captain = times !== 1 && ep && (you || phase === "locked") ? A.captainFor(this.view, ep.id, id) : null;
    const nightly = Object.fromEntries(team.map((c) => [c, this.nightly(c, g.n)]));
    const shows = this.lineups && !!ep && (you || phase === "locked");
    // (Last episode's can't be again where it's a new one each time; who it was shows once you've watched it.)
    const rests = times !== 1 && ep && g.n <= this.newest + 1 ? A.captainBefore(this.view, ep, id) : null;
    if (!shows) return { ...head, team, starters: null, bench: [], total: null, paper: bestPaper(nightly, this.lineups ? A.activeSlots(this.view, g.n) : this.slots, times, rests), ...(you ? { nightly } : {}), ...(this.lineups && !you && this.o.set?.[id] === false ? { notSet: true as const } : {}) };
    const starts = (StateLogic.activeRosterLineupFor(this.view, ep!.id, id) as string[]).filter((c) => team.includes(c));
    const one = (c: string): Line => ({ id: c, points: null, ...(c === captain ? { times } : {}) });
    return {
      ...head, team, starters: starts.map(one), bench: team.filter((c) => !starts.includes(c)).map(one), total: null,
      paper: paperOf(nightly, starts, captain, times),
      ...(you ? { nightly, ...(captain ? { captain } : {}) } : {}), ...(!starts.length ? { notSet: true as const } : {}),
    };
  }
  /** What a night was for, each thing once with what it came to, and what it was multiplied by last: they add up to `points`. */
  private whys(items: { label: string; points: number }[], night: number, captain: number, points: number): Why[] {
    const by = new Map<string, number>();
    for (const i of items) by.set(i.label, r1((by.get(i.label) ?? 0) + i.points));
    const out = [...by].filter(([, p]) => p !== 0).map(([label, p]) => ({ label, p })).sort((x, y) => Math.abs(y.p) - Math.abs(x.p));
    let run = out.reduce((t, x) => t + x.p, 0);
    const more = (label: string, p: number) => { if (r1(p)) { out.push({ label, p: r1(p) }); run += p; } };
    if (night !== 1) more(night === 2 ? "Double points" : night === 3 ? "Triple points" : `Everything ×${night}`, run * (night - 1));
    const rest = points / captain - run;
    if (Math.abs(rest) >= 0.05) more(rest > 0 ? "Added on" : "Taken off", rest);
    if (captain !== 1) more(countsTimes(captain), run * (captain - 1));
    return out;
  }

  match(g: Played): MatchRead {
    const phase = this.phase(g.n, g);
    const rows = this.rows(phase === "after" && !g.soFar ? g.n : Math.min(g.n - 1, this.newest));
    const a = this.side(g, "a", phase, rows);
    const b = g.b ? this.side(g, "b", phase, rows) : null;
    const middle = !b && g.mid ? { total: g.bp } : null;
    const scored = phase === "after";
    const tie = scored || !b ? null : this.tieTo(a, b, g.n, rows);
    return {
      n: g.n, phase, round: this.round(g.n), a, b, middle, winner: g.won, level: g.level && (g.won === "a" || g.won === "b") ? g.won : null,
      tieTo: tie?.to ?? null, by: scored ? g.level : (tie?.by ?? null), soFar: g.soFar, void: scored && !g.soFar && g.won === null && g.ap !== null && (!!b || !!middle),
      pairs: scored && b ? across(a.starters ?? [], b.starters ?? [], (a.total ?? 0) - (b.total ?? 0)) : [],
    };
  }
  /** Who a level game would go to, before it: whoever has more points this season where the league settles one so, and in the playoffs the better seed after that. */
  private tieTo(a: SideRead, b: SideRead, n: number, rows: Row[]): { to: "a" | "b"; by: "season" | "seed" } | null {
    const pts = (id: string) => rows.find((x) => x.id === id)?.points ?? 0;
    const more = this.parts.tie === "season" ? pts(a.id) - pts(b.id) : 0;
    if (more) return { to: more > 0 ? "a" : "b", by: "season" };
    if (this.from === null || n < this.from || !this.w.seeds) return null;
    return { to: this.w.seeds.indexOf(a.id) < this.w.seeds.indexOf(b.id) ? "a" : "b", by: "seed" };
  }
  mine = (games: Played[]) => games.find((g) => this.o.me !== null && (g.a === this.o.me || g.b === this.o.me));
  /** One episode's games, as the season's list has them. */
  week(n: number): WeekRead {
    return {
      n, phase: this.phase(n), round: this.round(n),
      games: (this.games.get(n) ?? []).map((g): GameRead => ({
        a: g.a, b: g.b, ...(g.ap !== null ? { p: g.ap } : {}), ...(g.bp !== null ? { q: g.bp } : {}), ...(g.mid ? { mid: true as const } : {}), ...(g.won ? { won: g.won } : {}), ...(g.level ? { level: g.level } : {}), ...(g.soFar ? { soFar: true as const } : {}),
      })),
    };
  }
  /** Theirs turned round, so whoever's reading is always on the left. */
  turned = (g: Played): Played =>
    g.b === null || g.b !== this.o.me ? g : { ...g, a: g.b, b: g.a, ap: g.bp, bp: g.ap, won: g.won === "a" ? "b" : g.won === "b" ? "a" : g.won };
}

/** Everybody's every game, where everybody stands, and yours next and last whole. Null for a game that isn't drawn so (`h2hReads`). */
export function h2hOf(view: LeagueState, o: H2HAsk): H2HRead | null {
  if (!h2hReads(view) || !StateLogic.MatchupLogic.run(view)) return null;
  const r = new Reader(view, o);
  const weeks = [...r.games.keys()].sort((x, y) => x - y).map((n) => r.week(n));
  const whole = (list: number[]) => {
    for (const n of list) {
      const games = r.games.get(n)!;
      // (Somebody watching, who plays none of it, reads the first of them.)
      const g = r.mine(games) ?? (o.me === null ? games[0] : undefined);
      if (g) return r.match(r.turned(g));
    }
    return null;
  };
  const ns = weeks.map((w) => w.n);
  const next = whole(ns.filter((n) => n > r.newest).slice(0, 1));
  return {
    me: o.me, weeks, rows: r.rows(r.newest), playoffs: r.parts.playoffs ? { teams: r.parts.playoffs.teams, from: r.from, rounds: r.parts.playoffs.rounds } : null,
    starts: r.slots, best: !r.lineups, missed: r.away(), next, last: whole(ns.filter((n) => n <= r.newest).reverse()),
  };
}

/** Your game of a scored episode for its reveal, with everybody else's and where it left you (`view`: the league as it stood after it). Null with none of yours in it. */
export function h2hNight(view: LeagueState, o: H2HAsk, n: number): Pick<DuelNight, "me" | "match" | "week" | "rows" | "place"> | null {
  if (o.me === null || !h2hReads(view) || !StateLogic.MatchupLogic.run(view)) return null;
  const r = new Reader(view, o);
  const g = r.mine(r.games.get(n) ?? []);
  if (!g || g.ap === null) return null;
  const rows = r.rows(n);
  const at = (l: Row[]) => l.find((x) => x.id === o.me)?.place ?? null;
  return { me: o.me, match: r.match(r.turned(g)), week: r.week(n), rows, place: { was: at(r.rows(n - 1)), is: at(rows), of: rows.length } };
}

/** Every game of one episode whole, yours first: the page's arrows, and anybody else's. */
export function h2hAt(view: LeagueState, o: H2HAsk, n: number): MatchRead[] {
  if (!h2hReads(view) || !StateLogic.MatchupLogic.run(view)) return [];
  const r = new Reader(view, o);
  const games = r.games.get(n) ?? [];
  const mine = r.mine(games);
  return [...(mine ? [mine] : []), ...games.filter((g) => g !== mine)].map((g) => r.match(r.turned(g)));
}


