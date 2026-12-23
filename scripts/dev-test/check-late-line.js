// Dev-only check of a slow signal on a show's watch along (docs/PLAN-lost-signal.md, "Found while reading"): what a friend said that arrives after
// your clock has passed its moment still reaches you, at its moment and once, without opening anything again; and a pause that didn't get through
// is said again until the couch has it.
//
//   node scripts/dev-test/check-late-line.js [--width=390] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout, and watch-along-world.js up (--friends=3), as check-here.js does. What it says is taken back.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = arg("out", path.join(os.tmpdir(), "check-late-line"));
const PASS = "zt-pass-12345";
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-late-line runs against a local database only");

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const pool = new Pool({ connectionString: DB });
  const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "show.json"), "utf8"));
  const url = `/api/seasons/${w.seasonId}/watch/${w.episode}`;
  const as = {};
  for (const who of ["alex", "riley"]) as[who] = await api({ user: `zt_nd_${who}`, pass: PASS, headers: { "x-gys-reddit": w.url } });
  const said = [];
  const say = async (who, text, at) => {
    const r = await as[who].call("POST", `${url}?couch=${w.couchId}`, { kind: "text", text, at });
    if (r.status !== 200) throw new Error(`${who} couldn't say it: ${r.status} ${JSON.stringify(r.body)}`);
    said.push([who, r.body.reaction.id]);
    return r.body.reaction.id;
  };
  const read = async (at, since, heard) => (await as.alex.call("GET", `${url}?couch=${w.couchId}&at=${at}&since=${since}${heard ? `&heard=${heard}` : ""}`)).body;
  const { rows } = await pool.query("SELECT clock_ms + extract(epoch FROM now() - running_since) * 1000 AS at FROM watch_sessions WHERE season_id = $1 AND running_since IS NOT NULL ORDER BY 1 DESC LIMIT 1", [w.seasonId]);
  const now = Math.floor(Number(rows[0].at)) - 5000;
  const b = await open({ user: "zt_nd_alex", pass: PASS, width: Number(arg("width", "390")), height: 844, headers: { "x-gys-reddit": w.url } });
  try {
    // ---- over the route ----
    const first = await read(now, now - 40_000);
    const has = (r, id) => r.reactions.some((x) => x.id === id);
    const id = await say("riley", "zt late one", now - 180_000);
    const second = await read(now + 1000, now - 30_000, first.asOf);
    check(has(second, id), "said three minutes back and sent now: it comes with the next read");
    check(!has(await read(now + 1000, now - 30_000), id), "a phone that doesn't ask (the page from before) is answered as before");
    await wait(7000);
    const third = await read(now + 8000, now - 24_000, second.asOf);
    await wait(100);
    check(!has(await read(now + 8000, now - 24_000, third.asOf), id), "and isn't sent again and again");
    const ahead = await say("riley", "zt ahead of you", now);
    check(!has(await read(now - 60_000, now - 90_000, second.asOf), ahead), "nothing past your moment comes this way");

    // ---- on the phone ----
    const p = b.page;
    await p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load", timeout: 120000 });
    await p.getByRole("button", { name: /live/i }).first().click({ timeout: 60000 });
    await p.locator("[data-talk]").waitFor({ timeout: 60000 });
    await wait(12_000);
    await say("riley", "zt slow signal here", now - 120_000);
    const line = p.locator("[data-talk-person]", { hasText: "zt slow signal here" });
    const came = await line.first().waitFor({ state: "attached", timeout: 75_000 }).then(() => true, () => false);
    check(came, "on the phone: a friend's late line is in the talk without opening it again");
    const order = await p.evaluate(() => {
      const all = [...document.querySelectorAll("[data-talk-person]")].map((el) => el.textContent);
      return { at: all.findIndex((t) => t.includes("zt slow signal here")), of: all.length, times: all.filter((t) => t.includes("zt slow signal here")).length };
    });
    check(order.times === 1, "once", JSON.stringify(order));
    console.log(`      its place: ${order.at + 1} of ${order.of}`);

    // ---- a pause that's lost on its way ----
    let tries = 0;
    await p.route("**/watch/*/session*", (route) => (++tries <= 2 ? route.abort() : route.continue()));
    await p.getByRole("button", { name: /ad break/i }).first().click();
    const stopped = () => pool.query(`SELECT s.running_since IS NULL AS stopped FROM watch_sessions s JOIN "user" u ON u.id = s.started_by WHERE s.season_id = $1 AND s.episode = $2 AND u.username = 'zt_nd_alex'`, [w.seasonId, w.episode]).then((r) => r.rows[0]?.stopped);
    await wait(2000);
    check((await stopped()) === false, "a pause that didn't get through: the couch has them running yet");
    let ok = false;
    for (let i = 0; i < 20 && !ok; i++) (await wait(1000), (ok = await stopped()));
    check(ok && tries >= 3, "said again until it's in", `${tries} tries`);
    const at = tries;
    await wait(12_000);
    check(tries - at <= 2, "and then only as ever", `${tries - at} more`);
    await p.screenshot({ path: path.join(OUT, "after.png") });
    const errors = b.errors.filter((e) => !/ERR_FAILED|Failed to fetch|session/.test(e));
    check(!errors.length, "no page errors", errors.slice(0, 3).join(" | "));
  } finally {
    await b.close();
    for (const [who, id] of said) await as[who].call("DELETE", `${url}/${id}`);
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL PASS", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
