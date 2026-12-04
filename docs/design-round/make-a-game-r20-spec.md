# Make a game, polished: the page spec (BACKLOG 348 with 342)

Step 1 of docs/DESIGN-PROCESS.md (Intent: structure), 2026-12-04. Builds on [make-a-game-journey.md](make-a-game-journey.md) (the
menu of squares, slots with ▾, the setup as controls, Start with Undo) and round 19's walk (WALKTHROUGH.md round 19). Nothing in
the journey's decisions is reopened here; this round finishes what round 19 left plain.

## The job

**Make a game on the game you're watching in a few seconds, without missing the play, and play it without thinking about the app.**
The person is watching TV. Every second their eyes are on the phone is a second off the game. So the sheet's job is speed and
certainty: one look says what each game is, one tap opens it, one tap starts it, and every tap answers at once.

## The people and their moment (who judges each screen)

| Who | Moment | What they need from this round |
| --- | --- | --- |
| **Andrew** (drives by) | 2nd quarter, a timeout, wants a call before the snap | The call's square understood without reading; Start it under his thumb; the answers on screen the moment it's made |
| **Conor** (tinkers) | Halftime, sets up a pool on the 2nd half | The pick list there at once; a swap that's one tap; how many touchdowns a half he can expect |
| **Joanna** (forgets) | Joins from the strip mid-3rd, 20 minutes behind | One card to answer, not two; a tap that never takes her answer away; no spoiler from a mis-tap |
| **The couch** | Everyone, the moment the drive ends | The result as the play shows on screen, not half a minute after |

## Situations the round covers

