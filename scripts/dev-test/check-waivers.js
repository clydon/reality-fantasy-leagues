// Dev-only test bank: a sport's waiver week end to end (docs/PLAN-waivers-v2.md), as the three people in waivers-fixture.js, against
// the dev server (npm run dev) and its database. API and the hourly job only, no browser. (A show's game has no weeks:
// check-replace.js.)
//
//   node scripts/dev-test/check-waivers.js [--keep]
//
// Brings waivers-fixture.js up at --phase=open --scenarios itself, then checks:
//   Waivers Classic (a window every 3, 1 add/drop)
//   - claims are private: saved claims never appear in league state, and the Waivers page only ever gives
//     you your own (the commissioner sees who has claims in, not what)
//   - the reveal gate: zt_wlate (seen through 2) can't claim or move in free agency until they reveal, and their
//     copy of the league (GhostLogic.viewFor, as the app builds it) shows no moves
//   - the commissioner can claim for someone (a computer player too), Process now, and Undo last waiver
//     run; nobody else can
//   - processing in one waiver order: a contested player goes to whoever's ahead; free agency is instant and
//     within the week's add/drops; undo puts everything back and holds the week
//   Waivers Roster: the hourly job (db/waivers.js, run in this process on the fixture's leagues only, its clock moved), five hours
//     before the week's time, tells Josie to reveal it first and nobody else anything, once; runs it when it comes and tells each of
//     them once, with no names for Josie; an hour later, nothing
//   Waivers Manual (windows opened by hand): Kim opens one, changes it, and turns it off, trimming Sam's claim; after each, what
//     its push would say to whom (waiver-pushes.js sendWindow, dry): everybody but Kim, no names, Josie told to reveal first,
//     nobody when nothing's changed
//   Waivers None: no free agency once it's run
// Pushes go nowhere (the fixture's people have no devices). Prints each check; exits 1 if any fail. Takes the fixture down
// afterwards unless --keep.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const Ways = require("./game-ways");
const { api } = require("./browser");
const fixture = require("./waivers-fixture");
const { runWaivers } = require("../../db/waivers.js");
const WP = require("../../src/lib/server/waiver-pushes.js");

const c = fixture.slugId;
const W = S.WaiverLogic;
const HOUR = 3600e3;
let failed = 0;
function check(label, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok || detail === undefined ? "" : `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})`}`);
  if (!ok) failed++;
}
const week = (state) => W.periods(state).slice(-1)[0];
const owners = (state, name) => (S.getCastaway(state, c(name)) || {}).ownerIds || [];
const pair = (add, drop) => ({ addId: c(add), dropId: c(drop) });
const NAMES = /Rob|Maggie|Kilby|Mike|Lewis|Patt|Ori\b/;
/** A claim (or a move) through its route, then the league as it stands after it: a save answers only that it saved. */
const after = async (r, L) => (r.status === 200 ? { status: 200, body: await Ways.stateOf(L) } : r);
const claim = async (me, L, body) => after(await me.call("PUT", `${L}/waivers/claims`, body), L);
const take = async (me, L, body) => after(await me.call("POST", `${L}/waivers/free-agency`, body), L);

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  try {
    const made = await fixture.up(pool, ["--phase=open", "--scenarios"]);
    const id = (slug) => made.find((m) => m.slug === `zt-wv-${slug}`).leagueId;
    const as = Object.fromEntries(await Promise.all([["kim", "zt_wcomm"], ["sam", "zt_wplayer"], ["josie", "zt_wlate"]].map(async ([k, user]) => [k, await api({ user, pass: fixture.PASSWORD })])));
    const { rows } = await pool.query(`SELECT id, username FROM "user" WHERE username = ANY($1)`, [["zt_wcomm", "zt_wplayer", "zt_wlate"]]);
    const idOf = (username) => rows.find((r) => r.username === username).id;
    const who = { kim: idOf("zt_wcomm"), sam: idOf("zt_wplayer"), josie: idOf("zt_wlate") };
    await claims(as, `/api/leagues/${id("classic")}`);
    // (Josie saw Episode 3 at the end of that, on every game of the season: behind again, for what a push says to somebody who hasn't.)
    await pool.query("UPDATE league_memberships SET results_seen_through = 2 WHERE user_id = $1", [who.josie]);
    await pool.query("UPDATE show_follows SET seen_through = 2 WHERE user_id = $1", [who.josie]);
    await theJob(pool, as, who, `/api/leagues/${id("roster")}`, id("roster"));
    await windows(pool, as, who, `/api/leagues/${id("manual")}`, id("manual"));
    await noFreeAgency(as, `/api/leagues/${id("none")}`);
  } finally {
    if (!process.argv.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} failed` : "\nall passed");
  if (failed) process.exitCode = 1;
}

