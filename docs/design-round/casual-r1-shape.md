# Round 1, a sport is a show: the shape

The build brief for [casual-r1-spec.md](casual-r1-spec.md) under [casual-r1-first-view.md](casual-r1-first-view.md)'s R1-R5
and M1-M5. Mode: Operate (a fan checking in), with one authored moment per view.

## Job and proof

A fan sees what's on for their teams and their friends' teams and calls a game in one tap. Proof is real: ESPN's Week 12 (Broncos
at Steelers live, Thanksgiving's finals, Sunday to come), the NFL's standings as of 2026-11-27, the Steelers' season by week, and
the Yankees' June 2027 (Orioles, June 8-10) and June 2026 (Guardians, won 2-1 by Cleveland). The couch is the test couch (alex
the Eagles, Sam the Cowboys, Jordan the Giants, Riley the Jets; you the Steelers) until the user says otherwise.

## Direction: one structure, two crafts

Both variants share the structure, the words and every part. They differ only in craft, so the user can choose the craft
without re-deciding the page.

**A, Lower Third as it is.** DESIGN.md unchanged: Night ground, white plates only for your move, Archivo condensed caps for names
and numbers, one yellow, team colours as tags (the mark, a stripe), flat sections under quiet headings, hairlines. Motion is
feedback only (a pill fills, 150-300 ms).

**B, Lower Third, live.** The same tokens with motion as a data channel (M1-M5). The authored moment per view:
- **game day:** the live card's win-probability line (ESPN's per-play chance, a Small add) draws in behind the score in 700 ms,
  then holds; at rest only the live dot breathes;
- **a call:** the pill fills from the touch point (a clip-path circle, 260 ms), and the couch's split grows out of it;
- **the team list:** each row's win share draws as a hairline bar, staggered under 600 ms total, then still;
- **the calendar:** series stripes draw left to right across their days (stroke reveal), and the next series to play keeps a
  slow shimmer at rest;
- **Start a game:** each length is drawn to scale as a bar of its real time (one game a dot, the season the full line), so
  "shortest first" is seen, not read.
- **the header:** football's yard lines drift behind the league's name at under 10% contrast (the only ambient motion, M2).
Reduced motion: every end state at once; the pill's fill and the split stay (they're feedback).

## Parts

- **Game card:** panel, 4px radius, no shadow. A top line (day · time · channel, or the live clock and down, or Final), then two
  rows (away above home): mark, name in 19px condensed caps, record muted, score right in 26px tabular (44px when it's the
  page's dominant element), and the side's pill. ESPN's chance: a 2px stripe under the name in the team's colour, its length the
  chance. The line in words under the rows ("Broncos by 4.5").
- **Pill:** 44 px tall, 88 px wide, outlined in Control Edge, the side's short name in 15px caps. Yours: bone fill, ink text
  (the turn pills' "you"). With calls: the count and up to three faces under the pill. Locked: no edge, the split only.
- **Nameplate:** a 20px face (photo, or the initial on the person's colour) and the first name, 13px. A team row holds up to two,
  then "+2".
- **Section heading:** 15px condensed caps in Dusk Muted, a count or a fold on the right. No boxes.
- **Calendar day:** 52 px square, the date top-left in 11px, the opponent's xs mark, the time in 10px or "W 2-1". Home days are
  Night Panel Raised, away days the ground with a hairline. A series is a 3px stripe under its days in the opponent's colour,
  with its name above the week ("Orioles · 3").

## Scope

Fidelity: a standalone HTML mock (`.impeccable/mocks/casual-r1/`), frames shot at 390 by story-mock.js, data from
`scripts/dev-test/mock-sports-data.js`. Untouched: the hub, the strip, Tonight, show pages, the bottom tab bar's look. Anti-goals:
odds or money words, more than one yellow, a calendar a casual can't read at arm's length, a card per suggestion.

## Calls the builder must not invent

The open questions in the spec (pills start a game; the real couch; four tabs) stay defaults until the user answers.
