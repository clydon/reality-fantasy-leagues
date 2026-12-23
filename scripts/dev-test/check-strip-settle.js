// The strip settling (src/new/show/strip.tsx; the design round's step 3, the user's B3): a move made through the strip turns it
// from due (yellow) to "All set for Ep N" with its one-off settle moment; on a show you're behind on, Tonight leads with the
// Start card instead (Watch Episode 4; I've seen it, I've seen up to…). On the zt_nd couch: riley has one Survival Pool pick due (alex's and jordan's lead with a
// replacement, which opens the waivers screen); sam is two behind with results in.
// Needs: the app on :3000 (npm run dev). Brings the couch up and takes it down (new-fixture.js); zt_nd rows only, never a real
// account. Run: node scripts/dev-test/check-strip-settle.js [--out=.ui-atlas/stories/step3-tonight/settle] [--keep]
// Never beside another check on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { execFileSync } = require("child_process");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/step3-tonight/settle"));
const PASS = "zt-pass-12345";
let bad = 0;
const check = (ok, what, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : ` ${extra}`}`);
  if (!ok) bad++;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync("node", [path.join(__dirname, "new-fixture.js"), "up"], { stdio: "inherit" });
  const tonightOf = async (p) => {
    await p.goto(BASE + "/home");
    // (Its link, however long a slow machine takes to have it.)
    const link = await p.waitForFunction(() => [...document.querySelectorAll("a")].map((a) => a.href).find((h) => /\/show\/[^/]+\/tonight/.test(h)), null, { timeout: 45000 });
    await p.goto(await link.jsonValue());
    await p.locator("[data-progress], [data-start-card]").first().waitFor({ timeout: 45000 });
    await p.waitForTimeout(1500);
  };
  // Riley: one pick due; make it through the strip and watch it settle.
  const a = await open({ user: "zt_nd_riley", pass: PASS, motion: "on" });
  try {
    await tonightOf(a.page);
    const p = a.page;
    check((await p.locator('[data-strip="due"]').count()) === 1, "riley's strip is due (yellow)");
    // The moment lasts 1.4 s: note it whenever it shows, not only when we happen to look.
    await p.evaluate(() => {
      window.__settled = 0;
      new MutationObserver(() => { if (document.querySelector("[data-strip-settled]")) window.__settled++; }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-strip-settled"] });
    });
    for (let i = 0; i < 3 && (await p.locator('[data-strip="due"]').count()); i++) {
      await p.locator("[data-strip] button").first().click();
      // The Your moves sheet (pushed pages are dialogs too, hidden: wait on the sheet's own picks). Its games sit side by side in a
      // pager that slides to the due one: only the pane in view (data-pane="1") is the one to pick in.
      const here = p.locator('[data-moves-games] [data-pane="1"]');
      await here.locator("[data-pick]").first().waitFor({ timeout: 10000 });
      await p.waitForTimeout(600);
      const pick = here.locator('[data-pick]:not([disabled]):not([aria-pressed="true"])').first();
      if (await pick.count()) await pick.click();
      await p.locator('button:visible:has-text("Save")').last().click();
      await p.waitForTimeout(1200);
      await p.keyboard.press("Escape").catch(() => {});
      await p.waitForTimeout(400);
    }
    const settled = (await p.evaluate(() => window.__settled)) > 0 ? 1 : 0;
    await p.screenshot({ path: path.join(OUT, "riley-settling.jpg"), type: "jpeg", quality: 82 });
    check((await p.locator('[data-strip="set"]').count()) === 1, "after the pick, the strip says all set");
    check(settled === 1, "the settle moment ran (data-strip-settled)");
    await p.waitForTimeout(1600);
    check((await p.locator("[data-strip-settled]").count()) === 0, "the moment ends: the quiet strip stays");
    await p.screenshot({ path: path.join(OUT, "riley-all-set.jpg"), type: "jpeg", quality: 82 });
  } finally {
    await a.close();
  }
  // Sam: two behind, results in: no Seen it? card over it (docs/design-round/partway-spec.md); the Start card's Watch Episode 4 holds the
  // yellow, or what's still to set before it does, never I've seen it (check-step-through.js walks it).
  const s = await open({ user: "zt_nd_sam", pass: PASS, motion: "reduce" });
  try {
    await tonightOf(s.page);
    const p = s.page;
    const card = (await p.locator('[data-start-card="several"]').innerText().catch(() => "")).replace(/\s+/g, " ");
    check(/2 to watch/i.test(await p.locator("[data-a2-answer]").first().innerText().catch(() => "")) && /Watch Episode 4/i.test(card), "sam's header says 2 to watch, the card under it Watch Episode 4", card);
    const yellow = (sel) => p.locator(sel).first().evaluate((e) => e.classList.contains("bg-chyron") || getComputedStyle(e).backgroundColor === getComputedStyle(Object.assign(document.body.appendChild(document.createElement("i")), { className: "bg-chyron" })).backgroundColor);
    const toSet = (await p.locator("[data-night-plate]").first().getAttribute("data-strip")) === "due";
    check((await yellow("[data-start-go]")) === !toSet && !(await yellow("[data-start-seen]")), `Watch Episode 4 is ${toSet ? "white, what's to set before it the yellow" : "the one yellow"}, I've seen it plain`);
    check((await p.locator("[data-seen-it]").count()) === 0 && (await p.locator("[data-start-seen], [data-start-upto]").count()) === 2, "having seen it is asked once, under it: I've seen it, I've seen up to…");
    check((await p.locator("[data-ask-line]").count()) === 0 && (await p.locator("[data-night-plate]").count()) === 1, "no question line; Before you watch under the card, for Episode 4");
    await p.screenshot({ path: path.join(OUT, "sam-card.jpg"), type: "jpeg", quality: 82 });
  } finally {
    await s.close();
  }
  if (!args.includes("--keep")) execFileSync("node", [path.join(__dirname, "new-fixture.js"), "down"], { stdio: "inherit" });
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
