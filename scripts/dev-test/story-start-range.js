// Start a game's front (docs/design-round/start-range-shape.md): the kinds in a row, the one that's up with its faces, everything it's set to and what it
// could become. Walked as a person would and checked, on a show partway through, one with a big cast, and a sport's game still to come. Steps for drive.js
// (the browser it keeps open), so a look again after a change takes a minute:
//
//   BASE=http://localhost:<port> START_FRONT=1 node scripts/dev-test/drive.js serve --db=restore_<name> --shots=<dir>      (left running)
//   node scripts/dev-test/story-start-range.js --who=<username> --show=<season id> [--big=<season id, a cast over ten>] [--sport=basketball/nba/<espn game id>]
//        [--only=show,big,sport,start] [--at=3947] [--height=667] [--tag=-667]
//     show    the front, another kind, a setting opened and changed, a turn on and taken back, All, and back on the dial with what was tapped
//     big     the front on the big cast: two rows of faces and the whole block in the first view
//     sport   the front on tonight's game, All
//     start   a tap on a face starts it, and on a team in the sport's game too, with that pick in it; both games deleted after
//
// Files: <shots>/<frame><tag>.png. Exits 1 on a NO. A restore_ copy only (drive.js refuses any other).
"use strict";
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
const { spawnSync } = require("child_process");
const path = require("path");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const ONLY = arg("only", "show,big,sport,start").split(",");
const step = (js) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, "drive.js"), "do", `--at=${arg("at", "3947")}`], { input: js, encoding: "utf8" });
  const out = r.stdout
    .split("\n")
    .filter((l) => l.trim() && !/image\.tmdb\.org|ERR_FAILED/.test(l))
    .join("\n");
  if (out) console.log(out);
  if (r.status || /^\s*NO /m.test(out)) process.exitCode = 1;
};
const HELP = `
const tag = ${JSON.stringify(arg("tag"))}, out = [];
await page.setViewportSize({ width: ${Number(arg("width", "390"))}, height: ${Number(arg("height", "844"))} });
const ok = (is, what, saw) => out.push((is ? "ok   " : "NO   ") + what + (is || saw === undefined ? "" : ": " + JSON.stringify(saw)));
const scroll = async (sel, by = 0) => { await page.evaluate(([s, by]) => { const r = document.querySelector("[data-range-front]").closest(".overflow-y-auto"), e = s ? document.querySelector(s) : null; r.scrollTop = e ? r.scrollTop + e.getBoundingClientRect().top - r.getBoundingClientRect().top + by : by; }, [sel, by]); await page.waitForTimeout(450); };
const press = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(700); };
const text = (sel) => page.locator(sel).first().innerText();
// The first view: from the sheet's top to where the field at its foot begins.
const seen = (sel) => page.evaluate((s) => { const r = document.querySelector("[data-range-front]").closest(".overflow-y-auto").getBoundingClientRect(), e = document.querySelector(s)?.getBoundingClientRect(); return e ? Math.round(r.bottom - e.bottom) : null; }, sel);
const cut = () => page.evaluate(() => [...document.querySelectorAll("[data-range-front] *, [data-range-page] *")].filter((e) => e.children.length === 0 && e.innerText && e.scrollWidth > e.clientWidth + 1 && !["inline", "contents"].includes(getComputedStyle(e).display)).map((e) => e.innerText));
const tight = () => page.evaluate(() => [...document.querySelectorAll("[data-range-front] button, [data-range-page] button")].map((e) => [e.innerText.replace(/\\s+/g, " ").slice(0, 30), e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 44 || r.width < 44)).map(([t, r]) => t + " " + Math.round(r.width) + "x" + Math.round(r.height)));
const looks = async (name) => { await shot(name + tag); const c = await cut(); ok(!c.length, name + ": no words cut", c); const t = await tight(); ok(!t.length, name + ": nothing small to tap", t); };
const show = async (id) => { await go("/show/" + id + "/games", 1500);
  for (let i = 0; i < 6 && !(await page.locator("[data-gallery]").count()); i++) { await page.locator("button").filter({ hasText: /^Start a game/ }).first().click().catch(() => {}); await page.waitForTimeout(2500); }
  await page.waitForSelector("[data-range-front] [data-ready]", { timeout: 60000 }); await page.waitForTimeout(1200); };
const sport = async (s) => { const [a, b, e] = s.split("/"); await go("/league/" + a + "/" + b + "/game/" + e, 3500);
  await page.getByRole("button", { name: /more ways to play/i }).first().click(); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: /start a game on this one/i }).first().click();
  await page.waitForSelector("[data-range-side]", { timeout: 90000 }); await page.waitForTimeout(3000); };
const all = async () => Number((await text("[data-range-all]")).replace(/\\D/g, ""));
const short = ${Number(arg("height", "844"))} < 700;
`;
const run = (js) => step(`${HELP}${js}\nreturn out.join("\\n");`);
const SHOW = arg("show"), BIG = arg("big"), SPORT = arg("sport");
if (ONLY.length && arg("who")) step(`return await as(${JSON.stringify(arg("who"))})`);
if (ONLY.includes("show"))
  run(`await show("${SHOW}"); await looks("first");
    const room = await seen("[data-range-facts]"); ok(short ? room > -80 : room >= 12, "the settings are in the first view", room);
    ok(await page.locator("[data-range-front] ~ *").count() >= 0 && await page.locator("[data-gallery-say]").isVisible(), "say your own is in sight");
    const n = await all();
    await press('[data-range-group="team"]'); await press('[data-range-kind="fantasy"]'); await looks("team");
    ok(short || (await seen("[data-range-facts]")) >= 12, "a team's settings are in the first view too", await seen("[data-range-facts]"));
    const was = await text("[data-range-facts]");
    await press('[data-range-fact="team"]'); await shot("team-open" + tag); await press('[data-range-fact="team"]');
    await press('[data-range-fact="compete"]'); await press('[data-range-choice="matchups"]'); await scroll("[data-range-facts]", -200); await looks("open");
    ok(/Head to head/.test(await text("[data-range-facts]")), "a setting changed says so in the block");
    await press('[data-range-fact="compete"]'); await press('[data-range-turn="captain"]'); await scroll("[data-range-turns]", -330); await shot("turn" + tag);
    ok((await page.locator('[data-range-turn="captain"]').getAttribute("aria-pressed")) === "true", "a turn is on");
    ok(/2 added|Double points/.test(await text("[data-range-facts]")), "and the block says it's been added", await text("[data-range-facts]")); ok(/double points/.test(await text("[data-range-undo]")), "and Undo says what it takes back");
    await press("[data-range-undo]"); ok((await page.locator('[data-range-turn="captain"]').getAttribute("aria-pressed")) === "false", "Undo takes back the turn");
    await press("[data-range-undo]"); ok((await text("[data-range-facts]")) === was, "and then the setting", [was, await text("[data-range-facts]")]);
    ok(!(await page.locator("[data-range-undo]").count()), "and there's nothing left to undo");
    await scroll(null, 0); await press("[data-range-all]"); await looks("all");
    const drawn = await page.locator("[data-range-section] [data-range-kind]").count(); ok(drawn === n, "All's number is what it shows", [n, drawn]);
    await press('[data-range-page] [data-range-kind="cap"]'); ok((await page.locator("[data-range-front]").getAttribute("data-range-front")) === "cap", "a tap on All is back on the dial with it up");
    await shot("back" + tag);
    // Every kind there is goes up with something to start it by, and no word of code in what it says.
    const bad = [];
    for (const g of await page.locator("[data-range-group]").evaluateAll((x) => x.map((e) => e.dataset.rangeGroup))) { await press('[data-range-group="' + g + '"]');
      for (const k of await page.locator("[data-range-row] [data-range-kind]").evaluateAll((x) => x.map((e) => e.dataset.rangeKind))) { await page.locator('[data-range-row] [data-range-kind="' + k + '"]').click(); await page.waitForTimeout(220);
        const w = await text("[data-range-front]"), start = await page.locator("[data-ready-face]:enabled, [data-ready-start], [data-ready-answer]:enabled").count(), off = await page.locator("[data-ready-line]").allInnerTexts();
        if (!start || /undefined|object|NaN|null/.test(w) || off.some((x) => /Can.t start/.test(x))) bad.push(k + ": " + off.join(" ")); } }
    ok(!bad.length, "every kind on the dial can be started", bad);`);
