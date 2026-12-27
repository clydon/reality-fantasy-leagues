// Dev-only: a question put to a real ChatGPT signed in on this PC, never the site's paid keys. For the trials beside it (story-ask-trial.js, story-write-trial.js).
//
//   site    ChatGPT's own website, through this PC's bot (127.0.0.1:8765, LLM_BROWSER_API_KEY): what a person has. One at a time
//   codex   `codex exec`. CAREFUL: on the free plan it's one allowance a MONTH, and the live site's research runs on the same one (2026-12-26: eighteen asks took 5% of it).
//           Look at what's left first: the live bot's /health, limits.codex
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

/** The bot reads a reply's words and not where its links go, so the address is asked for as a line of code: the same string. */
async function site(prompt, { search = true } = {}) {
  const asked = prompt.replace(/^## \[Tap here to send [^\]]*\]\(THE ADDRESS\)$/m, "`THE ADDRESS` (as a line of code, not a link)");
  const r = await fetch("http://127.0.0.1:8765/ask", { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": process.env.LLM_BROWSER_API_KEY ?? "" }, body: JSON.stringify({ provider: "chatgpt", prompt: asked, search, keepalive: true }) });
  const j = JSON.parse((await r.text()).trim());
  // (Shut out of the site, the bot asks codex in its place: the allowance again.)
  if (j.provider && j.provider !== "chatgpt") console.log(`   (answered by ${j.provider}, not the site: stop here and look at the allowance)`);
  site.by = j.provider ?? null;
  return j.response ?? `NO ANSWER ${JSON.stringify(j.detail ?? j).slice(0, 200)}`;
}
const codex = (prompt) =>
  new Promise((done) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ask-chatgpt-"));
    const out = path.join(dir, "said.txt");
    const p = spawn("codex", ["--search", "exec", "-m", "gpt-6-luna", "--skip-git-repo-check", "--ephemeral", "-s", "read-only", "-C", dir, "-o", out, "-"], { shell: true, stdio: ["pipe", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    const late = setTimeout(() => p.kill(), 8 * 60_000);
    p.on("close", () => (clearTimeout(late), done(fs.existsSync(out) ? fs.readFileSync(out, "utf8") : `NO ANSWER ${err.slice(-300)}`)));
    p.stdin.end(prompt);
  });
/** The address in a reply that starts with this ask's run, as it was written: null when there's none. */
const addressIn = (said, run) => {
  const at = said.indexOf(`?r=${run}`);
  return at < 0 ? null : said.slice(at).replace(/[)`\s]+$/, "").trim();
};
module.exports = { site, codex, addressIn, by: (way) => (way === "codex" ? codex : site) };
