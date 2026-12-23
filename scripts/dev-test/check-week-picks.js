// Dev-only check, in a real phone-sized browser: a week's Pick'em (one sheet, one move) made part-way and made quickly. The page (sports/slate.tsx) saves
// the whole sheet at each tap, one save at a time; a tap made while one was on its way did nothing and said nothing, so a thumb going down the week at a
// tap every 450 ms kept two picks of five (2026-12-23). What it walks, as alex, three picks short:
//   part-way   one more pick: the count and the server say so, and Home's Games that they're not done; back on the page from there, still so; the other side of it is one pick
//              changed, not two; two taps in the same instant on two games are both kept; a double tap is one pick, not one taken back; then none is left
//   quickly    five games picked from nothing, a tap every --gap ms with the phone --far ms from the server, each pairing: all five kept, and the page
//              agrees with the server. Whatever's kept, the last save has every tap in it: never more than one asked for a tap
//
//   node scripts/dev-test/redesign-map-world.js up --phase=before --off=alex      (its stand-in ESPN left running)
//   BASE=http://localhost:3032 node scripts/dev-test/check-week-picks.js [--who=alex] [--gap=450,300] [--far=60,150] [--out=<dir>]
//
// It leaves the week's picks as the walk made them (a throwaway world's). Exits 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { open, api, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WHO = arg("who", "alex");
const OUT = arg("out", path.join(os.tmpdir(), "check-week-picks"));
const list = (k, d) => arg(k, d).split(",").map(Number);
fs.mkdirSync(OUT, { recursive: true });

