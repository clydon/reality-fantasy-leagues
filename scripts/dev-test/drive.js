// Dev-only: one browser kept open and driven a step at a time, for walking the app as a person does (docs/HUMAN-WALKTHROUGH-DESIGN.md): look at the
// shot, decide the next tap, send it. One Chromium for a whole session's looking, where a script a look opens one each time.
//
//   BASE=http://localhost:<port> node scripts/dev-test/drive.js serve --db=restore_<name> --shots=<dir> [--at=3947] [--width=390 --height=844] [--motion=reduce]
//        in a window of its own (or in the background); it listens on this machine only
//   node scripts/dev-test/drive.js do [--at=3947] < step.js
//        runs step.js in it and prints what it returns and any page error since the last step. In reach:
//          page      Playwright's page;  go("/home")  opens a path and waits for its reads;  tap("Start a game")  taps the words (or a selector) as a finger does
//          shot("name", { full })  the picture;  as("alex")  becomes that person (a session of its own on the copy);  phone()  a phone never here before
//          words()  what the screen says (the sheet on top, else the page);  small()  tap targets under 40 px in view;  overflow()  what's wider than the phone
//   node scripts/dev-test/drive.js stop [--at=3947]
//   --db=own is this folder's own database (.env.local), for its made-up zt_ people alone.
//
// A restore_ or zt database on this machine only (it makes sessions there, gone when it stops). Shots of a copy hold real people's data: outside the
// repo or in a gitignored folder. Prints whatever the step returns.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const [mode, ...args] = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const AT = Number(arg("at", "3947"));

/** Sends a step to the one that's serving. */
function send(route, body) {
  return new Promise((ok, no) => {
    const r = http.request({ host: "127.0.0.1", port: AT, path: route, method: "POST" }, (res) => {
      let t = "";
      res.on("data", (d) => (t += d)).on("end", () => ok({ status: res.statusCode, text: t }));
    });
    r.on("error", no);
    r.end(body);
  });
}

