/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a party's nights, kept (docs/PLAN-guests.md, "A night kept"; src/lib/server/nights.ts), asked of the real routes by people trying to spoil them.
//
//   keep     Sam's night, once a room, and as its table moves; somebody else's, one of nobody's with no tap, one from another site: refused
//   make     no account: one made by the name, and signed in; the same tap twice is one; what makes none; the ninth in an hour from one address
//   yours    Riley can't read Sam's, open it, take it out or write over it; nor can an admin acting as Sam; and Sam taking it out is for good
//   day      a few a day, however fast they're sent
//   count    Who's won, the couch and Home say the same before and after a night that says Sam has a hundred thousand points
//   gone     the account deleted, its nights are
//   games    your own games on the match-up: yours alone, nobody signed out, never for whoever's phone it thinks it is and isn't
//
//   node scripts/dev-test/check-nights.js [--only=keep,make]
//   node scripts/dev-test/check-nights.js --propped[=name,...]     each thing that stops it, taken away in a copy of the source, one at a time: the check has to say so
//
// No server and no browser: the routes run in this process (in-process.js). Needs .env.local's local database, migrated; brings the zt_nd couch up and takes it
// down after. Exit 1 on a failure. Under a minute. The two phones are check-nights-pages.js's.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) || true : d;
};
const HERE = path.join(__dirname, "..", "..");

const N = "src/lib/server/nights.ts";
const R = "src/app/api/party/nights/route.ts";
const P = "src/app/api/me/parties/route.ts";
const G = "src/app/api/party/games/route.ts";
const PROPS = {
  whose: { what: "a night marked as Riley's is kept for Sam", file: R, from: "whose ? whose !== user.id : body.tap !== true", to: "whose ? false : body.tap !== true", only: "keep", says: /somebody else's night/ },
  tap: { what: "a night of nobody's is Sam's with no tap", file: R, from: "whose ? whose !== user.id : body.tap !== true", to: "whose ? whose !== user.id : false", only: "keep", says: /with no tap/ },
  site: { what: "another site can send one", file: R, from: "if (!ownPage(req)) throw", to: "if (!ownPage(req) && req.method === \"PUT\") throw", only: "keep", says: /another site/ },
  once: { what: "the same tap twice is two accounts", file: R, from: "once ? making.get(once) : undefined", to: "once === \"\" ? making.get(once) : undefined", only: "make", says: /one account/ },
  first: { what: "an account's made for a night that can't be kept", file: R, from: "  if (!night) throw new HttpError(400, \"That night can't be kept\");\n", to: "  if (!night) { const m = body.make as { name: string }; await makeGuest({ name: m.name, face: null, colour: null }, whence(req.headers), req.headers); throw new HttpError(400, \"no\"); }\n", only: "make", says: /makes nobody/ },
  many: { what: "accounts by the hundred from one address", file: R, from: "    mayMake(from);\n", to: "", only: "make", says: /ninth/ },
  day: { what: "as many a day as they like", file: N, from: "if (day[0].n >= A_DAY) throw", to: "if (day[0].n >= 1e9) throw", only: "day", says: /a few a day/ },
  row: { what: "several at once are more than a few", file: N, from: "    await db.query(`SELECT 1 FROM \"user\" WHERE id = $1 FOR UPDATE`, [userId]);\n", to: "", only: "day", says: /all at once/ },
  out: { what: "one taken out comes back", file: N, from: "const moves = !had.out &&", to: "const moves =", only: "yours", says: /stays out/, more: [["WHERE user_id = $1 AND out_at IS NULL AND night IS NOT NULL", "WHERE user_id = $1 AND night IS NOT NULL"]] },
  read: { what: "anybody's nights are read by anybody", file: N, from: "WHERE user_id = $1 AND out_at IS NULL AND night IS NOT NULL", to: "WHERE $1::text IS NOT NULL AND out_at IS NULL AND night IS NOT NULL", only: "yours", says: /Riley/ },
  take: { what: "anybody takes anybody's out", file: N, from: "WHERE id = $2 AND user_id = $1 AND", to: "WHERE id = $2 AND $1::text IS NOT NULL AND", only: "yours", says: /take it out/ },
  acting: { what: "an admin acting as Sam reads Sam's", file: P, from: "  if (isImpersonating(session)) throw new HttpError(403, \"Their nights are theirs\");\n  return NextResponse.json({ nights", to: "  return NextResponse.json({ nights", only: "yours", says: /acting as/ },
  actkeep: { what: "an admin acting as Sam writes one", file: R, from: "if (isImpersonating(session)) throw", to: "if (isImpersonating(session) && !night) throw", only: "yours", says: /writes none/ },
  settled: { what: "a night that's over can be made up again whenever", file: N, from: "had.settling && isOver(night)", to: "isOver(night)", only: "keep", says: /what it was/ },
  less: { what: "less of a night is written over the end of it", file: N, from: "had.settling && isOver(night)", to: "had.settling", only: "keep", says: /never by less/ },
  as: { what: "a phone that thinks it's Riley's has Sam's games", file: G, from: "if (req.headers.get(\"x-gys-as\") !== session.user.id) throw", to: "if (req.headers.get(\"x-gys-as\") === \"\") throw", only: "games", says: /thinks it's/ },
};
if (arg("propped")) {
  const { spawnSync } = require("child_process");
  const want = arg("propped") === true ? Object.keys(PROPS) : String(arg("propped")).split(",");
  let bad = 0;
  for (const name of want) {
    const p = PROPS[name];
    if (!p) throw new Error(`nothing called ${name}: ${Object.keys(PROPS).join(", ")}`);
    const root = path.join(HERE, ".ui-atlas", "propped", `nights-${name}`);
    fs.rmSync(root, { recursive: true, force: true });
    for (const d of ["src", "db", "tests/fixtures", "rooms/src"]) fs.cpSync(path.join(HERE, d), path.join(root, d), { recursive: true });
    const file = path.join(root, p.file);
    let src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    for (const [from, to] of [[p.from, p.to], ...(p.more ?? [])]) {
      if (src.split(from).length !== 2) throw new Error(`${name}: what stops it isn't in ${p.file} once any more`);
      src = src.replace(from, () => to);
    }
    fs.writeFileSync(file, src);
    const r = spawnSync(process.execPath, [__filename, `--only=${p.only}`], { cwd: HERE, encoding: "utf8", env: { ...process.env, IN_PROCESS_ROOT: root }, maxBuffer: 1 << 26 });
    const fails = r.stdout.split("\n").filter((l) => l.startsWith("FAIL") && !l.startsWith("FAIL  it stopped"));
    const hit = fails.find((l) => p.says.test(l));
    if (r.status === 0 || !hit) bad++;
    console.log(`${hit ? "PASS" : "FAIL"}  taken away: ${p.what}\n        ${hit ? hit.slice(0, 200) : `the check said nothing of it: ${(fails[0] ?? r.stdout.split("\n").find((l) => l.startsWith("FAIL")) ?? r.stderr).slice(0, 400)}`}`);
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(bad ? `\n${bad} of ${want.length} could be taken away and nothing would say so` : `\nevery one of ${want.length} noticed`);
  process.exit(bad ? 1 : 0);
}

const crypto = require("crypto");
const { Pool } = require("pg");
const { app: appOf } = require("./in-process");
const fixture = require("./new-fixture");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
const app = appOf({ whole: true });
const ONLY = arg("only") ? new Set(String(arg("only")).split(",")) : null;
const on = (part) => !ONLY || ONLY.has(part);
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 700)})`}`);
  if (!ok) failed++;
  return ok;
};

