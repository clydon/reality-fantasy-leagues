// A team as it's drawn everywhere (src/lib/team-look): its colours by rule, for every team of the four leagues and every game any two of them can play, and for a side a read knows less about. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { alike, contrast, facing, fieldOf, ground, lch, sidesOf, standing, stepped, teamLook, wearOf } = jiti("../src/lib/team-look/colours.ts");
const { badgeSrc, lettersInside, markInside, markSays, sportOf, wideOf } = jiti("../src/lib/team-look/draw.ts");
const { SECONDS } = jiti("../src/lib/team-look/seconds.ts");

const TEAMS = Object.entries(SECONDS).map(([k, alt]) => ({ abbr: k.slice(0, -6), color: k.slice(-6), alt }));
const LARGE = 3;

test("any two teams of the four leagues are told apart, on fields their letters can be read on", () => {
  const bad = [];
  for (const a of TEAMS)
    for (const h of TEAMS) {
      if (a === h) continue;
      const [x, y] = [teamLook(a), teamLook(h)];
      const on = sidesOf(x, y);
      if (alike(...on)) bad.push(`${a.abbr} at ${h.abbr}: ${on}`);
      for (const [t, f] of [[x, on[0]], [y, on[1]]]) if (contrast(wearOf(t, f).bright ?? "#ffffff", f) < LARGE) bad.push(`${t.abbr} can't be read on ${f}`);
    }
  assert.deepEqual(bad.slice(0, 5), []);
});

test("what's picked for a game is what every page then draws: no two sides come out as one color, the Saints at any of their five least of all", () => {
  const bad = [];
  for (const a of TEAMS)
    for (const h of TEAMS) {
      if (a === h) continue;
      const on = facing(a, h).map(ground);
      if (alike(...on)) bad.push(`${a.abbr} at ${h.abbr}: ${on}`);
      if (String(on) !== String(sidesOf(teamLook(a), teamLook(h)))) bad.push(`${a.abbr} at ${h.abbr}: picked one, drew ${on}`);
    }
  assert.deepEqual(bad.slice(0, 5), []);
  // Their gold, then, wherever black's taken: Dallas, Las Vegas, Philadelphia, Pittsburgh and Washington, home and away.
  const nfl = Object.entries(require("../scripts/play/teams.json")).map(([, [abbr, color]]) => TEAMS.find((t) => t.abbr === abbr && t.color === color));
  assert.equal(nfl.filter(Boolean).length, 32);
  const no = nfl.find((t) => t.abbr === "NO");
  for (const t of nfl.filter((x) => ["DAL", "LV", "PHI", "PIT", "WSH"].includes(x.abbr)))
    for (const on of [ground(facing(no, t)[0]), ground(facing(t, no)[1])]) assert.ok(lch(on).c > 0.04 && lch(on).l > 0.5, `the Saints with ${t.abbr} on ${on}`);
});

test("the Giants are red at the Lions, and the same of everything after: the two colours change places and nothing else does", () => {
  const nyg = { id: "19", short: "Giants", abbreviation: "NYG", color: "003c7f", alt: "c9243f" };
  const det = { id: "8", short: "Lions", abbreviation: "DET", color: "0076b6", alt: "bbbbbb" };
  const [a, h] = facing(nyg, det);
  assert.deepEqual(a, { ...nyg, color: "c9243f", alt: "003c7f" });
  assert.equal(h, det);
  // Far enough apart already, they're as they came: the same objects, so nothing that keeps them draws again.
  const phi = { abbreviation: "PHI", color: "06424d", alt: "000000" };
  assert.deepEqual(facing(nyg, { ...phi, color: "a40227" })[0], nyg);
});

