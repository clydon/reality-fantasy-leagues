// How each back season of The Challenge was played, as its own rulebook, and what happened in it poured into that rulebook's questions
// (challenge-season.js has the facts; docs/SURVEY-challenge.md, "Its shape"). Only the seasons with nobody back, and not 21 and 24, where one of a pair
// went and the other got somebody new (docs/SHOW-GAPS.md). 2, 3 and 4 are missions between two teams, with nobody voted out; 1 is five people who win or
// lose together, and nobody to pick between.
//
// A season that changes shape has its `stages`, each a phase: what everybody's in from there on, and the pages' own episode it begins with, which goes in
// the season's phaseStarts and never in the rules (a phase is 'announced', so nobody reads ahead of time when it comes).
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
// Each on their own, and some days in pairs or teams made up for the day: whoever's in the one that wins has won it.
const DRAWN = { groups: null, daily: 'drawn' };
/** One stage: what everybody's in from the pages' episode `at` on ('sides', 'pairs' or 'own'). */
const stage = (id, name, at, now, summary) => ({ id, name, at, in: now, groups: now === 'sides' ? TEAMS(0).groups : now === 'pairs' ? PAIRS.groups : null, summary });
const BY_SEX = 'The final challenge: the first man and the first woman to finish win.';

/**
 * elimination: what the show calls it; null where nobody faces anybody and they're voted out (`inner`: by whom). named: how somebody comes to be in it.
 * daily: who the daily is between, where that isn't what they stand in (DRAWN; 'groupsThenEach' once the groups end); groupWin: what a group's win counts as.
 * start, dailySays, elimSays, outName, final, premise: said its own way. read: what the pages need telling (challenge-season.js factsOf). within: episodes where
 * each team competed inside itself. nobody: episodes with a challenge and no winner. late: what they're called who come in partway, against `first`.
 * missions: a mission an episode, and nobody's sent home by the game. byGender: the two teams are the men and the women. alone: the daily is won by a person or a pair, though they're on teams. finale: groupWins (everybody left on the side that wins).
 */
