# Make a game, polished: shape (Impeccable)

Step 3 of docs/DESIGN-PROCESS.md, on the spec and the first-view requirements (make-a-game-r20-spec.md, -first-view.md). Mode:
**Operate** (a task done between plays). The committed world: Lower Third on Night (DESIGN.md): Archivo caption caps, the one
chyron yellow for the screen's action, bone on night panels, the card as the unit. Refinement, not redesign: nothing new in the
palette or type; the craft goes into making each answer read as itself.

## Decisions

1. **The sheet's foot stays at the bottom** (shared `Sheet`): a tall sheet's body takes the space, so Start it and Your pick's Done
   sit at the thumb on every setup however short. Toasts already rise above a `data-toast-floor` foot, so they land on empty sheet.
2. **For now holds four squares** (the again square counts as one of them). Squares lose their 176 px floor for 152 px: the
   picture row stays 60 px, the name, then the when ▾. The hint above the grid goes; one quiet line under it ("Change anything
   with a ▾") says it to anyone who looks. The chips' own views keep up to 12, scrolling.
3. **The drive call's picture says its answers**: a 2×2 of glyph over word (TD, FG, Punt, Turnover), 11 px caption caps under 20 px
   glyphs, the same glyphs as today. "Who scores next" keeps its two marks with "or" (the answers are the teams and Nobody).
4. **A call's setup is the card it makes**: the same card anatomy as the live view's (`CallFace`: a bg-secondary card, the question
   in 20 px caption, the answers in the card's 2-up or 3-up grid with the same marks), shown as a preview (answers at rest, not
   tappable), then one muted line for when it closes and how it's settled. No "Everyone answers" label, no paragraph.
5. **Your call draws its answers at once** from what the menu already knows; a tap before the question's read is kept and sent when
   it arrives. Most-of answers (a list of faces) show four skeleton rows in bg-secondary while they come.
6. **Your pick is one control**: the list (from the players the sheet already holds: no empty band), a tap picks, and a full pick is
   in at once (locked on the server). A tap on another swaps it (Undo in the toast). The foot: the pick's name in caption caps,
   "Yours · changes until the 2nd-half kickoff", and Done. No Lock in, no Change.
7. **The card's own answer tapped again stays** and gives a short nudge (a 160 ms scale to 0.97 and back): yours. No take-back.
8. **The chat's call is a line**, the shape of the chat's own lines (stamp, then text): the maker's face, "made a call", the
   question in bold, and on the right what's yours to do or how it went (Answer ↑ in the chyron line while it's waiting on you; your
   answer; the result with ✓/✕). A tap brings the strip's card into view; without one there (an old call) it opens the card in place.
9. **The result follows the play**: a card waiting on its result asks again whenever the view's plays (at your moment) grow, then
   at 4 s and 12 s after, to cover the server's 15 s read.
10. **Skip to live asks in place when the score's hidden**: the row of three becomes "Show the score now?" with Skip (bone outline,
    bold) and Stay. With nothing hidden it stays one tap with its Undo.
11. **The show's own-question square**: its Yes/No art sized to fit the square.

## States

Loading: drawn (answers) or skeleton in bg-secondary. Error: a quiet toast, the tap reverted. Slow: Start it says Starting…; a pick
shows at once and saves behind. Closed: the pick's foot says Picks closed; the card its result.
