/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the check that tries, on purpose, to spoil a couch's watch along by its four letters (docs/design-round/one-room-shape.md, step 3; src/lib/
// server/letters.ts). The couch (just-this-game-world.js) has one of everything a couch has, each with a word starting zqx that's nowhere else. Sam sends the
// letters for tonight's game; Dev, who has no account, comes in by them; Casey comes with one of her own. Then:
//
//   door     what the letters say to somebody signed out: whose, the game, how many are there, and nothing else. Wrong ones, and a party's
//   guess    letters tried till they work: five wrong and that address waits, longer each time, right ones too; and nobody else does
//   in       by a name alone: what won't do, one that looks like somebody's there, an account with no password, and the couch told who and whose letters
//   back     nothing said before he came, by any way of asking for it; and from when he's back, if he goes and comes again
//   doors    every GET the app answers (every-door.js), as him, with the couch's id and his pass: not a word of the couch's, nor its id, nor the letters
//   writes   what's the couch's to do is refused him: the letters, taking somebody out, another game's thread, somebody else's pass
//   flood    too fast, too many, the same again, words, links and numbers; a moment of his own choosing; and nobody's phone buzzes
//   reddit   a thread of his finding is refused, whatever couch he says it's for, while he's in it and once he's been taken out; the couch's own still go in
//   off      letters off: nobody new, nor an account made for them, and whoever's in stays. On again: the same ones
//   out      taken out: at once, with what he'd said, and the letters changed; Undo, and he's back with all of it. Two out and an Undo lets the other in by nothing
//   gone     the last of the couch goes: five minutes, and he's out too, in words; a reload isn't going; Just me shuts the letters
//   over     half an hour after the final
//
//   node scripts/dev-test/check-letters.js [--only=door,back] [--port=3173]
//   node scripts/dev-test/check-letters.js --propped[=back,guess]     each thing that stops him, taken away, one at a time, in a copy of the source: the check
//             has to say so
//
// No server and no browser: the routes run in this process (in-process.js). Needs .env.local's local database, migrated; brings the zt_nd couch up and takes
// it down after. Exit 1 on a failure. About a minute; each of --propped about half of one.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) || true : d;
};
const HERE = path.join(__dirname, "..", "..");

// ---------- each thing that stops him, taken away ----------

