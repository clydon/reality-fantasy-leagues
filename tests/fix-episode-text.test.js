// scripts/fix-episode-text.js's guards: what a fixes file may say, an episode that isn't exactly one, a fingerprint that moves
// with the text, and the refusals before any database is opened. No database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const F = require("../scripts/fix-episode-text.js");

const ok = { show: "Survivor", season: 51, episode: 12, headline: "Mike Won Immunity, Thien An Was Voted Out" };

test("a fixes file: only a show, season, episode and the two texts, each clean", () => {
  assert.deepEqual(F.checkFixes([ok]), [{ show: "Survivor", season: 51, episode: 12, set: { headline: ok.headline } }]);
  const bad = (list, re) => assert.throws(() => F.checkFixes(list), re);
  bad([], /non-empty list/);
  bad(ok, /non-empty list/);
  bad([{ ...ok, title: "x" }], /only headline and summary/);
  bad([{ ...ok, show: " " }], /no show/);
  bad([{ ...ok, season: "51" }], /season/);
  bad([{ ...ok, episode: 0 }], /episode/);
  bad([{ show: "Survivor", season: 51, episode: 12 }], /nothing to change/);
  bad([{ ...ok, headline: "x".repeat(46) }], /headline/);
  bad([{ ...ok, headline: "Thien An Was Voted Out." }], /headline/);
  bad([{ ...ok, headline: "two\nlines here" }], /headline/);
  bad([{ ...ok, summary: "" }], /summary/);
  bad([{ ...ok, summary: "a".repeat(1001) }], /summary/);
  bad([{ ...ok, summary: "She left. [Source: recap](https://example.com)" }], /summary/);
  bad([{ ...ok, summary: "She  left." }], /summary/);
  bad([ok, { ...ok, show: "survivor " }], /named twice/);
});

const row = { season_id: "s", number: 12, headline: "Mike Won Immunity, No One Was Voted Out", summary: "Nobody left." };

test("an episode must be exactly one, with a write-up", () => {
  const fixes = F.checkFixes([ok]);
  assert.throws(() => F.planOf(fixes, () => []), /no such episode/);
  assert.throws(() => F.planOf(fixes, () => [row, row]), /2 episodes match/);
  assert.throws(() => F.planOf(fixes, () => [{ ...row, summary: null }]), /no write-up/);
  const plan = F.planOf(fixes, () => [row]);
  assert.deepEqual(plan[0].fields, [{ field: "headline", before: row.headline, after: ok.headline }]);
});

test("the fingerprint moves with the text now and after; a field already right isn't written", () => {
  const fixes = F.checkFixes([{ ...ok, summary: "Thien An left." }]);
  const fp = F.fingerprint(F.planOf(fixes, () => [row]));
  assert.match(fp, /^[0-9a-f]{16}$/);
  assert.equal(F.fingerprint(F.planOf(fixes, () => [{ ...row }])), fp);
  assert.notEqual(F.fingerprint(F.planOf(fixes, () => [{ ...row, summary: "Somebody edited this." }])), fp);
  assert.notEqual(F.fingerprint(F.planOf(F.checkFixes([{ ...ok, summary: "Thien An went." }]), () => [row])), fp);
  const done = F.planOf(fixes, () => [{ ...row, headline: ok.headline }]);
  assert.deepEqual(F.changesIn(done)[0].fields.map((x) => x.field), ["summary"]);
  assert.deepEqual(F.changesIn(F.planOf(fixes, () => [{ ...row, headline: ok.headline, summary: "Thien An left." }])), []);
});

test("refused before any database opens: --apply without --expect, a remote database without --production", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "zt-fix-")), "fixes.json");
  fs.writeFileSync(file, JSON.stringify([ok]));
  const was = process.env.AUTH_DATABASE_URL;
  try {
    await assert.rejects(F.main([file, "--apply"], () => {}), /--apply needs --expect/);
    process.env.AUTH_DATABASE_URL = "postgres://u:p@db.example.invalid/x";
    await assert.rejects(F.main([file], () => {}), /isn't local/);
    await assert.rejects(F.main([file, "--expect=0123456789abcdef", "--apply"], () => {}), /isn't local/);
    process.env.AUTH_DATABASE_URL = "";
    await assert.rejects(F.main([file], () => {}), /no AUTH_DATABASE_URL/);
  } finally {
    if (was === undefined) delete process.env.AUTH_DATABASE_URL;
    else process.env.AUTH_DATABASE_URL = was;
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  }
});