async function serve() {
  const { Pool } = require("pg");
  const { open, BASE } = require("./browser");
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("a local database only");
  const own = arg("db") === "own";
  if (!own && !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, or --db=own");
  if (!own) url.pathname = `/${arg("db")}`;
  const pool = new Pool({ connectionString: url.toString(), max: 2 });
  const SHOTS = path.resolve(arg("shots", ".ui-atlas/drive"));
  fs.mkdirSync(SHOTS, { recursive: true });
  const size = { width: Number(arg("width", "390")), height: Number(arg("height", "844")) };
  const tokens = [];
  let b = null;
  let seen = 0;
  const it = {
    async phone(o = {}) {
      if (b) await b.close().catch(() => {});
      b = await open({ ...size, motion: arg("motion", "on"), ...o });
      seen = 0;
      it.page = b.page;
      it.page.setDefaultTimeout(12000);
      return "a new phone";
    },
    async as(who, o) {
      if (own && !/^zt_/.test(who)) throw new Error("--db=own: a zt_ person");
      await it.phone(o);
      const u = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [who])).rows[0];
      if (!u) throw new Error(`nobody called ${who}`);
      const token = crypto.randomBytes(24).toString("base64url");
      await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '9 hours', now(), now())`, [crypto.randomUUID(), token, u.id]);
      tokens.push(token);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      await it.page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
      return `${who}'s phone`;
    },
    async go(to, wait = 900) {
      await it.page.goto(BASE + to, { waitUntil: "load", timeout: 120000 });
      await b.quiet(700, 25000);
      await it.page.waitForTimeout(wait);
      return it.page.url().replace(BASE, "");
    },
    async tap(what, { nth = 0, wait = 900, exact = false } = {}) {
      const top = it.page.locator('[role="dialog"]:not([aria-hidden="true"])');
      const within = (await top.count()) ? top.last() : it.page.locator("body");
      const by = /^[.#[]|^css=/.test(what)
        ? it.page.locator(what.replace(/^css=/, ""))
        : within.locator("button, a, [role=button], [role=tab], [role=radio], [role=switch], label, summary, input").filter({ hasText: exact ? new RegExp(`^\\s*${what.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) : what });
      const el = (await by.count()) ? by.nth(nth) : within.getByLabel(what).nth(nth);
      await el.click({ timeout: 8000 });
      await b.quiet(400, 15000);
      await it.page.waitForTimeout(wait);
      return it.page.url().replace(BASE, "");
    },
    async shot(name, { full = false } = {}) {
      const file = path.join(SHOTS, `${name}.png`);
      await it.page.screenshot({ path: file, fullPage: full });
      return file;
    },
    words: (n = 1800) =>
      it.page.evaluate((n) => {
        const open = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getBoundingClientRect().height > 40 && d.getAttribute("aria-hidden") !== "true");
        return ((open.pop() ?? document.body).innerText || "").replace(/\n\s*\n+/g, "\n").trim().slice(0, n);
      }, n),
    small: () =>
      it.page.evaluate(() =>
        [...document.querySelectorAll("button, a, [role=button], [role=tab], input, select")]
          .map((e) => ({ r: e.getBoundingClientRect(), t: (e.getAttribute("aria-label") || e.innerText || e.tagName).replace(/\s+/g, " ").slice(0, 50) }))
          .filter(({ r }) => r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && (r.height < 40 || r.width < 32))
          .map(({ r, t }) => `${t}: ${Math.round(r.width)}x${Math.round(r.height)}`),
      ),
    overflow: () =>
      it.page.evaluate(() => (document.documentElement.scrollWidth <= innerWidth ? [] : [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map((e) => e.className || e.tagName))),
    quiet: (...a) => b.quiet(...a),
    q: async (sql, p) => (await pool.query(sql, p)).rows,
    BASE,
    SHOTS,
  };
  let line = Promise.resolve();
  const end = async () => {
    if (b) await b.close().catch(() => {});
    if (tokens.length) await pool.query("DELETE FROM session WHERE token = ANY($1)", [tokens]).catch(() => {});
    await pool.end();
    process.exit(0);
  };
  http
    .createServer((req, res) => {
      // This machine's own scripts only: a web page can't send this (a browser always says its Origin on a POST).
      if (req.method !== "POST" || req.headers.origin) return res.writeHead(403).end();
      let body = "";
      req.on("data", (d) => (body += d)).on("end", () => {
        if (req.url === "/stop") return res.end("stopped"), void end();
        line = line.then(async () => {
          let out;
          let status = 200;
          try {
            const names = Object.keys(it).filter((k) => k !== "page");
            // The page of whoever's phone it is by then: as() and phone() part-way through a step open another.
            const page = new Proxy({}, { get: (_, k) => (typeof it.page[k] === "function" ? it.page[k].bind(it.page) : it.page[k]) });
            const AsyncFunction = (async () => {}).constructor;
            out = await new AsyncFunction("page", ...names, body)(page, ...names.map((k) => it[k]));
          } catch (e) {
            status = 500;
            out = String(e.message ?? e).split("\n").slice(0, 6).join("\n");
          }
          const errors = b ? b.errors.slice(seen) : [];
          seen = b ? b.errors.length : 0;
          res.writeHead(status).end([typeof out === "string" ? out : JSON.stringify(out, null, 1), ...errors.map((e) => `[page error] ${e.slice(0, 300)}`)].filter(Boolean).join("\n"));
        });
      });
    })
    .listen(AT, "127.0.0.1", () => console.log(`driving on ${AT}`));
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, end);
  // A tap still waiting when its page goes away: said, never the end of the whole walk.
  process.on("unhandledRejection", (e) => console.log(`after its step: ${String(e?.message ?? e).split("\n")[0]}`));
}

(async () => {
  if (mode === "serve") return serve();
  if (mode !== "do" && mode !== "stop") throw new Error("serve, do or stop");
  const { status, text } = await send(mode === "stop" ? "/stop" : "/do", mode === "do" ? fs.readFileSync(0, "utf8") : "");
  console.log(text);
  if (status !== 200) process.exitCode = 1;
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
