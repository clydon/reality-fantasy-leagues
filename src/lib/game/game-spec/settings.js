// Today's league settings and the game spec, both ways (docs/PLAN-start-a-game-gpt.md step A1):
//
//   specOf(settings)        the spec a league plays, read as state-logic.js reads its settings today (getLeagueType,
//                           rosterSize, WaiverLogic.config, GhostLogic.joinMode, ...). Every league has one.
//   settingsOf(spec)        the settings fields that spec writes (undefined: the field goes), or null when it has problems
//                           or today's engine has no game that plays it (specProblems, specWaitsFor say why). A2 writes
//                           these while classic still reads them.
//   withSpec(settings, spec) the settings with the parts of the game that change written; the rest keep their stored
//                           form.
//   gameOf(settings)        the spec a league plays: its stored settings.game (the game-specs flag), else specOf. What
//                           state-logic.js reads every game setting through (A2).
//
// A spec owns only its own game's fields: an Outlast league's lineup slots and moment points, a draft's pool points,
// another kind's leftovers that defaultState gives every league, stay as they are (dormant: nothing reads them). OUTSIDE
// lists what isn't the game at all: which show and rules it plays (the spec only refers to them), what it has revealed,
// archiving, setup. Pure CommonJS, like ./schema.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ./schema.js */
const {
  SPEC_VERSION, TYPE_PRESETS, REPLACE_RULES, WINDOW_SCHEDULES, WAIVER_FEELS, WAIVER_ORDERS, WAIVER_HOURS, DRAFT_TIMERS,
  MAX_BET_POINTS, ORDER_OF, CALLS, fullSpec, typeOf, playsAs, specProblems, waiversFit, sameValue, spanStart, spanPhase,
  finaleQuestions, finaleIn, draftQuestions, LATE_HOURS, MAX_SEAT_PEOPLE, seatPeople, NEVER, VOCAB, MATCHUP_KEYS, spanEnd, spanEndPhase, OVERALL,
  bankOf, poolFilter,
} = require('./schema.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
/** C2 part 4b: the ranks a pool's settings say (poolRank): last one standing (A10 part 2), its points, head to head; its streak is
 *  the default, said by none. */
const POOL_RANKS = ['standing', 'total', 'matchups', 'weeks'];
/** C5: a pick's repeats as its settings say them (poolRepeat); a pool's default cycles, a pick scored by moments' repeats freely. */
const REPEATS = ['cycle', 'never', 'any'];
/** A sport's locks the settings carry (lockCloses): the day's or week's first start (L3 part 2b), each game's own (L8 part 1). */
const LOCK_CLOSES = ['daily', 'weekly', 'game'];
/** C5: only these moments count and hits counted (scoreOnly, scoreHits), a game scored by moments', each only when it's set. */
function countsOf(st, score, copy) {
  if (Array.isArray(st.scoreOnly) && st.scoreOnly.length) score.only = copy ? clone(st.scoreOnly) : st.scoreOnly;
  // C7: only the card's moments each week.
  else if (st.scoreOnly === 'card') score.only = 'card';
  if (Object.prototype.hasOwnProperty.call(VOCAB['score.hits'], st.scoreHits)) score.hits = st.scoreHits;
}
/** C5: weeks won's tied week (rankTies), only when it's set. */
function tiesOf(st, rank) {
  if (rank.by === 'weeks' && Object.prototype.hasOwnProperty.call(VOCAB['rank.ties'], st.rankTies)) rank.ties = st.rankTies;
  // And what splits two of you level at the end (rankLevel).
  if ((rank.by === 'standing' || rank.by === 'total') && Object.prototype.hasOwnProperty.call(VOCAB['rank.level'], st.rankLevel)) rank.level = st.rankLevel;
}

/** Settings fields that aren't the game: what it's about and how it's run, never what it is. */
const OUTSIDE = [
  'showId', 'showFormat', 'showFormatData', 'leagueRulesetData', 'rulebook', // the show and the rules it refers to
  'seasonRuleChanges', 'adoptedRuleChanges', 'declinedRuleChanges', 'wikiSeason',
  'revealedThroughEpisode', 'setupComplete', 'archivedAt', 'archivedBy', // what it's seen, setting it up, archiving it
  'expectedTeams', 'waiverFit', // the waiver recommendation's own bookkeeping (WaiverLogic.recommendFor, refit)
  'perHolderFrom', // when a game made before the per-holder rule took it (migration 0207, WaiverLogic.perHolderFrom): history
  'bonusCategories', // pre-bets predictions, removed by migrateLeagueState
  'shadowOf', 'shadowFrom', // a local shadow league's source (scripts/dev-test/shadow-leagues.js)
  'ownPace', // how it's run: at each person's own pace (GhostLogic.ownPace; set true, never stored false), not what the game is
  'cutsWait', // how it's run: at each person's own pace, nobody's cut till everybody has watched (state-logic.js, set as it's made; never stored false)
  'lockAtAir', // how it's run: live and strict, everything locks at airtime (GhostLogic.pace; set true, never stored false)
  'startedTogether', // how it's run: at its own pace, made before it aired, so drafted as a live game is (GhostLogic.paceTogether)
  'game', // the spec itself, once A2 stores it
  'stageOf', // where it sits: a stage's own league names its game (B62; change-stages.ts, engine-lab.ts makeStages), not what it plays
  // Release 1 (the user, 2026-12-20: a show's lineup is always full): every show lineup game fills an empty starting slot from the
  // bench, and benchFill is the first episode it does that in (ActiveRosterLogic.benchFill; start-game.ts applyPace for a new game,
  // migration 0487 for one made before), so no week already played moves. History, as perHolderFrom is: not what the game is, and
  // never written by setGame, which drops whatever OWNED field a spec doesn't write.
  'benchFill',
  'about', 'aboutOf', // the game card's sentence from Start a game, and the spec it was written for (start-spec.ts, game-rules.ts)
  'recommended', // the sizes of the gallery base it was started from, kept on games made before December 25, 2026: nothing reads it now
  'askPeople', // the couch's "most of a stat" question: the leaders its plates kept from the first answer (sports/asks.ts)
  'make', // what Make a game chose, for the couch's Again (start-spec.ts; sports/make.ts againOf): the page's own, not the game
];


/** A side bet's points: a whole number from 1 to MAX_BET_POINTS (1 for anything else). */
const clampBet = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_BET_POINTS, Math.max(1, n)) : 1;
};

/**
 * Where it starts and its last episode (endEpisode: null, or one from the start on). A start at an episode is startEpisode
 * (default 1); a start at a phase of the season's rulebook (A3) is startPhase, with startEpisode null while it waits for
 * that phase ({ phase }) and the episode it plays from once that's settled ({ phase, at }). An end at a phase (A12 part 1) is
 * endPhase, with endEpisode the game's last episode once that's settled ({ phase, at }; { phase } while it's unknown).
 */
function spanOf(st) {
  const n = Number(st.startEpisode);
  const at = Number.isInteger(n) && n >= 1 ? n : null;
  const phase = typeof st.startPhase === 'string' && st.startPhase ? st.startPhase : null;
  const from = phase ? (at === null ? { phase } : { phase, at }) : (at === null ? 1 : at);
  const first = phase ? at : from;
  const to = Number(st.endEpisode);
  const endPhase = typeof st.endPhase === 'string' && st.endPhase ? st.endPhase : null;
  if (endPhase) return { from, to: Number.isInteger(to) && to >= 1 ? { phase: endPhase, at: to } : { phase: endPhase } };
  return { from, to: Number.isInteger(to) && to >= (first === null ? 1 : first) ? to : null };
}

