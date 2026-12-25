# The couch's screens: the looks pass (Intent, first view, shape)

2026-12-24, branch `look-couch`, for the user's "hammer down the areas of the app that hasn't had a redesign pass". The same pages behind the same doors, brought up to the
pages that have been redesigned. The skills ran once each for the six groups together: Intent (organize), Perception-First Design (solve), Impeccable (polish, then critique).
Not picked, so not here: one page for who's the best of us, one page for running a game (STRUCTURE-AUDIT 6 and 8).

## As they were (release 5.5's package, a made-up couch of five)

Scores are out of 10, Grandma then the data lover; PERSONA-PASS's where it had read the screen, mine where it hadn't. (Two cold readers' own are at the end.)

| Screen | | Came for | Sees first | Missing | Said twice, or only our word |
|---|---|---|---|---|---|
| The bell | 7, 5 | what's new, is any of it mine to do | five grey icons that look alike | anything to do on a row; who it was | "Weekly Lineup" for a game called Lineup League; "Join from the Games tab"; opening it once files everything under Earlier |
| Power rankings | 4, 4 | who's the best of us | "1st" and "You lead the couch" | wins: Riley has four of the five games, this puts Riley third | a price list as long as the table; "Couch points" unexplained at the top |
| Head to head | 4, 4 | me against Riley | "11–12", against nobody | the games behind 2–5: a tap shows what shows Riley watches | the page's explanation is the size of its number |
| Trophy shelf | 4, 4 | who's won | "1" | everybody else's | five copies of one picture; "3 seasons played" for five games of two; gold |
| By the numbers | 4, 4 | a fun fact | a stranger's face, "Learned of an idol or advantage privately" | us: the couch is the last thing, under 30 rows | "Jenna leads" with 1, over and over |
| Your record | 6, 6 | what have I won | "You won Pool Party" | how many of how many | "T2", "5–2–2 in 9 games" |
| Plan a watch along | 5, 5 | get them to watch with me | two yellow things | faces; what they'll get | "The live airing", "one shared clock", "Ad break included" |
| Manage this game | 5, 6 | something's stuck, somebody asked | the game's name | the answers at a glance: they're under their labels | "You run this game. Each change saves at once, with Undo."; the job under a lock nobody asked about |
| Games you run | 6, 5 | the same | Let in | what each game waits on | "You run these" under "Games you run" |
| Results | 2, 4 | is it in, is it right | "Quick check", a question for an AI | that there's nothing to do | three ways to pay for something that's already happened |
| Recent changes | 6, 5 | who changed that | three lines saying what a list of changes is | days | "Asks new players to ask first" |
| Start a game, every other setting | 4, 6 | what could I change | the kinds again, which the dial has just shown | half the settings, behind "More rules: no bets · no twists · the couch" | the same settings in two places, "The details", "Over the season" |
| The public pool | 5, 4 | something to play alone | "Everyone" | how it stands before you're in; that friends are better | "Public pool", "Survival Pool" |

## One thing, not six (Intent)

**One row for a person**, on every screen that lists people: their place · their face (yours ringed in white) · their name, and the rest small under it · **the page's own
number, large, under a heading that says what it counts** · a chevron that turns down. What's behind the number opens under the row. (`src/new/couch/people-table.tsx`:
rankings, head to head, trophies, your record, the pool.)

**One row for a setting**, your page's (`settings/rows.tsx`): an icon, two to five words, how it's set now at the right, a chevron; down for a choice in place, right for
somewhere else. Manage this game, Games you run, Results, Recent changes and Start a game's settings are lists of these.

**One row for something that happened**, the bell's: who it was, or your place, at the left; the news; what there is to do as the row's own button. The same row shows what a
friend will get, before a watch along is sent.

**One heading**: the italic caps over a stretch of a page; a few plain words over a panel of settings. **One empty page**: the real page with nothing in it yet, and what
will be there.