const L = "BCDFGHJKLMNPQRTWXZ";
let k = 0;
/** Letters no two of these share. */
const letters = () => ((n) => `${L[n % 18]}${L[Math.floor(n / 18) % 18]}ZT`.padEnd(4, "T"))(k++);
const NOW = Date.now();
const night = (more = {}) => ({
  letters: letters(), started: NOW - 3_600_000, at: NOW - 60_000, event: "401873137", mode: "live", starts: NOW - 7_200_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]], score: [24, 17], end: "final", played: true, right: 3, of: 7, best: null,
  people: [{ name: "Mo", face: "bear.cap.calm.grin", colour: "#8db85e", points: 260, place: 1 }, { name: "Sam", face: "fox.beanie.happy.smile", colour: "#5089c9", points: 212, place: 2, you: true }],
  ...more,
});
const BASE = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const PAGE = { host: new URL(BASE).host, origin: BASE, "sec-fetch-site": "same-origin" };
const send = (as, body, h = {}) => as("POST", "/api/party/nights", body, { ...PAGE, ...h });
const out = (method, url, body, h) => app.ask(method, url, body, h);
let n = 0;
const from = () => ({ "x-forwarded-for": `10.8.${Math.floor(n / 200)}.${(n++ % 200) + 1}` });
const cookieOf = (r) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

