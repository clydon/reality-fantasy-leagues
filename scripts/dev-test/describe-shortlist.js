// How small GPT's request could get with a shortlist, and how often the shortlist holds the game someone meant
// (docs/PLAN-describe-anything.md Decided 4: GPT gets every game in brief, the full detail only for the games the cheaper readers
// shortlisted, and their draft to correct). Every blind-bank row still goes to GPT in this shape; the saving is in its request.
//
// For each row: our model's likeliest K games (model.js bases()) and its draft (describe-cascade.js's kept answers), the meaning
// reader's ranking (writer-spike/meaning.js), and the two merged (model first, alternating). It prints:
//   - recall at k (the meant game on the shortlist) for each source, on the rows the model wasn't trained on (--split's part B and
//     the held rows) and on all rows;
//   - the request's size with a merged shortlist of k: those games in full, every other game by its name only (so GPT can still
//     leave a shortlist that missed), only the changes those games' kinds take, the questions part only for a game of questions,
//     the examples of the shortlisted games; "lean" also keeps a change's controls only when the draft named it; "others brief"
//     gives every other game its one line (id, kind, name, plain line) instead of its name.
// Sizes are of a prototype request built from today's (src/lib/game/game-words/order prompt), measured before any of it is asked.
//
// Needs: a llama-server with our model unless every row is in --cache (as describe-cascade.js), the meaning reader's model on disk
// (.models/), and describe-cascade.js's kept answers for the drafts (--drafts, default .ui-atlas/describe-bank/cascade-<tag>.jsonl).
//   node scripts/dev-test/describe-shortlist.js --tag=r6 [--k=10] [--split=<split.json>] [--cache=<jsonl>] [--ask=off]
// The rankings are kept in --cache (default .ui-atlas/describe-bank/shortlist-<tag>.jsonl) as they land. A few minutes on the GPU.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the writer spike it drives */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const { BANK, pageFor } = require("./describe-bank-rows.js");
const G = require(path.join(ROOT, "src", "lib", "game", "game-words", "order", "index.js"));
const Menu = require(path.join(ROOT, "src", "lib", "game", "game-words", "order", "menu.js"));
const W = require("./writer-spike/words.js");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const a = args.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const TAG = opt("tag", "model");
const K = Number(opt("k", "10"));
const CACHE = opt("cache", path.join(ROOT, ".ui-atlas", "describe-bank", `shortlist-${TAG}.jsonl`));
const DRAFTS = opt("drafts", path.join(ROOT, ".ui-atlas", "describe-bank", `cascade-${TAG}.jsonl`));
const ASK = opt("ask", "on") !== "off";
const MODEL_JS = opt("model-reader", path.join(ROOT, "..", "rfl-writer", "scripts", "dev-test", "writer-spike", "model.js"));
const KS = [1, 2, 3, 4, 5, 6, 8, 10].filter((k) => k <= K);
const pad = (s, n) => String(s).padEnd(n);
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const readJsonl = (f) =>
  fs.existsSync(f)
    ? fs.readFileSync(f, "utf8").split("\n").flatMap((l) => {
        try {
          return l.trim() ? [JSON.parse(l)] : [];
        } catch {
          return [];
        }
      })
    : [];

// ---------- the rankings, asked once and kept ----------

/** Each row's rankings and our model's draft (its answer lines, model.js read's raw: what a shortlist request hands GPT to check),
 *  asked once and kept; a row kept before drafts were (2026-12-06) gets its draft added. */
