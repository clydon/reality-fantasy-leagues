# What do I do, when's it due, where do I go: the spec (Intent, 2026-12-23)

> For docs/PLAN-games-due.md part 3. The before is measured: seven moments by five ways in on what's live (scripts/dev-test/forgetful-walk.js). Structure only here;
> what the eye meets first is the next section's (PFD), the look the one after (Impeccable). Nothing goes live before the user has seen it.

**The job of every screen, once:** the thing to do, its time, and the one tap that opens it. Then the numbers.

**Who:** Josie, the Fan Who Forgets. She arrives from a push, from Home, or because she's watching. She reads the biggest thing and taps it. The Tinkerer opens the same screens and must find every number he has now.

## What the walk found (the before)

| | |
|---|---|
| **The time is missing at the door** | Home says "Pick who stays · Pool Party" with no time, and "Wed 8 PM" over it on the Wednesday. The push says "before you watch" and no time. |
| **One thing, five names** | "Pick who stays", "Who survives Episode 6?", "No pick yet", "1 to set", "Lineup 1 short". |
| **The first card isn't the one that's due** | The Games tab opens on Couch Cup, with nothing to do; the pick is under the fold. With ten games the tab is 3,300 points long, and the due ones are scattered through it. |
| **The next one doesn't come** | From the Games tab, saving brings the next (5 taps for two). From the push, Home and Tonight it says "Saved. Something's still open.", closes, and puts "Want a nudge?" over the page: 7 taps, and she has to find the second herself. |
| **A tick over something due** | Tonight says "All set" with four of ten games still waiting (questions, bets and calls aren't on its list), and "All set" with a padlock over a pick that was missed. |
| **Behind, sent to the wrong episode** | "Ep 6: pick who stays" opens Episode 5's picks. |
| **Missed isn't said** | Home, Tonight and the Games tab say nothing. The game says "Change it until you start watching" over "Picks are closed". |
| **Optional looks like the rest** | "Add/drops open after Ep 6 · How" is on every team's card every week, in the same place and size as a move. |

## One answer, one wording

A move is said the same way from the push to the button that opens it: **the verb and the thing** ("Pick who stays", "Set your lineup", "Replace Ana", "Place your bets"), then, quiet, **the game and its time** ("Pool Party · by 8 PM tonight").

- Never a state in the title ("2 of 3 starting", "Lineup 1 short", "No pick yet"). What's missing goes on the quiet line: "Lineup League · 1 place empty · by 8 PM tonight".
- The time is the time it stops being hers. Today it's "by 8 PM tonight"; another day "by Wed 8 PM"; when it only locks as she watches, "before you start watching".
- The save button says "Save". What's still missing in that sheet is said over the grid, never on another game's button.

## The states, in one place (the strip, under the show bar, on every tab)

| State | Title | Quiet line | Mark |
|---|---|---|---|
| **Due** | Pick who stays | Pool Party · by 8 PM tonight | yellow |
| **More than one** | Pick who stays | Pool Party · by 8 PM tonight · then 1 more | yellow |
| **Done** | All set for Ep 6 | Change anything until 8 PM tonight | a tick |
| **Nothing yet** | Nothing to do yet | Your Ep 7 pick opens after Ep 6's results | none |
| **Behind** | Then pick who stays | Ep 6 · once you've watched Ep 5 | none; the yellow is Watch Episode 5 |
| **Missed** | No pick for Ep 6 | It closed at 8 PM · your next opens after the results | a padlock, never a tick |
| **Nothing asked at all** | Nothing to do before Ep 6 | | none |

## The flows

**From anywhere to done.** A tap on a due move (the push, Home, Tonight's list, the strip, a card) opens that move's own sheet, and the next due one follows it, on the screen she started from. That's the moves run the user asked for on 2026-12-19; today three of the five ways in go round it.
Last one saved: "All set for Ep 6". "Want a nudge?" waits until then.

**The Games tab, top to bottom.**
1. **To do.** The strip, opened: the same tag, title and line, and under it one wide button that says the move ("Pick who stays"). More than one: the rest are named in one line, and the button starts the run. Nothing due: the strip as it is on every tab.
2. **If you like** (below), one line, when there's something.
3. **Your games.** Three or fewer: the open cards, as they are, whatever's due first. Four or more: a line each: the name, the place, how far from first, what the last episode gave. A tap opens that game's card in place, one at a time; its name still opens its page. A game with something due carries the dot and its verb.
4. What ended, the couch's games to join, Start a game, each episode's extras, Finished games: as they are.

**Tonight, the hour before it airs.** Watch Episode 6 can't be opened yet; the pick can be made now. So what's due comes first, and the button that opens at 8 follows. From airtime, Watch leads, as it does today.

**Behind.** Watch Episode 5 is the thing to do, with Seen it beside it (one tap says which). What waits after it is said, never ticked. A push for somebody behind says to watch first and opens Tonight, never a sheet of another episode's picks.

**Missed.** What happened, in plain words, once; what's next. No blame, and no button that can't do anything.

## If you like

One line, under what's due, for everything she may do and lose nothing by leaving: **"If you like: swap a player · until Tue 8 PM"**, with an × to put it away.

1. **The same thing can be either.** A place empty is due (yellow, "Replace Ana"); a full team is "if you like". The engine already tells them apart.
2. **Put away** means gone from every page for that window, on her account, with Undo. The game's own card and its Waivers page still have it. The next window brings it back; becoming due brings it back at once.
3. **It stops by itself.** Three windows in a row put away and none used: it stops coming up. Using one, from the game's page, starts it again. No setting.
4. **One line, never a stack.** Two or more: "2 if you like: a swap and this week's trivia"; the tap lists them, each with its own ×; the line's × puts them all away. Trivia and calls only for somebody who's done one on the show, or whose couch has done this one.
5. **Never a push,** a number, a dot or the yellow.
6. **Somebody who uses them** gets the reason in the same line: "3 free have more points than Devin".

"Add/drops open after Ep 6" goes from the closed card: it asks nothing and can't be done yet. It stays on the game's Waivers page.

## The push

One for everything due that night on a show, a day and two hours before, in the strip's words, questions, bets, trivia games and calls included (BACKLOG 860). It opens the first and the rest follow.

| | Title | Body |
|---|---|---|
| One | Pick who stays · 1 hour left | Survivor 51 · Pool Party |
| Two or more | 2 things to do · 1 hour left | Survivor 51 · Pick who stays, then set your lineup |
| It locks as she watches | Pick who stays before you watch | Survivor 51 · Pool Party · Ep 6 is on in about an hour |
| Behind | Watch Ep 5, then pick who stays | Survivor 51 · Pool Party · Ep 6 is on in about an hour |

## Left out, and why

- **Renaming or moving a tab, a new "To do" tab, a list of everything due across shows:** the user isn't sold on bigger changes. A bigger one would add a single place for somebody on four shows; Home's plate and "Also ..." do that job today.
- **The game's own page and the reveal:** others' tonight. The page's "Change it until you start watching" over "Picks are closed" is listed for them.
- **A day for the next pick** ("opens Thursday"): results come when they come, usually the same night. The episode is what's sure.

---

# What the eye meets first (Perception-First Design, solve, 2026-12-23)

**The problem.** At ten past seven somebody who forgot is holding a phone with fifty minutes left. She'll give the screen about five seconds. What stops her: the thing to do is the same size as things she can't do yet, its time is somewhere else, and after she's done it the screen doesn't say so.

| Layer | The constraint | What breaks it today | Requirement |
|---|---|---|---|
| **Foundation: what she can hold** | About four things at a time, fewer when hurried | Ten cards of five facts each; two on a screen | **R1.** The first view holds one thing to do. Everything else is one line, or below. |
| **1: what's seen before reading** | One odd colour is found at once whatever's round it; two compete | Watch Episode 6 (white, the widest thing, and shut until 8) outranks the yellow pick under it | **R2.** One yellow a screen, on the thing to do now, and nothing bigger that can't be tapped. What's optional has no fill and no colour. |
| **2: what belongs together** | Things near each other and in one frame are read as one | The move in the strip, its game a scroll away, its time in the bar over it or missing | **R3.** What, when and which game in one frame, in that order, and the button inside the frame. |
| **3: what it means** | The same thing said the same way is recognised; said five ways it's worked out each time. A tick that was wrong once isn't believed again | "Pick who stays / Who survives? / No pick yet / 1 to set"; "All set" over four open games | **R4.** One wording from the push to the button. A tick only for something she did. |
| **4: what she does** | A choice costs time for every option; an action that ends with nothing said is done again, or not believed | Saving leaves her on a page with a question about notifications over the next thing to do | **R5.** One tap from seeing it to doing it, the next one brought to her, and an end that says it's the end. |

**Citations:** R1 Cowan (2001) on four chunks; Sweller (1988) on load. R2 Treisman & Gelade (1980) on a single odd feature; Wolfe (1994) on guided search. R3 Wertheimer (1923) and Palmer (1992) on nearness and a common region. R4 Reber, Schwarz & Winkielman (2004) on fluency; Lee & See (2004) on trust lost to one false alarm. R5 Hick (1952) on choice; Zeigarnik (1927) and Kahneman's peak and end (1993) on being finished.

**The first phone view, 390 by 844:**

| | Must be there, in the order the eye takes | Must not |
|---|---|---|
| **The Games tab** | 1 the yellow tag and the verb · 2 the game and its time · 3 the button, at 390 wide by a thumb · 4 how many more · then the first of the games | a second yellow; a line about something that isn't open yet; more than one open card when there are four or more |
| **Tonight, before it airs** | 1 the episode and its time · 2 what's due · 3 Watch Episode 6, opens at 8 | the shut button over the open one |
| **Home** | 1 the show · 2 the verb · 3 the game and its time | a time said two ways |
| **The push** | 1 the verb · 2 how long · 3 which game, first in the body | "your moves", a count of slots |
| **Nothing due** | 1 that there's nothing · 2 what opens the next one | a tick, a button |

**For the data lover, ten games.** All ten names, places and gaps in one screen and a half (it's eight screens today), and any one of them a tap from its whole card. R1 is what serves him too: he compares places across games, which needs them in a column.

**Checked against the spec:** the opened strip meets R1 to R5. Keeping the strip *and* a due card under it fails R2 and R4 (the same words twice), so the Games tab has one. "If you like" as a card fails R2; as a line it passes. A list of every due move, each with its button, fails R1 and R5: only the first has one.

**The gap neither covers:** she's done, closes the app, and has to remember again next week. Only the push does that, so the end of the last save is where turning it on is offered.

---

# The look (Impeccable, shape, 2026-12-23)

> Operate mode, inside the committed look (DESIGN.md, Prime Time). Nobody to interview tonight: the brief and the user's own words stand in, and what I assumed is marked.

- **Job:** she arrives with five seconds and one question. The Tinkerer arrives with ten games and wants them side by side.
- **To do, on the Games tab.** The strip opened, one plate in the strip's own place (`bg-plate`, 3px corners, 12px in from the edge). First line: the quiet slanted tag "Ep 6", then the game in the ink and its time beside it. Then one yellow button, the full width, 52 high, whose words are the move: "Pick who stays". The verb is said once, on the thing you tap: a title over a button with the same words is the same fact twice. The yellow moves from the tag to the button: one yellow.
  More than one: a quiet line under the button, "Then set your lineup · Lineup League"; past two, "Then 8 more: Lineup League, Bank Night and 6 others".
- **Every other tab** keeps the strip as it is, with the same words: the verb, then "Pool Party · by 8 PM tonight".
- **A line a game (four or more).** One panel with hairlines, never ten boxes. Two columns on the right with small heads, "Ep 5" and "Place", so the numbers line up and can be read down. A row: the name; under it how far from first; what Ep 5 gave; the place in the italic numeral; a small arrow that turns. Due: the needs-you dot before the name, and the verb leads the second line in the ink. 60 high at least, and it grows before it cuts. A tap opens the game's own card under its row, in place, and closes the one that was open.
- **If you like.** A line of words, not a box: no fill, no colour, no icon. Muted "If you like:", then the thing in the ink, then until when; an × in a 44 target at the end. It stands where the eye goes after the plate and never moves what's under it as it loads (it's drawn with the games, or not at all). Put away, it goes and the toast has Undo.
- **Tonight before airtime.** The same parts in the other order: what's due, then Watch Episode 6. Nothing new is drawn.
- **Motion:** the row's card opens as the card's own night does (a 200 ms fade); reduced motion shows it. When the last move is saved the strip's own settle plays.
- **States:** nothing due (the strip's line), nothing yet, behind, missed, one game, three, four, ten, thirty; 390 and 320; text at 200%.
- **Assumed:** four is where cards become lines (the brief's number); finished games fold to one line once there are two or more.
