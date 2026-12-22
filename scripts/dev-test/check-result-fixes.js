// A fix to an episode's results, end to end on the real routes (src/lib/server/result-fixes.ts; docs/PLAN-episodes-tab.md part 2), with a
// stand-in bot (fake-bot.js): what it would do before it's sent (and nothing written), sent and agreed with, in part, kept, couldn't tell,
// the bot away, carried to ChatGPT, taken back, joined, by hand, overruled both ways, in one game only and back, a second opinion; two fixes to one
// result, undone in either order and at once; one the answers disagree on, put in and back out; everything the page lists is taken (`kinds`: on any
// stage, --stage=traitors and below-deck too); a guess from someone behind; who's told of each (part 3: the bell's rows, once, never someone behind);
// and who may do which. Every total and every result is as it was at the end.
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete
//   BASE=http://localhost:3031 node scripts/dev-test/check-result-fixes.js [--only=sent,link]
//
// The server on the world's clock (tonight-lab-world.js's header), its bot's address blank. zt people only. Exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, BASE } = require("./browser");
const Fake = require("./fake-bot");
const S = require("../../src/lib/game/state-logic.js");
const { seasonFormat } = require("../../db/season-rule-changes.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 500)})`}`);
};
const EP = 8;
const [KRISTIN, CRISTIAN, JELLY] = ["Kristin Flickinger", "Cristian Chavez", "Jelly Loblack"];

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await Fake.start();
  const headers = { "x-gys-bot": bot.url };
  const url = `/api/seasons/${W.seasonId}/fixes?couch=${W.couchId}`;
  const people = {};
  for (const who of ["alex", "riley", "jordan", "sam", "casey"]) people[who] = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345", headers });
  // Alex's other couch plays the season too: out of the way, so theirs is the only one, but for the part about two couches.
  const extra = (on) => pool.query("UPDATE leagues SET deleted_at = CASE WHEN $2 THEN NULL ELSE now() END WHERE settings->>'showId' = $3 AND NOT (id = ANY($1::uuid[]))", [Object.values(W.leagues), on, W.show.slug]);
  const post = (who, body) => people[who].call("POST", url, body);
  const read = async (who) => (await people[who].call("GET", url)).body;
  const record = async (who = "alex") => (await people[who].call("GET", `/api/seasons/${W.seasonId}/record?couch=${W.couchId}`)).body;
  const fact = async (name, type) => (await record()).facts.find((f) => f.ep === EP && f.name === name && f.type === type);
  /** Everything a fix could move: each result that counts, each ruling, each player's total in each game. */
  const picture = async () => {
    const d = (await pool.query("SELECT id, status, applied, units FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY id", [W.seasonId])).rows;
    const r = (await pool.query("SELECT league_id, decision_id, keeps FROM league_rulings WHERE league_id = ANY($1::uuid[]) ORDER BY 1, 2", [Object.values(W.leagues)])).rows;
    const l = (await pool.query("SELECT id, name, state FROM leagues WHERE id = ANY($1::uuid[]) ORDER BY id", [Object.values(W.leagues)])).rows;
    return { results: JSON.stringify(d), rulings: JSON.stringify(r), totals: Object.fromEntries(l.map((x) => [x.name, Object.fromEntries(S.computeScores(x.state).map((p) => [x.state.players.find((q) => q.id === p.playerId)?.name, Math.round(p.total * 100) / 100]))])) };
  };
  const same = (a, b) => a.results === b.results && a.rulings === b.rulings && JSON.stringify(a.totals) === JSON.stringify(b.totals);
  const diff = (a, b) => Object.entries(b.totals).flatMap(([g, t]) => Object.entries(t).filter(([p, v]) => v !== a.totals[g][p]).map(([p, v]) => `${g}|${p}|${Math.round((v - a.totals[g][p]) * 100) / 100}`)).sort();
  /** The bot answers each statement by who it's about. */
  const answers = (by, more = {}) => (prompt) => JSON.stringify({ claims: [...prompt.matchAll(/^([A-Z])\. (.+)$/gm)].map(([, id, words]) => { const who = Object.keys(by).find((n) => words.includes(n)); return { id, answer: by[who] ?? "unknown", why: more.why ?? `${who} is what the page says.`, pages: ["https://insidesurvivor.com/ep8"] }; }) });
  /** The bell's rows about fixes and second opinions, by person. */
  const wipe = () => pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[]) AND (key LIKE 'fix:%' OR key LIKE 'opinion:%' OR key LIKE 'changed:%' OR key LIKE 'flag:%')", [Object.values(W.users)]);
  const bell = async () => {
    const { rows } = await pool.query("SELECT user_id, type, key, title, body, link, spoils, created_at FROM notifications WHERE user_id = ANY($1::text[]) AND (key LIKE 'fix:%' OR key LIKE 'opinion:%' OR key LIKE 'changed:%' OR key LIKE 'flag:%') ORDER BY created_at", [Object.values(W.users)]);
    return Object.fromEntries(Object.entries(W.users).map(([who, id]) => [who, rows.filter((r) => r.user_id === id)]));
  };
  /** What the bell has once it's had time to say it (`ms`: past the ten seconds one settled by hand is held). */
  const heard = async (ms = 2500) => (await new Promise((r) => setTimeout(r, ms)), bell());
  const said = (b) => Object.fromEntries(Object.entries(b).map(([w, rows]) => [w, rows.map((r) => `${r.title} | ${r.body}`)]));
  const settled = async (id, who = "alex") => {
    for (let i = 0; i < 120; i++) {
      const f = (await read(who)).fixes.find((x) => x.id === id);
      if (f && f.state !== "checking") return f;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error("never settled");
  };
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    const at = await picture();
    bot.asked.length = 0;
    bot.down = false;
    try {
      await fn(at);
    } catch (e) {
      check(false, `${name}: ${e.message}`, e.stack?.split("\n")[1]);
    }
    check(same(at, await picture()), `${name}: everything's back as it was`, diff(at, await picture()));
  };
  try {
    await pool.query("DELETE FROM result_fixes WHERE season_id = $1", [W.seasonId]);
    await pool.query("DELETE FROM result_opinions WHERE season_id = $1", [W.seasonId]);
    await extra(false);
    const takes = async (...who) => Promise.all(who.map(async (n) => ({ id: (await fact(n, "idolPlayed")).id, name: n, type: "idolPlayed" })));
    const about = { type: "idolPlayed", names: [KRISTIN, CRISTIAN] };
    const first = await read("alex");
    console.log(`alex settles by hand for ${first.hand}; runs ${first.runs.map((r) => r.name).join(", ")}; sam ${(await read("sam")).hand}; bot ${first.bot}`);

    await run("sent", async (at) => {
      const body = { episode: EP, verb: "moment", about, takes: await takes(KRISTIN, CRISTIAN), puts: [] };
      const would = await post("riley", { action: "try", ...body });
      check(would.status === 200, "sent: what it would do is said first", would.body);
      check(same(at, await picture()), "sent: trying it writes nothing");
      bot.answer = answers({ [KRISTIN]: "no", [CRISTIAN]: "no" }, { why: "They only played a Shot in the Dark." });
      bot.delayMs = 1500;
      const sent = await post("riley", { action: "send", ...body });
      check(sent.status === 200, "sent: a player sends it", sent.body);
      const now = (await read("sam")).fixes.at(-1);
      check(now.state === "checking" && now.by[0].name === "Riley", "sent: the couch sees it being checked, and who sent it", now);
      const f = await settled(sent.body.id, "riley");
      check(f.state === "fixed" && f.how === "bot" && f.by[0].you, "sent: our bot agreed, so it's fixed", f);
      check(f.why === "They only played a Shot in the Dark." && f.pages.includes("https://insidesurvivor.com/ep8"), "sent: why, and the page", [f.why, f.pages]);
      const p = bot.asked[0].prompt;
      check(/Played an idol or advantage/.test(p) && !/idolPlayed/.test(p) && /https?:\/\//.test(p), "sent: asked in the show's words, with the pages it came from");
      const flat = (o) => o.games.flatMap((g) => g.players.map((x) => `${g.name}|${x.name}|${x.delta}`)).sort();
      const after = await picture();
      const mine = new Set(would.body.games.map((g) => g.name));
      check(JSON.stringify(flat(would.body)) === JSON.stringify(diff(at, after).filter((x) => mine.has(x.split("|")[0]))), "sent: it did what it said it would", [flat(would.body), diff(at, after)]);
      check(JSON.stringify(flat(f.moved)) === JSON.stringify(flat(would.body)), "sent: and says what it moved", f.moved);
      check(!(await fact(KRISTIN, "idolPlayed")) && !!(await fact(JELLY, "idolPlayed")), "sent: the record has it off, and Jelly's still there");
      const again = await post("riley", { action: "send", ...body });
      check(again.status === 409, "sent: the same again is refused: it's changed since", again);
      const h = (await pool.query("SELECT text, undo FROM admin_changes WHERE entity_id = $1 AND undo->>'fixId' = $2", [W.seasonId, f.id])).rows[0];
      check(/Episode 8 fixed from the Episodes tab: 2 taken out · Riley sent it, our bot agreed/.test(h?.text), "sent: the desk's History has it", h?.text);
      check((await post("sam", { action: "overrule", id: f.id, to: "back" })).status === 403, "sent: a player can't put it back by hand");
      const back = await post("alex", { action: "overrule", id: f.id, to: "back" });
      check(back.status === 200 && (await read("alex")).fixes.find((x) => x.id === f.id).state === "back", "sent: whoever runs the season can", back.body);
      const u = (await pool.query("SELECT undone_at FROM admin_changes WHERE undo->>'fixId' = $1", [f.id])).rows[0];
      check(!!u.undone_at, "sent: and History says it was undone");
    });

    await run("part", async () => {
      bot.delayMs = 0;
      bot.answer = answers({ [KRISTIN]: "no", [CRISTIAN]: "yes" });
      const s = await post("alex", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN, CRISTIAN), puts: [] });
      const f = await settled(s.body.id);
      check(f.state === "fixed" && f.done.takes.length === 1 && f.done.takes[0].name === KRISTIN, "part: what it agrees with goes, the rest stays", f.done);
      check(!!(await fact(CRISTIAN, "idolPlayed")), "part: Cristian's stays");
      await post("alex", { action: "overrule", id: f.id, to: "back" });
    });

    await run("kept", async () => {
      bot.answer = answers({ [KRISTIN]: "yes" }, { why: "Kristin did play one." });
      const s = await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
      const f = await settled(s.body.id);
      check(f.state === "kept" && f.sure && f.why === "Kristin did play one.", "kept: no change, and why", f);
      const o = await post("alex", { action: "overrule", id: f.id, to: "fixed" });
      const g = (await read("riley")).fixes.find((x) => x.id === f.id);
      check(o.status === 200 && g.state === "fixed" && g.how === "hand" && g.settledBy.name === "Alex", "kept: overruled by whoever runs the season, by name", g);
      await post("alex", { action: "overrule", id: f.id, to: "back" });
      bot.answer = () => JSON.stringify({ claims: [{ id: "A", answer: "yes", why: "I remember it.", pages: [] }] });
      const u = await settled((await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] })).body.id);
      check(u.state === "kept" && u.sure === false, "kept: said from memory is couldn't tell", u);
      bot.answer = answers({ [KRISTIN]: "yes", [CRISTIAN]: "yes", [JELLY]: "yes" });
      const c = await settled((await post("casey", { action: "send", episode: EP, verb: "check", about, takes: await takes(KRISTIN, CRISTIAN, JELLY), puts: [] })).body.id, "casey");
      check(c.state === "kept" && c.verb === "check", "kept: a watcher has it checked again, and it stands", c);
    });

    await run("person", async (at) => {
      const winner = (await record()).facts.find((f) => f.ep === 12 && f.type === "rewardWin" || (f.ep === 12 && /reward/i.test(f.type) && /win/i.test(f.type)));
      const body = { episode: 12, verb: "person", about: { type: winner.type, names: [winner.name] }, takes: [{ id: winner.id, name: winner.name, type: winner.type }], puts: [{ name: "Devin Way", type: winner.type }] };
      bot.answer = answers({ [winner.name]: "no", "Devin Way": "yes" });
      const f = await settled((await post("riley", { action: "send", ...body })).body.id);
      const rec = await record("riley");
      const now = rec.facts.filter((x) => x.ep === 12 && x.type === winner.type);
      check(f.state === "fixed" && now.length === 1 && now[0].name === "Devin Way", "person: Devin's now, and only his", now);
      check(now[0].pages.map((i) => rec.pages[i]).includes("https://insidesurvivor.com/ep8"), "person: with the page that says so", now);
      check(diff(at, await picture()).length > 0, "person: points moved");
      await post("alex", { action: "overrule", id: f.id, to: "back" });
    });

    await run("exit", async () => {
      const out = (await record()).facts.find((f) => f.ep === EP && f.kind === "elimination");
      const type = `out:${out.method}`;
      const body = { episode: EP, verb: "person", about: { type, names: [out.name] }, takes: [{ id: out.id, name: out.name, type }], puts: [{ name: JELLY, type }] };
      const t = await post("alex", { action: "try", ...body });
      check(t.status === 200 && t.body.games.length > 0, "exit: someone else going home is priced, places and all", t.body);
      bot.answer = answers({ [out.name]: "yes", [JELLY]: "no" });
      const f = await settled((await post("alex", { action: "send", ...body })).body.id);
      check(f.state === "kept", "exit: neither moves unless both are right", f);
      const way = await post("alex", { action: "send", hand: true, episode: EP, verb: "moment", about: { type, names: [out.name] }, takes: [{ id: out.id, name: out.name, type }], puts: [{ name: out.name, type: "out:Quit" }] });
      const how = (await record()).facts.filter((x) => x.ep === EP && x.kind === "elimination" && x.name === out.name);
      check(way.status === 200 && how.length === 1 && how[0].method === "Quit", "exit: how they left, changed in place", [way.body, how]);
      await post("alex", { action: "overrule", id: way.body.id, to: "back" });
    });

    await run("away", async () => {
      bot.down = true;
      const s = await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
      await new Promise((r) => setTimeout(r, 6000));
      let f = (await read("riley")).fixes.find((x) => x.id === s.body.id);
      check(f.state === "checking" && !f.asking && (await read("riley")).bot === false, "away: still open, and nobody has it", f);
      const j = await post("alex", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
      f = (await read("riley")).fixes.find((x) => x.id === s.body.id);
      check(j.body.id === s.body.id && f.by.length === 2, "away: someone else's same fix joins it", f.by);
      await new Promise((r) => setTimeout(r, 5000));
      const link = await post("riley", { action: "link", id: s.body.id });
      const q = (await pool.query("SELECT body AS text FROM ai_briefs WHERE code = $1", [link.body.code])).rows[0]?.text ?? "";
      const go = /Copy this exactly: (\S+)/.exec(q)?.[1];
      const code = /^([A-Z]{2}) = Kristin/m.exec(q)?.[1];
      check(!!go && !!code, "away: the question to carry has an address and a code", q.slice(0, 300));
      const u = new URL(go);
      const home = await people.riley.raw("GET", `${u.pathname}${u.search}&a=EP_${code}n`);
      f = (await read("riley")).fixes.find((x) => x.id === s.body.id);
      check(f.state === "fixed" && f.how === "link", "away: ChatGPT's answer settles it the same", [home.status, home.url, f]);
      await post("alex", { action: "overrule", id: s.body.id, to: "back" });
    });

    await run("taken", async () => {
      bot.answer = answers({ [KRISTIN]: "no" });
      bot.delayMs = 4000;
      const s = await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
      check((await post("sam", { action: "back", id: s.body.id })).status === 403, "taken: only whoever sent it takes it back");
      const b = await post("riley", { action: "back", id: s.body.id });
      await new Promise((r) => setTimeout(r, 6000));
      const f = (await read("riley")).fixes.find((x) => x.id === s.body.id);
      check(b.status === 200 && f.state === "back" && !!(await fact(KRISTIN, "idolPlayed")), "taken: the bot's answer comes back to nothing", f);
      bot.delayMs = 0;
    });

    await run("couches", async (at) => {
      await extra(true);
      bot.down = true;
      const body = { episode: EP, verb: "remove", about, takes: await takes(JELLY), puts: [] };
      check((await read("alex")).hand === "couch", "couches: another couch plays it, so a hand settles its own games'");
      const s = await post("alex", { action: "send", hand: true, ...body });
      const f = (await read("alex")).fixes.find((x) => x.id === s.body.id);
      const d = diff(at, await picture());
      check(s.status === 200 && f.state === "checking" && !!s.body.batch, "couches: it's one couch's word until another agrees, or the bot does", [s.body, f]);
      check(d.length > 0, "couches: their games have it at once", d);
      check(!!(await pool.query("SELECT 1 FROM season_decisions WHERE id = $1 AND status = 'accepted'", [body.takes[0].id])).rowCount, "couches: the season's results wait");
      await pool.query("INSERT INTO result_fix_people (fix_id, user_id, couch_id, by_hand) SELECT $1, $2, couch_id, true FROM leagues WHERE settings->>'showId' = $3 AND NOT (id = ANY($4::uuid[])) LIMIT 1", [s.body.id, W.users.sam, W.show.slug, Object.values(W.leagues)]);
      const o = await post("alex", { action: "overrule", id: s.body.id, to: "fixed" });
      const g = (await read("alex")).fixes.find((x) => x.id === s.body.id);
      check(o.status === 200 && g.state === "fixed" && g.how === "hand", "couches: a second couch's word settles it for everyone", [o.body, g]);
      const all = (await people.alex.call("GET", `/api/seasons/${W.seasonId}/changes?couch=${W.couchId}`)).body;
      for (const b of new Set((JSON.stringify(all).match(/[0-9a-f-]{36}/g) ?? []).filter((x) => x === s.body.batch || x === o.body.batch))) await people.alex.call("POST", `/api/seasons/${W.seasonId}/changes/${b}/undo?couch=${W.couchId}`, {});
      const change = (await pool.query("SELECT change_id FROM result_fixes WHERE id = $1", [s.body.id])).rows[0].change_id;
      await extra(false);
      const back = await post("alex", { action: "overrule", id: s.body.id, to: "back" });
      check(back.status === 200 && !!change, "couches: and it's put back", back.body);
    });

    await run("here", async (at) => {
      const game = first.runs.find((g) => g.name === "Lineup League");
      const body = { episode: EP, verb: "remove", about, takes: await takes(JELLY), puts: [{ name: "Devin Way", type: "idolPlayed" }], only: [game.id] };
      check((await post("sam", { action: "here", ...body })).status === 403, "here: a player can't");
      const t = await post("alex", { action: "try", ...body });
      const h = await post("alex", { action: "here", ...body });
      check(h.status === 200, "here: changed in one game", h.body);
      const d = diff(at, await picture());
      check(d.length > 0 && d.every((x) => x.startsWith(game.name)), "here: only that game moved", d);
      check(JSON.stringify(t.body.games.flatMap((g) => g.players.map((p) => `${g.name}|${p.name}|${p.delta}`)).sort()) === JSON.stringify(d), "here: as it said it would", [t.body.games, d]);
      const r = await record();
      check(!!r.facts.find((f) => f.ep === EP && f.name === JELLY && f.type === "idolPlayed").outIn, "here: the record says it doesn't count in that game");
      const res = (await people.alex.call("GET", `/api/seasons/${W.seasonId}/results/${EP}?couch=${W.couchId}`)).body;
      check(res.corrections.filter((c) => c.hereOnly).length === 2, "here: listed with the episode's changes", res.corrections);
      const undo = await people.alex.call("POST", `/api/seasons/${W.seasonId}/changes/${h.body.batch}/undo?couch=${W.couchId}`, {});
      check(undo.status === 200, "here: undone from Recent changes", undo.body);
    });

    // Two fixes to one result come off newest first: each keeps what it found, so the older one's would go back over the later one's.
    const since = /changed again since/;
    const back = (id) => post("alex", { action: "overrule", id, to: "back" });
    const byHand = async (body) => {
      const r = await post("alex", { action: "send", hand: true, episode: EP, takes: [], puts: [], ...body });
      if (r.status !== 200) throw new Error(`a fix by hand was refused: ${JSON.stringify(r)}`);
      return r.body.id;
    };
    const outAndIn = async () => [await byHand({ verb: "remove", about, takes: await takes(KRISTIN) }), await byHand({ verb: "add", about, puts: [{ name: KRISTIN, type: "idolPlayed" }] })];
    const stands = async (id) => (await read("alex")).fixes.find((f) => f.id === id);
    await run("twice", async (at) => {
      const [a, b] = await outAndIn();
      check(same({ ...at, results: "" }, { ...(await picture()), results: "" }), "twice: out by one fix and in by the next, every total is as it was");
      check((await stands(a)).later && !(await stands(b)).later, "twice: the older one says it was changed again since", [await stands(a), await stands(b)]);
      const no = await back(a);
      check(no.status === 409 && since.test(no.body.error), "twice: and can't be put back first", no);
      check(!!(await fact(KRISTIN, "idolPlayed")) && (await stands(a)).state === "fixed", "twice: refused, nothing moved", await stands(a));
      check((await back(b)).status === 200 && !(await fact(KRISTIN, "idolPlayed")) && !(await stands(a)).later, "twice: the later one back, the older one can be", await stands(a));
      check((await back(a)).status === 200 && same(at, await picture()), "twice: and both back, everything is as it was", diff(at, await picture()));
      const out = (await record()).facts.find((f) => f.ep === EP && f.kind === "elimination");
      const left = (from, to) => byHand({ verb: "moment", about: { type: from, names: [out.name] }, takes: [{ id: out.id, name: out.name, type: from }], puts: [{ name: out.name, type: to }] });
      const [c, d] = [await left(`out:${out.method}`, "out:Quit"), await left("out:Quit", "out:Medically Evacuated")];
      check((await back(c)).status === 409, "twice: how they left, changed twice: the first waits too");
      check((await back(d)).status === 200 && (await back(c)).status === 200 && same(at, await picture()), "twice: newest first, they left as they did", diff(at, await picture()));
      // At once, over and over: whichever gets there first, neither is lost.
      for (let i = 0; i < 4; i++) {
        const two = await outAndIn();
        const said = await Promise.all((i % 2 ? [0, 1, 0, 1] : [1, 0, 1, 0]).map((k) => back(two[k])));
        const all = said.map((r) => r.status);
        if ((await stands(two[0])).state === "fixed") await back(two[0]);
        check(all.every((s) => s === 200 || s === 409) && all.filter((s) => s === 200).length <= 2 && same(at, await picture()), `twice: both undone at once (${all.join(", ")}), as it was`, [said.map((r) => r.body), diff(at, await picture())]);
      }
    });

    // One the answers disagree on is held out of the games. A fix's own answer tips it in, and its Undo leaves it as it was found: out.
    await run("disputed", async (at) => {
      const [name, type] = ["Devin Way", "tribeImmunity"];
      const says = (who) =>
        pool.query(
          `INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source, submitted_by, couch_id, covers)
           SELECT show_id, season_number, $2, '{}', '{"zt": true}', 'paste', $3, $4, $5::jsonb FROM show_seasons WHERE id = $1 RETURNING id`,
          [W.seasonId, EP, W.users[who], W.couchId, JSON.stringify({ people: [name], kinds: ["event"] })]
        );
      const [yes, no] = [(await says("riley")).rows[0].id, (await says("jordan")).rows[0].id];
      const row = (await pool.query("INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, event_type, from_research, status, fact_status) VALUES ($1, $2, true, 'event', $3, $4, true, 'pending', 'disputed') RETURNING id", [W.seasonId, EP, name, type])).rows[0].id;
      await pool.query("INSERT INTO fact_sources (decision_id, research_id) VALUES ($1, $2)", [row, yes]);
      const now = async () => (await pool.query("SELECT status, fact_status, locked_at FROM season_decisions WHERE id = $1", [row])).rows[0];
      try {
        check(!(await fact(name, type)), "disputed: one says so and one doesn't, so it's out of the games");
        const id = await byHand({ verb: "add", about: { type, names: [name] }, puts: [{ name, type }] });
        check(!!(await fact(name, type)) && diff(at, await picture()).length > 0, "disputed: put in by hand, it scores", diff(at, await picture()));
        await back(id);
        const n = await now();
        check(!(await fact(name, type)) && n.status === "pending" && n.fact_status === "disputed" && !n.locked_at, "disputed: put back, it's out again, and still a question", n);
        check(same(at, await picture()), "disputed: every total as it was", diff(at, await picture()));
        if (await fact(name, type)) await byHand({ verb: "remove", about: { type, names: [name] }, takes: [{ id: row, name, type }] });
      } finally {
        await pool.query("DELETE FROM season_decisions WHERE id = $1", [row]);
        await pool.query("DELETE FROM episode_research WHERE id = ANY($1::uuid[])", [[yes, no]]);
      }
    });

    // Everything the page lists is taken; and a moment the season's rulebook names and its format hasn't got (Survivor 51's lost votes), put in by
    // hand, is what it is when research brings it: the same row, the same points in every game.
    await run("kinds", async (at) => {
      const was = (await pool.query('UPDATE "user" SET role = $2 WHERE id = $1 RETURNING (SELECT role FROM "user" WHERE id = $1) AS role', [W.users.alex, "admin"])).rows[0].role;
      const alex = people.alex;
      // Every other result held still: a fix settles the whole episode, which lets in whatever was waiting on it (BACKLOG 667) and takes out what
      // The Traitors and Below Deck are copied here without (the answers their results came from).
      const free = (await pool.query("UPDATE season_decisions SET locked_at = now() WHERE season_id = $1 AND locked_at IS NULL AND fact_status IS NOT NULL RETURNING id", [W.seasonId])).rows.map((r) => r.id);
      try {
        people.alex = await api({ user: "zt_nd_alex", pass: "zt-pass-12345", headers });
        const facts = (await record()).facts;
        const n = facts.some((f) => f.ep === EP) ? EP : Math.max(...facts.map((f) => f.ep));
        const sc = (await people.alex.call("GET", `/api/seasons/${W.seasonId}/record/${n}?couch=${W.couchId}`)).body;
        const listed = [...new Set([...sc.shapes.segments.flatMap((s) => s.entries), ...sc.shapes.anyTime].flatMap((e) => e.moments).filter((m) => !sc.waysOut.includes(m)).map((m) => sc.events[m] ?? m))];
        const ways = sc.waysOut.map((w) => `out:${sc.labels[w] ?? w}`);
        const left = new Set(facts.filter((f) => f.kind === "elimination").map((f) => f.name));
        const none = (t) => sc.cast.find((c) => !left.has(c.name) && !facts.some((f) => f.ep === n && f.name === c.name && f.type === t))?.name ?? sc.cast[0].name;
        const no = [];
        for (const t of [...listed, ...ways]) {
          const r = await post("alex", { action: "try", episode: n, verb: "add", about: { type: t, names: [none(t)] }, takes: [], puts: [{ name: none(t), type: t }] });
          if (r.status !== 200 && !(r.status === 409 && /how it is already/.test(r.body.error))) no.push(`${t}: ${r.status} ${r.body.error}`);
        }
        check(!no.length, `kinds: all ${listed.length} moments and ${ways.length} ways out the page lists on Episode ${n} are taken`, no);
        const own = new Set((await seasonFormat(pool, W.seasonId, { episode: n })).data.events.map((e) => e.id));
        const only = listed.filter((t) => !own.has(t));
        console.log(`       ${only.length ? `only its rulebook names: ${only.join(", ")}` : "its format has them all"}`);
        for (const t of only.length ? only : listed.filter((x) => facts.some((f) => f.type === x)).slice(0, 2)) {
          const f = facts.find((x) => x.type === t && x.kind === "event");
          const say = sc.labels[t] ?? t;
          if (f) {
            // As research has it, out and in again.
            const a = await byHand({ episode: f.ep, verb: "remove", about: { type: t, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: t }] });
            const worth = diff(at, await picture());
            const b = await byHand({ episode: f.ep, verb: "add", about: { type: t, names: [f.name] }, puts: [{ name: f.name, type: t }] });
            const now = await picture();
            check(same(at, now), `kinds: "${say}" put in by hand counts as research's does (${worth.length ? `out, ${worth.length} totals moved` : "no game here scores it for whoever had them"})`, diff(at, now));
            await back(b);
            await back(a);
          }
          const who = none(t);
          const c = await byHand({ episode: n, verb: "add", about: { type: t, names: [who] }, puts: [{ name: who, type: t }] });
          check((await record()).facts.some((x) => x.ep === n && x.name === who && x.type === t), `kinds: "${say}" goes on someone who hasn't got it (${diff(at, await picture()).join("; ") || "no totals move"})`);
          await back(c);
        }
      } finally {
        await pool.query("UPDATE season_decisions SET locked_at = NULL WHERE id = ANY($1::uuid[])", [free]);
        people.alex = alex;
        await pool.query('UPDATE "user" SET role = $2 WHERE id = $1', [W.users.alex, was]);
      }
    });

    // Someone behind the episode, guessing: a true one and a false one are answered alike.
    await run("behind", async () => {
      const [jelly] = await takes(JELLY);
      const guesses = { true: { verb: "add", takes: [], puts: [{ name: JELLY, type: "idolPlayed" }] }, false: { verb: "add", takes: [], puts: [{ name: "Devin Way", type: "idolPlayed" }] }, "of who it was": { verb: "remove", takes: [jelly], puts: [] }, "of nobody here": { verb: "add", takes: [], puts: [{ name: "Nobody Here", type: "idolPlayed" }] } };
      for (const [who, actions] of [["sam", ["try", "send"]], ["alex", ["here", "try", "send"]]]) {
        const was = (await pool.query("SELECT seen_through, keep_up FROM show_follows WHERE user_id = $1 AND season_id = $2", [W.users[who], W.seasonId])).rows[0];
        await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = 'off' WHERE user_id = $1 AND season_id = $2", [W.users[who], W.seasonId, EP - 1]);
        try {
          for (const action of actions) {
            const said = {};
            for (const [what, body] of Object.entries(guesses)) {
              const r = await post(who, { action, episode: EP, ...body, ...(who === "alex" ? { only: [first.runs[0].id], hand: action === "send" } : {}) });
              said[what] = `${r.status} ${JSON.stringify(r.body)}`;
            }
            check(new Set(Object.values(said)).size === 1 && said.true.startsWith("403"), `behind: ${who} guesses (${action}), and every guess is answered alike`, said);
          }
        } finally {
          await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = $4 WHERE user_id = $1 AND season_id = $2", [W.users[who], W.seasonId, was.seen_through, was.keep_up]);
        }
      }
    });

    // The desk's own Check the results writes through the same core (fix-write.ts), with its own Undo.
    await run("desk", async (at) => {
      const was = (await pool.query('UPDATE "user" SET role = $2 WHERE id = $1 RETURNING (SELECT role FROM "user" WHERE id = $1) AS role', [W.users.alex, "admin"])).rows[0].role;
      try {
        const desk = await api({ user: "zt_nd_alex", pass: "zt-pass-12345", headers });
        const [k] = await takes(KRISTIN);
        const r = await desk.call("POST", `/api/desk/seasons/${W.seasonId}/episodes/${EP}/check`, { remove: [k.id], add: [{ kind: "event", name: "Devin Way", eventType: "idolPlayed" }], tell: false });
        check(r.status === 200 && r.body.added === 1 && r.body.removed === 1, "desk: one in and one out, in one go", r);
        check(!(await fact(KRISTIN, "idolPlayed")) && !!(await fact("Devin Way", "idolPlayed")) && diff(at, await picture()).length > 0, "desk: every game follows");
        const undo = () => desk.call("POST", `/api/desk/changes/${r.body.changeId}/undo`, {});
        const f = await byHand({ verb: "add", about, puts: [{ name: KRISTIN, type: "idolPlayed" }] });
        const no = await undo();
        check(no.status === 409 && since.test(no.body.error), "desk: its Undo waits for a later fix to the same result, and says so", no);
        await back(f);
        const u = await undo();
        check(u.status === 200, "desk: and its Undo puts it back", u);
        check((await undo()).status === 409, "desk: once");
      } finally {
        await pool.query('UPDATE "user" SET role = $2 WHERE id = $1', [W.users.alex, was]);
      }
    });

    await run("asked", async () => {
      const riley = (await read("riley")) && W.users.riley;
      const ask = await post("alex", { action: "ask", episode: EP, type: "idolPlayed", name: KRISTIN, of: riley });
      const o = (await read("riley")).opinions.at(-1);
      check(ask.status === 200 && o.who.you && o.from.name === "Alex" && o.answer === null, "asked: Riley sees who asked, and what", [ask.body, o]);
      check((await post("sam", { action: "answer", id: o.id, answer: "no" })).status === 404, "asked: nobody answers for them");
      await post("riley", { action: "answer", id: o.id, answer: "no", words: "Just a Shot in the Dark" });
      const a = (await read("alex")).opinions.at(-1);
      check(a.answer === "no" && a.words === "Just a Shot in the Dark", "asked: the answer comes back, and changes nothing", a);
    });

    await run("told", async () => {
      await wipe();
      const page = `/show/${W.seasonId}/episodes?page=ep${EP}`;
      const tonight = async (who) => (await people[who].call("GET", `/api/seasons/${W.seasonId}/episodes?couch=${W.couchId}`)).body.fixed;
      const mark = (await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [W.users.sam, W.seasonId])).rows[0].seen_through;
      const sam = (n) => pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [W.users.sam, W.seasonId, n]);
      // Three of them, so it moves someone who has seen the episode and someone behind it.
      const kristin = await takes(KRISTIN, CRISTIAN, JELLY);
      await pool.query("DELETE FROM fact_disputes WHERE user_id = $1", [W.users.jordan]);
      const flag = await people.jordan.call("POST", `/api/seasons/${W.seasonId}/disputes?couch=${W.couchId}`, { episode: EP, decisionId: kristin[0].id, reason: "didnt-happen" });
      check(flag.status === 200, "told: Jordan had flagged it", flag.body);
      await sam(EP - 1);
      try {
        bot.delayMs = 0;
        bot.answer = answers({ [KRISTIN]: "no", [CRISTIAN]: "no", [JELLY]: "no" });
        const s = await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: kristin, puts: [] });
        const f = await settled(s.body.id, "riley");
        let b = await heard();
        console.log("      ", JSON.stringify(said(b)));
        const moved = (await pool.query("SELECT moved FROM result_fixes WHERE id = $1", [f.id])).rows[0].moved;
        const seats = (await pool.query("SELECT m.user_id, m.league_id, m.player_id, l.name FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.league_id = ANY($1::uuid[])", [Object.values(W.leagues)])).rows;
        const hit = (who) => seats.filter((x) => x.user_id === W.users[who] && (moved[x.league_id]?.points[x.player_id] || moved[x.league_id]?.places[x.player_id]));
        check(b.riley.length === 1 && b.riley[0].title === "Ep 8: you were right" && b.riley[0].link === page && b.riley[0].spoils === EP, "told: whoever sent it, once, and it opens that episode", b.riley);
        check(b.jordan.length === 1 && b.jordan[0].key === `fix:${f.id}` && b.jordan[0].title === "Ep 8: you were right", "told: whoever had flagged it hears once, not of the flag too", b.jordan);
        check(b.alex.length === (hit("alex").length ? 1 : 0), "told: anyone else only if it moved them", [hit("alex"), b.alex]);
        check(["alex", "riley", "jordan", "sam"].some((w) => hit(w).length) && hit("sam").length > 0, "told: (Sam's points moved, so the next line says something)", moved);
        check(b.sam.length === 0 && b.casey.length === 0, "told: nobody behind that episode, nor a watcher who didn't ask", said(b));
        // Every place said is the game's own table's (a game of matchups isn't ranked by its points).
        const ranked = (st) => { const rows = S.computeScores(st).map((r) => ({ id: r.playerId, key: S.rankKey(st, r) })); return new Map(rows.map((r) => [r.id, 1 + rows.filter((x) => S.PickEmScoringStrategy.compareKeys(x.key, r.key) > 0).length])); };
        const now = (await pool.query("SELECT id, name, state FROM leagues WHERE id = ANY($1::uuid[])", [Object.keys(moved)])).rows;
        check(now.every((l) => Object.entries(moved[l.id].places).every(([p, [, to]]) => ranked(l.state).get(p) === to)), "told: every place is the game's own", moved);
        for (const w of ["alex", "riley", "jordan"]) for (const x of hit(w).slice(0, 2).filter((y) => moved[y.league_id].points[y.player_id])) check(b[w][0]?.body.includes(`in ${x.name}`), `told: ${w}'s points in ${x.name}`, b[w][0]);
        check(Object.values(b).flat().every((r) => !r.key.startsWith("changed:")), "told: never a second time as results that changed");
        const [ta, ts, tc] = [await tonight(["alex", "riley", "jordan"].find((w) => hit(w).some((x) => moved[x.league_id].points[x.player_id]))), await tonight("sam"), await tonight("casey")];
        check(ta?.ep === EP && ta.ids.includes(f.id) && ta.games.length > 0, "told: Tonight's line for someone it moved", ta);
        check(!ts && !tc, "told: and none for someone behind, or who only watches", [ts, tc]);
        await post("alex", { action: "overrule", id: f.id, to: "back" });
        b = await heard();
        check(b.riley.length === 1 && b.riley[0].title === "Ep 8: a fix was undone", "told: undone, the same row says so", b.riley);
        check(b.alex.length === 0, "told: and whoever undid it isn't told, nor left with the old one", b.alex);
        check(!(await tonight("riley")), "told: and Tonight has nothing to say");
        await wipe();

        bot.answer = answers({ [KRISTIN]: "yes" }, { why: "Kristin did play one." });
        await settled((await post("riley", { action: "send", episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] })).body.id);
        b = await heard();
        check(b.riley.length === 1 && b.riley[0].title === "Ep 8: no change" && b.riley[0].body.endsWith("Kristin did play one."), "told: no change, and why, to whoever sent it", b.riley);
        check(!b.alex.length && !b.jordan.length && !b.sam.length, "told: and to nobody else", said(b));
        await wipe();

        const slip = await post("alex", { action: "send", hand: true, episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
        await post("alex", { action: "overrule", id: slip.body.id, to: "back" });
        b = await heard(12500);
        check(!Object.values(b).flat().length, "told: by hand and put straight back, nobody hears", said(b));
        const h = await post("alex", { action: "send", hand: true, episode: EP, verb: "remove", about, takes: await takes(KRISTIN), puts: [] });
        check(!Object.values(await heard(3000)).flat().length, "told: by hand, held ten seconds");
        b = await heard(10000);
        const m2 = (await pool.query("SELECT moved FROM result_fixes WHERE id = $1", [h.body.id])).rows[0].moved;
        const who = (w) => seats.some((x) => x.user_id === W.users[w] && (m2[x.league_id]?.points[x.player_id] || m2[x.league_id]?.places[x.player_id]));
        check(b.alex.length === 0 && ["riley", "jordan"].every((w) => b[w].length === (who(w) ? 1 : 0)), "told: then whoever it moved, never whoever settled it", [m2, said(b)]);
        await post("alex", { action: "overrule", id: h.body.id, to: "back" });
        await heard(1500);
        await wipe();

        const riley = W.users.riley;
        await post("alex", { action: "ask", episode: EP, type: "idolPlayed", name: KRISTIN, of: riley });
        b = await heard();
        const o = (await read("riley")).opinions.at(-1);
        const notes = async (w) => (await people[w].call("GET", "/api/me/notifications")).body.notes.filter((n) => n.type === "opinion");
        check(b.riley.length === 1 && b.riley[0].title === "Alex asks about Ep 8" && b.riley[0].link === `${page}&asked=${o.id}`, "told: someone asked for a second opinion hears it", b.riley);
        check((await notes("riley"))[0]?.needs === true, "told: and it leads their bell", await notes("riley"));
        await post("riley", { action: "answer", id: o.id, answer: "no", words: "Just a Shot in the Dark" });
        b = await heard();
        check(b.alex.length === 1 && b.alex[0].title === "Riley says no" && b.alex[0].body.includes("Just a Shot in the Dark"), "told: whoever asked hears the answer", b.alex);
        check((await notes("riley")).length === 0, "told: and the question leaves the bell once it's answered");
        const then = b.alex[0].created_at.getTime();
        await post("riley", { action: "answer", id: o.id, answer: "no", words: "Just a Shot in the Dark" });
        b = await heard();
        check(b.alex.length === 1 && b.alex[0].created_at.getTime() === then, "told: the same answer again says nothing new");
        await sam(mark);
        await post("riley", { action: "ask", episode: EP, type: "idolPlayed", name: KRISTIN, of: W.users.sam });
        await sam(EP - 1);
        check((await notes("sam")).every((n) => !/idol/i.test(n.body)), "told: gone back behind it, the bell's words give nothing away", await notes("sam"));
      } finally {
        await sam(mark);
        await pool.query("DELETE FROM fact_disputes WHERE user_id = $1", [W.users.jordan]);
        await wipe();
      }
    });

    await run("refused", async () => {
      const no = async (who, body, status, what) => {
        const r = await post(who, { action: "send", episode: EP, verb: "add", takes: [], puts: [], ...body });
        check(r.status === status, `refused: ${what}`, r);
      };
      await no("riley", { puts: [{ name: "Nobody Here", type: "idolPlayed" }] }, 400, "someone not in the cast");
      await no("riley", { puts: [{ name: JELLY, type: "wonTheLottery" }] }, 400, "a moment the show hasn't got");
      await no("riley", { puts: [{ name: JELLY, type: "idolPlayed" }] }, 409, "what's there already");
      await no("riley", { episode: 99, puts: [{ name: JELLY, type: "idolPlayed" }] }, 403, "an episode they haven't seen");
      await no("sam", { hand: true, verb: "remove", takes: await takes(KRISTIN) }, 403, "a player, by hand");
      await no("riley", { takes: [{ id: "own:x:8|event|jelly|idolPlayed", name: JELLY, type: "idolPlayed" }] }, 409, "one only a game has, for everyone");
    });
  } finally {
    await extra(true).catch(() => {});
    await pool.query("DELETE FROM result_fixes WHERE season_id = $1", [W.seasonId]).catch(() => {});
    await pool.query("DELETE FROM result_opinions WHERE season_id = $1", [W.seasonId]).catch(() => {});
    await wipe().catch(() => {});
    await bot.close();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all passed", BASE);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
