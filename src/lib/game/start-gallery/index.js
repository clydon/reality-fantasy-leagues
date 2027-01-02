// Start a game, the gallery (docs/PLAN-start-a-game-redo.md Round 2; the user's direction of 2026-11-17, drawn in
// docs/design-round/wizard-r1b-gallery.md versions 3 to 7): every base game a person would name, by category, then each change
// as its own controls. This is the structure as data: the categories and bases (bases.json, each checked by the engine on the
// season's page), the rows of a base's screen, each row's changes, and each change's controls, every control naming the engine
// values it sets (the schema's VOCAB) so the coverage table (scripts/dev-test/gallery-coverage.js) can prove every value has a
// home and plays from it. Pure, like game-spec: the sheet bundles it with the engine, and node scripts require it as it is.
// CommonJS on purpose (see ../game-spec/schema.js).
//
//   CATS, BASES, SPORT     the gallery: nine categories a person would sort games into, after the community's games
//   ROWS, CHANGES          a base's screen: its rows, and each row's changes (the drill-down's squares), with controls
//   pageFacts(page)        what the changes need to know of the season's page (roll.js pageOf)
//   baseSpec(base, span)   a base's game on a span, its preset's parts expanded so a change adds to them, and taking the season's
//                          own stage, moments and card where it names Survivor's that the season doesn't have (BACKLOG 404)
//   check(spec, pg)        the engine's verdict: { ok, problems, waits, type, short, sentence, rules, ruleAt }
//   galleryFor(page, span) every base on this page: plays, why not, coming, needs
//   changeStates(spec, row, pg)  a row's changes: on, fits (or why not), its controls' values
//   applyChange / setControl / dropChange   a change made, set or taken off, as a new spec (never in place)
//   rowLine(row, spec, pg) what a row says on the base's screen ("Head to head · the top 2 meet in a final")
//   homesOf()              every VOCAB value's home: [{ value, row, change, control }] (the coverage table's)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ../game-spec/schema.js */
const S = { ...require('../game-spec/schema.js'), ...require('../game-spec/answers.js') };
const { describeSpec } = require('../game-spec/describe.js');
const R = require('../game-spec/roll.js');
const { noScreen } = require('./no-screen.js');
const { evenLives } = require('./lives.js');
const { leadsOf } = require('./leads.js');
const { askOfMoment, askOfWay, asAFriend, doesThat, doesWhat, isSmallPrint } = require('../does-what.js');
// Round e3b: a bank's arithmetic (bankExample's numbers) is the wallet's.
const Wallet = require('../wallet/index.js');
/** A waiver feel's name, as Manage this game says it (settings Round 0's names; backstage-games.ts FEEL_NAMES). */
const FEEL_NAMES = { casual: 'Relaxed', balanced: 'Standard', competitive: 'Strict' };
const DATA = require('./bases.json');
const Few = require('../../sports/few-counts.js');
/** A moment's points as the maker's Scoring page steps them: halves, −20 to +20. */
const { MOMENT_POINTS } = require('../moment-points.js');
const { SCALE } = require('../formats/scale.js');
const { besideUnit, inSteps, keptBeside } = require('../game-spec/beside.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isInt = (v, min = -Infinity) => Number.isInteger(v) && v >= min;
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const asks = (s) => (isObj(s) && Array.isArray(s.ask) ? s.ask : []);
/** A call the finale settles (who wins, who makes the final few): what can wait for the finale, or lock before it (schema.js). */
const finaleCall = (q) => isObj(q) && (q.asked === 'once' || q.closes === 'finale') && isObj(q.settle) && q.settle.by === 'results' && (q.settle.take === 'winner' || q.settle.take === 'top');
const eachAsks = (s) => asks(s).filter((q) => q.asked === 'each');
const T = Object.fromEntries(R.PIECES.TWISTS.map((t) => [t.id, t]));
const W = Object.fromEntries(R.PIECES.WINS.map((w) => [w.id, w]));

// ---------- what a game is ----------

/** The kind of game a spec is, for which rows its screen has: a draft, a pick, questions, a card, squares, or stages. */
// The catalog's own kinds (kindOf's answers), named so they're never read as league types (tests/pieces.test.js).
const KIND = { questions: 'questions', stages: 'stages' };
function kindOf(s) {
  if (!isObj(s)) return 'questions';
  if (Array.isArray(s.stages)) return 'stages';
  const get = isObj(s.get) ? s.get : isObj(s.preset && S.PRESETS[s.preset]) ? S.PRESETS[s.preset].get : {};
  if (get.by === 'draft') return 'draft';
  if (get.by === 'pick') return 'pick';
  if (get.by === 'card') return 'card';
  if (get.by === 'squares') return 'squares';
  return 'questions';
}
const isDraft = (s) => kindOf(s) === 'draft';
const isPick = (s) => kindOf(s) === 'pick';
const isQuestions = (s) => kindOf(s) === KIND.questions && isObj(s.score) && s.score.by === 'answers';
const isPool = (s) => isPick(s) && isObj(s.score) && s.score.by === 'survive';
const byMoments = (s) => isObj(s.score) && s.score.by === 'moments';
/** Everyone on the team counts: { all: true }, or (scored by moments) your best N of N. */
const allCount = (s) => isObj(s.count) && (s.count.all === true || (isInt(s.count.best, 1) && isObj(s.get) && isInt(s.get.each, 1) && s.count.best >= s.get.each));
/** Three people for $100: what somebody paid is what they cost while they're theirs (schema.js paidOf), and how many can be changed after an episode. */
const holdsPaid = (s) => isObj(s) && isObj(s.get) && isObj(s.get.budget) && s.get.budget.holds === 'paid';
const priced = (s) => !holdsPaid(s);
const changesIn = (s) => { const w = isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : S.paidWaivers(); return isObj(w.windows) && isInt(w.windows.swaps, 0) ? w.windows.swaps : 0; };
const byPlace = (s) => isObj(s.score) && s.score.by === 'place';
const rankBy = (s) => (isObj(s.rank) ? s.rank.by : 'total');

/** A spec with its preset's parts expanded (get, count, score, rank, extras), its own parts merged over them: fullSpec replaces a
 *  part whole, so a change to one field of a preset's part has to start from the whole part (roll.js presetParts' way). */
function expand(spec) {
  const s = clone(spec) || {};
  const p = s.preset && S.PRESETS[s.preset];
  if (!p) return s;
  for (const k of ['get', 'count', 'score', 'rank']) {
    const mine = s[k];
    if (mine === undefined) s[k] = clone(p[k]);
    else if (isObj(mine) && isObj(p[k]) && k !== 'count') s[k] = { ...clone(p[k]), ...mine };
  }
  // Not the extras: fullSpec fills each of them from the preset when it's left out (a market's own waivers, a draft's side bets),
  // and one written out here would be read as chosen.
  return s;
}

// ---------- the page ----------

/** What the changes need to know of the season's page: roll.js's facts (the moments research answers, the phases still to come,
 *  the couch, results, votes, groups, trivia), the page's ctx for our check, and the show's words. */
function pageFacts(page, extra = {}) {
  const pg = R.pageOf(page);
  const ctx = pg.ctx || {};
  // Who's still in as the starter has seen them (the page's pack), for a question about one of them (B0).
  const pack = isObj(page) && isObj(page.pack) ? page.pack : null;
  const cast = (pack && Array.isArray(pack.cast) ? pack.cast : []).filter((c) => isObj(c) && c.id && c.in !== false).map((c) => ({ id: c.id, name: c.name || c.id }));
  return { ...pg, ...(Array.isArray(ctx.needs) ? { needs: ctx.needs } : {}), show: ctx.show || extra.show || 'the show', phases: (Array.isArray(ctx.phases) ? ctx.phases : []).filter(isObj), properties: Array.isArray(ctx.properties) ? ctx.properties : [], ways: Array.isArray(ctx.ways) ? ctx.ways : [], cast, ...extra };
}

/** The engine's verdict on a spec: our check (specProblems with the page's ctx), what it waits for, its type in the scoring sequence,
 *  and its words (describeSpec: the short form for a line, the sentence for the rules). */
function check(spec, pg) {
  const { problems, waits, type } = verdictOf(spec, pg);
  let words = null;
  try {
    words = describeSpec(spec, { ...ctxOf(pg), show: ctxOf(pg).show || (pg && pg.show) || 'this show', ownPace: !!(pg && pg.ownPace), cutsWait: !!(pg && pg.ownPace) });
  } catch {
    words = null;
  }
  return { ok: !!type, problems, waits, type, short: words ? words.short : null, sentence: words ? words.sentence : null, rules: words ? words.rules || null : null, ruleAt: words ? words.ruleAt || null : null, table: words ? words.table || null : null };
}
/** Whether it's a game that works, and nothing said of it: for what's asked many times over (how far a control goes, what else a game could have). */
const plays = (spec, pg) => !!verdictOf(spec, pg).type;
/** What a spec's checked against. Computer players are players (round e2r): the engine's couch counts them beside the people (pg.bots: the sheet's seats). */
function ctxOf(pg) {
  const ctx = (pg && pg.ctx) || {};
  return pg && isInt(pg.bots, 1) && isInt(ctx.couch, 1) ? { ...ctx, couch: ctx.couch + pg.bots } : ctx;
}
function verdictOf(spec, pg) {
  const ctx = ctxOf(pg);
  let problems = [];
  try {
    problems = S.specProblems(spec, ctx).map((p) => p.problem || String(p));
  } catch (e) {
    problems = [String((e && e.message) || e)];
  }
  // What this couch is too small for (E2's review, BACKLOG 447): a ready-made game carries changes (Secret Traitors, a rotating host,
  // matching the majority) whose own check holds them off a small couch; the game gets the same answer, never a game for one
  // person with two Traitors.
  if (!problems.length) {
    const small = couchProblem(spec, pg);
    if (small) problems = [small];
  }
  // What nobody could play once it's made (no-screen.js): never a new game.
  if (!problems.length) {
    const none = noScreen(spec, pg && pg.had);
    if (none) problems = [none.why];
  }
  // And what this one's sport has no screen for, as whoever asks says it (pageFacts `holds`).
  if (!problems.length && pg && pg.holds) {
    const why = pg.holds(spec);
    if (why) problems = [why];
  }
  const waits = problems.length ? [] : S.specWaitsFor(spec).map((w) => w.problem || w.step || String(w));
  return { problems, waits, type: !problems.length && !waits.length ? S.typeOf(spec) : null };
}

/**
 * Why this couch is too small for a game, or null: each change the game has on whose own check says it needs more of you (CHANGES'
 * needCouch, so the rule lives in one place), and a draft nobody shares (in turns, bids, or a hat dealt one each), which needs a second
 * player to take turns with. Computer players count as players (pg.bots: the sheet's seats). Each stage's game is checked too.
 */
function couchProblem(spec, pg) {
  // Just me plays alone whatever the couch's size.
  const people = isObj(spec) && justMe(spec) ? 1 : couchOf(pg);
  if (!people || !isObj(spec)) return null;
  const seats = people + (isInt(pg.bots, 1) ? pg.bots : 0);
  const games = Array.isArray(spec.stages) ? spec.stages.map((x) => x && x.game).filter(isObj) : [spec];
  for (const g of games) {
    const full = expand(g);
    for (const c of CHANGES) {
      if (!c.fits || !c.on || c.start) continue;
      let on = false;
      try {
        on = !!c.on(full, pg);
      } catch {
        on = false;
      }
      if (!on) continue;
      let why = null;
      try {
        why = c.fits(full, { ...pg, couch: seats });
      } catch {
        why = null;
      }
      if (why && /needs \d+ or more of you/.test(why)) return why;
    }
    if (seats < 2 && isDraft(full) && full.get.own === 'exclusive') return 'A draft nobody shares needs 2 or more of you, or a bot';
  }
  return null;
}

// ---------- the gallery ----------

/** The categories a person would sort games into (the user, 2026-11-17), after the community's and your saved games: a collapsed
 *  section of its own, made-for-this-season first (the user, 2026-11-17, Round 2), named for both (the user, 2026-11-18). */
const CATS = [{ id: 'community', short: 'Community & saved', name: 'Community and saved games', says: 'Games you saved, and ready-made ones' }, ...DATA.cats];

/** A base: its id, category (and a second where a person would look there too), name, its square's line, its screen's two sentences,
 *  what it asks of everyone, its length if started now, where it comes from, and its spec (null: coming, or it needs something). */
const BASES = DATA.bases;
const SPORT = DATA.sport;
const baseById = (id) => BASES.find((b) => b.id === id) || SPORT.find((b) => b.id === id) || null;

/** A moment's own points, as its rulebook scores it: an ownership pair's exclusive (the engine's reading outside a shared draft),
 *  0 when it gives none. */
function worthOf(m) {
  const d = isObj(m) ? m.defaultPoints : undefined;
  const v = isObj(d) ? d.exclusive : d;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}
/** Points held to the maker's step and limit. */
const clampPoints = (n) => {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.max(-MOMENT_POINTS.limit, Math.min(MOMENT_POINTS.limit, Math.round(x / MOMENT_POINTS.grain) * MOMENT_POINTS.grain));
};
/** What the rulebook says a moment is worth in this game: its shared points where anyone can have the same castaway (the engine's
 *  reading, schema.js defaultOf), else its own. */
const ruleWorth = (s, m) => {
  const d = isObj(m) ? m.defaultPoints : undefined;
  const shared = isObj(s) && isObj(s.get) && s.get.own === 'shared';
  const v = isObj(d) ? d[shared ? 'shared' : 'exclusive'] : d;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
};
/** What a moment is worth in this game: its own points if the game set them, else the rulebook's. */
const momentPoints = (s, m) => {
  const map = isObj(s) && isObj(s.score) && isObj(s.score.points) ? s.score.points : null;
  return map && typeof map[m.id] === 'number' ? map[m.id] : ruleWorth(s, m);
};
/** The moments only the couch can say ("Picked first for a Mission team") that this game leaves out of its points, though the rulebook
 *  scores them: nothing in the results says who, so nobody could be given them. [] for a game scored any other way. */
function leftOut(spec, pg) {
  const s = isObj(spec) ? expand(spec) : null;
  const words = new Set((pg && pg.couchWord) || []);
  if (!s || !words.size) return [];
  if (Array.isArray(s.stages)) return [...new Map(s.stages.flatMap((x) => (isObj(x && x.game) ? leftOut(x.game, pg) : [])).map((m) => [m.id, m])).values()];
  if (!byMoments(s) || Array.isArray(s.score.only)) return [];
  return ((pg.ctx && pg.ctx.moments) || []).filter((m) => isObj(m) && words.has(m.id) && ruleWorth(s, m) !== 0 && momentPoints(s, m) === 0);
}
/** A game scored by the show's points with those moments at 0, by our check's own rule ("Score it 0"; roll.js momentPoints does the same):
 *  one such moment in a rulebook took every team game off the show (The Traitors 5). A game with none is untouched. */
function fitCouchWord(s, pg) {
  if (!isObj(s) || !pg || !(pg.couchWord || []).length) return s;
  if (Array.isArray(s.stages)) return { ...s, stages: s.stages.map((x) => (isObj(x && x.game) ? { ...x, game: fitCouchWord(x.game, pg) } : x)) };
  if (!byMoments(s)) return s;
  const words = new Set(pg.couchWord);
  const zero = ((pg.ctx && pg.ctx.moments) || []).filter((m) => isObj(m) && words.has(m.id) && momentPoints(s, m) !== 0);
  // Where nothing else scores (a talk show), a team game has nothing to play for: our check still says so.
  if (!zero.length || !(pg.moments || []).some((m) => ruleWorth(s, m) !== 0)) return s;
  return { ...s, score: { ...s.score, points: { ...(isObj(s.score.points) ? s.score.points : {}), ...Object.fromEntries(zero.map((m) => [m.id, 0])) } } };
}
/** The moments this season's research answers, biggest first: the ones its rulebook scores highest, in the rulebook's order among
 *  ties (BACKLOG 404's rule for a moment a base names that the season doesn't have; on Survivor it's Individual Immunity, the one
 *  Parlay asks about). */
const biggestFirst = (pg) => pg.moments.map((m, i) => ({ m, i })).sort((a, b) => worthOf(b.m) - worthOf(a.m) || a.i - b.i).map((x) => x.m);
/** How often it takes for something to be worth asking about: a third of a show's ordinary episodes. */
const OFTEN = 1 / 3;
const WINS = /^(?:won|first|top|best|star|named (?!an? |another )|earned the (?:top|best|highest)|had the (?:top|best|highest))\b/i;
/**
 * The same moments, the ones worth asking somebody about first (note 1221: the biggest is the rarest, so "Who defeated a Mercenary?" hardly ever had an answer): who wins what somebody wins in a third of the
 * show's ordinary episodes or more, then whatever else comes up as often to a few people, by how often, then by what it's worth. Whether something happens (`take` 'happened') is a question where it does about
 * every other time. By the show's own seasons (ctx.often: lib/server/show-often.ts); a show with none to go by, by what its rules say is on every episode.
 */
/** What share of episodes a moment comes up in: by the show's own seasons (one that's new this season and on every episode, as often as people go); none to go by, what it is on the shows that have some: three
 *  in four for what the rules put on every episode (something won, nine in ten), one in four for the rest (measured 2027-01-01, ten shows). */
const shareOf = (m, pg) => {
  const often = pg && pg.ctx && isObj(pg.ctx.often) ? pg.ctx.often : null;
  if (!often || !isObj(often.moments)) return !m.each ? 0.25 : WINS.test(String(m.label || '')) ? 0.9 : 0.75;
  // (Won by a whole team while they're in teams, and by somebody once they aren't, it's the one thing: it happens as often as both.)
  const t = teamsOwn(m, { ...pg, grouped: true }), had = [often.moments[m.id], t && often.moments[t.id]].filter(Boolean);
  return had.length ? Math.min(1, had.reduce((n, x) => n + x.share, 0)) : m.each ? often.goes || 0.9 : 0;
};
/** Above this, a yes or no is as good as known. */
const SURE = 0.8;
/** And under this it's as good as known too. */
const SELDOM = 0.2;
/** What's no question as a yes or no, by what it asks: the small print; what somebody always is where there are teams, a best or a contest at all (so it's who, or nothing); how the votes fell; and what's only somebody's opinion. */
const KNOWN = /^(?:(?:serve|act) as|become an?|be|get (?:picked|chosen|selected|named|voted|rated)|win the|(?:come|finish|end up)|\w+ the (?:highest|lowest|best|worst|most)|(?:get )?vote|get votes|share|stand out|earn money)\b/i;
/** Of those, what there's always somebody for: who it is, is a question still ("Who's team captain?"). */
const ALWAYS = /^(?:(?:serve|act) as|become an?|get (?:picked|chosen|selected|named)|(?:come|finish) first|\w+ the (?:highest|best|most))\b/i;
/**
 * The moments worth a yes or no before an episode, the best first: what's anybody's guess (somewhere from two in ten to eight in ten of the show's episodes) and what they'd talk about: what the show makes most of, then the nearest to
 * even. A show with no seasons to go by: nothing its rules put on every episode, and somebody getting something (an idol, a shield, a perfect score) before what may come of it, which is rarer. None, and it isn't asked.
 */
const saidOf = (m) => { const does = doesWhat(String(m.label || '')); return does ? asAFriend(does) : doesThat(String(m.label || '')); };
function wondered(pg, teams) {
  const often = pg.ctx && isObj(pg.ctx.often) && isObj(pg.ctx.often.moments) ? pg.ctx.often.moments : null;
  return askable(pg, 'happened', teams).filter(({ m, at }) => {
    const does = saidOf(m);
    if (at[0] < 0 || !does || isSmallPrint(does) || KNOWN.test(does)) return false;
    return often ? !!often[m.id] && shareOf(m, pg) >= SELDOM && shareOf(m, pg) <= SURE : !m.each;
  }).map((x) => ({ ...x, by: often ? [worthOf(x.m) >= 3 ? 1 : 0, -Math.abs(0.5 - shareOf(x.m, pg))] : [/^get an? /i.test(saidOf(x.m)) ? 1 : 0, 0] }))
    .sort((a, b) => b.by[0] - a.by[0] || b.by[1] - a.by[1] || a.i - b.i).map((x) => x.m);
}
const askFirst = (pg, take, teams) => askable(pg, take, teams).map((x) => x.m);
/** Whether there's something somebody wins in a third of the show's episodes: where nothing is (a show that only votes people out), who goes home is the question. A show with no seasons to go by: whether its rules have
 *  anything to win at all, and only where people go home two ways, so there's a question for each. */
const winsOften = (pg, teams) => {
  if (!pg.results) return true;
  if (!(pg.ctx && isObj(pg.ctx.often))) return (pg.ways || []).length < 2 || pg.moments.some((m) => worthOf(m) > 0 && WINS.test(String(m.label || '')));
  return (pg.ctx.often.goes || 0) < OFTEN || askable(pg, 'who', teams).some((x) => x.at[0] === 3);
};
/** A whole team doing what somebody can do alone ("Tribe won the Immunity challenge" beside "Won the Immunity challenge"), by what the show calls each, or null: whatever its rulebook's ids are. */
const teamsOwn = (m, pg) => {
  const said = pg && pg.grouped && m ? String(m.label || '').toLowerCase() : '';
  return (said.startsWith('won ') && (pg.moments || []).find((x) => { const l = String(x.label || '').toLowerCase(); return l.endsWith(` ${said}`) && !/\s/.test(l.slice(0, -said.length - 1)); })) || null;
};
function askable(pg, take, teams) {
  const often = pg.ctx && isObj(pg.ctx.often) && isObj(pg.ctx.often.moments) ? pg.ctx.often.moments : null;
  // (Won by a team while they're in teams, and it's asked of the teams then (ofTeams): won all the same.)
  const won = (m) => { const t = teams && take === 'who' ? teamsOwn(m, pg) : null, [a, b] = [often[m.id], t ? often[t.id] : null]; return b ? { share: Math.min(1, (a ? a.share : 0) + b.share), many: a ? a.many : 1 } : a; };
  const team = pg.ctx && pg.ctx.group ? String(pg.ctx.group).toLowerCase() : null;
  const whole = new Set(pg.moments.map((m) => teamsOwn(m, { ...pg, grouped: true })).filter(Boolean));
  const of = (m) => {
    const at = often ? won(m) : null;
    const wins = WINS.test(String(m.label || ''));
    const share = often ? (at ? at.share : 0) : m.each && wins ? 1 : 0;
    // (Nothing that's counted up ("Each point at the Judges' Total"), nor a whole team's, which is nobody's name.)
    if (worthOf(m) <= 0 || /^each\b/i.test(String(m.label || '')) || whole.has(m) || (team && String(m.label || '').toLowerCase().startsWith(`${team} `))) return [-1, 0];
    // (What's never come up in any of its last seasons isn't asked before what's new this one and on every episode.)
    if (take === 'happened') return often ? [at ? 1 : 0, at ? -Math.abs(0.5 - shareOf(m, pg)) : m.each ? 1 : 0] : [m.each ? 0 : 1, 0];
    const few = at ? 1 / (1 + Math.abs(at.many - 1.5)) : 1;
    return share >= OFTEN ? [few > 0.2 ? (wins ? 3 : 2) : 1, share * few] : [0, often ? share : 0];
  };
  return biggestFirst(pg).map((m, i) => ({ m, i, at: of(m) })).sort((a, b) => b.at[0] - a.at[0] || b.at[1] - a.at[1] || a.i - b.i);
}
/** What a question about a moment asks, in the engine's words for it (describe.js's card lines: "who does it"). */
const MOMENT_ASKS = { who: 'Who does it', most: 'Who does it most', first: 'Who does it first', count: 'How many times' };
/** Whether a moment happens, and when: "Is a hidden idol played this episode?", "Does anyone get a clue this episode?" (does-what.js, which every question made from a moment gets its words from). Its page says
 *  which episode (server/answers.ts). `whom`: the one it's asked about; `when`: '' where it's asked of something other than one episode. A moment that's only a name for something is asked by its name. */
function happensAsk(label, whom, when) {
  const what = String(label || 'It').replace(/[.?!]\s*$/, '').trim();
  return askOfMoment(what, 'happened', { whom, when }) || `${what}${whom ? `, by ${whom}${when && ','}` : ''}${when}?`;
}
/** When a question asked each episode is about; a sport's has its own words for its games. */
const whenAsked = (q, pg) => (q.asked === 'each' && !(pg && pg.sport) ? ' this episode' : '');
/** A question asked about another moment, as a friend would ask it and never as done ("Who wins the Elimination?": a guess that reads as news is no guess), an over or under "Won the Elimination: over or under 6.5
 *  times?". Its id stays, so a parlay's or a ticket's legs still name it. */
const whoAsk = (label, take) => (take !== 'count' && askOfMoment(label, take || 'who')) || `${MOMENT_ASKS[take] || MOMENT_ASKS.who}: ${label}?`;
function askAbout(q, m, pg) {
  const label = String(m.label || m.id).replace(/[.?!]\s*$/, '').trim();
  const ask = q.settle.take === 'happened' ? happensAsk(label, '', whenAsked(q, pg)) : q.answer === 'overUnder' && typeof q.line === 'number' ? `${label}: over or under ${q.line} times?` : whoAsk(label, q.settle.take);
  return { ...q, ask: ask.slice(0, 200), settle: { ...q.settle, moment: m.id } };
}

/** A spec's lists of moments held to the ones this season's research answers (a card's lines, only these): the tracker's games name
 *  Survivor's moments, and a season's rulebook may not have all of them. The engine refuses a moment the season doesn't have.
 *  `chosen`: the moment a base that leaves it open was given (the starter's pick, or the one Describe heard), never swapped for the
 *  season's own: one the season doesn't track stays, for our check to refuse and Describe to offer adding. */
function fitMoments(s, pg, chosen = null, teams = false, asks = 0) {
  if (!pg || !Array.isArray(pg.moments) || !pg.moments.length) return s;
  const have = new Set([...pg.moments.map((m) => m.id), ...((pg.ctx && pg.ctx.moments) || []).map((m) => m.id)]);
  if (isObj(s.card) && Array.isArray(s.card.of)) {
    const named = s.card.of.length;
    s.card.of = s.card.of.filter((id) => have.has(id));
    // BACKLOG 404: a card left with fewer moments than it draws each episode (Objectives', Prop bets' and Rotating host's lists are
    // Survivor's) draws from the season's own: the base's that it has first, then its others in the rulebook's order, as many as the
    // base names (at least the card's lines, at most the engine's 40). A card of objectives (hits counted) leaves out a moment the
    // rulebook scores as a penalty, as the engine's momentWorth does: a penalty is no objective. Two to draw from at the least, as
    // the card change asks, and its lines each episode no more than there are.
    const each = isInt(s.card.each, 1) ? s.card.each : 1;
    if (s.card.of.length < each) {
      const goals = isObj(s.score) && s.score.hits !== undefined;
      const more = pg.moments.filter((m) => !s.card.of.includes(m.id) && (!goals || worthOf(m) > 0)).map((m) => m.id);
      const of = [...s.card.of, ...more].slice(0, Math.min(S.MAX_ONLY, Math.max(named, each)));
      if (of.length >= 2) s.card = { ...s.card, each: Math.min(each, of.length), of };
    }
  }
  if (isObj(s.score) && Array.isArray(s.score.only)) s.score.only = s.score.only.filter((id) => have.has(id));
  if (Array.isArray(s.stages)) s.stages.forEach((x) => isObj(x.game) && fitMoments(x.game, pg, chosen, teams, asks));
  // A question about a moment this show doesn't have (Survivor's immunity on The Traitors) is asked about the season's own instead
  // (BACKLOG 404, the user's direction of 2026-12-06: a card adapts rather than drops): its biggest moment not already asked about
  // (askFirst), so the Prediction sheet still asks three things and a parlay keeps both legs. One left with no moment to ask about
  // leaves, and a ticket's legs with it; a ticket left with fewer than two legs goes too (B1: a base written for Survivor carries to
  // every show by its own moments). Unless the game can't play without it (all it asks, or a parlay's leg): then it stays, and
  // unfitWhy says why.
  if (Array.isArray(s.ask) && s.ask.length) {
    const missing = (q) => isObj(q) && isObj(q.settle) && typeof q.settle.moment === 'string' && !have.has(q.settle.moment);
    const legs = new Set((isObj(s.score) && Array.isArray(s.score.parlays) ? s.score.parlays : []).flatMap((p) => (isObj(p) && Array.isArray(p.of) ? p.of : [])));
    const alone = !s.ask.some((q) => !missing(q));
    const needed = (q) => missing(q) && (alone || legs.has(q.id));
    // The base's own moment, never one someone chose (`chosen`).
    const swappable = (q) => missing(q) && q.settle.moment !== chosen;
    if (s.ask.some(swappable)) {
      const asked = new Set(s.ask.filter((q) => !missing(q) && isObj(q.settle) && typeof q.settle.moment === 'string').map((q) => q.settle.moment));
      const next = (q) => {
        if (q.settle.take === 'who' && q.answer === 'person' && q.asked === 'each' && !winsOften(pg, teams)) return { ...q, ask: 'Who goes home?', settle: { by: 'results', take: 'out' } };
        // A yes or no is only asked of what's anybody's guess (wondered). None left: who wins the next thing somebody wins ("Who wins the Gulag?", where whether somebody does is yes nine times in ten), who does the next thing that's always done, or one question fewer.
        const whether = q.settle.take === 'happened' && q.answer === 'yesNo' && q.asked === 'each';
        const m = (whether ? wondered(pg, teams) : askFirst(pg, q.settle.take, teams)).find((x) => !asked.has(x.id)) || null;
        const wins = () => (askable(pg, 'who', teams).find((x) => x.at[0] >= 3 && !asked.has(x.m.id)) || {}).m
          // (One that's new this season, on every episode: none of its others can say how often.)
          || biggestFirst(pg).find((x) => x.each && worthOf(x) > 0 && WINS.test(String(x.label || '')) && !asked.has(x.id) && pg.ctx && isObj(pg.ctx.often) && isObj(pg.ctx.often.moments) && !pg.ctx.often.moments[x.id]);
        // Nothing else to win: who it is that does what's done most episodes, or that there's always somebody for.
        const other = () => (askable(pg, 'who', teams).find((x) => !asked.has(x.m.id) && !isSmallPrint(saidOf(x.m) || '') && !/^(?:get votes|vote|share|earn money)\b/i.test(saidOf(x.m) || '') && (x.at[0] >= 2 || (x.at[0] >= 0 && !(pg.ctx && isObj(pg.ctx.often)) && ALWAYS.test(saidOf(x.m) || '')))) || {}).m;
        const who = whether && !m && (wins() || other());
        if (who) {
          asked.add(who.id);
          const split = (s.ask.find((x) => isObj(x) && x.answer === 'person' && isObj(x.split)) || {}).split;
          return askAbout({ ...q, answer: 'person', ...(split && q.wager !== undefined ? { split: { ...split } } : {}), settle: { by: 'moment', take: 'who' } }, who, pg);
        }
        // (A kind whose own name says how many it asks (`asks`: Three guesses) asks that many: the nearest there is to anybody's guess.)
        const nearest = () => (asks && s.ask.length <= asks && askable(pg, 'happened', teams).filter((x) => x.at[0] >= 0 && !asked.has(x.m.id) && saidOf(x.m) && !isSmallPrint(saidOf(x.m)) && !KNOWN.test(saidOf(x.m)))
          .sort((a, b) => b.at[0] - a.at[0] || b.at[1] - a.at[1] || a.i - b.i)[0] || {}).m;
        const any = m || (whether && nearest()) || (whether && needed(q) && askFirst(pg, 'happened', teams).find((x) => !asked.has(x.id)));
        if (any) asked.add(any.id);
        return any ? askAbout(q, any, pg) : q;
      };
      s.ask = s.ask.map((q) => (swappable(q) ? next(q) : q));
    }
    // Who goes home asked twice (nothing else there's worth asking): each of the first two ways it happens, or only the once.
    const gone = s.ask.filter(asksWhoGoes);
    const ways = (pg.ways || []).slice(0, 2);
    const twice = gone.length > 1 && ways.length < 2 ? gone.slice(1) : [];
    if (gone.length > 1 && ways.length > 1) s.ask = s.ask.map((q) => ((w) => (w ? { ...q, ask: askOfWay(w.word).who, settle: { ...q.settle, ways: [...w.exits] } } : q))(ways[gone.indexOf(q)]));
    const kept = s.ask.filter((q) => (!missing(q) || needed(q)) && (!twice.includes(q) || legs.has(q.id)));
    if (kept.length && kept.length < s.ask.length) {
      const ids = new Set(kept.map((q) => q.id));
      s.ask = kept
        .map((q) => (isObj(q.settle) && Array.isArray(q.settle.of) ? { ...q, settle: { ...q.settle, of: q.settle.of.filter((id) => ids.has(id)) } } : q))
        .filter((q) => !(isObj(q.settle) && Array.isArray(q.settle.of) && q.settle.of.length < 2));
    }
  }
  return s;
}
/** Who goes home, asked of one person each episode, counting every way out. */
const asksWhoGoes = (q) => isObj(q) && !q.own && q.answer === 'person' && q.asked === 'each' && q.each === undefined && isObj(q.settle) && q.settle.by === 'results' && q.settle.take === 'out' && q.settle.ways === undefined;
/** A sheet of several guesses on a show with two or more ways to send someone home (docs/PLAN-at-risk.md; the user, 2026-12-15: "i
 *  wouldnt have just eliminated and instead have it split"): who goes home is asked once for each way ("Who's murdered?", "Who's
 *  banished?"), in the order they come in an episode, and the sheet stays as long as it was (its last moment makes room). A game with
 *  one guess, a bet, a parlay or a shared pot keeps its one question, with which ways count a tap away. */
function fitWays(s, pg) {
  const ways = (pg && pg.ways) || [];
  if (ways.length < 2) return s;
  if (Array.isArray(s.stages)) {
    s.stages.forEach((x) => isObj(x.game) && fitWays(x.game, pg));
    return s;
  }
  const list = asks(s);
  const at = list.findIndex(asksWhoGoes);
  const plain = list.every((q) => q.wager === undefined && q.share === undefined && !q.rollover && q.answer !== 'ticket' && q.card === undefined);
  if (!isQuestions(s) || at < 0 || list.length < 3 || !plain || s.score.bank || (Array.isArray(s.score.parlays) && s.score.parlays.length)) return s;
  const q = list[at];
  const apart = ways.map((w) => ({ ...clone(q), id: `${q.id}-${w.id}`.slice(0, 40), ask: askOfWay(w.word).who, settle: { ...q.settle, ways: [...w.exits] } }));
  const out = [...list.slice(0, at), ...apart, ...list.slice(at + 1)];
  for (let i = out.length - 1; i >= 0 && out.length > Math.max(list.length, ways.length); i--) if (isObj(out[i].settle) && out[i].settle.by === 'moment') out.splice(i, 1);
  s.ask = out;
  return s;
}
/** A question's own way with a team: while they play in teams nobody can win it alone, so it's asked of the teams, by the show's own word for one ("Which tribe wins immunity?"), where the show says which team won it (teamsOwn). Half what somebody by name is worth: it's one of two or three. */
function ofTeams(q, pg) {
  const { teams, ...x } = q;
  void teams;
  const st = isObj(q.settle) ? q.settle : {};
  const fits = q.answer === 'person' && q.asked === 'each' && q.each === undefined && q.over === undefined && q.card === undefined && (q.pick === undefined || q.pick === 1) && st.by === 'moment' && st.take === 'who';
  const own = fits && typeof st.moment === 'string' ? teamsOwn((pg && pg.moments || []).find((m) => m.id === st.moment), pg) : null;
  if (!own) return x;
  const label = own.label, word = pg.ctx && pg.ctx.group ? String(pg.ctx.group).toLowerCase() : String(label).split(' ')[0].toLowerCase();
  const ask = /^Who wins /.test(q.ask) ? q.ask.replace(/^Who/, `Which ${word}`) : askOfMoment(`Team ${String(label).replace(/^\S+ /, '')}`, 'who').replace(/^Which team/, `Which ${word}`);
  return { ...x, teams: { moment: own.id, ask, ...(q.points > 1 ? { points: Math.ceil(q.points / 2) } : {}) } };
}
/** A bet paying by how likely it is, with what it goes by: how often a yes or no's been on the show, and how many it usually is at once for somebody by name (ctx.often). Nothing to go by: even money, and one. */
function byLikely(q, pg) {
  const { usual, record, ...x } = q;
  void usual;
  void record;
  if (q.odds !== 'likely' || q.answer === 'ticket') return x;
  const often = pg && pg.ctx && isObj(pg.ctx.often) ? pg.ctx.often : null;
  const st = isObj(q.settle) ? q.settle : {};
  // (Somebody by name for something that's new this season: as many of them as usually go home, so a pair of winners isn't paid as one.)
  const at = often && st.by === 'moment' && isObj(often.moments) ? often.moments[st.moment] || { many: often.leave || 1 } : null;
  const m = st.by === 'moment' && st.take === 'happened' && ((pg && pg.moments) || []).find((x) => x.id === st.moment);
  const n = q.answer === 'yesNo' ? m && shareOf(m, pg) : st.by === 'results' && st.take === 'out' && !st.ways ? often && often.leave : at && at.many;
  // Who something happens to: by who keeps doing it too, as the season goes (who goes home never happens twice).
  const by = q.answer === 'person' && st.by === 'moment' && st.take === 'who' ? { ...x, record: true } : x;
  return typeof n === 'number' ? { ...by, usual: q.answer === 'yesNo' ? n : Math.max(1, Math.min(S.MAX_PICK, n)) } : by;
}
/** Every question of a new game, each fitted to the show. */
const fitBets = (s, pg, teams) => ({ ...s, ask: asks(s).map((q) => (teams ? ofTeams(byLikely(q, pg), pg) : byLikely(q, pg))) });
/** Which way out a list of exits is, by its id on this page ('all' for every one). */
const wayOf = (exits, pg) => {
  if (!Array.isArray(exits)) return 'all';
  const w = ((pg && pg.ways) || []).find((x) => x.exits.length === exits.length && x.exits.every((e) => exits.includes(e)));
  return w ? w.id : 'all';
};
/** The ways out to choose from on this page: any of them, or one ("Murdered", "Banished"). */
const wayOptions = (pg) => [['all', 'Any'], ...((pg && pg.ways) || []).map((w) => [w.id, w.word.charAt(0).toUpperCase() + w.word.slice(1)])];
/** A question about who goes home in the words of the ways it counts: "Who goes home?" is "Who's banished?", "likely to go home" is
 *  "likely to be banished"; someone's own words stay. */
function wayWords(ask, was, now) {
  const said = (w) => { const x = askOfWay(w); return [`who${x.who.slice(3, -1)}`, x.to]; };
  // (A game made before they were said as still to come has them as they were: "Who's lost The Jungle?".)
  const from = was ? [[said(was)[0], 'who goes home'], [`who's ${was}`, 'who goes home'], [said(was)[1], 'to go home'], [`to be ${was}`, 'to go home']] : [];
  const to = now ? [['who goes home', said(now)[0]], ['to go home', said(now)[1]]] : [];
  return [...from, ...to].reduce((t, [a, b]) => t.replace(new RegExp(a, 'i'), (m) => (m.charAt(0) === m.charAt(0).toUpperCase() ? b.charAt(0).toUpperCase() + b.slice(1) : b)), ask);
}
/** The moment a base that leaves it open starts on (the starter picks it first): the one asked for, else the season's first. */
function openMoment(s, moment, pg) {
  if (!moment) return s;
  if (isObj(s.score) && Array.isArray(s.score.only) && s.score.only.length === 1) {
    s.score.only = [moment];
    if (isObj(s.score.points) && Object.keys(s.score.points).length <= 1) s.score.points = { [moment]: unitOf(s, pg) };
  }
  // It asks about the moment it's settled by, in the season's own words for it: "Who cries the most?" was asked of who won the most rewards.
  const label = moment !== 'cried' && ((pg && pg.moments) || []).find((m) => m.id === moment)?.label;
  for (const q of asks(s)) {
    if (!q.settle || q.settle.by !== 'moment' || q.settle.take !== 'most') continue;
    q.settle.moment = moment;
    if (label) q.ask = whoAsk(label, 'most');
  }
  return s;
}

/** A draft where nobody shares a castaway, fitted to who's left: each of you picks as many as the castaways still in allow (two at
 *  least), else it's shared (roll.js's Outlast does the same: exclusiveFits). Said on the base's screen by Your team's line, never
 *  switched after the starter has chosen. */
function fitCouch(s, pg) {
  if (Array.isArray(s.stages)) {
    let fitted = null;
    s.stages.forEach((x) => {
      if (isObj(x.game)) fitted = fitCouch(x.game, pg) || fitted;
    });
    return fitted;
  }
  const g = isObj(s.get) ? s.get : null;
  if (!g || g.by !== 'draft' || g.own === 'shared' || !pg || !isInt(pg.couch, 1) || !isInt(pg.pool, 1)) return null;
  const each = isInt(g.each, 1) ? g.each : 3;
  if (S.covers({ pool: pg.pool, people: pg.couch, each })) return null;
  const most = Math.floor(pg.pool / pg.couch);
  // Fewer each, while each can have two (an auction too: bidding needs castaways nobody else can have, not more of them, BACKLOG 405);
  // else shared, drafted in private.
  if (most >= 2) s.get = { ...g, each: most };
  else s.get = { ...g, own: 'shared', order: g.order === 'auction' ? 'blind' : 'blind', ...(g.order === 'auction' ? { budget: undefined } : {}) };
  if (isObj(s.count)) {
    const n = s.get.each;
    if (isInt(s.count.start, 1) && s.count.start >= n) s.count = { ...s.count, start: Math.max(1, n - 1) };
    if (isInt(s.count.best, 1) && s.count.best > n) s.count = { best: n };
  }
  if (s.get.budget === undefined) delete s.get.budget;
  return { each, to: s.get.own === 'shared' ? 'shared' : s.get.each, pool: pg.pool, people: pg.couch };
}

/** The season's phases as our check reads them (ids), or null where its ctx has none to hold a phase to (a sport's). */
const phaseIds = (pg) => (pg && isObj(pg.ctx) && Array.isArray(pg.ctx.phases) ? pg.ctx.phases.map((p) => (isObj(p) ? p.id : p)) : null);
/** A `{ phase }` the season doesn't have, by its phases' ids. */
const phaseGone = (at, ids) => !!ids && isObj(at) && typeof at.phase === 'string' && !ids.includes(at.phase);

/** BACKLOG 404: where a base splits the season at a stage this season doesn't have (Survivor's merge: where Two halves' second game
 *  starts, where Last one standing's buyback ends), it splits at the season's own: its next stage still to come (roll.js's redraft
 *  takes the same, and names the games around it the same way); else, when the season's length is known, at the middle of the game
 *  (the first episode of its second half, as roll.js's half of what's left counts it), the games named for the halves. Else a
 *  buyback takes the engine's own default, any time (schema.js BUYBACK: the user's), so the card still plays; a second game has
 *  nowhere to start, so it stays as it was and unfitWhy says why. Survivor's merge is one of its phases: its games are never touched. */
function fitPhases(s, span, pg) {
  const ids = phaseIds(pg);
  if (!ids) return s;
  const later = pg.later && pg.later[0];
  // From `from` to `to` (the season's end when it isn't a number, if its length is known): the first episode of the second half.
  const middle = (from, to) => {
    const end = isInt(to, 1) ? to : isInt(pg.left, 1) && isInt(pg.from, 1) ? pg.from + pg.left - 1 : null;
    return isInt(from, 1) && isInt(end, 1) && end > from ? from + Math.ceil((end - from + 1) / 2) : null;
  };
  if (Array.isArray(s.stages)) {
    const first = s.stages[0] && isObj(s.stages[0].game) && isObj(s.stages[0].game.span) ? s.stages[0].game.span.from : null;
    s.stages.forEach((st, k) => {
      const sp = k > 0 && isObj(st.game) && isObj(st.game.span) ? st.game.span : null;
      if (!sp || !phaseGone(sp.from, ids)) return;
      // A game in stages runs to the season's end (its span's end isn't one of its stages'), so its middle is the season's.
      const mid = later ? null : middle(first, null);
      if (!later && !mid) return;
      st.game.span = { ...sp, from: later ? { phase: later.id } : mid };
      s.stages[k - 1].name = later ? `Before ${later.name}`.slice(0, S.MAX_STAGE_NAME) : 'First half';
      st.name = later ? String(later.name).slice(0, S.MAX_STAGE_NAME) : 'Second half';
    });
    return s;
  }
  const b = isObj(s.score) && isObj(s.score.buyback) ? s.score.buyback : null;
  if (b && phaseGone(b.before, ids)) {
    const mid = later ? null : middle(isObj(s.span) ? s.span.from : null, isObj(s.span) ? s.span.to : null);
    s.score.buyback = { ...b, before: later ? { phase: later.id } : mid ? { episode: mid } : S.BUYBACK.before };
  }
  return s;
}

/** Why a base's game, fitted to this season, still names something the season doesn't have (BACKLOG 404): the gallery's line for a
 *  card that doesn't play here, in place of our check's (which names the base's own, Survivor's: "merged", "idolPlayed"). Null
 *  when it names nothing missing (any other problem is our check's to say). */
function unfitWhy(s, pg) {
  if (!pg || !isObj(s) || !Array.isArray(pg.moments)) return null;
  const ids = phaseIds(pg);
  const have = new Set([...pg.moments.map((m) => m.id), ...((pg.ctx && pg.ctx.moments) || []).map((m) => m.id)]);
  const NO_STAGE = "This season has no stage still to come, and its length isn't known yet";
  const games = Array.isArray(s.stages) ? s.stages.map((x) => x && x.game).filter(isObj) : [s];
  for (const [k, g] of games.entries()) {
    if (k > 0 && isObj(g.span) && phaseGone(g.span.from, ids)) return `${NO_STAGE}, so there's nowhere to split it`;
    if (asks(g).some((q) => isObj(q.settle) && typeof q.settle.moment === 'string' && !have.has(q.settle.moment))) return "This season's research answers no moment to ask it about";
    const card = isObj(g.card) && Array.isArray(g.card.of) ? g.card : null;
    if (card && (card.of.length < (isInt(card.each, 1) ? card.each : 1) || card.of.some((id) => !have.has(id)))) return "A card needs two or more moments this season's research answers to draw from";
  }
  return null;
}

/** A base's game on a span: its spec expanded, the span set unless it's a game in stages (each stage has its own); its moments held
 *  to the season's; a base that leaves its moment open starts on `moment` (or the season's first); a draft fitted to who's left; a
 *  stage of the season it names that this season doesn't have, at the season's own (fitPhases), and why not when it can't be. */
/**
 * A show whose results don't say who goes home (Below Deck: people leave, nobody's voted out) asks about what its own episodes do hold:
 * each "Who goes home?" becomes who does one of the season's moments, a different one each time, with the question's own stakes, shares and
 * rollovers kept. So a sheet, a bank, a pot or playing together is there on any show (the user, 2026-12-23: "the user doesn't have a glance
 * of what's possible"), never only on one with a vote. A call on who wins has nothing to stand in for it: its game stays off.
 */
function fitResults(s, pg) {
  if (pg.results || pg.sport || !isObj(s) || !Array.isArray(s.ask)) return;
  // (What most of you will say needs no results, only a question somebody here could be the answer to.)
  for (const q of asks(s)) if (isObj(q.settle) && q.settle.by === 'players' && q.answer === 'person') q.ask = String(q.ask).replace(/^Who goes home\?/, 'Who has the best episode?');
  const used = new Set(asks(s).map((q) => isObj(q.settle) && q.settle.moment).filter(Boolean));
  const said = askFirst(pg, 'who').filter((m) => m.answeredBy === 'research' && m.label && worthOf(m) > 0);
  if (!said.length) return;
  for (const q of asks(s)) {
    if (!isObj(q.settle) || q.settle.by !== 'results' || q.settle.take !== 'out' || q.asked !== 'each' || q.answer !== 'person') continue;
    const next = said.find((m) => !used.has(m.id)) || said[0];
    used.add(next.id);
    Object.assign(q, askAbout({ ...q, settle: { by: 'moment', take: 'who' } }, next));
  }
}

/** A kind as it is on this season: where nobody's voted out, one that was about who is goes by what people do (`stays`: its game and its words there); where there's no merge to come, what one would have
 *  done then it does halfway (`half`). */
const baseHere = (base, pg) => (!base || !pg || pg.sport ? base : base.stays && !pg.results ? { ...base, ...base.stays } : base.half && pg.results && !mergeAhead(pg) ? { ...base, ...base.half } : base.few && picksHere(pg) === 2 ? { ...base, ...base.few } : base);
/** Whether anything anybody does in an episode scores here: on a story or a talk show nothing does. */
const scores = (pg) => !!pg && !(pg.ctx && pg.ctx.story === true) && pg.moments.some((m) => worthOf(m) > 0);
/** Whether Start a game has stopped leading with a kind here (note 1221: played over every season there is, and on every kind of show, another was better at the same thing): it isn't on the wall, and it's
 *  made still by typing it. 'scored': only where something scores (Read each other needs no answer from the show, which is all there is on a story). 'along': it's one for the watch along, on any show. */
const goneHere = (base, pg) => (!base || !base.gone || (pg && pg.sport) ? null : base.gone === 'along' ? 'along' : pg && (base.gone !== 'scored' || scores(pg)) ? 'typed' : null);
/** How many to pick an episode (`few`): one where at least two people in three score in an ordinary one, two where fewer do, so a pick isn't worth nothing half the time; two till there's something to go by. */
const MOST_SCORE = 2 / 3;
const picksHere = (pg) => (pg.ctx && isObj(pg.ctx.often) && pg.ctx.often.scoring >= MOST_SCORE ? 1 : 2);
/** How many episodes a game started on `span` has in it, where the season's length is known. */
const nightsIn = (span, pg) => {
  const from = span && isInt(span.from, 1) ? span.from : pg && pg.from;
  const end = span && isInt(span.to, 1) ? span.to : pg && isInt(pg.left, 1) && isInt(pg.from, 1) ? pg.from + pg.left - 1 : null;
  return isInt(from, 1) && isInt(end, 1) && end >= from ? end - from + 1 : null;
};
/** What this show leads with for a game this long, and the order of the rest (leads.js). By its seasons gone by; one with none, by what its rules say of an ordinary episode (ctx.usual). `part`: what an episode's called. */
const leadsHere = (pg, span, part) => {
  const ctx = (pg && pg.ctx) || {};
  // (An award show's one night has its own first: who wins each award.)
  if (ctx.awards === true) return null;
  const often = isObj(ctx.often) ? ctx.often : null, usual = isObj(ctx.usual) ? ctx.usual : {};
  const goes = !pg.results ? 0 : often ? (often.week ?? often.goes ?? 1) : usual.goes === false ? 0 : 1;
  return leadsOf({ scores: scores(pg), goes, most: often ? often.scoring >= MOST_SCORE : usual.scoring === true, pool: isInt(pg.pool, 1) ? pg.pool : null, people: dealtTo(pg), nights: nightsIn(span, pg), picks: picksHere(pg), ...(part ? { part } : {}) });
};
/** How many a deal is between: all of you and the computer's, two at the least. */
const dealtTo = (pg) => Math.max(2, (isInt(pg.couch, 1) ? pg.couch : 1) + (isInt(pg.bots, 1) ? pg.bots : 0));
/** Everybody dealt out evenly (`deal`): as many each as there are to go round. */
function dealOut(s, pg) {
  const people = dealtTo(pg);
  if (!isInt(pg.pool, 1) || pg.pool < people) return;
  const best = isObj(s.count) && s.count.best !== undefined;
  const each = Math.min(best ? S.MAX_STARTERS : S.MAX_TEAM, Math.floor(pg.pool / people));
  s.get = { ...s.get, each };
  if (best) s.count = { best: each };
}
/** How many lives all of you start with against the show (lives.js): what makes it about even for this many of you, over this long, with this many people left. */
const livesFor = (span, pg) => evenLives({ people: isInt(pg.couch, 1) ? pg.couch + (isInt(pg.bots, 1) ? pg.bots : 0) : 2, left: pg.pool, nights: nightsIn(span, pg), goes: pg.ctx && isObj(pg.ctx.often) ? pg.ctx.often.goes : null });
/** The stage a season's merge is (everybody on their own from it on, and a jury from then), still to come. */
const mergeAhead = (pg) => (pg && pg.results && !pg.sport && Array.isArray(pg.later) ? pg.later.find((p) => p.merge) || null : null);
/** When everybody's team is filled up again: at the merge, in a game that gets to it; with no merge to come, halfway through one long enough to have a halfway. Null: never. */
const fillsUpAt = (span, pg) => {
  const merge = mergeAhead(pg);
  if (merge) return span && isInt(span.to, 1) ? null : { phase: merge.id };
  const at = pg && pg.results && !pg.sport && !(span && isObj(span.to)) ? S.halfwayAt(span && isInt(span.from, 1) ? span.from : pg.from, nightsIn(span, pg)) : null;
  return at === null ? null : { episode: at };
};

/**
 * A game after something it was worked out from has changed (`was`, `wasPg`: it before, and the page then): how many of you there are, the computer's counted, or how long it is. Its lives (all together),
 * a deal's so many each, and the halfway everybody fills up at are worked out again, each only where it still stood at what we'd worked out, so one they set themselves is theirs.
 */
function refit(spec, was, wasPg, pg) {
  if (!isObj(spec) || !isObj(was) || !wasPg || !pg || pg.sport) return spec;
  let s = spec;
  if (isObj(s.rank) && s.rank.by === 'coop' && isObj(was.score) && s.score.lives === was.score.lives && s.score.lives === livesFor(was.span, wasPg)) {
    const lives = livesFor(s.span, pg);
    if (lives !== s.score.lives) s = { ...s, score: { ...s.score, lives } };
  }
  if (isObj(s.get) && s.get.order === 'draw' && s.get.own === 'exclusive' && isObj(was.get) && s.get.each === was.get.each) {
    const each = (page) => { const x = { get: { each: null }, count: s.count }; dealOut(x, page); return x; };
    const [a, b] = [each(wasPg), each(pg)];
    if (a.get.each === s.get.each && b.get.each && b.get.each !== s.get.each) s = { ...s, get: { ...s.get, each: b.get.each }, count: b.count };
  }
  const from = isObj(s.extras) && isObj(s.extras.waivers) && isObj(s.extras.waivers.from) ? s.extras.waivers.from.episode : undefined, had = fillsUpAt(was.span, wasPg);
  if (isInt(from, 1) && had && had.episode === from) {
    const at = fillsUpAt(s.span, pg);
    s = { ...s, extras: { ...s.extras, waivers: at ? { ...s.extras.waivers, from: at } : { ...S.NO_WAIVERS } } };
  }
  return s;
}

function baseSpec(given, span, pg, moment) {
  const base = baseHere(given, pg);
  if (!base || !base.spec) return null;
  let s = expand(base.spec);
  const open = base.moment ? moment || (pg && pg.moments[0] && pg.moments[0].id) || null : null;
  if (base.moment) s = openMoment(s, open, pg);
  // One episode's count is a small one: 6.5 is a season's.
  if (span && span.to != null && span.from === span.to && !(pg && pg.sport)) for (const q of asks(s)) if (q.answer === 'overUnder' && isObj(q.settle) && q.settle.by === 'moment' && q.line > 1.5) [q.ask, q.line] = [String(q.ask).replace(' this season', '').replace(String(q.line), '1.5'), 1.5];
  if (pg) fitResults(s, pg);
  if (pg) fitMoments(s, pg, open, base.teams, base.asks);
  if (pg) fitWays(s, pg);
  if (pg && asks(s).length) s = fitBets(s, pg, base.teams);
  // How a draft was fitted to who's left: the screen's note (Your team's line), never part of the game.
  if (pg && base.deal) dealOut(s, pg);
  const fitted = pg ? fitCouch(s, pg) : null;
  // All together, where somebody goes home: as many lives as make it about even.
  if (pg && base.together) s.score = { ...s.score, lives: livesFor(span, pg) };
  // Back up to three at the merge, in a game that gets to it; on a show with none, halfway.
  if (pg && base.refill && S.waiversFit(s)) { const at = fillsUpAt(span, pg); if (at) s = refillAt(s, at); }
  if (pg) s = fitCouchWord(s, pg);
  if (fitted) Object.defineProperty(s, '__fitted', { value: fitted, enumerable: false });
  // No new game has side bets (BACKLOG 607), whatever its preset carried.
  noSideBets(s);
  S.newTies(s);
  if (Array.isArray(s.stages)) {
    // A game in stages starts its first stage from the span's start.
    const first = s.stages[0];
    if (first && isObj(first.game) && span && isInt(span.from, 1)) first.game.span = { ...(first.game.span || {}), from: span.from };
    s.stages = s.stages.map((st) => ({ ...st, game: expand(st.game) }));
  } else if (span) s.span = { from: span.from, to: span.to === undefined ? null : span.to };
  if (pg) {
    fitPhases(s, span, pg);
    // Why it still can't be this season's game: the gallery's line for it, never part of the game.
    const unfit = unfitWhy(s, pg);
    if (unfit) Object.defineProperty(s, '__unfit', { value: unfit, enumerable: false });
  }
  return s;
}

/** Where our check says a base's game names a stage, a moment, a card's moments or a parlay's leg the season doesn't have (BACKLOG
 *  404's gaps, as unfitWhy says them), in the game or one of its stages. */
const UNFIT_AT = /^(stages\[\d+\]\.game\.)?(span\.(from|to)\.phase|score\.buyback\.before|ask\[\d+\]\.settle\.moment|card\.(of|each)|score\.parlays)/;
/** Why a base doesn't play here, for its line: the season's own reason where it has one (nobody goes home, no jury: the card stays
 *  off with it, BACKLOG 404), else what the season lacks for it in its own words (unfitWhy), else our check's. */
function whyOff(spec, v, pg) {
  const first = v.problems[0] || v.waits[0] || "Our check doesn't place it";
  if (!spec || !spec.__unfit) return first;
  let own = null;
  try {
    own = S.specProblems(spec, (pg && pg.ctx) || {}).find((p) => !UNFIT_AT.test(String((p && p.at) || '')));
  } catch {
    own = null;
  }
  return own ? own.problem || String(own) : spec.__unfit;
}

/**
 * Whether a game is about who goes home or who's left, and nothing else in it moves: somebody standing or lasting is what scores, or every question it asks is who goes. The one place that's
 * decided. Read of a game as it's fitted to a season, it says what happens in it there (a pot on a show where nobody's voted out asks about one of its moments, so it isn't); of a kind's own, what
 * its words and its picture are about (play/surprise.tsx).
 */
const GOES = ['out', 'order', 'outlast'];
function aboutLeaving(spec) {
  if (!isObj(spec)) return false;
  if (Array.isArray(spec.stages)) return spec.stages.length > 0 && spec.stages.every((x) => isObj(x) && aboutLeaving(x.game));
  const s = expand(spec);
  const by = isObj(s.score) ? s.score.by : null;
  if (by === 'survive' || by === 'place') return true;
  return by === 'answers' && asks(s).length > 0 && asks(s).every((q) => isObj(q.settle) && q.settle.by === 'results' && GOES.includes(q.settle.take));
}

/** Whether what people do in an episode is all a game goes by: their points, or questions a moment settles ("Who does it most", over or under, a ticket of those, the show's calls:
 *  a preset, whose one ask is the preset's own). */
const byDeeds = (s) => byMoments(s) || (s.preset === 'weekly-calls' && !asks(s).length) || (asks(s).length > 0 && asks(s).every((q) => isObj(q.settle) && ['moment', 'calls', 'legs'].includes(q.settle.by)));

/** What plays on an award show (docs/PLAN-award-shows.md): one night with nobody in a cast, so nobody to draft, pick or vote on. */
const AWARD_NIGHT = new Set(['winners', 'films-hat', 'bingo']);
/** ...and of those, what's played with who's nominated. */
const AWARD_GAMES = new Set(['winners', 'films-hat']);

/** Every base on this page, each as the gallery shows it: plays (its square), why not (left off the page), coming (dashed),
 *  needs (dashed, with what it needs); `gone`: it plays, and isn't led with (goneHere). `span` is the stretch a season game starts on (the rest of the season by default). */
function galleryFor(page, span) {
  const pg = isObj(page) && page.ctx && page.from ? page : pageFacts(page);
  const season = span || { from: pg.from, to: null };
  const next = { from: pg.from, to: pg.from };
  return BASES.map((b) => {
    const gone = ((g) => (g ? { gone: g } : {}))(goneHere(b, pg));
    if (b.noScreen) return { id: b.id, state: 'off', why: b.noScreen };
    if (b.coming) return { id: b.id, state: 'coming', why: `Coming: ${b.coming}` };
    if (!b.spec) return { id: b.id, state: 'needs', why: b.needs ? `Needs ${b.needs}` : 'Needs its own setup' };
    if (pg.ctx && pg.ctx.awards === true && !AWARD_NIGHT.has(b.id)) return { id: b.id, state: 'off', why: 'An award show has nobody in a cast' };
    // (Its ballot: who's nominated has to be out.)
    if (AWARD_GAMES.has(b.id) && !(pg.ctx && pg.ctx.awards === true)) return { id: b.id, state: 'off', why: 'There are no awards here' };
    if (AWARD_GAMES.has(b.id) && pg.ctx.nominees === false) return { id: b.id, state: 'off', why: 'Who’s nominated isn’t out yet' };
    // (Dealt evenly, by how likely each film's awards are: where there are films, and somebody's said.)
    if (b.id === 'films-hat' && pg.ctx.works === false) return { id: b.id, state: 'off', why: 'What’s nominated here isn’t films or shows' };
    if (b.id === 'films-hat' && pg.ctx.chances === false) return { id: b.id, state: 'off', why: 'Nobody’s said who’s likely to win yet' };
    // ("Who's going home" is that one question: where nobody's voted out it would ask another under that name. The sheet has those.)
    if (b.id === 'out' && !pg.results && !pg.sport) return { id: b.id, state: 'off', why: 'Nobody goes home each episode here' };
    // (On any show with episodes: what might happen in the next one. A sport's are games.)
    if (b.id === 'see' && pg.sport) return { id: b.id, state: 'off', why: "A sport's games are asked about their own way" };
    // (With nobody for some of you it would be a pick in private: another game, under this one's name.)
    if (b.deal && isInt(pg.pool, 1) && pg.pool < dealtTo(pg)) return { id: b.id, state: 'off', why: `There are more of you than people left: ${pg.pool}` };
    const spec = baseSpec(b, b.len === '1 episode' ? next : season, pg);
    // (Nobody in a story is scored by what they did, nor asked about: the few things recaps are sure of make no game of it, and "Began a romance: over or under 6.5 times?" of a children's story is
    //  no question. Unless somebody's added their own to count.)
    // The user, 2026-12-26: "Remember Harry Potter is scripted, so it's not a competition show." One who's killed off is still a story's.
    // (And all of you together against the show is about who goes home, whatever it could ask in its place: it can't be lost there.)
    const still = !pg.results && !pg.sport && (aboutLeaving(spec) || b.together === true);
    if (still && pg.ctx && pg.ctx.story === true) return { id: b.id, state: 'off', why: 'Nobody goes home in a story' };
    // Who stays and who lasts has nothing in it where nobody's voted out.
    if (still) return { id: b.id, state: 'off', why: 'Nobody’s voted out here' };
    if (pg.ctx && pg.ctx.story === true && !pg.ctx.counts && byDeeds(spec)) return { id: b.id, state: 'off', why: 'Nobody in a story is scored by what they do' };
    // Held off by the couch's size (round e2r): its own state, shown with the need and, where computer players play it and enough of
    // them would make up the count, the way in (`bots`: how many).
    // (A kind that's no game with fewer says so itself: `people`.)
    const small = couchProblem(spec, pg) || (isInt(b.people, 2) && couchOf(pg) && couchOf(pg) + (isInt(pg.bots, 1) ? pg.bots : 0) < b.people ? `${b.name} needs ${b.people} or more of you` : null);
    if (small) {
      const need = Number((small.match(/needs (\d+)/) || [])[1]) || 2;
      const short = need - (couchOf(pg) || 1);
      const bots = !botsFit(spec) && short >= 1 && short <= MAX_BOTS ? short : 0;
      return { id: b.id, state: 'small', why: small, need, bots, ...gone };
    }
    const v = check(spec, pg);
    return { id: b.id, state: v.ok ? 'plays' : 'off', why: v.ok ? null : whyOff(spec, v, pg), short: v.short, fitted: spec.__fitted || null, ...gone };
  });
}

// ---------- a base's screen: rows ----------

/** The rows of a base's screen, top to bottom. `headline` rows are always shown; the rest sit under More changes. The play row's
 *  name is the game's own: Your team, Your pick, The questions, Your card. */
const ROWS = [
  { id: 'who', name: "Who's playing", headline: true },
  { id: 'compete', name: 'How you win', headline: true },
  { id: 'bets', name: 'Bets', headline: true },
  { id: 'play', name: 'Your team', headline: false },
  { id: 'scoring', name: 'Scoring', headline: false },
  { id: 'twists', name: 'Twists', headline: false },
  { id: 'season', name: 'Over the season', headline: false },
  { id: 'details', name: 'The details', headline: false },
];
/** The play row's name for this game, and whether it leads (a game of questions leads with its questions). */
function playRow(spec) {
  const k = kindOf(spec);
  if (k === 'draft') return { name: 'Your team', headline: false };
  if (k === 'pick') return { name: 'Your pick', headline: false };
  if (k === 'card') return { name: 'Your card', headline: true };
  if (k === 'squares') return { name: 'Your squares', headline: true };
  if (k === KIND.stages) return { name: 'The stages', headline: true };
  return { name: 'The questions', headline: true };
}

// ---------- controls: small builders ----------

const pathGet = (o, path) => path.split('.').reduce((a, k) => (isObj(a) ? a[k] : undefined), o);
function pathSet(o, path, v) {
  const keys = path.split('.');
  let a = o;
  for (const k of keys.slice(0, -1)) {
    if (!isObj(a[k])) a[k] = {};
    a = a[k];
  }
  if (v === undefined) delete a[keys[keys.length - 1]];
  else a[keys[keys.length - 1]] = v;
  return o;
}
/** A control on one field of the spec: read it (its default when unset), write it (a copy). */
const field = (path, def) => ({ read: (s) => (pathGet(s, path) === undefined ? def : pathGet(s, path)), write: (s, v) => pathSet(clone(s), path, v) });
/** A control on every question asked each episode (or the ones `which` picks): its value is the first one's. */
const onAsks = (key, def, which = (q) => q.asked === 'each' || !q.asked) => ({
  read: (s) => {
    const q = asks(s).find(which);
    return q && q[key] !== undefined ? q[key] : def;
  },
  write: (s, v) => ({ ...clone(s), ask: asks(s).map((q) => (which(q) ? (v === undefined ? Object.fromEntries(Object.entries(q).filter(([k]) => k !== key)) : { ...q, [key]: v }) : q)) }),
});
/** What a bet pays, set on every question at once: what it goes by is put in or taken out with it (byLikely). */
const likelySet = (rw) => ({ ...rw, write: (s, v, pg) => { const t = rw.write(s, v); return { ...t, ask: asks(t).map((q) => (q.wager !== undefined ? byLikely(q, pg) : q)) }; } });
const segment = (id, label, vocab, options, def, rw, more) => ({ id, label, kind: 'segment', vocab, options, def, more: !!more, ...rw });
const chips = (id, label, options, other, def, rw, more) => ({ id, label, kind: 'chips', options, other, def, more: !!more, ...rw });
/** One set in points, written here in steps: what it offers, how far it goes and how it comes are as many points as this game pays beside its own (game-spec/beside.js). */
const paid = (k) => ({ ...k, paid: true });
const inPoints = (k, unit) => {
  if (!k.paid || unit === 1) return k;
  const { min, max, step } = k.other || {};
  return {
    ...k,
    ...(typeof k.def === 'number' ? { def: k.def * unit } : {}),
    ...(k.options ? { options: k.options.map(([v, words, ...rest]) => (typeof v === 'number' ? [v * unit, String(v * unit), ...rest] : [v, words, ...rest])) } : {}),
    ...(k.other ? { other: { ...k.other, min: min > 0 ? min : 0, max: max * unit, ...(step ? { step } : {}) } } : {}),
    ...(k.range ? { range: [k.range[0], k.range[1] * unit] } : {}),
  };
};
const unitOf = (s, pg) => besideUnit(s, !!(pg && pg.sport));
const stepper = (id, label, range, def, rw, more) => ({ id, label, kind: 'stepper', range, def, more: !!more, ...rw });
const toggle = (id, label, def, rw, more) => ({ id, label, kind: 'switch', def, more: !!more, ...rw });
const text = (id, label, max, def, rw, more) => ({ id, label, kind: 'text', max, def, more: !!more, ...rw });
// What a number, a list or a switch can't hold (docs/design-round/game-board-shape.md, "Everything the engine takes"). Each is written whole, so the last tap on it is all of it:
//   counts     some of many, each with how many: { key: n }, only those with any      checklist  some of many, ticked: [key]
//   part       a part of the season still to come, or none of them: 12 | { phase } | null      parts  some of them: [12, 'finale', { phase }]
//   when       a day and a time: an ISO time, or null      amounts  a number for each place: [n]      texts  words for each: ['Reds']
// `optionsFor(pg, s)`: what there is to choose from, [key, words]; a part's are the stages by name, its episodes being the season's own (partsOf). `defFor(s, pg)`, `rangeFor(pg, s)`: how it comes and how
// far it goes, where that's this game's or the sport's to say. `fit(v, s, pg)`: a value our check would take that nobody wants.
const counts = (id, label, optionsFor, rw, more) => ({ id, label, kind: 'counts', vocab: null, options: [], def: {}, more: !!more, optionsFor, ...rw });
const ticks = (id, label, optionsFor, rw, more) => ({ id, label, kind: 'checklist', vocab: null, options: [], def: [], more: !!more, optionsFor, ...rw });
const part = (id, label, rw, more) => ({ id, label, kind: 'part', vocab: null, def: null, more: !!more, optionsFor: stagesOf, ...rw });
const parts = (id, label, rw, more) => ({ id, label, kind: 'parts', vocab: null, def: [], more: !!more, optionsFor: stagesOf, ...rw });
/** The stages still to come, each as a part of the season is said, and its name. */
const stagesOf = (pg) => ((pg && pg.later) || []).map((p) => [{ phase: p.id }, p.name || p.id]);
const day = (id, label, rw, more) => ({ id, label, kind: 'when', vocab: null, def: null, more: !!more, ...rw });
const amounts = (id, label, optionsFor, step, rw, more) => ({ id, label, kind: 'amounts', vocab: null, options: [], def: [], step, more: !!more, optionsFor, ...rw });
// What a control's value is, by its kind (any other's is one plain thing). One of another shape was never on a screen, and it changes nothing (setControl, setQuestion): it comes from a phone, a bot's
// answer, or whoever puts each option of every control on it to see.
const isOne = (v) => v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v);
const isPartOf = (v) => v === 'finale' || isInt(v, 1) || (isObj(v) && typeof v.phase === 'string');
const listOf = (is) => (v) => Array.isArray(v) && v.every(is);
const SHAPES = {
  counts: (v) => isObj(v) && Object.values(v).every((n) => isInt(n, 0)),
  checklist: listOf(isOne),
  part: (v) => v === null || isPartOf(v),
  parts: listOf(isPartOf),
  when: (v) => v === null || (typeof v === 'string' && !Number.isNaN(Date.parse(v))),
  amounts: listOf((n) => Number.isFinite(n)),
  texts: listOf((x) => x === null || x === undefined || typeof x === 'string'),
  moments: (v) => isObj(v) && typeof v.id === 'string',
  stats: (v) => isObj(v) && typeof v.key === 'string',
};
const takesShape = (k, v) => (SHAPES[k.kind] || isOne)(v);
/** A team made this big. A window never swaps more than the team, so one made smaller takes its swaps down with it (a sport's league swaps its whole team); one that swapped all of it still does. */
const teamOf = (s, each) => {
  const next = pathSet(clone(s), 'get.each', each);
  const swaps = pathGet(next, 'extras.waivers.windows.swaps');
  if (holdsPaid(s)) next.count = { best: each };
  return isInt(swaps, 1) && (swaps > each || swaps === pathGet(s, 'get.each')) ? pathSet(next, 'extras.waivers.windows.swaps', each) : next;
};
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/** Two values the same, whatever order an object's keys are in. */
const sameValue = (a, b) => (isObj(a) && isObj(b) ? Object.keys({ ...a, ...b }).every((k) => sameValue(a[k], b[k])) : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => sameValue(x, b[i])) : a === b);
/** The most anybody's priced at: what's said, else what the engine works out from what there is to spend (schema.js ceilingFor). */
const ceilingBy = (s) => (isDraft(s) && isObj(s.get.budget) ? S.ceilingFor(s.get.budget.total ?? S.BUDGET.total, s.get.each, s.get.budget.floor ?? S.BUDGET.floor) : null);
const ceiling = {
  defFor: (s) => ceilingBy(s),
  read: (s) => (isInt(s.get.budget.ceiling, 0) ? s.get.budget.ceiling : ceilingBy(s)),
  write: (s, v) => pathSet(clone(s), 'get.budget.ceiling', v),
};
/** What a sport's rosters list somebody hurt as, the usual ones first. */
const hurtOf = (pg) => (pg && pg.ctx && Array.isArray(pg.ctx.hurt) ? pg.ctx.hurt.map((x) => [x.key, x.label]) : [['IR', 'Injured reserve'], ['O', 'Out']]);
/** The season's own ways to sort its people, each value a key ("gender:Woman") and how more than one is said ("Women"). */
const kindsOfPeople = (pg) => ((pg && pg.properties) || []).flatMap((p) => (p.values || []).map((v) => [`${p.key}:${v}`, (p.plurals && p.plurals[v]) || v, p.key, v]));
/** What a team can be made to have: some of one kind of person; in a sport, of a position or a flex. [key, words, of, value, values] */
const needsFor = (pg) => (pg && pg.sport ? (Array.isArray(pg.needs) ? pg.needs : []).map((p) => [`position:${p.value}`, p.label, 'position', p.value, p.takes]) : kindsOfPeople(pg));
/** Who a game picks from, and it with one part of that set; null leaves that part out. */
const whereOf = (s) => (isObj(s.pool) && isObj(s.pool.where) ? s.pool.where : {});
const putWhere = (s, key, v) => { const { [key]: was, ...where } = whereOf(s); void was; const next = v === null ? where : { ...where, [key]: v }; return { ...s, pool: { of: 'cast', where: Object.keys(next).length ? next : null } }; };
/** Who a game can pick from, by those: every key it leaves in. */
const inPool = (s, pg) => {
  const props = isObj(whereOf(s).props) ? whereOf(s).props : {};
  return kindsOfPeople(pg).filter(([, , key, v]) => !Array.isArray(props[key]) || props[key].includes(v)).map(([id]) => id);
};
/** A sport's places a lineup can have: its own, those this game has, and the flexes a draft can ask for by name. */
const placesOf = (s, pg) => {
  const mine = isObj(s.count) && Array.isArray(s.count.slots) ? s.count.slots : [];
  const known = pg && pg.ctx && Array.isArray(pg.ctx.places) ? pg.ctx.places : [];
  return [...known, ...mine].filter((x, i, xs) => isObj(x) && xs.findIndex((y) => y.label === x.label) === i);
};
/** The parts of a season that count more or less, as they'd be tapped: each episode by its number, the finale, a stage; and by how much. */
const doubledOf = (s, pg) => {
  const { nums } = partsOf(s, pg);
  const out = new Map();
  const put = (at, times) => { const key = isObj(at) ? at.phase : at; if (!out.has(key)) out.set(key, { at, times }); };
  for (const t of isObj(s.score) && Array.isArray(s.score.times) ? s.score.times : []) {
    if (t.finale) put('finale', t.times);
    else if (t.phase) put({ phase: t.phase }, t.times);
    else if (isInt(t.episode, 1)) put(t.episode, t.times);
    else {
      const run = nums.filter((n) => n >= t.from && (t.to == null || n <= t.to));
      // (To the end of the season is through its finale.)
      for (const n of run.length ? run : [t.from]) put(t.to == null && finaleOf(s, pg) && n === nums[nums.length - 1] ? 'finale' : n, t.times);
    }
  }
  return [...out.values()];
};
/** When a square can pay: at the end of each part of its game and at the final (those this game has said, where they're others). */
const paysAt = (s, pg) => {
  const n = (pg && pg.ctx && pg.ctx.periods && pg.ctx.periods.regulation) || 0;
  const mine = (isObj(s.score) && Array.isArray(s.score.pays) ? s.score.pays : []).map((x) => x.at);
  const all = n > 1 && n <= 5 ? [...Array.from({ length: n - 1 }, (_, i) => i + 1), 'final'] : mine;
  return mine.every((at) => all.includes(at)) ? all : mine;
};
/** When a square pays, as its board says it: "Quarter 1", "Half time", "Final". */
const payAt = (at, pg) => {
  const { word = 'part', regulation = 0 } = (pg && pg.ctx && pg.ctx.periods) || {};
  return at === 'final' ? 'Final' : at === 'half' || (regulation > 2 && at === regulation / 2) ? 'Half time' : `${word[0].toUpperCase()}${word.slice(1)} ${at}`;
};
/** Whether its last episode is the show's finale: one that runs to the season's end, where a season has one. */
const finaleOf = (s, pg) => toEnd(s) && !(pg && pg.sport);
/** And written as the engine has them: a run of three or more said once, the rest one by one, each by as much as it was. */
function putDoubles(s, v, pg) {
  const { nums } = partsOf(s, pg);
  const was = doubledOf(s, pg);
  const usual = was.length ? was[0].times : 2;
  const by = (at) => (was.find((x) => sameValue(x.at, at)) || { times: usual }).times;
  const last = nums.length && finaleOf(s, pg) ? nums[nums.length - 1] : null;
  const on = v.map((x) => (x === last ? 'finale' : x)).filter((x, i, xs) => xs.findIndex((y) => sameValue(x, y)) === i);
  const runs = [];
  for (const n of on.filter((x) => isInt(x, 1)).sort((a, b) => a - b)) { const r = runs[runs.length - 1]; if (r && r.to === n - 1 && r.times === by(n)) r.to = n; else runs.push({ from: n, to: n, times: by(n) }); }
  const out = [];
  let finale = on.includes('finale');
  for (const { from, to, times } of runs) {
    if (finale && to === last - 1 && to > from && by('finale') === times) { out.push({ times, from }); finale = false; }
    else if (to - from >= 2) out.push({ times, from, to });
    else for (let n = from; n <= to; n++) out.push({ times, episode: n });
  }
  for (const x of on) if (isObj(x)) out.push({ times: by(x), phase: x.phase });
  if (finale) out.push({ times: by('finale'), finale: true });
  const { times, ...score } = s.score;
  void times;
  return { ...s, score: out.length ? { ...score, times: out } : score };
}
/** What a top scorer can choose from: the whole night, or the moment that's worth most on it. */
const twistsFor = (pg) => [
  { id: 'double', name: 'Double points', times: 2 }, { id: 'half', name: 'Half points', times: 0.5 }, { id: 'triple', name: 'Triple points', times: 3 },
  ...biggestFirst(pg || { moments: [] }).slice(0, 2).map((m) => ({ id: `x3-${m.id}`.replace(/[^\w.-]/g, '-').slice(0, 40), name: `${shortOf(m, S.MAX_TWIST_NAME - 3)} ×3`, times: 3, moment: m.id })),
];
/** A moment in a word or two ("Won the Immunity challenge": "Immunity challenge"), whole words only, no longer than `most`. */
const shortOf = (m, most) => {
  const said = String(m.label || m.id).replace(/^(won|found|got|had|made|received|survived)( (the|an?))? /i, '');
  const words = said.split(' ');
  while (words.length > 1 && words.join(' ').length > most) words.pop();
  const out = words.join(' ').slice(0, most);
  return out[0].toUpperCase() + out.slice(1);
};
/** The twists a game's top scorer has to choose from. */
const twistsOf = (s) => { const of = pathGet(s, 'score.twist.of'); return Array.isArray(of) ? of : []; };
/** The parts of the season this game has: its episodes by their number, where its end's known (`all`: on to the season's own end), and the stages still to come. A sport's page doesn't say how
 *  long its season is: whoever draws one says it (`pg.line`: { next, total, rest }, game-board.ts lineOf). */
