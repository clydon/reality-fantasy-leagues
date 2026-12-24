/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check of one show's screens (the looks pass, docs/design-round/looks-show.md), in a real browser. For each page:
//   - its first screen shows what its one sentence says ("Who won each of our games, and by how much."), with nothing scrolled;
//   - nothing is wider than the phone, no word is over another, nothing ends in an ellipsis, and nothing to tap is under 40 px;
//   - the words that went stay gone (Locked, Queue, None recorded, "every game", the majority).
//
//   node scripts/dev-test/looks-show-world.js up --source=restore_<a local copy whose Below Deck 13 stops at Ep 4>
//   BASE=http://localhost:3151 node scripts/dev-test/check-looks-show.js [--width=390] [--only=tonight,episode,cast,stats,where,ready,draft,finished]
//        [--shots=<dir>]
//
// `draft` brings its own couch up and takes it down (draft-fixture.js, zt_dr rows). `finished` needs the other world (looks-show-world.js
// finished), so it's asked for by name; --world= and --clock= say where that one's files are when it isn't in .ui-atlas/ti.
// A built release answers best (scripts/server/try-release.sh up <package> 3151, TRY_CLOCK=.ui-atlas/ti/clock.json). zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const H = 844;
const only = arg("only", "tonight,episode,cast,stats,where,ready,draft").split(",");
const shots = arg("shots", null);
const TI = path.join(".ui-atlas", "ti");
const clock = JSON.parse(fs.readFileSync(arg("clock", path.join(TI, "clock.json")), "utf8"));
const world = () => JSON.parse(fs.readFileSync(path.join(".ui-atlas", "looks", "world.json"), "utf8"));
let failures = 0;
const check = (ok, what, more) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${W} · ${what}${ok || more === undefined ? "" : ` :: ${typeof more === "string" ? more : JSON.stringify(more)}`}`);
};

/** Somebody's phone, on the world's own clock. */
async function phone(user) {
  const b = await open({ user, pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true });
  await b.page.addInitScript((by) => {
    const D = Date;
    window.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + by);
      }
      static now() {
        return D.now() + by;
      }
    };
  }, Date.parse(clock.at) - clock.set);
  return b;
}

/** What `sel` covers of the first screen: how many are whole in it, over the tab bar, and the top of the first. */
const first = (page, sel) =>
  page.evaluate((s) => {
    const bar = document.querySelector(".nd-tabbar")?.getBoundingClientRect().top ?? innerHeight;
    const els = [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
    return { whole: els.filter((r) => r.top >= 0 && r.bottom <= bar + 1).length, seen: els.filter((r) => r.bottom > 0 && r.top < bar - 12).length, top: els.length ? Math.round(els[0].top) : null };
  }, sel);

/** The page as a whole: too wide, small to tap, ended in an ellipsis. `root`: only inside it. */
const faults = (page, root) =>
  page.evaluate((r) => {
    const box = document.querySelector(r) ?? document.body;
    const said = (e) => (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const at = (e, x, y) => {
      const t = document.elementFromPoint(x, y);
      return !!t && (t === e || e.contains(t));
    };
    const small = [];
    for (const e of box.querySelectorAll("button, a[href], [role=radio]")) {
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const b = e.getBoundingClientRect();
      if (!b.height || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue;
      // Its real reach (an ::after may widen it): 20 px each way from its middle, or its own box.
      const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
      const tall = b.height >= 40 || (at(e, x, y - 19) && at(e, x, y + 19));
      const wide = b.width >= 40 || (at(e, x - 19, y) && at(e, x + 19, y));
      if (!tall || !wide) small.push(`${said(e)} (${Math.round(b.width)}x${Math.round(b.height)})`);
    }
    const cut = [];
    for (const e of box.querySelectorAll("*")) {
      if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(e);
      if (cs.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1 && e.checkVisibility()) cut.push(said(e));
    }
    return { over: Math.max(0, document.documentElement.scrollWidth - innerWidth), small, cut };
  }, root);

async function whole(page, name, root = "body") {
  // As tall as it is, so every tap is on the screen at once.
  const h = await page.evaluate((r) => Math.max(document.documentElement.scrollHeight, document.querySelector(r)?.scrollHeight ?? 0), root);
  await page.setViewportSize({ width: W, height: Math.min(9000, h + 80) });
  await page.waitForTimeout(500);
  const f = await faults(page, root);
  check(f.over === 0, `${name}: fits the phone`, `${f.over} px over`);
  check(!f.small.length, `${name}: nothing under 40 px to tap`, [...new Set(f.small)].slice(0, 6));
  check(!f.cut.length, `${name}: nothing cut short`, [...new Set(f.cut)].slice(0, 6));
  const over = await overlapsIn(page, Math.min(9000, h + 80));
  check(!over.length, `${name}: no word over another`, over.slice(0, 4));
  if (shots) {
    fs.mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: path.join(shots, `${name.replace(/\W+/g, "-")}-${W}.png`) });
  }
  await page.setViewportSize({ width: W, height: H });
}
const gone = async (page, name, re, root = "main, [data-explorer], body") => {
  const text = await page.locator(root).first().innerText();
  const m = re.exec(text);
  check(!m, `${name}: says none of the words that went`, m ? text.slice(Math.max(0, m.index - 30), m.index + 40) : undefined);
};
const go = async (page, url, ready) => {
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.locator(ready).first().waitFor({ timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(900);
};

(async () => {
  const closers = [];
  const as = async (user, fn) => {
    const b = await phone(user);
    closers.push(b.close);
    await fn(b.page);
    check(!b.errors.length, `${user}: no page errors`, b.errors.slice(0, 2).join(" | "));
    await b.close();
  };
  try {
    const w = only.some((x) => !["draft", "finished"].includes(x)) ? world() : null;
    const show = (k) => `/show/${w?.shows[k]}`;

    if (only.includes("tonight"))
      await as("zt_nd_sam", async (page) => {
        await go(page, `${show("crew")}/tonight`, "[data-night-plate]");
        // "What to watch next, and where my friends are up to."
        check((await first(page, "[data-watch-next='3']")).whole === 1, "Tonight's first screen: what to watch next");
        check((await first(page, "[data-a2-couch], [data-couch-line]")).seen > 0, "Tonight's first screen: where my friends are up to");
        const rows = await page.locator("[data-plate-row]").allInnerTexts();
        const stood = rows.map((t) => t.replace(/\s+/g, " ")).filter((t) => /points/.test(t));
        check(stood.length === 2 && stood.every((t) => /\d(st|nd|rd|th) of 4/.test(t) && /[\d.]+ points · [\d.]+ (behind|ahead of) [A-Z]/.test(t)), "each game: your place, your points, the gap to somebody", rows.map((t) => t.replace(/\s+/g, " ")));
        check(!rows.some((t) => /still in/.test(t)), "still in isn't said on a show nobody leaves", rows);
        // (Episode 5's lineup is in, and can be changed: never "Nothing to do" over "Change it by Mon 8 PM".)
        check(/After Ep 2[\s\S]*Your games\s+All set/i.test(await page.locator("[data-night-plate]").innerText()), "all set, said", await page.locator("[data-night-plate]").innerText());
        await gone(page, "Tonight's games", /\bLocked\b/, "[data-night-plate]");
        await whole(page, "Tonight", "[data-night-plate]");
      });

    if (only.includes("episode"))
      for (const [k, ep] of [["survivor", 8], ["crew", 4]])
        await as("zt_nd_alex", async (page) => {
          await go(page, `${show(k)}/episodes?page=ep${ep}`, `[data-record="${ep}"]`);
          // "Everything that happened in one episode."
          const what = await first(page, "[data-what-happened]");
          check(what.whole === 1, `${k} Ep ${ep}, first screen: what happened, in words`, what);
          check((await first(page, `[data-record="${ep}"] [data-moment]`)).seen > 0, `${k} Ep ${ep}, first screen: and what else did`);
          if (k === "survivor") {
            const voted = page.locator("[data-who-voted]");
            check((await voted.locator("[data-voted-for]").count()) > 1 && (await voted.locator("[data-voter]").count()) > 5, "the vote: who got votes, and who voted for them");
            const [vote, all] = await page.evaluate(() => ["[data-the-vote]", "[data-everyone]"].map((s) => document.querySelector(s)?.getBoundingClientRect().top ?? null));
            check(vote !== null && all !== null && vote < all, "the vote comes before everybody's night", { vote, all });
            const whys = await voted.locator("[data-voted-for]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
            check(whys.filter((t) => /idol cancelled \d+ votes?/.test(t)).length === 2 && !whys.some((t) => /didn.t count/.test(t)), "votes that didn't count say whose idol it was", whys);
            // (Never a total of yours there: "+4.5 for you" over the team's "+3.5" read as one of them being wrong.)
            check(/^\d+ people$/.test(await page.locator("[data-vote-worth] .type-small").innerText()), "points from the vote, shut: how many people", await page.locator("[data-vote-worth]").innerText());
            await gone(page, "the vote", /the majority/i, "[data-the-vote]");
          } else check((await page.locator("[data-the-vote]").count()) === 0, "no vote on a show without one");
          await whole(page, `${k} Ep ${ep}`, "[data-record]");
        });

    if (only.includes("cast"))
      for (const k of ["survivor", "crew", "race"])
        await as("zt_nd_alex", async (page) => {
          await go(page, `${show(k)}/cast?view=faces`, "[data-face-wall] [data-cast], [data-explorer] [data-cast]");
          // "Everyone on the show, and who's still in."
          const faces = await first(page, "[data-explorer] [data-cast]");
          check(faces.whole >= 4 && faces.top < H * 0.52, `${k}'s cast, first screen: the faces`, faces);
          const head = await page.locator("[data-cast-head] h1").innerText();
          check(k === "survivor" ? /^\d+ of \d+ still in$/i.test(head) : /^\d+ /.test(head), `${k}'s cast: how many, first`, head);
          if (k !== "race") {
            const worth = await page.locator("[data-worth]").allInnerTexts();
            check(/points in /i.test(await page.locator("[data-wall-points]").innerText()) && worth.length >= 10 && worth.every((t) => /^−?[\d.]+\s+points?$/.test(t.trim())), `${k}'s cast: each one's points, in words, and in which game`, worth.slice(0, 3));
            const marked = await page.locator("[data-face-wall] [data-group]").first().locator("[data-cast]").evaluateAll((els) => els.map((e) => !!e.querySelector("[data-yours]")));
            const top = (await page.locator("[data-face-wall] [data-group]").first().locator("[data-worth]").evaluateAll((els) => els.map((e) => Number(e.dataset.worth))));
            check(marked.some(Boolean) && top.every((n, i) => !i || n <= top[i - 1]), `${k}'s cast: the most points first, yours marked`, top);
          }
          await whole(page, `${k}'s cast`, "[data-explorer]");
        });

    if (only.includes("stats"))
      for (const k of ["survivor", "crew", "race"])
        await as("zt_nd_alex", async (page) => {
          await go(page, `${show(k)}/cast?view=stats`, '[data-every-stat="home"]');
          // "Who's done what on the show, and who's done it most."
          check(/^Who.s done what$/i.test(await page.locator("[data-cast-head] h1").innerText()) && (await first(page, "[data-leader], [data-stat]")).whole >= 3, `${k}'s stats, first screen: who's done what`);
          const names = await page.locator("[data-stat] .type-small").allInnerTexts();
          check(names.every((n) => n.length <= 60), `${k}'s stats: names you'd say out loud`, names.filter((n) => n.length > 60));
          await gone(page, `${k}'s stats`, /None recorded/, "[data-every-stat='home']");
          await whole(page, `${k}'s stats`, '[data-every-stat="home"]');
        });

    if (only.includes("where")) {
      const sheet = "[role=dialog][data-open]";
      await as("zt_nd_casey", async (page) => {
        await go(page, `${show("race")}/tonight`, "[data-mark-door]");
        for (const [door, name] of [["[data-mark-door]", "your mark"], ["button[data-a2-couch]", "the couch's line"]]) {
          await page.locator(door).first().click();
          await page.locator(`${sheet} [data-ledger-here]`).waitFor({ timeout: 20000 });
          await page.waitForTimeout(700);
          // "How far along each of us is, so nobody spoils it."
          check(/Who.s seen what/i.test(await page.locator(sheet).innerText()), `${name} opens Who's seen what`);
          check((await page.locator(`${sheet} [data-where-group]`).count()) >= 1, `${name}: faces on the episodes they're up to`);
          // Two rounds of readers took big bare numbers for places in a league.
          const rows = (await page.locator(`${sheet} [data-ledger-row]`).allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
          check(rows.length > 1 && rows.every((t) => /^[a-z]+ \d+ \D/i.test(t)), `${name}: each row says which episode (a race's are legs), never a bare number`, rows);
          check(/All caught up|\d+ to watch/.test(rows[0]) && rows.some((t) => /\d+ to watch/.test(t)) && !rows.some((t) => /behind/.test(t)), `${name}: the furthest first, and how many the rest have still to watch`, rows);
          if (door === "[data-mark-door]") {
            // A long season folds the runs nobody's on: a tap opens them.
            if (await page.locator(`${sheet} [data-ledger-older]`).count()) await page.locator(`${sheet} [data-ledger-older]`).last().click();
            await page.locator(`${sheet} [data-ledger-row="5"]`).click();
            const said = await page.locator(`${sheet} [data-where-change]`).innerText();
            check(/^Hides .* again\.$/.test(said) && (await page.locator(`${sheet} [data-where-save]`).count()) === 1, "a tap says what it hides before it's saved", said);
          }
          await whole(page, `who's seen what, from ${name}`, sheet);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(700);
        }
      });
    }

    if (only.includes("ready"))
      await as("zt_nd_alex", async (page) => {
        await go(page, `${show("house")}/episodes?page=ep15`, '[data-getting-ready], [data-record="15"], [data-not-seen]');
        // "It's still looking this up, and you don't have to wait."
        const card = await first(page, "[data-getting-ready]");
        const text = await page.locator("[data-getting-ready]").first().innerText();
        check(card.seen > 0 && /(Looking up Episode 15|What happened in Episode 15 isn.t in yet)/i.test(text) && /You don.t have to wait/.test(text), "an episode's results on their way, first screen: what's coming, and that nobody has to wait", { card, text });
        await whole(page, "an episode on its way", "main, body");
        await go(page, `${show("ready")}/cast`, "[data-getting-ready]");
        const t2 = await page.locator("[data-getting-ready]").first().innerText();
        check((await first(page, "[data-getting-ready]")).seen > 0 && /Looking up the chefs/i.test(t2) && /You don.t have to wait/.test(t2) && /\d of 4 done/.test(t2), "a show just added says it the same way", t2);
        await whole(page, "a show just added", "main, body");
      });

    if (only.includes("draft")) {
      const draft = require("./draft-fixture");
      const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
      try {
        for (const [live, whose] of [[6, "Your"], [8, "Riley"]]) {
          const fx = await draft.up(pool, { live });
          await as("zt_dr_alex", async (page) => {
            await go(page, `/show/${fx.seasonId}/draft`, "[data-clock]");
            // "We take turns picking, and it says whose turn it is."
            const kick = await page.locator("[data-clock-kick]").innerText();
            check(new RegExp(`^${whose}.{0,3} turn$`, "i").test(kick.trim()), `a draft: ${whose === "Your" ? "your" : "Riley's"} turn`, kick);
            const said = await page.locator("[data-clock]").innerText();
            check(/of 16 · no timer/i.test(said) && (whose === "Your" || /Riley went last, so picks twice/i.test(said)), "no timer, said; and why somebody picks twice", said.slice(0, 120));
            check(/^\d+ left$/.test(await page.locator("[data-draft-wall] [data-group] small").first().innerText()), "each group says how many are left");
            const [turn, others] = await page.evaluate(() => {
              const k = document.querySelector("[data-clock-kick] *") ?? document.querySelector("[data-clock-kick]");
              const size = (e) => parseFloat(getComputedStyle(e).fontSize);
              return [size(k), Math.max(...[...document.querySelectorAll("[data-draft] *")].filter((e) => !e.closest("[data-clock-kick]") && e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map(size))];
            });
            check(turn > others, "whose turn it is is the biggest thing on the page", { turn, others });
            if (whose === "Riley") check((await page.locator("[data-until]").getAttribute("data-until")) === "1", "and how many picks until yours", await page.locator("[data-until]").getAttribute("data-until"));
            await gone(page, "the draft", /\bqueued?\b/i, "[data-draft]");
            await whole(page, `a draft, ${whose === "Your" ? "yours" : "theirs"}`, "[data-draft]");
          });
        }
      } finally {
        await draft.down(pool);
        await pool.end();
      }
    }

    if (only.includes("finished")) {
      const f = JSON.parse(fs.readFileSync(arg("world", path.join(TI, "world.json")), "utf8"));
      await as("zt_nd_alex", async (page) => {
        await go(page, `/show/${f.seasonId}/games`, '[data-row="won-here"]');
        await page.locator('[data-row="won-here"]').click();
        await page.locator("[data-season-page] [data-result]").first().waitFor({ timeout: 30000 });
        await page.waitForTimeout(900);
        // "Who won each of our games, and by how much."
        check(/ won /.test(`${await page.locator("[data-season-line]").innerText()} `), "a finished season: who won here, first", await page.locator("[data-season-line]").innerText());
        const cards = await first(page, "[data-season-page] [data-result]");
        check(cards.whole >= 1, "first screen: a game, who won it and by how much", cards);
        const by = await page.locator("[data-season-page] [data-result] .type-row.mt-1\\.5").allInnerTexts();
        check(by.length > 0 && by.some((x) => /( by | with | in |, reached|, last|, level)/.test(x)), "by how much, on the cards", by);
        check((await page.locator("[data-season-page] [data-again]").count()) >= 1, "and Play it again");
        await whole(page, "a finished season", "[role=dialog]:has([data-season-page])");
        await page.locator("[data-season-page] [data-again]").first().click();
        await page.waitForTimeout(2500);
        check(/52/.test(await page.locator("body").innerText()), "Play it again opens the next season");
      });
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
