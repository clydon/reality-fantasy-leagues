# The front door, and a new person's first evening

> **Status (2026-12-23): part 1 is built on branch `front-door` but for its show half, and can go live by itself
> ([RELEASE-FRONT-DOOR.md](RELEASE-FRONT-DOOR.md)). Part 2 is built but for its fourth question.** Both halves that are left are the wall's
> card, which comes with release 5. The user's words, who it's for, what's seen first and the shape:
> [design-round/front-door-spec.md](design-round/front-door-spec.md).

The user, 2026-12-23: "The anonymous not signed in homepage is severely outdated. It needs a modern overhaul and feel promotional to our app. Lean into
what makes out app special. Include our play link too since that could become a big thing. Consider set up wizards for new users with empty couches."

## Part 1: gameyourshow.com, signed out

A file, built with /play's from the same parts (`src/front`, `scripts/play/build.js` → `.play/front.html`). The app hands it out at `/` to anybody with
no session, and at `/welcome` to anyone (`src/lib/server/front.ts`, `next.config.ts`), adding one word: who gets in. It asks our server for nothing else;
its code, fonts and pictures are /play's folder, which Caddy hands out.

| Part of the page | Where | What it is |
|---|---|---|
| The question | `football.tsx`, `drive.ts` | /play's own game engine run at the page's pace, so what's asked, what it pays and where the points stand are the game's, and `Keep playing` opens /play at that play |
| Who goes home | `show.tsx`, `tribal.ts`, `photos.json` | Survivor 49, Episode 4: the three who got votes, and the votes, by a torch on a beach (our own drawn scene) that goes dark as one goes. Their photos are fetched from TMDB as the page is built |
| Watch it when you like | `pace.tsx` | Two made-up friends an episode apart, each on their own side of the slant; the episode's face down till they've watched it |
| *The season* | to come | The real card playing Survivor 49, and the other ways to play it: the wall's card, on release 5. It stops at Episode 4 till they say they've seen the rest. The last thing before the doors |
| The doors | `doors.tsx`, `words.ts` | Play now, start with your friends, a code, Sign in, and one address for a stream. While there's a list, Play now leads |

**A tap before the code has come is kept** (`taps.ts`, a line in the page) and answered once it has.

### When Sunday's old

`node scripts/play/pick-drive.js` picks the game by a rule, never a hand: over for three days or more; the app itself asks "A touchdown before halftime?"
at the two-minute warning, near even; one comes in three to seven plays, late, and matters to the score; the rest is close enough to want. About three
games in a hundred fit (2 of the last 130, 2 of week 15's 15). `--keep` keeps one, for this page and for /play when ESPN's away; a team too dark to fill a screen wears its other colour. Then
build, `link-picture.js`, build. `check-front.js` fails once the game is four months old. The Survivor night is chosen by its own rule and doesn't age: a season
over for a year, a vote three people got, and nobody it was obvious about.

### A link to it

Its picture is the page's own first screen, shot at the size links take (`scripts/play/link-picture.js`), and the check says when it no longer is. The app's other
pages use it too.

## Part 2: somebody new

**Four questions,** `/start/1` to `/4`, any of them skippable, each kept as it's answered. `/start` alone goes on from the first one
not answered yet, on any phone: the answers are the account's own (its shows, its name, its couch), so nothing else is kept to know it.

1. **What do you watch?** As each show is picked the foot asks how far they are: caught up, partway, not started. Nothing's assumed: today's page began everybody at
   "Haven't started" and hoped they'd see the stepper on the next one.
2. **Who are you?** A name and an animal, brought along from /play, and a password (or Google). What they sign in with is made from the name and said under it; where
   somebody has it already it's their animal too ("sam_owl"), said and agreed to first.
3. **Who do you watch with?** Four seats, theirs taken. *Send them a link* makes the couch and shares it; the code's there to read out; whoever opens it sits
   down while they look. Or a code of somebody's, or just them.
4. **A first game?** Asked once their couch is made (the link's gone out) and they follow a show there's a game for: Start a game's own ready card on it, from their next
   episode, one that a single person's move starts and no computer players in the seats; Another game deals the next, Not now goes Home. Made, it's there to send
   (`src/new/welcome/first-game.tsx`). Somebody watching alone isn't asked here: a game needs a couch, and Home's one next thing asks and makes them one.

**Then Home, and one next thing at a time** (`src/lib/hub/next-thing.ts`, `src/new/hub/next-thing.tsx`), on both Homes: what they watch, who with, a game with them,
the next show once theirs are over. Never beside something that's due; gone once it's done; "Just me for now" (first run), "It's just me" and "Not now" are kept on the phone. A game picked by somebody
on no couch gets one of their own, with nothing explained.

**The tour doesn't start by itself any more.** What it taught is where it's needed: what they watch and who with are the questions themselves; results waiting says so
as they reveal their first; the reminder is offered after their first pick (`show/remind.tsx`, already so). It's still there behind their picture. Taking it out
altogether is the user's to say (BACKLOG 692).

**Gone from the solo Home:** a promise at the top, "Watching solo", three tiles, and six kinds of game with colours down their sides, most of them folded into others since.

| Walked as | What was wrong before | Now |
|---|---|---|
| Alone | Ten steps of tour, then a page selling the app to somebody in it | Their show, and one question |
| Invited | Began at "0" in the couch's show unless they noticed; each game said "Shared" and the same sentence | Asked in words, and the answer is the way in; each game says what you do in it, off its own spec (`src/lib/game/does-line.ts`) |
| From /play | Their name and animal thrown away | Brought along |
| Waiting | A dead end with Sign out | Something to play, and a friend's code |
| Only watches | "Start a game" at the foot of every page | Asked twice, says no twice, and it stops |

**Checks:** `scripts/dev-test/first-evening-walk.js` (the five, in a browser), `tests/next-thing.test.js`, `tests/way-in.test.js`.

## What's left

1. **Release 4.3's last pass** on the joined build ([RELEASE-FRONT-DOOR.md](RELEASE-FRONT-DOOR.md)).
2. **The season, on the front page.** Its place on the page is held in
   `src/front/page.tsx`, between who goes home and watch it when you like.
   - **From release 5:** the card's picture and what makes it (`src/lib/game/card-picture.ts`, `src/new/show/card-picture*.tsx`,
     `src/new/play/run-card.tsx`), with nothing on that path that reads the app's data or its session: this page is a file with no server.
   - **From the Games session's wall (branch `games-page`):** which ways to play lead, each one's line (its line then takes over from
     `does-line.ts` too), and one finished run of each on **Survivor 49** as a file that can ship with the page: each episode's standings and what
     moved, the three people the page already shows among them, nothing after Episode 4 until they've said they've seen the rest. A run on any
     other season shows cast this page mustn't.
   - **It has to fit:** under 40 KB compressed with its data, asked for only once the question can be answered (`pic.tsx`'s `Ready`), its end shown at
     once with less motion, and `check-front.js` saying no name of a season that's on is in it.
3. What the user says about cast photos and posters for strangers, and the tour (the story, below).
4. BACKLOG 691 to 694.

The story the user has: https://claude.ai/artifact/78N5dFSBXfQPdskSeLxzo1
