// What if you'd played it: any kind of game, played by the engine over a real season as it really went, from an early episode to where the
// person is, with their own couch in it (docs/design-round/play-shape.md). The season, the couch and the results are real; the teams
// are dealt and the weekly moves made by the app's computer players (players.cjs), and the page says so.
//
// A preview (definition.cjs) starts a game at a season's next episode with made-up results. This is the other half: the game starts
// back then, and each night's results are the season's own, one at a time. Nothing past `season.mark` is ever read or played.
//
//   const W = require('./what-if.cjs')
//   W.play(season, { base, changes, people: [{ id, name }], seed, userOf, leagueId }) -> { ok, why, name, through, weeks, ms }
//   W.playAll(season, { people, seed, userOf, kinds }, each)   every kind in the gallery, one at a time (what-if-run.cjs)
//     season   as src/lib/server/play-wall.ts reads it for the person (its mark is how far they've seen; `votes`: who voted for whom)
//     people   the couch, the viewer first; userOf(id): the account their face is
//     weeks    the viewer's GameView after each episode, from `from` to the mark (weeks[0]: before any of them): what the real card draws
//     acts     a game in stages: the stage being played each of those weeks (its own view), as the card draws it
'use strict';
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const R = require('../explorer/runtime.cjs');
const Def = require('./definition.cjs');
const Players = require('./players.cjs');
const Season = require('./season.cjs');
const G = require(path.join(root, 'src/lib/game/start-gallery/index.js'));
const jiti = require('jiti')(__filename, { alias: { '@': path.join(root, 'src') } });
const { pictureOf } = jiti('../../../src/lib/game/card-picture.ts');
const copy = (x) => JSON.parse(JSON.stringify(x));

/** The season as it stood before episode `from`: what had happened by then has, and nothing after. */
function before(season, from) {
  const page = copy(season.page), next = season.episodes.find((e) => e.number === from), real = (season.real || []).filter((x) => x.n < from);
  const gone = new Set(real.filter((x) => x.kind === 'elimination').map((x) => x.name));
  page.pack.episodes = { ...page.pack.episodes, aired: from - 1, next: { number: from, airs: next.airAt } };
  page.pack.cast = (page.pack.cast || []).map((c) => ({ ...c, in: !gone.has(c.name) }));
  page.pack.stillIn = page.pack.cast.length - gone.size;
  page.ctx.pool = season.cast.length;
  return { ...season, page, mark: from - 1, from, real };
}

/** The app's computer players' names, in their order (src/lib/game/computer-players.ts). */
const BOTS = ['Ada', 'Max', 'Ivy', 'Rex', 'Zoe'];
/**
 * The gallery's game set so its idea shows on this season with this couch, as a person setting it up well would:
 *   - a game that takes someone out every week needs a crowd: a small couch gets computer players up to eight, and it starts so that
 *     two are left now, the next episode's the last cut;
 *   - predictions that are yours alone are played by nobody else;
 *   - someone on their own plays three computer players, unless the game is theirs alone, and two teams need four of you;
 *   - an exclusive draft bigger than who's still in is shared, so two of you can have the same one;
 *   - a moment only the couch can say (research never answers it) scores nothing: nobody was asked.
 * Returns { spec (null: as it is), people, from }.
 */