const SEASONS = {
  2: { ...TEAMS(2), missions: true, elimination: null, finale: 'groupWins' },
  3: { ...TEAMS(2), missions: true, elimination: null, finale: 'groupWins' },
  4: { ...TEAMS(2), missions: true, mvp: true, elimination: null, finale: 'groupWins' },
  5: { ...TEAMS(2), read: { fanDates: true }, pairsWithin: true, alone: true, elimination: null, inner: 'The pairs with the most points on each team, the Inner Circle, vote another pair of their own team out.', finale: 'groupWins' },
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
  16: {
    groups: null, daily: false, elimination: 'The Face-Off', outName: 'Sent off the island', finale: 'groupWins',
    named: 'The others choose three people to face off.',
    elimSays: 'Three people face off. The winner gets one of the eight keys to the final, and everybody else votes one of the other two off the island.',
    premise: 'live on an island with next to nothing. In each face-off three of them compete for a key, and the rest vote one of the losers off. Only the eight who hold a key get to run the final, in two teams of four.',
    final: 'The eight with a key split into two teams of four, build a boat and race. Everybody on the team that gets there first has won.',
    read: { means: [[/won the face-off/i, { elim: 'won', named: true }], [/lost the face-off and was/i, { elim: 'lost', named: true, left: 'out' }], [/lost the face-off/i, { elim: 'lost', named: true }]] },
  },
  17: { ...DRAWN, elimination: 'The Duel', named: 'The man and the woman who win save one person, who saves the next, and so on: the last man and the last woman are in. Each of them calls out who they face.', final: BY_SEX, finale: 'firstToFinish' },
  25: { ...DRAWN, elimination: 'The Elimination', named: 'Whoever wins the day picks a man and a woman to go in. Everybody else turns over a card, and the man and the woman with a skull on theirs face them.', final: BY_SEX, finale: 'firstToFinish' },
  27: {
    ...PAIRS, groupWin: 'won', elimination: 'The Pit', named: 'Whoever loses the day sends somebody in, and the winners pick who they face.', finale: 'firstToFinish',
    start: 'They start in pairs, each with somebody from their own family, and compete',
    dailySays: 'Everybody competes with whoever they stand with at the time, for a prize, safety and a say in who goes in next.',
    elimSays: "Two people face each other. The winner goes back to the game, and the loser goes home with the other one of their family.",
    stages: [
      stage('season', 'Pairs', 1, 'pairs', 'Everybody is in a pair with somebody from their own family. A pair wins together, and goes home together.'),
      stage('twoTeams', 'Two teams', 3, 'sides', 'Each pair is split between two teams. Lose an elimination, and the other one of the family goes home too.'),
      stage('pairsAgain', 'Pairs again', 10, 'pairs', 'The teams are over, and everybody still in is back with their own family.'),
    ],
    read: { arrive: true },
  },
  29: {
    groups: null, daily: 'groups', elimination: 'The Fortress', named: 'The rest vote, or the best of the winners pick, a man and a woman to go in.', final: BY_SEX, finale: 'firstToFinish', late: 'Champions', first: 'Underdogs',
    start: 'They start each on their own, and nobody among them has ever won a season. They compete',
    dailySays: 'Everybody competes, for a place that is safe at first and for their team later on.',
    stages: [
      stage('season', 'On their own', 1, 'own', 'Each on their own. Win the day, or an elimination, and there is a place in the Oasis.'),
      stage('twoTeams', 'Underdogs against Champions', 5, 'sides', 'Champions of earlier seasons come in, and it is one team against the other.'),
    ],
    read: { arrive: true }, nobody: [11],
  },
  31: { ...DRAWN, elimination: 'The Ring', named: 'The three who did best, the Troika, put three people up and choose one of them. Whoever came last, or whom the losing team votes for, is the other.', finale: 'firstToFinish' },
  33: {
    groups: null, daily: 'groupsThenEach', groupWin: 'won', elimination: 'The Killing Floor', named: 'The best of the day, the Tribunal, put three pairs up and vote one of them in, who call out who they face.', finale: 'firstToFinish',
    start: 'They start with a race, each on their own, to decide who picks a partner first. Then they compete',
    dailySays: 'Everybody competes, a pair together while there are pairs. The best of them are safe, and have a say in who goes in next.',
    elimSays: 'Two pairs, or two people once the pairs are over, face each other. The winner goes back to the game, and the loser goes home.',
    stages: [
      stage('season', 'The first race', 1, 'own', 'Each on their own, to decide who picks a partner first. The slowest go home.'),
      stage('pairs', 'Pairs', 2, 'pairs', 'A newcomer and a veteran in each pair. A pair wins together, and goes home together.'),
      stage('onTheirOwn', 'On their own', 10, 'own', 'The pairs are over. Everybody plays for themselves.'),
    ],
  },
  34: { ...TEAMS(2, 'often'), elimination: 'The Proving Ground', named: 'The losing team names one of its own, and three from the winning team, the Tribunal, pick who they face.', finale: 'groupWins' },
  35: { ...DRAWN, elimination: 'Purgatory', named: 'Everybody votes one person in. The winners, the Tribunal, choose who they face, or one of them goes in themselves.', final: BY_SEX, finale: 'firstToFinish' },
  39: {
    groups: null, daily: 'drawn', dailyFrom: 'chaos', elimination: 'The Arena', named: 'The others vote somebody in, and how the second is chosen changes with the stage.', finale: 'firstToFinish',
    premise: "have been on the show before, and none of them has ever won. They play for a prize they add to as they go, and some of them are sent to The Arena: whoever loses there goes home. How they compete changes as the season goes. The ones left at the end run the final challenge for the money.",
    dailySays: 'They compete, in pairs or teams made up for the day or each on their own. The winners are safe, and have a say in who goes in next.',
    elimSays: 'Two people face each other, or one of them faces a champion of an earlier season. The winner goes back to the game, and the loser goes home.',
    before: { id: 'control', name: 'Group challenge', summary: 'Everybody plays it together, to add money to the prize. Nobody wins it alone.' },
    stages: [
      stage('season', 'Control', 1, 'own', 'Everybody plays each challenge together, for the prize. Then they vote somebody in, who calls out who they face.'),
      stage('chaos', 'Chaos', 5, 'own', 'Pairs and teams made up for the day. Former champions turn up in The Arena.'),
      stage('conquest', 'Conquest', 15, 'own', 'Everybody plays for themselves, and whoever comes last goes home on the spot.'),
    ],
  },
  40: {
    ...TEAMS(4), daily: 'groupsThenEach', elimination: 'The Arena', named: 'Whoever comes last goes in, and the winners pick who they face.', finale: 'firstToFinish', final: BY_SEX,
    start: 'They start in four teams of ten, by when each of them was first on the show, and compete',
    dailySays: 'The teams compete, and everybody for themselves once the teams end. The winners are safe, and pick who goes in next.',
    stages: [
      stage('season', 'Four teams', 1, 'sides', 'A team for each era of the show. Each team has a man and a woman who are the ones at risk.'),
      stage('onTheirOwn', 'On their own', 10, 'own', 'The teams are over. Everybody plays for themselves.'),
    ],
    within: [1, 2],
  },
  WC: {
    groups: null, daily: 'groups', groupWin: 'won', elimination: 'The Arena', named: 'Whoever comes last goes in. The rest vote for two more, and the winners pick which of them they face.', finale: 'firstToFinish',
    start: 'The first challenge is each on their own, to decide who picks a partner first. Then they compete',
    dailySays: 'The pairs compete, to be safe and to have a say in who goes in next.',
    elimSays: 'Two pairs face each other. The winner goes back to the game, and the loser goes home.',
    stages: [
      stage('season', 'The first challenge', 1, 'own', 'The best from four countries compete, each on their own, to decide who picks a partner first.'),
      stage('pairs', 'Pairs', 2, 'pairs', 'One of the four countries\' best and one legend of the show in each pair. A pair wins together, and goes home together.'),
    ],
  },
  USA1: {
    ...DRAWN, elimination: 'The Arena', named: 'Whoever comes last goes in, and the winners pick who they face.', finale: 'firstToFinish', final: BY_SEX,
    start: 'Each week begins with everybody in a new pair, a man and a woman, and they compete',
    dailySays: 'Everybody competes, in that week\'s pairs or each on their own, for money of their own, safety and a say in who goes in next.',
    elimSays: 'Two pairs, or two people once the pairs are over, face each other. The winner goes back to the game with the loser\'s money, and the loser goes home.',
    stages: [
      stage('season', 'A new pair every week', 1, 'own', 'A man and a woman are paired up each week, by a computer. A pair wins together, and goes home together.'),
      stage('onTheirOwn', 'On their own', 8, 'own', 'No more pairs. Everybody plays for themselves.'),
    ],
  },
  USA2: {
    ...TEAMS(3, 'often'), daily: 'groupsThenEach', elimination: 'The Arena', named: 'Everybody who lost votes, and a machine draws one name from the votes. The winners pick who they face.', finale: 'firstToFinish', final: BY_SEX,
    dailySays: 'The teams compete, and everybody for themselves once the teams end. The winners are safe, and pick somebody to go in.',
    stages: [
      stage('season', 'Three teams', 1, 'sides', 'Three teams. Win an elimination, and you can change places with somebody on another.'),
      stage('onTheirOwn', 'On their own', 8, 'own', 'The teams are over. Everybody plays for themselves.'),
    ],
    read: { weeks: true },
  },
  AS1: { ...DRAWN, elimination: 'The Arena', named: 'Whoever loses the day goes in, or the captain of the team that does. The rest vote for who they face.', finale: 'firstToFinish' },
  AS2: {
    groups: null, daily: 'groups', groupWin: 'won', elimination: 'The Arena', named: 'Whoever comes last goes in. The winners put people up, and the rest vote for which of them goes in too.', finale: 'firstToFinish',
    start: 'They compete each on their own, or in pairs and teams made up for the day,',
    dailySays: 'Everybody competes, for a prize, to be safe and to put people up.',
    elimSays: 'Two people, or two pairs later on, face each other. The winner goes back to the game, and the loser goes home.',
    stages: [
      stage('season', 'On their own', 1, 'own', 'Each on their own, and in pairs or teams made up for the day.'),
      stage('pairs', 'Pairs', 6, 'pairs', 'Everybody still in is in a pair to the end. A pair wins together, and goes home together.'),
    ],
  },
  AS3: { groups: null, elimination: 'The Arena', named: 'The winners, the Authority, put a man and a woman in. They face whoever came last, or whoever they call out.', final: BY_SEX, finale: 'firstToFinish', read: { arrive: true } },
  AS4: { ...DRAWN, elimination: 'The Arena', named: 'Those in the middle vote between the ones who came last. A winner can choose to go in for one of them.', finale: 'firstToFinish', read: { arrive: true } },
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
  const takes = s.daily || (s.groups && !s.alone ? 'groups' : 'everyone');
  const segments = [
    ...(s.before ? [{ id: 'groupChallenge', name: s.before.name, often: 'onePhase', phase: 'season', decidedBy: 'nobody', summary: s.before.summary }] : []),
    ...(s.daily === false ? [] : [{
      id: 'dailyChallenge',
      name: s.missions ? 'Mission' : 'Daily challenge',
      often: 'everyEpisode',
      ...(s.dailyFrom ? { from: s.dailyFrom } : {}),
      decidedBy: 'result',
      decides: 'winner',
      takesPart: takes,
      onTheLine: 'nothing',
      // A pair that wins has each of them winning it; a team's win is a smaller thing for each of ten.
      ...(takes.startsWith('groups') ? { groupWin: s.groupWin || (pairs ? 'won' : 'own') } : {}),
      summary: s.dailySays || (takes === 'drawn' ? 'Everyone competes, each on their own or in pairs or teams made up for the day, for a prize and a say in who goes in next.' : s.missions ? 'The teams compete in a mission, for money or a prize.' : s.alone ? 'Everyone competes for themselves or as a pair, and it counts towards who runs their team that night.' : sides ? 'The teams compete, for a prize and a say in who goes in next.' : pairs ? 'The pairs compete, for a prize and a say in who goes in next.' : 'Everyone competes, for a prize or to be safe.'),
    }]),
    ...(place
      ? [
          { id: 'nomination', name: 'Nominations', often: 'everyEpisode', decidedBy: 'pick', pickers: 'eachPerson', onTheLine: 'atRisk', takesPart: 'everyone', summary: s.named },
          { id: 'elimination', name: place, often: 'everyEpisode', decidedBy: 'headToHead', decides: 'winner', takesPart: 'atRisk', onTheLine: 'goingHome', summary: s.elimSays || `Two ${pairs ? 'pairs' : 'people'} face each other. The winner goes back to the game, and the loser goes home.` },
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
  const start = s.start || (sides ? `${cap(NUMBERS[s.teams] || String(s.teams))} teams${named.length === s.teams && s.teams < 4 ? `, ${named.slice(0, -1).join(', ')} and ${named[named.length - 1]},` : ''} compete` : pairs ? 'They compete in pairs' : takes === 'drawn' ? 'They compete each on their own, some days in pairs or teams made up for the day,' : 'They compete each on their own');
  // How it changes is told as it does; that it does is worth knowing before you pick anybody.
  const changes = (s.stages || []).length > 1 ? ' How they compete changes as the season goes.' : '';
  return {
    schema: 1,
    kind: 'competition',
    show,
    tagline: s.missions ? 'A mission an episode, team against team' : s.daily === false ? 'Eight keys to the final, and a vote' : place ? `Daily challenges, and ${place}` : 'Daily challenges, and a vote',
    premise: s.premise ? `${size} challengers ${s.premise}` : s.missions ? `${size} challengers. ${start} in missions as they travel, for money and prizes. Nobody is voted out: the team that wins the last mission wins it all.` : `${size} challengers. ${start} in a daily challenge, then ${place ? `some of them face each other in ${place}: whoever loses goes home` : 'some of their own team vote somebody out'}.${changes} The ones left at the end run the final challenge for the money.`,
    cast: { unit: 'people', singular: 'challenger', plural: 'challengers', usualSize: size, groups: s.groups, properties: [] },
    season: {
      phases: s.stages
        ? s.stages.map((x, i) => ({ id: x.id, name: x.name, starts: i ? { type: 'announced' } : { type: 'episode', n: 1 }, changes: i && !x.groups && !s.stages[i - 1].groups ? ['segmentsChange'] : [], ...(i && (x.groups || s.stages[i - 1].groups) ? { groups: x.groups } : {}), summary: x.summary }))
        : [{ id: 'season', name: 'The season', starts: { type: 'episode', n: 1 }, changes: [], summary: s.missions ? 'A mission nearly every episode.' : s.daily === false ? 'A face-off, then a vote.' : place ? `A daily challenge, then ${place}.` : 'A daily challenge, then a vote.' }],
      finale: { decidedBy: s.finale, summary: s.final ? s.final : s.finale === 'groupWins' ? 'The final challenge: everybody left on the team that wins it has won.' : pairs ? 'The final challenge: the first pair home wins.' : 'The final challenge: the first to finish wins.' },
    },
    segments,
    waysOut: [
      { id: 'eliminated', name: s.outName || (place ? `Lost ${place}` : 'Voted out'), means: 'out', cause: { segment: 'elimination' } },
      { id: 'lastInDaily', name: 'Last in a daily challenge', means: 'out', cause: { segment: 'dailyChallenge' } },
      // A pair's row says one of them had to go and the other went too, and not always which.
      { id: 'pairLeft', name: 'Out when one of the pair had to leave', means: 'out' },
      { id: 'quit', name: 'Quit', means: 'out', cause: 'ownChoice' },
      { id: 'medicallyRemoved', name: 'Medically removed', means: 'out', cause: 'medical' },
      { id: 'disqualified', name: 'Disqualified', means: 'out', cause: 'removed' },
      { id: 'finalist', name: 'Finalist', means: 'finalist', winnerToo: true },
      { id: 'winner', name: 'Winner', means: 'winner' },
    ].filter((w) => (w.id !== 'pairLeft' || pairs || s.pairsWithin || (s.stages || []).some((x) => x.in === 'pairs')) && !(w.id === 'lastInDaily' && s.daily === false) && !(s.missions && ['eliminated', 'lastInDaily'].includes(w.id))),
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
  // What they stand in that week.
  const now = s.stages ? s.stages.filter((x, i) => !i || to(x.at) <= n).pop().in : !s.groups ? 'own' : s.groups.type === 'sides' ? 'sides' : 'pairs';
  const alone = s.alone || (s.within || []).some((x) => to(x) === n);
  const covered = read.cells.some((c) => c.finale ? n === last : to(c.from) <= n && n <= to(c.to));
  // Whose day it was, on a show of teams, is the guide's to say.
  const teamDays = now === 'sides' && !alone;
  const days = teamDays ? (read.days || []).filter((d) => to(d.from) === n) : [];
  const sure = (days.length > 0 && days.every((d) => d.how !== 'split')) || (teamDays && (s.nobody || []).some((x) => to(x) === n));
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
    // Somebody cut on an earlier day of the final got there, and went that night.
    if (read.cut && read.cut.has(name) && to(read.cut.get(name)) === n && n < last) Object.assign(got, { leftTheGame: 'yes', exitMethod: wayOut('finalist') });
    else if (covered) {
      // (On the last night, only somebody a week of the chart still has something about: the final has no daily.)
      if (!end || n !== last || theirs.some((f) => !f.finale && f.key !== 'left' && to(f.n) === n)) {
        // A pair's win is each of theirs, and asked both ways.
        if (!teamDays) yes('dailyChallengeWon', !!is('daily'));
        if (!teamDays) yes('dailyChallengeGroupWon', !!is('daily') && now !== 'own' && !alone);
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

/** The listing's episode each stage of the season begins in, but for the first: { twoTeams: 3 }. */
const startsOf = (key, nights) => Object.fromEntries((SEASONS[key]?.stages || []).slice(1).map((x) => [x.id, nights.to.get(x.at) ?? x.at]));

module.exports = { SEASONS, rulesFor, startsOf, answersFor };
