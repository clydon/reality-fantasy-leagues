// A cast pasted from an AI (docs/PLAN-cast-import-prompt.md): formats/cast-prompt.js's prompt and parser, and what a parsed cast does in a
// game (StateLogic.applyCastImport, then applyCastRoles). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/formats/cast-prompt.js");
const Formats = require("../src/lib/game/formats/index.js");
const StateLogic = require("../src/lib/game/state-logic.js");

const survivor = Formats.formatFor("survivor");
const traitors = Formats.formatFor("traitors");
const generic = Formats.formatFor("generic");

const league = (showFormat) => {
  const s = StateLogic.defaultState();
  s.settings.showFormat = showFormat;
  return s;
};

// People, photos and groups first, then roles, which match by name.
const rolesOf = (parsed, format) => ({ castaways: format.roles ? parsed.castaways.filter((c) => c.name && format.roles.values.includes(c.startingRole)).map((c) => ({ name: c.name, role: c.startingRole })) : [] });
function apply(state, answer, format) {
  const parsed = C.parseCastImport(answer, format);
  const rows = parsed.castaways.filter((c) => c.name && !(c.problems || []).length);
  const added = StateLogic.applyCastImport(state, {
    tribes: [...new Set(rows.map((c) => c.startingGroup).filter(Boolean))].map((name) => ({ name })),
    castaways: rows.map((c) => ({ name: c.name, photoUrl: c.photoUrl || "", tribeName: c.startingGroup || null, props: c.props || {}, bio: c.bio || null })),
  });
  const roles = StateLogic.applyCastRoles(state, rolesOf(parsed, format));
  return { parsed, added, roles };
}

test("prompt: groups only for a show with groups, roles only for a show with roles, neither for generic", () => {
  const s = C.buildCastPrompt(survivor, { seasonName: "Season 50", showName: "Survivor" });
  assert.match(s, /Season 50 of "Survivor"/);
  assert.match(s, /startingGroup/);
  assert.match(s, /starting tribe/);
  assert.doesNotMatch(s, /startingRole/);

  const t = C.buildCastPrompt(traitors, { seasonName: "Season 4" });
  assert.match(t, /startingRole/);
  assert.match(t, /Only give "Traitor" or "Recruited Traitor".*everyone else is "Faithful"/);
  assert.doesNotMatch(t, /startingGroup/);

  const g = C.buildCastPrompt(generic, {});
  assert.doesNotMatch(g, /startingGroup|startingRole/);
  assert.match(g, /photoUrl/);
});

