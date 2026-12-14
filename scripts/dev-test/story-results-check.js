// Dev-only: the frames of the "Check the results" story (docs/design-round/results-check-*.md; src/new/desk/results-check.tsx),
// from the desk's Episode page on whatever database the dev server at BASE reads. It needs a desk admin to sign in as, an aired
// episode of a season, and (for the sources' part) the network: the page reads the show's own sources itself.
//
//   BASE=http://localhost:3014 node scripts/dev-test/story-results-check.js <outDir> --season=<show_seasons.id> --episode=<n>
//        [--user=zt_rc_desk] [--pass=zt-pass-12345] [--new=zt_rc_new] [--width=390] [--before] [--fix] [--ai] [--home=<run>]
//        [--plain=<season id>:<n>]
//
// --before   only today's page and its Paste an answer sheet (the story's "before" frames)
// --fix      also applies the fix (Tell players off) and undoes it from the toast, shooting both. It CHANGES results on that
//            database and puts them back: run it on a throwaway copy only (the script refuses a host that isn't local).
// --new      a second desk admin who hasn't seen the episode: the sheet with names hidden
// --ai       also the AI's look: our bot is really asked once on the --plain show (minutes; needs the bot), and the by-hand
//            way's waiting panel (ChatGPT itself isn't opened). --ai=stub: the bot isn't asked; its answer is a changed copy
//            of the real check with a few results added as the AI's alone
// --home     the run of an ask already answered: the page as ChatGPT's link lands on it
// --plain    an aired episode of a show with no sources of its own
//
// Never signs in as a real person: make throwaway admins on a throwaway copy first. Reports words lying over words and
// anything wider than the screen. Prints PASS/FAIL lines; frames and frames.json go to <outDir>.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.find((a) => a.startsWith(`--${name}=`)) || "").slice(name.length + 3) || fallback;
const out = args.find((a) => !a.startsWith("--"));
const season = opt("season");
const episode = Number(opt("episode"));
if (!out || !season || !episode) throw new Error("usage: story-results-check.js <outDir> --season=<id> --episode=<n> [--user=] [--new=] [--width=390] [--before] [--fix]");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE)) throw new Error("story-results-check runs against a local dev server only");
const width = Number(opt("width", "390"));
const user = opt("user", "zt_rc_desk");
const pass = opt("pass", "zt-pass-12345");
const newcomer = opt("new");
const URL_ = `${BASE}/desk/season/${season}/e/${episode}`;

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

/** Text boxes that overlap (words over words), by their rects, within what's on screen. */
const overlaps = () => {
  const boxes = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0 || el.closest("[aria-hidden='true'],.sr-only")) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 1 && b.height > 1 && b.bottom > 0 && b.top < innerHeight) boxes.push({ t: n.textContent.trim().slice(0, 24), el, x: b.left, y: b.top, r: b.right, b: b.bottom });
  }
  const hits = [];
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
      const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (w > 2 && h > 2) {
        // Only when one really is drawn over the other (a sheet covers the page under it: that's not a collision).
        const top = document.elementFromPoint(Math.max(a.x, b.x) + w / 2, Math.max(a.y, b.y) + h / 2);
        if (top && (a.el.contains(top) || top.contains(a.el)) === (b.el.contains(top) || top.contains(b.el))) hits.push(`${a.t} / ${b.t}`);
      }
    }
  return [...new Set(hits)];
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const frames = [];
  const { page, close } = await open({ user, pass, width, height: 844, motion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = async (id, caption, { full = false, on = page } = {}) => {
    await on.waitForTimeout(350);
    const file = `${id}.png`;
    await on.screenshot({ path: path.join(out, file), fullPage: full });
    const over = await on.evaluate(overlaps);
    const wide = await on.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    for (const o of over) console.log(`OVERLAP  ${id}: ${o}`);
    check(!wide, `${id}: nothing wider than the screen`);
    frames.push({ id, file, caption, overlaps: over });
  };
  try {
    await page.goto(URL_, { waitUntil: "domcontentloaded" });
    await page.locator("[data-desk-episode]").waitFor({ timeout: 60000 });
    if (args.includes("--before")) {
      await shot("before-1-page", "Today: the desk's Episode page. Results are a list of text rows; nothing says whether they're right.");
      await page.locator("[data-paste]").scrollIntoViewIfNeeded();
      await shot("before-2-answers", "Today: the only way to bring in a correction is Paste an answer.");
      await page.locator("[data-paste]").click();
      await page.waitForTimeout(600);
      await shot("before-3-paste", "Today: copy a question, take it to an AI, copy about 5,000 characters back and paste them here.");
    } else {
      await require("./story-results-check-after").run({ page, shot, check, args, season, episode, open, newcomer, pass, width, out, frames });
    }
    check(!errors.length, "no page errors", errors.join(" | "));
  } finally {
    fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify(frames, null, 1));
    await close();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nPASS");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
