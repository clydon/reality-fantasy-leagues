import type { Race } from "@/lib/sports/race";
import { weekFor } from "../sports/categories-view";
import type { GameView, TableRow } from "./game-view";
import { leadOf } from "./modules";
import { playoffRun, roundName, runTail } from "./playoff-runs";
import { teamNamed } from "./people-named";

// How a game was won, as one picture and one line, for the reveal's end slides (lane 8 part 2): the season's race for points, lives lost
// for a pool, the bracket for a head to head's playoffs, the bank's curve for bets, right calls a night for a game of questions. The line
// is the turning point ("Riley led until Ep 9"). Read from the game's own view (game-plays.ts squares, the table, the bracket), at the
// viewer's mark; a picture whose numbers don't come to the table's is never drawn (the totals are, as bars). Pure, for the tests:
// tests/won-story.test.js; src/new/show/won-picture.tsx draws it.

/** A seat on a picture: its face's id, "You" or a first name. */
export interface StorySeat {
  id: string;
  name: string;
  you: boolean;
  won: boolean;
  place: number;
}
/** One episode on a seat's row: `on` it stayed, was right or won the night; `off` it wasn't; `lost` a life or the run went (`lives`: how
 *  many, where two picks went on one night); `back` the last life went and they bought back in; `saved` a mulligan kept it; `bar` that
 *  night's points as a share of the most anyone had in one; `none` they weren't playing. */
export type NightCell = { episode: number; state: "on" | "off" | "lost" | "back" | "saved" | "none"; lives?: number } | { episode: number; state: "bar"; h: number };
export interface StoryRow extends StorySeat {
  cells: NightCell[];
  /** The row's end: a number, lives left, or how they left ("Out Ep 8"). */
  end: { n: number } | { lives: number; of: number } | { words: string };
}
export interface BracketSide extends StorySeat {
  points: number | null;
}
export type StoryPicture =
  | { kind: "race"; caption: string; unit: string; race: Race; first: number; floor?: number }
  | { kind: "nights"; of: "run" | "lives" | "right" | "wins" | "points"; caption: string; episodes: number[]; rows: StoryRow[]; /** Together: the couch's lives, and the nights it lost one. */ couch?: { of: number; lost: number[] } }
  | { kind: "bracket"; caption: string; rounds: { name: string; games: { a: BracketSide | null; b: BracketSide | null; winner: string | null }[] }[] }
  | { kind: "bars"; caption: string; unit: "worth" | "points"; rows: (StorySeat & { total: number })[] };
export interface WonStory {
  picture: StoryPicture;
  /** The turning point, or null where nothing turned. */
  turn: Turn | null;
  /** A game of secret roles, once they're out (GameView.roles): who had it and whether it paid, before the turning point. */
  secret?: Turn;
}
/** The turning point in words, and the seats it's about (their ids on the picture, which draws them in their colour). */
export interface Turn {
  words: string;
  who: string[];
}

export interface StoryWords {
  /** An episode by name ("Ep 9", "Wk 9"). */
  ep: (n: number) => string;
  /** The last one, as a fan says it in a sentence ("the finale"); null: by its name. */
  last: string | null;
  /** What an episode is ("episode", "week"). */
  each: string;
  /** The playoffs' last round, in a sentence ("the final"; a sport's is "the championship", never "the final", which reads as a game's). */
  final: string;
  /** From its first episode to its last: "all season", or "all the way" for a game that ends before the season does. */
  whole?: string;
}
export const WORDS: StoryWords = { ep: (n) => `Ep ${n}`, last: null, each: "episode", final: "the final", whole: "all season" };

const near = (a: number, b: number) => Math.abs(a - b) < 0.051;
const first = (s: string) => String(s ?? "").split(" ")[0];
/** "You, Jordan and Sam". */
export const and = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Who led and until when: "Alex led all season"; "You led from Ep 3 on" (in front for most of it: a season's first weeks are never its
 *  story); "Riley led until Ep 9" (someone who had led most of the way), else "Jordan went in front in Ep 11"; two level at the end,
 *  "Level from Ep 12". `totals`: a running total an episode (no start), by seat; `winners`: who won. Null
 *  where the numbers don't say (a tie-break decided it, nobody ever scored). */