async function claims({ kim, sam, josie }, L) {
  let r = await Ways.look(sam, L);
  check("the week is open after episode 3, a window with 1 add/drop", r.status === 200 && week(r.body.state)?.phase === "open" && week(r.body.state)?.window === true && week(r.body.state)?.swaps === 1, week(r.body.state));

  // The reveal gate.
  r = await claim(josie, L, { pairs: [pair("Rob", "Lewis")] });
  check("not revealed: claims refused", r.status === 409 && /See the latest results first/.test(r.body.error), r);
  r = await Ways.week(josie, L);
  check("not revealed: your claim is held back", r.status === 200 && r.body.hidden === true && !r.body.pairs.length, r);

  // Pairs, and their privacy.
  const pairs = [pair("Rob", "Kilby"), pair("Maggie", "Kilby")];
  r = await claim(sam, L, { pairs });
  check("Sam saves a claim, and a second choice", r.status === 200 && week(r.body)?.claimsIn.includes("p-sam"), r);
  check("the saved league carries who, not what", r.status === 200 && !JSON.stringify(r.body).includes('"pairs"') && !JSON.stringify(r.body.midSeason).includes("addId"));
  r = await Ways.week(sam, L);
  check("Sam reads it back", JSON.stringify(r.body.pairs) === JSON.stringify(pairs), r.body.pairs);
  r = await claim(sam, L, { pairs: [pair("Rob", "Mike")] });
  check("a pair must drop someone of yours", r.status === 400 && /on your team/.test(r.body.error), r);
  r = await claim(sam, L, { pairs: [pair("Mike", "Kilby")] });
  check("a pair must add a free agent", r.status === 400 && /free agents only/.test(r.body.error), r);
  r = await claim(sam, L, { pairs: ["Rob", "Maggie", "Ori", "Patt"].map((n) => pair(n, "Thien An")) });
  check("up to its add/drops + 2 different adds", r.status === 400 && /up to 3/.test(r.body.error), r);
  r = await Ways.week(kim, L);
  check("the commissioner can't read Sam's claim", r.status === 200 && !r.body.pairs.length, r.body.pairs);
  r = await claim(sam, L, { playerId: "p-josie", pairs: [pair("Rob", "Lewis")] });
  check("a player can't claim for someone else", r.status === 403, r);
  r = await claim(kim, L, { playerId: "p-josie", pairs: [pair("Rob", "Lewis")] });
  check("the commissioner claims for Josie (not held to Josie's reveal)", r.status === 200 && week(r.body).claimsIn.includes("p-josie"), r);
  // The computer players, claimed for so the run is the same every time.
  r = await claim(kim, L, { playerId: "p-andrew", pairs: [pair("Linnea", "Carter")] });
  const r2 = await claim(kim, L, { playerId: "p-dee", pairs: [pair("Aaliyah", "Alexis")] });
  check("and for the computer players", r.status === 200 && r2.status === 200, [r.body, r2.body]);
  r = await take(sam, L, { addId: c("Ori"), dropId: c("Jelly") });
  check("no free agency before waivers process", r.status === 400 && /isn’t open/.test(r.body.error), r);

  // Processing. Order: Kim (no claim), Sam, Andrew, Josie, Dee.
  r = await Ways.runWaivers(sam, L);
  check("only the commissioner can Process now", r.status === 403, r);
  r = await Ways.runWaivers(kim, L);
  const run = r.body && week(r.body)?.run;
  const res = (pid) => (run?.results || []).find((x) => x.playerId === pid) || {};
  check("Process now: the week is in free agency", r.status === 200 && week(r.body).phase === "processed", r);
  check("Sam gets Rob for Kilby", res("p-sam").castawayId === c("Rob") && res("p-sam").droppedCastawayId === c("Kilby"), run);
  check("contested: Josie wanted Rob, Sam was ahead", res("p-josie").outcome === "missed" && res("p-josie").passed[0]?.reason === "ahead" && res("p-josie").passed[0]?.byPlayerId === "p-sam", run);
  check("the computer players' claims went through", owners(r.body, "Linnea").includes("p-andrew") && owners(r.body, "Aaliyah").includes("p-dee"));
  check("rolling order: everyone who moved to the back, in order", JSON.stringify(run?.orderAfter) === JSON.stringify(["p-kim", "p-josie", "p-sam", "p-andrew", "p-dee"]), run?.orderAfter);
  r = await claim(sam, L, { pairs });
  check("claims are closed once processed", r.status === 400 && /closed/.test(r.body.error), r);

  // Free agency.
  r = await take(kim, L, { addId: c("Ori"), dropId: c("Jelly") });
  check("free agency: only one of your own can be dropped", r.status === 400 && /on your team/.test(r.body.error), r);
  r = await take(sam, L, { addId: c("Ori"), dropId: c("Thien An") });
  check("free agency: one add/drop this window, and it's used", r.status === 400 && /used this window’s add\/drops/.test(r.body.error), r);
  r = await take(josie, L, { addId: c("Kilby"), dropId: c("Lewis") });
  check("not revealed: free agency refused too", r.status === 409, r);
  r = await Ways.look(josie, L);
  const v = S.GhostLogic.viewFor(r.body.state, "p-josie", r.body.membership.resultsSeenThrough);
  check("Josie's copy: Sam still has Kilby, no Rob", owners(v, "Kilby").includes("p-sam") && !owners(v, "Rob").length);
  check("Josie's copy: the week shows no claims or results", week(v).hidden === true && week(v).run === null && !week(v).claimsIn.length, week(v));
  r = await Ways.reveal(josie, L, 3);
  r = await take(josie, L, { addId: c("Kilby"), dropId: c("Lewis") });
  check("revealed: Josie takes Kilby (just dropped) in free agency", r.status === 200 && owners(r.body, "Kilby").includes("p-josie"), r);
  r = await take(kim, L, { addId: c("Kilby"), dropId: c("Mike") });
  check("first come: Kilby's gone", r.status === 409 || r.status === 400, r);

  // Undo.
  r = await Ways.undoWaivers(sam, L);
  check("only the commissioner can undo", r.status === 403, r);
  r = await Ways.undoWaivers(kim, L);
  check("undo: Rob is a free agent again, Kilby back with Sam, Lewis with Josie", r.status === 200 && !owners(r.body, "Rob").length && owners(r.body, "Kilby").includes("p-sam") && owners(r.body, "Lewis").includes("p-josie"), r);
  check("undo: claims reopen, held", week(r.body)?.phase === "open" && week(r.body)?.hold === true, week(r.body));
  r = await Ways.week(sam, L);
  check("undo: Sam's claim is still there", JSON.stringify(r.body.pairs) === JSON.stringify(pairs), r.body.pairs);
  r = await Ways.runWaivers(kim, L);
  check("process again after undo", r.status === 200 && owners(r.body, "Rob").includes("p-sam"), r);
}