(async () => {
  const w = await fixture.up(pool);
  const made = [];
  const as = {};
  for (const who of ["alex", "riley", "sam"]) as[who] = await app.signIn(`zt_nd_${who}`, fixture.PASSWORD);
  const { sam: SAM, riley: RILEY } = w.users;
  const people = async () => Number((await q(`SELECT count(*)::int AS n FROM "user"`))[0].n);
  const rowsOf = (id) => q("SELECT id, letters, night, over, writes, out_at FROM kept_nights WHERE user_id = $1 ORDER BY kept_at", [id]);
  const clear = () => q("DELETE FROM kept_nights WHERE user_id = ANY($1)", [[SAM, RILEY]]);
  /** Somebody with no account taps Keep this night. */
  const keep = async (name, more = {}, h = from()) => {
    const r = await send(out, { night: night(), for: null, tap: true, make: { name, face: "owl.party.open.smile", colour: "#5089c9" }, once: crypto.randomBytes(18).toString("hex"), ...more }, h);
    if (r.json?.here && !made.includes(r.json.here.id)) made.push(r.json.here.id);
    return r;
  };
  try {
    if (on("keep")) {
      console.log("\n-- keep --");
      const a = night();
      const r = await send(as.sam, { night: a, for: SAM });
      check(r.status === 200 && r.json.here.id === SAM && !r.json.made, "Sam's night is kept, and the phone's told who Sam is", r.text);
      const again = await send(as.sam, { night: a, for: SAM });
      check(again.json?.id === r.json.id && (await rowsOf(SAM)).length === 1, "sent again, it's the same one");
      const moved = { ...a, people: [a.people[0], { ...a.people[1], points: 252 }] };
      await send(as.sam, { night: moved, for: SAM });
      check((await rowsOf(SAM))[0].night.people[1].points === 252, "a late answer a minute on moves its table");
      await send(as.sam, { night: { ...a, end: "left" }, for: SAM });
      check((await rowsOf(SAM))[0].night.end === "final", "but never by less of it than there was");
      await q("UPDATE kept_nights SET kept_at = now() - interval '2 hours' WHERE user_id = $1", [SAM]);
      await send(as.sam, { night: { ...a, people: [{ ...a.people[1], points: 9_999, place: 1 }] }, for: SAM });
      check((await rowsOf(SAM))[0].night.people[1]?.points === 252, "two hours on it's what it was");
      const b = night({ end: "left" });
      await send(as.sam, { night: b, for: SAM });
      await q("UPDATE kept_nights SET kept_at = now() - interval '2 hours' WHERE user_id = $1", [SAM]);
      await send(as.sam, { night: { ...b, end: "final" }, for: SAM });
      check((await rowsOf(SAM)).length === 2 && (await rowsOf(SAM)).every((x) => x.over), "one left early, come back to: the end of it, on the same row");
      const no = await send(as.sam, { night: night(), for: RILEY });
      check(no.status === 409 && !(await rowsOf(RILEY)).length && (await rowsOf(SAM)).length === 2, "somebody else's night on this phone isn't Sam's, nor theirs by Sam's hand", no.text);
      const nobody = await send(as.sam, { night: night(), for: null });
      check(nobody.status === 409 && (await rowsOf(SAM)).length === 2, "one played with nobody signed in isn't Sam's with no tap", nobody.text);
      check((await send(as.sam, { night: night(), for: null, tap: true })).status === 200, "and is with one");
      for (const [what, h] of [["another site", { origin: "https://evil.example", "sec-fetch-site": "cross-site" }], ["another site, a form", { origin: "https://evil.example", "content-type": "text/plain" }], ["another site, from our own rooms' address", { origin: "https://room.gameyourshow.com", "sec-fetch-site": "same-site" }], ["another site, that hides where it is", { origin: "null" }]]) {
        const x = await send(as.sam, { night: night(), for: SAM }, h);
        check(x.status === 403, `not from ${what}`, `${x.status} ${x.text}`);
      }
      const big = await send(as.sam, { night: night(), for: SAM, talk: "x".repeat(40_000) });
      check(big.status === 413, "nor more than a night's worth", big.status);
      const lies = await send(as.sam, { night: night({ people: [{ ...a.people[0], name: "<img src=x onerror=alert(1)>" }, a.people[1]] }), for: SAM });
      check(lies.status === 200 && (await rowsOf(SAM)).at(-1).night.people[0].name === "Quick Sage", "a name that's markup is their color's");
      await clear();
    }
    if (on("make")) {
      console.log("\n-- make --");
      const before = await people();
      const r = await keep("Dev");
      const cookie = cookieOf(r);
      check(r.status === 200 && r.json.made && !!cookie && r.json.here.name === "Dev" && r.json.here.face === "owl.party.open.smile" && r.json.here.colour === "#5089c9", "a name makes the account, in the same face and colour, and signs this phone in", r.text);
      const dev = (method, url, body, h = {}) => app.ask(method, url, body, { cookie, ...h });
      const list = await dev("GET", "/api/me/parties");
      check(list.status === 200 && list.json.nights.length === 1, "with the night on it", list.text);
      check(!(await q(`SELECT 1 FROM account WHERE "userId" = $1 AND "providerId" = 'credential'`, [r.json.here.id])).length, "and no password: that's for Settings");
      const once = crypto.randomBytes(18).toString("hex");
      const [one, addr] = [night(), from()];
      const both = await Promise.all([keep("Twice", { once, night: one }, addr), keep("Twice", { once, night: one }, addr)]);
      const third = await keep("Twice", { once, night: one }, addr);
      check([...both, third].every((x) => x.status === 200 && !!cookieOf(x)) && new Set([...both, third].map((x) => x.json.here.id)).size === 1, "tapped twice at once, and again for an answer that never came: one account", [...both, third].map((x) => x.text));
      check((await people()) === before + 2, "two people, for all of that", (await people()) - before);
      const odd = [await keep("李"), await keep("🦊"), await keep("<b>x</b>"), await keep(""), await keep(null), await keep("evil.com")];
      check(odd.every((x) => x.status === 200), "a name with nothing in it that could be one still works", odd.map((x) => x.text));
      check(odd.slice(2).every((x) => !/[<>]|evil/.test(x.json.here.name)), "and never goes in as it came", odd.map((x) => x.json?.here?.name));
      const at = await people();
      const no = [
        ["a night that can't be kept", await keep("Nope", { night: night({ score: [900, 1] }) })],
        ["a night of somebody's", await keep("Nope", { for: SAM })],
        ["no tap", await keep("Nope", { tap: false })],
        ["another site", await send(out, { night: night(), for: null, tap: true, make: { name: "Nope" } }, { origin: "https://evil.example" })],
      ];
      for (const [what, x] of no) check(x.status >= 400 && !cookieOf(x), `${what} makes nobody`, x.text);
      check((await people()) === at, "a night that can't be kept, and the rest, makes nobody at all", (await people()) - at);
      const house = from();
      const nine = [];
      for (let i = 0; i < 9; i++) nine.push((await keep(`House${"abcdefghi"[i]}`, {}, house)).status);
      check(nine.slice(0, 8).every((s) => s === 200) && nine[8] === 429, "eight from one address in an hour, and the ninth waits", nine);
    }
    if (on("yours")) {
      console.log("\n-- yours --");
      await clear();
      const a = night();
      const id = (await send(as.sam, { night: a, for: SAM })).json.id;
      const hers = await as.riley("GET", "/api/me/parties");
      check(hers.json.nights.length === 0, "Riley, on the same couch, sees none of Sam's", hers.text);
      const theirs = await as.riley("DELETE", `/api/me/parties?id=${id}`);
      check(theirs.status === 404 && (await rowsOf(SAM))[0].night, "nor can Riley take it out", theirs.text);
      await send(as.riley, { night: { ...a, score: [0, 0] }, for: RILEY });
      check((await rowsOf(SAM))[0].night.score[0] === 24 && (await rowsOf(RILEY)).length === 1, "the same room's night is Riley's own row, and Sam's is as it was");
      check((await app.ask("GET", "/api/me/parties")).status === 401, "signed out, nobody has any");
      // An admin acting as Sam, as Better Auth has it.
      const token = crypto.randomBytes(16).toString("hex");
      const { auth } = app.load("src/lib/auth.ts");
      const ctx = await auth.$context;
      const s = await ctx.internalAdapter.createSession(SAM, undefined, { impersonatedBy: w.users.alex, expiresAt: new Date(Date.now() + 3_600_000), token }, true);
      const { makeSignature } = require("better-auth/crypto");
      const sig = await makeSignature(s.token, ctx.secret);
      const acting = (method, url, body, h = {}) => app.ask(method, url, body, { cookie: `${ctx.authCookies.sessionToken.name}=${encodeURIComponent(`${s.token}.${sig}`)}`, ...h });
      check((await acting("GET", "/api/me")).json?.impersonating === true, "an admin's acting as Sam", (await acting("GET", "/api/me")).text);
      const seen = await acting("GET", "/api/me/parties");
      check(seen.status === 403 && !/Broncos/.test(seen.text), "an admin acting as Sam sees none of them", seen.text);
      check((await acting("DELETE", `/api/me/parties?id=${id}`)).status === 403 && (await send(acting, { night: night(), for: SAM })).status === 403 && (await rowsOf(SAM)).length === 1, "takes none out, and writes none");
      check((await acting("GET", `/api/party/games?league=football/nfl&event=401873137&at=${NOW}`, undefined, { "x-gys-as": SAM })).status === 403, "nor has Sam's games in a party");
      check((await acting("GET", "/api/party/pictures?league=football/nfl&team=7", undefined, { "x-gys-as": SAM })).status === 403, "nor Sam's couch's pictures");
      check((await as.sam("DELETE", `/api/me/parties?id=${id}`)).status === 200 && (await as.sam("GET", "/api/me/parties")).json.nights.length === 0, "Sam takes it out");
      check((await rowsOf(SAM))[0].night === null, "and the night itself is gone, not hidden");
      await send(as.sam, { night: a, for: SAM });
      check((await as.sam("GET", "/api/me/parties")).json.nights.length === 0, "the phone sends it again, and it stays out");
      await clear();
    }
    if (on("day")) {
      console.log("\n-- day --");
      await clear();
      const many = await Promise.all(Array.from({ length: 14 }, () => send(as.sam, { night: night(), for: SAM })));
      const got = many.filter((r) => r.status === 200).length;
      check((await rowsOf(SAM)).length <= 6 && got <= 6, "fourteen all at once are still a few a day", `${got} taken, ${(await rowsOf(SAM)).length} rows`);
      const next = await send(as.sam, { night: night(), for: SAM });
      check(next.status === 429, "a few a day, and the next is refused in words", next.text);
      await clear();
    }
    if (on("count")) {
      console.log("\n-- count --");
      const reads = ["/api/me/home", `/api/couches/${w.couchId}/hub`, `/api/seasons/${w.seasonId}/games`].map((u) => async () => (await as.riley("GET", u)).text.replace(/"(asOf|at|now|generatedAt)":("[^"]*"|\d+)/g, ""));
      const before = [];
      for (const r of reads) before.push(await r());
      check(before.every((t) => t.length > 200), "Home, the couch and its games answer", before.map((t) => t.slice(0, 80)));
      await send(as.sam, { night: night({ people: [{ name: "Zqxsam", face: "fox.beanie.happy.smile", colour: "#5089c9", points: 99_999, place: 1, you: true }] }), for: SAM });
      const after = [];
      for (const r of reads) after.push(await r());
      check(after.every((t) => !/zqx|99,?999|ZT"/i.test(t)), "and say nothing of a night with a hundred thousand points");
      const doors = [];
      for (const u of ["/api/me/home", `/api/couches/${w.couchId}/hub`]) doors.push(JSON.stringify(JSON.parse((await as.riley("GET", u)).text).won ?? null));
      check(!doors.some((t) => /99999/.test(t)), "nor does Who's won");
      await clear();
    }
    if (on("gone")) {
      console.log("\n-- gone --");
      const r = await keep("Leaver");
      const id = r.json.here.id;
      await q(`DELETE FROM "user" WHERE id = $1`, [id]);
      check(!(await q("SELECT 1 FROM kept_nights WHERE user_id = $1", [id])).length, "the account deleted, its nights go with it");
    }
    if (on("games")) {
      console.log("\n-- games --");
      const ask = (who, h) => who("GET", `/api/party/games?league=football/nfl&event=401873137&at=${NOW}`, undefined, h);
      check((await ask(out, {})).status === 401 && (await ask(out, { "x-gys-as": SAM })).status === 401, "signed out, nobody's told of anybody's games");
      check((await ask(as.sam, { "x-gys-as": RILEY })).status === 401 && (await ask(as.sam, {})).status === 401, "a phone that thinks it's Riley's hasn't Sam's");
      const r = await ask(as.sam, { "x-gys-as": SAM });
      check(r.status === 200 && Array.isArray(r.json.games) && !r.json.games.length, "nothing on the match-up is nothing at all", r.text);
      for (const bad of ["league=../x&event=1&at=1", "league=football/nfl&event=x&at=1", "league=football/nfl&event=401873137&at=-1", "league=football/nfl&event=401873137"]) check((await as.sam("GET", `/api/party/games?${bad}`, undefined, { "x-gys-as": SAM })).status === 400, `not ${bad}`);
    }
  } catch (e) {
    check(false, `it stopped: ${e.stack}`);
  } finally {
    if (made.length) await q(`DELETE FROM "user" WHERE id = ANY($1)`, [made]);
    await fixture.down(pool).catch((e) => console.error(e));
    await app.close();
    await pool.end();
  }
  console.log(failed ? `\n${failed} wrong` : "\nall right");
  process.exit(failed ? 1 : 0);
})();
