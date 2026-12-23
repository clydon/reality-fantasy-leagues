// What a read costs the server, and whether two builds answer the same (made for the Vercel CPU overrun, 2026-12-17: docs/HOSTING.md).
// Vercel's free plan meters CPU, not calls, so a slow read is measured here in the server's own CPU time, never the wait.
//
// Needs a production build running locally with its inspector open, against a LOCAL database (a restored copy or a zt- world):
//   NEXT_DIST_DIR=.next-a npx next build
//   NEXT_DIST_DIR=.next-a node --inspect=9329 node_modules/next/dist/bin/next start -p 3021
// with the warm-up off (as it is on a local database: cards-warm-start.ts warmsHere) unless it's what's measured, then CARDS_WARM=on (it
// makes the stale cards of people seen in the last 14 days in the background as the server starts: cards-warm.ts).
//
//   node scripts/dev-test/cpu-cost.js read <path> --user=<id> [--port=3021 --inspect=9329 --times=8 --profile=<file>]
//       the CPU of each call and the warm median; --profile saves a CPU profile (open it in Chrome's DevTools, Performance)
//   node scripts/dev-test/cpu-cost.js same <path,path,...> --users=<id,id> --port=3021 --with=3022
//   node scripts/dev-test/cpu-cost.js screen <path,path,...> --users=<id,id> --port=3021 --with=3022
//       one screen's call (/api/screen, step 2b) on --with, each of its parts against its own route's answer on --port
//   node scripts/dev-test/cpu-cost.js visit [...]
//       the measured phone visit (docs/PLAN-settle-once.md step 0.3) on its own standard world and server, each step against its
//       ceiling: cpu-visit.js says how
//       asks both builds for every path as every user; prints each answer that differs, exits 1 if any does
//       (same: the first five places in each; --all says every one, so a name that's meant to change hides nothing behind it)
//
// On Windows Git Bash, set MSYS_NO_PATHCONV=1 or a leading / in <path> is rewritten. The sessions it signs in with are made in the
// local database and deleted when it ends. It refuses any database that isn't on this machine.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");

const [cmd, paths0] = process.argv.slice(2);
// "@<file>": the paths in a file, one a line (more than a command line holds).
const what = paths0?.startsWith("@") ? fs.readFileSync(paths0.slice(1), "utf8").split("\n").map((l) => l.trim()).filter(Boolean).join(",") : paths0;
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cpu-cost.js only runs against a database on this machine");

/** A session for each account, as the browser's cookie; `done` deletes them. */
async function signIn(ids) {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const tokens = [];
  const cookies = new Map();
  for (const id of ids) {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    const sig = crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64");
    cookies.set(id, `better-auth.session_token=${encodeURIComponent(`${token}.${sig}`)}`);
  }
  return { cookies, done: async () => { await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]); await db.end(); } };
}

/** The server's inspector: its CPU time so far, and any DevTools command. */
async function inspector(port) {
  const [target] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); waiting.delete(m.id); };
  const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const cpu = async () => (await send("Runtime.evaluate", { expression: "(() => { const c = process.cpuUsage(); return (c.user + c.system) / 1000 })()", returnByValue: true })).result.value;
  return { send, cpu, close: () => ws.close() };
}

async function read() {
  const port = opt("port", "3021");
  const { cookies, done } = await signIn([opt("user")]);
  const at = await inspector(opt("inspect", "9329"));
  try {
    const profile = opt("profile");
    if (profile) { await at.send("Profiler.enable"); await at.send("Profiler.start"); }
    const each = [];
    for (let i = 0; i < Number(opt("times", "8")); i++) {
      const before = await at.cpu();
      const from = performance.now();
      const res = await fetch(`http://localhost:${port}${what}`, { headers: { cookie: cookies.get(opt("user")) } });
      const size = (await res.arrayBuffer()).byteLength;
      const took = performance.now() - from;
      each.push((await at.cpu()) - before);
      console.log(`#${i + 1} ${res.status}  ${each[i].toFixed(0)} ms CPU  ${took.toFixed(0)} ms wait  ${(size / 1000).toFixed(1)} KB`);
    }
    const warm = each.slice(1).sort((a, b) => a - b);
    if (warm.length) console.log(`warm median: ${warm[Math.floor(warm.length / 2)].toFixed(0)} ms CPU`);
    if (profile) { fs.writeFileSync(profile, JSON.stringify((await at.send("Profiler.stop")).profile)); console.log(`profile: ${profile}`); }
  } finally {
    at.close();
    await done();
  }
}

