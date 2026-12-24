// Dev-only: a league's pages as somebody meets them, on league-looks-world.js's couch: each page's first view and the whole of it, at one width, and what
// is wrong with it that a machine can see (page errors, words cut short, anything wider than the phone, a tap target under 40 px, words over words).
//
//   BASE=http://127.0.0.1:3153 node scripts/dev-test/league-looks-shots.js --out=.ui-atlas/league/before [--who=alex] [--leagues=football/nfl,basketball/nba,hockey/nhl,baseball/mlb]
//        [--pages=schedule,standings,playoffs,games,players,team] [--width=390] [--height=844] [--steps=<file.js>] [--no-full]
//   --who     alex (scores showing), riley (hides them), casey (only watches), sam, jordan
//   --pages   the page's names above, any path after the league's ("schedule?team=2"), or a name for any address ("draft=/show/<id>/draft?game=<id>")
//   --steps   a module: (page, { shot, tap, quiet }) => ..., run on each page once it's up, for a sheet or a fold
//
// The browser's clock is the world's (its clock.json), so what's on, over and to come is the same in every run. zt_nd people only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { clockScript, FOLLOWS, CLOCK } = require("./league-looks-world");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg("out", ".ui-atlas/league/shots"));
const who = arg("who", "alex");
const LEAGUES = arg("leagues", "football/nfl,basketball/nba,hockey/nhl,baseball/mlb").split(",");
const PAGES = arg("pages", "schedule,standings,playoffs,games,players,team").split(",");
const width = Number(arg("width", "390"));
const height = Number(arg("height", "844"));

const pathOf = (league, p) => {
  const at = { standings: "schedule?view=standings", playoffs: "schedule?view=playoffs", team: `schedule?team=${(FOLLOWS[who] ?? FOLLOWS.alex)[league]}` }[p] ?? p;
  return p.startsWith("/") ? p : `/league/${league}/${at}`;
};

/** What a machine can see is wrong: in the page itself. */
const faults = () => {
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && Number(s.opacity) > 0.05;
  };
  const words = (e) => (e.getAttribute("aria-label") || e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 46);
  const cut = [...document.querySelectorAll("main *")].filter((e) => seen(e) && !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent.trim().slice(0, 40));
  const small = [...document.querySelectorAll("button, a, [role=button], [role=tab], input")]
    .filter((e) => seen(e) && !e.closest("[aria-hidden=true]"))
    .map((e) => ({ r: e.getBoundingClientRect(), t: words(e) }))
    .filter(({ r }) => r.height < 39.5 || r.width < 31.5)
    .map(({ r, t }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`);
  const wide = document.documentElement.scrollWidth > innerWidth ? [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("[class*=overflow-x]")).slice(0, 4).map((e) => words(e) || e.tagName) : [];
  return { cut: [...new Set(cut)].slice(0, 12), small: [...new Set(small)].slice(0, 12), wide, tall: document.documentElement.scrollHeight };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width, height, keep: true });
  await b.page.context().addInitScript(clockScript(arg("clock", CLOCK)));
  // Once round first: the package's first page takes its time, and it's not the page's own.
  await b.page.goto(BASE + pathOf(LEAGUES[0], PAGES[0]), { waitUntil: "load", timeout: 120000 });
  await b.quiet(700, 45000);
  const report = [];
  const steps = arg("steps") ? require(path.resolve(arg("steps"))) : null;
  for (const league of LEAGUES)
    for (const asked of PAGES) {
      const [p, at] = asked.includes("=/") ? [asked.slice(0, asked.indexOf("=/")), asked.slice(asked.indexOf("=/") + 1)] : [asked, pathOf(league, asked)];
      const name = `${who}-${league.split("/")[1]}-${p.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "_")}${width === 390 ? "" : `-${width}`}`;
      const shot = async (n = "", full = false) => {
        const file = path.join(OUT, `${name}${n ? `-${n}` : ""}.png`);
        await b.page.screenshot({ path: file, fullPage: full });
        return file;
      };
      await b.page.goto(BASE + at, { waitUntil: "load", timeout: 120000 });
      await b.quiet(700, 45000);
      // Until nothing on it is still a shape.
      await b.page.waitForFunction(() => ![...document.querySelectorAll("main [aria-busy=true], main [data-loading]")].some((e) => e.getBoundingClientRect().height > 0), null, { timeout: 25000 }).catch(() => console.log(`${name}: still loading after 25 s`));
      // (What comes after the shapes: whose pick is whose, faces.)
      await b.quiet(1200, 20000);
      await b.page.waitForTimeout(700);
      await shot();
      const f = await b.page.evaluate(faults);
      if (!args.includes("--no-full") && f.tall > height + 20) {
        // The whole page in one picture: as tall a phone, so nothing that sticks lies over the middle of it.
        await b.page.setViewportSize({ width, height: Math.min(f.tall, 9000) });
        await b.page.waitForTimeout(500);
        await shot("whole");
        await b.page.setViewportSize({ width, height });
      }
      if (steps) await steps(b.page, { shot, league, page: p, quiet: b.quiet, tap: (sel) => b.page.locator(sel).first().click() });
      const errors = b.errors.splice(0).filter((e) => !/ERR_ABORTED/.test(e));
      report.push({ name, ...f, errors });
      console.log(`${name}: ${f.tall} px tall${f.wide.length ? ` · WIDE ${f.wide.join(" | ")}` : ""}${f.cut.length ? ` · CUT ${f.cut.join(" | ")}` : ""}${f.small.length ? ` · SMALL ${f.small.join(" | ")}` : ""}${errors.length ? ` · ERRORS ${errors.join(" | ").slice(0, 300)}` : ""}`);
    }
  fs.writeFileSync(path.join(OUT, `report-${who}-${width}.json`), JSON.stringify(report, null, 1));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
