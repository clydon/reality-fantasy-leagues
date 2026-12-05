// The blind bank's scorer (docs/PLAN-describe-anything.md D1): how well a reader turns the words people who don't know the app type
// into the game they mean, or into a fair "did you want this, or that?". The bank (tests/fixtures/game-words/blind-bank.json) has
// four descriptions of every gallery base, one in each voice (plain, casual, vague, blind), and requests for every change (a new
// game that needs it, an edit to a game someone has), each keyed by hand with what it means and what else a fair reader could take
// it for (alsoCouldBe).
//
// The cascade it measures, cheapest first: the reader's game when it's sure; else a choice of the top CHOICES games the meaning
// reader ranks (the app's own bge-small embeddings, db/embeddings.js), the no-AI stand-in for "did you want this, or that?". Later
// readers (our model, GPT) plug in as --reader values. Each base row's class:
//   right       sure, and the game it means
//   choice      not sure, and the game it means is among the choices
//   should-ask  sure on a game the words could fairly mean (alsoCouldBe) when the voice is vague or blind: a choice was better
//   wrong       sure on a game it doesn't mean: the worst (the person gets a game they didn't want)
//   lost        not sure, and the game it means isn't among the choices
// A change row is "got" when the reader's game (or its edit) has the change, "wrong" when it's sure without it, else "missed".
//
//   node scripts/dev-test/describe-bank.js [--reader=words|meaning|both|model] [--part=held|tune|all] [--choices=3] [--only=<base,...>]
//        [--json=<out>] [--fails] [--changes=off] [--bank=<file>] [--model-reader=<model.js>]
//
// --reader=model asks our fine-tuned model (the writer branch's model.js and a llama-server on this machine: in ../rfl-writer,
// node scripts/dev-test/writer-spike/llm-serve.js start --model=Qwen3.5-0.8B-writer-r4-Q4_K_M [--cpu --threads=4]), its own top
// games as the choices.
//
// Needs: the repo only (the meaning reader's model is on disk in .models/; meaning.js blocks the network). No database, no server.
// About a minute with the meaning reader's first load.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the writer spike it drives */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const { ctxOf, pageName } = require(path.join(ROOT, "scripts", "engine-capabilities.js"));
const W = require("./writer-spike/words.js");
const O = require("./writer-spike/order.js");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const a = args.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
/** --bank=<file>: another bank in the same shape, like the sealed set of what people typed on the live site (kept out of the repo). */
const BANK = opt("bank", path.join(ROOT, "tests", "fixtures", "game-words", "blind-bank.json"));
const READER = opt("reader", "words");
const PART = opt("part", "all");
const CHOICES = Number(opt("choices", "3"));
const ONLY = opt("only", null) ? new Set(opt("only", "").split(",")) : null;
const FAILS = args.includes("--fails");
const CHANGES = opt("changes", "on") !== "off";
if (!["words", "meaning", "both", "model"].includes(READER) || !["held", "tune", "all"].includes(PART)) {
  console.error("usage: describe-bank.js [--reader=words|meaning|both|model] [--part=held|tune|all] [--choices=3] [--only=a,b] [--json=out] [--fails] [--bank=file] [--model-reader=model.js]");
  process.exit(2);
}

// ---------- pages (as writer-eval.js reads them) ----------

const LAST = "<last season's game>";
const S51_FILE = path.join(ROOT, ".impeccable", "mocks", "wizard-r1", "pages", "s51.json");
const PAGES = new Map();
function pageFor(p) {
  const key = JSON.stringify(p);
  if (PAGES.has(key)) return PAGES.get(key);
  let pg = null;
  if (p.show === "Survivor" && Number(p.season) === 51 && fs.existsSync(S51_FILE)) {
    const raw = JSON.parse(fs.readFileSync(S51_FILE, "utf8"));
    const page = raw.wizard ? raw.wizard.page : raw.page || raw;
    pg = C.pageFacts(page, { show: "Survivor 51", lastSeason: LAST, cast: (page.pack && page.pack.cast) || [] });
  } else {
    try {
      const ctx = ctxOf(p);
      pg = ctx ? C.pageFacts(ctx, { show: pageName(p) || p.show, lastSeason: LAST }) : null;
    } catch {
      pg = null;
    }
  }
  PAGES.set(key, pg);
  return pg;
}

// ---------- readers ----------

