// Dev-only: every kind of page that draws a team or two, at 412, in four real leagues on one night (league-looks-world.js: made-up people; the NFL's week still to come, the NBA's games on and over), for a team's
// lettering and the sports' marks (src/lib/team-look), before and after a change to them. The NBA is looked at as riley, who hides scores, so no picture has a real one in it.
//
//   BASE=http://127.0.0.1:3158 node scripts/dev-test/team-look-shots.js --label=before --out=<folder> [--only=home,schedule-nfl,...] [--width=412] [--pictures=some]
//       with page-here.js up on that world's database at its moment: --db=<it> --clock=.ui-atlas/league/clock.json --espn=<the kept answers> [--root=<another commit's src and db>]
//   --pictures   what the couch has put up for its teams, answered in the page's place so no row changes: none (as it is without it), or some: a made-up one for three teams a league, the rest in letters
//
// Everything's measured as it's drawn: a page's own HTML in KB, how many things are on it, and how long the browser spent on styles, layout and scripts (the DevTools counters).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const LABEL = arg("label", "before");
const OUT = path.join(arg("out", ".ui-atlas/team-look"), LABEL);
const ONLY = arg("only", "").split(",").filter(Boolean);
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/league/world.json"), "utf8"));
const { clockScript } = require("./league-looks-world");
const CLOCK = arg("clock", ".ui-atlas/league/clock.json");
const [NFL, NBA, NHL, MLB] = ["football/nfl", "basketball/nba", "hockey/nhl", "baseball/mlb"];

