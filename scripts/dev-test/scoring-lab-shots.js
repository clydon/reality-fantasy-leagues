// Dev-only: the Scoring round's lab, photographed (docs/design-round/scoring-spec.md; src/new/dev/scoring-lab/lab.tsx says what each word
// of an address does). By default from the still page (scoring-lab-static.js: no dev server); --base=http://localhost:3035/home/scoring-lab
// takes it from the app itself, signed in as new-fixture.js's alex.
//
//   node scripts/dev-test/scoring-lab-shots.js [--set=all|look] [--only=board-read,...] [--width=390] [--build] [--out=.ui-atlas/scoring/shots]
//
// A frame each: <name>.png (the first view, 844 tall) and <name>-whole.png (the page). It checks every one: nothing wider than the screen,
// no words over words, no target under 44 px, no picture missing, and none of our own words on it. PASS/FAIL printed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./scoring-lab-static");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const width = Number(arg("width", "390"));
const out = arg("out", path.join(".ui-atlas", "scoring", "shots"));

const PAID = "rewardChallengeWon";
/** Each way, the same nine looks at the Survivor league, then the other games. */
const FRAMES = [];
for (const d of ["board", "episode", "worth"]) {
  const f = (name, q) => FRAMES.push([`${d}-${name}`, `d=${d}&${q}`]);
  f("read", "w=survivor");
  f("why", "w=survivor&why=1&as=player");
  f("open", `w=survivor&open=${PAID}&all=1`);
  f("change", `w=survivor&all=1&open=${PAID}&e=${PAID}:2`);
  f("changed", `w=survivor&all=1&e=${PAID}:2`);
  f("ways", "w=survivor&sheet=ways");
  f("nominus", "w=survivor&way=nominus&all=1");
  f("clear", "w=survivor&way=clear");
  f("clear-some", `w=survivor&way=clear&e=immunityChallengeWon:3.5,advantagesGot:2.5,${PAID}:1`);
  f("name", `w=survivor&way=nominus&e=${PAID}:2,immunityChallengeWon:5,tribalCouncilZeroVotes:2,advantagesGot:3&sheet=name&typed=Mom rules`);
  f("mom", "w=survivor&way=mom&was=mom");
  f("mom-menu", "w=survivor&way=mom&was=mom&sheet=ways&menu=mom");
  f("mom-changed", `w=survivor&way=mom&was=mom&e=${PAID}:3&sheet=name`);
  f("reset", "w=survivor&way=show&was=mom");
  f("mom-new", "w=start51&as=start&way=mom&was=mom");
  f("add", "w=survivor&sheet=add&all=1");
  f("own-checking", "w=survivor&own=checking");
  f("own-looks", "w=survivor&own=looks");
  f("own-rare", "w=survivor&own=rare");
  f("own-open", "w=survivor&own=rare&open=own");
  f("nfl-why", "w=nfl&why=1&exact=1");
  f("player", "w=survivor&as=player");
  f("player-open", `w=survivor&as=player&open=${PAID}&all=1`);
  f("challenge", "w=challenge");
  f("nfl", "w=nfl");
  f("nfl-exact", "w=nfl&exact=1");
  f("nfl-open", "w=nfl&open=RYDS");
  f("soon", "w=dragrace&as=start");
  f("soon-open", "w=dragrace&as=start&open=lipSyncForYourLifeWon");
  f("pool", "w=pool");
  f("betting", "w=betting");
  f("last", "w=last");
}
const OURS = /\b(ladder|couch|rulebook|season copy|your copy|moment type|spec|segment|the couch (answers|votes|confirms|settles))\b/i;

