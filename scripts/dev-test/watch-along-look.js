// Dev-only: one watch along as it stands, looked at (docs/design-round/watch-along-2/): its first screen at each height, what's on it
// counted (things to read, controls, how many of the chat's lines are people's), and what moves by itself over a while, with a film.
//
//   node scripts/dev-test/watch-along-look.js --url="/?page=live&league=basketball%2Fnba&event=401910169&go=live" --name=nba
//        [--user=zt_nd_alex] [--heights=844,667] [--width=390] [--watch=60] [--film] [--headers='{"x-gys-reddit":"http://…"}'] [--click="Jump to live>Show it"]
//        [--pace=5|all|2|10] [--out=.ui-atlas/stories/watch-along-2/now]
//
// Frames: <out>/<name>-<height>.png, and -end.png after --watch seconds; <out>/<name>.webm with --film; the counts in <out>/<name>.json.
// Also a module: `look(page, seconds)` gives the counts of the page it's handed. Needs the dev server (BASE) and someone who can sign in.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

/** What's on the first screen: controls (buttons, links, inputs, sliders), the words, the chat's lines by whose they are. */
const count = (page) =>
  page.evaluate(() => {
    const seen = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.opacity === "0") return false;
      const at = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      return !at || el.contains(at) || at.contains(el);
    };
    const layer = [...document.querySelectorAll("[role=dialog], [data-layer]")].filter(seen).pop() ?? document.body;
    const controls = [...layer.querySelectorAll("button, a[href], input, textarea, [role=separator][tabindex]")].filter(seen);
    const words = new Set();
    const walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const t = n.textContent.trim();
      if (!t || !seen(n.parentElement)) continue;
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.width < 2) continue;
      words.add(`${Math.round(r.top)}:${Math.round(r.left)}:${t}`);
    }
    const lines = [...layer.querySelectorAll(":is([data-sport-chat],[data-watch-chat],[data-lab-list]) > li")].filter(seen);
    const pane = layer.querySelector(":is([data-sport-chat],[data-watch-chat],[data-lab-list])")?.getBoundingClientRect();
    const h = (sel) => layer.querySelector(sel)?.getBoundingClientRect().height ?? 0;
    return {
      height: innerHeight,
      controls: controls.length,
      controlNames: controls.map((c) => (c.getAttribute("aria-label") || c.getAttribute("placeholder") || c.textContent || "").trim().slice(0, 50)),
      texts: words.size,
      texted: [...words].map((w) => w.split(":").slice(2).join(":")).join(" | ").slice(0, 1500),
      chat: { px: Math.round(pane?.height ?? 0), share: pane ? Math.round((100 * pane.height) / innerHeight) : 0, lines: lines.length, reddit: [...layer.querySelectorAll("[data-chat-reddit], [data-lab-comment], [data-lab-stretch], [data-lab-ticker]")].filter(seen).length, people: [...layer.querySelectorAll("[data-chat-couch], [data-lab-person]")].filter(seen).length },
      top: Math.round(h("[data-live-top]")),
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });

/** What moves by itself over `seconds`: chat lines come and how far a line you were reading was pushed, and parts whose place or words changed. */
async function moves(page, seconds) {
  return page.evaluate(async (seconds) => {
    const PARTS = { "the score or clock": "header", "your games' chips": "[data-wa-overview] > *:first-child", "the field or the cast": "[data-wa-overview] > *:last-child", "the bar": "[data-sport-bar], [data-watch-bar]", "the seam": "[data-live-split]" };
    const list = () => document.querySelector(":is([data-sport-chat],[data-watch-chat],[data-lab-list])");
    const ids = () => [...(list()?.children ?? [])].map((l) => l.getAttribute("data-reddit-id") ?? l.textContent.slice(0, 60));
    const was = {};
    const out = { seconds, reddit: 0, people: 0, chatPx: 0, words: {}, shifted: {} };
    let known = new Set(ids());
    let last = list()?.lastElementChild ?? null;
    let lastTop = last?.getBoundingClientRect().top ?? 0;
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 250));
      for (const [k, sel] of Object.entries(PARTS)) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const now = { top: Math.round(r.top), h: Math.round(r.height), t: el.textContent };
        if (was[k] && was[k].t !== now.t) out.words[k] = (out.words[k] ?? 0) + 1;
        if (was[k] && (was[k].top !== now.top || was[k].h !== now.h)) out.shifted[k] = (out.shifted[k] ?? 0) + 1;
        was[k] = now;
      }
      for (const l of list()?.children ?? []) {
        const id = l.getAttribute("data-reddit-id") ?? l.textContent.slice(0, 60);
        if (known.has(id)) continue;
        known.add(id);
        if (l.matches("[data-chat-reddit]")) out.reddit++;
        else if (l.matches("[data-chat-couch]")) out.people++;
      }
      if (last?.isConnected) {
        const t = last.getBoundingClientRect().top;
        out.chatPx += Math.max(0, lastTop - t);
      }
      last = list()?.lastElementChild ?? null;
      lastTop = last?.getBoundingClientRect().top ?? 0;
    }
    out.chatPx = Math.round(out.chatPx);
    return out;
  }, seconds);
}

async function main() {
  const OUT = path.resolve(opt("out", ".ui-atlas/stories/watch-along-2/now"));
  const name = opt("name", "look");
  const heights = opt("heights", "844,667").split(",").map(Number);
  const width = Number(opt("width", "390"));
  const watch = Number(opt("watch", "0"));
  fs.mkdirSync(OUT, { recursive: true });
  const said = [];
  for (const [i, height] of heights.entries()) {
    const film = args.includes("--film") && i === 0;
    const b = await open({ user: opt("user", "zt_nd_alex"), pass: "zt-pass-12345", width, height, headers: opt("headers") ? JSON.parse(opt("headers")) : undefined, video: film ? OUT : null });
    const p = b.page;
    try {
      if (opt("pace")) await p.context().addInitScript((v) => localStorage.setItem("gys-reddit-pace", v), opt("pace"));
      await p.goto(BASE + opt("url", "/"), { waitUntil: "load", timeout: 120000 });
      for (const c of (opt("click") ?? "").split(">").filter(Boolean)) await p.getByRole("button", { name: new RegExp(c, "i") }).first().click({ timeout: 12000 }).catch(() => {});
      await p.locator(":is([data-sport-chat],[data-watch-chat],[data-lab-list])").waitFor({ timeout: 90000 });
      await b.quiet();
      await p.waitForTimeout(Number(opt("settle", "9000")));
      await p.screenshot({ path: path.join(OUT, `${name}-${height}.png`) });
      const c = await count(p);
      if (watch && i === 0) {
        c.moves = await moves(p, watch);
        await p.screenshot({ path: path.join(OUT, `${name}-${height}-end.png`) });
        c.after = (await count(p)).chat;
      }
      c.errors = b.errors.slice(0, 5);
      said.push(c);
      console.log(JSON.stringify(c, null, 1));
      if (film) {
        const v = p.video();
        await b.close();
        fs.renameSync(await v.path(), path.join(OUT, `${name}.webm`));
        continue;
      }
    } catch (e) {
      await p.screenshot({ path: path.join(OUT, `${name}-${height}-failed.png`) }).catch(() => {});
      console.log(`${name} at ${height}: ${e.message.slice(0, 400)}`);
    }
    await b.close().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(said, null, 1));
}

module.exports = { count, moves };
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