function partsOf(s, pg) {
  const span = isObj(s.span) ? s.span : null;
  const line = pg && isObj(pg.line) ? pg.line : null;
  const from = span && isInt(span.from, 1) ? span.from : (line && isInt(line.next, 1) && line.next) || (pg && isInt(pg.from, 1) && pg.from) || 1;
  const end = line && isInt(line.total, 1) ? line.total : pg && isInt(pg.from, 1) && isInt(pg.left, 1) ? pg.from + pg.left - 1 : null;
  const last = span && isInt(span.to, 1) ? span.to : span && isObj(span.to) ? null : end;
  const to = (n) => (n !== null && n >= from ? Array.from({ length: n - from + 1 }, (_, i) => from + i) : []);
  return { nums: to(last), all: to(end === null ? last : Math.max(end, last || 0)), stages: ((pg && pg.later) || []).map((p) => ({ phase: p.id })) };
}
/** Head to head's playoffs: how many episodes they take, one a round; where they start; and where the game ends when nobody's moved them (a league's own final can be a week before its regular
 *  season's last: `line.rest`). Null while nothing says how long the season is. */
function playoffsOf(s, pg) {
  const p = isObj(s.rank) && isObj(s.rank.playoffs) ? s.rank.playoffs : null;
  const { nums, all } = partsOf(s, pg);
  if (!p || !nums.length) return null;
  const rounds = Math.ceil(Math.log2(p.teams));
  const line = pg && isObj(pg.line) ? pg.line : {};
  const end = (isInt(line.regular, 1) ? line.regular : all[all.length - 1]) - (isObj(s.score) && s.score.by === 'stats' && isInt(line.rest, 1) ? line.rest : 0);
  return { rounds, at: isInt(p.from, 1) ? p.from : (isInt(s.span && s.span.to, 1) ? s.span.to : end) - rounds + 1, usual: end - rounds + 1, last: all[all.length - 1] - rounds + 1, end };
}
/** How big a team and who plays can be: a show's own most, or what this sport's can be. */
const mostOf = (pg, k) => { const n = pg && pg.ctx && isObj(pg.ctx.sizes) && pg.ctx.sizes[k]; const own = k === 'starters' ? S.MAX_STARTERS : S.MAX_BENCH; return isInt(n, 1) ? Math.max(own, n) : own; };
const mostOnTeam = (pg) => mostOf(pg, 'starters') + mostOf(pg, 'bench');

