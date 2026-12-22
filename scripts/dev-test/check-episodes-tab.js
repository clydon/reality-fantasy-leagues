// A show's Episodes tab, checked on the real route (docs/PLAN-episodes-tab.md): nothing past a viewer's mark leaves the server or is on the
// page; each thing the old tab had is in its new home; a person's lines add up to their number, and your team to its total;
// an episode still to come says who's still in as far as they've seen and no more; an episode arrives once, and never on a return visit.
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete|after
//   BASE=http://localhost:3031 node scripts/dev-test/check-episodes-tab.js [--who=alex,casey,sam]
//
// The server on the world's clock (tonight-lab-world.js's header). zt people only; reads, never writes. Exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const people = ((process.argv.find((a) => a.startsWith("--who=")) || "").slice(6) || "alex,casey,sam").split(",");
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 300)})`}`);
};
const num = (s) => Number(s.replace("−", "-").replace("+", ""));

(async () => {
  for (const who of people) {
    const { page, close } = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce" });
    await page.addInitScript((by) => {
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
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    try {
      const get = (p) => page.evaluate(async (u) => { const r = await fetch(u); return { status: r.status, body: await r.json().catch(() => null) }; }, `/api/seasons/${W.seasonId}${p}`);
      await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "load" });
      await page.locator("[data-record]").first().waitFor({ timeout: 60000 });
      const n = Number(await page.locator("[data-record]").getAttribute("data-record"));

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
      await has("[data-foot-story]", "what happened, or the ask for it");
      await has("[data-foot] [data-gif-row]", "the GIFs");
      await has("[data-foot] [data-ep-discuss]", "the couch's talk");
      await has("[data-foot] [data-replay-reveal]", "the reveal again");
      check((await page.locator("[data-foot-games]").count() > 0) === (who !== "casey"), `${who}: your games that night, for a player`);

      // Lines add up.
      if (rec.game) {
        const cards = await page.locator("[data-everyone] [data-person]").evaluateAll((els) => els.map((el) => ({ who: el.dataset.person, yours: !!el.querySelector("[data-yours]"), n: el.querySelector("span .type-num")?.textContent, lines: [...el.querySelectorAll("[data-chip] .type-num")].map((b) => b.textContent), out: !!el.querySelector(".bg-live") })));
        const exit = (name) => (rec.game.nights[n].lines.filter(([w, , , x]) => w === name && x).reduce((t, l) => t + l[2], 0));
        const off = cards.filter((c) => Math.abs(num(c.n) - c.lines.reduce((t, l) => t + num(l), 0) - (c.out ? exit(c.who) : 0)) > 0.001);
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
    const { page, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "on" });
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
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