| Page | Its one job | In rank order | One tap deeper |
|---|---|---|---|
| **The bell** | what's new, and is any of it mine to do | what asks something of you, till it's done; what's new; what you've seen | the row's own place |
| **Power rankings** | who joins in most | a sentence that says so, and who's won most; the table: points, and wins under each name | where somebody's points come from; how they're earned |
| **Head to head** (its third tab) | you against each of them | who you finish above; the table: 5–2 | the games behind it, a line each |
| **Trophy shelf** | who's won | the sentence; the table: games won of how many; the finished games by season, whose each was; play one again | the games somebody won |
| **By the numbers** | what stands out | us; then each show you're on, its best few; finished seasons shut, with a number | everyone on that stat |
| **Your record** | what you've won | wins of how many and your usual finish; each season's games; you against each of them | the game; the games behind a score |
| **Plan a watch along** | get them there | when; who; what they'll get; Send | another day, another time |
| **Manage this game** | put it right | what needs you; this episode's lock; how it plays; who's playing; the rules here; its name; away with it | each setting under its row |
| **Games you run** | which one needs me | what needs you; the games, each with what it waits on; the finished ones shut | that game |
| **Results** | is it in | yes or not yet; what's to do if not; how results get in, shut | the names, behind Show me |
| **Recent changes** | who changed that | by day; Undo on the row | |
| **Every other setting** | what could I change | every setting in four groups (what you do, how it's won, when, who's in it), each with how it's set and what else it could be; the game in a sentence stays over the yellow | the setting |
| **The public pool** | play without a couch | what you do, with their faces; how it stands; a couch is better | the whole board |

**What a word is.** Points for joining in are **Couch points**, and whoever has most **joins in most**; nobody "leads the couch". A finished game is **won**; no titles, no
trophies "held". "Tied 2nd", never "T2". "5–2" is yours first, and level games are said in words. **As it airs** or **at your own time**, never "the live airing". A game goes
by its own name.

## Said in one breath

The user, tonight: "all too often I try to show off this app and get lost or have trouble explaining, it should be intuitive and easy to explain too." So each page has one sentence its
owner could say handing somebody the phone: under twelve words, none of them only ours. What the first screen shows has to be what the sentence says, and it's written over its picture
in the story.

| Page | "Here:" | What on the first screen says so |
|---|---|---|
| The bell | "What's new, and who's waiting on me." | Waiting on you, then New |
| Who joins in (was Power rankings) | "Who joins in the most, win or lose." | its name, the sentence on top, then the points; who's won most is under the table |
| Head to head | "How I do against each of my friends." | who you beat most, then how many of your games you came out higher in, each |
| Trophy shelf | "Who's won what." | who's won the most, then everybody's wins |
| By the numbers | "Who's best at what: us, then the people on TV." | "Who has the most", the couch's own few under its name, then five people on the show with what they lead |
| Your record | "How I've done in every game." | won 1 of 5, then each game by season |
| Plan a watch along | "I'm asking everybody to watch this one together." | which, when, their faces, what they'll get, Ask |
| Manage this game | "Everything about this game I can change." | what needs you, then every rule with how it's set |
| Games you run | "The games I'm in charge of." | what needs you, then the games |
| Results | "Whether last night's results are in." | "Episode 5's results are in" |
| Recent changes | "Who changed what in our games, and when." | "2 changes today", to your games, then who, by day |
| Start a game's settings | "How this game works, and anything you'd like to change." | the game in a sentence, then six of its settings with how each is set |
| The public pool | "Pick who stays each week, against people you don't know." | Pick who stays, "Who stays in Episode 6?" over the faces, who's ahead |

