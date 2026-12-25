/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the check that tries to get past what keeps a couch from a guest in its game (docs/PLAN-ways-in.md; src/lib/server/couches.ts). A guest has a
// seat in a couch's game and no place on the couch. The couch (just-this-game-world.js) has one of everything a couch has, each with a word starting zqx
// that's nowhere else; theo came by its link into two of its games, and whoever started it leaves him with just those. Then:
//
//   done       what it leaves him and what it says first, who may do it, that nobody's told, a game he ran alone handed on, and its Undo
//   doors      every GET the app answers, from its own folders (every-door.js), asked as him without the couch's id and with it, and with his own
//              couch's once he has one: the whole of each answer searched for any of those words and for the couch's id; and none of it puts him back
//   his        the game's still his: on Home, on its show's pages, its own page, his picks counted, a reveal; with a couch of his own and without
//   link       the couch's link he still has opens his games and says nothing of the couch; it doesn't put him back; one made since does
//   game       a game's own link (slice 1b): anybody on the couch has one; signed out its page is told the game and nothing of the couch; it's a seat and
//              never a place on the couch, whoever asks the couch's routes with it; who it tells; asking first; who's made it off the couch; early access
//   writes     what's the couch's to do is refused him, and nothing's written
//   told       what the couch does reaches his phone and his bell not at all: a line in Chat, a game started, a night planned, a poll, somebody joining
//   reveal     his reveal says nothing in the couch's Chat, and tells him nothing of it
//   couch      what the couch is sent of him: his place in the game, and never what else he watches
//   in         coming into a game by name puts nobody on its couch
//   gone       the desk deletes the couch: he hears of his games, and never whose they were
//
//   node scripts/dev-test/check-just-this-game.js [--only=doors,told] [--keep] [--port=3172]
//   node scripts/dev-test/check-just-this-game.js --propped[=heal,chat]     each door propped open, one at a time, in a copy of the source: the check has to say so
//
// No server and no browser: the routes run in this process (in-process.js). Needs .env.local's local database, migrated; brings the zt_nd couch up and
// takes it down after (`--keep` leaves it). Exit 1 on a failure. About four minutes; a propped door is about two more each.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) || true : d;
};
const HERE = path.join(__dirname, "..", "..");

// ---------- each door propped open ----------

/** Each door this shuts, as it would be left open: the file, what holds it, what it'd say instead, the part of the check that has to notice, and what it says then. */
const PROPS = {
  heal: {
    what: "a look at Home puts whoever has a seat on the couch, as it did",
    file: "src/lib/server/couches.ts",
    from: `export async function healCouches(userId: string): Promise<boolean> {`,
    to: `export async function healCouches(userId: string): Promise<boolean> {
  await pool.query("INSERT INTO couch_members (couch_id, user_id) SELECT l.couch_id, m.user_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.solo IS NULL AND l.couch_id IS NOT NULL ON CONFLICT DO NOTHING", [userId]);`,
    only: "doors",
    says: /back on the couch/,
  },
  door: {
    what: "a seat in one of its games is let in as the couch is",
    file: "src/lib/server/couches.ts",
    from: `  if (rows[0].role) return rows[0].role as CouchRole;`,
    to: `  if (rows[0].role) return rows[0].role as CouchRole;
  if ((await pool.query("SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.couch_id = $2", [user.id, couchId])).rows.length) return "member";`,
    only: "doors",
    says: /every door/,
  },
  id: {
    what: "a phone's told whose couch the game's on",
    file: "src/lib/server/show-space.ts",
    from: `(g.guest ? { couchId: null, guest: true } : { couchId: g.couchId });`,
    to: `(g.guest ? { couchId: g.couchId, guest: true } : { couchId: g.couchId });`,
    only: "doors",
    says: /every door/,
  },
  chat: {
    what: "a line in the couch's Chat goes to everybody with a seat",
    file: "src/lib/server/push-events.ts",
    from: `AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = $2 AND cm.user_id = m.user_id))`,
    to: `AND ($2::uuid IS NULL OR true)`,
    only: "told",
    says: /his phone/,
  },
  reveal: {
    what: "a guest's reveal is written in the couch's Chat",
    file: "src/lib/server/reveal.ts",
    from: `AND EXISTS (SELECT 1 FROM leagues l WHERE l.id = $1::uuid AND (l.couch_id IS NULL OR EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = $2::text)))`,
    to: ``,
    only: "reveal",
    says: /says nothing in the couch's Chat/,
  },
  link: {
    what: "the couch's link from before puts him back on it",
    file: "src/lib/server/couch-joins.ts",
    from: `  return !!left && (!found.at || found.at < left);`,
    to: `  return !!left && !found.couchId;`,
    only: "link",
    says: /link/,
  },
  code: {
    what: "a game's own link is a way onto its couch",
    file: "src/lib/server/couch-joins.ts",
    from: `  return league.length ? { couchId: league[0].couch_id, from: null, at: null } : null;`,
    to: `  const { rows: any } = league.length ? { rows: [] } : await pool.query("SELECT l.couch_id FROM game_invites i JOIN leagues l ON l.id = i.league_id WHERE i.code = $1", [code]);
  return league.length ? { couchId: league[0].couch_id, from: null, at: null } : any.length ? { couchId: any[0].couch_id, from: null, at: null } : null;`,
    only: "game",
    says: /to the couch's routes/,
  },
  name: {
    what: "a game's own link says whose couch it's on",
    file: "src/lib/server/couch-joins.ts",
    from: `    code: found.code,
    couch: NO_COUCH,`,
    to: `    code: found.code,
    couch: { ...NO_COUCH, id: found.couchId },`,
    only: "game",
    says: /signed out/,
  },
  far: {
    what: "somebody at a game's own link is told how far each player is",
    file: "src/lib/server/couch-joins.ts",
    from: `  const told = paced !== null && !(await fromOutside(user, door));`,
    to: `  const told = paced !== null;`,
    only: "game",
    says: /how far each/,
  },
  maker: {
    what: "a game's link goes on working for somebody who's come off the couch",
    file: "src/lib/server/game-invites.ts",
    from: `       JOIN couch_members cm ON cm.couch_id = c.id AND cm.user_id = i.created_by
`,
    to: ``,
    only: "game",
    says: /stops with them/,
  },
  invites: {
    what: "a guest brings somebody in",
    file: "src/lib/server/couches.ts",
    from: `  if (rows.length) throw new HttpError(403, "Only whoever's hosting it can bring people in");`,
    to: ``,
    only: "writes",
    says: /bring somebody in/,
  },
  photo: {
    what: "a photo's for whoever's in a game with them",
    file: "src/lib/server/profile.ts",
    from: `JOIN couch_members b ON b.couch_id = a.couch_id WHERE a.user_id = $2 AND b.user_id = $1))\`,
    [userId, viewer.id, isSuperAdminUser(viewer)]`,
    to: `JOIN couch_members b ON b.couch_id = a.couch_id WHERE a.user_id = $2 AND b.user_id = $1) OR EXISTS (SELECT 1 FROM league_memberships a JOIN league_memberships b ON b.league_id = a.league_id WHERE a.user_id = $2 AND b.user_id = $1))\`,
    [userId, viewer.id, isSuperAdminUser(viewer)]`,
    only: "his",
    says: /photo/,
  },
  seat: {
    what: "coming into a game puts somebody on its couch",
    file: "src/lib/server/join-league.ts",
    from: `    await followLeagueProgress(user.id, league.id);
    // After the commit, per notifyAfter's rule.`,
    to: `    await followLeagueProgress(user.id, league.id);
    await (await import("./couches")).joinedLeague(league.id, user.id);
    // After the commit, per notifyAfter's rule.`,
    only: "in",
    says: /puts nobody on its couch/,
  },
  gone: {
    what: "a guest's told which couch the desk deleted",
    file: "src/lib/server/desk-couches.ts",
    from: `if (!told.has(u)) guests.set(u, [...(guests.get(u) ?? []), l.name]);`,
    to: `told.add(u);`,
    only: "gone",
    says: /never whose/,
  },
  open: {
    what: "anybody on the couch can leave somebody with just their games",
    file: "src/lib/server/just-this-game.ts",
    from: `async function about(user: SessionUser, couchId: string, userId: string, db: Queryable = pool): Promise<string> {
  if ((await requireCouch(user, couchId)) !== "owner")`,
    to: `async function about(user: SessionUser, couchId: string, userId: string, db: Queryable = pool): Promise<string> {
  if ((await requireCouch(user, couchId)) === "viewer")`,
    only: "done",
    says: /only whoever started/,
  },
};

