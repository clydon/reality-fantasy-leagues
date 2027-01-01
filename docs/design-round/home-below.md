# Home, below its first screen

> **Status (2026-12-24, 6 AM): finished on `home-below`, joined with release 5.9; the story is with the user:
> https://claude.ai/artifact/76qFWeK6RZ79S5KZdZe7u3 (private).** Built 2026-12-23, for everybody on the new Home; the user sees it finished before it goes live. They agreed
> the TV guide folds into Home ("7. TV guide: its own page → part of Home"), so it's way 1 with way 2's shelf: the week open under the posters, then
> each of us, and a tap on one of us opens everything they're on. The two ways as drawn: https://claude.ai/artifact/95Cte6RsFoxVtHE8hwGk7Y (private).
> The first screen is [hub-channels.md](hub-channels.md)'s, untouched but for Add, which never scrolls away.

## What it's for (Intent)

The first screen answers "this show: what now?". It can't answer three things, and they're the page's whole job:
1. **What's on that I haven't got?** and take it up from there.
2. **What is each of my people on?** by person; the first screen has it by show.
3. **How do all my games stand together?**

Anything else is somewhere a person would look for it, and More is gone:

| Was here | Now |
|---|---|
| TV guide | **it's this:** the week, and each day's whole list. Its page, four filters, day cells and "At your own pace" went with the older Home (2026-12-25); its address opens Home at the week |
| Add a show | the row's last card, its plus always in sight at the edge till then (one search), and Add on every card and row that isn't mine |
| Your shows | behind my picture, and each show's ⋯ |
| Who joins in (it was Couch points), the trophy shelf | the couch's name |
| Previously on | who's on a show (a tap on its faces): "The story so far", that show's |
| By the numbers | the couch's name, since its page was redrawn with all of you first (look-couch-spec.md); a season's own, the same sheet's "The season in numbers" and the show's cast |
| Who's seen what, on every show | **gone:** each channel says it already, and a tap there has everyone. By person is what was missing |
| Two to ask, in On the couch | the person's own row |
| Hide from guide | **gone:** what's hidden stays out, and a day's list has one tap to bring it back |

**In order:** the week, the couch (each of us, then the GIFs and the words), my games, a number that surprises, the one next thing while it's filling up.
Nothing said with nothing to say; what the first screen's line has just said of someone isn't said again (their next thing is).

## What must be seen first (Perception-First Design)

1. **The next heading says what's down there** at the screen's foot ("Tonight"), in its own words, never a container's ("More").
2. **What I can add is one mark in one place:** a quiet bar under the poster, or a pill at a row's end, on
   nothing that's mine. Never white, and never on the picture: one bright thing a screen, and it's what to do next (the first screen's).
3. **Time belongs to the row, not to each card:** the title is the day being looked at, and changes as the row is slid.
4. **Known by its poster,** the name and "8 PM on Bravo" under it.
5. **A person is a better reason than a crowd:** a friend's face on a card, and their row, before what's popular; popularity said only where it's true.

## The rules (`src/lib/hub/below.ts`, `tests/hub-below.test.js`)

- **A day's row:** mine, then ours, then up to six of TV's own that are worth it (below). A day with nothing isn't there. It ends in **The rest of
  Wednesday**.
- **What's worth it** (`src/lib/game/tv-picks.ts`; the user, 2026-12-26: "there's too much junk in the tv guide. We should prioritize competition,
  reality tv, award shows, and trending shows", and 2026-12-28: "still too... irrelevant"): **only what a great many people know and are watching now.**
  A competition or reality show that 45 people or more have rated on TMDB and that's looked up now (Below Deck 72, The Traitors 77; the ones they
  minded, 21 and 7); a drama or comedy everybody's heard of (300, and looked up a lot), two a night at most; anything in the week's 40 most
  watched, however new; an awards show or a holiday's countdown that's known at all. A season's first night is no reason of its own, and an old show
  going round again is out. Competitions first, then reality, award shows, a holiday's night, what's trending, a place for each kind before a second
  helping of any. TVmaze says what a show is and TMDB how well known it is (`tv_fame`, asked by the daily job), since TVmaze's own popularity puts a
  horror host's film night beside Below Deck; with no TMDB it goes by the listings alone. No show is named in the code.
  - **A thin night isn't filled up.** One worth it is one. Tonight also has up to two of what everybody's in the middle of on the streaming services,
    out in the last ten days, which its line says ("Trending on Hulu"). A night with nothing says so on the card its row ends in ("No big shows on
    Saturday, See all"), and the next day's posters stand beside it with their day and date before them, so they're never taken for that night's.
  - **Judged on eight real weeks** of fall and winter, every evening name by name: set on four, tried on four others. To do it again,
    `scripts/dev-test/tv-weeks.js`. `tests/tv-picks.test.js` holds it to two of them, and `scripts/dev-test/guide-copy.js` shows one on Home.
  - **When it's on** ("On now", "Starts") has a strip of its own under the poster, never on it: a show's name runs right across it
    (`src/new/ui/when-strip.tsx`).
- **The day's list** is that row and the leagues, by the hour, so what's on at nine is one place to look; what has no hour is last, under Any time. At its
  foot one shut row, **Everything else on TV**, with how many, opens in place (open by itself with nothing over it). ‹ and › (or a swipe) are the days
  either side. No news, no daily soap, no sport's own broadcast.
- **A sport is one line a league** (`couch/where.ts` foldSports, followedHere), with the day's games of the teams somebody here follows, two or three named,
  and never one a team. Only for somebody with a sport of theirs. In the playoffs, a team's next game isn't said while its last one's score is held.
- **On a row, and under a poster of mine:** Add where it isn't mine; **Watch together** where it is (on a couch, and not once it's on), which plans a night
  of it; "2 going" where one's planned, which opens it. Whoever else is on it is named, never a face alone ("Riley watches").
