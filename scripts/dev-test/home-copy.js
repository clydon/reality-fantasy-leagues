// Dev-only: Home on a local copy of production's backup, as each person on its biggest couch (docs/RELEASE-4.1.md): real seasons, faces and art,
// which no made-up world has. Two uses:
//
//   node scripts/dev-test/home-copy.js same --db=restore_<name> --port=<old build> --with=<new build> [--heights=844,667] [--shots=<dir>]
//       the older Home drawn by both builds on the same copy at the same minute, the whole page, dot for dot; the pictures of one that differs are
//       kept, with what differs in red. Their switch for the new one is put off first. --pages=tonight,games,episodes,cast,chat,game: those pages of
//       each show on their Home (--shows=4, a game each; --who=1,2,3) after it; an Episodes page has nothing drawn beside it
//       (On a fresh copy, run it twice: a first visit can catch a mark up, and the build opened second is without what that takes away)
//   node scripts/dev-test/home-copy.js look --db=restore_<name> --port=<build> --shots=<dir> [--who=1,2,3] [--heights=844] [--light]
//       the new Home, turned on as they'd turn it on (Settings): every channel of the row in turn, what each says, then the page under
//       the first view, whole; anything cut short, wider than the phone, with no picture, or an error. Then turned off again: the older Home,
//       word for word as before. They're left on the new one, as somebody who has never touched the switch
//   node scripts/dev-test/home-copy.js walk --db=restore_<name> --port=<build> --shots=<dir> [--who=1,2,3]
//       Channels used: into each show and back to the same channel, I've seen it on a show only watched (and Undo) and on one played (its
//       reveal, which asks), who's where, a question asked, On the couch and its ways in. It writes to the copy
//
// Needs the server(s) up on that copy (a restore_ database on this machine: scripts/restore-leagues.js); its sessions go when it ends. The
// pictures have real people's faces and names in them: they stay on this machine, never committed. Prints people by number. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { onScreen, open } = require("./browser");
const { newHome, olderHome } = require("./older-home");

const mode = process.argv[2];
const args = process.argv.slice(3);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const db = arg("db", "");
if (!["same", "look", "walk"].includes(mode) || !/^restore_\w+$/.test(db)) throw new Error("same, look or walk, --db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${db}`;
const at = (port) => `http://localhost:${port}`;
const heights = arg("heights", mode === "same" ? "844,667" : "844").split(",").map(Number);
const SHOTS = arg("shots", ".ui-atlas/home-copy");
const NL = String.fromCharCode(10);
// A show's colour is read from a picture the page may already hold without leave to read it, and falls back to a stock one: known, on the older Home
// too (docs/design-round/hub-channels.md, "Left").
const real = (errors) => errors.filter((e) => !/blocked by CORS policy|net::ERR_FAILED https:\/\/image\.tmdb\.org/.test(e));
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };

/** The page's words and pictures have stood still for a second and a half, and its reads are in. */
async function settled(page, quiet) {
  await quiet(700, 30000);
  let last = "";
  for (let since = Date.now(), t0 = since; Date.now() - since < 1500 && Date.now() - t0 < 30000; await page.waitForTimeout(150)) {
    const now = await page.evaluate(() => document.body.innerText + [...document.images].filter((i) => !i.complete).length);
    if (now !== last || now.trim().length < 150) { last = now; since = Date.now(); }
  }
}

