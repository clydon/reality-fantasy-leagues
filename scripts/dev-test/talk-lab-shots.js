/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the talk round's frames and flows (docs/design-round/talk/; the lab: /welcome/talk-lab), at 390. Nobody signs in and nothing's
// kept: the couch is made up (src/new/dev/talk-lab/world.ts), its pictures the hub round's local ones (public/test-art), so frames stay in
// .ui-atlas and are never committed. From the still page (talk-lab-static.js: no dev server); --build bundles it first; --base=<address> takes
// the app's own instead.
//   node scripts/dev-test/talk-lab-shots.js stills [--only=c-chat,b-episode] [--height=844] [--out=.ui-atlas/talk/shots]
//       every frame in FRAMES: its first view (<name>.png) and, where it scrolls, the whole page (<name>-whole.png). Says words over words,
//       what's cut or too wide, small targets, and the page's errors.
//   node scripts/dev-test/talk-lab-shots.js flows [--only=said,signal,found]
//       said     a line answered in the watch along, then found on the episode's page and in Chat
//       signal   a line sent with no signal: kept, at its minute
//       found    a notification, the answer, and the night it opens, in each way
//   node scripts/dev-test/talk-lab-shots.js try
//       the page to tap through (talk-lab-static.js --try): every way on every night, at a phone's size, its pictures all there and nothing too wide
//   node scripts/dev-test/talk-lab-shots.js held
//       a night somebody hasn't seen, drawn with a few lines in it and with everything: the row must be the same to the letter, and hold no word of it
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./talk-lab-static");
const { overlapsDown } = require("./overlaps");

const [cmd = "stills", ...args] = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const H = Number(arg("height", "844"));
const OUT = arg("out", path.join(".ui-atlas", "talk", "shots"));
const only = arg("only", "").split(",").filter(Boolean);
const wanted = (name) => !only.length || only.some((o) => name.startsWith(o));

/** name: the lab's address. */
const FRAMES = {
  live: "way=c&view=live&at=1:22:10",
  "live-twelve": "way=c&view=live&case=twelve&at=1:21:00",
  "later-start": "way=c&view=later&case=behind&at=0:30",
  later: "way=c&view=later&case=behind&at=1:23:10",
  push: "way=c&view=push&case=caught",
  answered: "way=c&view=bell&case=caught",
  notes: "way=c&view=notes&case=caught",
  tonight: "way=c&view=between&case=caught",
  "a-chat": "way=a&view=chat&case=caught",
  "a-open": "way=a&view=chat&case=caught&focus=september",
  "a-episode": "way=a&view=episode&case=caught",
  "a-home": "way=a&view=home&case=caught",
  "a-behind": "way=a&view=chat&case=behind",
  "a-twelve": "way=a&view=chat&case=twelve",
  "a-empty": "way=a&view=chat&case=empty",
  "a-sport": "way=a&view=chat&case=sport&night=p15",
  "a-few": "way=a&view=chat&case=few",
  "b-between": "way=b&view=between&case=caught",
  "b-episode": "way=b&view=episode&case=caught",
  "b-home": "way=b&view=home&case=caught",
  "b-behind": "way=b&view=episode&case=behind",
  "b-twelve": "way=b&view=episode&case=twelve",
  "b-empty": "way=b&view=episode&case=empty",
  "b-sport": "way=b&view=episode&case=sport&night=p15",
  "b-few": "way=b&view=episode&case=few",
  "c-chat": "way=c&view=chat&case=caught",
  "c-show": "way=c&view=chat&case=caught&show=survivor",
  "c-episode": "way=c&view=episode&case=caught",
  "c-home": "way=c&view=home&case=caught",
  "c-behind": "way=c&view=chat&case=behind",
  "c-twelve": "way=c&view=chat&case=twelve",
  "c-twelve-episode": "way=c&view=episode&case=twelve",
  "c-empty": "way=c&view=chat&case=empty&show=challenge",
  "c-sport": "way=c&view=chat&case=sport",
  "c-few": "way=c&view=chat&case=few",
  plain: "way=c&view=episode&case=plain",
  "behind-reads": "way=c&view=episode&case=three&night=s11",
};

