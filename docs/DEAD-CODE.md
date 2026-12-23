# Dead code: what went, what stayed, and how we know

Found on 2026-12-23 and taken out the same morning on branch `clean-up`, cut from release 5 at 2d4bc28a2 (with the games page,
release 4.3's front page and settings, and the persona pass in it). **It goes live after release 5, never with it.** The list as it was
decided from, with every row's proof and line numbers, is this file one commit back: `git log --oneline -- docs/DEAD-CODE.md`.

The bar was the user's (2026-12-23): code that is "severely outdated" and that "we strongly believe won't be used or refered to
again". Something only old, unfinished or out of fashion stays, and [says why](#keep-and-why).

## What went

| | Before (release 5 at 2d4bc28a2) | After |
|---|---:|---:|
| Files in the repo | 5,201, 93.4 MB | 4,846, 83.0 MB |
| What a release runs | 1,897 files, 425,437 lines | 1,815 files, 413,204 lines |
| Labs, tests and scripts | 1,461 files, 311,300 lines | 1,356 files, 292,907 lines |
| API routes · pages | 352 · 86 | 336 · 82 |
| Packages installed (of them, not for development) | 847 (532) | 695 (150) |
| **A release, zipped (unpacked)** | **97.8 MB (264 MB)** | **44.8 MB (161 MB)** |

Of the 107 MB a release loses unpacked, the language model, its runtime and its library are 98 (4f), the old `/mock` 4, the app's own code about 4.

A commit a row, each named "Clean-up …" (`git log --oneline --grep "^Clean-up"`):

| Clean-up | What went | Lines | Files |
|---|---|---:|---:|
| 1 | Four design labs that are built or were turned down: Episodes, Home's second and third rounds, Tonight, Tonight's second round | 10,955 | 55 |
| 2 | October's mock of the whole site at `/mock`, its checks and tools, and its copies of the cast photos (the fixtures read the front page's) | 8,407 | 169 |
| 3 | November's Tonight mocks, the studies' scripts, the bench's design pictures | 5,951 | 73 |
| 4a | The rivalry card, its route, its push and its story (BACKLOG 255) | 1,164 | 4 |
| 4b | The pasted check for a season's rule changes. What applied its answers stays: research uses it | 810 | 3 |
| 4d | Tonight's old Up next plate and its Ask the couch sheet; BACKLOG 120 put right (it would have deleted a living file) | 667 | 1 |
| 4e | The test couch's maker and its route (BACKLOG 36 says what's left of it) | 432 | 2 |
| 4f | The language model that ran on the live server after every stored episode, for nobody, with the build's fetch of it and the old button that read it | 635 | 4 |
| 4g | Remind everyone | 307 | 3 |
| 4h | The old wiki read's last code: its episode check, each format's half of it, its notice | 992 | 0 |
| 5 | Stories and walks of screens that are gone | 4,153 | 16 |
| 6a | Ninety-three old pieces inside living files, and two options of the dispute sheet nothing passed (BACKLOG 666) | 1,540 | 0 |
| 6b | The old design's pieces that nothing in it draws | 494 | 3 |
| 6c | Two files nobody imported | 147 | 2 |
| 6d | shadcn's leftovers: two components, its settings file, its stylesheet and its package (158 packages fewer; no version moved) | 101 | 3 |
| 6e | Motion no element has | 53 | 0 |
| 7 | October's study of animation libraries, and three scripts that ran once | 955 | 9 |
| 8 | Eleven API routes nobody calls, and what only they used | 446 | 11 |
| 9 | What light mode left: one set of colours now, and one look in the checks, the Atlas and DESIGN.md | 827 | 1 |
| 10 | A second copy of the phone icon | 0 | 1 |

**What anybody would notice:** nothing on a screen, but for one button of the old design ("Suggested answer", 4f) and the old `/mock`
address (2). Every kept card of a game still being played is made again once after this release (the packages and the engine's files are part
of what they're kept by).

**To put one back:** `git revert <its commit>`; 4f and 6d want `npm ci` after. Tried on each, one at a time: eighteen of the twenty go back without a hand. 2 wants one in next.config.ts, and 4f in package.json and its lock file, where a later row's lines sit
beside theirs.

**What the server does without the model (4f):** nothing asked it after an episode but the job that ran it. A season's research is stored
as before, without being indexed. No migration. The rows it wrote (`episode_text_chunks`) stay, and clearing an episode still clears its
rows. The typed-game writer's experiment, which is not on the server, keeps its own copy (`scripts/dev-test/writer-spike/embed.js`; its
package is a development one now).

