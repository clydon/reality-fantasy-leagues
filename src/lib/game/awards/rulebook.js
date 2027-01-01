// How an award show's played, written here and asked of nobody (docs/PLAN-award-shows.md, section 3): every one of them is the same night, a list of awards with a winner each, so adding one costs no
// ask for its rules. It's a rulebook of the talk kind (one night, nobody leaves, nobody wins the season), the "awards night" shape (formats/rulebook-shapes.js). Who's nominated isn't in it: that's the
// ceremony's own list (lists.js).
//
// What happens besides is what happens at any of them, films or music: the couch ticks it as it watches. Nothing here leans on knowing a nominee, and nothing says who's ahead.
//
// Plain CommonJS, pure. tests/award-show-kind.test.js.

/** What can happen on the night: [id, label, how it's counted, how often recaps say so]. */
const HAPPENS = [
  ['playedOff', 'The music plays somebody off', 'eachTime', 'patchy'],
  ['winnerNotThere', 'A winner isn’t there', 'eachTime', 'usually'],
  ['winnerCries', 'A winner cries', 'eachTime', 'usually'],
  ['standingOvation', 'The whole room stands up', 'eachTime', 'usually'],
  ['hostTeasesSomebody', 'The host makes a joke about somebody in the room', 'eachTime', 'usually'],
  ['presenterSlips', 'A presenter gets a name wrong', 'eachTime', 'patchy'],
  ['tie', 'An award’s a tie', 'yesNo', 'reliable'],
  ['thanksFamily', 'A winner thanks their mom or dad', 'eachTime', 'patchy'],
  ['speechOnTheWorld', 'A speech is about something going on in the world', 'eachTime', 'usually'],
  ['bleeped', 'Somebody’s bleeped', 'eachTime', 'patchy'],
  ['twoInARow', 'The same film, show or artist wins two in a row', 'yesNo', 'reliable'],
  ['runsLong', 'The show runs past when it’s meant to end', 'yesNo', 'reliable'],
];

/** @param {{ show: string }} o */
const awardsBlocks = ({ show }) => ({
  schema: 1,
  kind: 'talk',
  show,
  tagline: 'One night, and a winner for every award',
  premise: 'Every award has its nominees, named weeks before. On the night each winner is read out, one award at a time, with a host, speeches and performances in between.',
  cast: { unit: 'people', singular: 'nominee', plural: 'nominees', groups: null },
  season: { phases: [], finale: null },
  segments: [
    { id: 'opening', name: 'Opening', summary: 'The host opens the show.', decidedBy: 'nobody', often: 'everyEpisode' },
    { id: 'awards', name: 'Awards', summary: 'The nominees are read out, and then who won.', decidedBy: 'judges', takesPart: 'everyone', decides: 'winner', onTheLine: 'nothing', often: 'everyEpisode', momentsOff: ['awardsWon'] },
  ],
  waysOut: [],
  twists: [],
  customMoments: HAPPENS.map(([id, label, counted, reliability]) => ({ id, label, counted, answeredBy: 'league', reliability })),
});

module.exports = { awardsBlocks };
