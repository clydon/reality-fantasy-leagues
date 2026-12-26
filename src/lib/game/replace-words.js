// "Replace Brady": the one thing a game asks of somebody whose person is out, said the same on every button, in Home's list and in a reminder (action-items.js,
// your-move.ts, the game's page). Two by name; more than two (the merge, when a game waits for it) is one job, not a list. Plain CommonJS, for the hourly job.

/** `names`: who's out, as people call them. */
const replaceWords = (names) => (names.length > 2 ? "Fill your team up" : `Replace ${names.join(" and ") || "your castaway"}`);

module.exports = { replaceWords };
