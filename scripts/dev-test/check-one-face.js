// Dev-only: one card for a face (docs/design-round/one-face.md), by use. Every door a tap on a face has on a made-up couch, one after another: the same
// card comes up, whole name, the same parts in the same order, open on what was tapped; Back closes it and leaves you where you were. Then every
// way of choosing somebody: the i opens their card without picking them, and the button in its foot picks. Then somebody two episodes behind,
// somebody who only watches, an older link to a person's page, and a league's players. tests/one-face.test.js says no other face was missed;
// this says the ones there are work. (Doors inside a game's own sheets: check-drill-doors.js.)
//
//   node scripts/dev-test/new-fixture.js up --art
//   BASE=http://127.0.0.1:3136 node scripts/dev-test/check-one-face.js [--width=390] [--only=doors,choosing,behind,watcher,link,league]
//       [--league=football/nfl] [--shots=.ui-atlas/one-face/walk]
//
// Reads only, but for one pick made and changed back on the zt couch. Needs the built app or a dev server on .env.local's database; `league`
// also needs the league's own numbers (they come from ESPN's public pages, as anybody's would).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", 390));
const ONLY = arg("only", "doors,choosing,behind,watcher,link,league").split(",");
const SHOTS = arg("shots", "");
const LEAGUE = arg("league", "football/nfl");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ORDER = ["games", "nights", "votes", "stats", "story"];

