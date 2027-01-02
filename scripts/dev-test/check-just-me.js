/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the check that nobody on a couch can tell somebody's watching with the couch's switch off (Just me: src/new/just-me.ts; docs/design-round/
// one-room-shape.md). Sam's phone is the app's own page in a browser (page-here.js: no server, no build), on a recorded game played as if it's on
// (sport-live-fixture.js) and on an episode; Riley, on the same couch, asks every address the app answers (every-door.js) and each answer is searched for Sam.
// Asked before Sam does anything too, since a couch says his name in plenty of places: what's looked for is any more of him than there was. And Casey, who runs
// the site and could be on the couch as well, looks at the desk's list of who's been here: there's nothing of it, not even that he's watching.
//
//   before    Sam's said I'm in for a game that hasn't started. He opens its watch along: Riley's told (so the search can see him), then he turns the couch off,
//             and it's as if he'd never said so; still off as the game kicks off
//   game      in it live with the couch off, past his place being kept: he types, answers what the app asks beside the two computer players, and adds a Reddit
//             thread. Nothing of it is on anybody's phone or in the couch's rows, nor told by his laptop, left open on it as the couch's. Left and opened again,
//             by its page: still just him. The couch on: there he is, by every way at once, and what he said alone isn't there. Off again: gone, and not "dropped
//             off" either
//   door      Jordan goes in by Just me on the game's page, and Alex by the one on Watch from, neither having been in it with the couch
//   show      an episode's watch along, by Just me at its start; the couch on, and off again
//
//   node scripts/dev-test/check-just-me.js [--only=game,show] [--shots=<dir> [--also=360x740,320x640]] [--width=412] [--height=760] [--port=3179]
//             --also: each picture at these sizes too, the same page a moment later
//   node scripts/dev-test/check-just-me.js --propped[=here,place,screen,admin,mark,show,say,answer,thread]   each way the couch is told, left on, one at a time, in a copy
//             of the source (page-here.js --root): the check has to say so. A minute and a half to five each
//
// Needs .env.local's own local database, migrated; new-fixture.js's couch is made on it and taken away after. Exit 1 on a failure. About seven minutes.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) || true : d;
};
const HERE = path.join(__dirname, "..", "..");
const PORT = Number(arg("port", "3179"));

// ---------- each way they're told, left on ----------

const LIVE = "src/new/sports/live-view.tsx";
const REAL = `useCurrentCouch(useHome().data)?.id ?? null`;
/** What would tell the couch, as it would be if it were forgotten: the source changed so, the part of the check that has to notice, and what it says then. */
const PROPS = {
  here: {
    what: "his phone goes on saying where he is, every five seconds",
    edits: [
      [LIVE, `  const roomRead = useLeagueRoom(p.league, p.room);\n`, `  const told_ = ${REAL};\n  const roomRead = useLeagueRoom(p.league, told_);\n`],
      [LIVE, `  useOnGame(p.league, p.room, p.event, () =>`, `  useOnGame(p.league, told_, p.event, () =>`],
    ],
    only: "game",
    // (The server wouldn't tell them now either: `screen`.)
    says: /his phone says nothing of it/,
  },
  place: {
    what: "his place in the game is kept as anybody's",
    edits: [["src/new/sports/place.ts", `(v && just ? { ...v, just } : v)`, `(v && just ? { ...v } : v)`]],
    only: "game",
    says: /nothing on Riley's phone/,
  },
  screen: {
    what: "his laptop, still open on it with the couch, is taken at its word",
    edits: [["src/lib/server/sports/here.ts", ' AND NOT ${JUST_ME("u.id", "$2")} AS shares', " AND $2::text IS NOT NULL AS shares"]],
    only: "game",
    says: /his laptop/,
  },
  admin: {
    what: "the page he's on goes with everything his phone asks, for the admin's list of who's been here",
    edits: [["src/new/just-me.ts", `  const alone = aloneAt(window.location.href);\n  let m`, `  const alone = null as "game" | "episode" | null;\n  let m`]],
    only: "show",
    says: /the admin's list/,
  },
  mark: {
    what: "I'm in, and I'm watching, stay as they were",
    edits: [["src/new/data.ts", `body: { league, game, on, ...(on ? {} : { everywhere: true }) }`, `body: { league, game: on ? game : "zt-none", on, ...(on ? {} : { everywhere: true }) }`]],
    only: "before",
    says: /nothing on Riley's phone|never said he was in/,
  },
  show: {
    what: "an episode is open on the couch",
    edits: [["src/new/show/watch-along.tsx", `  const couchId = just ? null : theirs;`, `  const couchId = theirs;`]],
    only: "show",
    says: /nothing on Riley's phone/,
  },
  say: {
    what: "what he types goes to the couch's room",
    edits: [
      [LIVE, `  const act = useRoomActions(p.league, p.room);`, `  const act = useRoomActions(p.league, ${REAL});`],
      [LIVE, `    if (p.just) return sayAlone(p.event, t, moment);\n`, ``],
    ],
    only: "game",
    says: /nothing on Riley's phone|nothing of his is the couch's/,
  },
  answer: {
    what: "what he answers goes to the couch's calls",
    edits: [
      ["src/new/sports/midgame/use-midgame.ts", `  const { league, event, game, sides, moment, seen: toldTo, over, drawing, paused, couchId, just, meId, made } = o;`, `  const { league, event, game, sides, moment, seen: toldTo, over, drawing, paused, meId, made } = o;\n  const [couchId, just] = [o.couchId ?? useCurrentCouch(useHome().data)?.id ?? null, false];`],
      ["src/new/sports/midgame/use-midgame.ts", `import { answersApi, midWaiting, useAfterReveal,`, `import { useCurrentCouch, useHome, answersApi, midWaiting, useAfterReveal,`],
    ],
    only: "game",
    says: /nothing on Riley's phone|nothing of his is the couch's/,
  },
  thread: {
    what: "a Reddit thread he adds is the couch's",
    edits: [["src/new/data.ts", `couch: mine ? null : couchId, link`, `couch: couchId, link`]],
    only: "game",
    says: /nothing of his is the couch's|the thread on Riley's/,
  },
};

