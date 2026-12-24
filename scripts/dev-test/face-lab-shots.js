/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the face round's frames (docs/design-round/one-face.md; the lab: src/new/dev/face-lab/), at 390, from the still page (face-lab-static.js:
// no dev server). Real castaways' photos and a real season's facts: frames stay in .ui-atlas and are never committed.
//   node scripts/dev-test/face-lab-shots.js [--only=tap-,out] [--build] [--width=390] [--height=844] [--out=.ui-atlas/one-face/shots]
//        every frame in FRAMES: <name>.png, and the card scrolled through as <name>-whole.png. Says what's cut or too wide, targets under 40 px,
//        the order of the parts (it must be one order), and the page's errors.
//   node scripts/dev-test/face-lab-shots.js same     where each part's heading sits, over every card with the same games: how far any of them moves
//   node scripts/dev-test/face-lab-shots.js try      the page to tap through, walked: each face tapped, the card up, closed again
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./face-lab-static");

const cmd = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "frames";
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const OUT = arg("out", path.join(".ui-atlas", "one-face", "shots"));
const only = arg("only", "").split(",").filter(Boolean);

const FRAMES = {
  "tap-tonight": "tap=tonight", "tap-cast": "tap=cast", "tap-episode": "tap=episode", "tap-stat": "tap=stat",
  game: "case=game", votes: "case=votes",
  out: "case=out", won: "case=won", final: "case=final", behind: "case=behind", watch: "case=watch", nobody: "case=nobody", before: "case=before",
  long: "case=long", thirty: "case=thirty", back: "case=back", athlete: "case=athlete", made: "case=made", bye: "case=made&night=6",
  draft: "choose=draft", bid: "choose=bid", start: "choose=start", used: "choose=used",
  "pick-faces": "pick=faces", "pick-rows": "pick=rows",
  "lead-episode": "tap=episode&lead=1", "lead-stat": "tap=stat&lead=1", "lead-game": "case=game&lead=1", "lead-votes": "case=votes&lead=1",
};

// The five shows' faces come from the local file: <show>-<face>, and <show>-pick.
const FIVE = path.join(".ui-atlas", "one-face", "data", "five.json");
if (fs.existsSync(FIVE))
  for (const s of JSON.parse(fs.readFileSync(FIVE, "utf8"))) {
    for (const f of s.faces) FRAMES[`${s.key}-${f.id}`] = `show=${s.key}&face=${f.id}`;
    FRAMES[`${s.key}-pick`] = `show=${s.key}&pick=1`;
  }

