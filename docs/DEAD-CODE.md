# Dead code: what can go, and how we know

Written 2026-12-23 on branch `dead-code`, from 457a30afe (release 5 at 1:17 AM). Run again at 4:25 AM on release 5's newest commit,
684451621, with the new front page and the one door to settings in it: the same list, nothing on it picked up again, and three pieces of
6a already gone. **Nothing has been deleted here.** This is the list to decide from. Line numbers are 457a30afe's.

The bar is the user's (2026-12-23): code that is "severely outdated" and that "we strongly believe won't be used or refered to
again". Something only old, unfinished or out of fashion stays, and [says why](#keep-and-why).

| | Lines | Files | Size |
|---|---:|---:|---:|
| Delete now, old (dead for days to months) | 27,152 | 302 | 9.1 MB |
| Delete now, young (four design labs, finished December 21 and 22) | 10,815 | 55 | 0.6 MB |
| **Delete now, all of it** | **37,967** | **357** | **9.7 MB** |
| [Ask the user: the old design](#ask-the-user-the-old-design) | about 41,000 | 304 | 1.9 MB |

By place: labs 9,601 lines, scripts 8,757, the October mock 7,093, the app's own code (src and db) 6,604, the Atlas's and the bench's
tools 4,991, papers, tests and configuration 921.

What anybody would notice after "delete now": nothing on a screen, but for one button of the old design (row 4f) and the old `/mock`
address (2a). One thing stops on the server, a language model that runs after every stored episode for nobody (4f), and a release gets
about 100 MB smaller unpacked (that model and its runtime 96 MB, the October mock 2.7 MB).

**The one caution about the total:** the young labs are dead because their design is built or was turned down in writing, not because
they're old. If "severely outdated" should be read strictly, leave group 1 for the next clean-up; the rest is 27,152 lines.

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

| Who starts it | Files | Lines |
|---|---:|---:|
| The app: what a release runs | 1,875 | 424,388 |
| gameyourshow.com/play | 24 | 2,665 |
| The server's own scripts, migrations and GitHub's jobs | 10 | 1,773 |
| Labs: pages that are a 404 in production | 97 | 19,765 |
| Tests | 572 | 116,684 |
| Scripts run by hand | 759 | 167,222 |
| Nothing at all | 37 | 4,530 |

Inside files the app does use, 970 pieces (8,137 lines) are never reached by the app; 498 of them (4,080 lines) by nothing at all. The
engine itself carries almost none: 46 lines of `state-logic.js`.

## Delete now, biggest first

"Last changed" is the last time it was worked on for itself, not swept by a rename.

### 1. Four design labs that are finished (10,815 lines, 55 files, 0.6 MB)

Each is a page that answers 404 in production. After each: `npm run lint:styles-prune`, since `scripts/design-system/style-baseline.json`
counts their sizes.

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **1a. The Episodes lab**: the Episodes tab's four directions and Castaways' every stat, drawn before they were built | `src/new/dev/episodes-lab/`, `src/app/(new)/(in)/show/[seasonId]/episodes-lab/` (page and `record/route.ts`), `episodes-lab-sets.js`, `episodes-lab-sheet.py`, `story-episodes.py`, `story-every-stat.py`: 5,243 lines, 18 files | Only its own page reaches it. Both designs are the real tabs, live since release 3 (December 22). BACKLOG 666 (line 298) says "Can go" | 2026-12-22 | `episodes-lab-shots.js` and `episodes-lab-film.js` stay (they shoot the real tab): the first's default set becomes `tab` and it reads `every-stat-sets.js` itself, which came through `episodes-lab-sets.js`; the second loses its lab clips. PLAN-episodes-tab.md:5, PLAN-every-stat.md:5 | delete now |
| **1b. The Home lab**: the hub's rounds 2 and 3, seven directions not picked | `src/new/dev/home-lab/` but for `data.ts` and `r3/kit.tsx`, `src/app/(new)/(in)/home/lab/page.tsx`, `hub-round-film.js`, `hub-round-shots.js`, `hub-round-slow.js`: 2,706 lines, 17 files | Closed in docs/design-round/hub-r3-check.md: the user picked Channels, and Lit's light went into it. The hub's build points at the other lab (`hub-stage`) | 2026-12-22 | The two kept files draw the Play lab and go with it. `hub-round-film.py` stays (`play-lab-shots.js` makes its films with it), and `hub-round-world.js` | delete now |
| **1c. The Tonight lab**: Tonight's motion round and A 2.0 | `src/new/dev/tonight-lab/`, `src/app/(new)/(in)/show/[seasonId]/tonight-lab/page.tsx`, `tonight-lab-shots.js`, `tonight-motion-film.js`; and what only it holds up in `src/new/show/tonight/`: parts.tsx `CouchLine` 194, `Due` 92, `Name` 245, data.ts `whereWords` 216, `countdown` 250, motion.tsx `Ticker` 213: 1,707 lines, 11 files | Approved December 21, built, live since release 2 | 2026-12-21 | PLAN-tonight-a2.md:5 says the lab stays: change that line. `tonight-a2-film.js` keeps its `--route` half; `tonight-lab-world.js` stays (its clock and world serve the real tabs' checks) | delete now |
| **1d. Tonight's second round**: four directions turned down the day they were drawn | `src/new/dev/tonight-round/`, its page, `tonight-round-shots.js`: 1,159 lines, 9 files | A 2.0 replaced it the same day (docs/design-round/decisions.md; HANDOFF.md:995) | 2026-12-21 | `tonight-round-world.js` stays (real seasons for other checks) | delete now |

