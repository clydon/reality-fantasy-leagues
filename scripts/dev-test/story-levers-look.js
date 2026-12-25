// Dev-only: the levers round's story looked at before it's published: at a phone's width (412) and a computer's (1280), whole, in slices to read, with what's
// wrong said (wider than the screen, a picture missing, a script error). node scripts/dev-test/story-levers.js && node scripts/dev-test/story-levers-look.js
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { open } = require("./browser");
const DIR = path.join(__dirname, "..", "..", ".ui-atlas", "levers", "story");
const OUT = path.join(DIR, "..", "story-look");
const TYPE = { ".html": "text/html; charset=utf-8", ".webp": "image/webp" };
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const s = http.createServer((q, r) => {
    const f = path.join(DIR, decodeURIComponent(q.url.split("?")[0]).replace(/^\/$/, "/index.html"));
    if (!f.startsWith(DIR) || !fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
  });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  let bad = 0;
  for (const width of [412, 1280]) {
    const b = await open({ width, height: width === 412 ? 760 : 900 });
    const p = b.page;
    p.on("pageerror", (e) => (bad++, console.log(`FAIL  ${width}: ${e.message}`)));
    await p.goto(`http://127.0.0.1:${s.address().port}/`, { waitUntil: "load" });
    await p.evaluate(async () => {
      document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
      await Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete || new Promise((r) => (i.onload = i.onerror = r)))]);
    });
    await p.waitForTimeout(500);
    const say = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, gone: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src), tall: document.documentElement.scrollHeight, h2: [...document.querySelectorAll("h2")].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent), strips: [...document.querySelectorAll(".strip")].map((x) => `${x.getAttribute("aria-label")}: ${x.scrollWidth}/${x.clientWidth}`) }));
    if (say.over > 0) (bad++, console.log(`FAIL  ${width}: ${say.over} px too wide`));
    if (say.gone.length) (bad++, console.log(`FAIL  ${width}: no picture ${say.gone}`));
    if (say.h2.length) (bad++, console.log(`FAIL  ${width}: a heading cut ${say.h2}`));
    console.log(width, `${say.tall} px tall`, say.strips.join(" | "));
    const slice = width === 412 ? 2200 : 2000;
    for (let y = 0, i = 1; y < say.tall; y += slice, i++) {
      await p.setViewportSize({ width, height: Math.min(slice, say.tall - y) });
      await p.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), y);
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(OUT, `${width}-${String(i).padStart(2, "0")}.png`) });
    }
    await b.close();
  }
  s.close();
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