export function leadTurn(seats: { id: string; name: string }[], totals: Record<string, number[]>, episodes: number[], winners: string[], w: StoryWords = WORDS): Turn | null {
  const n = episodes.length;
  if (n < 2 || !winners.length || seats.length <= winners.length) return null;
  const at = (id: string, i: number) => totals[id]?.[i] ?? 0;
  const top = (i: number) => Math.max(...seats.map((s) => at(s.id, i)));
  if (!winners.every((id) => near(at(id, n - 1), top(n - 1)))) return null;
  const until = (i: number) => (i === n - 1 && w.last ? w.last : w.ep(episodes[i]));
  // The first episode that told anyone apart: "all season" starts there.
  const started = episodes.findIndex((_, i) => seats.some((s) => at(s.id, i) < top(i)));
  if (started < 0) return null;
  // The first episode from which every winner was at the top to the end.
  let since = n - 1;
  while (since > 0 && winners.every((id) => near(at(id, since - 1), top(since - 1)))) since--;
  const names = (xs: { name: string }[]) => and(xs.map((x) => x.name));
  const won = names(seats.filter((s) => winners.includes(s.id)));
  if (since <= started) return { words: winners.length > 1 ? `Level ${w.whole ?? "all season"}` : `${won} led ${w.whole ?? "all season"}`, who: winners };
  if (winners.length > 1) return { words: since === n - 1 && w.last ? `Drew level in ${w.last}` : `Level from ${until(since)}`, who: winners };
  if ((n - since) * 2 > n) return { words: `${won} led from ${until(since)} on`, who: winners };
  // Whoever was ahead the night before, if they'd led most of the way there: a lead that kept changing hands is the winner's to tell.
  const led = (id: string) => episodes.slice(started, since).filter((_, i) => near(at(id, started + i), top(started + i))).length;
  const ahead = seats.filter((s) => near(at(s.id, since - 1), top(since - 1)));
  if (ahead.length <= 2 && ahead.every((s) => led(s.id) * 2 > since - started)) return { words: `${names(ahead)} led until ${until(since)}`, who: ahead.map((s) => s.id) };
  return { words: `${won} went in front in ${until(since)}`, who: winners };
}

/** Where a race's plot starts: at 0, but where every total sits well above it (banks from 500) or one goes well under. */
export function raceFloor(all: number[], floor = 0): number {
  const [min, max] = [Math.min(floor, ...all), Math.max(floor, ...all)];
  return min > max / 2 ? Math.floor(min / 50) * 50 : min < -max / 20 ? min : 0;
}

/** Each seat's running total an episode, brought to the table's own: a bank's start added (the same for everyone), a seat cut held where
 *  it was cut, points paid only at the end put on the last night. Null when most of a total isn't in its nights (season calls, a market). */
export function runningTotals(g: Pick<GameView, "table" | "plays">, episodes: number[]): { totals: Record<string, number[]>; floor: number } | null {
  if (episodes.length < 2 || !g.table.length) return null;
  const totals: Record<string, number[]> = {};
  for (const r of g.table) {
    let run = 0;
    let held: number | null = null;
    totals[r.playerId] = episodes.map((n) => {
      if (held != null) return held;
      const sq = g.plays.rows[r.playerId]?.find((x) => x.episode === n);
      run = sq?.total ?? run + (sq?.points ?? 0);
      if (r.outAt != null && n >= r.outAt) held = run;
      return run;
    });
  }
  const ends = g.table.map((r) => totals[r.playerId].at(-1) ?? 0);
  const gaps = g.table.map((r, i) => r.total - ends[i]);
  const floor = g.table.length > 1 && gaps[0] > 0 && !near(gaps[0], 0) && gaps.every((x) => near(x, gaps[0])) && ends.some((x) => !near(x, 0)) ? gaps[0] : 0;
  for (const r of g.table) {
    const t = totals[r.playerId].map((v) => v + floor);
    const left = r.total - (t.at(-1) ?? 0);
    if (!near(left, 0)) {
      if (Math.abs(left) > Math.abs(r.total) / 2) return null;
      t[t.length - 1] = r.total;
    }
    totals[r.playerId] = t;
  }
  return { totals, floor };
}

