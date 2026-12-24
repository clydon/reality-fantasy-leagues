// A show's Episodes tab, checked on the real route (docs/PLAN-episodes-tab.md): nothing past a viewer's mark leaves the server or is on the
// page; each thing the old tab had is in its new home; a person's lines add up to their number, and your team to its total;
// an episode still to come says who's still in as far as they've seen and no more; an episode arrives once, and never on a return visit; no name
// or count is broken across two lines on any episode, at 390 and 320 ("7 PEO PLE"); what the page is drawn from is asked for with the show's own
// reads, what's under it once it's there, and from Tonight all of it quietly beforehand, so a tap finds it (2026-12-22: the tab was 2 s slower).
// And a swipe turns the page, by a real finger: both ways, half of one, a flick, a thumb that's reading, one begun on the strip or the screen's edge, the
// ends, one not seen yet, where it lands, Back after three, Fix kept on, a sheet's own, the foot's way and the keys, less motion, and what's asked for.
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete|after
//   BASE=http://localhost:3031 node scripts/dev-test/check-episodes-tab.js [--who=alex,casey,sam] [--only=swipe]
//
// The server on the world's clock (tonight-lab-world.js's header). zt people only; reads, never writes. Exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, finger, BASE } = require("./browser");

const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const swipeOnly = process.argv.includes("--only=swipe");
const people = swipeOnly ? [] : ((process.argv.find((a) => a.startsWith("--who=")) || "").slice(6) || "alex,casey,sam").split(",");
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 300)})`}`);
};
const num = (s) => Number(s.replace("−", "-").replace("+", ""));

/** The page's clock at the world's. */
const onTheClock = (page) =>
  page.addInitScript((by) => {
    const D = Date;
    window.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + by);
      }
      static now() {
        return D.now() + by;
      }
    };
  }, Date.parse(C.at) - C.set);

