// What scores (docs/PLAN-rulebook-research.md): research looks at a rulebook's moments, the things that can happen and
// score (rulebook-moments.js momentsFor), and answers two things about them: what the show has that none of them
// cover, and what each one it (or somebody) added is worth. The worth isn't the AI's to invent: it's a ladder of rungs, each
// with a test and a fixed number of points, plus a rarity step for positive moments, and the AI only says which rung a moment
// stands on and how often it comes up. The moments the rulebook's own parts build aren't asked about at all (the user,
// 2026-12-30): they're the same few kinds on every show, so their rungs are ours (moment-worth.js standsOn), and how rare any
// of them is comes from the results where there are enough (rarityCounted; counted once, when a list is priced, so nothing
// drifts under people playing). So the same moment lands on the same number this time and next time, and the numbers obey the
// league's three wants by construction (at a given rarity):
//
//   strong players stand out   the week's biggest win (wonAlone, 4) beats any two small edges (1 + 1), so whoever won
//                              the week is the week's top earner
//   a bad week hurts, never    the worst anyone can lose in one week (ownFault, -3, plus a slip) is under one
//   sinks a team               wonAlone, and whoever leaves earns nothing more: one bad week is at most one good week undone
//   totals differ              what most of the field gets each week (along, edge) is small; what one or two people
//                              get (earned and up) is 2 or more, so weekly totals spread instead of bunching
//
// (Every number said here, and written below, is in steps; what a step is worth in points is scale.js's to say. The ask, and everything exported, is in points.)
//
// Rarity (the user, 2026-11-05): a rare advantage is worth a smidge more than a common one, so a moment on earned or
// above gains 0, 0.5 or 1 by how often it comes up across a season; a small edge gains nothing (it's still a small edge),
// and a negative one gains nothing (a rare disaster is no worse than a common one, so the worst week stays under the best). It's fixed when the moment is scored, from the show's history:
// what actually happened this season never moves a value in play.
//
// One-off twists (the user, 2026-11-20): a twist the show offers once a season (a mutiny, a coin flip) isn't a kind of play
// that comes round again, so its rarity is oneOff and it's worth 0 whatever its rung: shown, never scored. Rarity's bonus
// is for rare things that recur (an idol, the final); a one-off rewards whoever happened to have that person that week.
//
// Outcomes, not moments (the user, 2026-11-05/06): where one moment always brings another with it for the same person in
// the same episode (the winner reaches the final; immunity means no votes against you), the engine pays both, so the
// bigger one is priced as its rung MINUS what comes along: the two together are worth the rung, never stacked. The
// chains come from the rulebook's structure first (chainsOf, moment-worth.js alwaysBrings: a finalist way out the winner
// reaches too; a safety win at the vote it protects) and from research's `implies` second. The fourth promise follows: everything the winner collects
// in the last episode is under two of the biggest weekly wins, so a lucky draft of the winner never takes a team from
// rags to riches (SHARED_RARITY: in a shared league the rarity step counts double, and the promise holds there too).
//
// Spoilers (the same day): research reads the whole season, so nothing is missed, and what it adds carries whether the
// show has done this kind of thing in earlier seasons (anyone who's watched before expects it) and the first episode it
// applies from. A new-this-season moment past where the reader is (their Where I am mark) is held: not in the rows, the
// counts or the blocks, with no trace of it, until they're past that episode. A season's own "didn't fit" notes the same.
//
//   buildScoresPrompt({ show, season, airing, aired, episodeCount, blocks })   the question
//
// Two halves (the user, 2026-11-06): a rulebook's points can be a pair, one for an exclusive league (one team owns each
// person: scarcity does the rewarding) and one for a shared league (several teams can hold the same person: common moments
// cancel out, rare ones decide), and the review writes both: the shared half is the rung with the rarity step counted
// SHARED_RARITY times over, priced through the same chains; a number when the halves agree.
//
// A moment that isn't something one person did (the tip is revealed, a guest complains: a show's first research sometimes
// writes these) stands on nothing; when it was added by hand, the review proposes dropping it (`drop` on its row), a row
// to accept or decline like the rest, so research isn't asked about it every episode for nothing.
//   parseScoresAnswer(text)                                                     the JSON object in a chat's answer
//   reviewScores(answer, blocks, { castNames, mark, episodeCount, settled, counts })    what it would change, as blocks and rows
//   pickScores(blocks, review, declined)                                        the changes picked, as blocks
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { OPT, SCHEMA_VERSION, blocksProblems, camelId, partWord } = require('./rulebook-schema.js');
const { momentsFor } = require('./rulebook-moments.js');
const { parseRulebookAnswer, builtTwin } = require('./rulebook-research.js');
const { scaled, scaleOf, SCALE } = require('./scale.js');
const { standsOn, alwaysBrings, rarityCounted, rolesOwn, hunts } = require('./moment-worth.js');
const { diffBlocks, opLines } = require('./rulebook-patch.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => JSON.parse(JSON.stringify(v));
const ID = /^[a-z][A-Za-z0-9]*$/;

/** The ladder, top rung first. A moment stands on one rung; its points are the rung's. */
const STEPS = [
  { id: 'wonSeason', points: 6, test: "Won the whole season. The finale's winner, nobody else." },
  { id: 'wonAlone', points: 4, test: "Won the week's biggest contest on their own, or won a head-to-head that sent the loser home (an elimination)." },
  { id: 'bigPlay', points: 3, test: 'One or two people changed who went home or who was safe: saved someone else with an advantage, won a way back in, reached the final.' },
  { id: 'earned', points: 2, test: "Earned something most people there didn't: found or won an advantage, won a reward alone, won as one of a small team, picked first, survived being the target." },
  { id: 'edge', points: 1, test: 'A small edge on the field: voted for whoever went home, no votes against them, came 2nd, won as one of a large group, votes against them survived.' },
  { id: 'along', points: 0.5, test: 'Happened to most people who were there: took part, was picked, shared a reward, came 3rd.' },
  { id: 'nothing', points: 0, test: "Says nothing about how well they play (medically removed, arrived partway through), isn't something one person did (a happening of the show as a whole), or can't happen on this show." },
  { id: 'slip', points: -0.5, test: 'A small slip: sat out, voted against the majority, put at risk, picked last.' },
  { id: 'lost', points: -1, test: 'Lost to someone and stayed in: lost a head-to-head, finished last, had an advantage used against them, went home holding one, a finalist with no jury votes.' },
  { id: 'out', points: -2, test: 'Left the game by losing: voted out, lost the elimination, last across the line. The usual way out.' },
  { id: 'ownFault', points: -3, test: 'Left by their own doing: quit, disqualified, removed for conduct.' },
];
const LADDER = STEPS.map((r) => ({ ...r, points: scaled(r.points) }));
/**
 * What our own two studies found (docs/RESEARCH-scoring-values.md, docs/RESEARCH-traitors-scoring-values.md; the same asked of the whole library: scripts/dev-test/what-tracks.js), for
 * an AI choosing between two rungs (the user, 2026-12-30: "Those studies should be included in the prompt that scores"). Short, and no show named: it's asked of every one.
 */
const TRACKS = [
  'Reading the game right and acting on it (voting for whoever goes home, finding out somebody hidden) goes with lasting longest, far more than anything else. So does nobody voting against you.',
  'A play that changes who goes home is worth much more than finding or holding what did it.',
  "Winning alone tracks it a little. A group's win, a prize, a trip and a lucky find come up a lot and barely track it: keep them small.",
  "Being in danger and getting through says little by itself, unless something they did got them through.",
  'What most people there get every week is worth next to nothing, however good it sounds.',
  'A small slip is a tiebreaker (slip), never more.',
  "Going home is the big minus only where a person could see it coming. Picked off in secret, or hurt, isn't their play.",
  'Where the show has two sides, being on one is worth nothing: a good player on either should come out about even.',
];
/** How often a moment comes up across a season: what a moment on earned or above (RARITY_FROM) gains on top of its rung. */
const OFTEN = [
  { id: 'mostEpisodes', bump: 0, test: 'It comes up in most episodes.' },
  { id: 'someEpisodes', bump: 0.5, test: 'A few times a season.' },
  { id: 'onceOrTwice', bump: 1, test: 'Once or twice a season, or only at a set point like the final: a kind of play that comes round again.' },
  // One-off twists (the user, 2026-11-20, of Survivor 51's mutiny: "it's literally a one time moment, not a reoccurring. That'd
  // be like scoring Lewis's coin flip"): worth 0 whatever the rung, so they're shown and never scored.
  { id: 'oneOff', bump: 0, zero: true, test: "A twist the show offers once a season, not a kind of play that comes round again: a mutiny, a coin flip, a one-time offer or choice. It scores 0 whatever its rung: it rewards whoever happened to have that person that week, not how anyone plays. The final, every season's set point, isn't one: that's onceOrTwice." },
];
const RARITY = OFTEN.map((r) => ({ ...r, bump: scaled(r.bump) }));
/** The least a rung is worth for rarity to count: earned and up, what one or two people get. */
const FROM = 2;
const RARITY_FROM = scaled(FROM);
/** In a shared league (several teams can hold the same person) the rarity step counts this many times over. */
const SHARED_RARITY = 2;
/** A moment counted per amount (each point, each $1,000) isn't on the ladder: it's scored per unit, a small number. */
const UNIT = { id: 'perUnit', min: 0.01, max: 2 };
const PER_UNIT = { ...UNIT, min: scaled(UNIT.min), max: scaled(UNIT.max) };
/** Where what it adds comes from: the show's own repertoire, or this season's. */
const KNOWN = ['pastSeasons', 'thisSeason'];
const rungOf = (id) => STEPS.find((r) => r.id === id) || null;
const rarityOf = (id) => OFTEN.find((r) => r.id === id) || null;

// ---------- the question ----------

const pointsNow = (v) => (isObj(v) ? v.exclusive : v);
const sharedNow = (v) => (isObj(v) ? v.shared : v);
/** A value to write: the pair when the halves differ or the rulebook keeps a pair there already, else the number. */
const pair = (exclusive, shared, was) => (exclusive !== shared || isObj(was) ? { exclusive, shared } : exclusive);
const pointsWord = (v) => (isObj(v) ? `${v.exclusive} (${v.shared} when shared)` : String(v));

/** Where a moment comes from, in words: "the Daily challenge", "a way out", "the finale", "added by hand". */
function fromWord(m, blocks) {
  const seg = m.from.segment ? list(blocks.segments).find((s) => s.id === m.from.segment) : null;
  const twist = m.from.twist ? list(blocks.twists).find((t) => t.id === m.from.twist) : null;
  if (m.custom) return `added by hand${seg ? `, during ${seg.name}` : twist ? `, during ${twist.name}` : ''}`;
  if (seg) return seg.name;
  if (twist) return twist.name;
  if (m.from.wayOut) return 'a way out';
  if (m.from.finale) return 'the finale';
  return 'the rulebook';
}

const choices = (key) => OPT[key].map(([v, label, help]) => `"${v}" (${label}${help ? `: ${help}` : ''})`).join(', ');

/**
 * The What scores question: the show, how it's played, every moment with where it comes from and what it's worth now,
 * the ladder and the rarity steps, then the shape of the answer. The whole season is read: what's past the reader is held
 * back on our side (reviewScores), never left out of the question.
 */
function buildScoresPrompt({ show, season, airing = false, aired = 0, episodeCount = null, blocks } = {}) {
  const b = isObj(blocks) ? blocks : {};
  const what = [show, season].filter(Boolean).join(', ') || 'this TV show';
  const part = partWord(b).singular;
  const moments = momentsFor(b);
  const by = scaleOf(b);
  const parts = [];
  parts.push(
    `These are the moments of ${what} that score in a fantasy game people play along with at home: things one person can do in ${aPart(part)} to earn or lose points. Answer two things: what the show has that none of these moments cover, and which rung of the ladder below each moment you're asked to price stands on, with how often it comes up. Search the web first: the show's wiki (its earlier seasons too: what the show does, not only this season), its network's pages, and recaps${aired ? ` of this season's ${aired === 1 ? 'first episode' : `first ${aired} episodes`}` : ''}. Then answer with ONE JSON object in the shape at the end. Nothing after the JSON.`,
    '',
    'Five rules:',
    "1. No names and no results, anywhere. People read this before they've watched: never name anyone in the cast, and never say what happened in a particular episode. Describe what can happen, not what happened.",
    "2. Score by the ladder, nothing else. Every moment stands on one rung, chosen by the rung's test. Judge what the moment is and how often the show produces it, never how a season or a person is going: the same moment stands on the same rung with the same rarity today and next season. A twist the show offers once a season (a mutiny, a coin flip) takes rarity oneOff. A moment that isn't something one person did or had done to them (the tip is revealed, a guest complains, the weather turns) stands on nothing, and its why says so. When a moment always brings another with it for the same person in the same episode (winning the season means reaching the final; winning immunity means no votes against you at that vote), list the other's id in \"implies\": we price the two together, so never lower a rung for that yourself. The moments under \"Already priced\" have their points: never answer for those.",
    "3. A missing moment is something a recap reliably reports about one person as yes or no, a count or an amount, in the show's own words (\"Got in a fight\", \"Called out an opponent\", \"Eliminated in a purge\"). Never a judgement call (\"funniest moment\"), never something these moments already cover, never something that can't happen without one of them or that describes the same event as one (\"Was accused several times\" beside \"Was accused\"): one thing that happens scores once. Every fact about a vote that's listed below is there already, in whatever words. Never something that can't happen on this show. Its label is clear on its own: someone who reads only those words knows what happened to that person and whether it was good or bad for them (\"Picked at the meeting\" fails: picked for what? \"Picked to go home at the meeting\" passes). Up to 12, the most telling first. For each, say whether this kind of moment has happened in earlier seasons of the show (anyone who's watched before would expect it) or is new to this season, and the first episode of this season it could happen in under the show's rules.",
    '4. Score a moment by what the rulebook below says it means, never by a guess from its words. If a fan who reads only its words could take them two opposite ways (picked to stay, or picked to go home), score it as the rulebook means it and add "unclear": the two ways, in one short line. Only for a real double meaning: most moments have none.',
    '5. Anything that doesn\'t fit goes in "leftOut", one sentence each, with no names or results either, each with the first episode it concerns.',
    '',
    "What goes with playing well, counted over about 90 seasons of shows like this. Use it to choose between two rungs:",
    ...TRACKS.map((t) => `  - ${t}`),
    ...(hunts(b) ? ["  - Here one side is secret, and both sides must be worth the same played equally well: what somebody only gets to do because they have the secret role (its tasks, its meetings) stands on along."] : []),
    '',
    "The ladder. It's balanced already, so never adjust a value: the week's biggest win beats any two small edges, one bad week undoes at most one good one, and what most people get is small.",
    ...STEPS.map((r) => `  ${r.id}: ${r.points > 0 ? '+' : ''}${scaled(r.points, by)}. ${r.test}`),
    `  ${PER_UNIT.id}: for a moment counted per amount (each point, each $1,000, each day) only: give "points" per unit (the moment says per how much: "per 1,000" is per $1,000), between ${scaled(UNIT.min, by)} and ${scaled(UNIT.max, by)}, so a typical ${part}'s total for whoever does best lands on earned (${scaled(rungOf('earned').points, by)}) or wonAlone (${scaled(rungOf('wonAlone').points, by)}), and say the typical amount in "why". No rarity step.`,
    '',
    'Rarity, for every moment, from how the show has played across its seasons: a moment on earned or above gains this on top of its rung. A smaller one, or a negative one, gains nothing.',
    ...OFTEN.map((r) => (r.zero ? `  ${r.id}: 0 in all, whatever its rung. ${r.test}` : `  ${r.id}: +${scaled(r.bump, by)}. ${r.test}`)),
    ''
  );
  parts.push(`How ${show || 'the show'} is played, from its rulebook:`);
  for (const s of list(b.segments)) parts.push(`- ${s.name} (segment "${s.id}")${s.summary ? `: ${s.summary}` : ''}`);
  for (const t of list(b.twists)) parts.push(`- ${t.name} (twist "${t.id}")${t.summary ? `: ${t.summary}` : ''}`);
  for (const w of list(b.waysOut)) parts.push(`- Way out: ${w.name}`);
  if (b.season && b.season.finale && b.season.finale.summary) parts.push(`- The finale: ${b.season.finale.summary}`);
  if (airing) parts.push(`This season is still airing${aired ? `: ${aired}${episodeCount ? ` of ${episodeCount}` : ''} ${aired === 1 ? 'episode has' : 'episodes have'} aired` : ''}. Describe what can happen, as the show has set it up and aired so far.`);
  else if (episodeCount) parts.push(`This season has ${episodeCount} episodes.`);
  const priced = moments.filter((m) => standsOn(m, b));
  const toPrice = moments.filter((m) => !priced.includes(m));
  if (priced.length) {
    parts.push('', 'Already priced, the same on every show. Never answer for these, and never add one that says what one of them says:');
    for (const m of priced) parts.push(`- "${m.id}": ${m.label} · from ${fromWord(m, b)}`);
  }
  parts.push('', toPrice.length ? `The moments to price, each with its id, where it comes from, how it's counted, who answers it, and what it's worth now:` : 'There are none to price: "scores" is {}, and only what\'s missing is asked.');
  for (const m of toPrice) {
    const how = m.ask && m.ask.type === 'integer' && !m.ask.when ? 'each time' : m.ask && m.ask.type === 'number' ? `per ${m.per ? m.per.toLocaleString('en-US') : 'unit'}` : 'once';
    const who = m.auto ? 'known from how the game went' : m.aiFrom ? 'our AI looks it up, the league can say' : m.answeredBy === 'league' ? 'the league says' : 'research';
    parts.push(`- "${m.id}": ${m.label} · from ${fromWord(m, b)} · ${how} · ${who} · now ${pointsWord(m.defaultPoints)}`);
  }
  parts.push(
    '',
    'Every id is camelCase, made once from the label ("Called out an opponent" -> "calledOutAnOpponent"), and unique: never one of the ids above. Where "during" names where it happens, use a segment or twist id from above.',
    '',
    'The shape:',
    '{',
    `  "schema": ${SCHEMA_VERSION},`,
    '  "scores": { for EVERY moment to price above, by its id, and no other: { "rung": "<a rung id>", "rarity": "<a rarity id>", "points": only for perUnit, "implies": optional, ["<ids of moments this one always brings with it>"], "unclear": only as rule 4 says, "why": "one short line: which part of the test it meets" } },',
    '  "add": [ what\'s missing: {',
    '    "id", "label": "the way a recap would say it",',
    '    "rung": "<a rung id>", "rarity": "<a rarity id>", "points": only for perUnit, "why": "one short line",',
    `    "known": "${KNOWN[0]}" when this kind of moment has happened in earlier seasons of the show, else "${KNOWN[1]}",`,
    '    "firstEpisode": the first episode of this season in which it could happen under the show\'s rules: 1 if any episode, the episode a mechanic is introduced, the final\'s episode for the final. Never the episode it first did happen in.',
    `    "happens": how often it comes up, by the show's own habit, one of ${choices('happens')},`,
    '    "during": optional: { "segment": "<id>" } or { "twist": "<id>" } when it only happens there,',
    `    "counted": one of ${choices('counted')},`,
    '    "per": only when counted perUnit: how much one unit is, 1, 10, 100 or 1000 (a tip share in dollars: 1000),',
    `    "answeredBy": one of ${choices('answeredBy')},`,
    `    "reliability": only when answered by research, one of ${choices('reliability')},`,
    "    \"exceptWinners\": true when it happens during a segment someone wins and its winners can't have it",
    '  } ],',
    '  "leftOut": [ { "note": "anything that didn\'t fit, one sentence, no names or results", "firstEpisode": the first episode it concerns, 1 for the whole season } ]',
    '}'
  );
  return parts.join('\n');
}

const aPart = (part) => (/^[aeiou]/i.test(part) ? `an ${part}` : `a ${part}`);

// ---------- the answer ----------

/** A chat's answer -> the JSON object in it (chatter and code fences around it are fine). */
function parseScoresAnswer(text) {
  return parseRulebookAnswer(text);
}

const STOP = new Set(['a', 'an', 'the', 'was', 'were', 'is', 'got', 'each', 'their', 'at', 'in', 'of', 'by', 'for', 'to', 'as', 'and', 'on', 'with', 'from', 'despite', 'who', 'someone']);
const words = (s) =>
  new Set(
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w && !STOP.has(w))
  );
