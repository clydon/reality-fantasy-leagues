/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a show's pages drawn at a phone's size on every kind of show (every-show-world.js), each as somebody at their own point of the season: the page as
// a picture, whole, and its words as text beside it, so forty pages can be read in a minute and only the ones that matter looked at. From source, with no
// package and no `next dev` (page-here.js serves the app in this process); `--root=` draws another checkout, for the before beside the after.
//
//   AUTH_DATABASE_URL=.../restore_shows node scripts/dev-test/every-show-look.js [--shows=race,dance] [--stage=whole|on|draft] [--who=alex,riley]
//        [--pages=tonight,episode,cast,stats,where,games,face,reveal,start,lineup,how,points,scoring,finished,draft] [--out=.ui-atlas/every-show/before] [--root=<checkout>]
//        [--mark=9] (they've watched that far: their mark is moved first, in the show and its games) [--ep=6] (that episode's page, in place of the last
//        one seen) [--face="Ann Lee"] [--width=390] [--height=844] [--port=3151] [--first] (the first view alone) [--at=<folder>] (another database's world, as the
//        world script kept it; its plan and its pictures are there too)
//
// Every page's words over words are listed (overlaps.js), and anything it threw. Heavy (the app and a browser): through the turn queue.
// Several sets in one turn: plan.json beside the world (.ui-atlas/every-show), [{ shows, stage, who, pages, ep, face, mark, out }], or { root, sets } for another checkout's, read
// as it starts and taken away, so what's to be drawn can still be changed while it waits; without one, the arguments are the set. A before and an after in
// one turn: { runs: [{ at, db, root, width, height, sets }, ...] }, each on its own database and checkout, one after another.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
/** The set being drawn: from the plan, over the arguments. */
let SET = {};
const arg = (k, d) => String(SET[k] ?? ((args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || (d ?? "")));
const PORT = Number(arg("port", "3151"));
process.env.BASE = `http://127.0.0.1:${PORT}`;
const AT = arg("at", path.join(".ui-atlas", "every-show"));
const WORLD = fs.existsSync(path.join(AT, "world.json")) ? JSON.parse(fs.readFileSync(path.join(AT, "world.json"), "utf8")) : {};
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));

/** Each page: its address for a show (`w`) and a person's mark, the taps that lead to it, what has to be there first, and what's whole of it. */
const PAGES = {
  tonight: { at: (w) => `/show/${w.seasonId}/tonight`, ready: "[data-night-plate], [data-a2-roster], [data-coming], [data-a2-couch]" },
  episode: { at: (w, mark) => `/show/${w.seasonId}/episodes?page=ep${arg("ep", String(Math.max(1, mark)))}`, ready: "[data-record], [data-not-seen]" },
  cast: { at: (w) => `/show/${w.seasonId}/cast?view=faces`, ready: "[data-face-wall], [data-explorer], [data-no-stats]" },
  stats: { at: (w) => `/show/${w.seasonId}/cast?view=stats`, ready: "[data-every-stat], [data-leaders], [data-stat-part], [data-none-yet], [data-no-stats]" },
  where: { at: (w) => `/show/${w.seasonId}/tonight`, ready: "[data-a2-couch], [data-mark-door]", steps: ["button[data-a2-couch], [data-mark-door]"], of: "[role=dialog]" },
  games: { at: (w) => `/show/${w.seasonId}/games`, ready: "main" },
  face: { at: (w) => `/show/${w.seasonId}/cast?who=${encodeURIComponent(arg("face", SET.face_))}`, ready: "[data-face-card]", of: "[data-face-card]" },
  start: { at: (w) => `/show/${w.seasonId}/games`, ready: "main", steps: ["[data-start-row=start]"], of: "[role=dialog]" },
  lineup: { at: (w) => `/show/${w.seasonId}/game/${w.leagues.lineup}`, ready: "[data-game-page]" },
  outlast: { at: (w) => `/show/${w.seasonId}/game/${w.leagues.outlast}`, ready: "[data-game-page]" },
  how: { at: (w) => `/show/${w.seasonId}/games?page=how-it-works`, ready: "[data-how]", of: "[data-how]" },
  points: { at: (w) => `/show/${w.seasonId}/game/${w.leagues.lineup}?page=scoring&game=${w.leagues.lineup}`, ready: "[data-scoring]", of: "[data-scoring]" },
  scoring: { at: (w) => `/show/${w.seasonId}/scoring`, ready: "[data-scoring], .scp, main" },
  finished: { at: (w) => `/show/${w.seasonId}/games`, ready: "main", steps: ["[data-archive-open]"], of: "[role=dialog]" },
  draft: { at: (w) => `/show/${w.seasonId}/draft`, ready: "[data-draft]" },
  reveal: { at: (w, mark) => `/show/${w.seasonId}/tonight?page=reveal&ep=${arg("ep", String(mark))}&watched=1`, ready: "[data-stage]", reveal: true },
};

