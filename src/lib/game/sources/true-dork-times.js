// True Dork Times' episode boxscores (truedorktimes.com): one page an episode, written by hand the day after it airs, the same
// way every week: lines for the reward, immunity, journey, idols and tribal, a vote count naming every voter, and two tables
// (challenge wins and places; votes for and against, tribal councils attended). Every Survivor 51 page was up the day after
// its episode (looked at 2026-12-14).
//
// A page to point ChatGPT at first, nothing more: the site states no terms for reuse, so nothing here fetches or copies it.

module.exports = {
  id: 'true-dork-times',
  name: 'True Dork Times',
  credit: 'truedorktimes.com: pointed at as a page to read, never copied',
  shows: [{ name: /^survivor$/i }],
  pages: ({ season, episode }) => [
    { url: `https://www.truedorktimes.com/s${season}/boxscores/e${episode}.htm`, what: "this episode's boxscore: every vote, challenge places, who was at Tribal Council" },
  ],
};
