// A new account as the site's admins are told of it (src/lib/new-account.ts, src/lib/server/new-accounts.ts): how they came, the email's words, one email for a flood, and nothing of theirs in it.
// Each of it really happening, on a server: scripts/dev-test/check-new-people.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const { cameSaid, mailAt, MAIL_GAP_MS, newAccountsLetter } = jiti("../src/lib/new-account.ts");
const { inviteIn } = jiti("../src/lib/server/new-accounts.ts");
const { arrivalWords } = jiti("../src/lib/visits.ts");

const NY = "America/New_York";
const AT = Date.parse("2026-12-28T23:12:00Z");
const one = (o = {}) => ({ userId: "u1", name: "Sam", at: AT, way: "password", waiting: false, ...o });

test("how they came", () => {
  assert.equal(cameSaid({ way: "password" }), "By themselves");
  assert.equal(cameSaid({ way: "google" }), "By themselves, with Google");
  assert.equal(cameSaid({ way: "password", invited: true, from: "Rose", to: "Movie Night" }), "Rose’s invite to Movie Night");
  assert.equal(cameSaid({ way: "google", invited: true, from: "Rose", to: "Movie Night" }), "Rose’s invite to Movie Night, with Google");
  assert.equal(cameSaid({ way: "password", invited: true }), "An invite");
  assert.equal(cameSaid({ way: "letters", to: "Movie Night" }), "To watch along with Movie Night");
  assert.equal(cameSaid({ way: "party" }), "From the party game");
});

test("the invite is the page's they made it on, and nobody else's page is one", () => {
  assert.equal(inviteIn("https://www.gameyourshow.com/join/k7q2xz?welcome=1"), "K7Q2XZ");
  assert.equal(inviteIn("/join/K7Q2XZ"), "K7Q2XZ");
  for (const x of ["https://www.gameyourshow.com/start/2", "/join/", "/join/a/b", "/join/%27;drop", "not an address::", null]) assert.equal(inviteIn(x), null, String(x));
});

test("one person's email, let in or waiting", () => {
  const m = newAccountsLetter([one({ invited: true, from: "Rose", to: "Movie Night" })], NY);
  assert.deepEqual(m, {
    subject: "Sam made an account",
    lines: ["Sam made an account.", "They came by Rose’s invite to Movie Night.", "Monday, Dec 28, 6:12 PM."],
    button: "See Sam",
    path: "/desk/person/u1",
    small: ["You get this because you run Game Your Show."],
  });
  const came = (o) => newAccountsLetter([one(o)], NY).lines[1];
  assert.equal(came({}), "They came by themselves.");
  assert.equal(came({ way: "google" }), "They came by themselves, with Google.");
  assert.equal(came({ invited: true }), "They came by an invite.");
  assert.equal(came({ way: "letters", to: "Movie Night" }), "They came to watch along with Movie Night.");
  assert.equal(came({ way: "party" }), "They came from the party game.");
  const w = newAccountsLetter([one({ waiting: true })], NY);
  assert.equal(w.lines[3], "They’re waiting for you to let them in.");
  assert.equal(w.button, "Let them in");
});

test("a flood is one email with how many, a dozen of them named", () => {
  const all = Array.from({ length: 40 }, (_, i) => one({ userId: `u${i}`, name: `P${i}`, waiting: i > 37 }));
  const m = newAccountsLetter(all, NY, { held: true });
  assert.equal(m.subject, "40 people made accounts");
  assert.equal(m.lines.filter((l) => /^P\d+, 6:12 PM\. By themselves\.$/.test(l)).length, 12);
  assert.ok(m.lines.includes("And 28 more.") && m.lines.includes("2 of them are waiting for you to let them in.") && m.lines.some((l) => /a lot for one day/.test(l)));
  assert.equal(m.path, "/desk/people?f=waiting");
});

test("an hour between emails, and four in a day", () => {
  const H = MAIL_GAP_MS;
  assert.equal(mailAt([], AT), null);
  assert.equal(mailAt([AT - 10 * 60_000], AT), AT + 50 * 60_000);
  assert.equal(mailAt([AT - H], AT), null);
  assert.equal(mailAt([AT - 5 * H, AT - 4 * H, AT - 3 * H, AT - 2 * H], AT), AT + 19 * H);
  assert.equal(mailAt([AT - 25 * H, AT - 4 * H, AT - 3 * H, AT - 2 * H], AT), null);
});

test("the notification: how they came, and several new ones say so", () => {
  const a = (o) => ({ userId: "u1", name: "Sam", at: AT, last: null, how: "new", ...o });
  assert.deepEqual(arrivalWords([a({ came: "Rose’s invite to Movie Night" })], NY), { title: "Sam made an account", body: "6:12 PM. Rose’s invite to Movie Night" });
  assert.equal(arrivalWords([a({ came: "By themselves", waiting: true })], NY).body, "6:12 PM. By themselves. Waiting for you to let them in");
  assert.equal(arrivalWords([a(), a({ userId: "u2", name: "Mo" })], NY).title, "Sam and Mo made accounts");
  assert.equal(arrivalWords([a(), a({ userId: "u2", name: "Mo", how: "back" })], NY).title, "Sam and Mo are here");
});
