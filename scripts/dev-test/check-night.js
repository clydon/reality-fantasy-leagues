/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a night's reveal on the real page, after who went home: the list of your games, every game's card, and your guesses, on the night reveal-world.js left up (`up`, or `crowd` for 2, 6 or
// 12 people, some of them behind). What it asserts, on every page of it: no page error, nothing wider than the phone, no words over words, the buttons on the phone; Back from a card is the list, and
// its row opens the card again; the page loaded again is the card you were on; every quiet game opens and goes back; Next goes through every game where something happened, in the list's order, then
// your guesses, and the last of them has the end's buttons; nobody who hasn't watched is anything but where they've got to. The pictures are for eyes.
//   BASE=http://localhost:<port> node scripts/dev-test/check-night.js --shots=<dir> [--width=412] [--height=760] [--no-reload] [--looks]
// Needs a server on the same database (small/dev.sh start), and reveal-world.js's `up` or `crowd` in it. `--looks`: the pictures and what's wrong on them, no reloads or Backs.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const W = Number(arg("width", "412")), H = Number(arg("height", W === 412 ? "760" : W === 390 ? "844" : "640")), SHOTS = path.resolve(arg("shots", `.ui-atlas/reveal-lab/page-${W}`));
const up = JSON.parse(fs.readFileSync(path.resolve(".ui-atlas/reveal-lab/up.json"), "utf8"));
const named = new Map(Object.entries(up.games).map(([k, v]) => [v, k]));
const LOOKS = has("looks");
let bad = 0;
const check = (ok, what, extra) => {
  if (!ok) bad++;
  if (!ok || !LOOKS) console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || extra === undefined ? "" : ` ${JSON.stringify(extra)}`}`);
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const s = await open({ width: W, height: H, motion: "reduce", patient: true }), p = s.page;
  try {
    const at = up.cookie.indexOf("=");
    await p.context().addCookies([{ name: up.cookie.slice(0, at), value: up.cookie.slice(at + 1), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    await p.goto(`${BASE}/show/${up.seasonId}/tonight?page=reveal&ep=${up.through}`);
    await p.locator("[data-stage], [data-night]").first().waitFor({ timeout: 120000 });
    const on = () => p.evaluate(() => document.querySelector("[data-night]")?.dataset.night ?? null);
    const reach = async (id) => { await p.waitForFunction((x) => { const n = document.querySelector("[data-night]"); return n?.dataset.night === x && !n.dataset.moving; }, id, { timeout: 20000 }).catch(() => {}); return (await on()) === id; };
    for (let i = 0; i < 20 && !(await on()); i++) {
      if (!i) await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(SHOTS, `0-${i}.png`) });
      const b = await p.locator("[data-stage]").first().boundingBox();
      if (b) await p.mouse.click(b.x + b.width * 0.7, b.y + 8);
      await p.waitForTimeout(700);
    }
    const first = await on();
    const name = (id) => named.get(id) ?? id;
    /** What's wrong on the page that's up, and its picture. */
    const look = async (id) => {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(350);
      await p.screenshot({ path: path.join(SHOTS, `${name(id)}.png`) });
      const wrong = await p.evaluate(() => {
        const box = document.querySelector("[data-night]"), out = [];
        if (document.documentElement.scrollWidth > innerWidth) out.push(`wider than the phone: ${document.documentElement.scrollWidth}`);
        for (const b of box.querySelectorAll("button")) { const r = b.getBoundingClientRect(); if (b.matches("[data-next],[data-back],[data-skip]") && (r.bottom > innerHeight || r.right > innerWidth || r.height < 43)) out.push(`button off the phone: ${b.innerText}`); }
        for (const i of box.querySelectorAll("img")) if (i.complete && !i.naturalWidth) out.push(`picture missing: ${i.alt || i.src.slice(0, 60)}`);
        return out;
      });
      // (Rows that slide go under the people's numbers, on purpose.)
      const slides = await p.locator("[data-night] [data-tall]").count(), over = (await overlapsIn(p, H)).filter((x) => !(slides && /^[+−]?[\d,]+$/.test(x[1])));
      check(!wrong.length && !over.length, `${name(id)}: nothing cut, over or off`, [...wrong, ...over]);
    };
    check(first === "list" || Object.keys(up.games).length === 1, "who went home, then the list", first);
    await look(first);
    const rows = first === "list" ? await p.locator("[data-night] [data-row-of]").evaluateAll((l) => l.map((x) => ({ id: x.dataset.rowOf, big: x.clientHeight > 50 }))) : [];
    // (One game and nothing else: no list, its card comes straight after who went home, and your guesses after it if you made any.)
    const alone = first !== "list", after = alone && (await p.locator("[data-night] [data-next]").filter({ hasText: /guesses/ }).count()) > 0;
    const turns = alone ? (after ? ["guesses"] : []) : rows.filter((r) => r.big).map((r) => r.id), quiet = rows.filter((r) => !r.big).map((r) => r.id);
    if (!alone) check(new Set([...turns, ...quiet]).size === rows.length, "a row a game, each once", rows.length);
    for (const id of turns) {
      await p.locator("[data-night] [data-next]").click();
      await p.waitForTimeout(600);
      // (Somebody new to pick, for each of yours who went home: they come before your guesses.)
      for (let i = 0; i < 9 && !(await on()); i++) {
        if (!LOOKS || !i) await p.screenshot({ path: path.join(SHOTS, `new-${i}.png`) });
        // (A finale's Who won goes on with a tap anywhere.)
        const said = p.getByRole("button", { name: /^(Later|Next|Skip this one)$/ }).last();
        if (await said.isVisible().catch(() => false)) await said.click({ timeout: 5000 }).catch(() => {});
        else await p.mouse.click(W * 0.8, H * 0.5);
        await p.waitForTimeout(900);
      }
      check(await reach(id), `Next is ${name(id)}`, await on());
      await look(id);
      if (LOOKS) continue;
      if (!has("no-reload")) {
        await p.reload();
        await p.locator("[data-night]").first().waitFor({ timeout: 90000 }).catch(() => {});
        check(await reach(id), `loaded again on ${name(id)}, it's ${name(id)}`, await on());
      }
      await p.goBack();
      if (alone) {
        check(await reach(first), `Back from ${name(id)} is ${name(first)}`, await on());
        await p.locator("[data-night] [data-next]").click();
        check(await reach(id), `and Next is ${name(id)} again`, await on());
        continue;
      }
      check(await reach("list"), `Back from ${name(id)} is the list`, await on());
      await p.locator(`[data-night] [data-row-of="${id}"]`).click();
      check(await reach(id), `its row opens ${name(id)} again`, await on());
    }
    // (The end: what there is to do from here under the last page.)
    const end = await p.locator("[data-night]").evaluate((e) => [...e.querySelectorAll("button, a")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).filter(Boolean));
    if (!LOOKS) check(end.some((x) => /^Back to /.test(x)), "the last page has the end's buttons", end.slice(-5));
    if (!alone || after) await p.locator("[data-night] [data-back]").first().click().catch(() => {});
    if (alone) check(await reach(first), "Back from the last page is the only game's card", await on());
    else if (await reach("list"))
      for (const id of quiet) {
        await p.locator(`[data-night] [data-row-of="${id}"]`).click();
        check(await reach(id), `a quiet game opens: ${name(id)}`, await on());
        await look(id);
        await p.locator("[data-night] [data-next], [data-night] [data-back]").last().click();
        check(await reach("list"), `and goes back to the list: ${name(id)}`, await on());
      }
    else check(false, "Back from the last page is the list", await on());
    const errors = s.errors.filter((e) => !/tmdb|CORS|DevTools|ERR_FAILED|HMR/i.test(e));
    check(!errors.length, "no page error", errors.slice(0, 3));
  } catch (e) {
    await p.screenshot({ path: path.join(SHOTS, "stuck.png") }).catch(() => {});
    check(false, e.message.split("\n")[0]);
  } finally {
    await s.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})();
