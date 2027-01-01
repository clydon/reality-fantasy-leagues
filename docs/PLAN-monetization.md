# Plan: Autopilot, one payment for a show's season

> **Status (December 31, 2026):** step 0, counting what the AI costs, is live since release 1.4. The price and the wait ads are still the user's to choose; step 1, look once, is next.
>
> *Before that:* **Status (2026-12-21): direction set by the user, two choices open (the price, the wait ads). Step 0 (tracking) is being built
> as release 1.4.** Replaces PLAN-ai-access.md, which stays for its usage measurements and the ChatGPT link's stages.

## In short

- **Everything plays free, always.** Every AI job has a free do-it-yourself way (PLAN-diy.md).
- **One thing is for sale: Autopilot for one show's season, $4.99, bought once by one person for their whole couch.** Results,
  write-ups and the rest arrive by themselves, and nobody on the couch does anything.
- **The bot looks once an episode, and again only when something's open or disputed.** Every couch watching a show shares its
  answers, so a show costs about the same whether one couch or a hundred watch it.
- **Don't charge until that second part is built.** The way the bot works today, one show costs more than one payment covers. Looking
  once, one payment covers its show.

## The user's words (2026-12-21)

- "our bot (and any convenience AI feature) will eventually be subscription gated. or whatever you think is the best
  implementation. We should always have the free option of DIY, but we will soon want the bots to be paid access."
- "My thought is having a per show/season payment for automation. And figure out a fair price with the consideration that we will
  eventually be able to save our own money needed to run the shows because if other couches add the same show we can piggy back off
  their data and only ask the AI bots for questions that haven't been answered or are questioned in one or more couches. Or you can
  think of another way to both get accurate data and serve it to the user. Or just 'crowd source' data."
- "i think the ability to track AI usage now is important."
- Turned down: creator leagues, bars and venues, streaming affiliate links, individual supporter payments. Don't bring them back.

Earlier decisions this keeps: "ask only the difference" (2026-11-16), another couch's results offered with one tap and automatic
once two agree (PLAN-diy.md decision 1), and the couch's own taps standing at noon when no research is in (decision 2).

## What's free, and what Autopilot does

| Job | Free | With Autopilot |
|---|---|---|
| Playing any game, the watch along, chat, reveals | Yes | Yes |
| Sports scores | Yes: they come from free data, no AI | The same |
| An episode's results | One tap when another couch or the bot already has them. Otherwise get them yourselves: tap what happened, or a link to your own ChatGPT. Your taps stand at noon the next day | They arrive by themselves: who went home within minutes, everything by noon |
| Write-ups, headlines, trivia | When someone has brought them in | Every episode |
| Your couch's own moments ("did someone cry?") | Ask ChatGPT yourself, or tap them | Checked every episode |
| A second look at a result | Ask someone on the couch, or ChatGPT yourself | The bot looks again and shows its sources (20 a season, then the free way) |
| Typing a game into being | Our own reader (being trained); what it can't read, ChatGPT yourself | The same, and what our reader can't read is answered at once |

Nobody is ever locked out of a result. What's sold is not having to do it.

**Why a couch, a season, once:** the person who runs the league does the weekly work, so they're the one who'd pay to stop doing it.
Everyone on the couch gets it. No renewal: a new season asks once, at its premiere. The app already works this way: a couch and season
choose how results get in (`results_plans`), and Autopilot is listed there at $5, "Free during beta" (`results-ways.ts`).

**One tap, the $1 tier, goes.** Card fees keep 33 cents of a dollar, and one thing to buy is easier to explain than two.

## The price: $4.99