const L = "src/lib/server/letters.ts";
const CHAT = "src/lib/server/league-chat.ts";
const PROPS = {
  back: { what: "he's read the talk from before he came", file: CHAT, from: "AND created_at >= $4::timestamptz", to: "AND $4::timestamptz IS NOT NULL", only: "back", says: /before he came/ },
  thread: { what: "he has the league's whole room, not the one game", file: CHAT, from: "AND sports_event = $3 ", to: "AND $3::text IS NOT NULL ", only: "doors", says: /this game alone/ },
  id: { what: "his phone's told whose couch it is", file: "src/app/api/sports/league/chat/route.ts", from: "guest: { by: guest.by, since: guest.since }", to: "guest: { ...guest }", only: "doors", says: /every door/ },
  pass: { what: "anybody's pass is anybody's", file: L, from: "WHERE g.id = $1 AND g.user_id = $2`,", to: "WHERE g.id = $1 AND $2::text IS NOT NULL`,", only: "writes", says: /somebody else's pass/ },
  guess: { what: "wrong letters cost nothing", file: L, from: "    const w = door.wrong(from);", to: "    const w = 0 as number;", only: "guess", says: /waits a minute/ },
  name: { what: "he can be called what somebody there is", file: L, from: "  if (rows.some((x) => alike(x.name) === as || alike(x.name) === whole)) throw", to: "  if (rows.length < 0 && as === whole) throw", only: "in", says: /looks like/ },
  closed: { what: "letters that are off let somebody in", file: L, from: "notNow(f, !!now?.open && now.letters === f.letters, rows[0].guests)", to: "notNow(f, true, rows[0].guests)", only: "off", says: /nobody new/ },
  early: { what: "an account's made for somebody who isn't let in", file: L, from: "  const shut = notNow(r.found, r.found.open, g[0].n);", to: "  const shut = notNow(r.found, true, 0);", only: "off", says: /no account/ },
  taken: { what: "somebody taken out goes on reading", file: L, from: "  if (g.is_out) throw", to: "  if (g.is_out && !g.game) throw", only: "out", says: /can't read/ },
  same: {
    what: "the letters stay as they were when somebody's taken out",
    file: L,
    from: "    await make(db, n, now.game, now.made_by, now.open);",
    to: '    await db.query("UPDATE watch_letters SET ended_at = NULL WHERE couch_id = $1 AND event_id = $2 AND letters = $3", [n.couchId, n.event, now.letters]);',
    only: "out",
    says: /letters have changed/,
  },
  undo: {
    what: "an Undo brings back the letters somebody taken out before him has",
    file: L,
    from: "before[0].letters, now.open]);",
    to: '(await db.query("SELECT letters FROM watch_guests WHERE couch_id = $1 AND event_id = $2 AND user_id = $3", [n.couchId, n.event, who])).rows[0].letters, now.open]);',
    only: "out",
    says: /two out/,
  },
  lines: { what: "what somebody taken out had said stays", file: "src/lib/server/said-write.ts", from: '"DELETE FROM chat_messages WHERE couch_id = $1 AND', to: '"DELETE FROM chat_messages WHERE false AND couch_id = $1 AND', only: "out", says: /gone with him/ },
  gone: { what: "he's there with nobody of the couch's", file: L, from: "  const gone = couchGone(n);", to: "  const gone = null as ReturnType<typeof couchGone>;", only: "gone", says: /Sam's gone/ },
  over: { what: "it goes on after the game", file: L, from: "  if (g.over || !g.game) throw", to: "  if (!g.game) throw", only: "over", says: /half an hour/ },
  flood: { what: "he types as fast as he likes", file: CHAT, from: "  if (no) throw", to: "  if (no && !night) throw", only: "flood", says: /five seconds/ },
  words: {
    what: "anything he types goes",
    file: CHAT,
    from: `  if ("why" in said) throw new HttpError(400, said.why === "link" ? "No links or numbers here" : "That won't go here");`,
    to: `  if ("why" in said) return postAsGuest(user, guest, { ...body, text: "well" + Math.random().toString(36).replace(/[^a-z]/g, "") });`,
    only: "flood",
    says: /the filter/,
  },
  moment: { what: "a line of his is said when he says it was", file: CHAT, from: "eventName: guest.game.name, moment: null }", to: "eventName: guest.game.name, moment: Number((body as { moment?: unknown }).moment) || null }", only: "flood", says: /when it was typed/ },
  buzz: {
    what: "his line buzzes the couch's phones",
    file: CHAT,
    from: "  if (!again) talk.said(night, user.id, said.text);",
    to: '  if (!again) talk.said(night, user.id, said.text), notifyLeagueChat({ messageId: line.id, authorId: user.id, authorName: "x", text: said.text, couchId: guest.couchId, league: guest.league, event: guest.event, eventName: null });',
    only: "flood",
    says: /nobody's phone/,
  },
  reddit: { what: "he puts a Reddit thread of his choosing in", file: "src/app/api/reddit/pick/route.ts", from: '  if ("league" in asked && (await guestOn(user.id, asked.league))) throw', to: '  if ("league" in asked && !(await guestOn(user.id, asked.league)) && !user.id) throw', only: "reddit", says: /a thread of his finding/ },
  justme: { what: "Sam's gone to Just me and his letters go on letting people in", file: "src/app/api/sports/watching/route.ts", from: "await shutBehind(user.id, game);", to: "await Promise.resolve(game);", only: "gone", says: /Just me/ },
};

if (arg("propped")) {
  const { spawnSync } = require("child_process");
  const want = arg("propped") === true ? Object.keys(PROPS) : String(arg("propped")).split(",");
  let bad = 0;
  for (const name of want) {
    const p = PROPS[name];
    if (!p) throw new Error(`nothing called ${name}: ${Object.keys(PROPS).join(", ")}`);
    const root = path.join(HERE, ".ui-atlas", "propped", `letters-${name}`);
    fs.rmSync(root, { recursive: true, force: true });
    for (const d of ["src", "db", "tests/fixtures", "rooms/src"]) fs.cpSync(path.join(HERE, d), path.join(root, d), { recursive: true });
    const file = path.join(root, p.file);
    const src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    if (src.split(p.from).length !== 2) throw new Error(`${name}: what stops him isn't in ${p.file} once any more`);
    fs.writeFileSync(file, src.replace(p.from, () => p.to));
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [__filename, `--only=${p.only}`, `--port=${arg("port", "3173")}`], { cwd: HERE, encoding: "utf8", env: { ...process.env, IN_PROCESS_ROOT: root }, maxBuffer: 1 << 26 });
    // (One that stopped half way said nothing of it.)
    const fails = r.stdout.split("\n").filter((l) => l.startsWith("FAIL") && !l.startsWith("FAIL  it stopped"));
    const hit = fails.find((l) => p.says.test(l));
    if (r.status === 0 || !hit) bad++;
    const why = hit ? hit.slice(0, 240) : `the check said nothing of it: ${(fails[0] ?? r.stdout.split("\n").find((l) => l.startsWith("FAIL")) ?? r.stderr).slice(0, 400)}`;
    console.log(`${hit ? "PASS" : "FAIL"}  taken away: ${p.what} (${Math.round((Date.now() - t0) / 1000)} s)\n        ${why}`);
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(bad ? `\n${bad} of ${want.length} could be taken away and nothing would say so` : `\nevery one of ${want.length} noticed`);
  process.exit(bad ? 1 : 0);
}

const { Pool } = require("pg");
const W = require("./just-this-game-world");
const { everyDoor } = require("./every-door");
const { app: appOf, phone, unphone } = require("./in-process");
const fakeReddit = require("./fake-reddit");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
const app = appOf({ whole: true });
const ONLY = arg("only") ? new Set(String(arg("only")).split(",")) : null;
const on = (part) => !ONLY || ONLY.has(part);
const SEC = 1000;
const MIN = 60 * SEC;

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 900)})`}`);
  if (!ok) failed++;
  return ok;
};
// What's counted in the process (tries, how fast somebody types, who's there) goes by its clock, which is ours to move.
const real = Date.now;
let shift = 0;
Date.now = () => real() + shift;
const later = (ms) => void (shift += ms);

