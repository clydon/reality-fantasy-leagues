// Dev-only test bank: the glance mock's data (.impeccable/mocks/glance/data.js) from a glance-world.js world, so the mock draws the
// engine's real GameViews. It trims each game's view (for the viewer, a friend and whoever's behind) to what the mock reads: the
// table with everyone's plays and picks, the lineup or pick or questions, the hearts, matchups, weeks won, the cut, the cast with its
// photos (the app's public/photos), each castaway's points by episode, the game's sentence and rules, and each moment's points with
// how often it scored lately. Everyone's answers and each episode's boot come along for the comparison views, and the show's moments
// for each castaway an episode (the stats table and the castaway's sheet).
//
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real   (the world)
//   node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world.json .impeccable/mocks/glance/data.js
// Writes only the data file named (the mock folder is gitignored). Made-up first names only; never real people.
const fs = require('fs');
const [IN, OUT] = process.argv.slice(2);
const w = JSON.parse(fs.readFileSync(IN, 'utf8'));
const COLORS = { conor: '#8ea8ff', riley: '#ff9b71', jordan: '#5ccfe6', sam: '#c792ea', alex: '#f48fb1', morgan: '#d4b483' };
const photo = (p) => (p ? '../../../public' + p : null);
const pickRow = (r) => ({
  id: r.playerId, name: r.name, you: !!r.you, rank: r.rank, place: r.place, total: r.total, week: r.week ?? null,
  record: r.record ? { w: r.record.wins, l: r.record.losses, t: r.record.ties || 0, alive: r.record.alive } : null,
  team: r.team || [], last: r.last || [],
  picks: (r.picks || []).map((p) => ({ ep: p.episode, c: p.castawayId, ok: p.correct })),
  // Everyone's plays an episode (who they started, what each scored and why): the comparison views read them for anyone.
  weeks: (r.weeks || []).map((x) => ({ ep: x.episode, total: x.total, started: (x.started || []).map((s) => ({ id: s.id, pts: s.points, why: s.why || [] })) })),
});
function trim(view) {
  const g = view.game;
  return {
    through: g.through, over: g.over, from: g.from, players: g.players,
    table: g.table.map(pickRow), was: g.was || null,
    lineup: g.lineup ? { ep: g.lineup.episode, slots: g.lineup.slots, starters: g.lineup.starters || [], roster: g.lineup.roster || [], locked: g.lineup.locked, set: g.lineup.set } : null,
    pick: g.pick ? { ep: g.pick.episode, open: g.pick.open, pick: g.pick.pick, picks: g.pick.picks || [], each: g.pick.each, available: g.pick.available || [], blocked: (g.pick.blocked || []).map((b) => ({ id: b.id, ep: b.episode, why: b.reason })) } : null,
    coop: g.coop || null, matchups: g.matchups || null, weeksWon: g.weeksWon || null, bingo: g.bingo || null,
    twists: g.twists ? { pool: g.twists.pool, cut: g.twists.cut, out: g.twists.out || [], outAfter: g.twists.outAfter } : null,
    plays: { kind: g.plays?.kind, next: g.plays?.next || null, target: g.plays?.target ?? null, lives: g.plays?.lives || null },
    page: { main: g.page.main, rank: g.page.rank, facts: g.page.facts || {} },
    cast: g.cast.map((c) => ({ id: c.id, name: c.name, photo: photo(c.photo), tribe: c.tribe?.name || null, knocked: !!c.knocked, out: c.out ?? null, pts: c.points ?? null })),
    castPoints: g.castWeeks?.points || null,
    // How it works: the game's own sentences, and each moment's points as this game scored them (castWeeks.moments).
    sentence: g.sentence || null, rules: g.rules || [],
    // Each moment's points, and how often it happened in the last three episodes you've seen (the inline line leads with those).
    scoring: (() => { const m = g.castWeeks?.moments; const v = {}, recent = {}; const last = g.through; for (const eps of Object.values(m?.of || {})) (eps || []).forEach((ep, i) => { for (const [li, each, times] of ep || []) { v[m.labels[li]] = each; if (i + 1 > last - 3 && i + 1 <= last) recent[m.labels[li]] = (recent[m.labels[li]] || 0) + (times || 1); } }); return Object.entries(v).map(([label, pts]) => ({ label, pts, recent: recent[label] || 0 })).sort((x, y) => y.pts - x.pts); })(),
    questions: (view.questions || []).map((q) => ({ id: q.id, ask: q.ask, ep: q.episode, closed: q.closed, mine: q.mine, options: (q.options || []).map((o) => o.id ?? o) })),
  };
}
const out = {
  episodes: w.episodes, next: w.episodes + 1, airs: 'Wed 8:00 PM',
  people: w.people.map((p) => ({ id: p.id, name: p.name, color: COLORS[p.id] || '#aaa' })),
  marks: Object.fromEntries(w.marks.map((m) => [m.personId, m.through])),
  answers: w.answers || {}, boots: w.boots || {},
  games: Object.entries(w.games).map(([id, g]) => ({ id, name: g.name, spec: g.spec, views: Object.fromEntries(Object.entries(g.views).map(([pid, v]) => [pid, trim(v)])) })),
  // The show's moments for picking by the numbers (the stats table, a castaway's sheet): each castaway's moments an episode,
  // [label index, points as the lineup game scores them, how many], from the viewer's view (a count is the same in every game;
  // the mock cuts each list at the viewer's own mark).
  moments: (() => { const v = w.games.lineup?.views?.conor?.game?.castWeeks?.moments; return v ? { labels: v.labels, of: v.of } : null; })(),
};
fs.writeFileSync(OUT, 'window.WORLD = ' + JSON.stringify(out) + ';\n');
console.log('wrote', OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB', out.games.length, 'games');
