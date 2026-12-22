// Dev-only: the pages a phone keeps (src/new/kept-reads.tsx, migration 0493), walked as the couch would hit them, on new-fixture's couch.
// check-kept-pages.js has the store's own rules; this has the situations. Every read is held back --slow ms, so what's on screen before then
// came from the phone, and what the page says is read on every frame from its first (never a wait and a look).
//
//   back      alex moves back from Ep 5 to Ep 3 on another phone: on Home and each of the show's pages, no frame says a line that only the
//             page at Ep 5 had
//   shared    alex signs out, sam (at Ep 3) signs in on the same phone: nothing kept is left, no frame says a line of alex's
//   scores    a sport's scores shown, then held again on another phone: no frame says one (NFL finals, from ESPN)
//   night     the day of a new episode: kept before it airs and opened after; kept after it airs and opened once its results are in
//   fields    each field of each kept answer taken away, one at a time, and the page it's on opened: never an error screen
//   taps      Seen it (the next episode's reveal), a pick, a lineup's swap and leaving a game, tapped in the first second: each write goes
//             once, or says why not, and how long the button says nothing
//
//   node scripts/dev-test/check-kept-walk.js --port=3036 [--only=back,shared,...] [--slow=3000] [--out=<dir>]
//   node scripts/dev-test/check-kept-walk.js --port=3036 --version=keep --phone=<file.json>     (the older build running there: Home kept)
//   node scripts/dev-test/check-kept-walk.js --port=3036 --version=open --phone=<file.json>     (then this one, on the same port)
// Needs a production build on --port and its local database (AUTH_DATABASE_URL); new-fixture's rows only, down at the end (--keep).
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.env.BASE = `http://localhost:${arg("port", "3036")}`;
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const SLOW = Number(arg("slow", "3000"));
const OUT = arg("out", ".ui-atlas/kept-walk");
const ONLY = arg("only", "back,shared,scores,night,fields,taps").split(",");
const VERSION = arg("version", "");
const PHONE = arg("phone", "");
fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
const say = (ok, words, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${words}${more ? `  (${more})` : ""}`);
};
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const q = async (sql, params) => (await db.query(sql, params)).rows;

/** One phone: its page, its reads held back when `slow` is set, its writes noted, and every frame's words from a page's first. */
async function phone(who, o = {}) {
  const b = await open({ user: who && fixture.username(who), pass: fixture.PASSWORD, width: 390, height: 844, ...o });
  const p = b.page;
  const me = { ...b, slow: 0, slowWrites: 0, writes: [], errors: [], drops: 0 };
  p.on("console", (m) => /\[kept\] dropped/.test(m.text()) && me.drops++);
  p.on("pageerror", (e) => me.errors.push(e.message));
  await p.context().addInitScript(() => {
    const t0 = performance.now();
    window.__frames = [];
    let was = "";
    const look = () => {
      const s = document.body?.innerText ?? "";
      if (s !== was) window.__frames.push([Math.round(performance.now() - t0), (was = s)]);
      if (performance.now() - t0 < 9000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.route("**/api/**", async (route) => {
    const r = route.request();
    const get = r.method() === "GET";
    const note = get ? null : { at: Date.now(), dry: /"preview":true/.test(r.postData() ?? ""), what: `${r.method()} ${new URL(r.url()).pathname}` };
    if (note) me.writes.push(note);
    const ms = get ? me.slow : me.slowWrites;
    if (ms) await rest(ms);
    return route.continue().catch(() => {});
  });
  me.frames = () => p.evaluate(() => window.__frames);
  me.settled = async () => {
    await p.waitForFunction(() => !document.querySelector("[data-updating]") && !document.querySelector("main .animate-pulse"), null, { timeout: 30000 }).catch(() => {});
    await rest(4500);
  };
  me.words = () => p.evaluate(() => document.body.innerText);
  me.warm = async (paths) => {
    me.slow = 0;
    const said = {};
    for (const at of paths) {
      await p.goto(`${BASE}${at}`, { waitUntil: "load" });
      await me.settled();
      said[at] = await me.words();
    }
    return said;
  };
  /** Open a page with its reads far away: every frame's words till then, when its own content was first there, and its words once it's in. */
  me.opened = async (at, name) => {
    me.slow = SLOW;
    const t0 = Date.now();
    await p.goto(`${BASE}${at}`, { waitUntil: "commit" });
    for (const [i, ms] of [250, 600, 1000, 2000].entries()) {
      await rest(Math.max(0, ms - (Date.now() - t0)));
      if (name) await p.screenshot({ path: path.join(OUT, `${name}-${i + 1}.png`) }).catch(() => {});
    }
    await me.settled();
    me.slow = 0;
    return { frames: await me.frames(), after: await me.words() };
  };
  return me;
}
const linesOf = (s) => new Set(s.split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length > 2 && !/^\d+$|\bago\b|^\d+[mhd]$/.test(x)));
/** The lines of `before` that `after` hasn't got, and the first frame that says one of them. */
function told(before, { frames, after }) {
  const now = linesOf(after);
  const only = [...linesOf(before)].filter((x) => !now.has(x));
  // Past --slow the server's answers are in: what it says is its own.
  for (const [t, s] of frames.filter(([t]) => t < SLOW)) {
    const here = linesOf(s);
    const x = only.find((l) => here.has(l));
    if (x) return { only: only.length, at: t, line: x };
  }
  return { only: only.length };
}
const first = ({ frames }) => frames.find(([, s]) => linesOf(s).size > 12)?.[0] ?? Infinity;
const short = (at) => at.replace(/[0-9a-f-]{36}/g, "S");
const pagesOf = (w) => ["/home", ...["tonight", "games", "episodes", "cast"].map((t) => `/show/${w.seasonId}/${t}`), `/show/${w.seasonId}/game/${w.leagues.lineup}`];
/** A player's place: the show's and each of their seats' (it moves with their games' reveals). */
const markTo = async (w, who, n) => {
  await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [w.users[who], w.seasonId, n]);
  await q("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1 AND league_id = ANY($3::uuid[])", [w.users[who], n, [w.leagues.outlast, w.leagues.lineup, w.leagues.pool]]);
};

async function back() {
  console.log("\n== back an episode or two, on another phone");
  const w = await fixture.up(db);
  // Jordan, who only watches The Traitors, through the app's own control on another phone (Ep 4 to Ep 2).
  const j = await phone("jordan");
  const other = await api({ user: fixture.username("jordan"), pass: fixture.PASSWORD });
  for (const tab of ["tonight", "episodes", "cast"]) {
    const at = `/show/${w.traitorsSeasonId}/${tab}`;
    await other.call("PUT", `/api/me/follows/${w.traitorsSeasonId}`, { seenThrough: 4 });
    const was = await j.warm([at]);
    const r = await other.call("PUT", `/api/me/follows/${w.traitorsSeasonId}`, { seenThrough: 1 });
    if (r.status !== 200) say(false, "moved back", `${r.status} ${JSON.stringify(r.body)}`);
    const got = await j.opened(at, `watcher-${tab}`);
    const t = told(was[at], got);
    say(t.only > 0 && !t.line, `a watcher's ${tab}: ${t.only} lines only the later page had, none in any of ${got.frames.length} frames`, t.line ? `at ${t.at} ms: "${t.line}"` : "");
  }
  await j.close();
  const a = await phone("alex");
  for (const [i, at] of pagesOf(w).entries()) {
    await markTo(w, "alex", 5);
    const was = await a.warm([at]);
    await markTo(w, "alex", 3);
    const got = await a.opened(at, `back-${i}`);
    const t = told(was[at], got);
    say(t.only > 0 && !t.line, `${short(at)}: ${t.only} lines only Ep 5 had, none in any of ${got.frames.length} frames`, t.line ? `at ${t.at} ms: "${t.line}"` : "");
  }
  // Left open meanwhile: the home read it makes again says so, and what's behind the page goes with it.
  say(!a.errors.length, "no page error", a.errors[0]);
  await a.close();
}