(async () => {
  if (args.includes("--build")) await lab.build();
  const base = arg("base", "");
  const s = base ? null : await lab.serve();
  const url = base || s.url;
  fs.mkdirSync(out, { recursive: true });
  const only = arg("only", "").split(",").filter(Boolean);
  const b = await open(base ? { user: "zt_nd_alex", pass: "zt-pass-12345", width, height: 844 } : { width, height: 844, anon: true });
  const p = b.page;
  let failures = 0;
  const bad = (name, why) => (failures++, console.log(`FAIL  ${name}: ${why}`));
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  try {
    for (const [name, q] of FRAMES) {
      if (only.length && !only.some((o) => name === o || (o.endsWith("*") && name.startsWith(o.slice(0, -1))))) continue;
      errs.length = 0;
      await p.setViewportSize({ width, height: 844 });
      await p.goto(`${url}?${q}`, { waitUntil: "load", timeout: 120000 });
      await p.locator("[data-lab-ready]").waitFor({ timeout: 60000 }).catch(() => bad(name, `never drew: ${errs[0] ?? ""}`));
      await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete || new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 5000))))]));
      await p.waitForTimeout(700);
      const id = new URLSearchParams(q).get("open");
      if (name.startsWith("board-") && id) await p.evaluate((x) => document.querySelector(`[data-moment="${x}"]`)?.scrollIntoView({ block: "start" }) ?? 0, id).then(() => p.evaluate(() => scrollBy(0, -12)));
      if (name === "board-add") await p.evaluate(() => document.querySelector(".sc-barrow-add").scrollIntoView({ block: "start" })).then(() => p.evaluate(() => scrollBy(0, -56)));
      if (/^(episode|worth)-own-(checking|looks|rare)$/.test(name)) await p.evaluate(() => document.querySelector('[data-moment="own"]').scrollIntoView({ block: "center" }));
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(out, `${width}-${name}.png`) });
      if (!(await p.locator("[role=dialog]").count())) await p.screenshot({ path: path.join(out, `${width}-${name}-whole.png`), fullPage: true });
      const r = await p.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth;
        const leaf = [...document.querySelectorAll("[data-scoring-lab] *, [role=dialog] *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
        const dialog = document.querySelector("[role=dialog]");
        const live = leaf.filter((e) => !dialog || dialog.contains(e)).filter((e) => !e.closest(".sc-bar, [data-sheet-save]") && !e.closest(".sc-art") && getComputedStyle(e).visibility !== "hidden");
        const boxes = live.flatMap((e) => {
          const g = document.createRange();
          g.selectNodeContents(e);
          const q = g.getBoundingClientRect();
          return q.width && q.height ? [{ e, q, t: e.textContent.trim().slice(0, 30) }] : [];
        });
        const over = [];
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const [a, c] = [boxes[i], boxes[j]];
            if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
            const w = Math.min(a.q.right, c.q.right) - Math.max(a.q.left, c.q.left), h = Math.min(a.q.bottom, c.q.bottom) - Math.max(a.q.top, c.q.top);
            if (w > 2 && h > 3) over.push(`"${a.t}" / "${c.t}"`);
          }
        const cut = live.filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "hidden" && e.clientWidth).map((e) => e.textContent.trim().slice(0, 40));
        const small = [...(dialog ?? document).querySelectorAll("button, input")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.height < 43.5 && !e.classList.contains("sc-small")); }).map((e) => `${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().height)}`);
        const missing = [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40));
        return { wide, over, cut, small, missing, text: document.body.innerText, yellow: [...document.querySelectorAll("button")].filter((e) => getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)" && (!dialog || dialog.contains(e))).length };
      });
      if (r.wide > 0) bad(name, `${r.wide} px too wide`);
      if (r.over.length) bad(name, `words over words: ${r.over.slice(0, 3).join("; ")}`);
      if (r.cut.length) bad(name, `cut off: ${r.cut.slice(0, 3).join("; ")}`);
      if (r.small.length) bad(name, `small targets: ${r.small.slice(0, 4).join("; ")}`);
      if (r.missing.length) bad(name, `pictures missing: ${r.missing.slice(0, 2).join("; ")}`);
      if (r.yellow > 1) bad(name, `${r.yellow} yellow buttons`);
      if (OURS.test(r.text)) bad(name, `our own word: ${OURS.exec(r.text)[0]}`);
      if (/—|--/.test(r.text)) bad(name, "a dash in the words");
      if (errs.length) bad(name, errs[0]);
    }
  } finally {
    await b.close();
    if (s) await s.close();
  }
  console.log(failures ? `${failures} to look at` : "ALL PASS");
})().catch((e) => {
  console.log(e.stack);
  process.exit(1);
});
