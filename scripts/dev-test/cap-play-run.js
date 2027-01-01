// Dev-only: the salary cap page (cap-play-page.js) played through a whole season each way by tapping what's on the screen, from its own files with no server. On
// every screen it checks the sums as they're drawn (the bar is always $100, a night is its three cards, the totals are the nights), that nothing's cut, off the
// edge, over something else or too small to tap, that the button's in sight without scrolling, and that nothing was asked of the network. Takes the pictures.
// Then a quick hand: everything tapped twice, Back to the start and back again, and the page in a frame that keeps nothing (--ways=none does only this).
//
//   node scripts/dev-test/cap-play-run.js [--page=<folder>] [--width=412] [--height=760] [--out=<folder for pictures>] [--ways=keep,fresh] [--seed=7] [--pick=middle|dear|cheap]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const http = require("http");
const { open } = require("./browser");
const listen = require("./listen");
const { overlapsIn } = require("./overlaps");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const root = path.join(__dirname, "..", "..");
const PAGE = path.resolve(arg("page", path.join(root, ".ui-atlas", "cap-play", "page")));
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const OUT = arg("out") ? path.resolve(arg("out")) : null;
const PICK = arg("pick", "middle");
const bad = [];
const note = (x) => bad.push(x);

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ width: W, height: H });
  const p = b.page;
  const asked = new Set();
  p.on("request", (r) => /^(file|data|blob):/.test(r.url()) || asked.add(r.url()));
  p.on("pageerror", (e) => note(`error: ${e.message.slice(0, 200)}`));
  p.on("console", (m) => m.type() === "error" && note(`console: ${m.text().slice(0, 200)}`));
  await p.addInitScript((seed) => { let n = seed; Math.random = () => ((n = (n * 16807) % 2147483647) / 2147483647); }, Number(arg("seed", "7")));
  await p.goto(`${pathToFileURL(path.join(PAGE, "index.html"))}`);
  await p.evaluate(() => document.fonts.ready);
  const seen = new Set();
  /** A picture the first time a kind of screen comes, and its checks every time. */
  const look = async (name, whole = true) => {
    const first = !seen.has(name);
    seen.add(name);
    if (first && OUT) await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    const got = await p.evaluate(() => {
      const all = [...document.querySelectorAll("main *")].filter((e) => e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true);
      const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
      const word = all.filter((e) => !e.children.length && e.textContent.trim());
      const main = [...document.querySelectorAll("main .sticky.bottom-0 button")].pop()?.getBoundingClientRect();
      const bars = [...document.querySelectorAll("[data-bar]")].map((x) => Number(x.dataset.bar) + [...x.querySelectorAll("[data-share]")].reduce((t, s) => t + Number(s.dataset.share), 0));
      const night = document.querySelector("[data-night]");
      return {
        wide: document.scrollingElement.scrollWidth > innerWidth + 1,
        cut: word.filter((e) => e.scrollWidth > e.clientWidth + 1 && ["hidden", "clip"].includes(getComputedStyle(e).overflowX)).map(text),
        off: word.filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
        small: all.filter((e) => e.matches("button")).filter((e) => ((r) => r.height < 44 || r.width < 44)(e.getBoundingClientRect())).map(text),
        button: main ? main.bottom <= innerHeight + 1 && main.top >= 0 : null,
        bars: bars.filter((x) => x !== 100),
        night: night ? Number(night.dataset.night) - [...document.querySelectorAll("[data-card]")].reduce((t, c) => t + Number(c.dataset.made), 0) : 0,
        tall: document.scrollingElement.scrollHeight,
      };
    });
    const over = first ? await overlapsIn(p, Math.max(H, got.tall)) : [];
    for (const [k, v] of Object.entries({ "too wide": got.wide, cut: got.cut.length && got.cut, off: got.off.length && got.off, broken: got.broken.length && got.broken, small: got.small.length && got.small, "button out of sight": got.button === false, "bar isn't $100": got.bars.length && got.bars, "night isn't its cards": got.night, over: over.length && over.map((o) => o.join(" / ")) })) if (v) note(`${name}: ${k} ${v === true ? "" : JSON.stringify(v)}`);
    if (first && OUT && whole && got.tall > H + 8) {
      const at = await p.evaluate(() => scrollY);
      await p.setViewportSize({ width: W, height: got.tall });
      await p.screenshot({ path: path.join(OUT, `${name}-whole.png`) });
      await p.setViewportSize({ width: W, height: H });
      await p.evaluate((y) => { scrollTo({ top: y, behavior: "instant" }); }, at);
    }
    return got.tall;
  };
  const at = () => p.evaluate(() => document.querySelector("main").dataset.at);
  const foot = () => p.locator("main .sticky.bottom-0 button").last();
  const settled = () => p.waitForFunction(() => { const f = document.querySelector("main .sticky.bottom-0"); return !f || getComputedStyle(f).pointerEvents !== "none"; }).then(() => p.waitForTimeout(620));
  const play = async (way) => {
    let taps = 1, n = 0, sum = 0;
    const t0 = Date.now();
    for (;;) {
      const where = await at();
      if (where === "buy") {
        await p.waitForTimeout(n ? 1200 : 450);
        await look(`${way}-buy${n ? (way === "keep" ? "-again" : "-next") : "-first"}`);
        while (await foot().isDisabled()) {
          const open = await p.locator("[data-buy]:not([data-off]):not([aria-pressed=true])").evaluateAll((l) => l.map((e) => ({ name: e.dataset.buy, cost: Number(e.querySelector("[data-tag]").dataset.tag) })));
          if (!open.length) { note(`${way}: nobody to buy before Episode ${n + 2}`); return; }
          // Somebody they can buy is always in sight.
          if (!(await p.evaluate(() => { const top = document.querySelector("[data-plate]").getBoundingClientRect().bottom, foot = document.querySelector("[data-foot]").getBoundingClientRect().top; return [...document.querySelectorAll("[data-buy]:not([data-off]):not([aria-pressed=true])")].some((e) => ((r) => r.top > top - 20 && r.top + r.width < foot)(e.getBoundingClientRect())); }))) note(`${way} ${n ? n + 1 : 2}: nobody in sight to buy`);
          const pick = PICK === "dear" ? open[0] : PICK === "cheap" ? open[open.length - 1] : n || (await p.locator("[data-share]").count()) ? open[Math.floor(open.length / 2)] : open[1] ?? open[0];
          await p.locator(`[data-buy="${pick.name}"]`).click();
          taps++;
          await p.waitForTimeout(700);
          await look(`${way}-buy-${await p.locator("[data-share]").count()}`);
        }
        await p.waitForTimeout(450);
        await look(`${way}-buy-full`);
        await foot().click();
        taps++;
      } else if (where === "night") {
        n = await p.evaluate(() => Number(document.querySelector("main").dataset.next) - 1);
        if (!seen.has(`${way}-moving`)) { seen.add(`${way}-moving`); await p.waitForTimeout(480); if (OUT) await p.screenshot({ path: path.join(OUT, `${way}-night-moving.png`) }); }
        await settled();
        const before = sum;
        sum += await p.evaluate(() => Number(document.querySelector("[data-night]").dataset.night));
        const total = await p.evaluate(() => Number(document.querySelector("[data-total=you] [data-to]")?.dataset.to ?? NaN));
        // (At the finale they're how things stood before it.)
        const want = (await foot().innerText()) === "Who won?" ? before : sum;
        if (total !== want) note(`${way} ${n}: the total says ${total}, the nights ${want}`);
        const gone = await p.locator("[data-back-to-you]").count();
        await look(`${way}-night${gone ? "-went-home" : ""}${n === 13 ? "-finale" : ""}`);
        if (!seen.has(`${way}-theirs`) && n > 3 && n < 13) { await p.locator("[data-who=kim]").click(); await p.waitForTimeout(250); await look(`${way}-theirs`); await p.locator("[data-who=kim]").click(); }
        if (n === 5 && OUT) { await p.reload(); await p.waitForTimeout(300); if ((await at()) !== "night" || (await p.evaluate(() => Number(document.querySelector("main").dataset.next) - 1)) !== 5) note(`${way}: a reload lost its place`); }
        await foot().click();
        taps++;
      } else if (where === "end") {
        await p.waitForTimeout(1000);
        const total = await p.evaluate(() => Number(document.querySelector("[data-total=you] [data-to]").dataset.to));
        if (total !== sum) note(`${way} end: ${total} against ${sum}`);
        await look(`${way}-end`);
        console.log(`${way}: ${await p.locator("h1").innerText()}, you ${total}, ${taps} taps, ${Math.round((Date.now() - t0) / 1000)} s`);
        return;
      } else return note(`${way}: on ${where}`);
    }
  };
  await p.waitForTimeout(2300);
  await look("start");
  const ways = arg("ways", "keep,fresh").split(",");
  if (ways[0] !== "none") {
    await p.locator(`button[data-way=${ways[0]}]`).click();
    await play(ways[0]);
  }
  if (ways[1]) {
    await foot().locator("xpath=preceding-sibling::button").first().click();
    await play(ways[1]);
  }
  // ---------- a quick hand, and a frame that keeps nothing ----------
  const state = () => p.evaluate(() => { const m = document.querySelector("main"); return { at: m.dataset.at, next: m.dataset.next ?? null, have: [...m.querySelectorAll(".sticky.top-0 [data-share]")].length, left: Number(m.querySelector("[data-left]")?.dataset.left ?? NaN) }; });
  const is = (what, got, want) => JSON.stringify(got) === JSON.stringify(want) || note(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  const free = () => p.locator("[data-buy]:not([data-off]):not([aria-pressed=true])");
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(300);
  await p.locator("button[data-way=keep]").dblclick();
  await p.waitForTimeout(500);
  is("a second tap on a way buys nobody", await state(), { at: "buy", next: "2", have: 0, left: 100 });
  await free().last().dblclick();
  await p.waitForTimeout(450);
  is("a second tap on a face doesn't put them back", (await state()).have, 1);
  for (let i = 0; i < 2; i++) { await free().nth(await free().count() - 1).click(); await p.waitForTimeout(450); }
  const three = await state();
  is("three bought", [three.at, three.have], ["buy", 3]);
  await p.locator("[data-buy][data-off]").first().click();
  is("somebody tapped with the team full", await state(), three);
  await p.locator("[data-double]").nth(2).click();
  const back = p.locator("header button").first();
  await back.click();
  is("Back puts the double where it was", await p.locator("[data-double]").first().getAttribute("aria-pressed"), "true");
  for (let i = 2; i >= 0; i--) { await back.click(); is(`Back, ${i} left`, (await state()).have, i); }
  await back.click();
  is("Back to the start", (await state()).at, "start");
  await back.click();
  await p.waitForTimeout(450);
  is("and back to it", await state(), { at: "buy", next: "2", have: 0, left: 100 });
  for (let i = 0; i < 3; i++) { await free().nth(await free().count() - 1).click(); await p.waitForTimeout(450); }
  await foot().dblclick();
  await settled();
  is("a second tap on Play plays one", [(await state()).at, (await state()).next], ["night", "3"]);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(300);
  await p.locator("button[data-way=fresh]").click();
  await p.waitForTimeout(450);
  for (let i = 0; i < 3; i++) { await free().nth(Math.floor((await free().count()) / 2)).click(); await p.waitForTimeout(450); }
  await foot().click();
  await settled();
  await foot().dblclick();
  await p.waitForTimeout(500);
  is("a second tap on Buy plays nothing", [(await state()).at, (await state()).next], ["buy", "3"]);
  // (A file's frame may not read the files beside it, so this one's served.)
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };
  const server = http.createServer((q, r) => {
    const at = q.url.split("?")[0];
    if (at === "/frame") return r.setHeader("content-type", "text/html").end('<!DOCTYPE html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts" src="/index.html"></iframe>');
    const file = path.join(PAGE, path.normalize(at));
    if (!file.startsWith(PAGE) || !fs.existsSync(file)) return r.writeHead(404).end();
    r.setHeader("content-type", TYPES[path.extname(file)] ?? "application/octet-stream").setHeader("access-control-allow-origin", "*").end(fs.readFileSync(file));
  });
  const port = await listen(server);
  const home = `http://127.0.0.1:${port}`;
  await p.goto(`${home}/frame`);
  await p.waitForTimeout(600);
  const f = p.frames()[1];
  await f.locator("button[data-way=keep]").click();
  await p.waitForTimeout(450);
  for (let i = 0; i < 3; i++) { await f.locator("[data-buy]:not([data-off]):not([aria-pressed=true])").last().click(); await p.waitForTimeout(450); }
  await f.locator("main .sticky.bottom-0 button").last().click();
  await p.waitForTimeout(1500);
  is("in a frame that keeps nothing", await f.evaluate(() => document.querySelector("main").dataset.at), "night");
  server.close();
  for (const x of asked) if (x.startsWith(home)) asked.delete(x);
  if (asked.size) note(`asked the network for ${[...asked].join(" ")}`);
  await b.close();
  for (const x of new Set(bad)) console.log(`  ${x}`);
  console.log(bad.length ? `${new Set(bad).size} to look at` : "clean");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e, bad.join("\n")); process.exit(1); });
