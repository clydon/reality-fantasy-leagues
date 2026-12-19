## Tonight's first view and the own-pace Reveal: the page spec (Intent, 2026-12-18)

The user's choices from the Tonight critique (.impeccable/critique/2026-12-18T19-25-39Z__src-new-show-tonight-tsx.md): behavior
first, every Reveal asks, the timeline's dotted part means one thing. The rule over all of it: **nothing in an earlier frame may
vanish or change meaning later.** Words beyond the loading lines and the ask are not this round's.

**The page's one job:** say where you are in the show and offer the one thing to do next. An action is chosen from your games and
the episodes; until both are in, no action is shown at all.

### State inventory

"Known" = your games read is in (none or some) and the episodes read is in. Home's cache gives the header before either.

| State | What you see | What you can do | Recovery / progress |
|---|---|---|---|
| Unknown, 0-5 s | The show bar, your mark ("Through Ep 3 · 6 behind": Home's, it can't change), the timeline drawn from data alone (no card chip), and under it a wordless bar at the buttons' height with a light sweeping along it. Nothing below: no card, no strip, no yellow. | Back, the gear, the menu, the mark's sheet, the timeline's sheet | Waits |
| Unknown, 5-20 s | The same, "Loading what's next…" in the bar (it said "Getting your games…" until the user's review: a watcher has none) | The same | Waits |
| Unknown, 20 s on, or a read failed | "Still loading what's next · Try again" | Try again: the show's reads asked again; the 20 s clock restarts | Known, or the same line |
| Known, none | The page as a watcher's: the start or up-next card, its words and the timeline's next chip, all at once | As today | — |
| Known, some | The page with your games, all at once; Tune in finishes now, not before | As today | — |
| Reveal tapped (own pace, every move in) | "Watched all of Ep 4?" · "Its results play next in your 6 games." · Yes, show me / Not yet | Yes, or Not yet (closes, nothing written) | — |
| Reveal tapped (own pace, a move missing) | Today's ask ("Have you started Ep 4?"), unchanged: it already asks | Not yet · Make my pick / Yes · Reveal Ep 4 | — |
| Reveal tapped (airing show) | The same ask component, its own body ("who went home, the couch's GIFs, then your games") | The same | — |
| Revealing | The ask's Yes reads "Revealing…", disabled; one write for every game | Wait | — |
| Revealed in every game | The reveal plays, as today | As today | — |
| Revealed in some, not others | The reveal plays for the games that moved; a quiet note with the reason: "Ep 4 didn't reveal in Pool 6 · Couldn't reveal it", Try again only where asking again can work (a write that broke, `failed[].retry`) | Try again (the same write for the rest); or later, the control's Reveal still offers Ep 4 for those games | Every game ends on the same mark once retried |
| Refused before anything moved (results not in in any one game, a team to pick, a draft together, out of turn) | Nothing moves in any game: the write checks each game alone first (code review, 2026-12-18). Results not in: today's "get the results" ask; else the reason, naming the game ("Pick your team in Pool 6 first"), with Show me for its plate where there is one | As the note says | — |

### Edge cases

- **Double tap on Yes:** one write however it's tapped (an in-flight ref: two taps in one frame, or a toast's Try again from an older
  render, used to start a second); the server leaves a game already at the episode where it is (today's rule).
- **A linked game left out of the write:** never carried past an episode whose results it lacks (late-join.ts revealAcrossGroup), a
  jump to the latest included: it stops before the first one missing; a seat two people share keeps the lower of their marks.
- **Where a seat is:** the write and every check before it read one mark (late-join.ts lateMark): a seat with no mark of its own, behind
  its start on the show, is where the show has it; a seat with no start is told to choose one before anything else.
- **The game page's ask** ("in your 2 games") counts this game and the games its reveal carries (the games read's pace.along, by the
  rule that moves them: late-join.ts carriedTo), never every game catching up on the episode; with none, the game's name.
- **The timeline at 30 episodes:** chips never overlap (ruler-chips.ts): yours and the next airing's stand where they first stood, the
  card's beside them or as a plain tick (BACKLOG 529); the next airing's day is "Today", a weekday within six days, else the date, and
  moves on within a minute of midnight on a page left open. The chips' tap doors stand over the chips where they're placed, 22 to 44 px
  wide without reaching another chip; a chip with no number has none.
