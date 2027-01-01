// Dev-only: the salary cap page (cap-play-page.js) played through a whole season by tapping what's on the screen, from its own files with no server. On every
// screen it checks the sums as they're drawn (the bar is the $100, an open place for everybody there is to pick, a night is its three cards, the totals are the
// nights), that nothing's cut, off the edge, over something else or too small to tap, that the button's in sight without scrolling, that there's always somebody in
// sight to pick, and that nothing was asked of the network. Takes the pictures. Then, with --hand, a quick hand: everything tapped twice, Back to the start, Start
// over and back again, and the page in a frame that keeps nothing.
//
//   node scripts/dev-test/cap-play-run.js [--page=<folder>] [--width=412] [--height=760] [--out=<folder for pictures>] [--seed=7] [--hand] [--hand=only]
//       [--pick=middle|dear|cheap|doomed|me]   (who's picked: doomed is whoever goes home soonest, me is "Pick for me" every time)
//       [--change=each|some|never]   (one a night, one every third, or nobody ever)   [--doom=<n>] [--people=<n>]   (as the page was built)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const http = require("http");
const { open } = require("./browser");
const listen = require("./listen");
const { overlapsIn } = require("./overlaps");
const { season } = require("./cap-play-page");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const root = path.join(__dirname, "..", "..");
const PAGE = path.resolve(arg("page", path.join(root, ".ui-atlas", "cap-play", "page")));
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const OUT = arg("out") ? path.resolve(arg("out")) : null;
const PICK = arg("pick", "middle");
const CHANGE = arg("change", "some");
const HAND = process.argv.find((a) => a.startsWith("--hand"));
const S = season({ doom: Number(arg("doom", "0")) });
const outOf = new Map(S.cast.map((c) => [c.name, c.out ?? 99]));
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
    const got = await p.evaluate((W) => {
      const all = [...document.querySelectorAll("main *")].filter((e) => e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true);
      const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
      const word = all.filter((e) => !e.children.length && e.textContent.trim());
      const main = [...document.querySelectorAll("main .sticky.bottom-0 button")].pop()?.getBoundingClientRect();
      const bars = [...document.querySelectorAll("[data-bar]")].map((x) => Number(x.dataset.bar) + [...x.querySelectorAll("[data-share]")].reduce((t, s) => t + Number(s.dataset.share), 0) - 100);
      const night = document.querySelector("[data-night]");
      return {
        // (By the width asked for: a page that's too wide for a phone is shown smaller, and its own width grows with it.)
        wide: document.scrollingElement.scrollWidth > W || innerWidth > W,
        cut: word.filter((e) => e.scrollWidth > e.clientWidth + 1 && ["hidden", "clip"].includes(getComputedStyle(e).overflowX)).map(text),
        off: word.filter((e) => ((r) => r.width && (r.right > W + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
        small: all.filter((e) => e.matches("button")).filter((e) => ((r) => r.height < 44 || r.width < 44)(e.getBoundingClientRect())).map(text),
        button: main ? main.bottom <= innerHeight + 1 && main.top >= 0 : null,
        bars: bars.filter((x) => x !== 0),
        night: night ? Number(night.dataset.night) - [...document.querySelectorAll("[data-card]")].reduce((t, c) => t + Number(c.dataset.made), 0) : 0,
        tall: document.scrollingElement.scrollHeight,
      };
    }, W);
    const over = first ? await overlapsIn(p, Math.max(H, got.tall)) : [];
    for (const [k, v] of Object.entries({ "too wide": got.wide, cut: got.cut.length && got.cut, off: got.off.length && got.off, broken: got.broken.length && got.broken, small: got.small.length && got.small, "button out of sight": got.button === false, "bar isn't the money": got.bars.length && got.bars, "night isn't its cards": got.night, over: over.length && over.map((o) => o.join(" / ")) })) if (v) note(`${name}: ${k} ${v === true ? "" : JSON.stringify(v)}`);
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
  const settled = () => p.waitForFunction(() => { const f = document.querySelector("main .sticky.bottom-0"); return !f || getComputedStyle(f).pointerEvents !== "none"; }).then(() => p.waitForTimeout(620));
  const bar = () => p.evaluate(() => { const b = document.querySelector("[data-plate] [data-bar]"); return { have: [...b.querySelectorAll("[data-share]")].length, open: Number(b.dataset.open), money: [...b.querySelectorAll("[data-money]")].length, left: Number(b.dataset.bar), drops: [...b.querySelectorAll("[data-drop]")].map((e) => ({ name: e.dataset.drop, cost: Number(e.dataset.share) })), narrow: Math.min(...[...b.children].map((e) => e.getBoundingClientRect().width)) }; });
  const free = () => p.locator("[data-buy]:not([data-off]):not([aria-pressed=true])");
  const button = (name) => p.locator("[data-foot] button").filter({ hasText: name });
  const play = async () => {
    let taps = 0, n = 1, sum = 0, most = 0;
    const t0 = Date.now(), name = (x) => `${String(n).padStart(2, "0")}-${x}`, once = (kind) => (seen.has(kind) ? null : kind);
    /** A picture of a kind of screen by what it is, the first time. */
    const see = (kind) => look(once(kind) ?? kind);
    /** Every open place filled, one after the other. */
    const fillAll = async (kind) => {
      for (;;) {
        const b = await bar(), want = Math.min(3, S.cast.filter((c) => (c.out ?? 99) > n).length);
        if (b.have + b.open !== want) note(`${name(kind)}: ${b.have} and ${b.open} open, not ${want}`);
        if (!b.open) return;
        if (b.money !== b.open || b.narrow < 44) note(`${name(kind)}: ${b.open} open and ${b.money} places drawn, the narrowest ${Math.round(b.narrow)}`);
        if ((await button("Watch").count())) note(`${name(kind)}: Watch with a place open`);
        await see(`${kind}-${b.open}-open`);
        if (PICK === "me") { await button("Pick for me").click(); taps++; await p.waitForTimeout(700); if ((await bar()).open) note(`${name(kind)}: Pick for me left a place open`); continue; }
        const l = await free().evaluateAll((l) => l.map((e) => ({ name: e.dataset.buy, cost: Number(e.querySelector("[data-tag]").dataset.tag) })));
        if (!l.length) throw new Error(`${name(kind)}: nobody to pick`);
        // Somebody they can have is always in sight.
        if (!(await p.evaluate(() => { const top = document.querySelector("[data-plate]").getBoundingClientRect().bottom, foot = document.querySelector("[data-foot]").getBoundingClientRect().top; return [...document.querySelectorAll("[data-buy]:not([data-off]):not([aria-pressed=true])")].some((e) => ((r) => r.top > top - 20 && r.top + r.width < foot)(e.getBoundingClientRect())); }))) note(`${name(kind)}: nobody in sight to pick`);
        const pick = PICK === "dear" ? l[0] : PICK === "cheap" ? l[l.length - 1] : PICK === "doomed" ? [...l].sort((a, b) => outOf.get(a.name) - outOf.get(b.name))[0] : n === 1 && !b.have ? l[1] ?? l[0] : l[Math.floor(l.length / (n === 1 ? 2 : 4))];
        await p.locator(`[data-buy="${pick.name}"]`).click();
        taps++;
        await p.waitForTimeout(700);
        const now = await bar();
        if (now.left !== b.left - pick.cost) note(`${name(kind)}: $${b.left} less $${pick.cost} is $${now.left}`);
      }
    };
    /** One of whoever's been yours since before tonight, for somebody else. */
    const changeOne = async (kind, kept) => {
      const b = await bar(), can = b.drops.filter((d) => kept.includes(d.name));
      if (can.length !== kept.length) note(`${name(kind)}: ${can.length} of ${kept.length} can be changed`);
      if (!can.length) return;
      const who = PICK === "cheap" ? can.reduce((a, c) => (c.cost > a.cost ? c : a)) : can.reduce((a, c) => (c.cost < a.cost ? c : a));
      await p.locator(`[data-drop="${who.name}"]`).click();
      taps++;
      await p.waitForTimeout(700);
      if ((await bar()).left !== b.left + who.cost) note(`${name(kind)}: $${who.cost} didn't come back`);
      if (await p.locator(`[data-buy="${who.name}"]`).count()) note(`${name(kind)}: whoever's out is for sale`);
      await fillAll(`${kind}-out`);
      const now = (await bar()).drops.filter((d) => kept.includes(d.name));
      if (now.length) note(`${name(kind)}: a second change offered`);
      await see(`${kind}-done`);
    };
    for (;;) {
      const where = await at();
      if (where === "pick") {
        await p.waitForTimeout(1300);
        await fillAll("first");
        await see("first-full");
        await button("Watch").click();
        taps++;
      } else if (where === "night") {
        n = await p.evaluate(() => Number(document.querySelector("main").dataset.next) - 1);
        if (!seen.has("night-moving")) { seen.add("night-moving"); await p.waitForTimeout(480); if (OUT) await p.screenshot({ path: path.join(OUT, "night-moving.png") }); }
        await settled();
        const before = sum;
        sum += await p.evaluate(() => Number(document.querySelector("[data-night]").dataset.night));
        const total = await p.evaluate(() => Number(document.querySelector("[data-total=you] [data-to]")?.dataset.to ?? NaN)), last = n === S.episodes;
        // (At the finale they're how things stood before it.)
        if (total !== (last ? before : sum)) note(`${name("night")}: the total says ${total}, the nights ${last ? before : sum}`);
        const cards = await p.locator("[data-card]").evaluateAll((l) => l.map((e) => ({ name: e.dataset.card, gone: e.dataset.gone === "true" }))), gone = last ? [] : cards.filter((c) => c.gone).map((c) => c.name), kept = cards.filter((c) => !c.gone).map((c) => c.name);
        if (!last && gone.join() !== cards.filter((c) => outOf.get(c.name) === n).map((c) => c.name).join()) note(`${name("night")}: the wrong people went home`);
        most = Math.max(most, gone.length);
        await see(last ? "night-finale" : gone.length ? `night-${gone.length}-went-home` : "night");
        if (!seen.has("theirs") && n > 3 && !last) { await p.locator("[data-who]").first().click(); await p.waitForTimeout(450); await see("theirs"); await p.locator("[data-who]").first().click(); }
        if (n === 5) { await p.reload(); await p.waitForTimeout(300); if ((await at()) !== "night" || (await p.evaluate(() => Number(document.querySelector("main").dataset.next) - 1)) !== 5) note("a reload lost its place"); }
        const turn = !last && (CHANGE === "each" || (CHANGE === "some" && n % 3 === 1));
        if (last) { await button("Who won?").click(); taps++; }
        else if (gone.length) {
          await button("Pick").click();
          taps++;
          if (!seen.has(`back-${gone.length}`)) { seen.add(`back-${gone.length}`); await p.waitForTimeout(420); if (OUT) await p.screenshot({ path: path.join(OUT, `back-${gone.length}-moving.png`) }); }
          await p.waitForTimeout(1300);
          await fillAll(`home-${gone.length}`);
          await see(`home-${gone.length}-full`);
          // And the change is there besides.
          if (turn && kept.length) await changeOne(`home-${gone.length}-change`, kept);
          await button("Watch").click();
          taps++;
        } else if (turn && (await button("Change one").count())) {
          await button("Change one").click();
          taps++;
          await p.waitForTimeout(700);
          await see("change");
          await changeOne("change", kept);
          await button("Watch").click();
          taps++;
        } else { await button("Watch").click(); taps++; }
      } else if (where === "end") {
        await p.waitForTimeout(1000);
        const total = await p.evaluate(() => Number(document.querySelector("[data-total=you] [data-to]").dataset.to));
        if (total !== sum) note(`end: ${total} against ${sum}`);
        await see("end");
        return console.log(`${PICK}, changes ${CHANGE}: ${await p.locator("h1").innerText()}, you ${total}, ${taps} taps, ${Math.round((Date.now() - t0) / 1000)} s, ${most} home at once at most`);
      } else return note(`on ${where}`);
    }
  };
  await p.waitForTimeout(400);
  if (HAND !== "--hand=only") await play();
  if (HAND) {
  // ---------- a quick hand, and a frame that keeps nothing ----------
  const state = async () => { const b = (await p.locator("[data-plate]").count()) ? await bar() : null; return { ...(await p.evaluate(() => { const m = document.querySelector("main"); return { at: m.dataset.at, next: m.dataset.next }; })), ...(b && { have: b.have, left: b.left }) }; };
  const is = (what, got, want) => JSON.stringify(got) === JSON.stringify(want) || note(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  const back = p.locator("header button").filter({ hasText: "Back" }), over = p.locator("header button").filter({ hasText: "Start over" });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(500);
  is("it opens on picking three", await state(), { at: "pick", next: "2", have: 0, left: 100 });
  is("with nowhere to go back to", await back.count(), 0);
  await free().last().dblclick();
  await p.waitForTimeout(450);
  is("a second tap on a face doesn't put them back", (await state()).have, 1);
  for (let i = 0; i < 2; i++) { await free().last().click(); await p.waitForTimeout(450); }
  const three = await state();
  is("three picked", [three.at, three.have], ["pick", 3]);
  await p.locator("[data-buy][data-off]").first().click();
  is("somebody tapped with the team full", await state(), three);
  for (let i = 2; i >= 0; i--) { await back.click(); is(`Back, ${i} left`, (await state()).have, i); await p.waitForTimeout(60); }
  await p.waitForTimeout(400);
  await button("Pick for me").dblclick();
  await p.waitForTimeout(500);
  is("Pick for me, tapped twice, fills three and plays nothing", [(await state()).at, (await state()).have], ["pick", 3]);
  await back.click();
  is("and Back undoes all of it", (await state()).have, 0);
  for (let i = 0; i < 3; i++) { await p.waitForTimeout(450); await free().last().click(); }
  await p.waitForTimeout(450);
  await button("Watch").dblclick();
  await settled();
  is("a second tap on Watch plays one", await state(), { at: "night", next: "3" });
  if (await button("Change one").count()) {
    await button("Change one").dblclick();
    await p.waitForTimeout(600);
    is("a second tap on Change one does nothing", [(await state()).at, (await state()).next, (await state()).have], ["pick", "3", 3]);
    const drop = p.locator("[data-drop]").first();
    await drop.dblclick();
    await p.waitForTimeout(500);
    is("a second tap on somebody takes out one", (await state()).have, 2);
    await button("Keep").dblclick();
    await p.waitForTimeout(500);
    is("Keep puts them back, and plays nothing", [(await state()).at, (await state()).next, (await state()).have], ["pick", "3", 3]);
    await drop.click();
    await p.waitForTimeout(450);
    await free().first().click();
    await p.waitForTimeout(450);
    is("one changed", [(await state()).have, await p.locator("[data-drop]").count()], [3, 1]);
    await back.click(); await p.waitForTimeout(60); await back.click(); await p.waitForTimeout(60); await back.click();
    is("Back, back and back to the night", (await state()).at, "night");
  } else note("nobody to change after the first episode: another --seed");
  await over.click();
  await p.waitForTimeout(500);
  is("Start over is a new game", await state(), { at: "pick", next: "2", have: 0, left: 100 });
  await back.click();
  is("and Back is the old one", await state(), { at: "night", next: "3" });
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
  for (let i = 0; i < 3; i++) { await f.locator("[data-buy]:not([data-off]):not([aria-pressed=true])").last().click(); await p.waitForTimeout(450); }
  await f.locator("[data-foot] button").last().click();
  await p.waitForTimeout(1500);
  is("in a frame that keeps nothing", await f.evaluate(() => document.querySelector("main").dataset.at), "night");
  server.close();
  for (const x of asked) if (x.startsWith(home)) asked.delete(x);
  }
  if (asked.size) note(`asked the network for ${[...asked].join(" ")}`);
  await b.close();
  for (const x of new Set(bad)) console.log(`  ${x}`);
  console.log(bad.length ? `${new Set(bad).size} to look at` : "clean");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e, bad.join("\n")); process.exit(1); });
