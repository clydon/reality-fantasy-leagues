# A show's Games tab: how we're doing, and what's on

> **Status (2026-12-24): the user likes the page (12:38 PM) and wants the castaways' faces kept in sight, so they're under every game now ([section 4](#4-the-faces)): B, everybody's, is the one to build unless they pick A. Drawn, with a working mock; nothing is in the app.** To match the league's Games tab the user picked the same morning ("Us": [league-games-spec.md](league-games-spec.md), live since 11:23 AM in release 5.13). Story: https://claude.ai/artifact/9mme8kr75nRVdDDq2WjDBG · to tap through: https://claude.ai/artifact/N3RCKwKGt3oiHTQFm57fYb.
> Lab: `src/new/dev/show-games-lab/` (bundled with no server by `scripts/dev-test/show-games-static.js`; `show-games-shots.js` its pictures and its walk; `tests/show-games-lab.test.js` its rules). Today's, on the same couches: `show-games-world.js`, `show-games-today.js`.
> Scope: this tab and what opens from it. The league's tab, the show's other tabs, its bar and a game's own page stay as they are.
> Before it: [what's due, December 23](games-due-spec.md), which stays: what's due first and in one tap, and optional things put away.

**The user, December 24, 7:13 AM:** "I'll go with your recs: go to show, and Us. Also a show's Game tab could look similar, it'll help with symmetry."
**And 12:38 PM, with the mock on their phone:** "Okay I like the Game page changes, but I agree with this 'but those faces are what's fun to look at.'. So idk if there's something that should be done or modified. Also 'Open {Game Name}' visually gets lost, make it more noticeable and or change to 'Open Game Page' or whatever you'd suggest."

**Decided the same day,** after the league tab's builder tried this on a copy of the real couch, where nearly every show game is one person and bots:

| | |
|---|---|
| 1 | On your own against bots it's **How you're doing**, a line a game: your place and what the last episode gave you. No bot is named there |
| 2 | A friend's games against bots are **one line** on your phone: "Jo plays 10 games against bots" |
| 3 | The table says how it goes, small, under Place: **Most 1sts first** |
| 4 | A game's name stands over its column with one game in common as with three, so the table never flips |
| 5 | With four or more in common the order, and you against a friend, count all of them; the table shows the three played last, and All season has every one |
| 6 | What's due is said once, on the plate. A game's own line says how it stands |
| 7 | Whatever's open under a line shuts with the phone's Back before the page is left (B has nothing that opens) |
| 8 | The night's card is there on its day only, from the morning |
| 9 | Real names are 18 to 24 letters, with a word of 11: three short lines over a column, never a cut word |
| 10 | The night's card has one button, "I'm in": a quiet mark that tells nobody. "Ask a friend" is off |
| 11 | A betting game's season line starts from the 500 everybody's given |
| 12 | The faces are always in sight under each game's name, and a tap anywhere on a game is its page |

## 1. What's wrong (seen on this morning's package, 26f70eeed, on three couches)

| They wanted | Today |
|---|---|
| **How Riley's doing on Survivor** | She's on three cards, a different way on each: "+3" on Lineup League's, "5 right" on Pool Party's, "18" on Couch Cup's. Nothing says it once |
| **The same, with four games or more** | Nobody but you is on the tab: a line a game, your own place in each |
| **To say what the page is** | Something to do, then your games, then ways to start one, then things with each episode. It's a list of your own |
| **Who won what** | A card a game, headed with how *you* finished. Who won is in the small line |
| **The couch's games, when you play none** | Each one a whole card, one under another |

What it does well stays: what's due is first and one tap, what's optional is one line with an ×, and everybody's picks are there with their faces. The faces are the show in it, and those pictures (`card-picture.tsx`) are only on these cards and on Play.

## 2. The line a person, on paper

On a league a week is one number: right picks. On a show Lineup League counts points, Pool Party a run of right picks, Bank Night what's in the bank. Three numbers side by side that can't be compared, and can't be added. What every game does have is **a place**: it's what the game's own page, Home and the reveal already say, whatever it was won with.

Four honest lines, on what the app itself answers for the three couches (`show-games-world.js`; every number is the server's, and the games' names are the first drawing's):

| | **A place in each game** | How many we're first in | One game, the rest under it | How many, and last night's points |
|---|---|---|---|---|
| **Survivor, going on.** Three friends, three games, after Episode 5 | You 1st, 2nd, 1st · Riley 2nd, 1st, 3rd · Sam 3rd, 3rd, 1st | You 2 of 3 · Riley 1 · Sam 1 | You 22 · Riley 21 · Sam 16.5 | You 2 of 3, +1 · Riley 1, +3 · Sam 1, +1 |
| **Survivor, finished** | Sam 2nd, won, won · You won, 2nd, 2nd · Riley 3rd, 3rd, 3rd | Sam won 2 · You 1 · Riley 0 | You 62 · Sam 55.5 · Riley 47.5 | Sam 2, 0 · You 1, 0 · Riley 0, −9 |
| **The Traitors.** Ten games, nine with bots, after Episode 3 | the one you share: You 1st, 13 points · Riley 2nd, 12 | You 4 of 10 · Riley 0 of 1 | the same as the first | You 4 of 10, +2 · Riley 0 of 1, +4 |
| **The Challenge.** One game, one friend | You 1st, 21 points · Riley 2nd, 18 | You 1 of 1 · Riley 0 of 1 | the same as the first | You 1 of 1, +8.5 · Riley 0 of 1, +5.5 |
| **Nobody plays yet** | no line | no line | no line | no line |
| *Twelve of you, three games* | 1st to 12th, three times | half of you on 0 | 1st to 12th, once | half of you on 0 |
| **Said out loud** | "Riley's second in Lineup League and first in the pool" | "Riley's first in one of our three" | "In Lineup League Riley's a point behind me" | "Riley's first in one, and got three last night" |
| **Where it isn't true, or says nothing** | how far apart isn't in it (it's small, under the place) | on two couches of three it's 1 of 1 or it counts the bots' games, so your phone and hers disagree. Two people on 0 aren't alike: Riley's finish is third in everything, and it reads the same as coming second in everything | Sam's last in the one it shows and level first in one it doesn't | two kinds of number in one line, and the second is one game's |

**The pick: a place in each game, a column a game.** It's the only one that's true on all three, says how a friend's doing with nothing tapped, and needs nothing added up. Its second line is the game's own number in the game's own words, so a place has its reason beside it ("1st, best run 5").

**One game together is the same line with room to spare:** what the last episode gave you, then your place. That's most couches' first weeks.

**What isn't in the first view, and is a tap away:** what each of you got last episode, in every game ("How Ep 5 went"). A show has a reveal the league doesn't: by the time anybody opens this tab they've been told their night.

## 3. The page, top to bottom

The league's order, so going from one to the other is the same room.

| | The show's | The league's |
|---|---|---|
| 1 | the watch along, once it's on | the same |
| 2 | what's due: its game, its time, one yellow button, what follows. Nothing due: that, in one quiet line. Every state is the strip's own, in its words (due, waiting on a reveal, set, locked, soon, clear), what follows said as the league's says it ("Then pick who stays in Pool Party"); the reveal itself stays in the row under the show's bar | the same plate, for the week's picks |
| 3 | If you like, one line with an ×, when there's something | |
| 4 | **How we're doing:** a line a person, their place in each of our games. On your own against bots, **How you're doing:** a line a game | a line a person, right picks a week |
| 5 | the table's two doors: **How Ep 5 went** · **All season** | This week's games · All season |
| 6 | **What's on**, with **Start a game** beside it: the night we watch together, on its day; then our games by how long each lasts, everybody's faces under each | the same, no faces |
| 7 | How Survivor works, as now | |

**One thing is the show's own: the faces.** The league's list has a picture and a line a game; here the castaways are the picture.

## 4. The faces

Today's cards have them always open, with three games or fewer, and the page is 1,877 px long at 390 (Survivor, three friends, three games). The first drawing folded them all away, one tap down, and that's what the user missed.

| | A | **B** |
|---|---|---|
| **Under each game's name** | yours, by name, with what each scored in the last episode | everybody's, a line a person, yours first and larger, and what that episode gave each of you at the end of the line |
| **Friends'** | under a button with their two faces on it, "Theirs"; the phone's Back shuts them | always there |
| **What a tap does** | the name opens the game's page; the button opens theirs here, with **Open game page** across the foot, filled and centred, so it isn't one more row | **anywhere on a game opens its page.** Nothing opens in between, so there's no button to miss |
| **What it gives up** | seeing friends' without a tap | the castaways' names and what each one scored: those are on the game's page |
| **How long, an ordinary day** | 1,496 px, 20% shorter than today's | **1,475 px, 21% shorter than today's** |
| **The day of an episode** (with the night's card) | 1,712 px, 9% shorter | **1,691 px, 10% shorter** |

**B.** Everybody's faces are there with nothing to open, and a tap on a game does one thing. It's closest to what they called fun, in less room.

- **An arrow only ever means "this goes somewhere".** No arrow on the page opens something in place, in B or in A.
- **A line:** your face at 28 and your people at 34; a friend's face at 22 and theirs at 24. Whoever counted is bright, the bench is faint, and whoever's gone is grey and struck through. The last six of a long run of picks.
- **What the number is** is said once, quietly, over the column in the list's own heading: "Ep 5".
- **How it stands** is on the name's line where it fits, in few words, since the places are in the table over it: "1 ahead of Riley", "Level with Sam".
- **A game with no people in it** (a prediction sheet, bets, calls): the same lines, with a name where the faces would be.
- **More than four of us:** you and the best two, "and 9 more".
- **Not drawn:** the faces inside How we're doing. Each would be about 20 px, three to a place, over the numbers.

## 5. The words

| Word | Is |
|---|---|
| **How we're doing · What's on · Start a game · All season · Tonight · Who's watching? · I'm in** | what they are on a league's tab. "How we did" and "What we played" once the season's over |
| **How you're doing** | the same, where nobody else on the couch is in a game with you |
| **Most 1sts first** | how the table goes, small, under Place |
| **1st in 4 of 10 · Best first** | over your own list: the whole of it in a few words, and how it goes |
| **Jo plays 10 games against bots** | a friend's, whatever they are |
| **Place** | the table's one kind of number. 1st, 2nd, **Level** where everybody is, **Out** once you are, **Won** once it's won |
| **our games** | the ones two or more of us are in |
| **You and the bots** | the heading of your own list, where there's a table of all of us over it |
| **best run 5** | a pool's number: the longest run of right picks so far, which is what it's won by. The app's card says it so already; "5 in a row", its other word for it, sounds like one that's still going |
| **How Ep 5 went** | what each of us got that night, game by game |
| **Seen Ep 4** | under the name of a friend who's behind you. On How Ep 5 went, over their column: "Hasn't seen it" |
| **After Episode 3** | beside the heading, when you're behind what's out: all of it is as of there |
| **Early results** | in the same place, while the last episode's are early (it's beside the heading today) |
| **Show 7 more** | on a couch of more than six, standing where they're missing |

Gone from the tab: Your games (as a heading), The couch's games, Games to join, Also each episode, 3 games · at Ep 3, 6 more games, Join from Ep 9 on a game that's a friend's and bots'.

## 6. What each number means

- **A place is the game's own,** bots counted: the same number as on its page, on Home and in the reveal. Nothing here works out another.
- **Level at the top is 1st, both of you.** Everybody level is nobody's lead: it says Level, and nobody's bright.
- **The bright one is first,** down each column; the rest are quieter. Where a bot stands above any of us, one line under the table says so, since a 2nd with no 1st over it is a question: "Max, a bot, is 1st in Couch Cup."
- **Three columns at most:** the games most of us play, then the ones that last longest, then as they were started. Never by who's ahead, so a column never moves. With four or more in common it's the three played last, in that same order. Every other game is under What's on and on All season.
- **One game in common** is the same table with one column, its name over it, and room beside it for what the last episode gave each of you.
- **The order down the table** is the medal table's: whoever's first in the most of our games, on show or not, then who's second in the most, and so on (`inOrder`); "Most 1sts first, all 4 games" where one of them isn't on show. Being alone in first counts before sharing it, so on a big couch each game's leader is always near the top. It counts places and never adds two games' numbers together. Where that's level too: the first column, then you.
- **More than six of us:** the best four, "Show 7 more" where they're missing, and you.
- **Won** is said once it's decided as far as you've seen, and nobody in it still has to watch: until then it's 1st.
- **Not a column:** a game that's all of you against the show (it has no places), one that hasn't started: they're under What's on, each with where it stands. One with only you and bots is a line of your own list.
- **Your own list** (`Solo`): your place, "of 4" under it, and what the last episode gave you; best first, with "Level" after the 1sts. "1st in 4 of 10" counts places, never points.
- **Nothing is added across games,** averaged or made into a score, on this page or behind it. "Ahead in 2 of 3" is only on the page about you and one friend, where it's who's above whom in each game you're both in.

## 7. What may be seen

- **As of your own episode,** all of it: the places, the order, who's out, whether a game's over, and which nights have a number. The server cuts each game at your mark before it's sent, so there's nothing here to hold back.
- **A friend who's further on** is shown as of your episode, and nothing on the tab says they're further on. (Where everybody is has its own places in the app.)
- **A friend who's behind** has "Seen Ep 4" under their name. Their place is still the game's own. Where moves lock when an episode airs, their night is settled and shows. Where everybody plays at their own pace it isn't till they've watched it (`toPlay`): that night is empty in How Ep 5 went, and their place can still change. Either way it's the same words, because it's the same thing to know: don't tell them.
- **Somebody who doesn't share where they are** has nothing beside them, as everywhere else.
- **What a friend has picked** for the next episode is never here: the faces are the last episode's, as far as you've seen.
- **A friend's own games, on your phone, have no places.** They're at your friend's own pace. Seen from Episode 8, a friend at Episode 3 stands last in games whose next five episodes they simply haven't watched (the server's own answer on this couch: 4th in seven of ten). So that line opens to the games' names, and "Seen Ep 3" is under it.
- **Bots** keep their places and never have a line, and nobody's named on your own list. In a game we share, a bot is named as what it is: "3 behind Max, a bot".
- **Somebody on the couch who plays nothing** isn't in the table, isn't asked, and sees the same page: the table without them, and Join on a game they could join.

## 8. What opens

| Page | Said out loud | What's on it |
|---|---|---|
| **You and Riley** (a tap on her) | "Riley and me, game by game" | how many each of you is ahead in; where you're ahead, where she is, any you're level in, your place at the left and hers at the right; then one episode's nights side by side, stepped through; then the games only one of you plays |
| **How Ep 5 went** | "What each of us got that night, in every game" | a line a game, a column a person: +7, a tick for a pick that stayed; the arrows go back to Episode 1 and never past where you are |
| **All season** (your own line, too) | "How each game's gone, episode by episode" | a game at a time: everybody's line adding up, joined to their face, who won each one, the way to the game; and what's finished |
| **A game's own page** (a tap anywhere on a game, or on a place in the table) | | as it is |
| **Jo's games** (the one line) | "And here they are" | the ten by name, each a way to its page |
| **Start a game** | "Tonight, a few episodes, or all season" | how long first, then what, as on a league |

## 9. Every length and kind, and where it goes

One list under What's on: its name, how it stands in words, and everybody's faces under it. What's due isn't said here: it's on the plate, once.

| | While it lasts | Once it's over |
|---|---|---|
| **One episode:** a draft, bingo, a prediction sheet, a betting pool | under the day it's on | off the list with the next one; How that episode went says who won it |
| **A few episodes** | under its episodes ("Episodes 4 to 7") | All season |
| **All season** | under All season | the table says Won, and the list becomes What we played |
| **Starting later** | its line says when ("Starts with Episode 9") | |
| **All of you against the show** | its line says how it's going ("2 of your 3 lives left") | the same, and how it ended |
| **One you could join** | Join on its line | |
| **Yours and bots'** | in How you're doing, or under the table of all of us: two columns to read down, what the last episode gave you and your place, of how many (today's list, moved up) | All season |
| **Bingo, trivia, calls and polls** | one line: with each episode, if you like | |
| **The watch along** | its card over the list, on its day from the morning; once it's on, the top of the page with its yellow | nothing: the reveal is the morning's news |

## 10. The people

| Who, when | What they see first | Taps |
|---|---|---|
| **Josie, ten past seven on the Wednesday** | Lineup League, by 8 PM tonight, and the button: Set your lineup | 1 |
| **The owner, showing it to somebody** | "How we're doing": three faces, three games | 0 to say it, 1 to open Riley |
| **The owner, half way through The Traitors, ten games against bots** | what's due before Episode 4; "1st in 4 of 10", and his own faces under each name | 1 |
| **A friend who opens that show** | "Jo plays 10 games against bots", and Start a game | 1 for their names |
| **The data lover** | places down each column with each game's number; then How Ep 5 went, and each game's graph | 1 |
| **Drives by on the night** | tonight's card: I'm in. Nobody's told | 1 |
| **Casey, who only watches** | the three of them in the table, no plate, Join on the pool | 0 |
| **A friend an episode behind** | everything as of theirs, "After Episode 4" | 0 |
| **A couch where nobody plays yet** | What you could play: a story's own question to answer, or a game played out with you all in it, then every kind as a picture (since 2026-12-26: PLAN-play.md, "A show nobody plays yet") | 0 to see it, 1 to start |
| **A couch of twelve** | the best four, 7 more, and you | 1 |
| **The season's over** | How we did: who won what | 0 |

## 11. Two people who'd never seen it

Two AI readers, cold, given only the pictures, each playing somebody: **Rose**, 71, who won't tap what she isn't sure of (the show first, then the NFL); **Dev**, 34, who runs an office pool from a spreadsheet (the NFL first, then the show). The seconds are their own guesses, not a clock's. They saw the first drawing: before the fixes below, and with the faces a tap away.

| Asked | Today's tab | **A place in each game** | How many | One game |
|---|---|---|---|---|
| **"How's Riley doing on Survivor?"** Rose | "Plus three? And one ahead, I think." 20 s, unsure, one game of the three | **"First in one, second in one, third in one." 10 s: her only whole answer without a tap** | "One of three. First of the three of them?" Stuck; a tap on Riley, 25 s | "Second." 5 s, her quickest, and one game of the three |
| Dev | "+3, a point behind." 6 s; the rest is a long scroll | **"Second in Lineup League, a point back. First in Pool Party. Last in the Cup." 6 s, no tap** | "Ahead in one." Wants more: a tap, 12 s | "Second, a point back." The rest a tap, 12 s |
| **"What's due, and by when?"** both | right, 4 to 6 s | the same | the same | the same |
| **"Start something for tonight's episode"** Rose | gives up at 30 s: it's at the very foot | **2 taps, 20 s** | 2 taps | most likely gives up: the screen ends before the button |
| Dev | 20 s, "nearest to giving up" | **2 taps, 6 s** | 2 taps, 7 s | a scroll and 2 taps, 12 to 15 s |
| **Would rather have** | the one Dev would hand round at a party, for the castaways' faces | **both** | neither: "One of three what?", and 2, 1 and 1 is four in three games | Rose would explain this one to a neighbor; it's one game of three |

**Does knowing one help with the other? Yes, whichever came first.** The plate, How we're doing, our faces, a tap on Riley and the two doors under the table all carried over. What looked the same and wasn't: the three columns are games here and weeks there (a second's doubt, for both), and "2 of 3" is right picks there and games on the page about two of you here.

| They tripped on | Now |
|---|---|
| "4 in a row": Dev would tell people you're on a streak, and you'd just missed | **best run 4** |
| "Up to Ep 4": a score with a game in hand; before that, picks left to make | **Seen Ep 4**; "Hasn't seen it" on How Ep 5 went |
| "Sam won two of three. Why's You on top?" And on twelve, the one on top was 11th in the next game | the medal table's order (section 6) |
| 1st, 2nd, 3rd, 4th, then 12th, "with nothing to say people are missing" | "7 more" stands in the gap |
| "Riley's ahead", under a score you were winning | "Where you're ahead" first, then "Where Riley's ahead" |
| "4th of how many?" | "of 4", under the place in the bots' list |
| "First with no wins?" | "3 ties" |
| Dashes under Whose night it was (Who won each episode, now: the league's words); each line ending beside somebody else's face | the dash says "You were level"; a thin line joins each to its face |

**Heard and left alone:** "calls" (phone calls, to Rose), "lineup" and "Pick who stays · Pool Party" are today's own words, on every tab. Dev added up a night's three numbers himself; the page doesn't, since they're three kinds. "What's on" sounded like the TV listings to Rose: on a show it opens with tonight's episode, so it's not far wrong, and it's the league's word.

## 12. What the server answers

**Nothing new.** The tab asks for all of it today.

| On the page | Read | Field |
|---|---|---|
| Places, numbers, who's a bot, who's out, over or not | `GET /api/seasons/[id]/games?running=1&couch=` (yours) and `?others=1&over=1` (the couch's you aren't in) | each game's `table`: `place`, `total`, `bot`, `outAt`; `over`, `waitingOn` |
| How an episode went, a game's graph | the same two | `plays.rows[seat]`: `points`, `pick.correct`, `result` for each episode; `provisional` (they've still to watch it) is drawn empty |
| Whose people are whose, and what each made | the same two | each row's `weeks` (who played, who sat, their points), `picks` (and `correct`), `team` with `castWeeks`; the faces and names, `cast` |
| Seen Ep 4 | `GET /api/seasons/[id]/space` | `people[].seen` (null: they don't share it) |
| After Episode 3, and Early results | the same, and `/episodes` | `you.seenThrough`, the episode's `stage` |
| Which episode How Ep 5 went is | the same two games reads | the last one your games have counted (`through`), which isn't the last you've watched until its results are in |
| What's due, then what | Home's `moves`, in the strip's order | `strip.tsx` stripState |
| If you like | `/waivers`, `/likes` | as today |
| Where a game stands, in words | the same games | `board.tsx` gameLine, `next-up.ts` |
| The night's card | Home's planned nights | `watch-plans.ts`: `people`, `you`. Where nobody's planned it, the first "I'm in" plans it for the couch: today that's a sheet of its own |
| What's finished, and who won it | `/archive?record=1` | `won` (whos-won.md): the row opens that season of Who's won |

Both games reads are at the reader's own mark already (`game-view.ts` gameView; `season-games.ts` couchOthers), so the table is worked out from what the phone already has, never a new thing to guard.

## 13. What to build first, and where today's things go

1. **The table and You and a friend,** over today's cards. It answers "how's Riley doing" and changes nothing else.
2. **How an episode went, and All season.**
3. **What's on** in the league's one list, with one Start a game, and everybody's faces under each game (B).
4. **The night's card,** drawn for a league too (its spec, 8) and not built there yet: `WhatsOn` has the place for it (`lead`).

On the real couch it's How you're doing that opens first, so step 1 is that list as much as the table.

**Both tables, a league's and a show's:** at text twice the size the numbers run into the names (tried at 390). With less than about 17.5rem of room the row should break in two, the name over its numbers. Not drawn.

**The parts are there already.** The league's were built for any Games tab (`src/new/couch/us/`, live in 5.13), so a show hands them its own words:

| Part | A show gives it | To add to it, for both |
|---|---|---|
| `DuePlate` | the strip's due state, whole | |
| `HowWereDoing` | a cell is `n: "1st"`, `note: "22 points"`, `lit` where it's first; `line` "Seen Ep 4"; `aside` "After Episode 3"; `foot` the bots above us; the two doors | a column's name in up to three lines (it's kept to one); a second line under `what` ("Most 1sts first"); "Won" in green; a tick or a cross in a cell, for one game together; **"7 more" where they're missing,** instead of "All 12 of you" at the foot |
| `WhatsOn` | its groups by how long each lasts; `lead` the night's card | what stands under a line (the faces), and a word at the end of a group's heading ("Ep 5") |
| *new* `Solo`, `FriendsSolo` | your games against bots, a line each; a friend's, one line | a league could use both |
| `YouAndThem`, `PairGroup`, `Steps` | how many each of you is ahead in; where you're ahead, where she is | a row with a place at each side (`PairRow` in the lab) |
| `Everybodys` | a line a game; no number over a face, since a night doesn't add up; "Hasn't seen it" under a name | |
| `AddedUp`, `WonEach` | one game at a time, its chips over it | a thin line from each line's end to its face; the dash and "You were level" |
| `StartByLength` | what a show can start, by length | |

| On the tab today | Goes to |
|---|---|
| The strip opened, "Then ..." | stays, as the league's plate |
| If you like, its × | stays, under it |
| A card a game (three or fewer), its picture always showing | its line, everybody's faces under it. Place and total are in the table; how far apart, on the line. The castaways' names, each one's points and the bench's are on the game's page |
| A line a game (four or more), its card opened under it | the same line, faces and all; the ones with bots, your own list. Nothing opens in place |
| Your move in a game, on its card | the plate, once: every due move in turn |
| One-episode games and their folded row | What's on, under the day |
| Ended with Ep 5, Run it again | How Ep 5 went; Start a game |
| Games to join, The couch's games | What's on, Join on the line |
| Start a game, Make a game on Ep 5, Run it back, At your own pace | Start a game, and the first lines of its sheet |
| Also each episode: bingo, trivia, calls and polls | one line in What's on |
| Finished games, the record, All results | "4 finished games", and All season |
| Your next moves open once you've seen Ep 5 | the plate's quiet line |
| How it works | the foot of the page |

## 14. What's wrong in the app today (met on the way)

| Where | What |
|---|---|
| `src/lib/server/bots.ts:68` with `src/lib/game/wallet/index.js:145` | One read of a betting pool with a live bot's question open and unanswered never ended, and nothing else on the server was answered. Mended in release 5.11 (56a18f3a9) |
| `src/new/show/strip.tsx:288` with `:530` to `:534` | **Catching up at your own pace, the plate doesn't say which game, or that there are more.** It says "Until you start watching", Pick who stays, with four due: that state never fills `todo`, so the Games tab's plate has no name to say, and it takes "3 more moves" off the title and the line. It's the owner's own half way through The Traitors. The mock says "Pick Two · until you start watching" and "Then 3 more: Pool Party, Bank Night and Called It" |
| the same | Its button opens Pool Party's pick while the first game under it with a dot is Pick Two: the plate takes the games in the order they were started, the list in the order Home has the moves |
| `src/new/show/games.tsx:111` | "How Traitors works": the row at the foot takes "The" off a show's name. The mock says "How The Traitors works" |

The last three are mended in piece 0, below.

## 15. As built, piece by piece

**Cut by whose tab it is** (Dec 24): each piece makes some shows' tabs wholly new and leaves the rest exactly as they are, so nobody ever has half of one.

| Piece | What | Whose tab |
|---|---|---|
| **0** | the mends in 14 | everybody's |
| **1** | How you're doing with your own faces, a friend's one line, nobody yet, What's on, Start a game (8), one plate | a show no two of you are in a game on |
| **2** | the table, everybody's faces under each game, You and a friend | the rest; today's cards came out |
| **3** | How Ep 5 went, and its door | everybody's |
| **4** | All season, its door, your own line's too | everybody's |
| **5** | the night's card; the first "I'm in" plans the night | everybody's, on the night |

**Pieces 0 and 1:** the arithmetic is `src/lib/game/show-us.ts` (`tests/show-us.test.js`), the parts `src/new/show/us/`, on the league's own What's on, plate and Start a game (`src/new/couch/us/`). `scripts/dev-test/show-us-walk.js` walks it on the couches `show-games-world.js` makes; `show-tab.js` opens Start a game from either tab, for any check. Where it isn't the drawing:

- **The button says what Home says** ("Pick 2", "Pick who stays"), one name for a move everywhere.
- **A place you share says "tied"** where "of 4" would be. In the table everybody's 1st is there to see; on your own line there's nobody else to see it by.
- **"1st in 3 of 10"** is of every game on the list, one that has no place yet too. First in none of them, it isn't said.
- **How far ahead or behind** is after your number where the line has room left ("33 points · 12.5 ahead", "29 points · 1 behind"), in the game's own words with nobody's name; where it hasn't, it's out of sight whole and no line is taller for it. It's always in what a screen reader's told.
- **Start a game keeps the height of its longest list,** so How long stays under your finger as you change it (the league's too).
- **"All set for Ep 5"** keeps who starts, as today. It and what the maker has to do stand on the page's own edges here.
- **A link that names a game** goes to that game's page.

**Piece 2** (Dec 24): the table is the league's own component given a place for a number (`how-were-doing.tsx`), and You and a friend the league's page of two; `our-game.tsx` is a game with everybody's faces under it (B). A friend's place, number, people and night are worked out on your phone from the one read you already have (`asSeat`), and the tests hold them against that friend's own phone in every kind of game there is. Today's cards came out with it (`games-list.tsx`, `game-lines.tsx`); the card itself is the games launcher's now (`board.tsx` GameCard). Where it isn't the drawing:

- **How far apart is said of every game,** not only of the ones whose words already had it: a run says "1 behind Riley" beside its name, where the page has always said "4 episodes survived". Head to head keeps its own, the record and who's next.
- **Your own line opens nothing yet.** It's All season's way in (piece 4), so it has no arrow till there's something behind it; the two doors under the table wait for pieces 3 and 4 the same way.
- **A game you could still join** is said once, on its own line with Join, and never a second time with faces under it.
- **A finished game keeps everybody's faces** (asked for on the day it was picked: "those faces are what's fun to look at"). The mock's What we played had none. They're the team each of you ended with, or the last six of a run of picks; in colour whoever was still there at the end or won the season, the rest grey, and nobody struck through, since by then it's nearly everybody. At the end of each line is what they finished on, under "Final". Your own list against bots does the same with its faces.
- **A finished game's line** says who won and by how much ("You won by 44 points", "Sam won with 3 right in a row"), in the finished games' own words; all of you against the show, how that went.
- **Under 330** "Seen Ep 4" takes two short lines: on one it ran into the first number.
- **You and a friend with one game between you** says "You lead by 3 points"; with several, "You by 3 points" under each.

**Piece 3, how an episode went** (`us/episode.tsx`): the league's one sheet (`couch/us/everybodys.tsx`), which can stand without a number over each face, since a night of several games doesn't add up to one. Its names step down before they're ever cut, a league's too. Where it isn't the drawing: the games that were that episode's alone, and who won each, are under it as "What else we played", the league's words for the same thing.

**Piece 4, all season** (`us/season.tsx`; the sums `src/lib/game/show-season.ts`, `tests/show-season.test.js`): the league's graph and its row of who won each turn, in one panel with the way to the game. Every line is out of the game's own read and is drawn only if it ends on the number the table has; it does in all thirteen kinds of game. A run of picks draws the longest so far, lives go down from what you were given, a bank and a market start from what everybody had. A game in stages has no graph, only who won each episode. For both tabs now: a thin line from each line's end to its face, and a dash where you were all level.

**Piece 5, the night's card** (`us/night.tsx`, on the league's own card, `couch/us/night-card.tsx`, with its words and its instant tap): from the morning of the day the next episode airs, for a couch where somebody else watches the show and only for somebody who's up to it; behind, what's next is the one before. "I'm in" plans the night if nobody has (`watch-plans.ts` markIn, `check-im-in.js`): nobody's asked, nobody's told, and it isn't in the couch's news either. Taken back it's as if you'd never said: the night is the next one's in it, and with nobody left it's off. A night you asked people to is called off on its own sheet, which is what the button opens then. Once the episode's on, the card is over everything on the tab with Watch along on it (under what's due, where there's a move to make before you watch: that's first, and it's the yellow), and the line under the show's bar stops offering it; starting asks first if your moves are still open, wherever it's started (`start-watch.tsx`).

---

# What the eye meets first (Perception-First Design, solve)

**The problem.** Somebody opens Survivor to see how a friend is doing, or holds it out to say what this is. The page has a button and a pile of their own cards. The friend isn't on it, and the numbers that are there can't be set beside each other.

| Layer | The constraint | What breaks it | Requirement |
|---|---|---|---|
| **Foundation** | three to five things held at once, and what isn't looked at still costs | three people in three games is nine totals, nine places and nine nights | **R1.** One kind of fact for each person in each game, three columns at most, and four blocks in the first view |
| **First impression** | what a page is about is settled before a word is read | the largest things are a button and a castaway's face | **R2.** Our own faces, with one large figure beside each, are the largest things after the button |
| **Ease** | the same thing said the same way is taken as true, and two numbers side by side are taken as the same kind | 22 beside 5 reads as 22 beating 5, when one's points and the other's a run | **R3.** Large numbers side by side mean the same thing. A game's own number is small, and says what it is. The league's words for the league's things |
| **Autopilot** | people look for a friend by the friend, and believe a number that doesn't warn them | a friend an episode behind, a bot in first, a win that isn't decided: each looks like any other line | **R4.** What would mislead is said where it's read, and only then: beside the name, beside the heading, under the table |
| **The next step** | the easiest thing gets done | five ways to start a game, three folds, a card that opens in place and a name that opens a page | **R5.** One yellow, on what's due, with its time. A face opens the two of you, a game opens the game, and one button starts one |

**Citations:** R1 Cowan (2001, 2010) on four things at once; Hassin et al. (2009) on what unattended clutter costs. R2 Lindgaard et al. (2006) on the 50 ms judgement; Leder et al. (2004) on taking in before sorting. R3 Reber & Schwarz (1999) and Alter & Oppenheimer (2009) on ease read as truth. R4 Clark (2013) on a prediction met or broken; Seckler et al. (2015) on trust read off what's seen. R5 Hick (1952) on choice; Hertwig & Erev (2009) on showing over telling.

**The first view, 390 by 844, in the order the eye takes:** 1 the yellow button and its time · 2 the faces, and 1st beside one of them · 3 the three games over the columns · 4 What's on, with Start a game beside it. **Must not be there:** a second yellow; a total bigger than a place; a castaway's face; a game with none of us in it; a number from an episode you haven't seen.

**The three lines against it:** *a place in each game* meets all five; its gap is how far apart, which is under the place, small. *How many we're first in* meets R1 best and fails R3 on a couch with one game (it needs another line altogether) and R4 on any couch with a clear leader (everybody else is a nought). *One game* fails R4: it looks like the whole answer and is a third of it; and it puts a row of chips before the answer (R5).

---

# The look (Impeccable, shape)

> Operate, inside the committed look (DESIGN.md, Prime Time). Nobody to interview: the brief, the user's words and the league tab they picked stand in. Assumed is marked.

- **Job:** a glance on a phone at night, or held out to somebody else. Success is a sentence. It's the league's sentence.
- **Direction:** nothing here is a new idea on purpose. The one bold thing is the league's: our own faces, and one number each in the app's figures. Here the number is a place, so down a column you see who's first in that game before you read its name.
- **The table:** one panel, hairlines, a line a person at 62 px, the face 36 (28 on a phone under 332), the name 16. A place in the figures at 26 with the game's own number under it at 11 (22 points, best run 5). First is bright, the rest at 60%; Won is green, the only colour in it. Columns 68 px, each game's name over its column in three lines at most. On a phone under 382 they're 60, the names a size down and the words shorter (22 pts, run of 5).
- **One game together:** the same rows; what the last episode gave you at 22, then the place.
- **The night's card:** the league's, with the show's own picture where its two teams' colours meet, and the hour on the same bug.
- **A game** is its name, how it stands at the end of the same line, an arrow, and everybody's faces under it. No picture of its own as the league's list has: the castaways are the picture, and long names have the room.
- **Your own list** keeps today's two columns to read down, since nobody else is there to be read across. "1st in 4 of 10" is the brightest small thing over it.
- **Motion:** only what a tap changes: a sheet rises, a page slides in, a place rolls once after a reveal. Nothing plays on arrival.
- **States:** due, nothing due, behind, on now, over; one game, two, three, five, ten; one of us, two, three, twelve; level, out, a bot first, a name as long as Maximilian and a game as long as Together vs the show; 320, 390, 412, and text at 200%.
- **Anti-goals:** a trophy cabinet, a score for the couch, drawn medals, arrows for who's rising. A number nobody at a party could explain.
