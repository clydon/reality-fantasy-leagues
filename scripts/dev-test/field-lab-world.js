// Dev-only: the plays the field lab draws (src/new/dev/field-lab), read by the app's own reader (football.ts) from games recorded in tests/fixtures/espn: one real drive to play over and over,
// and the first play of each kind the grass has a word for, each with the play before it. Weeks old, and early in them.
//
//   node scripts/dev-test/field-lab-world.js        writes src/new/dev/field-lab/world.json and says what it found; no server, no database, nothing from the internet
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { football } = jiti("../../src/play/sports.ts");
const { sidesOf } = jiti("../../src/play/facts.ts");
const DIR = path.join(ROOT, "tests", "fixtures", "espn");
const colours = Object.fromEntries([...fs.readFileSync(path.join(DIR, "nfl-teams.json"), "utf8").matchAll(/"team":\{"id":"(\d+)".*?"color":"([0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));

/** The drive: this game's first, from its sixth play to the punt. */
const DRIVE = { event: "401872958", from: 5, to: 15 };
const KINDS = {
  sack: (p) => / sacked .* for -([5-9]|1\d) yards/.test(p.text) && !/FUMBLE|SAFETY|PENALTY/.test(p.text),
  interception: (p) => /INTERCEPTED/.test(p.text) && !/TOUCHDOWN|PENALTY/.test(p.text),
  fumble: (p, b) => /FUMBLES/.test(p.text) && /RECOVERED by/.test(p.text) && p.spot?.ball !== b?.spot?.ball && !/PENALTY|TOUCHDOWN/.test(p.text),
  nogood: (p) => /field goal is No Good/i.test(p.text),
  touchdown: (p) => /TOUCHDOWN/.test(p.text) && / pass /.test(p.text) && !/NULLIFIED|INTERCEPTED/.test(p.text),
  turnover: (p, b) => b?.spot?.down === 4 && p.spot?.ball !== b.spot.ball && /(tackle|guard|end|middle|pass short)/.test(p.text) && !/punts|field goal|INTERCEPTED|FUMBLES|PENALTY|TOUCHDOWN/.test(p.text),
  halftime: (p) => p.kind === "end-of-half",
  warning: (p) => /two-minute/i.test(p.kind),
};
/** Teams whose colours are hard on it: two blues, two reds, a black, a gold, an orange, two greens. */
const PAIRS = ["NYG DET", "NE BUF", "ARI KC", "PIT BAL", "NO LAC", "GB PHI", "CIN TEN", "LV CHI"];
const { facing } = jiti("../../src/lib/team-look/colours.ts");
const teams = Object.fromEntries([...fs.readFileSync(path.join(DIR, "nfl-teams.json"), "utf8").matchAll(/"team":\{"id":"(\d+)","displayName":"([^"]+)".*?"name":"([^"]+)".*?"abbreviation":"(\w+)","color":"([0-9a-f]{6})"/g)].map((m) => [m[4], { id: m[1], name: m[2], short: m[3], abbr: m[4], color: m[5], alt: null }]));
const out = { drive: null, kinds: {}, pairs: PAIRS.map((x) => x.split(" ")).filter((x) => x.every((a) => teams[a])).map(([a, h]) => facing({ ...teams[a], home: false }, { ...teams[h], home: true })) };
for (const f of fs.readdirSync(DIR).filter((x) => /^nfl-4\d+\.json$/.test(x))) {
  const s = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  for (const c of s.header.competitions[0].competitors) c.team.color ??= colours[c.team.id];
  const sides = sidesOf(s);
  const plays = football.timeline(s).filter((p) => !p.final && p.spot?.sport === "football" && p.kind !== "replaced");
  const kept = ({ id, text, kind, period, clock, score, team, spot, yards, unit }) => ({ id, text, kind, period, clock, score, team, spot, yards, unit });
  if (f.includes(DRIVE.event)) out.drive = { sides, from: DRIVE.from, plays: plays.slice(0, DRIVE.to + 1).map(kept) };
  for (const [k, is] of Object.entries(KINDS)) {
    if (out.kinds[k]) continue;
    const i = plays.findIndex((p, n) => n > 0 && is(p, plays[n - 1]));
    if (i > 0) out.kinds[k] = { sides, plays: [kept(plays[i - 1]), kept(plays[i])] };
  }
}
fs.writeFileSync(path.join(ROOT, "src/new/dev/field-lab/world.json"), JSON.stringify(out));
for (const [n, p] of out.drive.plays.entries()) console.log(n, p.clock, p.kind, "|", p.text.slice(0, 90), "|", JSON.stringify(p.spot));
for (const k of Object.keys(KINDS)) console.log(k, out.kinds[k] ? `${out.kinds[k].sides.map((s) => s.abbr + "#" + s.color).join(" at ")}: ${out.kinds[k].plays[1].text.slice(0, 160)}` : "NONE");
