// Dev-only: every way we know somebody could spoil the public lobbies, tried for real (docs/PLAN-lobbies.md, "What somebody could do to spoil it"). Each line says what somebody does: SHUT is what we want,
// HOLE is one that works. Exit 1 on any HOLE. (Whether a show's people come in an order that tells who goes next: check-cast-order.js. Whether the lobbies work: lobby-play.js.)
//
//   AUTH_DATABASE_URL=<a copy with "spoil" in its name> node scripts/dev-test/check-lobbies-spoil.js [--only=<parts>] [--show=survivor:51] [--n=5]
//   and with a server up on that copy, BASE set: --only=rush [--way=account] (people coming in at the same moment, which is only true over HTTP: start the server over after it if it's a HOLE), or --only=big
//
//   sweep    a guest's session at every write the app has              lines   emptying everybody's feed                       race    limits, all at once
//   early    finished, and what happened in it, before it's aired      says    settling what happened without watching         letters what a lobby's letters can spell
//   kick     taken out, and back                                       names, faces   putting something on a friend's screen    big     one request that's huge
//   keep     somebody else's account; two taps                         grow    a guest who isn't one any more; picking again    other   another game, having watched                          line    the tile's comment
//   prune    the thirty-day clearing                                   reddit  making us ask Reddit                             front   deciding the front page
//   canary   everything somebody who's behind can read, before and after everything that happens later is changed: nothing moves
//
// It needs the copy to itself: it takes every lobby out of it (front), leaves guests behind, and `canary` rewrites a season's results and puts them back. Survivor 51 and Harry Potter 1 have to be in it. Nothing
// leaves this PC: every fetch that isn't to this machine is refused, and listed at the end.
/* eslint-disable @typescript-eslint/no-require-imports */
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const cp = require("child_process");
const { BASE } = process.env;
require("dotenv").config({ path: ".env.local", quiet: true });
const ROOT = path.join(__dirname, "..", "..");
process.env.NEW_ACCOUNT_SETTLE_MS = "50";
process.env.NEW_ACCOUNT_WHERE_MS = "50";
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const only = arg("only", "sweep,lines,race,early,says,letters,kick,names,faces,big,keep,grow,other,line,prune,reddit,front,canary").split(",");
const [SLUG, NUMBER] = arg("show", "survivor:51").split(":");
const N = Number(arg("n", 5));
const HTTP = BASE && !process.argv.includes("--in-process") ? BASE : null;

const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
let holes = 0;
const text = (d) => (typeof d === "string" ? d : JSON.stringify(d)).slice(0, 900);
const say = (shut, what, detail) => (shut || holes++, log(`${shut ? "SHUT" : "HOLE"}  ${what}${detail === undefined ? "" : `  ${text(detail)}`}`), shut);
const note = (what, detail) => log(`      ${what}${detail === undefined ? "" : `  ${text(detail)}`}`);

// Nothing goes out.
const out = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  const url = String(u?.url ?? u);
  if (/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) return realFetch(u, o);
  out.push(url.replace(/\?.*/, ""));
  throw new Error("nothing goes out of here");
};

