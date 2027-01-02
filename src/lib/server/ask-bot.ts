import { pool, HttpError } from "./db";
import { isSuperAdminUser, type SessionUser } from "./auth-helpers";
import { aiContext, recordAiUse, type AiUse } from "./ai-usage";
import type { Seen } from "../bot-door";
import { mayAsk } from "./newcomers";
import { BOT_PROVIDER_NAMES, RUN_PROVIDERS, deskProvider, providerFor, runProviders, type BotProvider, type BotRunKind, type RunProvider } from "../bot-runs";

// The ask-AI bot: a separate service (C:\Users\conor\llm-browser-api, deployed per its deploy/README.md)
// that drives ChatGPT in a real browser. It pastes one of our prompts in, waits for the answer and hands
// it back, which is the copy, open, paste-back loop an admin does by hand, minus the hands. Free (no API
// key), but slow (30-60s for an episode with web search) and one at a time (Codex: several at once). Off unless
// LLM_BROWSER_API_URL and LLM_BROWSER_API_KEY are set.
//
// LLM_BROWSER_API_URL can list several bots, comma-separated, tried in order: the VM, then a fallback
// (your own PC through its own tunnel). Every bot shares the one key. When all are down, the button hides
// and copy/paste is what's left, which always works.

const URLS = (process.env.LLM_BROWSER_API_URL ?? "")
  .split(",")
  .map((u) => u.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const KEY = process.env.LLM_BROWSER_API_KEY;

export const askBotConfigured = URLS.length > 0 && !!KEY;

/** Which AI the bot asks (the desk's Settings › Which AI our bot asks, app_settings 'bot_ai'; docs/PLAN-desk-parity.md part
 *  7c): ChatGPT signed in on its computer (the default), or Claude through the Claude Code CLI there. Gemini can't do the
 *  research prompts, so it isn't one. A run kind can ask an AI of its own, Codex too (app_settings 'bot_ai_runs': bot-runs.ts). */
export { BOT_PROVIDERS, BOT_PROVIDER_NAMES, BOT_RUN_KINDS, RUN_PROVIDERS, type BotProvider, type BotRunKind, type RunProvider } from "../bot-runs";

/** The bot's AI, as the desk set it: read with each ask (one small row), so a change reaches the next question. */
export async function botProvider(): Promise<BotProvider> {
  try {
    const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = 'bot_ai'");
    return deskProvider(rows[0]?.value);
  } catch {
    return "chatgpt";
  }
}

/** The run kinds sent to an AI of their own (app_settings 'bot_ai_runs'; none by default). */
export async function botRunProviders(): Promise<Partial<Record<BotRunKind, RunProvider>>> {
  try {
    const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = 'bot_ai_runs'");
    return runProviders(rows[0]?.value);
  } catch {
    return {};
  }
}

/** The AI a question of this run kind asks (bot-runs.ts providerFor): read with each ask, as botProvider is. */
async function askedProvider(kind?: BotRunKind): Promise<RunProvider> {
  try {
    const { rows } = await pool.query("SELECT key, value FROM app_settings WHERE key IN ('bot_ai', 'bot_ai_runs')");
    const of = (key: string) => rows.find((r) => r.key === key)?.value;
    return providerFor(of("bot_ai"), of("bot_ai_runs"), kind);
  } catch {
    return "chatgpt";
  }
}

/** How far an answer has got (the bot's stream "progress"): its stage, how much is written, and how often the asker's
 *  pattern is in it (one per person answered, say). */
export interface BotProgress {
  stage: "waiting" | "opening" | "sending" | "asking" | "writing";
  chars: number;
  matches?: number;
}

/** Which bot to ask: `bot` (a development server's stand-in, from botFor) instead of the configured list. */
export interface BotChoice {
  bot?: string;
  /** How long this ask may take, at most (default: the route's whole budget): two asks in one request share it. */
  budgetMs?: number;
  /** Hear how the answer is going while it comes (`pattern`, a regular expression, counted in what's written so far). */
  progress?: { pattern?: string | null; on: (p: BotProgress) => void };
  /** Which AI it asks (default: its run kind's own, else the desk's setting: askedProvider). */
  provider?: RunProvider;
  /** The bot run it's for (db/bot-research.js runJob's kind, or a rulebook's research), so a kind sent to an AI of its own
   *  (app_settings 'bot_ai_runs') asks that one. Left out: the desk's AI. */
  kind?: BotRunKind;
  /** Whether the AI may search the web (default true: research needs it). The Start-a-game GPT's asks don't: everything they
   *  need is in the prompt (docs/PLAN-start-a-game-gpt.md step G1), so they're short. */
  search?: boolean;
  /** "now": ahead of every question queued behind the one the bot is answering (llm-browser-api's priority queue, the Decisions
   *  table's "The bot's queue": a person is waiting on it). A bot without the queue reads it as an ordinary question. */
  priority?: "now";
  /** Which bot to try first, of the configured list (an ask's index among ones going at once): asks side by side spread over
   *  every bot, each still falling back to the others. Left out: in order, the VM first. */
  spread?: number;
  /** What the ask is for and about, for its row in ai_usage (ai-usage.ts): anything left out comes from the request it's in. */
  use?: AiUse;
}

type BotAnswer = { /** Which AI it came from: the bot's own fallback's, where ChatGPT couldn't be got to. */ provider?: string; response?: string; seconds?: number; detail?: string };

/** The bot's stream "progress": a JSON object a line, progress until the answer (or { detail }). An older bot that sent
 *  one JSON object instead is read as that. */
async function readProgress(res: Response, on: (p: BotProgress) => void): Promise<BotAnswer> {
  const text = new TextDecoder();
  const reader = res.body?.getReader();
  if (!reader) return {};
  let buf = "";
  let all = "";
  let answer: BotAnswer | null = null;
  const line = (raw: string) => {
    const s = raw.trim();
    if (!s) return;
    try {
      const msg = JSON.parse(s) as BotAnswer & { progress?: BotProgress };
      if (msg.progress) {
        try {
          on(msg.progress);
        } catch {
          /* a listener's failure isn't the answer's */
        }
      } else answer = msg;
    } catch {
      /* not a line of the stream: the whole body is read below */
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const chunk = text.decode(value, { stream: true });
    all += chunk;
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      line(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  }
  line(buf);
  if (answer) return answer;
  try {
    return JSON.parse(all.trim()) as BotAnswer;
  } catch {
    return {};
  }
}

const urlsFor = (o: BotChoice = {}) => {
  if (o.bot) return [o.bot];
  const k = URLS.length && o.spread ? o.spread % URLS.length : 0;
  return [...URLS.slice(k), ...URLS.slice(0, k)];
};

/** One place a question can be answered right now: a bot and the AI there. */
export interface BotLane {
  bot: string;
  provider: RunProvider;
}

/**
 * Every lane the bots have free for side-by-side asks (the catch-up's: catch-up.ts), from each bot's /health: Codex's slots
 * (llm-browser-api's CODEX_PARALLEL; one while its plan's limit is "held"), then one for its ChatGPT browser. Codex's first:
 * they're the quick ones. [] with no bot up.
 */
export async function botLanes(o: BotChoice = {}): Promise<BotLane[]> {
  if (!configured(o)) return [];
  const out: BotLane[] = [];
  for (const url of urlsFor(o)) {
    try {
      const res = await fetch(`${url}/health`, { headers: UA, signal: AbortSignal.timeout(2500), cache: "no-store" });
      if (!res.ok) continue;
      const h = (await res.json()) as { parallel?: { codex?: { slots?: number; held?: string | null } } };
      const codex = h.parallel?.codex;
      // Held (its plan's limit was reached): the bot takes one at a time until an answer comes again, so one lane, which is what
      // finds out a reset has cleared it; the lanes are read again every minute (runPool), and all its slots come back.
      if (codex) for (let i = 0; i < (codex.held ? 1 : Math.max(1, codex.slots ?? 1)); i++) out.push({ bot: url, provider: "codex" });
      out.push({ bot: url, provider: "chatgpt" });
    } catch {
      /* not answering: no lanes there */
    }
  }
  return [...out.filter((l) => l.provider === "codex"), ...out.filter((l) => l.provider !== "codex")];
}

const configured = (o: BotChoice = {}) => !!o.bot || askBotConfigured;

/**
 * A development server's bot for one request, named by its `x-gys-bot` header: a check's own stand-in
 * (scripts/dev-test/fake-bot.js) or the PC's bot, so a check never queues behind production's runs on the VM.
 * `next dev` only, and only a loopback address; production never reads it.
 */
export function botFor(req: Request): string | undefined {
  if (process.env.NODE_ENV !== "development") return undefined;
  const asked = req.headers.get("x-gys-bot");
  if (!asked) return undefined;
  try {
    const u = new URL(asked);
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return u.origin;
  } catch {
    /* not a URL: the configured bots, as for anyone */
  }
  return undefined;
}

/** Who gets "Ask ChatGPT for me" (experimental): super-admins, and anyone who commissions a league. */
export async function canUseAskBot(user: SessionUser): Promise<boolean> {
  if (isSuperAdminUser(user)) return true;
  const { rows } = await pool.query("SELECT 1 FROM league_memberships WHERE user_id=$1 AND role='commissioner' LIMIT 1", [user.id]);
  return rows.length > 0;
}

// Vercel stops the route at 300s (its maxDuration); this leaves room to say what went wrong.
const BUDGET_MS = 285_000;
// Cloudflare sits in front of the bot and blocks some default user agents (error 1010), so name ours.
const UA = { "User-Agent": "GameYourShow/1.0 (+https://gameyourshow.com)" };

/** A failure at ChatGPT's door, as llm-browser-api's FallbackJob tells one (its FALLBACK_ON): signed out, no prompt box, no reply. */
const DOOR = /signed out|no prompt box|net::ERR_|No reply after|launch_persistent_context|has been closed|(Target|Page) crashed|Connection closed while|Playwright couldn't start|Timeout \d+ms exceeded/i;
/** How long a door failure stands for, unanswered: the bot's hourly canary asks ChatGPT again well inside it. */
const DOOR_STANDS_MS = 3 * 3600_000;

/** One window of the bot's plan, as its /health says it (llm-browser-api codex_limits). "five_hour" is the plan's first window, however long it is: a month's, now. */
type LimitWindow = { used_percent?: number | null; resets_at?: string | null };
type Health = {
  busy?: string[];
  last?: Record<string, { ok_at?: string | null; error_at?: string | null; error?: string | null } | undefined>;
  /** Whose account is signed out. ChatGPT's answers all the same, without one (since January 2, 2027). */
  needs_login?: string[];
  parallel?: { codex?: unknown };
  limits?: { codex?: { reached?: string | null; five_hour?: LimitWindow | null; week?: LimitWindow | null } };
};

/**
 * A bot's /health: whether it's busy; whether its ChatGPT is failing at the door now (its last ask there failed signed out, met no
 * prompt box or got no reply, and none has worked since); and whether its Codex can take a question.
 */
async function health(url: string): Promise<{ busy: boolean; chatgptDown: boolean; codex: boolean } | null> {
  try {
    const res = await fetch(`${url}/health`, { headers: UA, signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as Health;
    const last = body.last?.chatgpt;
    const failed = last?.error_at ? Date.parse(last.error_at) : NaN;
    const chatgptDown = failed > (last?.ok_at ? Date.parse(last.ok_at) : 0) && Date.now() - failed < DOOR_STANDS_MS && DOOR.test(last?.error ?? "");
    return { busy: !!body.busy?.length, chatgptDown, codex: !!body.parallel?.codex && !body.limits?.codex?.reached };
  } catch {
    return null;
  }
}

/** Whether any bot answers right now (a quick health check), so the button only shows when it'll work. */
export async function askBotStatus(o: BotChoice = {}): Promise<{ available: boolean; busy: boolean }> {
  if (!configured(o)) return { available: false, busy: false };
  const all = await Promise.all(urlsFor(o).map(health));
  const up = all.filter((h) => h !== null);
  return { available: up.length > 0, busy: up.length > 0 && up.every((h) => h.busy) };
}

/** How the bot says its plan's allowance is gone (llm-browser-api CODEX_LIMIT_HIT). */
const LIMIT_HIT = /hit your usage limit|usage.limit.reached|out of credits|credits_depleted/i;
/** To somebody who asked and can't be answered till it starts again. */
export const spentWords = (resetsAt: string | null) =>
  `That’s all our bot can do for now. It starts again ${resetsAt ? `on ${new Date(resetsAt).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" })}` : "soon"}.`;

/** How much of the bot's allowance is used, in a hundred, and when it starts again. */
export interface Allowance {
  used: number;
  resetsAt: string | null;
  /** It's what the bot's answering from: ChatGPT's website, which has no allowance we've met, isn't letting it in (signed out, or its page not opening). */
  backup: boolean;
  /** All of it's gone, with the bot on it: every question would be refused. */
  spent: boolean;
}
/** The fullest window a bot's /health tells of that hasn't started again since. */
export function allowanceOf(h: Pick<Health, "limits" | "last">, now = Date.now()): Allowance | null {
  const c = h.limits?.codex;
  const at = (v: string | null | undefined) => (v ? Date.parse(v) : 0);
  const backup = at(h.last?.chatgpt?.error_at) > at(h.last?.chatgpt?.ok_at) && DOOR.test(h.last?.chatgpt?.error ?? "");
  const open = [c?.five_hour, c?.week].flatMap((w) => (w && typeof w.used_percent === "number" && !(w.resets_at && Date.parse(w.resets_at) <= now) ? [{ used: w.used_percent, resetsAt: w.resets_at ?? null, backup, spent: (w.used_percent >= 100 || !!c?.reached) && backup }] : []));
  return open.sort((a, b) => b.used - a.used)[0] ?? null;
}
let said: { at: number; is: Promise<Allowance | null> } | null = null;
/** What the bot last said of it (every bot's on one account: the fullest). Null when none says. Kept a minute: the clock asks it many times a call, and it moves slowly. */
export function botAllowance(o: BotChoice = {}): Promise<Allowance | null> {
  if (!configured(o)) return Promise.resolve(null);
  if (!o.bot && said && Date.now() - said.at < 60_000) return said.is;
  const is = Promise.all(
    urlsFor(o).map(async (url) => {
      try {
        const res = await fetch(`${url}/health`, { headers: UA, signal: AbortSignal.timeout(2500), cache: "no-store" });
        return res.ok ? allowanceOf((await res.json()) as Health) : null;
      } catch {
        return null;
      }
    })
  ).then((all) => all.filter((a) => a !== null).sort((a, b) => b.used - a.used)[0] ?? null);
  if (!o.bot) said = { at: Date.now(), is };
  return is;
}

/** What the first of our bots that's up last says of ChatGPT's website (lib/bot-door.ts). Null when none's up, or it hasn't asked there since it started. */
export async function websiteSeen(o: BotChoice = {}): Promise<Seen | null> {
  for (const url of configured(o) ? urlsFor(o) : []) {
    try {
      const res = await fetch(`${url}/health`, { headers: UA, signal: AbortSignal.timeout(2500), cache: "no-store" });
      if (!res.ok) continue;
      const h = (await res.json()) as Health;
      const last = h.last?.chatgpt;
      if (!last) return null;
      const [ok, error] = [last.ok_at, last.error_at].map((v) => (v ? Date.parse(v) : null));
      // An answer it gave without its account is a look that found it signed out, not one that says all's well.
      if (h.needs_login?.includes("chatgpt")) return { ok: null, error: Math.max(ok ?? 0, error ?? 0) || null, out: true, still: (ok ?? 0) > (error ?? 0) };
      return { ok, error, out: /signed out/i.test(last.error ?? "") };
    } catch {
      /* not answering: the next */
    }
  }
  return null;
}

/**
 * One question to the bot, recorded in ai_usage (ai-usage.ts) whether it's answered or not: what for and about (`o.use`, else its run
 * kind and the request it's in), which AI answered, the prompt's and answer's sizes, and how long. Recording never fails the ask.
 */
export async function askBot(prompt: string, o: BotChoice = {}): Promise<{ answer: string; seconds: number }> {
  if (!configured(o)) throw new HttpError(404, "The ask-AI bot isn't set up here.");
  // Its allowance is everybody's: somebody new has so much of it a day (newcomers.ts).
  await mayAsk();
  const provider = o.provider ?? (await askedProvider(o.kind));
  const use = aiContext(o.use, { kind: o.kind, standIn: !!o.bot && !URLS.includes(o.bot) });
  const row = { ...use, way: "bot" as const, promptChars: prompt.length, searched: o.search ?? true };
  const started = Date.now();
  // Whether it's still signed in to ChatGPT (bot-door.ts), once it's been asked something: not waited for.
  const lookAfter = () => void (o.bot ? null : import("./bot-door").then((m) => m.lookAtDoor(), () => undefined));
  let asked: RunProvider = provider;
  try {
    const out = await askBotNow(prompt, o, provider, (p) => (asked = p));
    lookAfter();
    await recordAiUse({ ...row, provider: asked, ok: true, answerChars: out.answer.length, seconds: (Date.now() - started) / 1000 });
    return out;
  } catch (e) {
    lookAfter();
    await recordAiUse({ ...row, provider: asked, ok: false, seconds: (Date.now() - started) / 1000, error: e instanceof Error ? e.message : String(e) });
    // Refused for want of any allowance: said as that, and `why` tells whoever keeps count that it wasn't a try.
    if (e instanceof Error && LIMIT_HIT.test(e.message)) throw new HttpError(503, spentWords((await botAllowance(o))?.resetsAt ?? null), { why: "spent" });
    throw e;
  }
}

async function askBotNow(prompt: string, o: BotChoice, provider: RunProvider, onAsking: (p: RunProvider) => void): Promise<{ answer: string; seconds: number }> {
  const deadline = Date.now() + Math.min(BUDGET_MS, o.budgetMs ?? BUDGET_MS);
  const failures: string[] = [];
  for (const url of urlsFor(o)) {
    const left = deadline - Date.now();
    // A fallback that can't finish in time isn't worth starting.
    if (left < 60_000) break;
    const h = await health(url);
    if (!h) {
      failures.push(`${new URL(url).host}: not answering`);
      continue;
    }
    // An ask someone is waiting on, where this bot's ChatGPT is failing at the door: straight to Codex, the bot's own fallback for
    // a door failure, rather than three minutes of ChatGPT's tries first (2026-12-05: the VM's ChatGPT met a log-in page from
    // 01:08 UTC, and each Describe your game took 3.5 minutes). Its canary keeps asking ChatGPT, so the first good answer there
    // sends these back.
    const asking = provider === "chatgpt" && o.priority === "now" && h.chatgptDown && h.codex ? "codex" : provider;
    onAsking(asking);
    try {
      const res = await fetch(`${url}/ask`, {
        method: "POST",
        headers: { ...UA, "Content-Type": "application/json", "X-API-Key": KEY! },
        // keepalive: the bot sends spaces while ChatGPT works, then the JSON (a failure as { detail }, still status 200), so
        // Cloudflare's tunnel doesn't cut off an answer that takes over 100 s (error 524): a full episode's research does.
        // stream "progress" keeps the line open the same way, with how far it's got on each line.
        body: JSON.stringify({
          provider: asking,
          prompt,
          search: o.search ?? true,
          ...(o.priority ? { priority: o.priority } : {}),
          max_wait: Math.floor((left - 15_000) / 1000),
          ...(o.progress ? { stream: "progress", ...(o.progress.pattern ? { progress_pattern: o.progress.pattern } : {}) } : { keepalive: true }),
        }),
        signal: AbortSignal.timeout(left),
        cache: "no-store",
      });
      const body: BotAnswer = o.progress && res.ok ? await readProgress(res, o.progress.on) : ((await res.json().catch(() => ({}))) as BotAnswer);
      if (res.ok && body.response && (RUN_PROVIDERS as readonly string[]).includes(body.provider ?? "")) onAsking(body.provider as RunProvider);
      if (res.ok && body.response) return { answer: body.response, seconds: body.seconds ?? 0 };
      failures.push(`${new URL(url).host}: ${body.detail ?? `HTTP ${res.status}`}`);
    } catch (e) {
      failures.push(`${new URL(url).host}: ${e instanceof Error ? e.message : "failed"}`);
    }
  }
  throw new HttpError(502, `${BOT_PROVIDER_NAMES[provider]} didn't answer. ${failures.join(" · ")}`);
}

/**
 * Tells the bot's clock when bot research next has a run due (null: none left), so it calls
 * /api/cron/bot-research then instead of waiting for its next check-in (llm-browser-api's deploy/tick.py;
 * docs/HOSTING.md). For a change that can bring a run earlier: a schedule, an air time, a season switched
 * on. Every bot is told; one without a clock (the home PC) just answers 404. Best effort, never throws.
 * Production only: the clock calls production, and a dev machine (whose .env.local can point at the same
 * bot) telling it a time from its own database would make it miss real runs.
 */
export async function tellBotClock(next: Date | null): Promise<void> {
  if (!askBotConfigured || process.env.VERCEL_ENV !== "production") return;
  await Promise.all(
    URLS.map((url) =>
      fetch(`${url}/tick`, {
        method: "POST",
        headers: { ...UA, "Content-Type": "application/json", "X-API-Key": KEY! },
        body: JSON.stringify({ next: next ? next.toISOString() : null }),
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }).catch(() => null)
    )
  );
}
