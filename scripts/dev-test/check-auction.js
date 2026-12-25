// Dev-only check of the auction (lane 7 part 15; new/show/draft.tsx AuctionRoom, auction-opening.tsx): a whole one played by four people.
// alex goes from Home's "Place your bids" to the room and bids by tapping (a face, Bid $25, up and down by $5 and $1, a backup, one taken out
// and put back with Undo, short of a team with its ask), locks in, changes it, locks in again; riley's sheet is the fixture's, jordan's
// goes through the app's route, and sam's, who's away, is placed by alex in the room (two only, so two places go to whoever's left): the last
// one opens it; then every beat of
// the opening, and the teams. Checks as it goes: what's left never goes under $0 or over the budget, nobody's bids are on the read before it
// opens, the bids that open are the bids that were made, and every team is full.
//
// Needs the draft world with its auction and the app at BASE:
//   node scripts/dev-test/game-types-world.js up --state=draft --real --auction
//   BASE=http://localhost:3027 node scripts/dev-test/check-auction.js [--out=.ui-atlas/stories/game-types/auction] [--height=844] [--motion=reduce]
// zt people only (zt_dr_); frames are private, never committed. One run a world (it settles the auction).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));
const OUT = arg("out", path.join(".ui-atlas", "stories", "game-types", "auction"));
const PASS = "zt-pass-12345";

