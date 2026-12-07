// The couch's word on a season game's own question (docs/PLAN-create-a-game.md B0, decision 4: "who settles it: research, the box
// score, or the couch"). The user, 2026-12-07: one rule for the couch's word everywhere, the one its own moments already settle by
// (src/lib/game/couch-answers.ts settleCouchMoment, Make it ours): whoever runs the game settles it alone, their newest answer
// the result; otherwise an answer two or more of you give stands (the one most of you gave; a number tied, the lower, as a moment's
// count is), and one answer alone waits for a second. A question has one answer, so two answers tied on votes wait for whoever runs
// the game (a moment never meets this: several names can be in at once). Alone, you run it, so your word stands. It's the game's
// own: research never asks it and no other couch sees it.
//
//   wordOf(says, o)  says: [{ by, answer, at }] (by: the account; at: ms), each person's newest answer, for one question about one
//                    episode; o: { runners: the accounts that run the game }
//                    -> { state: 'none' }                       nobody has said
//                     | { state: 'final', answer, by }          by: 'runner' | 'agreed'
//                     | { state: 'waiting', answers }           said, not settled: each answer and how many gave it
//
// Pure CommonJS, like the engine: the grader's facts, the server and the screens read the same rule.

const key = (a) => JSON.stringify(a);

function wordOf(says, o = {}) {
  // Each person's newest answer.
  const newest = new Map();
  for (const s of Array.isArray(says) ? says : []) {
    if (!s || !s.by || s.answer === undefined || !Number.isFinite(s.at)) continue;
    const was = newest.get(s.by);
    if (!was || s.at >= was.at) newest.set(s.by, s);
  }
  const list = [...newest.values()];
  if (!list.length) return { state: 'none' };
  const runners = new Set(o.runners || []);
  const runner = list.filter((s) => runners.has(s.by)).sort((a, b) => b.at - a.at)[0];
  if (runner) return { state: 'final', answer: runner.answer, by: 'runner' };
  const votes = new Map();
  for (const s of list) {
    const k = key(s.answer);
    const v = votes.get(k) || { answer: s.answer, votes: 0 };
    v.votes++;
    votes.set(k, v);
  }
  const answers = [...votes.values()].sort((a, b) => b.votes - a.votes);
  const top = answers[0];
  if (top.votes >= 2) {
    const tied = answers.filter((a) => a.votes === top.votes);
    if (tied.length === 1) return { state: 'final', answer: top.answer, by: 'agreed' };
    if (tied.every((a) => typeof a.answer === 'number')) return { state: 'final', answer: Math.min(...tied.map((a) => a.answer)), by: 'agreed' };
  }
  return { state: 'waiting', answers: answers.map((a) => ({ answer: a.answer, votes: a.votes })) };
}

module.exports = { wordOf };
