# Start a game, audited against Make a game (2026-11-30)

The user, 2026-11-30: "Can we do an audit of the create game. I love the design we ended up on for watch along games. I feel the game
wizard would benefit greatly from a similar style (also users would be able to design more intuitively because it's the same in both
areas). Use similar design philosophy as we've been doing."

The yardstick is Make a game's own (docs/design-round/make-a-game-journey.md, R1 to R5 and Rounds 3 and 4): only the decisions a
person already has in mind, each with a default; a menu of squares, each drawn as the answer you'll give; what can change sits in a
slot with a ▾; the setup is controls, not a sentence, with the game's one summary line over Start; choices open in place; two taps to
a started game. Frames: real renders at 390 on the dev server (scripts/dev-test/story-start-gallery.js, Survivor 51 on
gallery-fixture's couch) in `.ui-atlas/stories/wizard-audit/before/`; Make a game's from the walkthrough's make-main.

## What we measured

| | Start a game today | Make a game |
|---|---|---|
| Levels before Start | a step wizard ("Step 1 of 3"): gallery, setup, and each rule its own screen with Done | one sheet, two levels: the menu, the setup |
| The first view | "Choose a game", a search, a ready-made plate, a folded Community row, category chips, then a category heading and big cards | chips, one line ("Each square is a starting point"), a grid of squares |
| How a game is shown | a name and a sentence; faces on the fantasy card; an icon on most | drawn as the answer you'll give (the two teams, "12.5 ▾", a player and a ball) |
| The setup's length at 390 | about 2,550 px (Outlast), 2,675 (a prediction sheet) | one screen (844) |
| The setup's parts | How long (a timeline and four option cards), Where it starts, Together or own pace, then The rules: three goal rows and nine rule rows, each opening its own screen | What counts (icon tiles), How many (a stepper), How you pick (two cards), When (the timeline) |
| The game's sentence | at the top, under the name; the footer says the lock and who's behind | one summary line right over Start, changing as you choose |
| A question to answer | a numbered list, and "Add a question: pick its kind" as twelve text tiles | each square drawn as its answer (OR, 12.5 ▾, ? – ?) |

## Findings (worst first)

1. **The setup is a long form, not a set of controls.** Twelve rule rows sit under the length and pace choices, each a label in tiny
   caps over its value, each opening a screen of its own (How does someone win?, What everyone answers). You can't see the game change
   as you choose, and you scroll 3 screens to reach Start. Make a game puts four controls and the result on one screen. (Make's R1, R4)
2. **Choices open on screens over the sheet.** A rule's row opens a full screen with its own Done; Make opens a choice in place, the
   sentence above Start changing at once. Every extra level costs the "where was I" and the Back. (R4)
3. **A step wizard's frame.** "Step 1 of 3" and its progress bar promise a sequence the screens don't keep (steps 2's sub-screens
   are still "Step 2 of 3"); the 2026-11-27 research already rejected the step wizard for the first-pick-makes-the-game pattern.
4. **The gallery's games are described, not drawn.** A name and a sentence, an icon on most; only the fantasy card shows its people.
   Make's squares show the answer itself, so a game is recognised before it's read. (Rounds 3 and 4)
5. **What can change isn't marked.** On a game's card nothing says "3 castaways" or "Episode 11" can change; you find out inside.
   Make's slots with a ▾ say it on the menu. (Round 4)
6. **The game's own sentence isn't where you decide.** It sits under the title at the top; the footer over Start speaks of the lock and
   who's behind. Make's summary line over Start is the game as you've set it.
7. **The first view is crowded with ways in.** A search, a ready-made plate, Community and saved (folded), then category chips, then
   a heading: four starts before the first game card. Make's: chips and the grid.
8. **Questions are a list and text tiles.** Adding one is "pick its kind" from twelve words; Make's question squares are drawn as the
   answer, with its line and window in slots.
9. **Words.** "Also called draft and watch, survivor draft", "20 previews left this week", "Change them by goal, or one at a time",
   caps labels over values: more to read before the choice than Make's labels (What counts, Players each, How you pick, When).

**What Start a game does well and keeps:** the season timeline under How long (it is Make's When, for episodes); the icon cards on How
does someone win? (Make's What counts tiles, already); faces on the fantasy card; the couch's pace said plainly (riley 9 behind);
ready-mades and saved games one tap from Start; the heart; Try it.

## Why it can't be a copy

A season game has far more dials than a one-game game: how long (an episode to a season, phases), together or own pace, who plays,
draft or pick, team size, how you win (points, head to head, knockouts...), scoring (the show's moments), twists, bets, the details.
Make a game has four. So the same parts, not the same screen: the setup shows the three or four decisions a person has in mind for
that game (as Make's controls), and the rest stays one tap away, opening in place.

## The direction this suggests (for a design round, not built)

- **One sheet, two levels, the same parts as Make a game.** The menu: chips (For tonight · The season · Picks · Fantasy · Predictions ·
  Bingo & trivia · Saved), "Each square is a starting point", squares drawn as the answer (faces for a draft, a face and a ✓ for a
  pool, ? for a question), slots with ▾ ("Ep 11 ▾", "3 each ▾", "Most points ▾"). No step counter.
- **The setup as controls on one screen:** How long as the season's timeline (Make's When), the game's own two or three dials as tiles
  and steppers (team size, how you win, what counts), How you pick as Make's two cards (in private · in turns), Together · at your own
  pace as two cards; the game's sentence over Start, changing as you choose; Start.
- **The rest folded in place:** "More rules" (twists, bets, the details, scoring) opening under the setup, never a screen over it.
- **One component set for both** (the squares, the slot ▾, the stepper, the two-card choice, the timeline, the summary line), so
  making a game reads the same in the live view and on a show. Sports' Start a game already feels like a show's; it would follow.

## Questions for the user

1. **Scope:** the show's Start a game and the sports one together (recommended: one component set), or shows first?
2. **The menu:** one grid with chips for everything, ready-mades and saved games as squares among them (recommended), or keep the
   gallery's sections?
3. **Deep rules:** folded in place under the setup (recommended), or a "More rules" sheet?

Next, once answered: the design round (Intent's page spec, PFD's first view, Impeccable's mock at 390 on real seasons), a story, the
user's look, then the build.
