// A rulebook's blocks: the one shape the editor edits, research returns and the compiler reads
// (docs/PLAN-rulebooks-implementation.md section 3; the design is docs/PLAN-admin-shows-rulebooks.md). A
// rulebook says what a show is and what can happen in it, in six blocks, each a short list of items with
// fixed answers. Nobody writes a rule: the answers build the moments (rulebook-moments.js), and R2's
// compiler turns those into the engine's FormatData.
//
//   { schema: 1, kind, start?, show?, tagline?, premise?, parts?, derivedFrom?,
//     cast:     { unit, singular, plural, usualSize?, groups: null | { type, singular, change }, partner?: { singular },
//                 properties?: [{ key, name, plural?, values: [..] | null, changes, main?, of? }] },
//               (properties: what else the show itself sorts its people by, in its own words: Below Deck's department
//               and job, The Challenge's veterans and rookies. docs/PLAN-cast-properties.md; the season's cast records
//               each person's values, season_cast.props)
//     season:   { phases: [{ id, name, starts: { type, n? }, changes: [], groups?, summary? }], finale?: { decidedBy, finalists?, summary? } },
//     segments: [{ id, name, summary?, decidedBy, voters?, pickers?, takesPart?, decides?, onTheLine?, often, phase?, from?, until?, momentsOff?,
//                  groupWin?, places?, skippedBy?, picks?, picked?, replaced?, oneMember?, pickedBy?, cuts? }],
//     waysOut:  [{ id, name, means, cause?: { segment } | ownChoice | medical | removed | story, winnerToo? }],
//     twists:   [{ id, type, name, summary?, ...that type's answers (an advantage's cancelled? and onWhom?, a side trip's away?, a secret role's viewersGuess?) }],
//     customMoments: [{ id, label, short?, question?, uses?, during?: { segment } | { twist }, counted, per?, answeredBy, reliability?, exceptWinners?,
//                      who? (a talk show's: 'optional'),
//                      addedFrom? (G1 part 4: a season's added moment, asked from that episode on: formats/added-moments.js),
//                      aiFrom? (a couch's own moment, answeredBy 'league': our AI looks it up from that episode on: own-looks.ts) }],
//       (uses: the key of a question the rulebook already asks, scored instead of asking one of its own:
//       "−0.5 a vote received at the Round Table" on roundTableVotesReceived; docs/PLAN-maker-scoring.md)
//     points:   { [momentId]: number | { exclusive, shared } },   suggested-point overrides
//     momentNotes: { [momentId]: { reliability?, answeredBy?, off?, tags?, short?, fixed? } }, research's rating of a built moment; fixed: true, its points are a person's, and nothing that prices moments by itself moves them;
//               off: a couch's own copy doesn't count it (Make it ours); tags: what it says about someone's place
//               in the game, in place of what its structure says (moment-tags.js; [] for none)
//     research: { searchHint?: ['a line of the research prompt'],
//                 questions?: { [questionKey]: { words?, needsSource?, type?, of?, note?, sentence?, shown? } },
//                 checks?: { [checkId]: { words?, when?, set?, off? } } },
//               how research asks: its own words for a question the rulebook asks (the compiler writes its own
//               otherwise), whether a yes needs a source, and questions it asks besides that score nothing (with a type);
//               how each answer reads to a reviewer (note, sentence and when they're said: research-review.js); and its
//               checks: words, a condition or off for one the compiler makes from the blocks, or one of its own (a
//               condition on one person's answers, and its words; rulebook-compile.js)
//     leftOut:  ['anything that didn't fit, one sentence each'] }
//
// The refinements a show's own rules need (docs/PLAN-start-a-game-gpt.md S1), each optional, absent meaning what it
// always did: a group's win that counts as winning it (groupWin), 2nd and 3rd asked as a place (places), a group
// that wins one segment skipping a vote (skippedBy), the winner scoring as a finalist too (winnerToo), cancelled
// votes asked as a count (cancelled), a side trip that takes someone away from their group (away: exile), and a
// moment the segment's winners can't have (exceptWinners). And what Score it needs (docs/PLAN-casual-backend.md 2.8,
// BACKLOG 275): how many a pick picks (picks: Big Brother's 2 nominees), a pick among those at risk whose saved one is
// replaced (replaced: the Veto meeting), one member of each team doing a segment (oneMember: the Roadblock), whom an
// advantage was played on (onWhom: a U-Turn), which of a talk show's cast a moment was about (who: 'optional'), and whose
// winner picks (pickedBy: the Head of Household nominates; the Veto's winner holds the Veto meeting).
//
// And a season that changes shape as it goes (docs/design-round/every-show.md; The Challenge's: teams, then pairs, then each on their own,
// then a final over days), each optional too:
//   season.phases[].groups   what they're in from that phase on, asked as cast.groups is: null for nobody in one (each on their own), another
//                            kind of group ({ type: 'couples', singular: 'pair', change }), or left out: as they were
//   segments[].takesPart     'drawn': teams made for that one alone and gone after it, so whoever was in the winning one won it
//   segments[].from, .until  the phase a part begins with, and the one it's over by, where it runs through several (one phase is `often`)
//   segments[].cuts          how many it sends home at once (the last two in on the final's first day)
//   segments[].places        with the full order: 'place' asks everybody's, which is recorded and scores nothing of its own
//   cast.partner             the one who's with each of them and isn't playing for themselves (a dancer's pro), by what the show calls them;
//                            who it is, is that person's own (season_cast.bio.partner)
//
// Every answer with fixed choices is an OPT list here, each option [value, label, help]: the editor shows
// the label and help, the research prompt lists the values with the same help, and blocksProblems accepts
// only listed values. Add an option here and it reaches all three. The options and their words come from
// the rulebook mockup (the plan's link) and the site mock's rulebook.js, which decided on 2026-10-24: four
// kinds of show, inferred and never asked first; a series has two starting points (reality, scripted); a
// sport is a full kind whose parts can say Race or Event.
//
// Item ids are camelCase, made once from the name (camelId) and never changed on rename: edits,
// momentsOff, points and `during` refer to them. Plain CommonJS with no dependencies outside formats/,
// browser-safe, like everything here.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { camelId } = require('./proposal.js');
const { tagsProblem } = require('./moment-tags.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const SCHEMA_VERSION = 1;

// ---------- the choices ----------

const OPT = {
  kind: [
    ['competition', 'A competition', 'People get knocked out until someone wins.'],
    ['series', 'A series', "The same cast every week, and nobody's playing to win."],
    ['talk', 'Talk, variety or awards', 'A host, guests and bits. Nobody leaves and nobody wins.'],
    ['sport', 'A sport or live event', 'Athletes or teams compete, and results come in as it happens.'],
  ],
  // A series' starting point: it changes only defaults and words, never the blocks or the games.
  start: [
    ['reality', 'Reality', 'Real people, filmed as it happens: Below Deck, Real Housewives.'],
    ['scripted', 'Scripted', 'A story with characters: Scrubs, Harry Potter, Pluribus.'],
  ],
  unit: [
    ['people', 'People', 'One person each.'],
    ['pairs', 'Pairs', 'Two people who play as one, like a celebrity and a pro.'],
    ['panel', 'A panel', 'They judge or invest rather than compete, like the Sharks.'],
  ],
  // 'none' is how the editor offers "No"; the data says it as groups: null.
  groupType: [
    ['none', 'No', ''],
    ['sides', 'Yes, into sides', 'Tribes, teams, houses, departments.'],
    ['couples', 'Yes, into couples', 'Pairs that form and break up.'],
    ['coachTeams', "Yes, into coaches' teams", 'Each coach or mentor picks their own.'],
  ],
  groupChange: [
    ['never', 'Never', ''],
    ['atPhases', 'At set points', 'A swap, the merge. You set when, under The season.'],
    ['often', 'All the time', 'Every recoupling or draft.'],
  ],
  // Whether a cast property's value can change during the season (a firing, a promotion, a swap).
  propertyChanges: [
    ['never', 'Never', ''],
    ['sometimes', 'Sometimes', 'A firing, a promotion, a swap. Research asks about it each episode.'],
  ],
  startType: [
    ['episode', 'At an episode', ''],
    ['remaining', 'When this many are left', ''],
    ['announced', 'When the show says so', "Research flags the episode it happens and someone confirms it. It's never guessed."],
  ],
  changes: [
    ['groupsEnd', 'Groups end', ''],
    ['groupsReshuffle', 'Groups are reshuffled', ''],
    ['juryStarts', 'A jury starts', ''],
    ['viewersVote', 'Viewers start voting', ''],
    ['arrivals', 'New people arrive', ''],
    ['segmentsChange', 'Different segments run', "Set which, on each segment's How often."],
  ],
  finale: [
    ['juryVote', 'A jury votes', ''],
    ['judges', 'Judges decide', ''],
    ['viewersVote', 'Viewers vote', ''],
    ['castVote', 'The cast votes', ''],
    ['lastStanding', 'Last one standing', ''],
    ['firstToFinish', 'First to the finish', ''],
    ['mostPoints', 'Most points', ''],
    ['groupWins', 'A group wins', 'Everyone in it scores.'],
    ['nobody', 'Nobody wins', 'The season just ends.'],
  ],
  decidedBy: [
    ['result', 'The result', 'A race, a test, a game. Whoever does best wins.'],
    ['judges', 'Judges', 'A panel rates them: best, worst, or a score.'],
    ['vote', 'A vote', 'The cast, viewers or a jury vote.'],
    ['pick', 'Someone picks', 'One person or side chooses: roses, nominations, chair turns.'],
    ['headToHead', 'Head to head', "Two face off. One stays, one doesn't."],
    ['nobody', 'Nobody', "A regular part of the show. Nothing's decided; what happens in it can score."],
  ],
  voters: [
    ['cast', 'The cast', ''],
    ['viewers', 'Viewers', ''],
    ['jury', 'A jury', "People already out, like Survivor's jury."],
    ['judges', 'The judges', ''],
    ['secretGroup', 'A secret group', 'Only people with a secret role, like the Traitors.'],
  ],
  // What being picked means, where the pick sends someone home: the one thing "someone picks, someone goes home" can't say.
  picked: [
    ['leaves', 'They go home', 'Whoever is picked is out: a murder, a firing.'],
    ['stays', 'They stay', 'Whoever is picked is safe, and the rest are at risk: a rose, a place on the team.'],
  ],
  pickers: [
    ['onePerson', 'One person', 'The lead, the Head of Household, a coach.'],
    ['eachPerson', 'Each of them', 'Everyone picks someone.'],
    ['panel', 'A panel', ''],
  ],
  takesPart: [
    ['everyone', 'Everyone', ''],
    ['groups', 'Groups', ''],
    ['groupsThenEach', 'Groups, then each person', 'In groups at first, on their own after a phase like the merge.'],
    ['atRisk', 'Only those at risk', ''],
    ['drawn', 'Teams drawn for it', 'Made for this one alone and gone after it. Everyone in the winning team won it.'],
  ],
  decides: [
    ['winner', 'Who wins', ''],
    ['topThree', 'The top three', ''],
    ['bestAndWorst', 'Best and worst', ''],
    ['fullOrder', 'The full order', 'First to last, like a race.'],
    ['score', 'A score', 'Points, money, time, days lasted.'],
  ],
  onTheLine: [
    ['nothing', 'Nothing', ''],
    ['reward', 'A reward', ''],
    ['advantage', 'An advantage', ''],
    ['safety', 'Safety', "The winner can't go home this episode."],
    ['atRisk', 'Puts someone at risk', ''],
    ['goingHome', 'Sends someone home', 'Who goes is a way out; set it under Ways out.'],
    ['points', 'Points in the standings', "The show's own points or standings, like championship points."],
  ],
  often: [
    ['everyEpisode', 'Every episode', ''],
    ['someEpisodes', 'Some episodes', ''],
    ['onePhase', 'Only in one phase', ''],
  ],
  // How often a moment, or a way out, comes up: the show's own habit, never whether it's coming in a given episode.
  happens: [
    ['everyEpisode', 'Every episode', 'A usual episode has it at least once, to somebody. One without it is the exception.'],
    ['someEpisodes', 'Some episodes', 'It comes round again, but plenty of episodes go by without it.'],
    ['onceASeason', 'Once a season', 'It happens at one point in the season and not again (the opening, the finale, a one-off).'],
  ],
  // When groups take part in a segment someone wins.
  groupWin: [
    ['own', 'A moment of its own', "Winning as a group scores apart from winning alone."],
    ['won', 'Counts as winning it', 'Everyone in the winning group won it: one moment, alone or as a group.'],
  ],
  // How 2nd and 3rd are known, for a segment that decides the top three; with the full order, whether everybody's place is asked.
  places: [
    ['each', 'One question each', 'Came 2nd? Came 3rd? Each asked yes or no.'],
    ['place', 'Their finishing place', 'One number for each person, 2 for the runner-up and 3 for third, only when a source gives the order.'],
  ],
  means: [
    ['out', "They're out", ''],
    ['finalist', 'They reached the end', 'A finalist or runner-up.'],
    ['winner', 'They won', ''],
    ['ending', 'An ending', 'For shows without one winner: Married, Finished the season.'],
    ['outForOne', 'Out for this one only', 'Did not finish, sat out: they miss this race or event and are back for the next.'],
  ],
  // The fixed causes; a way out can also be caused by one of the rulebook's segments ({ segment: id }).
  cause: [
    ['ownChoice', 'Their own choice', ''],
    ['medical', 'Medical', ''],
    ['removed', 'Removed by the show', ''],
    ['story', 'The story', 'For scripted shows: written out, killed off.'],
  ],
  twistType: [
    ['secretRole', 'A secret role', 'Traitors, the Mole, a catfish.'],
    ['advantage', 'An advantage', 'Idols, Head of Household, a Golden Buzzer, an Express Pass.'],
    ['comeback', 'Comebacks and arrivals', 'Last Chance Kitchen, Redemption Island, bombshells, new hires.'],
    ['sideTrip', 'A side trip', 'Journeys, Exile Island, Casa Amor.'],
  ],
  revealed: [
    ['whenTheyLeave', 'When they leave', ''],
    ['atFinale', 'At the finale', ''],
    ['never', 'Viewers know; the cast never finds out', ''],
  ],
  canSwitch: [
    ['never', 'No', ''],
    ['recruited', 'Yes, they can be recruited', ''],
  ],
  gotBy: [
    ['found', 'They find it', ''],
    ['wonAt', 'They win it in a segment', ''],
    ['given', 'Someone gives it to them', ''],
    ['chosenByShow', 'The show hands it out', ''],
  ],
  does: [
    ['keepsSafe', 'Keeps them safe', ''],
    ['cancelsVotes', 'Cancels votes', ''],
    ['savesSomeone', 'Saves someone else', ''],
    ['hurtsSomeone', 'Hurts someone else', ''],
    ['extraVote', 'An extra vote', ''],
    ['skipsATask', 'Skips a task', ''],
  ],
  lasts: [
    ['untilPlayed', "Until it's played", ''],
    ['oneUse', 'One use', ''],
    ['oneEpisode', 'One episode', ''],
  ],
  // How cancelled votes are known, for an advantage that cancels them.
  cancelled: [
    ['yesNo', 'Did it cancel votes?', "Asked yes or no, so whether it saved anybody can't be told."],
    ['count', 'How many votes it cancelled', 'A number, for whoever played one. With the votes, it tells whether somebody was saved.'],
  ],
  comebackWho: [
    ['peopleWhoLeft', 'People who left', ''],
    ['newPeople', 'New people', ''],
  ],
  comebackHow: [
    ['winHeadToHead', 'They win their way back', ''],
    ['viewersVote', 'Viewers vote them back', ''],
    ['theShow', 'The show brings them in', ''],
  ],
  tripWho: [
    ['chosen', 'Someone chooses them', ''],
    ['random', 'Random', ''],
    ['won', 'They win it', ''],
  ],
  canGet: [
    ['advantage', 'An advantage', ''],
    ['disadvantage', 'A disadvantage, like losing their vote', ''],
    ['nothing', 'Nothing', ''],
  ],
  // Whether a side trip takes someone away from their group while they stay in the game.
  away: [
    ['no', 'No, they come back', ''],
    ['yes', 'Yes, for a while', "Like Exile Island: still in the game, away from their group. It's recorded on the episode they're sent, and scores from that."],
  ],
  counted: [
    ['yesNo', 'Once an episode', 'Did it happen? Yes or no.'],
    ['eachTime', 'Each time it happens', ''],
    ['perUnit', 'Per amount', 'Each $1,000, each point, each day.'],
  ],
  // Per amount: how much one unit is. Research answers the raw amount; the engine divides by this before it scores (a tip
  // share of $2,083 at +1 per $1,000 is 2.08, not 2,083: the user, 2026-11-05).
  per: [
    ['1', 'Each one', 'Each point, each day, each dollar.'],
    ['10', 'Each 10', ''],
    ['100', 'Each 100', ''],
    ['1000', 'Each 1,000', 'Each $1,000.'],
  ],
  // A talk show's moment that can be about one of the cast (which cast member broke character): research says who, if one.
  who: [
    ['optional', 'Who it was, if one of the cast', "Research also says which of the cast it was, when it was one. The night scores it either way."],
  ],
  answeredBy: [
    ['research', 'Research', 'Answered the morning after, from recaps.'],
    ['league', 'The league', "For things recaps won't mention. Someone in the league says when it happens."],
  ],
  reliability: [
    ['reliable', 'Reliably', ''],
    ['usually', 'Usually', ''],
    ['patchy', 'Patchily', 'Recaps often skip it. Better answered by the league.'],
  ],
};

const valuesOf = (key) => (OPT[key] || []).map((o) => o[0]);
// A research block's question asked besides (not an answer the editor or the research prompt offers): its kind of answer,
// and whether it's about each person or the episode.
const QUESTION_TYPES = ['answer', 'string', 'integer'];
const QUESTION_OF = ['person', 'episode'];
const optionOf = (key, value) => (OPT[key] || []).find((o) => o[0] === value) || null;
/** The label people see for a stored value ("goingHome" -> "Sends someone home"); the value itself if unknown. */
function labelOf(key, value) {
  const o = optionOf(key, value);
  return o ? o[1] : value == null ? '' : String(value);
}
/** An option's help text, '' when it has none. */
function helpOf(key, value) {
  const o = optionOf(key, value);
  return o ? o[2] : '';
}

// ---------- the kinds of show ----------

// What each kind calls the six blocks (null: the kind hides that block), the word for one part of the
// season (a sport's race or event), where results come from by default, and which season games fit.
const BLOCKS = ['cast', 'season', 'segments', 'waysOut', 'twists', 'points'];
const KINDS = {
  competition: {
    like: 'Survivor, The Amazing Race, Bake Off',
    labels: { cast: "Who's playing", season: 'The season', segments: 'Each episode', waysOut: 'Ways out', twists: 'Twists', points: 'What scores' },
    part: ['episode', 'episodes'],
    results: 'Who went home minutes after the episode, everything else from ChatGPT that night.',
    games: ['survivalPool', 'weeklyLineup', 'outlast'],
  },
  series: {
    like: 'Below Deck, Real Housewives, Pluribus',
    labels: { cast: 'The cast', season: 'The season', segments: 'Each episode', waysOut: 'Comings and goings', twists: 'Twists', points: 'What scores' },
    part: ['episode', 'episodes'],
    results: 'ChatGPT the morning after, and the couch answers anything it misses.',
    games: ['weeklyLineup'],
  },
  talk: {
    like: 'Saturday Night Live, late-night shows, the Oscars',
    labels: { cast: 'Regulars', season: 'The season', segments: 'Each show', waysOut: null, twists: null, points: 'Moments' },
    part: ['episode', 'episodes'],
    results: 'The couch says what happened as it watches; ChatGPT checks the next morning.',
    games: ['weeklyBingo', 'weeklyCalls'],
  },
  sport: {
    like: 'Formula 1, the Olympics, a tournament',
    labels: { cast: "Who's competing", season: 'The schedule', segments: 'Each event', waysOut: 'Withdrawals', twists: null, points: 'What scores' },
    part: ['event', 'events'],
    results: 'Results minutes after the finish, from ChatGPT.',
    games: ['weeklyLineup', 'survivalPool'],
  },
};
for (const [k, v] of Object.entries(KINDS)) Object.assign(v, { name: labelOf('kind', k), blurb: helpOf('kind', k) });

// The season games, by the keys KINDS.games uses (src/lib/server/league-season.ts names the leagues' types).
const GAME_LABELS = { survivalPool: 'Survival Pool', weeklyLineup: 'Weekly Lineup', outlast: 'Outlast', weeklyBingo: 'Weekly Bingo', weeklyCalls: 'Weekly Calls' };

// A segment's plate tag: never a noun to choose, the answer to "Who decides it?".
const DECIDED_TAG = { result: 'Contest', judges: 'Judged', vote: 'Vote', pick: 'Pick', headToHead: 'Head to head', nobody: 'No contest' };

// The editor's questions, word for word (the design plan's "Every question, and its answers").
const QUESTIONS = {
  kind: { kind: 'What kind of show is it?', start: 'Where does it start from?' },
  cast: {
    unit: "Who's in the cast?", singular: 'One of them is called', plural: 'More than one', usualSize: 'How many, usually?',
    groups: 'Are they split into groups?', groupSingular: 'One group is called', groupChange: 'Do the groups change?',
    properties: 'What else does the show sort them by?', propertyName: "What's it called?", propertyValues: 'What can it be?',
    propertyFree: "Anything, in the show's words (a job title)", propertyChanges: 'Does it change during the season?',
    propertyMain: 'Shown under their name', propertyOf: 'It sits inside',
    partner: "Is someone with each of them who isn't playing for themselves?", partnerSingular: 'What are they called?',
  },
  phase: {
    name: "What's it called?", starts: 'When does it start?', episode: 'Which episode?', remaining: 'How many are left?', changes: 'What changes?', summary: 'In a sentence',
    groups: 'What are they in from then?', groupSingular: 'One is called',
  },
  finale: { decidedBy: 'How is it decided?', finalists: 'How many reach it?', summary: 'In a sentence' },
  segment: {
    name: "What's it called?", summary: 'In a sentence', decidedBy: 'Who decides it?', voters: 'Who votes?', pickers: 'Who picks?',
    takesPart: 'Who takes part?', decides: 'What does it decide?', onTheLine: "What's on the line?", often: 'How often?', phase: 'Which phase?',
    moments: 'What it scores', addMoment: 'Add a moment to it',
    groupWin: 'When a group wins it', places: 'How are 2nd and 3rd known?', skippedBy: 'Does a winning group skip it?',
    picks: 'How many does it pick?', picked: 'Being picked means', replaced: "Is whoever's saved replaced?", oneMember: 'Does one member of each team do it?',
    pickedBy: 'Whose winner picks?', from: 'Which phase does it start with?', until: 'Which phase is it over by?', cuts: 'How many does it send home?',
  },
  wayOut: { name: "What's it called?", means: 'What does it mean?', cause: 'What causes it?', points: 'Suggested points', winnerToo: 'Does the winner get it too?' },
  twist: {
    type: 'What kind of twist?', name: "What's it called?", summary: 'In a sentence',
    roles: 'What are the roles?', revealed: 'When is it revealed?', canSwitch: 'Can someone switch?',
    oneIsCalled: "What's one called?", place: 'Where do they wait? (blank if they go home)', gotBy: 'How do they get it?', wonAt: 'Which segment?', does: 'What does it do?', lasts: 'How long does it last?',
    comebackWho: 'Who comes in?', comebackHow: 'How?', tripWho: 'Who goes?', canGet: 'What can they come back with?',
    cancelled: 'How are cancelled votes known?', away: 'Does it take them away from their group?', onWhom: 'Is it known whom it was played on?', viewersGuess: 'Do viewers have to guess who it is too?',
  },
  moment: {
    label: 'What happens?', during: 'Where does it happen?', counted: 'How is it counted?', answeredBy: 'Who answers it?',
    reliability: 'How reliably do recaps report it?', points: 'Suggested points', exceptWinners: 'Leave out whoever won it?', per: 'Per how much?',
    who: 'Can it be about one of the cast?',
  },
};

// Each twist type's own answers: field -> the OPT list it takes, and whether it's a list of them.
const TWIST_FIELDS = {
  secretRole: { revealed: 'revealed', canSwitch: 'canSwitch' },
  advantage: { gotBy: 'gotBy', does: ['does'], lasts: 'lasts' },
  comeback: { who: 'comebackWho', how: 'comebackHow' },
  sideTrip: { who: 'tripWho', canGet: ['canGet'] },
};

// ---------- small helpers the other rulebook modules share ----------

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const ID = /^[a-z][A-Za-z0-9]*$/;
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const list = (v) => (Array.isArray(v) ? v : []);
const kindOf = (blocks) => (KINDS[blocks && blocks.kind] ? blocks.kind : 'competition');

/** The kinds of groups a season has, in the order it has them: what they start in, then each phase's of its own ({ type, singular, change }). */
function groupKinds(blocks) {
  const b = blocks || {};
  return [b.cast && b.cast.groups, ...list(b.season && b.season.phases).map((p) => p && p.groups)].filter(isObj);
}
/** Whether groups take part in segment `s` and it's decided by a result: it builds a group's win ("Tribe won the Immunity challenge"). */
function hasGroupWin(s, blocks) {
  return groupKinds(blocks).length > 0 && !!s && ['result', 'judges', 'headToHead'].includes(s.decidedBy) && ['groups', 'groupsThenEach'].includes(s.takesPart);
}
/** Whether segment `s` has a winner: it builds "Won the <segment>". */
function winsOf(s) {
  return !!s && ['result', 'judges', 'headToHead'].includes(s.decidedBy) && ['winner', 'topThree', 'bestAndWorst'].includes(s.decides);
}

/** "castaway" -> "castaways", "celebrity" -> "celebrities", "crew member" -> "crew members". */
function pluralOf(word) {
  const w = String(word || '');
  if (/[^aeiou]y$/i.test(w)) return `${w.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/i.test(w)) return `${w}es`;
  return `${w}s`;
}

/**
 * What one part of the season is called: { singular, plural } ("episode", or a sport's "race"). Only a sport is watched by something else: any other
 * show is watched an episode at a time, whatever goes on in one (The Amazing Race's leg, which its rundown's heading still says: "Each leg").
 */
function partWord(blocks) {
  const p = blocks && kindOf(blocks) === 'sport' ? blocks.parts : null;
  const [s, pl] = KINDS[kindOf(blocks)].part;
  return { singular: (p && isText(p.singular) && p.singular.trim().toLowerCase()) || s, plural: (p && isText(p.plural) && p.plural.trim().toLowerCase()) || pl };
}

/** A block's heading for this rulebook's kind ("Each episode", a sport's "Each event"), or null when the kind hides it. */
function blockLabel(blocks, block) {
  const label = KINDS[kindOf(blocks)].labels[block];
  if (label === undefined) return null;
  // The rundown's heading can be the show's own ("Each leg", "Each race weekend").
  if (block === 'segments' && label && blocks && blocks.parts && isText(blocks.parts.label)) return blocks.parts.label.trim();
  return label;
}

/** The choices for a question that depend on the rulebook itself, as [value, label, help]. */
function optionsFor(key, blocks) {
  const segs = list(blocks && blocks.segments);
  const phases = list(blocks && blocks.season && blocks.season.phases);
  // Where a part that runs through several phases begins, and the one it's over by: never the season's first, which everything begins with.
  if (key === 'from' || key === 'until') return phases.slice(1).map((p) => [p.id, p.name, '']);
  if (key === 'phase') return [...phases.map((p) => [p.id, p.name, '']), ['finale', 'The finale', '']];
  if (key === 'cause') return [...segs.filter((s) => s.decidedBy !== 'nobody').map((s) => [s.id, s.name, '']), ...OPT.cause];
  if (key === 'wonAt') return segs.filter((s) => s.decidedBy !== 'nobody').map((s) => [s.id, s.name, '']);
  if (key === 'skippedBy') {
    const group = (groupKinds(blocks)[0] || {}).singular || 'group';
    return segs.filter((s) => hasGroupWin(s, blocks)).map((s) => [s.id, `The ${group} that wins ${s.name}`, '']);
  }
  // Whoever picks: the winner of one of the segments (the Head of Household nominates).
  if (key === 'pickedBy') return segs.filter((s) => winsOf(s)).map((s) => [s.id, `Whoever wins ${s.name}`, '']);
  if (key === 'during') return [['anywhere', 'Anywhere', ''], ...segs.map((s) => [s.id, s.name, '']), ...list(blocks && blocks.twists).map((t) => [t.id, t.name, ''])];
  return OPT[key] || [];
}

// ---------- cast properties ----------

// What a property may never be (docs/PLAN-cast-properties.md, decided item 1): only what the show itself bills or splits by,
// never anything about who someone is beneath that. Matched on a property's key and name, as words.
const NOT_A_PROPERTY = [
  [/\b(ethnic\w*|race|racial|nationality|heritage|ancestry)\b/i, 'ethnicity'],
  [/\b(religio\w*|faith|church)\b/i, 'religion'],
  [/\b(sexual\w*|orientation|lgbt\w*|queer)\b/i, 'sexuality'],
  [/\b(health|medical|disabilit\w*|illness|condition)\b/i, 'health'],
  [/\b(age|ages|age ?band|age ?group|generation)\b/i, 'age'],
];
// The keys a property can't take: the groups (tribes have their own question) and a sport's position (from its roster).
const RESERVED_PROPERTY_KEYS = ['group', 'groups', 'tribe', 'position'];
// A value that only says nobody knows: left empty instead.
const NOT_STATED = ['not stated', 'unknown', 'n/a', 'none'];

/** What a property's key or name says it is that a property may never be ("ethnicity"), or null. */
function forbiddenPropertyKind(prop) {
  if (!isObj(prop)) return null;
  const words = [prop.key, prop.name, prop.plural]
    .filter((x) => typeof x === 'string')
    .map((x) => x.replace(/([a-z])([A-Z])/g, '$1 $2'))
    .join(' ');
  const hit = NOT_A_PROPERTY.find(([re]) => re.test(words));
  return hit ? hit[1] : null;
}

/** A rulebook's cast properties ([] for none), as written. */
function castProperties(blocks) {
  return list(blocks && blocks.cast && blocks.cast.properties).filter((p) => isObj(p) && isText(p.key));
}

// Gender, for every show (the user, 2026-11-16, replacing decided item 1's "only where the show splits by it"): asked of every
// cast as the show bills it, else the research's inference from name and photo (props.genderFrom says which: billed, inferred,
// or desk once the desk sets it), and fixed on the desk. Every season has it without its rulebook declaring it.
// Nonbinary flexes (the user, 2026-11-16): by default it counts as a man or a woman, whichever a rule or a filter asks for, "so
// any argument becomes internal and faith based rather than semantics". A game can still choose otherwise (chunk 4).
const GENDER_PROPERTY = { key: 'gender', name: 'Gender', plural: 'Genders', values: ['Man', 'Woman', 'Nonbinary'], changes: 'never', flex: { Nonbinary: ['Man', 'Woman'] }, plurals: { Man: 'Men', Woman: 'Women', Nonbinary: 'Nonbinary' } };

/** Whether someone whose value is `has` counts as `wanted` for a property: the same value, or one that flexes to it. */
function propertyMatches(prop, has, wanted) {
  if (!has) return false;
  if (has === wanted) return true;
  const f = isObj(prop) && isObj(prop.flex) ? prop.flex[has] : null;
  return Array.isArray(f) && f.includes(wanted);
}

/** A season's properties: its rulebook's, then Gender unless the rulebook has its own. */
function withGender(props) {
  const list_ = Array.isArray(props) ? props : [];
  return list_.some((p) => p && p.key === 'gender') ? list_ : [...list_, { ...GENDER_PROPERTY, values: [...GENDER_PROPERTY.values], flex: { Nonbinary: ['Man', 'Woman'] }, plurals: { ...GENDER_PROPERTY.plurals } }];
}

/** The property shown under a person's name: the one marked main, else the first; null with none. */
function mainProperty(blocks) {
  const props = castProperties(blocks);
  return props.find((p) => p.main === true) || props[0] || null;
}

/** A property's plural ("Departments"): its own, else made from its name. */
function propertyPlural(prop) {
  return (isObj(prop) && isText(prop.plural) && prop.plural.trim()) || cap(pluralOf(isObj(prop) && isText(prop.name) ? prop.name.trim() : ''));
}

/** Why a cast block's properties aren't usable, each through `add(at, message)` as blocksProblems says them. */
function propertiesProblems(cast, blocks, add) {
  if (cast.properties === undefined) return;
  if (!Array.isArray(cast.properties)) return add('cast.properties', "Who's playing: what else they're sorted by should be a list");
  const oneOf = (at, name, key, value, what) => {
    if (!valuesOf(key).includes(value)) add(at, `${name}: ${what} isn't one of the choices`);
  };
  const byKey = new Map();
  for (const prop of cast.properties) if (isObj(prop) && isText(prop.key) && !byKey.has(prop.key)) byKey.set(prop.key, prop);
  const roles = new Set(
    list(blocks.twists)
      .filter((t) => isObj(t) && t.type === 'secretRole')
      .flatMap((t) => list(t.roles))
      .map((r) => String(r).trim().toLowerCase())
  );
  const groupWord = isObj(cast.groups) && isText(cast.groups.singular) ? cast.groups.singular.trim().toLowerCase() : null;
  const seen = new Set();
  let mains = 0;
  for (const [i, prop] of cast.properties.entries()) {
    if (!isObj(prop)) { add(`cast.properties[${i}]`, "Who's playing: a property is empty"); continue; }
    const at = `cast.properties[${isText(prop.key) ? prop.key : i}]`;
    const name = isText(prop.name) ? prop.name.trim() : 'A property';
    if (!isText(prop.key) || !ID.test(prop.key)) add(`${at}.key`, `${name}: its key should be camelCase letters and digits`);
    else if (seen.has(prop.key)) add(`${at}.key`, `${name}: another property already has the key "${prop.key}"`);
    else if (RESERVED_PROPERTY_KEYS.includes(prop.key)) {
      add(`${at}.key`, `${name}: "${prop.key}" is ${prop.key === 'position' ? "a sport's position, which comes from its roster" : 'the groups, which have their own question'}`);
    }
    seen.add(prop.key);
    if (!isText(prop.name)) add(`${at}.name`, 'A property has no name');
    if (prop.plural !== undefined && !isText(prop.plural)) add(`${at}.plural`, `${name}: what more than one are called should be text`);
    const forbidden = forbiddenPropertyKind(prop);
    if (forbidden) add(at, `${name}: a property is only what the show itself bills or splits by, never ${forbidden}`);
    if (groupWord && isText(prop.name) && prop.name.trim().toLowerCase() === groupWord) add(at, `${name}: that's the groups, which have their own question`);
    if (prop.values !== null) {
      if (!Array.isArray(prop.values)) add(`${at}.values`, `${name}: what it can be should be a list, or null for anything`);
      else {
        if (prop.values.length < 2) add(`${at}.values`, `${name}: what it can be needs at least two values, or null for anything`);
        if (!prop.values.every(isText)) add(`${at}.values`, `${name}: each value should be text`);
        const lower = prop.values.filter(isText).map((v) => v.trim().toLowerCase());
        if (new Set(lower).size !== lower.length) add(`${at}.values`, `${name}: a value is listed twice`);
        if (lower.some((v) => roles.has(v))) add(`${at}.values`, `${name}: a secret role is a twist, never a property`);
        if (lower.some((v) => NOT_STATED.includes(v))) add(`${at}.values`, `${name}: "not stated" isn't a value; it's left empty`);
      }
    }
    oneOf(`${at}.changes`, name, 'propertyChanges', prop.changes, 'whether it changes');
    if (prop.main !== undefined) {
      if (prop.main !== true) add(`${at}.main`, `${name}: shown under their name should be true, or left out`);
      else mains++;
    }
    // A value that counts as others too (Nonbinary as a man or a woman): each of its values' others, all listed values.
    if (prop.flex !== undefined) {
      const vals = Array.isArray(prop.values) ? prop.values : [];
      const ok = isObj(prop.flex) && Object.entries(prop.flex).every(([v, to]) => vals.includes(v) && Array.isArray(to) && to.every((x) => vals.includes(x) && x !== v));
      if (!ok) add(`${at}.flex`, `${name}: a value that counts as others should name only its listed values`);
    }
    if (prop.of !== undefined) {
      const parent = byKey.get(prop.of);
      if (!parent || parent === prop) add(`${at}.of`, `${name}: what it sits inside isn't another of the properties`);
      else if (!Array.isArray(parent.values)) add(`${at}.of`, `${name}: what it sits inside should have its own values`);
      else if (parent.of !== undefined) add(`${at}.of`, `${name}: it can only sit inside a property that sits inside nothing`);
    }
  }
  if (mains > 1) add('cast.properties', "Who's playing: only one property can be shown under their name");
}

