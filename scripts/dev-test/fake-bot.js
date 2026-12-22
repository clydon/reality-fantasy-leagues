// Dev-only: a stand-in for the ask-AI bot (llm-browser-api, src/lib/server/ask-bot.ts), so a check can drive One tap and
// the bot's scheduled runs (docs/PLAN-new-design.md step 6c) without ChatGPT or production's VM. It answers GET /health
// and POST /ask like the real one; each question is answered by the check's own `answer(prompt)` (a string, or a promise
// of one), after an optional delay, and every question asked is kept in `asked` (with `stream`: "progress" when it was
// asked to stream how far it's got, as the real bot does: halfway through the delay, half the answer's written; and
// `provider`, the AI it was asked to use: the desk's Settings › Which AI our bot asks).
//
//   const bot = await require("./fake-bot").start({ answer: (prompt) => "...", delayMs: 1500 });
//   // point the dev server at it for a request or a browser: header  x-gys-bot: bot.url   (next dev only, loopback only)
//   bot.answer = (prompt) => ...;  bot.delayMs = 0;  bot.down = true (health and asks fail);  bot.asked;  await bot.close();
//   bot.chatgptDown = true: /health says its ChatGPT is failing at the door (a log-in page) and its Codex can answer, as the
//   real bot's did on 2026-12-05 (ask-bot.ts sends an ask someone waits for straight to Codex then).
//
// No database, no server of the app's own: it's only the bot's side. The app reads the header in botFor (ask-bot.ts).
const http = require("http");

/** What kind of question a prompt is: the quick check, the full research, the schedule check, the rulebook prompt (step
 *  6c part 2: what a show change the couches confirmed adds), or Make it a game's two (step 10 part 2a): how a new show
 *  works ("setup", the rulebook prompt with no change: Check for changes on the desk asks it too) and who's in it ("cast");
 *  bingo's squares ("bingo") and their check ("bingoCheck", docs/PLAN-bingo-bank.md step 2); What scores ("scores",
 *  docs/PLAN-rulebook-research.md); what a season's people go by ("names", formats/goes-by.js). */
function kindOf(prompt) {
  if (/These are bingo squares for people watching/.test(prompt)) return "bingoCheck";
  if (/Write \d+ bingo squares/.test(prompt)) return "bingo";
  if (/Start from this skeleton/.test(prompt)) return "full";
  if (/Answer two things/.test(prompt) && /Who left the game in this episode/.test(prompt)) return "quick";
  if (/when does episode \d+ air/i.test(prompt)) return "schedule";
  if (/as a rulebook for a fantasy game/.test(prompt)) return /changed how the game is played/.test(prompt) ? "rulebook" : "setup";
  if (/which rung of the ladder below each moment stands on/.test(prompt)) return "scores";
  if (/List the full starting cast of/.test(prompt)) return "cast";
  if (/what does the show itself call them, nearly every time/.test(prompt)) return "names";
  // The Start-a-game GPT (docs/PLAN-start-a-game-gpt.md step G1): the words to a game, a typed change to one, and the
  // reliability ask for a moment the show doesn't have.
  if (/You turn the words someone typed into a game/.test(prompt)) return /THE CHANGE THEY TYPED NOW/.test(prompt) ? "gameChange" : "gameWords";
  if (/Rate how reliably research could answer it/.test(prompt)) return "momentAsk";
  // U1: several new moments rated in one ask (game-words prompt.js momentsPrompt): a JSON array, one rating each.
  if (/Rate how reliably research could answer each one/.test(prompt)) return "momentsAsk";
  // G1 part 4: a season's added moments, the short ask after the full run (db/moments-research.js).
  if (/one entry for each question by its id/.test(prompt)) return "momentsRun";
  return "other";
}

async function start(opts = {}) {
  const bot = { answer: opts.answer || (() => "{}"), delayMs: opts.delayMs ?? 0, down: false, chatgptDown: false, asked: [], url: null, busy: 0 };
  const server = http.createServer((req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.method === "GET" && req.url === "/health") {
      if (bot.down) return send(503, { status: "down" });
      const door = bot.chatgptDown
        ? { last: { chatgpt: { ok_at: new Date(Date.now() - 3600_000).toISOString(), error_at: new Date().toISOString(), error: "chatgpt: no prompt box (signed out, or a bot check?). See last-error-chatgpt.png" } }, parallel: { codex: { slots: 3, taking: 3, held: null } } }
        : {};
      return send(200, { status: "ok", busy: bot.busy ? ["chatgpt"] : [], ...door });
    }
    if (req.method === "POST" && req.url === "/ask") {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", async () => {
        if (bot.down) return send(503, { detail: "the stand-in bot is down" });
        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return send(400, { detail: "bad body" });
        }
        const prompt = body.prompt || "";
        // stream "progress" (the real bot's, llm-browser-api): a line asking, half the delay, a line with half the answer
        // written (its pattern counted in it), the other half, then the answer on a line (a failure as { detail }).
        const streamed = body.stream === "progress";
        bot.asked.push({ kind: kindOf(prompt), prompt, at: Date.now(), stream: streamed ? "progress" : null, provider: body.provider || null, search: body.search !== false, priority: body.priority || null });
        bot.busy++;
        const started = Date.now();
        const wait = (ms) => (ms ? new Promise((r) => setTimeout(r, ms)) : null);
        const line = (o) => res.write(JSON.stringify(o) + "\n");
        if (streamed) {
          res.writeHead(200, { "content-type": "application/x-ndjson" });
          line({ progress: { stage: "asking", chars: 0 } });
        }
        try {
          await wait(streamed ? bot.delayMs / 2 : bot.delayMs);
          const response = await bot.answer(prompt, kindOf(prompt));
          if (streamed) {
            const half = response.slice(0, Math.floor(response.length / 2));
            const re = body.progress_pattern ? new RegExp(body.progress_pattern, "g") : null;
            line({ progress: { stage: "writing", chars: half.length, ...(re ? { matches: (half.match(re) || []).length } : {}) } });
            await wait(bot.delayMs / 2);
            line({ response, seconds: (Date.now() - started) / 1000 });
            res.end();
          } else send(200, { response, seconds: (Date.now() - started) / 1000 });
        } catch (e) {
          const detail = e instanceof Error ? e.message : "failed";
          if (streamed) {
            line({ detail });
            res.end();
          } else send(502, { detail });
        } finally {
          bot.busy--;
        }
      });
      return;
    }
    send(404, { detail: "not here" });
  });
  await new Promise((r) => server.listen(opts.port ?? 0, "127.0.0.1", r));
  bot.url = `http://127.0.0.1:${server.address().port}`;
  bot.close = () => new Promise((r) => server.close(() => r()));
  return bot;
}

module.exports = { start, kindOf };
