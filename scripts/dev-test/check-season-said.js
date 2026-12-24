// Dev-only check of two things the user saw when someone joined a couch's games late (2026-12-15):
//   - Season predictions opened on Tonight and on the game's Answers tab: answers read as people and words (never as stored), a long
//     question stays inside its card, a question still to settle says so (never "Nobody saw it coming"), and someone who answered
//     nothing is said once.
//   - The chat said "Andrew and Andrew revealed Ep 12" of one person in two games; it says nothing of who revealed what now.
// Needs the lane's dev server (BASE) and a --live glance world of the `season` game (Morgan answered nothing there):
//   node scripts/dev-test/glance-world.js --games=season --episodes=8 --live --dress=real --out=.ui-atlas/glance/world-season.json
//   node scripts/dev-test/glance-world.js --games=season --state=over --live --dress=real --out=.ui-atlas/glance/world-season-over.json
//   node scripts/dev-test/check-season-said.js --world=<file> --out=<shots dir> [--width=390] [--settled]
// --settled: the world is the finished season's. It adds the couch's own over/under (the runtime has no adapter for one) and Riley's
// doubled reveal lines to that world's own zt-gb- rows, which glance-world.js's `down <key>` removes. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-season-said runs against a local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WIDTH = Number(opt("width", 390)), OUT = path.resolve(opt("out", ".ui-atlas/season-said")), SETTLED = args.includes("--settled");
const file = opt("world", ".ui-atlas/glance/world-season.json");
const w = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
const ASK = "Final Tribal Council votes the winner receives: over or under 5.5?";
let bad = 0;
const ok = (c, what, more = "") => { if (!c) bad++; console.log(`${c ? "PASS" : "FAIL"} ${what}${c ? "" : ` ${more}`}`); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const db = new Pool({ connectionString: DB });
  const league = w.live.leagues.season, last = w.episodes;
  const { rows: [l] } = await db.query("SELECT state, name FROM leagues WHERE id = $1", [league]);
  if (!String(l.state.settings.showId).startsWith("zt-gb-")) throw new Error("not a zt-gb- world");
  if (!l.state.settings.questions.some((q) => q.id === "votes")) {
    l.state.settings.questions.push({ id: "votes", ask: ASK, answer: "overUnder", line: 5.5, points: 1, asked: "once", closes: "start", own: true, settle: { by: "couch" } });
    await db.query("UPDATE leagues SET state = $2 WHERE id = $1", [league, l.state]);
    for (const [p, a] of [["conor", "over"], ["riley", "under"], ["jordan", "over"]])
      await db.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1,$2,'votes',0,$3) ON CONFLICT DO NOTHING", [league, p, JSON.stringify(a)]);
  }
  const { rows: [r] } = await db.query(`SELECT id, name FROM "user" WHERE username = $1 OR name = $1`, [w.live.users.riley]);
  await db.query("DELETE FROM chat_messages WHERE league_id = $1 AND type = 'reveal' AND user_id = $2", [league, r.id]);
  for (const [t, ago] of [[`Riley revealed episode ${last - 1}`, 3], [`Riley revealed episode ${last}`, 2], [`Riley revealed episode ${last}`, 1]])
    await db.query("INSERT INTO chat_messages (league_id, user_id, author_name, type, text, created_at) VALUES ($1,$2,'Riley','reveal',$3, now() - $4 * interval '1 minute')", [league, r.id, t, ago]);
  await db.end();

  const { page, errors, close, BASE } = await open({ user: w.live.users.conor, pass: "zt-pass-12345", width: WIDTH });
  const look = async (box, name) => {
    await box.waitFor({ timeout: 60000 });
    await page.waitForTimeout(1500);
    const text = (await box.innerText()).replace(/\s+/g, " ");
    ok(!/\["|show-participant|\[object|\b(over|under)\b(?! or| 5|:)/.test(text.replace(new RegExp(ASK, "ig"), "")), `${name}: answers in words`, text);
    ok(/over or under 5\.5/i.test(text) && /Over 5\.5/.test(text), `${name}: the long question and its answers show`, text);
    // The calls' own board (questions.tsx CallsBoard): a call a section, everyone under it once, what it paid once it's settled.
    if (!SETTLED) ok(!/saw it coming|To settle/.test(text) && !/\+\d/.test(text), `${name}: nothing settled yet, nothing paid`, text);
    else ok(/\+\d/.test(text), `${name}: what a call paid`, text);
    const calls = await box.locator("[data-calls]").count();
    ok(calls >= 2 && (text.match(/Morgan/g) ?? []).length === calls && (text.match(/No call/g) ?? []).length >= calls, `${name}: Morgan's blank said once a call`, text);
    const over = await box.evaluate((el) => { const R = el.getBoundingClientRect().right + 0.5; return [...el.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > R + 8).map((x) => x.textContent.slice(0, 40)); });
    ok(!over.length, `${name}: nothing past the card's edge`, over.join(" | "));
    await box.screenshot({ path: path.join(OUT, `${name}-${WIDTH}${SETTLED ? "-settled" : ""}.png`) });
  };
  await page.goto(`${BASE}/show/${w.live.seasonId}/games`);
  await page.locator("[data-games-season]").waitFor({ timeout: 90000 }).catch(() => {});
  if (await page.locator("[data-games-fold]").count()) await page.locator("[data-games-fold]").click();
  const row = page.locator(`[data-glance-row="${league}"]`);
  await row.waitFor({ timeout: 90000 }).catch(() => {});
  if (await row.count()) {
    // The card says whom each picked to win and the most they can still get (lane 7 part 16); the answers whole are the game's page's.
    await row.locator("[data-board-toggle]").click();
    await row.locator("[data-board-standing]").first().waitFor({ timeout: 60000 });
    ok(/to win|points/i.test(await row.innerText()), "Games: the opened card is a row a person", (await row.innerText()).slice(0, 300));
  } else ok(false, "Games has the game's card", (await page.locator("body").innerText()).slice(0, 400));
  await page.goto(`${BASE}/show/${w.live.seasonId}/game/${league}?tab=answers`);
  await page.locator("[data-calls-board]").first().waitFor({ timeout: 60000 });
  await look(page.locator("[data-results]").first(), "answers");
  // Who's revealed what isn't in the chat any more (docs/PLAN-talk.md slice 4): Tonight says who has.
  await page.goto(`${BASE}/show/${w.live.seasonId}/chat`);
  await page.locator("[data-one-chat] [data-chat-all]").waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  ok(!/revealed/i.test(await page.locator("[data-one-chat]").innerText()), "chat: no line of who revealed what");
  await page.screenshot({ path: path.join(OUT, `chat-${WIDTH}${SETTLED ? "-settled" : ""}.png`) });
  ok(!errors.length, "no page errors", errors.join("\n"));
  await close();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
