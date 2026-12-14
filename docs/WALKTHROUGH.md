# Human-like walkthroughs

A walkthrough plays the app the way a person does on a phone, mistakes included: a mis-tap, the phone's Back part-way
through, Escape or a tap outside a sheet, closing something half-done, changing one's mind. Each step says what someone would
naturally expect and records what happened. It isn't a pass/fail check. It writes down every surprise, and the surprises
become backlog items for a fixing session.

**Run it:** `node scripts/dev-test/walkthrough.js [--world=show,sports] [--only=<ids>] [--width=390] [--out=<dir>]`, against a dev
server (BASE) running this checkout and the local database. It writes `walkthrough.md` (a table per scenario: you do, you'd
expect, what happened, a verdict, the shot) and `walkthrough.json` beside the screenshots. Worlds: `show` is new-fixture's couch
on ZT Survivor 51 with Episode 6 on air; `sports` is `scripts/dev-test/sport-week-world.js`'s stand-in football and baseball
leagues. Verdicts: "as expected" or "NOT as expected" where the page can say so, "look" where only the screenshot can.
Add a scenario by adding an entry to the script's list. Screenshots stay local: they hold castaway photos.

## Round 1 (2026-11-29, 390 px, master bf544832)

28 scenarios over Tonight, the live view, Score it, Your moves, Start a game, a league's This week, Schedule, a team's schedule
and the game and series sheets. The fixes are BACKLOG 279-290 ("Walkthrough round 1"), worst first. What held up and what
was only noticed are below.

### What went wrong

| # | Where | You'd expect | What happened |
|---|---|---|---|
| 279 | This week, a call's pill tapped twice | The second tap undoes the mis-tap completely | The pick goes, but the couch's one-game Pick'em the first tap made stays. Your move then nags "Fill in your sheet", and Your games here lists "Call it · Cowboys at Eagles" |
| 280 | That leftover game | Named for this week (Week 12) | Named "Cowboys at Eagles, Week 3" |
| 281 | Tonight › Survival Pool's Pick › Not yet › Danny, then the phone's Back | Asked whether to save Danny, or Danny kept as a draft | The sheet closes and the choice is gone without a word. A Save button had appeared ("Saving doesn't lock anything") |
| 282 | Start a game › Outlast › Set it up, then the phone's Back | The step before (Choose a game), my choice kept | The whole of Start a game closes. From a game's sheet: Choose a game › Back closes both sheets instead of returning to the game's sheet |
| 283 | The live view's X, then the phone's Back | Back goes to wherever I was before Tonight | Back reopens the live view (the X goes forward to Tonight instead of back). Back on Your night (after End) stays on Your night |
| 284 | Just after Start, and after Follow | The live view's X and clock are there to use | "Locked in for Episode 6. Enjoy it. Undo" sits over the top bar for 10 seconds; Follow's toast covers the league's header the same way |
| 285 | A sheet opened from a sheet | Back unwinds one level at a time | Series › a game's sheet: no way back to the series, and Back or X close both. Score it › Immunity › "Which tribe won?": Back closes Score it entirely, not back to the tiles |
| 286 | The league's Schedule tab, after looking at the Jets | The league's schedule | The Jets' schedule (the tab reopens the last team looked at) |
| 287 | Suggested's X, tapped by mistake | It goes, with an Undo for a moment | Gone for good, no Undo |
| 288 | A call's pill | The page stays put | The split bar appears under the card (and goes on a take-back), moving everything below by about 80 px each tap |
| 289 | End (in the clock sheet) | It asks first, or ends with an Undo | Ends at once on Your night. Keep watching is there, so it's recoverable, but there's no question and no Undo |
| 290 | Before you watch, Episode 6 | One count of what's left to set, everywhere | Tonight: "2 to set" (Outlast's claim and Survival Pool's pick). The Games tab's strip: "1 to set · Replace Carter", though its Survival Pool row says "Pick a survivor for Episode 6". The Start sheet lists Lineup League and Pool Party, not Outlast |

### What held up

- Start watching, then Back or the Start sheet's X: back on Tonight, nothing locked, still Start watching.
- Your moves asks "Have you started watching Episode 6?" before any pick can change. A good guard.
- A game's sheet: Back and a tap outside both close it, and This week keeps its place. Back from a team's schedule returns
  to Every team where it was.
- The division picker: Back without choosing leaves All; a chosen division holds across weeks.
- A call switched from one side to the other in one tap, and a tap on the same side took it back.
- A half-typed comment is still in the box after closing Reactions and opening it again.
- Score it: Escape closes it with nothing saved; a picked tribe says "tap yours to take it off".
- Ending is recoverable with Keep watching.

### Round 2 (2026-11-29, branch sports-polish, after docs/PLAN-sports-polish.md steps 0-6)

The same scenarios and four more (a daily sport's This week, the call's game by week, the season call's Undo, a take-back by
the result's own Undo): 100 steps, none not as expected. Every round 1 finding is fixed or closed (BACKLOG's closed list) except
284, the toasts' place, which waits on the user. Changed by the redesigns rather than fixed: the split row (288) is gone with the
card's row as the call; rivalry suggestions left This week (the card is the call and shows each side's fans).

Found and fixed in round 2:

- A league with no standings said "Every team is below" over nothing, so nobody could follow a team: Every team now lists the
  league's teams (6a48425e).
- Score it's result now lands with a bar and its own Undo ("Dina won Immunity · Undo"): the take-back the scenario looks for.

## Round 3 (2026-11-29, branch sports-polish, `--world=more`)

The hub, a show's Games tab, Start a game's later steps and the reveal: alex, and sam two episodes behind. 23 steps. Back held
everywhere it was tried: the hub to a show and back, a game's page from the Games tab and back, a setting's choices inside Start a
game and back to Set it up, Catch up and back. What went wrong:

| # | Where | You'd expect | What happened |
|---|---|---|---|
| 291 | Tonight › Watched some already? › Ep 4 › Yes, Ep 4 › the reveal starts › Back on its first slide | Episode 4 counts as revealed (I said I'd watched it), and Tonight still offers its reveal, which I skipped | Tonight moves straight to Episode 5; nothing on it offers Episode 4's reveal again |
| 292 | Start a game › Outlast › Set it up › the sheet's X, then Start a game again | My setup kept (or a question before losing it) | It closes without a word and opens fresh on Choose a game: the setup is gone |

Both fixed the same day: Tonight shows "Episode 4's reveal · you left it early · Watch it" above the episode up next (a replay,
or set aside), and Choose a game leads with "Pick up where you left off · Outlast · your setup kept" (2d5b0758 and the commit
after it). The scenarios check both.

What held up: "Watched some already?" is clear (Tap the last one you've seen, a ring a row, then "Yes, Ep 4"); the reveal opens on
"Last time on ZT Survivor" with Skip at the top right; Catch up asks before starting.

### Noticed, not filed

- After a pick, Score it's sheet stays open, so the result landing behind it isn't seen. Worth a design question when 285 is
  fixed, not a bug on its own.
- The Jets' season says "Nothing played yet" while their game is live.
- The stand-in baseball league's header says "Week 5 · 2026"; check a real MLB league before calling it wrong.
- A team's schedule still shows two Follow buttons (already in PLAN-sport-show.md's noticed list).
- The fixture's people show as usernames (zt_nd_riley): the fixture has no display names, not a bug.

## Round 25 (2026-12-13: the DIY baseline, doing it all yourself with nobody's automation there)

Step 2 of a human walkthrough design session (today's app, before anything is designed), for the DIY round.
`walkthrough.js --world=diy` against a dev server whose bot is away (`LLM_BROWSER_API_URL` blank): 81 steps at 390, 57 as
expected, 17 not, none the walk couldn't do. Scenarios: diy-joanna-nothing, diy-sam-nothing, diy-riley-who, diy-joanna-seen,
diy-writeups, diy-joanna-fill, diy-sam-after, diy-wrong, diy-describe, diy-new-show, diy-writeups-copy. The moment: Episode 6
aired last night, whoever runs the games is away, our bot is away, nothing is in. Not ours to walk, so stood in for: ChatGPT
itself (a blank page; its sign-in, whether it sends by itself, the wait and its Copy button), the phone's clipboard and the
iPhone's Paste bubble, and coming back by the app switcher. The answers pasted were made by hand from each question's own
skeleton; no AI wrote them.

**The counts.**

| Job | Taps in the app | App switches | Trips to ChatGPT |
|---|---|---|---|
| Joanna (a player), nothing in: get anything | none offered | 0 | 0 |
| Riley (a Game admin): who went home, by hand | 4 on Results (Enter it yourself, a face, See what changes, Apply) after 3 taps that end at a page with no Results on it | 0 | 0 |
| Joanna, who went home in: the full results | 1 (Seen it, show me) + 6 through the reveal (or Skip) + 4 (Fill it in, Open in ChatGPT, Paste the answer, Use this answer), plus Copy at least in ChatGPT | 2 | 1 |
| A brand-new show until someone can start a game | 16 (4 a trip) | 8 | 4: how it works, who's in it, what scores, what happened |
| Describe a game | 2 and the typing | 0 | 0 (none offered) |
| Flag a wrong result | 5 | 0 | 0 |
| A write-up, a show the couch only watches | 2 (Copy the question, Save) and a paste by hand | 2 | 1, found and opened by yourself |

### What went wrong

| Where | You'd expect | What happened |
|---|---|---|
| Tonight, a player, nothing in | How I did, or one thing to tap to get it | "Up next · Episode 6 · Start watching", and lower down "Waiting for results: who went home usually lands a little after the episode ends". Nothing lands: no bot, no schedule. Episodes says "Ep 6 aired · results soon"; the stage bar says "Final results by 12:00 PM tomorrow". No screen says it's waiting on a person, or on whom |
| The same player, wanting to help | She watched it: she can say who went home | No screen offers it, and the server refuses all three ways (pasting who went home and entering it by hand: "Only whoever runs a game here can open this"; the full question: "Reveal Episode 6 first") |
| Tonight, a Game admin, nothing in | Told Episode 6 needs who went home, one tap to do it | The same waiting card as a player's. ⋯ › Games you run here › Lineup League ends on Manage this game (the lock, waivers, join requests): no Results. The Results page is linked from two places only (a finished season's job about someone the results never sent home, and "Fix who went home" on the page of an episode the runner has already seen): the walk reached it by its address |
| Results › Enter who went home › See what changes | What it does | The preview and the toast say "Apply to 1 game" (the one she runs). It went into all three of the couch's games and another couch's game on the season |
| Fill it in, on Tonight | Near the top once I've seen the episode | 1,135 px down a page 844 px tall, under the next episode, the strip, two add/drop lines, a notification ask, Watch it together and the bingo card |
| Fill it in › Open in ChatGPT, then the phone's Back | The sheet where I left it ("ChatGPT is answering") | The sheet closes; opened again it starts at step 1, "Open in ChatGPT", as if nothing was asked |
| Paste the answer, the wrong thing | What's wrong with it | One line for all three wrong pastes (a sentence of ChatGPT's, half the answer, the answer to who went home): "That doesn't look like the whole answer. Copy all of it, from { to }." |
| The paste box | Nothing given away | The pasted text sits in the box in plain letters: `"name":"Cristian Chavez","how":"Voted Out"`. On Results the sheet tells a runner who hasn't watched to "copy it without reading" |
| "Nothing copied yet" | Out of the way | The toast lies over the answer box and half over Open it again and Use this answer (BACKLOG 384) |
| A pasted answer nobody's AI wrote | Some check it came from the question | 15,305 characters of hand-made JSON: "Looks right: answers for 18 people", then in every game on the season, another couch's included, kept as "paste by jordan" |
| After Use this answer | An Undo on the toast, Tonight or the episode | "Thanks! Every game on the couch is scored", no Undo. None on Tonight or Episode 6's page, and neither says who filled it in. It's under ⋯ › Recent changes (the couch sees the list; her line has Undo) |
| Something wrong? › Send | Who looks at it, and when | "Sent. It's checked against the next answer." No next answer is coming (the bot away, the tie-break run off); the episode's page shows no sign of the flag; one row kept, nothing else happens |
| Something wrong? › a person, then the phone's Back | Back to "Who is it about?" | The whole flag sheet closes |
| Episode 6, no write-up (a game's season) | A way to get one | No card at all. The server lists all six episodes as missing a write-up; the card is drawn only for a watched episode with no results revealed |
| Fill in what happened › copy and paste (a show the couch only watches) | The results sheet again: Open in ChatGPT, steps, a check | A different sheet: "Copy the question", a box, Save. Nothing opens ChatGPT, no steps, no check before Save |
| Describe your game, the bot away | Told before I type, or offered ChatGPT myself | Typed and sent, then at once "Our AI is away right now. That one didn't count, and your words are kept", Try again and two games by tapping. No "ask ChatGPT yourself" |
| A new show's Getting it ready | The steps in the order shown | The slates read How it's played, What scores, The contestants, Episodes; it asked for how it works, then who's in it, then what scores, then what happened. After the first paste the slates' names changed to the show's words (The teams, Legs) |
| The new show after four trips | Ready | "What happened is in. We'll grab the rest one at a time, about 9 min for all 3 legs, and let you know." Three episodes' results are queued for the bot, which is away; the header stays "Getting ready · Legs 0/3"; there's no way to bring them in yourself |

### What held up

- Nothing of Episode 6 reaches Sam (three behind), before or after results; he's asked for nothing.
- Enter who went home yourself: a second tap unpicks a face, the preview shows whose standings move before anything applies,
  Undo on the card takes it back from every game, and it can be entered again.
- A tap outside any of the sheets closes it and changes nothing.
- The Fill it in sheet with the bot away goes straight to the three steps; "Paste the answer" with nothing copied says so; the
  whole answer reads "Looks right: answers for 18 people" and one tap scores every game.
- Her own paste is hers to undo (the route allowed it; Recent changes offers it).
- Getting it ready says "Waiting for our bot to come back" at once and offers "Ask ChatGPT yourself, free" on the step it's
  on; a paste that can't be read keeps the place ("That doesn't look like the whole answer yet: copy all of it, JSON and all");
  after four trips the show's Games tab offers Start a game.
- Describe kept the words typed and didn't count the ask.
- A wrong write-up paste is refused in words ("That answer has no recaps in it"); the right one says "Filled in 3".

### Noticed, not filed

- Each question is long: the message typed into ChatGPT is about 296 characters and points at a page of 46,307 characters for
  the full results (21,069 how it works, 13,789 what scores, 3,374 who's in it, 1,026 what happened).
- Getting it ready's sheet has two yellow buttons at once (Ask ChatGPT yourself, Go to the show).
- Episodes' row for Episode 6 cuts its line off: "You -3 so far in Weekly Lineup · full sco…".
- Tonight's "Through Ep 5 · 1 behind" opens Episodes you've watched, which says a player's place moves only by revealing; with
  nothing in there's nothing to reveal, so someone who watched on TV can't say so.
- The dev server compiles each page on its first visit: the walk waits for a page to stop filling in (its `settled`).
- The new world leaves no rows (the fixture's down takes the added show with it); who takes the findings is the DIY round's
  design (the main session), not a fixing session.

## Round 24c (2026-12-07: every value drawn, on the mock)

95 steps, 95 as expected: each picture played to its lowest and highest values (hearts for lives, a team's faces, a race's track,
knockouts down the strip, traitors' masks, teams, a parlay's legs, a question's episodes). Found by drawing them: values the engine
allows that this couch can't play (5 Traitors for 4, 5 each in turns for 13 still in): steppers now stop there and say why. A hard-coded
"5 each; 3 play" summary fixed. One run timed out mid-path and passed alone and on the confirming run (noted). The pictures:
[design-round/create-a-game-pictures.md](design-round/create-a-game-pictures.md).

## Round 24b (2026-12-07: every part of making a game, on the mock)

`walk-mock.js --walk=scripts/dev-test/walks/create-a-game.js`: 70 steps, round 24's paths and nine new (a race and Undo, lives and a
buyback, a betting pool's balance, traitors, a dashed choice, the season's shapes, sports stat scoring, roto, teams). The first run:
Back lost a change made on the screen before (fixed: Back changes the screen, every choice kept) and the sticky Start bar covered the
last rows (fixed: rows scroll clear of it); two misses were the walk's own. Then 70 of 70. The parts:
[design-round/create-a-game-parts.md](design-round/create-a-game-parts.md); the coverage: `scripts/dev-test/create-coverage.js`.

## Round 24 (2026-12-07, a human walkthrough design session: the ways to create a game)

`walkthrough.js --world=create` (cr-ou-votes, cr-own-moment, cr-describe, cr-tinker, cr-live-endurance, cr-live-votes,
cr-sport-start, cr-sport-live): 56 steps on today's app at 390, 14 as expected, 15 not, 4 couldn't (two of those the walk's own
selectors on the sports doors, the rest to look at). The journey: [design-round/create-a-game-journey.md](design-round/create-a-game-journey.md);
the mock `.impeccable/mocks/create-a-game/index.html`, walked by `scripts/dev-test/walks/create-a-game.js` (43 of 43 as expected
after one fix). Findings: BACKLOG 428.

### What went wrong

| Where | You'd expect | What happened |
|---|---|---|
| Start a game, looking for an over/under | In the first view | At 3,090 px of a 7,557 px sheet |
| Start a game, looking for "just say it" | Near the top | Describe your game at 7,605 px, the sheet's end |
| Over / under's setup | The question and the line, mine to set | Fixed to "Idols played this season: over or under 6.5?"; its row opens Asked and Worth only |
| Add a question | Type my own | 17 kinds as text tiles, no field; a tap adds a duplicate silently |
| Watch along, Over/under | My own number | Your own is the fifth chip, off screen; its answers have no over/under (type two answers instead) |
| A sport's game sheet | One way to make a game on it | "Make a game on this one" and "Start a game on · This game" |

### What held up

The watch along's over/under squares drawn as their line, and its own question with typed answers; How long's timeline; the pace
cards naming who's behind; the sports Make a game's squares.

### Noticed, not filed

- The walk's sports steps couldn't find Start a game on the league's first view (it opens on Schedule; the Games tab's tiles start
  one game each): the selectors, not a finding, kept for the next round to fix (cr-sport-start, cr-sport-live).
- A scoring line tapped in Fantasy league's setup changed the scoring at once (with Undo, as the guards allow): the redesign makes
  Scoring a row that opens; nothing to fix before it.

## Round 23b (2026-12-07: the spoiler shield as built, branch `spoiler-shield`)

`walkthrough.js --world=spoil`, rewritten for the shield: 18 steps, 18 as expected. Conor: the hub and the league hold everything
(Scores hidden, 3 held; covers; Watch along on each), Standings name the three games they'd give away, Watch along on Bills at Chiefs
is one tap to Watch from, a quick tap says Hold to show, a hold shows Bengals at Ravens, Hide again covers it, a fresh visit keeps it
shown (from the account) and Bills at Chiefs held, last week's games show by their age, Show all asks naming the games, Keep hiding,
then Show them. Andrew: the hub holds his Jets game, the league's card has a yellow Watch along, one tap to Watch from (Jump to live
underneath). Found on the way: sport-week-world's cleanup reset everyone to live (the old default): now held; the settings column's
own default was false, so 0470 sets it true too. Noticed: the shield's line said "Nothing to hold yet" after Show all ("Nothing held
right now" now); the hub's held tile still opens its sheet first (BACKLOG 427 g).

## Round 23 (2026-12-07, a human walkthrough design session: no score spoiled walking into a league or the hub)

`walkthrough.js --world=spoil` (results-world.js --clinch, Eagles at Jets put on now): Conor (alex) before watching his recording of
Bills at Chiefs, Andrew (riley) 20 minutes behind the Jets, then Conor again with Sports scores on "After you've watched". 28 steps.
What went wrong, on today's default (Live): the hub's Scores strip and the league's Your team card show the live score and clock;
Standings and Playoffs count tonight's two unseen finals; hiding is three levels deep in Settings and nothing on the page offers it; a
shown game lasts the visit; nothing shows a day, a kickoff window or all but one team. What held up: tonight's finals held as "Final ·
not seen" on Schedule, the hub and the Games tab; Your picks holds results ("5 held"); a held game's eye asks before showing; Watch
from (kickoff or your TV's clock) two taps from Schedule. The `spoiled` check over-reads week chips' dates ("Dec 18–24") as scores:
judge its NOT verdicts from the shots. BACKLOG 427; the journey docs/design-round/spoiler-shield-journey.md.

### Noticed, not filed
- A game's sheet asks `/api/seasons/<id>/gifs/2` and gets 403 in the zt world (a console error; its GIF strip doesn't show). Taker:
  the next GIF round.

## Round 22 (2026-12-06, a human walkthrough design session: the couch quieter about sports, a league's front page)

The user: "i need sports to be less noisy on the couch (less mentions in the feed, easier and more intuitive to see games) ... we
can always mention 'User_X is currently watching' ... The Sports/League front page is extremely hard to navigate and understand ...
The games can be folded or maybe organized ... (including ones started only intended to be solo)". `walkthrough.js --world=busy`
(`scripts/dev-test/busy-couch-world.js`: the zt_nd couch on ZT Survivor 51 with eight football games piled up, four of them one
person's, chat in four, Bills at Chiefs on now and Riley watching it, casey on the couch as a Survivor-only member). The people:
Joanna (casey) before the episode, Andrew (riley) on game night, Conor (alex) with a pile. The journey:
[design-round/couch-quiet-journey.md](design-round/couch-quiet-journey.md).

**22a, as it was.** 20 steps; the surprises:

| Where | You'd expect | What happened |
|---|---|---|
| Joanna's On the couch | Survivor talk; football a line at most | 4 of 6 rows football talk from games she isn't in ("Chiefs are cooked tonight · Chiefs, 2026 season"); a tap opened a league's Chat she doesn't follow |
| The hub | "Riley is watching Bills at Chiefs" somewhere | Nowhere |
| The league's front page, game night | The game on now that Andrew plays on | Next Tuesday's game first; Bills at Chiefs only as a row saying "Open the game" |
| Your games here | Which is live, which is when | Rows saying "Open the game"; nothing about when |
| The Games tab's With the couch | The couch's games to join | Every one-person game too: Conor's draft (Ask), his week's Pick'em, Sam's Cowboys season, Jordan's rivalry (Join) |
| The front page's foot | Where the Jets stand | Every division of the league (60% of the page) |
| The rivalry with Jordan | On This week | Not there; on the Games tab both Join (With the couch) and Start (Rivals) |

**22b, as built**, with the journey's paths (`bz-paths`: Show more and Show less, a game and Back, All standings and Fewer, Playing
alone). 34 steps; every path the journey promised is as expected after the walk's own fixes (a case-sensitive check against the new
caps names, a renamed selector, a fold measured before Playwright scrolled to tap it). Joanna's feed is Survivor talk and "riley is
watching Bills at Chiefs · Live" (a tap opens the league; Back returns to the hub where she was); Andrew's front page leads with the
move, On now (the game, "You're playing: Pick'em: Chiefs"), then Your games grouped Live now and Coming up; Show more opens below
without moving the head; Back from a game keeps the scroll (287 → 287); All standings opens in place and Fewer folds back with the
head in view; Playing alone folds the one-person games.

