// Dev-only: the levers round's page to tap through, tapped through (scripts/dev-test/levers-lab-static.js --try): a pick from the results to the team and back,
// a rule changed in its sentence and found changed under Every setting, a friend helped, a replacement put back. PASS/FAIL, and a picture at each stop.
//
//   node scripts/dev-test/levers-lab-static.js --try && node scripts/dev-test/levers-try-walk.js
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./levers-lab-static");
const OUT = path.join(".ui-atlas", "levers", "walk");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const s = await lab.serve(0, lab.TRY_DIR);
  const b = await open({ width: 412, height: 760 });
  const p = b.page;
  let bad = 0, n = 0;
  const ok = (what, yes) => (yes ? console.log(`PASS  ${what}`) : (bad++, console.log(`FAIL  ${what}`)));
  const shot = async (name) => p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, "0")}-${name}.png`) });
  const says = async (re) => re.test(await p.evaluate(() => document.body.innerText));
  const where = (id) => p.locator("#lv-where").selectOption(id);
  try {
    await p.goto(s.url, { waitUntil: "load" });
    await p.locator("[data-pick=Kilby]").waitFor();
    await p.locator("[data-pick=Kilby]").click();
    ok("a tap on Kilby says Kilby's in", await says(/Kilby’s in/i));
    await shot("picked");
    await p.getByRole("button", { name: "Done" }).click();
    ok("Done shows the team with Kilby on it", await says(/Kilby’s in for Brady/));
    await shot("team");
    await p.getByRole("button", { name: "Change" }).click();
    await p.locator("[data-pick=Mike]").click();
    ok("changed to Mike", await says(/Mike’s in/i));
    await where("mo");
    await p.locator("[data-pick=Kilby]").click();
    ok("Mo's pick says who they'd get instead", await says(/If Rose wants Kilby too, you get\s+Linnea/));
    await p.locator("[data-goes-first=picked]").click();
    await p.locator("[data-pick=Ori]").click();
    ok("and that can be somebody else", await says(/you get\s+Ori/));
    await shot("instead");
    await where("mid");
    await p.locator("[data-rule=out] button").first().click();
    await shot("rule-open");
    await p.locator("[data-way=out]").click();
    ok("the sentence changes with the tap", await says(/When somebody’s out, you\s+play on without them/));
    ok("and says what's usual", await says(/Usually you pick someone new/));
    await shot("rule-changed");
    ok("and it's saved, with Undo", await says(/Saved, from Episode 8/));
    // (By its left end: the toast with Undo stands over its right for a few seconds, as the app's does.)
    await p.getByRole("button", { name: /Every setting/ }).click({ position: { x: 30, y: 20 } });
    await p.locator("[data-which=odd]").click();
    ok("Every setting has it among what's changed", await says(/When somebody’s out\s+Play on without them/));
    await shot("every-changed");
    await p.getByRole("button", { name: "Fantasy league" }).click();
    ok("Back is where you were, still changed", await says(/you\s+play on without them/));
    await p.waitForTimeout(4500);
    await where("runs");
    await p.locator("[data-pick-for=Rose]").click();
    await p.locator("[data-pick=Kilby]").click();
    await p.getByRole("button", { name: "Done" }).click();
    ok("Sam's pick for Rose is in the list", await says(/Kilby for Patt/));
    await shot("picked-for");
    await where("later");
    await p.locator("[data-came-in=Dev] button").first().click();
    await p.locator("[data-undo]").click();
    ok("Undo says what it does first", await says(/Ori comes off Dev’s team, and Dev picks again/));
    await shot("undo-asks");
    await p.locator("[data-undo-yes]").click();
    ok("and the place is open again", await says(/Dev\s+Hasn’t picked yet/));
    await where("nfl");
    await shot("nfl");
    ok("no errors on the page", !b.errors.length);
    if (b.errors.length) console.log(b.errors.slice(0, 4));
  } finally {
    await b.close();
    await s.close();
  }
  console.log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.log(e.stack);
  process.exit(1);
});