// How a league's settings say its waivers, on settings alone (R: the roster size). The one definition: state-logic.js's
// WaiverLogic reads the spec, and its legacyConfig and normalizeWindows are these.
/** The pre-v2 add/drop schedule (settings.swapEvery): every Nth episode, default 3. */
function swapEveryOf(st) {
  const n = Number(st.swapEvery);
  return Number.isInteger(n) && n >= 1 ? n : 3;
}
/** A window schedule as WaiverLogic plays it: a known schedule (else manual), every 2 or more, 0 to R swaps. */
function normalizeWindows(R, w) {
  const most = Math.max(1, R || 1);
  let schedule = WINDOW_SCHEDULES.includes(w && w.schedule) ? w.schedule : 'manual';
  const n = Math.floor(Number(w && w.every));
  if (schedule === 'every' && n === 1) schedule = 'everyEpisode';
  const k = Math.floor(Number(w && w.swaps));
  return { schedule, every: Number.isFinite(n) && n >= 2 ? n : 3, swaps: Number.isFinite(k) ? Math.min(Math.max(k, 0), most) : 1 };
}
/** What the pre-v2 switches (replenishEnabled, tradeEnabled, swapEvery) meant, in v2 terms: { replace, windows }. */
function legacyWaivers(st, lineup) {
  const n = swapEveryOf(st);
  const every = Math.max(2, n);
  return {
    replace: st.replenishEnabled === true ? (lineup ? 'whenShort' : 'always') : 'never',
    windows: st.tradeEnabled === true ? { schedule: n === 1 ? 'everyEpisode' : 'every', every, swaps: 1 } : { schedule: 'manual', every, swaps: 0 },
  };
}
/** C4: settings.waiverOwn as the waivers' `own`, { own } or {} (nothing it can't be: see waiversOf). */
function ownFromSettings(st) {
  if (!isObj(st.waiverOwn)) return {};
  const out = {};
  for (const k of ['replace', 'swap']) {
    const v = st.waiverOwn[k];
    if (v === 'shared' || (v === 'exclusive' && st.ownershipMode !== 'shared')) out[k] = v;
  }
  return Object.keys(out).length ? { own: out } : {};
}

/** A draft's waivers, from its settings (lineup: it has starters; R: its team). The spec's extras.waivers. */
function waiversOf(st, lineup, R) {
  const legacy = legacyWaivers(st, lineup);
  const rule = REPLACE_RULES.includes(st.replaceRule) ? st.replaceRule : legacy.replace;
  const hours = Number(st.waiverProcessHours);
  return {
    feel: WAIVER_FEELS.includes(st.waiverFeel) ? st.waiverFeel : 'balanced',
    // Outlast has no lineup to be short of: "only when short" is replace-every-loss there.
    replace: rule === 'whenShort' && !lineup ? 'always' : rule,
    // WaiverLogic.shortAt: never past the team less one, however the team changed since.
    short: Number.isInteger(st.replenishAt) && st.replenishAt >= 0 ? Math.min(st.replenishAt, Math.max(0, (R || 0) - 1)) : null,
    windows: isObj(st.waiverWindows) ? normalizeWindows(R, st.waiverWindows) : legacy.windows,
    order: WAIVER_ORDERS.includes(st.replenishOrderBy) ? st.replenishOrderBy : 'rolling',
    hours: WAIVER_HOURS.includes(hours) ? hours : 24,
    freeAgency: st.freeAgencyEnabled !== false,
    autoFill: st.autoFill !== false,
    // Waivers that start when a phase of the season does (settings.waiverStartPhase: "When Merged starts"), only when it's
    // set, so a stored spec without it reads as it always did.
    ...(typeof st.waiverStartPhase === 'string' && st.waiverStartPhase ? { from: { phase: st.waiverStartPhase } } : Number.isInteger(st.waiverStartEpisode) ? { from: { episode: st.waiverStartEpisode } } : {}),
    // Step 2.5 (docs/PLAN-sports-ready.md): a period every game day (settings.waiverDaily), only when it's set.
    ...(st.waiverDaily === true ? { daily: true } : {}),
    // C4: whom a replacement or a swap brings in (settings.waiverOwn, as the spec says it), only when it's set, so a stored spec
    // without it reads as it always did (each move the draft's own). Only what a move can be: an exclusive one beside a draft made
    // shared since (settings.ownershipMode) is the draft's own again.
    ...ownFromSettings(st),
  };
}

/**
 * A draft's rank, from its settings: by its total, a lineup's stock market by worth (draftRank 'worth', A10 part 3c), or last one
 * standing (draftRank 'standing'), with a race (draftRace) and players knocked out (draftCut, A11 part 1) as the spec says them;
 * or head to head (draftRank 'matchups', A11 part 4), its playoffs and fallbacks in rankMatchups.
 * Each only when it's set, so a draft that has none reads as it always did. `lineup`: a lineup or best ball (worth is theirs).
 */
// L3 part 2d: a sport's categories, head to head by each (draftRank 'categories', its playoffs and fallbacks as head to head's) or
// roto (the categories are statScoring's).
const DRAFT_RANKS = ['matchups', 'weeks', 'categories', 'roto'];
function draftRankOf(st, lineup, copy) {
  const cut = Array.isArray(st.draftCut) && st.draftCut.length ? (copy ? clone(st.draftCut) : st.draftCut) : null;
  const by = lineup && st.draftRank === 'worth' ? 'worth' : cut && st.draftRank === 'standing' ? 'standing' : DRAFT_RANKS.includes(st.draftRank) ? st.draftRank : 'total';
  const rank = { by };
  tiesOf(st, rank);
  // A11 part 4: head to head's playoffs and fallbacks (rankMatchups), as the spec says them.
  if (by === 'matchups' || by === 'categories') matchupsOf(st, rank, copy);
  if (isObj(st.draftRace)) rank.race = copy ? clone(st.draftRace) : st.draftRace;
  if (cut) rank.cut = cut;
  // A11 part 2: whether one left ends it (rankOneLeft), beside last one standing.
  if (by === 'standing') endsOf(st, rank, false);
  teamsOf(st, rank, copy);
  handicapOf(st, rank, copy);
  return rank;
}
/** A11 part 5: teams of players as their settings say them (rankTeams: a draft's and a game of questions'), only when it's set. */
function teamsOf(st, rank, copy) {
  if (isObj(st.rankTeams)) rank.teams = copy ? clone(st.rankTeams) : st.rankTeams;
}
/** A11 part 5b: a handicap as its settings say it (rankHandicap: a draft's and a game of questions'), only when it's set. */
function handicapOf(st, rank, copy) {
  if (isObj(st.rankHandicap)) rank.handicap = copy ? clone(st.rankHandicap) : st.rankHandicap;
}
/** A11 part 4: head to head's playoffs and fallbacks as its settings say them (rankMatchups: a draft's and, part 4b, a game of
 *  questions'), each only when it's set. */