Still not as expected, on purpose or for later:
- Andrew's hub first view: the live score is in the scores strip (ZBUF 7 · ZKC 3), but not how his Pick'em stands. The hub is
  shielded from sports by design; his standing is one tap in, on the league.
- Joanna's Show more: none (the feed is short without sports). As designed.

Noticed, not filed here (BACKLOG 424): the week's Pick'em lists as "Pick'em · ZTCF 2026" where its move says "Week 12"; With the
couch offers a Pick'em on a game already started; the Rivals row says Start for a meeting the couch already has a rivalry on; the
hub's Up next names a team's season ("Chiefs, 2026 season") for a sports move.

**22c, organized by the game itself** (the user: "game should be just organized by actual game (patriots vs bills)"). The same
scenarios with `bz-paths` brought to the matchup cards (three cards, Show 1 more game, a game from its card and Back) and Conor's
pile grown to nine games on five matchups (busy-couch-world.js). 34 steps, 30 of 31 checked as expected (Andrew's hub, by design).
Found on the way: a one-game game's matchup was missing when its episode is linked once a part (counted rows, not distinct games);
fixed in couch-joins.ts and mine.ts. A started one-game game is no longer offered to join.

## Round 21 (2026-12-06, a human walkthrough design session: a week's Pick'em)

The user, after the one-sheet round (BACKLOG 422): "This needs to be approachable and intuitive for casual users. We also want
informed picks ... their record, past games, anyone hurt." `walkthrough.js --world=pickem` (`scripts/dev-test/pickem-week-world.js`:
the stand-in football league mid-week, alex's week Pick'em, two games later today, rosters with injuries). The people: Joanna from a
reminder, Andrew from This week's card, Conor wanting records and injuries before he picks. The journey that answers it:
[design-round/week-pickem-journey.md](design-round/week-pickem-journey.md).

