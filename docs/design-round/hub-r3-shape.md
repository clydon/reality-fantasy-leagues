# The hub, round 3: the shape (impeccable shape, bolder, animate)

Pass A. First-view rules: [hub-r3-pfd.md](hub-r3-pfd.md). Built at `/home/lab?d=premiere|lit|lineup|feature` (in git until 2026-12-23; dev only, a 404 in
production), over the app's own home reads.

## One order, four stagings

The order is the user's and doesn't change: what's up for me, the shows, alive, a number, the rest. The stagings differ in what the page
is made of.

| | Premiere | Lit | Line-up | Feature |
|---|---|---|---|---|
| The page is | one strip of film | a dark room lit by its screens | a night's line-up, cut on the lean | Premiere's poster over Lit's room |
| Lead | the poster whole, edge to edge | the poster as a screen, its light on the room; the next due thing stands beside it | the poster's face, the name set at 84 px | the poster whole, its light falling on the page under it |
| A show | a scene that melts into the next | a screen, on or standing by; the quiet ones in pairs | a slanted blade, its name at 54; a tap opens it | a screen, on or standing by |
| State is | place on a line of light | light | how far the blade is open | light, and place on the line |
| Opening | the poster settles; whoever moved walks the line | what's new switches on | the blades wipe in | the poster settles, then the screens switch on |

A friend's move is one pill on the show it's about: face, "Jordan just watched Episode 13", Ask. Ask opens the words already written, and
the next tap sends them. It shows only when I've seen that episode too; otherwise there's no Ask.

## What moves, and what it says

| Motion | Says | Length |
|---|---|---|
| A friend's face walks from 12 to 13 | Jordan watched one since you were here | 0.9 s, once |
| New lands on its show; in Lit the screen switches on | this came out since you were here | 0.4 s, once |
| A ring round a face | that person is there now | while they are |
| A band of light over the yellow act | its last hour | every 4 s, in that hour |
| Done, then the next thing slides into its place | that's off your list | 0.42 s |
| The score rolls; the ball travels its line | the game moved | 0.4 s and 0.7 s |
| A show's art carries into its page | you went in; Back lands where you were | the tune-in's own |

Transforms and opacity only. Reduced motion gets the end state of each, and nothing repeats.

## My team

A game is one of the things I watch, with two colours and two marks for its art. When two teams wear nearly the same colour (two navies),
the home side wears its second. Before it: the names, the hour, the line. On: the score, the clock, and the ball on a line. With scores
held: "On now" and Show the score, never a number. The rest of the league is one line, and a row of who's playing while games are on, with
no scores. Someone who doesn't follow the team sees "Jordan is watching the Patriots", and nothing else of it.

## A season with no poster, or a poor one

| | No poster | A poster that's only a logo |
|---|---|---|
| Premiere, Feature | the show's name at 64 px on its own colour, as the poster | the logo stands whole; the hour and the act carry the rest |
| Lit | the same on a screen; the room takes the colour | the same, and its light still colours the room |
| Line-up | its name is already the picture: nothing is missing | the backdrop is used, not the poster |

## Where today's things go

| Today | Here | Why |
|---|---|---|
| Up next | the lead | one thing, large |
| Your moves | the lead, then what else is due right under it | a forgetful person sees them first |
| Your shows' posters | the shows, each with where everyone is | asked for |
| Where everyone is | the line on each show | it was its own block |
| The couch's shows | On the couch too, with Join | an invitation |
| Couch feed | the friend's line on the show it's about | no feed to read |
| The stat | the number, as large as the face | a number worth stopping for |
| Games, couch points, TV guide, add a show | four quiet lines at the foot | there, and out of the way |

## What it costs

- **Two small additions to the home read, both already stored:** each season's poster, backdrop and title art
  (`show_seasons.art_url`, `shows.backdrop_url`, `shows.logo_url`), and when someone's place last moved (`show_follows.updated_at`).
- **What this phone showed last time** is kept on the phone, for the once-only motion.
- **Pictures:** the lead's poster and the first show load first; the rest as they near.
- **Ask** is a message in that episode's chat; the game's line and pick use the reads the sports pages already make.
- **No new trips** for the page itself.
