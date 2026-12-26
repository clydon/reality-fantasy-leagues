// Dev-only: the party's rooms for real phones on this house's Wi-Fi, with nothing put up anywhere: the page and the rooms both on this PC, the games
// and players' numbers ESPN's own, live (docs/RELEASE-ROOMS.md, "Trying it").
//
//   node scripts/dev-test/try-rooms.js [--ip=192.168.x.x] [--port=3037] [--holds=100: how many a room takes, not the usual 25]
//        [--lobbies: the public lobbies on too, with the numbers behind tonight's games]  [--reddit: and what Reddit says of a play, as the site's server
//        does it; it needs REDDIT_CLIENT_ID and a development database in .env.local]
//        [--record=<dir>: a night's own record there, nameless, every five minutes and at the end (lobby-record.js), and night-cost.json: what was asked
//        of the rooms, ESPN and Reddit]
//
// Prints the address to type into each phone. Windows may ask once whether Node.js may be reached from the network: private networks, yes. Ctrl+C
// stops all of it and leaves nothing running or kept. Everybody on the same Wi-Fi is the host's own connection to a room, so nobody has to be let in.
// Not the same as live: it's http, so Send it copies nothing and the screen may sleep by itself; type the address and the letters.
const { execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const { rooms } = require("./room-stage");
const { serve } = require("../play/serve");

const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
/** This PC on the house's network: not a virtual one of its own (they end in .1). */
const mine = () => {
  const all = Object.values(os.networkInterfaces()).flat().filter((x) => x.family === "IPv4" && !x.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x.address)).map((x) => x.address);
  return all.find((x) => !x.endsWith(".1")) ?? all[0];
};

