// A team's colour field and its record in words (src/new/sports/team-field.ts; Prime Time, DESIGN.md): the field's three steps from a
// team's own colour, a lift for close colours, a fallback for none; a record said as wins, losses and ties. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const F = jiti("../src/new/sports/team-field.ts");

test("a team's field: rest, lit and lost from its own colour, and the close-colour step", () => {
  assert.match(F.teamField("0b2265", "rest"), /^oklch\(from #0b2265 calc\(clamp\(0\.22, calc\(l \* 0\.62\), 0\.32\) \+ 0\)/);
  assert.match(F.teamField("0b2265", "lit"), /clamp\(0\.46, l, 0\.6\) \+ 0\) max\(c, min\(0\.1, calc\(c \* 4\)\)\)/);
  assert.match(F.teamField("0b2265", "lost"), /calc\(c \* 0\.28\)/);
  assert.match(F.teamField("0b2265", "rest", true), /\+ 0\.07\)/);
  // No colour (or a malformed one): the studio's own steps, never a broken style.
  assert.equal(F.teamField(null, "rest"), "#1e2534");
  assert.equal(F.teamField("blue", "lit"), "#323c52");
  assert.match(F.teamWash("c8102e", "lit", 90), /^linear-gradient\(90deg, oklch\(from #c8102e .* transparent 90%\)$/);
});

test("a record in words: wins, losses, a tie or a hockey overtime loss; anything else as it came", () => {
  assert.equal(F.recordWords("6-4-1", "football/nfl"), "6W 4L 1T");
  assert.equal(F.recordWords("8-3", "football/nfl"), "8W 3L");
  assert.equal(F.recordWords("8-3-0", "football/nfl"), "8W 3L");
  assert.equal(F.recordWords("30-12-5", "hockey/nhl"), "30W 12L 5OTL");
  assert.equal(F.recordWords("11-4-1", "soccer/eng.1"), "11W 4D 1L");
  assert.equal(F.recordWords("Home 4-1", "football/nfl"), "Home 4-1");
});