/** Two labels that say the same thing: their content words are mostly the same ("Eliminated in a purge" isn't "Eliminated"). */
function sameThing(a, b) {
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return false;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / Math.max(x.size, y.size) >= 0.75;
}
/** A cast member named in a label (whole words, any case). */
function namesIn(text, castNames) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9']+/g, ' ')} `;
  return castNames.filter((n) => {
    const first = String(n).toLowerCase().split(/\s+/)[0];
    return first.length > 2 && t.includes(` ${first} `);
  });
}

/**
 * The points a rung (or perUnit's own number) gives, with the rarity step on earned or above, or why it can't. A missing
 * or unknown rarity is the common one (a warning, in `note`), never a refusal: the rung is what matters. `by`: how many points a step is (scale.js); `unitsIn`: how many it was where perUnit's
 * own number was said.
 */
function pointsOf(entry, counted = null, flat = undefined, by = SCALE, unitsIn = by) {
  if (!isObj(entry)) return { problem: 'no rung' };
  const why = typeof entry.why === 'string' ? entry.why.trim().slice(0, 200) : '';
  // One of ours whose points are its own, however rare it is (moment-worth.js SIDES).
  if (Number.isFinite(flat)) return { points: scaled(flat, by), shared: scaled(flat, by), rung: entry.rung, rarity: null, why, note: null };
  const rung = rungOf(entry.rung);
  if (rung) {
    // What the results say of it beats what anybody says, bar a one-off: that's what it is, not how often.
    const rarity = (rarityOf(entry.rarity)?.zero ? null : rarityOf(counted)) || rarityOf(entry.rarity);
    const note = rarity ? null : entry.rarity === undefined ? 'no rarity given: counted as most episodes' : `"${entry.rarity}" isn't a rarity: counted as most episodes`;
    // A one-off twist is shown, never scored (RARITY oneOff), whatever its rung.
    if (rarity && rarity.zero) return { points: 0, shared: 0, rung: rung.id, rarity: rarity.id, why, note };
    const bump = rung.points >= FROM && rarity ? rarity.bump : 0;
    // The shared league's half: the rarity step counts SHARED_RARITY times over, nothing else moves.
    return { points: scaled(rung.points + bump, by), shared: scaled(rung.points + bump * SHARED_RARITY, by), rung: rung.id, rarity: rarity ? rarity.id : RARITY[0].id, why, note };
  }
  if (entry.rung === UNIT.id) {
    const p = Number(entry.points);
    const [min, max] = [scaled(UNIT.min, unitsIn), scaled(UNIT.max, unitsIn)];
    if (!Number.isFinite(p) || p < min || p > max) return { problem: `perUnit points should be between ${min} and ${max}` };
    const v = Math.round(((p * by) / unitsIn) * 100) / 100;
    return { points: v, shared: v, rung: UNIT.id, rarity: null, why, note: null };
  }
  return { problem: `"${entry.rung}" isn't a rung of the ladder` };
}

