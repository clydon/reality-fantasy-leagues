// What a rulebook's answers build: its moments, the things that can happen and score
// (docs/PLAN-rulebooks-implementation.md 4.2, the mockup's generate / generateTwist / questionFor). A
// segment's answers build its moments, and so do twists, ways out and the finale; moments added by hand
// come on top. Nobody writes a rule: R2's compiler turns these into the engine's events and rules.
//
//   momentsFor(blocks) -> [{ id, label, from, defaultPoints, ask?, auto?, custom?, answeredBy, reliability?, tags?, off?, per? }]
//
//   from          where it comes from: { segment } | { twist } | { wayOut } | { finale: true }, plus { custom }
//                 for a moment added by hand (with its segment or twist when it happens during one)
//   ask           what research asks to know it: { key, type: 'answer' | 'integer' | 'number' | 'string', question }.
//                 Several moments can share one question (a vote's "who got votes"). A count of times is an
//                 integer; an amount that needn't be whole (innings pitched, a judge's score) a number.
//                 Either scores per unit (rulebook-compile.js, rules.js `per`), unless the ask says `when`:
//                 the test its number passes to score once ({ equals: 2 }: came 2nd; { greaterThan: 0 }).
//   also          yes-or-no asks that score it too, any one of them (a group's win that counts as winning it)
//   needs         asks that must be yes as well (votes cancelled by an advantage they played)
//   unless        asks that mustn't be yes (zero votes at a vote their group's win skipped; a reward's winners)
//                 Each of these is a whole ask, { key, type, question, label }, which research is asked too.
//   exile         a side trip that takes them away from their group: recorded as the episode's exile, and
//                 scored from that record (the engine's ep.exiled)
//   asks          its words in a question, where its label says how it turned out ("cancelled votes, nobody saved": whether anybody was isn't asked)
//   instead       the moment this one stands in for (state-logic episodeEvents)
//   auto          known without asking about it: from how someone left, a role, or other answers
//   tags          what it says about someone's place in the game (moment-tags.js), from the structure that builds it
//                 (derivedTags), or the rulebook's own for it (momentNotes[id].tags; [] for none)
//   place         a finishing place, everybody's (a full order's `places`): its number is where they came, so it's never added up like a count
//   off           only with { includeOff: true }: built, but switched off (momentsOff, or a couch's own copy's
//                 momentNotes[id].off: Make it ours, step 6b part 3; or, on a story, what recaps can't be
//                 trusted with, whatever its rulebook says: story-moments.js)
//
// Ids are `${itemId}${Template}` ("immunityChallengeWon"), or the item's own id for a way out and a moment
// added by hand, so they never change when something is renamed. Suggested points come from the template
// unless the rulebook's `points` overrides them: each number below is in steps, and scale.js says how many points a step is. Plain CommonJS, browser-safe, like everything here.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { kindOf, partWord, cap, groupKinds, hasGroupWin, winsOf } = require('./rulebook-schema.js');
const { isReturn } = require('../stints.js');
const { pares, holdsOnStory } = require('./story-moments.js');
const { scaled, scaleOf } = require('./scale.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
// "Won the Immunity challenge" -> "won the Immunity challenge": a label inside a question.
const lc = (s) => (s && !/^[A-Z]{2}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s || '');
// "the Immunity challenge", and "the race" for a segment the show calls "The race"; a numbered one has none ("First in Day One": part-words.ts too).
const NUMBERED = /^(?:day|night|round|week|part|stage|heat|game|leg|match)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i;
const the = (name) => ((bare) => (NUMBERED.test(bare) ? bare : `the ${bare}`))(String(name || '').replace(/^the\s+/i, ''));
// An item's id inside a moment id: "tribalCouncil" -> "TribalCouncil".
const up = (id) => (id ? id.charAt(0).toUpperCase() + id.slice(1) : '');

/** What a play of an advantage that cancels votes started at, whatever it did, before 5.67. */
const BEFORE = { Played: 1 };
const WAY_POINTS = { out: -3, finalist: 2, winner: 5, ending: 3, outForOne: -2 };

/** The research question for a moment, in the mockup's words; a moment added by hand can bring its own. */
function questionFor(moment, blocks) {
  if (moment.question) return moment.question;
  const label = lc(moment.label);
  if (kindOf(blocks) === 'talk') return `Did it happen tonight: ${label}?`;
  const part = partWord(blocks).singular;
  const where = moment.where ? ` at ${the(moment.where)}` : '';
  if (moment.counted === 'eachTime') return `This ${part}, how many times did each person: ${label}${where}?`;
  if (moment.counted === 'perUnit') return `This ${part}, how much for each person: ${label}${where}?`;
  return `This ${part}, who ${label}${where}?`;
}

// A yes-or-no question about each person. A built moment's label isn't always a verb ("2nd in the Immunity
// challenge"), so each template says how to ask who: "came 2nd in the Immunity challenge".
function askWho(blocks, label, who) {
  if (kindOf(blocks) === 'talk') return `Did it happen tonight: ${lc(label)}?`;
  return `This ${partWord(blocks).singular}, who ${who || lc(label)}?`;
}

// The yes-or-no asks a segment's winners are known by: winning it alone, and being in the group that won it.
function wonAskOf(s, blocks) {
  if (!winsOf(s)) return null;
  const label = `Won ${the(s.name)}`;
  // (Teams drawn for it alone: everyone in the one that won it.)
  return { key: `${s.id}Won`, type: 'answer', question: askWho(blocks, label, s.takesPart === 'drawn' ? `won ${the(s.name)}, or was in the team drawn for it that won` : undefined), label };
}
function groupAskOf(s, blocks) {
  if (!hasGroupWin(s, blocks)) return null;
  const g = groupKinds(blocks)[0].singular;
  const label = `${cap(g)} won ${the(s.name)}`;
  return { key: `${s.id}GroupWon`, type: 'answer', question: askWho(blocks, label, `was in the ${g} that won ${the(s.name)}`), label };
}

function segmentMoments(s, blocks) {
  const out = [];
  const n = s.name;
  const part = partWord(blocks).singular;
  const make = (suffix, label, points, ask) => out.push({ id: `${s.id}${suffix}`, label, from: { segment: s.id }, defaultPoints: points, ask });
  const yes = (suffix, label, points, who) => make(suffix, label, points, { key: `${s.id}${suffix}`, type: 'answer', question: askWho(blocks, label, who) });
  if (s.decidedBy === 'nobody') return out;

  if (['result', 'judges', 'headToHead'].includes(s.decidedBy)) {
    const d = s.decides;
    const groupAsk = groupAskOf(s, blocks);
    // A group's win that counts as winning it: one moment, scored on either answer (Survivor's reward).
    const folded = !!groupAsk && s.groupWin === 'won' && winsOf(s);
    const wonAsk = wonAskOf(s, blocks);
    if (wonAsk) {
      make('Won', wonAsk.label, 2, { key: wonAsk.key, type: 'answer', question: wonAsk.question });
      if (folded) out[out.length - 1].also = [groupAsk];
    }
    if (d === 'topThree' && s.places === 'place') {
      // One number for each person, read as 2nd and 3rd (Survivor's individual challenge finish).
      const place = {
        key: `${s.id}Place`, type: 'integer', label: `Finishing place in ${the(n)}`,
        question: `This ${part}, where each person finished in ${the(n)}: 1 for the winner, 2 for the runner-up, 3 for third, only when a source gives the order. Null if they finished lower or it isn't reported.`,
      };
      make('Second', `2nd in ${the(n)}`, 1, { ...place, when: { equals: 2 } });
      make('Third', `3rd in ${the(n)}`, 0.5, { ...place, when: { equals: 3 } });
    } else if (d === 'topThree') {
      yes('Second', `2nd in ${the(n)}`, 1, `came 2nd in ${the(n)}`);
      yes('Third', `3rd in ${the(n)}`, 0.5, `came 3rd in ${the(n)}`);
    }
    if (d === 'bestAndWorst') {
      yes('Best', `Among the best at ${the(n)}`, 1, `was among the best at ${the(n)}`);
      yes('Worst', `Among the worst at ${the(n)}`, -1, `was among the worst at ${the(n)}`);
    }
    if (d === 'fullOrder') {
      yes('First', `First in ${the(n)}`, 2, `finished first in ${the(n)}`);
      yes('Last', `Last in ${the(n)}`, -1, `finished last in ${the(n)}`);
      if (s.places === 'place') {
        make('Place', `Place in ${the(n)}`, 0, {
          key: `${s.id}Place`, type: 'integer',
          question: `This ${part}, where did each person finish in ${the(n)}: 1 for first, 2 for second, and so on to the last of them, only when a source gives the order. Null if they weren't in it or it isn't reported.`,
        });
        out[out.length - 1].place = true;
      }
    }
    if (d === 'score') make('PerPoint', `Each point at ${the(n)}`, 0.1, { key: `${s.id}Score`, type: 'number', question: `This ${part}, what did each person score at ${the(n)}?` });
    if (s.decidedBy === 'headToHead' && s.onTheLine !== 'goingHome') yes('Lost', `Lost ${the(n)}`, -1);
    if (groupAsk && !folded) make('GroupWon', groupAsk.label, 1, { key: groupAsk.key, type: 'answer', question: groupAsk.question });
  } else if (s.decidedBy === 'vote') {
    if (s.voters === 'cast') {
      const votes = { key: `${s.id}VotesReceived`, type: 'integer', question: `This ${part}, how many votes did each person get at ${n}?` };
      const votedFor = { key: `${s.id}VotedFor`, type: 'string', question: `This ${part}, who did each person vote for at ${n}?` };
      make('ZeroVotes', `Zero votes at ${n}`, 0.5, votes);
      // A group whose win skips the vote was never at it, so it isn't safe there with zero votes (Survivor's tribe immunity).
      const skips = s.skippedBy ? groupAskOf(list(blocks.segments).find((x) => x.id === s.skippedBy), blocks) : null;
      if (skips) out[out.length - 1].unless = [skips];
      make('SurvivedVotes', `Received votes at ${n} and survived`, 1, votes);
      make('VotedWithMajority', 'Voted with the majority', 0.5, votedFor);
      make('VotedAgainstMajority', 'Voted against the majority', 0, votedFor);
    } else if (s.voters === 'secretGroup') {
      yes('TargetedSurvived', `Targeted at ${n} and survived`, 1, `was targeted at ${n} and survived`);
    } else {
      yes('Bottom', `In the bottom at ${n}`, -1, `was in the bottom at ${n}`);
      yes('Saved', `Saved at ${n}`, 1, `was saved at ${n}`);
    }
  } else if (s.decidedBy === 'pick' && s.replaced === true) {
    // One of those at risk picked to be safe, and someone named in their place (Big Brother's Veto meeting: 2.8b).
    yes('Saved', `Saved at ${the(n)}`, 1, `was the one saved at ${the(n)}`);
    yes('Replacement', `Named as the replacement at ${the(n)}`, -0.5, `was named as the replacement at ${the(n)}, in place of whoever was saved`);
  } else if (s.decidedBy === 'pick') {
    // How many it picks, when the rulebook says (Big Brother's 2 nominees: 2.8a), so research knows how many to name.
    const many = Number.isInteger(s.picks) ? ` (${s.picks} ${s.picks === 1 ? 'is' : 'are'} picked)` : '';
    if (s.onTheLine === 'goingHome' && s.picked === 'leaves') {
      // Whoever is picked is out, and leaving is its own moment (the way out it causes): a second one for the same fact scored it
      // twice, and "Picked at the Traitors' Turret" read as being made a Traitor (the user, 2026-12-15).
    } else if (s.onTheLine === 'goingHome' && s.picked === 'stays') {
      // Picked is safe, so it says so: "picked" alone could be either.
      yes('Picked', `Picked to stay at ${the(n)}`, 1, `was picked to stay at ${the(n)}${many}`);
      yes('PickedFirst', `Picked first to stay at ${the(n)}`, 2, `was the first picked to stay at ${the(n)}`);
      yes('NotPicked', `Not picked to stay at ${the(n)}`, -1, `wasn't picked to stay at ${the(n)}`);
    } else if (s.onTheLine === 'atRisk') {
      // A pick that puts whoever it picks on the line builds only the moment it names (the user, 2026-11-28): being picked,
      // in the pick's own words and scored as being put on the line; not picked first, not passed over, and not a second
      // moment for the same fact (Big Brother's nominations, The Amazing Race's Driver's Seat).
      // Said as what it does to them ("picked" alone could be a prize).
      // (Short: past 36 letters a label is never asked as a question, show-calls.ts LONG_LABEL.)
      yes('Picked', `At risk at ${the(n)}`, -0.5, `was put at risk at ${the(n)}${many}`);
    } else {
      yes('Picked', `Picked at ${the(n)}`, 1, `was picked at ${the(n)}${many}`);
      yes('PickedFirst', `Picked first at ${the(n)}`, 2, `was picked first at ${the(n)}`);
      yes('NotPicked', `Not picked at ${the(n)}`, -1, `wasn't picked at ${the(n)}`);
    }
  }

  if (s.onTheLine === 'advantage') yes('EarnedAdvantage', `Earned an advantage at ${the(n)}`, 2);
  if (s.onTheLine === 'reward' && !/reward/i.test(n)) yes('SharedReward', `Shared the reward from ${the(n)}`, 0.5);
  // A pick says it with its one moment (above); anything else that puts someone on the line, with this one.
  if (s.onTheLine === 'atRisk' && s.decidedBy !== 'pick') yes('AtRisk', `Put at risk at ${the(n)}`, -0.5, `was put at risk at ${the(n)}`);
  return out;
}

/**
 * The vote an advantage's cancelled votes are taken from, so what cancelling them did can be worked out (rules.js votesCancelled): the cast's own, one that somebody goes home by. The week's
 * rather than the finale's. Null where the advantage cancels none, where how many isn't asked, or where no vote sends anybody home.
 */
function cancelsAt(t, blocks) {
  if (!t || t.type !== 'advantage' || !list(t.does).includes('cancelsVotes') || t.cancelled === 'yesNo') return null;
  const causes = (s) => list(blocks.waysOut).some((w) => w.means !== 'outForOne' && w.cause && typeof w.cause === 'object' && w.cause.segment === s.id);
  const votes = list(blocks.segments).filter((s) => s.decidedBy === 'vote' && s.voters === 'cast' && causes(s));
  return votes.find((s) => s.phase !== 'finale') || votes[0] || null;
}

function twistMoments(t, blocks) {
  const out = [];
  const make = (suffix, label, points, ask) => out.push({ id: `${t.id}${suffix}`, label, from: { twist: t.id }, defaultPoints: points, ...(ask ? { ask } : { auto: true }) });
  const yes = (suffix, label, points, who) => make(suffix, label, points, { key: `${t.id}${suffix}`, type: 'answer', question: askWho(blocks, label, who) });
  const one = t.oneIsCalled || 'one';
  if (t.type === 'secretRole') {
    const [secret, other] = list(t.roles);
    if (secret && other) {
      // Role-aware votes, for every vote by the cast that sends someone home: known from who voted for whom and
      // the roles the show revealed (today's voteByRole), so nothing more is asked.
      for (const s of list(blocks.segments).filter((x) => x.decidedBy === 'vote' && x.voters === 'cast' && x.onTheLine === 'goingHome')) {
        make(`CaughtAt${up(s.id)}`, `As a ${other}, voted out a ${secret} at ${s.name}`, 6);
        // The right vote on a night the table got it wrong (the user, 2026-12-30): never beside CaughtAt for the same vote.
        make(`SpottedAt${up(s.id)}`, `As a ${other}, voted for a ${secret} at ${s.name}, who stayed in`, 2);
        make(`FooledAt${up(s.id)}`, `As a ${secret}, voted out a ${other} at ${s.name}`, 0.5);
        // The same vote where it was one of their own (the user, 2026-12-30: every different fact is tracked, then judged): the hunters getting it wrong costs a
        // little, so following the crowd to a wrong vote comes to nothing beside "Voted with the majority"; the secret side voting one of theirs out keeps them hidden,
        // and is the best sign of one playing well (docs/RESEARCH-traitors-scoring-values.md), so it's worth what catching one is.
        make(`WrongAt${up(s.id)}`, `As a ${other}, voted out another ${other} at ${s.name}`, -0.5);
        make(`TurnedAt${up(s.id)}`, `As a ${secret}, voted out another ${secret} at ${s.name}`, 6);
      }
    }
    if (secret && t.canSwitch === 'recruited') {
      make('Recruited', `Recruited as a ${secret}`, 1);
      yes('TurnedDown', `Refused to become a ${secret}`, 1, `was offered the chance to become a ${secret} and refused`);
    }
    if (secret && t.revealed === 'atFinale') make('MadeFinale', `Reached the finale as a ${secret}`, 3);
  } else if (t.type === 'advantage') {
    const does = list(t.does);
    yes('Got', `Got ${one}`, 2);
    // Played one: a moment, and what votes it cancelled can need.
    const played = { key: `${t.id}Played`, type: 'answer', question: askWho(blocks, `Played ${one}`), label: `Played ${one}` };
    // One that cancels votes is worth what it did (the user, 2026-12-30: "Idol played correctly that prevented someone from elimination"): one play earns one of saving somebody who would have gone
    // home, cancelling votes that made no difference, or nothing. Which is worked out from the votes, never asked. Playing it is recorded all the same.
    const cancels = does.includes('cancelsVotes');
    const vote = cancelsAt(t, blocks);
    make('Played', played.label, cancels ? 0 : 1, { key: played.key, type: 'answer', question: played.question });
    if (vote) {
      make('SavedFromVote', `Played ${one} that saved someone from going home`, 5);
      out[out.length - 1].instead = `${t.id}CancelledVotes`;
    }
    if (cancels && t.cancelled !== 'yesNo') {
      // How many votes it cancelled, for whoever played one: it scores once it cancelled any (Survivor's votes nullified).
      make('CancelledVotes', `Played ${one} that cancelled votes${vote ? ', nobody saved' : ''}`, 2, {
        key: `${t.id}VotesCancelled`, type: 'integer', label: `Votes cancelled by ${one} they played`, when: { greaterThan: 0 },
        question: `This ${partWord(blocks).singular}, if each person played ${one}, how many votes it cancelled: 0 if none. Null if they played nothing or it isn't reported.`,
      });
      out[out.length - 1].needs = [played];
      if (vote) out[out.length - 1].asks = `Played ${one} that cancelled votes`;
    } else if (cancels) yes('CancelledVotes', `Played ${one} that cancelled votes`, 2);
    if (does.includes('keepsSafe')) yes('SavedBy', `Saved by ${one}`, 2, `was saved by ${one}`);
    if (does.includes('savesSomeone')) yes('SavedSomeone', `Used ${one} to save someone`, 1);
    if (does.includes('hurtsSomeone')) yes('UsedAgainst', `Had ${one} used against them`, -1);
    if (does.includes('extraVote')) yes('ExtraVote', 'Cast an extra vote', 1);
    if (does.includes('skipsATask')) yes('SkippedTask', `Skipped a task with ${one}`, 1);
    // On whom (2.8d): the other side of a save or a hurt, so one entry says who played it, then on whom (a U-Turn).
    if (t.onWhom === true && does.includes('savesSomeone')) yes('SavedByOther', `Saved by ${one} someone else played`, 1, `was saved by ${one} someone else played`);
    if (t.onWhom === true && does.includes('hurtsSomeone')) yes('PlayedOnSomeone', `Played ${one} on someone`, 1, `played ${one} on someone else`);
    if (t.lasts === 'untilPlayed') yes('WentHomeHolding', `Went home holding ${one}`, -1);
  } else if (t.type === 'comeback') {
    if (t.who === 'peopleWhoLeft') {
      // This one puts them back in the game (docs/PLAN-returns.md; lib/game/stints.js reads its id), so it's always asked.
      yes('CameBack', 'Came back into the game', 2);
      yes('SentHomeAgain', 'Sent home again', -1, 'was sent home again');
      // Where they wait has a way out of its own: a duel lost there, a sail raised, the last way back closed.
      if (t.place) yes('OutForGood', `Out of ${t.place} for good`, 0, `left ${t.place} for good (lost there, quit, or the last way back into the game went to somebody else)`);
    } else yes('Arrived', 'Arrived partway through', 0);
    if (t.how === 'winHeadToHead') yes('WonWayBack', 'Won their way back', 3);
  } else if (t.type === 'sideTrip') {
    const canGet = list(t.canGet);
    if (t.away === 'yes') {
      // Away from their group while still in the game: the episode records it, and that record scores (Exile Island).
      yes('Went', `Sent to ${one}`, 1, `was sent to ${one}`);
      out[out.length - 1].exile = true;
    } else yes('Went', `Went on ${one}`, 1);
    if (canGet.includes('advantage')) yes('CameBackWithAdvantage', `Came back from ${one} with an advantage`, 2);
    if (canGet.includes('disadvantage')) yes('LostSomething', `Lost something on ${one}`, -1);
  }
  return out;
}

function wayMoments(w, blocks) {
  if (w.means === 'outForOne') {
    // Only this race or event: not a way out of the season, so research is asked.
    const question = `This ${partWord(blocks).singular}, who's down as "${w.name}"?`;
    return [{ id: w.id, label: w.name, from: { wayOut: w.id }, defaultPoints: WAY_POINTS.outForOne, ask: { key: w.id, type: 'answer', question } }];
  }
  return [{ id: w.id, label: w.name, from: { wayOut: w.id }, defaultPoints: WAY_POINTS[w.means] ?? 0, auto: true }];
}

function finaleMoments(blocks) {
  const f = blocks.season && blocks.season.finale;
  if (!f || f.decidedBy !== 'juryVote') return [];
  return [
    { id: 'finaleJuryVote', label: 'Each jury vote received', from: { finale: true }, defaultPoints: 0.5, auto: true },
    { id: 'finaleNoJuryVotes', label: 'Finalist with no jury votes', from: { finale: true }, defaultPoints: -2, auto: true },
  ];
}

function customMoment(m, blocks) {
  const seg = m.during && m.during.segment ? list(blocks.segments).find((s) => s.id === m.during.segment) : null;
  const twist = m.during && m.during.twist ? list(blocks.twists).find((t) => t.id === m.during.twist) : null;
  const from = { custom: m.id, ...(seg ? { segment: seg.id } : twist ? { twist: twist.id } : {}) };
  const type = m.counted === 'yesNo' ? 'answer' : m.counted === 'perUnit' ? 'number' : 'integer';
  // A segment is a place in the episode ("at the Reward challenge"); a twist isn't, so it adds nothing to the question.
  const question = questionFor({ label: m.label, question: m.question, counted: m.counted, where: seg ? seg.name : null }, blocks);
  // `uses`: scored from a question the rulebook already asks (its key), rather than one of its own (rulebook-compile.js).
  const key = typeof m.uses === 'string' && m.uses ? m.uses : m.id;
  // Not for whoever won the segment it happens during, alone or in the group that won (chosen to join a reward).
  const winners = m.exceptWinners === true && seg ? [wonAskOf(seg, blocks), groupAskOf(seg, blocks)].filter(Boolean) : [];
  // Per amount: how much one unit is (the amount research answers is divided by it before it scores).
  const per = m.counted === 'perUnit' && Number.isFinite(m.per) && m.per > 0 && m.per !== 1 ? m.per : null;
  return {
    id: m.id, label: m.label, ...(typeof m.short === 'string' && m.short.trim() ? { short: m.short.trim() } : {}), from, defaultPoints: 0, custom: true, ask: { key, type, question }, answeredBy: m.answeredBy,
    ...(key !== m.id ? { uses: key } : {}), ...(m.reliability ? { reliability: m.reliability } : {}), ...(winners.length ? { unless: winners } : {}),
    ...(per ? { per } : {}),
    // G1 part 4: a season's added moment, asked from this episode on (formats/added-moments.js).
    ...(Number.isInteger(m.addedFrom) ? { addedFrom: m.addedFrom } : {}),
    // A couch's own moment our AI looks up, from this episode on (own-looks.ts).
    ...(Number.isInteger(m.aiFrom) ? { aiFrom: m.aiFrom } : {}),
    // A talk show's moment research also names one of the cast for, if it was one (2.8e).
    ...(m.who === 'optional' ? { who: 'optional' } : {}),
  };
}

/**
 * What a built moment says about someone's place in the game (moment-tags.js), from the structure that builds it: a vote
 * that sends someone home or puts them at risk (votes against them survived, none against them, voted with the majority,
 * targeted there and survived, in the bottom), being put at risk, winning safety, and protection carried into a later vote
 * (an advantage that keeps them safe or cancels votes and lasts past the episode: got one, played one, the votes it
 * cancelled). Null for the rest, and for a moment added by hand: the rulebook can give any moment its own
 * (momentNotes[id].tags).
 */
function derivedTags(m, blocks) {
  if (m.custom) return null;
  const is = (item, suffix) => m.id === `${item.id}${suffix}`;
  const seg = m.from.segment ? list(blocks.segments).find((s) => s.id === m.from.segment) : null;
  if (seg) {
    if (seg.decidedBy === 'vote' && (seg.onTheLine === 'goingHome' || seg.onTheLine === 'atRisk')) {
      if (is(seg, 'ZeroVotes')) return ['safe', 'safety'];
      if (is(seg, 'SurvivedVotes')) return ['danger', 'safety'];
      if (is(seg, 'VotedWithMajority')) return ['safe'];
      if (is(seg, 'TargetedSurvived') || is(seg, 'Bottom')) return ['danger'];
    }
    if (seg.onTheLine === 'safety' && is(seg, 'Won')) return ['threat', 'safety'];
    if (seg.onTheLine === 'atRisk' && is(seg, 'AtRisk')) return ['danger'];
    // Picked by a pick that puts them on the line (the nominations).
    if (seg.decidedBy === 'pick' && seg.onTheLine === 'atRisk' && is(seg, 'Picked')) return ['danger'];
    // Saved from risk, and named in their place (a replaced pick: 2.8b).
    if (seg.decidedBy === 'pick' && seg.replaced === true && is(seg, 'Saved')) return ['safety'];
    if (seg.decidedBy === 'pick' && seg.replaced === true && is(seg, 'Replacement')) return ['danger'];
    return null;
  }
  const twist = m.from.twist ? list(blocks.twists).find((t) => t.id === m.from.twist) : null;
  if (twist && twist.type === 'advantage' && twist.lasts !== 'oneEpisode' && list(twist.does).some((d) => d === 'keepsSafe' || d === 'cancelsVotes')) {
    if (is(twist, 'Got')) return ['protectionGained'];
    if (is(twist, 'Played') || is(twist, 'CancelledVotes') || is(twist, 'SavedFromVote')) return ['protectionUsed'];
  }
  return null;
}

// A moment's short name (docs/PLAN-player-stats.md 1.4, two words or so), from what built it: a segment's or a twist's suffix says
// what happened ("SurvivedVotes": "Survived votes"), so the chip it sits under (the segment, the twist) says where. A short reads alone
// under its chip: plain words, never an abbreviation or a phrase cut off (docs/PLAN-watch-along-split.md W7; a show's table heads are
// its labels in full words now, and scripts/dev-test/check-moment-shorts.js flags any that don't read). A way out, a moment added by hand: its own name, cut to its first words. The rulebook's own
// (momentNotes[id].short, the desk's to change) wins.
const SEGMENT_SHORT = {
  Won: 'Won', Second: '2nd', Third: '3rd', Best: 'Best', Worst: 'Worst', First: 'First', Last: 'Last', Place: 'Place', PerPoint: 'Points', Lost: 'Lost',
  ZeroVotes: 'No votes', SurvivedVotes: 'Survived votes', VotedWithMajority: 'With majority', VotedAgainstMajority: 'Against majority',
  TargetedSurvived: 'Targeted, survived', Bottom: 'Bottom', Saved: 'Saved', Replacement: 'Replaced', Picked: 'Picked', PickedFirst: 'Picked first',
  NotPicked: 'Not picked', EarnedAdvantage: 'Earned advantage', SharedReward: 'Shared reward', AtRisk: 'At risk',
};
const TWIST_SHORT = {
  Got: 'Got one', Played: 'Played one', CancelledVotes: 'Cancelled votes', SavedFromVote: 'Play saved someone', SavedBy: 'Saved by one', SavedSomeone: 'Saved someone',
  UsedAgainst: 'Used on them', ExtraVote: 'Extra vote', SkippedTask: 'Skipped a task', SavedByOther: 'Saved by another', PlayedOnSomeone: 'Played on someone',
  WentHomeHolding: 'Went home with one', Recruited: 'Recruited', TurnedDown: 'Refused', MadeFinale: 'Made the finale', CameBack: 'Came back',
  SentHomeAgain: 'Sent home again', OutForGood: 'Out for good', Arrived: 'Arrived', WonWayBack: 'Won way back', Went: 'Went', CameBackWithAdvantage: 'Came back with one',
  LostSomething: 'Lost something',
};
// A moment's own words as a short name until research writes one: a leading "A"/"The" dropped, whole when it's four words and 24 letters or fewer
// (the schema's own limit), else the deed with a whole phrase after it dropped ("Apologized to another cast member": "Apologized";
// "A guest complains about the food": "Guest complains"), else its first words up to about 20 letters, never ending on a small word.
const SMALL = new Set(['a', 'an', 'the', 'of', 'to', 'for', 'at', 'in', 'on', 'or', 'and', 'with', 'by', 'from', 'about', 'during', 'as', 'that', 'is', 'their', 'his', 'her', 'into']);
const PHRASE = /^(at|in|during|on|from|to|of|about|with|by|for)$/i;
function firstWords(s) {
  const words = String(s || '').trim().split(/\s+/).filter(Boolean);
  if (words.length > 1 && /^(a|an|the)$/i.test(words[0])) words.shift();
  let out = [];
  // The longest deed that ends where a whole phrase begins (and that phrase adds no second deed: "and survived").
  let cut = -1;
  for (let i = words.length - 1; i >= 1 && cut < 0; i--) {
    if (!PHRASE.test(words[i]) || words.slice(i + 1).some((w) => /^(and|but|without)$/i.test(w))) continue;
    if (i <= 4 && words.slice(0, i).join(' ').length <= 24) cut = i;
  }
  if (words.length <= 4 && words.join(' ').length <= 24) out = words;
  else if (cut > 0) out = words.slice(0, cut);
  else {
    for (const w of words) {
      if ([...out, w].join(' ').length > 20) break;
      out.push(w);
    }
    if (!out.length) out = [words[0]];
  }
  while (out.length > 1 && SMALL.has(out[out.length - 1].toLowerCase())) out.pop();
  const t = out.join(' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

// Research's own short name for a moment drops the little words ("Met creature", of "Encountered a magical creature": on Harry Potter's Tonight it read as somebody's name; the user,
// 2026-12-26). The one its whole name has goes back: "Met a creature", "Found a secret", "Lost her temper". Only before a thing the whole name ends a phrase on, never before a word
// that describes the next ("Guest complaint", of "Got a guest complaint").
const LITTLE = /^(a|an|the|his|her|their|its)$/i;
const plainWord = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '');
function withLittleWord(short, label) {
  const w = short.split(/\s+/);
  const whole = String(label || '').trim().split(/\s+/);
  if (w.length < 2 || w.some((x) => SMALL.has(x.toLowerCase()) || LITTLE.test(x))) return short;
  const last = w[w.length - 1];
  const at = whole.findIndex((x, k) => k > 0 && plainWord(x).startsWith(plainWord(last)));
  if (plainWord(last).length < 3 || at < 1) return short;
  const j = [at - 1, at - 2].find((k) => k > 0 && LITTLE.test(whole[k]));
  const next = whole[at + 1] && plainWord(whole[at + 1]);
  // What stands between the little word and the thing is what the short one has before it: the phrase starts there. Or it runs on past the thing ("a cold dish"). Or what's before it is no
  // deed: the whole name has it further on ("Runway reveal", of "Did a costume reveal on the runway").
  const before = plainWord(w[w.length - 2]);
  if (j === undefined || (j === at - 2 && plainWord(whole[at - 1]) === before) || (next && !SMALL.has(next) && !/[,;:.]$/.test(whole[at])) || whole.some((x, k) => k > at && plainWord(x) === before)) return short;
  const said = [...w.slice(0, -1), /^an?$/i.test(whole[j]) ? (/^[aeiou]/i.test(last) ? 'an' : 'a') : whole[j].toLowerCase(), last].join(' ');
  return said.length <= 24 ? said : short;
}

function shortOf(m, blocks) {
  const from = m.from || {};
  if (from.custom) return typeof m.short === 'string' && m.short.trim() ? withLittleWord(m.short.trim(), m.label) : firstWords(m.label);
  if (from.segment) {
    const suffix = m.id.slice(String(from.segment).length);
    if (suffix === 'GroupWon') {
      const g = groupKinds(blocks)[0];
      const word = g && typeof g.singular === 'string' && g.singular.trim() ? g.singular.trim() : 'Group';
      return `${cap(word)} won`;
    }
    return SEGMENT_SHORT[suffix] || firstWords(m.label);
  }
  if (from.twist) {
    const suffix = m.id.slice(String(from.twist).length);
    const t = list(blocks && blocks.twists).find((x) => x.id === from.twist);
    const [secret, other] = list(t && t.roles);
    if (/^CaughtAt/.test(suffix) && secret) return `Caught ${lc(secret)}`;
    if (/^SpottedAt/.test(suffix) && secret) return `Spotted ${lc(secret)}`;
    if (/^FooledAt/.test(suffix) && other) return `Fooled ${lc(other)}`;
    if (/^WrongAt/.test(suffix)) return 'Wrong vote';
    if (/^TurnedAt/.test(suffix) && secret) return `Voted out own ${lc(secret)}`.length <= 24 ? `Voted out own ${lc(secret)}` : 'Voted out their own';
    return TWIST_SHORT[suffix] || firstWords(m.label);
  }
  if (from.finale) return m.id === 'finaleJuryVote' ? 'Jury votes' : m.id === 'finaleNoJuryVotes' ? 'No jury votes' : firstWords(m.label);
  return firstWords(m.label);
}

/**
 * Every moment the rulebook builds, in the order a points page lists them: each segment's, then the moments
 * added by hand during it; each twist's, then its own added ones; the ways out; the finale's; then the moments
 * added by hand anywhere. `includeOff` keeps the ones switched off (momentsOff), marked `off`. `places`: with where everybody came in a full order
 * (`place`), whose number is a place: a result to record and to draw, never one to score, call, chase or bet on, so nobody's offered it unasked. `asWas`: what each started at before
 * points were scaled (scale.js) and a play was worth what it did, for telling a price the app wrote then (db/prices.js).
 */
function momentsFor(blocks, { includeOff = false, places = includeOff, asWas = false } = {}) {
  if (!blocks || typeof blocks !== 'object') return [];
  const customs = list(blocks.customMoments);
  const during = (key, id) => customs.filter((m) => m.during && m.during[key] === id).map((m) => customMoment(m, blocks));
  const offFrom = (item) => new Set(list(item && item.momentsOff));
  const all = [];
  for (const s of list(blocks.segments)) {
    const off = offFrom(s);
    all.push(...segmentMoments(s, blocks).map((m) => (off.has(m.id) ? { ...m, off: true } : m)), ...during('segment', s.id));
  }
  for (const t of list(blocks.twists)) {
    const off = offFrom(t);
    // (Somebody back in the game is a result, not only a score: switched off, it's worth nothing and still asked.)
    all.push(...twistMoments(t, blocks).map((m) => (!off.has(m.id) ? m : isReturn(m.id) ? { ...m, defaultPoints: 0 } : { ...m, off: true })), ...during('twist', t.id));
  }
  for (const w of list(blocks.waysOut)) all.push(...wayMoments(w, blocks));
  const finaleOff = offFrom(blocks.season && blocks.season.finale);
  all.push(...finaleMoments(blocks).map((m) => (finaleOff.has(m.id) ? { ...m, off: true } : m)));
  all.push(...customs.filter((m) => !m.during).map((m) => customMoment(m, blocks)));

  const points = (blocks.points && typeof blocks.points === 'object' && blocks.points) || {};
  const notes = (blocks.momentNotes && typeof blocks.momentNotes === 'object' && blocks.momentNotes) || {};
  const kind = kindOf(blocks);
  const starts = (m) => (asWas ? (m.from.twist && BEFORE[m.id.slice(m.from.twist.length)]) ?? m.defaultPoints : scaled(m.defaultPoints, scaleOf(blocks)));
  // Switched off where it's built, or by a note (a couch's own copy chooses what counts whatever builds it); on a story, whatever doesn't hold is (story-moments.js).
  const story = pares(blocks);
  const isOff = (m) => !!m.off || !!(notes[m.id] && notes[m.id].off) || (story && !holdsOnStory(m, blocks));
  return all
    .filter((m) => (includeOff || !isOff(m)) && (places || !m.place))
    .map((m) => (isOff(m) && !m.off ? { ...m, off: true } : m))
    .map((m) => {
      const note = notes[m.id] || {};
      // Who answers: a moment added by hand says; a built one is research's unless research rated it otherwise.
      // A talk show's moments are the league's to call as it watches (the design plan's layer zero).
      const answeredBy = m.answeredBy || note.answeredBy || (m.auto ? undefined : kind === 'talk' ? 'league' : 'research');
      const reliability = m.reliability || note.reliability;
      // The rulebook's own say for this moment ([] for none), else what its structure says.
      const tags = Array.isArray(note.tags) ? note.tags : derivedTags(m, blocks);
      const short = typeof note.short === 'string' && note.short.trim() ? note.short.trim() : shortOf(m, blocks);
      return {
        ...m,
        short,
        defaultPoints: Object.prototype.hasOwnProperty.call(points, m.id) && !m.place ? points[m.id] : starts(m),
        ...(answeredBy ? { answeredBy } : {}),
        ...(reliability ? { reliability } : {}),
        ...(tags ? { tags: [...tags] } : {}),
      };
    });
}

module.exports = { momentsFor, questionFor, the, cancelsAt, withLittleWord };
