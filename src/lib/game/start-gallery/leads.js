// What Start a game and the Games page lead with on a show, and the order of everything after it. From how the show goes and never its name: whether anything on it scores, how often somebody goes home,
// how many of them score in an episode, how many people there are for everybody playing, and how long is left. Where each answer is from: every kind of game played over on ten shows' seasons (notes
// 1219 and 1225). Leading is first and larger: every kind a show has is still on its wall. Pure, like the rest of the catalogue: tests/start-leads.test.js.
'use strict';

/** Somebody goes home in this share of episodes, or more: who's still there at the end is a game. Under it, whoever's picked never goes. */
const GOES = 0.8;
/** As few as this left, or fewer: too late to see who lasts, and a league of lineups is won by how it opened. */
const LATE = 3;
/** And this: there's no season in it. */
const SHORT = 2;
/** People to go round: three each. */
const EACH = 3;
/** The fewest that make two sides. */
const SIDES = 4;
/** The fewest Guillotine's any good for: one of you is out at every cut. */
const CUTS = 6;

/** Every kind after the three, as they played out where people go home, and where nobody does. (A bank runs away with a show's one regular, so it's further down where there's no going home to bet on.) */
const AFTER_GOES = ['see', 'fantasy', 'h2h', 'draft', 'sheet', 'teams', 'lives', 'halves', 'confidence', 'coop', 'bank', 'seasonpred', 'guillotine', 'hat', 'bootorder', 'few', 'bounty', 'reverse', 'auction', 'cap', 'calls', 'solo', 'beatbot'];
const AFTER_STAYS = ['see', 'fantasy', 'draft', 'teams', 'sheet', 'hat', 'guillotine', 'few', 'auction', 'seasonpred', 'bank', 'cap', 'solo', 'beatbot'];

/** One night's, or two: the quickest first. */
const NIGHT_ORDER = ['winners', 'see', 'draft', 'few', 'picks', 'sheet', 'sip', 'bank', 'majority', 'own', 'coop', 'overunder', 'cap', 'host', 'parlay'];

/** Who each is for, in the few words under its name. */
const FOR = {
  outlast: 'Pick once and forget it',
  draft: 'Pick once, then watch',
  few: 'Pick once and forget it',
  hat: 'Nothing to pick at all',
  teams: 'For a bigger group',
  fantasy: 'For who can’t get enough',
  h2h: 'For who can’t get enough',
  see: 'The easiest to start',
  majority: 'For people who know each other',
  trivia: 'For who remembers everything',
  sip: 'No score to keep',
};

/**
 * `scores`: anything anybody does on it scores. `goes`: the share of episodes somebody goes home in (of weeks, where it's on several times a week). `most`: two in three of them or more score in an
 * ordinary episode. `pool`: how many are still in it; `people`: how many are playing. `nights`: how many episodes it would run, null for who knows. `picks`: how many One and done picks an episode.
 * `part`: what an episode's called. What comes back: the places in order, each the kinds that could take it, the best first (one may not play here: wall.js takes the first that does) and who it's for;
 * and the order of the rest.
 */
function leadsOf({ scores = true, goes = 1, most = true, pool = null, people = 2, nights = null, picks = 1, part = 'episode' }) {
  const place = (...ids) => ids.map((id) => ({ id, why: id === 'picks' ? `${picks === 2 ? 'Two picks' : 'One pick'} ${/^[aeiou]/i.test(part) ? 'an' : 'a'} ${part}` : FOR[id] }));
  const out = goes >= GOES;
  const order = (out ? AFTER_GOES : AFTER_STAYS).filter((id) => id !== 'guillotine' || people >= CUTS).concat(people >= CUTS ? [] : ['guillotine']);
  const short = nights !== null && nights <= SHORT;
  if (!scores) return { leads: short ? [place('see'), place('sip', 'majority')] : [place('see'), place('majority'), place('trivia')], order: [] };
  // (Nobody's counted them: as if there are enough.)
  const round = pool === null || pool >= EACH * people;
  const sides = people >= SIDES ? ['teams'] : [];
  if (short) return { leads: [...(round ? [place('draft')] : sides.length ? [place('teams')] : []), place('see')], order: NIGHT_ORDER };
  const late = nights !== null && nights <= LATE;
  const first = out && !late ? place('outlast', 'draft', 'few') : round || late ? place('draft', 'few', 'hat') : place(...sides, 'few', 'hat');
  return { leads: [first, place('picks'), late || !most ? place('h2h', 'fantasy') : place('fantasy', 'h2h')], order };
}

module.exports = { leadsOf, GOES, NIGHT_ORDER };