function matchupsOf(st, rank, copy) {
  if (isObj(st.rankMatchups)) for (const k of MATCHUP_KEYS) if (st.rankMatchups[k] !== undefined) rank[k] = copy ? clone(st.rankMatchups[k]) : st.rankMatchups[k];
}
/**
 * A11 part 2b: a game of questions' rank, from its settings: by its total, or last one standing once it knocks players out (lives,
 * or players knocked out by their points: questionsCut), with a race (questionsRace) as the spec says it, and last one standing's
 * end (its allOut with lives). Each only when it's set. A11 part 3: co-op (questionsRank 'coop', with lives: the couch's together).
 * Part 4b: head to head (questionsRank 'matchups'), its playoffs and fallbacks in rankMatchups, as a draft's.
 */
function questionsRankOf(st, lives, copy) {
  const cut = Array.isArray(st.questionsCut) && st.questionsCut.length ? (copy ? clone(st.questionsCut) : st.questionsCut) : null;
  // A co-op or head-to-head game keeps whatever else its settings say (a race, cuts, lives, an end), so our check refuses them
  // rather than losing them.
  // C6: last one standing said (questionsRank 'standing') where only a bank that's out knocks players out (it can rank by the total too).
  const by = st.questionsRank === 'matchups' || st.questionsRank === 'weeks' ? st.questionsRank : lives && st.questionsRank === 'coop' ? 'coop' : cut || lives || st.questionsRank === 'standing' ? 'standing' : 'total';
  const rank = { by };
  tiesOf(st, rank);
  if (by === 'matchups') matchupsOf(st, rank, copy);
  if (isObj(st.questionsRace)) rank.race = copy ? clone(st.questionsRace) : st.questionsRace;
  if (cut) rank.cut = cut;
  if (rank.by !== 'total') endsOf(st, rank, lives);
  teamsOf(st, rank, copy);
  handicapOf(st, rank, copy);
  return rank;
}
/** A11 part 2: last one standing's end as its settings say it (rankOneLeft; a pool's rankAllOut too), each only when it's set. */
function endsOf(st, rank, pool) {
  if (Object.prototype.hasOwnProperty.call(VOCAB['rank.oneLeft'], st.rankOneLeft)) rank.oneLeft = st.rankOneLeft;
  if (pool && Object.prototype.hasOwnProperty.call(VOCAB['rank.allOut'], st.rankAllOut)) rank.allOut = st.rankAllOut;
  return rank;
}

/** Today's league types: the five presets', a game of questions (A4: no preset, its questions in settings.questions), a game
 *  in stages (A12 part 1: its stages in settings.stages, its overall in settings.stageOverall), and squares (L3 part 2e: a sport's,
 *  its grid and take in settings.squaresGet, its pays in settings.squaresScore). */
const LEAGUE_TYPES = [...Object.keys(TYPE_PRESETS), 'questions', 'stages', 'squares'];

/**
 * The spec a league's settings play: its league type's mechanics, their parameters, its span, its questions and its extras.
 * An unknown or missing league type plays Outlast, as getLeagueType does.
 */
function specOf(settings) {
  return readSpec(isObj(settings) ? settings : {}, true);
}
/**
 * The spec a league plays: its stored settings.game (written while the game-specs flag is on: db/game-specs.js), else
 * specOf(settings). The stored one only while it's a whole spec today's engine plays (a half-written or hand-edited one
 * isn't: the fields are read instead). Handed out as it's stored, and specOf's without copying the points map: read it,
 * never change it (state-logic.js's RosterLogic.setGame writes a league's game). The engine reads every game setting
 * through this.
 */