**What a season costs us,** on the cheapest model that can search the web (OpenAI's gpt-6-luna). The search fee is most of the bill,
and every run pays it again.

| How the bot works | A season | Where the number comes from |
|---|---|---|
| Today: six runs an episode (a quick check, two full looks, facts, trivia, bingo), each searching afresh | $5 to $18 | Rebuilt by the tracking lane from five real show-seasons (AI-USAGE.md) |
| Looking once: one full look an episode, a quick check only when nobody tapped who left, and the extras written from what's already stored, without searching | $1.30 to $3.50 | An estimate from the same per-run costs, until step 1 is measured |

**Shrinking the question saves almost nothing (about 1%):** a run that asks two things searches as much as one that asks forty. The
saving is in runs that don't happen.

**What we keep of each payment,** on the web with Stripe (2.9% + 30¢), or with Stripe also handling sales tax and disputes (3.5% more):

| Price | Stripe | Stripe handling tax | Covers one show's season... |
|---|---|---|---|
| $2.99 | $2.60 | $2.50 | looking once: only at the low end |
| **$4.99** | **$4.55** | **$4.37** | **looking once: yes, from the first couch** |
| $9.99 | $9.40 | $9.05 | the way it works today: about half the range |

**What fans pay elsewhere:** RealTVFantasy, the only paid reality-TV app found, charges $14.99 for live scoring in one league, and its
free scores come 24 to 48 hours after the episode. Yahoo's paid tier is $39.99 a year. $4.99 for a whole couch is fair next to both.

- **From a season's halfway episode it's $2.99.** Late buyers expect to pay less.
- **Money back** if Autopilot misses an episode's noon, or within the first two episodes for any reason.
- **Web checkout only.** The app is a website, so no app store takes 15%.

Prices read 2026-12-21: [OpenAI](https://developers.openai.com/api/docs/pricing), [Stripe](https://stripe.com/pricing),
[Stripe's tax and disputes service](https://stripe.com/managed-payments),
[RealTVFantasy](https://apps.apple.com/us/app/realtvfantasy/id1513607707), [Yahoo](https://fantasysports.yahoo.com/lp/plus).

## Crowd-sourced results: accurate and nearly free

Every question about an episode collects **voices**. A question is settled when two independent voices agree and none disagrees. The
bot is one more voice, asked last, and only about what's still open.

1. **Already known.** Another couch, or an earlier look, settled it. Nothing to do.
2. **The show's own sources,** read by a program for free: ESPN for sports, survivoR and True Dork Times for Survivor (PLAN-diy.md
   decisions 13 and 14).
3. **The couches' own taps,** from the watch along (Score it), and from fixes on the Episodes tab (add, remove, change, a second
   opinion: the design round now running). This is the crowd, and those two screens are how it speaks. Two different couches agreeing
   settles it for everyone.
4. **The bot looks once,** in one ask that carries every couch's own moments, instead of one ask a couch. It looks again only when
   something is still unanswered or disputed. Trivia, bingo and write-ups are written from the answers it already has.
5. **Noon.** Whatever's settled is final. Later, a change needs a second look that agrees, as today.

**Why this is more accurate, not only cheaper:** couches watched the episode, so they're reliable on what everybody saw (who went home,
who won immunity). The bot is better at what nobody tapped (who got the most confessionals). Each covers what the other misses.

**Guards:** a couch's taps change only its own games until a second couch agrees. Anyone can question a result, which sends it to the
bot. There are no prizes, so there's little to gain from cheating. The tracker keeps how often each kind of voice matched the final, so
we can later count a reliable one for more.

**Where it stands today** (the tracking lane's finding, 2026-12-21): only a re-ask for missing answers reuses what's known. The second
full look an episode asks every question again, though the first left only 1 to 2% of answers unsure. Skipping it when nothing's open
saves about 15% by itself; the rest of the saving is the quick check and the extras not searching.

## The order

| Step | What | Size | Done when |
|---|---|---|---|
| 0 | **Track every AI ask** (release 1.4, building now): cost a show-season, an episode, a couch, a feature; how much was already answered. Findings in AI-USAGE.md | M | The desk shows real numbers for a full season |
| 1 | **Look once:** the five rungs above, for every show. No quick check when who left is already settled, no second look when nothing's open, extras written from stored answers | L | On the season tapes, results are at least as accurate as today's, and a season costs $1.30 to $3.50 by the tracker |
| 2 | **A paid AI for paid shows.** Test the cheap models on the season tapes against results we already know, and pick by accuracy first | M | Its results match the finals at least as often as today's bot |
| 3 | **The pass:** checkout, one check of what a couch has paid for, the offer and its words (a design round), refunds, the Terms | L | A couch can buy, use and refund it end to end |
| 4 | **Switch it on at a new season's premiere.** Seasons already running stay free to their end | S | |

**Step 2 has to come before charging.** Today's bot is ChatGPT in a browser, signed out. It's fine for a free hobby, but it has stopped
answering before (2026-11-16), and selling its answers is likely against OpenAI's terms.

**The spending rule changes at step 3, for paid couches only.** Today nothing a person can reach may spend the site's paid AI keys.
Autopilot's asks will, behind the check of what the couch has paid for, with a limit per couch and a daily ceiling for the whole site.
When the ceiling is hit, extras (second looks, typed games) wait first; results never do.

## Before we charge anyone (step 3's checklist)

The day we charge, the site is commercial. Check each service's current terms first:
- **TMDB** (show art): free for non-commercial use; a commercial licence is needed (PLAN-ai-access.md).
- **Reddit** (the watch along's comments), **ESPN's data feeds** (sports) and **KLIPY** (GIFs): not checked yet.
- **Hosting:** Oracle's free server and Neon. Not checked for commercial use yet.
- **Our Terms:** the paid part and refunds. **Taxes:** who handles sales tax (Stripe can, for 3.5%).

## Decisions

**The user's (2026-12-21):** one payment per show and season for automation; do-it-yourself stays free; track AI use now; share answers
across couches and crowd-source them; no creator leagues, venues, affiliate links or supporter payments.

**Calls made here (say if you disagree):**
- The couch pays, not the person, and it covers all of that couch's games on that show's season.
- Sports have nothing to sell: their results need no AI.
- Your own couches are always on Autopilot.
- The $1 One tap tier goes.
- Late buyers pay $2.99 from halfway, and the money-back rules above.
- If too few couches buy, the first lever is timing: free couches get the bot's results at noon instead of right away. That would
  change PLAN-diy.md's decision 1, so it's yours to pull.

**Open, the user's:**
1. **The price:** $4.99 (recommended), $2.99 or $9.99.
2. **The wait ads** (your idea from November: a short ad while a free couch waits on the bot, even when the answer is already in).
   Recommended: drop them. Our own estimate was $15 to $50 a month at 1,000 people, and a made-up wait costs trust.
