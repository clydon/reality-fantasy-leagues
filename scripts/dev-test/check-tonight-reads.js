// Dev-only check: Tonight asks for nothing it doesn't show (the third review, 2026-12-18, finding 5). Tonight's Whole read the chat's
// badge keyed on the episode after your mark (Home's guess, while you're behind), the frame and the up-next card on the episode whose
// results wait: where the two differ, Tonight waited on a read nothing used. On night-fixture.js's world at --phase (aired by default:
// Ep 6 aired, its results not in, jordan through 5, so the guess is 6 and nothing waits), a fresh load of Tonight: every chat-badge
// read (/chat/unread, alone or in a screen's call) is keyed on the episode whose results wait, or on none. Brings the world up and
// takes it down. It IS new-fixture's zt_nd_ couch: never run it beside another check on it. Local database only.
//
//   npx next dev -p 3026   (BASE from .env.local)
//   node scripts/dev-test/check-tonight-reads.js [--phase=aired] [--width=390]
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const night = require("./night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-tonight-reads runs against a local database only");
const flag = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const PHASE = flag("phase") || "aired";
const WIDTH = Number(flag("width") || 390);

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  let b = null;
  try {
    const w = await night.up(pool, { phase: PHASE });
    b = await open({ user: fixture.username(w.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
    // Each read the page makes, a screen's call opened into its parts.
    const reads = [];
    b.page.on("request", (r) => {
      const u = new URL(r.url());
      for (const p of u.pathname === "/api/screen" ? u.searchParams.getAll("p") : [u.pathname + u.search]) reads.push(p);
    });
    await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
    await b.page.locator('[data-tab="tonight"]').first().waitFor({ timeout: 60000 });
    await b.page.waitForTimeout(4000);
    const episodes = await b.page.evaluate(async (sid) => (await fetch(`/api/seasons/${sid}/episodes`)).json().catch(() => null), w.seasonId);
    const waiting = episodes?.reveal?.episode ?? null;
    const badges = reads.filter((p) => /\/chat\/unread\b/.test(p)).map((p) => new URL(p, b.BASE).searchParams.get("reveal"));
    check(badges.length > 0, "Tonight reads the chat's badge", reads.length);
    check(badges.every((k) => (k == null ? null : Number(k)) === waiting), `every badge read is keyed on the episode whose results wait (${waiting ?? "none"})`, badges);
  } finally {
    if (b) await b.close();
    await night.down(pool);
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
