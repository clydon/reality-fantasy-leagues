# One door: your picture, your page, and the three dots on a thing

The round of 2026-12-23 (branch `settings-one-door`). The user, 12-22, for the third time: "take a better look at settings and profile
(first of all, confusing that there are two; the gear and the profile pic). In fact look at any 'settings' menu. It needs to be grandma
friend and familiar to people who use alot of apps. Wordy does not solve the issue ... (and a search bar isn't a viable end-all solution
for this) ... modern, intuitive, grandma friendly, data lover compatible too. Purposeful animations."

What it replaces: "one gear on every bar" (settings Round 0), Your settings as one page of live controls (piece 5) and the picture's own
sheet (step 8). What still holds: plain names, saves at once with Undo, asks before what Undo can't take back, sharing on by default,
"Manage this game".

## Why it didn't land, three times

1. **Two doors with one face.** The picture opens your numbers; the gear opens your settings. Both pages lead with your picture and
   name, both have a couch row, and each has a door to the other. Nobody can guess which holds "change my picture" (the gear) or "what
   I've won" (the picture).
2. **One word, four pages.** The gear on Home, on a show, on a league and on a game opened four different pages, three of them headed
   YOUR SETTINGS. On a show and a game it sat beside ⋯, which had a row that opened the gear's page.
3. **The page was controls, not a list.** Every app people know answers "settings" with a list: an icon, a word or two, how it's set,
   a chevron. Ours put the controls themselves on the page. A control needs its question, its choices and a line of explanation, so
   the first phone view had four of them, each under a slanted headline as loud as a show's name, and the other sixteen were below. Each
   earlier round answered "I can't tell what this is" with better words on the same page. That's more to read, not less to learn.

So the fix isn't the words. It's one door, a list, and each thing's settings on the thing.

## How the apps everybody uses do it

| | The door | What's first | A value | One thing's own settings | Sign out |
| --- | --- | --- | --- | --- | --- |
| iPhone Settings | the app | your picture and name, one row | on the right, grey, with a chevron | the app's own row | the foot of your name's page, red, alone |
| WhatsApp | the **You** tab, your photo as its icon (since March 2026, in place of the Settings gear) | your photo and name | under the row's name | tap the chat's name: its picture on top, round buttons, then rows; Exit group last, red | under Account |
| Spotify | your picture, a top corner | your picture and name, View profile | on the right | ⋯ on the album: its art and name, then rows | the foot of Settings |
| YouTube | your picture, the You tab | your picture and name | on the right | ⋮ on the video | under Switch account |
| Instagram | your picture, the profile tab | your picture, name and your numbers | on the right | ⋯ on the person or post | the foot, red |
| Netflix | your picture, My Netflix | your picture and name | a switch | ⋮ on the title | the foot |
| Sleeper | your picture, a corner | your picture and name | on the right | the league's own | the foot |

