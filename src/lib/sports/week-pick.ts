// A week's Pick'em (a question about each game of a week), its pure parts (the user, 2026-12-06: one sheet for the week, never a
// call needed on each game; the Who wins form with each game's time and odds "so someone casual can decide they will just go with
// the odds"). The phone's form and cards (src/new/sports/week-picks.ts, src/new/show/answer-controls.tsx) and the server's read of
// your games (src/lib/server/sports/mine.ts) share them. Tests: tests/week-pick.test.js.

/** A side as a listing names it: its id and the names a line can call it by. */
export interface LineSide {
  id: string;
  short?: string | null;
  name?: string | null;
  abbreviation?: string | null;
}

/**
 * A game's favorite from its line in words (week.ts lineWords: "PHI by 2.5", "Even"): the side the odds favor and by how much,
 * "even" for a toss-up, null with no line or one that names neither side.
 */
export function favoriteOf(g: { line?: string | null; sides: LineSide[] } | null | undefined): { side: string; by: string } | "even" | null {
  const line = g?.line?.trim();
  if (!line) return null;
  if (/^even$/i.test(line)) return "even";
  const m = /^(.+?) by (\d+(?:\.\d+)?)$/.exec(line);
  if (!m) return null;
  const who = m[1].toLowerCase();
  const side = g!.sides.find((s) => [s.abbreviation, s.short, s.name].some((n) => n?.toLowerCase() === who));
  return side ? { side: side.id, by: m[2] } : null;
}

/** The line in a fan's words, the favorite by its own name ("Eagles by 2.5", not the book's "PHI by 2.5"); the line as given when it
 *  names neither side. */
export function lineByName(g: { line?: string | null; sides: LineSide[] }): string | null {
  const f = favoriteOf(g);
  if (f === "even") return "Even";
  if (!f) return g.line ?? null;
  const s = g.sides.find((x) => x.id === f.side);
  return `${s?.short ?? s?.name ?? s?.abbreviation ?? "?"} by ${f.by}`;
}

/** One side's pick in an answer: a question about each game's answer is { event: side } (or { event: { answer, confidence } } when
 *  ranked by how sure), so it's this game's; any other answer, the sides it names (a side, or a list). */
export function pickOn(answers: unknown[], event: string, sides: Set<string>): string | null {
  const said = answers.flatMap((a) => {
    if (!a || typeof a !== "object" || Array.isArray(a)) return [a].flat();
    const v = (a as Record<string, unknown>)[event];
    return [v && typeof v === "object" ? (v as { answer?: unknown }).answer : v];
  });
  return said.filter((x) => x != null).map(String).find((x) => sides.has(x)) ?? null;
}

/** Someone's pick on a game, for their nameplate: their account (else their seat), name, and whether it's you. */
export type Picker = { id: string; name: string; you: boolean };

/** Each side's pickers of a game from a question's people (the server cuts each answer to the games that have started: each game's
 *  picks show at its kickoff), in the order given (yours first). */
export function pickersIn(people: { playerId: string; userId: string | null; name: string; you: boolean; answer: unknown }[], event: string): Map<string, Picker[]> {
  const out = new Map<string, Picker[]>();
  for (const p of people) {
    const all = p.answer && typeof p.answer === "object" && !Array.isArray(p.answer) ? (p.answer as Record<string, unknown>) : {};
    const x = all[event];
    const side = x && typeof x === "object" ? ((x as { answer?: unknown }).answer as string | undefined) : (x as string | undefined);
    if (!side) continue;
    out.set(side, [...(out.get(side) ?? []), { id: p.userId ?? p.playerId, name: p.name, you: p.you }]);
  }
  return out;
}

/** Whether a question about each game has a pick: a side, or { answer } when ranked. */
export const picked = (v: unknown): boolean => (v && typeof v === "object" ? (v as { answer?: unknown }).answer != null : v != null && v !== "");

/** A week's picks as they came out (lane 6 part 54: the reveal said a week's picks "Answered", twice over, in a box made for "Yes"):
 *  how many of the games you picked are final with your side ahead (`right`), of how many picked (`of`); a game called off counts
 *  for neither. `picks`: your answer by game id (a side's id, or { answer }), `games`: each game's state and score. */
export function picksRight(picks: unknown, games: Map<string, { status: string; sides: { id: string; score: number }[] }> | null | undefined): { right: number; of: number } {
  const mine = picks && typeof picks === "object" && !Array.isArray(picks) ? (picks as Record<string, unknown>) : {};
  let right = 0;
  let of = 0;
  for (const [id, v] of Object.entries(mine)) {
    const side = v && typeof v === "object" ? (v as { answer?: unknown }).answer : v;
    if (typeof side !== "string") continue;
    const g = games?.get(id);
    if (g?.status === "off") continue;
    of++;
    if (g?.status !== "final") continue;
    const top = Math.max(...g.sides.map((s) => s.score));
    const won = g.sides.filter((s) => s.score === top);
    if (won.length === 1 && won[0].id === side) right++;
  }
  return { right, of };
}
