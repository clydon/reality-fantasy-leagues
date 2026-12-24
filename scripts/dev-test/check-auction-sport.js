// Dev-only check of a sport's auction (lane 7 part 21; new/show/auction-sport.tsx, lib/game/auction-team.js): alex makes a whole sheet by tapping
// (a price on a player, the place above it ticking, a backup behind one, the rest filled, a bid moved and taken back with Undo), locks in,
// changes it, locks in again; everyone else's sheets are computer players' and go through the app's route; then the opening and the teams.
// Checks as it goes: what's left is the budget less the highest bid at each place, whatever the page says; nobody's bids are on the read
// before it opens; and every team is full, has someone for every place in its lineup and cost no more than there was.
//
//   BASE=http://localhost:3027 node scripts/dev-test/check-auction-sport.js [--people=4] [--league=basketball/nba] [--nonumbers] [--keep]
//
// Makes and takes away its own world (draft-fixture.js up --sport --auction); needs the app at BASE and the local database. zt_dr people only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const df = require("./draft-fixture");
const { open, api, BASE } = require("./browser");
const S = require("../../src/lib/game/state-logic.js");
const T = require("../../src/lib/game/auction-team.js");
const { fnvUnit } = require("../../src/lib/game/fnv.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
let failed = 0;
const ok = (yes, say) => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${say}`);
};

/** A league's state as the server stamps it for a write: who can start where, and what everyone's worth. */
async function stamped(pool, id) {
  const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
  await jiti("../../src/lib/server/sports/score.ts").stampStats(st);
  await jiti("../../src/lib/server/cast-props.ts").stampCastProps(st, pool);
  await jiti("../../src/lib/server/sports/position-groups.ts").stampPositionGroups(st, pool);
  await jiti("../../src/lib/server/sports/cast-values.ts").stampCastValues(st, pool);
  return st;
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let b = null;
  try {
    const w = await df.up(pool, { people: Number(arg("people", "4")), auction: true, sport: true, league: arg("league", undefined), numbers: !args.includes("--nonumbers") });
    const { leagueId: id, seasonId: season } = w.sport;
    const url = `/api/seasons/${season}/draft`;
    const alex = await api({ user: df.username("alex"), pass: df.PASSWORD });
    const read = async () => (await alex.call("GET", url)).body.games.find((g) => g.leagueId === id);
    const st = await stamped(pool, id);
    const size = S.rosterSize(st);
    b = await open({ user: df.username("alex"), pass: df.PASSWORD, width: 390, height: 844, motion: "reduce" });
    const p = b.page;
    const tap = async (sel, ms = 350) => {
      await p.locator(sel).first().click({ timeout: 10000 });
      await p.waitForTimeout(ms);
    };
    const num = (t) => Number(t.replace(/[^\d-]/g, ""));
    const left = async () => num(await p.locator("[data-bid-left]").innerText());
    const kept = () => p.evaluate((k) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((x) => x.startsWith(k)) ?? "") ?? "[]"), `gys.bids.${id}`);
    const adds = async (say) => {
      const rows = await kept();
      const cost = T.costOf(rows);
      ok((await left()) === 200 - cost && cost + Math.max(0, size - T.placesOf(rows).length) <= 200, `${say}: $${await left()} left, and it can all be paid`);
      return rows;
    };

    await p.goto(`${BASE}/show/${season}/draft?game=${id}`);
    await p.locator("[data-bid-on]").first().waitFor({ timeout: 90000 });
    ok((await left()) === 200 && (await p.locator("[data-lock]").count()) === 0, "opens on $200, with nothing to lock in yet");
    ok((await p.locator("[data-need][aria-checked=true]").count()) === 1 && (await p.locator("[data-need=All][aria-checked=true]").count()) === 0, "on the first place that's short");
    const read1 = JSON.stringify(await read());
    ok(!read1.includes('"bid":'), "nobody's bids are on the read");

    const firstPlace = await p.locator("[data-need][aria-checked=true]").getAttribute("data-need");
    await tap("[data-bid-on]");
    ok((await p.locator("[data-yours=bid]").count()) === 1 && (await p.locator(`[data-need="${firstPlace}"][data-met]`).count()) === 1, `one tap bids, and ${firstPlace} is met`);
    await adds("one bid");
    // His own card adds the one behind him.
    await tap("[data-yours=bid]", 900);
    await tap("[data-add-backup]", 700);
    await tap("[data-bid-on][aria-pressed=false]", 700);
    let rows = await adds("a backup behind him");
    ok(rows.length === 2 && rows[0].place === rows[1].place && rows[1].bid <= rows[0].bid, `at the same place, for less ($${rows[0].bid} and $${rows[1].bid})`);
    ok((await p.locator("[data-team-sheet] [data-backup]").count()) === 1, "and Your team says whose");

    await tap("[data-fill]", 700);
    rows = await adds("Fill the rest");
    ok(T.placesOf(rows).length === size && (await left()) === 0, `every one of the ${size} places has a bid, and no money's left over`);
    ok((await p.locator("[data-lock]").innerText()).includes("Lock in") && (await p.locator("[data-fill]").count()) === 0, "Lock in is the one thing left to do");
    const who = await p.locator("[data-team-sheet] [data-bid-down]:not([disabled])").first().getAttribute("data-bid-down");
    await tap(`[data-bid-down="${who}"]`);
    ok((await left()) > 0, `${who} down a step frees the money`);
    await tap(`[data-bid-up="${who}"]`);
    await adds(`${who} up again`);
    await tap("[data-team-sheet] [data-bid] button", 900);
    await tap("[data-sheet-pick=out]", 1100);
    const after = await adds("the first taken back");
    const behind = rows.filter((r) => r.place === rows[0].place).length > 1;
    ok(T.placesOf(after).length === (behind ? size : size - 1), behind ? "whoever was behind him takes his place" : "his place is empty again");
    await p.locator("button", { hasText: "Undo" }).first().click();
    await p.waitForTimeout(400);
    ok((await kept()).length === rows.length, "Undo puts him back");
    await p.reload();
    await p.locator("[data-bid-left]").waitFor({ timeout: 60000 });
    await p.waitForTimeout(1500);
    ok((await kept()).length === rows.length, "a reload keeps the bids");
    await p.locator("[data-lock]").click();
    await p.locator("[data-unbid]").waitFor({ timeout: 30000 });
    ok((await p.locator("[data-team-sheet] [data-place]").count()) === size, "in: the team, read only");
    // (Change comes up where Lock in was: a second tap in the same place within half a second is a double one, and does nothing.)
    await p.waitForTimeout(700);
    await tap("[data-unbid]", 700);
    ok((await kept()).length === rows.length, "Change brings them back as they were");
    await p.locator("[data-lock]").click();
    await p.locator("[data-unbid]").waitFor({ timeout: 30000 });

    const g = await read();
    for (const seat of g.seats.filter((x) => !x.you)) {
      const name = st.players.find((x) => x.id === seat.playerId).name;
      const bids = S.AuctionLogic.wholeSheetFor(st, seat.playerId, (k) => fnvUnit(`${name}|${k}`));
      const r = await alex.call("POST", url, { leagueId: id, action: "bid", playerId: seat.playerId, bids });
      if (r.status !== 200) ok(false, `${name}'s bids: ${r.status} ${JSON.stringify(r.body).slice(0, 140)}`);
    }
    await p.goto(`${BASE}/show/${season}/draft?game=${id}`);
    await p.locator("[data-auction-opening]").waitFor({ timeout: 60000 });
    let beats = 0;
    while ((await p.locator("[data-auction-teams]").count()) === 0 && beats < 20) {
      await tap("[data-auction-next]", 120);
      beats++;
    }
    ok(beats + 1 <= 10, `the dearest are told one at a time, ${beats + 1} of them`);
    await tap("[data-auction-teams]", 900);
    ok((await p.locator("[data-blind-reveal]").count()) === 1, "then the teams");
    const end = await stamped(pool, id);
    const slots = S.SlotLogic.expanded(end).length;
    const teams = end.players.map((x) => ({ name: x.name, ids: S.Core.ownedCastawayIds(end, x.id), spent: end.auction.spent[x.id] }));
    ok(teams.every((t) => t.ids.length === size), `everyone has ${size}`);
    ok(teams.every((t) => S.SlotLogic.match(end, t.ids).size === slots), `and someone for each of the lineup's ${slots} places`);
    ok(teams.every((t) => t.spent <= 200), `for no more than $200 (${teams.map((t) => `${t.name} $${t.spent}`).join(", ")})`);
    console.log(failed ? `\n${failed} FAILED` : "\nall pass");
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) await df.down(pool);
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
