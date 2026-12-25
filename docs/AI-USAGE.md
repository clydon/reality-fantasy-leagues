# AI usage: every way in, its record, and what it costs

The first step of [PLAN-monetization.md](PLAN-monetization.md): tracking, shipped as release 1.4 ([RELEASE-1.4.md](RELEASE-1.4.md)).
The user, 2026-12-21: "i think the ability to track AI usage now is important." The bot and every AI convenience become a paid
automation per show and season, and the do-it-yourself way stays free. The price has to come from real numbers: what each
show-season's AI costs, and how much other couches' answers and a show's own sources save.

## Every way in

Every automated ask goes through one gateway, `askBot` (src/lib/server/ask-bot.ts). It sends the question to our bot, llm-browser-api
on our own VM, which asks ChatGPT in a browser, the Claude Code CLI or Codex. All three run on flat subscriptions, so an ask costs us
nothing per question today. **Nothing under `src/` calls a paid AI API.** db/episode-research.js's Anthropic, Gemini and Grok providers
run only from its command line on our machines. `@anthropic-ai/sdk` is still a dependency but no route calls it. (The local
language model that indexed research for the old side bets' Suggested answer left the app on 2026-12-23.)

| Way in | Where | Who can set it off | Which AI | Whose money today |
|---|---|---|---|---|
| Ask ChatGPT for me (any Copy prompt step) | /api/ask-ai | super-admins and commissioners | the bot | our subscriptions |
| Scheduled research: quick, full, schedule, facts, trivia, bingo, tie-break, card, call | /api/cron/bot-research → db/bot-research.js runJob | the bot's clock | the bot (each kind's AI: desk Settings) | ours |
| Someone's asked episode (results looked up for a show they watch) | research_asks → the same runJob, slot `asked` | any signed-in follower (60 a day) | the bot | ours |
| An episode nobody asked about, on a show somebody watches or plays | watched-results.ts → the same runJob, slot `watched` | the bot's clock (40 a day at most) | the bot | ours |
| The desk's Run now, and a player's season bingo bank | desk_runs → desk-research.ts drainDeskRuns | site admins; anyone starting an own-pace game (season bingo) | the bot | ours |
| Cast, rulebook check and What scores (desk, Getting it ready, the catch-up) | desk-cast-page.ts, desk-rulebooks.ts, season-fill.ts | site admins; whoever fills a season; the clock | the bot | ours |
| The catch-up's episode research | catch-up.ts | the clock; site admins | the bot (Codex first) | ours |
| Episode recaps | episode-recaps.ts | whoever fills a season; the clock | the bot | ours |
| What the show calls people ("Kilby" for Danny Kilby) | goes-by.ts | the clock, twice in a season's life, two questions each | the bot | ours |
| Make a game: rules and cast | make-game.ts | any signed-in person; the clock | the bot | ours |
| Describe your game, a team's game words, rating moments | game-words.ts, team-words.ts | any signed-in person (a daily cap) | the bot | ours |
| Made-for games, suggested moments | made-games.ts, suggested-moments.ts | site admins | the bot | ours |
| Check the results (its AI look, and again) | results-check.ts | site admins | the bot | ours |
| A fix sent from the Episodes tab: a yes or no for each thing it says (`result-fix`) | result-fixes.ts | anyone who has seen the episode | the bot, or their own ChatGPT | ours, or theirs |
| One tap results | results-ways.ts | whoever runs a game on the couch | the bot | ours |
| A change to the show | show-changes.ts | a couch's commissioner, once enough couches vote | the bot | ours |
| Sports roster | rosters.ts | whoever fills a sport's season | the bot | ours |
| Test couch rules | test-couch.ts | super-admins | the bot | ours |
| A do-it-yourself ask (an episode, Check the results' link) | ai-asks.ts createAsk; the answer home at /r or a paste | a couch member; site admins | the person's own ChatGPT | theirs (free) |
| A copied prompt (Open in ChatGPT) | /b/&lt;code&gt; (ai-briefs.ts) | any signed-in person | the person's own AI | theirs (free) |
| Episode research from the command line | db/episode-research.js | us, by hand | a paid API (Anthropic, Gemini, Grok) | ours, by hand only |

Ten more Copy prompt steps (the fill, recaps, make, roster and backstage prompts) hand a person a prompt with no record kept. Their
asks are counted only when an AI reads a parked brief, which is the copied-prompt row above.

## One record of every ask: `ai_usage` (migration 0490)

One recorder (src/lib/server/ai-usage.ts) writes a row at each gateway:

- **askBot**, for all 20 bot call sites. The row says which AI really answered, so a ChatGPT ask sent to Codex while ChatGPT is
  signed out reads as Codex.
- **The research run writer** (db/bot-research.js runJob). Its asks carry the run's season, episode and row (`ref = run:<id>`) and who
  set it off. A full run that found nothing left to ask writes a `none` row, so the saving is counted.
- **The do-it-yourself ask**: a row when it's handed out, finished when its answer comes home (used or refused).
- **A copied prompt's brief**, the first time an AI's fetcher reads it. A browser opening it isn't an ask, and a brief that belongs to
  a do-it-yourself ask already has its row.

Who and which game come from the request the ask is made in. apiRoute opens an AI context and requireSession says who, so a route
needn't pass them. A caller can say more (its feature, its couch, its ladder).

**A failure to record never fails the ask:** the recorder catches its own error and only logs it (tests/ai-usage.test.js).

What a row holds:

- when, the feature, and the way: `bot`, `diy`, `api`, `local`, or `none` (nothing asked);
- the provider and model;
- the trigger: `schedule`, `person`, `admin`, or `check` (a development check's stand-in);
- the person, couch, game, season and episode;
- the prompt's and answer's size in characters;
- tokens: the provider's, else characters ÷ 4 (`tokens_basis` says which);
- web searches, seconds, ok or failed with a short error;
- two prices: `est_usd` and `est_pass_usd`;
- the ladder.

**Never a prompt's or an answer's text.** The repo is public and these rows are about people.

### The price table (src/lib/ai-prices.ts, dated 2026-12-21)

- **`est_usd`, as asked:** the ask on the API of the AI that answered it.
  - ChatGPT and Codex are priced as GPT-5.5: $5 in and $30 out a million tokens.
  - The Claude CLI is priced as Claude Opus 5.5: $4 in, $20 out.
- **`est_pass_usd`, on a paid pass:** the ask on the cheap model a paid automation would run on, gpt-6-luna ($0.10 in, $0.50 out).
  Two other candidates are kept beside it:
  - Claude Haiku 5.5: $0.10 / $0.50, or $0.50 / $2.50 for a prompt over 100K tokens;
  - Gemini 3.5 Flash-Lite: $0.30 / $2.50, with grounding at $14 a thousand after 5,000 free a month.
- **Searches:** $10 a thousand on OpenAI and Anthropic, and the pages a search reads back are billed as input.
  - An ask allowed to search, with no count from the provider, is taken to search 5 times at 6,000 tokens of pages each.
  - Hidden reasoning is taken as one token per token of answer.

  These assumptions are the price table's, and the table's date goes on every row.

## The ladder: what other voices save

The user: "if other couches add the same show we can piggy back off their data and only ask the AI bots for questions that haven't been
answered or are questioned in one or more couches." Each row with research questions records:

- `questions`: the episode's questions, as this rulebook asks them;
- `asked`: how many went to the AI;
- `reused`: how many another voice already answered;
- `reused_by`: which voice. `stored` is an earlier run's answer or another couch's (both live in the season's combined research);
  `sources` is a show's own source.

Where it's counted:

- **A full research run:** `only` (db/episode-research.js buildPasteImportPrompt) is the questions the stored answers have nothing for.
- **Check the results:** its AI look and its do-it-yourself link ask only what no source of the show's own answers.

**What the ladder measures today, honestly:** only a person's "just what's new" ask (mode `missing`) narrows the question. A scheduled
second full run (the 12-hour one) asks every question again and merges the answer, so its rows read `reused = 0`. Nothing narrows one
couch's ask by another couch's answers yet. That gap is the plan's next step: ask only what nobody has answered.

## The desk's page: Find › AI use

Phone first. It went through Impeccable shape, then critique: a design review and the detector, which found no anti-patterns, no
overflow and nothing under the contrast and tap-target floors. The fixes went in one batch. The page shows, top to bottom:

- **This week and this season**, each on a paid pass first (the figure a price has to cover), then as asked, then the asks and the
  failures.
- One line saying these are estimates and that today's asks cost us nothing extra, with "How these are estimated" behind a disclosure.
- What people's own AI saved (the do-it-yourself asks).
- **By show:** each show-season's cost on a paid pass by its last episode, a bar of how far it's got, so far and as asked, the cost an
  episode, the couches that play it, and what went on the season as a whole.
- A This week / This season switch that says it counts everything below, and keeps the page while it loads.
- Answered without the AI: the ladder's share.
- What for, who asked, which couch, and what failed, in plain words.

Server: src/lib/server/desk-ai.ts (/api/desk/ai, site admins only). Check: scripts/dev-test/check-ai-usage.js.

## What it costs today

**Rebuilt, not counted.** No production backup up to 12-20 holds the bot's run log (backups keep it from 12-21 on), and
production's own log since 12-17 holds one bot run (Survivor 51's trivia, 75 s). So these numbers come from a local restore of the 12-20
backup (`node scripts/dev-test/ai-baseline.js --db=restore_aiuse`), and each is a rebuild:

- **Runs:** each season's schedule (our usual after each episode: a quick check, two full researches, facts, trivia and bingo).
- **Prompts:** each kind's question as the bot would ask it now, for the season's latest episode.
- **Answers:** a full run's answer is the stored research's size. The rest are assumed: quick 900 characters, schedule 300,
  facts 1,200, trivia 6,000 and bingo 5,000. Trivia and bingo are each checked by a second ask, priced at half again.
- **The paid pass's search load:** low is 5 searches and 30K tokens of pages a run; high is 15 searches and 100K tokens.

| Show-season | Episodes | Full prompt (chars) | Full answer (chars) | Unsure after research | An episode, as asked | An episode, paid pass | Season, paid pass, today | Season, paid pass, second full run skipped | Couches |
|---|---|---|---|---|---|---|---|---|---|
| Below Deck 13 | 16 | 30,993 | 12,555 | 0% | $2.15 | $0.38 to $1.13 | $6.14 to $18 | $5.23 to $16 | 0 |
| Survivor 51 | 13 | 33,748 | 19,985 | 2% | $2.38 | $0.39 to $1.14 | $5.04 to $15 | $4.27 to $13 | 1 |
| The Challenge 42 | 14 | 32,722 | 18,550 | 1% | $2.33 | $0.39 to $1.14 | $5.42 to $16 | $4.60 to $14 | 1 |
| The Traitors 3 | 12 | 34,621 | 18,539 | 2% | $2.34 | $0.39 to $1.14 | $4.64 to $14 | $3.94 to $12 | 1 |
| The Traitors 5 | 12 | 48,569 | 27,687 | 1% | $2.65 | $0.39 to $1.14 | $4.71 to $14 | $3.97 to $12 | 0 |

**The headline:** on a paid pass a show-season costs about **$5 to $18** at today's pattern. Searches are most of it: each of an
episode's six runs pays its own 5 to 15 searches. The same pass at the as-asked prices (GPT-5.5) would be about $2.40 an episode,
roughly $30 a season.

**Asking only what's open, by shrinking the question, saves almost nothing:** about 1%. The stored research is unsure of only 1 to 2% of
people's answers, but a second run still pays its searches. The saving comes from **not asking at all**:

- Skipping the second full run when nothing's open cuts about 15%, to $4 to $16 a season.
- Every couch on a season shares one season's asks, so the cost a couch is the season's divided by its couches.
- These five seasons have at most one couch each, so reuse across couches can't show yet.

All five seasons together, at the low load: $26 today, $22 with the second full run skipped.

`scripts/dev-test/ai-baseline.js` reruns it on any `restore_*` copy, read-only.

### Counted instead: `scripts/ai-usage-history.js`

Production's own `bot_research_runs` has every run since the bot started. This script counts them, read-only and totals only: runs,
seconds and stored sizes, by show and season, episode and kind, and how many were the 'missing' kind (asked only for what had no
answer). The database measures the text a run holds and never sends it; no name or id comes back.

1. **Run it** through `.session-loop/ai-usage-history-window.ps1` (this machine's, not in git). It takes production's connection string
   from the clipboard and clears it, and refuses any other database. The totals land in `.session-loop/ai-usage-history.json`.
2. **Price it:** `node scripts/dev-test/ai-baseline.js --db=restore_aiuse --from=.session-loop/ai-usage-history.json`. A season in the
   file uses its counted runs an episode, averaged over the episodes that have a run, and the mean size of the answers those runs stored.
   Its row says "counted"; the rest stay "rebuilt".

What the counted numbers still can't say:

- **Prompts and searches aren't stored**, so those stay rebuilt and assumed.
- **A full run stores its counts, not its answer.** Its answer's size is the episode's stored research.
- **A 'missing' run that failed outright stored nothing**, so it counts as a plain full run. One that got an answer is priced as a whole
  full run, a little high.
- **A failed run that stored nothing isn't priced** (the bot was down, or it was too early to ask), though some did reach the AI.

Check: `node scripts/dev-test/check-ai-usage-history.js` (made-up runs on `restore_aiuse`, removed after) and
tests/ai-usage-history.test.js.

## Noticed and left alone

Who takes each:

- **bot_research_runs' kind check** (0209) has no `made` or `catchup`, so those asks never had run rows. ai_usage records them now.
  Nobody needs to act.
- **Backups left out the bot's run log** until 2026-12-21, which is why the baseline above is rebuilt. They now keep `bot_research_runs`
  (without `result`, each run's parsed answer) and `ai_usage`. So a restore can count runs, but not their answers' sizes or the
  'missing' kind: for those, run the history script on production.
- **The second scheduled full run asks everything again.** See the ladder. It's PLAN-monetization's step 1.
