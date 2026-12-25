// Whether a season is watched at your own pace (docs/PLAN-new-design.md step 14): it has no airtime to be on time for, so it's never "on now" and nobody is
// behind on it. Pure (tests/streaming.test.js): the show's pages, the couch's sheet and the chat all ask.

/** A season that drops every episode at once, or a finished one nobody plays a game on (here, or of yours). */
export function ownPace(s: { release?: "weekly" | "nightly" | "binge"; status: string | null; played: boolean }): boolean {
  return s.release === "binge" || (s.status === "completed" && !s.played);
}
