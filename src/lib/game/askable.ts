// Whether a question may be asked, and what it is (docs/PLAN-show-nights.md, "The rule"; the user, 2026-12-27: "We can't rely as heavily on number driven predictions live. So make sure that
// split is well defined"). If the app can't know the answer by itself, it doesn't ask for a scored prediction. It's asked of each question, not of the night, and everything that offers one
// reads it here: what a show's Make a game offers (server/show-calls.ts) and the polls a night brings (server/night-polls.ts). Pure; tests/night-polls.test.js.

/** scored: somebody's right, and it'll be known who. poll: an opinion, or a feeling: no points, nobody wrong. none: not asked. */
export type Ask = "scored" | "poll" | "none";

export interface Question {
  /** Who's asking: the app, or a friend in their own words. */
  by: "app" | "friend";
  /** It has no right answer ("Who should go home?"). */
  opinion?: boolean;
  /** Its answer is a count, which goes on moving till the results are final. */
  counts?: boolean;
}
/** Whoever would be asked, on this episode or game. `results`: this episode's, on a show; early ones can still move until noon the day after. */
export interface Viewer {
  sport: boolean;
  results: "none" | "early" | "in";
}

export function askable(q: Question, v: Viewer): Ask {
  // What a friend types is between friends: they know what happened, and they say so.
  if (q.by === "friend") return "scored";
  // (A game's score is what everybody's watching: nobody's polled over the top of it.)
  if (q.opinion) return v.sport ? "none" : "poll";
  // The plays score it.
  if (v.sport) return "scored";
  if (v.results === "in") return "scored";
  return v.results === "early" && !q.counts ? "scored" : "none";
}
