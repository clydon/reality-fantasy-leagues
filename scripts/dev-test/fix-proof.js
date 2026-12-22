// One result put right through the real Episodes screen, on a throwaway copy of production (docs/PLAN-episodes-tab.md part 5): what moves, what
// doesn't, what each game's Recent changes and the desk's History say, who hears, and that Undo (on the desk, tapped) brings every total back.
//
//   before    every game's totals and places in the whole copy, and every result, written down (--out, git-ignored)
//   what if   --if="who:episode:remove:type[+type]" or "who:episode:add:type" (repeatable): what it would do, tried and rolled back, never sent
//   the fix   as the site's admin at 390: the person's card, the moment, "It was something else", what it was, "Fix it now, without a check".
//             Whoever else has the same two results that night is offered, and never taken
//   after     only what should move moved: each game scores as its own state does with that one result gone
//   undo      from the desk's History; then everything is what it was
//   told      the same sent by a player and settled by the admin: one row in the sender's bell, which says so again when it's undone
//
// A deliberate exception to CLAUDE.md's testing rule, as cards-proof.js's is: it writes real people's rows on the copy. So it refuses any
// database but a copy made for this run, on this machine, named restore_fix_<name>, dropped after. It prints game ids, seats (their number),
// points moved and paths; never a person's or a game's name. The frames are real people's games: they stay in --out.
//
//   node scripts/restore-leagues.js <backup> --into=restore_fix_<name>
//   the server on that copy (AUTH_DATABASE_URL), pushes, the AI keys, the bot's address and every outside service blank
//   BASE=http://localhost:3031 node scripts/dev-test/fix-proof.js --db=restore_fix_<name> --show=survivor --season=51 --episode=8 \
//     --who="Kristin Flickinger" --type=idolPlayed --was=playedShotInTheDark [--offered="Cristian Chavez"] [--if=...] [--out=.ui-atlas/fix-proof]
//
// Exits 1 on a failure. Run again on the same copy, it starts from how the copy stands.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const S = require("../../src/lib/game/state-logic.js");

const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const all = (k) => process.argv.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3));
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("fix-proof.js runs on a database on this machine only");
if (!/^restore_fix_\w+$/.test(arg("db"))) throw new Error("--db must be a throwaway copy made for this run (restore_fix_<name>): the proof writes real people's games there");
url.pathname = `/${arg("db")}`;
const [SHOW, SEASON, EP, WHO, TYPE, WAS] = [arg("show"), arg("season"), Number(arg("episode")), arg("who"), arg("type"), arg("was")];
if (!SHOW || !SEASON || !EP || !WHO || !TYPE || !WAS) throw new Error("say which result: --show --season --episode --who --type --was");
const OFFERED = all("offered");
const OUT = path.resolve(arg("out", ".ui-atlas/fix-proof"));
fs.mkdirSync(OUT, { recursive: true });

let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 600)})`}`);
};
const round = (n) => Math.round(Number(n) * 100) / 100;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A game's table: each seat's total and place as the game ranks it. */
function tableOf(state) {
  const s = S.migrateLeagueState(JSON.parse(JSON.stringify(state)));
  const rows = S.computeScores(s).map((r) => ({ id: r.playerId, total: round(r.total), key: S.rankKey(s, r) }));
  return Object.fromEntries(s.players.map((p, i) => {
    const r = rows.find((x) => x.id === p.id);
    return [i, r ? [r.total, 1 + rows.filter((x) => S.PickEmScoringStrategy.compareKeys(x.key, r.key) > 0).length] : null];
  }));
}
/** Where two values differ, as paths. */
function paths(a, b, at = "") {
  if (a === b || JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return [at || "(top)"];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => paths(a[k], b[k], at ? `${at}.${k}` : k));
}

