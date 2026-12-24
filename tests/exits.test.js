// An exit in words (src/lib/game/exits.ts; release 1.2, the user on Survivor 51's finale: "Devin, Eric, and Sharonda are never 'out'.
// They were final 3. Sharonda won."): reaching the end is a place, never Out, by the format's end-of-game exits; the bell's line names
// the winner and never sends a finalist home. On a finale built as finale-places.test.js builds one. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { exitTag, exitLine } = jiti("../src/lib/game/exits.ts");
const { outsOf } = jiti("../src/lib/game/episode-view.ts");
const S = require("../src/lib/game/state-logic.js");

const EPISODES = 14;
// Thirteen boots an episode, then a finale with a boot, two finalists and the winner (as Survivor 51's: Voted Out, Lost Final Tribal
// twice, Sole Survivor), all the format's own exits.
function season(finaleExits) {
  const methods = finaleExits ?? ["Voted Out", "Lost Final Tribal (Jury Vote)", "Lost Final Tribal (Jury Vote)", "Sole Survivor"];
  const before = 18 - methods.length;
  const data = {
    id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: EPISODES,
    players: ["ann", "bo"].map((key) => ({ key, name: key, color: "#000" })),
    castaways: Array.from({ length: 18 }, (_, i) => ({
      key: `k${i}`, name: `Castaway ${i}`, placement: i + 1,
      exitEpisode: i < before ? Math.min(i + 1, EPISODES - 1) : EPISODES,
      exitMethod: i < before ? "Voted Out" : methods[i - before],
    })),
  };
  return S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "classic-draft", EPISODES))));
}
const episode = (s, n) => s.episodes.find((e) => e.number === n);

test("the finale's tags: the boot Out, the finalists their place, the winner Won", () => {
  const s = season();
  const out = outsOf(s, episode(s, EPISODES));
  const tags = Object.fromEntries(out.map((c) => [c.name, exitTag(c)]));
  assert.deepEqual(tags["Castaway 14"], { word: "Out", tone: "out" });
  assert.equal(tags["Castaway 15"].tone, "final");
  assert.equal(tags["Castaway 16"].tone, "final");
  assert.match(tags["Castaway 16"].word, /^(2nd|3rd)$/);
  assert.deepEqual(tags["Castaway 17"], { word: "Won", tone: "won" });
  // The engine's own finish, carried on each face; a finalist isn't knocked out.
  assert.equal(out.find((c) => c.name === "Castaway 17").finish, "won");
  assert.equal(out.find((c) => c.name === "Castaway 15").knocked, false);
  assert.equal(out.find((c) => c.name === "Castaway 14").knocked, true);
});

test("a mid-season boot is Out", () => {
  const s = season();
  const [c] = outsOf(s, episode(s, 3));
  assert.deepEqual(exitTag(c), { word: "Out", tone: "out" });
});

test("a face from before finish was carried: knocked and place decide, as the episode page did", () => {
  assert.deepEqual(exitTag({ knocked: false, place: 1 }), { word: "Won", tone: "won" });
  assert.deepEqual(exitTag({ knocked: false, place: 2 }), { word: "2nd", tone: "final" });
  assert.deepEqual(exitTag({ knocked: true, place: 5 }), { word: "Out", tone: "out" });
  assert.deepEqual(exitTag({ knocked: false, place: null }), { word: "Finalist", tone: "final" });
});

test("the bell: the finale names its winner, a boot goes home, a finalist never does", () => {
  const s = season();
  assert.equal(exitLine(s, episode(s, EPISODES)), "Castaway 17 won");
  assert.equal(exitLine(s, episode(s, 3)), "Castaway 2 went home");
  // A final set with no winner in it yet: the finalists made it, nobody went home.
  const t = season(["Lost Final Tribal (Jury Vote)", "Lost Final Tribal (Jury Vote)"]);
  assert.equal(exitLine(t, episode(t, EPISODES)), "Castaway 16 and Castaway 17 made the final");
});

test("the bell: two who share it are both named", () => {
  const s = season(["Voted Out", "Lost Final Tribal (Jury Vote)", "Sole Survivor", "Sole Survivor"]);
  assert.equal(exitLine(s, episode(s, EPISODES)), "Castaway 16 and Castaway 17 won");
  const out = outsOf(s, episode(s, EPISODES));
  assert.deepEqual(out.filter((c) => exitTag(c).word === "Won").map((c) => c.name), ["Castaway 16", "Castaway 17"]);
  assert.deepEqual(exitTag(out.find((c) => c.name === "Castaway 15")), { word: "3rd", tone: "final" });
});

test("nobody wins a season that just ends: its people finished it, never knocked out or placed", () => {
  assert.deepEqual(exitTag({ knocked: false, place: null, finish: "end" }), { word: "Finished", tone: "final" });
});

test("nobody left: Nobody went home", () => {
  const s = season();
  assert.equal(exitLine(s, { ...episode(s, 3), events: [] }), "Nobody went home");
});

test("the finale's reveal: a finalist on your team is their place (final), never Out", () => {
  const { revealIn } = jiti("../src/lib/game/episode-view.ts");
  const s = season();
  const seen = [];
  for (const p of s.players) {
    const r = revealIn({ leagueId: "l-x", name: "x", gameType: "classic-draft", gameName: "x", yourRole: "member" }, s, p.id, EPISODES, (id) => `user-${id}`);
    for (const f of r?.game?.faces ?? []) if (f.place != null) seen.push([f.name, f.fate]);
  }
  const want = { "Castaway 14": "out", "Castaway 15": "final", "Castaway 16": "final", "Castaway 17": "won" };
  for (const [name, fate] of seen) assert.equal(fate, want[name], name);
  assert.ok(seen.some(([, f]) => f === "final"), `a finalist is on a team: ${JSON.stringify(seen)}`);
});
