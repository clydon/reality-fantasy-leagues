// One look, Night (light mode retired by the user, 2026-12-23), and Lock it down, the pure halves (docs/PLAN-new-design.md step 15
// part 4): nothing left that could draw a page light, a game's colour (src/new/games.ts), and the engine's competitive mode
// (GhostLogic.lockedDown: nobody new joins, and Who can join comes back as it was). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { gameColour } = jiti("../src/new/games.ts");
const StateLogic = require("../src/lib/game/state-logic.js");
const { GhostLogic } = StateLogic;

test("light mode is retired: every page's HTML is Night from the server, and nothing in the app decides otherwise", () => {
  const src = path.join(__dirname, "..", "src");
  const layout = fs.readFileSync(path.join(src, "app", "layout.tsx"), "utf8");
  assert.match(layout, /className=\{`[^`]* dark [^`]*`\}/, "<html> carries `dark` in the server's own HTML");
  const files = fs.readdirSync(src, { recursive: true }).filter((f) => /\.(ts|tsx)$/.test(f));
  for (const f of files) {
    const text = fs.readFileSync(path.join(src, f), "utf8");
    assert.ok(!/gys_theme|rfl\.theme|classList\.(toggle|remove)\("dark"|prefers-color-scheme/.test(text), `${f} still chooses a theme`);
    assert.ok(!/["'`\s]dark:[\w[-]/.test(text), `${f} still has a dark: class (there's one look: write its value plainly)`);
  }
  for (const f of ["app/globals.css", "app/(new)/new.css"]) {
    const css = fs.readFileSync(path.join(src, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/(^|\n):root \{[^}]*--(background|nd-dim):/.test(css) && !/custom-variant dark|html\.dark/.test(css), `${f} has one set of colours, said for :root and .dark together`);
  }
});

test("a game's colour: its own, or a quiet one for a game the new design doesn't know yet", () => {
  assert.equal(gameColour("Outlast"), "#f2804b");
  assert.equal(gameColour("Something new"), "var(--muted-foreground)");
});

function shared(settings = {}) {
  return StateLogic.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", ownershipMode: "shared", activeSlots: 1, benchSlots: 1, showFormat: "survivor", ...settings },
    players: [{ id: "p1", name: "Ann", color: "#111" }],
    castaways: [{ id: "a", name: "A", ownerIds: ["p1"], status: "active" }],
    episodes: [],
  });
}

test("Lock it down: nobody new joins (both designs ask allowed), and turning it off leaves Who can join as it was", () => {
  const s = shared({ joinMode: "ask" });
  assert.equal(GhostLogic.lockedDown(s), false);
  assert.equal(GhostLogic.joinMode(s), "ask");
  StateLogic.updateSettings(s, "lockedDown", true);
  assert.equal(s.settings.lockedDown, true);
  assert.equal(GhostLogic.lockedDown(s), true);
  assert.equal(GhostLogic.allowed(s), false, "classic's join code sees it closed too");
  assert.equal(GhostLogic.joinMode(s), "locked");
  assert.equal(s.settings.allowLateJoiners, undefined, "classic's own switch isn't touched");
  StateLogic.updateSettings(s, "lockedDown", false);
  assert.equal(GhostLogic.joinMode(s), "ask", "back to what Who can join said");
  assert.equal(GhostLogic.allowed(s), true);
  StateLogic.updateSettings(s, "lockedDown", "yes");
  assert.equal(s.settings.lockedDown, false, "only true locks it down");
  const open = shared();
  assert.equal(GhostLogic.joinMode(open), "open");
  StateLogic.updateSettings(open, "lockedDown", true);
  assert.equal(GhostLogic.joinMode(open), "locked", "an open game too");
});