// A show's game replaces as you go (state-logic.js AsYouGoLogic): nobody claims or waits for a week. Where teams are one of a kind, two of them can want the
// same person, so somebody goes first (inTurn); where anybody can have anybody, or at your own pace, nobody does.
const REPLACE_WHEN = [['always', 'Whenever one goes home'], ['whenShort', 'When your team is short']];
const waiversOf = (s) => (isObj(s) && isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : null);
const asYouGo = (s, pg) => !(pg && pg.sport) && S.asYouGo(s);
const weekly = (s, pg) => !asYouGo(s, pg);
/** A show's game: it has no waivers, whether or not anybody could come free in it. */
const onShow = (s, pg) => (pg ? !pg.sport : S.asYouGo(s));
const inTurn = (s, pg) => asYouGo(s, pg) && !(pg && pg.ownPace) && S.picksInTurn(s);
/** Whoever's behind goes first where that's a question, unless they say otherwise (the user, 2026-12-25). */
const BEHIND = { order: 'leastPoints' };
/** With nobody ever coming free (an Outlast where anybody can have anybody), nobody's replaced. */
const freeOr = (s) => (S.waiversFit(s) || !(s.extras && s.extras.waivers) ? s : { ...s, extras: { ...s.extras, waivers: null } });
/** Anybody can have anybody, each picked in private. */
const shareOut = (s) => freeOr({ ...s, get: { ...s.get, own: 'shared', order: 'blind' } });
/** Nobody replaced till then; then everybody fills their team up, and can swap one. */
const refillAt = (s, from) => ({
  ...s,
  extras: { ...(s.extras || {}), waivers: { ...S.NO_WAIVERS, from, windows: { ...S.NO_WAIVERS.windows, swaps: 1 }, ...(s.get && s.get.own === 'exclusive' ? BEHIND : {}) } },
});
/** A stock market trades by swaps, so it keeps as many as its team however people are replaced (S.marketWaivers); any other game's waivers as they are. */
const traded = (s, w) => (isObj(s.get) && isObj(s.get.budget) && isObj(s.get.budget.trade) && !(isObj(w.windows) && w.windows.swaps > 0) ? { ...w, windows: S.marketWaivers(s.get.each).windows } : w);
/** Teams one of a kind, live: who goes first where two of them want the same new person. */
const GOES_FIRST = segment('first', 'If two of you want the same one', null, [['leastPoints', 'Whoever’s behind goes first'], ['mostPoints', 'Whoever’s ahead goes first'], ['rolling', 'You take turns']], 'leastPoints', { ...field('extras.waivers.order', 'rolling'), when: inTurn }, true);
/** How few of a team can be left before somebody new comes in, unless they say: one fewer than play (state-logic.js WaiverLogic.shortAt). */
const shortBy = (s) => Math.max(0, (isObj(s.count) && isInt(s.count.start, 1) ? s.count.start : s.get.each) - 1);
/** Its swaps: how many each, none where only whoever runs it opened windows (there are none now). */
const swapsOf = (s) => (S.swapsAsYouGo(s) || { of: 0 }).of;
const withSwaps = (s, n) => {
  const w = waiversOf(s) || { ...S.NO_WAIVERS }, was = isObj(w.windows) ? w.windows : S.NO_WAIVERS.windows;
  return { ...s, extras: { ...(s.extras || {}), waivers: { ...w, windows: { ...was, schedule: was.schedule === 'manual' ? 'every' : was.schedule, swaps: n } } } };
};

/** Computer players' most seats (computer-players.ts MAX_BOTS: tests/create-catalog-b0.test.js holds them equal). */
const MAX_BOTS = 5;
/** A sport's points for each stat (score.points), {} when it has none. */
const statPoints = (s) => (isObj(s) && isObj(s.score) && isObj(s.score.points) ? s.score.points : {});
/** A stat's points set (0 leaves it out). */
function withStat(s, key, points) {
  const map = { ...statPoints(s) };
  if (!points) delete map[key];
  else map[key] = points;
  return { ...s, score: { ...s.score, points: map } };
}
/** A control on what Start sends with the game, not the spec (computer players: { bots: { n, level } }). */
const startField = (key, def) => ({
  read: (o) => (isObj(o) && isObj(o.bots) && o.bots[key] !== undefined ? o.bots[key] : def),
  write: (o, v) => ({ ...(isObj(o) ? o : {}), bots: { n: 1, level: 'normal', ...(isObj(o) && isObj(o.bots) ? o.bots : {}), [key]: v } }),
});
/** A control on the draft room, which the engine reads whole ({ at, timer, away, opens? }): the room's defaults filled in. */
const room = (key, def) => ({
  read: (s) => (isObj(s.extras) && isObj(s.extras.draft) && s.extras.draft[key] !== undefined ? s.extras.draft[key] : def),
  write: (s, v) => ({ ...s, extras: { ...(s.extras || {}), draft: { ...S.DRAFT_ROOM, ...(isObj(s.extras && s.extras.draft) ? s.extras.draft : {}), [key]: v } } }),
});

// ---------- the changes ----------

const SEASON_SPAN = (s) => (isObj(s.span) ? s.span : null);
/** A game whose redraft waits for somebody's word (no-screen.js). */
const askedChange = (s) => ['maker', 'vote'].includes(pathGet(s, 'extras.changes.ok'));
const toEnd = (s) => isObj(s.span) && s.span.to === null;
const lengthOf = (s, pg) => {
  const sp = SEASON_SPAN(s) || {};
  if (!isInt(sp.from, 1)) return null;
  if (isInt(sp.to, 1)) return sp.to - sp.from + 1;
  return sp.to === null && pg && pg.left ? pg.left : null;
};
const couchOf = (pg) => (pg && isInt(pg.couch, 1) ? pg.couch : null);
/** A game that's yours alone (Just me): nobody new joins. */
const justMe = (s) => isObj(s) && isObj(s.extras) && s.extras.join === 'locked';
/** Extras with Just me's "nobody new" taken off (back to the recommended way to join). */
const openJoin = (e) => (isObj(e) && e.join === 'locked' ? { ...e, join: null } : e || {});
const needCouch = (n, pg, what) => (couchOf(pg) && couchOf(pg) < n ? `${what} needs ${n} or more of you` : null);
/** A roll twist's fits, as a why-not: null when it fits, else the words. */
const fitsOr = (ok, why) => (ok ? null : why);
const dropRank = (rank, ...keys) => Object.fromEntries(Object.entries(rank || {}).filter(([k]) => !keys.includes(k)));
/** Round e3b: a bank's bonus bets each episode as the spec says them (0: none, or no bank). */
const bankBonus = (s) => (isObj(s) && isObj(s.score) && isObj(s.score.bank) && isInt(s.score.bank.bonus, 1) ? s.score.bank.bonus : 0);
/** A bet that can be split between two picks: a stake on a person or group at a fixed payout of more than 1.5 (its split half a times
 *  less, still more than 1). */
const splittable = (q) => isObj(q) && q.wager !== undefined && ['person', 'group'].includes(q.answer) && (q.pick === undefined || q.pick === 1) && (q.odds === 'likely' || (S.oddsTimes(q) !== null && S.oddsTimes(q) - 0.5 > 1));
const plainRank = (s) => dropRank(s.rank, 'by', 'race', 'cut', 'playoffs', 'odd', 'quiet', 'tie', 'ties', 'level', 'oneLeft', 'allOut');

/**
 * Every change. Each: its id, row, name, line (its effect, in plain words), an icon word, whether it fits this game (null, or why
 * not), whether this game has it (on), how it's made (apply, with its controls on their defaults), how it's taken off (off), its
 * controls, the VOCAB values it sets by itself (homes; a control's options name the rest), and `coming` for one the engine doesn't
 * make yet. Controls run in the order people change them; `more` ones sit under More options. `kept` (a change's, or a control's test of
 * the game) is for one with no screen for its next move yet, or dropped (no-screen.js): shown only on a game that already has it.
 */
