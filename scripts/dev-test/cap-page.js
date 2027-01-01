/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: the page of "Three people for $100. Change one each episode." (src/new/show/cap), in a real browser on a made-up game (cap-game.js up), in each of the ways somebody
// finds it: before the first episode, after one with a change on offer, one of theirs gone, two gone at once, somebody else's team opened, and the end; for a few people or a dozen.
// Each is pictured at every width and looked over: nothing wider than the phone, no name cut or under 11px, everything to tap a thumb wide, one price to a face, one yellow button,
// and Change one never more than an offer.
//
//   BASE=http://localhost:3187 node scripts/dev-test/cap-page.js --db=restore_<name> --out=<folder outside the repo> [--season=survivor:50] [--people=2,6,12] [--widths=390,360]
//        [--states=before,after,one,two,three,end] [--odd] [--h=760]
//
// `--odd`: some of them called something long, one with no photo (changed on the way to the phone: nothing's written). The app running on that copy is the caller's (dev.sh).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const B = require("./browser.js");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const list = (k, d) => arg(k, d).split(",").filter(Boolean);
const OUT = arg("out"), ODD = process.argv.includes("--odd"), H = Number(arg("h", "760"));
if (!OUT || !path.relative(root, path.resolve(OUT)).startsWith("..")) throw new Error("--out=<a folder outside the repo>: these have real faces in them");
fs.mkdirSync(OUT, { recursive: true });
const STATES = { before: ["--through=1"], after: ["--through=6", "--whole"], one: ["--gone=1"], two: ["--gone=2"], three: ["--gone=3"], end: ["--through=99"] };
const LONG = ["Maximiliana", "Jean-Christophe", "Oluwaseun"];

/** What's wrong with what's on the screen, in the page. */
const LOOK = `(() => {
  const bad = [], box = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.querySelector('[data-league-page]');
  const say = (e) => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 40);
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  if (document.documentElement.scrollWidth > innerWidth) bad.push('wider than the phone: ' + document.documentElement.scrollWidth);
  for (const e of box.querySelectorAll('span, b, small, p, h1, h2, h3')) {
    if (!seen(e) || e.children.length || !e.textContent.trim()) continue;
    const s = getComputedStyle(e), p = e.parentElement;
    if (parseFloat(s.fontSize) < 11) bad.push('small (' + s.fontSize + '): ' + say(e));
    if (e.style.fontSize && s.whiteSpace === 'nowrap' && e.offsetWidth > p.clientWidth + 1) bad.push('runs over: ' + say(e));
    if (s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) bad.push('cut: ' + say(e));
  }
  for (const e of box.querySelectorAll('[data-cap-foot] button, [data-foot] button, [data-cap-step] button, [data-buy], [data-who], [data-cap-card], [data-drop], [data-cap-undo], [data-cap-all], [data-price-row] button'))
    if (seen(e)) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) bad.push('a small thing to tap (' + Math.round(r.width) + ' x ' + Math.round(r.height) + '): ' + say(e)); }
  for (const e of box.querySelectorAll('[data-cap-card], [data-buy], [data-share]')) if (e.querySelectorAll('[data-tag]').length > 1) bad.push('two prices on a face: ' + say(e));
  const yellow = [...box.querySelectorAll('button, a')].filter((e) => seen(e) && e.classList.contains('bg-chyron'));
  if (yellow.length > 1) bad.push('yellow twice: ' + yellow.map(say).join(' / '));
  if (yellow.some((e) => /^change/i.test(say(e)))) bad.push('the change asks');
  const foot = box.querySelector('[data-cap-foot], [data-foot]');
  if (foot && Math.abs(foot.getBoundingClientRect().bottom - innerHeight) > 1) bad.push('the foot is at ' + Math.round(foot.getBoundingClientRect().bottom) + ' of ' + innerHeight);
  return [...new Set(bad)];
})()`;

