// Dev-only: pictures of the other sports' questions lab (src/new/dev/sports-questions-lab; docs/design-round/other-sports-questions-spec.md), as questions-lab-shots.js takes football's: the lab built as one
// still page (lab-static.js), so no dev server and no database. Nothing of it goes in the repo. Light: one browser. Run it through turn.sh (--need=1200).
//
//   node scripts/dev-test/sports-questions-shots.js [--only=hockey-told,baseball-ask-100] [--sizes=412x760,390x760,360x740] [--no-build] [--dry] [--serve] [--out=~/.gys/small/questions-sports]
//       <out>/shots/<width>-<sport>-<scene>[-<how many>|-couch|-party].png. Says whatever's cut off, off the edge or too small to hit. --serve: answers the page and waits. --dry: nothing's asked of ESPN.
//
// The players' pictures and the couch's logos are ESPN's: each is asked for once, one at a time, and kept beside the pictures (<out>/art), never in the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { open } = require("./browser");
const lab = require("./lab-static")("sports-questions-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const OUT = arg("out", path.join(require("os").homedir(), ".gys", "small", "questions-sports"));
const ART = path.join(OUT, "art");
const SIZES = arg("sizes", "412x760").split(",").map((x) => x.split("x").map(Number));
const ONLY = arg("only").split(",").filter(Boolean);
const SPORTS = { basketball: "basketball/nba", hockey: "hockey/nhl", baseball: "baseball/mlb" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One thing of ESPN's, kept: asked for once, and never two at a time. */
let line = Promise.resolve();
const kept = (url) => {
  const f = path.join(ART, `${crypto.createHash("md5").update(url).digest("hex")}.bin`);
  if (fs.existsSync(f)) return fs.promises.readFile(f);
  if (has("dry")) return Promise.resolve(Buffer.alloc(0));
  const one = line.then(async () => {
    if (fs.existsSync(f)) return fs.readFileSync(f);
    const r = await fetch(url);
    const b = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
    fs.writeFileSync(f, b);
    await wait(700);
    return b;
  });
  line = one.catch(() => {});
  return one;
};
async function logos() {
  const out = {};
  for (const [fam, league] of Object.entries(SPORTS)) {
    const ids = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "src", "new", "dev", "sports-questions-lab", `world-${fam}.json`), "utf8")).sides.map((s) => s.id);
    const all = JSON.parse((await kept(`https://site.api.espn.com/apis/site/v2/sports/${league}/teams?limit=40`)).toString()).sports[0].leagues[0].teams.map((x) => x.team);
    for (const t of all.filter((x) => ids.includes(String(x.id)))) {
      const pic = async (k) => `data:image/png;base64,${(await sharp(await kept(t.logos.find((x) => x.rel.includes(`primary_logo_on_${k}_color`))?.href ?? t.logos[0].href)).resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ palette: true }).toBuffer()).toString("base64")}`;
      out[`${league}:${t.id}`] = { main: t.color, alt: t.alternateColor, onMain: await pic("primary"), onAlt: await pic("secondary") };
    }
  }
  return out;
}

/** [name, what the page is asked for]. */
const JOBS = Object.keys(SPORTS).flatMap((sport) => [
  ...["ours", "told", "after", "theirs", "ask"].map((s) => [`${sport}-${s}`, { sport, s }]),
  ...[2, 6, 100].flatMap((n) => ["ours", "theirs", "ask"].map((s) => [`${sport}-${s}-${n}`, { sport, s, n }])),
  ...["today", "ours", "theirs", "ask", "after", "told"].map((s) => [`${sport}-${s}-couch`, { sport, s, place: "couch" }]),
  [`${sport}-ask-party`, { sport, s: "ask", place: "party" }],
]);
/** Words cut off or under something, a button too small to hit, or anything past the edge. */
const CUT = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push("it runs past the page");
  for (const el of document.querySelectorAll("[data-screen] b, [data-screen] small, [data-screen] span")) {
    const r = el.getBoundingClientRect();
    if (!el.children.length && el.textContent.trim() && r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(`"${el.textContent.trim().slice(0, 30)}" is off the edge`);
    const s = getComputedStyle(el);
    if (!el.children.length && el.textContent.trim() && s.overflow === "hidden" && el.scrollWidth > el.clientWidth + 1) out.push(`"${el.textContent.trim().slice(0, 30)}" is cut`);
  }
  for (const b of document.querySelectorAll("dialog[open] button, [data-ask-open], [data-ride]")) if (b.getBoundingClientRect().height < 43) out.push(`"${b.textContent.trim().slice(0, 20)}" is ${Math.round(b.getBoundingClientRect().height)} tall`);
  // A question that ends under the phone's edge, or a sheet that can't show all it has.
  const d = document.querySelector("dialog[open]");
  if (d && d.getBoundingClientRect().bottom > innerHeight + 1) out.push("the sheet runs off the foot");
  const t = document.querySelector("[data-table]");
  if (t && t.getBoundingClientRect().bottom > innerHeight - 60) out.push("the question runs under the box");
  for (const x of document.querySelectorAll("[data-answer-label]")) if (x.scrollWidth > x.parentElement.clientWidth + 1) out.push(`"${x.textContent}" is wider than its side`);
  return [...new Set(out)];
};

(async () => {
  fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });
  fs.mkdirSync(ART, { recursive: true });
  if (!has("no-build")) await lab.build();
  const s = await lab.serve(has("serve") ? 3078 : 0);
  if (has("serve")) return console.log(`${s.url}?sport=hockey&s=ours`);
  const jobs = JOBS.filter(([k]) => !ONLY.length || ONLY.some((o) => (o.endsWith("*") ? k.startsWith(o.slice(0, -1)) : k === o)));
  const art = jobs.some(([k]) => /couch/.test(k)) ? await logos() : {};
  const { page, close } = await open({ width: SIZES[0][0], height: SIZES[0][1], motion: "on" });
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(`page: ${e.message.slice(0, 300)}`));
  await page.route(/espncdn\.com/, async (r) => {
    const b = await kept(r.request().url()).catch(() => null);
    return b?.length ? r.fulfill({ body: b, contentType: "image/png" }) : r.fulfill({ status: 404, body: "" });
  });
  // (The couch's pictures of the two teams are its own; a room's are letters.)
  await page.addInitScript((a) => void (/place=couch/.test(location.search) && (window.__LOGOS = a)), art);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    for (const [k, o] of jobs) {
      await page.goto(`${s.url}?${new URLSearchParams(o)}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState("networkidle");
      // (Told, it's caught as what you've won is up: table.tsx TOLD.pay, and before it flies home.)
      if (o.s === "told") {
        await page.reload({ waitUntil: "commit" });
        await page.waitForSelector("[data-table-won]", { state: "attached" });
      }
      await page.waitForTimeout(o.s === "told" ? 1850 : 1400);
      for (const w of await page.evaluate(CUT)) wrong.push(`${width} ${k}: ${w}`);
      await page.screenshot({ path: path.join(OUT, "shots", `${width}-${k}.png`) });
    }
  }
  await close();
  await s.close();
  console.log(`${jobs.length * SIZES.length} taken`);
  console.log(wrong.length ? wrong.join("\n") : "nothing cut, nothing past the page, no error");
})().catch((e) => (console.log(e), process.exit(1)));
