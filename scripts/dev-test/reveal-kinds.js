/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the reveal's card for every kind of game Start a game has, drawn with the app's own parts from a night the engine played (tests/fixtures/couch-night.js: made-up people, made-up
// results), on the reveal's still page (lab-static.js): no Next server, no database, nobody signed in. Says words over words, what's cut or off the edge, and the page's errors.
//   node scripts/dev-test/reveal-kinds.js [--only=see,pairs] [--n=4] [--width=412] [--height=760] [--late] [--ep=6] [--awards=6] [--out=<folder>] [--keep]
//   node scripts/dev-test/reveal-kinds.js --db=restore_<name> …   the same of a real one: the night reveal-world.js left Jo at (`up` or `crowd`), read by the app's own route in this process
// `--n`: how many are in it (1 to 12); `--late`: two of them haven't watched; `--keep`: the page as last bundled.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(path.join(root, "tests", "x.test.js"), { interopDefault: true, alias: { "@db": path.join(root, "db"), "@": path.join(root, "src") } });
const C = require("../../src/lib/game/start-gallery/index.js");
const { BUILT_IN_BLOCKS } = require("../../src/lib/game/formats/blocks/index.js");
const { world, standIn, SEASON } = require("../../tests/fixtures/couch-night.js");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const lab = require("./lab-static")("reveal-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const W = Number(arg("width", "412")), H = Number(arg("height", W === 412 ? "760" : "844")), N = Number(arg("n", "4"));
const LATE = process.argv.includes("--late"), REAL = !!arg("db");
const only = arg("only").split(",").filter(Boolean);
const OUT = path.resolve(arg("out", path.join(lab.base, REAL ? `real-${W}` : `kinds-${W}-${N}${LATE ? "-late" : ""}`)));
const PEOPLE = { jo: "Jo", rose: "Rose", dev: "Dev", kim: "Kim", mo: "Mo", max: "Max", bea: "Bea", theo: "Theo", ash: "Ash", nia: "Nia", lou: "Lou", gus: "Gus" };
/** The episode looked at, where a game's over sooner than the sixth. */
const NIGHT = { guillotine: 2, coop: 1, winners: 1 };

/** Jo's own reveal of the night that's up, as her phone would be sent it. */
async function real() {
  require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
  url.pathname = `/${arg("db")}`;
  process.env.AUTH_DATABASE_URL = url.toString();
  const up = JSON.parse(fs.readFileSync(path.join(lab.base, "up.json"), "utf8")), log = console.log;
  console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
  const res = await require("./in-process.js").app({ whole: true }).ask("POST", `/api/seasons/${up.seasonId}/reveal`, { episode: Number(arg("ep")) || up.through, couch: up.couch, replay: true }, { cookie: up.cookie });
  const r = JSON.parse(res.text ?? JSON.stringify(res.json));
  if (res.status !== 200) throw new Error(r.error);
  fs.writeFileSync(path.join(lab.base, "real.json"), JSON.stringify(r, null, 1));
  // (The drawing's own faces, by their names.)
  const ids = new Map(r.cards.flatMap((f) => f.people).map((p) => [p.face, p.you ? "jo" : p.name.toLowerCase()])), named = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === "face" && ids.has(v) ? ids.get(v) : v)));
  const base = new Map(Object.entries(up.games).map(([k, v]) => [v, k]));
  return { facts: r.cards.map((f) => ({ ...named(f), base: base.get(f.leagueId) ?? f.leagueId })).filter((f) => !only.length || only.includes(f.base)), ...(r.calls ? { calls: { mine: r.calls.mine, right: Object.fromEntries(Object.entries(r.calls.right).map(([k, v]) => [ids.get(k) ?? k, v])) } } : {}) };
}