(async () => {
  const PLAN = path.join(AT, "plan.json");
  const plan = fs.existsSync(PLAN) ? JSON.parse(fs.readFileSync(PLAN, "utf8")) : [{}];
  if (plan.runs) {
    fs.renameSync(PLAN, PLAN.replace(".json", "-runs.json"));
    for (const { at = AT, db, width, height, ...run } of plan.runs) {
      fs.writeFileSync(path.join(at, "plan.json"), JSON.stringify(run, null, 1));
      const env = { ...process.env, ...(db ? { AUTH_DATABASE_URL: process.env.AUTH_DATABASE_URL.replace(/\/[^/?]+(\?|$)/, `/${db}$1`) } : {}) };
      console.log(`--- ${at}${run.root ? `, ${run.root}` : ""}`);
      require("child_process").spawnSync(process.execPath, [__filename, ...args.filter((a) => !a.startsWith("--at=")), `--at=${at}`, ...(width ? [`--width=${width}`] : []), ...(height ? [`--height=${height}`] : [])], { stdio: "inherit", env });
    }
    return;
  }
  const sets = plan.sets ?? plan;
  if (plan.root) process.argv.push(`--root=${plan.root}`);
  if (fs.existsSync(PLAN)) fs.renameSync(PLAN, PLAN.replace(".json", "-last.json"));
  const s = await require("./page-here").serve({ port: PORT });
  const { open } = require("./browser");
  const { overlapsIn } = require("./overlaps");
  // Each person's phone once, whatever sets they're in.
  const phones = new Map();
  const phoneOf = async (who) => phones.get(who) ?? (phones.set(who, await open({ user: `zt_es_${who}`, pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true })), phones.get(who));
  const pool = new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL });
  /** Somebody's place on a season moved, as a reveal would have left it: the show's and each game's. */
  const markAt = async (w, who, n) => {
    const id = `(SELECT id FROM "user" WHERE username = 'zt_es_${who}')`;
    await pool.query(`UPDATE show_follows SET seen_through = $2, early_seen = NULL WHERE season_id = $1 AND user_id = ${id}`, [w.seasonId, n]);
    await pool.query(`UPDATE league_memberships SET results_seen_through = $2 WHERE league_id = ANY($1::uuid[]) AND user_id = ${id}`, [Object.values(w.leagues), n]);
    w.marks[who] = n;
    fs.writeFileSync(path.join(AT, "world.json"), JSON.stringify(WORLD, null, 2));
  };
  /** Whose card, where nobody's named: whoever's had the most happen to them as far as this person has seen. */
  const someone = async (w, mark) =>
    (await pool.query("SELECT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind = 'event' AND episode_number <= $2 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1", [w.seasonId, mark])).rows[0]?.name ??
    (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order LIMIT 1", [w.seasonId])).rows[0].name;
  for (SET of sets) for (const who of arg("who", "alex,riley,jordan,sam,casey").split(",")) {
    const STAGE = arg("stage", "whole");
    const OUT = arg("out", path.join(AT, "before"));
    const shows = arg("shows", Object.keys(WORLD).filter((k) => WORLD[k][STAGE]).join(",")).split(",");
    const pages = arg("pages", "tonight,episode,cast,stats,where").split(",");
    fs.mkdirSync(OUT, { recursive: true });
    const { page, errors, quiet } = await phoneOf(who);
    for (const key of shows) {
      const w = WORLD[key]?.[STAGE];
      if (!w) continue;
      if (arg("mark")) await markAt(w, who, Number(arg("mark")));
      const mark = w.marks[who];
      for (const name of pages) {
        const p = PAGES[name];
        if (!p || ((name === "lineup" || name === "outlast") && (!w.leagues[name] || who === "casey"))) continue;
        const file = path.join(OUT, [key, STAGE, arg("mark") ? `${who}${mark}` : who, name + (arg("ep") && /episode|reveal/.test(name) ? arg("ep") : ""), ...(W === 390 ? [] : [W])].join("-"));
        const t = Date.now();
        errors.length = 0;
        try {
          await page.setViewportSize({ width: W, height: H });
          if (name === "face" && !arg("face")) SET.face_ = await someone(w, mark);
          await page.goto(process.env.BASE + p.at(w, mark), { waitUntil: "load" });
          await page.locator(p.ready).first().waitFor({ timeout: 45000 });
          await quiet(700, 25000);
          await page.waitForTimeout(500);
          for (const step of p.steps ?? []) {
            const to = step instanceof RegExp ? page.getByRole("button", { name: step }).first() : page.locator(step).first();
            await to.click({ timeout: 6000 });
            await quiet(600, 15000);
            await page.waitForTimeout(500);
          }
          if (p.reveal) {
            // A slide at a time, to its end.
            const { tapStage } = require("./browser");
            const said = [];
            for (let i = 0; i < 14; i++) {
              const stage = page.locator("[data-stage]").first();
              if (!(await stage.count())) break;
              const text = (await stage.innerText()).trim();
              if (said.at(-1) === text) break;
              said.push(text);
              await page.screenshot({ path: `${file}-${String(i + 1).padStart(2, "0")}.png` });
              await tapStage(stage).catch(() => {});
              await page.waitForTimeout(700);
            }
            fs.writeFileSync(`${file}.txt`, said.map((x, i) => `--- slide ${i + 1}\n${x}`).join("\n"));
            console.log(`${key} ${who} ${name}: ${said.length} slides`);
            continue;
          }
          await page.screenshot({ path: `${file}-1.png` });
          const box = p.of ?? "body";
          fs.writeFileSync(`${file}.txt`, `${key} · ${w.name} · ${who} at ${mark} of ${w.episodes} · ${name}\n\n${(await page.locator(box).last().innerText()).replace(/\n{2,}/g, "\n")}\n`);
          const over = await overlapsIn(page, H);
          if (!args.includes("--first")) {
            await page.addStyleTag({ content: ".nd-tabbar{display:none!important}" });
            const h = await page.evaluate((sel) => (sel ? ([...document.querySelectorAll(sel)].at(-1)?.scrollHeight ?? 0) + 60 : document.documentElement.scrollHeight), p.of ?? null);
            await page.setViewportSize({ width: W, height: Math.min(Math.max(h, H), 7000) });
            await page.waitForTimeout(450);
            await page.screenshot({ path: `${file}.png` });
            // Where each heading of it stands in the picture, for a crop of one part (a story's).
            fs.writeFileSync(`${file}.json`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, [data-at-the-end], [data-pairs], [data-leader], [data-stat], [data-how] b.type-caption")].map((el) => [el.innerText.trim().replace(/\s+/g, " ").slice(0, 50), Math.round(el.getBoundingClientRect().top * devicePixelRatio)]).filter(([t]) => t))));
          }
          console.log(`${key} ${who} ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s${over.length ? ` OVERLAP ${JSON.stringify(over.slice(0, 3))}` : ""}${errors.length ? ` ERRORS ${errors.slice(0, 2).join(" | ").slice(0, 300)}` : ""}`);
        } catch (e) {
          await page.screenshot({ path: `${file}-failed.png` }).catch(() => {});
          console.log(`${key} ${who} ${name} FAILED: ${e.message.split("\n")[0]}${errors.length ? ` ERRORS ${errors.slice(0, 2).join(" | ").slice(0, 400)}` : ""}`);
        }
      }
    }
  }
  for (const p of phones.values()) await p.close();
  await pool.end();
  await s.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
