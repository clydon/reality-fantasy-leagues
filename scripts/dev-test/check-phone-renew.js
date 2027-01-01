/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a phone that signed up for notifications before our keys changed, opened (note 1084; src/lib/push-client.ts), on night-polls-look.js's made-up
// people (zt-np-*). The browser's sign-up and both keys are made up, and nothing is sent anywhere.
//
//   first    Settings' Notifications as the phone is opened: what its switch says of a sign-up nothing reaches, and what it is after
//   quiet    the app opened on Home and left alone: signed up again by itself, once, the server has the new address and not the old, nothing said
//   off      turned off from another phone: opening it leaves it off
//   fine     signed up with today's key: nothing is touched
//
//   BASE=http://localhost:3072 node scripts/dev-test/check-phone-renew.js <out dir> [--parts=first,quiet,off,fine] [--size=412x760] [--name=after] [--keep]
//
// Needs a server on BASE with this checkout, on the same local database as AUTH_DATABASE_URL. Its keys may be blank: today's is written into the page's
// own copy of the code. Everything it makes goes at the end. Exit 1 on a failure.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");
const night = require("./night-polls-look");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/night-polls");
const PARTS = opt("parts", "first,quiet,off,fine").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const NAME = opt("name", "after");
const TODAY = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString("base64url");
const OLD = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 3)]).toString("base64url");
const AT = "http://127.0.0.1:9/zt-np-phone-";
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more !== "" && !yes ? `  (${String(more).slice(0, 700)})` : ""}`));

// With the server's key blank, what comes after "is there a key?" isn't in the code it sends: those two are put back from the source.
const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, "..", "..", "src", "lib", "push-client.ts"), "utf8").replace(/\r/g, ""), { compilerOptions: { target: "ES2022", module: "ESNext" } }).outputText;
const whole = (name) => source.match(new RegExp(`^(?:export )?(async function ${name}\\([\\s\\S]*?^})`, "m"))?.[1];

/** In the page: a phone signed up with `key`, kept from page to page. */
function madeUp({ key, at }) {
  const K = "zt-phone";
  const read = () => JSON.parse(localStorage.getItem(K) ?? "null");
  const write = (x) => localStorage.setItem(K, JSON.stringify(x));
  if (location.origin === "null") return;
  if (!read()) write({ sub: { endpoint: `${at}old`, key }, n: 0, did: [] });
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const make = (s) => ({
    endpoint: s.endpoint,
    options: { applicationServerKey: bytes(s.key).buffer },
    toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: "k", auth: "a" } }),
    unsubscribe: async () => (write({ ...read(), sub: null, did: [...read().did, "let go"] }), true),
  });
  const pushManager = {
    getSubscription: async () => (read().sub ? make(read().sub) : null),
    subscribe: async (o) => {
      const was = read();
      const sub = { endpoint: `${at}new${was.n + 1}`, key: btoa(String.fromCharCode(...new Uint8Array(o.applicationServerKey))) };
      write({ sub, n: was.n + 1, did: [...was.did, "signed up"] });
      return make(sub);
    },
  };
  const registration = { pushManager };
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => registration, register: async () => registration, ready: Promise.resolve(registration), controller: null, addEventListener() {}, removeEventListener() {} } });
  Object.defineProperty(Notification, "permission", { configurable: true, get: () => "granted" });
  Notification.requestPermission = async () => (write({ ...read(), did: [...read().did, "asked"] }), "granted");
}

(async () => {
  let b = null;
  const { pool } = night;
  const rows = async (id) => (await pool.query("SELECT endpoint FROM push_subscriptions WHERE user_id = $1 ORDER BY endpoint", [id])).rows.map((r) => r.endpoint.slice(AT.length));
  const clear = async () => {
    await pool.query("DELETE FROM push_subscriptions WHERE endpoint LIKE $1", [`${AT}%`]);
    await pool.query("DELETE FROM app_settings WHERE key = $1", [`phone_off:${require("crypto").createHash("sha256").update(`${AT}old`).digest("hex")}`]);
  };
  try {
    const w = await night.up({ n: 3, episode: 9, minutes: 90, into: 2 * 1440 });
    const me = w.users[0];
    /** The app on a phone signed up with `key`, its row on the server. */
    const phone = async (key) => {
      await b?.close();
      await clear();
      await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent) VALUES ($1, $2, 'k', 'a', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36')", [me.id, `${AT}old`]);
      b = await open({ user: me.username, pass: night.PASS, width: W, height: H, worker: false });
      const p = b.page;
      p.setDefaultTimeout(60_000);
      let put = 0;
      await p.context().route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
        const res = await route.fetch();
        const text = await res.text();
        const body = text.replace(/(todaysKey\s*=\s*\(\)\s*=>\s*)[^;]*;/g, (_, a) => (put++, `${a}"${TODAY}";`)).replace(/^async function (renew|enablePushOnThisDevice)\([\s\S]*?^}/gm, (was, name) => whole(name) ?? was);
        await route.fulfill({ response: res, body });
      });
      await p.context().addInitScript(madeUp, { key, at: AT });
      return { p, put: () => put, is: () => p.evaluate(() => JSON.parse(localStorage.getItem("zt-phone"))) };
    };
    const toast = async (p) => (await p.locator("[data-toast]").allInnerTexts()).join("").trim().length;
    const settings = async (p) => {
      await p.goto(`${BASE}/settings?page=notifications`, { waitUntil: "load", timeout: 180_000 });
      const row = p.locator("[data-row=this-phone]");
      await row.waitFor();
      await p.waitForFunction(() => !document.querySelector("[data-row=this-phone]")?.disabled, null, { timeout: 20_000 }).catch(() => {});
      return row;
    };
    const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}-${NAME}.png`) }).then(() => console.log(`      ${name}-${NAME}.png`));

    if (PARTS.includes("first")) {
      const { p, is, put } = await phone(OLD);
      const row = await settings(p);
      // (The first ask of a dev server is slow: the switch follows once it's answered.)
      await p.waitForFunction(() => document.querySelector("[data-row=this-phone]")?.getAttribute("data-on") === "on", null, { timeout: 20_000 }).catch(() => {});
      const says = await row.getAttribute("data-on");
      const now = await is();
      ok(put() > 0, "today's key is in the page's code");
      const works = now.sub && Buffer.from(now.sub.key, "base64").equals(Buffer.from(TODAY, "base64url"));
      ok((says === "on") === !!works, "Settings says on only for a sign-up that works", `it says ${says}; ${JSON.stringify(now)}`);
      ok(says === "on", "and it is on again", says);
      ok(JSON.stringify(await rows(me.id)) === '["new1"]', "the server has the new address and not the old", JSON.stringify(await rows(me.id)));
      await b.settle();
      await shot(p, "phone-settings");
    }
    if (PARTS.includes("quiet")) {
      const { p, is } = await phone(OLD);
      await p.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180_000 });
      const end = Date.now() + 30_000;
      let said = 0;
      while (Date.now() < end && (await rows(me.id)).join() !== "new1") {
        said += await toast(p);
        await p.waitForTimeout(250);
      }
      ok((await rows(me.id)).join() === "new1", "opened and left alone, it's signed up again", (await rows(me.id)).join());
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      await p.waitForTimeout(6000);
      const s = await is();
      ok(s.did.join() === "let go,signed up", "once: the next open does nothing, and nobody was asked", s.did.join());
      ok(said === 0, "nothing's said");
    }
    if (PARTS.includes("off")) {
      const { p, is } = await phone(OLD);
      const id = (await pool.query("SELECT id FROM push_subscriptions WHERE endpoint = $1", [`${AT}old`])).rows[0].id;
      const r = await p.request.delete(`${BASE}/api/me/phones`, { data: { id }, headers: { origin: BASE } });
      ok(r.ok(), "turned off from another phone", r.status());
      const row = await settings(p);
      ok((await row.getAttribute("data-on")) === "off" && !(await rows(me.id)).length && !(await is()).sub, "opened, it stays off, and Settings says so", JSON.stringify([await rows(me.id), await is()]));
      await row.click();
      await p.waitForFunction(() => document.querySelector("[data-row=this-phone]")?.getAttribute("data-on") === "on");
      ok((await rows(me.id)).length === 1, "a tap turns it on again");
    }
    if (PARTS.includes("fine")) {
      const { p, is } = await phone(TODAY);
      const row = await settings(p);
      await p.waitForTimeout(5000);
      ok((await row.getAttribute("data-on")) === "on" && !(await is()).did.length && (await rows(me.id)).join() === "old", "signed up with today's key: nothing is touched", JSON.stringify(await is()));
    }
  } catch (e) {
    ok(false, "it ran", e.stack);
  } finally {
    await b?.close().catch(() => {});
    await clear().catch(() => {});
    if (!args.includes("--keep")) await night.down();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
