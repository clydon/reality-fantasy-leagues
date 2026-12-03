// Dev-only: what the model says about one stretch of an episode thread, on each page (docs/PLAN-show-calls.md step 7; the rules:
// src/lib/game/thread-calls.ts). For finding why a call went undecided in thread-measure.js: the comments in a window, the label each
// page gave each one, side by side. Reads the local kept copy only (run thread-measure.js once first, which fills it).
//
//   node scripts/dev-test/thread-probe.js --thread="Survivor 51 | E10 |" --air=2026-11-26T01:00:00Z --from=20 --to=23
//        --question="Who wins the reward challenge?" --event="the reward challenge" --cast="Mike Pinsky,Dina ..." [--model=...]
//        [--cpu] [--port=8098] [--pages=lines,codes,reactions] [--all-comments]
//
// --cast defaults to everyone in the season still in at that episode when --season/--episode/--show are given with a backup
// (--backup=backups/prod-2026-12-02-1155). Starts llama-server if none answers on the port, and stops the one it started.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const MODEL = opt("model", "gemma-4-E4B-it-Q4_K_M.gguf");
const PORT = Number(opt("port", "8098"));
const CPU = args.includes("--cpu");
const PAGES = opt("pages", "lines,codes,reactions").split(",");
const MIN = 60_000;
const LLM = path.join(os.homedir(), "local-llm");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(root, "db", "after-now.js") } });
const T = jiti("../../src/lib/game/thread-calls.ts");
const { pool } = jiti("../../src/lib/server/db.ts");

function castOf() {
  if (opt("cast")) return opt("cast").split(",").map((s) => s.trim());
  const backup = opt("backup", "backups/prod-2026-12-02-1155");
  const load = (f) => {
    const j = JSON.parse(fs.readFileSync(path.join(backup, f), "utf8"));
    return Array.isArray(j) ? j : j.rows || j.data || [];
  };
  const show = load("shows.json").find((s) => s.name.toLowerCase() === opt("show", "Survivor").toLowerCase());
  const season = load("show_seasons.json").find((s) => s.show_id === show.id && s.season_number === Number(opt("season")));
  const ep = Number(opt("episode"));
  const out = new Set(load("season_decisions.json").filter((d) => d.season_id === season.id && d.status === "accepted" && d.kind === "elimination" && d.episode_number < ep).map((d) => d.castaway_name));
  return load("season_cast.json").filter((p) => p.season_id === season.id && !out.has(p.name)).map((p) => p.name).sort();
}

const call = async (method, p, body) => {
  const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
let child = null;
async function startServer() {
  const up = await call("GET", "/health").catch(() => null);
  if (up && up.status === 200) return;
  const exe = path.join(LLM, CPU ? "llama-cpu" : "llama-cuda", "llama-server.exe");
  child = spawn(exe, ["-m", path.join(LLM, "models", MODEL), "--port", String(PORT), "-c", "16384", ...(CPU ? ["-t", "4", "-ngl", "0"] : ["-ngl", "99"]), "--no-webui"], { stdio: "ignore" });
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const h = await call("GET", "/health").catch(() => null);
    if (h && h.status === 200) return;
  }
  throw new Error("llama-server didn't come up");
}

(async () => {
  const cast = castOf();
  const air = Date.parse(opt("air"));
  const { rows } = await pool.query(
    "SELECT c.id, extract(epoch FROM c.at) * 1000 AS at, c.body FROM reddit_comments c JOIN reddit_threads t ON t.id = c.thread_id WHERE t.title ILIKE $1 AND c.at BETWEEN to_timestamp($2 / 1000.0) AND to_timestamp($3 / 1000.0) ORDER BY c.at",
    [`${opt("thread")}%`, air + Number(opt("from")) * MIN, air + Number(opt("to")) * MIN],
  );
  const comments = rows.map((x) => ({ id: x.id, atMs: Math.round(Number(x.at)) - air, body: x.body })).filter((x) => args.includes("--all-comments") || T.namesSomeone(x.body, cast));
  await startServer();
  const t = await call("POST", "/apply-template", { messages: [{ role: "user", content: "\u0002USER\u0002" }], chat_template_kwargs: { enable_thinking: false } });
  const [before, after] = String(t.body.prompt || "\u0002USER\u0002").split("\u0002USER\u0002");
  const q = { question: opt("question"), options: cast, show: opt("show", "Survivor"), event: opt("event") };
  const by = {};
  try {
    for (const page of PAGES) {
      const prompt = before + (page === "codes" ? T.codesPrompt(q, comments) : T.labelPrompt(q, comments, page === "reactions")) + after;
      const grammar = page === "codes" ? T.codesGrammar(cast, comments.length) : page === "reactions" ? T.reactionsGrammar(cast, comments.length) : T.labelGrammar(cast, comments.length);
      const t0 = Date.now();
      const r = await call("POST", "/completion", { prompt, grammar, n_predict: comments.length * 14 + 20, temperature: 0, top_k: 1, cache_prompt: false });
      const text = String(r.body.content || "");
      by[page] = { labels: page === "codes" ? T.parseCodes(text, comments, cast) : T.parseLabels(text, comments, cast), sec: ((Date.now() - t0) / 1000).toFixed(1) };
    }
  } finally {
    if (child) child.kill();
    await pool.end().catch(() => {});
  }
  const short = (l) => (l.kind === "won" || l.kind === "out" ? `${l.kind} ${(l.answer || "?").split(" ")[0]}` : l.kind === "prediction" ? "guess" : "·");
  console.log(`${comments.length} comments, ${opt("from")} to ${opt("to")} min · ${PAGES.map((p) => `${p} ${by[p].sec}s`).join(" · ")}`);
  console.log(`${"min".padStart(5)}  ${PAGES.map((p) => p.padEnd(12)).join("")}comment`);
  comments.forEach((c, i) => console.log(`${(c.atMs / MIN).toFixed(1).padStart(5)}  ${PAGES.map((p) => short(by[p].labels[i]).padEnd(12)).join("")}${c.body.replace(/\s+/g, " ").slice(0, 90)}`));
  for (const p of PAGES) {
    const v = T.threadVerdict(by[p].labels, comments, T.RULE, opt("wants", "won"));
    console.log(`${p}: ${v.answer ?? "no answer"} (${v.support} for, ${v.against} against)`);
  }
})().catch((e) => {
  console.error(e);
  if (child) child.kill();
  process.exitCode = 1;
});
