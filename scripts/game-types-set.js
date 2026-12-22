// Sets catalog letters in tools/game-types/catalog.cjs (the game-type plan's statuses) by module, view and state, so a lane changes
// a letter with the frame that shows it without hand-editing the V(...) strings:
//   node scripts/game-types-set.js <module>:<view>:<state>=<letter> [...]     e.g. lineup:bell:mid=B head-to-head:bell:mid=B
// Views: page tonight wa door games home bell reveal; states: before draft mid final end archived; letters B P D M -.
const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "tools/game-types/catalog.cjs");
const C = require(FILE);
const VIEWS = ["page", "tonight", "wa", "door", "games", "home", "bell", "reveal"];
const STATES = C.STATES.map((s) => s.id);
let src = fs.readFileSync(FILE, "utf8");
for (const a of process.argv.slice(2)) {
  const m = /^([\w-]+):(\w+):(\w+)=([BPDM-])$/.exec(a);
  if (!m) throw new Error(`bad ${a}`);
  const [, id, view, state, letter] = m;
  const mod = C.MODULES.find((x) => x.id === id);
  if (!mod || !VIEWS.includes(view) || !STATES.includes(state)) throw new Error(`unknown ${a}`);
  // A module's own line (a group of modules can share its id: 'answers' is both, and the group comes first).
  const at = src.indexOf(`id: '${id}', group:`);
  if (at < 0) throw new Error(`no module ${id}`);
  const s0 = src.indexOf("s: V(", at);
  const s1 = src.indexOf(")", s0);
  const strs = VIEWS.map((v) => mod.s[v]);
  const vi = VIEWS.indexOf(view);
  const si = STATES.indexOf(state);
  strs[vi] = strs[vi].slice(0, si) + letter + strs[vi].slice(si + 1);
  mod.s[view] = strs[vi];
  src = src.slice(0, s0) + `s: V(${strs.map((x) => `'${x}'`).join(", ")}` + src.slice(s1);
  console.log(`${id} ${view} ${state}: ${letter}`);
}
fs.writeFileSync(FILE, src);
