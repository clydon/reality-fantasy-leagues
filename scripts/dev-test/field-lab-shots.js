// Dev-only: the field lab's story (src/new/dev/field-lab): the lab built small, its stills taken, and one file that opens by itself with the drive playing at its top, for somebody's phone.
// Nothing of it goes in the repo: the logos are downloaded beside it, and only it has them. A light job (one browser, no server of ours, no database).
//
//   node scripts/dev-test/field-lab-shots.js [--out=C:/Users/conor/.gys/small/field]
//       <out>/story.html, <out>/stills/*.png and <out>/art/ (ESPN's logos, asked for once). Says whatever's cut off or runs past the page at 412, 390 and 360.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { open } = require("./browser");
const lab = require("./lab-static")("field-lab");
const ROOT = path.join(__dirname, "..", "..");
const OUT = (process.argv.find((a) => a.startsWith("--out=")) ?? "").slice(6) || "C:/Users/conor/.gys/small/field";
const ART = path.join(OUT, "art"), STILLS = path.join(OUT, "stills");
/** Whose logos the story has. */
const TEAMS = ["ARI", "SF", "NYG", "DET"];

async function logos() {
  const file = path.join(ART, "logos.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  fs.mkdirSync(ART, { recursive: true });
  const all = (await (await fetch("https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=40")).json()).sports[0].leagues[0].teams.map((x) => x.team);
  const out = {};
  for (const t of all.filter((x) => TEAMS.includes(x.abbreviation))) {
    const on = async (k) => {
      const l = t.logos.find((x) => x.rel.includes(`primary_logo_on_${k}_color`));
      const b = Buffer.from(await (await fetch(l.href)).arrayBuffer());
      return `data:image/png;base64,${(await sharp(b).resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ palette: true }).toBuffer()).toString("base64")}`;
    };
    out[t.id] = { main: t.color, alt: t.alternateColor, onMain: await on("primary"), onAlt: await on("secondary") };
  }
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}

const CUT = () => {
  const box = (s) => document.querySelector(s)?.getBoundingClientRect();
  const [field, flag, line] = [box(".fp-field"), box(".fl-flag"), document.querySelector(".fp-l2t")];
  return [field && flag && (flag.left < field.left - 1 || flag.right > field.right + 1) && "the flag's cut", line && line.scrollWidth > line.clientWidth + 1 && "the line's cut", document.documentElement.scrollWidth > innerWidth && "it runs past the page"].filter(Boolean).join(", ");
};
const TOP = 262;
/** [name, the address, what of it: "top", "field", "all", "row" (the score alone) or "talk"] */
const SHOTS = [
  ...["today", "flag", "clock"].map((d) => [`same-${d}`, `still=drive:10&down=${d}`, "top"]),
  ["same-grass-word", "still=drive:10&down=grass&held=word", "top"],
  ["same-grass", "still=drive:10&down=grass", "top"],
  ...["sack", "drive:9", "interception", "fumble", "nogood", "drive:12", "turnover", "drive:11", "warning", "halftime"].map((k) => [`word-${k.replace(":", "-")}`, `still=${k}&down=flag`, "field"]),
  ["fit-goal", "still=goal&down=flag", "field"],
  ["fit-long", "still=long&down=flag", "field"],
  ["fit-far", "still=far&down=flag", "field"],
  ["fit-own", "still=own&down=flag", "field"],
  ["pairs", "still=pairs&down=flag", "pairs"],
  ["giants-today", "still=giants&down=today", "both"],
  ["giants-night", "still=giants&down=flag", "both"],
  ["couch-flag", "still=drive:10&down=flag&couch=1", "couch"],
  ["couch-clock", "still=drive:10&down=clock&couch=1", "couch"],
  ["none", "still=none&down=flag", "top"],
  ["whole", "still=drive:10&down=flag", "all"],
];

(async () => {
  fs.mkdirSync(STILLS, { recursive: true });
  const art = await logos();
  await lab.build({ small: true });
  const s = await lab.serve();
  const t = await open({ width: 390, height: 760, motion: "reduce" });
  const { page } = t;
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(`page: ${e.message.slice(0, 200)}`));
  await page.addInitScript((a) => void (window.__LOGOS = a), art);
  const go = async (q) => (await page.goto(`${s.url}?${q}`), await page.evaluate(() => document.fonts.ready), await page.waitForTimeout(300));
  const pics = {};
  for (const [name, q, what] of SHOTS) {
    await page.setViewportSize({ width: 390, height: 760 });
    await go(q);
    const cut = await page.evaluate(CUT);
    if (cut) wrong.push(`390 ${name}: ${cut}`);
    const f = await page.evaluate(() => ((b) => b && { y: b.y, h: b.height })(document.querySelector(".fp-field")?.getBoundingClientRect()));
    const clip = { x: 0, y: 0, width: 390, height: what === "all" ? 760 : TOP };
    if (what === "field") Object.assign(clip, { y: f.y - 28, height: f.h + 36 });
    if (what === "couch") clip.height = 210;
    let b;
    if (what === "pairs") b = await page.locator("[data-down]").first().screenshot();
    else if (what === "both") {
      const [a, z] = [await page.screenshot({ clip }), await page.screenshot({ clip: { x: 0, y: 572, width: 390, height: 104 } })];
      const m = await sharp(a).metadata(), n = await sharp(z).metadata();
      b = await sharp({ create: { width: m.width, height: m.height + n.height, channels: 3, background: "#0b0a10" } }).composite([{ input: a, left: 0, top: 0 }, { input: z, left: 0, top: m.height }]).png().toBuffer();
    } else b = await page.screenshot({ clip });
    fs.writeFileSync(path.join(STILLS, `${name}.png`), b);
    pics[name] = `data:image/webp;base64,${(await sharp(b).resize({ width: 780, withoutEnlargement: true }).webp({ quality: 88 }).toBuffer()).toString("base64")}`;
  }
  for (const width of [412, 360]) {
    await page.setViewportSize({ width, height: 760 });
    for (const d of ["flag", "clock", "grass"]) for (const k of ["goal", "long", "own", "drive:12", "drive:15", "touchdown", "fumble"]) for (const c of ["", "&couch=1"]) {
      await go(`still=${k}&down=${d}${c}`);
      const cut = await page.evaluate(CUT);
      if (cut) wrong.push(`${width} ${d} ${k}${c}: ${cut}`);
      if (width === 360 && k === "goal") await page.screenshot({ path: path.join(STILLS, `360-${d}${c ? "-couch" : ""}.png`), clip: { x: 0, y: 0, width, height: TOP } });
    }
  }
  const { story } = require("./field-lab-story");
  const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "src/play/fonts", f)).toString("base64")}) format("woff2")`;
  const js = fs.readFileSync(path.join(lab.out, "lab.js"), "utf8").replace(/<\/script/gi, "<\\/script");
  const html = story({ pics, css: fs.readFileSync(path.join(lab.out, "lab.css"), "utf8"), js, art: JSON.stringify(art), upright: font("archivo.woff2"), italic: font("archivo-italic.woff2") });
  fs.writeFileSync(path.join(OUT, "story.html"), html);

  // The story as it'd be opened, on a phone: whole, and the drive moving, a tap on each place.
  await t.close();
  const p = await open({ width: 412, height: 760, motion: "on" });
  p.page.on("pageerror", (e) => wrong.push(`story: ${e.message.slice(0, 200)}`));
  await p.page.goto(`file:///${path.join(OUT, "story.html").replace(/\\/g, "/")}`);
  await p.page.waitForTimeout(1200);
  await p.page.screenshot({ path: path.join(STILLS, "story-first.png") });
  const plays = () => p.page.locator("[data-screen] li.items-baseline").count();
  const before = await plays();
  const film = [];
  await p.page.waitForTimeout(1000);
  for (let i = 0; i < 6; i++) {
    film.push(await p.page.screenshot({ clip: { x: 0, y: 60, width: 412, height: 300 } }));
    await p.page.waitForTimeout(500);
  }
  for (const d of ["clock", "grass", "flag"]) {
    await p.page.locator(`[data-place=${d}]`).click();
    await p.page.waitForTimeout(400);
    if ((await p.page.locator("[data-screen]").getAttribute("data-down")) !== d) wrong.push(`a tap on ${d} did nothing`);
  }
  await p.page.waitForTimeout(6500);
  if ((await plays()) <= before) wrong.push("the drive doesn't move");
  if (await p.page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wrong.push("the story runs past the page at 412");
  await p.page.screenshot({ path: path.join(STILLS, "story-whole.png"), fullPage: true });
  const m = await sharp(film[0]).metadata();
  await sharp({ create: { width: m.width * 3, height: m.height * 2, channels: 3, background: "#000" } }).composite(film.map((input, i) => ({ input, left: (i % 3) * m.width, top: Math.floor(i / 3) * m.height }))).png().toFile(path.join(STILLS, "film.png"));
  await p.close();
  await s.close();
  console.log(wrong.length ? wrong.join("\n") : "nothing cut, nothing past the page, no error");
  console.log(`${path.join(OUT, "story.html")}: ${Math.round(html.length / 1024)} KB`);
  process.exit(wrong.length ? 1 : 0);
})().catch((e) => (console.log(e), process.exit(1)));
