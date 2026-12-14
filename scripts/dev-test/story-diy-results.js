// Dev-only: the frames of the DIY results round's story (docs/PLAN-diy.md round 1; docs/design-round/diy-results-*.md), from the
// dev-only story page (/welcome/diy-results: the real results card, Get the results sheet and return page on made-up states).
// Each card state alone (?only=<id>), each beat of the sheet (?sheet=<beat>-<layer>, with ?problem= for a refused paste) and the
// return page (?return=<state>), at --width (390). Reports each card's height (they must all match: first-view R4) and any
// words lying over words. No sign-in, no database rows.
//
//   node scripts/dev-test/story-diy-results.js <outDir> [--width=390]        (needs the dev server: BASE)
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: story-diy-results.js <outDir> [--width=390]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));

const CARDS = ["nothing", "nothing-unwatched", "getting", "getting-you", "offered", "bot", "who", "who-you", "who-getting", "all", "all-hand", "all-agree", "unwatched", "flagged", "split", "final-near", "couch", "changed", "long"];
const SHEETS = [
  ["before-who", ""],
  ["before-full", ""],
  ["waiting-who", ""],
  ["waiting-full", ""],
  ["paste-full", ""],
  ["paste-full", "not-answer"],
  ["waiting-who", "nothing-yet"],
  ["landed-who", ""],
  ["landed-full", ""],
  ["trouble-who", ""],
  ["before-who", "offline"],
];
const RETURNS = ["in", "already", "expired"];

/** Text boxes that overlap (words over words), by their rects: small labels are where this hides. */
const overlaps = () => {
  const boxes = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent.trim()) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 2 && b.height > 2) boxes.push({ t: n.textContent.trim().slice(0, 30), x: b.x, y: b.y, r: b.right, b: b.bottom, el: n.parentElement });
  }
  const hits = [];
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const c = boxes[j];
      if (a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el)) continue;
      const w = Math.min(a.r, c.r) - Math.max(a.x, c.x);
      const h = Math.min(a.b, c.b) - Math.max(a.y, c.y);
      if (w > 2 && h > 2) hits.push(`"${a.t}" over "${c.t}"`);
    }
  return hits;
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // Motion reduced: a stage someone is getting has a light that loops for ever, so waiting for motion to end never returns.
  const { page, errors, close } = await open({ width, height: 844, motion: "reduce" });
  const heights = {};
  let n = 0;
  const shot = async (name, clip) => {
    // The dev server's own badge sits over the sheet's corner: not the app's.
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    await page.waitForTimeout(350);
    const file = path.join(out, `${String(++n).padStart(2, "0")}-${name}-${width}.png`);
    await page.screenshot({ path: file, ...(clip ? { clip } : {}) });
    const over = await page.evaluate(overlaps);
    for (const o of over) console.log(`OVERLAP ${name}: ${o}`);
    return file;
  };
  try {
    for (const id of CARDS) {
      await page.goto(`${BASE}/welcome/diy-results?only=${id}`, { waitUntil: "domcontentloaded" });
      const card = page.locator("[data-results-card]").first();
      await card.waitFor({ timeout: 60000 });
      const box = await card.boundingBox();
      heights[id] = Math.round(box.height);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) console.log(`WIDE card ${id}: ${wide}px past the screen`);
      await shot(`card-${id}`, { x: 0, y: 0, width, height: Math.ceil(box.y + box.height + 16) });
    }
    for (const [sheet, problem] of SHEETS) {
      await page.goto(`${BASE}/welcome/diy-results?only=nothing&sheet=${sheet}${problem ? `&problem=${problem}` : ""}`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-get-results]").waitFor({ timeout: 60000 });
      await page.waitForTimeout(500);
      await shot(`sheet-${sheet}${problem ? `-${problem}` : ""}`);
    }
    for (const r of RETURNS) {
      await page.goto(`${BASE}/welcome/diy-results?return=${r}`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-results-return]").waitFor({ timeout: 60000 });
      await shot(`return-${r}`);
    }
    const hs = [...new Set(Object.values(heights))];
    console.log(hs.length === 1 ? `PASS  every card is ${hs[0]}px tall (${CARDS.length} states)` : `FAIL  the card's height changes: ${JSON.stringify(heights)}`);
    // Signed out, the shell's own reads answer 401: not this page's.
    const mine = errors.filter((e) => !/401 \(Unauthorized\)/.test(e));
    console.log(mine.length ? `page errors: ${mine.join(" | ")}` : "no page errors");
    console.log(`${n} frames in ${out}`);
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
