// A player's scoring, split by its sign in this game (lane 2, docs/design-round/l2-shape.md §C; the catalog's `player-scoring`; the
// user, 2026-12-19: "while I was setting a lineup, it would be nice to see what individual players scored and separate there positive
// moments, neutrals, and negative as that will inform me on good game choices"). The sign is the moment's points at this game's own
// scoring (week-view.ts castWeeks: a maker's changed points included), never the moment's name. Pure: the lineup row, its chart and
// the person's sheet read it; tests/player-scoring.test.js.
import type { CastWeeks } from "./week-view";

export interface MomentPts {
  label: string;
  points: number;
  n: number;
}

export interface ScoringWeek {
  episode: number;
  /** The episode's points for this player in this game. */
  total: number;
  /** What the moments scored for (> 0) and against (< 0), each a sum. */
  plus: number;
  minus: number;
  for: MomentPts[];
  none: MomentPts[];
  against: MomentPts[];
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Each episode this copy has, oldest first, for one player; null before any. A sport (no moments) splits its stat line's total only. */
export function scoringWeeks(cw: CastWeeks | null | undefined, id: string): ScoringWeek[] | null {
  if (!cw) return null;
  return cw.episodes.map((episode, i) => {
    const total = cw.points[id]?.[i] ?? 0;
    const ms = (cw.moments?.of[id]?.[i] ?? []).map(([at, points, n]) => ({ label: cw.moments!.labels[at] ?? "", points, n }));
    const pos = ms.filter((m) => m.points > 0).sort((a, b) => b.points - a.points);
    const neg = ms.filter((m) => m.points < 0).sort((a, b) => a.points - b.points);
    const none = ms.filter((m) => m.points === 0);
    // A sport's line, or a show's points the moments don't account for: the total's own sign.
    const plus = cw.moments ? round(pos.reduce((t, m) => t + m.points, 0)) : Math.max(0, total);
    const minus = cw.moments ? round(neg.reduce((t, m) => t + m.points, 0)) : Math.min(0, total);
    return { episode, total, plus, minus, for: pos, none, against: neg };
  });
}

/** The season's for and against, and the net. */
export function scoringSeason(weeks: ScoringWeek[]): { plus: number; minus: number; total: number } {
  return {
    plus: round(weeks.reduce((t, w) => t + w.plus, 0)),
    minus: round(weeks.reduce((t, w) => t + w.minus, 0)),
    total: round(weeks.reduce((t, w) => t + w.total, 0)),
  };
}

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

/** An episode's split in the glance's few characters: "+4 −1", "+4", "−1", or "0" (a true minus sign, never a hyphen). */
export function splitWords(w: Pick<ScoringWeek, "plus" | "minus">): string {
  const parts = [w.plus > 0 ? `+${num(w.plus)}` : null, w.minus < 0 ? `−${num(-w.minus)}` : null].filter(Boolean);
  return parts.length ? parts.join(" ") : "0";
}
