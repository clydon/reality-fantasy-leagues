-- One row per AI ask (docs/AI-USAGE.md; the user, 2026-12-21: "i think the ability to track AI usage now is important"): what the
-- bot, a person's own ChatGPT (an ask they carry themselves) or a paid API was asked, for what, by whom and what it would cost on a
-- paid API. Written by one recorder (src/lib/server/ai-usage.ts) at the gateways: askBot, the do-it-yourself ask's making and its
-- answer coming home, and a research run that had nothing left to ask. A failure to write a row never fails the ask.
--
-- Never a prompt's or an answer's text: only their sizes (the repo is public, and these rows are about people).
--
--   way        bot (our bot: ChatGPT in a browser, the Claude CLI or Codex), diy (handed to a person to carry to their own AI),
--              api (a paid API), local (an AI on our own machines), none (nothing was asked: every question already had an answer)
--   trigger    schedule (the bot's clock), person (someone's tap), admin (the desk), check (a development check's stand-in bot)
--   ref        what the ask belongs to, to find it again: 'run:<bot_research_runs id>', 'ask:<ai_asks run>'
--   tokens_*   what the provider reported, else characters / 4 (tokens_basis says which)
--   est_usd    what the same ask would cost on the API of the AI that answered it, by the dated price table (price_table) in
--              src/lib/ai-prices.ts; est_pass_usd, on the cheap model a paid automation would run on (ai-prices.ts PASS)
--   questions  the ladder: the episode's questions; asked: how many went to the AI; reused: how many another voice already
--              answered (reused_by: { stored, sources }: an earlier run or another couch's answer, a show's own sources)
--
-- Safe to run twice: everything is IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT now(),
  feature text NOT NULL CHECK (length(feature) <= 60),
  way text NOT NULL CHECK (way IN ('bot', 'diy', 'api', 'local', 'none')),
  provider text CHECK (length(provider) <= 40),
  model text CHECK (length(model) <= 80),
  trigger text NOT NULL CHECK (trigger IN ('schedule', 'person', 'admin', 'check')),
  user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  couch_id uuid REFERENCES couches(id) ON DELETE SET NULL,
  league_id uuid REFERENCES leagues(id) ON DELETE SET NULL,
  season_id uuid REFERENCES show_seasons(id) ON DELETE SET NULL,
  episode_number integer,
  ref text CHECK (length(ref) <= 80),
  prompt_chars integer,
  answer_chars integer,
  tokens_in integer,
  tokens_out integer,
  tokens_basis text CHECK (tokens_basis IN ('reported', 'chars/4')),
  web_searches integer,
  seconds real,
  ok boolean,
  error text CHECK (length(error) <= 200),
  est_usd numeric(12, 6),
  est_pass_usd numeric(12, 6),
  price_table text CHECK (length(price_table) <= 20),
  questions integer,
  asked integer,
  reused integer,
  reused_by jsonb
);
CREATE INDEX IF NOT EXISTS ai_usage_at ON ai_usage (at DESC);
CREATE INDEX IF NOT EXISTS ai_usage_season ON ai_usage (season_id, episode_number);
CREATE INDEX IF NOT EXISTS ai_usage_ref ON ai_usage (ref) WHERE ref IS NOT NULL;
