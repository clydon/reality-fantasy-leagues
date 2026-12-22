// Dev-only check of the calls that come up by themselves in the live view (src/new/sports/call-prompt.tsx; what and when:
// src/lib/sports/call-prompt.ts), on sport-live-fixture's replayed 49ers game at --width (390): alex, made a site admin for the check,
//   asked      the plate over the top of the chat at a break, one question, its answers, clear of the field and the score
//   answered   a tap makes the call with the answer in it (and two computer players when nobody else is watching), Undo on the toast,
//              then its line in the chat and its card in the top, in the Calls
//   ignored    it leaves by itself after 20 seconds and doesn't come back, nor after a reload
//   behind     on a clock behind live, the same question at that moment, answered as of it
//   the switch Calls during the game, in the chat's filter: off, nothing's asked
//   the gate   riley, no admin: no plate, no switch; and alex viewing as a player
//
//   node scripts/dev-test/check-call-prompts.js [--width=390] [--out=<dir for screenshots>] [--keep]
// Needs the dev server (BASE) running this checkout and the local database. Rows: the fixture's football/zt-live league and
// new-fixture's zt_nd_ people only; live.down removes them (--keep leaves them).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", null);
const KEEP = args.includes("--keep");
const BASE = process.env.BASE || "http://localhost:3000";

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};

async function as(who, w) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  return b;
}

