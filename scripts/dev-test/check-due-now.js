// Dev-only check of two things that waited on people nobody had told (lane 7 part 19):
//   twist   the top scorer's twist to choose is a move of theirs (Home, Tonight's strip, the Games tab's card), opens in a sheet over the
//           screen they're on, and is gone once chosen; nobody else has it, nor its chooser while they're behind the episode that made it
//           theirs (action-items.js twistItems, new/show/twist-sheet.tsx)
//   draft   a draft whose set time has come tells its people as the first of them looks, once (league-read.ts, draft-pushes.js): whoever is
//           up has their turn, the rest that it started and when they pick
//
// Needs the world and the app at BASE:
//   node scripts/dev-test/game-types-world.js up --state=mid --real --pairwise --twist
//   BASE=http://localhost:3027 node scripts/dev-test/check-due-now.js [--only=twist|draft] [--out=.ui-atlas/stories/game-types/check-due-now]
// zt people only: it chooses W14b's twist and makes one game of its own (zt-nd-timed), taken away at the end. Frames are private.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const nf = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));
const OUT = arg("out", path.join(".ui-atlas", "stories", "game-types", "check-due-now"));
const only = arg("only", null);
const as = (who) => ({ user: `zt_nd_${who}`, pass: "zt-pass-12345" });

let failed = 0;
const ok = (yes, say) => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${say}`);
};

async function twist(pool) {
  const id = W.leagues.W14b;
  const twists = async (who) => ((await (await api(as(who))).call("GET", "/api/me/home")).body.moves ?? []).filter((m) => m.leagueId === id && m.kind === "twist");
  const has = {};
  for (const who of ["alex", "riley", "jordan"]) has[who] = await twists(who);
  const mine = Object.keys(has).filter((w) => has[w].length);
  ok(mine.length === 1, `one of them has it to choose: ${mine.join(", ") || "nobody"} (${has[mine[0]]?.[0]?.detail ?? ""})`);
  const who = mine[0];
  if (!who) return;
  // Behind the episode that made it theirs, nothing says so.
  const user = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [`zt_nd_${who}`])).rows[0].id;
  const back = async (n) => {
    await pool.query("UPDATE show_follows SET seen_through = $1 WHERE user_id = $2 AND season_id = $3", [n, user, W.seasonId]);
    await pool.query("UPDATE league_memberships SET results_seen_through = $1 WHERE user_id = $2 AND league_id = $3", [n, user, id]);
  };
  await back(W.through - 1);
  ok((await twists(who)).length === 0, "behind the episode, they aren't told they scored most in it");
  await back(W.through);
  const b = await open({ ...as(who), width: 390, height: 844 });
  const p = b.page;
  const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
  await p.goto(`${BASE}/show/${W.seasonId}/tonight`, { waitUntil: "load" });
  await p.locator("[data-strip]").first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1500);
  await shot("twist-1-tonight");
  await p.goto(`${BASE}/show/${W.seasonId}/games`, { waitUntil: "load" });
  // What's due is over the tab, whatever kind of move it is: where it isn't the first, the plate says what comes after it.
  const plate = p.locator("[data-strip]").first();
  await plate.waitFor({ timeout: 30000 }).catch(() => {});
  ok(/twist/i.test(await plate.innerText().catch(() => "")), `the Games tab's plate has it: ${(await plate.innerText().catch(() => "")).replace(/\s+/g, " ")}`);
  await shot("twist-2-plate");
  for (let i = 0; i < 6 && !(await p.locator("[data-twist-option]").count()); i++) {
    await require("./show-tab").due(p).click({ timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1500);
    if (await p.locator("[data-twist-option]").count()) break;
    // (Another move first in the run: past it.)
    await p.keyboard.press("Escape");
    await p.goto(`${BASE}/show/${W.seasonId}/game/${id}`, { waitUntil: "load" });
    await p.locator("[data-game-move=twist], [data-twist-option]").first().waitFor({ timeout: 20000 }).catch(() => {});
  }
  const chooser = p.locator("[data-twist-option]").first();
  ok((await chooser.count()) === 1, "and it opens to be chosen");
  await shot("twist-3-open");
  await chooser.click();
  await shot("twist-4-picked");
  await p.locator("[data-twist-save]").first().click();
  await p.locator('[data-twist-state="chosen"], [data-twist-later="mine"]').first().waitFor({ timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  await p.waitForTimeout(1500);
  await shot("twist-5-after");
  ok((await row.count()) === 0, "and the card asks no more");
  ok((await twists(who)).length === 0, "nor Home");
  await b.close();
}

async function draft(pool, own) {
  const people = ["alex", "riley", "jordan", "sam"];
  const [id] = await nf.moreGames(pool, [{ slug: "zt-nd-timed", name: "Timed Draft", type: "active-roster", players: people, commissioner: "alex" }]);
  try {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
    const s = S.migrateLeagueState(rows[0].state);
    s.castaways.forEach((c) => ((c.ownerIds = []), (c.acquiredVia = null)));
    s.draftOrder = ["riley", "jordan", "sam", "alex"].map((n) => s.players.find((p) => p.name.toLowerCase() === n).id);
    Object.assign(s, { draftPicksMade: 0, draftLog: [], draftForceStarted: false });
    delete s.draftStartedAt;
    s.blindDraft = { lockedPlayerIds: [], revealedAt: null };
    s.settings.ownershipMode = own;
    if (s.settings.game) s.settings.game = undefined;
    s.settings.draftScheduledAt = new Date(Date.now() - 60000).toISOString();
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(s)]);
    ok(S.DraftLogic.openDue(s), `${own}: its time has come and nobody has opened it`);
    const look = async (who) => (await api(as(who))).call("GET", `/api/seasons/${W.seasonId}/draft?couch=${W.couchId}`);
    const told = async () => (await pool.query(`SELECT u.username, n.title, n.body FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE n.key IN ($1, $2) ORDER BY u.username`, [`dopen:${id}`, `dturn:${id}:1`])).rows;
    ok((await told()).length === 0, "nobody has been told");
    await look("sam");
    // (Sent after the read has answered, one person at a time.)
    for (let i = 0; i < 20 && (await told()).length < 4; i++) await new Promise((r) => setTimeout(r, 500));
    const heard = await told();
    for (const h of heard) console.log(`       ${h.username}: ${h.title} / ${h.body}`);
    ok(heard.length === 4, "one of them looks after its time, and all four hear");
    ok(own === "shared" ? heard.every((h) => h.title === "Timed Draft: the draft is open") : heard.find((h) => h.username === "zt_nd_riley")?.title === "Your turn in the draft", own === "shared" ? "each has picks to make in secret" : "whoever is up has their turn");
    await look("alex");
    await new Promise((r) => setTimeout(r, 1500));
    ok((await told()).length === 4, "once");
  } finally {
    await pool.query("DELETE FROM notifications WHERE key LIKE $1 OR key LIKE $2", [`dopen:${id}%`, `dturn:${id}%`]);
    await pool.query("DELETE FROM leagues WHERE id = $1", [id]);
  }
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL)) throw new Error("a local database only");
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (only !== "draft") await twist(pool);
  if (only !== "twist") for (const own of ["exclusive", "shared"]) await draft(pool, own);
  await pool.end();
  console.log(failed ? `${failed} failed` : "all ok");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