(async () => {
  const at = await W.serve(app, Number(arg("port", "3173")));
  const w = await W.up(pool, app, { off: null, say: console.log });
  const { q, users, couch, season, leagues } = w;
  const { alex, riley, sam, jordan } = w.as;
  const espn = w.football.headers;
  const made = [];
  try {
    await q(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
    const EVENT = w.night.id;
    const N = { couch, league: w.FB, event: EVENT };
    const game = {
      name: "Bills at Chiefs",
      at: new Date(real() - 40 * MIN).toISOString(),
      sides: [{ id: "9307", short: "Bills", abbr: "BUF", color: "00338d" }, { id: "9308", short: "Chiefs", abbr: "KC", color: "e31837" }],
    };
    const chat = (who, rest = "") => `/api/sports/league/chat${rest}?${new URLSearchParams({ league: w.FB, ...who })}`;
    const THREAD = { event: EVENT, eventAt: game.at, eventName: game.name };
    /** Somebody on the couch, on the game's watch along: heard from, and what their phone's told. */
    const there = async (as, more = {}) => as("GET", chat({ couch, on: EVENT, told: "1", ...more }), undefined, espn);
    let n = 0;
    const from = () => ({ "x-forwarded-for": `10.9.${Math.floor(n / 200)}.${(n++ % 200) + 1}` });
    const look = (letters, h = from()) => app.ask("GET", `/api/letters/${letters}`, undefined, h);
    /** Somebody with no account, in by the letters: their own way of asking, and their pass. */
    const comeBy = async (letters, body, h = from()) => {
      const r = await app.ask("POST", `/api/letters/${letters}`, { pick: "9308", face: "frog.party.open.tongue", colour: "#5089c9", ...body }, h);
      const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      const id = cookie ? (await q(`SELECT id, username, name FROM "user" WHERE name = $1 ORDER BY "createdAt" DESC LIMIT 1`, [body.name.trim()]))[0] : null;
      if (id) made.push(id.id);
      return { r, id, pass: r.json?.pass ?? null, as: (method, url, b, head = {}) => app.ask(method, url, b, { cookie, ...espn, ...head }) };
    };
    const say = (as, who, text, more = {}) => as("POST", chat(who), { text, ...THREAD, ...more }, espn);
    // (A signed pass is letters at random, and one in a few thousand spells zQx: what's read is what's in it.)
    const opened = (text) => text.replace(/\b[\w-]{40,}(?:\.[\w-]{20,})?/g, (t) => (/[a-z]/.test(t) && /[A-Z]/.test(t) && /\d/.test(t) ? Buffer.from(t.split(".")[0], "base64url").toString("latin1") : t));
    const count = async (sql, v) => Number((await q(sql, v))[0].n);

    await there(sam);
    await say(riley, { couch }, "zqxbefore the letters were out");
    const letters = (await sam("POST", "/api/letters", { ...N, on: true, game })).json.letters;
    check(/^[AEUY][BCDFGHJKLMNPQRTWXZ]{3}$/.test(letters), "Sam's letters: one of ours, and never a party's", letters);
    const dev = await comeBy(letters, { name: "Dev" });
    check(dev.r.status === 200 && !!dev.pass, "Dev's in, by a name", dev.r.text);
    const P = { pass: dev.pass };
    const D = () => dev.as("GET", chat(P));
    await D();
    /** Each part from the same place: Sam there, the letters on, and Dev in by them. */
    const fresh = async () => {
      await there(sam);
      const now = (await sam("POST", "/api/letters", { ...N, on: true, game })).json.letters;
      if ((await D()).status !== 200) await dev.as("POST", `/api/letters/${now}`, {}, from());
      await D();
      return now;
    };

    /** Everything his phone could be sent that isn't his to know. */
    const words = (raw) => {
      const text = opened(raw);
      return [...new Set([...(text.match(/\w*zqx\w*/gi) ?? []), ...(text.includes(couch) ? ["the couch's id"] : []), ...(text.includes(users.zqxpal) ? ["zqxpal's id"] : []), ...(new RegExp(`\\b${letters}\\b`).test(text) ? ["the letters"] : [])])];
    };

    if (on("door")) {
      console.log("\n-- the door --");
      const r = await look(letters);
      const f = r.json.found;
      check(f?.by.name === "Sam" && f.game.name === "Bills at Chiefs" && f.here === 2 && f.door === "open" && f.you === null, "signed out, it says whose, the game and how many are there", r.text);
      check(!words(r.text.replace(new RegExp(letters, "g"), "")).length && !/Riley|Dev|score/i.test(r.text), "and nothing else: nobody else's name, nothing of the couch, no score", r.text);
      check((await look(letters.toLowerCase())).json.found?.letters === letters, "typed small, the same");
      const none = [await look("AXXQ"), await look("KQRM"), await look("HOME"), await look("%27OR")];
      check(none.every((x) => x.json.why === "none"), "letters nobody has, a party's, a word, a quote: nobody has those", none.map((x) => x.text));
      const mine = [await sam("GET", `/api/letters/${letters}`, undefined, from()), await dev.as("GET", `/api/letters/${letters}`, undefined, from())];
      check(mine[0].json.found?.you === "couch" && mine[1].json.found?.pass === dev.pass, "somebody on the couch, and somebody in it already, are told so", mine.map((x) => x.text));
    }

    if (on("guess")) {
      console.log("\n-- guessing --");
      const me = { "x-forwarded-for": "10.7.0.1" };
      const waits = [];
      for (let round = 0; round < 4; round++) {
        let last = null;
        for (let i = 0; i < 5; i++) last = (await look(`A${"BCDF"[round]}${"NPQRT"[i]}X`, me)).json;
        waits.push(Math.round((last.wait ?? 0) / MIN));
        if (round === 0) check(last.why === "wait" && waits[0] === 1 && (await look(letters, me)).json.why === "wait", "five wrong ones and that address waits a minute, for right ones too", last);
        later((last.wait ?? 0) + SEC);
      }
      check(waits.join() === "1,2,4,8", "then two, then four, then eight", waits);
      check(!!(await look(letters, me)).json.found && !!(await look(letters)).json.found, "and then it's let look again; nobody else ever waited");
      for (let i = 0; i < 5; i++) await look(`Y${"NPQRT"[i]}XX`, { "x-forwarded-for": `2001:db8:1:2:${i}::1` });
      check((await look(letters, { "x-forwarded-for": "2001:db8:1:2:3:4:5:6" })).json.why === "wait", "an IPv6 address by its home's half of it: one house can't be a thousand");
      let sum = 0;
      for (let wait = 1, t = 0; t < 180; t += wait, wait = Math.min(60, wait * 2)) sum += 5;
      check(sum <= 45, `about ${sum} tries in a three-hour game, of 23,328`, sum);
    }

    if (on("in")) {
      console.log("\n-- in, by a name --");
      await fresh();
      const no = [];
      for (const name of ["", "<b>", "Hitler", "Riley", "r1ley", "R i l e y", "Dev", "call 555 010 4477"]) no.push([name, (await comeBy(letters, { name })).r]);
      check(no.every(([, r]) => r.status === 400 || r.status === 409), "no name, a rude one, a number, a name that's somebody's there or looks like it: a no in words", no.map(([a, r]) => [a, r.status, r.json?.error]));
      const [u] = await q(
        `SELECT u.approved, (SELECT count(*)::int FROM account a WHERE a."userId" = u.id) AS accounts, s.face, (SELECT count(*)::int FROM couch_members cm WHERE cm.user_id = u.id) AS couches FROM "user" u JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`,
        [dev.id.id]
      );
      check(u.approved && u.accounts === 0 && u.face === "own:frog.party.open.tongue" && u.couches === 0, "his account: in, no password anybody has, his face, and on no couch", u);
      const me = await dev.as("GET", "/api/me/home");
      check(me.status === 200 && me.json.user.name === "Dev", "and his phone's signed in", me.text.slice(0, 200));
      const pw = [await dev.as("POST", "/api/me/password", { password: "short" }), await dev.as("POST", "/api/me/password", { password: "owl-owl-owl" }), await dev.as("POST", "/api/me/password", { password: "another-one" })];
      const there2 = await app.signIn(dev.id.username, "owl-owl-owl").then((as) => as("GET", "/api/me/home"), (e) => ({ status: String(e.message).slice(0, 200) }));
      check(pw.map((x) => x.status).join() === "400,200,409" && there2.status === 200 && there2.json.user.name === "Dev", "a password when he likes, once, and then another phone's his too", [pw.map((x) => [x.status, x.text]), there2.status]);
      const rileys = (await riley("GET", "/api/me/home")).json.mates?.find((x) => x.name === "Dev");
      check(rileys?.face === "own:frog.party.open.tongue" && !(me.json.mates ?? []).length, "Riley's phone knows his face, wherever his words are; his knows nobody's", [rileys, me.json.mates]);
      const r = await there(sam);
      const g = r.json.night?.guests ?? [];
      check(g.length === 1 && g[0].name === "Dev" && g[0].by.name === "Sam" && g[0].pick === "9308" && g[0].face === "own:frog.party.open.tongue" && r.json.here.some((x) => x.name === "Dev" && x.guest), "the couch hears who, by whose letters, and who he says wins", r.json.night);
      const his = await D();
      check(
        his.json.here.map((x) => x.name).join() === "Sam" && his.json.guest.by === "Sam" && his.json.people.length > 0 && his.json.people.every((x) => Object.keys(x).sort().join() === "colour,face,name,userId"),
        "he's told who's there, by a name and a face",
        { here: his.json.here, people: his.json.people }
      );
      const casey = await app.signIn("zt_nd_casey", W.PASSWORD);
      const by = await casey("POST", `/api/letters/${letters}`, { pick: "9307" }, from());
      check(by.status === 200 && !!by.json.pass && (await there(sam)).json.night.guests.length === 2, "somebody with an account of their own comes as they are", by.text);
      check((await sam("POST", `/api/letters/${letters}`, {}, from())).json.pass === null, "and Sam, on the couch, needs no pass");
      await casey("POST", "/api/letters/leave", { pass: by.json.pass });
      const crowd = [];
      const house = { "x-forwarded-for": "10.8.0.1" };
      for (const name of ["Ann", "Ben", "Cat", "Dan", "Eve", "Fay", "Gus", "Hal", "Ivy"]) crowd.push((await comeBy(letters, { name }, house)).r.status);
      check(crowd.slice(0, 8).every((s) => s === 200) && crowd[8] === 429, "eight new accounts an hour from one house, and no more", crowd);
    }

    if (on("back")) {
      console.log("\n-- reading back --");
      const all = [
        chat(P),
        chat({ ...P, since: "00000000-0000-4000-8000-000000000001", at: "2020-01-01T00:00:00Z" }),
        chat({ ...P, before: "00000000-0000-4000-8000-000000000001", at: "2099-01-01T00:00:00Z" }),
        chat({ ...P, clock: String(real() + 1e9) }),
        chat({ ...P, on: "another" }),
        chat({ ...P, couch, latest: "1" }),
      ];
      const got = [];
      for (const url of all) got.push(await dev.as("GET", url));
      check(got.every((r) => !words(r.text).length), "nothing said before he came, by any way of asking", got.map((r) => [r.status, words(r.text), r.text.slice(0, 80)]));
      await say(riley, { couch }, "third and long, again");
      check(/third and long/.test((await D()).text), "what's said once he's there, he has", (await D()).text.slice(0, 300));
      const went = await dev.as("POST", "/api/letters/leave", { pass: dev.pass });
      check((await D()).json.out === "left" && went.json.back === true, "he goes, and hears the same letters bring him back", went.text);
      await say(riley, { couch }, "zqxwhile he was gone");
      const again = await dev.as("POST", `/api/letters/${letters}`, {}, from());
      check(again.json.pass === dev.pass && !/zqx|third and long/.test((await D()).text), "and comes back: from then on, and nothing of between", (await D()).text.slice(0, 400));
      const ghosts = [];
      for (let i = 0; i < 5; i++) {
        await fresh();
        await Promise.all([D(), D(), dev.as("POST", "/api/letters/leave", { pass: dev.pass }), D()]);
        ghosts.push((await there(sam)).json.here.some((x) => x.name === "Dev"));
      }
      check(!ghosts.includes(true), "gone as he goes, whatever his phone had on its way", ghosts);
      await fresh();
    }

    if (on("doors")) {
      console.log("\n-- every door --");
      await fresh();
      await say(riley, { couch }, "good punt that");
      // (Tomorrow's: one that had begun would be held from him anyway, as from anybody who hasn't had its score shown.)
      await say(riley, { couch }, "a line on another game", { event: "zt-other", eventName: "Lions at Bears", eventAt: new Date(real() + 24 * 60 * MIN).toISOString() });
      const read = (await D()).text;
      check(/good punt/.test(read) && !/another game|zt-other/.test(read), "this game alone, not the league's room nor another game", read.slice(0, 500));
      const gameOf = async (id) => {
        const [r] = await q("SELECT state->'episodes' AS eps, state->'players' AS players FROM leagues WHERE id = $1", [id]);
        return { id, epIds: (r.eps ?? []).slice(-2).map((e) => e.id), seats: (r.players ?? []).map((p) => p.id) };
      };
      const doors = everyDoor({
        seasons: [season, w.picks.seasonId, w.traitors, w.watched, w.squares.seasonId],
        couches: [couch],
        asks: [null, couch],
        people: [users.sam, users.zqxpal, users.riley],
        games: await Promise.all([leagues.lineup, leagues.outlast, w.squares.leagueId].map(gameOf)),
        messages: [w.said.chat.message.id, w.said.room.message.id],
        polls: [w.said.poll.id],
        sport: { league: w.FB, event: EVENT, team: w.night.home, athlete: "96401", round: new Date().toISOString().slice(0, 10) },
      }).doors;
      // The same again with his pass wherever a couch is asked for.
      const asked = new Set([...doors.map((d) => d.url), ...doors.filter((d) => /couch=/.test(d.url)).map((d) => d.url.replace(/couch=[0-9a-f-]{36}/, `pass=${dev.pass}`)), ...["", "/counts", "/unread"].map((x) => chat(P, x))]);
      const out = [];
      const said = console.error;
      console.error = () => {};
      for (const url of asked) {
        const r = await dev.as("GET", url).catch((e) => ({ text: e.message }));
        // (Every show there is, by its name, is anybody's to read, signed in or not: this one too. Who watches it isn't.)
        const x = words(r.text).filter((y) => !/^zqxshow$/i.test(y));
        if (x.length) out.push([url.slice(0, 110), x]);
      }
      console.error = said;
      check(!out.length, `every door the app has, as him, with the couch's id and with his pass (${asked.size}): not a word of the couch's, its id or the letters`, out.slice(0, 6));
      const pic = await dev.as("GET", `/api/people/${users.sam}/picture`);
      check(pic.status >= 400, "nor anybody's photo", pic.status);
    }

    if (on("writes")) {
      console.log("\n-- what's the couch's to do --");
      await fresh();
      const before = await count("SELECT count(*) AS n FROM chat_messages WHERE couch_id = $1", [couch]);
      const [room] = [w.said.room.message.id];
      const no = [
        ["the letters on", await dev.as("POST", "/api/letters", { ...N, on: true, game })],
        ["the letters off", await dev.as("POST", "/api/letters", { ...N, on: false })],
        ["Sam out", await dev.as("POST", "/api/letters/out", { ...N, who: users.sam })],
        ["himself back", await dev.as("POST", "/api/letters/out", { ...N, who: dev.id.id, undo: true })],
        ["a line as the couch's", await say(dev.as, { couch }, "hello")],
        ["a reaction", await dev.as("POST", chat(P, `/${room}/react`), { emoji: "🔥" })],
        ["somebody's line gone", await dev.as("DELETE", chat(P, `/${room}`))],
      ];
      check(no.every(([, r]) => r.status >= 400), "refused him, each of them", no.map(([a, r]) => [a, r.status, r.text.slice(0, 80)]));
      const other = await say(dev.as, P, "a word on another game", { event: "zt-other", eventName: "Lions at Bears", eventAt: "2099-01-01T00:00:00Z" });
      const [line] = other.json?.message ? await q("SELECT sports_event, sports_event_name, sports_event_at FROM chat_messages WHERE id = $1", [other.json.message.id]) : [];
      check(line?.sports_event === EVENT && line.sports_event_name === game.name && line.sports_event_at.toISOString() === game.at, "what he says is on this game, whatever his phone calls it or when it says it starts", [other.text, line]);
      check((await count("SELECT count(*) AS n FROM chat_messages WHERE couch_id = $1", [couch])) === before + 1, "and nothing else was written or taken");
      const casey = await app.signIn("zt_nd_casey", W.PASSWORD);
      check((await casey("GET", chat(P))).status === 404 && (await say(casey, P, "me too")).status === 404, "somebody else's pass is nobody's");
    }

    if (on("flood")) {
      console.log("\n-- filling the talk --");
      later(10 * MIN);
      await fresh();
      await phone(pool, users.riley, "riley");
      await q("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1", [couch]);
      app.pushes.length = 0;
      await say(sam, { couch }, "go on then");
      await app.settled(600);
      const sams = app.pushes.filter((p) => /^chat-/.test(p.tag ?? "")).length;
      app.pushes.length = 0;
      const one = await say(dev.as, P, "one");
      const fast = await say(dev.as, P, "two");
      check(one.status === 200 && fast.status === 429, "a line every five seconds and no more", [one.status, fast.text]);
      later(6 * SEC);
      check((await say(dev.as, P, "One")).status === 409, "never the same thing twice running, however long his phone waits to send it");
      for (const t of ["two", "three"]) {
        later(6 * SEC);
        await say(dev.as, P, t);
      }
      const waits = [];
      for (const t of ["four", "five", "six"]) {
        let s = 6;
        later(6 * SEC);
        while ((await say(dev.as, P, t)).status === 429 && s < 400) {
          later(5 * SEC);
          s += 5;
        }
        waits.push(s);
      }
      check(waits[0] >= 10 && waits[1] >= 20 && waits[2] >= 40, "three with nobody answering, and each after that waits twice as long", waits);
      await say(riley, { couch }, "alright alright");
      later(6 * SEC);
      check((await say(dev.as, P, "ha")).status === 200, "answered, he's as he was");
      const bad = [];
      for (const t of ["f u c k this", "come to discord.gg/abc", "text me 555 010 4477", "x".repeat(400), "   "]) {
        later(3 * MIN);
        bad.push([t.slice(0, 20), (await say(dev.as, P, t)).status]);
      }
      check(bad.every(([, s]) => s === 400), "the filter: words, a link, a number, far too long, nothing", bad);
      later(3 * MIN);
      const early = await say(dev.as, P, "touchdown", { moment: real() - 30 * MIN });
      const [l] = early.json?.message ? await q("SELECT sports_moment FROM chat_messages WHERE id = $1", [early.json.message.id]) : [];
      check(l && l.sports_moment === null, "it's said when it was typed, whatever moment his phone claims: nobody behind reads it before they're there", [early.text, l]);
      await app.settled(600);
      // (The couch has other news of its own as the clock's moved on: only what's of the talk, or of him.)
      const his = app.pushes.filter((p) => /^chat-/.test(p.tag ?? "") || /Dev/.test(`${p.title} ${p.body}`));
      check(sams > 0 && !his.length, "and nobody's phone buzzes for him, as Riley's did for Sam", { sams, his });
      check(/"name":"Dev"/.test((await alex("GET", chat({ couch }), undefined, espn)).text), "it's in the couch's own Chat, with his name");
      await unphone(pool);
    }

    if (on("reddit")) {
      console.log("\n-- a Reddit thread --");
      later(5 * MIN);
      await fresh();
      const at = Date.parse(game.at);
      const reddit = await fakeReddit.start({ threads: ["ztls1", "ztlo2", "ztlc3"].map((id) => ({ id, sub: "ztnfl", title: `ZT thread ${id}`, created: at - 30 * MIN })) });
      const add = (as, id, couchId) => as("POST", "/api/reddit/pick", { league: w.FB, teams: ["BUF", "KC"], names: ["Bills", "Chiefs"], at: game.at, couch: couchId, link: `https://www.reddit.com/r/ztnfl/comments/${id}/zt/` }, { ...espn, "x-gys-reddit": reddit.url });
      const kept = () => q("SELECT thread_id, key, u.name AS by FROM reddit_picks r JOIN \"user\" u ON u.id = r.set_by WHERE thread_id LIKE 'ztl%' ORDER BY thread_id");
      try {
        // Casey has a couch of their own: what a person on one adds can go to everybody on the game, this couch too (lib/reddit-added.ts whoGets).
        const casey = await app.signIn("zt_nd_casey", W.PASSWORD);
        const own = (await casey("POST", "/api/couches", { name: "ZT Casey's" })).json;
        const theirs = own?.couch?.id ?? own?.id ?? own?.couchId;
        const by = await casey("POST", `/api/letters/${(await there(sam)).json.night.letters}`, {}, from());
        const no = [await add(dev.as, "ztls1", null), await add(dev.as, "ztls1", couch), await add(casey, "ztls1", theirs), await add(casey, "ztls1", null)];
        check(by.status === 200 && !!theirs && no.every((r) => r.status === 403) && !(await kept()).length, "a thread of his finding: refused, whatever couch he says it's for, and so for somebody with a couch of their own", [by.status, theirs, no.map((r) => [r.status, r.text.slice(0, 90)]), await kept()]);
        const ok = await add(sam, "ztls1", couch);
        check(ok.status === 200 && (await kept()).length === 1, "Sam's goes in, as ever", [ok.status, ok.text, await kept()]);
        await casey("POST", "/api/letters/leave", { pass: by.json.pass });
        check((await add(casey, "ztlc3", theirs)).status === 200, "Casey's gone, and it's their own couch's to have", await kept());
        await riley("POST", "/api/letters/out", { ...N, who: dev.id.id });
        const after = await add(dev.as, "ztlo2", null);
        check(after.status === 403 && !(await kept()).some((x) => x.by === "Dev"), "nor once he's been taken out", [after.status, after.text, await kept()]);
        if (theirs) await q("DELETE FROM couches WHERE id = $1", [theirs]);
      } finally {
        await q("DELETE FROM reddit_picks WHERE thread_id LIKE 'ztl%'");
        await reddit.close();
      }
    }

    if (on("off")) {
      console.log("\n-- the letters off --");
      const letters = await fresh();
      const off = (await riley("POST", "/api/letters", { ...N, on: false })).json;
      check(off.open === false && off.letters === letters, "anybody on the couch turns them off", off);
      const casey = await app.signIn("zt_nd_casey", W.PASSWORD);
      const zeds = () => count(`SELECT count(*) AS n FROM "user" WHERE name = 'Zed'`);
      const were = await zeds();
      const no = [(await comeBy(letters, { name: "Zed" })).r, await casey("POST", `/api/letters/${letters}`, {}, from())];
      check(no.every((r) => r.status === 403) && (await look(letters)).json.found?.door === "no", "nobody new comes in, by a name or as they are, and the door says so", no.map((r) => [r.status, r.text]));
      const now = await zeds();
      check(now === were, "and no account's made for somebody who isn't let in", [were, now]);
      if (now !== were) await q(`DELETE FROM "user" WHERE name = 'Zed' AND "createdAt" > now() - interval '5 minutes'`);
      later(3 * MIN);
      check((await D()).status === 200 && (await say(dev.as, P, "still here")).status === 200, "and Dev stays, as he was");
      const went = await dev.as("POST", "/api/letters/leave", { pass: dev.pass });
      const again = await dev.as("POST", `/api/letters/${letters}`, {}, from());
      check(went.json.back === false && again.status === 403, "gone while they're off, he isn't told they'd bring him back, and they don't", [went.text, again.text]);
      const back = (await sam("POST", "/api/letters", { ...N, on: true, game })).json;
      check(back.open && back.letters === letters, "on again, they're the same: what he sent still works", back);
    }

    if (on("out")) {
      console.log("\n-- taken out --");
      later(5 * MIN);
      await fresh();
      await say(dev.as, P, "zqydev was here");
      const was = (await there(sam)).json.night.letters;
      const r = await riley("POST", "/api/letters/out", { ...N, who: dev.id.id });
      check(r.status === 200 && r.json.guests.every((x) => x.name !== "Dev") && r.json.letters !== was, "Riley takes him out, and the letters have changed", r.text);
      const no = [await D(), await say(dev.as, P, "oi"), await dev.as("GET", chat({ ...P, before: "00000000-0000-4000-8000-000000000001", at: "2099-01-01T00:00:00Z" }))];
      check(no.every((x) => x.status === 403 && x.json.out === "taken") && /You're out of Sam's watch along/.test(no[0].text), "that second he can't read, or type, and he's told", no.map((x) => [x.status, x.text.slice(0, 200)]));
      const now = await there(sam);
      check(!now.json.here.some((x) => x.name === "Dev") && !/zqydev/.test(now.text), "off everybody's list, and what he'd said tonight gone with him");
      check((await look(was)).json.why === "over" && (await dev.as("POST", `/api/letters/${was}`, {}, from())).status === 404 && (await comeBy(was, { name: "Devil" })).r.status === 404, "the old ones let nobody in, him or a new name");
      check((await count("SELECT count(*) AS n FROM chat_messages WHERE couch_id = $1 AND text LIKE 'zqxbefore%'", [couch])) === 1, "nobody else's words went");
      const undo = await sam("POST", "/api/letters/out", { ...N, who: dev.id.id, undo: true });
      check(undo.status === 200 && undo.json.letters === was && (await D()).status === 200 && /zqydev/.test((await there(sam)).text), "Undo: he's in, his words and the letters as they were", undo.text);
      check((await sam("POST", "/api/letters/out", { ...N, who: users.riley })).status === 404, "nobody on the couch can be taken out");
      const again = await sam("POST", "/api/letters/out", { ...N, who: dev.id.id });
      const by = await dev.as("POST", `/api/letters/${again.json.letters}`, {}, from());
      check(by.status === 200 && (await D()).status === 200, "sent the new ones, he can come again", by.text);
      // Casey came by the same ones. Both out, one after the other, and the second a mistake.
      const casey = await app.signIn("zt_nd_casey", W.PASSWORD);
      const both = again.json.letters;
      const out = async (who, more = {}) => (await sam("POST", "/api/letters/out", { ...N, who, ...more })).json;
      const casein = await casey("POST", `/api/letters/${both}`, {}, from());
      const one = await out(users.casey);
      const two = await out(dev.id.id);
      const oops = await out(dev.id.id, { undo: true });
      check(
        casein.status === 200 && new Set([both, one.letters, two.letters]).size === 3 && oops.letters === one.letters && (await look(both)).json.why === "over" && (await casey("POST", `/api/letters/${both}`, {}, from())).status === 404,
        "two out, and the second put back: the letters are as they were as he went, and the first can't come back by the ones they had",
        [both, one, two, oops]
      );
      const three = await out(dev.id.id);
      const sorry = await out(users.casey, { undo: true });
      check(sorry.letters === three.letters && sorry.guests?.some((x) => x.userId === users.casey), "and the first put back, with the second still out: they're in, and the letters stay new", [three, sorry]);
      await casey("POST", "/api/letters/leave", { pass: casein.json.pass });
    }

    if (on("gone")) {
      console.log("\n-- the last of the couch goes --");
      const leave = (as) => as("POST", chat({ couch, on: EVENT }, "/left"), {}, espn);
      later(30 * MIN);
      const mine = await fresh();
      await there(riley);
      check((await D()).status === 200, "Sam, Riley and Dev, on it");
      await leave(riley);
      later(8 * MIN);
      await there(sam);
      check((await D()).status === 200, "Riley goes and Sam's still there: nothing happens to Dev");
      await leave(sam);
      later(2 * MIN);
      check((await D()).status === 200, "Sam closes it for two minutes: nor yet");
      await there(sam);
      later(19 * MIN);
      check((await D()).status === 200, "his phone in his pocket for nineteen: nor for that");
      await there(sam);
      await leave(sam);
      later(5 * MIN + SEC);
      const r = await D();
      check(r.status === 403 && r.json.out === "gone" && r.json.error === "Sam's gone. That's it for tonight", "five minutes after the last of them's closed it: Sam's gone, and so is he", r.text);
      check((await look(mine)).json.found?.door === "no", "and the letters with it");
      await there(sam);
      await sam("POST", "/api/letters", { ...N, on: true, game });
      await there(jordan);
      const alone = () => sam("POST", `/api/sports/watching?couch=${couch}`, { league: w.FB, game: EVENT, on: false, everywhere: true }, espn);
      await alone();
      check((await look(mine)).json.found?.door === "open", "Sam turns to Just me with Jordan still on it: the letters are Jordan's too");
      await leave(jordan);
      await alone();
      check((await look(mine)).json.found?.door === "no", "Just me with nobody else of the couch's there shuts them");
    }

    if (on("over")) {
      console.log("\n-- after the game --");
      const now = await fresh();
      const final = (min) =>
        q(
          `INSERT INTO sports_events (provider, league, event_id, state, teams, final, final_at, updated_at) VALUES ('espn', $1, $2, 'post', '[]', true, now() - make_interval(mins => $3), now())
           ON CONFLICT (provider, league, event_id) DO UPDATE SET final = true, final_at = now() - make_interval(mins => $3)`,
          [w.FB, EVENT, min]
        );
      await final(20);
      check((await D()).status === 200, "twenty minutes after the final he's still there");
      await final(31);
      const r = await D();
      check(r.status === 403 && r.json.out === "over" && r.json.error === "That's it for tonight" && (await look(now)).json.why === "over", "half an hour after it, that's it for tonight, for him and the letters", r.text);
      check((await sam("POST", "/api/letters", { ...N, on: true, game })).status === 409, "nor can they be turned on for a game that's over");
    }
  } catch (e) {
    failed++;
    console.log(`FAIL  it stopped: ${e.stack?.slice(0, 1200) ?? e}`);
  } finally {
    Date.now = real;
    await unphone(pool).catch(() => {});
    if (made.length) await q(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [made]).catch((e) => console.log(e.message));
    await w.down().catch((e) => console.log(e.message));
    await at.close();
    await app.close();
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exit(failed ? 1 : 0);
})();