**21a, as it was.** 21 steps, 9 as expected.

| Where | You'd expect | What happened |
|---|---|---|
| The hub's Make your picks | The picks | The league's This week; the picks a second Make your picks away |
| The picks' first screen | The games | The page's head, Your season and the Your answer plate; the first game at the screen's foot |
| Three picks tapped, then the phone's Back | My picks kept | Gone: the form saved only on Save your picks (a card saves on its tap) |
| A tap on a team's name, to read about it | The team's record, last games, who's hurt | A pick |
| A tap on the game's time | The matchup | Nothing |
| A game's sheet, the Players tab | Records, last games, injuries | None of them anywhere |
| The hub after part of the week | How many are left | Finish your picks, no count |

**21b, as built.** The same people and the journey's paths: Conor reads a matchup and goes back (`pk-matchup`), hiding sports
scores (`pk-hidden`), no connection (`pk-offline`). 37 steps; every path the journey promised is as expected. The hub opens the
picks on the games (`?to=move`); each pick saves on its tap (Back keeps them; the row doesn't move: 0 px); Matchup, the whole
time line, opens the odds, the records side by side, the last five (each opening to its score), points scored and allowed, who's
hurt and their meeting, never a pick; with scores hidden the records wait behind Show records; a failed save puts the ring back
and says so. Fixed on the way: the landing hid the question's heading under the sticky bar; "Favored by 3.5" was cut in the text
face (the condensed face fits it).

Still not as expected, on purpose or for later:
- A tap on a team's name picks it. The design keeps the established apps' way (a tap on a team picks it; the matchup is its own
  control) and makes the time line the matchup's door.
- A game's sheet has no matchup and no team link; the Players tab has no injuries. The journey's open question (BACKLOG 423).

## Round 20 (2026-12-04: Make a game polished, BACKLOG 348)

The design round's walk, `walkthrough.js --world=watch` with round 19's scenarios brought up to the design (a tap is the pick, no
take-back on a call, Skip to live asks first, one card in the strip and a line in the chat) and a new `w-story-make` (the menu, a
call's setup, a pool's setup, and the first moment after Start on a slow network, each framed). Confirming walk: 45 of 45 as expected
(51 steps, the rest to look at). The drive's result showed 3 s after it ended (round 19: up to ~30 s). The show world's `calls-main`
framed For now's own-question square. Noticed, not this round's: `calls-before`'s first step checks Tonight's calls row 4 s after
load, before the row has come (its next step taps it fine). Story: https://claude.ai/artifact/EsGneue1b657dhmtTqWZxE.

## Round 19 (2026-12-03: a watch along's every made game, and the human guards)

The user, in the second quarter of Chiefs at Rams on production: the live view's game button › Call it › Start it said "The season's
over: a game here starts with the next game". Then: "an expansive walkthrough of a variety of actions during a watch along, all games
that can be created from that menu ... guard against double clicks, taps and nothing happens, a misclick that should be easily undone
... Prioritize functionality, note design issues ... mock game events". `walkthrough.js --world=watch` (new): sport-live-fixture's
recorded 49ers game on now in the 2nd quarter, the couch on production's three seasons that night (the game added as its own season,
the league's slate, the home team's: the fixture's new `seasons`, and production's season statuses), every square of Make a game made
and undone, double taps, a slow network (1.2 s a call), mis-taps, Back, a call and a pool end to end with a second person, Joanna 20
minutes behind and her clock, then the game jumped to the 4th quarter and the end. The error's own check: `check-make-on-now.js`
(the exact message before, ALL PASS after).

