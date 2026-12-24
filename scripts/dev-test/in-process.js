/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only test bank: the app's own API routes, called in this process with no server up. A check that only asks routes runs in seconds, on a
// busy machine, and can ask them again with one module stood in for (jiti can't set a TypeScript module's export: a stand-in file can).
//
//   const app = require("./in-process").app({ standIns: { "@/lib/game/said": path.join(__dirname, "stand-ins", "said-open.ts") } });
//   const sam = await app.signIn("zt_nd_sam", "zt-pass-12345");
//   const { status, text, json } = await sam("GET", "/api/seasons/<id>/chat?couch=<id>");
//   app.pushes                        every push sent since, as the phone would get it: { endpoint, ...payload }
//
// Every request says its sports data is a stand-in that isn't there, so nothing asks ESPN. Pushes are caught, never sent: give somebody a
// push_subscriptions row (app.phone(pool, userId)) to have theirs. What a route puts off till after its answer (next's after()) runs at once
// here: `await app.settled()` before looking at what it did. Needs .env.local's local database; refuses any other.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

/** This checkout; or, to compare with another commit, a copy of its src and db somewhere under this folder (node_modules is found from there). */
const ROOT = process.env.IN_PROCESS_ROOT ? path.resolve(process.env.IN_PROCESS_ROOT) : path.join(__dirname, "..", "..");
const API = path.join(ROOT, "src", "app", "api");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("in-process.js runs against a local database only");
process.env.NODE_ENV = "development";
const BASE = process.env.BETTER_AUTH_URL || "http://localhost:3000";
/** A stand-in ESPN nobody's behind: a loopback port nothing listens on. */
const NO_SPORTS = "http://127.0.0.1:59999";

// Pushes: keys of our own, and the sender's last step caught (push-core.js deliver).
const webpush = require("web-push");
const keys = webpush.generateVAPIDKeys();
Object.assign(process.env, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: "mailto:zt@example.com" });
const pushes = [];
// The stand-in that isn't there is said once, not every time something would have asked it.
const complain = console.error;
console.error = (...a) => (/^\[held\]/.test(String(a[0])) ? undefined : complain(...a));
webpush.sendNotification = async (sub, payload) => void pushes.push({ endpoint: sub.endpoint, ...JSON.parse(payload) });

/** Every route file, as the pattern its folder says; the more exact first. */
function routes() {
  const out = [];
  const walk = (dir, parts) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(dir, f.name), [...parts, f.name]);
      else if (f.name === "route.ts") {
        const names = [];
        const re = parts.map((p) => {
          const all = /^\[\.\.\.(\w+)\]$/.exec(p);
          const one = /^\[(\w+)\]$/.exec(p);
          if (all || one) names.push((all ?? one)[1]);
          return all ? "(.+)" : one ? "([^/]+)" : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        });
        out.push({ file: path.join(dir, f.name), re: new RegExp(`^/api/${re.join("/")}/?$`), names, rest: /^\w+$/.test(parts.at(-1).slice(4, -1)) && parts.at(-1).startsWith("[...") ? parts.at(-1).slice(4, -1) : null, loose: parts.some((p) => p.startsWith("[...")) ? 1000 - parts.length : names.length });
      }
    }
  };
  walk(API, []);
  return out.sort((a, b) => a.loose - b.loose);
}

/** `whole`: one copy of every module for all its routes, as a server has it: much quicker, and only for a process with this one app in it. */
function app({ standIns = {}, whole = false } = {}) {
  const jiti = require("jiti")(__filename, { interopDefault: true, fsCache: true, moduleCache: whole, alias: { "next/server": path.join(__dirname, "stand-ins", "next-server.js"), ...standIns, "@db": path.join(ROOT, "db"), "@": path.join(ROOT, "src") } });
  const list = routes();
  const kept = new Map();
  const load = (file) => (kept.has(file) ? kept.get(file) : (kept.set(file, jiti(file)), kept.get(file)));

  /** The route's own Response to a request, whatever's in it. */
  async function answer(method, url, init = {}) {
    const at = new URL(url, BASE);
    const hit = list.map((r) => ({ r, m: r.re.exec(at.pathname) })).find((x) => x.m);
    if (!hit) throw new Error(`no route for ${at.pathname}`);
    const handler = load(hit.r.file)[method];
    if (!handler) throw new Error(`${at.pathname} has no ${method}`);
    const params = Object.fromEntries(hit.r.names.map((n, i) => [n, n === hit.r.rest ? hit.m[i + 1].split("/").map(decodeURIComponent) : decodeURIComponent(hit.m[i + 1])]));
    return handler(new Request(at, { ...init, method }), { params: Promise.resolve(params) });
  }

  async function ask(method, url, body, headers = {}) {
    const res = await answer(method, url, { headers: { origin: BASE, "x-gys-sports": NO_SPORTS, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, text, json, headers: res.headers };
  }

  async function signIn(username, password) {
    const { auth } = load(path.join(ROOT, "src", "lib", "auth.ts"));
    const res = await auth.api.signInUsername({ body: { username, password }, asResponse: true });
    if (res.status !== 200) throw new Error(`sign in ${username}: ${res.status} ${await res.text()}`);
    const cookie = [...res.headers.getSetCookie().map((c) => c.split(";")[0]), "gys_tour=off"].join("; ");
    return (method, url, body, headers = {}) => ask(method, url, body, { cookie, ...headers });
  }

  return {
    answer,
    ask,
    signIn,
    /** A module of the app's, as its routes have it. */
    load: (p) => load(path.join(ROOT, p)),
    pushes,
    /** What was put off till after an answer, done. */
    settled: (ms = 400) => new Promise((r) => setTimeout(r, ms)),
    /** Closes the app's own connections, or this process never exits. */
    close: async () => load(path.join(ROOT, "src", "lib", "server", "pool.ts")).pool.end().catch(() => {}),
  };
}

/** A phone of theirs that pushes come to (the endpoint names them), taken out by unphone. */
const phone = (pool, userId, who) =>
  pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, 'zt', 'zt')", [userId, `https://push.zt.invalid/${who}`]);
const unphone = (pool) => pool.query("DELETE FROM push_subscriptions WHERE endpoint LIKE 'https://push.zt.invalid/%'");

module.exports = { app, phone, unphone };
