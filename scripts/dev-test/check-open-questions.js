// Dev-only check: every setting Describe's answer can ask about has a designed question (docs/PLAN-describe-anything.md Decided 7,
// the user 2026-12-05: "the questions the ai can ask back ... can essentially live in a bank ... each question can be well thought out
// and designed"). The bank is src/new/couch/gallery-bold/open-questions.ts; the settings are the catalog's (src/lib/game/
// start-gallery CHANGES: each change's main controls, the ones not under More). Fails on:
//   - a main setting, in a row Describe asks about (open-questions.ts ASKED_ROWS: every row but the details), with no question;
//   - a question for a setting the catalog doesn't have (renamed or gone);
//   - a question that isn't a question (no "?"), a rank outside 1-2, or no family (its design round: PLAN-describe-anything D4b).
// So a new change, or a new control on one, can't reach Describe without its question written once.
//
//   node scripts/dev-test/check-open-questions.js
//
// Needs the repo only (no server, no database). Seconds.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename);
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const B = jiti(path.join(ROOT, "src", "new", "couch", "gallery-bold", "open-questions.ts"));

let failures = 0;
const fail = (line) => {
  failures++;
  console.log(`FAIL  ${line}`);
};

const asked = new Set(B.ASKED_ROWS);
const settings = new Map();
for (const c of C.CHANGES) {
  for (const k of (Array.isArray(c.controls) ? c.controls : []).filter((x) => !x.more)) settings.set(`${c.id}.${k.id}`, { row: c.row, label: k.label, change: c.name });
}
let covered = 0;
for (const [key, s] of settings) {
  if (!asked.has(s.row)) continue;
  if (B.OPEN_QUESTIONS[key]) covered++;
  else fail(`${key} ("${s.label}", ${s.change}, row ${s.row}) has no question in open-questions.ts`);
}
for (const [key, q] of Object.entries(B.OPEN_QUESTIONS)) {
  if (!settings.has(key)) fail(`${key}: a question for a setting the catalog doesn't have`);
  else if (!asked.has(settings.get(key).row)) fail(`${key}: its row (${settings.get(key).row}) is never asked`);
  if (!/\?$/.test(q.ask)) fail(`${key}: "${q.ask}" isn't a question`);
  if (q.rank !== 1 && q.rank !== 2) fail(`${key}: rank ${q.rank}`);
  if (!["count", "amount", "scoring", "picking", "timing"].includes(q.family)) fail(`${key}: no family (${q.family})`);
}
const never = [...settings].filter(([, s]) => !asked.has(s.row)).map(([k]) => k);
console.log(`${covered} settings with a designed question; ${never.length} in rows never asked (${never.join(", ")})`);
console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
process.exit(failures ? 1 : 0);
