# The game card's call: states and paths

The card's top line (time or clock, channel, line, chevron) always opens the game's sheet. Before kickoff, each team row is one
button: a tap calls that side. Nothing else inside a row is tappable then, so a tap never does two things.

## States

| State | Top line | Each row's slot | A tap on a row | A mis-tap costs, and its undo |
|---|---|---|---|---|
| Before kickoff, no calls | `Sun 1:00 PM · FOX · PHI -3.5`, then `Tap a side to call it` (muted) | an empty ring | calls that side; the first call on the couch starts its one-game Pick'em | the same tap takes it back; the game goes with it (BACKLOG 279) |
| Before kickoff, others called | the time, line and channel | the callers' small faces (up to 3, then `+n`) and their count; an empty ring | calls that side and joins the game | the same tap takes it back; you leave the game |
| Before kickoff, you called | the time; for 4 s after a first call `Your call · the couch sees it` | your row: a lighter plate, a filled ring, your face first | your side: takes it back. The other side: switches | nothing lost: switch or take back until kickoff |
| Kickoff to final | `LIVE · Q3 6:41`, the down | the score; your side keeps a small filled dot | opens the game's sheet (the same as the top line) | none: a tap only opens the sheet |
| Final | `Final` | the score, the winner bold; your dot becomes ✓ or ✗ | opens the game's sheet | none |
| Scores hidden, begun | `Started 1:00 PM` and the eye | an eye in the slot; your dot stays (a call isn't a result) | opens the sheet, which hides too | none |
| Time not set | `Wed · TBD · NBC` | as before kickoff | calls, as before kickoff; calls lock when it starts | as before kickoff |
| Postponed | `Postponed` | `—` | opens the sheet | none: its calls stay until it's played |
| Solo (no couch) | as above | your ring only: no faces, no counts | your own call | the same tap takes it back |

## Paths a person takes

1. **A call.** Tap a row: the ring fills, your face slides into the slot, the count rolls up. The first time, the top line says
   `Your call · the couch sees it` for 4 seconds, then shows the time again. The page doesn't move.
2. **A mis-tap.** Tap the same row again: the ring empties, your face slides out, the count rolls down. The top line says
   `Call taken back` for 2 seconds.
3. **A change of mind.** Tap the other row: the filled ring moves across, your face moves to the other slot, and the top line says
   `Switched to the Cowboys` for 2 seconds.
4. **Too late.** A tap that reaches the server after kickoff is turned down. The ring returns to how it was, and the top line says
   `Calls closed at kickoff`.
5. **No connection.** The ring returns to how it was, and a quiet toast says `Your call didn't go through. Try again.`

## Copy

- Hint (no calls yet): `Tap a side to call it`
- First call: `Your call · the couch sees it`
- Solo first call: `Your call · saved`
- Take-back: `Call taken back`
- Switch: `Switched to the {Team}`
- Locked: `Calls closed at kickoff`
- Failed: `Your call didn't go through. Try again.`
- A row's label for screen readers: `Call the Eagles. 2 on the couch called them.` Once called: `Your call: the Eagles. Tap to take it back.`

## Interaction

- Each row is a button with `aria-pressed` (yours), at least 44 px tall. Before kickoff there's no other control inside it.
- The change shows on the tap. The server's answer confirms it or puts it back (paths 4 and 5).
- The ring fills over 180 ms by scale; your face slides in over 220 ms; the count rolls over 200 ms. Transform and opacity only.
  Under reduced motion, each changes at once.
- The card keeps its height in every state: the slot, the ring and the top line hold their space, empty or full.

## Open questions

- A row before kickoff carries two sets of faces: the team's fans (nameplates, on the left) and the side's callers (small faces,
  in the slot). Is that one too many on a page of 3 to 12 cards? Busy test at 390 on game day.
