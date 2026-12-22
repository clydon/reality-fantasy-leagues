// Dev-only: a local Postgres that's as far away as production's (28 ms a round trip from the server: docs/HOSTING.md), and a count of the
// round trips. A proxy on --port (5433) in front of the local database (--to, 5432): each packet to it waits --ms before it goes on, so a
// read's queries in a row cost what they cost live, and one that runs six side by side costs one wait. Point a server at it with
// AUTH_DATABASE_URL=...@localhost:5433/<db>.
//
//   node scripts/dev-test/db-far.js [--port=5433] [--ms=28] [--to=5442]
//   GET http://localhost:<port + 1>/  → { queries: { <db>: n }, opened: { <db>: n }, conns }: ready-for-query answers and connections opened so far, by database;
//       ?ms=0 moves the database next door (screen-cost.js: what a read costs with no distance is its work, the rest its trips)
//
// Local only: it listens on 127.0.0.1 and forwards to 127.0.0.1:<--to> (5432, or the second Postgres's 5442).
"use strict";
const net = require("net");
const http = require("http");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PORT = Number(arg("port", "5433"));
const TO = Number(arg("to", "5432"));
let MS = Number(arg("ms", "28"));
const queries = {};
const opened = {};
let conns = 0;
// Each packet at its moment, by turns of the event loop: Windows' timers wake every 15.6 ms, so setTimeout(16) waited up to 31 and even
// setTimeout(0) cost each query 19 (found 2026-12-22: docs/RELEASE-2.md's "near" times hold that). A core spins while packets wait.
const waiting = [];
let turning = false;
const turn = () => {
  const now = performance.now();
  while (waiting.length && waiting[0].at <= now) waiting.shift().go();
  if (waiting.length) setImmediate(turn);
  else turning = false;
};
const later = (go) => {
  if (!MS) return go();
  waiting.push({ at: performance.now() + MS, go });
  if (!turning) { turning = true; setImmediate(turn); }
};
net.createServer((from) => {
  const to = net.connect(TO, "127.0.0.1");
  let db = "?";
  let first = true;
  conns++;
  from.setNoDelay(true);
  to.setNoDelay(true);
  from.on("data", (b) => {
    if (first) { first = false; const m = /database\0([^\0]+)\0/.exec(b.toString("latin1")); if (m) { db = m[1]; opened[db] = (opened[db] || 0) + 1; } }
    later(() => to.writable && to.write(b));
  });
  to.on("data", (b) => {
    // ReadyForQuery: 'Z', length 5, the transaction's state: one a query (a packet split across it is rare enough to miss).
    for (let i = b.indexOf("Z\0\0\0\x05", 0, "latin1"); i >= 0; i = b.indexOf("Z\0\0\0\x05", i + 1, "latin1")) queries[db] = (queries[db] || 0) + 1;
    from.write(b);
  });
  const end = () => { from.destroy(); to.destroy(); };
  from.on("close", () => { conns--; end(); });
  to.on("close", end);
  from.on("error", end);
  to.on("error", end);
}).listen(PORT, "127.0.0.1", () => console.log(`db-far: localhost:${PORT} to ${TO}, ${MS} ms away`));
http.createServer((req, res) => {
  const ms = /[?&]ms=(\d+)/.exec(req.url ?? "");
  if (ms) MS = Number(ms[1]);
  res.end(JSON.stringify({ queries, opened, conns, ms: MS }));
}).listen(PORT + 1, "127.0.0.1");
