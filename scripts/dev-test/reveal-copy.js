/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a real season's reveals and recaps, on a local copy of production's backup, as somebody on its biggest couch (docs/RELEASE-4.1.md):
// Tonight at a mark, one episode or several in turn, every slide photographed and read, then Tonight after.
//
//   node scripts/dev-test/reveal-copy.js --db=restore_<name> --port=<port> --season=survivor:51 --who=1 --from=4 --to=7 --shots=<dir> [--heights=844,667]
//        [--width=390]
//        [--watch]     that person as a watcher: out of the season's games (on the copy), only following it
//        [--tonight]   Tonight at the mark, and no reveal
//        [--reload]    the page loaded again under the first slide: nothing more may be revealed
//
// What it says is wrong: an episode past the one a slide's about, or its title or write-up; the head without its episode; anything wider than the
// phone, or its words cut; a picture that didn't load; a tap that did nothing, three times; a blank box on the strip; a page error; a run that never
// ends. The rest is for eyes: the shots.
//
// It moves that person's mark on the copy, so a restore_ database on this machine only; the server on it as crawl-copy.js's. The pictures have
// real people's faces: never committed. Prints what the slides say (the show's own people), people of the couch by number. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, tapStage } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => args.includes(`--${k}`);
const db = arg("db", "");
if (!/^restore_\w+$/.test(db)) throw new Error("--db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${db}`;
const BASE = `http://localhost:${arg("port", "3042")}`;
const [slug, num] = arg("season", "").split(":");
const [WHO, FROM, TO, W] = [Number(arg("who", "1")), Number(arg("from", "0")), Number(arg("to", "1")), Number(arg("width", "390"))];
const SHOTS = arg("shots", ".ui-atlas/reveal-copy");
let bad = 0;
const wrong = (what) => { bad++; console.log(`FAIL  ${what}`); };
const top = '[role="dialog"]:not([aria-hidden="true"])';
const plain = (t) => t.replace(/\s+/g, " ").trim();

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  fs.mkdirSync(SHOTS, { recursive: true });
  const token = crypto.randomBytes(24).toString("base64url");
  try {
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const me = (await q('SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY u."createdAt"', [couch]))[WHO - 1].id;
    const s = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, num]))[0].id;
    const mine = "(SELECT id FROM leagues WHERE settings->>'showId' = $2 AND settings->>'wikiSeason' = $3)";
    if (has("watch")) await q(`DELETE FROM league_memberships WHERE user_id = $1 AND league_id IN ${mine}`, [me, slug, num]);
    const eps = await q("SELECT number, title, headline FROM season_episodes WHERE season_id = $1 ORDER BY number", [s]);
    const place = async (n) => {
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = $3, not_yet = NULL, early_seen = NULL, finished_at = NULL", [me, s, n]);
      await q(`UPDATE league_memberships SET results_seen_through = $4 WHERE user_id = $1 AND results_seen_through IS NOT NULL AND league_id IN ${mine}`, [me, slug, num, n]);
      await q("TRUNCATE season_marks");
    };
    const markNow = async () => (await q("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [me, s]))[0].n;
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, me]);
    const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    for (const h of arg("heights", "844,667").split(",").map(Number)) {
      await place(FROM);
      const tag = `${slug}-${num}-p${WHO}${has("watch") ? "w" : ""}-${FROM}to${TO}-${W === 390 ? "" : `${W}x`}${h}`;
      console.log(`== ${tag}`);
      const { page, quiet, errors, close } = await open({ width: W, height: h });
      await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
      const shot = (n) => page.screenshot({ path: path.join(SHOTS, `${tag}-${n}.png`) });
      const settle = async () => { await quiet(600, 20000); await page.waitForTimeout(700); };
      const said = async (n) => console.log(`  ${n}: ${plain(await page.evaluate(() => document.body.innerText)).slice(0, 430)}`);
      const strip = async (n) => {
        const blank = await page.locator("[data-season-strip] [data-box]").evaluateAll((es) => es.filter((e) => !e.innerText.replace(/EP ?\d+|\w{3} \w{3} \d+/gi, "").trim() && !e.querySelector("img")).length).catch(() => 0);
        if (blank) wrong(`${tag} ${n}: ${blank} blank boxes on the strip`);
      };
      /** A slide's own faults; `n` is the episode it's about. */
      const look = async (n, what) => {
        const at = await page.evaluate((sel) => {
          const d = [...document.querySelectorAll(sel)].at(-1);
          if (!d) return null;
          const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== "hidden" && !e.closest(".sr-only"); };
          return {
            words: d.innerText,
            wide: document.documentElement.scrollWidth - innerWidth,
            cut: [...d.querySelectorAll("*")].filter((e) => seen(e) && !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map((e) => e.textContent.trim().slice(0, 40)),
            pictures: [...d.querySelectorAll("img")].filter((i) => seen(i) && i.complete && !i.naturalWidth).length,
          };
        }, top);
        if (!at) return null;
        const words = plain(at.words);
        // ("Points after each episode", then a graph's own numbers.)
        const past = [...words.replace(/\beach episode\b/gi, "").matchAll(/\b(?:Ep|Episode)s? (\d+)/gi)].map((m) => Number(m[1])).filter((x) => x > n + 1 && x > TO);
        if (past.length) wrong(`${tag} ${what}: names Episode ${past.join(", ")}`);
        for (const e of eps.filter((x) => x.number > n)) if ((e.title && !/^Episode \d+$/.test(e.title) && e.title.length > 6 && words.includes(e.title)) || (e.headline && words.includes(e.headline))) wrong(`${tag} ${what}: Episode ${e.number}'s own words`);
        if (at.wide > 1) wrong(`${tag} ${what}: ${at.wide} px wider than the phone`);
        if (at.cut.length) wrong(`${tag} ${what}: cut short: ${at.cut.join(" · ")}`);
        if (at.pictures) wrong(`${tag} ${what}: ${at.pictures} pictures didn't load`);
        return words;
      };
      const tonight = async (n) => {
        await page.goto(`${BASE}/show/${s}/tonight`, { waitUntil: "load" });
        await page.locator("[data-season-strip]").first().waitFor({ timeout: 60000 });
        await settle();
        await shot(n);
        await said(n);
        await strip(n);
      };
      await tonight("00-tonight");
      if (!has("tonight")) {
        const tap = async (...sels) => {
          for (const sel of sels) {
            const l = page.locator(sel).first();
            // (One still doing what the last press asked isn't pressed again.)
            if ((await l.count()) && (await l.isVisible()) && (await l.getAttribute("aria-busy")) !== "true") { await l.click(); await page.waitForTimeout(800); return sel; }
          }
          return null;
        };
        // In: one ("I've seen it", Seen Ep 5, or a game's own Reveal), or up to one further on.
        const one = ["[data-start-seen]", "[data-ask-yes]", "[data-seen-it-yes]", "[data-progress-pace]", "[data-progress-reveal]", "[data-start-alt]"];
        let way = await tap(...(TO > FROM + 1 ? ["[data-start-upto]", ...one.slice(1)] : one));
        if (TO > FROM + 1) {
          await tap("[data-step-guard-pick]");
          const row = page.locator(`[data-step-picker] [data-episode='${TO}']`);
          if (await row.count()) {
            await row.click();
            await page.waitForTimeout(400);
            await shot("01-picker");
            way += ` ${await tap("[data-step-recap]")}`;
          } else console.log("  (no picker: one at a time)");
        } else await shot("01-ask");
        // (The picker's own button plays it, unless there's a question first.)
        if (/step-recap/.test(way)) await page.waitForTimeout(2500);
        if (!(await page.locator(`${top} [data-beat]`).count())) way += ` ${await tap("[data-pace-reveal-anyway]", "[data-step-guard-yes]", "[data-watched-yes]", "[data-reveal-yes]")}`;
        console.log(`  in by ${way}`);
        await page.locator(`${top} [data-beat]`).first().waitFor({ timeout: 60000 }).catch(() => {});
        if (has("reload")) {
          await page.waitForTimeout(1500);
          const was = await markNow();
          await page.reload({ waitUntil: "load" });
          await settle();
          await page.waitForTimeout(3000);
          await shot("02-reloaded");
          if ((await markNow()) !== was) wrong(`${tag}: loaded again, it went on from ${was} to ${await markNow()}`);
          else console.log(`PASS  ${tag}: loaded again under the reveal, the mark stays ${was}`);
        } else {
          let was = null;
          let stuck = 0;
          let ended = false;
          for (let k = 0; k < 150 && !ended; k++) {
            await page.waitForTimeout(1200);
            const name = `02-${String(k + 1).padStart(2, "0")}`;
            await shot(name);
            const head = plain(await page.locator(`${top} [data-reveal-head], ${top} [data-night]`).first().innerText({ timeout: 300 }).catch(() => ""));
            const stage = plain(await page.locator(`${top} [data-stage], ${top} [data-night]`).first().innerText({ timeout: 300 }).catch(() => ""));
            const n = Number((/\b(?:Ep|Episode) (\d+)/i.exec(head || stage) ?? [])[1] ?? 0);
            const words = await look(n || TO, name);
            if (words == null) { wrong(`${tag} ${name}: no reveal up`); break; }
            console.log(`  ${name} [${head}] ${words.slice(0, 330)}`);
            if (!n) wrong(`${tag} ${name}: nothing says its episode`);
            stuck = words === was ? stuck + 1 : 0;
            if (stuck === 3) { wrong(`${tag} ${name}: a tap does nothing, three times`); break; }
            was = words;
            const back = page.locator(`${top} button`).filter({ hasText: /^(Back to |Done for now)/ });
            const [, on, of] = /Episode \d+,? (\d+) of (\d+)\b(?! right)/i.exec(head) ?? [];
            // (One of several: its end has the next one's own button, "Reveal Episode 9".)
            const goesOn = page.locator(`${top} [data-reveal-next]`).first();
            const stops = await page.locator(`${top} [data-reveal-move], ${top} [data-pace-later]`).count();
            // (Somebody new to pick, on the way: Later goes on. And a season of them over, or you're caught up, ends on its own button.)
            const later = page.locator(`${top} [data-pick-later]`).first(), over = page.locator(`${top} [data-pace-finished], ${top} [data-pace-done]`).first();
            // (A game at your own pace ends on Done for now, one episode at a time.)
            if ((await back.count()) && (on === of || stops)) {
              ended = true;
              if (on !== of) console.log("  (it stops here for a move)");
              await back.last().click();
            } else if ((await over.count()) && (await over.isVisible())) {
              ended = true;
              await over.click();
            } else if ((await later.count()) && (await later.isVisible())) {
              await later.click();
            } else if ((await goesOn.count()) && (await goesOn.isVisible())) {
              await goesOn.click();
              await page.waitForTimeout(1500);
            } else {
              await tapStage(page.locator(`${top} [data-stage]`).first());
            }
          }
          if (!ended) wrong(`${tag}: it never came to its end`);
          await settle();
          await page.waitForTimeout(4500);
          await shot("90-after");
          await said("after");
          await strip("after");
          console.log(`  the mark: ${FROM} to ${await markNow()}`);
        }
      }
      const real = [...new Set(errors.filter((e) => !/blocked by CORS policy|net::ERR_FAILED https:/.test(e)))];
      if (real.length) wrong(`${tag}: ${real.slice(0, 3).join(" / ").slice(0, 300)}`);
      await close();
    }
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
