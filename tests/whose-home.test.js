/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Whose Home is which (src/lib/hub/whose.ts; docs/PLAN-hub.md, "Everybody's Home"): the new one is everybody's but whoever has put the older one back, and
// what's kept for it (user_settings.hub) is only ever read through onNewHome. Read any other way, null looks like "no", and somebody who has never touched
// the switch has the older Home again. Reads src and db/migrations as text: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ts = require("typescript");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { onNewHome, keptAs, HOME_CHOICES } = jiti("../src/lib/hub/whose.ts");

const ROOT = path.join(__dirname, "..");

test("everybody has the new Home, whether or not they've ever said, but whoever has put the older one back", () => {
  for (const kept of [undefined, null, "channels", "", "a word from a later release"]) assert.equal(onNewHome(kept), true, JSON.stringify(kept));
  assert.equal(onNewHome("today"), false);
  for (const on of [true, false]) assert.equal(onNewHome(keptAs(on)), on, "the switch reads back as it was set");
});

test("the database takes the words the app keeps, and no others", () => {
  const dir = path.join(ROOT, "db", "migrations");
  const last = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => fs.readFileSync(path.join(dir, f), "utf8")).filter((s) => /ADD CONSTRAINT user_settings_hub_check/.test(s)).at(-1);
  const words = /ADD CONSTRAINT user_settings_hub_check CHECK \(hub IN \(([^)]*)\)\)/.exec(last)?.[1].match(/'(\w+)'/g)?.map((w) => w.slice(1, -1));
  assert.deepEqual(words?.sort(), [...HOME_CHOICES].sort());
});

/** Something else's hub: a game's card has a part for the couch's hub (cards.ts), and the way into a show holds the page it left (tune-in.tsx). */
const ANOTHER = /(?:^|\.)list$|^state$/;
/** Asks the database for it, and hands it on as it's kept. */
const ASKS = ["src/app/api/me/home/route.ts", "src/lib/server/own-face.ts"];
/** Where the switch is saved. */
const SAVES = "src/lib/server/profile.ts";

/** Each read of what's kept in some code that isn't through onNewHome, nor only handed on under its own name (`hub: x.hub ?? null`). */
function loose(name, code) {
  const found = [];
  const say = (n) => found.push(`${name}: ${n.getText().replace(/\s+/g, " ").slice(0, 120)}`);
  const through = (n) => {
    for (let at = n, up = n.parent; up; at = up, up = up.parent) {
      if (ts.isCallExpression(up)) return up.expression.getText() === "onNewHome" && up.arguments.includes(at);
      if (ts.isPropertyAssignment(up)) return up.name.getText() === "hub";
      const same = ts.isParenthesizedExpression(up) || ts.isAsExpression(up) || ts.isNonNullExpression(up) || (ts.isBinaryExpression(up) && up.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) || (ts.isConditionalExpression(up) && up.condition !== at);
      if (!same) return false;
    }
    return false;
  };
  (function walk(n) {
    if (ts.isPropertyAccessExpression(n) && n.name.text === "hub") {
      const of = n.expression.getText();
      if (!ANOTHER.test(of) && !(name === SAVES && of === "body") && !through(n)) say(n.parent);
    } else if (ts.isElementAccessExpression(n) && ts.isStringLiteral(n.argumentExpression) && n.argumentExpression.text === "hub") say(n.parent);
    // Taken out by name: `const { hub } = home.user`. (A part's own props are another thing: what the couch's read said.)
    else if (ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent) && (n.propertyName ?? n.name).getText() === "hub" && ts.isVariableDeclaration(n.parent.parent)) say(n.parent.parent);
    else if ((ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) && /\buser_settings\b/.test(n.getText()) && /\bhub\b/.test(n.getText()) && !ASKS.includes(name)) say(n);
    ts.forEachChild(n, walk);
  })(ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, name.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX));
  return found;
}

test("nobody reads what's kept for it but through that", () => {
  const files = [];
  (function walk(dir) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      // The labs (src/new/dev) have a hub of their own, and aren't in the app.
      if (f.isDirectory()) f.name === "dev" || walk(p);
      else if (/\.(ts|tsx|js)$/.test(f.name) && /\bhub\b/.test(fs.readFileSync(p, "utf8"))) files.push(path.relative(ROOT, p).replace(/\\/g, "/"));
    }
  })(path.join(ROOT, "src"));
  assert.ok(files.includes("src/new/data.ts") && ASKS.every((f) => files.includes(f)), "the ones that do are among them");
  assert.deepEqual(files.flatMap((f) => loose(f, fs.readFileSync(path.join(ROOT, f), "utf8"))), [], "ask onNewHome(...) (src/lib/hub/whose.ts), or useNewHome() on a screen");
});

test("a read of its own is caught, however it's written; the one function, and handing it on, aren't", () => {
  for (const wrong of [
    'const on = home.user.hub === "channels";',
    'if (me.hub !== "today") go();',
    "const old = !me?.hub;",
    "const on = (home ? home.user.hub : me.hub) === \"channels\";",
    "const kept = rows[0]?.hub ?? null;",
    "const { hub } = home.user;",
    "const { hub: mine } = useMe();",
    'const on = user["hub"];',
    'pool.query("SELECT hub FROM user_settings WHERE user_id = $1", [id]);',
    "pool.query(`SELECT s.hub, s.colour FROM user_settings s WHERE s.user_id = $1 AND ${more}`);",
    "go(me.hub);",
  ])
    assert.equal(loose("src/new/zt.tsx", wrong).length, wrong.includes("(home ?") ? 2 : 1, wrong);
  for (const right of [
    "const on = onNewHome(me.hub);",
    "const on = onNewHome(home ? home.user.hub : me?.hub);",
    "const me = { id, hub: face?.hub ?? null };",
    "const user = { hub: (rows[0]?.hub as string | null) ?? null };",
    "const part = cardOf(g)?.list.hub;",
    "const { data: hub } = useCouchHub(id);",
    "// home.user.hub is null for nearly everybody",
    'const KEY = "gys.hub-lean";',
  ])
    assert.deepEqual(loose("src/new/zt.tsx", right), [], right);
});
