// Dev-only: the game-type census (the full pass of every game type's screens, 2026-12-02). For every game in every --live glance world,
// as each person a world is built for, it shoots every surface a person meets that game on, at a phone's width:
//   league/<game>~<tab>.jpg|.full.jpg|.txt   each tab of its league page (league-shots.js)
//   tonight/<game>.jpg|.txt                    its row on Tonight, opened in place (the expanded view)
//   games/<game>.jpg|.txt                      its card on the Games tab
// under --out/<world>/<who>/, and index.json: each game with its world, viewer, name, spec in short (how it's got, scored and
// ranked) and every file it has, for census-check.js and the contact sheet (census-sheet.js). Reads only: nothing is saved.
//   node scripts/dev-test/glance-worlds.js          (fresh worlds first: their deadlines pass in a day)
//   BASE=http://localhost:3022 node scripts/dev-test/game-census.js [--worlds=world,more] [--who=conor] [--out=.ui-atlas/census/games] [--skip-league]
// Runs in parts add to index.json (a view shot again replaces its entry).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const BASE = process.env.BASE || "http://localhost:3022";
const OUT = path.resolve(opt("out", ".ui-atlas/census/games"));
const G = ".ui-atlas/glance";
const PASS = "zt-pass-12345";
// Each world and the people it's viewed as: the viewer, plus whoever a world is built to show (someone behind, a watcher).
const VIEWERS = { world: ["conor", "sam", "casey"], over: ["conor", "morgan"], finale: ["conor"], waivers: ["conor"], "waivers-run": ["conor"], stages: ["conor"], bots: ["conor"], oneep: ["conor"], dials: ["conor", "alex"], more: ["conor", "riley", "jordan"], merge: ["conor"] };
const ONLY = opt("worlds", "") ? opt("worlds", "").split(",") : null;
const WHO = opt("who", "") ? opt("who", "").split(",") : null; // only these viewers (the viewer first, others in a second run)
const fileOf = (name) => `${G}/${name === "world" ? "world" : `world-${name}`}.json`;

// A spec in a line: how it's got, scored and ranked, and its dials (for the check's rules and the sheet's captions).
function specLine(spec) {
  if (!spec) return "";
  if (spec.stages) return `stages: ${spec.stages.map((s) => s.name).join(" → ")}`;
  const g = spec.get || {}, sc = spec.score || {}, rk = spec.rank || {}, ct = spec.count || {};
  const dials = [sc.captain && "captain", sc.times && "×N", sc.bounty && "bounty", sc.roles && "roles", sc.parlays && "parlay", sc.bank && "bank", spec.ask?.some((q) => q.beat) && "vs bot", sc.reverse && "reverse"].filter(Boolean);
  return [`get ${g.by ?? "?"}${g.order ? `/${g.order}` : ""}${g.own ? `/${g.own}` : ""}`, `score ${sc.by ?? "?"}`, `rank ${rk.by ?? "?"}`, ct.start ? `start ${ct.start}` : ct.best ? `best ${ct.best}` : ct.all ? "count all" : null, spec.preset ? `preset ${spec.preset}` : null, ...dials].filter(Boolean).join(" · ");
}

