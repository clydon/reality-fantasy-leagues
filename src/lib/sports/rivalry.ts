// A rivalry's game: when two couch members' teams met, the couch played one game on that meeting, Winner and margin with its winner shown
// as it's picked (the public sides) and its margin hidden until kickoff. Its card (docs/PLAN-sports-couch.md C1) went on 2026-12-23,
// unseen since the league page's redesign of 2026-11-29; the games made by it still play and read as any game of picks does
// (fan-call.ts pickedKindOf tells one from a call), and this is their spec. tests/sports-rivalry.test.js.

/** The rivalry game's spec, on one game (the span is set where it starts, as the rail's games are). */
export const RIVALRY_SPEC: Record<string, unknown> = {
  spec: 1,
  pool: { of: "cast", where: null },
  get: { by: "none" },
  count: null,
  score: { by: "answers" },
  rank: { by: "total" },
  closes: "start",
  ask: [
    { id: "winner", ask: "Who wins?", answer: "side", shown: "picked", points: 1, settle: { by: "final", take: "winner" }, asked: "each", closes: "start" },
    { id: "margin", ask: "By how many?", answer: "number", points: 1, settle: { by: "final", take: "margin" }, asked: "each", closes: "start" },
  ],
};
