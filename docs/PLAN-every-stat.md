# Every stat: Castaways › Stats, the build

The user, 2026-12-21, on the story: "Yes build stats as shown." Before it: "I don't see ways to see specific stats such as votes against and
survived, went on a journey, etc." And for every door in the app: "the tap in should be contextual." The design is settled:
[design-round/every-stat.md](design-round/every-stat.md) (sections 1 to 6), the lab `src/new/dev/episodes-lab`, its frames in
`.ui-atlas/every-stat/shots`. This plan builds it on branch `episodes-round` (C:\Users\conor\rfl-nba), part by part. It ships in release 2
with Tonight A 2.0 and the Episodes tab; nothing here is released by these sessions.

## What "done" means

- Castaways › Stats is the design for a player, a watcher, someone behind and the desk's read-only look: Survivor 51, The Traitors 5, Below Deck 13.
- Every fact and control Castaways has today is in its home (part 0's list).
- Every number comes out of one read, cut at the viewer's mark on the server; a night not in yet is never a zero; nothing tells a secret role.
- A door opens on what it was tapped from, and Back goes where you were.
- A sport's Castaways (Players) is untouched.

## The parts

0. This list and this plan.
1. The read.
2. The pages.
3. The doors.
4. Motion.
5. The one check, one batch, the story.

## Part 0: what Castaways has today, and where it lives after

From `src/new/show/cast.tsx` at 5370beca. **→** its home.

**The tab**
- Faces · Stats, remembered on the phone **→ the same switch**, small, beside where you are.
- Your mark, what's next, Reveal (the compact progress line) **→ "Watched all 13"**, a button to the same sheet (where you are, reveal from
  there). What's next and the one action are Tonight's, Games' and Episodes'.
