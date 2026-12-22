// A show's Episodes tab, checked on the real route (docs/PLAN-episodes-tab.md): nothing past a viewer's mark leaves the server or is on the
// page; each thing the old tab had is in its new home; a person's lines add up to their number, and your team to its total;
// an episode still to come says who's still in as far as they've seen and no more; an episode arrives once, and never on a return visit; no name
// or count is broken across two lines on any episode, at 390 and 320 ("7 PEO PLE"); what the page is drawn from is asked for with the show's own
// reads, what's under it once it's there, and from Tonight all of it quietly beforehand, so a tap finds it (2026-12-22: the tab was 2 s slower).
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
    const { page, close } = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true });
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
      await has("[data-foot-story]", "what happened, or the ask for it");
      await has("[data-foot] [data-gif-row]", "the GIFs");
      await has("[data-foot] [data-ep-discuss]", "the couch's talk");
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
    const FIRST = (n) => ["/record", `/record/${n}`, "/fixes"];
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
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
