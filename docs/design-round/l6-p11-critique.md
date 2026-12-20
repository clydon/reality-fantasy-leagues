# Lane 6 part 11: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 2, on part 11 (commit 28d4b24e): the couch's NFL Week 12 Pick'em (S1, 7 games, a point a
right pick) and its Call it games (S2) in the states no world reached before: before the first lock, every game final (held and
shown), a tie for 1st, archived. Viewers alex (plays both), Jordan (S1), Riley, Sam (holds scores), casey (watcher, holds). 390 px,
Prime Time. Words judged against [l6-glance-spec.md](l6-glance-spec.md) ("One model", "The words", S1/S2). Previous:
[l6-p10-critique.md](l6-p10-critique.md), 31/40 (a different surface: S3's lineup week, so not like for like).

Frames under `.ui-atlas/stories/game-types-sports/`: `p11-before-after/{alex,riley,casey}`, `p11-over/{jordan,alex,riley,sam}`,
`p11-over-after/{sam,casey,alex}`, `p11-tied/{alex,riley,sam}`, `p11-archived/alex`, `p11-archived-after/alex`. Method: as part 10,
assessment A in a single context (frames, crops, `shots.json`, `git show 28d4b24e`); assessment B the detector on `results.tsx`,
`slate.tsx`, `your-games.tsx`, `game-week.tsx`, `game-page-parts.tsx`: exit 0, 0 findings (source patterns only, no browser overlay).
Not counted: test-clock kickoffs (Tue 1:00 PM games), the display-caps game names on the league's Games tab rows ("WHO WINS",
"MORE THAN 44 POINTS?": the pending type pass, noted once here). Not persisted to `.impeccable/critique/` (this file is the record).

**Frame freshness.** `p11-over` (07:54-07:58) is before the fixes: its bells' "Game 12 picks" and casey's "Join" on a finished
week are fixed and not scored. `p11-over-after` (08:00) predates the result row's change ("the pick before the place"); only
`p11-archived-after` (08:07) shows it. `p11-before-after` (08:08-08:10) is the newest; the commit landed at 08:11.

## Score: 28/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 2 | Three deadlines for one move (1); "Settling" and "1 to go" on a game final for days (5) |
| 2 | Real world | 3 | "You won the week", "you tied Jordan for 1st" read naturally; "+1" as a move's tail, "you 3rd" on a yes/no call (3, 4) |
| 3 | Control | 3 | Show asks in place; archiving takes the game away with no visible way back (8) |
| 4 | Consistency | 2 | One held week counted three ways (7 results, 7 scores, 2 scores); S1 on the league tab, missing from Home's sheet (6) |
| 5 | Error prevention | 3 | The held rule holds everywhere: no places, no order, "places show once you show the scores" |
| 6 | Recognition | 3 | alex's two due moves sit under 13 settled rows on the league tab (2) |
| 7 | Flexibility | 3 | "Pick the likely winners" and Show all; the shortcut's "1 game" doesn't say what stays yours |
| 8 | Minimalist | 3 | Held Standings spend 4 tall rows on four names; otherwise lean |
| 9 | Recovery | 3 | Nothing fails; Show is reversible on the matchup |
| 10 | Help | 3 | "How it plays" under every page; "% is each team's chance to win" captioned |

## What's working
- **The held page obeys the model** (`p11-over-after/sam/page-S1.png`, `p11-tied/sam/page-S1.png`): "Week 12 over", "7 scores
  hidden · Show scores", Standings as "Who's in · all 7 picks in · places show once you show the scores", faces in name order, cards
  "HIDDEN 5:53 AM". No place, no zero, nothing ordered by result. casey's watcher version adds "Alex, Jordan and 2 more played".
- **The week's end in plain sentences** (`p11-over/jordan`, `p11-tied/alex`, `p11-tied/riley` page-S1): "5 right of 7 · Week 12
  over", "It's over: you tied Jordan for 1st.", the race chart pairing two faces at 5, "1st / 1st / 3rd / 4th". Riley's bell "Alex
  and Jordan tied for 1st · Week 12 picks · You were 3rd · 3 of 7 right" is the spec's line, better.
- **One name per phase**: "This week's picks" before, "Week 12 picks" after, on page, row and bell alike.

## Priority issues

### P1
1. **[P1] One move, three deadlines** (`p11-before-after/alex`). Games sheet: "Finish your picks (3 to go) · locks Wed 1:00 PM";
   page plate: "4 of 7 picked · next locks Today 1:00 PM" (Bills at Chiefs, already picked); bell: "3 picks left · 1:00 PM" with no
   day, read on Today as today. The spec's plate is the move in the yellow, "Pick 3 more · locks Wed 1:00 PM"; the page, where she
   acts, has no yellow at all and leads with the one lock that doesn't concern her. Grandma: "I have till 1 today?" Fix: plate and
   push read `games.due` like the rows: "Pick 3 more · locks Wed 1:00 PM" in the chyron; the push always carries the day unless it's
   today ("3 picks left · Wed 1:00 PM"); "next locks" survives only for someone all picked (riley). Command: clarify.
