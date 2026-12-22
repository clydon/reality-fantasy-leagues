import type { GameView, TableRow } from "./game-view";
import { nextUp } from "./next-up";
import { someNamed } from "./people-named";

// A survival pool in its own terms (round e3p, docs/design-round/e3p-spec.md): who lasts, not points. One source for every surface
// (the header, standings, Final, Tonight's finished card, the reveal), so the place rule and the champion rule can't disagree
// (e3p-first-view.md R5). A pool's table row carries the best streak as `total` (what it used to show as "pts"), the streak now as
// `week`, lives and the episode a seat went out in (`lives`, `outAt`), and each night's pick with a buyback on it. Pure, for the tests.

export interface PoolSeat {
  playerId: string;
  name: string;
  you: boolean;
  bot: boolean;
  /** Lives left (null: a pool without lives). */
  lives: number | null;
  /** The episode they went out in for good, or null while still in. */
  out: number | null;
  /** Episodes survived: before going out, or through the latest scored episode. */
  lasted: number;
  /** Picks right, of picks decided. */
  right: number;
  made: number;
  /** Best streak, and the streak now. */
  best: number;
  streak: number;
  /** The episode they bought back in, or null. */
  boughtBack: number | null;
  /** Their place, as the table ranks them (lives, then points). */
  place?: number;
  /** Points: what right picks earned, less what a buyback took (the tie-break; the user, 2026-12-10: the balance was never shown). */
  points: number;
}

/** A pool's seat from its table row: `from` the game's first episode, `through` the latest scored episode as the viewer has it. */
export function poolSeat(row: TableRow, from: number, through: number): PoolSeat {
  const decided = row.picks.filter((p) => p.correct !== null && !p.skipped);
  const out = row.outAt ?? null;
  const bought = row.picks.find((p) => typeof p.boughtBack === "number");
  return {
    playerId: row.playerId,
    name: row.name,
    you: row.you,
    bot: row.bot,
    lives: row.lives ?? null,
    out,
    lasted: Math.max(0, (out ?? through + 1) - from),
    right: decided.filter((p) => p.correct === true && !!p.castawayId).length,
    made: decided.filter((p) => !!p.castawayId).length,
    best: row.total,
    streak: row.week ?? 0,
    boughtBack: bought ? bought.episode : null,
    place: row.place,
    points: row.points,
  };
}

/** A pool with lives: its seats in last-one-standing order; null for any other game (the own-pace reveal's end and the reveal's
 *  table beat read the pool's words from these). */
