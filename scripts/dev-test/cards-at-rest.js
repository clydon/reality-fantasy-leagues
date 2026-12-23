// A card on a sport's season at rest is kept a week, not six hours (cards.ts heldFor): does anything it says change by the clock in that week, or in the
// weeks after? Every seat's card on every such season of a copy, every screen's part of it, made at one moment and at another, and compared whole.
//
//   node scripts/dev-test/cards-at-rest.js make --db=restore_<name> --out=<file> [--days=6.5]     made as of --days from now (0: now)
//        --running: the games not at rest instead, which do change: what shows the comparison can fail
//   node scripts/dev-test/cards-at-rest.js compare --a=<file> --b=<file>                          exits 1 if any says something else
//   node scripts/dev-test/cards-at-rest.js kept --db=restore_<name>                               how long the cards and marks kept there have left
//
// Nothing is settled or kept (cards.ts Reading's readOnly). A restore_ copy on this machine only, with pushes, the AI keys and outside services blank;
// prints game ids, seats and paths alone.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const fs = require("fs");
const [cmd] = process.argv.slice(2);
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DAY = 86_400_000;
const SCREENS = ["home", "hub", "sports", "games", "episodes"];

function copyUrl() {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  const db = opt("db", "");
  if (!/^restore_\w+$/.test(db) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
  url.pathname = `/${db}`;
  return url.toString();
}

async function make() {
  // The whole process's clock moved on, before the app's own code is read: whatever asks the time, in it or in the engine, is told the later one.
  const by = Number(opt("days", "0")) * DAY;
  const Real = Date;
  if (by) {
    const Later = class extends Real {
      constructor(...a) {
        if (a.length) super(...a);
        else super(Real.now() + by);
      }
      static now() {
        return Real.now() + by;
      }
    };
    globalThis.Date = Later;
  }
  process.env.AUTH_DATABASE_URL = copyUrl();
  for (const k of ["VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "..", "..", "db", "after-now.js") } });
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { cardsFor, ALL, seasonClocks, atRest, heldFor } = jiti("../../src/lib/server/cards.ts");
  const S = require("../../src/lib/game/state-logic.js");
  const { inRequest } = jiti("../../src/lib/server/request-once.ts");
  const { rows } = await pool.query(
    `SELECT l.id, l.state, ss.id AS season, s.kind, COALESCE((SELECT array_agg(m.player_id) FROM league_memberships m WHERE m.league_id = l.id AND m.player_id IS NOT NULL), '{}') AS seats
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.deleted_at IS NULL AND s.kind = 'sport' ORDER BY l.id`
  );
  // At rest today, whatever the clock says here: the same games in both files.
  const today = Real.now();
  const clocks = await seasonClocks([...new Set(rows.map((r) => r.season))], pool, new Real(today));
  const resting = rows.filter((r) => {
    if (process.argv.includes("--running")) return heldFor(atRest(clocks.get(r.season), S.endEpisode(r.state)), today) < DAY;
    return heldFor(atRest(clocks.get(r.season), S.endEpisode(r.state)), today) > DAY;
  });
  const out = {};
  for (const g of resting)
    for (const seat of ["", ...g.seats])
      for (const screen of SCREENS) {
        const got = await inRequest(() => cardsFor([{ leagueId: g.id, seat, markOf: () => ALL, remake: true }], { readOnly: true }, screen)).catch((e) => ({ error: String(e.message) }));
        const x = got.error ? got : got.get(`${g.id}|${seat}`);
        out[`${g.id}|${seat || "-"}|${screen}`] = x?.error ? { error: x.error } : { list: x?.list ?? null, view: x?.view ?? null };
      }
  fs.writeFileSync(opt("out"), JSON.stringify(out));
  console.log(`${resting.length} of ${rows.length} sports games at rest, ${Object.keys(out).length} cards made as of ${new Date().toISOString().slice(0, 16)}`);
  await pool.end();
}

function compare() {
  const [a, b] = ["a", "b"].map((k) => JSON.parse(fs.readFileSync(opt(k), "utf8")));
  const paths = new Map();
  const walk = (x, y, at, key) => {
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${at}.${/^\d+$|-/.test(k) ? "*" : k}`, key);
    else paths.set(at, [...(paths.get(at) ?? []), key]);
  };
  const parsed = (v) => (typeof v === "string" ? JSON.parse(v) : v);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk({ ...a[k], view: parsed(a[k]?.view) }, { ...b[k], view: parsed(b[k]?.view) }, "", k);
  for (const [p, keys] of paths) console.log(`${p}: ${keys.length} cards, such as ${keys[0]}`);
  console.log(`${Object.keys(a).length} cards, ${paths.size} places that say something else`);
  process.exit(paths.size ? 1 : 0);
}

async function kept() {
  const { Client } = require("pg");
  const c = new Client({ connectionString: copyUrl() });
  await c.connect();
  for (const t of ["game_cards", "season_marks"])
    console.log(t, (await c.query(`SELECT CASE WHEN next_at IS NULL THEN 'nothing to come' WHEN next_at - made_at > interval '1 day' THEN 'over a day' WHEN next_at - made_at > interval '5.9 hours' THEN 'six hours' ELSE 'less' END AS left, count(*)::int AS n FROM ${t} GROUP BY 1 ORDER BY 1`)).rows.map((r) => `${r.left}: ${r.n}`).join(", "));
  await c.end();
}

const run = { make, compare, kept }[cmd];
if (!run) throw new Error("make, compare or kept");
Promise.resolve(run()).catch((e) => {
  console.error(e);
  process.exit(1);
});