/** What a moment brings with it for the same person in the same episode, from the rulebook's structure: moment-worth.js alwaysBrings. Research's `implies` adds to it, never replaces it. */
const chainsOf = alwaysBrings;
/** The two chains there were before then: the winner is a finalist, and winning safety is no votes at the vote it protects at. */
function chainsAsWere(b) {
  const finalists = new Set(list(b.waysOut).filter((w) => w.means === 'finalist').map((w) => w.id));
  const out = new Map();
  for (const [from, to] of alwaysBrings(b)) {
    const kept = [...to].filter((id) => (finalists.has(id) && list(b.waysOut).some((w) => w.id === from)) || id.endsWith('ZeroVotes'));
    if (kept.length) out.set(from, new Set(kept));
  }
  return out;
}

/** Whether a moment's points were chosen by a person, for good (rulebook-schema.js momentNotes.fixed). */
const isFixed = (blocks, id) => !!(isObj(blocks.momentNotes) && isObj(blocks.momentNotes[id]) && blocks.momentNotes[id].fixed);

/** Whether someone up to `mark` may see something that first concerns `firstEpisode`: no mark, or the whole season, sees everything. */
function visibleAt(firstEpisode, mark) {
  if (!Number.isFinite(mark) || mark <= 0) return true;
  return firstEpisode <= mark;
}

