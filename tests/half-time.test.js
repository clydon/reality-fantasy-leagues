// Half-time's trivia in a party's room, by itself (docs/design-round/halftime-trivia.md): what's asked (src/play/room/trivia.ts dealt) and whose crown it is
// (half.ts), on numbers made up here. Who may start it is tests/rooms.test.js's, and whole nights with it tests/rooms-night.test.js's.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dealt, written } = jiti("../src/play/room/trivia.ts");
const { Half, halfOf, still } = jiti("../src/play/room/half.ts");
const { HALF } = jiti("../rooms/src/protocol.ts");

const NAMES = [["Al Stone", "Bo Rivers", "Cy Banks", "Di Woods", "Ed Hill"], ["Ty Quill", "Ben Marsh", "Cal Reyes", "Dan Oak", "Eli Frost"]];
/** Five a side, each a step behind the one before: `n` by stat. */
const pool = [0, 1].flatMap((side) => NAMES[side].map((name, i) => ({ id: `${side + 1}0${i}`, name, side, n: { receptions: 60 - i * 4 - side, receivingYards: 800 - i * 40 - side * 7, receivingYardsAfterCatch: 300 - i * 10 - side * 3, rushingYards: 500 - i * 30 - side * 5, rushingAttempts: 100 - i * 5 - side } })));
const stats = (ids) => ids.map((id) => id.split(":"));

test("what half-time asks: never something the first half has turned round, or made level", () => {
  const [stone, quill] = [pool[0].id, pool[5].id];
  const asked = (stat, id, line) => dealt(pool.filter((p) => [stone, quill].includes(p.id)).map((p) => ({ ...p, n: { [stat]: p.n[stat] } })), "KQRM", 10, { today: { [id]: line } }).length === 1;
  assert.ok(asked("receptions", stone, {}), "60 to 59, before today");
  assert.ok(asked("receptions", stone, { REC: 3 }), "and it's 63 to 59 now: still Stone's");
  for (const REC of [1, 4]) assert.ok(!asked("receptions", quill, { REC }), `Quill has caught ${REC} since`);
  // What a catch was run on for isn't in the plays: no more than all of it was. (300 to 297.)
  assert.ok(!asked("receivingYardsAfterCatch", quill, { RECYDS: 12 }));
  assert.ok(asked("receivingYardsAfterCatch", quill, { RECYDS: 2 }));
  // As it was before today, in so many words.
  assert.match(written(`receptions:${stone}:${quill}`, pool, true).ask, /^Who had more catches this season, before today\?$/);
  assert.match(written(`receptions:${stone}:${quill}`, pool).ask, /^Who has more catches this season\?$/);
  // Two of a name on a team are told apart, "Jr." or not, as the game's own questions tell them.
  const jr = [...pool, { id: "109", name: "Gus Stone Jr.", side: 0, n: { sacks: 4 } }];
  assert.deepEqual(written(`receptions:${stone}:${quill}`, jr).answers.map((x) => x.label), ["A. Stone", "Quill"]);
});

test("...about whoever's been in the game first, nobody's number twice, nothing that's been asked, and never the two there's a question with points on between", () => {
  const today = Object.fromEntries(["100", "101", "102", "200", "201", "202"].map((id) => [id, { SNAPS: 1 }]));
  const [stone, quill] = [pool[0].id, pool[5].id];
  const ids = dealt(pool, "KQRM", 10, { today, apart: [[quill, stone], ["100"], []] });
  assert.equal(ids.length, 10);
  assert.ok(stats(ids).slice(0, 6).every(([, a, b]) => today[a] && today[b]), "Oak and Frost can wait");
  assert.ok(!stats(ids).some(([, a, b]) => a === stone && b === quill), "one of those costs something, and this doesn't");
  const shown = stats(ids).flatMap(([s, a, b]) => [`${s}:${a}`, `${s}:${b}`]);
  assert.equal(new Set(shown).size, shown.length, "61 on the screen is half the answer to the next one");
  const more = dealt(pool, "KQRM", 10, { today, not: ids, told: ids });
  assert.ok(more.length > 3 && !more.some((id) => ids.includes(id)));
  assert.ok(stats(more).slice(0, 2).flatMap(([s, a, b]) => [`${s}:${a}`, `${s}:${b}`]).every((x) => !shown.includes(x)), "nor in another round, while there's something else");
  assert.deepEqual(dealt(pool, "KQRM", 10, { today }), dealt(pool, "KQRM", 10, { today }), "the same for the same letters, on every phone");
  // The lobby's, as they always were, but for a number twice.
  const lobby = stats(dealt(pool, "KQRM", 8)).flatMap(([s, a, b]) => [`${s}:${a}`, `${s}:${b}`]);
  assert.equal(new Set(lobby).size, lobby.length);
});

