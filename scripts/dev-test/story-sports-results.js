// Dev-only: the sports results round's screenshot story (docs/design-round/sports-results-spec.md; the user, 2026-12-06: "even tho I
// see the games I don't know the results. Did I win, lose, my picks? ... how often am I right in my guesses and the performance of my
// teams"). Frames of a league's Games tab once games have finished, the Your picks page and its flows, from results-world.js.
//
// On results-world.js (new-fixture's zt_nd couch, the stand-in football league in Week 12: alex's games over three past weeks and
// tonight's two, riley sharing one, the Cowboys at Giants still to come). Frames, each a .jpg at --width × --height with the page's
// words in a .txt, and a full-page .full.jpg where marked:
//   games-conor       alex's Games tab: Your picks, Coming up, Longer games, Results                       full
//   picks-conor       the Your picks page, opened from its line                                              full
//   picks-kind        By kind's Over/under tapped: the results narrowed to it, the filter named
//   picks-game        a result tapped: its game's page
//   picks-back        Back from it: Your picks, still narrowed
//   picks-team        Your teams' Chiefs tapped
//   games-unseen      alex's Games tab before he's seen tonight's finals: each held, with its Show
//   games-andrew      riley's Games tab: the shared Pick'em ("alex won · you 2nd")                          full
//   games-held        alex with Hide sports scores on: every result held, the record line gone            full
//   picks-held        the Your picks page then (nothing settled you can see)
//   game-ou           alex's over/under on Bengals at Ravens, opened straight: its result
//   week-conor        alex's This week, the week's finished matchups opened (a finished matchup's foot: its mark) full
//
// Needs the app (BASE, default :3000) and the local database. Brings results-world up and takes its rows away after unless --keep;
// --reuse=<x-gys-sports url> shoots a world already up (`results-world.js up` prints it). zt rows only. One check at a time on the zt_nd
// couch. Hide sports scores is put back as it was.
// Run:   BASE=http://localhost:3013 node scripts/dev-test/story-sports-results.js --out=.ui-atlas/stories/sports-results/after
//          [--only=games-conor,picks-conor] [--width=390 --height=844] [--keep] [--reuse=http://127.0.0.1:12345]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const has = (k) => args.includes(`--${k}`);
const OUT = opt("out", ".ui-atlas/stories/sports-results/after");
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const ONLY = opt("only", "").split(",").filter(Boolean);
const run = (n) => !ONLY.length || ONLY.includes(n);
const DB = process.env.AUTH_DATABASE_URL || "";
const FB = "football/zt-scf";
/** results-world's games played tonight (seen unless a frame says `unseen`). */
const SEEN = ["96281", "96282"];

