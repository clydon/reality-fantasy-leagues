// A rulebook's blocks compiled to the engine's format data (docs/PLAN-rulebooks-implementation.md 4.3): the
// FormatData every league, the research pipeline and scoring already run on. The blocks say what can happen;
// this writes the events, categories, research checklist and rules that make it score.
//
//   compileRulebook(blocks, { aliases?, id?, reader?, base?, phaseStarts? }) -> { data, problems, warnings }
//   formatForRulebook(data, reader?) -> the runtime format (index.js)
//
// FROM THE BLOCKS. Each moment is an event (its id through `aliases.events`, so a built-in's recorded events
// keep their ids), with its tags (what it says about someone's place in the game, which the computer players and the
// Safety ranking read: rulebook-moments.js, moment-tags.js); each way out an exit method (through `aliases.exits`); each question a moment asks a
// checklist field, and a yes-or-no one a research rule. A count scores once per unit (rules.js `per`): a whole
// number for "each time", any number for an amount that needn't be whole (innings pitched). A way out is an
// implied rule, and so is a jury finale. A vote by the cast adds who was there, how many votes each got and who
// each voted for, and scores the majority through the votedForLeaver built-in. A secret role (one per
// rulebook) adds the role questions, records the roles research reports, and scores votes by role through
// voteByRole. A talk show's moments are about the night, not a person, so they're episode-level answers
// (episode games score them, step 12), with nothing awarded to anyone.
//
// A SHOW'S OWN CONDITIONS (docs/PLAN-start-a-game-gpt.md S1). A moment can carry more than its own question
// (rulebook-moments.js): other answers that score it too (`also`: a group's win that counts as winning), that must
// be yes (`needs`: votes cancelled by an advantage they played) or mustn't be (`unless`: zero votes at a vote their
// group's win skipped; chosen for a reward they didn't win), and a number's own test (`ask.when`: came 2nd). Every
// question a condition reads is asked. A side trip away from the group is the episode's exile record, and scores
// from it; a finalist way out the winner reached too awards them as well. Whoever left isn't scored for how they
// voted, as they aren't for votes against them.
//
// THE QUESTIONS' KEYS AND WORDS. `aliases.questions` maps a question these blocks build to the key stored answers
// already use ("tribalCouncilAttended" -> "attendedTribal"), beside the event and exit maps, so research answered
// before keeps reading. The rulebook's `research` block can give a question research's own words, say a yes needs
// no source, ask questions besides that score nothing (each with a type and its words), and set the search hint. It
// also says how each answer reads to a reviewer (`note`, `sentence`, `shown`: research-review.js). Every show but a talk
// show or a sport is asked an anything-else question (`notableTwist`), where research also says what its sources disagree
// on, as every built-in is. On a base, the base's questions keep the base's words and search hint (the legacy freeze asks what
// it always asked).
//
// RESEARCH'S CHECKS (docs/PLAN-start-a-game-gpt.md S2). Answers that contradict each other are caught from the blocks'
// structure, for any show: a vote by the cast checks votes against someone who wasn't there, everyone at it on zero
// (cleared), and the votes against people against the people voting; asked whether it was held (`<segment>Held`, a
// question asked besides), it clears attendance when it wasn't; skipped by a group's win, it clears that group's
// attendance (and research fills in a missed group move, `groupVotes`). Winning a segment that keeps you safe and going
// home by a vote, finishing 1st and not winning, and votes cancelled by an advantage nobody played are reported. The
// research block's `checks` give a check its own words, its own condition, or switch it off, and add checks of their
// own (a condition on one person's answers); one that reads a question these blocks don't ask is left out, with a
// warning. On a base, the base's checks stay (a built-in's code half has its own).
//
// ON TOP OF THE DATA IT WAS FROZEN FROM. A rulebook migrated from a format (decision 2's legacy freeze: a
// built-in's data half, or a stored format's) compiles with that data as its `base`, and a built-in `reader`
// brings its family's. Every event the blocks still build keeps the base's own rules, questions, label and
// place, so recorded answers and events mean what they always did, and the reader's code half (which reads
// its family's questions by name) keeps working. Only what the blocks add is compiled from them; what they
// drop takes its rules with it. Unedited, a built-in compiles to its own scoring exactly
// (tests/rulebook-golden.test.js).
//
// PHASE GATING. A moment from a segment held in one phase of the season (`often: 'onePhase'`) only scores while
// that phase runs: from its start (the block's episode, or `phaseStarts`, the season's confirmed starts) to the
// episode before the next phase's. While its start isn't known nothing in it scores (decision 5: a missing
// result shows up in review, a wrong one silently rescores), and research is asked, episode by episode, whether
// it began (`phaseStarted`). A finale-only segment isn't gated: the finale isn't a phase with a start, and
// nothing in it can happen earlier. A segment that runs through several phases (`from`, `until`) is gated the same way
// where it begins; one that's over by a phase nobody has confirmed yet goes on scoring until somebody does.
//
// `problems` is formatProblems' verdict, plus two moments landing on one event id: for valid blocks it should
// be empty, and anything there is a compiler bug. `warnings` are what someone reading the rulebook should know.
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const Formats = require('./index.js');
const { formatProblems } = require('./define.js');
const { BUILT_INS } = require('./rules.js');
const { formatIdFor } = require('./proposal.js');
const { kindOf, partWord, blockLabel, cap, camelId, groupKinds } = require('./rulebook-schema.js');
const { momentsFor, the, cancelsAt } = require('./rulebook-moments.js');
const { checksProblems, renamePlaceholders, renameAnswers } = require('./research-review.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
const up = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const yes = (answer) => ({ answer, is: 'yes' });
const notYes = (answer) => ({ answer, isNot: 'yes' });

const VOTE_SUFFIXES = ['ZeroVotes', 'SurvivedVotes', 'VotedWithMajority', 'VotedAgainstMajority'];
const FINISH = ['finalist', 'winner', 'ending'];

/** Each phase's episodes: { [phaseId]: { from, until } }, until null while open, the whole entry null while its start is unknown. */
function phaseRanges(blocks, phaseStarts = {}) {
  const phases = list(blocks && blocks.season && blocks.season.phases);
  const starts = phases.map((p) => {
    if (Number.isInteger(phaseStarts[p.id]) && phaseStarts[p.id] >= 1) return phaseStarts[p.id];
    return p.starts && p.starts.type === 'episode' && Number.isInteger(p.starts.n) ? p.starts.n : null;
  });
  const ranges = {};
  phases.forEach((p, i) => {
    const from = starts[i];
    // A later phase whose start is known ends this one before it, even past one whose start isn't.
    const later = starts.slice(i + 1).filter((n) => n != null && n > (from || 0));
    ranges[p.id] = from == null ? null : { from, until: later.length ? Math.min(...later) - 1 : null };
  });
  return ranges;
}

/** The episodes a segment is part of the show: { from, until } (until null while it goes on), null while the phase it begins with has no known start.
 *  One held in one phase is that phase's; the finale isn't a phase with a start, so one held in it is every episode's as far as this knows. */
function segmentRange(seg, ranges) {
  const known = (id) => (id && id in ranges ? ranges[id] : undefined);
  if (seg && seg.often === 'onePhase') return known(seg.phase) === undefined ? { from: 1, until: null } : ranges[seg.phase];
  const [from, until] = [known(seg && seg.from), known(seg && seg.until)];
  if (from === null) return null;
  return { from: from ? from.from : 1, until: until ? until.from - 1 : null };
}

/** What a phase says of the groups: undefined when it says nothing (they go on as they were), null when nobody's in one from it on, else their kind. */
function phaseGroups(p) {
  if (p && p.groups !== undefined) return p.groups;
  return list(p && p.changes).includes('groupsEnd') ? null : undefined;
}
/**
 * What everyone's in by episode n: { type, singular, change } with the phase that made them so and its first episode ({ phase, from }; phase null
 * for what the season starts with), or null for nobody in one. A reshuffle after they ended brings the season's own kind back.
 */
function groupsAt(blocks, phaseStarts, n) {
  const cast = (blocks && blocks.cast && blocks.cast.groups) || null;
  const ranges = phaseRanges(blocks, phaseStarts || {});
  const started = list(blocks && blocks.season && blocks.season.phases).filter((p) => ranges[p.id] && ranges[p.id].from <= n).sort((a, b) => ranges[a.id].from - ranges[b.id].from);
  let now = { groups: cast, phase: null, from: 1 };
  for (const p of started) {
    const g = phaseGroups(p);
    if (g !== undefined) now = { groups: g, phase: p.id, from: ranges[p.id].from };
    else if (!now.groups && list(p.changes).includes('groupsReshuffle')) now = { groups: cast, phase: p.id, from: ranges[p.id].from };
  }
  return now.groups ? { ...now.groups, phase: now.phase, from: now.from } : null;
}
/**
 * Whether the season's groups are over by episode n: a phase that ends them (Survivor's merge, `groupsEnd`; or one that says nobody's in a group
 * from it on) has started by then, and no phase started since makes new ones. Research can leave everyone on their old group (the merged tribe's
 * moves rejected), so readers of "the groups now" ask this rather than trust what's recorded.
 */
function groupsEndAt(blocks, phaseStarts, n) {
  const phases = list(blocks && blocks.season && blocks.season.phases);
  const ranges = phaseRanges(blocks, phaseStarts || {});
  let ended = false;
  const started = phases.filter((p) => ranges[p.id] && ranges[p.id].from <= n).sort((a, b) => ranges[a.id].from - ranges[b.id].from);
  for (const p of started) {
    const g = phaseGroups(p);
    if (g === null) ended = true;
    else if (g || list(p.changes).includes('groupsReshuffle')) ended = false;
  }
  return ended;
}

function compileRulebook(blocks, { aliases = {}, id, reader, base, phaseStarts = {} } = {}) {
  const b = blocks || {};
  const legacy = base || (Formats.BUILT_IN_READERS.includes(reader) ? Formats.FORMATS[reader].data : null);
  const warnings = [];
  const problems = [];
  const kind = kindOf(b);
  const talk = kind === 'talk';
  const part = partWord(b).singular;
  const ev = (mid) => (aliases.events && aliases.events[mid]) || mid;
  const exitName = (w) => (aliases.exits && aliases.exits[w.id]) || w.name;
  // A question's key as stored answers have it, and the conditions on it.
  const qk = (key) => (aliases.questions && aliases.questions[key]) || key;
  const Y = (key) => yes(qk(key));
  const N = (key) => notYes(qk(key));
  // How research asks, from the rulebook's own research block: a question's words, and whether a yes needs a source.
  const said = isObj(b.research) && isObj(b.research.questions) ? b.research.questions : {};
  const wordsOf = (key) => (isObj(said[key]) && typeof said[key].words === 'string' && said[key].words.trim() ? said[key].words : null);
  // How an answer reads to a reviewer, in the research block's words: its placeholders and condition on the stored keys.
  const reviewWords = (key) => {
    const q = isObj(said[key]) ? said[key] : {};
    const out = {};
    for (const k of ['note', 'sentence']) if (q[k] === false || (typeof q[k] === 'string' && q[k].trim())) out[k] = q[k] === false ? false : renamePlaceholders(q[k], qk);
    if (isObj(q.shown)) out.shown = renameAnswers(q.shown, qk);
    return out;
  };
  const segs = list(b.segments);
  const segById = new Map(segs.map((s) => [s.id, s]));
  const twists = list(b.twists);
  const moments = momentsFor(b, { places: true });
  const legacyEvents = new Map(legacy ? legacy.events.map((e) => [e.id, e]) : []);
  // An event the base already scores keeps the base's own rules and questions.
  const covered = (eid) => legacyEvents.has(eid);

  // ---------- who, and how they leave ----------
  const groups = groupKinds(b)[0];
  const terms = { castaway: cap((b.cast && b.cast.singular) || 'contestant'), tribe: cap((groups && groups.singular) || 'group') };
  const ways = list(b.waysOut);
  const wayOf = new Map(ways.map((w) => [w.id, w]));
  const exitWays = ways.filter((w) => w.means !== 'outForOne');
  // The base's order first (its pickers and research schema list them that way), anything new after.
  const inOrder = (names) => (legacy ? [...legacy.exitMethods.filter((x) => names.includes(x)), ...names.filter((x) => !legacy.exitMethods.includes(x))] : names);
  const compiledExits = [...new Set(exitWays.map(exitName))];
  const exitMethods = [...inOrder(compiledExits).filter((x) => x !== 'Other'), 'Other'];
  const winner = exitWays.find((w) => w.means === 'winner');
  const winners = [...new Set(exitWays.filter((w) => w.means === 'winner').map(exitName))];
  const endgameExitMethods = inOrder([...new Set(exitWays.filter((w) => FINISH.includes(w.means)).map(exitName))]);

  // ---------- events ----------
  const secretTwists = twists.filter((t) => t.type === 'secretRole' && list(t.roles).length >= 2);
  const secret = secretTwists[0] || null;
  for (const t of secretTwists.slice(1)) warnings.push(`${t.name}: a rulebook has one secret role, so it's left out`);
  // Known from how someone left, the finale's jury votes, or a role recorded as a fact: the engine derives them.
  const roleFact = (m) => !!secret && m.from.twist === secret.id && !m.ask && (m.id === `${secret.id}Recruited` || m.id === `${secret.id}MadeFinale`);
  const roleVote = (m) => !!secret && m.from.twist === secret.id && !m.ask && !roleFact(m);
  const isImplied = (m) => (m.from.wayOut && wayOf.get(m.from.wayOut).means !== 'outForOne') || !!m.from.finale || roleFact(m) || !!m.exile;
  const fromBlocks = [];
  const seenIds = new Map();
  for (const m of moments) {
    const eid = ev(m.id);
    if (seenIds.has(eid)) {
      problems.push(`events: ${m.id} and ${seenIds.get(eid)} are both ${eid}`);
      continue;
    }
    seenIds.set(eid, m.id);
    // Its tags always, [] for none: only data from before tags reads the built-ins' by id (index.js momentTags), never a moment
    // added by hand whose id happens to be one of theirs.
    // `unit`: a per-amount moment's per how much (the engine divides the amount by it: state-logic eventPoints).
    fromBlocks.push({ id: eid, label: m.label, defaultPoints: m.defaultPoints, ...(isImplied(m) ? { implied: true } : {}), ...(m.per ? { unit: m.per } : {}), tags: m.tags || [], ...(m.instead ? { instead: ev(m.instead) } : {}) });
  }
  const pts = new Map(fromBlocks.map((e) => [e.id, e.defaultPoints]));
  // What a play did comes as two moments, one of them standing in for the other: on a base from before there were two, the one it has says only half of it, so it takes its new words.
  const halved = new Set(fromBlocks.filter((e) => e.instead && legacy && !covered(e.id)).map((e) => e.instead));
  const events = legacy
    ? [...legacy.events.filter((e) => pts.has(e.id)).map((e) => ({ ...e, defaultPoints: pts.get(e.id), ...(halved.has(e.id) ? { label: fromBlocks.find((x) => x.id === e.id).label } : {}) })), ...fromBlocks.filter((e) => !covered(e.id))]
    : fromBlocks;
  const built = new Set(events.map((e) => e.id));
  // The moment each event came from (its first, after a collision).
  const momentOf = new Map();
  for (const m of moments) if (!momentOf.has(ev(m.id))) momentOf.set(ev(m.id), m);

  // Two ways out recorded as one exit, each scoring on its own: both would score whenever it happens.
  const byExit = new Map();
  for (const w of exitWays) {
    const name = exitName(w);
    if (byExit.has(name) && !covered(ev(w.id)) && !covered(ev(byExit.get(name).id))) {
      warnings.push(`${byExit.get(name).name} and ${w.name} are both recorded as "${name}", so leaving that way scores both`);
    }
    if (!byExit.has(name)) byExit.set(name, w);
  }

  // ---------- phases ----------
  const ranges = phaseRanges(b, phaseStarts);
  const phaseById = new Map(list(b.season && b.season.phases).map((p) => [p.id, p]));
  const waiting = new Set();
  // The gate a moment's research rules carry: {} for none, null while its phase's start isn't known.
  const gateOf = (m) => {
    const seg = m && m.from.segment ? segById.get(m.from.segment) : null;
    const begins = !seg ? null : seg.often === 'onePhase' ? seg.phase : seg.from;
    if (!seg || (!(begins in ranges) && !(seg.often !== 'onePhase' && seg.until in ranges))) return {};
    const r = segmentRange(seg, ranges);
    if (!r) {
      if (!waiting.has(begins)) warnings.push(`${seg.name}: nothing in it scores until when ${phaseById.get(begins).name} starts is confirmed`);
      waiting.add(begins);
      return null;
    }
    // (When what it's over by starts is asked too: until it's known, this goes on.)
    if (seg.often !== 'onePhase' && seg.until in ranges && !ranges[seg.until]) waiting.add(seg.until);
    return { ...(r.from > 1 ? { fromEpisode: r.from } : {}), ...(r.until != null ? { untilEpisode: r.until } : {}) };
  };

  // ---------- the checklist and the rules ----------
  const fields = [];
  const episodeFields = [];
  const fieldKeys = new Set(legacy ? [...legacy.research.checklist, ...legacy.research.episodeFields].map((f) => f.key) : []);
  // Yes-or-no questions whose yes needs no source behind it (left out of the claims).
  const unsourced = new Set();
  // The blocks' own keys asked here (a research block's words for any other are a warning).
  const asked = new Set(['name', 'leftTheGame', 'exitMethod', 'sources', 'confidence']);
  // `f.key` is the blocks' own; it's asked under its stored key, in research's words where the rulebook gives them.
  const field = (f, into = fields) => {
    const key = qk(f.key);
    asked.add(f.key);
    if (fieldKeys.has(key)) return;
    fieldKeys.add(key);
    if (isObj(said[f.key]) && said[f.key].needsSource === false) unsourced.add(key);
    const words = wordsOf(f.key);
    into.push({ ...f, key, ...(words ? { description: words } : {}), ...(into === fields ? reviewWords(f.key) : {}) });
  };
  // A whole ask a condition reads ({ key, type, question, label }), as a checklist question.
  const askField = (a) =>
    a.type === 'answer'
      ? { key: a.key, type: 'answer', description: `${a.label}, this ${part}: yes, no, or unknown.`, note: lowerFirst(a.label) }
      : { key: a.key, type: a.type, nullable: true, description: a.question, ...(a.label ? { note: lowerFirst(a.label) } : {}) };
  // The questions conditions read that no moment of their own asks (a group's win switched off, say): asked at the end.
  const referenced = [];
  const research = [];
  const implied = [];
  // Moments scored from a question the rulebook already asks (customMoments[].uses).
  const scoredFrom = [];
  const gated = (rule, m) => {
    const g = gateOf(m);
    if (g) research.push({ ...rule, ...g });
  };
  const countText = (m) =>
    m.ask.type === 'number'
      ? `${m.ask.question} This person's amount as a number, with a decimal for part of one (6⅔ is 6.67, never a shorthand like 6.2); 0 if none, null if unknown.`
      : `${m.ask.question} This person's number; 0 if none, null if unknown.`;

  // What a play of an advantage that cancels votes did, by the advantage: two moments, one rule.
  const plays = twists.filter((t) => !talk && cancelsAt(t, b));
  const playOf = (m) => plays.find((t) => m.from.twist === t.id && !m.custom && (m.id === `${t.id}SavedFromVote` || m.id === `${t.id}CancelledVotes`));

  for (const m of moments) {
    const award = ev(m.id);
    if (momentOf.get(award) !== m || covered(award)) continue; // a collision, or the base's own rules (below)
    const seg = m.from.segment ? segById.get(m.from.segment) : null;
    if (talk) {
      // Episode-level: did it happen tonight?
      if (m.ask) field({ key: m.ask.key, type: m.ask.type, ...(m.ask.type === 'answer' ? {} : { nullable: true }), description: m.ask.question, note: lowerFirst(m.label) }, episodeFields);
      // And which of the cast it was, when it can be one of them (2.8e): recorded, scoring nothing; the night scores it.
      if (m.ask && m.who === 'optional') {
        const plural = (b.cast && typeof b.cast.plural === 'string' && b.cast.plural) || 'cast';
        field({
          key: `${m.id}Who`, type: 'string', nullable: true, note: `who: ${lowerFirst(m.label)}`,
          description: `Who it was, if it was one of the ${plural}: their full name as in the cast list, more than one separated by commas. Null if it wasn't one of them or it isn't reported.`,
        }, episodeFields);
      }
      continue;
    }
    if (seg && seg.decidedBy === 'vote' && seg.voters === 'cast' && !m.custom && VOTE_SUFFIXES.some((x) => m.id === `${seg.id}${x}`)) continue; // below, per segment
    if (roleFact(m) || roleVote(m)) continue; // below, with the secret role
    if (playOf(m)) {
      if (m.ask) field(askField(m.ask));
      continue; // below, with the votes it cancelled
    }
    if (m.from.wayOut && wayOf.get(m.from.wayOut).means !== 'outForOne') {
      const w = wayOf.get(m.from.wayOut);
      // Reaching the end, when the winner reached it too: everyone at the end scores it (Survivor's finalists).
      const exits = w.means === 'finalist' && w.winnerToo === true ? [...new Set([exitName(w), ...winners])] : [exitName(w)];
      implied.push({ whenExit: exits.length > 1 ? exits : exits[0], award });
      continue;
    }
    if (m.from.finale) {
      if (!endgameExitMethods.length) {
        warnings.push(`${m.label}: no way out reaches the end, so nothing awards it`);
        continue;
      }
      if (m.id === 'finaleJuryVote') implied.push({ whenExit: endgameExitMethods, award, per: 'juryVotes' });
      if (m.id === 'finaleNoJuryVotes') implied.push({ whenExit: endgameExitMethods, when: { fact: 'juryVotes', equals: 0 }, award });
      continue;
    }
    if (!m.ask) {
      warnings.push(`${m.label}: nothing says how it's known, so nothing awards it`);
      continue;
    }
    if (m.uses) {
      scoredFrom.push(m); // a question something else asks: only its rule, once every question is in (below)
      continue;
    }
    // Its own question first: yes or no, a number with its own test (came 2nd), or a count scored per unit.
    let own;
    let per = null;
    if (m.ask.type === 'answer') {
      // Won as a group first, then alone, with the group's win asked as well: this question is about winning it alone.
      // (With the group's win switched off and not counted as winning, the plain question covers both, as it always did.)
      const alone = !!groups && !!seg && seg.takesPart === 'groupsThenEach' && m.id === `${seg.id}Won` &&
        (list(m.also).length > 0 || moments.some((x) => x.id === `${seg.id}GroupWon`));
      // How many a pick picks (2.8a), on whoever it picks: picked, or put at risk when that's what being picked does.
      const picked = !!seg && seg.decidedBy === 'pick' && seg.replaced !== true && Number.isInteger(seg.picks) && (m.id === `${seg.id}Picked` || m.id === `${seg.id}AtRisk`);
      // A pick someone can go home by: "picked at the Turret" alone reads either way (picked as a Traitor, or to be murdered: The Traitors
      // Australia 3's three Traitors each lost a point for it, 2026-12-15), so what the pick is goes with the question.
      const whatPick = !!seg && seg.decidedBy === 'pick' && seg.onTheLine === 'goingHome' && !seg.picked && typeof seg.summary === 'string' && !!seg.summary.trim() && /(Picked|PickedFirst|NotPicked)$/.test(m.id);
      field({ key: m.ask.key, type: 'answer', description: `${m.label}${alone ? ` on their own, not as part of a ${groups.singular}` : ''}, this ${part}: yes, no, or unknown.${picked ? ` ${seg.name} picks ${seg.picks}.` : ''}${whatPick ? ` ${seg.name}: ${seg.summary}` : ''}`, note: lowerFirst(m.label) });
      own = Y(m.ask.key);
    } else if ((m.ask.type === 'integer' || m.ask.type === 'number') && m.ask.when) {
      field(askField(m.ask));
      own = { answer: qk(m.ask.key), ...m.ask.when };
    } else if (m.ask.type === 'integer' || m.ask.type === 'number') {
      field({ key: m.ask.key, type: m.ask.type, nullable: true, description: countText(m), note: lowerFirst(m.label) });
      own = { answer: qk(m.ask.key), greaterThan: 0 };
      per = qk(m.ask.key);
    } else continue;
    // Then the answers that score it too, must be yes as well, or mustn't be.
    const also = list(m.also);
    for (const a of also) field(askField(a));
    referenced.push(...list(m.needs), ...list(m.unless));
    const test = also.length ? { any: [own, ...also.map((a) => Y(a.key))] } : own;
    const conds = [...list(m.needs).map((a) => Y(a.key)), test, ...list(m.unless).map((a) => N(a.key))];
    const when = conds.length > 1 ? { all: conds } : test;
    if (m.exile && legacy && legacy.rules.implied.some((r) => 'whenExiled' in r && built.has(r.award))) {
      // The base already scores the episode's exile record, which doesn't say which trip it was: one would score as both.
      warnings.push(`${m.label}: the base already scores being sent away, so nothing awards it`);
    } else if (m.exile) {
      // Recorded as the episode's exile, and scored from that record: taking it out takes the moment with it.
      gated({ when, stage: 'exiled' }, m);
      implied.push({ whenExiled: true, award });
    } else gated({ when, award, ...(per ? { per } : {}) }, m);
  }

  // A vote by the cast: who was there, the votes against each, and who each voted for.
  const voteFields = (s) => {
    field({ key: `${s.id}Attended`, type: 'answer', description: `Was this person at ${s.name} this ${part}, able to be voted for?`, note: `at ${s.name}` });
    field({ key: `${s.id}VotesReceived`, type: 'integer', nullable: true, description: `How many votes this person got at ${s.name}: 0 if they were there and got none, null if they weren't there.`, note: `votes at ${s.name}` });
    field({ key: `${s.id}VotedFor`, type: 'string', nullable: true, description: `Who this person voted for at ${s.name}, their full name as in the list; null if they didn't vote.`, note: `voted for at ${s.name}` });
  };
  const fresh = (mid) => built.has(ev(mid)) && !covered(ev(mid)) && momentOf.get(ev(mid)) && momentOf.get(ev(mid)).id === mid;
  const causedBy = (s) => [...new Set(exitWays.filter((w) => w.cause && typeof w.cause === 'object' && w.cause.segment === s.id).map(exitName))];
  // How someone who lived through the finale's vote goes down as leaving that same night: reaching the end (finalists, the winner), or
  // knocked out by something else the finale holds (Survivor's fire-making). Never the vote's own way out.
  const inFinale = (w) => FINISH.includes(w.means) || (!!w.cause && !!segById.get(w.cause.segment) && segById.get(w.cause.segment).often === 'onePhase' && segById.get(w.cause.segment).phase === 'finale');
  const afterVote = (s) => inOrder([...new Set(exitWays.filter(inFinale).map(exitName))]).filter((x) => !causedBy(s).includes(x));
  for (const s of segs.filter((x) => !talk && x.decidedBy === 'vote' && x.voters === 'cast')) {
    const has = (x) => fresh(`${s.id}${x}`);
    if (!VOTE_SUFFIXES.some(has)) continue;
    voteFields(s);
    const at = { from: { segment: s.id } };
    // Whoever left this episode scores none of the vote's moments, but for the finale's: everyone there leaves that night one way or
    // another, and whoever the vote didn't send home earned what they did at it, whatever place they finish in.
    const later = afterVote(s).map((x) => ({ answer: 'exitMethod', is: x }));
    const stayed = later.length ? { any: [N('leftTheGame'), ...later] } : N('leftTheGame');
    if (has('ZeroVotes')) {
      // Not someone whose group's win skipped the vote: they were never at it (a wrong "attended" is what scores here). Whoever cast a
      // vote there was, whatever their group or their pair had won.
      const skipped = list(momentOf.get(ev(`${s.id}ZeroVotes`)).unless);
      referenced.push(...skipped);
      const there = skipped.length ? [{ any: [skipped.length > 1 ? { all: skipped.map((a) => N(a.key)) } : N(skipped[0].key), { answer: qk(`${s.id}VotedFor`), present: true }] }] : [];
      gated({ when: { all: [Y(`${s.id}Attended`), { answer: qk(`${s.id}VotesReceived`), equals: 0 }, ...there, stayed] }, award: ev(`${s.id}ZeroVotes`) }, at);
    }
    if (has('SurvivedVotes')) gated({ when: { all: [{ answer: qk(`${s.id}VotesReceived`), greaterThan: 0 }, stayed] }, award: ev(`${s.id}SurvivedVotes`) }, at);
    if (has('VotedWithMajority') && has('VotedAgainstMajority')) {
      const out = causedBy(s);
      if (out.length) {
        for (const exitMethod of out) gated({ when: stayed, builtIn: 'votedForLeaver', vote: qk(`${s.id}VotedFor`), exitMethod, award: ev(`${s.id}VotedWithMajority`), otherwise: ev(`${s.id}VotedAgainstMajority`) }, at);
      } else warnings.push(`${s.name}: no way out says it sends someone home, so voting with the majority can't be told`);
    }
  }

  // ---------- what an advantage's cancelled votes did ----------
  const playRules = [];
  const outByVote = [...new Set(segs.filter((s) => s.decidedBy === 'vote' && s.voters === 'cast').flatMap((s) => causedBy(s)))];
  for (const t of plays) {
    const [saved, award] = ['SavedFromVote', 'CancelledVotes'].map((x) => ev(`${t.id}${x}`)).map((e) => (built.has(e) ? e : null));
    if (!saved && !award) continue;
    const vote = cancelsAt(t, b);
    const [played, cancelled] = [`${t.id}Played`, `${t.id}VotesCancelled`];
    voteFields(vote);
    // (Asked even where one of the two is switched off.)
    for (const m of momentsFor(b, { includeOff: true }).filter((x) => x.id === played || x.id === `${t.id}CancelledVotes`)) field(m.id === played ? { key: played, type: 'answer', description: `${m.label}, this ${part}: yes, no, or unknown.`, note: lowerFirst(m.label) } : askField(m.ask));
    playRules.push({
      builtIn: 'votesCancelled', played: qk(played), cancelled: qk(cancelled), against: qk(`${vote.id}VotesReceived`), votes: qk(`${vote.id}VotedFor`), exitMethod: inOrder(outByVote),
      ...(saved ? { saved } : {}), ...(award ? { award } : {}),
    });
  }

  // ---------- the secret role ----------
  let roles = null;
  if (secret) {
    const [secretRole, other] = secret.roles;
    const recruits = secret.canSwitch === 'recruited';
    const recruitedValue = `Recruited ${secretRole}`;
    roles = legacy && legacy.roles
      ? legacy.roles
      : { default: other, values: [secretRole, ...(recruits ? [recruitedValue] : [])], ...(recruits ? { becomes: { [recruitedValue]: secretRole } } : {}), ...(secret.revealed === 'atFinale' ? { told: 'finale' } : {}), ...(secret.viewersGuess === true ? { viewersGuess: true } : {}) };
    const own = roles !== (legacy && legacy.roles);
    const word = up(camelId(secretRole));
    const isKey = `is${word}`;
    const becameKey = `became${word}`;
    const recruitedKey = `recruitedAs${word}`;
    const fact = (suffix) => fresh(`${secret.id}${suffix}`);
    const voteMoments = moments.filter((m) => roleVote(m) && fresh(m.id));
    if (own) {
      // The role questions, and the roles they record: someone a role from the start, or recruited into it.
      field({ key: isKey, type: 'answer', description: `Was this person a ${secretRole} at this ${part}'s vote (or, with no vote, by the end of it)? Recaps tell the audience who they are. 'no' for a ${other}.`, note: `a ${secretRole}` });
      field({ key: becameKey, type: 'answer', description: `Did they START playing as a ${secretRole} in THIS ${part}, chosen by the show${recruits ? ` (not recruited by other ${secretRole}s)` : ''}? 'no' if they already were one.`, note: `became a ${secretRole}` });
      if (recruits) field({ key: recruitedKey, type: 'answer', description: `Were they recruited as a ${secretRole} in THIS ${part}?`, note: `recruited as a ${secretRole}` });
      research.push({ when: recruits ? { all: [Y(becameKey), N(recruitedKey)] } : Y(becameKey), stage: 'role', role: secretRole });
      if (recruits) research.push({ when: Y(recruitedKey), stage: 'role', role: recruitedValue });
    }
    // Votes by role: a vote for someone who left, scored by what the voter and the person voted out were.
    const isRole = { any: [Y(isKey), Y(becameKey), ...(recruits ? [Y(recruitedKey)] : [])] };
    const notRole = { answer: qk(isKey), is: 'no' };
    for (const s of segs.filter((x) => x.decidedBy === 'vote' && x.voters === 'cast' && x.onTheLine === 'goingHome')) {
      const caught = voteMoments.find((m) => m.id === `${secret.id}CaughtAt${up(s.id)}`);
      const spotted = voteMoments.find((m) => m.id === `${secret.id}SpottedAt${up(s.id)}`);
      const fooled = voteMoments.find((m) => m.id === `${secret.id}FooledAt${up(s.id)}`);
      const wrong = voteMoments.find((m) => m.id === `${secret.id}WrongAt${up(s.id)}`);
      const turned = voteMoments.find((m) => m.id === `${secret.id}TurnedAt${up(s.id)}`);
      if (!caught && !spotted && !fooled && !wrong && !turned) continue;
      if (!fieldKeys.has(qk(isKey))) {
        warnings.push(`${s.name}: votes by role need the ${secretRole} questions, which this rulebook's base doesn't ask`);
        continue;
      }
      const out = causedBy(s);
      if (!out.length) {
        warnings.push(`${s.name}: no way out says it sends someone home, so votes by role can't be told`);
        continue;
      }
      voteFields(s);
      for (const exitMethod of out) {
        gated({
          builtIn: 'voteByRole', votes: qk(`${s.id}VotedFor`), exitMethod, isRole, notRole,
          ...(caught ? { otherOnRole: ev(caught.id) } : {}), ...(fooled ? { roleOnOther: ev(fooled.id) } : {}),
          ...(wrong ? { otherOnOther: ev(wrong.id) } : {}), ...(turned ? { roleOnRole: ev(turned.id) } : {}),
          // Whether they stayed is by any of the vote's ways out, so it's said once: with the first of them.
          ...(spotted && exitMethod === out[0] ? { otherOnRoleStayed: ev(spotted.id), ...(out.length > 1 ? { wentBy: out.slice(1) } : {}) } : {}),
        }, { from: { segment: s.id } });
      }
    }
    if (fact('Recruited')) {
      if (roles.values.includes(recruitedValue)) implied.push({ whenRole: recruitedValue, award: ev(`${secret.id}Recruited`) });
      else warnings.push(`Recruited as a ${secretRole}: the base records no recruitment, so nothing awards it`);
    }
    if (fact('MadeFinale')) {
      if (endgameExitMethods.length) implied.push({ whenExit: endgameExitMethods, when: { fact: 'role', is: secretRole }, award: ev(`${secret.id}MadeFinale`) });
      else warnings.push(`Reached the finale as a ${secretRole}: no way out reaches the end, so nothing awards it`);
    }
  }
  if (finaleNeedsJury(b) && moments.some((m) => m.from.finale && fresh(m.id))) {
    field({ key: 'juryVotesReceived', type: 'integer', nullable: true, description: 'Finalists only: how many jury votes they received. Null for everyone else.' });
  }
  // Every question a condition reads is asked, even one no moment of its own asks any more.
  for (const a of referenced) field(askField(a));

  // ---------- the base's own rules, for what it still scores ----------
  if (legacy) {
    const exits = new Set(exitMethods);
    const keepRoles = !!roles && roles === legacy.roles;
    const mentionsRole = (r) => JSON.stringify(r.when || {}).includes('"fact":"role"');
    const lost = new Set();
    const keep = (rule) => {
      const r = { ...rule };
      if ('whenExit' in r) {
        const methods = (Array.isArray(r.whenExit) ? r.whenExit : [r.whenExit]).filter((x) => exits.has(x));
        if (!methods.length) return null;
        r.whenExit = Array.isArray(r.whenExit) ? methods : methods[0];
      }
      if ('whenRole' in r && !(keepRoles && roles.values.includes(r.whenRole))) return null;
      if (mentionsRole(r) && !keepRoles) return null;
      if (r.stage === 'role') return keepRoles && roles.values.includes(r.role) ? r : null;
      if (r.stage) return r;
      if (r.builtIn) {
        const spec = BUILT_INS[r.builtIn];
        for (const [name, p] of Object.entries(spec.params)) {
          if (r[name] === undefined) continue;
          if (p.type === 'exitMethod' && !exits.has(r[name])) return null;
          if (p.type === 'exitMethods') {
            r[name] = (Array.isArray(r[name]) ? r[name] : [r[name]]).filter((x) => exits.has(x));
            if (!r[name].length) return null;
          }
          if (p.type === 'role' && !keepRoles) return null;
          if (p.type === 'event' && !built.has(r[name])) {
            if (!p.optional) return null;
            delete r[name];
          }
        }
        if (spec.oneOf && !spec.oneOf.some((k) => r[k] !== undefined)) return null;
        return r;
      }
      return built.has(r.award) ? r : null;
    };
    const eventsOf = (r) => (r.builtIn ? Object.entries(BUILT_INS[r.builtIn].params).filter(([, p]) => p.type === 'event').map(([k]) => r[k]) : [r.award]).filter(Boolean);
    const carried = (rules, into) => {
      const out = [];
      for (const rule of rules) {
        // (What a play did is told by the votes, whatever the base had for it: once, where the base has it.)
        const play = into === research && playRules.find((p) => eventsOf(rule).some((e) => e === p.award || e === p.saved));
        if (play) {
          if (!out.includes(play)) out.push(play);
          continue;
        }
        const r = keep(rule);
        if (!r) {
          for (const e of eventsOf(rule)) if (built.has(e)) lost.add(e);
          continue;
        }
        // A rule for an event from a segment held in one phase runs only while that phase does, like the blocks' own.
        const first = eventsOf(r)[0];
        const g = into === research && first ? gateOf(momentOf.get(first)) : {};
        if (g) out.push({ ...r, ...g });
      }
      return out;
    };
    const kept = carried(legacy.rules.research, research);
    research.unshift(...kept);
    research.push(...playRules.filter((p) => !kept.includes(p)));
    implied.unshift(...carried(legacy.rules.implied, implied));
    for (const e of lost) {
      const still = [...research, ...implied].some((r) => eventsOf(r).includes(e));
      if (!still) warnings.push(`${events.find((x) => x.id === e).label}: its rule also needed something this rulebook no longer has, so nothing awards it`);
    }
  }

  if (!legacy) research.push(...playRules);

  // A phase that puts everyone in groups of its own (or in none) is asked about whatever runs in it: who's still in it is told by it.
  for (const p of phaseById.values()) if (!talk && isObj(p) && p.groups !== undefined && !ranges[p.id]) waiting.add(p.id);
  if (waiting.size) {
    const ids = [...waiting];
    field({
      key: 'phaseStarted', type: 'enum', values: ids, nullable: true,
      description: `Did one of these parts of the season begin in THIS ${part}? ${ids.map((p) => `${p}: ${phaseById.get(p).name}${phaseById.get(p).summary ? ` (${phaseById.get(p).summary})` : ''}`).join('; ')}. Null if none did.`,
    }, episodeFields);
  }

  // What Score it records beside a moment, scoring nothing of its own (docs/PLAN-casual-backend.md 2.8): which member of each
  // team did a segment one member does (2.8c), and whom an advantage was played on (2.8d).
  if (!talk && b.cast && b.cast.unit === 'pairs') {
    for (const s of segs.filter((x) => isObj(x) && x.oneMember === true)) {
      field({
        key: `${s.id}Member`, type: 'string', nullable: true, note: `did ${s.name}`,
        description: `Which member of this ${terms.castaway.toLowerCase()} did ${s.name} this ${part}: their first name. Null if they didn't take part or it isn't reported.`,
      });
    }
  }
  if (!talk) {
    for (const t of twists.filter((x) => isObj(x) && x.type === 'advantage' && x.onWhom === true && list(x.does).some((d) => d === 'savesSomeone' || d === 'hurtsSomeone'))) {
      const one = t.oneIsCalled || 'an advantage';
      field({
        key: `${t.id}PlayedOn`, type: 'string', nullable: true, note: `played ${one} on`,
        description: `If this person played ${one} on someone else this ${part}: who, their full name as in the list. Null if they didn't.`,
      });
    }
  }

  // The questions research asks besides, which score nothing of their own (what was found, anything else notable, whether
  // a vote was held): before the moments scored from a question, so one can be.
  for (const [key, q] of Object.entries(said)) {
    if (!isObj(q) || !q.type) continue;
    if (asked.has(key)) {
      if (!legacy) warnings.push(`How research asks "${key}": this rulebook already asks it, so its type isn't used`);
      continue;
    }
    field({ key, type: q.type, ...(q.type === 'answer' ? {} : { nullable: true }) }, q.of === 'episode' ? episodeFields : fields);
  }
  // Cast properties (docs/PLAN-cast-properties.md chunk 6): a property that changes mid-season (a promotion, a move) asked of each
  // person every episode, only when it changed: research's season result kind 'prop' (episode-research.js stages it).
  const propChanges = [];
  for (const p of list(b.cast && b.cast.properties)) {
    if (!isObj(p) || p.changes !== 'sometimes' || typeof p.key !== 'string') continue;
    const key = `${p.key}Now`;
    if (fieldKeys.has(qk(key))) continue;
    const name = String(p.name || p.key).toLowerCase();
    const values = Array.isArray(p.values) ? `exactly one of ${p.values.map((v) => `"${v}"`).join(', ')}` : "in the show's own words";
    field({
      key, type: 'string', nullable: true, note: `new ${name}`,
      description: `Only if their ${name} changed in THIS ${part} (a promotion, a demotion, a move): their new ${name}, ${values}. Null if it didn't change.`,
    });
    propChanges.push({ key: p.key, answer: qk(key), ...(Array.isArray(p.values) ? { values: [...p.values] } : {}) });
  }
  // Holdings (chunk 6b): the advantage twists, so research asks who got and let go of one, and who holds what at the episode's end.
  const holdings = list(b.twists)
    .filter((t) => isObj(t) && t.type === 'advantage' && typeof t.id === 'string')
    .map((t) => ({ twist: t.id, name: String(t.name || t.id), oneIsCalled: String(t.oneIsCalled || t.name || 'an advantage') }));
  // The episodes everyone's in pairs, where a phase says so: who's with whom is recorded as a group's moves are (format-state.js movesFromState).
  const pairs = [];
  for (const p of phaseById.values()) {
    if (!isObj(p) || !isObj(p.groups) || p.groups.type !== 'couples' || !ranges[p.id]) continue;
    // Until a later phase puts them in something else.
    const from = ranges[p.id].from;
    const next = [...phaseById.values()].filter((x) => phaseGroups(x) !== undefined && ranges[x.id] && ranges[x.id].from > from).map((x) => ranges[x.id].from);
    pairs.push({ fromEpisode: from, untilEpisode: next.length ? Math.min(...next) - 1 : null });
  }
  // Somewhere for anything else that happened to someone, and for what the sources disagree on (the research prompt says
  // so when the checklist has it, db/episode-research.js buildPrompt), as every built-in has: unless the rulebook asks it
  // itself (a question asked besides, above). Not on a base (its own questions stay), nor a talk show's (about the night),
  // nor a sport's (its results come from its data, and a roster is long).
  if (!legacy && !talk && kind !== 'sport' && !fieldKeys.has(qk('notableTwist'))) {
    field({
      key: 'notableTwist', type: 'string', nullable: true, note: '{value}',
      description: `Any other notable, checkable thing that happened to this person this ${part}, in one short phrase. Null if nothing.`,
    });
  }

  // A moment scored from a question the rulebook already asks (docs/PLAN-maker-scoring.md: "−0.5 a vote received at the Round
  // Table" on roundTableVotesReceived): no question of its own, only its rule on that question's answer. The question has to
  // be asked here, and of the kind it counts: yes or no for once an episode, a number for each time or per amount.
  for (const m of scoredFrom) {
    const key = qk(m.ask.key);
    const f = fields.find((x) => x.key === key) || (legacy ? legacy.research.checklist.find((x) => x.key === key) : null);
    const counts = f && (f.type === 'integer' || f.type === 'number');
    if (!f) problems.push(`${m.label}: it's scored from "${m.ask.key}", which this rulebook doesn't ask`);
    else if (m.ask.type === 'answer' ? f.type !== 'answer' : !counts) problems.push(`${m.label}: "${m.ask.key}" isn't ${m.ask.type === 'answer' ? 'a yes-or-no question' : 'a number'}`);
    else {
      // Not for whoever won the segment it's during (exceptWinners), as for a moment with a question of its own.
      const unless = list(m.unless);
      for (const a of unless) field(askField(a));
      const test = m.ask.type === 'answer' ? yes(key) : { answer: key, greaterThan: 0 };
      const when = unless.length ? { all: [test, ...unless.map((a) => N(a.key))] } : test;
      gated({ when, award: ev(m.id), ...(m.ask.type === 'answer' ? {} : { per: key }) }, m);
    }
  }

  // Words for a question these blocks don't ask (its moment taken out, say) are kept but not used. On a base, the base's
  // own questions keep the base's words, so nothing is said.
  if (!legacy) for (const key of Object.keys(said)) if (!asked.has(key)) warnings.push(`How research asks "${key}": this rulebook doesn't ask it, so its words aren't used`);

  // ---------- research's checks ----------
  // The contradictions the blocks' structure can tell, in its order, then the research block's own (the header); and
  // who was at each vote one group goes to at a time (its skippers stay away), for research's missed group moves.
  function researchChecks() {
    const out = [];
    const votes = [];
    const perPerson = new Set();
    const asks = (key) => fields.some((f) => f.key === qk(key));
    const asksEpisode = (key) => episodeFields.some((f) => f.key === qk(key) && f.type === 'answer');
    const exitIs = (names) => (names.length === 1 ? { answer: 'exitMethod', is: names[0] } : { any: names.map((n) => ({ answer: 'exitMethod', is: n })) });
    const castVotes = segs.filter((s) => !talk && s.decidedBy === 'vote' && s.voters === 'cast');
    const byVote = [...new Set(castVotes.flatMap((s) => causedBy(s)))];
    const group = (groups && groups.singular) || 'group';
    // Two sent home by a vote is two votes the same night (a double boot), and the checklist has one vote and one win a person
    // a part: the first vote's safe winner can go home at the second, and everyone there votes twice. So the checks that need
    // one vote are an episode's, made only on a night with one ({ value: 'votedOut' }; `perPerson`: a rulebook's own
    // condition for one says who it flags).
    const votedOut = (ways) => ({ count: { all: [Y('leftTheGame'), exitIs(ways)] } });
    const oneVote = { not: { value: 'votedOut', greaterThan: 1 } };
    for (const s of segs) {
      if (talk) break;
      const won = `${s.id}Won`;
      // Safe for winning it, yet voted out.
      if (s.onTheLine === 'safety' && asks(won) && byVote.length) {
        perPerson.add(`${s.id}WonVotedOut`);
        out.push({
          id: `${s.id}WonVotedOut`, of: 'episode', values: { votedOut: votedOut(byVote) }, when: oneVote,
          who: { all: [Y(won), Y('leftTheGame'), exitIs(byVote)] }, each: true, say: `{name}: went home ({exitMethod}) despite winning ${the(s.name)}`,
        });
      }
      // A finishing place of 1 is a win.
      if (s.decides === 'topThree' && s.places === 'place' && asks(`${s.id}Place`) && asks(won)) {
        out.push({ id: `${s.id}FirstNotWon`, when: { all: [{ answer: qk(`${s.id}Place`), equals: 1 }, N(won)] }, say: `{name}: finished 1st in ${the(s.name)} but isn't marked as winning it` });
      }
      // More picked than it picks (2.8a): who's picked is asked as picked, or as put at risk when that's what being picked does.
      if (s.decidedBy === 'pick' && s.replaced !== true && Number.isInteger(s.picks)) {
        const pickedKey = asks(`${s.id}Picked`) ? `${s.id}Picked` : s.onTheLine === 'atRisk' && asks(`${s.id}AtRisk`) ? `${s.id}AtRisk` : null;
        if (pickedKey) {
          out.push({
            id: `${s.id}TooManyPicked`, of: 'episode', values: { picked: { count: Y(pickedKey) } }, when: { value: 'picked', greaterThan: s.picks },
            say: `{picked} people marked as picked at ${s.name}, but it picks ${s.picks}: check who was`,
          });
        }
      }
      // More sent home than it sends home at once.
      const byIt = causedBy(s);
      if (Number.isInteger(s.cuts) && byIt.length) {
        out.push({
          id: `${s.id}TooManyCut`, of: 'episode', values: { cut: { count: { all: [Y('leftTheGame'), exitIs(byIt)] } } }, when: { value: 'cut', greaterThan: s.cuts },
          say: `{cut} people marked as sent home by ${the(s.name)}, but it sends home ${s.cuts}: check who was`,
        });
      }
      // A replacement named with nobody saved (2.8b).
      if (s.decidedBy === 'pick' && s.replaced === true && asks(`${s.id}Saved`) && asks(`${s.id}Replacement`)) {
        out.push({
          id: `${s.id}ReplacementNoSave`, of: 'episode', values: { saved: { count: Y(`${s.id}Saved`) }, replaced: { count: Y(`${s.id}Replacement`) } },
          when: { all: [{ value: 'replaced', greaterThan: 0 }, { value: 'saved', equals: 0 }] },
          say: `Someone is marked as the replacement at ${s.name}, but nobody as saved there: check both`,
        });
      }
      if (!castVotes.includes(s) || !asks(`${s.id}Attended`)) continue;
      const [A, V, F] = ['Attended', 'VotesReceived', 'VotedFor'].map((x) => qk(`${s.id}${x}`));
      const at = { answer: A, is: 'yes' };
      out.push({ id: `${s.id}VotesWhileAway`, when: { all: [{ answer: A, is: 'no' }, { answer: V, greaterThan: 0 }] }, say: `{name}: {${V}} votes against someone who wasn't at ${s.name}` });
      if (asksEpisode(`${s.id}Held`)) {
        out.push({
          id: `${s.id}NotHeld`, of: 'episode', values: { attending: { count: at } },
          when: { all: [{ episode: qk(`${s.id}Held`), is: 'no' }, { value: 'attending', greaterThan: 0 }] }, who: at, set: { [A]: 'no', [V]: null },
          say: `No ${s.name} this ${part}, but some people were marked as attending it (cleared)`,
        });
      }
      // A group whose win skips the vote was never at it (but for whoever cast a vote there), and the rest go one group at a time.
      const by = s.skippedBy ? segById.get(s.skippedBy) : null;
      if (by) votes.push({ id: `${s.id}GroupMove`, attended: A, say: `{name} was at {group}'s ${s.name} but was still on {was}: added a move to {group} (reject it in review if that's wrong)` });
      if (by && asks(`${by.id}GroupWon`)) {
        out.push({
          id: `${s.id}SkippedBy`, of: 'episode', who: { all: [at, Y(`${by.id}GroupWon`), { answer: F, present: false }] }, each: true, set: { [A]: 'unknown' },
          say: `{name}: marked as at ${s.name}, but in the ${group} that won ${the(by.name)} (cleared to unknown)`,
        });
      }
      // A real vote puts votes on someone: everyone there on zero means the counts weren't found, not that all were safe.
      out.push({
        id: `${s.id}NoVotesFound`, of: 'episode',
        values: { attending: { count: at }, attendingWithVotes: { count: { all: [at, { not: { answer: V, equals: 0 } }] } }, anyVotes: { count: { answer: V, greaterThan: 0 } } },
        when: { all: [{ value: 'attending', greaterThan: 0 }, { value: 'attendingWithVotes', equals: 0 }, { value: 'anyVotes', equals: 0 }] }, who: at, set: { [V]: null },
        say: `Everyone at ${s.name} was given zero votes, so the vote counts look missing (cleared, nobody marked safe)`,
      });
      // Votes against people should roughly match the people voting: only reported (revotes, extra votes and idols differ), and
      // on a night with one of its votes (on two, everyone there votes twice).
      const one = causedBy(s).length ? { votedOut: votedOut(causedBy(s)) } : null;
      out.push({
        id: `${s.id}VoteCount`, of: 'episode', values: { voters: { count: { all: [at, { answer: F, present: true }] } }, against: { sum: V }, ...one },
        when: { all: [{ value: 'voters', greaterThan: 0 }, { value: 'against', greaterThan: 0 }, { not: { value: 'against', equals: { value: 'voters' } } }, ...(one ? [oneVote] : [])] },
        say: `{against} votes counted against people, but {voters} people at ${s.name} are recorded voting: check who was there`,
      });
    }
    for (const t of twists) {
      const [C, P] = [`${t.id}VotesCancelled`, `${t.id}Played`];
      if (t.type === 'advantage' && asks(C) && asks(P)) {
        out.push({ id: `${t.id}CancelledUnplayed`, when: { all: [{ answer: qk(C), greaterThan: 0 }, N(P)] }, say: `{name}: votes cancelled by ${t.oneIsCalled || 'an advantage'} they aren't marked as playing` });
      }
    }
    // The research block's: words, a condition or off for one of these, and checks of its own.
    const own = isObj(b.research) && isObj(b.research.checks) ? b.research.checks : {};
    const derived = new Set([...out, ...votes].map((k) => k.id));
    const groupVotes = votes
      .filter((v) => !(isObj(own[v.id]) && own[v.id].off === true))
      .map(({ id, attended, say }) => ({ attended, say: isObj(own[id]) && typeof own[id].words === 'string' && own[id].words.trim() ? own[id].words : say }));
    const shaped = (id, c, base) => {
      const k = { ...(base || { id }) };
      if (typeof c.words === 'string' && c.words.trim()) k.say = renamePlaceholders(c.words, qk);
      if (isObj(c.when) && perPerson.has(id)) k.who = renameAnswers(c.when, qk);
      else if (isObj(c.when)) k.when = renameAnswers(c.when, qk);
      if (isObj(c.set)) k.set = Object.fromEntries(Object.entries(c.set).map(([key, v]) => [qk(key), v]));
      return k;
    };
    const all = [];
    for (const k of out) {
      const c = isObj(own[k.id]) ? own[k.id] : null;
      if (c && c.off === true) continue;
      all.push(c ? shaped(k.id, c, k) : k);
    }
    for (const [id, c] of Object.entries(own)) {
      if (derived.has(id) || !isObj(c) || c.off === true) continue;
      if (!isObj(c.when) || !(typeof c.words === 'string' && c.words.trim())) {
        warnings.push(`How research checks "${id}": this rulebook makes no such check, and a check of its own needs its condition and words`);
        continue;
      }
      all.push(shaped(id, c));
    }
    // One that reads a question these blocks don't ask (its moment taken out, say) is left out.
    const asked = { research: { checklist, episodeFields }, exitMethods };
    const why = (bad) => bad[0].replace(/^research\.checks\[[^\]]+\]\.?\s*:?\s*/, '');
    const checks = [];
    for (const k of all) {
      const bad = checksProblems([k], asked);
      if (!bad.length) checks.push(k);
      else if (!own[k.id]) problems.push(...bad);
      else {
        // The rulebook's own words or condition for one of these read a question it doesn't ask: the compiler's own, if that's still sound.
        const mine = derived.has(k.id) ? out.find((x) => x.id === k.id) : null;
        const fallback = mine && !checksProblems([mine], asked).length;
        if (fallback) checks.push(mine);
        warnings.push(`How research checks "${k.id}": ${why(bad)}, so ${fallback ? "it's checked as the blocks make it" : "it's left out"}`);
      }
    }
    return { checks, groupVotes };
  }

  const core = (key) => ['sources', 'confidence'].includes(key);
  // The questions every checklist has, in research's words where the rulebook gives them.
  const say = (key, words) => wordsOf(key) || words;
  const checklist = legacy
    ? [...legacy.research.checklist.filter((f) => !core(f.key)), ...fields, ...legacy.research.checklist.filter((f) => core(f.key))]
    : [
      { key: 'name', type: 'string', description: say('name', `The ${terms.castaway.toLowerCase()}'s full name, exactly as given in the list you were sent.`) },
      { key: 'leftTheGame', type: 'answer', description: say('leftTheGame', talk ? `Did this person leave the show for good in THIS ${part}?` : `Did this person leave the game permanently in THIS ${part}?`) },
      { key: 'exitMethod', type: 'exitMethod', nullable: true, description: say('exitMethod', 'How they left, if they left. Null if they did not leave.') },
      ...fields,
      { key: 'sources', type: 'stringList', description: say('sources', "URLs you actually read that support the answers above for THIS person. Empty only if every answer is 'unknown'.") },
      {
        key: 'confidence', type: 'enum', values: ['high', 'medium', 'low'],
        description: say('confidence', 'high: a source states it plainly. medium: a source implies it. low: pieced together or a single weak source.'),
      },
    ];
  const newClaims = fields.filter((f) => f.type === 'answer' && !unsourced.has(f.key)).map((f) => f.key);
  const { checks, groupVotes } = legacy ? { checks: legacy.research.checks || null, groupVotes: legacy.research.groupVotes || null } : researchChecks();

  // ---------- how it's grouped and headlined ----------
  const categories = legacy ? legacy.eventCategories.map((c) => ({ ...c, events: c.events.filter((e) => built.has(e)) })).filter((c) => c.events.length) : [];
  const catFor = new Map();
  const usedCat = new Set(categories.map((c) => c.id));
  // What the blocks add to the base's leaving and endgame goes in its own groups of those.
  for (const c of categories) if (c.id === 'leaving' || c.id === 'endgame') catFor.set(c.id, c);
  const category = (key, label) => {
    // One heading once: the base's own Tribal Council takes what the blocks add to it.
    const named = legacy && categories.find((c) => c.label === label);
    if (named && !catFor.has(key)) catFor.set(key, named);
    if (!catFor.has(key)) {
      let cid = camelId(key) || 'group';
      for (let i = 2; usedCat.has(cid); i++) cid = `${camelId(key)}${i}`;
      usedCat.add(cid);
      const c = { id: cid, label, events: [] };
      catFor.set(key, c);
      categories.push(c);
    }
    return catFor.get(key);
  };
  const twistName = (tid) => (twists.find((t) => t.id === tid) || {}).name || 'Twists';
  const grouped = new Set(categories.flatMap((c) => c.events));
  for (const m of moments) {
    const eid = ev(m.id);
    if (!built.has(eid) || grouped.has(eid)) continue;
    grouped.add(eid);
    // Beside the one it stands in for: the same thing happened, and did more.
    const beside = m.instead && categories.find((c) => c.events.includes(ev(m.instead)));
    if (beside) {
      beside.events.splice(beside.events.indexOf(ev(m.instead)), 0, eid);
      continue;
    }
    // With the rest of its own twist, where the base has those in a group of theirs ("Journeys & Exile").
    const kin = legacy && m.from.twist && categories.find((x) => x.events.some((e) => momentOf.get(e)?.from.twist === m.from.twist));
    let c;
    if (kin) c = kin;
    else if (m.from.segment) c = category(`segment ${m.from.segment}`, segById.get(m.from.segment).name);
    else if (m.from.twist) c = category(`twist ${m.from.twist}`, twistName(m.from.twist));
    else if (m.from.wayOut) c = ['out', 'outForOne'].includes(wayOf.get(m.from.wayOut).means)
      ? category('leaving', blockLabel(b, 'waysOut') || 'Leaving the game')
      : category('endgame', 'Endgame');
    else if (m.from.finale) c = category('endgame', 'Endgame');
    else c = category('other', talk ? 'What can happen' : 'Other moments');
    c.events.push(eid);
  }
  const recap = [];
  for (const r of legacy ? legacy.recap : []) {
    const { tribeEvents, ...entry } = r;
    entry.events = r.events.filter((e) => built.has(e));
    const tribe = list(tribeEvents).filter((e) => built.has(e));
    if (entry.events.length) recap.push(tribe.length ? { ...entry, tribeEvents: tribe } : entry);
  }
  for (const s of segs.filter((x) => x.onTheLine === 'safety' || x.onTheLine === 'reward')) {
    const won = moments.find((m) => m.id === `${s.id}Won`);
    const group = moments.find((m) => m.id === `${s.id}GroupWon`);
    const ids = [won, group].filter((m) => m && built.has(ev(m.id)) && !covered(ev(m.id))).map((m) => ev(m.id));
    if (!ids.length) continue;
    // A group's win counted as winning it is the tribe's own headline before the merge, as a group's win is.
    // Not a reward's: a team picked for it is a "group" too, so a reward shows as a tribe only when the
    // whole tribe won it (episode-recap.ts).
    const tribe = s.onTheLine === 'reward' ? null : group &&ids.includes(ev(group.id)) ? [ev(group.id)] : won && list(won.also).length && ids.includes(ev(won.id)) ? [ev(won.id)] : null;
    recap.push({ label: s.name, events: [...new Set(ids)], ...(tribe ? { tribeEvents: tribe } : {}) });
  }

  const waits = twists.find((t) => t.type === 'comeback' && t.who === 'peopleWhoLeft' && t.place);
  const wayBack = waits && built.has(ev(`${waits.id}CameBack`)) && built.has(ev(`${waits.id}OutForGood`)) ? { place: waits.place.trim(), back: ev(`${waits.id}CameBack`), gone: ev(`${waits.id}OutForGood`) } : null;
  const name = b.show || (legacy && legacy.name) || 'A show';
  const data = {
    id: (legacy && legacy.id) || id || formatIdFor(name),
    name,
    exitMethods,
    terms,
    winnerExitMethod: winner ? exitName(winner) : null,
    endgameExitMethods,
    events,
    eventCategories: categories,
    recap,
    hasMerge: list(b.season && b.season.phases).some((p) => phaseGroups(p) === null),
    hasGroups: !!groups,
    ...(roles ? { roles } : {}),
    ...(wayBack ? { wayBack } : {}),
    wiki: legacy
      ? { ...legacy.wiki, eventTypes: legacy.wiki.eventTypes.filter((e) => built.has(e)) }
      : {
        version: 1,
        voteSections: [],
        guideSections: [],
        missingVotesNote: 'no vote or elimination table found: who left will come from research',
        missingGuideNote: 'no episode guide found: who left will come from research',
        eventTypes: [],
        routineEliminations: 1,
      },
    research: {
      checklist,
      episodeFields: legacy ? [...legacy.research.episodeFields, ...episodeFields] : episodeFields,
      searchHint: legacy ? legacy.research.searchHint : ownHint(b) || searchHint(b, part),
      claims: legacy ? [...legacy.research.claims, ...newClaims] : ['leftTheGame', ...newClaims],
      ...(checks && (legacy || checks.length) ? { checks } : {}),
      ...(groupVotes && groupVotes.length ? { groupVotes } : {}),
      ...(propChanges.length ? { propChanges } : {}),
      ...(holdings.length ? { holdings } : {}),
      ...(pairs.length ? { pairs } : {}),
    },
    rules: { research, implied },
  };
  problems.push(...formatProblems(data));
  return { data, problems, warnings };
}

/** The rulebook's own search hint for research, when it gives one: its lines. */
function ownHint(b) {
  const h = isObj(b.research) ? b.research.searchHint : null;
  return Array.isArray(h) && h.length && h.every((l) => typeof l === 'string') ? [...h] : null;
}

function finaleNeedsJury(b) {
  const f = b.season && b.season.finale;
  return !!f && f.decidedBy === 'juryVote' && kindOf(b) !== 'talk';
}

function searchHint(b, part) {
  const names = list(b.segments).filter((s) => s.decidedBy !== 'nobody').map((s) => s.name);
  if (kindOf(b) === 'talk') {
    return [`Search for this ${part}'s recap and reviews: who hosted, who performed, and what happened in it.`, 'Then answer the episode questions, and the checklist for every person above.'];
  }
  return [
    `Search for this ${part}'s recap and any reporting on ${names.length ? `${names.join(', ')}, ` : ''}what happened to each person, and who left.`,
    'Then answer the checklist for every person above.',
  ];
}

module.exports = { compileRulebook, phaseRanges, segmentRange, groupsAt, groupsEndAt, phaseGroups, formatForRulebook: Formats.formatForRulebook };