**The error:** a made game goes on a season the couch already plays the game on; production's couch had three, and the start took the
first by id: a one-game "Chiefs at Rams" season added at 6:31 PM, which counts as over once its game has begun. Fixed and pushed that
night (22a93721). On the stand-in the slate came first by id instead, and a call was refused as "several games" while a touchdown pool
became the whole week's: a made game now never goes on a slate's week.

### What went wrong (fixed in the round unless it names a backlog item)

| Where | You'd expect | What happened |
|---|---|---|
| Make a game, 2nd quarter (production) | The call made | "The season's over: a game here starts with the next game" |
| Start it, then my answer at once | Turnover chosen | The Undo toast lay over Punt and Turnover for its 10 s, its Undo on Turnover (it kept the place Start it had a moment before) |
| Start it and Undo at production's speed | At once | Both waited for every read on the page (home took 6 to 9 s that night) |
| A pool: Lock in, then change my mind | "Change it until it closes", as the toast says | The sheet closed and nothing could change it; and the maker, alone in the pool at first, locking in revealed it: nobody could join ("Start from Episode 1, or catch up from Episode 1") |
| A call made during an official timeout | It closes at the next drive's snap and settles | Never: the server's plays leave out stoppages (24 of the game's 198), so its "after" play was never found |
| A tap on my own answer to check it's in | It stays | It took my call back without a word (now said, with Undo) |
| Andrew's first answer on a card, slow network | Chosen at once, and it stays | Nothing for the join and the save; then off again until the call's read caught up |
| Skip to live, mis-tapped from behind | It asks, or one tap back | Live at once, everything shown, no way back but typing her time again (now Undo) |
| A pool on a season whose players were still coming | Its pick opens when they come | Tried once, never again |
| The chat's Send failing | Said | Nothing said |
| A call made by mistake, noticed after its 10 s | A way to take it back | None on a sports call's card (fixed the next day: ⋯ › Delete, BACKLOG 346) |
| A made game's card in the live view's strip | It opens the game | A tap does nothing (fixed the next day: it opens the game, BACKLOG 347) |

### What held up

Every one of the menu's 19 squares made in the 2nd quarter (two calls, four pools, five over/unders on the score and players' yards
and catches, four most-of, four who-wins) and undone, back on its setup in 100 to 170 ms. A double tap on Start it made one game and
its second tap answered nothing; on a slow network Start it said Starting… in about 30 ms and a second tap made nothing more. A
swapped pick's Undo; Back one level and a tap outside closing the sheet; a double-tapped Send sent once; Joanna's call made at her own
moment; Pause held her clock still. Design notes for a later round: BACKLOG 348.