/** A swipe turns the page (docs/PLAN-episodes-tab.md, "The swipe"). */
async function swipes() {
  const url = `${BASE}/show/${W.seasonId}`;
  const { page, close, quiet } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true, beside: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const asked = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (r.method() === "GET" && u.pathname.startsWith("/api/")) asked.push(...(u.pathname === "/api/screen" ? u.searchParams.getAll("p") : [u.pathname]).map((p) => p.replace(/\?.*/, "").replace(/^\/api\/seasons\/[\w-]+/, "")));
  });
  try {
    await onTheClock(page);
    const f = await finger(page);
    const now = () => page.evaluate(() => ({ n: Number(document.querySelector("[data-page]:not([aria-hidden])").dataset.page) + 1, head: Number(document.querySelector("[data-episode-head]").dataset.episodeHead), lit: Number(document.querySelector("[data-season-strip] [aria-current]")?.dataset.stripEp), drawn: [...document.querySelectorAll("[data-page]")].map((x) => Number(x.dataset.page) + 1), y: Math.round(scrollY), pulled: new DOMMatrix(getComputedStyle(document.querySelector("[data-swipe-pages] > div")).transform).e }));
    /** Every page beside this one that can be is drawn. */
    const ready = async () => {
      await page.waitForFunction(() => {
        const at = Number(document.querySelector("[data-page]:not([aria-hidden])")?.dataset.page);
        const last = [...document.querySelectorAll("[data-season-strip] button[data-strip-ep]")].length - 1;
        const drawn = [...document.querySelectorAll("[data-page]")].map((x) => Number(x.dataset.page));
        return Number.isFinite(at) && [at - 1, at + 1].every((i) => i < 0 || i > last || drawn.includes(i));
      }, null, { timeout: 60000 });
      await page.waitForTimeout(400);
    };
    const landed = () => page.waitForFunction(() => !document.querySelector("[data-turning]"), null, { timeout: 10000 });
    const turn = async (way, o = {}) => {
      await f.drag(way < 0 ? [90, 520] : [300, 520], way < 0 ? [330, 528] : [60, 528], { ms: 220, ...o });
      await page.waitForTimeout(80);
      await landed();
    };
    await page.goto(`${url}/cast`, { waitUntil: "load" });
    await page.locator('[data-loaded] [data-tab="cast"]').waitFor({ timeout: 60000 });
    await quiet();
    asked.length = 0;
    await page.goto(`${url}/episodes`, { waitUntil: "load" });
    await page.locator("[data-loaded] [data-record]").first().waitFor({ timeout: 60000 });
    await ready();
    const { n } = await now();
    const boxes = await page.locator("[data-season-strip] button[data-strip-ep]").count();
    const entries = await page.evaluate(() => history.length);

    // What it cost to open: the one beside your last, and nothing about one you haven't seen.
    check(asked.filter((p) => /^\/record\/\d+$/.test(p)).sort().join() === [`/record/${n}`, `/record/${n - 1}`].sort().join(), "swipe: opening asks for that episode and the one before it, no other", asked.filter((p) => /^\/record/.test(p)));
    asked.length = 0;

    // Half of one, held: it follows the finger with the next beside it, and goes back. All of one: there.
    await f.drag([120, 520], [270, 526], { ms: 300, hold: 150, keep: true });
    const mid = await now();
    const title = await page.evaluate(() => Math.round(document.querySelector("[data-title][aria-hidden]").getBoundingClientRect().right));
    check(mid.pulled > 120 && mid.pulled < 160 && title > 100, "swipe: the page follows the finger, the next one's title with it", { ...mid, title });
    await f.up();
    await landed();
    check((await now()).n === n, "swipe: half of one goes back");
    await turn(-1);
    const back = await now();
    check(back.n === n - 1 && back.head === n - 1 && back.lit === n - 1, `swipe: a whole one is Ep ${n - 1}, its title and its box`, back);
    check((await page.locator("p[data-said]").textContent()).startsWith(`Episode ${n - 1}`), "swipe: and it's said to whoever hears the page", await page.locator("p[data-said]").textContent());
    await ready();
    await turn(1);
    check((await now()).n === n, "swipe: the other way is back again");
    await ready();
    await f.drag([150, 520], [215, 522], { ms: 60, steps: 5 });
    await page.waitForTimeout(80);
    await landed();
    check((await now()).n === n - 1, "swipe: a flick is enough", await now());
    await ready();

    // A thumb that's reading; the strip's own; the side of the screen, which is the phone's.
    await f.drag([200, 700], [262, 240], { ms: 260 });
    await page.waitForTimeout(900);
    const read = await now();
    check(read.n === n - 1 && read.y > 250 && read.pulled === 0, "swipe: a thumb that's reading only scrolls, however it drifts", read);
    await page.evaluate(() => scrollTo(0, 0));
    const rail = () => page.locator("[data-season-strip]").evaluate((el) => Math.round(el.scrollLeft));
    const was = await rail();
    await f.drag([120, 95], [330, 97], { ms: 220 });
    await page.waitForTimeout(700);
    check((await now()).n === n - 1 && was - (await rail()) > 80, "swipe: one on the strip moves the strip", { was, is: await rail() });
    await f.drag([6, 520], [330, 524], { ms: 220 });
    await page.waitForTimeout(500);
    check((await now()).n === n - 1, "swipe: one from the side of the screen is the phone's own");

    // Where it lands: at the top of the new one from far down this one, and this one where it was left.
    await page.evaluate(() => scrollTo(0, 1100));
    await page.waitForTimeout(200);
    await turn(1);
    const top = await page.evaluate(() => ({ y: scrollY, title: document.querySelector("h1").getBoundingClientRect().top, picture: document.querySelector("[data-page]:not([aria-hidden])").getBoundingClientRect().top }));
    check((await now()).n === n && top.y === 0 && top.title > 0 && top.picture < 844, "swipe: from far down, it lands at the top of the next, its title and picture in view", top);
    await ready();
    await turn(-1);
    check(Math.abs((await now()).y - 1100) < 2, "swipe: and back, where you left it", await now());
    await page.evaluate(() => scrollTo(0, 0));

    // Three, and Back is where you came from.
    await ready();
    for (let i = 0; i < 2; i++) {
      await turn(-1);
      await ready();
    }
    check((await page.evaluate(() => history.length)) === entries && (await now()).n === n - 3, "swipe: none of it is a step of Back", await now());

    // Fix stays on; a sheet's own swipe is the sheet's.
    await page.locator("[data-page]:not([aria-hidden])").evaluate(() => scrollTo(0, 0));
    await page.locator('[data-title]:not([aria-hidden]) [data-fix-something]').click();
    await page.locator("[data-fixing]").waitFor();
    await turn(1);
    check((await now()).n === n - 2 && (await page.locator("[data-fixing]").count()) === 1 && (await page.locator('[data-title]:not([aria-hidden]) [data-fix-something][aria-pressed="true"]').count()) === 1, "swipe: Fix stays on");
    await page.locator('[data-title]:not([aria-hidden]) [data-fix-something]').click();
    await ready();
    await page.locator("[data-page]:not([aria-hidden]) [data-person]").first().click();
    await page.locator("[data-record-night]").waitFor();
    await page.waitForTimeout(500);
    await f.drag([90, 700], [330, 704], { ms: 220 });
    await page.waitForTimeout(500);
    // (The browser may take it for its own Back, which closes the sheet: that's the browser's, on any sheet.)
    check((await now()).n === n - 2 && (await now()).pulled === 0, "swipe: over a sheet, the page under it stays", await now());
    if (await page.locator("[data-record-night]").count()) await page.keyboard.press("Escape");
    await page.locator("[data-record-night]").waitFor({ state: "detached" });

    // The arrow keys, and the foot's way.
    await page.waitForTimeout(400);
    // How far across the page, the title and the lit box are, a frame at a time, until it's there.
    const across = page.evaluate(() => new Promise((ok) => {
      const at = (el) => new DOMMatrix(getComputedStyle(el).transform).e;
      const [pages, lit] = [document.querySelector("[data-swipe-pages] > div"), document.querySelector("[data-strip-lit]")];
      const title = document.querySelector("[data-episode-head] > div");
      const [box, seen, began] = [document.querySelector("[data-season-strip] [aria-current]").getBoundingClientRect().left, [], performance.now()];
      const look = () => {
        const on = !!document.querySelector("[data-turning]");
        if (on) seen.push([at(pages), at(title), getComputedStyle(lit).display === "none" ? null : lit.getBoundingClientRect().left - box].map((x) => x && Math.round(x)));
        if ((!on && seen.length) || performance.now() - began > 5000) ok(seen);
        else requestAnimationFrame(look);
      };
      look();
    }));
    await page.keyboard.press("ArrowRight");
    const way = await across;
    await landed();
    check((await now()).n === n - 1, "swipe: the arrow keys do it", await now());
    check(way.some(([p]) => p < -40) && way.every(([p, t, l]) => Math.abs(p - t) <= 2 && l !== null), "swipe: and the title and the lit box go with the page", way);
    await ready();
    const foot = page.locator("[data-page]:not([aria-hidden]) [data-neighbours]");
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await foot.waitFor({ timeout: 30000 });
    check((await foot.innerText()).replace(/\s+/g, " ") === `Episode ${n - 2} Episode ${n}`, "swipe: the foot has the ones either side by name", await foot.innerText());
    await foot.locator(`[data-beside-ep="${n}"]`).click();
    await page.waitForTimeout(80);
    await landed();
    check((await now()).n === n && (await now()).y === 0, "swipe: and one of them is there at its top", await now());
    await ready();

    // The ends; and one that isn't seen yet, which says so and asks nothing.
    if (boxes > n) {
      asked.length = 0;
      await turn(1);
      const next = page.locator("[data-page]:not([aria-hidden]) [data-not-seen]");
      check((await now()).n === n + 1 && (await next.count()) === 1 && (await page.locator("h1").innerText()).toLowerCase() === `episode ${n + 1}`, "swipe: one you haven't seen is a page like any other, without its title", await page.locator("h1").innerText());
      await quiet();
      check(!asked.some((p) => p.endsWith(`/${n + 1}`)), "swipe: and nothing is asked about it", asked);
      await ready();
    }
    await f.drag([330, 520], [40, 524], { ms: 260, hold: 60, keep: true });
    const end = await now();
    check(end.pulled < -20 && end.pulled > -64, "swipe: at the last it gives a little", end);
    await f.up();
    await landed();
    check((await now()).n === boxes && (await now()).pulled === 0, "swipe: and comes back");
    await page.locator('[data-strip-ep="1"]').click();
    await page.locator('[data-page="0"]:not([aria-hidden]) [data-record]').waitFor({ timeout: 30000 });
    await f.drag([60, 520], [340, 524], { ms: 260, hold: 60, keep: true });
    const first = await now();
    check(first.pulled > 20 && first.pulled < 64, "swipe: and so it does at the first", first);
    await f.up();
    await landed();
    check((await now()).n === 1, "swipe: which is where it stays");
    await page.goBack();
    await page.locator('[data-tab="cast"]').waitFor({ timeout: 30000 });
    check(/\/cast$/.test(page.url()), "swipe: Back is where you came from, after all of them", page.url());

    // Five in a row on a phone that has kept nothing: what's asked for, and never more than three drawn.
    await page.evaluate(() => new Promise((ok) => indexedDB.databases().then((all) => Promise.all(all.map((d) => new Promise((r) => ((q) => (q.onsuccess = q.onerror = q.onblocked = r))(indexedDB.deleteDatabase(d.name))))).then(ok))));
    asked.length = 0;
    await page.goto(`${url}/episodes`, { waitUntil: "load" });
    await page.locator("[data-loaded] [data-record]").first().waitFor({ timeout: 60000 });
    await ready();
    await quiet();
    asked.length = 0;
    let most = 0;
    for (let i = 0; i < 5; i++) {
      await f.drag([90, 520], [330, 528], { ms: 200 });
      for (let k = 0; k < 6; k++) {
        most = Math.max(most, (await now()).drawn.length);
        await page.waitForTimeout(80);
      }
      await landed();
      await ready();
    }
    // (What was said on an episode is asked for with its shapes, each once.)
    const talk = asked.filter((p) => /^\/talk\/\d+$/.test(p));
    const five = asked.filter((p) => !talk.includes(p));
    check(new Set(talk).size === talk.length, "swipe: and what was said on each once", talk);
    check((await now()).n === n - 5 && most <= 3, "swipe: five in a row, and never more than three drawn", { most, ...(await now()) });
    const shapes = five.filter((p) => /^\/record\/\d+$/.test(p));
    check(shapes.length <= 6 && new Set(shapes).size === shapes.length && five.length - shapes.length <= 1, "swipe: they ask for each episode ahead once, and nothing else", five);
    check(!errors.length, "swipe: no page errors", errors);
  } finally {
    await close();
  }

  // Less motion: the same swipe changes the page, with nothing drawn beside it and nothing sliding.
  const calm = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true, beside: true });
  try {
    await onTheClock(calm.page);
    const f = await finger(calm.page);
    await calm.page.goto(`${url}/episodes`, { waitUntil: "load" });
    await calm.page.locator("[data-loaded] [data-record]").first().waitFor({ timeout: 60000 });
    await calm.quiet();
    const n = Number(await calm.page.locator("[data-record]").getAttribute("data-record"));
    await f.drag([90, 520], [330, 528], { ms: 220, keep: true });
    check((await calm.page.locator("[data-page]").count()) === 1 && (await calm.page.locator("[data-turning]").count()) === 0, "swipe, less motion: nothing slides");
    await f.up();
    await calm.page.locator(`[data-record="${n - 1}"]`).waitFor({ timeout: 15000 });
    check((await calm.page.locator("[data-page]").count()) === 1, `swipe, less motion: and it's Ep ${n - 1}`);
  } finally {
    await calm.close();
  }
}

