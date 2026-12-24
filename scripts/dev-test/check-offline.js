// The page a phone shows when it has no signal (public/offline.html, kept and served by public/sw.js): opened with the network off, its words and its
// picture are there. On a server that serves public/ as it is (a build, or `next dev`).
//   BASE=http://localhost:3045 node scripts/dev-test/check-offline.js [--shot=<file.png>]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const { open } = require("./browser");
const BASE = process.env.BASE || "http://localhost:3000";
const shot = (process.argv.find((a) => a.startsWith("--shot=")) || "").slice(7);
(async () => {
  const b = await open({ width: 390, height: 844 });
  const p = b.page;
  const c = p.context();
  await p.goto(`${BASE}/offline.html`);
  await p.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  });
  await c.setOffline(true);
  await p.goto(`${BASE}/home`);
  await p.waitForTimeout(500);
  const [words, picture] = await p.evaluate(() => [document.body.innerText, document.querySelector("img")?.naturalWidth ?? 0]);
  if (shot) await p.screenshot({ path: shot });
  const bad = [!/offline/i.test(words) && "its words aren't there", !picture && "its picture is broken"].filter(Boolean);
  console.log(bad.length ? `FAILED: ${bad.join(", ")}` : "ok: the offline page has its words and its picture");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
