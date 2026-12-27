/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: gameyourshow.com/play's door on a day of games, as pictures and a film of it moving, for a look at one or a choice between several (src/play/landing: gys.play-look).
// Reads and writes nothing of the app's: ESPN's answered with today's own list, asked for once from here (or nine made-up times if it won't say), and the rooms by two answers.
//
//   node scripts/play/build.js --out=.play-try --rooms=http://localhost:8797        (for --in, --site=http://localhost:3299 too, and --port=3299 below)
//   node scripts/dev-test/door-looks.js --dir=.play-try --out=<folder> [--looks=A,B,C (now: the door as it is)] [--w=412] [--h=760] [--film] [--found] [--in=<file>] [--motion=reduce]
//
//   <look>-first.png as it's first seen, <look>-later.png a few seconds on (--at=<ms>), <look>-whole.png all of it; <look>.webm with --film (--film-ms=16500: a game's turn and a show's)
//   --found   its letters typed: a friend's room.        --tab=nba   look B with another sport picked
//   --in      signed in: { here: {id,name,face,colour}, pictures: {<team key>: <data address>} }, a file of this PC's own (pictures in it are somebody's: neither it nor what it makes is committed)
// Says what's not on the first screen that has to be, what's cut off, anything under 44 px to tap, sideways scrolling, and what threw. Exit 1 on any.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { open } = require("./browser");
const { serve } = require("../play/serve");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "760"))];
const OUT = path.resolve(arg("out", ".ui-atlas/door-looks"));
const LOOKS = arg("looks", "A,B,C").split(",");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const IN = arg("in", "") ? JSON.parse(fs.readFileSync(arg("in", ""), "utf8")) : null;

