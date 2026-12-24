# The whole app, as two people (2026-12-23)

> **Status (2026-12-23): Done as a review; its small fixes are on branch `persona-pass`, not released.** The list below waits on the user's order. Create a game has its own page:
> [design-round/create-a-game-verdict.md](design-round/create-a-game-verdict.md) (4 and 4). What it leaves is BACKLOG 700 to 709; 1 with 7, and 5, were built later the same night ([partway-spec.md](design-round/partway-spec.md), [your-night-spec.md](design-round/your-night-spec.md)); 6, 11, 12 and 14 the next morning ([one-matchup-spec.md](design-round/one-matchup-spec.md), [place-a-bet-spec.md](design-round/place-a-bet-spec.md)), and the scores below are from before them. The story: https://claude.ai/artifact/7e5hrbdLrCcmCvqMuzigYf.

**Grandma** can't open a PDF, reads the biggest thing on the screen and taps it. **The data lover** wants every number behind a number, one tap away. A nine means you'd show it to a stranger as the reason to join.

**The app is around a 6 for both, and nothing scored a 9.** It's best the moment something's finished (the final score, the finale, "Seen it, show me") and worst while you're waiting or watching. Somebody partway through a season, the commonest person here, is served worst: on a
show with games, the biggest button offers the results of an episode they haven't watched.

## The list

Ranked by how often people are there (5 = every visit) times how far from ten it is, with a nudge where I saw worse than the score. How often is my guess. The scores are readers' who had only pictures and the job.

