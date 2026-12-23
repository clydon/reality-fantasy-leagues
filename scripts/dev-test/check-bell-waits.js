// Dev-only check: the bell and a final you were behind on (lane 6 part 65; sports/game-pushes.ts heldOn and pushWaited, notify-prefs.ts
// readNotes): someone who walked off mid-game with their clock running hears nothing as it ends, not even that it's over; the next
// morning, only that it's there to see; caught up (the score shown), how it went, once, as new. Somebody holding scores and live on
// nothing hears the held line at the final, as ever; somebody who shows scores and is live, or has no clock on it, how it went, at once. One
// watching it as if live hears nothing either. A phone hears one line a matchup (sports/bell-fold.ts foldPushes), as its bell's row says it.
// And the bell's dot counts what its list shows (a draft's turn already taken is no longer new). While he's behind, what's said of the game
// waits too: a friend's words in its thread reach his phone as who wrote, never what; a call made on it isn't pushed to him (it comes into
// his watch along at its moment); a player's log leaves the game out.
//
// Needs redesign-map-world.js up, its stand-in ESPN running, and the app at BASE:
//   node scripts/dev-test/redesign-map-world.js up --few --props --squares --shown=alex
//   BASE=http://localhost:3041 node scripts/dev-test/check-bell-waits.js [--shots=<dir>] [--keep]
// Its notices go when it ends (--keep leaves the morning's), and Alex and Riley are left holding scores again, live, with the game shown to Alex,
// as the world made them. No push leaves the machine: what would go to a phone is caught here (a friend's words by fake-push.js, a stand-in
// push service, with keys made for the run). --shots: the bell as each step leaves it, at 390.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
process.env.VAPID_PRIVATE_KEY = "";
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "..", "db"), "@": path.join(__dirname, "..", "..", "src") } });
const { api, open, BASE } = require("./browser");
const LEAGUE = "football/zt-scf";
const KEEP = process.argv.includes("--keep");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const SHOTS = arg("shots", "");

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  const { pushSportsFinals, pushWaited } = jiti("../../src/lib/server/sports/game-pushes.ts");
  const { sendPush } = jiti("../../src/lib/server/push-core.js");
  const { foldNotes } = jiti("../../src/lib/sports/bell-fold.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  const base = w.headers["x-gys-sports"];
  jiti("../../src/lib/server/sports/live-lines.ts").setLiveBase(base);
  const event = String(w.events.BK);
  const games = ["call", "few", "props", "bank", "squares", "night"].map((k) => w.games[`${k}BK`]).filter(Boolean);
  if (games.length < 3) throw new Error("too few games on Bills at Chiefs: bring the world up with --few --props --squares");
  const people = {};
  for (const k of ["alex", "jordan", "riley"]) {
    const user = `zt_nd_${k}`;
    const id = (await pool.query('SELECT id FROM "user" WHERE username = $1', [user])).rows[0].id;
    people[k] = { id, user, ...(await api({ user, pass: "zt-pass-12345", headers: w.headers })) };
  }
  const { alex, jordan, riley } = people;
  const ids = Object.values(people).map((p) => p.id);
  const wipe = () => pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[]) AND (key ~ '^sports(done|week|sq):' OR key LIKE 'dturn:%' OR key LIKE 'zt-waits:%')", [ids]);
  const list = async (p) => (await p.call("GET", "/api/me/notifications")).body.notes;
  const bell = async (p) => (await list(p)).filter((n) => n.type === "sportsFinal");
  const unread = async (p) => (await p.call("GET", "/api/me/home")).body.notes?.unread ?? null;
  const place = (p, x, clock = null) => p.call("POST", "/api/sports/places", { game: event, league: LEAGUE, place: x, clock });
  const show = (p, on) => p.call(on ? "POST" : "DELETE", "/api/sports/shown", { league: LEAGUE, event });
  const scores = (p, shown) => p.call("PUT", "/api/me/profile", { hideSportsScores: !shown });
  let bad = 0;
  const say = (ok, words, x) => {
    if (!ok) bad++;
    console.log(`${ok ? "ok  " : "FAIL"} ${words}${ok ? "" : ` ${JSON.stringify(x)?.slice(0, 700)}`}`);
  };
  const lines = (ns) => ns.map((n) => `${n.title} | ${n.body}`);
  const TOLD = /right|wrong|won\b|tied|\d+ (to|–|-) \d+|2nd|of \d/i;
  /** The bell on a phone, opened: its dot, then its list. */
  const shot = async (p, name) => {
    if (!SHOTS) return null;
    fs.mkdirSync(SHOTS, { recursive: true });
    const b = await open({ user: p.user, pass: "zt-pass-12345", headers: w.headers, motion: "off" });
    try {
      const home = b.page.waitForResponse((r) => /me(\/|%2F)home/.test(r.url()) && r.ok(), { timeout: 60_000 });
      await b.page.goto(`${BASE}/home`, { waitUntil: "load" });
      await home;
      const it = b.page.locator("[data-bell]").first();
      await it.waitFor({ timeout: 40_000 });
      await b.quiet(900, 20_000);
      const dot = Number(await it.getAttribute("data-unread"));
      await it.click();
      await b.page.locator("[data-notes-sheet]").waitFor({ timeout: 20_000 });
      await b.quiet(900, 20_000);
      await b.page.waitForTimeout(700);
      const words = (await b.page.locator("[data-notes-sheet]").innerText()).replace(/\s*\n+\s*/g, " · ");
      await b.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
      return { dot, words, fresh: await b.page.locator('[data-notes-band="new"] [data-note]').count() };
    } finally {
      await b.close();
    }
  };
  // What each phone would hear: a push's words as they'd arrive (a matchup's one line, the held ones where it's held), and none that only goes to
  // the bell.
  const pushed = [];
  const send = async (db, users, type, message, o = {}) => {
    const said = {};
    const out = await sendPush(db, users, type, typeof message === "function" ? async (r) => (said[r.userId] = await message(r)) : message, o);
    if (typeof message !== "function") for (const u of users) said[u] = message;
    for (const [u, m] of Object.entries(said)) if (m && !m.bellOnly) {
      const heard = m.push || (m.pushSafe && m.safe ? m.safe : m);
      pushed.push({ who: Object.keys(people).find((k) => people[k].id === u) ?? u, title: heard.title, body: heard.body });
    }
    return out;
  };
  /** How many of his games on it a page would tell him are over (each game's own read, and the league's list of his results). */
  const toldOver = async (p) => {
    const pages = await Promise.all(games.map(async (g) => (await p.call("GET", `/api/seasons/${g.seasonId}/games?only=${g.leagueId}`)).body.games?.[0]?.over));
    const rows = (await p.call("GET", `/api/sports/results?league=${encodeURIComponent(LEAGUE)}`)).body.results?.filter((x) => games.some((g) => g.leagueId === x.leagueId)) ?? [];
    return pages.filter(Boolean).length + rows.filter((x) => x.over || x.picks.some((y) => y.outcome !== "waiting")).length;
  };
  const heard = (who) => pushed.filter((x) => x.who === who);
  /** What each phone gets of a friend's words in the game's thread, and of a call made on it: Alex as he is, Sam live and showing scores, Jordan
   *  holding them. Couch chat's on every message for the while: on Skip possible spoilers, as it is until it's changed, one held isn't pushed at all. */
  const talk = async (first) => {
    const { notifyLeagueChat, pushLiveCall } = jiti("../../src/lib/server/push-events.ts");
    const core = jiti("../../src/lib/server/push-core.js");
    const sam = { id: (await pool.query("SELECT id FROM \"user\" WHERE username = 'zt_nd_sam'")).rows[0].id, ...(await api({ user: "zt_nd_sam", pass: "zt-pass-12345", headers: w.headers })) };
    const { couch_id: couchId } = (await pool.query("SELECT couch_id FROM leagues WHERE id = $1", [games[0].leagueId])).rows[0];
    const push = await require("./fake-push").start();
    const keys = require("web-push").generateVAPIDKeys();
    Object.assign(process.env, { VAPID_PRIVATE_KEY: keys.privateKey, NEXT_PUBLIC_VAPID_PUBLIC_KEY: keys.publicKey, VAPID_SUBJECT: "mailto:zt@example.com" });
    core._setWebPushForTests({});
    const on = { alex: alex.id, jordan: jordan.id, sam: sam.id };
    const { rows: chat } = await pool.query("SELECT user_id, chat_notify FROM couch_members WHERE couch_id = $1 AND user_id = ANY($2::text[])", [couchId, Object.values(on)]);
    try {
      await scores(sam, true);
      await pool.query("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1 AND user_id = ANY($2::text[])", [couchId, Object.values(on)]);
      for (const [k, id] of Object.entries(on)) {
        const x = push.subscription(k);
        await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent) VALUES ($1, $2, $3, $4, 'zt bell check')", [id, x.endpoint, x.p256dh, x.auth]);
        await pool.query("INSERT INTO sports_watching (couch_id, game_id, user_id, league) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", [couchId, event, id, LEAGUE]);
      }
      notifyLeagueChat({ messageId: "0", authorId: riley.id, authorName: "Riley", text: "TOUCHDOWN BILLS, 24 to 17", couchId, league: LEAGUE, event, eventName: "Bills at Chiefs" });
      await push.until((got) => got.length >= 3);
      const words = Object.fromEntries(Object.keys(on).map((k) => [k, push.of(k).map((x) => x.body)]));
      push.clear();
      await pool.query("DELETE FROM notifications WHERE key LIKE $1", [`livecall:${couchId}:${event}:%`]);
      await pushLiveCall({ couchId, league: LEAGUE, event, leagueId: games[0].leagueId, seasonId: games[0].seasonId, byUserId: riley.id, byName: "Riley", text: "Do the Bills hold on?" });
      const calls = Object.fromEntries(Object.keys(on).map((k) => [k, push.of(k).map((x) => x.body)]));
      if (first) say(words.jordan.length === 1 && !/TOUCHDOWN/.test(words.jordan[0]), "a friend's words: someone holding scores hears who wrote, as ever", words);
      say(words.sam.length === 1 && /TOUCHDOWN/.test(words.sam[0]) && calls.sam.length === 1, "someone live who shows scores hears them, and the call", [words, calls]);
      return { words: words.alex, calls: calls.alex };
    } finally {
      for (const c of chat) await pool.query("UPDATE couch_members SET chat_notify = $3 WHERE couch_id = $1 AND user_id = $2", [couchId, c.user_id, c.chat_notify]);
      await pool.query("DELETE FROM push_subscriptions WHERE user_agent = 'zt bell check'");
      await pool.query("DELETE FROM sports_watching WHERE couch_id = $1 AND game_id = $2 AND user_id = ANY($3::text[])", [couchId, event, Object.values(on)]);
      await pool.query("DELETE FROM notifications WHERE key LIKE $1", [`livecall:${couchId}:${event}:%`]);
      process.env.VAPID_PRIVATE_KEY = "";
      core._setWebPushForTests({});
      await scores(sam, false);
      await push.down();
    }
  };
  /** How many games a player's log lists for each, with one line of this game's kept for them. */
  const logged = async () => {
    const seasonId = games[0].seasonId;
    const { episode } = (await pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [seasonId, event])).rows[0];
    await pool.query("INSERT INTO game_lines (season_id, episode, provider, athlete, name, team, tables, event_id) VALUES ($1, $2, 'zt', 'zt1', 'ZT Receiver', 'Bills', $3::jsonb, $4)", [seasonId, episode, JSON.stringify([{ name: "receiving", labels: ["REC", "YDS", "TD"], values: ["8", "112", "2"] }]), event]);
    try {
      return Object.fromEntries(await Promise.all(Object.entries(people).map(async ([k, p]) => [k, (await p.call("GET", `/api/seasons/${seasonId}/player-log?name=ZT%20Receiver`)).body.games?.length])));
    } finally {
      await pool.query("DELETE FROM game_lines WHERE season_id = $1 AND provider = 'zt'", [seasonId]);
    }
  };
  const finals = (only = games) => pushSportsFinals({ only: only.map((g) => g.leagueId), providers: sportsProviders({ base }), send });
  try {
    await wipe();
    await scores(alex, true);
    await scores(riley, true);
    for (const p of [alex, riley, jordan]) {
      await show(p, false);
      await place(p, null);
    }
    // Alex left at the 2nd quarter two hours ago with his clock running: by itself it has run on past the end.
    const wall = Date.now() - 120 * 60_000;
    const at = wall - 330 * 60_000 + 120 * 60_000;
    const left = [{ wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, { mode: "synced", at, wall, running: true }];
    await place(alex, ...left);
    const before = await unread(alex);
    const told = await finals();
    say(told.games === games.length, `the finals told: ${told.games} of ${games.length} games`, told);
    const kept = (await pool.query("SELECT safe FROM notifications WHERE user_id = $1 AND key ~ '^sports(done|week|sq):'", [alex.id])).rows;
    say(kept.length === games.length && kept.every((r) => r.safe.wait), "walked off: every one of them kept, waiting", kept);
    say(!heard("alex").length, "his phone hears nothing", heard("alex"));
    say(!(await bell(alex)).length, "nothing in the bell", lines(await bell(alex)));
    say((await unread(alex)) === before, "nor in its count", [before, await unread(alex)]);
    say((await toldOver(alex)) === 0 && (await toldOver(riley)) > 0, "nor do his picks' own pages say it's over (someone live's do)", [await toldOver(alex), await toldOver(riley)]);
    const walked = await shot(alex, "1-walked-off");
    if (walked) say(walked.dot === before && !/Bills at Chiefs is over|Results ready|You were|hidden/.test(walked.words), "nor on his phone's bell", walked);
    const j = await bell(jordan);
    say(j.length >= 3 && j.every((n) => n.held && !n.waited) && lines(j).some((l) => /hidden/.test(l)), "someone holding scores hears it's over, as ever", lines(j));
    say(heard("jordan").length === foldNotes(j).length && heard("jordan").every((x) => !TOLD.test(`${x.title} ${x.body}`)), `his phone too, one line for them all, never how it went: ${lines(heard("jordan")).join(" / ")}`, heard("jordan"));
    const r = await bell(riley);
    say(r.length >= 3 && r.every((n) => !n.held && n.unread) && lines(r).some((l) => /You were (right|wrong)/.test(l)), "someone live who shows scores hears how it went at once", lines(r));
    say(heard("riley").length === foldNotes(r).length && heard("riley").some((x) => TOLD.test(`${x.title} ${x.body}`)), `his phone too, his picks in one line: ${lines(heard("riley")).join(" / ")}`, heard("riley"));
    await shot(riley, "2-live");

    // What's said of the game meanwhile.
    const said = await talk(true);
    say(said.words.length === 1 && /Riley wrote in Bills at Chiefs/.test(said.words[0]) && !/TOUCHDOWN/.test(said.words[0]), `his phone hears who wrote, never what: ${said.words[0]}`, said);
    say(!said.calls.length, "and no call made on it live", said.calls);
    const log = await logged();
    say(log.alex === 0 && log.jordan === 0 && log.riley === 1, "a player's log leaves the game out for him, and for someone holding scores; someone live has it", log);
    await place(alex, null);
    const back = await talk();
    say(/TOUCHDOWN/.test(back.words[0] ?? "") && back.calls.length === 1 && (await logged()).alex === 1, "live again: all of it", back);
    await place(alex, ...left);

    // The next morning.
    const morning = Number(kept[0].safe.wait.morning);
    say(new Date(morning).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) === "9:00 AM", `the morning after is ${new Date(morning).toISOString()}`);
    pushed.length = 0;
    await pushWaited({ users: [alex.id], send });
    say(!pushed.length, "not told before it", pushed);
    await pool.query("UPDATE notifications SET safe = jsonb_set(safe, '{wait,morning}', to_jsonb($2::numeric)) WHERE user_id = $1 AND safe ? 'wait'", [alex.id, Date.now() - 1000]);
    await pushWaited({ users: [alex.id], send });
    await pushWaited({ users: [alex.id], send });
    say(pushed.length === 1 && /is over$/.test(pushed[0].title) && !TOLD.test(`${pushed[0].title} ${pushed[0].body}`), `his phone hears one line, once: ${pushed.map((p) => `${p.title} | ${p.body}`).join(" / ")}`, pushed);
    const m = await bell(alex);
    say(m.length === games.length && m.every((n) => n.held && n.waited && n.unread) && !lines(m).some((l) => /hidden/.test(l) || TOLD.test(l)), "the bell says it's there to see, never how it went", lines(m));
    console.log(lines(m).map((l) => `       ${l}`).join("\n"));
    if (KEEP) return;
    const next = await shot(alex, "3-next-morning");
    // (The new row alone: an older one may say a place of another kind, "Riley's draft has started · you're 2nd".)
    if (next) say(/Bills at Chiefs is over/.test(next.words) && next.fresh === 1 && !TOLD.test(next.words.split(" · EARLIER")[0].replace(/\d+[mhd]\b/g, "")), `on his phone, one row: ${next.words.slice(0, 90)}`, next);
    await show(alex, true);
    const s = await bell(alex);
    say(s.length === games.length && s.every((n) => !n.held), "shown: how each went", lines(s));
    console.log(lines(s).map((l) => `       ${l}`).join("\n"));

    // The score shown with a clock still kept behind on it: they've chosen to know, so it's told as it ends.
    await wipe();
    pushed.length = 0;
    await place(alex, ...left);
    await finals([w.games.callBK]);
    const t = await bell(alex);
    say(t.length === 1 && !t[0].held && heard("alex").length === 1, "the score shown, a clock left behind on it: told as it ends", lines(t));

    // Watching it as if live, no clock kept yet: nothing.
    await wipe();
    pushed.length = 0;
    await show(alex, false);
    await place(alex, null);
    await alex.call("POST", "/api/sports/recordings", { game: event, league: LEAGUE, on: true });
    await finals([w.games.callBK]);
    say(!(await bell(alex)).length && !heard("alex").length, "watching it as if live: nothing told", [lines(await bell(alex)), heard("alex")]);
    await alex.call("POST", "/api/sports/recordings", { game: event, league: LEAGUE, on: false });

    // Caught up the same night, the bell looked at in between: new from when they did.
    await wipe();
    pushed.length = 0;
    await place(alex, ...left);
    await finals([w.games.callBK]);
    await alex.call("POST", "/api/me/notifications", { read: true });
    await new Promise((x) => setTimeout(x, 1500));
    say(!(await bell(alex)).length, "again: nothing while behind");
    await show(alex, true);
    await place(alex, null);
    const c = await bell(alex);
    say(c.length === 1 && c[0].unread && !c[0].held, `caught up: ${lines(c)[0]}, and it's new`, c);
    say((await unread(alex)) === (await list(alex)).filter((n) => n.unread).length, "and the dot counts it");
    const caught = await shot(alex, "4-caught-up");
    if (caught) say(caught.dot > 0 && /You were (right|wrong)/.test(caught.words), "on his phone too", caught);

    // The dot over an empty list: a draft's turn already taken, a reminder whose moment has gone, are no longer in the list, so not new either.
    await wipe();
    await alex.call("POST", "/api/me/notifications", { read: true });
    await new Promise((x) => setTimeout(x, 1200));
    const drafted = (await pool.query("SELECT l.id, (l.state->>'draftPicksMade')::int AS made FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND (l.state->>'draftPicksMade')::int > 0 LIMIT 1", [alex.id])).rows[0];
    const gone = [["draftTurn", "wremind:00000000-0000-4000-8000-000000000001:3:1000", "Claims due at 8:00 PM"]];
    if (drafted) gone.push(["draftTurn", `dturn:${drafted.id}:1`, "Your turn in the draft"]);
    for (const [type, key, title] of gone) await pool.query("INSERT INTO notifications (user_id, type, key, title, body, link) VALUES ($1, $2, $3, $4, '', '/home')", [alex.id, type, key, title]);
    say((await list(alex)).filter((n) => n.unread).length === 0 && (await unread(alex)) === 0, `no dot over an empty list (${gone.length} gone by)`, [(await list(alex)).filter((n) => n.unread).length, await unread(alex)]);
    await pool.query("INSERT INTO notifications (user_id, type, key, title, body, link) VALUES ($1, 'memberJoined', 'zt-waits:1', 'Riley joined', '', '/home')", [alex.id]);
    say((await unread(alex)) === 1 && (await list(alex)).filter((n) => n.unread).length === 1, "one that stands beside them: one", await unread(alex));
    const dot = await shot(alex, "5-dot");
    if (dot) say(dot.dot === 1 && dot.fresh === 1, "on his phone, a dot and its one row", dot);
    await pool.query("DELETE FROM notifications WHERE user_id = $1 AND key LIKE 'wremind:00000000-%'", [alex.id]);
  } finally {
    if (!KEEP) {
      await wipe();
      await pool.query("DELETE FROM notifications WHERE user_id = $1 AND key LIKE 'wremind:00000000-%'", [alex.id]);
      await place(alex, null);
      await show(alex, true);
      await scores(alex, false);
      await scores(riley, false);
    }
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
