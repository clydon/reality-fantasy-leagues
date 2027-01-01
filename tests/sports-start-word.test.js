// A sport's start in its own word (release 1.1, the NBA live test: basketball read "Closed at kickoff", "calls closed at kickoff",
// "digits at kickoff" in about ten places). startWord (src/lib/sports/make-game.ts) is the one place a start is named, and this
// test fails on a "kickoff" (or "kicks off", "kicked off") typed in a string or a screen's text anywhere else under src/. A line
// that's football's alone (a play's kind, the 2nd half's kickoff on a football branch) says so with "start-word: football".
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const ts = require("typescript");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { startWord, StartWord } = jiti("../src/lib/sports/make-game.ts");

test("each sport's start word, and none borrowed from another sport", () => {
  assert.equal(startWord("basketball/nba"), "tip-off");
  assert.equal(startWord("hockey/nhl"), "puck drop");
  assert.equal(startWord("baseball/mlb"), "the first pitch");
  assert.equal(StartWord("baseball/mlb"), "First pitch");
  assert.equal(startWord("football/nfl"), "kickoff");
  assert.equal(startWord("football"), "kickoff");
  assert.equal(StartWord("basketball/wnba"), "Tip-off");
  assert.equal(startWord(null), "the start");
  assert.equal(startWord("tennis/atp"), "the start");
});

// The football play parsers and the field's motion (the app's, and the watch along's drawing of it) name a kickoff as a play, not a start.
const PLAYS = new Set(["src/lib/sports/football.ts", "src/lib/sports/college-football.ts", "src/lib/sports/football-log.ts", "src/new/sports/field-motion.js", "src/new/dev/watch-lab/field.js", "src/new/dev/watch-lab/paint.js"]);
const KICK = /\bkick(?:off|offs|s off|ed off|ing off)\b/i;

function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else if (/\.(tsx?|jsx?|cjs)$/.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

/** A file's strings and screen text, comments left out, each with its line: TypeScript's own reader, so a quote in a screen's
 *  text ("couch's") is text and a template's ${} is code. */
function wordsOf(src, file) {
  const kind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.jsx?$|\.cjs$/.test(file) ? ts.ScriptKind.JSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const out = [];
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) {
      out.push({ s: n.text, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

test("no start is typed as kickoff outside startWord", () => {
  const found = [];
  for (const f of files(path.join(root, "src"))) {
    const rel = path.relative(root, f).split(path.sep).join("/");
    if (PLAYS.has(rel)) continue;
    const src = fs.readFileSync(f, "utf8");
    if (!KICK.test(src)) continue;
    const lines = src.split(/\r?\n/);
    for (const { s, line } of wordsOf(src, f)) {
      // The game view's lock kind ("kickoff" | "results") is a value, never shown.
      if (!KICK.test(s) || s === "kickoff" || /start-word: football/.test(lines[line - 1] ?? "")) continue;
      found.push(`${rel}:${line}: ${s.trim().slice(0, 80)}`);
    }
  }
  assert.deepEqual(found, [], `say the sport's start with startWord (src/lib/sports/make-game.ts):\n${found.join("\n")}`);
});