if (arg("propped")) {
  const { spawnSync } = require("child_process");
  const want = arg("propped") === true ? Object.keys(PROPS) : String(arg("propped")).split(",");
  let bad = 0;
  for (const name of want) {
    const p = PROPS[name];
    if (!p) throw new Error(`no door called ${name}: ${Object.keys(PROPS).join(", ")}`);
    const root = path.join(HERE, ".ui-atlas", "propped", name);
    fs.rmSync(root, { recursive: true, force: true });
    // (Its rulebook samples are the tests' own.)
    for (const d of ["src", "db", "tests/fixtures"]) fs.cpSync(path.join(HERE, d), path.join(root, d), { recursive: true });
    const file = path.join(root, p.file);
    const src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    if (src.split(p.from).length !== 2) throw new Error(`${name}: what holds this door isn't in ${p.file} once any more`);
    fs.writeFileSync(file, src.replace(p.from, () => p.to));
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [__filename, `--only=${p.only}`, `--port=${arg("port", "3172")}`], { cwd: HERE, encoding: "utf8", env: { ...process.env, IN_PROCESS_ROOT: root }, maxBuffer: 1 << 26 });
    // (One that stopped half way said nothing of the door.)
    const fails = r.stdout.split("\n").filter((l) => l.startsWith("FAIL") && !l.startsWith("FAIL  it stopped"));
    const seen = r.status !== 0 && fails.some((l) => p.says.test(l));
    if (!seen) bad++;
    console.log(`${seen ? "PASS" : "FAIL"}  propped open: ${p.what} (${Math.round((Date.now() - t0) / 1000)} s)\n        ${seen ? fails.find((l) => p.says.test(l)).slice(0, 220) : `the check said nothing of it: ${(fails[0] ?? r.stdout.split("\n").find((l) => l.startsWith("FAIL")) ?? (r.stderr || r.stdout).trim().split("\n").slice(-3).join(" / ")).slice(0, 400)}`}`);
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(bad ? `\n${bad} of ${want.length} doors could be left open and nothing would say so` : `\nevery one of ${want.length} noticed`);
  process.exit(bad ? 1 : 0);
}

const { Pool } = require("pg");
const W = require("./just-this-game-world");
const { app: appOf, phone, unphone } = require("./in-process");
const { tapsOf } = require("./board-api");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
const app = appOf({ whole: true });
const ONLY = arg("only") ? new Set(String(arg("only")).split(",")) : null;
const on = (part) => !ONLY || ONLY.has(part);

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 900)})`}`);
  if (!ok) failed++;
  return ok;
};