const CHANGES = [
  // ---- Who's playing ----
  {
    id: 'couch', row: 'who', name: 'The couch', line: 'Everyone for themselves', icon: 'couch',
    on: (s) => !(isObj(s.rank) && s.rank.teams) && !(isObj(s.extras) && isObj(s.extras.seats)) && !justMe(s),
    apply: (s) => ({ ...s, rank: dropRank(s.rank, 'teams'), extras: openJoin({ ...(s.extras || {}), seats: null }) }),
  },
  {
    id: 'teams', row: 'who', name: 'In teams', line: 'The couch splits into teams that score together', icon: 'teams',
    fits: (s, pg) => needCouch(4, pg, 'Playing in teams') || fitsOr(T.teams.fits({ ...s, rank: dropRank(s.rank, 'teams') }, { ...pg, couch: null }), "Teams don't go with this game yet"),
    on: (s) => isObj(s.rank) && isObj(s.rank.teams),
    apply: (s) => ({ ...s, rank: { ...dropRank(s.rank, 'playoffs'), teams: { of: 2 } }, extras: openJoin(s.extras) }),
    off: (s) => ({ ...s, rank: dropRank(s.rank, 'teams') }),
    controls: [
      stepper('of', 'How many teams', [2, S.MAX_PLAYER_TEAMS], 2, field('rank.teams.of', 2)),
      segment('made', 'Teams are', 'rank.teams.made', [['draw', 'Drawn at the start', 'Seeded at random, said to everyone'], ['choose', 'Chosen', 'Each of you picks a team before it starts']], S.TEAMS.made, { ...field('rank.teams.made', S.TEAMS.made), kept: (s) => pathGet(s, 'rank.teams.made') === 'choose' }),
      segment('score', "A team's points", 'rank.teams.score', [['mean', 'Their average', 'Fair whatever the team sizes'], ['sum', 'Added up', 'A bigger team scores more']], S.TEAMS.score, field('rank.teams.score', S.TEAMS.score)),
      segment('unplaced', 'Someone on no team', 'rank.teams.unplaced', [['smallest', 'Onto the smallest team'], ['none', 'Plays for nobody']], S.TEAMS.unplaced, field('rank.teams.unplaced', S.TEAMS.unplaced), true),
      // One for each, as far as they've been named: what isn't is its number.
      { id: 'names', label: "Teams' names", kind: 'texts', vocab: null, options: [], max: S.MAX_TEAM_NAME, def: [], more: true,
        optionsFor: (pg, s) => Array.from({ length: pathGet(s, 'rank.teams.of') || 2 }, (_, i) => [i, `Team ${i + 1}`]),
        read: (s) => (Array.isArray(s.rank.teams.names) ? s.rank.teams.names : []),
        write: (s, v) => {
          const { names, ...teams } = s.rank.teams;
          void names;
          const said = v.map((x) => String(x || '').trim().slice(0, S.MAX_TEAM_NAME));
          while (said.length && !said[said.length - 1]) said.pop();
          return { ...s, rank: { ...s.rank, teams: said.length ? { ...teams, names: said.map((x, i) => x || `Team ${i + 1}`) } : teams } };
        } },
    ],
  },
  {
    id: 'share', row: 'who', kept: true, name: 'Share a team', line: 'Two to four of you hold one team', icon: 'pair',
    fits: (s) => fitsOr(isDraft(s) || isQuestions(s) || isPick(s), 'A shared team needs something to share'),
    on: (s) => isObj(s.extras) && isObj(s.extras.seats),
    apply: (s) => ({ ...s, extras: openJoin({ ...(s.extras || {}), seats: { people: S.SEATS.people } }) }),
    off: (s) => ({ ...s, extras: { ...(s.extras || {}), seats: null } }),
    controls: [stepper('people', 'People on a team', [2, S.MAX_SEAT_PEOPLE], S.SEATS.people, field('extras.seats.people', S.SEATS.people))],
  },
  // Just me and Me and the bot are who the game is for, not the spec: Start tells nobody (Just me), or seats the bot (E1).
  // Just me (E2's review, BACKLOG 446): the game is yours alone, nobody new joins and Start tells nobody (extras.join "locked", the
  // engine's own "nobody new"); the couch, teams or a shared team open it again.
  { id: 'solo', row: 'who', name: 'Just me', line: 'Only you; see how you do', icon: 'person',
    on: (s) => justMe(s) && !(isObj(s.rank) && s.rank.teams) && !(isObj(s.extras) && isObj(s.extras.seats)),
    apply: (s) => ({ ...s, rank: dropRank(s.rank, 'teams'), extras: { ...(s.extras || {}), seats: null, join: 'locked' } }),
    off: (s) => ({ ...s, extras: openJoin(s.extras) }) },
  // E1a: computer players beside you (how many, how sharp: the sheet's own, outside the spec; Start sends them as `bots`, `level`).
  // B0: its controls are the start's, not the spec's (`on: 'start'`): read and written on what Start sends ({ bots: { n, level } }).
  { id: 'bot', row: 'who', name: 'Bots', line: 'Seats our bot plays, beside you', icon: 'bot', start: 'bot', fits: (s) => botsFit(s), on: () => false,
    controls: [
      { ...stepper('n', 'How many', [1, MAX_BOTS], 1, startField('n', 1)), on: 'start' },
      { ...segment('level', 'How sharp', null, [['easy', 'Easy'], ['normal', 'Normal'], ['sharp', 'Sharp']], 'normal', startField('level', 'normal')), on: 'start' },
    ] },
  {
    id: 'handicap', row: 'who', name: 'Head start for newcomers', line: 'Points each episode for whoever is new', icon: 'plus',
    fits: (s, pg) => needCouch(2, pg, 'A head start'),
    on: (s) => isObj(s.rank) && isObj(s.rank.handicap),
    apply: (s) => ({ ...s, rank: { ...(s.rank || { by: 'total' }), handicap: { points: 2, who: S.HANDICAP.who, newTo: S.HANDICAP.newTo } } }),
    off: (s) => ({ ...s, rank: dropRank(s.rank, 'handicap') }),
    homes: { 'rank.handicap.who': ['new'] },
    controls: [
      paid(chips('points', 'Points an episode', [[1, '1'], [2, '2'], [3, '3'], [5, '5']], { min: 1, max: S.MAX_HANDICAP / SCALE }, 2, field('rank.handicap.points', 2))),
      segment('newTo', 'New to', 'rank.handicap.newTo', [['couch', 'This couch', 'No game here on an earlier season'], ['show', 'The show', 'No game on this show here before']], S.HANDICAP.newTo, field('rank.handicap.newTo', S.HANDICAP.newTo)),
    ],
  },

  // ---- How you win ----
  {
    id: 'total', row: 'compete', name: 'Most points', line: 'The most points at the end wins', icon: 'trophy',
    homes: { 'rank.by': ['total'] },
    fits: (s) => fitsOr(!isPool(s) || !(isObj(s.score) && s.score.lives), 'A game with lives ends with the last one standing'),
    on: (s) => rankBy(s) === 'total' && !(isObj(s.rank) && (s.rank.race || s.rank.cut)) && !(isPool(s) && false),
    apply: (s) => ({ ...s, rank: { ...plainRank(s), by: 'total' }, score: isObj(s.score) ? Object.fromEntries(Object.entries(s.score).filter(([k]) => !['lives', 'mulligans', 'buyback', 'saves'].includes(k))) : s.score }),
  },
  {
    id: 'matchups', row: 'compete', name: 'Head to head', line: 'Your points against one of the couch each week', icon: 'versus',
    homes: { 'rank.by': ['matchups'] },
    fits: (s, pg) => needCouch(2, pg, 'Head to head') || fitsOr(isDraft(s) || isPick(s) || isQuestions(s), 'Head to head needs a score each week'),
    on: (s) => rankBy(s) === 'matchups',
    apply: (s, pg) => {
      // A final for a game to the season's end (the head-to-head league's), or one four episodes long or more.
      const len = lengthOf(s, pg);
      const long = toEnd(s) || (len && len >= 4);
      return { ...s, rank: { ...plainRank(s), by: 'matchups', tie: S.NEW_TIE, ...(long && (!couchOf(pg) || couchOf(pg) >= 4) ? { playoffs: { teams: 2 } } : {}) } };
    },
    controls: [
      chips('playoffs', 'A final at the end', [[0, 'None'], [2, 'Top 2'], [4, 'Top 4'], [6, 'Top 6'], [8, 'Top 8']], { min: 2, max: S.MAX_PLAYOFF_TEAMS }, 0, {
        read: (s) => (isObj(s.rank) && isObj(s.rank.playoffs) ? s.rank.playoffs.teams : 0),
        write: (s, v) => ({ ...s, rank: v ? { ...s.rank, playoffs: { teams: v } } : dropRank(s.rank, 'playoffs') }),
      }),
      // Where the playoffs begin. The game's over once they are, so it's its end that moves: they're always its last episodes, one a round.
      part('from', 'The playoffs start', {
        whole: true,
        optionsFor: () => [],
        when: (s, pg) => !!playoffsOf(s, pg),
        read: (s, pg) => playoffsOf(s, pg).at,
        defFor: (s, pg) => (playoffsOf(s, pg) || { usual: null }).usual,
        fit: (v, s, pg) => v <= playoffsOf(s, pg).last,
        write: (s, v, pg) => { const { rounds, end } = playoffsOf(s, pg); const to = v + rounds - 1; return { ...s, span: { ...s.span, to: to === end && !(pg && pg.sport) ? null : to }, rank: { ...s.rank, playoffs: { teams: s.rank.playoffs.teams } } }; },
      }, true),
      segment('odd', 'An odd number of you', 'rank.odd', [['median', 'Play the middle score', "Whoever's left over plays everyone's middle score"], ['bye', 'A bye', 'They sit the week out']], S.MATCHUPS.odd, { ...field('rank.odd', S.MATCHUPS.odd), when: (s, pg) => !seatsOf(pg) || (isObj(s.rank) && isObj(s.rank.teams) ? s.rank.teams.of : seatsOf(pg)) % 2 === 1 }, true),
      segment('quiet', 'A night nobody scores', 'rank.quiet', [['skip', 'Counts for nobody'], ['tie', 'Everyone ties']], S.MATCHUPS.quiet, field('rank.quiet', S.MATCHUPS.quiet), true),
      // Said either way: a league that says nothing is one from before the dial, half a win each.
      segment('tie', 'A tie', 'rank.tie', [['season', 'More this season', 'It goes to whoever has more points this season'], ['half', 'Half a win', 'Half each']], S.NEW_TIE, field('rank.tie', S.MATCHUPS.tie), true),
    ],
  },
  {
    id: 'weeks', row: 'compete', name: 'Most weeks won', line: "Each week's top score wins the week", icon: 'calendar',
    homes: { 'rank.by': ['weeks'] },
    fits: (s, pg) => needCouch(2, pg, 'Weeks won') || fitsOr(W.weeks.fits({ id: isDraft(s) ? 'lineup' : isPick(s) ? 'picks' : 'questions' }), "Weeks won don't go with this game"),
    on: (s) => rankBy(s) === 'weeks',
    apply: (s) => ({ ...s, rank: { ...plainRank(s), by: 'weeks' } }),
    controls: [segment('ties', 'A tied week', 'rank.ties', [['all', 'Each of them wins it'], ['split', 'They share it'], ['none', 'Nobody wins it']], S.WEEKS.ties, field('rank.ties', S.WEEKS.ties))],
  },
  {
    id: 'knockouts', row: 'compete', name: 'Guillotine', line: 'The lowest score is out', icon: 'cut',
    homes: { 'rank.by': ['standing'] },
    fits: (s, pg) => needCouch(3, pg, 'A guillotine') || fitsOr(isDraft(s) || isQuestions(s), 'A guillotine needs a score that can be lowest'),
    on: (s) => isObj(s.rank) && Array.isArray(s.rank.cut),
    apply: (s, pg) => {
      const len = lengthOf(s, pg) || 8;
      const every = Math.max(1, Math.min(3, Math.floor(len / Math.max(2, (couchOf(pg) || 4) - 1))));
      return { ...s, rank: { ...plainRank(s), by: 'standing', cut: [{ at: { every }, out: 1 }] } };
    },
    off: (s) => ({ ...s, rank: { ...plainRank(s), by: 'total' } }),
    controls: [
      segment('at', 'When', 'rank.cut.at', [['every', 'Every few episodes'], ['episode', 'After an episode'], ['phase', 'When a stage starts']], 'every', {
        read: (s) => {
          const c = isObj(s.rank) && Array.isArray(s.rank.cut) && s.rank.cut[0];
          return c && isObj(c.at) ? Object.keys(c.at)[0] : 'every';
        },
        write: (s, v, pg) => {
          const cut = clone((s.rank && s.rank.cut) || [{ out: 1 }]);
          const later = pg && pg.later && pg.later[0];
          cut[0].at = v === 'phase' && later ? { phase: later.id } : v === 'episode' ? { episode: (SEASON_SPAN(s) && SEASON_SPAN(s).from) || 1 } : { every: 1 };
          return { ...s, rank: { ...s.rank, cut } };
        },
      }),
      stepper('every', 'Every how many episodes', [1, S.MAX_WINDOW], 1, {
        read: (s) => (s.rank && s.rank.cut && s.rank.cut[0] && s.rank.cut[0].at && s.rank.cut[0].at.every) || 1,
        write: (s, v) => ({ ...s, rank: { ...s.rank, cut: s.rank.cut.map((c, i) => (i === 0 ? { ...c, at: { every: v } } : c)) } }),
        when: (s) => !!(s.rank && s.rank.cut && s.rank.cut[0] && s.rank.cut[0].at && s.rank.cut[0].at.every),
      }),
      chips('out', 'How many go', [[1, '1'], [2, '2'], ['half', 'Half']], { min: 1, max: S.MAX_CUT_OUT }, 1, {
        read: (s) => (s.rank && s.rank.cut && s.rank.cut[0] ? s.rank.cut[0].out : 1),
        write: (s, v) => ({ ...s, rank: { ...s.rank, cut: s.rank.cut.map((c, i) => (i === 0 ? { ...c, out: v } : c)) } }),
      }),
      segment('tie', 'A tie at the line', 'rank.cut.tie', [['keep', 'Nobody tied goes'], ['all', 'All of them go']], S.CUT.tie, {
        read: (s) => (s.rank && s.rank.cut && s.rank.cut[0] && s.rank.cut[0].tie) || S.CUT.tie,
        write: (s, v) => ({ ...s, rank: { ...s.rank, cut: s.rank.cut.map((c) => ({ ...c, tie: v })) } }),
      }, true),
      segment('quiet', 'A night nobody goes home', 'rank.cut.quiet', [['cut', 'Cut anyway'], ['skip', 'Skipped']], S.CUT.quiet, {
        when: (s, pg) => !(pg && pg.sport),
        read: (s) => (s.rank && s.rank.cut && s.rank.cut[0] && s.rank.cut[0].quiet) || S.CUT.quiet,
        write: (s, v) => ({ ...s, rank: { ...s.rank, cut: s.rank.cut.map((c) => ({ ...c, quiet: v })) } }),
      }, true),
      segment('oneLeft', 'One of you left', 'rank.oneLeft', [['ends', 'It ends there'], ['plays', 'It plays on']], S.DRAFT_END.oneLeft, field('rank.oneLeft', S.DRAFT_END.oneLeft), true),
    ],
  },
  {
    id: 'race', row: 'compete', name: 'Race to a target', line: 'The first to the target wins', icon: 'flag',
    fits: (s) => fitsOr(isDraft(s) || isQuestions(s), 'A race needs points to add up'),
    on: (s) => isObj(s.rank) && isObj(s.rank.race),
    apply: (s, pg) => ({ ...s, rank: { ...plainRank(s), by: 'total', race: { to: Math.max(5, Math.min(S.MAX_RACE / SCALE, Math.round(((lengthOf(s, pg) || 10) * 6 * 0.6) / 5) * 5)) } } }),
    off: (s) => ({ ...s, rank: { ...plainRank(s), by: 'total' } }),
    controls: [paid(chips('to', 'The target', [[25, '25'], [50, '50'], [100, '100']], { min: 1, max: S.MAX_RACE / SCALE }, 50, field('rank.race.to', 50)))],
  },
  {
    id: 'standing', row: 'compete', name: 'Last one standing', line: 'A wrong pick costs a life', icon: 'heart',
    fits: (s) => fitsOr(isPool(s) || isQuestions(s), 'Lives need a pick or a guess each episode, not a team'),
    on: (s) => rankBy(s) === 'standing' && isObj(s.score) && isInt(s.score.lives, 1),
    apply: (s) => ({ ...s, score: { ...s.score, lives: 2 }, rank: { ...plainRank(s), by: 'standing' } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score || {}).filter(([k]) => !['lives', 'mulligans', 'buyback'].includes(k))), rank: { ...plainRank(s), by: isPool(s) ? 'streak' : 'total' } }),
    controls: [
      stepper('lives', 'Lives', [1, S.MAX_LIVES], 2, field('score.lives', 2)),
      stepper('mulligans', 'Wrong picks forgiven', [0, S.MAX_MULLIGANS], 0, { read: (s) => (s.score && s.score.mulligans) || 0, write: (s, v) => pathSet(clone(s), 'score.mulligans', v || undefined) }),
      stepper('buyback', 'Buy back in', [0, S.MAX_BUYBACKS], 0, {
        read: (s) => (s.score && isObj(s.score.buyback) ? s.score.buyback.times : 0),
        write: (s, v) => pathSet(clone(s), 'score.buyback', v ? { ...(isObj(s.score && s.score.buyback) ? s.score.buyback : S.BUYBACK), times: v } : undefined),
      }),
      part('before', 'You can buy back till', {
        none: true,
        when: (s) => !!(s.score && isObj(s.score.buyback)),
        read: (s) => { const b = s.score.buyback.before; return !isObj(b) ? null : isInt(b.episode, 1) ? b.episode : { phase: b.phase }; },
        write: (s, v) => ({ ...s, score: { ...s.score, buyback: { ...s.score.buyback, before: v === null ? null : isObj(v) ? { phase: v.phase } : { episode: v } } } }),
      }, true),
      // A game of questions: which of them a wrong answer costs a life on (all of those asked each episode, where nobody's said).
      ticks('on', 'A life rides on', (pg, s) => eachAsks(s).filter((q) => q.answer !== 'ticket').map((q) => [q.id, String(q.ask || q.id)]), {
        when: (s) => isQuestions(s) && eachAsks(s).filter((q) => q.answer !== 'ticket').length > 1,
        read: (s) => (Array.isArray(s.score.livesOn) ? s.score.livesOn : eachAsks(s).filter((q) => q.answer !== 'ticket').map((q) => q.id)),
        write: (s, v) => { const { livesOn, ...score } = s.score; void livesOn; const all = eachAsks(s).filter((q) => q.answer !== 'ticket').map((q) => q.id); return { ...s, score: all.every((id) => v.includes(id)) ? score : { ...score, livesOn: all.filter((id) => v.includes(id)) } }; },
      }, true),
      stepper('cost', 'A buyback costs (points)', [0, S.MAX_BUYBACK_COST], 0, { read: (s) => (s.score && s.score.buyback && s.score.buyback.cost) || 0, write: (s, v) => pathSet(clone(s), 'score.buyback.cost', v), when: (s) => !!(s.score && s.score.buyback) }, true),
      segment('allOut', 'Everyone left goes out together', 'rank.allOut', [['points', 'All out, by their points'], ['share', 'They share the win'], ['back', 'All back in']], S.POOL_END.allOut, field('rank.allOut', S.POOL_END.allOut), true),
    ],
  },
  {
    id: 'coop', row: 'compete', name: 'Together', line: 'All of you against the show, sharing lives', icon: 'hands',
    homes: { 'rank.by': ['coop'] },
    fits: (s) => fitsOr(isQuestions(s), 'Playing together goes with guesses'),
    on: (s) => rankBy(s) === 'coop',
    apply: (s) => ({ ...s, score: { ...s.score, lives: 3 }, rank: { by: 'coop' } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score || {}).filter(([k]) => !['lives', 'saves'].includes(k))), rank: { by: 'total' } }),
    controls: [
      stepper('lives', 'Shared lives', [1, S.MAX_COOP_LIVES], 3, field('score.lives', 3)),
      segment('saves', 'A night is saved when', 'score.saves', [['one', 'One of you is right'], ['third', 'A third of you are'], ['most', 'Most of you are'], ['all', 'All of you are']], S.COOP.saves, field('score.saves', S.COOP.saves)),
    ],
  },
  {
    id: 'streak', row: 'compete', name: 'Longest streak', line: 'Most right picks in a row', icon: 'streak',
    homes: { 'rank.by': ['streak'] },
    fits: (s) => fitsOr(isPool(s), 'A streak goes with a pick each episode'),
    on: (s) => rankBy(s) === 'streak',
    apply: (s) => ({ ...s, rank: { ...plainRank(s), by: 'streak' } }),
  },
  {
    id: 'worth', row: 'compete', name: 'Most worth', line: "Your cash and your team's value", icon: 'chart',
    homes: { 'rank.by': ['worth'] },
    fits: (s) => fitsOr(isDraft(s) && isObj(s.get.budget) && isObj(s.get.budget.trade), 'Worth goes with buying and selling'),
    on: (s) => rankBy(s) === 'worth',
    apply: (s) => ({ ...s, rank: { ...plainRank(s), by: 'worth' } }),
  },
  { id: 'categories', row: 'compete', name: 'Categories', line: 'Win more stats than your opponent', icon: 'grid', sport: true, homes: { 'rank.by': ['categories'] }, fits: (s, pg) => fitsOr(pg && pg.sport, 'Categories are a sport’s'), on: (s) => rankBy(s) === 'categories' },
  { id: 'roto', row: 'compete', name: 'Roto', line: 'Your place in every stat, added up', icon: 'rows', sport: true, homes: { 'rank.by': ['roto'] }, fits: (s, pg) => fitsOr(pg && pg.sport, 'Roto is a sport’s'), on: (s) => rankBy(s) === 'roto' },

  // ---- Bets (points, never money) ----
  {
    id: 'nobets', row: 'bets', name: 'No bets', line: 'Just the game', icon: 'none',
    on: (s) => !betOn(s),
    apply: (s) => offBets(s),
  },
  // Side bets went (BACKLOG 607; the user, 2026-12-20: "yes, drop side bets in lane 5"): no game starts with them, nothing offers them,
  // and a game that had them keeps its spec's extras.bets as it is (its earlier bets' points stay in its totals: noSideBets).
  {
    id: 'stake', row: 'bets', name: 'A stake on a guess', line: 'Right wins your stake, wrong loses it', icon: 'coin',
    fits: (s) => fitsOr(isQuestions(s) && eachAsks(offBets(s)).some((q) => S.WAGERS.includes(q.answer)), 'A stake needs a guess each episode to bet on'),
    on: (s) => asks(s).some((q) => isInt(q.wager, 1)),
    apply: (s) => ({ ...offBets(s), ask: asks(s).map((q) => (q.asked === 'each' && S.WAGERS.includes(q.answer) && !q.share ? { ...q, wager: 5 } : q)) }),
    off: offBets,
    controls: [
      chips('most', 'A guess can take', [[3, 'Up to 3'], [5, 'Up to 5'], [10, 'Up to 10']], { min: 1, max: S.MAX_BANK }, 5, onAsks('wager', 5, (q) => isInt(q.wager, 1))),
      segment('odds', 'A right bet pays', 'ask.odds', [['even', 'Even money', 'You win what you staked'], ['pool', "The couch's odds", 'The wrong stakes go to the right ones'], ['likely', 'By how likely', 'The harder it is, the more it pays']], S.ODDS, likelySet(onAsks('odds', S.ODDS, (q) => q.wager !== undefined))),
    ],
  },
  {
    id: 'double', row: 'bets', name: 'Double or nothing', line: 'Bet any of your points on a guess', icon: 'double',
    fits: (s) => fitsOr(isQuestions(s) && eachAsks(offBets(s)).some((q) => S.WAGERS.includes(q.answer)), 'Double or nothing needs a guess each episode to bet on'),
    on: (s) => asks(s).some((q) => q.wager === S.WAGER_TOTAL) && !(isObj(s.score) && s.score.bank),
    apply: (s) => ({ ...offBets(s), ask: asks(s).map((q, i) => (i === asks(s).findIndex((x) => x.asked === 'each' && S.WAGERS.includes(x.answer)) ? { ...q, wager: S.WAGER_TOTAL } : q)) }),
    off: offBets,
  },
  {
    id: 'bank', row: 'bets', name: 'A bank', line: 'Start with points to bet from', icon: 'bank',
    fits: (s) => fitsOr(T.bank.fits({ ...offBets(s) }), 'A bank needs guesses and most points to win'),
    on: (s) => isObj(s.score) && isObj(s.score.bank),
    apply: (s) => ({ ...offBets(s), score: { ...s.score, bank: { start: 100 } }, ask: asks(s).map((q) => (q.asked === 'each' && !q.beat && !q.share && !q.rollover && q.answer !== 'calls' ? { ...q, wager: S.WAGER_TOTAL } : q)) }),
    off: offBets,
    controls: [
      // Round e3b (the user's rules, 2026-12-11): the three settings where a bank's numbers meet, in this order. The betting pool's
      // base comes with them set (500, 100 bonus bets, 100 from the bank); the change made on another game starts as it always did
      // (a bank of 100, no bonus bets, no limit).
      // With bonus bets a bank may start at nothing (the pure use-or-lose game), so 0 is offered only then.
      { ...chips('start', 'Everyone starts with', [[100, '100'], [500, '500'], [1000, '1,000']], { min: 1, max: S.MAX_BANK }, 100, field('score.bank.start', 100)), optionsFor: (pg, s) => (bankBonus(s) ? [[0, '0'], [250, '250'], [500, '500'], [1000, '1,000']] : [[100, '100'], [500, '500'], [1000, '1,000']]) },
      {
        ...chips('bonus', 'Free chips to bet each episode', [[0, 'Off'], [50, '50'], [100, '100'], [200, '200']], { min: 1, max: S.MAX_BONUS }, 0, {
          read: (s) => bankBonus(s),
          write: (s, v) => {
            const out = clone(s);
            const bank = { ...(isObj(out.score) && isObj(out.score.bank) ? out.score.bank : { start: 100 }) };
            if (isInt(v, 1)) {
              // With bonus bets nobody's bank is ever out of play: At zero goes, and a game that was last one standing on it alone
              // is most points again.
              bank.bonus = v;
              delete bank.out;
              // The most of them on one bet stays below them (half of them, as it was, when it was half).
              if (isInt(bank.one, 1) && bank.one >= v) bank.one = Math.floor(v / 2) >= 1 ? Math.floor(v / 2) : undefined;
              if (bank.one === undefined) delete bank.one;
              if (isObj(out.rank) && out.rank.by === 'standing' && !isInt(out.score.lives, 1) && !(Array.isArray(out.rank.cut) && out.rank.cut.length)) out.rank = { ...out.rank, by: 'total' };
            } else {
              // Off: a bank of nothing has nothing to play with, so it's the change's own start again.
              delete bank.bonus;
              delete bank.one;
              if (!isInt(bank.start, 1)) bank.start = 100;
            }
            return { ...out, score: { ...out.score, bank } };
          },
        }),
        sub: 'Lost if unused',
      },
      chips('most', 'Most from your bank each episode', [[50, '50'], [100, '100'], [250, '250'], ['none', 'No limit']], undefined, 'none', {
        read: (s) => (isObj(s.score) && isObj(s.score.bank) && isInt(s.score.bank.most, 1) ? s.score.bank.most : 'none'),
        write: (s, v) => pathSet(clone(s), 'score.bank.most', isInt(v, 1) ? v : undefined),
      }),
      // With bonus bets, the most of them on one bet (the user, 2026-12-12: half of them, so a night's free bets are spread over its
      // bets; then loosened the same day: past it a bet is the bank's, as big as the bank's limit allows): a quarter or half of them,
      // or any. score.bank.one.
      {
        ...chips('one', 'Most free chips on one bet', [[25, '25'], [50, '50'], ['none', 'No limit']], undefined, 'none', {
          read: (s) => (isObj(s.score) && isObj(s.score.bank) && isInt(s.score.bank.one, 1) ? s.score.bank.one : 'none'),
          write: (s, v) => pathSet(clone(s), 'score.bank.one', isInt(v, 1) && v < bankBonus(s) ? v : undefined),
          when: (s) => bankBonus(s) > 1,
        }),
        optionsFor: (pg, s) => {
          const b = bankBonus(s);
          const parts = [...new Set([Math.floor(b / 4), Math.floor(b / 2)])].filter((n) => n >= 1 && n < b);
          return [...parts.map((n) => [n, String(n)]), ['none', 'No limit']];
        },
        sub: 'More comes from your bank',
      },
      // The most on any one bet, bank and all: each staked question's own most (its `wager`), or any of what the night allows.
      // Offered without bonus bets (with them, the bank's limit an episode holds a bet). ('cap', a typed game's word for "up to a
      // number", is 50.)
      chips('take', 'Most on one bet', [[25, '25'], [50, '50'], [100, '100'], ['total', 'No limit']], undefined, 'total', {
        when: (s) => !bankBonus(s),
        read: (s) => {
          const caps = asks(s).filter((q) => q.wager !== undefined).map((q) => q.wager);
          return caps.length && caps.every((w) => isInt(w, 1) && w === caps[0]) ? caps[0] : caps.some((w) => isInt(w, 1)) ? Math.max(...caps.filter((w) => isInt(w, 1))) : 'total';
        },
        write: (s, v) => ({ ...s, ask: asks(s).map((q) => (q.wager !== undefined ? { ...q, wager: v === 'cap' ? 50 : isInt(v, 1) ? v : S.WAGER_TOTAL } : q)) }),
      }),
      // Bets on two (the user, 2026-12-12: "Can't decide? Pick two."; a pile of chips on each since 2027-01-01): at a fixed payout it's shared
      // between two picks, each paying half a times less (the betting pool's who-bets: 2.5 beside 3, "wins 1½× each" beside "wins
      // 2×"), so one pick is always worth more. On in the betting pool's base. ask[].split.
      {
        ...segment('split', 'Bet on two at once', null, [[true, 'On'], [false, 'Off']], false, {
          read: (s) => asks(s).some((q) => isObj(q.split)),
          write: (s, v) => ({
            ...s,
            ask: asks(s).map((q) => {
              if (!splittable(q)) return q;
              const { split, ...rest } = q;
              return v === true ? { ...rest, split: { most: 2, ...(q.odds === 'likely' ? {} : { odds: S.oddsTimes(q) - 0.5 }) } } : rest;
            }),
          }),
          when: (s) => asks(s).some(splittable),
        }),
        sub: 'Chips on each, and one can win',
      },
      // Offered only while bonus bets are off (with them no bank is ever out of play). Set to You're out where it isn't offered (a
      // typed game's order sets a control straight: game-words/order), it turns the bonus bets off, as they turn it off.
      segment('out', 'At zero', null, [[false, 'Keep playing'], [true, "You're out"]], S.BANK.out, {
        read: field('score.bank.out', S.BANK.out).read,
        write: (s, v) => {
          const out = pathSet(clone(s), 'score.bank.out', v);
          if (v === true && bankBonus(out)) {
            delete out.score.bank.bonus;
            delete out.score.bank.one;
            if (!isInt(out.score.bank.start, 1)) out.score.bank.start = 100;
          }
          return out;
        },
        when: (s) => !bankBonus(s),
      }, true),
    ],
  },
  {
    id: 'pot', row: 'bets', name: 'Split the pot', line: 'Everyone right shares the points', icon: 'pie',
    homes: { 'ask.share': ['split'] },
    fits: (s) => fitsOr(T['split-pot'].fits(offBets(s)), 'A pot needs a guess each episode'),
    on: (s) => asks(s).some((q) => q.share === 'split'),
    apply: (s) => T['split-pot'].apply(offBets(s)),
    off: offBets,
    controls: [paid(chips('pot', 'The pot', [[10, '10'], [20, '20']], { min: 0, max: S.MAX_QUESTION_POINTS / SCALE }, 10, onAsks('points', 10, (q) => q.share === 'split')))],
  },
  {
    id: 'lone', row: 'bets', name: 'Only a lone right answer', line: "Points only when nobody else is right", icon: 'one',
    homes: { 'ask.share': ['only'] },
    fits: (s) => fitsOr(T['only-right'].fits(offBets(s)), 'This needs a guess about one person each episode'),
    on: (s) => asks(s).some((q) => q.share === 'only'),
    apply: (s) => T['only-right'].apply(offBets(s)),
    off: offBets,
  },
  {
    id: 'parlay', row: 'bets', name: 'Parlay', line: 'All right together pays more', icon: 'link',
    homes: { 'multiply.on': ['legs'] },
    fits: (s) => fitsOr(T.parlay.fits(offBets(s)), 'A parlay needs two guesses each episode'),
    on: (s) => isObj(s.score) && Array.isArray(s.score.parlays),
    apply: (s) => ({ ...s, score: { ...s.score, parlays: [{ of: eachAsks(s).filter((q) => !q.share && q.answer !== 'calls').slice(0, 2).map((q) => q.id), times: 3 }] } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score || {}).filter(([k]) => k !== 'parlays')) }),
    controls: [chips('times', 'Pays', [[2, '×2'], [3, '×3'], [5, '×5']], { min: 1.5, max: S.MAX_TIMES, step: 0.5 }, 3, {
      read: (s) => (s.score && s.score.parlays && s.score.parlays[0] ? s.score.parlays[0].times : 3),
      write: (s, v) => ({ ...s, score: { ...s.score, parlays: s.score.parlays.map((p, i) => (i === 0 ? { ...p, times: v } : p)) } }),
    })],
  },
  {
    id: 'ticket', row: 'bets', name: 'Build a ticket', line: 'Put several guesses on one stake', icon: 'ticket',
    homes: { 'ask.answer': ['ticket'], 'ask.settle': ['legs'] },
    fits: (s) => fitsOr(isQuestions(s) && eachAsks(offBets(s)).filter((q) => S.LEGS.includes(q.answer)).length >= 2, 'A ticket needs two guesses each episode'),
    on: (s) => asks(s).some((q) => q.answer === 'ticket'),
    apply: (s) => {
      const of = eachAsks(s).filter((q) => S.LEGS.includes(q.answer) && !q.share).map((q) => q.id).slice(0, S.MAX_TICKET_LEGS);
      return { ...s, score: { ...s.score, bank: (s.score && s.score.bank) || { start: 100 } }, ask: [...asks(s), { id: 'ticket', ask: 'Your ticket', answer: 'ticket', points: 0, asked: 'each', wager: S.WAGER_TOTAL, ...(asks(s).some((q) => q.odds === 'likely') ? { odds: 'likely' } : {}), settle: { by: 'legs', of } }] };
    },
    off: (s) => ({ ...s, ask: asks(s).filter((q) => q.answer !== 'ticket') }),
    controls: [
      stepper('min', 'At least this many guesses', [2, S.MAX_TICKET_LEGS], S.TICKET.min, {
        read: (s) => { const q = asks(s).find((x) => x.answer === 'ticket'); return (q && q.legs && q.legs.min) || S.TICKET.min; },
        write: (s, v) => ({ ...s, ask: asks(s).map((q) => (q.answer === 'ticket' ? { ...q, legs: { ...(q.legs || {}), min: v } } : q)) }),
      }),
      stepper('max', 'At most', [2, S.MAX_TICKET_LEGS], S.MAX_TICKET_LEGS, {
        read: (s) => { const q = asks(s).find((x) => x.answer === 'ticket'); return (q && q.legs && q.legs.max) || Math.min(S.MAX_TICKET_LEGS, ((q && q.settle && q.settle.of) || []).length || S.MAX_TICKET_LEGS); },
        write: (s, v) => ({ ...s, ask: asks(s).map((q) => (q.answer === 'ticket' ? { ...q, legs: { ...(q.legs || {}), max: v } } : q)) }),
      }, true),
    ],
  },
  {
    id: 'jackpot', row: 'bets', name: 'Jackpot', line: 'Nobody right? The points roll over', icon: 'jackpot',
    fits: (s) => fitsOr(T.rollover.fits(offBets(s)), 'A jackpot needs a guess each episode'),
    on: (s) => asks(s).some((q) => q.rollover === true),
    apply: (s) => T.rollover.apply(offBets(s)),
    off: (s) => ({ ...s, ask: asks(s).map((q) => Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'rollover'))) }),
  },

  // ---- Your team (a draft) ----
  {
    id: 'size', row: 'play', kinds: ['draft'], name: 'How many', line: 'Team size, and who plays', icon: 'team',
    homes: { count: ['start', 'best', 'all'] },
    on: () => true,
    controls: [
      stepper('each', 'On a team', [1, S.MAX_LINEUP_TEAM], 3, { ...field('get.each', 3), rangeFor: (pg, s) => (holdsPaid(s) ? [S.PAID_EACH.min, S.PAID_EACH.max] : [1, mostOnTeam(pg)]), write: (s, v) => teamOf(s, v) }),
      // Each way as the engine plays it (BACKLOG 412): a game scored by place counts everyone, whatever's asked; one scored by moments
      // counts everyone as its best N of N ("count the whole team: best ball with all of it"), which reads back as everyone counting.
      segment('plays', 'Who scores each week', null, [['start', 'You choose who plays'], ['best', 'Your best count'], ['all', 'Everyone counts']], 'all', {
        // (Where what you paid holds, everybody you paid for plays.)
        when: priced,
        read: (s) => (allCount(s) ? 'all' : isObj(s.count) ? Object.keys(s.count)[0] : 'all'),
        write: (s, v) => {
          const each = (s.get && s.get.each) || 3;
          if (byPlace(s)) return { ...s, count: { all: true } };
          if (v === 'all') return { ...s, count: each <= S.MAX_STARTERS ? { best: each } : { all: true } };
          // (As many as played before, where there were some: play three, or your best three.)
          const was = isObj(s.count) ? s.count.start || s.count.best : null;
          const n = isInt(was, 1) && was < each ? was : Math.max(1, Math.min(S.MAX_STARTERS, each - 1));
          return { ...s, count: v === 'start' ? { start: n } : { best: n } };
        },
      }),
      stepper('n', 'How many of them', [1, S.MAX_STARTERS], 3, {
        rangeFor: (pg) => [1, mostOf(pg, 'starters')],
        read: (s) => (isObj(s.count) ? s.count.start || s.count.best || 3 : 3),
        write: (s, v) => ({ ...s, count: s.count && s.count.best ? { best: v } : { ...(isObj(s.count) && s.count.upTo ? { upTo: s.count.upTo } : {}), start: v } }),
        when: (s) => isObj(s.count) && !!(s.count.start || s.count.best) && !allCount(s),
      }),
      // With three left everybody's three are the same three, and nothing anybody does can change who's ahead.
      segment('late', 'With few left', null, [['half', 'No more than half of them play'], ['same', 'As many play as ever']], 'same', {
        when: (s, pg) => isObj(s.count) && !!s.count.start && !s.count.slots && !(pg && pg.sport),
        read: (s) => (isObj(s.count) && s.count.upTo === 'half' ? 'half' : 'same'),
        write: (s, v) => { const { upTo, ...count } = s.count; void upTo; return { ...s, count: v === 'half' ? { ...count, upTo: 'half' } : count }; },
      }, true),
      // A sport's lineup is its places: how many of each. The bench stays as it is, so a place more is somebody more on the team, till the team can't be any bigger: then it's one of the bench.
      counts('places', 'The lineup', (pg, s) => placesOf(s, pg).map((x) => [x.label, x.label]), {
        when: (s) => isObj(s.count) && Array.isArray(s.count.slots) && s.count.slots.length > 0,
        read: (s) => Object.fromEntries(s.count.slots.map((x) => [x.label, x.n])),
        write: (s, v, pg) => {
          const slots = placesOf(s, pg).filter((x) => v[x.label] > 0).map((x) => ({ label: x.label, of: x.of, values: [...x.values], n: v[x.label] }));
          const way = s.count.best !== undefined ? 'best' : 'start';
          const n = slots.reduce((sum, x) => sum + x.n, 0);
          return teamOf({ ...s, count: { ...s.count, [way]: n, slots } }, Math.max(n, Math.min(mostOnTeam(pg), n + Math.max(0, s.get.each - s.count[way]))));
        },
      }),
    ],
  },
  {
    // Whoever's hurt, kept off the team's own count (a sport's: step 2.4 of docs/PLAN-sports-ready.md).
    id: 'ir', row: 'play', kinds: ['draft'], sport: true, name: 'The injured list', line: 'Places for whoever is hurt, beside your team', icon: 'plus',
    on: (s, pg) => isDraft(s) && !!(pg && pg.sport) && isObj(s.count) && Array.isArray(s.count.slots),
    controls: [
      stepper('n', 'Places on it', [0, S.MAX_IR], 0, {
        read: (s) => (isObj(s.get.ir) ? s.get.ir.n : 0),
        write: (s, v, pg) => { const { ir, ...get } = s.get; return { ...s, get: v ? { ...get, ir: { takes: hurtOf(pg).slice(0, 2).map(([k]) => k), ...(isObj(ir) ? ir : {}), n: v } } : get }; },
      }, true),
      ticks('takes', 'Who goes on it', (pg, s) => [...hurtOf(pg), ...((isObj(s.get.ir) && s.get.ir.takes) || []).filter((k) => !hurtOf(pg).some(([x]) => x === k)).map((k) => [k, k])], {
        when: (s) => isObj(s.get.ir),
        read: (s) => s.get.ir.takes || [],
        write: (s, v) => ({ ...s, get: { ...s.get, ir: { ...s.get.ir, takes: v } } }),
      }, true),
      segment('healthy', 'Once they’re back', 'get.ir.healthy', [['blocks', 'You bring them back before you add anybody'], ['stays', 'They can stay on it']], 'blocks', { ...field('get.ir.healthy', 'blocks'), when: (s) => isObj(s.get.ir) }, true),
    ],
  },
  {
    id: 'draft', row: 'play', kinds: ['draft'], name: 'How the draft runs', line: 'By turns, in private, out of a hat, or bids', icon: 'order',
    on: () => true,
    controls: [
      segment('own', 'Can two of you have the same castaway?', 'get.own', [['shared', 'Yes', 'Drafted in private; anyone can join later'], ['exclusive', 'No', 'By turns']], 'shared', {
        read: (s) => (s.get && s.get.own) || 'shared',
        // A hat keeps its hat either way (dealt to one of you, or to several); leaving bids for shared ends the bidding (its budget
        // goes, or the game would read as a salary cap); otherwise shared is drafted in private, and nobody sharing is by turns.
        write: (s, v) => {
          const order = s.get.order === 'draw' ? 'draw' : v === 'shared' ? 'blind' : s.get.order === 'blind' ? 'snake' : s.get.order;
          const get = { ...s.get, own: v, order };
          if (s.get.order === 'auction' && order !== 'auction') delete get.budget;
          return freeOr({ ...s, get });
        },
      }),
      segment('order', 'The draft', 'get.order', [['snake', 'By turns'], ['blind', 'In private'], ['draw', 'Out of a hat'], ['auction', 'Bids']], 'snake', {
        read: (s) => (s.get && s.get.order) || 'snake',
        // Each way with the sharing it plays with (by turns and bids: nobody shares; in private: anyone can; a hat: either). Only an
        // auction's own budget goes when it's left: a salary cap's or a stock market's prices stay, wherever our check plays them.
        write: (s, v) => ({ ...s, get: { ...Object.fromEntries(Object.entries(s.get).filter(([k]) => v === 'auction' || s.get.order !== 'auction' || k !== 'budget')), order: v, ...(v === 'auction' ? { own: 'exclusive', budget: { total: S.BUDGET.total, floor: S.BUDGET.floor } } : {}), ...(v === 'blind' ? { own: 'shared' } : {}), ...(v === 'snake' ? { own: 'exclusive' } : {}) } }),
      }),
      chips('budget', 'Everyone has to bid', [[100, '100'], [200, '200']], { min: 1, max: S.MAX_BUDGET }, 100, { ...field('get.budget.total', 100), when: (s) => !!(s.get && s.get.budget) }),
      chips('floor', 'The lowest bid', [[0, '0'], [1, '1'], [5, '5']], { min: 0, max: S.MAX_BUDGET }, S.BUDGET.floor, { ...field('get.budget.floor', S.BUDGET.floor), when: (s) => !!(s.get && s.get.order === 'auction' && isObj(s.get.budget)) }, true),
      segment('short', "A team its bids didn't fill", 'get.budget.fallback', [['fill', "Filled from who's left"], ['short', 'Left short']], S.AUCTION.fallback, { ...field('get.budget.fallback', S.AUCTION.fallback), when: (s) => !!(s.get && s.get.order === 'auction') }, true),
    ],
  },
  {
    // (A kind of its own, bases.json's `cap`: three people for $100, and what you paid is what they cost. Never an extra on another kind; one from before it was has its own controls still.)
    id: 'cap', row: 'play', kept: true, kinds: ['draft'], name: 'Prices and a cap', line: 'Each castaway has a price; stay under the cap', icon: 'tag',
    nameFor: (s) => (holdsPaid(s) ? ['The money', 'What you have to spend, and how many you can change'] : null),
    // A price is someone's points so far by what happens (schema.js's rule): a game scored another way says so plainly, never the
    // engine's own problem words (the user, 2026-12-13, on a sports draft: "a draft scored by moments (scored by place…").
    fits: (s) => fitsOr(isDraft(s) && s.get.order !== 'auction', 'Prices go with a draft that isn’t bid for') || fitsOr(isObj(s.score) && s.score.by === 'moments', 'Prices come from points for what happens, not from stats'),
    on: (s) => isDraft(s) && isObj(s.get.budget) && s.get.order !== 'auction' && !isObj(s.get.budget.trade),
    apply: (s) => ({ ...s, get: { ...s.get, budget: { total: S.BUDGET.total } } }),
    off: (s) => ({ ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'budget')) }),
    controls: [
      chips('total', 'The cap', [[100, '100'], [200, '200']], { min: 1, max: S.MAX_BUDGET }, 100, field('get.budget.total', 100)),
      // How many of theirs somebody can change after an episode, where what they paid holds: none of it has to be done. (Whoever goes home is always replaced besides.)
      segment('changes', 'Changes each episode', null, [[0, 'None'], [1, '1'], [2, '2'], ['any', 'As many as you like']], 1, {
        when: holdsPaid,
        optionsFor: (pg, s) => { const now = changesIn(s); return [[0, 'None'], ...[1, 2, 3, 4].filter((n) => n < s.get.each && (n < 3 || n === now)).map((n) => [n, String(n)]), ['any', 'As many as you like']]; },
        read: (s) => (changesIn(s) >= s.get.each ? 'any' : changesIn(s)),
        write: (s, v) => { const w = waiversOf(s) || S.paidWaivers(); return { ...s, extras: { ...(s.extras || {}), waivers: { ...w, windows: { ...w.windows, schedule: 'everyEpisode', swaps: v === 'any' ? s.get.each : v } } } }; },
      }),
      chips('floor', 'The lowest price', [[0, '0'], [1, '1'], [5, '5'], [10, '10']], { min: 0, max: S.MAX_BUDGET }, S.BUDGET.floor, { ...field('get.budget.floor', S.BUDGET.floor), when: priced }, true),
      chips('ceiling', 'The highest price', [[25, '25'], [40, '40'], [50, '50']], { min: 1, max: S.MAX_BUDGET }, null, { ...ceiling, when: priced }, true),
      segment('gone', 'Someone gone home counts', 'get.budget.gone', [['zero', 'Nothing against the cap'], ['last', 'What they cost when they left']], S.CAP.gone, { ...field('get.budget.gone', S.CAP.gone), when: priced }, true),
    ],
  },
  {
    id: 'market', row: 'play', kept: true, kinds: ['draft'], name: 'Buy and sell', line: 'Trade castaways like shares each week', icon: 'chart',
    fits: (s) => fitsOr(isDraft(s) && s.get.order !== 'auction', 'Trading goes with a priced draft') || fitsOr(isObj(s.score) && s.score.by === 'moments', 'Prices come from points for what happens, not from stats'),
    on: (s) => isDraft(s) && isObj(s.get.budget) && isObj(s.get.budget.trade),
    // (A game that replaces people already, with no swaps, gets the trades: they're its swaps. Off, they go with it.)
    apply: (s) => {
      const get = { ...s.get, own: 'shared', order: 'blind', budget: { total: S.BUDGET.total, trade: {} } }, w = waiversOf(s);
      return freeOr({ ...s, get, rank: { ...plainRank(s), by: 'worth' }, ...(w ? { extras: { ...s.extras, waivers: traded({ get }, w) } } : {}) });
    },
    off: (s) => {
      const w = waiversOf(s), its = w && JSON.stringify(w.windows) === JSON.stringify(S.marketWaivers(s.get.each).windows);
      return { ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'budget')), rank: { ...plainRank(s), by: 'total' }, ...(its ? { extras: { ...s.extras, waivers: { ...w, windows: { ...S.NO_WAIVERS.windows } } } } : {}) };
    },
    controls: [
      segment('left', 'Money not spent', 'get.budget.left', [['cash', 'Cash to trade with'], ['lost', 'Lost'], ['bids', 'Bids on somebody new', 'Coming']], S.MARKET_LEFT, field('get.budget.left', S.MARKET_LEFT)),
      chips('floor', 'The lowest price', [[0, '0'], [1, '1'], [5, '5'], [10, '10']], { min: 0, max: S.MAX_BUDGET }, S.BUDGET.floor, field('get.budget.floor', S.BUDGET.floor), true),
      chips('ceiling', 'The highest price', [[25, '25'], [40, '40'], [50, '50']], { min: 1, max: S.MAX_BUDGET }, null, ceiling, true),
      stepper('fee', 'A trade costs', [0, 10], S.TRADE.fee, field('get.budget.trade.fee', S.TRADE.fee), true),
    ],
  },
  {
    id: 'spread', row: 'play', kinds: ['draft'], name: 'One from each', line: 'A team spread across the groups', icon: 'spread',
    homes: { 'get.across.then': ['keep'] },
    fits: (s, pg) => fitsOr(isDraft(s) && (pg.grouped || (pg.properties || []).length > 0), 'This season has no groups to spread across'),
    on: (s) => isDraft(s) && isObj(s.get.across),
    apply: (s, pg) => ({ ...s, get: { ...s.get, across: { of: pg.grouped ? 'group' : 'gender', then: 'keep' } } }),
    off: (s) => ({ ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'across')) }),
    controls: [segment('of', 'Across', 'get.across.of', [['group', 'The tribes'], ['gender', 'Men and women']], 'group', field('get.across.of', 'group'))],
  },
  {
    id: 'slots', row: 'play', kinds: ['draft'], name: 'A slot for a pair', line: 'One more slot that holds a pair or team the show forms', icon: 'slot',
    fits: (s, pg) => fitsOr(isDraft(s) && pg.grouped && !s.get.budget && T['group-slot'].fits(s, pg), "This season's groups can't fill a slot"),
    on: (s) => isDraft(s) && isObj(s.get.groups),
    apply: (s) => ({ ...s, get: { ...s.get, groups: { slots: S.GROUP_SLOTS.slots } } }),
    off: (s) => ({ ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'groups')) }),
    controls: [
      stepper('slots', 'Slots', [1, S.MAX_GROUP_SLOTS], 1, field('get.groups.slots', 1)),
      toggle('swap', 'Change it while it lasts', S.GROUP_SLOTS.swap, field('get.groups.swap', S.GROUP_SLOTS.swap), true),
      segment('own', 'Two of you on the same one', 'get.groups.own', [['shared', 'Fine'], ['exclusive', 'Not allowed']], S.GROUP_SLOTS.own, field('get.groups.own', S.GROUP_SLOTS.own), true),
      segment('fallback', 'Unsure who is in it', 'get.groups.fallback', [['void', "That week doesn't count"], ['carry-on', 'Follow the people'], ['next-stage', 'The next stage starts']], S.GROUP_SLOTS.fallback, field('get.groups.fallback', S.GROUP_SLOTS.fallback), true),
      segment('points', "A pair's points", 'get.groups.points', [['mean', 'Their average'], ['sum', 'Added up']], S.GROUP_SLOTS.points, field('get.groups.points', S.GROUP_SLOTS.points), true),
    ],
  },
  {
    id: 'keepers', row: 'play', kept: true, kinds: ['draft'], name: 'Keepers', line: "Keep some of last season's team", icon: 'keep',
    needs: 'a game on this couch last season',
    fits: (s, pg) => fitsOr(isDraft(s) && pg.lastSeason, "Keepers need this couch's game on the show's last season"),
    on: (s) => isDraft(s) && isObj(s.get.keep),
    apply: (s, pg) => ({ ...s, get: { ...s.get, own: 'exclusive', order: s.get.order === 'blind' ? 'snake' : s.get.order, keep: { each: S.KEEP.each, from: pg.lastSeason } } }),
    off: (s) => ({ ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'keep')) }),
    controls: [
      stepper('each', 'Keep', [1, 3], S.KEEP.each, field('get.keep.each', S.KEEP.each)),
      segment('cost', 'A keeper costs', 'get.keep.cost', [['place', 'A place on your team'], ['round', 'An early pick'], ['price', 'Their price']], 'place', field('get.keep.cost', 'place')),
      segment('fallback', 'Nobody named by the draft', 'get.keep.fallback', [['best', 'Their best who are back'], ['none', 'Nobody']], S.KEEP.fallback, field('get.keep.fallback', S.KEEP.fallback), true),
    ],
  },
  {
    id: 'replacements', row: 'play', kinds: ['draft'], name: 'Replacements', line: 'Pick someone new when one of yours goes home', icon: 'swap',
    fits: (s, pg) => fitsOr(isDraft(s) && S.waiversFit(s) && pg.results, 'Replacements need castaways who come free'),
    on: (s) => isObj(s.extras) && isObj(s.extras.waivers) && s.extras.waivers.replace !== 'never',
    apply: (s, pg) => ({ ...s, extras: { ...(s.extras || {}), waivers: traded(s, { ...S.NO_WAIVERS, replace: 'always', ...(s.get && s.get.own === 'exclusive' && !(pg && pg.sport) ? BEHIND : {}) }) } }),
    // (Any draft whose people can come free says it has none, not only one where nobody shares.)
    off: (s) => ({ ...s, extras: { ...(s.extras || {}), waivers: S.waiversFit(s) ? { ...S.NO_WAIVERS } : null } }),
    controls: [
      segment('replace', 'When', null, REPLACE_WHEN, 'always', field('extras.waivers.replace', 'always')),
      segment('own', 'From', 'extras.waivers.own', [['exclusive', "Only who's free"], ['shared', 'Anyone still in']], 'exclusive', {
        // (Where anybody can have anybody, whoever comes in is anybody too.)
        when: (s) => isObj(s.get) && s.get.own === 'exclusive',
        read: (s) => (s.extras && s.extras.waivers && isObj(s.extras.waivers.own) && s.extras.waivers.own.replace) || (s.get && s.get.own) || 'exclusive',
        write: (s, v) => pathSet(clone(s), 'extras.waivers.own.replace', v),
      }, true),
      // How few it has to come to: fewer than play, unless they say.
      stepper('short', 'Short is', [0, 5], 2, {
        when: (s) => s.extras.waivers.replace === 'whenShort',
        rangeFor: (pg, s) => [0, Math.max(0, s.get.each - 1)],
        defFor: (s) => shortBy(s),
        read: (s) => (isInt(s.extras.waivers.short, 0) ? s.extras.waivers.short : shortBy(s)),
        write: (s, v) => pathSet(clone(s), 'extras.waivers.short', v === shortBy(s) ? null : v),
      }, true),
      GOES_FIRST,
    ],
  },
  {
    // The couch's Survivor 51 Outlast (round e3o; the user, 2026-12-11: "a mid season replenish and optional one drop (swap) ... it
    // helps the game not feel like a lost cause halfway thru"): nothing replaced until a later stage (the merge), whose first episode
    // refills everyone who's out, with one optional add/drop. How Outlast starts since 2027-01-01 (the user's yes to note 1221: whoever led halfway won two times in three without it).
    id: 'refill', row: 'play', kinds: ['draft'], name: 'Fill up at the merge', line: 'Nobody’s replaced till the merge, or halfway where there isn’t one. Then everybody fills their team up and can swap one', icon: 'swap',
    fits: (s, pg) => fitsOr(isDraft(s) && S.waiversFit(s) && pg.results && (!!fillsUpAt(s.span, pg) || (Array.isArray(pg.later) && pg.later.length > 0)), 'This is too short a game to fill up in'),
    on: (s) => isObj(s.extras) && isObj(s.extras.waivers) && isObj(s.extras.waivers.from),
    apply: (s, pg) => refillAt(s, fillsUpAt(s.span, pg) || { phase: (pg && pg.later && pg.later[0] && pg.later[0].id) || 'merged' }),
    off: (s) => ({ ...s, extras: { ...(s.extras || {}), waivers: S.waiversFit(s) ? { ...S.NO_WAIVERS } : null } }),
    controls: [GOES_FIRST],
  },
  {
    id: 'pool', row: 'play', kinds: ['draft', 'pick'], name: "Who's in the pool", line: 'Everyone still in, or only some', icon: 'filter',
    homes: { 'pool.where': ['stillIn'] },
    on: () => true,
    controls: [segment('where', 'Pick from', 'pool.where', [['stillIn', 'Everyone still in'], ['props', 'One kind (a property)'], ['teams', "A team's players", 'A sport'], ['positions', 'A position', 'A sport'], ['group', 'One tribe', 'Coming']], 'stillIn', {
      read: (s) => { const w = s.pool && s.pool.where; return isObj(w) ? Object.keys(w).find((k) => k !== 'stillIn') || 'stillIn' : 'stillIn'; },
      write: (s, v, pg) => {
        const prop = ((pg && pg.properties) || [])[0];
        const where = v === 'props' && prop ? { stillIn: true, props: { [prop.key]: [prop.values[0]] } } : v === 'stillIn' ? { stillIn: true } : { stillIn: true, [v]: [] };
        return { ...s, pool: { of: 'cast', where } };
      },
    }),
    // Every way the season sorts its people, each ticked where they can be picked: all of them is anybody still in.
    ticks('who', 'Who you can pick', (pg) => kindsOfPeople(pg).map(([id, words]) => [id, words]), {
      when: (s, pg) => kindsOfPeople(pg).length > 1,
      defFor: (s, pg) => kindsOfPeople(pg).map(([id]) => id),
      read: (s, pg) => inPool(s, pg),
      write: (s, v, pg) => {
        const props = {};
        for (const p of pg.properties) {
          const on = (p.values || []).filter((x) => v.includes(`${p.key}:${x}`));
          if (on.length < (p.values || []).length) props[p.key] = on;
        }
        const next = putWhere(s, 'props', Object.keys(props).length ? props : null);
        return { ...next, pool: { ...next.pool, where: { stillIn: true, ...next.pool.where } } };
      },
    }, true),
    ticks('positions', 'Which positions', (pg) => ((pg && pg.ctx && pg.ctx.positions) || []).map((x) => [x.key, x.label]), {
      when: (s, pg) => !!(pg && pg.sport && pg.ctx && Array.isArray(pg.ctx.positions) && pg.ctx.positions.length > 1) && !(isObj(s.count) && Array.isArray(s.count.slots)),
      defFor: (s, pg) => ((pg && pg.ctx && pg.ctx.positions) || []).map((x) => x.key),
      read: (s, pg) => { const w = whereOf(s).positions; return Array.isArray(w) && w.length ? w : pg.ctx.positions.map((x) => x.key); },
      write: (s, v, pg) => putWhere(s, 'positions', pg.ctx.positions.every((x) => v.includes(x.key)) ? null : v),
    }, true),
    // What every team has to have: some of one kind of person, or of a position (a sport's lineup says its own by its places). `pg.needs`: the positions a sport's draft can ask for, its flexes too.
    counts('needs', 'A team has to have', (pg) => needsFor(pg).map(([id, words]) => [id, words]), {
      when: (s, pg) => isDraft(s) && needsFor(pg).length > 1 && !(isObj(s.count) && Array.isArray(s.count.slots)),
      read: (s) => Object.fromEntries((Array.isArray(s.get.needs) ? s.get.needs : []).map((n) => [`${n.of}:${n.value ?? n.label}`, n.n])),
      write: (s, v, pg) => {
        const { needs, ...get } = s.get;
        const known = needsFor(pg);
        const kept = (Array.isArray(needs) ? needs : []).filter((n) => !known.some(([id]) => id === `${n.of}:${n.value ?? n.label}`));
        const next = [...kept, ...known.filter(([id]) => v[id] > 0).map(([id, , of, value, values]) => ({ of, ...(values ? { label: value, values: [...values] } : { value }), n: v[id] }))];
        return { ...s, get: next.length ? { ...get, needs: next } : get };
      },
    }, true)],
  },
  {
    id: 'squares', row: 'play', kinds: ['squares'], name: 'The squares', line: 'How many, how you get them, and when they pay', icon: 'grid',
    homes: { 'get.by': ['squares'], 'score.by': ['squares'] },
    on: (s) => kindOf(s) === 'squares' && isObj(s.score) && Array.isArray(s.score.pays),
    controls: [
      segment('grid', 'How many', 'get.grid', [[10, '100'], [5, '25']], S.SQUARES.grid, field('get.grid', S.SQUARES.grid)),
      segment('take', 'You get them', 'get.take', [['pick', 'By picking'], ['deal', 'Dealt out']], S.SQUARES.take, field('get.take', S.SQUARES.take)),
      // (Worth nothing, one of them doesn't pay.)
      amounts('pays', 'What each pays', (pg, s) => paysAt(s, pg).map((at) => [String(at), payAt(at, pg)]), 1, {
        read: (s, pg) => paysAt(s, pg).map((at) => (s.score.pays.find((x) => x.at === at) || { points: 0 }).points),
        write: (s, v, pg) => ({ ...s, score: { ...s.score, pays: paysAt(s, pg).map((at, i) => ({ at, points: v[i] })).filter((x) => x.points > 0) } }),
      }),
      segment('empty', 'A square nobody has', 'score.empty', [['void', 'Pays nobody'], ['next', 'Adds to the next']], S.SQUARES.empty, field('score.empty', S.SQUARES.empty), true),
      segment('unread', 'A part cut short', 'score.unread', [['final', 'Pays on the final score'], ['void', 'Pays nobody']], S.SQUARES.unread, field('score.unread', S.SQUARES.unread), true),
    ],
  },
  {
    id: 'lines', row: 'play', kinds: ['card'], name: 'Your card', line: 'What a line is worth', icon: 'grid',
    on: (s) => isObj(s.score) && s.score.by === 'lines',
    controls: [chips('worth', 'A line is worth', [[1, '1'], [2, '2'], [3, '3'], [5, '5']], { min: 1, max: S.MAX_QUESTION_POINTS }, 1, field('score.points', 1))],
  },

  // ---- Your pick (a pick each episode) ----
  {
    id: 'pickmeans', row: 'play', kinds: ['pick'], name: 'What a pick is', line: 'Someone who stays, or someone who scores', icon: 'target',
    homes: { count: ['pick'] },
    on: () => true,
    controls: [
      segment('means', 'Pick', 'score.means', [['staysIn', 'Someone who stays', 'Right when they stay in'], ['scores', 'Someone who scores', 'Right when they score in it'], ['points', 'For their points', 'You get what they score']], 'staysIn', {
        read: (s) => (s.score && s.score.by === 'survive' ? s.score.means || 'staysIn' : 'points'),
        write: (s, v) => (v === 'points'
          ? { ...s, get: { ...s.get, repeat: 'any' }, score: { by: 'moments', points: null }, rank: { ...plainRank(s), by: 'total' } }
          : { ...s, score: { by: 'survive', means: v, points: 1 }, rank: { ...plainRank(s), by: isObj(s.rank) && s.rank.by !== 'total' ? s.rank.by : 'streak' } }),
      }),
      chips('worth', 'A right one is worth', [[1, '1'], [2, '2'], [3, '3'], [5, '5']], { min: 1, max: S.MAX_QUESTION_POINTS }, 1, { ...field('score.points', 1), when: (s) => isPool(s) }, true),
      stepper('each', 'Picks an episode', [1, S.MAX_PICKS], 1, { ...field('get.each', 1), when: (s) => !(s.score && s.score.by === 'survive') }),
      // docs/PLAN-at-risk.md: which ways out a pick that stays has to avoid, where the show has two or more.
      { id: 'ways', label: 'Which way out counts', kind: 'segment', vocab: null, options: [], def: 'all', more: false,
        when: (s, pg) => isPool(s) && s.score.means !== 'scores' && !!pg && Array.isArray(pg.ways) && pg.ways.length >= 2,
        optionsFor: (pg) => wayOptions(pg),
        read: (s, pg) => wayOf(s.score && s.score.ways, pg),
        write: (s, v, pg) => {
          const w = ((pg && pg.ways) || []).find((x) => x.id === v);
          const { ways, ...score } = s.score;
          void ways;
          return { ...s, score: w ? { ...score, ways: [...w.exits] } : score };
        } },
    ],
  },
  {
    id: 'repeat', row: 'play', kinds: ['pick'], name: 'Picking the same one again', line: 'After everyone, never, or any time', icon: 'repeat',
    on: () => true,
    controls: [
      segment('repeat', 'The same castaway again', 'get.repeat', [['cycle', 'After everyone has been picked'], ['never', 'Never'], ['any', 'Any time']], 'cycle', field('get.repeat', 'cycle')),
      segment('fallback', 'Nobody left you can pick', 'get.fallback', [['miss', 'Counts as a miss'], ['skip', 'You sit that one out']], S.NEVER.fallback, { ...field('get.fallback', S.NEVER.fallback), when: (s) => s.get && s.get.repeat === 'never' }, true),
    ],
  },
  {
    id: 'second', row: 'play', kinds: ['pick'], name: 'A second pick', line: 'Pick two on a night two go home', icon: 'two',
    fits: (s) => fitsOr(isPool(s), 'A second pick goes with a pool'),
    on: (s) => isObj(s.get) && isObj(s.get.second),
    apply: (s) => ({ ...s, get: { ...s.get, second: { fallback: S.SECOND_PICK.fallback } } }),
    off: (s) => ({ ...s, get: Object.fromEntries(Object.entries(s.get).filter(([k]) => k !== 'second')) }),
    controls: [segment('fallback', 'A night only one goes home', 'get.second.fallback', [['void', "The second doesn't count"], ['counts', 'It counts like the first']], S.SECOND_PICK.fallback, field('get.second.fallback', S.SECOND_PICK.fallback))],
  },

  // ---- The questions ----
  { id: 'addq', row: 'play', kinds: ['questions'], name: 'Add a question', line: 'Who goes home, who does a moment, how many, the order…', icon: 'plus', on: () => false, sheet: 'question' },
  {
    id: 'card', row: 'play', kinds: ['questions', 'pick'], name: 'A new card each episode', line: 'Lines drawn from the show’s moments, or our bot’s pick', icon: 'sheet',
    homes: { 'card.from': ['moments', 'bot'] },
    fits: (s, pg) => fitsOr(isQuestions(s) && pg.moments.length >= 2, 'A sheet needs moments to draw from'),
    on: (s) => isObj(s.card) && s.card.from !== 'host',
    apply: (s, pg) => ({ ...s, card: { from: 'moments', each: Math.min(4, pg.moments.length), of: pg.moments.slice(0, 8).map((m) => m.id) }, ask: [...asks(s).filter((q) => !q.card), { id: 'sheet', ask: 'This episode’s sheet', answer: 'yesNo', points: 1, asked: 'each', card: true, settle: { by: 'moment', take: 'happened' } }] }),
    // (A pick that's scored by what's on the card is nothing without it.)
    off: (s) => (isPick(s) ? s : { ...Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'card')), ask: asks(s).filter((q) => !q.card) }),
    controls: [
      segment('from', 'Who picks the lines', 'card.from', [['moments', 'In turn from the moments'], ['bot', 'Our bot, before each episode']], 'moments', field('card.from', 'moments')),
      stepper('each', 'Lines an episode', [1, S.MAX_CARD], 4, field('card.each', 4)),
      ticks('of', 'Chosen from', (pg) => ((pg && pg.moments) || []).map((m) => [m.id, String(m.label || m.id)]), {
        alike: true,
        read: (s) => (Array.isArray(s.card.of) ? s.card.of : []),
        write: (s, v, pg) => ({ ...s, card: { ...s.card, of: ((pg && pg.moments) || []).map((m) => m.id).filter((id) => v.includes(id)) } }),
      }),
      segment('fallback', 'Not ready in time', 'card.fallback', [['spec', 'The next ones in turn'], ['void', 'No sheet that episode']], S.CARD.fallback, { ...field('card.fallback', S.CARD.fallback), when: (s) => isObj(s.card) && s.card.from !== 'moments' }, true),
    ],
  },

  // ---- Scoring ----
  {
    id: 'what', row: 'scoring', kinds: ['draft'], name: 'What scores', line: 'What they do, or how long they last', icon: 'star',
    homes: { 'score.by': ['moments', 'place'] },
    on: () => true,
    controls: [segment('by', 'Points for', null, [['moments', 'What they do', 'Immunity, idols, surviving a vote'], ['place', 'How long they last', 'A point for everyone out before them']], 'moments', {
      read: (s) => (s.score && s.score.by) || 'moments',
      write: (s, v) => ({ ...s, score: v === 'place' ? { by: 'place' } : { by: 'moments', points: null }, count: v === 'place' ? { all: true } : s.count && s.count.all ? { start: Math.max(1, ((s.get && s.get.each) || 3) - 1) } : s.count }),
    })],
  },
  {
    id: 'shows', row: 'scoring', kinds: ['draft', 'pick'], name: 'Default', line: 'Every moment at the rulebook’s points', icon: 'book',
    fits: (s) => fitsOr(byMoments(s), 'This game scores by lasting'),
    on: (s) => byMoments(s) && !s.score.only && !s.score.noLoss && !s.score.big,
    // B0 (decision 10: a moment's points at start, the maker's Scoring page's editor reused: MOMENT_POINTS' step and limit): every
    // moment research answers with what it's worth in this game, − and + on each; one changed back to the rulebook's leaves the map.
    controls: [{ id: 'points', label: "What's worth points", kind: 'moments', vocab: null, options: [], def: null, more: false, step: MOMENT_POINTS.step, range: [-MOMENT_POINTS.limit, MOMENT_POINTS.limit],
      optionsFor: (pg, s) => ((pg && pg.moments) || []).map((m) => [m.id, String(m.label || m.id), ruleWorth(s, m)]),
      read: (s, pg) => Object.fromEntries(((pg && pg.moments) || []).map((m) => [m.id, momentPoints(s, m)])),
      write: (s, v, pg) => {
        // { id, points }: one moment's.
        const m = isObj(v) && ((pg && pg.moments) || []).find((x) => x.id === v.id);
        if (!m) return s;
        const pts = clampPoints(v.points);
        const map = { ...(isObj(s.score && s.score.points) ? s.score.points : {}) };
        if (pts === ruleWorth(s, m)) delete map[m.id];
        else map[m.id] = pts;
        return { ...s, score: { ...s.score, points: Object.keys(map).length ? map : null } };
      } }],
  },
  {
    id: 'only', row: 'scoring', kinds: ['draft', 'pick'], name: 'Only some moments', line: 'Pick the moments that count', icon: 'check',
    fits: (s, pg) => fitsOr(byMoments(s) && pg.moments.length >= 1, 'This game scores by lasting'),
    on: (s) => byMoments(s) && Array.isArray(s.score.only),
    // The three it scores highest, never whichever come first in the rulebook; the list under it says which, and changes them.
    apply: (s, pg) => ({ ...s, score: { ...s.score, only: biggestFirst(pg).slice(0, 3).map((m) => m.id) } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => !['only', 'hits'].includes(k))) }),
    controls: [
      // Which. (Where every number's on one list, it's ticked there: worth.tsx.)
      ticks('of', 'Which count', (pg) => ((pg && pg.moments) || []).map((m) => [m.id, String(m.label || m.id)]), {
        alike: true,
        read: (s) => s.score.only,
        write: (s, v, pg) => { const of = ((pg && pg.moments) || []).map((m) => m.id).filter((id) => v.includes(id)); return of.length ? { ...s, score: { ...s.score, only: of } } : s; },
      }),
      segment('hits', 'Each moment counts', 'score.hits', [['every', 'Every time'], ['pick', 'Once for each of yours'], ['objective', 'Once for you']], 'every', { read: (s) => (s.score && s.score.hits) || 'every', write: (s, v) => pathSet(clone(s), 'score.hits', v === 'every' ? undefined : v) }, true)],
  },
  {
    // docs/PLAN-story-games.md: only on a show that's from one, and only for an episode's questions: one or two of the five are about the book as a whole. The game says so wherever it's shown.
    id: 'book', row: 'play', kinds: ['questions'], name: 'The book too', line: 'Questions out of the book. It can give things away', icon: 'book',
    fits: (s, pg) => fitsOr(asks(s).some((q) => q.answer === 'see') && !!(pg && pg.ctx && pg.ctx.book), 'This show isn\'t from a book'),
    on: (s) => asks(s).some((q) => q.answer === 'see' && q.book === true),
    apply: (s) => ({ ...s, ask: asks(s).map((q) => (q.answer === 'see' ? { ...q, book: true } : q)) }),
    off: (s) => ({ ...s, ask: asks(s).map((q) => { const { book, ...x } = q; void book; return x; }) }),
  },
  {
    id: 'captain', row: 'scoring', kinds: ['draft'], name: 'A captain', line: 'One of yours counts twice', icon: 'crown',
    homes: { 'multiply.on': ['captain'] },
    fits: (s) => fitsOr(S.canCaptain(s), 'A captain goes with a team that wins on points'),
    on: (s) => isObj(s.score) && isObj(s.score.captain),
    apply: (s) => S.withCaptain(s, S.CAPTAIN_TIMES),
    off: (s) => S.withCaptain(s, 0),
    controls: [
      chips('times', 'Scores', [[1.5, '×1.5'], [2, '×2'], [3, '×3']], { min: 1.5, max: S.MAX_TIMES, step: 0.5 }, S.CAPTAIN_TIMES, field('score.captain.times', S.CAPTAIN_TIMES)),
      // On from when a captain is (game-spec withCaptain), until it's taken off.
      toggle('rest', 'A new captain each time', true, {
        when: (s) => !(s.span && s.span.from === s.span.to),
        read: (s) => isObj(s.score.captain) && s.score.captain.rest === true,
        write: (s, v) => { const { rest, ...captain } = s.score.captain; void rest; return { ...s, score: { ...s.score, captain: v ? { ...captain, rest: true } : captain } }; },
      }),
    ],
  },
  {
    id: 'times', row: 'scoring', kinds: ['draft', 'pick'], name: 'Points multiply', line: 'The finale, an episode or a stage counts more', icon: 'times',
    homes: { 'multiply.on': ['when'] },
    fits: (s, pg) => fitsOr((byMoments(s) && pg.results) || (isObj(s.score) && s.score.by === 'stats' && !Array.isArray(s.score.categories)), 'Multiplied points go with points for what they do'),
    on: (s) => isObj(s.score) && Array.isArray(s.score.times),
    // The finale; a sport's season has none, so its last week.
    apply: (s, pg) => { const { nums } = partsOf(s, pg); return { ...s, score: { ...s.score, times: [pg && pg.sport ? { times: 2, episode: nums.length ? nums[nums.length - 1] : (SEASON_SPAN(s) && SEASON_SPAN(s).from) || 1 } : { times: 2, finale: true }] } }; },
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'times')) }),
    controls: [
      segment('when', 'When', 'score.times', [['finale', 'The finale'], ['episode', 'One episode'], ['from', 'From an episode on'], ['phase', 'A stage']], 'finale', {
        read: (s) => { const t = s.score && s.score.times && s.score.times[0]; return t ? (t.finale ? 'finale' : t.phase ? 'phase' : t.from !== undefined ? 'from' : 'episode') : 'finale'; },
        write: (s, v, pg) => {
          const from = (SEASON_SPAN(s) && SEASON_SPAN(s).from) || 1;
          const ph = pg && ((pg.later && pg.later[0]) || (pg.phases || [])[0]);
          const t = v === 'finale' ? { finale: true } : v === 'episode' ? { episode: from } : v === 'from' ? { from } : { phase: ph ? ph.id : 'merged' };
          return { ...s, score: { ...s.score, times: [{ times: (s.score.times && s.score.times[0] && s.score.times[0].times) || 2, ...t }] } };
        },
      }),
      // Which of them, by tapping them; with none it's off (`asleep`: it's there to tap whether or not anything counts more).
      parts('on', 'Counts double', { asleep: true, finale: finaleOf, read: (s, pg) => doubledOf(s, pg).map((x) => x.at), write: (s, v, pg) => putDoubles(s, v, pg) }, true),
      chips('x', 'Counts', [[2, '×2'], [3, '×3'], [0.5, '×½']], { min: 0.5, max: S.MAX_TIMES, step: 0.5 }, 2, {
        read: (s) => (s.score && s.score.times && s.score.times[0] && s.score.times[0].times) || 2,
        write: (s, v) => ({ ...s, score: { ...s.score, times: s.score.times.map((t) => ({ ...t, times: v })) } }),
      }, true),
    ],
  },
  {
    id: 'reverse', row: 'scoring', kinds: ['draft'], name: 'Reverse', line: 'The first out scores most', icon: 'reverse',
    fits: (s) => fitsOr(T.reverse.fits(s), 'Reverse goes with points for lasting'),
    on: (s) => isObj(s.score) && s.score.reverse === true,
    apply: (s) => T.reverse.apply(s),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'reverse')) }),
  },
  {
    id: 'joined', row: 'scoring', kinds: ['draft'], name: 'How they joined', line: 'Somebody new scores less, or more', icon: 'join',
    homes: { 'multiply.on': ['joined'] },
    fits: (s, pg) => fitsOr(T.replacements.fits(s, pg), 'This needs replacements on an all-yours draft scored by lasting'),
    on: (s) => isObj(s.score) && Array.isArray(s.score.multiply),
    apply: (s) => ({ ...s, score: { ...s.score, multiply: [{ joined: 'replacement', times: [0.5] }] }, extras: { ...(s.extras || {}), waivers: { ...S.NO_WAIVERS, replace: 'always', own: { replace: 'shared' } } } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'multiply')) }),
    controls: [
      segment('joined', 'Who', 'score.multiply.joined', [['replacement', 'A replacement'], ['pickup', 'Anybody new'], ['swap', 'A swap'], ['draft', 'Drafted']], 'replacement', {
        read: (s) => (s.score && s.score.multiply && s.score.multiply[0] && s.score.multiply[0].joined) || 'replacement',
        write: (s, v) => {
          const multiply = s.score.multiply.map((m, i) => (i === 0 ? { ...m, joined: v, times: v === 'draft' ? 1.5 : Array.isArray(m.times) ? m.times : [m.times] } : m));
          const w = isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : { ...S.NO_WAIVERS, replace: 'always' };
          const waivers = v === 'swap' ? { ...w, windows: { schedule: 'everyEpisode', every: 3, swaps: Math.max(1, (w.windows && w.windows.swaps) || 0) } } : w;
          return { ...s, score: { ...s.score, multiply }, extras: { ...(s.extras || {}), waivers } };
        },
      }),
      // What the first is worth, the second, and so on; the last again after that.
      chips('times', 'They count for', [[0.75, '×¾'], [0.5, '×½'], [0.25, '×¼'], [1.5, '×1½']], { min: 0.25, max: S.MAX_TIMES, step: 0.25 }, 0.5, {
        read: (s) => { const m = s.score.multiply[0]; return Array.isArray(m.times) ? m.times[0] : m.times; },
        write: (s, v) => ({ ...s, score: { ...s.score, multiply: s.score.multiply.map((m, i) => (i === 0 ? { ...m, times: Array.isArray(m.times) ? [v, ...m.times.slice(1)] : v } : m)) } }),
      }),
      segment('per', 'Counted', 'score.multiply.per', [['team', 'By your team’s moves'], ['slot', 'By each spot on it']], S.JOINED.per, {
        read: (s) => (s.score.multiply[0] && s.score.multiply[0].per) || S.JOINED.per,
        write: (s, v) => ({ ...s, score: { ...s.score, multiply: s.score.multiply.map((m, i) => (i === 0 ? { ...m, per: v } : m)) } }),
      }, true),
      segment('then', 'Past the list', 'score.multiply.then', [['repeat', 'The last again'], ['ratio', 'Keep halving']], S.JOINED.then, {
        read: (s) => (s.score.multiply[0] && s.score.multiply[0].then) || S.JOINED.then,
        write: (s, v) => ({ ...s, score: { ...s.score, multiply: s.score.multiply.map((m, i) => (i === 0 ? { ...m, then: v } : m)) } }),
      }, true),
    ],
  },
  {
    id: 'bounty', row: 'scoring', kinds: ['draft'], name: 'Bounties on the vote', line: 'Vote out theirs, take their points', icon: 'target',
    homes: { 'score.bounty.on': ['votedOut'] },
    fits: (s, pg) => fitsOr(T.bounty.fits(s, pg), 'Bounties need votes the show records'),
    on: (s) => isObj(s.score) && isObj(s.score.bounty),
    apply: (s) => ({ ...s, score: { ...s.score, bounty: { points: 2 } } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'bounty')) }),
    controls: [paid(chips('points', 'A bounty is', [[1, '1'], [2, '2'], [3, '3']], { min: 0.5, max: S.MAX_BOUNTY / SCALE, step: 0.5 }, 2, field('score.bounty.points', 2)))],
  },
  // B0 (decisions 12 and 21: sports scoring, presets first, every stat editable under them; e-stats): a sport's draft scored by
  // its stats, each stat's points. A sport that counts receptions has fantasy football's three presets by a reception's points.
  {
    id: 'stats', row: 'scoring', kinds: ['draft'], sport: true, name: 'Points for each stat', line: 'Standard, Half PPR, PPR, or each stat your way', icon: 'chart',
    homes: { 'score.by': ['stats'] },
    fits: (s, pg) => fitsOr(pg && pg.sport && isObj(s.score) && s.score.by === 'stats' && !Array.isArray(s.score.categories), "Points for each stat are a sport's points game"),
    on: (s) => isObj(s.score) && s.score.by === 'stats' && !Array.isArray(s.score.categories),
    controls: [
      { ...segment('preset', 'Scoring', null, [['standard', 'Standard', 'No points for a catch'], ['half', 'Half PPR', 'Half a point a catch'], ['ppr', 'PPR', 'A point a catch'], ['own', 'Your own', 'Each stat as you set it']], 'half', {
        read: (s) => { const r = statPoints(s).REC; return r === undefined || r === 0 ? 'standard' : r === 0.5 ? 'half' : r === 1 ? 'ppr' : 'own'; },
        write: (s, v) => (v === 'own' ? s : withStat(s, 'REC', { standard: 0, half: 0.5, ppr: 1 }[v])),
      }), when: (s, pg) => !!(pg && pg.ctx && Array.isArray(pg.ctx.stats) && pg.ctx.stats.some((x) => x.key === 'REC')) },
      { id: 'points', label: 'Each stat', kind: 'stats', vocab: null, options: [], def: null, more: false,
        // Every stat the sport counts, with its points here (0: it scores nothing); a yard's fraction ("1 per 25") is the screen's to say.
        optionsFor: (pg, s) => ((pg && pg.ctx && Array.isArray(pg.ctx.stats) ? pg.ctx.stats : [])).map((x) => [x.key, String(x.label || x.key), statPoints(s)[x.key] || 0]),
        read: (s) => ({ ...statPoints(s) }),
        // { key, points }: one stat's; 0 leaves it out (scores nothing), one the sport doesn't count changes nothing. `by` and `on`: its points at one place ('byPlace', '4-10'), for one position
        // ('byPosition', 'GK') or in one length of match ('byFormat', '5'), where this game has a table of those.
        write: (s, v, pg) => {
          const known = pg && pg.ctx && Array.isArray(pg.ctx.stats) ? pg.ctx.stats.some((x) => x.key === (isObj(v) && v.key)) : false;
          if (!known || !Number.isFinite(Number(v.points))) return s;
          if (!v.by) return withStat(s, v.key, Number(v.points));
          const [a, b] = v.by === 'byFormat' ? [v.on, v.key] : [v.key, v.on];
          const table = ['byPlace', 'byPosition', 'byFormat'].includes(v.by) && isObj(s.score[v.by]) ? s.score[v.by] : null;
          return table && isObj(table[a]) && (b in table[a] || v.by === 'byPosition') ? { ...s, score: { ...s.score, [v.by]: { ...table, [a]: { ...table[a], [b]: Number(v.points) } } } } : s;
        } },
    ],
  },
  {
    // A game won stat by stat: which of them.
    id: 'columns', row: 'scoring', kinds: ['draft'], sport: true, name: 'The stats it’s won by', line: 'Each is a contest of its own', icon: 'grid',
    on: (s) => isObj(s.score) && s.score.by === 'stats' && Array.isArray(s.score.categories),
    controls: [ticks('of', 'Which stats', (pg, s) => {
      const known = ((pg && pg.ctx && Array.isArray(pg.ctx.categories) && pg.ctx.categories) || []).map((x) => [x.key, String(x.label || x.key)]);
      const mine = isObj(s.score) && Array.isArray(s.score.categories) ? s.score.categories : [];
      return [...known, ...mine.filter((k) => !known.some(([x]) => x === k)).map((k) => [k, k])];
    }, {
      alike: true,
      read: (s) => s.score.categories,
      write: (s, v) => ({ ...s, score: { ...s.score, categories: v } }),
    })],
  },
  { id: 'streakx', row: 'scoring', kinds: ['pick'], name: 'Worth more on a streak', line: 'Each right pick in a row counts more', icon: 'streak', coming: 'later', homes: { 'multiply.on': ['streak'] }, on: () => false },
  { id: 'pickedx', row: 'scoring', kinds: ['draft'], name: 'Worth more drafted late', line: 'A late pick that scores counts more', icon: 'clock', coming: 'later', homes: { 'multiply.on': ['picked'] }, on: () => false },

  // ---- Twists ----
  {
    id: 'traitors', row: 'twists', kept: true, kinds: ['draft'], name: 'Secret Traitors', line: 'Some of you secretly score off the rest', icon: 'mask',
    homes: { 'score.roles.deal': ['random'], 'score.roles.reveal': ['end'] },
    fits: (s, pg) => needCouch(3, pg, 'Secret Traitors') || fitsOr(T.roles.fits(s, pg), 'Traitors go with a draft scored by lasting or what they do'),
    on: (s) => isObj(s.score) && isObj(s.score.roles),
    apply: (s, pg) => ({ ...s, score: { ...s.score, roles: { count: couchOf(pg) && couchOf(pg) >= 6 ? 2 : 1, points: 2, on: pg.votes ? 'votedOut' : 'out' } } }),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'roles')) }),
    controls: [
      stepper('count', 'How many Traitors', [1, S.MAX_ROLE_SEATS], 1, field('score.roles.count', 1)),
      segment('on', 'They score when', 'score.roles.on', [['out', "Someone else's goes home"], ['votedOut', "Someone else's is voted out"]], S.ROLES.on, field('score.roles.on', S.ROLES.on)),
      paid(chips('points', 'Each time', [[1, '1'], [2, '2'], [3, '3']], { min: 0.5, max: S.MAX_ROLE_POINTS / SCALE, step: 0.5 }, 2, field('score.roles.points', 2))),
      part('reveal', 'The secret’s out', {
        none: true,
        optionsFor: () => [],
        fit: (v, s, pg) => { const { nums } = partsOf(s, pg); return v === null || (isInt(v, 1) && v < nums[nums.length - 1]); },
        read: (s) => (isInt(s.score.roles.reveal, 1) ? s.score.roles.reveal : null),
        write: (s, v) => ({ ...s, score: { ...s.score, roles: { ...s.score.roles, reveal: v === null ? 'end' : v } } }),
      }, true),
      toggle('mates', 'Traitors know each other', S.ROLES.mates, field('score.roles.mates', S.ROLES.mates), true),
      text('name', 'Their name', S.MAX_ROLE_NAME, S.ROLES.name, field('score.roles.name', S.ROLES.name), true),
    ],
  },
  {
    id: 'host', row: 'twists', kept: true, kinds: ['questions'], name: 'Rotating host', line: 'Each episode one of you sets the questions', icon: 'mic',
    homes: { 'card.from': ['host'] },
    fits: (s, pg) => needCouch(2, pg, 'A rotating host') || fitsOr(isQuestions(s) && pg.moments.length >= 2, 'A host needs moments to choose from'),
    on: (s) => isObj(s.card) && s.card.from === 'host',
    apply: (s, pg) => ({ ...s, card: { from: 'host', each: 3, of: pg.moments.slice(0, 9).map((m) => m.id) }, ask: [...asks(s).filter((q) => !q.card), { id: 'host', ask: "The host's questions", answer: 'yesNo', points: 1, asked: 'each', card: true, settle: { by: 'moment', take: 'happened' } }] }),
    off: (s) => ({ ...Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'card')), ask: asks(s).filter((q) => !q.card) }),
    controls: [
      stepper('each', 'Questions a host sets', [1, S.MAX_CARD], 3, field('card.each', 3)),
      stepper('closes', 'Hours before it airs', [1, S.MAX_HOST_HOURS], S.HOST_CARD.closes, field('card.closes', S.HOST_CARD.closes), true),
      toggle('hostAnswers', 'The host plays too', S.HOST_CARD.hostAnswers, field('card.hostAnswers', S.HOST_CARD.hostAnswers), true),
    ],
  },
  {
    id: 'toptwist', row: 'twists', kinds: ['draft', 'pick'], name: 'Twist of the week', line: 'The top scorer picks next week’s twist', icon: 'dice',
    fits: (s, pg) => fitsOr(T['top-twist'].fits(s, pg), 'A weekly twist goes with points for what they do'),
    on: (s) => isObj(s.score) && isObj(s.score.twist),
    apply: (s, pg) => T['top-twist'].apply(s, null, pg),
    off: (s) => ({ ...s, score: Object.fromEntries(Object.entries(s.score).filter(([k]) => k !== 'twist')) }),
    controls: [
      segment('who', 'Who picks', 'score.twist.who', [['top', 'The top scorer'], ['bottom', 'The bottom scorer']], S.TWIST.who, field('score.twist.who', S.TWIST.who)),
      ticks('of', 'Twists to choose from', (pg, s) => [...twistsFor(pg), ...twistsOf(s).filter((x) => !twistsFor(pg).some((y) => y.id === x.id))].map((x) => [x.id, x.name]), {
        read: (s) => s.score.twist.of.map((x) => x.id),
        write: (s, v, pg) => { const all = [...twistsFor(pg), ...s.score.twist.of]; const of = v.map((id) => s.score.twist.of.find((x) => x.id === id) || all.find((x) => x.id === id)).filter(Boolean); const { fallback, ...twist } = s.score.twist; return { ...s, score: { ...s.score, twist: { ...twist, of, ...(fallback && of.some((x) => x.id === fallback) ? { fallback } : {}) } } }; },
      }, true),
      { id: 'fallback', label: 'If nobody chooses', kind: 'segment', vocab: null, options: [], def: 'none', more: true,
        optionsFor: (pg, s) => [['none', 'No twist'], ...twistsOf(s).map((x) => [x.id, x.name])],
        ...field('score.twist.fallback', 'none') },
      segment('by', 'Top of', 'score.twist.by', [['episode', 'That episode'], ['total', 'The season so far']], S.TWIST.by, field('score.twist.by', S.TWIST.by), true),
      segment('tie', 'A tie for top', 'score.twist.tie', [['total', 'The season breaks it'], ['none', 'Nobody picks']], 'total', field('score.twist.tie', 'total'), true),
      stepper('closes', 'Choose by (hours before)', [0, S.MAX_TWIST_HOURS], S.TWIST.closes, field('score.twist.closes', S.TWIST.closes), true),
    ],
  },
  {
    id: 'majority', row: 'twists', kinds: ['questions'], name: 'Match the majority', line: 'Score for guessing what most of you say', icon: 'crowd',
    homes: { 'ask.settle': ['players'] },
    fits: (s, pg) => needCouch(3, pg, 'Matching the majority') || fitsOr(isQuestions(s) && asks(s).length < S.MAX_QUESTIONS, 'This needs guesses'),
    on: (s) => asks(s).some((q) => q.settle && q.settle.by === 'players'),
    apply: (s) => ({ ...s, ask: [...asks(s), { id: 'most', ask: 'Who will most of you say goes home?', answer: 'person', points: 2, asked: 'each', settle: { by: 'players', take: 'majority' } }] }),
    off: (s) => ({ ...s, ask: asks(s).filter((q) => !(q.settle && q.settle.by === 'players')) }),
    controls: [segment('tie', 'A tie for most', 'ask.settle.tie', [['none', 'Nobody is right'], ['all', 'Each tied answer is']], S.PLAYERS.tie, {
      read: (s) => { const q = asks(s).find((x) => x.settle && x.settle.by === 'players'); return (q && q.settle.tie) || S.PLAYERS.tie; },
      write: (s, v) => ({ ...s, ask: asks(s).map((q) => (q.settle && q.settle.by === 'players' ? { ...q, settle: { ...q.settle, tie: v } } : q)) }),
    })],
  },
  {
    id: 'beatbot', row: 'twists', kinds: ['questions'], name: 'Beat the bot', line: 'Our bot guesses too; you score when it’s wrong', icon: 'bot',
    homes: { 'ask.beat.by': ['bot'] },
    fits: (s) => fitsOr(T['beat-bot'].fits(s), 'This needs a guess the bot can make'),
    on: (s) => asks(s).some((q) => isObj(q.beat)),
    apply: (s) => T['beat-bot'].apply(s),
    off: (s) => ({ ...s, ask: asks(s).map((q) => Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'beat'))) }),
    controls: [segment('none', 'A night the bot made no guess', 'ask.beat.none', [['plays', 'Right answers still score'], ['void', "It doesn't count"]], S.BEAT.none, {
      read: (s) => { const q = asks(s).find((x) => isObj(x.beat)); return (q && q.beat.none) || S.BEAT.none; },
      write: (s, v) => ({ ...s, ask: asks(s).map((q) => (isObj(q.beat) ? { ...q, beat: { ...q.beat, none: v } } : q)) }),
    })],
  },
  {
    id: 'early', row: 'twists', kinds: ['questions'], name: 'Worth more early', line: 'The earlier you guess, the more it’s worth', icon: 'clock',
    fits: (s) => fitsOr(isQuestions(s) && asks(s).some((q) => q.closes === 'finale' || (q.asked === 'once' && q.settle && q.settle.take === 'winner')), 'This goes with a guess open until the finale'),
    on: (s) => asks(s).some((q) => isObj(q.shrink)),
    apply: (s) => ({ ...s, ask: asks(s).map((q) => (q.closes === 'finale' || (q.settle && q.settle.take === 'winner') ? { ...q, asked: 'once', closes: 'finale', shrink: { points: 1, per: 'episode' } } : q)) }),
    off: (s) => ({ ...s, ask: asks(s).map((q) => Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'shrink'))) }),
    controls: [segment('per', 'Worth less for each', 'ask.shrink.per', [['episode', 'Episode that has aired'], ['change', 'Change you make']], 'episode', {
      read: (s) => { const q = asks(s).find((x) => isObj(x.shrink)); return (q && q.shrink.per) || 'episode'; },
      write: (s, v) => ({ ...s, ask: asks(s).map((q) => (isObj(q.shrink) ? { ...q, shrink: { ...q.shrink, per: v } } : q)) }),
    })],
  },
  // Call the finale early (the gallery pass; the user, 2026-12-20: "results only come from the finale but locks 2-3 episodes
  // before the finale"): the finale's calls lock N episodes before it, the finale settling them (schema.js `early`).
  {
    id: 'callearly', row: 'twists', kinds: ['questions'], name: 'Call the finale early', line: 'Your finale calls lock a few episodes before it', icon: 'clock',
    fits: (s) => fitsOr(isQuestions(s) && asks(s).some(finaleCall), 'This goes with a call on who wins, or who makes the end'),
    on: (s) => asks(s).some((q) => isInt(q.early, 1)),
    apply: (s) => ({ ...s, ask: asks(s).map((q) => (finaleCall(q) ? { ...q, asked: 'once', closes: 'finale', early: 2 } : q)) }),
    // Off, a call locks as the game starts again, as it did before; one that opens late or is worth more early needs the finale's lock.
    off: (s) => ({ ...s, ask: asks(s).map((q) => (isInt(q.early, 1) ? Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'early' && (k !== 'closes' || q.opens || q.shrink))) : q)) }),
    controls: [stepper('early', 'Locks this many episodes before the finale', [1, S.MAX_WINDOW], 2, {
      read: (s) => { const q = asks(s).find((x) => isInt(x.early, 1)); return (q && q.early) || 2; },
      write: (s, v) => ({ ...s, ask: asks(s).map((q) => (isInt(q.early, 1) ? { ...q, early: v } : q)) }),
    })],
  },
  {
    id: 'bootcall', row: 'twists', kinds: ['draft'], name: 'Guess who goes home too', line: 'A guess each episode beside your team', icon: 'plus',
    fits: (s, pg) => fitsOr(T['boot-call'].fits(s, pg), 'This goes with a draft that runs to its end'),
    on: (s) => isDraft(s) && asks(s).some((q) => q.id === 'boot'),
    apply: (s) => T['boot-call'].apply(s),
    off: (s) => ({ ...s, ask: asks(s).filter((q) => q.id !== 'boot') }),
  },
  {
    id: 'finalepicks', row: 'twists', kinds: ['draft'], name: 'Finale picks', line: 'Guess the final three and the winner', icon: 'trophy',
    homes: { 'ask.closes': ['finale'] },
    fits: (s, pg) => fitsOr(T['finale-picks'].fits(s, pg), 'Finale picks go with a draft that runs to the finale'),
    on: (s) => isDraft(s) && asks(s).some((q) => q.id === 'top3' || (q.settle && q.settle.take === 'winner')),
    apply: (s) => ({ ...s, ask: S.finaleQuestions({ top3: 1, winner: 3, from: 'any' }) }),
    off: (s) => ({ ...s, ask: [] }),
  },

  // ---- Over the season ----
  {
    id: 'overall', row: 'season', kinds: ['stages'], name: 'The overall', line: 'How the stages add up', icon: 'trophy',
    homes: { 'overall.by': ['points', 'places', 'wins'] },
    on: (s) => Array.isArray(s.stages) && s.stages.length > 1,
    controls: [
      segment('by', 'The overall', 'overall.by', [['points', 'Points added up'], ['wins', 'Stages won'], ['places', 'Points for each place']], S.OVERALL.by, { read: (s) => (isObj(s.overall) && s.overall.by) || S.OVERALL.by, write: (s, v) => ({ ...s, overall: { by: v } }) }),
      amounts('places', 'What a place is worth', (pg) => Array.from({ length: Math.min(8, Math.max(2, seatsOf(pg) || 4)) }, (_, i) => [String(i + 1), nth(i + 1)]), 1, {
        when: (s) => isObj(s.overall) && s.overall.by === 'places',
        // (Where nobody's said, one for each of you below, and one: as many as there are of you for first.)
        read: (s, pg) => { const n = Math.min(8, Math.max(2, seatsOf(pg) || 4)); const own = isObj(s.overall) && Array.isArray(s.overall.places) ? s.overall.places : null; return Array.from({ length: n }, (_, i) => (own ? own[i] || 0 : n - i)); },
        write: (s, v) => { let n = v.length; while (n > 1 && !v[n - 1]) n--; return { ...s, overall: { ...s.overall, places: v.slice(0, n) } }; },
      }),
    ],
  },
  { id: 'onegame', row: 'season', name: 'One game', line: 'The same game all the way', icon: 'one', on: (s) => !Array.isArray(s.stages), apply: (s) => (Array.isArray(s.stages) ? expand(s.stages[0].game) : s) },
  {
    id: 'redraft', row: 'season', name: 'A new draft at a stage', line: 'Pick again when the show changes stage', icon: 'redraft',
    homes: { 'score.by': ['stages'], 'overall.by': ['points'], 'extras.draft.opens': ['start'] },
    fits: (s, pg) => fitsOr(!Array.isArray(s.stages) && T.redraft.fits(s, pg), 'A new draft needs a draft that runs to the end'),
    on: (s) => Array.isArray(s.stages) && s.stages.length === 2 && s.stages.every((x) => x.game && x.game.get && x.game.get.by === 'draft') && !s.stages[1].on,
    apply: (s, pg) => T.redraft.apply(s, null, pg),
    controls: [segment('overall', 'The overall', 'overall.by', [['points', 'Points added up'], ['wins', 'Stages won'], ['places', 'Points for each place']], S.OVERALL.by, field('overall.by', S.OVERALL.by))],
  },
  {
    id: 'shakeup', row: 'season', name: 'A redraft on a shake-up', line: 'New teams whenever the show shakes things up', icon: 'shuffle',
    fits: (s) => fitsOr(isDraft(s) && toEnd(s), 'A redraft needs a draft that runs to the end'),
    on: (s) => Array.isArray(s.stages) && s.stages.some((x) => isObj(x.on)),
    apply: (s) => {
      const { span, ...game } = s;
      return { stages: [{ id: 'draft', name: 'Draft', game: { ...game, span: { from: span.from } } }, { id: 'redraft', name: 'New draft', on: { again: true }, game: clone(game) }], overall: { by: 'points' } };
    },
    controls: [
      { id: 'kinds', label: 'A new draft when', kind: 'checklist', vocab: 'on.change', def: S.ON_CHANGE.change,
        options: [['teams-formed', 'Teams are formed'], ['pairs-formed', 'Pairs are formed'], ['split-into-individuals', 'Everyone plays alone'], ['merge', 'The merge'], ['swap', 'A swap'], ['swap-all', 'A swap that changes every tribe'], ['newcomer', 'Someone new arrives'], ['new-phase', 'A new stage starts']],
        read: (s) => { const st = Array.isArray(s.stages) && s.stages.find((x) => isObj(x.on)); return st && Array.isArray(st.on.change) ? st.on.change : S.ON_CHANGE.change; },
        write: (s, v) => ({ ...s, stages: s.stages.map((x) => (isObj(x.on) ? { ...x, on: { change: Array.isArray(v) ? v : [v], again: true } } : x)) }) },
      segment('ok', 'A change is taken', 'extras.changes.ok', [['auto', 'By itself, with Undo'], ['maker', 'When I say so'], ['vote', 'When the couch votes']], S.CHANGES.ok, { ...field('extras.changes.ok', S.CHANGES.ok), kept: askedChange }),
      segment('unanswered', 'Nobody answers in time', 'extras.changes.unanswered', [['start', 'It starts anyway'], ['carry-on', 'The old teams carry on']], S.CHANGES.unanswered, { ...field('extras.changes.unanswered', S.CHANGES.unanswered), kept: askedChange }, true),
    ],
  },
  {
    id: 'halves', row: 'season', name: 'Two halves', line: 'One game to a stage, another after', icon: 'halves',
    homes: { 'overall.by': ['wins'] },
    fits: (s, pg) => fitsOr(pg.later.length > 0 && !Array.isArray(s.stages), 'Two halves need a stage still to come'),
    on: (s) => Array.isArray(s.stages) && isObj(s.overall) && s.overall.by === 'wins',
    apply: (s, pg) => ({ ...T.redraft.apply(s, null, pg), overall: { by: 'wins' } }),
  },
  {
    id: 'minis', row: 'season', name: 'A season of mini-games', line: 'A different game for each stretch', icon: 'stack',
    homes: { 'overall.by': ['places'] },
    fits: (s, pg) => fitsOr(pg.later.length > 0 || (pg.left || 0) >= 4, 'Mini-games need a few stretches left'),
    on: (s) => Array.isArray(s.stages) && s.stages.length >= 3,
    sheet: 'stages',
  },
  {
    id: 'alongside', row: 'season', name: 'Two games at once', line: 'A second game beside this one, like trivia', icon: 'pair',
    fits: (s, pg) => fitsOr(T['trivia-too'].fits(s, pg) || (!Array.isArray(s.stages) && pg.trivia), 'Nothing plays beside this yet'),
    on: (s) => Array.isArray(s.stages) && s.stages.some((x) => x.alongside),
    apply: (s, pg) => (T['trivia-too'].fits(s, pg) ? T['trivia-too'].apply(s) : { stages: [{ id: 'main', name: 'The game', game: { ...s } }, { id: 'trivia', name: 'Trivia', alongside: true, game: { get: { by: 'none' }, score: { by: 'answers' }, rank: { by: 'total' }, span: clone(s.span), ask: [{ id: 'trivia', ask: 'Trivia about the episode before', answer: 'trivia', points: 1, asked: 'each', settle: { by: 'trivia' } }] } }], overall: { by: 'points' } }),
  },
  { id: 'sidegame', row: 'season', name: 'A side game while a pair lasts', line: 'A second game while the show is in pairs', icon: 'link', fits: (s, pg) => fitsOr(pg.grouped, 'This season has no pairs'), on: (s) => Array.isArray(s.stages) && s.stages.some((x) => isObj(x.side)), sheet: 'stages' },
  { id: 'nextshow', row: 'season', name: 'Then another show', line: 'Carry on into another show’s season', icon: 'tv', needs: "the other show's season set up", on: (s) => Array.isArray(s.stages) && s.stages.some((x) => x.season), sheet: 'stages' },

  // ---- The details ----
  {
    // Where teams are shared nobody waits for anybody, so there's no waiver week to set: only swaps, off till they're turned on.
    id: 'waivers', row: 'details', kinds: ['draft'], name: 'Waivers', line: 'Swaps for someone free during the season', icon: 'swap',
    nameFor: (s, pg) => (onShow(s, pg) ? ['Swaps', 'One of yours for somebody else still in'] : null),
    fits: (s, pg) => fitsOr(S.waiversFit(s), onShow(s, pg) ? 'Swaps need somebody free to bring in' : 'Waivers need castaways who come free'),
    on: (s, pg) => (asYouGo(s, pg) ? swapsOf(s) > 0 : isObj(s.extras) && isObj(s.extras.waivers) && !(s.extras.waivers.replace === 'never' && s.extras.waivers.windows && s.extras.waivers.windows.swaps === 0)),
    apply: (s, pg) => (asYouGo(s, pg) ? withSwaps(s, 1) : { ...s, extras: { ...(s.extras || {}), waivers: { ...S.NO_WAIVERS, replace: 'whenShort', windows: { ...S.NO_WAIVERS.windows, schedule: 'everyEpisode', swaps: 1 } } } }),
    off: (s, pg) => (asYouGo(s, pg) ? withSwaps(s, 0) : { ...s, extras: { ...(s.extras || {}), waivers: { ...S.NO_WAIVERS } } }),
    controls: [
      // Settings Round 4: Manage this game's names for the feels (the stored values stay casual, balanced, competitive).
      { ...segment('feel', 'How it feels', null, S.WAIVER_FEELS.map((v) => [v, FEEL_NAMES[v] || v]), 'balanced', field('extras.waivers.feel', 'balanced')), rec: 'balanced', when: weekly },
      segment('order', 'Who goes first', null, [['rolling', 'Rolling'], ['leastPoints', 'Fewest points'], ['mostPoints', 'Most points']], 'rolling', { ...field('extras.waivers.order', 'rolling'), when: weekly }, true),
      segment('hours', 'Claims close', null, S.WAIVER_HOURS.map((h) => [h, `${h} h before`]), 24, { ...field('extras.waivers.hours', 24), when: weekly }, true),
      // (A show's few; a sport's, up to the whole team.)
      stepper('swaps', 'Swaps each', [1, 3], 1, {
        rangeFor: (pg, s) => [1, asYouGo(s, pg) || !isObj(s.get) || !isInt(s.get.each, 1) ? 3 : s.get.each],
        read: (s, pg) => (asYouGo(s, pg) ? swapsOf(s) : pathGet(s, 'extras.waivers.windows.swaps') || 0),
        write: (s, v, pg) => (asYouGo(s, pg) ? withSwaps(s, v) : pathSet(clone(s), 'extras.waivers.windows.swaps', v)),
      }),
      segment('often', 'How often', null, [['everyEpisode', 'Every episode'], ['every', 'Every 3']], 'every', {
        optionsFor: (pg, s) => [['everyEpisode', 'Every episode'], ['every', `Every ${pathGet(s, 'extras.waivers.windows.every') || 3}`], ...(asYouGo(s, pg) ? [] : [['manual', 'When you open one']])],
        read: (s) => pathGet(s, 'extras.waivers.windows.schedule') || 'every',
        // (One for every game day goes with a week of them every week.)
        write: (s, v) => { const out = pathSet(clone(s), 'extras.waivers.windows.schedule', v); if (v !== 'everyEpisode') delete out.extras.waivers.daily; return out; },
      }),
      stepper('every', 'Episodes between', [2, 8], 3, { ...field('extras.waivers.windows.every', 3), when: (s) => pathGet(s, 'extras.waivers.windows.schedule') === 'every' }, true),
      segment('swap', 'A swap’s for', 'extras.waivers.own', [['exclusive', "Only who's free"], ['shared', 'Anyone still in']], 'exclusive', {
        when: (s) => isObj(s.get) && s.get.own === 'exclusive' && (pathGet(s, 'extras.waivers.windows.swaps') || 0) > 0,
        read: (s) => pathGet(s, 'extras.waivers.own.swap') || s.get.own,
        write: (s, v) => pathSet(clone(s), 'extras.waivers.own.swap', v),
      }, true),
      segment('daily', 'They run', null, [[false, 'Once a week'], [true, 'Every game day']], false, {
        when: (s, pg) => weekly(s, pg) && s.closes === 'game' && pathGet(s, 'extras.waivers.windows.schedule') === 'everyEpisode',
        read: (s) => pathGet(s, 'extras.waivers.daily') === true,
        write: (s, v) => pathSet(clone(s), 'extras.waivers.daily', v === true ? true : undefined),
      }, true),
      segment('after', 'Anybody left after that', null, [[true, 'First to ask'], [false, 'Nobody gets them']], true, { ...field('extras.waivers.freeAgency', true), when: weekly }, true),
    ],
  },
  {
    id: 'room', row: 'details', kinds: ['draft'], name: 'The draft’s time', line: 'When it opens, and a clock on each pick', icon: 'clock',
    on: () => true,
    controls: [
      segment('opens', 'The draft opens', 'extras.draft.opens', [['any', 'Any time before it starts'], ['start', 'Once its start is known', "So it drafts from who's still in"]], 'any', room('opens', 'any'), true),
      day('at', 'Draft day', {
        read: (s) => pathGet(s, 'extras.draft.at') ?? null,
        write: (s, v) => room('at', null).write(s, v),
      }, true),
      segment('timer', 'A clock on each pick', null, S.DRAFT_TIMERS.map((t) => [t, t ? `${t / 60} min` : 'None']), 0, room('timer', 0)),
      segment('away', 'Someone away', null, [['wait', 'Wait for them'], ['queue', 'Use their list']], 'wait', room('away', 'wait'), true),
    ],
  },
  // B0 (decision 10: a lock by the day or the week; e-cats, e-week): when a sport's moves lock, each way our check plays here.
  {
    id: 'lock', row: 'details', sport: true, name: 'Lineups lock', line: "At each game's start, the day's first, or the week's first", icon: 'clock',
    homes: { closes: ['daily', 'weekly', 'game'] },
    fits: (s, pg) => fitsOr(pg && pg.sport, "A lock by the day or the week is a sport's"),
    on: (s, pg) => !!(pg ? pg.sport : true),
    // Its homes are the sport's own locks (homes above); at the start is every game's (the pace cards' At airtime).
    controls: [{ ...segment('closes', 'They lock', null, [['game', "At each one's own game", 'The rest stay yours to change until theirs start'], ['daily', "Each day's first game", 'For every game that day'], ['weekly', "The week's first game", 'For every game that week'], ['start', 'As each part starts']], 'start', {
      read: (s) => s.closes || 'start',
      // Waivers every game day go only with a lock at each game (the engine's, BACKLOG 219): a lock by the day or the week brings them
      // back to once a part, as a weekly league's are.
      write: (s, v) => {
        const w = isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : null;
        const out = { ...s, closes: v };
        if (v !== 'game' && w && w.daily) out.extras = { ...s.extras, waivers: Object.fromEntries(Object.entries(w).filter(([k]) => k !== 'daily')) };
        return out;
      },
    }),
      optionsFor: (pg, s) => [['game', "At each one's own game", 'The rest stay yours to change until theirs start'], ['daily', "Each day's first game", 'For every game that day'], ['weekly', "The week's first game", 'For every game that week'], ['start', 'As each part starts']]
        .filter(([v]) => (isObj(s) && s.closes === v) || check(changeById('lock').controls[0].write(clone(s), v), pg).ok) }],
  },
  {
    // Just me (docs/design-round/couch-quiet-journey.md, the user took the recommendation 2026-12-06): at Start, nobody new is a game
    // for one, so the couch isn't told it started (start/use-start.ts) and it's never on their lists to join. Its words stay
    // Manage this game's ("Nobody new": Settings Round 4, one set of words); its help line says what it means at Start.
    id: 'join', row: 'details', name: 'Who can join', line: 'Anyone on the couch, they ask first, or nobody new', icon: 'door',
    on: () => true,
    controls: [segment('join', 'Joining', null, [['open', 'Anyone on the couch'], ['ask', 'They ask first'], ['locked', 'Nobody new', "Just you: nobody joins, and the couch isn't told"]], 'open', {
      // Left alone, anybody on the couch walks in: all season where two of you can have the same one; where nobody shares, till it's drafted, and they ask from then on (GhostLogic.joinMode).
      // So it's never written as open there: it's left alone.
      read: (s) => pathGet(s, 'extras.join') ?? 'open',
      write: (s, v) => pathSet(clone(s), 'extras.join', v === 'open' && isDraft(s) && s.get.own === 'exclusive' ? undefined : v),
    })],
  },
  {
    // A guess for whoever leaves an episode (bot-logic.js guesses), never where there's a stake on everything asked. A show's: a sport's picks lock a game at a time.
    id: 'forgot', row: 'details', kinds: ['pick', 'questions'], show: true, name: 'If somebody forgets', line: 'We guess for them, or they miss it', icon: 'clock',
    fits: (s) => fitsOr(S.guessFits(s), 'Nobody’s points are ever bet for them'),
    on: (s, pg) => !(pg && pg.sport) && S.guessFits(s),
    controls: [segment('forgot', 'If somebody forgets', null, [['guess', 'We guess for them', 'Once the episode starts. It says we guessed'], ['none', 'They miss it']], 'none', {
      read: (s) => pathGet(s, 'extras.forgot') || 'none',
      write: (s, v) => ({ ...s, extras: Object.fromEntries([...Object.entries(s.extras || {}).filter(([k]) => k !== 'forgot'), ...(v === 'guess' ? [['forgot', 'guess']] : [])]) }),
    }, true)],
  },
  // Lineups hidden went in Settings Round 4: the app hides others' lineups until the lock whatever extras.hideStarters says, so the
  // control did nothing (settings rule 2). A game made with it keeps the field.
];

