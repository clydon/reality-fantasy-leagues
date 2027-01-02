// A game spec in plain words (docs/PLAN-start-a-game-gpt.md, "The wizard"): the game in a sentence at the top of the
// wizard, How it works as a rule a line, and the details nobody asked about (recommended, out of sight).
//
//   describeSpec(spec, ctx) -> { name, sentence, parts, rules, details }
//
//   sentence  "A Weekly Lineup for Survivor 51: everyone drafts 5 and starts 3 each episode, Episode 7 to the finale.
//             Scored by Survivor 51's rules."
//   parts     the sentence in pieces, each with the part of the spec it says (`at`: preset, about, get, count, span,
//             score, ask, rank), so the wizard can show what someone said as theirs and what we chose as ours
//   rules     How it works: the Rules sheet (game-rules.ts gameRules reads it, step A2)
//   details   [{ id, label, value, recommended }]: the draft room, who can join, waivers, side bets (beside a draft), finale
//             predictions (a draft's questions)...
//
//   ctx       what the spec refers to, in the show's words: { show: 'Survivor 51', castaway: 'castaway', castaways,
//             part: { singular: 'episode', plural: 'episodes' }, groups: the scoring groups' labels, moments: [{ id,
//             label, defaultPoints }], stats: [{ key, label: 'home run' }], phases: [{ id, name: 'Merged' }] }. All
//             optional.
//
// Pure CommonJS, like ./schema.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ./schema.js */
const { LINE_GAME, CARD_OUT_HOURS, PRESET_LABELS, NAMES, fullSpec, countKind, presetOf, sameValue, own, spanStart, spanEnd, spanEndPhase, playsAs, callsAsk, finaleIn, draftQuestions, asYouGo, fillsAt, picksInTurn, swapsAsYouGo, betsFit, poolParts, poolWays, budgetParts, paidOf, keepParts, seatPeople, guesses, guessFits, knockoutParts, answerParts, livesQuestion, matchupParts, categoryParts, squaresParts, ordinalWord, questionsGame, poolByPoints, lastedQuestion, teamParts, handicapParts, stageOn, ON_CHANGE, nextStageAts, fallsTo, stageSide, mainCount, stageAlongside, stageSeason, seasonKey, sameSeason, isPlayers, isBeat, waiverOwnOf, waiverMoves, weekParts, momentsPick, bankOf, oddsTimes, splitBet, isTicket, ticketOf, rolesOf, twistOf, poolFilter, cardOf, isCardQuestion, onlyCard, questionLines, lifeRides, askOf: linesOf, OUTSIDE } = require('./schema.js');
const { PLAYOFFS } = require('../sequence/bracket.js');
const { timesOf } = require('./answers.js');
const { CALLED } = require('../awards/ballot.js');
const { askNow, doesNow } = require('../does-what.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const say = (n) => NUMBER_WORDS[n] || String(n);
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v, min) => Number.isInteger(v) && v >= min;
/** A game of questions' parlays (A9) as far as they're said: each with its list of questions (a spec still being made can have
 *  half of one). */
const parlaysOf = (score) => (isObj(score) && Array.isArray(score.parlays) ? score.parlays.filter((p) => isObj(p) && Array.isArray(p.of)) : []);
/** "a, b and c". */
const listOf = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const pointsWord = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

function wordsOf(ctx) {
  const c = isObj(ctx) ? ctx : {};
  const castaway = c.castaway || 'person';
  const part = isObj(c.part) && c.part.singular ? c.part : { singular: 'episode', plural: 'episodes' };
  return {
    show: c.show || null,
    // Everybody at their own pace (a rule or two is said otherwise: nobody waits for anybody).
    ownPace: c.ownPace === true,
    // At your own pace, somebody's out once everybody still in has watched (KnockoutLogic.waitsForAll).
    cutsWait: c.cutsWait === true,
    castaway,
    castaways: c.castaways || (c.castaway ? `${castaway}s` : 'people'),
    part: part.singular,
    parts: part.plural || `${part.singular}s`,
    Part: cap(part.singular),
    Parts: cap(part.plural || `${part.singular}s`),
    groups: Array.isArray(c.groups) ? c.groups.filter(Boolean) : [],
    // A10 part 3: what the show calls one of its groups ("tribe"), for a draft spread across them.
    group: typeof c.group === 'string' && c.group ? c.group.toLowerCase() : 'group',
    moments: Array.isArray(c.moments) ? c.moments : null,
    stats: new Map((Array.isArray(c.stats) ? c.stats : []).map((x) => (isObj(x) ? [x.key, x.label || x.key] : [x, x]))),
    // L4 part 1b: the stats a categories game can name, each with its label ("Field goal percentage"), which way is better and
    // whether it's a rate.
    categories: new Map((Array.isArray(c.categories) ? c.categories : []).map((x) => (isObj(x) ? [x.key, { label: x.label || x.key, better: x.better, rate: !!x.rate }] : [x, { label: x, better: undefined, rate: false }]))),
    // L1 part 4a: a sport's position groups ("Goalkeepers") and its bouts' formats ("5 sets"), for a stats score's tables.
    positions: new Map((Array.isArray(c.positions) ? c.positions : []).map((x) => (isObj(x) ? [x.key, x.label || x.key] : [x, x]))),
    // G3 part 3b: the page's teams by id, for a pool of some teams' players.
    teams: new Map((Array.isArray(c.teamList) ? c.teamList : []).filter((t) => isObj(t) && t.id).map((t) => [String(t.id), t.name || String(t.id)])),
    formats: new Map((Array.isArray(c.formats) ? c.formats : []).map((x) => (isObj(x) ? [String(x.key), x.label || String(x.key)] : [String(x), String(x)]))),
    // L4 part 2: a sport's word for its periods (squares pay at their ends), and the draws a bracket can be of ("Men's singles").
    period: isObj(c.periods) && c.periods.word ? { word: c.periods.word, plural: c.periods.plural || `${c.periods.word}s`, regulation: Number.isInteger(c.periods.regulation) ? c.periods.regulation : null } : { word: 'period', plural: 'periods', regulation: null },
    draws: new Map((Array.isArray(c.draws) ? c.draws : []).map((x) => (isObj(x) ? [x.key, x.label || x.key] : [x, x]))),
    phases: new Map((Array.isArray(c.phases) ? c.phases : []).filter(isObj).map((p) => [p.id, p.name || p.id])),
    // docs/PLAN-at-risk.md: the show's word for each way out ("banished"), by its exit's name; unsaid, the exit's own name.
    ways: new Map((Array.isArray(c.ways) ? c.ways : []).filter(isObj).flatMap((x) => (Array.isArray(x.exits) ? x.exits : []).map((e) => [e, x.word]))),
    // A12 part 2, inside a game in stages: a stage a format change starts says where it starts in these words, and the stage
    // before it runs until then.
    fromChange: typeof c.fromChange === 'string' ? c.fromChange : null,
    // How many parts the season has, when the context knows (a one-game season says "just the one game", never "all season").
    total: Number.isInteger(c.total) && c.total > 0 ? c.total : null,
    // A12 part 2b: the words for where the stage ends ("until there are no more teams"), else true: until the format changes.
    untilChange: typeof c.untilChange === 'string' && c.untilChange ? c.untilChange : c.untilChange === true,
    // G3 part 3b (part 3a's Noticed): a stage of a game in stages, whose end is the stage's, not the finale.
    stage: c.stage === true,
    // Settings Round 4 (BACKLOG 243): a running game's own rules that live outside its spec (league settings, Round 3b), for How it
    // plays: benchFill, the first episode an empty starting slot fills from the bench; newMoments, when a moment the show adds
    // mid-season counts (the game's choice, else the show's default, which the caller reads); bets, whether any side bet was ever made.
    running: isObj(c.running) ? c.running : null,
    // BACKLOG 115: the show crowns a winner (its format's winnerExitMethod), so a pool that stays in is winner-only at the finale
    // (state-logic.js nightOf). Unsaid, nothing is said about the finale.
    winner: c.winner === true,
  };
}
/** docs/PLAN-at-risk.md: some ways out in the show's words: "banished", "banished or murdered". */
const waysWord = (ways, w) => [...new Set(ways.map((x) => w.ways.get(x) || String(x).toLowerCase()))].join(' or ');
/** BACKLOG 115: a pool's finale rule, said where the engine plays it (PickEmLogic.winnerFinale): a pool that stays in, on a show that
 *  crowns a winner, whose span reaches the finale (not one that ends at an episode or a phase, nor a stage's). */
function finaleRule(s, w) {
  if (!w.winner || s.score.by !== 'survive' || s.score.means === 'scores') return [];
  if (spanEnd(s.span) !== null || spanEndPhase(s.span) || w.stage || w.untilChange) return [];
  return ['In the finale only the winner survives, so pick who you think wins.'];
}
/** Settings Round 4 (BACKLOG 243): a running game's bench rule in How it plays, in Manage this game's words. */
function benchRule(s, w) {
  const from = w.running && w.running.benchFill;
  if (!isNum(from)) return [];
  // The critique's fix (settings Round 4): the episode it starts from leads, not tacked on after.
  return [`${from > 1 ? `From ${w.Part} ${from}, if` : 'If'} a starter goes home and nobody changes the lineup, the first on the bench starts.`];
}
/** Settings Round 4 (BACKLOG 243): when a moment the show adds mid-season counts here (Round 3b, A17), for a game scored by moments. */
function newMomentsRule(s, w) {
  const rule = w.running && w.running.newMoments;
  if (s.score.by !== 'moments' || !rule) return [];
  if (rule === 'start') return [`If the show adds a moment mid-season, it counts from the start: the ${w.parts} already played count it too.`];
  if (rule === 'vote') return [`If the show adds a moment mid-season, you vote on whether it counts from the start or only from the next ${w.part}. Until you decide, it's the next ${w.part}.`];
  return [`If the show adds a moment mid-season, it counts from the next ${w.part} on.`];
}
/** G3 part 3b (part 3a's Noticed): when the most wins: by the finale, the end of a game that stops before it, or a stage's end. */
const byEnd = (s, w) => (w.stage ? 'by the end of the stage' : isObj(s.span) && isNum(s.span.to) ? `by ${w.Part} ${s.span.to}` : isObj(s.span) && isObj(s.span.to) ? 'by the end of the game' : 'by the finale');
// A12 part 2: the kinds of format change in words ("teams form", "everyone goes on alone"); a list that's F3's MAJOR is "a major
// change of format". The words are the user's (U0).
const CHANGE_WORDS = {
  'teams-formed': 'teams form',
  'pairs-formed': 'pairs form',
  'split-into-individuals': 'everyone goes on alone',
  merge: 'the merge',
  swap: 'a swap',
  'swap-all': 'a swap that leaves no group as it was',
  newcomer: 'someone new comes in',
  'new-phase': 'a new phase begins',
};
/** Where a stage a format change starts plays from, in words: "from the first major change of format", "from each time teams form
 *  or everyone goes on alone". */
function onWords(on) {
  const major = sameValue([...on.change].sort(), [...ON_CHANGE.change].sort());
  const ks = on.change.map((k) => CHANGE_WORDS[k] || k);
  const or = ks.length <= 1 ? ks.join('') : `${ks.slice(0, -1).join(', ')} or ${ks[ks.length - 1]}`;
  if (major) return on.again ? 'from each major change of format' : 'from the first major change of format';
  return on.again ? `from each time ${or}` : `from the first time ${or}`;
}
/** A phase by its name ("Merged"), else its id. */
const phaseWord = (id, w) => w.phases.get(id) || id;

/** "Episode 7 to the finale", "Games 1–3", "just Game 1", "all season"; a phase start (A3): "from when Merged starts",
 *  and once that's settled "Episode 9 to the finale, starting with Merged" (aired or still to come). An end at a phase (A12 part
 *  1): "until Merged starts", "Episode 2 until Merged starts", and once that's settled "Episodes 1–8, until Merged". */
function spanWords(span, w) {
  // A12 part 2: a stage a format change starts (until its own end, when it has one), and the stage before it.
  if (span.from === null) {
    const start = w.fromChange || 'from a change of format';
    const endPhase0 = spanEndPhase(span);
    if (endPhase0) return `${start} until ${phaseWord(endPhase0, w)} starts`;
    return span.to === null ? start : `${start} to ${w.Part} ${spanEnd(span)}`;
  }
  if (w.untilChange && span.to === null) {
    const first = spanStart(span);
    const start = isObj(span.from) ? (first === null ? `from when ${phaseWord(span.from.phase, w)} starts ` : `${w.Part} ${first} `) : span.from === 1 ? '' : `${w.Part} ${span.from} `;
    return `${start}${typeof w.untilChange === 'string' ? w.untilChange : 'until the format changes'}`;
  }
  const endPhase = spanEndPhase(span);
  if (endPhase) {
    const name = phaseWord(endPhase, w);
    const first = spanStart(span);
    const last = spanEnd(span);
    const start = isObj(span.from) ? (first === null ? `from when ${phaseWord(span.from.phase, w)} starts` : `${w.Part} ${first}`) : span.from === 1 ? '' : `${w.Part} ${span.from}`;
    if (last !== null && first !== null) return last < first ? `never: ${name} came first` : last === first ? `just ${w.Part} ${first}, until ${name}` : `${w.Parts} ${first}–${last}, until ${name}`;
    return `${start ? `${start} ` : ''}until ${name} starts`;
  }
  if (isObj(span.from)) {
    const name = phaseWord(span.from.phase, w);
    const at = spanStart(span);
    const end = span.to === null ? ' to the finale' : ` to ${w.Part} ${span.to}`;
    return at === null ? `from when ${name} starts${span.to === null ? '' : end}` : `${w.Part} ${at}${end}, starting with ${name}`;
  }
  if (span.to === null) return span.from === 1 ? (w.total === 1 ? `just the one ${w.part}` : 'all season') : `${w.Part} ${span.from} to the finale`;
  return span.to === span.from ? `just ${w.Part} ${span.from}` : `${w.Parts} ${span.from}–${span.to}`;
}

/** "a" or "an": by its sound, so an initialism by its first letter's name ("an HR", "a TB"). */
const article = (word) => (/^[A-Z]{2,}/.test(word) ? /^[AEFHILMNORSX]/.test(word) : /^[aeiou]/i.test(word)) ? 'an' : 'a';
/** "5 a home run and 1 an assist". */
const statsWords = (points, w) => listOf(Object.entries(points).map(([k, p]) => {
  const label = w.stats.get(k) || k;
  return `${p} ${article(label)} ${label}`;
}));

const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/**
 * L1 part 4a: a stats score in words: each stat's points, a position's own beside it ("6 a goal (10 for goalkeepers)"), each
 * place's ("by place: 25 for 1st and 8 for 4th–10th") and a bout's format's ("scheduled for 5 sets: 2 a game won").
 */
/** When lineups or picks lock (`what`): at each part's start, or (L3 part 2b, a sport's daily or weekly lock) at the day's or week's
 *  first start, for everything that day or week (impeccable clarify, 2026-11-06: a later game's lineup locks early with the rest). A
 *  part that's itself a calendar word (a slate's day, week or round) is its games. */
function lockRule(what, s, w) {
  const tail = 'Change yours as often as you like until then.';
  // L8 part 1's engine items, a lineup locking at each game's start (impeccable clarify, 2026-11-06: the one fact first, each person at
  // their own game; then what's still yours to change; then which lineup a game counts for).
  if (s.closes === 'game') return `Each ${w.castaway} locks when their game starts, for the rest of that day. Change the rest of your lineup as often as you like until theirs start: each game counts for whoever's in your lineup when it starts.`;
  if (s.closes !== 'daily' && s.closes !== 'weekly') return `${what} lock when the ${w.part} starts. ${tail}`;
  const span = s.closes === 'daily' ? 'day' : 'week';
  const one = ['day', 'week', 'round', 'gameweek', 'matchday'].includes(w.part) ? 'game' : w.part;
  return `${what} lock when the ${span}'s first ${one} starts, for every ${one} that ${span}. ${tail}`;
}
/** How many stats a table scores past which the sentence names it rather than reading it out (the user, 2026-12-13, on a Game-night
 *  draft's 30: "unformatted and hard to skim thru, it's also very long"): the table itself goes in `table`, for a screen to lay out. */
const LONG_TABLE = 4;

/** A stat table as rows (the stat's word, its points, and a position's own points when it has any), in the table's order. */
function statTableOf(sc, w) {
  const flat = isObj(sc.points) ? sc.points : {};
  const pos = isObj(sc.byPosition) ? sc.byPosition : {};
  const label = (k) => w.stats.get(k) || k;
  const out = [];
  for (const k of [...new Set([...Object.keys(flat), ...Object.keys(pos)])]) {
    const own = isObj(pos[k]) ? Object.entries(pos[k]).filter(([, p]) => p !== flat[k]).map(([g, p]) => `${p} for ${(w.positions.get(g) || g).toLowerCase()}`) : [];
    out.push({ stat: k, label: label(k), points: flat[k] !== undefined ? flat[k] : null, note: own.length ? listOf(own) : null });
  }
  return out;
}

/** A stat table too long to read out in a sentence (LONG_TABLE), with nothing in it a row can't say (by place, by format). */
function longTable(sc, w) {
  return statTableOf(sc, w).length > LONG_TABLE && !Object.keys(isObj(sc.byPlace) ? sc.byPlace : {}).length && !Object.keys(isObj(sc.byFormat) ? sc.byFormat : {}).length;
}

function statScoreWords(sc, w) {
  const flat = isObj(sc.points) ? sc.points : {};
  const pos = isObj(sc.byPosition) ? sc.byPosition : {};
  const label = (k) => w.stats.get(k) || k;
  const each = (p, k) => `${p} ${article(label(k))} ${label(k)}`;
  const out = [];
  for (const k of [...new Set([...Object.keys(flat), ...Object.keys(pos)])]) {
    const own = isObj(pos[k]) ? Object.entries(pos[k]).filter(([, p]) => p !== flat[k]).map(([g, p]) => `${p} for ${(w.positions.get(g) || g).toLowerCase()}`) : [];
    if (flat[k] !== undefined) out.push(own.length ? `${each(flat[k], k)} (${listOf(own)})` : each(flat[k], k));
    else if (own.length) out.push(`${article(label(k))} ${label(k)}: ${listOf(own)}`);
  }
  const words = [];
  if (out.length) words.push(listOf(out));
  for (const [k, t] of Object.entries(isObj(sc.byPlace) ? sc.byPlace : {})) {
    const at = Object.entries(t).map(([r, p]) => {
      const [a, b] = String(r).split('-');
      return `${p} for ${b === undefined ? nth(Number(a)) : `${nth(Number(a))}–${nth(Number(b))}`}`;
    });
    words.push(`by ${label(k)}: ${listOf(at)}`);
  }
  for (const [f, t] of Object.entries(isObj(sc.byFormat) ? sc.byFormat : {})) words.push(`scheduled for ${w.formats.get(f) || f}: ${statsWords(t, w)}`);
  return words.join('; ');
}

/** A question's words, or its id while it has none yet. */
const askOf = (q) => String((q.ask && askNow(q)) || q.id || 'A question').trim();
/** A moment by its words, as the show calls it (its id when the context doesn't say). */
const momentWord = (w) => (id) => {
  const m = Array.isArray(w && w.moments) ? w.moments.find((x) => x && x.id === id) : null;
  return m && m.label ? m.label.replace(/\.\s*$/, '').toLowerCase() : id;
};
/** C7: what a question on the card asks of each line, by how its moment settles it. */
const CARD_ASKS = { happened: 'whether it happens', count: 'how many times it happens', who: 'who does it', most: 'who does it most' };
/** C7: a question on the card as a phrase in a list: "whether each of the card's four moments happens". */
function cardPhrase(q, c) {
  const n = c && Number.isInteger(c.each) ? c.each : 0;
  const them = n === 1 ? "the card's moment" : `each of the card's ${say(n)} moments`;
  const take = isObj(q.settle) ? q.settle.take : null;
  if (take === 'who') return `who does ${them}`;
  if (take === 'most') return `who does ${them} most`;
  if (take === 'count') return `how many times ${them} happens`;
  return `whether ${them} happens`;
}
/** C7: the card itself, as the sentence and How it works say it: what it's drawn from and how. */
function cardSentence(c, w) {
  const list = c.of.map(momentWord(w));
  // A14 part 6: a card a host chooses (its words through impeccable's clarify, 2026-11-06: "chooses", never "writes" or "picks").
  if (c.from === 'host') return `Each ${w.part}, one of you hosts and chooses its card: ${say(c.each)} of ${listOf(list)}.`;
  if (c.each >= c.of.length) return `Each ${w.part}'s card: ${listOf(list)}.`;
  // C7 part 2: a card the bot chooses (its words through impeccable's clarify, 2026-11-06).
  if (c.from === 'bot') {
    const late = c.fallback === 'void'
      ? `that ${w.part} has no card: nothing scores for it either way`
      : `it's the next ${say(c.each)} in turn`;
    return `Each ${w.part}'s card is ${say(c.each)} of ${listOf(list)}, picked by the AI from what's in play that ${w.part}. It's out by ${CARD_OUT_HOURS} hours before the ${w.part} airs. If the AI hasn't picked by then, ${late}.`;
  }
  return `Each ${w.part}'s card is the next ${say(c.each)} of ${listOf(list)}, in turn, so it's new each ${w.part}.`;
}
/** A14 part 6: a card a host chooses, How it works' rules after its sentence: the turn, the deadline, too few, the host's own answers. */
function hostRules(c, w) {
  if (!c || c.from !== 'host') return [];
  const n = say(c.each);
  return [
    'You take turns hosting, in the order you joined. Anyone who joins later goes last; anyone who leaves is skipped.',
    `The host has until ${c.closes} ${c.closes === 1 ? 'hour' : 'hours'} before the ${w.part} airs to choose, and can change the card until then. Only the host sees it until then; then everyone does.`,
    c.fallback === 'void'
      ? `If the host chooses fewer than ${n} in time, only theirs count. If they choose none, nothing scores that ${w.part}.`
      : `If the host chooses fewer than ${n} in time, the rest come from the list, in turn.`,
    c.hostAnswers === false ? 'The host sits out the card they chose.' : 'The host answers the card too.',
  ];
}
/** C7: the questions a ticket is built from, as the spec names them (a question on the card once, for all its lines). */
const legsOf = (q, all) => (isObj(q.settle) && Array.isArray(q.settle.of) ? q.settle.of : []).map((id) => all.find((x) => x.id === id)).filter(Boolean);
/** C7: a card's lines, as a ticket's legs are said. */
const cardLegs = (s) => {
  const c = s ? cardOf(s) : null;
  return c && Number.isInteger(c.each) ? `the card's ${say(c.each)} lines` : "the card's lines";
};
/** C7: a ticket's parts with a card's lines as its legs (the game's questions as they're answered: askOf). */
const ticketIn = (q, s) => ticketOf((s ? linesOf(s) : []).find((x) => x.id === q.id) || q);
/** A question as a phrase in a list: "who wins", "total points: over or under (237.5)". */
/** G3 part 3: a question naming several (a podium's 3, the final three), each it gets scoring. */
/** People named whose stats add up (Pick a few). */
const isSum = (q) => isObj(q.settle) && q.settle.by === 'stat' && q.settle.take === 'sum';
const namesSeveral = (q) => NAMES.includes(q.answer) && isInt(q.pick, 2) && q.each === undefined;
/** docs/PLAN-story-games.md: how many questions an episode has, and whether they're all a game asks. */
const SEES = 5;
const isSee = (q) => isObj(q) && q.answer === 'see';
/** A ceremony's ballot (docs/PLAN-award-shows.md, section 6): its questions are its awards. */
const isBallot = (q) => isSee(q) && q.awards === true;
const longShots = (q) => isBallot(q) && q.longShots === true;
/** ...played with films and not with picks (awards/works.js). */
const isFilms = (q) => isBallot(q) && !!q.films;
const onlySee = (asks) => asks.length > 0 && asks.every(isSee);
function questionPhrase(q) {
  const text = askOf(q).replace(/\?$/, '');
  const lower = /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  // G3 part 3 (impeccable clarify): the majority's question asked back as a reported one, "who will most of you say goes home" as
  // "who most of you will say goes home".
  // (And whether something happens, asked back: "is an idol found" as "whether an idol is found", "does anyone get a clue" as "whether anyone gets a clue".)
  const asked = q.answer !== 'yesNo' || !isObj(q.settle) || q.settle.by !== 'moment' || q.own ? lower : lower
    .replace(/^does anyone (.+)$/, (_, does) => `whether anyone ${doesNow(does)}`)
    .replace(/^is anyone (.+)$/, 'whether anyone is $1')
    .replace(/^is (an? .+?) ((?:[a-z]+ed|found|won|given|stolen|drawn)\b.*)$/, 'whether $1 is $2');
  const reported = asked.replace(/^(who|what|which) will ((?:most|fewest) of (?:you|us)) (say|pick|guess)\b/, '$1 $2 will $3');
  // Asked of each game of the episode (each: 'game'): "who wins each game", any other "(each game)".
  const phrase = q.each === 'game' ? (/^who wins$/.test(reported) ? 'who wins each game' : `${reported} (each game)`) : reported;
  // A person answer naming several: how many ("pick 3").
  const picks = namesSeveral(q) && !isSum(q) ? ` (pick ${q.pick})` : '';
  if (q.answer === 'overUnder' && q.line === LINE_GAME) return `${phrase} (the game's line)`;
  return q.answer === 'overUnder' && typeof q.line === 'number' ? `${phrase} (${q.line})` : `${phrase}${picks}`;
}