(async () => {
  for (const who of people) {
    const { page, close } = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true });
    await onTheClock(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    try {
      const get = (p) => page.evaluate(async (u) => { const r = await fetch(u); return { status: r.status, body: await r.json().catch(() => null) }; }, `/api/seasons/${W.seasonId}${p}`);
      await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "load" });
      await page.locator("[data-record]").first().waitFor({ timeout: 60000 });
      const n = Number(await page.locator("[data-record]").getAttribute("data-record"));
      // What's under it comes after it, in a place held for it.
      check((await page.locator("[data-foot-held], [data-foot]").count()) === 1, `${who}: the foot's place is there with the episode`);
      await page.locator("[data-foot]").waitFor({ timeout: 30000 });

      // Nothing past the mark.
      const rec = (await get("/record")).body;
      check(rec.mark === n, `${who}: opens on their last episode (${n})`, rec.mark);
      check(rec.facts.every((f) => f.ep <= n) && Object.keys(rec.game?.nights ?? {}).every((e) => +e <= n), `${who}: the read stops at Ep ${n}`);
      check((await get(`/record/${n + 1}`)).status === 403, `${who}: Ep ${n + 1}'s shapes are refused`);
      check(!!rec.game === (who !== "casey"), `${who}: ${who === "casey" ? "no game's points for a watcher" : "their game's points"}`);

      // Its homes.
      const has = async (sel, what) => check((await page.locator(sel).count()) > 0, `${who}: ${what}`);
      await has('[data-season-strip="slim"] [aria-current]', "the strip, on this episode");
      await has('[data-record] [data-moment*=":out:"]', "who left");
      await has("[data-everyone] [data-person]", "everyone's night");
      await has("[data-what-happened], [data-no-recap]", "what happened, or the ask for it");
      await has("[data-how-was-it] [data-gif-row]", "how was it, and the GIFs");
      await has("[data-composer]", "the box to say something about it");
      check((await page.locator("[data-ep-discuss]").count()) === 0, `${who}: no door to Chat from it`);
      await has("[data-foot] [data-replay-reveal]", "the reveal again");
      check((await page.locator("[data-foot-games]").count() > 0) === (who !== "casey"), `${who}: your games that night, for a player`);

      // Lines add up.
      if (rec.game) {
        const cards = await page.locator("[data-everyone] [data-person]").evaluateAll((els) => els.map((el) => ({ who: el.dataset.person, yours: !!el.querySelector("[data-yours]"), n: el.querySelector("span .type-num")?.textContent, lines: [...el.querySelectorAll("[data-chip] .type-num, [data-more] .type-num")].map((b) => b.textContent) })));
        // What's on the card and nothing else: what leaving cost, and what the lines past the last come to, are lines too.
        const off = cards.filter((c) => Math.abs(num(c.n) - c.lines.reduce((t, l) => t + num(l), 0)) > 0.001);
        check(!off.length, `${who}: every card's lines add up to its number`, off);
        const total = num(await page.locator("[data-your-total]").first().textContent());
        check(Math.abs(total - cards.filter((c) => c.yours).reduce((t, c) => t + num(c.n), 0)) < 0.001, `${who}: your team adds up to ${total}`);
      }

      // Another episode, by the strip; then one past the mark.
      await page.locator('[data-strip-ep="3"]').click();
      await page.locator('[data-record="3"]').waitFor({ timeout: 30000 });
      check(true, `${who}: a tap on the strip turns the page to Ep 3`);
      const next = page.locator(`[data-strip-ep="${n + 1}"]`);
      if (await next.count()) {
        await next.click();
        await page.locator("[data-not-seen]").waitFor({ timeout: 15000 });
        // Everyone still in at their mark, whatever happens to them in it: a face missing would give it away as surely as a word.
        const left = new Set(rec.facts.filter((f) => f.kind === "elimination").map((f) => f.name));
        const should = Object.keys(rec.photos).filter((x) => !left.has(x)).sort();
        await page.locator("[data-still-in]").waitFor({ timeout: 15000 });
        const faces = await page.locator("[data-still]").evaluateAll((els) => els.map((el) => ({ name: el.dataset.still, yours: !!el.querySelector("[data-yours]") })));
        check(JSON.stringify(faces.map((f) => f.name).sort()) === JSON.stringify(should), `${who}: Ep ${n + 1} shows the ${should.length} still in as far as they've seen`, faces);
        const team = Number((await page.locator("[data-still-yours] b").count()) ? (await page.locator("[data-still-yours] b").innerText()).split(" ")[0] : 0);
        check(faces.filter((f) => f.yours).length === team && (who === "casey" ? !team : team > 0), `${who}: theirs are marked (${team})`, faces);
        const rows = (await get(`/episodes?couch=${W.couchId}`)).body.episodes.filter((e) => e.number > n);
        check(rows.every((e) => !e.title && !e.summary && !e.headline && !e.out?.length), `${who}: and nothing of it leaves the server, its title included`, rows);
      }
      // A link to one, from another tab: Back goes there.
      await page.goto(`${BASE}/show/${W.seasonId}/episodes?page=ep2`, { waitUntil: "load" });
      await page.locator('[data-record="2"]').waitFor({ timeout: 60000 });
      check(true, `${who}: ?page=ep2 opens Ep 2`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${who}: nothing wider than the screen`);
      check(!errors.length, `${who}: no page errors`, errors);
    } finally {
      await close();
    }
  }
  // An episode arrives once: the first time it's news, and never on a return visit, nor on an older one.
  if (people.includes("alex")) {
    const { page, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true });
    try {
      const plays = async (q = "") => {
        await page.goto(`${BASE}/show/${W.seasonId}/episodes${q}`, { waitUntil: "load" });
        await page.locator("[data-record]").first().waitFor({ timeout: 60000 });
        return (await page.locator("[data-record][data-arrives]").count()) > 0;
      };
      // (A phone's first look may come before the animations have loaded, and is then simply still: the older episode loads them.)
      check(!(await plays("?page=ep3")), "arrives: an older episode is simply there");
      await page.locator("[data-strip-ep]").last().waitFor();
      const at = Number(await page.locator("[data-season-strip] [data-strip-ep]:has(img)").last().getAttribute("data-strip-ep"));
      await page.waitForTimeout(1500);
      await page.locator(`[data-strip-ep="${at}"]`).click();
      await page.locator(`[data-record="${at}"]`).waitFor({ timeout: 30000 });
      check((await page.locator("[data-record][data-arrives]").count()) > 0, `arrives: Ep ${at} plays the first time`);
      check(!(await plays()), "arrives: and never on a return visit");
    } finally {
      await close();
    }
  }
  if (people.includes("alex")) {
    const asks = (page) => {
      const log = [];
      const names = (u) => (u.pathname === "/api/screen" ? u.searchParams.getAll("p") : [u.pathname]).map((p) => p.replace(/\?.*/, "").replace(/^\/api\/seasons\/[\w-]+/, ""));
      page.on("request", (r) => {
        const u = new URL(r.url());
        if (r.method() === "GET" && u.pathname.startsWith("/api/")) log.push({ r, at: Date.now(), end: null, names: names(u) });
      });
      for (const e of ["requestfinished", "requestfailed"]) page.on(e, (r) => log.filter((l) => l.r === r).forEach((l) => (l.end = Date.now())));
      return log;
    };
    const FIRST = (n) => ["/record", `/record/${n}`, `/talk/${n}`, "/fixes"];
    for (const way of ["address", "tonight"]) {
      const { page, close, quiet } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true });
      try {
        const log = asks(page);
        const shown = page.locator("[data-loaded] [data-record]").first();
        if (way === "address") {
          await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "commit" });
          await shown.waitFor({ timeout: 60000 });
          const at = Date.now();
          const n = await shown.getAttribute("data-record");
          const first = log.find((l) => l.names.includes("/games"));
          check(FIRST(n).every((x) => first?.names.includes(x)), "asks: the episode's own reads go with the show's, in one call", log.map((l) => l.names));
          await quiet();
          const under = log.filter((l) => l.names.some((x) => /^\/(results|couch-moments|show-changes)\//.test(x)));
          check(under.length > 0 && under.every((l) => l.at > first.end), "asks: and what's under it only after", under.map((l) => [l.names, l.at - at]));
        } else {
          await page.goto(`${BASE}/show/${W.seasonId}/tonight`, { waitUntil: "load" });
          await page.locator('[data-loaded] [data-tab="tonight"]').waitFor({ timeout: 60000, state: "attached" });
          for (let i = 0; i < 60 && !log.some((l) => l.names.includes("/record") && l.end); i++) await page.waitForTimeout(250);
          const ahead = log.find((l) => l.names.includes("/record"));
          check(!!ahead && log.every((l) => l === ahead || l.at > ahead.at || (l.end !== null && l.end <= ahead.at)), "asks: from Tonight, quietly, once everything on it is in", log.map((l) => [l.names, l.at - log[0].at, l.end - log[0].at]));
          await quiet();
          const before = log.length;
          await page.locator('a[href$="/episodes"]').filter({ visible: true }).last().click();
          await shown.waitFor({ timeout: 30000 });
          const n = await shown.getAttribute("data-record");
          check(!log.slice(before).some((l) => l.end === null && FIRST(n).some((x) => x !== "/fixes" && l.names.includes(x))), "asks: so the tap waits for none of it", log.slice(before).map((l) => l.names));
        }
      } finally {
        await close();
      }
    }
  }
  if (people.includes("alex"))
    for (const width of [390, 320]) {
      const { page, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width, height: 844, motion: "reduce", keep: true, patient: true });
      try {
        await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "load" });
        await page.locator("[data-record]").first().waitFor({ timeout: 60000 });
        const last = Number(await page.locator("[data-record]").getAttribute("data-record"));
        const broken = [];
        for (let n = last; n >= 1; n--) {
          if (n < last) await page.locator(`[data-strip-ep="${n}"]`).click();
          await page.locator(`[data-record="${n}"]`).waitFor({ timeout: 30000 });
          broken.push(
            ...(await page.locator("[data-record] button[data-moment] .type-caption").evaluateAll((els, at) =>
              els.flatMap((el) => {
                const out = [];
                const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                for (let t = texts.nextNode(); t; t = texts.nextNode())
                  for (const m of t.data.matchAll(/\S+/g)) {
                    const r = document.createRange();
                    r.setStart(t, m.index);
                    r.setEnd(t, m.index + m[0].length);
                    if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(`Ep ${at}: ${m[0]} in "${el.innerText.replace(/\s+/g, " ")}"`);
                  }
                return out;
              }), n))
          );
        }
        check(!broken.length, `no word broken across two lines in ${last} episodes' rows at ${width}`, broken);
      } finally {
        await close();
      }
    }
  if (swipeOnly || people.includes("alex")) await swipes();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
