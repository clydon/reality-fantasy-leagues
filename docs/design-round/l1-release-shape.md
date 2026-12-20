# The redesign's two release checks: Impeccable (shape), 2026-12-20

Lane 1 of the game-type plan, part 2. Two interaction fixes inside Prime Time (DESIGN.md), Operate mode, phone first at 390. The user's
words (2026-12-19, relayed): "when I complete a pending game action from the tonight screen, I complete my picks, save, and then land on
the game page ... if I'm left on the game page I may accidentally tap the reveal next episode button" and "after I press reveal, sure the
text changes to 'revealing...' But there should be animation and probably blocking other buttons from being tapped ... once we are done
loading it immediately goes to the reveal cards without a gap". The session loop has no way to ask, so these are decided from the brief
(the user's to overturn on the renders).

## 1. The moves run (src/new/show/moves-run.tsx)

- **What starts one:** any due move tapped from the show's screens: the strip (its whole plate), a card's yellow chip, a due row of the
  moves list. It never opens the game page or the list: the tapped move's own sheet rises (the lineup, the pick, the questions, or the
  replacement's claim), then each other due move in the list's order (soonest first). A move that is a page of its own (a draft room,
  Call it's card) isn't in a run: its tap does what it did.
- **The run bar** (under the sheet's title, above everything it holds): one 36 px line. Left, the beat dots as the reveal draws them
  (22 by 3 px each, done and current in the ink, the rest Night Raised), then "1 of 3" in `type-num` 13, then "Next: Pool Party" in
  13 px muted, cut at its end. Right, "Skip" in 13 px 700, a 44 px target, while there's a next. At the last: "3 of 3 · last one". No
  sentence explains it: the dots and "Next" say it's a run.
- **Saving** says "Saved · next: Pool Party" (the toast, with its tick), the sheet goes down and, after 360 ms, the next one rises. The
  last save says "All set for Ep 6" and the strip under it settles (its yellow drains, the tick, as built). Saved with something still
  due (a step skipped): "Saved · 1 still to do".
- **A way out at every step:** the sheet's X, a swipe down, a tap on the scrim or the phone's Back ends the run where it is, on the
  screen it started from. A lineup closed that way still keeps what was changed (it saves on close, as built) and still ends the run.
- **Between sheets** (the 360 ms gap): an invisible layer over the page takes every tap, so nothing under the thumb (Reveal, Watch along)
  can be hit mid-run. Reduced motion: no slide, the next sheet at once (a 120 ms gap, still blocked).
- **No Reveal in the run:** the run's sheets hold moves only; the strip's own-pace answers no longer push the game page (`?to=move`),
  and a game of questions' move opens its sheet over the screen you're on.

## 2. Reveal's wait (reveal-ask.tsx RevealAsk and WatchedSheet; pace-plate.tsx usePaceReveal; reveal.tsx Broadcast)

- **The pressed button moves:** "Revealing…" stays its word, and a light band (the button's ink lightened 14%, 40% of its width) sweeps
  across it left to right, 1.1 s a pass on the house ease-out, `transform` only, for as long as the wait lasts. Reduced motion: no
  sweep; the word alone.
- **Everything else is blocked and looks it:** Not yet disabled at 40%; the sheet's X disabled at 30%; a scrim tap, a swipe down and
  Back do nothing while it waits. The page under the sheet stays under its scrim. The screen stays on (keep-awake.ts).
- **No gap:** the ask stays up, moving, until the reveal has drawn its first card over it; then the ask goes under it. The write's own
  answer draws the first card (own pace: the catch-up's reveals; airing: the reveal's answer fetched behind the ask and handed to the
  screen), and the reads catch up behind the cards.
- **A failure, in place:** under the line, in `text-live` 14 px 600, what went wrong in plain words ("Didn't reveal: the server
  didn't answer"), the Yes button back to "Try again", everything unlocked. The two failures with their own way (no results yet: the
  results ask; a team to pick first: Show me) keep it.