/** A game in stages as one race: each stage's nights on top of the ones before, when they come to the overall's own totals. */
function stagedTotals(g: GameView, all: GameView[]): { totals: Record<string, number[]>; floor: number; episodes: number[] } | null {
  const stages = all.filter((x) => x.stageOf === g.leagueId && x.plays.episodes.length).sort((a, b) => a.plays.episodes[0] - b.plays.episodes[0]);
  if (stages.length < 2) return null;
  const who = (r: TableRow) => r.userId ?? r.playerId;
  const episodes = stages.flatMap((x) => x.plays.episodes);
  if (new Set(episodes).size !== episodes.length) return null;
  const totals: Record<string, number[]> = Object.fromEntries(g.table.map((r) => [r.playerId, []]));
  for (const x of stages) {
    // A stage of one episode has no race of its own: its totals are that night's.
    const run = x.plays.episodes.length > 1 ? runningTotals(x, x.plays.episodes) : { totals: Object.fromEntries(x.table.map((r) => [r.playerId, [r.total]])), floor: 0 };
    if (!run || run.floor) return null;
    for (const r of g.table) {
      const mine = x.table.find((y) => who(y) === who(r));
      const from = totals[r.playerId].at(-1) ?? 0;
      totals[r.playerId].push(...x.plays.episodes.map((_, i) => from + (mine ? run.totals[mine.playerId][i] : 0)));
    }
  }
  return g.table.every((r) => near(totals[r.playerId].at(-1) ?? 0, r.total)) ? { totals, floor: 0, episodes } : null;
}

/** Who held the secret role and what it paid: "Riley was the Traitor · it paid 14 points", "You and Ada were the Traitors · it paid 10 points each". */
function secretOf(g: GameView): Turn | null {
  const held = (g.roles?.holders ?? []).flatMap((h) => {
    const r = g.table.find((x) => x.playerId === h.playerId);
    return r ? [{ id: r.userId ?? r.playerId, name: r.you ? "You" : first(r.name), you: r.you, points: Math.round(h.points * 10) / 10 }] : [];
  });
  if (!g.roles || !held.length) return null;
  const many = held.length > 1;
  const same = held.every((h) => h.points === held[0].points), one = held[0].points;
  const paid = same && !one ? "nothing" : same ? `${one} ${one === 1 ? "point" : "points"}${many ? " each" : ""}` : `${and(held.map((h) => String(h.points)))} points`;
  return { words: `${and(held.map((h) => h.name))} ${many || held[0].you ? "were" : "was"} the ${g.roles.name}${many ? "s" : ""} · it paid ${paid}`, who: held.map((h) => h.id) };
}

/** The game's story, or null with nobody to tell it about. `all`: the couch's other games on the season (a game in stages is its stages'
 *  nights, one after the other). */
export function wonStory(g: GameView, all: GameView[] = [], words: Partial<StoryWords> = {}): WonStory | null {
  const story = storyOf(g, all, words);
  const secret = story && secretOf(g);
  return story && secret ? { ...story, secret } : story;
}