The walk's own lessons: a Playwright read of something that isn't there waits its 30 s (it twice made the toast's 10 s look short);
12 minutes of play late in a half can be 2 of the clock; a call's card can take ~30 s to show its result (348 f).

## Round 18 (2026-12-02, a human walkthrough design session: a game made during a show's episode)

`walkthrough.js --world=show --only=night-live,night-tonight,night-games-tab,night-chat` (new scenarios: the nearest ways a person
tries today, since nothing exists), 21 steps. **Nothing to play on an episode once it's on:** the live view has no game button (the
room has Bingo, reactions and GIFs; Score it is only for what happened, though it knows "next: Reward"); Tonight while it's on has
nothing; the Games tab's "Start a one-episode game · For Ep 6" opens Choose a game on season-long Fantasy, no episode named; the
Prediction sheet is "3 guesses before each episode"; the Chat tab has GIF and Send only. The design answers it:
[night-game-journey.md](design-round/night-game-journey.md). Its paths walked on the mock (`walk-mock.js
--walk=scripts/dev-test/walks/night-game.js`): 40 of 40 as expected on the first walk; the one surprise was in the walk itself
(Back after Start should leave the live view for Tonight, which only the app can show: kept for 329's walk). Round 2 (the user's
answers: the sports call card's anatomy, decided at once, optional computer players, the stage, carry-over) added five scenarios:
52 of 52 as expected after one batch of fixes (the "You" ring crowding "Your call", Score it overflowing on "next: Round Table",
a correction drawn in the live view the next morning, a Traitors game on Survivor's Games tab). Round 3 (Score it's Calls waiting
shortcut, the card's how-it's-decided line, a call anchored to the occurrence it means, carry-over only after research): 59 of 59. Findings: BACKLOG
328-330.

Noticed, not filed (for the sports owner): in the sports world, Make a game's first view said "This game · Before the start" while
Eagles at Jets was in the 3rd quarter (the next screen said Q3 6:41); and `make-main` couldn't press Start it (it may be the stand-in
world's data). Walkthrough's own artifact: each scenario opens its page with `goto`, so a phone Back at a scenario's end can land on
an earlier scenario's page.

## Round 17 (2026-12-01, a human walkthrough design session: the show games, before their redesign)

`walk-app.js` (new: walks the real app on any local database, a restored copy of production with a seat lent to a throwaway account,
or a test world) with `walks/show-games-today.js` and `walks/show-games-doors.js`, on three worlds: production's Survivor 51 after
Episode 10 (the couch's three real games; restored as `restore_walk`, its own dev server, Conor's and a friend's seats lent), and The
Challenge 41 and The Traitors (US) 4 replayed mid-season (`playtest.js run --keep` on the playtest database, the stand-ins), plus two
watchers (`walk-watchers.js`). What went wrong: **point values are nowhere a player can reach** in a game scored by moments (its rules
list categories, two twice); the Games tab's rows say only "3rd of 3"; a couch member who plays nothing **can't open the couch's games**
from the Games tab (Join or Ask; Tonight already says who leads); **a game on another of your couches is refused by its own link**
("isn't one of yours here"); a game has two names (its own, and its kind's); the waiver schedule is three taps down and the window is
labelled "EP 10" when it's for Ep 11; How Survivor works sits at the bottom of the Games tab; the 8-player season grid is in seat order;
a friend's sheet is never beside yours; "Change your lineup" in a pick game; "3 left" reads as players; a finished game is "1 Finished
game · No firsts yet". What held up: the game page's gap line ("4.5 behind riley"), the season grid's data, the friend behind gets
"Pick a survivor for Episode 10 · Before you start watching" in one tap, Tonight's The couch's games for a watcher. Then the journey's
paths on the redesign's mock (`walk-mock.js --walk=scripts/dev-test/walks/show-games.js`, 23 steps): one surprise (the scoring ticket
led with "+3 Tribe won immunity" after the merge), fixed; the confirming walk all as expected. Findings: BACKLOG 318 to 321; the journey:
docs/design-round/show-games-journey.md.

Noticed, not filed: the hub's couch feed names the lent seat's throwaway account (the walk's lending, not the app); the replays' clock
airs episodes at odd hours (Mon 12:19 PM).

Round 2 of the same design (the glance, generated: docs/design-round/game-glance.md) walked its mock with
`scripts/dev-test/walks/glance.js` on `glance-world.js`'s 14-game world: 17 of 20 as expected on the first walk, every surprise in the
walk's own checks (labels drawn in capitals read as capitals; a stray control character); 20 of 20 on the confirming walk.

## Round 16 (2026-11-30, a human walkthrough design session: Start a game, before its redesign)

`walkthrough.js --world=more --only=start-fantasy,start-pool-fast,start-tonight` on today's Start a game, then the journey's paths
on its mock (`walk-mock.js --walk=scripts/dev-test/walks/start-a-game.js`, 29 steps, all as expected after one fix). Today's,
16 steps: Conor finds Fantasy league in the first view, but from the one-episode door it comes set to Just Episode 6, its team size
isn't in the setup's first view, and Your team opens a screen over the setup (Back keeps the setup). Andrew's survival pool is under
the fold (the search finds it; its setup is short, Start in view). Joanna taps a category chip, then Back: **Start a game closes**,
everything gone; reopening it didn't take on the first tap in the walk (unconfirmed). The mock's walk found the square's slot kept
saying "5 each" after the setup changed it to 4 (fixed: a slot says the value as set). Findings: BACKLOG 316 (the redesign closes
them); the journey: docs/design-round/start-a-game-journey.md.

## Round 15 (2026-11-30: a pick by the numbers, before the stats design)

The human walkthrough session for [PLAN-player-stats.md](PLAN-player-stats.md) ([the journey](design-round/stats-pick-journey.md)).
`stats-pool`, `stats-cast-wall` (show world), `stats-make-pick`, `stats-leaders` (sports world): 26 steps, 7 as expected, 6 not.
Joanna's survival pick shows faces and tribes, no number, and a tap picks (no way to look first); the Cast tab's numbers are 1,200 px
down, 17 columns headed by the rulebook's sentences, mostly 1s and dots, and its castaway sheet can't get back to the pick. Andrew's
Your pick (a touchdown pool) shows names and positions, no number; a tap anywhere on the row picks; no Stats view. Conor finds no
players or leaders anywhere on the league's pages, none on a team in Schedule, no box score on a live game's sheet. Held up: the
face wall by tribe; the castaway sheet; the "Most X" picker's table. These scenarios turn as expected when the plan's Phase 4 lands.

The design's paths were walked on its mock too (`scripts/dev-test/walk-mock.js`, `walks/stats-pick.js`): 31 of 31 after one fix (a
mis-tap on another plate lost the pick before it; now "Eric picked (was Devin) · Undo").

Noticed, not filed: a touchdown pool's move says "Lock in your draft picks" (BACKLOG 311); the game sheet's On the couch row cuts
"zt_nd_alex's Tou…"; the test season's research has few Tribal votes (the plan's Phase 1.7).

## Round 14 (2026-11-30: a made game's name in the lists, BACKLOG 305)

`names-lists` (sports world): Alex plays a Pick'em on Cowboys at Eagles and a season-long one on the Eagles; Riley made Squares on
Cowboys at Eagles (the couch told), Jordan a Pick'em on Cowboys at Giants. Before: All games captioned "PICK'EM · COWBOYS AT EAGLES,
WEEK 12" over "Eagles, 2026 season"; Join a game grouped them under "Eagles, 2026 season" and "Giants, 2026 season", their names on two
lines; the league's Games tab cut "…WEEK…" and showed the season one as "PICK'EM" alone; the feed said "started a Pick'em · Cowboys at
Giants, Week 12" over "Giants, 2026 season"; the push "started a game for Eagles, 2026 season". After: 5 of 5 checked steps as expected.
All games: "Pick'em" over "Cowboys at Eagles" and "Every Eagles game"; Join a game under "Cowboys at Eagles · Week 3", the row
"Squares"; the Games tab "PICK'EM · COWBOYS AT EAGLES", "PICK'EM · EVERY EAGLES GAME"; the feed "started Squares" over "Cowboys at
Eagles · Week 3"; the bell "zt_nd_riley started Squares / Cowboys at Eagles, Week 3. Join from its page."

Noticed, left: the stand-in league's game names count weeks from the team's first game ("Week 3") while its header and the built
names say the calendar's ("Week 12"): its calendar isn't found by the game names' read (a real league's comes from ESPN's calendar);
the hub's On now plate for Eagles at Jets offers the Cowboys at Eagles Pick'em's sheet (BACKLOG 310); check-sports-couch.js's three
failures are the same on the commit before (BACKLOG 307).

## Round 13 (2026-11-30: a sports game's place, as built)

`season-doors` and `season-final` on the build: 8 of 8 and 2 of 2 checked steps as expected. The hub's score opens the game's sheet;
All games, the league's Games tab and the sheet's row open the Pick'em's page, "Who wins?" kicked "Cardinals at 49ers · ZTLF Week 1",
the game's card with Watch along, the couch's picks side by side, How it plays; Back lands on the league's Games tab; the team season's
old Tonight and Games links land on This week and the league's Games. Found and fixed in the one batch: the page's game card sat
under the header's backdrop (only the marks showed); its score read a box field (0–0; now the live view's); the sheet's row kept the
long built name ("Alex's Pick'em · Cardinals …"). Over: the game's sheet has the couch's GIFs. Noticed, left: check-sport-week.js's three
stale checks (BACKLOG 307).

