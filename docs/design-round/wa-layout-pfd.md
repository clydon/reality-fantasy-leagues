# The watch along's layout round: Perception-First Design (solve), 2026-12-19

Mode 2, on the three structures in [wa-layout-intent.md](wa-layout-intent.md).

## The problem

Someone watching TV with the couch glances at the phone for two or three seconds between scenes. They want to read what people are
saying (the couch and Reddit), and now and then to know where they stand and what just got scored, without a tap. Today the top half
grows with every game, so the chat they came for shows two or three lines.

## The layers, bottom up

**Foundation (attention is on the TV).** Constraint: the phone gets divided attention in short glances; the eye lands where it last
was, or on the largest change. Violation: today the region you look at (the chat) moves and shrinks as the top grows, and a scored
moment's change appears in a different region from the one you were reading. **R1: the chat holds a fixed place and size through the
night, and the glance-regions never move.** Citations: Wickens (2002) for divided attention between a primary display and a secondary;
Simons & Chabris (1999) for changes missed outside the attended region.

**L1 (preattentive).** Constraint: in a glance only a few features pop out (colour, motion, size, position). Violation: every game line
today has the same weight as the feed's lines and the chat's, so "my place" has no feature of its own; a change animates inside a
stack that may be scrolled away. **R2: your place in each game is one preattentive token (a large numeral on its game's colour), and
a change is signalled by motion on that token, in a region that's always visible.** Citations: Treisman & Gelade (1980) for single-
feature pop-out; Healey & Enns (2012) for preattentive features in displays.

**L2 (working memory and load).** Constraint: about four chunks at once; a glance can't hold a list. Violation: a fold line a game is a
row of five facts each (mark, name, fact, place, small total, chevron); at six games that's thirty items before the chat. **R3: the
non-chat summary is at most two rows, each a single kind of thing (places; the newest moment), and a count beyond what fits is one
token, never more rows.** Citations: Cowan (2001) for about four chunks; Sweller (1988) for extraneous load.

**L3 (meaning and the casual reader's model).** Constraint: people read the chat as "what's happening" and the night's scoring as
"what's happened"; one model for each. Violation: B blends them, so "what's happened tonight?" means scrolling back through Reddit;
C separates them so far that the standing leaves the screen. **R4: the newest scored moment is legible in one line without scrolling,
and the full night is one tap from that line; the chat may also carry a moment at its time, but never as its only home.** Citations:
Norman (1988) for conceptual models matching the display; Nielsen (1994) for recognition over recall.

**L4 (decision and action).** Constraint: the action at hand changes (answer a call, score a moment, reply); a due action must win
the glance. Violation: a waiting call today is an outlined card at the top of a pane the chat may have been dragged over. **R5: a
waiting call or a due pick takes the summary's moment line (the same fixed place) until it's answered, and the foot's controls never
move.** Citations: Fitts (1954) for fixed targets at the thumb; Hick (1952) for one action at a time.

## R1 to R5 (all of them, before any proposal)

1. The chat holds a fixed place and size, whatever the count.
2. Your place is one preattentive token a game; a change moves that token, where it's always visible.
3. The summary is at most two rows, one kind of thing each; the overflow is a token, never rows.
4. The newest moment reads in one line without scrolling; the night is one tap from it; the chat can echo it, never be its only home.
5. A waiting call takes the moment line's place; the foot never moves.

## The solution that meets all five

A fixed two-row dock above the chat: row 1 a sideways row of chips, each a game's colour with your place as a large numeral (the
cast's chip first on shows, faces with who's still in; sports: the last play as one line); row 2 the newest moment as one line ending in
its count, replaced by a waiting call when there is one. A change counts the chip's numeral and lights it, in place. The chat below
never resizes. The chat also carries each moment at its time as a richer divider (the stage, who, what it did to your games).

## The three tested

| | R1 fixed chat | R2 place token | R3 two rows | R4 newest moment in one line | R5 call takes the line |
| --- | --- | --- | --- | --- | --- |
| Today | no (grows) | partly (a number in a row of five) | no | no (under the games) | partly |
| **A · The dock** | **yes** | **yes** (chip numerals) | **yes** | **yes** (row 2) | **yes** |
| B · The stream | yes | weak (text ribbon, no colour token) | yes (one row) | no (scrolls away in a busy thread) | partly (in the stream) |
| C · Tabs | yes | no (the label's best place only) | yes | no (behind a tab) | partly (a dot) |

**A meets all five.** Changes to make it so: the chips carry the game's own colour and a numeral at least 20 px; the overflow at 4 to
8 games scrolls sideways with the changed chip pulled first (never a second row); row 2's count is the night's, tapped into the
feed's sheet; the moment's divider in the chat is the richer line.

## The gap

None of the three gives sports' field strip a home in the first view. A puts it in the Plays sheet; football watchers may want it on
screen. The score bug carries possession, which meets R2 for the score; the field's position is a sweat's want, not the casual
glance's. It's left to the user's pick (wa-layout-intent.md's open questions).

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
