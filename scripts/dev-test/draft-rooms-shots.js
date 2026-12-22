// Dev-only: every draft room at every moment, at any number of people (lane 7 part 20: four, eight and twelve), on draft-fixture.js's
// couch: the turn-based draft (its order, the board, Picks, done), the blind draft and the auction (who's in as it fills, then done),
// names out of a hat, a sport's fifteen rounds, and the hub, Tonight and the Games tab beside them. Its moves go through the app's own
// draft route, as alex (who runs them all).
//
//   BASE=http://localhost:3027 node scripts/dev-test/draft-rooms-shots.js --label=before-12 --people=12 [--out=.ui-atlas/stories/draft-rooms]
//        [--width=390 --height=844] [--only=snake,blind,auction,draw,sport,around] [--theme=studio] [--keep]
//
// Frames: <out>/<label>/<view>.png (the first phone view) and <view>-whole.png, and words.json (each view's words, any words over
// words, and how far it's wider than the phone). Needs the app at BASE and the local database; zt_dr rows only, taken away after
// (--keep leaves the last world up). The frames are private (.ui-atlas is ignored), never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const df = require("./draft-fixture");
const { open, api, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const N = Number(arg("people", "12"));
const OUT = path.join(arg("out", path.join(".ui-atlas", "stories", "draft-rooms")), arg("label", `now-${N}`));
const ONLY = arg("only", "snake,blind,auction,draw,sport,around").split(",");
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const has = (k) => ONLY.includes(k);

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  fs.mkdirSync(OUT, { recursive: true });
  const words = {};
  let b = null;
  try {
    const w = await df.up(pool, { people: N, auction: true, draw: true, sport: has("sport"), live: 0 });
    const L = w.leagues;
    if (arg("theme", "")) await pool.query(`INSERT INTO user_settings (user_id, theme) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET theme = $2`, [w.users.alex, arg("theme", "")]);
    const me = await api({ user: df.username("alex"), pass: df.PASSWORD });
    const act = async (leagueId, body, season = w.seasonId) => {
      const r = await me.call("POST", `/api/seasons/${season}/draft`, { leagueId, ...body });
      if (r.status !== 200) console.log(`[rooms] ${body.action}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
      return r;
    };
    const read = async (leagueId, season = w.seasonId) => (await me.call("GET", `/api/seasons/${season}/draft?couch=${w.couchId}`)).body.games?.find((g) => g.leagueId === leagueId);
    b = await open({ user: df.username("alex"), pass: df.PASSWORD, width: W, height: H, motion: "reduce" });
    const p = b.page;
    const shot = async (name) => {
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      await p.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
      const over = (await overlapsIn(p, H).catch(() => [])) ?? [];
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      words[name] = { words: (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 2500), overlaps: over, wide };
      console.log(`[rooms] ${name}${over.length ? ` · ${over.length} over` : ""}${wide > 0 ? ` · ${wide}px too wide` : ""}`);
    };
    const go = async (u, name) => {
      await p.goto(BASE + u, { waitUntil: "load" });
      await p.locator("[data-draft], [data-game-page], [data-top-start], main").first().waitFor({ timeout: 60000 }).catch(() => {});
      await p.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      await p.waitForFunction(() => !document.querySelector("[aria-busy=true], .animate-pulse"), null, { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(900);
      if (name) await shot(name);
    };
    const room = (kind, leagueId, season = w.seasonId) => `/show/${season}/${kind}?game=${leagueId}`;
    const show = `/show/${w.seasonId}`;
    if (has("around")) {
      await go("/", "home-before");
      await go(show, "tonight-before");
      await go(`${show}/games`, "games-before");
    }
    if (has("snake")) {
      await go(room("draft", L.outlast), "snake-wait");
      const gear = p.locator("[data-draft-settings]").first();
      if (await gear.isVisible().catch(() => false)) {
        await gear.click();
        await p.waitForTimeout(900);
        await shot("snake-settings");
      }
      await act(L.outlast, { action: "start" });
      const pick = async () => {
        const g = await read(L.outlast);
        if (!g?.clock) return false;
        return (await act(L.outlast, { action: "pick", castawayId: g.cast.find((c) => !g.owners[c.id]).id, n: g.clock.n })).status === 200;
      };
      await go(room("draft", L.outlast), "snake-live");
      if (has("around")) await go(show, "tonight-live");
      for (let i = 0; i < Math.min(5, N - 2); i++) await pick();
      await go(room("draft", L.outlast), "snake-mid");
      await p.locator("[data-seg=picks]").first().click();
      await p.waitForTimeout(500);
      await shot("snake-picks");
      for (let i = 0; i < 80 && (await pick()); i++);
      await go(room("draft", L.outlast), "snake-done");
    }
    if (has("blind")) {
      await go(room("blind", L.lineup), "blind-wait");
      await act(L.lineup, { action: "start" });
      await go(room("blind", L.lineup), "blind-live");
      const g = await read(L.lineup);
      const others = g.seats.map((s) => s.playerId).filter((x) => x !== g.you);
      const half = Math.ceil(others.length / 2);
      const lock = (id, k) => act(L.lineup, { action: "lock", playerId: id, castawayIds: Array.from({ length: g.size }, (_, i) => g.cast[(k * 3 + i * 5) % g.cast.length].id) });
      for (const [k, id] of others.slice(0, half).entries()) await lock(id, k);
      await go(room("blind", L.lineup), "blind-half");
      await lock(g.you, 9);
      await go(room("blind", L.lineup), "blind-in");
      if (has("around")) await go(show, "tonight-half");
      for (const [k, id] of others.slice(half).entries()) await lock(id, k + 20);
      await go(room("blind", L.lineup), "blind-done");
    }
    if (has("auction")) {
      await go(room("draft", L.auction), "auction-live");
      const g = await read(L.auction);
      const others = g.seats.map((s) => s.playerId).filter((x) => x !== g.you && !g.locked.includes(x));
      const half = Math.floor(others.length / 2);
      // A few castaways everyone wants, so the opening has bids to beat.
      const bid = (id, k) => act(L.auction, { action: "bid", playerId: id, bids: Array.from({ length: g.size + 1 }, (_, i) => ({ castawayId: g.cast[(i * 2 + (k % 3)) % g.cast.length].id, bid: Math.floor(100 / (g.size + 2)) - i + (k % 4) })) });
      for (const [k, id] of others.slice(0, half).entries()) await bid(id, k);
      await bid(g.you, 7);
      await go(room("draft", L.auction), "auction-in");
      for (const [k, id] of others.slice(half).entries()) await bid(id, k + 5);
      await go(room("draft", L.auction), "auction-opening");
      await p.locator("[data-auction-skip]").first().click({ timeout: 4000 }).catch(() => {});
      await p.waitForTimeout(800);
      await shot("auction-done");
    }
    if (has("draw")) {
      await go(`${show}/game/${L.draw}`, "draw-wait");
      await act(L.draw, { action: "start" });
      await go(`${show}/game/${L.draw}`, "draw-done");
    }
    if (has("sport") && w.sport) {
      const { leagueId: id, seasonId: s } = w.sport;
      await go(room("draft", id, s), "sport-wait");
      await act(id, { action: "start" }, s);
      for (let i = 0; i < N + 5; i++) {
        const g = await read(id, s);
        if (!g?.clock) break;
        await act(id, { action: "pick", castawayId: g.cast.find((c) => !g.owners[c.id]).id, n: g.clock.n }, s);
      }
      await go(room("draft", id, s), "sport-mid");
      await p.locator("[data-seg=picks]").first().click({ timeout: 4000 }).catch(() => {});
      await p.waitForTimeout(500);
      await shot("sport-picks");
    }
    fs.writeFileSync(path.join(OUT, "words.json"), JSON.stringify(words, null, 1));
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) await df.down(pool);
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