### 2. October's mock of the whole site (8,372 lines, 168 files, 2.7 MB)

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **2a. The mock**: 59 pages and scripts the new design was drawn in, its data, and 97 cast photos | `public/mock/site/`, `public/mock/showcase/data.js`, `public/mock/showcase/img/`: 7,093 lines, 157 files, 2.6 MB, sent with every release | The app was ported from it by October 26. Nothing in the app links to `/mock`; no request for it in the log. The 97 photos are the same bytes as `public/landing/` | 2026-10-24 | next.config.ts:108–109 (comment) and 125–130 (the `/mock` and `/mock/hub` addresses then answer 404). `/mock/showcase/img/<season>/` becomes `/landing/<season>/` in 12 files: castle-, draft-, hub-, new-, solo- and step-fixture.js, check-desk-cast, -episode and -readonly.js, check-goes-by.js, real-season.js, src/new/dev/atlas-stories.tsx. PLAN-new-design.md:4595 asked where its source should live: git keeps this copy, and the source is still on the user's PC | delete now |
| **2b. Its checks and shooters** | `check-site-{community,motion,play,rulebooks,signup,waivers,watching}.js`, `shoot-site.js`, `tour-site-states.js`, `publish-site-mock.js`, `shoot-mock-scenarios.js`: 1,279 lines, 11 files | They open `.impeccable/mocks/site`, which git ignores, and test the mock, never the app | 2026-10-28 | PLAN-new-design.md:96, 1644, 1742 mention three of them | delete now |

**Stays:** `public/mock/showcase/art/` (20 show pictures, 1.4 MB). 41 checks and fixtures use them, some by names built from parts. It
needn't ship: one line in `scripts/server/build.sh` after `cp -r public` would leave it out of a release.

### 3. November's mocks and studies (5,848 lines, 73 files, 5.8 MB)

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **3a. Tonight's first designs on the UI Atlas**: V1 to V4, the component studio, the data round | `tools/ui-atlas/mocks/` but for `data-contract.html`; `check-tonight-{components,components-bold,content,data-r3,pilot,results,v4}.js`: 4,928 lines, 49 files | docs/UI-ATLAS.md calls them historical. Tonight has been redesigned twice since (the design round, then A 2.0). Only the Atlas's own menu lists them | 2026-11-14 | `tools/ui-atlas/mocks.json` keeps only `data-contract-example` (the worked example of how to add one); UI-ATLAS.md 177–210; AGENTS.md's "UI/UX review direction" names them (the notes in docs/show-soul-review/ stay) | delete now |
| **3b. The studies' scripts**: fidelity, show soul, show overview, own pace | `check-fidelity-{guide-motion,players,study}.js`, `prepare-`, `inspect-` and `serve-fidelity-study.js`, `save-fidelity-assets.js`, `fetch-fidelity-media.js`, `check-show-soul-mock.js`, `check-show-overview-mock.js`, `check-tonight-redesign.js`, `capture-own-pace.js`, `serve-captures.js`: 614 lines, 13 files | They read saved screens in `captures/`, which git ignores, through a server on port 4303 that only they start. `capture-own-pace.js` clicks `data-pace-plate`, gone from the app since November 15. The docs they fed say "Superseded" | 2026-11-14 | The Atlas's `tonight-study` entry (`tools/ui-atlas/catalog.cjs:41`); docs/OWN-PACE-UI-INVENTORY.md and docs/show-soul-review/brief.md:56 give their commands | delete now |
| **3c. Pictures of the bench's design** | `tools/gameplay-bench/design/`: 306 lines, 11 files, 5.0 MB (nearly all of this group's size) | Approved and built November 12 as the explorer page | 2026-11-14 | docs/GAMEPLAY-EXPLORER.md:250 and `.impeccable/surfaces/tools-gameplay-bench.md` point at them | delete now |