- **Other tabs, a failed read:** the compact wait turns into a quiet Try again in its own place.
- **A games read that comes back after an episode read (or the reverse):** "known" waits for both, so the order doesn't show.
- **Other tabs' compact line:** the same rule, small: no button until known, a short wordless bar in its place.
- **The faces' colours** come from the games (people-look.tsx): a face can change colour when they arrive. Listed as open, not fixed
  this round (the faces themselves don't move or go).

### The timeline (data only)

Solid up to your face (watched); dotted bright from your face to the latest aired (out, yours to watch: own pace, airing, start card
or not); faint and thin past it (not out yet); the next airing an outlined chip with its day under it; live red. When the aired count
isn't known (no Home cache, no space read), the line stops at your face: no dots from a guess.

### What's left out, and why

The words the critique lists (Reveal, Catch up's play icon, "6 behind", "All set") wait for their own round (the user: behavior first).

### First-view requirements (Perception-First Design, solve)

- **R1** Until the action is known, nothing in the first view is yellow or button-shaped: the show bar and your mark are noticed first.
- **R2** Later frames only add, into space that was empty or held by a wordless placeholder: nothing drawn moves, goes or changes what it says.
- **R3** The wait is visible and keeps its shape: a sweep at once, words at about 5 s, Try again at about 20 s; it never looks like content.
- **R4** Every Reveal asks first, in one form: the question about you ("Watched all of Ep 4?"), its consequence with its scale ("in your 6 games"), the safe answer always there ("Not yet"). Every way in (the third review, 2026-12-18): a button anywhere opens the ask where you are (reveal.tsx useRevealAsk), and a link straight to an episode you haven't seen (Home's plate, a push) asks over Tonight before the reveal opens; an answered Reveal's own link says so (`watched=1`). The reveal's own "Reveal Episode N" at its end asks too.
- **R5** Each mark on the timeline means one thing in every mode, drawn only from data that's in.

The eye's order while waiting: show bar, your mark, the timeline, the quiet grey bar (never yellow). At load the bar becomes the buttons
in the same place, and everything under it arrives at once. The ask: a sheet, the question its title, the consequence line, Yes, show
me (ink), Not yet.

### The app's other dashed uses (listed for the user, not restyled: decision 3; the user, 2026-12-18: "leave the other dashes alone", so they stay exactly as they are)

Dashed on Tonight's timeline now means "yours, still to do". Elsewhere it means one of five things today:

1. **Yours, still to do: an open slot to fill** (the same meaning): empty lineup slots (components/lineup/lineup-page.tsx 183, 187, 398;
   overview/active-roster-lineup-grid.tsx 53, 58), a draft's empty roster slot (components/draft/draft-ui.tsx 190), Pick'em's open pick
   (overview/pickem-pick-grid.tsx 122, 127, 162), the desk's empty seat (new/desk/seats.tsx 740, 791), "add a show" tiles
   (new/welcome/first-run.tsx 254, hub/sections.tsx 674, welcome.css .lp-show.add / .lp-seat.empty / .lp-pick.nx, landing.css's twins),
   add rows (hub/bands.tsx 89, hub/couch-pages.tsx 557, hub/solo-hub.tsx 42, couch/couch-sheets.tsx 318), a moment offered but not
   added (couch/gallery-bold/own-moments.tsx 73, bold-sheet.tsx 2004), Your GIF.
2. **Not available, or not yet**: a game in the gallery that's coming or needs something (couch/gallery-bold/how-it-plays.tsx,
   change-level.tsx, draft-control.tsx, bold-sheet.tsx 1441, 2232), an unearned library shape (desk/library.tsx 152), "Not a game yet"
   and "Streaming" chips (screens/show-space.tsx CouchText, watching/search.tsx 93-94, hub/sections.tsx 835), "Nothing on"
   (hub/guide.tsx 576), "Nothing to claim yet" (waivers/commissioner-tools.tsx 200), describe's alerts (gallery-bold/describe.tsx).
3. **Not real: a preview** (new/ui/preview.tsx, landing.css .preview).
4. **Not yours: watched, not played** (hub/streaming.tsx 119, welcome.css .lp-li.watch, landing.css .lst.watch).
5. **A line in a chart or schedule**: a player's average (stats/player-sheet.tsx 139), "the commissioner decides" run
   (waivers/when-moves-happen.tsx), the tour's look-don't-tap ring (tour/tour-host.tsx 427).

One conflicts head on: **the hub's show band draws the next airing as a dashed tick** (hub/bands.tsx 168), the mark Tonight's timeline
just gave up for an outlined chip (BACKLOG 523).