async function rankings(rows) {
  const done = new Map(readJsonl(CACHE).map((x) => [x.id, x]));
  const left = rows.filter((r) => !done.has(r.id) || (!done.get(r.id).noPage && done.get(r.id).draft === undefined));
  if (left.length && !ASK) console.log(`${left.length} rows have no ranking or draft in ${CACHE} (--ask=off): left out or draftless`);
  if (left.length && ASK) {
    const M = require(MODEL_JS);
    const meaning = require("./writer-spike/meaning.js");
    const sv = await M.server();
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    let n = 0;
    for (const row of left) {
      const pg = pageFor(row.page);
      const had = done.get(row.id);
      if (had && pg) {
        const e = { ...had, draft: (await M.read(row.words, pg)).raw };
        done.set(row.id, e);
        fs.appendFileSync(CACHE, JSON.stringify(e) + "\n");
        if (++n % 25 === 0) console.log(`  ${n} of ${left.length} drafted`);
        continue;
      }
      let e = { id: row.id, model: sv.name };
      if (pg) {
        e.draft = (await M.read(row.words, pg)).raw;
        const top = await M.bases(row.words, pg, K);
        let mean = [];
        try {
          const r = await meaning.read(row.words, pg);
          mean = (r.trace && r.trace.ranked) || [];
        } catch {
          mean = [];
        }
        let w = null;
        try {
          w = W.read(row.words, pg);
        } catch {
          w = null;
        }
        e = { ...e, modelTop: top.map((t) => t.id), meaningTop: mean.slice(0, K), wordsBase: w && w.sure && w.order ? w.order.base : null };
      } else e.noPage = true;
      done.set(row.id, e);
      fs.appendFileSync(CACHE, JSON.stringify(e) + "\n");
      if (++n % 25 === 0) console.log(`  ${n} of ${left.length} ranked`);
    }
  }
  return done;
}

/** Model first, then the meaning reader, alternating; the words reader's sure game, when it has one, leads. */
function merged(x) {
  const out = [];
  const add = (id) => id && !out.includes(id) && out.push(id);
  add(x.wordsBase);
  for (let i = 0; i < K; i++) {
    add((x.modelTop || [])[i]);
    add((x.meaningTop || [])[i]);
  }
  return out;
}

// ---------- the prototype request with a shortlist ----------

const FULL = () => G.prompt("", {}).split("\n");
let SECTIONS = null;
/** Today's request, cut at its headers: what comes before the bases, the bases' lines by id, the changes by row, the questions'
 *  part, the examples. */
function sections() {
  if (SECTIONS) return SECTIONS;
  const L = FULL();
  const at = (h) => L.findIndex((l) => l.startsWith(h));
  const iB = at("BASES ("),
    iC = at("CHANGES, by row"),
    iQ = at("QUESTION KINDS"),
    iE = at("EXAMPLES (");
  const bases = new Map();
  for (const l of L.slice(iB + 1, iC)) {
    const m = l.match(/^([a-z0-9]+) \[([^\]]*)\]/);
    if (m) bases.set(m[1], { line: l, kind: m[2] });
  }
  const rows = [];
  for (const l of L.slice(iC + 1, iQ)) {
    if (!l.trim()) continue;
    if (!l.startsWith("  ")) rows.push({ head: l, changes: [] });
    else {
      const m = l.match(/^ {2}([a-z0-9]+)(?: \[([^\]]*)\])?/);
      rows[rows.length - 1].changes.push({ id: m[1], kinds: m[2] ? m[2].split("/") : null, line: l });
    }
  }
  const examples = L.slice(iE + 1).join("\n").split(/\nend\n?/).filter((b) => b.startsWith("Request:")).map((b) => `${b}\nend`);
  const exEnd = L.findIndex((l, i) => i > iE && l.startsWith("PAGE:"));
  SECTIONS = { head: L.slice(0, iB), basesHead: L[iB], bases, changesHead: L[iC], rows, questions: L.slice(iQ, iE), examplesHead: L[iE], examples, tail: exEnd };
  return SECTIONS;
}
const nameOf = (id) => (Menu.menu().bases.find((b) => b.id === id) || { name: id }).name;
/** A game in one line: its id, kind, name and plain line, without the paragraph about it or its questions. */
const briefOf = (id) => {
  const b = Menu.menu().bases.find((x) => x.id === id) || { id, name: id, plain: "" };
  const kind = (sections().bases.get(id) || {}).kind;
  return `${id}${kind ? ` [${kind}]` : ""} ${b.name}: ${b.plain}.`;
};

/** The request with `ids` in full and the draft's changes' controls (lean); every other game by its name, or by its one line
 *  (others "brief"); the page and their words as today's. */