let bad = 0;
const say = (ok, what, x = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `  (${JSON.stringify(x).slice(0, 500)})`}`);
};

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  const g = w.games.week;
  const user = { user: `zt_nd_${WHO}`, pass: "zt-pass-12345", headers: w.headers };
  const me = await api(user);
  const url = `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`;
  const sheet = async () => (await me.call("GET", url)).body.questions[0];
  const mine = async () => (await sheet()).mine ?? {};
  const page = `${BASE}/show/${g.seasonId}/game/${g.leagueId}`;
  const flat = (t) => t.replace(/\s*\n+\s*/g, " · ");
  const ready = async (b) => {
    await b.page.locator("[data-slate-pick]").first().waitFor({ timeout: 40_000 });
    await b.quiet(900, 20_000);
  };
  const line = async (b) => flat(await b.page.locator("[data-slate-line]").innerText());
  /** Each game still open on the page: its sides, and the one that's picked. */
  const rows = (b) =>
    b.page.evaluate(() => {
      const by = {};
      for (const e of document.querySelectorAll("[data-slate-pick]")) {
        const row = (by[e.closest("[data-slate-row]").dataset.slateRow] ??= { sides: [], picked: null });
        row.sides.push(e.dataset.slatePick);
        if (e.getAttribute("aria-pressed") === "true") row.picked = e.dataset.slatePick;
      }
      return Object.entries(by).map(([id, r]) => ({ id, ...r }));
    });
  const games = async (b) => {
    await b.page.goto(`${BASE}/home`, { waitUntil: "load" });
    await b.quiet(900, 20_000);
    await b.page.waitForTimeout(900);
    await b.page.getByRole("button", { name: /^Games/ }).first().click();
    await b.quiet(900, 20_000);
    await b.page.locator("[data-games-page]").waitFor({ timeout: 30_000 });
    await b.quiet(900, 20_000);
    await b.page.waitForTimeout(700);
    return flat(await b.page.locator("[data-games-yours]").innerText({ timeout: 2000 }).catch(() => ""));
  };
  const row = `[data-games-one="${g.leagueId}"]`;
  const DUE = /Finish your picks|Make your picks|Pick \d+ more/;

  // Three picks short, whatever an earlier run left.
  const from = await sheet();
  await me.call("POST", url, { answers: { [from.id]: Object.fromEntries(from.games.slice(0, -3).map((x) => [x.id, x.sides[0].id])) } });

  // ---- part-way ----
  const b = await open({ ...user, motion: "off" });
  const p = b.page;
  await p.goto(page, { waitUntil: "load" });
  await ready(b);
  const all = await rows(b);
  const left = all.filter((r) => !r.picked);
  const n = all.length;
  say(left.length === 3, `${n - left.length} of ${n} picked, three left`, await line(b));
  const tap = (id, side) => p.locator(`[data-slate-row="${id}"] [data-slate-pick="${side}"]`).click();
  const [one, two, three] = left;
  await tap(one.id, one.sides[1]);
  await p.waitForTimeout(1500);
  say(new RegExp(`${n - 2} of ${n} picked`).test(await line(b)) && (await mine())[one.id] === one.sides[1], "one more: the count and the server say so", [await line(b), await mine()]);
  const sheetSays = await games(b);
  // (The page says it's not done, without how many: "Finish your picks"; the whole sheet, "Pick 2 more".)
  say(DUE.test(sheetSays), "Home's Games says they're not done", sheetSays.slice(0, 600));
  await p.screenshot({ path: path.join(OUT, "1-games-two-more.png") });
  await p.locator(row).click();
  await ready(b);
  say(new RegExp(`${n - 2} of ${n} picked`).test(await line(b)), "back on its page from there: still so", await line(b));
  await tap(one.id, one.sides[0]);
  await p.waitForTimeout(1500);
  say(new RegExp(`${n - 2} of ${n} picked`).test(await line(b)) && (await mine())[one.id] === one.sides[0], "its other side: one pick changed", [await line(b), await mine()]);
  const click = (list) => p.evaluate((xs) => xs.forEach(([r, s]) => document.querySelector(`[data-slate-row="${r}"] [data-slate-pick="${s}"]`).click()), list);
  await click([[two.id, two.sides[0]], [three.id, three.sides[1]]]);
  await p.waitForTimeout(3000);
  const kept = await mine();
  say(kept[two.id] === two.sides[0] && kept[three.id] === three.sides[1], "two games tapped in the same instant: both kept", kept);
  await b.quiet(900, 20_000);
  say(new RegExp(`${n} of ${n} picked`).test(await line(b)), "and none left", await line(b));
  await p.screenshot({ path: path.join(OUT, "2-all-in.png") });
  await click([[three.id, three.sides[0]]]);
  await p.waitForTimeout(150);
  await click([[three.id, three.sides[0]]]);
  await p.waitForTimeout(2500);
  say((await mine())[three.id] === three.sides[0], "a double tap is one pick, never one taken back", await mine());
  const done = await games(b);
  say(!DUE.test(done), "Home's Games asks for no more", done.slice(0, 600));
  say(!b.errors.length, "no page errors", b.errors.slice(0, 3));
  await b.close();

  // ---- quickly ----
  for (const far of list("far", "60,150"))
    for (const gap of list("gap", "450,300")) {
      await me.call("POST", url, { answers: { [(await sheet()).id]: null } });
      const q = await open({ ...user, motion: "off" });
      await q.page.goto(page, { waitUntil: "load" });
      await ready(q);
      const cdp = await q.page.context().newCDPSession(q.page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: far, downloadThroughput: -1, uploadThroughput: -1 });
      let asked = 0;
      q.page.on("request", (r) => r.method() === "POST" && /\/answers/.test(r.url()) && asked++);
      const five = (await rows(q)).slice(0, 5);
      for (const r of five) {
        const t = Date.now();
        await q.page.locator(`[data-slate-row="${r.id}"] [data-slate-pick="${r.sides[0]}"]`).evaluate((e) => (e.scrollIntoView({ block: "center" }), e.click()));
        await q.page.waitForTimeout(Math.max(0, gap - (Date.now() - t)));
      }
      await q.page.waitForTimeout(1500);
      await q.quiet(900, 20_000);
      const got = await mine();
      const ok = five.every((r) => got[r.id] === r.sides[0]);
      const shows = (await rows(q)).filter((r) => r.picked).length;
      say(ok && shows === five.length && asked <= five.length, `a tap every ${gap} ms, ${far} ms from the server: ${five.filter((r) => got[r.id] === r.sides[0]).length} of ${five.length} kept, in ${asked} saves`, { got, shows });
      await q.close();
    }
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
