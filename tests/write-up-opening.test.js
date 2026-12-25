// A write-up's opening on an episode's page (src/new/show/record/what-happened.tsx opening): whole sentences, never cut off in the middle of one. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { opening } = jiti("../src/new/show/record/what-happened.tsx");

test("as many whole sentences as there's room for", () => {
  const one = "The merged castaways competed in pairs, with each pair facing elimination together.";
  const two = "Jelly played her Immunity Idol to cancel eight votes against her and Devin, and Cristian played his own.";
  assert.equal(opening(`${one} ${two}`), one);
  assert.equal(opening(`${one} Two idols came out.`), `${one} Two idols came out.`, "a short one is all there");
  assert.equal(opening("They sailed. They cooked. They fought."), "They sailed. They cooked. They fought.");
});

test("a first sentence longer than the room is there whole; an abbreviation ends nothing", () => {
  const long = `${"The crew spent the whole of the day getting ready for the charter guests, ".repeat(3)}and then it rained.`;
  assert.equal(opening(`${long} Nobody minded.`), long);
  const mr = `Mr. Chips and Dr. No went to the island and stayed there for as long as anybody could remember it, which was not long. ${"Then a great many other things happened to them. ".repeat(3)}`;
  assert.ok(opening(mr).startsWith("Mr. Chips and Dr. No went to the island"));
  assert.ok(/not long\.$/.test(opening(mr)) || opening(mr).length > 120);
});