## Round 12 (2026-11-30: a sports game's place, as a fan of neither side)

`walkthrough.js --world=late --only=season-doors,season-dest`: Alex (following neither team) on the Pick'em he made on Cardinals at
49ers. The hub's score, All games and the league's Games tab all opened "49ers, 2026 season" (the team season the game is filed
under), and the game's own page drew a one-game Pick'em as a season ("Your season", The season table, "Starts: … Week 1"). The
proposal, waiting on the user: [season-page-proposal.md](design-round/season-page-proposal.md).

## Round 11 (2026-11-30: a call outside the chat, BACKLOG 308 as built)

The journey's paths, walked on the build (`walkthrough.js --world=late --only=call-drive,call-sheet-fresh,call-join,call-after`):
26 of 26 as expected, no page errors. Riley, not in the watch along, gets no push; This week's sheet says "zt_nd_alex's call · 1 min
ago" with its question and Call it, which opens the watch along live with the card. Jordan, later: no call on the hub, All games,
the league's Games tab, or the season's Tonight and Games tab; the sheet's one row says "1 call tonight · You 0 · zt_nd_alex 0" and
opens the watch along; the call's old link opens the call (the card settled, Open the watch along), and Back returns to it. Found and
fixed in the one batch: Call it opened on Watch from (now live, when the score isn't held); the call's page said whose call twice
(the card leaves its header out there); the season's game list left a call out even when asked for it by id, so answering one said
"Game not found". Not walked: Sam behind live (the card holding its result until her clock passes the play that decided it is
tested in tests/sports-calls.test.js and read from the code; the fixture can't put a call between someone's clock and live yet).

## Round 10 (2026-11-30: a call outside the chat, BACKLOG 308 before)

`call-push` and `call-after` on step 5's build: shots in `.ui-atlas/stories/call-elsewhere/before/`, the table in
[the journey](design-round/call-elsewhere-journey.md) §2. A call was a season game everywhere a game is listed (All games' You're
playing with a dash for a place, the league's Games tab, the season's Games tab), its page drew one question as an unstarted season
("Starts … Airs Mon 9:43 AM", The season table, "Before each episode"), Tonight's Your games heading stood empty, and the push sent
you to a Games tab it wasn't on. Noticed, left: BACKLOG 309 (show words on a sports season's pages).

