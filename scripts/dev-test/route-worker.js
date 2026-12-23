// Dev-only: the app's own routes called in a process of their own, with no server up: a build's code out of its folder, on one database. For comparing
// two builds side by side (settle-copy.js), or a change on a copy while the machine's busy.
//
//   const w = await require("./route-worker").start({ root: "C:/path/of/a/build", db: "postgres://…/restore_x" });
//   const r = await w.call("POST", "/api/desk/settle-again", {}, { cookie });    // { status, text }
//   await w.end();
//
// The routes are found by their address under <root>/src/app and called with a Request, as `next` would; work set for after the answer is waited for.
// Environment: this process's, with that database and every key that reaches outside or costs money blank. A local database only; nothing outside this
// machine can be fetched from it. The folder is only read (what's compiled is kept in the machine's temporary folder).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const { fork } = require("child_process");

const BLANK = ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "KLIPY_API_KEY", "TMDB_READ_TOKEN", "REDDIT_CLIENT_ID"];

async function start({ root, db }) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(db)) throw new Error("route-worker: a local database only");
  const env = { ...process.env, ...Object.fromEntries(BLANK.map((k) => [k, ""])), AUTH_DATABASE_URL: db, NODE_ENV: "production", ROUTE_WORKER_ROOT: path.resolve(root) };
  const child = fork(__filename, [], { env, cwd: path.resolve(root), stdio: ["ignore", "ignore", "inherit", "ipc"] });
  const waiting = new Map();
  let id = 0;
  child.on("message", (m) => {
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  });
  child.on("exit", (code) => {
    for (const done of waiting.values()) done({ status: 0, text: `the route's process ended (${code})` });
  });
  const send = (m) => new Promise((done) => (waiting.set(++id, done), child.send({ ...m, id })));
  return {
    call: (method, url, body, headers = {}) => send({ method, url, body, headers }),
    end: () => (child.disconnect(), new Promise((done) => child.on("exit", done))),
  };
}

/** The route file an address is, and its parameters: a folder of that name, else the [one] there is. */
function routeOf(app, url) {
  const fs = require("fs");
  let dir = app;
  const params = {};
  for (const part of url.split("?")[0].split("/").filter(Boolean)) {
    const there = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    const name = there.includes(part) ? part : there.find((d) => /^\[\w+\]$/.test(d));
    if (!name) throw new Error(`no route at ${url}`);
    if (name !== part) params[name.slice(1, -1)] = decodeURIComponent(part);
    dir = path.join(dir, name);
  }
  return { file: path.join(dir, "route.ts"), params };
}

if (process.env.ROUTE_WORKER_ROOT && process.send) {
  const root = process.env.ROUTE_WORKER_ROOT;
  const real = globalThis.fetch;
  globalThis.fetch = (u, o) => (/^(127\.0\.0\.1|localhost)$/.test(new URL(typeof u === "string" ? u : u.url).hostname) ? real(u, o) : Promise.reject(new Error("nothing outside this machine")));
  globalThis.__afterPending = [];
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
  process.on("message", async ({ id, method, url, body, headers }) => {
    try {
      const { file, params } = routeOf(path.join(root, "src", "app"), url);
      const req = new Request(`http://localhost${url}`, { method, headers: { "content-type": "application/json", ...headers }, ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }) });
      const res = await jiti(file)[method](req, { params: Promise.resolve(params) });
      const text = await res.text();
      while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
      process.send({ id, status: res.status, text });
    } catch (e) {
      process.send({ id, status: 0, text: String((e && e.stack) || e) });
    }
  });
  process.on("disconnect", () => process.exit(0));
}

module.exports = { start };