- The strip of your moves due **→ Tonight and Games**, and the count on Tonight's tab: nothing here is due.
- Fill in what happened, Getting it ready, the cast on its way, no cast yet **→ unchanged**, above.
- Nothing counted yet (you haven't started, or no results are in) **→ Faces alone**, a tap opens who they are, as today, and the line that says why.
- Change the scoring (whoever may) **→ the foot of both sides**.
- `?rank=<stat>` **→ that stat's page**. `?flag=<episode>&who=` **→ unchanged** until the Episodes tab's fix takes it (its part 2).

**Faces: left alone** (the design's call): the makeup strip and its jumps, the show's properties as chips (Rookies), the wall by tribe or property,
Finalists, Out by episode. A tap opens **the person's page**, not the sheet.

**Stats**
- The parts as chips, a column a stat **→ every stat by part**, a row each; and **the table**, everything at once.
- Below Deck's charter, left out of the chips (`showChips` drops a part nobody decides) **→ in the list like any other**.
- Sorting by a column **→ a stat's own page**, and a tap on a head in the table.
- Still in · Everyone; the span with its presets, turning points ("Merged"), a stop an episode **→ Who and when**, on a stat's page.
- Rank, face, name, bar, the sorted number **→ a stat's Totals**, each with its nights in words. Out, "Out Ep 6" **→ grey while others are still in**.
- "Through Ep 8, as far as you've watched" **→ where you are**, at the top, and "through Ep 11" where the last nights aren't in.
- A person's group as the tag **→ Faces and their story**; who's on which tribe isn't a stat.

**The castaway's sheet** (from Faces and Stats today; every other screen keeps opening it)
- Who they are (hometown, age, job, the show's properties), their group and the one they started on, a role once told, what they hold, their season
  as a chart, their figures, who has them in the couch's games and the points there, their story an episode at a time with "1 source" and
  "Disputed" and Something's wrong **→ "Devin's story"**, a row on their page that opens the same sheet.
- Their numbers with the place of each **→ their page**, by part. Compare with… **→ Compare**, side by side.
- A stat's board and its foot, "everyone ranked by this" **→ that stat's page**.

**The stats page over a show** (`?page=stats`, from Tonight's leaderboards and the hub's By the numbers) **→ a stat's page, or Stats** (part 3). A sport keeps it.

**A game's own Castaways, a pick's Stats side, a lineup's:** the same table as today (`stats/stat-table.tsx`), untouched.

## Addresses

| | |
| --- | --- |
| `/show/<id>/cast` | Castaways, on the side you last used; `?view=stats` or `faces` says which |
| `/show/<id>/cast/stats/<stat>` | a stat. `?who=<name>` brings their row to the middle, `&ep=8` marks that night, `&by=episode` or `totals` says which view, `&sheet=1` opens them on it |
| `/show/<id>/cast/people/<name>` | a person, whole |
| `/show/<id>/cast/people/<name>/with/<name>` | two, side by side |
| `/show/<id>/cast/table` | everyone by everything |

`<stat>` is a moment's id as the results name it (`idolPlayed`), or one worked out (`votes:stayed`, `votes:against`, `votes:most`, `votes:right`,
`votes:chart`), or a game's points (`points:<game>`). A moment another stat counts opens that one (`survivedVotes` is Votes survived). In code: `paths.stat`, `paths.person`…

**With the Episodes tab** (C:\Users\conor\rfl-reddit, branch `tonight-motion`; agreed 2026-12-22, written in its plan too):
- A moment on a card there ("Went on a journey +1") opens `/cast/stats/<type>?who=<name>&ep=<n>&by=episode`; "Kristin's season" opens her page.
- "All of Episode 8" here opens `/show/<id>/episodes?page=ep8`; "Did somebody? Add it" adds `&add=1`.
- **What a moment is called and which part it's in is theirs:** `src/new/show/record/moments.ts` (`eventOf`, `partName`, `voteWords`, `listed`). Its
  file is copied whole here with `src/lib/server/episode-record.ts` and `score-it.ts`, from their latest commit (d51fa6e2). **In the merge theirs win.**

## Part 1, as built: the read

`GET /api/seasons/[id]/every-stat?couch=` (`src/lib/server/every-stat.ts`), about 20 KB for a whole season: everything the rulebook counts by the show's
parts; who did what on which night; each night's votes; your own games' points a night; the turning points. `src/lib/stats/every.ts` works every
number out of it (pure, `tests/every-stat.test.js`).
- The season's facts are `seasonFactsFor`'s, the ones every other stat counts, and the accepted results themselves for a moment the format scoring
  them has no event for (the season's rulebook got it after the game's copy: today's table drops those).
- A night with nothing in is `missing`, one with only who went home is `early`: both grey. The votes of a night can be missing on their own.
- **A secret role** (its own commit, def947cc; on production's code: branch `secret-role-fix`): `secretEvents` covers whatever only the secret group does, by
  the rulebook's shape (a part the secret group votes in, recruiting, a safety's "saved by") and its words. Here it's cut from a game's points too, isn't listed
  until someone who has it has left, and never says who leads.
- `scripts/dev-test/check-every-stat.js` checks it on any stage as three people: against the season's own results, the older read, and the season's own roles.

## Part 2, as built: the pages

`src/new/show/every/`: `page.tsx` (which page the address names, and its waits), `home.tsx` (the leaders, find, every stat), `stat.tsx` (Totals, By episode, who voted for
whom, a person on it), `people.tsx` (a person, two people), `table.tsx`, `pieces.tsx` (faces, the bar, what a page remembers). Castaways itself is still `show/cast.tsx`.
- **A tap waits for nothing.** The tabs' frame draws these pages from the address, and `nav.open` puts the address on without asking the server (all of it is on the
  phone already). The route behind it (`(tabs)/cast/[...page]`) is for a link and a reload. From inside a sheet it goes through the router, which the sheets' own history
  expects; one page in another's place waits for the sheet's entry to go (`AFTER`).
- **Back** says where you were ("Votes survived", "Devin", "Home"), and finds it as you left it: the view, the filter, the search, the place down the page. From a link it's Stats.
- **Kept on the phone:** Faces or Stats, Totals or By episode, the last stats opened (localStorage).
- **Decided in the build:** "Devin's story" is a row on his page, opening the castaway's sheet, so nothing that sheet holds is lost. "Watched all 13" is a button to where you
  are. Once the season's over the filter says Reached the end, not Still in. Someone behind sees the whole phrase on two lines. A stat told only of people who've left never
  leads: not in the leaders, on a person's page or lit in the table.
- **A long season** (30 episodes) opens its grid on the latest nights with the names held; a person's nights are numbered every fifth.
- Checked: `check-every-stat-pages.js` (by use, with the server held 3 s, 320 to 430 wide), `every-stat-stress.js` (30 episodes, dollars, a night missing, a read that fails or is
  slow), and every approved frame beside its real one (`every-stat-sheet.py`; `.ui-atlas/every-stat/real`): Survivor 51 after and complete, The Traitors 5, Below Deck 13, a watcher,
  someone behind, a premiere, 390 x 667.

**From the main session's look (2026-12-22: parts 0 to 2 match the approved frames, carry on), for part 3 or 5:**
- "The recaps count 8 and name 9 people" is the one line on Devin's night a grandma won't follow: put it behind the number (a tap on "8 votes against", or a small "why?"). "Jelly and
  Cristian cancelled votes that night" and "Kristin and Kilby went home instead" stay where they are: they're the story.
- "20 never did", "14 never did": someone who left in Episode 1 never had the chance. If it's cheap, count only who was still there the first night it happened; if not, leave it.
- Thien, Episode 11: a survived vote no game scored. Check it against the season's own record once the Episodes tab's fix exists, and write it down for the user as a fix to
  offer, never one to make.
- The secret-role fix is merged into release 2 (branch `release-2`, b8e4834e), whose review fixed two more places that told (a game's own sheets). They come here by merge.
- The main session merges tonight-motion into this branch between sessions, once the Episodes lane's part 2 is done, taking its moments.ts, episode-record.ts and score-it.ts.

## Part 3, as built: the doors

A number you tap is the same number on the page it opens, because both come out of the one book (`lib/stats/every.ts`).
- **Tonight** (`tonight/sections.tsx` StatsBoard): the stat of the week and a board's name open that stat; someone on a board opens it on them (`?who=`); All N stats opens Castaways on
  Stats (`useOpenStats`, pieces.tsx: from inside the app; `?view=stats` is for links). `newsOf` picks them by the rule Tonight had: your latest episode moved it and one person is alone in
  front. Two stats that come to the same people and numbers count once. Read once it's near the screen: it's the last thing on Tonight.
- **The hub's By the numbers** (`hub/couch-pages.tsx` useNumbers): a show's rows and cards open its stat, and Back says By the numbers. A sport's keep `?page=stats` (`show/stats.tsx`, now a sport's only).
- **The castaway's sheet, everywhere:** a row, "Everything Devin did", under the chart (not over their own page). Its stat board's foot is "See it episode by episode", on them.
- **Back** names where you were: `useCameFromAddress` (nav.tsx) sees the page pushed over the hub.
- **Gone:** `drill.onRank`, the table's `rank`, the stats page's "See everyone ranked by this". `StatBoard` stays: the sheet's numbers open it, and it's the one that says who holds each in a game.
- **Put right on the way:** Something wrong on a person's story, lost in part 2 (check-new-community.js found it).
- **The checks brought forward:** check-new-stats, check-new-show, check-new-hub, check-desk-readonly (walks Stats, a stat, a person and Back), check-new-community, check-cast-props, check-research-asks,
  census-app; the doors are in check-every-stat-pages. All pass that can be run whole. check-new-show, check-new-hub, check-new-community, check-maker-scoring and check-research-asks stop or fail in places
  that read other redesigned screens or the research bot; their Castaways parts pass (run apart where they stop first).

## Part 4, as built: motion

Only a sort moves. A stat's nights glide 420 ms (they were jumping: the tap's own 140 ms transition won), and so does the table (`useGlide`). Opening a page is the app's own slide. Considered and turned
down: the voting table filling with faces, bars growing, the numbers of the next person rolling: a stat is read many times over. Reduced motion: no glide, the calm fade.
**Found and fixed for the whole app** (nav.tsx): the way a page moves was let go of a frame too soon, so the page behind faded back over the new one for 250 ms after every slide; and a page of
Castaways opened from down another page made that page jump to its top before it left, or opened halfway down.

## Part 5, as built: the check

Four fresh agents on 31 real frames, once each: [critique](design-round/every-stat-build-critique.md) 27 of 40, [PFD](design-round/every-stat-build-pfd-eval.md) 69 of 100,
[a data lover](design-round/every-stat-build-cold-read-fan.md), [a grandmother](design-round/every-stat-build-cold-read-grandma.md) (simulated). The scores are from before the one batch.

| Found | Now |
| --- | --- |
| Devin has 6 nights with no votes, the grid drew 5 | a night whose count isn't in still knows who the results say got none |
| "At the vote, got none" on the night someone was voted out | blank, with the red foot |
| "Through Ep 11" in one place only | beside the number wherever it's shown (`upTo`); the filter says "11 of 13 episodes counted" |
| "8 never did" and 5 who did make 13 of 21 | "8 more had already left" |
| A person's page opened halfway down from a sheet | at its top |
| Went home was red in one grid and green in the other | red is went home, green is voted right |
| Bars and squares had two rules for brightness | one (`stepOf`) |
| The lit row was nearly invisible | the lighter grey |
| Third place on Tonight hid who was level | "and 2 more with 1" |
| "8 votes" over nine faces | the main session's: "Why 9 faces?" opens the line |
| No names over the voting table; blank squares unexplained | the names of who went home; "No vote known" in the key |
| More of a setback lit as a win, side by side | neither side lit |

**Turned down:** a tick for voted right (a tick means one thing in this app); one colour for Tonight's boards (Tonight A 2.0's, approved); Back piling up as you hop stats (only the shots did that: the picker takes the
page's place). The confirming look found nothing more.

**The story:** https://claude.ai/artifact/RRD5UcH3sAQvSFwH4R13zo (`story-every-stat-build.py`).

## Running it

`node scripts/dev-test/episodes-lab-world.js up --stage=complete|after|traitors|below-deck|premiere`, the server on its clock (`tonight-lab-world.js`'s header, port
3032, the paid AI keys blank), then `check-every-stat.js`. zt people only; frames show real show pictures, so they stay in .ui-atlas.

## Noticed, left alone

- A result the format of a couch's game has no event for scores nothing there and is missing from today's table (Survivor's Shot in the Dark, on the fixture's games). Check
  whether any of the three real leagues' rulebook copies lack one the season has.
- What someone holds reads "Has a shields" on The Traitors (`holdings.ts holdsLine`, from the twist's plural name).
- Survivor 51, Episode 11's vote against Thien has no accepted result (design-round/every-stat.md, "Noticed"). **Next with the Episodes tab's fix:** check it against the season's own record on production, and
  offer it to the user. Never make it.
- **The castaway's sheet says a stat the rulebook's way** ("Won the Reward challenge", "2nd of 21", nights that got votes) where the pages say Won Reward, "Tied 2nd" and count votes. The same names are in every game's
  stats table and pick list, so it's a change of its own.
- **Back from an episode opened on a stat's page.** `episodes.tsx` and the new tab's `record/header.tsx` go by the tab a page is in, so from `/cast/stats/…` Back says Castaways and goes to the tab, not the stat. Told
  to the Episodes lane. The doors both ways (`?page=ep8`, `&add=1`, a card's stat) are still to be walked once the two branches are one.
- A night with two votes shows each person's one known vote; nobody says there were two.
- Below Deck: the stat of the week (Moe, 5) isn't among Stats' leaders, which take each part's own result; its long sentences and whole-body photos.
- A stat's old way in for a show, `?page=stats` on Tonight, opens nothing now (nothing links to it).
- check-new-show.js stops at the old Tonight's move cards, check-new-hub.js at the old posters (before their Castaways parts).
