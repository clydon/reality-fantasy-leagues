// A game's line read as plain numbers (BACKLOG 551; the user, 2026-12-19: "Don't forget game projections and current game stats"):
// each team's chance to win, its projected score and the projected total, all from the one line the book sets (its favourite, by how
// much, and its total), so the slate and the matchup screen can never disagree (they said 59% and 60% from two sources: the line and
// ESPN's predictor). The line, not the players' projections summed: every game the slate lists has one, a team's points aren't all a
// projected player's (a safety, a return, a two-point try), and a score and a chance from one line can't point opposite ways. Players'
// projections stay a player's (lib/sports/projections.ts: the leaders' projected yards). While a game is on, "on pace for" is what's
// scored so far plus the projection for the time left. Never betting words: a chance, a score, a total. Pure: the slate, the matchup
// screen and tests/game-line.test.js share it.

/** A game's line: who's favoured (away, home, even, or nobody known) and by how many, and its total. */
export interface LineIn {
  favorite: "away" | "home" | "even" | null;
  by: number | null;
  total: number | null;
}

export interface GameProjection {
  /** Each team's chance to win, whole percent adding to 100, away's then home's; null for a sport the line can't say it for. */
  chance: [number, number] | null;
  /** Each team's projected points, whole, away's then home's; null without a total, or for a sport scored too low to split one. */
  score: [number, number] | null;
  /** The projected total as the book has it (44.5), or null. */
  total: number | null;
}

/** How far a game's final margin usually lands from its line, by sport: a favourite by `by` wins about Φ(by / σ) of the time. The
 *  sports whose line is a points spread, and whose total splits into a score worth saying. */
const MARGIN_SD: Record<string, number> = { football: 13.5, basketball: 12 };

/** Each team's chance to win from the line (away's, home's, whole percent, adding to 100), for a sport the line can say it for
 *  (football, basketball); null for any other, or no line. */
export function chanceFromLine(league: string, favourite: "away" | "home" | "even", by: number): [number, number] | null {
  const sd = MARGIN_SD[league.split("/")[0]];
  if (!sd) return null;
  if (favourite === "even" || !(by > 0)) return [50, 50];
  const z = by / sd / Math.SQRT2;
  // erf, Abramowitz and Stegun 7.1.26 (to 1.5e-7).
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  const fav = Math.min(99, Math.round(50 * (1 + erf)));
  return favourite === "away" ? [fav, 100 - fav] : [100 - fav, fav];
}

/** A game's projection from its line: each team's chance, its projected points (the total split by the spread: the favourite half the
 *  total plus half the spread), the total. Null when the line says nothing. */
export function projectionOf(league: string, line: LineIn | null | undefined): GameProjection | null {
  if (!line) return null;
  const fav = line.favorite;
  const by = typeof line.by === "number" && Number.isFinite(line.by) && line.by > 0 ? line.by : 0;
  const total = typeof line.total === "number" && Number.isFinite(line.total) && line.total > 0 ? line.total : null;
  const chance = fav === "even" || (fav && by) ? chanceFromLine(league, fav === "even" ? "even" : fav, by) : null;
  let score: [number, number] | null = null;
  if (total !== null && MARGIN_SD[league.split("/")[0]] && (fav === "even" || (fav && by))) {
    const hi = Math.round((total + by) / 2);
    const lo = Math.round((total - by) / 2);
    score = fav === "away" ? [hi, lo] : fav === "home" ? [lo, hi] : [Math.round(total / 2), Math.round(total / 2)];
  }
  if (!chance && !score && total === null) return null;
  return { chance, score, total };
}

/** The line as the matchup read has it ({ favorite: a side's id, by, even, total }) for `projectionOf`, away and home by id. */
export function lineFromMatchup(line: { favorite: string | null; by: number | null; even: boolean; total: number | null } | null | undefined, away: string, home: string): LineIn | null {
  if (!line) return null;
  const favorite = line.even ? "even" : line.favorite === away ? "away" : line.favorite === home ? "home" : null;
  return { favorite, by: line.by, total: line.total };
}

