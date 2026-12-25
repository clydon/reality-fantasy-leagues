// What the hourly job may say (.github/workflows/reminders-waivers.yml). The repository is public, so its jobs' logs are too, for 90 days: there, how many
// and what went wrong, never who was told, a game's name or a message's words. Run by hand (`--dry`) or by a check, it says everything.
const PUBLIC = process.env.GITHUB_ACTIONS === "true";

/** A line about one person or one game. */
const sayOf = (line) => {
  if (!PUBLIC) console.log(line);
};
/** Whoever a line has to name. */
const who = (userId) => (PUBLIC ? "somebody" : userId);

module.exports = { PUBLIC, sayOf, who };
