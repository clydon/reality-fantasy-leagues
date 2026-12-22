import { createHash } from "crypto";
import { pool } from "./db";
import { recordAiUse } from "./ai-usage";

// AI briefs (db/migrations/0064_ai_briefs.sql): a long prompt parked at /b/<code> so a chat link can
// carry one line pointing at it. The code is a hash of the prompt, so asking twice for the same prompt
// reuses one row (and pushes its expiry out) rather than piling up copies. Knowing a code tells you
// nothing you didn't already have: you'd need the prompt to work it out.

export const BRIEF_MAX_CHARS = 200_000;
const LIFETIME = "7 days";

export function briefCode(body: string): string {
  return createHash("sha256").update(body).digest("base64url").slice(0, 16);
}

export async function saveBrief(body: string, userId: string): Promise<string> {
  const code = briefCode(body);
  await pool.query(
    `INSERT INTO ai_briefs (code, body, created_by, expires_at) VALUES ($1, $2, $3, now() + $4::interval)
     ON CONFLICT (code) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
    [code, body, userId, LIFETIME]
  );
  // Housekeeping rides along with a save rather than needing a cron.
  pool.query("DELETE FROM ai_briefs WHERE expires_at < now()").catch(() => {});
  return code;
}

/** The brief's text, logging who asked; null when there's no such brief or it's expired. */
export async function readBrief(code: string, userAgent: string | null, via: "page" | "action"): Promise<string | null> {
  const { rows } = await pool.query("SELECT body, created_by FROM ai_briefs WHERE code=$1 AND expires_at > now()", [code]);
  if (!rows.length) return null;
  pool
    .query("INSERT INTO ai_brief_fetches (code, user_agent, via) VALUES ($1, $2, $3)", [code, userAgent?.slice(0, 500) ?? null, via])
    .catch(() => {});
  void recordBriefAsk(code, rows[0].body.length, rows[0].created_by, readerOf(userAgent, via));
  return rows[0].body;
}

/**
 * A prompt carried to someone's own AI (a Copy prompt step's "Open in ChatGPT": components/ask-ai.tsx), as an ask in ai_usage
 * (ai-usage.ts), once: when an AI first reads its brief, which is when it was really asked (the step parks one as it shows). Not for a
 * brief that belongs to a do-it-yourself ask (ai_asks), which has its own row. Its answer is pasted back wherever they were, so only
 * the prompt's size is known. Never throws.
 */
async function recordBriefAsk(code: string, promptChars: number, userId: string | null, reader: string): Promise<void> {
  if (reader === "A browser" || reader === "Unknown") return;
  try {
    const { rows } = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM ai_usage WHERE ref = $1) OR EXISTS (SELECT 1 FROM ai_asks WHERE brief_code = $2) AS had",
      [`brief:${code}`, code]
    );
    if (rows[0]?.had) return;
    const provider = reader === "Claude" ? "claude" : "chatgpt";
    await recordAiUse({ feature: "copy-prompt", trigger: "person", way: "diy", provider, userId, ref: `brief:${code}`, promptChars, searched: true, ok: null });
  } catch (e) {
    console.error("[ai-usage] couldn't record a brief's ask:", e instanceof Error ? e.message : e);
  }
}

export interface BriefFetch {
  reader: string;
  userAgent: string | null;
  via: "page" | "action";
  at: string;
}

export async function briefFetches(code: string): Promise<BriefFetch[]> {
  const { rows } = await pool.query(
    "SELECT user_agent, via, fetched_at FROM ai_brief_fetches WHERE code=$1 ORDER BY fetched_at DESC LIMIT 50",
    [code]
  );
  return rows.map((r) => ({ reader: readerOf(r.user_agent, r.via), userAgent: r.user_agent, via: r.via, at: r.fetched_at.toISOString() }));
}

// Which chat a fetch came from, by the user agents the vendors publish for their fetchers. Anything
// else that looks like a browser is a person opening the link themselves.
const READERS: [RegExp, string][] = [
  [/ChatGPT|OAI-SearchBot|GPTBot|OpenAI/i, "ChatGPT"],
  [/Claude|Anthropic/i, "Claude"],
  [/Perplexity/i, "Perplexity"],
  [/Google|Gemini/i, "Google"],
  [/Grok|xAI/i, "Grok"],
  [/bing|Copilot|Microsoft/i, "Copilot"],
];

export function readerOf(userAgent: string | null, via: "page" | "action"): string {
  if (via === "action") return "Custom GPT";
  if (!userAgent) return "Unknown";
  for (const [re, name] of READERS) if (re.test(userAgent)) return name;
  if (/Mozilla\//.test(userAgent)) return "A browser";
  return "Unknown";
}
