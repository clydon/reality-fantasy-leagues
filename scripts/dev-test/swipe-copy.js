// Dev-only: a show's Episodes tab turned by a real finger on a local copy of production's backup (docs/RELEASE-4.2.md), as each person on its biggest
// couch: real seasons, titles and faces, which the made-up couch of check-episodes-tab.js --only=swipe hasn't.
//
//   node scripts/dev-test/swipe-copy.js --db=restore_<name> --port=<port> --shots=<dir> [--who=1,2,3] [--heights=844,667] [--shows=4]
//
// Each show at that person's own mark: half a drag held towards the next and towards the one before, photographed; what's drawn past the mark has no
// title, headline or exit in it; a slow drag, a flick, three back and forth in a hurry, both ends, one begun on the strip, one from halfway down a
// long page (it lands with its title in view), and the browser's own Back after five, which leaves the tab. Reads, never writes. The pictures have
// real people's faces: never committed. Prints people by number. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, finger } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db", ""))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
const BASE = `http://localhost:${arg("port", "")}`;
const SHOTS = arg("shots", ".ui-atlas/swipe-copy");
let bad = 0;
const say = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || !more ? "" : `: ${JSON.stringify(more).slice(0, 400)}`}`);
};

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const tokens = [];
  fs.mkdirSync(SHOTS, { recursive: true });
  try {
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const people = await q(`SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY u."createdAt"`, [couch]);
    for (const w of arg("who", people.map((_, i) => i + 1).join()).split(",").map(Number))
      for (const height of arg("heights", "844,667").split(",").map(Number)) {
        const token = crypto.randomBytes(24).toString("base64url");
        await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, people[w - 1].id]);
        tokens.push(token);
        const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
        const b = await open({ height, beside: true });
        const { page } = b;
        await page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
        const f = await finger(page);
        await page.goto(`${BASE}/home`, { waitUntil: "load" });
        await b.quiet(800, 20000);
        const get = async (p) => (await page.context().request.get(BASE + p)).json();
        const home = await get("/api/me/home");
        // (A sport has tabs of its own.)
        const tv = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport'")).map((r) => r.id);
        for (const [k, s] of home.shows.filter((x) => tv.includes(x.seasonId ?? x.id)).slice(0, Number(arg("shows", "4"))).entries()) {
          const id = s.seasonId ?? s.id;
          const eps = (await get(`/api/seasons/${id}/episodes?couch=${couch}`)).episodes ?? [];
          const T = `person ${w}, ${height}, show ${k + 1}`;
          await page.goto(`${BASE}/show/${id}/tonight`, { waitUntil: "load" });
          await b.quiet(500, 20000);
          await page.locator("nav").getByText("Episodes", { exact: true }).last().tap();
          if (!(await page.locator("[data-episode-head]").waitFor({ timeout: 30000 }).then(() => true, () => false))) {
            console.log(`      ${T}: no Episodes page of this kind`);
            continue;
          }
          await b.quiet(700, 20000);
          await page.waitForTimeout(2500);
          const on = async () => Number(await page.locator("[data-episode-head]").getAttribute("data-episode-head"));
          const still = async () => {
            await page.waitForFunction(() => !document.querySelector("[data-turning]"), null, { timeout: 5000 }).catch(() => {});
            await page.waitForTimeout(150);
          };
          const y = Math.round(height * 0.62);
          const last = await page.locator("[data-strip-ep]").count();
          const shot = (n) => page.screenshot({ path: path.join(SHOTS, `p${w}-${height}-${k + 1}-${n}.png`) });
          const n0 = await on();
          // As it opens: your last one, or the first when you've seen none.
          const mark = (await page.locator(`[data-page="${n0 - 1}"] [data-not-seen]`).count()) ? 0 : n0;
          say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, `${T}: opens on ${n0} of ${last} (seen up to ${mark}), no wider than the phone`);
          for (const [way, x0, x1] of [["next", 330, 130], ["before", 60, 260]]) {
            await f.drag([x0, y], [x1, y], { ms: 350, keep: true });
            await page.waitForTimeout(400);
            await shot(`held-${way}`);
            const ahead = await page.evaluate(
              (m) =>
                [...document.querySelectorAll("[data-page], [data-title]")]
                  .map((e) => ({ ep: Number(e.dataset.title ?? Number(e.dataset.page) + 1), words: e.innerText.replace(/\s+/g, " ").slice(0, 400) }))
                  .filter((e) => e.ep > m),
              mark
            );
            for (const a of ahead) {
              const told = eps.find((e) => e.number === a.ep);
              const kept = [told?.title, told?.headline].filter(Boolean);
              console.log(`      ${T}, past the mark, Episode ${a.ep}: ${a.words.slice(0, 160)}`);
              say(!kept.length && !/voted out|eliminated|banished|murdered| out\b/i.test(a.words), `${T}: Episode ${a.ep}, held ${way}, gives nothing away`, { kept, words: a.words });
            }
            for (let i = 1; i <= 6; i++) await f.move(x1 + ((x0 - x1) * i) / 6, y);
            await page.waitForTimeout(150);
            await f.up();
            await still();
            say((await on()) === n0, `${T}: brought back, it's still ${n0}`, await on());
          }
          if (last < 2) continue;
          const pull = (way, o) => (way > 0 ? f.drag([320, y], [90, y], o) : f.drag([70, y], [300, y], o));
          const step = n0 > 1 ? -1 : 1;
          await pull(step, { ms: 900, steps: 30, hold: 200 });
          await still();
          say((await on()) === n0 + step, `${T}: a slow drag turns it`, await on());
          await page.waitForTimeout(400);
          await (step < 0 ? f.drag([320, y], [250, y], { ms: 60, steps: 4 }) : f.drag([70, y], [140, y], { ms: 60, steps: 4 }));
          await still();
          say((await on()) === n0, `${T}: a flick turns it back`, await on());
          for (const way of [step, -step, step]) {
            await pull(way, { ms: 90, steps: 5 });
            await page.waitForTimeout(90);
          }
          await still();
          await page.waitForTimeout(500);
          const now = await on();
          say([n0, n0 + step].includes(now) && (await page.locator(`[data-page="${now - 1}"]:not([aria-hidden])`).count()) === 1, `${T}: back and forth in a hurry ends on one whole page (${now})`, now);
          // Halfway down a long page.
          const long = await page.evaluate(() => document.documentElement.scrollHeight);
          await page.evaluate((v) => scrollTo(0, v), Math.round(long / 2));
          await page.waitForTimeout(500);
          const way = now > 1 ? -1 : 1;
          await pull(way, { ms: 250 });
          await still();
          await b.quiet(400, 8000);
          const top = await page.evaluate(() => ({ y: Math.round(scrollY), title: Math.round(document.querySelector("[data-episode-head] h1")?.getBoundingClientRect().top ?? -999) }));
          await shot("landed");
          say((await on()) === now + way && top.title >= 0 && top.title < height, `${T}: from halfway down ${now} (${long} px) it lands on ${now + way} with its title in view`, { on: await on(), ...top });
          // The ends give and come back; one begun on the strip only scrolls it.
          for (const [end, past] of [[1, -1], [last, 1]]) {
            await page.locator(`[data-strip-ep="${end}"]`).click();
            await still();
            await page.waitForTimeout(600);
            await pull(past, { ms: 200 });
            await still();
            say((await on()) === end, `${T}: nothing past ${end} that way`, await on());
          }
          const box = await page.locator("[data-season-strip]").boundingBox();
          await f.drag([80, box.y + box.height / 2], [320, box.y + box.height / 2], { ms: 250 });
          await still();
          say((await on()) === last, `${T}: one begun on the strip turns no page`, await on());
          if (last > 5) {
            for (let i = 0; i < 5; i++) {
              await pull(-1, { ms: 160 });
              await still();
              await page.waitForTimeout(700);
            }
            say((await on()) === last - 5, `${T}: five swipes, five episodes`, { on: await on(), last });
          }
          await page.goBack();
          await page.waitForURL((u) => !/episodes/.test(u.pathname), { timeout: 15000 }).catch(() => {});
          // (The tab bar takes the tab's place in the history, so what's behind it is Home.)
          say(/^\/home/.test(new URL(page.url()).pathname), `${T}: the browser's own Back leaves the show, for Home`, new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, "#"));
        }
        const real = b.errors.filter((e) => !/blocked by CORS policy|net::ERR_FAILED https:\/\/image\.tmdb\.org/.test(e));
        say(!real.length, `person ${w}, ${height}: no error`, real.slice(0, 3));
        await b.close();
      }
  } finally {
    await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
