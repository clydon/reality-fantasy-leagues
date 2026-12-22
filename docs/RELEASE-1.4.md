# Release 1.4: AI usage tracking

The cut is `release-prep` at its last commit: release 1.3 as released (e81752ad, with HOSTING e29d087d and BACKLOG b6373f05), then release
prep's commits below. The release itself is the main session's `bash scripts/server/release.sh` (docs/DEPLOY.md), on the user's word.
Never on a Wednesday, nor right before the couch's evening.

The user, 2026-12-21: "i think the ability to track AI usage now is important." Everything about it is in [AI-USAGE.md](AI-USAGE.md):
every way in, the record, the ladder, the desk's page, and what it costs today.

The story at 390, the page before and after its critique, with the baseline: https://claude.ai/artifact/JzbnHXDdQENLw7vDctovh9 (private).

## What changes for people

**Nothing visible to players, watchers or commissioners.** Every AI ask now writes one row in `ai_usage`. That covers our bot's, a
research run that had nothing to ask, a do-it-yourself ask and its answer coming home, and a copied prompt an AI reads. A row holds
sizes and counts, never text. Recording never fails an ask.

**For the site admin, Find › AI use**, phone first:
- this week's and this season's cost, on a paid pass and as asked;
- each show-season's cost so far, an episode, and by its last episode, with the couches that play it;
- the share of research answered without the AI;
- what for, who asked, which couch, and what failed.

Every dollar is an estimate at a dated price table (src/lib/ai-prices.ts, 2026-12-21). Today the bot runs on subscriptions.

One small change of behaviour: on a development server, /api/ask-ai now takes a check's stand-in bot (the `x-gys-bot` header, `next dev`
only), as every other bot route does. Production never reads it.

## Migrations

**0490_ai_usage.sql: new, so the Neon rehearsal runs again.** One table, `ai_usage`, with three indexes. It changes no existing table
or row. It is safe to run twice (`IF NOT EXISTS` throughout; run twice on rfl_rfl_release).

Its foreign keys are `ON DELETE SET NULL` to "user", couches, leagues and show_seasons. Deleting a person, a couch, a game or a season
keeps the cost rows and drops who or what they were about. The number 0490 skips 0488 and 0489, which are taken on other branches.

## Checks

On `release-prep`, each once.

| Check | Result |
|---|---|
| tsc | 0 errors |
| eslint (the style ratchet), on every src file touched and the new scripts | clean |
| tests/ai-usage.test.js (new) | 5 of 5 pass. They cover the price table's arithmetic (both estimates, Haiku's long-prompt rate, a local AI and nothing asked at $0), the row (sizes, never text; the price and its date; the ladder), who set an ask off, a failure to record never failing an ask (askBot with an unreachable database answers, or fails, as its bot did), and the ladder (a full run's counts; a run with nothing to ask is a `none` row; a failing recorder doesn't fail the run) |
| Unit suite | 3,407 tests: 3,404 pass, 2 skipped, 1 fail. The fail is tests/cards.test.js's cards-misses world, which ran while check-ai-usage.js wrote to the same database. Run alone it passes 18 of 18 |
| check-ai-usage.js (new) | ALL PASS (35) on the dev server with the stand-in bot. It drives Ask ChatGPT for me (answered, then failed), the desk's Run now, a copied prompt's brief read by ChatGPT (once; a browser's read isn't an ask), and a do-it-yourself ask with its refused answer. Then it checks the desk's page at 390: site admins only, its sums and projection, nothing wider than the screen, no page errors, and no row outside the fixture's |
| Impeccable | shape, then critique: a design review and the detector, which found no anti-patterns, no overflow, and contrast and tap targets that pass. Fixed in one batch, then one confirming look |
| `next build` (the dev server stopped) | compiled, 174 of 174 pages (1.3's 173 and /desk/ai's route) |
| golden, blind, season-forward | not run: 1.4 changes no scoring, rulebook, or result a game is scored from |

### Release prep's commits

- **b21cb7ca:** the record: 0490, ai-prices.ts, ai-usage.ts, the gateways (askBot, runJob and its ladder, the do-it-yourself ask, the
  brief), every bot call site labelled, tests/ai-usage.test.js.
- **ffb8e169:** the desk's page (desk-ai.ts, /api/desk/ai, desk/ai.tsx, Find's row), the paid pass's estimate (est_pass_usd), and
  check-ai-usage.js.
- The commit with this file: AI-USAGE.md, this file, and scripts/dev-test/ai-baseline.js (the rebuilt baseline).

## Rollback

`bash scripts/server/rollback.sh` goes back to the release before (docs/DEPLOY.md). 1.3's code never reads `ai_usage`, so the table
stays, unused, with whatever was recorded while 1.4 ran. Leave it for the next release. To remove it, `DROP TABLE ai_usage` and delete
schema_migrations' `0490_ai_usage.sql` row. Nothing else depends on it.