- **Somebody's news:** started (taken up this week, three episodes in at most), finished, watched; else what they're on. One I haven't got first. What
  the first screen's line has just said is passed over where they've another as good.
- **A tap on somebody** opens their shelf there: every show they share and how far, and them beside me ("1 ahead of you"); then a line a league with their teams.
- **Somebody who keeps it to themselves** isn't there, and nothing counts who's missing.

## Add a show (the sheet behind Add)

It had never had a design pass; it's Home's own language now.
- **Before you type:** what your couch watches, posters whole, who's on each standing on it, Add under it (it was landscape crops with a second
  title over the poster's own).
- **Found:** a small whole poster, its name, its line, and Add at the end, or "On your list". Where it stood as a game ("Ready", "Not a game yet",
  "Latest season") was the desk's word for it and is gone.
- **How far are you?** in words, as the first evening asks it (`welcome/how-far.tsx`): all caught up, partway, haven't started, which is what's chosen
  till you say. It was a stepper from 0, a tap an episode. A mark on a show of yours is still the season's episodes.

## When the couch is quiet

- **Ask them** (`lib/server/watch-ask.ts`, migration 0502): nobody shares a thing I haven't got, so their own Home asks each of them "What do you watch?",
  one time ever, whichever Home they have; Pick my shows is the first evening's own page of posters, then Home. Whoever asks isn't told who'd been asked
  or who answered. **On since 0512** (2026-12-24, the user's yes); one switch, the desk's Settings, "Friends ask each other what they watch".
  - **One time** is a second and a half in front of them: the app put away with no answer is one. An answer given with no signal is told to the server the next time that phone's on
    Home, and a Home a phone kept from before the answer never asks. It's not put over the tour or anything else that's open.
  - **Not put to** somebody who keeps what they watch to themselves (they've said, and what they'd pick would reach nobody), to somebody on no couch now, or to an admin looking as them.
- **Talked about last night** (`tv-listings.ts` lastNightsTalk, `talkOf`): the shows with the most comments on their episode threads, and how many. One ask
  of Reddit a day, in the listings job; only the show and the count are kept, never a title or a word. Built against the stand-in: **its first real try
  is after release** (read app_settings `tv_talk` the morning after).
- On no couch or alone: the week, the talk, then who to bring.

## The one check (2026-12-24, on the built package)

A cold reader (sixteen pictures, no context) and one design reviewer (28 of 40 before the batch), each once.
- **Taken:** nobody could find how to plan a night together (Watch together, on the poster and the row); a face with no name in the week; "Ask" of whom;
  the switches' words on How far are you ("Look up all 12 that are out", "Nothing past where you are shows"); a day picked by keyboard left the old day
  next; Partway didn't look chosen; the search box yellow with nothing due; the invite yellow under a page whose yellow is what's due; a picture that
  doesn't come in Add a show (`ShowArt`, everywhere); GIFs where motion's turned down; words stranded at a line's end; 44 px arrows; a day jumping when the
  listings landed; the guide's old address landing before the page was there.
- **Left:** "Watch Episode 7" on the first screen reads as if it plays (the hub's own, and the user's words for it); "couch" is said nowhere here to mean
  friends; times stand beside a show's name with no picture in a day's list, as asked (a plain list).

## Reads

The home read's own, plus the week's listings after the page is up: one call, a query for the listings and one for what's trending, the same for everybody, kept five minutes by the server and an
hour by the phone. `members[].began` and who can be asked are on the home read from queries it makes already. A friend's shelf asks for the couch's teams
(Home has them already for anybody with a sport) and who's on what now, when it's opened.

## Checks

`tests/hub-below.test.js`; `check-watch-ask.js` (no server needed); `check-hub-channels.js --only=below` (and addresses, where, on the couch, tour);
`check-watch-ask-walk.js` (both phones, Q5); `check-poster-row.js --finished=0|1|3`; `below-shots.js` on `hub-i-world.js` H5 (three of us), Q5 (nobody's added anything), P5 (one show, alone), B5 (behind on two), N5 (nothing of ours this week),
T5 (twelve).