(async () => {
  const pool = new Pool({ connectionString: url.toString() });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const season = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [SHOW, SEASON]))[0]?.id;
  if (!season) throw new Error("no such season on the copy");
  const admin = (await q(`SELECT id FROM "user" WHERE role = 'admin' ORDER BY "createdAt" LIMIT 1`))[0]?.id;
  const games = await q("SELECT id, couch_id FROM leagues WHERE settings->>'showId' = $1 AND settings->>'wikiSeason' = $2 AND deleted_at IS NULL ORDER BY id", [SHOW, SEASON]);
  const couch = games[0].couch_id;
  const seats = await q("SELECT m.league_id, m.user_id, m.player_id, m.role FROM league_memberships m WHERE m.league_id = ANY($1::uuid[]) ORDER BY m.league_id, m.user_id", [games.map((g) => g.id)]);

  /** Everything a fix could move, in every game of the copy. */
  const picture = async () => {
    const leagues = await q("SELECT id, state FROM leagues WHERE jsonb_typeof(state->'episodes') = 'array' ORDER BY id");
    const tables = {};
    for (const l of leagues) {
      try {
        tables[l.id] = tableOf(l.state);
      } catch (e) {
        tables[l.id] = `can't be scored: ${e.message}`;
      }
    }
    return {
      tables,
      states: Object.fromEntries(leagues.map((l) => [l.id, l.state])),
      results: Object.fromEntries((await q("SELECT id, status, applied, units, method, event_type, castaway_name FROM season_decisions ORDER BY id")).map(({ id, ...r }) => [id, r])),
      rulings: Object.fromEntries((await q("SELECT league_id, decision_id, keeps FROM league_rulings ORDER BY 1, 2")).map((r) => [`${r.league_id}:${r.decision_id}`, r.keeps])),
    };
  };
  const moved = (a, b) =>
    Object.keys(b.tables).flatMap((g) => {
      const [x, y] = [a.tables[g], b.tables[g]];
      if (typeof y === "string" || typeof x === "string") return x === y ? [] : [{ game: g, seat: "?", points: 0, place: null }];
      return Object.keys(y).filter((i) => JSON.stringify(x[i]) !== JSON.stringify(y[i])).map((i) => ({ game: g, seat: Number(i), points: round((y[i]?.[0] ?? 0) - (x[i]?.[0] ?? 0)), place: x[i]?.[1] === y[i]?.[1] ? null : [x[i]?.[1], y[i]?.[1]] }));
    });
  const say = (m) => (m.length ? m.map((x) => `game ${x.game} seat ${x.seat}: ${x.points > 0 ? "+" : ""}${x.points}${x.place ? `, place ${x.place.join(" to ")}` : ", same place"}`).join("; ") : "nothing");
  const put = (name, o) => fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(o, null, 1));

  // A session each on the copy, taken out at the end.
  const tokens = [];
  const sessionFor = async (user) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, user]);
    tokens.push(token);
    return encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  };
  const asker = (cookie) => async (method, p, body) => {
    const r = await fetch(BASE + p, { method, headers: { cookie: `better-auth.session_token=${cookie}`, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
    const text = await r.text();
    try {
      return { status: r.status, body: JSON.parse(text) };
    } catch {
      return { status: r.status, body: text.slice(0, 200) };
    }
  };
  const fixes = `/api/seasons/${season}/fixes?couch=${couch}`;
  const idOf = async (name, ep, type) => (await q("SELECT id FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND castaway_name = $3 AND COALESCE(applied->>'eventType', event_type) = $4 AND status = 'accepted'", [season, ep, name, type]))[0]?.id;
  // (Rows an earlier run left are none of this one's.)
  const old = (await q("SELECT key FROM notifications WHERE key LIKE 'fix:%'")).map((r) => r.key);
  const bell = (since) => q("SELECT user_id, type, key, title FROM notifications WHERE (created_at > $1 OR key LIKE 'fix:%') AND NOT (COALESCE(key, '') = ANY($2::text[])) ORDER BY created_at", [since, old]);
  const fixRow = async (id) => (await q("SELECT id, state, moved, settled_by, settled_how, change_id, takes, puts FROM result_fixes WHERE id = $1", [id]))[0];
  const settled = async (id, state) => {
    for (let i = 0; i < 120; i++) {
      const f = await fixRow(id);
      if (f?.state === state && (state !== "fixed" || f.moved)) return f;
      await wait(500);
    }
    throw new Error(`the fix never got to "${state}"`);
  };
  const lines = async (since) => q("SELECT league_id, kind, episode, detail FROM league_changes WHERE league_id = ANY($1::uuid[]) AND created_at > $2 ORDER BY created_at", [games.map((g) => g.id), since]);
  const now = async () => (await q("SELECT now() AS at"))[0].at;

  let browser = null;
  try {
    const cookie = await sessionFor(admin);
    const ask = asker(cookie);
    const me = await ask("GET", "/api/auth/get-session");
    if (me.body?.user?.id !== admin) throw new Error("the server isn't on this copy: start it with AUTH_DATABASE_URL pointing at it");

    const before = await picture();
    put("before", { tables: before.tables, results: before.results });
    const scored = Object.values(before.tables).filter((t) => typeof t !== "string").length;
    console.log(`before: ${scored} of ${Object.keys(before.tables).length} games scored, ${Object.keys(before.results).length} results; ${games.length} games on this season`);

    // What each of these would do, tried and rolled back.
    for (const [i, what] of all("if").entries()) {
      const [name, ep, verb, types] = what.split(":");
      const takes = [];
      if (verb === "remove") for (const type of types.split("+")) takes.push({ id: await idOf(name, Number(ep), type), name, type });
      const body = { episode: Number(ep), verb: verb === "add" ? "add" : "remove", about: { type: types.split("+")[0], names: [name] }, takes, puts: verb === "add" ? types.split("+").map((type) => ({ name, type })) : [] };
      const r = await ask("POST", fixes, { action: "try", ...body });
      check(r.status === 200, `what if ${i + 1} (${what}): it can be tried`, r.body);
      if (r.status !== 200) continue;
      const seatOf = (game, name) => before.states[game].players.findIndex((p) => p.name === name);
      const byName = Object.fromEntries((await q("SELECT id, name FROM leagues WHERE id = ANY($1::uuid[])", [games.map((g) => g.id)])).map((l) => [l.name, l.id]));
      console.log(`      points: ${r.body.games.flatMap((g) => g.players.map((p) => `game ${g.id} seat ${seatOf(g.id, p.name)}: ${p.delta > 0 ? "+" : ""}${p.delta}`)).join("; ") || "nothing"} · places: ${r.body.places.map((p) => `game ${byName[p.game]} seat ${seatOf(byName[p.game], p.name)}: ${p.from} to ${p.to}`).join("; ") || "none change"}${r.body.also.length ? ` · ${r.body.also.length} games may change too` : ""}`);
    }
    check(!paths(before.results, (await picture()).results).length && !moved(before, await picture()).length, "trying them wrote nothing");

    // ---------- the fix, through the screen ----------
    const at = await now();
    browser = await open({ width: 390, height: 844, motion: "reduce" });
    const { page } = browser;
    await page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: BASE }]);
    page.on("pageerror", (e) => check(false, "a page error", e.message));
    let n = 0;
    const shot = async (name) => {
      await wait(700);
      await page.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, "0")}-${name}.png`) });
    };
    const M = (type) => `[data-moment^="${EP}:${type}"]`;
    const card = `[data-everyone] [data-person="${WHO}"]`;
    const up = (sel) => page.locator(sel).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 90));
    await page.goto(`${BASE}/show/${season}/episodes?page=ep${EP}`, { waitUntil: "load", timeout: 180000 });
    await page.locator(card).first().waitFor({ timeout: 120000 });
    await shot("episode");
    await up(card);
    const numberWas = await page.locator(`${card} .type-num`).first().textContent();
    await shot("their-card");
    await page.locator(card).first().click();
    await page.locator(`[data-record-night] ${M(TYPE)}`).click();
    await page.locator('[data-moment-sheet="main"]').waitFor();
    await page.locator("[data-moment-sheet] [data-worth-game] .type-num").first().waitFor();
    await shot("the-moment");
    await page.locator('[data-fix="moment"]').click();
    await shot("what-was-it");
    await page.locator(`[data-moment-to="${WAS}"]`).click();
    await page.locator("[data-outcome] [data-moves] table, [data-outcome] [data-moves] p").first().waitFor();
    if (OFFERED.length) check((await page.locator("[data-twins], [data-linked]").count()) > 0, "whoever else has the same two that night is offered");
    await shot("the-outcome");
    const said = await page.locator("[data-outcome] [data-turns]").innerText().catch(() => "");
    const idWas = await idOf(WHO, EP, TYPE);
    const would = await ask("POST", fixes, { action: "try", episode: EP, verb: "moment", about: { type: TYPE, names: [WHO] }, takes: [{ id: idWas, name: WHO, type: TYPE }], puts: [] });
    check((await page.locator("[data-by-hand]").innerText()) === "Fix it now, without a check", "whoever runs the season may settle it now");
    await page.locator("[data-by-hand]").click();
    await page.locator("[data-moment-sheet]").waitFor({ state: "detached", timeout: 60000 });
    const id = (await q("SELECT id FROM result_fixes WHERE season_id = $1 ORDER BY created_at DESC LIMIT 1", [season]))[0]?.id;
    const f = await settled(id, "fixed");
    await page.locator('[data-lower-third="fixed"]').waitFor({ timeout: 30000 }).catch(() => check(false, "the page says Fixed"));
    await up(card);
    await shot("fixed");
    check((await page.locator(`${card} [data-chip="${TYPE}"]`).count()) === 0, "the wrong line is off their card");
    const numberNow = await page.locator(`${card} .type-num`).first().textContent();
    const num = (t) => Number(String(t).replace("−", "-").replace("+", ""));

    // ---------- only what should move moved ----------
    const after = await picture();
    put("after", { tables: after.tables, results: after.results });
    const did = moved(before, after);
    console.log(`it moved: ${say(did)}`);
    const touched = paths(before.results, after.results);
    check(touched.length > 0 && touched.every((p) => p.startsWith(idWas)), "one result changed, and it's that one", touched);
    check(f.takes.length === 1 && f.takes[0].id === idWas && !f.puts.length, "what was offered wasn't taken: the fix says one thing", [f.takes.length, f.puts.length]);
    for (const name of OFFERED) check(!!(await idOf(name, EP, TYPE)), "whoever was offered keeps theirs");
    check(did.every((m) => games.some((g) => g.id === m.game)), "no game on another season moved", did.map((m) => m.game));
    // The rule, said apart from the sync: the state as it was, less that one result, scored.
    const must = [];
    for (const g of games) {
      const s = JSON.parse(JSON.stringify(before.states[g.id]));
      const e = s.episodes.find((x) => x.number === EP);
      const who = s.castaways.find((c) => c.name === WHO)?.id;
      const had = e.scoringEvents.length;
      e.scoringEvents = e.scoringEvents.filter((ev) => !(ev.castawayId === who && ev.type === TYPE));
      check(had - e.scoringEvents.length === 1, `game ${g.id} had that result once`, had - e.scoringEvents.length);
      const t = tableOf(s);
      must.push(...Object.keys(t).filter((i) => JSON.stringify(t[i]) !== JSON.stringify(before.tables[g.id][i])).map((i) => ({ game: g.id, seat: Number(i), points: round(t[i][0] - before.tables[g.id][i][0]), place: t[i][1] === before.tables[g.id][i][1] ? null : [before.tables[g.id][i][1], t[i][1]] })));
    }
    check(JSON.stringify(must) === JSON.stringify(did), "each game scores as it does with that one result gone, and no other seat moved", { must, did });
    const flat = (o) => o.games.flatMap((g) => g.players.map((p) => p.delta)).sort().join();
    check(would.status === 200 && flat(would.body) === did.map((m) => m.points).filter(Boolean).sort().join() && would.body.places.length === did.filter((m) => m.place).length, "it did what the sheet said it would");
    check(num(numberNow) !== num(numberWas) && said.includes(numberNow.trim()), "their card's number is the one the sheet promised", [numberWas, numberNow]);

    // ---------- where it's written down ----------
    const recent = await lines(at);
    for (const g of games) {
      const own = recent.filter((r) => r.league_id === g.id && r.kind === "results.correction" && r.episode === EP);
      check(own.length === 1, `game ${g.id}: one line in its Recent changes`, own.length);
      const deltas = Object.fromEntries(Object.entries(own[0]?.detail?.deltas ?? {}).map(([p, d]) => [after.states[g.id].players.findIndex((x) => x.id === p), round(d)]));
      check(JSON.stringify(deltas) === JSON.stringify(Object.fromEntries(did.filter((m) => m.game === g.id && m.points).map((m) => [m.seat, m.points]))), `game ${g.id}: with everyone's points`, deltas);
    }
    check(!!f.change_id && f.settled_by === admin && f.settled_how === "hand", "settled by hand, by whoever runs it, with its line in the desk's History");
    await page.locator("[data-foot-changes]").click();
    await page.locator("[data-changes] [data-stands]").first().waitFor();
    await shot("changes");
    await page.goto(`${BASE}/desk/season/${season}/e/${EP}`, { waitUntil: "load" });
    const line = page.locator(`[data-history-line="${f.change_id}"]`).first();
    await line.waitFor({ timeout: 60000 });
    check(/fixed from the Episodes tab: 1 taken out/.test(await line.innerText()) && (await line.locator("[data-undo-desk]").count()) === 1, "the desk's History has it, with Undo");
    await line.scrollIntoViewIfNeeded();
    await shot("desk-history");

    // ---------- who hears ----------
    await wait(13000); // one settled by hand is held ten seconds
    const mayHear = new Set(did.map((m) => seats.find((s) => s.league_id === m.game && s.player_id === after.states[m.game].players[m.seat].id)?.user_id).filter((u) => u && u !== admin));
    const heard = await bell(at);
    check(heard.length === mayHear.size && heard.every((r) => r.key === `fix:${id}` && mayHear.has(r.user_id)), `the bell: ${mayHear.size} rows (everyone it moved but whoever settled it), and nothing else`, heard.map((r) => r.type));

    // ---------- undo, tapped on the desk ----------
    const undoAt = await now();
    await line.locator("[data-undo-desk]").click();
    await settled(id, "back");
    await page.locator(`[data-history-line="${f.change_id}"]:has-text("undone")`).first().waitFor({ timeout: 60000 }).catch(() => check(false, "History says undone"));
    await shot("desk-undone");
    await wait(2500);
    const back = await picture();
    put("back", { tables: back.tables, results: back.results });
    check(!paths(before.tables, back.tables).length, "undone: every total and every place in every game is what it was", moved(before, back));
    check(!paths(before.results, back.results).length && !paths(before.rulings, back.rulings).length, "undone: every result and house ruling too", paths(before.results, back.results));
    const left = games.flatMap((g) => paths(before.states[g.id], back.states[g.id]).map((p) => `${g.id} ${p}`));
    console.log(`      what a game's own state still shows of it: ${[...new Set(left.map((p) => p.split(" ")[1].replace(/\.\d+/g, "[]")))].join(", ") || "nothing"}`);
    check((await lines(undoAt)).filter((r) => r.kind === "results.correction").length === games.length, "undone: each game's Recent changes says it went back");
    check((await bell(undoAt)).length === mayHear.size, "undone: nobody new hears");

    // ---------- the same, sent by a player ----------
    const player = seats.find((s) => s.user_id !== admin && s.player_id)?.user_id;
    const them = asker(await sessionFor(player));
    const sentAt = await now();
    const body = { episode: EP, verb: "moment", about: { type: TYPE, names: [WHO] }, takes: [{ id: await idOf(WHO, EP, TYPE), name: WHO, type: TYPE }], puts: [] };
    const sent = await them("POST", fixes, { action: "send", ...body });
    check(sent.status === 200, "a player sends the same", sent.body);
    if (sent.status === 200) {
      check((await fixRow(sent.body.id)).state === "checking" && !moved(before, await picture()).length, "with nobody to check it, nothing changes yet");
      check((await them("POST", fixes, { action: "overrule", id: sent.body.id, to: "fixed" })).status === 403, "a player can't settle it");
      check((await ask("POST", fixes, { action: "overrule", id: sent.body.id, to: "fixed" })).status === 200, "whoever runs it settles it");
      await settled(sent.body.id, "fixed");
      check(JSON.stringify(moved(before, await picture())) === JSON.stringify(did), "it moves the same");
      await wait(13000);
      const rows = (await bell(sentAt)).filter((r) => r.key === `fix:${sent.body.id}`);
      const should = new Set([player, ...mayHear]);
      check(rows.length === should.size && rows.every((r) => should.has(r.user_id)) && /you were right/.test(rows.find((r) => r.user_id === player)?.title), `the bell: ${should.size} row, whoever sent it, and it says they were right`, rows.map((r) => r.type));
      check((await ask("POST", fixes, { action: "overrule", id: sent.body.id, to: "back" })).status === 200, "put back by hand");
      await wait(4000);
      const again = (await bell(sentAt)).filter((r) => r.key === `fix:${sent.body.id}`);
      check(again.length === should.size && again.every((r) => /undone/.test(r.title)), "the same row says it was undone", again.map((r) => r.type));
    }
    const end = await picture();
    check(!paths(before.tables, end.tables).length && !paths(before.results, end.results).length, "at the end every total, place and result is what it was", moved(before, end));
  } catch (e) {
    check(false, e.message.split("\n")[0], e.stack?.split("\n")[1]);
    await browser?.page.screenshot({ path: path.join(OUT, "failed.png") }).catch(() => {});
  } finally {
    await browser?.close();
    if (tokens.length) await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await pool.end();
  }
  console.log(bad ? `\n${bad} failed` : "\neverything passes");
  process.exitCode = bad ? 1 : 0;
})();
