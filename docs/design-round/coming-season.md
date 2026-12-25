# The page of a season that hasn't started (2026-12-23; PLAN-show-library.md, slice 4)

**Built 2026-12-23** on `show-library`, on the user's yes ("yes, build the countdown page"): src/new/show/tonight/coming.tsx, src/lib/game/coming.ts,
`scripts/dev-test/check-coming-season.js`. A show's Tonight from the day it's added until the day it premieres. A sport keeps its own.
What it is today, at 390: "PREMIERE · FRI JAN 8 8 PM" and "You haven't started" over the art, one box for Episode 1 saying the date again, then Watch
along ("Opens Fri, Jan 8"), Plan it, a bingo card that comes later, the cast, and Start a game last, two screens down. With nobody announced it still
says "Or draft a team from this cast", and offers a Survival Pool to a show whose rules don't fit one.

## The spec (Intent)

**The page's one job:** get you and your couch ready for night one: when it is, who's in with you, which game, and what you can already guess.

**Four questions people bring**, in order: When does it start? Who's in it? Who am I watching it with? What are we playing?

| Situation | What leads | Then |
| --- | --- | --- |
| People announced, no game | The countdown; Ready for night one, its button Pick a game | The people, with faces |
| Nobody announced | The same; the button is still Pick a game | "Not announced yet", and what holds until they are |
| A game made, waiting on you | The countdown; the button is the game's own next thing (Draft your team, Make your first guesses) | The people |
| All ready | The countdown; no button | The people, then what's on the night |
| Just watching | The countdown; the couch and the night, nothing undone, no button | The people |
| Not on your shows | The countdown; Add to my shows | The people |
| No date yet | "Coming" and "No date yet" where the countdown goes | The same page |
| The day itself, an hour before | Today's Tonight takes over, as it does now | |

**Ready for night one**, three things, each said once, a tick when it's so:
1. **The couch:** who's added it. Opens who's in and the link to send.
2. **A game:** its name once there's one. Opens Start a game, or the game.
3. **First guesses:** what can be answered before anybody's met: the game's yes and no questions, its counts. Only when a game has some.

**Somebody who only watches** (the main session, 2026-12-23: more care for people who only watch): under the button, quietly, "Just watching". Then the list is the
couch and the night, both said and nothing left empty, and no yellow. It's kept for the season, for them alone; "Play along" in the same place undoes it. Somebody
on the couch starting a game says so in the people's row, as anywhere, and doesn't bring the empty circle back.

**The picture belongs to the season.** The season's own art, else the show's logo on its colour: never a wide picture from years ago with somebody in it who isn't.

**What a game can do with nobody announced** (tried on a real copy, 2026-12-23): any game that fits the show can be started, and gets its people the day
the season does. A Prediction Sheet's questions can be answered now, all but the ones about a person. A draft waits for its people. So Start a game says
which on each: "Play it now" or "Draft once they're announced", and the game's own page says "Waiting for the contestants" and not "Set up the draft".

**Deeper:** a person opens their sheet; the couch, its people; "How it works", the rulebook. **Left out until it means something:** the season strip (one box
that repeats the date), "You haven't started", Watch along (the day), the bingo card (the week). Plan it with the couch stays, last: it's how a couch agrees
to watch together.

**Honest while nothing's known:** "We'll put them here when the show says who" is true (our bot asks every three days from 45 days out). No "soon", no count of
people, no guess at when.

## The first view (perception)

- **R1, one thing first:** how long until it starts is the biggest thing on the page, one number, one line. The date and channel sit under it, once.
- **R2, one yellow:** the next thing that isn't ready. When all three are, none.
- **R3, three things, not eight rows:** the ready list, its people, the night. A row that can't be used yet isn't there.
- **R4, done and to do told apart without reading:** a filled tick or an empty ring, never a colour alone.
- **R5, faces in the first view:** the top of the people's grid shows above the tab bar at 390 by 844, so it's plain there's more.

Five seconds: "16 days; Sam and I are in; we need a game."

## The look (Impeccable, shape)

The app's own world, dark. The art and glass bar stay as Tonight's; the countdown takes the title's place at the title's size and the art band shortens to its
content, which is what brings the button and the faces up. The ready list is three plain rows on one card, the button under them inside it. No new colour, no
dashes, no hourglass, no drawn calendar.

**Words:** "In 16 days" · "Fri, Jan 8, 8 PM on MTV" · "Ready for night one" · "You and Sam" · "No game yet" · "Pick a game" · "Nobody's been announced yet" ·
"We'll put them here when the show says who. You can start a game now: it gets them the same day."

## Decided

- When the people are announced, a couch whose game was waiting to draft is told once, and nobody else (the main session, 2026-12-23).
- The user's yes to the page as drawn (2026-12-23). The sheet and the real page: `~/.gys/library/sheets/coming-season.png`, `coming-season-built.png`.
