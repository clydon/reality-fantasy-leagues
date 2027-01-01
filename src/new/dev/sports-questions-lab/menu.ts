// What somebody can ask, sport by sport, as it's said in the Ask menu (where it's about whatever's next, not the break you're in), and the line under it: what's true so far, or how often it happens.
// The times in 100 are counted (sports-questions.js --fit, 2025-26 and 2026).
import { ord } from "@/lib/sports/ask-breaks";
import type { Night, Question, SportId } from "./games";

const called = (g: Night, q: Question, n = 0) => g.people[q.people[n]]?.called ?? "";
const side = (g: Night, q: Question) => g.sides.find((s) => s.id === q.team)?.short ?? "";
const both = (g: Night, upto: number, of: (team: string, i: number) => boolean) => g.sides.map((s) => `${s.short} ${g.plays.slice(0, upto + 1).filter((_, i) => of(s.id, i)).length}`).join(", ");
const kindOf = (g: Night, team: string, i: number, ...kinds: string[]) => g.plays[i].team === team && kinds.includes(g.plays[i].kind);

/** What each has scored since the stop before this one. */
const since = (g: Night, q: Question) => {
  const was = g.sport.stops(g.plays, null).filter((s) => s.i < q.i).at(-1)?.i ?? 0;
  return g.sides.map((s) => `${s.short} ${(g.plays[q.i].score?.[s.id] ?? 0) - (g.plays[was].score?.[s.id] ?? 0)}`).join(", ");
};
/** The card's own line, under a question that's just said the name. */
const his = (g: Night, q: Question) => (q.people.length === 1 ? q.lead.replace(called(g, q), "He") : q.lead);

interface Menu {
  kinds: string[];
  words: (g: Night, q: Question) => string;
  says: (g: Night, q: Question) => string;
}
export const MENU: Record<SportId, Menu> = {
  basketball: {
    kinds: ["man", "three", "trip", "first", "run"],
    words: (g, q) => ({ man: `Does ${called(g, q)} score by the next timeout?`, three: "Who hits the next three?", trip: `Do the ${side(g, q)} score next time down?`, first: "Next shot: a two or a three?", run: "Who scores more by the next timeout?" })[q.kind] ?? q.ask,
    says: (g, q) => ({ three: `So far: ${both(g, q.i, (t, i) => kindOf(g, t, i, "three"))}`, trip: "They do 47 times in 100", first: "It’s a two 60 times in 100", run: `Since the last timeout: ${since(g, q)}` })[q.kind] ?? his(g, q),
  },
  hockey: {
    kinds: ["goal", "race", "shot", "next", "penalty", "draw"],
    words: (g, q) => ({ goal: "Does anybody score in the next 5 minutes?", race: `${called(g, q)} or ${called(g, q, 1)}: who gets a shot on goal first?`, shot: "Who gets the next shot on goal?", next: "Who scores next?", penalty: "A penalty in the next 5 minutes?", draw: "Who wins the next face-off?" })[q.kind] ?? q.ask,
    says: (g, q) => ({ goal: "Somebody does 39 times in 100", penalty: "There’s one 43 times in 100", draw: `So far: ${both(g, q.i, (t, i) => kindOf(g, t, i, "faceoff"))}` })[q.kind] ?? his(g, q),
  },
  baseball: {
    kinds: ["two", "score", "hit", "walk", "up", "homer"],
    words: (g, q) => ({ two: `A hit for ${called(g, q)} or ${called(g, q, 1)} next inning?`, score: `Does anybody score in the ${ord(q.of.period ?? 1)}?`, hit: `Do the ${side(g, q)} get a hit next inning?`, walk: `Does anybody walk in the ${ord(q.of.period ?? 1)}?`, up: `Does ${called(g, q)} bat next inning?`, homer: "Another home run before it’s over?" })[q.kind] ?? q.ask,
    says: (g, q) => ({ two: "One of them does 39 times in 100", score: "Somebody does 46 times in 100", hit: "They do 57 times in 100", walk: "Somebody does 50 times in 100" })[q.kind] ?? his(g, q),
  },
};
