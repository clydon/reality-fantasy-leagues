# Plan: creating a game (design rounds 24 to 24d)

> **Status (December 31, 2026):** B0 to B6 are live, and Start a game has been drawn again since as a wall of covers (5.23, December 26): the screens described here are mostly gone, the engine's half stands.
>
> *Before that:* **Status (2026-12-07): Designed, decided by the user; B0 built** (branch create-a-game-design, ea455e79 to 8a86c44c, not pushed;
> migrations 0472 and 0473, additive, applied locally only). A human walkthrough design session and its three follow-ups, all on
> 2026-12-07. Every decision below is the user's or was taken on their word ("take your recs"). What B0 leaves for screens and later
> is BACKLOG 430 to 434. **B1 (the sheet) built** the same day; **B2 (the setup) built** the same day, waiting on the user's review
> (story https://claude.ai/artifact/NBAAdU6nBvCgmtSF2bmo6h; its three choices settled, decisions 31 to 33); **B3 (the pictures and the limits)
> built** the same day (story https://claude.ai/artifact/DcdXGpG87Di2asHti17rBs; its two choices settled, decisions 34 and 35, 34 built);
> **B4 (the watch along) built** the same day (story https://claude.ai/artifact/7VWmKJREQSqsUoYXedNqFS; its five choices settled, decisions 36 to 40,
> 36 built); **B5 (sports) built** the same day (story https://claude.ai/artifact/CNhhiJ1JHpiUzLtpBhE7A4; its five choices settled, decisions 41
> to 45, 42 built); **B5b (How it plays) built** 2026-12-08 (design story https://claude.ai/artifact/DMkKooqcspY6dQyPu9K9jc; decisions 46 to 49); next B6.

How people make a game, on all three doors: a show's Start a game (the Games tab), a sport's Start a game (a league, a matchup), and
Make a game in the watch along. It replaces BACKLOG 316 (the 2026-11-30 design, never built) and closes BACKLOG 428 when built.

## The record

| What | Where |
|---|---|
| The walk of today's app, and the first design | [design-round/create-a-game-journey.md](design-round/create-a-game-journey.md) (round 24; its "Decided" section holds the user's eight answers) |
| Every base and rule given a part | [design-round/create-a-game-parts.md](design-round/create-a-game-parts.md) (round 24b) |
| Every value drawn, limits from the couch and cast | [design-round/create-a-game-pictures.md](design-round/create-a-game-pictures.md) (round 24c) |
| What the engine offers, and where the design shows it | [design-round/create-a-game-coverage.md](design-round/create-a-game-coverage.md), written by `node scripts/dev-test/create-coverage.js` (`--check` fails on anything without a part, or a control neither drawn nor said) |
| Every graphic by code name | [design-round/create-a-game-art.md](design-round/create-a-game-art.md); a fresh set is BACKLOG 429 |
| The screenshot story (published, private) | https://claude.ai/artifact/7Hu6um6AuEuniy4JC1WMS1: today's screens, the three mocks, every part, every value, the user's answers, the walked paths |
| The art list (published, private) | https://claude.ai/artifact/RvCmQem9xBhWxCipMrWir8 |
| The mock | `.impeccable/mocks/create-a-game/index.html` (local: `.impeccable/mocks/` is gitignored). Open it with `?f=<frame>`; `window.FRAMES` lists 49 frames. Shot by `node scripts/dev-test/story-mock.js --file=.impeccable/mocks/create-a-game/index.html --out=.ui-atlas/stories/create-a-game/after` |
| The walks | `scripts/dev-test/walks/create-a-game.js` on the mock (`walk-mock.js`, 106 steps, 106 as expected); `walkthrough.js --world=create` on the app (round 24's walk of today) |

## The decisions

Each with the mock frame that draws it (`?f=` in the mock; the same names in the story).

**The grammar (round 24, the user's brief: "make sure it is intuitive ... users don't know our full catalogue ... clear that the user
can add their own options ... the gpt bot is buried ... airy ... a case for an advanced toggle").**
1. **One sheet on every door,** in one order: the header, **say it** (the AI) as the first line with two or three examples from this
   show or matchup, chips, squares drawn as their answer, "Every kind of game ›" (a-menu, b-menu, c-menu, a-menu-typed).
2. **The last square of every list is "Your own",** dashed with a + (a-menu, a-menu-questions, b-menu, c-menu, c-ou).
3. **A question is a sentence with slots:** what's counted, about whom, the line; each slot opens its row in place; "Something else:
   say what's counted" takes your own words; the line shows its usual and the last five drawn against it (a-ou, a-ou-what,
   a-ou-words, a-ou-ownwords).
4. **Who settles it is said before Start:** research, the box score, or the couch (with the alternate one tap away) (a-own, b-own,
   c-own, a-ou-ownwords).
5. **Add a question:** your own words first, then kinds drawn as answers; a tap adds with Undo, never a silent duplicate (a-add).
6. **More rules folds** what a game plays without, its values on its row; nothing hidden, only collapsed (a-ou-rules, d-more).
7. **The live own question can be an over/under** with a line and a unit (minutes, votes, times) (c-ou, c-own, c-card).

**Every part (round 24b, the user: "try to get to all of them ... if the game engine allows something it is exposed in the UI").**
8. **The parts, in one order:** the game's own numbers, how you get them, scoring, how you win (drawn), bets (the points balance),
   twists, who's playing, over the season, how long and pace, more rules. A game shows the parts that make it what it is
   (d-fantasy, d-draftway, d-draftway-bids, d-cap, d-scoring, d-win, d-bank, d-traitors, d-who-teams, d-stages, d-pool, d-qtwists,
   d-bingo, d-more).
9. **Every base (56 show, 48 sports), rule (70) and question kind (24) has a part and a frame,** proven by create-coverage.js.
10. **The ten gaps** (the engine allows it, making a game doesn't offer it) are each drawn: a question's line and moment, your own
    moments (E8), suggested moments (E5), a moment's points at start, sports points per stat, a weekly lock, the live own
    over/under; two stay by design; a late-opening call (BACKLOG 326) is still to draw.
11. **What can't be played is dashed and says why** (d-coming, a-every's coming tiles, e-week's against the spread, d-stages' side
    game).
12. **Sports keep their own content in the same grammar:** a matchup's games, a player's line with his last five, points per stat with
    presets, categories and roto, a week's picks (b-menu, b-player, b-own, e-stats, e-cats, e-week).

**Every value drawn (round 24c, the user: "if you set the number of lives to four lives it would show four hearts").**
13. **Every control is drawn or said:** 43 of 109 draw their value (hearts, a team's faces, a race's track, knockouts down the season,
    masks, teams, a parlay's legs...), 66 are said in the summary over Start with a reason; one picture per part, held to its height,
    only what's new pops in, no yellow (d-win-standing, d-win-coop, d-win-knock, d-win-h2h, d-who-teams, d-who-share, d-stages-shake,
    and the frames of 8).
14. **Limits follow this couch and this cast,** not only the engine's: a stepper stops there, greys its +, and says why (3 each in turns
    for 13 still in and 4 of you; Traitors at most 3; teams at most 4); changing the way fits the team, said with Undo (d-fantasy,
    d-traitors, d-who-teams).

**The user's answers (round 24d, "take your recs", with two of their own).**
15. **The watch along:** Your own as the last square of every chip; no chip of its own (c-menu, c-ou).
16. **Sports:** one Start a game on a matchup replaces "Make a game on this one" and "Start a game on · This game" (b-menu).
17. **Every kind of game as tiles, now** (the user: "for consistency"): three across with the app's pictograms, by category, six each
    with All N in place, search on top, coming tiles dashed, same-named games told apart (a-every, a-every-open, a-every-find, b-every).
18. **A sheet's questions are sentences, each with its kind's icon** and the kind's word first in its line (the user: "an icon to
    categorize the type") (d-qtwists, d-bank).
19. **How you win** is a row on every setup (d-fantasy, d-pool, d-cap).
20. **Make it…** shows four shortcuts, then More ways (d-fantasy).
21. **Sports scoring:** presets first, every stat editable under them (e-stats).
22. **Coming games show dashed, with why** (a-every, b-every, d-coming).

**The human guards the walks held the design to.**
23. Back goes back a screen and keeps every choice; rows scroll clear of the sticky Start bar; every add, change and turn-on says
    itself with Undo; a double tap undoes; a mis-tap costs nothing (walks: conor-ou, add-mistap, pool-lives, race-undo, live-endurance).

**The rules B0 needed (the user, 2026-12-07, while building B0).**
24. **The next one voted out** is the first voted out in the episode; a night nobody is voted out (a quit, a medevac, no vote) doesn't
    count either way. "Votes against" reads research's vote record only when it's sure, as bounties do.
25. **The couch settles a season game's own question or moment as this game's own:** one of the couch says it; research never asks
    it, and no other couch sees it.
26. (Since 2026-12-23 a moment of your own on a show is our AI's to look up, one person's word over it: own-looks.ts, RELEASE-OWN-MOMENTS.md. This rule is a sport's moments', and your own questions'.) **One rule for the couch's word everywhere, the couch's own moments' (live since step 6b):** whoever runs the game settles it
    alone; otherwise the answer two or more of you give stands; one answer waits for a second (couch-word.js mirrors
    couch-answers.ts). The user first chose "stands unless disputed within 24 hours", asked without knowing the live rule existed;
    on seeing both, "the live rule for both". A question tied on votes takes the lower number, else waits for whoever runs it.
27. **Alone (Just me), your own word stands:** you run the game.
28. **E5's suggested moments:** the desk's Setup runs our feasibility ask (the ChatGPT bot, no paid keys) over a per-kind list and
    keeps the ones research answers reliably as the season's suggestions; a tap adds one at once.

**The user's word on B1 (2026-12-07).**
29. **The ready-made games live under Saved** (the user: "Ready made under saved is fine"): the season's made-for games share the
    Saved chip with your saved games; the gallery's one-tap ready plate isn't brought back.
30. **A square's values keep their ▾** (the user took the recommendation): "5 each ▾", "5.5 ▾" say at a glance what can change; a tap
    anywhere on the square opens the game, where that value is the control.

**The user's word on B2 (2026-12-07).**
31. **A question's sentence and its rows both stay** (the user: "1 A"): the slots and the labelled rows under them, a slot opening its
    row in place.
32. **Asked stays in the question's group** (the user: "2A"): it belongs to each question (a sheet's six each have their own).
33. **The mock's dashed edges stay, and Asked stays as built** (the user: "I don't like dashed styling in general", then "Let's just go
    with the original mock up. I can always change it"): Your own, coming and can't-be-played keep the mock's dashed edge; Asked
    keeps its episode strip. A look without dashes is the user's to ask for later.

**The user's word on B3 (2026-12-07).**
34. **Limits follow the episodes left too** (the user: "1A"): beside this couch and this cast, a stepper stops at what the game's
    episodes left can hold (Lives, Knockouts' Every how many), greys its + and says why ("The most: 2 episodes left"); a race's track
    says when it runs past. **Built** the same day: `limitsFor` reads the episodes a game has left (its own last episode, else the
    season's, only when its length is known), `fitToLimits` fits Lives and the cut to them, and How long's change fits with Undo
    (frames p31, p32; tests/create-pictures-b3.test.js).
35. **A betting pool's Ways to bet are the ways that keep its bank** (the user: "2A"): Parlay and Build a ticket; a stake, double or
    nothing, a pot, a lone answer and a jackpot are their own kinds of bet game under More rules › Bets. Letting them sit on a bank is
    engine work, logged as BACKLOG 439.

**The user's word on B4 (2026-12-07: "I'll take all recs").**
36. **A call you just made shows as its card** (1A): marked Just now for the stack's 8 s, then folded to its line (c-card). **Built** the
    same day: fold.tsx's `arrived` (a card new since the last read may open itself), set by watch-along.tsx while your call's Undo lasts.
37. **Lines on a half** (2A): your own over/under's line is a half, so nobody ties, as the engine has always had it; the mock's whole 45
    and "exactly on the line: nobody scores" aren't built.
38. **Ask the couch something reads your words plainly** (3A): `readOwn`, instant mid-episode, "From your words" under the field; our AI
    making a live call stays BACKLOG 440, not planned.
39. **No heart beside Start in the watch along** (4A): a call is a one-off; there are no saved calls.
40. **Answered with stays in full** when you came from Your own number (5A), as c-own draws it.

**The user's word on B5 (2026-12-07: "ill take your recs").**
41. **This game shows six squares** (1): Pick'em, Total points, Player over/under, a pool, Squares, Your own, as b-menu draws them; a
    game-night draft is in Every kind of game, the most of a stat in the live view's Make a game.
42. **The matchup team's season first** (2): on a matchup's sheet The season opens with that team's Every game (pick'em on each, on its
    games) and its wins (the season call: no couch game counts a team's wins), then the league's season games. The team is the one you
    follow, else the home side. **Built** the same day: matchup.tsx `TeamSeasonSquares` (frame b5-season).
43. **A sport's draft keeps the team first** (3), decision 8's order; points for each stat follow it.
44. **No heart on This game's setups** (4): a made game isn't a catalog game, as decision 39.
45. **The engine's four noes are engine work** (5): BACKLOG 443 (your own moments in a sport's draft, which games, a pick'em tiebreaker,
    another line on a player's line).

**The user's word on B5b (2026-12-08: "Continue", then "Yes: take recs and build").**
46. **The way in is E:** on Every kind of game a tile's tap explains its game (a dashed one too, in place of the toast); on the sheet a
    square's tap still sets it up (decision 30), and a mark in its top-right corner (drawn 22 px, 44 px to tap) or a press held opens
    How it plays. **Built.**
47. **The drawings are still:** outlined, no fill and no ▾, so Set it up is the one live thing; a tap on one scrolls to its part of the
    read. **Built.**
48. **The read sits straight under the glance,** its first heading over the foot, no disclosure. **Built.**
49. **‹ › browse the list** the popup was opened from (the chip's squares, the category's tiles, This game's squares), with the sheet's
    own stepper and swipe. **Built.**

**Graphics.** The current pictograms (gallery-bold/icons.tsx) stay until a fresh set arrives: BACKLOG 429.

## The build, in steps (each a session)

- **B0, the engine and the catalog:** a question's `moment`, `line` and about as controls (start-gallery QUESTION_CONTROLS); "votes
  against the next one out" as a season question; an own question with an over/under answer and a unit (season and live,
  show-calls.tsx OwnKind); Add a question opens what it added; E8 (own moments) and E5 (suggested moments) on; a moment's points at
  start (the maker's Scoring editor reused); sports stat scoring (presets, per-stat points) and a daily or weekly lock as changes;
  computer players' seats as a control; Make it…'s four per kind; the couch's and cast's limits from the start page's context
  (start-spec.ts; BACKLOG 413 for a property pool). Each with tests; the coverage check's gaps table empties as each lands.
  **Built (2026-12-07, ea455e79 to a964a509; create-coverage.js: 17 gaps to 5, three of them staying by design or BACKLOG 326):**
  - Add a question returns what it added and never duplicates (`addQuestion`, `questionKindsFor`).
  - A question's slots as controls: what's counted, about whom (everyone, each one still in, one of them, the next one voted out),
    the line (`questionControls`, `setQuestion`, `askWords` reword it). Votes against the next one voted out as a season question
    (settle `{ by: 'results', take: 'votes' }`, a moment's `who` / `about`; facts carry who was voted out and the votes against).
  - Computer players' seats and how sharp as the bot change's controls; Make it…'s four per kind then More ways (`makeItFor`,
    `makeIt`); the couch's and cast's limits (`limitsFor` on every control, `fitToLimits` with its words).
  - A moment's points at start (the show's points change; the maker's step and limit shared from `moment-points.js`).
  - Sports: points for each stat (Standard, Half PPR, PPR where catches count, then every stat) and a lock by the day or the week.
  - The live own over/under with a unit (show-calls.ts `ownAsk`; its row is B4's).
  - Your own question in a season game (`ownQuestion`, `addOwnQuestion`), settled by the couch's word (decisions 25 to 27:
    `couch-word.js`, migration 0472 `couch_words`, `couch-words.ts`, POST `/api/seasons/[id]/couch-words`) or research.
  - Tests: `tests/create-*.test.js`, show-calls.test.js's own question; `scripts/dev-test/check-couch-words.js` on the local DB.
  - E8, your own moments at Start (own-moments.ts): onto the couch's Make it ours copy worth 0, their points in the new game,
    answered and settled as the couch's own moments are (check-own-moments.js). E5, suggested moments (suggested-moments.ts,
    migration 0473): the desk's Setup rates the show's kind's list with our bot; Start's read offers them; a tap adds one
    (check-suggested-moments.js).
  **Left after B0:** the screens it reaches (BACKLOG 430: the couch's Say move, E5's Setup row and offer, the flags turned on with
  B2's rows), a sport's draft's own oddities (431), Describe and the couch's word, and the full request's size (433), research
  settling your own episode number (434).
- **B1, the sheet:** the header, say it with examples (Describe's answer behind it, unchanged), chips, squares with Your own last,
  Every kind of game as tiles. Replaces the gallery's Step 1 of 3.
  **Built (2026-12-07, not pushed; story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem, frames by
  `scripts/dev-test/story-create-sheet.js`):** `start-gallery/menu.js` (chips, For now, a sport's chips by length, Every kind of game,
  from the catalog's categories and each game's verdict; tests/create-menu.test.js) and `gallery-bold/menu.tsx` (say it, examples from
  the season's own over/under, draft size and suggested moments, a sport's from its next matchup; squares drawn from the spec each
  opens; Your own; the tiles). Survivor 51's sheet is 949 px (it was 7,557). The old category gallery's code is gone. Your own fills
  say it until B2 draws its screen; Saved holds your saved games and the season's made-for ones (the ready-made plate is gone: the
  user's "fine", decision 29); a league's sheet has no This game chip until B5's matchup door. Left: BACKLOG 435.
- **B2, the setup:** the parts in order, the question sentence, Add a question, Your own question, who settles it, More rules.
  **Built (2026-12-07, not pushed; story https://claude.ai/artifact/NBAAdU6nBvCgmtSF2bmo6h, frames s1–s23 and b4 by
  `scripts/dev-test/story-create-sheet.js`):** `gallery-bold/setup.tsx` (Part, Group, Row, the sentence with slots, QuestionSetup
  with what's counted, about whom, the line and the last five you've seen, Asked; who settles it; QuestionList with each kind's icon;
  AddQuestionBody; OwnQuestionBody) and bold-sheet.tsx's BaseBody in the parts order (the game's own, How you get them, Scoring, How
  you win, How long and Pace opening in place, Make it…'s four from `makeItFor`, More rules folded with its values, the summary over
  Start it). New levels: a question (`question`), Add a question (`addq`), Your own question (`ownq`, new from the Your own square on
  every door, or added to a game). Every level after the sheet is headed by its game ("Over / under · Survivor 51 · Episode 12 to the
  finale") and goes Back to Start a game; the step lines are gone. Your own moments (E8) sit in Scoring and Start sends `own`
  (flags.ts OWN_MOMENTS on). The line's chart reads the season's stats as far as you've seen: moments from its events, the votes from
  research's vote record, now stamped on the stats read (vote-records.ts `always`, cast-stats.ts `votes`). Process: round 24's
  journey doc as Intent's spec and its R1–R5 as PFD's rules (nothing new met); PFD evaluate and Impeccable critique once each, one
  batch of fixes, one confirming look. Left: BACKLOG 437 (the user's three choices and the open list).
- **B3, the pictures and limits:** the 43 drawn controls' pictures, the limits that follow the couch and cast.
  **Built (2026-12-07, not pushed; story https://claude.ai/artifact/DcdXGpG87Di2asHti17rBs, frames p1–p30 and p11b by `scripts/dev-test/story-create-sheet.js
  --only='^p' --out=.ui-atlas/stories/create-pictures/after`):** `gallery-bold/pictures.tsx` (Pic: a picture at its held height with its
  line, held to two lines; only what's new pops in, `.pic-pop` in globals.css, none under reduced motion; PicCtx: the couch with a colour
  per seat and its computer players, the cast still in as far as you've seen, the game's episodes, the next stage, the show's groups, a
  usual team's points an episode from the season's points so far; the pictures of the pictures doc's table, ChangePicture by change, the
  How you win tiles' WinArt, BankHero) and `gallery-bold/change-level.tsx` (CtlRow: a catalog control held to its `limit`, the + greyed
  and "The most: …" under its label, the engine's own most said too; TRow: a change as a row with its box, its picture and controls open
  under it; WinPart: the tiles in one panel, the chosen way's picture and values under it; ChangeLevel: Who's playing's and Over the
  season's ways as one choice, every other row's changes in the mock's groups; TeamPart, DraftWayPart, BankTop, WaysToBet). Every part's
  level now ends in the Start bar with a summary that leads with the part's own sentences (the mock's foot, replacing B2's Done); the
  toast rises above the Start bar (`data-toast-floor`); a long summary shows three lines and a tap reads the rest. The catalog's
  `fitToLimits` fits who plays with the team (a team fitted to 2 can't have 3 playing); its words "13 still in for 4". Ways to bet on a
  betting pool are the ways that keep the bank (Parlay, Build a ticket); a ticket is no longer listed as "A question". BACKLOG 437's copy
  slips fixed. Process: the pictures doc as the spec (nothing new met, so no Intent or PFD solve); each mock frame beside its render; PFD
  evaluate and Impeccable critique once each as their own agents; one batch of fixes, one confirming look. Tests:
  `tests/create-pictures-b3.test.js`. Left: BACKLOG 438 (two choices for the user and the open list).
- **B4, the watch along:** Your own as the last square, the own over/under, the ask line.
  **Built (2026-12-07, not pushed; story https://claude.ai/artifact/7VWmKJREQSqsUoYXedNqFS, frames c1–c18 by `scripts/dev-test/story-create-sheet.js
  --only='^c' --no-sport --out=.ui-atlas/stories/create-watch/after`, today's sheet in `.../create-watch/before`):** the structural call
  was settled by the rules, not brought to the user: the watch along's offers come from the live engine (show-calls.ts callOffers),
  not the season catalog BoldSheet reads, so `show/show-calls.tsx` MakeCallSheet keeps its data and is rebuilt from B1 to B3's parts
  (SayIt, MenuChips, MenuSquare and OwnSquare from menu.tsx; PartLabel, Group, Row, Opened, Seg, Stepper, SettleLine from setup.tsx;
  StartBar from parts.tsx); what a person sees is the same either way. The sheet: Ask the couch something with two examples from the
  episode's next segment; chips For now · Over/under · Call it · Head to head (Your own no longer a chip, decision 15); For now one
  square of each kind (faces, a line, Yes and No) as c-menu draws; every chip three squares then Your own (Over/under's: Your own
  number, 45.5 ▾ min; Call it's: answered with the cast), its All list on a chip. The setup: your own question (Answered with as four:
  Yes or no, Over/under with its line, a half, stepping 5 in minutes, and its unit, Your answers, the cast), your answer as one connected
  panel, answers close in, who settles it (SettleLine) and again under Start, More rules folding computer players, the summary over
  Start it. Say it reads your words plainly (`readOwn` in lib/game/show-calls.ts: a number makes an over/under, "who" the cast) with
  "From your words" under the field; no AI makes live calls (BACKLOG 440). The engine: your own over/under's question says its line
  and unit (`ownAsk`: "The endurance challenge lasts: over or under 45.5 minutes?"), so the card's buttons say "Under 45.5". The card:
  chosen answers the grey lift (no white blocks), its foot "the couch settles it once it closes" while open. Undo on Made reopens the
  setup as it was (watch-along.tsx `undone`; journey path 6). Process: the journey doc as the spec (nothing new met); each mock frame
  beside its render (`.ui-atlas/stories/create-watch/pairs`; story-mock.js gained `--css` to draw c-card's card above its backdrop);
  PFD evaluate and Impeccable critique once each as their own agents, one batch of fixes, one confirming look. Tests: show-calls.test.js's
  own question (readOwn, the worded line). The user took all five recommendations (decisions 36 to 40); 36 built after. Left: BACKLOG
  441's open list.
- **B5, sports:** one Start a game on a matchup (the two doors merged), points per stat, categories and roto, a week's picks.
  **Built (2026-12-07, not pushed; story https://claude.ai/artifact/CNhhiJ1JHpiUzLtpBhE7A4, frames b5-* by `scripts/dev-test/story-create-sheet.js
  --only='^b5-' --out=.ui-atlas/stories/create-sports/after`, today's doors bb* in `.../create-sports/before`, mock beside build in
  `.../create-sports/pairs`):** Intent's page spec is [design-round/create-a-game-b5-spec.md](design-round/create-a-game-b5-spec.md); its
  structural calls were settled by the rules, not brought to the user. Both doors (a game's sheet, the league's Games tab) open the same
  sheet once, on the league's week, on This game with the matchup's row (TeamMarks from the coming days' games, ▾ the week's games still
  to come); the game's door is `StartDoor` (team.tsx, `[data-start-door]`) before kickoff, Make a game on the rest of it while it's on;
  the Games tab's line says Start a game. This game keeps Make a game's data (the live engine): its model moved to
  `sports/make-model.ts` (`useMakeModel`, used by make-game.tsx too) and its squares and setups are rebuilt on the shared parts in
  `gallery-bold/matchup.tsx` (`MatchupRow`, `ThisGameSquares`: Pick'em, Total points, Player over/under, a pool, Squares from the
  catalog, Your own; `MakeSetup`: the sentence with slots, the player with Change › to SportPick, the stat in place, the line stepping
  by the stat's grain, his last five by opponent, When as a segment, the box score settles it, the summary over Start; levels `make` and
  `makeplayer` in bold-sheet.tsx). Squares and Your own on a league's This game open on the matchup's home team's games (`screen:
  "own"`). His games come from ESPN's game log through `/api/sports/make?athlete=` (`last`), held games left out of the bars and the
  average; averages fall back to ESPN's season leaders where the app kept few finals (make.ts). A sport's own scoring in the setup
  (`gallery-bold/sport-parts.tsx`): `StatPoints` (Standard · Half PPR · PPR, each stat with − and +, "1 per 25", All N that score,
  Another stat added in view with Undo), `StatColumns` (a categories game's columns as chips), `LockRow` (Lineups lock or Picks lock),
  `WeekPicks` (the week's games, how picks score with Against the spread dashed: coming, picks lock; its own summary). This week holds a
  week's pick'em and confidence pool (menu.js `also`). Fixed on the way: a sport's draft no longer says "The most: 8" under 9 or "2602
  still in" (limitsFor, CtlRow); the span said once in a summary. Process: PFD evaluate and Impeccable critique once each as their own
  agents, one batch of fixes, one confirming look. Tests: create-menu.test.js's This week (76 pass). Left: BACKLOG 442.
- **B5b, How it plays without opening a game (the user, 2026-12-07: "end goal is the user doesn't have to click in (a committing
  action) to learn what the game is"):** before choosing, a sentence or two about the game and a few of its real controls rendered
  still: how it's set up (team size, lives, the line) and how a move is made (a lineup, a pick, an over/under), with the season's real
  cast and made-up numbers, marked as an example. Not a preview (the user: "this is different from a game preview"): nothing plays
  forward, no preview service, nothing saved. The words come from the game's spec, never typed per game. **Two depths in one popup**
  (the user, 2026-12-07): a glance that's understood from what's drawn with almost no reading, and the whole of it for someone who
  wants to read it through. The user's ideas here are a direction, not the spec ("you might have a better idea that's more
  informative"): the round may propose its own. To mock several ways first, its own design round (Intent, PFD,
  Impeccable, a story), then pause: a small mark on the tile with a larger tap area than it shows; the first tap explaining in place
  and the second setting it up; a press and hold that peeks; a switch that turns every tile into its moving example. B6 then shoots
  each game's explainer too.
  **Designed (2026-12-08, the design round, waiting on the user's calls; story https://claude.ai/artifact/DMkKooqcspY6dQyPu9K9jc):**
  Intent's page spec [design-round/create-a-game-b5b-spec.md](design-round/create-a-game-b5b-spec.md) (with PFD's first-view
  requirements R1 to R5); `scripts/dev-test/explain-words.js` works out every game's glance (four beats from its spec's parts: Once,
  Before, During, To win) and its read (the engine's rules by when) and "Like X, plus Y" from the engine's short title: 50 of 50 show
  games and 11 of 11 NFL. The explainer reads the page you're on (the user, 2026-12-08). The mock is
  `.impeccable/mocks/create-a-game-explain/` (local; build.js reuses the create-a-game mock's CSS). Recommended: way E (a tile's tap
  explains; a square keeps its tap, with a corner mark and press and hold), drawings still, the read straight under the glance, ‹ ›
  to browse. Engine work for the build: rulesOf tags each rule with its part; a draft's rules say "Most points wins".
  **Built (2026-12-08, not pushed; story https://claude.ai/artifact/NQSxKnTpznVmAxtyMHemX7; frames h1–h10 and hb1–hb3 by `scripts/dev-test/story-create-sheet.js --only='^h'
  --out=.ui-atlas/stories/create-explain/built`):** the engine tags each rule with when it happens (describe.js `ruleAt`, beside
  `rules`, through check() and a sport's gallery rows; a stock market's own lines tagged inside; a stage's rules keep their stage's
  parts) and a draft's points total says "Most points wins."; `start-gallery/explain.js` (glanceOf, readOf, likeOf; the dev script now
  runs it over every game, `--check`); `gallery-bold/how-it-plays.tsx` (HowItPlays on the shared Sheet, `low` at two thirds, its
  stepper and foot; the strip's drawings, real faces only in moves in alphabetical order); menu.tsx (HowMark and a held press on every
  square, Every kind of game's tiles explain, `howOf`, `kinOf`); matchup.tsx (This game's squares explained from `makeSpec` and
  `describeSpec`, Squares' Set it up naming the team's games). Tests: tests/create-explain.test.js (every game's glance and read, the
  tags, Like X, a sport's and a stage's). Left: BACKLOG 444.
- **B6, the checks:** (then BACKLOG 436, B1's stand-ins, revisited on the built screens) `create-coverage.js --check` with the built screens' ids in place of the mock's frames; the mock's walks as
  `walkthrough.js` scenarios on the app; then the screenshot story at 390 before it ships.
  **Every game, started and looked at (the user, 2026-12-07: "if not an automated test at least a scripted Claude test ... we test
  all possibilities with screenshots and verify the walkthrough plays as intended"):** a reusable script in `scripts/dev-test/` opens
  every show game (on Survivor 51 and a story show) and every sports game (NFL, then one daily sport) from the sheet or Every kind of
  game, shoots its setup, changes one control in each row, starts it on zt- rows, and shoots what follows: Made with Undo, the game
  page, its Games tab row and Tonight's row; the watch along makes each call kind through to its card. It writes a manifest of what
  each shot should show, worked out from the game's spec, never typed. A Claude reviewer then reads each game's shots against its
  manifest and gives each a verdict (as intended, wrong, or needs design), the walks included with their mis-taps and Back. Findings go
  to the backlog; one batch of fixes, one confirming run. Playing a game over a season stays with the bench and the gameplay matrix.

## Open

- **B2's choices (BACKLOG 437):** all three settled as the mock draws them (decisions 31 to 33).
- **B3's choices (BACKLOG 438):** limits by the episodes left: **built** (decision 34); Ways to bet as built
  (decision 35; the engine work is BACKLOG 439).
- **B4's choices (BACKLOG 441):** all five settled as recommended (decisions 36 to 40; 36 built).
- **B5's choices (BACKLOG 442):** all five settled as recommended (decisions 41 to 45; 42 built, 45 logged as BACKLOG 443).

- **What the sheet can't make (PLAN-e2e-games.md E1, 2026-12-08): BACKLOG 445.** 44 of the engine's playable ideas need a control the
  sheet doesn't draw, grouped by screen (a question's What's counted and Asked first); each idea's tracker row names its gap.

- **After B6, revisit B1's stand-ins (the user, 2026-12-07): BACKLOG 436** (Your own's screen, the step lines after the sheet, a
  sport's matchup door, Make it with our AI on), and BACKLOG 435.
- The caption under a picture and the summary over Start can say the same thing: the copy pass keeps one.
- Together's hearts sit a little wide; two drawn controls not drawn yet (a question's name slots, its window).
- A call that opens late (BACKLOG 326) needs its Opens row drawn.
- The nano-banana connector starts without its key, and the Gemini project has no image quota (docs/VISUAL-ASSETS.md; BACKLOG 429).