let at = arg("base", "");
const visit = async (page, q) => {
  await page.goto(`${at}?still=1&${q}`, { waitUntil: "load", timeout: 180000 });
  await page.locator("[data-view]").first().waitFor({ timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(500);
};

async function look(page, name) {
  const got = await page.evaluate(() => ({
    wide: document.documentElement.scrollWidth > innerWidth + 1,
    cut: [...document.querySelectorAll("[data-talk-lab] *")].filter((e) => e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map((e) => e.textContent.trim().slice(0, 40)),
    broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-50)),
    small: [...document.querySelectorAll("[data-talk-lab] button, [data-talk-lab] a")]
      .filter((e) => !e.disabled)
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height < 36)
      .map(([e, r]) => `${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 22)} ${Math.round(r.width)}x${Math.round(r.height)}`),
    h: document.documentElement.scrollHeight,
  }));
  const over = await overlapsDown(page, H);
  const say = [
    got.wide && "TOO WIDE",
    got.cut.length && `cut: ${got.cut.join(" | ")}`,
    got.broken.length && `BROKEN ${got.broken.join(" ")}`,
    got.small.length && `small: ${[...new Set(got.small)].slice(0, 6).join(" | ")}`,
    over.length && `OVERLAP ${over.map((o) => o.join(" / ")).join("; ")}`,
  ].filter(Boolean);
  console.log(`${name}: ${got.h}px${say.length ? `  ${say.join("  ")}` : ""}`);
  return got.h;
}

async function stills() {
  const b = await open({ width: 390, height: H });
  for (const [name, q] of Object.entries(FRAMES)) {
    if (!wanted(name)) continue;
    await visit(b.page, q);
    await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    if ((await look(b.page, name)) > H + 20) {
      await b.page.evaluate(() => scrollTo(0, 0));
      await b.page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    }
  }
  if (b.errors.length) console.log("page errors:", [...new Set(b.errors)].slice(0, 6));
  await b.close();
}

async function flows() {
  const b = await open({ width: 390, height: H });
  const { page } = b;
  let k = 0;
  const shot = async (flow, word) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `flow-${flow}-${++k}-${word}.png`) });
  };
  const has = async (words, where) => {
    const there = await page.getByText(words, { exact: false }).count();
    console.log(`${there ? "ok  " : "FAIL"} ${where}: "${words}"`);
    if (!there) process.exitCode = 1;
  };
  if (wanted("said")) {
    k = 0;
    await visit(page, "way=c&view=live&at=1:22:40");
    await page.locator('[data-line="other"] button').first().click();
    await shot("said", "answering");
    await page.getByRole("textbox").fill("it has to be Devin");
    await page.getByRole("button", { name: "Send" }).click();
    await shot("said", "sending");
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await has("it has to be Devin", "on the episode's page");
    await page.locator("[data-part=s12-out]").scrollIntoViewIfNeeded();
    await shot("said", "episode");
    await page.getByRole("button", { name: "Chat", exact: true }).click();
    await has("it has to be Devin", "in Chat");
    await shot("said", "chat");
  }
  if (wanted("signal")) {
    k = 0;
    await visit(page, "way=c&view=live&at=1:22:40&off=1");
    await page.getByRole("textbox").fill("I'm in a tunnel but I AM SCREAMING");
    await page.getByRole("button", { name: "Send" }).click();
    await has("Sends when you", "kept on the phone");
    await shot("signal", "kept");
  }
  if (wanted("found")) {
    for (const w of ["a", "b", "c"]) {
      k = 0;
      await visit(page, `way=${w}&view=push&case=caught`);
      await page.locator("[data-push]").click();
      await shot(`found-${w}`, "answer");
      await page.locator("[data-door-night]").click();
      await page.waitForTimeout(500);
      const y = await page.locator("#line-september").evaluate((e) => e.getBoundingClientRect().top);
      const ok = y > 60 && y < H - 160;
      if (!ok) process.exitCode = 1;
      console.log(`${ok ? "ok  " : "FAIL"} way ${w}: lands on the line (${Math.round(y)}px down)`);
      await shot(`found-${w}`, "night");
    }
  }
  if (b.errors.length) console.log("page errors:", [...new Set(b.errors)].slice(0, 6));
  await b.close();
}