let MEANING = null;
const meaning = () => (MEANING = MEANING || require("./writer-spike/meaning.js"));
/** Our fine-tuned small model (docs/PLAN-local-game-writer.md reader 3): the writer branch's model.js, asking a llama-server on
 *  this machine (start one with that branch's llm-serve.js). --model-reader=<its model.js>, by default the rfl-writer worktree's. */
const MODEL_JS = opt("model-reader", path.join(ROOT, "..", "rfl-writer", "scripts", "dev-test", "writer-spike", "model.js"));
let MODEL = null;
const model = () => (MODEL = MODEL || require(MODEL_JS));
let BOTH = null;
async function readWith(text, pg) {
  if (READER === "words") return W.read(text, pg);
  if (READER === "meaning") return meaning().read(text, pg);
  if (READER === "model") {
    const t0 = Date.now();
    const r = await model().read(text, pg);
    return { ...r, ms: Date.now() - t0 };
  }
  BOTH = BOTH || require("./writer-spike/both.js");
  return BOTH.read(text, pg);
}
async function editWith(text, current, pg) {
  if (READER === "model") return model().edit(text, current, pg);
  if (READER === "meaning") return meaning().edit(text, current, pg);
  return W.edit(text, current, pg);
}
/** The games a choice would offer: the model's own likeliest bases (its bases(): what a "which game?" offers) when it's the reader,
 *  else the meaning reader's ranking (its trace.base, "id:score"); the reader's own guess first. */
async function choicesFor(text, pg, guess) {
  if (READER === "model") {
    const ranked = (await model().bases(text, pg, CHOICES)).map((b) => b.id);
    const out = [];
    for (const id of [guess, ...ranked]) if (id && !out.includes(id)) out.push(id);
    return out.slice(0, CHOICES);
  }
  const r = await meaning().read(text, pg);
  const ranked = ((r.trace && r.trace.base) || []).map((x) => String(x).split(":")[0]);
  const out = [];
  for (const id of [guess, ...ranked]) if (id && !out.includes(id)) out.push(id);
  return out.slice(0, CHOICES);
}

// ---------- scoring ----------

function classOf(row, sure, guess, choices) {
  if (sure && guess === row.base) return "right";
  if (sure && (row.alsoCouldBe || []).includes(guess) && (row.voice === "vague" || row.voice === "blind")) return "should-ask";
  if (sure) return "wrong";
  return choices.includes(row.base) ? "choice" : "lost";
}

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const pad = (s, n) => String(s).padEnd(n);