// ---- whose crown it is ----

const T0 = 1_800_000_000_000;
const IDS = Object.keys(pool[0].n).flatMap((stat) => pool.slice(0, 5).flatMap((a) => pool.slice(5).map((b) => `${stat}:${a.id}:${b.id}`))).filter((id) => written(id, pool));
const right = (k) => written(IDS[k], pool).right;
/** Everybody's answers, by who's right how often (their first so many). */
const said = (from, n, knows) => Object.fromEntries(Array.from({ length: n }, (_, i) => [from + i, Object.entries(knows).map(([id, x], j) => [id, i < x ? right(from + i) : 1 - right(from + i), 2_000 + j * 100])]));
/** A room's trivia: the lobby's five, then rounds of so many at half-time, each question twenty seconds after the last. */
function quizOf(lobby, ...rounds) {
  const q = { ids: IDS, k: 4, t: 0, closes: 0, shut: T0 - 3_600_000, in: [], said: said(0, 5, lobby), rounds: [], at: {} };
  for (const { t, n, knows, over = true } of rounds) {
    const k = q.k + 1;
    for (let i = 0; i < n; i++) q.at[k + i] = t + HALF.title + i * 20_000;
    Object.assign(q.said, said(k, n, knows));
    q.k += n;
    q.shut = q.at[q.k] + 5_000;
    q.rounds.push({ k, of: 10, t, ...(over && { over: q.shut + HALF.closed + HALF.told }) });
  }
  return q;
}
const H = { id: "h", from: T0, to: Infinity, kick: null };
const MIN = 60_000;
const now = (quiz, at, o = {}) => new Half().now({ quiz, pool, h: H, out: [], at, on: true, more: 10, kickedAt: 0, tap: null, ...o });

test("the crown's the lobby's best till a round's over, then whoever has had the most right over all of half-time", () => {
  const q = quizOf({ a: 5, b: 2 }, { t: T0 + MIN, n: 10, knows: { a: 4, b: 9, c: 8 } }, { t: T0 + 7 * MIN, n: 10, knows: { a: 2, b: 5, c: 9 } });
  const first = q.rounds[0].over;
  assert.deepEqual(now(q, T0 - MIN, { h: null }).crowns, ["a"]);
  // (Both rounds are in this list already: what a phone makes of a moment before the second's over is the first alone.)
  assert.deepEqual(now(q, first - 1).crowns, ["a"], "still, through all of it");
  const mid = now(q, first + 20_000);
  assert.deepEqual([mid.crowns, mid.line.right, mid.line.of, mid.line.rounds], [["b"], 9, 10, 1]);
  const end = now(q, q.rounds[1].over + 1_000);
  assert.deepEqual([end.crowns, end.card.phase, end.card.kept, end.line.right, end.line.of, end.line.rounds], [["c"], "crown", false, 17, 20, 2], "8 and 9, over 9 and 5");
  assert.equal(end.on, true);
  const after = now(q, q.rounds[1].over + HALF.crown + 1_000);
  assert.deepEqual([after.on, after.card, after.row], [false, null, { crowns: ["c"], alone: null, more: 10, want: [], needs: 2 }]);
  // Too late in it to be worth another, or nothing left to ask.
  assert.equal(now(q, T0 + 12.6 * MIN).row, null);
  assert.equal(now(q, q.rounds[1].over + HALF.crown + 1_000, { more: 0 }).row, null);
});