if (ONLY.includes("big") && BIG) run(`await show("${BIG}"); await looks("big"); const room = await seen("[data-range-facts]"); ok(short ? room > -80 : room >= 12, "a big cast: the settings are in the first view", room);
    await press('[data-range-group="team"]'); await press('[data-range-kind="fantasy"]'); await looks("big-team"); ok(short || (await seen("[data-range-facts]")) >= 12, "and a team's", await seen("[data-range-facts]"));`);
if (ONLY.includes("sport") && SPORT) run(`await sport("${SPORT}"); await looks("sport"); const n = await all(); await press("[data-range-all]"); await looks("sport-all"); const drawn = await page.locator("[data-range-section] [data-range-kind]").count(); ok(drawn === n, "All's number is what it shows", [n, drawn]);
    await press('[data-range-page] [data-range-kind="ou-score"]'); await looks("sport-total");`);
if (ONLY.includes("start")) {
  const gone = `for (const id of made) await q("DELETE FROM leagues WHERE id = $1", [id]);`;
  run(`const made = []; await show("${SHOW}"); const who = await page.locator("[data-ready-face]").nth(1).getAttribute("data-ready-face"); await page.locator("[data-ready-face]").nth(1).click(); await page.waitForSelector("[data-made]", { timeout: 60000 }); await page.waitForTimeout(1500); await shot("made" + tag);
    made.push(await page.locator("[data-made]").getAttribute("data-made")); const [g] = await q("SELECT state FROM leagues WHERE id = $1", [made[0]]); ok(JSON.stringify(g.state).includes(g.state.castaways.find((c) => c.name === who)?.id ?? "?") && g.state.episodes.some((e) => JSON.stringify(e.pickEm ?? e.picks ?? e).includes(g.state.castaways.find((c) => c.name === who).id)), "started, with " + who + " picked"); ${gone}`);
  if (SPORT) run(`const made = []; await sport("${SPORT}"); await page.locator("[data-range-side]").first().click(); await page.waitForFunction(() => !document.querySelector("[data-range-front]"), null, { timeout: 90000 }); await page.getByText(/^your pick$/i).first().waitFor({ timeout: 45000 }).catch(() => {}); await page.waitForTimeout(1200); await shot("sport-made" + tag);
    const [g] = await q("SELECT id FROM leagues WHERE created_by = (SELECT id FROM \\"user\\" WHERE username = $1) ORDER BY created_at DESC LIMIT 1", [${JSON.stringify(arg("who"))}]); made.push(g.id); ok(/your pick/i.test(await page.locator("body").innerText()), "the sport's game is started, and its page says that side is your pick"); ${gone}`);
}
