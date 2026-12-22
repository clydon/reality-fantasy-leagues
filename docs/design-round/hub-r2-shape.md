# The hub, round 2: the look of three directions (Impeccable shape)

## Job and audience
A phone in a dark room or at a kitchen table, for ten seconds, by someone who watches with two other people. Mode: Read (who's where,
what's next), with one Operate moment (what I owe). The content is hub-r2-intent.md; the first view's five requirements are
hub-r2-pfd.md. Success: they can say what's next, where the others are and one thing that happened, without scrolling twice.

## The world
Prime Time as committed (DESIGN.md): Night ground, one family in three voices, content brings the colour, yellow is the one move, white
is yours, cuts lean forward. It isn't reopened. What this page adds to it is one thing: **the couch's people are drawn large.** Faces are
36 to 64 px here, where every other screen has them at 20 to 34.

## The three compositions

| | First viewport (390 by 844) | Signature |
| --- | --- | --- |
| **1. The week** | The next night, edge to edge: the show's art under its wash; on its left foot the date set like a calendar's page ("MON" over a 72 px italic "16"), the show's name and hour beside it; along its foot the three people, each a face, a name and "Ep 5". Under it what I owe. Then the first rows of the nights. | **The date column.** Every night on the page, ahead or behind, hangs from one column of large italic dates down the left edge, with "Today" ruled across it. |
| **2. Who's where** | The couch's name, then the board: three faces at 56 px with names over three columns; each show a band of its own art 84 px tall with its name and next hour at the left and three figures across. My column is the `chosen` lift with the white rule. Under it what I owe, then the first person's card. | **The board.** It is the couch as a scoreboard, and the figure in each square is an episode. |
| **3. What happened** | One line of the next nights, a cell a show. What I owe. Then the story: the faces of who left, side by side and edge to edge, 300 px tall, the headline set across their foot; who's seen it; what the couch said. | **The cover.** The show's people at full size, one night's news in one line, and the couch's own words as its caption. |

## Parts all three share, built once
- **The mark:** "Ep 8" in the italic figures. Behind is muted, with "2 behind" in words. Not started is "Not yet". Hidden is nothing.
- **What I owe:** one plate, its tag in chyron, the count and the shows in words, by when. Two moves are one plate.
- **Talk:** a face, a first name, the words on the panel, or the GIF whole. Never more than two an episode here.
- **Closed:** an episode I haven't seen. Its art under the `held-hatch`, "Jordan and Casey have seen it", "3 messages wait", Watch.
- **The number:** one figure in `type-score` at the size of a face, its sentence beside it, the person it's about. Opens that stat.
- **The couch so far:** one panel, a column a person: titles, couch points, then my games in one line.
- **Sports:** the scores strip as built, for someone who follows a league; for the others one line of presence.

## Motion
One moment: when something is new since the last look, a face moves to its new place (the board's figure rolls, a night's face slides in),
once, 420 ms. Nothing plays on a page that hasn't changed. Reduced motion shows the end.

## The first half second
The bar and the page as the phone kept them, at once: times are worked out on the phone, so "tomorrow" is right even from yesterday's
read. A square whose mark changed since then changes in place. On a phone that kept nothing: the bar, the lead's box at its full height
and the rows' boxes, wordless.

## States and ranges
- People: two to twelve. Three is the drawn case. Four fit the board's columns; past four it groups by episode.
- Shows on: none to six. Names up to "The Real Housewives of Salt Lake City" take two lines before they shrink.
- Leavers in an episode: none (Below Deck, the poisoned night), one, two, five. With none, the story uses the show's art or its standout.
- Talk: none is the usual case. A story with no words from the couch is whole: the faces, the headline, who's seen it.
- Hidden people, a league follower, someone new, a finished season, a season with no date yet.

## Interaction
- Everything drawn large opens what it shows (the way-out table in the intent paper). No long press, no swipe needed for anything.
- Every target 44 px or more. A square on the board is 80 by 84.
- "Say something" is a field's shape and opens the show's chat, ready to type.

## Scope
Mocks on the app's own parts and reads, at `/home-lab?d=1|2|3`, answering 404 in production. No production screen changes. The real hub,
its reads and its routes are untouched.

## Anti-goals
- A game's standing on the first screen, or anything that needs a game to make sense.
- A wall of equal cards, a feed that ends in "Show more", a row of icons with no number.
- A second Tonight: no write-ups, no roster, no trivia.
- Closeness that isn't there: no matching scores between people, no streaks.

## Assumed, for the user to correct
- The hub keeps no tab bar, as today.
- "Ep 8" means watched through Episode 8, everywhere.
- The Games button stays in the bar.
