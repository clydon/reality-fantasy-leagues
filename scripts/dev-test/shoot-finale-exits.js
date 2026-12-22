// Dev-only frames and a check: a season's finale says its finalists and winner as places, never Out (release 1.2; the user on Survivor
// 51's finale: "Devin, Eric, and Sharonda are never 'out'. They were final 3. Sharonda won."). Brings up new-fixture's zt_nd couch
// with its 13-episode season played to the end, the finale Survivor-shaped (`finalists`: boots, two who lose the final vote, the
// winner), alex, riley and jordan through it and sam one short. Then at --width:
//   alex  Tonight's You last watched (the finale's cards): the boots Out, the finalists their place, the winner Won;
//   alex  the finale on Episodes: a plate for each, the boots under the red word, the finalists and the winner never;
//   sam   the reveal of the finale, at its who-left slide (the winner's hero card, the rest by place).
// Frames to <out>: tonight-finale.png, episode-finale.png, reveal-finale.png. Prints each card's tag (data-exit-tag) and PASS/FAIL.
//
//   BASE=http://localhost:3033 node scripts/dev-test/shoot-finale-exits.js <out> [--width=390] [--keep]
//
// zt_nd rows only (new-fixture.js); takes the couch down after unless --keep. Never beside another check on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const keep = args.includes("--keep");
if (!out) throw new Error("usage: shoot-finale-exits.js <out> [--width=390] [--keep]");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  fs.mkdirSync(out, { recursive: true });
  try {
    const made = await fixture.up(pool, { episodes: 13, through: 13, seen: { alex: 13, riley: 13, jordan: 13, sam: 12 }, finalists: true });
    const sid = made.seasonId;
    const tags = async (p, sel) =>
      p.locator(sel).evaluateAll((els) => els.map((e) => `${e.getAttribute("data-door-cast") ?? e.getAttribute("data-out")}: ${e.querySelector("[data-exit-tag]")?.getAttribute("data-exit-tag") ?? "?"} ${(e.querySelector("[data-exit-tag]")?.textContent ?? e.innerText.split("\n")[0]).trim()}`));
    const judge = (lines, where) => {
      console.log(`${where}:\n  ${lines.join("\n  ")}`);
      const won = lines.filter((l) => / won Won$/.test(l));
      const finals = lines.filter((l) => / final \d+(st|nd|rd|th)$/.test(l));
      const outs = lines.filter((l) => / out Out$/.test(l));
      check(won.length === 1, `${where}: the winner Won`, lines.join(" | "));
      check(finals.length === 2, `${where}: two finalists by their place`, lines.join(" | "));
      check(outs.length === lines.length - 3, `${where}: the rest Out`, lines.join(" | "));
    };

    const a = await open({ user: "zt_nd_alex", pass: fixture.PASSWORD, width, motion: "reduce" });
    try {
      await a.page.goto(`${BASE}/show/${sid}/episodes?page=ep13`, { waitUntil: "load" });
      const ep = a.page.locator('[data-record="13"]').first();
      await ep.waitFor({ timeout: 30000 }).catch(() => {});
      await a.page.waitForTimeout(800);
      if (await ep.count()) {
        // Each way out is a plate that says who and how (record/pieces.tsx Plate): red only on someone sent home.
        const plates = await ep.locator('[data-moment*=":out:"]').evaluateAll((els) => els.map((e) => ({ says: e.getAttribute("aria-label") ?? "", red: !!e.querySelector(".bg-live") })));
        console.log(`Episode page:\n  ${plates.map((x) => `${x.red ? "red" : "quiet"} ${x.says}`).join("\n  ")}`);
        const [won, finals] = [/sole survivor|won/i, /final tribal|jury|runner|finalist/i];
        const on = (re) => plates.filter((x) => re.test(x.says));
        check(on(won).length === 1 && !on(won)[0].red, "Episode page: the winner's plate, never red", JSON.stringify(plates));
        check(on(finals).length > 0 && on(finals).every((x) => !x.red), "Episode page: the finalists' by how they finished, never red", JSON.stringify(plates));
        check(plates.filter((x) => !won.test(x.says) && !finals.test(x.says)).every((x) => x.red), "Episode page: the rest under the red word", JSON.stringify(plates));
        await a.page.screenshot({ path: path.join(out, "episode-finale.png") });
      } else check(false, "the finale's episode page opens (?page=ep13)");
      await a.page.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
      const last = a.page.locator("[data-last-time]").first();
      await last.waitFor({ timeout: 30000 });
      await last.scrollIntoViewIfNeeded();
      await a.page.waitForTimeout(800);
      judge(await tags(a.page, "[data-last-time] [data-last-out]"), "Tonight");
      await a.page.screenshot({ path: path.join(out, "tonight-finale.png") });
      check(!a.errors.length, "alex: no page errors", a.errors.join(" | ").slice(0, 300));
    } finally {
      await a.close();
    }

    const s = await open({ user: "zt_nd_sam", pass: fixture.PASSWORD, width, motion: "reduce" });
    try {
      await s.page.goto(`${BASE}/show/${sid}/tonight?page=reveal&ep=13&watched=1`, { waitUntil: "load" });
      // The reveal plays its beats; its stage is Next (reveal.tsx [data-stage]: Skip would go to the end), a beat at a time until who
      // left, [data-out] cards.
      await s.page.locator('[aria-label="The reveal"] [data-beat]').first().waitFor({ timeout: 30000 }).catch(() => {});
      for (let i = 0; i < 24 && !(await s.page.locator("[data-out]").first().isVisible().catch(() => false)); i++) {
        await s.page.locator("[data-stage]").first().click().catch(() => {});
        await s.page.waitForTimeout(900);
      }
      const reached = await s.page.locator("[data-out]").first().isVisible().catch(() => false);
      check(reached, "the reveal reaches who left");
      if (!reached) await s.page.screenshot({ path: path.join(out, "reveal-stuck.png") });
      if (reached) {
        await s.page.waitForTimeout(900);
        check((await s.page.locator("[data-out-winner]").count()) === 1, "the reveal: the winner's hero card");
        const rest = await s.page.locator("[data-out-finale] [data-out]:not([data-out-winner])").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-out")}: ${e.querySelector("span")?.className.includes("bg-live") ? "red" : "quiet"} ${e.querySelector("span")?.textContent?.trim()}`));
        console.log(`Reveal:\n  ${rest.join("\n  ")}`);
        check(rest.filter((l) => / quiet /.test(l)).length === 2, "the reveal: two finalists on the quiet tag", rest.join(" | "));
        await s.page.screenshot({ path: path.join(out, "reveal-finale.png") });
      }
      check(!s.errors.length, "sam: no page errors", s.errors.join(" | ").slice(0, 300));
    } finally {
      await s.close();
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    if (!keep) await fixture.down(pool).catch((e) => console.error("down:", e));
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
