# A week's Pick'em: the picks and a game's matchup

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-12-06. The user, after the one-sheet round (BACKLOG
422): "This needs to be approachable and intuitive for casual users. We also want informed picks, so that might mean matchups have
some expandable stats; their record, past games, anyone hurt, etc." Walk before: [WALKTHROUGH.md](../WALKTHROUGH.md) round 21a
(`walkthrough.js --world=pickem`).

## The people and their moments

- **Joanna (forgets; not a football fan).** Sunday 11:40, a reminder: "Make your picks before 1 PM." She wants it done in one sitting,
  with no lost work. She'll take the favorites for most games.
- **The picture-first partner.** Won't read. Needs the teams' marks and one plain cue for who's expected to win.
- **Andrew (drives by).** Thursday 7:50 PM, the Thursday game about to start. He picks that one from This week and leaves. The rest
  he does Sunday, or never.
- **Conor (tinkers).** Saturday. He wants each team's record, the last few games, who's hurt and the line before he picks, and he
  doesn't want to leave the page to find them.

Situations that change it: game day (some games started and locked), mid-week (all open), Hide sports scores on (records and results
are scores), no line out yet for a game, a game postponed, a phone put away and picked up later, a weak connection.

## What the walk found (round 21a), and what answers it

| Found | Answered by |
|---|---|
| The hub's Make your picks opens This week; the picks are a second Make your picks away | The move opens the picks, landing on the games (`?to=move`) |
| The picks start at the screen's foot, under the page's head, Your season and the Your answer plate | Landing on the move puts the week's head ("2 of 7 picked") at the top |
| Picks tapped and not saved are gone after Back | **A pick saves on the tap**, as a card's does. No Save button for the week's picks |
| Tapping a team's name picks it; nothing anywhere says a team's record, last games or who's hurt | **Matchup**, a quiet toggle on each game's time line, opens the matchup in place |
| The game's sheet has no records, form or injuries | The same matchup read (a server route), drawn in the form now; the sheet can take it next |
| The hub's Finish your picks doesn't say how many are left | Its line says `2 to go` |

PFD's requirements (R1 to R5) are in the session's notes. In short: the games and the count lead the first view; a pick saves where
it's tapped and nothing moves above it; a row is who, when, favored and records; Matchup is its own target, apart from the two
sides; favorites in a tap, depth when asked, held scores stay held.

**Familiar apps first.** ESPN's Pigskin Pick'em, Yahoo's Pro Football Pick'em and CBS's Pick'em all draw a week as a list of
matchups: two logos, each team's record, the spread, a tap on a team to pick it, saved as you go. Each puts the matchup's detail
(records, recent form, injuries, the line) one tap away on its own link per game ("Preview", "Matchup"), never on the team's name.
We follow that: a pick is the team, and the matchup is its own control.

## States (a game's row)

| State | Time line | The two sides | Matchup | A mis-tap costs, and its undo |
|---|---|---|---|---|
| To pick | `1:00 PM · CBS` · `Matchup ⌄` | mark, name, record (`8-3`, when scores show), `Favored by 3.5` under the favorite, an empty ring each | opens under the row | a pick: the same tap takes it back (saved both ways) |
| Picked | the same | the picked side the grey lift, its ring filled | the same | the same tap takes it back; the other side switches |
| A toss-up (even line) | `1:00 PM · NBC · Toss-up` | no Favored line | the same | as To pick |
| No line yet | `1:00 PM · NBC` | no Favored line | its line says `No line yet` | as To pick |
| Scores hidden | as above | no records | records and results held: `Show records` | none: Show records only shows |
| Started, picked | `Started · your pick holds` | disabled, the pick shown | still opens | none: locked |
| Started, not picked | `Started · no pick` | disabled | still opens | none |
| Postponed | `Postponed` | disabled | hidden | none |
| Matchup open | `Matchup ⌃` | unchanged | the matchup under the row; the page grows below, never above | a tap on Matchup again closes it |
| Matchup loading | `Matchup ⌃` | unchanged | a held-height shimmer the matchup's height | none |
| Matchup failed | `Matchup ⌃` | unchanged | `Couldn't load the matchup · Try again` | none |

## Paths a person takes

1. **The main path (Joanna).** The hub's plate, `Make your picks`, opens the picks with the week's head at the top: `0 of 7 picked ·
   next locks 1:00 PM` and Go with the favorites. She taps Go with the favorites: five rings fill one after another, the count
   rolls to 5, and a toast says `Picked the favorite in 5 games · 2 left to you`, with Undo. They're saved. She taps a side in each
   of the two toss-ups and puts the phone down. The hub then says `All set for Week 12`.
2. **A mis-tap.** She taps the Bills, meaning the Chiefs. The Bills' ring fills and it's saved. She taps the Bills again: the ring
   empties and the pick is taken back (saved). Then she taps the Chiefs. Nothing moves above the row.
