// The Traitors format. See survivor.js for the shape every format has, and docs/PLAN-show-formats.md
// for the confirmed catalog and the wiki investigation this is built on (US4 completed, US5 live).
//
// Two things set it apart from Survivor:
//
//   * ROLES. Everyone is a Faithful unless made a Traitor -- chosen at the start, or recruited later.
//     A role is recorded as a per-episode fact (episode.roles, like exile), so it reaches a league
//     through the same reveal-gated decisions as everything else: a league catching up doesn't learn
//     who the Traitors are before it reaches the episode that showed it.
//
//   * IMPLIED EVENTS. Being murdered, reaching the end, winning, being caught as a Traitor and being
//     recruited are all facts the league already holds as an exit or a role. They score through
//     impliedEvents rather than as separately reviewed events, so correcting an exit (Banished ->
//     Murdered) can't leave a stale event behind. Such events are marked `implied` and can't be
//     added by hand.

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js
const { defineFormat } = require('./define.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
const { scaledEvents } = require('./scale.js');

const exitMethods = ['Banished', 'Murdered', 'Left the game', 'Finalist', 'Winner', 'Other'];

// Role values a decision can record. Both mean "is a Traitor from this episode on"; the second is
// also the recruited event.
const ORIGINAL = 'Traitor';
const RECRUITED = 'Recruited Traitor';

// Point values, balanced as a set over 20 finished English-language seasons (US, UK, AU, CA, NZ, IE)
// -- the evidence and the variants tried are in docs/RESEARCH-traitors-scoring-values.md. The aims:
//   * Voting out a Traitor is the clearest sign of good play (people who do it go furthest), so it and
//     its Traitor mirror carry the most weight among the weekly events.
//   * A Traitor's season should be worth about what a Faithful's is. Traitors can't catch Traitors and
//     are never murdered, so without turnedOnTraitor and zeroVotes they scored a fifth of a Faithful.
//   * Shields are mostly luck (past shields don't predict the next) and some missions hand out a dozen,
//     so they're worth 2, half a Traitor catch.
//   * In an exclusive league one team owns the eventual winner outright, and owning them already
//     decides most leagues (they last longest and pile up the Traitor vote events), so those events are lower there: in mock drafts the owner's chance falls from 80% to 70%.
//   * The win itself is kept small in every league (6): at 20 it decided which team won a shared
//     league in a quarter of mock seasons, on one episode.
// Everything is on a x2 scale so the smallest step is 0.5 -- doubling changes no standings.
// Every value is a default: a league's own settings override it, and 0 switches a category off.
// Murdered stays 0: it usually means the Traitors saw you as a threat, and nobody can see it coming
// to bench you. Being banished either way, or walking out, costs points.
// `tags` say what a moment means for someone's place in the game (moment-tags.js), which the computer players read. A
// shield is gone by the next night, so it's no protection carried into a vote; and The Traitors has no Safety ranking.
const events = [
  // --- Missions ---
  { id: 'shieldWon', label: 'Won a shield or immunity', defaultPoints: 2 },
  { id: 'wonPower', label: 'Won a mission power (Dagger, Seer...)', defaultPoints: 4 },
  { id: 'missionStandout', label: 'Credited with carrying a mission', defaultPoints: 2 },
  // Tracked, not scored: a shield given away is generosity or a Traitor's tell, and the data can't say which.
  { id: 'gaveShield', label: 'Gave their shield to someone else', defaultPoints: 0 },
  { id: 'missionBlunder', label: 'Blamed for a mission failure or lost money', defaultPoints: -1 },
  // --- Murder & the Turret ---
  { id: 'shieldSavedThem', label: 'Chosen for murder but saved by a shield', defaultPoints: 4 },
  { id: 'onMurderShortlist', label: 'On the murder shortlist and survived the night', defaultPoints: 1, tags: ['danger'] },
  // Lower than a formal shortlist: recaps report the turret's options most weeks, so it's frequent.
  { id: 'consideredForMurder', label: 'Considered for murder by the Traitors and survived', defaultPoints: 0.5, tags: ['danger'] },
  { id: 'declinedRecruitment', label: "Turned down the Traitors' offer", defaultPoints: 2 },
  { id: 'recruited', label: 'Recruited as a Traitor', defaultPoints: 4, implied: true },
  { id: 'murdered', label: 'Murdered', defaultPoints: 0, implied: true },
  // --- Round Table ---
  // Every banishment vote and every case that led to one scores by what the voter (or leader) and the
  // banished person were (the voteByRole and caseLeadByRole rules), so each side is credited for its
  // own job.
  // Voting out a Faithful is good Traitor play, but for a Faithful it's 0, not a penalty: the average
  // Faithful casts 2 such votes a season, and penalising them made every measure worse. LEADING that
  // case is one person's deliberate push, so misleading the table does cost a little.
  { id: 'votedOutTraitor', label: 'As a Faithful, voted for a Traitor who was banished', defaultPoints: 4, tags: ['safe'] },
  { id: 'turnedOnTraitor', label: 'As a Traitor, voted out a fellow Traitor', defaultPoints: { exclusive: 3, shared: 4 } },
  { id: 'traitorVotedOutFaithful', label: 'As a Traitor, voted for a Faithful who was banished', defaultPoints: { exclusive: 0.5, shared: 1 } },
  { id: 'votedOutFaithful', label: 'As a Faithful, voted for a Faithful who was banished', defaultPoints: 0 },
  // The right vote on a night the table got it wrong (2026-12-30): it goes with going far (+0.19), a good deal less than a catch does (+0.51).
  { id: 'votedForTraitor', label: 'As a Faithful, voted for a Traitor who stayed', defaultPoints: 1 },
  { id: 'ledCaseAgainstTraitor', label: 'As a Faithful, led the case that banished a Traitor', defaultPoints: 2 },
  { id: 'ledCaseAgainstPartner', label: 'As a Traitor, led the case that banished a fellow Traitor', defaultPoints: 2 },
  { id: 'framedFaithful', label: 'As a Traitor, led the case that banished a Faithful', defaultPoints: 2 },
  { id: 'ledCaseAgainstFaithful', label: 'As a Faithful, led the case that banished a Faithful', defaultPoints: -1 },
  { id: 'accusedAtRoundTable', label: 'Accused at the Round Table and survived it', defaultPoints: 1, tags: ['danger'] },
  { id: 'survivedRoundTable', label: 'Received banishment votes but survived', defaultPoints: 1, tags: ['danger'] },
  { id: 'zeroVotes', label: 'At the Round Table, zero votes against', defaultPoints: 1, tags: ['safe'] },
  { id: 'banishedAsFaithful', label: 'Banished as a Faithful', defaultPoints: -6, implied: true },
  { id: 'banishedAsTraitor', label: 'Banished as a Traitor (caught)', defaultPoints: -6, implied: true },
  // --- Leaving and the end ---
  { id: 'leftGame', label: 'Left the game', defaultPoints: -10, implied: true },
  { id: 'finalist', label: 'Reached the end as a Finalist', defaultPoints: 4, implied: true },
  // A Faithful who reached the end only to lose the pot to a Traitor. In 20 seasons that's every
  // finalist who didn't win (when the Faithfuls win, everyone left shares it), so without this the
  // finalist points were, in practice, points for being fooled. Nets a fooled finalist +2.
  { id: 'fooledToTheEnd', label: 'Finalist who lost to a Traitor (fooled to the end)', defaultPoints: -2, implied: true },
  // Banished in the finale (the last Round Table or the Fire of Truth) instead of the usual -6:
  // reaching the final handful is an achievement, the same reasoning as Survivor's lost fire-making.
  { id: 'banishedInFinale', label: 'Banished in the finale', defaultPoints: -2, implied: true },
  { id: 'seasonWinner', label: 'Won the season', defaultPoints: 6, implied: true },
  // On top of the win: Traitors won 12 of the 20 seasons studied, but rarely without a fight, and
  // usually alone. Smaller in an exclusive league, where one team owns the winner outright.
  { id: 'wonAsTraitor', label: 'Won the season as a Traitor (bonus)', defaultPoints: 2, implied: true },
];

// Events that follow from what an episode already records (rules.js). An exit's `role` fact is the
// role the leaver held as of the episode; `finale` is whether the episode crowns someone.
const impliedRules = [
  { whenExit: 'Murdered', award: 'murdered' },
  { whenExit: 'Finalist', award: 'finalist' },
  // A Faithful finalist in a finale a Traitor won: looks across the finalists, so it's a built-in.
  { whenExit: 'Finalist', when: { fact: 'role', isNot: ORIGINAL }, builtIn: 'roleWonEpisode', role: ORIGINAL, award: 'fooledToTheEnd' },
  { whenExit: 'Winner', award: 'seasonWinner' },
  { whenExit: 'Winner', when: { fact: 'role', is: ORIGINAL }, award: 'wonAsTraitor' },
  { whenExit: 'Banished', when: { fact: 'finale', is: 'yes' }, award: 'banishedInFinale' },
  { whenExit: 'Banished', when: { all: [{ fact: 'finale', is: 'no' }, { fact: 'role', is: ORIGINAL }] }, award: 'banishedAsTraitor' },
  { whenExit: 'Banished', when: { all: [{ fact: 'finale', is: 'no' }, { fact: 'role', isNot: ORIGINAL }] }, award: 'banishedAsFaithful' },
  { whenExit: 'Left the game', award: 'leftGame' },
  { whenRole: RECRUITED, award: 'recruited' },
];

// ---------- wiki ----------
// What's left for the old wiki read (gone 2026-10-29; its code 2026-12-23): the names stored formats and rulebooks still carry.
const wikiEventTypes = ['shieldWon'];

// ---------- research (db/episode-research.js) ----------
// The main source for this show: trusted recap sites, read through the research call or the copy-paste
// prompt. docs/RESEARCH-traitors-events.md has which facts recaps report reliably and why. As with the
// wiki, the checklist asks for what the recaps SAY (who voted for whom, who accused whom, who's a
// Traitor), and the Round Table outcomes are worked out from them (the research rules), not asked for.

const checklist = [
  { key: 'name', type: 'string', description: "The contestant's full name, exactly as given in the list you were sent." },

  // --- leaving the game ---
  {
    key: 'leftTheGame', type: 'answer',
    description:
      "Did this person leave the game permanently in THIS episode (murdered, banished, left, or the " +
      "finale)?",
  },
  {
    key: 'exitMethod', type: 'exitMethod', nullable: true,
    description: "How they left, if they left. Null if they did not leave.",
  },

  // --- roles ---
  {
    key: 'isTraitor', type: 'answer',
    description:
      "Was this person a Traitor at this episode's Round Table (or, with no Round Table, by the end of " +
      "the episode)? Recaps tell the audience who the Traitors are, including anyone recruited. 'no' " +
      "for a Faithful.",
  },
  {
    key: 'becameTraitor', type: 'answer',
    description:
      "Did they START playing as a Traitor in THIS episode by being chosen by the host, or by entering " +
      "the game as a Traitor? Not someone recruited by the other Traitors (that's recruitedAsTraitor), " +
      "and 'no' for someone who was already a Traitor before this episode.",
  },
  {
    key: 'recruitedAsTraitor', type: 'answer',
    description: "Did they become a Traitor this episode by accepting a recruitment offer or an ultimatum?",
  },
  {
    key: 'declinedRecruitment', type: 'answer',
    description: "Did they turn DOWN a recruitment offer from the Traitors this episode and stay a Faithful?",
  },

  // --- the Round Table ---
  { key: 'attendedRoundTable', type: 'answer', description: "Did they attend a Round Table this episode?" },
  {
    key: 'votesReceived', type: 'integer', nullable: true,
    description:
      "How many banishment votes were cast against them this episode. 0 if they attended and got none. " +
      "Only when a source gives the count or every vote; null if it only gives the winning margin, or " +
      "no Round Table.",
  },
  {
    key: 'votedFor', type: 'stringList', nullable: true,
    description:
      "Everyone they voted to banish this episode, one per banishment vote in order (a finale can have " +
      "several: the Round Table, then each Banish Again). If there was a revote, their vote in the " +
      "FINAL round. Empty if they didn't vote. Only votes a source attributes to them. Each written " +
      "exactly as that person's name appears in the list you were sent. Null if unknown.",
  },
  {
    key: 'accusedBy', type: 'stringList', nullable: true,
    description:
      "Who made a case against them AT the Round Table this episode: named them as a suspect and argued " +
      "for it. Not castle gossip away from the table, and not just a vote cast without saying why. " +
      "Empty if nobody did. Each written exactly as that person's name appears in the list you were " +
      "sent. Null if unknown.",
  },

  // --- missions ---
  {
    key: 'wonShield', type: 'answer',
    description:
      "Did they hold a shield, immunity or an antidote protecting them from murder this episode -- won " +
      "in the mission, given to them by another player, or passed to them in a chain of safety?",
  },
  {
    key: 'gaveShield', type: 'answer',
    description: "Did they give a shield they had won or controlled to SOMEONE ELSE this episode?",
  },
  {
    key: 'wonPower', type: 'answer',
    description: "Did they win a special power in a mission this episode (the Dagger, the Seer, or a new one)?",
  },
  { key: 'powerName', type: 'string', nullable: true, description: "The power they won, in the show's own words. Null if none." },
  {
    key: 'missionStandout', type: 'answer',
    description:
      "Does a source credit them with carrying this episode's mission (the key player behind its " +
      "success)? Only what a recap says, not your judgement.",
  },
  {
    key: 'missionBlunder', type: 'answer',
    description:
      "Does a source blame them for a mission failure or lost money this episode (eliminated first, " +
      "quit early, a wrong answer that cost the pot)? Only what a recap says, not your judgement.",
  },

  // --- murder ---
  {
    key: 'onMurderShortlist', type: 'answer',
    description:
      "Were they on a formal murder shortlist or at-risk pool the show named this episode (the " +
      "Traitors' shortlist, the coffins, the cage, the people left unprotected)? Not just anyone " +
      "without a shield.",
  },
  {
    key: 'consideredForMurder', type: 'answer',
    description:
      "Was this person, a Faithful, reported as one of the options the Traitors discussed murdering " +
      "this episode, apart from any formal shortlist? Only when a recap names them.",
  },
  {
    key: 'shieldSavedThem', type: 'answer',
    description: "Did the Traitors choose to murder them this episode, only for a shield to block it?",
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

const episodeFields = [
  { key: 'roundTableHeld', type: 'answer' },
  { key: 'murderHappened', type: 'answer' },
];

const researchSearchHint = [
  "Search for this episode's recaps. Look for: who was murdered and banished, and whether they were",
  "Traitors; who voted for whom and who made the case against whom at the Round Table; the mission,",
  "who held shields, and who the recaps credit or blame for it; any murder shortlist and who the",
  "Traitors considered murdering; and any recruitment. Then answer the checklist for every person above.",
  "",
  "An event belongs to the episode where its outcome is REVEALED. A vote that ends on a cliffhanger",
  "belongs to the episode that shows who was banished; a recruitment offered at the end of one episode",
  "and accepted in the next belongs to the next; a shortlist whose murder is revealed next episode",
  "belongs to the next.",
];

// A list answer as a list. A research run from before votedFor took several names stored it as one.
const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean);

function researchEntryProblems(entry) {
  const problems = [];
  const n = entry.name;
  if (entry.attendedRoundTable === "no" && Number.isInteger(entry.votesReceived) && entry.votesReceived > 0) {
    problems.push(`${n}: ${entry.votesReceived} votes against someone who didn't attend the Round Table`);
  }
  if (entry.attendedRoundTable === "no" && listOf(entry.votedFor).length) {
    problems.push(`${n}: a vote from someone who didn't attend the Round Table`);
  }
  if (entry.wonShield === "yes" && entry.exitMethod === "Murdered") {
    problems.push(`${n}: murdered despite holding a shield`);
  }
  if (entry.shieldSavedThem === "yes" && entry.wonShield !== "yes") {
    problems.push(`${n}: saved by a shield they aren't marked as holding`);
  }
  if (entry.isTraitor === "yes") {
    for (const k of ["onMurderShortlist", "consideredForMurder", "shieldSavedThem"]) {
      if (entry[k] === "yes") problems.push(`${n}: ${k} for a Traitor (not scored)`);
    }
  }
  if (entry.becameTraitor === "yes" && entry.recruitedAsTraitor === "yes") {
    problems.push(`${n}: both chosen as a Traitor and recruited -- it's one or the other`);
  }
  if (entry.declinedRecruitment === "yes" && entry.recruitedAsTraitor === "yes") {
    problems.push(`${n}: both turned down and accepted recruitment`);
  }
  if (entry.missionStandout === "yes" && entry.missionBlunder === "yes") {
    problems.push(`${n}: both carried and blamed for the mission`);
  }
  if (entry.wonPower === "yes" && !entry.powerName) {
    problems.push(`${n}: won a power but didn't say which`);
  }
  return problems;
}

const researchClaims = [
  "leftTheGame", "wonShield", "becameTraitor", "recruitedAsTraitor", "declinedRecruitment", "gaveShield", "wonPower",
  "missionStandout", "missionBlunder", "onMurderShortlist", "consideredForMurder", "shieldSavedThem",
];

// ---------- scoring rules (rules.js) ----------

const yes = (answer) => ({ answer, is: 'yes' });
const notYes = (answer) => ({ answer, isNot: 'yes' });
// What research says someone was, from any answer that settles it: a Traitor if any answer says so,
// a Faithful only when isTraitor says no, and otherwise unknown.
const IS_TRAITOR = { any: [yes('isTraitor'), yes('recruitedAsTraitor'), yes('becameTraitor')] };
const NOT_TRAITOR = { answer: 'isTraitor', is: 'no' };
const STAYED = notYes('leftTheGame');
// Lived through the Round Table: still in, or at the finale (where everyone leaves that night one way or another) there to the end.
const NOT_BANISHED = { any: [STAYED, ...['Finalist', 'Winner'].map((x) => ({ answer: 'exitMethod', is: x }))] };
// Danger from the Traitors only means something for a Faithful (or someone not known to be a Traitor)
// who lived through the night.
const SAFE_FAITHFUL = [{ not: IS_TRAITOR }, STAYED];
// Every banishment vote and every case that led to one scores by what both sides were. Either role
// unknown: no event, never a guess.
const BY_ROLE = { exitMethod: 'Banished', isRole: IS_TRAITOR, notRole: NOT_TRAITOR };

// Exits aren't staged from here (episode-research.js stages the elimination itself), so neither are
// the events they imply. The Round Table outcomes need everyone's answers, so they're built-ins.
const researchRules = [
  { when: { all: [yes('becameTraitor'), notYes('recruitedAsTraitor')] }, stage: 'role', role: ORIGINAL },
  { when: yes('recruitedAsTraitor'), stage: 'role', role: RECRUITED },
  { when: yes('declinedRecruitment'), award: 'declinedRecruitment' },

  { when: yes('wonShield'), award: 'shieldWon' },
  { when: yes('gaveShield'), award: 'gaveShield' },
  { when: yes('wonPower'), award: 'wonPower' },
  { when: yes('missionStandout'), award: 'missionStandout' },
  { when: yes('missionBlunder'), award: 'missionBlunder' },

  { when: { all: [...SAFE_FAITHFUL, yes('shieldSavedThem')] }, award: 'shieldSavedThem' },
  { when: { all: [...SAFE_FAITHFUL, yes('onMurderShortlist')] }, award: 'onMurderShortlist' },
  // The weaker signal only when the stronger one isn't there.
  { when: { all: [...SAFE_FAITHFUL, notYes('onMurderShortlist'), yes('consideredForMurder')] }, award: 'consideredForMurder' },

  { when: { all: [{ answer: 'votesReceived', greaterThan: 0 }, NOT_BANISHED] }, award: 'survivedRoundTable' },
  { when: { all: [yes('attendedRoundTable'), { answer: 'votesReceived', equals: 0 }, NOT_BANISHED] }, award: 'zeroVotes' },
  { when: { all: [{ answer: 'accusedBy', present: true }, NOT_BANISHED] }, award: 'accusedAtRoundTable' },

  {
    builtIn: 'voteByRole', votes: 'votedFor', ...BY_ROLE,
    roleOnRole: 'turnedOnTraitor', otherOnRole: 'votedOutTraitor', roleOnOther: 'traitorVotedOutFaithful', otherOnOther: 'votedOutFaithful', otherOnRoleStayed: 'votedForTraitor',
  },
  {
    builtIn: 'caseLeadByRole', accusations: 'accusedBy', ...BY_ROLE,
    roleOnRole: 'ledCaseAgainstPartner', otherOnRole: 'ledCaseAgainstTraitor', roleOnOther: 'framedFaithful', otherOnOther: 'ledCaseAgainstFaithful',
  },
];

// One person's answers as short phrases for a reviewer, listing only what happened.
function researchNotes(c) {
  const notes = [];
  const votes = listOf(c.votedFor);
  const accusers = listOf(c.accusedBy);
  if (c.leftTheGame === "yes") notes.push(`OUT — ${c.exitMethod || "method unknown"}`);
  if (c.isTraitor === "yes") notes.push("Traitor");
  if (c.becameTraitor === "yes") notes.push("chosen as a Traitor");
  if (c.recruitedAsTraitor === "yes") notes.push("became a Traitor");
  if (c.declinedRecruitment === "yes") notes.push("turned down recruitment");
  if (typeof c.votesReceived === "number" && c.votesReceived > 0) notes.push(`${c.votesReceived} vote${c.votesReceived === 1 ? "" : "s"} against`);
  if (votes.length) notes.push(`voted ${votes.join(", then ")}`);
  if (accusers.length) notes.push(`accused by ${accusers.join(", ")}`);
  if (c.wonShield === "yes") notes.push("shield / immunity");
  if (c.gaveShield === "yes") notes.push("gave a shield away");
  if (c.wonPower === "yes") notes.push(`won ${c.powerName || "a power"}`);
  if (c.missionStandout === "yes") notes.push("carried the mission");
  if (c.missionBlunder === "yes") notes.push("blamed for the mission");
  if (c.onMurderShortlist === "yes") notes.push("on the murder shortlist");
  if (c.consideredForMurder === "yes") notes.push("considered for murder");
  if (c.shieldSavedThem === "yes") notes.push("shield blocked a murder");
  if (c.notableTwist) notes.push(c.notableTwist);
  return notes;
}

// The same, as sentences (semantic search read them until 2026-12-23; the rulebooks' golden test still does).
function researchSentences(c) {
  const notes = [];
  const votes = listOf(c.votedFor);
  const accusers = listOf(c.accusedBy);
  if (c.leftTheGame === "yes") notes.push(`left the game (${c.exitMethod || "method unknown"})`);
  if (c.becameTraitor === "yes") notes.push("was chosen as a Traitor");
  if (c.recruitedAsTraitor === "yes") notes.push("became a Traitor");
  if (c.declinedRecruitment === "yes") notes.push("turned down the Traitors' recruitment offer");
  if (typeof c.votesReceived === "number" && c.votesReceived > 0) notes.push(`received ${c.votesReceived} vote(s) at the Round Table`);
  if (votes.length) notes.push(`voted for ${votes.join(", then ")}`);
  if (accusers.length) notes.push(`was accused at the Round Table by ${accusers.join(", ")}`);
  if (c.wonShield === "yes") notes.push("won a shield or immunity");
  if (c.gaveShield === "yes") notes.push("gave their shield to someone else");
  if (c.wonPower === "yes") notes.push(`won ${c.powerName || "a mission power"}`);
  if (c.missionStandout === "yes") notes.push("carried the mission");
  if (c.missionBlunder === "yes") notes.push("was blamed for a mission failure");
  if (c.onMurderShortlist === "yes") notes.push("was on the murder shortlist");
  if (c.consideredForMurder === "yes") notes.push("was considered for murder by the Traitors");
  if (c.shieldSavedThem === "yes") notes.push("was saved from murder by a shield");
  if (c.notableTwist) notes.push(c.notableTwist);
  return notes;
}

// The data half (see define.js): plain JSON that a database row could hold.
const data = {
  id: 'traitors',
  name: 'The Traitors',
  exitMethods,
  // What a new show on these rules calls its people and groups, until an admin says otherwise.
  terms: { castaway: 'Contestant', tribe: 'Team' },
  winnerExitMethod: 'Winner',
  // Exits that mean reaching the end, not being knocked out: shown as finishers, never dimmed as out.
  endgameExitMethods: ['Finalist', 'Winner'],
  // (In steps above: scale.js says what one is worth.)
  events: scaledEvents(events),
  // Groups for the League Scoring table (overview/league-scoring-card.tsx), in this order.
  eventCategories: [
    { id: 'missions', label: 'Missions', events: ['shieldWon', 'wonPower', 'missionStandout', 'gaveShield', 'missionBlunder'] },
    { id: 'turret', label: 'Murder & the Turret', events: ['shieldSavedThem', 'onMurderShortlist', 'consideredForMurder', 'recruited', 'declinedRecruitment', 'murdered'] },
    {
      id: 'roundTable',
      label: 'Round Table',
      events: [
        'votedOutTraitor', 'turnedOnTraitor', 'traitorVotedOutFaithful', 'votedOutFaithful', 'votedForTraitor',
        'ledCaseAgainstTraitor', 'ledCaseAgainstPartner', 'framedFaithful', 'ledCaseAgainstFaithful',
        'accusedAtRoundTable', 'survivedRoundTable', 'zeroVotes', 'banishedAsFaithful', 'banishedAsTraitor',
      ],
    },
    { id: 'leaving', label: 'Leaving the game', events: ['leftGame'] },
    { id: 'endgame', label: 'Endgame', events: ['seasonWinner', 'wonAsTraitor', 'finalist', 'fooledToTheEnd', 'banishedInFinale'] },
  ],
  // An episode's headline wins, at the top of its Recap (episode-recap.tsx).
  recap: [{ label: 'Shield', events: ['shieldWon'] }],
  hasMerge: false,
  hasGroups: false,
  roles: {
    // What everyone is until a role decision says otherwise.
    default: 'Faithful',
    values: [ORIGINAL, RECRUITED],
  },
  wiki: {
    voteSections: ["Voting History", "Vote History", "Voting"],
    // The "guide" half here is the Contestants table: exits, results and factions.
    guideSections: ["Contestants", "Contestant Info", "Cast", "Players"],
    missingVotesNote: "no voting table found -- shields and Round Table votes will be missing",
    missingGuideNote: "no contestants table found -- exits and Traitors will be missing",
    // Faction is a secret role, not a grouping -- read as one it would hand every league the list of
    // Traitors as "tribes" the moment the cast is approved.
    castNote:
      "The Faction column (Traitor / Faithful) is a secret role, NOT a group: never report it as a tribe " +
      "or as anyone's tribeName. This show has no groups unless the table has a separate team column.",
    eventTypes: wikiEventTypes,
    // A murder and a banishment is an ordinary episode here, so only flag more than that.
    routineEliminations: 2,
  },
  research: {
    checklist,
    episodeFields,
    searchHint: researchSearchHint,
    claims: researchClaims,
    // Holdings (chunk 6b): who holds a shield, asked each episode (as its blocks compile).
    holdings: [{ twist: 'shields', name: 'Shields', oneIsCalled: 'a shield' }],
  },
  rules: { research: researchRules, implied: impliedRules },
};

module.exports = defineFormat(data, {
  roles: {
    // Which role a recorded value makes someone.
    roleFor: () => 'Traitor',
  },
  research: {
    entryProblems: researchEntryProblems,
    notes: researchNotes,
    sentences: researchSentences,
  },
});
