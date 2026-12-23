// Dev-only: how well a small, free model answers show calls from a live episode thread (docs/PLAN-show-calls.md step 7; the rules:
// src/lib/game/thread-calls.ts). A real episode's Reddit thread (found and read by the app's own reader, src/lib/server/reddit.ts, into
// the local database's kept copy) is replayed as the worker would read it live: for each call, from the moment it's made, every
// --every minutes the comments since the last read go to the model in batches, which only labels each (reaction, prediction or other,
// and which answer it names); the rules decide, and two reads in a row agreeing settles it. Scored against research's accepted results
// in a production backup. Zero cost: llama.cpp on this machine (~/local-llm, the writer work's runtime and models).
//
//   node scripts/dev-test/thread-measure.js [--model=Qwen3.5-2B-Q4_K_M.gguf] [--every=2] [--min=3] [--share=0.75] [--segments] [--cpu] [--port=8099]
//        [--case=E10] [--dump] [--threads=4] [--batch=40] [--one=5] [--all-comments] [--page=codes|lines|reactions] [--backup=backups/prod-2026-12-02-1155] [--out=<dir>]
//
// Only comments made while the episode airs are read (the user, 2026-12-02: nothing after it ends). --batch is how many comments go
// to the model in one query (more context a query; a 3-minute read is often one query). Each call is settled two ways from the same
// labels: two reads in a row agreeing (the rule today), and --one=N, a single read settling it when N or more reactions name one
// answer and none another. Each reports its lag: minutes from the moment the thread knew it (the deciding reaction) to the answer
// being ready (that read's time plus the model's time on it). The user's goal: the model answers within a minute of a read, at
// most about 5 minutes after it happened.
//
// Speed-ups for a 4-core server with no card: only comments naming one of the call's answers go to the model (thread-calls
// namesSomeone; --all-comments sends every one), and --page picks what the model writes: "codes" (a short code a comment, "12 W3":
// the default), "lines" (a line of words a comment, "12: won Mike Pinsky": the first measures), or "reactions" (only the reactions,
// then "done": fastest, but on Survivor 51 E10 it left out the few reactions a thin call had, and decided nothing).
//
// The case is Survivor 51 Episode 10 (r/survivor's "Survivor 51 | E10 | Eastern Time Discussion", aired 2026-11-25 8 PM Eastern):
// a reward, two immunity winners and a double boot. Add cases to CASES. Needs REDDIT_CLIENT_ID in .env.local and the local database
// (only reddit_threads / reddit_comments are written: the kept copy the app keeps anyway). Starts llama-server if none answers on the
// port, and stops the one it started.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const MODEL = opt("model", "Qwen3.5-2B-Q4_K_M.gguf");
const EVERY = Number(opt("every", "2")) * 60_000;
const PORT = Number(opt("port", "8099"));
const CPU = args.includes("--cpu");
// CPU threads: 4 by default, the free always-on VM's cores (an Oracle A1). This PC's cores are faster than its Arm ones: a best case.
const THREADS = opt("threads", "4");
const BACKUP = opt("backup", "backups/prod-2026-12-02-1155");
const OUT = opt("out", path.join(os.tmpdir(), "thread-measure"));
const MIN_REACTIONS = Number(opt("min", "3"));
const SHARE = Number(opt("share", "0.75"));
const BATCH = Number(opt("batch", "40"));
const ONE = Number(opt("one", "5"));
const NAMED_ONLY = !args.includes("--all-comments");
const PAGE = opt("page", "codes");
if (!["codes", "lines", "reactions"].includes(PAGE)) throw new Error(`--page is codes, lines or reactions, not ${PAGE}`);
// Name the episode's winner segments in the labels ("won reward", "won immunity"): off by default (it confused Qwen3.5 2B: 0 right).
const SEGMENTS = args.includes("--segments");
// Print every reaction a read found (who, and the comment): for finding why a call went the way it did.
const DUMP = args.includes("--dump");
// Only the cases whose name has this in it ("E10").
const ONLY_CASE = opt("case", "");
const LLM = path.join(os.homedir(), "local-llm");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(root, "db", "after-now.js") } });
const R = jiti("../../src/lib/server/reddit.ts");
const T = jiti("../../src/lib/game/thread-calls.ts");
const { pool } = jiti("../../src/lib/server/db.ts");
const MIN = 60_000;

