/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: making your own face, as a thumb does it, and the faces everywhere they're drawn (src/new/face-maker, src/lib/faces.ts): checks and pictures at each size.
//
//   settings   your picture, Your face: every arrow, every base, Shuffle and Undo, a tap over a shuffle, Close and the phone's Back leave you as you were, That's me keeps
//              it; a photo on, your drawn face beside it, and back; and what the server says to a face that isn't one
//   places     twelve people, half of whom never made one: Home, Games, a game's table and its season graph, Tonight, Chat, the episodes, the bell
//   reveal     Episode 5's, as somebody two behind, slide by slide
//   play       gameyourshow.com/play as it's built: the door, its page (no camera), Back, a phone from when people were animals, a room's lobby with twelve in it, the crowd,
//              the bots, and how long a hundred faces take; and, where .ui-atlas/play-old has the page as it was with animals (built with the same --rooms=), one of those in it too
//   nights     your parties: a night kept with faces in it, and one kept while they were still animals
//   first      a new person's first evening, Who are you?
//
//   node scripts/dev-test/faces-pages.js [settings,places,reveal,first,nights,play] [--sizes=412x760,320x568] [--out=.ui-atlas/faces/pages] [--port=3187] [--root=<another checkout, before>]
//
// all but play need .env.local's own local database, migrated (game-types-world.js's couch goes up on it, and down after) and no server (page-here.js). play needs
// `node scripts/play/build.js --rooms=http://localhost:8791 --out=.ui-atlas/play-faces` first, and wrangler (room-stage.js WRANGLER). One browser at a time. Exit 1 on anything wrong.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PARTS = (args.find((a) => !a.startsWith("--")) ?? "settings,places,reveal,first,nights,play").split(",");
const SIZES = arg("sizes", "412x760,320x568").split(",").map((x) => x.split("x").map(Number));
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "faces", "pages")));
const PORT = Number(arg("port", "3187"));
const ROOMS_AT = 8791;
process.env.BASE = `http://127.0.0.1:${PORT}`;
const { open, BASE } = require("./browser");
const nf = require("./new-fixture");
const { BASES } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/face/draw.ts");
fs.mkdirSync(OUT, { recursive: true });

let [right, wrong] = [0, 0];
const ok = (yes, what, got) => {
  if (yes) right++;
  else wrong++;
  console.log(`${yes ? "PASS" : "FAIL"}  ${what}${yes || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 500)})`}`);
  return yes;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Twelve faces to look at: every kind of base, a few people, and six who never made one. */
const MADE = {
  alex: ["tv.egg.happy.smile", "#5089c9"], riley: ["woman.long.starshades.smile", "#e86f9a"], jordan: ["man.viking.sharp.beard", "#8cc3dc"], sam: ["older.duck.side.mustache", "#8db85e"], casey: ["frog.party.open.tongue", "#6c6fd0"],
  Christopher: ["woman.afro.shades.gum", "#a76bb0"], Priya: ["toast.beanie.glasses.handlebar", "#f2804b"], Jo: [null, "#3f5fc0"], Maximilian: [null, null], Dana: [null, null], Theo: [null, "#a2466b"], Nina: [null, null],
};

/** The maker as it stands: which arrows touch, are small, or are off the screen. */
const arrows = (p) =>
  p.evaluate(() => {
    const all = [...document.querySelectorAll("[data-turn], [data-shuffle], [data-undo], [data-colours], [data-picture-choose], [data-face-done], [data-face-close]")].map((e) => ({ is: e.dataset.turn ?? Object.keys(e.dataset)[0], r: e.getBoundingClientRect() })).filter((x) => x.r.width);
    const out = [];
    for (const [i, a] of all.entries()) {
      if (a.r.left < 0 || a.r.right > innerWidth || a.r.top < 0 || a.r.bottom > innerHeight + 0.5) out.push(`${a.is} is off the screen`);
      if (a.is.match(/-?1$/) && (a.r.width < 44 || a.r.height < 44)) out.push(`${a.is} is ${Math.round(a.r.width)} x ${Math.round(a.r.height)}`);
      for (const b of all.slice(i + 1)) if (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5) out.push(`${a.is} touches ${b.is}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("scrolls sideways");
    return out;
  });
