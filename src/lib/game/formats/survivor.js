// The Survivor format: everything about a show that's Survivor's own rather than any reality show's
// -- how people leave, what's worth scoring, the merge, how its wiki lays out a season, and what to
// ask research about. See docs/PLAN-show-formats.md for what a format is.
//
// Every format is two halves, put together by defineFormat (define.js): DATA -- exit methods, the
// scoring catalog, wiki section names, the research checklist (checklist.js), the scoring rules
// (rules.js) -- that could live in a database row, and CODE --
// research's contradiction checks and notes -- that needs a developer. See
// docs/PLAN-ai-generated-show-formats.md and docs/PLAN-scoring-rules-as-data.md.
//
// Plain CommonJS with no dependencies, because the browser bundle (via state-logic.js) and the
// bare-node connectors both read it. That's also why the schemas are functions that are handed `z`
// rather than importing zod themselves.

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js
const { defineFormat } = require('./define.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
const { scaledEvents } = require('./scale.js');

// How someone can leave the game. Written straight onto castaway.exitMethod, which the Episodes UI
// renders and scoring reads, so the connectors use this as a hard enum rather than free text.
const exitMethods = ['Voted Out','Medically Evacuated','Quit','Lost Fire-Making','Lost Final Tribal (Jury Vote)','Sole Survivor','Other'];

// The Active Roster catalog. Ordered so the settings UI renders one point input per row in a stable
// order, and every default is commissioner-editable -- including down to 0, which is how you switch
// a category off without needing the catalog itself to change (same shape as the existing side-bet
// point inputs). Adding a type here automatically gives it a settings input and makes it selectable
// in the event-entry UI; `eventPoints` falls back to the catalog default for any type a league
// hasn't customised, so adding one never needs a migration.
// Point values, balanced as a set. The aims:
//   * Rare, decisive moments (an immunity win, an idol that saves somebody from going home) are worth the most;
//     things that happen to most of a tribe every week (tribe immunity, voting with the majority) the
//     least, so they add texture without deciding the league.
//   * {exclusive, shared}: in an exclusive league one team owns the eventual winner outright, and the
//     winner is usually the one piling up late-game immunity wins, challenge finishes and a safe vote
//     at every Tribal. Those categories are lower in exclusive leagues so owning the Sole Survivor is an
//     edge rather than the whole race. Strategic one-offs (idols, surviving votes) are the same in both:
//     they're spread across the cast rather than concentrated on the winner.
// Every value is a default: a league's own settings override it, and 0 switches a category off. They're in steps, and a game pays them times SCALE (scale.js).
// `tags` say what a moment means for someone's place in the game (moment-tags.js), which the computer players and the
// Safety ranking read: the same as Survivor's blocks compile to (tests/rulebook-golden.test.js).
const events = [
  { id: 'individualImmunity', label: 'Individual immunity win', defaultPoints: { exclusive: 3, shared: 4 }, tags: ['threat', 'safety'] },
  { id: 'challengeRunnerUp', label: 'Individual challenge: 2nd place', defaultPoints: { exclusive: 1.5, shared: 2 } },
  { id: 'challengeThird', label: 'Individual challenge: 3rd place', defaultPoints: 1 },
  { id: 'tribeImmunity', label: 'Tribe/team immunity win', defaultPoints: 1 },
  { id: 'rewardWin', label: 'Reward win', defaultPoints: { exclusive: 1, shared: 1.5 } },
  // Picked by a reward winner to go along: a read on who the winner trusts or needs.
  { id: 'chosenForReward', label: 'Chosen to join a reward (without winning it)', defaultPoints: 0.5 },
  { id: 'idolFound', label: 'Idol/advantage found', defaultPoints: 2, tags: ['protectionGained'] },
  // One play is worth what it did, once (the user, 2026-12-30): it saved somebody who would have gone home, or it cancelled votes that made no difference, or it did nothing. It's recorded as played all the same.
  { id: 'idolPlayed', label: 'Idol/advantage played', defaultPoints: 0, tags: ['protectionUsed'] },
  // Tracked at 0 on purpose: whether research can tell this reliably (it lives in recaps, not tables)
  // is being checked against the episodes before it's worth anything. Private knowledge only (alone,
  // or within an alliance or small group -- not an idol everyone saw played at Tribal), and once per
  // advantage, or it becomes one of the most frequent events in the game. See
  // docs/RESEARCH-scoring-values.md.
  { id: 'learnedOfAdvantage', label: 'Learned of an idol/advantage (privately)', defaultPoints: 0 },
  { id: 'advantagesSavedFromVote', label: 'Played an idol/advantage that saved someone from going home', defaultPoints: 5, tags: ['protectionUsed'], instead: 'votesNegated' },
  { id: 'votesNegated', label: 'Played an idol/advantage that cancelled votes, nobody saved', defaultPoints: 2, tags: ['protectionUsed'] },
  // Picked to go on a journey: a shot at an advantage, often at a risk (a lost vote), so it's worth
  // something but less than actually finding one (1 vs 2) -- and finding one there scores idolFound too.
  { id: 'wentOnJourney', label: 'Went on a journey', defaultPoints: 1 },
  // Scored from the episode's exile record (impliedEvents), but 0 by default: whether exile helps or
  // hurts is a live question this season (see EpisodeLogic.addExiled). A league can set it either way.
  { id: 'wentToExile', label: 'Sent to Exile', defaultPoints: 0, implied: true },
  { id: 'votedWithMajority', label: 'Voted with the majority (voted for who went home)', defaultPoints: { exclusive: 0.5, shared: 1 }, tags: ['safe'] },
  { id: 'zeroVotesSafe', label: 'Safe at Tribal, zero votes against', defaultPoints: { exclusive: 0.5, shared: 1 }, tags: ['safe', 'safety'] },
  { id: 'survivedVotes', label: 'Received votes at Tribal but survived', defaultPoints: 1.5, tags: ['danger', 'safety'] },
  // Bad news, so negative: a stolen or blocked vote hurts, and sitting out usually marks a weak challenger.
  { id: 'advantageTargeted', label: 'Had an advantage used against them', defaultPoints: -0.5 },
  { id: 'satOut', label: 'Sat out a challenge', defaultPoints: -0.5 },
  // Tracked (the mirror of voting with the majority) but worth nothing by default -- a league can
  // choose to punish being on the wrong side of a vote.
  { id: 'votedAgainstMajority', label: 'Voted against the majority', defaultPoints: 0 },
  // Season 51's additions, every new season's since (the user, 2026-12-31), at what they came to there.
  { id: 'playedShotInTheDark', label: 'Played a Shot in the Dark', defaultPoints: -0.5 },
  { id: 'shotInTheDarkSafe', label: 'Was safe with a Shot in the Dark', defaultPoints: 1 },
  { id: 'mutinied', label: 'Mutinied to another tribe', defaultPoints: 0 },
  { id: 'lostVote', label: 'Lost their vote', defaultPoints: -0.5 },
  { id: 'gaveAwayAdvantage', label: 'Gave an idol or advantage to another player', defaultPoints: -0.5 },
  { id: 'searchedAnotherPlayersBag', label: "Searched another player's belongings", defaultPoints: 0 },
  // How they left, scored automatically from the elimination itself (impliedEvents) -- the most
  // reliable data there is, and in Active Roster only a fielded castaway's exit counts, which is the
  // point: read the game and bench whoever's going home. A medevac isn't their doing and can't be
  // seen coming, and losing fire-making still means reaching the final four, so both are 0.
  { id: 'votedOut', label: 'Voted out', defaultPoints: -3, implied: true },
  { id: 'quit', label: 'Quit', defaultPoints: -5, implied: true },
  { id: 'medevac', label: 'Medically evacuated', defaultPoints: 0, implied: true },
  // Fire-making: winning is a big moment but not an immunity run (2 vs 3); losing it costs less than
  // being voted out (-1 vs -3) -- reaching the final four is something -- but it's still a loss.
  { id: 'wonFireMaking', label: 'Won fire-making', defaultPoints: 2 },
  { id: 'lostFireMaking', label: 'Lost fire-making', defaultPoints: -1, implied: true },
  // The finale, one rule for everybody (the user, 2026-12-31): 3 points for reaching the final, 3 more for
  // winning, and a point for each jury vote, whoever gets it. A 7-2-0 vote is 13 / 5 / 3. Whoever held the
  // winner is ahead without the finale deciding the season. The jury count rides on the elimination
  // (ep.events[].juryVotes, from research's juryVotesReceived), so all of these follow from it alone.
  { id: 'finalist', label: 'Reached Final Tribal Council', defaultPoints: 1.5, implied: true },
  { id: 'juryVote', label: 'Each jury vote received', defaultPoints: 0.5, implied: true },
  // The "goat": dragged to the end and given nothing by the jury. Counted, and no penalty: no votes is no points.
  { id: 'zeroJuryVotes', label: 'Finalist with no jury votes (goat)', defaultPoints: 0, implied: true },
  { id: 'soleSurvivor', label: 'Sole Survivor (bonus)', defaultPoints: 1.5, implied: true }
];

// ---------- scoring rules (rules.js) ----------

const yes = (answer) => ({ answer, is: 'yes' });
const notYes = (answer) => ({ answer, isNot: 'yes' });
const FINALISTS = ['Lost Final Tribal (Jury Vote)', 'Sole Survivor'];
// Lived through the vote: still in, or at the finale (where everyone leaves that night one way or another) out some other way than by it.
const NOT_VOTED_OUT = { any: [notYes('leftTheGame'), ...['Lost Fire-Making', ...FINALISTS].map((x) => ({ answer: 'exitMethod', is: x }))] };
// Not on a tribe whose win kept it from Tribal, going by the answers: whoever cast a vote there was there, whatever their tribe or pair won.
const WAS_THERE = { any: [notYes('wonTribeImmunity'), { answer: 'votedFor', present: true }] };

// One castaway's answers -> the results they imply. rewardWin covers both individual and tribe reward
// with the SAME event type, matching the wiki connector's own catalog, so winning both in one episode
// still earns exactly one item (staging dedupes).
const researchRules = [
  { when: yes('wonIndividualImmunity'), award: 'individualImmunity' },
  // Only individual challenges: in tribe-vs-tribe, a place is a tribe's, and winning is scored already.
  { when: { answer: 'individualChallengeFinish', equals: 2 }, award: 'challengeRunnerUp' },
  { when: { answer: 'individualChallengeFinish', equals: 3 }, award: 'challengeThird' },
  // What an advantage they played did, worked out from the votes: more cancelled than anybody who went home had is somebody saved.
  {
    builtIn: 'votesCancelled', played: 'playedAdvantage', cancelled: 'votesNullified', against: 'votesReceived', votes: 'votedFor', exitMethod: ['Voted Out'],
    saved: 'advantagesSavedFromVote', award: 'votesNegated',
  },
  // Voted for someone who went home this episode, and didn't go home themselves -- or for someone who
  // didn't, at a Tribal where someone did (so a revote or tie isn't guessed at). Only a vote-out
  // counts: nobody voted for a quit or a medevac. votedFor may be written "Nicole" where the checklist
  // says "Nicole Mazullo", so names are compared by who they are.
  {
    when: NOT_VOTED_OUT,
    builtIn: 'votedForLeaver', vote: 'votedFor', exitMethod: 'Voted Out', award: 'votedWithMajority', otherwise: 'votedAgainstMajority',
  },
  { when: yes('wonTribeImmunity'), award: 'tribeImmunity' },
  { when: { any: [yes('wonIndividualReward'), yes('wonTribeReward')] }, award: 'rewardWin' },
  { when: yes('foundAdvantage'), award: 'idolFound' },
  { when: yes('playedAdvantage'), award: 'idolPlayed' },
  // Safe means at the vote and not voted for: never a tribe immunity winner who didn't vote (pre-merge, they don't go)
  // and never whoever was voted out. episodeProblems below also clears an attendance the rest of the episode
  // contradicts, since this is the event a wrong "attended" turns into points.
  {
    when: { all: [yes('attendedTribal'), { answer: 'votesReceived', equals: 0 }, WAS_THERE, NOT_VOTED_OUT] },
    award: 'zeroVotesSafe',
  },
  // Survived, not eliminated THIS episode: someone voted out with votes against them was voted out,
  // not "safe despite votes".
  { when: { all: [{ answer: 'votesReceived', greaterThan: 0 }, NOT_VOTED_OUT] }, award: 'survivedVotes' },
  { when: yes('advantageUsedAgainstThem'), award: 'advantageTargeted' },
  { when: yes('satOutOfChallenge'), award: 'satOut' },
  { when: { all: [yes('chosenForReward'), notYes('wonIndividualReward'), notYes('wonTribeReward')] }, award: 'chosenForReward' },
  { when: yes('wonFireMaking'), award: 'wonFireMaking' },
  { when: yes('learnedOfAdvantage'), award: 'learnedOfAdvantage' },
  { when: yes('wentOnJourney'), award: 'wentOnJourney' },
  { when: { answer: 'playedShotInTheDark', greaterThan: 0 }, award: 'playedShotInTheDark', per: 'playedShotInTheDark' },
  { when: yes('shotInTheDarkSafe'), award: 'shotInTheDarkSafe' },
  { when: yes('mutinied'), award: 'mutinied' },
  { when: yes('lostVote'), award: 'lostVote' },
  { when: { answer: 'gaveAwayAdvantage', greaterThan: 0 }, award: 'gaveAwayAdvantage', per: 'gaveAwayAdvantage' },
  { when: { answer: 'searchedAnotherPlayersBag', greaterThan: 0 }, award: 'searchedAnotherPlayersBag', per: 'searchedAnotherPlayersBag' },
  // Exile is recorded as a fact (EpisodeLogic.addExiled), and wentToExile scores from that fact
  // (the implied rules below) rather than as an event of its own.
  { when: yes('exiled'), stage: 'exiled' },
];

// Scored from how someone left, so a corrected exit re-scores on its own and nothing is double-counted.
// A finalist -- winner or not -- also gets `finalist`, one `juryVote` per vote received, and
// `zeroJuryVotes` when that's none; the count only scores once it's known (el.juryVotes). Being sent
// to Exile follows from ep.exiled the same way, so removing the exile record removes the event.
const impliedRules = [
  { whenExiled: true, award: 'wentToExile' },
  { whenExit: 'Voted Out', award: 'votedOut' },
  { whenExit: 'Quit', award: 'quit' },
  { whenExit: 'Medically Evacuated', award: 'medevac' },
  { whenExit: 'Lost Fire-Making', award: 'lostFireMaking' },
  { whenExit: 'Sole Survivor', award: 'soleSurvivor' },
  { whenExit: FINALISTS, award: 'finalist' },
  { whenExit: FINALISTS, award: 'juryVote', per: 'juryVotes' },
  { whenExit: FINALISTS, when: { fact: 'juryVotes', equals: 0 }, award: 'zeroJuryVotes' },
];

// ---------- wiki ----------
// What's left for the old wiki read (gone 2026-10-29; its code 2026-12-23): the names stored formats and rulebooks still carry.
const wikiEventTypes = ['individualImmunity', 'tribeImmunity', 'rewardWin', 'idolPlayed', 'zeroVotesSafe'];

// ---------- research (db/episode-research.js) ----------

// One castaway's checklist, as data: checklist.js says what a field can be and builds the Zod schema.
const checklist = [
  { key: 'name', type: 'string', description: "The castaway's full name, exactly as given in the list you were sent." },

  // --- leaving the game ---
  { key: 'leftTheGame', type: 'answer', description: "Did this person leave the game permanently in THIS episode?" },
  {
    key: 'exitMethod', type: 'exitMethod', nullable: true,
    description: "How they left, if they left. Null if they did not leave.",
  },

  // --- tribal council ---
  {
    key: 'attendedTribal', type: 'answer',
    description:
      "Were they AT Tribal Council this episode, as one of the people voting? Before the merge only the " +
      "tribe(s) that lost immunity go: everyone on a tribe that won immunity did NOT attend ('no'), and " +
      "neither did anyone away from camp for it. 'unknown' if the sources don't say which tribe went.",
  },
  {
    key: 'votesReceived', type: 'integer', nullable: true,
    description:
      "How many votes were cast against them at Tribal this episode. 0 if they attended and got none. " +
      "Null if unknown or no Tribal.",
  },
  {
    key: 'votedFor', type: 'string', nullable: true,
    description:
      "Who they voted for at Tribal this episode, written exactly as that person's name appears in the " +
      "list you were sent. If there was a revote, their vote in the FINAL round. Null if unknown, no " +
      "Tribal, or they didn't vote.",
  },
  {
    key: 'juryVotesReceived', type: 'integer', nullable: true,
    description:
      "Only for a finalist at Final Tribal Council this episode: how many jury votes they received to " +
      "win. 0 if they got none. Null if they weren't a finalist this episode or it isn't reported.",
  },

  // --- challenges ---
  { key: 'wonIndividualImmunity', type: 'answer', description: "Did they win INDIVIDUAL immunity (not as part of a tribe)?" },
  { key: 'wonTribeImmunity', type: 'answer', description: "Were they on the tribe/team that won immunity?" },
  {
    key: 'wonIndividualReward', type: 'answer',
    description: "Did they win an INDIVIDUAL reward challenge (not as part of a tribe)?",
  },
  { key: 'wonTribeReward', type: 'answer', description: "Were they on the tribe/team that won reward?" },
  {
    key: 'individualChallengeFinish', type: 'integer', nullable: true,
    description:
      "Their best finishing place in THIS episode's INDIVIDUAL challenge(s) -- 1 if they won, 2 for " +
      "runner-up, 3 for third -- only when a source states the order. Null for tribe/team challenges, " +
      "if they finished below third, or if the order isn't reported.",
  },
  { key: 'satOutOfChallenge', type: 'answer', description: "Did they sit out of a challenge this episode?" },
  {
    key: 'chosenForReward', type: 'answer',
    description:
      "Did a reward WINNER choose them to come along on the reward, without them winning it themselves? " +
      "'no' if they won it.",
  },
  {
    key: 'wonFireMaking', type: 'answer',
    description: "Did they WIN a fire-making challenge this episode (the final-four fire-making duel)?",
  },

  // --- advantages ---
  { key: 'foundAdvantage', type: 'answer', description: "Did they FIND a hidden immunity idol or any advantage this episode?" },
  {
    key: 'advantageFoundName', type: 'string', nullable: true,
    description:
      "What they found, in the show's own words ('hidden immunity idol', 'Beware Advantage', 'Shot in " +
      "the Dark'). Null if nothing.",
  },
  {
    key: 'playedAdvantage', type: 'answer',
    description: "Did they PLAY an idol or advantage this episode (their own or on someone else)?",
  },
  {
    key: 'advantagePlayedName', type: 'string', nullable: true,
    description: "What they played, in the show's own words. Null if nothing.",
  },
  {
    key: 'votesNullified', type: 'integer', nullable: true,
    description:
      "If they PLAYED an idol or advantage (on themselves or someone else), how many votes it cancelled " +
      "-- 0 if it cancelled none. Null if they played nothing or it isn't reported.",
  },
  {
    key: 'advantageUsedAgainstThem', type: 'answer',
    description: "Was an advantage used against them (a vote stolen, blocked, nullified)?",
  },

  // --- twists ---
  {
    key: 'learnedOfAdvantage', type: 'answer',
    description:
      "Did they find out, this episode, that ANOTHER player has a hidden immunity idol or advantage -- " +
      "told by them or someone else, saw it, or worked it out on screen? Only what the episode shows or " +
      "a recap states, not speculation. It must be PRIVATE knowledge: learned alone or within an " +
      "alliance or small group, not something the whole tribe or everyone at Tribal learned at once " +
      "(e.g. an idol played at Tribal Council is not this). And only the FIRST time they learn about " +
      "that particular idol or advantage -- 'no' if they already knew about it from an earlier episode.",
  },
  {
    key: 'wentOnJourney', type: 'answer',
    description:
      "Were they sent on a JOURNEY this episode -- taken away from camp (often by boat) to a separate " +
      "location, usually with a chance at an advantage or a risk to their vote?",
  },
  {
    key: 'exiled', type: 'answer',
    description: "Were they sent away from their tribe by an Exile Island-style twist while staying in the game?",
  },
  {
    key: 'playedShotInTheDark', type: 'integer', nullable: true,
    description: "This episode, how many times did each person: played a Shot in the Dark at the Tribal Council? This person's number; 0 if none, null if unknown.",
  },
  { key: 'shotInTheDarkSafe', type: 'answer', description: 'Was safe with a Shot in the Dark, this episode: yes, no, or unknown.' },
  { key: 'mutinied', type: 'answer', description: 'Mutinied to another tribe, this episode: yes, no, or unknown.' },
  { key: 'lostVote', type: 'answer', description: 'Lost their vote, this episode: yes, no, or unknown.' },
  {
    key: 'gaveAwayAdvantage', type: 'integer', nullable: true,
    description: "This episode, how many times did each person: gave an idol or advantage to another player? This person's number; 0 if none, null if unknown.",
  },
  {
    key: 'searchedAnotherPlayersBag', type: 'integer', nullable: true,
    description: "This episode, how many times did each person: searched another player's belongings? This person's number; 0 if none, null if unknown.",
  },
  {
    key: 'notableTwist', type: 'string', nullable: true,
    description:
      "Any other notable, checkable thing that happened to this person this episode, in one short " +
      "phrase. Null if nothing.",
  },

  // --- provenance, per person ---
  {
    key: 'sources', type: 'stringList',
    description:
      "URLs you actually read that support the answers above for THIS person. Empty only if every " +
      "answer is 'unknown'.",
  },
  {
    key: 'confidence', type: 'enum', values: ['high', 'medium', 'low'],
    description:
      "high: a source states it plainly. medium: a source implies it. low: pieced together or a single " +
      "weak source.",
  },
];

// Episode-level questions, asked alongside the per-person list.
const episodeFields = [
  { key: 'tribalCouncilHeld', type: 'answer' },
];

// The line of the research prompt that says what to look for.
const researchSearchHint = [
  "Search for the episode recap, the episode's wiki page, and any reporting on idols or advantages",
  "found or played in it, who voted for whom, and the finishing order of any individual challenge.",
  "Then answer the checklist for every person above.",
];

// Answers that contradict each other in ways only Survivor's checklist can. Each is cheap to check
// and each would otherwise reach a reviewer as a plausible-looking pair of answers.
function researchEntryProblems(entry) {
  const problems = [];
  if (entry.attendedTribal === "no" && Number.isInteger(entry.votesReceived) && entry.votesReceived > 0) {
    problems.push(`${entry.name}: ${entry.votesReceived} votes against someone who didn't attend Tribal`);
  }
  // Voted out despite winning individual immunity: an episode's check (researchEpisodeProblems), as a double Tribal's isn't one.
  if (entry.foundAdvantage === "yes" && !entry.advantageFoundName) {
    problems.push(`${entry.name}: found an advantage but didn't say what`);
  }
  if (entry.individualChallengeFinish === 1 && entry.wonIndividualImmunity !== "yes" && entry.wonIndividualReward !== "yes") {
    problems.push(`${entry.name}: finished 1st in an individual challenge but isn't marked as winning it`);
  }
  if (typeof entry.votesNullified === "number" && entry.votesNullified > 0 && entry.playedAdvantage !== "yes") {
    problems.push(`${entry.name}: votes cancelled by an advantage they aren't marked as playing`);
  }
  return problems;
}

// The answers checked against each other across the cast -- the mistakes that score points for the
// wrong people (zeroVotesSafe for a tribe that never went to Tribal). Repairs only to "unknown"/null,
// which stages nothing, and says what it did; a contradiction it can't settle is just reported.
function researchEpisodeProblems(payload) {
  const problems = [];
  const cast = (payload && payload.castaways) || [];
  const attendees = () => cast.filter((c) => c.attendedTribal === "yes");
  // Two voted out is two Tribals the same night (a double boot), and the checklist has one vote and one immunity a person an
  // episode: the first Tribal's immunity winner can go home at the second, and everyone there votes twice. So those two
  // checks are made only on a night with one vote.
  const oneVote = cast.filter((c) => c.leftTheGame === "yes" && c.exitMethod === "Voted Out").length < 2;
  if (oneVote) {
    for (const c of cast) {
      if (c.wonIndividualImmunity === "yes" && c.leftTheGame === "yes" && c.exitMethod === "Voted Out") problems.push(`${c.name}: voted out despite winning individual immunity`);
    }
  }
  if (payload.tribalCouncilHeld === "no" && attendees().length) {
    for (const c of attendees()) Object.assign(c, { attendedTribal: "no", votesReceived: null });
    problems.push("No Tribal Council this episode, but some people were marked as attending it (cleared)");
  }
  for (const c of attendees()) {
    if (c.wonTribeImmunity === "yes" && !c.votedFor) {
      Object.assign(c, { attendedTribal: "unknown" });
      problems.push(`${c.name}: marked as at Tribal, but on the tribe that won immunity (attendance cleared to unknown)`);
    }
  }
  // A real vote puts votes on someone. Everyone at Tribal on zero means the counts weren't found (or
  // there was no vote), not that they were all safe.
  const at = attendees();
  if (at.length && at.every((c) => c.votesReceived === 0) && !cast.some((c) => Number(c.votesReceived) > 0)) {
    for (const c of at) c.votesReceived = null;
    problems.push(`Everyone at Tribal was given zero votes, so the vote counts look missing (cleared, nobody marked safe)`);
  }
  // Votes against people should roughly match the people who voted. Only reported: revotes, extra
  // votes and idols all make honest counts differ; on a double Tribal everyone there votes twice.
  const voters = attendees().filter((c) => c.votedFor).length;
  const against = cast.reduce((n, c) => n + (Number.isInteger(c.votesReceived) ? c.votesReceived : 0), 0);
  if (oneVote && voters && against && against !== voters) {
    problems.push(`${against} votes counted against people, but ${voters} people at Tribal are recorded voting: check who attended`);
  }
  return problems;
}

// Positive claims that need a source behind them.
const researchClaims = [
  "leftTheGame", "wonIndividualImmunity", "wonIndividualReward", "foundAdvantage", "playedAdvantage", "satOutOfChallenge",
  "chosenForReward", "wonFireMaking", "learnedOfAdvantage", "wentOnJourney", "shotInTheDarkSafe", "mutinied", "lostVote",
];
// The moments every new season has since Season 51: what each says of somebody, as a reviewer reads it.
const SINCE_51 = {
  playedShotInTheDark: 'played a Shot in the Dark', shotInTheDarkSafe: 'was safe with a Shot in the Dark', mutinied: 'mutinied to another tribe', lostVote: 'lost their vote',
  gaveAwayAdvantage: 'gave an idol or advantage to another player', searchedAnotherPlayersBag: "searched another player's belongings",
};
const since51 = (c) => Object.entries(SINCE_51).flatMap(([k, says]) => (c[k] === "yes" ? [says] : typeof c[k] === "number" && c[k] > 0 ? [`${says}: ${c[k]}`] : []));

// One person's answers as short phrases for a reviewer (Admin, the CLI), listing only what happened.
function researchNotes(c) {
  const notes = [];
  if (c.leftTheGame === "yes") notes.push(`OUT — ${c.exitMethod || "method unknown"}`);
  if (typeof c.votesReceived === "number" && c.votesReceived > 0) notes.push(`${c.votesReceived} vote${c.votesReceived === 1 ? "" : "s"} against`);
  if (c.votedFor) notes.push(`voted ${c.votedFor}`);
  if (c.wonIndividualImmunity === "yes") notes.push("individual immunity");
  if (c.wonTribeImmunity === "yes") notes.push("tribe immunity");
  if (c.wonIndividualReward === "yes") notes.push("individual reward");
  if (c.wonTribeReward === "yes") notes.push("tribe reward");
  if (c.individualChallengeFinish === 2 || c.individualChallengeFinish === 3) {
    notes.push(`${c.individualChallengeFinish === 2 ? "2nd" : "3rd"} in an individual challenge`);
  }
  if (c.satOutOfChallenge === "yes") notes.push("sat out a challenge");
  if (c.chosenForReward === "yes") notes.push("chosen to join a reward");
  if (c.wonFireMaking === "yes") notes.push("won fire-making");
  if (c.learnedOfAdvantage === "yes") notes.push("privately learned of someone's idol/advantage");
  if (c.foundAdvantage === "yes") notes.push(`found ${c.advantageFoundName || "an advantage"}`);
  if (c.playedAdvantage === "yes") notes.push(`played ${c.advantagePlayedName || "an advantage"}`);
  if (typeof c.votesNullified === "number" && c.votesNullified > 0) notes.push(`nullified ${c.votesNullified} vote${c.votesNullified === 1 ? "" : "s"}`);
  if (typeof c.juryVotesReceived === "number") notes.push(`${c.juryVotesReceived} jury vote${c.juryVotesReceived === 1 ? "" : "s"}`);
  if (c.advantageUsedAgainstThem === "yes") notes.push("advantage used against them");
  if (c.wentOnJourney === "yes") notes.push("went on a journey");
  if (c.exiled === "yes") notes.push("exiled");
  notes.push(...since51(c));
  if (c.notableTwist) notes.push(c.notableTwist);
  return notes;
}

// The same, as sentences (semantic search read them until 2026-12-23; the rulebooks' golden test still does).
function researchSentences(c) {
  const notes = [];
  if (c.leftTheGame === "yes") notes.push(`left the game (${c.exitMethod || "method unknown"})`);
  if (typeof c.votesReceived === "number" && c.votesReceived > 0) notes.push(`received ${c.votesReceived} vote(s) at Tribal`);
  if (c.votedFor) notes.push(`voted for ${c.votedFor}`);
  if (c.wonIndividualImmunity === "yes") notes.push("won individual immunity");
  if (c.wonTribeImmunity === "yes") notes.push("was on the tribe that won immunity");
  if (c.wonIndividualReward === "yes") notes.push("won individual reward");
  if (c.wonTribeReward === "yes") notes.push("was on the tribe that won reward");
  if (c.individualChallengeFinish === 2 || c.individualChallengeFinish === 3) {
    notes.push(`finished ${c.individualChallengeFinish === 2 ? "2nd" : "3rd"} in an individual challenge`);
  }
  if (c.satOutOfChallenge === "yes") notes.push("sat out a challenge");
  if (c.chosenForReward === "yes") notes.push("chosen to join a reward");
  if (c.wonFireMaking === "yes") notes.push("won fire-making");
  if (c.learnedOfAdvantage === "yes") notes.push("privately learned of someone's idol/advantage");
  if (c.foundAdvantage === "yes") notes.push(`found ${c.advantageFoundName || "an advantage"}`);
  if (c.playedAdvantage === "yes") notes.push(`played ${c.advantagePlayedName || "an advantage"}`);
  if (typeof c.juryVotesReceived === "number") notes.push(`received ${c.juryVotesReceived} jury vote(s) at Final Tribal`);
  if (c.advantageUsedAgainstThem === "yes") notes.push("had an advantage used against them");
  if (c.wentOnJourney === "yes") notes.push("went on a journey");
  if (c.exiled === "yes") notes.push("was exiled");
  notes.push(...since51(c));
  if (c.notableTwist) notes.push(c.notableTwist);
  return notes;
}

// The data half (see define.js): plain JSON that a database row could hold.
const data = {
  id: 'survivor',
  name: 'Survivor',
  exitMethods,
  // What a new show on these rules calls its people and groups, until an admin says otherwise.
  terms: { castaway: 'Castaway', tribe: 'Tribe' },
  // The exit method that crowns the winner. Seeing it ends the season: no further episodes are
  // created, and the winner isn't a "loss" for replenish.
  winnerExitMethod: 'Sole Survivor',
  // Exits that mean reaching the end, not being knocked out: shown as finishers, never dimmed as out.
  endgameExitMethods: ['Lost Final Tribal (Jury Vote)', 'Sole Survivor'],
  events: scaledEvents(events),
  // Groups for the League Scoring table (overview/league-scoring-card.tsx), in this order -- also the
  // order a castaway's events read in Research and its episode tags: idols, then wins, then Tribal. Every event above
  // belongs to exactly one; anything left out would land in a trailing "Other".
  eventCategories: [
    { id: 'advantages', label: 'Idols & Advantages', events: ['idolFound', 'idolPlayed', 'learnedOfAdvantage', 'gaveAwayAdvantage', 'advantageTargeted', 'searchedAnotherPlayersBag'] },
    { id: 'challenges', label: 'Challenges', events: ['individualImmunity', 'challengeRunnerUp', 'challengeThird', 'tribeImmunity', 'rewardWin', 'chosenForReward', 'satOut'] },
    { id: 'tribal', label: 'Tribal Council', events: ['advantagesSavedFromVote', 'votesNegated', 'survivedVotes', 'votedWithMajority', 'zeroVotesSafe', 'votedAgainstMajority', 'playedShotInTheDark', 'shotInTheDarkSafe', 'votedOut'] },
    { id: 'twists', label: 'Journeys & Exile', events: ['wentOnJourney', 'lostVote', 'mutinied', 'wentToExile'] },
    { id: 'endgame', label: 'Endgame', events: ['finalist', 'juryVote', 'soleSurvivor', 'wonFireMaking', 'lostFireMaking', 'zeroJuryVotes'] },
    { id: 'leaving', label: 'Leaving the game', events: ['medevac', 'quit'] },
  ],
  // An episode's headline wins, at the top of its Recap (episode-recap.tsx). Tribe immunity is only
  // ever a tribe's, so a tribe shows as its tribe even when only some of it was logged. A reward can
  // go to a team picked for it (rewardWin counts either), so it shows as a tribe only when the whole
  // tribe won it -- otherwise by the winners' names.
  recap: [
    { label: 'Reward', events: ['rewardWin'] },
    { label: 'Immunity', events: ['tribeImmunity', 'individualImmunity'], tribeEvents: ['tribeImmunity'] },
  ],
  // The season has a merge, so episodes carry a post-merge flag and the UI offers it.
  hasMerge: true,
  // Players are in tribes, which can change (swaps, the merge) -- see GroupLogic.
  hasGroups: true,
  wiki: {
    // Bumped when the episodes read asks for something new, so cached reads are re-done once (see
    // wiki-sync.js's cachedExtraction). 2: tribe changes (groupChanges).
    version: 2,
    // What a season page might call the two per-episode tables. Generous synonyms rather than one
    // hardcoded heading, because the Survivor wiki's "Season Summary" is another wiki's "Season
    // Overview".
    voteSections: ["Voting History", "Vote History", "Voting Table", "Votes", "Voting"],
    guideSections: ["Season Summary", "Season Overview", "Episode Guide", "Episode Table", "Episodes", "Summary"],
    // Each half is genuinely optional, but they cover different fields, so say what's missing rather
    // than quietly extracting less.
    missingVotesNote: "no voting table found -- idol plays and zero-vote-safes will be missing",
    missingGuideNote: "no episode guide found -- immunity and reward wins will be missing",
    eventTypes: wikiEventTypes,
    // More eliminations than this in one episode is flagged for a second look: a double boot is rare
    // and explicit, and it's exactly what a misread rowspan would produce.
    routineEliminations: 1,
  },
  research: {
    checklist,
    episodeFields,
    searchHint: researchSearchHint,
    claims: researchClaims,
    // Before the merge each Tribal is one tribe's, so someone at it on another tribe is most likely a missed swap
    // (db/episode-research.js tribalGroupProblems).
    groupVotes: [
      { attended: 'attendedTribal', say: "{name} was at {group}'s Tribal but was still on {was}: added a move to {group} (reject it in review if that's wrong)" },
    ],
    // Holdings (docs/PLAN-cast-properties.md chunk 6b): who holds which idol or advantage, asked each episode (as its blocks compile).
    holdings: [{ twist: 'advantages', name: 'Idols and advantages', oneIsCalled: 'an idol or advantage' }],
  },
  rules: { research: researchRules, implied: impliedRules },
};

module.exports = defineFormat(data, {
  research: {
    entryProblems: researchEntryProblems,
    episodeProblems: researchEpisodeProblems,
    notes: researchNotes,
    sentences: researchSentences,
  },
});
