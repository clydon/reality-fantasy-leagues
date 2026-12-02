# Show games redesign: what to build (the entry page)

> **For Lane A, the build.** The user approved this design for building on 2026-12-01; it isn't waiting on a pick. Every decision
> made that day, which design pages are current, which mock frames are the chosen design, what today's page keeps, and what's out
> of scope. Read this first; the pages it links hold the detail. BACKLOG 318–322.

## Where to build

**Lane A (the build) gets a lane of its own, made from `show-games-design`.** Master doesn't have the design docs or the tools
(`glance-world.js`, `glance-mock-data.js`, `glance-before.js`, `walks/glance.js`). `lane.js new` always branches from master, so
make the worktree by hand and let `lane.js setup` do the rest: its own copy of the local database, `.env.local`, the port and
`npm ci`.

```
git worktree add ../rfl-show-games -b show-games-build show-games-design
node scripts/lane.js setup show-games --port 3022
```

Then copy three ignored folders from the main checkout into `../rfl-show-games` (git doesn't carry them):

| Folder | What it is |
|---|---|
| `.impeccable/mocks/glance/` | The mock: the chosen frames to build to. Its `data.js` (the world) and `stats.js` (the server's stats tables at every span, `glance-stats-data.js`) come with it, and each lifecycle moment's own world (`data-<moment>.js`, `stats-<moment>.js` for draft, waivers, finale and over): copy the folder whole |
| `.ui-atlas/fixtures/real/` | The real dress's recording. Without it, `glance-world.js --dress=real` quietly keeps generated names and faces |
| `.ui-atlas/stories/glance/league-story/` | The story page to copy for the before and after |

In the lane, write the world to its own database:

```
node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
```

It prints the sign-in names (password zt-pass-12345); `glance-world.js down <key>` takes it away.

**Keeping current:**
- `git fetch`, then `git merge origin/master` in the lane as master moves (local master lags origin).
- `git merge show-games-design` when that branch has a commit you need (docs).
- The branch sits on origin/master as of 792320dd.

**Lane B (the coverage designs) stays in the main checkout** (`C:/Users/conor/reality-fantasy-leagues`, branch
`show-games-design`), where the mock lives ([game-page-coverage.md](game-page-coverage.md), "For Lane B"). It adds frames to
`window.PROPOSED` and never changes a chosen frame. Its designs reach the build only once the user picks them: the frames move to
`CHOSEN`, a line goes in this page, the mock is copied into the lane again, and they become slices of their own.

## What was chosen

| Part | The design | The story (screenshots) |
|---|---|---|
| **The game page** | A fantasy league page, yours first: [game-page-league.md](game-page-league.md) | https://claude.ai/artifact/Bd3BfLyQPkBLysQpvaTKgB |
| **Everyone's plays, you and them, the night's stories** | [game-compare.md](game-compare.md) (on the chosen page, everyone's plays are the results tab) | https://claude.ai/artifact/NPcFxodei1onnytde65UcX |
| **Tonight's board, the Games tab's cards, moves as sheets** | [game-glance.md](game-glance.md): the board, the cards, the `GLANCE` registry and the move sheets stand; its own game page is superseded | https://claude.ai/artifact/Xv2v3pxNdVQiE2wMZH4EDR |
| **Informative picks and the castaway sheet** (the user's ask, 2026-12-01) | Today's parts on the new page: "Moves" below; [game-page-league.md](game-page-league.md)'s tabs. The user liked the direction (Pick · Stats) | https://claude.ai/artifact/LZD7bya2n3yhPoNaLYX6YY |
| **The stats table, redesigned** (its own round, 2026-12-01: player nameplates, a time span, the table) | [stats-table.md](stats-table.md): Intent's spec, PFD's R1–R5, Impeccable's brief, the check and its fixes. **Chosen** (the user took all three recommendations, including the season's turning points as span presets) | https://claude.ai/artifact/FCVYBN59TgmG8r7jo7dD6v |
| **One name per game, watchers, the cross-couch link, the season grid** | Round 1, [show-games-journey.md](show-games-journey.md): what of it stands is listed below | https://claude.ai/artifact/GLAc9b2K8cXhG1nwXPBbVK |
| **The last dials and round 2's later moments** (Lane B round 3, chosen 2026-12-01: everyone told plainly whether they hold the secret role; the check's fixes to chosen frames taken) | [game-page-dials.md](game-page-dials.md) section 6: a pair slot, bounties, a secret role, a parlay, three legs; a twist sealed, the chooser's Change, a twist looking back, beating the bot, a lost stake. Slice 6 below | https://claude.ai/artifact/24NwGDh4oDsKL8fs2j1qSm |
| **Stages, bots, one-episode games and the dials** (Lane B round 2, chosen 2026-12-01: computer players with robot faces) | [game-page-dials.md](game-page-dials.md): a game in stages (the header, the rail, the overall stacked by stage, the merge's draft), computer players and Beat the Bot's opponent, one-night games, the dials (×2, the twist, the captain, stakes). Slice 5 below | https://claude.ai/artifact/Cr8tS34kn4E7TM7syUXz5h |
| **The season's lifecycle** (Lane B round 1, chosen 2026-12-01: the user took all four recommendations and picked the frames) | [game-page-lifecycle.md](game-page-lifecycle.md): the draft (snake and blind), a waiver window (the block, the claim sheet, the run), the finale, Final. Slice 4 below | https://claude.ai/artifact/R5YYkBHS8FjGKqkkNmrNDt |

**From round 1, these stand:**
- one name per game (its kind the small word under it);
- the watchers' way in (319, as decided below);
- the cross-couch link (320);
- the season grid's repaint (standings order, the latest episodes in view, the total pinned);
- you beside them;
- its data rows.

**And these are superseded by the chosen page:**
- the "scoring lately" ticket and the two doors at each game's foot: Rules, in the header, holds the full points table, waivers, how
  the game plays and how the show works;
- the strip of waiver windows: Rules says when the next one is;
- the episode-points screen: the results tab shows every starter's points, and a starter opens today's castaway sheet for its
  moments.

**The user's decisions (2026-12-01):**

- **The game page** is a fantasy league page: a header with your line, pill tabs named by job, a yellow dot on the tab that needs
  you, and Rules, the gear and ⋯ in the header. Familiar navigation; new ideas go inside the tabs, never into the frame.
- **The first tab is yours,** your lineup, pick or answers for the upcoming episode. Then everyone's results, then Standings, then
  Castaways.
- **Moves:**
  - **A lineup changes in its sheet.** Swap and Start on My team open the lineup sheet in game-glance's design: the rule in a line,
    each castaway's spark, the presets, "filled for you". It keeps what today's sheet does (`dock.tsx`'s Your moves: a captain,
    group slots, Lineup · Stats). It saves as today's does: Save, or closing it saves what you chose and says so (BACKLOG 281).
    Saving never locks; airtime does.
  - **A pick or an answer is chosen right on the tab:** "Pick Linnea", "Answer Devin".
  - **"Lock in" stays the strip's word:** a real lock that closes all your moves early (`useLockIn`), never a save.
  - **The same sheet from any screen:** every move's sheet is one sheet, and Tonight's strip lists them all (`+moves`).
  - **Every way of making a move keeps all of today's Your moves sheet** (`dock.tsx`), whether in place on My tab, in its sheet
    or from `+moves`:
    - the episode night's gate: "Have you started watching Ep N?" for a move still open after its episode aired (every game that
      isn't strict), "Not started Ep N · change anything until you do", and the read-only state once you've locked in;
    - closing saves what you chose and says so (281);
    - **picking by the numbers** ([PLAN-player-stats.md](../PLAN-player-stats.md), live since 2026-11-30): **Pick · Stats** at every
      pick, each candidate with the question's one number, best first; **Lineup · Stats** in the lineup sheet; the "Most X" picker;
      a group's record; a moment question's track record;
    - a pool's second pick, lives, mulligans and buy-backs; the finale's "Who wins?"; "Reveal Ep N first";
    - a lineup's captain, its group slots and the replacement row.
- **Informative picks, the user's ask (2026-12-01):** see, sort and filter the cast's stats while making any pick or lineup. They
  are the parts above, drawn on the chosen page: Pick · Stats on My pick and My answers, Lineup · Stats in the lineup sheet, and the
  Castaways tab as the same stats table.
- **The Castaways tab is the stats table, as redesigned and chosen** ([stats-table.md](stats-table.md)): one toolbar (what's
  counted, who's listed, when), the span with its presets and the season's turning points, the player nameplates for who has each
  castaway, a caption naming the sorted number, true bars. The same table is every pick's and lineup's Stats side.
- **Tapping a castaway, anywhere,** opens today's castaway sheet (`cast-sheet.tsx`, the same from every way in):
  - who they are: the photo, their group and properties, the bio as billed (hometown, age, job), still in or out, and what they
    hold now ("Has a Hidden Immunity Idol · found Ep 3": the thing itself, in plain words, never good or bad);
  - each episode's moments, their numbers (each opening the stat's board), their story, and Compare with….

  Opened from a move, its foot picks or starts them and Back returns to the move as you left it ("The person's page" in
  PLAN-player-stats.md). Faces carry no mark for holding something: the user wants one only if it reads neutral, and none is
  designed yet (PLAN-cast-properties.md, "Holdings").
- **Tapping a player** (a person on the couch), anywhere, opens you and them, side by side, never their sheet alone.
- **Watchers** (on the couch, not playing) see everything players see, nothing past the episode they've watched, and join from
  where they are where the game allows it (own pace).
- **A friend who keeps missing:** a one-tap Nudge on their row, at most once an episode, seen only by them.
- **The live season's timing isn't a deadline.** The three real leagues' data must never be damaged, and nothing they have today is
  lost (below).
- **Sports games are out:** they keep today's page (below; decisions.md, 2026-11-30, "A sports game's place").
- **The season's lifecycle** (Lane B round 1, [game-page-lifecycle.md](game-page-lifecycle.md)):
  - A state renames the first tab: Draft before the game counts, Final once it's over.
  - Standings sits out a draft until Ep 1 counts (three tabs, or two for a blind draft).
  - The finale picks lead My team while they're due.
  - Co-op with someone behind counts their answer once they catch up, so a lost life can come back. That's an engine step, BACKLOG 325;
    until it ships, the build draws the engine's verdict.
- **Stages, bots, one-episode games and the dials** (Lane B round 2, [game-page-dials.md](game-page-dials.md)):
  - A game's shape (stages, one episode, who's playing) changes the header and the tabs. A dial is a mark where it acts, and gets a
    block only while it asks for something (a twist to choose, a stake to set).
  - **Computer players keep their names, with a robot as their face** wherever a face or nameplate shows (the user: "fine with the
    names as long as we give them a robot nameplate profile picture"). "The bot" is only Beat the Bot's opponent, with its own tile.
  - **A game in stages keeps the stage's own place** ("6th so far") on the rail beside the overall.
- **The last dials and round 2's later moments** (Lane B round 3, [game-page-dials.md](game-page-dials.md) section 6):
  - **A secret role is said plainly to everyone** (the user: "so a player always definitively knows"): its holder's line "You're the
    Traitor" (its points, added at the end; only you can see this), everyone else's "You're not the Traitor" (1 of the 6 of you is);
    never who.
  - **Numbers, on every frame:** a real minus sign, and quarter points shown exactly (a halved episode's cells add up to its total);
    a ladder with a total below zero diverges from a zero mark. The user took the check's pass on chosen frames too: Beat the Bot's Won
    tag solid, the stakes head "Ep N: answers and stakes" with "staked" only where someone staked, a face's caption at a pick a count
    in words ("2 times", "once", "never"), a lineup row's last episode the ladder's way ("+2 Ep 8").

## Nothing today's page has is lost

Every section today's game page draws (`src/new/show/game-page.tsx`) keeps a home. Where the mock doesn't draw it, today's
component goes there unchanged, in today's order.

| Today's section | Its home | In the mock |
|---|---|---|
| The strip (your move) | My tab, first, with the yellow dot | Drawn |
| Your moves sheet (`dock.tsx`): the episode night's gate, closing saves, Pick · Stats and Lineup · Stats, a pool's second pick, lives, mulligans, buy-backs, the finale's "Who wins?", "Reveal Ep N first", the replacement row | Every way of making a move: in place on My tab, its sheet, `+moves` | Pick · Stats and Lineup · Stats |
| "Change your lineup" | My team's Edit lineup, always there (a bench or not) | Drawn |
| The castaway sheet (`cast-sheet.tsx`) | Any castaway's face or name, on the page and in the sheets | `+cast-<id>` |
| The week card (`WeekBlock`): Final and its line ("Jordan won · you 2nd of 4"), the champion, missed the playoffs, out, "Lineups locked · results when they're in", a bye, the middle score | Over: the Final tab and the header's result line ("Final · Sam won · you 5th of 6"; slice 4). The rest: your line in the header becomes the state's line | Final: `state-over*`; the rest not drawn |
| A one-episode show game (no season grid; the week card is its result; "Again for Ep N") | No Standings: My picks · Picks · Castaways, then Final with Play again (slice 5) | `state-oneep*` |
| The reveal (`reveal`): "I've watched Ep N · Reveal" (own pace, revealed in place); "Reveal Ep N" (the episode's reveal across your games); "Reveal Ep N's early results" | The behind alert's button, with today's words and actions | Own pace: `league-lineup-sam` |
| A new result, highlighted once (`news`) | The recap line at My tab's foot, highlighted the first time it's seen | Not drawn |
| The game's sentence on a first visit (`firstVisit`) | Under the kind line in the header, until you've scored | Not drawn |
| Side bets (`SideBetsRow`) | My tab, under your entry, opening today's bets sheet | Not drawn |
| Questions in place, finale picks (`InPlaceQuestions`) | My answers for a question game; under your entry for any other, except the finale's picks, which lead while they're due (slice 4). A parlay: one ×2 bracket across its questions; Answers marks a hit (slice 6) | `state-finale`, `state-more-parlay*` |
| A twist to choose, group slots (`TwistChooser`, `SlotPicker`) | The chooser's move first on My tab (two cards); everyone else's twist line on the head (slice 5); once chosen, a sealed line for everyone, the chooser's with Change (slice 6). Group slots: "your pair slot" first on My team while it's empty, every pair as a card, and a Pair slot row in the lineup (slice 6) | `state-dials*`, `state-more-captain2*`, `state-more-tricks` |
| Lives, a secret role (`Notes`) | My tab. A secret role: one quiet line under the lineup's head, for its holder and for everyone else (slice 6) | The role: `state-more-tricks[-riley]`; lives not drawn |
| Bounties (today: the rules line only) | Standings: each person's net as a bar from a centre line, right under the ladder, "already in the totals" (slice 6) | `state-more-tricks~standings` |
| The captain line ("Captain: Alexis ×2") | CAPT on the captain's face, and "Brady counts ×4 in Ep 9" under the lineup (slice 5) | `state-dials` |
| The waiver line (`waiverLine`: "Your claim is in…", "You're owed a replacement", "You got Kelly") | My team's waiver block above the lineup (owed, claim in, the run), the claim sheet and the run's sheet (slice 4) | `state-waivers-*` |
| Your team week by week (`YourTeam`) | My team: each castaway's season, and "Week by week" to today's sheet | Partly |
| The other matchups (`WeekGames`) | Matchup, under your pair | Not drawn |
| A game in stages (`Stages`, `StagesDone`, the Overall line) | The header's line ("After the merge · 4th overall") and the stage rail; Standings is the overall stacked by stage (slice 5); three legs the same, a leg below zero cutting back from the bar's end (slice 6) | `state-stages*`, `state-more-legs*` |
| The season grid (`SeasonGrid`) | Standings, under the ladder | Drawn |
| Against the bot (`AgainstTheBot`) | The bot's call in Answers, its season in Standings, the score against it in the header (slice 5) | `state-bots-beat*` |
| Everyone in this game | Castaways | Drawn |
| Again, once it's over (`AgainRow`) | The Final tab's foot | `state-over` |
| How it plays | Rules | Drawn |
| The gear (Manage this game) and ⋯ (About this game, Leave last) | The header, as today | Drawn |

**The draft, a waiver window, the finale and Final are designed** (slice 4), and **stages, bots, one-episode games and the dials**
(slice 5), and **group slots, bounties, secret roles, parlays and three legs** (slice 6). **States Lane B hasn't designed yet keep
today's component** in the home above: an episode airing (its strip in My tab), lives, and game-page-dials.md section 6.5's "not drawn". Each stays until the user picks Lane B's design for it. The real games reach these now (waiver windows, the
finale on 2026-12-16), so none of them may vanish: until slice 4 ships, the draft, waivers, the finale and Final keep today's too.

## Sports keep today's page

`game-page.tsx` serves sports too:
- a call (`asCall`, its CallPage);
- a one-question sports game (`sportQ`: SportGameCard, SportPicks, SportHowItPlays);
- a sports game's title (`sportTitle`).

The league page replaces the body only for a show game, and only once `show.header` has loaded (it's a query of its own): until
then, Loading, or a sports game opened from a link would draw the league page first. Then `show.header.show.kind !== "sport"`
picks the league page. Every sports path stays as it is, and `walkthrough.js --world=sports` checks it didn't move.

## Superseded (don't build)

- [game-page-landing.md](game-page-landing.md): the moment slot and view pills.
- The four-tab combo (game-glance.md, "The tabs combo (not taken)").
- The league page with Scores first.
- Round 1's directions A, B and C (the merge stands as the Games cards and Tonight's board), and its parts listed above.
- The `+scoring` sheet (Rules replaces it).

## The mock

`.impeccable/mocks/glance/index.html` (ignored by git; see Where to build). Open `#guide`: it lists the chosen frames (every kind of
game has a `league-<game>` frame) and the placeholders. Any superseded frame opens stamped red, with a link to the chosen one.

| Chosen frames | What |
|---|---|
| `league-<game>[-watch \| -sam][~tab]` (for example `league-lineup-watch~standings`) | The game page per kind (lineup, outlast, pool, lives, picks, objectives, week, race, cut, matchup, worth, together, card, ballot), each tab, watching (the first tab is Join) and behind |
| `tonight`, `tonight-open-<game>`, `tonight-all`, `tonight-sam`, `tonight-watch` | Tonight's board, a row opened to the night |
| `games`, `games-watch` | The Games tab's cards |
| `+<game>`, `+moves`, `+vs-<person>`, `+rules`, `+cast-<castaway id>` | A move's sheet, everything before the next episode, you and them, Rules, a castaway's sheet |
| `state-more-tricks[-riley][~standings]`, `state-more-parlay[~answers]`, `state-more-legs[~standings]`, `state-more-captain2[-jordan][~scores]`, `state-more-beat2~answers`, `state-dials-stakes~answers.ep-7` | The last dials and round 2's later moments (slice 6) |
| `state-stages[-draft][~standings]`, `state-bots[~standings\|~scores]`, `state-bots-beat[~answers\|~standings]`, `state-oneep[-done]`, `state-dials[-alex\|-stakes][~answers]` | Stages, bots, one-episode games, the dials (slice 5) |
| `state-draft-snake[-up][~board\|~castaways]`, `state-draft-blind[-ready\|-locked]`, `state-waivers-<owed\|claim\|run>[~castaways][+claim.w-free\|+run]`, `state-finale`, `state-over[-matchup\|-pool\|-morgan][~standings]` | The season's lifecycle (slice 4): each reads its own world (the guide's links reload into it) |

**The mock's placeholders (don't copy):**
- the air time `Wed 8:00 PM`;
- "next after Ep 9" in the waiver texts;
- choosing in place, which saves nothing (the build saves through the existing move routes);
- Rules' points table, which lists only the moments that happened in the world (the build reads the game's own points table: every
  moment);
- bingo's squares on My card, which are the show's moments (the world has no card: the build deals the episode's card from its bank,
  `bingo.ts` `dealCard`, as today's card does);
- the gear, which shows to everyone but a watcher in the mock (the build shows it only to whoever runs the game, as today);
- airing, which no chosen frame draws (the mock's `!live` was the superseded landing page's): today's strip, as above;
- the castaway sheet's bio and holdings: the world has neither (a bio comes from the show's billing, a holding from research's
  ledger), so the mock writes "As billed: hometown, age, job" and counts a holding from the world's own idol moments. The build
  draws today's sheet.
- the lifecycle frames' "Hometown · age · job" line under each castaway before the premiere (the build reads the show's billing),
  and the claim and free-agency times "Tue 8:00 PM" and "Wed 8:00 PM" (the build reads the week's own `due` and `until`).

`glance.js` is the glance's prototype (`GLANCE` registry, `glanceOf`), and `compare.js` the comparison's (`DECIDE`, `playsOf`,
`awardsOf`, `pickedOf`, `saidOf`, `versusOf`). In the app they become `src/lib/game/glance.ts`, grown from `NIGHT_ROWS`, beside
`pageModel`.

## The data

| What | Status |
|---|---|
| Everyone's plays per episode, each one's points and why | Sent (`table[].weeks[].started`) |
| A bench's points | Derived from `castWeeks.points` |
| Picks and who stayed, records, hearts, episodes won, the cut | Sent |
| **Small adds** | The game's points table in the games read; one name per game everywhere; everyone's locked answers for the comparison views (the answers read); the season's waiver windows as a list |
| **The span's turning points** | The stats read (`/api/seasons/<id>/stats`, which already takes `from` and `to`) also names the season's turning points: a phase's first episode, a group change's, in the show's words. A small add |
| **A watcher's page (slice 3)** | Two adds. The page reads one game with `?only=<id>`, which returns only your own games (`src/app/api/seasons/[seasonId]/games/route.ts`); a couch game you don't play needs that read too, at your mark, as `?others=1` already reads the couch's others. And `castWeeks`, `was` and `bets` go only to a seat (`src/lib/game/game-view.ts`, around 440 and 533–537): a watcher needs them, under the same lock and mark rules |

## Slices (Lane A)

1. **The game page, whole, for every designed kind:**
   - `GLANCE` and `glanceOf`;
   - the header (Rules, the gear, ⋯) and the tabs, yours first;
   - the results tab with the night's stories, and you and them from any tap;
   - Standings with the season grid, Castaways, and Rules with the points table;
   - the lineup sheet (game-glance's, keeping today's controls; Save, and closing saves);
   - informative picks on every move path (Pick · Stats, Lineup · Stats, all of today's Your moves pieces), and every castaway's face
     opening the castaway sheet;
   - the stats table as redesigned ([stats-table.md](stats-table.md)), in every home: the toolbar (what, who, when), the span with
     its presets and the season's turning points, the player nameplates, the caption, true bars, the pickable first;
   - everything today's page has, in its new home (the table above);
   - the behind state, with today's reveal;
   - the short fix for the cross-couch link (BACKLOG 320).
2. **Tonight's board, the Games tab's cards, and moves as sheets** (`+moves` from the strip).
3. **Watchers:** their way in from the Games tab (319), their page and data (the adds above), and the nudge (321).
4. **The season's lifecycle** (Lane B round 1, [game-page-lifecycle.md](game-page-lifecycle.md), its sections 1 to 4):
   - **the draft as the first tab:** Draft (the clock as faces in order, your slots, your queue, who's left in the stats table's
     no-numbers state with a star to queue and a ring to draft) and Board (every pick by round); a blind draft's Draft (the rule, who's
     in, your slots, Lock in, changeable until everyone's in); today's draft read (`useSeasonDraft`, `draft-view.ts`) on the page, and
     today's room's commissioner controls behind the gear and on the clock;
   - **a waiver window:** My team's block above the lineup (owed with Replace <name>, claim in, the run), the claim sheet (the stats
     table on Free, rings marked 1st and 2nd in tap order), the run's sheet, and Castaways with Free as a plate and a list; today's
     waiver read (`useSeasonWaivers`, `waiver-view.ts`);
   - **the finale:** the ×2 chip, the stakes line, and the finale picks leading while due (everyone still in, Pick · Stats);
   - **Final:** the tab, the podium (a tie shares it; head to head's champion is the playoff's), your season as a picture (your place
     each episode for a points game; points and why your playoff ended for head to head; your picks for a pool), the season's best,
     your season picks settled, Again; the header's result line; someone behind keeps the behind state until they reveal;
   - **checked the same way:** `walks/lifecycle.js`'s paths rewritten for the app, on the lifecycle worlds (`glance-world.js --state=…
     --live`; the draft on `draft-fixture.js up --live=6`).
5. **Stages, bots, one-episode games and the dials** (Lane B round 2, [game-page-dials.md](game-page-dials.md), its sections 1 to 4):
   - **stages:** the header's line and the stage rail (each stage filled by episodes played), My team the current stage's, Standings
     the overall with each bar split by stage and each stage's points in words, the next stage's draft as round 1's Draft tab with the
     stats table on the span before the merge;
   - **computer players:** a robot face in their own colour wherever a face or a nameplate shows (`TableRow.bot`); **Beat the Bot:** the
     rule in its words, the bot's call in Answers once locked (its own tile), the verdict first, its season in Standings;
   - **one-episode games:** no Standings tab; Final with Play again for the next episode;
   - **the dials:** ×2 on the episode's name; the twist as one line with its result (the chooser's move as two cards, radios, with the
     no-choice fallback); CAPT and the captain's sum; the stake under the answer (a stepper from None, presets, the payoff written out,
     the commit naming it), the bank in the header, everyone's results in Answers;
   - **data adds:** a pick game's picks per person on the games read's rows; a game of answers' per-episode result for the recap line;
   - **checked the same way:** `walks/dials.js`'s paths rewritten for the app.
6. **The last dials and round 2's later moments** (Lane B round 3, [game-page-dials.md](game-page-dials.md) section 6 and 7):
   - **a pair slot** (`get.groups`): "Ep N · your pair slot" first on My team while it's empty (every pair the show formed as a card: two
     faces, each one's season, "already yours: counts in both"), and its own Pair slot row in the lineup; filled, the row with the
     pair's faces;
   - **bounties:** Standings, right under the ladder, each person's net as a bar from a centre line (took right, gave left), "already
     in the totals above, not in the episodes below";
   - **a secret role:** one quiet line under the lineup's head, for its holder and for everyone else (never who);
   - **a parlay:** the questions in place inside one ×2 bracket with its worth, the first question's top three faces so all fit,
     Yes and No as buttons, the commit naming both; Answers ticks right answers and marks a hit;
   - **three legs:** slice 5's stages with three segments, the rail's captions one form, a leg below zero hatched back from the bar's
     end, Lost in the key;
   - **the twist later:** a sealed line for everyone once chosen, the chooser's with Change (the two cards in place) until the lock,
     and "Half points · Jordan's twist" on that episode in Scores; **beating the bot:** the Won tag solid, leading Answers; **a lost
     stake:** "staked 1" and −1;
   - **across every frame (the chosen-frame pass):** a real minus; quarter points exact; a ladder with a total below zero diverges from a
     zero mark; a pick's caption a count in words; a lineup row's last episode "+2 Ep 8"; the stakes head and rows;
   - **data adds:** the role's name and count beside `roles` (today from the spec, `ROLES`' defaults);
   - **checked the same way:** `walks/more.js`'s paths rewritten for the app.

**Each slice is checked the same way:**

- **The tests:** `tests/glance.test.js`, new (game-glance.md, "Checks": every kind has a glance, a goal in words, a place for each
  line and an editor for each move), and docs/UI-REVIEW-MAP.md's rows pointing at the glance.
- **The walk:** on the lane's `--live` world, run
  `node scripts/dev-test/walk-app.js --walk=<file> --base=http://localhost:3022 --user=<a zt-gb sign-in> --pass=zt-pass-12345`.
  The file is `walks/glance.js`'s chosen paths (named at its top), rewritten for the app's markup.
- **Sports untouched:** `node scripts/dev-test/walkthrough.js --world=sports`.
- **The story:** a before and after at 390 (`glance-before.js` for the before).
- **Before any push:**
  - a production copy: `node scripts/restore-leagues.js <backup> --into=restore_<name>`;
  - walked as a real seat, on a second dev server serving the copy, its AI keys blanked:
    `NEXT_DIST_DIR=.next-restore AUTH_DATABASE_URL=<…/restore_<name>> BETTER_AUTH_URL=http://localhost:3023 ANTHROPIC_API_KEY= LLM_BROWSER_API_URL= npx next dev -p 3023`,
    zt_tester seeded into the copy (`db/seed-dev-admin.js` with `SEED_ADMIN_USERNAME=zt_tester`), then
    `walk-app.js --walk=<file> --base=http://localhost:3023 --lend=<username> --db=restore_<name>`;
  - `compare-totals.js --backup=<backup>`, with no league moves.

  No merge on a Wednesday; ask before pushing.

## Slice 1, built (Lane A, 2026-12-01, branch `show-games-build`; waiting on the user's review)

The story (before and after, against the mock, every kind, what's open): https://claude.ai/artifact/4GJKumR5jUzJaYmSmstqkC. The lane:
`../rfl-show-games`, port 3022, database `rfl_show_games`, its world `zt-gb-bd649422` (`glance-world.js down bd649422` takes it away).

**Where it is:**

| Part | Code |
|---|---|
| `GLANCE`, `glanceOf`, `tabsOf`, `EDITOR_OF`, everyone's plays (`playsOf`, `awardsOf`, `pickedOf`, `versusOf`) | `src/lib/game/glance.ts` (a `Record<MainBlock, …>`; the page's facts carry `scoreBy` for "how far yours go") |
| The league page: header, your line, the behind alert, pill tabs, every tab | `src/new/show/league-page.tsx`, switched on in `game-page.tsx` once `show.header` says a show (a sport, and a one-episode show game, keep today's page) |
| Today's page's parts, shared by both | `src/new/show/game-page-parts.tsx` (moved out of `game-page.tsx`, unchanged) |
| You and them; Rules (every moment's points) | `src/new/show/league-sheets.tsx`, drill doors `you-them` and `league-rules` in `game-sheets.tsx` |
| One colour per person on the page; the person tile; the nameplate; the spark | `src/new/show/people-look.tsx` |
| The stats table as chosen | `src/new/stats/stat-table.tsx`, in Castaways, Pick · Stats (`ShowPick`), a question's Stats side, the lineup sheet's Stats and the show's Cast tab. Sports keep `stats-table.tsx` |
| A pick made in place, with all of Your moves | `MovesInPlace` in `dock.tsx` (its button "Pick Linnea") |
| The lineup sheet (the rule, sparks, presets, filled for you; captain, group slots, the replacement row and Lineup · Stats kept) | `LineupRows` in `dock.tsx`, for a show's lineup; a sport's keeps its tiles |
| The game's points table (a small add) | `GET /api/leagues/[id]/points` (`useGamePoints`), read when Rules opens |
| The season's turning points (a small add) | `SeasonStats.turns` in `src/lib/server/season-stats.ts` (a phase's name, "Tribes changed") |
| BACKLOG 320 | `GamePageScreen`: a game's link on another of your couches switches to its couch, said once |

**Checked:** `tests/glance.test.js` (new; 4 of 4) and the tests touching the page, the plays and the stats (59 of 59); tsc and eslint
clean; the walk ported to the app, `scripts/dev-test/walks/glance-app.js` (league, league-pool, league-stats, league-cut: 20 of 20 as
expected; behind, as Sam: 1 of 1); `walkthrough.js --world=sports`; the before and after at 390 (`league-shots.js`, reusable for any
world, game, tab and viewer). Not yet: a production copy walked (before any push).

**Noticed, left for later (who takes it):**
- Watchers (slice 3): a couch member who plays nothing still can't open a game page, so the Join tab isn't reachable yet.
- Answers: when nobody called it, the tab says "Nobody saw it coming" without naming who went home (the verdict isn't read yet). Lane A, slice 2.
- Scores: someone behind shows "No lineup" for an episode they haven't watched, where the design says "Hasn't watched it" (the page
  doesn't read others' marks outside own pace). Lane A, with slice 3's watcher reads.
- ~~The season grid's tile repaint~~: done after the review (the user, 2026-12-01): `SeasonGrid`'s `tiles` look on the league page (the
  mock's sgrid: a tile a square, the night's best in bone, a won week teal, the latest five whole in view, your name in the chyron
  line, a name opening you and them). Today's page keeps its own look.
- The span past 12 episodes narrows its stops (numbered every 5th and at the ends) rather than drawing two drag thumbs.
- The world has no merge or swap, so the turning-point presets weren't seen on a real season yet.
- BACKLOG 320's fix wasn't walked (no world puts one person on two couches with a game on each).

## Slice 2, built (Lane A, 2026-12-01; reviewed: the user's two picks are applied, under slice 3)

Before it, the season grid's tile repaint (the user's ask after slice 1's review): `SeasonGrid`'s `tiles` look, above.

| Part | Code |
|---|---|
| Tonight's board: column heads, a row a longer game (its own name and this episode's state, yellow when due; everyone on its rail, you ringed, the spec's lines; your place and move; the change), nine then the rest folded, stamped Final, Early or Your pace; a row opens in place to the night (the awards, everyone's plays compactly, head to head's matchups) and the way into the game; after a reveal each dot slides once from where it was | `GameBoard` in `src/new/show/board.tsx`, in `night.tsx` YourNight (one-episode games keep their cards above it) |
| The Games tab's cards: name and kind, everyone's face at their value (head to head this episode's pair, co-op the hearts), the nearest goal, the last episode in a line, the move's chip opening its editor | `GameCard` in `board.tsx`, in `games.tsx` for a counting game (a draft, a game not started, an archived game and a public pool keep `LongRow`) |
| Every move as a sheet: the strip opens "Before Ep N", to do (soonest first, "first due" when something's due before airtime) then set, a row a move, each opening its own editor over the list (Back returns to it); a card's chip opens the same editor | `MovesListSheet`, `openEditor` in `src/new/show/moves-list.tsx`; the strip's `go` in `strip.tsx` (an episode night's window, own-pace catch-up (`StripState.paced`), a draft and a page of their own keep their direct way in) |
| The rail's layout, a line's place, the row's state words | `railLayout`, `lineAt`, `boardState` in `src/lib/game/glance.ts` |
| Sports keep today's: a sport's Tonight cards, Games rows and strip | the `show.kind === "sport"` guards in `night.tsx`, `games.tsx`, `strip.tsx` |

**Checked:** `tests/glance.test.js` 5 of 5 (the rail stacks equals, never overlaps or leaves its width; every row says its state);
tsc and eslint clean in the files this build touched (`lineup-sheet.tsx`'s render-time clock read predates it); the walk
(`walks/glance-app.js`, slice 1's paths and board, moves, card-edit, mistap): 34 of 34 as Conor, 2 of 2 as Sam (behind-board,
behind); `walkthrough.js --world=sports` at slice 2: all 111 verdicts as on the base commit; the before and after at 390
(`tonight-shots.js`, reusable on any commit). Story: https://claude.ai/artifact/Au8tHg9dxm3yDcBUuXNaBj. Fixed while making it: the
sheet listed the replacement owed tonight last under "first due" (now soonest first); Sam's catch-up strip opened the list as
"Before Ep 9" quoting Ep 7's past airtime (it keeps today's Your moves at Ep 7 now, and the list words a catch-up row "until you reveal it").

**Noticed, left for later (who takes it):**
- ~~The editors are today's Your moves at that game's tab~~ Decided (the user, 2026-12-01, "what you recommend in the spirit of
  updating the design"): a move's own sheet, as the mock drew it. `openMove` (moves.ts) opens Your moves on that one game: titled by
  the move ("Your lineup for Ep 9", "Your pick for Ep 9", "Your 3 picks for Ep 9"), the game and its lock under it, no other games'
  tabs, side bets left to Your moves; everything inside as today's (Lineup · Stats, presets, Save, closing saves). From the moves
  list, a card's chip and the league page's Edit lineup. The whole Your moves stays for the episode night's window, own-pace
  catch-up, the hub's `?moves=`, side bets and the sport and one-episode pages.
- Ties on a card's track overlap (the face beneath shows an edge), as the mock draws them.
- ~~The Games tab's heading~~ Decided (the user, 2026-12-01): "Your season games" (and "Season games to join"; Tonight's group label
  over the board "Season games"); a sport's stay "longer games". It still folds after seven, as today's list does.
- Watchers' board and cards ("The couch's games", nobody ringed, Join): slice 3.

## Slice 3, built (Lane A, 2026-12-01; reviewed: the user said continue)

Story: https://claude.ai/artifact/CZx8o8VmS29cgRS9YsS9pd. With it, slice 2's two picks (the user: "1 lets do what you recommend in the
spirit to updating the design. 2 season. 3 continue"): a move's own sheet (`openMove`), "Your season games".

| Part | Code |
|---|---|
| The watcher's read: `?only=<id>&couch=` falls back to the couch game you don't play, at your mark, with what a seat reads about the game (castaways' weeks, places before, side bets) under the same lock and mark rules | `src/app/api/seasons/[seasonId]/games/route.ts`; `couchOthers(…, { only })` in `season-games.ts`; `OwnPace.watcher` in `game-view.ts` |
| The page, watching: Join first (the game's own words, `joinLine`; today's join sheet; Ask, Asked), who leads in the header, the rest the players' own, nobody ringed, no gear, no Leave | `GamePageBody`'s `watching` (`game-page.tsx`); `JoinTab` in `league-page.tsx` |
| Tonight, watching: "The couch's games after Ep N", the board with Leads and the night's best | `CouchGames` in `night.tsx`; `GameBoard`'s `watcher` in `board.tsx` |
| The Games tab, watching: "The couch's games" as cards for someone playing none; "Season games to join" as cards for someone playing some (a row not counting yet keeps its row, and opens its page now: 319) | `WhatsOn` in `whats-on.tsx`; `GameCard`'s `watcher` and `JoinChip` in `board.tsx`; the colours read the couch's games too (`games.tsx`) |
| A friend's Nudge (321): on Standings, a quiet chip on the row of anyone whose move is open by the app's own to-do (someone behind has catching up first); one tap sends the app's reminder with your name ("Conor nudged you"); once an episode per friend per game; only they see it; anyone on the couch | `src/lib/server/move-nudge.ts` (`nudgeable`, `nudgeMove`; `reminder_log` kind "nudge", no migration), `src/app/api/leagues/[leagueId]/nudge/route.ts` (GET, POST), `remindMessage`'s `verb`, `dueMoves`' one-game filter; the chip in `Ladder` (`league-page.tsx`) |

**Checked:** the whole suite, 2,773 of 2,773, with two new tests (a watcher's read in `tests/game-view.test.js`; the nudge's words
in `tests/remind-moves.test.js`); it found slice 1's `glance.ts` comparing a block by a game type's reserved name (fixed:
`TEAM_MAINS`). tsc and eslint clean in `src/`. The walk: 34 of 34 as Conor, 2 of 2 as Sam, watch-board and watch-games 9 of 9 as
Casey, nudge 4 of 4 (run only when named; `nudge-reset.js` first). The nudge's refusals on the real route (yourself, twice, a move
in, someone behind). `walkthrough.js --world=sports`: all 111 verdicts as on the base commit.

**Tools:** `glance-world.js watcher --world=<file> Casey:8` (a watcher added to a `--live` world; `--watchers=` when making one;
`live-db.cjs addWatcher`), `nudge-reset.js` (a world's nudges taken back, zt- games only), `tonight-shots.js` finds a watcher's
sections.

**Noticed, left for later (who takes it):**
- The join sheet's title names the kind ("Join Weekly Lineup"), not the game: today's sheet, shared with the couch page and invites.
  Lane A, a one-name pass.
- Joining wasn't walked to the end (it would seat the world's watcher): the sheet opens and closes.
- When the Nudge shows (whenever a move is open, or only in the last day before the lock): asked in the story.

## Lane B merged, round 3's pass, slice 4 built (Lane A, 2026-12-02)

`show-games-design` merged in (1a433933: `glance-world.js` keeps both sides, the watcher and the `--state` worlds), the mock folder copied
again. Round 3's pass on slices 1-3 (4709823c): a true minus and quarter points exact (`glance.ts num`, the season grid's), a ladder
below zero diverging from a zero mark, a pick's caption a count in words, "+2 Ep 8" on lineup rows. Beat the Bot's Won tag and the
stakes head come with their features in slice 5.

Slice 4, the lifecycle (story https://claude.ai/artifact/GvnXCoSEaqHxwVbmmc7rbf):

| Part | Code |
|---|---|
| The draft as the first tab: Draft · Board · Castaways (snake), Draft · Castaways (blind); the header's line; a draft not started; the draft room linked for whoever runs it | `SnakeDraftTab`, `DraftBoardTab`, `BlindDraftTab`, `DraftWaiting`, `DraftLine`, `DraftRoomLink` in `src/new/show/league-moments.tsx`; `LeaguePage`'s `drafting` (the game page passes today's draft read) |
| A waiver window: the block above the lineup (owed, claimed, run), the claim sheet (the stats table on Free, rings 1st and 2nd: `StatPick.order`), the run's sheet, New on the bench | `WaiverBlock`, `ClaimSheet`, `RunSheet`; `MineTab` |
| The finale: its season picks leading while due, ×2 on the heads | `finaleNext`, `useFinalePicks`, `FinalePanel`, `X2`; `InPlaceQuestions`' `start` |
| Final: the tab and the header's line, the podium, your season, the season's best, your season picks | `FinalTab`, `FinalLine`, `championsOf` |

**Checked:** glance, pieces and game-view tests; tsc and eslint clean in `src/`; `walks/lifecycle-app.js` (new: draft-snake 5,
draft-wait 1, draft-blind 3, finale 2, final 5, final-behind 1, waivers 5, waivers-run 3), slices 1-3's walk (34, 2, 9), sports 111
the same. Worlds: `glance-world.js --state=finale|over|waivers --live` (waivers `--at=owed|run`), `draft-fixture.js up --live=6` (its
blind draft started, Riley and Jordan locked in, by hand through the real route).

**Noticed, left for later (who takes it):**
- The draft's pool is a plain list (no numbers before the premiere); a draft with numbers (stages' second, slice 5) needs the stats
  table with rings. Lane A, slice 5.
- "Alex took Brady from your queue" isn't said (the draft read doesn't keep what a queue lost); bios as billed aren't in the data.
- A waiver change still opens today's Waivers page; free agency's own editor wasn't drawn.
- Again next season shows only for a game over a span (today's rule).
- The finale's picks use today's question layout (three across); the mock's four across and folded final three aren't built.

## Slice 5, built (Lane A, 2026-12-02)

Story https://claude.ai/artifact/JTK4bm9x3oMBAa4Uaudonh.

| Part | Code |
|---|---|
| A game in stages: the header's line (the stage, your place overall, the goal) and the stage rail; Standings the overall, bars split by stage | `StageLine`, `StagedStandings`, `stagesOf` in `league-moments.tsx` |
| Computer players: a robot face in their own colour on every tile | `PersonTile` (`people-look.tsx`); every tile passes `bot` |
| Beat the Bot: you and the bot first in Answers (a solid Won tag), the answer named when nobody said it, the bot's call a row; the header's tally; the bot's season under the ladder | `SaidBody`, `YourLine` (`botTally`), `BotSeason` |
| One-episode show games on the league page: no Standings, the header's one-episode line, Final with the episode's line and Again | `OneEpLine`, `FinalTab`'s `recap`, `game-page.tsx`'s `league` |
| The dials: the episode's ×N on the head (`episodeTimes`), the twist line, its chooser's due panel (cards, radios, Choose one), CAPT and what the captain counts, the stake (None, presets, the payoff), the bank in the header | `X2`, `episodeTimes`, `TwistChooser`'s `inPanel`, `LineupEntry`, `Stake` (`answer-controls.tsx`) |
| A staked answer unwrapped (it arrives as { stake, answer }: Answers showed raw text); a bank's Answers a row a person with the stake | `answerOf`, `stakeOf`, `SaidBody` |

**Checked:** `walks/dials-app.js` (new: stages 2, bots 2, beat 3, one-episode 1, one-episode-done 1, dials 1, twist 2, stakes 3); every
earlier walk (slices 1-3: 34, 2, 9; slice 4's lifecycle 20); tests 28 of 28; tsc and eslint clean in `src/`; sports 111 the same. A bots
world marks its bots in the games (`live-db.cjs markBots`).

**Noticed, left for later (who takes it):**
- The merge's draft with numbers (the stage draft's stats table on the span before the merge, rings): not built; no world is at a stage's
  draft. Lane A.
- "The bot answers too" isn't said before the bot calls; Scores' head for a twisted episode ("Sam chose Double points"); a one-episode
  game's results tab is Scores (the mock said Picks before the episode).

## Slice 6, built (Lane A, 2026-12-01)

Story https://claude.ai/artifact/SrYAYPvMLyJK9UDGDWZ7k4. All six slices are built; next, the pre-push checks (a production copy walked,
`compare-totals.js`) and asking the user about the merge.

| Part | Code |
|---|---|
| An empty pair slot: the slot first while it's open (the show's pairs as cards, Choose a pair), and a Pair slot row in the lineup | `PairSlotPanel`, `SlotRows` in `league-moments.tsx` |
| A secret role: one line in the lineup card, the holder's ("You're the Traitor · +16 so far · only you can see this") and everyone else's ("You're not the Traitor · 1 of the 6 of you is") | `RoleLine`; `game-page.tsx` passes `roles` |
| Bounties under the ladder (net this season); the ladder below zero with a real minus, also in the season grid's PTS | `BountyPanel`; `valueOf` (`game-page/model.ts`) |
| A parlay: ×2 and "Both right and both count double", the questions in one bracket; Answers a row a person, both answers ticked, PARLAY ×2 on a hit, the night in one sentence | `MineTab`'s parlay (`facts.parlays`, `compile.ts`), `ParlaySaid` |
| Three legs: the header's line and rail; Standings three legs stacked, each leg's points in words, a lost leg hatched, Lost in the key | `StageLine`, `StagedStandings` |
| The twist later: sealed for everyone once chosen, the chooser's own with Change (the cards in place, Keep), the played twist on Scores' episode head | `TwistLater`, `TwistChooser`'s `onDone`, `EpHead`'s `chip`; the twist route's `next.chosen`, `next.by` |
| Answers for every question game: who went home named, Stayed, No answer at the foot, the open-questions footer only while one is open | `SaidBody` |

**Checked:** `walks/more-app.js` (new: 16 of 16, as Conor, Riley and Jordan); every app walk at once, `walks/run-show-games.js` (new:
each scenario as its own person, 101 of 101); tests 2773 of 2773; tsc clean, eslint clean in what this slice touched; sports 111 the
same.

**Noticed, left for later (who takes it):**
- Bounties show each person's net; the mock's took / gave split needs the engine to keep the two apart. Lane A, with the engine.
- The twist's lock is its own close time (12 hours before the lineup's in this world); the mock showed the air time. The build says the
  real one.
