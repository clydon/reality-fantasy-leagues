// The jobs GitHub runs for us (.github/workflows) have to be files GitHub can read: one it can't is skipped without a word, and nobody's reminded. On December
// 24, 2026, "the site did not answer: the next look makes them" in a plain `run:` line made reminders-waivers.yml unreadable for three hours. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const DIR = path.join(__dirname, "..", ".github", "workflows");

test("every job file reads as YAML, with when it runs and what each step does", () => {
  const files = fs.readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f));
  assert.ok(files.length, "there are some");
  for (const f of files) {
    const d = yaml.load(fs.readFileSync(path.join(DIR, f), "utf8"));
    assert.ok(d.on, `${f}: when it runs`);
    for (const [name, job] of Object.entries(d.jobs)) {
      assert.ok(job.steps?.length, `${f}, ${name}: its steps`);
      for (const s of job.steps) assert.ok(typeof s.run === "string" || typeof s.uses === "string", `${f}, ${name}: "${s.name ?? "a step"}" runs or uses something`);
    }
  }
});

test("the hourly job reminds, runs the waivers, brings the sports results and tells the site", () => {
  const d = yaml.load(fs.readFileSync(path.join(DIR, "reminders-waivers.yml"), "utf8"));
  const runs = d.jobs["reminders-waivers"].steps.map((s) => s.run ?? "").join("\n");
  for (const it of ["db/reminders.js", "db/waivers.js", "db/sports-refresh.js", "/api/moved"]) assert.ok(runs.includes(it), it);
  assert.ok(d.on.schedule?.[0]?.cron, "by the hour");
});

test("whatever reminds anybody has the push keys: without them it's kept in the bell and no phone is told", () => {
  const d = yaml.load(fs.readFileSync(path.join(DIR, "reminders-waivers.yml"), "utf8"));
  const ours = d.jobs["reminders-waivers"].steps.filter((s) => /node db\//.test(s.run ?? ""));
  assert.equal(ours.length, 3);
  for (const s of ours) for (const k of ["AUTH_DATABASE_URL", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]) assert.ok(s.env?.[k]?.includes(`secrets.${k}`), `${s.name}: ${k}`);
});