export function poolSeatsOf(g: GameView): PoolSeat[] | null {
  if (!g.table.some((r) => r.lives !== undefined)) return null;
  return [...g.table].sort((a, b) => a.place - b.place).map((r) => poolSeat(r, Math.max(1, g.from ?? 1), g.through));
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "1st", "Tied 2nd": a place as a fan says it ("T1" read as a name: E3's review). */
export function placeWords(rank: string): string {
  const tied = rank.startsWith("T");
  const n = Number(rank.replace(/^T/, ""));
  if (!Number.isFinite(n) || n <= 0) return "";
  const ord = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${tied ? "Tied " : ""}${n}${ord}`;
}
/** "Ada, the computer player": who they are, named whole where they win, lead or finish (e3r §8). */
export function whoWords(s: { name: string; you: boolean; bot: boolean }): string {
  return s.you ? "You" : s.bot ? `${s.name}, the computer player` : s.name;
}
const lifeWords = (n: number | null) => (n == null ? "" : plural(n, "life", "lives"));

/** "Still in" or "Out Ep 6". */
export function standingWords(s: PoolSeat): string {
  return s.out != null ? `Out Ep ${s.out}` : "Still in";
}
/** "lasted 5 of 13 · right on 3 of 6 picks": the pool's own yardstick (solo's whole header; BACKLOG 451). */
export function lastedWords(s: PoolSeat, of: number): string {
  return [`lasted ${s.lasted} of ${of}`, s.made ? `right on ${s.right} of ${plural(s.made, "pick")}` : null].filter(Boolean).join(" · ");
}
/** The header for a seat: "Still in · Tied 1st · best streak 4" / "Out Ep 6 · best streak 3"; solo "Lasted 7 of 13 · right on 6 of 7
 *  picks". `place` only where the order is real (someone out below you, or the end). */
export function headerWords(s: PoolSeat, of: number, place: string | null, alone: boolean): string {
  if (alone) return lastedWords(s, of).replace(/^./, (c) => c.toUpperCase());
  return [standingWords(s), place, s.best ? `best streak ${s.best}` : null].filter(Boolean).join(" · ");
}

/** A pool with lives, where you stand by lives (lane 4, l4-shape.md A8): "Tied 1st with Sam" and the gap to the nearest seat by lives,
 *  "1 life ahead of Riley" (or "1 life behind Sam"); out, "Out in Ep 8" and your place, as a head to head's plate says it (lane 7 part
 *  12). `seats` in last-one-standing order, `rank` yours ("T1"). */
export function livesWords(me: PoolSeat, seats: PoolSeat[], rank: string, rankOf?: (playerId: string) => string | undefined): { bold: string; rest: string } {
  if (me.out != null) return { bold: `Out in Ep ${me.out}`, rest: placeWords(rank).toLowerCase() };
  // Tied with whoever shares your place (lane 4, part 3: sam's plate named Alex, whom points put 1st), else your lives.
  const tied = seats.filter((x) => x.playerId !== me.playerId && x.out == null && x.lives === me.lives && (!rankOf || rankOf(x.playerId) === rank));
  const place = placeWords(rank);
  const bold = tied.length && rank.startsWith("T") ? `${place.replace(/^Tied /, "Tied ")} with ${someNamed(tied.map(whoWords))}` : place;
  // Whoever's just above on lives (next-up.ts), by the place their row says.
  const lv = (x: { lives: number | null }) => x.lives ?? 0;
  const placed = seats.map((x, i) => ({ ...x, place: Number((rankOf?.(x.playerId) ?? String(i + 1)).replace(/^T/, "")) || i + 1 }));
  const above = nextUp(placed.filter((x) => x.out == null), lv(me), lv, whoWords);
  const below = seats.find((x) => x.playerId !== me.playerId && x.out == null && (x.lives ?? 0) < (me.lives ?? 0));
  const rest = above ? `${plural(above.by, "life", "lives")} behind ${above.who}` : below ? `${plural(lv(me) - lv(below), "life", "lives")} ahead of ${whoWords(below)}` : "";
  return { bold, rest };
}

/** How the pool was won (Final, the finished card, the reveal's end), from the seats in last-one-standing order: one still standing,
 *  several who lasted the season, or everyone out (the last to go). Null before it's decided. */
export function howWonWords(seats: PoolSeat[], over: boolean): { winners: PoolSeat[]; line: string } | null {
  if (!seats.length) return null;
  const standing = seats.filter((s) => s.out == null);
  if (standing.length === 1 && (over || seats.length > 1)) {
    const w = standing[0];
    return { winners: [w], line: `Last one standing: ${whoWords(w)}${w.lives != null ? ` · ${lifeWords(w.lives)} left` : ""}` };
  }
  if (!over) return null;
  if (standing.length > 1) {
    // Of several who lasted, whoever has the most lives, then points, won it (the places the table gives; lane 7 part 18: four "won" on the
    // Games tab's card where the page said two tied and two were 3rd).
    const least = Math.min(...standing.map((s) => s.place ?? 1));
    const winners = standing.filter((s) => (s.place ?? 1) === least);
    if (winners.length === standing.length) return { winners, line: `${someNamed(winners.map(whoWords))} lasted the season` };
    const level = standing.some((s) => !winners.includes(s) && s.lives === winners[0].lives);
    return { winners, line: `${someNamed(winners.map(whoWords))} lasted the season with the most ${level ? "points" : "lives"}` };
  }
  const last = Math.max(...seats.map((s) => s.out ?? 0));
  const winners = seats.filter((s) => s.out === last);
  return { winners, line: `${someNamed(winners.map(whoWords))} went out last, in Ep ${last}${winners.length > 1 ? " · tied" : ""}` };
}

/** A seat's own end line: "You won · last one standing" / "You went out in Ep 6 · Fan lasted to Ep 7" / "… · Fan still in" (whose exit it is, said:
 *  a bare "Out Ep 6" beside the winners' names read as theirs). */
export function finishWords(me: PoolSeat, seats: PoolSeat[], winners: PoolSeat[]): string {
  if (winners.some((w) => w.playerId === me.playerId)) return winners.length > 1 ? "You won · a tie" : "You won · last one standing";
  const i = seats.findIndex((s) => s.playerId === me.playerId);
  const above = i > 0 ? seats[i - 1] : null;
  const mine = me.out != null ? `You went out in Ep ${me.out}` : standingWords(me);
  if (!above) return mine;
  return `${mine} · ${above.you ? "you" : above.name} ${above.out == null ? "still in" : `lasted to Ep ${above.out}`}`;
}
