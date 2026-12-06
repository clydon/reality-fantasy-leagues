// The cascade on the blind bank (docs/PLAN-describe-anything.md Decided 1 and 2, steps D5 and D6): our model answers first and
// keeps its game only when it passes every guard; every other row goes to GPT's small ask, whose logged answers stand in for it.
// It says how many GPT asks our model would save, and what the cascade hands people against GPT alone.
//
// The guards (Decided 2), each on the model's own answer:
//   check     the model is sure by its own reading: it said yes, the order builds, and our check passes the game
//   numbers   every number in their words is in the game (a "2" the game doesn't have means it missed something they said)
//   words     the words reader isn't sure of another game
//   doubled   no change named twice
//   line      its confidence is over a line: the least likely word it wrote (minProb), or its own probability of the game it named
//             (its likeliest bases, model.js bases()). The line is tuned on the bank's tuning rows (the lowest line that keeps no
//             wrong game there) and reported on the held rows, which tune nothing.
//
// Needs: a llama-server with our tuned model, started from the writer worktree (../rfl-writer):
//   node scripts/dev-test/writer-spike/llm-serve.js start --model=Qwen3.5-0.8B-writer-r5-Q4_K_M
// and a describe-bank.js report of the GPT reader to fall back on (its answers scored afresh, no asking):
//   node scripts/dev-test/describe-bank.js --reader=gpt-order --report --log=<the small ask's log> --json=<gpt.json>
// Then:
//   node scripts/dev-test/describe-cascade.js --gpt=<gpt.json> [--tag=r5] [--cache=<jsonl>] [--line=<minProb>|--pline=<p>]
//        [--ask=off] [--max=<n>] [--split=<split.json>] [--json=<out>] [--model-reader=<model.js>] [--bank=<file>]
// The model's answers are kept in --cache (default .ui-atlas/describe-bank/cascade-<tag>.jsonl) as they land, so a re-run asks only
// the rows not in it and the guards can be tuned with --ask=off and no server; --max=<n> asks n rows at most (a smoke run). A few
// minutes on the GPU for the 224. WRITER_LLM=<url> points model.js at another server (default http://127.0.0.1:3015). A model trained on
// some tuning rows (round 6: writer-spike/bank-pairs.js) is measured with --split=<its split.json>: the line is set on part B, the
// rows it wasn't trained on, and part A is reported apart.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the writer spike it drives */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const { BANK, pageFor, gptClass } = require("./describe-bank-rows.js");
const W = require("./writer-spike/words.js");
const O = require("./writer-spike/order.js");
const K = require("./writer-spike/compare.js");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const a = args.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const TAG = opt("tag", "model");
const CACHE = opt("cache", path.join(ROOT, ".ui-atlas", "describe-bank", `cascade-${TAG}.jsonl`));
const ASK = opt("ask", "on") !== "off";
const MAX = Number(opt("max", "0")) || Infinity;
const MODEL_JS = opt("model-reader", path.join(ROOT, "..", "rfl-writer", "scripts", "dev-test", "writer-spike", "model.js"));

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const pad = (s, n) => String(s).padEnd(n);

