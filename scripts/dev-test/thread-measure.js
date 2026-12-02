// Dev-only: how well a small, free model answers show calls from a live episode thread (docs/PLAN-show-calls.md step 7; the rules:
// src/lib/game/thread-calls.ts). A real episode's Reddit thread (found and read by the app's own reader, src/lib/server/reddit.ts, into
// the local database's kept copy) is replayed as the worker would read it live: for each call, from the moment it's made, every
// --every minutes the comments since the last read go to the model in batches, which only labels each (reaction, prediction or other,
// and which answer it names); the rules decide, and two reads in a row agreeing settles it. Scored against research's accepted results
// in a production backup. Zero cost: llama.cpp on this machine (~/local-llm, the writer work's runtime and models).
//
//   node scripts/dev-test/thread-measure.js [--model=Qwen3.5-2B-Q4_K_M.gguf] [--every=2] [--min=3] [--share=0.75] [--segments] [--cpu] [--port=8099]
//        [--backup=backups/prod-2026-12-02-1155] [--out=<dir>]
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
const BACKUP = opt("backup", "backups/prod-2026-12-02-1155");
const OUT = opt("out", path.join(os.tmpdir(), "thread-measure"));
const MIN_REACTIONS = Number(opt("min", "3"));
const SHARE = Number(opt("share", "0.75"));
// Name the episode's winner segments in the labels ("won reward", "won immunity"): off by default (it confused Qwen3.5 2B: 0 right).
const SEGMENTS = args.includes("--segments");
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
  child = spawn(exe, ["-m", path.join(LLM, "models", MODEL), "--port", String(PORT), "-c", "8192", ...(CPU ? ["-t", "4"] : ["-ngl", "99"]), "--no-webui"], { stdio: "ignore" });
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
  const prompt = await wrap(T.labelPrompt({ question, options, show, event, wins }, comments));
  const t0 = Date.now();
  const r = await call("POST", "/completion", { prompt, grammar: T.labelGrammar(options, comments.length, wins), n_predict: comments.length * 14 + 20, temperature: 0, top_k: 1, cache_prompt: false });
  return { labels: T.parseLabels(String(r.body.content || ""), comments, options, wins), ms: Date.now() - t0 };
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
    for (const c of CASES) {
      const { cast, ep } = truthOf(c);
      const thread = await R.findEpisodeThread(c.sub, c.airAt, c.episode);
      if (!thread) {
        console.log(`\n== ${c.name}: no thread found`);
        continue;
      }
      // The whole thread into the kept copy first (the app's reader, a few pieces a read), then the replay reads from it.
      const end = c.airAt + (c.runtimeMin + 10) * MIN;
      for (let i = 0; i < 60; i++) {
        await R.windowComments(thread, end, end);
        const { rows } = await pool.query("SELECT backfilled_at FROM reddit_threads WHERE id = $1", [thread.id]);
        if (rows[0]?.backfilled_at) break;
      }
      const { rows: kept } = await pool.query("SELECT id, extract(epoch FROM at) * 1000 AS at, body FROM reddit_comments WHERE thread_id = $1 AND at BETWEEN to_timestamp($2 / 1000.0) AND to_timestamp($3 / 1000.0) ORDER BY at", [thread.id, c.airAt, end]);
      const comments = kept.map((x) => ({ id: x.id, atMs: Math.round(Number(x.at)) - c.airAt, body: x.body }));
      console.log(`\n== ${c.name}: "${thread.title}", ${comments.length} comments in the episode`);
      for (const q of c.calls) {
        const truth = [...new Set(ep.filter((d) => q.truth.includes(d.kind === "elimination" ? "elimination" : d.event_type)).map((d) => d.castaway_name))];
        const labels = [];
        let prev = null;
        let decided = null;
        let modelMs = 0;
        let reads = 0;
        let asked = 0;
        for (let at = q.madeAtMin * MIN + EVERY; at <= c.runtimeMin * MIN + 10 * MIN && !decided; at += EVERY) {
          const fresh = comments.filter((x) => x.atMs > at - EVERY && x.atMs <= at && x.atMs > q.madeAtMin * MIN);
          for (let i = 0; i < fresh.length; i += T.BATCH) {
            const got = await label(q.question, cast, c.show, q.event, SEGMENTS ? (c.wins ?? []) : [], fresh.slice(i, i + T.BATCH));
            labels.push(...got.labels);
            modelMs += got.ms;
            asked += Math.min(T.BATCH, fresh.length - i);
          }
          reads++;
          const v = T.threadVerdict(labels, comments, { minReactions: MIN_REACTIONS, share: SHARE }, q.truth.includes("elimination") ? "out" : "won", SEGMENTS ? (q.segment ?? null) : null);
          if (T.agreed(prev, v)) decided = { ...prev, readAtMin: at / MIN };
          prev = v.answer ? v : null;
        }
        const right = decided ? truth.includes(decided.answer) : null;
        const reactions = labels.filter((l) => (l.kind === "won" || l.kind === "out") && l.answer).length;
        const row = { case: c.name, question: q.question, truth, decided: decided?.answer ?? null, atMin: decided ? +(decided.atMs / MIN).toFixed(1) : null, settledAtMin: decided?.readAtMin ?? null, right, support: decided?.support ?? null, against: decided?.against ?? null, reactions, asked, reads, modelSec: +(modelMs / 1000).toFixed(1) };
        report.push(row);
        console.log(`  ${q.question} (asked at ${q.madeAtMin}:00) → ${row.decided ?? "undecided"}${row.decided ? ` at ${row.atMin} min, settled at the ${row.settledAtMin} min read (${row.support} for, ${row.against} against)` : ""} · truth ${truth.join(" / ") || "?"} · ${right === null ? "no call" : right ? "RIGHT" : "WRONG"} · ${asked} comments labelled in ${row.modelSec}s`);
      }
    }
  } finally {
    if (child) child.kill();
    await pool.end().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, `thread-measure-${MODEL.replace(/\.gguf$/, "")}-min${MIN_REACTIONS}.json`), JSON.stringify({ model: MODEL, every: EVERY / MIN, cpu: CPU, minReactions: MIN_REACTIONS, share: SHARE, report }, null, 2));
  console.log(`\n${MODEL}${CPU ? " (CPU)" : ""} · at least ${MIN_REACTIONS}, ${SHARE * 100}%: ${report.filter((r) => r.right).length} right, ${report.filter((r) => r.right === false).length} wrong, ${report.filter((r) => r.right === null).length} undecided · ${OUT}`);
})().catch((e) => {
  console.error(e);
  if (child) child.kill();
  process.exitCode = 1;
});
