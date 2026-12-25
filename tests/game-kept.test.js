// What a change of a game's settings takes from people with it, and that all of it comes back (src/lib/server/game-kept.ts, waivers.js weekOf and settleWeek): fewer play, and a lineup loses its
// last ones; nobody's replaced, and the week that's on shuts on what's been asked for in it. Undone, or tapped back in the same sheet, it's as it was; whatever somebody did since is theirs. And a
// sport's waivers are never put to a time that's gone by, which would run them there and then (game-set.ts hoursNow). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { stands, settle, settingsBack } = jiti("../src/lib/server/game-kept.ts");
const { settingsDiff } = jiti("../src/lib/server/change-log.ts");
const { applySettings, applyOut, hoursNow } = jiti("../src/lib/server/game-set.ts");
const { syncWaivers } = require("../src/lib/server/waivers.js");
const W = S.WaiverLogic;

const DAY = 864e5;
const teams = { ann: ["a", "b", "c", "d", "e"], bo: ["f", "g", "h", "i", "j"], max: ["a", "f", "k", "l", "m"] };
/** A lineup game with a computer player in it, three of five play, Episode 3's results in and its own person gone: a week's on, to replace them before Episode 4. */
function league(more = {}) {
  const s = S.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, showFormat: "survivor", startEpisode: 1, ownershipMode: "shared", replaceRule: "always", waiverWindows: { schedule: "manual", every: 3, swaps: 0 }, ...more },
    players: Object.keys(teams).map((id) => ({ id, name: id, color: "#111", ...(id === "max" ? { automated: true, botLevel: "normal" } : {}) })),
    castaways: "abcdefghijklmnop".split("").map((id) => ({ id, name: id.toUpperCase(), ownerIds: Object.keys(teams).filter((p) => teams[p].includes(id)), status: "active" })),
    draftLog: Object.entries(teams).flatMap(([playerId, xs]) => xs.map((castawayId, i) => ({ n: i + 1, playerId, castawayId }))),
    episodes: [1, 2, 3, 4].map((number) => ({ id: `ep${number}`, number, events: [], lineups: {}, scoringEvents: [], airsAt: new Date(Date.now() + (number - 4) * 7 * DAY + 3 * DAY).toISOString() })),
  });
  s.draftPicksMade = 15;
  s.draftForceStarted = true;
  S.addElimination(s, "ep1", "n", "Voted Out");
  S.addElimination(s, "ep2", "o", "Voted Out");
  S.addElimination(s, "ep3", "e", "Voted Out");
  for (const [pid, xs] of Object.entries(teams)) s.episodes[3].lineups[pid] = xs.slice(0, 3);
  W.mirrorLegacy(s);
  return s;
}
/** The claims' own table, and only what waivers.js asks of it. */
function table(rows = []) {
  return {
    rows,
    query: async (sql, [league, period, third, ...rest]) => {
      const at = (r) => r.league_id === league && r.period_id === period;
      if (/^\s*SELECT/.test(sql)) return { rows: rows.filter(at).map((r) => ({ ...r })) };
      if (/^\s*DELETE/.test(sql)) {
        const gone = /LIKE/.test(sql) ? (r) => r.league_id === league && r.period_id.endsWith(period) : at;
        for (let i = rows.length; i--; ) if (gone(rows[i])) rows.splice(i, 1);
        return { rows: [] };
      }
      if (/^\s*UPDATE/.test(sql)) return rows.filter(at).forEach((r) => (r.period_id = third)), { rows: [] };
      if (/INSERT[\s\S]*SELECT/.test(sql)) return rows.push(...rows.filter(at).map((r) => ({ ...r, period_id: third }))), { rows: [] };
      throw new Error(`not asked before: ${sql} ${rest}`);
    },
  };
}
const claim = (period, player) => ({ league_id: "L", period_id: period, player_id: player, pairs: [{ addId: "p", dropId: "e" }], pickup_ids: ["p"], drop_id: null, add_ids: [], updated_by: "u", updated_at: 1 });
const setWith = { seasonId: "S", schedule: undefined, phases: [] };
const copy = (x) => JSON.parse(JSON.stringify(x));
/** One send of a sheet: what its `last` one did is taken back, some change is made, and then what the server does after every write (withLeagueLock). What puts it back; null: it's as it was. */
async function send(s, db, last, change) {
  if (last) await settingsBack(db, "L", s, last);
  const [stood, before] = [stands(s), copy(s.settings)];
  await change();
  const kept = await settle(db, "L", s, stood);
  await syncWaivers(db, "L", s);
  const d = settingsDiff(before, s.settings);
  return d && { ...d, kept };
}
const undo = async (s, db, change) => (await settingsBack(db, "L", s, change), await syncWaivers(db, "L", s));
const play = (s, n) => applySettings(s, { activeSlots: n }, setWith);
const next = (s) => s.episodes.find((e) => e.id === "ep4").lineups;

test("fewer play: everybody's lineup keeps its first ones, and an Undo has it whole again", async () => {
  const s = league();
  const lineups = copy(next(s));
  const it = await send(s, table(), null, () => play(s, 1));
  assert.deepEqual(next(s), { ann: ["a"], bo: ["f"], max: ["a"] });
  // The computer player sets its own again, as it does after a write; somebody else changes their mind.
  next(s).max = ["k"];
  next(s).bo = ["g"];
  await undo(s, table(), it);
  assert.equal(S.ActiveRosterLogic.activeSlots(s), 3);
  assert.deepEqual(next(s), { ann: lineups.ann, bo: ["g"], max: lineups.max }, "what's been set since is theirs");
});