const TEAMS = [["27", "TB", "Buccaneers", "bd1c36", "1", "ATL", "Falcons", "a71930", 17], ["24", "LAC", "Chargers", "0080c6", "15", "MIA", "Dolphins", "008e97", 17], ["22", "ARI", "Cardinals", "a40227", "18", "NO", "Saints", "d3bc8d", 17], ["17", "NE", "Patriots", "002a5c", "20", "NYJ", "Jets", "115740", 17], ["29", "CAR", "Panthers", "0085ca", "23", "PIT", "Steelers", "000000", 17]];
const made = () => ({ season: { year: 2026, type: 2 }, week: { number: 16 }, leagues: [{ season: { year: 2026 }, calendar: [] }], events: TEAMS.map(([a, aa, an, ac, h, ha, hn, hc], i) => ({ id: `40187${2000 + i}`, date: new Date(Date.now() + 4 * 3_600_000).toISOString(), competitions: [{ status: { type: { name: "STATUS_SCHEDULED", state: "pre" } }, competitors: [{ homeAway: "away", team: { id: a, abbreviation: aa, name: an, color: ac } }, { homeAway: "home", team: { id: h, abbreviation: ha, name: hn, color: hc } }] }] })) });
async function today() {
  const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard", { signal: AbortSignal.timeout(8000) }).then((x) => (x.ok ? x.json() : null), () => null);
  const left = (r?.events ?? []).filter((e) => e.competitions?.[0]?.status?.type?.state === "pre" && Date.parse(e.date) - Date.now() < 14 * 3_600_000);
  if (!left.length) return console.log("ESPN has nothing still to start today: five made-up times"), made();
  return { ...r, events: left };
}
/** Frames off the browser's own drawing, put together by the encoder that comes with Playwright: what's filmed is what's seen, not its small copy. */
async function film(page, ms, to) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", (f) => (frames.push([f.metadata.timestamp, Buffer.from(f.data, "base64")]), void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})));
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: W * 2, maxHeight: H * 2 });
  await wait(ms);
  await cdp.send("Page.stopScreencast");
  const root = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), ".cache"), "ms-playwright");
  const dir = fs.readdirSync(root).filter((d) => /^ffmpeg-/.test(d)).sort().pop();
  const exe = path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => /^ffmpeg/.test(f)));
  const [FPS, t0] = [25, frames[0][0]];
  const all = Array.from({ length: Math.round((ms / 1000) * FPS) }, (_, i) => (frames.filter((f) => f[0] - t0 <= i / FPS).pop() ?? frames[0])[1]);
  const r = spawnSync(exe, ["-y", "-loglevel", "error", "-f", "image2pipe", "-avioflags", "direct", "-c:v", "mjpeg", "-r", String(FPS), "-i", "pipe:0", "-an", "-vf", `scale=${W * 1.5}:-2`, "-c:v", "libvpx-vp9", "-b:v", `${Math.min(1800, Math.round(21_000_000 / ms))}k`, "-deadline", "good", "-cpu-used", "4", "-row-mt", "1", "-pix_fmt", "yuv420p", to], { input: Buffer.concat(all), maxBuffer: 1 << 28 });
  if (r.status) return console.log(`  no film: ${r.stderr}`);
  console.log(`  film: ${frames.length} drawn in ${ms} ms, ${(fs.statSync(to).size / 1048576).toFixed(2)} MB`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const board = await today();
  const site = await serve({ port: Number(arg("port", "0")), dir: path.resolve(arg("dir", ".play-try")), rooms: true });
  let bad = 0;
  const wrong = (s) => (bad++, console.log(`  WRONG  ${s}`));
  for (const which of LOOKS) {
    console.log(which);
    const t = await open({ width: W, height: H, motion: arg("motion", "on") });
    const { page, errors } = t;
    const c = page.context();
    const send = (r, body) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(body) });
    await c.route(/api\.espn\.com/, (r) => (/scoreboard/.test(r.request().url()) && !/week=|dates=/.test(r.request().url()) ? send(r, board) : send(r, { events: [] })));
    await c.route(/localhost:8797/, (r) => {
      const at = new URL(r.request().url()).pathname;
      if (at === "/lobbies") return send(r, { on: true, games: {} });
      if (/^\/look\//.test(at)) return send(r, { code: "KQRM", here: 1, door: "open", host: { name: "Sam", face: "toast.egg.happy.grin", colour: "#8db85e" }, game: { event: board.events[0].id, league: "football/nfl", mode: "live", starts: Date.now(), teams: board.events[0].competitions[0].competitors.sort((a) => (a.homeAway === "away" ? -1 : 1)).map((x) => [x.team.name ?? x.team.shortDisplayName, x.team.color]) } });
      return r.abort();
    });
    await c.route(/\/api\/party\//, (r) => (/picture/.test(r.request().url()) && IN ? send(r, { me: IN.here.id, pictures: IN.pictures }) : r.abort()));
    await c.addInitScript(([look, here]) => {
      if (look !== "now") localStorage.setItem("gys.play-look", look);
      if (here) for (const k of [here.key]) localStorage.setItem(k, JSON.stringify(here.who));
    }, [which, IN ? { key: IN.key, who: IN.here } : null]);
    await page.goto(site.url);
    await page.waitForSelector(which === "now" ? '[data-offer="lobbies"]' : `[data-look="${which}"]`, { timeout: 15_000 }).catch(async () => {
      console.log(`  it never came: ${await page.evaluate(() => document.querySelector("main")?.outerHTML.slice(0, 160))}\n  ${errors.join("\n  ")}`);
      process.exit(1);
    });
    if (which === "B" && arg("tab", "")) await page.locator('[aria-label="Sports"] button', { hasText: new RegExp(`^${arg("tab", "")}$`, "i") }).click();
    const name = `${which}${arg("tab", "") && which === "B" ? `-${arg("tab", "")}` : ""}${has("found") ? "-found" : ""}${IN ? "-in" : ""}${W === 412 ? "" : `-${W}`}`;
    if (has("found")) await page.locator("[data-code-box]").fill("KQRM");
    if (has("film")) await film(page, Number(arg("film-ms", "16500")), path.join(OUT, `${name}.webm`)), await page.reload(), await page.waitForSelector("[data-look]");
    await wait(550);
    await page.screenshot({ path: path.join(OUT, `${name}-first.png`) });
    if (!has("found")) {
      await wait(Number(arg("at", "4150")) - 550);
      await page.screenshot({ path: path.join(OUT, `${name}-later.png`) });
    }
    const seen = await page.evaluate(
      ([H, W]) => {
        const out = [];
        for (const s of ["[data-code-box]", '[data-bar="start-one"]', "[data-lobby]"]) {
          const b = document.querySelector(s)?.getBoundingClientRect();
          if (!b || b.bottom > H) out.push(`${s} isn't whole on the first screen (${b ? `${Math.round(b.top)} to ${Math.round(b.bottom)}` : "not there"})`);
        }
        if (document.documentElement.scrollWidth > W) out.push(`it scrolls sideways: ${document.documentElement.scrollWidth}`);
        for (const b of document.querySelectorAll("a, button, input")) {
          const r = b.getBoundingClientRect();
          if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`small to tap: ${b.textContent.slice(0, 30) || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        for (const e of document.querySelectorAll("main b, main span, main p")) if (!e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible") out.push(`cut off: ${e.textContent}`);
        const yellow = [...document.querySelectorAll("main *")].filter((e) => !e.closest(".pl-copy") && getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)" && e.getBoundingClientRect().top < H).length;
        if (yellow !== 1) out.push(`${yellow} yellow on the first screen`);
        return out;
      },
      [H, W]
    );
    if (which !== "now") seen.forEach(wrong);
    if (!has("found")) {
      await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager")));
      await wait(700);
      await page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    }
    errors.filter((e) => !/ERR_FAILED|Failed to load/.test(e)).forEach((e) => wrong(`threw: ${e}`));
    await t.close();
  }
  await site.close();
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})();
