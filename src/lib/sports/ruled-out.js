// Whether a roster's injury code rules a player out of a game: out, injured reserve or an injured list, a suspension. Questionable,
// doubtful and day to day still play, as most managers start them. The computer players (bot-logic.js) and a lineup's due rule
// (lineup-due.js) read this one; a file of its own so a page needn't carry the computer players to say a starter's out.
const SITS = new Set(["O", "IR", "SUSP", "PUP"]);
function ruledOut(code) {
  return typeof code === "string" && (SITS.has(code) || /^IL\d+$/.test(code));
}

module.exports = { ruledOut };