(async () => {
  const ip = arg("ip", mine());
  if (!ip) throw new Error("this PC isn't on a network: connect it to the Wi-Fi first, or say --ip=");
  const port = Number(arg("port", "3037"));
  const [inner, worker] = [port + 50, port + 51];
  const at = `http://${ip}:${port}`;
  const dir = path.join(ROOT, ".play-try");
  console.log("Building the page");
  execFileSync(process.execPath, [path.join(ROOT, "scripts/play/build.js"), `--out=${dir}`, `--rooms=${at}`], { cwd: ROOT, stdio: "ignore" });
  console.log("Starting the rooms");
  const lobbies = process.argv.includes("--lobbies");
  const key = require("crypto").randomBytes(24).toString("hex");
  if (lobbies) execFileSync(process.execPath, [path.join(ROOT, "scripts/play/numbers.js"), `--out=${path.join(dir, "_")}`], { cwd: ROOT, stdio: "inherit" });
  const record = arg("record", "") && path.resolve(arg("record"));
  const r = await rooms({ port: worker, sites: [at, `http://localhost:${port}`], vars: { ...(arg("holds", "") && { HOLDS: arg("holds", "") }), ...(lobbies && { LOBBIES: "yes", DESK_KEY: key }) } });
  const reddit = process.argv.includes("--reddit");
  if (reddit) process.loadEnvFile(path.join(ROOT, ".env.local"));
  if (reddit && !process.env.REDDIT_CLIENT_ID) {
    // No key to Reddit here: what a crowd would type (crowd-talk.js), said about two plays in five as the real ones came, so there's something to look at.
    console.log("REDDIT_CLIENT_ID isn't in .env.local: made-up comments instead");
    const { say } = require("./crowd-talk");
    const seen = new Map();
    setInterval(async () => {
      try {
        const { games } = await (await fetch(`http://127.0.0.1:${worker}/lobbies`, { headers: { origin: at } })).json();
        for (const event of Object.keys(games ?? {})) {
          const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${event}`)).json();
          if (s.header.competitions[0].status.type.state !== "in") continue;
          const plays = [...(s.drives?.previous ?? []), ...(s.drives?.current ? [s.drives.current] : [])].flatMap((d) => d.plays ?? []);
          const done = seen.get(event) ?? seen.set(event, new Set(plays.slice(0, -3).map((p) => p.id))).get(event);
          const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name, sub: `${c.team.name}Fans`.replace(/\W/g, "") }));
          const items = plays.flatMap((p) => {
            if (done.has(p.id)) return [];
            done.add(p.id);
            if (!p.scoringPlay && Math.random() > 0.4) return [];
            const all = (p.scoringPlay ? sides : [sides[Math.round(Math.random())]]).map((x) => ({ team: x.id, sub: x.sub, text: say({ sides, play: { text: p.text, yards: p.statYardage, scoring: p.scoringPlay }, man: null, mine: sides.indexOf(x) }), at: Date.now() }));
            return [{ p: String(p.id), big: !!p.scoringPlay, all }];
          });
          if (items.length) await fetch(`http://127.0.0.1:${worker}/said`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ event, items }) });
        }
      } catch (e) {
        console.error("the made-up comments:", e.message);
      }
    }, 30_000);
  } else if (reddit) {
    const on = path.join(dir, "rooms-on");
    fs.writeFileSync(on, "");
    Object.assign(process.env, { ROOMS_URL: `http://127.0.0.1:${worker}`, ROOMS_ORIGIN: at, ROOMS_ON_FILE: on, LOBBIES_KEY: key });
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
    jiti("../../src/lib/server/lobby-reddit.ts").lobbyReddit();
  }
  // What our own server's asked of anybody, by where: only Reddit's part of it runs here.
  const asked = {};
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    const host = new URL(typeof u === "string" || u instanceof URL ? u : u.url).host;
    const x = (asked[host] ??= { n: 0, bytes: 0 });
    x.n++;
    const res = await real(u, o);
    x.bytes += Number(res.headers.get("content-length")) || 0;
    return res;
  };
  // The page's own asks of the rooms and of this site, as they come through here.
  const through = {};
  const put = () => {
    const { read, nameless } = require("./lobby-record");
    const { rooms: all, hall } = read(r.keep);
    fs.mkdirSync(record, { recursive: true });
    // One that's over is out of the store: what was last read of it stays.
    for (const x of all) if (x.s.meta.public && x.s.calls.length + x.s.people.length) fs.writeFileSync(path.join(record, `night-${x.s.meta.game.event}-${x.s.meta.opened}.json`), JSON.stringify(nameless(x)));
    fs.writeFileSync(path.join(record, "night-cost.json"), JSON.stringify({ at: new Date().toISOString(), rooms: all.map((x) => ({ people: x.s.people.length, spent: x.spent })), day: hall?.day && { ...hall.day, by: undefined }, server: asked, through }, null, 1));
  };
  const putting = record && setInterval(() => { try { put(); } catch (e) { console.error("the record:", e.message); } }, 5 * 60_000);
  const page = await serve({ port: inner, dir, rooms: true });
  // One address for both, so there's one thing to type and one thing for the firewall to be asked about.
  const theirs = (url) => /^\/(open|look\/|r\/|l\/|lobbies|seat|said|desk)/.test(url);
  // A check's page says which connection it's on in its own name for itself: a lobby takes nobody's word that's alone on one (live-party.js).
  // Its own host to the rooms: wrangler takes a page at the same address as itself for one of its own, and says it came from somewhere else. And a browser doesn't say where a page is when it asks its own address.
  const heads = (q) => (theirs(q.url) ? { origin: at, ...q.headers, host: `127.0.0.1:${worker}`, ...((ip) => ip && { "x-test-ip": ip[1] })(/gys-ip\/([\d.]+)/.exec(q.headers["user-agent"] ?? "")) } : q.headers);
  const front = http.createServer((q, res) => {
    ((k) => (through[k] = (through[k] ?? 0) + 1))(q.url.split(/[?#]/)[0].replace(/[a-z0-9]{14}|n-\d+/g, "*").replace(/^\/play\/.*\.(\w+)$/, "/play/*.$1"));
    const to = http.request({ host: "127.0.0.1", port: theirs(q.url) ? worker : inner, path: q.url, method: q.method, headers: heads(q) }, (a) => {
      res.writeHead(a.statusCode, a.headers);
      a.pipe(res);
    });
    to.on("error", () => res.destroy());
    q.pipe(to);
  });
  front.on("upgrade", (q, socket, head) => {
    const to = net.connect(worker, "127.0.0.1", () => {
      to.write(`${q.method} ${q.url} HTTP/1.1\r\n${Object.entries(heads(q)).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
      if (head.length) to.write(head);
      socket.pipe(to).pipe(socket);
    });
    to.on("error", () => socket.destroy());
    socket.on("error", () => to.destroy());
  });
  await new Promise((y, n) => front.once("error", n).listen(port, "0.0.0.0", y));
  console.log(`\n  On each phone, on this Wi-Fi:   ${ip}:${port}/play\n\n  One of you: Watch along with your friends. The others type its four letters.\n  Ctrl+C here stops it.\n`);
  let done = false;
  const stop = async () => {
    if (done) return;
    done = true;
    console.log("Stopping");
    if (record) clearInterval(putting), await Promise.resolve().then(put).catch((e) => console.error("the record:", e.message));
    front.closeAllConnections();
    front.close();
    await page.close();
    await r.close();
    fs.rmSync(dir, { recursive: true, force: true });
    process.exit(0);
  };
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(s, () => void stop());
  // For a check: said so, it stops by itself.
  if (arg("for", "")) setTimeout(stop, Number(arg("for", "0")) * 1000);
})().catch((e) => {
  console.error(e.code === "EADDRINUSE" ? "Something's on that port already: --port=3047, or stop the other one" : (e.message ?? e));
  process.exit(1);
});
