# Backlog: what was finished by December 31, 2026

Moved here word for word from docs/BACKLOG.md on December 31, 2026, in the order it stood, with each item's number. It's history: never act on a "waits on", "not pushed" or
"not released" here; what's live is in docs/HANDOFF.md and docs/HOSTING.md. Links are as they were written, from docs/.

- **First half:** items finished, dropped or overtaken, under the headings they stood under.
- **Second half, "Build logs of items still open":** the whole old text of half-done items whose open part is still in docs/BACKLOG.md.

What closed before November 19, 2026 is in BACKLOG-2026-11-19.md, beside this file.

## The old head of the page

Everything open that isn't a step in a plan. **Cleaned 2026-11-19:** every item was checked against the code and git, and
anything done, superseded or not worth doing was closed. The big multi-step work is in [PLANS.md](PLANS.md); what's live
and in flight is in [HANDOFF.md](HANDOFF.md).

**How this file works**
- **Numbers are permanent.** Code, tests and commits cite "BACKLOG 57", so a number never changes and is never reused. A new
  item takes the next free number: **the next is 364.** Two lanes running at once take numbers from their own block so they
  never collide (2026-12-04: lane `calls` 364 to 379, lane `fixes` 380 to 399); the main session renumbers nothing at merge. The
  main session numbers past the blocks meanwhile: 400 to 456 (2026-12-10), its next 457. (454 is the Reddit thread's, numbered on master the same day.) On 2026-12-21 the main session took 640 to 649 for itself (lanes reach 626 and up on their own branches); its next is 645.
- **Closing an item:** delete it here and add one line under "Closed since the cleanup" at the end: the number, done or
  dropped, and the commit or the reason. Numbers closed in the cleanup itself are listed, with their full old text, in
  [archive/BACKLOG-2026-11-19.md](archive/BACKLOG-2026-11-19.md).
- **Sizes:** S is under an hour, M about a session, L several sessions. "Waiting on you" items give the question and Claude's
  recommended answer.
- UI gaps the gameplay explorer finds stay on its plan's "Designs needed" list (DN numbers, in
  [PLAN-GAMEPLAY-SCENARIO-EXPLORER.md](PLAN-GAMEPLAY-SCENARIO-EXPLORER.md) §6A). Items here point at them.
- Merges and releases go on any day, once they're checked; always ask the user before a release (the user, 2026-12-22).

---

The old opening of "Dated":

Survivor 51's Ep 10 airs Wed 2026-11-25. Its finale is Wed 2026-12-16.

---

## Dated

**110. Watch Ep 10's night, the first with episode night.** *Thu 2026-11-26.* Look C, Lock in and carried lineups went live
2026-11-19 (7cfb1bb5). The morning after, check production: did anyone hit a refused move after Lock in, did Undo work, and did
the after-airtime reminder go only to people who hadn't watched? Count the `reminder_log` rows with window `'late'` for
Episodes 9 and 10, and read the push as someone who never asked for it would. A production read, so ask first. Write down what
was seen. (Takes in the old 65.) [S · tonight]

**116. The finale through research: the winner and the places.** *Before Dec 16.* **Live 2026-11-22 (645c1303, the
user's OK of the research words); what's left: Survivor 51's finale path once on the desk, before Dec 16.** A night's places by
how each finished (decision-apply.ts finishRank: knocked out, the endgame exits in the format's order, the winner last); a finale
that scores nothing goes final once a full answer is in; and the checklist says on any show with a winner: leftTheGame "At the
finale the winner and every finalist leave the game too: 'yes' for each of them.", exitMethod "At the finale the winner's is
"Sole Survivor", and each finalist's is how they finished ("Lost Final Tribal (Jury Vote)")." (each show's own exits). Proven on
the tapes (a scratch copy; the local rows taken out after): Dancing with the Stars 34's replay places its winner 1st (was 5th) and
Outlast's winner flips as finding 17 predicted; Challenge 41 on plain Autopilot ends, its finale final, the two Winners on top. The
bot asked again through Codex with the new words crowned every winner (Traitors 4, Challenge 41, Survivor 49), but Codex crowned
the Traitors' with the old words too: ChatGPT's web page gave the wrong answers on tape, and its route fails today (247), so the
words are a belt not yet proven where they matter. Production's 2026-11-21 backup: no league's places would move. Finding 21
moved to 248. [M · research]

## Now: small and ready

**626. Tonight as the show's night, every game card on Games: the design round, waiting on the user's pick** (the redesign lane, numbered 623 until session 60 (release 1.1 took 623 on master),
2026-12-21; the user, morning: "the game cards should live in one spot… the tonight tab should be more of a show overview and
last-episode than a dumping ground for everything"; "Mock up at least 3-4 designs… pre watch, mid season, and show completion").
Mocks only (docs/design-round/tonight-r2-*.md; story https://claude.ai/artifact/B8qHdJZXAyWag12k86P9Mu): A Broadcast, B Cover
story, C The board, D The season line, on Survivor 51 as it happened and Below Deck, with the Games tab taking every card. The
round recommended D with parts of A, B and C. **The user picked A (2026-12-21, about 11:30 AM, through the main session):** the
couch-first Tonight, with B's rosters and greyed Gone faces, the final order, A's couch reactions, the stats leaderboards, a better
trivia and a top bar for several leaving at once. An A 2.0 is being mocked in motion in rfl-reddit (branch tonight-motion), from A's
plain answer line and named couch row. **The user approved A 2.0 (2:20 PM); its build is docs/PLAN-tonight-a2.md, on
tonight-motion.** The headline's case: a short caps headline with the sentence under it (the main session's call; the user can
overturn it). The five Games items noticed here are done with part 3's one card a game (names whole; no yellow on a card; who's gone
greyed, never "Out Ep 4" for weeks; the strip's "1 more move"; no white See the final buttons). **Built, all five
parts (2026-12-21, tonight-motion): the story is with the main session and the user.** On release: Survivor 51's Goes by for Danny Kilby and
Thien An Nguyen on the desk. [M · redesign]

- **846. (Yes; branch `home-below`.) The TV guide goes away** into the new Home's week (`home-below`: altogether under way 1; behind the TV button under way 2). Takes PERSONA-PASS 13. [M · redesign]
~~**742. The first Home of a visit still makes some cards**~~ **done** (2026-12-24, releases 5.15 and 5.16; docs/PLAN-speed.md, step 11). The job's lines on games to come and a library import put a season's cards out; the server now makes them again itself once it's quiet. The user's first look on 5.15 (3:39 PM): 0 of 37 cards to make, the page in 2.2 s.

  **Found (2026-12-24, `after-5.5`): ESPN calls the one book "DraftKings" one hour and "Draft Kings" the next,** on every game at once. The job at 9:17 and 11:17 PM said `slates 17`, the ones between `none`; on a copy of production the kept lines go back and forth between the two all season, three times in four hours on December 6.
  Each change was a change to every game still to play, so to every season with one that week and every card on it. It never showed on a copy because ESPN hadn't happened to change while anyone watched. **Mended:** a line whose numbers haven't moved stays as it was kept (sports/matchup.ts `storeEvents`; check-finals.js proves it by the
  season's version). The hourly job needs it as much as the server: it goes live there with the push to master. **Close this once a morning's first Home and the night's `moved` lines are clean.**

  **The morning of December 24, not clean:** the lines are (none all night, then rosters and finals, never `slates`), and nobody had anything to make at the switch to a release (890 worked). But the first Home, at 10:30 AM, 55 minutes after release 5.12, took about 10 s: 5 of its 35 cards and 7 of the couch page's 41 were
  to make, "its season moved" (home 6.3 s, 5.2 of it those; the couch's page 6.6). A minute and a half later the same two took 0.33 and 0.38. A season had moved while nobody was on, by the library's import (9:38 to 9:41) or the hourly job, and whoever looks first pays. **Next:** the server makes a card again in the quiet, a
  minute or two after whatever moved it; the sports part joins the warm-up beside a release (19 of 19 to make: "no such part", 3.8 s); an import puts out only the cards of seasons it changed for somebody. The bar: well under 2 s.
  **Built** (2026-12-24, branch `quiet-cards`; docs/PLAN-speed.md, step 11): all three, and the hourly job tells the site it has run. The tap that waited (Call it, 2.3 s) is mended with it. **Stays open** till a morning's first Home is fast on the live server: read
  `journalctl -u gys-app | grep -E "in the quiet|the first Home|\[timing\] (home|hub)"`.

~~**881. A link tapped in the first half second after a page is loaded goes nowhere**~~ **done** (2026-12-23, branch `after-5.5`; found on branch `talk-round`, where the entry is). Not Next's router: the page of a phone that has kept the show guards against an answer
pushing something under the finger (kept-reads.tsx `onTap`), and it held every tap against the page as it was before the first answer (docs/PLAN-speed.md, "Nothing jumps under a thumb"). A phone that had kept nothing never had it. A tap that was meant for a link opens that link now, even
if something else has just come in where it was.

~~**746. ESPN mends a box score minutes after a final, and we read it again a day later**~~ **done** (2026-12-23, branch `after-5.5`; Thunder at Pelicans on a made-up couch: a player's second block came in within 20 minutes of the final, so his
draft points stood 3 low). A team game somebody plays on is read again by the first hourly job past half an hour and past an hour and a half (finals.ts `SOON_MS`), then a day later as before. A mend reaches people as one always has: the tables follow, and nobody's sent
anything, so somebody holding the score hears nothing. The job runs GitHub's copy of the code, so it starts with the push to master, not the release. Whoever won is still told at the final, and a close one can still turn over within the two hours after.

~~**744. A game's own page takes 0.65 s longer than on 4.4, on a phone that's kept nothing**~~ **done** (timed 2026-12-25; found 2026-12-23, page-speed.js: 5.3 against 4.4, turn about, half this PC's core, 16 ms a trip, medians of six). Game 2.9 to 3.6 s.
Level: Home 4.2 to 4.5, Tonight 4.5 to 4.6, a show's Games 3.6 to 3.3, the Games page 2.6 to 2.9. The server's big read is the same; the page has 156 KB more script (2,029 KB sent, from 1,873) and starts 0.36 s later, and its last call
now brings the couch's games and an invite link too. Ask for the link when somebody goes to send it. The old design's code going should take the script down. A matchup and the Schedule weren't measured (they go on asking, so never stood still). [S]
**Weighed (2026-12-23, `page-scripts.js`):** the old design going does it. The game's page is 1,871 KB on 4.4, 2,029 on 5.5 and 1,906 with the old design out (a matchup 1,864, 1,957 and 1,835). The couch's games and the link are asked for only where Send it to someone is on the page: by whoever
is alone in a game, the person this was timed as among them. Time it once more once the old design is out.
**Timed again (2026-12-25, `page-speed.js`, 4.4 against 5.19, turn about, half this PC's core, 16 ms a trip, medians of six):** a game's page 3.7 to 3.1 s, a matchup 2.8 to 2.0, the Schedule 3.5 to 2.4. Quicker than 4.4 on all three.

~~**883. Every signed-in page brings 1.5 MB of script it mostly isn't using**~~ **done** (2026-12-24, branch `lean`; docs/PLAN-speed.md, step 10): Home 1,933 KB to 1,450, a game's page 1,930 to 1,507, a matchup 1,858 to 1,374, a show's tabs 1,843 to 1,570. Start a game, a sport's live view, Make a game,
a game's settings and a show's watch along come once the page is quiet, or as they're opened (`check-later.js`). Left: the game rules' schema and words, 310 KB before zipping, on every page. [S]

### Watch along on a show: the next round (the user, 2026-12-03; to hash out later)

**335. Many more watch-along games, aware of the moment.** (Steps 1 to 4 built 2026-12-04 on branch `calls`, approved 2026-12-05,
with 381 and 386 fixed there; waiting on the main session's merge with `fixes`: over/unders on anything the rulebook counts, who does a moment at a segment, your own answers, head to head
where the format makes it mean something; docs/PLAN-show-calls.md "More calls". Step 5 is 364.) Today's show calls are thin (The Challenge offers two plus Your own:
docs/PLAN-show-calls.md). Make much more available: over/unders on anything counted ("How many go into the Gulag?"), who goes in
or is nominated, head to head ("Who lasts longer tonight?"), Your own with its own choices, and the rest of what the sports sheet
has. Possibly contextual: offered by what's about to happen at your point (the stage, the segment coming up, who's in danger).
[L · engine + UI · shows]

**338. More collapsible parts in the watch along, for a Reddit and chat feed like sports'.** (Designed 2026-12-04:
[PLAN-watch-along-split.md](PLAN-watch-along-split.md) W1 and W2.) The user wants the show's live view
to hold a Reddit/couch chat feed as sports' does (memory: live view split), so the rest needs to fold away: more of the view's
pieces collapsible. [M · UI · shows]

### A watch along's made games and the human guards (2026-12-03; WALKTHROUGH.md round 19)

**348. Round 19's design notes** (designed and built 2026-12-04, waiting on the user's look: the story
https://claude.ai/artifact/EsGneue1b657dhmtTqWZxE; spec, first view, shape and check in docs/design-round/make-a-game-r20-*.md; four
choices in the story for the user to keep or overturn. With it, 342's For now square. The rest of 342, better graphics across the
sheet, stays open. The notes as filed:
(a) Loading shows nothing: Your call's answers and Your pick's players load into an empty sheet (the placeholder is bg-card on the
sheet's bg-card). A call's answers are known before the read (make-game.ts callOptions): draw them at once. (b) Start it floats
mid-sheet with half the screen empty below it (a short setup in an 88% sheet); a quiet toast then sits over the setup's own words (the
user's screenshot of 2026-12-03). (c) The call square's four unlabelled glyphs, on the square and its setup. (d) The menu's first
screen: five 176 px squares run past the fold, and the "starting point … slot" line reads as instructions. (e) A call shows twice on
the live view, as the strip's card and again in the chat. (f) A call's result can show up to ~30 s after the play (its card asks every
15 s; the server's live read keeps 15 s), on top of ESPN's 20-60 s: slower than "settled the moment it plays out". (g) Built plainly in
round 19, for the round to decide: the pick's Change (an underlined word beside Done, the sheet kept open after Lock in), Skip to
live's Undo (a toast; or ask first, as Skip to the end does), a call taken back by a second tap (a toast with Undo; or no take-back on
the card at all). [M · design · sports]

**350. Every list of sports players in the player picker: faces and the sport's numbers** (designed and built 2026-12-04 on
`show-calls`, waiting on the user's look: https://claude.ai/artifact/PTQGAnPf8Bgkh2VmbTuHLq; docs/design-round/player-picker-350-*.md;
three choices in the story to keep or overturn; what's left is 351 and 352) (the user, 2026-12-04, on round 20's
story: "We need to make sure we use our player picker with face plates and stats. Make sure wherever players are listed we use that").
Done in Make a game (round 20): the pool's pick, Whose number, a Most call's answers, the slot and setup faces, and the picker's
fallback list now draws face plates. A survey of the rest (worst first): answer-controls' sport questions not settled by a stat (a
face grid, no numbers) and its other answer kinds (Order, Chips, Pairs, EachPerson, Bracket: faces at most); the draft room's list
(draft.tsx DraftList: faces and a text line, no counted stat, bar or Stats); waivers and free agency on a sports season (waivers.tsx:
the game's own stats); Your moves' lineup tiles and Lineup · Stats (game points, sport=false) and the pool panel (ShowPick); the
sports Cast tab (cast.tsx SportCast) and a sport's Players tab by team (roster.tsx): faces and a text line; the game's "Everyone in
this game" table (game-week.tsx GameTable: no faces). Results views (Your team, the lineup sheet's weeks) keep the game's points, the
number that game scores, with their faces. A design round (DESIGN-PROCESS.md): which number leads where a game scores its own way.
[L · UI · sports]

### Make a game on the game you're watching (2026-11-29; a human walkthrough design session)

**299. Make a game: built 2026-11-30 (step 4; the story: claude.ai artifact YKsh691e6yNMGUErvgdPcG).** The three doors, the
squares, the setups (How you pick, round 7, included), All stats, a player's over/under, your pick, your call, the draft room; at
your moment behind live. Left: the items below (303 to 306) and 179's calls (step 5). Was: Build Make a game once the user has looked (round 2 of the story: a menu of ready-made sentences under For now, Call it,
Over/under, Players, The score; the journey's catalog per sport). First on what the engine settles today (whole-game rows): the
three doors (replacing the sheet's "Start a game on · This game" row and the Games tab's Live calls tile), the menu, the sentence,
your pick, the push's words; then 298's rows; then 179's calls as chat cards. Walk round 4's scenarios again after each
(`walkthrough.js --only=make-live,make-td-draft,make-td-props,make-from-games`). [M · design · sports]

**301. Play kinds as stats: built 2026-11-30 (Make a game step 3).** Each sport's PlayKind table (sport.ts): the NFL's every flag
(about 13 a game) and timeouts; baseball's balls, called and swinging strikes, fouls, robot-umpire challenges, errors, wild
pitches, balks, passed balls, pickoffs, ground-rule doubles, pitch-clock violations; the NBA's made layups, dunks and alley-oops,
timeouts, coach's challenges, shot-clock violations, travels, charges, goaltending, technicals, flagrants, ejections; the NHL's
fights, too many men and penalties by kind. All live (stat-frequency.js: 100%). tests/sports-kinds.test.js.

**306. Watch along, coming in late or after: built 2026-11-30 (slices 1 and 2)** (the journey:
docs/design-round/watch-along-late-journey.md; the story: claude.ai artifact 7QStx27qahcg2qR9BEF5TY; the walk: WALKTHROUGH.md round 6).
Round 2 (the user's review): a held game's card, its eye and the hub's tile open one sheet; Watch along opens on **Watch from**, the
game clock up front set to kickoff (or where you stopped), one button, Go live or **Skip to the end** under it (asking once in
place); **Welcome back** after 15 minutes away with the clock running (Back where you left off, or Carry on); a game you haven't
seen held on the way in; your place kept with your account; at the end, the **Recap** on the game's clock (the result, the couch's games, every score, the
couch's lines and Reddit's best, your stretch, each line a way back in). Slice 1 (on the phone): the held rule (scores.tsx
useGameScore: unseen, place), the card's eye and the hub's tile opening the sheet (the ask sheet retired), the sheet's Watch along on
every game begun, the live view's Watch from, Welcome back and the recap (src/new/sports/watch-from.tsx, place.ts), the recap's
Reddit (reddit.ts bestComments, `/api/reddit/game?best=`). Walked: WALKTHROUGH.md round 7. Slice 2 (migration 0465): your place with
your account (`sports_places`, `/api/sports/places`, place.ts usePlacesSync: a tablet knows where the phone left off); a couch line
keeps the game moment it was said at (`chat_messages.sports_moment`, sent from the live chat behind live; the chat and the recap
place it there); the recap lists the couch's games on it you weren't in. Walked: WALKTHROUGH.md round 8. [L · sports]

### The front door's leftovers (2026-12-23, branch `front-door`; PLAN-front-door.md)

- ~~**692. The first-time tour: keep it behind your picture, or take it out?**~~ **Out** (the user, 2026-12-25: "yes it's way old and outdated"; branch `old-home-out`; what went:
  [DEAD-CODE.md](DEAD-CODE.md)). What it kept in the database goes later: 987.

### Small engine and server fixes

**486. The spec doesn't know two settings real games have.** game-spec.test.js ("every league in the local database round-trips through its
spec") fails on a copy of production: `settings.about` and `settings.aboutOf` (a typed game's own sentence, game-rules.ts) are in neither
OWNED nor OUTSIDE (game-spec/settings.js). It passes on the lanes' databases, which hold no such game. Say which list they belong to. The
tonight lane's copy holds one now (a "Fantasy league" made 2026-12-11), with `benchFill` and `recommended` unknown too (2026-12-18). [S · engine]
**Done in release prep (2026-12-21):** all four, and Make a game's `make`, are OUTSIDE (game-spec/settings.js), `benchFill` with them as
`perHolderFrom` is: setGame drops every OWNED field a spec doesn't write, so an owned benchFill would have moved weeks already played. The
round trip passes on this folder's copy; "a game's settings outside its spec survive every settings write" proves the writes keep them.

**237. Signing out leaves this phone getting the account's notifications.** *Built in settings Round 1 (branch settings-plan, 2026-11-20): close at its merge.* `logOut` and `logOutTo` (src/lib/auth-client.ts)
end any acting hour and sign out, but never take this phone off `push_subscriptions`, though DELETE /api/me/push-subscriptions
says signing out does. On a shared phone the next person gets the last one's pushes. Unsubscribe this phone's endpoint before
the session goes (best effort), with a case in check-new-notify.js. Found by the settings audit (2026-11-20). [S · notifications]

## Next: worth doing, about a session each

### The type scale (docs/PLAN-design-system.md step 2; the named-styles step, 2026-12-20)

**612. ✅ Done 2026-12-21 (session 44, the lane's end; decisions.md "Lane 5, the lane's end"; what's left is 615). Lane 5's build: parts 3 to 7, then the lane's end** (the redesign lane, session 40, 2026-12-20; decisions.md "Lane 5, part
2"; the round docs/design-round/l5-intent.md (B1 to B41), l5-pfd.md (P1 to P7), l5-shape.md (C1 to C41); before frames
.ui-atlas/stories/game-types/l5-before/mid-alex/; witnesses `game-types-world.js up --state=<...> --predict`). Done in part 2: the
explorer's adapters (core-runtime-51), W8 to W13 on the real routes, BACKLOG 611, the frames, the round. Done in session 41: part 3
(03f6dc1e, C1 to C11) and part 4 (6a855a33, C12 to C15; decisions.md "Lane 5, part 3" and "part 4"), with the main session's six
decisions on part 2's named choices (.session-loop/notes.md, 2026-12-20 ~8:20 PM). Done in session 42: part 5 (0dc575ef, C16 to
C24) and part 6 (2d4c7e8a, C25 to C32; decisions.md "Lane 5, part 5" and "part 6"). Done in session 43: part 7 (2cca4076, C33
to C41; 39a5cf92, the reveal's tables for calls and bingo; decisions.md "Lane 5, part 7"; its leftovers are 613) and the found
item's server half (8b7b9de0: the bet route holds a seat behind to its bonus bets, the main session's release-1 item). **Left:** part 4's rest: Standings' "Still in
play · up to 18 points" a row a person (a read of each seat's live calls' most) and W9's watcher line ("Sharonda and Mike picked to
win, 2 each"); parts 5 and 6's rest: C20's "Answer: Idol found?" lead for a call opened mid-episode, C21's line stroke (scaleX 300
ms) and "Counts when two of you tick it", C28's rolled-over pot words (no world has a rollover yet), the Bets tab's ticket as its legs
with ✓ ✗, C32's tap opening the person's whole order and "Points left" (it toasts the order now), Standings' "Bank after each episode"
columns "Won" and "Bank" and the board's "Bank 1,047 · 380 ahead of Riley"; **found:** ~~the server lets a seat behind draw on its
bank~~ (fixed 8b7b9de0), and e2e-play.js's bank driver drags the old sliders, gone from the page (it keeps `[data-bank-bar]`'s attributes);
the main session's notes on parts 3 to 5's shots (2026-12-20, for part 7 or the end check): the Calls tab's names cut ("Shar…") and
the cast row's "Sharo…" (full names, or wrap), the Winner as four rows of one face (group by pick: "Sharonda: You, Riley · Mike:
Jordan, Sam"), the boot-order board (the real order so far as a first column with names, faces named or tappable, each green dot on
its face), the plate's "Tied 1st · still in" before any point on every tab (and "still in" beside your own face reads as you), My
calls' boot-order caption printed twice and the 17th slot alone, and the Games sheet shot while loading (the main session's
notes.md entry of 9:00 PM adds: "Nothing open right now…" in two lines ending on one word, say when the next opens or nothing; the
place hidden before a point on every tab's plate, 013 still "Tied 1st · still in"; the sports lane's show-side leftovers, part 27:
one yellow a screen on the show plate grid, the lineup sheet's lock rule said twice, "pts" on show screens, Settings' "per window"
and "The game decides"); ~~(e) part 7~~ (done, session 43); (f) the lane's end: the after frames on every state
(page and tabs before the watch along's; wa, chip and door last; `notices` before the bell; beats on a --held world), the check
(Impeccable critique with the detector as an isolated sub-agent, PFD evaluate, a cold read) and one batch, the catalog's letters,
witnesses and FRAMES, `game-types-grid.js check`, the grid republished, lane 5's story at 390 naming part 1's three choices, part
2's named choices and the witness gaps (W19 not made; objectives have no witness); the long checks once; "Lane 5 complete at
<hash>" and release 1's notes. [L5 · redesign]

**614. The gallery pass and short games: release 2's first step** (parts 1 and 2 built 2026-12-21, session 46; what's left is 617) (the user, 2026-12-20: every verdict on the keep/fold/drop list,
"take them all", https://claude.ai/artifact/2RMHbsCuq1E6kaFXNEQkUN; and short games, "yes, add short games to that step"; memory
gallery-keep-fold-drop, redesign-release-plan). Runs on `redesign` after lane 5 (release 1 is cut at lane 5's end); the seed is
.session-loop/inputs/seed-gallery.md. **What it covers:** Start a game from 56 game types to 14 tiles, the other 35 becoming options
inside them (typing any still makes it; existing games unchanged); Bingo, Live calls and Title quote into the watch along, with a new
drinking game (Bingo's card played as Sips, off by default); Trivia always on, on Tonight, with last week's answers beside it; Bingo &
trivia, Twist of the week and Me vs the bot dropped. Short games: "How long" up front in Start a game (preset to where the season
is), a once-question that locks N episodes before the finale and is settled by it ("Call the finale early", a general dial value),
and a late-season nudge on Tonight about three episodes from the end. [Gallery pass · redesign]

**611. ✅ Fixed 2026-12-20 (lane 5 part 2): the check's own clock, not the code.** `k.airs(4)` moved the season four days back,
which put Episode 6 at 8:00 PM ET today (the fixture has it about four days off): aired, and counted by bingo's own table
(leagueBingo's `through`, the latest aired), only when the check ran after 8:00 PM ET. Lane 4 ran it in the evening. Now
`k.airs(5)` (Episode 6 yesterday at any hour, Episode 7 still days away); ALL PASS. The original entry: **check-mini-stages.js fails two lines** (found in lane 5 part 1, 2026-12-20): "Bingo's own table: alex's line at 5" reads 0 for
everyone while the overall counts alex's 5, and so Episode 7's "each seat's three stages added up" misses it. It fails the same at
dc719db7 with lane 5's changes set aside, so it isn't 607's; lane 4 part 5 saw it pass at 04906ab6 (the same code), so suspect the
clock or the local database (a bingo card's squares for today). Not yet tried on origin/master. [L5 part 2, with W11's bingo · redesign]

**608. ✅ Lane 4 (pools and survival) done 2026-12-20 (session 38: the after frames, the check and its batch, the catalog, the grid
version 6, lane 4's story https://claude.ai/artifact/GMgdVQTw9BxnMKEmToL6Ui, the long checks; leftovers in 609).** The original entry: what's left after part 4 (the redesign lane, sessions 34 to 37, 2026-12-20; docs/PLAN-game-types.md
"L4"; the round docs/design-round/l4-intent.md, -pfd.md, -shape.md; decisions.md "Lane 4, part 1" to "part 4"; before frames
.ui-atlas/stories/game-types/l4-before/mid-alex/ (id-seeded faces: re-shoot the pairs or caption the difference), part 2's l4p2-wip/ and
l4p2-wip2/, part 3's l4p3-wip/, l4p3-wip2/ (mid-held-alex: the reveal), l4p3-wip3/ (casey, sam), l4p3-life/, l4p3-w6/, l4p3-w6b/, part
4's l4p4-wip/ (W6 before part 4), l4p4-wip2/, l4p4-w16/ (W16 before part 4's couch tab and glance views), l4p4-w16b/).
**Built:** parts 1 to 4: A1 to A27 (part 4: A19's and A20's rests, A21, A22, W16 Together A24 to A27, W6's world scoring), the main
session's B (a streak counts nights) and its "All set" rule (asksOf); (c) settled as words (the door's empty pick is locked once you
watch: "No pick"). **Left, (d) only:** the check (Impeccable critique with the detector as an isolated sub-agent, PFD evaluate, a cold
read) and one batch; the after frames on every state as alex, casey and sam (`game-types-world.js up --state=<before|draft|mid|final|end|archived>
--pools [--held] [--pairwise]`; page and tabs views before the watch along's, wa and chip/door LAST; pairwise (W16 and the tier-3
witnesses) at mid under their own label; beats on the held world, W16's co-op slide among them; `notices` before the bell, W16's
line among them); the catalog's letters, witnesses and FRAMES (tools/game-types/catalog.cjs: W16 now has frames), `node
scripts/game-types-grid.js check`, md and html, the grid republished at its URL with its img files; lane 4's story at 390 (the model:
.ui-atlas/stories/lane3-story.json). The long checks (golden, blind, the rehearsal) once at lane 4's end: a streak counts nights since
part 2, and part 4 added the co-op walk's nights (a read beside the lives).
Named choices for the user (the story names them): A, three pools at one lock (built as each game's own with "2 more"); B, decided by
the main session: a streak counts nights. Part 3's: "Pick 2 who stay"; "+0 Ep 5"; the run chart's cells filling their pitch; the bell's
pool line at your reveal only. Part 4's: "Finale counts double" for the shape's "Double points tonight"; the grid's "2×" under Ep 1;
the next column's tick, ring and dash; the door's "No pick" for yours instead of a button; W16 keeping "My answer" and "1 point if
you're right". [L4 · redesign]

**607. ✅ Side bets dropped 2026-12-20 (lane 5, part 1; decisions.md "Lane 5, part 1"; check-side-bets.js, side-bets-dropped.test.js).**
The original entry: **Drop side bets** (the user, 2026-12-20, verbatim: "yes, drop side bets in lane 5"; relayed by the main session; the first item of
L5's seed). No new side bets from the release: the Side bets section, its sheet, Start a game's and Settings' offer, and the strip's and
the bell's lines go. Every existing bet and its points stay in each game's history and totals, read-only, so no standings shift.
(602 to 606 are the Reddit lane's, on redesign-reddit.) [L5 · redesign]

### Game page, Tonight and the reveal

**860. (Built 2026-12-23 on `games-due`, with the drawing: db/sheet-dues.js.) Nobody was reminded about questions, bets, trivia or Weekly Calls.** One push now for everything due that night, by the app's own reading of what's still to answer.

**866. (Built 2026-12-24 on `games-due`: scripts/dev-test/due-check-sports.js, five faults found and fixed, PLAN-games-due.md part 4.) The due check for a sport's games.** The big four; golf, tennis, racing and MMA aren't in it.

**868. (Built 2026-12-24 on `games-due`; waits for the user to see it.) A game's own page:** a save there brings the next game's move, and a missed pick is said once.

**869. (Built 2026-12-24 on `games-due`, migration 0511; waits for the user to see it.) "If you like" takes this week's trivia and the next episode's calls,** in the one line, each put away on its own. Bonus bets left aren't in it. [S]

**136. (Built 2026-12-23 as scripts/dev-test/due-check.js, by the engine's own answer; the waits below are part of it.) One count of what's due, everywhere it's shown.** Add a step to a night-fixture check: for one seat at one time, compare
/api/me/home's due moves with each show's moves on Tonight's strip and the Games tab's rows. Cover a waiver owed before airtime,
a draft turn, a late lineup and two games of one kind. Done when a mismatch fails the check. [S · tonight]

**262** and **263** done (2026-11-23): every screen names a team's game by its two teams (show-words.ts epName: long, short,
tag, col, narrow), pushes and timeline lines too; a prop sheet's picked player opens their season. Left over: **264**.

### Start a game

**482. An auction and a hat draw on a season that's aired: built** (2026-12-25, branch `own-pace-start`; found 2026-12-15 by `games-with-bots.js rehearse --spoilers`). Both read who's still in from the season as it stands, so at your own pace a hat
dealt nobody, an auction closed the moment it opened, and a refused bid said "already out" of somebody who goes home later. They read the cast as it stood before the game's start (`GhostLogic.draftCast`), as a turn-based draft always has, and no
airtime closes an auction of a season that had aired. [PLAN-own-pace-games.md](PLAN-own-pace-games.md), "opened before its first move".

**481. Moments that can't be read two ways: built** (the user, 2026-12-15 and 16: "Picked at the traitors turret should 100% either be renamed
or removed", then "we might need to sharpen that prompt to tell it to make sure the moment text can not be ambiguous"). A segment whose pick
sends someone home now says what being picked means (`picked`): leaves builds no moment of its own (leaving already scores), stays reads
"Picked to stay at the Rose Ceremony". Both research questions ask for labels that stand alone; the scoring review names a moment that reads
two ways and never removes it (tried: it took good ones out too). Asked for real: The Traitors Australia answered leaves, The Bachelor
stays. tests/clear-moments.test.js. The Traitors Australia 3's was switched off by hand. A pick that puts
someone on the line says "At risk at the Nominations" (found by researching The Challenge fresh). "In danger of being murdered" is 479's label: measure first.
"Turned down the offer" now says "Refused to become a Traitor" (from the role's own name).

**464. Survivor 51's finale, played on a restored copy (2026-12-11, the finale eve; restore_finale, the couch's games as a shadow couch,
`scripts/dev-test/finale-scenarios.js` and `finale-looks.js`, on e3-midseason's code; (1), (2) and (3) confirmed on master's build the same day, so production has them).** Every finishing
order of the five left ran through the app's own results path, and each seat's eve and finale night were shot at 390. Found: (1) the
Outlast game's reveal beat counts every finale exit as a loss, the Sole Survivor too: the game's winner reads `0 of 3 still in` with
the show's winner tagged OUT, while another seat's beat says `Nobody else lost anyone`; (2) the reveal's table beat is one game's
(the streak pool's), so a seat that won the Outlast game ends finale night on `Conor won · you finished 3rd` and is never told it
won (its game page's Final says it); (3) the streak pool's finale beat says `Your streak starts again` after the last episode;
(4) the finale call's sheet is titled with the base's name (OUTLAST), not the game's. **(1), (2) and (3) fixed and pushed to production 2026-12-11** (`finale-fixes` off master, 0223994d, the user's OK; story https://claude.ai/artifact/3Jdb1od1bHaH2dAKtCek12): Outlast's finale beat (Won and places, "Jelly won it all"), the finale's last beat says how every game that ended tonight ended for you, the streak's last line. Left: (4), and the e3 branch takes the fix in its next merge. Size S.

**453. Two calls the Survival pool raised (2026-12-08; PLAN-e2e-games.md E3, "The Survival pool"). Decided 2026-12-09: the user took both recommendations ("yes ill take your recs"); building.**
(1) **A seat behind in a pool played together** (strict) is never told its next pick is open and locks at airtime (the game page says
"Reveal Episode 6 first: who went home decides who you can pick"), and can't pick without spoilers: a pick from who it has seen that
names someone gone since is dropped without a word (the driver's "behind" notes: 6 to 8 a season), and a seat already out for real but
not as far as it has watched is dropped the same way. The lineup's answer was yours (2026-12-08: set without spoilers, with backups).
**Recommended: the same for a pick: "Pick Ep 8 without spoilers"** from who you've seen, with backups in your order (if your pick went
home since, the next still in stands; nobody's left, no pick); the reveal says what stood. Engine (PickEmLogic, like
ActiveRosterLogic.withBackups) and the game page's ahead row; size M. (2) **At your own pace, the end comes before everyone's played
it:** a seat still standing but behind (the Fan, watched through Ep 11, 1 life) is crowned on the others' Final and finished card, then
the champion changes when it catches up and goes out at Ep 12. **Recommended: say it's provisional** ("Fan leads · still to play Ep 12
and 13"), the champion only once every seat still standing has played its last pick; the others' screens otherwise wait on someone who
may never watch. Size S once decided (season-story.ts, the Final tab, the finished card). **Both built 2026-12-09:** (1) a pick's
backups (PickEmLogic.standing/setBlind: the first still in at the episode's start stands, `cameInFor` on the row; a viewer at an earlier
mark sees the pick as chosen), the pick route's `blind` (checked against the seat's own view, answers only ok), the game view's `ahead`
for a pool and its blind pick, the ahead row and sheet ("Pick Ep 8", "If Charlie's gone": the first three backups), the strip
("Ep 8 pick · locks …"), the reveal ("In for Charlie, gone Ep 5"); tests/pool-parts.test.js. (2) GameView.waitingOn: a pool decided as
far as you've watched isn't over while a seat still standing hasn't played to there ("Fan leads · still to play Ep 12 and 13", no
champion, no Final, no finished card). Both driven in e2e-play.js's six seasons.

**454. A pasted Reddit thread (2026-12-09; the user: "Says there isn't a reddit thread. Definitely is. We should have a way to
manually enter in one. (Or two if opposing teams for sports)").** Why it missed: production's Survivor show has no subreddit (the
desk's About the show › Reddit is empty), so /api/reddit/episode answered `subs: []` and never looked; set it to `survivor` on the desk.
**Built, not pushed (Wednesday):** the chat's filter panel lists the threads in use under the Reddit switch, with a field to paste one
(pasting a link checks it at once; reddit.com, old., redd.it and the app's share links); a pasted thread stands for its subreddit for
everyone watching, Put back (with Undo) hands it to the finder again; two at most a game (`reddit_picks`, migration 0475;
/api/reddit/pick, signed in; checked with Reddit: a real thread posted from a day before airtime or start to 12 hours after). The
finder also reads a subreddit's front page (a live thread is pinned there the moment it's up; search lags it), and "none found" is
kept 2 minutes, not 10. **Live 2026-12-09** (203ff38c, pushed on the user's word before the checks; the checks' fixes after).
Checked: scripts/dev-test/reddit-pick-check.ts against the real Reddit (link forms, lookup, the finder finding E12) and
check-reddit-pick.js on the dev DB at 390 (the routes, two a game, the front-page finder, the panel's paste, Put back, Undo, a bad
link's message; fixed from it: the browser's own URL check hid ours, and a long message ran under the chat bar, so the panel scrolls).
Left: the sports panel is only checked through its route, not rendered (the show's and the sport's share RedditThreads).

**450. The spec round trip doesn't know four settings Start a game writes (noticed 2026-12-08, left alone).** tests/game-spec.test.js
"every league in the local database round-trips through its spec" fails on games made by tapping Start a game (6 local zt leagues): their
settings carry `about`, `aboutOf` (the game card's sentence), `benchFill` (Settings Round 3b) and `recommended` (the lineup sizes'
recommendation), which game-spec/settings.js neither owns nor lists as OUTSIDE. Decide per field: a rule of the game (owned by the spec)
or the page's own (OUTSIDE); then the test passes on a database with such games. Size S. **Done with 486 (release prep, 2026-12-21).**

**449. The design list from E3's review (2026-12-08; PLAN-e2e-games.md E3).** **Designed and built as round e3r (2026-12-08), approved by
the user ("Looks good", 2026-12-08):** docs/design-round/e3r-spec.md (Intent), e3r-first-view.md (PFD), e3r-shape.md (Impeccable), e3r-check.md (the
check, the fixes, what's left: BACKLOG 451); story https://claude.ai/artifact/SnKgAiKdhmnRKMeddNNgRr; all six seasons replayed, every mark
passes. What was asked: Five reviewers read the marks and the moves against
docs/UI-REVIEW-RUBRIC.md; verdicts and the merged list in .ui-atlas/review/e3/review.md. What works: standings and the own-pace hold
and reveal (every seat's totals and order at its own mark, "5 pts to catch Tinkerer"), a 6-tap blind draft, a 2-tap claim, the Final
tab naming the champion, nothing ahead for seats behind. The changes asked, by screen: **Tonight's strip** says "Locked for Ep 7"
(or "All set" over an empty, locked lineup) when the next lineup or a replacement is due, and one strict tap opens nothing; after the
finale it still offers Watch along, a lock and a bingo card. **Before any result:** standings rank everyone "Tied 1st", rows read "0
pts · 0 Ep 0", and nothing says only the 3 starters score. **Replacements:** the card names one of several owed and gives a clock time
with no date (the reviewers' "a promise already broken" came from 448's driver mistake, not the app). **The end:** nothing says how the champion won; strict has no finished card or
finale recap; the reveal crops the show's winner off the out slide; standings still say "0.5 pts to catch". **Solo:** "1st of 1" and a
podium of one need a yardstick. **Set without spoilers, with backups (built 2026-12-08):** the game page says "holds at
Ep 0" for a seat that has watched nothing; the reveal's lineup rows cut the reason short ("In for Charlie, gone Ep 5 · …") and its
title says "Your weekly lineup" for the Fantasy league; the backups list could show who'd come in first at a glance on the game page. **Words:** one lock time in one form everywhere (four names for one instant at the first move; the hub's plate still says "Change
anything until it airs" for an own-pace game: 448 fixed the show's screens only); "Weekly
Lineup" names the game on the castaway sheet, the Waivers header and Tonight's row; your own initial is "Z" (the username) on the
draft wall, Tonight's ruler and the standings grid; "Ada plays for the computer". **Feels finished** (its own group, the user 2026-12-08: judge the
presentation as well as the function; 1 of 58 screens rated production-ready, 48 close, 9 rough): the big moments land flat (the champion
a static podium, no moment for the winner; the draft reveal with no moment and no next step; the reveal's lineup slide 40% empty black);
controls at 390 (the watch button's label clipped, grid names cut to "Drive-…", toasts over Save, a heading under the sticky header);
placeholders and one-off styling (a grid of empty dashed squares for the coming bingo card, white plates on Waivers, the draft opening
see-through over the game page); the strip's to-do list one tap more than the lineup. **How this round runs:** after 448's fixes and the
rerun, each of these screens through the impeccable critique (presentation: intuitive, exciting, production-grade), beside the rubric's
works list. Size L (a design round).

### Found while a league's Scores switch was put right (2026-12-24; 909 to 911)

- **910** The watch along's Stats tab shows both teams' season averages before kickoff to somebody who holds scores, where the matchup's own page holds the same numbers. Hold them there too. [S · spoilers]

### Found while the redrawn pages and a league's Games tab were joined (2026-12-24; 920 to 947, 943 on `matchup-519`; 912 to 919 are the coming-back lane's)

- ~~**923**~~ **done** with 742 (what a show library import puts out, and the sports part of Home after a restart; branch `quiet-cards`).
- **925** Somebody with a week's Pick'em and a one-game pick on the same matchup sees one or the other on its Schedule card by chance: `myGames` in `src/lib/server/sports/mine.ts` reads with no ORDER BY. The week's sheet should win. [XS · server]
- **926** A team's logo that's still on its way leaves nothing in its place on a league's Games tab: a week's games and you-and-a-friend show a tick on an empty square, and a wrong pick (greyed, no tick) looks like no pick at all. The team's letters on its color until the picture's there, as TeamMark has elsewhere. [XS · look]
- ~~**931**~~ **done** (2026-12-24, branch `whos-won-build`): one rule for what a win is, in one place (`src/lib/game/whos-won.ts`). A season's one-week games are a row of their own, in nobody's wins; somebody who's left keeps theirs, by name; and every number of games won in the app is counted by it ([whos-won.md](design-round/whos-won.md)).
- ~~**935**~~ **built** (2026-12-24, branch `told-from`, on release 5.20's code; not released). A rule the show springs halfway is told from its episode: a season's file says it in `season.rules.later`
  ([IMPORT-A-SHOW.md](IMPORT-A-SHOW.md)), and the desk's "The show changed" is the same thing. Nobody further back can tell there's anything to come, in a page or an answer; the reveal of its episode says what
  changed and what it means for each of your games. No migration. `formats/told.js` (what the rules were before each change, kept in the compiled rules), `known-rules.ts` (a rulebook as somebody may know it),
  `check-told-from.js` (every GET route, with and without). Left as it is: somebody whose results show straight away is told everything at once, as with results; a question somebody further on writes into a
  game by hand is theirs to word; a moment the couch votes on is asked only of those who've got there.
- ~~**936**~~ **done** (release 5.17). Football Squares' set-up card, for tonight's one game, says "When you play: Your own pace, each of you plays as you watch" and "Lineups lock: As each part starts". A sport's game is always live and squares has no lineup. Look at every sport's own games' set-up cards for the same two lines. [XS · words]
- ~~**937**~~ **done** (release 5.17). Home's "Tomorrow", for somebody here only for football, listed none of the next day's three NFL games (seen on December 24, on a made-up couch). [S · Home]

### Every watch along is a room: what's left (2026-12-25, branches `one-room-1` and `one-room-2`; 1000 to 1007)

- **1050** done (2026-12-26, the user: "yes, raise it to ten"): one address can start ten parties in 24 hours, not three (`rooms/src/worker.ts` OPENS), and the page's words have no number in them (`src/play/app.tsx` WHY).

### What the readers' test found (2026-12-24; 891 to 893)

- **891** done (2026-12-24, branch `library-3`): somebody was at Tribal by a vote cast, a vote received, or a row that says what happened to them there; a row that says they were taken out of it is a no, and the wikis' "Immune" and "None" are not known. tests/show-sources.test.js, on that episode's own tables.

### A release nobody waits for (890)

- ~~**890** After a release every kept card is made again by whoever looks first~~ **done** (2026-12-24, branch `first-home`; on December 24, 12:41 AM, somebody's Home was given up on after 9 s). deploy.sh starts the new release beside the live one first, for two minutes at most, and it makes the cards and the recent
  people's first looks before it's live ([DEPLOY.md](DEPLOY.md), "What the release does", step 3; src/lib/server/ahead.ts). On this PC, both held to the server's size, the first Home asked for the moment the new release answered: **30.9 s without it, 7.2 with it**, 32 of 35 cards to make and none. Of those 7.2, Home's own work is 2.4:
  the rest is the new server loading its code for the first time, which nothing here touches. [Next, if it's still felt: it loads its own code before Caddy sends it anyone. S]

### Talk as one conversation (2026-12-23, branch `talk-round`; 850 to 859)

- **881** (not the talk's: nav.tsx, or Next's router) A link tapped in the first half second after a page is loaded whole goes nowhere. Seen on a show's Tonight, on the built package, two times in three: "Ep 11 in full" (`data-last-recap`) and the couch's card (`data-night-talk`), both to `/episodes?page=ep11`, tapped 0 to 0.8 s after the load event. The click's handled (no full page load), the
  next page is asked for (`_rsc`) and answered, and the address never changes; the same tap 3 s after the load always goes. When it fails the request's `_rsc` differs from when it works. A tab in the bar tapped as early goes. Look at what the show's page does to the history or the router as it settles (Next 16 and `replaceState`). [M]

### The show library (2026-12-23, branch `show-library`; 770 to 779; [PLAN-show-library.md](PLAN-show-library.md))

- **904** done (2026-12-24, branch `library-next`): every question our bot asks says a season as people do ("season 5" for January's Traitors, 6 in the listings), and what it's filed by stays the listing's number.
  `scripts/dev-test/season-asked.js` builds all twelve on a copy. Has to be live before January 14, 2027.

### Sports

**551. ✅ Built 2026-12-19 (the redesign lane, session 7: docs/design-round/piece2b-projections.md). Projections where a pick is made, and one source for a game's chances** (the user, 2026-12-19: "Don't forget game projections
and current game stats. Not sure if that's in the upcoming plans"; the redesign lane, session 6 handed it on: **the next session's first
job**). Players' projections exist for the NFL (BACKLOG 472: lib/sports/projections.ts, server/sports/projections.ts, Sleeper's weekly
lines). Derive a team's projected score (its players' projections summed, or the line's total and spread: total/2 ± spread/2, said as
plain numbers, no betting words) and show it before kickoff on the matchup's head and the slate's rows; each More picks question's
projection beside it ("Projected 47" by "More than 44 points in all?"); each leader's projected yards on the Most-yards questions; live,
how each is tracking against it. One source for a game's chance to win: the slate says 41/59 from the line (slate-standings.ts
chanceFromLine), the matchup 40/60 from ESPN's predictor (the checks, piece2-pfd-eval.md 4). Live stats now lead a live game (done in
session 6). [M · redesign]

**552. ✅ Built 2026-12-19 (session 7: the couch reads a couch game seatless, answers.ts gameHere `watching`; Join and a pick that joins). The slate for someone on the couch who isn't playing** (the redesign lane, session 6). The answers read
(`/api/seasons/[id]/answers`) answers 404 for a couch member who isn't in the game, so the week's Pick'em page falls back to the show
game page, "Airs" and all: the map's plainly wrong 5 stands for them. Let a couch member read a couch game's questions with the picks
it shows as made (answers.ts gameQuestions, guard on the couch, not the seat), then SlatePage's not-in-it line ("You're not in this one",
who's playing) and Join this Pick'em (piece 3's join, the page's one yellow) while it takes players. Check as casey. [S-M · redesign]

**558. ✅ Built 2026-12-19 (the redesign lane, session 9: docs/design-round/join-shape.md, join-cold-read.md; JoinStart in join-game.tsx, in place on the game's page, Undo whole). A show game's join sheet, redone** (piece 3's verdict, the main session's catch, 2026-12-19). Joining a show game from Games
opens src/new/couch/join-game.tsx's sheet on top of Games (a sheet on a sheet loses the way back), a sentence on each choice and a
footnote on the honor system (70 words). Two short choices that say their outcome ("Start at Ep 6", "Catch up from Ep 1"), who's in
and the spoiler meaning carried by the timeline and faces, shown in place (Games' row or the game's page), no footnote. First in the
census. [M · redesign]

**569. Score it: adding a second one, or fixing a mistake, said before the tap; a stage that happens twice in an episode** (the user,
2026-12-19 ~3:10 PM, relayed by the main session, verbatim: "For score it it's sometimes used to indicate if it's additive or replacing
a score (fixing a mistake). Usecase: the finale of survivor had two separate immunity challenges, the app before did not let me state
the two separate winners of two separate immunity challenges"). **Today** (the redesign lane, session 11): a one-answer kind (`order`,
`group`, `one`, `save`, `faceOff`, `exactly`: src/lib/game/live-results.ts ONE_ANSWER) has one slot an episode, `${entry}:${moment}`, so a
second Immunity winner is a split whose latest confirmed answer counts (`counting`): the first winner silently stops counting. Only the
vote-out has instances (outSlot(entry, vote): Vote 1, Vote 2; score-stages.ts votesSeen). **Wanted:** (1) when a moment already has an
entry tonight, the read-back (score-typed.tsx) and the stage sheet give the two outcomes as plain choices before the tap: "Another
immunity · 2nd tonight" (adds) and "Replace Cristian" (fixes), equal when it can't tell, the likely one leading only when the episode's
structure says so (a finale with two immunity stages), Undo after either; (2) the engine holds two of the same moment in one episode: the
vote's instance generalised to every one-answer stage (`${entry}:${moment}:${k}`, Immunity 1 and Immunity 2 as the vote's are), the
stages row and Tonight's slots repeating a stage once its first is seen, research's settled results checked for two winners of one
moment in an episode (the finale) and the scoring counting each; (3) fixing someone else's entry follows community scoring's rules
(the draft's most recent confirmed answer, the settle's final, people told of a change after final), the card saying whose it was
("Replace Riley's Cristian"). Open engine limits, don't shrink the design. The story shows the finale: two immunity winners scored, and a
mistaken winner replaced. **With it** (the user, ~3:25 PM, relayed, verbatim: "Also if someone wrote just "idol" they could mean: found
immunity idol, gave it away, etc. they don't necessarily have to state the person, but when they pick the moment like "found immunity
idol" we would then be prompted to select who. Otherwise did we wrote "kilby idol" we could assume the user meant kilby found an immunity
idol, or kilby found an immunity idol, etc"): a moment typed with no one ("idol") offers the moments the word can mean (score-read.ts's
`who` read carries its close choices, not only the best), and picking one asks who with the cast still in as faces, one tap, then Score it;
a person never required in the typed line. Already built: "kilby idol" gives that person's likely moments as equal choices (the `pick`
read), and a precise line is sure. A frame for "idol, then who" in 569's story. [M · redesign, engine] **Built** (the redesign lane,
session 12, 2026-12-19; docs/design-round/score-it-add-fix.md and -check.md; redesign-map.md "Piece 3d"): a one-answer moment holds
one answer each time it happens tonight (live-results.ts momentSlot, `nth`), the stage read asks by the time tonight, research's
answers one a time, the draft counting each (one person's two wins twice); the typed card and the stage sheet say Replace or Another
before the tap (See first for an answer still covered for you; Same one; no Replace against research's; Another yellow only on a finale
this show's finales had two of: score-it.ts `twice`); the stages row's 2nd tile; "idol" then who. Checks: tests (score-stages,
score-read, live-results), check-two-of-a-stage.js on the tapes' three finales, the walker's route i. Left: 570.

**579. ✅ Done 2026-12-20 (lane 3, parts 1 to 5; what was left moved to 580). Lane 3 (drafts and seasons): what part 1 left** (the redesign lane, session 29, 2026-12-20; docs/PLAN-game-types.md "L3";
the round docs/design-round/l3-intent.md, -pfd.md, -shape.md; decisions.md "Lane 3, part 1"; before frames
.ui-atlas/stories/game-types/l3-before/mid-alex/ and lane 1's after/<state>-alex/page-W3*, part 1's l3-wip/<state>-alex/). Part 1
built W3 Outlast's draft board kept, the race, one rule sentence, the grid's points, Scores' split, the watch along's team, the finale
call on its eve and the merge tag. **Part 2 built** (session 30; decisions.md "Lane 3, part 2"; l3-shape.md "A part 2"): W5 Best Ball
Bash in the world (on by default, every state but the draft; `bestBall: false` for check-moves-run), the board's auction form, best
ball as a moments game (cast points, reveal, no bench left, kind and tag), the waivers page's own points, the made call on the finale
card, the world's `moves` command and the end's answers, TwoWay's lift, "2.9 an episode", no race swatch, the strip's long titles.
**Part 3 built** (session 31; decisions.md "Lane 3, part 3"; l3-shape.md "A part 3"): best ball's counted module (the glance's "Ep 5:
your best 2 scored 4 points", the watch along's "+3 counts", My team's head and "counted 2 of 5"); W14 Race to 50 (a bounty), W14b
Secret Roles (roles and the top twist: the engine refuses them beside a race), W17 Guillotine and W18 The Market behind `--pairwise`;
the cut as "At risk · 1 point from safe" and knocked-out seats out on every view (TableRow.outAt); the race's own distance first; a
market's worth in dollars with no points race, deltas or bench beside it; the made call on the watch along's chip row.
**Part 4 built** (session 32; decisions.md "Lane 3, part 4"; l3-shape.md "A part 4"): W17r Cut & Redraft in the world (`--pairwise`:
a guillotine over Ep 1 to 4, then a New draft from Ep 5, each stage its own snake draft and board), a finished stage never a final, a
next cut, "in the finale" or Again; stages off the Games sheet; the overall on Tonight's card and the stage's page; the cut's "At risk"
on the Games row, Tonight and the watch along; best ball's line and tag; 578.4 and 578.5; an Outlast's winner call by big wins; the
check (critique 21/36, PFD 51 to 74, the cold read sure on all three waiver questions) and the first half of its batch.
Left, in order:
1. **The rest of the check's batch:** (a) a best-ball castaway's points: My team and Castaways say 6 (game-view.ts castOf,
   castawayEventStats) where the waivers page says 7.5 (PriceLogic.points) for Jelly in W5: one number, the game's table (find which
   is right; W20's castawayEventStats says 7.5 for the same table); (b) the overall's bars by stage (StagedStandings: a stage's loss
   drawn as hatched length makes alex's 2 as long as Riley's 4.5: a zero line, or "Guillotine −4 · New draft +6" with the total, and
   no footnote); (c) the Market's rows in dollars ("$38 · ▲$4 Ep 5", not points and "+0 Ep 5"), "Mike (no one's)" not "the free
   castaway" in a money game; (d) the claim sheet with four or fewer free: two cards and "Claim Mike", no slider or dropdowns (its
   slider label clips under the title), Taken folded to "9 taken"; (e) waivers' Back says "ZT Survivor" and the game chip clips ("Best
   Ball Ba"); (f) a key under the season grids (boxed cells: top that episode; red dots: lost a castaway) and a label on My team's
   sparklines; (g) the stage page's own track (the stage lit) and the overall plate's units ("Guillotine · −4 points · 4th"); (h)
   Home's "TUE" and Tonight's "EP 5" tags for one waiver deadline, Tonight's strip at three lines; (i) the race's sub-line ("29 to
   go" over "29 points to the finish" on the Games row), "Bounties" unexplained, "a cut every 2" with no noun; (j) the detector's
   findings (reviewer B ran on the live pages; it may have been cut short when the world came down for the quick checks: run it again).
2. **The after frames** on every state as alex, casey and sam (`--label=l3-after`; page views before the watch along's; the pairwise
   witnesses W14, W14b, W17, W18 and W17r with its stages at mid-season; in the final `game-types-world.js moves` and again
   `--call=Linnea`), the catalog's letters and FRAMES (tools/game-types/catalog.cjs; add W14b and W17r), `node
   scripts/game-types-grid.js check`, md and html, the grid republished, lane 3's story at 390 naming the decisions to overturn
   (parts 1 to 4) and the witness gaps (the bounty's votes, worth over time, the race's graph, "$34 left", Home's and the bell's cut
   words from old cards).
3. **Witness gaps to say in the story, not build:** "Bounty on Jenna" (no who-voted-for-whom in the fixture); worth over time; the
   race's line graph with the finish; "$34 left" while an auction is on (W5 isn't on the draft state's couch).
[L3 · redesign]

**577. ✅ Done 2026-12-20 (lane 2, parts 1 to 3; what was left moved to 578). The game-type plan's lane 2 (lineups and head to head): what part 1 left** (the redesign lane, session 26, 2026-12-20;
docs/PLAN-game-types.md; the round docs/design-round/l2-intent.md, -pfd.md, -shape.md; decisions.md "Lane 2, part 1"; the before
frames .ui-atlas/stories/game-types/l2-before/mid-alex/, the part's frames l2-wip/mid-alex/). **Built in part 1** (db54d43f,
b8635515): the race over Standings' rows (RaceChart with a `floor` for a bank; a row's swatch; a row lighting its line, its face opening
you and them, "You and Riley" under a lit row; no bar from 0; head to head's race in wins), everyone's bench on Scores and "Left on the
bench" on Standings (each episode the best lineup differed), a player's scoring split by its sign in the game (src/lib/game/
player-scoring.ts: the lineup row's "7.5 points · Ep 5 +4 −1" and its signed chart, `ScoreSpark`, for every spark; the person's sheet's
For, No points and Against with the season's sums; against in Ember, never red), the plate in the lead's grammar ("Tied 2nd · 1 point
behind Jordan"; "5th · you sit out Ep 6 · 0 wins, 2 losses, 2 ties"), "points" for "pts" in the goal words, the captain's "×2" tag
and "Captain" in its line (no white block), head to head's schedule (MatchupLogic.view `schedule`, read only) and Matchup ("Riley won by
2" in the ink, both benches, "You and Riley", the other games' "and" and records in words, Your schedule with the playoffs and the
bracket), W4 Rivals in game-types-world.js (every state but the draft), shots' `tabs-W*` and `cast-W*`. Left, in this order:
(a) **head to head on the glance views:** the chip ("Up 3", "Won", "Lost"), the watch along's row naming the opponent while it plays
("Riley · up 3": BACKLOG 572.2; the games read carries no matchup), Tonight's card and the Games row in the one grammar ("3rd · Riley
next"), W or L and "You lost to Riley by 2" on the reveal's game slide; the playoffs' plate ("Semifinal · Jordan next", "Out of the
playoffs"); (b) **the reveal's Your season slide** with the race (576 (m): the first points game's RaceChart at the slide's width)
and the reveal's line stepping; (c) **waivers' three questions** (l2-shape.md §E: the window on the episode timeline with "Open until
Tue 8:00 PM", "Carter went home: pick a replacement · 1 to replace · 2 claims left", taken players greyed with the owner's face or
shared faces stacked; the words: "You may swap 1 player for anyone free", "You're 1st in line of 4", "2 points each time one of yours
outlasts a vote", "close" for the deadline and "run" for the process); (d) **the finale** (576 (i), (k)): "Finale · you win if Jenna
wins" at a glance and the finale push, and the witness world writing real notices so the bell's lines get frames; (e) **the marks:**
double points said once on the episode and "+9 (×2)" in the why, a slot's tribe colour, "Only you have Jenna"; (f) **W15 and W20
pairwise** (weeks won's crowns, couch teams' totals with faces, objectives' ticks, a race's finish on the graph; tribe slots and a
captain); (g) the after frames on every state as alex, casey and sam for W1 and W4 (`game-types-shots.js --label=after ...
--views=...,tabs-W1,tabs-W4,cast-W1`), the catalog's letters and FRAMES from them, `node scripts/game-types-grid.js check`, `md`,
`html`, the grid republished at its URL; (h) the check (Impeccable critique, PFD evaluate, a cold read) and one batch; lane 2's story
at 390 with real pictures (story-build.py; .ui-atlas/stories/lane1-story.json is a model): before l2-before/, after the frames of (g).
Noticed in part 1 and left: the race swatch reads as a dash before a name at 14 px (the sports lane's canonical part: judge it in the
check, change it in race-chart.tsx only); `rec()` drops a zero tie ("2–0") where Standings' column head says "Won · lost · tied"; the
season grid's "PLAYOFFS" rule is dashed (no-dashed-styling: kept unless the user asks); a bank's race on Standings is untested on a
real bank game. **Part 2 (session 27, 2026-12-20, 4e2b8471, 7188d3fe): (a), (b) and (c) done** (decisions.md "Lane 2, part 2": head
to head on every view from match-words.ts `matchOf`, the chip kept as the place by Impeccable clarify; the reveal's slide, ladder and
winner slide in records; Your season's race; waivers' head, plate and Who's free). **Left for part 3, in order:** (d) to (h) above,
plus: (i) the claim sheet shows the holders' faces too (the page does); (j) the main session's two notes for the check: the race
swatch moved beside the total as a 20 px run of the line (as the sports lane did, e7806f52 on redesign-sports), and the lineup row's
"Ep 5 0" checked (part 1 says "nothing in Ep 5") with the person's sheet found from the row in the cold read; (k) a playoffs world
for W4 frames (alex is out of them in the final state; riley in the final shows "Final · Jordan next"). **Part 3 (session 28, 2026-12-20, 4def03dc, 5844f643): (d) to (k) done** (decisions.md "Lane 2, part 3"); the check and its batch; lane 2's story; what's left is 578. [L · redesign]

**576. ✅ Done 2026-12-20 (lane 1, parts 1 to 7; what was left moved to L2, L3, Home's 573 and the sports lane: see part 7). The game-type plan's lane 1: what part 1 left** (the redesign lane, session 19, 2026-12-19; docs/PLAN-game-types.md; the round
docs/design-round/l1-views-intent.md, -pfd.md, -shape.md; the before frames .ui-atlas/stories/game-types/before/<state>-<who>/, all six
states and the held end, as alex, casey and sam). Built in part 1: the composer (src/lib/game/modules.ts: 48 modules at four sizes,
`leadOf`, `modulesOf`, `lifeOf`, the words `leadWords` with the fact, `lifeWords`, `heldWords`, `glanceLead`, `glanceLife`), the tools
(scripts/dev-test/game-types-world.js, game-types-shots.js), the watch along's layout A (the season's chip form, the colour square, the
fact in sentence case, no rule on each face, the quiet dot for a change unseen) and its door (real faces, the season's standings, no
"VS", no big place, a quiet Early), layout B behind `?wa=swipe` (dev only), the held results words and "You won Lineup League" in the
bell after your reveal. Left, in this order:
1. **The two release checks and their fixes** (HANDOFF's release checklist, must pass before the redesign ships): moves from Tonight
   run in place (check-moves-run.js; the strip's own-pace sheet move goes to the game page today: strip.tsx `href: ...?to=move`), and
   Reveal's wait (check-reveal-wait.js; pace-plate.tsx, reveal-ask.tsx, game-page.tsx, dock.tsx).
2. **Layout B settles on the last card** instead of the chosen one (SwipeTrack's first scroll); the compare's "Compare with someone:
   tap their row" becomes the shape's face chip group; the cast rail's boxed opener a plain chevron (layout A's fourth removal).
3. **Tonight's card** to the shape (a 112 px card: the chip, the fact, your people; the rail, the "You" and "Ep 5" columns, "T2" and the
   yellow ring gone; before the start in Up next with no place; the finale line; the end card; archived filtered out: night.tsx:761).
4. **The Games sheet row and the Games tab card** (the lead's fact and chip; the old two-word kind gone; ended and archived rows), **Home**
   (the held plate, the finale, the champion plate until the next game on that show starts, dismissable), **the bell and push** (the
   draft's "Your turn in the draft", the finale's "you win if ..."), **the reveal** (a slide a game, "You won" for every kind) and **the
   game page's lifecycle cards** (no places before the start for any kind; a watcher's look-in on an ended game, never Join).
5. The check (critique, PFD evaluate, a cold read), one batch, the after frames on every state, the catalog's letters and FRAMES, the
   grid republished, the story (the watch along's A and B side by side for the user's pick; the reveal's game slide for each witness).
6. `claims` (waivers) now carries the user's three questions as its cold-read test (the catalog); its glance rows in this lane, its
   pages in L2 and L3. `player-scoring` (the user's ask, 2026-12-19 ~11:30 PM) goes to L2.
**Part 2 (session 20, 2026-12-20, a3d26108): 1 and 2 done.** Both release checks built, failing on the old code and passing (HANDOFF's
release checklist; decisions.md "Lane 1, part 2"; l1-release-shape.md): the moves run (moves-run.tsx, a replacement's claim as a sheet)
and Reveal's wait (the sweep, the blocked ask, the reveal drawn under it, reveal-prefetch.ts, "Seen it, show me" too). Layout B's settle,
the compare's face group and the rail's chevron done (not yet shot). **Left for part 3, in order:** 3, 4 and 5 above, plus: (a) the
multi-episode guard (step-through.tsx StepGuard, sam's "Seen Ep 4") still opens the reveal on its loading frame: give it reveal-prefetch's
wait; (b) the run's sheets and the reveal's wait in the story (the filmstrip frames: .ui-atlas/stories/reveal-wait/<path>/); (c) a run
in the episode night's window (NightPlate's own taps) and a sport's strip aren't runs yet; (d) the run's "Saved · N still to do" counts
skipped steps, not a step saved but still short (a lineup saved 2 of 3).
**Part 3 (session 21, 2026-12-20): (a) and 3 done** (decisions.md "Lane 1, part 3"): the guard's wait (check-reveal-wait.js
--path=steps: 5 fail before, all pass), Tonight's card (board.tsx BoardCard, src/new/ui/place-chip.tsx; every state shot as alex,
casey and sam in .ui-atlas/stories/game-types/wip/), the Games tab card's kind word and yellow goal gone, archived games off Tonight;
game-types-shots.js gains `board` (the cards closed). **Left for part 4, in order:** 4 and 5 above (the Games sheet row and its
Archive group; Home's held plate, finale and champion plate; the bell and push; the reveal's slide a game and "You won" for every kind;
the page's lifecycle cards; then the check, one batch, the after frames on every state with `board` among the views, the catalog's
letters and FRAMES, the grid republished, the story), plus (b) to (d) above and: (e) the opened card of an ended game is its final
standings only (the season's line and bests wait for the end card); (f) a watcher on an ended game sees no Tonight card (CouchGames'
read leaves over games out); (g) the opened card's plays still rank "1", "2" (BoxBody: lane 2); (h) Tonight's watcher card has no Join
(the shape's Join where the chip would be: joining is in the episode block today); (i) the finale's "you win if ..." needs finale
scenarios on the glance (the card says "Finale next · <fact>"); (j) Couch Cup's due replacement isn't the card's dot (boardState reads
the game's own move, not a waiver claim).
**Part 4 (session 22, 2026-12-20, ecb53ad4): the Games sheet row, Home, the bell and push, the reveal done** (decisions.md "Lane 1,
part 4"): the row's fact and chip from the hub (modules.ts cardWords, shared with Tonight's card), ended rows and the Archive group;
Home's held count, the finale's set plate, the champion plate (closed on the account: migration 0484); "Your turn in the draft"
everywhere, the end push with the news first; a reveal slide a game with the winners' slides and Your season (game-types-shots.js
gains `beats`); boards' ties "1st" twice. Frames so far: .ui-atlas/stories/game-types/wip4/ (end-alex, end-casey, mid-held-alex,
end-held-alex beats). **Left for part 5, in order:** (5) the game page's lifecycle cards (league-page.tsx: before the start's card and
"Who's in" for every kind; the finale card under the plate; the end card first, its three-card track; the archived branch; a watcher's
look-in on an ended game, never Join); then the check (Impeccable critique, PFD evaluate, a cold read), one batch, the after frames on
every state as alex, casey and sam (with `board` and `beats`), the catalog's letters and FRAMES, the grid republished, the story; plus
(b), (c), (d), (e) to (j) above and: (k) the finale push ("Finale tonight", gated on the reader's mark at the episode before) and the
finale's "you win if ..." on Home's set plate and Tonight's card, both waiting on (i)'s finale scenarios at a glance; (l) a watcher's
end lines in the bell and the champion plate's watcher form ("RILEY WON LINEUP LEAGUE"): the hub's games are only the ones you play,
and the reveal of a show you only watch doesn't reach the couch's games; (m) "Your season" and the winner's slide carry no line chart
or run chart (the main session: "the race needs its picture too"): the page's end card's second card, or a picture on the slide, the
check's call, and the slide's empty space under the list; (n) the walker's route l steps 13 and 14 (a sports game's live Plays and
Stats) not taken on 12-20's world ("alex's answer: 400"), outside this part's diff: look first whether the world's sports fixture
drifted with the date; (o) the slides' game squares can share a colour (gameMark: Lineup League and Pool Party both teal on one
world); (p) the champion plate's tag on its art and the reveal's slides want the critique's eye (no check ran yet on part 4's
screens). Then close or move BACKLOG 572, 573 and 575's glance leftovers and this item.
**Part 5 (session 23, 2026-12-20, b84e9a01 and 7f3f8311, then its hand-off): the lifecycle cards and (e), (o) done** (decisions.md "Lane 1,
part 5"; l1-lifecycle-shape.md): before the start's card and Who's in for every kind; the finale card (what it hangs on, no guess);
the end card's three-card track and Final taking Standings in; archived read-only; a watcher's look-in on an ended or archived game
(the archived page read for a watcher too); no live start at the finale where it can't matter, on the page; a glance row's fact on one
line (the gap first); each game its own colour; Tonight's opened ended card with the season's line and bests; Outlast's last episode
as faces; "points" in the end lines. game-types-shots.js gains life-W1..3. Frames so far: .ui-atlas/stories/game-types/wip5/ (before,
final, end and archived, alex and casey). check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files, the walker's
g and h pass; route l's steps 13 and 14 still not taken (as in part 4: (n), outside the diff; not yet compared against master's
world). **Left for part 6, in order:** (q) **the type system across every screen the redesign touched** (the user, 2026-12-20 2:13
and 2:25 AM, relayed: "'Starts Episode 6' has a different font and feels a bit incohesive ... double back in everything then send me
the before and after and keep going"): Intent, then PFD, then Impeccable (typeset, then critique) over Tonight, Home and its Games
sheet, the game pages (every tab, the lifecycle cards), the reveal, the watch along (overview, chips, chat, stats panel), Settings,
Score it and Start a game's gallery as one set; the roles in DESIGN.md (page title, section head, card title, row, control, label);
one batch; the lane-1-scoped analysis to start from: l1-type-intent.md, -pfd.md, -shape.md (24 changes in 9 files; its open
choices: Tonight's game name leaving caps, the move buttons at Btn's 15 px); the sports lane's cards need the same rule (31 caps card
titles at six sizes: the main session passes it on); (r) **the before-start card's purpose** (the user: "What are we calling this
circled section, what is its purpose?"): justify each part or cut it (the pictures repeat the plate's line, the faces the Who's in
tab, about 227 px above the move, "Starts Episode 6" read as the airing); the main session recommends folding it into the plate;
(s) **the before and after story** of the type pass, frame by frame at 390 with real pictures, its link to the main session; (t)
**the season graph's faded lines** (the user's suggestion: "faded lines of other players ... could help the user track there
strength and compare"): each other line ending in its owner's face and total, labels nudged apart, the leader a step stronger, a
row or label lighting its line, yours the one solid line; through the dataviz skill, on every running-total graph, a choice
recorded for kinds without one; (u) Final's ladder: "0 Ep 13" under each name says nothing, and bars from 0 make 62 and 60 look the
same; (v) the other join doors (Tonight's Join row, the Games sheet, the invite page) still offer a live start at the finale: JoinGame
needs the season's last episode (couch-joins.ts) for JoinStart's `lateFrom`; then the check (Impeccable critique, PFD evaluate, a
cold read) over every view lane 1 touched, one batch, the after frames on every state as alex, casey and sam (board, beats and life
among the views), the catalog's letters and FRAMES, the grid republished, the story; plus (f), (h), (j), (k), (l), (n) above and (m)'s
reveal picture, which goes to L2 (its seed has the reveal's line stepping). Then close or move BACKLOG 572, 573 and 575's glance
leftovers and this item.
**Part 6 (session 24, 2026-12-20, b1b72857 and 36fe218e, then its hand-off): (q) to (v) and the check done** (decisions.md "Lane 1,
part 6"; design-round/type-intent.md, -pfd.md, -shape.md, -check.md; the type story https://claude.ai/artifact/VsPtMTYPYukrk2fG4nHwBR):
one type system, two layers (broadcast caps on pictures and the ground; normal width inside a card, a sentence never caps), the roles in
DESIGN.md, `type-head`, `type-label`, `type-kicker`; the before-the-start card folded into the plate (BeforeLine, the pictures to Rules);
the season graph is the sports lane's race graph (canonical: src/new/sports/race-chart.tsx, src/lib/sports/race.ts); Final's ladder;
`JoinGame.lateFrom` at every join door. check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files and sports-race pass.
**Left for part 7, in order:** (w) the after frames on every state (before, draft, mid, final, end, archived, and held mid and end) as
alex, casey and sam with every view (board, beats and life among them), the catalog's letters and FRAMES only with frames (the
lifecycle modules' letters and notes are stale: before-start, finale-card, end-card, archived), `node scripts/game-types-grid.js check`,
`md`, `html`, the grid republished; (x) lane 1's story (before and after on the same frames; Tonight's cards closed and opened; the watch
along's A and B for the user's pick; the reveal's game slide for each witness and the season's end slides; the champion plate; the
page's lifecycle cards; the moves run's sheets and the reveal wait's filmstrips; the open items); plus (f), (h), (j), (k), (l), (n) above
and BACKLOG 573 (1) and (8) (the glance views' ticked faces and the strip's move grammar). Then close this item. To L2: a standings row
lighting its line and the row's line swatch (where the graph sits over its rows: `points-race` on Standings), the reveal's Your season
picture ((m)), RaceChart for a bank (a floor on the sports file). To the sports lane: the type rule on its cards (31 caps card titles at
six sizes) and RaceChart's caption and step labels to `type-label`.
**Part 7 (session 25, 2026-12-20, 0296f8b0 to its hand-off): done, and this item closes** (decisions.md "Lane 1, part 7"; lane 1's
story https://claude.ai/artifact/JUJNoyx3K1xhMgYucjnSLF; the grid republished): (f), (h), (j), 573 (1) and (8) built; the after frames
on every state as alex, casey and sam (.ui-atlas/stories/game-types/after/); the catalog's letters and FRAMES; the frames' batch (the
door's "22.0", the finale's "Join from Ep 13", the pool grid's header). check-moves-run (now with `--frames`), check-reveal-wait (pace,
airing, steps), the unit files and the walker's g and h pass. **Moved:** to L2 (its seed): (i) and (k), the finale's "you win if ..."
at a glance and the finale push, both waiting on finale scenarios a glance can read; (m) Your season's picture on the reveal; the
witness world sending real notices so the bell's lines get frames. To L3: the before world's Couch Cup (an Outlast whose start is set
to Ep 6 after Ep 5 was played) counting the earlier episodes on the watch along's chip ("2nd", "Carter Out Ep 5"): check whether an
Outlast started late does. To Home's leftovers (573): (l), a watcher's end lines and the champion plate's watcher form (the hub reads
only your games); the strip's tag naming the first move's episode ("EP 5" over a replacement and an Ep 6 pick). To the sports lane:
(n), the walker's route l steps 13 and 14 (the live view opens on Watch from; the walker picks no start).

**294. Live calls (A15) behind the chat's game button: done 2026-11-30.** The game button opens Make a game (step 4), its Call it
chip a call at your moment, its card in the chat (step 5: PLAN-make-a-game.md). [design + engine · sports]

**265. A game whose time isn't set yet reads as midnight.** ESPN gives such a game 04:00 UTC (midnight Eastern) with
`timeValid: false`, and readScoreboard (src/lib/server/sports/espn.ts) doesn't read `timeValid`, so wherever the app shows the
game's time it would say 12:00 AM. 7 of the Yankees' 27 June 2027 games are still TBD. Fix: carry it on SportsEvent and say "TBD".
For casual-first Round 1 to take with its MLB calendar (PLAN-casual-first.md). Found by the data snapshot (DATA-SNAPSHOT.md,
2026-11-27). [S · sports] **Done 2026-11-29 (casual-backend, not pushed):** the scoreboard's timeValid is kept; the week's card and a
team's schedule say TBD (a cached answer without the flag falls back to the midnight-Eastern guess).

### Casual first: Round 2's designs still needed (2026-11-27, the user: "tackle the designs still needed first")

**269. Join the pieces into the live view.** The Round 2b mock still shows the rejected chart and the old Score it buttons: put the
Elevator with bars (.impeccable/mocks/casual-r2c/, blend) and the universal Score it (.impeccable/mocks/casual-r2f/) into it, and
run one check on the whole screen. [M · design] **Done 2026-11-27:** joined, checked (PFD 61, Impeccable 27/40), one batch;
story https://claude.ai/artifact/G9mRZK4Gp1Rhtxaajss7PV, mock .impeccable/mocks/casual-r2g/ (build.js joins the pieces). Open: two
yellows (your row and Score it), the user's call.

**270. The other game cards' leaderboards.** Only Weekly Lineup's card has the Elevator, its scoring moment and others' moves;
Survival Pool, Outlast and Bingo are still plain cards. [M · design] **Done 2026-11-27:** each from its real rules (streak
chains; a team's faces, +1 per castaway still in; your card tonight, Call BINGO), checked (PFD 62, Impeccable 26/40), one batch;
story https://claude.ai/artifact/GdQDTC3DP3j8VHETkQLEi1, mock .impeccable/mocks/casual-r2g/ (games.part.js).

**271. The end of the episode and the ways in, in the new look.** The end screen, Tonight's button, the start sheet, syncing
and catching up were drawn in Round 2's earlier style (casual-r2-spec.md). [M · design] **Done 2026-11-28 (Round 2k):** Tonight
names your games and locks only where picks lock; the start sheet shows only what locks; catching up every way (already watched:
results only; Watched some already? up to an episode; a missed pick on your honour, a miss in a strict game); the end is your
night. Story https://claude.ai/artifact/4SKEMkssNnJ3Mp2ip7vLgw, mock casual-r2g/ways.part.js.

**272. Score it's undrawn pieces.** Changing or removing one of tonight's scored chips; "Which is right?" in the tap-through
(drawn only for the old sheet); Big Brother's replacement nominee after the Veto; Start with a person or team beyond Survivor; a
full finishing order; a tap that doesn't save (offline). [M · design] **Done 2026-11-28 (Round 2l, approach B, the user's pick
without the swipes):** tap any result to open its picker (yours lit, a friend's marked); a disagreement lands as one split line;
the Veto and replacement on one screen; who and what either first; In and Still racing; offline sends itself. A/B story
https://claude.ai/artifact/BaMvsXVpVKMyAvBgmSFozr, mock casual-r2g/scoreb.part.js.

**273. Sports during a live game.** Round 2 was shows only (sports results arrive by themselves): calls and the leaderboard while
a game is on. [M · design] **Done 2026-11-28 (Round 2m):** the game as the clock, this game's call leading the cards, the
game's own live call at the thumb, watching later (the score hidden for you), starting late three ways, and syncing as a marker,
not a running clock (a clock sport types its clock; baseball taps a half-inning's first pitch). Real ESPN data. Story
https://claude.ai/artifact/3YtN25k39NTX3g9TCogtCb, mock casual-r2g/sports.part.js, sportsb.part.js.

**274. Reactions and Bingo inside the live view.** Still today's watch-along versions. [S-M · design] **Done 2026-11-28
(Round 2n):** one line above the thumb (a reaction at a time at its moment; one-tap reactions after your result), the room as a
sheet, Bingo by tapping a square (a scored moment suggests one), and 277's Reddit stream for sports. Story
https://claude.ai/artifact/Q7c4ChhStjeFFnw7KDcNQC, mock casual-r2g/react.part.js.

## Waiting on you

**276. Casual first Round 2's questions** (2026-11-27; the stories hold the detail). **Answered 2026-11-29** (the user: "yes to all
except big brother"; decisions.md): 1-4 yes, 5 no (Big Brother's rulebook review first), 6 as the Round 1 specs drew them.
Recommended answers first:
1. Hiding a friend's result also takes it out of your own draft points? Recommended: yes.
2. Catching up: a live game (Weekly Lineup) plays on without you, and you see its results as you reach them? Recommended: yes.
3. Which game card leads when you play several? Recommended: your first game.
4. Tribe tiles with a colour edge, not a full fill (the check's call)? Recommended: yes.
5. Design Big Brother from the show before its rulebook? Recommended: yes.
6. Round 1's: one question at a time or a list when making a game; picking from the stats table; a tap on any game card starts
   a one-game pick'em (blocks backend 3.1); the four tabs.

**251. A castaway opened from a week opens on that week** (the user, 2026-11-22, on Survivor 51's Weekly Lineup: "Carter scored
6 this week, I want to see how he gained all those points ... in the context I think it should be assumed I want to see his
week"). A starter's face on a person's week opens the castaway's sheet on their season, with nothing about that week. The doors
that do keep a week (the season table's numbers, the game table's, the compare) only scroll to Their story, whose moments carry
no points. A head-to-head matchup's lines, a game's episode blocks (CastRow in game-sheets.tsx), the episode page's best scorers
and Tonight's Last time drop the week too. The server already works out each starter's moments with their points at the game's
scoring (team-episode-breakdown.ts `items`); game-view.ts `whyOf` keeps three labels and drops the points.
**Recommended:** every door inside a week passes it on, and a castaway sheet opened with a game and a week leads with that week
under their name: the week's total, each moment with its points at that game's scoring adding up to it (a captain's ×N, "on the
bench, didn't count", whose lineup it was), the night one tap away; their season below as today. Doors with no week open as now,
so it's still one castaway sheet from every way in (2026-11-16). Goes with 169. Through the design process (Intent, PFD,
Impeccable), then a screenshot story on Survivor 51 at 390. [M · game page + view]
**Built and approved 2026-11-22 (the user: "yes continue here", then took all three recommendations):** story
https://claude.ai/artifact/DAwdM1gZTD4PtVQ1twyioq; papers docs/design-round/week-door-spec.md, -first-view.md, -shape.md,
-critique.md, -pfd-eval.md, -decisions.md; frames by scripts/dev-test/story-week-door.js (--up/--down), the cards' alignment by
check-lineup-week-cards.js; check-drill-doors.js's season-cell and table-cell now expect the week, and it gained pool-pick. The
data: week-view.ts castWeeks carries each castaway's moments (`moments`), an episode's multiplier (`times`) and best ball's
count (`best`). **Decided:** (1) one name per moment everywhere, the show's: src/lib/game/moment-names.ts names a moment as the
rulebook does wherever a game shows one (team-episode-breakdown.ts: the Started cards, a matchup's lines, the reveal; castWeeks;
results-changed notifications, rulings, the desk's facts, a card's line), the format keeping its labels underneath; (2) no ‹ ›
through the lineup on the castaway's sheet (Back and tap); (3) no hint on the Started card. **Noticed, not done:** athletes' sheets don't get the block (each stat's points and the sport's words aren't in
the game view; their doors already pass the week); not rendered: a head-to-head matchup's lines, a week of 6+ moments (the fold),
a finale's double; the ‹ › row moves with the moments' count; a stint's factor reads "Changed by this game's rules"; a pool's pick
lands mid-sheet under a half-cut line (as before).

### Soon: these unblock work that's ready

- ~~**38. The tour's network key art.**~~ Gone with the tour (2026-12-25). The three posters (`public/tour/`) are still in the public repo's history.

### Sports: the calls [PLAN-sports-ready.md](PLAN-sports-ready.md) needs

- **212. The target, and the couch's first real sports game.** *Recommended: the NFL first, the NBA and NHL next, MLB by its
  Opening Day (late March 2027). The pilot is one of January's NFL playoffs, played by the couch once the plan's Phase 3 (a whole
  recorded season replayed with zero disagreements) passes. A season-long NFL league waits for next September.*
- **213. The NFL's default lock.** Today every lineup locks at Thursday's kickoff. *Recommended: lock each player at his own
  game's start, as every fantasy app does (built, `closes: 'game'`); a lock by the week stays an option.*
- **214. Fantasy playoffs end by Week 17.** *Recommended: yes, so nobody's title rides on Week 18's rested starters.* Phase 0
  found the default has no playoffs at all (the standings after Week 18 decide it), and a final at the end always lands in Week
  18; check-nfl-playoff-weeks.js asserts the recommendation.
- **216. Does a sport get a reveal by default?** Today a sport shows results straight away and has no reveal. *Recommended: keep
  that, and give anyone who turns on "Sports scores too" the reveal; the design round's page 3 designs it.*
- **217. What's pushed when a sports game or matchup ends?** Nothing is today. *Recommended: one push when your matchup is
  decided ("You beat Andrew 112–98"), worded without the score for anyone hiding sports scores, and nothing for each game.*
  When it's built: a seat at its own pace hears of a matchup only once its mark has reached that week (PLAN-sports-ready.md 2.6 (e)).
- **218. Can a sports season game run at your own pace?** *Recommended: not now. Sports season games are live; a past game is
  watched with "Watch it as if live", and own pace for sports waits until someone asks.*
- **219. A daily sport's waivers: daily or weekly?** *Recommended: daily for the NBA, NHL and MLB (claims clear each morning, as
  Yahoo's do), weekly for the NFL.*

### Accounts and hosting (only the user can do these)

- **184. A Vercel daily cron as a backstop for the listings job.** There's no `vercel.json`, so TV listings move only when the
  bot's VM calls. *Recommended: yes (Hobby allows a daily cron; about 0.6 CU-hours a month), noted in HOSTING.md.*
- **185. Account recovery and Google sign-in.** Username accounts have no email, and Continue with Google is built but off.
  (The desk's tie-break run, once part of this item, went on 2026-11-20 with results settling on their own:
  PLAN-results-settle.md, decision 3.) *Recommended: leave both until a second couch; make the Google OAuth client before
  strangers sign up. The desk's Reset password covers the couch. The settings plan's A1 (an email to reset your own password)
  and A2 (delete my account) wait on this.*

## Tracked in a plan

- **313.** Closed 2026-11-30: the Players tab counts a stretch too (Last week, Last 4 weeks; Last 7, 15, 30 days) and filters by team,
  the user's ask the same evening (it replaced "season only"; decisions.md). A pick's Stats side has the same span control since
  (the user's ask; Pick keeps the season, the number the game's line is said in). Not done: a daily sport's stretch seen in a
  browser (the check runs the football; the days' window is unit-tested).
- **314.** Closed 2026-11-30: research writes a hand-added moment's short name (`customMoments[].short`, the user's yes).
- **316.** *Replaced 2026-12-07 by [PLAN-create-a-game.md](PLAN-create-a-game.md), which builds on it.* Start a game in Make a game's style (2026-11-30, a human walkthrough design session; the journey
  [start-a-game-journey.md](design-round/start-a-game-journey.md), the mock `.impeccable/mocks/start-a-game`, local only): designed,
  waiting on the user's look. The walk's findings it closes, worst first: a chip then Back closes Start a game with everything in it;
  a season game opened from the one-episode door comes set to one episode; a game's own numbers (team size, who plays) sit a screen
  deep; a pool is under the fold; two doors by length on the Games tab. Then the build (one component set with Make a game, shows
  and sports).
- **317.** Closed 2026-11-30: the live view's top strip has your calls (the user: "I did three calls but I don't see how to view
  them all... the top section is swipable of calls I made (or need to make)"). Each call you're in, and one just made you can still
  get in on, is its chat card in the strip (still in the chat too): open calls first, newest first (one waiting on you outlined in
  the chyron's line), your games, then the closed and settled; a new call comes to the front, a closing one keeps you on your card;
  dots under it. A call's side answers, three across, are their marks alone (names had cut to "Ca…"). Closed (locked or settled),
  a call's answers are a line of words (the user: "once locked I think we can get it a bit smaller"): every one still there, yours
  filled, what happened ticked; a locked drive call's four on one line at 390. live-view.tsx YourGames, call-card.tsx;
  `scripts/dev-test/check-strip-calls.js` (14). Noticed: a call you're not in reads as open until a tap tries it
  (its question isn't yours to read until you're in), then says it's closed and moves behind your games.
- **318.** The show games, redesigned (2026-12-01): **designed and chosen; build from
  [show-games-build.md](design-round/show-games-build.md)** (every decision, the current and superseded pages, the mock's chosen
  frames, the slices). The game page is a fantasy league page, yours first ([game-page-league.md](design-round/game-page-league.md)):
  everyone's plays and you and them ([game-compare.md](design-round/game-compare.md)), and Tonight's board and the Games cards
  ([game-glance.md](design-round/game-glance.md)). It closes round 1's walk findings ([show-games-journey.md](design-round/show-games-journey.md)):
  - point values nowhere a player can reach;
  - the glance's "3rd of 3";
  - two names per game;
  - the waiver schedule three taps down;
  - How the show works at the bottom;
  - the grid in seat order;
  - a friend never beside you.
  Small adds: the game's points table in the games read, one name per game, everyone's locked answers, the waiver windows as
  a list. The season's lifecycle (the draft, waivers, the finale, Final) is designed and chosen as slice 4
  ([game-page-lifecycle.md](design-round/game-page-lifecycle.md)); still to design (Lane B's round 2): stages, bots, one-episode show
  games and the dials ([game-page-coverage.md](design-round/game-page-coverage.md)).
- **319.** A couch member who plays none of the couch's games can't open them from the Games tab (Join or Ask rows that don't open),
  though Tonight tells them who leads and `/games?others=1` already sends each game's table. Closed by 318's design: watchers see
  everything players see, nothing past their mark, and join from where they are (own pace); built with 318. Built in Lane A's slice 3
  (`show-games-build`, "Slice 3, built"): the watcher's read, cards, board and page, Join first.
- **320.** A game on another of your couches is refused by its own link: the game page says "This game isn't one of yours here" while
  another couch is picked (found walking the Challenge replays, whose games sit on three couches). A reminder or push that links to it
  lands there. Fix: open it on its couch (switch, said once). A fix that leaves the page as it is (ready; a short session).
  Built in Lane A's slice 1 (`show-games-build`, `GamePageScreen`), not yet walked: no world puts one person on two couches.
- **321.** Nobody's told when a friend keeps missing: one player of the couch's survival pool has made no pick since Episode 4. Her own
  page shows it; the couch's doesn't. Decided (the user, 2026-12-01): a one-tap Nudge on their row when they have something due,
  sending the app's own reminder with your name, at most once an episode, seen only by them; built with 318. Built in Lane A's slice 3
  (`move-nudge.ts`, the Standings' chip); when it shows is asked in its story.

## Ideas (not planned)

- ~~**196.** A light theme with personality.~~ The user retired light mode, 2026-12-23.
- **277.** Reddit game-day threads in a sports game's live view (the user, 2026-11-28): almost every team's subreddit runs one.
  **Access works (tested 2026-11-28, read-only):** the user's existing installed app gets an app-only token (installed_client
  grant; its ID in local settings and Vercel's env only, never the repo), 1,000 requests per 10 minutes. r/steelers' Broncos game
  thread (6,356 comments) came back with each comment's time and score, and they line up with the plays: "TJ Watt has as many
  touchdowns this year as DK" 23 seconds after his touchdown. So the sync is the marker's: a comment reaches you when you reach its
  moment. **Synced by time, never by keywords** (the user): the thread's commenters watch live, so a comment's posting time is its
  moment on the broadcast; you get comments posted up to where your marker is. **The user's spec (2026-11-28): a periodic stream, not the top few.** One comment every 6-10 s (a burst of up to 3 after
  a big play), chosen from those around your moment: heavily downvoted dropped (start at -3), [deleted]/[removed] dropped,
  upvoted preferred with a lean to the newest. Live, the same rules with a 15 s wait (the user: active threads vote fast;
  thin votes at that age are a known constraint, not a problem to solve); behind live a comment arrives on its moment, votes settled. A swearing filter (masked, on by
  default); GIFs and pictures inline; a link to each comment; the subreddit's badge (the other team's thread mixable). Our server
  reads each watched thread once and shares it: newest 100 every ~20 s plus batched vote refreshes (/api/info, 100 ids a call),
  about 5 requests a minute a thread, so ~20 games at once, only those someone is watching. **Still Reddit's call:** the free tier is for non-commercial use, so once
  the app charges this needs Reddit's written agreement. Until built, an "Open r/steelers' game thread" link, offered only to
  someone watching live (it spoils anyone behind).

## Closed since the cleanup

- **790** done 2026-12-23: impeccable's critique over the rooms, then fifteen people for a whole game, read by five who'd never seen it (branch `rooms`; guests-shape.md, "The rooms as built").
- **699** done (2026-12-23, branch `old-design-out`): an ordinary `app/not-found.tsx`; `global-not-found.tsx` and its setting are out.
- **45** done (2026-12-23, branch `old-design-out`): the older design is out: its pages, components and routes, `GET /api/leagues/{id}/state` among them. Its addresses
  forward (docs/RELEASE-OLD-DESIGN-OUT.md). The database's half is 802.
- **546** done (2026-12-19, the redesign lane, session 5, b20e560c and b75dc590): the matchup's words in Prime Time: a record as
  "6W 4L 1T", the clock as "4:12 left · first quarter", "Each team's chance to win", "Saved in this week's Pick'em", a leader's team
  and "Season yds so far", three names before "+N", the change's toast "Now the Cowboys · Back to the Giants", Watch along's line
  ("Plays and chat · Riley is in"), and what Start a game starts. The cold read after it: docs/design-round/prime-time-cold-read.md.
- **515** done (2026-12-18, the cards lane, bfcce712): a card on a season with a sports game being played is kept when no part it made
  reads the live feed (cards.ts homeList's `readsLive`): Home's own parts, and the hub's standing, read the game as stored. On the NFL
  slate fixture with 18 games and 7 being played (cards-live-slate.js): Home's warm look 876 to 937 ms of this process's CPU before, 15 to
  31 ms after, no card made a look, byte for byte against today's read during the games (PLAN-settle-once, "3, the review of the CPU
  pass, BACKLOG 515 and 500").
- **500** done (2026-12-18, the cards lane, efecf367): air-schedule.js makes a zone's formatters once and keeps each answer by zone and
  instant, so a season's air times cost their work once a server: five 30-episode seasons 108 ms cold and 89 ms warm before, 24 and 1.2
  after, the same air times (tests/dst.test.js).
- **512** done (2026-12-18, the cards lane, 047dad5a): a card's making makes only the asking screen's part (and what's read with it: the
  Games tab's and the episodes read's together), and keeps the parts other screens made of the same card while they hold (cards.ts
  `keptParts`). Measured on a copy of production: Home's first look after a release about 3,500 to 580 ms of CPU before its sheets, the
  hub's about 2,500 to 900 (PLAN-settle-once, "3, the CPU pass after the release").
- **510** closed, not built (2026-12-18, the cards lane): a watcher's page (couchOthers' `only`), `others=1` (the castaway sheet's couch
  games) and `ahead=blind` stay today's way. Each is asked by an act few take and fewer repeat before the game changes (on the copy of
  production, 2 people hold every seatless couch-game pair, and 3 games are at their own pace), so a card would cost what today's read
  costs and serve only a second open; and each needs a card of its own (the read-only view reads the viewer's own calls and, in stages,
  the viewer's mark on another season; `ahead=blind` is a third view). Reopen if the shadow or production's request log shows them asked
  often (PLAN-settle-once, "3, as built for a game's page and `episodes`", Since).
- **511** done (2026-12-18, the cards lane): cards.ts `dropOldViews` lets go of the column (the Games tab's view and the episodes seen)
  of final cards made more than 30 days ago, once a day on a production server after a making's keep; the Games tab, a game's page and
  `episodes` then miss and make the card again (needsColumn), Home and the others still hit its list. cards-misses.js proves the drop,
  the miss and the remake, and that a card without its column is never served to a screen that needs it (PLAN-settle-once, "3, as built
  for a game's page and `episodes`", Since).
- **506** done (2026-12-18, the cards lane): home-cards.ts no longer copies today's move builders. calls.ts `callMoves`,
  answers.ts `sheetMoves` and still-asking.ts `stillAskingOf` make the moves from what a game says of itself (a state's readers or a card's),
  shared by today's read and the cards read, and a card's list is made by the same readers (`hasCalls`, `finaleOn`, `askedAsCalls`,
  `askOfState`). Proven against the code before it: PLAN-settle-once step 3, "BACKLOG 506".
- 448 done (2026-12-08): E3's bugs. Own pace's lock words say "Until you start watching" (game page, sheet and its footer, Save toast, strip); a seat behind in a game played together sees the lineup open ahead of its locked week, with a door that asks before showing who's still in (the user's pick: GameView.ahead, `games?only=&ahead=1`, dock.tsx AheadRow, the Start card's plate); the blind draft keeps your unlocked picks across Back; the Draft room's address sends you to the blind draft open. "autoFill never fills" was the driver's own clock (fixed there). Confirmed: six seasons replayed, every check passes (.ui-atlas/e2e/play-confirmed/).
- 446 done (2026-12-08): Just me is a way of playing (nobody new joins, Start tells nobody); a lock weeks away keeps its date on the strip and dock (lockTime); an Other stepper lands on its step's multiples (a race to 60).
- **400** done (2026-12-05): ChatGPT walled off the bot's automated browser from 01:08 UTC; a session copied in from the PC didn't take, a
  sign-in by the user in a plain Chrome on the VM itself did (viewed over noVNC: llm-browser-api/deploy/remote-login.sh start | finish).
  Google's sign-in was taken back out of that profile (Chrome signed out, its cookies deleted). The fast fail stays. Speed: 403.
One line each: the number, done or dropped, and the commit or the reason.
- **404** done (2026-12-06): a card's game is built in each show's own terms (start-gallery `baseSpec`, no show named). A stage
  the base names that the season lacks becomes its next stage to come, else its middle; a moment it lacks becomes the season's
  biggest not already asked; a card draws from the season's own moments. Survivor byte-identical. Fair refusals keep their
  reasons (no groups, no jury, nobody voted out). Describe's small ask: 151 right, against 146. tests/start-gallery-season-fit.test.js.
  Left: 415 to 420.
- **412** done (2026-12-06): the catalog's "Who scores each week" writes each way as the engine plays it: a game scored by
  place counts everyone whatever's asked; one scored by moments counts everyone as its best N of N, read back as everyone (and
  "How many of them" hides). tests/start-gallery-who-scores.test.js. An AI's order or Make it... can't make those refused games now.
- **407** done (2026-12-05, Describe's round 3: docs/design-round/describe-choice-check.md): a question's problem shows only when
  the game as a whole fails, never in the engine's field names; a bank game's questions read "staked from your bank".
- **346** done (2026-12-04): a sports call's maker deletes it from ⋯ on its card while it's open ("Delete this call? N have answered.",
  Keep it · Delete), its game and its chat line gone for everyone (calls.ts deleteCall, `DELETE /api/sports/calls`); once its drive
  has begun it plays out. Walk: round 19's `w-undo-late`.
- **347** done (2026-12-04): a game's card in the live view's strip opens the game's page (a chevron says so); Back comes back to the
  live view. Walk: `w-strip-open`.
- **349** done (2026-12-04): a team's season made for a start on one of its games skips the day's cap (find.ts addGames `uncapped`).
- **266** dropped (2026-12-03): the same as 345, which production found the same day (This week's Pick'em after the week's first
  kickoff starts next week); 345 holds the fix's plan.
- **279, 280, 287** done (branch sports-polish, 3ae4e7ed, 2026-11-29): a take-back of a call leaves you out of its game (gone when
  nobody calls it); a football game is named by the league calendar's week; a dismissed suggestion has Undo.
- **288** done by the redesign (sports-polish step 1, 9dacd025): the card's row is the call; no split row, so nothing moves.
- **282, 285** done (sports-polish, 49fdfc8e): the phone's back does what a sheet's own back arrow does, one level at a time.
- **286** done (sports-polish, ff3098b3): a tab's step back matches the whole address, so Schedule opens the league's.
- **283** done (sports-polish, 2c0ec273): the live view's X goes back to the page it came from.
- **281, 290** done (sports-polish, d0e91a79): closing Your moves saves what you chose and says so; the strip counts every move.
- **291, 292** done (sports-polish, 2026-11-29; walkthrough round 3): Tonight offers a reveal you left early (a replay); Start a
  game keeps a setup left part-way for the visit (Pick up where you left off).
- **284** done (sports-polish, 2026-11-29; the user took the recommendation): toasts rise from the bottom, a lower third, just
  above whatever holds the screen's bottom (a tab bar, the live view's controls), so the top bar is never covered.
- **289** dropped (2026-11-29): End lands on Your night with Keep watching right there, so a mis-tap costs one tap; no ask needed.
- **243** done (Settings Round 4, branch settings-r4, 2026-11-21): How it plays says when a moment the show adds mid-season counts
  (the game's choice, else the show's default) and that an empty slot fills from the bench; tests/settings-r4-words.test.js.
- **157, 164, 165, 166, 230** done (Settings Round 3b, branch settings-r3b, 2026-11-21; the user took every recommendation on its story):
  the lock's three states; a Fantasy league starts with replacements on; an empty slot fills from the bench (new games; a switch
  on older ones); a runner sets a move someone forgot; a new moment mid-season counts by the game's rule or its players' vote.
  PLAN-settings-overhaul.md Round 3, design-round/decisions.md 2026-11-21.
- **239, 240, 241** answered (the user, 2026-11-21, "i agree with your recs"): "one-episode game" is the app's word; the strip names a
  pick's game when another pick game is on (pick-words.ts); Tonight's next-episode rows take the Games tab's form (branch tonight-night).
- **198** dropped (2026-11-20): nothing's left to tick in Backstage since results settle on their own (PLAN-results-settle.md);
  the settings plan's C43.
- **226** answered (the user, 2026-11-20, "i agree with your rec"): the NFL's default season game plays a final between the top two in
  Week 17, and a stats game to the season's end stops at Week 17 (PLAN-sports-ready.md 2.2's follow-on, branch sports-phase2). The
  user added that a game's timing is the maker's: on through the playoffs to the final if they want, for every sport of that shape
  (the plan's new 2.7).
- **212, 213, 214, 216, 217, 219** answered yes (the user, 2026-11-19, "i agree with all your recs except 218; i want own pace, its an important option for casual leagues and solo games"): each is in
  [PLAN-sports-ready.md](PLAN-sports-ready.md)'s Decisions and its phase (Phase 2.1, 2.2, 2.5; 4.2 page 3; the pilot).
- **218** answered (the user, 2026-11-19): own pace for sports, yes, against the recommendation: "an important option for casual
  leagues and solo games". The work is the plan's Phase 2.6.
- **108** done (1ae9b833): the sports route's Pick'em asks each game on a slate, and our check refuses a game's final asked of a
  slate's episode and squares there; check-slate-pickem.js.
- **78** done (1ae9b833): the unit suite's local-database pass checks a sports league against its sport's page context.
- **215** answered (the user, 2026-11-19): yes to the hourly refresh, and the goal is further: live scores during games ("minus the
  moments that the live api cant get, we'll deal with that later"). In [PLAN-sports-ready.md](PLAN-sports-ready.md) step 1.1.
- **145** done (bc1bf8a3, branch sports-phase0, migration 0308): two players who share a name are two people, kept, drafted,
  scored and locked apart; check-sports-same-names.js. Showing the team beside a repeated name moved to the plan's Phase 4.0.
- **220** done (bb35bea6, branch sports-phase0): a sport's people are approved as they're filled and go into every game on the
  season; check-sports-new-players.js.
- **221** done (bb35bea6): a roster's position is ESPN's abbreviation, so football's slots take real players;
  check-nfl-defenses.js's BACKLOG 221 lines.
- **111** done (cb3e9091): the save was sound; the check reloaded before a cold route's save answered. The check waits for it,
  Riley's part picks in the pane in view, and the follow write is sent with keepalive so a Not yet survives the app closing.
- **39** done (cb3e9091, live 5fb4babe): sign-in shares the app's guarded pool and the schema check is off. Live look 2026-11-22:
  after 13 idle minutes the first auth request answered 200 in 1.7 s, no "Could not validate" line, no 500. pg's sslmode warning is the user's.
- **115** done (41f75a16): How it plays says "In the finale only the winner survives, so pick who you think wins." for a pool
  that stays in to the finale on a show with a winner, and the finale's pick asks "Who wins?" in the same words (the user's OK).
- **235** done (d8417cc7, settings Round 1): the results-to-fill-in push stops at its source.
- **236** done (settings Round 1): Where you are names the real place; the old heading's words are gone.
- **308** done (2026-11-30, the human walkthrough design session: docs/design-round/call-elsewhere-journey.md, WALKTHROUGH.md
  rounds 10 and 11): a call is no game in any list (show-space.ts games' `liveCall`), tells nobody by push, has one Calls row on the
  game's sheet, its own page is the call, and its card holds what happened from someone behind until they're past it. The user's
  answer on its push: only those watching the game (push-events.ts pushLiveCall).
- **309** done (2026-11-30): a sport's season Games tab says "Results as it plays"; Join a game says "One game only" (join-game.tsx).
  The team season's page itself (the user, 2026-11-30: a neutral fan sees "49ers, 2026 season") is its own design round.
- **305** done (2026-11-30): a made sports game in a list goes by its kind (or the name given it), then what it's on: "Pick'em ·
  Cowboys at Eagles", "Pick'em · Every Eagles game" (game-title.ts sportsOn; show-space.ts games' `gameName` and `on`). All games,
  Join a game (under "Cowboys at Eagles · Week 12"), the league's Games tab, the hub's feed ("Riley started Squares") and the started
  push ("Cowboys at Eagles, Week 12. Join from its page.") say it so; none says the team season. Walk: WALKTHROUGH.md round 14.
- **362** done (2026-12-04): not a spoiler. A league's players table for someone hiding a game swapped to the numbers read before
  it, but kept the newer read's `at` and season label (leaders.ts leagueTable), so the check saw a time after the hidden game. The
  numbers themselves were always from before it; the answer now carries their own time. check-player-stats.js all ok.
- **248** done (2026-12-04): once the winner's crowned, someone the results never sent home stops where they stood going into the
  crowning episode, below the winner (state-logic crownCap, the sequence mark's `cap`); whoever runs a game is asked "When did
  <name> go home?" (Backstage's `neverLeft` need: Needs you, the runner line), which opens Something wrong at "Missing from
  Episode N" for the shared check. A pool's pick of them already lost the finale (R1 part 3). tests/finale-places.test.js,
  scripts/dev-test/check-never-left.js; the 2026-12-02 backup: no league moves.
- **343** done (2026-12-04): /api/me/home was 92 queries in 80 round trips one after another (scripts/dev-test/profile-home.js
  on new-fixture's couch with 6 more games, a 25 ms stand-in round trip each: 2.7 s; production's 5.7 to 9.4 s is the same chain
  at Neon's round trip). dueMoves walked your games one at a time, each reading its season's schedule and length and your mark
  again (about 6 round trips a game); the route then read each show's mark in turn. Now the games go side by side with what they
  share read once (read-once.ts), each show's mark is read beside the rest, and the route's independent reads overlap: 53
  queries in 13 round trips, 0.6 s on the same fixture, the same answer (--compare). Production after: not measured yet (Hobby
  keeps 30 minutes of logs); expect about a sixth of the waits, 1 to 1.5 s.
- **345** done (2026-12-04): This week's Pick'em, once the week has begun (Thursday's game kicked off), starts on that week's games
  still to come instead of the next week. startOptions sees a slate's week under way (`underway`: begun, a game still to start);
  a game whose picks lock game by game (`locksByGame`: every question about each game, nothing drafted) starts there (`late`),
  never opened past its start, so each game still locks at its own kickoff and the ones begun score nothing. A drafted game (the
  One-week draft) still starts with the next week, and Include it past six hours refuses it in words.
  scripts/dev-test/check-slate-midweek.js (nfl-slate-fixture, Week 9's Sunday morning).
- **344** done (2026-12-04): a start of a game the couch already has on the season (the same rules over the same span, by anyone
  on the couch: a tap, a reload and a tap) starts nothing and opens that one (startFromSpec's `already`), with a toast "<game> is on
  your couch already" and one action, Start another (`another: true`), on the Games tab's tiles, the Start a game sheet and Make a
  game (a call is never the same twice). Left as it was: the older start by kind (start-game.ts startGame, `{ game }`), which
  check-new-start-game.js still uses to make "Weekly Lineup 2" on purpose. scripts/dev-test/check-slate-midweek.js.
- **345, 344's screens** reviewed (2026-12-04, impeccable clarify and critique at 390 on story-slate-midweek.js): a week's Pick'em
  drew the one-game page (one matchup, Thursday's final with "Tap to pick", or nothing at the week's start): sport-game-page.tsx
  sportOneQuestion leaves a question about each game to the game page's own body, which lists the week's games. The tile says
  "The rest of this week" once a game has begun; a game begun with no pick says "Started · no pick". Left: 382, 383.
- **380** done (2026-12-04): a crowned season (or a game past its span's last episode) runs no more waivers: WaiverLogic.endedAt
  names the episode it ended with; `due` opens no week after it, calls off a week still open on it (the finale's exits had opened
  "Replace Carter, Eric and Linnea · Due Sat") and closes one already run; replacementsOwed owes nothing once gameOver; a sport's
  daily periods the same. tests/waivers.test.js; check-never-left.js now asserts no week after the crowning (before the fix: a week
  open on Episode 6 in two games). compare-totals.js on prod-2026-12-02-1155 against origin/master: no league's totals move, and no
  ended game there has a week open. 71's rest (Open a window refused, a finalist never a loss, Backstage) is still 71.
- **71** done (2026-12-04, with 380 before it): Open a waiver window is refused once the game's over ("This game is over"; a window
  still open can be turned off), a loss to replace is someone knocked out, never one of the format's endgame exits (a finalist), and
  Manage this game's waivers says "This game is over: no more waiver windows." with no Open button once you've seen the end
  (`over`, on your spoiler view). tests/waivers.test.js. Not done as the item asked: .ui-atlas/repro-late-week.json is a lineup
  reproducer (carried-lineup-rewritten), not a waiver one; the Traitors 4 quick-exits replay wasn't added (the unit cases cover a
  finalist logged before the crowning). Backstage's line wasn't rendered at 390.
- **355** done (2026-12-04): one of research's results you'd opened stays open (and one you'd hidden stays hidden) when later marks
  from another couch split or join it into new ones: a result counts as yours when every person it names was in one you had
  (live-results.ts researchMarked, in the poll and the stage read). tests/score-stages.test.js; check-community-scoring.js's W6
  part (riley opens D's untimed, casey's mark times it: still open).
- **118** done (2026-12-04): the episode view's top scorers and the reveal's lineup "why" say nothing that tells a still-in
  player's secret role (cast-stats.ts secretEvents, as episode-results.ts already did): a scorer's points leave it out, the why
  leaves its line out (the starter's points stay the game's own, as its table counts them), told once they've left.
  tests/episode-view.test.js's Traitors case.
- **66** done (2026-12-04): Your moves' Reveal Episode N first on a game's own page is a link to the reveal (paths.reveal), as the
  started gate's Yes is, so it opens there; the page's own Reveal card already did. check-reveal-first-link.js at 390 (new).
- **233** done (2026-12-04): Recent changes' Undo of a game's settings (how waivers work included), its rules and questions, a role
  or who's in it is a Commissioner's (league-changes.ts commissionerOnly: the line shows no Undo to a Game admin, and the server
  refuses, 403 "Only a Commissioner takes this back"); results, a waiver run, the lock, answers sent, rulings, draft picks and
  computer players stay any runner's. check-new-backstage-ii.js: riley (Lineup League's Game admin) refused Undo of Reset to
  recommended and of jordan's Helper role.
- **119** done (2026-12-04): confirmed, nothing to fix: every writer it named reads the league's row FOR UPDATE in the transaction
  that writes it (join-league.ts, end-game.ts restoreGame, db/game-specs.js, db/rulebooks.js syncLeagueRulebook, db/waivers.js,
  db/link-season-cast.js's leaguesOn with --apply; rulebooks.js's other writes set only rulebook_id), and the rest go through
  withLeagueLock (test-couch.ts copies a real game's state over its shadow, a refresh, not a read-modify-write). The flake was the
  check's: check-new-desk.js went stale on the Inbox (one split item an episode since results settle on their own, opening the
  episode's page; the fact's page opened by its address now) and tapped twice before hydration (the profile's Admin row, Find's
  castaway), and Copy's toast sat over Use this answer (384). Ten runs in a row whole, "every league renames him" in each.
- **234** done (2026-12-04): Game settings' Recommended is the game's own base's: kept at its start from the gallery base it was
  started from (settings.recommended: recommended.ts baseSizes, start-spec.ts), else its preset's (Weekly Lineup's 3 and 2,
  Outlast's 3, as before). A Salary cap game reads 2 playing and 2 on the bench, no Changed, and Reset to recommended puts it back
  there. tests/recommended.test.js; check-recommended.js (new) at 390. Games started before keep reading their preset's.
- **382** done (2026-12-04): a slate's week under way on the game's page. A slate's season calls an episode by its cadence's word
  (show-space.ts seasonHeaders, slate.ts cadenceWord: "Week", "Round", "Day"; its tab stays Schedule), so every screen on it says
  Week where it said Game. The strip names the week the game plays (a game of questions is on its sheet's episode: this-week.ts),
  "Wk 9 · Under way · last game Mon 8:15 PM" once its first game has begun ("First game Thu 8:15 PM" before; SheetMove.games,
  answers.ts), never the show's next ("G 10 · Airs Thu 8:15 PM"). Its answer card says the soonest lock ("Next game locks Sun 9:30
  AM", not the last); the sheet's group "Each locks at its kickoff · the last Mon 8:15 PM"; questions.tsx names "Week 9" (the read's
  `word`). How it plays says the rules in the season's words (game-page model: "Before each week: ... each game of the week").
  Decided: the plate keeps the app's short form, "Wk 9" (as "Ep 4"). tests/game-week.test.js, tests/show-words.test.js;
  check-slate-midweek.js; story-slate-midweek.js at 390.
- **383** done (2026-12-04): Start a game's sheet offers "The rest of Week 9 · 14 games" (Games already begun don't count) under
  How long? where startOptions' `underway` is set, nothing's on now, and the game's picks lock game by game (locksByGame, now in
  spans.ts for the sheet too); it sends `late`. This week's tiles (Confidence, One-week draft) open the sheet on one week
  (start-handoff's slate `length`), and the Confidence tile's comes with the rest of the week preset, as Pick'em's tile starts
  (345); the One-week draft still starts with the next week. The timeline shows the week begun as its own cell ("9 · under way",
  a show's Include it "on now") and a sport's last cell in its own word ("Week 22", was "Game 22"). tests/gallery-strip.test.js;
  check-slate-midweek.js (the start at either pace, a begun game refused, the 14 to come ranked); story-slate-midweek.js's
  "confidence" at 390. Left: 389.
- 524: done, the code review's fixes (2026-12-18): the waivers moment and the solo pool's Reveal ask first (lane tonight), with the game page's own-pace Reveal and the Episodes tab's last way in; the third review's (2026-12-18) every other way in: a game page's airing Reveal, Your moves' Reveal first and started gate, the watch along's end, the reveal's own next one, the waivers page, the catch-up sheet, and a bare link to a reveal (Home's plate, a push), which asks over Tonight. check-reveal-asks.js covers each.
- 520: done (2026-12-18, lane tonight): the first per-game Reveal's beats were read from the request's kept reads, made before its write (step 2b's request-once, now for reads only: b4a5f396); the same bug answered every airing reveal "Nothing to reveal for that episode yet" with its marks moved.
- 522: done (2026-12-18, lane tonight): Tonight's sections mount hidden as the page does, so their reads run beside your games', and the page appears once, whole, behind Tune in (up to 8 s). The tap itself: 533.
- 529: done (2026-12-18, lane tonight), the user's call "side-by-side chips are fine": the place after yours is kept beside your chip before the card arrives (ruler-chips.ts keptRoom), so all three carry their numbers at 30 episodes on 390.
- 532: done (2026-12-18 night, lane tonight, the user's "fix 532"; 8c9691da): your mark's second line is held whether it comes or not (a start card takes it), and the ruler keeps room for the couch's tallest column of faces and Where everyone is's row from the first frame, laid out from Home's read of the couch's shared marks until the show's is in (show-space.tsx couchPeople); the faces still come with the whole page, walking in by transform (nd-face-walk). check-flashes.js fails any move of the mark line, the track or the timeline's foot (places.json names each shift's source): the slow filmstrip from the tap holds all three on the pace, watcher and night worlds, the pace page 0.052 to 0.000. Noticed and left: on the watcher and night worlds a shift of 0.03 is main's own top as the wait bar's place goes to the card, which starts where the bar was (nothing on screen moves); a couch where nobody else shares keeps Where everyone is's row as an empty 20 px.
- 537: done (2026-12-18 night, lane tonight, the user's "lock picks on not yet", option a): the started gate's Yes with results in asks "Watched all of Episode N?" as before, and its Not yet now reads "Not yet, lock in my moves" and locks them (one POST /lock-in, "Locked in for Episode N. Enjoy the rest of it.", with the lock's Undo), never revealing; dismissing the ask still writes nothing. reveal-ask.tsx's Not yet takes its words and a run (useRevealAsk's ask(n, notYet)); check-reveal-asks.js taps Yes then Not yet and finds one lock, no reveal written or opened, the mark unmoved, and Your moves saying "Locked in for Episode 6".
- 543: done (2026-12-19, the redesign lane's session 4): a most's two leaders are read from the game's summary by its first answer and kept on its game (settings.askPeople); a leader's provider id becomes the game's castaway at answer time and the couch's read says it back, with the engine's verdict once it's over (src/lib/server/sports/asks.ts answerAsk, couchAsks; src/lib/sports/game-asks.ts mostOf, castawayFor); MOST_READY gone: More ways to play holds most passing, rushing and receiving yards and the 2nd half (redesign-map.md, "The fold filled").
- **675** done (2026-12-22, lane 6 part 63; numbered 652 on redesign-sports, where release 2.1's check had it on the live line, and 672 for an afternoon on release-5): the redesign merged into the sports lane, the four things its merge noticed
  (a first week's place alone, athletes by surname on the strip and the reveal, the reveal's last button the app's yellow, one name a game).
- **676** done (2026-12-22, lane 6 part 64; numbered 653 on redesign-sports, where every stat's build had it on the live line, and 673 for an afternoon on release-5): someone behind live on their own clock is never told more than they've reached, on any
  read of their games. Release 2.2 had the half for picks games (`behindSeasons`, `waitsBefore`); release 5 keeps the lane's whole one (places.ts `momentsIn`, season-games.ts `behindMark`) everywhere 2.2 guarded.
- **820** done (2026-12-23, found on a friend's sheet): on a phone slow with its history, a sheet opened from another shut again, or went back to the first: the first one's own
  `history.back()` landed after the next was up, and took down with it a sheet that was only waiting for that to put its entry on. It stays now.
  And a row in that sheet opened its page with the couch's sheet up over it (its own way back was taken as the page was left): it's only shut now
  (src/new/ui/sheet-history.ts onPop and `shut`; tests/sheet-history.test.js, check-sheet-back.js, whose old parts are today's again).
- **690, 606, 691** done (2026-12-23, branch watch-along-build): the watch along's talk, all six slices (docs/PLAN-watch-along-talk.md). At All a thread's early part is counted whole
  and opened a read at a time; a comment's stars and tildes are taken out where it's drawn.
- **851** done (2026-12-23, branch `talk-round`, Talk's slice 3): what's said in a show's watch along is on the episode's page, at what it was about, and on Tonight's card.
- **852** done (2026-12-23, branch `talk-round`, Talk's slice 1): "N more messages wait further on" is gone from the watch along, and so is every other number of what waits (Chat's held row, a league's, Home's "sent 2 things", Watch from's lines).
- **822** done (2026-12-23, branch sports-one-line): the couch's own sheet is folded as a friend's is, by the same functions (couch/where.ts foldSports, and followedBy for whose teams):
  "What you play together", which was "Seasons together", has a line a show, then a line a league with the teams somebody there follows and what they play, by kind, the most played first.
  Home's read says each season's league. "since" under the couch's name is a show or isn't said, and the switcher's line under another couch names the league.
- **880** done (2026-12-24, branch `row-browses`): a thumb on Home's row of posters moves the row alone, by the browser's own scrolling: `slide.ts` and the hold that made the page style it twice over are gone (docs/PLAN-hub.md, "The row under a
  thumb"). Come to with Tab, the finished poster and Add are whole in the row too.
- **897, 898** done (2026-12-24, branch league-games, on the user's own phone at 12:43 AM): a league's Results went from Z to A by name, and every past week's opened at once ("15 more results"). One cause: a game that's over was asked for its next
  start alone, so it stood as one with no time (`src/new/sports/your-games.tsx`; now `src/lib/sports/matchup-order.ts` startOf). Newest first, and the newest game day alone open: on the user's games, Monday's one where it was fourteen. tests/sports-matchup-order.test.js.
- **902** done (2026-12-24, branch league-score-switch): a league's own Scores switch ("After I watch", "Straight away", on its season's options) was kept, and the phone never read it: somebody whose account shows scores was shown the league they'd
  set to wait, and one set to show was held. One rule now on the phone (`hide.ts` scoreWaits, through scores.tsx) and in the database (`sports/score-switch.ts`): the smallest switch that has the game in it, then the account's. A team's season and one
  game had the same fault, and a push, the bell, the talk and a week's table on another season of that league went by the account's alone. Nobody had set one (none on the December 22 copy). tests/score-switch.test.js, scripts/dev-test/check-score-switch.js.
- **949** done (2026-12-24, branch ways-1a): on Home, under Watch Episode 4, "Your results open after, then 1 move" was cut short at 390 beside I've seen it, for anybody behind with a move after it. It's "Results after, then 1 move", and still "Your results
  open after" where there's no move (`src/lib/hub/channels.ts` watchOne). The walk of a guest on a show (`ways-in-walk.js`) finds any line that's cut.
- **1003** done (2026-12-25, branch `one-room-1`; the main session's yes): while somebody watches as Just me, the admin's list of who's been here says "A game" or "An episode" and no more, and the page they chose it on goes with it (`src/lib/server/visits.ts`; check-just-me.js, the ninth).
- **970** done (2026-12-25, branch `quiet-small`): a planned watch along went off its show's Tonight while an episode was on air, once a season had no more to come, and for somebody behind on a show they only watch: it stood with what plans the next airing, which
  waits then. Its row stays (`src/new/show/tonight.tsx` NextEpisode); it can be any episode's, and it's the way in. scripts/dev-test/check-planned-night.js. The heart in Start a game said "Community and saved games", a page that's gone: it says where Saved is.
- **130** done where teams are shared (2026-12-25, branch `levers`): somebody's out, pick someone new. The results end on the faces, a tap is saved there and then, and whoever forgets gets the best one free as their next episode starts; at each person's own episode,
  so a season that finished before they began asks them too. No weeks, claims, order or free agency in those games. Replacements lists who came in for whom, with Pick for a friend and Undo. scripts/dev-test/check-replace.js, tests/as-you-go.test.js, tests/pick-view.test.js.
- **990** done (2026-12-25, branch `levers`): a lineup that's always full could still go into an episode with a gap in a game played live. The new episode kept a copy of last week's lineup as it was made, less whoever had gone, and that read as one they'd set. It's
  carried as it's read now, so the bench, or whoever came in, has the place (`ActiveRosterLogic.carryForwardLineups`). An episode made before this keeps the copy it has.
- **864, 387, 91** done, and **862** for a show (2026-12-25, branch `levers-3`): a show's game has no waivers of any kind, so nobody behind is told when one closes, nobody waits for everyone, and no page of a
  show says waiver, claim, window or add/drop. An old link goes to the game with the faces up (docs/design-round/replacements-build.md, slice 6). The same branch: the hourly job looks at a game with nothing but the merge's refill, two quick taps on a face are one pick,
  somebody to replace is on the Games tab however many own-pace games there are, and Find a setting opens again.
- **1072** done (2026-12-26, branch `clean-words`): the filter reads the newer disguises and OpenAI's check reads what a line means (docs/PLAN-guests.md, "Talk, and trouble"). What's left by: a slur in pig latin or with a letter hit wrong in a short one, and languages it hasn't got.
- **1102** done (2026-12-27): the domain's DMARC record is in (`p=none`), and hello@gameyourshow.com goes on to the user's own inbox (Cloudflare's Email Routing). Not tried yet with a letter from outside.
- **1103** done (2026-12-27, branch `loose-ends`): `useRoomPeople` reads the kept chat without a query of its own, so "No queryFn" is gone from the log.
- **1092** ~~Reddit's comments in a room on a game: none for a private party.~~ Built 2026-12-26 on `private-reddit` (PLAN-guests.md, "Reddit in a private room"); the rooms go up before the release.

### Walkthrough round 1: Back, undo and mis-taps (2026-11-29; one fixing session)

Found by playing the app like a person on a phone (docs/WALKTHROUGH.md round 1; `scripts/dev-test/walkthrough.js` replays
every scenario). Round 2 (2026-11-29, branch sports-polish) fixed or closed every one: the group is done.

Grouped so each group is about one session. Take them in any order.

## Looked up in the code on the evening of December 31, 2026

Items that were already done, or that describe a screen or a check that's gone. Each one's words are whole, with how it's known above them.

### Dated

*247, how it's known:* the bot's own program says so: `server.py` has caught this since December 5 and asks with a mode the plan has. Asked for its health on this PC on December 31: well, and ChatGPT last answered it on December 27.

**247. The PC bot's ChatGPT route fails: "no thinking effort 'Instant' on offer".** Asking the bot on this PC (llm-browser-api,
127.0.0.1:8765, production's fallback) with ChatGPT on 2026-11-22 failed in 21 s with that message; its Codex answered. ChatGPT's
web page there seems to have dropped the mode the bot picks. Production's first bot (the VM) answered with ChatGPT at 01:08 the
same night, so episode nights aren't at risk while the VM is up. The fix is the bot's (its own repo). [S · hosting]

### Now: small and ready · Watch along on a show: the next round (the user, 2026-12-03; to hash out later)

*333, how it's known:* built as steps W4 to W6 of PLAN-watch-along-split.md, live since December 4.

**333. Own pace with results already in: just say what finished.** (Designed 2026-12-04: [PLAN-watch-along-split.md](PLAN-watch-along-split.md)
W4 to W6: with results in, Score it shows a covered tag you hold; a result someone timed reaches you covered at its moment.) Watching behind, with the episode's results already in (the
couch's or research's), the only thing someone needs to tell the app is *that* a part finished: the stage, a competition, a
challenge ("Reward's done"). The result itself is known, so the watch along can show it at that point; sometimes it's clear
enough to show without the tap at all (a result research timed, or one everyone ahead of you scored at the same moment). Ties to
332 (when a moment happened) and Score it after research's results (10ab4acb). [M · UI + engine · shows]

*336, how it's known:* built as step W3 of PLAN-watch-along-split.md (the cast card's stats), live since December 4.

**336. The castaway tab's stats in the watch along.** (Designed 2026-12-04: the cast card's stats, [PLAN-watch-along-split.md](PLAN-watch-along-split.md) W3.) The stats on the show's Cast tab (a castaway's page) are really nice: use
them in the watch along (the cast card, a face's sheet, a call's answers), at each person's own point. [M · UI · shows]

*337, how it's known:* the cast sheet (`cast-sheet.tsx`) is gone: a face opens one card everywhere (4582be351; 843, live since 5.10).

**337. Redesign the cast sheet.** Informative, but its design isn't cohesive with the rest of the app. [M · UI]

### Now: small and ready · A watch along's made games and the human guards (2026-12-03; WALKTHROUGH.md round 19)

*351, how it's known:* the sentence and the sheet's part that said it (AthleteSheetBody) are gone from src.

**351. The draft room's player sheet shows the season's numbers.** Its AthleteSheetBody says "No games of theirs you've seen yet"
under a row showing 25.6 points a game (it reads the season's kept games, not the league's). The picker's PlayerSheet (the season, the
weekly graph) with the draft's Queue and Draft at its foot. Seen in 350's story. [S · UI · sports]

*352, how it's known:* fixed by af8fcd7ad (December 21): `dock.tsx` says a sport's week in the sport's word (`epName`). Read, not looked at on a screen.

**352. A sport's Your moves says "Episode 14".** The moves sheet's header in the show's word on an NFL season game ("Episode 14 ·
change anyone until their game starts"). Seen in 350's story. [S · words · sports]

### Now: small and ready · Make a game on the game you're watching (2026-11-29; a human walkthrough design session)

*310, how it's known:* the older Home's On now plate is gone (release 5.21): Home is Channels, a show or a league at a time.

**310. The hub's On now plate offers another game's move (noticed in 305's walk).** With Eagles at Jets on and a Pick'em on Cowboys
at Eagles due Wednesday, the hub's plate reads "On now · Eagles at Jets" over "Sheet · Fill in your sheet · Locks Wed": the due move
is the next game's, under the game on now. The plate should say whose move it is (the Pick'em on Cowboys at Eagles), or keep to the
game on. The sports world (`walkthrough.js --world=sports --only=names-lists`, the hub step) shows it. [S · sports]

### Now: small and ready · Fix the stale and flaky checks

*526, how it's known:* check-flashes.js goes by today's posters (`[data-tile]`) and leaves Home's "Loading your couch…" out. Read, not run.

**526. Two of check-flashes.js's hub journeys are stale** (2026-12-18): hub-show's link (`[data-flip] a`, `[data-poster]`) isn't on
Home any more (a 30 s timeout), and load-hub flags "Loading your couch…" going (a wait's own words: mark it `data-wait`, as Tonight's
bar is, or the check's list). For whoever owns Home after the cards lane's work. [S · checks]

*539, how it's known:* check-new-couches.js no longer opens a couches fold. Read, not run; what else stops it is 986.

**539. check-new-couches.js stops at Home's couches fold** (the tonight lane, 2026-12-18, left alone): line 422's
`openFold("couches")` waits for `[data-fold="couches"]`, gone from Home since its redesigns, and "and Undo opens it again (ask)" fails
before it; so it never reaches kat's catch-up sheet (check-reveal-asks.js covers that sheet's ask now). For whoever owns Home. [S · checks]

*414, how it's known:* looked at on December 31, in the code. The chained step still loads `?page=make&then=start`, on purpose: in a tab of its own, and it waits for the wall (`[data-wall]`); `make-game.tsx` still reads `then=start`. 747's run passed it whole on December 25. Read, not run again.

**414. check-start-a-game.js is stale: mended, and passes whole since 2026-12-25** (747). Look once whether its "Make it a game, chained" step still loads `?page=make&then=start` by URL (a pushed page doesn't render from its URL alone), then close this. *(Its build, word for word: the archive.)* [XS · checks]

*402, how it's known:* 747's run passed both checks whole on December 25, and the chained step was looked at (414, below). Read, not run again.

**402. Five steps stale on master (2026-12-05): the two checks it names pass whole since 2026-12-25** (747). Close it with 414 once the chained step is looked at. *(Its build, word for word: the archive.)* [XS · checks]

*252, how it's known:* the steps it names are out of both checks: the gallery's length step (8f8724f95) and check-new-hub.js's "On now is real" (1065d378d). What's still stale in check-sports-couch.js is 307 and 297.

**252. Three steps that fail on master too (found 2026-11-22 in the sports-couch lane, run on master 5cff5288's own code).**
check-sports-couch.js's browser half stops at "Start a game…" from a team's sheet (`[data-gallery=gallery]` never shows in 30 s,
check-sports-couch.js after "Show the score lets that game's score out"), so the steps after it don't run. check-new-hub.js fails
"On now is real: riley is watching ZT Survivor, Episode 4" and then a 30 s `locator.textContent` timeout. Find what moved and fix
the checks (or the screens). **The first step moved in B2** (sports-couch lane, not merged): the check now starts a game from the
team's page (Start a game on › The next game) and reaches the gallery; it stops at the next stale step, `[data-gallery-option=length-rest]`
(no "rest of the season" length on a one-game start). [S · checks]

*491, how it's known:* both are retired or mended: check-new-hub.js no longer has either step (1065d378d), and check-waivers-ui.js was taken out (4fda260b7).

**491. Two more checks fail on master too** (found 2026-12-18 with PLAN-settle-once step 2b). check-new-hub.js: "On now is real: riley is
watching ZT Survivor, Episode 4 (no Preview)", then a wait for a poster's `[data-best]` (line 454) that times out. check-waivers-ui.js
stops at its first step, the classic wizard's "Competitive" radio, which today's Start a game doesn't have. Bring each up to today's
screens, or retire the one the new design replaced. [S · checks]

### Now: small and ready · Small UI fixes (one Impeccable polish pass)

*389, how it's known:* the line is gone from src with the sheet that said it (537b52e65, December 25). What a sport's game for one does about waiting is 941.

**389. A sport's game played alone says "at your own pace · moves lock as you each watch" over picks that lock at kickoff.** The
Confidence tile's sheet (story-slate-midweek.js, "confidence"), just you on the couch, recommends own pace (lockOf: runs.alone),
so its bottom line says moves lock as you each watch, under "The rest of Week 9 · 14 games" where the games already begun are
refused at either pace (check-slate-midweek.js). Say what own pace means for a game whose picks lock game by game, or don't offer
it there. Through impeccable (clarify). Noticed by 383, 2026-12-04. [S · UI · sports]

*20, how it's known:* the Members page (`backstage/members.tsx`) is gone.

**20. Backstage › Members names two games of a kind alike.** When two games share a `gameName`, use each game's own `name` in
members.tsx's `roleLine`, its game list and the Computer players heads, as games.tsx's `twin` does. [S · desk]

### Next: worth doing, about a session each · Start a game

*428, how it's known:* a note with nothing of its own left. The three gaps stay by design, and 326, 431 and 432 are items of their own.

**428. Creating a game: say it, pick it, or make your own: built and live** ([PLAN-create-a-game.md](PLAN-create-a-game.md), B0 to B6), then drawn again as a wall of covers (5.23). create-coverage.js's gaps when B0 ended: three stay (a pick game from a draft's base and the show's calls as an answer, by design; a late-opening call is 326), with 431 and 432 open. *(Its build, word for word: the archive.)* [note]

*435, how it's known:* the sheet it's about is gone: Start a game was built again as a wall of covers (537b52e65, December 25, live since 5.23), with no lit chips and no "say it" example line.

**435. Start a game's sheet: what B1's last look left (2026-12-07).** Built in B1 (story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem);
listed, not chased (DESIGN-PROCESS.md's one confirming look): after Back, the lit chip can sit half off its row (Questions: scroll it
into view on open); a long moment label makes a clumsy say-it example (Below Deck 13: Over/under on "was named in a guest complaint"
this season: word it from the moment's short name, or pick a shorter counted moment). The user's two calls are settled (the plan's decisions 29 and
30: ready-made under Saved; the ▾ kept on a square's values). Size S.

*438, how it's known:* the levels, the pictures' sheet and its Done are gone (537b52e65, December 25), and so is check-draft-control.js (8aae0e1d5). The engine's half is 439, still open.

**438. Start a game's pictures and limits: what B3's last look left** (2026-12-07; both its choices decided and built; the engine work is 439). Start a game has been redrawn since (5.23), so look first. **Listed, not chased:** the sheet's sticky header cuts content with no edge; a stepper low on a level can change a picture above the view; the show's moments with − and + aren't on the Scoring level; keepers are silhouettes; on a merged season One from each has one tribe to ring, and a shake-up marks only a stage whose start is known; a caption can repeat the summary; d-stages-minis isn't shot; Last one standing, Together and Most worth are dimmed on a fantasy league where the mock drew them playable. **Stale checks:** check-draft-control.js reads the old way words; `data-gallery-done` is gone. *(Its build, word for word: the archive.)* [S]

*437, how it's known:* its three calls were the user's and are settled; the setup it lists is gone from Start a game (537b52e65, December 25), and so are wizard-coverage.js and check-team-control.js (8aae0e1d5).

**437. Start a game's setup: B2's three choices and what its last look left (2026-12-07).** Built in B2 (story
https://claude.ai/artifact/NBAAdU6nBvCgmtSF2bmo6h; PLAN-create-a-game.md's B2 line). **The user's three calls** (both checks flagged
them): (1) a question's sentence and its rows both shown: **kept** (the user, 2026-12-07, "1 A"); (2) Asked in the question's group:
**kept** ("2A"); (3) dashed edges: **kept as the mock draws them** (the user dislikes dashed styling in general, but: "Let's just go
with the original mock up. I can always change it"; the plan's decision 33). **Listed, not chased** (DESIGN-PROCESS.md's one confirming look; B3 fixed the
summary's repeated line, your own over/under's "…last?, over or under", Scoring's three-line tag, a ticket listed as "A question" and the
toast over Done): More ways and More kinds keep the mock's centred grey (both checks read it as disabled). **For B6's walks:** older dev checks (wizard-coverage.js,
walkthrough.js, check-start-a-game.js, check-team-control.js and others) tap rows that now sit under More rules (the new rows still
carry `data-gallery-row`). Size S.

*436, how it's known:* the sheet, its step lines and its levels are gone (537b52e65, December 25), so there's nothing of B1's left to go back to.

**436. Revisit B1's stand-ins once the create-a-game plan is done (the user, 2026-12-07: "make sure we take note of these to revisit
after the plan is done").** B1 left four things to later steps (story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem, "Left for
later steps"). After B6, check each was really closed by its step, on the built screens at 390, and close or reopen it here:
- **Your own's own screen (B2).** B1's Your own square only put you in say it ("Your question, in your words") for our AI; B2 drew
  a-own (the question, answered with, who settles it said before Start): built, the square opens it on a show's and a league's sheet
  (2026-12-07; the watch along's is B4's). Check the square opens that screen on every door.
- **The step lines after the sheet (B2).** Set it up and Describe said "Step 2 of 3" / "Step 1 of 3" and went back to "All games";
  B2 heads every level by its game and where it runs, Back to Start a game (2026-12-07). Check every level's header and Back label
  match the sheet's.
- **A sport's matchup door (B5).** A league's sheet opens from its Games tab's "Every kind of game ›", so a second "Every kind of game"
  sits one tap in, and there's no This game chip (a league has no single matchup). B5's one Start a game on a matchup, with its
  Cowboys-at-Eagles row, should give This game its place. Check the league's and the matchup's doors both open the sheet once.
- **Make it with our AI on.** B1's frames had the AI off ("Our AI is away"); re-shoot say it → Make it → the game from your words with
  the bot running (story-create-sheet.js a13-make), and check the wait keeps the screen awake.
Also BACKLOG 435 (B1's last look and its two calls for the user). Size S.

*419, how it's known:* fixed: where a season has no such moment the question is asked in the words of the one that settles it (`openMoment`, src/lib/game/start-gallery/index.js). Read, not looked at on a screen.

**419. Who does it most asks one moment and scores another (the user's call: it changes Survivor's game too).** Its card asks
"Who cries the most?" while scoring a different moment. Found by BACKLOG 404's work.

*409, how it's known:* the team control and draft-control.tsx are gone (537b52e65, December 25): a game's team is set on the page of the one you tap.

**409. Your team's other changes, under the team control (the picking family's round, PLAN-describe-anything D4b).** Found
2026-12-05 by the team control's round (docs/design-round/team-control-check.md). On the setup screen's Your team, under the new
control:
- How the draft runs: done by D4b round 2 (draft-control.tsx, under the team control).
- A dashed square's why is the engine's words ("A salary cap's prices are each castaway's points so far by the game's rules: a
  draft scored by moments (scored by place, ..."). It's held to three lines since 2026-12-05, with the full text on a tap.
- Sharing in two places: done by round 2 (Make it shared and "Everyone picks their own" are one act in one set of words).
- Left: the dashed square's why above, and the row's other toggles' design.

*411, how it's known:* the team control is gone (537b52e65, December 25), and its check (8aae0e1d5).

**411. The team control's situations not rendered yet.**
- Late in a season with few still in (the limit leads the line).
- A team past eight, or a lit group past five.
- Describe's team question on a draft nobody shares (words that make an Outlast).

The fixture's season has 13 still in for 4 of you. A pool option on new-fixture.js, or the bench's worlds, would give the rest to
`scripts/dev-test/check-team-control.js`.

### Next: worth doing, about a session each · Games and Start a game's first card: what's left (2026-12-23, branch `games-page`; 710 to 722)

*710, how it's known:* the note on the phone, `plainStart` and flags.ts are gone, and no check sets `gys_start` any more.

- **710** Older checks of Start a game walk the gallery by a note on the phone (`gys_start=gallery`, set by `scripts/dev-test/browser.js` unless `front: true` or START_FRONT=1). Port the ones worth
  keeping to the first card, then drop the note and flags.ts `plainStart`.

*711, how it's known:* the dial and `sport-range.tsx` are gone (537b52e65, December 25): a league's Start a game is the wall too.

- **711** A sport's Start a game has its first card since the dial (start-range/sport-range.tsx, 2026-12-23): no replays on it still (a week of games would need its own what-if), and its made moment is the toast; Send it is on its game's page.

*714, how it's known:* `distinctFaces` is gone. Faces are made by each person and kept with their account since 5.22.

- **714** A friend's animal differs between two phones for a day: each phone deals one animal each among its own couches' people (faces.ts distinctFaces), so somebody in one couch sees another set. Seen on the arrivals
  line; the way out is to keep the animal on the account once it's been dealt.

*717, how it's known:* the moods are gone: nothing in `src/new/play` has them since the Games page was drawn again (5.23).

- **717** The moods are the last thing on Games. A cold reader wanted them first; they're below so the page opens on a game playing. Look at how often they're tapped before moving them.

*780, how it's known:* the dial and its card are gone (537b52e65, December 25). A kind with a budget opens on its own page now.

- **780** A kind on the dial with a budget or bids (Salary cap, Auction draft, Buy and sell) has no first pick on its card: Start it, then the picks on its page. Give the card a budget that counts down as faces are tapped.

*782, how it's known:* the dial is gone (537b52e65, December 25), and with it the older setup it opened.

- **782** A sport's kinds that need a team's games (a draft, squares, a bank) open their older setup from the dial ("Set it up"), where a show's are set on it.

### Next: worth doing, about a session each · One Scoring page (the round of 2026-12-23, branch scoring-round: 830 to 836)

*832, how it's known:* built with the Scoring page, live since 5.13: migration 0509 (`point_sets`), `src/lib/server/point-sets.ts`, `/api/point-sets/[id]`, and offered in Start a game (`start-board.ts`, `manage/board/worth.tsx`). One part isn't: a saved set doesn't carry its own moments. That's with 831 now.

**832. Points saved with a name.** A new table of the couch's: its maker, its show, what it was made from, its numbers and its own moments. A game keeps a copy of the numbers. Needs a migration, and the route for picking one in Start a game. With 831. [M · engine + create]

*833, how it's known:* built with the Scoring page: an opened moment shows who's done it, by episode, held to where you've watched (`ScoringMoment.did`, `scoring-page.tsx`). The line "Yours have done it 9 times" is only in the drawing's lab; that's with 831 now.

**833. Who's done a moment, by episode.** The accepted results hold it; nothing reads it by moment, held to where somebody has watched. The opened moment, and "Yours have done it 9 times". With 831. [M · show]

---

## Build logs of items still open

### From 843, still open (Now: small and ready)

- **843. (Yes, "especially 4 for consistency and predictability"; **built 2026-12-23 on `one-face`**, live once the user has looked at it: https://claude.ai/artifact/LGLHgc6xC9XBLRPELEdJ22; the five shows drawn: https://claude.ai/artifact/Vj4oCnfpTR6iQEQ7hUaChq; the first: https://claude.ai/artifact/HPkW364WLvwMoh4MaZyQJX, [one-face.md](design-round/one-face.md).) A face opens the same card everywhere,** opened on what was tapped; an athlete's too, with their position's line. Takes PERSONA-PASS 15 and 21. [L · redesign]
  - **Left over from it:** (a) The Amazing Race 39 is on the site as 26 people where its rulebook has 13 teams of two (`cast.unit: "pairs"`): each a row like "Erin & Javi" with both in `bio.two`, and the card, the wall and every list show the two of them. [S · the library's import]
  - (b) A race keeps who came first and last each leg, not everybody's place. With the whole order kept (`decides: "fullOrder"`), the card counts "Place each leg" (`castCard`'s `places`, drawn and tested, nothing gives it yet). [M · results]
  - (c) An athlete's Every game doesn't open the game, as his old log did on a show's season; and two athletes can't be compared. [S each]
  - (d) Not met yet: a jury, a way back won, a season of partners.

### From 700, still open (Now: small and ready)

- **700. The yellow button for somebody who hasn't watched yet: built** (2026-12-23, branch `persona-pass`, not released; [design-round/partway-spec.md](design-round/partway-spec.md)). Watch Episode 8 leads, or the move due before it, and "I've seen it" is beside it, smaller, on Tonight, the line
  under the bar, every show game's page, an episode's page, Your moves, Waivers, the watch along's start and end, a reveal's end and Home. **Left:** "I've seen up to…" at your own pace (each episode has its own move, and the write takes one at a time); a sport's held week looked at on a real one (its button is never yellow now, by
  the rule, not by eye); the numbers beside a choice are 707's. [S]

### From 701, still open (Now: small and ready)

- **701. The reveal's "Your night": built** (same branch; [design-round/your-night-spec.md](design-round/your-night-spec.md)). After the recap, a line a game led by one sentence, places turning over, a tap to that game's slide; the last of several in a row ends on the run's. With it: an empty bingo board isn't a tap in the way, a slide
  longer than the phone says less so your row stays, "+33 for calling AJ and Alex" for "Your 1st went home", and a finale's game is told by its winner slide alone unless its own has something to say. **Left:** a sport's week keeps its own order. [S]

### From 703, still open (Now: small and ready)

- **703. A sport's game on one matchup, its page: built** (2026-12-23, branch `matchup-page`, not released; [design-round/one-matchup-spec.md](design-round/one-matchup-spec.md), story https://claude.ai/artifact/CDKy4F9xo3Bbka7v5xLHFR). One page
  for every kind (`src/new/sports/one-matchup.tsx`): the two teams on top, and the buttons where it asks who wins; answers saved on their tap; everyone's picks, how each bet stands while it's on, what settled it after; Help me choose
  with how your couch has done. **Left:** 755 to 757, and "Pick a few"'s own rule (680, 1).

### From 705, still open (Now: small and ready)

- **705. Placing bets, and replacing somebody: built** (same branch; [design-round/place-a-bet-spec.md](design-round/place-a-bet-spec.md)). One question at a time, the amount beside the choice, "Place this bet"; "Jelly went home. Pick someone
  new" and the free people under it, each with a number and why. **Left:** 758 and 759.

### From 740, still open (Now: small and ready)

**740. Release 5's proof: what it noticed and left** (2026-12-23):
- ~~The Schedule says "Final · not seen" on a held game~~ **done** (2026-12-23), and eight more like it: one rule now (lib/sports/hide.ts `isOn`, `isOver`: a held game is on, and over, by the clock alone) for the
  order of a day's games, the yellow Watch along, a team's page (which gave its record and "Season over" to somebody behind on their own clock), its rows ("Played"), Start a game's On now & soon, a followed team's next
  game, the search's cards, Your picks' "2 hidden" and its rows, a week you're not in, "Playing alone" (which said Live and Final to anyone), and Make a game, which asks before it says how far along a held game is.
- ~~A week's page says "No picks yet" under games long finished~~ **done** (2026-12-23): "Nobody picked" once it's begun (sports/slate.tsx).
- ~~Last week's scores stay held on some screens after football's week has turned~~ **done** (2026-12-23): ten screens asked whether a game is held without saying its league, so it never aged out. hide.ts `GameMoment` now
  has to be told.
- **The older start** (start-game.ts) takes your place back on a finished season too, and only the new one's Undo is mended (start-spec.ts `placeBack`). [S, if anything still uses it]
- **`first-evening-walk.js` never ends after a failure,** and the next one waits behind it for good. [XS, test bank]

### From 747, still open (Now: small and ready)

**747. A few checks still ask for what's gone** (2026-12-23; most mended 2026-12-24 on branch `lean`, the rest 2026-12-25 on `quiet-small`: below). **Mended:** check-new-shell.js (its last edits not run yet), check-make-game.js (it goes in by the matchup's own door; passes), check-auction-sport.js (it
tapped twice in half a second, which counts as one tap; passes), check-sports-finals.js's Inbox line (not run yet), and check-small-print.js on master. **Left, failing alike on 5.9:** check-flashes.js's `hub-show` (a poster on a couch's Home) and the loading words it counts as a flash on Home and
Settings; check-every-screen.js's `welcome`, `welcome-guide-end`, `games-your-moves`, `reveal-sam` and `toast-quiet`. **The ones nobody was sure of** (2026-12-25, on packages of 5.19 and `quiet-small`, the routes beside them): **right in the app, and the check too:** check-seen-already.js, check-sport-live.js (its way in and Reddit's), check-midgame-people.js (11 calls of 11), check-one-matchup.js: they pass as they are; it was the PC.
**The check was behind the app, mended, passes:** check-call-prompts.js (the 409 was right: that phone had been told how it went), check-new-shell.js, check-new-watch-along.js (whole, three at once and on your own too), check-start-a-game.js (whole).
**The check was behind, mended in part:** check-new-notify.js passes to its last part, where the ask on an iPhone doesn't come; on its own (the same pick saved on the same phone) it does, so it's something the check leaves behind. check-describe-wait.js: dropping the connection never catches the ask,
and See it isn't tapped in time; check-start-a-game.js has See it working. **The app was wrong, three times:** two in 970, and the tour's Start a game step, whose light was on Home's foot, gone with its redesign (now the Games button). **Every button, 5.12 against 5.19 (check-doors-open.js):** each difference is a later release's redesign; no door is gone.
Three checks had a word break written as a backspace, so what they looked for never matched (back-season-walk.js, e2e-play.js, game-types-shots.js). **Still to run:** check-hub-sport.js on hub-i-world.js (it needs a dev server). Since: check-double-taps.js mended and passes (2026-12-24, on 5.16's package).
**The hourly job goes red once a day, at 4:14 AM:** its sweep of the old live-preview server (reminders-waivers.yml) gets a 402, Vercel being paused. Everything before it has run. Take the step out, or let it fail quietly. [XS]

### From 622, still open (Now: small and ready)

**622. Lane 7: the open cells of the 14 kept tiles** (the redesign lane, sessions 49 on, 2026-12-21; the user, 12:35 AM: keep
designing the game types and modifiers out overnight; the list is docs/design-round/l7-open-cells.md, `node scripts/game-types-grid.js
open` rewrites it from the catalog). 543 open at the lane's start (348 missing, 186 partly after part 1: 534; after part 2: 512; after part 3: 500; after part 4: 465; after part 5: 433; after part 6: 397; after part 7 (2): 388; after part 8: 381; after part 9: 368; after part 10: 352; after part 11: 347; after part 12: 316; after part 13: 221; with lane 8's parts 1 and 2: 188; after part 14: 168; after part 15: 147; with lane 8's parts 3 and 4: 59; after part 16: 0; the cells outside the list, 94 to 50 after part 17). From part 13 the grid is split with lane 8 (the main session,
2026-12-21): this lane has the bell and push, Home's plate and strip, and the Games row; lane 8 (C:\\Users\\conor\\rfl-release, branch
grid-8) has the reveal's slide, the watch along and the game page.
- **Part 21 done (session 71): a sport's auction, its engine by position and its sheet, on in Start a game for the NFL, NBA, MLB and NHL; a full-width button that grows with its words** (decisions.md "Lane 7, part
  21"; no cell of the grid moves). That was the last of part 18's order: what's left of this lane is small, below and under each part. Left from it:
  - Hockey's auction was proved by the engine's tests only: ESPN gave no leaders for the NHL that night, so nobody has looked at its sheet with numbers. `draft-rooms-shots.js --only=bids --league=hockey/nhl`. [XS]
  - A category or roto league's auction has no prices of its own: castValues scores by points, and there are none, so every price is an even share and computer players bid flat. [S · cast-values.ts, the sports lane's]
  - Soccer's tile stays held until its sheet has been looked at (eleven places, one of them any outfielder). [S]
  - A player's card says "On nobody's team · 0" in the game before it has started, on every sport's draft. [XS · cast-sheet.tsx]
  - At 320 px a long name is cut in the players' list (every list of players: pick-list.tsx PlayerRow). [XS]
  - Keepers with a sport's auction: the engine counts them; the sheet doesn't show their places as taken. Nothing offers the two together. [S]
  - With no numbers, Fill it for me bids the same on a kicker as on a running back. [XS]
- **Part 20 done (session 70): twelve people on Tonight, the couch's chat, a planned night and the draft rooms, one colour a game, a guillotine's cut by what the engine cuts by, and a season call's count kept till it
  locks** (decisions.md "Lane 7, part 20"; no cell of the grid moves).
  Left from this part:
  - The market's slide says "Team up $15 from $100" and never what moved it (carried from part 19). [S]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line (carried from part 19). [S]
  - Your profile, Backstage's lists and a game's invite still mark a game by its kind's colour, not its own. [XS · game-mark.ts knows only the show that's open]
  - The order in Draft settings is faces with no names; the page behind it has both. [XS]
  - (Done, part 21.) A large phone text (200%) still cuts what a full-width button says. One given its own height (`h-12`) still does. [XS]
  - Who's seen what says "Watching Episode 6 now" for anyone whose watch along is open, before it airs too; Tonight waits for it to be out. The fixture put them there; a real one can be early by minutes. [XS]
  - A cut after a night nobody went home, set to skip it: the next one is still said for its own window. The engine agrees. Not shot. [XS]
  - Not shot: twelve on a couch where several watch together (one clock for all of them); more than twelve.
- **Part 19 done (session 69): the twist as a move, timed drafts, level places, one person in a game, and light, 320 px and 200% text on the cards and the page** (decisions.md "Lane 7, part 19"; no cell of the
  grid moves). Next, in the order's numbers below: 4 (twelve on Tonight, the chat, the people sheet, the draft rooms), then 5 (the sports auction).
  Left from this part:
  - **How you'd have done last season, alone:** "25 points" has nothing outside your own season to stand beside. A finished game of the same kind by the same person is the comparison; it needs a read that finds it
    (the hub's: the speed lane's files). [M]
  - Alone, a pool's My season shows its run as squares, not who you picked under each; the picks are on Picks. [S]
  - Alone, "My answers" and "Answers", "My bets" and "Bets" read as one thing twice (the cold read). "Past answers" is a rename of a tab four people use too: one rule for both. [S]
  - Alone, a finished row on Home whose game holds no yardstick says "Final" (best ball, questions, bingo): the hub's read has no nights to say the best of. [S · the speed lane's files]
  - The market's slide says "Team up $15 from $100" and never what moved it. [S]
  - (Done, part 20.) A game's colour square differs between the reveal's slides and the watch along, and between two reveals. [S · one colour a game]
  - "Who wins immunity? It didn't happen" on a night a tribe won it: nobody won it alone. [XS · the question's words]
  - "Start Jelly, bench Eric" under a set lineup doesn't say it's advice. [XS]
  - A draw or an auction's people hear when it's done, but a draw's set time is told only by its deal. [XS]
  - Scores' plays in the watch along's "Also started" still count someone cut before the night (from the code: no frame). [XS]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line. [S · with "The other games on Matchup" below]
- **Part 18 done (session 68): one truth for a game's end, and twelve people in a game** (decisions.md "Lane 7, part 18"; no cell of the grid moves). The order after it is the
  main session's (2026-12-22, 10:16 AM), each its own part or half of one:
  1. (Done, part 19.) **Three that are how a game works:** the top scorer's twist as a due move (action-items.js has none: the strip, Home, the Games row, the bell, the reminder; who chooses is twists.ts's
     chooserAt over the final results, the choice in twist_choices, so the item needs the server's read, as an auction's sheet did); a draft that opens by its set time tells its people
     (push-events.ts notifyDraftOpen is called only by whoever presses Start: draft.ts; draftTimeCame has no moment of its own, so the hourly job or the first read has to say it once: its key
     `dopen:<league>`); two level on points share the place, or say in three words what split them, on every view. [M each]
  2. (Done, part 19.) **Alone:** one person, no computer players, every way to win. Shaped once, as twelve was. [L]
  3. (Done, part 19.) **Light mode on the cards and the game page, then 320 px and 200% text on the same.** Fix what breaks, don't redraw. [M]
  4. (Done, part 20.) **Twelve on Tonight, the watch along's chat and its people sheet, and the draft rooms.** The auction's and the blind draft's row of who's in is twelve faces with names in 358 px. [M]
  5. (Done, part 21.) **The sports auction,** a part of its own. Its engine: SlotLogic.draftKeeps already picks for a legal team; AuctionLogic.outcome's fill, bot-logic.js auctionBids and a winning
     bid that would leave a position empty should use it, best first by `castValues` (stamped on every write: db.ts), a show's fill untouched. Its sheet: l7-p18-sheet-intent.md and
     l7-p18-sheet-pfd.md (Players and Your team, the need in the position's filter, a first price from the season's points at the game's table, ten beats at the opening); Impeccable
     shape is next. [L]
  Left from this part:
  - "Every pick" cuts "SHARONDA" on a night of two picks (game-page-parts.tsx tile labels), at any size. [XS]
  - Bingo's Cards says "No line" over a full grey line (two of you have to say it happened), and doesn't say who's missing because they're behind. [S]
  - The season grid of couch teams goes team by team with no heading between them. [XS]
  - The other games on Matchup say each record in words over three lines ("2 wins, 2 losses, 2 ties"). [XS]
  - A pool's end card shows lives (1, 1, 1, 1) where points split them; the line says so, the faces don't. [XS]
  - "Compare tonight with" on the door offers the seats beside you only; with twelve there's no way to the leader. [S]
  - Bingo's and Weekly Calls' ends wait by watching; Weekly Calls is settled by what the couch says too, and isn't waited for. Not decided. [XS]
- **Part 17 done (session 67): who's just above by their place, a captain, double points, bingo and trivia** (decisions.md "Lane 7, part 17"; 94 open cells to 50, all
  sport: categories 22, a bracket 13, a slate 9, squares 6, lane 6's). Left from it:
  - (Done, part 21.) **The sports auction (part 18).** Its engine first: AuctionLogic.outcome's fill draws the places nobody bid for at random, so a team of 15 can end with no quarterback; it should fill the
    lineup's slots first, best first. Then the sheet. The room already draws DraftList (search, positions, best first by the season's numbers); Sleeper projects a week, not a season, so a
    price to start from has no source yet: say nothing, or work it from last season's points at the game's table. [M engine + L screens]
  - (Done, part 18.) **A bingo game's end says two things:** Home and the Games row wait for the last of you ("You lead · Sam still has to watch"), the game page, the Games tab's card and the reveal say "You
    won". GameView.waitingOn does this for a game at its own pace; bingo needs it from the couch's marks, as couch-hub.ts stillWatching reads them. [S to M · every end view]
  - A captain nobody picks stays nobody: a default (the best starter) would be a scoring change, the user's word first.
  - The top scorer's twist on the next episode isn't said on Home or the Games row (it's sealed till the lock; the page says who chooses). [XS]
  - A trivia round's "+1" beside "Trivia on Ep 5" can read as a point won; Ep 6's round and "Ep 5: +1 point" sit on one card. [XS]
  - The bell's long rows about bingo lines, one a person a night, bury the rest: group them by episode. [S]
  - Not shot: 200% text, 320 px, nine people or more, a game at its own pace with a captain to pick, six or more starters to pick a captain from, a sport's lineup with a captain.
- **Part 16 done (session 66): the Games tab's card, closed and opened as one list** (decisions.md "Lane 7, part 16"; 59 open to 0, 58 by a frame and 1 marked as not
  applying). **The list of the fourteen tiles is empty.** It never listed what no tile has on by default, so 94 cells of the whole grid are still open: a captain (13) and
  double points (13), which any lineup game on a show can turn on, on every view but the page and the Games tab's card; bingo (12: it lives in the watch along) and trivia
  (6); and the sports modules (categories 22, a bracket 13, a slate 9, squares 6). Left from it:
  - The gap to the next place up reads as the gap to the leader ("3 behind Riley", Jordan leading): the card names the leader too; Home, the Games row, the page's plate and the
    watch along don't. One rule for all of them. [S · every view]
  - "Finale next · " begins every card on the finale's eve. The section could say it once, as Home's band does. [XS]
  - Games that owe a move aren't first in the list (24 games, 11 moves: the first view showed two that owe nothing; the strip above says what's due). [S · the order is
    games-shape.md's]
  - The strip for someone behind wraps before its dot ("2 to set / · Weekly Calls: …"). [XS · Tonight's]
  - A game's page still says the couch teams' tie as a win where the teams finish level; the card says "Tied 1st · The teams finished level on 102.75" (from the code: no frame). [XS]
  - Not shot: nine people or more on a card, 200% text, 320 px, motion, a solo player, a card in light mode.
  - scripts/dev-test/walks/glance-app.js and check-season-said.js read the opened card's new words; neither was run (they need glance-world.js's world).
- **The merge of release 2 and lane 8, part 4 (2026-12-22): noticed and left** (none came from the merge):
  - (The couch's game that ranked and the team that "finished tied 3rd" on the Games tab's card: done, part 16.)
  - Someone who only watches reads "Riley and Sam tied · 110.07 points" on the end card of couch teams, over "Won by 11.7 points" (reveal-slides.tsx podiumsOf
    names a team only for someone in the game). [XS]
  - A watcher's game page asks for the twist and the roles and is refused both (two 403s: game-page.tsx, useLeagueTwist and useLeagueRoles). [XS]
  - The pool's run chart on a season of 20: "Ep 17" runs into "Ep 20" under the end slide. [XS]
  - One claim, two words: "Choose by Tue 8 PM" on Home (hub/sections.tsx) and "due Tue 8 PM" on the Games sheet (couch/start-game.tsx). [XS]
  - walks/glance-app.js looks for a goals game's old card on Scores (`[data-card-strip="played"]`); it's `[data-goals-night]` now. [XS]
- **Part 15 done (session 65): the auction, and Home's and the Games row's last cells** (decisions.md "Lane 7, part 15"; 168 open to 147, 8 by a frame and
  13 marked as not applying). Home's, the Games row's and the bell's columns are closed: this lane's three views are done. Left from it:
  - (Done, part 21.) **A sport's auction** isn't offered in Start a game (sports.json `held`; draft-control.tsx `bids`): its sheet needs a search and positions (SportPick), fifteen
    places, and prices to start from (projections). One already made opens the room with the sport's list, not reviewed.
  - (Done 2026-12-25, `own-pace-start`: BACKLOG 482.) An auction on a season that's aired settled the moment it opened, and its bids would say who's out.
  - "You win if Mike wins" on the finale's eve, on Home and the Games row.
  - A draft that opens by its set time rings nobody (only whoever runs it opening it does: push-events.ts notifyDraftOpen); the due move and the reminders cover it.
  - The top scorer's twist is a move only on the game's page (action-items.js has none), so whoever has to choose isn't told on Home, the strip or by a push.
  - The finished row's place beside the winner's name ("Riley won with 6 wins · 3rd") read as Riley's place to one reviewer; Home's second move sits under rows
    that only wait.
  - The other two draft rooms still mark a chosen face in yellow (WallTile `selected`) and say "waiting for 2 more" where the auction names both.
  - live-games.ts doesn't pass `wins` to endHowOf yet, so the watch along's end of a head to head says only who won (lane 8 has it, at the merge). Done at
    the merge with release 2 (2026-12-22), and in modules.ts glanceHow, which the Games tab's card and Tonight's finals line read.
- **Part 14 done (session 64): the bell's night for every kind of game** (decisions.md "Lane 7, part 14"; 188 open to 168, 20 by a frame). The bell's
  column is closed. Left from it:
  - A bounty on the finale's eve and a secret role once it's out have no frame.
  - "12 episodes survived" on the eve, "5 in a row" mid-season and "13 right in a row" at the end: one word for a run (the shared lead words: every
    view).
  - "33.5 points to go" and "44 points to the finish" in one game: the race's lead words shorten by length (leadWords).
  - The first finale row can still wrap ("Finale next · 30.5 points to the finish · Jordan needs 16.5").
  - "Waivers ran" is still what someone who hasn't revealed reads, in a sport.
  - Couch teams' margins keep two decimals at the end ("By 26.25 points").
  - The bench in a game that counts episodes ("starting Mike would've won you Ep 12") isn't worked out: points games only.
- **Lane 8, part 4 done (grid-8): the game page** (decisions.md "Lane 8, part 4"; 149 open to 100; the page's column is closed but for the
  auction's draft, lane 7's). Left from it:
  - The engine prices everyone at $0 once a market's season is over, the winner too (PriceLogic counts a finalist as gone): "What you held"
    is three $0s. A scoring change: the user's word first, then golden and blind.
  - Two people level on points are 3rd and 4th (One From Each 44 and 44, Weeks Won 4 and 4) and nothing says what split them.
  - Rows elsewhere (Tonight, Home, the bell, the watch along) should open the page on the episode they're about:
    `paths.gamePage(id, league, { ep })` is ready.
  - At the merge with redesign: keep its auction bidding room and AuctionDraftTab; add `...(r.record ? { wins: r.record.wins } : {})` to
    endHowOf's seats in live-games.ts; CARDS_FORMAT is 25 here, 24 there. Done (2026-12-22; CARDS_FORMAT 27 there).
  - "Waivers open" and "add/drop" on My team are not a new player's words. (A sport's; a show has neither.)
  - At 320 px the tabs cut "Castaways" and Sure Thing's grid cells touch. Scores cuts "SHARO..." at 390.
  - Weeks Won's grid says again what the strip of winners says; the bank grid's key reads "+4 Top that episode" where every number is a bank.
  - Not shot: 200% text, a solo player, nine people or more, a bounty that paid.
- **Lane 8, part 3 done (grid-8): the watch along's row and door** (decisions.md "Lane 8, part 3"; 283 open to 244, both columns closed). Left
  from it:
  - At the merge with lane 7's words: pass `cutOut` to firstNightWords in live-games.ts; the chip and the ladder then agree on ties; a shared
    place's "with Sam" on Pool Party's line becomes theirs. Done (part 4 passes it; the words came with the merge).
  - "You and Riley and Sam tied for 1st" (modules.ts lifeWords) should be "You, Riley and Sam"; a tie at the top says a green WON on the chip.
  - Couch Cup's finale draws 33 and 33 as 2nd and 3rd: the engine splits them on something the ladder never says.
  - The benches are still a row a person in every lineup door (the PFD check: fold them into one line).
  - Not shot: a bounty paid on the night (the season's real votes gave none a gain), 200% text, a solo player, nine people or more.
- **Part 13 done (session 63): Home with a real person's games** (decisions.md "Lane 7, part 13"; 316 open to 221, 60 by a frame and
  35 marked as not applying). Rows before the start, standings under a due move, a game that just ended, the season's end as rows,
  the hero's rule, and a seat out of the playoffs locked. Left from it:
  - The bell: a pool with two picks a night names only the first ("you lost a life / Jelly went home" about someone who stayed). Lane 8's
    slide-rows.ts poolPicks and leftWords name both: use them once grid-8 is merged (push-events.ts, the night row's pool branch).
  - "You win if Mike wins" on the finale's eve (BACKLOG 576).
  - The couch's win shows two of its faces.
  - The page and the watch along still say "Your winner: Mike"; Home and the Games row say "Your pick to win" (told to lane 8).
  - Confidence picks' night in the bell says "Alexis, your 1st"; lane 8's slide says "Your 1st went home" ("1st at what?"). Take it in
    sheetNightWords and delete lane 8's `ranked` lines in answers.ts revealAnswers.
  - Injured reserve: a seat out of the playoffs can still drop a player there (passed to the sports lane by the main session).
- **Lane 8, part 2 done (grid-8): the reveal's end slides** (decisions.md "Lane 8, part 2"): the winner large on their own colour, how it was
  won drawn under it. Left from it:
  - A market's week by week isn't on the game's read (only now and the episode before), so The Market shows totals.
  - Not shot: a winner with an uploaded photo, nine people or more, 200% text, a sport's season, a pool the whole couch lost.
  - Two level on lives at the end by a tie-break say only when the last of them went out.
- **Lane 8, part 1 done (grid-8): the reveal's game slide for every kind of game** (decisions.md "Lane 8, part 1"; 316 open to 283; the
  reveal's column closed). Left from it:
  - A whole team's faces carry no points (One From Each pays +6 and nothing says why), and The Market shows no team: a market's people
    and what each is worth tonight.
  - Head to head: three people level on record are 1st, 2nd and 3rd and nothing says what split them.
  - "Same lineup as Lineup League" shows faces only; whoever skipped ahead never saw the reasons (part 2's choice, kept).
  - Season calls: who else said each of the final three; nobody's standing before the finale.
  - The next cut is read against the episodes made so far, not the season's length (game-view.ts twistsOf's `last`), so a guillotine that
    cuts every four never says its next cut until the episode before it: every view, the engine's reader.
  - The Pool's bell row names only the first of two picks (push-events.ts; lane 7 told). The bell's ranking still says "Alexis, your 1st"
    where the slide says "Your 1st went home" (sheetNightWords: lane 7 told).
  - Motion, 200% text, a solo player and the slow filmstrip weren't shot.
- **Part 12 done (session 62): out of it, and over** (decisions.md "Lane 7, part 12"; 347 open to 316). Nobody who can't score any more is
  asked for a move (src/lib/game/seat-done.js), and the bell's end line says who won, how and your finish, in Home's words, for every kind
  of game. Left from it:
  - An end told late: a game that ended at an earlier episode and was never told is told at your next reveal (question games made before
    this part, once).
  - Tonight's final cards say a race and a knockout were won "by 3.5 points"; the bell and Games say "reached 50 first", "last one
    standing" (the Tonight build's card: it should take endHowOf).
  - The bell's sheet opens short while it loads, then grows; hold its height.
  - Waivers: a finished game keeps its tab, and the chosen tab can sit under the edge's fade; the blue dots on the tabs read as "do
    something" (the cold read).
  - Matchup doesn't name the semifinal on its own card ("Ep 12 · You and Alex").
  - A new screen's frame for "Missed the playoffs", a tie from outside and a couch loss: unit cases only.
- **Part 11 done (session 61): head to head's final and its end** (decisions.md "Lane 7, part 11"; 352 open to 347). A game is over only once
  its last night's results are in; a head to head's ladder says how far each seat went on every view; the watch along's cut names and marks
  are whole. Left from it:
  - The mark "Learned" (Survivor's rulebook short for "Learned of an idol or advantage") says nothing alone: the rulebook's own short name,
    the desk's to change.
  - "Final" is the last round, a finished game's tab and any settled week's stamp on Matchup (the Ep 12 semifinal is stamped FINAL).
  - The page's finale week says "Ep 13 · Next" while Ep 13 is playing at your clock ("Playing now").
  - The season grid's key never says what a dash is, and "Champ" replaces the winner's seed.
  - Matchup: both sides with the same starters could fold as the door does.
  - The row's first line sits tight under the chips on the watch along (every game's row; the held height).
  - A feed line of five people is cut before its verb ("Carter, Eric, Mike, Sharonda, Th…").
- **Part 1 done (session 49): the bell's night for the team games** (decisions.md "Lane 7, part 1"). Left from it:
  - The rows all weigh the same: two that hurt ("Rivals: you lost to Riley by 2 points", "Couch Cup: Carter went home") sit among
    "still 2nd" rows. Ordering the bell's new rows by how much happened, or folding the nights where nothing moved, is a layout
    change for the bell as a whole (the check's one choice; not taken).
  - A game in stages' own night (its slide is the overall's): not told yet; a stage's end is.
  - Knockouts' cut and Secret Traitors' roles have no frame (the witness night cut nobody); unit cases only.
  - Head to head's record names zeros in one row ("0 wins, 2 losses, 2 ties") and drops them in another ("2 wins, 2 ties"):
    glance.ts recordWords, every view.
  - The bell's before, final and end cells for the team games (the start, "Finale next", the end card's line): frames needed.
- **Part 2 done (session 50): the reveal's game slide for the team games** (decisions.md "Lane 7, part 2"; 534 open to 512). Left
  from it:
  - A game in stages' Overall slide has no night of its own (its parent isn't a team game to nightOf): no "+6 points", no news.
  - The Market (a whole team bought at auction) draws none of your team on its slide; Outlast's faces are the only whole-team look.
  - A player's scoring on the slide says what scored and what cost; the moments worth nothing aren't drawn (player-scoring: P).
  - A game that ended before the episode (a race won, Knockouts down to one) keeps its old slide ("Still 1st · 2 points ahead of
    Jordan" beside seats that are out); the bell says nothing for it.
  - The bench's pass and "Same lineup": a game whose lineup was shown on an earlier slide shows faces only, so its own bench pass
    (Guillotine's, Secret Roles') isn't said on its slide; the bell still says it.
  - A seat cut from Knockouts gets "You're out / Cut after Ep 4" in the bell at every reveal after; quieter would be once.
  - Bench-left, claims and cut-line at the final and the end, and stages, race at the final: no frame shows them yet.
- **Part 3 done (session 51): Home's plate and strip** (decisions.md "Lane 7, part 3"; 512 open to 500). Left from it:
  - Home's open cells that no frame reaches: the set plate names three games, so bench-left, cut-line's Knockouts, still-in, couch
    teams, a race, weeks won, worth (but its end), stages, the pools' extras, objectives, head to head, the question games' modules and
    group-slots/events/stakes/bank/payoff aren't witnessed on Home. Their glance words are the hub's (the Games row's), fixed in this
    part where they were wrong (head to head, worth, Knockouts' cut episode, co-op and couch teams at the end); their frames come with
    the Games row's part, or a world where one of them leads the plate.
  - The art isn't re-anchored when the plate grows: the show's name rides up onto the host's face (the check).
  - A row says more than a glance needs ("tied with 2 others" names nobody; "5 in a row" has no unit): the hub's fact, every view.
  - The hero rule: riley's final Home leads with ZT Traitors (the soonest airing; riley only follows it), so the finale plate never
    shows; riley's end Home stacks the champion plate over that near-empty plate. Should a show you play on lead one you only follow?
    The user's (Home's round decided the order).
  - "13 games start Ep 6" (every game waiting on one episode) has no frame: the before world's Together is already running.
- **Part 4 done (session 52): the watch along's chip, row and door for the team games** (decisions.md "Lane 7, part 4"; 500 open to
  465). Left from it:
  - The pools' and question games' chips, rows and doors (extras, fresh-picks, objectives, answers, live-calls, payoff, group-slots,
    events, stakes, bank, season-calls, co-op before and end): not reached; the next part.
  - Head to head's door: standings points beside the record (it ranks Jordan's 2–1–6 over Riley's 3–2–4 by ties; the check's
    product-owner choice, not taken); who's in the playoffs' final isn't drawn on the finale's ladder.
  - A cut seat says "Out", not when ("Out Ep 4": the place column is too narrow; the check asked for it).
  - A game in stages: the stage tonight is named on the row, but its lineup (the stage league's) isn't the row's faces and the door is
    the overall's points table.
  - The cast rail under the row still cuts long first names ("Sharo…": its own component).
  - Teams, co-op, weeks won and worth at the end: their games end with the finale, so the watch along never reads them over (no frame).
  - "tied with 2 others" names nobody (the hub's fact, every view; FACT_ROOM is Home's and the Games row's room).
  - Bench-left, point-why, ownership and player-scoring on the watch along: untouched.
- **Part 5 done (session 53): the watch along's chip, row and door for the pools and question games** (decisions.md "Lane 7, part 5";
  465 open to 433). Left from it:
  - Weekly goals (objectives) and head-to-head picks: no witness game in game-types-world.js, and their own pages are missing too;
    a part of their own (a world witness, then every view).
  - What changed this season (a bounty, a role) on the watch along: no read of tonight's change.
  - Long Game's chip says "Finale" mid-season (the check read it as the finale); a season-calls chip from your calls ("3 of 3 still
    in") wants the client's read or a server one.
  - A pool's others read "Not yet" after the lock: someone on their own pace may not have watched, and the client can't tell.
  - Head to head's end on the watch along: Rivals made short (`--short`) has no playoffs and its ladder disagreed with its row.
  - Co-op's first night (the before world's Together already runs), and a seat holding an extra that saves it tonight (the row's
    cell: P).
  - The extras in the door: every extra each seat holds (the check asked for Home's rule there too; the named choice kept the tally).
  - The cast rail's cut names ("Sharo…") and the "Early" tag's contrast (the check; out of this part).
- **Part 6 done (session 54): the Games sheet's row** (decisions.md "Lane 7, part 6"; 433 open to 397; the Games row 27 modules
  open to 18). Left from it:
  - Not in the hub's read, so their Games cells stay partly built: what wins you the finale ("You win if Jenna wins": finale-card),
    the season calls still alive (season-calls), extras held (extras), the bench (bench-left), this week's bounty or role (events),
    a question game's "4 of 6 right" (answers, live-calls at the final), a confidence game's stakes, a lineup's own G ("Start 3 ·
    locks", "All set · locks": lineup), best ball's "Your best 3 scored 14 points".
  - Weekly goals (objectives), head-to-head picks and an auction draft's budget ("$34 left") have no witness game.
  - Home's champion plate titles co-op "You and 3 more tied in Together" (riley, the archived world: Home's plate, not the row).
  - The draft fixture (draft-fixture.js) names its people in lower case ("Waiting for alex to start the draft"); the zt_nd world's are
    capitalized. Its frames read so; a fixture fix, not the row's.
  - A show whose games end at different episodes says "Ended Ep 6" only on the early ones; a band line for the Archive was the check's
    ask, not taken (the rows hold it).
- **The Tonight round ran (session 55, BACKLOG 626, then 623) and the user picked A; Tonight's card cells leave this list** (they move to the
  Games tab with the Tonight build). The list resumes: Home's hero rule (.session-loop/notes.md, 10:20 AM), then the game page's
  open cells, then the watch along's leftovers.
- **Part 7 (1) done (session 56): Home's hero names the week under way** (decisions.md "Lane 7, part 7 (1)"; schedule.ts onNow; a
  sport's week with a game in progress is on now, never the week after; tests/on-now.test.js). Left from it, for the sports lane at
  the merge:
  - Home's plate row for a sport held by the spoiler shield: "Season league · Starts Ep 1" three weeks in (the hub's standing reads a
    held season as before the start, and lifeWords says "Ep" on a sport).
  - The repro's scripts (sports-cats-live.js, sports-cats-world.js `--games=season`) come with the sports merge.
- **Part 7 (2) done (session 57): a finished lineup game's page** (decisions.md "Lane 7, part 7 (2)"; 397 open to 388; Your team under
  Final's ladder, the bench kept, Castaways on Everyone, waivers in the past tense). Left from it:
  - The castaway's sheet from a Your team row leads with their whole season (31.5) where the row says 22 for you: a "22 for you ·
    started 8 of 10" line, each episode tagged Started / On your bench / Not yours.
  - Castaways once over: "Season so far" says "Whole season"; a finalist's tag ("Finished 2nd", not the boot's "Ep 13").
  - Waivers once over (a sport's): "This season's moves" (broadcast caps) is louder than "Over · no more moves"; group the moves by episode.
  - Points-race (mid, final P): the scrub, an episode tapped on the race showing the standings then.
  - Folded options at archived: Knockouts' cut-line and still-in, an auction's budget (W5's kept board), stages, race, teams: not
    shot this part.
  - Rivals' grid: the "Playoffs" cut label sits in dashes above a seat that missed them.
  - The witness's W1 move log (the demo builder's "trade" entries) names Danny, whom alex's lineups never held: a fixture fix.
- **Part 8 done (session 58): a finished pool's page** (decisions.md "Lane 7, part 8"; 388 open to 381; the game page 25 modules open
  to 22; Your picks under Final's chart, each night's mark what it cost you, the extras with what they did; Castaways' "Whole season"
  done). Left from it:
  - The lives chart (PoolRuns) can't tell 2 lives from 1 by its fill (the cold read).
  - Pick Two's faces have no names, and a night's tap opens one pick (the critique).
  - Nothing on the page says a second pick going home costs a life (Rules does), nor what a lives pool's points are for beyond "the
    tie-break".
  - W7's winner row keeps "Lost a life Ep 13 · mulligan Ep 4" (the latest) beside Your picks' "Lost a life Ep 10 and Ep 13".
  - The castaway sheet's "22 for you" line (part 7 (2)'s leftover) not taken: the sheet is shared by every game; its own part.
  - Weekly goals (objectives, weeks-won) and head-to-head picks: still no witness game (their page cells stay M/P).
  - Pick Two's "doubled" is now the small line's style (done in part 9); its faces' names stay: a night's tap opening its two picks,
    each with a first name and its own points (the main session's note on 046-a6).
- **Part 9 done (session 59): a question game's season on its page** (decisions.md "Lane 7, part 9"; 381 open to 368; the game page
  22 modules open to 18; Your answers under the season grid on Standings and Final, the payoff rules' season, the boot order as slots;
  Your team's "Started 9 of 9"; game-types-world.js `--real`, Survivor 51 as it happened). Left from it:
  - Each night's cell doesn't say your answer ("Ep 4 · Lewis · right · +2"); a cell is a mark and the row opens "Each night on
    Answers" at the latest night only.
  - Someone who lost has no side-by-side with the winner by question (the cold read: the reason a loser opens the card).
  - Season picks (who wins, the final three) stay a paragraph under the boot order's card, not inside it.
  - Weekly Calls' rows have no number in the number column.
  - The real season never settles W8's "Who wins immunity?" (every night "didn't happen" in the witness): no frame shows the
    only-one-right line (unit cases only). Check the S51 rulebook's immunity moment against the witness's settle.
  - The Answers tab's finale says the finalists "went home" ("Mike and Jelly and Devin and Eric went home").
  - Long Game's season grid is thirteen columns of 0 (a once-asked game's grid; the grid is shared).
  - Named choices kept: rows by what they earned (not the game's question order); a solo player sees no card.
- **Part 10 done (session 60): a lineup game's night on the watch along** (decisions.md "Lane 7, part 10"; 366 open to 352; the
  watch along's chip and row 13 modules open to 11, its door 14 to 12). The row signs each starter and pins your bench; the door folds
  the starters both have, compares the pairs that differ with a reason, opens a pair to its moments by sign with who else started
  them, and lists everyone's bench (a game over: its season's). Left from it:
  - Bench-left at the finale (chip and door, final): the witness's finale benches nobody (every lineup is its last three), so no
    frame shows it; the design is mid-season's (P/M left).
  - The opened pair is taller than the door's window at 390 (the critique's P1): the batch hid the repeated reason and tightened the
    number column; stacking the two sides full width under the heads, or scrolling the pair's head under the sticky row, is left.
  - "Only you started Mike" doesn't say among whom (the cold read): "of the 5" or the game's name; not taken.
  - The bench table lists every seat; the critique asked for yours and the compared seat's first, then "Everyone's bench" (named
    choice kept: the catalog's E is everyone's bench).
  - The finale's kicker could say the stakes ("6 behind Jordan · Devin and Mike still to score": the critique).
  - A finale with nobody on a bench says nothing; one line ("Nobody's on a bench tonight") was asked.
  - Intent's "most from Ori, 9" (a face's season on the bench) needs seasonBench to sum by face; it says the episode that cost most.
  - Pre-existing on the door, untouched: the Card's 12 px corner and the hand-typed 10.5 px "Early" tag; a hard-coded #121018 at
    live-cards.tsx (the critique's detector); the cast rail's cut tags ("LEARNE…", "IMMUNI…") and names ("Sharo…").
[lane 7 · redesign, release 2]

### From 332, still open (Now: small and ready)

**332. Important: Score it says when the moment happened, and a new time picker for the episode.** (Score it's part designed
2026-12-04: [PLAN-watch-along-split.md](PLAN-watch-along-split.md) W4, the save's time with a slider in place. The episode's own
time picker, Set where you are, isn't designed yet.) The user, 2026-12-02
(Survivor 51 Ep 11): "we need an option within score it to say when a moment you are recording happened ... redoing the time
picker for the episode, the number entry isnt as easy as i thought it should be". Today every result is stamped with your clock
the moment you tap (src/new/show/watch-along.tsx scoreAct.add; the write's `at`, src/lib/server/live-results-write.ts). That's
wrong whenever you score late: you paused to look something up, you scored after the segment, or (since 10ab4acb) you're scoring
after research's results are in, where the whole point is to give later viewers *when* it happened (research has no timing). A
result at the wrong moment reaches everyone behind you at the wrong moment, spoiling it early or arriving late.
- **When it happened, in Score it:** each add defaults to now, with a quiet way to say "it happened at …" (back a minute, the
  segment's start, or a time), shown on the result's line and changeable after (agreeing with someone else's keeps the latest
  moment, as now). Calls' What happened? too (it scores through the same write). The server already takes any `at` up to what's
  aired; the 30 s delay for others (LATE_MS) runs from that moment.
- **The time picker (SetTimeSheet, watch-along.tsx):** a free text field with `inputMode="text"`, so a phone opens the letters
  keyboard and you have to find the colon ("23:10"). Redo it as one control both places use (Your clock, and Score it's "when"):
  a number pad with the colon put in for you, or minute and second wheels, or a scrubber along the episode with ±10 s; preset
  to the likely answer (the control set to it up front, not a menu of ways to choose: now, or the segment's start). Through impeccable, phone first at 390, with a
  walkthrough (mis-tap, Back) per HUMAN-WALKTHROUGH-DESIGN.md.
Checks: check-community-scoring.js (a result at a chosen earlier moment reaches a later viewer then), walkthrough.js. [M · watch
along · important]

### From 328, still open (Now: small and ready · Make a game on the episode you're watching: shows (2026-12-02; a human walkthrough design session))

**328. The engine step: a show call** (steps 1-4 built 2026-12-02 on branch `show-calls`: docs/PLAN-show-calls.md; left for step 6: computer players, over/unders,
the pool, the push and the morning notice; the research prompt's words wait on the user's look). A one-question game on a couch's episode made at the maker's episode moment, closing after
its span on each person's own clock; what it asks from the season's `entryShapes` (a segment's winner, who goes home, an amount's
over/under, a person's moment in a pool on the segments still to come) or the couch's own question; what's offered worked out in one place from the rulebook, the season's phase, the episode,
who's in, your point, moment reliability, twists and pace (the journey's "What decides what's offered"); decided the moment a
community result scores it, corrected by a later one or by accepted results with a notice; each call anchored to the occurrence it means (`{ moment, after, nth }`: "the next murder after
31:10", never the one that opened the episode), research asked about that occurrence in plain words and applied only when it names
it; an undecided call carried to the next episode as a one-episode game on a player's choice, offered only after research says that
occurrence wasn't shown and only where the rulebook lets the moment carry; the own question settled by its players (couch-answers' rule) and added
to research's asks; the night's tally; the push to those live or not yet started. The journey's "The engine step it needs".
[L · engine · shows]

### From 329, still open (Now: small and ready · Make a game on the episode you're watching: shows (2026-12-02; a human walkthrough design session))

**329. Make a game for shows: the screens** (live view, doors and before-you-start built 2026-12-02 on branch `show-calls`:
docs/PLAN-show-calls.md step 5; left: the chat line, the recap and reveal's Calls tonight, the push and morning notice, the episode page). Score it's Calls waiting shortcut and its count badge (Round 3); the card's "Score it when it happens, or it's filled in with
tomorrow's results" line; the three doors (the thumb row's game button, Tonight's
episode card row, the Games tab's For Ep 6 row in place of Start a one-episode game), the menu, the setups, the call card in the
feed, the room and the call page, Tonight's "N calls from the couch's night" for someone behind, the recap's Calls tonight; then
the journey's paths as walkthrough.js scenarios on the app (Back after Start included: it should leave the live view for Tonight).
docs/UI-REVIEW-MAP.md's screens. [L · UI · shows]

### From 414, still open (Now: small and ready · Fix the stale and flaky checks)

**414. check-start-a-game.js is stale since 2026-11-18.** Found 2026-12-06 running it for D3 live (the route's own checks all
pass).
- Its "Try it ... held back until they play" fails: Try it went on with the preview's release (step 15).
- Its "include it" half crashes. With Episode 6 on air, the Games tab's first `[data-start-row]` is What's on's Make a game row,
  which opens the watch along, not the gallery.

Fixed 2026-12-06:
- Start a game is opened by its own entry (`[data-start-row="start"]`; the same in the Describe, team and draft checks).
- What's held back is read from flags.ts.
- Describe's steps follow its round 3: Start makes the game and Undo takes it back; computer players are read from Who's playing.
- The lint header the other checks carry is added.

Left: its "Make it a game, chained" step loads `?page=make&then=start` by URL, and a pushed page doesn't render from its URL
alone, so the hand-off never runs. The app reaches it by its own push (start-game.tsx, bold-sheet.tsx). The step wants the app's
navigation, or a show that isn't a game yet.

### From 402, still open (Now: small and ready · Fix the stale and flaky checks)

**402. Five steps stale on master (found 2026-12-05, run while checking Describe's wait).** check-new-watch-along.js: Tonight has
no Watch along card since d91c6807, so the check opens it by its address (a page load); Close then goes back to a page loaded
fresh, which resets the stand-in's record, so "Close: back to Tonight, the screen let go" fails whatever the lock does, and the
next step's click on `[data-watch-card="4"]` times out. Its End step expects no GIF button before the reveal, but the watch along
split (W1 to W7) shows "How was it?" beside "Reveal Episode 4" when results are in. check-start-a-game.js: "Try it, Ask the
couch first and your own moments held back" now finds the base screen's Try it and Ask buttons, and "Include it" (Episode 6
moved to half an hour ago) never opens the gallery in 60 s since 383's week under way, so the browser half stops before
Describe. With Include it skipped, Describe's own steps all pass; then "Make it a game, chained" fails: the check loads
`?page=make&then=start` by address right after the season's Games page, so the hand-off's close goes back to that earlier page
(usePushedPage stepsTo, BACKLOG 283) and the gallery opens on the page being left (a fresh tab opens it in 3 s). Fix the checks
(or the screens, if a step names a real regression). [S · checks]

### From 489, still open (Now: small and ready · Fix the stale and flaky checks)

**489. check-new-watch-along.js is behind the watch along's redesigns** (brought up to today's screens in the redesign's session 11, 2026-12-19: the Prime Time start's words and [data-start-who], Close letting go of the watch along's own hold, the end's Reveal first kept as the app's (How was it? waits for the reveal's GIF slide); check-watch-return.js reads the start's tag; part 2 opens Sam's Episode 4 back in. Its run on 2026-12-19: 202 pass, 5 fail, all past where it
used to stop: (1) Close doesn't see the watch along's screen hold released within 4 s with no wait showing on Tonight: find what still
holds it (the return bar? Tonight's load?) or whether the release comes later; (2) and (3) others' marks on the watching bar
(`[data-who]`, riley's on sam's and sam's on riley's) aren't drawn by today's bar: decide whether "who's on now" marks come back on the
bar (part 2's design) or the check reads the near line only; (4) the live start reads "Join live · 8 min in" where it parses m:ss; (5) it
waits for `[data-start="live"]`, gone: the together and live airing parts after it haven't run) ((4) and (5) brought to today's start in the redesign's session 17: minutes in, the join itself starts; not run again this session: it takes new-fixture's couch down and up under the redesign world the overview's walks needed; the overview round changed the screens it reads, so its next run is the one that says what's left) (found 2026-12-18 with PLAN-settle-once step 4a; the same on
master's code). Its API half passes. Its browser half fails three checks on both: the end screen's "Reveal your scores first, no React with a
GIF yet" (the end now offers Reveal Episode 4 and How was it?), "the screen let go" on Close (`window.__wake` has no "released"), and it stops
at part 2's `[data-watch-left]`, gone since ad883994 (Rounds 2n and 2k), so watching together, the live airing and solo never run. Tonight's
Watch along card (gone since d91c6807) now falls back to the watch along's address. Bring it up to today's screens, or say which of the three
the app should still do. Meanwhile check-night-asks.js covers the night's asks, a line's timing and watching together. [S · checks]

### From 617, still open (Next: worth doing, about a session each · The type scale (docs/PLAN-design-system.md step 2; the named-styles step, 2026-12-20))

**617. The gallery pass and short games: what's left after parts 1 and 2** (the redesign lane, session 46, 2026-12-21;
decisions.md "The gallery pass and short games, parts 1 and 2"; BACKLOG 614 the step). Built: the fourteen tiles, How long, Ways to
play it, Find a game by name, Call the finale early (engine, words, Start a game), the late-season nudge (efdf8846, 076b776d).
- **Part 3 built (session 47, 6b642c1f):** the watch along's Bingo chip for everyone, Sips, Title quote as a call, your called lines
  on your profile (decisions.md "The gallery pass, part 3").
- **Done (session 48, f86838cf, f006c8a0 and the docs):** Trivia always on, on Tonight; the step's check and its batch; the stale
  check's base-screen steps; Call the finale early's sentence; the nudge reshot. What's left: 618.
- **Next, the rest of the step:** Trivia always on, on Tonight (after you've
  watched, last week's answers beside it, the couch's scores, a season tally). Tonight already has a "Bingo and trivia" row a watched
  episode (night.tsx EpisodeExtras, useTrivia, useEpisodeBingo): build on it, don't add a second.
- **Then:** the step's one check (Impeccable critique, PFD evaluate, a cold read) and one batch, the story at 390 (the seed's list),
  the keep-passing checks, and golden and blind once (Call the finale early is an engine change).
- **check-start-a-game.js is stale past the gallery** (it fails after the Start on "your own moments shown" and
  `[data-gallery-stretch]`: the base screen's own moments and stretch line moved under rows before this pass). Bring its
  base-screen steps up to today's screen.
- **Call the finale early when fewer are left than N:** with three left and early 2 it locks as the next episode starts (the game's
  first), so the sentence reads "before the last three episodes" on a game of three. Say "before it starts" when the lock is the
  game's first (describe.js knows the span, not the finale; the gallery's input does).
- **The nudge's frame** hid under the tab bar in an element shot (gallery-pass-shots.js now centres it; reshoot).
- **Ways to play it on a sport's tile** and on a Play it again game: not shown (sports keep their own catalog; again opens as it
  was). Decide whether a sport's tiles get the same once its catalog is cut.

### From 601, still open (Next: worth doing, about a session each · The type scale (docs/PLAN-design-system.md step 2; the named-styles step, 2026-12-20))

**601. The type scale's decisions ✅ decided and applied 2026-12-20** (the user: "take your recommendations on all 12"; 7e442cba; the story https://claude.ai/artifact/KzjDndoKtCrZqBQmMSFfih; named-styles-inventory.md "Settled"; decisions.md "The type scale"). Still open below: radius and control heights' rename, ShowArt's fallback name. The original entry: **then its visible slices** (the user's to decide; the specimen, each option a real frame at 390:
https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y; docs/design-round/named-styles-inventory.md "The scale's decisions"). Twelve
places where one role is set several ways today, each with a recommendation: the subtitle (13 or 14.5; rec. 14), the small muted
line (12.5/13/13.5/14; rec. 13), a row's name (15 or 16; rec. 15), caps in a sheet (upright or italic; rec. italic), the bar title (20
or DESIGN.md's 22; rec. 20), the gallery's title card (rec. italic 900), the kicker's one setting, small buttons (rec. 15), numbers
by slot (15/22/26), body 16, line heights in the reading roles, and the game table's long number. Once picked: DESIGN.md, the roles'
values in globals.css, then plan step 8's slices (each a screenshot story). Also left from the plan: radius and control heights'
lossless rename (step 1's second half) and their place in the ratchet. [M · design + code]
- **Two latent bugs the rename found, left as they are until then:** the game table's long number never shrinks (`text-[11px]`
  beside the square's `text-[12.5px]`, which always wins: src/new/show/game-page-parts.tsx 824, 826); ShowArt's fallback name is
  always 30px, so five callers' 11, 14 or 15px never apply (src/new/ui/show-bar.tsx 51 and its callers).
- **Noticed, not this step's:** `npm run lint` has one older error, react-hooks/purity in src/new/show/lineup-sheet.tsx 186 (an
  impure call during render), and four warnings (unused ItemRow, `first`; two location.assign). For whoever next touches those files.

### From 723, still open (Next: worth doing, about a session each · Reddit in the watch along (lane R, 2026-12-20: docs/design-round/reddit-chat-shape.md, decisions.md "Lane R"))

- **723 to 726. A tap made with no signal**: built on `lost-signal` ([PLAN-lost-signal.md](PLAN-lost-signal.md), "Built" and "Ten holes"), for release once the outsider has read what changed (2026-12-24). What's left of it besides:
  - **725** A pick before an episode's lock, tapped in time and sent late: it would be fair, and it reaches past the watch along (the plan, "A pick before an episode's lock"). Written down, not built. [M]
  - A result scored with no signal isn't in Tonight's list until it's in: only its toast says so. [S]
  - **724** **Before rooms of strangers** (what an outsider found that a couch of friends can live with, 2026-12-24): before any public room opens, [M · with the rooms, 722]
    - the phone writes a football question and its odds (`makeOf`, midgame.ts): "At least 1 point by the end of the game" at 33% was taken four times of four. The server should ask only what `promptsOf` would.
    - while ESPN refuses the server no call ever closes (`hadAt` knows nothing), so nothing's late and nothing's refused.
    - only answers given live should count in a public room: late ones, and ones by somebody's word that they're behind, are for people who know each other.
    - somebody whose mark says they've seen the episode can still answer one of its calls by hand, for a point (`actOnCall`, show-calls.ts).
    - the app's clock set ten minutes behind with the television on: own pace, and known. A clock of one's own still gives any moment, by hand.
  - `check-talk.js --game`, "late in the third", wants one of Reddit's comments standing by itself. When a friend's line happens to be the last there, they're all folded above it, which is right, and it says "0 drawn"
    (two runs of three, 2026-12-24). It should take a folded row as well. [S]

### From 600, still open (Next: worth doing, about a session each · Faces)

**600. Everyone gets a face by default, unique on their couch: built on `redesign` (2026-12-20), with migration 0485; the story
https://claude.ai/artifact/7whn8ampbC1ZYjUD8kLtyq; decisions.md "Faces for everyone".** What's left: the reveal's plates and the chat
draw the faces (Avatar) but weren't shot; the bell and the push carry no faces (words only); TinyFace (16-18 px) keeps initials by
decision. The original entry follows. (The user, 2026-12-20, M: "start assigning users random avatars
(and allow them to upload their own or pick from the bunch as long as no one else on the couch has the same) it makes user's
squares more identifiable"). Today someone without an uploaded picture is a coloured square with an initial (src/new/show/people-look.tsx
PersonTile; src/lib/people.ts colourOf and the couch's colour rule: whoever didn't choose a colour takes the next one nobody there has).
- **The source: DiceBear** (MIT library), generated in the app from a seed (npm `@dicebear/core` and the style packages): no outside
  calls, no limits, nothing about anyone leaves the app. Each style's art has its own licence, checked against dicebear.com/licenses
  and the package's own metadata (9.4.3, 2026-12-20). The people styles with no credit needed (CC0): Notionists, Lorelei, Open Peeps.
  With a credit line (CC BY 4.0): Adventurer, Micah, Personas, Big Smile. The sample sheet, each style on the couch colours at 30, 46
  and 80 px with a Squares corner: https://claude.ai/artifact/79ZZj2h5baqEQk9BNhH5nn. **The user picks the style there first.**
- **By default:** a face seeded by the person's id, drawn on their couch colour, so at Squares' 30 px the colour still says who it is.
- **To change it:** the profile offers a grid of faces in the chosen style, Upload (it exists: pictureUrl) and "Use my initial". A face
  someone else on one of your couches already wears shows as taken, with whose it is (the waiver claim sheet's pattern).
- **Unique on a couch:** random seeds don't repeat in practice. A face you pick that another member of a couch wears is refused there,
  as colours are.
- **Kept small:** store the style and the seed, never an image. Draw the SVG wherever PersonTile does, cached.
- **Never** a real-photo bank (randomuser.me) or AI-made faces: real or realistic people with unclear rights, and odd beside the cast.
- Designed the usual way (Intent, then PFD, then Impeccable, at 390). Check it on the Squares board, standings rows, Tonight's faces,
  the watch along's people and the reveal's plates.

### From 484, still open (Next: worth doing, about a session each · Start a game)

**484. The watch along's games behind one line: built, push waits** (the user, 2026-12-15: "the watch along should have a games expander so we
don't have a ton of game cluttering the view"). Four games or more are one line ("10 games" over their names) that opens the list and
stays as left for the night; folded, a game that moves says so on it and opens its card beneath for 8 s. One part for both live views
(src/new/ui/fold.tsx FoldGroup). check-watch-games-fold.js. Seen on the sports view too (four games on one game). Noticed there: check-sport-live.js fails seven lines with or without this (a game is a fold line now, not an open card; no Reddit comments arrive in the fixture). [S]

### From 428, still open (Next: worth doing, about a session each · Start a game)

**428. Creating a game: say it, pick it, or make your own (2026-12-07, a human walkthrough design session; waiting on the user's
look).** The journey [design-round/create-a-game-journey.md](design-round/create-a-game-journey.md), the mock
`.impeccable/mocks/create-a-game` (local), walk round 24. It folds in 316 (the 11-30 design, never built). Worst first, what it closes:
- An over/under question's question can't be set: no control for what's counted, about whom, or the line (start-gallery
  QUESTION_CONTROLS sets neither `ask.moment` nor `ask.line`). The user's own report.
- No place to word your own question in Start a game; Add a question's kind tap adds a duplicate silently, no Undo.
- Describe (the AI) at the end of a 7,557 px gallery: moved to the sheet's first line, with examples from the show or matchup.
- The watch along's Your own is an off-screen chip, and its answers have no over/under with a line and unit.
- A sport's game sheet has two names for one act (Make a game on this one; Start a game on · This game).
Engine steps it needs are in the journey's "What the engine needs"; four questions for the user in its "Open questions".
**Round 24b (same day, the user: "try to get to all of them"):** every base (56 show, 48 sports), change (70) and question kind (24)
given a part of the design, proven by `scripts/dev-test/create-coverage.js --check` ([create-a-game-coverage.md](design-round/create-a-game-coverage.md));
the parts drawn ([create-a-game-parts.md](design-round/create-a-game-parts.md): point balances, traitors, races, lives, knockouts, teams,
stages, bingo, the questions' twists, sports stat scoring and categories). Ten gaps the engine allows and making a game doesn't offer,
each proven from the code: own moments (E8 off), suggested moments (E5 off), a moment's points at start, a question's line and moment,
sports points per stat, a weekly lock, a late-opening call (326), the live own over/under; and two by design. Four more questions.
**Round 24c (same day, the user: "if you set the number of lives to four lives it would show four hearts"):** every one of the 109
controls declared drawn (43: its picture changes with the value) or said (66, with why), checked by create-coverage.js; 26 pictures
([create-a-game-pictures.md](design-round/create-a-game-pictures.md)); limits that follow the couch and the cast (3 each in turns for
13 still in and 4 of you, Traitors at most 3, teams at most 4), which also corrected round 24's own 5-each frames.
**The user's answers (same day): "take your recs"**, plus every kind of game as tiles now and a kind icon on each question
(journey's "Decided"; mock frames a-every, b-every, d-qtwists; walk 106 of 106). The plan: [PLAN-create-a-game.md](PLAN-create-a-game.md)
(every decision with its mock frame, and the build in steps B0 to B6).
**B0, the engine and the catalog (2026-12-07, ea455e79 to a964a509, not pushed):** built but for E8's couch-settled moment about a
person (431) and E5 (432); the plan's B0 line lists what landed. create-coverage.js's gaps: 17 to 5 (three stay: a pick game from a
draft's base and the show's calls as an answer by design, a late-opening call is 326). Five more rules the user set while it was
built are the plan's decisions 24 to 28. Next: B1 (the sheet) after the user's look.

### From 476, still open (Next: worth doing, about a session each · Start a game)

**476. A game's rules, skimmable (the user, 2026-12-13, with a screenshot of Start a game's How you get them: "the game night draft
section is unformatted and hard to skim thru, it's also very long and you can't view the main area. Make sure this is fixed and anything
similar to this (the layout and the draft details)"; branch `free-savings`).** The engine's sentence read out every stat of a
table (30 for NFL fantasy points) and Start a game's footer opened it in place over the settings. Now (describe.js): past four stats the
sentence says "Points for each of 31 stats." and the rules "Points come from 31 of their stats, each worth its own.", the table comes
as rows (`table`: each stat, its points, a position's own) and `StatTable` lays it out on Every rule and How it plays (eight rows, then
All 31 stats); four or fewer are said as before. The footer's summary stays three lines and opens a sentence a line, never past a third
of the screen. A one-game season's span is "just the one game" (`ctx.total`), never "all season", and a one-game sports draft's levels
use its own sentence. "Prices and a cap" and "Buy and sell" on a stats game say "Prices come from points for what happens, not from
stats", not the engine's problem words. **Open:** a slate's Game-night draft (from the league's season, not one game) still says "all
season"; the game page's first-visit sentence and a league's sheet show the short sentence but no table.

### From 475, still open (Next: worth doing, about a session each · Start a game)

**475. The hub's speed pass (the user, 2026-12-13: "a focused session of significantly speeding up the hub landing page, there's a
long loading time and unloaded sections"; lane `rfl-sports-tape`, branch `hub-speed`, not pushed).** Measured from production's own
function logs (one visit: `/api/me/home` 5.1 s, the hub 3.3 s, `/api/sports/mine` 3.0 s, most of them cold) and locally (Home's reads
make about 230 database round trips: the hub 90, the home 58). Why: Vercel's functions ran in `iad1` and Neon is in `aws-us-east-2`
(each round trip crosses regions); every API function shipped the 34 MB embedding model (45 MB a cold start); the couch's reads waited
for the home's; and `ui/loaded.tsx` holds Home up to 4 s for every read, then shows what's in (the "unloaded sections"). Built: the
model only with the routes that embed (next.config.ts, 45 to 7.5-9.8 MB), `db/bot-schedule.js`, Home's reads kept on the phone
(`src/new/kept-reads.tsx`: a return visit shows Home in about 0.2 s, then refreshes), the couch's reads alongside the home's
(`useEarlyCouchReads`). docs/HOSTING.md's Changelog has the detail. **Waiting on the user:** the push, with `tvleagues`'s Function Region
set to `cle1` (beside the database); and whether to turn Neon's scale to zero off (about $8-10 a month: no wake-up wait after 5 idle
minutes). **Open:** the hub's 90 round trips and the home's 58 (batch or parallelise the sequential ones); `preview-trace-check.js`
fails before its trace checks ("fantasy should be previewable"), on master too. **Then (same day):** pushed with Function Region
`cle1` (e63fbd52); the hub reads its games side by side; three slow-changing reads fresh 10 minutes; **never a blank page** (the user,
with a screenshot of an empty hub after the deploy's cold start: "I much rather a loading indicator than ever see a blank screen"):
Home keeps its loading look, now with "Loading your couch…", until its home is in, and `ui/loaded.tsx` never swaps its loading look for
an empty page after its 4 s. Lazy loading Start a game's gallery was tried and dropped (about 50 KB of Home's 1.6 MB of code; the rest
is the engine, bingo, trivia and the reveal, in the sheets every signed-in page mounts: a bigger split, later if wanted). **The 2 MB
projections read** (b1378d17, pushed): every football game's read took Sleeper's whole week from the cache (2-5 s a hub read on
production); kept cut to what we read (108 KB) and in memory. **Only the calls it needs (the user: "make sure we only use calls we need
and when we need it"):** the home says `sports` (anything of yours a sport); false, and the hub asks none of its sports reads (a
shows-only member's fresh load: 3 calls, measured; 9 before by the code's count, not measured (the commit's "about 12" was a
guess); a fan's 13, from 15, both measured). Cut for everyone: the league's results unless a game of
yours is on or just over (the slowest read); Up next's own second week (it reads the strip's); the couch's teams asked by the closed
Add a show or team sheet on every signed-in page; the week asked once your teams and games are both in. **Open, the user's call:**
Home's week read covers every pro league (about 35 day-scoreboards) though the strip shows only your teams' games: limited to your
leagues it's about a fifth, and the Scores sheet's other games would then be your leagues' only. **Decided and built (the user: "yes
it should only get your team"; a held score "could just be an ad hoc request rather than precatching it"; with hiding off "we load
everything else and scores come last"):** the hub's week in two parts (src/lib/sports/week-parts.ts, /api/sports/week `part=`): its
schedule for your leagues alone, nothing of a result in it (kept half an hour, and on the phone), then, once the page is on screen,
the results of the games you may see, by their ids (sports/week-scores.ts): one you've shown, one past the shield's window, or with
hiding off all of them and the records of the games to come. A held game's score is never sent. Until its result lands a game that's
begun says "Started" with a small spinner. `ui/loaded.tsx` no longer holds a page a second for a read a hook made and left (found
here: Home showed 0.7 s late with everything in). **Open:** your sports results (the "3rd of 4 · 14.9 so far" row) still hold Home's
first paint while a game of yours is on; a held game says only "Started", never "Final · not seen", until shown. **The timing lines
(2026-12-13 23:23 UTC, the user's first open after the deploy, then a refresh):** every query was slow, not only many (one indexed
row, `auth`, 76-186 ms; a `season_cast` read 29-595 ms): Neon's compute waking from scale-to-zero and warming, so the first open after
an idle spell pays seconds whatever the code; a refresh was 2 to 3× faster. On top of that, three things of the code's: `mine` sent
every league's whole state once per event row (`games`=1.4 s, `times`=3.1 s: now the state once, hashed); `results` read its seasons
and games one after another (4.6 s: now side by side); `readHere` (every season's games: gamesHere, a sheet's moves) read each game
in turn (now side by side). `home`'s `sheetMoves`=2 s (questionMoves → a read per sheet) and `headers+moves`=1.2 s remain to look
at once the next real load shows the warm numbers. Your sports games' row (`results`) no longer holds the first paint. The warm
test-data numbers: mine 4 queries, results 41, hub 51, each under 130 ms locally. **The user's call:** Neon always-on (no wake) was
declined earlier for cost; the kept reads hide the wake on a return visit, not on the first open after idle.

### From 474, still open (Next: worth doing, about a session each · Start a game)

**474. The bar bet: a game on the game on the TV, in seconds (the user, 2026-12-13: "a casual sports bar conversation, a game is about
to start on the tv and you tell your friend 'I bet you the giants aren't even going to score over 14 points' we need to make sure there's
a quick and polished way to open the app, start a game by swiping thru the NFL teams then you see their matchup"; decided the same day:
"Swipe games plus the logo grid ... one-on-one").** To design and build: Start a game's sports first view swipes the games starting soon
(big matchup cards, kickoff countdown), a 32-logo grid behind it (one tap to a team's next game); a team's points over/under (an engine
piece: settled on one side's final score; the line preset from the game's total and spread); one-on-one, the other side the friend's;
an app-icon shortcut and a Start at Home's top to get there. **The scenario, clarified (the user, same day):** "The 'bar bet' is more
figurative, just a scenario where your at the bar with a friend (who's in the couch too) and you just randomly look up at the tv and want
an easy way into a casual game": the job is the quick way in to any casual game on the game that's on, the friend already on the couch
(so no guest is needed; guests stay their own paused plan, [PLAN-guests.md](PLAN-guests.md)), and the friend has to hear about it. **Who hears (the user, same day: "sports games should not be at loud on couches because there's
so many ... a way to alert users who would care about sports but others not clutter", then "Instead of nothing it can be subtle like
someone's watching the NFL this week ... Let's keep it simple"):** the people you pick get a push; fans of the two teams see it quietly
(their Up next or Scores, the league's Games); everyone else only a quiet presence line ("Conor's watching the NFL this week"). **Built (round e3z, story
https://claude.ai/artifact/7BMNrkpBZYtotyLMNQkkWK):** a + Start a game at Home's top and the app icon's shortcut (/home?start=1);
Start a game's first view leads with On now & soon (a card a game to swipe, the Scores strip's list held as it holds it, games over left
out) and Every team (the league's marks, four across, a tap to its next game); a game that's on opens its sheet (Make a game on the rest
of it), one to come the one-game Start a game (round e3y's rows opened the league's week, which can't hold a game under way: fixed).
**Open:** choosing who's told (a tap on Start's "Tells 3 who watch it"); "X is watching the NFL this week" in place of the per-game
presence line; Your teams rows repeat a team followed in two leagues, and a team on now shows as its card and its row.

### From 472, still open (Next: worth doing, about a session each · Start a game)

**472. Projected points: each player's projected stats, scored by the game's own table (the user, 2026-12-13: "per game expected
fantasy points ... translated to our scoring rubric ... a pretty important stat before a game starts, even during, we'd like to know
if they reach their projected stats, it adds an unwritten trust level to your lineup"; lane `rfl-sports-tape`, branch `e3-matchup`,
not pushed).** Built for the NFL: Sleeper's weekly projections (`api.sleeper.app/projections/nfl/<season>/<week>`: stat lines, kickers
and team defenses too; Rotowire's numbers) in football.ts's keys (lib/sports/projections.ts: by name, by team where two share one, a
defense by its team), stamped on every read as `castProjections` (server/sports/projections.ts, kept six hours; under E3's tape a file
recorded once beside it, `~/rfl-tapes/sports/projections/sleeper-nfl-2025-15.json`, outside the public repo), scored by each game's
table (StatsLogic.projectedPoints: most touchdowns counts its touchdowns). Shown: Your team (before the game the projection in the
points' place; during "of 23.7 proj"; after "+0.8 vs proj", green when they beat it), Standings (PROJ before the game, each total's
projection under it during), the lineup editor's cards and slot rows, the draft room ("Projected for this game · best first", never a
spoiler where the season's numbers waited behind the shield); a one-game lineup's first lineup starts the best projected who fit.
tests/sports-projections.test.js; the driver's check before kickoff restates each seat's projection. **Needs the user's call before
production:** Sleeper's projection endpoint is undocumented and its terms are non-commercial (a licence for a paid app); ESPN's
fantasy projections are the other free source (undocumented, numeric stat ids). **Open:** NBA (Sleeper has it, one row a game);
MLB and NHL have no free source (our own season averages at the game's table, `castValues`, are the fallback to show, labelled as
averages); the Games tab and Home don't show projections yet; a player's sheet could show his projected line. **Projected · Actual** (the user: "scroll thru projected individual stats, then toggle actual. Yahoo sports does it pretty well", ebbb3b2a): the league's Players tab has a switch, Actual or Projected · Wk N (leaders.ts span `p<week>`, the same categories to a tenth), and the lineup's Stats side leads with a Proj column. Still open there: an Actual span for this week so far (Actual uses the existing spans), the switch in the watch-along's players table (live-players.tsx).

### From 471, still open (Next: worth doing, about a session each · Start a game)

**471. One matchup, made your way: round e3x, the Game-night draft's playthrough design round (PLAN-e2e-games.md row 28; the user,
2026-12-12: "lockdown the player pool to just two teams. Or even just one team so two patriots fans can essentially have a wr+rb draft
for most touchdowns, or most yards"; lane `rfl-sports-tape`, branch `e3-matchup`; not pushed).** Played: `e2e-play.js --base=matchup`
(Bills at Patriots on the 2025 tape, made from the Games tab's next game, a 3-round snake, marks before kickoff, halftime, the final, two
days on), six ways, every seat's points against the oracle. Reviewed: `.ui-atlas/review/e3x/review.md` (three reviewers). Designed:
docs/design-round/e3x-spec.md (Intent), e3x-first-view.md (PFD), e3x-check.md (the check); the user's games by hand: e3x-matchup-make.md.
Built: Start a game's **Draft from** (both teams or one), **What scores** (fantasy points folded to one row, touchdowns, yards, your own)
and **Positions** (any that score, or set them: needs `{ of: "position" }`, the spec check taking a sport's roster position as a lineup's
slots do; a flex too, the user's ask the same day: "RB/WR and sometimes RB/WR/TE", from football's defaults' `slots.flex` (Sleeper's WR RB
Flex, Yahoo's W/R/T), a need taking several values `{ label: "W/R", values: [...] }`, matched by CompositionLogic as one slot), the
sentence saying the game; a sport's stats draft picks only from the positions its table scores (scope.ts `scorePool`: the
computer player had drafted linebackers and scored 0 in every solo and bots run); the draft room lists only the game's pool (stamped);
a couch of one's tile opens the draft with its computer players; one game's words (One game, Standings, no Game 2, Played not Starts,
Under way); How it plays' stat points a tap away in the sport's words (the user's note, 2026-12-12: "impossible to read": rule-text.tsx). `scripts/dev-test/matchup-walk.js`, `matchup-make.js` (each game tapped, started, stored spec read back).
**Fixed the same night (the user's pick, 1 to 9 of the open list; the six-way gate passing every check):** the live seat told who won
at the final (a sport's game with nothing to set after its draft: nobody "still plays" it, game-view.ts toPlayOf); a dash, not a 0,
before you show the result ("Hidden until you show G 1's results"); the Games tab's result row once you've shown it or the game counts it
watched (the reveal and the pace clock mark the score shown: held.ts remember, sport-pace.ts); "You and a computer player"; each
player's own points under Your team; How you win and Pace in the game's words; the computer player drafting by each player's season so
far at the game's table (sports/cast-values.ts, stamped `castValues`, read by bot-logic.js ratings); "Any that score" held to the
positions a lineup takes (your-way.ts scoringPositions, a `position` property filter); positions in the team picture, no Who scores on
one game. **Then 10 to 12 (the user's "Continue", 2026-12-13; docs/design-round/e3x-live.md):** points live while the game is played,
for a seat that has shown its score (guard.ts `shownBegun`: every game begun past your mark, or under way inside it, shown is seen, as
Show sports scores is; live-lines.ts then counts it as it goes, at the live pace); the one game's own card on its page (its score and
clock, held as the shield holds it, Show the score on it, the watch along) where "Under way · Game 1" was; your place so far, Standings
"so far", each player's stats ("2 pass TDs · 35 rush yds", game-view.ts `stats`, rule-text.tsx `statWords`); a held seat's dashes; a
season of chosen games ends with its last game from the start (air-times.ts: "One game" while it's played, not "All season"); the Games
tab's row ("3rd of 4 · 13.7 so far", Held); Home: its hero on your game (sports-day.ts matched the first game at that minute: Browns at
Bears) and a row under the scores for each sports game of yours on or just over (hub/your-sport-games.tsx: so far, Held, who won); the
draft's push says the pick ("Your pick: round 2", "Pick 6 in …"); one colour each and two letters where two share one ("Fa", "Fo") on a
sport's page and every face stack (people-look.tsx; a chosen colour kept by the first to have it there), you first in a stack.
**Still open:** at your own pace no live points (its points come with the reveal after the game: a design question, the seat's copy is
the engine's viewer copy); the draft list's "–" while the shield holds last week (the provider's earlier answer fills it in production);
the joins' notices as one ("Fan, Drive-by and Forgetter joined": a notice's words differ by reader), a push before kickoff with your
team, the halftime push; the held seat's hero still says "nothing counted yet" (its table says Held); positions as a lineup's slots.
**Then a captain (the user, 2026-12-13: "Okay let's make it"; my suggestion from DraftKings' Showdown, optional, off by default;
docs/design-round/e3x-captain.md):** Start a game's What scores has "A captain · Off, 1½×, 2×"; the engine's lineup captain widened to
a sport's draft whose whole team counts (state-logic.js captainTimes, captainFor, validateCaptain: anyone on your team, named until
the game starts, nobody named your first pick still on the team, so a computer player needs no move; schema.js lets count all have
one); the game page's Your team marks it (C, its points as they count, "1½× as captain"), and before kickoff Make captain on anyone
else, one tap with Undo (PUT …/episodes/:ep/captain/:player); How it plays and the sheet's sentence say it. tests/sports-captain.test.js;
matchup-make.js's `captain` recipe; e2e-play.js `--captain=1.5` (the Tinkerer names another before kickoff, every look checks the
page's captain against the engine's, the oracle applies it by the rule restated). **Then the rest (the user, 2026-12-13: "Continue with
rest of 471"):** positions as a lineup's slots: Positions' "On the bench" (0 by default: everyone plays) drafts that many more, the
positions then the lineup's slots (count { start, slots }), "Everyone drafts 6 and starts a quarterback, a running back and two receivers",
each position capped at what the game can give everyone ("Defense: 2 in this game, not one each for 4 of you"),
the team part's Who scores and Lineups lock left out on one game (the positions say it); each seat's lineup for the game written once
its draft's done (state-logic.js firstLineups: who they drafted first that fits each slot, a write for a one-game draft only, so no
game already played scores again; tests/sports-one-game-lineup.test.js; matchup-make's `lineup-bench`; e2e-play.js `--positions=…
--bench=2`, the oracle counting the starters); a push before kickoff with your team and captain (db/reminders.js remindKickoff: "Bills
at Patriots kicks off in about an hour · Your team: Allen, Henry and Shakir"); the joins' notices as one (push-core.js keep's `fold`:
"Fan, Drive-by and Forgetter joined Game-night draft", one bell row, one notice on the phone); the draft's push says the pick; the held
seat's line "4 playing · score held"; one look for Home's faces (the couch's people: Your shows' bands, the scores) and a page's look
for every face stack, you first. **Then own pace (the user, 2026-12-13: "since the score is now spoiled they should be locked into any
games they were in ... We should warn them however"):** any Show the score asks first where it would lock in a game of yours at your
own pace (sports/show-ask.tsx, mounted with the shell; GET /api/sports/shown?event=, sports/lock-in.ts): "Watching it live? Showing the
score counts Bills at Patriots as watched in Game-night draft: its points count for you as it plays", the open move first ("Your
lineup locks when you do · Set my lineup first"), then Show the score or Not yet; showing it locks you in (GhostLogic.watchedLive: the
seat caught up through it, its moves closed, the membership's mark as a reveal writes it) and its points count live (season-games.ts
liveFor, guard.ts: a seat caught up that way holds nothing back). **Left, with why:** a halftime push (it can only go to seats who've shown the score); the draft list's "–" while the shield
holds last week (the provider's earlier answer fills it in production). **Noticed (the test bank):** `explore` without `--base=matchup` read the run as another base's (no tape clock, no sports rows):
a run now refuses another base's flags (e2e-play.js load); seats shared between runs carried one run's Show the score into another
(isolateShown, at a fresh start and after a restore). **Open (as first listed, for the record):** live points on the game page during the game (halftime looks like before
kickoff); the live seat's final says "2nd of 4 · behind" and "Drive-by still plays G 1" while others haven't watched (own pace's settle
on a sport's one game: the game is over, only the watching isn't); unrevealed seats see a bold 0 for everyone (reads as a tie: say
hidden); the Games tab's result row says "Hidden · Show" after you've revealed it, and miscounts computer players ("Just you" in a game of
two); Home says nothing of the game's result; seat colours and initials collide (two F's, two blues); the draft list's numbers are all
"–" before the game and its order is roster order (the Bills' stars after Show 40 more); your team's players show "1", not their
points; How it plays lists stat codes and "castaway"; How you win says Most points beside Most touchdowns; Pace's "Moves lock as each
game starts" where nothing locks after the draft; positions as a lineup's slots ("You choose who plays" with QB, WR, WR, DEF); a
captain worth 1½× (DraftKings' Showdown shape, unverified here); notifications after the draft (repeated "You're on the clock", three
"joined"); the computer player drafts backups on a one-game season (nothing to rank by); "Any that score" still lets in linemen, a long
snapper and a punter (the pool is held by position group); the live seat's final at own pace names no winner while others haven't
watched (the gate's one failing check, every run). Its story: https://claude.ai/artifact/8z3ge1g7n3rW25q5QzF7Cr (waiting on the user).

### From 469, still open (Next: worth doing, about a session each · Start a game)

**469. The sports tape and the NFL lineup's playthrough design round, round e3n (2026-12-12, lane `rfl-sports-tape`, branch `e3-sports`
off master; pushed to master 2026-12-12 on the user's OK; story https://claude.ai/artifact/2hqaXTixtaV1N8DP3B5noq; the field guide it left:
docs/SPORTS-NOTES.md).** PLAN-e2e-games.md's order step 4, the coverage map's row 25.
**The tape:** the 2025 NFL season recorded whole once (`espn-snapshot.js record --season=2025`, then `--summaries`: 600 calls in all,
never again) into `~/rfl-tapes/sports/`, served as ESPN on each run's clock by `sports-tape.js` (each run its own zt league; games
final, on or to play as of then; a live game's plays so far; playoff rounds listed once the round before is over; rosters as of then,
trades when they happened, each player's jersey from his latest box score); `e2e-serve.js --tape` points a production build at it;
`check-sports-tape.js` checks it, the scoring path over all 285 games included. **The base:** `e2e-play.js --base=nfl` (couch and bots,
own and live; solo too since the answers, below: 5 computer players), every week by game days with the hourly sports job, the Tinkerer's draft and lineups in the browser; a
sport's mark (game page, matchup and lineup sheets, the league's tabs, Home) checked against the engine, and every week's points against
the oracle (0 of 64 seat-weeks differ). docs/E3-PLAYTHROUGH-GUIDE.md, "Sports: the tape and the NFL lineup".
**Designed and built (round e3n: e3n-spec.md, e3n-first-view.md, e3n-check.md):** the weekly lineup as nine slot rows (slot, face,
`J. Chase #1`, team, this week's game with BYE and Locked, season points) with one-tap swap lists; one lock sentence (each player locks
when his game kicks off); Week and kickoff, never Episode and airs; K, DEF and W/R/T in one slot order on the sheet, the hero and the
matchup; the hero by state (the draft to come or on, a week, the championship in and out, the season over for the champion and the
rest); a sport's own-pace reveal (`Show Wk 9's results`, the lineup first while it's undone: BACKLOG 466's carried item); a seat behind
gets the same sheet (its week's games read from the whole game, never locked: game-view.ts `shownGamesOf`);
athletes by last name with their jersey number (the user, 2026-12-12; season_cast.jersey, migration 0476).
**Fixed in the app (found by the tape):**
- (a) The football reader missed four ways ESPN tells a score: a safety by name ("Kaevon Merriweather Safety"), intentional grounding in
  the end zone, "Return of Blocked Field Goal", a kickoff recovered in the end zone. 6 of the season's 10 safeties and a blocked field
  goal's return touchdown were charged to the other defense's points allowed (and the scoring defense lost its safety or touchdown).
  football.ts, with a test.
- (b) A season remade under the same show and number kept its old id in a running server (score.ts stampStats), so a sport's results
  never came in until a restart: it looks the season up again.
- (c) Two leagues of one name added at once could both choose the same slug, and one failed (matchup.ts leagueShow): it takes the next.
**Questions for the user, answered 2026-12-12 (what each became: "The answers", below):**
- (d) Own pace: a seat behind keeps a played week's lineup open on its honour until it shows the results (BACKLOG 218's one-game rule),
  so the champion can be shown while the other finalist can still change Week 17. Keep the honour window, or settle a sport's week at
  each kickoff for everyone?
- (e) A blocked **punt** returned for a touchdown counts against the other defense's points allowed; a blocked **field goal's** return
  doesn't (football.ts's rule, Yahoo's "a turnover's return touchdown"). Two on the 2025 tape (PHI at TB, ARI at DAL). Same rule for both?
- (f) A league's season game can't be started before its regular season's first day (league-now.ts `on`: the Games tab says "Nothing to
  start until the season does" through the preseason, when fantasy drafts happen). Open it in the preseason?
- (g) Alone, no season-long fantasy game is offered (Start a game's fantasy section for a couch of one: Game-night draft, Keeper,
  Playoff challenge, two Coming), not even with a computer player, though the couch's own is offered with computer players. Offer it?
- (h) The draft leaves the first lineup empty (`9 empty slots`). Fill Week 1's lineup from the draft (the best at each slot), as the
  apps do?
- (i) A seat out of the championship still scores Week 17, and it counts in its season total. Leave Week 17 out of their totals?
**The answers (the user, 2026-12-12), built in the lane:**
- (d) "Honor window. But it's limited. No one is legitimately behind a full week in football. In baseball no one is legitimately
  behind over 24 hours, probably same for NBA and nhl." The window's hours are each sport's (defaults' `pace.hours`: football and
  soccer 48, baseball, basketball and hockey 24; the numbers are mine, said as such). A week counts as watched that long after its
  last game's start (sports/pace.ts paceFloor's `hours`, so the season's last week closes too: the champion's eve's open Week 17 is
  two days at most), and a seat behind can't move a player whose own game started longer ago (GhostLogic.rewindTo's
  `ep.honourShut`, validateLineup; the sheet shows him Locked, its words "each player locks 2 days after his game"). Tests in
  tests/sports-pace.test.js.
- (e) "Whatever fantasy sports typically handle this. Yahoo sports, ESPN." Already so: Yahoo's help (SLN6442) counts "blocked punts"
  against points allowed and lists "TD returns from Interceptions, blocked field goals, or all fumble returns" (but on kickoffs and
  punts) as not; ESPN's says special teams' points count (a punt return) and pick-sixes and fumble returns don't, and names no
  blocked kick. football.ts already reads it Yahoo's way. Nothing changed.
- (f) Yes. A league's preseason (its calendar's, before the regular season's first day: league-now.ts `pre`) offers its season's own
  games on its Games tab ("The season to come · Starts Sep 4": the season league, the season call, every game of your team; nothing
  of a week); the league's bar says "Preseason · starts Sep 4". A solo player with no couch still has nothing to start. The E3 base
  now makes and drafts its game 11 days before Week 1, and checks the Games tab then.
- (g) Yes. Start a game holds a sports game off for a couch too small for it, as a show's (sports.js galleryRow's `small`): its way in
  seats the fewest computer players that make it play, or as many as fill the catalog's league (`fill`: the season league's 6, so 5
  computer players alone), at most five. Every draft game a couch of one couldn't play now has the way in
  (sport-gallery-check.js --couch=1: 10 of football's).
- (h) Yes. Once the draft is over, a person who has set no lineup gets the first week's from the draft: the best at each slot in the
  order they drafted, anyone out or on a bye last (bot-logic.js draftFill, after the bots on every write); marked
  (`ep.draftFilled`) and filled again while untouched before the week's first game, so an injury moves it; the sheet says "Set from
  your draft · tap to swap" until they change it. Every game with a draft and a lineup, a show's too (its first episode).
  tests/sports-slots.test.js.
- (i) Kept: Week 17 counts. It can't move anyone's place: after the season, places go by how far you went, then wins, then the
  regular season's points, then the seed (rankKey's head to head, Seq.recordKey; Week 17 is a playoff week, out of `for`), so a
  setting would change nothing.
**Found by the runs of the answers, and fixed:** a slate made in the preseason had nobody to draft (its people came only from its
linked games, linked 8 days ahead: cast.ts castFromEvents now takes the league's teams, at most 64, while none is linked;
check-sports-tape.js makes its slate 11 days out); Start a game said "That season isn't a game yet" for it (game-words.ts
sportPart read the sport from linked games only: the slate's league now); the start refused a couch of one with five computer
players ("The playoffs take the top 2, and there are 1 of you": start-spec.ts counts them, as the gallery's check does); a sport's
lineup before its games are listed fell back to the show's tile sheet and said "change it until you show its results" (LineupMove
`sportLock`, kickoff or results, said by the server); optional add/drops open took "Change your lineup"'s place (the listed item
below, now both lines: the lineup's first). The driver: the held-off tile's id (the gallery's `sp-league`, not the run's `nfl`), and
a wait for a way into the lineup. **Listed:** a seat behind at its own pace is shown no last result on its first view (the runs'
finding at mid and eve, from round e3n's behind hero); the guillotine alone gets 2 computer players (a league of 3 cut to one in two
weeks: its `fill`, a later call); the run's clock packs a week's games closer than real time, so the 48 hours never pass inside a
run (the unit tests and a staged look carry them).
**Listed, not chased:** the bench's head below the sheet's first view; seeds said twice (`(1)` beside `Seed 1`); `Patriots D/...` cut on the
matchup's narrow column; the league's Games tab's bare `Tue 12:50 PM`; the season grid's note naming dashed squares where none is dashed (a seat behind's Week 17 counted while its lineup is open on its honour: (d)); the swap choices' kickoff still cut beside their points (`Tue 11…`); the one-episode sports game page (sports/sport-game-page.tsx) not
looked at this round. Size: the questions S each.
**After the story (the user, 2026-12-12):** jersey numbers shown and searched wherever sports players are listed (the user: "sports
should also have jersey numbers in the ui and searchable by it"): `TableRow.number` (src/lib/stats/table.ts), filled for a league's
table from its seasons' people (leaders.ts `jerseysOf`: season_cast.jersey by the provider's athlete id; none for a league nobody has a
season of) and for a game's draft from its cast; `#17` beside the name on the draft room's rows, the Players tab, the pick lists, the
live game's players and a player's sheet; `playerMatches` finds a name, a team or a number exactly ("bills 17", "#87"), in the draft
room and the Players tab (tests/player-stats.test.js). And one game's full log: Bills at Patriots, 2026-12-06 (26-24, the couch's
game), recorded once (`tests/fixtures/espn/nfl-401873105.json`, 179 plays, the reader 477 of 477 numbers); `sport-live-fixture.js`
replays it with `game: "nfl-401873105.json"`. **Listed:** the draft room's rows before the season say no team (`TE` alone: a row
with no league numbers has no team tag); the Players tab says ESPN's `PK` for a kicker.

### From 466, still open (Next: worth doing, about a session each · Start a game)

**466. The betting pool's playthrough design round, round e3b (2026-12-11, lane `rfl-bank`, branch `e3-bank` off e3-outlast;
pushed to master 2026-12-12 (6cc680cc, the user's OK); the open list below next, in the same lane: stories https://claude.ai/artifact/5opvdaRQZx92gW6CEwbxv5 (the pool, split bets) and
https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6 (the own-pace reveal)).** E3's coverage map row 14: `e2e-play.js --base=bank`
(the Tinkerer's stakes in the browser at 390, a mis-tap, Back and a changed mind; the Fan all in from Ep 5, the bank that runs out; the
Drive-by never bets; the Forgetter forgets Ep 4; the banks graded by the engine, AnswerLogic.grade). Six ways, every week's moves in the
browser, every guard held. Three reviewers on the looks (.ui-atlas/review/e3b/review.md); papers docs/design-round/e3b-spec.md,
-first-view, -shape, -check. Built: one bank (answers.ts BankView: balance, on the line, left, nights), the line `Bank N · left · on Ep N`,
the sheet's bank bar and `Stake · up to N`, the ticket optional, the bets one move (`Place your bets · Bank N`, `Bets placed`), a bank at
zero and "your season's done" cards, nights and the reveal in the bank's terms, the false ▲/▼ (placesFromPlays), the watch along's
rows graded (live-games.ts), the waiting leaders by the game's table, a first visit read from results seen, Final with the bank (alone,
`30 of your 500`), and **the season graph in points wherever points decide (the user, 2026-12-11)**. Confirmed by looks: first 35/35, mid
33/33, eve 32/32, end 28/29 (couch); solo, bots and strict alike. **The user's calls (the spec):** (1) and (2) **decided 2026-12-11: a bank plus bonus bets
each episode** (three settings: Starting bank 500, Bonus bets each episode 100 lost if unused, Most from your bank each episode 100;
fixed payouts ×2 yes/no, ×3 who, ticket ×5 at most; bonus bets pay profit only; e3b-spec.md "The new rules"; to build, an engine
rule: extra high); (3) **decided 2026-12-11: strict stays strict**: a seat behind can't bet, the week locks and its bonus
bets lapse, said before the lock (`Watch Ep 5 to bet on Ep 6 · locks …`) and after it; no DUE or All set on a week never bet. 
**The new rules, built 2026-12-11 (not pushed):** the wallet (`src/lib/game/wallet/`: bonus bets a period, a limit a period, the cover,
a stake's room; pure, knows nothing of questions or sports, for any game with stakes), `score.bank.bonus` and `most`, a fixed payout
(`odds: 3`), the grade's cover as its own window (`$bonus|<episode>`: an episode's bonus bets cover its losing stakes first), the
stake limit's words, bots that use their bonus bets, the explorer's mirror (core-runtime-50); the betting pool's base
(`{ start: 500, bonus: 100, most: 100 }`, ×3 on who goes home and immunity, the ticket ×4 / ×5); the sheet's head (bonus bets left,
one track, the night's risk, Add from your bank off until asked), `pays ×N` on each bet, the line, the strip, the nights, the reveal,
the Bets tab's "Bonus bets covered", Start a game's three settings with their worked example. **Left from the build:** the typed-game
grammar (`game-words/order`: the menu still lists start 100/500/1000 and "At zero" always; `manual.js` says neither `most` nor a
fixed payout: its prompt is at its 50,000 cap); the campaign generator makes no bank with bonus bets, a limit or a fixed payout;
"A stake on a guess" shows nothing selected for a fixed payout and overwrites it when tapped; a night that locked while a strict seat
was behind reads "no bets, bonus bets lapsed" afterwards (why it locked is said before the lock only: no record of where a seat's
mark was at a lock); the sports betting pools (`sp-bank`, `s-bank`) and Prop bets keep the old bank until they get their own round. 
**Second pass, 2026-12-12 (e3b-check.md "The second pass"):** tuned after six ways (the bank's limit 50, the ticket two legs at ×4),
then the user's rule, **at most half the bonus bets on any one bet** (each bet's `wager: 50`; Start a game's "Most on one bet");
three reviewers on 288 screen entries (.ui-atlas/review/e3b2/review.md) and one batch: the false "0 pts" on Tonight's row and the
Games card (every game of questions), a pick folding to the person picked, one payout figure (`wins 2×`), the bets placed as a row a
bet, a stake at nothing said, strict and behind said once, the graph's axis from the start, alone "660 from your 500". **Listed from
the review, not chased:** ~~a seat behind at its own pace is led to Reveal past bets that then lapse~~ (designed and built 2026-12-12:
e3b-reveal-spec/-first-view/-check.md; the move first while it's undone, Reveal asks "Have you started Ep 6?", Tonight's check reads
every game of questions; waiting on the user's review: https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6); the reveal's beat as a row a bet;
"What happened" never says whether an idol was found; the standings grid's "0" for four things; alone still ranked outside the game
page; a seat waiting on others at the end; the Games card's chase line after a seat's season; the other seats unnamed in the season
graph; the sheet's head not pinned; the strip's "All set" with bonus bets unplaced; Manage this game's "Prediction Sheet"; Start a
game's bet rows without their payout; the Saved toast over Your moves' row. **Open:** the Drive-by's Final never says it never bet; "Questions · points", "pts" in the
chase line, `50.0` on the watch along; the watch along's Tonight without tonight's bets; pushes for bets; Start a game's ledger words
(after calls 1 and 2). Test-data note: tests/game-spec "every league round-trips" fails on a stale zt league in the copied database
(BACKLOG 465's note). **Loosened, 2026-12-12 (the user: "maybe the big nights are part of the fun … Let's loosen up"):** the 50
holds only the bonus bets on one bet (`score.bank.one`, the wallet's `share`); the rest of a bet is the bank's, up to 100 from the
bank each episode, so one bet can be 150; the bets' own most gone (`wager: "total"`); Start a game's "Most bonus bets on one bet";
the driver's "no night over a third" check dropped (the biggest night noted). **Then open by default (the user, the same evening:
"the straight forward nonrestrictive approach is the default"):** the base is a bank of 500 and 100 bonus bets, no limits; both limits
stay as settings. **Split bets (the user, 2026-12-12):** "Can't decide? Pick two" on the who-bets, each pick 1½× on its share, two at
most, at least 10 on each in 20s, the lost half covered by bonus bets, on by default (e3b-spec.md "Split bets"). **Said plainly (the user, 2026-12-12: "+" read as both, "each to win" as sums):** a split reads
"Cirie or Angelina · 40 to win +30" (the whole stake, the shape of every row), "Either one wins +30" over "20 on each" in the sheet,
the tag "wins ¾×" (the whole stake's; a single's "wins 2×"), and "Cirie or Angelina (40 staked)" wherever bets are listed (answerWords:
the Bets tab, the person sheet). **The own-pace reveal (designed and built 2026-12-12, e3b-reveal-*.md):** the move first while it's
undone ("Place your bets for Ep 6 · Open until you start watching", the reveal plain below; once in, "Your bets for Ep 6 are in ·
Change" and the reveal yellow); Reveal with the move undone asks "Have you started Ep 6?" (Not yet · Place my bets / Yes · Reveal
Ep 6, the bonus bets that lapse said once); Tonight's strip and ask read every game of questions; the reveal's last screen names the
move in the game's words; the driver's `pace-ask` flow checks it. **The open list, worked 2026-12-12 (after 6cc680cc):** ~~a split bet on the
reveal's beat and the watch along's rows~~ (neither names a bet's picks: totals only); ~~the Bets tab's "answers and stakes" read a
split as "No answer"~~ ("Jonathan or Angelina · staked 40", the right pick's face); ~~a bet that didn't settle showed 0 with no
reason~~ ("Who wins immunity? It didn't happen: it doesn't count, every stake back."); ~~the behind card's two muted hold lines~~ (one:
"Results wait until you've watched · this game only"; "how your team did" was said in a game of bets: "how you did"). **Moved:** the
old game page (sports, one-episode games) keeping Reveal its only button goes to the sports tape's round; other own-pace games of
questions to the sheet's round (row 10). **Still listed:** the PFD and Impeccable passes on the reveal were my check against R1-R5,
not separate skill runs. Size: built; the calls S to M each.

### From 465, still open (Next: worth doing, about a session each · Start a game)

**465. Outlast's playthrough design round, round e3o (2026-12-11, lane `rfl-outlast`, branch `e3-outlast` off e3-midseason; pushed to master
2026-12-11 (8841ccd3, the user's OK; e3-midseason's rounds with it); the design approved by the user 2026-12-11: story https://claude.ai/artifact/892Gc5YBhtDMPGuT2uKY3r).** E3's coverage map row 4: `e2e-play.js --base=outlast`
(a snake draft, a team that only loses people, the couch's "Who wins?" opening once you've seen the episode before the finale) and
`--waivers=merge` (the couch's Survivor 51 setup: a refill at the merge, one optional swap). Every seat's finale reveal and Final is a
driver check (BACKLOG 464). Six ways plus the merge at both paces, every mark passing on the final build; solo with a computer player
(own 4/4/12/10, strict 3/3/11/9).
Three reviewers on 118 screens (.ui-atlas/review/e3o/review.md); papers docs/design-round/e3o-spec.md, -first-view, -shape, -check.
Built: the own-pace call's lock ("until you start watching" everywhere; a clock had been said while a late change was taken); the Sole
Survivor never read as gone home in the race, Scores, My team or Tonight's finale list; a chase only where reachable ("can't catch …
· the call is your last 3 pts"); the call named and worth said (strip, Your moves, the game page's card, "Call Aubry", owners on its
faces, The finale); its outcome told (the finale beat, the page while others still play, Final; "All 3 went before the finale"); one
quiet line before it opens; no Waivers tag or Rules "waivers" where there are none ("Refill at the merge" where there is); the
side-bet rule named; the call's rule in one line; the draft room's own snake order; Start a game's "Refill at the merge" (offered, not
default: the user); and Tonight's own-pace waiver gate never asking to gather for a loss no week will replace ("Waiting on ." until the
finale's eve, found by the merge case). **The user's calls, built on the recs (2026-12-11):** (1) an exclusive game played together is open to the couch until its draft
starts, at both paces (`joinMode`), then asks; (2) solo Outlast offered with a computer player ("With a computer player" on its tile;
Start a game's changes count the computer player, so Finale picks fits); (3) a seat behind keeps the rule, and Tonight's catch-up
card says what the call is worth and when it opens. The driver refuses a needless `run --again` on a run with checkpoints (looks, not
replays: the guide's first section). **The tie-break (the user, 2026-12-11):** level on points, whose best castaway finished highest
is ahead (rankKey [total, best]; a Reverse Outlast's, the one who went home earliest); level on that too, they share the place. The
Rules say it after "Most points wins."; 2 recorded reads moved (tests/fixtures/scoring-shapes.js's header). **Open:** Tonight's catch-up card and strip for that seat ("Before you watch · All set"); a finalist
under My team's Went home; pushes for the call; the call sheet's head and a winner's Stats; Tonight's "GAME · EP 14" after the last
episode; the Games tab, hub and Share after the season; a "what's still possible" strip; the watch along's race board; a broken tie shown as one (two rows on the same points at different places say nothing of
why: a design for the standings and Final). A test-data note:
tests/game-spec "every league round-trips" fails on a zt league another session's run made on the main database (settings this branch
doesn't know), not on this change. Size: built; the open list M.

### From 462, still open (Next: worth doing, about a session each · Start a game)

**462. What the E3 packs don't carry (the three reviewers' `missing` lists, 2026-12-11; .ui-atlas/review/e3-fast-looks/review.md,
"What the packs didn't carry").** **Closed 2026-12-11 (branch e3-fast), the four flows too:** `look --open[=all|<archs>]` opens
the screens a mark doesn't, one row a screen in e2e-play.js's EXTRAS table (a redesign changes a row, not code; a row that can't open
at that moment says why and shoots nothing): the Scores tab, the standings grid scrolled to its first episodes, Rules, the claim sheet
(Replace all), a computer player's own sheet, the lineup sheet's Stats side, Waivers whole with How waivers work here, Past waivers and
Watch the run again, the hub and the bell's inbox; each row proven on a run (the claim on the noclaim Forgetter, the bot's on the bots
run). The planner adds `--open=all` to a big redesign's looks (`--open` to a small one that reaches those screens) and two archetype
moments to its couch runs: `--mark=forgot` (the Forgetter inside the week it forgot, Ep 4) and `--mark=binging` (the Drive-by with every
episode before mid-season still to watch), packed with the first and mid-season group. The pass shoots the finale's watch along too,
settles the draft's waiting frame, reads the draft reveal again before shooting it (it said "Waiting for 2 more": the others lock by the
API) and shoots the draft wall and reveal whole; each packed run carries its clock (the app's time when its frames were taken) and which
opens didn't happen and why. **The four flows** (e2e-play.js FLOWS, played by `look --open` after every screen is read; each finds
the seats it applies to at that moment or says why): a seat behind starting its reveal with a lineup spot empty (it is warned: "No lineup
for Ep 11 · Set your lineup first · Reveal anyway"), a seat still to play changing an open lineup with the playing seat's standings before
and after (the dashed square and the total move), and a free-agent pickup (Pick someone up, who goes, Waivers after); the recap link,
See the final and Share your night are rows of EXTRAS. Left as a note: a sheet's own scroll past its first view (a lineup sheet). Fixed on branch e3-fast the same day: the watch along was never shot (every watch frame since round
e3 was its Start sheet: lives-* too); a waiver guard claimed a changed mind with one castaway left ("undefined tapped"); the first
mark was packed with Ep 1's results push. Left, in two kinds. **Sheets a look could open** (reads: cheap, a `look --open` pass): the
lineup sheet's Stats tab and presets, How it plays and the rules, "How waivers work here", Past waivers, Everyone's moves, Watch the run
again, the Scores tab, what See the final / Ep 13 recap / Share your night open, the claim sheet from the game page, the bell's inbox
rendered, the hub; `-full` frames for the draft, the lineup sheets and Waivers; the standings grid scrolled to its first episodes.
**States the season never plays** (a run's own choices): the Forgetter at a mark inside its forgotten week, the Drive-by mid-binge, a
seat behind revealing with a short lineup (is it warned?), a seat changing an open lineup and the others' standings after it, a
free-agent pickup, the bots' own moves, the finale's watch along, the watch along with something scored, the couch talking, the game row opened, or for a seat behind or at its own pace from the start (every frame is 42:00 into a live airing), each frame's clock beside it (strict's Manage page says Ep 1 is open
"until Wed 8:00 PM" while its sheet says "locks Fri 1:14 PM": unexplained, not yet a finding). Size S (the opens), M (the states).

### From 461, still open (Next: worth doing, about a session each · Start a game)

**461. The design list from the Fantasy league's review on look frames (2026-12-11; .ui-atlas/review/e3-fast-looks/review.md, three
reviewers on 84 screens: 9 broken, 40 needs a change, 35 as intended).** The first review read off checkpoints (BACKLOG 459), after
rounds e3r and e3m. **Broken:** (1) own pace calls the season "Final · Drive-by won" while the Fan, behind, still has Ep 12 open, and
an own-pace seat's unwatched, unlocked weeks read as settled in everyone's standings grid (their scores move between marks: the Fan's
Ep 11 is -1 at the eve, +2 at the end); (2) the reveal's standings table colours seats by initial (Fan and Forgetter both orange,
everywhere else apart); (3) reveals don't end on the next move: the Fan's ends on "Reveal Episode 11" with that lineup short (revealing
locks it, unwarned; the Fan lost by 8.5 with two empty spots), the Tinkerer's eve on "Done" with two replacements owed, the finale's
never says who won ("You're 1st, 8.5 ahead"), solo's says "73% … so far". **Needs a change, the most-asked:** a waiver pickup lands
silently on the bench while it outscores the starters; the finale is never named on its eve or in the reveal button, with no stakes
line; a short lineup saves on the same yellow "Save" as a full one and the Fan got no reminder of empty spots from Ep 8; the Games tab's
chip says "Lineup set" with replacements owed and folds a finished game to "No firsts yet"; the draft card says "0 of 5" after Back
while the draft holds 3; the "Bench someone first" toast covers the row and stays after Save; the nudge preview names episode 2 after
Ep 1's save; solo still says "1st", "everyone" and "first come, first served"; "Weekly Lineup" for the game's name, "1 pts", tribe
**Broken items built as round e3f (2026-12-11, branch e3-fast; docs/design-round/e3f-spec.md, e3f-first-view.md, e3f-check.md; story https://claude.ai/artifact/YCeHpitbzKEVFKfQPdCesR, waiting on the user):** at its own pace a season waits for whoever is still to play (no champion, the waiting line, dashed provisional squares, "2 to play"), the reveal's tables keep each seat's colour, and each reveal ends on the move due; every look passes (own pace, strict, solo, bots). **The user's call, 2026-12-11:** your own row in a standings table stays the white plate, an exception to the No White Blocks Rule (DESIGN.md). **Open from the round:** the reveal's ending line in the caption face (capitals, wraps); the Games tab's row has no waiting line and calls a provisional week "best"; Nudge for one seat still to play and not another; a move skipped at the reveal's end not yet shown still on the strip; "took 1st in the finale" and the best night said twice; the blind draft's reveal (The teams) gives the Drive-by and the
Forgetter one orange, as the reveal's table did (the draft page sets no LookProvider: usePeopleLook there, as round e3f did the reveal);
starting a reveal with a lineup spot empty warns "No lineup for Ep 11 · Without one, Ep 11 counts for nothing" while the strip above it
says "2 of 3 starting" (look --open's reveal-short flow, the Fan at the eve): the warning's words for a short lineup, not a missing one. names like placeholders. **The watch along (its first review: it was never shot before):** its face strip is the cast, not your starters (yours are a collapsed "Your 3 starters · Ep 7" with no faces); "1st · 0.0" in every run reads as the season's place (bots' seat was 5th); nothing says where tonight's points come from or what each starter can still earn; solo at own pace still says "the couch" with a Couch filter; the computer player is nowhere; strict's Start sheet shows no game line ("locked at airtime: A, B, C"). The rest by screen in review.md. For the next E3 fix batch with BACKLOG 460, through a design round. Size M.

### From 460, still open (Next: worth doing, about a session each · Start a game)

**460. The move sheet for a seat behind in a game played together (found 2026-12-10 by E3's move-sheet check, left alone for the
next E3 fix batch).** **Fixed 2026-12-11 on branch e3-fast (dock.tsx):** with your week locked, the sheet leads with the open one ("Episode 8 · change it until …"), says the locked week's lineup, and under it the game page's row ahead ("Set Ep 8", without spoilers, its sheet over this one; Escape back); "Reveal Episode N first" only stands before a move still open. Every strict look passes (couch and bots, mid, eve, the moves nights; the Drive-by too). Left for the design round: the lock time said twice (the subtitle and the row). The Fantasy league at strict, the Fan watched through Ep 5 at mid-season: Tonight's strip says "Ep 8 lineup ·
Locks Thu 9:03 PM · your lineup carries over", but the sheet it opens says "Your moves · Episode 6 · change it until you start watching"
(own pace's words, for an episode that aired and is locked for everyone) and offers only "Reveal Episode 6 first", never the Ep 8
lineup without spoilers that the game page's row ahead opens (`look --mark=mid` on fantasy-couch-strict, behind-4-move-sheet.jpg; the
six-way replay the same night: the Fan at mid and at the eve in both strict games, couch and bots, the only checks that failed). **The Drive-by too (2026-12-11, the moves-night looks: `look --mark=ep7-moves` and `ep12-moves` at strict, couch and bots):** on the night of a move, whoever is behind gets it, not only the Fan: the Drive-by (watched through Ep 0 at Ep 7, through 7 at Ep 12) is offered "Reveal Episode 1 first" and "Reveal Episode 8 first", so the binge archetype can't set a lineup without the reveal either. Why
it wasn't caught before: the driver read the first `[role=dialog]`, and Tonight keeps the reveal's dialog mounted, hidden, ahead of the
sheet, so every run's move-sheet words read as "" and its checks never ran (fixed on branch e3-fast: `[role=dialog]:visible`). The
lives-* runs' move sheets were never checked either: worth one `look` per mark there before their story's claims rest on it. Size S.

### From 459, still open (Next: worth doing, about a session each · Start a game)

**459. Faster E3 runs at the same confidence (the user, 2026-12-10: "there must be some way to speed up the replays while keeping high
confidence in coverage ... at this rate we'd get a game or two done a day").** **(1) and (2) built 2026-12-10 on branch `e3-fast`
(not merged; PLAN-e2e-games.md, "Faster runs at the same confidence"): `look --mark`, `run --from`, `plan [--go]`. (3) and (5) built
the same day: `e2e-serve.js`, waits on the page's own markers, sessions kept, no embedding in test seasons; a seat's look 72 s to 20 s,
a replay to Ep 7 about 15 min to under 3. Left: (4), the season by writes (now the smallest gain: an episode plays in about 15 s). Proven 2026-12-11 on a second base (the Survival pool, `--name`) and by a three-reviewer round on look frames from the planner's own big-redesign plan (PLAN-e2e-games.md, "The gap closed"; its findings BACKLOG 461, its gaps 462).**
A 13-episode run takes about an hour (three at once on
one dev server), and every fix replayed whole seasons. In order: (1) **checkpoints at the marks**: each run saves its zt rows (the
league, the season copy, memberships, marks, results) at each mark; `look --mark=<mark>` restores one and re-reads it, so a
screen-only fix is confirmed in minutes, not a replay; (2) **a change-impact planner** (`e2e-play.js plan`): `git diff --name-only`
against the map of what each case and check reads (docs/UI-REVIEW-MAP.md, the Atlas): screens only → looks from checkpoints; waiver
code → the waiver cases; engine or scoring → the full replay of the bases it touches; (3) **a production build for runs** (its own
NEXT_DIST_DIR and port, never beside the user's dev server: memory dev-server-running): no on-demand compiles, fewer flakes;
(4) **the season by writes, the browser for the human path**: the season generated headless by the explorer runtime
(`gameplay-bench.js execute`) and put on the real routes as zt rows; browser moves and guards at couch own and strict, solo and bots
by writes plus looks at the marks; (5) **waits and extras**: wait on the page's own markers, not fixed sleeps; motion off for shots;
no research embedding in test seasons; weekly full-page shots only on a failing check. The six-way replay stays the step's final gate
(or an unattended campaign: Chunk 4A's runner). **Built for reuse (the user, 2026-12-10: "lots of reusability: quick tests, small redesigns,
big redesigns, engine changes, etc.").** One toolkit, one entry point a kind of work, all on the same checkpoints and planner:
a **quick test** (one game, one seat, one mark or state: restore and read in a minute, any base, shows or sports); a **small
redesign** (the marks and seats the diff's screens appear at, both views, the touched surfaces' checks); a **big redesign** (every
mark and seat from checkpoints, both views, packed for the three reviewers); an **engine change** (the planner's full replays of
the bases the rule touches, then the six-way gate); and a **new game or base** (the dry run, the first six-way pass). Every mode reaches every surface a game touches, both views, for the reviewers
to judge and redesign (the user, 2026-12-10): Tonight, Your moves and the move sheet, the reveal and its recap screens, the Games tab,
the game page and its sheets, notifications and pushes, Start a game as a flow, the watch along while an episode airs, and the reveal for every seat. Each says
what it ran and why, and what it didn't run and why, so a result's coverage is never assumed; usable by the design rounds, the
bench and the explorer alike (no second harness). **What doesn't change (the user, 2026-12-10: "will this plan still have the ai
subjectively view the pages ..."):** every game still gets its three reviewers reading every seat's real frames at every mark against
docs/UI-REVIEW-RUBRIC.md through the archetypes (the economy ledger included), and its findings still go through a design round
(Intent → PFD → Impeccable) and a story for the user; checkpoints let those reviews read fresh frames after each fix. Size: (1) M, (2) S-M, (3) S, (4) M, (5) S.

### From 452, still open (Next: worth doing, about a session each · Start a game)

**452. The Survival pool's design list (2026-12-08; .ui-atlas/review/e3-lives/review.md, five reviewers on the confirmed runs;
PLAN-e2e-games.md E3).** The pool works (every objective check passes: below) but reads as the lineup's game. For its design round,
through the three skills, in this order:
1. **The end in the pool's terms (broken today):** Final, Tonight's finished card, the reveal's end line and the standings at the end
   say it in best-streak "pts" ("By -1 pt", "Tied for 1st" beside the header's "tied 2nd", "led all season", the champion "10 in a row"
   above two "11"s); every rank is "–" once everyone's out. Say who lasted, when each went out, lives left, the tie rule (last to go,
   then best streak): season-story.ts howTheyWon/finishLine for a pool.
2. **Being out:** a strict seat out gets "All set · streak 0" and a strip whose tap does nothing; nothing says when you went out or that
   the buyback was spent; three different ranks on the header, the standings and the reveal.
3. **Lives as lives:** the reveal's pool slide never shows a life lost ("6 STREAK OVER" when the real news is 1 life left, still in);
   hearts and the streak as figures on the pick, not words in a sentence; the standings' big number is the best streak while the order
   is survival (reads as a wrong sort): show what the order is by.
4. **The pick:** the game page's six faces may not hold your saved pick; "never" under every face as the guide stat before results;
   the sheet's Save lit before a face is chosen (the page's names it: "Pick Angelina"); the strip opens a one-item list ("1 to do · Do
   it") instead of the pick; the sheet titled "Your moves", "Not someone you've used" beside the page's cycle rule.
5. **One lock form:** strict's strip "until it airs" beside "Locks Wed 10:33 AM"; a seat behind at own pace reads four phrasings.
6. **Before results:** the standings rank an unscored tie "1" with a big "0" each (the lineup's e3r answer: no places until scoring).
7. **Solo (decided, BACKLOG 451):** "Final · You won", a podium of one, "4 PTS": say "lasted 9 of 13 · 7 of 9 picks stayed".
8. **The computer player:** "Final · Ada won" with nothing saying Ada is a computer player (e3r §8's form).
9. **Start a game:** the setup never shows the lives or the buyback; strict's Start lands on the Games tab, own pace's on the game page;
   "Survival Pool" (the base's kind) in a strict toast.
10. **Own pace's reminders** offer airtime ("Ep 2 airs in about 2 hours · Make your pick") for a pick that waits until you watch.
Size L (a round).

### From 451, still open (Next: worth doing, about a session each · Start a game)

**451. What round e3r left (2026-12-08; docs/design-round/e3r-check.md, "Open").** Listed by its one check, not chased: Tonight's order
(the strip under the ruler, above the episode card, as e3r-spec.md §1 has it; today the Start card sits between them before the first
episode); the ruler's faces (four at one tick stack with a "+1", neighbours overlap at the end: progress.tsx Ruler); the grid's PTS column
of 0s before results; reveal.tsx's 94 font sizes off the type ramp and one overshoot easing (a type pass of the reveal); the waiver pick
sheet's range slider (two candidates fit above Save). **The user's three calls, decided 2026-12-08 ("I agree with all three"):**
(1) **strict gets a weekly recap behind "I watched it"**: a strict seat is asked the show's existing "Seen it?" once results are in, and
answering opens the same full-screen reveal own pace gets (never shown unasked: strict means moves lock at airtime, not that everyone
watched live): to build, its own step, the pool's reveal included; (2) **pill tabs are an exception to the No White Blocks Rule**: the
selected tab stays the white pill (DESIGN.md, the rule's text); (3) **solo's yardstick reads "N% of your best lineup"** as built, and other
games say theirs in their own units the same way ("right on 9 of 13 picks", "lasted 9 of 13"). Size M (the recap). **(1) built
2026-12-08 (9aac8c14):** seen-it.tsx resultsAsk, above the Start card, once the episode has ended; the E3 driver answers it at strict
and shoots the reveal (both strict pool seasons: 3 of 3 reveals through "Seen it?"). Watchers' own "Seen it?" still sits under the
Start card (Tonight's order, above).

### From 442, still open (Next: worth doing, about a session each · Start a game)

**442. A sport's Start a game: B5's five choices and what its last look left (2026-12-07).** Built in B5 (story
https://claude.ai/artifact/CNhhiJ1JHpiUzLtpBhE7A4; PLAN-create-a-game.md's B5 line; page spec design-round/create-a-game-b5-spec.md). **Decided:**
the user took all five recommendations ("ill take your recs"; the plan's decisions 41 to 45): six squares; the matchup team's season
first (**built**: Every Patriots game, their wins as the season call); the team first on a sport's draft; no heart on This game's setups;
the engine's noes logged (443). Found while building 42: `/api/sports/own` (the season call's read) answered 500 on the local
rfl_castprops dev server, so the wins square, which needs it, wasn't shot; the Every game square shows without it. The choices were: (1) This game's squares six as b-menu draws them (built, recommended) or eight with a game-night draft
and the most of a stat (the page spec's list); (2) the season chip on a matchup: the league's season games (built) or the matchup team's
Every Eagles game and Eagles' wins first, opening on its games (recommended); (3) a sport's draft: the team first (decision 8, built,
recommended) or scoring first as e-stats draws it (both checks asked); (4) no heart on This game's setups (built, recommended: a made
game isn't a catalog game, as decision 39) or saving made games; (5) the engine's four noes logged as engine work (recommended): your own
moments in a sport's draft (431), which games as checkboxes, a pick'em tiebreaker, another line on a player's line. **Listed, not
chased** (DESIGN-PROCESS.md's one confirming look): Your own on This game opens on its one game but defaults to Asked each game and says
"Game 1 to the last game"; SportPick under the spoiler shield opens with every player folded and a white Pick / Stats switch (app-wide,
near 350); a sport's team part draws "?" seats; the line's preset can read a held game's numbers (the note and bars don't); the season
chip's squares share three faces (B1's drawing); chosen stat columns aren't sorted first; Make a game's own words ("Calls close at the
start", "for Jones"); 20 and 21 px sizes off the ramp. By design: the live view's Make a game and On now keep round 20's sheet (the
sports watch along, its rebuild a step of its own); Squares and Your own on a league's This game hop to the team's games ("Getting
games…", Back to that sheet). **For B6's walks:** check-make-game.js, check-player-spans.js and walkthrough.js tap `[data-make-door]`
on a game to come (now `[data-start-door]`) and `[data-open-row="start-game"]` (gone); story-create-sheet.js's bb* frames shoot today's
doors and SKIP from now on. Size S.

### From 438, still open (Next: worth doing, about a session each · Start a game)

**438. Start a game's pictures and limits: B3's two choices and what its last look left (2026-12-07).** Built in B3 (story
https://claude.ai/artifact/DcdXGpG87Di2asHti17rBs; PLAN-create-a-game.md's B3 line). **Decided:** (1) the episodes left as a third limit, **built** (the user, 2026-12-07: "1A"; the plan's decision 34; frames p31, p32); (2) Ways to bet
as built (the user: "2A"; decision 35; the engine work is 439). (1) was: **limits by the episodes left:** with two episodes left
you can set 5 lives, knockouts every 4 or a race to 100; decision 14 limits by the couch and the cast only. Recommended: add the
episodes left as a third limit (Lives and Every how many stop there, "The most: 2 episodes left"); else keep decision 14 and let the
picture and caption say it, as built. (2) **Ways to bet on a betting pool:** the mock drew A stake on each guess beside the bank; in the
engine a stake (and double or nothing, a pot, a lone answer, a jackpot) replaces the bank, so the build offers only what keeps it (Parlay,
Build a ticket) and the rest stay under More rules › Bets. Recommended: keep it; the other way is engine work. **Listed, not chased**
(DESIGN-PROCESS.md's one confirming look): the sheet's sticky header cuts content with no edge (the Sheet, app-wide); a stepper low on a
level can change a picture above the view (only the draft's ways scroll it back); d-scoring's list of the show's moments with − and +
isn't on the Scoring level (The show's points stays a row; B0's editor is the maker's Scoring page); the cap's prices are the mock's
sample and keepers are silhouettes; on a merged season One from each has one tribe to ring, and a shake-up marks only a stage whose start
is known; a caption can repeat the summary (the copy pass); d-stages-minis isn't shot (mini-games open their own sheet); Last one
standing, Together and Most worth are dimmed with the engine's reason on a fantasy league where the mock drew them playable.
**For B6's walks:** check-draft-control.js reads the old way words ("By turns", "Everyone picks their own"); a part's level ends in
Start, not Done (`data-gallery-done` is gone). Size S.

### From 955, still open (Next: worth doing, about a session each · Texans at Eagles, watched by real phones (2026-12-24, 8 to 11:30 PM; 950 to 959, 963, 964))

- **955** The app closes itself (the user, 2026-12-24: "PWA have a stubborn habit of managing itself and closing on its own, is there anyway to solve this?"). A web app can't ask a phone to keep it, so closing shouldn't matter. **Built 12-25** on `closed-app`, in three parts (`src/lib/resume-page.ts`, `src/new/last-page.tsx`, `src/new/in-hand.ts`, `src/new/sports/kept-game.ts`): (1) from its icon the app opens on the game or the episode you were watching for as long as it's likely on for you, on your own clock too, where any other page has 20 minutes; its x and the phone's back go Home, nobody's taken back to what they closed, and a push that's tapped wins. (2) What was in your hands is there: half a line typed, Score it's words, the look or the sheet that was open, how far back you'd read; and how far down any page the icon goes back to. (3) A game's drawn from the last answer the phone had of it before anything's asked for, at your own moment of it, never past it. Checks: `tests/resume-page.test.js`, `scripts/dev-test/check-watch-reopened.js`. Left: a real phone's try; whatever a phone does of its own accord (956).

### From 850, still open (Next: worth doing, about a session each · Talk as one conversation (2026-12-23, branch `talk-round`; 850 to 859))

- **850** The build, in six slices. 1 to 3 are live (5.8 and 5.13). 4, the one Chat, has the user's yes and goes up in 5.21 (RELEASE-TALK-4.md); then 5, answering, and 6, the notes. [L]

### From 778, still open (Next: worth doing, about a session each · The show library (2026-12-23, branch `show-library`; 770 to 779; [PLAN-show-library.md](PLAN-show-library.md)))

- **778. Somebody who leaves and comes back: built, not released** (2026-12-24, branch `returns`; [PLAN-returns.md](PLAN-returns.md), "As built"). The user said yes to the plan's five
  answers (December 24, 5:38 PM); to go live December 25. After it's out: look again at the library's seasons held for it (The Circle 8, Love Island USA 8, Beast Games 3, All Stars 11), each with its comeback named in its rules.

### From 590, still open (Next: worth doing, about a session each · Sports)

**590. The game-type plan's lane 6 (sports): what its first part left** (the sports lane, rfl-sports-l6, branch `redesign-sports`,
2026-12-20; numbered high so lane 1's new items and this merge as a union; docs/PLAN-game-types.md lane 6; the round
docs/design-round/l6-glance-spec.md, -first-view.md, -critique.md, -pfd-eval.md, -cold-read.md; frames .ui-atlas/stories/game-types-sports/).
Built in part 1: a sports game's glance words (lib/sports/game-glance.ts `sportGlance`, `matchupWords`; tests/sports-game-glance.test.js)
on the league's Games tab (a sport's Tonight), Home's Games sheet (logos, the move when due, a matchup's picks as one line) and Home's
sports rows (one-game picks folded a row a matchup; question games no longer left out); the watch along's kicker never "N playing";
`seats` on a sports result (CARDS_FORMAT 6). Left, in order: (a) **the bell and push** for a Pick'em and a Call it (the spec's table: picks
open, one pick left, "Results ready: Week 12 picks" while held, the result only with the shield off); (b) **Show in a held row's slot**
(asks first, as the matchup's Show the score); (c) **the Pick'em page while held**: Standings as who's in with "7 picked" each, no
"T1" and no zeros (the spec's verdict on the page); (d) the states the world doesn't reach: a week before its first lock, the week over
(won, tied, lost), archived; and casey's watcher line on Home (spec: "Jordan leads · 1 point ahead of Alex"); a world variant
(BACKLOG 554's ask too); (e) a live score in the results read, so a shown live Call it says "You're winning · Eagles up 4" off the
matchup (it says "under way" today); (f) the watch along frame (the shots script's tap into it is flaky); (g) S3 Season league
(head to head and lineups with stat lines and projections: BACKLOG 472's direction), its rule line cut mid-word on its page ("(1 QB, 2
WR, 2 RB, 1 TE, 1."); S4 categories and roto, S5 squares, S6 to S9; (h) the league's mark for a season league's row before its draft (it
keeps the stadium art); (i) the user's three choices in l6-glance-first-view.md (no place while anything's hidden, "hidden" as the glance
word ahead of BACKLOG 556, "up 4" without "points"). [L · sports lane]
**Part 2 (2026-12-20, e92b9ae9 on):** built the race graph (src/new/sports/race-chart.tsx, lib/sports/race.ts; l6-graph-shape.md) on the
Pick'em page and a sport's season page; (c) the Pick'em page while held (Standings says who's in, "7 picked" each); one name a game
(play-name.ts `sportsGameName` on Home's rows, the league's Games tab, the results read); the main session's picks on (i) ("hidden" on
the pages too, "game score hidden"); Home's sports rows with logos or the league's art; (h) in part (a season league before its draft
off Home's rows). Left, in order: **the type pass** (lane 1's roles in DESIGN.md, not on `redesign` yet: merge, then every sports
screen); (a) the bell and push; (b) Show in a held row's slot; (d) the states and a world variant, with the fixture's kickoffs at real
slots (1:00, 4:25, 8:20 PM: "next locks Tue 7:43 AM" today); (e); (f); **the season graph on a real render** (needs a season with
weeks played: S3's world; unit-tested only); **a week's place mid-week on glances** (the results read has no seats until the engine
scores the whole week, so Home says "0 of 2 right" where the page says 4th: count right picks over the viewer's shown finals for each
seat on the server); the show side's `YourSeason` draws yours in your colour, the race graph white (the main session's to raise); then
(g) S3 to S9. The check's leftovers (l6-graph-critique.md, -pfd-eval.md, -cold-read.md): one wording for a season league's state across
Home, the tab and the sheet ("Start the draft", "Live now", "NFL 2026"); the league card's "1 of 6 this week" against Home's count
("All your picks"?); the outlook line's reason ("Sam picked the same as you in every game left"); the finals folded whenever the
graph shows; the league tab's ✗ marks over "you 3rd" on two results rows; a tap hint, if the user wants one.
**Part 3 (2026-12-20, d2455ffe to the hand-off):** the season graph on a real render (E3's taped NFL season, head to head, Week 9: inside
the season card, Wins | Points); a week's place mid-week on the glances (results.ts counts right picks over settled finals); the main
session's notes (logos a step, swatches, "You", the opponent's lineup all week: lockedMatchup `open`, shows too). Left, in order:
**the type pass** (lane 1's roles not on `redesign` yet); (a) the bell and push (push-events.ts and the hourly sports job: one push
at a Call it's final, one at a week's last final; held lines by default, user_settings.hide_sports_scores and sports_shown decide);
(b); (d) with the fixture's clock (the tape run's restore shifts times by minutes: "Tue 11:02 PM"; a whole-day shift in
run-checkpoint would keep real slots); (e); (f); a points-only season's graph on a render (the tape run is head to head); **Hide
starters until the episode starts** as a control in the new Start a game and the game's Settings (only classic setup has it:
teams-draft-section.tsx); (g) S3 to S9. The check's leftovers (l6-p3-critique.md, -pfd-eval.md, -cold-read.md): the season grid's
"Dashed:" key with no dashed cell, a seat behind's week drawn as settled Ls and "Beat Fan" as final (game-page-parts.tsx SeasonGrid,
shared); a lit season line lighting its grid row; surnames under the 18 lineup faces; the outlook's reason for "can't finish 1st";
one status word for a season league (part 2's); the field's lines and swatches all one grey (a tile colour at 45%? the user's);
the W-L grid opening at Week 5 with no sign it scrolls. tests/game-week.test.js fails before this lane's change (jiti can't parse
moves-run-store.tsx: lane 1's).
**Part 4 (2026-12-20, 7f248ffe to the hand-off):** (a) the push and the bell's line at a Call it's final and a week's last final
(game-pushes.ts; scripts/dev-test/sports-push-check.js [--send]); (b) Show in a held row's slot; the main session's season notes (Points
and On bench, the stat line, the axis number) and the race graph's elbow leaders; one check and its batch. Left, in order: **the type
pass** (the merge of `redesign` was refused in the lane's permission mode: the main session said continue without it; the user's call,
notes.md says if it's allowed, else it waits for the main session's merge the other way; the before frames are shot at 1746edea); (a)'s rest: picks open and one pick left (check db/reminders.js first:
it may already remind a sports week's picks a day and two hours before), a week's push on a render (unit-tested only: the world's week
isn't over); the check's leftovers (l6-p4-critique.md, -pfd-eval.md, -cold-read.md): one form of Show everywhere (the Scores strip's
eye, the Results eye-off), one "Show all" when Home's block holds several, a neutral bell icon for a game's end (a trophy on "You were
wrong"), a way to hide a game again, the race labels' couch colours against grey lines (the cold read's first miss; part 2's choice);
(d) with real kickoff slots; (e) a live score in the results read ("under way" after Show today); "Hide starters until kickoff" (sports; "until the episode starts" for shows) as a
control in the new Start a game and Settings; (f); (g) S3 to S9.
**Part 5 (2026-12-20, b2be2439 to the hand-off):** one form of Show everywhere a score is held (scores.tsx ShowButton: the eye and "Show score" / "Show all N", asked first, a toast with Hide again; the Scores strip's eye its compact form); several held rows in a block share one head (glance-words.tsx HeldHead: "NFL · scores hidden · Show all 3"; Home's sports card, the Games sheet); a live matchup's head carries Show once; the Results list's held rows lose the eye-off mark; a flag in the bell for a sports game's end (sportsFinal); (a)'s rest: picks open, a pick left and a Call it due (pick-pushes.ts, from the hourly job; db/reminders.js never reminded a sports week's picks); (e) live scores in the glances ("You're winning · Eagles up 4", "5 picks · Eagles up 4"); Hide starters until kickoff / until the episode starts in Start a game's More rules and the game's Settings. Left, in order: **the type pass** (still waiting on the merge of `redesign`: the user's call); the check's leftovers (l6-p5-critique.md, -pfd-eval.md, -cold-read.md); (d) the world's other states with kickoffs at real slots (its times are now ± hours: "locks 4:48 AM"); a week's final push and a pick-left push on a render (the world's seats have every pick in: sports-push-check.js --picks --join=alex makes one Call it due); Settings' sports words ("Changes start with Episode 12", "a window every episode" on a Season league); (f); (g) S3 (head to head and lineups with stat lines and projections, BACKLOG 472; names under its lineup faces; its rule line cut mid-word), then S4 to S9.
**Part 6 (2026-12-20, 3de2b2ba to the hand-off):** S3's week as one table with surnames and numbers (PairStrip), projected totals
and the state line's projection, the matchup sheet's projected rows and stat lines (Projected | Actual and the tick once a week with
projections is played), its sublines in a sport's words; Settings' football words (the lock at kickoff, the bench line, the waivers
line, "Changes start with Week"); the main session's two notes (the bell's join name, "+1"); a live total's running points; the game's
sentence cut before an open bracket. Left, in order: **the type pass** (still waiting on the merge of `redesign`: the user's call); the
check's leftovers (l6-p6-critique.md, -pfd-eval.md, -cold-read.md): the sheet's Show in a held week, the bench's "season pts" (a lens
label; check a held viewer's bench counts only through their mark), a sticky "Projected" label, stat words in one vocabulary ("rec",
"INT"), names in condensed caps on the sheet, the sheet's whole frame (sports-types-shots.js scrolls the page, not the sheet), "Show Wk
9's results" saying what it shows, the Week 9 plate's "Beat Fan" beside Fan's held week, the frozen-at-kickoff projection (Sleeper's line
may move mid-game; today's read is the latest); the Actual lens, the tick, live dots and the hidden hatch on a render (the taped season's
projections move to the next week as one ends: a mid-week checkpoint or a world with a season league played); the opponent's kickoff in
the sheet (LineupMove.games is yours only); (d) the world's other states with kickoffs at real slots (its games are timed from now:
league-story-world.js `at`/`today`; a slot clock means a whole-day shift); a week's final push and a pick-left push on a render; a live
call's half and stat-leader standing (not in the glance's score); (f); then S4 to S9. tests/game-spec.test.js's "every league in the
local database" fails on the tape run's league (a settings field the spec doesn't know): before this part, not this lane's code.
**Part 7 (2026-12-20, 35afaf0d to the hand-off):** the part 6 check's leftovers (box-score stat words, a pair on the same
stats, a played week's real lines, caps names, the chevron, the sticky label, the bench by lens, the held sheet's Show, the yellow
Show, "Set Wk 9's lineup"); a week an opponent still plays at own pace as a lead ("Ahead of Fan · Not final"); the main session's four
notes; one check (31/40, 78/100, 29 misses) and its batch. Left, in order: **the type pass** (still waiting on the merge of
`redesign`: the user's call); **S3's live week** (the shape's l6-p6-s3-shape.md: points so far, "You lead by 13.2 · 5 of your 9 still
to play", live dots, Actual per player with his kickoff / live / final): the view has no lines for a week being played (the tape at
ep10-day: `early` null, castWeeks through Wk 9, `stats` last week's), so it starts with the data (each game's lines as it ends:
StatsLogic's early lines for a slate's week); the tick at a projection on Actual needs projections kept per week (frozen at kickoff;
today's read is the next week's only); the hidden-starters hatch on a render (turn it on in the tape's Settings); records that count
a week an opponent can still change (Tinkerer 8-1 on the sheet, Fan's page 1-7: the engine's table; the check's P1, part 7 made the
chip and the words a lead); the reason for a starter's 0 (bye, out); the Show's ask naming the lineup (it asks first; check its
words); the check's other leftovers (l6-p7-critique.md, -pfd-eval.md, -cold-read.md: a projection's weight, the bars' key, Yours is
white, a pair's chevron opening a compare that may draw a held week: verify); (d) the world's other states with kickoffs at real
slots: the app has no clock to set, so real slots need either a whole-day shift with a browser and server clock, or the world's
to-come games snapped to the next real slot and its finals to the last (the live one keeps its minutes); a week's final push and a
pick-left push on a render; (f); then S4 to S9.
**Part 8 (2026-12-20, 1362c43f to the hand-off):** S3's live week (the stamp's game states, the view's weekLive and weekBegun, the
block and the sheet counted as played, the held week under way with one Show), the Show's ask for several games, a bye on the
pair and the total; one check (29/40, 76/100, 22 misses) and its batch. Left, in order: **the type pass** (still waiting on the
merge of `redesign`); a projection frozen at kickoff (not in the data: keep a copy of each week's Sleeper read at its first kickoff,
a table and the hourly job, so a played week keeps its tick); a game kicked off after you showed the week reads held (guard.ts
shownBegun wants every begun game shown: Show again, or count a seat locked in for the week as shown for its later games, the main
session's call); the compare from a live pair has no this-week bar (castWeeks counts results only); the check's leftovers
(l6-p8-critique.md, -pfd-eval.md, -cold-read.md): the live starter's row below the first view, "Change your lineup" above the
pairs, the bars' white-for-yours-where-won, "Show all" not saying what it shows, a stat line's three parts not adding up to the
points (by design: the three that score most), no word for a week clinched; records that count a week an opponent can still change
(the engine's table: the main session's call); the hidden-starters hatch on a render (turn it on at ep10-moves) and a hidden
starter appearing at his own kickoff (lockedMatchup hides the whole side until the week's lock); (d) the world's other states with
kickoffs at real slots; a week's final push and a pick-left push on a render; (f); then S4 to S9.
**Part 9 (2026-12-20, c44f5731 to the hand-off):** the main session's two calls (a week's Show covers its games still to kick off:
"Show Wk 10"; each starter's points on the page's table, the projection before kickoff); clinched and "you need" in the live line;
who's on now at the sheet's top (a tap scrolls to his pair) with the lineup's door beside it; one bar colour a side; the compare
from a live pair with the week so far; secret starters shown at their own kickoff; a week's projections kept from its first
kickoff; the redesign world's football at real slots; one check (30/40, 77/100, 21 misses) and its batch. Left, in order: **the
type pass** (still waiting on the merge of `redesign`); a played week's tick (projections per week in the view: castProjections is
the next week's only; the kept copy now exists to read); records that count a week an opponent can still change (the engine's
table: the main session's call); the check's leftovers (l6-p9-critique.md, -pfd-eval.md, -cold-read.md): muted grey meaning three
things (a pair's lower, a projection, the sheet's live numbers drawn light), Fan's held page offering "Change your lineup" while
the sheet doesn't (own pace's move list against the clock's someOpen), the bench in Projected louder than the starters, crowded
rows (a number beside a points figure, "C. MCCAFF…"), a stat line's three parts not adding to the points (by design: the three
that score most), the season table's "of 126.6" against the head's "97.6 proj"; the tape's live points equal a game's final (its
stamp: a game being played has no box score on the tape); (d)'s rest on the redesign world (real slots built, unshot: before the
first lock, the week over won/tied/lost, archived, casey's watcher line); a week's final push and a pick-left push on a render;
(f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 10 (2026-12-20, 268c735e to the hand-off):** part 9's leftovers (grey a settled pair's lower alone, projections in upright
plain figures, the jersey number under the name, a quieter bench, one lineup rule for page and sheet, the table's projection
without byes), the main session's eye-slash in a held row (and its Show named, "Show Broncos D/ST"), Your team's stat line by its
week, the race chart's swatch retired for both lanes (the face carries the link); one check (31/40, 80/100, 20 misses) and its
batch. Left, in order: **the type pass** (still waiting on the merge of `redesign`); a played week's tick (projections per week in
the view: a server read of sports_cache 'sleeper:frozen:nfl:<season>:<week>' for the week the sheet opens, and a field beside
`projected`; not small); records that count a week an opponent can still change (the main session's call); the check's leftovers
(l6-p10-critique.md, -pfd-eval.md, -cold-read.md): Your team's "39.2 of 11.7 proj" (season points over a week's projection), nine
red dots in a busy Sunday, the season table's "SET" while live and "of" under a record, "On now" mixing both sides, unexplained
"SET" / "Locked" / "Both set", the bars' key, a hidden opponent's rows without a chevron, fractional projected stats ("1.5 pass
TD"), the sheet's subtitles wrapping a word; the tape run's held Broncos D/ST after a week's Show (week-moment posts its later games
too: check why one game stays held); (d)'s rest on the redesign world (real slots built, unshot: redesign-map-world.js needs world
variants for before the first lock, the week over won/tied/lost, archived, and casey's watcher line); a week's final push and a
pick-left push on a render; (f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 11 (2026-12-20, 28d4b24e to the hand-off):** (d) done: redesign-map-world.js --phase=before|over|tied|archived (pickem-week-world
at real kickoff slots), each shot at 390 with the pushes on a render; one deadline for picks left (your first unpicked game's lock),
your move first on the league's tab, a held week's plate, no Join on a finished week, the week's name once over and in the pushes, a
tie for 1st, a settled result row, Home's archived flag, joins soonest first; part 10's leftovers (no week projection under season
points or a record, no next column while that week is played, On now yours first); one check (28/40, 76/100, 22 misses) and its
batch. Left, in order: **the type pass** (still waiting on the merge); a played week's tick (part 10's note); records that count a
week an opponent can still change (the main session's call); the main session's calls: a finished sports game leaves Home's Games
sheet and casey's tab (the spec gave both a result row; the sheet's rule says a sport's leave when over), archiving takes a game's
picks out of "Your picks this season" (8 of 16 to 3 of 8: results.ts's rule); "Settling" for days on Eagles at Jets' 1st-half
question once final (the world's part.h1 never settles: check the settle step's read of the quarter lines); sam's held bell (four
"waiting" lines, no Show, one flag icon for right, wrong and held); "On now" by side unverified on a render (a moment with both
sides on); "Your move"'s lock cut at 390 ("Wed 1:0…"); a held finished week's "all 7 picks in"; part 10's carried (nine red dots,
"SET" / "Locked" / "Both set" unexplained, the bars' key, a hidden opponent's rows without a chevron, the sheet's subtitles
wrapping, the tape's held Broncos D/ST); (f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 12 (2026-12-20, 89bdac26 to the hand-off):** the main session's two calls (a finished sports game keeps its row on Home's Games
sheet, its result or "results hidden", until archived: couch-joins.ts `played`; archiving keeps a game's picks in "Your picks this
season": results.ts flags `archived`, game-glance.ts listedAndRecord); "Pick 3 more" (moveWords) so a lock fits at 390; the held
standings' counts and "Who's in"; the bell's held line (an eye shut, "hidden", a matchup's folded); S4 on the page (categories-view.ts
on the game view, cards format 7; sports/categories.tsx: head to head's strip with a white rule over yours and Every category's
two-sided bars, roto's place in each category and everyone's table; Your team without points; roto without the grid of zeros;
scripts/dev-test/sports-cats-world.js, the explorer's runtime on the real routes); one check (27/40, 78/100, 29 misses) and its batch.
Left, in order: **the type pass** (still waiting on the merge); **S4's glance views** (Home's Games sheet row, the league's tab, the
bell, the reveal: the catalog's "Winning 5 of 9 against Riley", chip "5 of 9"; roto's "2nd · 41.5 roto points"; sportGlance has no
categories shape) and S4's other states (before the draft, the end, archived; a live week's categories: the engine scores a week once
its lines are in); the check's leftovers (l6-p12-critique.md, -pfd-eval.md, -cold-read.md): roto's head "17 pts" (shared head words:
"roto points"), the record's unit under You ("20–15–1" in categories; Ann's "21-15" drops its tie, the grid's record wraps), "Everyone
in this game · Their points each game" for a categories game, "First kickoff" for basketball and baseball, "G 4" beside the card's
"Game 4", a finished held game's "HIDDEN 8:20 PM" reading as a kickoff ("Final · hidden"), "Show all" against "Show scores", "You +3"
under the couch's faces on a held page, the Games sheet's other-week rows (Jets at Giants under Week 12; "5 picks" with four players),
a week's three bell items in one; the archived world fails to build at some clocks (sam's Call it refused: "That game has started")
so the tally fix is unit-tested, not shot; "Pick 3 more" unshot (the before phase); a part's question ("Who scores more in the 1st
half?") stays "Settling" on the redesign world because its fake finals carry no play log (a part is scored from plays; real ESPN finals
have them: a final kept without plays would stay "Settling" for good, worth a fallback to the period scores, an engine read: the long
checks then); (f); then S5 (squares), S6 to S9.
**Part 13 (2026-12-20, 4df9ff2a to the hand-off):** S4's glance views: Home's Games sheet row and sports row and the league's Games tab
say a categories game in categories ("2nd · beat Cy · took 8 of 9"; roto "3rd · 4 roto points behind Cy"; game-glance.ts catsWords,
results.ts catsOf, cards format 8); the page before anything's played; part 12's S4 leftovers (the plate's verdict alone, ties kept,
roto points, "First game", the others' middle, Everyone's row in stats); sports-cats-world.js links its show to its league (--link,
--shown, --events, --out); one check (28/40, 79/100, 22 misses) and its batch. Left, in order: **the type pass** (still waiting on the
merge); **the user's call**: a held glance against its page (roto Ann: row "Score hidden", page "1st of 3 · 23 roto points" through
her mark, "Reveal G 4"; recommended: the glance says the standing through the mark); **the bell's week result for a season-long sports
game** (S3 and S4: designed "Week 4 · Beat Cy · took 8 of 9", held "Week 4's result is ready"; needs a push at a week's last final in
the hourly job: game-pushes.ts tells only games of picks); S4's end and archived (the bench world's game reads a week past its last
game, so unreached: unit-tested); a live week's categories (the catalog's "Winning 5 of 9"); the check's leftovers (l6-p13-*.md):
"G 5" beside "Week 9" (the bench world's week word "Game"; real seasons say Week), Ann's ten lineup rows over the card (R2), the
lineup's letter tiles without names, "Show all" on one row, "Nothing of yours on this week" on Home while a team plays (the strip's),
How it plays' "contestant", the plate's caps sentence (the type pass); then **S5 (squares)**: the engine has SquaresLogic and the take
route (api/leagues/[id]/squares) but no game-view field, page, move UI or glance; the explorer has no squares adapter (make one on the
redesign world's football week through Start a game's matchup route, or add a bench adapter); then S6 to S9.
**Part 14 (2026-12-20, b7c004a5 to the hand-off):** part 13's named choice, as the main session decided it: a held Games row says your
standing through your mark (game-glance.ts: "Score hidden" only while nothing's scored through it). S5 Squares: the witness
(redesign-map-world.js --squares: Squares on Bills at Chiefs final, Eagles at Jets live, Cowboys at Giants to come; fake-espn.js serves a
play log, `drives`, so a final's quarters are read as ESPN's are); the game view's `squares` (lib/sports/squares-view.ts: the board and
digits from the game as it stands, the pays off your copy; cards format 9); the page's board (sports/squares.tsx, first while squares
are open); the move "Take your squares" (action-items.js kind `squares`, the hub's words); the Games row "6 squares · digits at
kickoff" (results.ts `squares`); "Squares" everywhere ("Score grid" gone); How it plays names the home and away sides; check-squares.js;
one check (27/40, 75/100, 26 misses) and its batch. Left, in order: **the bell's week result for a season-long sports game** (S3 and
S4, designed in l6-p13-s4-glance-shape.md; game-pushes.ts tells only games of picks; lazy-import the engine's reads in the hourly job);
**S5's live glance and bell** (the catalog's G "Your square 7–3 · pays at halftime" needs the digits and holders in the results read,
and a push at a pay: "Your square won the half"); S5's leftovers (l6-p14-*.md): the plate over a squares page says "4 playing ·
nothing counted yet" (say the board's lead), the matchup row "Eagles at Jets · 6 picks" doesn't count squares, How it plays' "period"
for a quarter (describe.js has no sport word), 30px cells under the 44px target (named in the shape), a team schedule's Squares (a
board a game) unwitnessed; pre-existing and seen again: a team season's game count said as the NFL's week ("NFL WEEK 3", "Game 12"),
"Reveal" beside "Show the score" and two yellows on a held page, "you T3 of 4"; then the type pass (still waiting on the merge); then
S6 to S9.
**Part 15 (2026-12-20, fd6d62ec to the hand-off):** the bell's week result for a season-long sports game (S3 and S4: game-push.ts
weekResultPush, game-pushes.ts tellWeek from the hourly job, results' `h2h`; witnessed on S4's world, S3 unit-tested only); Squares'
pushes (the final to everyone, held as finals; a pay to its winner who sees the score: pushSquaresPays in the hourly job), the live
square on a glance row, the matchup row never counting Squares as a pick; Squares' plate (the main session's two notes: the short rule,
faces in one row), the lock's time, a finished board first with its final score, "nobody's square"; the flag on sports results in the
bell; sports-push-check.js --world/--pays; cards format 10; one check (28/40, 80/100, 34 misses) and its batch. Left, in order: **S3's
witness** (the redesign world's season league never drafts, so no week scores: the taped season, sports-types-shots.js
--run=nfl-couch-own, or a drafted variant of the world); **a pay mid-game witnessed** (the world's live game is in its 1st quarter: a
variant past a quarter's end) and sooner than the hour (a live job); the check's leftovers (l6-p15-*.md): the held Home row behind Ann's
held bell names no week ("1st · lost to the middle": through her mark, Week 3; say the week, or "the middle" in words), the bench world's
"Game 5" beside the bell's "Week 4", a Squares row beside picks says nothing of your squares unless the score is on one ("5 picks" while
holding 22), the Half square's tag a word where the others are initials, the Final tile's white rule on rounded corners, the score card's
team names and WATCH ALONG in caps inside a card (the type pass), Watch along's yellow over Show the score on a held page, How it plays'
"period"; then the type pass (still waiting on the merge); then S6 to S9.
**Part 16 (2026-12-20, to the hand-off):** S3's week push witnessed on the taped season (sports-push-check.js --run=nfl-couch-own: Week 17 told to Tinkerer and Forgetter, held "Week 17's result is ready", shown once their Week 17 was shown); the shown line said the championship as "playoffs · you're 1st" where the page said "The championship · You won it": now "Week 17 · You won the championship" over "Fantasy football · beat Forgetter · 156.6 to 116.3" (lost: "You lost the championship · lost to Tinkerer"), an earlier round "playoffs round 1" and never the seed's place (results' `h2h.final`, cards format 11); the bell view waits for its list (sports-types-shots.js); redesign-map-world.js --quarter=N (Eagles at Jets in that quarter with a play log). Found, not fixed: **a seat behind on its own pace is never told a week** (tellWeek skips a read whose latest week isn't the week told: Fan and Drive-by got nothing for Week 17; with rule 2, tell them the held line and turn it into the result at their mark); **a Squares pay mid-game can't be settled by the hourly job** for most players: the results read (season-games.ts gamesHere) stamps live games only for a viewer who sees everything (liveAt: no mark), so a player hiding scores who taps Show on the game, the only one the pay is told to, reads no live score and no pay; the witness also needs sports-push-check.js to point live reads at the world's stand-in (live-lines.ts setLiveBase) and the world's live game a box score (liveLines drops a game with no lines). The check's leftovers judged, not changed: the Half tag ("Final" is a word too: Q1 · Half · Q3 · Final reads as a scoreboard's), the Final tile's rule (square top corners: the rule is the tile's own); left: the held Home row's week (catsWords' line has no room for the week at 38 characters: the line's place could go, the chip says it), How it plays' "period" (describe.js takes `periods.word`; gameRules never passes the sport's), a Squares row beside picks. Left, in order: **the main session's rule 2** (the user took it, 2026-12-20 10:40 AM): a sports lineup locks at each player's kickoff for everyone, whether or not they've watched; own pace and the shield only hide results (shows keep their own-pace lineups). The engine rule that changes: a sports game's viewer copy keeps the week's locks. Where it reopens today (state-logic.js): GhostLogic.rewindTo (~11120-11145) drops `locksAt`, `gameStarts`, `holdingGames` and sets `lineupsLocked` false, keeping only `honourShut` past `paceHours`; GhostLogic.lateCopy (~11011) sets `openPastAir`; applyAs (~11183) deletes `lineupsAt[playerId]`; playsOwnPace and lateWindow (~10952-10974) keep the window open until the mark passes; air-times.ts stampShownGames (101-116) strips a catching-up state's starts. The views: game-view.ts lineupOf's `sportLock` (~1313), shownGamesOf (~1359), toPlayOf (~1190: sports out); the words: this-week.ts ~410 and game-week.tsx 232, 909 ("Not final: Fan can still change theirs"), game-page.tsx 277 ("Set Wk 9's lineup" on a held week), dock.tsx's honour lines, your-move.ts's late lines; bold-sheet.tsx 202 already promises the rule. Records: hub-standing.ts builds a record from viewFor without game-view's `withoutResult` (the 8-1 against 1-7). About 15 edits in 10 files; the long checks after (it scores differently); then the type pass (the main session merges `redesign` first); then the mid-game pay (above); then a seat behind told its week; then the leftovers; then S6 to S9.
**Part 17 (2026-12-20, to the hand-off):** the type pass on every sports screen (DESIGN.md's two layers; decisions.md 'Lane 6 (sports), part 17'; the story https://claude.ai/artifact/6MAeinJoMtvqAWv9JPSxtk): game names in lists the card title, a kind under a matchup a row, group labels `type-label`, questions, team doors, player and seat names, the week plate's line and the play log read at normal width, buttons in sentence case (Watch along kept in caps), headlines italic; race-chart's floor number over its line (it met the first step's label on a long bank season: reasoned, not rendered). The session ran one part, as the main session's order said: it merges `redesign-sports` back into `redesign` and runs the named-styles step across both lanes, every lane paused. Left, in order: **rule 2** (part 16's map above, unchanged: GhostLogic.rewindTo, lateCopy, applyAs, playsOwnPace/lateWindow, stampShownGames; the views and words; one record on both pages; unit cases first; the long checks after), with it a seat behind told its week; then the mid-game Squares pay; then part 16's leftovers; then S6 to S9.
**Part 18 (2026-12-20, to the hand-off):** **rule 2 built** (581af5db; decisions.md 'Lane 6 (sports), part 18'; the story https://claude.ai/artifact/BdEKiRt5MnYVJnrRcKJ6oR): GhostLogic.kicksOff (a game scored by a sport's stats) keeps a seat behind's week's locks in its copy (rewindTo), opens no late window (lateWindow, lateCopy), keeps each set's time (applyAs); the honour window's per-player shut gone (honourShut, LineupMove.honour, the dock's lines); nobody still plays a sports week (toPlayOf), so no "Not final" and one record on both pages; cards format 12; unit cases in sports-hook.test.js. **A seat behind told its week** (tellWeek: held, its bell the result once its season mark passes the week, `spoils`): Fan and Drive-by told at Week 17. **Squares pays mid-game** (2f956ea8): the stamp gave Squares only finals' scores, so no quarter paid before the final for anyone; a live game now carries its score and finished periods (score.ts), and a player hiding scores who showed the game reads it live (season-games.ts shownSquares); witnessed with redesign-map-world.js --squares --quarter=2 and sports-push-check.js --pays --games=squaresEJ (sports-push-check.js now points live reads at the world's stand-in). **How it plays says "quarter"** (b98a142a: the stamp's `statPeriodWords`). Screens reviewed at 390 (taped season, Fan and Tinkerer: page, matchup, Games sheet, Home, bell); not shot: the lineup sheet mid-week for a seat behind (the tape sits at the season's end: `explore --mark=` a mid-week checkpoint to shoot it). Noticed, left: **for the main session: does rule 2 cover a sports game of picks?** (a Pick'em or Call it at own pace still takes a pick after kickoff from a seat that hasn't watched: honour, as a show's; kicksOff names lineups only, the user's words); How it plays' 2nd quarter's end reads "the end of the second quarter" where the tiles say Half; a show's own-pace matchup waiting on a late move counts on the hub (hub-standing.ts has no marks) but not on the page; the redesign world's Squares hero shows an empty "AT" logo without real pictures. Long checks (b98a142a): golden.js against 3a697f63, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166, 165), each's one problem tracker game 35's trivia (BACKLOG 571, not this step's); the rehearsal not run (it needs a production backup, which lives only in the main folder: the main session's). These replay shows; the sports changes are proved by the unit cases and the witnesses above. Also done: the shield's word "hidden" on every sports screen (845483ff, the main session's leftover: Squares' "Score held" and the rest). Left, in order: the held Home row's week (catsWords' 38 characters), a Squares row beside picks, then S6 to S9 (catalog.cjs witnesses; the door, the reveal, the bell and the chip first-class), then race-chart's floor number on a rendered bank season.

**Part 19 (2026-12-20, to the hand-off):** **rule 2 for a sport's picks** (the main session's answer; f2e0939d; decisions.md 'Lane 6 (sports), part 19'; the story https://claude.ai/artifact/Wix36YwZCFW5MrEwmt9au1): GhostLogic.kicksOff widened to Squares and a game whose questions a sport's games settle (AnswerLogic.onSports), AnswerLogic.ownWeek false for it, so a seat behind's Pick'em, Call it or Pick a few closes at kickoff (proved on the route with redesign-map-world.js --late: Jordan's pick 40 minutes in read open before, closed now); a missed pick says "No pick" (4436ce24, c5add3d8); Game settings and Start a game say every move locks at kickoff (243f0ab7). **Found by the mid-week shot** (e2e-play.js explore --mark=ep9-day, sports-types-shots.js's new `lineup` view): every seat's Week 9 lineup sheet was gated by "Reveal Episode 9 first · Who went home decides who you can start" (game-view.ts revealFirst): never for a sport now (b8c1fc44, cards format 13). Part 16's leftovers: the held head-to-head row names its week ("2nd through Week 3"), Squares beside picks says your count and Home keeps a Squares game before a pay (00fc677c, 529cfb45), How it plays' "halftime". Long checks (on 529cfb45; after it only words and settings changed): golden.js against 458d429d, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166, 165), each's one problem tracker game 35's trivia (BACKLOG 571), as part 18; the rehearsal not run (it needs a production backup: the main session's). These replay shows; the sports change is proved by the unit cases and the route read above. Noticed, left: the lineup sheet's "PTS THIS SEASON" over projected numbers; Game settings' "WK 9'S LINEUPS · Locked at kickoff" said twice and "Wk" a code (the change list's "Wk 9's lineups locked" too); race-chart's floor number unrendered (no bank season on this machine). Left, in order: **S6 to S9** (catalog.cjs witnesses: S6 best ball and a game-night draft, S7 pick a few, S8 tennis bracket, S9 golf by place), each a witness first, designed before built, with the watch along's door, the reveal, the bell and push, and the chip first-class; then the two noticed words above.

**Part 20 (2026-12-20, to the hand-off):** **S6's best ball** on the explorer's world (sports-cats-world.js `--games=bb`: NFL Best Ball, four games a week, four weeks played; `night` the game-night draft, added, not yet shot; decisions.md 'Lane 6 (sports), part 20'; the story https://claude.ai/artifact/K1XQ9GVjjDcxwdA2rDHu4Z): the page read a sport's whole team as an empty lineup (every point "On bench", the season grid all zeros beside the total); week-view.ts `statWeeksOf` reads the engine's count (`episodeScore`), Your team says Counted | Missed with a tick on who counted in the latest week and "counted 3 of 4" under each position (317738ed, cards format 14, GameView `best`); the week's push for a points game with no matchup ("Week 4 · You're 2nd · Best Ball · your best 9 scored 175.7 · 126.9 points behind Ann", held "your result is hidden": results.ts `week`, 1d93fa7a). Noticed, left: Home's plate says "All set for Wk 5" for a game with nothing to set (hub/sections.tsx; an Outlast likely too: the catalog says the lead's glance when there's no move, **a cross-lane call for the main session**); the Games row's line cut behind Show all ("126.9 points ahe..."); the bench's sport show says "contestant" in How it plays (no slate row: the fixture's, the taped season says "player"); a first read straight after `up` showed "Reveal Wk 4" and the season a week short (a card made before the world's calendar shift; fresh cards don't: not chased); a sport's non-paced reveal button still says "Reveal" where the shield says Show (game-page.tsx, unreached on fresh cards). Left, in order: S6's watch along chip and door, and its reveal slide (a best-ball game on a matchup's live view: the world's games are the bench's, not a real matchup's), the game-night draft (`night`, or E3's `--base=matchup`: the draft board in before, draft and done); then S7 to S9; then part 19's noticed words. Long checks (on 1d93fa7a's tree): golden.js against aec5967d, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game here, as before); blind.js not run (show scoring untouched; golden covers the one shared change, GameView `best`); the rehearsal is the main session's.

**Part 21 (2026-12-20, to the hand-off):** **S6's game-night draft** on the redesign world's real football week (redesign-map-world.js `--night`: Eagles at Jets drafted before kickoff and live, Cowboys at Giants with alex on the clock, a third not started; sports-types-shots.js `live-<key>`, `door-<key>`, `show-<key>`, `--clock=live`; decisions.md 'Lane 6 (sports), part 21'; the story https://claude.ai/artifact/ToQw2Qb4QSbT7gYHgL4tPe): the watch along's row for a team game says your players on this game (face, surname and number, points so far; best ball's that count ticked; held: "RB · NYJ"), the door reads the matchup's own games (the hub's read keeps one a matchup: the draft beside a Call it had no card) and opens the game's card with Yours on this game (stat lines, points); **a spoiler fixed**: behind live on your own clock the chips' kicker said the live table's lead ("Alex leads · 4 points ahead of Riley" at 7-0 in the 1st), now "The table waits for your moment" (054e8a9c). The draft on the page: your picks as named faces, Watch along quiet before kickoff (one yellow), a dash not 0 before a player's game, no Week by week on a one-game game, "One game · Draft 3" not "Game 12" (f4ccb87f). The bell drops a draft turn once its pick is made (dturn keys, 195fa996). The sports reveal is the shield's Show (BACKLOG 216): shot as sam's Show the score. Noticed, left: **a draft takes picks after its game has kicked off** (the route drafted Eagles at Jets an hour into the game: rule 2's gap for a draft, the main session's call whether a one-game draft locks at kickoff); `totalWords`' "pts" ("0 pts so far": shared with shows, the plan says "points", a cross-lane call); a second game on one matchup named "Cowboys at Giants, Week 12 2"; the nudge's bell line keeps no key (stays after its turn); standings during a draft show 0s or projections with "–"; the board after the draft isn't on a sport's page; the held kicker is a sentence in the label caps (lane 1's style); the redesign world's "tomorrow" game sits at a Wednesday slot past its week's Monday, so its page says Week 13 where the Pick'em says Week 12 (the fixture's); the E3 `--base=matchup` run here stopped at its Games tab (its copied league's calendar a week off the tape's: Week 16 vs the tape's Week 15), and `e2e-play.js down --name=` took every run's copy (the checkpoints restore them); best ball on a real matchup's live view not shot (the code carries its ticks). Left, in order: S7 pick a few, S8 tennis bracket, S9 golf by place; then part 19's and 20's noticed words. Long checks: none (screens, words and the bell's read; no scoring or rulebook touched).
**Part 22 (2026-12-20):** **(0) rule 2 for a draft** (the main session's call): a one-game draft (a sport's game whose every move closes at its start) takes no pick once its game has kicked off, for everyone (DraftLogic.shutsAt/shut; currentTurn reads it over): 409 "The game has kicked off: the draft closed then", no clock, the bell drops the turn, a draft never started never starts, the page "You drafted 1 of 3 by kickoff", the room "Closed at kickoff"; witnessed on redesign-map-world.js --night's nightEJs (0afff2d2). "points", never "pts", in the shared total words and the result lines. **(1) S7 Pick a few on the page** (redesign-map-world.js `--few`: Bills at Chiefs played, Eagles at Jets live, Cowboys at Giants alex's move; the story https://claude.ai/artifact/GAma7fXqbFFu4rT8NNRgdP): titled "Pick a few" (a question of several picks is how you play, not a headline in caps: game-title.ts), the question once under it with its worth; your three as named faces in the card, each "+3" or a faded dash once shown; no place ("Tied 1st of 3 · 0 points") until something counts; "Tied 1st of 3" without "that episode" on a one-game game. **Left for S7, first in part 23:** the watch along's chip, row and door for Pick a few (each pick a chip with its receiving yards and rank at your moment: watch-yours.tsx leaderAnswer's shape, the pick-a-few league's question read into the matchup model; the door's card says your three, not only "Its table waits"), the Games row's words, the bell's result line, then the catalog's letters for those views. Noticed, left: Bills at Chiefs' held page has two yellows (a team season's "Reveal Bills at Chiefs · One reveal for every game you play on Chiefs" beside Show the score and the watch along: one sports reveal, BACKLOG 216); the fixture's "NFL Week 3" on tonight's Bills at Chiefs (and Week 13 for tomorrow's); the picks' faces carry surnames without numbers (as the draft's); a shut draft auto-picking from queues at kickoff isn't built; the draft room's "{name} is set" when nobody picked. Then S8, S9 and parts 19 to 21's noticed words. Long checks: none (the draft's lock is a move's gate, not scoring; scoring-shapes: every read the same).
**Part 24 (2026-12-20):** **S8 tennis bracket** (a new world, scripts/dev-test/tennis-bracket-world.js `--phase=before|today|over [--shown=]`: the recorded 2026 US Open's 128 on a stand-in board, fake-espn.js `boards`; decisions.md 'Lane 6 (sports), part 24'; the story https://claude.ai/artifact/5pHnBvcprHgKdyyCr7ZuNS): the page titled "Bracket" (game-title.ts: a bracket is an instruction), the question and its worth once ("1 point for each one right in the first round, double each round after"); a locked bracket's card (sports/bracket.tsx over QuestionView.bracket, answers.ts bracketRead over sequence/bracket.js bracketStanding): held, your champion's face and Show the score (the one yellow); shown, your champion and where they stand, then a round switcher, each round its listed matches (winner bold, your pick underlined, struck once out) and your picks not in a listed match, "87 points so far · 103 possible"; over, the place. The Games row "Blockx alive · 69 of 123 right" (results.ts `bracket`, game-glance.ts bracketRow; CARDS_FORMAT 17), the bell "Alex won the US Open bracket · You were 4th · 61 of 127 right". **Fixed on the way:** drawNow asked the real ESPN under a check's stand-in (it now reads request-sports.ts as live-lines.ts does); a one-event game (a tennis or golf tour's) left Home's Games sheet a day and a half after it began (couch-joins.ts `days`) and was named "Predictions · Game 1" (now "Bracket · US Open": describe.js titles a one-bracket game, start-spec.ts names an event's game by its event, spans.ts kindOf reads it); the picker by first names in caps on white plates (now surnames, the chosen lift); a missing headshot drew a broken image (Face falls back to the initial). Catalog: bracket's page B-BPBM, games mid B, bell final B, reveal mid B, nine frames. **Left, with who takes it:** the watch along's chip, row and door for a bracket stay M: tennis has no live view of an event's matches (a lane-scale build: the plan's call, next to S9's golf); ESPN lists a draw by time, not by its positions, so later rounds can't be drawn as a tree before they're played and the picker pairs a round's picks in the order you tapped them (grading is pairing-agnostic, so points are right; a draw's positions need another source: BACKLOG); the standings count a bracket only at the event's final (settled by final), so mid-event they show "–" beside the card's "87 points so far" (a scoring step: partial settling); a listed match on now or to come says nothing of it (the card has no live or time marker: bouts' status isn't on BracketField); tennis has no numbers, so a player is a surname alone (a seed would be tennis's number: not in the stored card); the pinned header names the game "BRACKET · US OPEN" (the built name, not the title); an event sport's episode word is "Game" ("G 1 · First game", the grid's "GAME 1"); the reveal's ask says "Bracket · US Open" raw. Then S9 golf season by place and parts 19 to 23's noticed words. Long checks: none (screens, words and the reads that show them; scoring untouched; scoring-shapes: every read the same).
**Part 25 (2026-12-20):** **S9 golf season by place** (a new world, scripts/dev-test/golf-season-world.js `--phase=before|mid|over [--shown=]`: a ZT tour of five weekly tournaments from two recorded PGA events, the TOUR Championship as played and four shuffled under made-up names, fake-espn.js `boards` and its new `leaderboards`; golf's default season drafted, lined up and kept final through the real routes, the results job run; decisions.md 'Lane 6 (sports), part 25'; the story https://claude.ai/artifact/XjDPCSxF351PqG597UTQh3). **A tour's words:** an event with no teams is named by its own name wherever an episode is (game-names.ts over show-words.ts `eventLabel`: "TOUR Championship", tag "Cedar Ridge", column "CR"), never "Game 1", so the plate says "Harbor Point · Starts Tue" (game-page.tsx, this-week.ts: "Starts", "Under way", never "First game"), the race goes "tournament by tournament" with a tournament a step (race.ts `names`, `raceStep`; a team's season keeps "Wk 3"), the grid's columns are tournaments; a new tour's show says "Tournament" (golf, tennis), "Race" or "Event" (sports/matchup.ts `eventWord`, leagueShow), so "starts 6 each tournament". **Why it scored:** the place that scored leads a player's line, said as one ("Cedar Ridge: 3rd · 18 BIR · 49 PAR", "Won"; box-words.ts statWords, game-view.ts athleteLines), never "3 POS"; a number never wraps from its stat; a position every player shares ("G") and a sport's "Still in" are gone from the team's rows; How it plays says the place scores and lists its table (rule-text.tsx). **The bell** names a tour's week by its tournament ("Cedar Ridge Invitational · You're 1st"; game-pushes.ts tellWeek). CARDS_FORMAT 18. Catalog: points-race and point-why notes, eight frames; letters unchanged (they're the shows' too). **Left, with who takes it:** golf has no watch along (no live view of a tournament's holes): its chip, row and door stay M for a tour (the plan's call, beside tennis's); there's no way to start a season of a tour's tournaments in the app (a tour has no slate: the world builds its season by hand, as tennis's did) and the board's name for it, "Season league · Lineups, head to head", says head to head where golf's default ranks by total (the plan's, with that path); a tour show made before this keeps "Game" (eventWord is at creation; none are known outside fixtures: the desk can set it); a tournament in progress isn't in the world (the board's live rounds: the next tour step); big totals read "1113.8" in the plate and grid beside the race's "1,114" (the shared number format: lane 1's); Home's Your shows names the stand-in tour "Zt Pga" (the fixture league's slug). Part 24's "G 1 · First game" for tennis is fixed by the same names and word, not re-shot. Then parts 19 to 24's noticed words. Long checks: none (words, names and the reads that show them; scoring untouched; scoring-shapes: every read the same).
**Part 26 (2026-12-20):** **Parts 19 to 25's noticed words**, through impeccable (clarify, then one critique over the batch: a design review and the detector as two isolated agents; the detector clean but two advisory mask-gradient false positives; decisions.md 'Lane 6 (sports), part 26'; the story https://claude.ai/artifact/E2RwcrdJivBBpP65QwP7tB). **Names:** a second game of one kind on one episode is numbered by its kind ("A draft 2 · Eagles at Jets, Week 12", never "…, Week 12 2": start-game.ts gameName, tests/game-name.test.js; spans.ts kindOf reads "Bracket 2 · US Open"), the watch along's chips "DRAFT" and "DRAFT 2" (chipWord keeps a kind's number), a game's card on its own live view titled by its kind ("A draft", not the matchup again); the page's pinned bar says the title card's kicker and title ("US OPEN · ZT ATP / BRACKET", "BILLS AT CHIEFS · NFL WEEK 3 / PICK A FEW"), never the built name; the reveal ask's subtitle is the title and its line "They show next in this game"; the live ask names an event once and its games by kind ("Showing US Open counts it as watched in Bracket": show-ask.tsx); a surname keeps its suffix everywhere ("Cook III", as castName does: matchup-game.ts surname; CARDS_FORMAT 19). **Hidden once, no place before anything counts:** the Games sheet's matchup row "8 picks · Score hidden · Score hidden" (each held draft's) is "8 picks" (matchupWords folds a held place game into the one "game score hidden"); a Pick a few's plate under your three players says who's in it ("You, Riley and Sam", or "You and 5 others"), not "3 playing · score hidden"; the watch along's chips say "–" until something counts (every "1st" at 0 yds before), its held kicker a label ("Table hidden", not a sentence in caps); "Chiefs's results" is "Chiefs' results". **Layout:** the door's card lands right under the pinned overview (the scroll waits for the cards above to settle, with room after the last card: live-view.tsx scrollUnder); Home's Games rows wrap to a second line, never cut beside Show. **Settings and the lineup:** the lineup sheet's number head says what its numbers are ("Projected"; "Points" mixed, each row tagged proj or season; else "Points this season"), Game settings' lock row "Week 9's lineups" (a sport's whole word; shows keep "Ep") with "Locked at kickoff" said once. **The bell:** a draft nudge's line keyed by its pick (`dturn:<league>:<pick>:nudge`), gone once that pick's made, as the turn's. **The shots script:** `--clock=live` jumps a game whose clock was kept from an earlier visit through the clock's Skip to live (which shows the score on the account: shoot it last); new views `bar-<key>` and `settings-<key>`. Confirmed on a re-shot tennis frame: the US Open reads by name (kicker, bar, the grid's "UO"). **Left, with who takes it:** big totals "1113.8" in the plate and grid beside the race's "1,114": the number format is the shows' shared one (glance.ts and game-page-parts.tsx `num`, no thousands separator): **the main session's call** (a separator there changes every show's glance too); the critique's "A DRAFT 2" reads like a sequel: the main session asked for the kind, so it's numbered; the critique's alternative, the maker's name ("Jordan's draft"), is the main session's call; a tennis bracket's How it plays says "the mS draw" and "Tournament 1 · 1 question" (the rules' words at the game's start miss the draw's label and the event's name: describe.js's bracket line, next lane 6 part); "Pick three: … Name three: …" in Pick a few's How it plays; the YOU block lower on a one-game page still says "3 playing" (no faces beside it); the stand-in's Eagles at Jets at the 2nd quarter credits none of the picks' yards and its field says KICKOFF (the fixture's play log); the lineup sheet and the settings lock row weren't shot (the redesign world's season isn't drafted: sports-cats-world.js `--games=bb` has one), nor a nudge's line clearing (no world nudges); the chips' strip cuts "SEASON" at six chips (its fade, by design). Long checks: none (words, names and layouts; scoring untouched; scoring-shapes: every read the same).
**Part 27 (2026-12-20):** **Part 26's left words and unshot frames**, through impeccable (clarify, then one critique over the batch: a design review and the detector as two isolated agents, the detector clean; decisions.md 'Lane 6 (sports), part 27'; the story https://claude.ai/artifact/1xZFdJG7A65c1PkeTfPwXv). **How it plays:** a tennis bracket said "Tournament 1 · 1 question" and "the mS draw": the running game's rules are described without the sport's draws (game-rules.ts passes no `draws`), so a draw the words don't carry is "the draw", never its key (describe.js); an event's number is its name wherever the rules say it (show-words.ts inShowWords reads `names`: "US Open", a team's game keeps its number); a lone bracket's line "Pick every round" and lead "Fill in a bracket"; one tournament asks "Before the tournament" and changes "until the tournament starts". Pick a few: a question that says its count isn't told again ("Name three" dropped), its when joins with a comma ("Before the game, pick three: …"), its line "Pick 3" (tests/sport-rules-words.test.js). **Pick a few's sheet:** "Name 3" dropped under "Pick three" (questions.tsx nameCount), "0 of 3 named" once (the picker's end; was three times), the couch's answers "Robinson #17, Tracy Jr. #29" (pick-stats.ts rows carry the jersey `number`; the game's own pick list shows it). **Shot at last:** the lineup sheet's head on the taped NFL season (e2e-play explore --mark=ep9-moves): under "Projected" no row says "proj" now (dock.tsx; tagged only under "Points"); settings' lock row "Week 9's lineups · Open until Mon 8:16 AM"; Who can join's "players own their castaways" is "everyone keeps their own team" everywhere (game-settings, settings, join-game; check-own-pace-start.js's expectation); "pts" is "points" in the lineup plates, captain chips, a pool's line and the draft room. **The Games row:** the Games sheet's own row and the sports glance lines wrap to two lines (start-game.tsx, glance-words.tsx), never "126.9 points ahea…". **The bell:** on the night world, a nudged turn showed two "Your turn in the draft" lines for one pick: the nudge stands in for the turn's (notify-prefs.ts readNotes), and both go once the pick is made (shot). **Shots script:** `lineup-<key>` for any world game; taps try each match (the page's gear has an inert twin). **Left, with who takes it:** part 26's two calls (the number format's separator; "A draft 2" or the maker's name): **the main session's**, unanswered; the lineup sheet's lock said twice (subtitle and footnote: the shared move line), the plate grid's yellow STARTING tags beside a yellow Save, "pts" on show screens (games, night, league-page, league-moments, game-sheets, game-week), settings' "per window" and "The game decides": **the redesign lane**; Pick a few's "2 on the couch have answered · everyone sees…" under the answers it lists, Up next's "Starts Ep 1" on a sports game, the bell's "joined Build a team" for a game named "A draft", Who's playing still loading at a shot's 3 seconds, a bench world's athletes without a position read as a show's cast ("Avery A."): **next lane 6 part**. Long checks: none (words, layouts and the bell's read; scoring untouched; scoring-shapes: every read the same).
**Part 28 (2026-12-20):** **Part 26's two calls (the main session's) and part 27's small words, then the big 4's first fix**, through impeccable (polish over the number format; clarify over the names and settings; decisions.md 'Lane 6 (sports), part 28'; the story https://claude.ai/artifact/Hs5bBunegVB5CBvCzSaPCL). **The number format groups thousands** ("1,113.8", as the race says "1,114"): glance.ts num, game-page-parts.tsx and modules.ts use it, the page's hero and table (model.ts big, gapOf) go through it, and the screens' local one-place formats group too (this-week, game-week, night, game-sheets, whats-on, live-cards, results, your-games, the bell's game-push...), their rounding unchanged; tests/glance.test.js. **A second game of one kind carries its maker's name** ("Riley's draft · Eagles at Jets, Week 12"; the same maker's second "Riley's draft 2"): start-game.ts gameName (Game.madeBy from leagues.created_by), spans.ts kindOf ("Jordan's Bracket"), chipWord (now lib/game/chip-word.ts: "RILEY'S DRAFT"); tests/game-name.test.js. **A draft by its kind in lists and the bell** (play-name.ts: never "Build a team"; "Sam joined Riley's draft · ..."); Pick a few's foot doesn't repeat the answers it lists; Game settings' Who's playing was slow, not stuck (members waited for settings: now asked beside them). **Game settings keeps rule 2 on a sport's game** (backstage-games.ts lockOf: never "Open to whoever hasn't watched", no "Open to everyone" after kickoff; a team that all counts has no lineup row or lock row: was "0 of your 0"). Also: answers-scoring.test.js's finale line after part 27's comma rule. **Parked by the main session's direction (8:50 PM: the big 4 first, tours later):** the bracket's partial settling (branch `park-tours`, d6935da9: answers.js pointsFor counts a waiting bracket's live draw, its unit case; not run: long checks, compare-totals, scoring-shapes, bench replays, frames; it reaches the big 4's playoffs bracket too) and a tour's season start in the app (unstarted). **Left, with who takes it:** **next lane 6 part (big 4)**: a one-game game's Game settings titles it by its built name in caps ("A DRAFT · EAGLES AT JETS, WEEK 12"), its kicker "Jets, 2026 season", How long "Game 12" (meaningless on one game) and "This season's rules on this couch" a run of built names; Up next's "Starts Ep 1" on a sports game wasn't found in any frame (games.tsx's `Starts ${epName(...)}` is the only builder: a show whose terms say Episode, likely the bench world's fixture sport show); the grid's missing big-4 cells (door, reveal, bell, chip first) not yet started. The watch along's chips cut "Taylor #" at their fade (by design). Long checks: none (words, names, settings reads and the number format; scoring untouched on this branch; scoring-shapes: every read the same).

**Part 29 (2026-12-20):** **Part 28's left big-4 item, the main session's five part-28 leftovers, then the grid's thin views for Call it and the week's Pick'em**, through impeccable (clarify over Game settings; shape over the doors in the session, from the catalog's E sizes; decisions.md 'Lane 6 (sports), part 29'; the story https://claude.ai/artifact/DHPTc6somn7LwoqP4ZYhAh). **A one-game sports game's Game settings is titled as its page** (game-settings.tsx through game-title.ts sportsTitle: "EAGLES AT JETS · NFL WEEK 12" over "A DRAFT", never the built name under "Jets, 2026 season"); Back says the kind, so the bar's "Manage this game" fits; How long "One game · It ends at the final" (was "Game 12"); the rules' games grouped by matchup (game-title.ts byMatchup, tests/sports-game-title.test.js: "Eagles at Jets · Call it, More than 41 points?, Most passing yards?, A draft"; at most three rows, then how many more); a sport's rules head "The rules on this couch" and its link "The scoring"; "Results show as the game goes" on one game. **The watch along's chips keep surname and number whole** (watch-yours.tsx AnswerChip: the chips share the row before it scrolls, a long surname gives way before its number: "Taylor #2"). "Open the r/eagles game thread". **The Calls row's door opens Your calls** (live-view.tsx CallsHere, the chips' own answers: each call, what it answers where the label doesn't say, how it stands at your moment, a total's bar toward its line; folded, how many came true). **The Pick'em row's door opens the week, a game a line** (sports/week-here.tsx: your pick underlined, Hidden, Live, its kickoff or a tick; "2 of 3 right · 1 hidden"), never the table of four at 0 ("1st of 4", "T1" while results were hidden); folded, no place before anything counts. **A matchup's picks say points** ("+1 point", "0 points": matchup/asks.tsx, games.tsx). **The Call it's final in the bell and its reveal witnessed** (the words were built, never shot: sports-push-check.js --games=callBK --send, then sports-types-shots.js; the show-<key> view takes the matchup's two-step Show). Grid: live-line door mid B, bell final B, reveal final B; slate door mid B. sports-types-shots.js: live-/door- reach the shared Calls chip and a week on a matchup (live-week@callEJ). **Left, with who takes it (next lane 6 part, big 4):** the week's Pick'em at its last final (the bell's week line and the week's reveal: redesign-map-world.js --phase=over, then sports-push-check.js --games=week --send); Call it's door and chip after the final (the door's final column); Squares' watch along chip, door and reveal (S5's wa/door/reveal M); the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal); Pick a few's bell on fewBK told nothing this run (sports-push-check.js --games=fewBK: 0 games; part 23 witnessed it: look why before the next frame). Noticed, left: the Calls row's chips cut "PHI to …" at five calls (a chip's label of a team call could drop "to win" there: the row's kicker says they're calls); the Under bar fills toward the line like the Over's (it reads as progress against you: a second look with the next critique). Long checks: none (screens and words; scoring untouched; scoring-shapes --diff --ref=019f57a0: every read the same).
**Part 30 (2026-12-20):** **First, the main session's relay of the user's decision: holding off holds nothing** ("yes, show finished games too when holding is off"; decisions.md 'Lane 6 (sports), part 30'; spoiler-shield-journey.md's assumed line now the user's). hide.ts gameScoreFor (pure, tests/sports-hold.test.js) is the shield's one rule: with hideSportsScores off a fresh final you haven't seen shows (the "Final · not seen" hold, reached only by people who show scores, is gone), on Home's Scores (scorebug.tsx: a final's numbers straight away), Home's league card's record, the watch along's ask, the results rows and a player's season (useHeldFrom); a game watched as if live or behind on your own clock still waits. The bell already followed the switch (guard.ts immediateOn, now with a rolled-back case). Settings' Sports scores "After you've watched" / "Straight away", its ask "Live games and finished ones you haven't seen, on every phone of yours" (impeccable clarify). Frames: shield-before/after (alex holding off, Home's Scores; jordan, the ask). Not shot: a player's sheet (the stand-in football league has no Players tab; its season reads the same rule, tested). The NBA lane's game-log fallback (97f1fedb) stays for people who hold. **Then the grid's thin views** (the story https://claude.ai/artifact/GhXaG1ap194cCKr6xbNhVX): **the week's Pick'em at its last final witnessed** (redesign-map-world.js --phase=over now counts rights from the week's size: a fixed 5 and 4 on a week of 4 linked games had made a tie; the bell held "Results ready: Week 12 picks", shown "Jordan won Week 12 picks · You were 2nd · 3 of 4 right"; the reveal is the slate's two-step Show scores, then "3 right of 4", "It's over: you finished 2nd.", the race; sports-types-shots.js show-<key> takes it). **Call it after the final:** the watch along's recap carries Your calls (live-view.tsx CallsAtEnd in watch-from.tsx Recap's `yours`), the Calls row's door opens it ("4 of 6 right", each ticked or faded); the recap says a tie at the top as one ("Tied 1st · Tied with Alex", built, not shot). **Part 29's noticed, through impeccable critique:** a side to win's chip is its team ("BUF"), a team's or a line's chip never shrinks (a person's gives way, the rest scroll); an Under's bar is the room it has left. **Squares' door is its board** (SquaresBoard inset in the game's card: "On Sam's square · 7–3", the pays, the faces), never the table of four at 0. **Pick a few's bell on fewBK** tells ("You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right"): part 29's world was up without --few; sports-push-check.js now names a key its world doesn't have. Grid: slate bell final and end B, reveal final B; live-line door final B; squares door mid B. sports-types-shots.js: scores, player, spoilers, player-<key>; watch() opens a final (Every play, or Skip to the result with --clock=live). **Left, with who takes it (next lane 6 part, big 4):** Squares' row kicker ("Nothing scored yet" under a board that says "On Sam's square · 7–3": the row's read needs the live score and the digits), its chip, its door's final column and its reveal (show-squaresBK); the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal, not reached this part); the slate's mid-week reveal (some games to come: today's world, show-week for riley). Noticed, left: the recap's Pick'em row read the week's table at the matchup's end for a seat holding the week's other games (Riley's "Tied 1st" counts Bengals at Ravens, hidden for Riley: check the recap's table goes through the shield, next part); a player's sheet unshot (the stand-in football league has no Players tab). Long checks: none (screens, words and the shield's display rule; guard.ts and scoring untouched; scoring-shapes --diff --ref=924f0375: every read the same).
**Part 31 (2026-12-20):** **The recap's shield:** the watch along's recap read a week's Pick'em table that counts games the seat hides (Riley's "Tied 1st"); now "1 result hidden" while any counted game is held (game-glance.ts recapStanding, tested). **Squares in the watch along:** the row says the board's lead at your moment (squares-view.ts squaresLead, shared and tested: "On your square · 4–7", "Riley won 3 points · none for you", "Your 22 squares" behind live), the chip "Yours" while the score is on your square. **At the final** a seen game left the running read, so every chip read "–": data.ts useGameViews reads such a game alone; the recap lists your games from the matchup (Squares and Pick a few were missing) and a game's door opens its row there, Squares' to its board (the final column paid). Squares' reveal at the final witnessed (riley, show-squaresBK). Grid: squares wa mid/final B, door final B, reveal final B. Story https://claude.ai/artifact/5tBxQG1qebtbb7va5vNcgT. **Left (next lane 6 part, big 4):** the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal; before frames shot: p31-before/sam/show-fewBK, p31-before/jordan/show-nightEJ, Jordan a watcher there: shoot a drafter, alex or riley, on a fresh world), Squares' reveal while a game's on, the slate's mid-week reveal. Noticed, left: Squares' and Pick a few's pages say "NFL Week 3" for Bills at Chiefs where the watch along and the Call it say Week 12 (the stand-in world's game-week numbering or the page's kicker: check next part); the watch along's row kicker is set in caps ("ON YOUR SQUARE · 4–7"): a label by part 26's call, but the type roles say no sentence in caps inside a card (redesign lane's call, the row is shared with shows). Long checks: none (screens and words; no scoring or results read changed).
**Part 32 (2026-12-21):** **The draft's and Pick a few's reveal** (impeccable shape; the slate's and Squares' pattern): Show the score on a finished one-game game lands in place (game-page.tsx keeps the page drawn while the shown game is read alone, never a skeleton); a one-game draft's team is named faces in its card as Pick a few's picks are (held: who, never what they scored), each one's points once shown; the final's line is your picks then the lead (game-glance.ts oneGameFinal, tested: "1 of 3 right · Tied 1st with Alex", "0 points · 3rd of 3 · 24.8 behind Alex"); a sport's one-game game keeps its standings at the final. The world has a finished draft (redesign-map-world.js nightBK). **The main session's tie note:** the recap's "Top: you and Alex" beside "Tied 1st" (shot), everyone level "All 3 tied" with no badge. **Noticed and fixed:** Your answers named athletes by first name ("Travis, James and Khalil": a closed question has no pick stats; the game's cast gives the number now) and said "pts"; Your team's rows by full name (surname now); "NFL Week 3" for Week 12 was the header's game names read through the default providers, not the request's stand-in (show-space.ts seasonHeaders takes them; production unchanged). **Bug 3 of the NFL live test (the main session's, ahead of the grid), Squares:** behind live on your own clock the watch along read the server's live tables and pays, so a holder saw "Your 22 squares" and "–" after his clock passed the half his square won. A squares view carries its pays' rule (CARDS_FORMAT 20); squares-view.ts squaresAtMoment pays the board with the engine's squaresPays over the period ends you've reached (tested); the row, the chip and the door's board read it (sam holding, own clock Q1 and Q3: frames). sports-types-shots.js --at=<period>:<clock> sets your own clock; the world's quarter plays carry a game clock. **Bug 2** (reveals per phone): on master the 36-hour unseen-final hold reads a per-phone "seen"; on this branch 861bc11d ended it for anyone who shows scores, and reveals and places are on the account: no code. Grid: fresh-picks reveal final B. Story https://claude.ai/artifact/Nsz4xfMPrYGUn3iaqUqQQv. **Left (next part, the main session's order, release 1 waits on the user's call):** bug 3 for (1) the Call it and over/under (places at your moment from everyone's picks), (2) Pick a few (places from at.lines), (3) the bell at your mark, finals first then mid-game pays (readNotes with the account's places; long checks once at its end), (4) the draft's cut (faces and stat lines at your moment, no place, never "–" or "Table hidden"), (5) frames and story; then Squares' reveal while a game's on and the slate's mid-week reveal. Noticed, left: at Bills at Chiefs' final the Pick a few chips said "Kelce #87 ✓ 0 yds" (the stand-in's box at the final, or the lines at your moment: check with item 2); the one-game draft's standings carry a game column ("BUF") beside Points that says the same number. Long checks: none (screens, words and the watch along's own-moment read; scoring-shapes every read the same at d9f8ae09).

**Part 33 (2026-12-21):** **Bug 3 of the NFL live test, the rest** (the main session's order; decisions.md 'Lane 6 (sports), part 33'): (1)+(2) behind live a game of picks is its table at your moment, never "–" or "Table hidden": the matchup read carries `counted` (this game's points in each total once settled: matchup-couch.ts countedOf), taken back out until your clock reaches the final (moment-table.ts tableAtMoment, tested); a game on this matchup alone (a one-game pick, Pick a few) counts what it would give if it ended at your moment, live or behind (watch-yours.tsx momentShare, from everyone's picks: MatchupNamed.picks), so its chip has a place mid-game; a right pick never reads "0 yds" (part 32's Kelce: the stand-in's live box missed him; the verdict reads the kept box); everyone at 0 is never "1st of 3" on the door. (4) a team game behind live, before your final: chip "3 on it", row "3 of yours on it", each face's stat line at your moment (lineAt), the door "Points show when your clock reaches the final." (3) the bell: every sports result notice keeps its held words with its games (game-pushes.ts heldOn); the push says them to someone hiding scores or behind on their own clock (places.ts behindOn, moment-table.ts behindAt, tested), and readNotes turns the line into the result once the clock has passed the final (its final_at, an upper bound) or the game's shown. Frames at 390 (sam on a delay, Q3 9:00: the draft's cut, Squares' place, the week's "–"). origin/master has neither (no Yours panel; its pushes never hold for an own clock). **Left (next part):** Squares' mid-game pays in the bell for a holder (a pay's period end isn't kept: store it with the notice); a week's Pick'em behind live reads "–" as live does (the engine counts the week only at its last final: the slate's tally, slate-standings.ts, could give the chip a place); points at your moment for a team game (a gap: the server's are live's lines scored by the game's table); this world's box credits none of Pick a few's picks (redesign-map-world.js: give the picks lines so momentShare shows); bell frames need the push job run on the world (sports-push-check.js); the before/after story (item 5) not published. Long checks: see the hand-off line below.
**Part 36 (2026-12-21):** **Part 35's noticed items, then the grid's mid-game reveals** (notes.md 2:40 AM; decisions.md 'Lane 6 (sports), part 36'; story https://claude.ai/artifact/TN5QVeUTS8XCjeY3yQ9PFA): (1) "IND @ LAL" on sam's finished draft wasn't a team mapping (ESPN's LAC is stored right): the draft is on the Pacers' season, its one game (28) at the Clippers, and once played the plate fell to the season's next (29, at the Lakers Monday). this-week.ts never runs the plate past the game's span (g.to), the page's "Under way" from the show's next only inside it, a team's game "Starts" (never a week's "First game"); a unit case on LAC beside LAL. (2) Each stat's format in its sport's source: StatDef `shows` ("percent" | "average") on every share (AVG/OBP/SLG/SV% ".300"; FG%, 3P%, FT%, CMP%, FO% "40.9%"), read by the Players tab (stats/table.ts rateShown, leaders.ts rateCol) and a categories week (catValue), the key regexes gone; a categories FG% now "45.6%". (3) How it plays for a matchup's one game (Every kind of game's Pick a few, This game's squares) in the game's words (menu.tsx gameInput): "Just this game", "Before the game". (4) The tie shot (redesign-map-world.js --phase=tied, alex's Tonight): "Tied 1st" over "5 in a row · with Riley and Sam". (5) The mid-game reveals (redesign-map-world.js --squares --few, each person's Show on Eagles at Jets live): the grid's slate and squares reveal mid M to B, live-line M to P; Pick a few shown live said "Hidden: show the score to count the points" (it keyed on no live count, not on the hold): sport-game-page.tsx useOneGameOpen, shown says "Points count at the final.", a one-game person sheet "It fills in when the game's result is in". **Left:** the Call it's live reveal has no line for how your call stands ("Your pick leads by 4": live-line P); Pick a few's page shows no stat by pick live (the watch along's row has it); the Players tab's rows say "J. Kuroda-Grauer" with team and position, no jersey number (the surname-and-number rule: the Players tab is a list of players, so it likely applies; check with the main session); 54 grid frames named by other lanes aren't on this disk (game-types-grid.js ok false for those alone). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff: every read the same).

**Part 38 (2026-12-21):** **The answers module's sports row, then the grid's thin views** (decisions.md 'Lane 6 (sports), part 38'; story https://claude.ai/artifact/DW4riHJwvTZBCQVKYo1jta): (1) a Prop sheet (the gallery's sp-props: who wins, the top passer, the total) on the watch along says its calls: matchup-couch.ts `tally` (asked, answered, settled, right; a sheet's `named` top player and `totals` with everyone's answers; `counted` the sheet's settled earned), the fold line and card in the answers glance's words (game-glance.ts tallyWords: "Your 3 calls in", "2 of 3 calls in", "2 of 3 right · 1 waiting", the settled counted once your clock reaches the final), the chip's row a chip a call and the card a line a call (watch-yours.tsx sheetAnswers; live-view.tsx CallsList shared with Your calls), the chip's place from all three (moment-table.ts sheetShareAt: it said "Tied 2nd" by the winner alone while the sheet had alex 3rd). World: redesign-map-world.js --props (Start a game's spec route, picks before kickoff). (2) A squares final beside picks says who won ("0 of 4 right · 2 to go · You won the half", one line). (3) live-line's bell mid decided, not built (D): a push only where a call settles before the final, to who sees the score, as a squares pay. Tools: sports-types-shots.js waits for the matchup's Watch; scoring-shapes.js exports src/lib/stats for --ref. **Left:** live-line's early-settle push (D, to build: the job that sees an Over pass its line, game-push.ts's line); categories' chip, door and reveal (S4, sports-cats-world.js); slate's games row (P-BPMM); squares' Home mid; a Prop sheet started on a team's matchup season is named by that season's own week ("Bills at Chiefs, Week 3" beside the Call it's "Week 12": game-names.ts weekOf without the league's calendar); "Who throws for the most yards" is long as a card line's label; scoring-shapes' plain --diff says 1,636 reads differ from its record at HEAD (the record looks stale against this branch's engine: the main session's). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same).
**Part 39 (2026-12-21):** **One week, the categories reveal, the slate's and Squares' rows** (notes.md 4:15 AM; decisions.md 'Lane 6 (sports), part 39'; story https://claude.ai/artifact/GrnU2Tgrsfv4vZQBLh9VrV): (0) **a game's week from one source**, the league's calendar (league-now.ts weekAt, tested): game-names.ts, the results' weeks (results.tsx) and a week's projections (projections.ts) read it; no counted week (a calendar not read says the date); Start a game's spec route and readQuestions pass the request's providers (sports/index.ts providersFor). The Prop sheet's "Bills at Chiefs, Week 3" was the spec route asking ESPN, not the stand-in. (1) **S4's reveal** (sports-cats-world.js --games=h2h --link=basketball/wnba: the local `nba` show holds espn:basketball/nba): a sport's held-week reveal asks "Show <week>'s results?" ("Show results"), the page's button "Show <week>'s results", the opener and slides name the week (never "Episode 4"), no "Nobody went home" beat on a sport; a categories week's slide says "You lost to the middle" over "Took 2 of 9 · Still 1st · 21 categories won, 15 lost" and the week's strip (episode-view.ts categoriesMatch, tested; categories.tsx CategoryStrip), never "by 5" or the starters' "0". (2) The slate's Games row before ("Pick 3 more · locks Thu 1:00 PM") and over ("Week 12 picks · Jordan won · you were 2nd") and Squares' Home row mid ("5 picks · Jets lead by 3 · 22 squares") shot; a squares game's last pay is "the final score" (payWords, payNames: "You won the final" read as the game). Grid: categories reveal mid, slate games before and end, squares home mid to B. **Left, in order:** (a) live-line's early-settle push (D, part 38: an Over passing its line, a part's winner at its end, to who sees the score; came-true only is this part's lean; a pure settle rule out of watch-yours.tsx's totalAnswer/partAnswer into lib/sports, a job beside game-pushes.ts pushSquaresPays, the own-clock hold as tellSquares' safe.until); (b) categories' chip and door: no world puts a categories season on a sport's live watch along (the bench's zt-gb games have no live view): a world first (a stand-in league event in the season's next week, its lines on the bench's athletes); (c) noticed: the reveal's GIF beat says "Add your GIF for G 4" (show.words.ep: a code; "Wk 4" on a slate), the over world's Bills at Chiefs "3 of 4 right · 1 to go" after the final, the bench world's own names ("active-roster", "Synthetic game 4"); the NBA test's Week 9 against Week 10 not reproduced (no data here: likely the league's today against the next week Start a game offers on a Sunday night). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same at each slice).
**Part 40 (2026-12-21):** **A call that came true is told; categories on the watch along** (decisions.md 'Lane 6 (sports), part 40'; story https://claude.ai/artifact/PuDuXXN8wyLsDdQhZBwZUG): (1) **live-line's early-settle push**, came true only: game-pushes.ts pushCallsSettled, from the hourly job after the squares pays, tells a whole game's total passing its line and a part's winner at its end (a one-question part game's periods from game-asks.ts's offer by its id; a Prop sheet's total too) to who made it and sees the score, once a call (`sportscall:<league>:<ep>:<question>`), held in the bell behind an own clock (`safe.until`: the play that passed the line, the next period's first play); game-push.ts callTruePush "Your call came true: Jets won the 1st half" / "Eagles at Jets · 10 to 7"; the settle rule one pure module (lib/sports/call-settle.ts, tested), read by watch-yours.tsx's totalAnswer and partAnswer too; sports-push-check.js --calls. Grid: live-line's bell mid D to B. (2) **S4's chip and door**: a world first (sports-cats-live.js: sports-cats-world.js's head to head's next week relinked to a stand-in WNBA game under way, header and clock only); the chip the place, the row "Lost to the middle · took 2 of 9" (game-glance.ts catsLead over categories-view.ts glanceCats, which results.ts's catsOf became: one read for Home and the watch along, tested); the door's card "1st of 3 · 21 categories won, 15 lost" and "Last week: ..." over the strip, never "You 0 · Bo 0"; the world's games named as Start a game names them ("Categories", "Roto"). Grid: categories' wa and door mid M to B. (3) A sport's reveal's GIF beat "Add your GIF for <the week's long name>", never "G 4". **Left, in order:** (a) the over world's Bills at Chiefs "3 of 4 right · 1 to go" after its final (part 39's noticed, not reached); (b) categories live: "Winning 5 of 9 against Bo" needs the week's lines read live (a live line is the plays added up: the stand-in writes no basketball plays; a basketball play feed in fake-espn.js, or a tape); roto's chip and door (M); (c) noticed: every game row's kicker on the watch along is the caps label (a sentence in caps, against DESIGN's reading layer: the shared row's, the redesign lane's call), a basketball game with no plays draws an empty brown court block under the Yours panel, the bench world's week names ("Synthetic game 4"). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same at each slice).

**Part 41 (2026-12-21):** **No part game's final kept its plays; the empty court; roto on the watch along** (decisions.md 'Lane 6 (sports), part 41'; story https://claude.ai/artifact/JG5nj7wcE3bF5FWoLqkSfM): (1) **part 39's noticed "3 of 4 right · 1 to go" was a real bug** (d465f850, the 1.1 tip; long checks on it: golden 5 seasons and 14,140 reads the same, Below Deck 11 and 12 "made no game" in this lane's database, its show's set_up_at NULL; blind TC41 124 of 125, game 35's known trivia item; the rehearsal every invariant, e16916cc's engine the same): finals.ts partReads asked for settings.game's part (PART_SQL now either, settings.gamePart being what Start a game writes) and cache.ts withCache dropped the provider's plays, so keepPlays never kept one and a part question went back to "waiting" for good at the final. A tied half says "No winner · it doesn't count" (SportGlance noContest), never to go; matchupWords' `final` says "1 settling" on every caller. results-world.js playFinals writes each final's scoring log. (2) **scripts/backfill-part-plays.js** (5567bb65): dry run, --fetch, --apply (one transaction, idempotent), local or a Neon branch by --endpoint, never production; proved on the zt over world; production's backups carry no sports tables, so its 3 part games (Panthers at Buccaneers, Week 12) need a branch's dry run (the main session's). check-sports-couch.js's down deletes sports_plays. (3) **The empty court** (2fb5ca67, the main session's 5:35 AM): a quiet card of the matchup and its start in the sport's word, or how it stands with "no plays in yet", at the strip's own height; football's field head the same words. (4) **Roto's chip and door** (b5e95b7c): glanceLead and the watch along's leadWords said bare points for roto ("1 roto point ahead of Cy" now); the door "1st of 3 · 22 roto points" over the page's roto strip (RotoStrip); the header says ESPN's "Top 5th" with no plays and no clock. Grid: categories' frames p41-roto. **Left, in order:** (a) categories live ("Winning 5 of 9 against Bo"): worth building next: fake-espn.js basketball plays (summary `plays` with participants and score values) on athletes the stand-in maps to the bench's cast (season_cast espn ids), so a live line is read as the plays added up; (b) the grid's next thin views on the big 4 (door, reveal, bell, chip); (c) noticed: the watch along's header says "Live" under "STARTS 8:07 AM" before the start (the clock's mode word, not the game's), the shooter's Watch from tap misses a game not begun on the live-<key> view (peek used), Below Deck's set_up_at NULL here keeps golden's two Below Deck seasons from replaying. Long checks once, on d465f850 (the engine's kept plays): later slices are words, a script and screens.

**Part 45 (2026-12-21):** **Roto at your moment; a categories season's final week; the end, found broken** (decisions.md 'Lane 6 (sports), part 45'; story https://claude.ai/artifact/7P9KPbjrj8FNZiYKCMqUYX): (1) **Roto behind live** (c753be52, no src change): catsOn already asked the at read for roto. sports-cats-live.js --game=roto now serves a recorded MLB game's pitch-by-pitch (mlb-401907924, through the middle of the 5th) on the bench's cast, and sports-types-shots.js takes --at=top-<inning>|bottom-<inning> (baseball's Where are you?). Bo is holding scores and marked through week 4: 17 roto points and "4.5 behind Ann" at the top of the 2nd, 19 and "1 behind Cy" at the top of the 5th. A seat whose mark is a week further back stays at its mark (momentMarkOf). (2) **S4's door at the final, M → B** (4cf4f815, 706307b3): in head to head with no playoffs, the season's last week says what it asks of you under this week so far ("Final week: Take 3 of 9 and you win the season", "Take all 9…", "You can still win it if Cy slips", "1st is out of reach", "You've won the season, whatever happens"). categories-view.ts seasonStake checks each other pairing's split; lastWeek is the game's end (endEpisode, else state.seasonLast), never the latest week listed: a real NFL league holds 17 of its 18 weeks. game-glance.ts stakeWords. sports-cats-world.js now sets the span's end as Start a game does; without it a finished world showed a week 7 against the others' middle. **Left, in order:** (a) **a spoiler, first:** on the over world (--completed=6 --events=6 --ann=5), Ann's Home Games row says "Bo won · you were 3rd" beside Show all while her page still holds week 6. The end glance reads the game as over past her mark; find the read (results.ts / game-glance catsWords' `over`), add a unit case, and say it held; (b) Bo's page at the end says "Season over · You won · 0 points": a categories game says its record, never points; (c) categories' reveal at the end (show-h2h on that world: the shooter now taps a held week's results button, but the tap still said none: the first try revealed Ann's week without the shot, so retry on a fresh world); (d) the rest of part 45's list: best ball's chip at the final and reveal at the end, head to head's door at the final/end and its bell mid/end; with playoffs, the last regular week seeds them (not said); roto's final week says nothing more. (e) Noticed: the bench's colliding surnames show with an initial ("A. Alvarez", "V. Alvarez") where there's no number, fine by the rule; in the roto world the play log and the live strip name the recording's players (box names), while the lines are the castaways'. Part 44's noticed items stand. No long checks: nothing scores differently (scoring-shapes --diff --ref=58d84b4c: every read the same).

**Part 46 (2026-12-21):** **A season's end, said right everywhere** (decisions.md 'Lane 6 (sports), part 46'; story https://claude.ai/artifact/MsAsuZu6g4G6HuZUwtxMAi): (1) **The spoiler** (8d21564a): mostly the world's. sports-cats-world.js --link moved the show to the WNBA but left its games on basketball/nba, so the phone held week 6 by the WNBA's hold window while held.ts ageMarks aged Ann's show mark to 6 by the NBA's, and the card read the season as over. The world now moves its games' league with --link (and takes --recent=<hours>: at a day on, basketball's 24-hour pace window counts the last week watched within minutes). The glance guards anyway: an end said while a begun game of it is held on the phone says "6 results hidden" beside Show all, never who won (sportGlance; a points race too). (2) **Bo's page** "You won · 28 categories won, 25 lost, 1 tied" (game-glance.ts catsTally; roto its roto points), never "0 points". (3) **The reveal at the end** (101ff8df, 54255145; impeccable critique): the week that ends a game says how the season ended: head to head under its week ("Took 6 of 9 · Bo won the season · you finished 3rd"), a table game as its headline ("You won the season" over "145.3 points ahead of Bo"), never "Still 1st" (episode-view.ts seasonEndWords, RevealPart.ended); a sport's cover says "Results from", never a show's "Last time on"; the ladder's numbers in num's format ("1,023.9"). The shooter's show-<key> answers the reveal's ask and waits for it; --slides=N walks the slides. (4) **The season graph plots what decides it** (7028a3f5, the main session's call): race.ts raceMeasure, categories won for a season ranked by categories (Bo's line leads the season Bo won; it plotted matchup wins), wins by record, roto points; the Wins | Points switch only by record. **Letters:** categories' page end B, reveal final and end B; best ball's reveal at the end recorded for the sports side (its letters the shows'). **Left, in order:** (a) best ball's chip at the final: sports-cats-live.js has no football kind (add one on tests/fixtures/espn/nfl-401873105.json, then live-bb/door-bb on --games=bb --completed=4 --events=5); (b) head to head by points' door at the final and end and its bell mid and end: sports-cats-world.js needs the bench's `season` game (football/nfl, slate 4: Bench.resolve's 'season'), then the same stand-in; (c) a sport's game that ends gets no winner's slide of its own (reveal.tsx's finale beat is a show's: `out` place 1); the game slide now says the end, which may be enough. Noticed, not taken: the categories page's Wins | Points switch is gone for a categories season, so its matchup wins show only in the grid; the end's Home Games row for the winner says the record without "You won" (Bo: "28 categories won, 25 lost, 1 tied" beside the chip). No long checks: nothing scores differently (scoring-shapes --diff --ref=320b67ab: every read the same).

**Part 47 (2026-12-21):** **Best ball's last week; a head to head season's championship said as a matchup** (decisions.md 'Lane 6 (sports), part 47'; story https://claude.ai/artifact/HicX7hbPuHHD73UfeLAXNP): (1) **Best ball's chip and door at the final week** (a00f5007; impeccable critique): a week still being played gives each player's points so far (game-view.ts statsPoints, the whole line's; holdingsOf reads it: it said "–" beside a touchdown); a line leads with yards and touchdowns, live and behind alike (box-words.ts leadLine: "151 pass yds", never a QB's "9 CMP"; "3 targets", never "TGTS"). sports-cats-live.js has a football kind: the recorded Bills at Patriots (nfl-401873105.json) cut at 5:16 of the 3rd, its box's people the season's castaways by position (their own bench ids, so the lines at your moment find them), each side's defense a DEF; a slate's week relinks its one game; the bench's teams and the league state's tribes are kept and put back by `down`. Linking the castaways to their season rows (for numbers) moved the world's season totals (score.ts peopleOf reads a linked castaway by row), so the made-up players show no numbers. (2) **Head to head by points (S3)** (df426d5b; impeccable shape, then critique): sports-cats-world.js --games=season (the bench's NFL Season league, slate 4; playoffsBy 4 makes week 4 the championship with --events=5). The glances said a points race ("82 points behind Ann") and the chip "Tied 2nd" on a tie the seeds broke; now the head-to-head module's words through game-glance.ts matchLead/matchNow: "The championship · up 1.9 on Ann" beside the place on the watch along's row and Home's Games row (results.ts passes `match`); the door's card the title game's two sides over the season by record (live-view.tsx MatchHere); a tie the table broke by rule isn't one (modules.ts tiedWith, head-to-head and categories only). The bell: the week that seeds the playoffs "you play Ann for the title" / "out of the playoffs" (game-push.ts weekResultPush `next`), a week against the middle "You lost to the middle" (never "Bottom half": one push expectation moved on purpose), the end by its championship "Ann won the championship · beat you 151.8 to 142.9". **Letters:** none changed (best ball's and head-to-head's are the shows'; the sports frames recorded). **Left, in order (the main session's word, 2026-12-21):** Ann's held page at the end: (a) "The championship · Next game Tue" beside a title game already played (a finished game never says next); (b) "Set Wk 4's lineup" after the lock; (c) two Show controls on one page; (d) Home's On TV "Nothing of yours on this week" while the championship was live; each a unit case and a before/after frame. Then: Cy out of the championship and holding scores, his door doesn't say he's out; the grid's next thin views on the big 4. No long checks: nothing scores differently (scoring-shapes --diff --ref=2f9e24f0 and --ref=a00f5007: every read the same).

**Part 48 (2026-12-21):** **Wrong states on the Season league's championship and end; a held seat's door** (decisions.md 'Lane 6 (sports), part 48'; story https://claude.ai/artifact/4n6nXAKSyWrHhKc31E3U7J): (a) and (b), Ann's held page saying "The championship · Next game Tue" and offering "Set Wk 4's lineup", were **the world's, not the product's** (e38e8080). sports-cats-world.js --recent measured the clock from a slate week's first game, so week 4's last two games were final but started a day after the clock (part 47's "Tue 6:58 AM" was week 4's game 3, not week 5's). With all of week 4 past, the page reads "The championship · Wk 4" and offers no lineup. (c) **One Show a page** (e38e8080): this-week.ts weekShowOf. The page's yellow reveal while a week waits behind your mark; the card's outlined "Show Wk N" only where the page draws no reveal (game-week.test.js). (d) **Home's On TV** (7345a5aa) was the product: the row leaves sports out (they're on the scores strip under it), but its empty words said "Nothing of yours on this week" above Bo's live championship. Now guide.ts onTvRow (the row's cards and words in one read) says "No shows of yours on this week" when a sport of yours is on this week (guide.test.js). (e) **A held seat's door** (286be3da; the decision: your matchup and season through your mark are yours, the week's points aren't): head to head's door held shows Cy "3rd of 3 · 0 wins, 3 losses · Out of the playoffs · Ann and Bo play for the title" and the season by record. In the title game it shows the round, both sides by record, then "Points show when your clock reaches the final". game-glance.ts matchNow `held` drops weekLive; live-view.tsx MatchHere held; the fold line's place by record stands held (sports-game-glance.test.js). **Letters:** none changed (the frames recorded, p48/*). **Noticed, left:** Home's Up next hero says "Tue 10:11 AM · All set for Wk 4" while the championship is live on the strip under it (the redesign lane's "never All set" rule, and Up next naming a later game of a week under way: the main session's to route); the bench's made-up players read "A. Alvarez" on the page's matchup table (an initial: the bench's generated names, no numbers). **Next:** the grid's thin views on the big 4 (door, reveal, bell, chip). No long checks: nothing scores differently.
**Part 49 (2026-12-21):** **The Betting pool (sp-bank) on the big 4's thin views, then two of its noticed items** (decisions.md 'Lane 6 (sports), part 49'; story https://claude.ai/artifact/7s3912jRTyN2859u1XG8FW). The bank module's watch along chip, row, door and bell were all missing on sports, so a Betting pool read as a Prop sheet (redesign-map-world.js --bank: Bills at Chiefs played, Eagles at Jets on, Cowboys at Giants to come; 500 to bet on the total, the margin, the top passer or a ticket). (1) **The watch along** (057fb585): matchup-couch.ts carries the bank (its questions, everyone's bets you may see, the top player's provider ids); bank-view.ts settles each bet at your moment (an Over once past its line, the rest at your clock's final, the engine's verdict first) and says it. The chip says "250 riding", then "Bank 550" (it said "Tied 1st" at 500 each); the row "250 riding on 3 bets", then "Bank 550 · up 50", over a chip a bet; the door your bets a line each with each stake and what it did ("100 on", "+50", "−100"), everyone's bank only once one has moved (it drew a table of 500s over an empty "Your calls"); the recap "Bank 550 · up 50" at your moment (it said "All 3 tied" while the server held the bank at 500). (2) **The bell** (057fb585): game-push.ts bankPush, "Jordan won the Betting pool on Bills at Chiefs" over "Your bank 550 · up 50 · tied 2nd of 3"; held "Results ready: …" / "Your bank is hidden" (it said "You were wrong: Under 47.5"). (3) **The rows** (948c9de9): game-glance.ts bankGlance on the league's Games tab, Home's Games sheet and sports rows, "3 bets · 250 riding" ("· under way", "· score hidden"), at a final you've seen "Bank 550 · up 50 · tied 2nd" (it said "Your pick: Under 47.5"); the finished row "Bank 550 · up 50 · Jordan won · you 2nd" (it said "2 of 3 right · +550"), held "Your bets: 3 · 250 riding". (4) **The main session's two from (3)'s notice** (9a255265): an athlete in a result is surname and number (game-glance.ts athleteWords: "Mahomes #15", "Cook III #4"; the results rows, Pick a few's glance, the bell's pick words; results.ts carries the roster's number), the suffix kept as surname() keeps it; a Betting pool's bets left out of "Your picks this season" ("3 of 8 right" became "1 of 5"). **Letters:** none changed (the bank module is the shows' too; the sports frames recorded, p49-*). **Noticed, left:** the chip's word is the game's first word, "BETTING"; an Over coming true mid-game has unit cases but no frame (the world's live game never passes its line); the recap's badge says "You: 2nd of 3" where the place is shared (recapStanding's rule below 1st). **Next:** the grid's thin views on the big 4: weeks-won (sp-weeks, Weekly high score: every view M), head to head pick'em (sp-h2h-pickem), the lineup's bell and reveal at the end. No long checks: no engine, rulebook or scoring change (scoring-shapes --diff --ref=d9d8f34a and --ref=948c9de9 every read the same).

**Part 50 (2026-12-21):** **Weekly high score (sp-weeks, a season won by weeks won) on every view, then weeks as one rule** (decisions.md 'Lane 6 (sports), part 50'; story https://claude.ai/artifact/XfLjbTd7NQ1WsgavNrctWu). Every view read the gallery's Weekly high score as a points race (sports-cats-world.js --games=weeks: the NFL Season league ranked by weeks, slates of 4; sports-cats-live.js --game=weeks for a live Week 5; the explorer now connects a stats game ranked by weeks). (1) **The rows** (2b3a9f7a): results' seats carry weeks won; Home's row and the league's Games tab "2nd · 1 week won · 2 behind Ann" (it said "2nd · 92.8 points behind Ann"); an outright winner "You won · 3 weeks won". (2) **The watch along**: while a week is counted, its race (game-glance.ts weekRace: each seat's total less its scored weeks), the chip "1st", the row "Up 1.9 on Ann this week" (it said "536.9 episodes won · 92.8 behind Ann", the season's points read as weeks); the door this week's points ranked, "1st this week", over "Season · 1 week won · 2 behind Ann" (it listed season totals); between weeks the season in weeks (weeksLead/weeksSeason); held behind live unchanged. (3) **The bell**: "Week 4 · Ann won the week" over "Weekly high score · you scored 142.9 to Ann's 151.8 · 1 week won · 2 behind Ann" (it said "You're 2nd"; results' week carries who won it, `top`). (4) **The page's graph** plots weeks won. (5) **The reveal** (the shows' slide too): "You won the week" over "1st · 3 weeks won", the ladder each one's weeks ("3 won"; it said "Still 1st · 92.8 points ahead of Bo"); a show's "Sam won the episode" (W15). (6) **One rule** (d490cfc4, the main session): seasonRaceOf plots weeks or episodes won for any game whose squares carry `won`, shows included (W15's page draws no race; a show's Standings race and the reveal's season race say "Episodes won"). **A leak checked, not one:** Home's row once counted Ann's Wk 4 while her page held it; both read the season's mark, and GET /api/sports/held's ageMarks aged it past the NFL's hold window between the two reads of one shot run (inside the window, --recent=2, both say "1st · 2 weeks won"; frames p50-held). **Letters:** none changed (weeks-won is the shows' module; the sports frames in its notes, p50-*). **Noticed, left:** a page loaded before /held ages a mark shows the older state until it reads again (staleness past the shield's window, not a spoiler); the door's fold line "9 of yours on it · 65.4 points" sums your players on the game, bench included, beside this week's 55.1; W20's reveal slide (Tribe Lineup) says "Still tied 1st · 1 point behind Jordan" with Jordan 1st on 29.5 and you on 28.5 (the redesign lane's); "0 weeks won" for a seat with none. **Next:** head to head pick'em (sp-h2h-pickem), then the lineup's bell and reveal at the end. No long checks: nothing scores differently (scoring-shapes --diff --ref=43fae963 and HEAD every read the same).

**Part 51 (2026-12-21):** **The Head-to-head pick'em (sp-h2h-pickem) says its matchup on every view, after a join bug that put everyone on a bye** (decisions.md 'Lane 6 (sports), part 51'; story https://claude.ai/artifact/T3CrDU2Tjg6Tqe4gt2ejwJ). The football week with the gallery's Head-to-head pick'em on this week's slate (redesign-map-world.js --h2h: alex, riley, jordan and sam, each with the week's Pick'em picks; the explorer connects no answers game on a sport, so the witness is the real routes). (1) **A join bug** (9e92e217): joining by code (join-league.ts) never kept the new seat in the head-to-head schedule (MatchupLogic.settleSeats ran only in withLeagueLock); a game whose answers live outside its state gets no later write, so only its maker was ever kept and every seat's week read "A bye · Nobody to play" with four in. Kept on the join's own write now (answer-matchups.test.js). Production: an answers head-to-head game whose seats joined by code keeps its old seat map until its next write, which keeps them from the first week still to play. (2) **The rows** (7a67f0a0): Home's row, the Games sheet and the league's Games tab "Down 2 to Sam" once a pick has settled (results.ts: this week's right picks a seat are the matchup's race, match.live, never a table by them; it said "4th · 1 point behind Jordan"); before the week "All 7 picked · against Sam", begun with nothing settled "Playing Sam · under way", a begun final held "2 results hidden". (3) **The watch along**: the chip "Down 2" and row "Down 2 to Sam" at your moment (watch-yours.tsx atYourMoment from the week's share; they said "4th" and "No games yet"), the week's end "You beat Sam · 3 right to 2"; the door the week against Sam (WeekHere `against`: "Down 2 to Sam · 0 right to 2", each game a line, Sam's face on the team Sam picked, faded once wrong) under "No week decided yet" (it said "1st of 4" and each side's 0-0 where the week's score goes). (4) **No place before any week is decided**, points head to head too (game-glance.ts matchLead: the chip the race, else "–" with "Sam next" or on the watch along "Playing Sam"; the door's season list without places). game-glance.ts raceWords/raceAt/raceEnd. **Letters:** none changed (head-to-head is the shows' module too; frames p51-*). **Not shot:** the bell and the reveal at the week's end (--phase=over, next part), and the held door after (its words: "Against Sam · 2 hidden", each held final "Hidden"). **Noticed, left:** the game's page shows two dashed boxes under the opponent's face (the lineup slots of a game with no lineup) and "0–0 · 0 for" in its Week by week (points for, in a pick'em); the door's fold line "9 of yours on it" (part 50's) still open. **Next:** the head-to-head pick'em's bell and reveal at the week's end and its page, then the lineup's bell and reveal. Long checks (9e92e217 changes who a head-to-head schedule keeps), at 7a67f0a0 against 16b12bc2: golden.js 118 games and 14,140 reads every one the same (Below Deck 11 and 12 couldn't start a game in this lane's database, as before); blind.js run --bots The Challenge 41, 125 games, 124 played through (its one problem BACKLOG 571's trivia bot; the run stops at The Challenge 40, not loaded here); season-forward's rehearsal on prod-2026-12-20, every invariant holds, no read differs. The 12-20 backup has no answers head-to-head game (one head-to-head game, a lineup's, no seat missing): 9e92e217 rides with release 2.

**Part 52 (2026-12-21):** **The Head-to-head pick'em's week is told, revealed and listed as picks right; pick chips never cut a surname** (decisions.md 'Lane 6 (sports), part 52'; story https://claude.ai/artifact/LSmHiHfLCBLZntSiZ8eX3e). (1) **The bell** (9657e5f7): game-pushes.ts skipped every season-long game of picks, so the pick'em's week was never told; head to head on picks now goes through tellWeek: "Week 12 · You beat Sam" over "Head-to-head pick'em · 6 right to 4 · you're 2nd", held "Week 12's result is ready" (sports-push-check.js --games=h2h on --phase=over). (2) **Picks right, never points**: MatchupLogic.byRight (a game of questions alone, a point each) puts `right` on MatchupView, read by match-words (MatchIn.right), results (WeekGame.right) and the page: the reveal "You beat Sam 6 right to 4" (it said "by 2"), the plate "Wk 12 · Beat Sam · 6 right to 4" (it said "6–4"), Week by week "1–0 · 6 right" ("0 for"), the week's block, the glance's fact, the rules "more picks right that week wins it" (describe.js). The reveal's first week decided says the place alone ("2nd", it said "Down to 2nd" from everyone's 0-0); its night beat says "Week 12's games" ("Episode 12's games"). (3) **Between weeks**: the glance read last week's finals as this week under way ("Playing Jordan · under way"); results.ts gives GlanceMatch the next week's games, so it says "2nd · Jordan next". No dashed lineup slots under the opponent of a game with no lineup (this-week.ts). The Games sheet keeps a sports row's place beside a due move (start-game.tsx), as a show's row does. (4) **Chips** (the main session, from the user, 21ae01bc and 42e09cda): the watch along's pick, leader and team chips set the surname alone on line 1, never cut, a named size down from 9 letters (text-detail, text-badge), the number leading line 2 ("#26 · RB"), the team dropped past 12 characters (game-glance.ts chipLines). **Letters:** none changed (head-to-head is the shows' module; the chips are the watch along's). **Not done:** the chip check on the big 4's 10 longest real surnames each, three across at 390 (the redesign world's names are short: its before frame shows no cut); the reveal's after frame still shows the dot dropped in 21ae01bc (not reshot); the held door (alex held: "Against Sam · 2 hidden") and the main session's three door items (12:35 PM note: your pick as your face, "Sam +1" for "Wrong", the record line). Checked on master, not fixed here: GAME-NIGHT (9f637a50) and the Over/under slash (chip-word.ts) come with the merge. **Noticed, left:** the watch along's tabs at 390 show CALLS cut at the right edge (the main session's sliver item; not judged here); "Your answers" lists teams by full name ("New York Jets, New York Giants, ..."); "+1 · Next game locks" on Your call; "STARTING · 40 min behind" over "UNDER WAY · NO PLAYS IN YET" with an empty field (the empty-court item). **Checks:** tsc, eslint (style baseline) on touched src files; the sports unit set 1,140 pass, 1 skip (new cases in answer-matchups and sports-game-glance); scoring-shapes --diff --ref=b8a31e1a every read the same. No long checks: no score moves (byRight is a view; the walk and its points are unchanged); the rules' words change only for head to head on one-point questions. **Next:** the chip check on long surnames, the door's three items and the held door, the lineup's bell and reveal.

**Part 53 (2026-12-21):** **Pick chips keep the team; a surname is the roster's last name; the watch along's tabs say how many more** (decisions.md 'Lane 6 (sports), part 53'; story https://claude.ai/artifact/DiMomDLczj9RF7xErQfCcX). (1) **Chips** (c283b3c2, the main session's rule): line 2 drops the position first, never the team ("#87 · PHI"; hockey keeps both where they fit, "#6 · D · PHI"; game-glance.ts chipLines). **The check** (scripts/dev-test/chip-surnames.js, reusable): `names` reads the big 4's 10 longest real surnames each from ESPN's rosters (`--from=app` what this database's seasons show), `shoot` puts them on alex's three Pick a few picks three across at 390 and fails on a cut or a taller chip: 40 of 40 whole, the team on every one; a third chip shows 18-69% before the row scrolls (a scroll, not a cut). sports-types-shots.js records a watch along's chips (name, line 2, box, share in view). (2) **Tabs** (cad64013, the main session's sliver item): past the strip's room "+N" sits over the fade (a tap scrolls them in) where a lone colour square read as nothing; a tab half in view or more isn't counted (chip-word.ts hiddenPast). Shot on the sports and the show watch along ("+4", "+9"; the show's look otherwise the same). (3) **Surnames** (d7ee1613, the main session): "John Michael Gyllenborg" showed "Michael Gyllenborg". surname(full, last) prefers the provider's last name with what follows it; ESPN's lastName read from the roster, the box score (each big-4 readBox) and the leaders (kept through live-proxy.ts); migration 0488 season_cast.last_name, written at each roster read, stamped per read (cast-props.ts castLast) onto the cast faces, the answers' faces, the roster route and the matchup players; castName prefers it. Production heals at each season's next roster read (about two days for the NFL, NBA and NHL; MLB at its next fill). **Letters:** none changed. **Not done:** the door's three items (12:35 PM note: your pick as your face, "Sam +1" for "Wrong", the record line) and the held door; the head-to-head reveal reshoot (--phase=over, show-h2h --slides=3); the lineup's bell and reveal. **Noticed, left:** string-only surname sites still use the old rule until their inputs carry the last name (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx; bracket.tsx parked); the chosen tab's right edge takes the strip's fade when the count sits beside it; "UNDER WAY · NO PLAYS IN YET" over an empty field on the live Eagles at Jets (the empty-court item); "Your answers" lists teams by full name (part 52's). **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set 1,142 pass, 1 skip (new cases in sports-game-glance, game-name, sports-matchup-game, game-week); scoring-shapes --diff --ref=cad64013 every read the same. No long checks: nothing scores differently (a name's surname and a chip's words). **Next:** the door's three items and the held door, the reveal reshoot, the lineup's bell and reveal.

**Part 54 (2026-12-21):** **A head-to-head pick'em's door says whose pick is whose and what each game did to the race; the week's end and its reveal agree** (decisions.md 'Lane 6 (sports), part 54'; story https://claude.ai/artifact/Gamzrm3qSCJHnHMEa1XLK2). (1) **The door** (065f8695, the main session's 12:35 PM items): your pick is your own face as Sam's is (an underline read as decoration), every face on its team's top-right corner (yours on the home side's left met Sam's on the away side's right), yours just left of Sam's on a shared pick, a face fading once its pick lost; a settled game's word is its swing (game-glance.ts swingWords: "You +1", "Sam +1", "Both +1", "Neither"); before any week is decided "Your record starts when Week 12 ends, Thu" (recordStarts, the week's last game's day). Held: "Against Sam · 2 hidden", each final "Hidden", no face faded. BACKLOG 623's backfill header reword rides in it. (2) **The week at your mark** (14836628, found reshooting at --phase=over): held at Week 11 after Week 12's finals, the door said "Week 12" over Week 13's games; WeekHere and the record line now read the matchup's week (MatchupView.next.episode), "Your record starts with Week 12's results" when its games are over. (3) **The reveal** (e8d93b60; slide 3 confirms "You beat Sam 6 right to 4"): the watch along raced Week 12's picks against Week 13's opponent ("Down 1 to Jordan"; weekOpponent: the game's own week's opponent); the night slide said "No wins for you in 1" for the week's Pick'em alone (night-words.ts nightsHead: one game says its outcome by name, "2nd in the Pick'em"; shared reveal, only the one-game case moves); a week's picks read "AnsweredAnswered" in the 56 px box (week-pick.ts picksRight: "6 of 7 right", the box "6/7", RevealAnswer.short). sports-types-shots.js waits for a reveal's first slide before its --slides taps. **Letters:** none changed. **Not done:** the lineup's bell and reveal; the string-only surname sites (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx). **Noticed, given back by the main session to this lane (first next part):** the held h2h page shows two yellows (Show Wk 12's results keeps it, the YOUR CALL tag goes quiet); "Who wins? +1" doesn't say what the +1 is for ("Your pick · +1 if right" before, "You +1"/"Sam +1" after). **Noticed, left:** "UNDER WAY · NO PLAYS IN YET" over an empty field (the empty-court item, 5:35 AM note); the watch along's race at your moment reads the table's season totals, right only in the season's first week (a later week's race would count earlier weeks; check with a second week). **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set with week-pick and reveal 1,171 pass, 2 skip, 0 fail (new cases in sports-game-glance, week-pick); scoring-shapes --diff --ref=323375d3 every read the same. No long checks: nothing scores differently (door and reveal words, a reveal read's answer words).

**Part 55 (2026-12-21):** **One yellow on the held head-to-head page, a call that says what it's worth, the lineup's reveal by surname** (decisions.md 'Lane 6 (sports), part 55'; story https://claude.ai/artifact/85hzZkdtvatk3tFbfea9nL). (1) **The held h2h page** (3029f47a, the main session's two items on part 54's page; redesign-map-world.js --h2h --phase=over, alex held): under the held week's Show (the yellow, the page's move) a due call keeps its plate, its YOUR CALL tag quiet (game-page/model.ts quietStrip), and a call on another week than the plate above names its own ("Wk 13 · Who wins?"); a call's points say what they're for (worthWords: "+1 for each one right" a week of games, "+3 if right" one call), never a bare "+1". A settled call leaves the strip; the door's rows carry the swing ("You +1"). Found in the same frame: the held Wk 12 plate said "First game Mon, Dec 28", Week 13's open picks' first game (this-week.ts ownWhen: a matchup's plate says only its own week's time). (2) **The lineup's reveal** (aa439f29; sports-cats-world.js --games=season --recent=2, Ann held at Week 3): the slide named starters by first name ("Devon", "Harper"); now the surname, never cut, a size down when long, the number under it (moves.ts faceLines over chipLines), from the read's stamp where the game's people are linked (episode-view.ts athleteOf), else the roster by name (faces.ts useCastNames, now with `last`). (3) **The lineup's bell**: the week told right both ways (Bo shown: "Week 4 · You beat Cy · 142.9 to 132.9 · you play Ann for the title"; Ann held: "Week 4's result is ready"). **Letters:** none changed. **Not done, first next part (the main session's word, 2026-12-21):** a sports lineup never gets a "Set your lineup" reminder (db/reminders.js reads airing show seasons only; pick-pushes.ts covers picks): owed only when the lineup needs you (an empty starter slot, a starter on a bye or ruled out, never set this week), once, about an hour before the first affected game locks, never after the lock or twice for one problem; "Your lineup · Kelce is on a bye · locks 1:00 PM", several "3 lineup spots need you · first locks 1:00 PM"; a holder on a delay gets it too (no score, no result); check-new-notify.js's pattern, db/reminders.js's show path unchanged; unit cases on when it's owed, a bell frame at 390. Then the string-only surname sites (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx) and the watch along's race at your moment (watch-yours.tsx atYourMoment reads the season's totals; prove with a second week). **Noticed, left:** the sports-cats world without --recent sits a day on, so the pace window marks Ann's week watched (her page showed Week 4, her bell "hidden": part 46's artifact); the bench's made-up athletes aren't linked to season rows, so no numbers there (real rosters carry them); a row's clash initial ("W. Brooks") stays where two read the same and no number tells them apart. **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set 1,174 pass, 2 skip, 0 fail (new cases in game-page, game-week); scoring-shapes --diff --ref=c64154b7 every read the same. No long checks: nothing scores differently (strip and plate words, a reveal's names).
**Part 56 (2026-12-21):** **A sports lineup's reminder, only when it needs you; the surname sites take the roster's last name** (decisions.md 'Lane 6 (sports), part 56'; story https://claude.ai/artifact/RtNgvuLF53wLtA1a21xWvp). (1) **The lineup's reminder** (60c81bc9, the main session's word): src/lib/sports/lineup-due.ts says what a seat's lineup needs on its first open week (no lineup at all, none set nor carried in; an empty starter's slot, by its label; a starter on a bye or with no game; a starter ruled out, bot-logic.js ruledOut), each with its lock (a ruled-out starter's own game, else the lineup's next lock: the first game still to start among the seat's players); src/lib/server/sports/lineup-pushes.ts, from the hourly sports job, tells each in the 90 minutes before its lock, once a problem (key slineup:<league>:w<week>-<ids>:<lock>; a problem in a kept key isn't told again), never after; the bell drops it at the lock (notify-prefs.ts reminderHolds). Words (game-push.ts lineupPush, impeccable clarify): "Kelce is on a bye · locks 1:00 PM" over "Couch Cup lineup · Week 14"; several "3 lineup spots need you · first locks 1:00 PM", empties of one label counted. Dry check: sports-push-check.js --lineups [--empty=<who>:<n>] [--send]; on S3 at Week 5 less an hour only Ann (two short) is told, and a rerun tells nobody. Bye and out can't be shot on the sports-cats world (made-up athletes, no roster links): unit cases. db/reminders.js's show path unchanged. (2) **Surnames** (40615d70): a person's pick carries the roster's last name beside its number (results.ts lastOf), so the glance, the bell and the results rows say "Sturdivant #17" (athleteWords(name, number, last)); a single person's pick now says its number too; this-week.ts's starters on now or to come, and the stats table's rows (leaders.ts jerseysOf `lasts`), by the same surname. No frame: no world carries a two-word first name with a roster last name (unit cases). **Not done, first next part (the main session's word, 2026-12-21):** Home's hero says "All set for Wk 5" while Ann's Week 5 lineup has two empty slots: she's held at Week 3, action-items.js reads her at her mark (GhostLogic.viewFor → rewindTo drops gameStarts past mark+1; currentEpisode there is Week 4, locked). Where a game's locks are the real calendar's (rule 2), what's due reads the open week from the live state as the reminder does ("Set your Week 5 lineup · 2 empty slots · locks ..."), never "All set" while something live is due; one due rule for the hero, the strip and the reminder; spoiler-safe (week, slots, lock; a starter ruled out is roster news); own-pace games whose locks move with the mark and shows unchanged; unit cases both sides; keep it in the due rule (Home's files are lane 7's too). Then the watch along's race at your moment (watch-yours.tsx atYourMoment; prove with a second week). **Noticed, left:** the matchup panel's hurt plates (plate-parts.tsx PlayerPlate) name the provider's injured by its own name, with no roster row for a last name. **Checks:** tsc, eslint (style baseline) on touched src files; the sports unit set 1,186 pass, 2 skip, 0 fail (new: sports-lineup-remind, cases in sports-bank-view, sports-week-live); scoring-shapes --diff --ref=60c81bc9 every read the same. No long checks: nothing scores differently (a reminder; names in words).

**Part 57 (2026-12-21):** **One due rule for a sport's lineup, on Home, the strip, the game's page and the reminder; a head-to-head race counts this week alone** (decisions.md 'Lane 6 (sports), part 57'; story https://claude.ai/artifact/7Y4o8joEic4QkNAvBfuehv). (1) **The due rule** (45956890, the main session's word). The cause was wider than Ann being held: your moves read a state without the season's box scores, whose current episode is the first with no results stored, so every sports season past Week 1 read as locked and nobody, caught up or not, was told on Home. Part 56's rule is now src/lib/sports/lineup-due.js (CommonJS; .d.ts beside it): the first week still open by the real locks, on the live state, else the first whose games aren't listed yet (due with no lock). action-items.js's sports lineup item is its answer (`needs`), game-view.ts carries it as `lineupDue`, lineup-words.ts says it ("Set your Week 5 lineup" over "2 empty slots · locks Mon 10:45 AM"; "Fix ..." when it's full but a starter won't play), server/sports/lineup-stamp.ts stamps what it reads. Empty slots count only as many as the bench could still fill. A held seat can act on it: the moves sheet opens the open week's lineup when its own week is locked (own pace too: the lineups route takes a sport's week past the seat's mark), and a full one keeps "Change your Wk 5 lineup". The reminder says "slot" now. CARDS_FORMAT 21. Walk: scripts/dev-test/sports-lineup-due-check.js [--own]. (2) **The race at your moment** (2af1f162): proved on a second week first (redesign-map-world.js --h2h-last: a 0 to 2 week read "Down 1 to Jordan" with last week's 3 to 2 in it); moment-table.ts weekRaceAt counts the week alone; the door counts the game on your screen as it stands, as the chip over it does ("0 right to 2 as it stands"); a lineup's head to head at your final says the server's matchup. **Production** (the main session's question, counted read-only on the 12-20 backup): no sports game there has a lineup to set (26 live sports games, all picks or questions), so (1) reaches nobody yet; it wasn't tried on release-prep. **Noticed, left:** a head-to-head pick'em's page mid-week says "Next: Week 12 · Airs Mon 12:16 PM", a time already past and a show's word (game-page/model.ts stripOf's last line); the lineup sheet's tiles name athletes by first name on the made-up world ("AVERY A."), which has no roster links, so check it on a real roster; a lineup's head to head behind live at the final (the second half of (2)) has no frame, no unit case. **Checks:** tsc, eslint (style baseline) on touched files (src/lib/game/formats/format-timeline.js has one error of its own, untouched here); the sports, hub and moves tests 1,366 pass, 2 skip, 0 fail after (1), the sports set 790 pass, 2 skip after (2); scoring-shapes --diff --ref=88a90b13 every read the same after (1). No long checks: nothing scores differently.

**Part 58 (2026-12-21):** **A week stands as it did at your moment behind live; the phone reads ESPN itself when ESPN refuses the server; a lineup's sheet says who's out** (decisions.md 'Lane 6 (sports), part 58'; story https://claude.ai/artifact/Ako4yM8NiQ2XpHpRcn2nSC). (1) **A read at your moment** (8c9aa5af): `?at=` cut only games still being played, so a game final live was told whole to someone at its 2nd quarter, and one played after their moment too (categories since part 43; a lineup's matchup at its final). moment-read.ts toldAt says how each game is told (still to play, whole, cut from its plays), live-lines.ts asks a final's summary again to cut it, score.ts gamesFrom takes `at`. A lineup, best ball and a draft read there now as categories do (readsAtMoment, viewAtMoment), so part 33's gap is closed: the row, the door and the recap say the matchup at your play, and the week's result once it's decided (game-glance.ts matchHere); on the watch along of a playoff game the chip is the race, not the season's place. Unit cases tests/sports-at-moment.test.js; witnesses sports-cats-live.js --over --later, sports-at-read.js. (2) **ESPN refusing the server** (73b9ed77, the main session's; HOSTING.md): refused at both addresses the server is quiet for an hour and says `refused`; only then src/lib/sports/direct.ts asks ESPN from the phone. tests/sports-direct.test.js, check-espn-direct.js at 390. (3) **A sport's week under way** (06eef024): the game's page never says "Airs" on a sport, nor a time gone by (stripOf `sport`, `tells`). (4) **The lineup sheet on a real roster** (af8fcd7a, 90ea76a7 and the next commit; sports-draft-fill.js runs a draft whole): surnames with numbers, not "B. Purdy"; "Episode 12 · locked at airtime" over an open lineup gone; Out, Suspended, Questionable beside the name on the sheet and Out in the matchup; "You're set" never over "Fix your lineup"; a ruled-out starter has no projection and counts for none of a total (projections.ts sitsOut); nothing "Set" before the draft. CARDS_FORMAT 22. **Next, the main session's 5:10 PM list** (notes.md), none started: an own-pace sports game for someone with holding off opens and scores live (found so far: season-games.ts liveAt and guard.ts readSeenThrough hold a catching-up seat by its lateJoin whatever its owner shows); what a skip passes counts as seen; two alike bell lines name their game; the hockey draft room by the scoring stat (after live-test-nhl is merged). Then the grid's thin views, not reached. **Noticed, left:** a week's Pick'em behind live still counts every other final you've seen, not only those over by your moment (part 34's rule, right for someone who shows everything, but not what a lineup beside it does); at a title game's final nothing says how many starters are still to play; "Under way · last game Thu 8:20 PM" can read as last Thursday; "More than 44 points?" is answered "Under 44.5" on the league's Games tab; a held page says "Wk 11 and 12 are waiting for you" while Week 12 is still on; while ESPN refuses the server, a lineup's live points stand still (the server counts them). **Checks:** tsc, eslint (style baseline) on touched files; the sports, hub and moves tests 1,373 pass, 2 skip, 0 fail; scoring-shapes --diff --ref=fce38b99 every read the same. No long checks: a read with no moment is worked out as before, and nothing scores differently.

**Mid-game calls, the design round (2026-12-21):** calls that come up by themselves during a game, mocked three ways over the real watch along on Cowboys at Rams (401873136), waiting on the user's pick (which look, how many a game). Everything is in docs/design-round/midgame-calls.md; story https://claude.ai/artifact/9eRXh33fGBz29DS5BkG7QR. Recommended: A, a lower third hung under the field, landing in the strip's row (C) to be watched, C's row asking on a phone with under 280 px of chat. The lab is dev only (src/new/dev/midgame-lab, `/midgame-lab?page=live&league=&event=&look=third|chat|strip&phase=...`; shots and clips by scripts/dev-test/midgame-lab-shots.js and midgame-lab-film.js on real-game-world.js's couch). Its question maker is proved on 2025's 272 games and this week's 15: 8.2 a game, yes 52% of the time, each answer's chance known. A first version for the user alone is on midgame-v1 (call-prompt.ts): one picker, so the round's rules move there after the pick, never a second. **Left for the build:** one count for the Calls chip and the tally; a player who leaves the game calls it off; never while the chat's input has focus; makeSpec needs a drive's yes or no and a total counted from what's there. **Later:** points on a call, 200 a game (the user's idea; the odds are ready for a drive's endings). The "next drive" team names are midgame-v1's commit, brought in by the main session. Part 60's Left list comes after the build. **Since (2026-12-22):** picked, built (docs/design-round/midgame-calls-build.md) and merged here; the lab and its scripts are gone, and what's left is 643.
**The live test of 12-22 (7 to 11 PM; Raptors at Wizards 102–109, Kings at Wild 9–3):** story https://claude.ai/artifact/7cP1tzxEKYFGS5PaJpjByX. Alex live and showing
scores, Sam holding and 20 minutes behind, Casey in no game; five games a matchup and the week's Pick'em. **It worked, after fixes:** every draft point matched the box score by hand
(seven players), every Squares pay matched ESPN, "Starters" was right three minutes after the tip, and no page opened on Sam's phone was ahead of Sam. **What was wrong, fixed as it went**
(b85d5f6df to 073349111; unit cases on the ones that are a rule, walked on a phone for the rest):
- *Telling too much:* going behind on a game you'd watched live left its score on every card (86108f053); a held page changed its words at the final, which says there's no
  overtime (da4914f8c).
- *Stuck:* reaching the end told the server with a request that leaving the page cancelled, so the phone had the score and every page still hid what it settled (da4914f8c).
- *Wrong:* hockey's points (goals and assists) read 0 for everyone in Pick a few, all night (073349111, full-lines.ts); a matchup named from another league's team ids (73c820728);
  "0 of 5 right" over a draft and Squares won; "Everyone in this game · 530"; a pick'em made part-way counting games already over (CARDS_FORMAT 30, 31); the bell's dot over an empty list.
- *Unsaid or unreadable:* who's out, who didn't play, names cut on the draft's plate, four games' words in one row, "Tied 1st" before anything had been counted.

**The live site has these too:** 86108f053, da4914f8c (scores.tsx is the one that matters), 073349111, 73c820728's game-names.ts, a91a599a7's notify-prefs.ts, and part 65's 3a6c9c274. What's left is 680.

**Part 65 (2026-12-22):** **What a phone keeps, brought up to this branch; the bell waits for someone behind; a game over leads with who won it; twelve people** (decisions.md 'Lane 6 (sports), part 65'; story https://claude.ai/artifact/R7SiaTD9AynufNbhxdTE5q). **(1) Kept pages.** Nine kept reads answer in another shape than release 2.1's and are numbered 2 (kept-pages.ts). `scripts/kept-shapes.js` and tests/kept-shapes.test.js fail when a kept read's type changes and its number hasn't. Migration 0496: a game taken to your own clock behind live is hidden again, so every phone forgets what it kept. A game's week (`episode-games`) and Home's live numbers (`matchup-game`) are kept too: Home had waited a whole read for them. check-kept-pages.js takes a sports world and has a behind-live part. **(2) The bell.** A final isn't told to someone behind on it, not even that it's over, till they've caught up; at 9 AM their time the next morning it says it's there to see (`safe.wait`; game-pushes.ts heldOn, pushWaited; notify-prefs.ts; check-bell-waits.js). Away over 15 minutes, you're where you left it there too, and under Welcome back until you say: opening the watch along had moved your place on while it asked. **(3)** A sport's game over: who won it, large, and you beside them. The recap has Plays and Stats once. In More picks your wrong answer fades and keeps its white rule, as a losing side does. **(4) Twelve:** the redesign lane's people-named.ts, copied as it is, on every sports view: who picked each side by name, six rows with you among them, a season's table in its own order. It put you 4th of twelve when you were 7th; the live version does the same to anyone below 4th. Worlds: sports-twelve.js, sports-cats-world.js --people=12. **Left, in this order:** (a) the reveal's ladder leaves you out past 6th: the redesign lane's fix is in reveal-slides.tsx (dca6325d) and comes with its merge; look at a sport's slide once it's in; (b) the recap opens on Plays with the couch's games first and the plays under them; (c) a champion's W–L in the season's table stops at the playoffs, under squares that count them. **Noticed:** someone who shows scores sees "Started 8:12 AM" on Home's kept strip until the scores land (sports-scores isn't kept, on the live version either); "1 point behind Jordan" names one of several level above you (the redesign lane has that line).
**Part 64 (2026-12-22):** **Watching late never tells you how it ended; a categories week says what it counts; a check that compared nothing fails** (decisions.md 'Lane 6 (sports), part 64'; story https://claude.ai/artifact/8a7ffmMp7CBX6UmtzJktw2). **(1)** 676: the server reads your place on each watch along (places.ts `momentsIn`). For someone who shows scores but is behind, a game scored by stats counts the game at their moment, and picks and Squares wait as a holder's do, on the page, a tap on a name, the rows, a player's log and the couch's standings, cards on or off. check-season-behind.js and check-picks-behind.js. **(2)** golden, blind, season-forward, real-leagues-same, compare-totals, scoring-shapes --diff, cards-proof and cards-clock fail when they compared nothing (scripts/dev-test/proved.js); a rehearsal from a backup past the finale is refused and names the ones with episodes left. **(3)** A categories week as it's played: how many each side is taking, the strip, what the last week asks, each player's line (they had none on any screen), each week's count in the season's squares. The watch along's final says the score and your place once. A sport's bye is a bye. **(4)** The grid's six open sport cells: 0 left but the bracket's eleven, a tour's and parked. A Prop sheet whose score is held shows your own answers where its table of dashes was (held-sheet.tsx). **Left, in this order:** (a) walked off with the clock running, your games stay where you left them, but the bell still tells the final once that clock would have reached it (places.ts `behindOn`, part 33's rule): should it wait too? the main session's call; (b) a season over leads with a large "You" and says who won small; (c) the recap's Plays and Stats are offered twice. **Noticed:** a week you're behind on leaves its other finals out of "Your picks this season" until you're there; a bench season's rules say "contestant" for an athlete (its show has no word of its own; not checked on a real sport's league); the shared Postgres ran out of its 100 connections with six lanes on it, which reads as "Couldn't load your couch".
**Part 63 (2026-12-22):** **A player who never played calls the question off; one game has one name; a page opened from one game shows it first** (decisions.md 'Lane 6 (sports), part 63'; story https://claude.ai/artifact/U5Rxxoa7U5gWnRsvF6dQga). **(1)** The void rule (answers.js standingIn): a question that names a player who never got into the game is off for everyone, and says who ("Called off · Hurts didn't play") on the lists, the matchup, its page, the watch along and the bell (its fold counts it neither way). Who got in is kept with the final (`sports_events.shape.played`): football's off ESPN's own list of the game (espn.ts readPlayed: a `statistics` link, on lists where `valid` agrees with it), the NBA's, NHL's and MLB's off the box score. A final kept without it settles as before. CARDS_FORMAT 29. **(2)** A question's page never tells how a game ended while your phone's clock is behind it. **(3)** "Week 12 picks" and "Who wins the 1st half?" on every screen. **(4)** The reveal's last button is the app's yellow, shows too; 675's four are done. **(5)** `?on=` for a lineup, best ball, categories and a whole team (on-this-game.tsx: the game's score, then yours in it, the bench last), and a head-to-head pick'em's page has its week and its race either way. **(6)** The recap's card at a season's end says what yours did; the draft room's season number under a projection is "21.1 a game so far"; a lineup against the others' middle leads nobody. **(7)** Categories' last week says what it asks of you before it begins (MatchupLogic.pairsAt); roto has no place before a game. **(8)** The grid's sport cells: 42 open here (50 by the redesign lane's count, before the merge) to 17 (categories 3, slate 1, squares 2, bracket 11, a tour's and parked). **(9)** "Expected to start" seen on tonight's real NBA and NHL games; hockey's "ACTIVE" badge on everyone is gone. **Tonight's live test:** [design-round/live-test-2026-12-22.md](design-round/live-test-2026-12-22.md). **Left, in this order:** (a) 676 below; (b) categories: the final week's stake under the faces on its page (it's below ten pairs of names), and on the watch along's chip; (c) the watch along at a final says the score twice and the place four times (the strip, the recap's card, the header); (d) a mid-week reveal of a week's picks isn't shot. **Noticed:** College football's list can't say who sat, so its questions settle as before; a football final kept before both lists are out has no `played` until it's read again a day on, so a question could go from right to called off then; "You sat out Episode 5" can still be said on a sport's reveal (episode-view.ts, a bye); the season grid's record for categories (32–20–2) sits beside week tiles without saying it counts categories; previews leave zt-gb rows in the lane's database, which game-spec.test.js then reads (`node tools/gameplay-bench/live-db.cjs down-all`).
**Part 62 (2026-12-22):** **Nothing chosen is a white block; players' numbers on the lists; a season's first weeks; the last week, then who won** (decisions.md 'Lane 6 (sports), part 62'; story https://claude.ai/artifact/2Li5qCL3zQeupFLWUuebY4). **(1)** Part 61's changes have their frames; two needed fixing: the draft's last page (one yellow button, no tag, everyone's number) and a whole team's reveal (it reads as a lineup now: surnames, each one's points; team-episode-breakdown.ts wholeTeamScores). **(2)** Every chosen thing on a sports screen is the `chosen` lift: the draft room, the Players tab, the leaders' spans, the watch along's clock, Watch from and the recap, Make a game, a call's answers, the league's chat threads. **(3)** The Players tab ranks on what's been played under three games in, and before anyone has played shows last season's, said so over the list (leaders.ts seasonShown; `&last=1`, the Players tab alone). **(4)** A pick on a player's yards says "58 yds so far" on the league's Games tab, Home and the Games sheet (results.ts `stat` and `of`; the matchup's own read, asked only while such a game is on and you see it: sports/results.tsx useLiveYards). CARDS_FORMAT 27. **(5)** A season's last week on the reveal says the week ("215.3 points", "The most this week"), its end slide who won (modules.ts lastWeekWords); Skip goes back to the game (not seen in a browser). **(6)** The watch along at a season's end: the chip Won or your place, the row and the recap's card who won and by how much (game-glance.ts endedLead); a team's game never says "5 results hidden" under it. **(7)** Who's expected to start, for the NBA, NHL and MLB too, off ESPN's depth charts (sport.ts SheetShape `charts`; run on three teams' real charts, not seen in a browser). **(8)** The gap above the recap's pinned row; "You're in" on a finished draft; "+1 in 2 of your 3 games" where your picks differ; a held draft's "Your pick: 0 points". **(9)** check-call-prompts.js waits for what it reads and passed twice whole (riley's page timing out: most likely it opened on the game as the section before left it, since the server keeps an answer 4 s; not reproduced). **(10)** The critique's first fixes: a matchup waiting on you leads the league's Games tab; a live standing says how many of your games it's for; the recap doesn't say the score a third time; a half's score leads with the side that took it. **Left, in this order:** (a) **CARDS_FORMAT: redesign is at 27 too, for something else, so the next merge between the two takes 28**; (b) a season's picks (Head-to-head pick'em) and a lineup's page take no notice of `?on=`: they open on the season, that game nowhere on the first view; (c) a Head-to-head pick'em's page says "Its results count once it's over" mid-week where the watch along's chip says "Down 2"; (d) **first in part 63: a player who never played voids the question** (decided: decisions.md, part 62); (e) categories head to head at its final on the watch along (sports-cats-live.js --over does football and baseball, not basketball); best ball's and roto's doors at the end say who won and nothing of the team or the categories; (f) one question, two names: "Who wins the 1st half?" on the lists, "Who scores more in the 1st half?" on the matchup. **Noticed:** a show's early-ending game wasn't shot (redesign's lane has since reworked useRevealPlay; it comes with the merge); "0 yds" for a player the plays haven't named is his number and stays, on the watch along, the matchup and the lists alike; on the league's Games tab a matchup waiting on you brings its other rows with it ("Jordan's draft · All set"); `sports-cats-live.js down` used to delete the other world's game (fixed); a check on the zt_nd couch run beside redesign-map-world.js `up` takes its fixture down: one at a time.

**Part 61 (2026-12-22):** **A sport's game and season end properly; one bell row a matchup; a star's own line** (decisions.md 'Lane 6 (sports), part 61'; story https://claude.ai/artifact/HS68BNHadSUcd1kk5cXskh). **(1)** With no two players projected closely enough, a matchup asks one at his own number, "Mahomes gets 246 or more passing yards?" (ask-people.ts `line`; id `line.PYDS`; one question a stat, the couch's keeping its player and number; settled at the final alone, since yards can go back). **(2)** Injured reserve follows the playoffs lock (IrLogic.doneProblem), and the route asks someone behind to see the results first. **(3)** Behind on your own clock, a held game's page and matchup say where you are ("At Q1 9:30, 20 min behind": watch-header.ts behindSaid); the crossed eye is hidden's everywhere. **(4)** A matchup's finals are one bell row and one push, opening the matchup (bell-fold.ts foldNotes, foldPushes; push-core's `push`), and a call that came true mid-game goes once its final says it. **(5)** At a final the watch along shows who won, the points by period and the recap's door in the field's place, 9 seconds after a last play you watched (end-strip.tsx); a tied half is neither right nor wrong there. **(6)** The draft room says its matchup once, and every list you pick an athlete from uses the surname (sport-pick.tsx rowsOf). **(7)** The season's last reveal has its end slide back: a game with an end of its own left the running read as the mark passed it (reveal.tsx useRevealPlay), a show's too. Roto's slide is your place in each category, and its graph and end plot roto points as they stood (RotoLogic.byEpisode; CARDS_FORMAT 25). **(8)** Home's hero reads a sport's standing from its results read, never the hub's ("Starts Ep 1"), and no "Finale next" goes out for a sport. **(9)** check-sport-live.js is up to date and passes. **(10)** From a finished matchup into a week's picks the link carries `?on=` (paths.gameOn; slate.tsx reads it since production's ad80c52d was merged, 2026-12-22). **Not seen in a browser:** the dev server reached its two-hour limit, so four late changes have no frame: a star's plate at the final with the faces under it, the recap's game cards as buttons, "The draft is set", and a whole-team draft's faces on the reveal without "In" under each athlete. **Left, in this order:** (a) those four frames; (b) the thin views still open: best ball's watch along chip and door at its end (sports-cats-world.js --games=bb, then sports-cats-live.js --over), and a categories game's at its final and end (sports-cats-live.js has --over for football alone); (c) most-yards calls say "under way" on the lists with no number, where the matchup has each player's; a star's too; (d) BACKLOG 644's first two (speed); (e) the `?on=` doors, walked at the merge of 2026-12-22: a week's picks open on the game from the matchup's rows, the watch along's card, the recap and the league's finished rows; a season's picks (head to head) and a lineup's page still take no notice of it. **Noticed:** a star ruled out after someone answered settles as 0 yards, so "or fewer" wins (the engine's rule for any player's number: a sportsbook would void it); a sport's reveal still opens over its season's show page, which says "Week 6 airs Mon" and "Where everyone is" if you back out of it; the watch along says "0 yds" for a player the plays haven't named yet; the Players tab's note ("a touchdown, 3+ games") shows under an empty list; the draft's rows say a position and no team when the league's leaders haven't been read; the local database has an `nfl` show with no games holding espn:football/nfl, so sports-cats-world.js needs `--link=football/college-football`; the reveal's Back goes to the game only when the reveal has one.
**Part 60 (2026-12-21):** **A call settled mid-game says so everywhere** (decisions.md 'Lane 6 (sports), part 60'; story https://claude.ai/artifact/89fSfwejXPPnLnHtRVd4nJ). Cut to one slice by the main session (the user's next feature, calls that come up by themselves during a game, is mocked in this folder first). "Who scores more in the 1st half?" read "Your pick: Eagles · under way" in the 3rd quarter on the league's Games tab, Home and the Games sheet; now "Wrong · you said Eagles", and an Over past its line "Right · you said More than 41". One rule, the watch along's and the bell's (call-settle.ts, new `callAt` and `endsOf`), read off the scoreboard's points by period (espn.ts `by`, `clock.ended`); the score's hold comes first, so nobody holding or behind live hears it. The matchup's question row ticks its answer (asks.tsx `early`), and the total's own page says "You were right · 31 points so far · 1 point at the final". The Games sheet says what's settled and keeps the score ("0 of 1 right · Jets lead by 3"). On the total's page: its answers in the question's words ("More than 41", "41 or fewer"), "Everyone sees each pick as it's made" (it said nobody does), and no "Not set yet" before the live read's first answer. A part's periods by its id: game-asks.ts `partOfAsk`. Test world: its questions' pages (`page-ask.EJ.part.h1`), and the stand-in's scoreboard has points by quarter that match its plays. **Left, in this order (after the mocks):** (2) behind live on your own clock, the game's page says only "Score hidden": say how far behind (place.ts); the shield's open eye means both hidden and Show: the crossed eye for hidden (sport-game-page.tsx, game-card.tsx, bracket.tsx, scorebug.tsx, squares.tsx), the open one for Show; (3) five finals on one matchup are five bell rows: notes.tsx `folded` keys on title and body, and part 59's bodies now name each game, so nothing folds (a note needs its matchup: safe.events is only on held ones); (4) the draft room's header and full names; (5) the watch along at a final (the last down's arrow, the chat's empty words); (6) the thin views, and catalog.cjs's note and frame for the game-night draft's bell. **Noticed:** the watch along's part answer says "wrong" for a tied half, the rows "No winner · it doesn't count"; someone who has shown a game and then goes behind on their own clock still sees its score (shown wins: hide.ts gameScoreFor); a part or a total made in Make a game keeps "under way" till the final (its question has no offer id); most-yards calls say "under way" with no number, where the matchup has each player's.
**Part 59 (2026-12-21):** **The NHL live test's four: holding off waits for nothing, what a skip passes is seen, two calls alike name their game, hockey has its numbers** (decisions.md 'Lane 6 (sports), part 59'; story https://claude.ai/artifact/BS5e1eGHbF3JTUVNAdVccY). (1) **Holding off** (92ceeb9e): at its own pace, a seat whose people all show sports scores keeps up with the week as it's played (sport-pace.ts seatsShowing, GhostLogic.showLive, the state's `paceBegun` stamped with the floor), so the table moves live, the final opens by itself and nothing asks for Show. Someone holding stays at their mark. Someone behind live on their own clock, or watching as if live (sports_recordings, now in places.ts behindOn too), has the week held even where their seat had counted it (heldWeek, GhostLogic.heldAt; read-only). A reveal at your own pace shows its games' scores (weekShown); the final's push reads each own-pace game readied first. Unit cases tests/sports-holding-off.test.js; check-sports-own-pace.js has the leg (and follows rule 2 now). (2) **A skip** (scores.tsx setShownReread, show-ask.tsx): showing a score reads everything it changes again once the server has it; Skip to live shows and counts the game in one ask (it asked twice, and the Squares card kept its pays hidden); reaching the end on your own clock does the same. (3) **The bell**: a call's line names the couch's game it's in; a Game-night draft's final told nobody, now "Bills at Chiefs · Alex won · you were 2nd" over "A draft" (gameEndPush), said once with its reveal's. (4) **Hockey** (HOCKEY_LEADERS, one ask of ESPN's table): the draft room, the pickers, the computer players and a new Players tab; a backup goalie or quarterback after everyone (leaders.ts backupsOf). (5) **Words**: "More than 44 points?" is answered "44 or fewer" (play-name.ts totalSaid), a settled one "Wrong · you said 44 or fewer"; "last game starts Thu 8:20 PM"; a held week never waits on one still on ("Wk 12 is on now"); a title game's final says who's left ("The championship · 1 player left each"), never "You're 1st"; a one-game table has no column of its own; "4.4 proj" only when everyone who counts is projected. (6) An aged week is read again at once (held.ts `moved`). **Checks:** the full unit suite 3,521 pass, 2 skip, 0 fail; tsc; eslint; scoring-shapes --diff --ref=57384f7f every read the same; check-sports-own-pace.js passes. **Noticed, left:** a part's call ("Who scores more in the 1st half?") reads "under way" on the Games tab once the half is over (the watch along ticks it: call-settle.ts settledEarly; next part); the page never says "20 minutes behind", only "Score hidden"; the shield's open eye means both hidden and Show; five finals on one matchup are five bell rows (fold them: "Bills at Chiefs is over · 5 results hidden"); the draft room's header says the matchup twice and cuts both; draft and picker rows say full names, the Players tab surnames; ESPN's NHL table has no blocked shots or hits, so a season's average at a draft's table is short those; at a final the field still draws the last down; check-own-pace-lock-in.js waits for a card the redesign removed.

**Part 44 (2026-12-21):** **The grid's thin views on the most-played: the week's Pick'em on the watch along, its bell before the locks, Pick a few's door** (decisions.md 'Lane 6 (sports), part 44'; story https://claude.ai/artifact/SUaXphe8NiTq7npXrMgb82): (1) **Watch from kickoff on a game that's on with no plays in yet** (c67e2186, a real bug the shooter hit): it said "That part of the game hasn't been played yet" and did nothing; it starts at the game's own start now (moment-read.ts startMoment). (2) **S1's chip + row, mid and final, M/P → B** (5d0bede7, the end-of-week commit): the row says the lead's own fact ("Tied 1st" over "With Sam", never "Tied with Jordan"); while another of the week's finals is hidden from you no place (it would move when shown: game-glance's week rule), the chip "–" over "2 results hidden" (resultsHidden, shared), counted as the door counts (week-here.tsx: the game on your screen "Watching", never "Hidden"); nothing right yet "Nobody's right yet"; at the week's end "2nd" over "Jordan won" (weekEndFact, recapStanding's words); a team pick at its final "✓ Won by 7", never "Up 7". (3) **S1's bell before, P → B** (33710631): "3 picks left · locks 1:00 PM" (was a bare time). (4) **S7 Pick a few's door** (eb07f4cf; fresh-picks keeps the shows' letters, frames recorded): the card "Tied 1st of 3" (was "1st of 3" beside "Tied 1st"), the final's recap card "Pick a few" (was "Pick a few · Bills at Chiefs, W…"). **Left, in order:** (a) roto behind live at your moment (not reached: catsOn already asks the at read; shoot sports-cats-world.js --games=roto, sports-cats-live.js up --game=roto, --at=<inning>:<clock> if the shooter takes baseball); (b) the grid's next thin views: categories' chip, door and reveal at the final and end (M; need a season world at its last week), best ball's chip at the final and its reveal at the end, head to head's door at the final/end and bell mid/end (shared modules: frames only); (c) noticed: the door's scroll lands under the overview for Pick a few on a final (part 23's gap, still); the stand-in's play log reads "0 passing touchdown · Score · Passing Touchdown" (the stand-in's text); a week's chip counts a live game of the week held for you nowhere (finals only, as the door): fine by the rule, said here; part 43's and 42's noticed items stand. No long checks: nothing here touches scoring, a rulebook or a scored read (words, the watch along's lead and a push's title).

**Part 43 (2026-12-21):** **Categories at your moment; Home's row this week; showing one game no longer reveals another** (decisions.md 'Lane 6 (sports), part 43'; story https://claude.ai/artifact/3BtD9rUCAYwgjMHPYSYNQH): (1) **categories at your moment behind live** (3f062502): the season games read takes `?only=<game>&at=<ms>&event=<id>` and cuts the games being played at that moment (src/lib/sports/final.ts gameAt: the kept plays' walk, equal to TeamSport.stateAt on the NBA and NFL fixtures; live-lines.ts `at`, score.ts stampStats `at` cached apart, league-read.ts readyLeague `at`); season-games.ts momentMark decides who may (src/lib/sports/moment-read.ts momentMarkOf: shown everything, or hiding scores with the week the one after your mark and nothing else of it held; never own pace or a late joiner); the phone asks again as each play reaches you (reachedAt; data.ts useGamesAt, watch-yours.tsx catsOn) and the chip, row and door say this week so far there ("Winning 7 of 9 against Ann", 27 min behind); the hold stays only while it loads or when the read may not. (2) **Home's categories row** (c92a0710): game-glance.ts sportGlance says this week so far (catsLead) when the glance read has it (a viewer shown everything): "2nd · winning 7 of 9 against the middle". (3) **The main session's find: Jump to live moved the season mark past a game still held** (9c0070e6; production too, 0bc55ed6): POST /api/sports/shown set show_follows.seen_through to the shown game's week, so a held doubleheader's first game, Thursday's when Sunday's is shown, or a game on now when the next is shown came into every standing. hold.ts shownMark and held.ts markShown move it week by week, stopping before a week with a begun game neither shown nor aged out of the league's window (no window read: held); earlier weeks outside the window still show (the user's 2026-12-07 rule). check-sports-couch.js's Show the score case now expects that (93103 on now holds the mark). **Left, in order:** (a) the grid's next thin views on the big 4 (door, reveal, bell, chip), most-played first; (b) noticed: check-sports-couch.js --api fails 3 cases this part didn't touch (the Eagles' schedule count, the Pick'em computer player's pick, "sports live by default", stale since the shield's 12-07 default); a roto game behind live reads at your moment too (catsOn takes any categories game) but wasn't shot; the at read is asked for categories games only; part 42's noticed items stand (the stand-in's "None of yours on it" for a non-categories team game, the Watch from tap on a game not begun, Below Deck's set_up_at here). No long checks: the cut and the mark touch no scoring (scoring-shapes --diff --ref=HEAD every read the same; the default live read unchanged).

**Part 42 (2026-12-21):** **The header before the start; categories live** (decisions.md 'Lane 6 (sports), part 42'; story https://claude.ai/artifact/BgARZYqWeCsF2484rv8Xxk): (1) **the watch along's header said "Live" under "STARTS 8:07 AM" before the start** (1e4bc6d3, the main session's 7:00 AM): a game not begun is given a live clock, and the small word read the clock's mode. One rule now, src/lib/sports/watch-header.ts headerWords: before the start "TIP-OFF 8:30 AM" over "Not started", in the sport's word (StartWord), for every clock mode; tests/sports-watch-header.test.js. (2) **Categories live** (9b0ce3c7, S4's live line): the walk never counts a week in progress (a week is decided at its last final), so nothing read one. state-logic.js MatchupLogic.weekSoFar reads it apart (its lines so far, score.ts's live lines counted early; the walk's own round robin; a level start ties every category; nothing scores from it: scoring-shapes every read the same); categories-view.ts `now` and nowFor, glanceCats' `now`; catsLead says it with the count yours, as "took" is: "Winning 5 of 9 against Bo", "Losing to Cy · taking 4 of 9", "Level with Bo · taking 4 of 9", "Level with Bo in all 9"; the door's card "This week so far:" over this week's strip. Behind live the door says "This week's categories show when your clock reaches the final" (roto "Roto points show"), never "Points show". fake-espn.js basketballPlays (seeded, ESPN's shape, adding up to the header's score) and sports-cats-live.js serve the stand-in WNBA game's plays and a box on the bench's cast (espn ids 976xxxx and their side's team; `down` takes both off): the server keeps a live game's lines only with a box score (final.ts storedGame). **Left, in order:** (a) categories at your moment behind live: the server's view carries live's lines, so the chip and door hold; the likely way is the season games read taking your moment (`at`) and cutting the live lines' timeline there (live-lines.ts, storedGame), asked again as each play reaches you; (b) the grid's next thin views on the big 4 (door, reveal, bell, chip), most-played first; (c) Home's categories row still says the latest week while one is on (results.ts glanceCats then catsWords: catsLead's `now` is the watch along's only); (d) noticed: behind live the stand-in's chip says "None of yours on it" (the league state's castaways have no team; sports-cats-live.js sets season_cast's, which the state doesn't read), the shooter's Watch from tap on a game not begun, Below Deck's set_up_at NULL here. No long checks: the engine change is a read nothing scores from (scoring-shapes --diff --ref every read the same).

**Part 37 (2026-12-21):** **Part 36's left items, then the grid's thin finals** (notes.md 3:15 AM; decisions.md 'Lane 6 (sports), part 37'; story https://claude.ai/artifact/VVVecTeUtnChDLaqgNfSSQ): (1) the Players tab by surname and number ("Doncic #77" over LAL · G; leaders.ts `short` is the surname, a stretch's rows carry the number too; stats-table.tsx a 12+ letter word steps to text-badge so "Antetokounmpo" stays whole). (2) Pick a few's page: each pick's stat so far under its name, live and at the final ("Kelce #87 · 87 yds · 1st · +3"), the watch along's namedOf/namedAnswers reused through the matchup couch read (sport-game-page.tsx PickStatsOf, mounted only while the score is open: a second live poller only then). (3) A Call it live says how your pick stands ("You're losing · Eagles up 4") under the matchup hero's score and on the one-question page, one function with the glance (game-glance.ts callStanding); the hero's "0 pts" says "0 points". (4) Squares at a final you've seen: the Games row says the board's lead ("You won the half · 1 point": game-glance.ts squaresFinal from results' `paid`), never a points race; held and begun, "22 squares · score hidden" (was "digits drawn"); Home's "2 picks in" at a final says "2 picks · settling". (5) The recap's game card at a game's end says who won ("Jordan won", recapStanding `over`), never "Top: Jordan". Grid: live-line reveal mid P to B; squares games final M to B, home final M to B; slate door final M to B; fresh-picks' sports frames recorded (the shows' letter). sports-types-shots.js gained a `players` view (pass a world without its stand-in header to read ESPN's own leaders). **Left:** the answers module's sports row: a Prop sheet (winner, top player, total on one game: start-gallery sports.json sp-props) says only its side pick on the watch along ("You picked NYJ"), and a sheet with no side falls to "N playing"; it needs a tally ("2 of 3 right · 1 waiting") from matchup-couch.ts and a world that makes a Prop sheet (Make a game's path), not built; Bills at Chiefs' row "0 of 4 right · 2 to go" after its final (two leaders' questions unsettled on the stand-in) is long; live-line's bell mid (no push while a call is live), categories' chip, door and reveal (S4) not reached. No long checks: no scoring, rulebook or engine-scored results read changed (display and words; scoring-shapes not moved).

**Part 35 (2026-12-21):** **Release 1.1's NBA list** (notes.md 1:00 AM; decisions.md 'Lane 6 (sports), part 35'; story https://claude.ai/artifact/SYJB2wLXwR9jiuAJBidewE): (1) a sport's start in its own word everywhere: make-game.ts startWord (the live test's eb086df0 and f367cce3 cherry-picked, one source; StartWord for a line's first word), swept over the draft room, the refusals (calls.ts, own.ts, rivalry.ts, draft.ts), Settings (lockStates takes the league), the gallery's pace words, the glance's squares line, the rivalry push, the dock, the week card, fan calls, the matchup; a verb says "starts"; tests/sports-start-word.test.js parses every string under src/ and fails on a typed kickoff ("start-word: football" marks football's own). (2) Squares after the lock: squares-view.ts cellSays, a square "nobody's" and every tap answered ("Nobody's square · locked at tip-off"). (3) Pick a few on a matchup's This game (THIS_GAME_CATALOG) and Every kind of game set up on the home team's games (bold-sheet.tsx teamGame, menu.tsx EveryProps.teamGame); its gallery words pay as the engine does ("three points for each one ... a tie pays each"); Your own's example per sport. (4) Start a game on This game names the game's week; a week's Pick'em counts the week whole (the pack carries toStart: lib/sports/week-count.ts); the Call it page's questions and episode games read in parallel (two reads sooner); "Hidden until you show the score." for a one-game sport (never "G 1"); a percentage column says "40.9%" (stats/table.ts percent). (5) a shared place said once: chip "Tied 1st" (place-chip.tsx draws a small Tied), fact "With Alex", one line "Tied 1st with Alex" (modules.ts chipAndFact). scripts/dev-test/real-game-world.js brought from live-test-nba for the NBA frames. **Left:** How it plays for a team's game opened from a league page says the league's week ("Just Week 1", "before the week"; Squares' too); sam's finished draft page shows an "IND @ LAL · First game Mon 10:00 PM" plate (the Clippers are LAC); baseball's AVG/SLG read 0.300 in the Players table; the tie isn't shot (no shared place on a chip in the real-game world: unit cases only); live-test-nba's b7ae637b and 91f415f1 touch the same Squares and matchup lines (take this branch's at the merge). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff: every read the same).
**Part 34 (2026-12-21):** **Bug 3 of the NFL live test, finished** (the main session's order; decisions.md 'Lane 6 (sports), part 34'; story https://claude.ai/artifact/FrWC6iJs5oaLUE9wqgq2Fq): (1) a Squares pay to a winner who sees scores but is behind live on their own clock isn't pushed: it's kept in the bell with its period's end on the game's clock (the next period's first play, moment-table.ts periodEndAt, from live-lines.ts' plays), and readNotes and the badge (unreadNotes) leave it out till their clock gets there (places.ts momentsOn, moment-table.ts shownAt), new from then; push-core's per-notice bellOnly. (2) a week's Pick'em on the watch along has a place mid-week, live and behind (it read '–' and 'Nothing scored yet' till the week's last final): the matchup read carries the week's games (each final's winner from sports_events.teams) and everyone's picks on the begun games (matchup-couch.ts weekOf), and the phone counts slate-standings.ts tally over the finals you've seen (the shield's test, useSeenFinals) with this game at your moment (moment-table.ts weekShare, weekAtMoment); once the engine has counted the week, this game's pick alone. (3) found in the frames: Pick a few's picks are the game's castaway ids while a game's lines at your moment are the provider's people, so every pick read '0 yds' and the place '–' (likely part 32's 'Kelce 0 yds' too): the matchup read carries each pick's provider id (MatchupNamed.lines, asks.ts providerIdsOf) and the chips and the share read through it (namedShareAt). redesign-map-world.js --quarter's passing touchdowns name their passer and receiver. Unit cases in tests/sports-moment-table.test.js. **Left:** a squares pay held for an own clock is never pushed later (the bell has it; a later push would need the job to find kept-unpushed pays whose clock has passed); the bell at a final for someone behind isn't shot (the world's live game isn't final: part 33's unit case covers it); a chip says '3rd'/'1st' while its row says the place is shared ('Tied with Alex', the card's 'T1'): the shared lead words, with the main session's 'Tied 1st with Alex' note; a team game's points at your moment (part 33's gap). No long checks: no scoring, rulebook or engine-scored results read changed (the pushes, the bell and the watch along's display only).
**Part 23 (2026-12-20):** **(0) the main session's two rules:** surname and number on the page's picked faces (the draft's and Pick a few's: "Kelce" over "#87"); one yellow on a sport's one-game page (the shield's Show the score is the reveal: no "Reveal Bills at Chiefs" plate while the shield holds it; held at your own pace, it stays but quiet). **(1) S7 Pick a few, first-class** (redesign-map-world.js `--night --few --quarter=2`; decisions.md 'Lane 6 (sports), part 23'; the story https://claude.ai/artifact/RhLFVbywsTyP4qq3gz1toG): the matchup read carries the game's question and your picks (`named`); the watch along's chip "PICK A FEW", its row a chip a pick (personAnswer, shared with the leaders' calls: the stat and its rank at your moment), the kicker how they stand; the door lists them; **a bug fixed**: a several-name answer read as no answer (results.ts `named`), so Pick a few said "No pick", left its matchup's Games row and had no bell line; now a pick a name, counted each ("8 picks", "2 of 4 right"), and the bell "You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right" (CARDS_FORMAT 16). Catalog: fresh-picks' wa mid, bell end and reveal end to P (sports only), six frames. Noticed, left: the door scrolls a game card's head under the pinned overview (the draft's door too); `--clock=live` in sports-types-shots.js doesn't jump a held game live (the live view opens behind it from kickoff), so no frame of a chip with yards and a rank; the glance's `surname()` drops "III" where the page keeps it ("Cook" vs "Cook III"); "3 playing · score hidden" on a final Pick a few (players, not picks); two "Score hidden" on the Games sheet's matchup row. Then S8 tennis bracket, S9 golf by place, and parts 19 to 22's noticed words. Long checks: none (screens, words, the results' and bell's reads of picks; scoring untouched; scoring-shapes: every read the same).

### From 578, still open (Next: worth doing, about a session each · Sports)

**578. Lane 2's leftovers** (the redesign lane, session 28, 2026-12-20; decisions.md "Lane 2, part 3"; lane 2's story). Each with who
takes it:
1. **The finale's scenarios, an engine step** (l2-shape.md §F): "Finale · you win if Jenna wins", "nobody can catch you", "you can't
   catch Jordan" need what one episode can still score for each seat (its people still in, the rulebook's most a moment can give, a
   captain's and the finale's multipliers, a pool's one more pick). Nothing bounds it today, so no view says it (first views never
   guess). The words are ready (modules.ts lifeWords `winIf`, finaleNotice). [engine · after the lanes]
2. **Objectives' witness:** the fixture's picks score nothing on a card of moments, so W15 is a lineup won by episodes won; objectives'
   ticks wait for lane 5's witnesses (W8 to W13). [L5]
3. **A bye on Rivals' My team** still shows "Ep 6 · your lineup · Locked" with three starters and the watch along's chip "Cristian 0 ·
   Eric 0 · Jelly 0" for an episode that doesn't count for you (the critique's first issue; the plate now says the bye): "You sit out
   Ep 6 · Next: Ada, Ep 7" in the lineup card's place. [L2 follow-up, or L6 with the Season league's bye]
4. ✅ Done (lane 3 part 4: after the merge there was no tribe to pick; it says so, and an open slot is "1 to do"). **A group slot left empty says "All set"** over "No group yet · Choose one above · no group, it scores nothing" (W20): "1 to do",
   the slot named in the game's word ("Tribe") with its own Pick button. [L3 with the draft board's slots]
5. ✅ Done (lane 3 part 4: "Nothing scored" rows). **The castaway's sheet lists only the episodes they scored in** (the cold read: Ep 3 and Ep 5 missing, so "+0 Ep 5" can't be
   checked there): a "nothing" row for each episode they played. [L3 or L4, the person sheet]
6. **Standings by the game's rule** (the critique's question): head to head and weeks won still show "Left on the bench" in points;
   head to head's record column ("Won · lost · tied" over "2–0–2", A4) and "points for". Whether Standings is composed from the win
   rule is the user's (lane 2's story names it). [the user]
7. **Cards kept before `weeks` and `sidePoints`** read a weeks-won or teams game as before until they're made again (no real game is
   either; no CARDS_FORMAT bump). [the cards lane, if a real game ever is]
8. The race swatch beside the total may read as a minus sign ("— 21") for some; kept as the sports lane's canonical part (named in the
   story for the user). [the user]

### From 575, still open (Next: worth doing, about a session each · Sports)

**575. A game's page by type: what piece 6 left** (the redesign lane, sessions 16 and 17, 2026-12-19; docs/design-round/games-intent.md,
-pfd.md, -shape.md; decisions.md "Piece 6"; built in ba3a016f; the check and its batch in f1d292e3: games-critique.md 20 to 28/40,
games-pfd-eval.md 43 to 64/100, games-cold-read.md, games-batch.md). (1) **The user's review (2026-12-19 ~9:50 PM, relayed):** "it seems
like we missing head to head and other variations ... in standing i feel a line graph might be either a better representation or a good
additional component. Sometimes we want to know who we left on the bench, or what other players left on their bench. I feel like we are
missing that holistic view and really thinking of the perspective of each game type and it's modifiers." So: Standings where points
decide gets a running-total line graph (one line a person in their colour, you in white; the bars stay as "now"); Scores shows everyone's
bench an episode ("Riley left 6 on the bench: Ori +4, Devin +2"); head to head, captains and other dials, drafts, the peeks (Tonight's
card, the watch along's overview, the Games row) and the lifecycle (before start, the final, the win card, archived) wait on **the
game-type planning session** (the user approved it 2026-12-19 ~10:05 PM: "Make sure the 'every view' is stressed as well ... it's just as
important in the other smaller glance views. Expanders are totally acceptable btw"; its brief: .session-loop/notes.md's first block),
which carries these. (2) Built later in the spec: the pool's Castaways opening on a Picks chip; Picks' next episode as its own page;
You and them opening at the door's episode with both benches; the pool's castaway sheet's foot "Pick Danny for Ep 6". (3) Shape's motion
(the pick's lift fading in, the swap's rows trading places by FLIP) and its white blocks elsewhere (CAPT on a face, the ×N badge). (4) Not
shot: a due lineup (its one yellow), a pool of 18+ or on lives, a captain, 7+ Scores rows, a used face's tap, a failed save, light mode,
large text; Pool Standings' first view is 87 words against 70 (the grid's names). (5) Then Outlast and the draft board (the census's
5a). (6) **Planned** (session 18): the game-type plan (docs/PLAN-game-types.md) carries (1), (2), (4) and (5) into its lanes: the line
graph and everyone's bench in L2, Outlast and the draft board in L3, the pool's leftovers in L4, the peeks and lifecycle in L1; (3)
goes with the lane that builds each part. [M · redesign]
Lane 1 (parts 1 to 6, BACKLOG 576) built (6)'s share for L1: the peeks and the lifecycle cards; the rest is in L2 to L4's seeds.

### From 573, still open (Next: worth doing, about a session each · Sports)

**573. Home: what piece 4 left** (the redesign lane, session 14, 2026-12-19; the story: https://claude.ai/artifact/JigwZAKpfswNUCfRZRCfby; docs/design-round/home-*.md).
(1) Ticked faces on the hero's plate for who's done the move, and on All set (PFD R15; the home read needs who did each move); (2) the
strip's due line as its own 44 px target opening the picks (R16); (3) the Scores sheet by day (Today, Tomorrow, later); (4) the guide:
one card per matchup (a game filed under two seasons is one), Live and Final chips, its tap opening the matchup, and a team's game named
by the league's week (the map's plainly wrong 10: "Week 3" in Week 12); (5) Your games' sports rows with the two teams' marks (piece 2's
matchup row) instead of the season's art; (6) a brand-new couch's "Start a game" plate and Invite row (Get the couch going stays until
then); (7) On the couch's same-kind lines joined, never your own; (8) Tonight's due strip naming the game ("Couch Cup: replace Carter",
moves.ts) and one grammar for a move's words ("Replace Carter" against "Make your episode 6 pick"); (9) the first views over PFD's word
budgets (Alex 78 of 65, Casey 64 of 55): the repeats left are the couch's name and the strip's abbreviations beside their logos; (10) the
strip's fields at rest under On TV (R2: gone with the older Home); (11) the Faces count tile at six players ("+2 · 6 playing"); (12) "Zt Scf's whole schedule"
re-cases a name; (13) check-new-episode-games.js's two "Commercial break" steps (This week only's cards) need moving to the show's tabs;
walkthrough.js's All games steps ([data-playing]) to the sheet's [data-your-game]; (14) the strip's tomorrow rule has a unit test but no
frame (the world's "tomorrow" game drifts with the run's date).
Lane 1 part 6: (1) and (8) (the glance views' ticked faces and the strip's move grammar) moved to BACKLOG 576's part 7; the rest stay
with Home.
Lane 1 part 7: (8) built (the strip names each move's game in one grammar); (1) built where the read carries it (Tonight's opened card:
who's set, ticked); Home's plate and All set still wait on the home read's per-seat moves. Added from lane 1: (15) a watcher's end
lines in the bell and the champion plate's watcher form (576 (l): the hub reads only your games); (16) the strip's tag names the first
move's episode ("EP 5" over Couch Cup's replacement and Pool Party's Ep 6 pick).

### From 572, still open (Next: worth doing, about a session each · Sports)

**572. The watch along's overview: what's left** (the redesign lane, session 17, 2026-12-19; the user's answer ~8:35 PM: "with sports
it's very important that the field components are always shown ... a quick reference up (show what our picks were, our lineup,
predictions, etc) ... With shows it's also very important to have the cast quick reference component"). **Built** (docs/design-round/
wa-overview-intent.md, -pfd.md, -shape.md, -critique.md, -pfd-eval.md, -cold-read.md; decisions.md "The watch along's overview"; DESIGN.md
Watch along): the split kept, an overview pinned on top (Yours: a chip a game with your place, the Calls chip pinned, the chosen game's
people; then the cast rail, or the field), the chat under the seam with about two thirds of the room; the split's stops kept per person
and kind; Tonight's door (sports: Plays and Stats); a scored moment as a card saying the games it moved. The A/B/C switch, the games cap
and today's top pane are gone (watch-layout.tsx, wa-dock.tsx deleted). Left: (1) the person sheet's "Yours in Lineup League (starting)"
line and "Score it for Aaliyah" (Score it from a face); (2) head to head's opponent line on the row (the live games read carries no
matchup); (3) a change behind the chips' fade at 8 games (the green pip), and the slow glance's quiet dot: **the user, ~11:00 PM: "dot yes, no buzz, keep people at the top"** (decisions.md, "the user's answers, and sideways swipes"), so a changed chip keeps a quiet dot until you next look, nothing buzzes, your people stay at the top; the top's clutter ("I'm not entirely sold on the top layout because its a bit cluttered") and one card a game with a swipe go to the game-type plan's lane 1 (docs/PLAN-game-types.md);
(4) going home played on the rail (the card still plays it); (5) sports: the "+1.5" on its chips, live calls you're in as answer chips,
a lineup or draft's players on the row, your player underlined in the field's result line, the scoring play as a card in the chat,
"Your games didn't load"; (6) a door settling on a row's edge (it opens to 80% now); (7) the header's clock ("15:21 · Your clock" read as
3:21 PM), the bar's dot read as a playhead, Score it's and the game button's places differing between shows and sports (the cold read,
outside this round); (8) a tribe call still open after its stage is scored (scoring Reward doesn't close "Who wins Reward?").
Lane 1 part 6 moved its glance leftovers: (2) to L2 (head to head's opponent on the row), (5) to L6; the check's cold read adds the
"COUCH" chip beside the "Couch" filter and "2 of 4 still in" against the page's "2 of 3". The rest stay here (the watch along's own round). [M · redesign]

### From 254, still open (Next: worth doing, about a session each · Sports)

**254. The league follow's leftovers (A2 and A3; the league card itself went with the older Home, 2026-12-25; PLAN-sports-couch.md; the sports-couch lane, 2026-11-22).** (a) A sports Pick'em is
named "Predictions · Game 1" (the engine's spec family and its span: describe.js), on the Games tab; "Pick'em" (and the game it's on) would read better: name it in its own step, every surface at once. (b) A soccer
league's line shows its season ("2026-27"), not a round: a round needs every fixture (league-now.ts). (c) **Done in A3:** a
league followed for itself is on Home (league_follows). (d) The league sheet
an off-season card opens says only "No games this week": B1's page. (e) **Decided** (the user, 2026-11-22, approving A2 as
built): the week stays quiet caps, not the caption tag the critique suggested. (g) Noticed in A3: in check-sports-couch.js's browser, once the run reaches the guide step, the hub's sports
reads (`/api/sports/week`, `/api/sports/league/now`, `/api/listings/week`) stay open past 30 s, on A2's code too, though each
answers in under 200 ms when asked alone against the same stand-in; the check now waits for the guide's button instead of a quiet
network. Find what holds them (the dev server's ESPN fetches for the check's stand-in, most likely). (h) Your team (A3) changes
only order and words so far: the couch's table by team and rivalries (B1, C1) are what will use it, with each follower's
`myTeam` already in the couch's read. (i) **Decided** (the user, 2026-11-22, at A3's review): Following stays the quiet fill with a
check everywhere, the team sheet's toggle too. (j) **B1 session 1's open look items** (league-page-check.md; the user, 2026-11-22: with
B1's next tab): the move strip breaks as "Fill in your sheet / · 1 question"; off-season leaves an empty "Play" heading on This week;
the season rivalries' overlapped xs marks cut four-letter codes. **Done in B1 session 2** (not merged): the move alone on its line,
its count first on the small line; no Play heading over nothing; the marks side by side. (d) is answered by B1's page (Off-season in
its bar and rows). (k) Noticed in B1 session 2: before the profile read answers, Hide sports scores reads as off, so a sports screen
can show a hidden result for a moment (the hub's strip, the team sheet). Scores waits for the setting and the shared scorebug no
longer marks a game seen before it (the leak that kept it shown, fixed); the flash elsewhere is open: hold results until
`useHideSportsKnown` on every sports screen. **Done in B1 session 4** (not merged): `useHideSports` reads as on until the
profile answers, so every sports screen holds results by itself; check-sports-couch.js holds the profile back and finds no score. (l) The ask sheet's explanation ("moves how far you've watched to its week, on every
season you follow with it") reads hard (both reviewers in B1 session 2's check): one short line per choice, on the strip and Scores
alike. (m) The shared game row on the guide's Sports and a team's schedule (round 1's R3: one row everywhere): the guide in its own
review, the schedule with B2's team page. **The team's half done in B2** (not merged): the page's game on now is the shared scorebug
and its schedule rows the bug's one-side form (its status column and spoiler rule; the two-team form is the user's named choice in
B2's story); the guide's Sports still to do. (n) **Decided** (the user, 2026-11-22, approving B1 session 2): no Play on Scores' rows; a row opens its
game, and B4's sheet holds Play. (o) Noticed in B1 session 3 (the Games tab's check, both reviewers): the couch's join sheet speaks
a show's words on a sports game ("It plays Episode 12 only: make your pick before you watch it"); a sports game's join sheet in
its own words (the week or game it covers, when picks lock). (q) After the lane's merge (the user, 2026-11-22, B1 Chat's review): a chat count on each game row (Scores, the hub's strip)
that opens the game's thread in the league's room. (r) The same: the room's latest line on This week (round 2's item 5).
(s) **Decided** (the same review): a fantasy game's own chat and the room's thread for the real game stay apart; watch a real
Sunday, then decide whether a game's chat shows inside the room (tagged by its games, as linked leagues share one chat).
(p) Solo sports play (C4): a sports start needs a couch today, so
a solo player's Games tab offers Start a couch · Join one and nothing to start. **Decided** (the user, 2026-11-22): wait for
C4; nothing interim that C4 would make obsolete.
[S · sports] **Done 2026-11-22 (after the merge, in the lane; not pushed):** (a) a sports start takes the board's name for its game ("Pick'em", "Squares") unless named; (l) the ask sheet says one short line under each choice, and Scores' Show all one line; (o) the join sheet speaks of games and kickoffs on a sports game ("It covers one game, Sun 1:00 PM: make your pick before it starts"); (q) Scores' rows carry "N messages in its thread" into the room (a count, never a word); (r) This week ends with the room's latest line, passing over a thread's talk since kickoff for anyone hiding scores.

### From 423, still open (Next: worth doing, about a session each · Sports)

**423. A week's Pick'em, informed picks: what's left after round 21 (2026-12-06).** Built in walkthrough round 21
([WALKTHROUGH.md](WALKTHROUGH.md); the journey [design-round/week-pickem-journey.md](design-round/week-pickem-journey.md)): the
move lands on the picks, picks save on the tap, and each game's Matchup (GET /api/sports/matchup, src/lib/sports/pick-matchup.ts,
src/new/sports/matchup-panel.tsx) opens the odds and total, records side by side, the last five, points, who's hurt and their
meeting, held for anyone hiding scores. Left:
- ~~The game's sheet~~: decided 2026-12-06 (the user left it to Claude): a folded Matchup under its card, before and during the game
  (since December 19 the game's own page has it). A team there opening its schedule is still open.
- ~~The couch's picks~~: decided 2026-12-06 (the user: "we should see the picks of the game once it starts rather than after the
  week's last game. It adds a layer of 'I'll watch this game because me and X's picks are different'"). Each game's picks show at
  its kickoff (answers.ts: people cut to the started games), on the picks ("Started · you vs Riley", a picks line of nameplates), This
  week's card (each side's pickers beside its score) and the game's sheet. How it plays says so. Not yet reviewed for it: the live view (watch along) and a push at kickoff ("You and Riley split on Eagles at Jets").
- **On real data:** ESPN's injury statuses beyond Out, Doubtful, Questionable and IR (the NBA's day-to-day shows as ESPN words it),
  long names at 390 (a long short name steps down a size), and a week of 14 to 16 games (the busy test). Production's first read
  (2026-12-06, Dolphins at Broncos): 17 Dolphins listed, most on season-long IR, which ranks with Out, so the three shown are IR
  players ahead of this week's Out and Questionable. Worth ranking this week's statuses (Out, Doubtful, Questionable) ahead of IR,
  or IR in its own fold.
- **The Players tab** has no injuries (Conor looked there first in 21a).
- **A tap on a team's name picks it** (21b's one "not as expected", kept on purpose as the established apps do).
- **Player name plates** (the user, 2026-12-06: "I don't see player name plates"): Who's hurt is now the reveal's plate (ui/plate-parts.tsx
  PlayerPlate, sharing Wedge and FateTag with the reveal). On real rosters, check the headshots' crop in the 4:5 face.
[S · sports · after the user's look]

### From 424, still open (Next: worth doing, about a session each · Sports)

**424. The couch quieter, a league's front page organized: what's left (2026-12-06).** Built in walkthrough round 22 ([WALKTHROUGH.md](WALKTHROUGH.md);
the journey [design-round/couch-quiet-journey.md](design-round/couch-quiet-journey.md); story https://claude.ai/artifact/Vto3B57iLC32iU3erSEkPE),
not committed. The user looked and said "Looks good continue" (2026-12-06), taken as yes to the recommendations: (a) **Just me,
built**: Start a game's Who can join, Nobody new, says "Just you: nobody joins, and the couch isn't told" (Manage's words kept: Settings
Round 4), and a game started so tells nobody (start-gallery's join row,
bold-sheet.tsx); left: the one-tap sports starts (Play this week's games, a tile that starts at once) have no Just me; (b) **no couch
setting** for sports in the feed (decided: the league's Chat is the place); (c) **a watching line opens the game's sheet**, built.
- ~~(d) The week's Pick'em lists as "Pick'em · ZTCF 2026"~~: a slate's one week is named by it ("Pick'em · Week 12": show-space.ts sportOn).
- ~~(e) With the couch offers a one-game Pick'em on a game that has started~~: fixed in round 22c (your-games.tsx useCouchToJoin).
- ~~(f) The Rivals row says Start for a meeting with a rivalry on~~: it says Join (or Open, yours), opening that game.
- ~~(g) The hub's Up next names a sports move by a team's season~~: by its game ("Bills at Chiefs"), from the season's game names.
- (h) "Fill in your sheet" is the engine's wording for Pick a few and a one-game Pick'em (254 a's family).
- ~~(i) Your games' rows carry no team marks~~: round 22c organizes by matchup (the front page's cards, the Games tab's heads wear
  both teams' marks). Left: a game-kind icon on a row.
- ~~(j) On now's watchers and the hub's disagree~~: sports/watching.ts reads the live view's place too, as watching-now.ts does.
- ~~(k) DESIGN.md's type ramp leaves out 14px~~: `body-small` added.
- ~~(l) The Games tab's "On now" start section beside "Live now"~~: the start section is "Make one on a live game".
[S–M · sports · after the user's look]

### From 427, still open (Next: worth doing, about a session each · Sports)

**427. Sports scores held by default on a league's page and the hub: the spoiler shield (2026-12-07, waiting on the user's
direction).** A human walkthrough design session (the user: "make sure we dont spoil scores as you walk into the league page or view
on the hub ... default to hide all scores ... an easy, recognizable, and noticable toggle to show all, or reveal particular games").
Walk round 23 (`walkthrough.js --world=spoil`, WALKTHROUGH.md); journey docs/design-round/spoiler-shield-journey.md; mock
.impeccable/mocks/spoiler-shield/; story https://claude.ai/artifact/7eNFswsNmobEeY9WM3975v. Found, worst first:
- (a) On the default (Sports: Live) the hub's Scores strip and a league's Your team card show a live game's score and clock to
  someone behind (Andrew 20 minutes behind his Jets game: Eagles 7 Jets 3 in his first view).
- (b) Standings and Playoffs count finals the person hasn't seen (records, places, clinches); hidden mode holds the whole table.
- (c) Hiding lives at Settings › When results show › Sports; nothing on a league's page says it exists or offers it.
- (d) A shown game lasts the visit (sessionStorage); not on the account, not on another phone.
- (e) Only one game or a whole week can be shown: no day, kickoff window or "all but my team".
- (f) A held game's Watch along is behind its sheet (two taps); fine, but only after (a) has already spoiled it.
Direction offered: B (held by default; a shield row with Choose and Show all; hold a cover for one game; a Choose checklist by day and
kickoff window; Watch along on a held card; standings through the games you've seen), with A and C as alternatives. **Chosen (the
user, 2026-12-07): B without Choose**: one by one (a short hold) or Show all. Its parts exist on branch `design-system-proof`
(src/new/sports/shield.tsx, GameCard's `shield` prop, Storybook stories; no page). Watch along keeps its name (the user, the same day: nothing better
than it); its sheet: From the start, From my point, Jump to live or Skip to the result (the journey's Decided). Held (the user, the same day): a weekly
league's current week, a daily league's latest day until the next day's first game; Show all covers what's held at that moment, each
shown game remembered on the account, later games held anew; held for everyone (the journey's "What's held"). Assumed: the hub's
strip holds the same; Settings keeps an off switch. Backend first: shown games kept on the account (today: the visit). Backend first:
reveals kept on the account, standings counted through seen games, kickoff windows. Open questions in the journey's end.
**Built 2026-12-07, live the same day (2877eaf0)** ( walk round 23b 18 of 18; tsc, npm test 2,921; eslint src only BACKLOG
26's three). Left, or noticed:
- (g) The hub's strip holds by the same rule, but its held tile keeps the eye and its sheet: two taps to Watch along, not the card's one.
- (h) Standings held whole while a game in the window is; the journey's "through the games you've seen" (records less the held games)
  is still a server step.
- (i) Sports checks that assumed scores live by default (check-sport-week, check-sports-couch …) will need
  `hideSportsScores: false` set where they mean live; sport-week-world's cleanup now resets to held.
- (j) A game watched live counts as seen on this phone only (localStorage, 4 days), not yet on the account like a shown one.
[L · sports · live 2026-12-07 (2877eaf0); (g)-(j) left]

### From 275, still open (Next: worth doing, about a session each · Casual first: Round 2's designs still needed (2026-11-27, the user: "tackle the designs still needed first"))

**275. The engine gaps Score it needs** (PLAN-casual-backend.md 2.8): how many a pick picks; a second person on a result; a moment
on one member of a team; an "at risk" set a result changes; an optional person on a talk show's moment; a result's segment and
time (3.7); Big Brother's rulebook. Added 2026-11-28 by the designs: head to head pairing for a show's Weekly Lineup (Round 2i);
a pick made late on your honour, marked as such (Round 2k); sports live calls opening at a sport's moments and each play's
broadcast time for syncing (A15, Round 2m). [M · engine] **Started 2026-11-28 on branch `casual-backend`
(PLAN-casual-backend.md 2.8, step by step):** done: picks, replaced, oneMember, onWhom, who and pickedBy as opt-in rulebook
refinements (nothing existing compiles differently); Score it's answer types, `entryShapes` (formats/rulebook-entry.js), with
who can answer named by tonight's results in the show's own words, never "at risk" (the user); the sports marker
(`momentAtClock`, `momentAtHalf` in src/lib/sports/clock.ts). Found already built: head to head for a show's lineup, a late
pick on your honour (ep.lateSet), every play's broadcast time. **Big Brother's rulebook is in the library as a draft**
(library/big-brother.rulebook.json; it reaches the desk's Drafts with the next backfill). Research varied over three runs,
so its review should make these fixes, each seen right in one of the runs: the Power of Veto Competition is everyone's, not
only the nominees'; the Veto Meeting's pickedBy is the Power of Veto Competition; the eviction takes part `atRisk` (so it
asks only whoever's still nominated); the Nomination Ceremony's 3 holds only in the Blockbuster phase (leave picks out, or
model the phases as the first run did). Left: A15's live calls (179, its own plan). A result's segment and time are 3.7's,
built in PLAN-community-scoring.md's slice 1 (2026-11-28).
**For the UI build:** Score it reads `entryShapes`; once a Big Brother season exists, review its moments at 390 on the desk's
rulebook and points, the reveal and the person sheet. **Decided** (the user, 2026-11-28): a pick that puts people on the line
builds only the moment it names, Picked (-0.5, danger); no league moved (compare-totals, production's 2026-11-21 backup and
local).

### From 278, still open (Next: worth doing, about a session each · Casual first: Round 2's designs still needed (2026-11-27, the user: "tackle the designs still needed first"))

**278. Community scoring's screens** (PLAN-community-scoring.md slice 3; casual backend 3.7). Slice 1, the engine and server, is
built (2026-11-28, branch `casual-backend`): watch along's read carries the couch's draft results when its poll sends `rv`, and
no screen asks yet. Build them as Rounds 2l and 2n drew them (approach B, the mock casual-r2g/scoreb.part.js and react.part.js),
then review each at 390 on a real Survivor episode (docs/UI-REVIEW-MAP.md: results kept outside a game's state; pace, locks and
spoilers): Start watching's Score it (each entry from `entryShapes`), the feed's covered results and a tap to open, a split line
and which side counts, Hide it for me, changing or taking yours back, and a refusal's words (not aired yet, its results are in,
slow down); the votes read, a tap per vote (each your count going up) and who went home, a count's split; a tribe's win (or one
person's once the tribes are gone); who then on whom; a team's member; an amount; the game cards' draft standings, marked Draft
(`draftStandings`, served with these screens in the shape the cards need); a draft research proved wrong, corrected in front of
whoever saw it, and one it agreed with shown as research's; research's results nobody scored, which reach a later viewer one a
moment at a segment's end (how they're grouped and worded is these screens'); the reveal and the episode page where a night's
draft and its final differ. Slice 2 built 2026-11-28. **3a built 2026-11-28, awaiting the user's review** (story
https://claude.ai/artifact/Cfo6mxsaJvtpo1xQX1Qm36): the watch along is the live view's frame (Round 2b's top, bar with result
pins, tonight's results, Score it at the thumb), with the feed (fake-blur covers, Reveal all, split lines, research's), Score it's
tap-through for every answer type (src/new/show/live-view.tsx; the season's shapes from `/api/seasons/[id]/watch/[n]/score-it`)
and approach B's editing; the reactions button opens today's reactions as a sheet, and Set the time holds ±10 s, the mode and
End. **3b built 2026-11-28:** your games on the couch as Elevator cards (src/new/show/live-cards.tsx; the server's
src/lib/server/live-games.ts: your own copy of each league through the episode before, GhostLogic.viewFor, with the results you
can count added, ranked by game-view.ts tableOf), the move, then bars, then numbers, and each line's points for you in your first
game. **3c built 2026-11-28:** each game's own picture (the Weekly Lineup's matchup, ranked by tonight's lineups; Outlast's
teams, still in and out; the Survival Pool's picks with streaks), the table narrowed to who's around you with VS on the one
compared (tap anyone), folding. **3d built 2026-11-28 (Rounds 2n and 2k, on the user's "continue here with 2n and 2k"):** the
line above the thumb (the couch's latest at its moment), one-tap reactions after your result, the room (results as dividers); the
start sheet (what locks when you start, from /api/seasons/[id]/watch/[n]/locks; Start; Join someone ahead; Set where you are),
the countdown before airtime, and your night at the end. **3e built 2026-11-28 (the user's "continue here with the tonight
card"; story https://claude.ai/artifact/BkBiGRGe87iuZbvigpWpB2):** Tonight's Start card (src/new/show/start-card.tsx: an hour
before airtime Watch live, on air Start watching, one behind Start watching and Already watched it?, several behind Catch up with
the episodes as dots and Watched some already? opening step-through's guard on its picker). Version 2, the same day, after the
user's "you replaced too much": the header keeps your mark and the timeline (who's watching now as live faces on it), the card
takes Watch along's place under it, and Before you watch stays the one games list (each game's place or streak added, a row for
games with nothing to set; Lock in once it's aired); one yellow, the plate's while something's due. Starting the live view locks
your moves (Lock in's server lock). Any other time Tonight is as it was.
Left: Bingo's card and row (no Bingo game on the test couch to build it against); Already watched it? Show the results while the
results aren't in yet (nothing to show; the button waits for them); noticed, not fixed: a start before airtime doesn't lock your
moves once it airs (the lock needs the episode aired; the countdown's start should lock at airtime); Left the game as one chip (the mock's) where a show has several ways out; the offline "sending" state (Round 2l B); the stills and the moved controls' checks are
scripts/dev-test/story-live-view.js. The screens keep what has reached you until the read says it's
gone (the plan's "Noticed, not fixed"). Notifications: none (the results ride the open watch along). [M-L · build, after the
designs' approval]
  Tonight's two episodes told apart (the user, 2026-11-28: no glance tells "tonight" from the episode you last watched): mocks A-D
  (story https://claude.ai/artifact/746Cmr4o1nFm4GhkugSTJL), then E, marked chapters (https://claude.ai/artifact/6D5FYyWtzGSjTFyfHhf9H5),
  approved with the next episode on top every night and the couch's games for someone who watches (decisions.md, 2026-11-28).
  Built per docs/PLAN-tonight-e.md (slices 1-5, 2026-11-28; story https://claude.ai/artifact/Kd4P732XoYziMutstATaSC), awaiting the user's look. Open from its design round: the arrival runs ~0.9 s against 0.65 s; the darker chapter
  starts below the first view for players; two in-step rings breathe while live.

### From 831, still open (Next: worth doing, about a session each · One Scoring page (the round of 2026-12-23, branch scoring-round: 830 to 836))

**831. Build the picked Scoring page: Big numbers** (the user, 2026-12-23; scoring-spec.md, "Big numbers, as it's built" and "Release 1"): one component where six draw the list today (show/how-it-works.tsx, league-sheets.tsx, backstage/rules.tsx, show/scoring.tsx, gallery-bold/moment-points.tsx,
show/make-game.tsx) and one Add your own where there are three; the old names gone; "Rules" becomes How to play, with one row to Scoring. In six releases, the first one read only: scoring-spec.md, "The build, in order". **Release 1 is built and checked (2026-12-23, RELEASE-SCORING-1.md), waiting for the user's yes;** 833 is in it. [L · create + show]

### From 1024, still open (Ideas (not planned))

**1024. Bots that play like people** *(the user, 2026-12-25: "we record some watch along party game user decisions (public and private) to make our bots mimic real people. (But probably not make the perfect team because then we'd always lose)")*
- **What's kept, and it's never who:** for each question, what was asked, its odds, the score and the clock, what was picked, how long it took, what was bet, and whether it was right; for Pick a few, which players and how many others had them. No name, no account, no room, nothing anybody said. A room's night becomes a few counts and
  a handful of nameless "ways of playing", written once at the end by the room itself.
- **How a bot uses it:** it's dealt one way of playing for the night and keeps to it: the one who always backs the home team, the one who taps in two seconds, the one who only takes long shots, the one who forgets a question now and then. Its picks are drawn from what people really picked at those odds, mistakes included, so a bot lands
  in the middle of a room and somebody real wins most nights. Measure it: over a season's games, bots finish first no more often than a person would.
- **Say it plainly** in the small print (how you answer, never who you are or what you say, teaches the bots), for private parties too, before any of it is kept.
- The cheap first step is the keeping: the sooner a night leaves its nameless record, the sooner there's something to learn from. Till there's enough, today's bots stay.
- **The keeping's built** (2026-12-28, branch `nights-kept`), switched off: PLAN-guests.md, "A record of a night". What's left is the seats and the bots that use it.
- Where: `rooms/src/night.ts` (what's kept), `src/lib/server/nights-played.ts` (read back, and how each question ended), `src/play/computers.ts` (today's bots).
- **For the public lobbies too** (the user, 2026-12-28): seats filled with real picks out of private lobbies and couch games, nameless. PLAN-lobbies.md, "Later: seats with real picks in them", has the rules.

### From 250, as it stood on December 31 (Dated)

**250. Admin's Back loops from a page opened from outside admin.** Open a season's admin page from a show's ⋯ ("This season in
Admin") or from a link, and the header's Back bounces between the season and its show for ever (the first page has no page
before it, so Back goes up and replaces it; the parent then treats it as the page before: src/new/desk/trail.ts useDeskTrail,
src/new/nav.tsx). An installed iPhone app has no system Back to escape. Found by the admin audit (admin-audit-tasks.md, worst 1),
confirmed 2026-11-22 by scripts/dev-test/check-admin-back.js, which fails today and is the test. Live in production. [S · admin]

### From 403, as it stood on December 31 (Dated)

**403. Our bot's ChatGPT, signed in, takes 75 to 105 s a question on the micro VM** (2026-12-05: about 42 s to load and
prepare the page, 24 s before ChatGPT starts writing; signed out it was 40 to 60 s). Ways: keep a loaded page between questions
instead of opening a new one each time, or the Arm VM. Describe waits on it until the cheaper readers go first
(PLAN-describe-anything.md). [S · hosting]

### From 122, as it stood on December 31 (Now: small and ready · Small UI fixes (one Impeccable polish pass))

**122. Small UI fixes found in the cleanup.** Each is S:
- The Games tab says "Start your best three" for every lineup game: `games.tsx:54 lineOf` should read the game's slots.
- A library rulebook's Delete (desk/rulebook.tsx:184) is mid-page and instant. Move it to the end, with the hold to confirm
  that every other desk Delete uses.
- Backstage for a Game admin: hide Competitive mode's dimmed switch, and title the game's ⋯ sheet with its name, not its type.
- The gallery's first view says "Community and saved" twice: keep the row and drop the matching chip.
- Chat's fold over a show someone only watches offers only "Show them anyway (may spoil)". Add "Seen Ep N?" first, through
  step-through.tsx's guard.
- A sport's Waivers page: mark a deadline inside 24 hours with `--plate-line` (waivers.tsx, DESIGN.md:373).
- The stat board's "Nobody" chip under "Who has them in" reads as "nobody has them" (cast-sheet.tsx:1061): rename it (for
  example "Just the show"). Check Outlast's open row for a repeated "On riley's team".
- No text under 11 px in src/new (21 `text-[10px]`). Ties read "T1"
  on Stats as elsewhere. ShowArt's fallback fits the Episodes tile. Toasts sit clear of first run's Back.

### From 724, as it stood on December 31 (Next: worth doing, about a session each · Reddit in the watch along (lane R, 2026-12-20: docs/design-round/reddit-chat-shape.md, decisions.md "Lane R"))

  - **724** **Before rooms of strangers** (public rooms have been open since December 26: check each against the room's own code first) [M · with the rooms, 722]
    - the phone writes a football question and its odds (`makeOf`, midgame.ts): "At least 1 point by the end of the game" at 33% was taken four times of four. The server should ask only what `promptsOf` would.
    - while ESPN refuses the server no call ever closes (`hadAt` knows nothing), so nothing's late and nothing's refused.
    - only answers given live should count in a public room: late ones, and ones by somebody's word that they're behind, are for people who know each other.
    - somebody whose mark says they've seen the episode can still answer one of its calls by hand, for a point (`actOnCall`, show-calls.ts).
    - the app's clock set ten minutes behind with the television on: own pace, and known. A clock of one's own still gives any moment, by hand.

### From 442, as it stood on December 31 (Next: worth doing, about a session each · Start a game)

**442. A sport's Start a game: what B5's last look left** (2026-12-07; its five choices decided and built; PLAN-create-a-game.md's B5 line). Start a game has been redrawn since (5.23), so look first. **Listed, not chased:** Your own on This game opens on its one game but defaults to Asked each game and says "Game 1 to the last game"; SportPick under the spoiler shield opens with every player folded and a white Pick / Stats switch; a sport's team part draws "?" seats; the line's preset can read a held game's numbers; the season chip's squares share three faces; chosen stat columns aren't sorted first; Make a game's own words ("Calls close at the start", "for Jones"); 20 and 21 px sizes off the ramp. **Stale checks:** check-make-game.js, check-player-spans.js and walkthrough.js tap `[data-make-door]` and `[data-open-row="start-game"]`, gone. *(Its build, word for word: the archive.)* [S · sports]

### From 143, as it stood on December 31 (Next: worth doing, about a session each · Start a game)

**143. Start a game and title card polish.** The Start bar stays one line when someone's behind (the lock's name and the fix,
with the cost a tap away). The step line truncates on long sports names. The show bar's faint backdrop title doesn't run under
Home. The bold pass's six craft issues still open (wizard-r2b-critique.md) are fixed, and its three unshot situations (MLB, a
slate week, a behind starter) are shot. On the title card: Start's toast stays off the title, the setup sentence stays until the
first result, and the week block's seven type sizes come onto DESIGN.md's ramp. One Impeccable pass, checked at 390. [M · wizard]

### From 941, as it stood on December 31 (Next: worth doing, about a session each · Found while the redrawn pages and a league's Games tab were joined (2026-12-24; 920 to 947, 943 on `matchup-519`; 912 to 919 are the coming-back lane's))

- **941** A sport's Start a game asks "When you play: Your own pace", which only keeps the result from you till you've watched, as each person's own Scores switch does already. The user (December 24): "shouldn't they always be live? At least with sports right?" See whether it can go from every sport's set-up: always live, picks lock at the start, scores kept by each person's switch. [S · game, waits on a look at what it still does]

### From 831, as it stood on December 31 (Next: worth doing, about a session each · One Scoring page (the round of 2026-12-23, branch scoring-round: 830 to 836))

**831. Build the picked Scoring page: Big numbers** (the user, 2026-12-23; docs/design-round/scoring-spec.md, "The build, in order"). Release 1, seeing it, is live since 5.7; release 2, changing the points (Reset, Clear all, No negative points, points saved with a name), since 5.13. **Left: releases 3 to 6;** with release 6, 837. Check 832 and 833 against what those two built. *(Its build, word for word: the archive.)* [L · create + show]

### From 183, as it stood on December 31 (Waiting on you · Accounts and hosting (only the user can do these))

- **183. Rotate the Neon password.** Unrotated since it was pasted into a chat on 2026-10-18. *Recommended: yes, any day,
  following HOSTING.md's steps (Neon, Vercel, the Actions secret, redeploy).*

### From 16, as it stood on December 31 (Waiting on you · Accounts and hosting (only the user can do these))

- **16. The bot's fallback on the PC.** Production asks the VM first, then bot-home (the PC), but the PC's bot isn't a startup
  task and its tunnel isn't kept running. *Recommended: drop the PC fallback, keep the VM, add a second free VM if episode nights
  back up, and make HOSTING.md say what's running.*