function gameOf(settings) {
  const st = isObj(settings) ? settings : {};
  return usable(st.game) ? st.game : readSpec(st, false);
}
// Whether a carried spec is one the engine can play from: whole (nothing fullSpec would add), a game plays it, and nothing
// wrong with it as a league's own. Checked once per spec: a league's spec is replaced, never changed in place, whenever
// its game changes (setGame, syncGame), so this costs nothing on the reads in between.
const usableSpecs = new WeakMap();
function usable(g) {
  if (!isObj(g)) return false;
  let ok = usableSpecs.get(g);
  if (ok === undefined) {
    ok = g.spec === SPEC_VERSION && !!playsAs(g) && sameValue(fullSpec(g), g) && !specProblems(g, null, { league: true }).length;
    usableSpecs.set(g, ok);
  }
  return ok;
}
/** specOf's reading; `copy`: the points map copied (specOf), else the stored one (gameOf, read only). */
function readSpec(st, copy) {
  const type = LEAGUE_TYPES.includes(st.leagueTypeId) ? st.leagueTypeId : 'classic-draft';
  if (type === 'stages') return stagedOf(st, copy);
  const own = st.ownershipMode === 'shared' ? 'shared' : 'exclusive';
  const draft = type === 'classic-draft' || type === 'active-roster';
  const spec = {
    spec: SPEC_VERSION,
    preset: TYPE_PRESETS[type] || null,
    span: spanOf(st),
    // G3 part 3b: a pool of some teams' or positions' players (settings.poolWhere, as the spec says it).
    pool: { of: 'cast', where: isObj(st.poolWhere) ? (copy ? clone(st.poolWhere) : st.poolWhere) : { stillIn: true } },
  };
  let R = 0;
  // A9 part 2: best ball (settings.bestBall: its best activeSlots count, the rest are benchSlots), a lineup's captain
  // (captainTimes), points that multiply by when (pointsTimes), Outlast in reverse (reverseOrder). Each only when it's set, so a
  // league that has none reads as it always did.
  const best = type === 'active-roster' && st.bestBall === true;
  // A10 part 3: a draw (settings.draftDraw) and a draft spread across the cast's groups (draftAcross, as the spec says it); part
  // 3b: an auction (draftAuction) and a draft's prices (draftBudget, as the spec says it). Each only when it's set, so a draft
  // that has none reads as it always did.
  const drafted = (each) => {
    const order = st.draftAuction === true ? 'auction' : st.draftDraw === true ? 'draw' : ORDER_OF[own];
    const get = { by: 'draft', each, order, own };
    if (isObj(st.draftAcross)) get.across = copy ? clone(st.draftAcross) : st.draftAcross;
    // Cast properties (chunk 4): what a team needs (draftNeeds, as the spec says it).
    if (Array.isArray(st.draftNeeds) && st.draftNeeds.length) get.needs = copy ? clone(st.draftNeeds) : st.draftNeeds;
    // Step 2.4 (docs/PLAN-sports-ready.md): injured reserve (draftIr, as the spec says it).
    if (isObj(st.draftIr)) get.ir = copy ? clone(st.draftIr) : st.draftIr;
    if (isObj(st.draftBudget)) get.budget = copy ? clone(st.draftBudget) : st.draftBudget;
    // A10 part 4: keepers from last season's game (draftKeep, as the spec says them).
    if (isObj(st.draftKeep)) get.keep = copy ? clone(st.draftKeep) : st.draftKeep;
    return get;
  };
  if (type === 'classic-draft') {
    R = st.teamSize;
    const score = st.reverseOrder === true ? { by: 'place', reverse: true } : { by: 'place' };
    // C3: a multiplier on how a holding joined (settings.joinedTimes, as the spec says it).
    if (Array.isArray(st.joinedTimes) && st.joinedTimes.length) score.multiply = copy ? clone(st.joinedTimes) : st.joinedTimes;
    // A14 part 3: a bounty (settings.bounty, as the spec says it).
    if (isObj(st.bounty)) score.bounty = copy ? clone(st.bounty) : st.bounty;
    // A14 part 4: secret roles (settings.secretRoles, as the spec says them).
    if (isObj(st.secretRoles)) score.roles = copy ? clone(st.secretRoles) : st.secretRoles;
    Object.assign(spec, { get: drafted(st.teamSize), count: { all: true }, score, rank: draftRankOf(st, false, copy) });
  } else if (type === 'active-roster') {
    const start = st.activeSlots || 0;
    R = start + (st.benchSlots || 0);
    // L3 part 2: a lineup scored by a sport's stats (settings.statScoring: its table, as the spec says it, without `by`).
    const stats = isObj(st.statScoring);
    const score = stats
      ? { by: 'stats', ...(copy ? clone(st.statScoring) : st.statScoring) }
      : { by: 'moments', points: isObj(st.eventPoints) ? (copy ? clone(st.eventPoints) : st.eventPoints) : null };
    if (typeof st.captainTimes === 'number' && Number.isFinite(st.captainTimes) && st.captainTimes > 1) score.captain = { times: st.captainTimes, ...(st.captainRest === true ? { rest: true } : {}), ...(Number.isInteger(st.captainFrom) ? { from: st.captainFrom } : {}) };
    if (Array.isArray(st.pointsTimes) && st.pointsTimes.length) score.times = copy ? clone(st.pointsTimes) : st.pointsTimes;
    if (!stats && Array.isArray(st.joinedTimes) && st.joinedTimes.length) score.multiply = copy ? clone(st.joinedTimes) : st.joinedTimes;
    if (isObj(st.bounty)) score.bounty = copy ? clone(st.bounty) : st.bounty;
    if (isObj(st.secretRoles)) score.roles = copy ? clone(st.secretRoles) : st.secretRoles;
    // A14 part 5: the top scorer's twist (settings.twist, as the spec says it).
    if (isObj(st.twist)) score.twist = copy ? clone(st.twist) : st.twist;
    if (!stats) countsOf(st, score, copy);
    // A10 part 1: group slots beside the draft (settings.groupSlots, as the spec says them).
    const get = drafted(R);
    if (isObj(st.groupSlots)) get.groups = copy ? clone(st.groupSlots) : st.groupSlots;
    Object.assign(spec, {
      get,
      // L3 part 2: everyone drafted counting (countAll: a sport's game of tonight's few).
      // Cast properties (chunk 5): a lineup's or best ball's slots (lineupSlots, as the spec says them).
      count: stats && st.countAll === true ? { all: true } : { ...(best ? { best: start } : { start }), ...(!best && st.startUpTo === 'half' ? { upTo: 'half' } : {}), ...(Array.isArray(st.lineupSlots) && st.lineupSlots.length ? { slots: copy ? clone(st.lineupSlots) : st.lineupSlots } : {}) },
      score,
      // A10 part 3c: a stock market ranked by worth (draftRank).
      rank: draftRankOf(st, true, copy),
    });
  } else if (type === 'pickem') {
    // A10 part 2: a pool's lives (poolLives), buyback (poolBuyback, as the spec says it), mulligans (poolMulligans), second pick
    // (poolSecond) and last one standing (poolRank). Each only when it's set, so a pool that has none reads as it always did.
    // C5: a pick scored by what they do (poolScore 'moments': its points eventPoints, points by when pointsTimes, scoreOnly,
    // scoreHits), picking poolEach each episode.
    const moments = st.poolScore === 'moments';
    const score = moments
      ? { by: 'moments', points: isObj(st.eventPoints) ? (copy ? clone(st.eventPoints) : st.eventPoints) : null }
      : { by: 'survive', means: st.poolSurvive === 'scores' ? 'scores' : 'staysIn', points: typeof st.pickemCorrectPoints === 'number' ? st.pickemCorrectPoints : 1 };
    if (moments) {
      if (Array.isArray(st.pointsTimes) && st.pointsTimes.length) score.times = copy ? clone(st.pointsTimes) : st.pointsTimes;
      if (isObj(st.twist)) score.twist = copy ? clone(st.twist) : st.twist;
      countsOf(st, score, copy);
    }
    if (Number.isInteger(st.poolLives) && st.poolLives >= 1) score.lives = st.poolLives;
    if (isObj(st.poolBuyback)) score.buyback = copy ? clone(st.poolBuyback) : st.poolBuyback;
    if (Number.isInteger(st.poolMulligans) && st.poolMulligans >= 1) score.mulligans = st.poolMulligans;
    // docs/PLAN-at-risk.md: which ways out a pool counts (poolWays), when it isn't all of them.
    if (!moments && Array.isArray(st.poolWays) && st.poolWays.length) score.ways = copy ? clone(st.poolWays) : st.poolWays;
    // A11 part 2: a pick that never repeats (poolRepeat), its fallback (poolFallback, else the default), and last one standing's
    // end (rankOneLeft, rankAllOut).
    const never = st.poolRepeat === 'never';
    const each = moments && Number.isInteger(st.poolEach) && st.poolEach >= 1 ? st.poolEach : 1;
    const get = { by: 'pick', each, repeat: REPEATS.includes(st.poolRepeat) ? st.poolRepeat : moments ? 'any' : 'cycle' };
    if (isObj(st.poolSecond)) get.second = copy ? clone(st.poolSecond) : st.poolSecond;
    if (never) get.fallback = st.poolFallback === 'skip' ? 'skip' : NEVER.fallback;
    // C2 part 4b: or by its points, or head to head on them (poolRank 'total' | 'matchups', its playoffs and fallbacks in
    // rankMatchups, as a draft's), in teams of players and with a handicap (rankTeams, rankHandicap). Each only when it's set.
    const by = POOL_RANKS.includes(st.poolRank) ? st.poolRank : 'streak';
    const rank = { by };
    if (by === 'matchups') matchupsOf(st, rank, copy);
    tiesOf(st, rank);
    if (by === 'standing') endsOf(st, rank, true);
    teamsOf(st, rank, copy);
    handicapOf(st, rank, copy);
    Object.assign(spec, {
      get,
      count: { pick: true },
      score,
      rank,
    });
  } else if (type === 'weekly-calls' || type === 'questions') {
    // A game of questions' parlays (A9: settings.parlays, as its spec says them).
    const parlays = type === 'questions' && Array.isArray(st.parlays) && st.parlays.length ? (copy ? clone(st.parlays) : st.parlays) : undefined;
    const score = parlays ? { by: 'answers', parlays } : { by: 'answers' };
    // A11 part 2b: a game of questions' lives (questionsLives, on questionsLivesOn), its race and cuts (questionsRace, questionsCut)
    // and its end (rankOneLeft, rankAllOut); last one standing whenever it knocks players out (lives or cuts: the only way it can
    // rank then). Each only when it's set, so a game of questions that has none reads as it always did.
    const lives = type === 'questions' && Number.isInteger(st.questionsLives) && st.questionsLives >= 1;
    if (lives) {
      score.lives = st.questionsLives;
      if (Array.isArray(st.questionsLivesOn) && st.questionsLivesOn.length) score.livesOn = copy ? clone(st.questionsLivesOn) : st.questionsLivesOn;
      // A11 part 3: co-op's who saves a night, only when it's set (else COOP's default, read by answerParts).
      if (st.questionsRank === 'coop' && Object.prototype.hasOwnProperty.call(VOCAB['score.saves'], st.questionsSaves)) score.saves = st.questionsSaves;
    }
    // C6: a game of questions' bank (questionsBank, as its spec says it: its start and out, and round e3b's bonus bets each episode
    // and its most an episode, whole), only when it's set.
    if (type === 'questions' && isObj(st.questionsBank)) score.bank = copy ? clone(st.questionsBank) : st.questionsBank;
    Object.assign(spec, { get: { by: 'none' }, count: null, score, rank: type === 'questions' ? questionsRankOf(st, lives, copy) : { by: 'total' } });
  } else if (type === 'squares') {
    // L3 part 2e: squares (settings.squaresGet: the grid, the take, how many each; settings.squaresScore: the pays, an empty square's
    // and an unread period's way), as the spec says them.
    const get = isObj(st.squaresGet) ? (copy ? clone(st.squaresGet) : st.squaresGet) : {};
    const score = isObj(st.squaresScore) ? (copy ? clone(st.squaresScore) : st.squaresScore) : { pays: [] };
    Object.assign(spec, { get: { by: 'squares', ...get }, count: null, score: { by: 'squares', ...score }, rank: { by: 'total' } });
  } else {
    // Points per bingo line (A9: settings.linePoints), 1 when it's left out.
    const points = Number.isInteger(st.linePoints) && st.linePoints >= 1 ? st.linePoints : undefined;
    Object.assign(spec, { get: { by: 'card' }, count: null, score: points === undefined ? { by: 'lines' } : { by: 'lines', points }, rank: { by: 'total' } });
  }
  // The questions (A4): Weekly Calls' is the show's calls; a game of questions keeps its own (settings.questions, as its
  // spec says them); a draft's are its finale predictions while they're on, then (C2 part 4c) its own questions
  // (settings.draftQuestions, as its spec says them: a field of their own, so a game of questions' left behind is never a draft's).
  if (type === 'weekly-calls') spec.ask = [clone(CALLS)];
  else if (type === 'questions') spec.ask = Array.isArray(st.questions) ? (copy ? clone(st.questions) : st.questions) : [];
  else if (draft) {
    const finale = st.finalePredictionsEnabled === true
      ? finaleQuestions({ top3: st.finaleTop3Points || 0, winner: st.finaleWinnerPoints || 0, from: st.finalePredictionScope === 'ownPicksOnly' ? 'own' : 'any' })
      : [];
    const asks = Array.isArray(st.draftQuestions) && st.draftQuestions.length ? (copy ? clone(st.draftQuestions) : st.draftQuestions) : null;
    spec.ask = asks ? [...finale, ...asks] : finale;
  } else spec.ask = [];
  // C7: a new card each week (settings.gameCard, as its spec says it), only when it's set.
  if (isObj(st.gameCard)) spec.card = copy ? clone(st.gameCard) : st.gameCard;
  // Make a game (docs/PLAN-make-a-game.md): a part of the game (settings.gamePart, as its spec says it), only when it's set.
  if (isObj(st.gamePart)) spec.part = copy ? clone(st.gamePart) : st.gamePart;
  // L3 part 2b: a sport's day's or week's lock (lockCloses), only when it's set; L8 part 1's, each game's.
  spec.closes = LOCK_CLOSES.includes(st.lockCloses) ? st.lockCloses : 'start';

  // Who can join (GhostLogic.joinMode): classic's late-joiner switch off locks it; open only where castaways can be on
  // several teams (else it reads as ask); anything else is the recommendation.
  const sharedJoin = !draft || own === 'shared';
  const join = st.allowLateJoiners === false ? 'locked' : st.joinMode === 'ask' ? 'ask' : st.joinMode === 'open' ? (sharedJoin ? 'open' : 'ask') : null;
  const timer = Number(st.draftTimer);
  spec.extras = {
    // A lineup is short of starters; best ball has none (a loss is replaced right away, as Outlast's).
    waivers: waiversFit(spec) ? waiversOf(st, type === 'active-roster' && !best, R) : null,
    // Side bets only beside a draft, the games that score them (a pool's, Weekly Calls' and Weekly Bingo's never counted:
    // their switch stays as it's stored, and nothing reads it).
    bets: draft && st.bonusEnabled ? { points: clampBet(st.defaultBetPoints) } : null,
    calls: type === 'pickem' && !!st.calls,
    draft: draft ? draftRoomOf(st, timer) : null,
    join,
    hideStarters: type === 'active-roster' && !best && st.hideStartersUntilLock === true,
    lockedDown: st.lockedDown === true,
    // A game of questions' late lock (A7): its hours, else none.
    lateLock: type === 'questions' && LATE_HOURS.includes(st.lateLockHours) ? { hours: st.lateLockHours } : null,
  };
  // A10 part 4b: a team two people share (seatPeople), said only where it's on: one a seat is said by leaving it out.
  if (st.forgotten === 'guess') spec.extras.forgot = 'guess';
  const people = Number(st.seatPeople);
  if (Number.isInteger(people) && people >= 2 && people <= MAX_SEAT_PEOPLE) spec.extras.seats = { people };
  return spec;
}

