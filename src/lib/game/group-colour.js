// A group's colour from its name: "Blue Team" is blue, "Team Orange" orange, "Gray" gray (the user, 2026-12-03: "the colors
// should automatically be set if the team name has a color within its name"). A whole word only ("Shred" isn't red), a plural too
// ("Reds"), the first colour word when there are two. Null when the name says no colour: the caller picks one (state-logic.js's
// palette). Read where a group is made (state-logic.js), where its colour is read with none stored (score-it.ts), and when someone
// names one in a game's settings (tribes-section.tsx). Migration 0469 holds a copy of this table for the groups made before.
// CommonJS, as fnv.js: state-logic.js requires it.

/** Each colour word and the colour it draws: the named colour, toned to sit with the app's palette on the dark and light themes. */
const COLOUR_WORDS = [
  ["red", "#d4483f"], ["crimson", "#c23a48"], ["scarlet", "#d4403a"], ["maroon", "#8a3040"],
  ["orange", "#e0803a"], ["yellow", "#e3c13b"], ["gold", "#d1a33a"], ["golden", "#d1a33a"], ["brown", "#8f6040"],
  ["green", "#4fa35a"], ["emerald", "#3a9e6e"], ["lime", "#9cc23f"],
  ["teal", "#3fa89c"], ["turquoise", "#3fc1c0"], ["aqua", "#3fc1c0"], ["cyan", "#3fc1d0"],
  ["blue", "#4a86d8"], ["navy", "#34508f"], ["indigo", "#5a5fc0"],
  ["purple", "#9064c4"], ["violet", "#9a6ad0"], ["magenta", "#c8509e"], ["pink", "#e070a8"],
  ["black", "#3a3a42"], ["white", "#ececf0"], ["gray", "#8b9099"], ["grey", "#8b9099"], ["silver", "#b9bec7"],
];

const WORDS = new RegExp(`\\b(${COLOUR_WORDS.map(([w]) => w).join("|")})s?\\b`, "i");
const HEX = new Map(COLOUR_WORDS);

/** The colour a group's name says, or null. */
function colourInName(name) {
  const m = WORDS.exec(String(name == null ? "" : name));
  return m ? HEX.get(m[1].toLowerCase()) : null;
}

module.exports = { colourInName, COLOUR_WORDS };
