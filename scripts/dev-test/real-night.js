// A real game's night, walked round and round on real-game-world.js's couch while it's on: each person's screens at a phone's size every few minutes, one
// of them behind on their own clock, and whether any of theirs says more than they've got to.
//
//   node scripts/dev-test/real-game-world.js up --event=401910172 --league=basketball/nba       the couch and its games, before the start
//   BASE=http://localhost:3045 node scripts/dev-test/real-night.js [--worlds=.ui-atlas/real-game/world.json,...] [--behind=20] [--every=4] [--for=170]
//        [--out=.ui-atlas/real-night] [--once]
//
//   Alex shows sports scores and is live; Sam hides them and starts each from the tip-off once it's --behind minutes old, their clock running; Casey hides them, plays
//   nothing and has no clock. Each round: Home, the league's Schedule and Games, the matchup, each game's page, and the live view (Alex and Sam).
//   FAIL    a page error, an answer of 500 or more; Sam's or Casey's page with the score as it is now on it (ESPN's own summary says what that is, and
//           what it was where Sam is), or, once it's over and Sam isn't there, "Final" beside it
//   SLOW    a page whose reads took more than 5 s
//   A line a round either way, and a picture of every page of the last round and of any that failed (real players' pictures: never committed).
//
// Needs the app at BASE on a local database, with the AI keys, push and the bot blank. Looks and the two starts of a watch along
// only. zt_nd people only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLDS = arg("worlds", ".ui-atlas/real-game/world.json").split(",").map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const BEHIND = Number(arg("behind", "20")) * 60_000;
const EVERY = Number(arg("every", "4")) * 60_000;
const FOR = Number(arg("for", "170")) * 60_000;
const OUT = arg("out", ".ui-atlas/real-night");
fs.mkdirSync(OUT, { recursive: true });
const stamp = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
let bad = 0;
const say = (kind, words) => {
  if (kind === "FAIL") bad++;
  const line = `${stamp()}  ${kind}  ${words}`;
  console.log(line);
  fs.appendFileSync(path.join(OUT, "night.log"), `${line}\n`);
};

/** The game as ESPN has it: whether it's on or over, its score now, and its score at a moment before (its last play by then). */
async function truth(w) {
  for (const host of ["site.api", "site.web.api"]) {
    const r = await fetch(`https://${host}.espn.com/apis/site/v2/sports/${w.league}/summary?event=${w.event}`).catch(() => null);
    if (!r?.ok) continue;
    const j = await r.json();
    const c = j.header.competitions[0];
    const score = (k) => Number(c.competitors.find((x) => x.homeAway === k).score ?? 0);
    const plays = (j.plays ?? []).filter((p) => p.wallclock);
    return {
      state: c.status.type.state,
      detail: c.status.type.shortDetail,
      now: [score("away"), score("home")],
      first: plays[0] ? Date.parse(plays[0].wallclock) : null,
      last: plays.length ? Date.parse(plays[plays.length - 1].wallclock) : null,
      at: (ms) => ((p) => (p ? [p.awayScore, p.homeScore] : [0, 0]))(plays.filter((p) => Date.parse(p.wallclock) <= ms).pop()),
    };
  }
  return null;
}
/** Where a page's words have both of these scores close together, whichever way round (not a team's wins and losses, a chance to win or a time). */
const has = (words, [a, h]) => new RegExp(`(?<![\\d.])(${a}\\D{1,40}${h}|${h}\\D{1,40}${a})(?![\\d.])`).exec(words.replace(/\d+([WL%]|:\d\d)/g, "#"))?.[0] ?? null;