### Checked

- **Types and lint:** `tsc` clean on the finished branch and at the end of every group; eslint finds nothing new in anything touched, and the style baseline is 28
  exceptions shorter.
- **The unit set:** 4,318 tests, all pass but two that need a database of their own (skipped, as always). It caught one thing: the play driver still waited for a card
  6a took out.
- **The golden replays** against release 5 as it was: one season of each kind of show (Survivor 49, The Traitors 4, The Challenge 41, Dancing with the Stars 34, Below Deck 10 and 12),
  136 games, 17,452 reads, every one the same. For 4h, every format's words and rules were printed before and after too: 155 sections the same, and only the wiki's gone.
- **A release built and run here** as the live server's is (`build.sh`, `try-release.sh`): it starts, what went answers 404, and what the API checks of 8 now ask of the live routes
  (`check-foundation.js`, `check-draft-prices.js`, `check-view-as.js`) passes.
- **Every screen, before and after:** `check-every-screen.js` against both releases, 31 screens at 390 px. It says the same of both, line for line. 19 pictures are the same to the
  pixel; the other 12 differ only in the made-up people's faces, their games' dots and the clock, which the fixture makes new each time. (Its few failures are older than this:
  BACKLOG 686 and 687.) Thirteen of the older design's pages, the same way: the same to the pixel but for a message's time.
- **The stylesheet** as it's built, rule by rule: 6d loses what only its two components used and the package's own unused rules, and gains nothing; 9 says the same values once.
- **`node scripts/dev-test/dead-code.js`** on the result: nothing new is left with nobody.

## Left, of what was approved

- **4c, episode research on a paid AI** (Claude, Gemini and Grok: 58 pieces of `db/episode-research.js`, 762 lines, with `@anthropic-ai/sdk`): kept, by decision. The user's
  plan for paid automation ([PLAN-monetization.md](PLAN-monetization.md)) may well run on those keys, so nobody can say it won't be referred to again.