let failed = 0;
const ok = (yes, say) => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${say}`);
};

(async () => {
  const id = WORLD.draft?.leagues?.auction;
  if (!id) throw new Error("game-types-world.js up --state=draft --auction first");
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const season = WORLD.draft.seasonId;
  const url = `/api/seasons/${season}/draft`;
  const state = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
  const b = await open({ user: "zt_dr_alex", pass: PASS, width: 390, height: Number(arg("height", "844")), motion: arg("motion", undefined), patient: true }); // (taps wait as a person does: browser.js)
  const p = b.page;
  await p.context().addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    });
  });
  let n = 0;
  const shot = async (name, ms = 700) => {
    await p.waitForTimeout(ms);
    await p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, "0")}-${name}.png`) });
  };
  const left = async () => Number((await p.locator("[data-bid-left]").innerText()).replace(/[^\d-]/g, ""));
  const says = () => p.locator("[data-bid-says]").innerText();
  const price = async (who) => Number((await p.locator(`[data-bid="${who}"] [data-bid-price]`).innerText()).replace(/\D/g, ""));
  const face = (who) => p.locator("[data-tile]", { hasText: who }).first();
  const settled = () => p.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  const bid = async (who) => {
    await face(who).click();
    await p.locator("[data-sheet-pick]").waitFor();
    await p.waitForTimeout(450);
    await p.locator("[data-sheet-pick=bid]").click();
    await p.waitForTimeout(450);
  };

  // The room from the game's own address (Home's plate may lead with another game's draft).
  await p.goto(`${BASE}/show/${season}/draft?game=${id}`);
  await p.locator("[data-tile]").first().waitFor({ timeout: 60000 });
  await settled();
  ok((await left()) === 100, "the room opens on $100");
  ok(/Bid on 4, or be given whoever's left/.test(await says()), `no bids says how many, and what happens: "${await says()}"`);
  ok(await p.locator("[data-lock]").isDisabled(), "Lock in is off with no bids");
  await shot("room-empty");

  // Who's on the read before it opens: nobody's bids but your own.
  const alex = await api({ user: "zt_dr_alex", pass: PASS });
  const riley = (await pool.query("SELECT castaway_ids FROM blind_draft_picks WHERE league_id = $1", [id])).rows[0].castaway_ids;
  const before = JSON.stringify((await alex.call("GET", url)).body.games.find((g) => g.leagueId === id));
  ok(!before.includes('"bid":') && /"lots":\[\]/.test(before), "nobody's bids are on alex's read");

  const s = await state();
  const nameOf = (cid) => s.castaways.find((c) => c.id === cid).name;
  const first = (cid) => nameOf(cid).split(" ")[0];
  // Riley's favourites, dearest first: alex goes after two of them and two of their own.
  const hers = [...riley].sort((x, y) => y.bid - x.bid);
  const free = s.castaways.map((c) => c.id).filter((c) => !hers.some((h) => h.castawayId === c));
  const [A, B, C, D, E] = [first(hers[0].castawayId), first(hers[2].castawayId), first(free[0]), first(free[1]), first(free[2])];

  await face(A).click();
  await p.locator("[data-sheet-pick]").waitFor();
  await shot("face-sheet", 1500);
  await p.locator("[data-sheet-pick=bid]").click();
  await p.waitForTimeout(500);
  ok((await price(A)) === 25 && (await left()) === 75, `the first bid arrives at $25, $${await left()} left`);
  await bid(B);
  await shot("two-bids");
  await p.locator("[data-lock=short]").click();
  await p.locator("[data-lock-ask]").waitFor();
  await shot("short-ask");
  await p.locator("[data-lock-ask] button", { hasText: "Keep bidding" }).click();
  await p.waitForTimeout(400);
  await bid(C);
  await bid(D);
  ok((await left()) === 0, "four untouched bids spend it all");
  ok(await p.locator(`[data-bid-up="${A}"]`).isDisabled(), "nothing can be raised with $0 left");
  ok(/not in yet · lower one to raise another/i.test(await says()), `and it says why: "${await says()}"`);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("four-bids");
  // Two down by $5 a tap, two up: what's left follows.
  for (let i = 0; i < 2; i++) await p.locator(`[data-bid-down="${C}"]`).click();
  await p.locator(`[data-bid-down="${D}"]`).click();
  ok((await left()) === 15 && /goes unused/.test(await says()), `three taps down leave $15 (${await left()}), which it says goes unused`);
  for (let i = 0; i < 3; i++) await p.locator(`[data-bid-up="${A}"]`).click();
  ok((await price(A)) === 40 && (await left()) === 0, `and up again: ${A} at $${await price(A)}`);
  await p.locator("[data-bid-step='1']").click();
  await p.locator(`[data-bid-down="${B}"]`).click();
  ok((await price(B)) === 24, "$1 a tap");
  await p.locator(`[data-bid-up="${B}"]`).click();
  await p.locator("[data-bid-step='5']").click();
  await bid(E);
  ok((await price(E)) === 14 && (await left()) === 0 && (await p.locator(`[data-bid="${E}"][data-backup]`).count()) === 1, `a fifth is a backup just under the lowest, and costs nothing ($${await price(E)})`);
  // By the prices, not who was tapped first: the lowest of the five is the backup, whoever it is.
  for (let i = 0; i < 3; i++) await p.locator(`[data-bid-down="${C}"]`).click();
  ok((await p.locator(`[data-bid="${C}"][data-backup]`).count()) === 1 && (await p.locator(`[data-bid="${E}"][data-backup]`).count()) === 0, "lower one of the four under it and that one's the backup");
  for (let i = 0; i < 3; i++) await p.locator(`[data-bid-up="${C}"]`).click();
  for (let i = 0; i < 3; i++) await p.locator(`[data-bid-down="${E}"]`).click();
  ok((await price(E)) === 1, "quick taps down stop at $1");
  await p.waitForTimeout(600);
  await p.locator(`[data-bid-down="${E}"]`).click();
  await p.waitForTimeout(300);
  ok((await p.locator(`[data-bid="${E}"]`).count()) === 0, "down at $1 takes them out");
  // (Its Undo takes no tap while it's still rising: ui/toast.tsx UNDO_GUARD_MS.)
  await p.waitForTimeout(900);
  await p.locator("button", { hasText: "Undo" }).first().click();
  await p.waitForTimeout(300);
  ok((await price(E)) === 1, "Undo puts them back");
  // From their card, too: the price can be changed there.
  await face(E).click();
  await p.locator("[data-sheet-pick=out]").waitFor();
  for (let i = 0; i < 2; i++) await p.locator(`[data-draft-sheet-foot] [data-bid-up="${E}"]`).click();
  await shot("card-with-bid", 900);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(500);
  ok((await price(E)) === 10, `the card changes the bid ($${await price(E)})`);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("ready", 3200);
  // Kept over a reload.
  await p.reload();
  await p.locator("[data-bid]").first().waitFor({ timeout: 60000 });
  ok((await p.locator("[data-bid]").count()) === 5, "a reload keeps the bids");
  await settled();
  await p.evaluate(() => window.scrollTo(0, 320));
  await shot("wall-with-bids");
  await p.locator("[data-lock]").click();
  await p.locator("[data-unbid]").waitFor({ timeout: 20000 });
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("in", 3000);
  await p.locator("[data-unbid]").click();
  await p.locator("[data-lock]").waitFor({ timeout: 20000 });
  ok((await price(A)) === 40 && (await p.locator("[data-bid]").count()) === 5, "Change brings the bids back as they were");
  ok((await state()).auction.lockedPlayerIds.length === 2, "and the ones that were in stay in meanwhile");
  await shot("changing");
  await p.locator("[data-bid-keep]").click();
  await p.locator("[data-unbid]").waitFor({ timeout: 5000 });
  await p.locator("[data-unbid]").click();
  await p.locator("[data-lock]").click();
  await p.locator("[data-unbid]").waitFor({ timeout: 20000 });

  // What Home, the Games row and the game's page say while it waits.
  await p.goto(`${BASE}/`);
  await p.locator("[data-says]").first().waitFor({ timeout: 60000 });
  await settled();
  await shot("home-waiting", 1500);
  await p.goto(`${BASE}/show/${season}/game/${id}`);
  await p.locator("[data-auction-tab]").waitFor({ timeout: 60000 });
  await settled();
  await shot("page-waiting", 1200);

  // jordan goes after riley's first two and alex's.
  const cid = (who) => s.castaways.find((c) => c.name.startsWith(`${who} `)).id;
  const others = {
    jordan: [[hers[0].castawayId, 36], [hers[1].castawayId, 29], [cid(C), 15], [free[3], 14], [free[4], 5]],
  };
  await p.goto(`${BASE}/show/${season}/draft?game=${id}`);
  await p.locator("[data-unbid]").waitFor({ timeout: 60000 });
  const made = { [s.players.find((x) => x.name === "Riley").id]: riley };
  for (const [who, list] of Object.entries(others)) {
    const me = await api({ user: `zt_dr_${who}`, pass: PASS });
    const pid = s.players.find((x) => x.name.toLowerCase() === who).id;
    made[pid] = list.map(([castawayId, n]) => ({ castawayId, bid: n }));
    const r = await me.call("POST", url, { leagueId: id, action: "bid", playerId: pid, bids: made[pid] });
    ok(r.status === 200, `${who}'s ${list.length} bids go in (${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 140)}`})`);
  }
  // sam's away: alex, who runs it, places two bids for them in the room, never seeing a bid of theirs; the last sheet in opens it.
  const sam = s.players.find((x) => x.name === "Sam").id;
  await p.locator(`[data-bid-for="${sam}"]`).click();
  await p.waitForTimeout(400);
  ok((await p.locator("[data-bid]").count()) === 0 && (await left()) === 100, "someone else's sheet starts empty");
  await bid(D);
  const J = first(hers[1].castawayId);
  await bid(J);
  for (let i = 0; i < 4; i++) await p.locator(`[data-bid-up="${D}"]`).click();
  await p.locator(`[data-bid-down="${J}"]`).click();
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("for-sam");
  made[sam] = [{ castawayId: cid(D), bid: await price(D) }, { castawayId: hers[1].castawayId, bid: await price(J) }];
  ok(made[sam][0].bid === 45 && made[sam][1].bid === 20, `sam's two, from the room (${made[sam].map((x) => x.bid).join(", ")})`);
  await p.locator("[data-lock=short]").click();
  await p.locator("[data-lock-anyway]").waitFor();
  ok(/Sam would be given 2 more/.test(await p.locator("[role=dialog]").last().innerText()), "the ask is about sam");
  await p.locator("[data-lock-anyway]").click();
  await p.locator("[data-auction-opening]").waitFor({ timeout: 30000 });
  const after = await state();
  const each = 4;
  ok(after.players.every((x) => after.castaways.filter((c) => c.ownerIds.includes(x.id)).length === each), "every team is full");
  ok(Object.entries(made).every(([pid, list]) => list.every((r) => (after.auction.bids[r.castawayId] ?? []).some(([q, n]) => q === pid && n === r.bid))), "the bids that open are the bids that were made");
  ok(Object.values(after.auction.spent).every((x) => x <= 100), `nobody overspent (${Object.values(after.auction.spent).join(", ")})`);
  // Whoever nobody else bid on for $1, and the places filled, are one beat together.
  const alone = (e) => e.filled || (e.price === 1 && after.auction.bids[e.castawayId].length === 1);
  const beats = after.draftLog.filter((e) => !alone(e)).length + (after.draftLog.some(alone) ? 1 : 0);
  ok((await p.locator("[data-auction-hint='']").count()) === 1, "it says to tap");
  for (let i = 1; i <= beats; i++) {
    await p.locator(`[data-auction-opening="${i}"]`).waitFor({ timeout: 5000 });
    if (i <= 5 || i >= beats - 1) await shot(`open-${i}`, 1700);
    if (i === 2) {
      await p.locator("[data-auction-back]").click();
      await p.locator('[data-auction-opening="1"]').waitFor({ timeout: 3000 });
      await p.locator("[data-auction-next]").click();
      await p.waitForTimeout(200);
    }
    // Clear of the left edge, which goes back.
    if (i < beats) await p.mouse.click(300, 500);
    else await p.locator("[data-auction-teams]").click();
  }
  await p.locator("[data-blind-reveal]").waitFor({ timeout: 5000 });
  await shot("teams", 1200);
  await p.reload();
  await p.locator("[data-blind-reveal]").waitFor({ timeout: 60000 });
  ok((await p.locator("[data-auction-opening]").count()) === 0, "a second visit opens on the teams");
  await p.locator(`[data-auction-face="${A}"]`).click();
  await p.locator("[data-auction-opening]").waitFor({ timeout: 3000 });
  ok((await p.locator("[data-auction-opening]").innerText()).toLowerCase().includes(A.toLowerCase()), "a face on the teams opens its own bids");
  await p.locator("[data-auction-skip]").click();
  await p.locator("[data-auction-again]").click();
  await p.locator('[data-auction-opening="1"]').waitFor({ timeout: 3000 });
  await p.locator("[data-auction-skip]").click();
  await p.locator("[data-blind-reveal]").waitFor({ timeout: 3000 });
  ok(true, "Watch it again, and Skip");
  await b.close();
  await pool.end();
  console.log(failed ? `${failed} FAILED` : "all pass");
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