/** A projected total said plainly, in whole points (the cold read: "42.5" read as a betting line): rounded, or, when it sits on the
 *  question's own line (44.5 beside "More than 44"), both whole numbers it falls between ("44 or 45"), so it never leans a toss-up. */
export function totalWords(n: number, line?: number | null): string {
  if (typeof line === "number" && Number.isFinite(line) && !Number.isInteger(n) && Math.floor(n) === Math.floor(line)) return `${Math.floor(n)} or ${Math.floor(n) + 1}`;
  return String(Math.round(n));
}

/** A sport's regulation: its periods and each one's minutes (football's four quarters of 15; the NBA's four of 12; college basketball's
 *  two halves of 20; hockey's three of 20). Null for a sport with no game clock to project by (baseball's innings, soccer's added time). */
export function regulationOf(league: string): { periods: number; minutes: number } | null {
  const [sport, lg = ""] = league.split("/");
  if (sport === "football") return { periods: 4, minutes: 15 };
  if (sport === "basketball") return /college/.test(lg) ? (/womens/.test(lg) ? { periods: 4, minutes: 10 } : { periods: 2, minutes: 20 }) : /wnba/.test(lg) ? { periods: 4, minutes: 10 } : { periods: 4, minutes: 12 };
  if (sport === "hockey") return { periods: 3, minutes: 20 };
  return null;
}

/** How much of a game is played, 0 to 1, from its period and the clock left in it ("4:12"); overtime counts as all of it. Null when the
 *  sport has no clock to say it by, or nothing's known. */
export function playedAt(league: string, period: number | null | undefined, clock: string | null | undefined): number | null {
  const reg = regulationOf(league);
  if (!reg || !period || period < 1) return null;
  if (period > reg.periods) return 1;
  const m = /^(\d{1,2}):(\d{2})/.exec((clock ?? "").trim());
  const left = m ? Number(m[1]) + Number(m[2]) / 60 : reg.minutes;
  return Math.min(1, Math.max(0, (period - 1 + (reg.minutes - Math.min(reg.minutes, left)) / reg.minutes) / reg.periods));
}

/** How much is played from the feed's short words for where it is ("4:12 - 3rd", "Halftime", "End of 1st", "4:12 - OT"). */
export function playedFromDetail(league: string, detail: string | null | undefined): number | null {
  const reg = regulationOf(league);
  const d = (detail ?? "").trim();
  if (!reg || !d) return null;
  if (/half/i.test(d) && !/\d:\d{2}/.test(d)) return 0.5;
  if (/\bOT\b|overtime/i.test(d)) return 1;
  const end = /^end of (?:the )?(\d)/i.exec(d);
  if (end) return Math.min(1, Number(end[1]) / reg.periods);
  const m = /^(\d{1,2}:\d{2})\s*-\s*(\d)(?:st|nd|rd|th)/.exec(d);
  return m ? playedAt(league, Number(m[2]), m[1]) : null;
}

/** "On pace for": what's scored so far plus the projection for the time left (a projection's share of the game still to play). */
export const onPace = (projected: number, sofar: number, played: number) => Math.round(sofar + projected * (1 - Math.min(1, Math.max(0, played))));

/** A part of the game (periods `from` to `to` of the regulation's; `toEnd`, overtime in it too) as a share of the game, and how much of
 *  the part is played, 0 to 1, when the game's played share is `played`. */
export function partShare(league: string, periods: [number, number], toEnd: boolean, played: number | null): { share: number; played: number | null } | null {
  const reg = regulationOf(league);
  if (!reg) return null;
  const start = (periods[0] - 1) / reg.periods;
  const end = toEnd ? 1 : Math.min(1, periods[1] / reg.periods);
  if (!(end > start)) return null;
  return { share: end - start, played: played === null ? null : Math.min(1, Math.max(0, (played - start) / (end - start))) };
}