2. **[P1] The league tab buries what needs you** (`p11-before-after/alex/league-whole.png`). First view: ten "Your pick: …" rows
   already set; the Cowboys at Giants call due (row 11) and "This week's picks · Finish your picks · 3 to go" (under "Longer games",
   ~1.5 screens down) carry no dot and no lead. The view's job (spec "Per view") is "whether it needs you". Fix: a due group first
   under "Your games here" (the rows with a move, soonest lock first, with the needs-you dot), then Coming up. Command: layout.

### P2
3. **[P2] A due call reads "Who wins? · +1"** (alex league row; the sheet adds "· locks Wed 1:00 PM"). "+1" is the prize but reads
   as "one more" or a score, and the league row drops the lock. Fix: spec's "Who wins? · locks Wed 1:00 PM"; the point value lives
   on the page. Command: clarify.
4. **[P2] The result row can't hold pick, winners and place at 390.** Before the change: "· Riley and Sam won · you 3rd", the pick
   gone (`p11-over-after/alex/league.png`); after: "Over 41.5 · Riley and Sam …" (`p11-archived-after`), now the winners cut and the
   place lost. On a two-way call "you 3rd" is noise: the X already says wrong, and third of three is wrong. Fix: on a yes/no or one-
   answer call, place only when there are 3+ distinct answers; winners as "Riley, Sam"; the spec's own line where it fits ("You were
   wrong · Jets won by 8"). Command: distill.
5. **[P2] "Settling" on a game final for days** (alex, over/tied/archived: "Who scores more in the 1st half? · Eagles · Settling"
   with a clock, under "13-21 FINAL"; Home sheet "Eagles at Jets · 0 of 4 right · 1 to go"). Grandma reads "1 to go" as a game
   left. Fix: once the game is final, an unsettled question says why ("Waiting on the half's score") and leaves "to go" counts;
   after a cutoff it voids. Command: harden.
6. **[P2] A finished week drops out of the launchers; held counts disagree.** Home's Games sheet (`p11-over-after/alex/games.png`)
   lists only Eagles at Jets: "Week 12 picks · Jordan won · you were 2nd" is gone though it's the week's news. Sam's sheet: "NFL · 2
   scores hidden · Show all" (games), his league row "7 results hidden · Show all", his page "7 scores hidden". casey's league tab
   (`p11-over-after/casey/league.png`) has no trace of the couch's week, only "A game" makers; spec gives a watcher "the same"
   line. Fix: an over week stays a row till the next week opens (yours: the result; held: "Week over · 7 results hidden · Show";
   casey: "Jordan won Week 12 picks", no Join); one count, the slate's, with "results" on every glance. Command: clarify.
7. **[P2] Archiving rewrites your record** (`p11-archived-after/alex/league.png`): "Your picks · 3 of 8 right this season · 2 of 7
   this week", where unarchived it was "8 of 16 · 7 of 15". Hiding a finished game from your list shouldn't change how you did.
   Fix: archived games keep counting in "Your picks"; archive is a list filter only. Command: harden.

### P3
8. **[P3] Archived leaves no trail.** The game leaves the Games tab with no "Archived (1)" link, and its page
   (`p11-archived/alex/page-S1.png`) looks live: no "Archived" tag, no Restore in view. Fix: a closing "1 archived ›" row; the page
   tags "Archived · read-only" by the plate. Command: clarify.
9. **[P3] The winner's peak is a grey sentence** (`p11-over/jordan/page-S1.png`): "5 right of 7 · Week 12 over" then "It's over:
   you won the week." The spec gives the win green. Fix: the plate says "You won Week 12 picks · 5 of 7 right" in the good colour;
   a tie gets the same, "Tied for 1st". Command: delight.
10. **[P3] Small words.** "Pick the likely winners · 1 game" beside 3 to go, and casey's "Join with the likely winners · 5 games"
    of 7, never say the rest stay to pick ("1 of your 3; 2 are toss-ups"); "· +1 for each right" opens line two with a separator
    (alex, riley plates); casey's league "Playing alone · 1" (he isn't); "Tap a team to pick it" to casey before he's joined; Home's
    "Scores · 1 due" while two sports moves are due; held Standings' four 48 px rows for four names (a face row would do); Sam's bell
    stacks three identical "…is over · Your pick's result is waiting" lines (one "3 results waiting" line).

## Personas
- **Grandma (Joanna), alex before the lock:** Home says "1 due"; the league tab shows ten picks done and she stops scrolling (2);
  if she opens the page it says "next locks Today 1:00 PM" and she rushes picks that lock Wednesday (1). Once over, she reads
  "You and Jordan tied for 1st" cleanly, but "1 to go" on a finished game worries her (5).
- **The data lover (Conor), one tap down:** gets exact standings, a race chart and right-pick counts; loses the pick or the winners
  on result rows (4), sees his season record shrink when he tidies (7), and finds three counts for one held week (6).
- **casey, watcher:** before, an honest "You're not playing · Join"; after, the couch's finished week vanishes from his tab (6).

## Questions to consider
1. Should a finished week stay on the launchers until the next week opens, or until you've seen its result?
2. Is "you 3rd" ever worth showing on a two-answer call, or is the tick enough there?

Questions skipped: this ran as the lane's check sub-agent; the questions go to the main session.