/** A draft's room as its settings say it; A12 part 1's opens (draftOpens) only when it's set, so a draft that has none reads as it
 *  always did. */
function draftRoomOf(st, timer) {
  const room = { at: typeof st.draftScheduledAt === 'string' ? st.draftScheduledAt : null, timer: DRAFT_TIMERS.includes(timer) ? timer : 0, away: st.draftAway === 'queue' ? 'queue' : 'wait' };
  if (Object.prototype.hasOwnProperty.call(VOCAB['extras.draft.opens'], st.draftOpens)) room.opens = st.draftOpens;
  return room;
}
/**
 * A game in stages as its settings say it (A12 part 1): its stages (settings.stages, each game whole as the spec wrote it) and its
 * overall (stageOverall), its span, who can join and locked down; the rest what a game in stages is (schema.js fullStaged).
 */
function stagedOf(st, copy) {
  const join = st.allowLateJoiners === false ? 'locked' : st.joinMode === 'ask' ? 'ask' : st.joinMode === 'open' ? 'open' : null;
  return {
    spec: SPEC_VERSION,
    preset: null,
    stages: Array.isArray(st.stages) ? (copy ? clone(st.stages) : st.stages) : [],
    span: spanOf(st),
    pool: { of: 'cast', where: { stillIn: true } },
    ask: [],
    closes: 'start',
    get: { by: 'none' },
    count: null,
    score: { by: 'stages' },
    rank: { by: 'total' },
    overall: isObj(st.stageOverall) ? (copy ? clone(st.stageOverall) : st.stageOverall) : clone(OVERALL),
    extras: {
      waivers: null, bets: null, calls: false, draft: null, join, hideStarters: false, lockedDown: st.lockedDown === true, lateLock: null,
      // A12 part 2: how a game a format change moves takes the change (settings.formatChanges).
      ...(isObj(st.formatChanges) ? { changes: copy ? clone(st.formatChanges) : st.formatChanges } : {}),
    },
  };
}

/**
 * The settings fields a spec writes, as { field: value } (undefined: the field goes), or null when it has problems
 * (specProblems: nothing invalid is ever written) or no game plays it today. Only its own game's fields: see the top of
 * this file. Its points are written as it says them: a spec read from a league (specOf) carries the league's points map,
 * defaults and all, so a writer that changes the draft's ownership moves the old ownership's defaults to the new one's
 * first, as updateSettings('ownershipMode') does (A2).
 */
