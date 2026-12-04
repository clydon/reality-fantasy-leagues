# Make a game, polished: first-view requirements (PFD Mode 2)

Step 2 of docs/DESIGN-PROCESS.md, on [make-a-game-r20-spec.md](make-a-game-r20-spec.md). 2026-12-04.

## The problem

Someone watching a live game wants to start, answer or pick in a game with the couch during a break that may last 30 seconds,
glancing between the TV and the phone. What gets in the way: screens that need reading (unlabelled pictures, a hint about "slots"),
screens that don't answer at once (empty bands while loading, a result half a minute after the play), and controls in two places
or in an unexpected spot (a card twice, Start it mid-sheet, Change beside Done).

## The derivation, bottom-up

**Foundation: divided attention.** The constraint: the TV is the main task, so the phone gets short glances (about 1 to 3 s) with
the eyes going back to the screen in between, and each return costs a reorientation. The violation: the menu's first view needs a
two-line read before the squares make sense; the call square needs decoding; the setup scatters the question, the answers and the
rules over three blocks. **R1: each screen is read in one glance of under 2 s, and comes back the same after a look away.** Nothing
in the first view needs reading in order to act; the thing to tap is where the thumb already is; nothing moves under the thumb while
the eyes are on the TV.
*Citations:* Wickens (2002) for multiple-resource limits when vision is shared across two displays; Oulasvirta et al. (2005) for
mobile attention in 4 to 8 s bursts and the cost of reorientation.

