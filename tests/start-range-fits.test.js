// What Start a game's dial says when something isn't there (src/new/couch/start-range/fits.ts), against the engine's own reasons.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const fs = require("node:fs");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const { whyNot, notHere, untilAnnounced } = jiti("../src/new/couch/start-range/fits.ts");

const ENGINE = {
  "They aren’t in teams": "Nobody on the show is in a group (a tribe, a team): there's nothing to spread across",
  "No jury decides the winner": "A jury vote split needs a finale a jury decides",
  "They don’t vote each other out": "Nobody on this show is voted out by the others, so there's no vote for a bounty",
  "Nobody goes home or wins": "The show's results don't say who goes home or wins",
};

test("a kind the show can't have says why in plain words; one that's ours to build says nothing", () => {
  for (const [said, why] of Object.entries(ENGINE)) assert.equal(whyNot(why), said);
  assert.equal(whyNot("The show's results don't say who goes home, so nothing says who voted someone out"), "Nobody goes home or wins");
  for (const x of ["There's nowhere to choose who you keep yet", "Coming: C8", "Needs its own setup", null]) assert.equal(whyNot(x), null);
});

test("those are still the engine's own words", () => {
  const dir = path.join(__dirname, "../src/lib/game/game-spec");
  const all = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n").replace(/\\'/g, "'");
  for (const part of ["there's nothing to spread across", "needs a finale a jury decides", "is voted out by the others", "say who goes home"]) assert.ok(all.includes(part), part);
});

test("kinds with one reason stand together", () => {
  const [jury, out] = [ENGINE["No jury decides the winner"], ENGINE["Nobody goes home or wins"]];
  assert.deepEqual(notHere([{ name: "Rank them", why: out }, { name: "The final vote", why: jury }, { name: "Seal it", why: out }, { name: "Keepers", why: "nowhere yet" }]), [
    { why: "No jury decides the winner", names: ["The final vote"] },
    { why: "Nobody goes home or wins", names: ["Rank them", "Seal it"] },
  ]);
});

test("nobody announced: each kind says what waits", () => {
  assert.equal(untilAnnounced("draft", "queens"), "The queens haven’t been announced yet. Start it now, and draft your team once they are.");
  assert.match(untilAnnounced("draft", "queens", { dealt: true }), /and you’re each dealt yours once they are\.$/);
  assert.match(untilAnnounced("pick", "queens"), /first pick once they are\.$/);
  assert.match(untilAnnounced("questions", "queens"), /Start it now\. Questions about them wait/);
  assert.doesNotMatch(untilAnnounced("questions", "queens", { first: { kind: "question" } }), /Start it now/);
});
