// Dev-only: the small print where people read it (src/lib/small-print.json, src/new/welcome/about.tsx): /about signed out, the foot of the
// signed-out page, /play's door, About behind Help, and the line over somebody's results. What it says is held to by tests/small-print.test.js;
// this is how it looks: nothing sideways, under 13 px, fainter than 4.5 to 1, or hard to tap; and each door goes where it says.
//
//   node scripts/play/build.js                                                 (/play's files)
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete            (only for the signed-in half)
//   GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3033
//   BASE=http://localhost:3033 node scripts/dev-test/check-small-print.js [--only=out,in] [--shots=<folder>] [--tag=after]
//
// zt people only; writes nothing. A picture of each part at 390 goes in --shots. Exits 1 if anything's wrong.
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const SMALL = require("../../src/lib/small-print.json");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const BASE = process.env.BASE || "http://localhost:3033";
const ONLY = arg("only", "out,in").split(",");
const SHOTS = arg("shots", null);
const TAG = arg("tag", "after");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}-${TAG}.png`) });

/** What's wrong with how `within`'s words are set: too small, too faint on what's behind them, off the side, too small to tap. */
const faults = (page, within) =>
  page.evaluate((within) => {
    const ink = (c) => {
      const cv = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
      cv.fillStyle = c;
      cv.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top, under) => [0, 1, 2].map((i) => (top[3] ? top[i] * top[3] + under[i] * (1 - top[3]) : under[i]));
    const lum = (c) => c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const behind = (e) => {
      const up = [];
      for (let x = e; x; x = x.parentElement) up.push(ink(getComputedStyle(x).backgroundColor));
      return up.reverse().reduce((under, top) => over(top, under), [255, 255, 255]);
    };
    const out = [];
    for (const root of document.querySelectorAll(within))
      for (const e of [root, ...root.querySelectorAll("*")]) {
        const said = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const box = e.getBoundingClientRect();
        if (!box.width) continue;
        const words = e.textContent.trim().slice(0, 30);
        if (e.matches("button, a:not(p a, dd a)") && box.height < 43.5) out.push(`${words}: ${Math.round(box.height)} px to tap`);
        if (!said) continue;
        const s = getComputedStyle(e);
        // The wordmark's outlined words are its lines, not its fill.
        if (parseFloat(s.webkitTextStrokeWidth)) continue;
        if (parseFloat(s.fontSize) < 12.9) out.push(`${words}: ${s.fontSize}`);
        const under = behind(e);
        const [a, b] = [lum(over(ink(s.color), under)), lum(under)].sort((x, y) => y - x);
        if ((a + 0.05) / (b + 0.05) < 4.5) out.push(`${words}: ${((a + 0.05) / (b + 0.05)).toFixed(1)} to 1`);
        if (box.right > innerWidth + 1 || box.left < -1) out.push(`${words}: off the side`);
      }
    if (document.documentElement.scrollWidth > innerWidth) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    return out;
  }, within);
/** Not ours to put right: a session nobody has, and ESPN having a bad minute. */
const real = (list) => list.filter((e) => !/401|espn\.com/.test(e));
const settle = (page) => page.waitForTimeout(700);

async function signedOut() {
  for (const [width, height] of [[390, 844], [320, 640], [1280, 800]]) {
    const { page, close, errors } = await open({ width, height, motion: "reduce" });
    try {
      const asked = [];
      page.on("request", (r) => asked.push(new URL(r.url()).pathname));
      const res = await page.goto(`${BASE}/about`, { waitUntil: "load" });
      await page.locator("[data-about]").waitFor();
      await settle(page);
      ok(res.status() === 200 && new URL(page.url()).pathname === "/about", `${width}: /about opens to a stranger`, page.url());
      ok(!(await page.locator("[data-about-report]").count()), `${width}: and offers no button that needs an account`);
      const wrong = await faults(page, "main");
      ok(!wrong.length, `${width}: /about reads`, wrong);
      if (width === 390) {
        await shot(page, "about-1");
        ok((await page.locator('[data-credit="tmdb"] img').evaluate((i) => i.naturalWidth)) > 0, "TMDB's logo is there");
        await page.locator('[data-about-part="from"]').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 12));
        await shot(page, "about-2");
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await shot(page, "about-3");
      } else await shot(page, `about-${width}`);

      await page.goto(`${BASE}/welcome/old`, { waitUntil: "load" });
      await page.locator(".lp-foot").scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await settle(page);
      const foot = await page.locator(".lp-foot").innerText();
      ok([SMALL.fun, SMALL.ai, SMALL.apart].every((l) => foot.includes(l)), `${width}: the signed-out page's foot has the three lines`, foot);
      const low = await faults(page, ".lp-foot");
      ok(!low.length, `${width}: and it reads`, low);
      await shot(page, `foot-${width}`);
      await page.locator(".lp-foot").getByText("About", { exact: true }).click();
      await page.locator("[data-about]").waitFor();
      ok(true, `${width}: its About opens /about`);

      await page.goto(`${BASE}/play`, { waitUntil: "load" });
      await page.locator('[data-door]:not([data-door="looking"])').waitFor({ timeout: 20_000 });
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await settle(page);
      const small = await page.locator("[data-small]").innerText();
      ok([SMALL.fun, SMALL.apartPlay, "Scores and photos from ESPN"].every((l) => small.includes(l)) && !/\bAI\b/.test(small), `${width}: /play's foot, with nothing of AI`, small);
      const door = await faults(page, "[data-small]");
      ok(!door.length, `${width}: and it reads`, door);
      await shot(page, `play-${width}`);
      ok(!real(errors).length, `${width}: no errors`, real(errors).slice(0, 3));
    } finally {
      await close();
    }
  }
}

