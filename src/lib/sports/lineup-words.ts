import { surname } from "./matchup-game";
import type { LineupNeed } from "./lineup-due";

// A lineup that needs you, in words (lane 6 part 57): one place for Home's hero, Tonight's strip, the league's rows and the game's page,
// and the reminder's short list (game-push.ts lineupPush), over lineup-due.js's rule. The move first, then why and when it locks:
// "Set your Week 5 lineup" over "2 empty slots · locks Mon 10:45 AM". Nothing here is a result.

/** One problem in a lineup, named: a starter by surname (`name`), a slot by its label. */
export interface LineupProblem {
  kind: LineupNeed["kind"];
  name?: string;
  slot?: string | null;
  code?: string;
}

/** A starter's surname as every sports screen shows it (the roster's last name where the read stamps it). */
export const needName = (n: Pick<LineupNeed, "name" | "last">): string => surname(n.name ?? "A starter", n.last ?? undefined);

export const problemOf = (n: LineupNeed): LineupProblem => ({ kind: n.kind, slot: n.slot, code: n.code, name: n.castawayId ? needName(n) : undefined });

const problemShort = (p: LineupProblem): string =>
  p.kind === "unset"
    ? "nobody in it yet"
    : p.kind === "bye"
      ? `${p.name} on a bye`
      : p.kind === "idle"
        ? `${p.name} no game`
        : `${p.name} ${p.code === "SUSP" ? "suspended" : "out"}`;

/** The problems listed short, starters by name, then the empty slots of one label counted together ("2 empty RB slots", "1 empty slot"). */
export function problemsShort(problems: LineupProblem[]): string[] {
  const empties = new Map<string, number>();
  const out: string[] = [];
  for (const p of problems) {
    if (p.kind !== "empty") out.push(problemShort(p));
    else empties.set(p.slot ?? "", (empties.get(p.slot ?? "") ?? 0) + 1);
  }
  for (const [slot, n] of empties) out.push(`${n} empty ${slot ? `${slot} ` : ""}${n === 1 ? "slot" : "slots"}`);
  return out;
}

/** The move: "Set your Week 5 lineup" with somewhere empty; "Fix ..." when it's full but a starter won't play. */
export const lineupDueTitle = (needs: LineupNeed[], week: string): string =>
  `${needs.some((n) => n.kind === "unset" || n.kind === "empty") ? "Set" : "Fix"} your ${week} lineup`;

/** Why: up to two problems by name; more of them, counted ("4 slots need you"). */
export function lineupDueWhy(needs: LineupNeed[]): string {
  const short = problemsShort(needs.map(problemOf));
  return short.length > 2 ? `${needs.length} slots need you` : short.join(", ");
}

/** When the first of them locks: "locks Mon 10:45 AM", "first locks ..." where they lock at different times; null with no time known. */
export function lineupDueLock(needs: LineupNeed[], when: (ms: number) => string): string | null {
  const at = needs.map((n) => n.lock).filter((t): t is number => t !== null);
  if (!at.length) return null;
  return `${at.some((t) => t !== at[0]) ? "first locks" : "locks"} ${when(Math.min(...at))}`;
}

/** Why and when, on one line: "2 empty slots · locks Mon 10:45 AM". */
export const lineupDueLine = (needs: LineupNeed[], when: (ms: number) => string): string =>
  [lineupDueWhy(needs), lineupDueLock(needs, when)].filter(Boolean).join(" · ");