const heads = (p) => p.evaluate(() => {
  const s = document.querySelector("[data-face-card]");
  const top = s?.parentElement?.getBoundingClientRect().top ?? 0;
  return [...(s?.querySelectorAll("[data-part]") ?? [])].map((e) => [e.dataset.part, Math.round(e.getBoundingClientRect().top - top + s.parentElement.scrollTop)]);
});
const faults = (p) => p.evaluate(() => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`too wide: ${document.documentElement.scrollWidth}`);
  const root = document.querySelector('[role="dialog"]') ?? document.body;
  for (const e of root.querySelectorAll("*")) {
    const cs = getComputedStyle(e);
    if (cs.display !== "inline" && cs.overflow !== "visible" && e.scrollWidth > e.clientWidth + 1 && e.innerText?.trim() && !/(auto|scroll)/.test(cs.overflowX)) out.push(`cut: ${e.innerText.trim().slice(0, 40)}`);
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && cs.display !== "inline" && e.children.length === 0) out.push(`runs over: ${e.innerText.trim().slice(0, 40)}`);
  }
  for (const b of root.querySelectorAll("button:not([data-night])")) {
    const r = b.getBoundingClientRect();
    if (r.height && r.height < 40) out.push(`small: ${(b.innerText || b.ariaLabel || "").slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const i of root.querySelectorAll("img")) if (i.complete && !i.naturalWidth) out.push(`no picture: ${i.src.slice(-40)}`);
  return [...new Set(out)];
});

(async () => {
  if (args.includes("--build")) await lab.build({ tryIt: cmd === "try" });
  fs.mkdirSync(OUT, { recursive: true });
  const s = await lab.serve(0, cmd === "try" ? lab.TRY_DIR : undefined);
  const b = await open({ width: W, height: H });
  const p = b.page;
  let bad = 0;
  const say = (n, xs) => (xs.length ? (bad++, console.log(`LOOK ${n}: ${xs.join(" | ")}`)) : console.log(`ok   ${n}`));
  if (cmd === "try") {
    await p.goto(s.url);
    await p.waitForTimeout(1200);
    for (let i = 0; i < 4; i++) {
      await p.locator(".try-bar:not(.top) button").nth(i).click();
      await p.locator("[data-face-tap]").click();
      await p.waitForTimeout(1100);
      const up = await p.locator("[data-face-card]").count();
      await p.screenshot({ path: path.join(OUT, `try-${i}.png`) });
      say(`try ${i}`, [...(up ? [] : ["no card"]), ...(await faults(p)), ...b.errors.splice(0)]);
      await p.keyboard.press("Escape");
      await p.waitForTimeout(600);
    }
    await p.locator(".try-bar:not(.top) button").nth(4).click();
    await p.locator("[data-who]").nth(6).click();
    await p.waitForTimeout(900);
    await p.screenshot({ path: path.join(OUT, "try-4.png") });
    say("try 4", [...((await p.locator("[data-choose]").count()) ? [] : ["no button to choose"]), ...b.errors.splice(0)]);
    await p.keyboard.press("Escape");
    // Every face of the other shows, then each one's list to pick from.
    const n = await p.locator(".try-bar.top button").count();
    for (let i = 1; i < n; i++) {
      await p.locator(".try-bar.top button").nth(i).click();
      await p.waitForTimeout(300);
      const key = await p.locator(".try-bar.top button").nth(i).getAttribute("data-try");
      for (let k = 0; k < (await p.locator("[data-face]").count()); k++) {
        await p.locator("[data-face]").nth(k).click();
        await p.waitForTimeout(700);
        say(`try ${key} ${k}`, [...((await p.locator("[data-face-card]").count()) ? [] : ["no card"]), ...(await faults(p)), ...b.errors.splice(0)]);
        await p.keyboard.press("Escape");
        await p.waitForTimeout(400);
      }
      if (key === "bb") await p.screenshot({ path: path.join(OUT, "try-shows.png") });
      await p.locator(".try-bar:not(.top) button").nth(1).click();
      await p.locator("[data-who]").first().click();
      await p.waitForTimeout(700);
      say(`try ${key} pick`, [...((await p.locator("[data-choose]").count()) ? [] : ["no button to choose"]), ...b.errors.splice(0)]);
      await p.keyboard.press("Escape");
      await p.waitForTimeout(400);
    }
  } else {
    const same = {};
    for (const [name, q] of Object.entries(FRAMES)) {
      if (cmd === "same" ? !/^(tap-|game$|out$|nobody$|draft$|start$)/.test(name) : only.length && !only.some((o) => name.startsWith(o))) continue;
      await p.goto(`${s.url}?${q}`);
      await p.waitForTimeout(1500);
      const order = await heads(p);
      if (cmd === "same") {
        same[name] = order;
        continue;
      }
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      const parts = order.map((x) => x[0]).join(" ");
      const wrong = !name.startsWith("lead-") && !/pick/.test(name) && !/^(games )?nights (votes )?stats story$/.test(parts) ? [`parts: ${parts}`] : [];
      say(name, [...wrong, ...(await faults(p)), ...b.errors.splice(0).map((e) => e.slice(0, 160))]);
      // The card whole: the sheet let out to its full height.
      if (await p.locator("[data-face-card]").count()) {
        await p.evaluate(() => {
          const d = document.querySelector('[role="dialog"]');
          const body = document.querySelector("[data-face-card]").parentElement;
          const full = body.scrollHeight + d.offsetHeight - body.offsetHeight;
          Object.assign(d.style, { maxHeight: "none", height: `${full}px`, position: "absolute", top: "0px", bottom: "auto", borderRadius: "0" });
          document.body.style.height = `${full}px`;
        });
        const h = await p.evaluate(() => document.querySelector('[role="dialog"]').offsetHeight);
        await p.setViewportSize({ width: W, height: Math.min(6000, h) });
        await p.waitForTimeout(250);
        await p.screenshot({ path: path.join(OUT, `${name}-whole.png`) });
        await p.setViewportSize({ width: W, height: H });
      }
    }
    if (cmd === "same") {
      for (const [n, o] of Object.entries(same)) console.log(n.padEnd(14), o.map(([k, y]) => `${k} ${y}`).join("  "));
      for (const part of ["games", "nights"]) {
        const ys = Object.values(same).flatMap((o) => o.filter((x) => x[0] === part).map((x) => x[1]));
        say(`${part} moves ${Math.max(...ys) - Math.min(...ys)} px`, Math.max(...ys) - Math.min(...ys) > 40 ? ["more than a line"] : []);
      }
    }
  }
  await b.close();
  await s.close();
  process.exit(bad ? 1 : 0);
})();
