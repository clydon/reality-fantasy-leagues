# A game's settings, seen; and what to play tonight

2026-12-25, branch `game-board`. **The settings block and the wall picked at 10:55 AM, Start a game approved at 12:08 PM ("Yes build Start a game the way it was drawn").** Being built: the block on `game-settings`, the wall on `start-wall`. To tap through: https://claude.ai/artifact/8f4r5LCzKyw79e4MWrFrro. The lab: `src/new/dev/board-lab/`, `scripts/dev-test/board-lab.js` (check, shots, try), `board-try-walk.js`.

## What was asked

- On the page drawn as seven sentences (`replacements-spec.md`, 6:35 AM): "The sentences does not mesh well with the app, I've seen you suggest sentences with dropdowns in the sentence before and I don't want to see that ever again. What I see from you is very wordy, the
  graphics do not help the at-a-glance understanding. It needs much more thought. Consider the fact we might have to make dynamic setting components. Also more importantly consider all the game types and capabilities in a game."
- On the four rows inside a watch along (6:45 AM): "The what we are playing should resemble our game picker right? Because we can basically do anything the game does as long as it's locked to one episode/game. We want this picker to look good, modern and approachable for newcomers. Show me options."

## The settings page

**One block that is the game**, not a list about it. In the order somebody asks: what do I have, how do I win, when's it due, what makes this game itself (lives, a captain, traitors, a price), how long, what's worth points, and the rest. Then who's in it, then what it could still have.