(WhatsApp's change: MacRumors, 2026-03-18; Spotify's and Sleeper's doors: their own help pages; the rest from use.)

**What most of them share, and what we take:** your picture is the door. Behind it: picture and name, then short rows with an icon and
the value at the right; the last one, red, is Sign out. A thing has three dots, and what opens is headed by the thing's own picture and
name, with leaving it last, red.

## Intent: the page's job, and where everything lives

**Your page** (`/settings`, behind your picture): who I am here, how the app treats me, and the way out. Everything about you and nothing
about one show, game or couch, which each have their own ⋯.

First view at 390 x 844, in this order:

| Row | Value now | Opens |
| --- | --- | --- |
| your picture (a pencil on its corner), your name | | photo, face, colour, name; Done |
| Wins · Best finish · Couch points | your numbers ("Best so far" while nothing's over, Seasons when neither) | **Your record**: every season and game you've finished |
| Notifications | On · Off · Off until 8 AM | its page: this phone, all off until morning, each kind, chat, each show |
| Hide episode results | a switch | (turning it off asks) |
| Hide sports scores (someone with sports) | a switch | (turning it off asks) |
| Who sees what I watch | Your couch · Nobody | its page: their faces, the switch, any show hidden (a sport: one switch a league, over every season of it, 2026-12-23) |
| Your couch (each by its name, on more than one) | its name | the couch's own sheet |
| Invite a friend | | the code and Send the link |
| Your shows | 5 | the list, each opening that show's own options (a sport: one row a league, opening the league's page, 2026-12-23) |
| The new Home, "Turn it off to get the old one back" | a switch, on for everybody (2026-12-24) | goes when the older Home does |
| Account | your sign-in name | password, Google, where you're signed in, the app on your Home Screen, the older design |
| Reddit comments | No swearing · Swearing shows · Names covered | swearing, names covered (it was "Watch along" with one phone's buzz in it) |
| Help | | report, tour, credits |
| Site admin (its admins) | 2 need you | the desk |
| Sign out, red | | asks |

One level down and never two: Account's list of phones is on Account's page (it was a page under a page), and a phone's notifications are
on Notifications.

**⋯ on a thing.** One sign everywhere (three dots), one word for it where it's said (**Options**), one shape: the thing's own art or
faces and its name; two to four things to do, as tiles; then how it's set for you, as rows with values; leaving, last and red. A show, a
league, a game and a couch are the same sheet with different rows. No gear anywhere in the app.

## Perception: what the first view has to do

(PFD's derivation, once, on the page above.)

- **R1, foundation: nothing to remember between doors.** Someone arriving has one word in mind ("notifications", "my picture"). One door,
  and the word on the first screen or one row away. *Citations: Sweller (1988) for the load of holding a goal while searching; Norman
  (2013) for one visible affordance for one job.*
- **R2, first glance: it reads as a settings list before a word is read.** One row shape, one height, icons on one left edge and values on
  one right edge; the only big thing is your picture and name. No slanted headline over a group: a gap groups. *Citations: Wertheimer
  (1923) for proximity and similarity; Treisman and Gelade (1980) for one odd thing out standing out: the red one.*
- **R3, fluency: the shape is one they've used a thousand times.** Two to five words a row, the value never a sentence. *Citations: Reber,
  Schwarz and Winkielman (2004) for fluency read as ease; Jakob Nielsen (2000) for people spending their time on other sites.*
- **R4, decision: a row answers before it asks.** Most visits are to check. The value is on the row, so a look is a whole visit; a
  switch is on the row only for a plain on or off. A line of explanation only where a choice can spoil something or can't be undone,
  and then at the moment of choosing. *Citations: Hick (1952) for choices costing time; Kahneman (2011) for the default being taken.*
- **R5, trust: a change is seen where it was made, and nothing that hurts sits near what doesn't.** The row's own picture changes with it;
  Undo in the toast; red last, after a gap, and it asks. *Citations: Shneiderman (1983) for direct manipulation; Fitts (1954) for the
  distance kept from Sign out.*

Where these argued with the brief: "your picture, top right, on every screen". It's on both Homes, in the same corner. Inside a show or a
game that corner is the thing's own ⋯, as an album's is in Spotify: two round things side by side up there is the confusion we're
removing. From inside a show, your page is one Back away.

## Shape

- **The head** is this app's: your picture at 84 px on your own colour, your name in the condensed caps (as typed when it's a sign-in name),
  a pencil on the picture's corner. Under it your three numbers in the score's italics, on one plate you can tap.
- **The rows** are everybody's: 54 px, an icon in a plain 32 px tile, 16 px words, the value in muted 15 px at the right, a chevron. Rows
  sit in panels of three or four with a gap between; no headings on the first page.
- **Red** is Sign out and leaving. **Yellow** is only a thing that's due: on this page, nothing.
- **The ⋯ sheet's head** is the thing's art, wide, with its name over it, as Your shows and Home draw it.

## Motion

| Moment | What it says | Reduced motion |
| --- | --- | --- |
| your picture grows from the corner into the page's head, and shrinks back on Back | this page is what's behind your picture | a cross-fade |
| Hide scores: the row's little scoreboard has its digits covered or shown | what the switch does, without a sentence | the same swap, at once |
| Hide episode results: the row's eye closes or opens | the same | at once |
| Notifications off, paused or a show muted: its bell stops, dims and gets its line, on the row and everywhere it's drawn | this one's quiet now | the state without the swing |
| a value changes: the old one slides out, the new one in | that's what changed | at once |

## Every settings menu, and what became of it

| Where | Was | Now | Verdict |
| --- | --- | --- | --- |
| Home, both versions | a gear and your picture; your picture | your picture | merge |
| Your settings | one page of live controls | your page: rows with values | redraw |
| Your picture's sheet | your numbers, your couch, a door to settings | your page's numbers and Your record | merge |
| The bell | Notification settings at its foot | the same, to Notifications | keep |
| Your couches | a card and a Couch settings row | with one couch its name opens it; with more, tap the card | merge |
| A couch | its code, then rows with a line each | faces, three buttons, rows, leaving | redraw |
| A show | a gear and ⋯ | ⋯: art, buttons, rows, leaving | merge |
| A show's notifications | Mute, then four kinds | all, quiet for a while, four kinds | redraw |
| A game | Rules, a gear and ⋯ | Rules and ⋯, Manage this game its first row | merge |
| Manage this game | a page | the same | keep |
| The draft room | a gear | ⋯, the show's own sheet | merge |
| A league | a gear with only its picture in it | ⋯: follow, change the picture | redraw |
| A team, a player | Follow | the same | keep |
| Scores' funnel, the stats' Who and when | filters | the same: they change what you look at, not a setting | keep |
| Watch along | sliders | not touched: its own redesign has them (rfl-reddit) | other lane |
| The desk | its own | not touched | last |

## What goes, for the user's yes

1. **"Your best show"**, the picture on the old numbers sheet: Your record answers what you've won without it.
2. **The list of sports games you're holding**, under the old Spoilers: each game has its own Show the score, and Home's card has I've
   watched it.
3. **Where a draft stands** ("Jordan is picking") in a show's menu: its Draft room button keeps a yellow dot on your turn, and the room
   says the rest.

Folded, nothing lost: "Mute until I turn it back on" is the show's own switch; "Hide this show from my couch" is My couch sees I watch it;
"Your default" for a show's results is picking what your page has; one couch's own chat setting is on that couch; the yellow "This phone
gets nothing" card is a row that says Off; the lines under rows went where the row says it. The choice of light mode went with light mode.

## Decided on the way

- **On is green, with a tick.** The ink at 40% was read as "can't be used", and a tester tapped one off to turn it on.
- **What can't reach you is faint.** With notifications off on every phone, the kinds and the shows stay in sight at under half strength,
  and All off until morning isn't there: beside an off switch it read as a second one to press.
- **A show's off is off,** its reminders too. Quiet for a while still lets a reminder before a lock through, and says so.
- **Morning is 8 AM your time,** a day away at most; the bell keeps everything.
- **Results on a show is two choices.** Picking what your page already says clears the show's own, so there's no third word to learn.
- **Edit beside + Add on Home** goes to Your shows: taking a show off was the one thing that got slower (two moves to four).
- **Send the link first,** the code under it: it led, and somebody told to invite a friend thought they had to do something with the letters.
- **Three numbers and one tap:** Wins, Best finish, Couch points. Never "1st" of a game you're alone in.
- **Your record counts only what's counted already:** seasons, each finished game with its place and points, you against each friend, where
  Couch points came from. Nothing new is stored.

## The walks (2026-12-23)

Twelve things, tried cold by two AI stand-ins from screenshots alone (`scripts/dev-test/cold-walk.js`), on the app before and, by two fresh
ones, after. Taps from Home, without the ones the test itself lost; a stand-in's seconds are guesses, so they aren't here. They learned the
page as they went, on both sides.

| | Grandma before | after | Data lover before | after |
| --- | --- | --- | --- | --- |
| change my picture | 3 | 2 | 3 | 2 |
| change my name | 3 | 2 | 3 | 2 |
| stop one show's notifications | 5 | 2 | 7 | 4 |
| none tonight | no such thing | 2 | gave up | 2 |
| hide sports scores | gave up | 1 | half | 4 |
| what I've won | gave up | 2 | gave up | partly |
| invite somebody | 2 | 2 | 2 | 2 |
| leave the couch | 2 | 2 | 2 | 2 |
| who sees what I watch | 1 | 2 | 1 | 2 |
| take a show off Home | 2 | 4 | 3 | 4 |
| the new Home | 1 | 1 | 1 | 1 |
| sign out | 4 | 2 | 4 | 2 |

Fixed after the second walk: green switches, faint when off, Edit on Home, Done on the picture's sheet, Choose a photo, Send the link first,
Hide sports scores on Home's Scores sheet, points on the record's games, words.
