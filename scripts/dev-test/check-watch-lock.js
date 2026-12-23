// Dev-only check: watching an episode in the watch along locks your moves for it (the user, 2026-12-09: "I was watching episode 12
// via watch along. Why aren't my picks locked at this point. They should be"). The lock (watch-along.tsx, the lock's effect) goes
// whenever the episode runs there, not only on a Start after airtime. On night-fixture.js's zt couch (jordan one behind, every game
// live, his Ep 6 moves set), as jordan at --width, through the real routes:
//   --case=soon   Ep 6 airs in under two minutes; Start before it (the clock counts down): at airtime his games lock   [default]
//         live    Ep 6 on air; Start (join the airing): his games lock
//         carry   Ep 6 on air; Start, the lock undone (the toast's minute), the page opened again and Carry on: they lock again
// "Locked" is the games' read: each game that had Ep 6 open says watching 6 (GET /api/seasons/<id>/games).
//
//   BASE=http://localhost:3013 node scripts/dev-test/check-watch-lock.js [--case=soon] [--width=390] [--out=<dir>] [--keep]
//
// It IS new-fixture's zt_nd_ couch: never beside another check on it. Takes the fixture down unless --keep. Local database only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const night = require("./night-fixture");
const NF = require("./new-fixture");
const { open, api, BASE } = require("./browser");

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const CASE = arg("case", "soon");
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-watch-lock"));
const keep = process.argv.includes("--keep");
if (!["soon", "live", "carry"].includes(CASE)) throw new Error("--case: soon, live or carry");
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, label) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let b = null;
  try {
    const ids = await night.up(pool, { phase: "onair", moves: "set", pace: "live" });
    const n = ids.episode;
    const sid = ids.seasonId;
    const mine = new Set(Object.values(ids.leagues));
    const jordan = await api({ user: NF.username("jordan"), pass: NF.PASSWORD });
    const games = async () => ((await jordan.call("GET", `/api/seasons/${sid}/games?couch=${ids.couchId}`)).body.games ?? []).filter((g) => mine.has(g.leagueId));
    const lockedAll = async (want) => {
      const gs = await games();
      return want.every((id) => gs.find((g) => g.leagueId === id)?.watching === n);
    };
    const waitLocked = async (want, ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(2000)) if (await lockedAll(want)) return true;
      return lockedAll(want);
    };

    const open6 = (await games()).filter((g) => g.late?.episode === n).map((g) => g.leagueId);
    check(open6.length > 0, `before: ${open6.length} of jordan's games have Ep ${n} open`);

    let airsAt = null;
    if (CASE === "soon") {
      // Ep 6 airs at the next whole minute at least 100 s off (a season's air time is to the minute; the server's schedule is
      // cached a little, so the wait for it to say so comes first).
      airsAt = Math.ceil((Date.now() + 100_000) / 60_000) * 60_000;
      const mins = (airsAt - Date.now()) / 60_000;
      await pool.query(
        `UPDATE show_seasons
            SET air_time = to_char((now() + make_interval(secs => $2)) AT TIME ZONE air_tz, 'HH24:MI')::time,
                premiere_date = ((now() + make_interval(secs => $2)) AT TIME ZONE air_tz)::date - ($3 - 1) * 7
          WHERE id = $1`,
        // (Five seconds into that minute: a hair short of it, the time to the minute was the one before, and it aired a minute early.)
        [sid, Math.round(mins * 60) + 5, n]
      );
      let closed = false;
      for (const end = Date.now() + 60_000; !closed && Date.now() < end; await sleep(3000)) closed = (await games()).every((g) => g.late?.episode !== n);
      check(closed, `soon: before airtime nothing's open (Ep ${n} airs in ${Math.round((airsAt - Date.now()) / 1000)} s)`);
    }

    b = await open({ user: NF.username("jordan"), pass: NF.PASSWORD, width: W });
    const p = b.page;
    await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${n}`, { waitUntil: "load" });
    const startSel = CASE === "soon" ? '[data-start="soon"]' : '[data-start="join-live"]';
    await p.locator(startSel).first().click({ timeout: 30000 });
    await p.screenshot({ path: path.join(OUT, `${CASE}-started.png`) });

    // The toast comes as it locks: watched for from Start on, with when it came.
    const toastAt = p.getByText(/Locked in for/).first().waitFor({ timeout: 150_000 }).then(() => Date.now(), () => null);
    if (CASE === "soon") {
      let early = null;
      while (Date.now() < airsAt - 3_000) {
        const gs = await games();
        if (gs.some((g) => g.watching === n)) early = gs.map((g) => `${g.name}: watching ${g.watching}`).join(", ");
        if (early) break;
        await sleep(2000);
      }
      check(!early, `soon: nothing locks before it airs${early ? ` (${early})` : ""}`);
      const locked = await waitLocked(open6, Math.max(0, airsAt - Date.now()) + 45_000);
      check(locked, `soon: at airtime, every game that had Ep ${n} open says watching ${n}`);
    } else {
      check(await waitLocked(open6, 20_000), `${CASE}: Start, and every game that had Ep ${n} open says watching ${n}`);
    }
    const shown = await toastAt;
    check(shown != null, `the toast says it locked in${shown && airsAt ? ` (${Math.round((shown - airsAt) / 1000)} s after airtime)` : ""}`);
    await p.screenshot({ path: path.join(OUT, `${CASE}-locked.png`) });

    if (CASE === "carry") {
      const undo = await jordan.call("DELETE", `/api/seasons/${sid}/lock-in`, { episode: n });
      check(undo.status === 200 && !(await lockedAll(open6)), `carry: the lock undone (${undo.status}), Ep ${n} open again`);
      await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${n}`, { waitUntil: "load" });
      const carry = p.locator('[data-start="carry"]');
      const asked = await carry.waitFor({ timeout: 20000 }).then(() => true, () => false);
      if (asked) await carry.click();
      check(await waitLocked(open6, 25_000), `carry: back in (${asked ? "Carry on" : "straight back to the clock"}), and the games lock again`);
      await p.screenshot({ path: path.join(OUT, "carry-again.png") });
    }
    const errs = b.errors.filter((e) => !e.includes("/score-it"));
    check(errs.length === 0, `no page errors${errs.length ? `: ${errs.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    await b?.close().catch(() => {});
    if (!keep) await night.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
