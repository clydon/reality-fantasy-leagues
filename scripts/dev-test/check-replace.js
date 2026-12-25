// Dev-only test bank: somebody's out, pick someone new, in games that replace as you go (docs/design-round/replacements-build.md), through the app's own routes
// and pages as a made-up couch: what each of them is told and when, that a tap is saved and changes nothing that's been played, and what's refused. And where
// teams are one of a kind, that a friend who goes first is waited for, what's picked meanwhile is nobody else's to know, and it's told once when it's settled.
//
//   BASE=http://127.0.0.1:3158 AUTH_DATABASE_URL=<that server's database> node scripts/dev-test/check-replace.js [--api] [--only=one] [--keep] [--shots=<folder>] [--width=412]
//
// Needs a server on that database: `node scripts/dev-test/page-here.js --db=<database> --port=3158` is enough. Brings replace-fixture.js up itself (several times: before
// the next episode airs, after it, with swaps, with two places) and takes it down after unless --keep. --api: the routes alone, no browser. --only=one: only the
// one-of-a-kind game's. Prints each check; exits 1 if any fail.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open, tapStage } = require("./browser");
const F = require("./replace-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("Local databases only");
const W = Number(arg("width", "412"));
const SHOTS = arg("shots", "");
let failed = 0;
function check(label, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok || detail === undefined ? "" : `  (${typeof detail === "string" ? detail : JSON.stringify(detail)?.slice(0, 400)})`}`);
  if (!ok) failed++;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const c = F.slugId;
const people = (users) => Promise.all(users.map((u) => api({ user: `zt_rp${u}`, pass: F.PASSWORD })));
const NAMES = /Brady|Patt|Kilby|Kristin|Mike|Lewis|Jelly|Cristian|Maggie|Carter|Sharonda|Devin/;

async function main() {
  const pool = new Pool({ connectionString: url.href });
  /** What the app says, as one of them. */
  const says = (who, m, couch) => {
    const get = async (path) => (await who.call("GET", path)).body;
    return {
      turn: async (g) => (await get(`/api/seasons/${g.seasonId}/waivers?couch=${couch}`)).games?.find((x) => x.leagueId === g.leagueId)?.turn ?? null,
      list: (g, more = "") => who.call("GET", `/api/seasons/${g.seasonId}/replacements?league=${g.leagueId}&couch=${couch}${more}`),
      table: async (g) => Object.fromEntries((await get(`/api/seasons/${g.seasonId}/games?only=${g.leagueId}&couch=${couch}`)).games[0].table.map((r) => [r.name, r.total])),
      lineup: async (g) => (await get(`/api/seasons/${g.seasonId}/games?only=${g.leagueId}&couch=${couch}`)).games[0].lineup?.starters,
      moves: async () => (await get("/api/me/home")).moves.filter((x) => x.kind === "pickup"),
      pick: (g, body) => who.call("POST", `/api/leagues/${g.leagueId}/replace`, body),
      changes: async (g) => (await get(`/api/seasons/${g.seasonId}/changes?couch=${couch}`)).lines,
      undo: (g, batch) => who.call("POST", `/api/seasons/${g.seasonId}/changes/${batch}/undo?couch=${couch}`, {}),
      post: (path, body) => who.call("POST", path, body),
      bell: async () => ((await get("/api/me/notifications")).notes ?? []).filter((n) => /in for|stays on/.test(n.title)).map((n) => [n.title, n.body]),
    };
  };
  try {
    await oneOfAKind(pool, says);
    if (args.includes("--only=one")) {
      if (!args.includes("--api")) await turnPages(await F.up(pool, []));
      return;
    }
    // ---- live, the day before Episode 8 ----
    let m = await F.up(pool, []);
    const { live, own, couch } = m;
    const [sam, rose, mo, kim] = (await people(["sam", "rose", "mo", "kim"])).map((x) => says(x, m, couch));
    const was = await sam.table(live);
    let t = await sam.turn(live);
    check("live: whoever's watched it has a place to fill, by when, and who they'd get", t?.open && same(t.places.map((p) => [p.out.name, p.now]), [["Brady", null]]) && t.from === 8 && !!t.until && !t.watch && !!t.ifNot, t);
    check("everybody they could have, the most points first, none of theirs and nobody who's out", t.free.length > 6 && t.free.every((f, i, xs) => !i || xs[i - 1].points >= f.points) && !t.free.some((f) => ["Maggie", "Carter", "Patt", "Brady"].includes(f.name)), t.free.map((f) => f.name));
    check("Home asks for it, by name and with the time", (await sam.moves()).some((x) => x.text === "Replace Brady" && x.asYouGo && x.deadline), await sam.moves());
    check("somebody who hasn't watched it is told nothing: no turn, nothing due, an empty list", (await mo.turn(live)) === null && !(await mo.moves()).some((x) => x.leagueId === live.leagueId) && same((await mo.list(live)).body.list, []));
    let r = await mo.pick(live, { drop: c("Brady"), add: c("Lewis") });
    check("nor can they pick before they have, and the refusal says nothing of it", r.status === 409 && !/out|Brady|7/.test(r.body.error), r);
    r = await sam.pick(live, { drop: c("Brady"), add: c("Kilby") });
    t = await sam.turn(live);
    check("a tap is saved there and then, in the gap", r.status === 200 && same(t.places.map((p) => [p.out.name, p.now?.name, p.how]), [["Brady", "Kilby", "you"]]) && t.open, [r, t?.places]);
    check("whoever came in plays where the other one did", (await sam.lineup(live))?.[0] === c("Kilby"), await sam.lineup(live));
    check("and nothing's due any more", !(await sam.moves()).some((x) => x.leagueId === live.leagueId));
    await Promise.all([sam.pick(live, { drop: c("Brady"), add: c("Lewis") }), sam.pick(live, { drop: c("Brady"), add: c("Kristin") })]);
    t = await sam.turn(live);
    check("two taps at once are one move", t.places.length === 1 && ["Lewis", "Kristin"].includes(t.places[0].now?.name) && t.team.length === 4, t.places);
    r = await sam.pick(live, { drop: c("Brady"), add: null });
    check("taken back, the place is theirs to fill again", r.status === 200 && (await sam.turn(live)).places[0].now === null, r);
    for (const [why, body, re] of [["somebody who's out", { drop: c("Brady"), add: c("Alexis") }, /is out/], ["somebody of theirs already", { drop: c("Brady"), add: c("Maggie") }, /on this team already/], ["somebody still in, with no swaps", { drop: c("Carter"), add: c("Mike") }, /no swaps/], ["nobody's place", { drop: c("Patt"), add: c("Mike") }, /not on this team|aren’t on this team/]]) {
      r = await sam.pick(live, body);
      check(`refused: ${why}`, r.status === 409 && re.test(r.body.error), r);
    }
    await sam.pick(live, { drop: c("Brady"), add: c("Kilby") });

    // ---- a friend on the phone ----
    r = await rose.pick(live, { playerId: F.pid("Sam"), drop: c("Brady"), add: c("Mike") });
    check("nobody picks for somebody else but whoever runs it", r.status === 403, r);
    let l = (await sam.list(live)).body;
    check("whoever runs it sees who's still to pick, and who hasn't watched it yet", l.runs && same(l.list.filter((x) => !x.now).map((x) => [x.whose.name, x.unseen]).sort(), [["Kim", true], ["Kim", true], ["Mo", true], ["Rose", false]]), l.list.filter((x) => !x.now));
    check("nobody else is told", (await rose.list(live)).body.list.every((x) => x.now) && !(await rose.list(live)).body.runs);
    r = await rose.list(live, `&player=${F.pid("Sam")}`);
    check("nor can they ask for a friend's turn", r.status === 403, r);
    r = await sam.pick(live, { playerId: F.pid("Mo"), drop: c("Brady"), add: c("Mike") });
    check("nor is anybody picked for before they've watched it", r.status === 409 && /Mo hasn’t watched Episode 7 yet/.test(r.body.error), r);
    const forRose = (await sam.list(live, `&player=${F.pid("Rose")}`)).body.turn;
    check("a friend's turn, for whoever runs it", same(forRose?.places.map((p) => [p.out.name, p.now]), [["Patt", null]]) && !forRose.free.some((f) => f.name === "Lewis"), forRose?.places);
    r = await sam.pick(live, { playerId: F.pid("Rose"), drop: c("Patt"), add: c("Kristin") });
    await sam.pick(live, { playerId: F.pid("Rose"), drop: c("Patt"), add: c("Mike") });
    let line = (await rose.changes(live)).filter((x) => /for Rose/.test(x.text));
    check("picked for a friend is one line in Recent changes, however often it's changed, and names nobody", r.status === 200 && line.length === 1 && line[0].text === "Picked someone new for Rose" && !NAMES.test(JSON.stringify(line)), line);
    t = await rose.turn(live);
    check("she sees who picked, and it's still hers to change", t.places[0].now.name === "Mike" && t.places[0].how === "friend" && t.open, t.places);
    line = (await sam.changes(live)).find((x) => /for Rose/.test(x.text));
    r = await sam.undo(live, line.batch);
    check("Undo there gives her the place back", r.status === 200 && (await rose.turn(live)).places[0].now === null, r);
    await rose.pick(live, { drop: c("Patt"), add: c("Mike") });
    l = (await sam.list(live)).body.list.find((x) => x.whose.name === "Rose");
    check("the list: hers, how, and that it can still be changed or put back", l.now.name === "Mike" && l.how === "them" && l.change && l.undo, l);
    r = await sam.pick(live, { undo: l.id });
    check("put back from the list", r.status === 200 && (await rose.turn(live)).places[0].now === null, r);
    r = await sam.pick(live, { undo: l.id });
    check("once", r.status === 409 && /changed since/.test(r.body.error), r);
    check("nobody's points have moved, through all of it", same(await sam.table(live), was), [was, await sam.table(live)]);

    // ---- the results end on it ----
    r = (await kim.post(`/api/seasons/${live.seasonId}/reveal`, { episode: 7, couch })).body;
    check("the reveal brings the picks with it: nothing's asked again", same(r.picks?.map((p) => [p.game, p.turn.places.map((x) => x.out.name)]), [["Fantasy league", ["Brady", "Patt"]]]) && r.picks[0].turn.free.length > 5, r.picks);

    // ---- at your own pace, on a season that's finished ----
    t = await sam.turn(own);
    check("own pace: a place is there at their own episode, till they watch the next", t?.after === 5 && t.watch && t.until === null && t.places[0].out.name === "Brady" && !t.places[0].now, t && [t.after, t.watch, t.places]);
    check("everybody still in as far as they've seen, whatever comes of them", t.free.some((f) => f.name === "Lewis") && t.free.some((f) => f.name === "Kilby") && t.free.every((f) => f.weeks.length === 5), t.free.map((f) => f.name));
    const before = await sam.table(own);
    await sam.pick(own, { drop: c("Brady"), add: c("Kilby") });
    check("own pace: nothing anybody's scored moves", same(await sam.table(own), before), [before, await sam.table(own)]);
    check("the ones further back aren't told", same((await mo.list(own)).body.list, []) && (await mo.turn(own)) === null);
    r = await mo.post(`/api/seasons/${own.seasonId}/catchup`, { leagueIds: [own.leagueId], couch, episode: 5 });
    const night = r.body.night ?? r.body;
    check("own pace: the reveal ends on it too", same(night.picks?.map((p) => [p.turn.after, p.turn.places.map((x) => x.out.name)]), [[5, ["Brady"]]]), [r.status, night.picks]);
    const best = night.picks?.[0]?.turn.ifNot;
    await mo.post(`/api/seasons/${own.seasonId}/lock-in`, { episode: 6 });
    t = await mo.turn(own);
    check("started the next one without picking: whoever they were told is in, and it says the app did", t && !t.open && t.places[0].now?.id === best && t.places[0].how === "app", [best, t?.places]);

    // ---- Episode 8 has aired ----
    {
      m = await F.up(pool, ["--airs-in=-3"]);
      const [sam2, , mo2] = (await people(["sam", "rose", "mo"])).map((x) => says(x, m, m.couch));
      // (Before anything else has opened the game: Home's own read never does.)
      const asked = (await sam2.moves()).filter((x) => x.leagueId === m.live.leagueId && x.kind === "pickup");
      check("live, aired and not picked: Home's first look asks for nobody, since the app has them", !asked.length, asked);
      const then = await sam2.table(m.live);
      t = await sam2.turn(m.live);
      check("live, aired and not picked: the best one free is in, and it can still be changed till they watch", t?.open && t.watch && t.places[0].now?.name === t.free[0].name && t.places[0].how === "app", t && [t.open, t.watch, t.places]);
      r = await sam2.pick(m.live, { drop: c("Brady"), add: c("Kilby") });
      check("changed, late", r.status === 200 && (await sam2.turn(m.live)).places[0].now.name === "Kilby", r);
      await sam2.post(`/api/seasons/${m.live.seasonId}/lock-in`, { episode: 8 });
      r = await sam2.pick(m.live, { drop: c("Brady"), add: c("Mike") });
      check("said they've started watching: too late", r.status === 409 && /Too late/.test(r.body.error), r);
      check("nobody's points moved", same(await sam2.table(m.live), then));
      check("and somebody who's behind still isn't told", (await mo2.turn(m.live)) === null);
    }

    // ---- swaps, where a game has them ----
    m = await F.up(pool, ["--swaps"]);
    const [sam3] = (await people(["sam"])).map((x) => says(x, m, m.couch));
    t = await sam3.turn(m.live);
    check("swaps: said with how many are left", same(t.swaps && [t.swaps.left, t.swaps.of, t.swaps.every], [1, 1, 3]), t.swaps);
    r = await sam3.pick(m.live, { drop: c("Carter"), add: c("Mike") });
    t = await sam3.turn(m.live);
    check("one of theirs for somebody free, and it's used", r.status === 200 && t.swaps.left === 0 && t.places.some((p) => p.swap && p.out.name === "Carter" && p.now.name === "Mike"), [r, t.places, t.swaps]);
    r = await sam3.pick(m.live, { drop: c("Maggie"), add: c("Lewis") });
    check("no more till it comes round", r.status === 409 && /used your swaps/.test(r.body.error), r);

    if (!args.includes("--api")) {
      await turnPages(await F.up(pool, []));
      await pages(await F.up(pool, []));
      await swapPages(await F.up(pool, ["--swaps"]));
    }
  } finally {
    if (!args.includes("--keep")) await F.down(pool);
    await pool.end();
    console.log(failed ? `\n${failed} failed` : "\nAll good");
    process.exitCode = failed ? 1 : 0;
  }
}

/** One-of-a-kind teams, live: Rose and Mo have both lost somebody, and Rose goes first. */
async function oneOfAKind(pool, says) {
  const at = async (up) => {
    const m = await F.up(pool, up);
    return { one: m.one, people: (await people(["sam", "rose", "mo", "kim"])).map((x) => says(x, m, m.couch)) };
  };
  const names = (xs) => xs.map((x) => x?.name ?? null);
  let { one, people: [sam, rose, mo, kim] } = await at([]);
  let t = await mo.turn(one);
  check("one of a kind: the place to fill, and who goes before him", t?.open && same(t.places.map((p) => [p.out.name, p.now, p.asked, names(p.first)]), [["Rob", null, null, ["Rose"]]]) && !!t.knows && t.knows < t.until, t?.places);
  check("only whoever's nobody's to pick from", same(names(t.free).sort(), ["Kilby", "Linnea", "Mike", "Ori"]), names(t.free));
  let r = await rose.turn(one);
  check("whoever goes first has nobody to wait for", same(r?.places.map((p) => [p.out.name, names(p.first)]), [["Patt", []]]), r?.places);
  check("who each gets if they forget: the best one's hers, his is the best after that", t.ifNot && r.ifNot && t.ifNot !== r.ifNot && r.ifNot === r.free[0].id, [r.ifNot, t.ifNot]);
  check("somebody a night behind is told none of it", (await kim.turn(one)) === null && same((await kim.list(one)).body.list, []));
  const mike = await mo.pick(one, { drop: c("Rob"), add: c("Kilby") });
  t = await mo.turn(one);
  check("a tap is kept, and it isn't his yet: who he picked, and the best one left if she takes them", mike.status === 200 && t.places[0].asked?.name === "Kilby" && t.places[0].now === null && t.instead?.who.name !== "Kilby" && !t.instead.chosen, [mike, t.places, t.instead]);
  check("nothing's due of him any more", !(await mo.moves()).some((x) => x.leagueId === one.leagueId));
  const row = async () => (await pool.query("SELECT state, (SELECT count(*)::int FROM waiver_claims w WHERE w.league_id = l.id) AS kept FROM leagues l WHERE id = $1", [one.leagueId])).rows[0];
  let s = await row();
  check("the league says he's picked, never who", s.kept === 1 && same(s.state.midSeason.queue.in, { [F.pid("Mo")]: { out: [c("Rob")], swaps: 0 } }) && !JSON.stringify(s.state.midSeason).includes(c("Kilby")), s.state.midSeason);
  check("nor does anything Rose is told", !/asked":\{/.test(JSON.stringify(await rose.turn(one))) && !(await rose.list(one)).body.list.length);
  let l = (await sam.list(one)).body.list.map((x) => [x.whose.name, x.now, x.asked && x.asked.first?.name]);
  check("whoever runs it sees that he has, and who he's waiting for", same(l, [["Rose", null, null], ["Mo", null, "Rose"]]), l);
  r = await sam.pick(one, { playerId: F.pid("Mo"), drop: c("Rob"), add: c("Mike") });
  check("and can't pick over him", r.status === 409 && /Mo has picked already/.test(r.body.error), r);
  t = (await sam.list(one, `&player=${F.pid("Mo")}`)).body.turn;
  check("nor read who it was", !t?.places.length && !JSON.stringify(t ?? {}).includes('"asked":{'), t?.places);
  await mo.pick(one, { drop: c("Rob"), add: null });
  check("taken back, it's his to fill again, and due", (await mo.turn(one)).places[0].asked === null && (await mo.moves()).some((x) => x.leagueId === one.leagueId) && (await row()).kept === 0);
  await Promise.all([mo.pick(one, { drop: c("Rob"), add: c("Linnea") }), mo.pick(one, { drop: c("Rob"), add: c("Kilby") })]);
  s = await row();
  check("two taps at once are one pick", s.kept === 1 && (await mo.turn(one)).places.length === 1);
  await mo.pick(one, { drop: c("Rob"), add: c("Kilby"), ifNot: c("Ori") });
  t = await mo.turn(one);
  check("who he'd have instead, said", t.places[0].asked.name === "Kilby" && t.instead.who.name === "Ori" && t.instead.chosen, [t.places, t.instead]);
  r = await rose.pick(one, { drop: c("Patt"), add: c("Kilby") });
  check("whoever goes first has them there and then", r.status === 200 && (await rose.turn(one)).places[0].now?.name === "Kilby", r);
  t = await mo.turn(one);
  check("and he's settled in the same breath: who he'd have instead, and why", t.places[0].now?.name === "Ori" && same(t.places[0].beat, { who: "Kilby", by: "Rose" }) && (await row()).kept === 0, t.places);
  await new Promise((ok) => setTimeout(ok, 1500));
  check("told once, and only him", same((await mo.bell()).map((x) => x[0]), ["Ori’s in for Rob"]) && /^Rose picked Kilby first/.test((await mo.bell())[0]?.[1] ?? "") && !(await rose.bell()).length && !(await sam.bell()).length, [await mo.bell(), await rose.bell()]);
  l = (await rose.list(one)).body.list;
  check("the list says who wanted whom", same(names(l.find((x) => x.whose.name === "Rose").wanted), ["Mo"]) && same(l.find((x) => x.whose.name === "Mo").beat, { who: "Kilby", by: "Rose" }), l);
  r = await mo.pick(one, { drop: c("Rob"), add: c("Kilby") });
  check("somebody of hers can't be his", r.status === 409 && /Rose just picked Kilby/.test(r.body.error), r);
  r = await mo.pick(one, { drop: c("Rob"), add: c("Linnea") });
  check("but anybody still free can, at once", r.status === 200 && (await mo.turn(one)).places[0].now?.name === "Linnea", r);
  await rose.pick(one, { drop: c("Patt"), add: null });
  check("given back, they're free again, and she's first again", (await mo.turn(one)).free.some((f) => f.name === "Kilby") && same(names((await rose.turn(one)).places[0].first), []));

  // Two of his out, so he's the one behind: his first, then hers, then his second.
  ({ one, people: [sam, rose, mo] } = await at(["--two"]));
  t = await mo.turn(one);
  check("two places: everybody's first goes before anybody's second", same(t.places.map((p) => [p.out.name, names(p.first)]), [["Rob", []], ["Devin", ["Rose"]]]), t.places);
  await mo.pick(one, { drop: c("Rob"), add: c("Kilby") });
  await mo.pick(one, { drop: c("Devin"), add: c("Ori"), ifNot: c("Mike") });
  t = await mo.turn(one);
  check("so the first is his at once, and the second waits for her", same(t.places.map((p) => [p.out.name, p.now?.name ?? null, p.asked?.name ?? null]), [["Rob", "Kilby", null], ["Devin", null, "Ori"]]) && t.instead?.who.name === "Mike", [t.places, t.instead]);
  await rose.pick(one, { drop: c("Patt"), add: c("Ori") });
  t = await mo.turn(one);
  check("and is settled as she picks", same(names(t.places.map((p) => p.now)), ["Kilby", "Mike"]), t.places.map((p) => [p.out.name, p.now?.name]));

  // A day before the next one: whoever goes first has had their chance.
  ({ one, people: [sam, rose, mo] } = await at(["--airs-in=20"]));
  t = await mo.turn(one);
  check("the day before, nobody waits any more", same(names(t.places[0].first), []) && t.knows === null, [t.places, t.knows]);
  await mo.pick(one, { drop: c("Rob"), add: c("Kilby") });
  check("so it's his at once", (await mo.turn(one)).places[0].now?.name === "Kilby");
  ({ one, people: [sam, rose, mo] } = await at(["--airs-in=-2"]));
  const [a, b] = [await rose.turn(one), await mo.turn(one)];
  check("nobody picked, and the next one's on: the best one's hers, the next his, and it says the app did", a.places[0].now && b.places[0].now && a.places[0].now.id !== b.places[0].now.id && a.places[0].how === "app" && b.places[0].how === "app" && a.places[0].now.points >= b.places[0].now.points, [a.places, b.places]);
  check("and nobody had a push for it", !(await rose.bell()).length && !(await mo.bell()).length);

  // A swap goes after everybody's empty places.
  ({ one, people: [sam, rose, mo] } = await at(["--swaps"]));
  t = await sam.turn(one);
  check("a swap goes after whoever needs somebody", same(names(t.swaps.first).sort(), ["Mo", "Rose"]), t.swaps);
  await sam.pick(one, { drop: c("Carter"), add: c("Kilby") });
  t = await sam.turn(one);
  check("so it's kept, and who'd stay", t.places[0].swap && t.places[0].asked?.name === "Kilby" && t.places[0].out.name === "Carter" && t.swaps.left === 0, t.places);
  await rose.pick(one, { drop: c("Patt"), add: c("Kilby") });
  await mo.pick(one, { drop: c("Rob"), add: c("Ori") });
  t = await sam.turn(one);
  check("somebody had them first: he stays, and it says why", !t.places.length && same(t.stayed.map((x) => [x.out.name, x.beat]), [["Carter", { who: "Kilby", by: "Rose" }]]) && t.team.some((f) => f.name === "Carter") && t.swaps.left === 1, [t.places, t.stayed]);
  await new Promise((ok) => setTimeout(ok, 1500));
  check("told once", same((await sam.bell()).map((x) => x[0]), ["Carter stays on your team"]), await sam.bell());
}

/** The same through the screens: two faces with a word each where the place was, the second one changed, and what he's told. */
async function turnPages(m) {
  const S = `/show/${m.one.seasonId}`, G = `${S}/game/${m.one.leagueId}`;
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const as = async (user) => {
    const b = await open({ user, pass: F.PASSWORD, width: W, height: 760, motion: "reduce" });
    const p = b.page;
    return {
      b, p,
      go: async (h) => {
        await p.goto(new URL(h, process.env.BASE || "http://localhost:3000").href, { waitUntil: "load", timeout: 60000 });
        await b.quiet().catch(() => {});
      },
      shot: async (n) => SHOTS && (await p.waitForTimeout(500), p.screenshot({ path: path.join(SHOTS, `${W}-one-${n}.png`) })),
      text: async (sel) => (await p.locator(sel).first().innerText().catch(() => "(none)")).replace(/\s+/g, " "),
      seen: (sel, ms = 15000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false),
    };
  };
  const SHEET = "[role=dialog]:has([data-pick-someone])";
  const mo = await as("zt_rpmo"), rose = await as("zt_rprose");
  await mo.go(G);
  await mo.p.click('[data-turn="open"] [data-replace]');
  check("before he picks, nothing's said of anybody going first", (await mo.seen("[data-pick-someone]")) && !/Rose/.test(await mo.text(SHEET)) && !(await mo.p.locator(`${SHEET} [data-goes-first]`).count()), await mo.text(SHEET));
  await mo.p.click('[data-pick-someone] [data-pick="Kilby"]');
  check("picked, and not his yet: two faces, a word each, and hers on the corner", (await mo.seen('[data-pick-someone="waits"]')) && /YOU PICKED KILBY FOR ROB/i.test(await mo.text(SHEET)) && /Your pick/.test(await mo.text('[data-half="pick"]')) && /If not/.test(await mo.text('[data-half="if-not"]')) && (await mo.p.locator('[data-half="pick"] [data-goes-first="Rose"]').count()) === 1, await mo.text(SHEET));
  check("and by when he'll know", /You’ll know by \w+/.test(await mo.text("[data-knows]")), await mo.text("[data-knows]"));
  await mo.shot("waits");
  await mo.p.click('[data-half="if-not"]');
  check("a tap on the second makes the faces his choice for that one, and never the one he's picked", /IF NOT KILBY/i.test(await mo.text(SHEET)) && !(await mo.p.locator('[data-free] [data-pick="Kilby"]').count()));
  await mo.p.click('[data-free] [data-pick="Linnea"]');
  check("one tap, and it's changed", /Linnea/.test(await mo.text('[data-half="if-not"]')) && /Kilby/.test(await mo.text('[data-half="pick"]')), await mo.text(SHEET));
  await mo.shot("if-not");
  await mo.p.click('[data-half="pick"]');
  check("and back", (await mo.p.locator('[data-free] [data-pick="Kilby"][aria-pressed="true"]').count()) === 1);
  await mo.p.click("[data-pick-done]");
  check("the game's page says who he's picked and by when he'll know", (await mo.seen('[data-turn="waits"]')) && /You picked Kilby for Rob You’ll know by/.test(await mo.text("[data-turn]")), await mo.text("[data-turn]"));
  await mo.shot("game-waits");
  await mo.go(`${S}/games`);
  check("and the Games tab asks nothing more of him", !/Replace/.test(await mo.text("[data-strip]")), await mo.text("[data-strip]"));
  await rose.go(G);
  await rose.p.click('[data-turn="open"] [data-replace]');
  await rose.seen("[data-pick-someone]");
  check("Rose isn't told he's waiting", !/Mo\b/.test(await rose.text(SHEET)), await rose.text(SHEET));
  await rose.p.click('[data-pick-someone] [data-pick="Kilby"]');
  check("hers there and then", (await rose.seen('[data-pick-someone="in"]')) && /KILBY’S IN FOR PATT/i.test(await rose.text(SHEET)), await rose.text(SHEET));
  await rose.p.click("[data-pick-done]");
  await rose.p.waitForTimeout(1200);
  await mo.go(G);
  check("he's told who came in, and why", (await mo.seen('[data-turn="in"]')) && /Linnea’s in for Rob Rose picked Kilby first/.test(await mo.text("[data-turn]")), await mo.text("[data-turn]"));
  await mo.shot("game-told");
  await mo.go(`${G}?page=replacements`);
  await mo.p.click('[data-came-in="Mo"] [data-came-in-open]');
  check("and it's in the list", /Rose picked first Kilby/.test(await mo.text('[data-came-in="Mo"]')), await mo.text('[data-came-in="Mo"]'));
  await mo.shot("list");
  for (const [n, x] of [["Mo", mo], ["Rose", rose]]) {
    check(`${n}'s pages broke nothing`, !x.b.errors.length, x.b.errors.slice(0, 3));
    await x.b.close();
  }
}