async function shared() {
  console.log("\n== one phone, two people");
  const w = await fixture.up(db);
  const a = await phone("alex");
  const paths = pagesOf(w).slice(0, 4);
  const was = await a.warm(paths);
  const p = a.page;
  await p.goto(`${BASE}/settings`, { waitUntil: "load" });
  await p.locator("[data-sign-out]").click();
  await p.getByRole("button", { name: "Sign out", exact: true }).last().click();
  await p.waitForURL((u) => !/settings/.test(u.pathname), { timeout: 15000 }).catch(() => {});
  await rest(1500);
  const left = await p.evaluate(async () => ({ ls: Object.keys(localStorage).filter((k) => /kept/.test(k)), db: (await indexedDB.databases()).filter((d) => /kept/.test(d.name)).map((d) => d.name) }));
  const rows = left.db.length ? await p.evaluate(() => new Promise((ok) => ((r) => (r.onsuccess = () => (r.result.objectStoreNames.contains("reads") ? (r.result.transaction("reads").objectStore("reads").count().onsuccess = (e) => ok(e.target.result)) : ok(0))))(indexedDB.open("gys-kept")))) : 0;
  say(!left.ls.length && !rows, "signed out: nothing kept is left", JSON.stringify({ ...left, rows }));
  const res = await p.context().request.post(`${BASE}/api/auth/sign-in/username`, { data: { username: fixture.username("sam"), password: fixture.PASSWORD }, headers: { origin: BASE } });
  say(res.ok(), "sam signs in on it");
  // Sam's first look is all the server's; from then on what's kept is sam's own.
  for (const [i, at] of paths.entries()) {
    const whose = await p.evaluate(
      () =>
        new Promise((ok) => {
          const ls = JSON.parse(localStorage.getItem("gys.kept-reads") ?? "null")?.who;
          const req = indexedDB.open("gys-kept", 1);
          req.onupgradeneeded = () => {
            req.result.createObjectStore("reads").createIndex("group", "group");
            req.result.createObjectStore("groups");
          };
          req.onsuccess = () => (req.result.transaction("reads").objectStore("reads").getAll().onsuccess = (e) => (req.result.close(), ok([...new Set([...(ls ? [ls] : []), ...e.target.result.map((r) => r.who)])])));
        })
    );
    const got = await a.opened(at, null);
    const t = told(was[at], got);
    say(!whose.includes(w.users.alex) && (i || t.only > 0) && (i ? true : !t.line), `${short(at)}: ${i ? "only sam's own kept" : `none of alex's ${t.only} own lines in any frame`}`, whose.includes(w.users.alex) ? "alex's in the store" : i ? "" : (t.line ?? ""));
  }
  // And without signing out: the session gone and another's put in its place.
  await a.warm(paths);
  await p.context().clearCookies({ name: "better-auth.session_token" });
  await p.context().request.post(`${BASE}/api/auth/sign-in/username`, { data: { username: fixture.username("alex"), password: fixture.PASSWORD }, headers: { origin: BASE } });
  await markTo(w, "alex", 5);
  const got = await a.opened(paths[1], null);
  say(first(got) >= SLOW, "another person's session with no signing out: nothing kept shows", `${first(got)} ms`);
  await a.close();
}

async function scores() {
  console.log("\n== a sport's scores held again");
  const w = await fixture.up(db);
  const U = w.users.alex;
  await q("INSERT INTO league_follows (user_id, league) VALUES ($1, 'football/nfl') ON CONFLICT DO NOTHING", [U]).catch((e) => console.log(`       follow: ${e.message}`));
  const other = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
  const hold = async (on) => {
    const r = await other.call("PUT", "/api/me/profile", { hideSportsScores: on });
    if (r.status !== 200) say(false, `scores ${on ? "held" : "shown"} on another phone`, `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
  };
  const a = await phone("alex");
  for (const [i, at] of ["/home", "/league/football/nfl/schedule"].entries()) {
    await hold(false);
    const was = await a.warm([at]);
    await a.page.screenshot({ path: path.join(OUT, `scores-${i}-shown.png`) });
    // A final's score is its two numbers alone on their lines, or side by side: every line with a number in it that goes counts.
    const nums = (x) => new Set(x.split(String.fromCharCode(10)).map((l) => l.trim()).filter((l) => /^\d{1,2}$|\d{1,2} ?[-–] ?\d{1,2}|Final$/.test(l)));
    await hold(true);
    const got = await a.opened(at, `scores-${i}`);
    const t = told(was[at], got);
    const n = [nums(was[at]).size, Math.max(0, ...got.frames.filter(([ms]) => ms < SLOW).map(([, x]) => nums(x).size)), nums(got.after).size];
    say(!t.line && first(got) >= SLOW - 200, `${short(at)}: nothing kept shows (score lines: ${n[0]} shown before, ${n[1]} in the first ${SLOW / 1000} s, ${n[2]} after)`, t.line ? `at ${t.at} ms: "${t.line}"` : `first words ${first(got)} ms`);
  }
  await a.close();
}

async function night() {
  console.log("\n== the day of a new episode");
  const w = await fixture.up(db, { through: 6, seen: { alex: 5, riley: 5, jordan: 5, sam: 3 } });
  // Episode 6 to come, in a minute or two: its results taken out, kept to put back.
  const leagues = await q("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [[w.leagues.outlast, w.leagues.lineup, w.leagues.pool]]);
  const boot = (await q("SELECT decision FROM season_decisions WHERE season_id = $1 AND episode_number = 6 AND kind = 'elimination'", [w.seasonId]).catch(() => []))[0];
  const cols = (await q("SELECT column_name FROM information_schema.columns WHERE table_name = 'season_decisions' AND is_generated = 'NEVER'")).map((c) => `"${c.column_name}"`).join(", ");
  await q("DROP TABLE IF EXISTS zt_kept_decisions");
  await q(`CREATE TABLE zt_kept_decisions AS SELECT * FROM season_decisions WHERE season_id = $1 AND episode_number = 6`, [w.seasonId]);
  await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 6", [w.seasonId]);
  for (const l of leagues) {
    const s = structuredClone(l.state);
    Object.assign(s.episodes[5], { events: [], scoringEvents: [], exiled: [], bets: [], groups: [] });
    await q("UPDATE leagues SET state = $2 WHERE id = $1", [l.id, JSON.stringify(s)]);
  }
  const airs = new Date(Math.ceil((Date.now() + 100_000) / 60_000) * 60_000);
  const ny = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(airs).map((x) => [x.type, x.value]));
  await q("UPDATE show_seasons SET premiere_date = $2::date - 35, air_time = $3 WHERE id = $1", [w.seasonId, `${ny.year}-${ny.month}-${ny.day}`, `${ny.hour}:${ny.minute}`]);
  try {
    const a = await phone("alex");
    const paths = [`/show/${w.seasonId}/tonight`, `/show/${w.seasonId}/games`];
    const was = await a.warm(paths);
    console.log(`       airs at ${ny.hour}:${ny.minute}; before it, Tonight says: ${was[paths[0]].replace(/\s+/g, " ").slice(40, 200)}`);
    say(Date.now() < airs.getTime(), "kept before it airs");
    const early = await a.opened(paths[0], null);
    say(first(early) < SLOW, "opened again before it airs: from the phone", `${first(early)} ms`);
    await rest(Math.max(0, airs.getTime() + 3000 - Date.now()));
    const after = await a.opened(paths[0], "night-aired");
    say(first(after) >= SLOW - 300, "opened after it aired: nothing kept from before", `${first(after)} ms`);
    console.log(`       now it says: ${after.after.replace(/\s+/g, " ").slice(40, 200)}`);
    const games = await a.opened(paths[1], null);
    say(!told(was[paths[1]], games).line || first(games) >= SLOW - 300, "nor the Games tab", `${first(games)} ms`);
    await a.warm(paths);
    // Its results land.
    await q("UPDATE show_seasons SET premiere_date = premiere_date - 1 WHERE id = $1", [w.seasonId]);
    for (const l of leagues) await q("UPDATE leagues SET state = $2 WHERE id = $1", [l.id, JSON.stringify(l.state)]);
    await q(`INSERT INTO season_decisions (${cols}) SELECT ${cols} FROM zt_kept_decisions`);
    const landed = await a.opened(paths[0], "night-landed");
    console.log(`       results in, it opens at ${first(landed)} ms and then says: ${landed.after.replace(/\s+/g, " ").slice(40, 220)}`);
    const out = boot?.decision?.castaway ?? boot?.decision?.name ?? null;
    const names = out ? landed.frames.filter(([, s]) => new RegExp(`${String(out).split(" ")[0]}[^\\n]*(out|home|voted)`, "i").test(s)).length : 0;
    say(!names, "and names nobody who went home in it", out ? "" : "its boot not read from the row");
    say(!a.errors.length, "no page error", a.errors[0]);
    await a.close();
  } finally {
    await q("DROP TABLE IF EXISTS zt_kept_decisions");
  }
}

async function fields() {
  console.log("\n== a field taken away");
  const w = await fixture.up(db);
  const a = await phone("alex");
  const p = a.page;
  const paths = pagesOf(w).slice(1);
  const on = { space: 0, games: 1, episodes: 2, archive: 2, stats: 3, game: 4, how: 4, waivers: 4, answers: 4, backstage: 1 };
  await a.warm(paths);
  const store = (fn, x) =>
    p.evaluate(
      ([body, y]) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("gys-kept", 1);
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const tx = req.result.transaction(["reads"], "readwrite");
            const out = [];
            tx.objectStore("reads").openCursor().onsuccess = (e) => {
              const at = e.target.result;
              if (!at) return;
              const v = new Function("r", "x", body)(at.value, y);
              if (v === "put") at.update(at.value);
              else if (v !== undefined) out.push(v);
              at.continue();
            };
            tx.oncomplete = () => (req.result.close(), resolve(out));
          };
        }),
      [fn, x ?? null]
    );
  const all = await store("return r");
  // Every field at the top of an answer, and of the first thing in each of its lists.
  const cuts = [];
  for (const r of all) {
    const d = JSON.parse(r.json);
    const walk = (x, at, deep) => {
      if (!x || typeof x !== "object" || deep > 2) return;
      for (const k of Object.keys(x)) {
        if (Array.isArray(x)) {
          if (k === "0") walk(x[0], [...at, "*"], deep);
          continue;
        }
        cuts.push({ name: r.name, at: [...at, k] });
        walk(x[k], [...at, k], deep + 1);
      }
    };
    walk(d, [], 0);
  }
  // Of each field name on a read, once.
  const once = [...new Map(cuts.map((c) => [`${c.name}.${c.at.join(".")}`, c])).values()];
  const step = Math.max(1, Math.ceil(once.length / Number(arg("cuts", "150"))));
  const mine = once.filter((_, i) => i % step === 0);
  let bad = [];
  let drawn = 0;
  for (const c of mine) {
    await p.goto(`${BASE}/offline.html`);
    await store("if (r.json0 === undefined) {} const was = x.all.find((y) => y.name === r.name && JSON.stringify(y.key) === JSON.stringify(r.key)); if (was) Object.assign(r, was, { at: Date.now() - 5000 }); if (r.name === x.name) { const d = JSON.parse(r.json); const cut = (o, at) => { if (!o) return; if (at[0] === '*') return o.forEach((y) => cut(y, at.slice(1))); if (at.length === 1) delete o[at[0]]; else cut(o[at[0]], at.slice(1)); }; cut(d, x.at); r.json = JSON.stringify(d); } return 'put'", { ...c, all });
    a.slow = 700;
    await p.goto(`${BASE}${paths[on[c.name] ?? 0]}`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("[data-tab]")?.closest("[data-loaded]") || document.querySelector("[data-game-page], main h1"), null, { timeout: 12000 }).catch(() => {});
    await rest(1500);
    const s = await a.words();
    if (/went wrong|Application error|couldn.t open|This page couldn/i.test(s) || s.trim().length < 80) bad.push(`${c.name}.${c.at.join(".")}`);
    else drawn++;
  }
  a.slow = 0;
  say(!bad.length, `${mine.length} of ${once.length} fields taken away, one at a time: ${drawn} pages drawn`, bad.slice(0, 12).join(", "));
  console.log(`       of them, ${a.drops} the page couldn't draw: it dropped what was kept and drew from the server`);
  await a.close();
}

async function taps() {
  console.log(`\n== a tap in the first second, the server ${SLOW / 1000} s away`);
  const w = await fixture.up(db);
  /** Tap `sel` as soon as it's there; then when the button first says it's working, when the write goes, and what's said after. */
  const tap = async (a, at, name, to, write, o = {}) => {
    const p = a.page;
    a.slow = SLOW;
    a.slowWrites = 400;
    a.writes.length = 0;
    const t0 = Date.now();
    await p.goto(`${BASE}${at}`, { waitUntil: "commit" });
    let el = null;
    for (const [i, sel] of to.entries()) {
      el = p.locator(sel).first();
      if (!(await el.waitFor({ timeout: 15000 }).then(() => true, () => false))) {
        await p.screenshot({ path: path.join(OUT, `taps-${name}-missing.png`) });
        a.slow = 0;
        return say(false, `${name}: ${sel} never came`);
      }
      if (i < to.length - 1) await el.click();
      if (i < to.length - 1) await rest(120);
    }
    if (o.hold) await p.waitForFunction(() => !document.querySelector("[role=dialog] [data-hold]")?.disabled, null, { timeout: 15000 }).catch(() => {});
    const tapped = Date.now();
    await p.evaluate(() => {
      window.__signs = [];
      const s0 = performance.now();
      const was = document.body.innerText.replace(/^Updating\s*/, "");
      const look = () => {
        const t = Math.round(performance.now() - s0);
        const busy = !!document.querySelector("[data-busy], [data-heard]");
        const changed = document.body.innerText.replace(/^Updating\s*/, "") !== was;
        const toast = document.querySelector("[data-toast]")?.innerText ?? "";
        const line = !!document.querySelector("[data-updating]");
        const k = `${busy ? "busy " : ""}${changed ? "changed " : ""}${line ? "line " : ""}${toast ? `"${toast.replace(/\s+/g, " ")}"` : ""}`;
        if (window.__signs.at(-1)?.[1] !== k) window.__signs.push([t, k]);
        if (t < 12000) requestAnimationFrame(look);
      };
      look();
    });
    if (o.hold) {
      const box = await el.boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await p.mouse.down();
      await rest(o.hold);
      await p.mouse.up();
    } else await el.click();
    await rest(700);
    await p.screenshot({ path: path.join(OUT, `taps-${name}-1.png`) });
    await rest(SLOW * 2 + 4000);
    await p.screenshot({ path: path.join(OUT, `taps-${name}-2.png`) });
    const signs = await p.evaluate(() => window.__signs).catch(() => []);
    const sent = a.writes.filter((x) => write.test(x.what) && !x.dry);
    const sign = signs.find(([, k]) => /busy|changed|"/.test(k));
    console.log(`       ${name}: tapped ${tapped - t0} ms in; ${sent.length ? `sent ${sent.map((x) => `${x.at - tapped} ms after`).join(", ")}` : "not sent"}; signs: ${signs.slice(0, 7).map(([t, k]) => `${t} ${k || "nothing"}`).join(" · ").slice(0, 420)}`);
    const why = signs.some(([, k]) => /"[^"]+"/.test(k));
    say(sent.length === 1 || (sent.length === 0 && why), `${name}: once, or says why not`, `${sent.length}`);
    say(!!sign && sign[0] < 1000, `${name}: it shows it's heard within a second`, sign ? `${sign[0]} ms: ${sign[1].trim().slice(0, 80)}` : "no sign");
    a.slow = a.slowWrites = 0;
    await a.settled();
  };
  const S = w.seasonId;
  const alex = await phone("alex");
  const pool = `/show/${S}/game/${w.leagues.pool}`;
  const lineup = `/show/${S}/game/${w.leagues.lineup}`;
  await alex.warm([`/show/${S}/tonight`, `/show/${S}/games`, pool, lineup]);
  await tap(alex, pool, "pick", ["[data-pick]:not([disabled]):visible"], /PUT|POST|PATCH/, {});
  await tap(alex, lineup, "lineup", ["button:visible:has-text(', bench')"], /PUT|POST|PATCH/, {});
  const sam = await phone("sam");
  await sam.warm([`/show/${S}/tonight`]);
  await tap(sam, `/show/${S}/tonight`, "reveal", ["[data-seen-it-yes]:visible, [data-ask-yes]:visible, [data-step-seen]:visible, [data-reveal-first]:visible", "[role=dialog] [data-step-guard-yes]:visible"], /reveal|follows/, {});
  await alex.warm([pool]);
  const jordan = await phone("jordan");
  await jordan.warm([pool]);
  await tap(jordan, pool, "leave", [":not([inert]) > * > [data-game-menu-open]:visible >> nth=-1", "[data-leave-game]:visible", "[role=dialog] [data-hold]:visible"], /leave|people|members/i, { hold: 2500 });
  for (const b of [alex, sam, jordan]) {
    say(!b.errors.length, "no page error", b.errors[0]);
    await b.close();
  }
}

async function version() {
  const w = VERSION === "keep" ? await fixture.up(db) : null;
  const paths = ["/home"];
  if (w) {
    if (fs.existsSync(PHONE)) fs.unlinkSync(PHONE);
    const a = await phone("alex", { phone: PHONE });
    paths.push(`/show/${w.seasonId}/tonight`, `/show/${w.seasonId}/games`);
    await a.warm([...paths, "/home"]);
    await a.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    fs.writeFileSync(`${PHONE}.paths`, JSON.stringify(paths));
    say(await a.page.evaluate(() => !!localStorage.getItem("gys.kept-reads")), "Home kept by the older build");
    return a.close();
  }
  const a = await phone(null, { phone: PHONE });
  for (const at of JSON.parse(fs.readFileSync(`${PHONE}.paths`, "utf8"))) {
    const got = await a.opened(at, `version-${at === "/home" ? "home" : at.split("/").pop()}`);
    say(!/went wrong|Application error/i.test(got.after) && linesOf(got.after).size > 8, `${short(at)}: opened by this build`, `its words at ${first(got)} ms`);
  }
  say(!a.errors.length, "no page error", a.errors[0]);
  await a.close();
  await fixture.down(db);
}

(async () => {
  try {
    if (VERSION) await version();
    else for (const [k, f] of Object.entries({ back, shared, scores, night, fields, taps })) if (ONLY.includes(k)) await f();
  } catch (e) {
    console.error(e);
    failed++;
  } finally {
    if (!VERSION && !args.includes("--keep")) await fixture.down(db).catch(() => {});
    await db.end();
  }
  console.log(failed ? `\n${failed} failed` : "\nall good");
  process.exit(failed ? 1 : 0);
})();