### 4. Features left behind in the app and on the server (4,502 lines, 15 whole files)

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **4a. The rivalry card**: two fans' teams head to head on a league's page | `src/new/sports/rivalry.tsx` (466 of its 516 lines), `src/lib/server/sports/rivalry.ts`, `src/app/api/sports/rivalry/route.ts` (POST, GET), `story-rivalry.js`; in data.ts `useRivalryGames` 3372 and `useRivalryPick` 3382; most of `src/lib/sports/rivalry.ts`; `couch-table.ts` `pairRecord` 146 and `rivalryRecords` 121: 1,024 lines | Its last screen went November 29 (403a980fb). The log has no hit | 2026-11-22 | `FaceStack` stays (`fan-call.tsx` uses it) and so does `RIVALRY_SPEC` (games already made by it). tests/sports-rivalry.test.js and sports-couch-table.test.js lose their part; `busy-couch-world.js` stops calling the route | delete now |
| **4b. The check for mid-season rule changes**: a prompt to paste, and its review | `src/lib/game/formats/season-check.js`, its `.d.ts`, tests/season-check.test.js, 153 lines of `db/season-rule-changes.js` and 38 of its `.d.ts`: 781 lines | Its screen went with the old admin, October 29. PLAN-season-rule-changes.md: "Superseded"; a rulebook's timeline does this now | 2026-10-06 | `seasonFormat` and `syncLeagueChanges` stay, ten files use them. `check-show-asked.js:53` drops one line. PLAN-rulebooks-implementation.md:61 meant to delete it in phase 9 | delete now |
| **4c. Episode research on a paid AI**: Claude, Gemini and Grok | 58 pieces of `db/episode-research.js`: the three providers, `runFor`, `researchEpisode`, `printResearch` and its own command: 762 lines | Reached only by typing its command. Our bot replaced it, and nothing may spend the site's paid keys. The admin audit's O57 says "Drop", AI-USAGE.md:12 "no route calls it" | 2026-09-25 | The package `@anthropic-ai/sdk`. `tests/harness/format-regression.js` (25, 51, 83) prints through `printResearch` and the package's `zodOutputFormat`: move the first into it and look at its golden files. tests/format-state.test.js:222 tests `formatGoingInto`. AI-USAGE.md's sentence. Then the keys can go (O85) | delete now |
| **4d. Up next for you**: Tonight's old plate and its Ask sheet | `src/new/show/up-next.tsx` `UpNext` 59, `AskSheet` 201 and four small ones (248 of its 296 lines), `check-tonight-up-next.js`: 630 lines | No screen has drawn it since November 15 (d91c6807d); BACKLOG 120 says to delete it | 2026-11-02 | `upNextEpisode` stays. BACKLOG 120 also names `episode-team-summary.ts` as dead, and that part is wrong: ten living files import it. Strike that half first | delete now |
| **4e. The test couch**: your games copied, played by test players you switch into | `src/lib/server/test-couch.ts`, `src/app/api/test-couch/route.ts`, `api.actAsTestPlayer`: 434 lines | The user retired it October 31. BACKLOG 36 and the audit's O44 ("Drop"). None in the December 17 backup | 2026-10-27 | `shadow.ts` stays. The small guards that ask "is this a test player?" (`test-players.ts`, the desk's marks) and the two tables come out later, together | delete now |
| **4f. The language model for side bets**: it turned each episode's research into vectors, so the old design could suggest a side bet's answer | `db/embeddings.js`, its `.d.ts`, `db/fetch-embedding-model.js`, 45 lines elsewhere: 333 lines, and in a release 34 MB of model, 43 MB of runtime, 19 MB of library | The only thing that reads its rows is the old design's "Suggested answer" button (`episode-bet-row.tsx:195`); no request for it in the log, and the redesign has no new side bets. Yet it runs on the live server after every stored episode ("embedded 11 chunk(s)", 7 seconds the first time, then 2 to 3), on a machine with 1 GB of memory | 2026-10-05 | **The one row that changes what the server does: a commit of its own.** `db/episode-research.js` 66, 3041, 3135; next.config.ts 5–28 and 84–105; `build.sh`'s `node db/fetch-embedding-model.js` and package.json's build; `scripts/backup-common.js:74`; the suggested-answer route and button. `embedTexts` moves to `scripts/dev-test/writer-spike/`, whose two experiments use it. `tests/harness/fake-research-db.js:243` and `tests/e2e-impact.test.js:73` name the file | delete now |
| **4g. Remind everyone**: one push to anyone with a move still open | `src/lib/server/backstage-remind.ts`, its route, `check-backstage-remind.js`, 27 lines of data.ts and its types: 281 lines | Off every screen since November 21 (settings round 3a); reminders now go to whoever has a move, by themselves | 2026-11-16 | `remind-moves.js` `splitDue` 32 falls with it, and its test (the hourly reminders use the rest). PLAN-settings-overhaul.md names the check | delete now |
| **4h. Reading a wiki for an episode's results** | `db/wiki-sync.js` `validateEpisodes` 147: 257 lines | Episodes come from research alone since October 15, and the wiki read itself retired October 29 (b08fd4589). BACKLOG 24 | 2026-09-26 | `termsFor` stays (research uses it) and so does the cast's half, `validateCast`, `stageSeasonCast` and `normalizePhotoUrl` (`tapes.js`). The formats' `wiki` sections (`define.js` insists on them), the "wiki validate" part of `tests/harness/format-regression.js` and the retired `wikiReview` notice go too; proof: rulebook-golden and the unit suite unchanged | delete now |