test("three, two, three, in one sheet: nobody's lineup has moved, and there's nothing to undo", async () => {
  const s = league();
  const before = copy(s);
  const db = table();
  const it = await send(s, db, null, () => play(s, 2));
  assert.equal(next(s).ann.length, 2);
  assert.equal(await send(s, db, it, () => play(s, 3)), null);
  assert.deepEqual(next(s), before.episodes[3].lineups);
  // Down again, further: what's kept is how it was when the sheet was opened.
  const two = await send(s, db, null, () => play(s, 2));
  const one = await send(s, db, two, () => play(s, 1));
  assert.deepEqual(one.kept.lineups.find((x) => x.playerId === "ann"), { episodeId: "ep4", playerId: "ann", before: ["a", "b", "c"], after: ["a"] });
});

test("more play, and some have set that many: an Undo leaves nobody playing more than play", async () => {
  const s = league();
  const it = await send(s, table(), null, () => play(s, 5));
  next(s).ann = ["a", "b", "c", "d", "e"];
  await undo(s, table(), it);
  assert.deepEqual(next(s).ann, ["a", "b", "c"]);
});

test("it starts later, and it's put back: the one it was to start at has nobody's lineup from that day waiting in it", async () => {
  const season = { release: "weekly", dropAt: null, airTz: "America/New_York", episodeCount: 13, episodes: Array.from({ length: 13 }, (_, i) => ({ number: i + 1, title: null, airAt: new Date(Date.now() + (i - 2.5) * 7 * DAY).toISOString(), runtimeMinutes: 60 })) };
  const from = (s, n) => applySettings(s, { startEpisode: n }, { ...setWith, schedule: season });
  const later = (s) => s.episodes.filter((e) => e.number > 4).map((e) => e.lineups);
  for (const back of ["undone", "tapped back in the same sheet", "moved back another day"]) {
    const s = league({ startEpisode: 4 });
    const was = copy(next(s));
    const it = await send(s, table(), null, () => from(s, 6));
    assert.deepEqual(later(s).map((l) => l.ann), [was.ann, was.ann], "carried into the ones made on the way there");
    // Bo sets his for the one it's to start at.
    s.episodes.find((e) => e.number === 6).lineups.bo = ["g", "h", "i"];
    if (back === "undone") await undo(s, table(), it);
    else if (back.startsWith("tapped")) await send(s, table(), it, () => from(s, 4));
    else await send(s, table(), null, () => from(s, 4));
    assert.equal(S.startEpisode(s), 4);
    assert.deepEqual(next(s), was, `${back}: Episode 4's are as they were`);
    assert.deepEqual(later(s), [{ bo: ["g", "h", "i"] }], `${back}: his is his, and nobody else has one`);
    // So whoever changes theirs now finds it in the next.
    next(s).ann = ["c", "d", "b"];
    assert.deepEqual(S.ActiveRosterLogic.lineupFor(s, s.episodes.at(-1).id, "ann"), ["c", "d", "b"], back);
  }
});

test("nobody's replaced: the week shuts, and put back it's all there, with what everybody had asked for", async () => {
  const s = league();
  const db = table();
  await syncWaivers(db, "L", s);
  const week = W.current(s);
  assert.equal(week.phase, "open");
  week.claimsIn = ["ann"];
  db.rows.push(claim(week.id, "ann"));
  const [was, before, rows] = [copy(s.settings), copy(s.midSeason.waivers.periods), copy(db.rows)];
  const off = () => applyOut(s, "none", null, [], undefined);
  const it = await send(s, db, null, off);
  assert.equal(W.current(s), null, "it's shut");
  assert.deepEqual(db.rows.map((r) => r.period_id), [`${week.id}~kept`], "kept where only waivers.js reads it");
  assert.ok(it.kept.week && !JSON.stringify(it).includes("addId"), "and nothing of what anybody asked for is in the change");

  // Tapped back in the same sheet.
  assert.equal(await send(s, db, it, () => {}), null);
  assert.deepEqual([copy(s.midSeason.waivers.periods), copy(db.rows)], [before, rows]);
  // Or undone, later.
  await undo(s, db, await send(s, db, null, off));
  assert.deepEqual([copy(s.midSeason.waivers.periods), copy(db.rows), copy(s.settings)], [before, rows, was]);
});

test("a week that only opened with the change never was, once the change is taken back", async () => {
  const s = league({ replaceRule: "never" });
  const db = table();
  await syncWaivers(db, "L", s);
  assert.equal(W.current(s), null);
  const on = () => applyOut(s, "always", null, [], undefined);
  const it = await send(s, db, null, on);
  assert.equal(W.current(s).phase, "open", "whoever's owed somebody can choose there and then");
  db.rows.push(claim(W.current(s).id, "ann"));
  await undo(s, db, it);
  assert.deepEqual([W.periods(s), db.rows], [[], []]);
  // So it opens again if they think again: a shut one would have stood in its way till the next episode.
  await send(s, db, null, on);
  assert.equal(W.current(s)?.phase, "open");
});

test("a sport's waivers close no earlier than there's time for, while a week of them is open", () => {
  const s = league();
  const week = (hours) => {
    s.midSeason.waivers = { periods: [{ id: "w", episode: 3, openedAt: new Date(Date.now() - 4 * DAY).toISOString(), phase: "open", window: true, swaps: 2, claimsIn: [], run: null, autoFills: [] }] };
    s.episodes[3].airsAt = new Date(Date.now() + hours * 36e5).toISOString();
    return hoursNow(s);
  };
  assert.equal(W.processHours(s), 24);
  assert.deepEqual(week(72), [12, 24, 48], "three days off: any of them");
  assert.deepEqual(week(30), [12, 24], "two days before has gone by: it would run them now");
  assert.deepEqual(week(20), [12, 24], "the one it's on is always there");
  W.current(s).phase = "processed";
  assert.equal(hoursNow(s), null, "once they've run it's the next week's");
});