/**
 * What the answer would change: every moment with its points now and after (the rung's, plus rarity), the moments it adds
 * (as custom moments with their points), what it left out and why, and the blocks with all of it applied. A moment the
 * answer didn't score keeps its points (a warning), but a built one stands where its kind does (standsOn), whatever the
 * answer says of it. `counts` is how often each really happened (db/rulebooks.js momentCounts), where that's known. `asWas`: priced the
 * way it was before 2026-12-30 (every rung the answer's own), for telling a price an answer gave from one somebody set (db/prices.js); or a release's name (moment-worth.js ERAS), as that one priced it, all before points were scaled (scale.js). `unitsIn`: how many points a step was where the answer
 * was asked for (rulebook_answers.points_scale), which only a perUnit's own number turns on. A split value ({ exclusive, shared }) takes the number for both, as
 * the editor's stepper does. `mark`: where the reader is (their Where I am mark); a new-this-season moment past it, and
 * a "didn't fit" note past it, are held: not in `added`, `leftOut`, `lines`, `changes` or `blocks`, only their ids in
 * `held` (for whoever keeps the answer open; never shown). No mark (0, null, Infinity) holds nothing. `settled`: ids
 * already used or put away, left out of everything. Writes nothing; `problems` are the applied blocks' own.
 */
