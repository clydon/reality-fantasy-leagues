// Dev-only test bank: the glance mock's data (.impeccable/mocks/glance/data.js) from a glance-world.js world, so the mock draws the
// engine's real GameViews. It trims each game's view (for the viewer, a friend and whoever's behind) to what the mock reads: the
// table with everyone's plays and picks, the lineup or pick or questions, the hearts, matchups, weeks won, the cut, the cast with its
// photos (the app's public/photos), each castaway's points by episode, the game's sentence and rules, and each moment's points with
// how often it scored lately. Everyone's answers and each episode's boot come along for the comparison views, and the show's moments
// for each castaway an episode (the stats table and the castaway's sheet).
//
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real   (the world)
//   node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world.json .impeccable/mocks/glance/data.js
// A lifecycle world (glance-world.js --state) goes to its own file, which the mock loads for its state-<moment> frames:
//   node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world-waivers.json .impeccable/mocks/glance/data-waivers.js
// and carries its moment: `draft` (production's draftView at each moment), `waivers` (each moment's views and waiverWeek), and each
// view's season-long answers once settled (`decided`: what everyone said and the verdict, for Final's best call).
// Writes only the data file named (the mock folder is gitignored). Made-up first names only; never real people.
const fs = require('fs');
const [IN, OUT] = process.argv.slice(2);
const w = JSON.parse(fs.readFileSync(IN, 'utf8'));
const COLORS = { conor: '#8ea8ff', riley: '#ff9b71', jordan: '#5ccfe6', sam: '#c792ea', alex: '#f48fb1', morgan: '#d4b483', ada: '#9ccc65', max: '#90a4ae' }; // (ada, max: computer players, --state=bots)
const photo = (p) => (p ? '../../../public' + p : null);
const pickRow = (r) => ({
  id: r.playerId, name: r.name, you: !!r.you, rank: r.rank, place: r.place, total: r.total, week: r.week ?? null, bot: !!r.bot || (w.bots || []).includes(r.playerId),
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
    twists: g.twists ? { pool: g.twists.pool, cut: g.twists.cut, out: g.twists.out || [], outAfter: g.twists.outAfter, captain: g.twists.captain || null, times: g.twists.times || null, slots: g.twists.slots || null, offered: g.twists.offered || null, bounty: g.twists.bounty || null } : null,
    // Round 2: the top scorer's twist as its route gives it (who chooses the next, what was played), the bot's line, a stage's span.
    twist: view.twist ? { next: view.twist.next, played: view.twist.played || [], of: view.twist.twist?.of || [] } : null,
    bot: g.bot || null, to: g.to ?? null, stageOf: g.stageOf ?? null,
    // Round 3: a secret role as its route gives it to this person (theirs only, never anyone else's before the reveal).
    roles: view.roles ? { dealt: view.roles.dealt, mine: view.roles.mine, revealed: view.roles.revealed } : null,
    plays: { kind: g.plays?.kind, next: g.plays?.next || null, target: g.plays?.target ?? null, lives: g.plays?.lives || null },
    page: { main: g.page.main, rank: g.page.rank, facts: g.page.facts || {}, stages: g.page.stages || null },
    cast: g.cast.map((c) => ({ id: c.id, name: c.name, photo: photo(c.photo), tribe: c.tribe?.name || null, knocked: !!c.knocked, out: c.out ?? null, pts: c.points ?? null })),
    castPoints: g.castWeeks?.points || null,
    // How it works: the game's own sentences, and each moment's points as this game scored them (castWeeks.moments).
    sentence: g.sentence || null, rules: g.rules || [],
    // Each moment's points, and how often it happened in the last three episodes you've seen (the inline line leads with those).
    scoring: (() => { const m = g.castWeeks?.moments; const v = {}, recent = {}; const last = g.through; for (const eps of Object.values(m?.of || {})) (eps || []).forEach((ep, i) => { for (const [li, each, times] of ep || []) { v[m.labels[li]] = each; if (i + 1 > last - 3 && i + 1 <= last) recent[m.labels[li]] = (recent[m.labels[li]] || 0) + (times || 1); } }); return Object.entries(v).map(([label, pts]) => ({ label, pts, recent: recent[label] || 0 })).sort((x, y) => y.pts - x.pts); })(),
    questions: (view.questions || []).map((q) => ({ id: q.id, ask: q.ask, ep: q.episode, closed: q.closed, mine: q.mine, pick: q.pick || 1, wager: q.wager ?? null, stakeMost: q.stakeMost ?? null, options: (q.options || []).map((o) => o.id ?? o) })),
    // A game's season-long answers once they've settled (asked once: episode 0), with their verdicts: Final's best call.
    // (and, in a game with stakes, every episode's: what each answer paid, the stake in it.)
    decided: (view.decided || []).filter((d) => d.episode === 0 || (view.questions || []).some((q) => q.wager != null) || (view.questions || []).length > 1).map((d) => ({ id: d.playerId, q: d.question, ep: d.episode, answer: d.answer, right: d.verdict?.right ?? null, pts: d.points })),
    rank: g.page.rank, sheet: g.sheet || null,
  };
}
// The draft room's read (draft-view.ts DraftGame) as the mock draws it: the order, the picks, the clock, the pool, your queue.
const face = (f) => ({ id: f.id, name: f.name, photo: photo(f.photo), tribe: f.tribe?.name ?? null, points: f.points, left: !!f.left, out: f.out ?? null, tag: f.tag ?? null });
const draftOf = (d) => d && ({
  kind: d.kind, phase: d.phase, size: d.size, you: d.you, seats: d.seats.map((x) => ({ id: x.playerId, name: x.name, you: x.you })),
  turns: d.turns, picks: d.picks.map((x) => ({ n: x.n, round: x.round, inRound: x.inRound, id: x.playerId, c: x.castawayId })), made: d.made,
  clock: d.clock && { id: d.clock.playerId, n: d.clock.n, round: d.clock.round }, owners: d.owners, teams: d.teams, queue: d.queue, locked: d.locked, mine: d.mine,
  cast: d.cast.map(face),
});
// A waiver week (waiver-view.ts WaiverWeek): who you replace, the free agents, your claim's choices, the order, the run.
const weekOf = (k) => k && ({
  stage: k.stage, period: k.period && { episode: k.period.episode, swaps: k.period.swaps, due: k.period.due, until: k.period.until }, replace: k.replace, outIds: k.outIds, nobodyFree: k.nobodyFree,
  swapsAllowed: k.swapsAllowed, swapsLeft: k.swapsLeft, team: k.team.map(face), free: k.free.map(face), spots: k.spots, order: k.order.map((o) => ({ id: o.playerId, name: o.name, you: o.you, points: o.points })),
  orderBy: k.orderBy, fallback: k.fallback, freeAgency: k.freeAgency, how: { out: k.how.out, swap: k.how.swap, order: k.how.order },
  run: k.run && { episode: k.run.episode, at: k.run.at, moves: k.run.moves.map((m) => ({ id: m.playerId, name: m.name, you: m.you, kind: m.kind, add: m.add && face(m.add), drop: m.drop && face(m.drop), outcome: m.outcome, choice: m.choice, why: m.why })) },
});
const out = {
  episodes: w.episodes, next: w.episodes + 1, airs: 'Wed 8:00 PM',
  people: w.people.map((p) => ({ id: p.id, name: p.name, color: COLORS[p.id] || '#aaa' })),
  marks: Object.fromEntries(w.marks.map((m) => [m.personId, m.through])),
  answers: w.answers || {}, boots: w.boots || {},
  games: Object.entries(w.games).map(([id, g]) => ({ id, name: g.name, spec: g.spec, views: Object.fromEntries(Object.entries(g.views).map(([pid, v]) => [pid, trim(v)])) })),
  // The show's moments for picking by the numbers (the stats table, a castaway's sheet): each castaway's moments an episode,
  // [label index, points as the lineup game scores them, how many], from the viewer's view (a count is the same in every game;
  // the mock cuts each list at the viewer's own mark).
  moments: (() => { const v = (w.games.lineup || Object.values(w.games)[0])?.views?.conor?.game?.castWeeks?.moments; return v ? { labels: v.labels, of: v.of } : null; })(),
  // A lifecycle world's moment (glance-world.js --state).
  season: w.season ?? null, state: w.state ?? null, bots: w.bots || [], botCalls: w.botCalls || null,
  ...(w.draft ? { draft: { snake: { early: draftOf(w.draft.snake.early), up: draftOf(w.draft.snake.up) }, blind: { open: draftOf(w.draft.blind.open), locked: draftOf(w.draft.blind.locked), size: w.draft.blind.size } } } : {}),
  ...(w.waivers ? { waivers: Object.fromEntries(Object.entries(w.waivers).map(([m, x]) => [m, { views: Object.fromEntries(Object.entries(x.views).map(([pid, v]) => [pid, trim(v)])), weeks: Object.fromEntries(Object.entries(x.weeks).map(([pid, k]) => [pid, weekOf(k)])) }])) } : {}),
};
fs.writeFileSync(OUT, 'window.WORLD = ' + JSON.stringify(out) + ';\n');
console.log('wrote', OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB', out.games.length, 'games');