(async () => {
  const people = {};
  for (const who of ["alex", "sam", "casey"]) {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 390, height: 844, motion: "reduce" });
    // Spaced: a built release turns away a run of sign-ins.
    people[who] = { b, errors: [] };
    await new Promise((r) => setTimeout(r, 12_000));
    b.page.on("pageerror", (e) => people[who].errors.push(`error: ${e.message.slice(0, 160)}`));
    b.page.on("response", (r) => r.status() >= 500 && people[who].errors.push(`${r.status()} ${new URL(r.url()).pathname}`));
  }
  const placed = new Map();
  const until = Date.now() + FOR;
  for (let round = 1; ; round++) {
    const began = Date.now();
    const truths = await Promise.all(WORLDS.map(truth));
    let pages = 0;
    const slow = [];
    for (const [who, p] of Object.entries(people)) {
      const page = p.b.page;
      const list = [["home", "/home"]];
      for (const league of new Set(WORLDS.map((w) => w.league))) list.push([`${league.split("/")[1]} schedule`, `/league/${league}/schedule`], [`${league.split("/")[1]} games`, `/league/${league}/games`]);
      for (const w of WORLDS) {
        list.push([`matchup ${w.event}`, `/league/${w.league}/game/${w.event}`, w]);
        if (who !== "casey") {
          for (const [k, g] of Object.entries(w.games ?? {})) list.push([`${k} ${w.event}`, `/show/${g.seasonId}/game/${g.leagueId}`, w]);
          list.push([`live view ${w.event}`, `/league/${w.league}/game/${w.event}?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, w]);
        }
      }
      for (const [name, to, w] of list) {
        pages++;
        const t0 = Date.now();
        let last = t0;
        const seen = () => (last = Date.now());
        page.on("requestfinished", seen);
        await page.goto(BASE + to, { waitUntil: "load", timeout: 60_000 }).catch((e) => p.errors.push(`didn't open: ${e.message.slice(0, 80)}`));
        // As it stays: nothing on it still loading (a live game's red dot pulses too, and isn't), its words the same for a second. (A live page's clock never stands still: ten seconds of that is enough.)
        let was = "";
        let since = Date.now();
        for (const end = Date.now() + 30_000; Date.now() < end; await page.waitForTimeout(250)) {
          const at = await page.evaluate(() => `${[...document.querySelectorAll('[aria-busy="true"], .animate-pulse')].filter((e) => e.offsetHeight > 14).length}|${document.body.innerText.replace(/\d+/g, "")}`).catch(() => "");
          if (at !== was || !at.startsWith("0|")) (was = at), (since = Date.now());
          if (Date.now() - since > 1000 || (at.startsWith("0|") && Date.now() - t0 > 12_000)) break;
        }
        // Into the watch along itself, as each would: Alex at live, Sam from the tip-off, once there's been BEHIND's worth of it to be behind.
        if (name.startsWith("live view")) {
          const t = truths[WORLDS.indexOf(w)];
          const into = page.getByRole("button", { name: who === "alex" ? /^Jump to live/ : /^Watch from tip-off/ }).first();
          if (t?.state === "in" && (who === "alex" || Date.now() - BEHIND > t.first) && (await into.isVisible().catch(() => false))) {
            await into.click();
            if (who === "sam") {
              placed.set(w.event, Date.now() - t.first);
              say("note", `Sam starts ${w.event} from the tip-off, ${Math.round((Date.now() - t.first) / 60_000)} minutes behind`);
            }
            await page.waitForTimeout(6000);
          }
        }
        if (Date.now() - t0 > 40_000) p.errors.push("still loading after 40 s");
        page.off("requestfinished", seen);
        if (last - t0 > 5000) slow.push(`${who} ${name} ${((last - t0) / 1000).toFixed(1)} s`);
        const words = (await page.evaluate(() => document.body.innerText).catch(() => "")).replace(/\s*\n+\s*/g, " · ");
        // Begun by an earlier run of this: how far behind their own clock says they are.
        const lag = who === "sam" && name.startsWith("live view") && !placed.has(w.event) ? / · (\d+) min behind/.exec(words) : null;
        if (lag) placed.set(w.event, Number(lag[1]) * 60_000);
        const file = path.join(OUT, `${who}-${name.replace(/[^\w]+/g, "-")}`);
        const wrong = [...p.errors];
        p.errors.length = 0;
        if (who !== "alex")
          for (const [i, w] of WORLDS.entries()) {
            const t = truths[i];
            if (!t || t.state === "pre" || Math.min(...t.now) < 10) continue; // under ten it's a Squares grid's digits
            const place = who === "sam" && placed.has(w.event) ? Date.now() - placed.get(w.event) : null;
            const theirs = place ? t.at(place) : null;
            // A little of the last minute either side: the score moves as the page is read.
            if (has(words, t.now) && !(theirs && t.now.join() === theirs.join())) wrong.push(`the score as it is now (${w.event}) is on ${who}'s page: "${has(words, t.now)}"`);
            if (t.state === "post" && place && t.last && place < t.last && new RegExp(`Final[^·]*·?[^·]{0,30}${t.now[0]}`).test(words)) wrong.push(`${w.event} is said to be over, and Sam isn't there`);
          }
        for (const x of wrong) say("FAIL", `${who}, ${name}: ${x}`);
        fs.writeFileSync(`${file}.txt`, words);
        await page.screenshot({ path: `${file}.png` }).catch(() => {});
        if (wrong.length) await page.screenshot({ path: `${file}-round${round}-WRONG.png` }).catch(() => {});
      }
    }
    if (slow.length) say("SLOW", slow.join(", "));
    say("round", `${round}: ${pages} pages; ${WORLDS.map((w, i) => `${w.event} ${truths[i]?.detail ?? "ESPN silent"} ${truths[i]?.now.join("-") ?? ""}`).join(", ")}${bad ? `; ${bad} wrong so far` : ""}`);
    if (process.argv.includes("--once") || Date.now() > until) break;
    await new Promise((r) => setTimeout(r, Math.max(0, EVERY - (Date.now() - began))));
  }
  for (const p of Object.values(people)) await p.b.close().catch(() => {});
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
