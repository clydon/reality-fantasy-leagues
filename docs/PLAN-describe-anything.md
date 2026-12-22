# Any game from anyone's words: our model first, GPT as the backup, "this or that" when unsure

> **Status (2026-12-06, evening): Active.**
> - **Live in production:** the small ask for a show's first ask (D3, 824e8064) and on a sport's page (D1b, de6f9e66), today's
>   request its fallback; the choice screen (D4) and D4b rounds 1 and 2.
> - **Measured on ChatGPT:** shows find the game meant 212 of 224 (today's request 150), sure and wrong 4 (46); sports 137 of
>   140 (111), sure and wrong 1 (16).
> - **D5:** our model can't go first yet (round 6's cascade keeps 9% at no wrong game). D3b's shortlist request halves the ask
>   again (never more wrong, 93% found against 95%) and waits on our model hosted (D6).
> - **Local models alone (Ideas 1 and 2):** not yet. The meant game is in their top 3 75% of the time (questions don't raise
>   it), against ChatGPT's 96%. A better reader comes first.
> - **Open for the user:** the cheapest hosted models now that it's live (Open 2), and real descriptions for a better reader
>   (Open 1).
>
> The user's go, 2026-12-05. Takes in the local game writer
> ([PLAN-local-game-writer.md](PLAN-local-game-writer.md), branch `writer`, BACKLOG 156) and the writer branch's "shorter prompts"
> item (its BACKLOG 225, never on master). Started the day Describe your game failed on the user's phone (BACKLOG 400).

## The user's direction (2026-12-05)

> "End goal is cheapest and accurate."

> "Remember we have to consider the casual disjointed blind nature some people will describe games they want to build (blind
> meaning they don't know the apps possible games, capabilities, or the inner workings) we want to be able to build the game they
> want as best as we can. If it makes better sense, tell them "did you want this, or that", because if the game we generate isn't
> what they want it'll discourage them, and there's also a chance or suggestion makes them think "hmmm, actually this other option
> sounds better". We need to make sure all our capabilities and game types can resolve from a human-like description, even if
> it's vague."

## Decided

1. **Cheapest first, GPT last.** Each request goes through readers cheapest first: the words reader (plain code in the app, about
   1 ms), then our own model (a fine-tuned small model on an always-on free server, about 1 s), then GPT through our bot. A reader
   passes the request on whenever it isn't sure. GPT first was considered and refused: it pays for the big ask every time.
2. **A reader's "sure" must be trustworthy, not just often right.** A game that isn't what they wanted discourages them more than a
   question does. So our model keeps a game only when it passes every guard: every number they typed is in the game, no
   question doubled, the words reader doesn't contradict it, its confidence is over a tuned line, and our check passes it.
   Anything less goes to the next reader or becomes a choice.
