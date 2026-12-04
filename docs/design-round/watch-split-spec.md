# The show's watch along, split like the sports one; folding cards for both: the page spec

> **Status (2026-12-04): approved for building.** The build's entry page is [PLAN-watch-along-split.md](../PLAN-watch-along-split.md),
> and the mock (https://claude.ai/artifact/GuYddPTJFSGCkqjug6JSZq, its latest version) shows only what gets built. The rounds below are the
> reasoning in order: where a later round changed an earlier one, the later round and the mock win.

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
| Cards | Full size in a swiped row (live-cards.tsx GameCards: the cast card first, the row opening on your first game) under an open call ~210 px; the Couch Cup lineup card ~620 px: the first view is cards only | A swiped strip, one card in view |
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

## Motion (the user: "folding should also have some delightful animation, especially on when something changed")

Fold and open: the card's height springs (340 ms, cubic-bezier(.2,.8,.2,1)), its body fades in after 80 ms, the chevron turns. A change:
a light sweeps across the line (900 ms), the number counts up (700 ms, ease-out), "+5" floats off, the new place pops in (a spring), then
the card opens itself with the change marked and a thin line along its foot drains over the 8 s before it folds back. Reduced motion:
every one of these switches instantly.

## Mark a moment (the user, 2026-12-04: "we know *what* happened, just not *when*")

Score it means "it just happened" and asks only what the app doesn't know. Live with nothing known, it's today's Score it (what happened
gives the time too). Behind with research's results in, it asks one thing about the next stage, in its outcome's words ("Seen who won
Immunity?", "Seen who went home?"), never "start" or "end": what's marked is the moment the outcome was seen. **Hold to reveal**
(0.8 s, a ring filling; let go early and nothing's shown), since an early tap would spoil it and an Undo can't unsee. The mark is the
stage's time for the couch, as a live score's is (BACKLOG 332's `at`, 30 s on for others): the result lands for you (the plate with
Undo, which moves the time; the pin drops; the cards that changed play their change) and reaches everyone behind you at that moment.
Marking a later stage also reveals an unmarked earlier one there. Late? It's yours at now, with −10 s and "back to the stage's start"
(332's picker).

**Decided (the user, 2026-12-04):** a mark times the result for everyone behind by itself, and marks are **shared across couches** (a
time, no opinion), so most people behind never mark at all. **Covered until you say:** a result that reaches you from someone else's
mark arrives at its moment covered: a hollow pin on the timeline, the fake blur in Tonight, "a result · covered" in the chat, and your
games unchanged (no points, no change) until you reveal it in **two taps** (tap: "Seen who won Immunity?" in place, Show me / Not yet;
Not yet covers it again and asks nothing more). It protects the edge case they named: the TV paused, the app forgotten and running on.
Revealed, the line, the pin and the chat say it and the games play their change; Hide covers it again.

**Ways to mark, mocked for the user to choose** (where × how): Score it's sheet with a hold; the pill itself ("Immunity?", hold, filling
yellow from the left); a chip riding the playhead on the timeline ("Immunity?" → "Seen who won?" Show me / Not yet); a nudge in the
chat timed from where the stage ended in the show's other episodes ("Immunity's usually over by about now"); a slide-to-see track in
the sheet.

## Score it's place: **A, in the bar** (the user's pick, 2026-12-04)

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

**Round 3 of the mock (the user, 2026-12-04):** they like the **hold to reveal**. A covered result says only **"Tap to reveal"** (naming
nothing); the tap opens its second level, which says who scored or marked it ("Joanna and 2 more") with the hold. Placements B and C
are pruned. **Score it by stage** (their idea): Score it opens on the rulebook's stages (Survivor: Reward, Immunity, Vote out) and Other
moments, from the timeline (a row under the progress bar) or from the bar's pill (the same row above it). A stage with nothing known (you
first, before the results): pick who. With results in: a **covered name tag** (no face, no name, no count) and who scored it, hold to
see, then **That's it** (times it for the couch and everyone behind) or **Not quite** (pick what you saw: the results' pick ticked, add
anyone, or Nobody went home; checked against the results, you're told if they differ). Edge cases drawn: two out (the cover never says
how many), nobody out (said in words: an idol, a tie, no Tribal), and Other moments, which never shows covers (a covered name behind
"Found an idol" would say one was found): every kind always listed, you say who, checked quietly.

