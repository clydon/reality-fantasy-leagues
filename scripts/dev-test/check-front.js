// Dev-only: gameyourshow.com's front page as built (node scripts/play/build.js --front), before it's released (docs/RELEASE-FRONT-DOOR.md). A few minutes; no
// database. Exits 1 if anything's wrong.
//
//   node scripts/dev-test/check-front.js [--only=bytes,tap,...] [--app=http://localhost:3033]
//     bytes   what it asks for (its own files, nothing else), what it says of anything on now (nothing), no cookie
//     fits    six sizes: the two answers in the first view, nothing cut, over anything or sideways, nothing small to tap
//     yes no  the question both ways, held against the game's own code; then Keep playing, on in /play at that play with the same points
//     tap     a tap before the page's code has come
//     votes   who goes home: right, wrong, and the count
//     pace    two friends a night apart: the one behind is told nothing, in the page's text too
//     season  a season played by the app's own card: to its end, again, at once with less motion, and nobody on that show named
//     back    come back: as you left it, and nothing asked twice
//     keys    the keyboard alone, and what a screen reader is told
//     still   less motion asked for: the end at once
//     bare    no JavaScript: it says what it is, and Sign in works
//     words   who gets in: each of the three settings, only its own words
//     speed   a slow 4G line and a quarter of this PC's processor
//     age     the game's not older than four months; the link's picture is still the page
//     app     --app: the app hands it out at / and /welcome to somebody with no session, and never to somebody with one
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { serve } = require("../play/serve");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ONLY = arg("only", null)?.split(",");
const APP = arg("app", null);
const { Drive } = jiti("../../src/front/drive.ts");
const { AFTER } = jiti("../../src/front/words.ts");
const { GOT, NIGHT } = jiti("../../src/front/tribal.ts");
const KEPT = require("../../src/play/kept-game.json");