/** The same through the screens: the reveal's last slide, the game's page, a friend's, on a phone. */
async function pages(m) {
  const S = `/show/${m.live.seasonId}`;
  const G = `${S}/game/${m.live.leagueId}`;
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const as = async (user) => {
    const b = await open({ user, pass: F.PASSWORD, width: W, height: 760, motion: "reduce" });
    const p = b.page;
    return {
      b, p,
      go: async (h) => {
        await p.goto(new URL(h, process.env.BASE || "http://localhost:3000").href, { waitUntil: "load", timeout: 60000 });
        await b.quiet().catch(() => {});
      },
      shot: async (n) => SHOTS && (await p.waitForTimeout(500), p.screenshot({ path: path.join(SHOTS, `${W}-${n}.png`) })),
      text: async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, " "),
      seen: (sel, ms = 15000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false),
    };
  };
  const mo = await as("zt_rpmo");
  await mo.go(`${S}/tonight?page=reveal&ep=7`);
  await mo.p.getByText("Yes, show me").click();
  let at = null;
  for (let i = 0; i < 14 && !at?.startsWith("pick-"); i++) {
    await mo.p.waitForTimeout(450);
    at = await mo.p.evaluate(() => document.querySelector("[data-beat]")?.getAttribute("data-beat"));
    if (at && !at.startsWith("pick-")) await tapStage(mo.p.locator("[data-stage]"));
  }
  check("the results end on the pick", at === `pick-${m.live.leagueId}`, at);
  check("the news, then what to do about it", /BRADY’S OUT\. PICK SOMEONE NEW/i.test(await mo.text("[data-pick-beat]")), await mo.text("[data-pick-beat]"));
  await mo.shot("reveal");
  await mo.p.locator("[data-stage]").click({ position: { x: 200, y: 12 } });
  check("a tap beside the faces goes nowhere", await mo.p.evaluate(() => document.querySelector("[data-beat]")?.getAttribute("data-beat")).then((x) => x?.startsWith("pick-")));
  await mo.p.click('[data-pick-beat] [data-pick="Lewis"]');
  check("one tap and they're in, on the slide", /LEWIS’S IN FOR BRADY/i.test(await mo.text("[data-pick-beat]")), await mo.text("[data-pick-beat]"));
  await mo.shot("reveal-in");
  await mo.p.click("[data-pick-done]");
  check("then the reveal's own end, with your team as it is now", (await mo.seen("[data-reveal-back]")) && !(await mo.p.locator("[data-reveal-move]").count()));
  await mo.shot("reveal-end");
  await mo.p.click("[data-reveal-back]");
  await mo.b.quiet().catch(() => {});

  const sam = await as("zt_rpsam");
  await sam.go(`${S}/games`);
  check("the Games tab's one yellow is the replacement", /Replace Brady/.test(await sam.text("[data-strip]")), await sam.text("[data-strip]").catch(() => "none"));
  check("with who's out struck through beside it", (await sam.p.locator("[data-todo-out] > *").count()) === 1);
  await sam.shot("games");
  await sam.p.locator("[data-strip] button, button[data-strip], [data-strip]").getByText("Replace Brady").click();
  check("it opens the faces where you are", await sam.seen("[data-pick-someone]"));
  await sam.p.keyboard.press("Escape");
  await sam.go(G);
  check("the game's page: the gap in your team, and one yellow", (await sam.seen('[data-turn="open"] [data-replace]')) && /Replace Brady/.test(await sam.text('[data-turn="open"]')));
  await sam.shot("game");
  await sam.p.click('[data-turn="open"] [data-replace]');
  await sam.seen("[data-pick-someone]");
  await sam.shot("pick");
  await sam.p.click("[data-compare]");
  check("Compare, one tap further", (await sam.seen("[data-compare-row]")) && (await sam.p.locator("[data-compare-row]").count()) > 6);
  await sam.shot("compare");
  await sam.p.locator('[data-compare-pick="Kilby"]').click();
  await sam.seen('[data-pick-someone="in"]');
  await sam.shot("pick-in");
  await sam.p.click("[data-pick-done]");
  check("done: who's in for whom, and Change", (await sam.seen('[data-turn="in"] [data-turn-change]')) && /Kilby’s in for Brady/.test(await sam.text('[data-turn="in"]')), await sam.text("[data-turn]").catch(() => "none"));
  await sam.shot("game-in");
  await sam.p.click("[data-replacements-door]");
  await sam.seen("[data-who-came-in]");
  await sam.shot("list");
  await sam.p.click('[data-pick-for="Rose"]');
  check("a friend's, by name", (await sam.seen("[data-pick-someone]")) && /PATT’S OUT\. PICK FOR ROSE/i.test(await sam.text("[role=dialog]:has([data-pick-someone])")));
  await sam.shot("for-rose");
  await sam.p.locator("[data-pick-someone] [data-pick]").first().click();
  await sam.p.click("[data-pick-done]");
  await sam.p.locator('[data-came-in="Rose"] [data-came-in-open]').click();
  check("her row says who picked", /You picked for Rose/.test(await sam.text('[data-came-in="Rose"]')), await sam.text('[data-came-in="Rose"]'));
  await sam.shot("list-open");
  await sam.p.locator('[data-came-in="Rose"] [data-undo]').click();
  check("Undo asks first, and says what it does", /Nobody’s points change/.test(await sam.text("[data-undo-asks]")));
  await sam.p.click("[data-undo-yes]");
  check("and she's to pick again", await sam.seen('[data-came-in="Rose"][data-open-place="open"]'));
  await sam.go(`${S}/waivers?game=${m.live.leagueId}`);
  check("an old link to its waivers goes to the game", await sam.p.waitForURL((u) => u.pathname === G, { timeout: 15000 }).then(() => true, () => false), sam.p.url());
  for (const [n, x] of [["Mo", mo], ["Sam", sam]]) {
    check(`${n}'s pages broke nothing`, !x.b.errors.length, x.b.errors.slice(0, 3));
    await x.b.close();
  }
}

