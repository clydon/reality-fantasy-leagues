/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: a game's Watch along as the game begins, for people already waiting in it (BACKLOG 952): somebody who shows scores just goes on, live,
// and so does somebody who hides them (the user, 2026-12-27), its score with it; and somebody who comes in once it's on is asked, as ever, with nothing of it said, though they'd been in it a good
// while before it began.
//
//   BASE=http://127.0.0.1:3152 node scripts/dev-test/check-room-at-kickoff.js --event=401873140 [--league=football/nfl] [--shows=zt_nd_casey] [--hides=zt_nd_jordan] [--later=zt_nd_sam] [--out=<dir>]
// Needs a server (page-here.js, a package) where those three share a couch, and a game that's on, live or replayed. Before its "kickoff" each phone is told it
// hasn't begun: ESPN's answers to the page are read here with the start taken back, then let through as they are. Three who've never opened that game's Watch
// along (it welcomes back whoever has). Whether each shows scores is set here, and stays set. Password: --pass (the fixtures').
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [LEAGUE, EVENT, PASS, OUT] = [arg("league", "football/nfl"), arg("event"), arg("pass", "zt-pass-12345"), arg("out", ".ui-atlas/room-at-kickoff")];
if (!EVENT) throw new Error("--event=<the game's id>");
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more ? `  (${String(more).replace(/\s+/g, " ").slice(0, 220)})` : ""}`));
/** One of ESPN's answers as it would have been before the start. */
const PRE = { id: "1", name: "STATUS_SCHEDULED", state: "pre", completed: false, description: "Scheduled", detail: "Scheduled", shortDetail: "Scheduled" };
function before(body) {
  const back = (c) => {
    if (c?.status) c.status = { ...c.status, clock: 0, displayClock: "0:00", period: 0, type: { ...c.status.type, ...PRE } };
    delete c?.situation;
    for (const t of c?.competitors ?? []) {
      Object.assign(t, { score: "0", linescores: [] });
      delete t.winner;
    }
  };
  for (const c of body.header?.competitions ?? []) back(c);
  if (body.header) for (const k of ["drives", "plays", "scoringPlays", "winprobability", "boxscore", "leaders"]) delete body[k];
  for (const e of (body.events ?? []).filter((x) => String(x.id) === EVENT)) {
    if (e.status) e.status = { ...e.status, period: 0, displayClock: "0:00", type: { ...e.status.type, ...PRE } };
    (e.competitions ?? []).forEach(back);
  }
  return body;
}

(async () => {
  let begun = false;
  const phones = [];
  const into = async (user, hides, was = null) => {
    const b = await open({ user, pass: PASS, width: 412, height: 760, worker: false });
    phones.push(b);
    const set = await b.page.context().request.put(`${BASE}/api/me/profile`, { data: { hideSportsScores: hides }, headers: { origin: BASE } });
    if (!set.ok()) throw new Error(`${user}: hiding scores couldn't be set: ${set.status()} ${(await set.text()).slice(0, 160)}`);
    b.page.setDefaultTimeout(30000);
    await b.page.context().route(/(summary|scoreboard)(\?|$)/, async (r) => {
      const got = await r.fetch().catch(() => null);
      if (!got) return r.abort();
      if (begun) return r.fulfill({ response: got });
      const body = await got.json().catch(() => null);
      return body ? r.fulfill({ response: got, json: before(body) }) : r.fulfill({ response: got });
    });
    await b.page.context().addInitScript(([k, had]) => {
      if (sessionStorage.getItem("zt-first")) return;
      sessionStorage.setItem("zt-first", "1");
      localStorage.removeItem(k);
      if (had) localStorage.setItem("gys-in-before", had);
    }, [`gys-sport-clock:${LEAGUE}:${EVENT}`, was && JSON.stringify([EVENT, was])]);
    await b.page.goto(`${BASE}/league/${LEAGUE}/week?page=live&league=${encodeURIComponent(LEAGUE)}&event=${EVENT}`, { waitUntil: "domcontentloaded" });
    return b;
  };
  const there = (p) => p.evaluate(() => ({ asks: !!document.querySelector("[data-watch-from]"), clock: document.querySelector("[data-sport-clock]")?.dataset.sportClock ?? null, where: document.querySelector("[data-sport-where]")?.innerText ?? "", state: document.querySelector("[data-sport-live-top]") ? [...document.querySelectorAll("[data-sport-live-top] .wl-down, [data-stand]")].map((e) => e.dataset.stand ?? e.textContent.trim()).join(" ") : "" }));
  const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) }).catch(() => {});
  try {
    const [shows, hides] = [await into(arg("shows", "zt_nd_casey"), false), await into(arg("hides", "zt_nd_jordan"), true)];
    for (const [b, who] of [[shows, "who shows scores"], [hides, "who hides them"]]) {
      await b.page.waitForFunction(() => document.querySelector("[data-sport-live-top]") && !document.querySelector("[data-watch-from]"), null, { timeout: 60000 }).catch(() => {});
      const t = await there(b.page);
      if (/away/i.test(t.state)) throw new Error("they've been in this game's Watch along before: three others, or a fresh couch");
      ok(!t.asks && t.clock !== "synced" && !/\d/.test(t.where), `somebody ${who} waits in the room before it begins`, JSON.stringify(t));
    }
    await shot(shows.page, "1-waiting");
    begun = true;
    const t0 = Date.now();
    await shows.page.waitForFunction(() => document.querySelector("[data-sport-clock=live] [data-sport-sync]") || document.querySelector("[data-watch-from]"), null, { timeout: 90000 }).catch(() => {});
    let asked = 0;
    for (let i = 0; i < 12; i++) {
      if ((await there(shows.page)).asks) asked++;
      await shows.page.waitForTimeout(250);
    }
    const now = await there(shows.page);
    ok(!asked && now.clock === "live", "as it begins, whoever shows scores goes on, live, and is asked nothing", `${((Date.now() - t0) / 1000).toFixed(0)} s: ${JSON.stringify(now)}`);
    await shot(shows.page, "2-went-on");
    await shows.page.reload({ waitUntil: "domcontentloaded" });
    await shows.page.waitForSelector("[data-sport-clock]", { timeout: 60000 });
    await shows.page.waitForTimeout(4000);
    const again = await there(shows.page);
    ok(!again.asks && again.clock === "live", "...and still live when the page is opened again", JSON.stringify(again));
    await hides.page.waitForFunction(() => document.querySelector("[data-sport-clock=live] [data-sport-sync]") || document.querySelector("[data-watch-from]"), null, { timeout: 90000 }).catch(() => {});
    await hides.page.waitForTimeout(1500);
    const held = await there(hides.page);
    ok(!held.asks && held.clock === "live", "and so does whoever hides them", JSON.stringify(held));
    await shot(hides.page, "3-hides-went-on");
    await hides.page.reload({ waitUntil: "domcontentloaded" });
    await hides.page.waitForSelector("[data-sport-clock]", { timeout: 60000 });
    await hides.page.waitForTimeout(4000);
    ok(!(await there(hides.page)).asks, "...and still, opened again", JSON.stringify(await there(hides.page)));
    const later = await into(arg("later", "zt_nd_sam"), true, Date.now() - 40 * 60_000);
    await later.page.waitForSelector("[data-watch-from]", { timeout: 60000 }).catch(() => {});
    ok((await there(later.page)).asks, "somebody who comes in once it's on is asked, as ever", JSON.stringify(await there(later.page)));
    ok(!/\d/.test((await there(later.page)).where), "with nothing of it said");
    await shot(later.page, "4-later-asked");
    for (const [b, who] of [[shows, "shows"], [hides, "hides"], [later, "later"]]) ok(!b.errors?.length, `${who}: no page error`, b.errors?.join(" | "));
  } finally {
    for (const b of phones) await b.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error("STOPPED", e.message.slice(0, 500));
  process.exit(1);
});