/** How many dots differ between two pictures, and a picture of them. */
const differ = (page, a, b) =>
  page.evaluate(async ([x, y]) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `data:image/png;base64,${s}`; });
    const [i, j] = [await load(x), await load(y)];
    if (i.width !== j.width || i.height !== j.height) return { size: `${i.width}x${i.height} and ${j.width}x${j.height}`, n: -1 };
    const of = (im) => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); return [c, g, g.getImageData(0, 0, im.width, im.height)]; };
    const [c, g, p] = of(i);
    const q = of(j)[2];
    let n = 0;
    let top = -1;
    let foot = -1;
    for (let k = 0; k < p.data.length; k += 4)
      if (Math.abs(p.data[k] - q.data[k]) + Math.abs(p.data[k + 1] - q.data[k + 1]) + Math.abs(p.data[k + 2] - q.data[k + 2]) > 12) {
        n++;
        const row = Math.floor(k / 4 / i.width);
        if (top < 0) top = row;
        foot = row;
        p.data[k] = 255; p.data[k + 1] = p.data[k + 2] = 0;
      }
    if (n) g.putImageData(p, 0, 0);
    return { n, top: top / 2, foot: foot / 2, png: n ? c.toDataURL("image/png").split(",")[1] : null };
  }, [a.toString("base64"), b.toString("base64")]);

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const tokens = [];
  fs.mkdirSync(SHOTS, { recursive: true });
  try {
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const people = await q(`SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY u."createdAt"`, [couch]);
    const signIn = async (id) => {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
      tokens.push(token);
      return `${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    };
    const phone = async (id, port, height, o = {}) => {
      const b = await open({ width: 390, height, ...o });
      onScreen(b.page);
      await b.page.context().addCookies([{ name: "better-auth.session_token", value: await signIn(id), url: at(port) }, { name: "gys_tour", value: "off", url: at(port) }]);
      return b;
    };

    if (mode === "same") {
      await olderHome(c, people.map((p) => p.id));
      const ports = [arg("port", ""), arg("with", "")];
      const kinds = arg("pages", "").split(",").filter(Boolean);
      const whom = arg("who", "").split(",").filter(Boolean).map(Number);
      for (const [i, p] of people.entries()) {
        if (whom.length && !whom.includes(i + 1)) continue;
        const pages = [["Home", "/home"]];
        if (kinds.length) {
          const home = await (await fetch(`${at(ports[0])}/api/me/home`, { headers: { cookie: `better-auth.session_token=${await signIn(p.id)}` } })).json();
          for (const s of home.shows.slice(0, Number(arg("shows", "4")))) {
            const id = s.seasonId ?? s.id;
            const game = (await q("SELECT l.id FROM leagues l JOIN league_memberships m ON m.league_id = l.id JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.deleted_at IS NULL AND m.user_id = $1 AND ss.id = $2 ORDER BY l.id LIMIT 1", [p.id, id]))[0]?.id;
            for (const k of kinds) if (k !== "game" || game) pages.push([`show ${home.shows.indexOf(s) + 1}, ${k}`, k === "game" ? `/show/${id}/game/${game}` : `/show/${id}/${k}`]);
          }
        }
        for (const [name, path_] of pages) for (const h of heights) {
          const what = name === "Home" ? "" : `${name}, `;
          // One minute for both, so "in 3 minutes" and a loop's place are the same on each.
          const now = Date.now();
          const got = [];
          for (const port of ports) {
            const b = await phone(p.id, port, h, { motion: "reduce" });
            await b.page.clock.setFixedTime(now);
            await b.page.context().addCookies([{ name: "gys_beside", value: "off", url: at(port) }]);
            await b.page.goto(`${at(port)}${path_}`, { waitUntil: "load" });
            await settled(b.page, b.quiet);
            // All the way down and back, so whatever loads as it's reached is there.
            const long = await b.page.evaluate(() => document.documentElement.scrollHeight);
            for (let y = 0; y < long; y += h) { await b.page.evaluate((v) => scrollTo(0, v), y); await b.page.waitForTimeout(80); }
            await b.page.evaluate(() => scrollTo(0, 0));
            await settled(b.page, b.quiet);
            got.push({ words: await b.page.evaluate(() => document.body.innerText), first: await b.page.screenshot(), whole: await b.page.screenshot({ fullPage: true }), hub: name === "Home" ? await b.page.locator("[data-hub]").getAttribute("data-hub") : name, errors: b.errors });
            if (got.length === 2) {
              const [was, is] = got.map((g) => g.words.split(NL));
              say(got[0].words === got[1].words, `person ${i + 1}, ${what}${h}: the same words (${got[0].words.length} letters; ${got[0].hub}, ${got[1].hub})${got[0].words === got[1].words ? "" : `: gone ${JSON.stringify(was.filter((x) => !is.includes(x)).slice(0, 6))}, new ${JSON.stringify(is.filter((x) => !was.includes(x)).slice(0, 6))}`}`);
              for (const k of ["first", "whole"]) {
                const d = await differ(b.page, got[0][k], got[1][k]);
                // A scaled picture's edge can round a few dots another way from one drawing to the next, on one build too.
                say(d.n >= 0 && d.n < 300, `person ${i + 1}, ${what}${h}, ${k === "first" ? "the first view" : `the whole page, ${long} px`}: ${d.n === 0 ? "the same picture" : d.n > 0 && d.n < 300 ? `the same picture, but for ${d.n} dots on a picture's edge` : d.size ? `sizes ${d.size}` : `${d.n} dots differ, ${d.top} to ${d.foot} px down`}`);
                if (d.n) for (const [n, png] of [["old", got[0][k]], ["new", got[1][k]], ["diff", d.png && Buffer.from(d.png, "base64")]]) if (png) fs.writeFileSync(path.join(SHOTS, `same-p${i + 1}-${name === "Home" ? "" : `${name.replace(/\W+/g, "-")}-`}${h}-${k}-${n}.png`), png);
              }
              say(got[1].errors.length <= got[0].errors.length, `person ${i + 1}, ${what}${h}: no error the old one hasn't (${got[1].errors.length})${got[1].errors.length > got[0].errors.length ? ` ${got[1].errors[0]}` : ""}`);
            }
            await b.close();
          }
        }
      }
    } else if (mode === "walk") {
      const port = arg("port", "");
      for (const n of arg("who", people.map((_, i) => i + 1).join(",")).split(",").map(Number)) {
        const me = people[n - 1].id;
        await q("INSERT INTO user_settings (user_id, hub) VALUES ($1, 'channels') ON CONFLICT (user_id) DO UPDATE SET hub = 'channels'", [me]);
        const { page, quiet, errors, close } = await phone(me, port, 844);
        let k = 0;
        const snap = (s) => page.screenshot({ path: path.join(SHOTS, `walk-p${n}-${String(++k).padStart(2, "0")}-${s}.png`) });
        const home = async () => { await page.goto(`${at(port)}/home`, { waitUntil: "load" }); await page.locator("[data-channels]").waitFor({ timeout: 60000 }); await settled(page, quiet); };
        const on = () => page.locator("[data-channel]").getAttribute("data-channel");
        const tune = async (id) => { const t = page.locator(`[data-tile="${id}"]`); await t.scrollIntoViewIfNeeded(); if ((await on()) !== id) await t.tap(); await page.waitForTimeout(800); };
        const words = (sel) => page.locator(sel).first().innerText().then((x) => x.replace(/\s*\n\s*/g, " | ").slice(0, 260));
        await home();
        const tiles = await page.locator('[data-tile]:not([data-tile="finished"])').evaluateAll((es) => es.map((e) => e.dataset.tile));
        for (const id of tiles) {
          await tune(id);
          const name = await page.locator("[data-stage]").getAttribute("aria-label");
          await page.locator(`[data-tile="${id}"]`).tap();
          await page.waitForURL((u) => !/\/home$/.test(u.pathname), { timeout: 60000 }).catch(() => {});
          await settled(page, quiet);
          await page.waitForTimeout(1500);
          const there = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/g, "#");
          await snap("in");
          await page.goBack();
          await page.locator("[data-channels]").waitFor({ timeout: 60000 }).catch(() => {});
          await page.waitForTimeout(900);
          say(!/^\/home/.test(there) && (await on().catch(() => null)) === id, `person ${n}: into ${name} (${there}) and back to it`);
        }
        // I've seen it, on one only watched, then on one played.
        const mark = async (id) => (await q("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [me, id]))[0]?.n;
        for (const kind of ["here", "reveal"]) {
          await home();
          let id = null;
          for (const t of tiles) { await tune(t); if (await page.locator(`[data-seen="${kind}"]`).count()) { id = t; break; } }
          if (!id) { console.log(`      person ${n}: nothing with I've seen it, ${kind}`); continue; }
          const was = await mark(id);
          await page.locator(`[data-seen="${kind}"]`).tap();
          if (kind === "here") {
            for (let i = 0; i < 40 && (await mark(id)) === was; i++) await page.waitForTimeout(250);
            await snap("seen-here");
            say((await mark(id)) === was + 1, `person ${n}: I've seen it on a show only watched: ${was} to ${await mark(id)}. ${await words("[data-stage]")}`);
            await page.waitForTimeout(600);
            await page.getByRole("button", { name: "Undo" }).tap({ timeout: 6000 }).catch(() => {});
            for (let i = 0; i < 40 && (await mark(id)) !== was; i++) await page.waitForTimeout(250);
            say((await mark(id)) === was, `person ${n}: Undo puts it back`);
          } else {
            await page.waitForURL(/page=reveal/, { timeout: 60000 }).catch(() => {});
            await page.waitForTimeout(3000);
            await snap("seen-played");
            say(/page=reveal/.test(page.url()) && (await mark(id)) === was, `person ${n}: on a show played it's the reveal, which has moved nothing yet`);
          }
        }
        // Who's where on each show, and the first question that may be asked.
        await home();
        let asked = false;
        for (const t of tiles) {
          await tune(t);
          const line = page.locator("[data-where]:not([data-where='solo'])");
          if (!(await line.count())) continue;
          await line.tap();
          await page.locator("[role=dialog][data-open]").first().waitFor({ timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(700);
          console.log(`      person ${n}, who's where: ${await words("[role=dialog][data-open]")}`);
          await snap("where");
          const ask = page.locator("[role=dialog][data-open] [data-ask]").first();
          if (!asked && (await ask.count())) {
            await ask.tap();
            await page.waitForTimeout(1200);
            await snap("ask");
            console.log(`      person ${n}, ask: ${await words("[role=dialog][data-open] >> nth=-1")}`);
            asked = true;
          }
          for (let i = 0; i < 3 && (await page.locator("[role=dialog][data-open]").count()); i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
        }
        // On the couch.
        const life = page.locator("[data-gifs], [data-said], [data-ahead], [data-below-person]");
        console.log(`      person ${n}, on the couch: ${(await life.allInnerTexts()).join(" / ").replace(/\s*\n\s*/g, " | ").slice(0, 500)}`);
        if (await life.count()) { await life.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await snap("couch"); }
        say(!real(errors).length, `person ${n}: no error${real(errors).length ? ` ${[...new Set(real(errors))].slice(0, 3).join(" / ").slice(0, 300)}` : ""}`);
        await close();
        await q("UPDATE user_settings SET hub = NULL WHERE user_id = $1", [me]);
      }
    } else {
      const port = arg("port", "");
      const who = arg("who", people.map((_, i) => i + 1).join(",")).split(",").map(Number);
      for (const n of who)
        for (const h of heights) {
          await olderHome(c, [people[n - 1].id]);
          const { page, quiet, errors, close } = await phone(people[n - 1].id, port, h);
          const name = (s) => path.join(SHOTS, `p${n}-${h}${args.includes("--light") ? "-light" : ""}-${s}.png`);
          const words = async () => page.evaluate(() => document.body.innerText.replace(/\d+ (min|sec|hour)\w*/g, "#"));
          const flip = async (on) => {
            await page.goto(`${at(port)}/settings`, { waitUntil: "load" });
            await settled(page, quiet);
            const row = page.locator('[data-setting="hub"]');
            await row.scrollIntoViewIfNeeded();
            if ((await row.getAttribute("aria-checked")) !== String(on)) await row.tap();
            await page.waitForTimeout(700);
            await quiet(500);
            if (on) await page.screenshot({ path: name("00-settings") });
            say((await row.getAttribute("aria-checked")) === String(on), `person ${n}, ${h}: Settings turns it ${on ? "on" : "off"}`);
          };
          await page.goto(`${at(port)}/home`, { waitUntil: "load" });
          await settled(page, quiet);
          const before = await words();
          await flip(true);
          await page.goto(`${at(port)}/home`, { waitUntil: "load" });
          await page.locator("[data-channels]").waitFor({ timeout: 60000 }).catch(() => {});
          await settled(page, quiet);
          if (!(await page.locator("[data-channels]").count())) say(false, `person ${n}, ${h}: Channels shows`);
          await page.screenshot({ path: name("00-open") });
          const tiles = await page.locator('[data-tile]:not([data-tile="finished"])').evaluateAll((es) => es.map((e) => e.dataset.tile));
          console.log(`person ${n}, ${h}: ${tiles.length} on the row, opens on ${tiles.indexOf(await page.locator("[data-channel]").getAttribute("data-channel")) + 1}`);
          for (const [k, id] of tiles.entries()) {
            const t = page.locator(`[data-tile="${id}"]`);
            await t.scrollIntoViewIfNeeded();
            if (!(await page.locator(`[data-channel="${id}"]`).count())) await t.click();
            await page.waitForTimeout(900);
            await quiet(300, 5000);
            const s = await page.evaluate(() => {
              const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== "hidden"; };
              const stage = document.querySelector("[data-channels]");
              return {
                words: [stage?.querySelector("h1"), stage?.querySelector("[data-channel]")].map((e) => e?.innerText ?? "").join(" | ").replace(/\s*\n\s*/g, " | ").slice(0, 420),
                wide: document.documentElement.scrollWidth - innerWidth,
                cut: [...document.querySelectorAll("[data-channels] *")].filter((e) => seen(e) && !e.closest(".sr-only") && !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent.trim().slice(0, 40)),
                noPicture: [...document.images].filter((i) => seen(i) && i.complete && !i.naturalWidth).map((i) => i.src.slice(0, 90)),
              };
            });
            await page.screenshot({ path: name(String(k + 1).padStart(2, "0")) });
            console.log(`  ${k + 1}. ${s.words}`);
            if (s.wide > 1) say(false, `    ${s.wide} px wider than the phone`);
            if (s.cut.length) say(false, `    cut short: ${s.cut.join(" · ")}`);
            if (s.noPicture.length) say(false, `    no picture: ${s.noPicture.join(" ")}`);
          }
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({ path: name("90-whole"), fullPage: true });
          say(!real(errors).length, `person ${n}, ${h}: no error${real(errors).length ? ` ${[...new Set(real(errors))].slice(0, 3).join(" / ").slice(0, 300)}` : ""}`);
          await flip(false);
          await page.goto(`${at(port)}/home`, { waitUntil: "load" });
          await settled(page, quiet);
          const [was, is] = [before.split(NL), (await words()).split(NL)];
          say(was.join() === is.join(), `person ${n}, ${h}: off again, the older Home as it was${was.join() === is.join() ? "" : ` (${was.length} lines, ${is.length}; first apart: "${was.find((x, i) => x !== is[i])}", "${is.find((x, i) => x !== was[i])}")`}`);
          await page.screenshot({ path: name("99-off") });
          await close();
          await newHome(c, [people[n - 1].id]);
        }
    }
  } finally {
    await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