| | Area | How often | Grandma | Data lover | The one change worth most | Size |
|---|---|---|---|---|---|---|
| 1 | **Tonight, partway, many games** | 5 | 4 | 5 | "Watch Episode 8" is the one yellow button, as on a show with fewer games; the reveal is what you tap after | a night |
| 2 | **Home** (today's; the new one is off) | 5 | 5 | 6 | One line first: what you owe, or "Nothing to do", then your place and how it moved in each game | the new Home, or a night |
| 3 | **Watching a sport live** | 4 | 4 | 5 | Your bets in words where the dashes are: "Pick: Patriots, ahead 17 to 7" | a round |
| 4 | **Watching a show: its games and cast** | 4 | 3 | 6 | One large line on how you're doing, your people under it, in the space that's empty | a round |
| 5 | **The reveal** (4 and 3 before tonight's fix) | 5 | 5 | 6.5 | One "Your night" slide after the recap: every game, a line each, led by a sentence | a night |
| 6 | **A sport's game on one matchup, its own page** | 3 | 3 | 3 | Two big team buttons on top, everyone's picks under them, no season furniture | a night |
| 7 | **A game's page, partway** (eight kinds) | 5 | 6 | 6 | The card says "Go and watch Episode 8"; what helps you choose sits beside the choice | a night, with 1 |
| 8 | **Chat** (a show's tab) | 3 | 5 | 2 | It fills itself with what happened each episode and one thing to answer | a round |
| 9 | **A sport's Games tab** (before tonight's fix) | 3 | 3 | 5 | What's next comes before what's over (four screens down is now one) | an hour more |
| 10 | **Tonight, partway, few games** | 5 | 7 | 6 | Your place and points in each game, where it says only who's still in | an hour or two |
| 11 | Placing bets (the sheet) | 2 | 3 | 4* | One question at a time: a face, 25, 50 or 100, "Place this bet" | a night |
| 12 | Waivers, somebody to replace | 2 | 3 | 4 | "Jelly went home. Pick someone new", the free people right under it, each with a number | a night |
| 13 | TV guide | 2 | 4 | 3 | The week in a list, day by day, with times and your games on each | an hour or two |
| 14 | A matchup before kickoff | 3 | 6 | 6 | The two teams look like the buttons they are; the numbers say where they're from | an hour or two |
| 15 | A player's sheet (sport) | 2 | not hers | 4 | A real line for the position: carries, yards, catches, touchdowns, week by week | a night |
| 16 | A show's Games tab | 3 | 5 | 7 | A line a game first: name, place, gap, last episode; the cards under it | a night |
| 17 | The bell | 3 | 7 | 5 | "Join" on the item, and news of your place | an hour or two |
| 18 | A league's page | 3 | 7 | 5 | Seeds and the cut line in Standings; "Scores hidden" only when some are | an hour or two |
| 19 | Bingo | 1 | 4 | 2 | Tap the squares where you see them; count squares when nobody has a line | a night |
| 20 | Episodes | 3 | 7 | 6 | "What happened" under the title; the vote says who voted for whom | an hour or two |
| 21 | A cast member's page | 2 | 5 | 7 | Two sentences on who they are, then their points by episode | an hour or two |
| 22 | The cast, and every stat | 2 | 8 faces, 4 stats | 7 | The faces first, the filters under them | an hour |
| 23 | The couch's pages (rankings, numbers, trophies) | 1 | 4 | 4 | One table for "who's the best of us": wins, average finish, head to head | a night |
| 24 | A draft in turns | 1 | 8 | 5 | One number on each face | an hour or two |
| 25 | The admin desk* | rarely | 6 | 7 | Nothing pressing | |

\* My own score, not a reader's.

**Leave these alone, they pass:** a matchup that's final (8 and 7), "Seen it, show me" when results land (8 and 7), the finale's reveal (7 and 7), a game's page once it's over (7 and 7), the cast's faces (8), your team after a draft.

**If only three:** 1 with 7 (one decision, one night: what the yellow button is for somebody who hasn't watched yet), then 4, then the reveal's "Your night".

## What it missed (2026-12-23, afternoon)

The screens with no design pass since the Prime Time look, and not among the 25 above, by how often somebody meets them (my guess). BACKLOG 830 for the lot. The Scoring round
([scoring-spec.md](design-round/scoring-spec.md)) takes 2, 20 and 22, the points in 4 and 13, and the scoring in 12 and 19.

| | Screen | Where |
|---|---|---|
| 1 | Episodes you've watched | `watching/where.tsx` |
| 2 | A game's Rules | `show/league-sheets.tsx`, `show/game-sheets.tsx` |
| 3 | Where everyone is, and a person | A person's sheet had its sports put right on Dec 23 |
| 4 | How it works | `show/how-it-works.tsx` |
| 5 | Add a show or team | `watching/search.tsx` |
| 6 | The GIF sheet | `ui/gif-sheet.tsx` |
| 7 | Finished games | |
| 8 | The older episode page | `show/episodes.tsx` (`EpisodePage`, `EpisodeNight`), still opened from Previously on and a castaway's sheet: it should go, and those two open the new one (`show/record/`) |
| 9 | Polls | |
| 10 | Plan a watch along | |
| 11 | Recent changes | |
| 12 | Start a game's deeper settings | |
| 13 | Getting a show ready | `show/getting-ready.tsx`, `show/make-game.tsx` |
| 14 | Missing results and recaps | |
| 15 | A league's Players, Chat, Call the season | |
| 16 | Your couch's moments | |
| 17 | The public pool for somebody alone | |
| 18 | The tour | |
| | **Only whoever runs a game** | |
| 19 | Manage this game | |
| 20 | This season's rules | `backstage/rules.tsx` |
| 21 | Games you run, and Results | |
| 22 | The maker's Scoring | `show/scoring.tsx` |

**Of the 25 above, today:** built and live 1, 5, 6, 7, 11, 12, 14; partly 9 and 24; 2 is live behind each person's switch; 3 and 4 are the watch along's release; not built 8, 10, 13, 15 to 23.

## What runs through all of it

- **The loudest thing is often a chore or a trap.** On most of the unfinished games' pages the yellow button is "I've watched Ep 8 · Reveal", false for whoever's reading it. Both Grandma readers had her tapping Reveal.
- **The choice and what you'd choose on are on different tabs.** Votes against somebody are on the bet sheet and not in the survival pool; your record on a question is in Standings, not beside the question; a draft has faces and no numbers.
- **Words only we know:** stake, claim, lock, waiver, bonus bets, queue, calls, sheet, settling. The same few do most of the losing.
- **What moves is mostly right.** In the reveal and the setup I filmed, a face lands, a row arrives, words come up in reading order. What sits still and shouldn't: a game being made, a friend joining, your place changing on Home. I found nothing moving for no reason, but I filmed those two and looked at the rest as stills.
- **An older hand shows** in Home for somebody alone (dashed boxes, coloured stripes), the couch's pages (solid white tabs, gold boxes) and a sport's single game page (pink ribbon, dashed box).

## Area by area

The proof is a folder of pictures an area on this machine, `.session-loop/pp/readers/` (they have faces in them, so they aren't committed).

**Tonight** (g1/tonight-behind, tonight-behind-ten-games, tonight-results-in). Came for: where am I, what now. With few games it's right at once: "5 to watch", "Watch Episode 7". With ten, "Watch along" is a thin row under a big white "Reveal Ep 8". "1 team is short in Fantasy league" doesn't
say whose. "All set" sits beside a "Lock in" button. With results in, "Seen it, show me / Not yet" is the best pair of buttons in the app, though a bigger "Watch Episode 13" sits right under it.

**The reveal** (g1/reveal-middle-of-a-season before, again/reveal after, reveal-finale). At your own pace it left out the opponent, the why, the tables and the write-up, and ended on ten lines of small print; Replay of the same episode had them all. Fixed tonight. Still: ten verdicts and no answer to "how
did I do"; Bingo's slide is an empty board; the fantasy slide's last row, yours, is cut at 844; the write-up can tell a secret role that the points hold back ("Told once they've left"); the finale tells each game twice, then again.

**Watching along, a show** (g1/watching). It starts well, then four rows of small cards over an empty screen. "Level", "Bench 0", "Finale" and "+6" are our words. The yellow "Score it, next: Vote out" sounds as if it votes. The controller opens Make a game, where people look for their games. Two lineups side
by side, a tap under a game, is one of the data lover's two favourite moments.

**Watching along, a sport** (g4/watching-live). The field is the best single piece here. The strip over it reads "–", "–", "–", "200". "On nobody's square · 7–7" at 7 to 17 is the first quarter's score, unlabelled. (Its Stats read nought all round in our pictures. That's our recorded game, whose box
score is emptied on purpose, not the app.)

**Home** (g3/home-busy, home-relative, home-alone). The thing owed is on top; a second one is a small "1 due" further down. No rank says if it moved. "and 7 more games" opens every game, starting with another show's. "771 back of Alex" is Couch points, not a game. Somebody alone meets a black box and has
to scroll three screens to start a couch (a new person's first evening is another session's).

**A game's page** (g2, a folder a kind). Grandma and the data lover: fantasy, week by week 5 and 6; Outlast 6 and 7; survival pool 6 and 5; prediction sheet 7 and 7; betting 7 and 7; season predictions 7 and 4; confidence picks 4 and 7; bingo 4 and 2; a lineup game that's over 7 and 7. Your place and your
people are near the top on every one, and the reader who added up the tables found them right. Season predictions never says you're in the best spot when you are. "Could reach 46" on Outlast is the best figure in the app, and it's on the third tab.

**Chat** (g3/chat). Seven grey lines of who revealed what, and a box that says "Message the couch".

**Sports** (g4). A final: 8 and 7. Before kickoff, "Tap who wins" is small, and Yes and No below it look more like buttons. The page of a game made on one matchup says "Your season", "Game 1", "Before each of their games", and shows the teams twice, the first time not as buttons. Gibbs, a running back, is
one number: 21 touchdowns. "Scores hidden" can sit over scores that show.

**Moves** (g2/betting, waivers, draft-in-turns). The bet sheet is two and a half screens with the amount a screen under the faces, and a ticket box already ticked. Waivers says "1 to replace · 2nd in line of 5 · one team each" before "Jelly went home". A draft in turns is clear at once.

**Episodes, the cast, a person** (g3). Who left is huge and right. Every stat is deep and good; its long names ("Contributed to money earned in a mission") read like a form.

**TV guide, the bell, the couch** (g3). The week is a row of tiny smudges. The bell's words are clear, and there's nothing on it to tap to join. Previously on opened on a football game where "Nobody went home", 87 Rams "by tribe" (fixed). Trophy shelf counts three games of one season as "3 seasons played".

## Fixed as I went

Each its own commit on this branch, or one of a handful of small words together, checked at 390 on the screen it changes.

| What | Before | Now |
|---|---|---|
| **The reveal at your own pace** | "+3 points" | "You and Rex tied, 3 to 3", why, every table, the write-up; one button at the end |
| The finale's winners | "Dina", a tribe that had merged away | Sharonda; Eric and Sharonda |
| Votes against, Voted right | Kirby 2, and "2 of 3", beside a table showing 4 and all right | The table's own count |
| Tonight, and the line under the bar, partway | "Ep 11 · Waiting for results · Get the results" | Said once you're up to it |
| A game's page, partway | "Ep 8 to 12 are out"; "Castaways" on The Traitors | "Up next: Episode 8 · 5 to watch"; "Players", "Cast" |
| Previously on | Opened on a football game | Shows only, the ones you're partway through first, and what happened each night |
| A sport's Games tab | Thirteen results before anything to play | Three, the rest a tap on |
| Watch along | Choosing another game left the first one open | Opens the one you chose |
| A person's page | Cut at the nose | Their face |
| A running back's week | "2 TD · 1 TD", "Nothing counted" | "2 rushing touchdowns · 1 receiving touchdowns", "0 TD" |
| Small words and numbers | "15,000.0"; "1 of 1 · Last one"; "All 14 out"; "tap to join" on your own game; a tie "Called off"; "No 2" | "15,000"; gone; "10 to watch"; gone; "No result"; "No change" |

The first row is more than a word: it gives the own-pace reveal the slides Replay already had. It's the one to look at before it ships.

## Checks

The type check is clean, and so is lint with the style baseline as of the third batch of fixes; 4,275 unit tests pass (on a migrated copy). `check-own-pace.js` and `check-reveal-linked.js` pass. `check-reveal-asks.js` fails and crashes at the same places on the code this branch started from. No long
checks: nothing here changes how a game is scored.

**How it was walked:** yesterday's backup of production on this machine with the couch's names replaced, plus made worlds (a live football game, a draft, a waiver week, somebody alone), driven by `scripts/dev-test/drive.js`. Readers saw only pictures and the job.

**Not covered:** a real phone; sports other than football past a glance at basketball; an auction; trivia and polls; a couch of twelve; a couch of four on a season of its own. Left out on purpose, other sessions have them: settings and profile, signed out and a first evening, the watch along's talk, the Games wall, the new Home.
