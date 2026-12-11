// Dev-only: round e3o's story frames that no E3 run shoots: Start a game's Outlast with its "Refill at the merge" row (offered, never
// the default: the user, 2026-12-11), off and then on, at 390, as the maker of an E3 run's couch. Reads and taps only: nothing is
// started (the sheet is left without Start).
//
//   node scripts/dev-test/story-e3o.js --run=outlast-couch-own [--base-url=http://localhost:3113] [--out=.ui-atlas/stories/e3o]
//
// Needs: an E3 run of Outlast (e2e-play.js --base=outlast) for its season copy and couch; its server up. zt rows only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
process.env.BASE = arg("base-url", process.env.BASE || "http://localhost:3113");
const { open } = require("./browser");
const E2E = require("./e2e-create");

(async () => {
  const run = JSON.parse(fs.readFileSync(path.join(".ui-atlas/e2e/play", arg("run", "outlast-couch-own"), "run.json"), "utf8"));
  const out = arg("out", ".ui-atlas/stories/e3o");
  fs.mkdirSync(out, { recursive: true });
  const maker = run.seats[0];
  const { page: p, close } = await open({ user: maker.username, pass: "zt-pass-12345", width: 390, height: 844, keep: true });
  try {
    await p.addInitScript((c) => localStorage.setItem("gys.couch", c), run.couchId);
    await E2E.openSheet(p, run.season.seasonId);
    await E2E.shot(p, path.join(out, "start-sheet.jpg"));
    await E2E.openBase(p, "outlast");
    await E2E.shot(p, path.join(out, "start-outlast-setup.jpg"), { whole: true });
    // The change's row (Refill at the merge sits beside Replacements on the setup's "play" row).
    await E2E.openRow(p, "play");
    await E2E.shot(p, path.join(out, "start-refill-offered.jpg"), { whole: true });
    await E2E.toggle(p, "refill");
    await p.waitForTimeout(600);
    await E2E.shot(p, path.join(out, "start-refill-on.jpg"), { whole: true });
    const g = await E2E.sheetGame(p);
    console.log("the sheet's game waivers:", JSON.stringify(g && g.spec ? g.spec.extras?.waivers : g));
    await E2E.toBase(p);
    await E2E.shot(p, path.join(out, "start-refill-setup.jpg"), { whole: true });
  } finally {
    await close();
  }
  console.log(`frames in ${out}`);
})();