// ---------- validation ----------

const loc = (block, item, field) => `${block}${item ? `[${item}]` : ''}${field ? `.${field}` : ''}`;

/**
 * Why these blocks aren't a usable rulebook: [] when they are. Each problem is { at, message }: `at` names
 * the row and field ("segments[tribalCouncil].voters") so a review can put it on its row, and the message is
 * plain ("Tribal Council: who votes isn't one of the choices"). Only listed values pass; each answer is
 * asked for only where it applies; ids are unique camelCase; every reference resolves.
 */
function blocksProblems(blocks) {
  const p = [];
  const add = (at, message) => p.push({ at, message });
  if (!isObj(blocks)) return [{ at: 'rulebook', message: "It isn't a rulebook" }];
  const oneOf = (at, name, key, value, what) => {
    if (!valuesOf(key).includes(value)) add(at, `${name}: ${what} isn't one of the choices`);
  };
  const someOf = (at, name, key, value, what) => {
    if (!Array.isArray(value)) return add(at, `${name}: ${what} should be a list`);
    for (const v of value) if (!valuesOf(key).includes(v)) add(at, `${name}: ${what} has "${v}", which isn't one of the choices`);
  };

  if (blocks.schema !== SCHEMA_VERSION) add('schema', `The rulebook's schema should be ${SCHEMA_VERSION}`);
  oneOf('kind', 'The rulebook', 'kind', blocks.kind, 'the kind of show');
  if (blocks.kind === 'series') oneOf('start', 'The rulebook', 'start', blocks.start, 'where a series starts from');
  else if (blocks.start !== undefined) add('start', 'Only a series has a starting point');
  for (const f of ['show', 'tagline', 'premise', 'derivedFrom']) if (blocks[f] !== undefined && typeof blocks[f] !== 'string') add(f, `The rulebook: ${f} should be text`);
  if (blocks.parts !== undefined) {
    if (!isObj(blocks.parts) || !isText(blocks.parts.singular) || !isText(blocks.parts.plural)) add('parts', 'What one part is called needs a word for one and for more than one');
    else if (blocks.parts.label !== undefined && !isText(blocks.parts.label)) add('parts.label', "The rundown's heading should be text");
  }

  // Ids: unique across every item, camelCase. Moments made from them stay unique that way.
  const ids = new Map();
  const claim = (id, at, name) => {
    if (!isText(id) || !ID.test(id)) return add(`${at}.id`, `${name || 'An item'}: its id should be camelCase letters and digits`);
    if (ids.has(id)) add(`${at}.id`, `${name || id}: another item already has the id "${id}"`);
    else ids.set(id, at);
  };

  // What they're split into: the season's, or a phase's of its own.
  const groupsOk = (at, name, g) => {
    if (g === null || g === undefined) return;
    if (!isObj(g)) return add(at, `${name}: the groups aren't filled in`);
    if (g.type === 'none' || !valuesOf('groupType').includes(g.type)) add(`${at}.type`, `${name}: what they're split into isn't one of the choices`);
    if (!isText(g.singular)) add(`${at}.singular`, `${name}: what one group is called is missing`);
    oneOf(`${at}.change`, name, 'groupChange', g.change, 'whether the groups change');
  };

  // 1. Who's playing.
  const cast = blocks.cast;
  if (!isObj(cast)) add('cast', "Who's playing isn't filled in");
  else {
    oneOf('cast.unit', "Who's playing", 'unit', cast.unit, "who's in the cast");
    if (!isText(cast.singular)) add('cast.singular', "Who's playing: what one of them is called is missing");
    if (!isText(cast.plural)) add('cast.plural', "Who's playing: what more than one are called is missing");
    if (cast.usualSize !== undefined && !(Number.isInteger(cast.usualSize) && cast.usualSize >= 0)) add('cast.usualSize', "Who's playing: how many should be a whole number");
    groupsOk('cast.groups', "Who's playing", cast.groups);
    if (cast.partner !== undefined) {
      if (!isObj(cast.partner) || !isText(cast.partner.singular)) add('cast.partner', "Who's playing: what the one who's with each of them is called is missing");
      else if (cast.unit === 'pairs') add('cast.partner', "Who's playing: a partner who isn't playing for themselves doesn't go with two people who play as one");
    }
    propertiesProblems(cast, blocks, add);
  }

  // 2. The season: phases, then the finale.
  const season = isObj(blocks.season) ? blocks.season : null;
  if (!season) add('season', "The season isn't filled in");
  const phases = list(season && season.phases);
  if (season && !Array.isArray(season.phases)) add('season.phases', 'The season: the phases should be a list');
  const phaseIds = new Set();
  for (const [i, ph] of phases.entries()) {
    const at = loc('season.phases', isObj(ph) && ph.id ? ph.id : String(i));
    if (!isObj(ph)) { add(at, 'A phase is empty'); continue; }
    const name = isText(ph.name) ? ph.name : 'A phase';
    claim(ph.id, at, name);
    phaseIds.add(ph.id);
    if (!isText(ph.name)) add(`${at}.name`, 'A phase has no name');
    if (!isObj(ph.starts)) add(`${at}.starts`, `${name}: when it starts isn't set`);
    else {
      oneOf(`${at}.starts.type`, name, 'startType', ph.starts.type, 'when it starts');
      const needsN = ph.starts.type === 'episode' || ph.starts.type === 'remaining';
      if (needsN && !(Number.isInteger(ph.starts.n) && ph.starts.n >= 1)) add(`${at}.starts.n`, `${name}: ${ph.starts.type === 'episode' ? 'which episode' : 'how many are left'} should be a whole number from 1`);
      if (!needsN && ph.starts.n !== undefined) add(`${at}.starts.n`, `${name}: a number only goes with "at an episode" or "when this many are left"`);
    }
    if (ph.changes !== undefined) someOf(`${at}.changes`, name, 'changes', ph.changes, 'what changes');
    if (ph.groups !== undefined) {
      groupsOk(`${at}.groups`, name, ph.groups);
      if (isObj(ph.groups) && list(ph.changes).includes('groupsEnd')) add(`${at}.groups`, `${name}: the groups can't both end and be a new kind`);
    }
    if (ph.summary !== undefined && typeof ph.summary !== 'string') add(`${at}.summary`, `${name}: the sentence should be text`);
  }
  const finale = season && season.finale;
  if (finale !== undefined && finale !== null) {
    if (!isObj(finale)) add('season.finale', "The finale isn't filled in");
    else {
      oneOf('season.finale.decidedBy', 'The finale', 'finale', finale.decidedBy, 'how it is decided');
      if (finale.finalists !== undefined && !(Number.isInteger(finale.finalists) && finale.finalists >= 1)) add('season.finale.finalists', 'The finale: how many reach it should be a whole number from 1');
      if (finale.summary !== undefined && typeof finale.summary !== 'string') add('season.finale.summary', 'The finale: the sentence should be text');
    }
  }

  // 3. Each episode.
  const segs = list(blocks.segments);
  if (!Array.isArray(blocks.segments)) add('segments', 'The segments should be a list');
  const segIds = new Set();
  for (const [i, s] of segs.entries()) {
    const at = loc('segments', isObj(s) && s.id ? s.id : String(i));
    if (!isObj(s)) { add(at, 'A segment is empty'); continue; }
    const name = isText(s.name) ? s.name : 'A segment';
    claim(s.id, at, name);
    segIds.add(s.id);
    if (!isText(s.name)) add(`${at}.name`, 'A segment has no name');
    if (s.summary !== undefined && typeof s.summary !== 'string') add(`${at}.summary`, `${name}: the sentence should be text`);
    oneOf(`${at}.decidedBy`, name, 'decidedBy', s.decidedBy, 'who decides it');
    const only = (field, when, what) => {
      if (when) return oneOf(`${at}.${field}`, name, field, s[field], what);
      if (s[field] !== undefined) add(`${at}.${field}`, `${name}: ${what} doesn't go with ${labelOf('decidedBy', s.decidedBy).toLowerCase() || 'this'}`);
    };
    only('voters', s.decidedBy === 'vote', 'who votes');
    only('pickers', s.decidedBy === 'pick', 'who picks');
    only('decides', ['result', 'judges', 'headToHead'].includes(s.decidedBy), 'what it decides');
    only('takesPart', s.decidedBy !== 'nobody' && valuesOf('decidedBy').includes(s.decidedBy), 'who takes part');
    if (s.onTheLine !== undefined) oneOf(`${at}.onTheLine`, name, 'onTheLine', s.onTheLine, "what's on the line");
    oneOf(`${at}.often`, name, 'often', s.often, 'how often');
    if (s.often === 'onePhase') {
      if (s.phase !== 'finale' && !phaseIds.has(s.phase)) add(`${at}.phase`, `${name}: which phase isn't one of the season's`);
    } else if (s.phase !== undefined) add(`${at}.phase`, `${name}: a phase only goes with "only in one phase"`);
    // A part that runs through some of the phases: the one it begins with, and the one it's over by.
    const order = phases.map((ph) => (isObj(ph) ? ph.id : null));
    for (const [f, what] of [['from', 'the phase it starts with'], ['until', "the phase it's over by"]]) {
      if (s[f] === undefined) continue;
      if (s.often === 'onePhase') add(`${at}.${f}`, `${name}: ${what} doesn't go with "only in one phase"`);
      else if (order.indexOf(s[f]) < 1) add(`${at}.${f}`, `${name}: ${what} should be one of the season's, after its first`);
    }
    if (order.indexOf(s.from) > 0 && order.indexOf(s.until) > 0 && order.indexOf(s.until) <= order.indexOf(s.from)) add(`${at}.until`, `${name}: it's over before it starts`);
    if (s.takesPart === 'drawn' && !['result', 'judges', 'headToHead'].includes(s.decidedBy)) add(`${at}.takesPart`, `${name}: teams drawn for it only go with a contest`);
    if (s.momentsOff !== undefined && !Array.isArray(s.momentsOff)) add(`${at}.momentsOff`, `${name}: the moments turned off should be a list`);
    if (s.groupWin !== undefined) {
      if (!hasGroupWin(s, blocks) || !winsOf(s)) add(`${at}.groupWin`, `${name}: what a group's win counts as only goes with groups taking part in a contest someone wins`);
      else oneOf(`${at}.groupWin`, name, 'groupWin', s.groupWin, "what a group's win counts as");
    }
    if (s.places !== undefined) {
      if (s.decides === 'fullOrder') {
        if (s.places !== 'place') add(`${at}.places`, `${name}: with the full order, everybody's place is asked or it isn't`);
      } else if (s.decides !== 'topThree') add(`${at}.places`, `${name}: how 2nd and 3rd are known only goes with the top three`);
      else oneOf(`${at}.places`, name, 'places', s.places, 'how 2nd and 3rd are known');
    }
    // What Score it needs (the header): how many a pick picks, a saved one replaced, one member of each team.
    if (s.picks !== undefined) {
      if (s.decidedBy !== 'pick') add(`${at}.picks`, `${name}: how many it picks only goes with someone picking`);
      else if (!(Number.isInteger(s.picks) && s.picks >= 1 && s.picks <= 20)) add(`${at}.picks`, `${name}: how many it picks should be a whole number from 1 to 20`);
    }
    if (s.picked !== undefined) {
      if (s.decidedBy !== 'pick' || s.onTheLine !== 'goingHome') add(`${at}.picked`, `${name}: what being picked means only goes with a pick that sends someone home`);
      else oneOf(`${at}.picked`, name, 'picked', s.picked, 'what being picked means');
    }
    if (s.replaced !== undefined) {
      if (typeof s.replaced !== 'boolean') add(`${at}.replaced`, `${name}: whether whoever's saved is replaced should be yes or no`);
      else if (s.replaced && !(s.decidedBy === 'pick' && s.takesPart === 'atRisk' && s.onTheLine === 'safety')) add(`${at}.replaced`, `${name}: a replacement only goes with picking one of those at risk to keep them safe`);
    }
    if (s.oneMember !== undefined) {
      if (typeof s.oneMember !== 'boolean') add(`${at}.oneMember`, `${name}: whether one member of each team does it should be yes or no`);
      else if (s.oneMember && !(isObj(cast) && cast.unit === 'pairs')) add(`${at}.oneMember`, `${name}: one member of each team only goes with a cast of pairs`);
    }
    if (s.cuts !== undefined) {
      const sends = s.onTheLine === 'goingHome' || list(blocks.waysOut).some((w) => isObj(w) && isObj(w.cause) && w.cause.segment === s.id);
      if (!sends) add(`${at}.cuts`, `${name}: how many it sends home only goes with something that sends someone home`);
      else if (!(Number.isInteger(s.cuts) && s.cuts >= 1 && s.cuts <= 50)) add(`${at}.cuts`, `${name}: how many it sends home should be a whole number from 1 to 50`);
    }
  }
  // A group that wins one segment skips a vote: a segment groups win, and not the vote itself.
  for (const s of segs) {
    if (!isObj(s) || s.skippedBy === undefined) continue;
    const at = `${loc('segments', s.id)}.skippedBy`;
    const name = isText(s.name) ? s.name : 'A segment';
    const by = segs.find((x) => isObj(x) && x.id === s.skippedBy);
    // (Who votes, when it isn't one of the choices, is said already.)
    if (s.decidedBy !== 'vote' || (valuesOf('voters').includes(s.voters) && s.voters !== 'cast')) add(at, `${name}: a group skipping it only goes with a vote by the cast`);
    else if (!by || by === s || !hasGroupWin(by, blocks)) add(at, `${name}: the segment its skippers win isn't one a group wins`);
  }
  // Who picks: whoever won one of the segments (the Head of Household nominates; the Veto's winner holds the Veto meeting).
  for (const s of segs) {
    if (!isObj(s) || s.pickedBy === undefined) continue;
    const at = `${loc('segments', s.id)}.pickedBy`;
    const name = isText(s.name) ? s.name : 'A segment';
    const by = segs.find((x) => isObj(x) && x.id === s.pickedBy);
    if (s.decidedBy !== 'pick' || (valuesOf('pickers').includes(s.pickers) && s.pickers !== 'onePerson')) add(at, `${name}: whose winner picks only goes with one person picking`);
    else if (!by || by === s || !winsOf(by)) add(at, `${name}: whoever picks should be the winner of one of the segments`);
  }

  // 4. Ways out.
  const ways = list(blocks.waysOut);
  if (!Array.isArray(blocks.waysOut)) add('waysOut', 'The ways out should be a list');
  for (const [i, w] of ways.entries()) {
    const at = loc('waysOut', isObj(w) && w.id ? w.id : String(i));
    if (!isObj(w)) { add(at, 'A way out is empty'); continue; }
    const name = isText(w.name) ? w.name : 'A way out';
    claim(w.id, at, name);
    if (!isText(w.name)) add(`${at}.name`, 'A way out has no name');
    oneOf(`${at}.means`, name, 'means', w.means, 'what it means');
    if (w.happens !== undefined) oneOf(`${at}.happens`, name, 'happens', w.happens, 'how often it happens');
    if (w.means === 'outForOne' && blocks.kind !== 'sport') add(`${at}.means`, `${name}: out for one race or event only goes with a sport or live event`);
    if (w.cause !== undefined) {
      if (isObj(w.cause)) {
        if (!segIds.has(w.cause.segment)) add(`${at}.cause`, `${name}: what causes it isn't one of the segments`);
      } else oneOf(`${at}.cause`, name, 'cause', w.cause, 'what causes it');
    }
    if (w.winnerToo !== undefined) {
      if (typeof w.winnerToo !== 'boolean') add(`${at}.winnerToo`, `${name}: whether the winner gets it too should be yes or no`);
      else if (w.winnerToo && w.means !== 'finalist') add(`${at}.winnerToo`, `${name}: the winner getting it too only goes with reaching the end`);
    }
  }

  // 5. Twists.
  const twists = list(blocks.twists);
  if (blocks.twists !== undefined && !Array.isArray(blocks.twists)) add('twists', 'The twists should be a list');
  const twistIds = new Set();
  for (const [i, t] of twists.entries()) {
    const at = loc('twists', isObj(t) && t.id ? t.id : String(i));
    if (!isObj(t)) { add(at, 'A twist is empty'); continue; }
    const name = isText(t.name) ? t.name : 'A twist';
    claim(t.id, at, name);
    twistIds.add(t.id);
    if (!isText(t.name)) add(`${at}.name`, 'A twist has no name');
    if (t.summary !== undefined && typeof t.summary !== 'string') add(`${at}.summary`, `${name}: the sentence should be text`);
    oneOf(`${at}.type`, name, 'twistType', t.type, 'what kind of twist it is');
    for (const [field, key] of Object.entries(TWIST_FIELDS[t.type] || {})) {
      if (Array.isArray(key)) someOf(`${at}.${field}`, name, key[0], t[field], QUESTIONS.twist[key[0]].replace(/\?$/, '').toLowerCase());
      else oneOf(`${at}.${field}`, name, key, t[field], (QUESTIONS.twist[key] || field).replace(/\?$/, '').toLowerCase());
    }
    if (t.type === 'secretRole' && !(Array.isArray(t.roles) && t.roles.length >= 2 && t.roles.every(isText))) {
      add(`${at}.roles`, `${name}: the roles should be at least two names, the secret one first`);
    }
    if ((t.type === 'advantage' || t.type === 'sideTrip') && !isText(t.oneIsCalled)) add(`${at}.oneIsCalled`, `${name}: what one is called is missing`);
    if (t.type === 'advantage' && t.gotBy === 'wonAt' && !segIds.has(t.wonAt)) add(`${at}.wonAt`, `${name}: which segment it's won in isn't one of the segments`);
    if (t.wonAt !== undefined && t.gotBy !== 'wonAt') add(`${at}.wonAt`, `${name}: a segment only goes with "they win it in a segment"`);
    if (t.cancelled !== undefined) {
      if (t.type !== 'advantage' || !list(t.does).includes('cancelsVotes')) add(`${at}.cancelled`, `${name}: how cancelled votes are known only goes with an advantage that cancels votes`);
      else oneOf(`${at}.cancelled`, name, 'cancelled', t.cancelled, 'how cancelled votes are known');
    }
    if (t.away !== undefined) {
      if (t.type !== 'sideTrip') add(`${at}.away`, `${name}: being away from their group only goes with a side trip`);
      else oneOf(`${at}.away`, name, 'away', t.away, 'whether it takes them away from their group');
      // An episode records who was away, not on which trip, so only one trip can be it.
      if (t.type === 'sideTrip' && t.away === 'yes' && twists.find((x) => isObj(x) && x.type === 'sideTrip' && x.away === 'yes') !== t) add(`${at}.away`, `${name}: only one side trip can take them away from their group`);
    }
    // Where people who've left wait to come back (docs/PLAN-returns.md): words on their face, and nothing more.
    if (t.place !== undefined) {
      if (t.type !== 'comeback' || t.who !== 'peopleWhoLeft') add(`${at}.place`, `${name}: where they wait only goes with people who left coming back`);
      else if (!isText(t.place) || t.place.trim().length > 24) add(`${at}.place`, `${name}: where they wait should be the show's own name for it, 24 letters at most`);
    }
    if (t.viewersGuess !== undefined) {
      if (typeof t.viewersGuess !== 'boolean') add(`${at}.viewersGuess`, `${name}: whether viewers have to guess who it is should be yes or no`);
      else if (t.viewersGuess && t.type !== 'secretRole') add(`${at}.viewersGuess`, `${name}: whether viewers have to guess only goes with a secret role`);
    }
    if (t.onWhom !== undefined) {
      if (typeof t.onWhom !== 'boolean') add(`${at}.onWhom`, `${name}: whether it's known whom it was played on should be yes or no`);
      else if (t.onWhom && !(t.type === 'advantage' && list(t.does).some((d) => d === 'savesSomeone' || d === 'hurtsSomeone'))) add(`${at}.onWhom`, `${name}: whom it was played on only goes with an advantage that saves or hurts someone else`);
    }
  }

  // Moments added by hand.
  const customs = list(blocks.customMoments);
  if (blocks.customMoments !== undefined && !Array.isArray(blocks.customMoments)) add('customMoments', 'The moments added by hand should be a list');
  for (const [i, m] of customs.entries()) {
    const at = loc('customMoments', isObj(m) && m.id ? m.id : String(i));
    if (!isObj(m)) { add(at, 'A moment is empty'); continue; }
    const name = isText(m.label) ? m.label : 'A moment';
    claim(m.id, at, name);
    if (!isText(m.label)) add(`${at}.label`, 'A moment has no description');
    if (m.question !== undefined && !isText(m.question)) add(`${at}.question`, `${name}: the question should be text`);
    // Scored from a question the rulebook already asks (its key): compile checks it's asked, and of the right kind.
    if (m.uses !== undefined && !(typeof m.uses === 'string' && /^[A-Za-z][A-Za-z0-9]{0,60}$/.test(m.uses))) add(`${at}.uses`, `${name}: the question it's scored from isn't one this can read`);
    if (m.uses !== undefined && m.answeredBy !== 'research') add(`${at}.answeredBy`, `${name}: a moment scored from research's question is answered by research`);
    if (m.during !== undefined && m.during !== null) {
      const ok = isObj(m.during) && ((m.during.segment !== undefined && segIds.has(m.during.segment)) || (m.during.twist !== undefined && twistIds.has(m.during.twist)));
      if (!ok) add(`${at}.during`, `${name}: where it happens isn't one of the segments or twists`);
    }
    oneOf(`${at}.counted`, name, 'counted', m.counted, 'how it is counted');
    if (m.per !== undefined) {
      if (m.counted !== 'perUnit') add(`${at}.per`, `${name}: per how much only goes with a moment counted per amount`);
      else if (!(Number.isFinite(m.per) && m.per > 0)) add(`${at}.per`, `${name}: per how much should be a number above 0`);
    }
    oneOf(`${at}.answeredBy`, name, 'answeredBy', m.answeredBy, 'who answers it');
    if (m.happens !== undefined) oneOf(`${at}.happens`, name, 'happens', m.happens, 'how often it happens');
    if (m.reliability !== undefined) oneOf(`${at}.reliability`, name, 'reliability', m.reliability, 'how reliably recaps report it');
    // G1 part 4, a season's added moment: research asks it from this episode on, a yes or no of its own.
    if (m.addedFrom !== undefined) {
      if (!(Number.isInteger(m.addedFrom) && m.addedFrom >= 1)) add(`${at}.addedFrom`, `${name}: the episode it's asked from should be a whole number from 1`);
      else if (m.answeredBy !== 'research' || m.counted !== 'yesNo' || m.uses !== undefined) add(`${at}.addedFrom`, `${name}: a moment added for research to ask is a yes or no of its own, answered by research`);
    }
    // One of a couch's own moments our AI looks up from this episode on (own-looks.ts), the couch's word over it.
    if (m.aiFrom !== undefined) {
      if (!(Number.isInteger(m.aiFrom) && m.aiFrom >= 1)) add(`${at}.aiFrom`, `${name}: the episode our AI looks for it from should be a whole number from 1`);
      else if (m.answeredBy !== 'league' || m.counted === 'perUnit' || m.uses !== undefined) add(`${at}.aiFrom`, `${name}: a moment our AI looks up for a couch is the couch's own: a yes or no, or a count of times`);
    }
    // A stats column's head (docs/PLAN-player-stats.md 1.4): research writes it, the desk can change it.
    if (m.short !== undefined && !(typeof m.short === 'string' && m.short.trim() && m.short.trim().length <= 24)) add(`${at}.short`, `${name}: a short name is a few words (24 letters at most)`);
    if (m.exceptWinners !== undefined) {
      const seg = isObj(m.during) ? segs.find((s) => isObj(s) && s.id === m.during.segment) : null;
      // A segment that isn't there is already said, above.
      const dangling = isObj(m.during) && m.during.segment !== undefined && !seg;
      if (typeof m.exceptWinners !== 'boolean') add(`${at}.exceptWinners`, `${name}: whether its winners are left out should be yes or no`);
      else if (m.exceptWinners && !dangling && !winsOf(seg)) add(`${at}.exceptWinners`, `${name}: leaving out the winners only goes with a moment during a segment someone wins`);
    }
    // A talk show's moments are about the night; one can also say which of the cast it was about (which cast member broke).
    if (m.who !== undefined) {
      if (kindOf(blocks) !== 'talk') add(`${at}.who`, `${name}: who it was about only goes with a talk, variety or awards show`);
      else oneOf(`${at}.who`, name, 'who', m.who, 'who it can be about');
    }
  }

  // What a story's watchers can count by eye (story-moments.js): a few words each, up to five (the quotes a line's drawn in aren't letters).
  if (blocks.watchFor !== undefined) {
    const watch = blocks.watchFor;
    if (!Array.isArray(watch) || watch.length > 5) add('watchFor', 'What to count while watching should be a list of five at most');
    else for (const [i, w] of watch.entries()) if (!isObj(w) || !ID.test(String(w.id)) || !(isText(w.label) && w.label.trim().replace(/[“”]/g, '').length <= 24)) add(`watchFor[${i}]`, 'Something to count while watching needs an id and a few words (24 letters at most)');
    if (!(blocks.kind === 'series' && blocks.start === 'scripted')) add('watchFor', 'Counting by eye only goes with a scripted series');
  }

  // How research asks: its words for a question, whether a yes needs a source, and questions it asks besides.
  const research = blocks.research;
  if (research !== undefined) {
    if (!isObj(research)) add('research', 'How research asks should be an object');
    else {
      for (const k of Object.keys(research)) if (!['searchHint', 'questions', 'checks'].includes(k)) add(`research.${k}`, `How research asks: "${k}" isn't something it takes`);
      if (research.searchHint !== undefined && !(Array.isArray(research.searchHint) && research.searchHint.length && research.searchHint.every((l) => typeof l === 'string'))) {
        add('research.searchHint', 'What research searches for should be a list of lines');
      }
      if (research.questions !== undefined && !isObj(research.questions)) add('research.questions', 'The questions should be a map of their keys');
      for (const [k, q] of Object.entries(isObj(research.questions) ? research.questions : {})) {
        const at = `research.questions.${k}`;
        if (!ID.test(k)) add(at, `"${k}": a question's key should be camelCase letters and digits`);
        if (!isObj(q)) { add(at, `${k}: how it's asked isn't filled in`); continue; }
        for (const f of Object.keys(q)) if (!['words', 'needsSource', 'type', 'of', 'note', 'sentence', 'shown'].includes(f)) add(`${at}.${f}`, `${k}: "${f}" isn't something a question takes`);
        for (const f of ['note', 'sentence']) if (q[f] !== undefined && q[f] !== false && !isText(q[f])) add(`${at}.${f}`, `${k}: how it reads to a reviewer should be text, or false for nothing`);
        if (q.shown !== undefined && !isObj(q.shown)) add(`${at}.shown`, `${k}: when it's said should be a condition`);
        if (q.words !== undefined && !isText(q.words)) add(`${at}.words`, `${k}: its words should be text`);
        else if (q.type !== undefined && q.words === undefined) add(`${at}.words`, `${k}: a question asked besides needs its words`);
        if (q.needsSource !== undefined && typeof q.needsSource !== 'boolean') add(`${at}.needsSource`, `${k}: whether a yes needs a source should be yes or no`);
        if (q.type !== undefined && !QUESTION_TYPES.includes(q.type)) add(`${at}.type`, `${k}: what kind of answer it is isn't one of ${QUESTION_TYPES.join(', ')}`);
        if (q.of !== undefined) {
          if (q.type === undefined) add(`${at}.of`, `${k}: what it's about only goes with a question asked besides`);
          else if (!QUESTION_OF.includes(q.of)) add(`${at}.of`, `${k}: what it's about isn't one of ${QUESTION_OF.join(', ')}`);
        }
      }
      if (research.checks !== undefined && !isObj(research.checks)) add('research.checks', 'The checks should be a map of their ids');
      for (const [k, c] of Object.entries(isObj(research.checks) ? research.checks : {})) {
        const at = `research.checks.${k}`;
        if (!ID.test(k)) add(at, `"${k}": a check's id should be camelCase letters and digits`);
        if (!isObj(c)) { add(at, `${k}: the check isn't filled in`); continue; }
        for (const f of Object.keys(c)) if (!['words', 'when', 'set', 'off'].includes(f)) add(`${at}.${f}`, `${k}: "${f}" isn't something a check takes`);
        if (c.words !== undefined && !isText(c.words)) add(`${at}.words`, `${k}: its words should be text`);
        for (const f of ['when', 'set']) if (c[f] !== undefined && !isObj(c[f])) add(`${at}.${f}`, `${k}: ${f === 'when' ? 'its condition' : 'what it repairs'} should be an object`);
        if (c.off !== undefined && typeof c.off !== 'boolean') add(`${at}.off`, `${k}: whether it's off should be yes or no`);
      }
    }
  }

  // What the kind hides isn't there.
  const labels = KINDS[kindOf(blocks)].labels;
  if (!labels.waysOut && ways.length) add('waysOut', `${KINDS[kindOf(blocks)].name} has no ways out`);
  if (!labels.twists && twists.length) add('twists', `${KINDS[kindOf(blocks)].name} has no twists`);

  // A competition crowns someone, unless nobody wins or a group does.
  const fin = isObj(finale) ? finale.decidedBy : undefined;
  if (kindOf(blocks) === 'competition' && !['nobody', 'groupWins'].includes(fin) && !ways.some((w) => isObj(w) && w.means === 'winner')) {
    add('waysOut', 'A competition needs a way out that means they won, unless nobody wins or a group does');
  }

  // Overrides and notes name moments that exist; momentsOff names moments its segment builds. Checked
  // against the moments these blocks build (rulebook-moments.js), loaded here to keep the two in step.
  if (!p.length) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS, and circular at load time
    const { momentsFor } = require('./rulebook-moments.js');
    const all = momentsFor(blocks, { includeOff: true });
    const known = new Set(all.map((m) => m.id));
    for (const s of segs) {
      const own = new Set(all.filter((m) => m.from.segment === s.id && !m.custom).map((m) => m.id));
      for (const id of list(s.momentsOff)) if (!own.has(id)) add(`${loc('segments', s.id)}.momentsOff`, `${s.name}: "${id}" isn't one of the moments it builds`);
    }
    for (const t of twists) {
      const own = new Set(all.filter((m) => m.from.twist === t.id && !m.custom).map((m) => m.id));
      for (const id of list(t.momentsOff)) if (!own.has(id)) add(`${loc('twists', t.id)}.momentsOff`, `${t.name}: "${id}" isn't one of the moments it builds`);
    }
    if (isObj(finale)) {
      const own = new Set(all.filter((m) => m.from.finale).map((m) => m.id));
      for (const id of list(finale.momentsOff)) if (!own.has(id)) add('season.finale.momentsOff', `The finale: "${id}" isn't one of the moments it builds`);
    }
    for (const field of ['points', 'momentNotes']) {
      const o = blocks[field];
      if (o === undefined) continue;
      if (!isObj(o)) { add(field, `${field} should be a map of moments`); continue; }
      for (const [id, v] of Object.entries(o)) {
        // A couch's own copy can stop counting a moment a later show change brings (it's in the rulebook from then on).
        const offOnly = field === 'momentNotes' && isObj(v) && v.off === true && Object.keys(v).length === 1;
        if (!known.has(id) && !offOnly) add(`${field}.${id}`, `"${id}" isn't one of this rulebook's moments`);
        else if (field === 'points' && !(Number.isFinite(v) || (isObj(v) && Number.isFinite(v.exclusive) && Number.isFinite(v.shared)))) add(`${field}.${id}`, `${id}: points should be a number`);
        else if (field === 'momentNotes' && isObj(v) && v.fixed !== undefined && v.fixed !== true) add(`${field}.${id}.fixed`, `${id}: fixed is true, or left out`);
        else if (field === 'momentNotes' && isObj(v) && v.tags !== undefined && tagsProblem(v.tags)) add(`${field}.${id}.tags`, `${id}: ${tagsProblem(v.tags)}`);
        // A stats column's head (docs/PLAN-player-stats.md 1.4): a few words, the desk's to change.
        else if (field === 'momentNotes' && isObj(v) && v.short !== undefined && !(typeof v.short === 'string' && v.short.trim() && v.short.trim().length <= 24)) add(`${field}.${id}.short`, `${id}: a short name is a few words (24 letters at most)`);
      }
    }
  }
  if (blocks.leftOut !== undefined && !(Array.isArray(blocks.leftOut) && blocks.leftOut.every((s) => typeof s === 'string'))) add('leftOut', 'What didn\'t fit should be a list of sentences');
  return p;
}