async function tryIt() {
  const s = await lab.serve(0, lab.TRY_DIR);
  const b = await open({ width: 390, height: 700 });
  const { page } = b;
  // What a published page can't have: anything from outside but its font.
  const outside = [];
  page.on("request", (r) => !r.url().startsWith(s.url) && !/fonts\.(googleapis|gstatic)\.com|^data:/.test(r.url()) && outside.push(r.url()));
  await page.goto(s.url, { waitUntil: "load" });
  await page.locator("[data-view]").first().waitFor();
  for (const way of ["Each show", "The episode", "One chat"]) {
    await page.getByRole("radio", { name: way }).click();
    for (const n of await page.locator("#night option").evaluateAll((os) => os.map((o) => o.value))) {
      await page.locator("#night").selectOption(n);
      await page.waitForTimeout(250);
      const bad = await page.evaluate(() => [document.documentElement.scrollWidth > innerWidth + 1 && "too wide", ...[...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src)].filter(Boolean));
      console.log(`${bad.length ? "FAIL" : "ok  "} ${way}, ${n}${bad.length ? `: ${bad.join(" ")}` : ""}`);
      if (bad.length) process.exitCode = 1;
      if (["few", "twelve", "live"].includes(n)) await page.screenshot({ path: path.join(OUT, `try-${way.split(" ").pop()}-${n}.png`) });
    }
  }
  console.log(`${outside.length ? "FAIL" : "ok  "} nothing asked for from outside ${[...new Set(outside)].slice(0, 4).join(" ")}`);
  if (b.errors.length) console.log("page errors:", [...new Set(b.errors)].slice(0, 6));
  await b.close();
  await s.close();
}

/** What somebody who hasn't seen it is drawn. The lab has the words in the page's memory (the real one would never send them): this is the
 *  drawing alone. */
async function held() {
  const b = await open({ width: 390, height: H });
  let bad = 0;
  for (const [name, q, words] of [
    ["way a, Chat", "way=a&view=chat&me=casey", ["4 to 2", "Thien An", "no no no"]],
    ["way b, the episode", "way=b&view=episode&me=casey", ["4 to 2", "Thien An", "no no no"]],
    ["way c, Chat", "way=c&view=chat&me=casey", ["4 to 2", "Thien An", "no no no", "that speech"]],
    ["Home", "way=a&view=home&me=casey", ["4 to 2", "Thien An", "no no no", "that speech"]],
    ["Tonight", "way=c&view=between&me=casey", ["4 to 2", "Thien An", "no no no", "that speech"]],
  ]) {
    const seen = [];
    // A few lines on the night, then everything said on it.
    for (const c of ["few", "three"]) {
      await visit(b.page, `${q}&case=${c}`);
      const row = b.page.locator("[data-held=s12]");
      seen.push(`${await row.evaluate((e) => e.outerHTML)}@${await row.evaluate((e) => Math.round(e.getBoundingClientRect().height))}`);
      const html = await b.page.locator("[data-talk-lab]").evaluate((e) => e.innerHTML);
      for (const w of words)
        if (html.includes(w)) {
          bad++;
          console.log(`FAIL ${name}: "${w}" is on the page`);
        }
    }
    const same = seen[0] === seen[1];
    if (!same) bad++;
    console.log(`${same ? "ok  " : "FAIL"} ${name}: the same row whatever was said`);
  }
  await b.close();
  process.exitCode = bad ? 1 : 0;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (args.includes("--build")) await lab.build();
  const still = at ? null : await lab.serve();
  if (still) at = still.url;
  try {
    await { stills, flows, held, try: tryIt }[cmd]();
  } finally {
    await still?.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
