# Episodes round: the shape (Impeccable)

2026-12-21, step 3 of the round, on [episodes-intent.md](episodes-intent.md) and [episodes-first-view.md](episodes-first-view.md). An Operate
surface inside the committed world (DESIGN.md, Prime Time), so nothing here chooses a look; it says how the record is composed.
Nobody could be asked mid-session, so what's assumed is marked, and the user's review is the confirmation.

## The brief

- **Who and when:** someone on the sofa the morning after, who knows Dina won too; or someone on a Sunday checking why Riley is ahead.
- **Success:** they see it's wrong, tap it, tap the right face, see who it moves, send it. Three taps and a button.
- **The one thing here no other app has:** the fix shows what it would do before it's sent, and "I'm not sure" is a real answer.
- **Focal moment:** the outcome. The old face, an arrow, the new face, and the players it moves. Everything else on the tab is quiet
  so that this can be the bright thing.

## The page

| Part | How it's drawn | Rule it follows |
| --- | --- | --- |
| Bar | the show's compact bar, as every tab but Tonight | |
| Strip | Tonight's `SeasonStrip`, untouched; the ringed box is the episode below it | one app: the same boxes, faces and dates |
| Episode line | EPISODE 6 as a section head on the ground; its title and "Wed Oct 28 · Final" in the small line; **Add** at the right, an outline button with a plus | no yellow at rest: there's nothing you must do here |
| This episode / The season | the page's tab strip (the `chosen` lift) | in B |
| Section head | the show's word for that part of the night, small group label | never a caps section head inside a panel |
| Moment row | 60 px; faces 44 px (up to three overlapped, a tribe as its colour chip), who in bold, what under it, your points at the right in the number italic | face, words, number, always |
| Smaller moments | anything three or more people did that isn't the part's result (sat out, voted with the majority) folds to one row: "5 sat out · 9 voted with the majority" | R1 |
| A gap | "No reward winner recorded" with Add beside it, muted, no dashes | R4 |
| Status | a tag on the row, cut on the slant: **Being checked** quiet, **Fixed** green, **Kept** quiet. The words beside it carry the news | never yellow, never a tick, never red |
| Thin evidence | "1 source" at the end of the second line, only when it's one | say it only when it matters |

**A** swaps the rows: a person's 48 px photo with their tribe's edge, their name, their night in the show's words, their points; yours first under
"Your team", then the rest by points. The person opens in place to moment rows, 48 px each.