/** The colors: two rows, 44 or more, the last one in sight cut, and yours among them. */
const row = (p) =>
  p.evaluate(() => {
    const box = document.querySelector("[data-colours]"), b = box.getBoundingClientRect(), all = [...box.children].map((e) => [e, e.getBoundingClientRect()]), out = [];
    if (new Set(all.map(([, r]) => Math.round(r.top))).size !== 2) out.push("not two rows");
    if (all.some(([, r]) => r.width < 44 || r.height < 44)) out.push(`${Math.round(all[0][1].width)} x ${Math.round(all[0][1].height)}`);
    const on = all.find(([e]) => e.getAttribute("aria-pressed") === "true")?.[1];
    if (!on || on.left < b.left || on.right > b.right) out.push("yours isn't in sight");
    if (box.scrollLeft < 2 && !all.some(([, r]) => r.left < b.right - r.width * 0.3 && r.right > b.right + r.width * 0.3)) out.push("nothing's cut at the edge");
    return out;
  });
const now = (p) => p.locator("[data-face-maker]").getAttribute("data-face-maker");
const colour = (p) => p.locator('[data-colour][aria-pressed="true"]').getAttribute("data-colour");

/** Every arrow, Shuffle and Undo, on whichever page has the maker up. */
async function walk(p, what) {
  const bad = await arrows(p);
  ok(!bad.length, `${what}: nothing touches, nothing's small, all of it on the screen`, bad);
  const colors = await row(p);
  ok(!colors.length, `${what}: the colors are two rows, a thumb's size, one cut at the edge, yours in sight`, colors);
  const start = await now(p), was = await colour(p);
  for (const part of ["hair", "eyes", "mouth", "base"])
    for (const way of ["1", "-1"]) {
      const a = await now(p);
      await p.locator(`[data-turn="${part}${way}"]`).click();
      if (a === (await now(p))) ok(false, `${what}: ${part} ${way} changed nothing`);
    }
  const seen = new Set();
  for (let i = 0; i < BASES.length; i++) {
    await p.locator('[data-turn="base1"]').click();
    seen.add((await now(p)).split(".")[0]);
  }
  ok(seen.size === BASES.length, `${what}: all ${BASES.length} are there`, [...seen]);
  for (let i = 0; i < 3; i++) {
    await p.locator("[data-shuffle]").click();
    await wait(800);
  }
  await p.locator("[data-shuffle]").click();
  await wait(90);
  await p.locator('[data-turn="eyes1"]').click();
  const stopped = await now(p);
  await wait(900);
  ok((await now(p)) === stopped, `${what}: a tap stops a shuffle where it is`);
  for (let i = 0; i < 90 && (await p.locator("[data-undo]").isEnabled()); i++) await p.locator("[data-undo]").click();
  ok((await now(p)) === start && (await colour(p)) === was, `${what}: Undo goes all the way back`, [start, await now(p)]);
  return start;
}