async function facts() {
  if (REAL) return real();
  const { pool } = jiti("../src/lib/server/db.ts");
  const { revealSeason } = jiti("../src/lib/server/season-episodes.ts");
  const { contextOf } = jiti("../src/lib/game/question-choices.ts");
  const ctx = contextOf(BUILT_IN_BLOCKS.survivor), seats = Object.keys(PEOPLE).slice(0, N);
  const art = path.join(root, "public", "landing", "survivor-51");
  const photos = fs.existsSync(art) ? fs.readdirSync(art).filter((f) => f.endsWith(".jpg")).map((f) => `/landing/survivor-51/${f}`) : [];
  const out = [];
  for (const base of C.BASES.filter((b) => b.spec && (!only.length || only.includes(b.id)))) {
    const n = Number(arg("ep")) || NIGHT[base.id] || 6;
    try {
      const w = world(base, { ctx, seats, through: n, people: PEOPLE, photos, awards: Number(arg("awards", "6")) });
      standIn(pool, { ...w, marks: Object.fromEntries(seats.map((s, i) => [s, LATE && i > 0 && i >= seats.length - 2 ? Math.max(0, n - 1 - (seats.length - 1 - i) * 2) : n])) });
      const r = await revealSeason({ id: "u-jo", name: "Jo" }, SEASON, null, n, { replay: true });
      if (!r.cards?.length) console.log(`${base.id}: NO CARD`);
      for (const f of r.cards ?? []) out.push({ ...JSON.parse(JSON.stringify(f).replace(/"u-(\w+)"/g, '"$1"')), base: base.id, name: base.name });
    } catch (e) {
      console.log(`${base.id}: ${e.message.slice(0, 200)}`);
    }
  }
  return { facts: out };
}

(async () => {
  const kept = await facts(), all = kept.facts;
  if (!process.argv.includes("--keep")) await lab.build();
  const file = REAL ? "kinds-real.json" : `kinds-${N}${LATE ? "-late" : ""}.json`;
  fs.writeFileSync(path.join(lab.out, file), JSON.stringify(kept));
  fs.mkdirSync(OUT, { recursive: true });
  const s = await lab.serve(), b = await open({ width: W, height: H }), errors = [];
  b.page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  await b.page.setViewportSize({ width: W, height: H });
  let found = 0;
  for (const f of [...all, ...(REAL || !only.length ? [{ base: "list", kind: "everything", at: "at=kinds" }, { base: "guesses", kind: "everything", at: "at=kinds&page=guesses" }] : [])]) {
    await b.page.goto(`${s.url}?${f.at ?? `at=kind&g=${f.base}`}&file=${file}`, { waitUntil: "load" });
    await b.page.locator("[data-ready]").waitFor({ timeout: 15000 });
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await b.page.waitForTimeout(900);
    await b.page.screenshot({ path: path.join(OUT, `${f.base}.png`) });
    const got = await b.page.evaluate(() => {
      const leaves = [...document.querySelectorAll("main *")].filter((e) => !e.children.length && e.textContent.trim()), text = (e) => e.textContent.trim().slice(0, 40);
      return {
        tall: !!document.querySelector("[data-tall]"),
        wide: document.scrollingElement.scrollWidth > innerWidth + 1,
        cut: leaves.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
        off: document.querySelector("[data-slides], [data-right-of]") ? [] : leaves.filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
      };
    });
    const over = await overlapsIn(b.page, H);
    const say = [got.wide && "TOO WIDE", got.cut.length && `cut ${got.cut.join("|")}`, got.off.length && `OFF ${got.off.join("|")}`, over.length && `OVER ${over.slice(0, 4).map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}`].filter(Boolean);
    found += say.length;
    console.log(`${f.base}: ${f.kind}${got.tall ? ", slides up and down" : ""} ${say.join("  ")}`);
  }
  if (errors.length) console.log("ERRORS", [...new Set(errors)].join("\n"));
  await b.close();
  await s.close();
  console.log(found || errors.length ? `${found} to look at` : "clean");
  process.exit(errors.length ? 1 : 0);
})();