async function goLive(p, w) {
  await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}&go=live`, { waitUntil: "load" });
  const ready = p.locator("[data-sport-chat-send]");
  const pick = p.locator('[data-watch-other="live"]');
  // The view opens as a game to come until its first read says it's on.
  await ready.or(pick).first().waitFor({ timeout: 60000 });
  await pick.waitFor({ timeout: 6000 }).catch(() => {});
  if (await pick.count()) {
    await pick.click();
    // Sports scores held (the default): it asks before showing one.
    await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
  }
  await ready.waitFor({ timeout: 20000 });
  await p.waitForTimeout(2500);
}

const PLATE = "[data-call-prompt]";
const box = (p, sel) => p.locator(sel).first().boundingBox();

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const w = await live.up(pool, { into: 20, speed: 1 });
  w.replay.pause();
  const browsers = [];
  try {
    console.log(`[call-prompts] at ${W}`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE username = $1`, [fixture.username("alex")]);
    // Where the game would ask, from what the phone reads.
    const reader = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    const read = (await reader.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
    const s = require("../../tests/fixtures/espn/nfl-401872958.json");
    const plays = sportOf("football/nfl").timeline(s);
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const plan = promptsOf({ league: "football/nfl", plays, sides, total: read?.line?.total ?? s.pickcenter?.[0]?.overUnder ?? null, projections: read?.players ?? [], people: Object.values(sportOf("football/nfl").readBox(s).people), injuries: [], calls: [] });
    console.log(plan.map((x) => `        ${new Date(x.at).toISOString().slice(11, 19)} ${x.text}`).join("\n"));
    const a = await as("alex", w);
    browsers.push(a);
    const p = a.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    const upTo = async (x, on = p) => {
      w.replay.set(x.at - 15_000);
      await on.waitForTimeout(8000);
      w.replay.set(x.at + 1000);
      return on.locator(PLATE).waitFor({ timeout: 15000 }).then(() => true, () => false);
    };
    w.replay.set(plan[0].at - 60_000);
    await goLive(p, w);
    ok((await p.locator(PLATE).count()) === 0, "nothing's asked between breaks");

    // Asked, and answered.
    ok(await upTo(plan[0]), "asked at the break", await p.locator(PLATE).getAttribute("aria-label").catch(() => ""));
    await p.waitForTimeout(600);
    await shoot("1-asked");
    if (!(await p.locator(PLATE).count())) throw new Error(`no plate: ${await p.locator("[data-sport-where]").textContent()}, admin's switch ${await p.locator("[data-chat-filter]").click().then(() => p.locator('[data-chat-switch="prompts"]').count())}`);
    const [plate, field, chat] = [await box(p, PLATE), await box(p, "[data-wa-overview]"), await box(p, "[data-sport-chat]")];
    ok(plate && field && plate.y >= field.y + field.height - 1, "it's clear of the field and the score", `${Math.round(plate?.y)} under ${Math.round(field?.y + field?.height)}`);
    ok(plate && chat && plate.y >= chat.y && plate.height <= 150, "...over the top of the chat, small", `${Math.round(plate?.height)} px tall`);
    ok(await p.locator(`${PLATE} [data-prompt-answer]`).evaluateAll((els) => els.every((e) => e.getBoundingClientRect().height >= 44 && e.scrollWidth <= e.clientWidth)), "every answer 44 px and whole");
    const first = p.locator(`${PLATE} [data-prompt-answer]`).nth(2);
    const said = (await first.textContent()).trim();
    await first.click();
    await p.waitForTimeout(250);
    await shoot("2-tapped");
    const undo = await p.locator('[data-toast="done"] button').waitFor({ timeout: 20000 }).then(() => true, () => false);
    ok(undo, "made, with Undo", (await p.locator("[data-toast]").textContent().catch(() => "")).trim());
    await p.waitForTimeout(500);
    ok((await p.locator(PLATE).count()) === 0, "...and the plate has gone");
    await shoot("3-made");
    const made = async () => (await pool.query("SELECT l.id, l.name, l.settings->'make' AS make, (SELECT count(*)::int FROM game_answers g WHERE g.league_id = l.id) AS answers FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->'make'->>'prompt' = 'true' ORDER BY l.created_at", [w.couchId])).rows;
    let rows = await made();
    ok(rows.length === 1 && rows[0].answers === 3, "one game, his answer and two computer players'", JSON.stringify(rows.map((r) => [r.name, r.answers])));
    await p.locator(`[data-call-chat-line="${rows[0]?.id}"]`).waitFor({ timeout: 40000 }).catch(() => {});
    ok((await p.locator(`[data-call-chat-line="${rows[0]?.id}"]`).count()) === 1, "...its line in the chat");
    await p.locator(`[data-strip-call="${rows[0]?.id}"]`).waitFor({ state: "attached", timeout: 30000 }).catch(() => {});
    ok((await p.locator(`[data-strip-call="${rows[0]?.id}"]`).count()) === 1, "...its card in the top", said);
    const chips = (await p.locator("[data-wa-chip]").allTextContents().catch(() => [])).join(" | ");
    ok((await p.locator('[data-wa-chip="calls"]').count()) > 0, "...in the Calls chip", chips);
    ok(!/Call ·/.test(chips), "...never a game's chip of its own");
    await shoot("4-in-calls");

    // Ignored.
    const next = plan.find((x) => x.at > plan[0].at + 5 * 60_000 && x.kind !== "drive") ?? plan[2];
    ok(await upTo(next), "asked again at a later break", await p.locator(PLATE).getAttribute("aria-label").catch(() => ""));
    await p.waitForTimeout(600);
    await shoot("5-second");
    const gone = await p.locator(PLATE).waitFor({ state: "detached", timeout: 24000 }).then(() => true, () => false);
    ok(gone, "left alone, it leaves by itself");
    await p.waitForTimeout(4000);
    ok((await p.locator(PLATE).count()) === 0, "...and doesn't come back");
    await goLive(p, w);
    ok((await p.locator(PLATE).count()) === 0, "...nor after a reload");
    rows = await made();
    ok(rows.length === 1, "...and nothing was made");

    // Behind live, at your own moment: the live game's far past it.
    const half = plan.find((x) => x.kind === "winner");
    w.replay.set(half.at + 40 * 60_000);
    await p.evaluate(([k, at]) => {
      localStorage.setItem(k, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: true }));
    }, [`gys-sport-clock:${w.league}:${w.event}`, half.at - 20_000]);
    await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, { waitUntil: "load" });
    const behind = await p.locator(PLATE).waitFor({ timeout: 60000 }).then(() => true, () => false);
    ok(behind, "behind live: asked at his own moment", await p.locator(PLATE).getAttribute("aria-label").catch(() => ""));
    ok((await p.locator("[data-sport-clock]").getAttribute("data-sport-clock")) === "synced", "...on his own clock");
    await p.waitForTimeout(600);
    await shoot("6-behind");
    await p.locator(`${PLATE} [data-prompt-answer]`).first().click();
    const in2 = await p.locator('[data-toast="done"] button').waitFor({ timeout: 20000 }).then(() => true, () => false);
    ok(in2, "...answered as of it", (await p.locator("[data-toast]").textContent().catch(() => "")).trim());
    await p.waitForTimeout(16000);
    rows = await made();
    const card = p.locator(`[data-strip-call="${rows[1]?.id}"]`);
    ok(rows.length === 2 && rows[1].answers === 3, "...the call made, with answers", JSON.stringify(rows.map((r) => [r.name, r.answers])));
    ok((await card.getAttribute("data-call-state").catch(() => null)) !== "settled", "...its result held, though the live game has it", await card.getAttribute("data-call-state").catch(() => "no card"));
    await shoot("7-behind-made");

    // Live again: both teams' points, tapped; and a player's number as its plate makes it, each settled at the final.
    const pts = plan.find((x) => x.kind === "points");
    const purdy = plan.find((x) => x.kind === "player");
    await p.evaluate((k) => localStorage.removeItem(k), `gys-sport-clock:${w.league}:${w.event}`);
    w.replay.set(pts.at - 60_000);
    await goLive(p, w);
    ok(await upTo(pts), "asked about both teams' points", await p.locator(PLATE).getAttribute("aria-label").catch(() => ""));
    await p.waitForTimeout(600);
    await shoot("9-points");
    await p.locator(`${PLATE} [data-prompt-answer="over"]`).click();
    await p.locator('[data-toast="done"] button').waitFor({ timeout: 20000 }).catch(() => {});
    const q4 = { from: { kind: "period", period: 4 }, to: { kind: "period", period: 4 } };
    const q4w = { label: "4th quarter", in: "in the 4th quarter", the: "the 4th quarter", closes: "when the 4th quarter starts" };
    const one = await reader.call("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, make: { ...purdy.make, line: 40.5, part: q4, words: q4w, prompt: true } });
    ok(one.status === 200, "a player's number starts", `${one.status} ${JSON.stringify(one.body).slice(0, 120)}`);
    const put = await reader.call("POST", `/api/seasons/${one.body.seasonId}/answers?league=${one.body.leagueId}`, { episode: one.body.from, answers: { ou: "over" } });
    ok(put.status === 200, "...and takes an answer", String(put.status));
    await p.waitForTimeout(14000);
    w.replay.set(w.last + 60_000);
    await p.waitForTimeout(20000);
    rows = await made();
    for (const r of rows.slice(2)) {
      const q = await reader.call("GET", `/api/seasons/${one.body.seasonId}/answers?league=${r.id}`);
      const v = (q.body?.questions ?? [])[0];
      ok(v?.verdict?.state === "known", `settled: ${v?.ask}`, JSON.stringify(v?.verdict ?? q.status));
    }
    const lines = await p.locator("[data-call-chat-line]").allTextContents();
    ok(lines.length === rows.length && !lines.some((x) => /No result/.test(x)), "...and every call says how it came out", lines.join(" | "));
    await shoot("10-settled");

    // The switch.
    await p.locator("[data-chat-filter]").click();
    const sw = p.locator('[data-chat-switch="prompts"]');
    ok((await sw.getAttribute("aria-checked")) === "true", "the switch is in the chat's filter, on");
    await p.waitForTimeout(300);
    await shoot("8-switch");
    await sw.click();
    ok((await sw.getAttribute("aria-checked")) === "false", "...and turns off");
    await p.evaluate((k) => (localStorage.removeItem(k), localStorage.setItem("gys-call-prompts", "off")), `gys-sport-clock:${w.league}:${w.event}`);
    const later = plan.filter((x) => x.at > half.at + 5 * 60_000)[0];
    if (later) {
      w.replay.set(later.at - 60_000);
      await goLive(p, w);
      ok(!(await upTo(later)), "off, nothing's asked");
    }

    // The gate.
    const r = await as("riley", w);
    browsers.push(r);
    const asked = [];
    r.page.on("request", (q) => /\/api\/sports\/make\b/.test(q.url()) && asked.push(q.url()));
    const x = plan[1];
    w.replay.set(x.at - 60_000);
    await goLive(r.page, w);
    ok(!(await upTo(x, r.page)), "riley, no admin, isn't asked");
    ok(asked.length === 0, "...and her phone asks for nothing new", asked.join());
    await r.page.locator("[data-chat-filter]").click();
    ok((await r.page.locator('[data-chat-switch="prompts"]').count()) === 0, "...and has no switch");
    ok(browsers.every((b) => b.errors.length === 0), "no page errors", browsers.flatMap((b) => b.errors).slice(0, 3).join(" | "));
    // Her own ask for a prompt's call is the made game it would be without it.
    const api = await signIn({ user: fixture.username("riley"), pass: fixture.PASSWORD, headers: w.headers });
    w.replay.set(plan[1].at);
    const res = await api.call("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, make: { kind: "ou", stat: "score", line: 9.5, part: q4, words: q4w, prompt: true } });
    const { rows: hers } = await pool.query("SELECT settings->'make' AS make FROM leagues WHERE id = $1", [res.body?.leagueId ?? null]);
    ok(res.status === 200 && hers[0] && hers[0].make.prompt === undefined, "...nor does the server take one from her", `${res.status} ${JSON.stringify(res.body).slice(0, 160)}`);
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!KEEP) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[call-prompts] ${failed} failed` : "[call-prompts] all ok");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => (console.error(e), process.exit(1)));
