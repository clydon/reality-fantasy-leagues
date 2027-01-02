// Dev-only: a game recorded as it was played (record-espn-live.js), gone through as a phone that's live would have had it: which questions came up at the breaks, how long after the whistle ESPN said
// so, how long there was to answer before the next play was really run (the clock on the wall) and before our phone heard of it, and how each came out. The other checks replay finished games, where a
// play's known the second it's run; this is the lag itself. Any sport in src/lib/sports/ask-pace.ts. (With the page: room-game.js --tape=, and a couch's: check-sport-questions.js --only=tape.)
//   node scripts/dev-test/asks-recorded.js --league=hockey/nhl --event=401893042 --dir=<the recording> [--matchup]
// --matchup first, once: the season's averages for the two teams, read from ESPN as our server reads them, kept beside the recording (matchup-<event>.json). Nothing else asks ESPN for anything.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs"), path = require("path");
const { tapeOf } = require("./espn-tape");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const R = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(R, ".env.local"), quiet: true });
const jiti = require("jiti")(__filename, { alias: { "@": path.join(R, "src"), "@db": path.join(R, "db"), "next/server": path.join(R, "scripts/dev-test/next-after-stub.js") } });
const lib = (p) => jiti(path.join(R, "src/lib", p));
const { questionsOf } = lib("sports/ask-pace.ts"), { standingOf, viewOf } = lib("sports/call-view.ts"), { shutsAt, offIn } = lib("sports/mid-judge.ts"), { edgeOf, readOdds } = lib("sports/matchup.ts"), { sportOf } = lib("sports/index.ts");
const [LEAGUE, EVENT, DIR] = [arg("league", "hockey/nhl"), arg("event", ""), path.resolve(arg("dir", "."))];
const tape = tapeOf(DIR);
const kept = path.join(DIR, `matchup-${EVENT}.json`);
const sport = sportOf(LEAGUE);
const s2 = (ms) => (ms == null || !Number.isFinite(ms) ? "-" : `${Math.round(ms / 1000)}s`);
const t2 = (ms) => new Date(ms).toISOString().slice(11, 19);
(async () => {
  const first = tape.at(tape.from);
  const comp = first.header.competitions[0];
  const sides = ["away", "home"].map((x) => { const c = comp.competitors.find((k) => k.homeAway === x); return { id: String(c.team.id), short: c.team.name || c.team.nickname || c.team.shortDisplayName, abbr: c.team.abbreviation }; });
  if (process.argv.includes("--matchup")) {
    const m = await lib("server/sports/pick-matchup.ts").readPickMatchup(LEAGUE, EVENT, sides[0].id, sides[1].id);
    fs.writeFileSync(kept, JSON.stringify(m));
    console.log("kept: averages for", Object.keys(m?.averages ?? {}).length, "players; line", JSON.stringify(m?.line)); process.exit(0);
  }
  const m = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept)) : null;
  const book = readOdds(first.pickcenter?.[0]);
  const line = m?.line ?? null;
  const input = (s, plays) => ({ league: LEAGUE, plays, sides, total: book?.overUnder ?? line?.total ?? null, homeBy: line?.even ? 0 : line?.favorite && line.by != null ? (line.favorite === sides[1].id ? line.by : -line.by) : book?.spread == null ? null : -book.spread, edge: edgeOf(book?.money ?? null), averages: m?.averages, projections: m?.players ?? [], people: Object.values(sport.readBox(s).people), injuries: [], calls: [], starts: Date.parse(comp.date) });
  const seen = new Map(), lags = [];
  let had = null, answers = 0;
  for (const at of tape.times) {
    const s = tape.at(at);
    const plays = sport.timeline(s).filter((x) => !x.final);
    answers++;
    // How long after each play ESPN said so (the ones in the first answer were there already).
    const ids = new Set(plays.map((p) => p.id));
    if (had) for (const p of plays) if (!had.has(p.id) && p.at) lags.push({ lag: at - Date.parse(p.at), kind: p.kind });
    const inp = input(s, plays), people = Object.fromEntries(inp.people.map((p) => [p.id, p]));
    for (const q of questionsOf(inp)) {
      const c = { play: q.id, at: q.at, make: q.make };
      if (!seen.has(q.id)) seen.set(q.id, { q, firstAt: at, inFirst: !had, text: null, words: new Set() });
      const e = seen.get(q.id);
      let words = "";
      try { const v = viewOf(q.make, q.at, plays, sides, people, LEAGUE); words = [v.title ?? v.ask ?? v.text ?? q.text, v.sub ?? v.says].filter(Boolean).join(" | "); } catch { words = q.text ?? ""; }
      e.words.add(`${q.kind}: ${q.text ?? ""} ${words}`.trim());
      const shut = shutsAt(c, plays, LEAGUE);
      if (shut != null && e.shutHeard == null) Object.assign(e, { shutHeard: at, shut });
      const off = offIn(c, plays, inp, LEAGUE), st = off ? { answer: "off", at: off.at } : standingOf(q.make, plays, false);
      if (st.answer != null && e.cameHeard == null) Object.assign(e, { cameHeard: at, came: st.answer, cameAt: st.at });
    }
    had = ids;
  }
  const sorted = lags.map((x) => x.lag).sort((a, b) => a - b), p = (k) => sorted[Math.min(sorted.length - 1, Math.floor(k * sorted.length))];
  console.log(`${answers} answers, ${t2(tape.from)} to ${t2(tape.to)} UTC; ${lags.length} plays came in: ESPN said so after ${s2(p(0.5))} in the middle, ${s2(p(0.9))} nine in ten, ${s2(sorted.at(-1))} the most`);
  for (const e of seen.values()) {
    // It comes up eight seconds after the whistle, or as soon as we've heard of it.
    const up = Math.max(e.firstAt, e.q.at + 8000);
    console.log(`${t2(e.q.at)} ${String(e.q.brk ?? "").padEnd(8)} ${e.q.quick ? "quick" : "long "} ${[...e.words][0].slice(0, 110)}${e.words.size > 1 ? ` (+${e.words.size - 1} wordings)` : ""}\n         ${e.inFirst ? "(before the recording)" : `heard after ${s2(e.firstAt - e.q.at)}; to answer: ${e.shut ? `${s2(e.shut - up)} by the clock, ${s2(e.shutHeard - up)} till we heard` : "still open"}`}; came out: ${e.came ?? "-"}${e.cameAt ? ` at ${t2(e.cameAt)}, heard ${s2(e.cameHeard - e.cameAt)} after` : ""}`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