function settingsOf(spec) {
  const s = fullSpec(spec);
  const type = typeOf(s);
  // A league's own rules hold (a team bigger than a new game's): what the engine can't play is never written.
  if (!type || specProblems(s, null, { league: true }).length) return null;
  const e = s.extras;
  // A draft's finale predictions, first among its questions (C2 part 4c: its own after them).
  const finale = s.get.by === 'draft' ? finaleIn(s.ask) : null;
  const out = {
    leagueTypeId: type,
    // A phase start (A3): startPhase, with startEpisode null while it waits (spanOf reads both back).
    startEpisode: spanStart(s.span),
    startPhase: spanPhase(s.span) || undefined,
    // A12 part 1: an end at a phase is endPhase, with endEpisode once it's settled.
    endEpisode: spanEnd(s.span),
    endPhase: spanEndPhase(s.span) || undefined,
    // G3 part 3b: a pool of some teams' or positions' players, its where as the spec says it.
    poolWhere: poolFilter(s) ? clone(s.pool.where) : undefined,
    allowLateJoiners: e.join !== 'locked',
    joinMode: e.join === null ? undefined : e.join,
    lockedDown: e.lockedDown === true,
    bonusEnabled: !!e.bets,
  };
  if (e.bets) out.defaultBetPoints = e.bets.points;
  if (s.get.by === 'draft') {
    Object.assign(out, {
      ownershipMode: s.get.own,
      draftScheduledAt: e.draft ? e.draft.at : null,
      draftTimer: e.draft ? e.draft.timer : 0,
      draftAway: e.draft ? e.draft.away : 'wait',
      // A12 part 1: when the draft opens, only when it's said.
      draftOpens: e.draft && e.draft.opens !== undefined ? e.draft.opens : undefined,
      finalePredictionsEnabled: !!finale,
    });
    if (finale) {
      Object.assign(out, { finaleTop3Points: finale.top3, finaleWinnerPoints: finale.winner, finalePredictionScope: finale.from === 'own' ? 'ownPicksOnly' : 'open' });
    }
    if (type === 'classic-draft') out.teamSize = s.get.each;
    else {
      // A lineup's starters, or best ball's best n (A9 part 2), are activeSlots; the rest of the team benchSlots. L3 part 2: everyone
      // drafted counting (a sport's), the whole team.
      const counts = s.count.start !== undefined ? s.count.start : s.count.best !== undefined ? s.count.best : s.get.each;
      const stats = s.score.by === 'stats';
      Object.assign(out, {
        activeSlots: counts,
        benchSlots: s.get.each - counts,
        // No more of them start than half of who's left.
        startUpTo: s.count.upTo === 'half' ? 'half' : undefined,
        eventPoints: stats || s.score.points === null ? undefined : clone(s.score.points),
        // L3 part 2: a sport's stats, their table (the score without `by`, a captain or its windows: their own fields).
        statScoring: stats ? clone(Object.fromEntries(Object.entries(s.score).filter(([k]) => !['by', 'captain', 'times'].includes(k)))) : undefined,
        countAll: stats && s.count.all === true ? true : undefined,
        hideStartersUntilLock: e.hideStarters === true,
      });
    }
    const w = e.waivers;
    if (w) {
      Object.assign(out, {
        replaceRule: w.replace,
        replenishAt: w.short,
        waiverWindows: clone(w.windows),
        waiverFeel: w.feel,
        autoFill: w.autoFill,
        replenishOrderBy: w.order,
        waiverProcessHours: w.hours,
        freeAgencyEnabled: w.freeAgency,
        waiverStartPhase: isObj(w.from) ? w.from.phase : undefined,
        waiverStartEpisode: isObj(w.from) ? w.from.episode : undefined,
        waiverDaily: w.daily === true ? true : undefined,
        waiverOwn: isObj(w.own) ? { ...w.own } : undefined,
        // The pre-v2 switches, kept in step for whatever still reads them (WaiverLogic.mirrorLegacy).
        replenishEnabled: w.replace !== 'never',
        tradeEnabled: w.windows.schedule !== 'manual' && w.windows.swaps > 0,
        swapEvery: w.windows.schedule === 'everyEpisode' ? 1 : w.windows.every,
      });
    }
  }
  // C5: a pick scored by what they do (poolScore 'moments', its points eventPoints), picking poolEach each episode.
  const pickMoments = type === 'pickem' && s.score.by === 'moments';
  if (type === 'pickem') {
    Object.assign(out, pickMoments
      ? { poolScore: 'moments', eventPoints: s.score.points === null ? undefined : clone(s.score.points), calls: e.calls === true }
      : { poolScore: undefined, pickemCorrectPoints: s.score.points, poolSurvive: s.score.means === 'scores' ? 'scores' : undefined, calls: e.calls === true });
  }
  out.poolEach = pickMoments && s.get.each > 1 ? s.get.each : undefined;
  // A10 part 2: a pool's lives, buyback, mulligans, second pick and last one standing.
  const pool = type === 'pickem';
  const draft = s.get.by === 'draft';
  out.poolLives = pool && s.score.lives !== undefined ? s.score.lives : undefined;
  out.poolBuyback = pool && isObj(s.score.buyback) ? clone(s.score.buyback) : undefined;
  out.poolMulligans = pool && s.score.mulligans !== undefined ? s.score.mulligans : undefined;
  out.poolWays = pool && Array.isArray(s.score.ways) ? clone(s.score.ways) : undefined;
  out.poolSecond = pool && isObj(s.get.second) ? clone(s.get.second) : undefined;
  // C2 part 4b: a pool ranked by its points, or head to head (a pool's streak, the default, is said by none).
  out.poolRank = pool && POOL_RANKS.includes(s.rank.by) ? s.rank.by : undefined;
  // A11 part 2: a pick that never repeats and its fallback; last one standing's end (a pool's or a draft's that cuts).
  // C5: and one that repeats freely ('any'); a pick scored by moments says cycle too (its default is any).
  out.poolRepeat = pool && (s.get.repeat === 'never' || s.get.repeat === 'any' || (pickMoments && s.get.repeat === 'cycle')) ? s.get.repeat : undefined;
  out.poolFallback = pool && s.get.repeat === 'never' ? s.get.fallback : undefined;
  out.rankOneLeft = s.rank.by === 'standing' && s.rank.oneLeft !== undefined ? s.rank.oneLeft : undefined;
  // A11 part 2b: a game of questions with lives, as a pool with them.
  const asks = type === 'questions';
  const askLives = asks && s.score.lives !== undefined;
  out.rankAllOut = (pool || askLives) && s.rank.by === 'standing' && s.rank.allOut !== undefined ? s.rank.allOut : undefined;
  // A11 part 2b: a game of questions' lives, race and cuts (last one standing is theirs: the only way it ranks then).
  out.questionsLives = askLives ? s.score.lives : undefined;
  out.questionsLivesOn = askLives && Array.isArray(s.score.livesOn) ? clone(s.score.livesOn) : undefined;
  // A11 part 3: co-op (lives the couch's together) is said, as last one standing isn't (lives alone imply it), with who saves a night.
  const coop = askLives && s.rank.by === 'coop';
  // A11 part 4b: head to head is said too (its playoffs and fallbacks in rankMatchups, as a draft's).
  // C6: last one standing where only a bank that's out knocks players out (lives or cuts imply it; a bank can rank by the total too).
  const bank = asks ? bankOf(s) : null;
  const bankOut = !!(bank && bank.out) && !askLives && !(Array.isArray(s.rank.cut) && s.rank.cut.length);
  out.questionsRank = coop ? 'coop' : asks && (s.rank.by === 'matchups' || s.rank.by === 'weeks') ? s.rank.by : bankOut && s.rank.by === 'standing' ? 'standing' : undefined;
  out.questionsSaves = coop && s.score.saves !== undefined ? s.score.saves : undefined;
  // C6: a game of questions' bank, as the spec says it (round e3b's bonus and most with it).
  out.questionsBank = asks && isObj(s.score.bank) ? clone(s.score.bank) : undefined;
  out.questionsRace = asks && isObj(s.rank.race) ? clone(s.rank.race) : undefined;
  out.questionsCut = asks && Array.isArray(s.rank.cut) ? clone(s.rank.cut) : undefined;
  // A10 part 3c: a lineup's or best ball's stock market ranked by worth; A11 part 1: a draft's last one standing, its race and its
  // cuts.
  // A11 part 4: a draft played head to head, its playoffs and fallbacks as the spec says them; part 4b, a game of questions'.
  out.draftRank = type === 'active-roster' && s.rank.by === 'worth' ? 'worth' : draft && s.rank.by === 'standing' ? 'standing' : draft && DRAFT_RANKS.includes(s.rank.by) ? s.rank.by : undefined;
  // C5: weeks won's tied week, whoever ranks by weeks won.
  out.rankTies = s.rank.by === 'weeks' && s.rank.ties !== undefined ? s.rank.ties : undefined;
  out.rankLevel = s.rank.level;
  const h2h = (draft || asks || pool) && (s.rank.by === 'matchups' || (draft && s.rank.by === 'categories')) ? Object.fromEntries(MATCHUP_KEYS.filter((k) => s.rank[k] !== undefined).map((k) => [k, clone(s.rank[k])])) : null;
  out.rankMatchups = h2h && Object.keys(h2h).length ? h2h : undefined;
  out.draftRace = draft && isObj(s.rank.race) ? clone(s.rank.race) : undefined;
  // A11 part 5: teams of players, a draft's or a game of questions' (C2 part 4b: a pool's too), as the spec says them.
  out.rankTeams = (draft || asks || pool) && isObj(s.rank.teams) ? clone(s.rank.teams) : undefined;
  // A11 part 5b: a handicap, a draft's or a game of questions' (C2 part 4b: a pool's too), as the spec says it.
  out.rankHandicap = (draft || asks || pool) && isObj(s.rank.handicap) ? clone(s.rank.handicap) : undefined;
  out.draftCut = draft && Array.isArray(s.rank.cut) ? clone(s.rank.cut) : undefined;
  if (type === 'questions') out.questions = clone(s.ask);
  // C2 part 4c: a draft's own questions beyond its finale predictions.
  const own = draftQuestions(s);
  out.draftQuestions = own.length ? clone(own) : undefined;
  out.lateLockHours = type === 'questions' && e.lateLock ? e.lateLock.hours : undefined;
  // A9: a game of questions' parlays; points per bingo line.
  out.parlays = type === 'questions' && Array.isArray(s.score.parlays) ? clone(s.score.parlays) : undefined;
  out.linePoints = type === 'weekly-bingo' && s.score.points !== undefined ? s.score.points : undefined;
  // L3 part 2e: squares' grid and take, and their pays (each without `by`).
  out.squaresGet = type === 'squares' ? clone(Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'by'))) : undefined;
  out.squaresScore = type === 'squares' ? clone(Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'by'))) : undefined;
  // A9 part 2: best ball, a lineup's captain, points that multiply by when; Outlast in reverse.
  const lineup = type === 'active-roster';
  out.bestBall = lineup && s.count.best !== undefined ? true : undefined;
  const captain = lineup && isObj(s.score.captain) ? s.score.captain : null;
  out.captainTimes = captain ? captain.times : undefined;
  // BACKLOG 1186: nobody captain twice in a row; the first episode there's one in, in a game it was put in partway.
  out.captainRest = captain && captain.rest === true ? true : undefined;
  out.captainFrom = captain && Number.isInteger(captain.from) ? captain.from : undefined;
  out.pointsTimes = (lineup || pickMoments) && Array.isArray(s.score.times) ? clone(s.score.times) : undefined;
  // C5: only these moments count, and hits counted (a lineup's, best ball's or a pick's scored by moments).
  out.scoreOnly = (lineup || pickMoments) && (Array.isArray(s.score.only) || s.score.only === 'card') ? clone(s.score.only) : undefined;
  // C7: a new card each week.
  out.gameCard = isObj(s.card) ? clone(s.card) : undefined;
  out.gamePart = isObj(s.part) ? clone(s.part) : undefined;
  // L3 part 2b: a sport's day's or week's lock; L8 part 1's, each game's.
  out.lockCloses = LOCK_CLOSES.includes(s.closes) ? s.closes : undefined;
  out.scoreHits = (lineup || pickMoments) && s.score.hits !== undefined ? s.score.hits : undefined;
  out.reverseOrder = type === 'classic-draft' && s.score.reverse === true ? true : undefined;
  // C3: a draft's multiplier on how a holding joined (an Outlast's or a lineup's).
  out.joinedTimes = (type === 'classic-draft' || lineup) && Array.isArray(s.score.multiply) ? clone(s.score.multiply) : undefined;
  // A14 part 3: a draft's bounty (an Outlast's or a lineup's).
  out.bounty = (type === 'classic-draft' || lineup) && isObj(s.score.bounty) ? clone(s.score.bounty) : undefined;
  // A14 part 4: a draft's secret roles (an Outlast's or a lineup's).
  out.secretRoles = (type === 'classic-draft' || lineup) && isObj(s.score.roles) ? clone(s.score.roles) : undefined;
  // A14 part 5: the top scorer's twist (a lineup's, best ball's or a pick's scored by moments).
  out.twist = (lineup || pickMoments) && isObj(s.score.twist) ? clone(s.score.twist) : undefined;
  // A10 part 1: a lineup's or best ball's group slots.
  out.groupSlots = lineup && isObj(s.get.groups) ? clone(s.get.groups) : undefined;
  // A10 part 3: a draw, and a draft spread across the cast's groups.
  out.draftDraw = draft && s.get.order === 'draw' ? true : undefined;
  out.draftAcross = draft && isObj(s.get.across) ? clone(s.get.across) : undefined;
  out.draftNeeds = draft && Array.isArray(s.get.needs) && s.get.needs.length ? clone(s.get.needs) : undefined;
  out.draftIr = draft && isObj(s.get.ir) ? clone(s.get.ir) : undefined;
  out.lineupSlots = isObj(s.count) && Array.isArray(s.count.slots) && s.count.slots.length ? clone(s.count.slots) : undefined;
  // A10 part 3b: an auction, and a draft's prices.
  out.draftAuction = draft && s.get.order === 'auction' ? true : undefined;
  out.draftBudget = draft && isObj(s.get.budget) ? clone(s.get.budget) : undefined;
  // A10 part 4: keepers from last season's game.
  out.draftKeep = draft && isObj(s.get.keep) ? clone(s.get.keep) : undefined;
  // A10 part 4b: how many accounts can hold one seat.
  out.forgotten = e.forgot === 'guess' ? 'guess' : undefined;
  out.seatPeople = seatPeople(s) > 1 ? seatPeople(s) : undefined;
  // A12 part 1: a game in stages' stages and overall.
  out.stages = type === 'stages' ? clone(s.stages) : undefined;
  out.stageOverall = type === 'stages' ? clone(s.overall) : undefined;
  // A12 part 2: how a game a format change moves takes the change.
  out.formatChanges = type === 'stages' && isObj(s.extras.changes) ? clone(s.extras.changes) : undefined;
  return out;
}