test("nobody with three right leaves the crown where it was; nor does anybody wear one who's been taken out, or for what opened after the kick-off", () => {
  const few = quizOf({ a: 5 }, { t: T0 + MIN, n: 10, knows: { a: 1, b: 2 } });
  const x = now(few, few.rounds[0].over + 1_000);
  assert.deepEqual([x.crowns, x.card, x.line, x.row.crowns], [["a"], null, null, ["a"]], "and there's no card to say so");
  const q = quizOf({ a: 5 }, { t: T0 + MIN, n: 10, knows: { b: 9, c: 7 } });
  assert.deepEqual(now(q, q.rounds[0].over + 1_000, { out: ["b"] }).crowns, ["c"]);
  assert.deepEqual(now(q, q.rounds[0].over + 1_000, { out: ["a", "b", "c"] }).crowns, []);
  // Four of the ten had opened as they kicked off, and three more before anybody's phone knew.
  const to = q.at[q.rounds[0].k + 4] - 1;
  const cut = quizOf({ a: 5 }, { t: T0 + MIN, n: 7, knows: { b: 3, c: 7 }, over: false });
  cut.said[cut.rounds[0].k + 3] = [["b", right(cut.rounds[0].k + 3), 900], ["c", 1 - right(cut.rounds[0].k + 3), 900]];
  const still50 = now(cut, to + 30_000, { h: { ...H, to } });
  assert.equal(still50.crowns[0], "a", "it's still half-time there, and still being played for");
  const done = now(cut, to + 60_000, { h: { ...H, to, kick: "k" }, kickedAt: to + 50_000 });
  assert.deepEqual([done.card, done.row, done.on, done.crowns, done.line.right, done.line.of, done.line.t], [null, null, false, ["b"], 4, 4, to + 50_000], "four of four; the other three are nobody's");
  // Called, and kicked off before anybody had tapped a thing: as if it hadn't been.
  const none = quizOf({ a: 5 }, { t: T0 + MIN, n: 10, knows: { b: 9, c: 1 } }, { t: T0 + 12 * MIN, n: 0, knows: {}, over: false });
  assert.equal(now(none, T0 + 15 * MIN, { h: { ...H, to: T0 + 12 * MIN + 1_000, kick: "k" }, kickedAt: T0 + 13 * MIN }).line.rounds, 1);
});

test("nobody wins the crown off nobody: it takes two who've answered something, and whoever's played by themselves is told so", () => {
  const round = { t: T0 + MIN, n: 10, knows: { b: 9 } };
  const solo = quizOf({ a: 5 }, round);
  const end = solo.rounds[0].over + 1_000;
  const x = now(solo, end);
  assert.deepEqual([x.crowns, x.card, x.line, x.row.alone.id, x.row.alone.right], [["a"], null, null, "b", 9], "it stays where it was");
  // One answer's enough, and a wrong one; whoever gave it can have been taken out since.
  const one = structuredClone(solo);
  const k = one.rounds[0].k + 2;
  one.said[k].push(["c", 1 - right(k), 900]);
  for (const out of [[], ["c"]]) assert.deepEqual(((y) => [y.crowns, y.card.phase, y.line.right])(now(one, end, { out })), [["b"], "crown", 9]);
  // On their own head already: nothing to say.
  assert.deepEqual(((y) => [y.crowns, y.row.alone])(now(quizOf({ b: 5 }, round), end)), [["b"], null]);
  // Ten more: the lobby's best isn't said to have had nine; and with somebody else in it, all twenty count.
  const more = now(quizOf({ a: 5 }, round, { t: T0 + 7 * MIN, n: 0, knows: {}, over: false }), T0 + 7 * MIN + 1_000).card;
  assert.deepEqual([more.phase, more.again, more.had, more.right], ["title", true, ["a"], null]);
  const both = quizOf({ a: 5 }, round, { t: T0 + 7 * MIN, n: 10, knows: { b: 2, c: 5 } });
  assert.deepEqual(((y) => [y.crowns, y.line.right, y.line.of])(now(both, both.rounds[1].over + 1_000)), [["b"], 11, 20]);
});