**C** is the season grid: a 104 px sticky column of faces and names, 38 px cells, episode numbers as the head, opening on your last episode.
One hue, deeper as the points rise (the app's green, since points gained are its green); zero is a dot, a loss is the number in muted ink
(red is for leaving); the episode someone left has the red foot; after it, nothing. **A cell with your white rule is one you started
them in.** Chips over it swap points for one kind of moment, and the cells mark where it happened.

## The opened moment

A sheet, one height through its steps so nothing jumps.

1. **The moment**: the row again, larger (56 px faces). Its name is the sheet's title.
2. **Who says so**: "Entertainment Weekly, TVLine and 3 more". Tap: each page by name, as links.
3. **What it was worth**: a line a game: the game's name, then faces and numbers, you first.
4. **Four choices**, one connected 2 × 2 group with hairlines: *Wrong person*, *Wrong moment*, *Someone else too*, *It didn't happen*. An
   icon and the words, each 64 px.
5. **Get a second opinion**: a full-width quiet row under the group, with a gap above it.
6. For whoever runs a game: *Overrule it in Lineup League*, a text link last (the house ruling that exists today).

**Picking:** tribes first as chips, then everyone still in as faces four across, first names under. One tap goes on. No "Next".

**The outcome:** old face, arrow, new face on the ground of the sheet, 72 px, the old one greyed; the moment's name between; then "If it checks out"
and a line a game with each player's number. **Send it to be checked**, the screen's one yellow. Back keeps the choice.

**The second opinion:** two full-width choices in one group. *Look it up again* · "Can change the result". *Ask someone* · "Just their answer", the
couch's faces in it; a face that hasn't seen the episode is dimmed with "on Ep 11". Answered, each stands under the moment as its own line: the
bot's with the pages, a person's as their face and words.

## States and ranges

- One moment of 1 to 11 people; an episode of 9 (Ep 12) to 38 moments (Ep 7); a cast of 6 to 24; 1 to 5 games; 13 episodes, up to 30.
- Being checked, taken back, fixed, kept, asked, answered, early results, nothing recorded, past your mark, a watcher, solo.
- Loading: the strip and rows hold their heights as plain blocks; no number or status shows until it's known.

## Motion

One authored moment: the outcome. The new face slides in from the right as the old one drains to grey (280 ms, the house ease-out),
then the numbers rise. Rows don't animate in; a status tag settles in once, when it's news. Reduced motion: a fade.

## Not doing

No chat, no comment thread, no vote counts, no percentages, no badge a row, no wizard steps numbered 1 2 3, no yellow on the page at rest.

## Assumed, for the user to correct

- **"Final" on the episode line is enough** to say results are settled; the noon rule isn't explained on screen.
- **Everyone sees who sent a fix** ("Riley says it was Devin"). It's a couch of friends; an unsigned claim is worth less.
- **A watcher can fix and add**, the same as a player.

## After the check (2026-12-21)

**The story:** https://claude.ai/artifact/W65XipSPZ4LthrwNZWH9Vb (private). **Recommended: B, with C as its second view.** The check ran once
([critique](episodes-critique.md) 26/40, [PFD](episodes-pfd-eval.md) 69/100, [cold read](episodes-cold-read.md)), then one batch of
fixes and one confirming look. The scores are from before the batch.

**What the batch changed from the shape above:**
- Everyone who left is one part at the top ("Who left"; a finale's is "How it ended", its winner leading), greyed, with a red Out.
- The same moment is one row for everyone in it, everywhere. What four or more did, how the vote fell, and what's worth nothing most weeks
  fold into a part's quiet line. An empty part goes after the ones with something in them.
- A bright number is what the moment paid you, and the bright ones add up to your total over them. A muted one is its worth to
  whoever had them. The white rule for yours is only in the grid.
- The points are a table: a column a person, you first, a row a game, then "No places change" or whose place does.
- Words: It was something else (was Wrong moment), Wrong tribe / Another tribe too, Check it again, Change it only in Lineup League,
  Kept · It was Jelly, Won the 2nd Immunity. "Final" isn't said; "Early results" is.
- "Check it again" gives one of the three states. Only a person gives an opinion, and "Fix it" carries on from a no.

**The same mistake twice** (the user's Ep 8 correction, the lead case). When what it really was is already down for that person, only the
wrong moment goes ("Played a Shot in the Dark · stays"), and anyone else in the row with the same two moments that night is offered once,
before sending, in one tap ("Cristian too? · The same two moments that night"). Never added by itself. The rule reads the record only, so
it works for any show. **This correction is the build's acceptance test**, on a copy of production first.

**The tab's name:** keep Episodes, second in the bar (a fresh reader shown only the bar: immunity in Ep 6 → Episodes, sure; Kilby's season →
Castaways, sure; a wrong result → Chat, guessing, then Episodes). Its icon should be a list, not a calendar. Tonight's boxes open the same page.
An idea for later: a line in Chat that says a result is wrong offers "Fix it in Episode 8".

**For the build:**
- The lab is `src/new/dev/episodes-lab/` at `/show/<season>/episodes-lab?d=A|B|C`, dev only. `moments.ts` (results into moments and parts) is
  the piece worth moving. `read.ts` prices a fix with the real scoring on a copy of each points game; the build should price it as
  `community-results.ts tryResults` does (every game, who went home too, on the real tables, rolled back).
- New: a route that takes a fix as what comes out and what goes in (today's POST /disputes takes a reason and a note), its states and history
  on the result, asking a person, and the bot's look at one moment. Not mocked as real anywhere.
- Not drawn: the foot's calls, Prediction Sheet, bingo and waivers (unchanged parts), "Changes to this episode" opened, the overrule's own
  screen, sending with no signal, two people fixing one moment at once.
- Run it: `node scripts/dev-test/episodes-lab-world.js up --stage=complete|after|traitors|below-deck`, the server on its clock
  (tonight-lab-world.js's header), `episodes-lab-shots.js --set=pair|views|cases|across|other`, then `story-episodes.py`.

**Noticed, left alone:** on Sam's strip two of the couch's faces are the same fox (Tonight's strip; faces should be one each on a couch).
Cristian is also down for "Played an idol or advantage that cancelled votes" (+2) in Ep 8, which may be the same mistake (told the main session).