## Round 9 (2026-11-30: calls in the chat, Make a game step 5)

`walkthrough.js --world=late`'s `call-drive` and `call-join` (the game on, replayed 6 times as fast so a drive plays out): Alex
from the chat's game button, Call it, Next drive, Start it, Punt; the card in the chat once the Undo's passed, his call marked.
Jordan, not in it, taps Touchdown on the card (in with the same tap), and it settles as the drive plays out: Field goal, his ✗,
Alex's face on Punt, "Calls tonight" above the input. Found and fixed on the way: Alex's own card didn't show his call (the sheet
and the card share one read, and the sheet didn't ask again after the answer); a call closed before someone not in it answered
looked open, and said "closed when Episode 1 started" (now "closed: it's under way", the card locked in place); a game with only
calls left the top row's placeholder up. Noticed, left: BACKLOG 308 (the call's other screens).

## Round 8 (2026-11-30: watch along, slice 2)

`walkthrough.js --world=late` with slice 2's walks, 41 steps: 39 as expected (the one not, round 7's judged live score on This
week). `another-device`: Riley watched from kickoff on her phone; on a fresh browser This week says You're at Q1 15:00.
`recap-others`: Jordan's recap lists Alex's Pick'em, which he wasn't in, and Sam's line said behind live sits at Q2 13:28 in the
recap and the chat. Found on the way: a place left on another device is newer than a stale one a scenario plants on the phone, so
`leaveAt` now keeps it with the account too (as the live view does).

## Round 7 (2026-11-30: watch along, late or after, as built)

Round 6's walks again on BACKLOG 306's first slice (`walkthrough.js --world=late`, now with `welcome-back`), 35 steps: 32 as
expected. Riley from kickoff in three taps from This week (the card held, its eye opening the sheet, Watch from set to kickoff);
the hub's held tile opens the same sheet; Joanna on Watch from types Q2 11:14 and is on her own clock there; Welcome back after 34
minutes away holds everything until Back where you left off; Andrew's Skip to the end asks in place (Not yet puts it back), then
the recap with Reddit's best a quarter, a line opened to Watch from its time; Conor's card says You're at the half and his
watch along opens paused there. Not as expected, judged: a game that's on shows its live score on This week until you've said
you're behind (the round 3 answers keep it). Found and fixed on the way: a summary without a date read a final as old (the live view
now asks before any final you haven't seen); the recap's Reddit needed the game's start (its first play's, as a fallback); a line
after the final offered Watch from. Noticed, left: the replay stamps the couch's lines on the recording's clock and the kickoff on
today's, so the held couch line on This week is unit-tested (hide.ts lineHeld) rather than walked; BACKLOG 307.

## Round 6 (2026-11-30, a human walkthrough design session: watch along, late or after)

BACKLOG 306 (the user: "enter the watch along view either from the beginning or at a certain time before getting spoiled ... join
technically at the end ... a summary of what happened during the watch along"). `walkthrough.js --world=late` (sport-live-fixture's
recorded 49ers game with Reddit; its new `over` option puts the game an hour past its end): late-behind (riley 40 minutes behind a
game on), after-from-start, after-hub-ask, after-summary, after-come-back. What went wrong: every way in showed the score (the hub's
live strip, This week's card, the sheet, the live view opening live); a final game has no Watch along, only its thread (every line at
once, wall-clock times, no Reddit, no results); the hub's Watch it as if live is a dead end (then only I've watched it / Keep hiding);
a place you paused at lives on the phone and only inside the live view. Fixed on the way: Watch along from a game's sheet left the
sheet over the live view, covering its clock (the sheet now goes down as the live view opens; Back steps out one level at a time).
What held up: the hub holds a final you haven't seen; the clock sheet. Designed: docs/design-round/watch-along-late-journey.md.
Noticed, left: the replayed game stamps the couch's chat at the live moment (the fixture's wall clock against the recording's; not
the app).

## Round 5 (2026-11-30: Make a game as built, and how you pick)

Round 7 of the journey (the user: "a toggle for shared/exclusive picks") walked today's path first (`make-draft-turns`: nothing on
Choose a game or the draft's setup says whether two can share, or who picks first and how long a turn is); then step 4's build
walked again (`make-main`, `make-mistaps`, `make-draft-turns-built`, and round 4's `make-live`): all as expected. The main path is
under a minute: the live game's sheet, a square, Start it (Undo), a player, Lock in. A mis-tap on Draft in turns is one tap back;
the sheet's Back keeps the sheet, the phone's closes it with nothing made. Found and fixed on the way: a part of the game wasn't
stored unless the game-specs flag was on (settings.gamePart now); Open the draft room didn't navigate (the push now goes before
the sheets close). Noticed, left: BACKLOG 303 to 305. A reusable check of every view: `scripts/dev-test/check-make-game.js`.

## Round 4 (2026-11-29, a human walkthrough design session: making a game)

docs/HUMAN-WALKTHROUGH-DESIGN.md's first run. The goals, in the user's words: an easy way in from a game, "each player drafts 2
players they think will score a TD" (or a sack, a fumble), and a game on the first half, the second half or from now. Scenarios
`make-live`, `make-td-draft`, `make-td-props`, `make-from-games` (the sports world). What went wrong:

| Where | You'd expect | What happened |
|---|---|---|
| The live game's sheet | A way to start a game on the rest of it | I'm watching, Watch along, Talk about it: nothing to play |
| The Games tab while a game's on | A game on the game that's on | Next game skips to the next one; Live calls says Coming soon |
| The live view's game button | Make something at this moment | A "Coming soon" note |
| Start a game › This game › the draft | Set 2 each and a touchdown | A fantasy-points draft; no stat to choose, the count deep in Make it |
| Props, looking for a touchdown game | The touchdown one | Three Coming cards; the Touchdown pool is on the Fantasy shelf, found only by typing |
| A game on the second half, or from now | A length that says so | Whole games only; picks lock at kickoff |

What held up: Back inside Start a game steps back and keeps the choice; Escape closes it with nothing made. The design that answers
them is docs/design-round/make-a-game-journey.md (BACKLOG 298-300).