1. The menu at a live moment (2nd quarter; halftime; 4th quarter): For now, then each chip.
2. A call's setup (the drive; who scores next) → Start it → your answer.
3. A pool's setup (touchdown, 2nd half) → Start it → your pick → a swap → closed at kickoff.
4. An over/under and a who-wins setup → Start it → your call.
5. The live view with a call open: the strip and the chat; then decided.
6. Behind live (Joanna's clock): the strip's card, Skip to live.
7. Slow network (1.2 s a call): every loading state.
8. Show calls (the show's Make a game, For now): its own-question square at 390.

Lenses: own pace (situation 6: results wait for your moment, as today); spoilers (Skip to live; a call's result never ahead of
your clock). Flavors: sports leads (the round's notes are sports'); the show's sheet shares the square and its fix.

## The drill tree and its verdicts

| Level | Questions people bring | Today | Verdict |
| --- | --- | --- | --- |
| **The menu** (For now + chips) | What can we play right now? Which one's quick? | Five 176 px squares, the fifth and sixth past the fold; a two-line hint about "slots" above them | **Restructure**: four squares in the first view (shorter squares, art and title in one band), the hint gone (the ▾ says it; a first-time line under the grid only); chips keep their counts |
| **The call square** | What's this one? | Four unlabelled glyphs (ball, goalposts, punt arc, swap) | **Repaint**: each glyph with its word under it ("TD", "FG", "Punt", "Turnover"): it is the four answers, so say them |
| **The show's own-question square** | (same) | Its Yes and No run past the edge | **Repaint**: art sized to the square |
| **A call's setup** | What will everyone see? When does it close? | A dark band with the question and glyphs, a list "Touchdown · Field goal · Punt · Turnover", two lines of rules; Start it floating mid-sheet, half the screen empty below | **Restructure**: the setup *is* a preview of the card everyone gets (the question and its answer buttons, drawn as the card), one line for when it closes and how it's decided; Start it pinned to the sheet's foot |
| **Any setup's foot** | Start | Rides up under short content (the sheet's body doesn't stretch); a toast then covers the setup's words | **Restructure** (shared): the foot sits at the bottom of a tall sheet; toasts sit above it, over empty space |
| **Your call** (after Start, a call / O/U / who wins) | Answer, then back to the game | An empty band while the question loads (bg-card on bg-card) | **Repaint**: the answers drawn at once (they're known before any read); a tap shows at once and saves behind |
| **Your pick** (after Start, a pool) | Pick, maybe swap, then back | An empty sheet until players load; Lock in, then the sheet stays with an underlined "Change" beside Done | **Restructure**: the list drawn from the players the sheet already has; **a tap is the pick** (filled count = in; a tap on another swaps it, with Undo); no Lock in, no Change; the foot says "Aiyuk · yours · changes until the 2nd-half kickoff" and Done |
| **The call card in the live view** | Answer it; how did it go? | Twice: the strip's card and again in the chat, both answerable | **Restructure**: one card to answer, the strip's. The chat keeps the call as a line in its history ("Jordan made a call: Who scores next?"), which brings the strip's card into view; once decided, the line says the result |
| **The card's own answer, tapped again** | Is mine in? | Takes it back (a toast with Undo since round 19) | **Restructure**: a call has nothing to lose by answering, so a tap on your own answer keeps it (it pulses: yours); change by tapping another; no take-back |
| **The card's result** | Did I get it? | Up to ~30 s after the play (the card asks every 15 s; the server's read keeps 15 s), on top of ESPN | **New behaviour**: the card asks again the moment the live view gets a new play while it's waiting, so the result follows the play on screen |
| **Skip to live** (behind live, the clock sheet) | Catch up to live | Live at once, a toast with Undo (but the score's already been seen) | **Restructure**: asked in place: the button becomes "Show the score now?" with Skip and Stay. An Undo can't unsee a score; the three buttons sit side by side, so Pause → Skip is an easy mis-tap |
| **Kept** | | | The chips (with counts), the slots with ▾ and the tap that opens the setup at that choice, the timeline for "when", Start's toast with Undo, the strip's game cards (round 19's 347), ⋯ › Delete on your own call (346): all tested in round 19 and doing their job |

## Content by rank, per screen

**The menu (For now).** 1. The four squares of the moment, each the answer you'll give, its name, and its ▾ slots (when, whose,
the line). 2. The chips (For now, Call it, Over/under, Players, The score) with counts. 3. Below the fold: the rest of For now's
squares, then "Change anything with a ▾" once, quiet. Header: Make a game, the matchup and your moment ("Q2 2:58").

**A call's setup.** 1. The card as everyone will see it: the question, its answer buttons (not tappable here). 2. One line: "Closes
at the drive's first snap · settled when the drive ends". 3. Start it, at the foot. Back to the menu keeps the menu's chip.

**A pool's setup.** As today (what counts, how many, when on the timeline), the sentence summary above Start it at the foot. The
hint "About 2.4 touchdowns in the 2nd half" stays in the summary.

**Your call.** 1. The question and its answers, tappable at once. 2. "Closes at …". 3. Once answered: "Back to the game".

**Your pick.** 1. The players (the stat's positions first, as today), a tap to pick. 2. The foot: who you've picked, when it closes,
Done.

**The live view.** The strip's card (answerable, with its tally, ⋯ for its maker); the chat's line (the call made, then its result).
The "Calls tonight" tally stays where it is.

## Paths and returns

- Game button → menu → square (or a slot) → setup → Start it → your call/pick → Back to the game / Done → the live view, the strip
  showing the new card first. Back from the setup → the menu with the chip kept. Escape or a tap outside → closes, nothing made.
- Start it's Undo (10 s) → the setup, as it was. After 10 s: ⋯ on the card › Delete (346).
- The chat's call line → the strip's card in view (the chat panel lowered if it's covering it).
- The strip's game card → the game's page; Back → the live view (347).

## What's left out, and why

- No confirmation before Start it: Undo covers it, and the moment matters more than a question.
- No "lock" for a pool pick: a pick changes until it closes anyway, so a separate lock is a step that only hides that.
- No answering in the chat: one control per thing (say each thing once); the chat is the record.
- The show's sheet: only its square's overflow (its design was round 18's).
- Who scores next settling from the stand-in recording (round 19's note): the fixture, not the app.

## Interaction rules (the human guards, kept)

- A second tap within a beat does nothing more (ref guards stay); every tap shows its result at once, reverted only on failure.
- Every one-tap action without a question has an Undo the screen doesn't cover (Start it; a swap). The rest ask in place (Delete,
  Skip to live).
- No loading state is an empty band: what's known is drawn, what isn't is a visible skeleton (bg-secondary on the sheet).