(async () => {
  const bank = JSON.parse(fs.readFileSync(BANK, "utf8"));
  const inPart = (r) => PART === "all" || (PART === "held" ? r.held : !r.held);
  const rows = bank.rows.filter((r) => inPart(r) && (!ONLY || ONLY.has(r.base)));
  const results = [];
  for (const row of rows) {
    const pg = pageFor(row.page);
    if (!pg) {
      results.push({ ...row, cls: "lost", sure: false, guess: null, choices: [], why: ["no page for it here"] });
      continue;
    }
    let r;
    try {
      r = await readWith(row.words, pg);
    } catch (e) {
      // A reader that throws is a bug to fix, counted apart; the row scores as lost.
      r = { sure: false, order: null, why: [`the reader crashed: ${e && e.message}`], crashed: true };
    }
    const guess = r.order ? r.order.base : null;
    const choices = r.sure ? [] : await choicesFor(row.words, pg, guess).catch(() => (guess ? [guess] : []));
    results.push({ id: row.id, base: row.base, voice: row.voice, page: row.page.show, words: row.words, held: !!row.held, sure: !!r.sure, guess, order: r.order ? O.orderLine(r.order) : null, choices, cls: classOf(row, !!r.sure, guess, choices), why: r.why || [], ...(r.crashed ? { crashed: true } : {}), ...(r.ms ? { ms: r.ms } : {}) });
  }

  // Changes: does the game read (or the edit) have the change?
  const changeResults = [];
  if (CHANGES) {
    for (const row of (bank.changes || []).filter(inPart)) {
      const pg = pageFor(row.page);
      if (!pg) continue;
      let r;
      try {
        if (row.voice === "edit") r = await editWith(row.words, { base: row.current, changes: [] }, pg);
        else r = await readWith(row.words, pg);
      } catch (e) {
        r = { sure: false, order: null, ops: [], why: [`the reader crashed: ${e && e.message}`], crashed: true };
      }
      const ids = new Set(((r.order && r.order.changes) || []).filter((c) => !c.drop).map((c) => c.id));
      for (const op of r.ops || []) if (op.change) ids.add(op.change);
      const got = ids.has(row.change);
      changeResults.push({ id: row.id, change: row.change, voice: row.voice, words: row.words, held: !!row.held, sure: !!r.sure, got, cls: got ? "got" : r.sure ? "wrong" : "missed", order: r.order ? O.orderLine(r.order) : null });
    }
  }

  // ---------- the report ----------
  const CLS = ["right", "choice", "should-ask", "wrong", "lost"];
  const count = (list) => Object.fromEntries(CLS.map((c) => [c, list.filter((x) => x.cls === c).length]));
  const line = (label, list) => {
    const k = count(list);
    return `${pad(label, 28)}${pad(list.length, 5)}${CLS.map((c) => pad(`${k[c]} ${pct(k[c], list.length)}`, 12)).join("")}`;
  };
  console.log(`\nThe blind bank, reader ${READER}${READER === "words" ? " (then the meaning reader's choices)" : ""}, part ${PART}, choices of ${CHOICES}\n`);
  console.log(`${pad("", 28)}${pad("n", 5)}${CLS.map((c) => pad(c, 12)).join("")}`);
  console.log(line("every base row", results));
  for (const v of ["plain", "casual", "vague", "blind"]) console.log(line(`  ${v}`, results.filter((r) => r.voice === v)));
  const cats = new Map(C.BASES.map((b) => [b.id, b.cat]));
  console.log("");
  for (const cat of [...new Set(C.BASES.map((b) => b.cat))]) console.log(line(`  ${cat}`, results.filter((r) => cats.get(r.base) === cat)));

  // Bases nothing in the bank reaches: no row right or in a choice.
  const reached = new Set(results.filter((r) => r.cls === "right" || r.cls === "choice").map((r) => r.base));
  const unreached = [...new Set(results.map((r) => r.base))].filter((b) => !reached.has(b));
  console.log(`\nBases none of their descriptions reach (right or in a choice): ${unreached.length ? unreached.join(", ") : "none"}`);
  const crashed = results.filter((r) => r.crashed);
  if (crashed.length) console.log(`The reader crashed on ${crashed.length}: ${crashed.map((r) => `${r.id} (${r.why[0]})`).join("; ")}`);
  const timed = results.filter((r) => r.ms);
  if (timed.length) console.log(`The reader's time an ask: median ${Math.round(timed.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(timed.length / 2)])} ms`);
  const wrong = results.filter((r) => r.cls === "wrong");
  if (wrong.length) {
    console.log(`\nSure and wrong (${wrong.length}): the person would get a game they didn't ask for`);
    for (const r of wrong) console.log(`  ${pad(r.base, 12)} ${pad(r.voice, 7)} -> ${pad(r.guess, 12)} "${r.words.slice(0, 90)}"`);
  }
  if (FAILS) {
    console.log("\nLost:");
    for (const r of results.filter((x) => x.cls === "lost")) console.log(`  ${pad(r.base, 12)} ${pad(r.voice, 7)} [${r.choices.join(", ")}] "${r.words.slice(0, 90)}"`);
  }
  if (changeResults.length) {
    const g = (list) => `${pad(list.length, 5)}got ${pad(`${list.filter((x) => x.cls === "got").length} ${pct(list.filter((x) => x.cls === "got").length, list.length)}`, 10)} wrong ${pad(`${list.filter((x) => x.cls === "wrong").length}`, 5)} missed ${list.filter((x) => x.cls === "missed").length}`;
    console.log(`\nChanges ${g(changeResults)}`);
    console.log(`  new   ${g(changeResults.filter((x) => x.voice === "new"))}`);
    console.log(`  edit  ${g(changeResults.filter((x) => x.voice === "edit"))}`);
    const never = [...new Set(changeResults.map((x) => x.change))].filter((c) => !changeResults.some((x) => x.change === c && x.cls === "got"));
    console.log(`  changes neither request reaches: ${never.length}${never.length ? ` (${never.join(", ")})` : ""}`);
  }
  const out = opt("json", null);
  if (out) {
    fs.writeFileSync(out, JSON.stringify({ reader: READER, part: PART, choices: CHOICES, at: new Date().toISOString(), rows: results, changes: changeResults }, null, 1));
    console.log(`\nwrote ${out}`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
