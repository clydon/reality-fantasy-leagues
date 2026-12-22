// What a replay of each kind of game can't show yet, in plain words, by the gallery's ids (docs/PLAN-play.md, "What can't be played back
// yet"): the wall says it where the card would be, and the release check (scripts/dev-test/check-wall.js) takes any kind that's in
// neither list as one that plays with a picture of its own. A kind that starts to play comes off here.

/** Kinds a replay can't play at all. */
export const NOT_YET: Record<string, string> = {
  livecalls: "Not built yet.",
  twovone: "Not built yet.",
  vsbot: "Not built yet. Any game can have computer players in it.",
  callearly: "A replay can't ask its question yet.",
  quote: "Nobody has looked up who says each title on this show.",
  keeper: "It carries on from a game this couch played last season.",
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
