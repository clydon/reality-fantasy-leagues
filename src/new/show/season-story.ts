import type { GameView, TableRow } from "../data";

// How a season went, in numbers every end-of-season surface says the same way (round e3r, docs/design-round/e3r-spec.md §2-§5:
// Tonight's finished card, the Final tab, the standings, the reveal's end). E3's review: "nothing says how the champion won", and a
// solo season had nothing to measure against ("1st of 1"). Pure, for the tests.

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const plural = (n: number, one: string) => `${num(n)} ${Math.abs(n) === 1 ? one : `${one}s`}`;

/** Each player's running total after each episode, from the game's plays (game-plays.ts rows), 1..through. */
export function totalsByEpisode(wg: GameView): Record<string, number[]> {
  const rows = wg.plays.rows as Record<string, { episode: number; total?: number | null }[]>;
  const T = wg.through;
  const out: Record<string, number[]> = {};
  for (const r of wg.table) {
    let last = 0;
    out[r.playerId] = Array.from({ length: T }, (_, i) => {
      const at = rows[r.playerId]?.find((s) => s.episode === i + 1)?.total;
      if (at != null) last = at;
      return last;
    });
  }
  return out;
}

/** The first episode from which `playerId` was in first (alone or tied) after every episode to the end; null if never. */
export function ledSince(wg: GameView, playerId: string): number | null {
  const cum = totalsByEpisode(wg);
  const mine = cum[playerId];
  if (!mine?.length) return null;
  const first = (e: number) => Object.entries(cum).every(([id, c]) => id === playerId || c[e] <= mine[e]);
  let since: number | null = null;
  for (let e = mine.length - 1; e >= 0; e--) {
    if (!first(e)) break;
    since = e + 1;
  }
  return since;
}

/** A points game's winner's line: "Won by 3 · led since Ep 9 · best night the finale, +27" (the computer: "Ada, the computer, won
 *  by 11.5"). `champ`: the winner's row; `second`: the runner-up's (null alone). `how`: how it was won in the game's own terms
 *  (modules.ts glanceHow: "reached 50 first", "won · last one standing", "won by $40"), in place of the margin in points. */
export function howTheyWon(wg: GameView, champ: TableRow, second: TableRow | null, o: { ep: (n: number) => string; bot?: boolean; /** Whoever else is 1st, by name (or just that someone is). */ tie?: boolean | string[]; how?: string | null }): string {
  const parts: string[] = [];
  const who = champ.you ? "You" : champ.name.split(" ")[0];
  if (o.tie) parts.push(`${Array.isArray(o.tie) ? [who, ...o.tie.slice(0, -1)].join(", ") + ` and ${o.tie[o.tie.length - 1]}` : who} tied for 1st`);
  else if (o.how) parts.push(`${o.bot ? `${who}, the computer,` : who} ${o.how}`);
  else if (second) parts.push(`${o.bot ? `${who}, the computer,` : who} won by ${plural(champ.total - second.total, "point")}`);
  else parts.push(`${who} won`);
  const since = second ? ledSince(wg, champ.playerId) : null;
  if (since != null && since === wg.through) parts.push("took 1st in the finale");
  else if (since != null && since > 1) parts.push(`led since ${o.ep(since)}`);
  else if (since === 1) parts.push("led all season");
  const weeks = champ.weeks ?? [];
  const best = weeks.reduce<{ episode: number; total: number } | null>((b, w) => (!b || w.total > b.total ? { episode: w.episode, total: w.total } : b), null);
  if (best && best.total > 0) parts.push(`best night ${best.episode === wg.through && wg.over ? "the finale" : o.ep(best.episode)}, +${num(best.total)}`);
  return parts.join(" · ");
}

/** Where a seat finished, said for the end: "Won by 3 over Fan", "Finished 2nd · 3 behind Drive-by". */
export function finishLine(table: TableRow[], you: TableRow): string {
  const ahead = table.filter((r) => r.total > you.total).sort((a, b) => a.total - b.total)[0] ?? null;
  const behind = table.filter((r) => r.playerId !== you.playerId && r.total <= you.total).sort((a, b) => b.total - a.total)[0] ?? null;
  const first = (r: TableRow) => r.name.split(" ")[0];
  if (!ahead) {
    if (behind && behind.total === you.total) return `Tied for 1st with ${first(behind)}`;
    return behind ? `Won by ${plural(you.total - behind.total, "point")} over ${first(behind)}` : "You won";
  }
  const place = you.rank.startsWith("T") ? `tied ${ordinal(you.place)}` : ordinal(you.place);
  return `Finished ${place} · ${plural(ahead.total - you.total, "point")} behind ${first(ahead)}`;
}

/**
 * The solo yardstick (and the sweat's number anywhere): your best possible lineup each episode is your top `slots` scorers of the
 * team you held that week; how much of it your starters got, over the season. Null before anything has scored.
 */
export function bestLineup(you: TableRow, slots: number): { got: number; best: number; pct: number; weeks: { episode: number; got: number; best: number }[] } | null {
  const weeks = (you.weeks ?? []).map((w) => {
    const all = [...w.started.map((s) => s.points), ...w.bench.map((b) => b.points)].sort((a, b) => b - a);
    const best = all.slice(0, slots).reduce((t, p) => t + Math.max(0, p), 0);
    const got = w.started.reduce((t, s) => t + s.points, 0);
    return { episode: w.episode, got, best: Math.max(best, got) };
  });
  if (!weeks.length) return null;
  const got = weeks.reduce((t, w) => t + w.got, 0);
  const best = weeks.reduce((t, w) => t + w.best, 0);
  return { got, best, pct: best > 0 ? Math.round((Math.max(0, got) / best) * 100) : 100, weeks };
}

/** How many start each episode, as the game has it now or as its weeks did. */
export const slotsOf = (wg: GameView) => wg.lineup?.slots ?? Math.max(1, ...(wg.you?.weeks ?? []).map((w) => w.started.length));

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}