let bad = 0;
const check = (ok, words, more = "") => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok " : "NOT"} ${words}${ok || !more ? "" : `: ${more}`}`);
  return ok;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const one = async (q, v) => (await pool.query(q, v)).rows[0];
  const season = async (slug) => (await one(`SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 ORDER BY ss.season_number DESC LIMIT 1`, [slug]))?.id;
  const game = async (slug) => (await one(`SELECT id FROM leagues WHERE slug = $1`, [slug]))?.id;
  const S = await season("zt-nd-survivor");
  const T = await season("zt-nd-traitors");
  const G = { lineup: await game("zt-nd-lineup"), pool: await game("zt-nd-pool"), outlast: await game("zt-nd-outlast") };
  if (!S || !G.lineup) throw new Error("new-fixture.js isn't up");
  const errors = [];
  const person = async (who) => {
    const o = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: W, height: 844, motion: "reduce", keep: true, patient: true });
    o.page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    return o;
  };

  const tools = (p) => {
    const settle = (ms = 700) => p.waitForTimeout(ms);
    const card = () => p.locator("[data-face-card]").last();
    const sheets = () => p.locator('[role="dialog"]:visible').count();
    let n = 0;
    const shot = async (name) => SHOTS && (await p.screenshot({ path: path.join(SHOTS, `${W}-${String(++n).padStart(2, "0")}-${name}.png`) }));
    const go = async (to, ready) => {
      await p.goto(`${BASE}${to}`, { waitUntil: "domcontentloaded" });
      await p.locator(ready).first().waitFor({ timeout: 45000 });
      await settle(1300);
    };
    /** What's up: whose, its parts, the open night, and whether anything's cut or off the side. */
    const read = async () => {
      await card().waitFor({ timeout: 20000 });
      await settle(900);
      return p.evaluate(() => {
        const el = [...document.querySelectorAll("[data-face-card]")].at(-1);
        const dlg = el.closest('[role="dialog"]');
        const name = dlg.querySelector("[data-face-name]");
        const r = dlg.getBoundingClientRect();
        const wide = [...dlg.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > r.right + 1 && getComputedStyle(x).position !== "absolute" && !x.closest(".overflow-x-auto, [aria-hidden]")).length;
        return {
          name: name.dataset.faceName,
          cut: name.scrollWidth > name.clientWidth + 1,
          parts: [...el.querySelectorAll("[data-part]")].map((x) => x.dataset.part),
          jumps: [...dlg.querySelectorAll("[data-jump]")].map((x) => x.dataset.jump),
          night: el.querySelector("[data-receipt]")?.dataset.receipt ?? null,
          stat: [...el.querySelectorAll("[data-stat] button[aria-expanded=true]")].map((x) => x.closest("[data-stat]").dataset.stat)[0] ?? null,
          foot: dlg.querySelector("[data-choose]")?.innerText ?? null,
          text: dlg.innerText,
          wide,
        };
      });
    };
    const inOrder = (parts) => parts.join() === ORDER.filter((x) => parts.includes(x)).join() && parts.includes("nights") && parts.includes("stats") && parts.includes("story");
    return { settle, card, sheets, shot, go, read, inOrder };
  };

  /** One door: go there, tap, the card, Back. `want`: { name, night, stat } it should be open on. */
  const door = async (p, id, { go, tap, want = {}, skip = "nobody there" }) => {
    const t = tools(p);
    try {
      await go(t);
      const at = await tap();
      if (!at || !(await at.count())) return console.log(`  --  ${id}: ${skip}`);
      await at.first().scrollIntoViewIfNeeded();
      await t.settle(300);
      const was = await t.sheets();
      const url = p.url();
      await at.first().click();
      const c = await t.read();
      await t.shot(id);
      const w = typeof want === "function" ? await want() : want;
      const wrong = [
        !t.inOrder(c.parts) && `its parts: ${c.parts}`,
        c.parts.join() !== c.jumps.join() && `the row of parts says ${c.jumps}`,
        c.cut && "the name's cut",
        c.wide && `${c.wide} things off its side`,
        w.name && c.name !== w.name && `it's ${c.name}'s, not ${w.name}'s`,
        w.night && c.night !== String(w.night) && `open on ${c.night}, not ${w.night}`,
        w.stat && c.stat !== w.stat && `open on ${c.stat}, not ${w.stat}`,
        w.foot && !c.foot && "no button to pick them",
      ].filter(Boolean);
      await p.goBack();
      await t.settle(900);
      if ((await t.sheets()) !== was) wrong.push(`Back left ${await t.sheets()} sheets up, there were ${was}`);
      if (p.url() !== url) wrong.push(`Back went to ${p.url().replace(BASE, "")}`);
      check(!wrong.length, `${id}: ${c.name}${c.night ? `, ${c.night}` : ""}`, wrong.join("; "));
      return c;
    } catch (e) {
      check(false, id, e.message.split("\n")[0]);
      await t.shot(`${id}-failed`);
    }
  };

  try {
    if (ONLY.includes("doors")) {
      console.log("every door");
      const { page: p, close } = await person("alex");
      const ep = (n) => (t) => t.go(`/show/${S}/episodes?page=ep${n}`, `[data-record="${n}"]`);
      const tonight = (t) => t.go(`/show/${S}/tonight`, "[data-a2-last-time], [data-tab=tonight]");
      await door(p, "tonight-best", { go: tonight, tap: () => p.locator("[data-a2-best] li button, [data-a2-best] button") });
      await door(p, "tonight-out", { go: tonight, tap: () => p.locator('[data-recap-pager] article[data-card="5"] li button') });
      await door(p, "cast-wall", { go: (t) => t.go(`/show/${S}/cast`, "[data-face-wall]"), tap: () => p.locator("[data-face-wall] button[data-cast]") });
      await door(p, "cast-out", { go: (t) => t.go(`/show/${S}/cast`, "[data-face-wall]"), tap: () => p.locator('[data-group="Out"] [data-cast]') });
      const statPage = (key, by) => (t) => t.go(`/show/${S}/cast/stats/${encodeURIComponent(key)}?by=${by}`, "[data-stat-page]");
      const key = "individualImmunity";
      await door(p, "stat-total", { go: statPage(key, "totals"), tap: () => p.locator("[data-total]"), want: { stat: key } });
      await door(p, "stat-cell", { go: statPage(key, "episode"), tap: () => p.locator("[data-grid-row]"), want: { stat: key } });
      await door(p, "table", { go: (t) => t.go(`/show/${S}/cast/table`, '[data-every-stat="table"]'), tap: () => p.locator('[data-every-stat="table"] tbody button, [data-every-stat="table"] [data-row] button, [data-every-stat="table"] button:has(img)') });
      await door(p, "episode", { go: ep(5), tap: () => p.locator('[data-record="5"] [data-everyone] [data-person]'), want: { night: 5 } });
      const page = (g) => (t) => t.go(`/show/${S}/game/${g}`, "[data-game-page]");
      for (const [k, g] of Object.entries(G)) if (g) await door(p, `game-${k}`, { go: page(g), tap: () => p.locator("[data-game-page] button:has(img):not([data-pick]):not([data-your-season])") });
      for (const tab of ["Castaways"])
        await door(p, `game-${tab.toLowerCase()}`, {
          go: async (t) => {
            await page(G.lineup)(t);
            await p.locator("[data-game-page] [role=tab]", { hasText: tab }).first().click();
            await t.settle(1500);
          },
          tap: () => p.locator("[data-game-page] button:has(img[alt]):visible, [data-game-page] [data-door-cast]:visible").filter({ hasNot: p.locator("[data-avatar]") }),
        });
      await door(p, "previously", { go: (t) => t.go("/home?page=previously", "[data-previously]"), tap: () => p.locator("[data-po-still] [data-door-cast]") });

      console.log("its own doors");
      const t = tools(p);
      await t.go(`/show/${S}/cast`, "[data-face-wall]");
      await p.locator("[data-face-wall] button[data-cast]").first().click();
      const c = await t.read();
      await p.locator("[data-face-card] [data-game] button").first().click();
      await t.settle();
      await t.shot("a-game-open");
      const holder = p.locator("[data-face-card] [data-holder]");
      if (await holder.count()) {
        const was = await t.sheets();
        await holder.first().click();
        await t.settle(1200);
        check((await t.sheets()) === was + 1, "who has them opens that person's sheet over the card", String(await t.sheets()));
        await p.goBack();
        await t.settle(900);
        check((await t.read()).name === c.name, "and Back is the card");
      }
      await p.locator("[data-open-game]").first().click();
      await p.locator("[data-game-page]").first().waitFor({ timeout: 30000 });
      await t.settle(1500);
      check((await t.sheets()) === 0, "the game's page, with no card left over it", String(await t.sheets()));
      await p.goBack();
      await p.locator("[data-face-wall]").first().waitFor({ timeout: 30000 });
      await t.settle();
      check((await t.sheets()) === 0 || (await p.locator("[data-face-card]").count()) === 1, "Back is Castaways");
      await t.go(`/show/${S}/cast`, "[data-face-wall]");
      await p.locator("[data-face-wall] button[data-cast]").first().click();
      await t.read();
      await p.locator("[data-compare]").click();
      await p.locator("[data-compare-pick]").waitFor({ timeout: 15000 });
      await t.settle();
      await p.locator("[data-compare-pick] button[data-cast]").nth(3).click();
      await p.locator('[data-every-stat="two"]').waitFor({ timeout: 30000 });
      await t.settle(1000);
      await t.shot("side-by-side");
      // Over the card since 2026-12-26 (the user: Back "sends me back too far and not at the intended spot where I initiated the compare").
      check((await t.sheets()) === 3 && /\/cast$/.test(new URL(p.url()).pathname), "Compare, a face, and the two of them side by side over the card", `${await t.sheets()}, ${p.url()}`);
      await p.goBack();
      await t.settle(1200);
      check((await p.locator('[data-every-stat="two"]').count()) === 0 && (await p.locator("[data-compare-pick]").isVisible()), "Back from them is the faces they were picked from");
      await p.goBack();
      await t.settle(1200);
      check((await t.sheets()) === 1 && (await p.locator("[data-face-card]").isVisible()), "then the card", String(await t.sheets()));
      await p.goBack();
      await t.settle(1200);
      check((await t.sheets()) === 0 && /\/cast$/.test(new URL(p.url()).pathname), "then Castaways", p.url());
      await t.go(`/show/${S}/cast`, "[data-face-wall]");
      await p.locator("[data-face-wall] button[data-cast]").first().click();
      await t.read();
      if (await p.locator("[data-not-right]").count()) {
        await p.locator("[data-not-right]").click();
        await p.locator("[data-record]").first().waitFor({ timeout: 30000 });
        await t.settle(1500);
        const f = await t.read();
        const moment = p.locator("[data-face-card] [data-moment]");
        check(f.name === c.name && (await moment.count()) > 0, "Not right? Fix it: the episode, their card over it, each moment a tap", `${f.name}, ${await moment.count()}`);
        await t.shot("fix-it");
        await moment.first().click();
        await p.locator('[data-moment-sheet="main"]').last().waitFor({ timeout: 15000 });
        await t.settle();
        await t.shot("fix-it-open");
        check(true, "and a moment opens what to put right");
      } else console.log("  --  no moment of theirs to fix");
      await close();
    }

    if (ONLY.includes("choosing")) {
      console.log("choosing somebody");
      const { page: p, close } = await person("alex");
      const t = tools(p);
      // The game's own page, and the sheet of moves from any screen (its address: dock.tsx MovesSheet).
      const places = Object.entries(G).flatMap(([k, g]) => (g ? [[`${k}'s page`, `/show/${S}/game/${g}`], [`${k}'s moves`, `/show/${S}/games?moves=${k === "pool" ? "pool" : "lineup"}&game=${g}`]] : []));
      for (const [k, to] of places) {
        await t.go(to, to.includes("moves=") ? '[role="dialog"]' : "[data-game-page]").catch(() => {});
        const i = p.locator("[data-who]:not([inert] *):visible");
        if (!(await i.count())) {
          console.log(`  --  ${k}: nothing to pick on it now`);
          continue;
        }
        const pic = k.replace(/\W+/g, "-");
        await t.shot(`choose-${pic}`);
        const pressed = () => p.$$eval('[aria-pressed="true"]', (xs) => xs.map((x) => x.dataset.pick ?? x.dataset.starter ?? x.innerText.slice(0, 20)).join());
        const was = [await pressed(), await t.sheets()];
        await i.last().scrollIntoViewIfNeeded();
        const who = await i.last().getAttribute("data-who");
        await i.last().click();
        const c = await t.read();
        await t.shot(`choose-${pic}-card`);
        check(t.inOrder(c.parts) && (!!c.foot || c.text.includes("Voted out")), `${k}: the i on ${who} opens their card, with the button that picks (${(c.foot ?? "none").replace(/\s+/g, " ")})`);
        await p.goBack();
        await t.settle(900);
        check((await pressed()) === was[0] && (await t.sheets()) === was[1], `${k}: looking picked nobody, and Back is the list`, `${was[0]} then ${await pressed()}`);
        const small = await i.evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
        check(!small, `${k}: every i is 44 px to a thumb`, `${small} smaller`);
      }
      await close();
    }

    if (ONLY.includes("behind")) {
      console.log("two episodes behind (sam, on 3)");
      const { page: p, close } = await person("sam");
      const t = tools(p);
      await t.go(`/show/${S}/cast`, "[data-face-wall]");
      const names = await p.$$eval("[data-face-wall] button[data-cast]", (xs) => xs.slice(0, 18).map((x) => x.dataset.cast));
      let told = null;
      for (const x of names) {
        await p.locator(`[data-face-wall] button[data-cast="${x}"]`).first().click();
        const c = await t.read();
        const nights = await p.$$eval("[data-face-card] [data-night]", (xs) => xs.map((n) => Number(n.dataset.night)));
        await p.locator("[data-face-card] [data-fold][aria-expanded=false]").evaluateAll((xs) => xs.forEach((b) => b.click()));
        await t.settle(300);
        const all = await p.locator('[role="dialog"]').last().innerText();
        if (nights.some((n) => n > 3) || /Ep(isode)?\s?[4-9]\b/.test(all.replace(/ /g, " "))) told ??= `${c.name}: ${nights} / ${(/.{20}Ep(isode)?\s?[4-9]\b.{10}/s.exec(all) ?? [""])[0]}`;
        await p.goBack();
        await t.settle(500);
      }
      check(!told, `${names.length} cards, whole: nothing past Episode 3, and nothing about there being more`, told ?? "");
      await close();
    }

    if (ONLY.includes("watcher") && T) {
      console.log("somebody who only watches (riley, The Traitors)");
      const { page: p, close } = await person("riley");
      const c = await door(p, "watcher", { go: (t) => t.go(`/show/${T}/cast`, "[data-face-wall]"), tap: () => p.locator('[data-group="Still in"] [data-cast], [data-face-wall] button[data-cast]') });
      check(!!c && !c.parts.includes("games") && !/\bpoints?\b/i.test(c.text), "no games on it, and no points");
      check(!!c && !/\b(A|An) (Traitor|Faithful)\b/.test(c.text), "and not what they secretly are");
      await close();
    }

    if (ONLY.includes("link")) {
      console.log("an older link to a person's page");
      const { page: p, close } = await person("alex");
      const t = tools(p);
      await t.go(`/show/${S}/cast`, "[data-face-wall]");
      await p.locator("[data-face-wall] button[data-cast]").nth(2).click();
      const who = (await t.read()).name;
      for (const to of [`/show/${S}/cast/people/${encodeURIComponent(who)}`, `/show/${S}/cast?who=${encodeURIComponent(who)}`]) {
        await p.goto(`${BASE}${to}`, { waitUntil: "domcontentloaded" });
        const c = await t.read();
        check(c.name === who && (await p.locator("[data-face-wall], [data-every-stat]").count()) > 0, `${to.includes("people") ? "their old page" : "?who="}: Castaways with ${who}'s card over it`, p.url());
        await p.goBack();
        await t.settle(1000);
        check((await t.sheets()) === 0 && /\/cast$/.test(new URL(p.url()).pathname), "Back closes the card first", p.url());
        await p.reload({ waitUntil: "domcontentloaded" });
        await p.locator("[data-face-wall], [data-every-stat]").first().waitFor({ timeout: 30000 });
        await t.settle(1500);
        check((await t.sheets()) === 0, "and a reload is Castaways", p.url());
      }
      await close();
    }

    if (ONLY.includes("league")) {
      console.log(`a league's players (${LEAGUE})`);
      const { page: p, close } = await person("alex");
      const c = await door(p, "league-player", { go: (t) => t.go(`/league/${LEAGUE}/players`, "[data-league-players] [data-open-row]"), tap: () => p.locator("[data-league-players] [data-open-row]") });
      check(!!c && !c.parts.includes("games") && /week|game/i.test(c.text), "weeks, numbers and every game, by the same parts");
      await close();
    }
    check(!errors.length, "no page errors", [...new Set(errors)].slice(0, 4).join(" | "));
  } finally {
    await pool.end();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  // (A browser still open would keep this running.)
  console.error(e);
  process.exit(1);
});
