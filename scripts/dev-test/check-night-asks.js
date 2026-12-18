// Dev-only check for live nights (docs/PLAN-settle-once.md step 4a; src/lib/server/night.ts): three phones on one episode's watch
// along for a few minutes of real time, every request each makes logged.
//   - riley and jordan at 25:00 into new-fixture.js's Episode 4 (each the other's "someone else is on"), sam twenty minutes behind
//     (5:00), all on the zt couch;
//   - lines already said ahead of sam (riley's and jordan's, put in before he opens it) reach him at their moment, 30 s after it on
//     his clock, never before, within --slack seconds;
//   - riley says something live: jordan sees it 30 s later on hers, and sam (twenty minutes behind it) never does;
//   - sam says something live: riley and jordan, twenty minutes past that moment, never see it (the chat's held to your moment: a
//     line said behind you is for whoever watches next, as the polls had it);
//   - each phone's requests by kind a minute: the night's asks, the full reads (the reactions, the calls, the badge), the clock's
//     writes, the together reads and anything else, against the polls' 12 + 7.5 + 2 a minute (with NIGHT_ASK=off on the server
//     the phones poll, and the same walk gives the polls' own numbers: run it both ways to compare).
// --together: watching together instead (a planned night, one clock): sam plans Episode 4 with riley and jordan, all three open it
//   and sam starts it; riley says something (the others see it within --soon seconds: no 30 s wait together), jordan pauses for
//   everyone (the others' clocks stop within --soon), sam resumes it for everyone (they run again within --soon); the same counts.
// Needs the dev server (BASE) and the local database; brings new-fixture.js up (zt rows only) and takes it down (--keep leaves it).
// Refuses a database that isn't on this machine.
//   node scripts/dev-test/check-night-asks.js <outDir> [--minutes=3] [--width=390] [--slack=1.5] [--together] [--soon=5] [--keep]
// The fixture's show has no rulebook, so Score it answers 409 once a minute on every phone: those aren't counted as page errors.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-night-asks runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-night-asks.js <outDir> [--minutes=3] [--width=390] [--slack=1.5] [--keep]");
const opt = (k, d) => Number((args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3));
const minutes = opt("minutes", 3);
const width = opt("width", 390);
const slack = opt("slack", 1.5);
const soon = opt("soon", 5);
const togetherMode = args.includes("--together");
const keep = args.includes("--keep");
const u = fixture.username;
const EP = 4;
const LATE_S = 30;
const AHEAD_START = 25 * 60;
const BEHIND_START = 5 * 60;

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** What a request is, for the counts. */
function kindOf(method, url, sid) {
  const p = new URL(url).pathname;
  if (!p.startsWith("/api/")) return null;
  if (p.startsWith("/api/night/")) return "ask";
  const w = `/api/seasons/${sid}/watch/${EP}`;
  if (p === w && method === "GET") return "read";
  if (p === `${w}/calls` && method === "GET") return "calls";
  if (p === `${w}/session`) return "clock";
  if (p === `${w}/together`) return "together";
  if (p.endsWith("/chat/unread")) return "badge";
  return `other ${method} ${p.replace(/[0-9a-f-]{36}/g, ":id")}`;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const A = fx.couchId;
    const U = fx.users;
    for (const id of Object.values(U)) await pool.query(`INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [id]);
    // Episode 6 three days off, as check-new-watch-along.js has it: Episode 4 aired, everyone's to watch.
    await pool.query("UPDATE show_seasons SET premiere_date = current_date + 3 - 35, air_time = '20:00' WHERE id = $1", [sid]);

    // Lines already said ahead of sam, spread over the walk: each reaches him LATE_S after its moment on his clock.
    const span = minutes * 60;
    const ahead = [];
    for (let m = BEHIND_START + 5, i = 0; m + LATE_S < BEHIND_START + span - 10; m += 37, i++) ahead.push({ at: m, by: i % 2 ? "jordan" : "riley", text: `zt night ahead ${i + 1}` });
    for (const l of ahead)
      await pool.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text, created_at) VALUES ($1, $2, $3, $4, $5, 'text', $6, now() - interval '1 day')", [sid, EP, l.at * 1000, U[l.by], A, l.text]);

    const as = {};
    for (const who of ["riley", "jordan", "sam"]) as[who] = await api({ user: u(who), pass: fixture.PASSWORD, headers: { "x-gys-gifs": "off" } });

    // ---------- three phones ----------
    const phones = {};
    let counting = false;
    const phone = async (who, plan = null) => {
      const b = await open({ user: u(who), pass: fixture.PASSWORD, width, height: 844, motion: "off", headers: { "x-gys-gifs": "off" } });
      closers.push(b.close);
      const pg = b.page;
      await pg.emulateMedia({ reducedMotion: "reduce" });
      const counts = new Map();
      pg.on("request", (r) => {
        if (!counting) return;
        const k = kindOf(r.method(), r.url(), sid);
        if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
      });
      await pg.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}${plan ? `&plan=${plan}` : ""}`, { waitUntil: "load" });
      await pg.locator("[data-watch-along] [data-watch-start]").waitFor({ timeout: 30_000 });
      if (!plan) {
        await pg.locator('[data-start="stream"]').click();
        await pg.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 10_000 });
      }
      phones[who] = { pg, b, counts, seen: new Map() };
      return phones[who];
    };
    const setTime = async (who, s) => {
      const pg = phones[who].pg;
      await pg.locator('[data-watch-nudge="time"]').click();
      const sheet = pg.locator("[role=dialog][data-open]");
      await sheet.locator("[data-watch-time]").fill(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
      await sheet.getByRole("button", { name: "Set" }).click();
      await sheet.waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    };
    const look = (who) =>
      phones[who].pg.evaluate(() => ({
        clock: Number(document.querySelector("[data-watch-clock]")?.getAttribute("data-watch-clock") ?? -1),
        chat: document.querySelector("[data-watch-chat]")?.textContent ?? "",
      }));

    const until = async (fn, ms) => {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 100))) if (await fn()) return (Date.now() - t0) / 1000;
      return null;
    };
    const report = (counted) => {
      console.log(`\nrequests a minute over ${counted.toFixed(1)} min (the polls: read 12, calls 7.5, badge 2; together, its read every 3 s):`);
      const kinds = [...new Set(Object.values(phones).flatMap((p) => [...p.counts.keys()]))].sort();
      console.log(["kind".padEnd(40), ...Object.keys(phones).map((w) => w.padStart(8))].join(""));
      for (const k of kinds) console.log([k.slice(0, 39).padEnd(40), ...Object.values(phones).map((p) => ((p.counts.get(k) ?? 0) / counted).toFixed(1).padStart(8))].join(""));
      const total = (p) => [...p.counts.values()].reduce((a, b) => a + b, 0) / counted;
      console.log(["all".padEnd(40), ...Object.values(phones).map((p) => total(p).toFixed(1).padStart(8))].join(""));
      fs.writeFileSync(path.join(out, togetherMode ? "night-together.json" : "night-asks.json"), JSON.stringify({ minutes: counted, phones: Object.fromEntries(Object.entries(phones).map(([w, p]) => [w, Object.fromEntries(p.counts)])) }, null, 2));
    };

    if (togetherMode) {
      // ---------- watching together: sam's planned night, Episode 4, with riley and jordan ----------
      await pool.query("DELETE FROM watch_plans WHERE couch_id = $1", [A]);
      const r = await as.sam.call("POST", `/api/seasons/${sid}/plans?couch=${A}`, { episode: EP, how: "start", startsAt: new Date(Date.now() + 5 * 60_000).toISOString(), invite: [U.riley, U.jordan] });
      const plan = r.body?.plan?.id;
      check(r.status === 200 && !!plan, "sam plans Episode 4 together", JSON.stringify(r.body).slice(0, 160));
      for (const who of ["sam", "riley", "jordan"]) await phone(who, plan);
      const pulled = await until(async () => {
        await phones.sam.pg.locator('[data-start="together-start"]').click({ timeout: 2000 }).catch(() => {});
        return (await Promise.all(["sam", "riley", "jordan"].map((w) => phones[w].pg.locator("[data-watch-start]").count()))).every((c) => c === 0);
      }, 20_000);
      check(pulled !== null, "sam starts it: all three pulled in");
      await phones.sam.pg.waitForTimeout(6000);
      const startedAt = Date.now();
      counting = true;
      const said = async (who, text) => (await look(who)).chat.includes(text);
      // riley says something: the others, at once (together: no 30 s wait).
      await phones.riley.pg.locator("[data-watch-say]").fill("zt together riley");
      await phones.riley.pg.locator("[data-watch-say]").press("Enter");
      for (const who of ["sam", "jordan"]) {
        const took = await until(() => said(who, "zt together riley"), 15_000);
        check(took !== null && took <= soon, `${who}: riley's line within ${soon} s`, took === null ? "never came" : `${took.toFixed(1)} s`);
      }
      await phones.sam.pg.waitForTimeout(8000);
      // jordan pauses for everyone: the others' clocks stop.
      await phones.jordan.pg.locator("[data-watch-pause]").click();
      for (const who of ["sam", "riley"]) {
        const took = await until(async () => (await phones[who].pg.locator("[data-watch-together-bar='pause']").count()) === 1, 15_000);
        check(took !== null && took <= soon, `${who}: jordan's pause within ${soon} s`, took === null ? "never" : `${took.toFixed(1)} s`);
      }
      await phones.sam.pg.waitForTimeout(8000);
      // sam resumes it for everyone: they run again.
      await phones.sam.pg.locator("[data-watch-resume-all]").click();
      for (const who of ["riley", "jordan"]) {
        const took = await until(async () => (await phones[who].pg.locator("[data-watch-together-bar='pause']").count()) === 0, 15_000);
        check(took !== null && took <= soon, `${who}: sam's resume within ${soon} s`, took === null ? "never" : `${took.toFixed(1)} s`);
      }
      // The rest of the walk: running together, nobody tapping.
      while (Date.now() - startedAt < minutes * 60_000) await new Promise((r) => setTimeout(r, 500));
      counting = false;
      report((Date.now() - startedAt) / 60_000);
      for (const [who, p] of Object.entries(phones)) {
        const errs = p.b.errors.filter((x) => !/favicon/.test(x) && !/409 \(Conflict\).*\/score-it/.test(x));
        check(errs.length === 0, `${who}: no page errors`, errs.slice(0, 3).join(" | "));
      }
      return;
    }

    for (const who of ["riley", "jordan", "sam"]) await phone(who);
    await setTime("riley", AHEAD_START);
    await setTime("jordan", AHEAD_START);
    await setTime("sam", BEHIND_START);
    const startedAt = Date.now();
    counting = true;
    console.log(`note  ${ahead.length} lines ahead of sam; walking ${minutes} min (riley and jordan at 25:00, sam at 5:00)`);

    // ---------- the walk ----------
    const live = { riley: null, sam: null };
    const watchFor = [
      ...ahead.map((l) => ({ who: "sam", text: l.text, due: l.at + LATE_S, kind: "ahead" })),
    ];
    const never = [];
    while (Date.now() - startedAt < span * 1000) {
      const t = (Date.now() - startedAt) / 1000;
      // riley says something live a minute in: jordan at her moment + 30 s; sam, twenty minutes behind it, never.
      if (!live.riley && t >= 60) {
        const at = (await look("riley")).clock;
        const r = await as.riley.call("POST", `/api/seasons/${sid}/watch/${EP}?couch=${A}`, { at: at * 1000, kind: "text", text: "zt night live riley" });
        check(r.status === 200, "riley says something live", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
        live.riley = at;
        watchFor.push({ who: "jordan", text: "zt night live riley", due: at + LATE_S, kind: "live" });
        never.push({ who: "sam", text: "zt night live riley" });
      }
      // sam says something live a minute and a half in: riley and jordan are twenty minutes past it, so never (whoever watches next).
      if (!live.sam && t >= 90) {
        const at = (await look("sam")).clock;
        const r = await as.sam.call("POST", `/api/seasons/${sid}/watch/${EP}?couch=${A}`, { at: at * 1000, kind: "text", text: "zt night live sam" });
        check(r.status === 200, "sam says something live", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
        live.sam = at;
        for (const who of ["riley", "jordan"]) never.push({ who, text: "zt night live sam" });
      }
      for (const who of ["riley", "jordan", "sam"]) {
        const { clock, chat } = await look(who);
        for (const w of watchFor) {
          if (w.who !== who || phones[who].seen.has(w.text) || !chat.includes(w.text)) continue;
          phones[who].seen.set(w.text, { clock, wall: Date.now() });
        }
        for (const nv of never) if (nv.who === who && chat.includes(nv.text) && !phones[who].seen.has(nv.text)) phones[who].seen.set(nv.text, { clock, wall: Date.now(), never: true });
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    counting = false;
    const walked = (Date.now() - startedAt) / 60_000;

    // ---------- what arrived when ----------
    for (const w of watchFor) {
      const got = phones[w.who].seen.get(w.text);
      // The clock's face is whole seconds: on time is from the second it's due to `slack` past it.
      const off = got ? got.clock - w.due : null;
      check(off !== null && off >= -1 && off <= slack, `${w.who}: "${w.text}" at ${w.due} s on their clock`, off === null ? "never came" : `at ${got.clock} s (${off >= 0 ? "+" : ""}${off} s)`);
    }
    for (const nv of never) check(!phones[nv.who].seen.get(nv.text), `${nv.who}: never "${nv.text}" (${nv.who === "sam" ? "ahead of them" : "behind them: whoever watches next"})`);

    // ---------- requests ----------
    report(walked);
    for (const [who, p] of Object.entries(phones)) {
      const errs = p.b.errors.filter((x) => !/favicon/.test(x) && !/409 \(Conflict\).*\/score-it/.test(x));
      check(errs.length === 0, `${who}: no page errors`, errs.slice(0, 3).join(" | "));
    }
  } catch (e) {
    check(false, "threw", e.stack || String(e));
  } finally {
    for (const c of closers.reverse()) await c().catch(() => {});
    if (!keep) await fixture.down(pool).catch((e) => console.log("note  down failed:", e.message));
    await pool.end();
    // Here, so every way out of the walk (the together one returns early) says how it went.
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
