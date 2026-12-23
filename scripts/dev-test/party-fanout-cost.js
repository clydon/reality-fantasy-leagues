// Dev-only: what handing one shared answer to a room costs the app's own process (docs/PLAN-guests.md, "A hundred phones"), without the
// app: Node's own server and the web streams a Next route answers with. One answer is made once a second; each phone gets it
//   stream   down one open connection each (server-sent events, through a web ReadableStream as a route handler's body is)
//   raw      the same written straight to the socket: the least it could be
//   poll     by asking for it, once every --every seconds, a fresh Request and Response each time, as a route handler has
// and, for each, the CPU this process spent. The live server is about 3.2 times this PC (docs/PLAN-speed.md) and gives 125 ms a second for
// good. What Next itself, sign-in and the database add isn't in it: the plan says where those are.
//
//   node scripts/dev-test/party-fanout-cost.js [--phones=25,61,100] [--seconds=20] [--bytes=1500] [--every=3]
// The phones run in a second process, so their work isn't counted. Reads and writes nothing.
const http = require("http");
const { fork } = require("child_process");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const LIVE = 3.2;

if (process.argv.includes("--phones-of")) {
  // The phones: open, read, count.
  process.on("message", ({ port, way, n, every }) => {
    const agent = new http.Agent({ keepAlive: true, maxSockets: n });
    let got = 0;
    for (let i = 0; i < n; i++) {
      if (way === "poll") setTimeout(() => setInterval(() => http.get({ port, path: "/poll", agent }, (r) => r.on("data", () => {}).on("end", () => got++)), every * 1000), (i / n) * every * 1000);
      else http.get({ port, path: `/${way}` }, (r) => r.on("data", () => got++));
    }
    setInterval(() => process.send({ got }), 1000);
  });
} else {
  (async () => {
    const seconds = Number(arg("seconds", "20"));
    const every = Number(arg("every", "3"));
    const body = JSON.stringify({ at: 0, here: 100, call: { id: "x", said: [41, 20] }, table: "x".repeat(Number(arg("bytes", "1500"))) });
    const rows = [];
    for (const n of arg("phones", "25,61,100").split(",").map(Number))
      for (const way of ["stream", "raw", "poll"]) {
        const to = new Set();
        const server = http.createServer(async (req, res) => {
          if (req.url === "/poll") {
            // As a route handler: a web Request in, a web Response out, its body read into the socket.
            new Request(`http://x${req.url}`, { headers: Object.entries(req.headers).map(([k, v]) => [k, String(v)]) });
            const r = new Response(body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
            res.writeHead(200, Object.fromEntries(r.headers));
            for await (const c of r.body) res.write(c);
            return res.end();
          }
          res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
          if (req.url === "/raw") return void to.add((x) => res.write(x));
          const enc = new TextEncoder();
          const s = new ReadableStream({ start: (c) => void to.add((x) => c.enqueue(enc.encode(x))) });
          for await (const c of s) res.write(c);
        });
        await new Promise((r) => server.listen(0, r));
        const phones = fork(__filename, ["--phones-of"]);
        let got = 0;
        phones.on("message", (m) => (got = m.got));
        phones.send({ port: server.address().port, way, n, every });
        await new Promise((r) => setTimeout(r, 3000));
        const tick = setInterval(() => {
          const x = `data: ${JSON.stringify({ ...JSON.parse(body), at: Date.now() })}\n\n`;
          for (const f of to) f(x);
        }, 1000);
        const [c0, g0] = [process.cpuUsage(), got];
        await new Promise((r) => setTimeout(r, seconds * 1000));
        const c = process.cpuUsage(c0);
        const ms = (c.user + c.system) / 1000 / seconds;
        rows.push({ phones: n, way: way === "poll" ? `poll every ${every} s` : way, "answers a second": Math.round((got - g0) / seconds), "ms a second here": +ms.toFixed(1), "live, about": +(ms * LIVE).toFixed(0), "of the 125 it has": `${Math.round(((ms * LIVE) / 125) * 100)}%` });
        clearInterval(tick);
        phones.kill();
        server.closeAllConnections();
        await new Promise((r) => server.close(r));
      }
    console.table(rows);
  })();
}