**Two pages have the same sentence.** The Trophy shelf and Your record both say who's won what, one for everybody and one for you: your row on the shelf opens onto the very games Your
record lists. Head to head is on two pages, whole (Who joins in's third tab, and Your record). And who's won the most is said on three. The move, not built: **one page, Who's won**
(everybody by games won; tap somebody and it's their games and you against them), which takes in Your record and Head to head, and leaves Who joins in with the one thing it's named for.

**One name changed.** Power rankings is **Who joins in**. Over points for playing, watching and talking, the old name told anybody opening it who's winning, and it was wrong. Its door on
Home already says Couch points.

## What the first view has to do (perception)

**The problem.** Somebody opens one of these to settle one question. The screen gives them a list where everything looks alike, or one huge number whose meaning is elsewhere.

- **R1, foundation: one thing is largest, and it's the answer in words or the one thing to do.** A number is never larger than what it counts is clear. (Three pages led with
  "1st", "1" and "11–12".) **Citations:** Kahneman (1973) for attention as a limited budget; Treisman and Gelade (1980) for one odd thing out being seen first.
- **R2, first glance: three columns, the same everywhere.** Who, the words, the answer at the right edge; nothing off its column. (Your own row's number stood 16 px off the
  others; a setting's answer sat under its name.) **Citations:** Wertheimer (1923) for likeness and alignment; Nielsen (2006) for lists being read down their edges.
- **R3, understanding: the first line is a sentence you'd say out loud, and true.** No word of ours in it. **Citations:** Reber, Schwarz and Winkielman (2004) for what's easy
  to read being taken as so; Grice (1975) for saying no more and no less than is true.
- **R4, trust: nothing changes because you looked, and what others will see is shown before it goes.** **Citations:** Shneiderman (1983) for seeing what an action will do;
  Kahneman and Tversky (1979) for a thing lost weighing more than one gained.
- **R5, choosing: the deed is on the row that asks for it.** One a row; of several, only the first is yellow. A setting says how it is before it asks. **Citations:** Hick (1952)
  for each choice costing time; Fitts (1954) for the distance to the thing you want.

| First view | Must be in it | Must not |
|---|---|---|
| The bell | the first thing that asks, its button yellow; whose it is by their face; your place as a number | a row that says to go somewhere else to do it; how a held result went |
| The couch's pages | the sentence; the first four people with their numbers | a number alone; a price list; a white tab; a stranger's face before ours |
| Plan a watch along | when, who, what they'll get and Send, all at once at 844 | a second yellow; a word about clocks |
| Running a game | what needs you, with its button; five settings with their answers | a sentence about how the page works |
| Results | in, or not yet | a price |
| Every other setting | eight settings or more with their answers | the kinds, again |
| The pool | what you do and the faces you'd choose from; Join | the rules as three paragraphs |

**Tested.** The pages as they were: R1 and R3 fail on ten of thirteen. Folding the couch's four into one: passes, and isn't picked. The bell with a button and still marked by
opening it: fails R4. Settings as switches in one long list: fails R1. **The gap:** a sentence that's true of both who joins in and who wins needs two facts on one page; the
second is small, under it, and a tap from its own page.

## As built, and what cold readers made of it

Four AI readers with only the pictures, two at a time: somebody of 74 who watches Survivor with her family, and somebody who keeps his own spreadsheet of his fantasy league. (The
project's notes come with every session here; they were told to set them aside, and said so.) The first two read the first build cold, and their one batch is commit 37ee8d8b9. Two fresh ones read the next build cold, then the pages live now, then said which sentences
the first screen didn't show; theirs is 134c45658 and 5983ba22a, and they scored the build after it. Both columns are that second pair's, Grandma then the data lover.

| Screen | Live now | Built |
|---|---|---|
| The bell | 5, 6 | 7.5, 7 |
| Who joins in | 6, 8 | 8, 7.5 |
| Head to head | 3, 6.5 | 8, 7.5 |
| Trophy shelf | 5.5, 5 | 9, 7.5 |
| By the numbers | 5, 7 | 6.5, 6.5 |
| Your record | 6, 6 | 8.5, 8 |
| Plan a watch along | 7, 6.5 | 8.5, 8 |
| Manage this game | 3.5, 7 | 6.5, 7.5 |
| Games you run | 5.5, 5.5 | 7, 7.5 |
| Results | 1.5, 4 | 9, 7 |
| Recent changes | 5.5, 6.5 | 7.5, 7.5 |
| Start a game's settings | 4.5, 5.5 | 7.5, 7.5 |
| The public pool | 6.5, 4 | 8, 8.5 |

On average she goes from 5 to 8 and he goes from 6 to 7½. Eight for both was the bar: Your record, Plan a watch along and the pool reach it. **By the numbers** is the one he
still likes less than the page it replaces, by half a point: he'd have every stat in the open with who's second and how far it's counted; she said that page goes on for ever. **Manage this
game** is hers to grow into: it's the words of a game she's never played.

What they found that the design hadn't: a bare number on a face reads as a place; "4 of 4 still to choose" was counting people with nothing to choose; a stat whose last nights
aren't in had stopped saying so; a yellow button called "Make your pick" that also starts a game and tells four people. The last is still on Start a game's front, which is the user's
approved design: only the settings page's button says it now.

**Two said twice, by her:** the Trophy shelf and Your record, "the same games in the same order".

## Joined onto release 5.12 (2026-12-24, branch `looks-live`)

What went live beside this and what was decided where they met:
- **A face opens the one card** ([one-face.md](one-face.md)). A stat's row on By the numbers opens the stat, faces and all: the row is about the stat. In the public pool a tap picks, so once you're in, each face has its i;
  the small ones before you join don't, since a tap there is your first pick.
- **Who says the most, and who reacts the most, are said with no number and no board of everybody's:** a number that grows says more has been said, to somebody who hasn't watched yet (`couch-standings.ts`). Both keep their row on By the numbers.
- **A season goes by what people call it** (`season-name.js`) on every one of these screens, the bell and the pushes too.
