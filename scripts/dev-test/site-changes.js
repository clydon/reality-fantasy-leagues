// Dev-only: somebody in the middle of an episode as the site changes under them, either way: each release as it's built, one after another at one address, on one local copy of the database. For a release that
// changes the watch along, and for the way back from it (scripts/server/rollback.sh): what each phone has on it after, and that nothing it does is refused.
//
//   node scripts/dev-test/site-changes.js --packages=<the one that's live>.tgz,<the next>.tgz,<the one that's live>.tgz --db=restore_<a copy> [--port=3158] [--out=.ui-atlas/site-changes] [--width=412] [--height=760]
//
//   sam     Episode 4 on a recording, 24:10 in, running; the app closed, opened again on the next release
//   jordan  Episode 4 with no ads in it, paused at 12:00; the same
//   casey   Episode 5 with ads, left running 25 minutes ago as the site changes
//   alex    Episode 6 as it airs, four minutes behind it; the same, and what riley says as the site's changed isn't theirs yet
//   riley   Episode 6 as it airs, and the page never closed: what an open page does with the other release's server
//
// Docker and a local database, migrated by each release as it starts (try-release.sh). zt rows only, taken out after. Prints what each phone says and where its clock is; exits 1 on a page error, a 500, a
// request that's refused, or a clock that's somewhere else than where it was left.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PORT = Number(arg("port", "3158")), DB = arg("db"), OUT = path.resolve(arg("out", ".ui-atlas/site-changes")), [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const PACKAGES = arg("packages").split(",").filter(Boolean);
process.env.BASE = `http://localhost:${PORT}`;
process.env.SIGN_IN_RETRY = "1";
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const url = (process.env.AUTH_DATABASE_URL ?? "").replace(/\/[^/?]*(\?.*)?$/, `/${DB}`);
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) || !/^restore_/.test(DB)) throw new Error("a local copy only: --db=restore_<name>");
if (PACKAGES.length < 2 || PACKAGES.some((f) => !fs.existsSync(f))) throw new Error("--packages=<from>.tgz,<to>.tgz[,...]");
fs.mkdirSync(OUT, { recursive: true });

let wrong = 0;
const ok = (cond, what, more = "") => (!cond && wrong++, console.log(`${cond ? "  ok  " : "  NO  "}${what}${cond || !more ? "" : `: ${more}`}`));
const named = (f) => path.basename(f).replace(/^gys-|-x64\.tgz$/g, "");
function site(f) {
  const sh = (...a) => spawnSync("bash", ["scripts/server/try-release.sh", ...a], { encoding: "utf8", env: { ...process.env, TRY_DB: DB, TRY_HOST: "localhost" } });
  if (!f) return sh("down", String(PORT));
  const r = sh("up", f, String(PORT));
  if (r.status) throw new Error(`${named(f)} never came up: ${r.stdout}${r.stderr}`);
}
const mmss = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "no clock");

