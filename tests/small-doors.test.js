// Two small doors (docs/design-round/new-password.md): when an address that isn't there is offered as a friend's code, and what an email of ours holds.
// Walked in a browser: scripts/dev-test/check-small-doors.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { friendCode } = jiti("../src/lib/friend-code.ts");
const { letter } = jiti("../src/lib/server/letter.ts");

test("an address that could only be a friend's code is one, and a page that's gone isn't", () => {
  for (const t of ["KQ7RMX", "kq7rmx", "bcdfgh", "ABCDEF"]) assert.equal(friendCode(t), t.toUpperCase(), t);
  for (const t of ["drafts", "waiver", "lineup", "scores", "about", "234567", "KQ7RM", "KQ7RMX2", "O0I1AB", ""]) assert.equal(friendCode(t), null, t);
});

test("an email says the same with and without its looks, asks for nothing as it opens, and can't be written into", () => {
  const url = "https://www.gameyourshow.com/reset-password?token=abc&x=1";
  const { text, html } = letter({ lines: ["Hi <b>Sam</b>,", "Here."], button: "Set a new password", url, small: ["It works once."] });
  assert.ok(text.includes(url) && text.includes("It works once.") && text.includes("Hi <b>Sam</b>,"));
  assert.ok(html.includes('href="https://www.gameyourshow.com/reset-password?token=abc&amp;x=1"') && html.includes("Set a new password") && html.includes("It works once."));
  assert.ok(html.includes("Hi &lt;b&gt;Sam&lt;/b&gt;,") && !html.includes("<b>Sam"));
  assert.doesNotMatch(html, /<img|src=|url\(|<script/);
});