3. **Three answers, not two.** Every reader answers with one of: a game (sure), **a choice of two or three real games** ("Did you
   want this, or that?", each said in their own words' terms, one tap to build it), or not a game we can make yet. A choice is the
   right answer when the words fit more than one game, and a good one also shows them a game they didn't know to ask for.
4. **GPT's ask gets small.** Today every ask sends about 50,000 characters (about 12,500 tokens), 43,175 of them (86%) the whole
   engine manual (measured 2026-12-05 on Survivor 51). GPT gets: every game in brief (so vague words still find any game and it
   can offer choices), the full detail only for the games the cheaper readers shortlisted, and their draft to correct. The full
   manual only when our check rejects the small ask's answer.
5. **Every game type and capability must resolve from casual words.** Measured by the blind bank (D1): every base and every change
   has descriptions written as people who don't know the app would type them, and each must come back right or inside a fair
   choice.
7. **The AI's questions come from a bank, designed once** (the user, 2026-12-05: "the questions the ai can ask back are all about
   game design, so they can essentially live in a bank of how to present these questions ... each question can be well thought out
   and designed"). Every question it asked was a setting of the game ("what should everyone put their chips on?" is its questions;
   "how big is the chip pile?" its bank). So the AI no longer writes questions: it names which settings its words left open, with its
   best guess for each, and the answer shows each setting's own control from the catalog (its changes' controls, worded as a
   question once: bold-sheet's ROW_ASK and their like), preset to the guess, with a line on why it's asking. A tap applies at once:
   no second ask, no wait, none of the day's asks spent. A question the catalog has no setting for is a gap to design, not free
   text.
   **Built 2026-12-05** (src/new/couch/gallery-bold/open-questions.ts, bold-sheet LeftOpen): every main setting of the catalog's 70
   changes has its question, 62 of them, ranked (the details row's 3, never asked, aside); `scripts/dev-test/check-open-questions.js`
   fails on a setting without one, so a new one can't reach Describe unworded. Two at most are asked, of the ones their words didn't
   give a value (a number only if they typed it; a choice only if the AI quoted their words for that change). So the AI doesn't name
   them: no change to its request, no new run. Sports' settings (their own catalog) come with Describe for sports (BACKLOG 401).
6. **It learns from GPT.** Each GPT answer someone goes on to start becomes a training example for our model, so GPT is asked less
   over time.

## The blind bank (how it's measured)

`tests/fixtures/game-words/blind-bank.json`: for every gallery base, four descriptions in four voices, and for every change, its
own requests, each keyed by hand.

| Voice | Who types it |
|---|---|
| **plain** | Says how it plays, in their own words, not the app's |
| **casual** | Short and sloppy, as texted |
| **vague** | The gist or the feeling, almost no mechanics |
| **blind** | Rambling, out of order, other apps' words (fantasy football, office pools), maybe a wrong term |

Each is keyed with the game it means (`base`) and the other games a fair reader could take it for (`alsoCouldBe`). Scored per
reader (`scripts/dev-test/describe-bank.js`):

- **right**: sure, and the right game. **choice**: a choice that includes the right game (right for vague and blind words; for
  plain words it's a miss the reader should learn).
- **asked when it could tell**: a choice on plain words with one obvious game.
- **wrong and sure**: the worst. Target: none on plain and casual words, at most 2% overall.
- **lost**: unsure with no useful choice.

A quarter of the bank (one description of each base, its voice rotating) is held out: never used to tune a prompt, a guard or the
model, only to measure them. Descriptions people typed on the live site join it as a sealed set kept outside the repo (real data).

## D1's numbers (2026-12-05)

The bank: 224 descriptions (four voices for each of the 56 show bases; 56 held out) and 140 change requests (a new game and an
edit for each of the 70 changes; 35 held out), written by four writers told to avoid each game's own words (none of the vague or
blind rows says its game's name), keyed by them and spot-checked. Built by `scripts/dev-test/blind-bank-build.js`.

| Reader | Sure | Right when sure | Wrong and sure | Right game reached (sure, or in a choice of 3) | Changes got |
|---|---|---|---|---|---|
| Words, then the meaning ranking's top 3 as the choice (no AI) | 4 of 224 | 2 of 4 | 2 (1%) | 137 (61%): plain 80%, casual 73%, vague 41%, blind 50% | 31% |
| Our model, round 4 (tuned 0.8B; its own top 3 as the choice) | 146 of 224 | 53 (36%) | 78 (35%) | 82 (37%) | 38% (45% wrong and sure) |

What it says:
- **No reader we have can serve someone who doesn't know the app yet.** The words reader is safe but almost never sure on words
  that aren't the app's; the meaning ranking's three choices miss the game they mean 4 times in 10.
- **Our model must not go first as it is.** It's sure two times in three and wrong on most of those, pulled toward Fantasy league
  (20 wrong) and Solo (20): it learned the catalog's phrasing, not people's. The guards (Decided 2) are required, and its
  training data needs people's phrasing (the bank's tuning rows, and paraphrases in the four voices).
- **The word matcher's menu lags the catalog** (a change added since November crashed it: guarded 2026-12-05); D5 rebuilds it.
- The model answered in about 0.2 s an ask on the GPU (about 0.7 s on 4 CPU threads, measured the same day).
- GPT's numbers on the bank (D2) set the bar the cheaper readers must reach before they go first.

## D2 and D3 on the held rows (2026-12-05, ChatGPT through the PC's bot)

The 56 held descriptions, both requests scored alike (`describe-bank.js --reader=gpt|gpt-order --part=held --report`): a sure game
is placed on the gallery's nearest bases (a Fantasy league ordered with teams is the Team battle card's game), and a game that isn't
built yet (Me vs the bot, Two against one, Keeper league, Two shows: no game on its card) answered with "we can't make that yet" is
its own class, not-yet, an honest answer. Every answer from ChatGPT; none from the bot's fallback.

| Request | Size | Median | Right | Fair choice | Not yet, said so | Sure on a close game | Sure and wrong | Lost |
|---|---|---|---|---|---|---|---|---|
| Today's (D2) | 50,000 characters | 22 s | 33 (59%) | 2 (4%) | 3 (5%) | 4 (7%) | 8 (14%) | 6 (11%) |
| The small ask (D3, first version) | 31,900 | 16 s | 32 (57%) | 18 (32%) | 4 (7%) | 0 | 1 (2%) | 1 (2%) |

What it says:
- **The small ask finds the game they mean 54 times in 56** (sure, in a choice, or "not yet"), today's request 38. It hands
  someone a game they didn't mean once (today's: 12, 4 of them close calls on vague words). The bar (Decided 2: at most 2%) is met.
- **Its cost is asking more:** 18 choices. 11 are real choices of two or three games, mostly on vague words, where a choice is
  the right answer. 7 are the one right game it couldn't make as described: an order that didn't build (4: Over/under on Dancing
  with the Stars and Host on The Traitors, cards that don't build on those shows at all (BACKLOG 404); a change a stages game
  doesn't take; Mini games, which an order can't make) or `fit: no` (3: two over a detail it can't do yet, one over Live calls,
  not built yet). Those want the reader to build what it can and say what it couldn't (to tune on the tuning rows), and the cards
  fixed, not a choice screen.