/** Whether a game has a bet on it: a stake, a bank, a pot, a lone right answer, a parlay, a ticket or a rollover (a game's side bets, kept
 *  from before they went, aren't one: BACKLOG 607). */
function betOn(s) {
  return asks(s).some((q) => q.wager !== undefined || q.share || q.rollover || q.answer === 'ticket') || (isObj(s.score) && (isObj(s.score.bank) || Array.isArray(s.score.parlays)));
}
/** Every bet off: stakes, banks, pots, parlays, tickets, rollovers (side bets aren't touched: BACKLOG 607). A question's points come back to 1 where a pot or a
 *  stake had them at 0 or 10. */
function offBets(s) {
  const out = clone(s);
  out.ask = asks(out).filter((q) => q.answer !== 'ticket').map((q) => {
    const x = { ...q };
    const was = !!(x.share || x.wager !== undefined);
    for (const k of ['wager', 'odds', 'usual', 'record', 'split', 'share', 'rollover']) delete x[k];
    if (was && (x.points === 0 || x.points >= 10)) x.points = 2;
    return x;
  });
  if (isObj(out.score)) for (const k of ['bank', 'parlays']) delete out.score[k];
  return out;
}
/** No side bets (BACKLOG 607): a new game's, whatever its preset carried, in it and each of its stages. Only for a game being made:
 *  one that had them keeps them (Settings never calls this), so no earlier bet's points leave its totals. */
