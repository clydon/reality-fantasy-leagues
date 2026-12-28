/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: somebody nobody asked in, on their own from the first page: they search for a show, say how far they are, make an account, say it's just them, and then
// look at every page somebody on no couch can reach, on a phone and on a computer. For each page: a picture, every read our server refused (the parts of one call for
// a screen too), and every line on it that says "couch". Then they start a game with one tap on Games, with no couch, and Undo it, and start it again.
//
//   BASE=http://localhost:<port> node --env-file=.env.local scripts/dev-test/first-hour.js [--q="The Odyssey"] [--tv=18409] [--season=<id>] [--out=<dir>]
//        [--sizes=412x760,1440x900] [--steps=sign,look,play] [--as=<an account a run before made>] [--far=none|all] [--only=home,games]
//     --q --tv     what's typed, and which of what's found is tapped (TVmaze's id; it asks TVmaze itself, so it needs the internet)
//     --season     a season that's here, tapped on the wall in place of a search
//     --steps      sign: from the first page to Home; look: every page; play: a game started on no couch
// The account it makes is zt_fh_*; `down` takes every one of them, their couches and their games out. A local database only.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const OUT = path.resolve(arg("out", ".ui-atlas/first-hour"));
const SIZES = arg("sizes", "412x760,1440x900").split(",").map((s) => s.split("x").map(Number));
const STEPS = new Set(arg("steps", "sign,look,play").split(","));
const ONLY = arg("only", null)?.split(",");
const PASS = "zt-pass-12345";
const [Q, TV, SEASON] = [arg("q", "The Odyssey"), arg("tv", "18409"), arg("season", null)];
let bad = 0;
/** The page that's open, for a picture of where it stopped. */
let last = null;
const ok = (is, what, saw = "") => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === "" ? "" : `: ${JSON.stringify(saw)}`}`);
};

async function down() {
  const { rows } = await pool.query("SELECT id FROM \"user\" WHERE username LIKE 'zt\\_fh\\_%'");
  const ids = rows.map((r) => r.id);
  if (!ids.length) return console.log("nobody to take out");
  const { rows: cs } = await pool.query("SELECT id FROM couches WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM leagues WHERE created_by = ANY($1::text[]) OR couch_id = ANY($2::uuid[])", [ids, cs.map((c) => c.id)]);
  await pool.query("DELETE FROM couches WHERE id = ANY($1::uuid[])", [cs.map((c) => c.id)]);
  await pool.query('DELETE FROM "user" WHERE id = ANY($1::text[])', [ids]);
  console.log(`${ids.length} taken out`);
}

/** Every answer of ours that isn't one, on this page: the address asked, what it said. */
function refusals(page) {
  const list = [];
  page.on("response", async (r) => {
    const u = new URL(r.url());
    if (!u.pathname.startsWith("/api/")) return;
    if (r.status() >= 400) return list.push(`${r.status()} ${r.request().method()} ${u.pathname}${u.search} ${(await r.text().catch(() => "")).slice(0, 120)}`);
    if (u.pathname !== "/api/screen") return;
    const { parts = [] } = await r.json().catch(() => ({}));
    for (const [p, status, body] of parts) if (status >= 400) list.push(`${status} (part) ${p} ${JSON.stringify(body).slice(0, 120)}`);
  });
  return { take: () => list.splice(0) };
}

(async () => {
  if (process.argv.includes("down")) return down();
  fs.mkdirSync(OUT, { recursive: true });
  const name = arg("as", `zt_fh_${Math.random().toString(36).slice(2, 7)}`);
  let phoneState = path.join(OUT, `${name}.json`);
  const me = async () => (await pool.query('SELECT id FROM "user" WHERE username = $1', [name])).rows[0]?.id;

  for (const [w, h] of SIZES) {
    const t = await open({ width: w, height: h, phone: phoneState });
    const p = (last = t.page);
    p.setDefaultTimeout(60_000);
    const refused = refusals(p);
    let n = 0;
    const shot = async (what, full = false) => p.screenshot({ path: path.join(OUT, `${w}-${String(++n).padStart(2, "0")}-${what}.png`), fullPage: full });
    const settle = async (ms = 900) => (await t.quiet(600, 20_000), await p.waitForTimeout(ms));
    console.log(`\n=== ${w}x${h}`);

    if (STEPS.has("sign") && w === SIZES[0][0] && !(await me())) {
      await p.goto(`${BASE}/start/1`, { waitUntil: "load", timeout: 180_000 });
      await p.waitForSelector("[data-show-wall] [data-pick]");
      await settle();
      await shot("wall");
      if (SEASON) await p.locator(`[data-season="${SEASON}"]`).click();
      else {
        await p.locator("[data-search-shows]").click();
        await p.fill("[data-search-input]", Q);
        await p.waitForSelector(`[data-hit-key="tv:${TV}"], [data-hit]`);
        await settle(1500);
        await shot("found");
        console.log((await p.locator("[data-hit]").allInnerTexts()).map((x) => `    ${x.replace(/\n/g, " | ")}`).join("\n"));
        const at = p.locator(`[data-hit-key="tv:${TV}"]`);
        await ((await at.count()) ? at : p.locator("[data-hit]").nth(Number(arg("nth", "1")))).first().click();
      }
      await p.waitForSelector("[data-how-far]");
      await settle();
      await shot("how-far");
      const far = p.locator(`[data-far="${arg("far", "none")}"]`);
      await ((await far.count()) ? far : p.locator("[data-far-ok]")).first().click();
      await p.waitForTimeout(400);
      await shot("picked");
      await p.locator("[data-next]").click();
      await p.waitForURL(/start\/2/);
      await p.waitForSelector("[data-who]");
      await p.fill("#you-name", name);
      await p.fill("#you-password", PASS);
      await settle();
      await shot("who");
      await p.locator("[data-next]").click();
      await p.waitForURL(/start\/3/);
      await p.waitForSelector('[data-people="ask"]');
      await settle();
      await shot("who-with");
      await p.locator('[data-choice="solo"]').click();
      await p.waitForURL(/\/(home|start\/4)/);
      await settle(2500);
      await shot("after");
      console.log(`  they're at ${new URL(p.url()).pathname}`);
      const r = refused.take();
      ok(!r.length, "nothing refused on the way in", r);
      await p.context().storageState({ path: phoneState });
    }

    const id = await me();
    const { rows } = await pool.query("SELECT ss.id, s.name, ss.season_number AS n, s.kind, s.set_up_at IS NOT NULL AS ready FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 ORDER BY f.updated_at", [id]);
    console.log(`  ${name} watches ${rows.map((r) => `${r.name} ${r.n} (${r.kind}${r.ready ? "" : ", not set up"})`).join(", ") || "nothing"}`);
    const couchOf = async () => (await pool.query("SELECT count(*)::int AS n FROM couch_members WHERE user_id = $1", [id])).rows[0].n;

    if (STEPS.has("look")) {
      const s = rows[0]?.id;
      const show = s ? [["tonight", ""], ["episodes", ""], ["games", ""], ["cast", ""], ["cast", "?view=stats"], ["chat", ""], ["tonight", "?page=watch"], ["games", "?page=make"], ["games", "?page=start"], ["episodes", "?page=ep1"]].map(([tab, q]) => [`show-${tab}${q.replace(/\W+/g, "-")}`, `/show/${s}/${tab}${q}`]) : [];
      const pages = [["home", "/home"], ["games", "/games"], ...show, ["chat", "/chat"], ["settings", "/settings"], ["settings-couches", "/settings?page=couches"], ["settings-people", "/settings?page=people"], ["parties", "/parties"], ["league", "/league/football/nfl/schedule"], ["league-games", "/league/football/nfl/games"], ["league-chat", "/league/football/nfl/chat"], ...(s ? ["draft", "blind", "waivers", "scoring", "backstage"].map((x) => [`show-${x}`, `/show/${s}/${x}`]) : [])];
      for (const [what, href] of pages.filter(([x]) => !ONLY || ONLY.some((o) => x.startsWith(o)))) {
        await p.goto(BASE + href, { waitUntil: "load", timeout: 180_000 }).catch((e) => console.log(`    ${String(e).slice(0, 100)}`));
        await settle(1200);
        await shot(what);
        const text = await p.evaluate(() => document.body.innerText);
        const grey = await p.evaluate(() => [...document.querySelectorAll("main [aria-busy=true], [data-first-run] [aria-busy=true], .animate-pulse")].filter((e) => e.getClientRects().length).length);
        const [r, says] = [refused.take(), [...new Set(text.split("\n").filter((x) => /couch/i.test(x)).map((x) => x.trim().slice(0, 140)))]];
        console.log(`  ${r.length || grey ? "NO" : "ok"} ${what}  at ${new URL(p.url()).pathname}${new URL(p.url()).search}${grey ? `  ${grey} still grey` : ""}`);
        if (r.length) bad++;
        for (const x of r) console.log(`       refused: ${x}`);
        for (const x of says) console.log(`       says:    ${x}`);
        if (t.errors.length) console.log(`       errors:  ${t.errors.splice(0).slice(0, 3).join(" || ").slice(0, 300)}`);
      }
    }

    if (STEPS.has("play")) {
      ok((await couchOf()) === 0, "they're on no couch to begin with");
      await p.goto(`${BASE}/games`, { waitUntil: "load", timeout: 180_000 });
      const kind = p.locator("[data-new-game] [data-kind]").first();
      await kind.waitFor({ timeout: 90_000 });
      await settle(1500);
      await kind.scrollIntoViewIfNeeded();
      await shot("play-wall");
      await kind.click();
      await p.waitForSelector("[data-start-it]:visible");
      await settle();
      await shot("play-one");
      await p.locator("[data-start-it]:visible").first().click();
      await p.waitForURL(/\/game\//, { timeout: 90_000 });
      await settle(2500);
      await shot("play-game");
      const r = refused.take();
      ok(!r.length, "nothing refused as it starts", r);
      ok((await couchOf()) === 1, "it's on a couch of their own", await couchOf());
    }
    await t.close();
  }
  console.log(bad ? `\n${bad} to look at` : "\nall right");
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await last?.screenshot({ path: path.join(OUT, "stopped-here.png") }).catch(() => {});
  process.exit(1);
});
