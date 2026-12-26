// Dev-only: what Reddit would have been in a public lobby (src/lib/server/lobby-reddit.ts), over a real game whose two threads this PC has kept: its plays
// from ESPN, the comments as they came, looked at every thirty seconds as the server would. Prints each play that had one and what it was, for somebody to
// judge, and how many plays went without.
//
//   node scripts/dev-test/lobby-reddit-look.js --event=<ESPN's> --comments=<file: JSON lines of { sub, id, at, score, body }> [--from=0 --to=200: minutes]
//
// The comments of a thread, from a development database: psql -Atc "select json_build_object('sub', '<its subreddit>', 'id', id, 'at', extract(epoch from
// at)*1000, 'score', score, 'body', body) from reddit_comments where thread_id = '<id>'". They're real people's words: the file stays off the repo.
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { pickFor } = jiti("../../src/lib/server/lobby-reddit.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { subredditOf } = jiti("../../src/lib/sports/subreddits.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
(async () => {
  const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${arg("event")}`)).json();
  const sport = sportOf("football/nfl");
  const plays = sport.timeline(s).filter((p) => !p.final);
  const people = sport.readBox(s).people;
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), abbr: c.team.abbreviation, name: c.team.name, sub: subredditOf("football/nfl", c.team.abbreviation) }));
  const said = fs.readFileSync(arg("comments"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).map((c) => ({ ...c, side: sides.find((x) => x.sub.toLowerCase() === c.sub.toLowerCase()) })).filter((c) => c.side);
  const kick = Date.parse(plays[0].at);
  const [from, to] = [Number(arg("from", "0")), Number(arg("to", "220"))].map((m) => kick + m * 60_000);
  const done = new Set();
  const got = new Map();
  for (let now = from; now < to; now += 30_000) {
    // As they'd been voted on by then nobody kept: a vote or two is what they'd have.
    const so = said.filter((c) => c.at < now - 5_000 && c.at > now - 6 * 60_000).map((c) => ({ ...c, score: Math.min(c.score, 1 + Math.floor((now - c.at) / 25_000)) }));
    for (const x of pickFor({ plays: plays.filter((p) => Date.parse(p.at) < now - 15_000).slice(-12), people, said: so, sides, done, now })) got.set(x.p, x);
  }
  const mine = plays.filter((p) => Date.parse(p.at) >= from && Date.parse(p.at) < to);
  for (const p of mine) {
    const x = got.get(p.id);
    if (!x) continue;
    console.log(`\n${x.big ? "SCORE " : ""}${p.period}Q ${p.clock}  ${p.text.slice(0, 110)}`);
    for (const a of x.all) console.log(`     ${a.text}   r/${a.sub}  +${Math.round((a.at - Date.parse(p.at)) / 1000)}s`);
  }
  console.log(`\n${got.size} of ${mine.length} plays`);
})();