async function tonightAndGames(world, who, dir) {
  const leagues = Object.entries(world.live.leagues).filter(([k]) => !k.includes("~"));
  const S = world.live.seasonId;
  const { page: p, close } = await open({ user: world.live.users[who], pass: PASS, width: 390, height: 844, motion: "off" });
  const hide = () => p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => null);
  const keep = async (sub, name, loc) => {
    fs.mkdirSync(path.join(dir, sub), { recursive: true });
    await loc.screenshot({ path: path.join(dir, sub, `${name}.jpg`), quality: 78 });
    fs.writeFileSync(path.join(dir, sub, `${name}.txt`), ((await loc.innerText().catch(() => "")) || "").trim() + "\n");
  };
  const got = {};
  try {
    // A game's night is its Games tab card, opened (Tonight A 2.0's part 3; the frames keep their old "tonight" folder).
    await p.goto(`${BASE}/show/${S}/games`, { waitUntil: "load" });
    await p.waitForTimeout(6000);
    await hide();
    for (const sel of ["[data-games-fold]", "[data-games-couch-fold]"]) if (await p.locator(sel).count()) await p.locator(sel).first().click().catch(() => null);
    for (const [id, leagueId] of leagues) {
      const row = p.locator(`[data-glance-row="${leagueId}"]`).first();
      if (!(await row.count())) continue;
      const toggle = row.locator("[data-board-toggle]").first();
      if (await toggle.count()) {
        await toggle.scrollIntoViewIfNeeded();
        await toggle.click();
        await p.waitForTimeout(1200);
      }
      await keep("tonight", id, row);
      (got[id] ??= []).push(`tonight/${id}.jpg`);
      if (await toggle.count()) {
        await toggle.click().catch(() => null);
        await p.waitForTimeout(400);
      }
    }
    await p.goto(`${BASE}/show/${S}/games`, { waitUntil: "load" });
    await p.waitForTimeout(5000);
    await hide();
    // The Games tab holds its height (the rest folded): open every fold, so each game's card is there to shoot.
    for (const sel of ["[data-games-fold]", "[data-games-couch-fold]", "[data-games-join-fold]"]) {
      const f = p.locator(sel).first();
      if (await f.count()) {
        await f.click().catch(() => null);
        await p.waitForTimeout(600);
      }
    }
    for (const [id, leagueId] of leagues) {
      // Its card, or the row a game has while it drafts or hasn't started (games.tsx LongRow).
      const card = p.locator(`[data-game-card="${leagueId}"], [data-game-open="${leagueId}"]`).first();
      if (!(await card.count())) continue;
      await card.scrollIntoViewIfNeeded();
      await p.waitForTimeout(300);
      await keep("games", id, card);
      (got[id] ??= []).push(`games/${id}.jpg`);
    }
  } finally {
    await close();
  }
  return got;
}

(async () => {
  const index = [];
  for (const [name, viewers] of Object.entries(VIEWERS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    let world;
    try {
      world = JSON.parse(fs.readFileSync(path.resolve(fileOf(name)), "utf8"));
    } catch {
      console.log(`[census] ${name}: no world (glance-worlds.js first)`);
      continue;
    }
    for (const who of viewers) {
      if (!world.live?.users?.[who] || (WHO && !WHO.includes(who))) continue;
      const dir = path.join(OUT, name, who);
      if (!args.includes("--skip-league")) {
        execFileSync("node", ["scripts/dev-test/league-shots.js", `--world=${fileOf(name)}`, `--who=${who}`, `--out=${path.join(dir, "league")}`, "--full"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, BASE } });
      }
      const other = await tonightAndGames(world, who, dir);
      const league = fs.existsSync(path.join(dir, "league")) ? fs.readdirSync(path.join(dir, "league")) : [];
      for (const id of Object.keys(world.live.leagues).filter((k) => !k.includes("~"))) {
        const spec = world.games?.[id]?.spec ?? null;
        index.push({
          world: name,
          who,
          game: id,
          name: world.games?.[id]?.name ?? id,
          spec: specLine(spec),
          raw: spec,
          tabs: league.filter((f) => f.startsWith(`${id}~`) && f.endsWith(".jpg") && !f.endsWith(".full.jpg")).map((f) => f.slice(id.length + 1, -4)),
          files: [...league.filter((f) => f.startsWith(`${id}~`) && f.endsWith(".jpg")).map((f) => `league/${f}`), ...(other[id] ?? [])],
        });
      }
      console.log(`[census] ${name} as ${who}: ${Object.keys(world.live.leagues).filter((k) => !k.includes("~")).length} games`);
    }
  }
  fs.mkdirSync(OUT, { recursive: true });
  // Runs in parts (--worlds, --who) add to the index: a view shot again replaces its old entry.
  let was = [];
  try {
    was = JSON.parse(fs.readFileSync(path.join(OUT, "index.json"), "utf8"));
  } catch {
    was = [];
  }
  const key = (g) => `${g.world}/${g.who}/${g.game}`;
  const fresh = new Set(index.map(key));
  index.unshift(...was.filter((g) => !fresh.has(key(g))));
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
  console.log(`[census] ${index.length} game views · ${path.join(OUT, "index.json")}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
