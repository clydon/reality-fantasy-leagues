// What people type (the user, 2026-12-23: "use some more examples ... they just have to be relatable and show off the flexibility"): each on a show people know,
// each bending another part of a game. Most are the user's own requests and the tracker's (docs/ENGINE-CAPABILITIES.md), cut to what a person would type, and
// every one is a game the app makes today: tests/front-ideas.test.js puts each through its validator, so a new one needs a line there too.
// `kind`: what sort of game it is, so two of a sort don't come one after the other. `any`: what else it's true of, for a page that's somebody's own show.
// `side`: whose letters are on a game's card.
export const IDEAS = [
  { show: "bigbrother", kind: "draft", any: "show", words: "Whoever scores most each week picks a twist for the next one", name: "Winner’s twist", how: "Draft five · the week’s best picks a twist" },
  { show: "bigbrother", kind: "draft", any: "all", words: "Lowest score every week is out. Last one standing wins", name: "Guillotine", how: "Draft four · somebody’s out every week" },
  { show: "amazingrace", kind: "guess", words: "Kids against grown-ups. Everybody guesses who wins each leg", name: "Kids v grown-ups", how: "Two teams · a point when you’re right" },
  { show: "challenge", kind: "draft", words: "Blind draft, just for the finale. Whoever has the winner gets 10", name: "Finale night", how: "Draft two · one night only" },
  { show: "dwts", kind: "guess", words: "Guess every couple’s score. Closest gets the point", name: "Fourth judge", how: "Score every couple · closest wins" },
  { show: "dwts", kind: "draft", words: "Two couples each. The judges’ scores are your points, double in the finale", name: "The judges’ points", how: "Draft two · the finale counts double" },
  { show: "survivor", kind: "draft", words: "Draft three. Lose one and take anybody you like, but they only score half", name: "Half-price help", how: "Draft three · replacements score half" },
  { show: "survivor", kind: "draft", words: "Reverse draft. The sooner yours go home, the more you score", name: "Worst team wins", how: "Draft three · first one out pays most" },
  { show: "survivor", kind: "draft", any: "all", words: "No minus points. My mom’s playing", name: "Mom rules", how: "Draft five · nothing costs points" },
  { show: "traitors", kind: "secret", words: "Two of us are secretly traitors, and want everybody else’s people gone", name: "Secret traitors", how: "Draft three · two of you are lying" },
  { show: "traitors", kind: "together", words: "We’ve got five lives between us. Every banishing nobody saw coming costs one", name: "Five lives", how: "All of you together · keep one to win" },
  { show: "traitors", kind: "together", words: "One league across Survivor and The Traitors", name: "Both shows", how: "Two shows · the points add up" },
  { show: "belowdeck", kind: "guess", words: "Every week, does somebody cry?", name: "Tears", how: "Yes or no · a point when you’re right" },
  { show: "nfl", kind: "pool", words: "25 of us at the office. Pick one team a week. Lose and you’re out", name: "Office pool", how: "One team a week · last one left wins" },
  { show: "mlb", kind: "draft", side: "BOS", words: "Three hitters each for the Red Sox and Yankees. Only home runs count", name: "Homer draft", how: "Draft three · a point a homer" },
  { show: "hellskitchen", kind: "pool", words: "Pick who’s safe every week, and never the same chef twice", name: "No repeats", how: "One pick a week · get it wrong and you’re out" },
  { show: "bakeoff", kind: "host", any: "show", words: "A different one of us writes the questions every week", name: "Your turn to host", how: "Three questions a week · take turns" },
  { show: "loveisland", kind: "together", any: "all", words: "My partner and I share a team", name: "Better together", how: "Two of you, one team · everybody else beware" },
];

/** All of them once, shuffled, one of Big Brother's first the first time; never two of a sort in a row, nor the one they've just had (`last`). */
export function dealt(list, last) {
  // (A handful, for a page that's somebody's own, only has to be shuffled.)
  const tries = list.length < 9 ? 1 : 60;
  let out = [];
  for (let n = 0; n < tries; n++) {
    const left = [...list].sort(() => Math.random() - 0.5);
    out = [];
    while (left.length) {
      const before = out.at(-1) ?? last;
      const first = !out.length;
      // (Half of them are drafts: once they're more than half of what's left, the next is one.)
      const most = left.find((x) => left.filter((y) => y.kind === x.kind).length * 2 > left.length)?.kind;
      const can = (x) => x.kind !== before?.kind && (!most || most === before?.kind || x.kind === most);
      const next = left.find((x) => can(x) && !(first && (last ? x === last : x.show !== "bigbrother")));
      if (!next) break;
      out.push(...left.splice(left.indexOf(next), 1));
    }
    if (!left.length) return out;
    out.push(...left);
  }
  return out;
}
