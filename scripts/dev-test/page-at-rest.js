/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: what a page asks of a phone while nothing happens on it: how much of the time its own thread works, how often its styles are worked out, and what on
// it never stops moving, with whether a browser can move that by itself (transform, opacity) or draws it again every frame. A ring by "Live" kept the watch along
// working a third of the time for as long as a game was on (2026-12-24); every other page took one to five in a hundred. For a page that's left open for hours.
//
//   BASE=http://127.0.0.1:3158 node scripts/dev-test/page-at-rest.js --user=zt_nd_alex --path="/show/<id>/tonight?page=watch&ep=5" [--tap="text=Start"] [--seconds=15]
//        [--most=12]   exit 1 where it works more than so many in a hundred
// Compared with the same page with nothing moving on it, so a busy machine is told from a busy page. Password: --pass (the fixtures').
const { open, BASE } = require("./browser");

/** What's moving, and which of it is drawn again each frame. */
const MOVING = () =>
  document.getAnimations().flatMap((a) => {
    if (a.playState !== "running") return [];
    const t = a.effect?.target;
    const props = [...new Set((a.effect?.getKeyframes?.() ?? []).flatMap((f) => Object.keys(f).filter((k) => !["offset", "computedOffset", "easing", "composite"].includes(k))))];
    const draws = props.filter((k) => !["transform", "opacity", "translate", "scale", "rotate"].includes(k));
    return [`${draws.length ? "DRAWS " : ""}${a.animationName ?? a.transitionProperty ?? "script"} (${props.join(", ")}) on ${(t?.getAttribute?.("class") ?? t?.tagName ?? "?").slice(0, 60)}`];
  });

/** How much of the next `seconds` the page's own thread works, its script's part of it, how often its styles are worked out, and what's moving on it. */
async function atRest(page, seconds = 15) {
  const c = await page.context().newCDPSession(page);
  await c.send("Performance.enable");
  const read = async () => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const from = await read();
  await page.waitForTimeout(seconds * 1000);
  const to = await read();
  await c.detach();
  const s = to.Timestamp - from.Timestamp;
  const share = (k) => ((to[k] - from[k]) / s) * 100;
  return { works: share("TaskDuration"), script: share("ScriptDuration"), styles: (to.RecalcStyleCount - from.RecalcStyleCount) / s, moving: [...new Set(await page.evaluate(MOVING))] };
}
const words = (r) => `works ${r.works.toFixed(1)} in 100, its script ${r.script.toFixed(1)}, styles worked out ${r.styles.toFixed(0)} times a second`;
module.exports = { atRest, words };

if (require.main === module)
  (async () => {
    const arg = (k, d = "") => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
    const [SECONDS, MOST] = [Number(arg("seconds", "15")), Number(arg("most", "0"))];
    if (!arg("path")) throw new Error("--path=<the page's address>");
    const b = await open({ user: arg("user", "zt_nd_alex"), pass: arg("pass", "zt-pass-12345"), width: 412, height: 760, worker: false });
    const { page } = b;
    await page.goto(`${BASE}${arg("path")}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(5000);
    if (arg("tap")) {
      await page.locator(arg("tap")).first().click();
      await page.waitForTimeout(4000);
    }
    const rest = await atRest(page, SECONDS);
    console.log(`as it is: ${words(rest)}`);
    for (const m of rest.moving) console.log(`   moving: ${m}`);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
    await page.waitForTimeout(500);
    console.log(`nothing moving: ${words(await atRest(page, SECONDS))}`);
    await b.close();
    process.exit(MOST && rest.works > MOST ? 1 : 0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
