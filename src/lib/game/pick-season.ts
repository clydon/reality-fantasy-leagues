// A pick game's season for one seat, once it's over (lane 7, part 8; docs/design-round/l7-p8-page-shape.md): each night's pick and
// whether it stayed (or its points), one summary line in the game's own terms, and the extras (a mulligan, a second pick, a buyback)
// each said with what it did. Read from the game's own table (TableRow.picks, the plays' points), so the numbers are the ladder's.
import type { RowPick } from "./game-plays";

export interface SeasonPick {
  id: string;
  /** Stayed (true), went home (false), not decided or void (null). */
  ok: boolean | null;
  /** A pool's second pick, drawn small beside the first. */
  second?: boolean;
  /** Picks for points: what it scored that night. */
  pts?: number;
}
export interface SeasonNight {
  episode: number;
  picks: SeasonPick[];
  /** Picks for points: the night's total. */
  points: number | null;
  /** The night's points multiplied ("×2"), where it isn't 1. */
  times: number | null;
  /** A mulligan forgave the night. */
  forgiven: boolean;
  /** What the night cost you (the check: a tick showed the first pick while the second cost a life): a life lost, or a pool
   *  without lives' run broken; null while undecided. The cell's one mark. */
  cost: boolean | null;
}
export interface SeasonExtra {
  name: string;
  words: string;
  used: boolean;
}
export interface PickSeason {
  nights: SeasonNight[];
  summary: string;
  extras: SeasonExtra[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const and = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "+"}${Math.abs(Math.round(n * 10) / 10)}`;
const num = (n: number) => String(Math.round(n * 10) / 10);

export interface PoolIn {
  picks: RowPick[];
  /** The game's first episode, and the last it counted. */
  from: number;
  through: number;
  /** The episode the seat went out in for good, or null. */
  out: number | null;
  /** Lives left, and the game's lives (null: a pool without lives). */
  lives: number | null;
  livesOf: number | null;
  /** The seat won the game. */
  won: boolean;
  mulligans: number | null;
  buyback: { cost: number } | null;
  /** The game never lets a castaway be picked twice (get.repeat never: the "used" badge). */
  never: boolean;
  /** How many castaways the season had. */
  castCount: number;
  name: (id: string) => string;
  ep: (n: number) => string;
}

/** A pool's season (pick who stays): its nights through the one the seat went out in, the summary and the extras. */
export function poolSeasonOf(i: PoolIn): PickSeason {
  const last = Math.min(i.through, i.out ?? i.through);
  const nights: SeasonNight[] = [];
  for (let n = Math.max(1, i.from); n <= last; n++) {
    const k = i.picks.find((p) => p.episode === n);
    const picks: SeasonPick[] = [];
    if (k?.castawayId && !k.skipped) picks.push({ id: k.castawayId, ok: k.correct });
    if (k?.second?.id) picks.push({ id: k.second.id, ok: k.second.void ? null : k.second.correct, second: true });
    const decided = picks.some((p) => p.ok !== null) || !!k?.skipped || (k?.correct === false && !k.castawayId);
    const cost = !decided ? null : i.livesOf ? !!k?.lifeLost : !k?.forgiven && (picks.some((p) => p.ok === false) || !picks.length);
    nights.push({ episode: n, picks, points: null, times: null, forgiven: !!k?.forgiven, cost });
  }
  const firsts = nights.map((x) => x.picks.find((p) => !p.second)).filter((p): p is SeasonPick => !!p && p.ok !== null);
  const stayed = firsts.filter((p) => p.ok).length;
  const bits: string[] = [];
  if (i.livesOf) {
    // The nights named, so the summary matches the crosses (the check: "2 lives lost" over crosses on other nights).
    const lost = nights.filter((x) => x.cost).map((x) => i.ep(x.episode));
    bits.push(lost.length ? `Lost a life ${and(lost)}` : "Never lost a life");
    bits.push(i.won && i.lives != null ? `won with ${plural(i.lives, "life", "lives")} left` : i.out != null ? `out ${i.ep(i.out)}` : `${plural(i.lives ?? 0, "life", "lives")} left`);
  } else {
    bits.push(`${stayed} of ${firsts.length} stayed`);
    // Who you used, where no one was picked twice (a pool that never repeats, or one that cycles and never came round).
    const ids = nights.flatMap((x) => x.picks.map((p) => p.id));
    const used = new Set(ids).size;
    if (!i.never && used < ids.length) return { nights, summary: bits.join(" · "), extras: extrasOf(i, nights, last) };
    bits.push(`${used} used`);
    if (i.castCount > used) bits.push(`${i.castCount - used} never picked`);
  }
  return { nights, summary: bits.join(" · "), extras: extrasOf(i, nights, last) };
}

/** The extras a pool has, each said with what it did (a mulligan, a second pick, a buyback); unused ones once, quietly. */
function extrasOf(i: PoolIn, nights: SeasonNight[], last: number): SeasonExtra[] {
  const extras: SeasonExtra[] = [];
  if (i.mulligans) {
    const spent = nights.filter((x) => x.forgiven);
    for (const x of spent) {
      const gone = x.picks.find((p) => p.ok === false);
      extras.push({ name: "Mulligan", words: `${i.ep(x.episode)} · ${gone ? `${i.name(gone.id)} went home; ` : ""}it kept your ${i.livesOf ? "life" : "run"}`, used: true });
    }
    const left = i.mulligans - spent.length;
    if (left > 0) extras.push({ name: "Mulligan", words: spent.length ? `${left} more not used` : "not used", used: false });
  }
  // A second pick is a second risk (it counts on a night two go home, or every night where the game says so): what it earned or cost.
  const seconds = nights.map((x) => ({ ep: x.episode, p: x.picks.find((p) => p.second) })).filter((x) => x.p && x.p.ok !== null);
  if (seconds.length) {
    const right = seconds.filter((x) => x.p!.ok).length;
    const costly = (ep: number) => !!nights.find((x) => x.episode === ep)?.cost;
    const cost = seconds.filter((x) => x.p!.ok === false && costly(x.ep)).map((x) => `${i.ep(x.ep)} (${i.name(x.p!.id)})`);
    const home = seconds.filter((x) => x.p!.ok === false && !costly(x.ep)).map((x) => `${i.ep(x.ep)} (${i.name(x.p!.id)})`);
    const said = [`${right} of ${seconds.length} stayed`, cost.length ? `cost you ${i.livesOf ? "a life" : "your run"} ${and(cost)}` : "", home.length ? `went home ${and(home)}` : ""];
    extras.push({ name: "Second pick", words: said.filter(Boolean).join(" · "), used: true });
  }
  if (i.buyback) {
    const back = i.picks.find((p) => typeof p.boughtBack === "number" && p.episode <= last);
    extras.push(back ? { name: "Buyback", words: `bought back in ${i.ep(back.episode)} · cost ${plural(back.boughtBack ?? i.buyback.cost, "point")}`, used: true } : { name: "Buyback", words: "not used", used: false });
  }
  return extras;
}

export interface PointsNightIn {
  episode: number;
  plays: { id: string; pts: number }[];
  total: number;
  times: number | null;
}

/** Picks for points: each night's picks with their points, the season's total (the ladder's) and its best night. */
export function pointsSeasonOf(nightsIn: PointsNightIn[], total: number, ep: (n: number) => string): PickSeason {
  const nights: SeasonNight[] = nightsIn.map((x) => ({ episode: x.episode, picks: x.plays.map((p) => ({ id: p.id, ok: null, pts: p.pts })), points: x.plays.length ? x.total : null, times: x.times && x.times !== 1 ? x.times : null, forgiven: false, cost: null }));
  const made = nights.reduce((t, x) => t + x.picks.length, 0);
  const best = nights.filter((x) => x.points != null).sort((a, b) => b.points! - a.points! || a.episode - b.episode)[0];
  const bits = [`${num(total)} points from ${plural(made, "pick")}`];
  if (best && best.points! > 0) bits.push(`best ${ep(best.episode)}, ${signed(best.points!)}`);
  return { nights, summary: bits.join(" · "), extras: [] };
}
