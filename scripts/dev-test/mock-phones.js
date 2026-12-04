// Shoots every phone of a gallery mock (one HTML page of 390 px phones, each a `.ph` inside a <figure> with a <figcaption>, like
// .ui-atlas/stories/watch-split/index.html) at its true scale, so a build can be put beside the mock frame by frame (the memory
// build-to-the-mock). For each phone it keeps ph<N>.png and, in index.txt, its number, its section's heading and its caption;
// it prints text that overflows its box inside the phones and any page errors. For a mock that shows one frame per ?f=<id>
// (window.FRAMES), use story-mock.js instead.
//
// Needs: Playwright's Chromium (browser.js finds it); nothing else. Touches no database and no account.
// Run:   node scripts/dev-test/mock-phones.js --file=.ui-atlas/stories/watch-split/index.html --out=<a folder>
//        [--only=<regex on the caption or heading>] [--phone=.ph] [--page-width=1300]
// The page is opened wide (--page-width) so each phone renders at 390, as a phone would show it.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { launch } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const FILE = path.resolve(opt("file", ""));
const OUT = path.resolve(opt("out", ".ui-atlas/stories/mock-phones"));
const ONLY = opt("only", null);
const PHONE = opt("phone", ".ph");
const WIDE = Number(opt("page-width", 1300));
if (!fs.existsSync(FILE)) throw new Error(`no mock at ${FILE}: pass --file=<the mock's index.html>`);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const p = await b.newPage({ viewport: { width: WIDE, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(pathToFileURL(FILE).href);
  await p.waitForTimeout(1500);
  const info = await p.evaluate((sel) => [...document.querySelectorAll(sel)].map((ph) => {
    const fig = ph.closest("figure");
    const h = ph.closest("section")?.querySelector("h2, h1");
    return {
      heading: h ? h.textContent.trim().replace(/\s+/g, " ") : "",
      caption: fig?.querySelector("figcaption")?.textContent.trim().replace(/\s+/g, " ") ?? "",
    };
  }), PHONE);
  const phones = p.locator(PHONE);
  const lines = [];
  const only = ONLY ? new RegExp(ONLY, "i") : null;
  for (let i = 0; i < info.length; i++) {
    const { heading, caption } = info[i];
    if (only && !only.test(caption) && !only.test(heading)) continue;
    await phones.nth(i).screenshot({ path: path.join(OUT, `ph${i + 1}.png`) });
    lines.push(`ph${i + 1} · ${heading}\n  ${caption}`);
  }
  fs.writeFileSync(path.join(OUT, "index.txt"), lines.join("\n") + "\n");
  const over = await p.evaluate((sel) => {
    const out = [];
    document.querySelectorAll(`${sel} *`).forEach((el) => {
      if (el.children.length || !el.getBoundingClientRect().width) return;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === "visible") out.push(`${el.className || el.tagName}: "${el.textContent.trim().slice(0, 40)}"`);
    });
    return out.slice(0, 20);
  }, PHONE);
  console.log(`${lines.length} of ${info.length} phones shot to ${OUT} (index.txt has each caption)`);
  console.log(over.length ? "overflow:\n" + over.join("\n") : "no overflow");
  console.log(errs.length ? "page errors:\n" + errs.join("\n") : "no page errors");
  await b.close();
})();