async function signedIn() {
  const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
  for (const [width, height] of [[390, 844], [320, 640]]) {
    const { page, close, errors } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width, height, motion: "reduce", keep: true });
    try {
      await page.goto(`${BASE}/settings?page=help`, { waitUntil: "load" });
      await page.locator('[data-row="about"]').waitFor();
      await settle(page);
      await shot(page, `help-${width}`);
      await page.locator('[data-row="about"]').click();
      await page.locator("[data-about]").waitFor();
      await settle(page);
      const wrong = await faults(page, '[role="dialog"]:not([aria-hidden="true"])');
      ok(!wrong.length, `${width}: About, behind Help`, wrong);
      await shot(page, `help-about-${width}`);
      await page.locator("[data-about-report]").click();
      await page.locator("[data-report-sheet]").waitFor();
      ok(await page.locator("[data-report-text]").isVisible(), `${width}: taking something down is the report, over the page`);
      await settle(page);
      await shot(page, `help-report-${width}`);
      await page.keyboard.press("Escape");
      await page.locator("[data-report-sheet]").waitFor({ state: "detached" });
      if (await page.locator("[data-about]").count()) await page.goBack();
      await page.locator('[data-you-page="Help"]').waitFor();
      ok(!(await page.locator("[data-about]").count()), `${width}: Back is Help`);

      await page.goto(`${BASE}/show/${W.survivorSeasonId}/episodes`, { waitUntil: "load" });
      await page.locator("[data-page]:not([aria-hidden]) [data-person]").first().click();
      await page.locator("[data-face-card]").waitFor();
      await settle(page);
      const said = page.locator("[data-face-card] p", { hasText: /Not right\? Tap it/ }).first();
      const line = await said.innerText();
      ok(/looked up by AI\. Not right\? Tap it/i.test(line), `${width}: over somebody's night, who looked it up and what to do`, line);
      const head = await said.evaluate((e) => e.getClientRects().length && e.offsetHeight < 60 && e.scrollWidth <= e.clientWidth);
      ok(head, `${width}: and it fits`);
      await shot(page, `night-${width}`);
      ok(!real(errors).length, `${width}: no errors`, real(errors).slice(0, 3));
    } finally {
      await close();
    }
  }
}

(async () => {
  if (ONLY.includes("out")) await signedOut();
  if (ONLY.includes("in")) await signedIn();
  console.log(bad ? `${bad} wrong` : "all as it should be");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