const CASES = [
  {
    name: "Survivor 51 E10",
    sub: "survivor",
    show: "Survivor",
    season: 51,
    episode: 10,
    airAt: Date.parse("2026-11-26T01:00:00Z"),
    runtimeMin: 90,
    wins: ["Reward challenge", "Immunity challenge"],
    calls: [
      { question: "Who wins the reward challenge?", event: "the reward challenge", segment: "Reward challenge", madeAtMin: 8, truth: ["rewardWin"] },
      { question: "Who wins individual immunity?", event: "the individual immunity challenge", segment: "Immunity challenge", madeAtMin: 25, truth: ["individualImmunity"] },
      { question: "Who's voted out?", event: "the vote at Tribal Council (who is voted out)", madeAtMin: 45, truth: ["elimination"] },
    ],
  },
  {
    name: "Survivor 51 E9",
    sub: "survivor",
    show: "Survivor",
    season: 51,
    episode: 9,
    airAt: Date.parse("2026-11-19T01:00:00Z"),
    runtimeMin: 90,
    wins: ["Reward challenge", "Immunity challenge"],
    calls: [{ question: "Who wins individual immunity?", event: "the individual immunity challenge", segment: "Immunity challenge", madeAtMin: 20, truth: ["individualImmunity"] }],
  },
  {
    name: "Survivor 51 E7",
    sub: "survivor",
    show: "Survivor",
    season: 51,
    episode: 7,
    airAt: Date.parse("2026-11-05T01:00:00Z"),
    runtimeMin: 90,
    wins: ["Reward challenge", "Immunity challenge"],
    calls: [
      { question: "Who wins individual immunity?", event: "the individual immunity challenge", segment: "Immunity challenge", madeAtMin: 20, truth: ["individualImmunity"] },
      { question: "Who's voted out?", event: "the vote at Tribal Council (who is voted out)", madeAtMin: 50, truth: ["elimination"] },
    ],
  },
];

// ---------- the model ----------

const call = async (method, p, body) => {
  const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
let child = null;
async function startServer() {
  const up = await call("GET", "/health").catch(() => null);
  if (up && up.status === 200) return;
  const exe = path.join(LLM, CPU ? "llama-cpu" : "llama-cuda", "llama-server.exe");
  child = spawn(exe, ["-m", path.join(LLM, "models", MODEL), "--port", String(PORT), "-c", "16384", ...(CPU ? ["-t", THREADS, "-ngl", "0"] : ["-ngl", "99"]), "--no-webui"], { stdio: "ignore" });
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const h = await call("GET", "/health").catch(() => null);
    if (h && h.status === 200) return;
  }
  throw new Error("llama-server didn't come up");
}
let template = null;
async function wrap(user) {
  if (!template) {
    const t = await call("POST", "/apply-template", { messages: [{ role: "user", content: "\u0002USER\u0002" }], chat_template_kwargs: { enable_thinking: false } });
    const [before, after] = String(t.body.prompt || "\u0002USER\u0002").split("\u0002USER\u0002");
    template = { before, after };
  }
  return `${template.before}${user}${template.after}`;
}
async function label(question, options, show, event, wins, comments) {
  const q = { question, options, show, event, wins };
  const prompt = await wrap(PAGE === "codes" ? T.codesPrompt(q, comments) : T.labelPrompt(q, comments, PAGE === "reactions"));
  const t0 = Date.now();
  const grammar = PAGE === "codes" ? T.codesGrammar(options, comments.length) : PAGE === "reactions" ? T.reactionsGrammar(options, comments.length) : T.labelGrammar(options, comments.length, wins);
  const r = await call("POST", "/completion", { prompt, grammar, n_predict: comments.length * 14 + 20, temperature: 0, top_k: 1, cache_prompt: false });
  const text = String(r.body.content || "");
  return { labels: PAGE === "codes" ? T.parseCodes(text, comments, options) : T.parseLabels(text, comments, options, wins), ms: Date.now() - t0 };
}

// ---------- research's truth, and who's in ----------

