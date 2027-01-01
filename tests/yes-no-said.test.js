/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A yes-or-no question's answer as what would happen (src/lib/game/yes-no-said.ts): the Both right card says it beside "Danny goes home".
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { yesNoSaid } = jiti("../src/lib/game/yes-no-said.ts");

test("what would happen, for yes and for no, from the question's own words", () => {
  for (const [ask, yes, no] of [
    ["Is an idol found?", "An idol is found", "No idol is found"],
    ["Was an idol found?", "An idol is found", "No idol is found"],
    ["Is a hidden idol played this episode?", "A hidden idol is played", "No hidden idol is played"],
    ["Is the vote cancelled?", "The vote is cancelled", "The vote isn’t cancelled"],
    ["Will a Traitor be exposed at tonight's Round Table?", "A Traitor is exposed at tonight's Round Table", "No Traitor is exposed at tonight's Round Table"],
    ["Is there a tie?", "There’s a tie", "There’s no tie"],
    ["Is there a tribe swap in Episode 6?", "There’s a tribe swap", "There’s no tribe swap"],
    ["Are there any fights?", "There are fights", "There are no fights"],
    ["Is there another goal before the 3rd ends?", "There’s another goal before the 3rd ends", "There isn’t another goal before the 3rd ends"],
    ["Does somebody cry?", "Somebody cries", "Nobody cries"],
    ["Does anyone play an idol this episode?", "Somebody plays an idol", "Nobody plays an idol"],
    ["Did anyone find an idol?", "Somebody finds an idol", "Nobody finds an idol"],
    ["Does something catch fire?", "Something catches fire", "Nothing catches fire"],
    ["Does it rain?", "It rains", "It doesn’t rain"],
    ["Will it rain?", "It rains", "It doesn’t rain"],
    ["Do two people kiss?", "Two people kiss", "Two people don’t kiss"],
    ["Do they tie it up?", "They tie it up", "They don’t tie it up"],
    ["Does Dr. Kelso eat a muffin?", "Dr. Kelso eats a muffin", "Dr. Kelso doesn’t eat a muffin"],
    ["Does the Janitor play a prank on J.D.?", "The Janitor plays a prank on J.D.", "The Janitor doesn’t play a prank on J.D."],
  ]) assert.deepEqual([yesNoSaid(ask, true), yesNoSaid(ask, false)], [yes, no], ask);
});
test("one it can't turn round is left to be said as it's asked", () => {
  for (const ask of ["Is it really free?", "Does the next drive score?", "Will the twist be a swap?", "Is Cristian on the winning side?", "Over or under?"]) {
    const said = yesNoSaid(ask, true);
    if (ask.startsWith("Will the twist")) assert.equal(said, "The twist is a swap");
    else assert.equal(said, null, ask);
  }
});