- Its one wrong game was a format slip (`halves` and `total` on bare lines, without the `+`); its one lost row ("a bunch of
  little coin flips before the season starts", Who outlasts whom) today's request lost too.
- So D4 (the choice screen) is what the small ask needs to go live: a third of its answers are choices.

## D2 and D3 on all 224 (2026-12-05, finished about 21:50)

The same scoring on every description (`--part=all --report`), the held 56 and the 168 tuning rows; every answer from ChatGPT
(224 and 224), none from the bot's fallback.

| Request | Median | Right | Fair choice | Not yet, said so | Sure on a close game | Sure and wrong | Lost |
|---|---|---|---|---|---|---|---|
| Today's (D2) | 23 s | 129 (58%) | 6 (3%) | 15 (7%) | 12 (5%) | 46 (21%) | 16 (7%) |
| The small ask (D3, first version) | 16 s | 146 (65%) | 52 (23%) | 13 (6%) | 2 (1%) | 5 (2%) | 6 (3%) |

By how it was said (right or in a fair choice / sure and wrong):

| | Plain | Casual | Vague | Blind |
|---|---|---|---|---|
| Today's | 77% / 16% | 63% / 21% | 34% / 39% | 68% / 5% |
| The small ask | 95% / 0% | 88% / 5% | 86% / 4% | 86% / 0% |

What it says:
- **The small ask finds the game they mean 211 times in 224** (sure, in a choice, or "not yet"), today's request 150; it hands
  someone a game they didn't mean 7 times (today's: 58). Vague words gain most: 86% right or in a choice, against 34%.
- **The target for sure and wrong (line 72: none on plain and casual words, at most 2% overall) is just missed:** 5 (2.2%), 3 on
  casual words. Three asked for a game not built yet and got the nearest that plays, sure (Keeper league and Me vs the bot twice:
  "hold onto 2 from our last squad", "can a robot play fantasy w me", "someone across from me ... even if it's not a real
  person"); two misread ("a guess about how close the ending will be" as Over/under; "winner of before the merge n winner after"
  as a Fantasy league). The next version's first job: a game not built yet answered "not yet", never sure.
- **A choice is a quarter of its answers** (52), half of them on vague words (28 of 56): D4's screen carries the small ask.

## Steps

- **D1. The blind bank and today's coverage** (done 2026-12-05, numbers above): `tests/fixtures/game-words/blind-bank.json`,
  `scripts/dev-test/describe-bank.js` (`--reader=words|meaning|both|model`, `--part=held|tune|all`, `--bank=` for a sealed set).
  Sports' bases follow (D1b).
