// The computer players someone alone plays with (docs/PLAN-guests.md, slice 1). Each answers from the odds as they stood when the question was
// asked and its own temper, and is handed nothing else: not a play, not how it came out. The same question in the same game gets the same
// answer from each of them, every time it's worked out, so nothing about them is kept. Every bet pays by the odds (call-points.ts), so none
// of them makes points by itself; what a temper changes is how its nights end. Pure.
import { fits, SIZES } from "../lib/sports/call-points";

export interface Computer {
  id: string;
  name: string;
  /** A robot (src/lib/faces.ts BOT_FACE), told from the others by what it has on, its eyes and its color. */
  face: string;
  colour: string;
  /** What it says and what it puts on it, or null to let this one go by. `odds`: the two answers, whole percent. `bank`: its points. `chips`: the three there are for it, smallest first: a
   *  computer never stacks them. */
  play: (o: { odds: [string, number][]; bank: number; dice: () => number; chips: readonly number[] }) => { answer: string; bet: number } | null;
}

const likelier = (odds: [string, number][]) => [...odds].sort((a, b) => b[1] - a[1])[0][0];
const longer = (odds: [string, number][]) => [...odds].sort((a, b) => a[1] - b[1])[0][0];

/** Four of them (six, till the user made it five at a table, 2026-12-25). Robots all, which no person can be. */
export const COMPUTERS: Computer[] = [
  // The one to beat: big till well ahead, then sits on it. The bets are fair, so nobody can be far better than anybody: it ends in front of
  // someone who taps once on every question on 55 nights in 100, and Joy, below, on 42 (scripts/dev-test/check-play-alone.js deals them).
  { id: "bot:rex", name: "Rex", face: "bot.viking.sharp.teeth", colour: "#5089c9", play: ({ odds, bank, chips }) => ({ answer: likelier(odds), bet: bank >= 235 ? chips[0] : chips[2] }) },
  { id: "bot:gus", name: "Gus", face: "bot.cowboy.wink.smirk", colour: "#f2804b", play: ({ odds, dice, chips }) => ({ answer: longer(odds), bet: dice() < 0.5 ? chips[0] : chips[1] }) },
  { id: "bot:ivy", name: "Ivy", face: "bot.sprout.calm.flat", colour: "#8db85e", play: ({ odds, dice, chips }) => ({ answer: dice() < 0.7 ? likelier(odds) : longer(odds), bet: chips[0] }) },
  // The easy one: always says yes, big till it goes wrong, then loses heart and never gets it back.
  { id: "bot:joy", name: "Joy", face: "bot.party.hearts.grin", colour: "#e86f9a", play: ({ odds, bank, chips }) => ({ answer: odds[0][0], bet: bank < 200 ? chips[0] : chips[2] }) },
];

/** A game's never fewer than this many of you, alone or in a public lobby: a computer in each place nobody's come to (the user, 2026-12-25). */
export const TABLE = 1 + COMPUTERS.length;
export const isBot = (id: string) => id.startsWith("bot:");

/** Dice of its own for one computer on one question: the same numbers every time. */
function diceFor(key: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One computer's answer to one question, with what it has left. `chips`: what there is to put on it (call-points.ts chipsOf). */
export function answerOf(c: Computer, question: string, odds: Record<string, number>, bank: number, left: number, chips: readonly number[] = SIZES): { answer: string; bet: number } | null {
  const said = c.play({ odds: Object.entries(odds), bank, dice: diceFor(`${question}:${c.id}`), chips });
  return said && { answer: said.answer, bet: fits(said.bet, left, chips) };
}
