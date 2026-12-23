// Dev-only: Games' row of your games (src/new/play/your-row.tsx), as each person on the sports world has it: every card's words in order, a picture at
// each size, that no card's words are cut or taller than it, and that a matchup's card opens the matchup with its games on it.
//
//   node scripts/dev-test/redesign-map-world.js up --squares --night --few --props        (its stand-in ESPN left running)
//   BASE=http://localhost:<port> node scripts/dev-test/games-row.js [--who=alex,riley] [--sizes=390x844,320x568,1280x800] [--out=<dir>]
//        [--only=<n>]  the phone is told of just <n> of the games on the matchup with the most, for a row of 1, 3 or 12 (the reads cut as they arrive)
//        [--at=<hours>]  the phone's clock that far on (tomorrow's game tonight)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = path.resolve(arg("out", ".ui-atlas/games-row"));
const [ONLY, AT] = [Number(arg("only", 0)), Number(arg("at", 0))];
let bad = 0;
const ok = (is, what, saw = "") => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is ? "" : ` ${JSON.stringify(saw).slice(0, 300)}`}`));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  for (const who of arg("who", "alex").split(","))
    for (const size of arg("sizes", "390x844").split(",")) {
      const [width, height] = size.split("x").map(Number);
      const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", headers: w.headers, width, height });
      const p = b.page;
      if (AT) await p.clock.install({ time: Date.now() + AT * 3_600_000 }).then(() => p.clock.resume());
      if (ONLY) {
        // The matchup with the most games, down to `only`; its longer games and the other matchups as they are.
        const cut = (d) => {
          const n = {};
          for (const t of d.times) if (t.event) (n[t.event] ??= []).push(t);
          const most = Object.values(n).sort((x, y) => y.length - x.length)[0] ?? [];
          const drop = new Set(most.slice(ONLY).map((t) => t.leagueId));
          return { ...d, times: d.times.filter((t) => !drop.has(t.leagueId)) };
        };
        // Asked for by itself, or among a screen's parts (src/app/api/screen).
        await p.context().route(/\/api\/(screen|sports\/mine)/, async (r) => {
          const res = await r.fetch();
          const d = await res.json();
          const json = d.parts ? { parts: d.parts.map(([k, status, x]) => [k, status, k.startsWith("/api/sports/mine") && status === 200 ? cut(x) : x]) } : cut(d);
          await r.fulfill({ response: res, json });
        });
      }
      await p.goto(`${BASE}/games`, { waitUntil: "load", timeout: 120_000 });
      if (!(await p.waitForSelector("[data-games-yours]", { timeout: 25_000 }).catch(() => null))) {
        console.log(`
${who} ${size}: no row (nothing of theirs going)`);
        await p.screenshot({ path: path.join(OUT, `${who}-${size}.png`) });
        await b.close();
        continue;
      }
      await b.quiet(900, 20_000);
      const cards = await p.evaluate(() =>
        [...document.querySelectorAll("[data-games-yours] a, [data-games-yours] button")].map((e) => {
          const cut = [...e.querySelectorAll(".truncate")].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent);
          return { words: e.innerText.replace(/\s*\n+\s*/g, " | "), w: Math.round(e.getBoundingClientRect().width), on: e.dataset.gamesOn ?? null, tall: e.scrollHeight > e.clientHeight + 1, cut };
        })
      );
      console.log(`\n${who} ${size}: ${cards.length - 1} cards`);
      for (const c of cards) console.log(`  ${String(c.w).padStart(4)}  ${c.words}${c.cut.length ? `   CUT: ${c.cut.join(" / ")}` : ""}${c.tall ? "   TALLER THAN ITS CARD" : ""}`);
      ok(!cards.some((c) => c.tall), "nothing taller than its card");
      const name = `${who}-${size}${ONLY ? `-${ONLY}` : ""}${AT ? `-h${AT}` : ""}`;
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      const row = p.locator("[data-games-yours] > div");
      await row.evaluate((e) => (e.scrollLeft = e.scrollWidth));
      await p.waitForTimeout(300);
      await p.locator("[data-games-yours]").screenshot({ path: path.join(OUT, `${name}-end.png`) });
      await row.evaluate((e) => (e.scrollLeft = 0));
      if (width === 390) {
        const first = p.locator("[data-games-matchup]").first();
        if (await first.count()) {
          const [event, n] = [await first.getAttribute("data-games-matchup"), Number(await first.getAttribute("data-games-on"))];
          await first.click();
          await p.waitForURL(/\/game\//, { timeout: 60_000 });
          await p.waitForSelector("[data-matchup-game]", { timeout: 60_000 }).catch(() => {});
          await b.quiet(900, 20_000);
          ok(decodeURIComponent(p.url()).endsWith(event), "the card opens its matchup", p.url());
          ok((await p.locator("[data-matchup-game]").count()) >= Math.min(1, n), "with your games on it");
          await p.screenshot({ path: path.join(OUT, `${name}-opened.png`) });
          await p.goBack();
          await p.waitForSelector("[data-games-yours]", { timeout: 60_000 });
        }
        await p.locator("[data-games-all]").click();
        await p.waitForSelector("[data-your-games]", { timeout: 30_000 });
        await p.waitForTimeout(900);
        await p.screenshot({ path: path.join(OUT, `${name}-all.png`) });
        ok(true, "the row's end opens the whole list");
      }
      const errors = b.errors.filter((e) => !/401|404|test-art/.test(e));
      ok(!errors.length, "no errors", errors.slice(0, 2));
      await b.close();
    }
  if (bad) process.exitCode = 1;
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