/** The settings fields this spec owns (what settingsOf writes or takes away), or null when settingsOf has none. */
function ownedFields(spec) {
  const fields = settingsOf(spec);
  return fields ? Object.keys(fields) : null;
}

/**
 * `settings` with what the spec says written into a copy, or null when settingsOf has none. Only the parts of the game
 * that change are written: a part the settings already play as the spec says keeps its stored form (a Who can join choice
 * classic's late-joiner switch is overriding, a replenishAt beyond today's team, the waiver suggestion still to be fitted
 * at the draft: waiverFit goes only when the waivers change, as updateSettings drops it). So writing a league's own spec
 * back changes nothing, and the result always reads as the spec. What updateSettings does to the rest of the state (a
 * start episode's place in the schedule, ownership's points) is the writer's (A2).
 */
function withSpec(settings, spec) {
  const fields = settingsOf(spec);
  if (!fields) return null;
  const want = fullSpec(spec);
  const out = clone(isObj(settings) ? settings : {});
  const write = (part) => {
    for (const k of part.fields) {
      if (!(k in fields)) continue;
      if (fields[k] === undefined) delete out[k];
      else out[k] = clone(fields[k]);
    }
    if (part.written) part.written(out);
  };
  // The parts that change, then any a stored value shows through once another part has changed (a dormant finale switch on
  // a pool becoming a draft, a joinMode an exclusive draft read as ask going shared).
  for (const pass of [0, 1]) {
    const now = specOf(out);
    for (const part of PARTS) if (!sameValue(part.read(now), part.read(want))) write(part);
    if (pass === 1 && !sameValue(specOf(out), want)) for (const part of PARTS) write(part);
  }
  // A league carrying its spec (the game-specs flag) carries this one, so gameOf reads the same either way.
  if ('game' in out) out.game = clone(want);
  return out;
}