(async () => {
  const at = await W.serve(app, Number(arg("port", "3172")));
  const w = await W.up(pool, app, { off: null, say: console.log });
  const { q, users, couch, season, leagues } = w;
  const [theo, alex, riley, sam] = [w.as.theo, w.as.alex, w.as.riley, w.as.sam];
  const espn = w.football.headers;
  const S = `/api/seasons/${season}`;
  const F = `/api/seasons/${w.picks.seasonId}`;
  const C = `couch=${couch}`;
  const PEOPLE = `/api/couches/${couch}/people/${users.theo}`;
  // (A signed pass, a watch along's own since 5.20, is letters at random, and one in a few thousand spells zQx: what's read is what's in it. So a couch's id or a
  // word of its put inside one is found too.)
  const opened = (text) => text.replace(/\b[\w-]{40,}(?:\.[\w-]{20,})?/g, (t) => (/[a-z]/.test(t) && /[A-Z]/.test(t) && /\d/.test(t) ? Buffer.from(t.split(".")[0], "base64url").toString("latin1") : t));
  const words = (raw) => ((text) => [...new Set([...(text.match(/\w*zqx\w*/gi) ?? []), ...(text.includes(couch) ? ["the couch's id"] : []), ...(text.includes(users.zqxpal) ? ["zqxpal's id"] : [])])])(opened(raw));
  const row = async () => (await q("SELECT role, via, joined_at, chat_notify FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, users.theo]))[0] ?? null;
  const count = async (sql, v) => Number((await q(sql, v))[0].n);
  const lines = () => count("SELECT count(*) AS n FROM chat_messages WHERE couch_id = $1 OR league_id IN (SELECT id FROM leagues WHERE couch_id = $1)", [couch]);
  await phone(pool, users.theo, "theo");
  await phone(pool, users.sam, "sam");
  await phone(pool, users.riley, "riley");
  await q("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1", [couch]);
  await q("INSERT INTO notification_prefs (user_id, chat) SELECT u, 'all' FROM unnest($1::text[]) u ON CONFLICT (user_id) DO UPDATE SET chat = 'all'", [[users.theo, users.sam, users.riley]]);
  const pushed = async (fn, ms = 1500) => {
    app.pushes.length = 0;
    const r = await fn();
    await app.settled(ms);
    return { r, to: (who) => app.pushes.filter((p) => p.endpoint.endsWith(`/${who}`)), all: [...app.pushes] };
  };

  // ---------- leaving somebody with just their games ----------
  {
    const quiet = !on("done");
    const say = quiet ? (ok, what, got) => ok || check(false, what, got) : check;
    if (!quiet) console.log("\n-- just this game --");
    const before = await row();
    const seats = await q("SELECT league_id, player_id, role FROM league_memberships WHERE user_id = $1 ORDER BY league_id", [users.theo]);
    if (!quiet) {
      const d = await alex("GET", PEOPLE);
      check(d.status === 200 && d.json.keeps.length === 2 && d.json.keeps.some((k) => k.name === "Lineup League") && d.json.keeps.some((k) => /picks$/.test(k.name)), "what they'd keep: the two games they play, by name", d.json);
      const all = await count("SELECT count(*) AS n FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.stage_of IS NULL AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $2)", [couch, users.theo]);
      check(d.json.others === all && all === 3, "and how many of the couch's others they'd stop seeing", [d.json.others, all]);
      const no = [await riley("GET", PEOPLE), await riley("POST", PEOPLE, { action: "justGames" }), await theo("POST", `/api/couches/${couch}/people/${users.riley}`, { action: "justGames" }), await w.as.casey?.("GET", PEOPLE)].filter(Boolean);
      check(no.every((r) => r.status === 403 || r.status === 404) && !!(await row()), "only whoever started the couch can", no.map((r) => [r.status, r.text]));
      const self = await alex("POST", `/api/couches/${couch}/people/${users.alex}`, { action: "justGames" });
      const none = await alex("POST", `/api/couches/${couch}/people/${users.zqxpal}`, { action: "justGames" });
      check(self.status === 400 && none.status === 409, "not to themselves, nor to somebody in no game of the couch's", [self.text, none.text]);
      // A sheet run by theo alone, as the week's is by whoever picks first.
      await q("UPDATE league_memberships SET role = CASE WHEN user_id = $2 THEN 'commissioner' ELSE 'member' END WHERE league_id = $1", [w.picks.leagueId, users.theo]);
      // Things of the couch's in his bell, and one of his own game's.
      await q("INSERT INTO notifications (user_id, type, key, title, body, link) VALUES ($1, 'poll', $2, 'riley started a poll', 'zqxpoll', '/'), ($1, 'couchJoined', $3, 'zqxpal joined Zqxcouch', 'zqx', '/'), ($1, 'gameStarted', $4, 'riley started Zqxcup', 'zqx', '/'), ($1, 'gameStarted', $5, 'riley started Lineup League', 'from Episode 1', '/') ON CONFLICT DO NOTHING", [
        users.theo, `poll:${w.said.poll.id}`, `couch-joined:${couch}:${users.zqxpal}`, `started:${leagues.outlast}`, `started:${leagues.lineup}`,
      ]);
      const hidden = () => count("SELECT count(*) AS n FROM user_hidden_again WHERE user_id = $1", [users.theo]);
      const hisCode = (await theo("GET", `/api/couches/${couch}/invite`)).json.code;
      const leads = async () => (await sam("GET", `/api/couches/invite/${hisCode}`)).status;
      const [h0, l0, c0, n0] = [await hidden(), await lines(), await count("SELECT count(*) AS n FROM league_changes WHERE league_id = ANY($1::uuid[])", [seats.map((s) => s.league_id)]), await count("SELECT count(*) AS n FROM notifications WHERE user_id <> $1", [users.theo])];
      const { r, all: sent } = await pushed(() => alex("POST", PEOPLE, { action: "justGames" }));
      check(r.status === 200 && !(await row()), "done: they're off the couch", r.text);
      const now = await q("SELECT league_id, player_id, role FROM league_memberships WHERE user_id = $1 ORDER BY league_id", [users.theo]);
      check(now.length === seats.length && now.every((s, i) => s.player_id === seats[i].player_id), "and every seat of theirs is where it was", now);
      check(!sent.length && (await lines()) === l0 && (await count("SELECT count(*) AS n FROM league_changes WHERE league_id = ANY($1::uuid[])", [seats.map((s) => s.league_id)])) === c0 && (await count("SELECT count(*) AS n FROM notifications WHERE user_id <> $1", [users.theo])) === n0, "nobody's told: no push, nothing in Chat, no line in a game, nothing in a bell", sent);
      const roles = await q("SELECT user_id, role FROM league_memberships WHERE league_id = $1 AND role <> 'member'", [w.picks.leagueId]);
      check(roles.length === 1 && roles[0].user_id === users.alex && roles[0].role === "commissioner", "a game they ran alone is run by whoever started the couch, who plays it", roles);
      check((await hidden()) === h0 + 1, "their phones forget the pages they'd kept");
      check(/^[A-Z0-9]{6}$/.test(hisCode) && (await leads()) === 404, "and the code they'd been sending for the couch leads nowhere", [hisCode]);
      const bell = await theo("GET", "/api/me/notifications");
      check(!words(bell.text).length && /Lineup League/.test(bell.text), "the couch's notices are gone from their bell, and their own game's are there", bell.text);
      const late = [await riley("POST", PEOPLE, { action: "undo", id: r.json.id }), await alex("POST", PEOPLE, { action: "undo", id: "00000000-0000-4000-8000-000000000000" })];
      check(late.every((x) => x.status >= 400) && !(await row()), "its Undo is whoever did it's alone, and that one's", late.map((x) => x.text));
      const undo = await alex("POST", PEOPLE, { action: "undo", id: r.json.id });
      const back = await row();
      check(undo.status === 200 && JSON.stringify(back) === JSON.stringify(before), "Undo: on the couch as they were", [undo.text, before, back]);
      check((await q("SELECT user_id FROM league_memberships WHERE league_id = $1 AND role = 'commissioner'", [w.picks.leagueId])).map((x) => x.user_id).join() === users.theo, "and they run what they ran");
      check((await leads()) === 200, "and their code leads there again");
      check((await alex("POST", PEOPLE, { action: "undo", id: r.json.id })).status === 409, "once");
      await q("UPDATE league_memberships SET role = CASE WHEN user_id = $2 THEN 'commissioner' ELSE 'member' END WHERE league_id = $1", [w.picks.leagueId, users.alex]);
      const again = await alex("POST", PEOPLE, { action: "justGames" });
      await q("UPDATE admin_changes SET created_at = now() - interval '3 minutes' WHERE id = $1", [again.json.id]);
      check((await alex("POST", PEOPLE, { action: "undo", id: again.json.id })).status === 409 && !(await row()), "and not once the toast has long gone");
      await q("UPDATE admin_changes SET created_at = now() WHERE id = $1", [again.json.id]);
    } else {
      const r = await alex("POST", PEOPLE, { action: "justGames" });
      say(r.status === 200 && !(await row()), "just this game", r.text);
    }
  }

  // ---------- every door ----------
  const gameOf = async (id) => {
    const [r] = await q("SELECT state->'episodes' AS eps, state->'players' AS players FROM leagues WHERE id = $1", [id]);
    return { id, epIds: (r.eps ?? []).slice(-2).map((e) => e.id), seats: (r.players ?? []).map((p) => p.id) };
  };
  const games = await Promise.all([leagues.lineup, w.picks.leagueId, leagues.outlast, w.squares.leagueId].map(gameOf));
  const { everyDoor } = require("./every-door");
  // Riley's own link to one of the guest's games (0517), asked among the rest.
  const LINK = (id) => `/api/couches/${couch}/games/${id}/invite`;
  const own1 = (await riley("GET", LINK(leagues.lineup))).json?.code;
  const doorsOf = (asks, couches = [couch]) =>
    everyDoor({
      seasons: [season, w.picks.seasonId, w.traitors, w.watched, w.squares.seasonId], couches, games, people: [users.alex, users.zqxpal], asks,
      messages: [w.said.chat.message.id], reactions: [w.said.along], plans: w.plan ? [w.plan.id] : undefined, polls: [w.said.poll.id], codes: [own1, w.code],
      sport: { league: w.FB, event: w.night.id, team: w.night.home, athlete: "96401", round: new Date().toISOString().slice(0, 10) },
    });
  /** Asks them all as somebody: every word that came out, and where; and what broke. */
  async function ask(as, doors, find, each) {
    const [out, broke, all] = [new Map(), new Map(), new Set()];
    const said = console.error;
    console.error = () => {};
    try {
      for (const d of doors) {
        const r = await as("GET", d.url, undefined, espn).catch((e) => ({ status: 599, text: e.message }));
        // (The harness loads one error class twice, by two addresses: a route's own refusal can come out as a 500 here. Its words say which.)
        if (r.status >= 500 && !/Internal server error/.test(r.text)) broke.set(d.route, `${r.status} ${r.text.slice(0, 160)}`);
        for (const x of find(r.text, d)) {
          all.add(x);
          out.set(d.route, [...(out.get(d.route) ?? []), `${x} at ${d.url}`].slice(0, 4));
        }
        await each?.(d);
      }
    } finally {
      console.error = said;
    }
    return { out, broke, all };
  }
  // A show is anybody's to look up, and its name with it: that the couch watches it is what isn't. So that show's name is let by where it was asked for by its
  // id, and in the list of every show there is.
  const theirWords = (text, d) => words(text).filter((x) => !(/zqxshow/i.test(x) && (d.url.includes(w.watched) || d.route === "/api/catalog")));
  const back = [];
  const stillOff = async (d) => {
    if (!(await row())) return;
    back.push(d.url);
    await q("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, users.theo]);
  };
  if (on("doors")) {
    console.log("\n-- every door, as somebody on the couch: the words are there to be found --");
    const { doors, skipped, unfilled } = doorsOf([null, couch]);
    const mine = await ask(riley, doors.filter((d) => d.couch || d.route.includes("[couchId]") || d.route.startsWith("/api/me/")), words);
    const MUST = ["zqxchat", "zqxpage", "zqxold", "zqxgamechat", "zqxalong", "zqxgif", "zqxpoll", "zqxone", "zqxroom", "Zqxcouch", "Zqxcup", "Zqxpool", "Zqxsquares", "zt_nd_zqxpal", "the couch's id", "zqxpal's id"];
    const missed = MUST.filter((x) => !mine.all.has(x));
    check(!missed.length, `riley is sent every one of ${MUST.length}`, { missed, found: [...mine.all] });
    check(!unfilled.length, `no route left out unsaid (${doors.length} addresses of ${new Set(doors.map((d) => d.route)).size} routes; ${skipped.length} not a person's: ${[...new Set(skipped.map((s) => s[1]))].join(", ")})`, unfilled);

    console.log("\n-- every door, as a guest --");
    const his = await ask(theo, doors, theirWords, stillOff);
    check(!his.out.size, `every door, without the couch's id and with it: nothing of the couch's (${doors.length})`, Object.fromEntries(his.out));
    check(!back.length, "and none of them puts him back on the couch", back);
    check(!his.broke.size, "nor breaks", Object.fromEntries(his.broke));
  }

  // ---------- his game's still his ----------
  const hisGames = async (label, own) => {
    const qs = own ? `couch=${own}` : "";
    const home = await theo("GET", "/api/me/home?tz=America%2FNew_York", undefined, espn);
    const shows = home.json.shows.flatMap((s) => s.games);
    const [lg, wk] = [shows.find((g) => g.leagueId === leagues.lineup), shows.find((g) => g.leagueId === w.picks.leagueId)];
    check(!!lg && !!wk && lg.guest && wk.guest && lg.couchId === null && wk.couchId === null, `${label}: both games on Home, on nobody's couch as far as it says`, shows);
    const faces = Object.fromEntries((home.json.mates ?? []).map((m) => [m.name, m]));
    check(["zt_nd_alex", "zt_nd_riley", "zt_nd_jordan", "zt_nd_sam"].every((n) => faces[n]) && Object.keys(faces).length === 4 && Object.values(faces).every((m) => !("picture" in m)), `${label}: who he plays with, by name and face, and never a photo`, home.json.mates);
    const space = await theo("GET", `${S}/space${own ? `?${qs}` : ""}`);
    check(space.json.games.some((g) => g.leagueId === leagues.lineup && g.guest) && (own ? !space.json.people.some((p) => p.userId === users.riley) : space.json.people === null), `${label}: it's on the show's pages, with nobody else's place on the show`, space.json);
    const list = await theo("GET", `${S}/games${own ? `?${qs}` : ""}`);
    const view = list.json.games?.find((g) => g.leagueId === leagues.lineup);
    check(view?.table?.length === 5 && view.table.some((r) => r.you), `${label}: its table, everybody in it, him marked`, view?.table);
    const page = await theo("GET", `${S}/games?only=${leagues.lineup}${own ? `&${qs}` : ""}`);
    check(page.json.games?.length === 1, `${label}: its own page`, page.text.slice(0, 200));
    return home;
  };
  if (on("his")) {
    console.log("\n-- the game's still his --");
    await q("INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, '\\x89504e470d0a1a0a'::bytea, 'image/png', now()) ON CONFLICT (user_id) DO NOTHING", [users.riley]);
    const [his, hers] = [await theo("GET", `/api/people/${users.riley}/picture`), await sam("GET", `/api/people/${users.riley}/picture`)];
    check(his.status === 404 && hers.status === 200, "riley's photo is the couch's to see, not his", [his.status, hers.status]);
    await hisGames("on no couch", null);
    // His picks, counted as his.
    const sheet = `${F}/answers?league=${w.picks.leagueId}`;
    const [asked] = (await theo("GET", sheet, undefined, espn)).json.questions;
    const three = Object.fromEntries(asked.games.slice(0, 3).map((g) => [g.id, g.sides[0].id]));
    const saved = await theo("POST", sheet, { answers: { [asked.id]: three } }, espn);
    const picks = (await theo("GET", "/api/me/home", undefined, espn)).json.picks?.find((p) => p.leagueId === w.picks.leagueId);
    check(saved.status === 200 && picks?.mine && picks.in === 3 && picks.who.length === 3 && picks.couchId === null, "three winners picked: Home says three, and who else has", [saved.status, picks]);
    const theirsNow = (await riley("GET", "/api/me/home", undefined, espn)).json.picks?.find((p) => p.leagueId === w.picks.leagueId);
    check(theirsNow?.who.includes(users.theo), "and riley's Home says he has picked", theirsNow);
    // His lineup, set by the route its screen calls.
    const [st] = await q("SELECT state FROM leagues WHERE id = $1", [leagues.lineup]);
    const ep = st.state.episodes.find((e) => e.number === 6) ?? st.state.episodes.at(-1);
    const roster = st.state.castaways.filter((c) => c.ownerIds?.includes(w.seat)).map((c) => c.id);
    const set = await theo("PUT", `/api/leagues/${leagues.lineup}/episodes/${ep.id}/lineups/${w.seat}`, { castawayIds: roster.slice(0, 3) });
    check(set.status === 200, "he can set his lineup", [set.status, set.text.slice(0, 300), roster.length]);
  }

  // ---------- with a couch of his own ----------
  let own = null;
  if (on("his") || on("doors")) {
    own = (await w.did("theo's own couch", theo("POST", "/api/couches", { name: "ZT Theo's" }))).id;
    if (on("his")) await hisGames("with a couch of his own", own);
    if (on("doors")) {
      const { doors } = doorsOf([own], [own]);
      const his = await ask(theo, doors, theirWords, stillOff);
      check(!his.out.size && !back.length, `every door again, with his own couch's id: nothing of theirs (${doors.length})`, { ...Object.fromEntries(his.out), back });
    }
  }

  // ---------- the link he still has ----------
  if (on("link")) {
    console.log("\n-- the couch's link, still in his messages --");
    const inv = await theo("GET", `/api/couches/invite/${w.code}`, undefined, espn);
    check(inv.status === 200 && inv.json.theirs && inv.json.seasons.flatMap((s) => s.games).every((g) => g.you?.playing) && !words(inv.text).length, "the couch's link opens his games, and says nothing of the couch", [inv.status, words(inv.text), inv.text.slice(0, 500)]);
    const no = await theo("POST", "/api/couches/join", { code: w.code });
    check(no.status === 403 && !(await row()), "his link from before doesn't put him back on it", [no.status, no.text]);
    const anew = (await alex("GET", `/api/couches/${couch}/invite`)).json.code;
    const kat = await sam("GET", `/api/couches/invite/${w.code}`);
    check(anew !== w.code && kat.json?.couch?.name === "Zqxcouch", "the next link alex sends is a new one, and the old goes on working for anybody else", [w.code, anew, kat.status]);
    const yes = await theo("POST", "/api/couches/join", { code: anew });
    check(yes.status === 200 && !!(await row()), "asked again with the new link, he's on it", yes.text);
    const old = await theo("POST", "/api/couches/join", { code: w.code });
    check(old.status === 200, "and the old link is a link again, now that's over", old.text);
    await w.did("just this game again", alex("POST", PEOPLE, { action: "justGames" }));
  }

  // ---------- a game's own link ----------
  if (on("game")) {
    console.log("\n-- a game's own link --");
    const out = (method, url, body, headers) => app.ask(method, url, body, { ...espn, ...headers });
    const dad = await w.account("dad");
    const place = async (who) => (await q("SELECT m.invited_by, m.role FROM league_memberships m WHERE m.league_id = $1 AND m.user_id = $2", [leagues.lineup, users[who]]))[0] ?? null;
    const off = async (who) => !(await w.onCouch(who));
    const [again, sams] = [await riley("GET", LINK(leagues.lineup)), await sam("GET", LINK(leagues.lineup))];
    check(/^[A-HJ-NP-Z2-9]{6}$/.test(own1) && again.json.code === own1 && sams.json.code !== own1, "each of the couch has a link of their own to a game, the same one each time", [own1, again.text, sams.text]);
    const cant = [await theo("GET", LINK(leagues.lineup)), await dad("GET", LINK(leagues.lineup)), await out("GET", LINK(leagues.lineup)), await riley("GET", LINK("00000000-0000-4000-8000-000000000000"))];
    check(cant.every((r) => r.status >= 400 && r.status < 500 && !words(r.text).length), "a guest hasn't, nor has anybody else", cant.map((r) => [r.status, r.text]));

    const open = `/api/games/invite/${own1}`;
    const page = await out("GET", open);
    const [ses] = page.json.seasons ?? [];
    check(page.status === 200 && page.json.just && page.json.from === "zt_nd_riley" && page.json.seasons.length === 1 && ses.games.length === 1 && ses.games[0].name === "Lineup League", "signed out, its page is told the one game and whose link it is", page.text.slice(0, 400));
    check(!words(page.text).length && !page.json.couch.id && !page.json.couch.size, "signed out, and nothing of the couch it's on", [words(page.text), page.json.couch]);
    check(ses.games[0].faces.length === 5 && ses.games[0].faces.every((f) => "face" in f) && !/seen|week"/i.test(JSON.stringify(ses.games[0].faces)), "who's in it is there, by the face each chose", ses.games[0].faces);
    const his = await dad("GET", open);
    check(his.status === 200 && !words(his.text).length && !his.json.onIt && his.json.seasons[0].games[0].you && !his.json.seasons[0].games[0].you.playing, "signed in it's told the same, and that he isn't in it", his.text.slice(0, 300));

    const bad = [await out("GET", `/api/couches/invite/${own1}`), await dad("GET", `/api/couches/invite/${own1}`), await dad("POST", "/api/couches/join", { code: own1 })];
    check(bad.every((r) => r.status === 404 && !words(r.text).length) && (await off("dad")), "to the couch's routes it's no such code, and puts nobody on the couch", bad.map((r) => [r.status, r.text]));
    const other = [await out("GET", `/api/games/invite/${w.code}`), await dad("POST", "/api/games/join", { code: w.code, action: "join" }), await out("GET", `/api/games/join?code=${own1}`), await out("POST", "/api/games/join", { code: own1, action: "join" })];
    check(other.map((r) => r.status).join() === "404,404,401,401" && other.every((r) => !words(r.text).length), "nor is the couch's code a game's; and it takes somebody signed in to join", other.map((r) => [r.status, r.text]));
    check((await app.load("src/lib/server/game-invites.ts").isGameCode(own1)) && !(await app.load("src/lib/server/game-invites.ts").isGameCode(w.code)), "the page can tell which of the two a code is");

    // Played at each one's own pace: who's in it, and not how far each is.
    const paced = (yes) => q("UPDATE leagues SET state = jsonb_set(state, '{settings,ownPace}', $2::jsonb) WHERE id = $1", [leagues.lineup, JSON.stringify(yes)]);
    await paced(true);
    const [far, hers] = [await dad("GET", `/api/games/join?code=${own1}`), await alex("GET", `/api/couches/${couch}/games/${leagues.lineup}`)];
    check(far.status === 200 && !("playing" in far.json) && !words(far.text).length && Array.isArray(hers.json.playing), "at your own pace, how far each player is waits till he's one of them; the couch is told", [far.text.slice(0, 300), hers.text.slice(0, 200)]);
    await paced(false);

    // In.
    const ways = await dad("GET", `/api/games/join?code=${own1}&start=6`);
    const team = ways.json.pool.slice(0, ways.json.team).map((c) => c.id);
    const none = await dad("POST", "/api/games/join", { code: own1, action: "join", start: 6, team: [] });
    check(none.status === 400 && !(await place("dad")), "what the game asks first is asked: no team, no seat", [none.status, none.text]);
    const came = await pushed(() => dad("POST", "/api/games/join", { code: own1, action: "join", start: ways.json.starts.live, team }), 14_000);
    check(came.r.status === 200 && (await place("dad"))?.invited_by === users.riley && (await off("dad")), "he joins by it: a seat, by riley's link, and no place on the couch", [came.r.text, await place("dad")]);
    // (A join's told after its Undo has gone, so the world's own, a few seconds before, can come in among them.)
    check(came.to("riley").some((p) => /zt_nd_dad joined|zt_nd_dad and|and zt_nd_dad/.test(p.title + p.body)) && !/Zqxcouch/i.test(JSON.stringify(came.all)), "whoever's in the game hears he's in", came.all);
    await dad("GET", "/api/me/home?tz=America%2FNew_York", undefined, espn);
    const again2 = await dad("POST", "/api/games/join", { code: own1, action: "join" });
    check((await off("dad")) && again2.status === 409 && (await dad("GET", open)).json.seasons[0].games[0].you.playing, "nor does a look at Home put him there; the link opens his game now", again2.text);

    // A week's picks: only whoever sent it hears.
    const wk = (await riley("GET", LINK(w.picks.leagueId))).json.code;
    const kim = await w.account("kim");
    await phone(pool, users.alex, "alex");
    const inWeek = await pushed(() => kim("POST", "/api/games/join", { code: wk, action: "join" }, espn), 14_000);
    check(inWeek.r.status === 200 && (await off("kim")) && inWeek.to("riley").length === 1 && /kim/.test(JSON.stringify(inWeek.to("riley"))) && !inWeek.to("sam").length && !inWeek.to("alex").length && !inWeek.to("theo").length, "into a week's picks: riley, who sent it, hears she's in, and nobody else", [inWeek.r.text, inWeek.all]);

    // Ask first, then nobody new.
    const rule = (mode) => w.did(`who can join: ${mode}`, alex("PATCH", `${S}/backstage/game?${C}&game=${leagues.lineup}`, { taps: tapsOf({ joinMode: mode }) }));
    await rule("ask");
    const lee = await w.account("lee");
    await phone(pool, users.lee, "lee");
    const asked = [await lee("POST", "/api/games/join", { code: own1, action: "join", start: 6, team }), await lee("POST", "/api/games/join", { code: own1, action: "ask" })];
    const [req] = await q("SELECT id, code FROM game_join_requests WHERE user_id = $1 AND decided_at IS NULL", [users.lee]);
    check(asked[0].status === 403 && asked[1].status === 200 && req?.code === own1 && (await off("lee")), "a game that asks first asks her too", asked.map((r) => [r.status, r.text]));
    const need = (await alex("GET", `${S}/backstage?${C}`)).json.needs?.find((n) => n.request?.id === req.id);
    check(/zt_nd_riley’s link, not on the couch/.test(need?.detail ?? ""), "whoever runs it sees whose link she came by, and that she isn't on the couch", need);
    const yes = await pushed(() => alex("POST", `/api/couches/${couch}/requests/${req.id}`, { letIn: true }));
    const hears = yes.to("lee");
    check(hears.length === 1 && JSON.stringify(hears[0]).includes(`/join/${own1}`) && !words(JSON.stringify(hears)).length, "she hears she's in, and it opens the same link", hears);
    const bell = await lee("GET", "/api/me/notifications");
    const told = (bell.json.notes ?? []).find((n) => n.act?.label === "Join");
    check(told?.act.href === `/join/${own1}` && !words(bell.text).length, "and so does Join, on her bell: the game's own page isn't hers to open yet", bell.json.notes);
    const inNow = await lee("POST", "/api/games/join", { code: own1, action: "join", start: 6, team });
    check(inNow.status === 200 && (await off("lee")), "which lets her in, and not onto the couch", inNow.text);
    await rule("locked");
    const mo = await w.account("mo");
    const shut = [await mo("POST", "/api/games/join", { code: own1, action: "join", start: 6, team }), await mo("GET", open)];
    check(shut[0].status === 403 && shut[1].json.seasons[0].games[0].mode === "locked" && !words(shut[1].text).length, "a game that takes nobody new takes nobody by its link", shut.map((r) => [r.status, r.text.slice(0, 200)]));
    await rule("open");

    // Early access: it lets somebody in where a couch's code does, and not where it doesn't.
    const setting = async (mode) => (await q("DELETE FROM app_settings WHERE key = 'signups'"), mode && (await q("INSERT INTO app_settings (key, value) VALUES ('signups', $1::jsonb)", [JSON.stringify(mode)])));
    const [was] = await q("SELECT value FROM app_settings WHERE key = 'signups'");
    const approved = async (who) => (await q(`SELECT approved FROM "user" WHERE id = $1`, [users[who]]))[0].approved;
    await q(`UPDATE "user" SET approved = false WHERE id = $1`, [users.mo]);
    await setting("approve");
    const waits = await mo("POST", "/api/games/join", { code: own1, action: "join", start: 6, team });
    await setting("invites");
    const let1 = await mo("POST", "/api/games/join", { code: own1, action: "join", start: 6, team });
    check(waits.status === 403 && let1.status === 200 && (await approved("mo")) === true, "early access: a link lets somebody in where invites do, and only there", [waits.text, let1.text]);
    await setting(was?.value ?? null);

    // It's as good as whoever made it being on the couch.
    const casey = await w.account("nan");
    await q("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')", [couch, users.nan]);
    const nans = (await casey("GET", LINK(leagues.lineup))).json.code;
    const worked = (await out("GET", `/api/games/invite/${nans}`)).status;
    await q("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, users.nan]);
    const dead = [await out("GET", `/api/games/invite/${nans}`), await casey("POST", "/api/games/join", { code: nans, action: "join", start: 6, team })];
    check(worked === 200 && dead.every((r) => r.status === 404 && !words(r.text).length), "somebody comes off the couch: their link stops with them", dead.map((r) => [r.status, r.text]));
  }

  // ---------- what's the couch's to do ----------
  if (on("writes")) {
    console.log("\n-- what's the couch's to do --");
    const was = await lines();
    const polls = await count("SELECT count(*) AS n FROM couch_polls WHERE couch_id = $1", [couch]);
    const plans = await count("SELECT count(*) AS n FROM watch_plans WHERE couch_id = $1", [couch]);
    const all = await count("SELECT count(*) AS n FROM leagues WHERE couch_id = $1", [couch]);
    const L = `league=${encodeURIComponent(w.FB)}`;
    const tries = [
      ["say something in its Chat", "POST", `${S}/chat?${C}`, { text: "zt let me in" }],
      ["mark its Chat read", "POST", `${S}/chat/read?${C}`, { at: new Date().toISOString() }],
      ["change a line of theirs", "PATCH", `${S}/chat/${w.said.chat.message.id}?${C}`, { text: "zt" }],
      ["put an emoji on one", "POST", `${S}/chat/${w.said.chat.message.id}/react?${C}`, { emoji: "🔥" }],
      ["say something to the couch", "POST", `/api/couches/${couch}/chat`, { text: "zt let me in", hold: null }],
      ["mark the couch's Chat read", "POST", `/api/couches/${couch}/chat/read`, {}],
      ["change a line said to the couch", "PATCH", `/api/couches/${couch}/chat/${w.said.couch.message.id}`, { text: "zt" }],
      ["put an emoji on it", "POST", `/api/couches/${couch}/chat/${w.said.couch.message.id}/react`, { emoji: "🔥" }],
      ["say something on an episode's page", "POST", `${S}/talk/5?${C}`, { text: "zt let me in" }],
      ["say something in its watch along", "POST", `${S}/watch/5?${C}`, { at: 60000, kind: "text", text: "zt let me in" }],
      ["start a session of it", "POST", `${S}/watch/5/session?${C}`, { mode: "watching", at: 0, running: true }],
      ["make a call in it", "POST", `${S}/watch/6/calls?${C}`, { question: "zt?", at: 0 }],
      ["start a poll", "POST", `${S}/polls?${C}`, { question: "zt who goes", options: ["a", "b"] }],
      ["vote in one", "POST", `/api/polls/${w.said.poll.id}`, { option: "1" }],
      ["plan a night", "POST", `${S}/plans?${C}`, { episode: 6, how: "live", invite: [users.riley] }],
      ["say I'm in to one", "POST", `/api/plans/${w.plan?.id}`, { answer: "in" }],
      ["leave somebody a note", "POST", `/api/couches/${couch}/notes`, { to: users.riley, seasonId: season, episode: 5, text: "zt" }],
      ["ask what they watch", "POST", `/api/couches/${couch}/watch-ask`, {}],
      ["say something in the league's room", "POST", `/api/sports/league/chat?${L}&${C}`, { text: "zt let me in" }],
      ["say he's watching with them", "POST", `/api/sports/watching?${C}`, { league: w.FB, game: w.night.id, on: true }],
      ["take a victory lap", "POST", `/api/sports/laps?${L}&${C}`, { game: w.night.id }],
      ["start a game on the couch", "POST", `/api/sports/start?${C}`, { league: w.FB, team: w.night.home, games: [w.night.id], game: "squares", only: true, tell: false }],
      ["start one on the show", "POST", `${S}/start?${C}`, { game: "survivalPool", tell: false }],
      ["join another of its games", "POST", `/api/couches/${couch}/games/${w.squares.leagueId}`, { action: "join" }],
      ["ask to join one", "POST", `/api/couches/${couch}/games/${leagues.outlast}`, { action: "ask" }],
      ["pick on its week by the couch's sheet", "POST", `/api/sports/couch/picks?${C}`, { league: w.FB, picks: {} }],
      ["get its code", "GET", `/api/couches/${couch}/invite`],
      ["get one of its games' links, his own game's too", "GET", LINK(leagues.lineup)],
      ["make it a new one", "POST", `/api/couches/${couch}/invite`],
      ["name it", "POST", `/api/couches/${couch}`, { action: "rename", name: "zt" }],
      ["bring somebody in", "POST", `/api/leagues/${leagues.lineup}/invites`, { identifier: "zt_nd_casey" }],
      ["see who's been asked in", "GET", `/api/leagues/${leagues.lineup}/invites`],
      ["run its games", "GET", `${S}/backstage?${C}`],
      ["take somebody out of one", "POST", `${S}/backstage/members/${users.sam}/remove?${C}`, {}],
      ["leave the couch's games by the couch's id", "POST", `${S}/leave?${C}`, {}],
    ];
    const err = console.error;
    console.error = () => {};
    for (const [what, method, url, body] of tries) {
      const r = await theo(method, url, body, espn);
      check(r.status >= 400 && r.status < 500 && !words(r.text).length, `he can't ${what}`, [r.status, r.text.slice(0, 300)]);
    }
    console.error = err;
    check((await lines()) === was && (await count("SELECT count(*) AS n FROM couch_polls WHERE couch_id = $1", [couch])) === polls && (await count("SELECT count(*) AS n FROM watch_plans WHERE couch_id = $1", [couch])) === plans && (await count("SELECT count(*) AS n FROM leagues WHERE couch_id = $1", [couch])) === all, "and nothing of the couch's has changed");
    check(!(await q("SELECT 1 FROM couch_poll_votes v JOIN couch_polls p ON p.id = v.poll_id WHERE v.user_id = $1 AND p.couch_id = $2", [users.theo, couch]).catch(() => [])).length, "nor has he a vote in it");
  }

  // ---------- what the couch does ----------
  if (on("told")) {
    console.log("\n-- what the couch does, and his phone --");
    // (Somebody into a game he's in is his to hear, and those of the parts before come late, all in one: said with none of the couch's words in it.)
    const his = (p) => /^New league member/.test(p.title) && !words(JSON.stringify(p)).length;
    const nobody = (got, what) => check(!got.to("theo").some((p) => !his(p)), `${what}: nothing on his phone`, got.to("theo"));
    for (const [what, say] of [
      ["a line in Chat", () => riley("POST", `${S}/chat?${C}`, { text: "zqxpush the vote" })],
      ["a line to the couch, for everybody now", () => riley("POST", `/api/couches/${couch}/chat`, { text: "zqxpush dinner at seven", hold: null })],
      ["a line to the couch that waits for his game's show", () => riley("POST", `/api/couches/${couch}/chat`, { text: "zqxpush did you see", hold: season })],
      ["a line on an episode's page", () => riley("POST", `${S}/talk/5?${C}`, { text: "zqxpush on Five" })],
    ]) {
      const got = await pushed(say);
      check(got.r.status === 200 && got.to("sam").length === 1, `${what} reaches sam's`, [got.r.text.slice(0, 200), got.all]);
      nobody(got, what);
    }
    nobody(await pushed(() => riley("POST", `/api/sports/league/chat?league=${encodeURIComponent(w.FB)}&${C}`, { text: "zqxpush in the room" }, espn)), "a line in the league's room");
    nobody(await pushed(() => riley("POST", `${S}/polls?${C}`, { question: "zqxpush again", options: ["zqxa", "zqxb"] })), "a poll");
    nobody(await pushed(() => alex("POST", `${S}/start?${C}`, { game: "survivalPool", tell: true })), "a game started, and the couch told");
    nobody(await pushed(() => sam("POST", `/api/couches/${couch}/watch-ask`, {})), "what do you watch");
    if (w.plan) nobody(await pushed(() => riley("POST", `/api/plans/${w.plan.id}`, { action: "off" }), 9500), "a planned night called off");
    const bell = await theo("GET", "/api/me/notifications");
    check(!words(bell.text).length, "nor anything of it in his bell", bell.text.slice(0, 600));
  }

  // ---------- a reveal ----------
  if (on("reveal")) {
    console.log("\n-- his reveal --");
    const at4 = async (who) => {
      await q("UPDATE league_memberships SET results_seen_through = 4 WHERE user_id = $1 AND league_id = $2", [users[who], leagues.lineup]);
      await q("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [users[who], season]);
      await q("UPDATE leagues SET state = jsonb_set(state, '{players}', (SELECT jsonb_agg(CASE WHEN p->>'id' = $2 AND p ? 'lateJoin' THEN jsonb_set(jsonb_set(p, '{lateJoin,startEpisode}', '5'), '{lateJoin,seenThrough}', '4') ELSE p END ORDER BY i) FROM jsonb_array_elements(state->'players') WITH ORDINALITY x(p, i))) WHERE id = $1", [leagues.lineup, w.seat]);
    };
    const reveals = (who) => count("SELECT count(*) AS n FROM chat_messages WHERE type = 'reveal' AND user_id = $1", [users[who]]);
    await at4("theo");
    await at4("riley");
    await q("UPDATE league_memberships SET results_seen_through = 4 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [users.riley, [leagues.outlast, leagues.pool]]);
    const [t0, r0] = [await reveals("theo"), await reveals("riley")];
    const own2 = own ?? null;
    const his = await pushed(() => theo("POST", `${S}/reveal`, { episode: 5, ...(own2 ? { couch: own2 } : {}) }));
    const hers = await riley("POST", `${S}/reveal`, { episode: 5, couch });
    check(his.r.status === 200 && !words(his.r.text).length, "he reveals Episode 5 in his game, and nothing of the couch's comes with it", [his.r.status, words(his.r.text), his.r.text.slice(0, 300)]);
    check(hers.status === 200 && (await reveals("riley")) > r0, "riley's reveal is said in the couch's Chat", hers.text.slice(0, 200));
    check((await reveals("theo")) === t0, "his says nothing in the couch's Chat");
    // (Whoever was put on the couch earlier in the check is told of in one go a while after, and that can land here: nothing to do with him.)
    const other = (p) => /^couch-joined/.test(p.tag ?? "") && !/theo/i.test(`${p.title} ${p.body}`);
    check(["sam", "riley"].every((x) => his.to(x).every(other)), "and nobody on the couch hears of it", his.all);
  }

  // ---------- what the couch is sent of him ----------
  if (on("couch")) {
    console.log("\n-- what the couch is sent of him --");
    const { doors } = doorsOf([couch]);
    const got = await ask(alex, doors, (raw) => ((text) => [...new Set([...(text.match(/\w*zqy\w*/gi) ?? []), ...(text.includes(w.theirs) ? ["that show's id"] : [])])])(opened(raw)));
    got.out.delete("/api/catalog");
    check(!got.out.size, `every door, as whoever started the couch: never what else he watches (${doors.length})`, Object.fromEntries(got.out));
    const home = (await alex("GET", "/api/me/home", undefined, espn)).json;
    const it = home.couches.find((c) => c.id === couch);
    check(!it.members.some((m) => m.userId === users.theo) && home.mates?.some((m) => m.userId === users.theo && m.name === "zt_nd_theo"), "he isn't one of the couch's people, and has his face in the game", home.mates);
    const table = (await alex("GET", `${S}/games?${C}&only=${leagues.lineup}`)).json.games[0].table;
    check(table.some((r) => r.name === "zt_nd_theo" || r.name === "theo"), "and his place in its table", table);
  }

  // ---------- coming in ----------
  if (on("in")) {
    console.log("\n-- into a game by name --");
    await w.person("casey");
    const [inv] = await q("INSERT INTO league_invites (league_id, invited_by, identifier) VALUES ($1, $2, 'zt_nd_casey') RETURNING id", [w.squares.leagueId, users.riley]);
    const r = await w.as.casey("POST", `/api/invites/${inv.id}/accept`, {}, espn);
    const seat = await q("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [w.squares.leagueId, users.casey]);
    check(r.status === 200 && seat.length === 1 && !(await w.onCouch("casey")), "a seat in a game puts nobody on its couch", [r.status, r.text.slice(0, 200), await w.onCouch("casey")]);
    await w.as.casey("GET", "/api/me/home", undefined, espn);
    check(!(await w.onCouch("casey")), "nor does their first look at Home");
  }

  // ---------- leaving ----------
  if (on("his")) {
    console.log("\n-- his way out --");
    const said = await theo("POST", `${S}/leave?league=${leagues.lineup}`, { preview: true });
    check(said.status === 200 && said.json.games.join() === "Lineup League" && !words(said.text).length, "leaving it says which game, and nothing of the couch", said.text);
    const out = await theo("POST", `${S}/leave?league=${leagues.lineup}`, {});
    const gone = await q("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagues.lineup, users.theo]);
    check(out.status === 200 && !gone.length && !(await row()), "he leaves it, with no couch asked after", out.text);
    check((await theo("POST", `${S}/leave?league=${leagues.outlast}`, {})).status === 404, "and can't leave one that isn't his");
  }

  // ---------- the couch deleted ----------
  if (on("gone")) {
    console.log("\n-- the desk deletes the couch --");
    await q(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [users.casey]);
    const desk = await w.person("casey").then(() => app.signIn("zt_nd_casey", W.PASSWORD));
    const got = await pushed(() => desk("POST", `/api/desk/couches/${couch}`, { delete: true }), 2500);
    const his = got.to("theo");
    check(got.r.status === 200 && got.to("sam").some((p) => /Zqxcouch/.test(p.title)), "whoever was on it hears it's gone, by name", [got.r.text, got.all]);
    check(his.length === 1 && /deleted/.test(his[0].title) && !words(JSON.stringify(his)).length, "he hears of the games he was in, and never whose they were", his);
  }

  await unphone(pool);
  if (!arg("keep")) await w.down();
  await at.close();
  await app.close();
  await pool.end();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  console.log("FAIL  it stopped: " + String(e.message).slice(0, 300));
  process.exit(1);
});
