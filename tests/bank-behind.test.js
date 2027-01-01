// Behind on a bank with bonus bets (lane 5's choice 5; the main session's release-1 item, 2026-12-20: "Make the bet route refuse a bank
// stake from someone behind, saying it in the page's own words"): while a bet of the episode waits on one you haven't seen, a stake
// comes from your bonus bets only (answers.ts bankBehindProblem, read by answerQuestions). Pure. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { bankBehindProblem } = jiti("../src/lib/server/answers.ts");

const base = { bonus: 100, stake: 50, bonusRoom: 100, waitOn: 5, ticket: false };

test("behind: a stake within the bonus bets stands; past them it's refused in the page's words", () => {
  assert.equal(bankBehindProblem(base), null);
  assert.equal(bankBehindProblem({ ...base, stake: 100 }), null, "all the bonus bets");
  assert.equal(bankBehindProblem({ ...base, stake: 150 }), "Only your free chips until you've seen Ep 5: your bank waits");
  assert.equal(bankBehindProblem({ ...base, stake: 60, bonusRoom: 40 }), "Only your free chips until you've seen Ep 5: your bank waits", "the rest of the bonus bets placed elsewhere");
});

test("caught up, a bank without bonus bets, or a ticket: the bank's own limits only", () => {
  assert.equal(bankBehindProblem({ ...base, stake: 400, waitOn: null }), null);
  assert.equal(bankBehindProblem({ ...base, stake: 400, bonus: 0 }), null);
  assert.equal(bankBehindProblem({ ...base, stake: 400, ticket: true }), null);
});
