# "Did you want this, or that?" on Describe: the check

Step 4 of docs/DESIGN-PROCESS.md, 2026-12-05, once each on the first build's renders at 390: Impeccable's critique (two isolated
reviewers, A the design review and B the detector) and PFD's evaluation. Then one batch of fixes and one confirming run of
`scripts/dev-test/check-describe-choice.js` (61 checks, all pass: real answers from the ChatGPT runs, on the real screen).

## Scores, first build

- **Impeccable:** 25/40 (Acceptable). The detector found no warnings in the new code: 8 advisory type-ramp notes, each a size the
  gallery's own parts already use; contrast passes AA in both themes.
- **PFD:** 68/100 (L0 76 · L1 74 · L2 62 · L3 58 · L4 64). R1 partly, R2 yes for a choice and no for not built yet, R3 partly,
  R4 partly, R5 mostly.

## Findings, ranked, and what the batch did

1. **[P1] An option promised a game it wouldn't start.** Auction draft's line said "time your bids", but this season's page fits
   it to a blind shared draft (13 castaways left for 4 of you). Both reviews ranked it first.
   - Fixed: a game whose fit takes away its point is shown dashed with why ("Needs more castaways still in to bid on: 13 left for
     4 of you"), never chosen; a tap on it says why. The check now fails any auction offered without its bidding.
   - Each row's line is now the gallery's own line (accurate, and parallel across rows), not the AI's. The closest keeps their
     words, as "You said …".
2. **[P1] The chosen game's rules broke R1 and pushed Start off the first view.** Betting pool's rules ran about 90 words.
   - Fixed: the rules sit in one card under the rows: the engine's summary line, then the rules without the "A Weekly Lineup
     for …:" opener, three lines at most.
   - Start and Open it to change more sit at the sheet's foot and stay on screen (Start's bottom at 762 of 844 in every case).
3. **[P1] A tap moved the rows**, so a quick second tap landed on the next game (the opened rules collapsed above it).
   - Fixed: rows never change size. Checked: no row moves on a tap, and a double tap picks the tapped game and nothing else.
4. **[P2] Screen readers:** the answer arrived silently, each radio's name was a paragraph, and a Coming game couldn't be reached.
   - Fixed: focus moves to the answer when it lands (the sure answer's too). Each radio is named by its game and described by its
     line. The arrows reach every game and choose the ones that play.
5. **[P2] Not built yet left the choice's grammar:** "Closest by tapping", nothing preset, no Start, and "Nothing in your words
   plays yet" read as their fault.
   - Fixed: the closest that play now (the AI's, else the nearest on the gallery) appear as the same choice, the first chosen,
     with Start naming it.
6. **Minor, fixed:**
   - The heading credits their words ("Your words fit three games"), with the question as the group's label.
   - Unchosen rows show an empty ring.
   - Their words show in full, up to three lines.
   - The toast when the answer lands elsewhere says "Your words fit a few games: pick yours" for a choice, not "Your game is ready".

## Left open

- **The engine's own words:** Betting pool's summary says "4 questions" where its sentence says three questions and a ticket, and
  the sentence names one call twice. These come from describeSpec, not this screen: BACKLOG 406.
- **The gallery's own Auction draft square** on the same page still plays as a blind draft under its name: BACKLOG 405.
- **The AI's lines for the other games aren't shown** (the gallery's are). They come back once the small ask writes them as what you
  do and our check can hold them to the game built (D3's next version).
- The advisory 12, 14, 20 and 21 px sizes are off DESIGN.md's ramp across the whole app: a design-system call, not this screen's.
- The sheet's title still says "Describe your game" on an answer.
- Rendered on Night only this round, not Studio.
- **For the user (the reviews' questions):**
  - A mark on each row to compare at a glance (effort, how many calls an episode).
  - Try it, a pretend episode, straight from the choice.

## Round 3's check (2026-12-05)

One reviewer ran Impeccable's critique and PFD's evaluation once each on round 3's first build: 24/40 and 60/100. No White Blocks
held in every render; Connected Group held in the answer, not yet on the setup screen's other lists. Fixed in one batch (confirmed:
65 of 65 checks, no words over words):
- **The questions screen** (BACKLOG 407): a question's problem only when the game as a whole fails, never in the engine's field
  names; a bank game's questions read "staked from your bank", not "0 points"; Remove names its question.
- **The sure answer** names its game before its questions ("Predictions · All season · 1 question") and says that another answer
  asks our AI again, using one of today's asks.
- **The choice's first view:** the header reads "From your words"; the game's title card is compact under an answer (no kicker,
  the name at most 34 px), so how it plays starts above the Start bar; their words two lines at most.
- The games group's edge is the input edge (it barely read as a panel); the Coming tag is the gallery's own; the question is an h3;
  the wait is a live region.

Left open: the setup screen's other lists as connected groups (BACKLOG 408); row lines built from each game's settings so similar
games read differently; whether the sure answer's AI questions become plain settings (no new ask); light mode not rendered.
