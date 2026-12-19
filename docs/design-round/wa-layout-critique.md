# The watch along's layout round: Impeccable critique (2026-12-19)

Method: dual-agent (A: a design-review sub-agent on the renders, the spec and DESIGN.md · B: a detector and code-evidence sub-agent),
synthesized once, no second pass. The round's spec: [wa-layout-intent.md](wa-layout-intent.md), [wa-layout-pfd.md](wa-layout-pfd.md),
[wa-layout-shape.md](wa-layout-shape.md). The code at `bbc740c1`.

**The evidence.**
- **Frames:** 27 real renders at 390 by 844 from `.ui-atlas/stories/wa-layout/run1/l-alex/`: 02 to 05, 07 to 14, 16 to 19, 21, 22, 24, 25, 29 to 31, 33 to 35.
- **Frame 05 (Today, open a game) failed.** Its click timed out and the frame shows the folded "6 games" line, so Today's open is not judged.
- **The fixture hides two moments.** Alex is 1st in every game and no call waits, so no frame shows a place change or a call taking a row. Both are central (PFD R2 and R5) and are unverified in every layout.
- **The detector (`impeccable detect`) found nothing**, exit 0. A seeded probe showed its rule set is narrow (it missed `text-[9px]`, `bg-white`, `shadow-lg` and `rounded-2xl`), so the DESIGN.md checks below were done by hand against the code.
- **No browser overlay.** No dev server was running, and the watch along needs a signed-in zt user and a seeded night.

## The scores

Scored as rendered, not as the spec promises.

| # | Heuristic | Today | A · dock | B · stream | C · tabs |
|---|---|---|---|---|---|
| 1 | Visibility of status | 2: places vanish at 6 games (04) | 3: 3 of 6 games off screen, nothing says so (12) | 2: the newest moment has scrolled away (21) | 1: no standing on screen while you chat (29) |
| 2 | Match to the real world | 3 | 3: sports' "Your games" door opens Plays (17) | 3 | 3 |
| 3 | Control and freedom | 2: a score auto-opens a card over Tonight (07) | 3: a sheet with X, swipe and Back | 3 | 3 |
| 4 | Consistency | 2: separate boxes, a yellow You row | 2: a chip opens the whole stack (13) | 2: sports ignores its own spec (25) | 3: the game page's tab strip |
| 5 | Error prevention | 3 | 3 | 3 | 3 |
| 6 | Recognition over recall | 2 | 2: two-letter marks and "COU…" names | 2: letters only, no names | 1: you have to remember to check each tab |
| 7 | Flexibility and efficiency | 2: the seam is the only lever | 3 | 2: no route to Tonight's feed | 2: tab, look, tab back |
| 8 | Aesthetic and minimal | 1: dead space over a fixed seam, the photo rail | 2: the sports void (17) | 3 | 2: Tonight's and sports' empty rooms (31, 34) |
| 9 | Error recovery | 3 | 3 | 3 | 3 |
| 10 | Help | 2 | 2 | 2 | 2 |
| | **Total** | **22/40** | **26/40** | **25/40** | **23/40** |
| | Band | Acceptable | Acceptable | Acceptable | Acceptable |

All four sit in the Acceptable band (20 to 27). A leads by a point, and it is a point it earns only for shows. In sports none of the three keeps your standing on screen, so A, B and C each score worse than Today there.

## What the frames measure

Heights are CSS px of 844.