/** Made-up pictures: a finished square on the team's colour, as every couch's are. */
const made = (color, art) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><rect width="256" height="256" fill="#${color}"/><circle cx="128" cy="128" r="104" fill="#f4e9d0"/>${art}</svg>`)}`;
const BIRD = '<path d="M150 46C120 38 100 58 104 82C108 106 134 112 134 136C134 156 100 158 76 178C112 188 168 186 190 150C200 130 186 108 162 98C146 90 134 82 138 70L216 74Z" fill="#c4502e"/><path d="M128 184L118 236M150 180L156 236" stroke="#26344f" stroke-width="10"/>';
const KETTLE = '<path d="M72 120H184L170 200H86Z" fill="#26344f"/><path d="M92 112C92 60 164 60 164 112" stroke="#c4502e" stroke-width="14" fill="none"/><path d="M184 132L216 108L220 122L180 168Z" fill="#26344f"/>';
const KEY = (league, id) => `team:${league}:${id}`;
const PICTURES =
  arg("pictures", "none") === "some"
    ? { [KEY(NFL, 17)]: made("002a5c", BIRD), [KEY(NFL, 21)]: made("06424d", KETTLE), [KEY(NFL, 6)]: made("002a5c", KETTLE), [KEY(NBA, 7)]: made("0e2240", BIRD), [KEY(NBA, 2)]: made("008348", KETTLE), [KEY(NHL, 1)]: made("231f20", BIRD), [KEY(MLB, 2)]: made("0d2b56", BIRD) }
    : {};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let p, close, errors, who;
  const as = async (name) => {
    if (who === name) return;
    if (close) await close();
    ({ page: p, errors, close } = await open({ user: `zt_nd_${name}`, pass: "zt-pass-12345", width: Number(arg("width", 412)), height: 760, worker: false }));
    who = name;
    await p.context().addInitScript(clockScript(CLOCK));
    await p.context().route("**/api/me/team-pictures", (r) => r.fulfill({ json: { pictures: PICTURES } }));
    // (Home's first read brings them with it.)
    await p.context().route("**/api/me/home?*", async (r) => {
      const a = await r.fetch();
      const home = await a.json().catch(() => null);
      if (home?.first) home.first.pictures = PICTURES;
      return home ? r.fulfill({ response: a, json: home }) : r.fulfill({ response: a });
    });
    cdp = await p.context().newCDPSession(p);
    await cdp.send("Performance.enable");
  };
  let cdp;
  const counters = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const goto = async (url) => {
    await p.goto(BASE + url, { waitUntil: "load" });
    await p.waitForFunction(() => !/Loading/.test(document.body.innerText) && !document.querySelector("[aria-busy=true]"), null, { timeout: 40000 }).catch(() => {});
    await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(2200);
  };
  const tap = async (sel) => {
    const l = p.locator(sel);
    await l.first().waitFor({ timeout: 8000 }).catch(() => {});
    for (let i = 0, n = await l.count(); i < n; i++) if (await l.nth(i).click({ timeout: 2500 }).then(() => true, () => false)) return true;
    return false;
  };
  const at = (league, rest = "schedule") => `/league/${league}/${rest}`;
  const page = (g) => `/show/${W.games[g].seasonId}/game/${W.games[g].leagueId}`;
  const into = async (sel, wait = 3000) => ((await tap(sel)) ? p.waitForTimeout(wait) : false);
  const VIEWS = {
    home: ["alex", () => goto("/home")],
    "home-nfl": ["alex", async () => (await goto("/home"), into('[data-tile="team:football/nfl:17"], [data-tile^="team:football"]'))],
    "schedule-nfl": ["alex", () => goto(at(NFL))],
    "schedule-nba": ["riley", () => goto(at(NBA))],
    "schedule-nhl": ["alex", () => goto(at(NHL))],
    "standings-nfl": ["alex", () => goto(at(NFL, "schedule?view=standings"))],
    "standings-mlb": ["alex", () => goto(at(MLB, "schedule?view=standings"))],
    "team-nfl": ["alex", () => goto(at(NFL, "schedule?team=17"))],
    "games-nfl": ["alex", () => goto(at(NFL, "games"))],
    pickem: ["alex", () => goto(page("nflWeek"))],
    "matchup-nfl": ["alex", () => goto(at(NFL, `game/${arg("nfl", "401873076")}`))],
    play: ["riley", () => goto("/games")],
    "home-nba": ["riley", () => goto("/home")],
    "matchup-nba": ["riley", () => goto(at(NBA, `game/${W.games.nbaLive.event}`))],
    start: ["alex", async () => (await goto(at(NFL, "games")), into("[data-start-a-game], [data-play-start]"))],
    "start-game": ["alex", async () => ((await VIEWS.start[1]()) === false ? false : into("[data-length=game]"))],
    "start-winner": ["alex", async () => ((await VIEWS["start-game"][1]()) === false ? false : into("[data-kind=mk-winner]"))],
  };
  for (const [name, [person, go]] of Object.entries(VIEWS)) {
    if (ONLY.length && !ONLY.some((o) => name === o || (o.endsWith("*") && name.startsWith(o.slice(0, -1))))) continue;
    await as(person);
    const from = await counters().catch(() => ({}));
    const said = await go().catch((e) => (console.log(name, "didn't open:", e.message.split("\n")[0]), false));
    if (said === false) {
      console.log(`${name}: no way in`);
      await p.screenshot({ path: path.join(OUT, `${name}-shut.png`) });
      continue;
    }
    const to = await counters();
    const size = await p.evaluate(() => ({ kb: Math.round(document.body.innerHTML.length / 102.4) / 10, things: document.querySelectorAll("*").length, letters: document.querySelectorAll("[data-letters]").length, own: document.querySelectorAll("[data-team-mark=picture],[data-half-logo=picture]").length, marks: document.querySelectorAll("[data-sport-mark]").length }));
    const ms = (k) => Math.round(1000 * (to[k] - (to[k] >= from[k] ? from[k] : 0)));
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    if (/^(schedule|standings|team|games|pickem|matchup|one)/.test(name)) await p.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    console.log(`${name}: ${size.kb} KB of page, ${size.things} things, ${size.letters} letters, ${size.marks} marks, ${size.own} of the couch's own pictures; styles ${ms("RecalcStyleDuration")} ms, layout ${ms("LayoutDuration")} ms, scripts ${ms("ScriptDuration")} ms`);
  }
  if (errors?.length) console.log("the last pages' own errors:", [...new Set(errors)].slice(0, 6));
  if (close) await close();
})().catch((e) => { console.error(e); process.exit(1); });