- **`walks/create-a-game.js`:** PLAN-create-a-game.md's step B6, still open, turns its paths into scenarios on the app.
- **Row 6a's pieces that are unfinished, not old:** `shared-seats.ts` `seatMoves`, `ours.ts` `copiesReach`, `modules.ts` `leadDesign`, `firstNight` and `ViewId`.
- **The formats' `research.sentences`** (some 110 lines in five files): only the model read them in the app, but the rulebooks' golden test does.
- **`--dark` in seventeen checks of the older design:** harmless, and those checks go with it. So does the editor's half of the Overview layout
  (`use-overview-layout.ts`'s four moves, `PATCH /api/app-settings/overview-layout`), whose screen went in 6b.
- **A theme in saved bench scenarios** (`presentation.theme`): the documents carry it, so the field stays; there's one to choose.
- **`inkOf`** (`src/new/games.ts`), as the colour itself: three branches in flight say it (`watch-along-build`, `watch-along`, `guests`). Out once they've merged.

## Left with nobody since

Not on the list that was decided, so not taken. All small; the same kind as 6a.

- **What the new front page and the new hub left:** `hub/sections.tsx` `GetGoing` 29, `startShow` 17, `GoStep` 13, `startLineOf` 8; `data.ts` `useMyTrivia` 9;
  `keep-up.tsx` `autoShows` 3; `what-ifs.ts` `wallBases` 2; `tools/gameplay-bench/preview/what-if-run.cjs` `one` 10; the `wa-rise` motion in globals.css.
- **Three reads whose only hook was already dead:** `GET /api/me/trivia` (`useMyTrivia`), `GET /api/sports/league` and `GET /api/sports/start` (its POST is in use).
- **`YourGames`** (`src/new/couch/start-game.tsx`) and what it needs: being given a new way in on December 23. Not dead.
- **"Ask the couch and start now"** (`watch-plans.ts`, a plan made with `now: true`) has had no button since November 15. The server's half works.

## How each piece was proved

1. **Who reaches it.** `node scripts/dev-test/dead-code.js` reads the whole repo once (25 to 60 seconds, no server, no database) and
   follows every import, `import()`, `require`, `createRequire`, JSON and CSS import, and every file named by its path in a string,
   from each thing that really starts code. It follows pieces, not only files, the way the bundler does. Its header says how to ask it
   anything here again (`--why=`, `--who=`, `--exports`, `--routes`, `--packages`, `--public`, `--css`, `--without=`).
2. **Who asks for it.** Production's request log, read only, from December 17, 9:14 PM (the move to our own server) to December 23,
   2:09 AM: 17,807 requests, counted by path with ids taken off on the server. Only one signed-in phone shows in it, so "nobody asked"
   was never enough alone: a route is on this list only when no code calls it, nothing outside does, and the log has no hit (one has
   one, a scanner's: row 8).
3. **What the docs say.** The plan, backlog item, audit or commit that built it, replaced it or turned it down.
4. **Plain words.** Every file and every piece on the list was searched for by name as text too, comments aside. What came up was
   another file's own function of the same name, or a check that goes with its row.
5. **What's being built.** Twelve branches in flight on December 23 (front-door, settings-one-door, persona-pass, watch-along,
   watch-along-build, games-page, guests, behind-spoilers, episodes-swipe, couldnt-tell, adds-4.2, release-4.3; most have joined
   release 5 since): none adds a use of anything here.

Before is release 5 at 2d4bc28a2:

| Who starts it | Files before | Lines before | Files now | Lines now |
|---|---:|---:|---:|---:|
| The app: what a release runs | 1,897 | 425,437 | 1,815 | 413,204 |
| gameyourshow.com/play and the front page | 37 | 3,749 | 37 | 3,749 |
| The server's own scripts, migrations and GitHub's jobs | 10 | 1,773 | 9 | 1,758 |
| Labs: pages that are a 404 in production | 101 | 21,868 | 56 | 12,225 |
| Tests | 580 | 117,583 | 579 | 117,311 |
| Scripts run by hand | 780 | 171,849 | 721 | 163,371 |
| Nothing at all | 37 | 4,530 | 8 | 1,057 |

Inside files the app does use, 970 pieces (8,137 lines) were never reached by the app, 498 of them (4,080 lines) by nothing at all; after it 644 pieces (3,762 lines), 207 of them (501 lines) by nothing at all, nearly all of those the names a type file (`.d.ts`) gives for its own module. The engine itself carries almost none: 46 lines of `state-logic.js`.

## Ask the user: the old design

**The question: shall we take the old design out for good?** A person can still switch to it (Settings, "Switch to the older design").

- **Who uses it.** All three accounts in the December 17 backup are on the new design. Since the site moved to our own server that
  night, nobody signed in has opened one of its pages: what did were scanners, without an account. Only one signed-in phone shows in
  that log, though, so count the accounts on production once more before cutting (`user_settings.ui`).
- **How big it is.** 48 pages, 148 components, 60 API routes only it calls, and 48 library files that fall with them: 304 files, about
  41,000 lines, a tenth of the app (counted before this clean-up took a few of them). With it: 34 demo and tour photos (374 KB), 23 checks and a fixture (3,055 lines),
  `db/link-season-cast.js` (348), one package, and the empty Preview system (`src/new/preview.ts`, `ui/preview.tsx`, `fixtures/index.ts`,
  `check-preview.js`, 174 lines), which PLAN-new-design.md:4359 keeps until this day.
- **What it costs while it stays.** Every page of the new design downloads its shell too: 87 KB zipped of the 544 KB the root layout
  loads. Every notification carries two addresses, an old page's and a new one's. `GET /api/leagues/[leagueId]/state` hands any member the
  whole league, whatever they've watched (BACKLOG 45). "Reset all data" in its League Settings wipes a game with no undo and nothing
  in the desk's History (the audit's O30).
- **What was agreed.** BACKLOG 45: after Survivor 51's finale, which was December 16, in two deploys, after counting who's still on it.

