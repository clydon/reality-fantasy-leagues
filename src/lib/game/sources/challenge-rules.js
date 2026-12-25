// How each back season of The Challenge was played, as its own rulebook, and what happened in it poured into that rulebook's questions
// (challenge-season.js has the facts; docs/SURVEY-challenge.md, "Its shape"). Only the seasons with one shape from start to end and nobody back:
// the ones that change shape wait for the rulebook to be able to say so, and so do 21 and 24, where one of a pair went and the other got somebody new
// (docs/SHOW-GAPS.md). 2, 3 and 4 are missions between two teams, with nobody voted out; 1 is five people who win or lose together, and nobody to pick between.
//
// A season is a line in SEASONS: who stands together, what the elimination is called and how somebody's named for it, and how it's won. The
// same three parts carry the same names every season (dailyChallenge, nomination, elimination), so somebody who's on six of them is counted alike in
// each. Nothing here says what happened: it's read by people who haven't watched.
//
//   rulesFor(key, cast)          the season's blocks, or null for one that isn't here
//   answersFor(read, map, n, asked)   Episode n's answers in the season's own questions, and the ones the pages can't settle

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { sideIn } = require('./challenge-season.js');

const TEAMS = (n, how = 'never') => ({ groups: { type: 'sides', singular: 'team', change: how }, teams: n });
const PAIRS = { groups: { type: 'couples', singular: 'pair', change: 'never' } };

/**
 * elimination: what the show calls it; null where nobody faces anybody and they're voted out (`inner`: by whom). named: how somebody comes to be in it.
 * missions: a mission an episode, and nobody's sent home by the game. byGender: the two teams are the men and the women. alone: the daily is won by a person or a pair, though they're on teams. finale: groupWins (everybody left on the side that wins).
 */