| | Today | A · dock | B · stream | C · tabs |
|---|---|---|---|---|
| Chat height, show | about 280 (33%) at 1, 3 and 6 games | about 550 (65%) | about 610 (72%) | about 600 (71%) |
| Reddit lines in view | about 6 | about 11 | about 12 | about 12 |
| Chat, sports | 25 to 31% | 70%: six lines under a void of about 420 px | 77%, the same void | 76%, the same void |
| Your places at 6 games | none (one line of game names) | 3 of 6, with no sign that more exist | 4 and a half of 6 | best place only ("GAMES 1ST") |
| Newest moment in a busy thread | yes, until 07's card auto-opens | yes, row 2 | no, scrolled away (19, 21) | no, it sits behind a tab |
| Sports standing (Pick'em 1st) | yes (08) | no (17) | no (25) | no (34) |
| Field strip and last play | both | last play only | neither | neither on Chat |

The structural goal is met. In every new layout the chat's height no longer depends on the game count. The code confirms it: the chat is `flex: 1 1 0`, and the dock is a fixed 97 px. What isn't met is the other half of the job: "each game's standing and the night's scoring glanceable".

## Design specificity

**From the review.** The type, the score bug and the one yellow Score it are this product's. The new parts are not:
- The dock is the sideways stat-pill row every fantasy app has.
- Nothing in it carries Prime Time's signatures: a game's colour as a field or edge, the forward slant, the white mark of yours.
- The loudest element on every screen is the generic Reddit log: about twelve saturated orange `r/zt_survivor` badges per view.
- In a dark room the eye lands on orange, not on "1st".

**From the scan.** The detector returned 0 findings, and none of its rules apply here. Every DESIGN.md break below comes from reading the code and the frames.

## Overall impression

The round fixed the right structural failure. The chat's room no longer shrinks as games are added: from a third of the phone to about two thirds. But the three layouts traded away the night's peaks:
- A score that moves you is now silent (16).
- At 6 games, half your games quietly vanish (12).
- In sports, your standing has gone and a void has replaced the field (17, 25, 34).

The single biggest opportunity is in A: make "holds from 1 to 8" true on screen. Show a fixed row of chips with a count token, and give the change itself (+1.5, level with Jordan) the glance.

## Today (the incumbent)

**Working:**
- At 3 games (03), everything is in one place.
- Sports' top pane (08) shows the field, your Pick'em place and the plays together. None of the new layouts keeps all three.
- 07 tells you what a score did to you ("2 games moved", "level with Jordan").

**Priority issues**
- **[P1] The chat is capped at a third whatever the count (02, 03, 04).**
  - At 1 and 6 games about 150 px above the seam is empty, while the chat still shows 6 lines.
  - Fix: retire the seam. Any of A, B or C does this.
- **[P1] At 6 games your place disappears (04).** One line of game names replaces the places.
- **[P1] A landed score auto-opens Lineup League's card (07).**
  - It pushes Tonight's feed out, and the newest moment survives only as a thin divider at the chat's foot.
  - Fix: never open a card on its own. Say the change on the game's line and let the person open it.
- **[P2] The cast rail is the brightest, biggest block on the screen (03).** It is 100 px of photos, for a fact you need at a vote, not on every glance.

**DESIGN.md breaks**
- **The One Move Rule:** the gold "CC" mark is a second yellow, and so is the You row's chyron fill (07).
- **The Yours Is White Rule:** the You row is a yellow fill (07).
- **The No White Blocks Rule:** the white JUST NOW tag and the VS pill (07).
- **The Connected Group Rule:** the fold lines are separate boxes at 12 to 14 px corners.
- **Motion:** JustNow's overshooting `cubic-bezier(.3,1.6,.5,1)` is a bounce.

## A · The dock

**Working:**
- A fixed glance region holds your places and the newest moment (10, 16), on one connected panel at 4 px corners.
- It adds no new yellow at rest, and it gives the chat twice Today's room. This is PFD R1 and R4 delivered, for shows.

**Priority issues**
- **[P1] 6 games looks exactly like 3 (11 against 12).**
  - The 28 px fade is always on (`wa-dock.tsx:236`), so it signals nothing. At 3 games it even fades Pool Party's "ROW".
  - At 4 or more games each chip is a fixed 92 px, so the cast chip and three games fill the row: three games are hidden with no half chip and no count.
  - Fix: drop the sideways scroll and the fade. At 4 or more games show three game chips and a last token chip, "+3" in `type-num` 22 px over "MORE" in 11 px caps, which opens Your games. The chips flex to fill 358 px. This is what PFD R3 asked for: "a count beyond what fits is one token".
- **[P1] The night's peak is silent (16).**
  - After Eric's Reward, Lineup League and Blindside jump to the front, and Pool Party is pushed off screen. Every chip still says "1st".
  - The jump is instant, with no 300 ms move. Nothing resets the row's scroll, so a moved chip can land out of view, and a chip can move under a finger mid-tap.
  - Fix: keep the chips' order stable while they're in view, so the eye learns where each game lives.
    - A change shows on its own chip: the number rolls, and "+1.5" sits beside it in `win-green` 12 px `type-num` for 8 s. This is the points change, not only a place change.
    - A change to a game hidden behind the token takes the third slot for those 8 s.
    - For the same 8 s, row 2 reads "Eric won Reward · LL +1.5".
- **[P1] Sports drops your standing and leaves a void of about 420 px (17).**
  - The "Your games" door has no place, and it opens exactly what Plays opens (`live-view.tsx:612`).
  - Fix: row 1 becomes a 56 px compact field strip, the ball on it, with the last play as its caption (the side's mark, the words, the clock).
  - The third door reads "Pick'em 1st" (`type-num` 18 px) and opens your games.
  - The void shows that early in a game the chat doesn't need all the room, so the strip costs nothing. This settles the intent's open question.
- **[P2] Tapping a chip opens today's whole stack, not that game (13).**
  - The "6 games" line is clipped under the YOUR GAMES title, and your row in the card is a yellow fill.
  - Fix: title the sheet with the game's name and hold only that game's card. List the other games below it as one connected list. Your row gets the white top rule and lift, not yellow.
- **[P2] The chips' names add noise and no information (10 to 12).**
  - They are 10.5 px and cut to "COU…", "LINE…", "BLIN…", and the streak's "in a row" is 10 px inline, clipped to "IN A / ROW" (12).
  - Fix: at 2 or more games drop the name (the mark carries the game) and set the place at 26 px. Put the streak's unit on a second line in 11 px caps.
  - Give each chip its game's colour as a 3 px edge along its foot, the way a tribe colours a photo's foot. That is the Prime Time signature the chip is missing.
- **[P2] The moment line truncates away its stage (10, 12).** "Aaliyah won the Immun…" loses the one word that says what happened.
  - Fix: lead with the stage as a quiet caps tag (IMMUNITY), then the face and "Aaliyah". It is set at 14 px; the spec says 15 px.
- **[P3] The cast chip holds the top-left slot**, where the glance lands, for the least personal number on the screen ("13 IN").
  - Fix: move it to the row's end, just before the token.

**DESIGN.md breaks**
- **The One Move Rule:** the gold CC mark is a second yellow beside Score it.
  - The waiting call's "Answer" is outlined in `chyron-line` (`wa-dock.tsx:168`). With the needs-you dot and Score it's fill, that makes three yellows. The spec asked for a small action (a Control Edge outline) and "no second yellow".
- **The Red Is For Leaving Rule:** the BL mark (#f2545b) reads as Live Red.
- **Type under 11 px:** "IN" and the names are 10.5 px, "in a row" is 10 px, the mark letters are 9.5 to 10 px.
- **Hard-coded ink:** `text-[#121018]` on the marks.
- **Motion on first paint:** `count-roll` is keyed on the place, so it plays on mount. DESIGN.md says nothing plays on first paint.
- **Targets under 44 px:** the empty state's stage doors are 32 px (`watch-along.tsx:1672`); Today's have a 44 px hit area.

## B · The stream

**Working:**
- It gives the chat the most room.
- A scored moment lands as a card where people are talking (24), with the stage, the face and "Scored by you". That is the best landing of the three.
- Its overflow is honest: Blindside sits half in view (21).

**Priority issues**
- **[P1] At first view the night's scoring has gone (19, 21).**
  - The 8:50 Immunity card has already scrolled above the 13:36 Reddit lines, and B has no route to Tonight's feed at all.
  - Fix: a fixed "Tonight 1 ›" token at the ribbon's right end that never scrolls. It opens Tonight's feed.
- **[P1] The moment card doesn't say what it did for you (24).**
  - Fix: add a 13 px line, "Lineup League +1.5 · level 1st".
  - Set the card on the panel with the spec's 3 px edge in the stage's ink, not on `bg-plate`. `bg-plate` is white on Studio, a white block in light mode.
- **[P1] Sports reads as broken (25).**
  - It has a strip of doors over a void of about 470 px, with no last play and no standing.
  - The spec's score-bug sheet and scoring-play cards were not built.
  - Fix: the same as A's sports dock.
- **[P2] The ribbon is hard to read and hard to hit (19 to 21).**
  - The chips are 36 px tall with 9.5 px letters and no names, and at 1 game it is a mostly empty bar.
  - Fix: 44 px chips. At 1 game, show the game's name beside its place.
- **[P2] Every moment card rises on first paint and on each layout switch (`wa-dock.tsx:191`).**
  - Fix: animate it only when it's fresh, as chat lines do (`live-chat.tsx:213`).

**DESIGN.md breaks**
- Targets under 44 px: the ribbon and the sports doors, at 36 px.
- Type under 11 px.
- The gold CC mark.
- The plate card turns white on Studio.

## C · Tabs

**Working:**
- It has the lowest load, and it faithfully reuses the game page's strip (the chosen lift with the ink's 2 px top rule, 29).
- Stats as a full room reads very well (35).

**Priority issues**
- **[P1] Chat, where you spend the night, carries no standing and no change (29, 33).**
  - After a score only "TONIGHT 2" ticks; "GAMES 1ST" never moves. The spec's "+5" on the label is not built.
  - This is C's trade, and it fails "glanceable".
- **[P1] The Tonight tab is one row over about 560 px of nothing (31).**
  - Fix: list the stages still to come under the scored ones, as doors to Score it.
- **[P1] Sports' Chat tab has no game anywhere (34).** Pick'em lives only under Plays.
  - Choosing Plays also pushes the tab strip down by the field strip's height (`live-view.tsx:740-754`), so the tabs move.
  - Fix: "PLAYS 1 · 1st" on the label, and the field strip below the tabs.
- **[P2] The Games tab still folds six games into one line (30)**, although it has the full height and the intent said the lines "open in place now they have the room".
  - Fix: list all six open, as one connected panel.
- **[P2] The tabs are 40 px tall, and the value is uppercased to "1ST".**
  - On Tonight and Games the chat's input stays on screen, so you can type into a room you can't see.
  - Fix: tabs at 44 px, with normal case on the value. Hide the input off Chat, or switch to Chat on focus.

**DESIGN.md breaks**
- The tabs are under 44 px.
- The You row's yellow fill and Score it are on one screen (30): two yellows.
- The needs-you dots carry an `aria-label` on a role-less `<i>`, which screen readers won't reliably announce.

## Shared across A, B and C

- **[P1] A covered result in the chat opens nothing.**
  - The covered divider's tap still calls `sp.widen` and `setCoverOpen` (`watch-along.tsx:1879-1882`).
  - In A and B, Tonight's feed lives in a closed sheet; in C, on an unselected tab. "Hold to see" from the chat is dead in all three.
  - Fix: the tap opens Tonight's sheet (C: switches to Tonight) with that line's cover open.
- **[P1] The orange wall** (pre-existing, but the round's job is the chat):
  - About twelve saturated `#ff4500` badges per screen are the brightest thing in a dark room, and close to Live Red.
  - Riley's "Called it!!" gets a quiet box while Reddit gets the flags.
  - Fix:
    - Show the sub's badge once per run of lines from the same sub, as the quiet tag with a small orange dot.
    - In sports, colour each sub's tag with its team's field (r/eagles teal, r/nyjets green) so the side reads at a glance.
    - Let the couch's lines be the louder voice.
- **[P2] The vote marks waste height and look broken.**
  - Wrapped onto their own line, they make about half the Reddit comments two lines tall.
  - Below 5 votes, the mark is a bare "▲ ↗" (10, 17), which reads as a render glitch.
  - The link is about 40 by 37 px, under 44, and a mis-tap sends you out to Reddit with no way back.
  - Fix:
    - Put the mark in a fixed right column (about 44 px), with the count only from 5 votes.
    - Below 5 votes, show the arrow-out alone.
    - Make the badge and the mark one tab stop, not two.
- **[P2] The source filter takes its own row of about 36 px** in A, B and C (12, 21, 29), while sports puts it at the foot.
  - Fix: float it over the chat's top right on the glass, as Today does, so it costs no row.
- **[P2] The sports bar's position tick is Chyron yellow (17, 25, 34)**, where the show's is white: yellow marking where you are.
- **[P3] Accessibility:**
  - There is no live region for a chip's or a tab's change, and the chip's label leaves out its "+N".
  - The chip scroller has no label.
  - The tablist has no `aria-label`, `tabpanel` or arrow keys.

## Spec against render

**A**
- Only the 22 px mark carries the game's colour; the chip itself is the panel.
- The cast chip has two faces at 26 px, not three at 24.
- Names are 10.5 px, not 11, and the streak's unit is inline at 10 px.
- There is no half chip or count, and the fade is always on.
- Changed chips move first, but with no "+N", no "Now 1st" and no 300 ms move.
- The moment line is truncated, at 14 px.
- A chip opens a stack, not its game's card.
- Sports' row 1 shows "Q1", not the clock, and has no Plays at its end.
- Sports' third door has no place and opens Plays.
- The chat's moment divider is still the thin line, not the richer one the intent promised.
- The call taking row 2, and the empty stages, were not exercised.

**B**
- The moment card is a lifted plate with no stage edge and no line about your games.
- Sports has a strip of doors instead of the score-bug sheet, and no scoring-play card at 7 to 3.
- The ribbon is 36 px.
- The call card was not exercised.

**C**
- No dot and no "+N" on Games after a score.
- The Games tab is still folded.
- Tonight's count looks like a total, not the moments you haven't looked at.
- Sports' Plays tab was not shot.

## Anti-patterns

- The sideways stat-pill row (A) and the ribbon (B), category furniture with none of Prime Time in it.
- A fade used as decoration that pretends to be a signal (A, B).
- A door labelled "Your games" that opens Plays (A sports).
- A pane that takes over on its own (Today 07).
- Primary state hidden behind a tab (C).
- Empty rooms that read as "still loading" (C 31, every sports frame).
- Plate cards sitting in a chat log (B).

## Cognitive load

Eight checks: single focus, chunking, grouping, hierarchy, one thing at a time, four choices or fewer, working memory, progressive disclosure.

| Layout | Failures | Which fail | Load |
|---|---|---|---|
| Today | 6 of 8 | single focus, grouping, hierarchy, one thing at a time, choices, working memory | High |
| A · dock | 3 of 8 | hierarchy (the orange wall), choices (6 targets above the chat), working memory (two-letter marks, hidden games) | Moderate |
| B · stream | 4 of 8 | grouping (scoring mixed into chatter), hierarchy, choices, working memory | High |
| C · tabs | 2 of 8 | hierarchy, working memory | Moderate |

C's low load is bought by hiding the standing.

## The night's emotional journey

**A moment landing:**
- Today: loud, but it hijacks the top pane.
- A: flat, a silent reorder.
- B: the best landing, gone within a minute in a busy thread.
- C: barely perceptible.

**The night's two biggest beats, unseen.** In no frame does a call wait or a place change (Alex from 2nd to 1st). The walk needs both before any layout can be approved.

## Persona red flags

- **Alex (impatient, the walk's persona):**
  - A hides half his games with no count (12).
  - A chip opens a stack he has to scroll (13).
  - In sports, "Your games" opens Plays (17).
  - In C, every check costs a tab and a tab back.
- **Casey (one-handed):**
  - Every new summary sits in the top quarter, the hardest reach at 844.
  - B's chips are 36 px and C's tabs 40 px.
  - The vote links let a mis-tap eject her to Reddit.
- **The couch glancer (2 to 3 seconds between scenes, in the dark):**
  - The eye lands on orange badges, not on "1st".
  - In sports, every new layout leaves a void that reads as broken.
  - A "1st" that hasn't changed in forty minutes is a number nobody reads. Only the change is worth the glance, and today only Today shows it.

## Minor observations

- The cast chip says "13 IN" while the game line beside it says "2 of 4 still in" (10): two different "in"s side by side.
- The tracked caps in the chips and doors are normal-width, not `type-caption` condensed: a fourth voice. The pattern exists elsewhere on the screen.
- `FoldCard`, inside A's and B's sheets and C's Games tab, animates `grid-template-rows` and has 12 px corners (pre-existing).

## The verdict

A, the dock, with B's moment card folded into the chat. It is the only layout that keeps your places and the newest moment in a fixed region, and the scores agree (26 against 25, 23 and Today's 22). It isn't ready: its two P1s (the 6-games-as-3 row and the silent change) are exactly the round's two promises.

The fixes, in order:
1. **A, 12:** replace the fade and sideways scroll with three flexing game chips plus a "+N MORE" token; keep the order stable.
2. **A, 16:** show the change on its chip ("+1.5" in win-green for 8 s, the number rolling) and in row 2 ("Eric won Reward · LL +1.5").
3. **A, 17 (B 25, C 34):** sports gets a 56 px compact field strip as row 1, and a "Pick'em 1st" door that opens your games, not Plays.
4. **A, B and C:** a covered result's tap in the chat opens Tonight with its cover open.
5. **B, 24 folded into A:** the chat's moment divider becomes B's card, plus the line about your games.
6. **Shared, 12, 21 and 29:** the Reddit badge once per run as a quiet tag; the vote mark in a fixed right column with no bare "▲ ↗".
7. **A, 13:** a chip opens its own game's card in a sheet titled with its name; your row gets the white mark, not yellow.
8. **A, 10 to 12:** drop the truncated names, set the place at 26 px, give each chip its game's colour as a 3 px foot edge, and move the cast chip to the end.
9. **A:** the call's Answer as a Control Edge small action (one yellow); no mark in gold or red-pink; nothing under 11 px; no count-roll on mount.
10. **The walk, route l:** add a place change (2nd to 1st) and a waiting call, then shoot A again.

## Questions for the user

1. **Sports' field strip:** keep it on screen as a compact 56 px row of the dock (the void in 17, 25 and 34 says it's free early), or only in the Plays sheet?
2. **Six games in one row:** three chips plus "+3 MORE" (stable and countable), or a sideways scroll with a visible half chip (every game reachable without a tap)?
3. **Reddit's loudness:** quiet the badges (one per run, a quiet tag) so the couch is the louder voice, or keep Reddit's own orange on every line?
