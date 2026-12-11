# Round e3o: the shape (Impeccable, in the committed world)

Operate mode: an app screen a player glances at. UX direction A ("Lower Third"): one chyron yellow a screen, no white blocks (the
seat's own standings row excepted: the user, 2026-12-11), connected groups, the type steps as DESIGN.md names them. Everything below
reuses a component the page already draws; nothing new is styled.

## The game page's call card (`game-page/model.ts` strip: `kind: "answers"`)

- **Due:** tag `Your call` (tone `chy`, the screen's one yellow), title `Who wins?`, line `+3 · until you start watching` (own pace) /
  `+3 · locks Fri 9:00 PM` (together). One lock, said once.
- **Made:** tag `Set` (tone `quiet`), title `Your call: Joe`, line `+3 if he wins · change until you start watching`.
- **Must not:** say `Your answer` for an unmade call; carry a clock at own pace; repeat the worth in two places.

## The header line's chase (`glance.ts` goal)

- **Reachable:** unchanged, `12 pts to catch Drive-by` (body text).
- **Not reachable, the call still open:** `can't catch Drive-by · the call is your last 3 pts`.
- **Not reachable, nothing left:** `can't catch Drive-by`.
- **A refill still to come:** the chase as today (a refilled team can come back): never `can't catch` before the window runs.
- **Must not:** be yellow anywhere it appears (the Games tab's race card takes the muted foreground for it); offer a number a seat's
  reach can't close.

## The quiet line before the call opens (under Outlast's team card)

- `The finale call · Who wins? · +3 · opens once you've seen Ep 12` in the card's small line style (`text-[13.5px]`, muted), no
  border, no yellow. Together and behind: `… · see Ep 12 before the finale airs Fri 9:00 PM`.
- **Must not:** become a card or a button (there's nothing to do yet); show once the call is open (the call card says it then).

## The race (`OutlastStandings`, `OutlastChip`, `OutlastNight`, `TeamEntry`)

- **The winner:** the chip keeps full colour, its caption `Won` in `text-good` bold (the reveal's `Won` tag's colour); first on its
  team. Row line `Aubry won it all`. Night line `Aubry won it all, on Fan's team`. Scores: `Aubry won it all` over a full-colour face.
  My team: leads the team, `Won it all · 22 pts`, never under Went home.
- **Must not:** grey the winner, call them `out` or `went home`, or use the live (red) colour.

## The call sheet's faces (`answer-controls.tsx` FaceButton)

- Under each finalist's name, a second line naming their team: `Drive-by's`, `Yours`, `Free` (12px muted; `Yours` in foreground). The
  existing stat line stays third.
- **Must not:** colour the faces by owner (owner colours are people's, not castaways'), or hide the stat a sweat reads.

## Tonight's strip and Your moves (`strip.tsx`, `moves-list.tsx`)

- One call: the strip's title is the call, `Who wins? · +3`, its line the lock (`until you start watching`). Two or more questions
  keep `Fill in your sheet`.
- Your moves' row: `Who wins? · +3` with the game's name under it; made, `Joe to win`.
- **Must not:** use `sheet` for one call; say `Answered` without the name.

## Final's season picks (`league-moments.tsx` SeasonPicks)

- Right: `You called it: Aubry · +3`. Wrong: `You said Joe · finished 2nd · Aubry won`. None: `No call · Aubry won`.
- **Must not:** say `out Ep 13` of a finalist.

## The finale's reveal, the Outlast beat (`episode-view.ts` part line)

- A line under the faces for the call: `Your call: Joe · finished 2nd · +0` / `You called it: Aubry · +3` / `No call`.
- **Must not:** replace the team's finish as the beat's title.

## Start a game's `Refill at the merge` (the change row)

- A change row beside Replacements (the existing row component, the swap icon), name `Refill at the merge`, line `Everyone who's out is
  replaced at the merge, plus one optional swap`; off by default. The game page's tag reads `Refill at the merge`, not `Waivers`.
- **Must not:** turn on by default (the user's pick); show on a show with no later stage.