const SEASONS = {
  2: { ...TEAMS(2), missions: true, elimination: null, finale: 'groupWins' },
  3: { ...TEAMS(2), missions: true, elimination: null, finale: 'groupWins' },
  4: { ...TEAMS(2), missions: true, mvp: true, elimination: null, finale: 'groupWins' },
  5: { ...TEAMS(2), pairsWithin: true, alone: true, elimination: null, inner: 'The pairs with the most points on each team, the Inner Circle, vote another pair of their own team out.', finale: 'groupWins' },
  6: { ...TEAMS(2), byGender: true, alone: true, elimination: null, inner: 'The three with the most points on each team, the Inner Circle, vote somebody of their own team out.', lifeSaver: true, finale: 'groupWins' },
  7: { ...TEAMS(2), elimination: 'The Gauntlet', named: 'The losing team votes one of its own into The Gauntlet, and that person calls out who they face.', finale: 'groupWins' },
  8: { ...TEAMS(2), elimination: 'The Inferno', named: 'Each team puts up two of its own, and the other team picks which of them goes in. Another challenge is for a Life Saver, which can change it.', lifeSaver: true, finale: 'groupWins' },
  9: { ...TEAMS(2), byGender: true, elimination: null, inner: 'Each team has three leaders for the day. The winning leaders vote somebody of their team out; on the losing team, the rest vote out one of the leaders.', finale: 'groupWins' },
  10: { ...TEAMS(2), elimination: 'The Inferno', named: 'Each team picks somebody from the other team. Another challenge is for a Life Shield, which can change it.', lifeSaver: true, finale: 'groupWins' },
  11: { ...TEAMS(2), elimination: 'The Gauntlet', named: "The losing team's captain goes in, against somebody the team votes for.", finale: 'groupWins' },
  12: { ...PAIRS, elimination: 'Exile', named: 'The pair that wins sends one pair in, and the rest vote for the other. A second challenge can win one of them a pardon.', finale: 'firstToFinish' },
  13: { groups: null, elimination: 'The Duel', named: 'They pick each other in turn, and whoever is left at the end is in. That person calls out who they face.', finale: 'firstToFinish' },
  14: { ...TEAMS(2), elimination: 'The Inferno', named: 'Each team picks somebody from the other team. Another challenge, each on their own, is for a Life Shield, which can change it.', lifeSaver: true, finale: 'groupWins' },
  15: { ...TEAMS(2), elimination: 'The Gauntlet', named: 'The winning team keeps one of the losers safe and sends another in. The losing team picks who they face.', finale: 'groupWins' },
  18: { ...TEAMS(2), elimination: 'The Ruins', named: 'Each team puts up three men and three women. The ones up on the winning team pick who goes in from both teams.', finale: 'groupWins' },
  19: { ...PAIRS, elimination: 'Exile', named: 'The pair that wins sends one pair in, and the rest vote for the other.', finale: 'firstToFinish' },
  20: { ...TEAMS(3), elimination: 'The Gulag', named: 'The two losing teams each vote, in secret, for a man and a woman of their own.', finale: 'groupWins' },
  22: { ...PAIRS, elimination: 'The Dome', named: 'The pair that comes last goes in, against a pair the winners pick.', finale: 'firstToFinish' },
  23: { ...TEAMS(8), elimination: 'The Arena', named: 'The team that comes last goes in, against a team the winners pick. Each sends a man and a woman.', finale: 'groupWins' },
  34: { ...TEAMS(2, 'often'), elimination: 'The Proving Ground', named: 'The losing team names one of its own, and three from the winning team, the Tribunal, pick who they face.', finale: 'groupWins' },
  AS5: { ...PAIRS, elimination: 'The Jungle', named: 'The other pairs vote one in, and the winners pick who they face, or go in themselves.', finale: 'firstToFinish' },
};

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** The season's blocks. `cast`: how many are in it, and the teams' own names. */
function rulesFor(key, { size, teams = [], show = 'The Challenge' }) {
  const s = SEASONS[key];
  if (!s) return null;
  const sides = s.groups && s.groups.type === 'sides';
  const pairs = s.groups && s.groups.type === 'couples';
  const place = s.elimination;
  const segments = [
    {
      id: 'dailyChallenge',
      name: s.missions ? 'Mission' : 'Daily challenge',
      often: 'everyEpisode',
      decidedBy: 'result',
      decides: 'winner',
      takesPart: s.groups && !s.alone ? 'groups' : 'everyone',
      onTheLine: 'nothing',
      // A pair that wins has each of them winning it; a team's win is a smaller thing for each of ten.
      ...(s.groups && !s.alone ? { groupWin: pairs ? 'won' : 'own' } : {}),
      summary: s.missions ? 'The teams compete in a mission, for money or a prize.' : s.alone ? 'Everyone competes for themselves or as a pair, and it counts towards who runs their team that night.' : sides ? 'The teams compete, for a prize and a say in who goes in next.' : pairs ? 'The pairs compete, for a prize and a say in who goes in next.' : 'Everyone competes, for a prize or to be safe.',
    },
    ...(place
      ? [
          { id: 'nomination', name: 'Nominations', often: 'everyEpisode', decidedBy: 'pick', pickers: 'eachPerson', onTheLine: 'atRisk', takesPart: 'everyone', summary: s.named },
          { id: 'elimination', name: place, often: 'everyEpisode', decidedBy: 'headToHead', decides: 'winner', takesPart: 'atRisk', onTheLine: 'goingHome', summary: `Two ${pairs ? 'pairs' : 'people'} face each other. The winner goes back to the game, and the loser goes home.` },
        ]
      : s.missions
        ? []
        : [{ id: 'elimination', name: 'The vote', often: 'everyEpisode', decidedBy: 'pick', pickers: 'panel', picked: 'leaves', takesPart: 'groups', onTheLine: 'goingHome', summary: s.inner }]),
  ];
  const moments = [
    ...(s.mvp ? [{ id: 'missionMvp', label: 'Named the mission\'s MVP', counted: 'yesNo', answeredBy: 'research', reliability: 'reliable' }] : []),
    ...(s.lifeSaver ? [{ id: 'wonLifeSaver', label: key === '6' || key === '8' ? 'Won the Life Saver' : 'Won the Life Shield', counted: 'yesNo', answeredBy: 'research', reliability: 'reliable' }] : []),
  ];
  const named = teams.filter(Boolean);
  const start = sides ? `${cap(NUMBERS[s.teams] || String(s.teams))} teams${named.length === s.teams && s.teams < 4 ? `, ${named.slice(0, -1).join(', ')} and ${named[named.length - 1]},` : ''} compete` : pairs ? 'They compete in pairs' : 'They compete each on their own';
  return {
    schema: 1,
    kind: 'competition',
    show,
    tagline: s.missions ? 'A mission an episode, team against team' : place ? `Daily challenges, and ${place}` : 'Daily challenges, and a vote',
    premise: s.missions ? `${size} challengers. ${start} in missions as they travel, for money and prizes. Nobody is voted out: the team that wins the last mission wins it all.` : `${size} challengers. ${start} in a daily challenge, then ${place ? `some of them face each other in ${place}: whoever loses goes home` : 'some of their own team vote somebody out'}. The ones left at the end run the final challenge for the money.`,
    cast: { unit: 'people', singular: 'challenger', plural: 'challengers', usualSize: size, groups: s.groups, properties: [] },
    season: {
      phases: [{ id: 'season', name: 'The season', starts: { type: 'episode', n: 1 }, changes: [], summary: s.missions ? 'A mission nearly every episode.' : place ? `A daily challenge, then ${place}.` : 'A daily challenge, then a vote.' }],
      finale: { decidedBy: s.finale, summary: sides ? 'The final challenge: everybody left on the team that wins it has won.' : pairs ? 'The final challenge: the first pair home wins.' : 'The final challenge: the first to finish wins.' },
    },
    segments,
    waysOut: [
      { id: 'eliminated', name: place ? `Lost ${place}` : 'Voted out', means: 'out', cause: { segment: 'elimination' } },
      { id: 'lastInDaily', name: 'Last in a daily challenge', means: 'out', cause: { segment: 'dailyChallenge' } },
      // A pair's row says one of them had to go and the other went too, and not always which.
      { id: 'pairLeft', name: 'Out when one of the pair had to leave', means: 'out' },
      { id: 'quit', name: 'Quit', means: 'out', cause: 'ownChoice' },
      { id: 'medicallyRemoved', name: 'Medically removed', means: 'out', cause: 'medical' },
      { id: 'disqualified', name: 'Disqualified', means: 'out', cause: 'removed' },
      { id: 'finalist', name: 'Finalist', means: 'finalist', winnerToo: true },
      { id: 'winner', name: 'Winner', means: 'winner' },
    ].filter((w) => (w.id !== 'pairLeft' || pairs || s.pairsWithin) && !(s.missions && ['eliminated', 'lastInDaily'].includes(w.id))),
    twists: [],
    customMoments: moments,
    // As the show's own rulebook prices them (The Challenge 42's), whatever the season calls the place.
    points: { winner: 7, finalist: 4, ...(place ? { eliminationWon: 4.5 } : {}), ...(s.missions ? {} : { eliminated: -2 }), medicallyRemoved: 0, ...(s.mvp ? { missionMvp: 2 } : {}), ...(s.lifeSaver ? { wonLifeSaver: 3 } : {}) },
    leftOut: [],
  };
}