if (arg("propped")) {
  const { spawnSync } = require("child_process");
  const want = arg("propped") === true ? Object.keys(PROPS) : String(arg("propped")).split(",");
  let bad = 0;
  for (const name of want) {
    const p = PROPS[name];
    if (!p) throw new Error(`no way called ${name}: ${Object.keys(PROPS).join(", ")}`);
    const root = path.join(HERE, ".ui-atlas", "propped", `just-me-${name}`);
    fs.rmSync(root, { recursive: true, force: true });
    for (const d of ["src", "db", "tests/fixtures"]) fs.cpSync(path.join(HERE, d), path.join(root, d), { recursive: true });
    for (const [f, from, to] of p.edits) {
      const file = path.join(root, f);
      const src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      if (src.split(from).length !== 2) throw new Error(`${name}: what stops it isn't in ${f} once any more: ${from.slice(0, 80)}`);
      fs.writeFileSync(file, src.replace(from, () => to));
    }
    const t0 = Date.now();
    // (Its routes too, not only its pages: said here, since in-process.js reads it as it's loaded, before page-here.js would have said so.)
    const env = { ...process.env, IN_PROCESS_ROOT: root };
    const r = spawnSync(process.execPath, [__filename, `--only=${p.only}`, `--port=${PORT}`, `--root=${root}`, `--until=${name}`], { cwd: HERE, encoding: "utf8", maxBuffer: 1 << 26, env });
    // (One that stopped half way said nothing of it.)
    const fails = r.stdout.split("\n").filter((l) => l.startsWith("FAIL") && !l.startsWith("FAIL  it stopped"));
    const hit = fails.find((l) => p.says.test(l));
    const seen = r.status !== 0 && !!hit;
    if (!seen) bad++;
    console.log(`${seen ? "PASS" : "FAIL"}  left on: ${p.what} (${Math.round((Date.now() - t0) / 1000)} s)\n        ${seen ? hit.slice(0, 260) : `the check said nothing of it: ${(fails[0] ?? r.stdout.split("\n").find((l) => l.startsWith("FAIL")) ?? (r.stderr || r.stdout).trim().split("\n").slice(-3).join(" / ")).slice(0, 500)}`}`);
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(bad ? `\n${bad} of ${want.length} could be left on and nothing would say so` : `\nevery one of ${want.length} noticed`);
  process.exit(bad ? 1 : 0);
}

process.env.BASE = `http://127.0.0.1:${PORT}`;
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const along = require("./show-where");
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");
const { everyDoor } = require("./every-door");
const { phone, unphone } = require("./in-process");
const { bounds } = require("./espn-replay");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(HERE, "src"), "@db": path.join(HERE, "db") } });
const MIN = 60_000;
/** How long ago the recorded game began by its own times: past every moment of it gone to here, since the app asks nothing about a moment later than now. */
const AGO = 125;
/** How far into it he comes, and its breaks the app may ask at (minutes from its first play). */
const INTO = 30;
const BREAKS = [36.25, 46.65, 66.17, 91.9, 110.9];
/** Every time in a recording moved by `by`: the game really is on now, to whatever asks. */
const moved = (x, by) => {
  if (typeof x === "string") return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(x) ? new Date(Date.parse(x) + by).toISOString() : x;
  if (Array.isArray(x)) return x.map((y) => moved(y, by));
  return x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v, by)])) : x;
};
const ONLY = arg("only") ? new Set(String(arg("only")).split(",")) : null;
const on = (part) => !ONLY || ONLY.has(part);
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots");
const ALSO = arg("also") ? String(arg("also")).split(",").map((x) => x.split("x").map(Number)) : [];
if (SHOTS) fs.mkdirSync(String(SHOTS), { recursive: true });