### 5. Stories and walks of screens that are gone (4,434 lines, 17 files, 0.3 MB)

A story shoots a screen for the user to look at; a walk plays a mock as a person would. Neither proves anything once its screen has gone.

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **5a. Stories of gone screens** | `story-settings.js` 768, `story-league-page.js` 549, `story-start-gallery.js` 545, `story-team-page.js` 361, `story-victory-lap.js` 328, `story-lone-fan.js` 310, `story-start-wizard.js` 272, `story-game-sheet.js` 217: 3,350 lines, 8 files | In order: BACKLOG 574(8) says retire; the This week tab went December 6; `?start=gallery` went November 18 (`story-create-sheet.js` took over); a team's page only redirects now; the victory lap's cards, the lone fan's cards and a game's sheet went into the matchup screen on December 19; the wizard's story "can't run now" (PLAN-start-a-game-redo.md:978) | 2026-11-18 to 12-06 | `check-sports-couch.js:26` and `league-story-world.js:4` mention two of them in comments. BACKLOG 574(8) closes | delete now |
| **5b. Walks of mocks that are built** | `scripts/dev-test/walks/`: create-a-game 282, night-game 189, glance 127, stats-pick 104, start-a-game 83, show-games 81, more 75, dials 73, lifecycle 70: 1,084 lines, 9 files | They walk `.impeccable/mocks/…`, which git ignores. The ones that matter have a twin that walks the app (`glance-app`, `dials-app`, `more-app`, `lifecycle-app`), and `run-show-games.js` runs only those | 2026-11-30 to 12-20 | `walk-mock.js` stays (any new mock uses it); docs/WALKTHROUGH.md keeps their results | delete now |

