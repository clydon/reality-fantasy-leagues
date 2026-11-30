# Start a game, in Make a game's style

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-11-30. The user: "continue with the create a game
redesign with the style of the watch along games and our stored human design philosophy." The audit it answers:
[start-a-game-audit.md](start-a-game-audit.md). The audit's three questions went to my recommendations (the user didn't pick):
shows and sports together on one component set; one grid with chips, ready-mades and saved games as squares among them; deeper rules
folded in place under the setup. The walk is WALKTHROUGH.md's round 16 (`walkthrough.js --world=more --only=start-fantasy,
start-pool-fast,start-tonight`).

## The person, the moment, the goal

- **Conor tinkers, Sunday, Survivor 51 with 8 episodes left:** "A fantasy league for the rest of the season: 5 castaways each, 3
  play each week." He knows the game; he wants to set its size and length and see what he made before he starts it.
- **Andrew drives by:** "A survival pool for the couch." He wants it started in seconds and his phone back in his pocket.
- **Joanna forgets, Thursday 7:50, the episode at 8:00:** "Something quick for tonight." She taps around, taps the wrong thing,
  changes her mind; she doesn't know the games' names.
- **riley is 9 behind:** whatever's made, she wants to play it without being cut off or spoiled.
- **Sports, Conor follows the Eagles:** "A pick'em on every Eagles game for the rest of the season", and the couch's "a season
  league, 6 players each" for the NFL. The same parts, the league's weeks in place of episodes.

## What the walk found (round 16, today's Start a game at 390)

| You do | You'd expect | What happened |
|---|---|---|
| Games tab › Start a game | One way in | Two: "Start a one-episode game" and "Start a longer game", by length, before you've chosen a game |
| Look for Fantasy league | In the first view | There, as a big card; its size said in a sentence ("Pick 5; choose 3 to play each week") |
| Tap Fantasy league (from the one-episode door) | A season game for the season | "Just Episode 6" chosen: a season-long game made one episode long |
| Look for the team size | A control in the first view | Not in it: "How long?", a timeline, length cards, then (scroll) pace, then twelve rule rows; the size is in "Your team" |
| Tap Your team | Its choices in place | A new screen over the setup ("Your team", Step 2 of 3 still), its own Done |
| Phone Back | The setup as it was | As expected |
| Look for a survival pool | In the first view | Below the fold, under Pools; the search finds it |
| Tap Survival pool | Start near | As expected: Start in the first view (a pool's setup is short) |
| Tap a category chip by mistake, Back | Still choosing (a chip isn't a step) | **Start a game closed**: everything gone |
| Start a game again | Where I was | The first tap didn't open it in the walk (unconfirmed: to look at once built) |

From the audit (same frames): the setup runs 2,550 px (Outlast) with Start three screens down; a game is described, not drawn; what
can change isn't marked on the gallery; the game's sentence sits at the top, not over Start; four ways in (search, a ready-made
plate, Community, chips) before the first game.

What held up: Back from a rule's screen keeps the setup; the season timeline; the couch's pace said plainly (riley 9 behind); the
heart; Try it; the faces on Fantasy league.

## Familiar apps first

- **Sleeper, ESPN Fantasy, Yahoo: "Create a league."** Pick the kind as a tile (Redraft, Keeper, Dynasty, Best ball), the number of
  teams, Create; every other setting lives in League settings afterwards. Three decisions to a league.
- **Splash Sports and RunYourPool (pools):** a contest-type grid (Survivor, Pick'em, Squares), each tile drawn as what you'll do; one
  screen of 3 or 4 settings with a summary and Create.
- **Make a game, ours:** a grid of squares drawn as the answer, slots with ▾, a setup of four controls with the summary over Start.

So: kind as a square, the game's own two or three numbers, how long, start. The rest is settings, in reach but folded.

## What must be true (PFD, Mode 2 derivation)

**The problem.** Someone on the couch wants a game going for this show (or tonight's episode) with the couch. Today they read
descriptions to tell games apart, then scroll a three-screen form to reach the two or three numbers they care about, and a mis-tap
with Back can close it all.

- **Foundation (perception).** The first half-second goes to the largest, highest-contrast marks and to faces. Today's first view
  gives it to a white ready-made plate and a search, not to the choice. **R1: the grid of squares is the first view's salient
  mass; faces and drawn answers are its pre-attentive cue; one high-contrast mark a view (the chosen chip on the menu, the yellow
  START IT on the setup).** Citations: Treisman & Gelade (1980) for features found before attention; Itti & Koch (2001) for salience
  deciding the first fixation.
- **L1 (load).** Working memory holds about four chunks. Today's setup shows a length strip, four length cards, two pace cards and
  twelve rule rows. **R2: the setup's first view holds at most four decision groups (the game's own, how you pick, how long, pace),
  each preset; everything else is one folded row.** Citations: Cowan (2001) for four chunks; Sweller (1988) for extraneous load.
- **L2 (fluency).** A drawn answer is recognised faster than a description is read, and Joanna doesn't know the games' names.
  **R3: each square shows the answer's form and a name of two or three words, no sentence; its slots show the current values;
  a pool's square uses a silhouette with ✓, not a real face (a face reads as "pick this person").** Citations: Paivio (1971) for
  dual coding; Reber, Schwarz & Winkielman (2004) for fluency read as ease and liking.
- **L3 (trust and control).** People commit when the outcome is visible and reversible. Today the game's sentence sits at the top,
  far from Start, "Step 2 of 3" doesn't match the screens, and Back can close everything. **R4: the summary line sits directly over
  START IT and changes with every choice; Back never discards; nothing moves under the thumb (the sheet's foot fixed, the grid's
  height held).** Citations: Norman (1988) for the gulf of evaluation; Shneiderman (1987) for easy reversal of actions.
- **L4 (decision).** Many options defer a choice; a default is usually kept. Today's one-episode door defaults a season game to one
  episode. **R5: For now shows at most six squares fitted to the moment; every setup is startable with no change (Andrew's three
  taps); the tinkerer's depth comes through slots and More rules without adding a step to the casual path.** Citations: Iyengar &
  Lepper (2000) for choice overload; Johnson & Goldstein (2003) for the power of defaults.

**The eye's order.** Menu: the chosen chip › the squares (faces first) › a slot's value › the one line. Setup: the game's name › its
own numbers › the timeline's lit stretch › the summary line › START IT. Casual path: square, START IT. Tinkerer's: slot, the control,
More rules, the line, START IT.

**Proposals tested.** Today's wizard fails R1 (the ready-made plate leads), R2 (sixteen groups), R3 (faces on one card only), R4 (Back
closes; the sentence far from Start) and R5 (the length default). The design below meets all five; at its limit on R2 for the richest
drafts (four groups exactly), and ten chips is more than one view's worth (open question 1).

## The design

**One door, one sheet, two levels.** "Start a game" everywhere (the Games tab's two rows become one; the hub's foot, a team's
schedule, the tour's practice open the same sheet). What door it came from presets the chip it opens on (For Ep 6's row: **For
now**; a team's schedule: that team's season), never the game's length. No "Step 1 of 3", no progress bar.

### Level 1: the menu

- **Header:** START A GAME · "ZT Survivor 51 · 8 episodes left" (a sport: "NFL · Week 13", or the team's badge and "Eagles' season").
- **Chips** (Make's): **For now** · The season · Fantasy · Picks · Predictions · Bets · Bingo & trivia · Party · Just you ·
  **Saved** (each with its count; a search icon chip first, opening a "Find a game, or say one" field in place: the game writer
  behind it for a sentence, as today).
- **One line** (Make's): "Each square is a starting point. Tap it to change anything in a slot ▾."
- **The grid of squares**, two across, each drawn as the answer:
  - a **draft** (Fantasy league, Outlast, Best ball, Auction...): the season's faces in a row, as many as a team (5 for Fantasy
    league, 3 for Outlast), slots "5 each ▾" and, where some play, "3 play ▾";
  - a **pick** (Survival pool, Last one standing, No repeats): a silhouette with a ✓ ("who stays") or ✗ ("who goes"), never a real
    face (R3: a face reads as "pick this person"), slot "1 a week ▾";
  - **questions** (Prediction sheet, The show's calls, a ready-made like The Tribal Forecast): three stacked "?" answer lines in the
    show's own question words ("Who goes home?"), slot "3 ▾";
  - a **card** (Bingo): a 3×3 card, three ticked;
  - a **bet** (Betting pool, Prop bets): a stack of points, slot "100 ▾";
  - **head to head** (Head-to-head league, picks): two letter faces with "vs";
  - **stages** (Two halves, Redraft on a shake-up): the season's strip split at the merge;
  - a **ranking** (Confidence picks, Boot order): 1-2-3 bars.
  Each square's foot: its name (two or three words), and the length slot ("Ep 6 ▾", "To the finale ▾"). A ready-made carries a small
  "Ready-made" mark; a saved one the heart.
- **For now** is the moment's six: tonight's ready-made (or Prediction sheet for Ep 6), Bingo for Ep 6, Survival pool (the rest of
  the season), Outlast (fitted to who's left), Fantasy league, Head-to-head league. The season's leads, by the show's state.

### Level 2: the setup (one screen)

Header: ‹ FANTASY LEAGUE · "ZT Survivor 51 · Ep 6 to the finale" · ✕. Then, in this order, Make's parts:

1. **The game's own** (its "Your team" row, or a pick's or questions' own controls): Fantasy league: **Castaways each** (stepper, 5),
   **Who scores** (segment: You choose · Your best count · Everyone), **Play each week** (stepper, 3; only while some play).
   Survival pool: **Pick who** (segment: stays · goes home), **Repeats** (segment: never twice · allowed). Prediction sheet: the
   questions as squares drawn as their answers (a face for "Who goes home?", yes/no for "Does anyone find an idol?"), "+ Add".
2. **How you pick** (a draft only), Make's two cards: **Draft in turns** · nobody shares a castaway; **Pick in private** · two of you
   can share one. "Out of a hat or by bids" a quiet line under them, opening a third and fourth card in place.
3. **How long**, the season's timeline (aired hatched, **Now** marked, the merge and the finale named) with its choices under it: Ep 6
   only · To the merge · **To the finale** (default for a season game; Ep 6 for a one-episode game).
4. **Together or your own pace**, two cards with the couch's faces where they are: **Together** · moves lock when it airs ("riley's 9
   behind: she'd miss moves"); **Your own pace** · each of you as you watch. Preset to the likely one (own pace when someone's more
   than an episode behind, as today's lockOf decides).
5. **More rules ▾**, folded: How you win (Most points), Bets (None), Scoring (The show's points), Twists (None), Over the season (One
   game), Who's playing (The couch, 4), The details (The draft's time). Each row shows its value; a tap opens its controls under it
   (one open at a time), never a screen over the sheet.
6. **The summary line** over Start (Make's muted line): "Each of you drafts 5 in turns; 3 play each week. Ep 6 to the finale,
   together · the draft opens now, moves lock Thu 8:00 PM."
7. **START IT** (yellow, the view's one yellow), the heart left of it, "Try it first" a quiet link under it.

Sports: the same parts. The timeline is the league's weeks (or a team's games), the game's own controls its spec's (a season league's
"Players each 6", "Who scores: lineup / best ball"; a pick'em's nothing: it goes straight from length to Start).

## States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Menu, For now | Chips, the line, six squares | Nothing: a chip changes the grid, Back doesn't count it |
| Menu, a chip | That chip's squares | Nothing: Back returns to the chip it opened on (one Back however many chips: the first chip away takes one history entry, the rest replace it); Back from there closes the sheet, the setup kept |
| Menu, finding | The field open in place, matches as squares, "Say it as a game" for a sentence | Nothing: ✕ in the field clears it |
| Setup, as it came | The game's own, how you pick, how long, pace, More rules, the line, Start | Nothing: ‹ or Back returns to the menu, the square marked; the setup's kept |
| Setup, a slot opened from the menu | The setup scrolled to that control, it outlined for a moment | Nothing |
| Setup, a rule open | Its controls under its row | Nothing: the row's tap closes it, its value kept |
| Setup, too late | An episode began while setting up: its cell turns aired, the length moves to the next ("Ep 7 to the finale"), a line says so | Nothing: the line says what moved |
| Started | "Made · the couch hears in 10 s · Undo", then the game's page | Undo within 10 s removes it, nobody told |
| No connection | Start shakes; "Couldn't start it. Your setup's kept. Try again" | Nothing: the setup's as it was |
| Closed half-done | The next open leads with "Pick up where you left off · Fantasy league" | Nothing: today's resume |

## Paths a person takes

1. **Conor's fantasy league (main).** Start a game › For now › the Fantasy league square's "5 each ▾" slot › the setup opens with
   Castaways each outlined › he taps + to 5 (it was 5: he leaves it), Play each week stays 3 › How long's "To the finale" is already
   set › the line reads his game › START IT › "Made · Undo" › the game's page, the draft open. Four taps.
2. **Andrew's pool.** Start a game › For now › Survival pool › START IT. Three taps; the setup's three controls are preset.
3. **Joanna's mis-tap.** Start a game › she taps "Bets" meaning to scroll › the grid changes to bets › phone Back: the sheet stays,
   For now comes back (a chip isn't a step) › she taps Prediction sheet (Ep 6 ▾ on it) › the questions as squares, Ep 6 only › START
   IT.
4. **Change of mind.** In the setup, ‹: the menu, the square marked; another square: its own setup; ‹ again and the first square's
   setup is as she left it (each kept for the visit).
5. **Too late.** 7:59, Joanna still in the setup; at 8:00 Ep 6's cell turns aired and the length reads "Ep 7 only"; the line says
   "Ep 6 started: this starts with Ep 7". She can still choose Ep 6 at her own pace (the pace card says how).
6. **Back at each step.** Back from the setup: the menu. From a rule open: the rule closes (the setup stays). From the menu: the sheet
   closes, the setup kept for the resume.
7. **No connection.** START IT: the button shakes, the line says couldn't, nothing's lost; Try again.
8. **riley joins later.** The push says the summary line; she joins from it at her own mark.

## Copy

- Menu line: "Each square is a starting point. Tap it to change anything in a slot ▾." (Make's, word for word.)
- Find field: "Find a game, or say one". A sentence: "Say it as a game" (the game writer).
- Too late: "Ep 6 started: this starts with Ep 7."
- Made: "Made · the couch hears in 10 s · Undo". Failed: "Couldn't start it. Your setup's kept."
- Pace cards: "Together · moves lock when it airs" / "Your own pace · each of you as you watch". A behind line: "riley's 9 behind:
  she'd miss moves."
- More rules: "More rules ▾" folded, "Fewer rules ▴" open.
- Screen reader: a square "Fantasy league: 5 castaways each, 3 play each week, Ep 6 to the finale. Starting point"; a slot "Castaways
  each, 5. Change".

## Interaction

- Squares: the whole square a button (min 160 px tall at 390), a slot its own button inside (44 px tall) opening the setup at that
  control; press scale 0.98 (transform only, off under reduced motion).
- Chips: replace the grid without a history entry; the grid holds its height while it changes (no jump under the thumb).
- Setup: one screen at 390 for the pick and question games; the richest draft (Fantasy league) fits with More rules folded and START
  IT in the first view of the sheet's foot (sticky foot: the line and START IT).
- A rule's open: height animates by transform of its content (fade and slide 8 px, 200 ms), one open at a time.
- Back: menu ↔ setup is one history entry (as today's steps); a chip none.

## Walked on the mock (step 5)

`walk-mock.js --file=.impeccable/mocks/start-a-game/index.html --walk=scripts/dev-test/walks/start-a-game.js`: Conor's slot to
Start and Undo, Andrew's two taps, Joanna's chips and Back, a change of mind between two games, the rules in place, close and Pick
up where you left off, too late, and the Eagles' pick'em: 29 steps. One surprise, fixed: a square's slot kept saying "5 each" after
the setup changed it to 4; a slot now says the value as it's set (R3). Also from the walk: a chip away from the opening chip takes
one history entry (Back returns to it), which the states table now says.

## Answered (the user, 2026-11-30: "I want to take your recs")

1. **Eight chips, not ten:** For now · Fantasy · Picks · Predictions · Bets · Bingo & trivia · Party & solo · Saved. The season's games
   are already under For now, Fantasy and Picks, so "The season" goes; Party and Just you share a chip (each a few games).
2. **Try it stays a quiet link under START IT** (Make a game's layout: one yellow, nothing beside Start but the heart).

## Open questions (answered above)

1. **The chips' names**: For now · The season · Fantasy · Picks · Predictions · Bets · Bingo & trivia · Party · Just you · Saved is ten:
   the gallery's own categories. Fewer (merge Party and Just you into "With friends", "Solo")?
2. **Try it** (a preview with bots) under START IT as a quiet link, or a square of its own in the menu?