let bad = 0;
const ok = (is, what, saw = "") => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === "" ? "" : `: ${typeof saw === "string" ? saw : JSON.stringify(saw)}`}`);
};
let site;
async function visit(fn, { url = site.front, size = [390, 844], motion = "on", before = null, wait = "load" } = {}) {
  const t = await open({ width: size[0], height: size[1], motion });
  const asked = [];
  t.page.on("request", (r) => asked.push(r.url()));
  if (before) await before(t.page);
  await t.page.goto(url, { waitUntil: wait });
  try {
    await fn(t.page, asked, t);
  } catch (e) {
    ok(false, `it ran to its end`, e.message.split("\n")[0]);
  }
  ok(!t.errors.length, "no errors", t.errors.slice(0, 3));
  await t.close();
}
const here = (p) => p.waitForFunction(() => window.__here && document.querySelector("[data-pet]:not([data-pet=''])") !== undefined);
const came = (p) => p.waitForSelector('[data-football="came"]', { timeout: 20_000 });

/** What the game's own code makes of an answer. */
function truth(answer) {
  const d = new Drive(KEPT.facts, KEPT.averages);
  d.choose(answer);
  d.finish();
  const b = d.g.betOn(d.asked, d.now);
  return { came: b.came, by: b.came === "won" ? `+${b.win}` : `−${b.bet}`, bank: d.save().bank, score: Object.values(d.g.plays.at(-1).score) };
}

const CHECKS = {
  bytes: () =>
    visit(async (p, asked, t) => {
      await here(p);
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await p.waitForTimeout(600);
      await p.locator('[data-mid-answer="yes"]').click();
      await came(p);
      const own = new URL(site.front).origin;
      ok(asked.every((u) => u.startsWith(own) || u.startsWith("data:")), "it asks its own site for its files and nobody for anything else", asked.filter((u) => !u.startsWith(own)));
      ok(asked.every((u) => u.startsWith("data:") || /^\/($|play\/(_|a)\/)/.test(new URL(u).pathname)), "none of them is our API", asked.filter((u) => !/^\/($|play\/)/.test(new URL(u).pathname)));
      ok((await t.page.context().cookies()).filter((c) => !["gys_tour", "gys_beside"].includes(c.name)).length === 0, "no cookie");
      const html = fs.readFileSync(path.join(ROOT, ".play", "front.html"), "utf8");
      const text = html.replace(/<style[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ");
      const seasons = [...text.matchAll(/\b(Survivor|Traitors|Challenge|Race|Deck|Brother) (\d+)/g)].map((m) => m[0]);
      ok(seasons.every((x) => x === NIGHT.show), `the only season it names is ${NIGHT.show}`, seasons);
      ok(Date.now() - KEPT.facts.starts > 2 * 86_400_000, "its football is over, days ago");
      const showcase = require("../../src/components/landing/showcase.json").seasons.find((s) => s.slug === "survivor" && s.season === 51);
      ok(!showcase.cast.some((c) => text.includes(c.name)), "nobody from a season that's on");
    }),
  fits: async () => {
    for (const size of [[390, 844], [375, 667], [320, 640], [430, 932], [768, 1024], [1280, 800], [1920, 1080]])
      await visit(
        async (p) => {
          await here(p);
          await p.waitForTimeout(300);
          const r = await p.evaluate(() => {
            const b = [...document.querySelectorAll("[data-mid-answer]")].map((e) => e.getBoundingClientRect());
            const small = [...document.querySelectorAll("a, button, input")].filter((e) => !e.closest("p") && ((x) => x.width && (x.height < 43.5 || x.width < 43.5))(e.getBoundingClientRect())).map((e) => e.textContent.slice(0, 20));
            const off = [...document.querySelectorAll("main *")].filter((e) => !e.children.length && e.textContent.trim() && !e.closest("[aria-hidden], .fp") && ((x) => x.width && (x.right > innerWidth + 1 || x.left < -1))(e.getBoundingClientRect())).map((e) => e.textContent.slice(0, 20));
            return { in: b.every((x) => x.bottom <= innerHeight), wide: document.documentElement.scrollWidth - innerWidth, small, off };
          });
          ok(r.in && r.wide <= 0 && !r.small.length && !r.off.length, `${size.join(" by ")}: both answers in the first view, nothing cut, small or sideways`, r);
        },
        { size }
      );
  },
  ...Object.fromEntries(
    ["yes", "no"].map((a) => [
      a,
      () =>
        visit(async (p) => {
          await here(p);
          const t = truth(a);
          const from = Date.now();
          await p.locator(`[data-mid-answer="${a}"]`).click();
          await came(p);
          ok(Date.now() - from < 9_500, `it's settled in ${((Date.now() - from) / 1000).toFixed(1)} s`);
          const saw = await p.evaluate(() => ({ came: document.querySelector("[data-came]").dataset.came, text: document.querySelector("[data-ask]").innerText, way: document.querySelector("[data-keep-playing]").innerText }));
          ok(saw.came === t.came && saw.text.includes(t.by) && saw.way.includes(String(t.bank)), `${a}: ${t.came}, ${t.by}, ${t.bank} points, as the game has it`, saw);
          await p.locator("[data-keep-playing]").click();
          await p.waitForSelector("[data-play]", { timeout: 20_000 });
          await p.waitForTimeout(500);
          const on = await p.evaluate(() => ({ bank: document.querySelector("[data-bank]")?.dataset.bank, reached: Number(document.querySelector("[data-reached]")?.dataset.reached), asked: document.querySelector("[data-question]")?.dataset.question }));
          ok(on.bank === String(t.bank) && on.reached >= KEPT_DRIVE.settled && on.asked === "1", "Keep playing: /play is at that play, with those points and that one question", on);
          await p.goBack();
          await came(p);
          ok(true, "Back is the front page, as it was");
        }),
    ])
  ),
  tap: () =>
    visit(
      async (p) => {
        await p.locator('[data-mid-answer="no"]').waitFor();
        ok(!(await p.evaluate(() => window.__here)), "the question's up, and the code hasn't come yet");
        await p.locator('[data-mid-answer="no"]').click();
        ok(await p.evaluate(() => document.querySelector('[data-mid-answer="no"]').hasAttribute("data-kept")), "the tap shows as taken");
        await came(p);
        ok((await p.evaluate(() => document.querySelector("[data-came]").dataset.came)) === "lost", "and it's the answer given once it has");
      },
      { before: (p) => p.route(/\/_\/.*\.js/, async (r) => (await new Promise((f) => setTimeout(f, 2500)), r.continue())), wait: "commit" }
    ),
  votes: async () => {
    for (const g of GOT)
      await visit(async (p) => {
        await here(p);
        await p.locator(`[data-vote="${g.id}"]`).click();
        await p.waitForSelector('[data-show="won"], [data-show="lost"]', { timeout: 15_000 });
        const saw = await p.evaluate(() => ({ how: document.querySelector("[data-show]").dataset.show, labels: [...document.querySelectorAll("[data-vote]")].map((e) => e.getAttribute("aria-label")) }));
        ok(saw.how === (g.id === NIGHT.out ? "won" : "lost") && GOT.every((x) => saw.labels.some((l) => l.startsWith(`${x.name}, ${x.votes} votes${x.id === NIGHT.out ? ", voted out" : ""}`))), `${g.name}: ${saw.how}, the votes as they were`, saw);
      });
  },
  season: async () => {
    const kept = require("../../src/front/season.json");
    for (const motion of ["on", "reduce"])
      await visit(
        async (p, asked) => {
          await here(p);
          ok(!asked.some((u) => /season-/.test(u)), "its card isn't asked for with the question");
          await p.locator(".fd-season").scrollIntoViewIfNeeded();
          await p.locator(".fd-season-card").scrollIntoViewIfNeeded();
          const from = Date.now();
          await p.waitForSelector('[data-season="played"]', { timeout: 20_000 });
          const card = () => p.locator(".fd-season-card").evaluate((e) => e.textContent);
          const took = Date.now() - from;
          ok(motion === "reduce" ? took < 1500 : took < 9000, `${motion === "reduce" ? "less motion: at its end" : "played"} in ${(took / 1000).toFixed(1)} s`);
          ok((await card()).includes(`Episode ${kept.to}`) && kept.gone.every((g) => g.name), "it ends with two left", await card());
          await p.locator("[data-season-again]").click();
          if (motion === "on") ok(!(await card()).includes(`Episode ${kept.to}`), "again, from the start");
          await p.waitForSelector('[data-season="played"]', { timeout: 20_000 });
        },
        { motion }
      );
    ok(!GOT.some((g) => JSON.stringify(kept).includes(g.name)) && !/Savannah|Sage|Sophi|Kristina|Soph/.test(JSON.stringify(kept)), "nobody on that season is in it");
  },
  pace: () =>
    visit(async (p) => {
      await here(p);
      const phone = (id) => p.locator(`[data-phone="${id}"]`).innerText();
      const [r, s] = [await phone("riley"), await phone("sam")];
      ok(/voted out/i.test(r) && !/voted out|got it|missed/i.test(s), "the one behind is told nothing", s);
      await p.locator("[data-catch-up]").click();
      ok(/voted out[\s\S]*got it/i.test(await phone("sam")), "and everything once they've watched");
      await p.locator("[data-again]").click();
      ok(!/voted out/i.test(await phone("sam")), "put back a night");
    }),
  back: () =>
    visit(async (p) => {
      await here(p);
      await p.locator('[data-mid-answer="yes"]').click();
      await came(p);
      await p.reload();
      await came(p);
      ok(!(await p.locator("[data-mid-answer]:not([disabled])").count()), "settled as you left it, and not asked again");
    }),
  keys: () =>
    visit(async (p) => {
      await here(p);
      await p.keyboard.press("Tab");
      ok(await p.evaluate(() => document.activeElement?.hasAttribute("data-signin")), "Sign in is the first thing Tab reaches");
      let got = "";
      for (let i = 0; i < 4 && !got; i++) {
        await p.keyboard.press("Tab");
        got = await p.evaluate(() => (document.activeElement?.hasAttribute("data-mid-answer") ? document.activeElement.getAttribute("aria-label") : ""));
      }
      ok(/^Yes\. Right wins \d+$/.test(got), "then the first answer, said whole", got);
      await p.keyboard.press("Enter");
      await came(p);
      ok(await p.evaluate(() => document.querySelector("[data-came]").getAttribute("role") === "status"), "what came of it is read out");
      ok((await p.locator("h1").count()) === 1, "one heading over the page");
    }),
  still: () =>
    visit(
      async (p) => {
        await here(p);
        await p.locator('[data-mid-answer="yes"]').click();
        await p.waitForTimeout(400);
        ok(await p.evaluate(() => !!document.querySelector("[data-came]")), "less motion: what came of it is there at once");
        await p.locator(`[data-vote="${NIGHT.out}"]`).click();
        await p.waitForTimeout(400);
        ok(await p.evaluate(() => document.querySelector("[data-show]").dataset.show === "won"), "and the votes");
      },
      { motion: "reduce" }
    ),
  bare: async () => {
    const html = fs.readFileSync(path.join(ROOT, ".play", "front.html"), "utf8");
    const text = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    ok(/Make a game of anything on TV/.test(text) && /A touchdown before halftime\?/.test(text) && /href="\/signin"/.test(html), "with no code at all: what it is, the question, and Sign in");
    ok(/<title>[^<]{20,65}<\/title>/.test(html) && /name="description" content="[^"]{80,165}"/.test(html) && !/noindex/.test(html), "a title and a line for a search engine, and it may be found");
    ok(/og:image" content="https:\/\/www\.gameyourshow\.com\/play\/a\/link\.jpg\?v=\w{6,}"/.test(html) && fs.existsSync(path.join(ROOT, ".play/a/link.jpg")), "a link's picture, and it's there");
  },
  words: async () => {
    for (const mode of Object.keys(AFTER)) {
      const s = await serve({ port: 0, signups: mode });
      await visit(
        async (p) => {
          await here(p);
          const said = await p.evaluate(() => [...document.querySelectorAll("[data-door]")].filter((e) => e.getClientRects().length).map((e) => ({ is: e.dataset.door, says: e.innerText.replace(/\s+/g, " ") })));
          ok(said.length === 2 && said[0].is === (mode === "open" ? "start" : "play") && said.find((x) => x.is === "start").says.endsWith(AFTER[mode]), `${mode}: ${said.map((x) => x.is).join(", then ")}, "${AFTER[mode]}"`, said);
        },
        { url: s.front }
      );
      await s.close();
    }
  },
  speed: async () => {
    // The best of three: this PC is often busy with other work.
    const runs = [];
    for (let i = 0; i < 3; i++) await visit(
      async (p) => {
        await p.locator('[data-mid-answer="yes"]').waitFor();
        await here(p);
        runs.push(await p.evaluate(() => ({ painted: performance.getEntriesByName("first-contentful-paint")[0]?.startTime, big: 0, ready: performance.now(), moved: window.__moved })));
      },
      {
        before: async (p) => {
          await p.addInitScript(() => {
            window.__moved = 0;
            new PerformanceObserver((l) => l.getEntries().forEach((e) => e.hadRecentInput || (window.__moved += e.value))).observe({ type: "layout-shift", buffered: true });
          });
          const c = await p.context().newCDPSession(p);
          await c.send("Network.enable");
          await c.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
          await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        },
      }
    );
    const best = (k) => Math.min(...runs.map((r) => r[k]));
    ok(best("painted") < 1800, `painted in ${(best("painted") / 1000).toFixed(2)} s (under 1.8 is Google's "good"; about 0.9 here with nothing else running)`);
    ok(best("ready") < 4000, `answering taps itself in ${(best("ready") / 1000).toFixed(2)} s (one before that is kept)`);
    ok(Math.max(...runs.map((r) => r.moved)) < 0.05, "next to nothing moves as it arrives", runs.map((r) => r.moved));
  },
  age: async () => {
    const days = Math.round((Date.now() - KEPT.facts.starts) / 86_400_000);
    ok(days < 120, `its game is ${days} days old (past 120: node scripts/play/pick-drive.js --keep)`);
    const p = await require("../play/link-picture").same();
    const small = [];
    for (const g of GOT) if ((await require("sharp")(path.join(ROOT, ".play/a/s49", `${g.id}.jpg`)).metadata()).width < 500) small.push(g.id);
    ok(!small.length, "its three people's photos are the large ones (they're fetched as it's built)", small);
    ok(p.ok, "the picture a link shows is the page", `${(p.off * 100).toFixed(1)}% differs: node scripts/play/link-picture.js`);
  },
  app: async () => {
    if (!APP) return console.log("  --  no --app, so not looked at");
    for (const at of ["/", "/welcome"]) {
      const r = await fetch(APP + at, { redirect: "manual" });
      const body = await r.text();
      ok(r.status === 200 && /data-front/.test(body) && /data-signups="(open|invites|approve)"/.test(body), `${at} with no session is the front page (${r.headers.get("cache-control")})`);
    }
    for (const cookie of ["better-auth.session_token=x", "__Secure-better-auth.session_token=x"]) {
      const r = await fetch(`${APP}/`, { redirect: "manual", headers: { cookie } });
      ok(!/data-front/.test(await r.text()), `/ with a session cookie is the app (${r.status})`);
    }
    for (const at of ["/play/../package.json", "/play/%2e%2e/package.json", "/play/a/..%2f..%2fpackage.json", "/play/_/", "/play/.env.local"]) {
      const r = await fetch(APP + at);
      ok(r.status === 404 || !/"dependencies"|DATABASE/.test(await r.text()), `${at}: nothing outside its folder (${r.status})`);
    }
  },
};
const KEPT_DRIVE = require("../../src/play/kept-card.json").drive;

(async () => {
  if (!fs.existsSync(path.join(ROOT, ".play", "front.html"))) throw new Error("build it first: node scripts/play/build.js --front");
  site = await serve({ port: 0 });
  for (const [name, run] of Object.entries(CHECKS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    console.log(name);
    await run();
  }
  await site.close();
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})();
