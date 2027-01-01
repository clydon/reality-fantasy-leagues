// What a right bet pays where it goes by how likely the bet is (a question's `odds: 'likely'`): somebody by name, by how many it could be; yes or no, by how often it's happened on the show. The engine,
// the page and the play test (scripts/dev-test/plays-well.js) all read these. Pure; tests/likely.test.js.
'use strict';

/** The least and the most anything pays, times what's put on it: a ticket too (at twenty, somebody putting a hundred on one every episode won as often as the best guesser). */
const LEAST = 1.1, MOST = 10;
/** As somebody would say it: tenths under 2, halves under 5, whole from there. */
const said = (x) => { const n = Math.min(MOST, Math.max(LEAST, x)); const by = n < 2 ? 10 : n < 5 ? 2 : 1; return Math.round(n * by) / by; };

/**
 * Somebody by name: `of` how many it could be, `usual` how many it usually is at once. Half of how many it could be: people who watch are about twice as good as a blind guess, so that comes
 * out about even. On the night the season ends everybody but whoever wins goes (`last`), and it pays next to nothing.
 * A team out of two or three (`team`) is a blind guess to anybody: even money and a little under.
 */
function nameTimes({ of, usual = 1, last = false, team = false }) {
  if (!(of > 0)) return LEAST;
  if (team) return said(0.95 * of);
  return last ? said(of / Math.max(1, of - 1)) : said(Math.max(1.5, of / 2 / Math.max(1, usual)));
}
/** Yes or no: `share` of episodes it's happened in on the show (none to go by: even money). */
function yesNoTimes(share, yes) {
  if (!(typeof share === 'number' && share >= 0 && share <= 1)) return 2;
  const p = Math.min(0.95, Math.max(0.05, yes ? share : 1 - share));
  return said(Math.min(5, 0.95 / p));
}
/** A ticket: its parts multiplied, `most` at the most. */
const ticketTimes = (parts, most = MOST) => Math.min(most, said(parts.reduce((a, b) => a * b, 1)));

module.exports = { nameTimes, yesNoTimes, ticketTimes, LEAST, MOST };
