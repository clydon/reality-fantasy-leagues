// A team's logo on the color it has tonight (src/lib/team-look/logo-on.ts; the user, December 31, 2026): which of a team's two colors it's been loaded for, and which of its logos a mark takes. Kept and given out: scripts/dev-test/check-couch-pictures.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { coloursOf, teamLook, facing, fieldOf } = jiti("../src/lib/team-look/colours.ts");
const { logoOn } = jiti("../src/lib/team-look/logo-on.ts");
const TEAMS = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/espn/nfl-teams.json"), "utf8")).sports[0].leagues[0].teams.map((t) => t.team);
const key = (t) => `team:football/nfl:${t.id}`;
const side = (t) => ({ abbr: t.abbreviation, color: `#${t.color}`, alt: `#${t.alternateColor}` });
const look = (t) => teamLook(side(t));
/** Every key a couch with all 32 loaded has. */
const KEYS = TEAMS.flatMap((t) => [key(t), ...coloursOf(look(t)).map((x) => `${key(t)}-on-${x.c.slice(1)}`)]);
const on = (t, c, keys = KEYS) => logoOn(key(t), c, keys, (k) => k);

test("every team has one or two colors a logo's loaded for, and each is found again by its own color", () => {
  for (const t of TEAMS) {
    const its = coloursOf(look(t));
    assert.ok(its.length >= 1 && its.length <= 2, t.abbreviation);
    for (const { c } of its) assert.equal(on(t, c), `${key(t)}-on-${c.slice(1)}`, t.abbreviation);
  }
});

test("whoever they play, a team's mark has a logo of its own to take, for the color it has that night", () => {
  let turned = 0;
  for (const a of TEAMS) for (const b of TEAMS) {
    if (a === b) continue;
    const tonight = facing(side(a), side(b));
    for (const [t, kit] of [[a, teamLook(tonight[0])], [b, teamLook(tonight[1])]]) {
      const got = on(t, fieldOf(kit));
      assert.ok(got?.startsWith(`${key(t)}-on-`), `${t.abbreviation}: ${got}`);
      const own = coloursOf(look(t));
      if (own.length === 2 && got.endsWith(own[1].c.slice(1))) turned++;
    }
  }
  assert.ok(turned > 50, `only ${turned} turned`);
});

test("never another team's, and nothing for a picture with no logos of its own", () => {
  const [one, two] = ["1", "12"].map((id) => TEAMS.find((t) => t.id === id));
  assert.equal(on(one, "#a71930", KEYS.filter((k) => !k.startsWith(`${key(one)}-on-`))), null);
  assert.ok(on(two, "#e31837").startsWith(`${key(two)}-on-`));
  assert.equal(on(one, "#a71930", [key(one)]), null);
});