/** Where a game has swaps: the line under the strip and the game's own row both ask who goes, then who comes in. */
async function swapPages(m) {
  const S = `/show/${m.live.seasonId}`;
  const b = await open({ user: "zt_rpsam", pass: F.PASSWORD, width: W, height: 760, motion: "reduce" });
  const p = b.page;
  const seen = (sel, ms = 15000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
  const text = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, " ");
  const shot = async (n) => SHOTS && (await p.waitForTimeout(500), p.screenshot({ path: path.join(SHOTS, `${W}-${n}.png`) }));
  const go = async (h) => {
    await p.goto(new URL(h, process.env.BASE || "http://localhost:3000").href, { waitUntil: "load", timeout: 60000 });
    await b.quiet().catch(() => {});
  };
  await go(`${S}/game/${m.live.leagueId}`);
  check("a swap has its own row on the game's page", (await seen("[data-swap-door]")) && /Swap for somebody free 1 left/.test(await text("[data-swap-door]")), await text("[data-swap-door]").catch(() => "none"));
  await p.click("[data-swap-door]");
  check("it asks who goes first", (await seen("[data-who-goes]")) && /SWAP SOMEBODY FOR SOMEBODY FREE/i.test(await text("[role=dialog]:has([data-who-goes])")));
  await shot("swap-goes");
  await p.click('[data-who-goes] [data-pick="Carter"]');
  check("then who comes in", (await seen('[data-pick-someone="open"]')) && /SWAP CARTER/i.test(await text("[role=dialog]:has([data-pick-someone])")));
  await p.click('[data-pick-someone] [data-pick="Mike"]');
  check("one tap and it's done", (await seen('[data-pick-someone="in"]')) && /MIKE’S IN FOR CARTER/i.test(await text("[role=dialog]:has([data-pick-someone])")));
  await shot("swap-in");
  await p.click("[data-pick-done]");
  check("and there are none left", await p.waitForSelector("[data-swap-door]", { state: "detached", timeout: 15000 }).then(() => true, () => false));
  check("the swap's pages broke nothing", !b.errors.length, b.errors.slice(0, 3));
  await b.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
