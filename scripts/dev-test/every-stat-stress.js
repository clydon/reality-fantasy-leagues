// Dev-only: Castaways' Stats at its limits (docs/PLAN-every-stat.md), on the real pages with the season's read stretched on its way in: 30
// episodes, big counts (a prize fund in dollars), long names, a night with nothing in and one with only who went home; then a read that
// fails, and one held 6 s. A frame each, and each frame's overlapping words (overlaps.js).
//
//   BASE=http://localhost:3032 node scripts/dev-test/every-stat-stress.js [--width=390] [--height=844] [--out=.ui-atlas/every-stat/stress]
//
// Needs a world up (episodes-lab-world.js up --stage=complete). Reads only; zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const [width, height] = [Number(arg("width", "390")), Number(arg("height", "844"))];
const OUT = path.join(arg("out", path.join(".ui-atlas", "every-stat", "stress")), String(width));

/** The season played out to 30 episodes: its nights again, later, for whoever was left. */
function long(read) {
  const by = 17;
  const again = (rows, ep = (r) => r[0], put = (r, n) => [n, ...r.slice(1)]) => [...rows, ...rows.map((r) => put(r, ep(r) + by)).filter((r) => ep(r) <= 30)];
  const people = read.people.map((p, i) => ({ ...p, out: p.out && p.out > 6 && !p.finish ? p.out + by : p.finish ? 30 : p.out, first: i === 0 ? "Bartholomew-James" : i === 3 ? "Christopher" : p.first }));
  const last = (who) => people[who].out ?? 30;
  const money = read.parts[0].stats[0].key;
  return {
    ...read,
    mark: 30,
    people,
    did: again(read.did).filter(([ep, who]) => ep <= last(who)).map(([ep, who, key, n]) => [ep, who, key, key === money ? 12500 : n]),
    left: again(read.left).filter(([ep, who]) => ep === last(who)),
    votes: [...read.votes, ...read.votes.map((v) => ({ ...v, ep: v.ep + by })).filter((v) => v.ep <= 30)],
    games: read.games.map((g) => ({ ...g, name: "The Wednesday Night Survivor League of Champions", nights: again(g.nights) })),
    missing: [16],
    early: [29],
  };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width, height, motion: "reduce", keep: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let how = "long";
  // One call per screen carries the read as one of its parts (/api/screen): the stretch reaches it there too.
  await p.route(/\/api\/(screen|seasons\/[^/]+\/every-stat)/, async (r) => {
    if (!/every-stat/.test(decodeURIComponent(r.request().url()))) return r.continue();
    if (how === "slow") await new Promise((ok) => setTimeout(ok, 6000));
    const res = await r.fetch();
    if (how === "fail") return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Something went wrong" }) });
    const body = await res.json();
    if (how !== "long") return r.fulfill({ response: res, json: body });
    return r.fulfill({ response: res, json: body.parts ? { ...body, parts: body.parts.map(([at, status, b]) => [at, status, /every-stat/.test(at) && status === 200 ? long(b) : b]) } : long(body) });
  });
  const base = `${BASE}/show/${W.seasonId}/cast`;
  const shot = async (name, to, steps = []) => {
    try {
      await p.goto(base + to, { waitUntil: "load" });
      await p.waitForTimeout(how === "slow" ? 2500 : 2200);
      for (const s of steps) {
        await p.locator(s).first().click({ timeout: 6000 });
        await p.waitForTimeout(700);
      }
      await p.screenshot({ path: path.join(OUT, `${name}.png`) });
      const hits = await overlapsIn(p, height);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      console.log(`${name}${over > 0 ? ` WIDER by ${over}` : ""}${hits.length ? ` OVERLAP ${hits.map((h) => h.join(" × ")).join("; ")}` : ""}`);
    } catch (e) {
      console.log(`${name} FAILED: ${e.message.split("\n")[0]}`);
      await p.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {});
    }
  };
  const stat = (key, by = "episode") => `/stats/${encodeURIComponent(key)}?by=${by}`;
  try {
    await shot("home", "?view=stats");
    await shot("votes", stat("votes:stayed"));
    await shot("votes-totals", stat("votes:stayed", "totals"));
    await shot("money", stat("rewardWin"));
    await shot("chart", stat("votes:chart"));
    await shot("night", stat("votes:against"), ["[data-grid-row]"]);
    await shot("person", `/people/${encodeURIComponent("Sharonda Cox")}`);
    await shot("table", "/table");
    await shot("filter", stat("votes:stayed"), ["[data-filter]"]);
    how = "slow";
    await shot("slow-stat", stat("votes:stayed"));
    await shot("slow-home", "?view=stats");
    how = "fail";
    await shot("fail-stat", stat("votes:stayed"));
    await p.waitForTimeout(14000);
    await p.screenshot({ path: path.join(OUT, "fail-stat.png") });
  } finally {
    await close();
  }
  if (errors.length) console.log(`page errors: ${[...new Set(errors)].join(" | ")}`);
})();