- **D1b. The sports check (the user, 2026-12-06: "Do we need to do a sports check? We can limit it to the big 4 US sports").**
  Needed: a sport's page never goes through the small ask (Describe's route sends it today's full request), so nothing above
  covers sports, and no saving reaches them.
  - **The sports bank** (`tests/fixtures/game-words/sports-blind-bank.json`, `blind-bank-build.js --sports`): the 35 games the
    big 4 offer (start-gallery/sports.js), four voices each, 140 descriptions (NFL 44, NBA 30, MLB 35, NHL 31), a quarter held
    out. Four writers wrote them, one for each voice, without the games' names.
  - **Scoring:** `describe-bank.js --bank=<the sports bank>` asks today's request the way the route does for a sport's page
    (the sport's manual and standard games, checked as a sport's). Each game is placed on the league's nearest sports games
    (compare.js nearestSportBases). A sports game counts as "not built yet" by its own state (9 are coming).
  - **The fixture's limit:** a page is a league, a label and playoffs or not. It doesn't tell a league's season from a team's
    games, so every page shows all of a sport's standard games.
  - **Seen on the first answer (one from Codex, a check of the scoring):** it named the NFL's standard "season" game as a
    `preset`. Our check reads a preset as a show's (sportFixes), so the game was lost. If ChatGPT does it too, the generic fix
    is that a sport's standard game named by its id builds that game.
  - **Measured (2026-12-06, all 140 through ChatGPT, none from the bot's fallback): today's request on a sport's page.** Two
    bugs in our check came to light partway and went out in that day's push (824e8064). A sport's standard game named by its id
    was dropped as a show's preset, and a categories or roto game was given a points table it can't have. Every answer is
    scored with them fixed:

    | | Right | Fair choice | Not yet, said so | Sure on a close game | Sure and wrong | Lost |
    |---|---|---|---|---|---|---|
    | All 140 | 80 (57%) | 0 | 31 (22%) | 5 (4%) | 16 (11%) | 8 (6%) |
    | Plain | 60% | 0 | 23% | 0 | 11% | 6% |
    | Casual | 51% | 0 | 23% | 0 | 17% | 9% |
    | Vague | 49% | 0 | 17% | 11% | 17% | 6% |
    | Blind | 69% | 0 | 26% | 3% | 0 | 3% |

    - It finds the game or says honestly it isn't built 79% of the time; sure and wrong 11%, against 21% for today's request on
      shows and 2% for the small ask.
    - It never offers a choice: today's request can't, so a vague description that fits two games comes out as one, or lost.
    - What went wrong:
      - Games not built yet that it built as the nearest that plays: salary cap three times, survivor pool and Beat the Streak
        once each.
      - Guillotine as season points twice: the weekly cut missing.
      - Inside the family of one game's question sheets (props, margin, betting pool, parlay, over/under), several land on a
        neighbour. Some of those are the scorer's placement as much as the game: those games' setups are near twins.
    - The Betting pool is never reached.
  - **Sports onto the small ask: built 2026-12-06, live the same day (de6f9e66, the user: "Yes push")** (the user: "Yes, start
    moving sports onto the small request").
    - **The menu** is the page's own games as Start a game shows them (start-gallery/sports.js `sportGallery`): in full, those
      that can't be made here marked, the sport's games made for another page apart in a line each.
    - **Only the changes Start a game offers** on the games that play there (`changeStates`), so nothing show-only reaches it.
    - **Questions:** the kinds a final or a stat settles.
    - **Six sports examples,** each built on its page in a test.
    - **The page in words:** a league's season, the playoffs, or a team's games.
    - About 15,000 characters, against today's request's 50,000 on a sport's page.
    - **An order naming a sports game is made as Start a game makes it** (`sportGame`, sportGallery's per-game work lifted out;
      the gallery's output is identical on all 16 big-4 pages, and sport-gallery-check passes).
    - **Describe's route asks it first on a sport's page,** with today's request its fallback.
    - **Describe draws a sport's games** with the gallery's pictograms.
    - **A sure answer names its game** as the gallery does: a guillotine league had read "Weekly Lineup", and a show's sure
      answer now names its card too.
    - Checks: `tests/game-words-small-ask.test.js` (the sports menu, examples, a game made for a team's page) and
      `scripts/dev-test/check-describe-sports.js` (the real route with the stand-in bot, at 390, ALL PASS).
    - The bank's team pages are real team pages: capability-rows' cadence "game".
    - **Measured on ChatGPT, all 140 (2026-12-06, none from the bot's fallback):**

      | | Right | Fair choice | Not yet | Should ask | Wrong | Lost | Finds the game |
      |---|---|---|---|---|---|---|---|
      | Small request, all 140 | 96 | 39 | 2 | 2 | 1 | 0 | 137 (98%) |
      | Today's request, all 140 | 80 | 0 | 31 | 5 | 16 | 8 | 111 (79%) |
      | Small request, held 35 | 24 | 11 | 0 | 0 | 0 | 0 | 35 (100%) |
      | Today's request, held 35 | 19 | 0 | 6 | 1 | 6 | 3 | 25 (71%) |

      - The one sure and wrong: a head-to-head league read as most weeks won (near twins).
      - Median request 15,400 characters against 37,700; median answer 18 s against 32 s.
- **D2. Today's GPT on the bank:** the current prompt, the baseline every later change must match or beat. Running since
  2026-12-05 on ChatGPT through the PC's bot (the user's pick over a paid stand-in; paced 20 to 45 s between asks, so no burst):
  `describe-bank.js --reader=gpt`, held rows first, every answer kept in `.ui-atlas/describe-bank/gpt-chatgpt.jsonl` and scored
  afresh from its raw text on each `--report`. A playable game with a detail to settle (its check's state "ask") counts as sure,
  as Describe's screen shows it; our check's own "Which game?" (five presets only) is its choice. Done on all 224 (2026-12-05,
  numbers above).
- **D3. GPT's small ask:** the catalog in brief, the shortlist in full, the draft to correct, choices allowed; measured against D2.
  Then live (the bot's asks shrink for everyone). **First version (2026-12-05):** `scripts/dev-test/writer-spike/gpt-order.js`,
  ported from the writer branch's reader 3: GPT picks from the gallery's menu (an order) and our catalog builds the game; `fit:
  choice` with `or:` lines is "Did you want this, or that?"; `said:` quotes and `cant:` lines feed What we heard. 31,900
  characters (about 8,000 tokens) against today's 50,000, every worked example builds and plays; one live answer: 19 s, right.
  `describe-bank.js --reader=gpt-order`. **Measured on all 224 (2026-12-05, above): far safer than today's request.**
  - **Live behind Describe's route 2026-12-06 (not pushed).**
    - The small ask is in the library (src/lib/game/game-words/order; the writer-spike scripts re-export it).
    - The route asks it first for a show's first ask. Today's request is the fallback when our check refuses its answer: 6 of
      the 224 logged answers, all cards BACKLOG 404 lists. Changes, held games and sports keep today's request.
    - Each ask's result records which request made it.
    - Checked: tests/game-words-small-ask.test.js, check-game-words.js, check-describe-wait.js and check-describe-choice.js all
      pass; the bank's numbers are unchanged.
  - **Moments the show doesn't track: the small ask's own new-moment line (2026-12-06, measured on all 224 overnight).** A `cant:`
    line takes a third part, `| new: <the moment, a few words>`, which the route rates and offers for research like today's
    request's made-up moments (BACKLOG 42). Every answer from ChatGPT, none from the bot's fallback:

    | Request | Median | Right | Fair choice | Not yet, said so | Sure on a close game | Sure and wrong | Lost |
    |---|---|---|---|---|---|---|---|
    | The small ask, first version (scored after BACKLOG 404) | 16 s | 151 (67%) | 47 (21%) | 13 (6%) | 2 (1%) | 5 (2%) | 6 (3%) |
    | The small ask with the new-moment line | 18 s | 151 (67%) | 48 (21%) | 13 (6%) | 3 (1%) | 4 (2%) | 5 (2%) |
    | The same two on the held 56 | | 34 / 38 | 16 / 13 | 4 / 4 | 0 / 0 | 1 / 0 | 1 / 1 |

    - It made up a moment 4 times in 224, each where the words asked for one the show doesn't track: crying and blindsides on
      Survivor's bingo card, "blindsides or tears" for the biggest drama, a recruited Traitor on The Traitors' sheet.
    - Otherwise the same: 6 rows better and 5 worse, ChatGPT's own variation. The four sure-and-wrong: "start the best ones every
      week" as Best ball (a fair second reading), a plain survival pool as No repeats, the Host game (a different person writes the
      week's three things) as Calls, Mini games as Bingo. Plain words lost their clean record (0 to 2 wrong), casual and vague words
      gained (3 to 2, 2 to 0).
    - The target (none sure and wrong on plain and casual words, at most 2% overall) is still just missed: 4 (1.8%), all four on
      plain and casual words.
    - **Measured and dropped (2026-12-06): reading a change line written without its "+" as an add.** On the first version's 224
      answers it turned 5 right answers into choices and gained none: those bare lines restate the base's own parts ("redraft
      overall=points" on a redraft, a bank's own chips), and adding them breaks a game that was right.
  Next for it, tuned on the tuning rows: build what an order can and say what it couldn't (a change that doesn't build, `fit: no`
  over a detail), then trim the menu.
- **D3b. Our model first, then ChatGPT on a smaller request (Decided 4; the user, 2026-12-06: "I thought the idea was the
  process would be our llm first then it would pass it's response to chatgpt. The idea is to greatly reduce the token usage of
  chatgpt").** Every description still goes to ChatGPT; our readers only cut its request.
  - **Built:** the small ask's library takes a shortlist and a draft: `prompt(words, pg, { shortlist, draft })`.
    - The shortlisted games go in full; every other game gets one line, so the words can still reach a game the shortlist missed.
    - Only the changes those games' kinds take go in, and only the draft's changes keep their controls.
    - The questions' part goes in only for a game of questions, with the shortlisted games' examples, then the draft to check.
    - Today's request is byte-identical (`tests/game-words-small-ask.test.js`).
  - **Measured locally** (`scripts/dev-test/describe-shortlist.js`, round 6 and the meaning reader merged, on the 112
    descriptions round 6 wasn't trained on):

    | Shortlist of | The meant game on it | The request (median) |
    |---|---|---|
    | 1 | 42% | |
    | 4 | 78% | |
    | 5 | 80% | about 3,500 tokens (56% fewer than the small ask's 8,000) |
    | 8 | 87% | about 3,800 tokens (53% fewer); against production's 12,500, 70% fewer |
    | 10 | 91% | |

    By how it was said, top 4: plain 96%, casual 75%, vague 75%, blind 64% (ChatGPT alone finds the meant game 96%, 93%, 93%
    and 100%). Our model alone: first 43%, top 4 65%, top 6 74%, top 8 74%. So our readers can't replace ChatGPT, only cut its
    request.
  - **Measured on ChatGPT (2026-12-06, all 224, none from the bot's fallback):** `describe-bank.js --reader=gpt-shortlist`,
    a shortlist of 8 from round 6's kept shortlists and drafts, against the small ask (with its new-moment line) on the same
    descriptions:

    | | Right | Fair choice | Not yet | Close | Wrong | Lost | Finds the game |
    |---|---|---|---|---|---|---|---|
    | Shortlist, all 224 | 156 | 36 | 17 | 2 | 2 | 11 | 209 (93%) |
    | Small ask, all 224 | 151 | 48 | 13 | 3 | 4 | 5 | 212 (95%) |
    | Shortlist, the 112 never trained on | 75 | 19 | 8 | 1 | 1 | 8 | 102 (91%) |
    | Small ask, the same 112 | 78 | 23 | 6 | 0 | 2 | 3 | 107 (96%) |
    | Shortlist, held 56 | 36 | 10 | 6 | 0 | 0 | 4 | 52 (93%) |
    | Small ask, held 56 | 38 | 13 | 4 | 0 | 0 | 1 | 55 (98%) |

    - **Half the tokens** (median 15,691 characters, about 3,900 tokens, against 32,000), the same speed (median 17 s: the
      bot's time is the page, not the reading).
    - **Never more wrong:** 2 sure and wrong against 4. ChatGPT is more decisive with a shortlist (more right, fewer choices).
    - **The cost is the shortlist's misses.** The meant game was off the 8-game shortlist on 23 of 224. There ChatGPT still
      found it 12 times from the one-line list, where the small ask found it 17. Lost goes from 5 to 11. On the descriptions
      the model never saw, 91% against 96%.
    - So a better shortlist closes the gap: 10 games (91% hit on unseen words), or better readers (D5).
    - It still needs our model on a server to go live (D6).
  - **In production it needs our model on a server** (D6); until then, only on this PC.
- **D4. "Did you want this, or that?" on Describe:** the choice screen, through docs/DESIGN-PROCESS.md (Intent, then
  Perception-First Design, then Impeccable, the screenshot story at 390). **Built and checked 2026-12-05; approved by the user the
  same day** ("Yes unless you think it can greatly improve or you have a better idea"), so the server side (D3 live) is next after
  D4b round 2. The round's papers are docs/design-round/describe-choice-spec.md, -first-view.md, -shape.md and -check.md; the screen
  is describe.tsx Choosing; `scripts/dev-test/check-describe-choice.js` renders real answers from the ChatGPT runs (the small ask's
  answer made Describe's result by writer-spike/gpt-order.js toResult, handed to the page in the route's place). The server side,
  the small ask live behind Describe's route, comes after the review.
- **D4b. The question families, each designed properly** (the user, 2026-12-05: "each of these questions require a minor design
  session to have the best control possible to help the user design their game correctly"; "we just have to make sure these
  'family' of questions are designed properly"). Every bank question has a family (open-questions.ts: count 18, amount 14,
  scoring 13, picking 13, timing 4); today each uses the catalog's general control (chips, a stepper, a segment, a checklist),
  which works but doesn't help decide (a team size with no sense of who's left; "you choose who plays" against "your best count"
  with nothing to show the difference). One design round a family (docs/DESIGN-PROCESS.md: Intent, PFD, Impeccable, the check,
  the screenshot story, the user's review), the most-asked first; a question that doesn't fit its family's control gets its own.
  The same controls are a game's own settings, so each round improves all of Start a game. **Measured 2026-12-05**
  (`scripts/dev-test/open-questions-asked.js` on the small ask's answers, 153 with a game): the team's two settings lead ("How
  many castaways does everyone pick?" on 37% of answers, "Who scores each week?" 31%), then "Who can everyone pick from?" 6%, then
  nothing over 5%; by family count 95, scoring 59, amount 28, picking 15, timing 2; answers asking two 62%, one 6%, none 32%.
  **Order:** 1. your team (how many you pick, who scores, how many of them: the size change's three settings, asked together on most
  draft games); 2. the other counts (lives, wrong picks forgiven, picks an episode, a final, knockouts, lines on a card);
  3. amounts (a bank, a pot, a budget, a payout); 4. picking (who can be picked, stays or goes, the rest); 5. the rest of scoring,
  and timing.
  - **Round 1, your team: built and checked 2026-12-05 (6c55d32b); the user: "Looks great"**
    (https://claude.ai/artifact/YYfjpe6pQ7wmuiPs1A4jxQ). Approved as built: Make it shared stays at the count.
    - docs/design-round/team-control-spec.md, -first-view.md, -shape.md and -check.md.
    - `src/new/couch/gallery-bold/team-control.tsx`: one control on Describe and on the setup screen's Your team.
    - Every way and stop is our check's. A game scored by place counts everyone; one scored by moments counts everyone as its
      best N of N.
    - Make it shared is said in full, with Undo.
    - `scripts/dev-test/check-team-control.js` holds it.
    - Left: BACKLOG 409 to 412.
  - **The order, measured again after round 1** (2026-12-05: all 224 answers, the team as one question). By family:
    - count 142 (the team 85, the other counts 57);
    - picking 70 (Can two of you have the same castaway? 51 alone, 23% of answers: the team's one question freed the second
      slot);
    - amount 38, scoring 20, timing 9.
  - **Round 2, how everyone gets their castaways: built and checked 2026-12-06**
    (https://claude.ai/artifact/N7z4p5sjHQEMBmwAD9LFnm). On it the user picked the mix for Describe's left-open questions: the
    team and the draft fold to their sentence with Change, small questions stay open (open-fold.tsx).
    - Papers: docs/design-round/draft-control-*.md. The control: `draft-control.tsx`, its words in `draft-words.ts`.
    - The check: `scripts/dev-test/check-draft-control.js`.
    - Its catalog fixes are in the papers. The pool moved to round 2b (BACKLOG 413).
  - Most-asked first, so **round 2 is picking**: how the draft runs (sharing, the order, bids) as one control, and who can be
    picked (the pool). Then the other counts, amounts, and scoring with timing. The rare picking questions (what a pick is,
    picking the same one again, teams, twists, replacements, keepers) stay on the catalog's controls until a later round.
- **D5. Our model, hardened:** merge the writer branch (BACKLOG 156; its engine step 1a needs the scoring checks), the guards, a
  training round on the bank's tuning part, measured on the held-out part.
  - **Master merged into `writer` (2026-12-06, 305cea09),** so the model learns today's menu. Master stays clear of the
    writer's engine steps.
  - **Round 5 (2026-12-06): round 4's recipe on today's menu,** measured with round 4 on the 224 by today's scorer
    (`describe-bank.js --reader=model`, the model's own top 3 as its choice):

    | Model | Right | Choice | Sure on a close game | Sure and wrong | Lost | Changes got (wrong) | An ask |
    |---|---|---|---|---|---|---|---|
    | Round 4 | 59 (26%) | 29 (13%) | 14 (6%) | 72 (32%) | 50 (22%) | 51 of 140 (66) | 257 ms |
    | Round 5 | 51 (23%) | 48 (21%) | 11 (5%) | 62 (28%) | 52 (23%) | 58 of 140 (58) | 258 ms |

  - **The cascade, measured (`scripts/dev-test/describe-cascade.js`, 2026-12-06).** Our model answers first and keeps its game
    only when it passes Decided 2's guards (our check, every number typed in the game, the words reader not sure of another
    game, nothing named twice, a confidence line). Every other row gets GPT's logged small-ask answer. The guards work: with
    the line set for no wrong game on the tuning rows, every game the model kept was right on the held rows. But it keeps
    too few to matter:
    - round 5 kept 7 of 224 (3%), round 4 kept 12 (5%), so GPT is still asked about 19 times in 20;
    - looser lines on round 5's kept answers trade badly: at 0.8 it keeps 14 with 3 wrong, at 0.5 it keeps 40 with 13 wrong;
    - its confidence doesn't separate right from wrong (round 5: no line on its own probability of the game keeps any).

    So neither round can go first.
  - **Round 6 (2026-12-06): round 5's pairs plus the bank's tuning rows, in people's own words**
    (`writer-spike/bank-pairs.js` on `writer`). Each game's three tuning rows were split two and one:
    - part A, the two, is trained on, each answered from GPT's logged small-ask answers: 62 games, 31 "open", 12 "not built
      yet", each 8 times (840 of 16,181 pairs);
    - part B, the third, only sets the cascade's line;
    - the held 56 tune nothing.

    On the 112 descriptions no round was trained on (part B and the held rows), with the line set on part B and the small
    ask (with its new-moment line) for the rest:

    | Model | Right | Sure and wrong | Kept by the cascade | Of those, wrong |
    |---|---|---|---|---|
    | Round 4 | 30 | 37 | 4 (4%) | 0 (1 a close game) |
    | Round 5 | 27 | 35 | 4 (4%) | 0 |
    | Round 6 | 42 | 35 | 10 (9%) | 0 (1 a close game) |

    - People's phrasing helps it find the game (27 to 42 right), not doubt itself (35 sure and wrong either way). So the
      guards still turn most of its games away, and GPT would be asked about 10 times in 11.
    - Its change requests got worse (50 of 140 got, 73 wrong, against round 5's 58 and 58): the bank's change rows weren't
      in its pairs.
    - About 0.2 s an answer on the GPU (with its three likeliest games, about a second).
  - **Where D5 stands (2026-12-06): our model can't go first yet; GPT's small ask goes first (D3).** People's phrasing is
    the lever that worked, so the next round needs much more of it:
    - paraphrases in the four voices, from an AI writer (the user's call: which, and its cost);
    - the sealed set of real descriptions (Open 1).

    The cascade check measures each round as it is built.
- **D6. Hosting and the cascade:** a free always-on server (an Oracle Arm VM, the user's account) running the model, and Describe's
  route asking words, then the model, then GPT.
- **D7. The learning loop:** started games' words and games into the model's training.

## Ideas (the user's, 2026-12-06; not planned yet)

1. **A team of local models, no ChatGPT in the loop** (the user: "just 2 or 3 or 4 llms ... that do their specific job well"). On the
   free Arm server (2 cores, 12 GB): about 3 or 4 small models up to roughly 4B, one after another, each with its fixed
   instructions cached, about 10 to 20 s in all; a 7-8B is 20-40 s a call on 2 cores, too slow for someone waiting.

   A team that suits small models:
   - a translator: casual words and outside references into plain mechanics ("my office knockout pool": pick one a week, out
     when wrong, no repeats);
   - two different readers voting on the game: agree, build it; disagree, a question;
   - a settings filler once the game is known;
   - our code check.

   Measured on the 112 unseen descriptions (round 6 and the meaning reader's kept answers):
   - the exact game 43%, the right kind of the 9 only 58%: narrower jobs alone don't fix it;
   - when the two agree on the game (31% of descriptions) they're right 77% (91% with a fair second reading); on the kind
     (46%), 84%; on plain words they agree half the time, right 13 of 14;
   - the gap to ChatGPT is knowledge of outside references (found on blind words: ChatGPT 100%, the readers' top 4 64%), so the
     translator needs the most training data in people's words.
2. **A clarifying question or two is fine** (the user: "its not a dealbreak if the user gets asked one or two clarifying questions.
   even if it has to be entered in plain text (with an optional 'whatever you think is best' option)").
   - It asks about how the game plays, before naming games ("When someone picks wrong, are they out for good, or do they get
     another chance?").
   - The catalog writes it, no AI: it takes the readers' top few games and asks the difference that splits them best, in plain
     words from a bank, as Decided 7's setting questions are.
   - **The answers are structured** (the user, the same day: "ideally a free text clarifying question would be bad design, so as
     much as we can abstract our questions into a structured multichoice or variable-control form is best"). Each question is a
     multiple choice of the ways the candidate games differ, or a setting's own control, preset to the readers' best guess, with
     "Whatever you think is best" (the readers' top pick). Free text only where no structured form fits: a gap to design, as
     Decided 7 treats a question the catalog has no setting for.
   - It turns a 56-way choice into the narrow one small models handle. The readers' merged top 4 holds the meant game 78% of
     the time, so one good question could take local-only from 43% toward that.
   - Measurable before anything is built: a script answers each question as the bank's keyed game would and counts how often
     one or two questions land on it.
   - **Measured 2026-12-06** (`scripts/dev-test/describe-questions.js`; no ChatGPT, no GPU). It takes the readers' kept
     rankings, then asks the catalog's questions in plain words. The person answers as their game works, or "Something else"
     when their answer isn't shown. On the 100 built-game descriptions round 6 never trained on:

     | | First right | In a choice of 3 |
     |---|---|---|
     | The two readers alone | 47% | 75% |
     | After 1 question | 73% | 88% |
     | After 2 questions | 87% | 97% |

     - **By voice,** first right after 2: plain 96%, casual 92%, vague 88%, blind 72% (blind 100% in a choice of 3).
     - **The questions asked most:** which shelf sounds like it, how someone wins, how a guess is answered, bets, how castaways
       are chosen, who scores each week, twists.
     - **Near twins:** the catalog's own pieces as a yes or no ("Is this part of your game: ...") tell them apart (a cap, one
       from each tribe, reversed points). Without them, fantasy = cap, outlast = reverse = spread and bank = props.
     - **A best case.** The person answers every question as their game works, even details they never thought about (they'd
       answer a replacement rule with "Whatever you think is best"). The shelves can mislead: Head-to-head league sits on the
       Fantasy shelf.
     - The 24 not-yet rows are left out: a local reader can't say "not yet" yet.
     - Questions about any difference, the catalog's internal rows included (no person could answer them): 90% and 98%.
     - **The stand-in's answers (2026-12-06; all 100, none from the fallback):** ChatGPT got only the words and every
       question, with "?" for "Whatever you think is best" (`describe-questions.js --person=standin`). The questions as
       written made it worse:

       | On the 100 never trained on | First right | In a choice of 3 |
       |---|---|---|
       | The two readers alone | 47% | 75% |
       | 2 questions, an answer drops what doesn't fit | 39% | 50% |
       | 2 questions, an answer only weighs it down (a quarter) | 53% | 75% |
       | The same, without the least reliable questions | 55% | 75% |

       - A quarter of the questions got "Whatever you think is best", and 49 meant games were answered away.
       - **The questions asked most were the least reliable.** The stand-in's answer was the meant game's only 49% of the time
         for who scores each week, 60% for what a pick means, 67% for the shelf, 73-75% for how and when a guess is answered,
         and 80% for how someone wins.
       - **The specific ones held, 97-100%:** a final, a budget, trading, reversed points, one from each tribe, bounties, the
         season's shape.
       - A piece a person never mentions reads "No": fantasy's replacements dropped fantasy.
       - The shelves mislead: Head-to-head league sits on the Fantasy shelf.
     - **So questions can't close the gap on today's readers.** The meant game is off the readers' first three a quarter of
       the time, and a realistic answer narrows little.
       - Removing ChatGPT needs a much better reader first: a bigger local model, or training in people's own words.
       - When questions come, they ask only the reliable kinds, and an answer weighs games rather than drops them.

## Open (the user's)

1. **The real descriptions** typed on the live site (`game_word_asks.words`): in any production backup taken with the scripts of 2026-12-22 or
   later (`game_word_asks.json`).
2. ~~Which AI measures D2 and D3~~ **Decided (the user, 2026-12-06): ChatGPT through the PC's bot, signed back in with
   "Continue as Conor" when it signs out (about every 25 minutes now).** Not Codex, though it works on the free account (GPT-6
   Luna). Codex is a different setup, so its numbers wouldn't compare with ChatGPT's. Its free allowance is one pool for the
   month (6% used on 2026-12-06, resets January 1), and the live site's bot falls back on that same pool; a 224-ask run could
   take a large share of it. **After the release to production, test on the cheapest models** (the user: "down the road after
   we release this feature to prod we will test on the cheapest models").