**L1: preattentive (what's seen before it's read).** The constraint: shape, place and colour are taken in before words. The
violation: four glyphs with no words are shapes without meaning (a punt's arc and a swap read as decoration); bg-card on bg-card is
nothing at all, read as "broken", not as "loading"; Start it floating mid-sheet breaks the place where the eye expects a sheet's
action (the bottom). **R2: one accent (the chyron yellow) marks the one action of each screen, always at the sheet's bottom edge;
loading is a visible shape in the place the content will be; every picture of an answer carries its word.**
*Citations:* Treisman & Gelade (1980) for feature search before conjunction; Wolfe (1994, Guided Search) for position and colour
guiding the first fixation.

**L2: gestalt and the eye's order.** The constraint: the eye groups by proximity and likeness, and reads one group per glance. The
violation: the call card twice on one screen (strip and chat) makes two groups the same, so the eye has to ask which is real; a call's
setup that draws its answers as a dotted line of words, unlike the card they become, breaks the likeness between preview and result.
**R3: one group per job on screen: the card is drawn once (the strip), the chat shows a line of a different shape; the setup's
preview has the same shape as the card it makes. Eye order per screen: what it is (title or question) → the answers or squares → the
action.**
*Citations:* Wertheimer (1923) for proximity and similarity; Palmer (1992) for common region (a card's boundary as one object).

**L3: cognition (what has to be held in mind).** The constraint: working memory holds about four chunks, fewer under divided
attention. The violation: a pool's pick asks for a model (pick, then Lock in, then the toast says "change it", then Change
reopens), four states for one choice; a second tap that takes your answer back adds a hidden mode to a radio button; the menu's
hint explains a concept ("slot") the ▾ shows anyway. **R4: one state per choice that the screen shows: picked or not, and changed by
tapping another. No hidden modes (a tap on your own answer never undoes it), no concept words; at most four squares to compare in
the first view (For now's four).**
*Citations:* Cowan (2001) for about four chunks; Norman (1983) for mode errors in interfaces.

**L4: trust and decision (reward, regret, social).** The constraint: a game is fun when the result comes close to the moment, and
people avoid regret they can't undo. The violation: the result arrives up to 30 s after the room has seen the play, so the moment
is gone (the couch has moved on); Skip to live offers an Undo for something that can't be undone (a seen score), which betrays the
trust the spoiler setting promised. **R5: the result follows the play on screen within a few seconds; anything irreversible (a
seen score, a deleted call) asks in place first, and anything reversible has Undo in a place nothing covers.**
*Citations:* Kahneman & Tversky (1979) for loss weighted above gain (a spoiled game feels worse than a slower catch-up feels
good); Schultz (1998) for reward bound to the timing of the cue (dopamine responses fade as the delay grows).

## R1 to R5 (all must hold)

1. One glance (under 2 s) per screen; the thumb's action where the thumb is; nothing moves under it.
2. One yellow action per screen at the bottom edge; loading drawn where the content goes; every answer's picture has its word.
3. One group per job: the card once (the strip), the chat a different shape; the setup's preview shaped as the card it makes.
4. One visible state per choice; no hidden modes; no concept words; four squares to compare at first.
5. The result close to the play; the irreversible asks in place; the reversible has an uncovered Undo.

## The first views that satisfy them (at 390 × 844)

**The menu (For now).** In: the header (Make a game · ARI SF · Q2 2:58), the chips, **four whole squares** (two rows, each square
≤ 150 px tall: picture with its words, the name, the when ▾). Out: the hint above the grid; a fifth square cut by the fold (a
half square is a promise of more, so the third row may peek by about 24 px at most, never a whole fifth square crowding).
Eye order: the chips → the top-left square (For now's first, the call) → across. Glance: 1 s to "games I can make now".

**A call's setup.** In: the question as the card's title; the four answers as the card's buttons (2 × 2, same shape as the live
card, dimmed to show they're a preview); one line "Closes at the drive's first snap · settled when it ends"; Start it at the bottom
edge. Out: a separate "Everyone answers" label and its dotted list; the paragraph about the chat. Eye order: question → answers →
Start it. Glance: 1 s.

**Your call (after Start).** In: the same card, now live (answers tappable at once, no empty band), "Closes at …", the Undo toast
above the foot (never on the answers). Eye order: question → answers. After a tap: the chosen answer filled, "Back to the game".

**Your pick.** In: "To score a touchdown in the 2nd half · closes at the 2nd-half kickoff", the first six players (positions),
the foot: your pick's name, "changes until kickoff", Done. Out: "Nothing here says who's likelier…" as a full line (it becomes
the list's quiet caption, or goes where the numbers are missing only); Lock in; Change. Glance: 1 s to "tap a name".

**The live view with a call.** In: the strip's card (yellow outline while waiting on you), the chat's line "Jordan made a call:
Who scores next? · Answer ↑" (one line, no buttons). Out: the second card. When decided: the strip card's result, the chat line's
"Touchdown · You and Jordan right".

**Skip to live (the clock sheet).** In place: the tapped button becomes "Show the score now?" with **Skip** (the action) and
**Stay** (quiet), the other two buttons gone while it asks. Out: the toast's Undo.

## Existing proposals tested

| Proposal (spec / round 19) | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Labelled call glyphs | ✓ | ✓ | ✓ | ✓ | – | |
| The setup as the card's preview | ✓ | ✓ | ✓ | ✓ | – | |
| Foot pinned to the sheet's bottom | ✓ | ✓ | – | – | ✓ | Toasts then rise above it, uncovered |
| A tap is the pick (no Lock in) | ✓ | – | – | ✓ | ✓ | Swap's Undo stays |
| One card (strip), chat line | ✓ | – | ✓ | ✓ | – | The line must look unlike a card |
| Own answer tapped keeps it | – | – | – | ✓ | ✓ | |
| Refetch on a new play | – | – | – | – | ✓ | |
| Skip to live asks in place | ✓ | – | – | – | ✓ | |
| Round 19's Change link + Lock in | ✗ | ✗ | – | ✗ | ✓ | Four states for one choice |
| Round 19's take-back toast | – | – | – | ✗ | ✓ | A hidden mode, announced after |

## The gap

Nothing in the spec covers **the time between the play on screen and the result** (R5) for someone behind live: their card must not
show a result ahead of their clock (already true), and when they reach the play the result should appear then, not on the next
15 s read. The refetch-on-play rule covers it if it uses *their* moment's plays, not live's.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
