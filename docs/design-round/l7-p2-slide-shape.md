# The reveal's game slide for the team games: the brief (lane 7 part 2, impeccable shape)

Inputs: l7-p2-slide-intent.md (the words), l7-p2-slide-pfd.md (R1-R5). No answer round (the session loop): the assumptions are marked.

- **Job and audience.** Experience mode inside the reveal (full screen, Night, tap to advance). Grandma reads the night and her place
  in one glance (~3 s); the data lover stays on the slide to read why. Same slide, three weights.
- **Outcome.** The head is the night's most consequential fact in the bell's words; the body is the standing in the game's own unit;
  below, the person's own decisions (starters, bench, who shared them); below that, everyone (the ladder), with the cut drawn.
- **Scope.** `GameSlide` for a lineup, best ball, a whole team, head to head, Knockouts, couch teams, a race, weeks won, worth and a
  game in stages; the pools, the games of questions, co-op and the winner's slides stay as they are. The bell keeps its layout; it
  reads its words from the same `night`.

## Layout, top to bottom (the slide's column, 16 px gutters as today)

1. **Kicker** as today (`type-kicker`, the game's square).
2. **Head** `Big` as today (`type-caption`, `text-headline`, italic, balance). Live Red for "went home" and "were cut" only.
3. **Body** `type-body`, muted, 8 px under the head. Never more than two facts.
4. **Claim** (waivers owe a replacement), 6 px under the body, `type-body` in the foreground (not yellow, not a button; the tap
   advances): "Replace Carter by Wed 8:00 PM". The time formatted on the phone from the window's close.
5. **Yours**, 20 px under, rows of 48 px, 10 px apart, no card (the slide is the ground; no white blocks):
   - face 40 px (rounded 3 px), greyscale if they went home tonight;
   - name: the full name, `type-row`, wrapping to two lines before it's ever cut;
   - the why under it, `type-small`, muted: for items first then against, each as "Label +3", joined " · "; a night of none says
     "No points"; best ball's starters that didn't count say "Not counted" (assumed: best ball shows its whole team as rows, counted
     first);
   - right: who else started them as 18 px couch avatars overlapping by 6 px (their colours), then the points in `type-num`
     `text-num-row`, full ink when above zero, muted at zero;
   - at most five rows; a lineup or team of six or more keeps today's faces strip (rows would push the ladder off the slide).
6. **Bench**, one row in the same anatomy at 55% opacity, after a 1 px hairline: the best bench scorer; its small line is the bell's
   "Starting Ori would've passed Jordan" when that's true, else "On your bench". Lineups only; never couch teams.
7. **The ladder** as today, 20 px under; its numbers in the game's unit: worth "$180", weeks won the episodes won, a race the points.
   - Couch teams: a row a team (the team's name or its members' first names joined by "and", the members as 18 px avatars, the team's
     points), yours lifted. No row a person.
   - Knockouts: a 1 px Live Red rule under the last safe seat when a cut is due after the next episode, its caption at the right end
     above the rule, `text-badge` caps in Live Red: "CUT AFTER EP 6". Assumed: drawn only from the cut's own rule (KnockoutLogic's
     cuts' `every`/`episode` and `out`), never guessed.

## States

- Mid: as above. Final (the finale next): the same slide; the body's second fact may be "Finale next" where the gap is nothing to say.
- A night of no points for anyone: "Nobody's scored yet", no ladder (as today).
- Someone with no team (a watcher): the slide doesn't show (as today).

## Motion

Unchanged: the ladder reorders after 600 ms. The rows of yours fade in with the slide (no stagger: the slide is three seconds).

## Constraints

- One yellow a screen: the reveal has none; the claim line is ink, not yellow.
- Full names never cut: a starter's name wraps; the why wraps to two lines at most, then the rest goes (its items in order).
- Reduced motion: the ladder's end state.
