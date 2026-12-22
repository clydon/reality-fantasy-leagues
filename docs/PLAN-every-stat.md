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

**For part 3:**
- Tonight's leaderboards and stat of the week, the hub's By the numbers, the castaway sheet's stat board foot (`game-sheets.tsx` StatLevel's `?rank=`, which redirects now): open `paths.stat`. `ShowStatsPage`
  and `HubStatsPage` stay for a sport only. From inside the app open Stats with `keepView("stats")` and `/cast`; `?view=stats` is for links from outside.
- The castaway's sheet on every other screen: a row to their page. The stat board (`StatBoard`) after that: see whether anything still opens it.
- The browser checks that read the old Castaways: check-new-show.js, check-new-stats.js, check-desk-readonly.js, check-maker-scoring.js, check-new-community.js, check-cast-props.js, check-research-asks.js,
  census-app.js. Bring forward what they check of this tab; walk the desk's read-only look.
- `drill.onRank` has no user left.

## Running it

`node scripts/dev-test/episodes-lab-world.js up --stage=complete|after|traitors|below-deck|premiere`, the server on its clock (`tonight-lab-world.js`'s header, port
3032, the paid AI keys blank), then `check-every-stat.js`. zt people only; frames show real show pictures, so they stay in .ui-atlas.

## Noticed, left alone

- A result the format of a couch's game has no event for scores nothing there and is missing from today's table (Survivor's Shot in the Dark, on the fixture's games). Check
  whether any of the three real leagues' rulebook copies lack one the season has.
- What someone holds reads "Has a shields" on The Traitors (`holdings.ts holdsLine`, from the twist's plural name).
- Survivor 51, Episode 11's vote against Thien has no accepted result (design-round/every-stat.md, "Noticed").
