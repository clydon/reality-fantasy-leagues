// Who's told about a show, and how that's said to whoever's telling (src/lib/who-hears.ts; note 1145). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { whoIsTold, tells, doneAndTells } = jiti("../src/lib/who-hears.ts");

const on = (userId, o = {}) => ({ userId, name: userId[0].toUpperCase() + userId.slice(1), follows: true, plays: false, shown: true, seen: 8, ...o });
const names = (t) => t.named.map((p) => p.name);

test("only those who follow the show, or play a game on it, are told: being on the couch isn't enough", () => {
  const t = whoIsTold([on("sam"), on("alex", { follows: false, plays: true }), on("rose", { follows: false })], null);
  assert.deepEqual(t.userIds, ["sam", "alex"]);
  assert.deepEqual(names(t), ["Sam", "Alex"]);
});

test("about an episode, nobody behind it is told, whether they follow it or play", () => {
  // A call on Episode 9: for whoever's up to it (Episode 8 seen).
  const couch = [on("sam"), on("alex", { seen: 7 }), on("rose", { seen: 9 }), on("mo", { follows: false, plays: true, seen: 0 })];
  assert.deepEqual(whoIsTold(couch, 8).userIds, ["sam", "rose"]);
  // What happened in Episode 9: whoever has seen it.
  assert.deepEqual(whoIsTold(couch, 9).userIds, ["rose"]);
  assert.deepEqual(whoIsTold(couch, null).userIds, ["sam", "alex", "rose", "mo"], "about no episode: how far they are doesn't come into it");
});

test("somebody who keeps the show, or where they are, to themselves is told and never named", () => {
  const t = whoIsTold([on("sam", { shown: false }), on("rose")], 8);
  assert.deepEqual(t.userIds, ["sam", "rose"]);
  assert.deepEqual(names(t), ["Rose"]);
  // Playing here is there for all to see; that they've seen Episode 8 isn't.
  const player = [on("sam", { shown: false, plays: true })];
  assert.deepEqual(names(whoIsTold(player, null)), ["Sam"]);
  assert.deepEqual(names(whoIsTold(player, 8)), []);
});

test("said by name for a few, and not at all with nobody to name", () => {
  assert.equal(tells([]), null);
  assert.equal(tells(["Sam"]), "Tells Sam");
  assert.equal(tells(["Sam", "Rose"]), "Tells Sam and Rose");
  assert.equal(tells(["Sam", "Rose", "Mo", "Alex"]), "Tells Sam and 3 more");
  assert.equal(doneAndTells("Made", ["Sam", "Rose"], 10_000), "Made. Tells Sam and Rose in 10 seconds");
  assert.equal(doneAndTells("Made", [], 10_000), "Made");
});

test("every notice that goes to the couch about a show asks who-hears.ts, never the couch's members by itself", () => {
  const src = fs.readFileSync(path.join(__dirname, "../src/lib/server/push-events.ts"), "utf8");
  // Each notice's own code, by its name.
  const parts = src.split(/^export (?:async )?function /m).slice(1).map((p) => [p.match(/^\w+/)[0], p]);
  const asks = parts.filter(([, p]) => /couch_members/.test(p)).map(([n]) => n).sort();
  // The rest: a seat the desk gives one person, the couch's own Chat and somebody coming (about no show, or held line by line: said.ts), a sport's room, and a call on a game to those watching it.
  assert.deepEqual(asks, ["notifyCouchChat", "notifyCouchJoined", "notifyDeskSeat", "notifyLeagueChat", "notifyMemberJoined", "pushLiveCall"]);
  for (const n of ["notifyPoll", "notifyShowCall", "notifyBingoCall"]) assert.match(parts.find(([x]) => x === n)[1], /whoHears\(/, n);
  for (const f of ["start-game.ts", "start-spec.ts"]) assert.match(fs.readFileSync(path.join(__dirname, "../src/lib/server", f), "utf8"), /whoHears\(\{[\s\S]*notifyGameStarted\(\{\s*userIds: told\.userIds/, f);
});