/** Propped: noticed is all there is to know, so it goes no further. */
const UNTIL = arg("until") ? PROPS[arg("until")].says : null;
class Noticed extends Error {}
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 900)})`}`);
  if (!ok) failed++;
  if (!ok && UNTIL?.test(what)) throw new Noticed();
  return ok;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** What he types, and nobody else ever has here. */
const SAID = { before: "Popcorn is ready", game: "Third and long, again", show: "She knows. Look at her face" };
const WORDS = Object.values(SAID).join("|");

(async () => {
  const s = await require("./page-here").serve({ port: PORT });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  let w = null;
  const phones = [];
  try {
    const ids = {};
    let riley = null;
    let headers = null;
    /** Every address there is, as Riley's phone could ask it. */
    let doors = [];

    /** How much each answer says of somebody: his id, his name, and the words only he's typed; and a computer player's, who only sits in where he's answered. */
    const says = (text, who) => (text.match(new RegExp(ids[who], "g")) ?? []).length + (text.match(new RegExp(`\\b${who[0].toUpperCase()}${who.slice(1)}\\b`, "g")) ?? []).length + (text.match(new RegExp(WORDS, "g")) ?? []).length + (text.match(/"bot:(Ada|Max)"/g) ?? []).length;
    const askAll = async (who) => {
      const out = new Map();
      const said = console.error;
      console.error = () => {};
      try {
        for (const d of doors) {
          const r = await riley("GET", d.url, undefined, headers).catch((e) => ({ status: 599, text: e.message }));
          out.set(d.url, { n: says(r.text, who), text: r.text });
        }
      } finally {
        console.error = said;
      }
      return out;
    };
    /** Any more of him than there was: where, and what's said. */
    const more = (was, now, who) =>
      [...now].flatMap(([url, x]) => {
        if (x.n <= (was.get(url)?.n ?? 0)) return [];
        const at = x.text.search(new RegExp(`${WORDS}|${ids[who]}|\\b${who[0].toUpperCase()}${who.slice(1)}\\b|"bot:`));
        return [`${url.slice(0, 110)}: ${x.text.slice(Math.max(0, at - 60), at + 80).replace(/\s+/g, " ")}`];
      });
    const nothing = async (was, who, when) => {
      const [now, sent] = [await askAll(who), s.app.pushes.filter((p) => p.endpoint.endsWith("/riley"))];
      const found = more(was, now, who);
      check(!found.length && !sent.length, `${when}: nothing on Riley's phone says ${who[0].toUpperCase()}${who.slice(1)}'s there (${now.size} addresses, and what's pushed)`, { found: found.slice(0, 5), sent });
      return now;
    };
    const room = (as, more_ = {}) => as("GET", `/api/sports/league/chat?${new URLSearchParams({ league: w.league, couch: w.couchId, on: w.event, ...more_ })}`, undefined, headers);
    /** Who Riley's phone would show beside Riley in the game, and who's watching it on the league's page and Home. */
    const seen = async () => {
      const [r, l, h] = [await room(riley), await riley("GET", `/api/sports/watching?couch=${w.couchId}&league=${encodeURIComponent(w.league)}`, undefined, headers), await riley("GET", `/api/couches/${w.couchId}/hub`, undefined, headers)];
      // (Alex and Jordan are only there then to be in the pictures.)
      const names = (xs) => (xs ?? []).map((x) => x.name).filter((n) => !["Alex", "Jordan"].includes(n)).sort().join();
      return { here: names(r.json?.here), league: names(l.json?.watching?.filter((x) => x.game === w.event)), said: names(l.json?.in?.filter((x) => x.game === w.event)), home: names(h.json?.watching) };
    };
    /** The rows of the couch's that would hold something of theirs on this game. */
    const rows = async (who) => {
      const [r] = await q(
        `SELECT (SELECT count(*)::int FROM sports_watching WHERE user_id = $1 AND game_id = $2) AS marks,
                (SELECT count(*)::int FROM chat_messages WHERE user_id = $1 AND sports_event = $2) AS lines,
                (SELECT count(*)::int FROM midgame_call_answers a JOIN midgame_calls m ON m.id = a.call_id WHERE m.event_id = $2) AS answers,
                (SELECT count(*)::int FROM reddit_picks WHERE set_by = $1 AND right(key, length($1::text) + 3) <> '|u:' || $1::text) AS threads`,
        [ids[who], w.event]
      );
      return r;
    };
    const NONE = { marks: 0, lines: 0, answers: 0, threads: 0 };
    let casey = null;
    /** What the desk's list says somebody's on now, and every line of what they've been doing, newest first. */
    const listed = async (who) => {
      const [v, h] = [await casey("GET", `/api/desk/people/${ids[who]}/visits`), await casey("GET", "/api/desk/people/here")];
      return { on: h.json?.here?.find((x) => x.id === ids[who])?.on ?? null, lines: (v.json?.visits ?? []).flatMap((x) => x.lines.map((l) => l.text)) };
    };

    const phoneOf = async (who) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, headers, worker: false });
      b.page.setDefaultTimeout(25_000);
      phones.push(b);
      const p = b.page;
      /** Each time it's told the couch's room it's on the game (data.ts useOnGame). */
      const told = [];
      p.on("request", (r) => /\/api\/sports\/league\/chat\?/.test(r.url()) && /[?&]on=/.test(r.url()) && told.push(r.url()));
      const own = {
        b,
        p,
        told,
        shot: async (name) => {
          for (const [i, [w_, h]] of (SHOTS ? [[W, H], ...ALSO] : []).entries()) {
            if (i) await p.setViewportSize({ width: w_, height: h });
            if (i) await wait(500);
            await p.screenshot({ path: path.join(String(SHOTS), `${name}-${w_}.png`) });
          }
          if (SHOTS && ALSO.length) await p.setViewportSize({ width: W, height: H });
          if (SHOTS && ALSO.length) await wait(400);
        },
        /** What the line over the talk says. */
        line: () => p.locator("[data-talk-here]").first().innerText().then((t) => t.replace(/\s+/g, " ").trim(), () => ""),
        /** Who's here opened, the couch's switch put to `to`, and the list put away. `at`: a picture of it. On a game it's a row on, under Who can join. */
        couch: async (to, at = null) => {
          // (On an episode it's who's with you, in the top, and the switch is in what that opens.)
          const top = p.locator("[data-watch-head] [data-who]");
          await top.or(p.locator("[data-here-open]")).first().click();
          if (!(await top.count())) {
            await p.locator("[data-talk-here-list]").waitFor();
            await wait(350);
            const who = p.locator("[data-come-in-open]");
            if (await who.count()) await who.click();
          }
          await p.locator("[data-couch-switch]").waitFor();
          await wait(450);
          if (at) await own.shot(`${at}-was`);
          await p.locator(`[data-couch-switch="${to === "on" ? "off" : "on"}"]`).click();
          await p.locator(`[data-couch-switch="${to}"]`).waitFor();
          await wait(350);
          if (at) await own.shot(at);
          await p.mouse.click(W / 2, 30);
          await p.locator("[data-talk-here-list], [data-come-in], [data-with]").waitFor({ state: "detached" });
        },
        /** Live, from wherever it opened. */
        toLive: async () => {
          const ask = p.locator('[data-watch-other="live"]');
          await p.locator("[data-talk]").or(ask).first().waitFor();
          if (await ask.count()) {
            await ask.click();
            await p.locator("[data-watch-show]").click({ timeout: 2500 }).catch(() => {});
          }
          await p.locator("[data-talk-here]").first().waitFor();
        },
      };
      return own;
    };
    const matchup = () => `${BASE}/league/${w.league}/game/${w.event}`;

    // ---------- the couch, the game and the two shows ----------
    const football = jiti("../../src/lib/sports/index.ts").sportOf("football/nfl");
    const raw = require("../../tests/fixtures/espn/nfl-401872958.json");
    const summary = moved(raw, Date.now() - AGO * MIN - bounds(raw, football).first);
    const thread = (id, n) => ({ id, sub: "49ers", comments: Array.from({ length: n }, (_, i) => ({ id: `${id}c${i}`, at: Date.now() - (AGO - INTO) * MIN - (n - i) * 30_000, score: 3, body: `ZT ${id} ${i}` })) });
    const names = () => q(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
    w = await live.up(pool, { summary, into: INTO, also: ["short"], threads: [thread("ztjm1", 60), thread("ztjm2", 20)], before: names, named: SHOTS ? { name: "National Football League", short: "NFL" } : null });
    headers = w.headers;
    for (const r of await q(`SELECT id, replace(username, 'zt_nd_', '') AS who FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`)) ids[r.who] = r.id;
    riley = await s.app.signIn(fixture.username("riley"), fixture.PASSWORD);
    await phone(pool, ids.riley, "riley");
    await q(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [ids.casey]);
    casey = await s.app.signIn(fixture.username("casey"), fixture.PASSWORD);
    await q("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1", [w.couchId]);
    await q("INSERT INTO notification_prefs (user_id, chat) VALUES ($1, 'all') ON CONFLICT (user_id) DO UPDATE SET chat = 'all'", [ids.riley]);
    w.show = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor' ORDER BY ss.season_number DESC LIMIT 1"))[0].id;
    const games = await q("SELECT id, state->'episodes' AS eps, state->'players' AS players FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL ORDER BY created_at", [w.couchId]);
    doors = everyDoor({
      seasons: [w.show, w.seasonId], couches: [w.couchId], asks: [null, w.couchId], people: [ids.alex, ids.sam, ids.jordan],
      games: games.map((g) => ({ id: g.id, epIds: (g.eps ?? []).slice(-2).map((e) => e.id), seats: (g.players ?? []).map((p) => p.id) })),
      sport: { league: w.league, event: w.event, team: w.home.id, athlete: "3139477", round: new Date().toISOString().slice(0, 10) },
    }).doors;
    // Real pictures in the shots: the two teams' logos, everyone's animal and the show's poster.
    if (SHOTS) await require("./real-pictures").loadGame(pool, w.couchId, w.league, [w.away.id, w.home.id]);
    s.app.pushes.length = 0;

    // ---------- before it starts ----------
    let sam = null;
    if (on("before")) {
      console.log("\n-- before it starts --");
      w.replay.set(w.first - 20 * MIN);
      const start = new Date(Date.now() + 20 * MIN).toISOString();
      const was = await askAll("sam");
      const him = await s.app.signIn(fixture.username("sam"), fixture.PASSWORD);
      await him("POST", `/api/sports/watching?couch=${w.couchId}`, { league: w.league, game: w.event, on: true, at: start }, headers);
      check((await seen()).said === "Sam", "Sam's said he's in: the couch is told", await seen());
      sam = await phoneOf("sam");
      await sam.p.goto(matchup(), { waitUntil: "domcontentloaded" });
      await sam.p.locator('[data-matchup-quiet="watch-pre"]').click();
      await sam.p.locator("[data-talk-here]").first().waitFor();
      check(/Friends can join you$/.test(await sam.line()), "in its watch along by himself: his friends can join him", await sam.line());
      await wait(SHOTS ? 1200 : 0);
      await sam.shot("1-before");
      await wait(6000);
      check((await seen()).here === "Sam", "and Riley, in it too, sees him: the search can see what it's looking for", await seen());
      await sam.couch("off");
      check(/Watching alone$/.test(await sam.line()), "the couch off: nobody can", await sam.line());
      await sam.p.locator("[data-sport-chat-input]").fill(SAID.before);
      await sam.p.locator("[data-sport-chat-send]").click();
      await wait(3000);
      await nothing(was, "sam", "I'm in taken back with it");
      const now = await seen();
      check(now.said === "" && now.here === "" && (await rows("sam")).marks === 0, "it's as if he'd never said he was in, nor been there", { now, rows: await rows("sam") });
      // It kicks off, with him in it.
      w.replay.set(w.first + INTO * MIN);
    }

    // ---------- the game on ----------
    if (on("game")) {
      console.log("\n-- the game's on --");
      const was = await askAll("sam");
      if (!sam) {
        // By himself from the first: chosen on its page.
        sam = await phoneOf("sam");
        await sam.p.goto(matchup(), { waitUntil: "domcontentloaded" });
        await sam.p.locator("[data-matchup-just-me]").waitFor();
        await wait(800);
        await sam.shot("2-page");
        await sam.p.locator("[data-matchup-just-me]").click();
      }
      await sam.toLive();
      check(/Watching alone$/.test(await sam.line()), "in it live, and still nobody can see him", await sam.line());
      sam.told.length = 0;
      // The game taken from one break to the next, as a phone that's watching gets there, till the app asks him something: which it asks at is its own to say.
      const plate = sam.p.locator("[data-mid-ask]");
      for (const x of BREAKS.map((m) => w.first + m * MIN).filter((t) => t > w.replay.at())) {
        w.replay.set(x - 15_000);
        await wait(7000);
        w.replay.set(x + 1000);
        if (await plate.waitFor({ timeout: 25_000 }).then(() => true, () => false)) break;
      }
      const asked = await plate.count();
      check(asked > 0, "the app asks him what it would ask a couch");
      if (asked) {
        await sam.shot("4-asked");
        await sam.p.locator("[data-mid-answer]").first().click();
        await sam.p.locator("[data-mid-phase='said']").waitFor({ timeout: 9000 }).catch(() => {});
        await wait(400);
        const said = await sam.p.locator("[data-mid-ask]").innerText().catch(() => "");
        check(await sam.p.locator("[data-bet-of='Ada'], [data-mid-ask]:has-text('Ada')").count().then((n) => n > 0), "and the two computer players answer beside him", said.replace(/\s+/g, " "));
        await sam.shot("5-answered");
      }
      await sam.p.locator("[data-sport-chat-input]").fill(SAID.game);
      await sam.p.locator("[data-sport-chat-send]").click();
      check((await sam.p.locator("[data-chat-mine]").last().innerText({ timeout: 4000 }).catch(() => "")).includes(SAID.game), "what he types is there, for him");
      // A thread of his own finding.
      await sam.p.locator("[data-talk-reddit]").click();
      await sam.p.locator("[data-reddit-find]").click();
      const offer = sam.p.locator("[data-reddit-offer]").first();
      const offered = await offer.waitFor({ timeout: 15_000 }).then(() => true, () => false);
      if (check(offered, "Reddit's other thread is there to add")) {
        await offer.click();
        check((await sam.p.locator("[data-reddit-picked]").getAttribute("data-reddit-picked")) === "you", "the thread would be his alone, and it says so", await sam.p.locator("[data-reddit-picked]").innerText());
        await sam.p.locator("[data-reddit-add-this]").click();
        await wait(2500);
      }
      await sam.p.locator("[data-reddit-panel] button[aria-label=Close]").click().catch(() => {});
      // His place is kept every fifteen seconds, and as the page goes.
      await wait(16_000);
      await sam.shot("3-just-you");
      check(!sam.told.length, "his phone says nothing of it to the couch's room, where it said so every five seconds", sam.told.slice(0, 2));
      check((await q("SELECT 1 FROM sports_places WHERE user_id = $1 AND game_id = $2", [ids.sam, w.event])).length === 1, "his place is kept, for him to come back to");
      await nothing(was, "sam", "live, typed, answered and added");
      check(JSON.stringify(await rows("sam")) === JSON.stringify(NONE), "nothing of his is the couch's to keep: no mark, no line, no answer, no thread", await rows("sam"));
      const [mine] = await q("SELECT key FROM reddit_picks WHERE set_by = $1", [ids.sam]);
      const at = Number(/:(\d+)\|/.exec(mine?.key ?? "")?.[1] ?? 0) * MIN;
      const added = await riley("GET", `/api/reddit/pick?${new URLSearchParams({ league: w.league, teams: `${w.away.abbreviation},${w.home.abbreviation}`, at: new Date(at).toISOString(), couch: w.couchId })}`, undefined, headers);
      check(at > 0 && added.status === 200 && !/Sam/.test(added.text), "nor is the thread on Riley's phone, by name", { key: mine?.key, said: added.text });
      let now = await seen();
      check(now.here === "" && now.league === "" && !/Sam/.test(now.home), "who's here, the league's page and Home: not him", now);
      // Another screen of his, left open on it as the couch's: it goes on asking, and keeping its place, till it hears.
      const laptop = await s.app.signIn(fixture.username("sam"), fixture.PASSWORD);
      await room(laptop);
      const heard = await laptop("POST", "/api/sports/places", { game: w.event, league: w.league, place: { wall: Date.now(), moment: null, words: "Q1 0:00", mode: "live", running: true }, clock: { mode: "live" } }, headers);
      await room(laptop);
      now = await seen();
      check(now.here === "" && now.league === "" && !/Sam/.test(now.home) && heard.json?.just > 0, "his laptop, still open on it with the couch: not by that either, and it hears it's just him", { now, heard: heard.json });

      const list = await listed("sam");
      check(!/game|matchup/i.test(list.on ?? "") && !list.lines.some((t) => /matchup|^A game$/i.test(t)), "the admin's list: nothing of it, nor the page he chose it on", list);

      // Left, and opened again by its page.
      await sam.p.goto(`${BASE}/games`, { waitUntil: "domcontentloaded" });
      await wait(1500);
      await nothing(was, "sam", "left");
      await sam.p.goto(matchup(), { waitUntil: "domcontentloaded" });
      await sam.p.locator("[data-matchup-watch]").waitFor();
      await wait(800);
      check(/Nobody can see you/.test(await sam.p.locator("[data-matchup-watch]").innerText()) && !(await sam.p.locator("[data-matchup-just-me]").count()), "its page says how he'd go in", await sam.p.locator("[data-matchup-watch]").innerText());
      await sam.shot("6-page-chosen");
      await sam.p.locator("[data-matchup-watch]").click();
      await sam.toLive();
      await wait(6000);
      check(/Watching alone$/.test(await sam.line()), "in again by the big button: still nobody", await sam.line());
      check((await sam.p.locator("[data-chat-mine]").allInnerTexts()).some((t) => t.includes(SAID.game)), "and what he'd said is still there");
      check(!(await listed("sam")).lines.some((t) => /matchup/i.test(t)), "nor has the admin's list which it was, gone and come back");
      await nothing(was, "sam", "in again");

      // The couch on: there he is.
      await sam.couch("on", "7-on");
      await wait(7000);
      now = await seen();
      check(now.here === "Sam" && now.league === "Sam" && /Sam/.test(now.home) && sam.told.length > 0, "the couch on again: he's there, in the game, on the league's page and on Home", { now, told: sam.told.length });
      const theirs = await room(riley);
      check(!new RegExp(WORDS).test(theirs.text), "and what he said alone isn't in the couch's chat", theirs.text.slice(0, 300));
      const his = await sam.p.locator("[data-chat-mine]").allInnerTexts();
      check(his.length > 0 && his.every((t) => /only you/.test(t)), "his own phone still has it, and says only he does", his);
      await sam.shot("8-on-again");
      check((await rows("sam")).answers === 0, "nor is what he answered", await rows("sam"));
      const extras = [];
      if (SHOTS) {
        for (const who of ["alex", "jordan"]) extras.push(await s.app.signIn(fixture.username(who), fixture.PASSWORD));
        for (const as of [riley, ...extras]) await room(as);
        await wait(5500);
        await sam.shot("9-with");
        for (const as of [riley, ...extras]) await room(as);
        await wait(5500);
      }
      // And off, having been seen.
      await sam.couch("off", "9-list");
      for (const as of extras) await as("POST", `/api/sports/league/chat/left?${new URLSearchParams({ league: w.league, couch: w.couchId, on: w.event })}`, undefined, headers);
      await wait(4000);
      now = await seen();
      check(now.here === "" && now.league === "" && !/Sam/.test(now.home), "off again: gone, and never \"dropped off\"", now);
      await nothing(was, "sam", "off again");
      check(!sam.b.errors.length, "no errors on his page", sam.b.errors.slice(0, 3));
    }

    // ---------- by its door ----------
    if (on("door")) {
      console.log("\n-- Just me, at the door --");
      const was = await askAll("jordan");
      const jordan = await phoneOf("jordan");
      await jordan.p.goto(matchup(), { waitUntil: "domcontentloaded" });
      await jordan.p.locator("[data-matchup-just-me]").waitFor();
      await wait(800);
      await jordan.shot("10-page");
      await jordan.p.locator("[data-matchup-just-me]").click();
      await jordan.toLive();
      check(/Watching alone$/.test(await jordan.line()), "Jordan, by Just me on the game's page: nobody can see them", await jordan.line());
      await wait(17_000);
      await nothing(was, "jordan", "in by the door");
      check((await rows("jordan")).marks === 0, "and no mark was ever made", await rows("jordan"));
      check(!jordan.b.errors.length, "no errors on their page", jordan.b.errors.slice(0, 3));
      await jordan.b.close();

      // The way in that isn't by its page (Home's button, a push): the same, on Watch from.
      const wasA = await askAll("alex");
      const alex = await phoneOf("alex");
      await alex.p.goto(`${BASE}/home?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, { waitUntil: "domcontentloaded" });
      await alex.p.locator("[data-watch-from] [data-watch-just-me]").waitFor();
      await wait(500);
      await alex.shot("10-from");
      check(/chat/.test(await alex.p.locator("[data-play='watch-from']").innerText()), "Watch from, with the couch: the chat's in it");
      await alex.p.locator("[data-watch-just-me]").click();
      await alex.p.locator("[data-watch-from] [data-just-you]").waitFor();
      check(!/couch|chat/.test(await alex.p.locator("[data-watch-from]").innerText()), "just you: it doesn't promise the couch's", await alex.p.locator("[data-watch-from]").innerText());
      await alex.shot("10-from-just-you");
      await alex.toLive();
      check(/Watching alone$/.test(await alex.line()), "Alex, by Just me there: nobody can see them", await alex.line());
      await wait(17_000);
      await nothing(wasA, "alex", "in by Watch from");
      check((await rows("alex")).marks === 0, "and no mark was ever made", await rows("alex"));
      check(!alex.b.errors.length, "no errors on their page", alex.b.errors.slice(0, 3));
      await alex.b.close();
    }

    // ---------- an episode ----------
    if (on("show")) {
      console.log("\n-- an episode --");
      const EP = 4;
      const beat = () => riley("POST", `/api/seasons/${w.show}/watch/${EP}/session?couch=${w.couchId}`, { at: 9000, mode: "stream", running: true, ad: false });
      const nowOn = async () => ((r) => (r.json?.now ?? []).map((x) => x.name).join())(await riley("GET", `/api/couches/${w.couchId}/now`));
      const him = sam ?? (await phoneOf("sam"));
      const was = await askAll("sam");
      await him.p.goto(`${BASE}/show/${w.show}/tonight?page=watch&ep=${EP}`, { waitUntil: "domcontentloaded" });
      // (Just me is the couch's switch, behind a tap on who's with you, at the start as in it.)
      await him.p.locator("[data-watch-start] [data-who]").click();
      await him.p.locator('[data-couch-switch="on"]').waitFor();
      await wait(800);
      await him.shot("11-episode");
      await him.p.locator('[data-couch-switch="on"]').click();
      await him.p.locator('[data-couch-switch="off"]').waitFor();
      await him.p.keyboard.press("Escape");
      await along.start(him.p);
      const withHim = () => him.p.locator("[data-watch-head] [data-with-words]").innerText();
      check(/Watching alone$/.test(await withHim()), "Sam, by Just me at the start of Episode 4: nobody can see him", await withHim());
      await him.p.locator("[data-watch-say]").fill(SAID.show);
      await him.p.locator("[data-watch-send]").click();
      await beat();
      await wait(8000);
      await him.shot("12-episode-just-you");
      check((await nowOn()) === "", "who's on now: nobody", await nowOn());
      await nothing(was, "sam", "an episode, and a line on it");
      check((await him.p.locator("[data-wa-chip]").count()) > 0, "his own games are still there");
      let list = await listed("sam");
      check(!/episode/i.test(list.on ?? "") && !list.lines.some((t) => /Episode 4|watch along on|^An episode$/.test(t)), "the admin's list: nothing of it", list);
      await him.couch("on");
      await wait(4000);
      check((await nowOn()) === "Sam", "the couch on: on it now", await nowOn());
      // (A page's own name is taken ten seconds after the last they said they were alone: server/visits.ts LATE_MS.)
      for (let i = 0; i < 9 && !/watching Episode 4/.test((list = await listed("sam")).on ?? ""); i++) await wait(2000);
      check(/watching Episode 4/.test(list.on ?? ""), "and he's on the admin's list as anybody is", list);
      const talk = await riley("GET", `/api/seasons/${w.show}/watch/${EP}?couch=${w.couchId}&at=5400000&since=-1&open=1`);
      check(!new RegExp(WORDS).test(talk.text), "and what he said alone isn't in the couch's talk", talk.text.slice(0, 300));
      const his = await him.p.locator("[data-chat-mine]").allInnerTexts();
      check(his.some((t) => t.includes(SAID.show) && /only you/.test(t)), "his own phone has it, and says only he does", his);
      await him.couch("off");
      await wait(3500);
      check((await nowOn()) === "", "off again: gone", await nowOn());
      await nothing(was, "sam", "off again");
      const real = him.b.errors.filter((e) => !/409 \(Conflict\)/.test(e));
      check(!real.length, "no errors on his page", real.slice(0, 3));
    }
  } catch (e) {
    if (!(e instanceof Noticed)) {
      failed++;
      console.log(`FAIL  it stopped: ${e.stack?.slice(0, 1200) ?? e}`);
      // How each phone stood as it did.
      for (const [i, b] of phones.entries()) await b.page.screenshot({ path: path.join(SHOTS ? String(SHOTS) : path.join(HERE, ".ui-atlas"), `just-me-stopped-${i}.png`) }).then(() => console.log(`      ${b.page.url()}`), () => {});
    }
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    await unphone(pool).catch(() => {});
    await q(`UPDATE "user" SET role = 'user' WHERE username LIKE 'zt\\_nd\\_%' AND role = 'admin'`).catch(() => {});
    await live.down(pool, w).catch((e) => console.log(e.message));
    await pool.end();
    await s.close().catch(() => {});
  }
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exit(failed ? 1 : 0);
})();
