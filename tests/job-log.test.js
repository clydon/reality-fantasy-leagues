/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The hourly job's log is public (the repository is), so on GitHub it never says who was told, a game's name or a message's words
// (db/job-log.js). Run by hand it says everything. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");

const run = (code, onGitHub) => {
  const env = { ...process.env, GITHUB_ACTIONS: onGitHub ? "true" : "" };
  const r = spawnSync(process.execPath, ["-e", code], { cwd: ROOT, env, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split(/\r?\n/).filter(Boolean);
};

test("a line about somebody is said by hand and never on GitHub", () => {
  const code = `const { sayOf, who } = require("./db/job-log.js"); sayOf("[reminders] u-1 -- Riley's call: pick by 8 PM"); console.log(who("u-1") + " on season s-1");`;
  assert.deepEqual(run(code, false), ["[reminders] u-1 -- Riley's call: pick by 8 PM", "u-1 on season s-1"]);
  assert.deepEqual(run(code, true), ["somebody on season s-1"]);
});

test("a slow read names its game by id, so not on GitHub", () => {
  const code = `const { stopwatch } = require("jiti")(process.cwd() + "/x.js")("./src/lib/server/timing.ts"); stopwatch("readyLeague g-1", 0).done();`;
  assert.equal(run(code, false).length, 1);
  assert.deepEqual(run(code, true), []);
});

test("nothing the job prints by itself has a person, a game's name or a message's words in it", () => {
  const telling = /\b(user_id|userId|league\.name|rows\[0\]\.name|(words|message|full|safe)\.(title|body))\b/;
  for (const file of ["db/reminders.js", "db/waivers.js", "db/sports-refresh.js", "src/lib/server/waiver-pushes.js", "src/lib/server/draft-pushes.js", "src/lib/server/push-core.js"]) {
    const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split(/\r?\n/);
    for (const [i, line] of lines.entries()) {
      const said = /(?:console\.(?:log|warn|error)|leftOut)\((.*)$/.exec(line)?.[1];
      if (!said || /process\.env\.GITHUB_ACTIONS \? "somebody"/.test(said)) continue;
      assert.doesNotMatch(said.replace(/who\([^)]*\)/g, ""), telling, `${file}:${i + 1}`);
    }
  }
});