/** How many moments' points the spec changes from the rulebook's (its defaults for the draft's ownership), or null. A
 *  moment the rulebook switched off scores nothing whatever its points, so changing them changes nothing. */
function changedPoints(points, own, moments) {
  if (!isObj(points)) return 0;
  if (!moments) return null;
  const def = new Map(moments.filter((m) => !m.off).map((m) => [m.id, isObj(m.defaultPoints) ? m.defaultPoints[own === 'shared' ? 'shared' : 'exclusive'] || 0 : m.defaultPoints || 0]));
  // One only the couch can say, held at 0 so the game plays (start-gallery's fitCouchWord), is nobody's change.
  const couch = new Set(moments.filter((m) => m.answeredBy === 'league').map((m) => m.id));
  return Object.entries(points).filter(([id, p]) => def.has(id) && def.get(id) !== p && !(p === 0 && couch.has(id))).length;
}

/** Whether the spec takes away every point the rulebook would cost (each moment worth less than 0 now 0 or more, none made
 *  negative) and how many other moments' points it changes: "no negative points" said plainly. Null when it doesn't, or when
 *  the rulebook costs nothing to begin with. */
function noNegatives(points, own, moments) {
  if (!isObj(points) || !moments) return null;
  const def = new Map(moments.filter((m) => !m.off).map((m) => [m.id, isObj(m.defaultPoints) ? m.defaultPoints[own === 'shared' ? 'shared' : 'exclusive'] || 0 : m.defaultPoints || 0]));
  const now = (id) => (Object.prototype.hasOwnProperty.call(points, id) && typeof points[id] === 'number' ? points[id] : def.get(id));
  if (![...def.keys()].some((id) => def.get(id) < 0) || [...def.keys()].some((id) => now(id) < 0)) return null;
  // Every other change named: a penalty that now scores more than 0 is a change of its own, not only a loss taken away.
  return { others: Object.entries(points).filter(([id, p]) => def.has(id) && def.get(id) !== p && !(def.get(id) < 0 && p === 0)).length };
}

/** The preset's name, while the spec still plays the preset's game (the same parts); else null: "A game". Outlast in reverse
 *  (A9 part 2) is another game. */
function nameOf(s) {
  const p = presetOf(s);
  // A pool with lives ranked by who's still standing (A10 part 2) is still a Survival Pool; a draft's stock market ranked by worth
  // (part 3c) is still its draft's game.
  // A11 part 1: a draft that knocks players out is still its draft's game; part 4, one played head to head. C2 part 4b: a pool ranked
  // by its points, or head to head, is still a Survival Pool.
  // C5: weeks won too.
  const rank = p && (p.rank.by === s.rank.by || (s.score.by === 'survive' && (s.rank.by === 'standing' || s.rank.by === 'total' || s.rank.by === 'matchups' || s.rank.by === 'weeks')) || (s.get.by === 'draft' && (s.rank.by === 'worth' || s.rank.by === 'standing' || s.rank.by === 'matchups' || s.rank.by === 'weeks')));
  const same = p && p.get.by === s.get.by && countKind(p.count) === countKind(s.count) && p.score.by === s.score.by && rank && !s.score.reverse;
  return same ? PRESET_LABELS[s.preset] : null;
}

/** A multiplier in words (A9 part 2): "double", "triple", "half", "1.5 times". */
const timesWord = (x) => ({ 2: 'double', 3: 'triple', 4: 'quadruple', 0.5: 'half', 1.5: '1½ times' })[x] || `${x} times`;
/** A game's captain (score.captain), or null. */
const captainOf = (s) => (isObj(s.score) && isObj(s.score.captain) && isNum(s.score.captain.times) ? s.score.captain : null);
/** Who it is and what it does, one line everywhere the rules are read (BACKLOG 1186: there's always one). */
function captainRule(s, w) {
  const c = captainOf(s), word = timesWord(c.times);
  // (Put in with the game on, it counts from the next one played: `from`.)
  return `${isInt(c.from, 1) ? `From ${cap(w.part)} ${c.from}, your` : 'Your'} captain scores ${/times$/.test(word) ? `${word} as much` : word}. It's your first pick${countKind(s.count) === 'start' ? " who's starting" : ''}, until you choose somebody else.${c.rest === true && !(s.span && s.span.from === s.span.to) ? ` Nobody is your captain two ${w.parts} in a row.` : ''}`;
}
/** When a draft's points multiply (A9 part 2: score.times), as a phrase: "in the finale", "in Episode 7", "in Episodes 1–3",
 *  "from Episode 10 on", "in Merged". */
function whenPhrase(t, w) {
  if (!isObj(t)) return '';
  if (Number.isInteger(t.episode)) return `in ${w.Part} ${t.episode}`;
  if (Number.isInteger(t.from)) {
    if (t.to === undefined || t.to === null) return `from ${w.Part} ${t.from} on`;
    return t.to === t.from ? `in ${w.Part} ${t.from}` : `in ${w.Parts} ${t.from}–${t.to}`;
  }
  if (typeof t.phase === 'string') return `in ${phaseWord(t.phase, w)}`;
  return t.finale === true ? 'in the finale' : '';
}
/** "Points in the finale count double.", one for each window (A9 part 2). */
const timesRules = (sc, w) => (Array.isArray(sc.times) ? sc.times.filter(isObj) : []).map((t) => `Points ${whenPhrase(t, w)} count ${timesWord(t.times)}.`);
/** C3: a multiplier on how a holding joined, in words: "half", "a quarter", "in full", "double". */
const joinedWord = (x) => ({ 1: 'in full', 0.25: 'a quarter' })[x] || timesWord(x);
const JOINED_NOUN = { draft: ['', ''], pickup: ['new person', 'new people'], replacement: ['replacement', 'replacements'], swap: ['swap', 'swaps'] };
/**
 * C3: a draft's multipliers on how a holding joined (score.multiply), a sentence each: "Who you draft scores double.", "New people score
 * half.", "Your first replacement scores half, your second a quarter, and every one after that a quarter." (per slot: "On each spot
 * on your team, the first replacement scores half, ..."; then 'ratio': "each one after that half the one before"). Only what's
 * said (a spec still being made can have it half-written).
 */
function joinedRules(sc) {
  const list = Array.isArray(sc.multiply) ? sc.multiply.filter((m) => isObj(m) && JOINED_NOUN[m.joined]) : [];
  return list.map((m) => {
    const [one, many] = JOINED_NOUN[m.joined];
    if (m.joined === 'draft') return isNum(m.times) ? `Who you draft scores ${joinedWord(m.times)}.` : '';
    if (isNum(m.times)) return `${cap(many)} score ${joinedWord(m.times)}.`;
    if (!Array.isArray(m.times) || !m.times.length || !m.times.every(isNum)) return '';
    const slot = m.per === 'slot';
    const said = m.times.map((t, i) => (i === 0 ? `${slot ? 'the' : 'your'} ${NTH[i]} ${one} scores ${joinedWord(t)}` : `${slot ? 'the' : 'your'} ${NTH[i]} ${joinedWord(t)}`));
    const last = m.times[m.times.length - 1];
    const step = m.times.length > 1 ? last / m.times[m.times.length - 2] : last;
    const after = m.then === 'ratio' ? `each one after that ${joinedWord(Math.round(step * 1000) / 1000)} the one before` : `every one after that ${joinedWord(last)}`;
    const text = `${said.join(', ')}, and ${after}.`;
    return slot ? `On each spot on your team, ${text}` : cap(text);
  }).filter(Boolean);
}
/**
 * C4: ownership per holding, where a waiver move's isn't the draft's (an exclusive draft whose replacements or swaps are shared):
 * { replace, swap, replaces, swaps } (each shared move the waivers make on their own, and whether they make each), or null. Only
 * what the spec says.
 */
function sharedMoves(s) {
  const e = isObj(s.extras) ? s.extras.waivers : null;
  const made = waiverMoves(s);
  if (!made || !isObj(e.own) || !isObj(s.get) || s.get.own !== 'exclusive') return null;
  const replace = made.replaces && waiverOwnOf(s, 'replace') === 'shared';
  const swap = made.swaps && waiverOwnOf(s, 'swap') === 'shared';
  if (!replace && !swap) return null;
  return { replace, swap, ...made };
}
/** When everybody fills their team up, by its phase or its episode (fillsAt): till when, and then ("the merge starts" is only the merge). */
const tillWords = (till, w) => (typeof till === 'number' ? { till: `after ${w.Part} ${till}`, at: `After ${w.Part} ${till}` } : /merge/i.test(till) ? { till: 'the merge', at: 'At the merge' } : { till: `${phaseWord(till, w)} starts`, at: `When ${phaseWord(till, w)} starts` });
/** Somebody new, as you go: what the rules say of it, a sentence each (state-logic.js AsYouGoLogic). */
function someoneNew(s, w) {
  const waivers = s.extras.waivers, out = [];
  if (!isObj(waivers) || !asYouGo(s)) return out;
  const till = fillsAt(s), swap = swapsAsYouGo(s), win = isObj(waivers.windows) ? waivers.windows : {};
  const FORGET = 'Forget, and the best one free comes in.', plays = s.count && (s.count.start || s.count.best), few = waivers.short;
  // (How few that is can be the game's own: only once two are left, say.)
  const short = Number.isInteger(few) && few !== plays - 1 ? (few ? `you’ve only ${say(few)} left` : 'you’ve nobody left') : plays ? `your team can’t play ${say(plays)}` : 'your team’s short';
  const rule = waivers.replace === 'windows' && win.schedule === 'manual' ? 'never' : waivers.replace;
  const every = win.schedule === 'everyEpisode' ? `Every ${w.part}` : `Every ${win.every || 3} ${w.parts}`;
  const how = { always: 'When somebody’s out, pick someone new.', whenShort: `When ${short}, pick someone new for whoever’s out.`, windows: `${every}, pick someone new for whoever’s out.` }[rule];
  if (till) {
    out.push(`Nobody’s replaced till ${tillWords(till, w).till}. Then pick someone new for everybody who’s out. ${FORGET}`);
    if (swap && swap.once) out.push(`You can swap ${say(swap.of)} of yours then too.`);
    out.push(how ? `After that: ${how.charAt(0).toLowerCase()}${how.slice(1)}` : 'After that, whoever goes home isn’t replaced.');
  } else if (how) out.push(`${how} ${FORGET}`);
  if (swap && !swap.once) out.push(`You can swap ${say(swap.of)} of yours ${swap.every === 1 ? `every ${w.part}` : `every ${swap.every} ${w.parts}`}.`);
  // (Said only where it can happen: teams one of a kind. At your own pace nobody waits, so nobody goes first: state-logic.js MidSeasonLogic.bothGet.)
  if (picksInTurn(s) && (how || till)) out.push(w.ownPace ? 'Two of you can end up with the same new person: you both get them.' : `If two of you want the same person, ${own(FIRST_WORDS, waivers.order) || FIRST_WORDS.rolling}.`);
  return out;
}
/** Who goes first where two of them want the same new person (extras.waivers.order). */
const FIRST_WORDS = { leastPoints: "whoever's behind goes first", mostPoints: "whoever's ahead goes first", rolling: 'you take turns going first' };
/** What a swap's called: a sport's is an add/drop (its waivers); a show has none (AsYouGoLogic). */
const swapNoun = (s) => (asYouGo(s) ? 'swap' : 'add/drop');
/** C4: the sentence's few words for it: ", replacements from anyone still in". */
function sharedMovesPhrase(m, s) {
  if (m.replace && m.swap) return asYouGo(s) ? ', replacements and swaps from anyone still in' : ', pickups from anyone still in';
  return m.replace ? ', replacements from anyone still in' : `, ${swapNoun(s)}s from anyone still in`;
}
/** C4: How it works' rule for it ("Lose someone? Their replacement can be anyone still in, even a castaway on another team: ..."). */
function sharedMovesRule(m, w, s) {
  const anyone = `anyone still in, even a ${w.castaway} on another team: they're on both teams then.`, a = swapNoun(s) === 'swap' ? 'A swap' : 'An add/drop';
  if (m.replace && m.swap) return `Anyone you pick up can be ${anyone}`;
  if (m.replace) return `Lose someone? Their replacement can be ${anyone}${m.swaps ? ` ${a} brings in only someone on nobody's team.` : ''}`;
  return `${a} can bring in ${anyone}${m.replaces ? " A replacement is someone on nobody's team." : ''}`;
}
/** A14 part 3: a bounty, the sentence's and How it works' first rule: "Bounties: when one of your castaways votes out someone else's,
 *  you take 2 points from them." Null for none. */
function bountySentence(sc, w) {
  const b = isObj(sc.bounty) && isNum(sc.bounty.points) ? sc.bounty : null;
  return b ? `Bounties: when one of your ${w.castaways} votes out someone else's, you take ${pointsWord(b.points)} from them.` : null;
}
/** A14 part 3: How it works' rules for a bounty, after its sentence: each vote counts, what an unclear episode does, a lineup's
 *  starters, a shared draft's holders. */
function bountyRules(s, w) {
  const said = bountySentence(s.score, w);
  if (!said) return [];
  const pts = pointsWord(s.score.bounty.points);
  const out = [said, `Every one of yours who voted for who went home takes ${pts}. If the ${w.part}'s votes aren't clear, no bounty that ${w.part}.`];
  if (countKind(s.count) === 'start') out.push('Only starters count, voting or voted out.');
  if (isObj(s.get) && s.get.own === 'shared') out.push(`Share a ${w.castaway} with someone? You each take the bounty, and everyone who had who went home pays it.`);
  return out;
}
/** A14 part 4: secret roles, the sentence's and How it works' first rule: "Secret roles: two of you are secretly Traitors. A
 *  Traitor scores 2 points each time someone who isn't a Traitor loses a castaway." Null for none. The words through impeccable's
 *  clarify (2026-11-06): the count a word, so it never reads as the points. */
const rolesIn = (sc) => rolesOf({ score: sc });
/** A role's name for several ("Traitors", "Spies", "Bosses"). */
const rolePlural = (name) => (/[^aeiou]y$/i.test(name) ? `${name.slice(0, -1)}ies` : /(s|x|z|ch|sh)$/i.test(name) ? `${name}es` : `${name}s`);
function rolesSentence(sc, w) {
  const r = rolesIn(sc);
  if (!r) return null;
  const name = r.name.trim();
  const n = r.count;
  const who = n === 1 ? `one of you is secretly ${article(name)} ${name}` : `${say(n)} of you are secretly ${rolePlural(name)}`;
  const loses = r.on === 'votedOut' ? `has ${article(w.castaway)} ${w.castaway} voted out` : `loses ${article(w.castaway)} ${w.castaway}`;
  return `Secret roles: ${who}. ${cap(article(name))} ${name} scores ${pointsWord(r.points)} each time someone who isn't ${article(name)} ${name} ${loses}.`;
}
/** A14 part 4: How it works' rules for secret roles, after its sentence: the deal, who knows, the reveal, a shared draft's, a
 *  lineup's starters, someone joining later. */