function shortlistPrompt(words, pg, ids, draftChanges, lean, others = "names") {
  const S = sections();
  const L = [...S.head];
  L.push("Our reader shortlisted the games below as the likeliest; check them against their words. If none fits, the other games are listed by name: choose one of those instead.");
  L.push(S.basesHead);
  for (const id of ids) if (S.bases.has(id)) L.push(S.bases.get(id).line);
  const rest = [...S.bases.keys()].filter((id) => !ids.includes(id));
  if (others === "brief") L.push("OTHER BASES, in brief:", ...rest.map(briefOf));
  else L.push(`OTHER BASES (id name): ${rest.map((id) => `${id} ${nameOf(id)}`).join("; ")}.`);
  L.push("");
  const kinds = new Set(ids.map((id) => (S.bases.get(id) || {}).kind).filter(Boolean));
  L.push(S.changesHead);
  for (const r of S.rows) {
    const keep = r.changes.filter((c) => !c.kinds || c.kinds.some((k) => kinds.has(k)));
    if (!keep.length) continue;
    L.push(r.head);
    for (const c of keep) L.push(lean && !draftChanges.has(c.id) ? c.line.replace(/(:[^:]*?\.)\s.*$/, "$1") : c.line);
  }
  L.push("");
  if (kinds.has("questions")) L.push(...S.questions);
  const ex = S.examples.filter((b) => ids.some((id) => b.includes(`\nbase: ${id}\n`)));
  if (ex.length) L.push(S.examplesHead, ...ex.slice(0, 4));
  return `${L.join("\n")}\n\n${G.prompt(words, pg).slice(G.prompt(words, pg).indexOf("PAGE:"))}`;
}

// ---------- the report ----------

// describe-bank.js --reader=gpt-shortlist reads the kept rankings and drafts through these.
module.exports = { merged, readJsonl, cacheFile: (tag) => path.join(ROOT, ".ui-atlas", "describe-bank", `shortlist-${tag}.jsonl`) };

if (require.main === module) (async () => {
  const bank = JSON.parse(fs.readFileSync(opt("bank", BANK), "utf8"));
  const rows = bank.rows;
  const ranks = await rankings(rows);
  const split = opt("split", null) ? JSON.parse(fs.readFileSync(opt("split"), "utf8")) : null;
  const unseen = rows.filter((r) => ranks.has(r.id) && !ranks.get(r.id).noPage && (r.held || (split && split.B.includes(r.id))));
  const all = rows.filter((r) => ranks.has(r.id) && !ranks.get(r.id).noPage);
  const drafts = new Map(readJsonl(DRAFTS).map((x) => [x.id, x]));

  console.log(`\nShortlists on the blind bank (${TAG}; rankings kept in ${path.relative(ROOT, CACHE)})`);
  for (const [label, list] of [[split ? "rows never trained on (part B and held)" : "held rows", unseen], ["all rows", all]]) {
    console.log(`\n${label}: ${list.length}. The meant game on the shortlist of k:`);
    console.log(`${pad("", 22)}${KS.map((k) => pad(`k=${k}`, 8)).join("")}`);
    for (const [name, get] of [["our model", (x) => x.modelTop || []], ["the meaning reader", (x) => x.meaningTop || []], ["the two merged", merged]]) {
      const cells = KS.map((k) => pct(list.filter((r) => get(ranks.get(r.id)).slice(0, k).includes(r.base)).length, list.length));
      console.log(`${pad(name, 22)}${cells.map((c) => pad(c, 8)).join("")}`);
    }
  }

  // The request's size with the merged shortlist, on every row with a page.
  const today = [];
  const sizes = new Map();
  for (const r of all) {
    const pg = pageFor(r.page);
    today.push(G.prompt(r.words, pg).length);
    const d = drafts.get(r.id);
    const dc = new Set(String((d && d.order) || "").split(" ").filter((t) => /^[+-]/.test(t)).map((t) => t.slice(1).replace(/[({[].*$/, "")));
    for (const k of [3, 5, 8]) {
      const ids = merged(ranks.get(r.id)).slice(0, k);
      for (const [lean, others] of [[false, "names"], [true, "names"], [true, "brief"]]) {
        const key = `${k}${lean ? " lean" : ""}${others === "brief" ? ", others brief" : ""}`;
        if (!sizes.has(key)) sizes.set(key, []);
        sizes.get(key).push(shortlistPrompt(r.words, pg, ids, dc, lean, others).length);
      }
    }
  }
  const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const t = med(today);
  console.log(`\nThe request's size (median over ${all.length} rows; about 4 characters a token):`);
  console.log(`  today's small ask                       ${pad(t, 7)} characters, about ${Math.round(t / 4)} tokens`);
  for (const [key, xs] of sizes) {
    const m = med(xs);
    console.log(`  shortlist of ${pad(key, 26)}${pad(m, 7)} characters, about ${Math.round(m / 4)} tokens (${Math.round((100 * (t - m)) / t)}% fewer)`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