3. **A change of mind.** The Chiefs are picked; she taps the Bills: the fill moves across, saved.
4. **Back part-way (the walk's finding).** She picks three and presses the phone's Back. Nothing to lose: each was saved on its tap.
   Back goes where she came from. Opening the picks again shows the three.
5. **Conor reads a matchup.** He taps `Matchup` on Bills at Chiefs. Under the row it opens:
   - the line: `Chiefs by 3.5 · total 47.5`
   - side by side, Bills on the left and Chiefs on the right:
     - the record: `8-3` against `6-5`
     - on the road or at home: `4-2 away` against `4-1 at home`
     - the last 5 games, newest first, each a W or L chip with its opponent under it
     - points a game: `27.1 scored · 19.4 allowed`
   - Who's hurt, each team's players who matter first (`J. Allen · QB · Questionable`), three a team, `+2 more` opening the rest
   - This season, when they've met: `Chiefs won 27-24 · Week 3`

   He picks the Bills from the row above (the matchup never picks), then closes it with `Matchup ⌃`, or leaves it open.
6. **Hide sports scores.** The rows show no records. A matchup opens with the line and Who's hurt. Its records and results say
   `Records and results are hidden` and one button, `Show records`, which shows them in every matchup on the page for this visit.
7. **Too late.** A game starts while the page is open. Its row turns to `Started · your pick holds` (or `Started · no pick`) at the
   kickoff minute and its sides go still. A tap that reaches the server after kickoff is turned down: the ring returns to how it was,
   and a quiet toast says `That game has started: its pick is locked`.
8. **No connection.** A tap's ring fills at once. If the save fails, it returns to how it was and a quiet toast says `Your pick
   didn't save. Check your connection and tap again.` The matchup's read fails as `Couldn't load the matchup · Try again`.
9. **Back at each step.** From the picks: back to where the move was tapped (the hub, This week, a game's sheet), picks kept. From
   an open matchup: Back leaves the page (the matchup isn't a level of its own), picks kept. Escape does nothing here (no sheet).
10. **Andrew on This week.** He taps the Eagles on his team's card, which is a pick in the week's sheet (`Picked · 1 of 7 in Pick'em ·
    Week 12`). On Sunday the hub says `Finish your picks · 6 to go`, and the picks show the Eagles already picked.

## Copy

- The week's head: `{n} of {total} picked`, then `· next locks {time}` while a game is still to start.
- Go with the favorites: `Go with the favorites` / `The team the odds favor, in the {n} games you haven't picked`.
- Its toast: `Picked the favorite in {n} games · {m} left to you` · Undo.
- A row: the time line `{time} · {channel}`, then `· Toss-up` for an even line. The sides' second line: `{record}` and, for the
  favorite, `{record} · Favored by {n}` (no record when scores are hidden: `Favored by {n}`).
- Matchup toggle: `Matchup` with a chevron; screen reader: `Matchup: Bills at Chiefs, show` / `hide`.
- The matchup's parts:
  - The line: `{Team} by {n} · total {t}`, `Even · total {t}`, or `No line yet`.
  - The side-by-side labels: `Record`, `Away` or `Home` (for each side its own), `Last 5`, `Points a game`.
  - Points a game: `{for} scored · {against} allowed`.
  - Who's hurt: `Who's hurt`, then a line a player: `{F. Last} · {POS} · {Out | Doubtful | Questionable | Injured reserve}`;
    `Nobody listed` when the roster lists nobody.
  - This season: `{Winner} won {a}-{b} · {Week n}`; left out when they haven't met.
  - Held: `Records and results are hidden`, then `Show records`.
- Saved on a tap: no toast (the ring is the answer). The head's count rolls.
- Failed: `Your pick didn't save. Check your connection and tap again.`
- Locked: `That game has started: its pick is locked`.
- Matchup failed: `Couldn't load the matchup · Try again`.

## Marks and nameplates (the user, 2026-12-06: "Don't forget nameplate and team logos whenever possible")

- Every team named wears its mark (TeamMark with its team key, so the couch's own picture shows when set): each side of a row, the
  matchup's column heads (comparison and Who's hurt), the favorite on the odds line, each of the last five's opponents, the winner
  of their meeting, and each picked team when the week folds once all are in.
- The couch's fans of a team are nameplates under it (`Plates`), as This week's cards show whose team it is.
- An injured player is a face (their headshot, else their initial on a tile) with the name beside it, never a face alone.

## Interaction

- A side is a button (`aria-pressed`), at least 56 px tall. Matchup is a separate button on the time line, at least 44 px tall, with
  `aria-expanded` and `aria-controls` on the matchup's region. A tap on one never does the other's job.
- A pick shows on the tap and saves in the background, one write at a time, the latest picks winning. A failed write puts the row
  back as the server has it. The page never remounts on a save (a pick in flight is never undone by an earlier answer).
- The matchup opens under its row, in place. The rows above it don't move. It opens in 200 ms (height via grid rows, the content
  fading in); under reduced motion, at once. Loading holds the matchup's height.
- Records in the rows and the matchups follow Hide sports scores (useHideSports). Show records is for the visit and every matchup
  on the page.
- A game's kickoff turns its row to Started on the minute (the page's clock), not only on the next read.
- The matchup read is one server route a game (`/api/sports/matchup`), read when opened, kept 10 minutes. It returns the line and
  total, each side's record, home or away record, last 5 results, points a game and injuries, and their meetings this season. It's
  public league data: nothing of anyone's.

## Decided after the round (2026-12-06)

- **The couch's picks at kickoff** (the user: "we should see the picks of the game once it starts ... 'I'll watch this game because
  me and X's picks are different'"). Each game's picks show when it starts, the rest of the week still private. On the picks: the row's
  time line `Started · you vs Riley` (or `Started · your pick holds` when nobody took the other side), and a picks line of nameplates
  under the two sides (the fans' plates step aside). On This week's card: each side's pickers' nameplates beside its score (picks
  aren't results: they show with scores held too). How it plays: `each locks on its own, and everyone's pick for it shows then`.
- **The game's sheet** (left to Claude): a folded Matchup row under its card (`Matchup` / `The odds, records, last games, who's
  hurt`), before and during the game, the same panel.
- **Player name plates** (the user: "I don't see player name plates"): Who's hurt is a row of plates a team, the reveal's: the face
  over the surname and position, the team's colour on the end, the status on the photo (Out and a list in red, the rest quiet).
