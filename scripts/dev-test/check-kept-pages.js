// Dev-only: a show's pages opened from what the phone kept (docs/PLAN-speed.md step 2; src/new/kept-reads.tsx, src/lib/kept-pages.ts,
// migration 0493), on a phone at 390 with every read held back --slow ms, so what's on screen before then came from the phone.
//
//   node scripts/dev-test/check-kept-pages.js --port=<port> --db=<db> --user=<id> --season=<show_seasons id> [--game=<league id>]
//        [--tabs=tonight,games,episodes,cast] [--slow=3000] [--shots=<dir>] [--only=<words of a part>]
//
//   opened from kept   each tab (and the game's page) whole in well under --slow, the same words as the page the server draws after, every read it
//                      shows asked again
//   size               what the season costs in the store, and the longest the page was held by keeping it
//   updating           the line of light while the reads are out, gone after
//   no network         the page there, and words that say how old it is, with Try again
//   changed since      a tap on a kept page's control the server's answer takes away sends nothing
//   a tap as it lands  (a show's Games tab) in the third of a second after the answers: on Start a game scrolled to just then, it opens; on a control
//                      something has just pushed under the finger, nothing
//   hidden again       a mark moved back on "another phone" (the database): nothing kept is shown, and the store is emptied
//   an episode aired   a kept moment that's come: nothing kept of that show
//   another person     signed in on the same phone: nothing of the first's
//   behind live        (--world --event) a sports game shown and its pages kept, then your own clock on it, behind live, from another phone:
//                      nothing kept shows, and nothing on screen says how the game's going till you're live again
//   an old shape       a kept answer the page can't draw: no error screen, the page from the server
//
// A sport's week (lane 6 part 65), on redesign-map-world.js's football one, the person showing its scores (--shown=alex --off=alex):
//   ... --world=.ui-atlas/redesign-map/world.json --who=alex --keys=callBK,squaresBK,propsBK,nightBK --event=BK
//       --tabs=home:/home,league:/league/football/zt-scf/games
//   takes the user, the season and the games' pages from the world; a tab as name:/path is any page (a sport's week has no Tonight).
//   Its parts are `--only=opened` and `--only=behind` (a run each): the others move a show's own things, on the first page named.
//
// Needs a server (a production build shows real times) on a local copy: a restore_ database, or zt- rows of your own. It moves the user's
// mark back and forward again in that database, and its sessions go when it ends. Exit 1 on a failure.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
url.pathname = `/${arg("db", "")}`;
process.env.BASE = `http://localhost:${arg("port", "3034")}`;
const { open, BASE } = require("./browser");
const { HOME_READS } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/kept-pages.ts");
const WORLD = arg("world", "") ? JSON.parse(fs.readFileSync(arg("world", ""), "utf8")) : null;
const KEYS = arg("keys", "").split(",").filter(Boolean);
const EVENT = WORLD && arg("event", "") ? String(WORLD.events[arg("event", "")]) : "";
let USER = arg("user", "");
const SEASON = arg("season", "") || (WORLD ? WORLD.games[KEYS[0]].seasonId : "");
const GAME = arg("game", "");
const SLOW = Number(arg("slow", "3000"));
const SHOTS = arg("shots", "");
const ONLY = arg("only", "");
const TABS = arg("tabs", "tonight,games,episodes,cast").split(",");
const pages = [...TABS.map((t) => (t.includes(":") ? t.split(/:(.*)/) : [t, `/show/${SEASON}/${t}`])), ...(GAME ? [["a game", `/show/${SEASON}/games?page=league&league=${GAME}`]] : []), ...KEYS.map((k) => [k, `/show/${WORLD.games[k].seasonId}/game/${WORLD.games[k].leagueId}`])];

