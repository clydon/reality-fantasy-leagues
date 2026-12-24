/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// One way out for anything anybody typed (docs/PLAN-talk.md, "The one guard"): which files may name the tables it's kept in, each with why, and
// that src/lib/server/said.ts alone may select its words, and src/lib/server/said-write.ts alone may put any in. A new file here is a new door: ask said.ts instead, or add it with its reason. That the
// doors hold is scripts/dev-test/check-said-doors.js's. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const TABLES = /\b(chat_messages|watch_reactions)\b/;
const READER = "src/lib/server/said.ts";

const MAY = {
  [READER]: "the reader",
  "src/lib/server/said-write.ts": "the writer, which answers its own writer with it",
  "src/lib/server/chat.ts": "one edited, its writer answered with it",
  "src/lib/server/couch-chat.ts": "which lines are a show's Chat, asked of the reader",
  "src/lib/server/one-chat.ts": "names the table to its own conditions, asked of the reader",
  "src/app/api/couches/[couchId]/chat/[messageId]/route.ts": "deletes one, by id",
  "src/lib/server/league-chat.ts": "names it in words only",
  "src/lib/server/watch-along.ts": "somebody's own on an episode counted, and one taken back, by id",
  "src/lib/server/reveal.ts": "writes 'riley revealed episode 5'",
  "src/lib/server/desk-person-actions.ts": "deletes what somebody said alone, with their account",
  "src/app/api/seasons/[seasonId]/chat/[messageId]/route.ts": "deletes one, by id",
  "src/app/api/sports/league/chat/[messageId]/route.ts": "deletes one, by id",
  "src/lib/server/sports/calls.ts": "whether a call has its line, and takes it out with the call",
  "src/lib/server/sports/laps.ts": "takes a lap's line back, by id",
  "src/lib/server/end-game.ts": "moves a game's lines as it ends",
  "src/lib/server/couch-hub.ts": "counts, for By the numbers",
  "src/lib/server/couch-points.ts": "counts, for Couch points",
  "src/lib/server/desk-visits.ts": "when, never what, for the desk's visits",
  "src/lib/server/profile.ts": "counts, for What your couch sees; and a new name on their old lines",
  "src/lib/game/chat-fold.ts": "names it in words only",
  "src/new/dev/hub-lab/read.ts": "a lab's own read, on a local server alone (its page isn't there in production)",
  "src/lib/server/library/import.ts": "whether anybody has said anything on a season, before an import touches its cast: that there is, never what",
};
/** Reads words without the reader: a lab nobody but us can open, on a local database. */
const LAB = "src/new/dev/hub-lab/read.ts";

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.(ts|tsx|js|mjs|cjs)$/.test(f.name)) {
      const text = fs.readFileSync(p, "utf8");
      if (TABLES.test(text)) files.push({ name: path.relative(ROOT, p).replace(/\\/g, "/"), text });
    }
  }
})(path.join(ROOT, "src"));

/** Each piece of SQL in a file that reads one of the tables. */
const queries = (text) => (text.match(/`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"/g) ?? []).filter((s) => /\bSELECT\b/.test(s) && /\b(?:FROM|JOIN)\s+(?:chat_messages|watch_reactions)\b/.test(s));

test("only these files name the tables what's said is kept in", () => {
  assert.deepEqual(files.map((f) => f.name).sort(), Object.keys(MAY).sort());
});

test("only the reader selects anybody's words", () => {
  for (const f of files) {
    if (f.name === READER || f.name === LAB) continue;
    for (const s of queries(f.text)) {
      // What it asks for, with the casts (::text), the names given (AS gif), the kinds ('text', 'gif') and what it only compares taken out.
      const asks = s.replace(/::text\b|\bAS \w+/g, "").replace(/'[^']*'/g, "''");
      assert.doesNotMatch(asks, /\b(text|gif)\b(?!\s*(?:=|<>|IS|LIKE))/, `${f.name} selects words: ${s.slice(0, 160)}`);
      assert.doesNotMatch(asks, /SELECT\s+(?:\w+\.)?\*|COLUMNS\}/, `${f.name} selects a line whole: ${s.slice(0, 160)}`);
    }
  }
});

test("only the writer puts anybody's words in", () => {
  // The app's own line of who revealed what isn't anybody's words: Chat doesn't draw it since slice 4, and Tonight says who's revealed it by it.
  const FREE = new Set(["src/lib/server/said-write.ts", "src/lib/server/reveal.ts"]);
  assert.deepEqual(files.filter((f) => /INSERT INTO (?:chat_messages|watch_reactions)\b/.test(f.text) && !FREE.has(f.name)).map((f) => f.name), []);
});

test("the lab that reads them itself isn't there in production", () => {
  const page = fs.readFileSync(path.join(ROOT, "src/app/(new)/(in)/home/hub-stage/page.tsx"), "utf8");
  assert.match(page, /NODE_ENV[\s\S]{0,80}notFound\(\)|notFound\(\)[\s\S]{0,80}NODE_ENV/);
});

test("the reader hands a line on only through the rule", () => {
  const text = files.find((f) => f.name === READER).text;
  // Every function that selects words asks it: the two that don't are named here, each with why.
  const FREE = new Set(["callLines"]); // a call's question is its game's own name, told wherever the game is
  const parts = text.split(/\n(?=export (?:async )?(?:function|const) )/);
  const free = parts.filter((p) => queries(p).some((s) => /\$\{WHOLE\}|\btext\b(?!\[)/.test(s.replace(/::text\b/g, ""))) && !/mayRead\(/.test(p)).map((p) => /^export (?:async )?(?:function|const) (\w+)/.exec(p)?.[1]);
  assert.deepEqual(free.filter((n) => !FREE.has(n)), []);
});
