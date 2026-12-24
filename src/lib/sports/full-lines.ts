import { sportOf } from "./index";
import { TeamSport, type Stats } from "./sport";

/**
 * Everyone's line at a moment with what's worked out from it too (hockey's points are goals and assists): what a question about a stat
 * reads. The poller's own lines hold only what the box score counts, so "Who has the most points?" read 0 for everyone all night on
 * hockey, on the chips, the faces and the race (the live test of 2026-12-22). Pure: tests/sports-full-lines.test.js.
 */
export function fullLines(league: string, lines: Record<string, Stats>): Record<string, Stats> {
  const sport = sportOf(league);
  return sport instanceof TeamSport ? Object.fromEntries(Object.entries(lines).map(([id, l]) => [id, sport.full(l)])) : lines;
}

/** A line without them: what a player's own line says ("2 A", never "2 A · 2 PTS", nor a rate). Nor what's known only at the final (minutes,
 *  time on ice, a win): they come in all at once and first in the sport's order, so a night of 27 points ended "29 MIN" (2026-12-23). */
export function countedOnly(league: string | null, line: Stats): Stats {
  const worked = new Set((league ? sportOf(league)?.stats : null)?.filter((s) => s.kind !== "count" || s.known === "final").map((s) => s.key) ?? []);
  return Object.fromEntries(Object.entries(line).filter(([k]) => !worked.has(k)));
}
