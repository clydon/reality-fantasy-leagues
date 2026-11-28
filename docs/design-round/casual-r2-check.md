# Round 2, the live view: the check

One check on the mock (`.impeccable/mocks/casual-r2/`): Impeccable's design review and PFD's evaluation, independently; one batch
of fixes; one confirming look. Reports (local): `.ui-atlas/stories/casual-r2/check/critique-a.md`, `pfd-evaluate.md`.

## Scores before the fixes

| Read | Today (Tonight's "Seen Ep 4?", Watch along's start) | The live view |
| --- | --- | --- |
| PFD evaluate, /100 | 50 | 70 |
| Impeccable design review, Nielsen /40 | about 14 | 24 |

The glance test on the live frame: "I'm 2nd, Jordan leads, Dina won Reward, I can score Immunity."

## Fixed in the one batch

| Finding | Fix |
| --- | --- |
| **A spoiler leak (P0):** a friend's second Immunity answer moved the standings with no line in the feed; Picks counted results still covered or in dispute (Kristin's +2.5 gave away Dina's immunity) | **A number moves only from a result you can see uncovered and settled.** The standings, Picks and a segment's ✓ read one visible set; the second winner is its own line ("Dina won too"); a result in "Which is right?" counts for nobody until it's chosen |
| "3 results ahead of you" told someone behind how much happens | "Riley and Jordan are further along. What they add arrives as you reach it": no count |
| "Join them" moved your clock silently to your friends' | "Start at 7:40, with Riley and Jordan": an explicit start |
| The win was flat: a 14px ▲, no tick, the tile flying from between buttons | A chyron over the board for a beat ("Immunity · Savu win · +2 · you're 1st"), a big ▲1 beside your place, points counting up from what they were, the tile flying from where it sat in the picker; climbs only |
| No undo; Hide unclear | Your fresh line lit with **Undo**; a friend's line has a ⋯ (Not right · Hide from me) |
| "Two tribes win? Tap both" broke the one-tap landing | One tap lands; "+ Another tribe won too" on the landed line |
| Tribal Council's picker not drawn | Drawn: "Who's out?" and "Got votes, survived", with only the tribe that went (Toka), from the rulebook (the segment the immunity winners skip) |
| The start sheet asked four things; faces without names | One decision: the picks that lock (with names), Streaming as one line with Change, Start |
| The other games buried in a footer link | One line under the board ("Survival Pool · Danny · Tribal to come", "Outlast · 2 of 2 in"); the end leads with the night's best result ("Danny survived") |
| "Which is right?" leaned to the friend's answer | Two equal buttons, each naming its castaway |
| Dashed meant two things | Dashed is the draft only (the board, a dashed left rule on tonight's lines); the "further along" note is solid |
| Render bugs: the ✓ on a scored moment, the cover cut off, the end's big number over its words, the chart label | Fixed |

**The confirming look** caught three of the batch's own: the flying tile stuck over the dock in the end-state still, the ✓
still touching "CHALLENGE", and the end's labels wrapping. Fixed.

## Open

- **Tribe tiles as full colour fills** in the picker go against DESIGN.md's tags-not-fills rule. They're large targets for a
  glance-and-tap moment; a choice for the user.
- **To build right:** the Reactions badge counts only reactions up to your clock; "Which is right?" fires only when the friend's
  tap is at or before your clock (as drawn: Jordan at 39:50, you at 40:00).
- Not drawn: a failed tap (offline), and Reactions and Bingo tabs (today's watch-along content, unchanged).

## Setting your place: the check

Reports (local): `.ui-atlas/stories/casual-r2/check/sync-pfd.md`, `sync-critique.md`. Before the fixes: PFD 68/100, Impeccable's
design review 28/40.

| Finding | Fix |
| --- | --- |
| The landing hid what it promised: the 2 covered results sat under Score it, no pins on the bar | What's waiting leads, under "Synced · 2 covered, waiting · Show"; hollow pins on the bar; the all-level table folds to one line |
| The hint's solid yellow 12:47 outshone the real input, and read as a time the app had found | A yellow ring with white text, counting with the playhead for two passes then resting; 0:00 lifted to 42% white |
| Re-sync had no visible way in | The header clock is a chip with an adjust mark; "tap it to fix" after a sync |
| Typing into a running, pre-filled time was ambiguous (2 would make 3:04:2) | Held while the sheet is open, shown selected, "Type to replace it"; the first key replaces |
| Two titles, two time systems | One title, "Where are you in Episode 6?"; the header names only episode time |
| ±10 s were 36 px pills beside the digits | A 48 px row above Sync |
| Bad times | Carry past 59; past the end disables Sync with why (spec) |
| No way for a player that shows only time left | "Only time left on yours?" |
| Earlier digits jumped instead of sliding (the film) | The number slides left as each digit rises in |
| The landing's clock blurred in | It rolls up from the old time to the new |

The confirming look caught a class clash (the hint's ring took another component's size), a wrapped caption and a header label
that wrapped. Fixed.
