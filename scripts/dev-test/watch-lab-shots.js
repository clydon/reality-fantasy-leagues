/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the watch along's drawing (docs/design-round/watch-along-one-spec.md; src/new/dev/watch-lab/), every picture of it, from the still page (lab-static.js: no Next server, no database,
// nobody signed in). Says words over words, what's cut, off the edge or under the clock, small targets, pictures that didn't come and the page's errors. ESPN's logos and a player's picture are downloaded beside
// the pictures and handed over: never in the repo.
// The ones in THEN are tapped or typed into first; the ones with "keys" have a phone's number keys up.
//   node scripts/dev-test/watch-lab-shots.js [--only=first,card] [--width=412] [--height=760] [--out=<folder>] [--art=<folder>] [--keep]     --keep: the lab as last bundled
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const lab = require("./lab-static")("watch-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const W = Number(arg("width", "412"));
const H = Number(arg("height", "760"));
const OUT = path.resolve(arg("out", path.join(lab.base, `shots-${W}`)));
const ART = path.resolve(arg("art", path.join(lab.base, "art")));
const only = arg("only").split(",").filter(Boolean);
const NAMES = ["start", "start-unset", "first", "ask", "asked", "guess", "riding", "card", "scored", "name", "phrase", "any", "them", "now", "back", "games", "where", "paused", "paused-late", "ended", "doors", "friends-first", "friends-ask", "friends-asked", "too", "friends", "who", "friends-paused", "friends-ended", "open", "open-ended", "sport", "sport-ask", "sport-paused", "sport-ended", "sport-open", "sport-open-ask", "start-live", "start-part", "late", "live", "live-moved", "live-late", "where-live", "rec", "rec-skipped", "rec-again", "rec-back", "rec-blind", "where-rec", "rec-forgot", "rec-twice", "rec-never", "rec-card", "rec-right", "rec-hour", "slow", "slow-end", "friends-2", "friends-6", "friends-12", "asked-12", "riding-12", "who-2", "who-6", "who-12", "gone", "asleep", "asleep-over", "put", "same", "dev-paused", "boards", "sport-late", "sport-behind", "sport-12", "sport-rec", "sport-rec-next", "sport-rec-never", "sport-half", "sport-half-next", "sport-tv", "ball-rec", "ball-rec-next", "ball-tv", "sport-away", "start-two", "start-two-live", "start-been", "start-length", "start-odd", "start-odd-rec", "where-box", "fewer"];
/** A moment that needs a tap or two first: where it starts, and the taps. */
const tap = (p, sel) => p.locator(sel).filter({ visible: true }).first().click({ timeout: 4000 });
const slideTo = (p, secs) => p.locator("[data-slider] input").fill(String(secs)).then(() => p.evaluate(() => document.activeElement?.blur()));
/** The phone's own keyboard, 270 px of digits: the page is told as a phone tells it, and the keys are drawn where they'd be. What isn't in a sheet, the browser moves up till the field's in sight. */
const keysUp = (p) => p.evaluate(async (tall) => {
  const vv = window.visualViewport, left = innerHeight - tall;
  Object.defineProperty(vv, "height", { configurable: true, get: () => left });
  vv.dispatchEvent(new Event("resize"));
  await new Promise((ok) => setTimeout(ok, 500));
  const open = document.querySelector("[data-length-open]") ?? document.activeElement;
  if (!open.closest("[role=dialog]")) document.querySelector("main").style.transform = `translateY(${-Math.min(tall, Math.max(0, open.getBoundingClientRect().bottom + 12 - left))}px)`;
  const k = document.createElement("div");
  k.dataset.keys = "";
  k.setAttribute("aria-hidden", "true");
  k.style.cssText = `position:fixed;inset:auto 0 0;height:${tall}px;z-index:999;background:#14171f;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:10px 6px 26px`;
  k.innerHTML = [1, 2, 3, "−", 4, 5, 6, "", 7, 8, 9, "⌫", ",", 0, ".", "✓"].map((x) => `<i style="display:grid;place-items:center;border-radius:6px;background:#2a2f3b;font:500 22px Archivo">${x}</i>`).join("");
  document.body.append(k);
  await new Promise((ok) => setTimeout(ok, 300));
}, 270);
const typeLength = async (p, h, m) => { await tap(p, "[data-length]"); await p.keyboard.type(h); await p.keyboard.press("Enter"); await p.keyboard.type(m); };
const THEN = {
  "start-open": ["start", (p) => tap(p, "[data-length]")],
  "start-typing": ["start", (p) => typeLength(p, "1", "30")],
  "start-slip": ["start", async (p) => { await tap(p, "[data-length]"); await p.locator("[data-len=m]").fill("12"); await tap(p, "[data-length-set]"); }],
  "start-keys": ["start", async (p) => { await typeLength(p, "1", "30"); await keysUp(p); }],
  "start-two-keys": ["start-two", async (p) => { await typeLength(p, "1", "30"); await keysUp(p); }],
  "start-part-on": ["start-part", (p) => slideTo(p, 1450)],
  "where-open": ["where", (p) => typeLength(p, "1", "9")],
  "where-keys": ["where", async (p) => { await typeLength(p, "1", "9"); await keysUp(p); }],
  "where-digits": ["where", async (p) => { await tap(p, "[data-where-at]"); await p.keyboard.type("3830"); await keysUp(p); }],
  "asleep-where": ["asleep", (p) => tap(p, "[data-other-time]")],
  "asleep-past": ["asleep", async (p) => { await tap(p, "[data-other-time]"); await slideTo(p, 2650); }],
  "asleep-back": ["asleep", async (p) => { await tap(p, "[data-other-time]"); await slideTo(p, 1180); }],
};
NAMES.push(...Object.keys(THEN));

/** The four teams' logos and a player from each game, asked for once. */
async function art() {
  const file = path.join(ART, "art.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  fs.mkdirSync(ART, { recursive: true });
  const uri = async (href, size) => `data:image/png;base64,${(await sharp(Buffer.from(await (await fetch(href)).arrayBuffer())).resize(size, size, { fit: "cover", position: "top" }).png({ palette: true }).toBuffer()).toString("base64")}`;
  const all = [];
  for (const [league, two] of [["football/nfl", ["ARI", "SF"]], ["baseball/mlb", ["BOS", "NYY"]]]) all.push(...(await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/teams?limit=40`)).json()).sports[0].leagues[0].teams.map((x) => x.team).filter((x) => two.includes(x.abbreviation)));
  const logos = {};
  for (const t of all) {
    const on = (k) => uri(t.logos.find((x) => x.rel.includes(`primary_logo_on_${k}_color`)).href, 180);
    logos[t.id] = { main: t.color, alt: t.alternateColor, onMain: await on("primary"), onAlt: await on("secondary") };
  }
  const head = (league, id) => uri(`https://a.espncdn.com/combiner/i?img=/i/headshots/${league}/players/full/${id}.png&w=160&h=160&scale=crop`, 160).catch(() => null);
  const out = { logos, heads: { mcbride: await head("nfl", 4361307), rice: await head("mlb", 5016968) } };
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}
module.exports = { art, lab, NAMES, THEN, keysUp };

if (require.main === module)
  (async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const a = await art();
    if (!process.argv.includes("--keep")) await lab.build();
    const s = await lab.serve();
    const b = await open({ width: W, height: H, motion: "reduce" });
    await b.page.addInitScript((x) => ((window.__LOGOS = x.logos), (window.__HEADS = x.heads)), a);
    const errors = [];
    b.page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
    let found = 0;
    for (const name of NAMES) {
      if (only.length && !only.includes(name)) continue;
      const [from, then] = THEN[name] ?? [name];
      await b.page.goto(`${s.url}?at=${from}`, { waitUntil: "load" });
      await b.page.locator("[data-screen]").first().waitFor({ timeout: 15000, state: "attached" }).catch(() => {});
      await b.page.evaluate(() => document.fonts.ready);
      await b.page.waitForTimeout(450);
      if (then) await then(b.page).then(() => b.page.waitForTimeout(450)).catch((e) => errors.push(`${name}: ${e.message.slice(0, 200)}`));
      await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
      const got = await b.page.evaluate(() => {
        const all = [...document.querySelectorAll("main *, [role=dialog] *")];
        const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
        const box = (e) => e.getBoundingClientRect();
        const slides = (e) => e.closest("[data-cast], [data-slides]");
        const shown = (e) => { const r = box(e), t = e.closest("[data-talk]"); return r.width && r.bottom > 0 && r.top < innerHeight && (!t || r.top >= box(t).top); };
        return {
          wide: document.scrollingElement.scrollWidth > innerWidth + 1,
          tall: document.scrollingElement.scrollHeight > innerHeight + 1,
          cut: all.filter((e) => !e.children.length && e.textContent.trim() && !e.closest(".sr-only") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
          off: all.filter((e) => !e.children.length && e.textContent.trim() && !slides(e)).filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(box(e))).map(text),
          // The head's left half never runs under its clock, mark or words.
          under: [...document.querySelectorAll("header [data-who]")].flatMap((w) => [...w.querySelectorAll("*")].filter((e) => box(e).width && !e.closest("[data-slides]") && box(e).right > box(w).right + 1)).map((e) => text(e) || e.tagName),
          low: all.filter((e) => e.matches("button, input") && !e.closest("[data-talk]")).filter((e) => box(e).bottom > innerHeight + 1).map(text),
          broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
          small: all.filter((e) => e.matches("button")).filter((e) => shown(e) && (box(e).height < 44 || box(e).width < 40)).map(text),
          lines: document.querySelectorAll("[data-talk] li").length ? [...document.querySelectorAll("[data-talk] li")].filter((e) => shown(e)).length : null,
        };
      });
      const over = await overlapsIn(b.page, H);
      const say = [got.wide && "TOO WIDE", got.tall && "TOO TALL", ...["cut", "off", "under", "low", "broken", "small"].map((k) => got[k].length && `${k} ${got[k].join("|")}`), over?.length && `over ${JSON.stringify(over).slice(0, 300)}`].filter(Boolean);
      found += say.length;
      console.log(`${name}: ${got.lines ?? "-"} lines  ${say.join("  ")}`);
    }
    if (errors.length) console.log("ERRORS", [...new Set(errors)].join("\n"));
    await b.close();
    await s.close();
    console.log(found || errors.length ? `${found} to look at` : "clean");
    process.exit(errors.length ? 1 : 0);
  })();