// The optional refinements an item can carry (the header), and where blocksProblems locates each one.
const REFINEMENTS = ['groupWin', 'places', 'skippedBy', 'winnerToo', 'cancelled', 'away', 'exceptWinners', 'picks', 'picked', 'replaced', 'oneMember', 'onWhom', 'viewersGuess', 'who', 'pickedBy', 'from', 'until', 'cuts'];
const REFINED_AT = new RegExp(`^(segments|waysOut|twists|customMoments)\\[([^\\]]+)\\]\\.(${REFINEMENTS.join('|')})$`);

/**
 * Takes out, in place, each refinement that doesn't go with its item: a finishing place on a segment that no longer
 * decides the top three, a group skipping a segment that's gone, a second side trip away from the group. A refinement
 * only ever adds to what its item says, so the item stays whole without it; the editor, a chat's rulebook and Make it a
 * game's salvage all keep the item rather than lose it. -> { dropped: the problems taken out, problems: what's left }
 */
function dropMisfitRefinements(blocks) {
  const dropped = [];
  for (let round = 0; round < 3; round++) {
    const problems = blocksProblems(blocks);
    let changed = false;
    for (const pr of problems) {
      const m = REFINED_AT.exec(pr.at);
      const item = m && list(blocks[m[1]]).find((x) => isObj(x) && x.id === m[2]);
      if (!item || !(m[3] in item)) continue;
      delete item[m[3]];
      dropped.push(pr);
      changed = true;
    }
    if (!changed) return { dropped, problems };
  }
  return { dropped, problems: blocksProblems(blocks) };
}

module.exports = {
  SCHEMA_VERSION, OPT, KINDS, BLOCKS, GAME_LABELS, DECIDED_TAG, QUESTIONS, TWIST_FIELDS,
  labelOf, helpOf, valuesOf, optionsFor, partWord, blockLabel, blocksProblems, kindOf, camelId, cap, pluralOf, groupKinds, hasGroupWin, winsOf,
  REFINEMENTS, dropMisfitRefinements,
  castProperties, mainProperty, propertyPlural, forbiddenPropertyKind, RESERVED_PROPERTY_KEYS, NOT_STATED, GENDER_PROPERTY, withGender, propertyMatches,
};
