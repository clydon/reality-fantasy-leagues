# Admin, Round 1: the check (step 4)

> **Status (2026-11-22): Round 1's one check, and the one batch of fixes it led to.** Run once on the mock's frames
> (`.ui-atlas/stories/admin-r1/after/`, from `.impeccable/mocks/admin-r1/`) and the five injected frames over the real app
> (`desk-r1-*`), against today's admin (`before/desk-r0-*`), per [DESIGN-PROCESS.md](../DESIGN-PROCESS.md). Built on
> [admin-r1-spec.md](admin-r1-spec.md), [admin-r1-first-view.md](admin-r1-first-view.md) and [admin-r1-shape.md](admin-r1-shape.md).

## How it ran

Three isolated reviewers, none seeing another's output or this session's conclusions:
- **Perception-First Design `evaluate`** (Mode 1, corpus loaded: the tier-2 template, rubric, constraints, psychology reference,
  heuristics, 17 learnings). No framework profile matched (custom CSS on Lower Third's tokens). Its HTML fix rebuild was skipped
  (findings only); its insight log has its entry.
- **Impeccable `critique`**, Assessment A (design review) and Assessment B (the detector, CLI and in-browser on all 30 frames, run
  twice with identical results). Its snapshot under `.impeccable/critique/` wasn't written, and **Questions skipped:** the round's
  open choices go to the user in the screenshot story (DESIGN-PROCESS.md), not as questions from the check (5 priority issues).

## The scores

| | PFD (0–100) | Impeccable (Nielsen) |
| --- | --- | --- |
| **Today's admin** | **48** (L0 54 · L1 52 · L2 56 · L3 36 · L4 40) | 17 / 40 (Round 0's check) |
| **Round 1, as checked** | **73** (L0 80 · L1 72 · L2 74 · L3 62 · L4 74) | **28 / 40**, Good (low end) |

PFD's overall = (L0 × 1.5 + L1 + L2 + L3 + L4) / 5.5; no caps applied. PFD on R1–R5: R1 met with small gaps, R2–R4 partly, R5 met.

## Findings, ranked, and what the batch did

1. **Back ran under the ADMIN mark** on seven deep pages (season-setup, season-live, game-archived, person, couch, couch-owner,
   library). [Both; P1 / major, L1] **Fixed:** the header has two shapes. Admin home: the mark and ADMIN on the left, Close on the
   right. Every deeper page: Back with its whole label on the left; the clapperboard alone (it goes home) and Close on the right.
   The stripes stay on every top edge, so the mark's place doesn't move.
2. **The home's count wasn't the whole list.** The Research bot page showed a yellow chore and a held catch-up, and the library a
   rulebook to review, none counted on the home. [Both; P1 / major, L3] **Fixed:** one list. The home says "6 things need you",
   five rows then All 6; the bot's chore and the rulebook are on it; on that night no catch-up is held (the release is shown as
   another day's sheet).
3. **An unwatched split couldn't be handled without spoiling,** and its hidden state looked like loading (skeleton bars, greyed
   Use this at 4.1:1). [Both; P1 / minor; detector low-contrast] **Fixed:** the hidden split reads "1 result split" (not how
   someone left), each box says "Answer hidden", there's no disabled button, and **Ask the bot again** works without showing
   names. Its results collapse to one line ("12 results in 3 games") instead of groups that hint at the plot.
4. **Each answer showed a run's name, not its evidence,** and "Who went home: QUIT" read as an answer to the wrong question.
   [PFD, major, L4] **Fixed:** "Quick check · 9:40 PM" and "Full results · 10:45 PM", each with one quoted line of what it said.
5. **The borrowed Manage this game spoke as its owner** ("You run this game" under a bar saying alex runs it; the maker's Back
   beside Done; a You tag on alex), and the signed-in bar said jordan over the fixture's own account. [Both; P2 / major, L3]
   **Fixed in the injected frames:** the maker's line reads as admin's, its Back and the You tag are hidden, and the bar names the
   account the render is signed in as. Building it means Manage this game needs an admin mode (open list).