function reviewScores(answer, blocks, { castNames = [], mark = null, episodeCount = null, settled = {}, counts = null, asWas = false, unitsIn } = {}) {
  const era = typeof asWas === 'string' ? asWas : null;
  const a = isObj(answer) ? answer : {};
  const b = clone(isObj(blocks) ? blocks : {});
  const done = isObj(settled) ? settled : {};
  const warnings = [];
  const rows = [];
  const added = [];
  const skipped = [];
  const held = [];
  const drops = [];
  const by = asWas ? 1 : scaleOf(b);
  const priceOf = (entry, counted, flat) => pointsOf(entry, counted, flat, by, by === 1 ? 1 : (unitsIn ?? by));
  const moments = momentsFor(b, { asWas: !!asWas });
  const byId = new Map(moments.map((m) => [m.id, m]));
  // What's scored: the answer's word for what was added and for amounts, our own for everything a rulebook's parts build.
  // (An answer with no scores in it at all answered nothing, so nothing moves.)
  const ours = new Map(isObj(a.scores) && asWas !== true ? moments.map((m) => [m.id, standsOn(m, b, era)]).filter(([, at]) => at) : []);
  const scores = { ...(isObj(a.scores) ? a.scores : {}), ...Object.fromEntries(ours) };
  const points = isObj(b.points) ? b.points : {};
  // The secret role's own work comes with the role, so it's no more than going along is (moment-worth.js rolesOwn).
  if (hunts(b) && !asWas) {
    for (const m of moments.filter((x) => x.custom && rolesOwn(counts, x.id))) if ((priceOf(scores[m.id]).points ?? 0) > scaled(rungOf('along').points, by)) scores[m.id] = { ...scores[m.id], rung: 'along', rarity: 'mostEpisodes' };
  }
  // What each moment brings with it: the structure's chains, plus research's `implies` (ids it knows, never itself).
  const chains = asWas === true ? chainsAsWere(b) : chainsOf(b, era);
  for (const [id, entry] of Object.entries(scores)) {
    if (!byId.has(id) || !isObj(entry)) continue;
    for (const other of list(entry.implies)) {
      if (typeof other !== 'string' || other === id) continue;
      if (!byId.has(other)) {
        warnings.push({ at: `scores.${id}.implies`, message: `${byId.get(id).label}: "${other}" isn't one of the rulebook's moments` });
        continue;
      }
      if (!chains.has(id)) chains.set(id, new Set());
      chains.get(id).add(other);
    }
  }
  // Each scored moment's rung value (the rung plus rarity, or perUnit's own number), before pricing.
  const scored = new Map();
  for (const m of moments) {
    if (done[m.id]) continue;
    const entry = scores[m.id];
    if (entry === undefined) continue;
    const got = priceOf(entry, rarityCounted(counts, m.id), ours.get(m.id)?.flat);
    if (!got.problem) scored.set(m.id, got);
  }
  // Outcome pricing: a moment is worth its rung MINUS what it brings along (priced first), so the two together are worth
  // the rung. What isn't scored, or is dropped, is worth what it is now; a cycle is cut where it closes.
  // Priced once per ownership mode: a shared league's halves chain among themselves.
  const priced = { exclusive: new Map(), shared: new Map() };
  const walking = new Set();
  const dropsAhead = new Set(moments.filter((m) => m.custom && scored.get(m.id)?.rung === 'nothing').map((m) => m.id));
  const valueOf = (id, mode = 'exclusive') => {
    if (priced[mode].has(id)) return priced[mode].get(id);
    if (dropsAhead.has(id)) return 0;
    const got = scored.get(id);
    const own = got ? (mode === 'shared' ? got.shared : got.points) : null;
    if (!got) return (mode === 'shared' ? sharedNow : pointsNow)(byId.get(id)?.defaultPoints ?? 0);
    if (got.rung === UNIT.id || walking.has(id)) return own;
    walking.add(id);
    let along = 0;
    for (const other of chains.get(id) ?? []) along += valueOf(other, mode);
    walking.delete(id);
    const v = along > 0 && own > 0 ? Math.max(0, Math.round((own - along) * 100) / 100) : own;
    priced[mode].set(id, v);
    return v;
  };
  for (const m of moments) {
    if (done[m.id]) continue;
    const now = pointsNow(m.defaultPoints);
    // Chosen by a person (momentNotes.fixed): it stands, whatever's said of it. What brings it along is priced as if it had its own rung, so choosing it moves nothing else.
    const entry = isFixed(b, m.id) ? null : scores[m.id];
    const same = { id: m.id, label: m.label, before: now, beforeWord: pointsWord(m.defaultPoints), after: now, afterShared: sharedNow(m.defaultPoints), rung: null, rarity: null, why: '', changed: false, drop: false };
    if (entry === null) {
      rows.push(same);
      continue;
    }
    if (entry === undefined) {
      warnings.push({ at: `scores.${m.id}`, message: `${m.label}: not scored, kept at ${pointsWord(m.defaultPoints)}` });
      rows.push(same);
      continue;
    }
    const got = priceOf(entry, rarityCounted(counts, m.id), ours.get(m.id)?.flat);
    if (got.problem) {
      warnings.push({ at: `scores.${m.id}`, message: `${m.label}: ${got.problem}, kept at ${pointsWord(m.defaultPoints)}` });
      rows.push(same);
      continue;
    }
    // Said, never acted on: asked to switch such moments off, it took good ones out too, and both of a pair it called the same (2026-12-16).
    if (typeof entry.unclear === 'string' && entry.unclear.trim()) warnings.push({ at: `scores.${m.id}.unclear`, message: `${m.label}: could be read two ways (${entry.unclear.trim().slice(0, 200)}). Reword it, or switch it off` });
    if (got.note) warnings.push({ at: `scores.${m.id}.rarity`, message: `${m.label}: ${got.note}` });
    // Added by hand and worth nothing: dropped, so it isn't asked about every episode for nothing.
    if (m.custom && got.rung === 'nothing') {
      drops.push(m.id);
      rows.push({ id: m.id, label: m.label, before: now, beforeWord: pointsWord(m.defaultPoints), after: 0, afterShared: 0, rung: got.rung, rarity: got.rarity, why: got.why, changed: true, drop: true });
      continue;
    }
    const value = valueOf(m.id);
    const shared = valueOf(m.id, 'shared');
    const brings = [...(chains.get(m.id) ?? [])].filter((o) => byId.has(o));
    const outcome = brings.length && value !== got.points ? { outcome: got.points, includes: brings } : {};
    if (brings.length && got.points > 0 && value === 0) warnings.push({ at: `scores.${m.id}`, message: `${m.label}: its rung is no more than what it brings along (${brings.map((o) => byId.get(o).label).join(', ')}), so it's worth 0 on top` });
    const changed = value !== now || shared !== sharedNow(m.defaultPoints);
    if (changed) points[m.id] = pair(value, shared, m.defaultPoints);
    rows.push({ id: m.id, label: m.label, before: now, beforeWord: pointsWord(m.defaultPoints), after: value, afterShared: shared, rung: got.rung, rarity: got.rarity, why: got.why, changed, drop: false, ...outcome });
  }
  for (const id of Object.keys(scores)) if (!moments.some((m) => m.id === id)) warnings.push({ at: `scores.${id}`, message: `"${id}" isn't one of the rulebook's moments` });

  const used = new Set([...moments.map((m) => m.id), ...list(b.segments).map((s) => s.id), ...list(b.twists).map((t) => t.id), ...list(b.waysOut).map((w) => w.id)]);
  const customs = list(b.customMoments).filter((m) => !drops.includes(m.id));
  for (const id of drops) delete points[id];
  // (With what's switched off: that was somebody's call, and one put back in other words would undo it.)
  const every = momentsFor(b, { includeOff: true, places: false }).filter((m) => !drops.includes(m.id));
  const labels = every.map((m) => m.label);
  for (const [i, raw] of list(a.add).entries()) {
    const label = isObj(raw) && typeof raw.label === 'string' ? raw.label.trim().slice(0, 120) : '';
    const skip = (why) => skipped.push({ label: label || `Added moment ${i + 1}`, why });
    if (!label) {
      skip('no description');
      continue;
    }
    const named = namesIn(label, castNames);
    if (named.length) {
      skip(`names ${named[0]}`);
      continue;
    }
    const twin = labels.find((l) => sameThing(l, label)) || builtTwin(b, label, every.filter((m) => !m.custom))?.label;
    if (twin) {
      skip(`the rulebook has it: ${twin}`);
      continue;
    }
    const got = priceOf(raw);
    if (got.problem) {
      skip(got.problem);
      continue;
    }
    let id = typeof raw.id === 'string' && ID.test(raw.id) ? raw.id : camelId(raw.id || label) || 'moment';
    for (let n = 2; used.has(id); n++) id = `${camelId(label) || 'moment'}${n}`;
    used.add(id);
    if (done[id]) continue;
    // Where it comes from, and from when: the show's own repertoire is never a spoiler; this season's is, until it's reached.
    const known = KNOWN.includes(raw.known) ? raw.known : 'thisSeason';
    const first = Number.isInteger(raw.firstEpisode) && raw.firstEpisode >= 1 ? raw.firstEpisode : 1;
    if (known === 'thisSeason' && !visibleAt(first, mark)) {
      held.push(id);
      continue;
    }
    if (got.note) warnings.push({ at: `add.${id}.rarity`, message: `${label}: ${got.note}` });
    const counted = OPT.counted.some(([v]) => v === raw.counted) ? raw.counted : 'yesNo';
    if (counted !== raw.counted) warnings.push({ at: `add.${id}.counted`, message: `${label}: counted once an episode (it said "${raw.counted}")` });
    const answeredBy = OPT.answeredBy.some(([v]) => v === raw.answeredBy) ? raw.answeredBy : 'research';
    if (answeredBy !== raw.answeredBy) warnings.push({ at: `add.${id}.answeredBy`, message: `${label}: answered by research (it said "${raw.answeredBy}")` });
    const m = { id, label, counted, answeredBy };
    if (counted === 'perUnit' && [10, 100, 1000].includes(Number(raw.per))) m.per = Number(raw.per);
    if (answeredBy === 'research') m.reliability = OPT.reliability.some(([v]) => v === raw.reliability) ? raw.reliability : 'usually';
    if (isObj(raw.during)) {
      if (typeof raw.during.segment === 'string' && list(b.segments).some((s) => s.id === raw.during.segment)) m.during = { segment: raw.during.segment };
      else if (typeof raw.during.twist === 'string' && list(b.twists).some((t) => t.id === raw.during.twist)) m.during = { twist: raw.during.twist };
      else warnings.push({ at: `add.${id}.during`, message: `${label}: happens anywhere (it named "${raw.during.segment || raw.during.twist}", which isn't a segment or twist here)` });
    }
    if (OPT.happens.some(([v]) => v === raw.happens)) m.happens = raw.happens;
    if (raw.exceptWinners === true && m.during && m.during.segment) m.exceptWinners = true;
    customs.push(m);
    labels.push(label);
    if (got.points !== 0 || got.shared !== 0) points[id] = pair(got.points, got.shared, null);
    added.push({ id, label, points: got.points, pointsShared: got.shared, rung: got.rung, rarity: got.rarity, why: got.why, known, firstEpisode: first, counted, answeredBy, during: m.during || null });
  }
  if (customs.length) b.customMoments = customs;
  else delete b.customMoments;
  if (Object.keys(points).length) b.points = points;
  else delete b.points;
  // "Didn't fit", each from the episode it concerns; a bare sentence (an older answer's shape) concerns the whole season.
  const leftOut = [];
  for (const l of list(a.leftOut)) {
    const note = typeof l === 'string' ? l : isObj(l) && typeof l.note === 'string' ? l.note : '';
    if (!note.trim()) continue;
    const first = isObj(l) && Number.isInteger(l.firstEpisode) && l.firstEpisode >= 1 ? l.firstEpisode : episodeCount || Infinity;
    if (visibleAt(first, mark)) leftOut.push(note.trim().slice(0, 300));
  }
  const ops = diffBlocks(blocks, b);
  return { blocks: b, rows, added, skipped, held, problems: blocksProblems(b), warnings, leftOut, lines: opLines(ops, blocks, b), changes: ops.length };
}

