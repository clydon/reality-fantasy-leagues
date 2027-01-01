// "Replace Brady": the one thing a game asks of somebody whose person is out, said the same on every button, in Home's list and in a reminder (action-items.js,
// your-move.ts, the game's page). Two by name; more than two (the merge, when a game waits for it) is one job, not a list. Plain CommonJS, for the hourly job.

/** `names`: who's out, as people call them. */
const replaceWords = (names) => (names.length > 2 ? "Fill your team up" : `Replace ${names.join(" and ") || "your castaway"}`);

const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** A team nobody's on yet, and what's left of one partly picked (three for $100: PaidLogic): "Pick your three", "Pick 2 more". */
const teamWords = (places, have = 0) => (have ? `Pick ${places - have} more` : `Pick your ${COUNT[places] ?? places}`);

module.exports = { replaceWords, teamWords };