**What the new design still takes from it:** `motion.tsx`, `motion-features.ts`, `ui/caption-plate.tsx`, `ui/use-sheet-swipe.ts`,
`waivers/waivers-words.ts` and `landing/showcase.json` (490 lines: they move to `src/new`; the last goes with BACKLOG 691). The root
layout also uses `no-link-menu.tsx`, `phone-back.tsx` (half of it is the old design's), `query-provider.tsx` and
`service-worker-registrar.tsx`. From `src/lib/api.ts`: `me`, `stopImpersonating`, `setMySettings`, the two push-subscription calls and
`phoneTimeZone`.

| Old page with no new one | What the new design would need |
|---|---|
| `/reset-password`: where the "forgot your password" email leads, today, for everyone | One new page: the only thing to build |
| `/` signed out: the old landing | Nothing: release 5 has the new front page |
| `/setup/backup`: save a game to a file, load one, reset a game | Nothing: the server's backups, and the desk's Delete and Restore |
| `/setup/linked`: two games sharing one chat and one reveal | Nothing: a couch does that |
| `/setup/cast`: a game's own cast | Nothing: the season's cast is the desk's |
| Invite someone by name; the pending invites on `/dashboard` (3 waiting, none since October 12) | Nothing: the couch's link |
| Side-bet settings; the practice tours, the commissioner's tour and the demo season; the What's New popup | Nothing: dropped, or replaced by the first-time tour |

Every other page (episodes, reveal, lineup, pick, waivers, scoreboard, chat, research, team, draft, the rest of setup, account, sign-in)
has its twin.

## Keep, and why

Looked dead, isn't, or isn't yet.

| What | Why it stays |
|---|---|
| Labs still waiting: `guests-lab`, `hub-stage` and `hub-lab`, `play-lab` (with two files of `home-lab`), the watch lab (`?wa=`, on its branch) | PLAN-guests.md; PLAN-hub.md:58 "stays as the reference until the last slice"; PLAN-play.md; December 22 |
| The DIY results card: `/welcome/diy-results`, `results-story/`, `get-results.tsx`, `lib/game/results-card.ts` | PLAN-diy.md step 9 |
| Preview stories (`/start/preview-story`), `atlas-kit` | PLAN-game-preview.md, PLAN-preview-release.md; the Atlas's own frames |
| `/desk/lab`, the engine lab | Live for the admin, linked from nowhere; the audit's O32 is "Unsure" |
| Eight routes with no screen: `couch-words`, `host`, `keepers`, `player-teams`, `stage-changes`, `ir`, `desk/…/suggested`, `desk/settle-again` | The first five are moves the engine has and the app can't make yet ([alive and broken](#alive-and-broken), 1); `ir` and `suggested` wait for a screen; the last is called by hand |
| Routes that look uncalled and aren't | `/b/<code>` and `/r` (ChatGPT, messages), `/api/cron/*` and `/api/desk/runs/next` (the bot's machine), `/api/sports/live/…`, `/api/preview-live/enter`, `/api/desk/seasons/[id]/cast/question`, `/api/seasons/[seasonId]/backstage/members` (their addresses are built from parts) |
| `startGame` by a game's name (`src/lib/server/start-game.ts:654`, `POST /api/seasons/[seasonId]/start { game }`) | No screen has used it since the wizard, but at least 15 checks start their games with it |
| Outside numbers (`db/outside-numbers.js` and its engine code) | Built, waiting for a source the user agrees to (the audit's O58) |
| `db/show-sources.js`, `sources/agree.js`; `src/lib/game/modules.ts`; `thread-calls.ts` | PLAN-diy.md decision 14; the game-type plan's registry; planned |
| `scripts/finale-winner-only.js`, `slim-rosters.js`, `rename-tokens.js`, `catch-up-*.js` | Used by `e2e-play.js`, or still the way to do it again |
| `shared-seats.ts` `seatMoves`, `ours.ts` `copiesReach` | Written ahead of a screen, never used: unfinished, not old |
| The old bench page (`/__atlas/bench`), the core game catalog, the coverage ledger | Tests and recipes read them; BACKLOG 151 and 174 |
| `public/art/generated` | docs/VISUAL-ASSETS.md: old versions are kept |
| Episode research on a paid AI: Claude, Gemini and Grok (58 pieces of `db/episode-research.js`, 762 lines, and `@anthropic-ai/sdk`) | Decided 2026-12-23: PLAN-monetization.md's paid automation may well run on those keys. Reached only by typing its command today, and no route may call it |
| The two landings from before the front page (`src/components/landing/`, `src/new/welcome/landing.tsx`, `welcome.css`: some 2,200 lines) | BACKLOG 691 on release 5: out once the user has chosen. Keep `public/landing/` then: the fixtures' faces come from it |
| The first-time tour (`src/new/tour`) | BACKLOG 692 on release 5: the user's, after a month in which nobody asks for it |
| `public/photos` | Used today, some of it by rows in the database |

**Checks that are out of date but walk something real.** They fail for a reason, so they're work, not litter: `check-new-hub.js`,
`check-new-watch-along.js`, `check-sport-week.js` (its This week half is gone, a team's schedule and a series aren't),
`check-start-a-game.js`, `check-made-games.js`, `wizard-coverage.js`, `check-new-sharing.js`, `check-keep-up.js`, `check-new-guide.js`,
`check-sports-live-points.js`, `check-own-pace-live.js`, `story-sports-scope.js`, and `check-waivers-ui.js` (the old design's: it goes
with it).

## Alive and broken

1. **Start a game offers five choices whose next move has no screen.** The engine and the API can do each; nobody can press it.
   - *Your own question, "The couch settles it"* (`gallery-bold/setup.tsx:219`): nothing calls `/api/seasons/[seasonId]/couch-words`, so
     nobody can say what happened and it never settles. Since December 7; BACKLOG 430 knows.
   - *In teams, "Chosen: each of you picks a team"* (`start-gallery/index.js:625`): nowhere to pick, so everyone lands on the smallest team.
   - *Rotating host* (1354): the host can't set the questions; the show's fallback card is played.
   - *Keepers* (1086): nobody can choose who to keep; "their best who are back" are kept.
   - *A new draft at a shake-up, "When I say so" or "When the couch votes"* (1467): no place to say or vote; it starts anyway.
   Release 5 holds the five back since (80ea2011b) until each has its screen.
2. ~~The language model runs on the live server for nobody.~~ Gone (4f).
3. **The password-reset email opens the old design's page** (`sign-in.tsx:168` sends people to `/reset-password`). Once release 5's front
   page is live, it's the last old page somebody new can land on.
4. **Two tables are filled and shown nowhere:** `ai_brief_fetches` (a row each time an Ask-AI link is read) and `seat_moves` (who made a
   shared team's last move).
5. **`GET /api/leagues/[leagueId]/state`** gives any member every result, spoilers included (known: BACKLOG 45; goes with the old design).
6. ~~BACKLOG 120 would delete a living file.~~ Put right (4d).

## The database, names only

Nobody drops a column in this work; each would be a migration of its own, after a backup, once the code that names it is gone.

- **Nothing reads or fills:** `auto_research_attempts`, `cast_stats`, `episode_research_items`, `wiki_proposals`, `wiki_proposal_items`.
- **Read, no longer filled:** `wiki_extractions`, `episode_ratings`, `outside_numbers`.
- **Filled, never read:** `ai_brief_fetches`, `seat_moves`.
- **Free since this clean-up:** `sports_suggestion_dismissals` (8) and `episode_text_chunks` (4f; clearing an episode still deletes its rows). `test_couches` and
  `test_players` (4e) once the small guards that ask "is this a test player?" go (BACKLOG 36).
- **Free with the old design:** `demo_seasons`, `episode_team_notes`, `league_invites`; columns `user_settings.ui`,
  `user_settings.whats_new_seen`, `league_memberships.results_seen_through`.
- **Columns nothing reads:** `show_seasons.wiki_page_title`, `auto_research`, `auto_research_since`, `research_weekday`,
  `research_time`, `research_model`, `research_delay_hours`, `wiki_url`; `shows.cast_section_heading`;
  `user_settings.theme`, `user_settings.share_ratings`.

## Docs that describe something gone

Not touched. In docs/ (not docs/archive/), and already saying "Superseded" at their top: LAYOUT-MAP, ADDING-A-SHOW-FORMAT,
OWN-PACE-UI-INVENTORY, PROMPT-stat-research, RESEARCH-extractable-stats, custom-gpt, the 17 plans under PLANS.md's "Superseded",
show-soul-review/, own-pace-review/, show-overview-review/. Partly gone: GAMEPLAY-BENCH (the old bench), CORE-GAME-CATALOG (and its
JSON), GAMEPLAY-COVERAGE (its ledger). Outside docs/: README.md is mostly the old design's history, and AGENTS.md's
"UI/UX review direction" still points at November's rounds (3): the user's file, so it's theirs to change.

## The next one

`node scripts/dev-test/dead-code.js` (its header has the questions it answers), before and after. What this one taught: a class name can
belong to two things (`.nd-flip` was a list's motion and the draft's own card flip), a package can be there only because another brought it
(the image tool's MCP SDK came with shadcn), and a plan's open step can still want an old walk. So each row was read again, not only counted.
