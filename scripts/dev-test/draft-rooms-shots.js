// Dev-only: every draft room at every moment, at any number of people (lane 7 part 20: four, eight and twelve), on draft-fixture.js's
// couch: the turn-based draft (its order, the board, Picks, done), the blind draft and the auction (who's in as it fills, then done),
// names out of a hat, a sport's fifteen rounds, a sport's auction (`bids`, lane 7 part 21), and the hub, Tonight and the Games tab beside them. Its moves go through the app's own
// draft route, as alex (who runs them all).
//
//   BASE=http://localhost:3027 node scripts/dev-test/draft-rooms-shots.js --label=before-12 --people=12 [--out=.ui-atlas/stories/draft-rooms]
//        [--width=390 --height=844] [--only=snake,blind,auction,draw,sport,around|bids] [--theme=studio] [--keep]
//        [--league=baseball/mlb] [--nonumbers]   (`bids` only, and on its own: the sport's game is then an auction)
//
// Frames: <out>/<label>/<view>.png (the first phone view) and <view>-whole.png, and words.json (each view's words, any words over
// words, and how far it's wider than the phone). Needs the app at BASE and the local database; zt_dr rows only, taken away after
// (--keep leaves the last world up). The frames are private (.ui-atlas is ignored), never committed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const df = require("./draft-fixture");
const S = require("../../src/lib/game/state-logic.js");
const { fnvUnit } = require("../../src/lib/game/fnv.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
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
    const w = await df.up(pool, { people: N, auction: true, draw: true, sport: has("sport") || has("bids"), league: arg("league", undefined), numbers: !args.includes("--nonumbers"), live: 0 });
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
    if (has("bids") && w.sport) {
      const { leagueId: id, seasonId: s } = w.sport;
      const tap = async (sel, wait = 500) => {
        await p.locator(sel).first().click({ timeout: 8000 });
        await p.waitForTimeout(wait);
      };
      const top = () => p.evaluate(() => window.scrollTo(0, 0));
      // Everyone else's sheets as computer players make them, by the engine on the game as the server stamps it.
      const { stampCastProps } = jiti("../../src/lib/server/cast-props.ts");
      const { stampStats } = jiti("../../src/lib/server/sports/score.ts");
      const { stampCastValues } = jiti("../../src/lib/server/sports/cast-values.ts");
      const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
      await stampStats(st);
      await stampCastProps(st, pool);
      await jiti("../../src/lib/server/sports/position-groups.ts").stampPositionGroups(st, pool);
      await stampCastValues(st, pool);
      const sheets = new Map(st.players.map((x) => [x.id, S.AuctionLogic.wholeSheetFor(st, x.id, (k) => fnvUnit(`${x.name}|${k}`))]));
      await go(room("draft", id, s), "bids-1-empty");
      const bids = p.locator("[data-bid-on]");
      await bids.nth(0).click();
      await p.waitForTimeout(400);
      await shot("bids-2-first");
      await tap("[data-need=RB], [data-need=OF], [data-need=PF], [data-need=LW]");
      await bids.nth(1).click();
      await p.waitForTimeout(200);
      await bids.nth(4).click();
      await p.waitForTimeout(400);
      await shot("bids-3-met");
      await tap("[data-need=All]");
      await shot("bids-4-all");
      await tap("[data-sheet-view=team]");
      await top();
      await shot("bids-5-team");
      await tap("[data-team-sheet] [data-place] button", 1800);
      await shot("bids-6-card");
      await tap("[data-add-backup]", 900);
      await shot("bids-7-backup");
      await bids.nth(1).click();
      await p.waitForTimeout(600);
      await top();
      await shot("bids-8-behind");
      await tap("[data-fill]", 700);
      await top();
      await shot("bids-9-filled");
      await tap("[data-sheet-view=players]");
      await p.locator("[data-draft-search]").fill("bills");
      await p.waitForTimeout(500);
      await top();
      await shot("bids-10-search");
      const g = await read(id, s);
      const others = g.seats.map((x) => x.playerId).filter((x) => x !== g.you);
      const half = Math.floor(others.length / 2);
      const lock = (x) => act(id, { action: "bid", playerId: x, bids: sheets.get(x) }, s);
      for (const x of others.slice(0, half)) await lock(x);
      await tap("[data-sheet-view=team]");
      await tap("[data-lock]", 300);
      await p.locator("[data-unbid]").waitFor({ timeout: 30000 });
      await p.waitForTimeout(500);
      await top();
      await shot("bids-11-in");
      for (const x of others.slice(half)) await lock(x);
      await go(room("draft", id, s), "bids-12-opening");
      for (let i = 0; i < 9; i++) {
        await tap("[data-auction-next]", 350);
        if (i === 0 || i === 3) await shot(`bids-13-beat-${i + 2}`);
      }
      await shot("bids-14-last");
      await tap("[data-auction-teams]", 1200);
      await top();
      await shot("bids-15-teams");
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