6. **Gold warning text read as a second yellow** (couches, season-live, the bot page, home-down). [Both; P2 / minor, L2]
   **Fixed:** no gold in admin; a warning is bone at weight 600.
7. **Words drifted** (Show them / Show names; Approve both / Approve all 2 waiting; problem / report; two "Game previews" on Site
   settings; "Preview as a player" offering a Commissioner; engine words "1 look", "bot clock", "the row left Needs you").
   [Both; minor, L2] **Fixed:** Show names, Approve both, report, Previews this month; the tool is **Preview the app**; the bot's
   timer; "Off your list".
8. **The bot down said what broke, not what to do meanwhile;** no frame showed the bot page down. [Both; P2] **Fixed:** the plate
   says "paste an answer meanwhile", and a new frame (bot-down) shows the page: each machine's state, what's waiting, Try it now
   and Paste an answer.
9. **The proof line didn't look tappable.** [PFD, minor] **Fixed:** "See runs" with a chevron.
10. **A season being set up listed its doors twice** (What's left and Setup). [Both; minor, L0] **Fixed:** while it's set up,
    What's left is the list; Bingo joins it as optional.
11. **Settle again hid names for Episodes 4 and 7,** which the owner has watched. [PFD] **Fixed:** names follow the owner's
    marks: shown for 4 and 7, hidden only for what they haven't watched.
12. **The detector's real findings:** type sizes off DESIGN.md's scale; sheet titles skipping a heading level and sheets not
    marked as dialogs; a box inside each sheet. **Fixed:** sizes moved to DESIGN.md's steps (34 and 40 are the title card's own
    steps; the 19 px monospace join code is a deliberate exception), sheet titles are h2 in a dialog, and the inner box is gone.
13. **Smaller fixes:** filter chips cut off and unreachable (now they wrap); bar exits, row actions and chips under 44 px (44,
    44, 40 dense); the Delete row's cue three ways (now: what it removes on a second line, Hold on the right); Change history's
    one-tap Undo of a result (now Undo…, which shows its reach); the catch-up release didn't say whether it can be undone; the
    hold's edge crossing its "4"; two pushes 56 minutes apart under "at most one an hour"; the Traitors' run times; the game's
    settings not matching the real game's (now its real rows); orphaned line breaks; a roadmap note in the report page; times
    in two styles (logs now say the time in their line); identical glyphs on every season (seasons get their number, couches
    their initial); a "See runs" tap; a search with no results (new frame).

## Where the reviewers disagreed

- **Explainer lines under actions.** PFD: an expert owner reads them once, then they're noise; cut the narration. Impeccable: the
  one-line consequences are right-sized help. Settled inside PFD's question (how much at once), without overriding Impeccable on
  the look: lines that say a **consequence** (who's told, what it reaches, whether it can be undone) stay; page subtitles and
  sentences that only **describe** go.
- **The header.** Impeccable: the whole Back label, the mark shrinking to its icon. PFD: cap Back at 40 % or shorten it. The
  icon-only mark on deep pages leaves room for the whole label, so neither cap nor ellipsis is needed.

## Detector findings judged false positives

- `repeating-stripes-gradient` on 10 frames: the clapper band, deliberate; it isn't in DESIGN.md yet (it would be added once the
  user approves the mark).
- The lock screen's sizes, corners, wallpaper colours and "SF Pro Text": an imitation of iOS for the push frame.
- The 2 px corner (DESIGN.md's badges use it) and a shadow's rgba.

## Not fixed (in the story's open list)

- The toast covers the page's title while it shows; it's transient, as DESIGN.md's toasts are.
- A busy night (ten or more waiting) and a 30-episode season aren't drawn; the home's five rows and All N, and the season's four
  episode rows, are the designs for both.
- Hold-only confirmations need a keyboard and screen-reader path in the build (the app's hold sheet has one to reuse).
- "Since you last looked": This week's last-night row says what changed after final; a line of its own isn't drawn.
