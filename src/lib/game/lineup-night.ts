// A lineup game's night as the watch along reads it (lane 7, part 10; docs/design-round/l7-p10-wa-shape.md): each face's moments
// split for, none and against (player-scoring), the one reason a face scored (point-why), what each seat left on its bench
// (bench-left), who else started or benched someone tonight (ownership), and two lineups compared with the faces both started set
// apart. Pure: it reads the live picture's seats (live-games.ts pictureOf: every seat's starters and bench tonight, each face's
// moments with the points the game's own table gives them), never the engine.

export interface NightMoment {
  label: string;
  points: number;
  /** The moment's event id, so a screen can name it by its segment ("Immunity"). */
  type?: string;
}

export interface NightFace {
  name: string;
  points: number;
  moments?: NightMoment[];
}

export interface NightSeat {
  playerId: string;
  faces: NightFace[];
  bench: NightFace[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface Split {
  /** Scored for them, most first; the same moment twice is one line, its points summed ("Sat out", 2 times). */
  plus: (NightMoment & { times: number })[];
  /** Counted, worth nothing. */
  none: (NightMoment & { times: number })[];
  /** Scored against them, most first. */
  minus: (NightMoment & { times: number })[];
  up: number;
  down: number;
}

/** A face's moments split three ways (player-scoring): the sign is the game's table's, never the moment's name. */
export function splitOf(moments: readonly NightMoment[] | undefined): Split {
  const by = new Map<string, NightMoment & { times: number }>();
  for (const m of moments ?? []) {
    // A moment that scores for once and against once is two lines (it can't net to nothing silently).
    const key = `${Math.sign(m.points)}|${m.label}`;
    const was = by.get(key);
    if (was) {
      was.points = r1(was.points + m.points);
      was.times += 1;
    } else by.set(key, { label: m.label, points: m.points, times: 1, ...(m.type ? { type: m.type } : {}) });
  }
  const all = [...by.values()];
  const plus = all.filter((m) => m.points > 0).sort((a, b) => b.points - a.points || a.label.localeCompare(b.label));
  const minus = all.filter((m) => m.points < 0).sort((a, b) => a.points - b.points || a.label.localeCompare(b.label));
  const none = all.filter((m) => m.points === 0).sort((a, b) => a.label.localeCompare(b.label));
  return { plus, none, minus, up: r1(plus.reduce((t, m) => t + m.points, 0)), down: r1(minus.reduce((t, m) => t + m.points, 0)) };
}

/** The one reason a face scored (point-why): the moment that moved them most in their night's direction (a night up names its
 *  biggest plus, a night down its biggest minus); null for a face nothing has counted for yet. A night of nothing but no-point
 *  moments names the first of them. */
export function whyOf(face: NightFace): string | null {
  const s = splitOf(face.moments);
  if (face.points < 0 && s.minus.length) return s.minus[0].label;
  if (s.plus.length) return s.plus[0].label;
  if (s.minus.length) return s.minus[0].label;
  return s.none[0]?.label ?? null;
}

/** Why a face scored, as the door says it (l7-p10-wa-shape.md A5): the moment that moved them most in their night's direction, and on a
 *  mixed night the biggest of the other sign after it ("Immunity · Sat out a challenge"). Never a zero-point moment; none: empty. */
export function reasonsOf(face: NightFace): NightMoment[] {
  const s = splitOf(face.moments);
  const down = face.points < 0 && s.minus.length;
  const first = down ? s.minus[0] : (s.plus[0] ?? s.minus[0]);
  if (!first) return [];
  const other = first.points > 0 ? s.minus[0] : s.plus[0];
  return other ? [first, other] : [first];
}

/** A face's night as its split in numbers ("+1 · −0.5"), only where both signs scored (a one-signed night is its points). */
export function splitWords(face: NightFace, signed: (n: number) => string): string | null {
  const s = splitOf(face.moments);
  return s.up && s.down ? `${signed(s.up)} · ${signed(s.down)}` : null;
}

export interface BenchLeft {
  /** What the bench scored tonight for you that didn't count (only the faces that scored for: a minus on the bench cost nothing). */
  points: number;
  /** The bench's signed sum (l7-p10-wa-shape.md A11: the number every view of the bench says, so a row reconciles with its faces). */
  net: number;
  /** The faces that scored either way, plus first (most first), then minus; the ones at 0 are `rest`. */
  faces: { name: string; points: number }[];
  rest: string[];
}

/** What a seat had on its bench tonight (bench-left). */
export function benchLeft(seat: NightSeat | null | undefined): BenchLeft {
  const bench = seat?.bench ?? [];
  const faces = bench.filter((f) => f.points !== 0).sort((a, b) => Number(b.points > 0) - Number(a.points > 0) || Math.abs(b.points) - Math.abs(a.points) || a.name.localeCompare(b.name)).map((f) => ({ name: f.name, points: f.points }));
  const plus = faces.filter((f) => f.points > 0);
  return { points: r1(plus.reduce((t, f) => t + f.points, 0)), net: r1(faces.reduce((t, f) => t + f.points, 0)), faces, rest: bench.filter((f) => f.points === 0).map((f) => f.name) };
}

/** Who else has a castaway tonight (ownership): the other seats that started them, and those that benched them, in the seats' order. */
export function holdersOf(seats: readonly NightSeat[], name: string, you: string): { started: string[]; benched: string[] } {
  const others = seats.filter((s) => s.playerId !== you);
  return {
    started: others.filter((s) => s.faces.some((f) => f.name === name)).map((s) => s.playerId),
    benched: others.filter((s) => s.bench.some((f) => f.name === name)).map((s) => s.playerId),
  };
}

/** Said only where it matters (the catalog: "Only you have Jenna"): a starter of yours nobody else started, in a game of more than two,
 *  where most of your starters are shared. The names of your starters only you started, else none. */
export function onlyYours(seats: readonly NightSeat[], you: string): string[] {
  const me = seats.find((s) => s.playerId === you);
  if (!me || seats.length < 3) return [];
  return me.faces.filter((f) => !holdersOf(seats, f.name, you).started.length).map((f) => f.name);
}

export interface Compared<F extends NightFace = NightFace> {
  /** Starters both lineups have: the same points on both sides, so they don't decide it. */
  both: F[];
  /** The rest of each, in the order given (the engine's: most points first). */
  mine: F[];
  theirs: F[];
  /** Your lineup's points less theirs from the faces that differ (the same as the totals' gap). */
  gap: number;
}

/** Two lineups side by side with the starters both have set apart (ownership in the compare). */
export function compareOf<F extends NightFace>(a: { faces: F[] }, b: { faces: F[] }): Compared<F> {
  // Someone both have who pays each a different sum (one's captain) isn't shared: they're part of what decides it.
  const theirs = new Map(b.faces.map((f) => [f.name, f.points]));
  const both = a.faces.filter((f) => theirs.get(f.name) === f.points);
  const shared = new Set(both.map((f) => f.name));
  const mine = a.faces.filter((f) => !shared.has(f.name));
  const rest = b.faces.filter((f) => !shared.has(f.name));
  const sum = (fs: F[]) => fs.reduce((t, f) => t + f.points, 0);
  return { both, mine, theirs: rest, gap: r1(sum(mine) - sum(rest)) };
}

export interface SeasonBench {
  /** The season's bench, signed (A11). */
  points: number;
  /** The episode the bench cost most, and who scored there ("Ep 4 · Ori +4"); null if it never cost anything. */
  most: { episode: number; points: number; faces: { name: string; points: number }[] } | null;
}

/** A finished game's season on the bench (bench-left at the end): the signed sum of every episode's bench, and the episode whose bench
 *  scored most above 0 with the faces that scored there. */
export function seasonBench(weeks: readonly { episode: number; bench: { name: string; points: number }[] }[]): SeasonBench {
  let points = 0;
  let most: SeasonBench["most"] = null;
  for (const w of weeks) {
    const t = r1(w.bench.reduce((s, f) => s + f.points, 0));
    points = r1(points + t);
    if (t > 0 && (!most || t > most.points)) most = { episode: w.episode, points: t, faces: w.bench.filter((f) => f.points > 0).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)) };
  }
  return { points, most };
}
