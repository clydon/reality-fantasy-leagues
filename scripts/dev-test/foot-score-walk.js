// Dev-only: scoring from the foot of a show's watch along (src/new/watch/score.tsx), walked by three people on one couch, and what it leaves behind it (watch-where-look.js looks at each of its screens):
//
//   once          two taps quickly on one answer: one result
//   the same      two of them score the same thing, one after the other and at the same moment: one result each time, two people behind it, and it's worth the once to both
//   taken back    Undo takes back that one and nothing else, the other's word of it stays, and both gone it's nobody's
//   behind        somebody twenty minutes behind is never sent it, nor told there's anything, till they're there; then it's there
//   the official  Episode 6's results come in, on a night that was scored at the foot (rightly, twice, wrongly) and on the same night with nobody touching it: every game's every total is the same
//
//   BASE=http://localhost:3079 node scripts/dev-test/foot-score-walk.js [--width=412] [--height=760] [--out=<dir>]
//
// Needs the app on BASE on the same local database as AUTH_DATABASE_URL here; night-fixture.js's zt_nd_ couch, made twice and taken away. About four minutes. Exit 1 with what was wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const night = require("./night-fixture");
const NF = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");
const SL = require("../../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const [W, H, OUT] = [Number(arg("width", "412")), Number(arg("height", "760")), arg("out")];
const EP = 6, MIN = 60_000, GONE = "Cristian Chavez";
let failed = 0;
const is = (ok, what, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === "" ? "" : `  (${(typeof more === "string" ? more : JSON.stringify(more)).slice(0, 700)})`}`);
  return ok;
};

/** Episode 6's results, as the desk takes them in: who went, and something two others did. */
async function official(pool, fx, others) {
  await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge) VALUES ($1, $2, 'elimination', $3, 'Voted Out', '', 'accepted', true, now(), false)", [fx.seasonId, EP, GONE]);
  for (const [who, type] of others) await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge) VALUES ($1, $2, 'event', $3, '', $4, 'accepted', true, now(), false)", [fx.seasonId, EP, who, type]);
  await jiti("../../src/lib/server/season-decisions.ts").syncSeasonLeagues(fx.seasonId, null);
}
/** What the app says of a game, less what's only this couch's: its ids, when, and who hasn't seen the episode yet (they'd put it on, the one night, and not the other). */
const plain = ({ waiting: _, ...g }, fx) => Object.entries(fx.users).reduce((t, [who, id]) => t.replaceAll(id, who), JSON.stringify(g)).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "id").replace(/\b(ep|ct)_[a-z0-9]+\b/g, "$1").replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "then").replace(/"(version|updatedAt|v)":("[^"]*"|\d+)/g, '"$1":0');
/** Every game's every total, by name: from what it has kept, and as the app tells each of them once they've seen it. */
async function totals(pool, fx, people) {
  const out = {};
  const { rows } = await pool.query("SELECT name, state FROM leagues WHERE id = ANY($1::uuid[]) ORDER BY name", [Object.values(fx.leagues)]);
  for (const { name, state } of rows) {
    out[name] = Object.fromEntries(SL.computeScores(state).map((s) => [s.name, s.total]));
    const ep = state.episodes.find((e) => e.number === EP), by = (id) => state.castaways.find((c) => c.id === id)?.name;
    out[`${name}: what happened`] = [...(ep?.events ?? []).map((e) => `${by(e.castawayId)} ${e.method}`), ...(ep?.scoringEvents ?? []).map((e) => `${by(e.castawayId)} ${e.type}`)].sort();
  }
  for (const who of people) {
    const as = await api({ user: NF.username(who), pass: NF.PASSWORD });
    const r = await as.call("POST", `/api/seasons/${fx.seasonId}/reveal`, { episode: EP, couch: fx.couchId });
    if (r.status !== 200) throw new Error(`${who} couldn't see how it went: ${r.status} ${JSON.stringify(r.body)}`);
    const { body } = await as.call("GET", `/api/seasons/${fx.seasonId}/games?couch=${fx.couchId}`);
    for (const g of body.games.filter((x) => x.name in out)) out[`${who}: ${g.name}`] = plain(g, fx);
  }
  return out;
}