- **A part is drawn as the thing.** Three of five play: three faces large, two small beside them. Three lives: three hearts. Head to head: two of you. The season: its line, with the next episode on it and whoever plays for it at the end. Points: the numbers.
- **One word where the drawing can't say which question it answers** (To win, Due). Nothing is explained in a line of text. No name is longer than three words, or four with the number in it.
- **Six controls and no more**, chosen by the kind of value: a count (minus and plus), a choice (each way as a picture), an amount (the numbers), on or off (a switch), when (a place on the season's line), what it's worth (its own page: Scoring). Every one of the catalogue's 95 controls is one of them, and has
  its short name in `levers.tsx` `SAY`.
- **It's never drawn for one game.** `cellsOf(spec)` reads the parts off the game's own spec; `leversOf` reads what can change, and to what, off `start-gallery`'s `changeStates`. So a kind nobody has made yet has a page. 48 games and times drawn, 340 parts opened and every step of every count taken in the walk.
- **What it could still have** (Extras) is on the page with how many, and only what the engine's own check takes for this game, couch and season.
- **Set for good:** no arrow, and under "Already set" in its sheet. A padlock is only ever "due".

### Read cold, once (a grandmother of 68 and a man who runs three leagues, from the pictures alone)

| Read as | Now |
|---|---|
| "Can share": send the photo to family. "One each": one player per person | Anyone's · Yours alone |
| Can't see how to add somebody | Everybody's faces and a plus in the page's head; Who's in before Extras |
| "+24 more", "+13 games": points, a spread | All 28 · 14 games |
| Who are the fox and the bear? The trophy is somewhere else | "To win" over it; whoever plays for it at the end stands by the trophy |
| "500 to bet": money | 500 chips, Most chips |
| A sheet's X: did it keep my 4? | Done |
| Grey is sitting, voted out, used and knocked out | Grey only with the red stroke. Whoever sits is small, in colour |
| Padlocks for "due" and "can't change" | Due only |
| Longest lasting +18: points for what? | A point a place |
| Bounties "I can't vote"; a bank; crossed arrows for a hat; prices that move | A target on a face · chips · a hat · $34 → $41 |

### Limits, scale and the other times it's opened (the user, 9:10 AM: "Making sure there are appropriate limits on controls where it matters. Things scale well. And the UI is generally polished.")

- **Every value somebody can reach is a game that works.** `reachOf` (start-gallery) puts a control to each value, fits it as a tap would, reads it back and asks the game's own check; what doesn't hold isn't offered. `scripts/dev-test/control-limits.js`: 401 games on couches of 1 to 100, casts of 6 to 24
  and 1 to 30 episodes, each question's own settings with them, 108,045 values, none refused (it was 25 controls with a value nothing works at, for five of you alone). A kind nobody's made yet is held by the same check.
- **And makes sense** (`senseFor`): sides of two or more, traitors always outnumbered, a finale not everybody's in, a race somebody could finish, a call made before the finale while there are episodes to make it in.
- **It says why only once it's stopped,** in a few words under the name: "14 for 5 of you", "5 of you", "3 left".
- **What one tap moves on another control is lit for a moment.** A way to play tapped where it already is changes nothing (it used to put how many play back to one less than the team).
- **An amount** has its few usual numbers and a pencil: your own, by steps that suit its size or typed, held between the least and the most.
- **Sizes drawn and looked at, 412 and 320:** 14 on a team, 10 each with nobody sitting, 8 picks, 12 long questions, 10,000 chips, six stages, five lives, baseball's 23 (each place once, with how many), 30 episodes, 162 games (one bar), 100 people (three faces and +97), a forty-letter name.
- **Before it starts** everything has its arrow. **While it's on**, a sheet says from when ("From Episode 8"), and what the draft settled is under "Already set". **Over:** no arrows, whoever won by the trophy. **Somebody else's:** no arrows, "Runs it" under them. **Frozen:** one row over the block with its switch.
  **Somebody wants in:** one row over the block, the page's one yellow. **Being fetched:** the block's own shape.
- **Saving:** on the screen at once, sent when the tapping stops; one "Saved" with Undo for the whole sheet once it's closed, never one a tap. Didn't save: the value goes back, and the sheet says so.

## Tonight's picker

Start a game's own groups, held to one night. **A**, the dial as it is. **B**, a wall of covers made of tonight's own players or cast; one opens on how it plays in three steps, how it's set (the same block as Settings) and one yellow button. **C**, one at a time. Mine is **B**: whoever's new chooses by looking. The
grandmother wanted C (one big picture, three steps, one button), which is what B opens on.

- **A cover is drawn from the game** (`covers.tsx`), at three sizes, on tonight's colours or the show's picture. Whatever's picked, use them in Start a game too, so the two are one picker.
- Opens on what anybody could answer (Touchdowns, "Who'll score?"; Who's going home), never on Draft.
- The number beside All is how many fit one night. Twelve are drawn for each so far.

## Start a game (the user, 12:08 PM: "Yes build Start a game the way it was drawn")

The wall and the settings block, one after the other: making a game and changing it are the same page (`start.tsx`).

- **The front:** how long it runs, drawn as the season's bars (All season, Just Episode 8; The season, This week, One game); the groups, with how many; the covers, the first one big, each with its name, a few words and how much of you it takes (Once, Weekly, 5 min). At the foot, always in reach: "Find or make your own", and the shuffle.
- **The one you tap:** its cover, its name with a pencil, three steps read off the game itself, the block, who's in, Extras, Advanced, and Start it pinned to the foot with when it starts. Its settings page afterwards is that block with what the picks settled under "Already set".
- **One name a kind on a show and a sport** ("It helps with parallel thinking"): Fantasy draft (turns, nobody shares), Pick a few (any three, sharing's fine, they add up), Fantasy league (all season, a lineup). Outlast isn't called fantasy: it pays for lasting.
- **Fantasy points, said** ("we need to make sure that's explicit"): over the numbers, with the scoring's name at the right. Football: Standard, Half PPR, PPR, Your own, opened as what "Each catch" is worth. A show: Default ("'Survivor's own' could be confusing"), No negatives, each one saved by name, Your own: the Scoring page's own sets.
- **No sight over a face:** "Get theirs out" is their person struck out, with whose it was, and +2.

## Advanced ("i like them compact as they are, but if you tap it could expand to a control")

One closed line at the foot (`advanced.tsx`): every other thing the engine can control, a compact row each, by the part it belongs to.

- A row opens its control under itself, one at a time; on or off is a switch on the row.
- Each lives there and nowhere else: the block has the main ones, Scoring has what each thing's worth and which count.
- What isn't as it came is white; the closed line says how many are changed; Reset to default at the foot once something is.
- What the picks settled is grey, with no arrow.
- Controls: a choice, a count, some of many, which episodes (numbers to tap), places by position, a day and time.
- In the lab the rows and their values are placeholders. The real list comes from the spec's own schema, with a test that fails when the engine gains a field nobody can reach.

## The parts that open on more than controls (`sheets.tsx`)

- **The questions:** each with what it's worth; a tap opens it one page down (Back beside its name), with its own controls and Take it out. Another question: a picture for each kind this season can settle.
- **The chips:** the amounts first, then the questions.
- **How you win:** every way this game could be won, each drawn, the settings of the one it's on under them.
- **Somebody's out** (a show's): Pick new, When short, At the merge, Out is out: only what this game takes. A sport's is its waivers.
- **How long:** the usual ends drawn on the season's own line, and the last episode by one.
- **Who's in:** how somebody new comes in, teams, a head start.
- **Take it out:** whatever was put in (a captain, traitors, bounties, a price), last and quiet.
- **One of many** (which of twenty moments a question counts): how it's set, and all of them under it once it's tapped.

## Building it, once it's picked

1. The page: `cellsOf` and the drawings into `src/lib/game/` and `src/new/manage/`; the lab's levers over today's writes (`settingsWrite` knows what can change once a game's on: that decides what's under "Already set"). One read in place of the seven there are now (`replacements-build.md`, slice 1's numbers).
2. The covers, then the wall in the watch along (one-room's step 4), then in Start a game.
3. A new control in the catalogue without a short name in `SAY`, or a change no part opens, fails a test.
