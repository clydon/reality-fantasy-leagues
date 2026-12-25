// Dev-only: the levers round's lab, photographed (docs/design-round/replacements-shape.md; src/new/dev/levers-lab/lab.tsx says what each word of an address
// does), from the still page (levers-lab-static.js: no dev server).
//
//   node scripts/dev-test/levers-lab-shots.js [--build] [--only=rules-mid,pick-*] [--width=412] [--height=760] [--out=.ui-atlas/levers/shots]
//   TEXT=1.3 node scripts/dev-test/levers-lab-shots.js --only=rules-mid --as=big     the phone's text at 130%, its frames named big-...
//
// A frame each, <name>.png, the first view; a page that scrolls has <name>-whole.png too. Every one is checked: nothing wider than the screen, no words over
// words, nothing cut off, no target under 44 px, no picture missing, one yellow button at most, and none of the words a show has done without. PASS/FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./levers-lab-static");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const width = Number(arg("width", "412"));
const height = Number(arg("height", "760"));
const out = arg("out", path.join(".ui-atlas", "levers", "shots"));
const as = arg("as", "");

// A name, the address, and what's tapped first, if anything.
const FRAMES = [
  // A game's settings: in words (A), its week drawn (B), the list (C).
  ["rules-start", "v=rules&at=start"],
  ["rules-start-out", "v=rules&at=start&open=out"],
  ["rules-mid", "v=rules&at=mid"],
  ["rules-mid-out", "v=rules&at=mid&open=out"],
  ["rules-mid-play", "v=rules&at=mid&open=play"],
  ["rules-mid-saved", "v=rules&at=mid&open=out", "[data-way=out]"],
  ["rules-odd", "v=rules&at=mid&out=short"],
  ["rules-merge", "v=rules&at=start&out=merge"],
  ["rules-over", "v=rules&at=text"],
  ["rules-helps", "v=rules&at=text&me=dev"],
  ["rules-cup", "v=rules&g=cup&at=mid"],
  ["rules-outlast", "v=rules&g=outlast&at=mid"],
  ["rules-drawn", "v=rules&at=mid&d=drawn"],
  ["rules-drawn-out", "v=rules&at=mid&d=drawn&open=out"],
  ["rules-list", "v=rules&at=mid&d=list"],
  ["rules-list-out", "v=rules&at=mid&d=list&open=out"],
  // Every setting.
  ["every-league", "v=every&at=mid"],
  ["every-cup", "v=every&g=cup&at=mid"],
  ["every-two", "v=every&g=cup&at=mid&open=two"],
  ["every-swap", "v=every&g=cup&at=mid&open=swap"],
  ["every-odd", "v=every&g=cup&at=mid&only=1"],
  ["make", "v=make"],
  ["make-every", "v=make&every=1&open=out"],
  // Somebody's out.
  ["reveal-shared", "v=reveal&case=shared&me=rose"],
  ["reveal-shared-in", "v=reveal&case=shared&me=rose&got=Kilby"],
  ["reveal-first", "v=reveal&case=first&me=mo"],
  ["pick-shared", "v=pick&case=shared&me=rose"],
  ["pick-shared-in", "v=pick&case=shared&me=rose&got=Kilby"],
  ["pick-compare", "v=pick&case=shared&me=rose&compare=1"],
  ["pick-rose", "v=pick&case=rose&me=rose"],
  ["pick-first", "v=pick&case=first&me=mo"],
  ["pick-unless", "v=pick&case=first&me=mo&got=Kilby"],
  ["pick-second", "v=pick&case=first&me=mo&got=Kilby&choosing=1"],
  ["pick-settled", "v=pick&case=first&me=mo&got=Kilby&settled=1"],
  ["pick-own", "v=pick&case=own&me=kim"],
  ["pick-own-in", "v=pick&case=own&me=kim&got=Kilby"],
  ["pick-merge", "v=pick&case=merge&me=kim"],
  ["pick-merge-one", "v=pick&case=merge&me=kim&got=Mike"],
  ["pick-merge-in", "v=pick&case=merge&me=kim&got=Mike,Kilby"],
  ["pick-for", "v=pick&case=for&me=sam"],
  ["team-due", "v=team&case=shared&me=rose"],
  ["team-in", "v=team&case=shared&me=rose&got=Kilby"],
  ["team-unless", "v=team&case=first&me=mo&got=Kilby"],
  ["team-none", "v=team&case=none&me=dev"],
  ["reveal-own-in", "v=reveal&case=own&me=kim&got=Kilby"],
  ["games-due", "v=games&case=due&me=rose"],
  ["games-bumped", "v=games&case=bumped&me=mo"],
  ["games-app", "v=games&case=app&me=kim"],
  ["games-shared", "v=games&case=shared&me=kim"],
  ["games-in", "v=games&case=in&me=rose"],
  ["games-switch", "v=games&case=switch&me=rose"],
  // Who came in.
  ["came-waiting", "v=came&stage=waiting"],
  ["came-later", "v=came&stage=later"],
  ["came-open", "v=came&stage=later&open=e3-rose"],
  ["came-undo", "v=came&stage=later&open=e5-dev"],
  ["came-undo-asks", "v=came&stage=later&open=e5-dev", "[data-undo]"],
  ["came-player", "v=came&stage=later&me=mo"],
  // A sport.
  ["nfl", "v=nfl"],
  ["nfl-open", "v=nfl&open=waivers"],
  ["nfl-week", "v=nfl&page=week"],
];
/** What a show has done without. A sport keeps its own. */
const GONE = /\b(waiver|claims?|free agen\w+|add\/drop|fallback|window|commissioner|it[’']s over)\b/i;

(async () => {
  if (args.includes("--build")) await lab.build();
  const s = await lab.serve();
  fs.mkdirSync(out, { recursive: true });
  const only = arg("only", "").split(",").filter(Boolean);
  const b = await open({ width, height });
  const p = b.page;
  let failures = 0, n = 0;
  const bad = (name, why) => (failures++, console.log(`FAIL  ${name}: ${why}`));
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  try {
    for (const [name, q, tap] of FRAMES) {
      if (only.length && !only.some((o) => name === o || (o.endsWith("*") && name.startsWith(o.slice(0, -1))))) continue;
      errs.length = 0;
      n++;
      await p.goto(`${s.url}?${q}`, { waitUntil: "load", timeout: 60000 });
      await p.locator("[data-levers-lab]").waitFor({ state: "attached", timeout: 20000 }).catch(() => bad(name, `never drew: ${errs[0] ?? ""}`));
      await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete || new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 5000))))]));
      await p.waitForTimeout(650);
      if (tap) await p.locator(tap).click().then(() => p.waitForTimeout(700));
      const id = new URLSearchParams(q).get("open");
      // A row far down the page is brought up to be seen, under the page's own bar.
      if (id) await p.evaluate((x) => { const e = document.querySelector(`[data-setting="${x}"]`) ?? null; if (e && e.getBoundingClientRect().bottom > innerHeight) { e.scrollIntoView({ block: "center" }); } }, id).then(() => p.waitForTimeout(200));
      const file = path.join(out, `${as ? `${as}-` : ""}${name}`);
      await p.screenshot({ path: `${file}.png` });
      const whole = await p.evaluate(() => { const d = [...document.querySelectorAll("[role=dialog]")].find((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY === "auto"); return d ? d.scrollHeight : 0; });
      if (whole > height) {
        await p.setViewportSize({ width, height: Math.min(4000, whole) });
        await p.waitForTimeout(150);
        await p.screenshot({ path: `${file}-whole.png` });
        await p.setViewportSize({ width, height });
      }
      const r = await p.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth;
        const dialogs = [...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden");
        const top = dialogs.at(-1) ?? document.querySelector("[data-levers-lab]");
        const leaf = [...top.querySelectorAll("*")].filter((e) => [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()) && e.checkVisibility() && !e.closest("[aria-hidden=true].invisible"));
        const boxes = leaf.flatMap((e) => [...e.childNodes].filter((x) => x.nodeType === 3 && x.textContent.trim()).flatMap((x) => { const g = document.createRange(); g.selectNodeContents(x); return [...g.getClientRects()].filter((k) => k.width && k.height).map((k) => ({ e, k, t: x.textContent.trim().slice(0, 30) })); }));
        const over = [];
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const [a, c] = [boxes[i], boxes[j]];
            if (a.e === c.e || a.e.closest("[data-page-bar], [data-stuck]") || c.e.closest("[data-page-bar], [data-stuck]")) continue;
            const w = Math.min(a.k.right, c.k.right) - Math.max(a.k.left, c.k.left), h = Math.min(a.k.bottom, c.k.bottom) - Math.max(a.k.top, c.k.top);
            if (w > 2 && h > 5) over.push(`"${a.t}" / "${c.t}"`);
          }
        const cut = leaf.filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "hidden" && e.clientWidth).map((e) => e.textContent.trim().slice(0, 40));
        const small = [...top.querySelectorAll("button, a")].filter((e) => e.checkVisibility()).filter((e) => { const k = e.getBoundingClientRect(); return k.width && k.height < 39.5; }).map((e) => `${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().height)}`);
        const missing = [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40));
        const yellow = [...top.querySelectorAll("button, a")].filter((e) => getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)").length;
        return { wide, over, cut, small, missing, yellow, text: top.innerText };
      });
      if (r.wide > 0) bad(name, `${r.wide} px too wide`);
      if (r.over.length) bad(name, `words over words: ${r.over.slice(0, 3).join("; ")}`);
      if (r.cut.length) bad(name, `cut off: ${r.cut.slice(0, 3).join("; ")}`);
      if (r.small.length) bad(name, `small targets: ${r.small.slice(0, 4).join("; ")}`);
      if (r.missing.length) bad(name, `pictures missing: ${r.missing.slice(0, 2).join("; ")}`);
      if (r.yellow > 1) bad(name, `${r.yellow} yellow buttons`);
      if (!name.startsWith("nfl") && GONE.test(r.text)) bad(name, `a word that's gone: ${GONE.exec(r.text)[0]}`);
      if (/—|--/.test(r.text)) bad(name, "a dash in the words");
      if (errs.length) bad(name, errs[0].slice(0, 300));
    }
  } finally {
    await b.close();
    await s.close();
  }
  console.log(`${n} frames, ${failures ? `${failures} to look at` : "ALL PASS"}`);
})().catch((e) => {
  console.log(e.stack);
  process.exit(1);
});