function noSideBets(s) {
  if (!isObj(s)) return s;
  // A game in stages has no extras of its own: its stages' games do. Any other says null, so its preset's never fills them in.
  if (Array.isArray(s.stages)) {
    for (const st of s.stages) if (isObj(st) && isObj(st.game)) noSideBets(st.game);
  } else {
    s.extras = { ...(isObj(s.extras) ? s.extras : {}), bets: null };
  }
  return s;
}

/** Who outlasts whom has everybody in it (the user, 2026-12-26: a question never picks a person out): a game being made pairs up whoever's
 *  in, however it was typed or kept, in it and each of its stages. Only for a game being made: one that's there keeps the pairs it has. */
function everybodyPaired(s) {
  if (!isObj(s)) return s;
  if (Array.isArray(s.stages)) for (const st of s.stages) if (isObj(st)) everybodyPaired(st.game);
  if (Array.isArray(s.ask)) for (const q of s.ask) if (isObj(q) && q.answer === 'pairs') q.pairs = 'all';
  return s;
}

// ---------- a question's own settings (The questions › a question) ----------

/** The kinds of question Add a question offers, each with how it's asked and settled (the engine's TAKES), plain words first. */
const QUESTION_KINDS = [
  { id: 'out', name: 'Who goes home', answer: 'person', settle: { by: 'results', take: 'out' }, asked: 'each', points: 2, needs: 'results' },
  { id: 'winner', name: 'Who wins', answer: 'person', settle: { by: 'results', take: 'winner' }, asked: 'once', closes: 'finale', points: 5, needs: 'winner' },
  { id: 'who', name: 'Who does a moment', answer: 'person', settle: { by: 'moment', take: 'who' }, asked: 'each', points: 2, moment: true },
  { id: 'happens', name: 'Does it happen', answer: 'yesNo', settle: { by: 'moment', take: 'happened' }, asked: 'each', points: 1, moment: true },
  { id: 'count', name: 'How many', answer: 'number', settle: { by: 'moment', take: 'count' }, asked: 'each', points: 2, moment: true },
  { id: 'ou', name: 'Over or under', answer: 'overUnder', settle: { by: 'moment', take: 'count' }, asked: 'once', points: 2, moment: true, line: 6.5 },
  { id: 'most', name: 'Who does it most', answer: 'person', settle: { by: 'moment', take: 'most' }, asked: 'once', points: 5, moment: true },
  { id: 'first', name: 'Who does it first', answer: 'person', settle: { by: 'moment', take: 'first' }, asked: 'once', points: 3, moment: true },
  { id: 'group', name: 'Which tribe', answer: 'group', settle: { by: 'moment', take: 'who' }, asked: 'each', points: 1, moment: 'group', needs: 'grouped' },
  { id: 'choice', name: 'How many, from a list', answer: 'choice', settle: { by: 'moment', take: 'count' }, asked: 'each', points: 1, moment: true, options: ['0', '1', '2+'] },
  { id: 'order', name: 'The order they go', answer: 'order', settle: { by: 'results', take: 'order' }, asked: 'once', points: 2, pick: 5, within: 2, needs: 'results' },
  { id: 'confidence', name: 'Rank who goes, surest first', answer: 'confidence', settle: { by: 'results', take: 'out' }, asked: 'each', points: 1, pick: 5, needs: 'results', homes: { 'multiply.on': ['rank'] } },
  { id: 'chips', name: 'Spread chips on who wins', answer: 'chips', settle: { by: 'results', take: 'winner' }, asked: 'once', points: 1, chips: 10, needs: 'winner' },
  // B0 (PLAN-create-a-game.md; round 24's Conor: "the next one voted out gets more than 5.5 votes against them").
  { id: 'votes', name: 'Votes against the next one out', answer: 'overUnder', settle: { by: 'results', take: 'votes', about: 'votedOut' }, asked: 'each', points: 2, needs: 'votes', line: 5.5 },
  { id: 'split', name: 'The final vote split', answer: 'split', settle: { by: 'results', take: 'split' }, asked: 'once', points: 5, needs: 'votes' },
  { id: 'pairs', name: 'Who outlasts whom', answer: 'pairs', settle: { by: 'results', take: 'outlast' }, asked: 'once', points: 1, pairs: 'all', needs: 'results' },
  { id: 'role', name: 'Who has a secret role', answer: 'person', settle: { by: 'role', take: 'end' }, asked: 'once', points: 3, needs: 'roles' },
  { id: 'phase', name: 'When a stage starts', answer: 'number', settle: { by: 'phase', take: 'starts' }, asked: 'once', points: 3, needs: 'later' },
  { id: 'leader', name: 'Who leads the points', answer: 'person', settle: { by: 'points', take: 'most' }, asked: 'once', points: 3 },
  { id: 'quote', name: 'Who says the title', answer: 'person', settle: { by: 'fact', fact: 'titleQuote', take: 'who' }, asked: 'each', points: 1, needs: 'facts' },
  // A story's, and a game of its own: never one more question in another (`alone`: its page is where it's answered; docs/PLAN-story-games.md).
  { id: 'see', name: 'What happens next?', answer: 'see', settle: { by: 'see' }, asked: 'each', closes: 'start', points: 1, needs: 'episodes', alone: true },
  { id: 'trivia', name: 'Trivia on the last episode', answer: 'trivia', settle: { by: 'trivia' }, asked: 'each', points: 1, needs: 'trivia' },
  { id: 'side', name: 'Who wins the game', answer: 'side', settle: { by: 'final', take: 'winner' }, asked: 'each', points: 1, sport: true },
  { id: 'stat', name: 'Who leads a stat', answer: 'person', settle: { by: 'stat', take: 'most' }, asked: 'each', points: 2, sport: true },
  { id: 'total', name: "The game's total", answer: 'overUnder', settle: { by: 'final', take: 'total' }, asked: 'each', points: 1, sport: true },
  { id: 'bracket', name: 'The bracket', answer: 'bracket', settle: { by: 'final', take: 'bracket' }, asked: 'once', points: 1, sport: true },
];
/** Asked once, and right or wrong at the finale. (One that never says how it's asked is asked once.) */
const atFinale = (q) => (q.asked || 'once') === 'once' && q.closes === 'finale';
/** A question's own controls (its sheet under The questions): how it's asked, until when, from whom, about each, its points. */
const QUESTION_CONTROLS = [
  // A ceremony's ballot (game-spec/schema.js `awards`): a point each, or long shots worth more, where somebody's said how likely its nominees are.
  { ...segment('way', 'How it’s won', null, [['right', 'Most right wins'], ['long', 'Long shots pay more']], 'right', { when: (q, pg) => q.awards === true && !q.films && !(pg && pg.ctx && pg.ctx.chances === false), read: (q) => (q.longShots ? 'long' : 'right'), write: (q, v) => { const rest = { ...q }; delete rest.longShots; return v === 'long' ? { ...rest, longShots: true } : rest; } }), ballot: true },
  // One in their own words: what it says, and whether it's answered yes or no or with somebody. (Which of the show's moments settles it is `moment`, below.)
  text('words', 'What it asks', 199, '', { when: (q) => q.own === true, read: (q) => String(q.ask || ''), write: (q, v) => { const w = String(v || '').trim().replace(/\s+/g, ' ').slice(0, 199); return w.length < 3 ? q : { ...q, ask: /[?.!]$/.test(w) ? w : `${w}?` }; } }),
  segment('answer', 'Answered with', 'ask.answer', [['yesNo', 'Yes or no'], ['person', 'Somebody']], 'yesNo', { when: (q) => q.own === true && isObj(q.settle) && q.settle.by === 'moment', read: (q) => q.answer, write: (q, v) => ({ ...q, answer: v, settle: { ...q.settle, take: OWN_TAKE[v] } }) }),
  segment('asked', 'Asked', 'ask.asked', [['each', 'Each episode'], ['once', 'Once'], ['every', 'Every few episodes'], ['phase', 'Each stage']], 'each', { read: (q) => q.asked || 'once', write: (q, v) => ({ ...q, asked: v, ...(v === 'every' ? { every: 2 } : {}) }) }),
  segment('closes', 'Open until', 'ask.closes', [['start', 'It starts'], ['finale', 'The finale starts']], 'start', { read: (q) => q.closes || 'start', write: (q, v) => ({ ...q, closes: v }) }, true),
  // (Pick a few adds up what its people do: nobody's right, so there's nothing it's worth to be.)
  paid(chips('points', 'Worth', [[1, '1'], [2, '2'], [3, '3'], [5, '5']], { min: 0, max: S.MAX_QUESTION_POINTS / SCALE }, 2, { when: (q) => !addsUp(q), read: (q) => q.points, write: (q, v) => ({ ...q, points: v }) })),
  stepper('pick', 'How many to name', [1, S.MAX_PICK], 1, { read: (q) => q.pick || 1, write: (q, v) => ({ ...q, pick: v }) }, true),
  segment('from', 'From', 'ask.from', [['cast', 'Everyone still in'], ['team', 'Your own team']], 'cast', { read: (q) => q.from || 'cast', write: (q, v) => ({ ...q, from: v }) }, true),
  segment('each', 'Ask it about', 'ask.each', [['person', 'Each person still in'], ['game', "Each game of the week"]], null, { read: (q) => q.each || null, write: (q, v) => ({ ...q, each: v || undefined }) }, true),
  segment('fallback', 'Unsure who is in a group', 'ask.fallback', [['void', "That week doesn't count"], ['carry-on', 'Follow the people'], ['next-stage', 'The next stage starts']], 'void', { read: (q) => q.fallback || 'void', write: (q, v) => ({ ...q, fallback: v }) }, true),
  // One is its own episode, as a question that never says is (it read as three where nothing was set).
  stepper('over', 'Over the next (episodes)', [1, S.MAX_WINDOW], 1, { read: (q) => q.over || 1, write: (q, v) => { const { over, ...x } = q; void over; return v > 1 ? { ...x, over: v } : x; } }, true),
  // One that's right for the finale can open late: only for its last few episodes (0: with the season).
  stepper('opens', 'Opens for the last', [0, S.MAX_WINDOW], 0, { when: (q) => atFinale(q), read: (q) => (isObj(q.opens) ? q.opens.last : 0), write: (q, v) => { const { opens, ...x } = q; void opens; return v ? { ...x, opens: { last: v } } : x; } }, true),
  // (Only where there's a next one of it.)
  toggle('rollover', 'Nobody right, it rolls over', false, { when: (q) => ['each', 'every', 'phase'].includes(q.asked) && q.wager === undefined && q.each !== 'game' && q.answer !== 'bracket', read: (q) => q.rollover === true, write: (q, v) => { const { rollover, ...x } = q; void rollover; return v ? { ...x, rollover: true } : x; } }, true),
  segment('share', 'Right together', 'ask.share', [['none', 'Each of you gets them'], ['split', 'You share them'], ['only', 'Only somebody alone']], 'none', { when: (q) => q.wager === undefined, read: (q) => q.share || 'none', write: (q, v) => { const { share, ...x } = q; void share; return v === 'none' ? x : { ...x, share: v }; } }, true),
  segment('shrink', 'Worth less', 'ask.shrink.per', [['none', 'Never'], ['episode', 'For each episode that’s aired'], ['change', 'For each change you make']], 'none', { when: (q) => atFinale(q), read: (q) => (isObj(q.shrink) ? q.shrink.per || 'episode' : 'none'), write: (q, v, pg, unit = 1) => { const { shrink, ...x } = q; return v === 'none' ? x : { ...x, shrink: { points: (isObj(shrink) && shrink.points) || unit, per: v } }; } }, true),
  paid(stepper('less', 'Less each time', [1, 20], 1, { when: (q) => isObj(q.shrink) && atFinale(q), read: (q) => q.shrink.points || 1, write: (q, v) => ({ ...q, shrink: { ...q.shrink, points: v } }) }, true)),
  { id: 'odds', label: 'A right bet pays', kind: 'chips', vocab: null, options: [['even', '×2'], [2.5, '×2½'], [3, '×3'], [4, '×4'], ['pool', 'The pool'], ['likely', 'By how likely']], other: { min: 1.5, max: S.MAX_TIMES, step: 0.5 }, def: 'even', more: true, when: (q) => q.wager !== undefined && q.answer !== 'ticket', read: (q) => q.odds ?? 'even', write: (q, v) => { const { odds, ...x } = q; void odds; if (x.split && (v === 'likely' || q.odds === 'likely' || v === 'pool' || !(Number(v) > 1.5))) delete x.split; return v === 'even' || v === 2 ? x : { ...x, odds: v }; } },
  stepper('within', 'Close enough', [0, S.MAX_WITHIN], 0, { when: (q) => q.answer === 'number' || q.answer === 'order', read: (q) => q.within || 0, write: (q, v) => ({ ...q, within: v }) }, true),
  segment('rounds', 'Later rounds are worth', 'ask.rounds', [['double', 'Double each time'], ['same', 'The same']], 'double', { when: (q) => q.answer === 'bracket', read: (q) => q.rounds || 'double', write: (q, v) => ({ ...q, rounds: v }) }, true),
  // B0 (PLAN-create-a-game.md decision 3: a question is a sentence with slots, what's counted, about whom, the line). Their options
  // are the season's (optionsFor), so a screen reads them through questionControls; writing one rewords the question (askWords)
  // unless it's in someone's own words.
  { id: 'moment', label: "What's counted", kind: 'segment', vocab: null, options: [], def: null, more: false,
    when: (q) => counted(q) || namesBy(q) || (q.own === true && isObj(q.settle) && q.settle.by === 'moment'), optionsFor: (pg, q) => [...(pg && pg.votes && counted(q) ? [['votes', 'Votes against']] : []), ...((pg && pg.moments) || []).map((m) => [m.id, String(m.label || m.id)])],
    read: (q) => (isVotes(q) ? 'votes' : q.settle && q.settle.moment) || null,
    write: (q, v, pg) => {
      if (namesBy(q)) { const x = { ...q, settle: { ...q.settle, moment: v } }; return { ...x, ask: askNaming(x, pg) }; }
      const st = { ...q.settle };
      const whom = { ...(st.who !== undefined ? { who: st.who } : {}), ...(st.about !== undefined ? { about: st.about } : {}) };
      if (v === 'votes') return { ...q, settle: { by: 'results', take: 'votes', ...whom } };
      // From the votes to a moment: a count (an over/under's or a number's), else what the question's answer takes.
      const take = isVotes(q) ? 'count' : st.take;
      return { ...q, settle: { by: 'moment', moment: v, take, ...whom } };
    } },
  { id: 'stat', label: 'Which stat', kind: 'segment', vocab: null, options: [], def: null, more: false,
    when: (q) => isObj(q.settle) && q.settle.by === 'stat',
    optionsFor: (pg) => statsIn(pg),
    read: (q) => q.settle.stat || null,
    write: (q, v, pg) => { const x = { ...q, settle: { ...q.settle, stat: v } }; return { ...x, ask: askStat(x, pg) }; } },
  { id: 'about', label: 'About', kind: 'segment', vocab: null, options: [], def: 'all', more: false,
    when: (q) => counted(q) && q.each !== 'game',
    optionsFor: (pg, q) => [
      ['all', 'Everyone, added up'],
      ...(q && q.asked === 'each' && pg && pg.votes ? [['votedOut', 'The next one voted out']] : []),
      ...(q && !isVotes(q) && q.closes !== 'finale' && S.EACH_SETTLES_FOR[q.answer] ? [['each', 'Each one still in']] : []),
      ...((pg && pg.cast) || []).map((c) => [`who:${c.id}`, c.name]),
    ],
    read: (q) => (q.each === 'person' ? 'each' : q.settle && q.settle.who !== undefined ? `who:${q.settle.who}` : (q.settle && q.settle.about) || 'all'),
    write: (q, v) => {
      const { who, about, ...st } = q.settle || {};
      void who; void about;
      const x = { ...q, settle: st };
      delete x.each;
      if (v === 'each') return { ...x, each: 'person', closes: 'start' };
      if (v === 'votedOut') return { ...x, asked: 'each', settle: { ...st, about: 'votedOut' } };
      if (typeof v === 'string' && v.startsWith('who:')) return { ...x, settle: { ...st, who: v.slice(4) } };
      return x;
    } },
  // docs/PLAN-at-risk.md: which ways out count, for a guess at who goes home, where the show has two or more.
  { id: 'ways', label: 'Which way out counts', kind: 'segment', vocab: null, options: [], def: 'all', more: false,
    when: (q, pg) => isObj(q.settle) && q.settle.by === 'results' && q.settle.take === 'out' && !!pg && Array.isArray(pg.ways) && pg.ways.length >= 2,
    optionsFor: (pg) => wayOptions(pg),
    read: (q, pg) => wayOf(q.settle && q.settle.ways, pg),
    write: (q, v, pg) => {
      const list = (pg && pg.ways) || [];
      const was = list.find((x) => x.id === wayOf(q.settle.ways, pg));
      const now = list.find((x) => x.id === v);
      const { ways, ...settle } = q.settle;
      void ways;
      return { ...q, ...(q.own ? {} : { ask: wayWords(q.ask, was && was.word, now && now.word) }), settle: now ? { ...settle, ways: [...now.exits] } : settle };
    } },
  // The user, 2026-12-25: a sport's Pick a few adds up what your people do, by fantasy points or by one stat (sports/few-counts.js).
  { id: 'counts', label: 'What counts', kind: 'segment', vocab: null, options: [], def: 'fantasy', more: false,
    when: (q, pg) => addsUp(q) && !!fewSport(pg),
    optionsFor: (pg, q) => [...Few.fewCounts(fewSport(pg)).map((c) => [c.id, c.label]), ...(Few.fewCountOf(fewSport(pg), q && q.settle && q.settle.points) ? [] : [['own', 'Your own']])],
    read: (q, pg) => { const c = Few.fewCountOf(fewSport(pg), q.settle.points); return c ? c.id : 'own'; },
    write: (q, v, pg) => {
      const c = Few.fewCounts(fewSport(pg)).find((x) => x.id === v);
      return c ? withTable(q, c, pg) : q;
    } },
  { id: 'catch', label: 'Scoring', kind: 'segment', vocab: null, options: Few.KINDS.map(([id, label]) => [id, label]), def: 'half', more: false,
    when: (q, pg) => addsUp(q) && fewSport(pg) === 'football' && (Few.fewCountOf('football', q.settle.points) || {}).id === 'fantasy',
    read: (q) => { const r = Number(q.settle.points.REC || 0); return (Few.KINDS.find(([, , n]) => n === r) || ['own'])[0]; },
    write: (q, v) => {
      const k = Few.KINDS.find(([id]) => id === v);
      if (!k) return q;
      const { REC, ...rest } = q.settle.points;
      void REC;
      return { ...q, settle: { ...q.settle, points: k[2] ? { ...rest, REC: k[2] } : rest } };
    } },
  { id: 'line', label: 'The line', kind: 'stepper', vocab: null, range: [0.5, 9999.5], step: 1, def: 2.5, more: false,
    when: (q) => q.answer === 'overUnder' && typeof q.line === 'number',
    read: (q) => q.line,
    // Always a half, so nobody pushes: 5 is 5.5.
    write: (q, v) => ({ ...q, line: halfLine(v) }) },
];
/** A question whose people's stats add up (a sport's Pick a few). */
const addsUp = (q) => isObj(q) && isObj(q.settle) && q.settle.by === 'stat' && q.settle.take === 'sum' && isObj(q.settle.points);
/** Which sport a page is, where it has a Pick a few: its context's (specContextOf). */
const fewSport = (pg) => { const id = pg && pg.sport && pg.ctx && pg.ctx.sport; return id && Few.fewCounts(id).length ? id : null; };
/** A question on another table of points, its own words after it. */
function withTable(q, c, pg) {
  const { byPosition, ...settle } = q.settle;
  void byPosition;
  return { ...q, ...(q.own ? {} : { ask: Few.fewAsk(fewSport(pg), c.points, q.pick || 1) }), settle: { ...settle, points: { ...c.points }, ...(c.byPosition ? { byPosition: clone(c.byPosition) } : {}) } };
}
/** The most an over/under's line goes to (yards, minutes: a season's total passing yards). */
const MAX_LINE = 9999.5;
/** A line as a half, at least 0.5 (B0: an over/under never ties). */
function halfLine(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0.5;
  const h = Math.floor(Math.max(0.5, Math.min(MAX_LINE, n))) + 0.5;
  return Math.min(MAX_LINE, h);
}
/** A question counted: about a moment (how many, whether), or the votes against. */
const isVotes = (q) => isObj(q) && isObj(q.settle) && q.settle.by === 'results' && q.settle.take === 'votes';
const counted = (q) => isObj(q) && isObj(q.settle) && (isVotes(q) || (q.settle.by === 'moment' && ['count', 'happened'].includes(q.settle.take) && q.card === undefined));
/** Whom a counted question is about, in words (the about slot): '' for everyone. */
function whomWords(q, pg) {
  const st = (isObj(q) && q.settle) || {};
  if (q.each === 'person') return 'each one still in';
  if (st.about === 'votedOut') return 'the next one voted out';
  if (st.who !== undefined) {
    const c = ((pg && pg.cast) || []).find((x) => x.id === st.who);
    return c ? c.name : 'one of them';
  }
  return '';
}
/** A counted question's words from its slots (B0's sentence): "Votes against the next one voted out: over or under 5.5?",
 *  "Played an idol or advantage, by Kristin: over or under 0.5 times?", "How many times: Found an idol?". A question in its own
 *  words (`own`: B0's own question) keeps them. */