function storyOf(g: GameView, all: GameView[], words: Partial<StoryWords>): WonStory | null {
  const w = { ...WORDS, ...words };
  if (g.table.length < 2) return null;
  const lead = leadOf(g.page);
  const placeOf = (r: TableRow) => (lead === "teams" ? (g.teams?.teams.find((t) => t.members.includes(r.playerId))?.place ?? r.place) : r.place);
  const nameOf = (r: TableRow) => (r.you ? "You" : first(r.name));
  const seat = (r: TableRow): StorySeat => ({ id: r.userId ?? r.playerId, name: nameOf(r), you: r.you, won: placeOf(r) === 1, place: placeOf(r) });
  const rows = [...g.table].sort((a, b) => placeOf(a) - placeOf(b));
  const winners = rows.filter((r) => placeOf(r) === 1);
  const winnerIds = winners.map((r) => r.playerId);
  const named = rows.map((r) => ({ id: r.playerId, name: nameOf(r) }));
  // A turn's seats by the ids the picture draws them with.
  const drawn = (t: Turn | null): Turn | null => t && { ...t, who: rows.filter((r) => t.who.includes(r.playerId)).map((r) => seat(r).id) };
  const episodes = g.plays.episodes;
  const saidOf = (eps: number[]) => (n: number) => (n === eps.at(-1) && w.last ? w.last : w.ep(n));
  const said = saidOf(episodes);
  const by = `${w.each} by ${w.each}`;
  const squares = (r: TableRow) => new Map((g.plays.rows[r.playerId] ?? []).map((x) => [x.episode, x]));

  const race = (totals: Record<string, number[]>, eps: number[], caption: string, unit: string, floor = 0): StoryPicture => {
    const low = raceFloor(Object.values(totals).flat(), floor);
    return {
      kind: "race",
      caption,
      unit,
      first: eps[0],
      ...(low !== 0 ? { floor: low } : {}),
      race: { steps: eps.map(w.ep), lines: rows.map((r) => ({ id: seat(r).id, name: nameOf(r), you: r.you, totals: [floor, ...totals[r.playerId]] })) },
    };
  };

  // Together: each person's right answers a night, over the lives the couch lost.
  if (g.coop?.nights?.length) {
    const nights = g.coop.nights;
    const right = (r: TableRow) =>
      nights.map((x): NightCell => {
        const a = x.answers.find((y) => y.seat === r.playerId);
        return { episode: x.episode, state: !a || a.right === null ? "none" : a.right ? "on" : "off" };
      });
    const count = (cells: NightCell[]) => cells.filter((c) => c.state === "on").length;
    const lost = g.coop.lost.map((x) => x.episode);
    return {
      picture: {
        kind: "nights",
        of: "right",
        caption: `Right answers, ${by}`,
        episodes: nights.map((x) => x.episode),
        rows: rows
          .map((r) => ({ ...seat(r), won: false, cells: right(r) }))
          .map((r) => ({ ...r, end: { n: count(r.cells) } }))
          .sort((a, b) => b.end.n - a.end.n),
        couch: { of: g.coop.of, lost },
      },
      turn: { words: lost.length ? `Nobody saw it coming in ${and(lost.map(saidOf(nights.map((x) => x.episode))))}` : "Someone saw it coming every time", who: [] },
    };
  }

  // Head to head decided by its playoffs: the bracket.
  const po = g.matchups?.playoffs;
  if (po?.champion && po.bracket.some((r) => r.played)) {
    const sideOf = (id: string | null, points: number | null): BracketSide | null => {
      const r = id ? g.table.find((x) => (x.side?.id ?? x.playerId) === id) : null;
      return r ? { ...seat(r), ...(r.side ? { name: r.side.name ?? first(r.name) } : {}), points } : null;
    };
    const best = po.seeds?.[0] ?? null;
    const top = sideOf(best, null);
    const run = best ? playoffRun(po, best) : null;
    return {
      picture: {
        kind: "bracket",
        caption: "The playoffs",
        rounds: po.bracket
          .filter((r) => r.played)
          .map((r, i) => ({ name: roundName(i + 1, po.rounds).replace(/^Final$/, cap(w.final.replace(/^the /, ""))), games: r.games.map((x) => ({ a: sideOf(x.a, x.aPoints), b: sideOf(x.b, x.bPoints), winner: sideOf(x.winner, null)?.id ?? null })) })),
      },
      turn: !top || !run ? null : { words: best === po.champion ? `${top.name} had the best record too` : `${top.name} had the best record, then ${run.how === "lost" ? `lost ${w.final}` : `went ${runTail(run)}`}`, who: [top.id] },
    };
  }

  // A pool: who stayed in, night by night, and the lives each one lost.
  if (g.plays.kind === "pick") {
    const picksOf = (r: TableRow) => new Map(r.picks.map((p) => [p.episode, p]));
    if (rows.some((r) => r.lives != null)) {
      const of = Math.max(1, ...rows.flatMap((r) => [r.lives ?? 0, ...r.picks.map((p) => p.lives ?? 0)]));
      const beaten = rows.filter((r) => !winners.includes(r));
      const end = beaten.length && beaten.every((r) => r.outAt != null) ? Math.max(...beaten.map((r) => r.outAt!)) : null;
      return {
        picture: {
          kind: "nights",
          of: "lives",
          caption: `Lives lost, ${by}`,
          episodes,
          rows: rows.map((r) => {
            const picks = picksOf(r);
            return {
              ...seat(r),
              cells: episodes.map((n): NightCell => {
                const p = r.outAt != null && n > r.outAt ? null : picks.get(n);
                // The lives that night took, counted, so the broken hearts add up to the lives gone.
                const had = r.picks.filter((x) => x.episode < n && x.lives != null).at(-1)?.lives ?? of;
                const went = !p?.lifeLost ? 0 : p.boughtBack != null ? had : had - (p.lives ?? had - 1);
                return { episode: n, state: !p ? "none" : p.boughtBack != null ? "back" : p.lifeLost ? "lost" : p.forgiven ? "saved" : "on", ...(went > 1 ? { lives: went } : {}) };
              }),
              end: r.outAt != null ? { words: `Out ${w.ep(r.outAt)}` } : { lives: r.lives ?? 0, of },
            };
          }),
        },
        turn: end != null ? { words: `${and(beaten.filter((r) => r.outAt === end).map(nameOf))} went out in ${said(end)}`, who: [] } : null,
      };
    }
    const runs = rows.map((r) => {
      const picks = picksOf(r);
      let best: number[] = [];
      let run: number[] = [];
      for (const n of episodes) {
        const p = picks.get(n);
        if (!p) continue;
        run = p.correct || p.forgiven ? [...run, n] : [];
        if (run.length > best.length) best = run;
      }
      return { r, picks, best };
    });
    const win = runs.filter((x) => winners.includes(x.r));
    const second = runs.find((x) => !winners.includes(x.r)) ?? null;
    const broke = second?.best.length ? episodes.find((n) => n > second.best.at(-1)! && second.picks.get(n)?.correct === false) : undefined;
    return {
      picture: {
        kind: "nights",
        of: "run",
        caption: `Picks that stayed in, ${by}`,
        episodes,
        // Bright through their best run, the streak that counted; a pick that stayed outside it is quiet.
        rows: runs.map(({ r, picks, best }) => ({ ...seat(r), cells: episodes.map((n): NightCell => ({ episode: n, state: best.includes(n) ? "on" : !picks.get(n) ? "none" : picks.get(n)!.correct === false ? "lost" : "off" })), end: { n: r.total } })),
      },
      turn: win.length === 1 && win[0].best.length === episodes.length ? { words: `${nameOf(win[0].r)} never missed`, who: [] } : broke && second ? { words: `${second.r.you ? "Your" : `${nameOf(second.r)}'s`} run ended in ${said(broke)}`, who: [] } : null,
    };
  }

  // Won by the most episodes: whose each one was.
  if (g.plays.kind === "won" && g.weeksWon) {
    const on = new Map(rows.map((r) => [r.playerId, new Set((g.plays.rows[r.playerId] ?? []).filter((x) => x.won).map((x) => x.episode))]));
    const adds = rows.every((r) => near(on.get(r.playerId)!.size, g.weeksWon![r.playerId] ?? 0));
    const running = Object.fromEntries(rows.map((r) => [r.playerId, episodes.map((_, i) => episodes.slice(0, i + 1).filter((n) => on.get(r.playerId)!.has(n)).length)]));
    return {
      picture: {
        kind: "nights",
        of: "wins",
        caption: `${cap(w.each)}s won`,
        episodes,
        rows: rows.map((r) => ({ ...seat(r), cells: episodes.map((n): NightCell => ({ episode: n, state: on.get(r.playerId)!.has(n) ? "on" : "off" })), end: { n: g.weeksWon![r.playerId] ?? 0 } })),
      },
      turn: adds ? drawn(leadTurn(named, running, episodes, winnerIds, w)) : null,
    };
  }

  // Head to head with no playoffs to draw: wins as a race.
  if (lead === "head-to-head" && episodes.length >= 2) {
    const wins = Object.fromEntries(
      rows.map((r) => {
        const sq = squares(r);
        let run = 0;
        return [r.playerId, episodes.map((n) => (run += sq.get(n)?.result?.r === "W" ? 1 : sq.get(n)?.result?.r === "T" ? 0.5 : 0))];
      })
    );
    return { picture: race(wins, episodes, `Wins after each ${w.each}`, "Wins"), turn: drawn(leadTurn(named, wins, episodes, winnerIds, w)) };
  }

  // A sport's categories, head to head: the categories won decide it, a tie a half (sports/race.ts raceMeasure, the season graph's own
  // rule), never its points, which are zeros; roto's points are roto points.
  const cats = g.categories?.by === "categories" ? g.categories : null;
  if (cats && episodes.length >= 2) {
    const won = Object.fromEntries(
      rows.map((r) => {
        let run = 0;
        return [r.playerId, episodes.map((n) => ((x) => (run += x ? x.won + x.tied / 2 : 0))(weekFor(cats, r.playerId, n)))];
      })
    );
    return { picture: race(won, episodes, `Categories won after each ${w.each}`, "Categories won"), turn: drawn(leadTurn(named, won, episodes, winnerIds, w)) };
  }

  // Roto: everyone's points as they stood after each week (they rise and fall: a category taken is another's lost).
  const rotoBy = g.categories?.by === "roto" ? (g.categories.rotoBy ?? []).filter((x) => episodes.includes(x.episode)) : [];
  if (rotoBy.length >= 2) {
    const at = rotoBy.map((x) => x.episode);
    const stood = Object.fromEntries(rows.map((r) => [r.playerId, rotoBy.map((x) => x.totals[r.playerId] ?? 0)]));
    return { picture: race(stood, at, `Roto points after each ${w.each}`, "Roto points"), turn: drawn(leadTurn(named, stood, at, winnerIds, w)) };
  }

  const plain = (): WonStory => ({
    picture: {
      kind: "bars",
      caption: lead === "worth" ? "What each team was worth" : cats ? "Categories won" : g.categories?.by === "roto" ? "Roto points" : "Points",
      unit: lead === "worth" ? "worth" : "points",
      rows: rows.map((r) => ({ ...seat(r), total: cats && r.record ? r.record.wins + r.record.ties / 2 : r.total })),
    },
    turn: null,
  });
  if (lead === "worth") return plain();
  const mine = g.plays.kind === "staged" ? null : runningTotals(g, episodes);
  const run = g.plays.kind === "staged" ? stagedTotals(g, all) : mine ? { ...mine, episodes } : null;
  // Season calls: nothing on any night until the last one settles them.
  if (!run) return { ...plain(), turn: w.last && g.plays.kind === "points" && rows.every((r) => near(squares(r).get(episodes.at(-1) ?? 0)?.total ?? 0, 0)) ? { words: `Every point came in ${w.last}`, who: [] } : null };

  // Couch teams: each person's line is their team's.
  if (lead === "teams" && g.teams) {
    const mean = g.teams.score === "mean";
    const teams = g.teams.teams;
    const line = new Map(teams.map((t) => [t.id, run.episodes.map((_, i) => t.members.reduce((s, m) => s + (run.totals[m]?.[i] ?? 0), 0) / (mean ? Math.max(1, t.members.length) : 1))]));
    if (!teams.every((t) => near(line.get(t.id)!.at(-1)!, t.points))) return plain();
    const totals = Object.fromEntries(rows.map((r) => [r.playerId, line.get(teams.find((t) => t.members.includes(r.playerId))?.id ?? "") ?? run.totals[r.playerId]]));
    const sides = teams.map((t) => ({ id: t.id, name: t.members.includes(g.playerId) ? "Your team" : teamNamed(t.members.map((m) => first(g.table.find((r) => r.playerId === m)?.name ?? ""))) }));
    return {
      picture: race(totals, run.episodes, `Each team's ${mean ? "average" : "points"} after each ${w.each}`, "Points"),
      turn: ((t) => t && { ...t, who: rows.filter((r) => teams.some((x) => t.who.includes(x.id) && x.members.includes(r.playerId))).map((r) => seat(r).id) })(leadTurn(sides, Object.fromEntries(line), run.episodes, teams.filter((t) => t.place === 1).map((t) => t.id), w)),
    };
  }

  const turn = drawn(leadTurn(named, run.totals, run.episodes, winnerIds, w));
  const bank = g.page.facts.bank != null;
  // A game of questions, calls or lines (no team, no bank): what each night brought.
  const asked = g.plays.blocks.length > 0 && g.plays.blocks.every((b) => b === "answers" || b === "calls" || b === "slate" || (b === "card" && g.linePoints != null));
  if (asked && !bank && g.plays.kind === "points") {
    const pts = new Map(rows.map((r) => [r, episodes.map((n) => squares(r).get(n)?.points ?? 0)]));
    const most = Math.max(...[...pts.values()].flat());
    if (most > 0 && rows.every((r) => pts.get(r)!.every((x) => x >= 0) && near(pts.get(r)!.reduce((a, b) => a + b, 0), r.total)))
      return {
        picture: {
          kind: "nights",
          of: "points",
          caption: `${g.plays.blocks.includes("calls") ? "Right calls" : g.linePoints === 1 ? "Lines" : "Points"} each ${w.each}`,
          episodes,
          rows: rows.map((r) => ({ ...seat(r), cells: pts.get(r)!.map((x, i): NightCell => ({ episode: episodes[i], state: "bar", h: x / most })), end: { n: r.total } })),
        },
        turn,
      };
  }
  const what = bank ? "Bank" : g.categories?.by === "roto" ? "Roto points" : "Points";
  return { picture: race(run.totals, run.episodes, `${bank ? "Each bank" : what} after each ${w.each}`, what, run.floor), turn };
}