(async () => {
  let wrong = 0, shots = 0;
  const game = (...a) => execFileSync(process.execPath, [path.join(__dirname, "cap-game.js"), ...a, `--db=${arg("db")}`], { cwd: root, stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1e8 }).toString();
  for (const people of list("people", "2,6,12").map(Number))
    for (const state of list("states", "before,after,one,two,end")) {
      const real = Math.max(people - 5, people > 2 ? 3 : 1);
      game("up", `--season=${arg("season", "survivor:50")}`, ...STATES[state], `--people=${real}`, `--bots=${people - real}`);
      const up = JSON.parse(fs.readFileSync(path.join(root, ".ui-atlas", "cap-game", "up.json"), "utf8"));
      const widths = list("widths", "390,360").map(Number);
      for (const [i, w] of widths.entries()) {
        const o = await B.open({ width: w, height: H, motion: "reduce", worker: false }), { page } = o;
        await page.context().addCookies([...up.cookie.split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: B.BASE })), { name: "gys_tour", value: "off", url: B.BASE }]);
        if (ODD)
          // (The first reads of a screen come as one: src/app/api/screen/route.ts.)
          await page.route(/\/api\/(screen\?|seasons\/[^/]+\/games)/, async (route) => {
            const r = await route.fetch(), d = await r.json();
            for (const g of (d.parts ? d.parts.filter((p) => /\/games\?/.test(p[0])).map((p) => p[2]) : [d]).flatMap((x) => x?.games ?? [])) {
              const had = [...new Set([...(g.cap?.turn?.team ?? []), ...(g.cap?.turn?.gone ?? [])].map((h) => h.id).concat(g.table.find((x) => x.you)?.weeks.at(-1)?.started.map((l) => l.id) ?? []))];
              had.slice(0, 3).forEach((id, k) => { const c = g.cast.find((x) => x.id === id); Object.assign(c, { name: `${LONG[k]} ${c.name.split(" ").at(-1)}`, goesBy: LONG[k] }, k === 1 ? { photo: null } : {}); });
              g.table.filter((x) => !x.you).slice(0, 2).forEach((x, k) => (x.name = ["Bartholomew", "Anne-Marie"][k]));
            }
            await route.fulfill({ response: r, json: d });
          });
        const snap = async (name, full = false) => {
          await page.waitForTimeout(500);
          const bad = await page.evaluate(LOOK);
          for (const b of bad) console.log(`  ${people} people, ${state}, ${name}, ${w}: ${b}`);
          wrong += bad.length;
          shots++;
          await page.screenshot({ path: path.join(OUT, `${String(people).padStart(2, "0")}-${state}-${name}-${w}${ODD ? "-odd" : ""}.png`), fullPage: full });
        };
        const tap = async (sel, wait = 900) => { await page.locator(sel).first().click({ timeout: 15000 }); await page.waitForTimeout(wait); };
        await page.goto(`${B.BASE}/show/${up.seasonId}/game/${up.league}`, { waitUntil: "domcontentloaded", timeout: 180000 });
        await page.waitForSelector("[data-cap-home]", { timeout: 180000 });
        await o.quiet().catch(() => {});
        await snap("1-page");
        if (people > 2 || state === "end") { await page.evaluate("scrollTo(0, document.body.scrollHeight)"); await snap("2-down"); await page.evaluate("scrollTo(0, 0)"); }
        if (state === "after" || state === "end") {
          await tap("[data-who]", 600);
          await snap("3-theirs");
          await page.evaluate("scrollTo(0, 0)");
          await tap("[data-league-tab-button=prices]", 600);
          await snap("4-prices");
          await tap("[data-league-tab-button=mine]", 600);
        }
        if (state !== "end") {
          await tap("[data-cap-pick-open], [data-cap-change]", 1400);
          await snap("5-pick");
        }
        // (What's tapped is kept, so only on the last of them.)
        if (i === widths.length - 1 && state !== "end") {
          const then = async (sel, name) => { await tap(sel, 1800); await snap(name); };
          if (state === "after") await then("[data-drop]", "6-one-out");
          await then("[data-buy]:not([data-off]):not([aria-pressed=true])", "7-one-in");
          if (await page.locator("[data-cap-fill]").count()) await then("[data-cap-fill]", "8-filled");
          await then("[data-cap-done]", "9-and-back");
        }
        wrong += o.errors.length;
        if (o.errors.length) console.log(`  ${people} people, ${state}, ${w}: said in the console: ${o.errors.slice(0, 3).join(" | ")}`);
        await o.close();
      }
      console.log(`${people} people, ${state}: looked at`);
    }
  game("down");
  console.log(`${shots} pictures in ${OUT}; ${wrong ? `${wrong} things wrong` : "nothing wrong"}`);
  process.exit(wrong ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