test("prompt: the names come from the wiki's page for this season, and the photos may be left to the listings", () => {
  const s = C.buildCastPrompt(generic, { seasonName: "season 13", showName: "Below Deck", year: 2026 });
  assert.match(s, /Wikipedia article for this season of "Below Deck"/);
  assert.match(s, /nobody from an earlier season/);
  assert.match(s, /all from ONE page of this season's official cast photos/);
  assert.match(s, /"meet the cast" page for season 13/);
  assert.match(s, /Never a photo from an earlier season/);
  assert.match(s, /premiered in 2026/);
});

test("parse: chatter around the JSON is fine; garbage is a clear error", () => {
  const p = C.parseCastImport('Here you go:\n```json\n{"castaways":[{"name":"A","photoUrl":""}],"sources":["x"]}\n```', generic);
  assert.equal(p.castaways[0].name, "A");
  assert.deepEqual(p.sources, ["x"]);
  assert.throws(() => C.parseCastImport("no json here", generic), /no JSON object/);
  assert.throws(() => C.parseCastImport("{not json}", generic), /doesn't parse/);
});

test("parse: bad rows are kept with a reason; stray fields are dropped out loud", () => {
  const p = C.parseCastImport({
    castaways: [
      { name: "  Jo   Smith ", photoUrl: "https://x/jo.jpg", startingGroup: "Kele" },
      { name: "", photoUrl: "" },
      { name: "jo smith", photoUrl: "" },
      { name: "Sam", photoUrl: "not a url", startingRole: "Traitor" },
    ],
  }, survivor);
  assert.equal(p.castaways[0].name, "Jo Smith");
  assert.deepEqual(p.castaways[0].problems, []);
  assert.deepEqual(p.castaways[1].problems, ["No name"]);
  assert.deepEqual(p.castaways[2].problems, ["Listed twice"]);
  assert.equal(p.castaways[3].photoUrl, "");
  assert.equal("startingRole" in p.castaways[3], false, "no roles on a show without them");
  assert.ok(p.repairs.some((r) => /isn't a web address/.test(r.message)));
  assert.ok(p.repairs.some((r) => /no hidden roles/.test(r.message)));
});

test("parse: a role must be one of the format's values -- an unknown one is dropped, never kept verbatim", () => {
  const p = C.parseCastImport({
    castaways: [
      { name: "A", photoUrl: "", startingRole: "traitor" },
      { name: "B", photoUrl: "", startingRole: "Seer" },
      { name: "C", photoUrl: "", startingGroup: "Red" },
    ],
  }, traitors);
  assert.equal(p.castaways[0].startingRole, "Traitor", "case repaired to the canonical value");
  assert.equal(p.castaways[1].startingRole, "Faithful");
  assert.ok(p.repairs.some((r) => /Dropped the role "Seer"/.test(r.message)));
  assert.equal("startingGroup" in p.castaways[2], false);
  assert.deepEqual(rolesOf(p, traitors).castaways, [{ name: "A", role: "Traitor" }], "the default records nothing");
});

test("groups-only show: applyCastImport creates tribes, people and photos; no role facts", () => {
  const s = league("survivor");
  const { added, roles } = apply(s, {
    castaways: [
      { name: "Jo", photoUrl: "https://x/jo.jpg", startingGroup: "Kele" },
      { name: "Sam", photoUrl: "", startingGroup: "Hina" },
      { name: "Ann", photoUrl: "", startingGroup: "kele" },
    ],
  }, survivor);
  assert.deepEqual(added.tribes, ["Kele", "Hina"]);
  assert.deepEqual(added.castaways, ["Jo", "Sam", "Ann"]);
  const kele = s.tribes.find((t) => t.name === "Kele");
  assert.equal(s.castaways.find((c) => c.name === "Ann").tribeId, kele.id);
  assert.equal(s.castaways.find((c) => c.name === "Jo").photoUrl, "https://x/jo.jpg");
  assert.equal(s.castaways.find((c) => c.name === "Sam").photoUrl, "");
  assert.deepEqual(roles.recorded, []);
  assert.equal(s.episodes.every((e) => !(e.roles || []).length), true);
});

test("roles show: applyCastRoles records episode-1 role facts after applyCastImport creates the people", () => {
  const s = league("traitors");
  const answer = {
    castaways: [
      { name: "Rob", photoUrl: "", startingRole: "Traitor" },
      { name: "Maura", photoUrl: "", startingRole: "Faithful" },
    ],
  };
  const { added, roles } = apply(s, answer, traitors);
  assert.deepEqual(added.castaways, ["Rob", "Maura"]);
  assert.deepEqual(added.tribes, []);
  assert.deepEqual(roles.recorded, ["Rob"]);
  const ep1 = s.episodes.find((e) => e.number === 1);
  const rob = s.castaways.find((c) => c.name === "Rob");
  assert.deepEqual(ep1.roles, [{ castawayId: rob.id, role: "Traitor" }]);
  assert.equal(StateLogic.roleOf(s, rob.id), "Traitor");
  assert.equal(StateLogic.roleOf(s, s.castaways.find((c) => c.name === "Maura").id), "Faithful");

  // Re-running changes nothing: nobody re-added, the role left alone.
  const again = apply(s, answer, traitors);
  assert.deepEqual(again.added.castaways, []);
  assert.deepEqual(again.roles.recorded, []);
  assert.deepEqual(again.roles.unchanged, ["Rob"]);
  assert.equal(ep1.roles.length, 1);
});

test("applyCastRoles: by name, a role already at that episode stays, unknown names and roles are refused", () => {
  const s = league("traitors");
  const a = StateLogic.addCastaway(s, "Ann");
  StateLogic.addCastaway(s, "Bo");
  const ep1 = StateLogic.ensureEpisodeNumber(s, 1, false);
  StateLogic.addRole(s, ep1.id, a.id, "Recruited Traitor");
  const r = StateLogic.applyCastRoles(s, {
    castaways: [
      { name: "ann", role: "Traitor" },
      { name: "BO", role: "Traitor" },
      { name: "Nobody", role: "Traitor" },
      { name: "Bo", role: "Seer" },
    ],
  });
  assert.deepEqual(r, { recorded: ["Bo"], unchanged: ["Ann"], unresolved: ["Nobody"] });
  assert.equal(ep1.roles.find((x) => x.castawayId === a.id).role, "Recruited Traitor");
  // A show without roles records nothing at all (and creates no episode for it).
  const g = league("generic");
  StateLogic.addCastaway(g, "Ann");
  assert.deepEqual(StateLogic.applyCastRoles(g, { castaways: [{ name: "Ann", role: "Traitor" }] }).recorded, []);
  assert.equal(g.episodes.some((e) => (e.roles || []).length), false);
});

test("an imported role is spoiler-gated like a wiki one: hidden from a viewer who hasn't seen episode 1", () => {
  const s = league("traitors");
  apply(s, { castaways: [{ name: "Rob", photoUrl: "", startingRole: "Traitor" }] }, traitors);
  const rob = s.castaways.find((c) => c.name === "Rob");
  const unseen = StateLogic.SpoilerLogic.viewThrough(s, 0);
  assert.equal(StateLogic.roleOf(unseen, rob.id), "Faithful");
  const seen = StateLogic.SpoilerLogic.viewThrough(s, 1);
  assert.equal(StateLogic.roleOf(seen, rob.id), "Traitor");
});

test("a show of teams of two: a row a team, each of them named, and one person alone is refused (docs/PLAN-teams-of-two.md)", () => {
  const race = { ...generic, pairs: true, terms: { ...generic.terms, castaway: "Team" }, properties: [{ key: "gender", name: "Gender", values: ["Man", "Woman"] }] };
  const s = C.buildCastPrompt(race, { showName: "The Race" });
  assert.match(s, /One row per team, never one per person/);
  assert.match(s, /"two": \[/);
  assert.doesNotMatch(s, /One row per person\.|goesBy|gender|"age"/);
  const people = { ...race, pairs: false };
  assert.equal(C.buildCastPrompt(people, {}), C.buildCastPrompt({ ...people, pairs: undefined }, {}));
  assert.match(C.buildCastPrompt(people, {}), /One row per person\./);

  const p = C.parseCastImport(
    {
      castaways: [
        { name: "Erin & Javi", two: [{ name: "Erin Moat", photoUrl: "https://x/e.jpg" }, { name: "Javi Tower", photoUrl: "nope" }], photoUrl: "https://x/both.jpg", bio: { occupation: "Friends" } },
        { name: "Ali Keep and Jo Gate" },
        { name: "Dalton Hall" },
      ],
    },
    race
  );
  assert.deepEqual(p.castaways[0].bio, { occupation: "Friends", two: [{ name: "Erin Moat", photo: "https://x/e.jpg" }, { name: "Javi Tower", photo: null }] });
  assert.deepEqual(p.castaways[1].bio.two.map((x) => x.name), ["Ali Keep", "Jo Gate"], "named by both and nothing more: that's who they are");
  assert.deepEqual(p.castaways.map((c) => c.problems.length), [0, 0, 1]);
  // On any other show a name with an "and" in it is only a name.
  assert.equal(C.parseCastImport({ castaways: [{ name: "Butter & Grit" }] }, generic).castaways[0].bio, null);
});

test("a dancer's pro is asked for beside them, never as one of the cast, and kept with them", () => {
  const dance = { ...generic, partner: "pro", terms: { ...generic.terms, castaway: "Celebrity" } };
  const s = C.buildCastPrompt(dance, { showName: "The Dance" });
  assert.match(s, /"partner": \{\s+"name": "Full name of the pro with them this season/);
  assert.match(s, /Each of them has a pro with them, who isn't one of the cast/);
  assert.doesNotMatch(C.buildCastPrompt(generic, {}), /"partner"/);
  const p = C.parseCastImport(
    { castaways: [{ name: "Ann Moss", partner: { name: "Kai Lund", photoUrl: "https://x/k.jpg" }, bio: { occupation: "Skater" } }, { name: "Bo Reed", partner: { name: "Lena Voss", photoUrl: "nope" } }, { name: "Cy Vale", partner: { name: "unknown" } }] },
    dance
  );
  assert.deepEqual(p.castaways.map((c) => c.bio), [{ occupation: "Skater", partner: { name: "Kai Lund", photo: "https://x/k.jpg" } }, { partner: { name: "Lena Voss", photo: null } }, null]);
  // By name alone too, as the desk sends it.
  assert.deepEqual(C.cleanBio({ partner: " Kai  Lund " }, [], "bio"), { partner: { name: "Kai Lund", photo: null } });
});
