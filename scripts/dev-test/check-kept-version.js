// Dev-only: what a phone kept under the build that's live, opened by the one that comes next (src/lib/kept-pages.ts PAGE_READS and HOME_READS;
// src/new/kept-reads.tsx). check-kept-pages.js proves a build on its own pages; this proves it on the last release's, which is what every phone
// holds the morning after. Run `keep` on the older build, then `open` on this one, on the same port and database (the store is the address's):
//
//   node scripts/dev-test/check-kept-version.js keep --port=3032 --phone=<dir>      the older build running there
//   node scripts/dev-test/check-kept-version.js open --port=3032 --phone=<dir>      then this one
//        [--who=alex,casey,sam] [--tabs=tonight,games,episodes,cast,chat] [--game=W1] [--slow=3000] [--shots=<dir>] [--world=.ui-atlas/ti/world.json]
//        [--values]   what a field says now where it said something else, too
//
//   opened     Home, each tab and a game's page with every read --slow ms away: what's on screen before then came from the phone. No error, nothing
//              of the store dropped (a page that couldn't draw it), and what it says then beside what it says once the server has answered
//   answers    each read the phone holds beside the same read from this build: fields gone, new, or of another kind. A new one the screens
//              need, or one gone or changed, is what a read's number is for: raise it, and run this again
//
// The world of episodes-lab-world.js (or tonight-lab-world.js) up, the server on its clock (tonight-lab-world.js's header). Reads only; zt
// people only. The older build's checkout may not have this file: run a copy with --lib=<this repo's scripts/dev-test>. Exits 1 on a failure.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const [mode, ...args] = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.env.BASE = `http://localhost:${arg("port", "3032")}`;
const { open, BASE } = require(path.resolve(arg("lib", __dirname), "browser.js"));
if (!["keep", "open"].includes(mode) || !arg("phone")) throw new Error("usage: check-kept-version.js keep|open --port=<port> --phone=<dir>");
const W = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const DIR = path.resolve(arg("phone"));
const SHOTS = arg("shots");
const SLOW = Number(arg("slow", "3000"));
const game = W.leagues[arg("game", "W1")] ?? Object.values(W.leagues)[0];
const show = `/show/${W.seasonId}`;
const pagesOf = (who) => [["home", "/home"], ...arg("tabs", "tonight,games,episodes,cast,chat").split(",").map((t) => [t, `${show}/${t}`]), ...(who === "casey" ? [] : [["a game", `${show}/games?page=league&league=${game}`]])];
fs.mkdirSync(DIR, { recursive: true });
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const say = (ok, words) => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${words}`);
};

/** Everything kept for the shows (IndexedDB), and Home's (localStorage). */
const dump = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        const home = localStorage.getItem("gys.kept-reads");
        const req = indexedDB.open("gys-kept", 1);
        req.onerror = () => resolve({ home, reads: [] });
        req.onupgradeneeded = () => req.transaction.abort();
        req.onsuccess = () => {
          const all = req.result.transaction("reads").objectStore("reads").getAll();
          all.onsuccess = () => (req.result.close(), resolve({ home, reads: all.result }));
          all.onerror = () => resolve({ home, reads: [] });
        };
      })
  );
/** A store put back into a phone that has never opened the app: the rows as they were written. */
const restore = (p, kept) =>
  p.evaluate(
    (k) =>
      new Promise((resolve, reject) => {
        if (k.home) localStorage.setItem("gys.kept-reads", k.home);
        for (const [key, v] of Object.entries(k.other ?? {})) localStorage.setItem(key, v);
        const req = indexedDB.open("gys-kept", 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore("reads").createIndex("group", "group");
          req.result.createObjectStore("groups");
        };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(["reads", "groups"], "readwrite");
          for (const r of k.reads) {
            tx.objectStore("reads").put(r, `${r.group}|${JSON.stringify(r.key)}`);
            tx.objectStore("groups").put(r.at, r.group);
          }
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    kept
  );

/** The fields of an answer, by path (a list's by its items together), with what kind each is. Keys that are ids or names are one: `*`. */
function shapeOf(x, at = "", out = new Map()) {
  const kind = x === null ? "null" : Array.isArray(x) ? "list" : typeof x;
  out.set(at, (out.get(at) ?? new Set()).add(kind));
  if (Array.isArray(x)) x.forEach((y) => shapeOf(y, `${at}[]`, out));
  else if (kind === "object") for (const [k, v] of Object.entries(x)) shapeOf(v, `${at}.${/^[\w$]{1,28}$/.test(k) && !/^\d+$/.test(k) && !/[0-9a-f]{8,}|^c\d+$|_\d+$/i.test(k) ? k : "*"}`, out);
  return out;
}
/** The values that differ where the shape doesn't, by path, a few of each: the same read of the same season, by two builds. (Times, and how
 *  long ago or to go, move on their own.) */
function values(was, now, at = "", out = new Map()) {
  if (was && now && typeof was === "object" && typeof now === "object") {
    if (Array.isArray(was) && Array.isArray(now) && was.length !== now.length) out.set(`${at} (${was.length} → ${now.length} items)`, 1);
    for (const k of Object.keys(was)) if (k in now) values(was[k], now[k], Array.isArray(was) ? `${at}[]` : `${at}.${/^[\w$]{1,28}$/.test(k) && !/[0-9a-f]{8,}/i.test(k) ? k : "*"}`, out);
  } else if (was !== now && !(typeof was === "string" && /^\d{4}-\d\d-\d\dT/.test(was))) {
    const s = `${at}: ${JSON.stringify(was)?.slice(0, 60)} → ${JSON.stringify(now)?.slice(0, 60)}`;
    if ([...out.keys()].filter((x) => x.startsWith(`${at}: `)).length < 3) out.set(s, 1);
  }
  return out;
}
/** What the two shapes differ in: gone, new, another kind (null beside a kind isn't one). */
function between(was, now) {
  const [a, b] = [shapeOf(was), shapeOf(now)];
  const real = (s) => [...(s ?? [])].filter((k) => k !== "null").sort().join("/");
  // Only the top of what's gone or new: its own fields go with it.
  const tops = (xs) => xs.filter((p) => !xs.some((q) => q !== p && (p.startsWith(`${q}.`) || p.startsWith(`${q}[`))));
  return {
    gone: tops([...a.keys()].filter((p) => !b.has(p) && real(a.get(p)))),
    added: tops([...b.keys()].filter((p) => !a.has(p) && real(b.get(p)))),
    kind: [...a.keys()].filter((p) => b.has(p) && real(a.get(p)) && real(b.get(p)) && real(a.get(p)) !== real(b.get(p))).map((p) => `${p} (${real(a.get(p))} → ${real(b.get(p))})`),
  };
}

async function phone(who, o = {}) {
  const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true });
  const p = b.page;
  const me = { p, close: b.close, slow: 0, errors: [], drops: [] };
  p.on("pageerror", (e) => me.errors.push(e.message));
  p.on("console", (m) => /\[kept\] dropped/.test(m.text()) && me.drops.push(m.text().slice(0, 300)));
  await p.addInitScript((by) => {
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
  await p.route("**/api/**", async (r) => {
    if (me.slow) await rest(me.slow);
    await r.continue().catch(() => {});
  });
  if (o.kept) {
    // (An answer of the address's own, which runs none of the app: the store goes in before anything reads it.)
    await p.goto(`${BASE}/api/me`, { waitUntil: "load" });
    await restore(p, o.kept);
  }
  me.words = () => p.evaluate(() => (location.pathname.startsWith("/home") ? (document.querySelector("[data-hub]") ? document.querySelector("main, [data-hub]")?.innerText : "") : document.querySelector("[data-tab]")?.closest("[data-loaded]") ? document.querySelector("main")?.innerText : "") || "").catch(() => "");
  /** What holds a page that isn't there yet: its reads on their first load, and whatever in it says it's busy. */
  me.holding = () =>
    p
      .evaluate(() => {
        let f = null;
        for (const el of [...document.querySelectorAll("body *")].slice(0, 400)) {
          f = el[Object.keys(el).find((k) => k.startsWith("__reactFiber"))] ?? null;
          while (f && !f.memoizedProps?.client?.getQueryCache) f = f.return;
          if (f) break;
        }
        const reads = f ? f.memoizedProps.client.getQueryCache().getAll().filter((q) => q.state.status === "pending" && q.getObserversCount() > 0 && q.state.fetchStatus !== "idle").map((q) => q.queryKey.slice(1).filter((x) => typeof x !== "string" || x.length < 30).join(" ")) : ["(no cache found)"];
        return [...reads, ...[...document.querySelectorAll("[data-tab] [aria-busy]:not([aria-busy=false])")].map((e) => `busy: ${e.outerHTML.slice(0, 80)}`)];
      })
      .catch(() => []);
  /** There, and when its own content was first on screen. */
  me.go = async (to, until = 30000) => {
    const t0 = Date.now();
    me.held = null;
    await p.goto(BASE + to, { waitUntil: "commit" });
    for (;;) {
      if (me.slow && !me.held && Date.now() - t0 > me.slow * 0.8) me.held = await me.holding();
      const w = await me.words();
      if (w.trim().length > 40) return { ms: Date.now() - t0, words: w };
      if (Date.now() - t0 > until) return { ms: Infinity, words: "" };
      await rest(30);
    }
  };
  me.settle = async () => {
    await p.waitForFunction(() => !document.querySelector("[data-updating]"), null, { timeout: 30000 }).catch(() => {});
    await rest(5000);
  };
  return me;
}

(async () => {
  for (const who of arg("who", "alex,casey,sam").split(",")) {
    const file = path.join(DIR, `${who}.json`);
    console.log(who);
    if (mode === "keep") {
      const me = await phone(who);
      for (const [name, to] of pagesOf(who)) {
        const r = await me.go(to);
        await me.settle();
        if (r.ms === Infinity) say(false, `${name} never showed`);
      }
      const kept = await dump(me.p);
      // The rest of what the app keeps of itself on the phone (the tab's side, what's been looked at): as the phone would have it.
      kept.other = await me.p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k !== "gys.kept-reads")));
      fs.writeFileSync(file, JSON.stringify(kept));
      say(kept.reads.length > 0, `${kept.reads.length} reads of its shows kept, ${Math.round(kept.reads.reduce((t, r) => t + r.json.length, 0) / 1024)} KB: ${[...new Set(kept.reads.map((r) => `${r.name} ${r.shape}`))].join(", ")}; Home's ${kept.home ? `${Math.round(kept.home.length / 1024)} KB` : "none"}`);
      say(!me.errors.length, `no page error${me.errors.length ? `: ${me.errors.join(" | ")}` : ""}`);
      await me.close();
      continue;
    }
    const kept = JSON.parse(fs.readFileSync(file, "utf8"));
    // Each page from the older build's store as it was written, on a phone of its own: one page's fresh reads never help the next.
    for (const [name, to] of pagesOf(who)) {
      const me = await phone(who, { kept });
      me.slow = SLOW;
      const got = await me.go(to);
      const held = me.held;
      await rest(500);
      if (SHOTS) await me.p.screenshot({ path: path.join(SHOTS, `${who}-${name.replace(/\W+/g, "-")}-kept.png`) });
      await me.settle();
      const after = await me.words();
      if (SHOTS) await me.p.screenshot({ path: path.join(SHOTS, `${who}-${name.replace(/\W+/g, "-")}-after.png`) });
      const lines = (w) => new Set(w.split("\n").map((x) => x.replace(/\d+/g, "#").trim()).filter((x) => x.length > 3));
      const [a, b] = [lines(got.words), lines(after)];
      const only = [...a].filter((x) => !b.has(x));
      say(!me.errors.length && !me.drops.length, `${name}: ${got.ms < SLOW ? `there from the phone at ${got.ms} ms` : `waits for the server (${got.ms} ms)`}, no error, nothing dropped${me.errors.length ? `: ${me.errors.join(" | ")}` : ""}${me.drops.length ? `: ${me.drops.join(" | ")}` : ""}`);
      if (got.ms >= SLOW) console.log(`         held by: ${(held ?? []).join(", ") || "nothing it says"}`);
      if (got.ms < SLOW && only.length) console.log(`         said from the phone and not after: ${only.slice(0, 8).map((x) => `"${x.slice(0, 90)}"`).join(", ")}`);
      if (/went wrong|Application error|couldn.t load/i.test(await me.p.evaluate(() => document.body.innerText))) say(false, `${name}: an error on screen`);
      if (name === pagesOf(who).at(-1)[0]) {
        // The same reads as this build answers them.
        me.slow = 0;
        for (const [, x] of pagesOf(who)) {
          await me.go(x);
          await me.settle();
        }
        const now = await dump(me.p);
        const by = new Map(now.reads.map((r) => [JSON.stringify(r.key), r]));
        const home = (h) => new Map((h ? JSON.parse(h).state.queries : []).map((q) => [JSON.stringify(q.queryKey), q.state.data]));
        const [hw, hn] = [home(kept.home), home(now.home)];
        const said = new Map();
        const note = (n, was, is) => {
          const d = between(was, is);
          for (const k of ["gone", "added", "kind"]) for (const x of d[k]) said.set(`${n} ${k} ${x}`, (said.get(`${n} ${k} ${x}`) ?? 0) + 1);
          if (args.includes("--values")) for (const x of values(was, is).keys()) said.set(`${n} now ${x}`, 1);
        };
        for (const r of kept.reads) if (by.has(JSON.stringify(r.key))) note(r.name, JSON.parse(r.json), JSON.parse(by.get(JSON.stringify(r.key)).json));
        for (const [k, was] of hw) if (hn.has(k)) note(`home:${JSON.parse(k)[1]}`, was, hn.get(k));
        console.log(`  answers: ${kept.reads.filter((r) => by.has(JSON.stringify(r.key))).length} of ${kept.reads.length} reads asked again, and Home's ${[...hw.keys()].filter((k) => hn.has(k)).length}`);
        for (const x of said.keys()) console.log(`         ${x}`);
        const fresh = [...new Set(now.reads.map((r) => r.name))].filter((n) => !kept.reads.some((r) => r.name === n));
        if (fresh.length) console.log(`         kept by this build and not by the older: ${fresh.join(", ")}`);
      }
      await me.close();
    }
  }
  console.log(bad ? `${bad} failed` : "all good");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
