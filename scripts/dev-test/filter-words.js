// Dev-only: what the party's word filter stops (rooms/src/filter.ts), read over everything it mustn't: every team and player in the NFL, NBA, MLB and NHL
// (ESPN's rosters, today's), 32,000 towns (the US Census's list), the 50,000 commonest words of English, Spanish and French, and any talk you have. Run it
// after a change to the lists and read what it prints: each of those should be there on purpose. tests/rooms-filter.test.js holds the ones that matter.
//
//   node scripts/dev-test/filter-words.js [--talk=<file, a line each>] [--dir=<where the lists are kept>] [--names: write the players' again for the test]
//
// Reads those from the internet, once, into --dir (a temp folder); writes nothing else. It prints slurs: that's what it's for.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const jiti = require("jiti")(__filename);
const { textOf, nameOf, works } = jiti("../../rooms/src/filter.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.resolve(arg("dir", path.join(os.tmpdir(), "gys-filter")));
fs.mkdirSync(DIR, { recursive: true });
const kept = async (name, get) => {
  const f = path.join(DIR, name);
  if (!fs.existsSync(f)) fs.writeFileSync(f, await get());
  return f;
};
const json = (u) => fetch(u).then((r) => r.json());

async function rosters() {
  const [teams, names] = [new Set(), new Set()];
  for (const at of ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl"]) {
    const site = `https://site.api.espn.com/apis/site/v2/sports/${at}/teams`;
    for (const { team } of (await json(`${site}?limit=50`)).sports[0].leagues[0].teams) {
      for (const x of [team.displayName, team.shortDisplayName, team.name, team.location, team.nickname, team.abbreviation]) if (x) teams.add(x);
      for (const g of (await json(`${site}/${team.id}/roster`)).athletes ?? []) for (const a of g.items ?? [g]) names.add(a.displayName ?? a.fullName);
      await new Promise((r) => setTimeout(r, 60));
    }
  }
  return JSON.stringify({ teams: [...teams], names: [...names].filter(Boolean) });
}
async function towns() {
  const zip = path.join(DIR, "places.zip");
  fs.writeFileSync(zip, Buffer.from(await (await fetch("https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_Gaz_place_national.zip")).arrayBuffer()));
  return execFileSync("unzip", ["-p", zip], { maxBuffer: 1 << 28 }).toString("latin1");
}
(async () => {
  const stopped = (xs, f = textOf) => [...new Set(xs)].filter((x) => ((r) => r === null || r?.why === "word")(f(x)) && x.trim());
  const say = (what, xs, f) => console.log(`${what} (${new Set(xs).size}): ${stopped(xs, f).join(", ") || "none"}`);
  console.log(works() ? "It's working" : "IT ISN'T WORKING: nobody could type");
  const r = JSON.parse(fs.readFileSync(await kept("rosters.json", rosters), "utf8"));
  const words = r.names.flatMap((n) => n.split(/\s+/));
  say("Teams", r.teams);
  say("Players", [...r.names, ...words]);
  say("Their first names, as somebody's name here", r.names.map((n) => n.split(" ")[0]).filter((x) => x.length <= 15), nameOf);
  say("Towns", fs.readFileSync(await kept("towns.txt", towns), "utf8").split("\n").slice(1).map((l) => (l.split("\t")[3] ?? "").replace(/ (city|town|CDP|village|borough).*$/, "")).filter(Boolean));
  for (const l of ["en", "es", "fr"]) say(`Words, ${l}`, fs.readFileSync(await kept(`${l}.txt`, () => fetch(`https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${l}/${l}_50k.txt`).then((x) => x.text())), "utf8").split("\n").map((x) => x.split(" ")[0]).filter(Boolean));
  if (arg("talk", "")) {
    const lines = fs.readFileSync(arg("talk"), "utf8").split("\n").filter(Boolean);
    const out = stopped(lines);
    console.log(`Talk (${lines.length} lines), ${out.length} stopped:\n${out.map((x) => `  ${x.slice(0, 160)}`).join("\n")}`);
  }
  if (process.argv.includes("--names")) fs.writeFileSync(path.join(__dirname, "../../tests/fixtures/player-names.json"), JSON.stringify({ ...require("../../tests/fixtures/player-names.json"), teams: r.teams, words: [...new Set(words)].filter(Boolean).sort() }) + "\n");
})();