const LEFT = { out: 'eliminated', daily: 'lastInDaily', quit: 'quit', medical: 'medicallyRemoved', removed: 'disqualified' };

/**
 * Episode `n` by the listing's number, in the season's own questions: { people: { full name: { key: value } }, unsure: { full name: [key] } }.
 * `read`: factsOf's; `nights`: nightsOf's; `blocks`: this season's, for what it calls each way out. A chart has a cell for everybody in every week, so
 * somebody a week's chart has nothing about but SAFE didn't do any of it: that's a no, and an episode no chart covers is not known.
 */
function answersFor(key, read, nights, n, asked, blocks) {
  const s = SEASONS[key];
  const to = (x) => (x == null ? null : (nights.to.get(x) ?? null));
  const last = Math.max(...nights.nights.filter((x) => x.kind === 'played').map((x) => x.n));
  const wayOut = (id) => (blocks.waysOut.find((w) => w.id === id) || {}).name;
  const covered = read.cells.some((c) => c.finale ? n === last : to(c.from) <= n && n <= to(c.to));
  // Whose day it was, on a show of teams, is the guide's to say.
  const teamDays = s.groups && !s.alone && s.groups.type === 'sides';
  const days = teamDays ? (read.days || []).filter((d) => to(d.from) === n) : [];
  const sure = days.length > 0 && days.every((d) => d.how !== 'split');
  const people = {};
  const unsure = {};
  for (const name of asked.people) {
    const theirs = read.facts.filter((f) => f.name === name && f.value !== null);
    // Nobody comes back in these seasons, so whoever a chart has out and then there again was voted out and saved (Battle of the Sexes): only the last
    // time is their going.
    const went = theirs.filter((f) => f.key === 'left').pop();
    const mine = theirs.filter((f) => (f.finale ? last : to(f.n)) === n && (f.key !== 'left' || f === went));
    const is = (k) => mine.find((f) => f.key === k);
    const got = {};
    const yes = (k, on) => (got[k] = on ? 'yes' : 'no');
    const end = is('end');
    const left = is('left');
    if (covered) {
      if (!end || n !== last) {
        // A pair's win is each of theirs, and asked both ways.
        if (!teamDays) yes('dailyChallengeWon', !!is('daily'));
        if (s.groups && !s.alone && !teamDays) yes('dailyChallengeGroupWon', !!is('daily'));
        if (s.elimination) {
          yes('nominationPicked', !!is('named') || !!is('elim'));
          yes('eliminationWon', !!is('elim') && is('elim').value === 'won');
        }
        if (s.lifeSaver) yes('wonLifeSaver', !!is('power'));
      }
      if (sure) {
        const c = read.cast.find((x) => x.name === name) || {};
        // (Not come in yet: nothing's theirs.)
        const on = days.map((d) => (!d.side || (c.since && d.from < c.since) ? false : sideIn(c, d.from) ? sideIn(c, d.from) === d.side : null));
        if (on.includes(true)) got.dailyChallengeGroupWon = 'yes';
        else if (!on.includes(null)) got.dailyChallengeGroupWon = 'no';
        if (s.mvp) yes('missionMvp', days.some((d) => d.mvp === name));
        // Where nothing but a team ever wins one. The Inferno seasons have days on their own too, and no page tells them apart.
        if (!s.lifeSaver) yes('dailyChallengeWon', days.some((d) => d.people.includes(name)));
      }
      yes('leftTheGame', !!left || !!end);
      if (end && end.value === 'won') got.exitMethod = wayOut('winner');
      else if (left && !left.finale) got.exitMethod = wayOut(left.partner && left.value !== 'out' && blocks.waysOut.some((w) => w.id === 'pairLeft') ? 'pairLeft' : LEFT[left.value]);
      // Out in the final itself, hurt or not, is somebody who got there.
      else if (end || left) got.exitMethod = wayOut('finalist');
    }
    const keys = asked.checklist.map((c) => c.key).filter((k) => !['name', 'sources', 'confidence'].includes(k));
    people[name] = Object.fromEntries(Object.entries(got).filter(([k]) => keys.includes(k)));
    const not = keys.filter((k) => !(k in got) && k !== 'exitMethod');
    if (not.length) unsure[name] = not;
  }
  return { people, unsure, covered };
}

module.exports = { SEASONS, rulesFor, answersFor };
