/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// An account deleted (src/lib/server/gone.ts): their name out of a line, and out of nobody else's; and that nothing new points at a person without it being known what happens to it. The deletion itself, on
// every table: scripts/dev-test/check-account-gone.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { GONE, withoutName } = jiti("../src/lib/server/gone.ts");

test("a line says somebody who's deleted their account in their name's place", () => {
  const names = ["Rose Quill", "Rose", "rose_q", "rose@quill.test"];
  const say = (x) => withoutName(x, names, GONE);
  assert.equal(say("Handed Pool to Rose"), "Handed Pool to somebody who's deleted their account");
  assert.equal(say("Rose Quill left"), "Somebody who's deleted their account left");
  assert.equal(say("Deleted the account (rose_q)"), "Deleted the account (somebody who's deleted their account)");
  assert.equal(say("Email added: Rose@Quill.test"), "Email added: somebody who's deleted their account");
  // Whole words, as they were written: nobody else's name, a longer one, or a word of its own.
  for (const same of ["Rosemary joined", "the score rose", "Linked rose_quartz", "sam.rose@quill.test", "Primrose left"]) assert.equal(say(same), same);
});

test("every column that goes with a person is one a deletion's been walked with", () => {
  // Rows that go as a person does take whatever hangs off them, whoever's that is. A new one (user_id ... ON DELETE CASCADE) is fine where it's only theirs; one that others are in has to be left to them in
  // gone.ts leaveToOthers. Either way the check needs a row of it: add it there, then here.
  const dir = path.join(__dirname, "..", "db", "migrations");
  const owned = new Set();
  let table = null;
  for (const f of fs.readdirSync(dir).sort())
    for (const line of fs.readFileSync(path.join(dir, f), "utf8").replace(/^\s*--.*$/gm, "").split("\n")) {
      table = /(?:CREATE TABLE(?: IF NOT EXISTS)?|ALTER TABLE(?: ONLY)?)\s+"?(\w+)"?/i.exec(line)?.[1] ?? table;
      const col = /(?:ADD COLUMN(?: IF NOT EXISTS)?\s+)?(\w+)\s+text\b[^,]*REFERENCES\s+"user"\s*\(id\)\s+ON DELETE CASCADE/i.exec(line)?.[1];
      if (col) owned.add(`${table}.${col}`);
    }
  const check = ["check-account-gone.js", "backup-fixture.js", "linked-fixture.js"].map((f) => fs.readFileSync(path.join(__dirname, "..", "scripts", "dev-test", f), "utf8")).join("\n");
  const never = [...owned].filter((x) => !new RegExp(`INSERT INTO ${x.split(".")[0]}\\b`).test(check) && !/^(preview_|live_research_marks|user_settings)/.test(x));
  assert.ok(owned.size > 60, String(owned.size));
  assert.deepEqual(never, []);
});
