// Dev-only: two phones on one episode whose copies aren't the same length, as somebody sees it (note 1208; src/lib/game/two-copies.ts): riley on a stream with no ads,
// 1:08:00 long, alex on a recording with them, of an episode aired two days ago in a 90-minute slot (new-fixture.js's couch). Riley, at 40:00, says something: that's
// about 53 minutes into the airing. Then alex:
//   41:00   hasn't seen it, and isn't told (it was there, ten minutes before it had happened on that screen)
//   53:00   is where riley is, and who's here says so (it said eleven minutes behind)
//   1:02:00 is well past it, and it's there, stamped with the minute of alex's own clock that it is
// A picture of each, at --width by --height. `--look`: pictures only, for a build from before.
//
//   node scripts/dev-test/two-copies-look.js [--width=412] [--height=760] [--shots=<dir>] [--look]
//
// Needs the dev server (BASE) running this checkout and a local database; zt rows only, removed after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const along = require("./show-where");
const fixture = require("./new-fixture");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots", "");
const LOOK = process.argv.includes("--look");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("two-copies-look runs against a local database only");
const SAID = "I did NOT see that coming";

let failed = 0;
const check = (ok, what, detail = "") => {
  if (LOOK) return console.log(`${what}: ${ok ? "yes" : "no"}  ${detail}`);
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const phones = [];
  try {
    const fx = await fixture.up(pool, { seen: { alex: 5, riley: 5, jordan: 5, sam: 5 } });
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '2 days')::date - 35, air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - interval '2 days')::time, episode_minutes = 90 WHERE id = $1`,
      [fx.seasonId]
    );
    await pool.query("UPDATE shows SET listing = COALESCE(listing, '{}'::jsonb) || '{\"network\": \"ZT Ten\"}'::jsonb WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [fx.seasonId]);
    await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, fx.seasonId);
    const url = `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=6`;
    const start = async (who, noAds) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H });
      phones.push(b);
      const p = b.page;
      await p.goto(url, { waitUntil: "load" });
      await p.locator("[data-watch-start] [data-copy]").first().waitFor({ timeout: 60_000 });
      await p.waitForTimeout(1200);
      if (noAds) {
        await p.locator('[data-watch-start] [data-copy="stream"]').click();
        await p.locator("[data-watch-start] [data-length]").click();
        await p.locator('[data-len="h"]').fill("1");
        await p.locator('[data-len="m"]').fill("08");
        await p.locator("[data-length-set]").click();
        await p.waitForTimeout(500);
      } else await p.locator('[data-watch-start] [data-copy="ads"]').click();
      await p.locator('[data-start="stream"]').click();
      await p.locator("[data-watch-clock]").waitFor({ timeout: 20_000 });
      await p.waitForTimeout(1500);
      const setTo = async (t) => {
        await along.set(p, t);
        await p.waitForTimeout(3500);
        // (A poll that's come up lies over the talk.)
        const x = p.locator("[data-poll] [data-mid-away]:visible").first();
        if (await x.count()) await x.click().catch(() => {});
        await p.waitForTimeout(500);
      };
      return { p, setTo, words: () => p.evaluate(() => document.body.innerText.replace(/\s*\n+\s*/g, " · ")) };
    };
    const riley = await start("riley", true);
    await riley.setTo("40:00");
    const r = await riley.p.request.post(`${BASE}/api/seasons/${fx.seasonId}/watch/6?couch=${fx.couchId}`, { headers: { origin: BASE }, data: { kind: "text", text: SAID, at: 40 * 60_000 + 5000, copy: 68 * 60_000 } });
    if (!r.ok()) throw new Error(`riley's word: ${r.status()} ${await r.text()}`);

    const alex = await start("alex", false);
    const shot = (name) => (SHOTS ? alex.p.screenshot({ path: path.join(SHOTS, `copies-${name}-${W}.png`) }) : null);
    await alex.setTo("41:00");
    let text = await alex.words();
    await shot("1-at-41");
    check(!text.includes(SAID), "alex at 41:00 isn't told what riley said at the airing's 53");
    await alex.setTo("53:00");
    text = await alex.words();
    await shot("2-at-53");
    check(!/riley[^·]*· *\d+ min (behind|ahead)|\d+ min (behind|ahead)/.test(text), "side by side, nobody's said to be minutes behind", (/.{0,50}min (behind|ahead)/.exec(text) ?? [""])[0]);
    await alex.setTo("1:02:00");
    text = await alex.words();
    await shot("3-at-62");
    check(text.includes(SAID), "alex at 1:02:00 has it");
    const wide = await alex.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `nothing runs off the side at ${W}`, wide);
    check(!phones.some((b) => b.errors.length), "no page errors", phones.flatMap((b) => b.errors).slice(0, 2).join(" | "));
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    await fixture.down(pool);
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