/** Every number in a game (its preset expanded too). */
function numbersIn(spec) {
  const out = new Set();
  const walk = (v) => {
    if (typeof v === "number") out.add(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  if (!spec) return [];
  walk(spec);
  try {
    if (spec.preset) walk(C.expand(spec));
  } catch {
    /* a preset that doesn't expand adds nothing */
  }
  return [...out];
}

// ---------- the model's answers, asked once and kept ----------

async function modelAnswers(rows) {
  const done = new Map();
  if (fs.existsSync(CACHE))
    for (const line of fs.readFileSync(CACHE, "utf8").split("\n")) {
      try {
        const x = JSON.parse(line);
        if (x && x.id) done.set(x.id, x);
      } catch {
        /* a partial last line: asked again */
      }
    }
  const left = rows.filter((r) => !done.has(r.id));
  if (left.length && !ASK) console.log(`${left.length} rows have no model answer in ${CACHE} (--ask=off): left out`);
  if (left.length && ASK) {
    const M = require(MODEL_JS);
    const sv = await M.server();
    const names = new Set([...done.values()].map((x) => x.model));
    if (names.size && !names.has(sv.name)) throw new Error(`${CACHE} holds ${[...names].join(", ")}'s answers, and the server runs ${sv.name}: use another --tag or --cache`);
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    let n = 0;
    for (const row of left.slice(0, MAX)) {
      const pg = pageFor(row.page);
      let e;
      if (!pg) e = { id: row.id, model: sv.name, noPage: true };
      else {
        const t0 = Date.now();
        const r = await M.read(row.words, pg);
        const top = await M.bases(row.words, pg, 3);
        let w = null;
        try {
          w = W.read(row.words, pg);
        } catch {
          w = null;
        }
        const spec = r.built && r.built.spec;
        e = {
          id: row.id,
          model: sv.name,
          sure: !!r.sure,
          why: r.why || [],
          fit: r.fit || null,
          guess: r.order ? r.order.base : null,
          order: r.order ? O.orderLine(r.order) : null,
          minProb: r.minProb,
          nearest: spec ? [...K.nearestBases(spec)] : [],
          specNumbers: numbersIn(spec),
          top: top.map((t) => ({ id: t.id, p: Number(t.p.toFixed(4)) })),
          wordsBase: w && w.order ? w.order.base : null,
          wordsSure: !!(w && w.sure),
          ms: Date.now() - t0,
        };
      }
      done.set(row.id, e);
      fs.appendFileSync(CACHE, JSON.stringify(e) + "\n");
      if (++n % 25 === 0) console.log(`  ${n} of ${left.length} asked`);
    }
  }
  return done;
}

// ---------- the guards ----------

function guardsFor(row, m, line) {
  const failed = [];
  if (!m || m.noPage) return ["no answer"];
  if (!m.sure) failed.push("check");
  const said = W.numbersIn(row.words);
  const has = new Set(m.specNumbers || []);
  if (said.some((n) => !has.has(n))) failed.push("numbers");
  if (m.wordsSure && m.wordsBase && m.wordsBase !== m.guess) failed.push("words");
  const named = String(m.order || "")
    .split(" ")
    .filter((t) => /^[+-]/.test(t))
    .map((t) => t.replace(/[({[].*$/, ""));
  if (new Set(named).size !== named.length) failed.push("doubled");
  if (line.minProb !== null && !(m.minProb !== null && m.minProb >= line.minProb)) failed.push("line");
  if (line.p !== null && !(pOf(m) >= line.p)) failed.push("line");
  return failed;
}
/** The model's own probability of the game it named (its likeliest bases'), 0 when it isn't among them. */
const pOf = (m) => ((m.top || []).find((t) => t.id === m.guess) || { p: 0 }).p;

/** The class of a game the model kept, placed like GPT's (the base it named and the gallery's nearest bases). */
const keptClass = (row, m) => gptClass(row, true, [...new Set([m.guess, ...(m.nearest || [])])], [], []);

// ---------- the line, tuned on the tuning rows ----------

/** The lowest line keeping no wrong game on these rows, and how many it keeps; by minProb or by the game's probability. */
function tuneLine(rows, answers, kind) {
  const val = (m) => (kind === "minProb" ? m.minProb : pOf(m));
  const sure = rows.filter((r) => {
    const m = answers.get(r.id);
    return m && !m.noPage && guardsFor(r, m, { minProb: null, p: null }).length === 0 && val(m) !== null;
  });
  const cands = [...new Set(sure.map((r) => val(answers.get(r.id))))].sort((a, b) => a - b);
  for (const L of [...cands, Infinity]) {
    const kept = sure.filter((r) => val(answers.get(r.id)) >= L);
    if (!kept.some((r) => keptClass(r, answers.get(r.id)) === "wrong")) return { line: L, kept: kept.length };
  }
  return { line: Infinity, kept: 0 };
}

// ---------- the report ----------

const CLS = ["right", "choice", "not-yet", "should-ask", "wrong", "lost"];
function table(label, list) {
  const k = Object.fromEntries(CLS.map((c) => [c, list.filter((x) => x === c).length]));
  return `${pad(label, 34)}${pad(list.length, 5)}${CLS.map((c) => pad(`${k[c]} ${pct(k[c], list.length)}`, 12)).join("")}`;
}

(async () => {
  const bank = JSON.parse(fs.readFileSync(opt("bank", BANK), "utf8"));
  const rows = bank.rows;
  const gptFile = opt("gpt", null);
  const gpt = new Map();
  if (gptFile) for (const r of JSON.parse(fs.readFileSync(gptFile, "utf8")).rows || []) gpt.set(r.id, r);
  else console.log("No --gpt report: the model alone, no cascade.");
  const answers = await modelAnswers(rows);

  // --split=<split.json> (writer-spike/bank-pairs.js's): the model was trained on part A, so the line is set on part B only.
  const split = opt("split", null) ? JSON.parse(fs.readFileSync(opt("split"), "utf8")) : null;
  const inB = split ? new Set(split.B) : null;
  const trained = split ? rows.filter((r) => split.A.includes(r.id) && answers.has(r.id)) : [];
  const tune = rows.filter((r) => !r.held && answers.has(r.id) && (!inB || inB.has(r.id)));
  const held = rows.filter((r) => r.held && answers.has(r.id));

  // Guards other than the line, on every row: what each guard catches.
  console.log(`\nOur model (${TAG}) on the blind bank: ${answers.size} answers kept in ${path.relative(ROOT, CACHE)}`);
  const ms = [...answers.values()].filter((m) => m.ms).map((m) => m.ms).sort((a, b) => a - b);
  if (ms.length) console.log(`Its time a row (an answer and its 3 likeliest games): median ${ms[Math.floor(ms.length / 2)]} ms`);
  const why = new Map();
  for (const r of [...trained, ...tune, ...held]) for (const g of guardsFor(r, answers.get(r.id), { minProb: null, p: null })) why.set(g, (why.get(g) || 0) + 1);
  console.log(`Rows each guard turns away (before the line): ${[...why].map(([g, n]) => `${g} ${n}`).join(", ") || "none"}`);

  // The line: fixed (--line / --pline) or tuned on the tuning rows.
  const fixed = opt("line", null) !== null || opt("pline", null) !== null;
  let line;
  if (fixed) line = { minProb: opt("line", null) !== null ? Number(opt("line")) : null, p: opt("pline", null) !== null ? Number(opt("pline")) : null, how: "given" };
  else {
    const a = tuneLine(tune, answers, "minProb");
    const b = tuneLine(tune, answers, "p");
    console.log(`Tuned on the ${tune.length} ${split ? "rows of part B (never trained on)" : "tuning rows"}: by its least likely word, line ${a.line === Infinity ? "none" : a.line.toFixed(4)} keeps ${a.kept}; by its game's probability, line ${b.line === Infinity ? "none" : b.line.toFixed(4)} keeps ${b.kept}`);
    line = b.kept > a.kept ? { minProb: null, p: b.line, how: "the game's probability" } : { minProb: a.line, p: null, how: "the least likely word" };
  }
  console.log(`The line: ${line.minProb !== null ? `least likely word >= ${line.minProb === Infinity ? "none kept" : line.minProb.toFixed(4)}` : ""}${line.p !== null ? `game's probability >= ${line.p === Infinity ? "none kept" : line.p.toFixed(4)}` : ""} (${line.how})`);

  const out = [];
  const parts = split
    ? [["part A (trained on)", trained], ["part B (sets the line)", tune], ["held rows", held], ["all", [...trained, ...tune, ...held]]]
    : [["tuning rows", tune], ["held rows", held], ["all", [...tune, ...held]]];
  for (const [part, list] of parts) {
    const res = list.map((r) => {
      const m = answers.get(r.id);
      const failed = guardsFor(r, m, line);
      const kept = failed.length === 0;
      const g = gpt.get(r.id);
      return { id: r.id, voice: r.voice, base: r.base, held: !!r.held, kept, failed, model: kept ? keptClass(r, m) : null, gpt: g ? g.cls : null, cascade: kept ? keptClass(r, m) : g ? g.cls : "no-gpt" };
    });
    const kept = res.filter((x) => x.kept);
    console.log(`\n${part}: ${list.length} descriptions; our model keeps ${kept.length} (${pct(kept.length, list.length)}), so GPT is asked ${list.length - kept.length}`);
    console.log(`${pad("", 34)}${pad("n", 5)}${CLS.map((c) => pad(c, 12)).join("")}`);
    console.log(table("  our model, the games it keeps", kept.map((x) => x.model)));
    if (gpt.size) {
      console.log(table("  GPT alone", res.filter((x) => x.gpt).map((x) => x.gpt)));
      console.log(table("  the cascade", res.map((x) => x.cascade)));
      for (const v of ["plain", "casual", "vague", "blind"]) console.log(table(`    ${v}`, res.filter((x) => x.voice === v).map((x) => x.cascade)));
    }
    const bad = kept.filter((x) => x.model === "wrong" || x.model === "should-ask");
    for (const x of bad) {
      const r = rows.find((y) => y.id === x.id);
      const m = answers.get(x.id);
      console.log(`    kept and ${x.model}: ${pad(r.base, 10)} ${pad(r.voice, 7)} -> ${pad(m.guess, 10)} (min ${m.minProb === null ? "-" : m.minProb.toFixed(3)}, p ${pOf(m).toFixed(3)}) "${r.words.slice(0, 80)}"`);
    }
    if (part === "all") out.push(...res);
  }
  const json = opt("json", null);
  if (json) {
    fs.writeFileSync(json, JSON.stringify({ tag: TAG, line, at: new Date().toISOString(), rows: out }, null, 1));
    console.log(`\nwrote ${json}`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