async function main() {
  const url = process.env.AUTH_DATABASE_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("a local database only");
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: url });
  const up = async () => {
    const fx = await night.up(pool, { phase: "aired", moves: "set" });
    await pool.query("UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'");
    await ensureSeasonRulebook(pool, fx.seasonId);
    await pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
    // (sam's the one behind: on this episode too, and only into it.)
    await pool.query("UPDATE show_follows SET seen_through = 5 WHERE season_id = $1 AND user_id = $2", [fx.seasonId, fx.users.sam]);
    await pool.query("UPDATE league_memberships SET results_seen_through = 5 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [fx.users.sam, Object.values(fx.leagues)]);
    return fx;
  };
  const open1 = [];
  try {
    const fx = await up();
    const person = async (who, min) => {
      const b = await open({ user: NF.username(who), pass: NF.PASSWORD, width: W, height: H, headers: { "x-gys-gifs": "off" } });
      open1.push(b);
      const p = b.page;
      p.on("pageerror", (e) => is(false, `${who}: no page errors`, (e.stack ?? e.message).slice(0, 600)));
      // All of what this phone's told.
      const heard = [];
      p.on("response", (r) => /\/api\//.test(r.url()) && !/\/score-it/.test(r.url()) && r.text().then((t) => heard.push({ url: r.url(), t }), () => {}));
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.evaluate(([sid, n, at]) => {
        localStorage.setItem(`gys-watch:${sid}:${n}`, JSON.stringify({ at, savedAt: Date.now(), mode: "stream", clock: { at, since: Date.now() }, spot: { told: at, taps: [], back: 0, soon: 0, slowed: 0, still: 0 }, runtimeMs: 66 * 60_000, told: true }));
        localStorage.setItem(`gys-watch-ads:${sid}`, JSON.stringify({ copy: "stream", lengths: { [n]: 66 * 60_000 }, counts: false }));
      }, [fx.seasonId, EP, min * MIN]);
      const go = `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${EP}`;
      await p.goto(go, { waitUntil: "load", timeout: 120_000 }).catch(() => p.goto(go, { waitUntil: "load", timeout: 120_000 }));
      const seen = (sel) => p.locator(sel).filter({ visible: true });
      await seen("[data-cast] [data-pick]").first().waitFor({ timeout: 90_000 });
      await p.waitForTimeout(1500);
      return {
        p, seen, heard, who,
        tap: async (sel, ms = 600) => { await seen(sel).first().click({ timeout: 10_000 }); await p.waitForTimeout(ms); },
        says: (sel) => seen(sel).first().innerText().then((t) => t.replace(/\s+/g, " ").trim(), () => "(nothing)"),
        shot: (name) => OUT && p.screenshot({ path: path.join(OUT, `${name}-${W}.png`) }),
        /** The points under a face tonight. */
        worth: (name) => seen(`[data-cast] [data-pick="${name}"]`).first().innerText().then((t) => Number((t.match(/[+−-]\d+(\.\d)?/)?.[0] ?? "0").replace("−", "-"))),
      };
    };
    /** What stands of the episode's: each result, and who's behind it. */
    const stands = () => pool.query(
      `SELECT r.id, r.entry, r.people, array_agg(u.username ORDER BY u.username) AS by FROM live_results r JOIN live_result_taps t ON t.result_id = r.id AND t.taken_back_at IS NULL JOIN "user" u ON u.id = t.user_id
        WHERE r.season_id = $1 AND r.episode = $2 GROUP BY r.id ORDER BY r.created_at`, [fx.seasonId, EP]).then((x) => x.rows.map((r) => ({ ...r, by: r.by.map((u) => u.replace("zt_nd_", "")) })));
    const [jordan, riley, sam] = [await person("jordan", 24), await person("riley", 24.2), await person("sam", 4)];
    const names = await jordan.p.locator("[data-cast] [data-pick]").evaluateAll((l) => l.map((e) => e.dataset.pick));
    const [A, B, C] = names.filter((x) => x !== GONE);
    const card = (who, name) => who.tap(`[data-cast] [data-pick="${name}"]`, 800);
    const first = "[data-score-card] [data-moment]:not([data-moment^=tribalCouncil])";
    await jordan.shot("foot-nobody");

    // ---- once ----
    await card(jordan, A);
    await jordan.shot("foot-card");
    const entry = await jordan.seen(first).first().getAttribute("data-moment");
    await jordan.seen(first).first().dblclick({ timeout: 10_000 }).catch(() => {});
    await jordan.seen("[data-scored] [data-undo]").waitFor({ timeout: 15_000 });
    await jordan.p.waitForTimeout(1500);
    let now = await stands();
    is(now.length === 1 && now[0].by.join() === "jordan" && now[0].entry === entry, `two taps quickly on one answer: one result (${now.length})`, now);
    const worth = await jordan.worth(A);
    is(worth !== 0, `and it's under their face: ${worth}`);
    await jordan.shot("foot-scored");

    // ---- the same, one after the other ----
    await riley.seen("[data-told]").first().waitFor({ timeout: 40_000 }).catch(() => {});
    is((await riley.seen("[data-told]").count()) === 1, "a friend has it as jordan's word, with Me too", await riley.says("[data-talk]"));
    const before = await riley.worth(A);
    is(before === 0, `and nothing of theirs has moved for it till they say so (${before})`);
    await riley.shot("foot-friend-first");
    await riley.tap("[data-told] [data-too]", 2500);
    now = await stands();
    is(now.length === 1 && now[0].by.join() === "jordan,riley", "Me too: still one result, two of them behind it", now);
    is((await riley.worth(A)) === worth && (await jordan.worth(A)) === worth, `worth the once to both (${await riley.worth(A)}, ${await jordan.worth(A)})`);
    await riley.shot("foot-friend-too");

    // ---- the same, at the same moment ----
    await Promise.all([card(jordan, B), card(riley, B)]);
    const both = await jordan.seen(first).evaluateAll((l) => l.map((e) => e.dataset.moment)), theirs = await riley.seen(first).evaluateAll((l) => l.map((e) => e.dataset.moment));
    const same = both.find((m) => m !== entry && theirs.includes(m));
    await Promise.all([jordan, riley].map((x) => x.seen(`[data-score-card] [data-moment="${same}"]`).first().click({ timeout: 10_000 })));
    await jordan.p.waitForTimeout(4000);
    now = await stands();
    is(now.length === 2 && now[1].by.join() === "jordan,riley", "both of them at the same moment: one more result, two behind it", now);
    await jordan.p.waitForTimeout(6000);
    const two = [await jordan.worth(B), await riley.worth(B)];
    is(two[0] === two[1] && two[0] !== 0, `and worth the once to both (${two.join(", ")})`);

    // ---- behind ----
    await sam.p.waitForTimeout(12_000);
    const told = sam.heard.filter(({ t }) => now.some((r) => t.includes(r.id)));
    is(sam.heard.length > 3 && !told.length, `somebody twenty minutes behind is sent none of it, in ${sam.heard.length} answers`, told.map((x) => x.url));
    is(!(await sam.seen("[data-told], [data-chat-result]").count()) && (await sam.worth(A)) === 0 && (await sam.worth(B)) === 0, "and has nothing of it on the page, nor that there is any", await sam.says("[data-talk]"));
    await sam.shot("foot-behind");

    // ---- taken back ----
    const undid = await jordan.says("[data-scored]:has([data-undo])");
    await jordan.tap("[data-scored] [data-undo]", 2500);
    now = await stands();
    is(now.length === 2 && now[1].by.join() === "riley" && now[0].by.join() === "jordan,riley", `Undo takes back jordan's of that one (${undid}), and nothing else`, now);
    await jordan.shot("foot-undone");
    await riley.tap("[data-scored] [data-undo]", 2500);
    now = await stands();
    is(now.length === 1 && now[0].by.join() === "jordan,riley", "riley's too, and it's nobody's; the first still stands for both", now);
    await jordan.p.waitForTimeout(8000);
    is((await jordan.worth(B)) === 0 && (await riley.worth(B)) === 0 && (await jordan.worth(A)) === worth, "under their faces as well", [await jordan.worth(B), await riley.worth(B), await jordan.worth(A)]);

    // ---- behind, and then there ----
    await sam.p.evaluate(([sid, n, at]) => {
      const k = `gys-watch:${sid}:${n}`, v = JSON.parse(localStorage.getItem(k));
      localStorage.setItem(k, JSON.stringify({ ...v, at, savedAt: Date.now(), clock: { at, since: Date.now() }, spot: { told: at, taps: [], back: 0, soon: 0, slowed: 0, still: 0 } }));
    }, [fx.seasonId, EP, 27 * MIN]);
    await sam.p.goto(`${BASE}/offline.html`).catch(() => {});
    await sam.p.evaluate(([sid, n, at]) => localStorage.setItem(`gys-watch:${sid}:${n}`, JSON.stringify({ at, savedAt: Date.now(), mode: "stream", clock: { at, since: Date.now() }, spot: { told: at, taps: [], back: 0, soon: 0, slowed: 0, still: 0 }, runtimeMs: 66 * 60_000, told: true })), [fx.seasonId, EP, 27 * MIN]);
    await sam.p.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${EP}`, { waitUntil: "load", timeout: 120_000 });
    await sam.seen("[data-told]").first().waitFor({ timeout: 60_000 }).catch(() => {});
    is((await sam.seen("[data-told]").count()) === 1, "27 minutes in, it's there, as their word", await sam.says("[data-talk]"));

    // ---- something wrong, too ----
    // Somebody who stays is scored as gone, and it's left so.
    await card(jordan, C);
    const out = jordan.seen("[data-score-card] [data-moment^=tribalCouncil]");
    if (!(await out.count()) && (await jordan.seen("[data-score-card] [data-more]").count())) await jordan.tap("[data-score-card] [data-more]", 600);
    if (await out.count()) { await out.first().click(); await jordan.p.waitForTimeout(3000); }
    else { await jordan.seen(first).first().click(); await jordan.p.waitForTimeout(1500); if (await jordan.seen("[data-read-add]").count()) await jordan.tap("[data-read-add]", 2000); }
    now = await stands();
    is(now.length === 2, `and something that never happened is left standing (${now[1]?.entry})`, now);

    // ---- the official results ----
    for (const b of open1.splice(0)) await b.close();
    const kinds = await pool.query("SELECT DISTINCT event_type FROM season_decisions WHERE season_id = $1 AND kind = 'event' ORDER BY 1 LIMIT 2", [fx.seasonId]).then((x) => x.rows.map((r) => r.event_type));
    const others = kinds.map((k, i) => [[A, B][i], k]);
    await official(pool, fx, others);
    const scored = await totals(pool, fx, ["alex", "riley", "jordan", "sam"]);
    const fx2 = await up();
    await official(pool, fx2, others);
    const quiet = await totals(pool, fx2, ["alex", "riley", "jordan", "sam"]);
    const keys = Object.keys(quiet), off = keys.filter((k) => JSON.stringify(quiet[k]) !== JSON.stringify(scored[k]));
    const games = keys.filter((k) => !/: /.test(k)), count = games.reduce((n, k) => n + Object.keys(quiet[k]).length, 0);
    /** Where two first differ. */
    const where = (a, b) => { const [x, y] = [a, b].map((v) => (typeof v === "string" ? v : JSON.stringify(v))); let i = 0; while (i < x.length && x[i] === y[i]) i++; return [x.slice(Math.max(0, i - 60), i + 80), y.slice(Math.max(0, i - 60), i + 80)]; };
    is(games.length >= 3 && keys.length >= 15 && !off.length, `the official results in: ${count} totals in ${games.length} games, what happened in each, and each game as the app tells it to four of them: all the same as on the same night with nobody touching it`, off.length ? off.map((k) => [k, ...where(quiet[k], scored[k])]) : keys);
    for (const k of games) console.log(`      ${k}: ${Object.entries(quiet[k]).map(([n, v]) => `${n} ${v}`).join(", ")}; ${quiet[`${k}: what happened`].length} things that happened`);
  } finally {
    for (const b of open1) await b.close().catch(() => {});
    await night.down(pool);
    await pool.end();
  }
  console.log(failed ? `${failed} wrong` : "ALL RIGHT");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