**Round 4 (the user, 2026-12-04):** the stages open **from the bar** (the pill → the row above it; the timeline row is dropped). **No
stage shows a time until you've seen it** (an early Tribal is a spoiler by its time alone): a stage someone marked that you haven't seen
shows no ✓ and no time; the cover in Tonight is its only sign. **Only what's timed up to your moment counts:** someone's mark later than
you is hidden when you score (they scored only the second of two vote-outs). **One result per reveal, in the order they happened**
(research's boot order when untimed): revealing Vote out at the first vote shows only the first; a later tap shows the next; a double
at one vote shows both; the cover never says how many. **Every save says its time** ("Saves at 41:12, your clock" with Change: live on
TV now, your clock, ±10 s, ±1 min: "whoops, I paused the app when I was really watching live"; BACKLOG 332's picker). **The second gate
(curiosity):** a covered result's second level names the part first ("Immunity's result", then who marked it), so you can stop ("there
hasn't been an Immunity yet"); when it's far earlier than that part usually comes in this show (from its other episodes' marks), a red
"Heads up" says so before the hold. Pruned from the mock: the first mark draft, the playhead chip, the slide, the pill hold.

**Round 5 (the user, 2026-12-04):** the time picker was over-engineered: no live clock, no "where your clock is". **The save defaults
to the moment you started scoring** ("Saves at 41:12 when you started"); **Change opens a slider in place**, through the episode up to
your moment, with **−10 s and +10 s** either side; under the track, only the parts you've seen (Reward, Immunity) as landmarks; moved,
it says "as you set it". **The chat is held after a covered result, whoever timed it** (the user retracted "once timed by more than one
person the chat doesn't have to reveal it" for the forgotten-pause case): couch and Reddit after the covered moment wait behind one line
("14 messages after it are held until you've seen it") and come through when you've seen it. The chat nudge was still open here; round 6 dropped it.

**Round 6 (the user, 2026-12-04):** the chat nudge is dropped. **The character sheet as a card** ("with shows I found it's very useful
... not a bad idea for sports: the active players, real-time injury status questionable/out"): **pinned first in the stack** (who's who,
not state: it never moves; a watcher with no games has it open). **A show's** folds to a **rail of faces with first names** and each
group's colour (the name always goes with the face; most "who's that?" needs no tap); opened, it's live-cast-card.tsx's card (everyone
still in by group, Who's out, a face opens the sheet); someone you've seen go home: it opens itself, their face lifts, greys and drops
into "Out · Ep 6", then folds to the rail without them. **Sports'** folds to one line, "Players · ARI 23 · SF 23 active", with live
status chips (Q, OUT); opened, status first (who's questionable or out, and why), then by team; no marks for whose (as the show's card).
A new folding rule from it: **nothing opens itself over a call waiting on you**: the change says itself on its line ("Purdy
questionable to return", the chip popping to 3 Q). The data for in-game status (ESPN's injury notes, "questionable to return" in the
plays) is a build-time check.

**Round 7 (the user, 2026-12-04): "the cast should also be able to show and filter stats."** The opened cast card gets a **Faces ·
Stats** switch (the picker's Pick · Stats pattern). A show's Stats are **its rulebook's own chips** (season-stats.ts `table`,
stats/show.ts showChips: Survivor 51's are Reward challenge, Immunity challenge, Tribal Council, Fire-making, Idols and advantages,
Journeys, Exile, Ways out, Finale, each column a moment's short name), **filtered** by group and Still in / Everyone, sorted by a
column (a setback fewest first), **counting only what you've seen** (through your last episode plus tonight's revealed results; a
covered result adds nothing), a row opening the person's sheet (its weekly graph), "Full table" to the Cast tab's. Sports' card gets
**Status · Stats**: the sport's chips (Passing, Rushing, Receiving, Defense) on **this game's live numbers at your moment**, or the
Season; filtered by team (and position); the same table as the Players tab. A build note: the show's table counts episodes you've
marked seen; tonight's revealed results need adding to it live.

## Column names everyone can read (the user, 2026-12-04: applies everywhere, not only here)

"We have some shorthand column headers that might not be clear for the users. For sports it's fine because these abbreviations are
commonly known, but for shows, since the category is so dynamic, it's not as clear." The shorts come from rulebook-moments.js
`shortOf`: our tables (`SEGMENT_SHORT`: "Had votes", "With most", "Against most"...; `TWIST_SHORT`) for the kinds every show shares, and
for a show's own moments research's `short` or the label's first 20 letters. Every moment has a full `label`, so any fix is universal.
Today the app half-does two of the three: stat-table.tsx's caption explains the **sorted** column only, and stats-table.tsx shows a
header's meaning for 3.5 s on a tap nobody knows to make. Mocked, for the user's pick:
- **A. A key under the chips** (recommended): each visible column's short in bold, then its meaning in plain words (its label less the
  chip's own words), always on, about two lines; with clearer shorts in our tables ("Survived votes", "No votes", "With majority",
  "Against majority") and a rule for research's (one or two plain words that read alone under the chip, never an abbreviation). Sports:
  the key lists only uncommon abbreviations (a per-sport `common` set: YDS, TD, INT, REC, CAR, CMP, ATT stay unexplained; FF, PD, FREC,
  TGT get a line).
- **B. Tap a header for its meaning** (a popover; sorting moves to the arrow).
- **C. One column at a time in full words** (the moment as the heading, one number with bars, like the player picker).
- **D. The user's: full words in the header.** No # column (the order is the rank); each header is the moment's label less the
  chip's own words ("Received votes and survived", "Zero votes", "Voted with the majority"), up to three lines (clamped with "…",
  a tap shows it whole); every stat column the same width; more columns than fit scroll sideways with the names pinned. Mocked on
  Tribal Council and Immunity's five columns; it fits at 390.

**Decided (the user, 2026-12-04): D, for a show's columns only.** "I don't think we need full words for sports because again, the
abbreviations should be common knowledge for someone who watches the sport." A sport's stat columns keep their abbreviations (CAR, YDS,
TD); the rule is for columns made from a show's rulebook, whose words can be anything.

**Where it has to reach** (the plan's checklist; a show's columns only, so the shared table needs to know a show's moment from a
sport's stat): stats-table.tsx StatsTableView (the Cast tab's Stats, the Players tab, Pick · Stats,
Lineup · Stats, the watch along's cast card); stat-table.tsx StatTable (ShowPick in Your moves and answers); track-record.tsx; the
player and cast sheets' per-game lines (player-sheet.tsx names[k].short, show-pick.tsx "what they did"); waivers' Ranked by
(waivers.tsx); answer-controls' StatPicker columns; and the source: rulebook-moments.js's tables and firstWords, plus the research
prompt's short-name rule. A check (scripts/dev-test/) that renders every library rulebook's chips and flags shorts that don't read
alone (abbreviations, cut-off phrases).

## A calm top, and When (Round 8, the user, 2026-12-04: "the top gets busy ... can we improve this as well as allowing time span filtering?")

Applies to every stats table, not only here. The cast card's Stats side had four rows of controls before a number: the header, the
Faces · Stats switch, the chips, and the filter chips (Still in, the tribes) with a caption. Now three, and quieter:
- **The header holds the switch** (Faces · Stats; Status · Stats on sports), small, beside the title and the fold.
- **The chips** (the rulebook's or the sport's categories) stay as they are.
- **Who and When: two buttons side by side, each saying what's on** ("Savu · still in", "Season so far"), outlined 1 px at the default
  and 2 px when narrowed or open, as SpanButton is. Each opens its own small panel under them; a tap in it applies at once; the button
  folds it. **Who**: Still in or Everyone, and the group (a show); the team (sports). **When** is the app's own control, not a new one:
  a show's is stat-table.tsx's SpanPanel (its words, the quick picks Season so far, Last 5, Last 3, a turning point such as Merged once
  you've seen it, then a stop per episode: one tap counts that episode, a second makes a range); a sport's is span-range.tsx's (the
  quick picks, then a two-thumb range over the weeks or days).
- **Added for the watch along: Tonight** (a show: the episode you're watching as the track's last stop, counted to your moment, in
  place of Last episode) and **This game** (sports: the default while a game is on; a range ending this week counts this game to your
  moment). Tonight counts only what you've seen, so a covered result adds nothing until you have.
- **One pattern everywhere a stats table has filters:** the watch along's cast card, the Cast tab's Stats, the Players tab, Pick ·
  Stats, Lineup · Stats. Today's stacked rows (ScopeSwitch, the group chips, SpanButton) become the two buttons, and their panels reuse
  the same parts.

Build notes: the show's SpanPanel needs a live episode (a partial last stop counted to your moment); the sports spans need a `game`
id (this game) and the live game's numbers inside a range that includes this week; the buttons' words come from spanWords/spanLabel
and the scope's own words. Mock: the "A calmer top, and when" section of https://claude.ai/artifact/GuYddPTJFSGCkqjug6JSZq.

## The build pass (2026-12-04, after round 8; the user: "make sure the mocks only have what we intend to build")

The mock was taken down to what gets built (41 phones to 30), and the frames drawn before the cast card was pinned first now
have it. What the pass changed, besides pruning: **the folded rail lost its header row**, so the first view holds more: one row of
faces that swipes sideways, fading under a round button at its end that opens the card (the user, the same day: no count on
it, since "still in" only fits a competition; the opened card says the count in the show's own terms); with a call open, the last game's line can still sit just under the
fold (R1, amended in the first-view page). **The opened cast card's Who's out toggle is gone:** the header now holds Faces · Stats (both don't fit at
390), and who's out shows by default after the groups, greyed with each boot episode, most recent first (the user, the same
day: "people who were voted out can show by default. in descending order of their boot episode"); the rail ends with them too. **Hide after a reveal is dropped** (Not
yet, before the hold, covers it again; a held result is yours). The first-to-score frame lost the stages row under the header
(dropped in round 4) and opens from the bar like the rest. Pruned: the stats frames on the old top, the column options A to C,
the duplicate folded frames, and every builder left from earlier rounds.