/** The first few places two JSON answers differ. */
function differences(a, b, at = "", out = []) {
  if ((out.length >= 5 && !process.argv.includes("--all")) || a === b) return out;
  if (a && b && typeof a === "object" && typeof b === "object") {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], `${at}.${k}`, out);
  } else out.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} -> ${JSON.stringify(b)?.slice(0, 80)}`);
  return out;
}

async function same() {
  const users = opt("users", "").split(",").filter(Boolean);
  const { cookies, done } = await signIn(users);
  let bad = 0;
  let n = 0;
  const said = {};
  try {
    const ask = async (port, path, user) => { const r = await fetch(`http://localhost:${port}${path}`, { headers: { cookie: cookies.get(user) } }); return `${r.status}\n${await r.text()}`; };
    // Once round first: a first visit writes (your mark caught up, the day's point), which would read as a difference.
    for (const user of users) for (const path of what.split(",")) await ask(opt("port", "3021"), path, user);
    for (const user of users) {
      for (const path of what.split(",")) {
        const [a, b] = [await ask(opt("port", "3021"), path, user), await ask(opt("with", "3022"), path, user)];
        n++;
        said[a.slice(0, 3)] = (said[a.slice(0, 3)] ?? 0) + 1;
        if (a === b) continue;
        const json = (t) => { try { return JSON.parse(t.slice(t.indexOf("\n") + 1)); } catch { return t; } };
        const where = [...(a.slice(0, 3) === b.slice(0, 3) ? [] : [`status ${a.slice(0, 3)} -> ${b.slice(0, 3)}`]), ...differences(json(a), json(b))];
        if (!where.length) continue;
        bad++;
        console.log(`differs: ${path}`);
        where.forEach((w) => console.log(`    ${w}`));
      }
    }
  } finally {
    await done();
  }
  console.log(`${n} answers compared (${Object.entries(said).map(([k, x]) => `${x} of ${k}`).join(", ")}), ${bad} different`);
  if (bad) process.exitCode = 1;
}

/**
 * A screen's call (/api/screen, PLAN-settle-once step 2b) against its parts' own routes: every part of one call on --with equals what
 * its route answers on --port, for every user. A part that's its route's error must be that error.
 */
async function screen() {
  const users = opt("users", "").split(",").filter(Boolean);
  const { cookies, done } = await signIn(users);
  let bad = 0;
  let n = 0;
  try {
    const paths = what.split(",");
    const ask = async (port, path, user) => { const r = await fetch(`http://localhost:${port}${path}`, { headers: { cookie: cookies.get(user) } }); return { status: r.status, text: await r.text() }; };
    const json = (t) => { try { return JSON.parse(t); } catch { return t; } };
    // Once round first, as same's: a first visit writes.
    for (const user of users) for (const path of paths) await ask(opt("port", "3021"), path, user);
    for (const user of users) {
      const call = await ask(opt("with", "3022"), `/api/screen?${paths.map((p) => `p=${encodeURIComponent(p)}`).join("&")}`, user);
      if (call.status !== 200) { console.log(`the screen's call: ${call.status} ${call.text.slice(0, 200)}`); bad++; continue; }
      const parts = new Map(json(call.text).parts.map(([p, status, body]) => [p, { status, body }]));
      for (const path of paths) {
        n++;
        const own = await ask(opt("port", "3021"), path, user);
        const got = parts.get(path);
        const where = !got ? ["missing from the call"] : got.status !== own.status ? [`status ${own.status} -> ${got.status}`] : differences(json(own.text), got.body);
        if (!where.length) continue;
        bad++;
        console.log(`differs: ${path} (${user.slice(0, 6)})`);
        where.forEach((w) => console.log(`    ${w}`));
      }
    }
  } finally {
    await done();
  }
  console.log(`${n} parts compared, ${bad} different`);
  if (bad) process.exitCode = 1;
}

module.exports = { inspector, signIn };

// `visit` (step 0.3: the measured phone visit against its budget) lives in cpu-visit.js; it brings its own world and server.
if (require.main === module) {
  const run = { read, same, screen, visit: () => require("./cpu-visit").visit() }[cmd];
  if (!run || (cmd !== "visit" && !what)) {
    console.log("node scripts/dev-test/cpu-cost.js read <path> --user=<id> | same <path,path> --users=<id,id> | screen <path,path> --users=<id,id> | visit [see cpu-visit.js]");
    process.exit(1);
  }
  run().catch((e) => { console.error(e); process.exit(1); });
}
