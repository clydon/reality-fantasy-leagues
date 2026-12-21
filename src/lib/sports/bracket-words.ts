import type { BracketStanding } from "@/lib/game/sequence/bracket";
import { surname } from "./matchup-game";

// Lane 6 part 24 (S8, the catalog's `bracket`): a bracket's words, one set for the page's plate, its card, Home's Games row and the
// bell (the glance: "Zverev alive · 41 of 56 right"; grandma's question first, is your winner still in, then how you've done).
// Players by surname, as every sports screen names them (tennis has no numbers). Pure: tests/sports-bracket-standing.test.js.

/** A round by its distance from the final: "Final", "Semifinals", "Quarterfinals", "Round of 16". */
export function roundName(k: number): string {
  return k === 1 ? "Final" : k === 2 ? "Semifinals" : k === 3 ? "Quarterfinals" : `Round of ${2 ** k}`;
}

/** A round in a few letters, for the round switcher and the champion's path: "R128", "R16", "QF", "SF", "F". */
export function roundShort(k: number): string {
  return k === 1 ? "F" : k === 2 ? "SF" : k === 3 ? "QF" : `R${2 ** k}`;
}

/** Where a round sits in a sentence: "in the final", "in the semifinals", "in the round of 16". */
export function inRound(k: number): string {
  return k === 1 ? "in the final" : k === 2 ? "in the semifinals" : k === 3 ? "in the quarterfinals" : `in the round of ${2 ** k}`;
}

export interface BracketWordsIn {
  /** Your champion's name, as the season has them. */
  champion: string | null;
  held: boolean;
  /** How your picks stand: right of decided, your champion out, the draw over (null: nothing read yet). */
  tally: { right: number; decided: number; out: boolean; over: boolean } | null;
}

/** A standing's tally for the glance. */
export function tallyOf(s: BracketStanding | null): BracketWordsIn["tally"] {
  return s ? { right: s.right, decided: s.decided, out: !!s.championOut, over: s.over } : null;
}

/** The glance: your champion and how many you have right, or that it's hidden. */
export function bracketGlance(b: BracketWordsIn): string {
  const who = b.champion ? surname(b.champion) : null;
  if (b.held) return who ? `Your champion: ${who} · results hidden` : "Results hidden";
  const s = b.tally;
  if (!s || (!s.decided && !s.out && !s.over)) return who ? `Your champion: ${who}` : "Your bracket is in";
  const tally = `${s.right} of ${s.decided} right`;
  if (!who) return tally;
  if (s.out) return `${who} out · ${tally}`;
  if (s.over) return `${who} won it · ${tally}`;
  return `${who} alive · ${tally}`;
}

/** The champion's line on the card: "Still in · into the quarterfinals", "Out in the round of 32", "Won it". */
export function championLine(s: BracketStanding, champion: string, nameOf: (id: string) => string): string {
  if (s.championOut) return `Out ${inRound(s.championOut.k)} to ${surname(nameOf(s.championOut.by))}`;
  if (s.over) return "Won it";
  // The furthest round they've won: into the next.
  for (let k = 1; k <= s.first; k++) if (s.rounds.find((r) => r.k === k)?.picks.some((p) => p.id === champion && p.state === "right")) return k === 1 ? "Won it" : `Still in · into the ${roundName(k - 1).toLowerCase()}`;
  return "Still in";
}

/** Points so far and the most still possible: "87 points so far · 103 possible" (the standings count a bracket at its final). */
export function pointsLine(s: BracketStanding): string {
  const pts = `${s.points} ${s.points === 1 ? "point" : "points"}`;
  return s.over ? pts : `${pts} so far · ${s.possible} possible`;
}

/** The page's plate under You, the card beside it naming your champion: how your picks stand, or how many play while it's hidden. */
export function bracketPlate(b: BracketWordsIn, players: number): string {
  if (b.held) return `${players} playing · results hidden`;
  const s = b.tally;
  return s && s.decided ? `${s.right} of ${s.decided} right` : bracketGlance(b);
}
