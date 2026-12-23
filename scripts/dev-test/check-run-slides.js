/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: every kind of game's slides inside a run (src/new/show/reveal.tsx: several reveals as one story, a tap at a time;
// reveal-slides.tsx: a slide a game), on game-types-world.js's couch: alex plays one of each kind (a lineup with a captain, a guillotine's
// cut, head to head, an auction's team, a pool on lives, the couch's own game, a card of goals, ...), put back --span episodes, then
// through them in turn from Tonight's own control. For each slide it reads the head, the words and the room:
//   head     the episode it's for and which of how many, on every one of them
//   once     each reveal written once, in order; back over the join of two episodes writes nothing and lands on the slide before
//   kinds    every game of the world that's on has its slide in each episode, none twice (one with nothing of its own to say is only a line of
//            "Your night": src/lib/game/your-night.ts `quiet`)
//   room     nothing under the marks at the foot, nothing past the phone's side, no name cut short
//   ahead    no slide speaks of a later episode but as one to come ("cut after Ep 6")
//   stop     a move of alex's that the next reveal would lock stops the run (said here as a note, then asked past, as a person would)
//   end      Back and your GIF, nothing yellow twice
//
//   BASE=http://localhost:3032 node scripts/dev-test/check-run-slides.js [--state=mid] [--span=2] [--sets=pairwise,pools,goals,predict]
//        [--games=W4,W17] [--width=390] [--height=844] [--out=<dir for a picture a slide>] [--keep] [--as-is (the world's up already)]
//
// Needs the app at BASE and a local database. It brings game-types-world.js up and takes it down: new-fixture's zt_nd couch, so never beside
// another check on it. Prints what each slide says, to be read, and FAIL lines; exits 1 on any.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE, tapStage } = require("./browser");
const world = require("./game-types-world");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const STATE = arg("state", "mid");
const SPAN = Number(arg("span", 2));
const SETS = arg("sets", "pairwise,pools,goals").split(",").filter(Boolean);
const GAMES = arg("games", "").split(",").filter(Boolean);
const W = Number(arg("width", 390));
const H = Number(arg("height", 844));
const OUT = arg("out", "");
const FILE = path.join(".ui-atlas", "game-types", "world.json");
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");

