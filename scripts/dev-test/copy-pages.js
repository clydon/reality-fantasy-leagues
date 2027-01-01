// Dev-only: a few pages of a local copy of production, as somebody on its biggest couch sees them on their phone: for holding a new page beside the old one
// (run it once on each package). Two pictures a page, the first view and, where it scrolls, the whole of it (a page pushed over another scrolls inside
// itself, so that's what's measured), and its words in one line. The pictures have real people's faces and names: for whoever asked, never committed.
//
//   node scripts/dev-test/copy-pages.js --db=restore_<name> --port=<port> --shots=<dir> --who=1 [--width=412] [--height=760] <name>=<path>[>>tap>>tap...] ...
//     e.g. "shelf=/home?page=trophies" "head=/home?page=rankings>>[data-rank-tab=h2h]" "season=/show/{survivor 51}/games?page=archive"
//     {a show's name and season} is that season's id; a tap is a selector, or text=...; start is a show's Games tab to its Start a game, whichever way that page has
//
// A restore_ database on this machine only; a session for them that's taken out again; it moves nobody's mark.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = arg("db", "");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${DB}`;
process.env.BASE = `http://localhost:${arg("port", "3152")}`;
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const OUT = path.resolve(arg("shots", ".ui-atlas/copy-pages"));
const pages = args.filter((a) => !a.startsWith("--")).map((a) => ({ name: a.slice(0, a.indexOf("=")), steps: a.slice(a.indexOf("=") + 1).split(">>") }));
const TOP = `([...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getAttribute("aria-hidden") !== "true" && d.getBoundingClientRect().width).pop() ?? document.scrollingElement)`;

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at", [couch]);
  const season = async (said) => {
    const [, name, n] = /^(.*?)\s+(\d+)$/.exec(said.trim());
    const [s] = await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE lower(regexp_replace(s.name, '^The ', '')) LIKE lower($1) || '%' AND ss.season_number = $2 ORDER BY length(s.name) LIMIT 1", [name, Number(n)]);
    if (!s) throw new Error(`no ${said}`);
    return s.id;
  };
  let bad = 0;
  fs.mkdirSync(OUT, { recursive: true });
  try {
    for (const n of arg("who", "1").split(",").map(Number)) {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, people[n - 1].id]);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      const phone = await open({ width: W, height: H, motion: "reduce" });
      const p = phone.page;
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
      try {
        await p.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
        for (const { name, steps } of pages) {
          const [at, ...taps] = steps;
          let to = at;
          for (const [whole, said] of at.matchAll(/\{([^}]+)\}/g)) to = to.replace(whole, await season(said));
          await p.setViewportSize({ width: W, height: H });
          await p.goto(BASE + to, { waitUntil: "load" });
          const settle = async () => {
            let was = "";
            let still = 0;
            for (const end = Date.now() + 25_000; Date.now() < end && still < 3; await p.waitForTimeout(400)) {
              const now = await p.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], .animate-pulse').length}|${document.body.innerText}`).catch(() => "");
              still = now === was && now.startsWith("0|") && now.length > 30 ? still + 1 : 0;
              was = now;
            }
          };
          await settle();
          for (const t of taps) {
            if (t === "start") await require("./show-tab").start(p, { timeout: 60000 });
            else await p.locator(t).first().click();
            await settle();
          }
          const file = path.join(OUT, `p${n}-${name}`);
          await p.screenshot({ path: `${file}.png` });
          const tall = Math.min(6000, await p.evaluate(`${TOP}.scrollHeight`));
          if (tall > H + 20) {
            await p.setViewportSize({ width: W, height: tall });
            await p.waitForTimeout(500);
            await p.screenshot({ path: `${file}-whole.png` });
          }
          const wide = await p.evaluate(`${TOP}.scrollWidth > ${TOP}.clientWidth + 1`);
          const over = await overlapsIn(p, Math.max(H, tall));
          const say = [wide && "wider than the phone", over.length && `words over words: ${over.slice(0, 4).map((o) => o.join(" / ")).join("; ")}`, errors.length && `errors: ${errors.join(" | ")}`].filter(Boolean);
          bad += say.length;
          console.log(`person ${n}, ${name}: ${tall}px${say.length ? `  ${say.join("  ")}` : ""}`);
          errors.length = 0;
        }
      } finally {
        await phone.close();
        await q("DELETE FROM session WHERE token = $1", [token]);
      }
    }
  } finally {
    await c.end();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