function askWords(q, pg) {
  if (addsUp(q) && !q.own && fewSport(pg)) return Few.fewAsk(fewSport(pg), q.settle.points, q.pick || 1);
  if (!counted(q) || q.own) return q.ask;
  const st = q.settle;
  const m = isVotes(q) ? null : ((pg && pg.moments) || []).find((x) => x.id === st.moment);
  const what = isVotes(q) ? 'Votes against' : String((m && (m.asks || m.label)) || st.moment || 'It').replace(/[.?!]\s*$/, '').trim();
  const whom = whomWords(q, pg);
  const by = whom ? (isVotes(q) ? ` ${whom}` : `, by ${whom}`) : isVotes(q) ? ', everyone added up' : '';
  const unit = isVotes(q) ? '' : ' times';
  let words;
  if (q.answer === 'overUnder' && typeof q.line === 'number') words = `${what}${by}: over or under ${q.line}${unit}?`;
  else if (st.take === 'happened') words = isVotes(q) ? `${what}${by}?` : happensAsk(what, whom, whenAsked(q, pg));
  else words = `${isVotes(q) ? 'How many votes' : MOMENT_ASKS.count}: ${what}${by}?`;
  return words.slice(0, 200);
}
/** A question that names somebody by one of the show's moments (who does it, most, first; which tribe), or by a stat, asked again about another: only once which one it is has been changed. */
const NAMING = ['who', 'most', 'first'];
const namesBy = (q) => isObj(q) && isObj(q.settle) && !q.own && q.card === undefined && q.settle.by === 'moment' && NAMING.includes(q.settle.take);
const askNaming = (q, pg) => {
  const m = ((pg && pg.moments) || []).find((x) => x.id === q.settle.moment);
  const label = String((m && m.label) || q.settle.moment).replace(/[.?!]\s*$/, '').trim(), asks = whoAsk(label, q.settle.take);
  return (q.answer !== 'group' ? asks : /^Which /.test(asks) ? asks : asks.replace(/^Who does it( most| first)?: /, 'Which of them does it$1: ').replace(/^Who /, 'Which of them ')).slice(0, 200);
};
const statsIn = (pg) => ((pg && pg.ctx && Array.isArray(pg.ctx.stats) && pg.ctx.stats) || []).filter((x) => !x.place).map((x) => [x.key, String(x.many || x.label || x.key)]);
const askStat = (q, pg) => `Who leads: ${(statsIn(pg).find(([k]) => k === q.settle.stat) || [null, q.settle.stat])[1]}?`.slice(0, 200);
/** A question's controls on this page, each with its value and (for the slots) the season's options, the ones that apply to it. `spec`: the game it's in, for what its points are beside. */
function questionControls(q, pg, spec) {
  const unit = unitOf(spec, pg);
  // (An episode's five are asked before it and answered yes or no: only what each is worth is anybody's to set.)
  return QUESTION_CONTROLS.filter((k) => (q.awards ? k.ballot && k.when(q, pg) : k.ballot ? false : q.answer === 'see' ? k.id === 'points' : !k.when || k.when(q, pg))).map((k) => ({ ...inPoints(k, unit), ...(k.optionsFor ? { options: k.optionsFor(pg, q) } : {}), value: k.read(q, pg) }));
}
/** One of a question's controls set, as a new spec: the question at `index` written and, unless it's in its own words, reworded. */
function setQuestion(spec, index, controlId, value, pg) {
  const list = asks(spec);
  const k = QUESTION_CONTROLS.find((x) => x.id === controlId);
  if (!k || !list[index] || !takesShape(k, value)) return spec;
  const set = k.write(clone(list[index]), value, pg, unitOf(spec, pg));
  // What it pays, and what it asks while they're in teams, go with what it's about.
  const q = byLikely({ ...set, ask: askWords(set, pg) }, pg);
  // (One made before bets went by who keeps doing it pays as it did, whatever else about it changes.)
  const was = list[index];
  if (was.odds === 'likely' && !was.record && q.record && isObj(was.settle) && was.settle.by === 'moment' && was.settle.take === 'who' && was.answer === 'person') delete q.record;
  return { ...clone(spec), ask: list.map((x, i) => (i === index ? (q.teams ? ofTeams(q, pg) : q) : clone(x))) };
}

/** Whether this season has what a question kind needs (`needs`): results, a winner, groups, votes, trivia, a stage still to come,
 *  a secret role, the show's calls. */
function kindFits(k, pg) {
  const n = k.needs;
  if (!n || !pg) return true;
  if (n === 'results') return !!pg.results;
  if (n === 'winner') return !!pg.winner;
  if (n === 'grouped') return !!pg.grouped;
  if (n === 'votes') return !!pg.votes;
  if (n === 'trivia') return !!pg.trivia;
  if (n === 'episodes') return !pg.sport;
  if (n === 'later') return Array.isArray(pg.later) && pg.later.length > 0;
  if (n === 'roles') return !!(pg.ctx && Array.isArray(pg.ctx.roles) && pg.ctx.roles.length);
  if (n === 'calls') return !!pg.calls;
  return true;
}
/** The question kinds Add a question offers on this page: a sport's on a sport, a show's on a show, each one the season can settle. */
function questionKindsFor(pg) {
  return QUESTION_KINDS.filter((k) => !k.alone && !!k.sport === !!(pg && pg.sport) && kindFits(k, pg));
}
/** A question's own: what it asks and how it's settled, for telling two the same (its words and points aside). */
const sameAsk = (a, b) => isObj(a) && isObj(b) && a.answer === b.answer && (a.each || null) === (b.each || null) && JSON.stringify(a.settle || null) === JSON.stringify(b.settle || null) && (!a.own || a.ask === b.ask);
/** A question of a kind, as Add a question makes it on this page: everything its kind carries (the line, the options, the pairs,
 *  how many to name) and what settles it on this season (its first moment, a group's for a group question; a stage still to come;
 *  the show's secret role). `id` its key. */
function questionOf(k, pg, id) {
  const moments = (pg && pg.moments) || [];
  const m = (k.moment === 'group' ? moments.find((x) => /tribe|team/i.test(`${x.id} ${x.label || ''}`)) || moments[0] : moments[0]);
  const settle = { ...k.settle, ...(k.moment && m ? { moment: m.id } : {}) };
  if (k.id === 'role') settle.role = (pg && pg.ctx && Array.isArray(pg.ctx.roles) && pg.ctx.roles[0] && pg.ctx.roles[0].name) || 'Traitor';
  if (k.id === 'phase') settle.phase = pg && pg.later && pg.later[0] ? pg.later[0].id : undefined;
  const q = { id, ask: k.name.endsWith('?') ? k.name : `${k.name}?`, answer: k.answer, points: k.points, asked: k.asked, settle };
  if (k.closes) q.closes = k.closes;
  for (const f of ['pick', 'within', 'chips', 'pairs', 'line', 'unit']) if (k[f] !== undefined) q[f] = clone(k[f]);
  if (k.options) q.options = clone(k.options);
  // Who leads a stat: the first of the sport's, till another's chosen.
  if (k.id === 'stat' && statsIn(pg).length) { q.settle.stat = statsIn(pg)[0][0]; q.ask = askStat(q, pg); }
  else if (namesBy(q) && q.settle.moment) q.ask = askNaming(q, pg);
  return q;
}
/** A key no question in the spec has: q<n>-<kind>, the first n free (a question taken off leaves its number to the next). */
function freeId(s, kind) {
  const ids = new Set(asks(s).map((q) => q.id));
  for (let n = asks(s).length + 1; ; n++) if (!ids.has(`q${n}-${kind}`)) return `q${n}-${kind}`;
}
/**
 * Add a question (decision 5 of PLAN-create-a-game.md: "a tap adds with Undo, never a silent duplicate"): the spec with a question of
 * kind `kindId` added, and the question, so the screen opens what it added. A question asking the same thing as one already there
 * (its answer, about whom, how it's settled) isn't added again: `added` false and `index` the one there, for the screen to open and
 * say. Past the engine's most questions, or a kind this season can't settle, nothing is added and `why` says so.
 *   -> { spec, question, index, added, why }
 */
function addQuestion(spec, kindId, pg) {
  const k = QUESTION_KINDS.find((x) => x.id === kindId);
  if (!k) return { spec, question: null, index: -1, added: false, why: 'No such kind of question' };
  if (!kindFits(k, pg)) return { spec, question: null, index: -1, added: false, why: `This season can't settle "${k.name}"` };
  const q = questionOf(k, pg, freeId(spec, k.id));
  q.points *= unitOf(spec, pg);
  return addAsk(spec, counted(q) ? { ...q, ask: askWords(q, pg) } : q);
}
/** What your own question can be answered with (decision 3's "Something else: your words"; c-own's kinds), and what its over/under or
 *  number counts in (show-calls.ts OWN_UNITS's). */
const OWN_ANSWERS = ['yesNo', 'choice', 'person', 'number', 'overUnder'];
const OWN_UNITS = ['minutes', 'votes', 'times'];
/** How research settles your own question, by its answer: a moment the season's research answers (G1's added moment, typed and rated
 *  by our feasibility ask), whether it happened, who it happened to, or how many times. */