let failed = 0;
const say = (ok, words) => {
  if (!ok) failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${words}`);
};
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  if (WORLD) USER = (await c.query('SELECT id FROM "user" WHERE username = $1', [WORLD.people[arg("who", "alex")]])).rows[0].id;
  const tokens = [];
  const cookieFor = async (user) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, user]);
    tokens.push(token);
    return { name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE };
  };
  const mine = await cookieFor(USER);
  const { page, close } = await open({ width: 390, height: 844 });
  const ctx = page.context();
  await ctx.addCookies([mine]);
  if (WORLD?.headers) await ctx.setExtraHTTPHeaders(WORLD.headers);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Every read held back `slow` ms, or none answered at all.
  let slow = 0;
  let net = true;
  const sent = [];
  const answers = new Map();
  await page.route("**/api/**", async (route) => {
    const r = route.request();
    if (r.method() !== "GET") sent.push(`${r.method()} ${new URL(r.url()).pathname}`);
    if (!net) return route.abort("internetdisconnected");
    if (slow) await rest(slow);
    const edit = answers.get("edit");
    if (edit && r.method() === "GET") {
      const res = await route.fetch().catch(() => null);
      if (!res) return route.abort().catch(() => {});
      return route.fulfill({ response: res, body: edit(await res.text(), r.url()) }).catch(() => {});
    }
    return route.continue().catch(() => {});
  });
  // A tab's once its look is up (ui/loaded.tsx), a game's own page once nothing in it is a skeleton but its score (ESPN's own read, never kept).
  const words = () =>
    page
      .evaluate(() => {
        const game = document.querySelector("[data-game-page], [data-matchup-screen]"); // (a Call it's page is its match-up)
        const up = game ? !game.querySelector("[aria-busy]:not([aria-busy=false]):not([data-sport-game-card])") : !!(document.querySelector("[data-tab]")?.closest("[data-loaded]") ?? (/^\/show/.test(location.pathname) ? null : document.querySelector("[data-loaded], main:not(:has([aria-busy]))")));
        return (up && (game ?? document.querySelector("main") ?? document.querySelector("[data-loaded]"))?.innerText) || "";
      })
      .catch(() => "");
  /** The kept reads the page shows and hasn't asked for again since it opened. (Home and a game's page have no <main>.) */
  await page.addInitScript(() => {
    window.__opened = Date.now();
  });
  const notAsked = () =>
    page.evaluate(() => {
      let f = document.querySelector("main, [data-loaded], [data-game-page], [data-matchup-screen]");
      f = f[Object.keys(f).find((k) => k.startsWith("__reactFiber"))];
      while (f && !f.memoizedProps?.client?.getQueryCache) f = f.return;
      return f.memoizedProps.client.getQueryCache().getAll().filter((q) => q.queryKey[0] === "new-design" && q.queryKey.length > 2 && q.getObserversCount() > 0 && !q.isDisabled() && q.state.dataUpdatedAt && q.state.dataUpdatedAt < window.__opened).map((q) => String(q.queryKey[1]));
    });
  /** Go there and say when the tab's own content was first on screen, and its words then. */
  const go = async (at, until = 20000) => {
    const t0 = Date.now();
    await page.goto(`${BASE}${at}`, { waitUntil: "commit" });
    for (;;) {
      const w = await words();
      if (w.trim().length > 20) return { ms: Date.now() - t0, words: w };
      if (Date.now() - t0 > until) return { ms: Infinity, words: "" };
      await rest(30);
    }
  };
  const store = (fn, more) =>
    page.evaluate(
      ([body, x]) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("gys-kept", 1);
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const tx = req.result.transaction(["reads", "groups"], "readwrite");
            const s = tx.objectStore("reads");
            const out = [];
            s.openCursor().onsuccess = (e) => {
              const at = e.target.result;
              if (!at) return;
              const v = new Function("r", "x", body)(at.value, x);
              if (v === "put") at.update(at.value);
              else if (v !== undefined) out.push(v);
              at.continue();
            };
            tx.oncomplete = () => (req.result.close(), resolve(out));
          };
        }),
      [fn, more ?? null]
    );
  const settle = async () => {
    await page.waitForFunction(() => !document.querySelector("[data-updating]"), null, { timeout: 30000 }).catch(() => {});
    await rest(4500);
  };
  const shot = async (name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `${name.replace(/\W+/g, "-")}.png`) });
  };
  const part = async (name, fn) => {
    if (ONLY && !name.includes(ONLY)) return;
    console.log(name);
    slow = 0;
    net = true;
    answers.clear();
    sent.length = 0;
    errors.length = 0;
    await fn();
  };
  const warm = async () => {
    slow = 0;
    net = true;
    for (const [, at] of pages) {
      await go(at);
      await settle();
    }
  };
  const bare = (w) => w.replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
  try {
    await page.goto(`${BASE}/home`);
    await rest(1500);
    await warm();

    await part("size", async () => {
      const rows = await store("return [r.group, r.name, r.json.length, r.until]");
      const mine = rows.filter((r) => r[0] === SEASON);
      const kb = (xs) => Math.round(xs.reduce((t, r) => t + r[2], 0) / 1024);
      console.log(`        ${mine.length} reads, ${kb(mine)} KB for the season (${mine.sort((a, b) => b[2] - a[2]).slice(0, 5).map((r) => `${r[1]} ${Math.round(r[2] / 1024)}`).join(", ")}); ${rows.length} reads, ${kb(rows)} KB in all`);
      say(mine.length > 0, "the season is kept");
    });

    await part("opened from kept", async () => {
      for (const [name, at] of pages) {
        slow = SLOW;
        const got = await go(at);
        await rest(700);
        const line = await page.evaluate(() => !!document.querySelector("[data-updating]"));
        await shot(`kept ${name}`);
        await settle();
        const after = await words();
        const same = bare(got.words) === bare(after);
        say(got.ms < SLOW, `${name}: there at ${got.ms} ms with every read ${SLOW} ms away${same ? ", the same words after" : ""}`);
        if (!same) {
          const [a, b] = [got.words, after].map((w) => w.split("\n").map((l) => l.trim()).filter(Boolean));
          const only = (x, y) => x.filter((l) => !y.includes(l)).slice(0, 8).join(" / ") || "nothing";
          console.log(`        its words changed when the answers landed: gone: ${only(a, b)}; new: ${only(b, a)}`);
        }
        say(line, `${name}: the line of light while it updates`);
        say(!(await page.evaluate(() => !!document.querySelector("[data-updating]"))), `${name}: gone after`);
        // (Home's own reads, kept apart, are asked again after their own minute, as ever, on a sport's pages too: BACKLOG 666.)
        const old = (await notAsked()).filter((n) => !(n in HOME_READS));
        say(!old.length, `${name}: every read it shows asked again${old.length ? `, but ${old.join(", ")}` : ""}`);
        slow = 0;
      }
      say(!errors.length, `no page error${errors.length ? `: ${errors.join(" | ")}` : ""}`);
    });

    await part("no network", async () => {
      net = false;
      const got = await go(pages[0][1]);
      await page.waitForSelector("[data-toast]:visible", { timeout: 6000 }).catch(() => {});
      await rest(500);
      const said = await page.evaluate(() => document.querySelector("[data-toast]")?.innerText ?? "");
      await shot("no network");
      say(got.ms < 3000, `the page is there at ${got.ms} ms`);
      say(/This is from/.test(said) && /Try again/.test(said), `it says: ${said.replace(/\s+/g, " ")}`);
      net = true;
      await page.getByRole("button", { name: "Try again" }).click();
      await rest(500);
      await settle();
      say(!(await page.evaluate(() => !!document.querySelector("[data-updating]"))), "Try again brings it up to date");
    });

    await part("changed since", async () => {
      // The game's own answer comes back without the thing tapped: a stand-in button in the tab that goes as the answer lands.
      slow = SLOW;
      await go(pages[0][1]);
      await rest(300);
      await page.evaluate(() => {
        const b = document.createElement("button");
        b.id = "zt-tap";
        b.style.cssText = "position:fixed;top:300px;left:20px;z-index:200";
        b.textContent = "Pick";
        b.onclick = () => fetch("/api/zt-kept-check", { method: "POST" }).then(() => (window.__said = "sent"), (e) => (window.__said = e.message));
        document.querySelector("main, [data-loaded], [data-game-page], [data-matchup-screen]").append(b);
        // The answer landing takes it away: React Query's own cache, reached through the page, says when.
        let f = document.querySelector("main, [data-loaded], [data-game-page], [data-matchup-screen]");
        f = f[Object.keys(f).find((k) => k.startsWith("__reactFiber"))];
        while (f && !f.memoizedProps?.client?.getQueryCache) f = f.return;
        f.memoizedProps.client.getQueryCache().subscribe((e) => e.type === "updated" && e.action.type === "success" && !e.action.manual && requestAnimationFrame(() => b.remove()));
      });
      await page.waitForSelector("[data-updating]", { timeout: 4000 }).catch(() => {});
      await page.click("#zt-tap");
      await rest(200);
      say(!sent.some((x) => /zt-kept/.test(x)), "the change waits while the page is what was kept");
      await page.waitForFunction(() => window.__said, null, { timeout: 20000 }).catch(() => {});
      const said = await page.evaluate(() => window.__said);
      say(/changed since/.test(said ?? "") && !sent.some((x) => /zt-kept/.test(x)), `then it isn't sent: ${said}`);
      slow = 0;
    });

    const gamesTab = pages.find(([, at]) => /^\/show\/[^/]+\/games$/.test(at));
    if (gamesTab)
      await part("a tap as it lands", async () => {
        for (const push of [false, true]) {
          slow = Math.min(SLOW, 2500);
          await go(gamesTab[1]);
          // As the first answer lands, a block is put in over the row (`push`: what's under the finger moved), or nothing is.
          await page.evaluate((push) => {
            let f = document.querySelector("main, [data-loaded]");
            f = f[Object.keys(f).find((k) => k.startsWith("__reactFiber"))];
            while (f && !f.memoizedProps?.client?.getQueryCache) f = f.return;
            f.memoizedProps.client.getQueryCache().subscribe((e) => {
              if (window.__landed || e.type !== "updated" || e.action.type !== "success" || e.action.manual || e.query.queryKey[1] !== "games") return;
              window.__landed = true;
              if (push) requestAnimationFrame(() => document.querySelector("[data-tab]").prepend(Object.assign(document.createElement("div"), { style: "height:180px" })));
            });
          }, push);
          await page.waitForFunction(() => window.__landed, null, { timeout: 30000, polling: 20 });
          const at = await page.evaluate(() => {
            const row = document.querySelector('[data-start-row="start"]');
            row.scrollIntoView({ block: "center" });
            const r = row.getBoundingClientRect();
            return [r.left + 60, r.top + r.height / 2];
          });
          await page.mouse.click(...at);
          const opened = await page.waitForSelector("[data-gallery]", { timeout: 2500 }).then(() => true, () => false);
          say(opened === !push, push ? "a control pushed under the finger as it lands: the tap does nothing" : "scrolled to and tapped as it lands: it opens");
          slow = 0;
          await settle();
        }
      });

    await part("an old shape", async () => {
      for (const [name, at] of pages) {
        await store("if (r.group !== x) return; if (r.name === 'games') r.json = '{\"games\":[{\"leagueId\":1}]}'; if (r.name === 'episodes') r.json = '{\"nonsense\":true}'; return 'put'", SEASON);
        slow = 1000;
        const got = await go(at);
        await settle();
        const w = await words();
        say(w.length > 100 && !/went wrong|Application error/i.test(await page.evaluate(() => document.body.innerText)), `${name}: drawn from the server (${got.ms} ms), no error screen`);
        slow = 0;
        await settle();
      }
    });

    await part("an episode aired since", async () => {
      await warm();
      await store("if (r.group !== x) return; if (r.name === 'games') r.until = Date.now() - 1000; r.at = Date.now() - 7200000; return 'put'", SEASON);
      slow = SLOW;
      const got = await go(pages[0][1]);
      say(got.ms >= SLOW, `nothing kept of that show is shown (${got.ms} ms)`);
    });

    await part("hidden again", async () => {
      await warm();
      const { rows } = await c.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [USER, SEASON]);
      const was = rows[0]?.seen_through;
      const n = async () => Number((await c.query("SELECT count(*) AS n FROM user_hidden_again WHERE user_id = $1", [USER])).rows[0]?.n ?? 0);
      const before = await n();
      await c.query("UPDATE show_follows SET seen_through = seen_through - 2 WHERE user_id = $1 AND season_id = $2", [USER, SEASON]);
      say((await n()) === before + 1, "a mark moved back counts one");
      try {
        slow = SLOW;
        const got = await go(pages[0][1]);
        say(got.ms >= SLOW, `nothing kept is shown (${got.ms} ms)`);
        await settle();
      } finally {
        await c.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [USER, SEASON, was]);
      }
      say((await n()) === before + 1, "moved on again, it doesn't");
    });

    if (EVENT)
      await part("behind live", async () => {
        const league = "football/zt-scf";
        const cookie = `${mine.name}=${mine.value}`;
        const send = (method, at, body) => fetch(`${BASE}${at}`, { method, headers: { cookie, origin: BASE, "content-type": "application/json", ...(WORLD.headers ?? {}) }, body: JSON.stringify(body) }).then((r) => r.ok || Promise.reject(new Error(`${at} ${r.status}`)));
        // Live, scores showing (nothing shown by hand: a game shown is never behind), and every page kept.
        await send("POST", "/api/sports/places", { game: EVENT, league, place: null });
        await send("DELETE", "/api/sports/shown", { league, event: EVENT });
        await warm();
        const told = new Map();
        for (const [name, at] of pages) (await go(at), await settle(), told.set(name, await words()));
        const wall = Date.now();
        const at = wall - 330 * 60_000;
        await send("POST", "/api/sports/places", { game: EVENT, league, place: { wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, clock: { mode: "synced", at, wall, running: true } });
        try {
          for (const [name, at] of pages) {
            slow = SLOW;
            const got = await go(at);
            await shot(`behind ${name}`);
            await settle();
            const now = await words();
            // (Pages of one season share reads: the second may open from what was kept since you went behind.)
            const lines = (w) => w.split("\n").map((l) => l.trim()).filter(Boolean);
            const says = got.ms < SLOW ? lines(got.words).filter((l) => lines(told.get(name)).includes(l) && !lines(now).includes(l)) : [];
            say(!says.length, `${name}: nothing kept from when you were live is shown once you're behind on it (${got.ms < SLOW ? `${got.ms} ms` : "it waits for the server"})${says.length ? `: ${says.slice(0, 5).join(" / ")}` : ""}`);
            say(now !== told.get(name), `${name}: and it says something else than it did live`);
            slow = 0;
          }
        } finally {
          await send("POST", "/api/sports/places", { game: EVENT, league, place: null });
          await send("POST", "/api/sports/shown", { league, event: EVENT });
        }
      });

    await part("another person", async () => {
      await warm();
      const other = (await c.query("SELECT user_id FROM couch_members WHERE user_id <> $1 AND couch_id IN (SELECT couch_id FROM couch_members WHERE user_id = $1) LIMIT 1", [USER])).rows[0]?.user_id;
      if (!other) return console.log("        nobody else on a couch of theirs");
      await ctx.clearCookies();
      await ctx.addCookies([await cookieFor(other)]);
      slow = SLOW;
      const got = await go(pages[0][1]);
      const left = await store(`if (r.who === x) return 1`, USER);
      say(got.ms >= SLOW && !left.length, `nothing of the first person's is shown (${got.ms} ms) or left`);
    });
  } finally {
    await close();
    await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
  }
  console.log(failed ? `${failed} failed` : "all good");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
