// A game in stages on the REAL routes against the explorer runtime (the breadth program's direct server comparison for stages:
// docs/GAMEPLAY-EXPLORER.md, "Capability: stages"). Each case is a runtime case materialized as zt-gb- rows
// (tools/gameplay-bench/live-db.cjs: the game a league, each stage a league of its own tied to it by stage_of and stage_key), then
// read or written through the app as its zt users.
//
// Cases (--case, default all):
//   overall  two games in stages (two Weekly Lineups; two Outlasts in an exclusive snake) split at the merge, played through the
//            episode after it; Ann caught up, Bo one behind, Cy two behind. Every person's /games: the game's overall and each
//            stage's table equal the runtime's, each stage names the game it's a stage of, and the shared route checks
//            (api-checks.cjs: agreement and spoilers) are clean. Control: one stage untied behind the runtime (stage_of cleared):
//            the server's overall must then disagree, so the server is shown to read the stages.
//   draft    the second stage's draft made on the server by the people themselves. The case is materialized as the merge episode's
//            results come in, with the draft open and nobody on a team (the runtime's state before it makes its own draft). Before
//            that, the server refuses to start it and says why. Then whoever runs the game starts it, each seat locks in the team
//            the runtime generated for it (a sheet naming someone who has gone home is refused, and one a castaway short), and the
//            last lock reveals. The server's teams, how the draft is played (an exclusive snake that no longer fits among who's
//            still in: shared, private) and its waivers must equal the runtime's.
//   snake    an exclusive snake that still fits: started, then picked turn by turn in the runtime's order; the teams and the
//            draft's log must equal the runtime's.
//   lineup   a lineup saved in the second stage through the real lineup route is stored as the runtime stores the same action;
//            the game's own league takes none.
//   short    a private draft of six each with five still in (BACKLOG 60, fixed 2026-11-14): started, a sheet of four refused
//            ("pick all 5"), then each seat locks in everyone still in and the reveal gives the runtime's teams.
//   pace     when moves lock is the game's setting, and its stages follow (docs/PLAN-own-pace-games.md, "Pace is the game's
//            setting"; it was one person's switch, set stage by stage). Episode 4 has aired and Bo hasn't watched it. Strict (the
//            explorer's live-only): his Merged-stage lineup is refused. A stage refuses the setting; set to live on the game,
//            both stage leagues follow and his lineup is taken; strict again, they follow back.
// NOTE lines are recorded product findings, not disagreements (both sides do the same). What someone behind is shown of the next
// stage (BACKLOG 61) is checked since its fix (2026-11-14): nothing until they've watched up to it.
// --verbose prints server answers; --keep leaves the rows up (remove: node tools/gameplay-bench/live-db.cjs down-all).
// `short` also opens the draft's sheet in a headless browser (--width=390; --no-shots skips it; a folder as an argument takes its
// screenshot).
//
// Needs: the app on :3000 (npm run dev; BASE to override) and the local dev database (.env.local AUTH_DATABASE_URL).
//   h2h      head to head in stages (the design round's staged pilot, 2026-11-14): at three moments (before the merge, the merge
//            confirmed, the season over with Bo a week behind) every person's /games equals the runtime's for each stage's matchups,
//            table and span and for the overall; the shared route checks are clean. Then BACKLOG 82 (fixed 2026-11-14): a playoff
//            in the stage that ends at the merge is refused, by the engine's check and the runtime.
// Run:   node scripts/dev-test/check-stages-explorer.js [--case=overall|draft|snake|lineup|short|pace|h2h|all] [--verbose] [--keep]
const path = require('path');
const root = path.resolve(__dirname, '../..');
const L = require(path.join(root, 'tools/gameplay-bench/live-db.cjs')), R = require(path.join(root, 'tools/gameplay-bench/explorer/runtime.cjs')), D = require(path.join(root, 'tools/gameplay-bench/explorer/document.cjs'));
const Data = require(path.join(root, 'tools/gameplay-bench/explorer/runtime-data.cjs')), { checkCase } = require(path.join(root, 'tools/gameplay-bench/api-checks.cjs'));
const Q = require(path.join(root, 'tests/fixtures/gameplay-explorer/questions-input.json')), S = require(path.join(root, 'src/lib/game/state-logic'));
const { signIn } = require(path.join(root, 'tools/ui-atlas/data.cjs'));
const app = process.env.BASE || 'http://localhost:3000';
const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3), flag = k => process.argv.includes('--' + k);
const which = arg('case') || 'all', verbose = flag('verbose'), keep = flag('keep');
const c = n => 'show-participant-' + n, PEOPLE = [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bo' }, { id: 'p3', name: 'Cy' }];
const lineup = each => ({ get: { by: 'draft', each, own: 'shared', order: 'blind' }, count: { start: 2 }, score: { by: 'moments' }, rank: { by: 'total' } });
const outlast = each => ({ preset: 'outlast', get: { by: 'draft', each, own: 'exclusive', order: 'snake' }, count: { all: true }, score: { by: 'place' }, rank: { by: 'total' } });
const staged = game => ({ stages: [{ id: 'before', name: 'Before the merge', game: { ...game, span: { from: 1, to: { phase: 'merged' } } } }, { id: 'after', name: 'Merged', game: { ...game, span: { from: { phase: 'merged' } } } }], overall: { by: 'points' } });
const define = (games, { people = PEOPLE, pool = 12, events = 6 } = {}) => D.create({ seed: 9, world: { contexts: [{ id: 'show', kind: 'show', format: { id: 'survivor' }, engine: { ...Q.context, couch: people.length, pool }, phaseStarts: { merged: 3 } }], people },
  games: Object.entries(games).map(([id, spec]) => ({ id, contextId: 'show', timing: 'live-only', spec })), situation: { clock: '2099-01-10T12:00:00.000Z', marks: [] }, content: { completedEvents: 0, eventCount: events } });

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 700))); };
const note = text => console.log('NOTE ' + text);
const must = (s, a) => { const r = s.apply(a); if (r.status !== 'accepted') throw Error('The case could not be built: ' + JSON.stringify(a) + ' ' + r.message); return r; };
/** Episode n airs and its results come in: castaway n goes home, castaways 5 and 9 (7 in a cast of eight) each win a reward. Lineups first, where one is open. */
function night(s, n) {
  const snap = s.snapshot(), ev = snap.contexts.show.events[n - 1];
  for (const g of s.export().input.games.filter(g => g.stageOf !== undefined)) for (const p of snap.people) { const v = s.project(g.id, p.id).game, l = v.lineup; if (l && l.episode === n && !v.revealFirst) must(s, { type: 'lineup', gameId: g.id, personId: p.id, eventId: l.epId, ids: l.roster.slice(0, l.slots) }); }
  must(s, { type: 'clock', at: new Date(Date.parse(ev.airAt) + 3600000).toISOString() });
  must(s, { type: 'results', contextId: 'show', eventId: ev.id, source: 'provider-fixture', resultStatus: 'final', data: { events: [{ castawayId: c(n), method: 'Voted Out' }], scoringEvents: [5, snap.contexts.show.participants.length >= 9 ? 9 : 7].map(k => ({ id: 'r' + k + '-' + n, type: 'rewardWin', castawayId: c(k) })) } });
}
const reveal = (s, who, times = 1) => { for (let i = 0; i < times; i++) must(s, { type: 'reveal', contextId: 'show', personId: who }); };
const draftUrl = ids => '/api/seasons/' + ids.seasons.show.id + '/draft';
/** Materialize `snap` (the session's, or a state made from it), run `fn` with its ids and a signed-in fetch for each person, remove it. */
async function withRows(snap, doc, fn) {
  const ids = await L.up(snap, doc), shift = Date.now() - Date.parse(snap.clock);
  try {
    await L.sync(ids, snap, doc, shift); await L.seedSocial(ids, snap, doc, shift);
    const cookies = {};
    const as = async (person, method, url, body) => {
      cookies[person] ||= await signIn(app, ids.users[person].username, L.PASSWORD);
      const r = await fetch(app + url, { method, headers: { cookie: cookies[person], ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
      if (verbose) console.log('   ', person, method, url.replace(/[0-9a-f-]{36}/g, m => Object.entries(ids.leagues).find(([, v]) => v === m)?.[0] || 'S'), r.status, text.slice(0, 160));
      return { status: r.status, json, text };
    };
    return await fn(ids, as, shift);
  } finally { if (keep) console.log('  kept: ' + JSON.stringify({ key: ids.key, users: Object.values(ids.users).map(u => u.username), password: L.PASSWORD })); else await L.down(ids.key).catch(() => {}); }
}
const teamsOf = st => Object.fromEntries(st.players.map(p => [p.id, st.castaways.filter(x => x.ownerIds.includes(p.id)).map(x => x.id).sort()]));
const draftOf = st => ({ own: S.gameOf(st).get.own, order: S.gameOf(st).get.order, each: S.gameOf(st).get.each, waivers: S.gameOf(st).extras.waivers ?? null, picksMade: st.draftPicksMade || 0, revealed: !!st.blindDraft?.revealedAt, locked: st.blindDraft?.lockedPlayerIds || [], via: st.castaways.filter(x => x.ownerIds.length).every(x => x.acquiredVia === 'draft') });
/** The runtime's state as the results that open a stage's draft come in, the draft open and nobody on a team yet: the stage's state from
 *  before those results, with them applied and its span settled as the runtime settles any write, less the draft it then makes. */
function draftOpen(before, after, doc, childId) {
  const st = JSON.parse(JSON.stringify(before.games[childId].state)), world = after.contexts.show, game = doc.games.find(g => g.id === childId);
  Data.applyFacts(world, st); Data.syncMarks(world, game, st); Data.settleWrite(world, st, { phases: true, clock: after.clock });
  if (S.DraftLogic.waits(st) || st.castaways.some(x => x.ownerIds.length)) throw Error('The draft should be open and not made');
  return { ...after, games: { ...after.games, [childId]: { ...after.games[childId], state: st } } };
}

const CASES = {
  async overall() {
    const s = R.open(define({ two: staged(lineup(3)), out: staged(outlast(4)) }));
    try {
      const doc = s.export().input;
      night(s, 1); night(s, 2); for (const p of ['p1', 'p2', 'p3']) reveal(s, p, 2);
      night(s, 3); reveal(s, 'p1'); reveal(s, 'p2'); night(s, 4); reveal(s, 'p1');
      const snap = s.snapshot();
      await withRows(snap, doc, async (ids, as) => {
        const season = ids.seasons.show.id, url = '/api/seasons/' + season + '/games?couch=' + ids.couchId, table = v => v.table.map(r => [r.playerId, r.total]);
        const stillIn = new Set(snap.contexts.show.participants.map(p => p.id).filter(id => ![c(1), c(2), c(3), c(4)].includes(id)));
        for (const person of snap.people) {
          const got = await as(person.id, 'GET', url), list = got.json?.games || [];
          check(person.name + ': /games lists the two games and their four stages', got.status === 200 && doc.games.every(g => list.some(x => x.leagueId === ids.leagues[g.id])), { status: got.status, n: list.length });
          for (const g of doc.games) {
            const real = list.find(x => x.leagueId === ids.leagues[g.id]), mine = s.project(g.id, person.id).game;
            if (!real) continue;
            check(person.name + ': ' + g.id + (g.stageOf ? ' (a stage)' : ' (the overall)') + ' table, lineup episode and end equal the runtime', JSON.stringify([table(real), real.lineup?.episode ?? null, real.over, real.from, real.to]) === JSON.stringify([table(mine), mine.lineup?.episode ?? null, mine.over, mine.from, mine.to]), { server: [table(real), real.lineup?.episode ?? null, real.over, real.from, real.to], runtime: [table(mine), mine.lineup?.episode ?? null, mine.over, mine.from, mine.to] });
            check(person.name + ': ' + g.id + ' says ' + (g.stageOf ? 'which game it is a stage of' : "it is nobody's stage"), (real.stageOf ?? null) === (g.stageOf ? ids.leagues[g.stageOf] : null), real.stageOf);
          }
          // What someone behind is shown of the stage after the one they're in (BACKLOG 61, fixed 2026-11-14: nothing, until they've
          // watched up to it: no start, no team, no lineup asked; and the stage they're in doesn't say where it ends).
          const mark = snap.contexts.show.marks.find(m => m.personId === person.id).through, next = null;
          if (mark < 3) for (const [before, after] of [['two~before', 'two~after'], ['out~before', 'out~after']]) {
            const a = list.find(x => x.leagueId === ids.leagues[after]), b = list.find(x => x.leagueId === ids.leagues[before]);
            check(person.name + ' (through Episode ' + mark + '; the merge came in 3): ' + after + " isn't shown as started: no start, no team, no lineup asked", !!a && a.from == null && !(a.you?.team || []).length && a.lineup == null, a && { from: a.from ?? null, team: a.you?.team ?? null, lineup: a.lineup?.episode ?? null, revealFirst: a.revealFirst ?? null });
            check(person.name + ': ' + before + " doesn't say where it ends", !!b && b.to == null, b && { to: b.to ?? null });
          }
          if (next && mark < 3) note(person.name + ' has seen through Episode ' + mark + ' (the merge came in Episode 3). The Merged stage shows them: starts with Episode ' + next.from + '; their team ' + JSON.stringify((next.you?.team || []).map(id => id.replace('show-participant-', '#'))) + ' (everyone on it still in after Episode 3: ' + (next.you?.team || []).every(id => stillIn.has(id) || id === c(4)) + '); a lineup asked for Episode ' + (next.lineup?.episode ?? 'none') + '; reveal first: ' + (next.revealFirst ?? 'no') + '.');
        }
        // An Outlast stage that starts mid-season (BACKLOG 62, decided 2026-11-14: a stage's Outlast counts boots from its own start, so
        // a new stage starts everyone level). Bo, through Episode 3 (the stage starting with 4), sees its own table before its first
        // episode: every team on 1 a holding (four drafted each, so 4 at most), level, not the three boots before it started.
        { const bo = (await as('p2', 'GET', url)).json?.games || [], own = bo.find(x => x.leagueId === ids.leagues['out~after']), rows = own ? table(own) : [];
          check("Bo (through Episode 3): the Outlast Merged stage's own table before its first episode is level, 1 a holding (BACKLOG 62)", rows.length === 3 && rows.every(([, t]) => t === rows[0][1] && t >= 1 && t <= 4), rows); }
        const problems = await checkCase({ app, ids, snap, document: doc, project: (g, p) => s.project(g, p) });
        check('the shared route checks (agreement and spoilers) are clean for all three', !problems.filter(p => !p.signature.startsWith('known:')).length, problems.filter(p => !p.signature.startsWith('known:')).slice(0, 3));
        // Control: the Merged stage untied behind the runtime. The server's overall must then be the first stage's alone.
        const db = new (require('pg').Pool)({ connectionString: process.env.AUTH_DATABASE_URL });
        try {
          await db.query('UPDATE leagues SET stage_of = NULL, stage_key = NULL WHERE id = $1', [ids.leagues['two~after']]);
          const got = await as('p1', 'GET', url), real = got.json?.games?.find(x => x.leagueId === ids.leagues.two), mine = s.project('two', 'p1').game, first = s.project('two~before', 'p1').game;
          check('control: with the Merged stage untied, the server\'s overall is the first stage\'s alone (and no longer the runtime\'s)', real && JSON.stringify(table(real)) !== JSON.stringify(table(mine)) && JSON.stringify(table(real).sort()) === JSON.stringify(table(first).sort()), { server: real && table(real), runtime: table(mine), first: table(first) });
          await db.query('UPDATE leagues SET stage_of = $2, stage_key = $3 WHERE id = $1', [ids.leagues['two~after'], ids.leagues.two, 'after']);
        } finally { await db.end(); }
      });
    } finally { s.dispose(); }
  },
  async draft() {
    const s = R.open(define({ out: staged(outlast(4)) }));
    try {
      const doc = s.export().input, child = 'out~after';
      night(s, 1); night(s, 2); for (const p of ['p1', 'p2', 'p3']) reveal(s, p, 2);
      // Before the merge is known: the server refuses to start the draft, and says why.
      await withRows(s.snapshot(), doc, async (ids, as) => {
        const r = await as('p1', 'POST', draftUrl(ids), { leagueId: ids.leagues[child], action: 'start' });
        check('before the merge, the Merged stage\'s draft can\'t be started (409, and why)', r.status === 409 && /opens once it.s known where the game starts/.test(r.text), [r.status, r.text.slice(0, 120)]);
      });
      const before = s.snapshot(); night(s, 3); for (const p of ['p1', 'p2', 'p3']) reveal(s, p);
      const after = s.snapshot(), want = after.games[child].state;
      await withRows(draftOpen(before, after, doc, child), doc, async (ids, as) => {
        const league = ids.leagues[child], lock = (who, idsOf) => as(who, 'POST', draftUrl(ids), { leagueId: league, action: 'lock', playerId: who, castawayIds: idsOf });
        const start = await as('p2', 'POST', draftUrl(ids), { leagueId: league, action: 'start' });
        check('only whoever runs the game starts the draft', start.status === 403, start.status);
        const started = await as('p1', 'POST', draftUrl(ids), { leagueId: league, action: 'start' });
        const st1 = (await L.read(ids)).states.get(league);
        check('Episode 3\'s results opened the draft: started (200), and three seats of four no longer fit the nine still in, so it is played shared, in private', started.status === 200 && S.gameOf(st1).get.own === 'shared' && S.gameOf(st1).get.order === 'blind', [started.status, S.gameOf(st1).get]);
        const teams = teamsOf(want);
        const gone = await lock('p2', [c(1), ...teams.p2.slice(1)]);
        check('a sheet naming someone who has gone home is refused', gone.status === 400 && /already eliminated/.test(gone.text), [gone.status, gone.text.slice(0, 120)]);
        const few = await lock('p2', teams.p2.slice(1));
        check('a sheet a castaway short is refused', few.status === 400 && /Pick exactly 4/.test(few.text), [few.status, few.text.slice(0, 120)]);
        for (const p of ['p1', 'p2', 'p3']) { const r = await lock(p, teams[p]); if (r.status !== 200) check(p + ' locks in their team', false, [r.status, r.text.slice(0, 200)]); }
        const st = (await L.read(ids)).states.get(league);
        check('the server\'s teams after the reveal are the runtime\'s', JSON.stringify(teamsOf(st)) === JSON.stringify(teams), { server: teamsOf(st), runtime: teams });
        check('how the draft is played, its waivers and its record equal the runtime\'s', JSON.stringify(draftOf(st)) === JSON.stringify(draftOf(want)), { server: draftOf(st), runtime: draftOf(want) });
        const got = await as('p1', 'GET', '/api/seasons/' + ids.seasons.show.id + '/games?couch=' + ids.couchId), real = got.json?.games?.find(x => x.leagueId === league), mine = s.project(child, 'p1').game;
        check('Ann\'s Merged stage on /games equals the runtime\'s after its own draft', real && JSON.stringify(real.table.map(r => [r.playerId, r.total, [...(r.team || [])].sort()])) === JSON.stringify(mine.table.map(r => [r.playerId, r.total, [...(r.team || [])].sort()])), { server: real?.table.map(r => [r.playerId, r.total]), runtime: mine.table.map(r => [r.playerId, r.total]) });
      });
    } finally { s.dispose(); }
  },
  async snake() {
    const people = PEOPLE.slice(0, 2), s = R.open(define({ out: staged(outlast(2)) }, { people }));
    try {
      const doc = s.export().input, child = 'out~after';
      night(s, 1); night(s, 2); for (const p of ['p1', 'p2']) reveal(s, p, 2);
      const before = s.snapshot(); night(s, 3); for (const p of ['p1', 'p2']) reveal(s, p);
      const after = s.snapshot(), want = after.games[child].state, log = st => (st.draftLog || []).map(x => [x.n, x.playerId, x.castawayId]);
      await withRows(draftOpen(before, after, doc, child), doc, async (ids, as) => {
        const league = ids.leagues[child];
        const started = await as('p1', 'POST', draftUrl(ids), { leagueId: league, action: 'start' });
        check('the draft starts (two seats of two fit the nine still in: it stays an exclusive snake)', started.status === 200 && S.gameOf((await L.read(ids)).states.get(league)).get.own === 'exclusive', started.status);
        const wrong = await as(want.draftLog[0].playerId === 'p1' ? 'p2' : 'p1', 'POST', draftUrl(ids), { leagueId: league, action: 'pick', castawayId: want.draftLog[0].castawayId });
        const st0 = (await L.read(ids)).states.get(league);
        check('a pick out of turn takes nobody', !st0.castaways.some(x => x.ownerIds.length), [wrong.status, wrong.text.slice(0, 120)]);
        for (const x of want.draftLog) { const r = await as(x.playerId, 'POST', draftUrl(ids), { leagueId: league, action: 'pick', castawayId: x.castawayId }); if (r.status !== 200) check(x.playerId + ' picks ' + x.castawayId, false, [r.status, r.text.slice(0, 200)]); }
        const st = (await L.read(ids)).states.get(league);
        check('the server\'s teams and the draft\'s log are the runtime\'s', JSON.stringify([teamsOf(st), log(st)]) === JSON.stringify([teamsOf(want), log(want)]), { server: [teamsOf(st), log(st)], runtime: [teamsOf(want), log(want)] });
        check('how the draft is played equals the runtime\'s', JSON.stringify(draftOf(st)) === JSON.stringify(draftOf(want)), { server: draftOf(st), runtime: draftOf(want) });
      });
    } finally { s.dispose(); }
  },
  async lineup() {
    const s = R.open(define({ two: staged(lineup(3)) }));
    try {
      const doc = s.export().input, child = 'two~after';
      night(s, 1); night(s, 2); night(s, 3); for (const p of ['p1', 'p2', 'p3']) reveal(s, p, 3);
      await withRows(s.snapshot(), doc, async (ids, as) => {
        const l = s.project(child, 'p1').game.lineup, picked = l.roster.slice(1, 1 + l.slots), put = league => as('p1', 'PUT', '/api/leagues/' + league + '/episodes/' + encodeURIComponent(l.epId) + '/lineups/p1', { castawayIds: picked });
        const onGame = await put(ids.leagues.two), mineOnGame = s.apply({ type: 'lineup', gameId: 'two', personId: 'p1', eventId: l.epId, ids: picked });
        const stored = async league => (await L.read(ids)).states.get(league).episodes.find(e => e.id === l.epId)?.lineups?.p1 ?? null;
        check('the game itself takes no lineup (the server stores none, the runtime refuses)', mineOnGame.status === 'rejected' && (await stored(ids.leagues.two)) === null, [onGame.status, onGame.text.slice(0, 120), mineOnGame.status]);
        const r = await put(ids.leagues[child]), mine = s.apply({ type: 'lineup', gameId: child, personId: 'p1', eventId: l.epId, ids: picked });
        const want = s.snapshot().games[child].state.episodes.find(e => e.id === l.epId).lineups.p1;
        check('Ann\'s Episode 4 lineup in the Merged stage is stored as the runtime stores it', r.status === 200 && mine.status === 'accepted' && JSON.stringify(await stored(ids.leagues[child])) === JSON.stringify(want), { status: r.status, server: await stored(ids.leagues[child]), runtime: want });
      });
    } finally { s.dispose(); }
  },
  async short() {
    const s = R.open(define({ six: staged(lineup(6)) }, { pool: 8 }));
    try {
      const doc = s.export().input, child = 'six~after', seats = ['p1', 'p2', 'p3'];
      night(s, 1); night(s, 2); for (const p of seats) reveal(s, p, 2);
      const before = s.snapshot(); night(s, 3); for (const p of seats) reveal(s, p);
      const after = s.snapshot(), want = after.games[child].state, still = want.castaways.filter(x => x.status === 'active').map(x => x.id), teams = teamsOf(want);
      check('the runtime makes the draft with five still in and a team of six: every seat takes all five', still.length === 5 && seats.every(p => (teams[p] || []).length === 5 && still.every(id => teams[p].includes(id))), { still: still.length, teams });
      await withRows(draftOpen(before, after, doc, child), doc, async (ids, as) => {
        const league = ids.leagues[child], lock = (who, idsOf) => as(who, 'POST', draftUrl(ids), { leagueId: league, action: 'lock', playerId: who, castawayIds: idsOf });
        const started = await as('p1', 'POST', draftUrl(ids), { leagueId: league, action: 'start' });
        check('the server starts the draft', started.status === 200, started.status);
        // The sheet on the phone (--width, 390 by default): it asks for everyone left, takes five, and is ready to lock at five.
        if (!process.argv.includes('--no-shots')) {
          const { open } = require(path.join(root, 'scripts/dev-test/browser')), width = Number((process.argv.find(x => x.startsWith('--width=')) || '--width=390').slice(8));
          const b = await open({ user: ids.users.p1.username, pass: L.PASSWORD, width, height: 844 });
          try {
            await b.page.goto(b.BASE + '/show/' + ids.seasons.show.id + '/blind');
            const sheet = b.page.locator('[data-draft="blind"]'); await sheet.waitFor({ timeout: 30000 });
            const tab = b.page.locator('[data-draft-game="' + league + '"]'); if (await tab.count()) await tab.first().click();
            await b.page.locator('[data-tile]').first().waitFor({ timeout: 30000 });
            const said = ((await sheet.textContent()) || '').replace(/\s+/g, ' ');
            check('the sheet on the phone asks for everyone left ("Only 5 left to pick: choose all 5")', /Only 5 left to pick: choose all 5/.test(said), said.slice(0, 240));
            for (const id of still) await b.page.locator('[data-tile="' + id + '"]').first().click();
            const lockBtn = b.page.locator('[data-lock]'); await lockBtn.waitFor();
            const bar = ((await lockBtn.locator('xpath=ancestor::div[1]').textContent()) || '').replace(/\s+/g, ' ');
            check('five picked: "5 of 5", Ready, and the lock is live', /5 of 5/.test(bar) && /Ready/.test(bar) && !(await lockBtn.isDisabled()), bar.slice(0, 160));
            check('five slots in the team row, none that can never be filled', (await b.page.locator('[data-my-team] > *').count()) === 5, await b.page.locator('[data-my-team] > *').count());
            const wide = await b.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            check('nothing wider than the screen', wide <= 0, wide);
            const out = process.argv.find(x => !x.startsWith('--') && /[\/]/.test(x) && !/check-stages-explorer/.test(x));
            if (out) { require('fs').mkdirSync(out, { recursive: true }); await b.page.screenshot({ path: path.join(out, 'short-draft-sheet.png') }); }
          } finally { await b.close(); }
        }
        const four = await lock('p1', still.slice(0, 4)), padded = await lock('p1', [...still, c(1)]);
        check('a sheet of four is refused, and says to pick all five', four.status === 400 && /Only 5 are left to pick: pick all 5/.test(four.text), [four.status, four.text.slice(0, 120)]);
        check('five and someone who has gone home is refused', padded.status === 400, [padded.status, padded.text.slice(0, 120)]);
        for (const p of seats) { const r = await lock(p, teams[p]); check(p + ' locks in everyone still in', r.status === 200, [r.status, r.text.slice(0, 160)]); }
        const st = (await L.read(ids)).states.get(league);
        check("the server's teams after the reveal are the runtime's: all five each", JSON.stringify(teamsOf(st)) === JSON.stringify(teams), { server: teamsOf(st), runtime: teams });
      });
    } finally { s.dispose(); }
  },
  async pace() {
    const people = PEOPLE.slice(0, 2), s = R.open(define({ two: staged(lineup(3)) }, { people }));
    try {
      const doc = s.export().input, child = 'two~after';
      night(s, 1); night(s, 2); night(s, 3); for (const p of ['p1', 'p2']) reveal(s, p, 3);
      // Episode 4 airs (no results yet); Bo hasn't set his Merged lineup, and hasn't watched it.
      const ev4 = s.snapshot().contexts.show.events[3]; must(s, { type: 'clock', at: new Date(Date.parse(ev4.airAt) + 3600000).toISOString() });
      const snap = s.snapshot();
      await withRows(snap, doc, async (ids, as) => {
        const season = ids.seasons.show.id, q = '?couch=' + ids.couchId, game = ids.leagues.two, stage = ids.leagues[child], first = ids.leagues['two~before'];
        const team = snap.games[child].state.castaways.filter(x => x.ownerIds.includes('p2') && x.status === 'active').map(x => x.id).slice(0, 2);
        const put = () => as('p2', 'PUT', '/api/leagues/' + stage + '/episodes/' + encodeURIComponent(ev4.id) + '/lineups/p2', { castawayIds: team });
        const page = leagueId => '/api/seasons/' + season + '/backstage/game' + q + '&game=' + leagueId;
        const set = (leagueId, mode) => as('p1', 'PATCH', page(leagueId), { taps: [{ run: ['pace', mode] }] });
        const strictIn = async id => !!(await L.read(ids)).states.get(id).settings.lockAtAir, stored = async () => (await L.read(ids)).states.get(stage).episodes.find(e => e.id === ev4.id).lineups?.p2 ?? null;
        const read = async () => Object.fromEntries(await Promise.all([game, stage, first].map(async id => { const g = (await as('p1', 'GET', page(id))).json; return [id, { mode: g?.run?.pace, of: g?.stageOf?.name ?? null, open: !!g?.open?.pace }]; })));
        const before = await read();
        check('its settings: the game is strict; each stage is too, says whose stage it is, and has nothing to change it with', before[game]?.mode === 'strict' && before[game].of === null && before[game].open && before[stage]?.mode === 'strict' && !!before[stage].of && !before[stage].open && !!before[first]?.of && !before[first].open, before);
        const refused = await put();
        check('strict: Bo\'s Episode 4 lineup in the Merged stage is refused after it aired', refused.status === 400 && (await stored()) === null, [refused.status, refused.text.slice(0, 100)]);
        const onStage = await set(stage, 'live');
        check('a stage refuses it (it follows its game)', onStage.status === 409, [onStage.status, onStage.text.slice(0, 100)]);
        const live = await set(game, 'live');
        check('set to live on the game: both stages follow', live.status === 200 && !(await strictIn(game)) && !(await strictIn(stage)) && !(await strictIn(first)), [live.status, await strictIn(game), await strictIn(stage), await strictIn(first)]);
        const taken = await put();
        check('live: the same lineup is taken, for a seat that hasn\'t watched it', taken.status === 200 && JSON.stringify(await stored()) === JSON.stringify(team), [taken.status, await stored()]);
        const back = await set(game, 'strict');
        check('strict again on the game: both stages follow back', back.status === 200 && (await strictIn(game)) && (await strictIn(stage)) && (await strictIn(first)), [back.status, await strictIn(stage), await strictIn(first)]);
      });
    } finally { s.dispose(); }
  },
  // The design round's staged pilot (2026-11-14, core-runtime-42): head to head in two stages split at the merge, each a Weekly
  // Lineup of its own (draft 3, start 2), the playoff of two in the merged stage; four people, Bo a week behind at the end. At three
  // moments (before the merge, the merge confirmed, the season over) every person's /games: each stage's matchups (record, last and
  // next matchup, seeds, champion), table and span, and the overall, equal the runtime's; the shared route checks are clean.
  // Then BACKLOG 82: a playoff in the stage that ends at the merge is refused.
  async h2h() {
    const four = [...PEOPLE, { id: 'p4', name: 'Di' }], H = { ...lineup(3), rank: { by: 'matchups', playoffs: { teams: 2 } } };
    const pilot = { stages: [{ id: 'before', name: 'Before the merge', game: { ...H, rank: { by: 'matchups' }, span: { from: 1, to: { phase: 'merged' } } } }, { id: 'after', name: 'Merged', game: { ...H, span: { from: { phase: 'merged' } } } }], overall: { by: 'points' } };
    const h2h = x => x && { record: x.record, last: x.last && [x.last.episode, x.last.opponent, x.last.result], next: x.next && [x.next.episode, x.next.opponent, x.next.round ?? null], seeds: x.playoffs?.seeds ?? null, champion: x.playoffs?.champion ?? null };
    const compare = async (s, label) => {
      const snap = s.snapshot(), doc = s.export().input;
      await withRows(snap, doc, async (ids, as) => {
        const url = '/api/seasons/' + ids.seasons.show.id + '/games?couch=' + ids.couchId, table = v => v.table.map(r => [r.playerId, r.total]);
        for (const person of snap.people) {
          const list = (await as(person.id, 'GET', url)).json?.games || [];
          for (const g of doc.games) {
            const real = list.find(x => x.leagueId === ids.leagues[g.id]), mine = s.project(g.id, person.id).game;
            check(label + ': ' + person.name + ' (through ' + snap.contexts.show.marks.find(m => m.personId === person.id).through + ') sees ' + g.id + "'s matchups, table and span as the runtime does", !!real && JSON.stringify([h2h(real.matchups ?? null), table(real), real.from ?? null, real.to ?? null, !!real.over]) === JSON.stringify([h2h(mine.matchups ?? null), table(mine), mine.from ?? null, mine.to ?? null, !!mine.over]), real ? { server: [h2h(real.matchups ?? null), table(real), real.from, real.to, real.over], runtime: [h2h(mine.matchups ?? null), table(mine), mine.from, mine.to, mine.over] } : 'not listed');
          }
        }
        const problems = (await checkCase({ app, ids, snap, document: doc, project: (g, p) => s.project(g, p) })).filter(p => !p.signature.startsWith('known:'));
        check(label + ': the shared route checks (agreement, matchups and spoilers) are clean', !problems.length, problems.slice(0, 3));
      });
    };
    const s = R.open(define({ pilot }, { people: four, pool: 14, events: 6 }));
    try {
      night(s, 1); for (const p of ['p1', 'p2', 'p3', 'p4']) reveal(s, p);
      night(s, 2); for (const p of ['p1', 'p2', 'p3', 'p4']) reveal(s, p);
      await compare(s, 'before the merge');
      night(s, 3); for (const p of ['p1', 'p2', 'p3', 'p4']) reveal(s, p);
      check('the runtime: the first stage over at the merge (3), the merged stage from 4 with a fresh record', s.project('pilot~before', 'p1').game.to === 3 && s.project('pilot~after', 'p1').game.from === 4 && s.project('pilot~after', 'p1').game.matchups.record.wins === 0, s.project('pilot~after', 'p1').game.matchups);
      await compare(s, 'the merge');
      for (const n of [4, 5, 6]) { night(s, n); for (const p of ['p1', 'p3', 'p4', ...(n < 6 ? ['p2'] : [])]) reveal(s, p); }
      check('the runtime: the merged stage has a champion', !!s.project('pilot~after', 'p1').game.matchups.playoffs?.champion);
      await compare(s, 'the season over, Bo a week behind');
    } finally { s.dispose(); }
    // BACKLOG 82 (decided 2026-11-14): a playoff in the stage that ends at the merge is refused, so a week played as an ordinary
    // matchup is never rewritten into a final once the merge's results say it was the stage's last. The engine's check refuses the
    // spec (what the engine lab and Start a game send through) and the runtime won't open it; the pilot's own, in its last stage, plays.
    {
      const Spec = require(path.join(root, 'src/lib/game/game-spec')), bad = { ...pilot, stages: [{ ...pilot.stages[0], game: { ...H, span: { from: 1, to: { phase: 'merged' } } } }, pilot.stages[1]] };
      const problems = Spec.specProblems(bad, { ...Q.context, couch: 4, pool: 14 }), mine = problems.filter(p => p.at === 'stages[0].game.rank.playoffs');
      let opened = true; try { R.open(define({ pilot: bad }, { people: four, pool: 14, events: 6 })).dispose(); } catch { opened = false; }
      check("BACKLOG 82: a playoff in the stage that ends at the merge is refused by the engine's check (" + (mine[0]?.problem || 'no problem') + "), and the runtime won't open it", mine.length === 1 && !opened, problems);
      check('BACKLOG 82: the pilot itself (its playoff in its last stage) has no such problem', !Spec.specProblems(pilot, { ...Q.context, couch: 4, pool: 14 }).some(p => /rank\.playoffs/.test(p.at)));
    }
  },
};

(async () => {
  const names = which === 'all' ? Object.keys(CASES) : [which];
  try {
    for (const name of names) { if (!CASES[name]) throw Error('Unknown case ' + name); console.log('== ' + name); await CASES[name](); }
  } catch (e) { check('ran to the end', false, e.stack || e.message); }
  finally { await L.close().catch(() => {}); }
  const failed = results.filter(r => !r.ok).length;
  console.log(failed ? failed + ' FAILED of ' + results.length : 'ALL PASS (' + results.length + ')');
  process.exitCode = failed ? 1 : 0;
})();