test("half-time by the plays: a half that ended on a review is stamped a minute and a half late, and the round called before then is still its own", () => {
  const plays = [["1", 2, "rush", 0], ["2", 2, "end-of-half", 90], ["3", 3, "kickoff", 860], ["4", 3, "rush", 900]].map(([id, period, kind, s]) => ({ id, period, kind, at: new Date(T0 + s * 1000).toISOString() }));
  assert.equal(halfOf(plays.slice(0, 1)), null);
  assert.deepEqual(halfOf(plays.slice(0, 2)), { id: "2", from: T0 + 90_000, to: Infinity, kick: null });
  assert.deepEqual(halfOf(plays), { id: "2", from: T0 + 90_000, to: T0 + 860_000, kick: "3" });
  const h = halfOf(plays.slice(0, 2));
  const q = quizOf({}, { t: T0 + 50_000, n: 10, knows: { b: 9, c: 1 } });
  assert.deepEqual(now(q, q.rounds[0].over + 1_000, { h }).crowns, ["b"]);
  const early = quizOf({}, { t: T0 - 5 * MIN, n: 10, knows: { b: 9, c: 1 } });
  assert.deepEqual(now(early, T0 + 5 * MIN, { h }), { on: false, card: null, row: null, line: null, crowns: [] }, "one two of them started in the middle of a drive is nobody's");
  assert.deepEqual([-1, 0, 11 * MIN - 1, 11 * MIN].map((ms) => still(h, h.from + ms)), [false, true, true, false]);
  assert.equal(still(null, T0), false);
});

test("a question goes as its room says: out, everyone's answers, which it was, and then nothing till the next", () => {
  const q = quizOf({}, { t: T0 + MIN, n: 3, knows: { b: 3, c: 1 }, over: false });
  const [k, shut] = [q.k, q.shut];
  const open = { ...q, shut: undefined, closes: q.at[k] + HALF.ask, in: ["b"], said: Object.fromEntries(Object.entries(q.said).filter(([x]) => Number(x) !== k)) };
  const a = now(open, q.at[k] + 4_000, { tap: { k, a: 1 } }).card;
  assert.deepEqual([a.phase, a.n, a.of, a.mine, a.in, a.said, a.shut, a.left, a.table[0].id], ["ask", 3, 10, 1, ["b"], [], false, 11_000, "b"], "never what anybody's said");
  assert.equal(now(open, q.at[k] + HALF.ask + 100).card.shut, true, "its time's up, whatever the room's still to say");
  assert.equal(now(open, q.at[k] + HALF.ask + 10_000).card, null, "and a room that's gone quiet doesn't leave it there");
  const phase = (ms) => now(q, shut + ms).card?.phase ?? null;
  assert.deepEqual([0, HALF.closed - 1, HALF.closed, HALF.closed + HALF.told - 1, HALF.closed + HALF.told].map(phase), ["closed", "closed", "told", "told", null]);
  assert.equal(now(q, shut + HALF.closed + HALF.told + 1_000).on, true, "the quiet between them's still the round");
  // Nobody answered: there's nobody's answer to show.
  assert.equal(now({ ...q, said: { ...q.said, [k]: [] } }, shut + 10).card.phase, "told");
  // The second half's kicked off, and this television hasn't got there: what was up is told all the same, and one that's opened since would count for
  // nobody, so it isn't asked.
  const kicked = (to) => now(q, shut + HALF.closed + 10, { h: { ...H, to } }).card?.phase ?? null;
  assert.deepEqual([kicked(q.at[k] + 1), kicked(q.at[k] - 1)], ["told", null]);
  const none = now(open, q.at[k] + 4_000, { h: { ...H, to: q.at[k] - 1 } });
  assert.deepEqual([none.card, none.on, none.row], [null, true, null]);
  // (But for one that was up before anybody's phone had heard: it isn't gone from in front of whoever's just tapped it.)
  const one = new Half();
  const at = (z, t, to) => one.now({ quiz: z, pool, h: { ...H, to }, out: [], at: t, on: true, more: 10, kickedAt: 0, tap: null }).card?.phase ?? null;
  assert.deepEqual([at(open, q.at[k] + 4_000, Infinity), at(q, shut + HALF.closed + 10, q.at[k] - 1)], ["ask", "told"]);
  assert.equal(at({ ...open, k: k + 1, at: { ...q.at, [k + 1]: shut + 20_000 } }, shut + 21_000, q.at[k] - 1), null, "and then no more");
  // Off, or no line to the room: nothing up, and the crown where it was.
  const off = now(q, shut + 10, { on: false });
  assert.deepEqual([off.card, off.on], [null, false]);
});
