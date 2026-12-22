// Dev-only check: a picks game's result, for someone who shows sports scores but is behind live on its game on their own clock (lane 6
// part 64): the game over live, they're at its 2nd quarter, and its page listed everyone in the order they finished, a tap on a name
// opening each right and wrong. Until they reach the end or tap Show the score, every read says what someone holding the score reads:
// nothing over, nothing counted, no answer right or wrong, the row waiting. Shown, or live again, it's all back.
//
// Needs redesign-map-world.js up with Alex showing scores, and the app at BASE:
//   node scripts/dev-test/redesign-map-world.js up --squares --few --props --bank --off=alex --shown=alex
//   BASE=http://localhost:3028 node scripts/dev-test/check-picks-behind.js [--who=alex] [--event=BK]
// It leaves the person live and the game shown, as --shown had it. To look at it: sports-own-clock.js --who=alex --event=BK --behind=330
// --words="Q2 6:10" (its game began 7 hours before the world and ended 4 before), its score un-shown first (DELETE /api/sports/shown,
// as below), then sports-types-shots.js --who=alex --views=home,games,page-propsBK,page-fewBK,page-bankBK,page-callBK,page-squaresBK.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const { api } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const LEAGUE = "football/zt-scf";

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  const ev = arg("event", "BK");
  const event = String(w.events[ev]);
  const a = await api({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", headers: w.headers ?? {} });
  const ok = async (r) => {
    const x = await r;
    if (x.status !== 200) throw new Error(`${x.status} ${JSON.stringify(x.body).slice(0, 200)}`);
    return x.body;
  };
  const games = ["call", "few", "props", "bank", "squares"].map((k) => [k, w.games[`${k}${ev}`]]).filter(([, g]) => g);
  if (games.length < 2) throw new Error("no picks games on that event: bring the world up with --few --props --bank --squares");
  /** What each read says of a game: nothing told is `told: false` everywhere. */
  const reads = async () => {
    const results = (await ok(a.call("GET", `/api/sports/results?league=${encodeURIComponent(LEAGUE)}`))).results;
    const out = {};
    for (const [k, g] of games) {
      const url = `/api/seasons/${g.seasonId}/games`;
      const [page, tab, q] = await Promise.all([ok(a.call("GET", `${url}?only=${g.leagueId}`)), ok(a.call("GET", `${url}?running=1`)), k === "squares" ? null : ok(a.call("GET", `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`))]);
      const v = page.games[0];
      const t = tab.games.find((x) => x.leagueId === g.leagueId) ?? null;
      const r = results.find((x) => x.leagueId === g.leagueId) ?? null;
      out[k] = {
        over: v.over,
        counted: v.table.filter((x) => x.counted ?? x.total).length && v.through >= (v.from ?? 1),
        points: v.table.map((x) => x.total),
        through: v.through >= (v.from ?? 1),
        verdicts: q ? q.questions.filter((x) => x.verdict && x.verdict.state !== "waiting").length : 0,
        pays: (v.squares?.pays ?? []).filter((p) => p.winner || p.digits).length,
        tab: t ? t.over : "not on the list",
        row: r ? { over: r.over, settled: r.picks.filter((p) => p.outcome !== "waiting").length } : null,
      };
    }
    return out;
  };
  const told = (x) => x.over || x.through || x.verdicts > 0 || x.pays > 0 || x.tab === true || !!x.row?.over || (x.row?.settled ?? 0) > 0;
  let bad = 0;
  const say = (good, name, x) => {
    if (!good) bad++;
    console.log(`${good ? "ok  " : "FAIL"} ${name}${good ? "" : ` ${JSON.stringify(x)}`}`);
  };
  const place = (p, clock = null) => ok(a.call("POST", "/api/sports/places", { game: event, league: LEAGUE, place: p, clock }));
  const shown = (on) => a.call(on ? "POST" : "DELETE", "/api/sports/shown", { league: LEAGUE, event });
  await place(null);
  await shown(true);
  const live = await reads();
  for (const [k] of games) say(told(live[k]), `${k}: shown, it's over and told`, live[k]);
  await shown(false);
  const wall = Date.now();
  const at = wall - 330 * 60_000;
  await place({ wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, { mode: "synced", at, wall, running: true });
  const behind = await reads();
  for (const [k] of games) say(!told(behind[k]), `${k}: at the 2nd quarter on your clock, nothing told`, behind[k]);
  await shown(true);
  say(JSON.stringify(await reads()) === JSON.stringify(live), "shown: everything back");
  await shown(false);
  await place(null);
  say(Object.values(await reads()).every(told), "live again, scores showing: told");
  await shown(true);
  console.log(bad ? `${bad} FAILED` : "PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