const PICTURE = () => require("sharp")(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#d8b48a"/><circle cx="300" cy="360" r="170" fill="#8a5a3a"/><rect x="60" y="560" width="480" height="240" rx="120" fill="#35506e"/></svg>`)).png().toBuffer();

const sized = (name, [w, h]) => path.join(OUT, `${name}-${w}x${h}.png`);
const RUN = {
  async settings({ q, ids }) {
    for (const size of SIZES) {
      const at = `settings ${size.join("x")}`;
      await q("DELETE FROM user_pictures WHERE user_id = $1", [ids.alex]);
      await q("UPDATE user_settings SET face = $2, colour = $3 WHERE user_id = $1", [ids.alex, "own:tv.egg.happy.smile", "#5089c9"]);
      const kept = async () => (await q("SELECT s.face, s.colour, EXISTS (SELECT 1 FROM user_pictures p WHERE p.user_id = s.user_id) AS photo FROM user_settings s WHERE s.user_id = $1", [ids.alex]))[0];
      const { page: p, errors, close } = await open({ user: nf.username("alex"), pass: nf.PASSWORD, width: size[0], height: size[1] });
      const shot = (n) => p.screenshot({ path: sized(n, size) });
      const up = async () => {
        await p.locator("[data-your-face]").click();
        await p.locator("[data-face-maker]").waitFor();
        await wait(500);
      };
      try {
        await p.goto(`${BASE}/settings`, { waitUntil: "domcontentloaded" });
        await p.locator("[data-edit-profile]").click({ timeout: 45_000 });
        await p.locator("[data-your-face]:enabled").waitFor();
        await wait(700);
        await shot("settings-list");
        await up();
        await shot("maker");
        ok((await now(p)) === "tv.egg.happy.smile" && (await colour(p)) === "#5089c9", `${at}: it opens on yours`);
        await walk(p, at);
        await p.locator('[data-turn="hair1"]').click();
        await p.locator('[data-colour="#4c8a58"]').click();
        await p.goBack();
        await wait(700);
        ok(!(await p.locator("[data-face-maker]").count()) && (await p.locator("[data-profile-sheet]").count()) === 1, `${at}: Back shuts it, and only it`);
        await up();
        ok((await now(p)) === "tv.egg.happy.smile", `${at}: and it's as you were`);
        await p.locator('[data-turn="eyes1"]').click();
        await p.locator("[data-face-close]").click();
        await wait(500);
        ok((await kept()).face === "own:tv.egg.happy.smile", `${at}: Close keeps nothing`);
        await up();
        await p.locator('[data-turn="base1"]').click();
        await p.locator('[data-turn="eyes-1"]').click();
        await p.locator('[data-colour="#4c8a58"]').click();
        const mine = await now(p);
        await shot("maker-changed");
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        const k = await kept();
        ok(k.face === `own:${mine}` && k.colour === "#4c8a58", `${at}: That's me keeps the face and its color`, k);
        await wait(900);
        ok((await p.locator("[data-your-face] [data-seed]").getAttribute("data-seed")) === mine, `${at}: and you're wearing it`);
        await up();
        await p.locator("[data-picture-input]").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await PICTURE() });
        await p.locator("[data-face-photo]").waitFor();
        await wait(400);
        await shot("maker-photo");
        ok(!(await p.locator("[data-turn]").count()) && (await p.locator("[data-face-drawn]").count()) === 1, `${at}: with a photo on there are no arrows, and your drawn face is beside the camera`);
        const bad = await arrows(p);
        ok(!bad.length, `${at}: nothing touches with a photo on`, bad);
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        const withPhoto = await kept();
        ok(withPhoto.photo && withPhoto.face === `own:${mine}`, `${at}: the photo's kept, and the face under it`, withPhoto);
        await wait(700);
        await up();
        ok((await p.locator("[data-face-photo]").count()) === 1, `${at}: it opens on the photo`);
        await p.locator('[data-colour="#c2418c"]').click();
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        const painted = await kept();
        ok(painted.photo && painted.colour === "#c2418c", `${at}: a color changed under a photo leaves the photo`, painted);
        await wait(700);
        await up();
        await p.locator("[data-face-drawn]").click();
        ok((await now(p)) === mine && (await p.locator("[data-turn]").count()) === 8, `${at}: a tap on it, and you're drawn again`);
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        const drawn = await kept();
        ok(!drawn.photo && drawn.face === `own:${mine}`, `${at}: and the photo's gone`, drawn);
        ok(!errors.filter((e) => !/Failed to load resource|ERR_/.test(e)).length, `${at}: the page threw nothing`, errors);
        // Somebody trying: straight to the server.
        const put = (body) => p.evaluate(async (b) => (await fetch("/api/me/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).status, body);
        for (const face of ["own:bot.none.open.flat", "bot", "own:cat.long.open.smile", 'own:cat.duck.shades.<script>alert(1)</script>', `own:${"a".repeat(1000)}`, "animal:fox", 7, {}, ["own:cat.duck.shades.gum"]]) ok((await put({ face })) === 400, `${at}: ${JSON.stringify(face).slice(0, 44)} is refused`);
        for (const c of ["#e0b23a", "#123456", "red", 'x"/>']) ok((await put({ colour: c })) === 400, `${at}: ${c} is refused as a color`);
        ok((await kept()).face === drawn.face, `${at}: and nothing's changed`);
      } catch (e) {
        ok(false, `${at} ran to its end`, String(e.message).slice(0, 400));
        await shot("stopped");
      } finally {
        await close();
      }
    }
  },

  async places({ q, ids, world }) {
    const chat = [["riley", "Who had Dana going home??"], ["sam", "I told you he was playing both sides"], ["alex", "you told NOBODY sam"], ["jordan", "screenshot or it didn’t happen"], ["Jo", "Tonight’s going to be so good"], ["Theo", "Snacks at 8"]];
    for (const [i, [w, text]] of chat.entries()) await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at) VALUES ($1, $2, $3, $4, 'message', $5, now() - make_interval(mins => $6))", [world.couchId, world.seasonId, ids[w], w, text, 60 - i * 7]).catch((e) => i || console.log(`  chat: ${e.message}`));
    const S = `/show/${world.seasonId}`;
    const PAGES = [
      ["home", "/home", null], ["games", `${S}/games`, null], ["tonight", `${S}/tonight`, null], ["episodes", `${S}/episodes`, null], ["chat", "/chat", null], ["show-chat", `${S}/chat`, null],
      ["table", `${S}/game/${world.leagues.W1}`, null], ["outlast", `${S}/game/${world.leagues.W3}`, null], ["pool", `${S}/game/${world.leagues.W2}`, null], ["settings", "/settings", null], ["games-page", "/games", null],
      ["bell", "/home", async (p) => p.locator("[data-bell], [data-notes-bell], [aria-label^='Notifications']").first().click({ timeout: 6000 })],
    ];
    const tab = (name) => async (p) => {
      await p.locator("button, [role=tab]").filter({ hasText: new RegExp(`^${name}$`, "i") }).first().click({ timeout: 6000 });
      await wait(700);
      await p.locator("[data-race-line]").nth(3).evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    };
    PAGES.push(["standings", `${S}/game/${world.leagues.W1}`, tab("Standings")], ["pool-standings", `${S}/game/${world.leagues.W2}`, tab("Standings")], ["h2h", `${S}/game/${world.leagues.W4}`, tab("Matchup")], ["scores", `${S}/game/${world.leagues.W1}`, tab("Scores")]);
    const size = SIZES[0];
    for (const [w_, h] of SIZES) {
      const { page: p, errors, close } = await open({ user: nf.username("alex"), pass: nf.PASSWORD, width: w_, height: h, motion: "reduce" });
      try {
        for (const [name, url, act] of PAGES) {
          await p.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded" });
          await p.waitForLoadState("networkidle", { timeout: 25_000 }).catch(() => {});
          await wait(1200);
          if (act) await act(p).then(() => wait(900), (e) => console.log(`  ${name}: ${String(e.message).split("\n")[0]}`));
          await p.screenshot({ path: sized(`at-${name}`, [w_, h]) });
          if (w_ === size[0] && name !== "bell") await p.screenshot({ path: sized(`whole-${name}`, [w_, h]), fullPage: true });
          const x = await p.evaluate(() => ({ drawn: document.querySelectorAll('img[src^="data:image/svg"]').length, broken: [...document.images].filter((i) => i.src.startsWith("data:") && i.complete && !i.naturalWidth).length, old: document.querySelectorAll('img[src*="/art/faces/"]').length, wide: document.documentElement.scrollWidth - innerWidth }));
          ok(!x.broken && !x.old && x.wide <= 0, `${name} ${w_}: ${x.drawn} faces drawn, no animal left, nothing broken`, x);
        }
        ok(!errors.filter((e) => !/Failed to load resource|ERR_/.test(e)).length, `places ${w_}: the pages threw nothing`, errors.slice(0, 3));
        // The couch's own colors are the same on every page: what each one's in on Home, and in a game.
        const inColor = async (url) => {
          await p.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded" });
          await p.waitForLoadState("networkidle", { timeout: 25_000 }).catch(() => {});
          await wait(900);
          return p.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-face-of][data-seed]")].map((e) => [e.dataset.faceOf, `${e.dataset.seed} ${/fill='(%23[0-9a-f]{6})'/.exec(e.querySelector("img")?.getAttribute("src") ?? "")?.[1]}`])));
        };
        if (w_ === size[0]) {
          const all = [];
          for (const u of ["/home", `${S}/games`, `${S}/tonight`, `${S}/chat`, "/chat", `${S}/game/${world.leagues.W1}`]) all.push([u, await inColor(u)]);
          const seen = new Map(), moved = [];
          for (const [u, m] of all) for (const [id, x] of Object.entries(m)) (seen.has(id) && seen.get(id) !== x ? moved.push(`${id.slice(0, 6)} on ${u}: ${x}, was ${seen.get(id)}`) : seen.set(id, x));
          ok(seen.size >= 9 && !moved.length, `${seen.size} people are the same face in the same color on six pages`, moved);
        }
      } finally {
        await close();
      }
    }
  },

  // Sam is two behind: Episode 5's reveal, slide by slide.
  async reveal({ q, ids, world }) {
    const S = `/show/${world.seasonId}`;
    for (const [w_, h] of SIZES) {
      const sam = await open({ user: nf.username("sam"), pass: nf.PASSWORD, width: w_, height: h, motion: "reduce" });
      try {
        const p = sam.page;
        await q("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [ids.sam, world.seasonId]);
        await p.goto(`${BASE}${S}/tonight?page=reveal&ep=5&watched=1`, { waitUntil: "domcontentloaded" });
        const stage = p.locator("[data-stage]").first();
        await stage.waitFor({ timeout: 20_000 });
        for (let i = 1; i <= 9 && (await stage.count()); i++) {
          await wait(1500);
          await p.screenshot({ path: sized(`reveal-${i}`, [w_, h]) });
          await require("./browser").tapStage(stage).catch(() => {});
        }
        ok(true, `reveal ${w_}: walked`);
      } catch (e) {
        ok(false, `reveal ${w_} ran`, `${sam.page.url()} ${String(e.message).slice(0, 300)}`);
        await sam.page.screenshot({ path: sized("reveal-stopped", [w_, h]) });
      } finally {
        await sam.close();
      }
    }
  },

  async first({ q, settings }) {
    await settings("open");
    for (const size of SIZES) {
      const { page: p, errors, close } = await open({ width: size[0], height: size[1] });
      try {
        await p.addInitScript(() => localStorage.getItem("gys-play:me") || localStorage.setItem("gys-play:me", JSON.stringify({ name: "Theo", animal: "owl", colour: "#e86f9a" })));
        await p.goto(`${BASE}/start/2`, { waitUntil: "domcontentloaded" });
        await p.locator("[data-you-face]").waitFor({ timeout: 45_000 });
        await wait(700);
        await p.screenshot({ path: sized("first-evening", size) });
        await p.locator("[data-you-face]").click();
        await p.locator("[data-face-maker]").waitFor();
        await wait(500);
        await p.screenshot({ path: sized("first-evening-maker", size) });
        await walk(p, `first ${size.join("x")}`);
        await p.locator('[data-turn="base1"]').click();
        const mine = await now(p);
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        await p.reload({ waitUntil: "domcontentloaded" });
        await p.locator("[data-you-face]").waitFor({ timeout: 45_000 });
        ok((await p.locator("[data-you]").first().getAttribute("data-you")) === mine, `first ${size.join("x")}: gone to Google and back, and it's still your face`);
        // The account it makes has that face, and the photo they'd put over it.
        const name = `Zt Face ${size[0]}`, login = `ztface${size[0]}`;
        await q('DELETE FROM "user" WHERE username = $1', [login]);
        await p.locator("[data-you-face]").click();
        await p.locator("[data-picture-input]").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await PICTURE() });
        await p.locator("[data-face-photo]").waitFor();
        await p.locator("[data-face-done]").click();
        await p.locator("[data-face-page]").waitFor({ state: "detached" });
        await p.locator("#you-name").fill(name);
        await p.locator("#you-password").fill("zt-pass-12345");
        await p.locator("[data-who-go]").click();
        let made = null;
        for (let i = 0; i < 40 && !made?.photo; i++) {
          await wait(500);
          [made] = await q('SELECT s.face, s.colour, EXISTS (SELECT 1 FROM user_pictures x WHERE x.user_id = u.id) AS photo FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.username = $1', [login]);
        }
        ok(made?.face === `own:${mine}` && made.photo, `first ${size.join("x")}: the account that's made has the face they made, and their photo over it`, made);
        await q('DELETE FROM "user" WHERE username = $1', [login]);
        ok(!errors.filter((e) => !/Failed to load resource|ERR_/.test(e)).length, `first ${size.join("x")}: the page threw nothing`, errors);
      } catch (e) {
        ok(false, `first ${size.join("x")} ran to its end`, String(e.message).slice(0, 300));
      } finally {
        await close();
      }
    }
  },

  async nights({ q, ids }) {
    const { codeOf } = require("./face-of");
    const now = Date.now(), who = ["Mo", "Alex", "Bea", "Priya", "Kit"];
    const night = (letters, at, person) => ({
      letters, started: at - 3 * 3_600_000, at, event: "401873137", mode: "live", starts: at - 3 * 3_600_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]], score: [24, 17], end: "final", played: true, right: 5, of: 9,
      best: { what: "There was a touchdown", said: "Yes", pc: 22, win: 71 },
      people: who.map((name, i) => ({ name, ...person(name, i), colour: ["#f5e3bf", "#5089c9", "#e86f9a", "#307609", "#f2804b"][i], points: 290 - i * 22, place: i + 1, ...(name === "Alex" && { you: true }) })),
    });
    await q("DELETE FROM kept_nights WHERE user_id = $1", [ids.alex]);
    for (const [letters, at, person] of [["KQRM", now - 3_600_000, (name) => ({ face: codeOf(name) })], ["BCDF", now - 30 * 3_600_000, (_, i) => ({ animal: ["bear", "fox", "owl", "polar-bear", "cat"][i] })]]) {
      const n = night(letters, at, person);
      await q("INSERT INTO kept_nights (user_id, letters, started, night, over) VALUES ($1, $2, to_timestamp($3 / 1000.0), $4, true)", [ids.alex, letters, n.started, JSON.stringify(n)]);
    }
    for (const size of SIZES) {
      const { page: p, errors, close } = await open({ user: nf.username("alex"), pass: nf.PASSWORD, width: size[0], height: size[1], motion: "reduce" });
      try {
        await p.goto(`${BASE}/parties`, { waitUntil: "domcontentloaded" });
        await p.locator("[data-night]").nth(1).waitFor({ timeout: 45_000 });
        await wait(700);
        await p.screenshot({ path: sized("parties", size) });
        const here = await p.evaluate(() => JSON.parse(localStorage.getItem("gys-play:who") ?? "null"));
        ok(/^[a-z]+(\.[a-z]+){3}$/.test(here?.face ?? ""), `nights ${size.join("x")}: the app has written down who's signed in, by their face`, here);
        for (const [i, what] of ["with faces", "with animals"].entries()) {
          await p.locator("[data-night]").nth(i).click();
          await p.locator("[data-podium]").waitFor();
          await wait(900);
          await p.screenshot({ path: sized(`night-${i + 1}`, size) });
          const pets = await p.locator("[data-night-open] [data-pet]").evaluateAll((xs) => xs.map((x) => x.dataset.pet));
          const x = await p.evaluate(() => ({ broken: [...document.images].filter((e) => e.complete && !e.naturalWidth).length, old: document.querySelectorAll('img[src*="/art/faces/"]').length }));
          ok(pets.length >= 3 && pets.every((y) => /^[a-z]+(\.[a-z]+){3}$/.test(y)) && !x.old, `nights ${size.join("x")}: a night kept ${what} has everybody's face on it`, [pets, x]);
          await p.goBack();
          await wait(700);
        }
        ok(!errors.filter((e) => !/Failed to load resource|ERR_/.test(e)).length, `nights ${size.join("x")}: the page threw nothing`, errors);
      } catch (e) {
        ok(false, `nights ${size.join("x")} ran to its end`, String(e.message).slice(0, 300));
      } finally {
        await close();
      }
    }
  },

  async play() {
    const { rooms, Phone } = require("./room-stage");
    const { serve } = require("../play/serve");
    const { codeOf } = require("./face-of");
    const dir = path.resolve(".ui-atlas/play-faces");
    const page = await serve({ port: 0, dir, rooms: true });
    const site = new URL(page.url).origin;
    const before = fs.existsSync(path.resolve(".ui-atlas/play-old", "rooms.html")) ? await serve({ port: 0, dir: path.resolve(".ui-atlas/play-old"), rooms: true }) : null;
    const r = await rooms({ port: ROOMS_AT, sites: [site, ...(before ? [new URL(before.url).origin] : [])] });
    const NAMES = ["Mo", "Bea", "Priya", "Kit", "Lou", "Christopher", "Nan", "Ari", "Dee", "Tomas", "Ines"];
    try {
      for (const size of SIZES) {
        const at = `play ${size.join("x")}`;
        const { page: p, errors, close } = await open({ width: size[0], height: size[1] });
        const shot = (n) => p.screenshot({ path: sized(n, size) });
        const tap = (sel) => p.locator(sel).first().evaluate((e) => e.click());
        await p.context().route(/espn\.com|espncdn\.com/, (route) => route.abort());
        try {
          // A phone from when people were animals.
          await p.addInitScript(() => localStorage.getItem("gys-play:me") || localStorage.setItem("gys-play:me", JSON.stringify({ animal: "owl", colour: "#e86f9a", name: "" })));
          await p.goto(`${site}/play`);
          await p.locator("[data-me]:enabled").waitFor();
          await wait(900);
          await shot("play-door");
          ok((await p.locator("[data-name]").getAttribute("placeholder")) === "Quick Rose" && /^[a-z]+(\.[a-z]+){3}$/.test(await p.locator("[data-me]").getAttribute("data-me")), `${at}: a phone from before has a face, and its color's name`);
          await tap("[data-me]");
          await p.locator("[data-face-maker]").waitFor();
          await wait(500);
          await shot("play-maker");
          ok(!(await p.locator("[data-picture-choose]").count()), `${at}: no camera here`);
          const had = await walk(p, at);
          await p.locator('[data-turn="base1"]').click();
          await p.goBack();
          await wait(400);
          ok(!(await p.locator("[data-face-maker]").count()) && (await p.locator("[data-me]").getAttribute("data-me")) === had && (await p.locator("[data-code-box]").count()) === 1, `${at}: Back leaves you as you were, at the door`);
          await tap("[data-me]");
          await p.locator("[data-face-maker]").waitFor();
          await p.locator('[data-turn="base1"]').click();
          await p.locator('[data-colour="#3f5fc0"]').click();
          const mine = await now(p);
          await p.locator("[data-face-done]").click();
          await wait(500);
          ok((await p.locator("[data-me]").getAttribute("data-me")) === mine && (await p.evaluate(() => history.state?.face ?? null)) === null, `${at}: That's me, and nothing left on the way back`);
          const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("gys-play:me")));
          ok(kept.face === mine && kept.drawn.startsWith("data:image/svg+xml,") && kept.animal === "owl", `${at}: kept, with a picture for the front page and an animal for a page from before`);
          await p.locator("[data-name]").fill("Sam");
          await tap('[data-bar="start-one"]');
          await p.locator("[data-watching]").first().waitFor();
          await tap("[data-watching]");
          await p.locator("[data-lobby]").waitFor();
          const code = await p.locator("[data-letters]").first().getAttribute("data-letters");
          for (const [i, name] of NAMES.entries()) await new Phone(r, { ip: `10.4.${size[0] % 200}.${i + 1}`, name, ...(i === 3 ? { animal: "penguin" } : { face: i ? codeOf(name) : "woman.afro.shades.gum" }), colour: ["#e86f9a", "#8db85e", "#f2804b", "#a76bb0", "#8cc3dc", "#a2466b", "#b7dcab", "#c9654a", "#c9a4e2", "#8590a6", "#f7bd95"][i] }).join(code);
          await wait(2500);
          await shot("lobby");
          const pets = await p.locator("[data-pet]").evaluateAll((xs) => new Set(xs.map((x) => x.dataset.pet)).size);
          ok(pets >= 12, `${at}: twelve in the lobby, each their own face`, pets);
          ok(!(await p.locator('img[src*="/a/owl.svg"], img[src*="/a/penguin.svg"]').count()), `${at}: nobody's an animal, whatever their page is`);
          ok(!errors.filter((e) => !/Failed to load|ERR_/.test(e)).length, `${at}: the page threw nothing`, errors.slice(0, 3));
          // Somebody whose page has been open since they were animals comes in by the letters.
          if (before && size === SIZES[0]) {
            const o = await open({ width: size[0], height: size[1] });
            await o.page.context().route(/espn\.com|espncdn\.com/, (route) => route.abort());
            await o.page.addInitScript(() => localStorage.setItem("gys-play:me", JSON.stringify({ animal: "penguin", colour: "#e86f9a", name: "" })));
            await o.page.goto(`${new URL(before.url).origin}/play`);
            await o.page.locator("[data-code-box]").fill(code);
            await o.page.waitForSelector('[data-door="found"]');
            await o.page.locator('[data-bar="join"]').first().evaluate((e) => e.click());
            await o.page.locator("[data-lobby]").waitFor();
            await wait(2500);
            await o.page.screenshot({ path: sized("lobby-old-page", size) });
            const seen = await o.page.evaluate(() => ({ pets: document.querySelectorAll("[data-pet]").length, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).length }));
            ok(seen.pets >= 13 && !seen.broken, `${at}: a page from before is in the same room, and everybody's drawn on it`, seen);
            const mates = await p.locator("[data-pet]").evaluateAll((xs) => xs.map((x) => x.dataset.pet));
            ok(mates.length >= 13 && mates.every((x) => /^[a-z]+(\.[a-z]+){3}$/.test(x)), `${at}: and everybody on ours has a face, that one too`, mates);
            ok(!o.errors.filter((e) => !/Failed to load|ERR_/.test(e)).length, `${at}: the page from before threw nothing`, o.errors.slice(0, 3));
            await o.close();
          }
          // And the bots, by yourself.
          await p.goto(`${site}/play`);
          await p.locator("[data-me]:enabled").waitFor();
          await wait(600);
          const alone = p.locator('[data-bar="alone"], [data-bar="play"], [data-alone]').first();
          if (await alone.count()) {
            await alone.evaluate((e) => e.click());
            await wait(3500);
            await shot("play-bots");
          }
        } catch (e) {
          ok(false, `${at} ran to its end`, String(e.message).slice(0, 400));
          await shot("play-stopped");
        } finally {
          await close();
        }
      }
      // A hundred on one page: how long they take to be drawn, beside a hundred of the files they were.
      const { page: p, close } = await open({ width: 412, height: 760 });
      try {
        const { faceUri } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/new/ui/face-art.ts");
        const { SPREAD } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/people.ts");
        const drawn = Array.from({ length: 100 }, (_, i) => faceUri(codeOf(`crowd-${i}`), SPREAD[i % SPREAD.length], 34));
        await p.goto(`${site}/play`);
        await p.locator("[data-me]:enabled").waitFor();
        const time = (srcs) =>
          p.evaluate(async (list) => {
            const box = document.createElement("div");
            document.body.append(box);
            const from = performance.now();
            const all = list.map((s) => Object.assign(new Image(34, 34), { src: s }));
            box.append(...all);
            await Promise.all(all.map((i) => i.decode()));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const ms = performance.now() - from;
            box.remove();
            return Math.round(ms);
          }, srcs);
        const ANIMALS = "dog cat fox bear panda koala tiger lion cow pig frog monkey rabbit mouse hamster wolf unicorn owl penguin chick".split(" ");
        await time(["/play/a/owl.svg"]);
        const files = await time(Array.from({ length: 100 }, (_, i) => `${site}/play/a/${ANIMALS[i % 20]}.svg`));
        const [first, again] = [await time(drawn), await time(drawn)];
        console.log(`      a hundred faces, on the page and painted: ${first} ms the first time, ${again} ms after; a hundred animals (twenty files) ${files} ms. Their code: ${(drawn.join("").length / 1024).toFixed(0)} KB in memory`);
        ok(first < 400, "a hundred faces are drawn in well under half a second", first);
      } finally {
        await close();
      }
    } finally {
      await page.close();
      await before?.close();
      await r.close();
    }
  },
};

