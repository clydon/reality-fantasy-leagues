// Dev-only check: the bell and a final you were behind on (lane 6 part 65; sports/game-pushes.ts heldOn and pushWaited, notify-prefs.ts
// readNotes): someone who walked off mid-game with their clock running hears nothing as it ends, not even that it's over; the next
// morning, only that it's there to see; caught up (the score shown), how it went, once, as new. Somebody holding scores and live on
// nothing hears the held line at the final, as ever.
//
// Needs redesign-map-world.js up with Alex showing scores, its stand-in ESPN running, and the app at BASE:
//   node scripts/dev-test/redesign-map-world.js up --few --props --bank --squares --night --off=alex --shown=alex
//   BASE=http://localhost:3028 node scripts/dev-test/check-bell-waits.js [--keep]
// Its notices go when it ends (--keep leaves the morning's, to look at: sports-types-shots.js --who=alex --views=bell), and Alex is left
// live with the game shown, as --shown had it. Nothing is pushed: the sender's pushes are handed to a stand-in.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
process.env.VAPID_PRIVATE_KEY = "";
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "..", "db"), "@": path.join(__dirname, "..", "..", "src") } });
const { api } = require("./browser");
const LEAGUE = "football/zt-scf";
const KEEP = process.argv.includes("--keep");

(async () => {
  const w = JSON.parse(fs.readFileSync(".ui-atlas/redesign-map/world.json", "utf8"));
  const { pushSportsFinals, pushWaited } = jiti("../../src/lib/server/sports/game-pushes.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  const base = w.headers["x-gys-sports"];
  jiti("../../src/lib/server/sports/live-lines.ts").setLiveBase(base);
  const event = String(w.events.BK);
  const games = ["call", "few", "props", "bank", "squares", "night"].map((k) => w.games[`${k}BK`]).filter(Boolean);
  const people = { alex: null, jordan: null };
  for (const k of Object.keys(people)) {
    const id = (await pool.query('SELECT id FROM "user" WHERE username = $1', [w.people[k]])).rows[0].id;
    people[k] = { id, ...(await api({ user: w.people[k], pass: w.password, headers: w.headers })) };
  }
  const { alex, jordan } = people;
  const ids = [alex.id, jordan.id];
  const wipe = () => pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[]) AND key ~ '^sports(done|week|sq):'", [ids]);
  const bell = async (p) => (await p.call("GET", "/api/me/notifications")).body.notes.filter((n) => n.type === "sportsFinal");
  const unread = async (p) => (await p.call("GET", "/api/me/home")).body.notes?.unread ?? null;
  const place = (p, clock = null) => alex.call("POST", "/api/sports/places", { game: event, league: LEAGUE, place: p, clock });
  const show = (on) => alex.call(on ? "POST" : "DELETE", "/api/sports/shown", { league: LEAGUE, event });
  let bad = 0;
  const say = (ok, words, x) => {
    if (!ok) bad++;
    console.log(`${ok ? "ok  " : "FAIL"} ${words}${ok ? "" : ` ${JSON.stringify(x).slice(0, 600)}`}`);
  };
  const lines = (ns) => ns.map((n) => `${n.title} | ${n.body}`);
  const TOLD = /right|wrong|won|tied|\d+ (to|–|-) \d+|2nd|of \d/i;
  try {
    await wipe();
    await show(false);
    // Left at the 2nd quarter two hours ago with the clock running: by itself it has run on past the end.
    const wall = Date.now() - 120 * 60_000;
    const at = wall - 330 * 60_000 + 120 * 60_000;
    await place({ wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, { mode: "synced", at, wall, running: true });
    const before = await unread(alex);
    const told = await pushSportsFinals({ only: games.map((g) => g.leagueId), providers: sportsProviders({ base }) });
    say(told.games === games.length, `the finals told: ${told.games} of ${games.length} games`, told);
    const kept = (await pool.query("SELECT safe FROM notifications WHERE user_id = $1 AND key ~ '^sports(done|week|sq):'", [alex.id])).rows;
    say(kept.length === games.length && kept.every((r) => r.safe.wait), "walked off: every one of them kept, waiting", kept);
    say(!(await bell(alex)).length, "and none in the bell", lines(await bell(alex)));
    say((await unread(alex)) === before, "nor in its count", [before, await unread(alex)]);
    const j = await bell(jordan);
    say(j.length >= 3 && j.every((n) => n.held && !n.waited) && lines(j).some((l) => /hidden/.test(l)), "someone holding scores hears it's over, as ever", lines(j));

    // The next morning.
    const morning = Number(kept[0].safe.wait.morning);
    say(new Date(morning).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) === "9:00 AM", `the morning after is ${new Date(morning).toISOString()}`);
    const pushed = [];
    const send = async (_p, users, _t, m) => (pushed.push(m), { sent: users.length, removed: 0, kept: 0 });
    say(!(await pushWaited({ users: [alex.id], send })).told, "not told before it");
    await pool.query("UPDATE notifications SET safe = jsonb_set(safe, '{wait,morning}', to_jsonb($2::numeric)) WHERE user_id = $1 AND safe ? 'wait'", [alex.id, Date.now() - 60_000]);
    await pushWaited({ users: [alex.id], send });
    await pushWaited({ users: [alex.id], send });
    say(pushed.length === 1 && /is over$/.test(pushed[0].title) && !TOLD.test(`${pushed[0].title} ${pushed[0].body}`.replace(/^\S+ at \S+/, "")), `the phone hears one line, once: ${pushed.map((p) => `${p.title} | ${p.body}`).join(" / ")}`, pushed);
    const m = await bell(alex);
    say(m.length === games.length && m.every((n) => n.held && n.waited && n.unread) && !lines(m).some((l) => /hidden/.test(l) || TOLD.test(l.replace(/^\S+ at \S+/, ""))), "the bell says it's there to see, never how it went", lines(m));
    console.log(lines(m).map((l) => `       ${l}`).join("\n"));
    if (KEEP) return;
    await show(true);
    const s = await bell(alex);
    say(s.length === games.length && s.every((n) => !n.held), "shown: how each went", lines(s));
    console.log(lines(s).map((l) => `       ${l}`).join("\n"));

    // The score shown with a clock still kept behind on it: they've chosen to know, so it's told as it ends.
    await wipe();
    await place({ wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, { mode: "synced", at, wall, running: true });
    await pushSportsFinals({ only: [w.games.callBK.leagueId], providers: sportsProviders({ base }) });
    const t = await bell(alex);
    say(t.length === 1 && !t[0].held && !(await pool.query("SELECT 1 FROM notifications WHERE user_id = $1 AND safe ? 'wait'", [alex.id])).rows.length, "the score shown, a clock left behind on it: told as it ends", lines(t));

    // Caught up the same night, the bell looked at in between: new from when they did.
    await wipe();
    await show(false);
    await place({ wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, { mode: "synced", at, wall, running: true });
    await pushSportsFinals({ only: [w.games.callBK.leagueId], providers: sportsProviders({ base }) });
    await alex.call("POST", "/api/me/notifications", { read: true });
    await new Promise((r) => setTimeout(r, 1500));
    say(!(await bell(alex)).length, "again: nothing while behind");
    await show(true);
    await place(null);
    const c = await bell(alex);
    say(c.length === 1 && c[0].unread && !c[0].held, `caught up: ${lines(c)[0]}, and it's new`, c);
  } finally {
    if (!KEEP) {
      await wipe();
      await place(null);
      await show(true);
    }
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