const OWN_TAKE = { yesNo: 'happened', person: 'who', number: 'count', overUnder: 'count', choice: 'count' };
/**
 * Your own question in a season game (B0; decisions 3, 4 and 7): your words, its answer (Yes or No, your own choices, a person, a
 * number, or an over/under on a line in a unit), asked each episode or once, and who settles it: the couch's word (couch-word.js:
 * whoever runs the game, or two of you agreeing, as the couch's own moments; this game's own) by default, or research through a moment its research answers (`moment`,
 * one of the page's: a moment typed is added to the season first, G1). -> { question, why } (why: what's missing, in words).
 */
function ownQuestion(words, o = {}, pg) {
  const w = String(words || '').trim().replace(/\s+/g, ' ').slice(0, 199);
  if (w.length < 3) return { question: null, why: 'Say it in a few words' };
  const answer = OWN_ANSWERS.includes(o.answer) ? o.answer : 'yesNo';
  const q = { id: o.id || 'own', ask: /[?.!]$/.test(w) ? w : `${w}?`, own: true, answer, points: Number.isFinite(o.points) ? o.points : answer === 'yesNo' ? 1 : 2, asked: o.asked === 'once' ? 'once' : 'each' };
  if (answer === 'choice') {
    const options = [...new Set((Array.isArray(o.options) ? o.options : []).map((x) => String(x).trim()).filter(Boolean))];
    if (options.length < 2 || options.length > S.MAX_OPTIONS) return { question: null, why: `Two to ${S.MAX_OPTIONS} answers` };
    q.options = options;
  }
  if (answer === 'overUnder') q.line = halfLine(o.line === undefined ? 2.5 : o.line);
  if (o.unit && (answer === 'overUnder' || answer === 'number')) {
    if (!OWN_UNITS.includes(o.unit)) return { question: null, why: `It counts in ${OWN_UNITS.join(', ')}, or nothing said` };
    q.unit = o.unit;
  }
  if (o.by === 'research') {
    const m = ((pg && pg.moments) || []).find((x) => x.id === o.moment);
    if (!m) return { question: null, why: "Research settles it once the season's research answers it: add it as a moment first" };
    if (answer === 'choice') return { question: null, why: 'Research settles a yes or no, a person or a count: not your own choices' };
    q.settle = { by: 'moment', moment: m.id, take: OWN_TAKE[answer] };
  } else q.settle = { by: 'couch' };
  return { question: q, why: null };
}
/** Which of the season's moments a question in somebody's own words sounds like (its id): the one that shares the most of its longer words; null where none does, and they say which. */
function momentFor(words, pg) {
  const roots = (t) => String(t || '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ies|es|s|ed|ing)$/, ''));
  const said = new Set(roots(words));
  let best = null;
  for (const m of (pg && pg.moments) || []) {
    const n = roots(m.label).filter((w) => said.has(w)).length;
    if (n && (!best || n > best.n)) best = { id: m.id, n };
  }
  return best && best.id;
}
/** Your own question added to a spec (addQuestion's answer: never a silent duplicate, at most the engine's questions). */
function addOwnQuestion(spec, words, o, pg) {
  const r = ownQuestion(words, { ...o, id: freeId(spec, 'own') }, pg);
  if (r.question && !Number.isFinite(o && o.points)) r.question.points *= unitOf(spec, pg);
  return r.question ? addAsk(spec, r.question) : { spec, question: null, index: -1, added: false, why: r.why };
}
/** A question added to a spec, unless one asking the same is there already, or there's no room (addQuestion's answer). */
function addAsk(spec, q) {
  const list = asks(spec);
  // (An episode's five stand alone: they've a page of their own.)
  if (list.some((x) => x.answer === 'see')) return { spec, question: null, index: -1, added: false, why: 'This one asks five a week already' };
  const at = list.findIndex((x) => sameAsk(x, q));
  if (at >= 0) return { spec, question: list[at], index: at, added: false, why: 'Already asked' };
  if (list.length >= S.MAX_QUESTIONS) return { spec, question: null, index: -1, added: false, why: `A game asks up to ${S.MAX_QUESTIONS} questions` };
  return { spec: { ...clone(spec), ask: [...clone(list), q] }, question: q, index: list.length, added: true, why: null };
}

// ---------- limits that follow this couch and this cast (B0; decision 14; BACKLOG 413) ----------

/** How many of you: the couch, and the computer players beside you (`pg.bots`). */
const seatsOf = (pg) => (couchOf(pg) ? couchOf(pg) + (pg && isInt(pg.bots, 0) ? pg.bots : 0) : null);
/**
 * The limits this couch and this cast put on a game's controls, beyond the engine's own (create-a-game-pictures.md, "Limits that
 * follow the couch and the cast"): { 'change.control': { max?, min?, why } }. A team drafted so nobody shares (in turns, out of a
 * hat, by bids): still in shared by all of you; picked in private: everyone still in. Traitors: one fewer than you, someone to fool.
 * Teams: one each at most. Sharing a team: the couch. Keepers: the team. A ticket's least never past its most. The engine's own
 * ranges still hold underneath (a team 1 to 14).
 */
/** How many episodes a game runs from its start, when that's known: its own last episode, else the season's (pg.left from pg.from). */
function episodesLeft(s, pg) {
  const span = isObj(s.span) ? s.span : null;
  const from = span && isInt(span.from, 1) ? span.from : pg && isInt(pg.from, 1) ? pg.from : null;
  const last = pg && isInt(pg.from, 1) && isInt(pg.left, 1) ? pg.from + pg.left - 1 : null;
  const to = span && isInt(span.to, 1) ? span.to : last;
  return from !== null && to !== null && to >= from ? to - from + 1 : null;
}
function limitsFor(spec, pg) {
  const out = {};
  const people = seatsOf(pg);
  const pool = pg && isInt(pg.pool, 1) ? pg.pool : null;
  const s = isObj(spec) ? spec : {};
  if (isDraft(s) && pool) {
    const shared = s.get.own === 'shared' && s.get.order !== 'draw';
    // Only where the pool holds a team below the engine's own most (a sport's league of players never does: B5's check read "The most:
    // 2602 still in, shared by 4"); a sport's pool is its players, never "still in".
    const left = pg && pg.sport ? 'players' : 'still in';
    if (shared && pool < S.MAX_LINEUP_TEAM) out['size.each'] = { max: pool, why: `The most: everyone ${left === 'players' ? 'playing' : 'still in'} (${pool})` };
    else if (!shared && people && Math.floor(pool / people) < S.MAX_LINEUP_TEAM) out['size.each'] = { max: Math.max(1, Math.floor(pool / people)), why: `The most: ${pool} ${left}, shared by ${people}` };
  }
  if (people) {
    out['traitors.count'] = { max: Math.max(1, Math.min(S.MAX_ROLE_SEATS, people - 1)), why: `Leaves someone of the ${people} to fool` };
    out['teams.of'] = { max: Math.max(2, Math.min(S.MAX_PLAYER_TEAMS, people)), why: `One each for ${people} of you` };
    out['share.people'] = { max: Math.max(2, Math.min(S.MAX_SEAT_PEOPLE, people)), why: `There are ${people} of you` };
  }
  if (isDraft(s) && isInt(s.get.each, 1)) out['keepers.each'] = { max: Math.min(3, s.get.each), why: `A team is ${s.get.each}` };
  // Decision 34 (the user, 2026-12-07): the episodes this game has left hold it too. Lives a run can't lose, or a cut that never comes,
  // stop at them. Only where they're fewer than the engine's own most, and only when the season's length is known (never a guess).
  const eps = episodesLeft(s, pg);
  if (eps) {
    const why = `${eps} ${pg && pg.sport ? (eps === 1 ? 'game' : 'games') : eps === 1 ? 'episode' : 'episodes'} left`;
    if (eps < 5) {
      out['standing.lives'] = { max: eps, why };
      out['coop.lives'] = { max: eps, why };
    }
    if (eps < 10) out['knockouts.every'] = { max: eps, why };
  }
  const ticket = asks(s).find((q) => q.answer === 'ticket');
  if (ticket) {
    const legs = (ticket.settle && Array.isArray(ticket.settle.of) ? ticket.settle.of.length : S.MAX_TICKET_LEGS) || S.MAX_TICKET_LEGS;
    const most = (ticket.legs && ticket.legs.max) || Math.min(S.MAX_TICKET_LEGS, legs);
    const least = (ticket.legs && ticket.legs.min) || S.TICKET.min;
    out['ticket.min'] = { max: most, why: 'No more than its most' };
    out['ticket.max'] = { min: least, max: Math.min(S.MAX_TICKET_LEGS, legs), why: 'No fewer than its least' };
  }
  return out;
}
/** A game held to its limits: each limited value past its limit brought back to it, and what changed in words, for the toast with
 *  Undo ("Teams fitted to 3 each (was 5): 13 still in for 4"). -> { spec, fitted: [{ key, was, now, said }] } */
function fitToLimits(spec, pg) {
  const lim = limitsFor(spec, pg);
  const fitted = [];
  let s = spec;
  const fit = (key, read, write, words) => {
    const l = lim[key];
    const v = read(s);
    if (!l || !isInt(v)) return;
    const now = Math.max(l.min || -Infinity, Math.min(l.max ?? Infinity, v));
    if (now === v) return;
    s = write(s, now);
    fitted.push({ key, was: v, now, said: words(v, now, l) });
  };
  if (isDraft(s)) fit('size.each', (x) => x.get.each, (x, v) => setControl(x, 'size', 'each', v, pg), (was, now, l) => `Teams fitted to ${now} each (was ${was}): ${l.why.replace(/^The most: /, '').replace(', shared by ', ' for ')}`);
  // B3: a team fitted down fits who plays too: a lineup you set is fewer than the team, your best few no more than it.
  if (isDraft(s) && isObj(s.count) && !Array.isArray(s.count.slots) && isInt(s.get.each, 1)) {
    const each = s.get.each;
    const start = s.count.start;
    const best = s.count.best;
    const was = isInt(start) && start >= each && each > 1 ? start : isInt(best) && best > each ? best : null;
    if (was !== null) {
      const now = isInt(start) ? each - 1 : each;
      s = setControl(s, 'size', 'n', now, pg);
      fitted.push({ key: 'size.n', was, now, said: `${now} ${isInt(start) ? (now === 1 ? 'plays' : 'play') : 'count'} (was ${was})` });
    }
  }
  const roles = isObj(s.score) && isObj(s.score.roles) ? s.score.roles : null;
  if (roles) fit('traitors.count', (x) => x.score.roles.count, (x, v) => setControl(x, 'traitors', 'count', v, pg), (was, now) => `Traitors down to ${now} (was ${was})`);
  if (isObj(s.rank) && isObj(s.rank.teams)) fit('teams.of', (x) => x.rank.teams.of, (x, v) => setControl(x, 'teams', 'of', v, pg), (was, now) => `${now} teams (was ${was})`);
  if (isObj(s.extras) && isObj(s.extras.seats)) fit('share.people', (x) => x.extras.seats.people, (x, v) => setControl(x, 'share', 'people', v, pg), (was, now) => `${now} on a team (was ${was})`);
  // Decision 34: a game made shorter brings its lives and its knockouts' cut down with it.
  const winOf = (id) => (changeById(id).on(s, pg) ? { controls: controlsFor(s, id, pg) } : null);
  for (const [id, ctl, words] of [['standing', 'lives', (was, now, l) => `${now} ${now === 1 ? 'life' : 'lives'} each (was ${was}): ${l.why}`], ['coop', 'lives', (was, now, l) => `${now} shared ${now === 1 ? 'life' : 'lives'} (was ${was}): ${l.why}`], ['knockouts', 'every', (was, now, l) => `A cut every ${now} (was ${was}): ${l.why}`]]) {
    const st = lim[`${id}.${ctl}`] ? winOf(id) : null;
    const k = st && st.controls.find((x) => x.id === ctl);
    if (k) fit(`${id}.${ctl}`, () => k.value, (x, v) => setControl(x, id, ctl, v, pg), words);
  }
  if (isDraft(s) && isObj(s.get.keep)) fit('keepers.each', (x) => x.get.keep.each, (x, v) => setControl(x, 'keepers', 'each', v, pg), (was, now) => `Keep ${now} (was ${was})`);
  return { spec: s, fitted };
}

// ---------- what a control can really be put to ----------

/** Held to sense, where our check would take more than anybody wants: sides of one, more traitors than people to fool, a final everybody's in, a pick
 *  that names half the cast. `say`: why it stops there, in the fewest words (a screen says it only once it's stopped). */
function senseFor(spec, pg) {
  const out = {};
  const s = isObj(spec) ? spec : {};
  const people = seatsOf(pg);
  const pool = pg && isInt(pg.pool, 1) ? pg.pool : null;
  const eps = episodesLeft(s, pg);
  const lim = limitsFor(s, pg);
  if (people) {
    const say = `${people} of you`;
    out['teams.of'] = { max: Math.max(2, Math.floor(people / 2)), say };
    out['traitors.count'] = { max: Math.max(1, Math.floor((people - 1) / 2)), say };
    out['knockouts.out'] = { max: Math.max(1, people - 2), say };
    out['matchups.playoffs'] = { max: Math.max(1, (isObj(s.rank) && isObj(s.rank.teams) ? s.rank.teams.of : people) - 1), say };
    out['share.people'] = { max: Infinity, say };
  }
  if (pool) {
    out['size.each'] = { max: Infinity, say: isDraft(s) && s.get.own === 'exclusive' && people ? `${pool} for ${people}` : `${pool} ${pg.sport ? 'to pick from' : 'still in'}` };
    out['pickmeans.each'] = { max: Math.max(1, Math.floor(pool / 2)), say: `${pool} still in` };
  }
  if (eps) {
    const say = `${eps} left`;
    for (const k of ['standing.lives', 'coop.lives', 'knockouts.every']) out[k] = { max: Infinity, say };
    // A target nobody could reach by the end is no race: past the best season anybody has (25 a night on a show's points).
    out['race.to'] = { max: Math.max(25, eps * 25), say };
    out['callearly.early'] = { max: Math.max(1, eps - 1), say };
  }
  for (const k of Object.keys(out)) if (lim[k]) out[k] = { ...out[k], max: Math.min(out[k].max, lim[k].max ?? Infinity) };
  return out;
}

/** A change's controls as this game has them, each with its value (changeStates's own, for the one change). */
function controlsFor(spec, id, pg) {
  const c = changeById(id);
  if (!c) return [];
  const on = !!(c.on && c.on(spec, pg));
  return controlsAs(c, on, spec, pg, limitsFor(spec, pg));
}
/** Each of them as it stands: its value, and what it can be put to where that's the season's, the sport's or this game's to say. (Off, a change's controls are as they'd come; one that says what's
 *  so while it's off reads that too: `asleep`.) */
function controlsAs(c, on, spec, pg, lim) {
  const live = (k) => on || k.asleep;
  return (c.controls || [])
    .filter((k) => (!k.when || (live(k) && k.when(spec, pg))) && (!k.kept || (on && k.kept(spec))))
    .map((k) => inPoints(k, unitOf(spec, pg)))
    .map((k) => ({
      ...k,
      value: live(k) ? k.read(spec, pg) : k.def,
      ...(k.optionsFor ? { options: k.optionsFor(pg, spec) } : {}),
      ...(k.rangeFor ? { range: k.rangeFor(pg, spec) } : {}),
      ...(k.defFor ? { def: k.defFor(spec, pg) } : {}),
      ...(typeof k.none === 'function' ? { none: k.none(spec, pg) } : {}),
      ...(typeof k.finale === 'function' ? { finale: k.finale(spec, pg) } : {}),
      ...(k.fit ? { fits: (v) => k.fit(v, spec, pg) } : {}),
      ...(lim[`${c.id}.${k.id}`] ? { limit: lim[`${c.id}.${k.id}`] } : {}),
    }));
}

/** How far a control goes, `takes` saying of each value whether the game works at it; `sense`: held under that, and why it stops; `at`: the parts of the season there are (partsOf). */
function reachWith(k, takes, sense, at = { nums: [], stages: [] }) {
  const was = k.value;
  const top = sense.max ?? Infinity;
  const holds = (v) => v === was || (!(typeof v === 'number' && v > top) && takes(v));
  /** The furthest it goes from where it is, a step at a time, never over a value that doesn't hold. */
  const far = (to, by) => {
    let n = was;
    while (n !== to && holds(n + by)) n += by;
    return n;
  };
  const say = sense.say ?? null;
  // An amount's own number: the most and the least that hold, found by halves (what our check holds an amount to is a line, not a list).
  const between = (o) => {
    const step = o.step || 1;
    const edge = (good, bad) => {
      while (Math.abs(bad - good) > step) {
        const mid = good + Math.round((bad - good) / 2 / step) * step;
        if (mid === good || mid === bad) break;
        if (holds(mid)) good = mid;
        else bad = mid;
      }
      return good;
    };
    const most = Math.min(o.max, top);
    const out = { min: was <= o.min ? was : holds(o.min) ? o.min : edge(was, o.min), max: was >= most ? was : holds(most) ? most : edge(was, most), step };
    return out.min < out.max ? out : null;
  };
  if (k.kind === 'stepper') {
    // A line (an over/under's) is an amount, far too long to walk a step at a time.
    if (k.range[1] - k.range[0] > 60) return { ...(between({ min: k.range[0], max: k.range[1], step: k.step || 1 }) || { min: was, max: was }), say: null };
    const max = far(Math.max(was, Math.min(k.range[1], top)), 1);
    return { min: far(Math.min(was, k.range[0]), -1), max, say: max < k.range[1] ? say : null };
  }
  // One more, or one fewer, of each (`rows`: its key, its words, and whether it can go down and up from where it is).
  if (k.kind === 'counts') {
    const at = (key, n) => Object.fromEntries(Object.entries({ ...was, [key]: n }).filter(([, x]) => x > 0));
    return { rows: (k.options || []).map(([key, words]) => { const n = was[key] || 0; return [key, words, n > 0 && holds(at(key, n - 1)), holds(at(key, n + 1))]; }), say };
  }
  if (k.kind === 'amounts') return { rows: (k.options || []).map(([key, words], i) => { const put = (n) => was.map((x, j) => (j === i ? n : x)); return [key, words, holds(put(was[i] - k.step)), holds(put(was[i] + k.step))]; }), say };
  // Each that can be ticked, or is: `stuck`, those that can't be unticked (the last one there is; one the game doesn't work without).
  if (k.kind === 'checklist') {
    // (`alike`: many, and one's as good as another to the game, so one that's in and one that isn't are asked for all of them.)
    const can = new Map();
    const goes = (v) => { const key = k.alike ? was.includes(v) : v; if (!can.has(key)) can.set(key, holds(was.includes(v) ? was.filter((x) => x !== v) : [...was, v])); return can.get(key); };
    const all = (k.options || []).map(([v, words]) => [v, words, goes(v)]);
    return { options: all.filter(([v, , can]) => can || was.includes(v)).map(([v, words]) => [v, words]), stuck: all.filter(([v, , can]) => !can && was.includes(v)).map(([v]) => v), say };
  }
  const fits = (v) => !k.fits || k.fits(v);
  if (k.kind === 'part') return { only: [...(k.none ? [null] : []), ...(k.whole ? at.all : at.nums), ...at.stages].filter((v) => sameValue(v, was) || (fits(v) && holds(v))), say };
  // (The last there is is the finale, whatever its number turns out to be.)
  if (k.kind === 'parts') return { only: [...(k.finale ? [...at.nums.slice(0, -1), 'finale'] : at.nums), ...at.stages].filter((v) => was.some((x) => sameValue(x, v)) || (fits(v) && holds([...was, v]))), say };
  if (k.kind === 'segment' || k.kind === 'chips') {
    const options = (k.options || []).filter(([v, , note]) => v === was || (note !== 'Coming' && holds(v)));
    return { options, other: k.other && typeof was === 'number' ? between(k.other) : null, say: options.length < (k.options || []).length ? say : null };
  }
  // On or off, and only ever as it is: there's nothing to choose.
  if (k.kind === 'switch' && !holds(!was)) return null;
  return {};
}

/**
 * What a control can really be put to in this game, on this couch and with what's left of the season: a value somebody can reach is always a game that
 * works. Asked of our own check, never kept by hand, so a kind of game nobody's made yet is held too: each value set, fitted as a tap fits it, read back
 * as itself and checked. A stepper's `min` and `max`; a list's `options` that hold; an amount's own number between `other`'s two (halves where it steps
 * by them). `say`: why it stops at its most, in a few words, where a couch, a cast or the season is why. Null for a control this game hasn't got, and for a
 * switch that can only be as it is.
 */
function reachOf(spec, id, controlId, pg) {
  const k = controlsFor(spec, id, pg).find((x) => x.id === controlId);
  if (!k) return null;
  const takes = (v) => {
    try {
      const next = fitToLimits(setControl(spec, id, controlId, v, pg), pg).spec;
      const back = controlsFor(next, id, pg).find((x) => x.id === controlId);
      // (Which are ticked, whatever order they're kept in.)
      const asSet = (x) => (['checklist', 'parts'].includes(k.kind) && Array.isArray(x) ? x.map((y) => JSON.stringify(y)).sort() : x);
      return !!back && sameValue(asSet(back.value), asSet(v)) && plays(next, pg);
    } catch {
      return false;
    }
  };
  return reachWith(k, takes, senseFor(spec, pg)[`${id}.${controlId}`] || {}, partsOf(spec, pg));
}
/** The same of one of a question's own controls. */
function reachOfQuestion(spec, index, controlId, pg) {
  const q = asks(spec)[index];
  const k = q && questionControls(q, pg, spec).find((x) => x.id === controlId);
  if (!k) return null;
  const takes = (v) => {
    try {
      const next = setQuestion(spec, index, controlId, v, pg);
      const back = questionControls(asks(next)[index], pg, next).find((x) => x.id === controlId);
      return !!back && back.value === v && plays(next, pg);
    } catch {
      return false;
    }
  };
  const eps = episodesLeft(isObj(spec) ? spec : {}, pg);
  const sense = controlId === 'pick' && pg && isInt(pg.pool, 1) ? { max: Math.max(1, Math.floor(pg.pool / 2)), say: `${pg.pool} still in` } : ['opens', 'over'].includes(controlId) && eps ? { max: Math.max(1, eps - 1), say: `${eps} left` } : {};
  return reachWith(k, takes, sense);
}

// ---------- reading a screen ----------

/** A row's changes for this game: each with whether it's on, whether it fits (null, or why not), and its controls' values. */
function changeStates(spec, row, pg) {
  const kind = kindOf(spec);
  return CHANGES.filter((c) => c.row === row && (!c.kinds || c.kinds.includes(kind)) && (!c.sport || (pg && pg.sport)) && (!c.show || !(pg && pg.sport)) && (!c.kept || c.on(spec, pg))).map((c) => {
    const on = !!(c.on && c.on(spec, pg));
    let why = c.coming ? (c.coming === 'later' ? 'Coming' : `Coming (${c.coming})`) : null;
    if (!why && !on && c.fits) why = c.fits(spec, pg) || null;
    if (!why && !on && c.apply) {
      const v = check(applyChange(spec, c.id, pg), { ...pg, had: spec });
      if (!v.ok) why = v.problems[0] || v.waits[0] || "Our check doesn't place it";
    }
    if (!why && !on && !c.apply && !c.sheet && !c.start) why = null;
    // B0: a control a limit of this couch or cast holds says so (limitsFor): its max, and why under its label.
    const controls = controlsAs(c, on, spec, pg, limitsFor(spec, pg));
    const [name, line] = (c.nameFor && c.nameFor(spec, pg)) || [c.name, c.line];
    return { id: c.id, name, line, icon: c.icon, on, why, coming: c.coming || null, sheet: c.sheet || null, start: c.start || null, controls };
  });
}
// Three people for $100 is one plain rule, and its page says that and nothing else: who you have, who replaces them and how are its own (the money's changes, above), and it's won on the most points.
// So none of the ways another team changes is in it, and what can be put in is only what its page has room for.
const ITS_OWN = ['draft', 'market', 'replacements', 'refill', 'waivers', 'joined'];
const GOES_WITH_PAID = ['couch', 'solo', 'bot', 'total', 'nobets', 'size', 'cap', 'pool', 'what', 'shows', 'only', 'times', 'onegame', 'room', 'join'];
for (const c of CHANGES) {
  if (GOES_WITH_PAID.includes(c.id)) continue;
  const { on, fits } = c;
  if (on && ITS_OWN.includes(c.id)) c.on = (s, pg) => priced(s) && !!on(s, pg);
  c.fits = (s, pg) => (holdsPaid(s) ? 'Salary cap is its people, its money and the most points' : fits ? fits(s, pg) : null);
}
const changeById = (id) => CHANGES.find((c) => c.id === id) || null;
/**
 * Round e3b: a bank's numbers worked through with the settings as they stand, for Start a game's example ("A great night: +400 ·
 * Never bet: stay at 500"). Pure numbers: the card and its words are the screen's. { start, bonus (0: none), most (null: no limit),
 * best (the payout of the bet a great night is on, what a right stake returns, times; null when none of its bets asked each episode
 * has a fixed one: the pool's odds aren't known before the stakes are in), stake (the most that bet can take on the first night:
 * the bonus bets and what the bank may add, held to the bet's own most), great (that stake, right: stake x (best - 1); a great
 * night without a ticket; null with no fixed payout), never (never bet: where you stay, the start) }, or null for a game with no
 * bank.
 */
function bankExample(spec) {
  const full = expand(spec);
  const bank = S.bankOf(full);
  if (!bank) return null;
  // A great night without a ticket: best payout first, each bet as big as it can be (its bonus bets, held to the most on one bet,
  // then what the bank may still give the night, held to the bet's own most), and every one of them right.
  const t = Wallet.terms(bank);
  const bets = asks(full)
    .map((q) => ({ times: q.answer === 'ticket' || q.asked === 'once' || !q.asked ? null : S.oddsTimes(q), cap: isInt(q.wager, 1) ? q.wager : Infinity }))
    .filter((b) => b.times !== null)
    .sort((a, b) => b.times - a.times);
  let bonusLeft = t.bonus;
  let bankLeft = Math.min(t.most === null ? Infinity : t.most, bank.start);
  let great = 0;
  let stake = 0;
  for (const b of bets) {
    const fromBonus = Math.min(t.one === null ? Infinity : t.one, bonusLeft, b.cap);
    const fromBank = Math.min(bankLeft, b.cap - fromBonus);
    bonusLeft -= fromBonus;
    bankLeft -= fromBank;
    stake += fromBonus + fromBank;
    great += (fromBonus + fromBank) * (b.times - 1);
  }
  const top = bets.length ? { best: bets[0].times, stake, great: Math.round(great * 100) / 100 } : null;
  return { start: bank.start, bonus: bank.bonus, most: bank.most, best: top ? top.best : null, stake: top ? top.stake : null, great: top ? top.great : null, never: bank.start };
}
/** Why computer players can't play this game yet, or null (E1a): the engine's one rule (game-spec answers.js botsWhy: a game in stages,
 *  squares, or a question they don't answer), as the tracker, Randomize's bots lock and computer-players.ts botsPlay read it. */
function botsFit(s) {
  return S.botsWhy(s);
}
/** A change made (its apply, on its defaults), as a new spec. Every one writes what it pays in steps, as the catalogue has them; the game keeps them in its own points (game-spec/beside.js). */
function applyChange(spec, id, pg) {
  const c = changeById(id);
  if (!c || !c.apply) return spec;
  return S.captainFits(inSteps(clone(spec), !!(pg && pg.sport), (s) => fitCouchWord(c.apply(s, pg), pg)));
}
/** Whether a change could be put in: this game hasn't got it, and with it, it's a game that works. */
function canPut(spec, id, pg) {
  const c = changeById(id);
  if (!c || !c.apply || c.coming || c.kept || (c.kinds && !c.kinds.includes(kindOf(spec))) || (c.sport && !(pg && pg.sport)) || (c.show && pg && pg.sport)) return false;
  try {
    return !(c.on && c.on(spec, pg)) && !(c.fits && c.fits(spec, pg)) && plays(fitToLimits(applyChange(spec, id, pg), pg).spec, { ...pg, had: spec });
  } catch {
    return false;
  }
}
/** A change taken off, back to how the base had it (its off; else every change in its row back to the row's first). */
function dropChange(spec, id, pg) {
  const c = changeById(id);
  if (!c) return spec;
  const sport = !!(pg && pg.sport);
  if (c.off) return S.captainFits(inSteps(clone(spec), sport, (s) => fitCouchWord(c.off(s, pg), pg)));
  const first = CHANGES.find((x) => x.row === c.row && x.apply);
  return first ? S.captainFits(inSteps(clone(spec), sport, (s) => fitCouchWord(first.apply(s, pg), pg))) : spec;
}
/** One control set on a change that's on. */
function setControl(spec, id, controlId, value, pg) {
  const c = changeById(id);
  const k = c && (c.controls || []).find((x) => x.id === controlId);
  if (!k || !takesShape(k, value)) return spec;
  // Put where it is already, nothing changes (a way to play written again would have taken what was set beside it back to its start).
  if (c.on && c.on(spec, pg) && k.read && value !== null && typeof value !== 'object' && k.read(spec, pg) === value) return spec;
  return S.captainFits(keptBeside(spec, fitCouchWord(k.write(clone(spec), value, pg), pg), !!(pg && pg.sport)));
}
/** What a row says on the base's screen: its changes that are on, each in its own words. */
function rowLine(row, spec, pg) {
  const on = changeStates(spec, row, pg).filter((c) => c.on);
  if (!on.length) return null;
  return on.map((c) => c.name).join(' · ');
}

// ---------- the coverage table's homes ----------

/** Every VOCAB value's homes in the gallery: a change's own (its homes) and its controls' options. */
function homesOf() {
  const out = [];
  const add = (key, value, row, change, control) => out.push({ key, value, row, change, control });
  for (const c of CHANGES) {
    for (const [key, vals] of Object.entries(c.homes || {})) for (const v of vals) add(key, v, c.row, c.id, null);
    for (const k of c.controls || []) if (k.vocab) for (const [v] of k.options) add(k.vocab, String(v), c.row, c.id, k.id);
  }
  for (const k of QUESTION_CONTROLS) if (k.vocab) for (const [v] of k.options) add(k.vocab, String(v), 'play', 'addq', k.id);
  // B0: your own question (ownQuestion) is Add a question's too. The couch's word settles it, once there's a screen to say it (no-screen.js).
  add('ask.settle', 'couch', 'play', 'addq', 'own');
  for (const q of QUESTION_KINDS) {
    add('ask.answer', q.answer, 'play', 'addq', q.id);
    add('ask.settle', q.settle.by, 'play', 'addq', q.id);
    for (const [key, vals] of Object.entries(q.homes || {})) for (const v of vals) add(key, v, 'play', 'addq', q.id);
  }
  return out;
}

// ---------- the names people call things (the bold pass's, B1: one name means one thing; docs/design-round/decisions.md 2026-11-18) ----------

/** What people call a change, read by Find a change beside its name and line. */
const CHANGE_AKA = {
  matchups: "h2h versus vs matchup duel",
  captain: "double captain star",
  knockouts: "elimination cut chop guillotine lowest out",
  standing: "lives life second chance",
  race: "first to target",
  coop: "co-op together team up",
  bank: "bankroll betting wager money",
  stake: "wager stake bet",
  pot: "split share pot",
  jackpot: "rollover carry over",
  repeat: "never twice same pick again",
  second: "two picks double pick",
  cap: "salary budget price trade buy sell stocks",
  waivers: "pickups free agents add drop",
  keepers: "dynasty keep",
  redraft: "redraft new draft merge",
  shakeup: "redraft swap",
  bootcall: "boot who goes home vote",
  reverse: "worst flip upside down",
  only: "big moments only some",
  what: "points scoring place",
  teams: "teams tribes sides",
  solo: "alone single player just me",
  bot: "computer ai bot",
  hidden: "secret lineups hidden",
  room: "draft time when",
  size: "how many each team size roster",
  draft: "snake order auction draft",
};
for (const c of CHANGES) c.aka = CHANGE_AKA[c.id] || '';

/** Search: a base's own words, then what fans call it (each base's `aka`); `aka` in a result is the fan's name that matched, said on
 *  its square. */
function searchKnown(q, bases) {
  const STOP = new Set(["a", "an", "the", "to", "of", "and", "or", "for", "with", "on", "in", "we", "i", "my", "our", "game", "games", "lets", "let's", "play"]);
  const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
  const ws = words(q);
  const phrase = q.trim().toLowerCase();
  if (!ws.length) return [];
  const out = [];
  for (const b of bases) {
    const name = words(b.name).join(" ");
    const aka = (b.aka || []).map((a) => a.toLowerCase());
    const hay = [name, b.plain.toLowerCase(), b.about.toLowerCase(), ...aka].join(" ");
    let score = 0;
    let matched = null;
    for (const w of ws) {
      if (name.split(" ").includes(w)) score += 6;
      else if (aka.some((a) => a.split(/\s+/).includes(w))) {
        score += 5;
        matched = matched ?? aka.find((a) => a.split(/\s+/).includes(w)) ?? null;
      } else if (hay.includes(w)) score += 2;
    }
    if (phrase.length > 3 && (name.includes(phrase) || aka.some((a) => a.includes(phrase)))) {
      score += 12;
      if (!name.includes(phrase)) matched = aka.find((a) => a.includes(phrase)) ?? matched;
    }
    if (score) out.push({ base: b, score, aka: name.split(" ").some((w) => ws.includes(w)) ? null : matched });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}

module.exports = {
  KIND, CATS, BASES, SPORT, ROWS, CHANGES, QUESTION_KINDS, QUESTION_CONTROLS,
  kindOf, expand, pageFacts, check, baseById, baseSpec, refit, fillsUpAt, leftOut, galleryFor, goneHere, baseHere, leadsHere, shareOut, aboutLeaving, playRow, changeStates, changeById, applyChange, dropChange, setControl, rowLine, homesOf, betOn, offBets, noSideBets, everybodyPaired,
  searchKnown, botsFit, couchOf, questionKindsFor, addQuestion, questionControls, setQuestion, askWords,
  limitsFor, fitToLimits, controlsFor, reachOf, reachOfQuestion, MAX_BOTS, MOMENT_POINTS, canPut, ownQuestion, momentFor, addOwnQuestion, OWN_ANSWERS, bankExample,
};
