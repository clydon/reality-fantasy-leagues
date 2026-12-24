// A read's own handler run in this process, no server: the app's TypeScript loaded as playtest.js loads it, on the database it's told, with pushes, the AI
// keys and outside services blank. For trips.js and cards-proof.js --here: a server each is more than this PC has room for on a full evening.
//   const { get, pool, cookieOf } = require("./route-here").on(databaseUrl);   before anything else of the app's is loaded
//   await get("/api/me/home?tz=...", cookie, { cards: true })                  the Response; `cards`: every screen's cards on, or off
//   await send("POST", "/api/sports/call?couch=...", cookie, { ... })          the same for a write, with its body (it writes: a throwaway copy)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");

/** The route's file at an address: each part of it, or the one folder there with a name of its own in brackets. */
function fileAt(at, root) {
  const params = {};
  let dir = path.join(root, "src", "app");
  for (const part of at.split("?")[0].split("/").filter(Boolean)) {
    const slot = fs.existsSync(path.join(dir, part)) ? null : fs.readdirSync(dir).find((d) => d.startsWith("["));
    if (slot === undefined) throw new Error(`no route at ${at}`);
    if (slot) params[slot.replace(/[[\].]/g, "")] = decodeURIComponent(part);
    dir = path.join(dir, slot ?? part);
  }
  return { file: path.join(dir, "route.ts"), params };
}

/** `root`: another checkout's code, under this one so it finds node_modules (starts-same.js). */
function on(databaseUrl, root = ROOT) {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(databaseUrl)) throw new Error("a database on this machine only");
  process.env.AUTH_DATABASE_URL = databaseUrl;
  for (const k of ["VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY"]) process.env[k] = "";
  process.env.WHAT_IFS = "off";
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
  const { pool } = jiti(path.join(root, "src/lib/server/pool.ts"));
  const ask = (method, at, cookie, body, cards) => {
    for (const k of ["HOME", "HUB", "SPORTS", "GAMES", "EPISODES", "PAGE"]) process.env[`CARDS_${k}`] = cards ? "on" : "off";
    const { file, params } = fileAt(at, root);
    const init = { method, headers: { cookie, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) };
    return jiti(file)[method](new Request(`http://localhost:3000${at}`, init), { params: Promise.resolve(params) });
  };
  return {
    pool,
    /** A module of the app's own, in the same process (its caches are the routes'). */
    load: (file) => jiti(path.join(root, file)),
    /** A session's token as the browser's cookie. */
    cookieOf: (token) => `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}; gys_tour=off`,
    get: (at, cookie, { cards = true } = {}) => ask("GET", at, cookie, undefined, cards),
    send: (method, at, cookie, body, { cards = true } = {}) => ask(method, at, cookie, body, cards),
  };
}
module.exports = { on };
