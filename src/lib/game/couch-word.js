// The couch's word on a season game's own question or own moment (docs/PLAN-create-a-game.md B0, decision 4: "who settles it:
// research, the box score, or the couch"; the user's rules of 2026-12-07). What one of the couch says happened is this game's own:
// research never asks it and no other couch sees it. The first one who says it is taken as said, at once; anyone can dispute it
// within 24 hours of that (by saying something else), and then the latest confirmed answer stands, an answer being confirmed once
// two of the couch have said it. A dispute nobody confirms within 24 hours of it doesn't count (void, the engine's usual safe
// fallback: the user's rule leaves an unconfirmed dispute open, and this gives it the same day). Alone (a game for one), your own
// word stands as you say it.
//
//   wordOf(says, o)  says: [{ by, answer, at }] (at: ms) for one thing about one episode, in any order; o: { alone, now }
//                    -> { state: 'none' }             nobody has said
//                     | { state: 'said', answer, until }   taken as said; open to a dispute until `until` (ms)
//                     | { state: 'final', answer }    no dispute in time, confirmed after one, or alone
//                     | { state: 'disputed', answers, until } two or more said, none confirmed yet; open until `until`
//                     | { state: 'void' }             disputed, and nobody confirmed one within 24 hours of the dispute
//   DISPUTE_HOURS    24
//
// Pure CommonJS, like the engine: the grader's facts, the server and the screens read the same rule.

const DISPUTE_HOURS = 24;
const HOUR = 3600 * 1000;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function wordOf(says, o = {}) {
  const list = (Array.isArray(says) ? says : []).filter((s) => s && s.by && s.answer !== undefined && Number.isFinite(s.at)).sort((a, b) => a.at - b.at);
  if (!list.length) return { state: 'none' };
  const first = list[0];
  if (o.alone) {
    // Alone: your latest word stands.
    return { state: 'final', answer: list[list.length - 1].answer };
  }
  const until = first.at + DISPUTE_HOURS * HOUR;
  // A dispute is something else said within the window; anything said after an undisputed window closed changes nothing.
  const disputed = list.some((s) => s.at <= until && !same(s.answer, first.answer));
  if (!disputed) {
    const now = Number.isFinite(o.now) ? o.now : Date.now();
    return now > until ? { state: 'final', answer: first.answer } : { state: 'said', answer: first.answer, until };
  }
  // Disputed: the latest confirmed answer (said by two of you; its second saying is when it was confirmed) stands.
  const byAnswer = new Map();
  let latest = null;
  for (const s of list) {
    const key = JSON.stringify(s.answer);
    const who = byAnswer.get(key) || new Set();
    if (!who.has(s.by)) {
      who.add(s.by);
      byAnswer.set(key, who);
      if (who.size >= 2) latest = s;
    }
  }
  if (latest) return { state: 'final', answer: latest.answer };
  const now = Number.isFinite(o.now) ? o.now : Date.now();
  const dispute = list.find((s) => s.at <= until && !same(s.answer, first.answer));
  const open = dispute.at + DISPUTE_HOURS * HOUR;
  if (now > open) return { state: 'void' };
  const answers = [];
  for (const s of list) if (!answers.some((a) => same(a, s.answer))) answers.push(s.answer);
  return { state: 'disputed', answers, until: open };
}

module.exports = { wordOf, DISPUTE_HOURS };