// The spec's parts and the settings fields each writes (OWNED is all of them).
const WAIVER_FIELDS = ['replaceRule', 'replenishAt', 'waiverWindows', 'waiverFeel', 'autoFill', 'replenishOrderBy', 'waiverProcessHours', 'freeAgencyEnabled', 'waiverStartPhase', 'waiverStartEpisode', 'waiverOwn', 'waiverDaily', 'replenishEnabled', 'tradeEnabled', 'swapEvery'];
const PARTS = [
  { fields: ['leagueTypeId'], read: (s) => typeOf(s) },
  { fields: ['startEpisode', 'startPhase', 'endEpisode', 'endPhase'], read: (s) => s.span },
  // G3 part 3b: who can be picked, when it's some teams' or positions' players.
  { fields: ['poolWhere'], read: (s) => (poolFilter(s) ? s.pool.where : null) },
  // A12 part 1: a game in stages' stages and its overall.
  { fields: ['stages', 'stageOverall'], read: (s) => [s.stages || null, s.overall || null] },
  // A12 part 2: how a game a format change moves takes the change.
  { fields: ['formatChanges'], read: (s) => (Array.isArray(s.stages) && isObj(s.extras) ? s.extras.changes || null : null) },
  { fields: ['ownershipMode', 'teamSize', 'activeSlots', 'benchSlots', 'startUpTo', 'bestBall', 'countAll', 'groupSlots', 'poolSecond', 'poolRepeat', 'poolFallback', 'poolEach', 'draftDraw', 'draftAcross', 'draftNeeds', 'draftIr', 'lineupSlots', 'draftAuction', 'draftBudget', 'draftKeep', 'squaresGet'], read: (s) => [s.get, s.count] },
  { fields: ['eventPoints', 'statScoring', 'pickemCorrectPoints', 'poolSurvive', 'parlays', 'linePoints', 'captainTimes', 'captainRest', 'captainFrom', 'pointsTimes', 'joinedTimes', 'bounty', 'secretRoles', 'twist', 'reverseOrder', 'poolScore', 'scoreOnly', 'scoreHits', 'poolLives', 'poolBuyback', 'poolMulligans', 'poolWays', 'questionsLives', 'questionsLivesOn', 'questionsSaves', 'questionsBank', 'squaresScore'], read: (s) => s.score },
  { fields: ['poolRank', 'draftRank', 'draftRace', 'draftCut', 'rankOneLeft', 'rankAllOut', 'questionsRank', 'questionsRace', 'questionsCut', 'rankMatchups', 'rankTies', 'rankLevel', 'rankTeams', 'rankHandicap'], read: (s) => s.rank },
  { fields: ['allowLateJoiners', 'joinMode'], read: (s) => s.extras.join },
  { fields: ['lockedDown'], read: (s) => s.extras.lockedDown },
  { fields: ['seatPeople'], read: (s) => seatPeople(s) },
  { fields: ['forgotten'], read: (s) => s.extras.forgot || null },
  { fields: ['bonusEnabled', 'defaultBetPoints'], read: (s) => s.extras.bets },
  { fields: ['draftScheduledAt', 'draftTimer', 'draftAway', 'draftOpens'], read: (s) => s.extras.draft },
  // The questions: a draft's finale predictions in their fields, a game of questions' own in settings.questions (Weekly
  // Calls' is its type's).
  { fields: ['finalePredictionsEnabled', 'finaleTop3Points', 'finaleWinnerPoints', 'finalePredictionScope'], read: (s) => (s.get.by === 'draft' ? finaleIn(s.ask) : null) },
  { fields: ['questions'], read: (s) => (typeOf(s) === 'questions' ? s.ask : null) },
  // C2 part 4c: a draft's own questions beyond its finale predictions.
  { fields: ['draftQuestions'], read: (s) => (s.get.by === 'draft' ? draftQuestions(s) : null) },
  { fields: ['lateLockHours'], read: (s) => s.extras.lateLock },
  // C7: a new card each week.
  { fields: ['gameCard'], read: (s) => s.card || null },
  // Make a game: a part of the game.
  { fields: ['gamePart'], read: (s) => s.part || null },
  { fields: ['lockCloses'], read: (s) => s.closes },
  { fields: ['hideStartersUntilLock'], read: (s) => s.extras.hideStarters },
  { fields: ['calls'], read: (s) => s.extras.calls },
  { fields: WAIVER_FIELDS, read: (s) => s.extras.waivers, written: (out) => delete out.waiverFit },
];

/** Every settings field a spec can write. */
const OWNED = PARTS.flatMap((p) => p.fields);

module.exports = {
  OUTSIDE, OWNED, LEAGUE_TYPES, specOf, gameOf, settingsOf, ownedFields, withSpec,
  spanOf, waiversOf, legacyWaivers, normalizeWindows, swapEveryOf, clampBet,
};
