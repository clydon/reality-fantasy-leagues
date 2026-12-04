# The show's watch along, split like the sports one; folding cards for both: the page spec

Step 1 of docs/DESIGN-PROCESS.md (Intent: journey and organize), 2026-12-04. The user: "I like the design of the sports watch along.
The split, the chat at the bottom split, the scoring at the top, the chat bar always present. Reddit. Now I want us to audit the show's
version of the watch along and get the layout similar … we need reddit thread comments … more importantly we need to design
collapsible cards and calls so we can save space at times. The collapsible will be needed for both show and game watch alongs."
Their answers the same day: reactions go (text chat and the GIF picker carry it); folding is smart with manual override; Score it's
place is mocked three ways for them to choose. Bingo is left out of the watch along (they're thinking of turning it off).

## The audit (today, at 390, the test Survivor episode)

| | The show's watch along | The sports watch along |
| --- | --- | --- |
| Top | Episode, Live, the clock, an ad-break button; the progress bar with results' pins | The scorebug, the clock's line, the timeline, the sport's strip (the field) |
| Cards | Stacked full size: an open call ~210 px, the Couch Cup lineup card ~620 px: the first view is cards only | A swiped strip, one card in view |
| The feed | Tonight's results, below the cards (off screen) | Every play (or Just the scores) |
| Chat | None on screen: the Reactions sheet behind a bubble; the couch's last message and one Reddit comment as single lines | A pane under a draggable seam (60/40): the couch and Reddit together, at your moment |
| The bar | The bubble, the game button, Score it (yellow, "next: Reward") | Filters, the message box, the game button, send |
| Calls | A card in the scroll | A card in the strip; a line in the chat (round 20) |
| Reddit | Built (the show's subreddit, its episode thread, held to your place), shown one line at a time | In the chat with the couch's, filtered by sub |

## The structure (both views, one frame)

```
┌ header: close · what's on (episode / score) · your clock · its one control (pause, ad break / the clock sheet)
│ the progress bar (results' pins; the game's timeline)
│ [sports: the sport's strip]
│ THE CARDS: what's waiting on you, open; everything else folded to one line each
│ THE FEED: tonight's results (show) / every play (sports)
├ ═══ the seam (60/40 by default, draggable, as sports)
│ THE CHAT: the couch's messages, Reddit's thread, a call's line, a result's divider, GIFs; all at your moment
└ THE BAR: [filters] [the message box, GIF in it] [the game button] (+ Score it, variant A)
```

**What goes:** the floating reactions, the Reactions sheet (the room), the single Reddit line and the couch's last-message line at the
thumb (the chat pane shows them), Bingo's door. **What stays:** the landed result's plate with Undo (it rises above the bar), Score it,
the game button, the together bars ("Riley paused", "here"), the clock sheet.

## Folding: one part, both views

| A card's state | It shows | Why |
| --- | --- | --- |
| **Waiting on you** (a call open you haven't answered; a pick due) | Open | It's the moment's |
| **Just changed** (a result moved your standing; a call decided) | Open, the change marked, for 8 s in view, then folds | You see what happened without a tap |
| **Anything else** (answered, locked, settled, seen) | Folded: one line, 52 px | Space for the feed and the chat |
| **You opened it** | Open until you fold it (kept for the night) | Manual override |
| **You folded it** | Folded, even when it changes (its line says the change) | Manual override |

One card opens itself at a time (the newest change); any other change says itself on its folded line ("Now 1st", "+3"), so the top
half never jumps twice for one moment.

A folded line: the card's mark (the game's colour or the call's icon), its name, one fact (your answer, your place, "2 of 4 still
in"), its state on the right (Open 1:57 / Locked / ✓ / your number), a chevron. A tap opens it in place (the lines below move down; the
chat doesn't move). An open card's header carries a fold chevron. Several folded lines stack (no swiping for folded cards); open cards
keep today's anatomy.

## Score it, three placements (the user chooses from the mock)

- **A. In the bar:** a yellow Score it pill where the filters were; the filters move to a small control at the chat pane's top edge.
- **B. Docked above the seam:** a full-width yellow "Score it · next: Reward" at the bottom of the top pane.
- **C. In the header:** a yellow Score it beside the clock; the ad-break button moves into the clock's sheet.

## Paths and returns

The seam drags (as sports). A folded line → open in place → fold. The chat's call line → the card opens in the top pane and scrolls
into view (round 20's rule, now with folding). Score it → its sheet (unchanged). The game button → Make a game (unchanged). GIF → the
GIF picker → sent to the chat.

## Left out, and why

- Bingo in the watch along (the user's doubts about it; its own door stays wherever else it lives until they decide).
- Reactions (replaced by text and GIFs, the user's call).
- A different look for the show's chat than the sports one (one chat, one bar: learned once).
