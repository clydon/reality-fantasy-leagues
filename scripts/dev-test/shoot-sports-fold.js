// Dev-only frames: Home's sports card folded and open (release 1.2, hub/your-sport-games.tsx), for each person given, at --width. On a
// world with sports games of theirs on Home (redesign-map-world.js up --few --squares --night --shown=alex: alex shows scores, sam
// holds them). Reads only, except the fold's open/closed state on the browser's own phone (localStorage, never the account).
// Prints the folded line's words and the rows under it; frames: <out>/<who>-folded.png, <who>-open.png (the card cropped) and
// <who>-home.png (the first view, folded).
//
//   BASE=http://localhost:3033 node scripts/dev-test/shoot-sports-fold.js <out> [--who=alex,sam] [--width=390]
//        [--world=.ui-atlas/redesign-map/world.json]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
if (!out) throw new Error("usage: shoot-sports-fold.js <out> [--who=alex,sam] [--width=390] [--world=...]");
const width = Number(opt("width", "390"));
const who = opt("who", "alex,sam").split(",");
const world = JSON.parse(fs.readFileSync(opt("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const headers = world.headers ?? undefined;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const w of who) {
    const user = world.people?.[w] ?? `zt_nd_${w}`;
    const { page, errors, close } = await open({ user, pass: world.password ?? "zt-pass-12345", width, headers });
    try {
      await page.goto(`${BASE}/home`, { waitUntil: "load" });
      const card = page.locator("[data-your-sport-games]").first();
      await card.waitFor({ timeout: 30000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `${w}-home.png`) });
      await card.scrollIntoViewIfNeeded();
      const line = page.locator("[data-sports-fold-line]");
      if (!(await line.count())) {
        console.log(`${w}: not folded (fewer than three rows)`);
        await card.screenshot({ path: path.join(out, `${w}-open.png`) });
        continue;
      }
      if ((await card.locator("[data-sports-fold]").getAttribute("data-sports-fold")) === "open") await line.click();
      await page.waitForTimeout(500);
      const held = page.locator("[data-held-head]");
      console.log(`${w} folded: ${(await line.innerText()).replace(/\s+/g, " ")}${(await held.count()) ? ` [${(await held.innerText()).trim()}]` : ""}`);
      await card.screenshot({ path: path.join(out, `${w}-folded.png`) });
      await line.click();
      await page.waitForTimeout(700);
      const rows = await card.locator("[data-your-sport-game], [data-your-sport-matchup]").allInnerTexts();
      console.log(`${w} open (${rows.length} rows):\n  ${rows.map((r) => r.replace(/\s+/g, " ")).join("\n  ")}`);
      await page.screenshot({ path: path.join(out, `${w}-open-view.png`) });
      await card.screenshot({ path: path.join(out, `${w}-open.png`) });
      // Kept: a reload opens it open; folded again for the next run.
      await page.reload({ waitUntil: "load" });
      await page.locator("[data-sports-fold]").first().waitFor({ timeout: 30000 });
      console.log(`${w} after a reload: ${await page.locator("[data-sports-fold]").first().getAttribute("data-sports-fold")}`);
      await page.locator("[data-sports-fold-line]").click();
      if (errors.length) console.log(`${w} page errors: ${errors.join(" | ").slice(0, 300)}`);
    } finally {
      await close();
    }
  }
})();