### 6. Old pieces inside living files (2,314 lines, 8 whole files)

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **6a. Old cards inside living screens**: 100 pieces in 63 files, [listed below](#appendix-the-old-pieces-one-by-one) | 1,535 lines | Each lost its last use between September 25 and December 22; most when a screen was redesigned. Unused code doesn't reach a phone, so nothing gets faster: the gain is reading less | see the list | Three (51 lines of settings/controls.tsx) went with release 5's new settings since. Take the rest out a file at a time; `tsc` and eslint say what an import still wants. BACKLOG 666 names two more bits for the same commit: `DisputeSheet`'s `who` and `missing` (something-wrong.tsx:165), which nothing passes | delete now |
| **6b. The old design's own dead pieces** | `overview-customize-panel.tsx`, `scoring-table.tsx`, `info-hint.tsx`, and in living files `FormatRulesView` 103, `WeekStrip` 53, `Mini` 21, `TierChip` 18 and a dozen small ones: 481 lines | Nothing in the old design draws them either | 2026-10-10 | Goes with the old design anyway, if that's soon | delete now |
| **6c. Files nobody imports** | `src/new/couch/gallery-bold/ladders.ts`, `src/new/ui/flip.tsx` (and `.nd-flip` in new.css): 153 lines | The gallery's first drawing and a card flip no screen used | 2026-11-18, 2026-10-24 | nothing | delete now |
| **6d. shadcn's leftovers** | `src/components/ui/badge.tsx`, `src/components/ui/separator.tsx`, `components.json`, globals.css:3: 100 lines | Only its stylesheet is still imported, and the only file that uses a word from it is `separator.tsx`, which nothing draws. `Badge` is drawn only by two pieces of 6b | 2026-10-10 | The package `shadcn` and its 33 dependencies. Compare the built stylesheet before and after: it should differ by nothing but the package's own unused rules | delete now, after 6b |
| **6e. Motion classes no element has** | `src/app/(new)/new.css`: `.nd-wa-rise` 745, `.nd-wa-float` 748 (712–758), `.nd-arrive` 1396 (1370–1405), `--nd-glass`: 45 lines | No class name is built from these parts anywhere (read who builds names) | 2026-10-24 to 12-02 | nothing. (`nd-arrived` on branch games-page is another name) | delete now |

### 7. Old papers and scripts that ran once (1,058 lines, 9 files, 0.2 MB)

| What it is | Files, lines | Proof it's dead | Last changed | What changes with it | Verdict |
|---|---|---|---|---|---|
| **7a. October's study of animation libraries** | `research_notes/` (4 files), `reports/` (1): 635 lines, at the repo's top | The choice was made (Motion) and has been in the app since | 2026-10-05 | docs/PLAN-rollout-order.md:6 names the report | delete now |
| **7b. One-time scripts, done** | `scripts/headlines-once.js` 124 and its saved answer 105, `scripts/rename-sports-games.js` 58, `scripts/design-system/apply-scale.js` 136: 423 lines, 4 files | Production's 25 headlines were filled November 23; the sports games renamed the same day; the type scale applied December 20 | 2026-11-23, 2026-12-20 | tests/episode-recaps.test.js:49 reads the saved answer: move it to `tests/fixtures/` | delete now |

### 8. API routes nobody calls (347 lines, 11 routes)

All three proofs for each: no code, nothing outside, no hit in the log.

| Route (under `/api/`) | Lines | Why nobody | Last changed | What goes with it | Verdict |
|---|---:|---|---|---|---|
| `leagues/[leagueId]/draft/bids` (GET, POST, DELETE) | 34 | An auction's bids "until the draft room's screens", its header says. Those came: `POST /api/seasons/[seasonId]/draft` | 2026-10-29 | `check-draft-prices.js` and `games-with-bots.js` call the live one instead | delete now |
| `sports/suggested` (GET, POST, DELETE) | 33 | Suggestions on a league's This week; that list went November 29 (c628be170) | 2026-11-29 | data.ts `useSuggestDismissed` 3592 | delete now |
| `briefs/openapi.json` and `briefs/[code]` (GET) | 41 | For the custom GPT, retired (docs/custom-gpt.md). ChatGPT reads `/b/<code>`, which stays. The log's one hit was a scanner's, without an account | 2026-10-18 | nothing | delete now |
| `leagues/[leagueId]/episodes` (POST) | 24 | Adding an episode by hand. Episodes make themselves; its only caller, `api.addEpisode`, has none | 2026-10-11 | `api.addEpisode` | delete now |
| `leagues/[leagueId]/finale/actual/top3` and `/winner` (PATCH) | 24 | They can only answer 409, "there's nothing to enter": results settle a finale | 2026-10-28 | `check-questions.js`'s line | delete now |
| `leagues/[leagueId]/ruleset/shared` (GET) | 17 | Another game's rules to copy, for a picker that's gone | 2026-10-06 | `db/league-rulesets.js` `listShared` 50; `check-view-as.js` and `check-sports-explorer.js` list it | delete now |
| `leagues/[leagueId]/members/[userId]/role` (PUT) | 17 | `PUT /api/seasons/[seasonId]/backstage/members/[userId]` does it | 2026-10-25 | `check-foundation.js`, `check-new-backstage.js` | delete now |
| `couches/[couchId]/this-week` (GET) | 14 | The hub's This week only, gone with the hub's redesign | 2026-10-26 | `polls.ts` `couchThisWeek` 268 (61 lines), data.ts `useCouchThisWeek` 2587, `check-new-episode-games.js`'s two calls | delete now |
| `briefs/[code]/fetches` (GET) | 12 | "Admin-only while the experiment runs"; the audit's O43 says "Drop" | 2026-10-18 | `api.briefFetches`, `ai-briefs.ts` `briefFetches` 68 | delete now |

And four client methods nothing calls, whose routes live on for others: `api.removePickEmPick`, `api.deleteFormat`, `gameAdmin.remove`,
`gamesApi.start`.

### 9. What light mode left (277 lines in living files)

After 0d5e343fa (in release 5 since), which took out the switch, the boot script and the saved choice. No picture has a light version.

| What's left | Where | What to do | Verdict |
|---|---|---|---|
| Studio's colours: every token's light value | `src/app/globals.css` 125–201, and its comments 47–50 and 116–152 | Night's values move from `.dark` to `:root`. Keep `.dark` answering the same: about 40 elements still carry it | delete now |
| The new design's light tokens | `src/app/(new)/new.css` 14–22 and 42–51, and its comments 1–8, 31–41, 1118 | The same | delete now |
| `dark:` variants | `league-standings.tsx:147`, `hub/channels/channels.tsx:188`, `src/components/overview/up-next.tsx:159`, `badge.tsx` (6d); `@custom-variant dark` globals.css:5 once they're gone | Write the dark value plainly | delete now |
| A game's colour mixed for a light ground | `src/new/games.ts` 88–93 (`inkOf`, `gameInk`, `--nd-ink-mix`, always 100% now), `src/new/welcome/welcome.css:97` | `inkOf(c)` is `c`; eight files call one of the two | delete now |
| Its check | `scripts/dev-test/check-new-studio.js` 218–385 can't pass. Lines 386–560, a sweep of every screen in Night, are worth keeping under a new name | Split it | delete the half |
| Flags that ask for a theme | `--dark`, `--theme` in about 20 scripts, `tools/gameplay-bench` (router, shell), `tools/ui-atlas` (server, shell); one test in tests/appearance.test.js; `MoonIcon` in icons.tsx | Harmless. Drop them when a file is open anyway | delete now |
| What describes it | DESIGN.md (36 lines on Studio), `.impeccable/design.json` | Not code: whoever does this row | update |

### 10. Packages, pictures and styles

- **Packages.** Three go with their rows: `@anthropic-ai/sdk` (4c), `@huggingface/transformers` (4f), `shadcn` (6d).
  `class-variance-authority` goes with the old design. Every other package is used.
- **Pictures.** `public/icons/apple-touch-icon.png` (6 KB): Next serves `src/app/apple-icon.png` for that. Delete now. Every other file
  in `public/` is used, by its address or by a name built from parts (faces, cast photos, posters: the builders were read).
- **Styles.** Only the classes in 6e. The emoji picker's `--epr-…` and the hub stage's `.hs-…` look unused and aren't.

## Ask the user: the old design

**The question: shall we take the old design out for good?** A person can still switch to it (Settings, "Switch to the older design").

- **Who uses it.** All three accounts in the December 17 backup are on the new design. Since the site moved to our own server that
  night, nobody signed in has opened one of its pages: what did were scanners, without an account. Only one signed-in phone shows in
  that log, though, so count the accounts on production once more before cutting (`user_settings.ui`).
- **How big it is.** 48 pages, 148 components, 60 API routes only it calls, and 48 library files that fall with them: 304 files, about
  41,000 lines, a tenth of the app. With it: 34 demo and tour photos (374 KB), 23 checks and a fixture (3,055 lines),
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
| The two landings from before the front page (`src/components/landing/`, `src/new/welcome/landing.tsx`, `welcome.css`: some 2,200 lines) | BACKLOG 691 on release 5: out once the user has chosen. Keep `public/landing/` then: after 2a the fixtures' faces come from it |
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
   Hide the five until each has its screen, or build the screens.
2. **The language model runs on the live server for nobody** (4f), after every stored episode.
3. **The password-reset email opens the old design's page** (`sign-in.tsx:168` sends people to `/reset-password`). Once release 5's front
   page is live, it's the last old page somebody new can land on.
4. **Two tables are filled and shown nowhere:** `ai_brief_fetches` (a row each time an Ask-AI link is read) and `seat_moves` (who made a
   shared team's last move).
5. **`GET /api/leagues/[leagueId]/state`** gives any member every result, spoilers included (known: BACKLOG 45; goes with the old design).
6. **BACKLOG 120 would delete a living file** if followed as written: `episode-team-summary.ts` has ten importers.

## Taking it out safely

1. **After release 5 is live**, on a branch from it. Run `node scripts/dev-test/dead-code.js` first: if a listed piece shows a new user, it
   stays. (It will also show about 85 lines the new front page left behind, `GetGoing` in hub/sections.tsx the biggest: the same kind as 6a.)
2. **A group a commit**, so any one can be put back alone. 4f by itself, watched on the server after the next episode is stored.
3. After each: `node scripts/dev-test/dead-code.js --exports` (what fell with it), `npx tsc --noEmit`, eslint on what changed. Once at the
   end: the unit suite, the golden replays (4b, 4c and 4h touch what research runs through) and one production build.
4. Living files these rows leave needing an edit, beyond the ones each row names: `src/new/data.ts` (two types, from 4a and 4g),
   `format-review-screen.tsx` (its `Badge`), `package.json` and its lock file.
5. **Close in BACKLOG:** 24, 120, 666's "Can go", 574(8), and 36 but for its guards and tables. With the old design: 45, and half of 491.
6. **This worktree's `node_modules` is a junction** to another's. Before removing the folder:
   `cmd //c "rmdir C:\Users\conor\rfl-clean\node_modules"`. Never `rm -rf` it.

## The database, names only

Nobody drops a column in this work; each would be a migration of its own, after a backup, once the code that names it is gone.

- **Nothing reads or fills:** `auto_research_attempts`, `cast_stats`, `episode_research_items`, `wiki_proposals`, `wiki_proposal_items`.
- **Read, no longer filled:** `wiki_extractions`, `episode_ratings`, `outside_numbers`.
- **Filled, never read:** `ai_brief_fetches`, `seat_moves`.
- **Free once its row above goes:** `sports_suggestion_dismissals` (8), `episode_text_chunks` (4f), `test_couches` and `test_players` (4e).
- **Free with the old design:** `demo_seasons`, `episode_team_notes`, `league_invites`; columns `user_settings.ui`,
  `user_settings.whats_new_seen`, `league_memberships.results_seen_through`.
- **Columns nothing reads:** `show_seasons.wiki_page_title`, `auto_research`, `auto_research_since`, `research_weekday`,
  `research_time`, `research_model`, `research_delay_hours` (and `wiki_url`, but for 4b); `shows.cast_section_heading`;
  `user_settings.theme`, `user_settings.share_ratings`.

## Docs that describe something gone

Not touched. In docs/ (not docs/archive/), and already saying "Superseded" at their top: LAYOUT-MAP, ADDING-A-SHOW-FORMAT,
OWN-PACE-UI-INVENTORY, PROMPT-stat-research, RESEARCH-extractable-stats, custom-gpt, the 17 plans under PLANS.md's "Superseded",
show-soul-review/, own-pace-review/, show-overview-review/. Partly gone: GAMEPLAY-BENCH (the old bench), CORE-GAME-CATALOG (and its
JSON), GAMEPLAY-COVERAGE (its ledger), UI-ATLAS (V1 to V4). **Not saying so yet:** PLAN-tonight-a2.md:5. Outside docs/: README.md is
mostly the old design's history, AGENTS.md's "UI/UX review direction" points at 3a, and DESIGN.md still describes Studio.

## Appendix: the old pieces, one by one

Row 6a's 100 pieces: 1,535 lines in 63 files. The number after a name is its line; the date is when its last use went (none where
other files use the same name for something of their own).

| File | Lines | What nothing uses (its line; when its last use went) |
|---|---:|---|
| src/new/couch/gallery-bold/parts.tsx | 159 | `Strip` 197; `RuleLine` 335; `RowLink` 257, 11-18; `MakeIt` 312, 12-07; `Controls` 660; `StepLine` 43; `EffortMark` 175, 12-07 |
| src/new/sports/lap.tsx | 154 | `LapCard` 117, 11-29; `LapPrompt` 185, 12-19; `VictoryLaps` 363, 12-19; `againstWords` 66, never used |
| src/new/sports/fan-call.tsx | 97 | `CallsCard` 108, 11-29; `WatchingRow` 405; `matchOfWeek` 45, 11-29 |
| src/new/sports/call-card.tsx | 69 | `CallsRow` 423, 12-19; `useNowMinute` 477 |
| src/new/desk/parts.tsx | 68 | `OverrideSheet` 475, 10-29 |
| src/new/show/watch-along.tsx | 68 | `WatchAlongCard` 186, 11-15 |
| src/new/sports/sheets.tsx | 68 | `LeagueStart` 201, 11-29; `LeagueGameRows` 162, 12-06 |
| src/new/screens/team-page.tsx | 61 | `TeamPageScreen` 55, 11-29; `TeamBar` 100, never used |
| src/lib/game/types.ts | 52 | `SeasonDecision` 917, 10-29; `Report` 1342; `SeasonCastMember` 703, 10-29; `DecisionStatus` 915, never used |
| src/new/settings/controls.tsx | 51 | `StackChoice` 256, 12-19; `GroupRow` 152; `SettingBlock` 137, 11-20 |
| src/new/couch/gallery-bold/sport.ts | 46 | `SWAPS` 145; `sportStep` 180, 12-07; `SportGoal` 144, never used |
| src/new/sports/team.tsx | 43 | `CouchGameRow` 53, 12-19; `couchName` 44; `TeamRef` 20, 11-22 |
| src/new/show/score-stages.tsx | 41 | `StagesRow` 50, 12-19 |
| src/new/games.ts | 40 | `HOW_EACH_GAME` 46, 11-20 |
| src/new/sports/matchup-panel.tsx | 32 | `MatchupFold` 54, 12-19 |
| src/lib/api.ts | 28 | `BotResearchRun` 53, 10-29 |
| src/new/data.ts | 28 | `useSportRail` 3089, 12-19; `useRoomLatest` 751, 12-06; `useLeagueSlates` 3005, 11-18 |
| src/new/sports/parts.tsx | 27 | `GameRow` 138 |
| src/new/sports/live-view.tsx | 25 | `SwearSwitch` 1389, 12-04 |
| src/new/couch/watch-plans.tsx | 21 | `PlanInvite` 164, 11-15 |
| src/lib/show-art-style.ts | 20 | `cleanArtStyle` 33, 10-29; `ART_STYLE_RANGES` 20, 10-29 |
| src/new/sports/scores.tsx | 19 | `seenEarlier` 211, never used; `useSeenGames` 218, 12-06; `useSeenGame` 225; `useSeenEarlier` 216, 12-20 |
| src/new/sports/game-tile.tsx | 18 | `UpNextCard` 62 |
| src/new/sports/matchup/split-bar.tsx | 18 | `barColour` 16, never used; `barStyle` 20, 12-19 |
| src/lib/server/couches.ts | 15 | `leagueDeleted` 130, 10-29 |
| src/new/show/tonight/parts.tsx | 14 | `OutPlate` 129, 12-21 |
| src/lib/game/selectors.ts | 14 | `waiversBadge` 87, 10-17; `getUpcomingEpisode` 24, 09-25 |
| src/lib/game/sort-by-tribe.ts | 13 | `groupByTribe` 18, 10-09 |
| src/new/show/stats.tsx | 13 | `yourTeam` 39 |
| src/new/show/league-page.tsx | 12 | `NightPlays` 1665, 12-22 |
| src/new/ui/live-chat.tsx | 12 | `ChatDivider` 451, 12-19 |
| src/lib/server/season-decisions.ts | 11 | `leagueCountForSeason` 676, 10-29 |
| src/new/sports/game-bug.tsx | 11 | `useWeekGame` 17, 12-19 |
| src/lib/sharing.ts | 11 | `SWITCH_WORDS` 44, 11-20; `PRESET_WORDS` 38, 11-20 |
| src/new/couch/gallery-bold/matchup.tsx | 10 | `makeTitle` 343, never used |
| src/new/show/strip-night.ts | 10 | `whoWords` 158 |
| 27 more files, under 10 lines each | 136 | src/lib/server/results-seen.ts: `showsResultsImmediately` 12; src/new/couch/gallery-bold/model.ts: `effortOf` 520; src/lib/server/ask-bot.ts: `askBotSlots` 181, `CODEX_AT_ONCE` 180; src/lib/server/desk-bot.ts: `scheduleLine` 44, `KIND_WORD` 41; db/league-rulesets.js: `getRuleset` 35, `setVisibility` 102; src/lib/game/lineup-view.ts: `myLineupDue` 34; src/lib/game/pool-view.ts: `myPickDue` 17; src/new/show/league-moments.tsx: `outlastReach` 1971; src/new/way-in.ts: `readFirstRun` 77; src/lib/game/start-wizard/index.js: `normalSpan` 182, `TWIST_GROUPS` 100; src/lib/game/game-rules.ts: `gameShort` 35; src/lib/server/league-groups.ts: `groupMemberUserIds` 20; src/lib/sports/team-page.ts: `PageTeam` 29; src/new/sports/race-chart.tsx: `RaceSwatch` 50; src/new/sports/results.tsx: `useWeekTally` 261; src/lib/sports/fan-call.ts: `callOf` 69; src/lib/stats/table.ts: `leaderOf` 206; src/new/show/lineup-sheet.tsx: `latestWeek` 69; src/lib/game/formats/episode-facts.js: `RELIABILITY` 23; src/lib/server/own-pace-seats.ts: `seesEverything` 78; src/lib/server/reddit.ts: `isEpisodeThread` 555; src/new/couch/gallery-bold/icons.tsx: `PICTOGRAMS` 199; src/new/show/show-calls.tsx: `UNDO_WORDS` 800; src/lib/server/catch-up.ts: `STEPS` 33, `CATCH_UP_STEPS` 625; src/lib/server/show-art.ts: `ART_FRAMES` 630; src/new/show/card-picture-weekly.tsx: `WeeklyPicture` 660; src/new/show/every/pieces.tsx: `byStat` 257 |