- From slice 5, still open: the merge's draft with numbers; "The bot answers too" before the bot calls; a one-episode game's results
  tab named Scores (the mock said Picks before the episode).
- `lineup-sheet.tsx` has an older eslint error (an impure call in render), not this slice's.

**Pushed to master 2026-12-01 (a Tuesday), the user's "push and then continue".** Before it: no migration in the branch (`reminder_log.kind`,
the nudge's, is plain text); the public-repo scan clean; a production copy (`restore-leagues.js backups/prod-2026-11-30
--into=restore_showgames`: 64 tables, 15 leagues the same) walked as the user's seat lent to zt_tester, on a second server with its AI
keys blank: `walks/league-pages-copy.js` (new: every tab of the real three games, 12 of 12) and `walks/show-games-today.js` (written for
the old pages: its card and rulebook steps look for markup the redesign replaced); `compare-totals.js`: no league's totals move;
`next build` in a throwaway worktree; eslint clean on every changed source file.

## What slices 5-6 left, built (Lane A, 2026-12-01, after the push; not pushed)

Story https://claude.ai/artifact/DoQXgfjA99uPkwQDCjmnDU.

| Part | Code |
|---|---|
| The merge's draft: the header's stage line at a stage's draft ("Merged · a new team · 1st overall going in", the rail's "drafting now"); Draft · Scores · Standings · Castaways once a stage has counted (Scores the stage just played); "Merged: pick 4 · start 2"; the stats table ranked by the stage just played's episodes, Points first, rings | `StageLine`'s `drafting`, `BlindDraftTab`'s `prev`, `LeaguePage`'s `counted` |
| Beat the Bot before the bot calls: a one-question panel asks it once; "2 points if you're right and the bot isn't. The bot answers too: its call shows when it locks." | `InPlaceQuestions`' `titledBy`, `Question`'s `titled`, `worth` (`questions.tsx`) |
| A one-episode game before its episode: its results tab is Picks, saying when they show | `oneEpBefore` |
| Bounties in words: took 36, gave 38, even; "2 pts a vote-out" (the mock's net, no engine change) | `BountyPanel`; `facts.bounty` (`compile.ts`) |

**Checked:** `walks/run-show-games.js` 105 of 105 (dials-app.js's new `merge-draft`, on `world-merge.json`: `glance-world.js --state=stages
--episodes=4 --live`, then `stage-draft.js`, new: the second stage's draft reopened, "Merged starts Ep 5" confirmed on the desk's route,
started, three friends locked in); tests 2773 of 2773; sports 111 the same.

**Still noticed:** the twist's lock reads its own close time (the build says the true time); `lineup-sheet.tsx`'s older lint error.

## Not in this build

- **The coverage states still to design** (stages, bots, multipliers, banks, one-episode show games): Lane B's next round
  ([game-page-coverage.md](game-page-coverage.md)). Until then they keep today's components (above).
- **The night's awards in the couch's chat** (BACKLOG 322).
- **Buying advantages** (paused, an idea: 323).
- **Co-op with someone behind:** decided (the user, 2026-12-01: a behind player's answer counts once they catch up, so a lost life can
  come back). It's an engine step and a small design, BACKLOG 325. The build draws the engine's verdict until it ships.
- **Sports games:** today's page.
- **One-episode show games:** today's page, until Lane B designs them.
- **The Traitors' Dagger and Seer as holdings:** its rulebook tracks only Shields as something held; the mission powers are a moment
  ("Won a mission power"). Adding them is a rulebook and research step (BACKLOG 324), not this build.
