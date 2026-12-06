// Which of Describe's bank questions real answers would ask (docs/PLAN-describe-anything.md D4b: design each question family, the
// most-asked first). For every answer in a describe-bank run's log (the small ask's: --reader=gpt-order), its game is built as
// Describe would show it (writer-spike/gpt-order.js toResult: the sure game, or a choice's closest), and the questions its words left
// open are worked out as the answer would ask them (src/new/couch/gallery-bold/open-questions.ts openQuestions: two at most, of the
// settings their words didn't give a value). Prints each question's count and share of answers, each family's, and how many answers
// ask none, one or two.
//
//   node scripts/dev-test/open-questions-asked.js [--log=.ui-atlas/describe-bank/gpt-order-chatgpt.jsonl] [--json=<out>]
//
// Needs the repo and the run's log only (no server, no database, no AI). Seconds.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename);
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const G = require("./writer-spike/gpt-order.js");
const B = jiti(path.join(ROOT, "src", "new", "couch", "gallery-bold", "open-questions.ts"));
const { ctxOf, pageName } = require(path.join(ROOT, "scripts", "engine-capabilities.js"));

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const LOG = opt("log", path.join(ROOT, ".ui-atlas", "describe-bank", "gpt-order-chatgpt.jsonl"));
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "fixtures", "game-words", "blind-bank.json"), "utf8"));
const byId = new Map(bank.rows.map((r) => [r.id, r]));

// The pages, as describe-bank.js reads them: Survivor 51's wizard page, else the bank's own page for the show.
const S51 = path.join(ROOT, ".impeccable", "mocks", "wizard-r1", "pages", "s51.json");
const pages = new Map();
function pageFor(p) {
  const key = JSON.stringify(p);
  if (pages.has(key)) return pages.get(key);
  let pg = null;
  try {
    if (p.show === "Survivor" && Number(p.season) === 51 && fs.existsSync(S51)) {
      const raw = JSON.parse(fs.readFileSync(S51, "utf8"));
      const page = raw.wizard ? raw.wizard.page : raw.page || raw;
      pg = C.pageFacts(page, { show: "Survivor 51", cast: (page.pack && page.pack.cast) || [] });
    } else {
      const ctx = ctxOf(p);
      pg = ctx ? C.pageFacts(ctx, { show: pageName(p) || p.show }) : null;
    }
  } catch {
    pg = null;
  }
  pages.set(key, pg);
  return pg;
}

const answers = new Map();
for (const line of fs.readFileSync(LOG, "utf8").split("\n")) {
  try {
    const e = JSON.parse(line);
    if (e && e.answered) answers.set(e.id, e);
  } catch {
    /* a partial line */
  }
}

const count = new Map();
// Each question as asked (its family and words): the bank's, or one openQuestions made of several (the team: size's three as one).
const asked = new Map();
const perAnswer = [0, 0, 0];
let games = 0;
const rows = [];
for (const [id, e] of answers) {
  const row = byId.get(id);
  const pg = row && pageFor(row.page);
  if (!pg) continue;
  const res = G.toResult(e.answer, pg, e.words);
  const pick = (res.choices || []).find((o) => o.state === "plays" && o.spec);
  const spec = pick ? pick.spec : res.spec;
  if (!spec) continue;
  games++;
  const qs = B.openQuestions(C, spec, pg, (pick ? pick.set : res.set) || []);
  perAnswer[qs.length]++;
  for (const q of qs) {
    count.set(q.key, (count.get(q.key) || 0) + 1);
    if (!asked.has(q.key)) asked.set(q.key, { family: q.family, ask: q.ask });
  }
  rows.push({ id, base: pick ? pick.base : null, asked: qs.map((q) => q.key) });
}

const pct = (n) => `${Math.round((100 * n) / Math.max(1, games))}%`;
console.log(`${answers.size} answers in the log; ${games} with a game to show\n`);
const families = new Map();
for (const [key, n] of count) {
  const f = asked.get(key).family;
  families.set(f, (families.get(f) || 0) + n);
}
console.log("By family (questions asked, across all answers):");
for (const [f, n] of [...families].sort((a, b) => b[1] - a[1])) console.log(`  ${f.padEnd(9)} ${String(n).padStart(4)}`);
console.log("\nBy question:");
for (const [key, n] of [...count].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)} ${pct(n).padStart(5)}  ${asked.get(key).family.padEnd(8)} ${key.padEnd(20)} ${asked.get(key).ask}`);
console.log(`\nAnswers asking none: ${perAnswer[0]} · one: ${perAnswer[1]} · two: ${perAnswer[2]}`);
const out = opt("json", "");
if (out) fs.writeFileSync(out, JSON.stringify({ log: LOG, games, families: Object.fromEntries(families), questions: Object.fromEntries(count), perAnswer, rows }, null, 1));
