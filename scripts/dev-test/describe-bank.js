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
//   not-yet     the game it means isn't built yet (its gallery card has no game: coming, or needing another game set up first), and
//               the reader said it can't make that yet: the honest answer (the GPT readers only: a cant line, or production's cantYet)
//   wrong       sure on a game it doesn't mean: the worst (the person gets a game they didn't want)
//   lost        not sure, and the game it means isn't among the choices
// A change row is "got" when the reader's game (or its edit) has the change, "wrong" when it's sure without it, else "missed".
//
//   node scripts/dev-test/describe-bank.js [--reader=words|meaning|both|model|gpt|gpt-order] [--part=held|tune|all] [--choices=3] [--only=<base,...>]
//        [--json=<out>] [--fails] [--changes=off] [--bank=<file>] [--model-reader=<model.js>]
//
// --reader=model asks our fine-tuned model (the writer branch's model.js and a llama-server on this machine: in ../rfl-writer,
// node scripts/dev-test/writer-spike/llm-serve.js start --model=Qwen3.5-0.8B-writer-r4-Q4_K_M [--cpu --threads=4]), its own top
// games as the choices.
// --reader=gpt asks today's Describe request of an AI through a bot (see its section below: --bot, --provider, --gap, --log, --max);
// paced and resumable, for runs of hours (2026-12-05, the user: measure on ChatGPT through the PC's bot).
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
if (!["words", "meaning", "both", "model", "gpt", "gpt-order"].includes(READER) || !["held", "tune", "all"].includes(PART)) {
  console.error("usage: describe-bank.js [--reader=words|meaning|both|model|gpt|gpt-order] [--part=held|tune|all] [--choices=3] [--only=a,b] [--json=out] [--fails] [--bank=file] [--model-reader=model.js]");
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

/** A base the app can't make yet: its gallery card has no game (coming, or needing another game set up first). */
const notYet = (id) => !(C.baseById(id) || {}).spec;

function classOf(row, sure, guess, choices) {
  if (sure && guess === row.base) return "right";
  if (sure && (row.alsoCouldBe || []).includes(guess) && (row.voice === "vague" || row.voice === "blind")) return "should-ask";
  if (sure) return "wrong";
  return choices.includes(row.base) ? "choice" : "lost";
}

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const pad = (s, n) => String(s).padEnd(n);

// ---------- --reader=gpt: today's Describe request, asked of an AI through a bot ----------
// The request production sends (src/lib/server/game-words.ts: game-words prompt.js gamePrompt, the pack and the engine's manual with
// the capability tracker's examples), built from the bank's page (tests/fixtures/game-words/bank.js checkOpts), asked through a bot's
// /ask (--bot, default the PC's http://127.0.0.1:8765; --provider, default chatgpt; LLM_BROWSER_API_KEY from .env.local), its answer
// read by production's check (checkAnswer). The game it made is placed on the gallery's nearest bases (compare.js nearestBases): right
// when the meant base is among them. Our check's own "Which game?" (when the words named no preset) is a choice: the drafted game's
// bases and every base of each preset it offers. Paced, a pause of --gap=<min>-<max> seconds between asks (default 20-45), so a run
// is no burst; every row is kept as it lands in --log=<jsonl> (default .ui-atlas/describe-bank/gpt-<provider>.jsonl), and a re-run
// asks only the rows not in it. The held-out rows go first. --max=<n> stops after n new asks.
let GK = null;
function gptKit() {
  if (GK) return GK;
  require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
  const S = require(path.join(ROOT, "src", "lib", "game", "game-spec", "schema.js"));
  const presetBases = new Map();
  for (const b of C.BASES) {
    let preset = null;
    try {
      preset = b.spec ? (C.baseSpec(b, { from: 1, to: null }) || {}).preset || null : null;
    } catch {
      preset = null;
    }
    if (preset) presetBases.set(preset, [...(presetBases.get(preset) || []), b.id]);
  }
  const labelBases = new Map(Object.entries(S.PRESET_LABELS).map(([preset, label]) => [label, presetBases.get(preset) || []]));
  GK = {
    Words: require(path.join(ROOT, "src", "lib", "game", "game-words", "index.js")),
    Bank: require(path.join(ROOT, "tests", "fixtures", "game-words", "bank.js")),
    Cap: require(path.join(ROOT, "src", "lib", "game", "game-spec", "capabilities.js")),
    tracker: require(path.join(ROOT, "tests", "fixtures", "engine-capabilities.json")),
    K: require("./writer-spike/compare.js"),
    labelBases,
  };
  return GK;
}
function gptPrompt(row) {
  const { Words, Bank, Cap, tracker } = gptKit();
  const ctx = Bank.ctxOf(row.page);
  const opts = { ...Bank.checkOpts(row.page, row.words, ctx), kind: "show" };
  const manual = Words.manualFor(ctx, { kind: "show", examples: Cap.rowsOf(tracker), show: row.page.show, games: [] });
  return { prompt: Words.gamePrompt({ pack: opts.pack, manual, words: row.words }), opts };
}
async function gptAsk(prompt) {
  const bot = opt("bot", "http://127.0.0.1:8765");
  const t0 = Date.now();
  try {
    const res = await fetch(`${bot}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-API-Key": process.env.LLM_BROWSER_API_KEY || "" },
      body: JSON.stringify({ provider: opt("provider", "chatgpt"), prompt, search: false, max_wait: 300 }),
      signal: AbortSignal.timeout(340_000),
    });
    const b = await res.json().catch(() => ({}));
    return { answer: res.ok && b.response ? b.response : null, provider: b.provider || null, detail: b.detail || (res.ok ? null : `HTTP ${res.status}`), seconds: (Date.now() - t0) / 1000 };
  } catch (e) {
    return { answer: null, provider: null, detail: e && e.message, seconds: (Date.now() - t0) / 1000 };
  }
}
/**
 * The class of a GPT reader's answer, both requests alike: a sure game is placed on the gallery's nearest bases (and the base it
 * named, for the small ask); cant is what it said it can't make yet. A game it means that isn't built yet, said so: not-yet, the
 * honest answer, whatever else came with it.
 */
function gptClass(row, sure, nearest, choices, cant) {
  if (cant.length && notYet(row.base) && !(sure && nearest.includes(row.base)) && !choices.includes(row.base)) return "not-yet";
  if (sure) return nearest.includes(row.base) ? "right" : (row.voice === "vague" || row.voice === "blind") && nearest.some((b) => (row.alsoCouldBe || []).includes(b)) ? "should-ask" : "wrong";
  return choices.includes(row.base) ? "choice" : "lost";
}
function gptVerdict(row, result) {
  const { K, labelBases } = gptKit();
  const nearest = result && result.spec ? [...K.nearestBases(result.spec)] : [];
  const which = ((result && result.ask) || []).find((a) => a.part === "preset" && /which game/i.test(a.question || ""));
  // Playable as Describe's result screen counts it (describe.tsx Heard): a game, its sentence, no problems; a question about a detail
  // ("Just tonight's episode, or the rest of the season?": state "ask") is One thing to settle, not doubt about which game.
  const playable = !!(result && result.spec && result.describe && !(result.problems || []).length);
  const choices = which ? [...new Set([...nearest, ...(which.options || []).flatMap((l) => labelBases.get(l) || [])])] : [];
  const sure = playable && !which;
  const guess = nearest.includes(row.base) ? row.base : nearest[0] || null;
  // What it said it can't make yet; the check's own filler for an answer with no game in it isn't the bot saying so.
  const cant = ((result && result.cantYet) || []).filter((c) => c.why !== "The bot found no game in it").map((c) => `${c.what} | ${c.why}`);
  return { sure, guess, nearest, choices, cls: gptClass(row, sure, nearest, choices, cant), cant, state: result ? result.state : "no answer", asked: which ? which.options : null };
}
// --reader=gpt-order: Describe's small ask (writer-spike/gpt-order.js, PLAN-describe-anything.md D3): GPT picks from the gallery's
// menu, or offers a choice; its answer is built through the catalog. Same bot, pacing and log as gpt; its own log file.
let GO = null;
const gptOrder = () => (GO = GO || require("./writer-spike/gpt-order.js"));
/** A row's request and its answer's verdict, for the gpt readers: today's request (gpt) or the small ask (gpt-order). */
function gptCase(row) {
  if (READER === "gpt-order") {
    const pg = pageFor(row.page);
    return {
      prompt: gptOrder().prompt(row.words, pg),
      verdict: (answer) => {
        const r = gptOrder().read(answer, pg);
        // Placed as today's request's game is: the game it built, on the gallery's nearest bases (a Fantasy league ordered with
        // teams is the Team battle card's game), and the base it named.
        const named = r.order ? r.order.base : null;
        const nearest = [...new Set([...(named ? [named] : []), ...(r.spec ? gptKit().K.nearestBases(r.spec) : [])])];
        const guess = nearest.includes(row.base) ? row.base : named;
        const cant = (r.cant || []).map((c) => `${c.what} | ${c.why}`);
        return { sure: r.sure, guess, nearest, choices: r.choices, cls: gptClass(row, r.sure, nearest, r.choices, cant), cant, state: r.fit || "unreadable", asked: r.or && r.or.length ? r.or.map((o) => o.base) : null };
      },
    };
  }
  const { prompt, opts } = gptPrompt(row);
  return { prompt, verdict: (answer) => gptVerdict(row, answer ? gptKit().Words.checkAnswer(answer, opts) : null) };
}
async function gptRows(rows) {
  require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true }); // the bot's key (LLM_BROWSER_API_KEY)
  const log = opt("log", path.join(ROOT, ".ui-atlas", "describe-bank", `${READER}-${opt("provider", "chatgpt")}.jsonl`));
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const done = new Map();
  if (fs.existsSync(log))
    for (const line of fs.readFileSync(log, "utf8").split("\n")) {
      try {
        const x = JSON.parse(line);
        if (x && x.id && x.answered) done.set(x.id, x);
      } catch {
        /* a partial last line: asked again */
      }
    }
  const [gmin, gmax] = opt("gap", "20-45").split("-").map(Number);
  // --report: no asking, the log's answers scored again (each verdict is worked out afresh from the raw answer, so a change to the
  // scoring reaches answers already in the log).
  const max = args.includes("--report") ? 0 : Number(opt("max", "0")) || Infinity;
  const order = [...rows.filter((r) => r.held), ...rows.filter((r) => !r.held)];
  const want = opt("provider", "chatgpt");
  let asked = 0;
  let fellBack = 0;
  for (const row of order) {
    if (done.has(row.id) || asked >= max) continue;
    // Three answers in a row from the bot's fallback (its ChatGPT failing): stop rather than spend the run on another AI.
    if (fellBack >= 3) {
      console.log(`stopped: the last 3 were answered by the bot's fallback, not ${want}; fix ${want} and run again (it resumes)`);
      break;
    }
    if (asked) await new Promise((r) => setTimeout(r, 1000 * (gmin + Math.random() * Math.max(0, gmax - gmin))));
    asked++;
    const kase = gptCase(row);
    const a = await gptAsk(kase.prompt);
    // An answer from another AI (the bot's fallback) is kept in the log but doesn't count: the row is asked again next run.
    const ours = !!a.answer && (!a.provider || a.provider === want);
    fellBack = a.answer && !ours ? fellBack + 1 : 0;
    const v = kase.verdict(a.answer);
    const entry = { id: row.id, base: row.base, voice: row.voice, page: row.page.show, words: row.words, held: !!row.held, answered: ours, provider: a.provider, seconds: Math.round(a.seconds), detail: a.detail, ...v, answer: a.answer };
    if (ours) done.set(row.id, entry);
    fs.appendFileSync(log, JSON.stringify(entry) + "\n");
    console.log(`${pad(done.size, 4)} ${pad(row.id, 26)} ${pad(a.provider || "-", 8)} ${pad(`${Math.round(a.seconds)}s`, 6)} ${pad(v.cls, 11)} ${v.nearest.slice(0, 3).join(",")}${a.detail ? `  (${String(a.detail).slice(0, 80)})` : ""}`);
  }
  // Every answer scored afresh from its raw text (the scoring may have changed since it was logged).
  return rows.filter((r) => done.has(r.id)).map((r) => {
    const e = done.get(r.id);
    return { ...e, ...gptCase(r).verdict(e.answer) };
  });
}

(async () => {
  const bank = JSON.parse(fs.readFileSync(BANK, "utf8"));
  const inPart = (r) => PART === "all" || (PART === "held" ? r.held : !r.held);
  const rows = bank.rows.filter((r) => inPart(r) && (!ONLY || ONLY.has(r.base)));
  const results = READER.startsWith("gpt") ? await gptRows(rows) : [];
  for (const row of READER.startsWith("gpt") ? [] : rows) {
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
  if (CHANGES && !READER.startsWith("gpt")) {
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
  const CLS = ["right", "choice", "not-yet", "should-ask", "wrong", "lost"];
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

  // Bases nothing in the bank reaches: no row right, in a choice, or (a game not built yet) said so.
  const reached = new Set(results.filter((r) => r.cls === "right" || r.cls === "choice" || r.cls === "not-yet").map((r) => r.base));
  const unreached = [...new Set(results.map((r) => r.base))].filter((b) => !reached.has(b));
  console.log(`\nBases none of their descriptions reach (right, in a choice, or not yet said so): ${unreached.length ? unreached.join(", ") : "none"}`);
  const said = results.filter((r) => r.cls === "not-yet");
  if (said.length) {
    console.log(`\nSaid not yet (${said.length}): the game they mean isn't built yet, and the reader said it can't make it`);
    for (const r of said) console.log(`  ${pad(r.base, 12)} ${pad(r.voice, 7)} ${String((r.cant || [])[0] || "").slice(0, 100)}`);
  }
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
