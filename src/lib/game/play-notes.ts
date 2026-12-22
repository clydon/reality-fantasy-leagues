// What a replay of each kind of game can't show yet, in plain words, by the gallery's ids (docs/PLAN-play.md, "What can't be played back
// yet"): the wall says it where the card would be, and the release check (scripts/dev-test/check-wall.js) takes any kind that's in
// neither list as one that plays with a picture of its own. A kind that starts to play comes off here.

const NOT_BUILT = "Playing it back isn't built yet. The game itself works.";
/** Kinds a replay can't play at all. */
export const NOT_YET: Record<string, string> = {
  livecalls: "Not built yet.",
  twovone: "Not built yet.",
  vsbot: "Not built yet. Any other game can have computer players in it.",
  callearly: NOT_BUILT,
  quote: "Nobody has looked up who says each title on this show.",
  keeper: "It needs a game your couch played last season.",
  minis: "You choose its games yourself, so there's no one way to play it.",
  twoshows: "It needs two shows at once, and this plays one.",
};

/** Kinds that play with no picture of their own: there's nothing true to draw until later. */
export const NO_PICTURE: Record<string, string> = {
  bootorder: "No picture: it's settled at the finale.",
  overunder: "No picture: it's settled at the finale.",
  split: "No picture: it's settled at the finale.",
  pairs: "No picture: a pair is settled whenever one of them goes home, not week by week.",
  seal: "No picture: a pick can change until the finale, so nobody sees anyone else's.",
  calls: "No picture: your couch says who was right, and a replay has no one to ask.",
};
/** Why a kind can't play on this season, in plain words: the list's, unless this show's own results are what stops it. */
export function whyNot(id: string, why: string | null): string {
  if (/adapter|format timeline/i.test(why ?? "")) return NOT_BUILT;
  if (NOT_YET[id] && !/results don't say/.test(why ?? "")) return NOT_YET[id];
  return why ? why.replace(/\.?$/, ".") : NOT_BUILT;
}
