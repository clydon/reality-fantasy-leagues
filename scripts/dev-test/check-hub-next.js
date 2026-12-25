// Dev-only check of the one thing to do on Home (its yellow bar: src/lib/hub/channels.ts actOf), on new-fixture.js's zt_nd couch at a phone's
// width (390 by default):
//   - as alex and casey (a move due on Survivor 51): the bar opens the move in one tap, on the show for a pick or a lineup (the show with
//     `?moves=`, then the address drops it), or its own page for a waiver claim or a draft; and it's the only yellow on the page;
//   - with --reveal, as sam (two behind, results waiting): the bar is Watch Episode 4, to its watch along, never straight to the reveal
//     (docs/design-round/partway-spec.md); I've seen it beside it asks first (BACKLOG 524), nothing revealed until Yes.
// Needs: the app on :3000 (npm run dev; BASE= for another) and the zt_nd couch up (census-app.js --up, or new-fixture.js up). Reads
// only, but for --reveal. Never beside another check on the zt_nd fixture.
// Run:   node scripts/dev-test/check-hub-next.js [--width=390] [--reveal] [--out=<dir for a frame of each step>]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { onScreen, open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const W = Number(opt("width", 390));
const OUT = opt("out", null);
const PASS = "zt-pass-12345";
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${String(detail).slice(0, 200)})` : ""}`);
  if (!ok) failures++;
};
const shot = async (page, name) => OUT && page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });

async function as(who, fn) {
  const b = await open({ user: `zt_nd_${who}`, pass: PASS, width: W, height: 844, motion: "reduce" });
  onScreen(b.page);
  try {
    await b.page.goto(BASE + "/home", { waitUntil: "domcontentloaded" });
    await b.page.locator("[data-act]").first().waitFor({ timeout: 45000 });
    await b.page.waitForTimeout(1200);
    await fn(b.page);
  } catch (e) {
    check(false, `${who}: ran to the end`, e.message.split("\n")[0]);
  } finally {
    await b.close();
  }
}

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  for (const who of ["alex", "casey"]) await as(who, async (p) => {
    const alex = who;
    const yellow = await p.evaluate(() => [...document.querySelectorAll("[data-hub] a, [data-hub] button")].filter((e) => e.getClientRects().length && !e.closest("[data-beside]") && [e, ...e.querySelectorAll("*")].some((x) => x.classList.contains("bg-chyron"))).length);
    check(yellow === 1, `${who}: one yellow thing on Home`, String(yellow));
    const plate = p.locator('[data-act="move"]');
    check((await plate.count()) === 1, `${alex}: the bar holds the due move`);
    const href = (await plate.getAttribute("href")) ?? "";
    // A pick or a lineup opens Your moves on the show; a waiver claim, a draft turn or a blind draft opens its own page.
    const own = href.match(/\/show\/[^/]+\/(waivers|draft|blind)\b/)?.[1] ?? null;
    check(own || /[?&]moves=/.test(href), `${alex}: the move's address is its sheet or its page`, href);
    await plate.click();
    if (own) {
      await p.waitForURL(new RegExp(`/${own}\\b`), { timeout: 30000 });
      check(true, `${alex}: one tap on the bar opens the ${own} page`);
    } else {
      // (The move's own sheet, titled by it: "Set your lineup for Ep 6".)
      const sheet = p.locator('[role="dialog"][data-open]').first();
      await sheet.waitFor({ timeout: 30000 });
      const said = (await sheet.innerText()).replace(/\s+/g, " ");
      check(/lineup|pick|moves/i.test(said), `${alex}: one tap on the bar opens the move`, said);
      await p.waitForTimeout(400);
      check(!/[?&]moves=/.test(p.url()), `${alex}: the address drops ?moves= once it's open`, p.url());
    }
    await p.waitForTimeout(1200);
    await shot(p, `1-bar-opens-move-${who}`);
  });
  if (args.includes("--reveal")) await as("sam", async (p) => {
    const bar = p.locator('[data-act="watch"]');
    const said = ((await bar.textContent().catch(() => "")) || "").replace(/\s+/g, " ");
    check((await bar.count()) === 1 && /Watch Episode 4/.test(said), "sam: the bar is the next one to watch", said);
    check(/2 (episodes )?to watch/i.test(await p.locator("[data-hub]").innerText()), "sam: and how many there are");
    const seen = p.locator('[data-seen="reveal"]').first();
    check((await seen.getAttribute("href"))?.includes("page=reveal"), "sam: I've seen it is beside it", await seen.getAttribute("href"));
    await bar.click();
    await p.waitForURL((u) => u.pathname !== "/home", { timeout: 30000 });
    check(/watch/.test(p.url()) && !/page=reveal/.test(p.url()), "sam: the bar goes to its watch along, never straight to the reveal", p.url());
    await p.goBack();
    await p.locator('[data-seen="reveal"]').first().click();
    check(await p.locator('[data-watched-sheet="4"]').first().waitFor({ timeout: 15000 }).then(() => true, () => false), "sam: I've seen it asks first, Seen Ep 4?");
    await p.waitForTimeout(1500);
    await shot(p, "2-seen-asks-first");
  });
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