/**
 * The review's changes, only the ones picked (the desk's pick list: new moments first, then every moment with its value now
 * and proposed, each accepted or declined): `declined` is the ids left out, a moment's or an added moment's. Everything
 * else stays as `blocks` has it. `review` is reviewScores' (or the page's card: rows, added, blocks).
 */
function pickScores(blocks, review, declined = []) {
  const skip = new Set(declined);
  const b = clone(isObj(blocks) ? blocks : {});
  const from = isObj(review && review.blocks) ? review.blocks : {};
  const fromPoints = isObj(from.points) ? from.points : {};
  const points = isObj(b.points) ? b.points : {};
  const dropped = new Set(list(review && review.rows).filter((r) => r.drop && !skip.has(r.id)).map((r) => r.id));
  for (const r of list(review && review.rows)) if (r.changed && !r.drop && !skip.has(r.id) && Object.prototype.hasOwnProperty.call(fromPoints, r.id)) points[r.id] = fromPoints[r.id];
  for (const id of dropped) delete points[id];
  const customs = list(b.customMoments).filter((m) => !dropped.has(m.id));
  for (const m of list(review && review.added)) {
    if (skip.has(m.id) || customs.some((x) => x.id === m.id)) continue;
    const made = list(from.customMoments).find((x) => x.id === m.id);
    if (!made) continue;
    customs.push(clone(made));
    if (Object.prototype.hasOwnProperty.call(fromPoints, m.id)) points[m.id] = fromPoints[m.id];
  }
  if (customs.length) b.customMoments = customs;
  else delete b.customMoments;
  if (Object.keys(points).length) b.points = points;
  else delete b.points;
  return b;
}

module.exports = { LADDER, TRACKS, RARITY, RARITY_FROM, SHARED_RARITY, PER_UNIT, KNOWN, chainsOf, buildScoresPrompt, parseScoresAnswer, reviewScores, pickScores };