(async () => {
  const app = PARTS.some((x) => x !== "play");
  let s = null, pool = null, W = null, was = null;
  try {
    if (app) {
      // (Before anything of the app's is loaded: the address it signs people in at is this one.)
      s = await require("./page-here").serve({ port: PORT });
      const { Pool } = require("pg");
      if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
      pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
      const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
      W = require("./game-types-world");
      const world = await W.up(pool, { state: "mid", through: 6 });
      const ids = { ...world.users, ...(await require("./more-people").add(pool, world, { people: 11 })) };
      for (const [k, [face, col]] of Object.entries(MADE)) if (ids[k]) await q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3", [ids[k], face && `own:${face}`, col]);
      await q("DELETE FROM user_pictures WHERE user_id = ANY($1)", [Object.values(ids)]);
      const settings = async (mode) => {
        was ??= await q("SELECT value FROM app_settings WHERE key = 'signups'").catch(() => null);
        await q("INSERT INTO app_settings (key, value) VALUES ('signups', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [JSON.stringify(mode)]).catch((e) => console.log(`  signups: ${e.message}`));
      };
      for (const part of PARTS.filter((x) => x !== "play")) await RUN[part]({ q, ids, world, settings }).catch((e) => ok(false, `${part} ran to its end`, String(e.stack ?? e).slice(0, 600)));
    }
    if (PARTS.includes("play")) await RUN.play();
  } catch (e) {
    ok(false, "it ran to its end", String(e.stack ?? e).slice(0, 900));
  } finally {
    await s?.close().catch(() => {});
    if (was) await (was.length ? pool.query("UPDATE app_settings SET value = $1 WHERE key = 'signups'", [JSON.stringify(was[0].value)]) : pool.query("DELETE FROM app_settings WHERE key = 'signups'"));
    if (W) await W.down(pool).catch((e) => console.error("down:", e.message));
    await pool?.end().catch(() => {});
  }
  console.log(`${right} right, ${wrong} wrong. ${OUT}`);
  process.exit(wrong ? 1 : 0);
})();