let bad = 0;
const ok = (yes, what, extra) => {
  if (!yes) bad++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes || extra === undefined ? "" : ` ${JSON.stringify(extra).slice(0, 700)}`}`);
};
const dialog = '[role="dialog"]:not([aria-hidden="true"])';

/** The slide on screen: its head, its key, its words, its buttons, and what doesn't fit. */
const read = (p) =>
  p.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]:not([aria-hidden="true"])')].find((x) => x.querySelector("[data-stage]"));
    if (!d) return null;
    const words = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? "";
    const stage = d.querySelector("[data-stage]");
    const beat = d.querySelector("[data-beat]");
    const [r, b] = [stage.getBoundingClientRect(), beat.getBoundingClientRect()];
    const leaf = [...beat.querySelectorAll("*")].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.getClientRects().length);
    const yellow = [...d.querySelectorAll("button, a")].filter((e) => e.offsetParent && getComputedStyle(e).backgroundColor === getComputedStyle(document.querySelector("[data-yellow-probe]")).backgroundColor);
    return {
      head: words(d.querySelector("[data-reveal-head]")),
      key: beat.dataset.beat,
      text: words(stage),
      buttons: [...d.querySelectorAll("button:not([data-stage])")].map(words).filter(Boolean),
      yellow: yellow.map(words),
      under: Math.max(0, Math.round(b.bottom - r.bottom)),
      over: Math.max(0, Math.round(r.top - b.top)),
      wide: leaf.filter((e) => ((x) => x.right > innerWidth + 1 || x.left < -1)(e.getBoundingClientRect())).map((e) => e.textContent.trim().slice(0, 40)),
      cut: leaf.filter((e) => e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow === "ellipsis").map((e) => e.textContent.trim().slice(0, 40)),
    };
  });
const epOf = (x) => Number(/(\d+)(?: \d+ of \d+)?$/.exec(x.head)?.[1]);

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let s = null;
  try {
    const w = has("as-is") ? JSON.parse(fs.readFileSync(FILE, "utf8")) : await world.up(pool, { state: STATE, ...Object.fromEntries(SETS.map((k) => [k, true])), through: arg("through", null) == null ? null : Number(arg("through", null)) });
    if (!has("as-is")) {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify({ ...w, login: undefined }, null, 2));
      if (GAMES.length) await world.only(pool, w, GAMES);
    }
    const last = w.through;
    const first = last - SPAN + 1;
    const nameOf = new Map(Object.entries(w.leagues).map(([k, id]) => [id, k]));
    await pool.query("UPDATE show_follows SET seen_through = $3, not_yet = NULL WHERE user_id = $1 AND season_id = $2", [w.users.alex, w.seasonId, first - 1]);
    // (Every game of alex's, the other couch's on this season too: a mark is one across them all, and a reveal takes it to the furthest.)
    await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1 AND results_seen_through >= $2", [w.users.alex, first - 1]);

    s = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true });
    const p = s.page;
    const wrote = [];
    p.on("request", (r) => r.method() === "POST" && /\/reveal$/.test(new URL(r.url()).pathname) && wrote.push(JSON.parse(r.postData()).episode));
    await p.goto(`${BASE}/show/${w.seasonId}/tonight`);
    await p.locator("[data-season-strip] [data-ep]").first().waitFor({ timeout: 90_000 });
    await s.quiet();
    await p.evaluate(() => document.body.append(Object.assign(document.createElement("i"), { hidden: true, className: "bg-chyron" })) ?? document.body.lastElementChild.setAttribute("data-yellow-probe", ""));
    if (SPAN > 1) {
      if (await p.locator("[data-start-upto]").count()) await p.locator("[data-start-upto]").click();
      else {
        await p.locator("[data-seen-it-yes]").click();
        await p.locator("[data-step-guard-pick]").click();
      }
      await p.locator(`[data-step-picker] [data-ledger-row="${last}"]`).click();
      await p.waitForTimeout(700);
      await p.locator("[data-step-recap]").click();
    } else {
      await p.locator("[data-seen-it-yes], [data-start-seen]").first().click();
      await p.waitForTimeout(700);
      await p.locator("[data-watched-yes], [data-step-guard-yes]").first().click();
    }
    const up = () => p.locator(`${dialog} [data-beat]:not([aria-busy])`).first().waitFor({ timeout: 90_000 });
    const tap = async (x = 0.7) => {
      // (Its top edge: in the middle, "Your night" has a line a game, each a button to that game's slide.)
      await tapStage(p.locator(`${dialog} [data-stage]`).first(), x);
      await p.waitForTimeout(550);
    };
    const all = [];
    const stops = [];
    let crossed = false;
    await up();
    for (let i = 0; i < 120; i++) {
      // The numbers that count up and the ladder that moves have landed.
      await p.waitForTimeout(1500);
      const x = await read(p);
      if (!x) break;
      all.push(x);
      if (OUT) {
        fs.mkdirSync(OUT, { recursive: true });
        await p.screenshot({ path: path.join(OUT, `${String(all.length).padStart(2, "0")}-ep${epOf(x)}-${(nameOf.get(x.key.replace(/^(slide|winner|game)-/, "").slice(0, 36)) ?? x.key).replace(/[^\w-]/g, "_")}.png`) });
      }
      console.log(`     ${x.head} | ${nameOf.get(x.key.replace(/^(slide|winner|game)-/, "").slice(0, 36)) ?? ""} ${x.key.replace(/[0-9a-f-]{36}/, "")} | ${x.text.slice(0, 330)}`);
      // Over the join of two episodes and back, once.
      if (!crossed && all.length > 1 && epOf(x) !== epOf(all[all.length - 2])) {
        crossed = true;
        const before = wrote.length;
        await tap(0.1);
        await up();
        await p.waitForTimeout(1200);
        const y = await read(p);
        ok(y.key === all[all.length - 2].key && epOf(y) === epOf(all[all.length - 2]) && wrote.length === before, "back over the join: the slide before, and nothing written", { y: [y.head, y.key], was: [all[all.length - 2].head, all[all.length - 2].key], wrote });
        await tap();
        await up();
        await p.waitForTimeout(600);
      }
      const move = await p.locator("[data-reveal-move]").count();
      const back = x.buttons.some((b) => /^Back to /.test(b));
      if (back && epOf(x) === last) break;
      if (back && move) {
        stops.push(`${x.head}: ${await p.locator("[data-reveal-move]").first().innerText()}`);
        await tap();
        await p.waitForTimeout(800);
        ok(epOf(await read(p)) === epOf(x), `the run stops at ${x.head}: a tap goes nowhere`);
        await p.locator("[data-reveal-next]").click();
        await p.waitForTimeout(700);
        await p.locator("[data-watched-yes]").click();
        await p.waitForTimeout(2500);
        await up();
        continue;
      }
      await tap();
      await up();
    }
    for (const x of stops) console.log(`note the run stopped for a move the next reveal would lock: ${x}`);
    const eps = Array.from({ length: SPAN }, (_, i) => first + i);
    ok(all.every((x) => new RegExp(` ${SPAN > 1 && !stops.length ? `(${eps.map((n, i) => `${n} ${i + 1}`).join("|")}) of ${SPAN}` : `(${eps.join("|")})( \\d+ of \\d+)?`}$`).test(x.head)), "every slide says which episode, and which of how many", [...new Set(all.map((x) => x.head))]);
    ok(wrote.join() === eps.join(), "each reveal written once, in order", wrote);
    for (const n of eps) {
      const keys = all.filter((x) => epOf(x) === n).map((x) => x.key);
      ok(new Set(keys).size === keys.length, `Ep ${n}: no slide twice`, keys);
      const shown = new Set(keys.map((k) => nameOf.get(k.replace(/^(slide|winner|game)-/, "").slice(0, 36))).filter(Boolean));
      const night = all.find((x) => epOf(x) === n && x.key === "nights");
      const none = Object.keys(w.leagues).filter((k) => (!GAMES.length || GAMES.includes(k)) && !shown.has(k));
      console.log(`     Ep ${n}: a slide for ${[...shown].join(", ")}${none.length ? `; none for ${none.join(", ")}${night ? " (the night's own beat has some)" : ""}` : ""}`);
      // A slide speaks of a later one only as one to come. ("Points each episode", then 36 of them, is no episode 36.)
      const ahead = all.filter((x) => epOf(x) === n).flatMap((x) => [...x.text.matchAll(/(.{0,28})(?<!each )\bEp(?:isode)? (\d+)\b(.{0,20})/gi)].filter((m) => Number(m[2]) > n && !/after|next|until|till|by|before|sit out|counts|double|choose|starts|to come|from/i.test(`${m[1]}${m[3]}`)).map((m) => `${x.key.slice(0, 12)}: ${m[0]}`));
      ok(!ahead.length, `Ep ${n}: nothing said of a later episode`, ahead);
    }
    for (const [k, what] of [["under", "under the marks at the foot"], ["over", "over the head"]]) ok(all.every((x) => x[k] <= 2), `nothing ${what}`, all.filter((x) => x[k] > 2).map((x) => [x.head, nameOf.get(x.key.replace(/^(slide|winner|game)-/, "").slice(0, 36)) ?? x.key, x[k]]));
    ok(all.every((x) => !x.wide.length), "nothing past the phone's side", all.filter((x) => x.wide.length).map((x) => [x.head, x.key, x.wide]));
    ok(all.every((x) => !x.cut.length), "no words cut short", all.filter((x) => x.cut.length).map((x) => [x.head, x.key, x.cut]));
    const end = all.at(-1);
    ok(end.buttons.some((b) => /^Back to /.test(b)) && !end.buttons.some((b) => /^Reveal /.test(b)), "its end is Back, nothing more to reveal", end.buttons);
    ok(all.every((x) => x.yellow.length <= 1), "one yellow button a slide at most", all.filter((x) => x.yellow.length > 1).map((x) => [x.head, x.yellow]));
    const errors = s.errors.filter((e) => !/tmdb|CORS|DevTools|ERR_FAILED|HMR/i.test(e));
    ok(!errors.length, "no page errors", errors.slice(0, 3));
  } finally {
    if (s) await s.close().catch(() => {});
    if (!has("keep") && !has("as-is")) await world.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
