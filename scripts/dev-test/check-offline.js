// The page a phone shows when one it asked for didn't come (public/offline.html, kept and served by public/sw.js), and everything before it's shown: on a small server of this script's own, which hands out public/ as
// it is and hangs up on a page as many times as it's told to. No app, no database, no BASE.
//   node scripts/dev-test/check-offline.js [--shot=<a name for two pictures>]
//
//   - no connection: "You're offline", its picture there; and once there's one, the page that was asked for, by itself
//   - a connection, and a page hung up on once: it just comes (December 27, 2026: four openings in a row said "You're offline" with the site up)
//   - hung up on every time for a while: "Still connecting", never "You're offline", and the page by itself when it can
//   - a form that didn't go is never sent again by us, and they're told
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { open } = require("./browser");
const PUBLIC = path.join(__dirname, "..", "..", "public");
const shot = (process.argv.find((a) => a.startsWith("--shot=")) || "").slice(7);
const TYPE = { ".js": "application/javascript", ".html": "text/html; charset=utf-8", ".png": "image/png" };
let hangUps = 0;
const asked = [];
const server = http.createServer((req, res) => {
  const at = req.url.split("?")[0];
  // (A new line each time: a browser asks again by itself, a form too, where one it had kept open is hung up on.)
  res.setHeader("connection", "close");
  if (at === "/" || at === "/home" || at === "/send") {
    asked.push(`${req.method} ${at}`);
    // The plain address answers and sends on, as ours does for somebody signed in; it's the page after it that's hung up on.
    if (at === "/") return void res.writeHead(307, { location: "/home" }).end();
    if (hangUps > 0) return void (hangUps--, req.socket.destroy());
    return void res.writeHead(200, { "content-type": TYPE[".html"] }).end("<!doctype html><title>Home</title><h1>Home, all of it</h1>");
  }
  const file = path.join(PUBLIC, at);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return void res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPE[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" }).end(req.method === "HEAD" ? undefined : fs.readFileSync(file));
});
let bad = 0;
const check = (ok, what, more = "") => (console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : ` (${more})`}`), ok || bad++);
(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const BASE = `http://localhost:${server.address().port}`;
  const b = await open({ width: 412, height: 760 });
  const p = b.page;
  const c = p.context();
  const words = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const home = (ms) => p.waitForFunction(() => /Home, all of it/.test(document.body.innerText), null, { timeout: ms }).then(() => true, () => false);
  await p.goto(`${BASE}/offline.html`);
  await p.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  });

  await c.setOffline(true);
  const t = Date.now();
  await p.goto(`${BASE}/home`);
  await p.waitForTimeout(300);
  check(/You're offline/.test(await words()), "no connection: it says so", await words());
  check(Date.now() - t < 2_000, "and at once", `${Date.now() - t} ms`);
  check(await p.evaluate(() => (document.querySelector("img")?.naturalWidth ?? 0) > 0), "with its picture");
  if (shot) await p.screenshot({ path: `${shot}-offline.png` });
  await c.setOffline(false);
  check(await home(9_000), "the connection's back: the page comes by itself", await words());

  hangUps = 1;
  let seen = false;
  p.on("framenavigated", async () => (seen = seen || /offline|connecting/i.test(await words().catch(() => ""))));
  await p.goto(`${BASE}/`);
  check((await home(4_000)) && !seen, "hung up on once: it just comes, and nobody's told a thing", await words());

  hangUps = 5;
  await p.goto(`${BASE}/`);
  await p.waitForTimeout(200);
  const said = await words();
  check(/Still connecting/.test(said) && !/offline/i.test(said), "hung up on for a while: still connecting, and never offline", said);
  if (shot) await p.screenshot({ path: `${shot}-connecting.png` });
  check(await home(20_000), "and then the page, by itself", await words());

  // A browser may send a form again by itself when it's hung up on, before anybody's service worker hears of it: so it's sent as many times as a browser without ours sends it, and no more, however long they wait.
  const send = async (page, times) => {
    hangUps = times;
    asked.length = 0;
    await page.evaluate(() => {
      const f = document.createElement("form");
      f.method = "post";
      f.action = "/send";
      document.body.append(f);
      f.submit();
    });
    await page.waitForTimeout(7_000);
    return asked.filter((x) => x === "POST /send").length;
  };
  const plain = await open({ width: 412, height: 760 });
  await plain.page.goto(`${BASE}/offline.html`);
  const without = await send(plain.page, 9);
  await plain.close();
  const withIt = await send(p, 9);
  check(withIt === without, "a form is sent no more often than without us", `${withIt} times, ${without} without`);
  check(/didn't go through/.test(await words()), "and they're told it didn't go", await words());

  await b.close();
  server.close();
  console.log(bad ? `FAILED: ${bad}` : "all of it");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