async function theJob(pool, { sam }, who, L, id) {
  let r = await claim(sam, L, { pairs: [pair("Rob", "Kilby")] });
  const at = Date.parse(week(r.body).processAt);
  const go = async (now) => {
    const lines = [];
    const job = await runWaivers(pool, { now, leagueIds: [id], log: (l) => lines.push(l) });
    return { ...job, lines, to: (name) => lines.find((l) => l.startsWith(`${who[name]} -- `)) || "" };
  };
  let job = await go(at - 5 * HOUR);
  check("the job, five hours before: nothing run; Josie hears to reveal it first, and nobody else is reminded of what's optional", job.steps === 0 && job.reminded === 1 && /waivers close at .* Reveal Ep 3 first to claim$/.test(job.to("josie")) && job.lines.length === 1, job);
  job = await go(at - 4 * HOUR);
  check("four hours before: said once", job.reminded === 0 && !job.lines.length, job);
  job = await go(at + 5 * 60e3);
  const st = (await Ways.look(sam, L)).body.state;
  check("the job, its time come: run on schedule", job.steps >= 1 && week(st).phase === "processed" && week(st).run?.by === "schedule" && owners(st, "Rob").includes("p-sam"), { job, phase: week(st).phase });
  check("Sam hears who Sam got", /you got Rob/.test(job.to("sam")), job.lines);
  check("Josie, who hasn't revealed it, hears it ran and no names", /waivers ran/.test(job.to("josie")) && !NAMES.test(job.to("josie")), job.lines);
  job = await go(at + HOUR);
  check("an hour later, nothing new", job.steps === 0 && job.announced === 0, job);
}

