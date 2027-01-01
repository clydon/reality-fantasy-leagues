/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the reveal's and betting's drawing (docs/design-round/reveal-and-bets-spec.md; src/new/dev/reveal-lab/), every picture of it, from the still page (lab-static.js: no Next
// server, no database, nobody signed in). Says words over words, what's cut or off the edge, small targets, pictures that didn't come and the page's errors.
//   node scripts/dev-test/reveal-shots.js [--only=list,bank] [--width=390] [--height=844] [--out=<folder>] [--keep]     --keep: the lab as last bundled
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const lab = require("./lab-static")("reveal-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const W = Number(arg("width", "390"));
const H = Number(arg("height", W === 412 ? "760" : "844"));
const OUT = path.resolve(arg("out", path.join(lab.base, `shots-${W}`)));
const only = arg("only").split(",").filter(Boolean);
const FRAMES = {
  list: "at=list",
  fantasy: "at=card&g=fantasy",
  "fantasy-open": "at=card&g=fantasy&who=kim",
  "fantasy-late": "at=card&g=fantasy&late=kim,rose",
  // (As the bars were first drawn, and a league with a captain in it.)
  "fantasy-slant": "at=card&g=fantasy&slant",
  "bank-slant": "at=card&g=bank&slant",
  "fantasy-captain": "at=card&g=fantasy&captain",
  cap: "at=card&g=cap",
  bank: "at=card&g=bank",
  confidence: "at=card&g=confidence",
  pool: "at=card&g=pool",
  outlast: "at=card&g=outlast",
  sheet: "at=card&g=sheet",
  seasonpred: "at=card&g=seasonpred",
  bingo: "at=card&g=bingo",
  guesses: "at=guesses",
  "guesses-move": "at=guesses&due",
  "guesses-last": "at=guesses&nothing",
  "list-8": "at=list&ep=8",
  "confidence-two-out": "at=card&g=confidence&ep=8",
  "sheet-nobody": "at=card&g=sheet&ep=8",
  "bank-8": "at=card&g=bank&ep=8",
  "pool-8": "at=card&g=pool&ep=8",
  // (A season's first episodes, a long one and the longest.)
  "pool-first": "at=card&g=pool&season=1",
  "pool-three": "at=card&g=pool&season=3",
  "pool-fourteen": "at=card&g=pool&season=14",
  "pool-fourteen-slid": "!at=card&g=pool&season=14",
  "pool-thirty": "at=card&g=pool&season=30",
  "pool-points": "at=card&g=pool&points",
  "two-pool": "at=card&g=pool&n=2",
  "twelve-pool": "at=card&g=pool&n=12",
  "twelve-pool-slid": "!at=card&g=pool&n=12",
  "twelve-pool-thirty": "at=card&g=pool&n=12&season=30",
  // (Dropped: only for one that's still being played.)
  traitors: "at=card&g=traitors&traitors",
  "two-fantasy": "at=card&g=fantasy&n=2",
  "two-cap": "at=card&g=cap&n=2",
  "two-outlast": "at=card&g=outlast&n=2",
  "two-bank": "at=card&g=bank&n=2",
  // (A night of one question, of two, and of four; and you with everything on somebody.)
  "bank-one": "at=card&g=bank&asks=1",
  "bank-two": "at=card&g=bank&asks=2",
  "bank-four": "at=card&g=bank&asks=4",
  "bank-four-slid": "!at=card&g=bank&asks=4",
  "bank-allin": "at=card&g=bank&allin",
  "bank-open": "at=card&g=bank&who=jo",
  "two-bank-four": "at=card&g=bank&asks=4&n=2",
  "twelve-bank-four": "at=card&g=bank&asks=4&n=12",
  "twelve-bank-slid": "!at=card&g=bank&n=12",
  "two-confidence": "at=card&g=confidence&n=2",
  "two-sheet": "at=card&g=sheet&n=2",
  "twelve-fantasy": "at=card&g=fantasy&n=12",
  "twelve-sheet": "at=card&g=sheet&n=12",
  "twelve-bank": "at=card&g=bank&n=12",
  "twelve-confidence": "at=card&g=confidence&n=12",
  "twelve-cap": "at=card&g=cap&n=12",
  "twelve-seasonpred": "at=card&g=seasonpred&n=12",
  "twelve-outlast": "at=card&g=outlast&n=12",
  "twelve-bingo": "at=card&g=bingo&n=12",
  "twelve-guesses": "at=guesses&n=12",
  // ('!': slid as far as it goes.)
  "twelve-fantasy-slid": "!at=card&g=fantasy&n=12",
  "twelve-sheet-slid": "!at=card&g=sheet&n=12",
  "seven-fantasy": "at=card&g=fantasy&n=7",
  "long-fantasy": "at=card&g=fantasy&long",
  "long-bank": "at=card&g=bank&long",
  "bets-open": "at=bets",
  "bets-face": "at=bets&on=mike",
  "bets-forty": "at=bets&on=mike&put=mike:20.20",
  "bets-two": "at=bets&on=jelly&put=mike:20.20,jelly:50",
  "bets-all": "at=bets&on=mike&put=mike:all",
  "bets-done": "at=bets&q=2&on=no&put=mike:20.20,jelly:50&also",
  "bets-both": "at=bets&q=3&on=both&put=mike:20.20&also",
  "watch-bet": "at=watch&on=mike&put=mike:10.10",
  "watch-most": "at=watch&on=mike&put=mike:20.20",
  "football-bet": "at=football&on=yes&put=yes:10.20",
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!process.argv.includes("--keep")) await lab.build();
  const s = await lab.serve();
  const b = await open({ width: W, height: H });
  const errors = [];
  b.page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  let found = 0;
  for (const [name, q] of Object.entries(FRAMES)) {
    if (only.length && !only.includes(name)) continue;
    await b.page.setViewportSize({ width: W, height: H });
    await b.page.goto(`${s.url}?${q.replace("!", "")}`, { waitUntil: "load" });
    await b.page.locator("[data-lab]").first().waitFor({ timeout: 15000, state: "attached" }).catch(() => {});
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    if (q[0] === "!") await b.page.evaluate(() => document.querySelectorAll("[data-slides], [data-tall]").forEach((e) => { e.scrollLeft = e.scrollWidth; e.scrollTop = e.scrollHeight; }));
    await b.page.waitForTimeout(250);
    await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    const h = await b.page.evaluate(() => document.scrollingElement.scrollHeight);
    fs.rmSync(path.join(OUT, `${name}-whole.png`), { force: true });
    if (h > H + 8) await b.page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    const got = await b.page.evaluate(() => {
      const all = [...document.querySelectorAll("main *")];
      const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
      return {
        tall: !!document.querySelector("[data-tall]"),
        wide: document.scrollingElement.scrollWidth > innerWidth + 1,
        cut: all.filter((e) => !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
        off: all.filter((e) => !e.children.length && e.textContent.trim()).filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
        small: all.filter((e) => e.matches("button:not([role=tab])")).filter((e) => e.getBoundingClientRect().height < 44).map(text),
      };
    });
    const over = await overlapsIn(b.page, Math.max(H, h));
    if (got.tall) console.log(`${name}: its rows slide up and down`);
    const say = [got.wide && "TOO WIDE", got.cut.length && `cut ${got.cut.join("|")}`, got.off.length && `OFF ${got.off.join("|")}`, got.broken.length && `BROKEN ${got.broken.join(" ")}`, got.small.length && `small ${got.small.join("|")}`, over.length && `OVER ${over.map((o) => o.join(" / ")).join("; ")}`].filter(Boolean);
    found += say.length;
    console.log(`${name}: ${h}px ${say.join("  ")}`);
  }
  if (errors.length) console.log("ERRORS", [...new Set(errors)].join("\n"));
  await b.close();
  await s.close();
  console.log(found || errors.length ? `${found} to look at` : "clean");
  process.exit(errors.length ? 1 : 0);
})();
