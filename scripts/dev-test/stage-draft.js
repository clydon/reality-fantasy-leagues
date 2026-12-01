// Dev-only: a game in stages at a stage's draft (the merge's draft, show-games-build.md "What's left"): the stage's league on a
// --live glance world (zt-gb- rows only) put back to before its draft (nobody on a team from it, no blind picks, no lineup for its
// episodes, as StateLogic.unsettle leaves a draft that opens at the stage's start), then the named people locked in through the
// real draft route (started first by --start=<who runs it>, default conor), each with the cast's next `each` castaways still in. Whoever isn't named is left to pick.
//   node scripts/dev-test/glance-world.js --state=stages --episodes=4 --dress=real --live --out=.ui-atlas/glance/world-merge.json
//   BASE=http://localhost:3022 node scripts/dev-test/stage-draft.js --world=.ui-atlas/glance/world-merge.json [--stage=stages~after]
//        [--locked=riley,jordan,sam] [--phase=merged:5] [--start=conor]
// Needs the dev server (BASE) on the same database. Run it again to reset the moment (a lock-in made in the browser is undone).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const W = JSON.parse(fs.readFileSync(path.resolve(opt("world", ".ui-atlas/glance/world-merge.json")), "utf8"));
const STAGE = opt("stage", "stages~after");
const LOCKED = opt("locked", "riley,jordan,sam").split(",").filter(Boolean);
const PHASE = opt("phase", "merged:5"); // the phase the stage starts at and its first episode, confirmed first ("" to skip)
const RUNNER = opt("start", "conor"); // who starts the draft: whoever runs the game (a stage's draft waits for them, as the real one does)
const PASS = "zt-pass-12345";

async function main() {
  const db = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(db)) throw Error("refusing: AUTH_DATABASE_URL isn't a local database");
  const leagueId = W.live?.leagues?.[STAGE];
  if (!leagueId) throw Error(`no ${STAGE} in the world's leagues`);
  const pool = new Pool({ connectionString: db });
  try {
    const row = (await pool.query("SELECT slug, state FROM leagues WHERE id = $1", [leagueId])).rows[0];
    if (!row || !row.slug.startsWith("zt-gb-")) throw Error("refusing: not a zt-gb- league");
    const s = row.state;
    const from = Math.min(...(s.episodes || []).filter((e) => !(e.results && Object.keys(e.results).length)).map((e) => e.number), Infinity);
    for (const c of s.castaways || []) { c.ownerIds = []; c.acquiredVia = null; delete c.formerOwnerId; delete c.departedVia; c.replenishClaimed = false; }
    Object.assign(s, { draftPicksMade: 0, draftLog: [], blindDraft: { lockedPlayerIds: [], revealedAt: null } });
    delete s.draftForceStarted; delete s.draw; delete s.auction;
    for (const ep of s.episodes || []) if (ep.number >= from) { ep.lineups = {}; delete ep.lineupsAt; delete ep.captains; delete ep.lockedIn; }
    await pool.query("DELETE FROM blind_draft_picks WHERE league_id = $1", [leagueId]);
    await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, s]);
    console.log(`[stage-draft] ${STAGE}: its draft reopened (episodes from ${from})`);
  } finally {
    await pool.end();
  }
  const S = W.live.seasonId;
  // Where the stage starts, confirmed on the desk as a person would (the season's own zt rulebook: "Merged starts Ep N"), so the
  // draft can open: as zt_tester, a zt desk admin (db/seed-dev-admin.js), through the desk's real route.
  if (PHASE) {
    const env = { ...process.env, SEED_ADMIN_USERNAME: "zt_tester", SEED_ADMIN_EMAIL: "zt_tester@example.invalid", SEED_ADMIN_PASSWORD: PASS };
    require("child_process").execFileSync("node", ["db/seed-dev-admin.js"], { env, stdio: "ignore" });
    const pool2 = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    const rb = (await pool2.query("SELECT r.id FROM rulebooks r WHERE r.season_id = $1", [S])).rows[0]?.id;
    await pool2.end();
    if (!rb) throw Error("no rulebook on the world's season");
    const [id, ep] = PHASE.split(":");
    const a = await api({ user: "zt_tester", pass: PASS });
    const r = await a.call("POST", `/api/desk/rulebooks/${rb}`, { action: "phase", phaseId: id, episode: Number(ep) });
    console.log(`[stage-draft] ${id} starts Ep ${ep}, on the desk: ${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 160)}`}`);
  }
  const post = (a, body) => a.call("POST", `/api/seasons/${S}/draft`, { leagueId, ...body });
  const said = (r) => `${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 160)}`}`;
  // Each step signed in as its person: the start (whoever runs the game), then each lock-in, two castaways along the cast each time.
  const steps = [{ who: RUNNER, start: true }, ...LOCKED.map((who, i) => ({ who, at: i * 2 }))];
  // Who's still in, as the runner sees it (caught up): someone behind's own view doesn't know who's gone yet, and the lock checks.
  let still = null;
  const draftOf = async (a) => ((await a.call("GET", `/api/seasons/${S}/draft?couch=${W.live.couchId}`)).body.games || []).find((x) => x.leagueId === leagueId);
  for (const st of steps) {
    const a = await api({ user: W.live.users[st.who], pass: PASS });
    if (st.start) {
      console.log(`[stage-draft] ${st.who} started it: ${said(await post(a, { action: "start" }))}`);
      still = ((await draftOf(a))?.cast ?? []).filter((c) => !c.left);
      continue;
    }
    const g = await draftOf(a);
    if (!g) throw Error(`${st.who}: the draft route has no ${STAGE} draft`);
    const ids = Array.from({ length: g.size }, (_, k) => still[(st.at + k) % still.length].id);
    console.log(`[stage-draft] ${st.who} locked in: ${said(await post(a, { action: "lock", playerId: g.you, castawayIds: ids }))}`);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
