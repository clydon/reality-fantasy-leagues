// The small print (src/lib/small-print.json; welcome/about.tsx; the user, 2026-12-23: "subtle... friendly non off-putting"): it says what's so,
// in one place, and only where it's so. How it looks and fits: scripts/dev-test/check-small-print.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const SMALL = require("../src/lib/small-print.json");

const src = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");
const ABOUT = src("new/welcome/about.tsx");
const LIVE = src("new/welcome/landing.tsx");
const PLAY = src("play/door.tsx");

test("each short line is one string, in one place", () => {
  const files = fs.readdirSync(path.join(__dirname, "..", "src"), { recursive: true }).filter((f) => /\.(tsx?|js|html)$/.test(f));
  for (const line of [SMALL.fun, SMALL.ai, SMALL.apart]) for (const f of files) assert.ok(!src(f).includes(line), `${f} has its own copy of "${line}"`);
});

test("the AI's line is on the pages about shows, and not on /play, where nothing is AI's", () => {
  assert.match(ABOUT, /SMALL\.ai/);
  assert.match(LIVE, /SMALL\.ai/);
  assert.match(PLAY, /SMALL\.apartPlay/);
  assert.doesNotMatch(PLAY, /SMALL\.ai\b/);
});

test("the short line leads to the plain one", () => {
  assert.match(ABOUT, /AI can get things wrong/);
  assert.match(ABOUT, /settle\s+it by hand/);
  for (const page of [LIVE, PLAY]) assert.match(page, /about/i);
});

test("TMDB's notice is word for word, with its logo, and TVmaze, KLIPY and Reddit have their links", () => {
  assert.match(ABOUT, /This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB\./);
  assert.match(ABOUT, /src=\{TMDB_LOGO\}/);
  for (const site of ["www.tvmaze.com", "klipy.com", "www.reddit.com", "www.espn.com", "commons.wikimedia.org"]) assert.ok(ABOUT.includes(`https://${site}`), site);
});

test("no promise the site can't keep, no apology, nobody's own address", () => {
  const words = [ABOUT, ...Object.values(SMALL)].join(" ");
  assert.doesNotMatch(words, /free forever|always free|\bbeta\b|\bsorry\b/i);
  assert.ok(SMALL.address === null || /@gameyourshow\.com$/.test(SMALL.address));
});

// Privacy (welcome/privacy.tsx): every sentence has to stay so, and some of them are numbers and names kept somewhere else.
const PRIVACY = src("new/welcome/privacy.tsx");

test("Privacy says what the code does: how long, what kinds of company and never which, and one address", () => {
  const root = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  // Thirty days of pages, and of the server's own notes.
  assert.match(root("src/lib/server/visits.ts"), /KEEP_DAYS = 30;/);
  assert.match(root("scripts/server/setup.sh"), /MaxRetentionSec=30day/);
  assert.match(PRIVACY, /your type of device, kept for 30 days/);
  assert.match(PRIVACY, /page requested and browser, kept for 30 days/);
  // What it says of a password is what it's kept by, and Google's tokens too.
  assert.match(PRIVACY, /hashed with scrypt/);
  assert.match(root("node_modules/@better-auth/utils/dist/password.node.mjs"), /from .node:crypto./);
  assert.match(root("src/lib/auth.ts"), /encryptOAuthTokens: true/);
  // How to have it gone, where it is; and nothing that was still to be built when this was first written.
  assert.match(PRIVACY, /go to Settings, Account, Delete my account/);
  assert.match(root("src/new/settings/you-account.tsx"), /title="Delete my account"/);
  assert.match(PRIVACY, /Administrative logs, without your name or email address/);
  // Two weeks of what's reported in a lobby; a room's gone the night it's played.
  assert.match(root("rooms/src/lobbies.ts"), /REPORTS_KEPT = 14 \* 86_400_000/);
  assert.match(root("rooms/src/room.ts"), /LIVES_MS = \{ live: 7 \* 3_600_000, back: 2\.5 \* 3_600_000 \}/);
  // What a night leaves behind (rooms/src/worker.ts over(): how it was played, and nothing of who): so the page says which things go, and never that everything does.
  assert.match(PRIVACY, /Names, avatars and messages are deleted within hours of the game ending\./);
  assert.doesNotMatch(PRIVACY, /delete them within hours|email you only/);
  // Who helps run it, by what they do. The one company it names is Google, whose button it's about.
  const said = PRIVACY.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const kind of ["Hosting and database", "Real-time game rooms", "account emails and push notifications", "third-party AI service", "GIF search", "Images and scores"]) assert.ok(said.includes(kind), kind);
  for (const who of ["Oracle", "Neon", "Cloudflare", "GitHub", "Resend", "Apple", "OpenAI", "ChatGPT", "Anthropic", "Claude", "KLIPY", "TMDB", "TVmaze", "ESPN", "Wikimedia", "Reddit"]) assert.ok(!said.includes(who), who);
  // Google's asked for who they are, and nothing's been added to that.
  assert.doesNotMatch(root("src/lib/auth.ts"), /scopes?:/);
  assert.deepEqual([...new Set(PRIVACY.match(/[\w.]+@[\w.]+\.\w+/g))].map((x) => /@gameyourshow\.com$/.test(x)), [true]);
});

test("Privacy's date is the sitemap's, and every foot leads to it", () => {
  const day = /CHANGED = "([^"]+)"/.exec(PRIVACY)[1];
  const at = /at: "\/privacy", changed: "([^"]+)"/.exec(src("app/sitemap.ts"))[1];
  assert.equal(new Date(`${day} UTC`).toISOString().slice(0, 10), at);
  for (const f of ["front2/kit/doors.html", "new/hub/channels/under.tsx", "play/door.tsx", "new/welcome/landing.tsx", "new/welcome/sign-in.tsx", "new/welcome/you.tsx", "new/welcome/letters-door.tsx"]) assert.match(src(f), /\/privacy|paths\.privacy|<PrivacyLink \/>/, f);
});
