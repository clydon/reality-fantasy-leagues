/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: who's told when somebody makes something on a show, and whether what they're told says so (note 1145; src/lib/who-hears.ts, src/lib/server/who-hears.ts), on
// night-polls-look.js's made-up couch and season (zt-np-*). Sam makes them; on the couch with him: Rose follows the show and is up to it, Mo follows it and is two episodes
// behind, Kim doesn't follow it, Dev follows it privately.
//
//   call    a call made in the episode's watch along: the plate says "Tells Rose", and Rose and Dev are told, nobody else
//   poll    a poll about the episode's: the same two
//   game    a game started from the next episode: the three who follow it, and Mo isn't told which episode
//   nobody  with nobody else following it, the plate says nothing of telling, and nobody's told
//
//   BASE=http://localhost:3072 node scripts/dev-test/check-who-hears.js <out dir> [--parts=call,poll,game,nobody] [--size=412x760] [--name=after] [--keep]
//
// Told: what's in each one's bell (push-core.js keeps every notice there, whatever a phone's switches say). Needs a server on BASE with this checkout, on the same local
// database as AUTH_DATABASE_URL. Everything it makes goes at the end. Exit 1 on a failure.
const path = require("path");
const night = require("./night-polls-look");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/night-polls");
const PARTS = opt("parts", "call,poll,game,nobody").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const NAME = opt("name", "after");
const EP = 9;
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more !== "" && !yes ? `  (${String(more).slice(0, 700)})` : ""}`));

(async () => {
  let b = null;
  try {
    const w = await night.up({ n: 5, episode: EP, minutes: 90, into: 2 * 1440 });
    const { pool } = night;
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
    const [me, rose, mo, kim, dev] = w.users;
    const set = (u, f) => pool.query(`UPDATE show_follows SET ${Object.keys(f).map((k, i) => `${k} = $${i + 3}`).join(", ")} WHERE user_id = $1 AND season_id = $2`, [u.id, w.season, ...Object.values(f)]);
    await set(mo, { seen_through: EP - 3 });
    await set(kim, { following: false });
    await set(dev, { private: true });
    /** Who has a notice whose key starts so, and what it says. */
    const told = async (key) => Object.fromEntries((await pool.query("SELECT u.name, n.title, n.body FROM notifications n JOIN \"user\" u ON u.id = n.user_id WHERE n.season_id = $1 AND n.key LIKE $2 ORDER BY u.name", [w.season, `${key}%`])).rows.map((r) => [r.name, `${r.title} / ${r.body}`]));
    b = await open({ user: me.username, pass: night.PASS, width: W, height: H });
    const p = b.page;
    p.setDefaultTimeout(30_000);
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}-${NAME}.png`) }).then(() => console.log(`      ${name}-${NAME}.png`));
    const make = async () => {
      await p.goto(`${BASE}/show/${w.season}/tonight?page=watch&ep=${EP}`, { waitUntil: "load", timeout: 180_000 });
      const start = p.locator("[data-start=stream]").or(p.getByRole("button", { name: /^Carry on/ })).first();
      await start.or(p.locator("[data-watch-say]")).first().waitFor({ timeout: 90_000 });
      if (await start.count()) await start.click();
      await p.locator("[data-here-open]").waitFor();
      await b.quiet();
      await p.locator("[data-call-game]").last().click();
      await p.getByRole("button", { name: /^Your own/ }).first().click();
      await p.locator("[data-call-question]").fill("Does anybody cry tonight?");
      await p.locator('[data-call-setup] [data-call-answer="Yes"]').click();
      await p.locator("[data-call-foot-setup]").getByRole("button", { name: "Start it" }).click();
      const plate = p.locator("[data-toast=done]");
      await p.waitForFunction(() => /^Made/.test(document.querySelector("[data-toast]")?.innerText ?? ""));
      const words = (await plate.innerText()).replace(/\s*\n\s*/g, " | ");
      await p.waitForTimeout(700);
      return words;
    };

    if (PARTS.includes("call")) {
      const words = await make();
      await shot("tell-2-made");
      ok(/^Made\. Tells Rose in 10 seconds \| Undo$/.test(words), "a call made: it says who's told, by name, and only who can be named", words);
      const undo = await p.locator("[data-toast] button").evaluate((el) => getComputedStyle(el).backgroundColor);
      const light = Math.max(...(undo.match(/[\d.]+/g) ?? [255]).slice(0, 3).map(Number));
      ok(/(,|\/)\s*0?\.\d+\)$/.test(undo) || light < 120, "Undo isn't a white block", undo);
      ok(!Object.keys(await told("show-call:")).length, "nobody's told while it can be undone");
      await p.waitForTimeout(12_500);
      const t = await told("show-call:");
      ok(Object.keys(t).join() === "Dev,Rose", "then those who follow it and are up to it: not who's behind, not who doesn't follow it", JSON.stringify(t));
    }
    if (PARTS.includes("nobody")) {
      await pool.query("DELETE FROM notifications WHERE season_id = $1", [w.season]);
      await pool.query("UPDATE show_follows SET following = false WHERE season_id = $1 AND user_id <> $2", [w.season, me.id]);
      const words = await make();
      await shot("tell-3-nobody");
      ok(/^Made \| Undo$/.test(words), "nobody else follows it: nothing's said about telling", words);
      await p.waitForTimeout(12_500);
      ok(!Object.keys(await told("show-call:")).length, "and nobody's told", JSON.stringify(await told("show-call:")));
      await pool.query("UPDATE show_follows SET following = true WHERE season_id = $1 AND user_id <> $2 AND user_id <> $3", [w.season, me.id, kim.id]);
    }
    // The next two are about the episode after: they've seen this one.
    if (PARTS.includes("poll") || PARTS.includes("game")) for (const u of [me, rose, dev]) await set(u, { seen_through: EP });
    if (PARTS.includes("poll")) {
      const r = await p.request.post(`${BASE}/api/seasons/${w.season}/polls?couch=${w.couch}`, { data: { question: "ZT who has had the best night?", options: ["One", "Two"], cast: false } });
      if (!r.ok()) console.log("      no poll to be had here:", (await r.text()).slice(0, 160));
      else {
        await p.waitForTimeout(2500);
        const t = await told("poll:");
        ok(!("Kim" in t) && !("Mo" in t) && "Rose" in t, "a poll: those who follow it and are up to it", JSON.stringify(t));
      }
    }
    if (PARTS.includes("game")) {
      const { rows } = await pool.query("SELECT 1 FROM leagues WHERE couch_id = $1", [w.couch]);
      ok(!rows.length, "no game on it yet");
      const opts = await (await p.request.get(`${BASE}/api/seasons/${w.season}/start?couch=${w.couch}`)).json();
      const key = (opts.choices ?? opts.games ?? []).find((c) => !c.blocked)?.key;
      const r = await p.request.post(`${BASE}/api/seasons/${w.season}/start?couch=${w.couch}`, { data: { game: key, from: EP + 1 } });
      if (!r.ok()) ok(false, "a game to start", `${key} ${(await r.text()).slice(0, 300)}`);
      else {
        await p.waitForTimeout(3000);
        const t = await told("started:");
        ok(Object.keys(t).join() === "Dev,Mo,Rose", "a game started: whoever follows the show, and not Kim", JSON.stringify(t));
        ok(/Episode/.test(t.Rose ?? "") && !/Episode/.test(t.Mo ?? "Episode"), "Rose hears which episode it starts from; Mo, who's behind it, doesn't", JSON.stringify(t));
      }
    }
    ok(!b.errors.length, "no page errors", b.errors.slice(0, 3).join(" | "));
  } catch (e) {
    bad++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
    await b?.page.screenshot({ path: path.join(OUT, `stopped-${NAME}.png`) }).catch(() => {});
  }
  await b?.close();
  if (!args.includes("--keep")) await night.down();
  await night.pool.end();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