async function main() {
  site(PACKAGES[0]);
  const pool = new Pool({ connectionString: url });
  await fixture.down(pool).catch(() => {});
  const fx = await fixture.up(pool);
  // Episode 6 went on the air twelve minutes ago.
  await pool.query(`UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '12 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '12 minutes')::time WHERE id = $1`, [fx.seasonId]);
  const PEOPLE = { alex: { ep: 6 }, sam: { ep: 4 }, jordan: { ep: 4 }, casey: { ep: 5 }, riley: { ep: 6, stays: true } };
  await pool.query(`UPDATE show_follows SET seen_through = LEAST(seen_through, v.n) FROM (VALUES ('zt_nd_jordan', 3), ('zt_nd_casey', 4)) v(u, n) JOIN "user" u ON u.username = v.u WHERE show_follows.user_id = u.id AND show_follows.season_id = $1`, [fx.seasonId]);
  await pool.query(`UPDATE league_memberships m SET results_seen_through = 3 FROM "user" u WHERE u.id = m.user_id AND u.username = 'zt_nd_jordan'`);
  let release = "";
  const phones = {};
  async function phone(who) {
    const file = path.join(OUT, `${who}.json`);
    const b = await open({ user: phones[who] ? undefined : fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, phone: file, headers: { "x-gys-gifs": "off" } });
    const p = b.page;
    p.on("pageerror", (e) => ok(false, `${release} ${who}: no page errors`, (e.stack ?? e.message).slice(0, 500)));
    p.on("response", (r) => {
      // (Keys are blank here, so nobody's told anything by push.)
      // (This show has no rulebook to score it by, and says so.)
      if (r.url().startsWith(BASE) && r.status() >= 400 && !/favicon|\/push/.test(r.url()) && !(r.status() === 409 && /\/score-it/.test(r.url()))) ok(false, `${release} ${who}: nothing's refused`, `${r.status()} ${r.request().method()} ${r.url().slice(BASE.length, BASE.length + 120)}`);
    });
    return (phones[who] = { b, p, file });
  }
  const vis = (p, sel) => p.locator(sel).filter({ visible: true });
  const at = (who) => `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${PEOPLE[who].ep}`;
  /** What's on the watch along, in a line, and its clock. */
  async function says(who, what) {
    const { p } = phones[who];
    await p.screenshot({ path: path.join(OUT, `${release}-${who}-${what}.png`) });
    const x = await p.evaluate(() => {
      const wa = document.querySelector("[data-watch-along]");
      const c = [...document.querySelectorAll("[data-watch-clock]")].find((e) => e.getBoundingClientRect().width);
      return { clock: c ? Number(c.dataset.watchClock) : null, words: (wa?.innerText ?? "(no watch along)").replace(/\s+/g, " ").slice(0, 260), start: !!document.querySelector("[data-watch-start]"), isNew: !!document.querySelector("[data-clock],[data-stopped],[data-set],[data-copy]") };
    });
    console.log(`      ${release} ${who}, ${what}: ${mmss(x.clock ?? NaN)} | ${x.words}`);
    return x;
  }
  /** Somebody's line, said the way a person says it. */
  async function talk(who) {
    const { p } = phones[who], words = `Hello from ${who} on ${release}`;
    const box = vis(p, "[data-watch-say]").last();
    if (!(await box.count())) return ok(false, `${release} ${who}: there's somewhere to type`);
    await box.click();
    await box.fill(words);
    await p.keyboard.press("Enter");
    const there = await p.locator("[data-watch-along]").getByText(words).first().waitFor({ timeout: 10_000 }).then(() => true, () => false);
    ok(there, `${release} ${who}: what's said is there`);
    await p.waitForTimeout(3000);
    const { rows } = await pool.query(`SELECT 1 FROM watch_reactions WHERE text = $1`, [words]);
    ok(rows.length === 1, `${release} ${who}: and kept once`, String(rows.length));
  }
  const show = require("./show-where");
  const along = (p) => p.locator("[data-watch-along]").waitFor({ timeout: 90_000 }).then(() => p.waitForTimeout(2500));
  async function begin(who) {
    const { p } = await phone(who), { ep } = PEOPLE[who];
    await p.goto(at(who), { waitUntil: "load", timeout: 120_000 });
    await along(p);
    const isNew = !!(await p.locator("[data-copy], [data-start='set']").count()) && !(await p.locator("[data-watch-start] [data-start='just-me']").count() && !(await p.locator("[data-copy]").count()));
    if (ep === 6) await vis(p, "[data-start]").first().click();
    else if (isNew && (await p.locator("[data-copy]").count())) await show.start(p, { copy: { sam: "rec", jordan: "stream", casey: "ads" }[who], at: { sam: "24:10", jordan: "12:00", casey: "8:00" }[who] });
    else {
      await vis(p, '[data-start="stream"]').first().click();
      await p.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 10_000 });
      await vis(p, '[data-watch-nudge="time"]').first().click();
      await p.locator("[role=dialog][data-open] [data-watch-time]").fill({ sam: "24:10", jordan: "12:00", casey: "8:00" }[who]);
      await p.locator("[role=dialog][data-open]").getByRole("button", { name: "Set" }).click();
    }
    await p.waitForTimeout(2500);
    if (who === "jordan") await vis(p, '[data-pause], [data-watch-along] button[aria-label^="Pause"]').first().click().catch((e) => ok(false, `${release} jordan: there's a Pause`, e.message.slice(0, 200)));
    if (who === "alex" && (await vis(p, "[data-clock]").count())) {
      await vis(p, "[data-clock]").first().click();
      for (let i = 0; i < 8; i++) {
        await vis(p, "[data-move='-30000']").first().click({ delay: 20 });
        await p.waitForTimeout(250);
      }
      await vis(p, "[data-sheet-done]").click();
    }
    await p.waitForTimeout(1500);
    return says(who, "begun");
  }

  const kept = {};
  try {
    for (const [i, f] of PACKAGES.entries()) {
      release = `${i + 1}-${named(f)}`;
      if (i) site(f);
      console.log(`\n== ${release}`);
      if (!i) {
        for (const who of Object.keys(PEOPLE)) kept[who] = { ...(await begin(who)), at: Date.now() };
        await talk("sam");
        await talk("riley");
      } else {
        // The page that was never closed: its polls and its taps go to the other release's server.
        const r = phones.riley.p;
        await r.waitForTimeout(25_000);
        await says("riley", "left-open");
        await talk("riley");
        const said = Date.now();
        await r.reload({ waitUntil: "load" });
        await along(r);
        await says("riley", "reloaded");
        for (const who of Object.keys(PEOPLE).filter((w) => !PEOPLE[w].stays)) {
          const { p } = await phone(who);
          // First Tonight, as the app's own button has it; then in.
          await p.goto(`${BASE}/show/${fx.seasonId}/tonight`, { waitUntil: "load", timeout: 120_000 });
          await p.waitForTimeout(3500);
          await p.screenshot({ path: path.join(OUT, `${release}-${who}-tonight.png`) });
          const again = vis(p, `[data-watch-rejoin="${PEOPLE[who].ep}"]`);
          console.log(`      ${release} ${who}, Tonight's button: ${(await again.count()) ? (await again.first().innerText()).replace(/\s+/g, " ") : "(no Rejoin)"}`);
          await p.goto(at(who), { waitUntil: "load", timeout: 120_000 });
          await along(p);
          let x = await says(who, "back");
          if (x.start) {
            await vis(p, '[data-watch-along] [data-start="carry"], [data-watch-along] [data-start]').first().click();
            await p.waitForTimeout(2500);
            x = await says(who, "in");
          }
          // Where it was left; running, and what's gone by since. One that asks where they are first says where they left it.
          const was = kept[who], gone = (Date.now() - was.at) / 1000;
          ok(x.clock !== null && x.clock >= was.clock - 3 && x.clock <= was.clock + gone + 30, `${release} ${who}: its place is kept`, `${mmss(was.clock)} then, ${mmss(x.clock ?? NaN)} now, ${Math.round(gone)} s later`);
          if (who === "sam") await talk(who);
          // (Four minutes behind as they left it.)
          if (who === "alex" && Date.now() - said < 150_000) ok(!(await p.locator("[data-watch-along]").getByText(`Hello from riley on ${release}`).count()), `${release} alex: what riley has just said isn't here yet`);
          kept[who] = { ...(await says(who, "last")), at: Date.now() };
        }
      }
      const { rows } = await pool.query(`SELECT u.username, w.* FROM watch_sessions w JOIN watch_session_people p ON p.session_id = w.id JOIN "user" u ON u.id = p.user_id WHERE u.username LIKE 'zt\\_nd\\_%' ORDER BY 1`);
      for (const x of rows) console.log(`      kept: ${JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== null && !/_id$|^id$/.test(k))))}`);
      // The phones are closed as the site changes, all but riley's.
      for (const who of Object.keys(PEOPLE).filter((w) => !PEOPLE[w].stays)) await phones[who].b.close();
      if (i === 0) {
        // casey's been gone from it 25 minutes.
        const file = phones.casey.file, s = JSON.parse(fs.readFileSync(file, "utf8")), ago = 25 * 60_000;
        for (const o of s.origins) for (const e of o.localStorage) if (/^gys-watch(:|ing)/.test(e.name)) e.value = JSON.stringify(((v) => ({ ...v, savedAt: v.savedAt - ago, ...(v.clock && { clock: { ...v.clock, ...(v.clock.since != null && { since: v.clock.since - ago }) } }) }))(JSON.parse(e.value)));
        fs.writeFileSync(file, JSON.stringify(s));
        kept.casey.at -= ago;
      }
    }
  } finally {
    for (const x of Object.values(phones)) await x.b.close().catch(() => {});
    await fixture.down(pool).catch((e) => console.error(e));
    await pool.end();
    site(null);
    for (const who of Object.keys(PEOPLE)) fs.rmSync(path.join(OUT, `${who}.json`), { force: true });
  }
  console.log(wrong ? `\n${wrong} wrong` : "\nALL RIGHT");
  if (wrong) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