async function windows(pool, { kim, sam }, who, L, id) {
  const state = async () => (await Ways.look(kim, L)).body.state;
  const samPairs = async () => (await Ways.claimOf(L, "p-sam")).length;
  // One change of Kim's through the route, then what its push says, from the same before and after.
  async function change(body) {
    const before = WP.windowSnapshot(await state()), had = await samPairs();
    const r = await Ways.openWindow(kim, L, body);
    if (r.status !== 200) return { r, lines: [], to: () => "" };
    const lines = [], p = week(r.body), trimmed = (await samPairs()) < had ? ["p-sam"] : [];
    await WP.sendWindow(pool, id, r.body, before, p.id, trimmed, { actorUserId: who.kim, dry: true, log: (l) => lines.push(l) });
    return { r, p, lines, trimmed, to: (name) => lines.find((l) => l.startsWith(`(dry) ${who[name]} -- `)) || "" };
  }
  check("by hand: nothing's open till somebody opens one", !week(await state()), week(await state()));
  let r = await claim(sam, L, { pairs: [pair("Rob", "Kilby")] });
  check("so no claims", r.status === 400 && /closed/.test(r.body.error), r);
  r = await Ways.openWindow(sam, L, { swaps: 1 });
  check("only whoever runs it opens one", r.status === 403, r);
  for (const [swaps, says] of [[4, /0 to 3/], ["3", null]]) {
    r = await Ways.openWindow(kim, L, { swaps });
    check(`a window of ${JSON.stringify(swaps)} is refused`, r.status === 400 && (!says || says.test(r.body.error)), r);
  }
  let x = await change({ swaps: 2 });
  check("Kim opens one of 2", x.r.status === 200 && x.p.window && x.p.swaps === 2 && x.p.openedBy === "commissioner", x.p);
  check("Sam hears its line; Josie too, told to reveal first; not Kim, and no names", /Waiver window open: Up to 2 add\/drops/.test(x.to("sam")) && /Reveal Episode 3 first/.test(x.to("josie")) && !x.to("kim") && !x.lines.some((l) => NAMES.test(l)), x.lines);
  x = await change({ swaps: 2 });
  check("the same window again tells nobody", x.r.status === 200 && !x.lines.length, x.lines);
  r = await claim(sam, L, { pairs: [pair("Rob", "Kilby"), pair("Maggie", "Thien An")] });
  check("Sam claims both", r.status === 200 && (await samPairs()) === 2, r);
  x = await change({ swaps: 3 });
  check("a bigger one keeps Sam's claims", x.r.status === 200 && (await samPairs()) === 2 && /Waiver window open: Add\/drop any/.test(x.to("sam")), x.lines);
  // Claim for, one of theirs at a time: Kim sets Sam's without seeing the rest.
  r = await claim(kim, L, { playerId: "p-sam", spot: { dropId: c("Kilby"), addIds: [c("Ori"), c("Rob")] } });
  check("claiming for Sam sets one of them, and shows none", r.status === 200 && !JSON.stringify(r.body).includes('"pairs"'), r.status);
  r = await Ways.week(sam, L);
  check("Sam's are Kim's choices for that one, and the other as it was", JSON.stringify(r.body.pairs.filter((p) => p.dropId === c("Kilby"))) === JSON.stringify([pair("Ori", "Kilby"), pair("Rob", "Kilby")]) && r.body.pairs.some((p) => p.addId === c("Maggie")), r.body.pairs);
  x = await change({ swaps: null });
  check("turned off, the week ends and takes the claims with it", x.r.status === 200 && x.p.phase === "closed" && x.p.turnedOff && !(await samPairs()), x.p);
  check("Sam hears the claims came out; Josie that it's off", /Your claims came out/.test(x.to("sam")) && /Waiver window off/.test(x.to("josie")) && !x.to("kim"), x.lines);
  r = await Ways.openWindow(kim, L, { swaps: null });
  check("nothing to turn off now", r.status === 400 && /no waiver window/.test(r.body.error), r);
  // Opened again for the same episode, everybody's whole team.
  await Ways.openWindow(kim, L, { swaps: 3 });
  await claim(sam, L, { pairs: [pair("Rob", "Kilby"), pair("Maggie", "Thien An"), pair("Ori", "Jelly")] });
  await claim(kim, L, { pairs: [pair("Patt", "Mike"), pair("Linnea", "Eric"), pair("Aaliyah", "Kristin")] });
  // The computer players, claimed for: somebody Sam's ahead for, so they miss and the run is fixed.
  await claim(kim, L, { playerId: "p-andrew", pairs: [pair("Rob", "Carter")] });
  await claim(kim, L, { playerId: "p-dee", pairs: [pair("Rob", "Alexis")] });
  r = await Ways.runWaivers(kim, L);
  check("a whole team each, a round for each of them", ["Rob", "Maggie", "Ori"].every((n) => owners(r.body, n).includes("p-sam")) && ["Patt", "Linnea", "Aaliyah"].every((n) => owners(r.body, n).includes("p-kim")), week(r.body)?.run);
  r = await Ways.openWindow(kim, L, { swaps: 1 });
  check("no changing the window once it's run", r.status === 409, r);
}

async function noFreeAgency({ kim, sam }, L) {
  await claim(sam, L, { pairs: [pair("Rob", "Kilby")] });
  const r = await Ways.runWaivers(kim, L);
  check("no free agency: the week closes as it's run", r.status === 200 && week(r.body).phase !== "open" && owners(r.body, "Rob").includes("p-sam"), week(r.body));
  const x = await take(sam, L, { addId: c("Ori"), dropId: c("Jelly") });
  check("and nobody can be taken after it", x.status === 400, x);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