function truthOf(c) {
  const load = (f) => {
    const j = JSON.parse(fs.readFileSync(path.join(BACKUP, f), "utf8"));
    return Array.isArray(j) ? j : j.rows || j.data || [];
  };
  const show = load("shows.json").find((s) => s.name.toLowerCase() === c.show.toLowerCase());
  const season = load("show_seasons.json").find((s) => s.show_id === show.id && s.season_number === c.season);
  const decisions = load("season_decisions.json").filter((d) => d.season_id === season.id && d.status === "accepted");
  const out = new Set(decisions.filter((d) => d.kind === "elimination" && d.episode_number < c.episode).map((d) => d.castaway_name));
  const cast = load("season_cast.json").filter((p) => p.season_id === season.id && !out.has(p.name)).map((p) => p.name).sort();
  const ep = decisions.filter((d) => d.episode_number === c.episode);
  return { cast, ep };
}

// ---------- the replay ----------

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await startServer();
  const report = [];
  try {
    for (const c of CASES.filter((x) => x.name.includes(ONLY_CASE))) {
      const { cast, ep } = truthOf(c);
      const thread = await R.findEpisodeThread(c.sub, c.airAt, c.episode);
      if (!thread) {
        console.log(`\n== ${c.name}: no thread found`);
        continue;
      }
      // The episode's thread into the kept copy first (the app's reader, a few asks a read), then the replay reads from it.
      const end = c.airAt + c.runtimeMin * MIN;
      for (let i = 0, had = -1; i < 90; i++) {
        await R.windowComments(thread, c.airAt, end);
        const { rows } = await pool.query("SELECT count(*)::int AS n FROM reddit_comments WHERE thread_id = $1", [thread.id]);
        if (rows[0].n === had) break;
        had = rows[0].n;
      }
      const { rows: kept } = await pool.query("SELECT id, extract(epoch FROM at) * 1000 AS at, body FROM reddit_comments WHERE thread_id = $1 AND at BETWEEN to_timestamp($2 / 1000.0) AND to_timestamp($3 / 1000.0) ORDER BY at", [thread.id, c.airAt, end]);
      const comments = kept.map((x) => ({ id: x.id, atMs: Math.round(Number(x.at)) - c.airAt, body: x.body }));
      console.log(`\n== ${c.name}: "${thread.title}", ${comments.length} comments in the episode`);
      for (const q of c.calls) {
        const truth = [...new Set(ep.filter((d) => q.truth.includes(d.kind === "elimination" ? "elimination" : d.event_type)).map((d) => d.castaway_name))];
        const labels = [];
        let prev = null;
        let decided = null;
        let one = null;
        const readSecs = [];
        let modelMs = 0;
        let reads = 0;
        let asked = 0;
        // The slowest read (one window's batches together) and how many comments it had: a read must finish before the next is due.
        let slowest = { ms: 0, comments: 0 };
        for (let at = q.madeAtMin * MIN + EVERY; at <= c.runtimeMin * MIN && !decided; at += EVERY) {
          const fresh = comments.filter((x) => x.atMs > at - EVERY && x.atMs <= at && x.atMs > q.madeAtMin * MIN && (!NAMED_ONLY || T.namesSomeone(x.body, cast)));
          const readMs0 = modelMs;
          for (let i = 0; i < fresh.length; i += BATCH) {
            const got = await label(q.question, cast, c.show, q.event, SEGMENTS ? (c.wins ?? []) : [], fresh.slice(i, i + BATCH));
            labels.push(...got.labels);
            if (DUMP) {
              const part = fresh.slice(i, i + BATCH);
              got.labels.forEach((l, k) => (l.kind === "won" || l.kind === "out") && console.log(`      ${(part[k].atMs / MIN).toFixed(1)} ${l.kind} ${l.answer ?? "?"}: ${part[k].body.replace(/\s+/g, " ").slice(0, 80)}`));
            }
            modelMs += got.ms;
            asked += Math.min(BATCH, fresh.length - i);
          }
          reads++;
          const readMs = modelMs - readMs0;
          readSecs.push(readMs / 1000);
          if (readMs > slowest.ms) slowest = { ms: readMs, comments: fresh.length };
          const v = T.threadVerdict(labels, comments, { minReactions: MIN_REACTIONS, share: SHARE }, q.truth.includes("elimination") ? "out" : "won", SEGMENTS ? (q.segment ?? null) : null);
          console.log(`    read at ${at / MIN} min: ${fresh.length} comments in ${(readMs / 1000).toFixed(1)}s · so far ${v.answer ?? "no answer"} (${v.support} for, ${v.against} against)`);
          // Ready when this read's labelling is done: the lag from the deciding reaction to then.
          const ready = at + readMs;
          if (!decided && T.agreed(prev, v)) decided = { ...prev, readAtMin: at / MIN, lagMin: +((ready - prev.atMs) / MIN).toFixed(1) };
          if (ONE && !one && v.answer && v.support >= ONE && v.against === 0) {
            const t = T.threadVerdict(labels, comments, { minReactions: ONE, share: 1 }, q.truth.includes("elimination") ? "out" : "won", SEGMENTS ? (q.segment ?? null) : null);
            one = { ...v, atMs: t.atMs ?? v.atMs, readAtMin: at / MIN, lagMin: +((ready - (t.atMs ?? v.atMs)) / MIN).toFixed(1) };
          }
          prev = v.answer ? v : null;
        }
        const right = decided ? truth.includes(decided.answer) : null;
        const reactions = labels.filter((l) => (l.kind === "won" || l.kind === "out") && l.answer).length;
        const row = { case: c.name, question: q.question, truth, decided: decided?.answer ?? null, atMin: decided ? +(decided.atMs / MIN).toFixed(1) : null, settledAtMin: decided?.readAtMin ?? null, right, support: decided?.support ?? null, against: decided?.against ?? null, reactions, asked, reads, modelSec: +(modelMs / 1000).toFixed(1), slowestReadSec: +(slowest.ms / 1000).toFixed(1), slowestReadComments: slowest.comments, readsOverMinute: readSecs.filter((x) => x > 60).length, medianReadSec: +([...readSecs].sort((a, b) => a - b)[Math.floor(readSecs.length / 2)] ?? 0).toFixed(1), lagMin: decided?.lagMin ?? null, one: one ? { answer: one.answer, right: truth.includes(one.answer), support: one.support, readAtMin: one.readAtMin, lagMin: one.lagMin } : null };
        report.push(row);
        console.log(`  ${q.question} (asked at ${q.madeAtMin}:00) → ${row.decided ?? "undecided"}${row.decided ? ` at ${row.atMin} min, settled at the ${row.settledAtMin} min read (${row.support} for, ${row.against} against)` : ""} · truth ${truth.join(" / ") || "?"} · ${right === null ? "no call" : right ? "RIGHT" : "WRONG"} · ${asked} comments labelled in ${row.modelSec}s${row.lagMin !== null ? `, ready ${row.lagMin} min after the thread knew` : ""}
    one read (${ONE}+, none against): ${row.one ? `${row.one.answer} ${row.one.right ? "RIGHT" : "WRONG"} at the ${row.one.readAtMin} min read, ${row.one.lagMin} min after` : "never"}
    reads: ${reads}, median ${row.medianReadSec}s, slowest ${row.slowestReadSec}s for ${row.slowestReadComments} comments, ${row.readsOverMinute} over a minute`);
      }
    }
  } finally {
    if (child) child.kill();
    await pool.end().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, `thread-measure-${MODEL.replace(/\.gguf$/, "")}${CPU ? `-cpu${THREADS}` : ""}-every${EVERY / MIN}-batch${BATCH}${NAMED_ONLY ? "-named" : ""}-${PAGE}-min${MIN_REACTIONS}.json`), JSON.stringify({ model: MODEL, every: EVERY / MIN, batch: BATCH, one: ONE, namedOnly: NAMED_ONLY, page: PAGE, cpu: CPU, threads: CPU ? THREADS : null, minReactions: MIN_REACTIONS, share: SHARE, report }, null, 2));
  console.log(`\n${MODEL}${CPU ? " (CPU)" : ""} · at least ${MIN_REACTIONS}, ${SHARE * 100}%: ${report.filter((r) => r.right).length} right, ${report.filter((r) => r.right === false).length} wrong, ${report.filter((r) => r.right === null).length} undecided; one read: ${report.filter((r) => r.one?.right).length} right, ${report.filter((r) => r.one && !r.one.right).length} wrong · every ${EVERY / MIN} min, ${BATCH} a query${NAMED_ONLY ? ", named comments only" : ""}, the ${PAGE} page · ${OUT}`);
})().catch((e) => {
  console.error(e);
  if (child) child.kill();
  process.exitCode = 1;
});
