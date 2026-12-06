# How everyone gets their castaways, as one control: the check

Step 4 of docs/DESIGN-PROCESS.md, 2026-12-06. One reviewer ran Impeccable's critique and PFD's evaluation once each, on the first
build's renders at 390 (four games on the setup screen, and Describe's stock-market answer). Then one batch of fixes and one
confirming run: `scripts/dev-test/check-draft-control.js` (Outlast, Fantasy league, Out of a hat, Auction draft: all pass, with
the team given back) and `scripts/dev-test/check-describe-choice.js` (all four answers: all pass; and folded, two answers: all
pass), with no words over words in any frame.

## Scores, first build

- **Impeccable:** 27/40 (Acceptable). The detector found one advisory (17 px, off DESIGN.md's ramp; round 1's sentence size).
- **PFD:** 64/100 (L0 74 · L1 70 · L2 62 · L3 55 · L4 54). R1 to R5 each partly met (R3 and R5 close).

## Findings, ranked, and what the batch did

1. **[P1] A stock market's money had no control** (this round caused it: Describe's old budget question gave way to the draft's,
   whose control showed money only for bids). Fixed:
   - A priced game's money is under the group whenever the catalog offers it, named for the game ("Everyone buys with",
     "Everyone bids with"), and in the sentence ("· 100 to buy with").
   - Picking your own reads as buying on a market ("Each of you buys yours at its price") and as the cap on a salary cap.
   - A salary cap keeps "The cap" on its own square.
2. **[P1] Sharing lost its words where it differed** (a cost or an opening took its line), and the one-person and two-person
   marks moved with each title. Fixed:
   - Every row says its sharing in words, always; the marks are gone (both reviews put words first).
   - Where the page knows the cast and the couch, each row adds what the way does to the team ("Up to 3 each", "Your 5 becomes
     3, 2 playing", "Teams can go past 3"), in foreground when it costs. The arithmetic is said once over the group ("13
     castaways still in for 4 of you").
   - Rows keep the same lines in every state, so a tap never moves one.
3. **[P2] Trying wasn't safe past one Undo** (coming back kept the cut; the arrows applied costs as they passed). Fixed:
   - A way that allows it gives the team back, said on it before the tap ("Gives back your 5, 2 playing"), and the memory lasts
     through Undo while the team stays cut.
   - The arrows move between ways (quiet ones too, so their reason is heard); Space or Enter chooses.
4. **[P2] Two changes happened out of view.** Fixed:
   - The hat's "Nobody shares" says its cost under the segment before the tap.
   - Bids on a salary cap say "bidding replaces the cap's prices".
5. **[P2] A quiet way's reason was half an engine sentence, dimmed below AA.** Fixed:
   - Reasons in our words where they're structural ("A stock market sets the prices, so there's nothing to bid on"; the cast
     for the couch), else our check's sentence whole, never cut.
   - Only the title and the ask dim; the reason keeps full muted contrast.
6. **[P2] Words that disagreed.** Fixed:
   - The heading is "How everyone gets their castaways", muted, as Describe asks it.
   - "Everyone bids with" for the auction's budget, and "If bids leave a team short".
   - The missed pick says where a clock is set (the draft room).
   - Picking your own says what differs ("Picked alone, revealed together").
   - Each detail is named for its way.
7. **[P3] Details matched round 1:** their labels are 15 px, as "How many count". The budget's chips are still separate boxes
   (ControlView's chips: the app-wide Connected Group sweep, BACKLOG 408).
8. **[P3] Label and value** read as two headings: the heading is muted 14 px.
9. **[P3] Accessibility:** on Describe the group is named by the question asked; the arrows reach quiet ways.

## Decided in the batch (the review's choices, each inside the question its skill owns)

- **The sharing mark:** words only (both reviews).
- **Coming back after a cut:** the team is given back, said before the tap (PFD's R4 and R5: trying is safe).
- **The toast for "Everyone picks their own":** "Made it shared: …", the approved button's words for the same act (R5).
- **Open or folded on Describe:** the user's. Both reviews raised it, and the user asked to see both (2026-12-05).
  - **The user picked the mix (2026-12-06: "Lets do mix then").** The tall controls (the team, the draft) fold to their sentence
    with Change (open-fold.tsx); a small question's control stays open.
  - Measured: the stock-market answer's game starts 743 px in, not 1,687; the betting pool's small questions stay one tap away.

## Left open

- The toast's Undo is 28 px and lasts 5 seconds (toast.tsx, the app's): "trying is safe" leans on it.
- A game's name doesn't follow its way ("Out of a hat" heads the screen when everyone picks their own): the sheet's and the
  catalog's.
- The Your team row says the team, not the draft.
- The budget's chips (BACKLOG 408), and 13 and 17 px off the ramp: design-system calls.
- The pool, for its round (BACKLOG 413).
