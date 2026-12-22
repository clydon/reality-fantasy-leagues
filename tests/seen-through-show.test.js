// A read about one show asks only for that show's marks (guard.ts seenThroughAll's `showId`): trivia read every season someone had ever
// followed, a sports week each, one after another, and Tonight waited 3 s for it. A stand-in for the database, no server. `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { seenThroughAll } = jiti("../src/lib/server/guard.ts");

const db = () => {
  const asked = [];
  return { asked, query: async (text, values) => { asked.push({ text, values }); return { rows: [{ season_id: "s1", seen_through: 4, keep_up: "off", immediate: false, sport: false }] }; } };
};

test("one show's marks are asked for by the show; everyone's by the person alone", async () => {
  const one = db();
  assert.deepEqual([...(await seenThroughAll("me", one, "show-1"))], [["s1", 4]]);
  assert.equal(one.asked.length, 1);
  assert.deepEqual(one.asked[0].values, ["me", "show-1"]);
  assert.match(one.asked[0].text, /show_id = \$2/);
  const all = db();
  await seenThroughAll("me", all);
  assert.deepEqual(all.asked[0].values, ["me"]);
  assert.doesNotMatch(all.asked[0].text, /show_id = /);
});