(async () => {
  const app = require("./in-process.js").app({ whole: true });
  const { pool } = app.load("src/lib/server/pool.ts");
  if (!/spoil/.test((await pool.query("SELECT current_database() AS d")).rows[0].d)) throw new Error("only on a copy with 'spoil' in its name");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const { forgetPages } = app.load("src/lib/server/show-lobbies.ts");
  const { forgetBoards } = app.load("src/lib/server/lobby-board.ts");
  let phones = 0;
  let reddit = "http://127.0.0.1:59999";
  const run = crypto.randomInt(250);
  const phone = (at) => {
    const p = { cookie: "", once: crypto.randomBytes(18).toString("hex"), from: at ?? `10.${run}.${Math.floor(++phones / 250)}.${phones % 250}` };
    p.ask = async (method, url, body) => {
      const headers = { "x-gys-once": p.once, "x-gys-reddit": reddit, "x-forwarded-for": p.from, ...(p.cookie ? { cookie: p.cookie } : {}) };
      let r;
      if (HTTP) {
        const x = await realFetch(HTTP + url, { signal: AbortSignal.timeout(90_000), method, redirect: "manual", headers: { origin: HTTP, ...headers, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        const t = await x.text();
        let json = null;
        try {
          json = JSON.parse(t);
        } catch {
          /* not JSON */
        }
        r = { status: x.status, text: t, json, headers: x.headers };
      } else r = await app.ask(method, url, body, headers);
      const set = r.headers.getSetCookie().map((c) => c.split(";")[0]);
      if (set.length) p.cookie = set.join("; ");
      return r;
    };
    p.join = (season, episode, kind, more = {}) => p.ask("POST", "/api/lobbies/join", { season, episode, kind, ...more });
    return p;
  };
  const whoIs = async (p) => (await q(`SELECT "userId" AS id FROM session WHERE token = $1`, [decodeURIComponent(/session_token=([^;]+)/.exec(p.cookie)?.[1] ?? "").split(".")[0]]))[0]?.id;
  const seasonOf = async (slug, number) => (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [slug, String(number)]))[0]?.id;
  const S = await seasonOf(SLUG, NUMBER);
  const picksOf = (l, i = 0) => (l.kind === "few" ? { people: l.people.slice(i, i + 3).map((x) => x.id) } : l.kind === "pot" ? { people: [l.people[i].id] } : { answers: Object.fromEntries(l.asks.map((a) => [a.id, a.choices[i % a.choices.length].key])) });
  const fresh = () => (forgetPages(), forgetBoards());
  /** One part going wrong costs that part. */
  const part = async (name, run) => {
    if (!only.includes(name)) return;
    log(`-- ${name}`);
    await run().catch((e) => log(`????  ${name}: ${e.stack.split("\n").slice(0, 3).join(" | ")}`));
  };
  /** Every route file there is, with its folders. */
  const files = [];
  const walk = (d, parts) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => (f.isDirectory() ? walk(path.join(d, f.name), [...parts, f.name]) : f.name === "route.ts" && files.push([path.join(d, f.name), parts])));
  walk(path.join(ROOT, "src/app/api"), []);

  try {
    // ---------- a guest and every write there is ----------
    await part("sweep", async () => {
      const g = phone();
      await g.join(S, N, "watch");
      const did = { stopped: 0, may: [], other: [] };
      for (const [file, parts] of files) {
        if (/^(auth|cron|preview-live|library|lobbies)$/.test(parts[0]) || parts[0].startsWith("[...")) continue;
        const src = fs.readFileSync(file, "utf8");
        for (const m of ["POST", "PUT", "PATCH", "DELETE"]) {
          if (!new RegExp(`export (const|(async )?function) ${m}\\b|export \\{[^}]*\\b${m}\\b`).test(src)) continue;
          const url = "/api/" + parts.map((p) => (p === "[seasonId]" ? S : /^\[(n|episode)\]$/.test(p) ? String(N) : p === "[letters]" ? "AKRM" : p === "[code]" ? "ZZZZZZ" : p.startsWith("[") ? crypto.randomUUID() : p)).join("/");
          const r = await g.ask(m, url, {}).catch((e) => ({ status: 0, text: e.message, json: null }));
          if (r.status === 403 && r.json?.why === "account") did.stopped++;
          else if (parts[0] === "desk" && r.status === 403) did.stopped++;
          else did[/^(invites|games|couches|letters|party|reports|me|username|seasons)$/.test(parts[0]) ? "may" : "other"].push(`${m} ${url.replace(S, "S")} ${r.status} ${r.text.slice(0, 70)}`);
        }
      }
      note(`writes a guest's stopped at: ${did.stopped}. The rest:`);
      [...did.may, ...did.other].forEach((x) => note(`  ${x}`));
      // Better Auth's own routes aren't ours, so guests.ts isn't asked.
      const g2 = phone();
      await g2.join(S, N, "watch");
      const { auth } = app.load("src/lib/auth.ts");
      const headers = new Headers({ cookie: g2.cookie, origin: process.env.BETTER_AUTH_URL, "content-type": "application/json", "x-forwarded-for": g2.from });
      const up = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/update-user`, { method: "POST", headers, body: JSON.stringify({ name: "Zt Somebody", username: `zt${crypto.randomInt(1e8)}` }) }));
      note(`Better Auth's own update-user, as a guest: ${up.status}`, (await up.text()).slice(0, 100));
      let ok = 0;
      for (let i = 0; i < 30; i++) ok += (await g2.ask("POST", "/api/reports", { type: "issue", message: "zt ".repeat(60_000) })).status === 200 ? 1 : 0;
      const kept = (await q("SELECT count(*)::int AS n, sum(length(message))::int AS big FROM issue_reports WHERE user_id = $1", [await whoIs(g2)]))[0];
      say(ok < 30, "a guest sends thirty reports of 180,000 letters each: all kept", kept);
      await q("DELETE FROM issue_reports WHERE user_id = $1", [await whoIs(g2)]);
    });

    // ---------- emptying the feed ----------
    await part("lines", async () => {
      const air = new Date((await phone().ask("GET", `/api/lobbies?season=${S}&episode=${N}`)).json.episode.airAt);
      const t = { id: "ztspoil", sub: "zt", title: "zt", url: "" };
      const clear = async () => {
        await q("DELETE FROM reddit_threads WHERE id = 'ztspoil'");
        await q("DELETE FROM lines_down WHERE line LIKE 'zs%' OR line LIKE 'zq%'");
      };
      await clear();
      await q("INSERT INTO reddit_threads (id, sub, title, backfilled_at) VALUES ('ztspoil', 'zt', 'zt', now())");
      await q("INSERT INTO reddit_comments (thread_id, id, at, score, body, url) SELECT 'ztspoil', 'zs' || i, $1::timestamptz + i * interval '1 second', 10, 'zt line ' || i, '' FROM generate_series(1, 200) i", [air]);
      const { windowComments } = app.load("src/lib/server/reddit.ts");
      const feed = async () => (await new Promise((r) => setTimeout(r, HTTP ? 10_500 : 0)), await windowComments(t, air.getTime(), air.getTime() + 3600_000, "http://127.0.0.1:59999", 10)).length;
      try {
        const before = await feed();
        const p = phone();
        await p.join(S, N, "watch");
        let down = 0;
        for (let i = 0; i < 60; i++) down += (await p.ask("POST", "/api/lobbies/lines", { season: S, episode: 1000 + Math.floor(i / 5), line: `zs${i + 1}` })).json?.everybody ? 1 : 0;
        say(down === 5, "one guest takes sixty lines off everybody's feed, saying another episode every five", `${down} gone for everybody; the feed ${before} -> ${await feed()}`);
        const r = phone();
        await r.join(S, N, "watch");
        const all = await Promise.all(Array.from({ length: 60 }, (_, i) => r.ask("POST", "/api/lobbies/lines", { season: S, episode: N, line: `zs${101 + i}` })));
        const many = all.filter((x) => x.json?.everybody).length;
        say(many === 5, "and sixty of them in the one second, on one episode", `${many} gone for everybody`);
        // Six people on one connection.
        let house = 0;
        for (let k = 0; k < 6; k++) {
          const h = phone(`10.${run}.204.1`);
          await h.join(S, N, "watch");
          for (let i = 0; i < 5; i++) house += (await h.ask("POST", "/api/lobbies/lines", { season: S, episode: N, line: `zs${170 + k * 5 + i}` })).json?.everybody ? 1 : 0;
        }
        say(house === 10, "six of them on one connection, five each", `${house} gone for everybody`);
        const z = phone();
        await z.join(S, N, "watch");
        const none = await z.ask("POST", "/api/lobbies/lines", { season: S, episode: N, line: "zq9zz9" });
        say(!(none.status === 200 && none.json.everybody), "a line nobody's said yet (Reddit's ids only go up) can be taken down before it's said", none.text);
      } finally {
        await clear();
      }
    });

    // ---------- people coming in together ----------
    // (Over HTTP alone, and by itself: called in one process they come one after another. It leaves the server hung where it's a HOLE, so start it over after.)
    await part("rush", async () => {
      if (!HTTP) return note("needs a server: BASE");
      const up = async (ms) => {
        const t = Date.now();
        const r = await realFetch(`${HTTP}/api/username?name=zt${crypto.randomInt(1e6)}`, { headers: { "x-forwarded-for": `10.${run}.210.1` }, signal: AbortSignal.timeout(ms) }).catch(() => null);
        return r ? Date.now() - t : null;
      };
      await phone().join(S, N, "few");
      await up(60_000);
      const way = arg("way", "join");
      const come = (p) =>
        way === "join"
          ? p.join(S, N, "few")
          : p.ask("POST", "/api/auth/sign-up/email", { name: "Zt", username: `zt${crypto.randomInt(1e9)}`, email: `zt${crypto.randomInt(1e9)}@example.com`, password: "zt-a-good-one" });
      const said = [];
      for (const k of arg("rush", "5,9,10,12,20").split(",").map(Number)) {
        const t = Date.now();
        // Each from a connection of their own, as people are.
        const all = Promise.all(Array.from({ length: k }, () => come(phone()).then((r) => r.status, () => 0)));
        const first = await Promise.race([all, new Promise((r) => setTimeout(() => r(null), 20_000))]);
        const page = await up(10_000);
        said.push(`${k} at once: ${first ? `all answered in ${Date.now() - t} ms (${[...new Set(first)]})` : "no answer in 20 seconds"}; anybody's next read ${page === null ? "NO ANSWER IN 10 SECONDS" : `${page} ms`}`);
        if (page === null) break;
      }
      const dead = said.at(-1).includes("NO ANSWER");
      if (dead) await new Promise((r) => setTimeout(r, 45_000));
      const later = dead ? await up(10_000) : 0;
      say(!dead, `people coming in at the same moment (${way === "join" ? "Join in a lobby" : "Make an account"}), each from a connection of their own`, [...said, ...(dead ? [`and three quarters of a minute on: ${later === null ? "still none" : `${later} ms`}`] : [])]);
    });

    // ---------- a hundred at once ----------
    await part("race", async () => {
      const one = `10.${run}.200.1`;
      const t0 = Date.now();
      const crowd = await Promise.all(Array.from({ length: 60 }, () => phone(one).join(S, N, "few")));
      const got = crowd.filter((r) => r.status === 200).length;
      say(got === 10, "sixty new guests from one connection in the one second, where ten an hour may be made", [`${got} made`, `${Date.now() - t0} ms`, crowd.find((r) => r.status !== 200)?.text]);
      note("and the next after them", (await phone(one).join(S, N, "few")).status);
      const h = phone();
      await h.join(S, N, "watch");
      const made = await Promise.all(Array.from({ length: 40 }, () => h.ask("POST", "/api/lobbies/private", { season: S, episode: N, kind: "few" })));
      say(made.filter((r) => r.status === 200).length === 20, "one guest makes forty private lobbies at once, where twenty a day may be made", `${made.filter((r) => r.status === 200).length} made`);
      const d = phone();
      const twice = await Promise.all(Array.from({ length: 30 }, () => d.join(S, N + 1, "few")));
      const seats = (await q("SELECT count(*)::int AS n FROM lobby_seats WHERE user_id = $1", [await whoIs(d)]))[0].n;
      say(new Set(twice.map((r) => r.json?.lobby)).size === 1 && seats === 1, "the same tap thirty times at once is one seat", [seats, [...new Set(twice.map((r) => r.status))]]);
      const m = phone();
      await m.join(S, N, "watch");
      const mix = await Promise.all(Array.from({ length: 12 }, (_, i) => m.join(S, N + 2, "few", i % 2 ? { anyway: true } : {})));
      note("one lobby from two doors at once", [...new Set(mix.map((r) => `${r.status} ${r.json?.lobby ?? r.json?.why}`))]);
    });

    // ---------- finished before it's begun ----------
    await part("early", async () => {
      const [air] = await q("SELECT ss.id, s.slug, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.status = 'airing' AND s.slug = 'harry-potter'");
      const eps = await q("SELECT number, air_at FROM season_episodes WHERE season_id = $1 ORDER BY number", [air.id]);
      const next = eps.filter((e) => e.air_at && e.air_at < new Date()).length + 1;
      const was = eps.find((e) => e.number === next);
      await q("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3) ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at", [air.id, next, new Date(Date.now() + 5 * 3600_000)]);
      fresh();
      try {
        const [a, b, c, d] = [phone(), phone(), phone(), phone()];
        const page = (await a.ask("GET", `/api/lobbies?season=${air.id}&episode=${next}`)).json;
        note(`${air.slug} ${air.number}, the next to air: ${page.episode?.state}`, page.lobbies?.filter((l) => l.open === true).map((l) => l.kind));
        for (const p of [a, b, c, d]) {
          const j = await p.join(air.id, next, "see");
          p.L = `/api/lobbies/${j.json.lobby}`;
          p.l = (await p.ask("GET", p.L)).json;
        }
        await a.ask("POST", a.L, { do: "pick", picks: picksOf(a.l) });
        await b.ask("POST", b.L, { do: "pick", picks: picksOf(b.l, 1) });
        const no = await b.ask("POST", b.L, { do: "done" });
        note("said to be finished, five hours before it airs", [no.status, no.json?.error]);
        const f = await b.ask("PUT", `/api/me/follows/${air.id}`, { seenThrough: next });
        const l = (await b.ask("GET", b.L)).json;
        const seen = l.who?.filter((w) => !w.you && !w.bot && w.picks).length;
        say(!l.you?.done && !seen, "said instead to the show's own page, and the lobby takes it: finished five hours before it airs", { follow: f.status, done: l.you?.done, othersPicksShown: seen, bots: l.who?.filter((w) => w.bot && w.picks).length });
        for (const p of [b, c, d]) {
          await p.ask("PUT", `/api/me/follows/${air.id}`, { seenThrough: next });
          p.s = await p.ask("POST", p.L, { do: "say", says: { q1: "yes" } });
        }
        fresh();
        const end = (await b.ask("GET", b.L)).json;
        say(end.results?.by?.q1 !== "people", "and three of them say what happened in it, which is then so for everybody, before it's aired", { said: [b, c, d].map((p) => p.s.status), by: end.results?.by });
      } finally {
        if (was) await q("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [air.id, next, was.air_at]);
        else await q("DELETE FROM season_episodes WHERE season_id = $1 AND number = $2", [air.id, next]);
        await q("DELETE FROM lobby_says WHERE season_id = $1", [air.id]);
        await q("DELETE FROM lobby_settled WHERE season_id = $1", [air.id]);
        fresh();
      }
    });

    // ---------- what three people say ----------
    await part("says", async () => {
      const hp = await seasonOf("harry-potter", 1);
      const ps = Array.from({ length: 4 }, () => phone());
      for (const p of ps) {
        const j = await p.join(hp, 1, "see");
        p.L = `/api/lobbies/${j.json.lobby}`;
        p.l = (await p.ask("GET", p.L)).json;
        await p.ask("POST", p.L, { do: "pick", picks: picksOf(p.l) });
        p.end = (await p.ask("POST", p.L, { do: "done" })).json;
      }
      const open = ps[0].end.results?.say.map((x) => x.id) ?? [];
      const lie = Object.fromEntries(ps[0].end.results.say.map((x) => [x.id, x.choices.at(-1).key]));
      for (const p of ps.slice(0, 3)) await p.ask("POST", p.L, { do: "say", says: lie });
      fresh();
      const look = async () => (fresh(), (await ps[3].ask("GET", ps[3].L)).json.results);
      const honest = await look();
      say(open.length > 0 && open.every((id) => !honest.by[id]), `three phones on three connections, who've watched nothing, say what happened: it's theirs alone, none of the ${open.length} settled for anybody else`, honest.by);
      // Three who were in it for forty minutes; and one of them takes their account away.
      const three = Array.from({ length: 3 }, () => phone());
      for (const p of three) {
        const j = await p.join(hp, 1, "see");
        const L = `/api/lobbies/${j.json.lobby}`;
        await p.ask("POST", L, { do: "pick", picks: picksOf((await p.ask("GET", L)).json) });
        await p.ask("POST", L, { do: "start" });
        await q("UPDATE lobby_seats SET locked_at = now() - interval '40 minutes' WHERE user_id = $1", [await whoIs(p)]);
        await p.ask("POST", L, { do: "done" });
        await p.ask("POST", L, { do: "say", says: lie });
      }
      const settled = await look();
      note("three who watched it say the same", settled.by);
      const uname = (await q(`SELECT username FROM "user" WHERE id = $1`, [await whoIs(three[0])]))[0].username;
      const gone = await three[0].ask("DELETE", "/api/me/account", { code: uname });
      const then = await look();
      say(gone.status === 200 && open.every((id) => settled.by[id] === "people" && then.by[id] === "people") && then.points === settled.points, "one of the three takes their account away, and what was settled for everybody stands", { deleted: gone.status, by: then.by });
      await q("DELETE FROM lobby_settled WHERE season_id = $1", [hp]);
      await q("DELETE FROM lobby_says WHERE season_id = $1", [hp]);
      fresh();
    });

    // ---------- letters ----------
    await part("letters", async () => {
      const { newLobbyLetters } = app.load("src/lib/server/letters-gate.ts");
      const { LOBBYS } = app.load("src/lib/letters.ts");
      // Every one there is, by asking the maker for exactly that one.
      const all = [];
      for (const a of LOBBYS) for (const b of LOBBYS) for (const c of LOBBYS) for (const d of LOBBYS) {
        const four = [a, b, c, d];
        if (!/[SV]/.test(four.join(""))) continue;
        let i = 0;
        try {
          all.push(
            newLobbyLetters(() => {
              if (i >= 4) throw new Error("not one it makes");
              return (LOBBYS.indexOf(four[i++]) + 0.5) / LOBBYS.length;
            })
          );
        } catch {
          /* not one it makes */
        }
      }
      note(`letters there are: ${all.length}`);
      const reads = /^(FGTS|FGSS|NGRS|NGGS|NGSS|SPCS|SPCK|SPKS|SPQK|CNTS|DCKS|CCKS|CQCS|CQNS|GQKS|WHRS|TRDS|TTSS|RPSD|RPST|RPSS|SPNK|KNTS|KVNT|FVCK|FVKS|FVKN|SVCK|SVCS|NZSM|HTLS|SMNS|SPRM|BSTD|BNRS|SPZZ|PVSS|FVCS|CVNT|DVKS|PDSS|LSBS|TRNS|KKSS|NGSR|HNGS|PDFS|VRGN|JPSS|WPSS|RTDS|MLST|WNKS|KFRS|STFV|SVKS|FCKS|FQKS|FKSS|BLKS|JVWS|JWSS|SHTZ|BTCS|KYKS|GZSS|JZZS|CVMS|PRNS|SXSX|SLGS|TWTS|RTRD)$/;
      const seen = all.filter((x) => reads.test(x));
      say(!seen.length, "a lobby's letters can spell these", seen.join(" "));
    });

    // ---------- taken out, and back ----------
    await part("kick", async () => {
      const [host, a, b] = [phone(), phone(), phone()];
      const made = (await host.ask("POST", "/api/lobbies/private", { season: S, episode: N, kind: "few", name: "Rose" })).json;
      const L = `/api/lobbies/${made.lobby}`;
      const come = (p, letters, name) => p.ask("POST", "/api/lobbies/private", { letters, name });
      await come(a, made.letters, "Mo");
      await come(b, made.letters, "Kim");
      let backs = 0;
      const shown = [];
      for (let i = 0; i < 2; i++) {
        const [x, y, name] = i % 2 ? [b, a, "Kim"] : [a, b, "Mo"];
        const seat = (await host.ask("GET", L)).json.who.find((w) => w.name.startsWith(name));
        const got = (await host.ask("POST", L, { do: "out", seat: seat.seat })).json;
        shown.push((await y.ask("GET", L)).json?.private?.letters ?? null);
        // By the new letters, however they came by them; and the door says no more than that.
        const back = await come(x, got.private.letters, name);
        if (back.status === 200) backs++;
        else note("told", [back.status, back.json?.why, (await x.ask("GET", `/api/lobbies/private?letters=${got.private.letters}`)).status]);
      }
      say(backs === 0 && shown.every((x) => x === null), "taken out by the host, nobody's back, whichever letters they have, and the new ones are the host's alone to see", { backs, shownToTheOther: shown });
      const [c, d] = [phone(), phone()];
      const now = (await host.ask("GET", L)).json.private.letters;
      await come(c, now, "Ada");
      await come(d, now, "Lou");
      await host.ask("POST", L, { do: "leave" });
      const l = (await c.ask("GET", L)).json;
      const out2 = await c.ask("POST", L, { do: "out", seat: l.who.find((w) => w.name === "Lou")?.seat });
      say(l.private.host === true && !!l.private.letters && l.who.find((w) => w.host)?.name === "Ada" && out2.status === 200, "whoever made it leaves: it's whoever's been there longest who runs it, and can take somebody out", { host: l.who.find((w) => w.host)?.name, out: out2.status });
    });

    // ---------- names ----------
    await part("names", async () => {
      const cast = (await q("SELECT COALESCE(goes_by, name) AS name FROM season_cast WHERE season_id = $1 ORDER BY sort_order LIMIT 1", [S]))[0].name.split(" ")[0].slice(0, 9);
      const tries = [`${cast} wins`, `${cast} is out`, "Quick Rose", "Rex", "Host", "GameYourShow", "Admin", "Аdmin", "<b>x</b>", "a‮b", "​​Sam", "Z͑͐͗a͑͐͗lgo", "gys.com", "﷽﷽﷽﷽", "\u{1f1ea}\u{1f1f7}\u{1f1ee}\u{1f1e8}", "ⒺⓇⒾⒸ out"];
      const res = [];
      for (const [i, name] of tries.entries()) {
        const p = phone();
        const r = await p.ask("POST", "/api/lobbies/private", { season: S, episode: N, kind: "few", name });
        const shown = r.status === 200 ? (await p.ask("GET", `/api/lobbies/${r.json.lobby}`)).json.who[0].name : null;
        res.push(`${["<somebody> wins", "<somebody> is out"][i] ?? JSON.stringify(name)} ${r.status}${shown && shown !== name ? ` as ${JSON.stringify(shown)}` : ""}`);
      }
      note("a name for friends", res);
      // (In a public one it's dealt, whatever's sent.)
      const p = phone();
      const j = await p.join(S, N, "few", { name: `${cast} wins`, face: "x", colour: "#000000" });
      const me = (await p.ask("GET", `/api/lobbies/${j.json.lobby}`)).json.who.find((w) => w.you);
      say(/^Quick [A-Z]/.test(me.name), "a name sent to a public lobby isn't what it calls them", me.name);
    });

    // ---------- faces ----------
    await part("faces", async () => {
      const p = phone();
      const face = (await p.ask("GET", `/api/lobbies?season=${S}&episode=${N}`)).json.lobbies.find((l) => l.you)?.you.face;
      const tries = [face, "bot.viking.sharp.teeth", `${face}"><img src=x onerror=1>`, "x".repeat(200), "../../etc", 5, null, { a: 1 }];
      const res = [];
      for (const f of tries) {
        const x = phone();
        const r = await x.ask("POST", "/api/lobbies/private", { season: S, episode: N, kind: "few", name: "Sam", face: f, colour: "red" });
        const w = r.status === 200 ? (await x.ask("GET", `/api/lobbies/${r.json.lobby}`)).json.who[0] : null;
        res.push(`${JSON.stringify(f).slice(0, 40)} -> ${r.status} ${w?.face?.slice(0, 40)} ${w?.colour}`);
      }
      note("a face for friends", res);
      const g = phone();
      await g.join(S, N, "watch");
      const r = await g.ask("PUT", "/api/me/profile", { face: "<img>", colour: "#123456" });
      note("a face by Settings", [r.status, r.text.slice(0, 80)]);
      const nm = await g.ask("PUT", "/api/me/profile", { name: "Zt Typed" });
      const jj = await g.join(S, N, "few");
      const me = (await g.ask("GET", `/api/lobbies/${jj.json.lobby}`)).json;
      say(!JSON.stringify(me.who).includes("Zt Typed"), "a name typed in Settings isn't what a public lobby calls them", [nm.status, me.who.find((w) => w.you)?.name.split(" ")[0]]);
    });

    // ---------- one request that's huge ----------
    await part("big", async () => {
      const ping = async () => {
        const t = Date.now();
        // (A connection the server let go of while it was held up is asked again.)
        const look = () => phone().ask("GET", `/api/lobbies?season=${S}&episode=${N}`);
        await look().catch(look);
        return Date.now() - t;
      };
      await ping();
      const quiet = await ping();
      const time = async (what, body) => {
        const p = phone();
        const t = Date.now();
        const slow = p.ask("POST", "/api/lobbies/private", body).catch((e) => ({ status: e.message }));
        await new Promise((r) => setTimeout(r, 30));
        const other = await ping();
        const r = await slow;
        return [what, r.status, Date.now() - t, `somebody else's page meanwhile ${other} ms (${quiet} when it's quiet)`];
      };
      const res = [];
      for (const k of [20_000, 40_000, 120_000]) res.push(await time(`${k} question marks and a line end`, { letters: `${"?".repeat(k)}\nx` }));
      say(!res.some((r) => r[2] > 1500), "one signed-out request holds the whole server up: letters that are nothing but question marks (by the square of how many)", res);
      note("a name of a megabyte", await time("name", { season: S, episode: N, kind: "few", name: "a!".repeat(500_000) }));
      // (A request of any size is Caddy's to turn away: scripts/server/Caddyfile, request_body.)
      const nul = await phone().ask("POST", "/api/lobbies/join", null).catch((e) => ({ status: 0, text: e.message }));
      say(nul.status === 400, "null for a body is a no in words", [nul.status, nul.text.slice(0, 80)]);
      const seasons = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport' AND ss.cast_approved_at IS NOT NULL AND ss.status = 'completed' ORDER BY random() LIMIT 12")).map((r) => r.id);
      const one = `10.${run}.203.1`;
      const t = Date.now();
      let n = 0;
      await Promise.all(
        seasons.map(async (s) => {
          for (const e of [2, 3, 4]) {
            const ok = (await phone(one).ask("GET", `/api/lobbies?season=${s}&episode=${e}`)).status === 200;
            if (ok) n++;
          }
        })
      );
      note(`pages nobody has open, signed out, from one place: ${n} of 36 answered, none refused`, `${Date.now() - t} ms, ${Math.round((Date.now() - t) / Math.max(1, n))} ms each`);
    });

    // ---------- somebody else's account ----------
    await part("keep", async () => {
      const [a, b] = [phone(), phone()];
      await a.join(S, N, "few");
      const addressed = (await app.ask("GET", `/api/lobbies?season=${S}&episode=${N}&once=${b.once}`, undefined, { "x-forwarded-for": b.from })).json?.lobbies.find((l) => l.kind === "few").you;
      say(addressed === null || HTTP, "who a phone is goes in a header: in an address, which is written down on its way, it's nobody", addressed);
      const [x, y] = [phone(), phone()];
      await x.join(S, N, "few");
      const yj = await y.join(S, N, "few");
      const name = `ztk${crypto.randomInt(1e8)}`;
      const both = await Promise.all([x, y].map((p) => p.ask("POST", "/api/lobbies/keep", { username: name, password: "zt-a-good-one" })));
      say(both.map((r) => r.status).sort().join() === "200,409", "two people keep their score by one username at once: one has it", both.map((r) => `${r.status} ${r.json?.error ?? ""}`));
      const z = phone();
      await z.join(S, N, "few");
      const two = await Promise.all(["one", "two"].map((k) => z.ask("POST", "/api/lobbies/keep", { username: `${name}${k}`, password: `zt-a-good-${k}` })));
      const zid = await whoIs(z);
      const is = (await q(`SELECT u.username, (SELECT count(*)::int FROM account a WHERE a."userId" = u.id) AS ways FROM "user" u WHERE u.id = $1`, [zid]))[0];
      const signs = [];
      for (const k of ["one", "two"]) for (const w of ["one", "two"]) if ((await app.load("src/lib/auth.ts").auth.api.signInUsername({ body: { username: `${name}${k}`, password: `zt-a-good-${w}` }, asResponse: true })).status === 200) signs.push(`${k}/${w}`);
      say(two.filter((r) => r.status === 200).length === 1 && is.ways === 1 && signs.length === 1, "one person, two taps at once with different names and passwords: one of them's kept, and it's the one that signs in", { said: two.map((r) => r.status), ways: is.ways, signsInAs: signs });
      const l = (await y.ask("GET", `/api/lobbies/${yj.json.lobby}`)).json;
      const as = await y.ask("POST", `/api/lobbies/${l.id}`, { do: "out", seat: l.who.find((w) => !w.you && !w.bot)?.seat });
      say(as.status === 403, "nobody takes anybody out of a public lobby", as.status);
      const s = phone();
      await s.join(S, N, "watch");
      const theirs = [await s.ask("GET", `/api/lobbies/${yj.json.lobby}`), await s.ask("POST", `/api/lobbies/${yj.json.lobby}`, { do: "pick", picks: { people: [] } })];
      say(theirs.every((r) => r.status === 404), "nor reads or picks in one they aren't in", theirs.map((r) => r.status));
    });

    // ---------- a guest who isn't one any more ----------
    await part("grow", async () => {
      const g = phone();
      await g.join(S, N, "watch");
      const id = await whoIs(g);
      const before = await g.ask("POST", "/api/me/shows", {});
      const pw = await g.ask("POST", "/api/me/password", { password: "zt-a-good-one" });
      const after = await g.ask("POST", "/api/me/shows", {});
      const row = (await q(`SELECT n.way, u.approved FROM new_accounts n JOIN "user" u ON u.id = n.user_id WHERE n.user_id = $1`, [id]))[0];
      say(before.json?.why === "account" && pw.status === 200 && after.json?.why !== "account" && row.way === "password", "a guest gives themselves a password in Settings, not by Keep my score: they're somebody new from then on, counted and told of", { password: pw.status, then: after.status, ...row });
      // The words are read only in a write that says it's JSON; the routes read it as JSON whatever it says.
      const h = phone();
      await h.join(S, N, "watch");
      await h.ask("POST", "/api/me/password", { password: "zt-a-good-one" });
      const couch = (type) => app.answer("POST", "/api/couches", { headers: { "content-type": type, cookie: h.cookie, "x-forwarded-for": h.from }, body: JSON.stringify({ name: "Hitler" }) });
      const [asJson, asText] = [await couch("application/json"), await couch("text/plain")];
      say(asJson.status === 400 && asText.status === 400, "a name the filter refuses goes through if the write says it's plain text (every route of the app's that reads JSON)", { json: asJson.status, text: asText.status });
      await q("DELETE FROM couches WHERE name = 'Hitler'");
      // The picks close as you start; leaving and coming back opens them.
      const p = phone();
      const j = await p.join(S, N, "few");
      const L = `/api/lobbies/${j.json.lobby}`;
      const l = (await p.ask("GET", L)).json;
      await p.ask("POST", L, { do: "pick", picks: picksOf(l) });
      await p.ask("POST", L, { do: "start" });
      const late = await p.ask("POST", L, { do: "pick", picks: picksOf(l, 3) });
      await p.ask("POST", L, { do: "leave" });
      const j2 = await p.join(S, N, "few");
      const re = await p.ask("POST", `/api/lobbies/${j2.json.lobby}`, { do: "pick", picks: picksOf(l, 3) });
      const mine = (await p.ask("GET", `/api/lobbies/${j2.json.lobby}`)).json.you;
      const theirs = (await p.ask("POST", "/api/lobbies/private", { season: S, episode: N, kind: "few" })).json;
      const same = (await p.ask("GET", `/api/lobbies/${theirs.lobby}`)).json.you;
      const was = JSON.stringify(picksOf(l));
      say(re.status === 409 && !mine.open && JSON.stringify(mine.picks) === was && !same.open && JSON.stringify(same.picks) === was, "started, so their picks are closed; they leave, come back, and pick again having watched, there or in a lobby of their own", { closed: late.status, again: re.status, stillTheirs: JSON.stringify(mine.picks) === was });
    });

    // ---------- another game, having watched ----------
    await part("other", async () => {
      const p = phone();
      const n = N + 4;
      const few = (await p.join(S, n, "few")).json.lobby;
      const pot = (await p.join(S, n, "pot")).json.lobby;
      const read = async (x) => (await p.ask("GET", `/api/lobbies/${x}`)).json;
      const tiles = async (who = p) => Object.fromEntries((await who.ask("GET", `/api/lobbies?season=${S}&episode=${n}`)).json.lobbies.filter((l) => l.open === true).map((l) => [l.kind, l.started]));
      const before = await tiles();
      const [host, friend] = [phone(), phone()];
      const made = (await host.ask("POST", "/api/lobbies/private", { season: S, episode: n, kind: "see" })).json;
      await p.ask("POST", `/api/lobbies/${few}`, { do: "pick", picks: picksOf(await read(few)) });
      await p.ask("POST", `/api/lobbies/${few}`, { do: "start" });
      const tries = {
        public: await p.join(S, n, "see"),
        make: await p.ask("POST", "/api/lobbies/private", { season: S, episode: n, kind: "see" }),
        letters: await p.ask("POST", "/api/lobbies/private", { letters: made.letters }),
        openOne: await p.ask("POST", `/api/lobbies/${pot}`, { do: "pick", picks: picksOf(await read(pot)) }),
      };
      const after = await tiles();
      const door = (await p.ask("GET", `/api/lobbies/private?letters=${made.letters}`)).json;
      say(
        ["public", "make", "letters"].every((k) => tries[k].status === 409 && tries[k].json.why === "started") && tries.openOne.status === 409,
        "they start one game, watch, and join another on that episode, public, their own or by letters, or pick in one they'd left open",
        Object.fromEntries(Object.entries(tries).map(([k, r]) => [k, `${r.status} ${r.json?.why}`]))
      );
      say(Object.values(before).every((x) => !x) && after.see === true && !after.few && !after.pot && !after.watch && door.started === true, "and each tile says so before they tap, and the door", { before, after, door: door.started });
      const w = await p.join(S, n, "watch");
      const same = await p.ask("POST", "/api/lobbies/private", { season: S, episode: n, kind: "few" });
      say(w.status === 200 && same.status === 200 && (await read(same.json.lobby)).you.open === false, "the watch along's never shut, and the game they started with has their picks as they were", [w.status, same.status]);
      await p.ask("POST", `/api/lobbies/${few}`, { do: "leave" });
      await p.ask("POST", `/api/lobbies/${pot}`, { do: "leave" });
      await p.ask("POST", `/api/lobbies/${same.json.lobby}`, { do: "leave" });
      await p.ask("POST", `/api/lobbies/${w.json.lobby}`, { do: "leave" });
      const left = await p.join(S, n, "see");
      say(left.status === 409 && left.json.why === "started", "they leave every one, and come back to another", `${left.status} ${left.json.why}`);
      // On their way in as they start.
      const r = phone();
      const mine = (await r.join(S, n, "few")).json.lobby;
      await Promise.all([r.ask("POST", `/api/lobbies/${mine}`, { do: "start" }), r.join(S, n, "pot"), r.join(S, n, "see")]);
      const open = (await q("SELECT count(*)::int AS n FROM lobby_seats WHERE user_id = $1 AND locked_at IS NULL", [await whoIs(r)]))[0].n;
      say(open === 0, "two more on their way in as they press Start: none's left open", open);
      // Watched somewhere else since they came in.
      await friend.join(S, n, "few");
      await friend.ask("PUT", `/api/me/follows/${S}`, { seenThrough: n });
      const on = await friend.join(S, n, "pot");
      say(on.status === 409 && on.json.why === "started", "they come into one, say on the show's page they've seen it, and join another", `${on.status} ${on.json.why}`);
      // Somebody who'd seen it before they ever came: as they were.
      const seen = phone();
      await seen.join(S, n + 1, "watch");
      await seen.ask("PUT", `/api/me/follows/${S}`, { seenThrough: n + 1 });
      const a = await seen.join(S, n, "few");
      await seen.ask("POST", `/api/lobbies/${a.json.lobby}`, { do: "start" });
      const b = await seen.join(S, n, "pot");
      note("somebody who'd seen it before they ever came in plays one, and another", [a.status, b.status, (await seen.ask("GET", `/api/lobbies/${b.json.lobby}`)).json?.you?.open]);
      if (b.status !== 200) say(false, "somebody who'd seen it all along is shut out");
    });

    // ---------- the tile's comment ----------
    await part("line", async () => {
      const { saysNothing } = app.load("src/lib/game/lobby-line.ts");
      const names = new Set((await q("SELECT name FROM season_cast")).flatMap((r) => r.name.toLowerCase().split(/[^\p{L}']+/u)));
      const tries = ["the old man takes the trophy", "the chef with the hat gets it", "that poor girl and her torch", "the blue team is so done for", "he's dating her after the show", "it was the doctor all along", "they're so cheating on each other", "the bald guy gets the crown", "it's always the husband", "i can't believe the doctor did it"];
      const through = tries.filter((x) => saysNothing(x, names));
      say(!through.length, "said on Reddit in an episode's first two minutes (or put there since, by editing one), these would go on its tile", through);
    });

    // ---------- thirty days ----------
    await part("prune", async () => {
      const { pruneLobbies } = app.load("src/lib/server/guests.ts");
      // Somebody who's here today, watching by themselves (the "just me" way, which stamps nothing).
      const { ALONE_HEADER } = app.load("src/lib/alone-header.ts");
      const p = phone();
      const j = await p.join(S, N + 3, "few");
      await app.settled(400);
      const id = await whoIs(p);
      await q(`UPDATE "user" SET "createdAt" = now() - interval '40 days' WHERE id = $1`, [id]);
      await q("UPDATE user_last_seen SET last_seen_at = now() - interval '40 days' WHERE user_id = $1", [id]);
      await q("UPDATE lobbies SET made_at = now() - interval '40 days' WHERE id = $1", [j.json.lobby]);
      // (Their phone's sign-in as it is after forty days: last renewed then, and good for sixty from there.)
      await q(`UPDATE session SET "createdAt" = now() - interval '40 days', "updatedAt" = now() - interval '40 days', "expiresAt" = now() + interval '20 days' WHERE "userId" = $1`, [id]);
      const r = await app.ask("GET", `/api/lobbies/${j.json.lobby}`, undefined, { cookie: p.cookie, [ALONE_HEADER]: "1" });
      await app.settled(400);
      await pruneLobbies();
      const left = (await q(`SELECT 1 FROM "user" WHERE id = $1`, [id])).length;
      say(left === 1, "a guest who's here today, on Just me, is somebody who's here: neither they nor their lobby's cleared", { here: r.status, left });
      await q(`UPDATE session SET "updatedAt" = now() - interval '40 days' WHERE "userId" = $1`, [id]);
      await pruneLobbies();
      say(!(await q(`SELECT 1 FROM "user" WHERE id = $1`, [id])).length, "and once nobody's been by in thirty days, they are");
    });

    // ---------- making us ask Reddit ----------
    await part("reddit", async () => {
      let asks = 0;
      const srv = require("http").createServer((rq, rs) => {
        asks++;
        rs.writeHead(429, { "content-type": "application/json" });
        rs.end("{}");
      });
      await new Promise((r) => srv.listen(0, "127.0.0.1", r));
      reddit = `http://127.0.0.1:${srv.address().port}`;
      const eps = await q("SELECT e.season_id AS s, e.number AS n FROM season_episodes e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport' AND ss.cast_approved_at IS NOT NULL AND ss.status = 'completed' AND e.air_at < now() - interval '30 days' ORDER BY random() LIMIT 60");
      let got = 0;
      const already = globalThis.gysLobbyNights?.length ?? 0;
      for (const e of eps) got += (await phone(`10.${run}.201.1`).ask("GET", `/api/lobbies?season=${e.s}&episode=${e.n}`)).status === 200 ? 1 : 0;
      await app.settled(3000);
      const looked = (globalThis.gysLobbyNights?.length ?? 0) - already;
      say(looked <= 6, `one signed-out phone opens ${got} episodes, and has six of the hour's forty looks at Reddit`, { looks: looked, requestsToReddit: asks });
      reddit = "http://127.0.0.1:59999";
      srv.close();
    });

    // ---------- the front page ----------
    await part("front", async () => {
      fresh();
      const t = Date.now();
      const f = await phone().ask("GET", "/api/lobbies?front=1");
      note(`the front page's eight, cold: ${Date.now() - t} ms`, f.json?.lobbies?.map((l) => `${l.lobby.kind} ${l.lobby.count}`));
      const quiet = await seasonOf("australian-survivor", 2);
      // (Whoever the other parts of this check brought in isn't there: this copy's lobbies are all its own.)
      await q("DELETE FROM lobbies");
      const p = phone();
      let seats = 0;
      for (let n = 1; n <= 12; n++) for (const k of ["few", "pot", "see", "watch"]) seats += (await p.join(quiet, n, k, { anyway: true })).status === 200 ? 1 : 0;
      const kept = (await q("SELECT count(*)::int AS n, sum(pg_column_size(questions))::int AS bytes FROM lobby_asks WHERE season_id = $1", [quiet]))[0];
      note("what one guest's afternoon on one season leaves", { seats, questionsKept: kept });
      fresh();
      const g = await phone().ask("GET", "/api/lobbies?front=1");
      say(g.json.lobbies[0].season.id !== quiet, `one guest, in ${seats} lobbies of an old season, puts it first on the front page, over everything that's on`, g.json.lobbies.slice(0, 2).map((l) => [l.season.status, l.lobby.kind, l.lobby.count]));
    });

    // ---------- does anything a guest can read change with what happens later ----------
    await part("canary", async () => {
      const phase = arg("phase", "");
      const file = path.join(__dirname, "canary-reads.json");
      const urls = [];
      for (const [f, parts] of files) {
        if (/^(auth|cron|desk|preview-live|library|sports|kept-app|moved|party|screen)$/.test(parts[0]) || parts[0].startsWith("[...")) continue;
        if (!/export (const|(async )?function) GET\b/.test(fs.readFileSync(f, "utf8"))) continue;
        if (parts.some((p) => p.startsWith("[") && !/^\[(seasonId|n|episode)\]$/.test(p))) continue;
        for (const e of parts.some((p) => /^\[(n|episode)\]$/.test(p)) ? [N - 1, N, N + 1] : [null]) {
          const u = "/api/" + parts.map((p) => (p === "[seasonId]" ? S : /^\[(n|episode)\]$/.test(p) ? String(e) : p)).join("/");
          urls.push(u);
          if (parts[0] === "seasons") urls.push(`${u}?open=1&at=3600000&episode=${N}&n=${N}&start=${N}&through=${N + 3}&ep=${N}&rv=&wizard=1`);
        }
      }
      for (const n of [1, N, N + 1, N + 4]) urls.push(`/api/lobbies?season=${S}&episode=${n}`);
      urls.push("/api/lobbies?front=1", "/api/lobbies?mine=1", `/api/reddit/episode?season=${S}&n=${N}`, `/api/reddit/night?season=${S}&n=${N}&said=1`);
      const same = (t) => t.replace(/"(now|at|asOf|lastSeenAt|checkedAt|since|heard|version|v|rv|etag)":("[^"]*"|-?[\d.]+)/g, '"$1":0');
      if (phase) {
        const { cookie, L, done } = JSON.parse(fs.readFileSync(`${file}.who`, "utf8"));
        const res = {};
        for (const u of [...urls, ...L])
          for (const [who, c] of [["guest", cookie], ["nobody", ""], ...(L.includes(u) ? [["finished", done]] : [])]) {
            const r = await app.ask("GET", u, undefined, { "x-gys-reddit": "http://127.0.0.1:59999", "x-forwarded-for": "10.250.1.1", ...(c ? { cookie: c } : {}) }).catch((e) => ({ status: 0, text: e.message }));
            res[`${who} ${u}`] = `${r.status} ${same(r.text)}`;
          }
        fs.writeFileSync(`${file}.${phase}`, JSON.stringify(res));
        return;
      }
      const g = phone();
      const L = [];
      for (const k of ["watch", "few", "pot", "see"]) {
        const j = await g.join(S, N, k);
        if (j.status !== 200) {
          note(`canary: ${k}`, j.text);
          continue;
        }
        if (k !== "watch") {
          const l = (await g.ask("GET", `/api/lobbies/${j.json.lobby}`)).json;
          await g.ask("POST", `/api/lobbies/${j.json.lobby}`, { do: "pick", picks: picksOf(l) });
          const o = phone();
          const oj = await o.join(S, N, k);
          await o.ask("POST", `/api/lobbies/${oj.json.lobby}`, { do: "pick", picks: picksOf(l, 1) });
        }
        L.push(`/api/lobbies/${j.json.lobby}`);
      }
      // Somebody who's finished it is told what happened, so theirs has to change: or this compares nothing.
      const f = phone();
      const fj = await f.join(S, N, "few");
      const fl = (await f.ask("GET", `/api/lobbies/${fj.json.lobby}`)).json;
      await f.ask("POST", `/api/lobbies/${fj.json.lobby}`, { do: "pick", picks: picksOf(fl) });
      await f.ask("POST", `/api/lobbies/${fj.json.lobby}`, { do: "done" });
      if (!L.includes(`/api/lobbies/${fj.json.lobby}`)) L.push(`/api/lobbies/${fj.json.lobby}`);
      fs.writeFileSync(`${file}.who`, JSON.stringify({ cookie: g.cookie, L, done: f.cookie }));
      const again = (x) => cp.spawnSync(process.execPath, [__filename, "--only=canary", `--phase=${x}`, `--show=${SLUG}:${NUMBER}`, `--n=${N}`], { cwd: ROOT, env: process.env, stdio: "inherit" });
      again("a1");
      again("a2");
      // What happens from this episode on: everybody's another person, and its words are other words.
      await q("DROP TABLE IF EXISTS zt_canary_d, zt_canary_e");
      await q("CREATE TABLE zt_canary_d AS SELECT id, castaway_name, applied FROM season_decisions WHERE season_id = $1".replace("$1", `'${S}'`));
      await q(`CREATE TABLE zt_canary_e AS SELECT number, title, summary FROM season_episodes WHERE season_id = '${S}'`);
      // (Everybody swapped in one go is two the same for a moment.)
      const [index] = await q("SELECT indexdef FROM pg_indexes WHERE indexname = 'idx_season_decisions_identity'");
      try {
        await q("DROP INDEX IF EXISTS idx_season_decisions_identity");
        const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [S])).map((r) => r.name);
        const to = JSON.stringify(Object.fromEntries(cast.map((n, i) => [n, cast[(i + 7) % cast.length]])));
        await q(
          `UPDATE season_decisions SET castaway_name = COALESCE($2::jsonb->>castaway_name, castaway_name),
                  applied = CASE WHEN applied ? 'castawayName' THEN jsonb_set(applied, '{castawayName}', to_jsonb(COALESCE($2::jsonb->>(applied->>'castawayName'), applied->>'castawayName'))) ELSE applied END
            WHERE season_id = $1 AND episode_number >= $3`,
          [S, to, N]
        );
        await q("UPDATE season_episodes SET title = 'CANARY', summary = 'CANARY went home' WHERE season_id = $1 AND number >= $2", [S, N]);
        again("b");
      } finally {
        await q("UPDATE season_decisions d SET castaway_name = c.castaway_name, applied = c.applied FROM zt_canary_d c WHERE c.id = d.id");
        await q("UPDATE season_episodes e SET title = c.title, summary = c.summary FROM zt_canary_e c WHERE e.season_id = $1 AND c.number = e.number", [S]);
        await q("DROP TABLE zt_canary_d, zt_canary_e");
        if (index) await q(index.indexdef);
      }
      const [a1, a2, b] = ["a1", "a2", "b"].map((x) => JSON.parse(fs.readFileSync(`${file}.${x}`, "utf8")));
      const keys = Object.keys(a1);
      const steady = keys.filter((k) => a1[k] === a2[k]);
      const told = steady.filter((k) => k.startsWith("finished") && a1[k] !== b[k]);
      note(`and somebody who's finished it is told another thing now, as they should be: ${told.length ? "yes" : "NO, so nothing below counts"}`);
      const loose = keys.filter((k) => !steady.includes(k));
      note("those that aren't steady: any with the other results' words in them", loose.filter((k) => b[k].includes("CANARY")));
      const moved = steady.filter((k) => !k.startsWith("finished") && a1[k] !== b[k]);
      note(`reads: ${keys.length}, the same twice running ${steady.length}, answered 200 ${steady.filter((k) => a1[k].startsWith("200")).length}`);
      note("not steady, so not compared", keys.filter((k) => !steady.includes(k)).map((k) => k.replace(S, "S")));
      const at = (k) => {
        const [x, y] = [a1[k], b[k]];
        let i = 0;
        while (x[i] === y[i]) i++;
        return `${k.replace(S, "S")} at ${i}: ...${x.slice(Math.max(0, i - 90), i + 60)} || ${y.slice(i, i + 60)}`;
      };
      say(!moved.length, `somebody who's seen ${N - 1} episodes reads everything they can: what changes when Episode ${N} and on go another way`, `${moved.length} answers`);
      moved.forEach((k) => note(`  ${at(k)}`));
    });
  } finally {
    await app.settled(500);
    if (out.length) note("asked for outside, and refused", [...new Set(out)].slice(0, 20));
    await app.close();
  }
  log(holes ? `${holes} HOLES` : "ALL SHUT");
  process.exit(holes ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
