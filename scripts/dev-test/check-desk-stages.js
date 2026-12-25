/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only check of what a rulebook can say of a season's shape, edited on the desk as an admin does (docs/design-round/every-show.md, "What a rulebook can
// say now"), on every-show-world.js's made-up Challenge and dance, on a phone:
//   a stage's groups ("Each on their own"; pairs, by their name), the stage a part of the show is over by, how many it sends home, whether everybody's place
//   is known (only of a part that ends in an order), and who each of them is with; each kept in the draft as the rulebook says it, and nothing saved.
//   And when a stage began, to an admin who's still watching the season (desk-held.ts): alex, put back to the episode the first one began in, is told of the
//   others that they've started and never when, in what's drawn and in what's sent, till Show it.
//
//   node scripts/dev-test/every-show-world.js up --source=<a local copy> --only=challenge,dance
//   BASE=http://localhost:3151 node scripts/dev-test/check-desk-stages.js [--width=390] [--shots=<dir>] [--world=.ui-atlas/every-show/world.json]
//
// zt_es_alex is made a site admin for it and put back after. A local database only; zt rows only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const W = Number(arg("width", "390"));
const shots = arg("shots", null);
const world = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "every-show", "world.json")), "utf8"));
let failures = 0;
const check = (ok, what, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || detail === undefined ? "" : `: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const was = (await pool.query(`SELECT role FROM "user" WHERE username = 'zt_es_alex'`)).rows[0].role;
  await pool.query(`UPDATE "user" SET role = 'admin' WHERE username = 'zt_es_alex'`);
  const bookOf = async (key) => (await pool.query("SELECT id, version FROM rulebooks WHERE season_id = $1 AND owner_kind = 'season' ORDER BY created_at DESC LIMIT 1", [world[key].whole.seasonId])).rows[0];
  const b = await open({ user: "zt_es_alex", pass: "zt-pass-12345", width: W, height: 844, motion: "reduce", keep: true });
  const { page } = b;
  let n = 0;
  const shot = async (name) => shots && (fs.mkdirSync(shots, { recursive: true }), await page.screenshot({ path: path.join(shots, `${String(++n).padStart(2, "0")}-${name}.png`) }));
  const fits = async (what) => check((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${what} fits the phone`);
  // Where alex is on the Challenge, in the show and each of its games: moved for a part of this, and put back.
  const whole = world.challenge.whole;
  const me = `(SELECT id FROM "user" WHERE username = 'zt_es_alex')`;
  const marks = {
    show: (await pool.query(`SELECT seen_through AS n FROM show_follows WHERE season_id = $1 AND user_id = ${me}`, [whole.seasonId])).rows[0]?.n ?? null,
    games: (await pool.query(`SELECT league_id AS id, results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = ${me}`, [Object.values(whole.leagues)])).rows,
  };
  const markAt = async (show, games) => {
    await pool.query(`UPDATE show_follows SET seen_through = $2 WHERE season_id = $1 AND user_id = ${me}`, [whole.seasonId, show]);
    for (const g of marks.games) await pool.query(`UPDATE league_memberships SET results_seen_through = $2 WHERE league_id = $1 AND user_id = ${me}`, [g.id, games ?? g.n]);
  };
  const chosen = async (sheet, q) => (await page.locator(`${sheet} [data-question='${q}'] [data-answer][aria-checked='true'], ${sheet} [data-question='${q}'] [data-answer][aria-pressed='true']`).first().getAttribute("data-answer").catch(() => null));
  try {
    const ch = await bookOf("challenge");

    // When a stage began, to somebody who's seen the first one begin and not the rest.
    const [first, ...rest] = Object.entries((await pool.query("SELECT phase_starts AS s FROM rulebooks WHERE id = $1", [ch.id])).rows[0].s).sort((x, y) => x[1] - y[1]);
    const at = first[1];
    await markAt(at, at);
    const sent = async (q = "") => (await page.request.get(`${BASE}/api/desk/rulebooks/${ch.id}${q}`)).json();
    // Every place in it that says one of those episodes: in words anywhere, or as a number of the stages', the changes' or How it works' own.
    const says = (v, ns, p = "") =>
      typeof v === "string" ? (ns.some((n) => new RegExp(`\\bep(?:isode)?s? ${n}\\b`, "i").test(v)) ? [`${p}: ${v}`] : []) : typeof v === "number" ? (ns.includes(v) && /^\.(phases|edits|lastChange|held)\b|^\.how\.(phases|updates)\b/.test(p) ? [`${p}: ${v}`] : []) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => says(x, ns, `${p}.${k}`)) : [];
    const later = rest.map(([, n]) => n);
    const [held, whole_] = [await sent(), await sent("?all=1")];
    const stage = (pg, id) => pg.phases.find((p) => p.id === id);
    check(held.held?.upTo === at && stage(held, first[0]).confirmed === at, "a stage they've come to says when it began", { held: held.held, stage: stage(held, first[0]) });
    check(rest.length > 1 && rest.every(([id]) => stage(held, id).confirmed === null && stage(held, id).later === true && stage(held, id).needs === false), "the ones after it have begun, and there's nothing to confirm", held.phases);
    check(!says(held, later).length, "and nothing that's sent says when", says(held, later).slice(0, 4));
    check(!whole_.held && rest.every(([id, n]) => stage(whole_, id).confirmed === n), "asked for, all of it's sent", whole_.phases);
    await page.goto(`${BASE}/desk/rulebook/${ch.id}`);
    await page.locator("[data-desk-rulebook]").waitFor({ timeout: 45000 });
    await page.locator("[data-part='phases'], [data-part='season']").first().click();
    const line = (id) => page.locator(`[data-list-sheet] [data-item='${id}']`).innerText();
    await page.locator("[data-show-held]").waitFor();
    check(new RegExp(`started in Episode ${at}`).test(await line(first[0])) && /started$/.test((await line(rest[0][0])).trim()), "drawn the same", [await line(first[0]), await line(rest[0][0])]);
    await fits("the season, held back");
    await shot("season-held");
    await page.locator("[data-show-held]").click();
    await page.locator("[data-show-held]").waitFor({ state: "detached", timeout: 15000 });
    check(new RegExp(`started in Episode ${rest[0][1]}`).test(await line(rest[0][0])), "Show it says when", await line(rest[0][0]));
    await shot("season-shown");
    await markAt(marks.show, null);

    await page.goto(`${BASE}/desk/rulebook/${ch.id}`);
    await page.locator("[data-desk-rulebook]").waitFor({ timeout: 45000 });
    await fits("the rulebook");
    await shot("rulebook");

    // A stage of the season: pairs, by their name; then everybody on their own.
    await page.locator("[data-part='phases'], [data-part='season']").first().click();
    await page.locator("[data-item='pairs']").click();
    const phase = "[data-phase-sheet='pairs']";
    await page.locator(phase).waitFor();
    check((await chosen(phase, "groups")) === "couples", "the pairs' stage says pairs", await chosen(phase, "groups"));
    check((await page.locator(`${phase} [data-text='groupSingular']`).inputValue()) === "pair", "and what one's called");
    await fits("a stage's editor");
    await shot("stage-pairs");
    await page.locator(`${phase} [data-question='groups'] [data-answer='none']`).click();
    check((await page.locator(`${phase} [data-text='groupSingular']`).count()) === 0, "each on their own asks for no name");
    await page.locator(`${phase} [data-question='groups'] [data-answer='couples']`).click();
    await page.locator(`${phase} [data-text='groupSingular']`).fill("duo");
    await page.locator(`${phase} [data-done]`).click();
    await page.locator("[data-list-sheet]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("[data-unsaved]").waitFor({ timeout: 10000 });
    await shot("unsaved");

    // A part of the show: the stage it's over by, and one that puts everybody in order.
    await page.locator("[data-part='segments']").click();
    await page.locator("[data-item='dailyChallenge']").click();
    const daily = "[data-segment-sheet='dailyChallenge']";
    await page.locator(daily).waitFor();
    check((await chosen(daily, "until")) === "theFinal", "the daily is over by the final", await chosen(daily, "until"));
    check((await page.locator(`${daily} [data-question='places']`).count()) === 0, "a part somebody just wins isn't asked for everybody's place");
    await page.locator(`${daily} [data-question='until']`).scrollIntoViewIfNeeded();
    await shot("part-until");
    await page.locator(`${daily} [data-question='decides'] [data-answer='fullOrder']`).click();
    check((await page.locator(`${daily} [data-question='places']`).count()) === 1, "one that ends in an order is");
    await fits("a part's editor");
    await page.keyboard.press("Escape");
    await page.locator("[data-item='dayOne']").click();
    const day = "[data-segment-sheet='dayOne']";
    await page.locator(day).waitFor();
    check((await chosen(day, "places")) === "place", "the final's first day knows everybody's place", await chosen(day, "places"));
    check(/2/.test(await page.locator(`${day} [data-question='cuts']`).innerText()), "and sends two home", await page.locator(`${day} [data-question='cuts']`).innerText());
    await page.locator(`${day} [data-question='places']`).scrollIntoViewIfNeeded();
    await shot("part-places");

    // Who each of them is with.
    const dance = await bookOf("dance");
    await page.goto(`${BASE}/desk/rulebook/${dance.id}`);
    await page.locator("[data-desk-rulebook]").waitFor({ timeout: 45000 });
    await page.locator("[data-part='cast']").click();
    await page.locator("[data-question='partner']").waitFor();
    check((await chosen("body", "partner")) === "yes" && (await page.locator("[data-text='partnerSingular']").inputValue()) === "pro", "a dancer has a pro");
    await page.locator("[data-question='partner']").scrollIntoViewIfNeeded();
    await shot("cast-partner");
    await page.locator("[data-question='partner'] [data-answer='no']").click();
    check((await page.locator("[data-text='partnerSingular']").count()) === 0, "nobody with them, nothing to name");

    const now = [await bookOf("challenge"), dance];
    check(now[0].version === ch.version, "nothing was saved", { was: ch.version, now: now[0].version });
    check(!b.errors.length, "no page errors", b.errors.slice(0, 2).join(" | "));
  } finally {
    await markAt(marks.show, null).catch(() => {});
    await pool.query(`UPDATE "user" SET role = $1 WHERE username = 'zt_es_alex'`, [was]);
    await b.close();
    await pool.end();
  }
  console.log(failures ? `${failures} FAILED` : "all passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e.message.split("\n")[0]);
  process.exit(1);
});
