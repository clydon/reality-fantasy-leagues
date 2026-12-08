// Start a game's first screen, the sheet (docs/PLAN-create-a-game.md step B1; decisions 1, 2, 16 and 17): which games each chip
// holds, worked out from the catalog's categories and each game's verdict on this season, never a list kept by hand for one show.
// The screen (src/new/couch/gallery-bold/menu.tsx) draws them as squares with Your own last; Every kind of game shows the catalog
// by its own categories. CommonJS and pure, like the rest of the catalog; tests/create-menu.test.js.
'use strict';

/**
 * A show's chips (round 24, the user's "take your recs"): For now, then the categories people reach for most, each one or two of the
 * catalog's (CATS), then Saved. Head to head, Just you and Big season games stay one tap down in Every kind of game.
 */
const SHOW_CHIPS = [
  { id: 'now', name: 'For now' },
  { id: 'fantasy', name: 'Fantasy', cats: ['fantasy'] },
  { id: 'picks', name: 'Picks', cats: ['pools'] },
  { id: 'questions', name: 'Questions', cats: ['predict'] },
  { id: 'bets', name: 'Bets', cats: ['bets'] },
  { id: 'party', name: 'Bingo & party', cats: ['quiz', 'party'] },
  { id: 'saved', name: 'Saved' },
];

/**
 * For now: one game from each of these, in order, the category's own leads first (a story show's when it has them). The over/under
 * is a question game's quickest, so it leads Questions; a second question game follows it. At most five, and Your own makes six
 * (PFD's R5 in round 24: For now at most six).
 */
const NOW = [
  { cats: ['fantasy'] },
  { cats: ['pools'] },
  { cats: ['predict'], first: ['overunder'] },
  { cats: ['predict'] },
  { cats: ['quiz', 'party'] },
  { cats: ['bets'] },
];
const NOW_MAX = 5;

/** A sport's chips, by how long a game runs (its `len` in sports.json): one game, this week, or the season. */
const SPORT_CHIPS = [
  { id: 'game', name: 'This game', lens: ['1 game', 'Their games', '1 event', '1 tournament'] },
  // B5 (e-week): a week's pick'em and confidence pool are this week's too, opened on one week (the Games tab's tiles do the same).
  { id: 'week', name: 'This week', lens: ['This week'], also: ['sp-pickem', 'sp-confidence'] },
  { id: 'season', name: 'The season', lens: ['Season', 'Playoffs'] },
  { id: 'saved', name: 'Saved' },
];

const inCats = (b, cats) => cats.includes(b.cat) || cats.includes(b.also) || (b.shelves || []).some((s) => cats.includes(s));

/** The category's leads, then the rest in the catalog's order. */
function ordered(bases, catsById, cats, story) {
  const leads = [];
  for (const id of cats) {
    const c = catsById.get(id);
    const ls = (story && c && c.storyLeads) || (c && c.leads) || [];
    for (const l of ls) if (!leads.includes(l)) leads.push(l);
  }
  const mine = bases.filter((b) => inCats(b, cats));
  const lead = leads.map((id) => mine.find((b) => b.id === id)).filter(Boolean);
  return [...lead, ...mine.filter((b) => !lead.includes(b))];
}

/**
 * The games a chip holds on this season: the ones that play here, in order (leads first). `state(id)` is the game's verdict here
 * ('plays', 'needs', 'coming', 'off'); `story` is a show with no one leaving (a series or a talk show), which leads with its own.
 * A sport's chips take `sport: true` and go by length.
 */
function chipBases(chipId, { bases, cats, state, story = false, sport = false }) {
  const plays = bases.filter((b) => state(b.id) === 'plays');
  if (sport) {
    const chip = SPORT_CHIPS.find((c) => c.id === chipId);
    return chip && chip.lens ? plays.filter((b) => chip.lens.includes(b.len) || (chip.also || []).includes(b.id)) : [];
  }
  const catsById = new Map(cats.map((c) => [c.id, c]));
  if (chipId === 'now') {
    const out = [];
    for (const n of NOW) {
      if (out.length >= NOW_MAX) break;
      const pool = [...(n.first || []).map((id) => plays.find((b) => b.id === id)).filter(Boolean), ...ordered(plays, catsById, n.cats, story)];
      const next = pool.find((b) => !out.includes(b));
      if (next) out.push(next);
    }
    return out;
  }
  const chip = SHOW_CHIPS.find((c) => c.id === chipId);
  return chip && chip.cats ? ordered(plays, catsById, chip.cats, story) : [];
}

/** The chips with a count of what plays in each (For now and Saved carry none here: Saved's is the screen's to count); a category
 *  with nothing that plays on this season is left out. */
function chipsFor({ bases, cats, state, story = false, sport = false }) {
  return (sport ? SPORT_CHIPS : SHOW_CHIPS)
    .map((c) => ({ id: c.id, name: c.name, n: c.id === 'now' || c.id === 'saved' ? null : chipBases(c.id, { bases, cats, state, story, sport }).length }))
    .filter((c) => c.n === null || c.n > 0);
}

/**
 * Every kind of game: the catalog's categories (not Community), each with the games shown on this season (the ones that play, then
 * the ones that need something, then the coming ones: dashed with why), and the number shown. Same-named games (a show's Bingo
 * under Bingo & trivia and Party games) are the same game: each category lists it once.
 */
function everyKind({ bases, cats, state, story = false }) {
  // A kind the couch is too small for (round e2r) shows, after what plays: never hidden for being out of reach.
  const rank = { plays: 0, small: 1, needs: 2, coming: 3 };
  const catsById = new Map(cats.map((c) => [c.id, c]));
  const shown = bases.filter((b) => state(b.id) in rank);
  return cats
    .filter((c) => c.id !== 'community')
    .map((c) => {
      const list = ordered(shown, catsById, [c.id], story).sort((a, b) => rank[state(a.id)] - rank[state(b.id)]);
      return { id: c.id, name: c.name, bases: list };
    })
    .filter((c) => c.bases.length);
}

/** How many kinds of game Every kind of game shows here (each once, wherever it's shelved). */
function everyCount({ bases, state }) {
  return bases.filter((b) => ['plays', 'small', 'needs', 'coming'].includes(state(b.id))).length;
}

module.exports = { SHOW_CHIPS, SPORT_CHIPS, NOW, chipBases, chipsFor, everyKind, everyCount };
