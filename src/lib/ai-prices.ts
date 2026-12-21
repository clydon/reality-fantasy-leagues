// What an AI ask would cost on a paid API (docs/AI-USAGE.md; the user, 2026-12-21: the bot and every AI convenience become a paid
// automation, so the price has to come from real numbers). Pure, no imports: ai-usage.ts prices each row with it, the desk's AI page
// shows the table's date, and tests/ai-usage.test.js checks the arithmetic.
//
// Our bot asks ChatGPT in a browser, the Claude CLI or Codex, all on flat subscriptions, so today an ask costs us nothing per
// question. What a row prices is the same ask sent to the nearest paid API, which is what an automation would cost at scale.
//
// Sources, read 2026-12-21: OpenAI's pricing page (developers.openai.com/api/docs/pricing: GPT-5.5 $5 in / $30 out a million
// tokens; web search $10 a thousand calls, its pages billed as input), Anthropic's (Claude Opus 5.5 $4 / $20, Sonnet 5.5 $2 / $10,
// Haiku 5.5 $0.10 / $0.50; web search $10 a thousand). Change the date with the numbers.

export const PRICES_AS_OF = "2026-12-21";

/** Characters to tokens: about 4 to 1 for English text. A row says when its tokens were worked out this way ("chars/4"). */
export const CHARS_PER_TOKEN = 4;

/** An ask allowed to search the web, with no count from the provider: how many searches it's taken to make (a research question
 *  looks up the episode, then a person or two). */
export const ASSUMED_SEARCHES = 3;
/** The pages a search reads back, billed as input tokens on top of the prompt: a few results' worth. */
export const TOKENS_PER_SEARCH = 6_000;
/** Hidden reasoning, billed as output on a thinking model: one reasoning token for each token of answer. */
export const REASONING_PER_ANSWER = 1;

export interface Price {
  /** The paid API's model the price is for. */
  model: string;
  /** US dollars a million input tokens, and output tokens. */
  inPerM: number;
  outPerM: number;
  /** US dollars a thousand web searches. */
  searchPer1k: number;
  /** Whether it bills hidden reasoning (REASONING_PER_ANSWER). */
  reasons: boolean;
}

/** The paid API each AI we ask is priced as. A provider not here (a local model) costs nothing. */
export const PRICES: Record<string, Price> = {
  // ChatGPT in the bot's browser, or in a person's own (a do-it-yourself ask), and Codex: OpenAI's API.
  chatgpt: { model: "gpt-5.5", inPerM: 5, outPerM: 30, searchPer1k: 10, reasons: true },
  codex: { model: "gpt-5.5", inPerM: 5, outPerM: 30, searchPer1k: 10, reasons: true },
  // The Claude Code CLI on the bot's computer: Claude Opus.
  claude: { model: "claude-opus-5-5", inPerM: 4, outPerM: 20, searchPer1k: 10, reasons: true },
  // The paid APIs themselves (db/episode-research.js's providers, run by hand on our machines).
  anthropic: { model: "claude-sonnet-5-5", inPerM: 2, outPerM: 10, searchPer1k: 10, reasons: true },
  openai: { model: "gpt-5.5", inPerM: 5, outPerM: 30, searchPer1k: 10, reasons: true },
};

export const tokensOf = (chars: number | null | undefined): number => Math.ceil(Math.max(0, chars ?? 0) / CHARS_PER_TOKEN);

export interface Estimate {
  usd: number;
  tokensIn: number;
  tokensOut: number;
  basis: "reported" | "chars/4";
  /** The searches priced: the provider's count, else ASSUMED_SEARCHES for an ask that may search, else 0. */
  searches: number;
}

/**
 * The same ask on a paid API, in US dollars (to a millionth): its input (the prompt, and the pages its searches read back), its
 * output (the answer, and the reasoning behind it), and its searches. Tokens are the provider's where it reported them, else the
 * characters / 4. Nothing asked (no prompt) costs nothing; an AI with no price (a local one) costs nothing.
 */
export function estimate(o: {
  provider: string | null | undefined;
  promptChars?: number | null;
  answerChars?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  searches?: number | null;
  searched?: boolean;
}): Estimate {
  const reported = o.tokensIn != null && o.tokensOut != null;
  const tokensIn = reported ? o.tokensIn! : tokensOf(o.promptChars);
  const tokensOut = reported ? o.tokensOut! : tokensOf(o.answerChars);
  const searches = o.searches ?? (o.searched ? ASSUMED_SEARCHES : 0);
  const basis = reported ? "reported" : "chars/4";
  const price = o.provider ? PRICES[o.provider] : undefined;
  if (!price || (!tokensIn && !tokensOut)) return { usd: 0, tokensIn, tokensOut, basis, searches };
  // Reported output already holds the reasoning; an estimate adds it.
  const out = tokensOut * (price.reasons && !reported ? 1 + REASONING_PER_ANSWER : 1);
  const usd = ((tokensIn + searches * TOKENS_PER_SEARCH) * price.inPerM + out * price.outPerM) / 1e6 + (searches * price.searchPer1k) / 1000;
  return { usd: Math.round(usd * 1e6) / 1e6, tokensIn, tokensOut, basis, searches };
}