// Games (1121): the bar back into a lobby keeps a name and a colour, and drew one of two reds near black where its tile had it red. Same place, same colours.
test("a bar that knows a team's name and colour has the game in the tile's own colours, whoever's playing", () => {
  const { fieldsOf } = jiti("../src/lib/team-look/named.ts");
  const NFL = Object.entries(require("../scripts/play/teams.json")).map(([name, [abbr, color]]) => ({ name, color: `#${color}`, abbr, alt: SECONDS[`${abbr}${color}`] }));
  assert.equal(NFL.length, 32);
  const off = [];
  for (const a of NFL)
    for (const h of NFL) {
      if (a === h) continue;
      const bar = fieldsOf({ name: a.name, color: a.color }, { name: h.name, color: h.color });
      if (String(bar) !== String(sidesOf(teamLook(a), teamLook(h)))) off.push(`${a.name} at ${h.name}`);
    }
  assert.deepEqual(off, []);
});

test("a read from before there was a second colour draws what one with it does", () => {
  for (const t of TEAMS.filter((x) => x.abbr !== "PIT")) assert.deepEqual(teamLook({ abbr: t.abbr, color: t.color }), teamLook(t), t.abbr);
});

test("nobody we know nothing of is a grey block, or throws: no second colour, no colour, no letters, a colour that isn't one", () => {
  for (const t of [{ abbr: "IOWA", color: "000000" }, { abbr: "MIZ", color: "f1b82d" }, { abbr: "TA&M", color: "500000", alt: null }, { abbr: null, color: null }, { abbr: undefined, color: undefined }, { abbr: "", color: "" }, { abbr: "ABC", color: "red", alt: "blue" }, { abbr: "ÉTÉ", color: "#123456", alt: "123457" }]) {
    const kit = teamLook(t);
    const on = fieldOf(kit);
    assert.match(on, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(wearOf(kit, on).bright ?? "#ffffff", on) >= LARGE, JSON.stringify(t));
    assert.ok(!/NaN|undefined/.test(lettersInside(kit, on, true)), JSON.stringify(t));
  }
  assert.ok(wideOf("ÉTÉ") === wideOf("ETE") && wideOf("TA&M") > wideOf("TAM"));
  assert.deepEqual(facing({ color: null }, { color: "003c7f" }), [{ color: null }, { color: "003c7f" }]);
});

test("a team in yellow stands on its other colour and wears the yellow: yellow's the button here", () => {
  assert.deepEqual(standing({ abbr: "GS", color: "fdb927", alt: "1d428a" }), { abbr: "GS", color: "1d428a", alt: "fdb927" });
  for (const t of TEAMS) {
    const x = lch(fieldOf(teamLook(t)));
    assert.ok(x.l <= 0.605, `${t.abbr} is held where white can be read on it`);
  }
});

test("letters on a field's three steps can be read (a loser's are meant to stand back)", () => {
  for (const t of TEAMS) for (const s of ["rest", "lit"]) {
    const on = stepped(teamLook(standing(t)).main, s);
    assert.ok(contrast(wearOf(teamLook(t), on).bright ?? "#ffffff", on) >= LARGE, `${t.abbr} ${s} ${on}`);
  }
});

test("a mark for our four sports, whoever's league it is; it says the league only where it's the league's own", () => {
  assert.deepEqual(["football/nfl", "football/college-football", "basketball/wnba", "baseball/mlb", "hockey/nhl", "soccer/usa.1", "", null].map(sportOf), ["football", "football", "basketball", "baseball", "hockey", null, null, null]);
  assert.ok(markSays("football/nfl") && !markSays("football/college-football") && !markSays("basketball/wnba"));
  for (const s of ["football", "basketball", "baseball", "hockey"]) for (const small of [true, false]) assert.ok(!/NaN|undefined/.test(markInside(s, { small, ring: 12 })));
});

test("what a team costs a page: two or three shapes, a few KB, and the same words for the same team", () => {
  const kit = teamLook(TEAMS[0]);
  const s = lettersInside(kit, fieldOf(kit), true);
  assert.ok((s.match(/<path/g) ?? []).length === 2 && s.length < 3200, `${s.length}`);
  assert.equal(lettersInside(kit, fieldOf(kit), true), s);
  assert.match(badgeSrc(kit, fieldOf(kit)), /^data:image\/svg\+xml,/);
});
