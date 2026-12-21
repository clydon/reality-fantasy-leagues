// Lane 5 of the game-type plan (docs/PLAN-game-types.md, "L5"): every predictions, bets and party base in Start a game's gallery
// runs in the explorer's shared runtime (core-runtime-51): the betting pool's split bets and ticket (the profile's `split`, `legs`
// and `pays`) and a trivia round on a world that carries the server's own facts (context.bank: runtime-data.cjs triviaRound, the
// round written after each aired episode). No app, browser or database.
const test = require('node:test'), assert = require('node:assert/strict');
const R = require('../tools/gameplay-bench/explorer/runtime.cjs');
const D = require('../tools/gameplay-bench/explorer/document.cjs');
const Q = require('./fixtures/gameplay-explorer/questions-input.json');
const raw = require('../src/lib/game/start-gallery/bases.json');
const BASES = Array.isArray(raw) ? raw : raw.bases || Object.values(raw);
const specOf = (id) => BASES.find((b) => b.id === id).spec;

const people = [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bo' }, { id: 'p3', name: 'Cy' }];
const open = (spec, { timing = 'own-pace', bank = true, completed = 2 } = {}) =>
  R.open(D.create({ seed: 11, world: { contexts: [{ id: 'show', kind: 'show', format: { id: 'survivor' }, bank, engine: { ...Q.context, couch: 3, pool: 12 } }], people },
    games: [{ id: 'g', contextId: 'show', timing, spec }],
    situation: { clock: '2099-01-10T12:00:00.000Z', marks: [] }, content: { completedEvents: completed, eventCount: completed + 2 } }));

test('every lane 5 base opens in the runtime', () => {
  for (const id of ['sheet', 'seasonpred', 'bootorder', 'calls', 'bingo', 'bank', 'parlay', 'double', 'pot', 'confidence', 'trivia', 'majority', 'objectives']) {
    const s = open(specOf(id));
    try { assert.ok(s.project('g', 'p1').game, id); } finally { s.dispose(); }
  }
  // Bingo then trivia is a game in stages, made live (the engine lab is its only door).
  const s = open(specOf('bingotrivia'), { timing: 'live-only' });
  s.dispose();
});

test('a world with the server facts carries a trivia round for the episode after each aired one, open until that episode airs', () => {
  const s = open(specOf('trivia'));
  try {
    const facts = s.snapshot().contexts.show.facts;
    for (const f of facts) {
      assert.ok(Array.isArray(f.data.trivia) && f.data.trivia.length >= 1, 'a round after every aired episode');
      for (const t of f.data.trivia) assert.ok(t.options.length === 4 && t.options.includes(t.answer), t.question);
    }
    assert.equal(facts[0].data.trivia[0].question, 'Who went home?');
    // Ep 2's round is the one written after Ep 1: answer it right (p1) and wrong (p2), as answered before Ep 2 aired.
    const round = facts[0].data.trivia;
    const q = s.project('g', 'p1').questions.find((x) => x.id === 'trivia');
    assert.ok(q, 'the trivia question shows');
    const no = s.apply({ type: 'answer', gameId: 'g', personId: 'p1', question: 'trivia', episode: 2, answer: Object.fromEntries(round.map((t) => [t.id, t.answer])) });
    assert.equal(no.status, 'rejected', 'Ep 2 has aired: its round is closed');
    // Ep 3's (written after Ep 2) is open: its options are the round's, and a right answer to each is taken.
    const next = facts[1].data.trivia;
    const yes = s.apply({ type: 'answer', gameId: 'g', personId: 'p1', question: 'trivia', episode: 3, answer: Object.fromEntries(next.map((t) => [t.id, t.answer])) });
    assert.equal(yes.status, 'accepted', yes.message);
    // Without a world bank the same question is a gap the profile names.
    assert.throws(() => open(specOf('trivia'), { bank: false }), /adapter|connected/i);
  } finally { s.dispose(); }
});

test("the betting pool's split bet and ticket are taken and checked as the server checks them", () => {
  const s = open(specOf('bank'));
  try {
    const qs = s.project('g', 'p1').questions;
    const boot = qs.find((x) => x.id === 'boot'), ticket = qs.find((x) => x.answer === 'ticket');
    assert.ok(boot && ticket, 'the pool asks who goes home and offers a ticket');
    const ep = boot.episode, [a, b, c] = boot.options.map((o) => o.id);
    const r = s.apply({ type: 'answer', gameId: 'g', personId: 'p1', question: 'boot', episode: ep, answer: { answer: [a, b], stake: 20 } });
    assert.equal(r.status, 'accepted', r.message);
    const three = s.apply({ type: 'answer', gameId: 'g', personId: 'p2', question: 'boot', episode: ep, answer: { answer: [a, b, c], stake: 30 } });
    assert.equal(three.status, 'rejected', 'a split bet takes two at most');
    // A ticket of two of the night's guesses at its own payout.
    const legs = ticket.ticket?.of ?? specOf('bank').ask.find((x) => x.answer === 'ticket').settle.of;
    const t = s.apply({ type: 'answer', gameId: 'g', personId: 'p1', question: ticket.id, episode: ep, answer: { legs: legs.slice(0, 2), stake: 10 } });
    assert.equal(t.status, 'accepted', t.message);
  } finally { s.dispose(); }
});