async function main() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-sports-results runs against a local database only");
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const reuse = opt("reuse", "");
  const w = reuse ? { headers: { "x-gys-sports": reuse }, down: async () => {} } : await require("./results-world").up(pool);
  const lines = [];
  let failed = 0;
  const hide = async (who, on) => {
    const me = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
    const r = await me.call("PUT", "/api/me/profile", { hideSportsScores: on });
    if (r.status !== 200) console.warn(`(Hide sports scores ${on ? "on" : "off"} for ${who}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
  };
  try {
    const shoot = async (name, who, o = {}) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers, motion: "reduce" });
      try {
        // Tonight's games seen (watched live, or the score shown on an earlier visit: scores.tsx's gys-seen-games), unless `unseen`.
        if (!o.unseen) await b.page.addInitScript((ids) => localStorage.setItem("gys-seen-games", JSON.stringify(Object.fromEntries(ids.map((id) => [id, Date.now()])))), SEEN);
        await b.page.goto(BASE + (o.path ?? `/league/${FB}/games`), { waitUntil: "domcontentloaded" });
        await b.page.locator(o.wait ?? "[data-league-games-tab]:not([data-loading])").first().waitFor({ timeout: 60000 });
        await b.page.waitForTimeout(o.settle ?? 4500);
        const steps = o.steps ?? [[name, o.go, o.full]];
        for (const [frame, go, full] of steps) {
          await go?.(b.page);
          await b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
          await b.page.screenshot({ path: path.join(OUT, `${frame}.jpg`), type: "jpeg", quality: 84 });
          if (full) {
            // A pushed page (Your picks) scrolls inside itself: the viewport grown to its height for the whole of it.
            const tall = await b.page.evaluate(() => document.querySelector('[role="dialog"][aria-hidden="false"]')?.scrollHeight ?? 0);
            if (tall > H) {
              await b.page.setViewportSize({ width: W, height: tall });
              await b.page.waitForTimeout(400);
              await b.page.screenshot({ path: path.join(OUT, `${frame}.full.jpg`), type: "jpeg", quality: 78 });
              await b.page.setViewportSize({ width: W, height: H });
            } else await b.page.screenshot({ path: path.join(OUT, `${frame}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
          }
          fs.writeFileSync(path.join(OUT, `${frame}.txt`), await b.page.evaluate(() => document.body.innerText).catch(() => ""));
          for (const h of await overlapsIn(b.page, H).catch(() => [])) console.log(`OVERLAP ${frame}: "${h[0]}" over "${h[1]}"`);
          const info = await b.page.evaluate(() => ({ wide: document.documentElement.scrollWidth, tall: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10 }));
          const line = `${frame} (${who}): ${info.wide} px wide, ${info.tall} screens`;
          lines.push(line);
          console.log(`PASS ${line}`);
          if (info.wide > W) {
            failed++;
            console.log(`FAIL ${frame}: wider than the screen`);
          }
        }
      } catch (e) {
        failed++;
        console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
      } finally {
        await b.close();
      }
    };
    const openPicks = async (pg) => {
      await pg.locator("[data-picks-line]").click({ timeout: 8000 });
      await pg.locator("[data-your-picks]").waitFor({ timeout: 20000 });
      await pg.waitForTimeout(1500);
    };
    const scrollTo = (sel) => async (pg) => {
      await pg.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
      await pg.waitForTimeout(700);
    };
    if (run("games-conor")) await shoot("games-conor", "alex", { full: true });
    if (run("picks-conor")) await shoot("picks-conor", "alex", { go: openPicks, full: true });
    if (run("picks-kind") || run("picks-game") || run("picks-back"))
      await shoot("picks-kind", "alex", {
        steps: [
          [
            "picks-kind",
            async (pg) => {
              await openPicks(pg);
              await pg.locator('[data-picks-split="kind:Over/under"]').click({ timeout: 6000 });
              await pg.waitForTimeout(1200);
            },
          ],
          [
            "picks-game",
            async (pg) => {
              await pg.locator("[data-picks-results] [data-result-game]").first().click({ timeout: 6000 });
              await pg.waitForTimeout(4500);
            },
          ],
          [
            "picks-back",
            async (pg) => {
              await pg.goBack();
              await pg.locator("[data-your-picks]").waitFor({ timeout: 20000 });
              await pg.waitForTimeout(2500);
            },
          ],
        ],
      });
    if (run("picks-team"))
      await shoot("picks-team", "alex", {
        go: async (pg) => {
          await openPicks(pg);
          await pg.locator('[data-picks-teams] [data-picks-split^="team:"]').first().click({ timeout: 6000 });
          await pg.waitForTimeout(1200);
        },
      });
    if (run("games-unseen")) await shoot("games-unseen", "alex", { unseen: true });
    if (run("games-andrew")) await shoot("games-andrew", "riley", { full: true });
    if (run("games-held") || run("picks-held")) {
      await hide("alex", true);
      try {
        if (run("games-held")) await shoot("games-held", "alex", { full: true });
        if (run("picks-held"))
          await shoot("picks-held", "alex", {
            go: async (pg) => {
              await pg.locator("[data-your-games-all-results]").click({ timeout: 6000 }).catch(() => {});
              await pg.locator("[data-your-picks]").waitFor({ timeout: 20000 }).catch(() => {});
              await pg.waitForTimeout(1500);
            },
          });
      } finally {
        await hide("alex", false);
      }
    }
    if (run("game-ou")) {
      // Alex's over/under on Bengals at Ravens, opened straight (production's before has no Your picks to reach it from).
      const { rows } = await pool.query(
        `SELECT l.id, ss.id AS season_id FROM leagues l JOIN shows s ON s.slug = l.state->'settings'->>'showId'
           JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.state->'settings'->>'wikiSeason'
          WHERE l.name LIKE 'Over/under%Bengals at Ravens%' AND l.id IN (SELECT league_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE u.username = $1)
          ORDER BY l.created_at DESC LIMIT 1`,
        [fixture.username("alex")]
      );
      if (rows[0]) await shoot("game-ou", "alex", { path: `/show/${rows[0].season_id}/game/${rows[0].id}`, wait: "[data-game-title]" });
      else console.log("FAIL game-ou: no over/under on Bengals at Ravens");
    }
    if (run("week-conor"))
      await shoot("week-conor", "alex", {
        path: `/league/${FB}/week`,
        wait: "[data-this-week], [data-league-front]",
        full: true,
        // The week's finished matchups opened, the first one's foot in view.
        go: async (pg) => {
          await pg.locator("[data-finished-fold]").click({ timeout: 6000 }).catch(() => {});
          await pg.waitForTimeout(800);
          await pg.locator(`[data-stake="${SEEN[0]}"]`).first().evaluate((el) => el.scrollIntoView({ block: "center" })).catch(() => {});
          await pg.waitForTimeout(500);
        },
      });
    void scrollTo;
  } finally {
    fs.writeFileSync(path.join(OUT, "frames.txt"), lines.join("\n") + "\n");
    await w.down({ keep: has("keep") });
    await pool.end();
  }
  console.log(failed ? `${failed} FAIL` : "ALL PASS");
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