function rolesRules(s, w) {
  const said = rolesSentence(s.score, w);
  if (!said) return [];
  const r = rolesIn(s.score);
  const name = r.name.trim();
  const many = rolePlural(name);
  const n = r.count;
  const out = [said, `Roles are dealt at random when the game starts. You'll know if you're one; nobody else will.${n > 1 ? (r.mates === false ? ` ${many} don't know who the others are.` : ` ${many} also know each other.`) : ''}`];
  const whoIs = n === 1 ? `Who the ${name} is` : `Who the ${many} are`;
  out.push(Number.isInteger(r.reveal)
    ? `${whoIs}, and their ${name} points, stay secret until ${w.Part} ${r.reveal}'s results. Then their points so far are added, and each ${w.part} after counts right away.`
    : `${whoIs}, and their ${name} points, stay secret until the game ends. Then their points are added to the standings.`);
  out.push(`${many} play their own team too.`);
  if (isObj(s.get) && s.get.own === 'shared') out.push(`${cap(article(w.castaway))} ${w.castaway} two of you had counts once.`);
  if (countKind(s.count) === 'start') out.push(`Only starters count: a benched ${w.castaway} going home scores nothing.`);
  out.push(`Join after the game starts and you won't get a role.`);
  return out;
}
/** A14 part 5: the top scorer's twist, the sentence's and How it works' first rule: "After each episode, its top scorer chooses a
 *  twist for the next one: Double points (every point counts double) or Idol frenzy (found an idol counts triple)." Null for none.
 *  The words through impeccable's clarify (2026-11-06): "chooses", never "picks" (a pick game's picks are its castaways), who
 *  chooses said once, the deadline as the chooser's, "the choice" rather than "it", the game's own first episode. */
function twistSentence(s, w) {
  const t = twistOf(s);
  if (!t) return null;
  const word = momentWord(w);
  const one = (x) => `${String(x.name).trim()} (${x.moment ? `${word(x.moment)} counts` : 'every point counts'} ${timesWord(x.times)})`;
  const list = t.of.filter(isObj).map(one);
  const or = list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`;
  const who = t.by === 'total'
    ? (t.who === 'bottom' ? "whoever's last in the standings" : 'whoever leads the standings')
    : (t.who === 'bottom' ? 'its lowest scorer' : 'its top scorer');
  return `After each ${w.part}, ${who} chooses a twist for the next one: ${or}.`;
}
/** A14 part 5: How it works' rules for the top scorer's twist, after its sentence: for everyone, who chooses and a tie, the deadline
 *  and the secret, no choice in time, the game's first episode. */
function twistRules(s, w) {
  const said = twistSentence(s, w);
  if (!said) return [];
  const t = twistOf(s);
  const out = [said, `The twist counts for everyone, for that ${w.part} only.`];
  const bottom = t.who === 'bottom';
  const tie = t.tie === 'total' ? ` A tie goes to whoever's ${bottom ? 'behind' : 'ahead'} overall; still tied, nobody chooses.` : ' A tie: nobody chooses.';
  out.push(t.by === 'total'
    ? `That's whoever's ${bottom ? 'last' : 'first'} in the standings once the ${w.part}'s results are final.${tie}`
    : `${bottom ? 'Lowest scorer means the fewest' : 'Top scorer means the most'} points in that ${w.part}, once its results are final.${tie}`);
  out.push(`They have until ${t.closes ? `${t.closes} ${t.closes === 1 ? 'hour' : 'hours'} before` : ''}${t.closes ? ' ' : ''}the next ${w.part} airs to choose. The choice stays secret until then; then everyone sees it.`);
  const fb = t.fallback !== 'none' ? t.of.find((x) => isObj(x) && x.id === t.fallback) : null;
  out.push(fb ? `No choice in time? It's ${String(fb.name).trim()}.` : `No choice in time? No twist that ${w.part}.`);
  const first = spanStart(s.span);
  out.push(first === null ? `The game's first ${w.part} has no twist: nobody's scored yet.` : `${w.Part} ${first} has no twist: nobody's scored yet.`);
  return out;
}
/** C3: what a multiplied holding counts, said once: an Outlast's what they earn while they're yours, not their whole place. */
const joinedHow = (sc) => (sc.by === 'place'
  ? `Each counts the boots they outlast while they're yours (one you drafted, their whole place), and keeps for you what they earned before you let them go.`
  : `Each counts what they score while they're yours.`);

function sentenceParts(s, w) {
  const parts = [];
  const put = (text, at) => parts.push({ text, at: at || null });
  const name = nameOf(s) || 'game';
  put(`${/^[AEIOU]/.test(name) ? 'An' : 'A'} ${name}`, 'preset');
  if (w.show) put(` for ${w.show}`, 'about');
  put(': ');
  const by = s.get.by;
  const count = countKind(s.count);
  const first = spanStart(s.span);
  const one = first !== null && s.span.to === first;
  let spanSaid = false;
  if (by === 'draft') {
    // A10 part 3: a draw deals the teams; a spread draft takes them across the show's groups. Part 3b: an auction's bids, a
    // salary cap.
    const budget = budgetParts(s);
    // (A budget that holds what was paid is its rule, said whole: "Three people for $100. Change one each episode.")
    const held = paidOf(s);
    put(held ? `${say(s.get.each)} ${w.castaways} for $${budget.total}` : s.get.order === 'draw' ? `everyone gets ${s.get.each} drawn at random` : s.get.order === 'auction' ? `everyone ${budget ? `has $${budget.total} to bid` : 'bids'} on a team of ${s.get.each}` : `everyone drafts ${s.get.each}`, 'get');
    // G3 part 3b: a pool of some teams' or positions' players.
    if (poolFilter(s)) put(`, ${poolPhrase(s, w)}`, 'pool');
    if (acrossOf(s)) put(` from across the ${acrossWord(s, w)}s`, 'get');
    // Cast properties (chunk 4): what a team needs ("needing 1 Interior and 1 Deck").
    if (needsOf(s)) put(`, needing ${needsPhrase(s)}`, 'get');
    // Part 3c: a stock market buys and sells as often as it trades (tradeWhen).
    if (budget && budget.trade && !budget.auction) put(` with ${budget.total} to spend`, 'get');
    else if (held) put(changesOf(s) ? `, changing ${manyOf(s)} each ${w.part}` : '', 'get');
    else if (budget && !budget.auction) put(` under a salary cap of ${budget.total}`, 'get');
    if (budget && budget.trade && tradeWhen(s, w)) put(`, then buys and sells ${tradeWhen(s, w)}`, 'get');
    if (count === 'start') put(` and starts ${s.count.start} each ${w.part}${slotsOf(s) ? ` (${slotsPhrase(s)})` : ''}`, 'count');
    // A captain: of a lineup (A9 part 2), or of a team with none (BACKLOG 471, 13; best ball's after how many count, 1186).
    const captain = captainOf(s);
    if (captain && count !== 'best') put(`, one of them a captain who scores ${timesWord(captain.times)}`, 'score');
    // Best ball of the whole team: "all 3 count", never "best 3 of 3" (impeccable's clarify, 2026-11-08).
    if (count === 'best') put(wholeTeam(s) ? `, and all ${s.count.best} count each ${w.part}` : `, and their best ${s.count.best} count each ${w.part}${slotsOf(s) ? ` (${slotsPhrase(s)})` : ''}`, 'count');
    if (captain && count === 'best') put(`, with a captain who scores ${timesWord(captain.times)}`, 'score');
    // A10 part 1: group slots.
    const slots = groupSlotsOf(s);
    if (slots) put(`, plus ${slots.slots === 1 ? 'a slot' : `${say(slots.slots)} slots`} for a pair or team the show forms`, 'get');
    // A10 part 4: keepers from last season's game.
    const keep = keepParts(s);
    if (keep) put(keep.each === 1 ? `, keeping one of last season's team if they come back` : `, keeping up to ${say(keep.each)} of last season's team who come back`, 'get');
    // C4: an exclusive draft whose replacements (or swaps) are shared.
    const moves = sharedMoves(s);
    if (moves) put(sharedMovesPhrase(moves, s), 'extras');
    // C2 part 4c: its own questions beside the team.
    const asks = draftQuestions(s);
    if (asks.length) put(`, and answers ${say(asks.length)} ${asks.length === 1 ? 'question' : 'questions'} before ${askWhen(asks, w)}: ${listOf(asks.map(questionPhrase))}`, 'ask');
  } else if (by === 'pick' && momentsPick(s)) {
    // C5: a pick each episode, one or several, scored by what they do.
    const n = s.get.each;
    put(`everyone picks ${n === 1 ? `one ${w.castaway}` : `${say(n)} ${w.castaways}`} each ${w.part}`, 'get');
    if (poolFilter(s)) put(`, ${poolPhrase(s, w)}`, 'pool');
    if (s.get.repeat === 'never') put(', never the same one twice', 'get');
    if (s.get.repeat === 'cycle') put(", nobody again until they've used everyone still in", 'get');
  } else if (by === 'pick') {
    const ways = poolWays(s);
    put(`everyone picks one ${w.castaway} ${ways ? `who won't be ${waysWord(ways, w)}` : s.score.means === 'scores' ? 'to score' : 'to stay in'} each ${w.part}`, 'get');
    if (poolFilter(s)) put(`, ${poolPhrase(s, w)}`, 'pool');
    // A10 part 2: a second pick.
    const second = secondPickOf(s);
    if (second) put(second.fallback === 'counts' ? ', and a second' : `, and a second that counts when two ${ways ? `are ${waysWord(ways, w)}` : 'go home'}`, 'get');
    // A11 part 2: a pick that never repeats.
    if (poolOf(s).never) put(', never the same one twice', 'get');
  } else if (by === 'card') {
    put(`a new bingo card every ${w.part}`, 'get');
  } else if (by === 'squares') {
    // L4 part 2: squares, picked or dealt.
    const sq = squaresParts(s);
    const grid = sq ? `${sq.grid}-by-${sq.grid}` : '10-by-10';
    put(sq && sq.take === 'deal' ? `everyone is dealt squares at random on a ${grid} grid of the two scores' last digits` : `everyone takes squares on a ${grid} grid of the two scores' last digits`, 'get');
    if (sq && sq.take === 'pick' && sq.each) put(`, up to ${say(sq.each)} each`, 'get');
  } else if (s.score.by === 'answers' && callsAsk(s.ask)) {
    put(`two calls before every ${w.part}`, 'get');
  } else if (s.score.by === 'answers') {
    // C6 part 2: a ticket is built from the questions, said with the points (answersPhrases), not as one of them.
    const asks = s.ask.filter((q) => !isTicket(q));
    // C7: each line of the card a question.
    const card = cardOf(s);
    const n = asks.reduce((k, q) => k + questionLines(q, s), 0);
    // docs/PLAN-story-games.md: an episode's questions are what might happen in it, never "one question".
    if (asks.some(isFilms)) put(`everyone's dealt some of what's nominated`, 'ask');
    else if (asks.some(isBallot)) put(`everyone picks who wins each award`, 'ask');
    else if (onlySee(asks)) put(`everyone answers ${say(SEES)} questions about what happens in ${one ? `${w.Part} ${first}` : `each ${w.part}`}`, 'ask');
    else {
      put(`everyone answers ${say(n)} ${n === 1 ? 'question' : 'questions'} before ${one ? `${w.Part} ${first}` : askWhen(asks, w)}`, 'ask');
      if (n) put(`: ${listOf(asks.map((q) => (isCardQuestion(q) ? cardPhrase(q, card) : questionPhrase(q))))}`, 'ask');
    }
    spanSaid = one;
  } else {
    put('nothing to pick', 'get');
  }
  if (!spanSaid) {
    put(', ');
    put(spanWords(s.span, w), 'span');
  }
  put('.');
  // G3 part 3 (the main session's 12:15 PM note, impeccable clarify): a draft's finale predictions, which the short form shows as
  // "Finale picks", said in the sentence too (their points are How it works').
  const fin = by === 'draft' ? finaleIn(s.ask) : null;
  if (fin) put(` Before the finale, everyone names their final three and the winner${fin.from === 'own' ? ' from their own team' : ''}.`, 'ask');
  // C7: the card its questions are on, new each episode (one the moments that count are on: countRules).
  const lined = cardOf(s);
  if (lined && lined.of.length && Number.isInteger(lined.each) && s.ask.some(isCardQuestion)) put(` ${cardSentence(lined, w)}`, 'ask');
  const rules = w.show ? `${w.show}'s rules` : "the show's rules";
  const sc = s.score;
  if (sc.by === 'moments') {
    const changed = changedPoints(sc.points, s.get.own, w.moments);
    // The user's "no negative points" (2026-11-08): the one fact first, nothing costs points; which moments it touches is What
    // scores' (impeccable's clarify).
    const noNeg = changed ? noNegatives(sc.points, s.get.own, w.moments) : null;
    if (noNeg) put(` Scored by ${rules}, but nothing costs points${noNeg.others ? `, and ${say(noNeg.others)} other ${noNeg.others === 1 ? "moment's" : "moments'"} points changed` : ''}.`, 'score');
    else put(changed === null ? ` Scored by ${rules}, with the game's own points.` : changed ? ` Scored by ${rules}, with ${say(changed)} ${changed === 1 ? "moment's" : "moments'"} points changed.` : ` Scored by ${rules}.`, 'score');
    // C5: only these moments count, and hits counted.
    for (const rule of countRules(sc, w, cardOf(s))) put(` ${rule}`, 'score');
    // A9 part 2: when the points multiply.
    for (const rule of timesRules(sc, w)) put(` ${rule}`, 'score');
    // C3: how a holding joined.
    for (const rule of joinedRules(sc)) put(` ${rule}`, 'score');
    // A14 part 3: a bounty.
    if (bountySentence(sc, w)) put(` ${bountySentence(sc, w)}`, 'score');
    // A14 part 4: secret roles.
    if (rolesSentence(sc, w)) put(` ${rolesSentence(sc, w)}`, 'score');
    // A14 part 5: the top scorer's twist.
    if (twistSentence(s, w)) put(` ${twistSentence(s, w)}`, 'score');
  } else if (sc.by === 'place') {
    put(sc.reverse === true ? ' Each scores more the earlier they go home: the first one out carries you.' : ' Each scores by how long they last: the last one standing carries you.', 'score');
    // C3: how a holding joined.
    if (sc.reverse !== true) for (const rule of joinedRules(sc)) put(` ${rule}`, 'score');
    // A14 part 3: a bounty.
    if (bountySentence(sc, w)) put(` ${bountySentence(sc, w)}`, 'score');
    // A14 part 4: secret roles.
    if (rolesSentence(sc, w)) put(` ${rolesSentence(sc, w)}`, 'score');
  }
  else if (sc.by === 'survive') {
    // A10 part 2: lives, a buyback, mulligans; last one standing.
    for (const said of poolPhrases(s, w)) put(` ${said}`, 'score');
    // C2 part 4b: ranked by its points, or head to head on them: what a right pick is worth (who wins is said with the rank, below).
    if (poolByPoints(s)) put(` ${isNum(sc.points) && sc.points !== 1 ? cap(pointsWord(sc.points)) : 'A point'} for each right pick.`, 'score');
    else put(s.rank.by === 'standing' ? ' Last one standing wins.' : ' Longest streak wins.', 'rank');
    // A11 part 2: last one standing's end, as far as the spec says it.
    const { oneLeft, allOut } = poolOf(s);
    if (oneLeft === 'ends') put(" Once one of you is left, it's over.", 'rank');
    if (allOut === 'share') put(' If everyone left goes out together, they share the win.', 'rank');
    if (allOut === 'back') put(" If everyone left goes out together, they're all back in.", 'rank');
  }
  else if (sc.by === 'answers' && callsAsk(s.ask)) put(` Most right ${byEnd(s, w)} wins.`, 'score');
  else if (sc.by === 'lines') put(isNum(sc.points) && sc.points !== 1 ? ` ${cap(pointsWord(sc.points))} a line; most points ${byEnd(s, w)} wins.` : ` Most lines ${byEnd(s, w)} wins.`, 'score');
  else if (sc.by === 'stats' && categoryParts(s)) put(` ${categoryPhrase(categoryParts(s), w)}`, 'score');
  else if (sc.by === 'squares' && squaresParts(s)) put(` ${squaresPayPhrase(squaresParts(s), w)} Most points wins.`, 'score');
  else if (sc.by === 'stats' && longTable(sc, w)) put(` Points for each of ${statTableOf(sc, w).length} stats.`, 'score');
  else if (sc.by === 'stats' && statScoreWords(sc, w)) put(` Scored ${statScoreWords(sc, w)}.`, 'score');
  else if (sc.by === 'answers') answersPhrases(s.ask, parlaysOf(sc), put, bankOf(s), s, w);
  // C2 part 4c: a draft's own questions, their points beside the team's.
  if (by === 'draft' && draftQuestions(s).length) answersPhrases(draftQuestions(s), [], (text) => put(text, 'ask'));
  // A11 part 5: teams of players (head to head between them, when it's that); C2 part 4b: said first when they're knocked out or race.
  const teams = teamParts(s);
  const teamsOut = !!teams && !!knockoutParts(s);
  if (teamsOut) put(` ${teamPhrase(teams)}`, 'rank');
  // A11 part 1: a draft's cuts and race.
  for (const said of knockoutPhrases(s, w)) put(` ${said}`, 'rank');
  // A10 part 3c: a stock market ranked by worth.
  // A11 part 4: head to head, with its playoffs (a sports spec's, which the engine doesn't play yet: just its name).
  const h2h = matchupParts(s);
  if (teams && !teamsOut) put(` ${teamPhrase(teams)}`, 'rank');
  // A11 part 5b: a handicap.
  const handicap = handicapParts(s);
  if (handicap) put(` ${handicapPhrase(handicap, w)}`, 'rank');
  // C2 part 4b: a pool ranked by its points says who wins (its teams say it themselves).
  const cats = categoryParts(s);
  // C5: weeks won.
  const weeks = weekParts(s);
  const rank = cats ? ` ${categoryRankPhrase(cats, w)}` : h2h ? ` ${matchupPhrase(h2h, w, !!teams)}` : weeks ? ` ${weekPhrase(weeks, w, !!teams)}` : (poolByPoints(s) || momentsPick(s)) && !teams ? ' Most points wins.' : { worth: " Most worth wins: cash plus the team at today's prices.", matchups: ' Played head to head.', categories: ' Ranked by category.', roto: ' Ranked roto-style.' }[s.rank.by];
  if (rank) put(rank, 'rank');
  // A10 part 4b: a team two people share.
  if (seatPeople(s) > 1) put(` Up to ${say(seatPeople(s))} of you can share a team.`, 'extras');
  return parts;
}

/** When a game's questions are answered, as its sentence says it (A7's windows: every few episodes, or once a phase, when nothing's
 *  asked every episode): "each episode", "every two episodes", "each phase", "the finale", "it starts". */
function askWhen(ask, w) {
  const every = ask.find((q) => q.asked === 'every');
  if (ask.some((q) => q.asked === 'each')) return `each ${w.part}`;
  if (every) return `every ${say(every.every)} ${w.parts}`;
  if (ask.some((q) => q.asked === 'phase')) return 'each phase';
  return finaleWhen(ask, w) || 'it starts';
}
/** "it starts", "the finale starts", "the last three episodes start": until when answers asked once can change. */
const untilWords = (ask, w) => {
  const f = finaleWhen(ask, w);
  return !f ? 'it starts' : f === 'the finale' ? 'the finale starts' : `${f} start`;
};
/** When a game's finale calls lock, or null when they don't all wait for it: "the finale", or, called early (`early: N`, the
 *  gallery pass), "the last three episodes" (the N before the finale and the finale: it locks as the first of them starts). */
function finaleWhen(ask, w) {
  if (!ask.length || !ask.every((q) => q.closes === 'finale')) return null;
  const n = ask[0].early;
  if (!Number.isInteger(n) || !ask.every((q) => q.early === n)) return 'the finale';
  return `the last ${say(n + 1)} ${w.parts}`;
}
/**
 * Round e3b (the user's rules, 2026-12-11): whether a game says its bets the new way: a stake at a fixed payout (odds a number), or a
 * bank with bonus bets or a limit an episode. Then every stake and ticket in it is said as a bet and what it pays ("pays ×3"), so one
 * game has one way of saying it; any other game's words are exactly what they were.
 */
const fixedPays = (ask, bank) => !!(bank && (bank.bonus || bank.most !== null)) || (Array.isArray(ask) && ask.some((q) => isObj(q) && (isNum(q.odds) || q.odds === 'likely')));
/** Round e3b: what a right stake wins at a payout, in words: ×2 "your stake", ×3 "2 times your stake". */
const winsWords = (times) => (times === 2 ? 'your stake' : `${Math.round((times - 1) * 100) / 100} times your stake`);
/** C6, money: what every stake of a game's questions is, as its sentence says it: how much (up to a number, any of your points or of
 *  your bank, `bank`) and what a right one pays (even money: double or nothing; the pool: a share of the wrong stakes). Round e3b
 *  (fixedPays): a bet and what it pays, each payout with the bets it's on ("right pays ×3 on who goes home, ×2 on is an idol found"). */
function stakeWords(ask, bank) {
  const w0 = ask[0].wager;
  const same = ask.every((q) => q.wager === w0);
  if (fixedPays(ask, bank)) {
    const by = new Map();
    for (const q of ask) {
      const k = q.odds === 'pool' ? 'a share of the wrong stakes' : q.odds === 'likely' ? 'more the less likely it is' : `×${oddsTimes(q)}`;
      by.set(k, [...(by.get(k) || []), q]);
    }
    const pays = [...by].map(([k, qs]) => (by.size > 1 ? `${k} on ${listOf(qs.map(questionPhrase))}` : k)).join(', ');
    // A split bet (the user, 2026-12-12: "Can't decide? Pick two."), said once for the bets it's on.
    const splits = ask.filter((q) => splitBet(q));
    const sp = splits.length ? splitBet(splits[0]) : null;
    const split = sp && splits.every((q) => splitBet(q).odds === sp.odds && splitBet(q).most === sp.most)
      ? ` Can't decide? Bet on ${sp.most === 2 ? 'two' : `up to ${sp.most}`} for ${listOf(splits.map(questionPhrase))}: each pays ${sp.odds === 'likely' ? 'what it would alone' : `×${sp.odds}`} on what's on it.`
      : '';
    return `Bet ${same && Number.isInteger(w0) ? `up to ${pointsWord(w0)} ` : ''}on ${ask.length === 1 ? 'it' : 'each'}: right pays ${pays}; wrong, you lose your stake.${split}`;
  }
  const stake = same ? (w0 === 'total' ? `any of your ${bank ? 'bank' : 'points'}` : `up to ${pointsWord(w0)}${bank ? ' of your bank' : ''}`) : bank ? 'from your bank' : 'points';
  const pool = ask.filter((q) => q.odds === 'pool').length;
  const pays = !pool ? 'double or nothing' : pool === ask.length ? 'right, a share of the wrong stakes; wrong, you lose it' : 'double or nothing, or a share of the wrong stakes';
  return `Stake ${stake} on ${ask.length === 1 ? 'it' : 'each'}: ${pays}.`;
}
/** C6 part 2: a ticket's stake ("any of your bank", "up to 20 points") and what it pays for each number of legs right ("3 times your
 *  stake for two, 7 for three"). */
function ticketStake(q, bank) {
  return Number.isInteger(q.wager) ? `up to ${pointsWord(q.wager)}${bank ? ' of your bank' : ''}` : `any of your ${bank ? 'bank' : 'points'}`;
}
function ticketPays(t) {
  return t.payouts.map((x, i) => `${x} ${i === 0 ? `times your stake for ${say(t.min + i)}` : `for ${say(t.min + i)}`}`).join(', ');
}
/** Round e3b (fixedPays): a ticket's payouts as what a winning one returns, times, as a bet's are said ("×4 for two, ×5 for three":
 *  its stake back and its winnings, `pays` + 1). */
function ticketPaysX(t) {
  if (t.likely) return 'what each of them pays, multiplied';
  return t.payouts.map((x, i) => `×${Math.round((x + 1) * 100) / 100} for ${say(t.min + i)}`).join(', ');
}
/** C6 part 2: a ticket as the sentence says it: what it's built from, how many legs, the stake and what it pays. */
function ticketWords(q, all, bank, s) {
  const t = ticketIn(q, s);
  const legs = legsOf(q, all).map((x) => (isCardQuestion(x) ? cardLegs(s) : questionPhrase(x)));
  const many = t.min === t.max ? say(t.min) : `${say(t.min)} to ${say(t.max)}`;
  if (fixedPays(all, bank)) return `Build a ticket from ${listOf(legs)}: put ${many} of your calls on it${Number.isInteger(q.wager) ? ` and bet up to ${pointsWord(q.wager)}` : ''}; all of them right pays ${ticketPaysX(t)}.`;
  return `Build a ticket from ${listOf(legs)}: put ${many} of your calls on it and stake ${ticketStake(q, bank)}; all of them right wins ${ticketPays(t)}.`;
}
/** C6 part 2: a ticket as How it works says it, with its fallbacks. */
function ticketRule(q, all, bank, s) {
  const t = ticketIn(q, s);
  const legs = legsOf(q, all).map((x) => (isCardQuestion(x) ? cardLegs(s) : `"${askOf(x)}"`));
  const many = t.min === t.max ? say(t.min) : `${say(t.min)} to ${say(t.max)}`;
  if (fixedPays(all, bank)) return `Build a ticket: from ${listOf(legs)}, put ${many} of your answers on it and bet${Number.isInteger(q.wager) ? ` up to ${pointsWord(q.wager)}` : ''} on all of them being right. All right, it pays ${ticketPaysX(t)}; one wrong, or left blank, you lose your stake. A leg that doesn't count drops out and the ticket rides on the rest (none left: your stake back).`;
  return `Build a ticket: from ${listOf(legs)}, put ${many} of your answers on it and stake ${ticketStake(q, bank)} on all of them being right. All right, you win ${ticketPays(t)}; one wrong, or left blank, you lose your stake. A leg that doesn't count drops out and the ticket rides on the rest (none left: your stake back).`;
}
/** Round e3b: a bank as the sentence says it: its start, its bonus bets each episode (use them or lose them) and the most from the
 *  bank each episode; a bank with neither, exactly as it was said. `part`: the show's word for an episode. */
function bankWords(bank, part) {
  if (!bank.bonus && bank.most === null) return ` Everyone starts with a bank of ${pointsWord(bank.start)}.${bank.out ? " Run out and you're out." : ''}`;
  const bonus = bank.bonus ? `${bank.bonus} free ${bank.bonus === 1 ? 'chip' : 'chips'} to bet each ${part}: use them or lose them` : '';
  const start = bank.start ? `Everyone starts with a bank of ${pointsWord(bank.start)}${bonus ? ` and gets ${bonus}` : ''}.` : `Everyone gets ${bonus}.`;
  // The most bonus bets on one bet (the user, 2026-12-12), said with the bank's part a bet may add.
  const one = bank.bonus && bank.one ? ` Up to ${bank.one} of them on one bet` : '';
  const most = bank.most === null
    ? one ? `${one}, and the rest from your bank.` : ''
    : bank.bonus ? (one ? `${one}; add up to ${bank.most} from your bank each ${part}.` : ` You can add up to ${bank.most} from your bank each ${part}.`) : ` You can stake up to ${bank.most} of it each ${part}.`;
  return ` ${start}${bank.out ? " Run out and you're out." : ''}${most}`;
}
/** Round e3b: a bank's rules as How it works says them, one line each: where it starts and the bonus bets, what a bet draws on, what a
 *  losing bet costs, and what holds a stake. A bank with neither bonus bets nor a limit keeps its one line (rulesOf). */
function bankRules(bank, part) {
  const out = [];
  if (bank.bonus) {
    const bonus = `${bank.bonus} free ${bank.bonus === 1 ? 'chip' : 'chips'} to bet each ${part}: use them or lose them`;
    out.push(bank.start ? `Everyone starts with a bank of ${pointsWord(bank.start)} and gets ${bonus}.` : `Everyone gets ${bonus}. Nobody starts with a bank: what you win goes into yours.`);
    out.push(`A bet uses your free chips first${bank.one ? `, up to ${bank.one} of them on one bet,` : ','} then your bank${bank.most !== null ? `: up to ${bank.most} from your bank each ${part}` : ''}.`);
    out.push(`A losing bet costs your free chips first: each ${part}, your bank only loses what you lost past them. A right bet wins the same either way.`);
    out.push("You can't bet more of your bank than you have, less what's still riding on bets to be settled. With an empty bank you still get your free chips.");
  } else {
    out.push(`Everyone starts with a bank of ${pointsWord(bank.start)}, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled.${bank.out ? " Run out and you're out." : ' Run out and you can still answer, with nothing to stake.'}`);
    out.push(`You can stake up to ${bank.most} from your bank each ${part}.`);
  }
  return out;
}
/** What a game's questions earn, as its sentence says it (`ask`: a game of questions', or a draft's own, C2 part 4c), each phrase
 *  through `put`: their points, A9's ways of combining as far as they're all of them's, the bot's call, a rollover, a shrinking call
 *  and the parlays. C6: every stake (stakeWords), said after a share it goes beside, and a bank (`bank`: bankOf's, or null). */
function answersPhrases(given, parlays, put, bank, s, w) {
  // C6 part 2: a ticket is said on its own, after the questions' points and stakes.
  const ask = given.filter((q) => !isTicket(q));
  const tickets = given.filter(isTicket);
  const pts = [...new Set(ask.map((q) => q.points))];
  const all = (f) => ask.length > 0 && ask.every(f);
  const some = (f) => ask.some(f);
  const each = pts.length === 1 ? `${pts[0] === 1 ? 'A point' : pointsWord(pts[0])}` : 'Points';
  // A9's ways of combining, as far as they're the whole game's.
  // G3 part 3: one question naming several (a podium's 3) scores each of them it gets.
  const several = (q) => namesSeveral(q) && q.share === undefined && q.wager === undefined && !isPlayers(q) && !isBeat(q);
  let said = all((q) => isSum(q) && /\badds? up\b/.test(askOf(q))) ? '' : all(longShots) ? ' Long shots are worth more.' : all(isFilms) ? ` ${each} for every award yours win.` : all(isBallot) ? ` ${each} for each one you get right.` : all(isSee) ? ' The harder one is to guess, the more it’s worth.' : all(isSum) ? ' What they do adds up.' : all(several) ? ` ${each} for each of them you get.` : ` ${each} for each right answer.`;
  // A14 part 1: the players' own answers settle every one, the same way.
  if (all((q) => isPlayers(q) && q.settle.take === ask[0].settle.take && q.share === undefined && q.wager === undefined)) said = ` ${each} when yours is the answer ${ask[0].settle.take === 'minority' ? 'fewest' : 'most'} of you give.`;
  // A14 part 2: every one played against the bot's own call.
  else if (all((q) => isBeat(q) && q.share === undefined)) said = ` ${each} when you're right and the bot isn't.`;
  // C2 part 4: a pot whose calls shrink is each one's worth, split: at most its points.
  else if (all((q) => q.share === 'split')) said = some((q) => isObj(q.shrink)) ? ` ${each} at most, split between everyone right.` : ` ${each} each time, split between everyone right.`;
  else if (all((q) => q.share === 'only')) said = ` ${each} for a right answer nobody else has.`;
  // A wager's stake, when nothing above said how the points go (C6: else after it, below).
  const staked = all((q) => q.wager !== undefined);
  const stakeSaid = staked && said === ` ${each} for each right answer.`;
  if (stakeSaid) said = `${pts.length === 1 && pts[0] === 0 ? '' : said} ${stakeWords(ask, bank)}`;
  if (said) put(said, 'score');
  // C6: a stake beside a share, its own after it; a bank everyone starts with.
  if (staked && !stakeSaid) put(` ${stakeWords(ask, bank)}`, 'score');
  for (const t of tickets) put(` ${ticketWords(t, given, bank, s)}`, 'score');
  if (bank) put(bankWords(bank, (w && w.part) || 'episode'), 'score');
  // A14 part 2: some of them played against the bot (or all, sharing their points): the bot makes its call too.
  if (some(isBeat) && !all((q) => isBeat(q) && q.share === undefined)) {
    put(all(isBeat) ? " Only when the bot's call isn't right." : ` On ${listOf(ask.filter(isBeat).map(questionPhrase))}, only when the bot's call isn't right.`, 'score');
  }
  // G3 part 3 (the 12:15 PM note): a share or a stake on only some of them, said of those (the short form shows it as the game's).
  const on = (f) => listOf(ask.filter(f).map(questionPhrase));
  if (some(several) && !all(several) && said === ` ${each} for each right answer.`) put(` On ${on(several)}, each of them you get counts.`, 'score');
  if (some((q) => q.share === 'split') && !all((q) => q.share === 'split')) put(` On ${on((q) => q.share === 'split')}, the points are split between everyone right.`, 'score');
  if (some((q) => q.share === 'only') && !all((q) => q.share === 'only')) put(` On ${on((q) => q.share === 'only')}, only a right answer nobody else has scores.`, 'score');
  if (!staked && some((q) => q.wager !== undefined && q.wager !== null)) put(` On ${on((q) => q.wager !== undefined && q.wager !== null)}, ${lowerFirst(stakeWords(ask.filter((q) => q.wager !== undefined && q.wager !== null), bank))}`, 'score');
  if (some((q) => q.rollover)) put(" If nobody's right, the points roll over.", 'score');
  if (some((q) => isObj(q.shrink))) put(some((q) => isObj(q.shrink) && q.shrink.per === 'change') ? ' Changing your call once it starts costs points.' : " The earlier you call it, the more it's worth.", 'score');
  for (const p of parlays) {
    const legs = p.of.map((id) => ask.find((q) => q.id === id)).filter(Boolean).map(questionPhrase);
    put(` Right on ${listOf(legs)} together: ${{ 2: 'double', 3: 'triple', 4: 'quadruple' }[p.times] || `${p.times} times`} the points.`, 'score');
  }
}
/** When a question is asked, as How it works says it (A7's windows too); one put in while the game was on, from when. */
function whenWords(q, w, each) {
  if (Number.isInteger(q.since) && q.asked !== 'once') return `From ${cap(w.part)} ${q.since}, ${lowerFirst(whenWords({ ...q, since: undefined }, w, each))}`;
  if (q.asked === 'each') return Number.isInteger(q.over) && q.over > 1 ? `Before each ${w.part}, about it and the next ${say(q.over - 1)}: ` : `Before each ${w.part}: `;
  if (q.asked === 'every') return `Every ${say(q.every)} ${w.parts}, before the first: `;
  if (q.asked === 'phase') return 'Once a phase, as it begins: ';
  // A call that opens late (`opens`): when it opens, the finale one of the episodes left.
  // Called early (`early`): when it locks ("Before the last three episodes: "), the finale settling it.
  if (q.closes === 'finale' && Number.isInteger(q.early)) return `Before the last ${say(q.early + 1)} ${w.parts}: `;
  if (q.closes === 'finale' && q.opens) return q.opens.last === 1 ? `Once you've seen the ${w.part} before the finale: ` : `Once ${say(q.opens.last)} ${w.parts} are left, the finale among them: `;
  return q.closes === 'finale' ? 'Before the finale: ' : each ? 'Before it starts: ' : '';
}
/** One question as How it works says it: when it's asked, what it is, and what a right answer earns. */
function questionRule(q, w, each, ask, bank, s) {
  // C6 part 2: a ticket, its own rule.
  if (isTicket(q)) return `${whenWords(q, w, each)}${ticketRule(q, ask, bank, s)}`;
  // A game of one part (a tournament's bracket) asks before that one, never "before each" (lane 6 part 27).
  const one = q.asked === 'each' && ((isObj(s) && isObj(s.span) && isNum(s.span.from) && s.span.to === s.span.from) || w.total === 1);
  const when = one ? `Before the ${w.part}: ` : whenWords(q, w, each);
  const pts = typeof q.points === 'number' ? q.points : null;
  let earn = pts === null ? '' : ` ${cap(pointsWord(pts))} if you're right.`;
  // Lane 6 part 27: a question that already says how many ("Pick three: who has the most receiving yards?") isn't told it twice.
  if (NAMES.includes(q.answer) && q.pick > 1 && pts !== null) earn = new RegExp(`^(?:pick|name) (?:${say(q.pick)}|${q.pick})\\b`, 'i').test(askOf(q)) ? ` ${cap(pointsWord(pts))} for each one right.` : ` Name ${say(q.pick)}: ${pointsWord(pts)} for each one right.`;
  if (q.answer === 'number' && pts !== null) earn = Number.isInteger(q.within) ? ` ${cap(pointsWord(pts))} if you're ${q.within ? `within ${say(q.within)} of it` : 'exactly right'}.` : ` The closest wins ${pointsWord(pts)}.`;
  if (isSum(q)) earn = `${/\badds? up\b/.test(askOf(q)) ? '' : ` What ${q.pick > 1 ? `your ${say(q.pick)} do` : 'they do'} adds up.`} You can pick the same ones as anybody else.`;
  // A8's answers.
  if (pts !== null) {
    if (q.answer === 'order') earn = ` Put ${say(q.pick)} in order: ${pointsWord(pts)} for each in its place${q.within ? `, or within ${say(q.within)} ${q.within === 1 ? 'place' : 'places'} of it` : ''}.`;
    if (q.answer === 'confidence') earn = ` Rank ${say(q.pick)}, the one you're surest of first: each one right scores ${pointsWord(pts)} times its rank from the bottom (${q.pick} for the first).`;
    if (q.answer === 'chips') earn = ` Spread ${say(q.chips)} chips: ${pointsWord(pts)} for each chip on someone right.`;
    if (q.answer === 'split') earn = ` ${cap(pointsWord(pts))} for the split exactly.`;
    if (q.answer === 'pairs') earn = ` ${q.pairs === 'all' ? "Everybody still in, paired up by luck" : `${cap(say(q.pairs))} ${q.pairs === 1 ? 'pair' : 'pairs'}`}, the same for everyone: ${pointsWord(pts)} for each one you call.`;
    // A13: the round of trivia before each one, about the one before it.
    if (q.answer === 'trivia') earn = ` A few questions about the ${w.part} before it and the season so far, the same for everyone: ${pointsWord(pts)} for each one right.`;
    // docs/PLAN-story-games.md: an episode's questions.
    if (isFilms(q)) earn = ` You're dealt some of what's nominated: ${pointsWord(pts)} for every award yours win.`;
    else if (isBallot(q)) earn = longShots(q) ? ' Pick who wins each award: a long shot is worth more.' : ` Pick who wins each award: ${pointsWord(pts)} for each one right.`;
    else if (q.answer === 'see') earn = ' Five questions about it, the same for everyone, and everybody it could be is a choice.';
    // L4 part 2: a draw's bracket.
    if (q.answer === 'bracket') {
      // A draw by its label ("Men's singles"); one the words don't carry is "the draw", never its key ("the mS draw": lane 6 part 27).
      const of = isObj(q.settle) && typeof q.settle.of === 'string' ? w.draws.get(q.settle.of) || null : null;
      const draw = of ? `the ${of.charAt(0).toLowerCase()}${of.slice(1)} draw` : 'the draw';
      // L8 part 1's engine items, part 2: a league's playoffs, each round's series (or the NFL's games), picked before they start.
      const playoffs = isObj(q.settle) && q.settle.of === PLAYOFFS;
      const what = playoffs ? 'Before the playoffs start, pick the winner of every matchup, round by round to the final' : `Pick the winner of every match of ${draw}, round by round to the final`;
      earn = q.rounds === 'same'
        ? ` ${what}: ${pointsWord(pts)} for each one right.`
        : ` ${what}: ${pointsWord(pts)} for each one right in the first round, doubling each round after it.`;
    }
  }
  // A14 part 2: played against the bot's own call, and its fallback (an episode fact's own, below, still said).
  if (isBeat(q) && pts !== null) earn = beatWords(q, pts);
  // A13 part 2: an episode fact's fallback, void.
  if (isObj(q.settle) && q.settle.by === 'fact') earn += " If research can't say for sure, or it's nobody you could pick, it doesn't count either way.";
  // A14 part 7: an outside number, when it's read and its fallback, void.
  if (isObj(q.settle) && q.settle.by === 'outside') {
    const days = Number.isInteger(q.settle.after) && q.settle.after >= 1 ? q.settle.after : OUTSIDE.after;
    const when = `${days === 1 ? 'a day' : `${days} days`} after it airs`;
    earn += ` It's settled by the ${w.part}'s TVmaze rating ${when}. If TVmaze has no rating by then, it doesn't count either way.`;
  }
  // A14 part 1: the players' own answers settle it, and its fallbacks.
  if (isPlayers(q) && pts !== null) earn = playersWords(q, pts, ask);
  // A question about each person (A6): an answer for each of them, each graded on its own.
  // L3 part 2f part 2: or each game of the episode, each pick graded on its own game; confidence, each right pick worth its rank.
  if (q.each === 'game' && pts !== null) {
    earn = q.confidence === true
      ? ` Answer for each game of the ${w.part}, and rank your picks by how sure you are: the surest worth as many as there are games, the least sure 1. Each one right scores ${pts === 1 ? 'its rank' : `its rank times ${pointsWord(pts)}`}.`
      : q.answer === 'number'
        ? ` Answer for each game of the ${w.part}: the closest on each wins ${pointsWord(pts)}.`
        : ` Answer for each game of the ${w.part}: ${pointsWord(pts)} for each one right.`;
  } else if (q.each && pts !== null) {
    earn = q.answer === 'number'
      ? ` Answer for each ${w.castaway} still in: the closest on each wins ${pointsWord(pts)}.`
      : ` Answer for each ${w.castaway} still in: ${pointsWord(pts)} for each one right.`;
  }
  // L3 part 3b: the game's own line, kept as the question opens (impeccable clarify's words).
  const line = q.answer !== 'overUnder'
    ? ''
    : q.line === LINE_GAME
      ? q.each === 'game'
        ? " Each game is over or under its own line, set when you can first pick it, and it won't change after."
        : " The line is the game's own, set when the question opens, and it won't change after."
      : typeof q.line === 'number' ? ` The line is ${q.line}${q.unit ? ` ${q.unit}` : ''}.` : '';
  const from = q.answer === 'person' && q.from === 'team' ? ' From your own team.' : '';
  // A wager (A8): its stake, double or nothing; A9's, any of your points. C6: of your bank, at the pool's odds, and apart from a share,
  // a rollover or a shrink.
  let wager = '';
  if (q.wager !== undefined) {
    const what = Number.isInteger(q.wager) ? `up to ${pointsWord(q.wager)}${bank ? ' of your bank' : ''}` : `any of your ${bank ? 'bank' : 'points'}`;
    const pays = q.odds === 'pool'
      ? " right, you take a share of the wrong stakes, by how much you staked; wrong, you lose it. If nobody's right, every stake comes back."
      : ' right, you win them too; wrong, you lose them.';
    wager = ` Stake ${what} on it:${pays}`;
    // Round e3b (fixedPays): a bet and what it pays ("right pays ×3, so you win 2 times your stake"); a bet worth no points of its
    // own says only the bet.
    if (fixedPays(ask, bank)) {
      const times = oddsTimes(q);
      const paid = times === null
        ? " right, you take a share of the wrong stakes, by how much you staked; wrong, you lose your stake. If nobody's right, every stake comes back."
        : ` right pays ×${times}, so you win ${winsWords(times)}; wrong, you lose your stake.`;
      const likely = q.odds !== 'likely' ? null
        : q.answer === 'yesNo' ? ` a right yes pays ×${timesOf(q, null, 'yes')} and a right no ×${timesOf(q, null, 'no')}, by how often it happens; wrong, you lose your stake.`
          : ` the more it could be, the more right pays (×${timesOf(q, { of: 16 }, '')} with 16 of them, ×${timesOf(q, { of: 6 }, '')} with six)${q.record ? ', and less once somebody keeps doing it' : ''}; wrong, you lose your stake.`;
      wager = ` Bet ${Number.isInteger(q.wager) ? `up to ${pointsWord(q.wager)} ` : ''}on it:${likely || paid}`;
      if (pts === 0) earn = '';
    }
  }
  const apart = q.wager !== undefined && (q.share !== undefined || q.rollover || isObj(q.shrink)) ? " Your stake stays yours: it isn't shared, carried over or shrunk." : '';
  // C7: a question on the card, asked for each of its lines.
  const c = isCardQuestion(q) && s ? cardOf(s) : null;
  const ended = /[.?!]$/.test(askOf(q));
  const lined = c && Number.isInteger(c.each) ? `${ended ? ' For' : ': for'} each of the ${c.each === 1 ? 'moment' : `${say(c.each)} moments`} on that ${w.part}'s card, ${CARD_ASKS[q.settle && q.settle.take] || CARD_ASKS.happened}: each its own question.` : '';
  // B0 (PLAN-create-a-game.md): the votes against, or a moment about the next one voted out (the user's rule of 2026-12-07), and when
  // it doesn't count.
  const st = isObj(q.settle) ? q.settle : {};
  const votes = st.by === 'results' && st.take === 'votes';
  const void_ = st.about === 'votedOut'
    ? ` On a night two are voted out, it's the first; a night nobody is${votes ? ", or votes research can't confirm," : ''} doesn't count either way.`
    : votes ? " A night research can't confirm the votes doesn't count either way."
      : Array.isArray(st.ways) && st.take === 'out' && q.asked === 'each' && q.each === undefined ? ` ${cap(article(w.part))} ${w.part} nobody is ${waysWord(st.ways, w)} doesn't count either way.` : '';
  // B0: the couch's word (couch-word.js: the couch's own moments' rule, the user's of 2026-12-07).
  const couch = st.by === 'couch' ? " The couch says what happened: whoever runs the game settles it, or two of you agreeing." : '';
  // A question that has its own colon ("Pick three: who ...?") follows its when after a comma, never two colons (lane 6 part 27).
  const lead = /: $/.test(when) && askOf(q).includes(':') ? `${when.slice(0, -2)}, ${lowerFirst(askOf(q))}` : `${when}${askOf(q)}`;
  // What adds up is said, not asked: it ends as a sentence does.
  if (isSum(q)) return `${lead.replace(/[.?!]?$/, '.')}${from}${earn}${apart}`;
  const teams = isObj(q.teams) ? ` While they play in ${w.group}s, nobody can win it alone, so it's "${q.teams.ask}"${isNum(q.teams.points) && q.teams.points !== pts ? `, for ${pointsWord(q.teams.points)}` : ''}.` : '';
  return `${lead}${lined}${line}${void_}${couch}${from}${earn}${wager}${combineWords(q, w)}${apart}${teams}`;
}
/** A14 part 1: what a question the players settle earns, as How it works says it: the answer most (or fewest) of you give, to it or
 *  to the question it's about (`of`, among the game's `ask`), and when it doesn't count. */
function playersWords(q, pts, ask) {
  const st = q.settle;
  const of = st.of && Array.isArray(ask) ? ask.find((x) => isObj(x) && x.id === st.of) : null;
  const most = st.take === 'minority' ? 'fewest' : 'most';
  const what = of ? `what ${most} of you answer to "${askOf(of)}"` : `the answer ${most} of you give`;
  const tie = st.tie === 'all' ? ' A tie: each of them counts.' : " A tie doesn't count either way.";
  const none = st.take === 'minority' ? 'If you all say the same, or fewer than two of you answer,' : 'If fewer than two of you answer,';
  return ` ${cap(pointsWord(pts))} if yours is ${what}.${tie} ${none} it doesn't count either way.`;
}
/** A14 part 2: what a question played against the bot earns, as How it works says it: when you're right and the bot isn't, and what a
 *  window the bot made no call for does. */
function beatWords(q, pts) {
  // Round 5 (B2, Designs needed 21): the rule's own words. A right pick the bot didn't name scores, even when the bot was right about
  // someone else, so "and it isn't" was looser than the rule.
  let earn = NAMES.includes(q.answer) ? ` ${cap(pointsWord(pts))} if you're right and the bot named someone else.` : ` ${cap(pointsWord(pts))} if you're right and the bot said otherwise.`;
  if (NAMES.includes(q.answer) && q.pick > 1) earn = ` Name ${say(q.pick)}: ${pointsWord(pts)} for each one right that the bot didn't name.`;
  if (q.answer === 'number') earn = ` The closest wins ${pointsWord(pts)}, if closer than the bot.`;
  const none = q.beat.none === 'void' ? " If the bot makes no call, it doesn't count either way." : ' If the bot makes no call, it plays as usual.';
  return ` The bot makes its call too, before it locks.${earn}${none}`;
}
/** How a question's points combine (A9), as How it works says it. */
function combineWords(q, w) {
  let out = '';
  // C2 part 4: a shrinking call that's split, each right call at what it was worth when it was made, then shared.
  const shared = q.share === 'split' && isObj(q.shrink);
  if (q.share === 'split' && !shared) out += ' The points are a pot, split between everyone who gets it right: the fewer of you, the more each gets.';
  // A person or group answer counts each pick on its own (A9 part 2).
  if (q.share === 'only') out += NAMES.includes(q.answer) && !q.each ? ' A right pick only scores if nobody else named it.' : " It only scores if you're the only one who gets it right.";
  if (q.rollover) out += ` If nobody gets it, its points roll over to the next one.`;
  if (isObj(q.shrink)) {
    const less = q.shrink.per === 'change'
      ? ` Once it's started, each change costs ${pointsWord(q.shrink.points)}`
      : ` It's worth ${pointsWord(q.shrink.points)} less for each ${w.part} that's started when you make or change it`;
    const then = shared ? ", and it's shared: what your call is worth is split between everyone who gets it right." : q.shrink.per === 'change' ? '.' : ": the earlier you call it, the more it's worth.";
    out += `${less}${then}`;
  }
  return out;
}

/** A draft's cut in words (A11 part 1), as a sentence: "Each episode the lowest scorer is out.", "Every two episodes the two
 *  lowest over them are out.", "After Episode 6 the bottom half is cut.", "Before Merged starts the bottom two are cut." */
function cutPhrase(c, w, teams) {
  // C2 part 4b: a cut of teams of players (`teams`), on the teams' points.
  const many = c.out === 'half' ? `the bottom half${teams ? ' of the teams' : ''}` : c.out === 1 ? null : `the bottom ${say(c.out)}${teams ? ' teams' : ''}`;
  if (Number.isInteger(c.at.every)) {
    const when = c.at.every === 1 ? `Each ${w.part}` : `Every ${say(c.at.every)} ${w.parts}`;
    const over = c.at.every === 1 ? '' : ' over them';
    if (c.out === 'half') return `${when} the bottom half${teams ? ' of the teams' : ''} by their points${over} are out.`;
    if (teams) return c.out === 1 ? `${when} the lowest-scoring team${over} is out.` : `${when} the ${say(c.out)} lowest-scoring teams${over} are out.`;
    return c.out === 1 ? `${when} the lowest scorer${over} is out.` : `${when} the ${say(c.out)} lowest scorers${over} are out.`;
  }
  const when = Number.isInteger(c.at.episode) ? `After ${w.Part} ${c.at.episode}` : `Before ${phaseWord(c.at.phase, w)} starts`;
  return `${when} ${many || (teams ? 'the lowest team on points' : 'the lowest on points')} ${c.out === 1 || c.out === 'half' ? 'is' : 'are'} cut.`;
}
/** The sentence's words for a draft's race and cuts (A11 part 1), and a game of questions' with its lives (part 2b). */
function knockoutPhrases(s, w) {
  const a = answerParts(s);
  const k = knockoutParts(s) || a;
  if (!k) return [];
  // A11 part 3: co-op, the couch's lives together.
  if (a && a.coop) return coopPhrases(s, a);
  const out = [];
  // C2 part 4b: a draft's teams of players knocked out, or racing.
  const teams = !a && !!teamParts(s);
  if (a && a.lives) out.push(`${cap(say(a.lives))} ${a.lives === 1 ? 'life' : 'lives'}: a wrong answer${livesWhich(s, a)}${guesses(s) ? '' : ', or none,'} costs one.`);
  out.push(...k.cuts.map((c) => cutPhrase(c, w, teams)));
  if (k.race) out.push(`${teams ? 'The first team' : 'First'} to ${pointsWord(k.race.to)} wins: the game ends there.`);
  else if (k.cuts.length || (a && a.lives) || (a && a.broke && s.rank.by === 'standing')) out.push(teams ? 'Last team standing wins.' : 'Last one standing wins.');
  // A11 part 2b: a game of questions' end, where it isn't the default.
  if (a && a.oneLeft === 'plays') out.push('With one of you left it plays on.');
  if (a && a.allOut === 'share') out.push('If everyone left goes out together, they share the win.');
  if (a && a.allOut === 'back') out.push("If everyone left goes out together, they're all back in.");
  return out;
}
/** A11 part 3: who has to get a question right for a co-op night to cost nothing, in words: "none of you gets it right" is what
 *  costs one with saves 'one'. `it`: the question, or "it". */
const coopMiss = (saves, it) => ({ one: `none of you gets ${it} right`, third: `fewer than a third of you get ${it} right`, most: `half or more of you get ${it} wrong`, all: `any of you gets ${it} wrong` })[saves];
/** The sentence's words for co-op (A11 part 3): "Together you have five lives: each time none of you gets it right, you lose one.
 *  Keep one to the end and you all win." */
function coopPhrases(s, a) {
  const asks = livesAsks(s, a);
  const it = asks ? listOf(asks) : 'it';
  return [
    `Together you have ${say(a.lives)} ${a.lives === 1 ? 'life' : 'lives'}: each time ${coopMiss(a.coop.saves, it)}, you lose one.`,
    'Keep one to the end and you all win.',
  ];
}
/** How co-op works (A11 part 3), a rule a line, as the engine plays it (AnswerLogic.walk's co-op); its last line says who wins. */
function coopRules(s, a, w) {
  const asks = livesAsks(s, a);
  const which = asks ? ` (${listOf(asks)})` : '';
  const saves = { one: 'one of you gets it right', third: 'at least a third of you who answered get it right (one of three, two of six)', most: 'more than half of you who answered get it right', all: 'everyone who answered gets it right' }[a.coop.saves];
  return [
    `You play together, against the show: ${say(a.lives)} ${a.lives === 1 ? 'life' : 'lives'} for all of you, not each. A question asked each ${w.part}${which} costs one once it's settled, unless ${saves}.`,
    `Not answering doesn't count against you, but ${article(w.part)} ${w.part} nobody answers costs one.`,
    `${cap(article(w.part))} ${w.part} where it doesn't count (nobody went home, or nothing settles it) costs nothing.`,
    'Right answers still earn their points, so the table shows who called the most.',
    `Nobody is knocked out: lose the last life and you all lose, there and then; reach the end with one left and you all win.`,
    `A life waits for ${article(w.part)} ${w.part}'s answers to be settled${w.cutsWait ? ', and for all of you to have watched it' : ''}.`,
  ];
}
/** The questions a life rides on as quoted asks, or null when it's every one asked each episode about it alone. */
function livesAsks(s, a) {
  const all = s.ask.filter(lifeRides).map((q) => q.id);
  if (a.on.length === all.length && a.on.every((id) => all.includes(id))) return null;
  const asks = a.on.map((id) => s.ask.find((q) => q.id === id)).filter(Boolean).map((q) => `"${askOf(q)}"`);
  return asks.length ? asks : null;
}
/** Which questions a life rides on, as a phrase (A11 part 2b): "" when it's every one asked each episode, else ' to "Who wins the
 *  elimination?"'. */
function livesWhich(s, a) {
  const asks = livesAsks(s, a);
  return asks ? ` to ${listOf(asks)}` : '';
}
/** How a game of questions' race, cuts and lives work (A11 part 2b), a rule a line, as the engine plays them (AnswerLogic.walk);
 *  its last line says who wins. */
function answerKnockoutRules(s, w) {
  const a = answerParts(s);
  if (a.coop) return coopRules(s, a, w);
  const out = [];
  if (a.lives) {
    const which = livesWhich(s, a);
    out.push(`You have ${say(a.lives)} ${a.lives === 1 ? 'life' : 'lives'}: a wrong answer${which || ` to a question asked each ${w.part}`}${guesses(s) ? '' : ', or none,'} costs one once it's settled. At none you're out.`);
    out.push(`${cap(article(w.part))} ${w.part} where it doesn't count (nobody went home, or nothing settles it) costs nobody a life.`);
  }
  for (const c of a.cuts) {
    let rule = cutPhrase(c, w);
    if (Number.isInteger(c.at.every)) rule += ' A tie on those points goes to whoever has fewer in all.';
    rule += c.tie === 'all' ? ' Tied at the line, you all go, unless that would be everyone left.' : ' Tied at the line, nobody tied there goes.';
    if (c.quiet === 'skip') rule += ` ${cap(article(w.part))} ${w.part} nobody goes home has no cut.`;
    out.push(rule);
  }
  // C6: a bank at zero that's out (ranked by its points, or last one standing).
  const standing = !!(a.lives || a.cuts.length || (a.broke && s.rank.by === 'standing'));
  if (a.broke && !standing) out.push(`Once you're out you answer nothing more: your bank stays empty. ${a.oneLeft === 'plays' ? 'With one of you left it plays on to the end.' : "Once one of you is left, or none, it's over."}`);
  if (standing) {
    out.push("Once you're out you answer nothing more and score nothing more: your points stay where they were.");
    out.push(`Last one standing wins: whoever's still in by their points, then whoever went out last. ${a.oneLeft === 'plays' ? 'With one of you left it plays on to the end, their points still growing.' : "Once one of you is left, or none, it's over."}`);
    if (a.allOut === 'share') out.push(`If everyone still in goes out the same ${w.part}, you're all out and share the win, whatever your points.`);
    if (a.allOut === 'back') out.push(`If everyone still in goes out the same ${w.part}, you're all back in for the next, with the lives you had.`);
  }
  if (a.race) out.push(`First to ${pointsWord(a.race.to)} wins: the game ends after that ${w.part}, and the most points then win (a tie shares it). If nobody gets there, the most points at the end win.`);
  else if (!standing) out.push('Most points wins.');
  if (a.cuts.length || a.broke || a.race) out.push(...waitsRule(w, a.cuts.length > 0 || !!a.broke));
  out.push(`A life, a cut${a.broke ? ', running out' : ''} or a finish waits for ${article(w.part)} ${w.part}'s answers to be settled.`);
  return out;
}
/** At your own pace: when somebody's out (KnockoutLogic.waitsForAll), for a game that cuts, and one that races. */
const waitsRule = (w, cuts) => (!w.cutsWait ? [] : [cuts ? `You each watch when you like, so nobody's cut until everyone still in has watched that ${w.part}.` : `You each watch when you like, so nobody wins it until everyone has watched that ${w.part}.`]);
/** How a draft's race and cuts work (A11 part 1), a rule a line, as the engine plays them (KnockoutLogic). */
function knockoutRules(s, w) {
  const k = knockoutParts(s);
  if (!k) return [];
  // C2 part 4b: teams of players knocked out (on the teams' points), or racing.
  if (teamParts(s)) return teamKnockoutRules(s, w, k);
  const out = [];
  for (const c of k.cuts) {
    let rule = cutPhrase(c, w);
    if (Number.isInteger(c.at.every)) rule += ' A tie on those points goes to whoever has fewer in all.';
    rule += c.tie === 'all' ? ' Tied at the line, you all go, unless that would be everyone left.' : ' Tied at the line, nobody tied there goes.';
    if (c.quiet === 'skip') rule += ` ${cap(article(w.part))} ${w.part} nobody goes home has no cut.`;
    out.push(rule);
  }
  if (k.cuts.length) {
    out.push(`Once you're out you score nothing more and make no more moves: your points stay where they were.${s.get.own === 'exclusive' ? ` Your ${w.castaways} go back in the pool for everyone else.` : ''}`);
    // A11 part 2: or it plays on to its end with one left (oneLeft 'plays').
    out.push(`Last one standing wins: whoever's still in by their points, then whoever went out last. ${k.oneLeft === 'plays' ? 'With one of you left it plays on to the end, their points still growing.' : "Once one of you is left, it's over."}`);
    out.push("Nobody new joins once someone's out.");
  }
  out.push(...waitsRule(w, k.cuts.length > 0));
  if (k.race) out.push(`First to ${pointsWord(k.race.to)} wins: the game ends after that ${w.part}, and the most points then win (a tie shares it). If nobody gets there, the most points at the end win.`);
  out.push(`A cut or a finish waits for ${article(w.part)} ${w.part}'s full results.`);
  return out;
}
/** C2 part 4b: how a draft's teams of players knocked out or racing work, a rule a line, as the engine plays them
 *  (KnockoutLogic.teamWalk): the cuts and the race on the teams' points, everyone on a team out with it. */
function teamKnockoutRules(s, w, k) {
  const out = [];
  for (const c of k.cuts) {
    let rule = cutPhrase(c, w, true);
    if (Number.isInteger(c.at.every)) rule += ' A tie on those points goes to whichever team has fewer in all.';
    rule += c.tie === 'all' ? ' Tied at the line, they all go, unless that would be every team left.' : ' Tied at the line, no team tied there goes.';
    if (c.quiet === 'skip') rule += ` ${cap(article(w.part))} ${w.part} nobody goes home has no cut.`;
    out.push(rule);
  }
  if (k.cuts.length) {
    out.push(`Once your team is out, everyone on it scores nothing more and makes no more moves: its points stay where they were.${s.get.own === 'exclusive' ? ` Its ${w.castaways} go back in the pool for everyone else.` : ''}`);
    out.push(`Last team standing wins: whichever's still in by its points, then whichever went out last. ${k.oneLeft === 'plays' ? 'With one team left it plays on to the end, its points still growing.' : "Once one team is left, it's over."}`);
    out.push("Nobody new joins once a team's out, and nobody moves onto one.");
  }
  out.push(...waitsRule(w, k.cuts.length > 0));
  if (k.race) out.push(`The first team to ${pointsWord(k.race.to)} wins: the game ends after that ${w.part}, and the team with the most points then wins (a tie shares it). If no team gets there, the most points at the end win.`);
  out.push(`A cut or a finish waits for ${article(w.part)} ${w.part}'s full results.`);
  return out;
}

/** Where head to head's playoffs are (A11 part 4), as a phrase: "the last two episodes", "from Episode 11". */
const playoffWhen = (p, w) => (p.from !== null ? `from ${w.Part} ${p.from}` : p.rounds === 1 ? `the last ${w.part}` : `the last ${say(p.rounds)} ${w.parts}`);
/** The sentence's words for head to head (A11 part 4): "Each episode you play one of the others head to head: more points wins it.
 *  The top four by wins make the playoffs, over the last two episodes." */
function matchupPhrase(h, w, teams) {
  // A11 part 5: between teams of players, your team plays another.
  const play = teams ? `Each ${w.part} your team plays another head to head: more points wins it.` : `Each ${w.part} you play one of the others head to head: more points wins it.`;
  if (!h.playoffs) return `${play} Most wins at the end wins.`;
  const p = h.playoffs;
  return `${play} The top ${say(p.teams)}${teams ? ' teams' : ''} by wins make the playoffs, ${p.from !== null ? playoffWhen(p, w) : `over ${playoffWhen(p, w)}`}.`;
}
/** Head to head's playoffs as a rule (A11 part 4; L4 part 1b's by categories): who makes them, when, a round a part, `how` a game
 *  is won, and the byes. */
function playoffRule(p, w, teams, how) {
  const byes = 2 ** p.rounds - p.teams;
  return `The playoffs: the top ${say(p.teams)}${teams ? ' teams' : ''} in the standings, ${p.from !== null ? '' : 'over '}${playoffWhen(p, w)}, a round ${article(w.part)} ${w.part}. The best seed plays the lowest, and ${how}.${byes === 1 ? ' The top seed gets a bye in the first round.' : byes > 0 ? ` The top ${say(byes)} seeds get a bye in the first round.` : ''}`;
}
/** How head to head's playoffs end the game. */
const finalRule = (p) => `Whoever wins the final wins the game${p.from !== null ? ': it ends there' : ''}. If the season ends before the final, the best seed still in wins.`;
/** A category's name in a sentence, from the sport's label ("field goal percentage", "turnovers"); its key when there's none. */
function categoryName(k, w) {
  const c = w.categories.get(k);
  const t = c ? c.label : k;
  return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}
/** Where less is better, as words from the sport's stats: "fewer is better in turnovers", "lower is better in earned run average"
 *  (a rate is lower, a count fewer); "" for none. */
function lessWords(h, w) {
  const less = h.categories.filter((k) => (w.categories.get(k) || {}).better === 'lower');
  const counts = less.filter((k) => !w.categories.get(k).rate).map((k) => categoryName(k, w));
  const rates = less.filter((k) => w.categories.get(k).rate).map((k) => categoryName(k, w));
  return [counts.length ? `fewer is better in ${listOf(counts)}` : '', rates.length ? `lower is better in ${listOf(rates)}` : ''].filter(Boolean).join('; ');
}
/** L4 part 1b: a categories game's categories in the sentence: "Nine categories: field goal percentage, ... and turnovers (fewer
 *  is better in turnovers)." */
function categoryPhrase(h, w) {
  const n = h.categories.length;
  const less = lessWords(h, w);
  return `${cap(say(n))} ${n === 1 ? 'category' : 'categories'}: ${listOf(h.categories.map((k) => categoryName(k, w)))}${less ? ` (${less})` : ''}.`;
}
/** L4 part 1b: how a categories game ranks, in the sentence: head to head by each category, by most categories, or roto. */
function categoryRankPhrase(h, w) {
  if (h.by === 'roto') return 'Each category ranks everyone on their totals so far, the best earning the most points: most points wins.';
  const play = h.by === 'categories'
    ? `Each ${w.part} you play one of the others head to head in every category: each one you win is a win.`
    : `Each ${w.part} you play one of the others head to head: whoever wins more categories wins it.`;
  if (!h.playoffs) return `${play} Most wins at the end wins.`;
  const p = h.playoffs;
  return `${play} The top ${say(p.teams)} by wins make the playoffs, ${p.from !== null ? playoffWhen(p, w) : `over ${playoffWhen(p, w)}`}.`;
}
/** How a categories game works (L4 part 1b: schema.js categoryParts), a rule a line, as the scorer works it out
 *  (src/lib/game/sequence/categories.js). */
function categoryRules(s, w) {
  const h = categoryParts(s);
  if (!h) return [];
  const out = [];
  const who = countKind(s.count) === 'start' ? 'your starters\' stats' : 'the stats of everyone you drafted';
  out.push(`Your total in each category: ${who}, added up ${h.by === 'roto' ? 'from the start' : `over the ${w.part}`}.`);
  if (h.categories.some((k) => (w.categories.get(k) || {}).rate)) {
    out.push(`A percentage or an average is worked out from what's added up (made over attempted), never an average of each ${w.part}'s. Have no number for one (none of yours took a shot) and you're last in it, tied with anyone else who has none.`);
  }
  const less = lessWords(h, w);
  if (less) out.push(`${cap(less)}.`);
  if (h.by === 'roto') {
    out.push('Each category ranks all of you on your totals: the best gets as many points as there are of you, the next one fewer, down to 1 for the last. Tied, you share your places\' points.');
    out.push('Most points at the end wins.');
    return out;
  }
  out.push(h.by === 'categories'
    ? `Each ${w.part} you play one of the others head to head, everyone in turn: each category you win is a win, each you lose a loss, and the same total a tie (half a win).`
    : `Each ${w.part} you play one of the others head to head, everyone in turn: win more categories than them and you win it; the same number is a tie (half a win).`);
  out.push(h.odd === 'bye' ? `With an odd number of you, one of you sits each ${w.part} out, in turn.` : `With an odd number of you, whoever has nobody to play that ${w.part} plays the middle of everyone else's totals in each category.`);
  out.push(`${cap(article(w.part))} ${w.part} where nobody has anything in any category ${h.quiet === 'tie' ? 'is a tie for everyone' : 'counts for nobody'}.`);
  out.push('The standings: the most wins (a tie is half).');
  if (h.playoffs) {
    const p = h.playoffs;
    out.push(playoffRule(p, w, false, 'whoever wins more categories goes through; the same number goes to the better seed'));
    out.push(finalRule(p));
  } else out.push('Most wins at the end wins.');
  return out;
}
/** The sentence's words for teams of players (A11 part 5: schema.js teamParts): "Played in two teams, drawn at random at the start:
 *  a team's points are its members' average." */
function teamPhrase(t) {
  const named = t.names.every(Boolean) ? ` (${listOf(t.names)})` : '';
  const made = t.made === 'choose' ? 'each of you picking yours before it starts' : 'drawn at random at the start';
  return `Played in ${say(t.of)} teams${named}, ${made}: a team's points are its members' ${t.score === 'sum' ? 'added up' : 'average'}.`;
}
/** Who a handicap is for (A11 part 5b: schema.js handicapParts), as the words say it: "anyone with no game on this couch from an
 *  earlier season". The show isn't named: the words' `show` is the season's label ("Survivor 51"). */
function newcomersWho(h) {
  return h.newTo === 'show' ? 'anyone with no game of this show on this couch from an earlier season' : 'anyone with no game on this couch from an earlier season';
}
/** The sentence's words for a handicap (A11 part 5b): "Newcomers get 5 points an episode: anyone with no game on this couch from an
 *  earlier season." */
function handicapPhrase(h, w) {
  return `Newcomers get ${pointsWord(h.points)} ${article(w.part)} ${w.part}: ${newcomersWho(h)}.`;
}
/** How a handicap works (A11 part 5b), a rule a line, as the engine plays it (state-logic.js HandicapLogic). */
function handicapRules(s, w) {
  const h = handicapParts(s);
  if (!h) return [];
  const out = [`Newcomers get ${pointsWord(h.points)} every ${w.part} the game plays, on top of what they score: ${newcomersWho(h)}.`];
  out.push(`Who's new is worked out from the couch's games when the game starts, and stays that way all season. Join after the start and it's worked out as you join, counting from your first ${w.part}.`);
  if (seatPeople(s) > 1) out.push('A team you share counts as new only if everyone on it is.');
  return out;
}
/** How teams of players work (A11 part 5), a rule a line, as the engine plays them (state-logic.js TeamLogic). `h2h`: played head
 *  to head between the teams (matchupRules says who wins). */
function teamRules(s, w, h2h) {
  const t = teamParts(s);
  if (!t) return [];
  const named = t.names.every(Boolean) ? ` (${listOf(t.names)})` : '';
  const out = [];
  out.push(t.made === 'choose'
    ? `The couch splits into ${say(t.of)} teams${named}: each of you picks yours before the game starts. Everyone still plays their own game.`
    : `The couch splits into ${say(t.of)} teams${named}, drawn at random when the game starts. Everyone still plays their own game.`);
  out.push(t.score === 'sum'
    ? `A team's points: what its members earn each ${w.part}, added up.`
    : `A team's points: each ${w.part}, the average of what its members earn in it, so a smaller team isn't behind.`);
  if (t.unplaced === 'none') {
    out.push(`${t.made === 'choose' ? "Don't pick a team by the start, or join after it," : 'Join after the start'} and you play on no team: your points count for nobody.`);
  } else {
    out.push(t.made === 'choose'
      ? `Don't pick a team by the start and you go onto the smallest one; join after it and you go onto the smallest from the next ${w.part}.`
      : `Join after the start and you go onto the smallest team, from the next ${w.part}.`);
  }
  out.push(`Leave the game and you're off your team from the next ${w.part}; your points before stay with it.`);
  if (!h2h) out.push('The team with the most points wins: everyone on it shares the win.');
  return out;
}
/** C5: the sentence's words for weeks won: "Each episode's most points wins it; most episodes won wins." */
function weekPhrase(wk, w, teams) {
  const tie = wk.ties === 'split' ? ' (tied, they share it)' : wk.ties === 'none' ? ' (tied, nobody does)' : '';
  return `Each ${w.part}, the ${teams ? 'team' : 'one'} with the most points wins it${tie}; most ${w.parts} won wins.`;
}
/** C5: How it works for weeks won (schema.js weekParts), as the engine plays it (state-logic.js WeekLogic). */
function weekRules(s, w) {
  const wk = weekParts(s);
  if (!wk) return [];
  const teams = !!teamParts(s);
  const tie = { all: `Tied for the most, ${teams ? 'each team' : 'each of you'} wins it.`, split: 'Tied for the most, you share it: half a win each for two.', none: 'Tied for the most, nobody wins it.' }[wk.ties];
  return [
    `Each ${w.part}, ${teams ? 'the team with' : 'whoever has'} the most points in it wins it. ${tie}`,
    `${cap(article(w.part))} ${w.part} nobody scores in goes to nobody.`,
    `Most ${w.parts} won wins the game; a tie goes to the most points.`,
  ];
}
/** C5: only these moments count (score.only) and hits counted (score.hits), as the sentence and How it works say them. */
function countRules(sc, w, card) {
  const out = [];
  // C7: only the moments on each episode's card.
  if (onlyCard(sc) && card && card.of.length && Number.isInteger(card.each)) out.push(`Only the moments on each ${w.part}'s card count. ${cardSentence(card, w)}`);
  const label = momentWord(w);
  if (Array.isArray(sc.only) && sc.only.length) out.push(`Only ${sc.only.length === 1 ? 'one moment counts' : `${say(sc.only.length)} moments count`}: ${listOf(sc.only.map(label))}.`);
  const worth = 'a point';
  if (sc.hits === 'every') out.push(`Each time one happens is a hit, worth ${worth}.`);
  if (sc.hits === 'pick') out.push(`Each is an objective: ${worth} for each one each of your ${w.castaways} hits, once each however often they do it.`);
  if (sc.hits === 'objective') out.push(`Each is an objective: ${worth} for each one any of your ${w.castaways} hits, once however many of them do.`);
  return out;
}
/** How it works for head to head (A11 part 4: schema.js matchupParts), as the engine plays it (state-logic.js MatchupLogic). Part 4b:
 *  a game of questions' episodes' points are what its answers settled by then add (AnswerLogic.walk's series). */
function matchupRules(s, w) {
  const h = matchupParts(s);
  if (!h) return [];
  const asks = questionsGame(s);
  // A11 part 5: between teams of players, the teams play each other (their points the teams', teamRules).
  const teams = !!teamParts(s);
  const level = (what) => (h.tie === 'season' ? `goes to whoever has more ${what} this season (still level on those, it's a tie, half a win each)` : 'is a tie (half a win)');
  const out = [teams
    ? `Each ${w.part} your team plays another head to head, every team in turn: more points that ${w.part} wins it, and the same points ${level('points')}.`
    : asks && s.ask.every((q) => q && q.points === 1) && !bankOf(s)
      // Lane 6 part 52: picks each worth a point (the Head-to-head pick'em, state-logic.js MatchupLogic.byRight) are counted, never "points".
      ? `Each ${w.part} you play one of the others head to head, everyone in turn: more picks right that ${w.part} wins it, and the same number ${level('picks right')}.`
      : `Each ${w.part} you play one of the others head to head, everyone in turn: more points that ${w.part} wins it, and the same points ${level('points')}.`];
  if (asks) {
    // Only what this game asks: a question over more than one episode (a run, a phase), or about the whole game.
    const longer = s.ask.some((q) => q.asked !== 'once' && !livesQuestion(q));
    const whole = s.ask.some((q) => q.asked === 'once');
    const counts = [longer ? `one about more than one ${w.part} counts in the ${w.part} it's settled in` : '', whole ? `one about the whole game counts in the ${w.part} it's settled in, at the end` : ''].filter(Boolean);
    out.push(`Your points in ${article(w.part)} ${w.part} are what your answers settled by then earn${counts.length ? `: ${counts.join(', and ')}` : ''}.`);
  }
  out.push(teams
    ? (h.odd === 'bye' ? `With an odd number of teams, one sits each ${w.part} out, in turn.` : `With an odd number of teams, the one with nobody to play that ${w.part} plays the middle score of the others.`)
    : h.odd === 'bye' ? `With an odd number of you, one of you sits each ${w.part} out, in turn.` : `With an odd number of you, whoever has nobody to play that ${w.part} plays the middle score of everyone else's.`);
  out.push(`${cap(article(w.part))} ${w.part} where nobody scores ${h.quiet === 'tie' ? 'is a tie for everyone' : 'counts for nobody'}.`);
  out.push('The standings: the most wins (a tie is half), then the most points.');
  if (h.playoffs) {
    const p = h.playoffs;
    out.push(playoffRule(p, w, teams, h.tie === 'season' ? 'whoever wins goes through; a tie goes to whoever has more points this season, then the better seed' : 'whoever wins goes through; a tie goes to the better seed'));
    out.push(finalRule(p));
  } else {
    out.push('Most wins at the end wins.');
  }
  // C2 part 4b: a pool's are settled once it's known who went home (its picks are graded on it, early results too).
  out.push(asks ? `${cap(article(w.part))} ${w.part}'s matchups wait for its full results, and for its questions to be settled.` : poolByPoints(s) ? `${cap(article(w.part))} ${w.part}'s matchups are settled once it's known who went home.` : `${cap(article(w.part))} ${w.part}'s matchups wait for its full results.`);
  return out;
}

/** A pool's lives, buyback, mulligans and second pick (A10 part 2), as the engine plays them (schema.js poolParts). */
const poolOf = (s) => poolParts(s) || { lives: null, mulligans: 0, buyback: null, second: null, standing: false, never: null, oneLeft: null, allOut: null };
/** A pool's second pick (A10 part 2: get.second), or null. */
const secondPickOf = (s) => poolOf(s).second;
/** Until when a buyback holds, as a phrase: " before Merged starts", " before Episode 7", or "" (any time). */
function beforeWords(b, w) {
  if (!isObj(b.before)) return '';
  if (typeof b.before.phase === 'string') return ` before ${phaseWord(b.before.phase, w)} starts`;
  return Number.isInteger(b.before.episode) ? ` before ${w.Part} ${b.before.episode}` : '';
}
/** The sentence's words for a pool's lives, buyback and mulligans: "Two lives: a wrong pick costs one." */
function poolPhrases(s, w) {
  const { lives, buyback, mulligans } = poolOf(s);
  const out = [];
  if (lives) out.push(`${cap(say(lives))} ${lives === 1 ? 'life' : 'lives'}: a wrong pick costs one.`);
  if (buyback) out.push(`${cap(say(buyback.times))} ${buyback.times === 1 ? 'buyback' : 'buybacks'}${beforeWords(buyback, w)}.`);
  if (mulligans) out.push(`${cap(say(mulligans))} wrong ${mulligans === 1 ? 'pick' : 'picks'} forgiven.`);
  return out;
}
/** What goes in for somebody who leaves an episode (extras.forgot), and that it's a guess; where some of its questions have a stake, that nothing's bet for them. */
const forgotRule = (s, w) => `Forget, and we guess for you once the ${w.part} starts.${s.get.by === 'none' && s.ask.some((q) => q.wager !== undefined || q.answer === 'ticket') ? ' Nothing is ever bet for you.' : ''}`;
/** How a pool's lives, buyback and mulligans work, a rule a line. */
function poolRules(s, w) {
  const { lives, buyback, mulligans } = poolOf(s);
  const out = [];
  // (Round 5, B2: with a buy-back, the lives step says it, so How it plays' first steps don't end you where you'd buy back in.)
  const back = buyback ? `${buyback.cost > 0 ? `for ${pointsWord(buyback.cost)} off your total` : 'at no cost'}${buyback.times === 1 ? ', once' : `, up to ${say(buyback.times)} times`}` : null;
  if (lives && buyback) out.push(`You have ${say(lives)} ${lives === 1 ? 'life' : 'lives'}: a wrong pick${guesses(s) ? '' : ', or no pick,'} costs one. At none you buy back in${beforeWords(buyback, w)}: back from the next ${w.part} with one life, ${back}. After that, at none you're out.`);
  else if (lives) out.push(`You have ${say(lives)} ${lives === 1 ? 'life' : 'lives'}: a wrong pick${guesses(s) ? '' : ', or no pick,'} costs one. At none you're out, with no more picks.`);
  else if (buyback) out.push(`Out${beforeWords(buyback, w)}? You're back in from the next ${w.part} with one life, ${back}.`);
  if (mulligans) {
    const which = mulligans === 1 ? 'wrong pick (or missed one) is' : `${say(mulligans)} wrong picks (or missed ones) are`;
    out.push(`Your first ${which} forgiven: your streak carries on${lives ? ' and you keep your lives' : ''}.`);
  }
  return out;
}

/** A draft's group slots (A10 part 1: get.groups), or null. */
/** Best ball of the whole team (G1's typed fixes): its best as many as it drafts, with no group slot beside them. */
const wholeTeam = (s) => isObj(s.count) && isNum(s.count.best) && isObj(s.get) && s.count.best === s.get.each && !groupSlotsOf(s);
const groupSlotsOf = (s) => (s.get && s.get.by === 'draft' && isObj(s.get.groups) && isNum(s.get.groups.slots) ? s.get.groups : null);
/** How group slots work, a rule a line. */
function groupSlotRules(s, w) {
  const g = groupSlotsOf(s);
  if (!g) return [];
  const one = g.slots === 1;
  const it = one ? 'your slot' : 'each slot';
  const out = [
    `Beside your team you have ${one ? 'a slot' : `${say(g.slots)} slots`} for a pair or team the show forms. When the show forms them, pick ${one ? 'one' : 'one for each'} after the ${w.part} that showed them: it scores from the next ${w.part}.`,
    `While that group lasts, ${it} scores what its people do (${g.points === 'sum' ? 'their points added up' : 'their points averaged, so it scores like one more of yours'}). When the group changes, or the show re-pairs everyone or goes each for themselves, the slot drops and you pick again from the new ones.`,
    g.own === 'exclusive'
      ? "Once someone has a group, nobody else can pick it, while there are enough groups for every team's slots; when there aren't, anyone can."
      : 'Anyone can pick the same group.',
    g.swap ? `You can change ${it}'s group before any ${w.part}.` : `${cap(it)} rides with its group while it lasts: no changing it.`,
    g.fallback === 'carry-on'
      ? `${cap(article(w.part))} ${w.part} where who's with whom isn't sure still counts, following the people you picked.`
      : `${cap(article(w.part))} ${w.part} where who's with whom isn't sure doesn't count for a slot, either way, and nor does a group that changed before it played.`,
  ];
  return out;
}

/** When a stock market trades (A10 part 3c), a trade being a swap: "after every episode", "every 2 episodes", "once, at the merge"; null where it never does. A
 *  sport's as its waiver windows open, "when a window opens" where that's by hand. */
function tradeWhen(s, w) {
  if (asYouGo(s)) {
    const swap = swapsAsYouGo(s), till = fillsAt(s);
    if (!swap) return null;
    if (swap.once) return `once, ${lowerFirst(tillWords(till, w).at)}`;
    return swap.every === 1 ? `after every ${w.part}` : `every ${say(swap.every)} ${w.parts}`;
  }
  const win = isObj(s.extras.waivers) && isObj(s.extras.waivers.windows) ? s.extras.waivers.windows : null;
  if (!win || win.schedule === 'manual') return 'when a window opens';
  return win.schedule === 'everyEpisode' ? `after every ${w.part}` : `every ${say(win.every)} ${w.parts}`;
}
/** How a stock market trades (A10 part 3c), a rule a line: the money left over, when trading opens and how much, what someone
 *  gone home sells for, the fallback (keep what you have), whether two can hold the same one, and worth when it ranks by it. */
function marketRules(s, b, w) {
  const out = [];
  const win = isObj(s.extras.waivers) && isObj(s.extras.waivers.windows) ? s.extras.waivers.windows : null;
  const swaps = win ? win.swaps : 0;
  if (b.auction) out.push(`After the auction, each ${w.castaway} is priced ${b.floor} to ${b.ceiling} by how they're doing, their points so far by this game's rules (the best costs most), and prices move after every ${w.part}.`);
  out.push(b.left === 'lost'
    ? `What you don't spend in the draft is lost: after it, you trade with what you sell for.`
    : `What you don't spend in the draft is cash to trade with.`);
  const trades = out.length;
  const when = tradeWhen(s, w);
  const fee = b.trade.fee ? `, each trade costing ${b.trade.fee}` : '';
  if (when) out.push(`${cap(when)}, until the next ${w.part} starts, sell one of yours at today's price and buy someone at theirs: ${swaps >= s.get.each ? 'as many as your team' : swaps === 1 ? 'one trade' : `up to ${say(swaps)} trades`} each time${fee}. What you sell for goes into your cash, and nobody spends more than they have.`);
  if (isObj(s.extras.waivers) && s.extras.waivers.replace !== 'never') out.push(`Someone gone home sells for ${b.gone === 'last' ? 'what they cost when they went' : 'nothing'}, and you can buy someone in their place then too.`);
  else out.push(`Someone gone home is worth ${b.gone === 'last' ? 'what they cost when they went' : 'nothing'}.`);
  out.push(s.get.own === 'shared' ? `Anyone still in can be bought, by more than one of you.` : `You can buy only someone nobody holds.`);
  if (when) out.push("Don't trade and you keep who you have.");
  if (s.rank.by === 'worth') out.push(`Most worth wins: your cash plus your team at today's prices. Ties go to the most points.`);
  // B5b: each line's part (tagRules' parts): the money before it starts, the trades each episode, worth how you win.
  Object.defineProperty(out, 'at', { value: out.map((x, i) => (i < trades ? 'start' : /^Most worth wins/.test(x) ? 'win' : 'each')), enumerable: false });
  return out;
}
/** How keepers across seasons work (A10 part 4: get.keep), a rule a line: who can be kept, what a keeper costs, whether
 *  someone else can have yours, the fallback for someone who names nobody, and someone who isn't back. */
function keepRules(s, w) {
  const k = keepParts(s);
  if (!k) return [];
  const out = [];
  const b = budgetParts(s);
  out.push(k.each === 1
    ? `Keepers: before the draft, keep one ${w.castaway} from your team in last season's game, if they're on this season's cast. They take a place on your team of ${say(s.get.each)}, and the draft fills the rest.`
    : `Keepers: before the draft, keep up to ${say(k.each)} ${w.castaways} from your team in last season's game, if they're on this season's cast. Each takes a place on your team of ${say(s.get.each)}, and the draft fills the rest.`);
  // A salary cap counts the whole team at today's prices, keepers too, whatever they cost.
  if (b && !b.auction && !b.trade) out.push(`Your keepers count against the cap at today's prices, like anyone on your team.`);
  if (k.cost === 'price' && b && b.trade) out.push(`A keeper costs their price when the draft starts, out of your ${b.total}.`);
  else if (k.cost === 'place' && b && (b.auction || b.trade)) out.push(`A keeper costs nothing: your ${b.total} goes on the rest of your team.`);
  if (k.cost === 'round') out.push(`In the snake, you sit out one of your first rounds for each keeper.`);
  else if (s.get.order === 'snake') out.push(`In the snake, someone with keepers is passed over once their team is full: a keeper costs one of your last rounds.`);
  out.push(s.get.own === 'shared'
    ? `Someone you keep can still be on someone else's team.`
    : `Nobody else can have someone you keep. If two of you want the same one, whoever names them first has them.`);
  out.push(k.fallback === 'best'
    ? `Name nobody by the draft and you keep your best who are back (the most points last season).`
    : `Name nobody by the draft and you keep nobody.`);
  out.push(`Someone who isn't back can't be kept: their place goes to the draft.`);
  return out;
}
/** A draft spread across the cast's groups (A10 part 3: get.across), or null. */
const acrossOf = (s) => (s.get && s.get.by === 'draft' && isObj(s.get.across) ? s.get.across : null);
/** What a spread is across, in one word: the show's group ("tribe"), or a cast property by its key (chunk 4: "department",
 *  "gender"). */
const acrossWord = (s, w) => {
  const a = acrossOf(s);
  if (!a || a.of === 'group') return w.group;
  return String(a.of).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
};
/** Cast properties (chunk 5): a lineup's slots (count.slots), or null; "1 QB, 2 RB, 2 WR, 1 TE and 1 W/R/T". */
const slotsOf = (s) => (isObj(s.count) && Array.isArray(s.count.slots) && s.count.slots.length ? s.count.slots : null);
const slotsPhrase = (s) => listOf(slotsOf(s).map((x) => `${x.n} ${x.label || x.values.join('/')}`));
/** Cast properties (chunk 4): what a team needs (get.needs), or null. */
const needsOf = (s) => (s.get && s.get.by === 'draft' && Array.isArray(s.get.needs) && s.get.needs.length ? s.get.needs : null);
/** "1 Interior and 1 Deck", "2 men and 2 women": the show's values, a gender's in its plural for more than one. */
const PLURAL = { Man: 'men', Woman: 'women', Nonbinary: 'nonbinary' };
const needsPhrase = (s) => listOf(needsOf(s).map((n) => (n.of === 'gender' ? `${n.n} ${n.n > 1 ? PLURAL[n.value] || n.value : String(n.value).toLowerCase()}` : `${n.n} ${n.value ?? n.label ?? (n.values || []).join('/')}`)));
/** A budget that holds what was paid: how many of theirs each can change after an episode. None in a game of one: there's no episode after it. */
const changesOf = (s) => (isObj(s.span) && spanStart(s.span) !== null && spanStart(s.span) === spanEnd(s.span) ? 0 : isObj(s.extras.waivers) && isObj(s.extras.waivers.windows) && isInt(s.extras.waivers.windows.swaps, 0) ? Math.min(s.extras.waivers.windows.swaps, s.get.each) : 0);
const manyOf = (s) => (changesOf(s) >= s.get.each ? 'as many as you like' : say(changesOf(s)));
/** How one works, a rule a line: what's so before it starts, then each episode's (`.at`). */
function paidRules(s, w) {
  const b = budgetParts(s), middle = Math.round((b.floor + b.ceiling) / 2), n = changesOf(s);
  const one = isObj(s.span) && spanStart(s.span) !== null && spanStart(s.span) === spanEnd(s.span);
  const first = [
    `Pick ${say(s.get.each)} ${w.castaways} for $${b.total}. Two of you can have the same one, and nobody sees who you have till the ${w.part} starts.`,
    `Everybody costs $${b.floor} to $${b.ceiling} by the points they've made so far: whoever's made the most costs the most. Before anybody has any, they're $${middle} each.`,
    ...(one ? [] : ["What you paid is what they cost you for as long as they're yours, however dear they get for somebody new."]),
  ];
  const each = one ? [
    `Leave a place empty and it's filled as the ${w.part} starts: whoever costs the most of those you can pay for.`,
    'Money is never points.',
  ] : [
    n ? `After each ${w.part} you can change ${manyOf(s)}, and never have to. What you paid comes back to you, and anybody new costs what they cost today.` : `Nobody's changed: who you have is yours till they go home.`,
    `When somebody of yours goes home, what you paid comes back and you pick somebody new, however many go at once${n ? '. Your change is besides' : ''}.`,
    `Leave a place empty and it's filled as the ${w.part} starts: whoever costs the most of those you can pay for.`,
    'Money is never points. What you don’t spend is still there next time.',
  ];
  const out = [...first, ...each];
  Object.defineProperty(out, 'at', { value: out.map((_, i) => (i < first.length ? 'start' : 'each')), enumerable: false, configurable: true });
  return out;
}
/** How a draw and a spread draft work (A10 part 3), and a draft's prices (part 3b), a rule a line. */
function drawRules(s, w) {
  if (paidOf(s)) return paidRules(s, w);
  const out = [];
  const b = budgetParts(s);
  if (b && b.auction) {
    out.push(`It's an auction: everyone has ${b.total} to spend, and bids in private on the ${w.castaway}s they want (backups too), each bid ${b.floor} or more, keeping ${b.floor} for each other place on the team.`);
    out.push(`When everyone has bid, or when the first ${w.part} starts, the bids are settled at once: the highest bid wins its ${w.castaway} at what was bid, then the next highest, and so on. Equal bids are settled by a draw, recorded so it's the same whenever anyone looks.`);
    out.push(b.fallback === 'fill'
      ? isObj(s.score) && s.score.by === 'stats'
        ? `A place no bid won is filled from who's left at ${b.floor}: the lineup's positions first, then the bench, the best by the season so far. No team is left without a position.`
        : `A team the bids didn't fill (or someone who didn't bid) is filled from who's left, at random, at ${b.floor} each.`
      : `A team the bids didn't fill stays short.`);
  } else if (b && b.trade) {
    out.push(`It's a stock market: everyone has ${b.total} to buy a team. Each ${w.castaway} costs ${b.floor} to ${b.ceiling} by how they're doing, their points so far by this game's rules (the best costs most), and prices move after every ${w.part}. Before anyone's scored, everyone costs the same.`);
    out.push(`Your team costs no more than ${b.total} when you draft it, while anyone left would keep it within (if nobody would, you can still fill it, and start short).`);
  } else if (b) {
    out.push(`There's a salary cap of ${b.total}: each ${w.castaway} costs ${b.floor} to ${b.ceiling} by how they're doing, their points so far by this game's rules (the best costs most). Before anyone's scored, everyone costs the same.`);
    out.push(`Your team's prices add up to no more than the cap when you draft it and whenever you change it. Prices move after every ${w.part}: a team that goes over keeps its ${w.castaway}s, but a change can't take it further over. Someone gone home counts as ${b.gone === 'last' ? 'what they cost when they went' : 'nothing'}.`);
  }
  // A10 part 3c: buying and selling each week.
  if (b && b.trade) {
    const m = marketRules(s, b, w);
    Object.defineProperty(out, 'at', { value: [...out.map(() => 'start'), ...m.at], enumerable: false, configurable: true });
    out.push(...m);
  }
  if (s.get.order === 'draw') {
    out.push(s.get.own === 'shared'
      ? `Nobody picks: when the draft starts, everyone is dealt ${say(s.get.each)} at random, each from a hat of their own, so the same ${w.castaway} can be on more than one team.`
      : `Nobody picks: when the draft starts, everyone is dealt ${say(s.get.each)} at random from one hat, so nobody shares. If the hat runs out, the last teams dealt come up short.`);
    out.push("The draw is recorded once it's made: it's the same whenever anyone looks.");
  }
  if (acrossOf(s) && acrossOf(s).of !== 'group') {
    const a = acrossWord(s, w);
    out.push(`Each team is spread across the ${a}s, as evenly as its size allows (a team of two with two ${a}s: one of each). A ${a} with nobody left to take asks for nobody.`);
    if (acrossOf(s).of === 'gender') out.push('Someone nonbinary counts on either side.');
  } else if (acrossOf(s)) {
    out.push(`Each team is spread across the ${w.group}s as they stand at the draft, as evenly as its size allows (a team of three with three ${w.group}s: one from each). A ${w.group} with nobody left to take asks for nobody, and if the show isn't split into ${w.group}s then, it's an ordinary draft.`);
    out.push(`After the draft they're yours wherever they go: a swap or the merge changes nobody's team.`);
  }
  // Cast properties (chunk 4): what a team needs, never blocking the draft; replacements keep it (decided item 2).
  if (needsOf(s)) {
    out.push(`Every team needs ${needsPhrase(s)}. A pick that would leave a team unable to get them is refused while anyone else would do, and a need nobody left can fill drops.`);
    if (needsOf(s).some((n) => n.of === 'gender')) out.push('Someone nonbinary counts as either, on whichever side lets the team fit.');
    out.push(`A replacement keeps what the team needs, while someone free can.`);
  }
  // Step 2.4 (docs/PLAN-sports-ready.md): injured reserve. The words are 4.0's to finish.
  const ir = s.get && s.get.by === 'draft' && s.get.ir && s.get.ir.n >= 1 ? s.get.ir : null;
  if (ir) {
    out.push(`Each team has ${say(ir.n)} IR ${ir.n === 1 ? 'spot' : 'spots'} beside its roster, for someone listed ${listOf(ir.takes).replace(/ and ([^ ]+)$/, ' or $1')}: they don't take a roster spot there, so you can add someone in their place, and they don't play or score until you bring them back. Bringing them back needs room on your roster.`);
    if (ir.healthy !== 'stays') out.push('Once someone on IR is healthy, you can’t add anyone until you bring them back or drop them.');
  }
  return out;
}

/** L4 part 2: when a squares pay comes, in the sport's words: "the end of the first quarter", "halftime", "the final score". The middle
 *  period's end of an even number of them is halftime, as the board's tiles say it (Q1 · Half · Q3 · Final: lane 6 part 19). */
function payWhen(at, w) {
  if (at === 'final') return 'the final score';
  const reg = w.period.regulation;
  if (at === 'half' || (reg && reg > 2 && reg % 2 === 0 && at === reg / 2)) return 'halftime';
  return `the end of the ${ordinalWord(at)} ${w.period.word}`;
}
/** L4 part 2: what a squares game's pays are worth, in a sentence. */
function squaresPayPhrase(sq, w) {
  return `The square of the two scores' last digits wins ${listOf(sq.pays.map((p) => `${pointsWord(p.points)} at ${payWhen(p.at, w)}`))}.`;
}
/** L4 part 2: a squares game's How it works. */
function squaresRules(s, w) {
  const sq = squaresParts(s);
  if (!sq) return ['Take your squares on the grid before it starts.'];
  const out = [];
  const grid = `${sq.grid} by ${sq.grid}`;
  out.push(sq.take === 'deal'
    ? `Before it starts, everyone is dealt ${sq.each ? say(sq.each) : 'the same number of'} squares at random on a grid ${grid}${sq.each ? '' : ': as many as go round evenly'}.`
    : `Before it starts, take your squares on a grid ${grid}: ${sq.each ? `up to ${say(sq.each)} each` : 'as many as you like'}, first come, first served.`);
  out.push(sq.grid === 10
    ? "Then the digits 0 to 9 are drawn at random onto the rows (the home side's score) and the columns (the away side's), so nobody picks a good number."
    : "Then the digits 0 to 9 are drawn at random onto the rows (the home side's score) and the columns (the away side's), two to a row and two to a column, so nobody picks a good number.");
  out.push(squaresPayPhrase(sq, w).replace(/^The square/, 'Each time, the square'));
  if (sq.pays.some((p) => p.at === 'final')) out.push('The final score counts overtime.');
  out.push(sq.empty === 'next' ? 'A square nobody holds rolls its points on to the next pay.' : 'A square nobody holds pays nobody.');
  if (sq.pays.some((p) => p.at !== 'final')) out.push(sq.unread === 'void' ? `If the score at the end of a ${w.period.word} isn't known (a game called early), that pay goes to nobody.` : `If the score at the end of a ${w.period.word} isn't known (a game called early), that pay goes on the final score.`);
  const span = s.span;
  if (!(isObj(span) && Number.isInteger(span.from) && span.to === span.from)) out.push(`Your squares are yours for every ${w.part}; the digits are drawn again before each one.`);
  out.push('Most points wins.');
  return out;
}

/** How it works: today's five games say what the Rules sheet says (game-rules.ts), the rest in the same voice. */
/** B5b (How it plays): each rule's part, when it happens, for a game's explainer to place them. `at(part)` marks where a part starts;
 *  the rules array keeps its shape (every reader of `rules` unchanged) and carries `.at`, one part per rule: start (before it starts:
 *  the draft, roles, a bank, calls made once), each (each episode: the move, how it scores, the lock), win (how you win), odd (the odd
 *  cases: where scoring starts and ends, side predictions, a finale's own rule, an end when one is left). */
function tagRules(rules, marks) {
  const at = rules.map((_, i) => marks.reduce((p, [n, q]) => (n <= i ? q : p), 'start'));
  Object.defineProperty(rules, 'at', { value: at, enumerable: false });
  return rules;
}

function rulesOf(s, w) {
  const rules = [];
  const marks = [];
  const at = (part) => marks.push([rules.length, part]);
  const by = s.get.by;
  const count = countKind(s.count);
  const shared = s.get.own === 'shared';
  const draft = s.get.order === 'draw' || s.get.order === 'auction' || paidOf(s)
    ? null
    : shared
      ? `Draft a team of ${say(s.get.each)} in private; everyone's picks are revealed at once, and the same ${w.castaway} can be on more than one team.`
      : `Snake-draft a team of ${say(s.get.each)}: once someone picks a ${w.castaway}, nobody else can have them.`;
  const waivers = s.extras.waivers;
  if (by === 'draft') {
    if (draft) rules.push(draft);
    // C4: whom a replacement or a swap brings in, where it isn't the draft's own.
    const moves = sharedMoves(s);
    if (moves) rules.push(sharedMovesRule(moves, w, s));
    // A12 part 1: a draft that opens at its game's start drafts from who's still in then.
    if (isObj(s.extras.draft) && s.extras.draft.opens === 'start') rules.push(`The draft opens once it's known where the game starts and the ${w.part} before it has results, so you draft from who's still in.`);
    const draws = drawRules(s, w);
    draws.forEach((x, i) => {
      at((draws.at && draws.at[i]) || 'start');
      rules.push(x);
    });
    at('start');
    rules.push(...keepRules(s, w));
    at('each');
    if (count === 'start') rules.push(`Before each ${w.part}, start ${say(s.count.start)}. Only starters score.`);
    if (count === 'start' && s.count.upTo === 'half' && s.count.start > 1) rules.push(`No more of yours start than half of who's left: once ${say(2 * s.count.start - 1)} are, ${say(s.count.start - 1)} do. If you don't change yours, your first ones play.`);
    // (Round 5, B2: the captain's step beside starting, so How it plays' first steps say it.)
    if (count === 'start' && captainOf(s)) rules.push(captainRule(s, w));
    // Cast properties (chunk 5): the lineup's slots.
    if (slotsOf(s)) rules.push(`The lineup is ${slotsPhrase(s)}: each starter fills a slot that takes them${slotsOf(s).some((x) => x.values.length > 1) ? ', a flex any of its positions' : ''}.${count === 'best' ? ' Your best that fit the slots count.' : ''}`);
    // A9 part 2: best ball, a lineup's captain, when the points multiply, Outlast in reverse.
    if (count === 'best') rules.push(wholeTeam(s) ? `Each ${w.part}, all ${say(s.count.best)} count: no lineups to set.` : `Each ${w.part}, your best ${say(s.count.best)} count, whoever they are: no lineups to set.`);
    if (count === 'all' && s.score.by !== 'place') rules.push('Everyone you draft scores.');
    if (count !== 'start' && captainOf(s)) rules.push(captainRule(s, w));
    if (s.score.by === 'moments') rules.push(w.groups.length ? `${s.score.only === undefined && s.score.hits === undefined ? 'Fantasy points' : 'Points'} come from what happens: ${listOf(w.groups)}.` : `${s.score.only === undefined && s.score.hits === undefined ? 'Fantasy points' : 'Points'} come from what happens in each ${w.part}.`);
    rules.push(...newMomentsRule(s, w));
    if (s.score.by === 'stats' && longTable(s.score, w)) rules.push(`Points come from ${statTableOf(s.score, w).length} of their stats, each worth its own.`);
    else if (s.score.by === 'stats' && statScoreWords(s.score, w)) rules.push(`Points come from their stats: ${statScoreWords(s.score, w)}.`);
    if (s.score.by === 'moments') {
      const times = timesRules(s.score, w);
      rules.push(...times);
      if (times.length > 1) rules.push(`${cap(article(w.part))} ${w.part} in two of them counts both.`);
    }
    // C3: a multiplier on how a holding joined.
    const joinedSaid = s.score.by === 'moments' || s.score.by === 'place' ? joinedRules(s.score) : [];
    if (joinedSaid.length && s.score.by === 'moments') rules.push(...joinedSaid, joinedHow(s.score));
    // A14 part 3: a bounty (an Outlast's after how a place scores, below).
    if (s.score.by === 'moments') {
      rules.push(...bountyRules(s, w));
      at('start');
      rules.push(...rolesRules(s, w));
      at('each');
      rules.push(...twistRules(s, w));
    }
    if (count === 'start') rules.push(lockRule('Lineups', s, w), ...benchRule(s, w));
    rules.push(...groupSlotRules(s, w));
    if (s.score.by === 'place' && s.score.reverse === true) {
      rules.push(`Each ${w.castaway} earns 1 point, plus 1 for everyone who outlasts them.`);
      rules.push('So the first one out scores the most and the winner 1: the earlier yours go home, the better.');
      rules.push("While they're still in, they count what they'd score if they went home next.");
      rules.push(...bountyRules(s, w));
      at('start');
      rules.push(...rolesRules(s, w));
      at('each');
      rules.push('No lineups to set. Just watch.');
    } else if (s.score.by === 'place') {
      rules.push(`Each ${w.castaway} earns 1 point, plus 1 every time someone goes home before them.`);
      at('win');
      rules.push('So they end on their place in the boot order: the last one standing carries you.');
      at('each');
      if (joinedSaid.length) rules.push(...joinedSaid, joinedHow(s.score));
      rules.push(...bountyRules(s, w));
      at('start');
      rules.push(...rolesRules(s, w));
      at('each');
      rules.push('No lineups to set. Just watch.');
    }
    // A10 part 3c: a stock market's moves are its trades (drawRules says them).
    if ((count === 'start' || count === 'best' || (count === 'all' && asYouGo(s))) && !(budgetParts(s) || {}).trade && !paidOf(s)) {
      const pickups = isObj(waivers) && waivers.replace !== 'never';
      const swaps = isObj(waivers) && isObj(waivers.windows) && waivers.windows.swaps > 0;
      if (asYouGo(s)) rules.push(...someoneNew(s, w));
      else if (pickups) rules.push(`Lose someone? Pick who comes in on waivers.${swaps ? ' Waiver windows let you add/drop someone too.' : ''}`);
      else if (swaps) rules.push(`Waiver windows let you drop one of your ${w.castaways} for someone new.`);
    }
    // C2 part 4c: its own questions, their points added to your team's.
    const asks = draftQuestions(s);
    if (asks.length) {
      const each = asks.some((q) => q.asked !== 'once');
      at(each ? 'each' : 'start');
      // One call at the finale (Outlast's "Who wins?", round e3o: "…added to your team's:" then the question, then "until it starts"
      // read as three rules for one call): one line, its worth, when it opens and closes.
      const one = asks.length === 1 && asks[0].asked === 'once' && asks[0].closes === 'finale' ? asks[0] : null;
      if (one) rules.push(`${questionRule(one, w, false, s.ask)} Its points go on your team's total; change it until ${finaleWhen([one], w)} ${Number.isInteger(one.early) ? 'start' : 'starts'}. Nobody sees anyone's until then.`);
      else {
        rules.push(`Answer ${say(asks.length)} ${asks.length === 1 ? 'question' : 'questions'} too${each ? '' : ' before it starts'}, their points added to your team's:`);
        for (const q of asks) rules.push(questionRule(q, w, each, s.ask));
        rules.push(each ? `Change an answer until its ${w.part} starts. Nobody sees them until then.` : `Change your answers until ${untilWords(asks, w)}. Nobody sees them until then.`);
      }
    }
    // A11 part 5: teams of players; C2 part 4b: said first when they're knocked out or race, whose rules say who wins.
    at('win');
    const teamsOut = !!teamParts(s) && !!knockoutParts(s);
    const teams = teamRules(s, w, !!matchupParts(s) || !!weekParts(s) || teamsOut);
    if (teamsOut) rules.push(...teams);
    // A11 part 1: players knocked out, and a race.
    rules.push(...knockoutRules(s, w));
    // A11 part 5b: a handicap.
    rules.push(...handicapRules(s, w));
    if (!teamsOut) rules.push(...teams);
    // A11 part 4: head to head, with playoffs.
    rules.push(...matchupRules(s, w));
    // L4 part 1b: a sport's categories, head to head or roto.
    rules.push(...categoryRules(s, w));
    // C5: weeks won.
    rules.push(...weekRules(s, w));
    // B5b: a draft's points total says who wins, as a pool's and a sheet's do.
    if (s.rank.by === 'total' && !isObj(s.rank.race) && !teamParts(s) && !knockoutParts(s) && !matchupParts(s) && !weekParts(s) && !categoryParts(s)) {
      rules.push('Most points wins.');
      // An Outlast's tie-break (rankKey, the user's 2026-12-11).
      if (s.score.by === 'place') rules.push(`Level on points, whoever's best ${w.castaway} ${s.score.reverse === true ? 'went home earliest' : 'lasted longest'} is ahead; level on that too, you share the place.`);
    }
  } else if (by === 'pick' && momentsPick(s)) {
    at('each');
    // C5: a pick each episode, one or several, scored by what they do in it.
    const n = s.get.each;
    rules.push(`No draft. Before each ${w.part}, pick ${n === 1 ? `one ${w.castaway}` : `${say(n)} ${w.castaways}`} still in: ${n === 1 ? 'they score' : 'each scores'} what they do in it.`);
    rules.push(...countRules(s.score, w, cardOf(s)));
    rules.push(...newMomentsRule(s, w));
    rules.push(...timesRules(s.score, w));
    // A14 part 5: the top scorer's twist.
    rules.push(...twistRules(s, w));
    if (s.get.repeat === 'never') rules.push(`You can't pick the same ${w.castaway} twice, all season.`);
    else if (s.get.repeat === 'cycle') rules.push(`You can't pick the same ${w.castaway} again until you've used everyone still in, and never two ${w.parts} in a row.`);
    else rules.push(`Pick anyone still in, every ${w.part}: the same ${n === 1 ? w.castaway : w.castaways} as last time too.`);
    rules.push(lockRule('Picks', s, w));
    at('win');
    rules.push(...handicapRules(s, w));
    rules.push(...teamRules(s, w, !!matchupParts(s) || !!weekParts(s)));
    rules.push(...matchupRules(s, w));
    rules.push(...weekRules(s, w));
    if (!teamParts(s) && !matchupParts(s) && !weekParts(s)) rules.push('Most points wins.');
  } else if (by === 'pick') {
    at('each');
    const ways = poolWays(s);
    rules.push(s.score.means === 'scores'
      ? `No draft. Before each ${w.part}, pick one ${w.castaway} you think scores in it.`
      : ways ? `No draft. Before each ${w.part}, pick one ${w.castaway} you think won't be ${waysWord(ways, w)}.` : `No draft. Before each ${w.part}, pick one ${w.castaway} you think stays in.`);
    if (ways) rules.push(`Only being ${waysWord(ways, w)} counts against you: if your pick leaves any other way, you're still right.`);
    // A10 part 2: a second pick, lives, a buyback, mulligans, last one standing.
    const second = secondPickOf(s);
    if (second) {
      rules.push(second.fallback === 'counts'
        ? `Pick a second ${w.castaway} beside the first: it counts the same way.`
        : `You can pick a second ${w.castaway} beside the first. It counts on ${article(w.part)} ${w.part} two or more ${ways ? `are ${waysWord(ways, w)}` : 'go home'}; on one where only one ${ways ? 'is' : 'goes'}, it doesn't count, either way.`);
    }
    // C2 part 4b: a pool ranked by its points, or head to head on them, counts a right pick's points and no streak.
    const points = poolByPoints(s);
    rules.push(points
      ? `Right: you score ${isNum(s.score.points) && s.score.points !== 1 ? pointsWord(s.score.points) : 'a point'}. Wrong${guesses(s) ? '' : ', or no pick'}: nothing.`
      : `Right: your streak grows. Wrong${guesses(s) ? '' : ', or no pick'}: it resets. Your best streak still counts.`);
    at('odd');
    rules.push(...finaleRule(s, w));
    at('each');
    rules.push(...poolRules(s, w));
    // A11 part 2: a pick that never repeats, and what a night with nobody left to pick does.
    const never = poolOf(s).never;
    if (never) {
      rules.push(`You can't pick the same ${w.castaway} twice, all season.`);
      rules.push(never.fallback === 'skip'
        ? `Once you've picked everyone still in, ${article(w.part)} ${w.part} you've nobody left to pick doesn't count for you, either way.`
        : `Once you've picked everyone still in, you've nobody left to pick: that counts as a missed pick.`);
    } else if (s.get.repeat === 'any') rules.push(`Pick anyone still in, every ${w.part}: the same ${w.castaway} as last time too.`);
    else rules.push(`You can't pick the same ${w.castaway} again until you've used everyone still in, and never two ${w.parts} in a row.`);
    at('win');
    if (points) {
      // Its handicap, its teams and head to head say themselves (and who wins, when they decide it).
      rules.push(...handicapRules(s, w));
      rules.push(...teamRules(s, w, !!matchupParts(s) || !!weekParts(s)));
      rules.push(...matchupRules(s, w));
      // C5: weeks won.
      rules.push(...weekRules(s, w));
      if (!teamParts(s) && !matchupParts(s) && !weekParts(s)) rules.push('Most points wins.');
    } else rules.push(s.rank.by === 'standing'
      ? `Last one standing wins: whoever's still in, then whoever went out last. ${s.rank.level === 'made' ? "Level on that, the most right picks wins; level again, whoever's picks scored the most on the show." : 'Ties go to the most points.'}`
      : 'Longest streak wins; ties go to the most right picks.');
    // A11 part 2: last one standing's end (the default, all out by points, is the line above's "Ties go to the most points").
    const { oneLeft, allOut } = poolOf(s);
    at('odd');
    if (oneLeft === 'ends') rules.push(`Once one of you is left, or none, it's over: nobody picks after that ${w.part}.`);
    if (allOut === 'share') rules.push(`If everyone still in goes out the same ${w.part}, you're all out and share the win, whatever your points.`);
    if (allOut === 'back') rules.push(`If everyone still in goes out the same ${w.part}, you're all back in for the next, with the lives you had.`);
  } else if (s.score.by === 'answers' && callsAsk(s.ask)) {
    at('each');
    rules.push('No draft, no team. Before each show starts, make two calls about what will happen in it.');
    rules.push('The couch says what happened as it watches: two of you agreeing settles a call.');
    rules.push('Change your calls until it starts. Nobody sees them until then.');
    at('win');
    rules.push(`Most right calls ${byEnd(s, w)} wins.`);
  } else if (by === 'card') {
    at('each');
    rules.push('No draft, no team. Every show you get a new bingo card: nine things that might happen.');
    rules.push('Tick a square when it happens. Three in a row, down or across makes a line.');
    rules.push('A square counts once the couch agrees it happened: two of you ticking it, or saying so, settles it.');
    at('win');
    rules.push(isNum(s.score.points) && s.score.points !== 1 ? `Each line is worth ${pointsWord(s.score.points)}. Most points ${byEnd(s, w)} wins.` : `Most lines ${byEnd(s, w)} wins.`);
  } else if (by === 'squares') {
    // Taking squares and the draw before it starts; then each pay; its last line who wins.
    const sq = squaresRules(s, w);
    rules.push(...sq.slice(0, 2));
    at('each');
    rules.push(...sq.slice(2, -1));
    at('win');
    if (sq.length > 2) rules.push(sq[sq.length - 1]);
  }
  if (s.score.by === 'answers' && !callsAsk(s.ask)) {
    const each = s.ask.some((q) => q.asked !== 'once');
    // A game of one part (a tournament's bracket) changes until that one starts: "the", never "its" (lane 6 part 27).
    const its = (isNum(s.span.from) && s.span.to === s.span.from) || w.total === 1 ? 'the' : 'its';
    // C6 part 2: a ticket is built from the questions, not one of them (its rule says so).
    // C7: each line of the card a question, the card said first.
    const card = cardOf(s);
    const asked = s.ask.filter((q) => !isTicket(q)).reduce((n, q) => n + questionLines(q, s), 0);
    at(each ? 'each' : 'start');
    // A bracket alone is filled in, not answered (lane 6 part 27).
    const bracketOnly = s.ask.length === 1 && s.ask[0].answer === 'bracket';
    const sees = onlySee(s.ask);
    // A ballot says what shows, when it shuts and who wins in its own lines.
    const ballot = s.ask.every(isBallot) && s.ask.length > 0;
    if (s.ask.some(isFilms)) {
      const q = s.ask.find(isFilms);
      rules.push(`Everybody's dealt some of what's nominated, the same number each and up to eight. Nobody picks anything.`);
      rules.push(`${cap(pointsWord(q.points))} for every award one of yours wins, whether it's for the whole thing or for somebody in it, and the most wins.`);
      rules.push("They're dealt so that nobody's are much likelier to win than anybody else's. With more than two of you, the biggest can be in more than one hand.");
      rules.push("Anybody can press Deal, and if nobody has, it's dealt as the show starts. Whoever comes after that is given theirs too, and once the show's on only what's read out after they came counts for them.");
      rules.push('If two win one award, both count.');
      rules.push('Level at the end? The last award that told you apart settles it.');
    } else if (s.ask.some(isBallot)) {
      const q = s.ask.find(isBallot);
      rules.push(longShots(q) ? 'Pick who wins each award. A right one is worth 1 to 10 points, and long shots are worth more.' : `Pick who wins each award. ${cap(pointsWord(q.points))} for each one right, whoever it is, and the most right wins.`);
      rules.push(`Any number of picks is fine. Once you've made one, the awards you leave ${q.left === 'favorite' ? 'go to their favorites' : 'are guessed for you'}, and you can change any of it until the show starts.`);
      rules.push("You see who your friends picked for an award once you've picked it yourself, and all of it once the show starts.");
      rules.push('If two people win one award, both are right.');
      rules.push('Level at the end? The last award that told you apart settles it. The same picks all the way share the win.');
    } else if (sees) {
      const q = s.ask[0];
      rules.push(`${teamParts(s) ? 'No draft.' : 'No draft, no team.'} Say yes or no to ${say(SEES)} things that might happen in ${its === 'the' ? 'the' : 'each'} ${w.part}, the same for everyone. ${cap(pointsWord(q.points))} for each one right.`);
      if (q.book) rules.push(`They can come out of the book, so they can give away what's ahead.`);
    } else rules.push(`${teamParts(s) ? 'No draft.' : 'No draft, no team.'} ${bracketOnly ? 'Fill in a bracket' : `Answer ${say(asked)} ${asked === 1 ? 'question' : 'questions'}`}${each ? '' : ` before ${askWhen(s.ask, w)}`}:`);
    if (card && card.of.length && Number.isInteger(card.each) && s.ask.some(isCardQuestion)) rules.push(cardSentence(card, w), ...hostRules(card, w));
    const bank = bankOf(s);
    for (const q of sees ? [] : s.ask) {
      at(each && q.asked !== 'once' ? 'each' : 'start');
      rules.push(questionRule(q, w, each, s.ask, bank, s));
    }
    at(each ? 'each' : 'start');
    // A9's parlays.
    for (const p of parlaysOf(s.score)) {
      const legs = p.of.map((id) => s.ask.find((q) => q.id === id)).filter(Boolean);
      const times = { 2: 'double', 3: 'triple', 4: 'quadruple' }[p.times] || `${p.times} times`;
      rules.push(`A parlay: right on ${listOf(legs.map((q) => `"${askOf(q)}"`))} together, and your points on them are ${times}.${legs.some((q) => q.share === 'split') ? " On a split pot, it's your share that is." : ''}${legs.some((q) => q.wager !== undefined) ? ' A stake you win on them is too.' : ''}`);
    }
    // C6: a bank, every stake drawn from it.
    if (bank) at('start');
    // Round e3b: with bonus bets or a limit an episode, its rules one line each (bankRules); else its one line, as it was.
    if (bank && (bank.bonus || bank.most !== null)) rules.push(...bankRules(bank, w.part));
    else if (bank) rules.push(`Everyone starts with a bank of ${pointsWord(bank.start)}, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled.${bank.out ? " Run out and you're out." : ' Run out and you can still answer, with nothing to stake.'}`);
    at(each ? 'each' : 'start');
    // L3 part 2f part 2: a question about each game locks game by game.
    // Picks asked `shown: 'picked'` (every sports pick game's since 2026-12-19: "Don't hide picks until kickoff") show as they're made.
    const shownAsMade = s.ask.length > 0 && s.ask.every((q) => q.shown === 'picked');
    if (s.ask.some((q) => q.each === 'game')) rules.push(shownAsMade ? `Change a game's pick until that game starts: each locks on its own. Everyone's picks show as they're made.` : `Change a game's pick until that game starts: each locks on its own, and everyone's pick for it shows then.`);
    else if (ballot) { /* said above */ } else if (shownAsMade) rules.push(each ? `Change an answer until ${its} ${w.part} starts. Everyone's answers show as they're made.` : `Change your answers until ${untilWords(s.ask, w)}. Everyone's answers show as they're made.`);
    else rules.push(each ? `Change an answer until ${its} ${w.part} starts. Nobody sees them until then.` : `Change your answers until ${untilWords(s.ask, w)}. Nobody sees them until then.`);
    // A11 part 2b: a race, cuts and lives say who wins; part 4b, head to head.
    const asks = answerParts(s);
    at('win');
    // A11 part 5b: a handicap.
    rules.push(...handicapRules(s, w));
    // A11 part 5: teams of players say who wins themselves, unless head to head does.
    rules.push(...teamRules(s, w, !!(asks && (asks.matchups || asks.weeks))));
    if (asks && asks.matchups) rules.push(...matchupRules(s, w));
    // C5: weeks won.
    else if (asks && asks.weeks) rules.push(...weekRules(s, w));
    else if (asks && (asks.race || asks.cuts.length || asks.lives !== null || asks.broke)) rules.push(...answerKnockoutRules(s, w));
    else if (ballot && !longShots(s.ask[0])) { /* the most right: said first */ } else if (!(asks && asks.teams)) rules.push(s.rank.level === 'lasted' && lastedQuestion(s) ? `Most points wins. Level on points, whoever's ${w.castaways} lasted longest is ahead.` : 'Most points wins.');
  }
  if (guesses(s)) {
    at('each');
    rules.push(forgotRule(s, w));
  }
  // A11 part 4: a draft's head to head, and a game of questions' (part 4b), say themselves (matchupRules); a sports spec's, which
  // the engine doesn't play yet, its name.
  at('win');
  const rank = categoryParts(s) ? null : {
    matchups: matchupParts(s) ? null : `You play someone head to head each ${w.part}: the most points wins it.`,
  }[s.rank.by];
  if (rank) rules.push(rank);
  // A10 part 4b: a team two people share.
  if (seatPeople(s) > 1) {
    at('start');
    rules.push(`Sharing a team: up to ${say(seatPeople(s))} of you can hold one ${by === 'pick' ? 'place' : 'team'}, joining by an invite to it. Any of you can make its moves, and the last one made counts. It's one ${by === 'pick' ? 'place' : 'team'} in the game's table.`);
  }
  at('odd');
  // Side bets count only beside a draft (a pool, Weekly Calls and Weekly Bingo never scored them). They went (BACKLOG 607): a game
  // that had some keeps their points, and says so (running.bets: any were made).
  if (isObj(s.extras.bets) && betsFit(s) && w.running && w.running.bets) rules.push('Side bets have ended; any made earlier keep their points.');
  const fin = s.get.by === 'draft' ? finaleIn(s.ask) : null;
  if (fin) {
    rules.push(`Finale predictions: before the finale, name your final three and the winner${fin.from === 'own' ? ' from your own team' : ''}. ${cap(pointsWord(fin.top3))} for each of the three you get, ${pointsWord(fin.winner)} for the winner.`);
  }
  if (!isObj(s.span.from) && s.span.from > 1) rules.push(`Scoring starts at ${w.Part} ${s.span.from}; the ${w.parts} before it are history.`);
  if (isObj(s.span.from)) {
    const name = phaseWord(s.span.from.phase, w);
    const at = spanStart(s.span);
    rules.push(at === null
      ? `It starts when ${name} starts: nothing before then scores.`
      : `It starts with ${name}, at ${w.Part} ${at}: the ${w.parts} before it are history.`);
  }
  // A12 part 1: an end at a phase, known once that phase's start is.
  const endPhase = spanEndPhase(s.span);
  const end = spanEnd(s.span);
  if (endPhase) {
    const name = phaseWord(endPhase, w);
    rules.push(end === null ? `It ends when ${name} starts: nothing from then on scores, and the table there is final.` : `It ends with ${w.Part} ${end}, before ${name}: nothing after it scores, and the table there is final.`);
  } else if (end !== null && !(Array.isArray(s.ask) && s.ask.some(isBallot))) rules.push(end === spanStart(s.span) ? `It's one ${w.part}: ${w.Part} ${end}, then it's over.` : `It ends with ${w.Part} ${end}: nothing after it scores, and the table there is final.`);
  return tagRules(rules, marks);
}

// Settings Round 4: Start a game's and Manage this game's words for when a replacement comes (settings-r4-spec.md, the glossary).
const REPLACE_WORDS = { always: 'Whenever one goes home', whenShort: 'When your team is short', windows: 'In set windows', never: 'No replacements' };
const JOIN_WORDS = { open: 'Anyone on the couch', ask: 'They ask first', locked: 'Nobody new' };

/** The details nobody asked about: what each is, and whether it's what we'd recommend (the preset's, or the defaults). */
function detailsOf(s, w) {
  const base = fullSpec({ ...s, extras: undefined });
  const rec = (k) => sameValue(s.extras[k], base.extras[k]);
  const out = [];
  const e = s.extras;
  if (isObj(e.draft)) {
    const d = e.draft;
    // (Where what was paid holds there's no draft to set: everybody picks their own, any time before it starts.)
    if (!paidOf(s)) out.push({ id: 'draft', label: 'The draft', recommended: rec('draft'), value: [
      s.get.order === 'draw' ? `At random, out of ${s.get.own === 'shared' ? 'a hat each' : 'one hat'}` : s.get.order === 'auction' ? 'An auction: sealed bids, settled at once' : s.get.own === 'shared' ? 'In private, revealed at once' : 'Snake: everyone takes turns',
      d.timer ? `A clock on each pick: ${d.timer / 60} min; someone away: ${d.away === 'queue' ? 'use their list' : 'wait for them'}` : 'No clock on a pick',
      d.at ? `at ${d.at}` : 'no time set',
      // A12 part 1: a draft that opens at its game's start.
      ...(d.opens === 'start' ? [`opens once the ${w.part} before it is in`] : []),
    ].join(' · ') });
  }
  const sharedJoin = s.get.by !== 'draft' || s.get.own === 'shared';
  // Frozen (Freeze rules and joining) closes joining whatever Who can join says (GhostLogic.allowed), and leaves that as it was for after.
  const join = own(JOIN_WORDS, e.join) || JOIN_WORDS[sharedJoin ? 'open' : 'ask'];
  out.push({ id: 'join', label: 'Who can join', recommended: e.join === null, value: e.lockedDown ? "Nobody new while it's frozen" : join });
  if (isObj(e.waivers) && isObj(e.waivers.windows)) {
    const win = e.waivers.windows;
    const often = asYouGo(s) ? swapsAsYouGo(s) : null;
    // Step 2.5: waivers every game day (claims each morning, the window's swaps the week's). The words are 4.0's to finish.
    const windows = asYouGo(s) ? (often ? `${often.of === 1 ? 'one swap' : `${often.of} swaps`}${often.once ? ' then' : ` every ${often.every === 1 ? w.part : `${often.every} ${w.parts}`}`}` : 'no swaps')
      : win.schedule === 'manual' ? (win.swaps > 0 ? 'windows when you open one' : 'no windows unless you open one')
      : e.waivers.daily === true ? `claims clear each game day's morning, free agents until its last game${win.swaps ? `, ${win.swaps === 1 ? 'one swap' : `${win.swaps} swaps`} a ${w.part}` : ''}`
      : `a window ${win.schedule === 'everyEpisode' ? `after every ${w.part}` : `every ${win.every} ${w.parts}`}${win.swaps ? `, ${win.swaps === 1 ? 'one swap' : `${win.swaps} swaps`}` : ''}`;
    // As you go, waiting for a phase: "At the merge, everybody who's out, then when your team is short". (A sport's waivers never wait for one.)
    const till = fillsAt(s), then = e.waivers.replace !== 'never' ? own(REPLACE_WORDS, e.waivers.replace) : null;
    const from = till ? `${tillWords(till, w).at}, everybody who’s out${then ? ', then ' : ''}` : '';
    // C4: whom a shared replacement or swap brings in.
    const moves = sharedMoves(s);
    out.push({ id: 'waivers', label: 'Replacing people who leave', recommended: rec('waivers'), value: `${from}${from ? (then || '').replace(/^./, (c) => c.toLowerCase()) : own(REPLACE_WORDS, e.waivers.replace) || 'Replacements as set'} · ${windows}${moves ? ` ·${sharedMovesPhrase(moves, s).slice(1)}` : ''}` });
  }
  // Side bets went (BACKLOG 607): only a game that had them says so (their points kept); none is offered them.
  if (betsFit(s) && isObj(e.bets) && w.running && w.running.bets) out.push({ id: 'bets', label: 'Side bets', recommended: true, value: 'Ended; any made earlier keep their points' });
  if (s.get.by === 'draft') {
    // Its finale predictions, the first of its questions (C2 part 4c: its own after them, said in How it works).
    const f = finaleIn(s.ask);
    const presetAsk = presetOf(s) ? presetOf(s).ask : [];
    out.push({ id: 'finale', label: 'Finale predictions', recommended: sameValue(f ? s.ask.slice(0, 2) : [], presetAsk), value: f ? `Top 3: ${pointsWord(f.top3)} each, the winner: ${pointsWord(f.winner)}${f.from === 'own' ? ', from your own team' : ''}` : 'Off' });
  }
  if (s.get.by === 'pick') out.push({ id: 'calls', label: 'Who goes home?', recommended: rec('calls'), value: e.calls ? `A call every ${w.part}, beside the pick` : 'Off' });
  if (guessFits(s)) out.push({ id: 'forgot', label: 'If somebody forgets', recommended: rec('forgot'), value: guesses(s) ? `We guess for them once the ${w.part} starts` : 'Nothing goes in' });
  // (Starters shown or hidden went in Settings Round 4: the app hides others' lineups until the lock whatever extras.hideStarters says.)
  out.push({ id: 'lockedDown', label: 'Freeze rules and joining', recommended: rec('lockedDown'), value: e.lockedDown ? 'Frozen: nobody new, and the rules stay as they are' : 'Off' });
  // A10 part 4b: a team two people share (never beside a call or a bingo card: each person's own).
  if (!(s.score.by === 'lines' || callsAsk(s.ask) || e.calls === true)) {
    const people = seatPeople(s);
    out.push({ id: 'seats', label: 'Sharing a team', recommended: people === 1, value: people > 1 ? `Up to ${say(people)} a team` : 'One each' });
  }
  return out;
}

const OVERALL_WORDS = {
  points: "Overall, each stage's points add up.",
  pointsNotWins: "Overall, it's points, not wins: what you score in each stage adds up.",
  places: 'Overall, each stage you finish scores by your place',
  wins: 'Overall, the most stages won wins (ties all win a stage); level on that, by your places, then your points.',
};
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
/** ": 4 for first, 3 for second ..." for the overall by places: its points, else one for each of you below you, plus one. */
function placesWords(o) {
  if (Array.isArray(o.places) && o.places.length) return `: ${listOf(o.places.map((p, i) => `${p} for ${NTH[i]}`))}, nothing below that.`;
  return ': one point for each of you below you, plus one.';
}
/**
 * A game in stages in words (A12 part 1): "A game in two stages for Survivor 51: Before the merge, a Weekly Lineup ...; then
 * After the merge, an Outlast .... Overall, each stage's points add up.", How it works the overall then each stage's sentence and
 * rules, the details its own (who can join, the freeze).
 */
function describeStages(s, ctx) {
  const w = wordsOf(ctx);
  const stages = s.stages.filter((x) => isObj(x) && isObj(x.game));
  // A12 part 2b: a stage the one before's 'next-stage' fallback starts begins once there are no more groups (and on its own kinds'
  // change, when it has any: whichever comes first); the stage with the fallback runs until then.
  const noGroups = `once there are no more ${w.group}s`;
  // A12 part 3: a side stage opens each time the groups last, beside the game's own stages.
  const mains = mainCount(stages);
  const heldWords = (side) => `${say(side.held)} ${side.held === 1 ? w.part : w.parts}`;
  const fromWords = (st, i) => {
    const side = stageSide(st);
    if (side) return `each time the ${w.group}s hold ${heldWords(side)}, until they change`;
    const on = stageOn(st);
    if (!on) return null;
    if (!fallsTo(stages, i)) return onWords(on);
    return on.change.length ? `${onWords(on)}, or ${noGroups}` : noGroups;
  };
  // A12 part 4b: a stage on another season said in its season's words (ctx.seasons), and named there.
  const seasonOf = (st) => {
    const sn = stageSeason(st);
    if (!sn) return null;
    const c = isObj(ctx) && isObj(ctx.seasons) ? ctx.seasons[seasonKey(sn)] : undefined;
    return { ctx: isObj(c) ? c : {}, label: isObj(c) && c.show ? c.show : `season ${sn.number} of ${sn.show}` };
  };
  const each = stages.map((st, i) => {
    const next = stages[i + 1];
    const nextOn = next ? stageOn(next) : null;
    const until = !nextOn ? false : !fallsTo(stages, i + 1) ? true : nextOn.change.length ? `until the format changes, or there are no more ${w.group}s` : `until there are no more ${w.group}s`;
    const there = seasonOf(st);
    const d = describeSpec(st.game, { ...(there ? there.ctx : isObj(ctx) ? ctx : {}), show: null, fromChange: fromWords(st, i), untilChange: until, stage: true });
    return { label: st.name || `Stage ${i + 1}`, on: there ? there.label : null, d, sentence: d.sentence.replace(/^An? /, (m) => m.toLowerCase()).replace(/\.$/, '') };
  });
  const parts = [{ text: `A game in ${say(stages.length)} stages`, at: 'preset' }];
  const others = [...new Set(each.map((x) => x.on).filter(Boolean))];
  if (w.show) parts.push({ text: ` for ${[w.show, ...others].join(' and ')}`, at: 'about' });
  parts.push({ text: ': ', at: null });
  each.forEach((x, i) => parts.push({ text: `${!i ? '' : i < mains ? '; then ' : i === mains ? `; and beside ${mains > 1 ? 'them' : 'it'}, ` : '; and '}${x.label}${x.on ? ` on ${x.on}` : ''}, ${x.sentence}`, at: 'span' }));
  const o = isObj(s.overall) ? s.overall : { by: 'points' };
  // BACKLOG 84 (the user's decision, 2026-11-14): a game in head-to-head stages should go by places; until the runtime connects an
  // overall by places, one by points says plainly it's points, beside stages that say most wins wins. Words through impeccable clarify.
  const h2h = stages.some((st) => isObj(st.game.rank) && (st.game.rank.by === 'matchups' || st.game.rank.by === 'categories'));
  const overall = o.by === 'places' ? `${OVERALL_WORDS.places}${placesWords(o)}` : o.by !== 'wins' && h2h ? OVERALL_WORDS.pointsNotWins : OVERALL_WORDS[o.by] || OVERALL_WORDS.points;
  parts.push({ text: `. ${overall}`, at: 'rank' });
  const rules = [overall];
  if (o.by === 'places' || o.by === 'wins') rules.push("A stage counts once it's over.");
  // A12 part 2: a format change, and how the game takes it.
  const moved = stages.find((st) => stageOn(st));
  const ch = isObj(s.extras) && isObj(s.extras.changes) ? s.extras.changes : { ok: 'auto', unanswered: 'start' };
  if (moved) {
    rules.push("A change of format counts once research is sure of it: from the episode it takes effect, or the next still to play.");
    // A14 part 1: or the players vote on it.
    if (ch.ok === 'vote') rules.push(`You vote on whether a new stage starts: once more than half of you say the same, that's it; else the most votes by its first episode decide, and a tie or no votes ${ch.unanswered === 'start' ? 'starts it anyway' : 'carries the game on as it is'}. Whoever runs the game can still call it off.`);
    else rules.push(ch.ok === 'maker' ? `Whoever runs the game says whether a new stage starts; if nobody does by its first episode, ${ch.unanswered === 'start' ? 'it starts anyway' : 'the game carries on as it is'}.` : 'The new stage starts by itself; whoever runs the game can call it off.');
  }
  // A12 part 3: a side stage, when it opens and closes.
  stages.forEach((st, i) => {
    const side = stageSide(st);
    if (!side) return;
    const label = each[i].label;
    rules.push(`${label}: once research is sure the ${w.group}s have held ${heldWords(side)} and go on as they are, it opens with the next ${w.part} (a new one each time they last), and plays until research is sure they changed, its points kept; until research is sure, it carries on.`);
    if (ch.ok === 'vote') rules.push(`${label}: you vote on whether it opens: once more than half of you say the same, that's it; else the most votes by its first ${w.part} decide, and a tie or no votes ${ch.unanswered === 'start' ? 'opens it anyway' : "doesn't"}. Whoever runs the game can still call it off.`);
    else rules.push(ch.ok === 'maker' ? `${label}: whoever runs the game says whether it opens; if nobody does by its first ${w.part}, ${ch.unanswered === 'start' ? 'it opens anyway' : "it doesn't"}.` : `${label}: it opens by itself; whoever runs the game can call it off.`);
  });
  // A12 part 4a: a stage alongside the game's own, at the same time.
  stages.forEach((st, i) => {
    if (i < mains || !stageAlongside(st)) return;
    rules.push(`${each[i].label}: it plays at the same time as ${mains > 1 ? "the game's own stages" : each[0].label}, its points counting in the overall with ${mains > 1 ? 'theirs' : `${each[0].label}'s`}.`);
  });
  // A12 part 2b: where a 'next-stage' fallback ends its stage.
  stages.forEach((st, i) => {
    if (!nextStageAts(st.game).length || !stages[i + 1]) return;
    rules.push(`${each[i].label}: once research is sure nobody is in a ${w.group} going into ${article(w.part)} ${w.part}, it ends and ${each[i + 1].label} starts; until it's sure, ${article(w.part)} ${w.part} it can't play doesn't count.`);
  });
  // A12 part 4b: a stage on another season counts its own episodes, and the game ends with its own stages wherever they play.
  if (others.length) rules.push(`A stage on ${others.join(' or ')} plays that season's episodes, each counted as you've seen them there; the game ends once its own stages are over, wherever they play.`);
  // B5b: the overall's lines are how you win, how stages change the odd cases; each stage's own rules keep their parts.
  const ruleAt = rules.map((_, i) => (i === 0 ? 'win' : 'odd'));
  each.forEach((x) => {
    rules.push(`${x.label}${x.on ? ` (${x.on})` : ''}: ${x.d.sentence}`, ...x.d.rules.map((r) => `${x.label}: ${r}`));
    ruleAt.push('start', ...x.d.rules.map((_, i) => (Array.isArray(x.d.ruleAt) && x.d.ruleAt[i]) || 'each'));
  });
  // A14 part 1: the players vote on each stage a change (or a grouping that lasts) would start.
  if (ch.ok === 'vote' && (moved || stages.some((st) => stageSide(st)))) parts.push({ text: `${/\.$/.test(overall) ? '' : '.'} You vote on each new stage.`, at: 'extras' });
  const e = isObj(s.extras) ? s.extras : {};
  const details = [
    { id: 'join', label: 'Who can join', recommended: e.join === null, value: e.lockedDown ? "Nobody new while it's frozen" : own(JOIN_WORDS, e.join) || JOIN_WORDS.open },
    { id: 'lockedDown', label: 'Freeze rules and joining', recommended: e.lockedDown !== true, value: e.lockedDown ? 'Frozen: nobody new, and the rules stay as they are' : 'Off' },
  ];
  return { name: null, sentence: parts.map((p) => p.text).join(''), parts, rules, ruleAt: ruleAt.length === rules.length ? ruleAt : null, details, short: stagesShort(s, ctx) };
}

// ---------- the short form (G4: Randomize's "easy to read at a glance") ----------
// A game in a title and one line, for a roll's card and anywhere a game is shown small: "Weekly Lineup" / "Episodes 7–9 · Draft 5,
// start 3 · Captain scores double". The line's chips in order: when it plays, what you do, then what makes it different (its twists,
// then how you win when that isn't the game's own), as many as fit SHORT_LINE; when and what you do always stay. The sentence and
// How it works say the rest, a tap away. The words are a screen's (U0, through impeccable).
const SHORT_TITLE = 28;
const SHORT_LINE = 60;
/** "Won the Immunity challenge" -> "won the Immunity challenge" (an initialism stays). */
const lowerFirst = (t) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t || '');
/** Text within `max`, cut with an ellipsis. */
const capTo = (t, max) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);
const timesShort = (x) => ({ 2: 'double', 3: 'triple', 0.5: 'half', 1.5: '×1½' })[x] || `×${x}`;

/** When a game plays, as a chip: "Episode 7", "Episodes 7–9", "Episode 7 on", "All season", "From Merged", "Until Merged". */
function spanShort(span, w) {
  if (!isObj(span)) return null;
  if (span.from === null) return 'From a format change';
  const endPhase = spanEndPhase(span);
  if (endPhase) return `${span.from === 1 || isObj(span.from) ? '' : `${w.Part} ${span.from} `}until ${phaseWord(endPhase, w)}`.replace(/^u/, 'U');
  if (isObj(span.from)) return `From ${phaseWord(span.from.phase, w)}${span.to === null ? '' : ` to ${w.Part} ${span.to}`}`;
  if (span.to === null) return span.from === 1 ? 'All season' : `From ${w.Part} ${span.from}`;
  return span.to === span.from ? `${w.Part} ${span.from}` : `${w.Parts} ${span.from}–${span.to}`;
}

/** What you do, as a chip: "Draft 3", "Draft 5, start 3", "Pick 1 to stay in", "3 questions". */
function holdShort(s, w) {
  const g = s.get || {};
  const each = isNum(g.each) ? g.each : null;
  if (g.by === 'draft') {
    // A draft still being made (no size yet) says what it is without one.
    if (each !== null && paidOf(s)) return `${each} ${w.castaways} for $${budgetParts(s).total}`;
    const how = each === null ? (g.order === 'draw' ? 'From a hat' : g.order === 'auction' ? 'Bid' : 'Draft') : g.order === 'draw' ? `${each} from a hat` : g.order === 'auction' ? `Bid for ${each}` : `Draft ${each}`;
    const c = s.count || {};
    if (isNum(c.start)) return `${how}, start ${c.start}`;
    if (isNum(c.best)) return wholeTeam(s) ? `${how}, all count` : `${how}, best ${c.best} count`;
    return how;
  }
  if (g.by === 'pick' && poolWays(s)) return `Pick 1 who isn't ${waysWord(poolWays(s), w)}`;
  if (g.by === 'pick') return s.score && s.score.by === 'survive' ? 'Pick 1 to stay in' : `Pick ${each || 1} to score`;
  if (g.by === 'card') return `New card each ${w.part}`;
  if (g.by === 'squares') return 'Squares';
  const asks = Array.isArray(s.ask) ? s.ask.filter(isObj) : [];
  if (asks.some((q) => q.answer === 'calls')) return '2 calls';
  // Lane 6 part 27: a bracket alone is said as what you do ("Pick every round"), never "1 question".
  if (asks.length === 1 && asks[0].answer === 'bracket') return 'Pick every round';
  // A question naming a few people (Pick a few) is said as what you do too: "Pick 3".
  if (asks.length === 1 && NAMES.includes(asks[0].answer) && isInt(asks[0].pick, 2) && !asks[0].each) return `Pick ${asks[0].pick}`;
  if (asks.some(isFilms)) return 'Get dealt yours';
  if (asks.some(isBallot)) return 'Every award';
  if (onlySee(asks)) return `${SEES} questions`;
  return !asks.length ? 'Questions' : asks.length === 1 ? '1 question' : `${asks.length} questions`;
}

/**
 * G3 part 3b: who a pool of some teams' or positions' players picks from, in words: "forwards only", "Los Angeles Lakers players
 * only", "Arsenal forwards only" (the page's names: ctx.teamList, ctx.positions; a team it hasn't named, "one team's"). `chip`:
 * as a chip, its first letter up.
 */
function poolPhrase(s, w, chip) {
  const f = poolFilter(s);
  if (!f) return null;
  const known = f.teams ? f.teams.map((t) => w.teams.get(t)).filter(Boolean) : [];
  const teams = !f.teams ? null : known.length === f.teams.length ? listOf(known) : f.teams.length === 1 ? "one team's" : `${say(f.teams.length)} teams'`;
  // Past four positions the list is nearly everyone's, and read as a code ("two teams' PG, SG, G, SF, PF, F and C only": the live test of
  // 12-22): their players.
  const groups = f.positions ? listOf(f.positions.map((p) => String(w.positions.get(p) || p).toLowerCase())) : null;
  const positions = groups && groups.split(/, | and /).length <= 4 ? groups : null;
  // Cast properties (chunk 4): a property's values ("Interior only").
  const props = f.props ? listOf(Object.values(f.props).flat()) : null;
  const text = `${[teams, positions || props || w.castaways].filter(Boolean).join(' ')} only`;
  return chip ? text.replace(/^./, (c) => c.toUpperCase()) : text;
}

/** What makes a game different, as chips in the order they're shown: its twists, then how it's won when that isn't the game's own. */
function twistShorts(s, w) {
  const out = [];
  const sc = s.score || {};
  const g = s.get || {};
  const rank = s.rank || {};
  const asks = Array.isArray(s.ask) ? s.ask.filter(isObj) : [];
  if (isObj(sc.captain) && isNum(sc.captain.times)) out.push(`Captain scores ${timesShort(sc.captain.times)}`);
  for (const t of Array.isArray(sc.times) ? sc.times.filter(isObj) : []) out.push(t.finale ? `Finale counts ${timesShort(t.times)}` : isNum(t.episode) ? `${w.Part} ${t.episode} counts ${timesShort(t.times)}` : `Some ${w.parts} count ${timesShort(t.times)}`);
  if (sc.reverse && !(g.by === 'draft' && sc.by === 'place')) out.push('First out scores most');
  if (isObj(sc.bounty)) out.push('Bounties');
  const roles = rolesOf(s);
  if (roles) out.push(roles.count === 1 ? `A secret ${roles.name}` : `${roles.count} secret ${rolePlural(roles.name)}`);
  if (twistOf(s)) out.push('Top scorer picks a twist');
  if (onlyCard(s)) out.push(`New objectives each ${w.part}`);
  else if (Array.isArray(sc.only)) out.push(`Only ${sc.only.length} moments count`);
  if (isObj(g.groups) && isNum(g.groups.slots)) out.push(g.groups.slots === 1 ? `Plus a ${w.group} slot` : `Plus ${g.groups.slots} ${w.group} slots`);
  if (isObj(g.across)) out.push(`1 from each ${acrossWord(s, w)}`);
  if (needsOf(s)) out.push(`Needs ${needsPhrase(s)}`);
  // G3 part 3b: a pool of some teams' or positions' players.
  if ((g.by === 'draft' || g.by === 'pick') && poolFilter(s)) out.push(poolPhrase(s, w, true));
  if (Array.isArray(sc.multiply) && sc.multiply.length) {
    const m = sc.multiply[0];
    const first = Array.isArray(m.times) ? m.times[0] : m.times;
    out.push(`${m.joined === 'draft' ? 'Draftees' : m.joined === 'swap' ? cap(`${swapNoun(s)}s`) : m.joined === 'pickup' ? 'New people' : 'Replacements'} score ${timesShort(first)}`);
  }
  if (finaleIn(asks)) out.push('Finale picks');
  else if (g.by === 'draft' && asks.length) out.push(asks.length === 1 && typeof asks[0].ask === 'string' && asks[0].ask.trim() ? `Plus ${lowerFirst(asks[0].ask.trim().replace(/\?$/, ''))}` : `Plus ${asks.length} ${asks.length === 1 ? 'question' : 'questions'}`);
  const pool = g.by === 'pick' && sc.by === 'survive' ? poolOf(s) : null;
  if (pool) {
    if (pool.lives) out.push(`${pool.lives} ${pool.lives === 1 ? 'life' : 'lives'}`);
    if (pool.mulligans) out.push(`${pool.mulligans} wrong ${pool.mulligans === 1 ? 'pick' : 'picks'} forgiven`);
    if (pool.second) out.push('2nd pick counts if 2 go');
    if (pool.never) out.push('No repeats');
    if (pool.buyback) out.push('Buyback');
  }
  if (sc.by === 'answers') {
    if (isNum(sc.lives) && rank.by !== 'coop') out.push(`${sc.lives} ${sc.lives === 1 ? 'life' : 'lives'}`);
    const bank = bankOf(s);
    // Round e3b: its bonus bets each episode beside it (a bank of nothing is only its bonus bets).
    if (bank && (bank.start || !bank.bonus)) out.push(`Bank of ${bank.start}`);
    if (bank && bank.bonus) out.push(`${bank.bonus} free each ${w.part}`);
    if (asks.some((q) => q.share === 'split')) out.push('Split the pot');
    if (asks.some((q) => q.share === 'only')) out.push('Only unique answers score');
    if (asks.some((q) => q.rollover)) out.push('Unwon points roll over');
    if (!bank && asks.some((q) => q.wager !== undefined && q.wager !== null)) out.push('Double or nothing');
    for (const p of parlaysOf(sc)) out.push(`Parlay pays ${timesShort(p.times)}`);
    if (asks.some((q) => isBeat(q))) out.push('Beat the bot');
    if (asks.some((q) => isPlayers(q))) out.push('Match the majority');
  }
  const teams = isObj(rank.teams) && isNum(rank.teams.of) ? rank.teams.of : null;
  if (teams) out.push(`In ${teams} teams`);
  return [...winShorts(s, w), ...out];
}

/** How a game is won, as chips, when it isn't the game's own: first among what makes it different (it's a main rule). */
function winShorts(s, w) {
  const out = [];
  const sc = s.score || {};
  const g = s.get || {};
  const rank = s.rank || {};
  const pool = g.by === 'pick' && sc.by === 'survive' ? poolOf(s) : null;
  if (rank.by === 'matchups') out.push(isObj(rank.playoffs) ? 'Head to head, playoffs' : 'Head to head');
  else if (rank.by === 'weeks') out.push(`Most ${w.parts} won`);
  else if (rank.by === 'coop') out.push(`Together, ${isNum(sc.lives) ? `${sc.lives} lives` : 'against the show'}`);
  else if (rank.by === 'standing' && Array.isArray(rank.cut) && rank.cut.length) out.push('Lowest score is cut');
  else if (rank.by === 'standing' && !(pool && pool.lives) && !(sc.by === 'answers' && isNum(sc.lives))) out.push('Last one standing');
  if (isObj(rank.race) && isNum(rank.race.to)) out.push(`First to ${rank.race.to}`);
  if (g.by === 'pick' && sc.by === 'survive' && rank.by === 'total') out.push('Most right picks');
  return out;
}

/** The title: the game's name, or what it is ("Best Ball", "Weekly Picks", "Questions"), within SHORT_TITLE. */
function titleShort(s, name) {
  const g = s.get || {};
  const sc = s.score || {};
  let t = paidOf(s) ? 'Salary Cap' : name;
  if (!t) {
    if (g.by === 'draft') t = sc.by === 'place' ? (sc.reverse ? 'Reverse Outlast' : 'Outlast') : s.count && isNum(s.count.best) ? (sc.by === 'moments' && wholeTeam(s) && g.own !== 'shared' && sc.only === undefined ? 'Fantasy draft' : 'Best Ball') : s.count && isNum(s.count.start) ? 'Weekly Lineup' : 'A draft';
    else if (g.by === 'pick') t = sc.by === 'survive' ? 'Survival Pool' : 'Weekly Picks';
    else if (g.by === 'card') t = 'Weekly Bingo';
    else if (g.by === 'squares') t = 'Squares';
    // Lane 6 part 24: a game of one bracket is a Bracket.
    else t = s.rank && s.rank.by === 'coop' ? 'Co-op' : Array.isArray(s.ask) && s.ask.length === 1 && s.ask[0] && s.ask[0].answer === 'bracket' ? 'Bracket' : Array.isArray(s.ask) && s.ask[0] && s.ask[0].awards === true ? CALLED[s.ask[0].films || 'picks'] || CALLED.picks : 'Predictions';
  } else if (name === 'Outlast' && sc.reverse) t = 'Reverse Outlast';
  return capTo(t, SHORT_TITLE);
}

/** Chips into one line within SHORT_LINE: the first `keep` always (cut to fit if they must), then each that still fits, in order
 *  (one too long is left out, never cut). { line, more }: how many were left out (a screen can say "+1"). */
function lineOf(chips, keep = 2) {
  const sep = ' · ';
  let line = chips.slice(0, keep).filter(Boolean).join(sep);
  line = capTo(line, SHORT_LINE);
  let more = 0;
  for (const c of chips.slice(keep).filter(Boolean)) {
    if (line.length + sep.length + c.length <= SHORT_LINE) line += `${sep}${c}`;
    else more += 1;
  }
  return { line, more };
}

/** A game's short form: { title, line, more }. */
function shortOf(s, w, name) {
  return { title: titleShort(s, name), ...lineOf([spanShort(s.span, w), holdShort(s, w), ...twistShorts(s, w)]) };
}

/** A game in stages' short form: its stages' titles ("Outlast, then Outlast"; "Bingo + Trivia" for one beside), and its first
 *  stage's when, then what each stage is. */
function stagesShort(s, ctx) {
  const w = wordsOf(ctx);
  const stages = s.stages.filter((x) => isObj(x) && isObj(x.game));
  const mains = mainCount(stages);
  const games = stages.map((st) => {
    const g = fullSpec(st.game);
    const d = { ...g, span: isObj(g.span) ? g.span : { from: 1, to: null } };
    return { st, s: d, title: st.name || titleShort(d, null) };
  });
  // The same game again after a change is a redraft: "Outlast, redrafted".
  const again = mains > 1 && games.slice(0, mains).every((x) => titleShort(x.s, null) === titleShort(games[0].s, null));
  const title = again ? `${titleShort(games[0].s, null)}, redrafted` : games.map((x, i) => (i === 0 ? x.title : i < mains ? `then ${x.title}` : `+ ${x.title}`)).join(' ').replace(/ then /g, ', then ');
  const first = games[0];
  const last = games[Math.max(0, mains - 1)];
  const chips = [spanShort({ from: first.s.span.from, to: last.s.span.to === undefined ? null : last.s.span.to }, w), holdShort(first.s, w)];
  games.slice(1).forEach((x, i) => {
    const on = stageOn(x.st);
    const from = isObj(x.s.span.from) ? phaseWord(x.s.span.from.phase, w) : isNum(x.s.span.from) ? `${w.Part} ${x.s.span.from}` : null;
    // A draft is a redraft only after a stage that drafted (G3 part 3: a draft after bingo is the game's first draft).
    const drafts = x.s.get && x.s.get.by === 'draft' && games.slice(0, i + 1).some((y) => y.s.get && y.s.get.by === 'draft');
    const at = on ? (on.again ? 'each big change' : 'a big change') : from;
    // A stage on another season (A12 part 4b) follows on: "Then The Traitors", never a redraft at its Episode 1.
    const elsewhere = !sameSeason(x.st, games[i].st);
    chips.push(i + 1 < mains ? (elsewhere ? `Then ${x.title}` : drafts && at ? `Redraft at ${at}` : `${x.title}${at ? ` from ${at}` : ''}`) : `Plus ${x.title.toLowerCase()}`);
  });
  return { title: capTo(title, SHORT_TITLE), ...lineOf([...chips, ...twistShorts(first.s, w)], 3) };
}

/**
 * The spec in words: its sentence (and its parts), How it works and its details. A spec still being made (no score yet, a
 * part missing) is said as far as it goes: the wizard shows it while the GPT and the person fill it in.
 */
function describeSpec(spec, ctx) {
  const full = fullSpec(spec);
  // A12 part 1: a game in stages, said stage by stage.
  if (Array.isArray(full.stages) && playsAs(full) === 'stages') return describeStages(full, ctx);
  const part = (v, dflt) => (isObj(v) ? v : dflt);
  const s = {
    ...full,
    span: part(full.span, { from: 1, to: null }),
    get: part(full.get, {}),
    score: part(full.score, {}),
    rank: part(full.rank, {}),
    ask: Array.isArray(full.ask) ? full.ask.filter(isObj) : [],
    extras: part(full.extras, {}),
  };
  const w = wordsOf(ctx);
  const parts = sentenceParts(s, w);
  const name = nameOf(s);
  return {
    name,
    sentence: parts.map((p) => p.text).join(''),
    parts,
    ...(() => {
      const rules = rulesOf(s, w);
      return { rules, ruleAt: rules.at };
    })(),
    details: detailsOf(s, w),
    short: shortOf(s, w, name),
    // A stat table too long for the sentence, as rows for a screen to lay out (Every rule).
    table: s.score.by === 'stats' && longTable(s.score, w) ? statTableOf(s.score, w) : null,
  };
}

/** The short form alone (G4's rolls weigh it on every try, before the whole description is needed). */
function shortSpec(spec, ctx) {
  const full = fullSpec(spec);
  if (Array.isArray(full.stages) && playsAs(full) === 'stages') return stagesShort(full, ctx);
  const s = { ...full, span: isObj(full.span) ? full.span : { from: 1, to: null }, get: isObj(full.get) ? full.get : {}, score: isObj(full.score) ? full.score : {}, rank: isObj(full.rank) ? full.rank : {}, ask: Array.isArray(full.ask) ? full.ask.filter(isObj) : [] };
  return shortOf(s, wordsOf(ctx), nameOf(s));
}

module.exports = { describeSpec, shortSpec, lowerFirst, SHORT_TITLE, SHORT_LINE };