function fitted(base, season, couch) {
  const people = base?.id === 'solo' ? couch.slice(0, 1) : couch;
  const cuts = !!base?.spec?.rank?.cut, alone = people.length === 1 && base?.cat !== 'solo';
  const seats = cuts ? Math.max(people.length, Math.min(8, season.mark + 2)) : Math.max(people.length, base?.spec?.rank?.teams || alone ? 4 : 0);
  const all = [...people, ...BOTS.slice(0, Math.max(0, seats - people.length)).map((name) => ({ id: 'bot-' + name.toLowerCase(), name }))];
  const from = cuts ? Math.max(1, season.mark - (all.length - 2) + 1) : 1;
  const start = before(season, from);
  start.page.ctx.couch = all.length;
  const pg = G.pageFacts(start.page, { show: season.label });
  const spec = G.baseSpec(base, { from: pg.from, to: null }, pg), said = start.page.ctx.moments.filter((m) => !(m.answeredBy === 'research' || (m.auto && m.answeredBy !== 'league')));
  const wrong = (re) => (G.check(spec, pg).problems || []).some((x) => re.test(x));
  let changed = all.length !== people.length; // sized to the couch it's for, computer players in it
  if (said.length && wrong(/is the couch's word/)) {
    spec.score = { ...(spec.score || {}), points: { ...(spec.score?.points || {}), ...Object.fromEntries(said.map((m) => [m.id, 0])) } };
    changed = true;
  }
  if (spec.get?.by === 'draft' && spec.get.each * all.length > start.page.pack.stillIn) {
    spec.get = { ...spec.get, own: 'shared', order: 'blind' };
    changed = true;
  }
  return { spec: changed ? spec : null, people: all, start };
}

/** Who voted for whom that episode, as the runner's results take it (a bounty's record): research's own answers, names to the cast.
 *  Whoever can't be read is left without a vote, and the engine moves nothing on a record that doesn't add up. */
function votesOf(season, participants, n) {
  const rows = season.votes?.[n];
  if (!Array.isArray(rows)) return null;
  const id = (name) => {
    if (typeof name !== 'string') return null;
    const like = participants.filter((p) => p.name === name || p.name.split(' ')[0] === name.split(' ')[0]);
    return (like.find((p) => p.name === name) ?? (like.length === 1 ? like[0] : null))?.id ?? null;
  };
  const out = rows.map((r) => ({ castawayId: id(r.name), votedFor: id(r.votedFor), ...(Number.isInteger(r.votesReceived) ? { votesReceived: r.votesReceived } : {}) })).filter((r) => r.castawayId);
  return out.length ? out : null;
}

/** The stage being played after episode `n`, as the card has it (board.tsx): the one whose episodes hold it, else the first still going. */
function stageAt(views, n) {
  const at = views.find((g) => g.from !== null && g.from <= n && (g.to === null || g.to >= n));
  return at ?? views.filter((g) => !g.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0] ?? null;
}

function play(season, o) {
  const t0 = Date.now(), base = G.baseById(o.base), name = o.gameName || base?.name || o.base;
  let s = null;
  try {
    const set = fitted(base, season, o.people), first = set.start.from, spec = o.spec || set.spec;
    const definition = Def.build(set.start, { base: o.base, changes: o.changes, ...(spec ? { spec } : {}), gameId: o.base || 'game', gameName: name, seed: o.seed ?? 51, merge: o.merge, people: set.people });
    const v = Def.verdict(definition);
    if (!v.ok) return { ok: false, base: o.base, name, why: v.why };
    s = R.open(definition);
    const people = definition.world.participants, known = new Set(season.page.ctx.moments.map((m) => m.id));
    const real = Def.withBank(Def.realFacts(season, people, known), people, definition.seed);
    const votes = base?.spec?.score?.bounty ? Object.fromEntries(real.map((_, i) => [i + 1, votesOf(season, people, i + 1)])) : {};
    const w = Season.walk(s, { seed: definition.seed, resultsFor: (_, n) => ({ ...real[n - 1].data, ...(votes[n] ? { votes: votes[n] } : {}) }) });
    const present = { leagueId: o.leagueId || o.base, userOf: o.userOf || ((id) => id) };
    const look = () => s.project(w.top.id, w.viewer, present).game;
    const stage = (g) => ({ ...s.project(g.id, w.viewer, { ...present, leagueId: `${present.leagueId}-${g.id}` }).game, stageOf: present.leagueId });
    const act = (n) => stageAt(w.stages.map(stage), n);
    const weeks = [look()], acts = [act(first)];
    const last = Math.min(season.mark, w.last);
    let ended = null;
    // The evening before each episode: the week's waivers have run, so whoever lost somebody has the replacement in time to play.
    const eve = (n) => new Date(Math.max(Date.parse(s.snapshot().clock), Date.parse(w.events().find((e) => e.number === n).airAt) - 2 * 36e5)).toISOString();
    for (let n = first; n <= last; n++) {
      // The twist's chosen as soon as last week's results say by whom.
      for (const move of Players.twistMoves(s, w.top.id, w.people)) s.apply(move, 'preview-players');
      w.must({ type: 'clock', at: eve(n) });
      Players.play(s, w.people, definition.seed);
      w.night(n);
      weeks.push(look());
      acts.push(act(n));
      // Won, or lost: there's nothing after it to play.
      if (w.over()) {
        ended = n;
        break;
      }
    }
    return { ok: true, base: o.base, name, line: base?.line ?? null, plain: base?.plain ?? null, cat: base?.cat ?? null, from: first, through: ended ?? last, bots: set.people.filter((p) => !o.people.includes(p)).length, ended, weeks, ...(w.stages.length ? { acts } : {}), ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, base: o.base, name, why: String(e.message || e).slice(0, 240), ms: Date.now() - t0 };
  } finally {
    if (s) s.dispose();
  }
}

/** What the gallery turns a kind down for that a replay sees to: a moment the couch alone can say (it scores nothing), and a crowd
 *  (computer players make it up). */
const SEEN_TO = /is the couch's word|needs \d+ or more of you/i;
/** Every kind of game on this season, one at a time: `each({ id, ok, why, picture, ms }, run)` after each (run: null where it can't).
 *  `picture`: the one its card draws at the end of it (card-picture.ts), null for none of its own. */
function playAll(season, o, each) {
  // What can be played, asked of the season as it began, where the replay starts: of one that's over, nobody's left to draft.
  for (const b of G.galleryFor(before(season, 1).page)) {
    if (o.kinds?.length && !o.kinds.includes(b.id)) continue;
    const g = b.state === 'plays' || SEEN_TO.test(b.why || '') ? play(season, { ...o, base: b.id, leagueId: `what-if-${b.id}` }) : { ok: false, why: b.why || b.state };
    const p = g.ok ? pictureOf(g.acts?.at(-1) ?? g.weeks.at(-1)) : null;
    each({ id: b.id, ok: g.ok, why: g.ok ? null : g.why, picture: p && p.kind !== 'race' ? p.kind : null, ms: g.ms ?? null }, g.ok ? g : null);
  }
}

module.exports = { play, playAll, before, fitted };

/**
 * A sport's: a week of a league's real box scores, a day at a time, by categories or points. `week` = { league, label, athletes:
 * [{ id, name, photoUrl, role }], days: [{ day, lines: { [athlete id]: raw counts } }], airAt }; `spec` the game. Each view is the week
 * so far with that day's games in (weeks[0]: nobody has played). Teams are dealt from the athletes, the same every day.
 */
function playWeek(week, o) {
  const Sports = require('../explorer/runtime-sports.cjs');
  const D = require('../explorer/document.cjs');
  const t0 = Date.now(), weeks = [];
  const sum = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = (out[k] || 0) + v; return out; };
  const context = { ...Sports.contextFor(week.league, { couch: o.people.length, pool: week.athletes.length, id: 'sport' }), label: week.label };
  const participants = week.athletes.map((a) => ({ id: a.id, contextId: 'sport', name: a.name, photoUrl: a.photoUrl || null, role: a.role }));
  const at = Date.parse(week.airAt);
  const events = [0, 1].map((i) => ({ id: 'week-' + (i + 1), contextId: 'sport', number: i + 1, airAt: new Date(at + i * 7 * 864e5).toISOString(), resultStatus: 'unavailable' }));
  let so = {}, name = o.gameName;
  for (let d = 0; d <= week.days.length; d++) {
    if (d) for (const [id, line] of Object.entries(week.days[d - 1].lines)) so = { ...so, [id]: sum(so[id] || {}, line) };
    const s = R.open(D.create({
      seed: o.seed ?? 51, world: { contexts: [context], people: o.people, participants, events, facts: [] },
      games: [{ id: 'game', name, contextId: 'sport', spec: o.spec, timing: 'live-only' }],
      situation: { clock: new Date(at - 5 * 36e5).toISOString(), viewerId: o.people[0].id, marks: o.people.map((p) => ({ personId: p.id, contextId: 'sport', through: 0 })) },
      content: { labels: 'normal' },
    }));
    try {
      const people = o.people.map((p) => p.id);
      Players.play(s, people, o.seed ?? 51);
      if (d) {
        const none = Object.fromEntries(participants.map((p) => [p.id, so[p.id] || {}]));
        s.apply({ type: 'clock', at: new Date(at + 2 * 36e5).toISOString() });
        const r = s.apply({ type: 'results', contextId: 'sport', eventId: 'week-1', source: 'provider-fixture', resultStatus: 'final', data: { events: [], scoringEvents: [], lines: none } });
        if (r.status !== 'accepted') throw Error(r.message);
        for (const p of people) s.apply({ type: 'reveal', contextId: 'sport', personId: p });
      }
      weeks.push(s.project('game', people[0], { leagueId: o.leagueId || 'what-if-sport', userOf: o.userOf || ((id) => id) }).game);
    } finally { s.dispose(); }
  }
  return { ok: true, base: o.base || 's-cats', name, line: G.baseById(o.base || 's-cats')?.line ?? null, through: week.days.length, days: week.days.map((x) => x.day), weeks, ms: Date.now() - t0 };
}
module.exports.playWeek = playWeek;
