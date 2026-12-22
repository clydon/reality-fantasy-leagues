import FIT from "./chances.json";

// Dev only: how likely each answer is at its moment (docs/design-round/midgame-calls.md, "What each answer is worth"), from the plays and
// the week's projections alone, so every phone at that play says the same. Fitted by scripts/dev-test/midgame-chances.py on 2025's
// regular season. Two uses: a question with an answer likelier than FAIR isn't asked, and, later, what a bet on an answer pays.

/** No question where one answer is likelier than this. */
export const FAIR = 2 / 3;

/** How a drive ends, first to last as FIT.ends, from its start: yards to go (null: a kickoff first), seconds left in the half, the score. */
export function driveChances(d: { togo: number | null; left: number; period: number; lead: number; off: number; def: number }): { Touchdown: number; "Field goal": number; Punt: number; Turnover: number; scores: number } {
  const x = (d.togo ?? 70) / 100;
  const late = d.period === 4 && d.left < 480 ? 1 : 0;
  const f = [1, x, x * x, d.togo == null ? 1 : 0, Math.min(d.left, 420) / 420, d.left < 150 ? 1 : 0, late * Number(d.lead < 0), late * Number(d.lead > 0), late * Number(d.lead < -8), (d.off - 290) / 60, (d.def - 290) / 60];
  const z = FIT.ends.map((_, k) => Math.exp(f.reduce((n, v, i) => n + v * FIT.drive[i][k], 0)));
  const all = z.reduce((a, b) => a + b, 0);
  const [td, fg, punt, over, missed] = z.map((v) => v / all);
  // As a call counts it: a try is a field goal, made or not, and the half running out counts for nobody.
  const t = td + fg + missed + punt + over;
  return { Touchdown: td / t, "Field goal": (fg + missed) / t, Punt: punt / t, Turnover: over / t, scores: td + fg };
}

/** A total reaching its number: `need` more, where `base` was expected, with the score as it stands (`cell`). */
export function reachChance(stat: string, cell: string, need: number, base: number): number {
  const q = (FIT.reach as Record<string, number[]>)[`${stat}:${cell}`];
  if (!q || base <= 0) return 0.5;
  const r = need / base;
  const i = q.findIndex((x) => x >= r);
  const at = i < 0 ? 1 : i === 0 ? 0 : (i - 1 + (r - q[i - 1]) / Math.max(1e-6, q[i] - q[i - 1])) / (q.length - 1);
  return Math.min(0.97, Math.max(0.03, 1 - at));
}

const sig = (w: number[], x: number) => 1 / (1 + Math.exp(-(w[0] + w[1] * x)));
export const againChance = (left: number) => sig(FIT.again, left);
/** The side with the ball scoring next, by how much better its attack is meant to be. */
export const nextChance = (off: number, def: number) => sig(FIT.next, (off - def) / 60);
export const touchdownChance = FIT.touchdown;

/** Later, not now: what 10 points on an answer comes back as, at the chance it had when you gave it. */
export const pays = (chance: number, stake = 10) => Math.max(stake + 1, Math.round(stake / Math.max(0.05, Math.min(0.95, chance))));
