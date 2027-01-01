# The Episodes tab: the build

> **Status (December 31, 2026):** live since release 3, December 22.

The user, 2026-12-21: "The most important thing is ease of viewing data and corrections (add, remove, modify, maybe even an ask for a second
opinion to change something)." The design is settled: the Episodes round's combined one ([design-round/episodes-round2.md](design-round/episodes-round2.md),
section 8; the lab `src/new/dev/episodes-lab`, `?d=remix`, in git until 2026-12-23; its frames in C:\Users\conor\rfl-nba\.ui-atlas\episodes2\shots). This plan builds it
as a show's Episodes tab on branch `tonight-motion` (C:\Users\conor\rfl-reddit), part by part. It ships in the release after release 2 (the main session, 2026-12-22);
nothing here is released by these sessions.

**Decided before the build (the user, or the main session for them):**
- One episode at a time: who left, who won, your team, everyone's night, how they voted, Add.
- Anyone on the couch may suggest a fix. The bot checks it, never a vote. Whoever runs the season can overrule.
- Accurate history matters beyond this couch: another couch reads the same results.
- Castaways' season view (Stats, By episode) isn't this job (docs/design-round/every-stat.md). Its doors stay as they are.

## What "done" means

- A show's Episodes tab is the design, for a player, a watcher, someone behind, solo, and the desk's read-only look.
- Every function and fact below is in its home.
- A fix goes end to end, with the bot or with nobody but the couch, on the one results record and its history.
- A sport's Episodes tab is untouched (sports aren't shows to users).
- Survivor 51's Episode 8 is put right on a copy of production, through the screen.

## The parts

0. This list and this plan.
1. The read and the page.
2. The fix, end to end.
3. Told: the bell and Tonight.
4. Motion. And an episode still to air gets a page (the main session, 2026-12-22: "an empty page isn't either"): who's still in, in faces by tribe
   or group, yours marked as the cards mark them, with its air time and what's known of it. No moves: those stay on Tonight.
5. The acceptance test on a copy of production.
6. The one check, one batch, the story.

## Part 0: what Episodes has today, and where it lives after

Written 2026-12-21 from the code at b291dd80. "The page" is an episode on the new tab; "the foot" its last group of rows. **→** its home.

### The tab's list (episodes.tsx Episodes)

- The next episode's row: when it airs or "On air now", who's set for it ("3 of 4 lineups set") **→ the page of the next episode** (its box
  on the strip): when, and who's set.
- An episode whose results are in but hidden (early or final, when final, "after Ep 9"), asking first (WatchedSheet, the own-pace ask) **→
  that episode's page**: "Results are in", Reveal, the same ask. Nothing of it is in the read.
- Aired, waiting for results, Get them (openEpisodeAsk) **→ that episode's page**, the same words and button.
- A show nobody plays: aired and seen (its title, write-up, GIFs, replay the reveal), aired and not seen **→ that episode's page**: seen,
  the write-up leads where there are no results; not seen, "Not seen yet" and the way to say you have.
- Seen: who's out in faces, your line in your game, "full scores to come", its GIFs **→ the page**: who left, your team, "Early results"
  under the title, the GIFs in the foot.
- "5 still in", "+ 3 still to air", "Drops Fri", "All 8 out · Netflix" **→ the strip** (a box an episode to the season's end) and Tonight's
  answer.
- Who's up to each episode, "You're here", who hasn't started, who isn't shown **→ Tonight's strip and Who's seen what** (the design's
  call: here the strip has one job).
- The compact progress line (your mark, what's next, Reveal) **→ the strip's ring and outlines**; your mark changes from Tonight's answer,
  Games and Castaways as today, and from an unseen episode's page here.
- The moves strip under the bar **→ Tonight and Games**, and the count on Tonight's tab: nothing here is due.
- Waiver weeks between episodes (what everyone got, or one still open) **→ the foot of the episode they followed**.
- Fill in what happened (RecapsCard), Catching up on all 8 (EpisodesComing) **→ the page**, first where the episode has nothing in it, else
  after its content.
- Read-only from the desk: the reveal plate, "Scored in Couch Cup" / "Before Couch Cup started" **→ the hidden episode's page; a line under
  the title**. No Fix, no Add.
- The Getting ready chip and line **→ the header**, as on Tonight.

### An episode's page (EpisodeBody)

- Who left: the photo, the tag, how, "finished 12th", a door to the castaway **→ who left**, at the top; the place on the person's night; the door
  "Kristin's season".
- "Nobody went home this episode" **→ a quiet line in who left's place**, where the results say so.
- "Early results: who went home is in", when they're final **→ under the title**.
- Something wrong? Fix who went home (a runner's link to Games you run) **→ Fix**, for anyone; Games you run keeps its own page.
- What happened: the write-up, or No recap yet and Get it; Look it up again (a runner's) **→ the foot's "What happened"** and "Check the
  whole episode again".
- Who won what, a tribe in its colour, a person a door **→ who won**, in lower thirds.
- How was it? your GIF and the couch's; Discuss Ep 8 **→ the foot**.
- Your games: each one's line for the night and its door; the best scorers of your lineup game **→ the foot's "Your games that night"**, a line a
  game; the scorers are everyone's cards, highest first.
- How your calls went, your Prediction Sheets, bingo's night **→ with "Your games that night"**.
- A moment the couch added that's being looked for (CouchMomentsCard), a change in the show's rules (ShowChangeCard), the couch's calls on
  it (CallsAfter) **→ the foot**, only when there's something in them.
- Corrections to this episode, each with your points and any house ruling **→ the foot's "Changes to this episode"**, with the fixes.
- Replay the reveal **→ the foot**.
- Something wrong in this episode? (who, which result, why, a note, a link) **→ Fix, and any moment's own sheet** (part 2). The note and the link
  stay, on "It isn't here" and Add.
- Back to the tab you came from, by its name **→ the header's Back**.

### Other ways into it

- `?page=epN` (Tonight's "Ep 8 in full", a chapter's head, the chat's divider, saved addresses, old bell rows) **→ the same address**, opening the tab
  on that episode.
- `/episodes` alone (pushes: bingo, results changed, a flag answered, ready) **→ the tab on your last episode**; part 3 gives the ones with an
  episode its address.
- `?get=N` (ChatGPT's way back) **→ unchanged**: its host is on every tab.
- The night over a castaway's sheet (game-sheets.tsx NightLevel) **→ today's body in the sheet**, its Something wrong? the new fix (part 2).

### Correcting a result, elsewhere

- A castaway's story's "…", Something's wrong, and `?flag=N&who=` (a runner's "When did Drew go home?") **→ the new fix, opened on that
  person** (part 2). The strip of "1 source" and "Disputed" on a story stays.
- Games you run › Results: Show me, by paste, One tap, by hand, It's right / Not right, who fills in, corrections, house rulings, the couch's
  flags **→ unchanged**. A house ruling is what "Change it only in Lineup League" writes, so both show the same one. The flags list shows
  fixes too (part 2).
- Recent changes and its Undo **→ unchanged**; a fix leaves its line there.
- The desk: the episode page, its queue, Correct it, Take it out, Check the results (missed and wrong, by person, Tell players), the fact page,
  the Inbox **→ unchanged**. A fix is a line in the episode's History there, with Undo, and an open one is in the Inbox (part 2).
- Score it, live: a couch's draft, never the results **→ unchanged**.

## Part 1, as built (2026-12-21, branch tonight-motion)

- **The reads.** `src/lib/server/episode-record.ts`:
  - `GET /api/seasons/[id]/record?couch=` (`resultsRecord`): every accepted result up to your mark, with its pages or who entered it, and your
    game's nights (each moment's points, who counted for you, the total as the game itself counts it). The game is the one the season's
    stats choose: your first that scores by moments. A result only your game has, or leaves out by a house ruling, is marked (`only`, `outIn`).
  - `GET .../record/[episode]` (`episodeShapes`): Score it's shapes for an episode you've seen, by the season's rulebook, or its format's
    where it has none (score-it.ts `shapesOf`).
- **The page** is `src/new/show/record/`: `moments.ts` (results into moments and parts, points; pure), `pieces.tsx` (the plate, the lower
  third, the face card, the vote board), `header.tsx`, `pick.ts` (which episode), `page.tsx`, `sheets.tsx` (a person's night, a moment),
  `foot.tsx`. show-space.tsx draws them for a show; a sport keeps the bar and `episodes.tsx`. The lab stays as it was until the every-stat
  lane has merged (it builds in the same folder).
- **The main session's notes:** (1) what leaving cost is beside the red word on the picture, and the row under it is gone; the word is whole
  there ("Lost fire-making"), so a row never repeats it. (2) The strip is Tonight's `SeasonStrip`, `slim`. (3) `called` everywhere. (4) A
  watcher has no points. (5) waits on part 2.
- **Decided on the way:**
  - The address is still `?page=epN`. A tap on the strip isn't in the address or in Back's way; the tab keeps the episode you were on until
    your mark moves.
  - An episode you haven't seen has a page: what may be said of it and the one thing to do (Reveal, Get them, I've watched it, Watch along, when
    it airs), its number and day only, never its title.
  - "No winner recorded" isn't said over early results, nor "Nobody left" on a show where nobody ever has.
  - Your captain's card says "Counted for you ×2" under its lines, so they still add up. A finalist's or the winner's points are a line.
  - The foot holds what today's page had under the news, a row each, with its details in a sheet.
  - "Kristin's season" opens their story sheet over the page, as a face on today's page did.
- **Until part 2:** today's "Something wrong in this episode?" stands at the foot, a gap says so without an Add, and there's no Fix button.
- **Checks:** tests/episode-moments.test.js; `check-episodes-tab.js` (new: nothing past the mark, every home, the sums; alex, casey, sam);
  check-desk-readonly.js (its Episodes steps brought up to date). Frames: `episodes-lab-shots.js --sets=tab --out=.ui-atlas/episodes-tab`
  (complete, after, premiere, The Traitors, Below Deck, 667, 30 episodes, long names, solo, no count, a slow server); set beside the round's
  they match but for the changes above. Impeccable harden ran once on what the round hadn't drawn.
- **Not run:** the long checks (nothing scored is touched).
- **Left:** scripts/dev-test's other checks that walk a show's old list or page fail on their markup until they're brought up to date. By
  selector, `data-ep`, `data-ep-hidden`, `data-ep-aired`, `data-episode-page`, `data-ep-who`, `data-ep-happened`, `data-ep-scorers`:
  capture-show-overview, check-explorer-proof, check-new-show, check-drill-doors, check-fidelity-study, check-gif-reactions,
  check-new-episode-games, check-new-settling, check-final-results, check-new-community, check-new-ours, check-new-reveal,
  check-new-streaming, check-new-watching, check-reveal-asks, check-show-words, check-show-back, check-tonight-up-next, check-waiver-weeks,
  check-where-everyone, season-forward, shadow-leagues, walkthrough. Part 6 does them (season-forward first: it's a long check), together
  with the ones part 2 changes (`data-something-wrong`, `data-dispute`).

## With the every-stat lane (C:\Users\conor\rfl-nba, branch episodes-round; agreed 2026-12-21)

- It copies `record/moments.ts` and `episode-record.ts` whole and reads every moment's name and part through them. Ours win in the merge.
- Its doors (its own routes.ts entries, `paths.stat` and `paths.person`): a stat, `/show/<id>/cast/stats/<moment type>`, on someone
  `?who=<full name>&ep=8&by=episode`; a person, `/show/<id>/cast/people/<full name>`. Once merged: a moment's sheet gets "Everyone, all season", and
  "Kristin's season" opens the person's page.
- Its doors into ours: `?page=ep8`, and `?page=ep8&add=1` opens Add (part 2).
- Its secretEvents fix (def947cc: "Completed a murder task" told on people still in The Traitors) reaches the record by merge.

## Part 2's rules (settled before it's built)

**What a fix is.** What comes out and what goes in, each a person and a moment (or a way out), on one episode; who sent it and from which couch.
It has one state: being checked, fixed, no change, taken back. It's a row of its own (`result_fixes`), and it never holds a score.

**What a fix writes.** The season's own results (`season_decisions`), the way the desk's Check the results does (`fixResults`): what goes in is
filed as an answer and decided, what comes out is decided out, then one season sync. So every game follows by the one path there is, each game's Recent changes has its
line (what changed, everyone's points), and Undo puts back exactly what was there. There is no second way to write a score.

**A fix changes what it says and nothing else** (added 2026-12-22, after a second fix on The Traitors 3 sent the rest of its episode out of every game). Writing one, or undoing it, settles only the
results it touches. What it leaves behind, its answer and its locks, never counts as the episode having had its results by its final time, as something new for the bot's tie-break, or as the full
results being in: an episode with only who went home stays early. (The desk's Check the results is a look at the whole episode, so what that puts in is its results.) `check-result-fixes.js
--only=alone,early` counts every row, every total and every game's state.

**Who settles it.**
1. **The bot,** asked only about that moment: each thing coming out and going in is a yes-or-no question, with the pages it read. What it agrees
   with goes in for everyone; what it doesn't stays, and says why. "Couldn't tell" changes nothing and says so.
2. **ChatGPT yourself** (PLAN-diy.md's link home), for anyone on the couch, when the bot is away or there isn't one. It asks the same questions
   and counts the same.
3. **By hand, whoever runs the season:** a site admin, for everyone; whoever runs a game, for everyone while theirs is the only couch playing the
   season, else for their own couch's games at once (the house ruling there is today), and as one couch's word on the record until a second couch or
   the bot agrees (PLAN-monetization.md's guard). They can also overrule what the bot said, either way.

**The outcome before sending** is `tryResults`: settled on the real tables and rolled back, in every game of yours, who went home included.

**Two fixes on one moment:** the second joins the first while it's being checked ("Riley asked about this too"); after, it's a new one.

**What part 2 builds on:** `fixResults` and `restoreFix` (results-check.ts) are the write and its Undo: lift their core out so the desk and a fix share
it, with who decided left empty for the bot. `keepOldResult` (rulings.ts) keeps an old result in a couch's games; "only in Lineup League"
needs it for a result nobody corrected yet, and for one the season doesn't have (a `season_decisions` row that's removed, kept by the ruling).
A result only a game has (`own:` in the record) is taken out by `ownResults`/`removeOwn`. The bot is asked with `askBot` after the answer is
sent, a stale one again by the cron route (`cron/bot-research`). ChatGPT's link home is ai-asks.ts with a book of yes-or-no questions
(answer-codes.js `makeBook`, the claims as `episodeFields`), landing in `/r`. Migration **0492** (0490 is in, 0491 is midgame-v1's).

## Part 2, as built (2026-12-22, branch tonight-motion)

**The server**
- **The record:** migration 0492: `result_fixes` (what comes out, what goes in, the state, why, the pages, what was written, what it moved, its
  line in History), `result_fix_people` (who said it, and whether by hand) and `result_opinions`. None holds a score.
- **The write** is `fix-write.ts`, lifted out of the desk's `fixResults` and shared by both, in one transaction (the desk's was several). A way
  out or a new tribe changed for the same person changes its own row. "Nobody went home" comes out with whoever did.
- **The rules** are `src/lib/game/result-fix.ts` (pure): each thing a fix says is one yes-or-no question (a tribe's win once); what an answer
  settles; whose hand settles it; what's written. When a fix says someone else went home, both halves must be right or neither moves.
- **The flow** is `result-fixes.ts` behind `/api/seasons/[id]/fixes`: try, send, here, back, overrule, link, ask, answer. The bot is asked once
  the answer has gone; its clock tries again (three goes, ten minutes apart). An answer with no page behind it counts as "couldn't tell".
- **ChatGPT yourself:** `answer-codes.js makeClaims`, an ask of kind `fix`, home through `/r` to the episode's page.
- **Only in one game:** `fix-here.ts`, a house ruling, for a result the season doesn't have too. Its Undo is in Recent changes (`rulings`).
- **Who settles by hand** is the rule above, confirmed by the main session (2026-12-22). A test couch never counts as a couch.
- **The desk:** a line in the episode's History with its Undo; a fix nobody could check is in the Inbox; "our bot decided" where it did. The
  couch's flags list in Games you run shows its fixes.

**The screens** (`src/new/show/record/`): `fixing.tsx` (Fix, the lower third, the tags), `moment-sheet.tsx`, `add-sheet.tsx`, `fixes.ts` (pure:
twins, linked, the words). They match the round's frames p2 to p9 and f-*.
- **Decided on the way:**
  - The lower third also says "No change" to whoever asked, and "Riley asks" when a second opinion is asked of you here.
  - Our bot away is "Not checked yet", with Ask ChatGPT; whoever runs the season has "Fix it now, without a check" under the yellow button.
  - A settled fix's tag stays two days; its lower third until OK, on that device. After that it's in "Changes to this episode".
  - A second fix that says something different about the same moment is a fix of its own. One that says the same joins the first.
  - "What was it?" lists the show's ways out for someone who left, and its tribes for a move.
  - "It isn't here", and words no game scores, go to whoever runs the site as a note with a link (today's flag, kept).
  - A result put in and taken out again says nothing in an episode's changes.
- **Its doors:** `?page=ep8&add=1` opens Add; `?page=ep8&who=<name>` opens that person's night. `?flag=N&who=` goes there. Today's Something
  wrong? is a sport's only.
- **Checks:** tests/result-fix.test.js and five more cases in tests/episode-moments.test.js; `check-result-fixes.js` (the routes, every total as
  it was after), `check-episodes-fix.js` (tapped through at 390, `--shots`), `check-episodes-tab.js` still passes. The world's games now hold
  their results as the season gave them, so taking one out moves them.
- **Not run:** the long checks. The sync and the settling are untouched; the desk's fix was checked through its own route and Undo.
- **Left for part 3 (told):** nobody is told of a fix but on the page. Today's "results changed" notice still goes out after an episode's final
  results, and someone asked for a second opinion only finds out on the episode's page.
- **Left for part 4 (motion):** the number changes and the tag turns at once, with no roll.
- **Left for part 6:** scripts/dev-test's old checks that open `data-something-wrong` or `data-dispute` on a show: check-new-community,
  check-new-settling, check-new-notify, check-never-left.

## Part 3, as built: told (2026-12-22, branch tonight-motion)

- **Who hears of a settled fix** (`fix-words.ts` `toldOf`, pure): whoever sent it, whoever had flagged the same result, and anyone whose points or place
  it moved. Never whoever settled it by hand, nor someone behind that episode, nor someone still catching up in the game.
- **What they hear** (`fixNotice`): "Ep 8: you were right", "partly fixed", "no change" and why, "couldn't tell"; to anyone else, "Ep 8 was fixed".
  Then what changed, their points and their place.
- **Once.** A fix is one row in the bell (`fix:<id>`): overruled or undone later, the same row says how it stands now. The season sync is quiet for
  it, so "results changed" never says it too, and a flag it answered isn't told apart. By hand it waits ten seconds, as the desk's does: put
  straight back, nobody hears.
- **A second opinion** is a notice of its own (type `opinion`): the question leads the bell until it's answered, then whoever asked hears. Both open the
  moment (`?page=ep8&asked=<id>`). It follows the Polls switch.
- **Episode addresses:** bingo, results changed (the latest episode of them), a flag answered and "couldn't find its results" open `?page=epN`. "It's
  ready" stays on the tab alone, on purpose: it's about every episode, and the tab opens on their last one.
- **Tonight's line** (`tonight/fixed-line.tsx`, from `fixNews` on the episodes read): "Episode 8 was fixed · You −1 in Best Ball Bash", for a week, until
  you've opened that episode on this phone. One line however many fixes; the newest episode's.
- **A fault of part 2 found here:** places were worked out from total points, so a game of matchups said one that wasn't its table's. Both the outcome
  before sending and what a fix moved now rank as the game does (`rankKey`).
- **Checks:** tests/fix-words.test.js; `check-result-fixes.js --only=told`; `check-episodes-fix.js --only=told`.

## Part 4, as built: motion, and an episode still to air (2026-12-22, branch tonight-motion)

- **A fix lands** (`landing.ts` `useLanding`; the pure half in `fixes.ts`): the record is read first and the word waits for it. Filmed on the real tab:
  the wrong line lifts out (to 285 ms) and the ones under it close up; the number rolls (260 to 740); green wipes across and the word says Fixed (600
  to 880). A total that moves rolls with it. Someone else's name or face on a result rises into the old one's place.
  - Until its word turns, a fix that was being checked still says so. One by hand says nothing till then: its sheet closes first, so what it changed
    is seen moving. A record that never comes back lets the word go after 8 seconds.
  - The faces keep their order while a fix lands (`heldOrder`): a card never jumps as its number rolls. It re-sorts the next time the page opens.
- **An episode arrives** (`useArrival`): your last episode, the first time you open it on this phone, once with its early results and once whole. The
  faces come in colour, drain to grey, and the red word snaps in; the lower thirds slide in; the cards rise as they're reached. Never on a return, an
  older episode, the desk's look, or under a sheet or the Tune in.
- **Less motion:** a short fade, and the end state. The word turns with the number.
- **An episode still to air** (`still-in.tsx`): when it airs, how long until then, "The finale" where it is, who's set; then everyone still in, by
  tribe, yours first with the white top and "4 yours in Lineup League". The same faces stand under Reveal for the one right after yours. A face opens
  their season. No moves.
  - **Its title isn't there.** The main session's note asked for it, but the app never sends a title before you've seen the episode (`titledFor`: a
    listing's title can give one away). Kept, and asked.
- **Checks:** two more cases in tests/episode-moments.test.js; `check-episodes-tab.js` (who's still in, theirs marked, nothing of the episode leaves the
  server; it arrives once); `episodes-lab-film.js --sets=tab [--only=arrive,land,hand] [--reduce]` films the real tab and prints when each beat came.
- **Not run:** the long checks (part 6, at the end of the whole job). Nothing scored is touched.

## Part 5, as built: the acceptance test (2026-12-22, branch tonight-motion)

Survivor 51's Episode 8, put right through the real screen on a throwaway copy of production (the backup of 2026-12-20, restored with every migration
of this branch; pushes, AI keys, the bot and outside services blank; dropped after). **It all passes** (`scripts/dev-test/fix-proof.js`, which refuses
any database but a `restore_fix_*` on this machine, and prints game ids, seats and points only).

- **Before:** all 78 games on the copy scored and written down, places too, with all 2,387 results.
- **The fix,** tapped at 390 as whoever runs the season: Kristin's "Played an idol or advantage" was a Shot in the Dark, which she already has, so it only comes
  off. Cristian, down for the same two, was offered and left alone.
- **What moved:** one seat in the lineup game (d64a8b5d), −2, same place. Nothing in the other 77 games. The same as each game's own state scored with
  that one result gone, and the same as the sheet said before it was sent.
- **Written down:** a line in each of the season's three games' Recent changes, with everyone's points; one in the desk's History, with Undo.
- **Told:** by hand, by the one person it moved: nobody (0 rows). Sent by a player and settled by whoever runs it: one row, "you were right", and the
  same row says so when it's undone.
- **Undo,** tapped in the desk's History: every total, place, result and house ruling in all 78 games is exactly what it was.

**Left for the user, and nothing done about them** (tried and rolled back on the copy; no place changes in any):

| Cristian, Episode 8 | the lineup game | the other games |
|---|---|---|
| "Played an idol or advantage" off | one seat −2 | nothing |
| "Cancelled votes" off | the same seat −6 | nothing |
| both off | the same seat −8 | nothing |

Thien An's Episode 11 vote ("Received votes at Tribal Council and survived") needs no decision: production has it, and all three games count it. It was only missing from the
stats lane's local copy.

**On production, once the release with the Episodes tab is live** (release 2 goes out without it; nothing is changed there before) (the user, or whoever is signed in as the site's admin; under a minute):
1. Survivor 51, Episodes, box 8 on the strip.
2. Under Your team, tap Kristin's card, then "Played an idol or advantage".
3. "It was something else", then "Played a Shot in the Dark".
4. The sheet says "Kristin −1 −3" and "Take this off Kristin?". Leave "Cristian too?" alone.
5. Tap "Fix it now, without a check". (The yellow button has our bot check it first, and does the same if it agrees.)
6. The page says Fixed. To take it back: "Changes to this episode" at the foot, "Put it back"; or Undo in the desk's History.

## Part 6, as built: the check, its batch, the old checks (2026-12-22, branch tonight-motion)

- **The story:** https://claude.ai/artifact/A16RfReGZdGDfhv1KpGhKe (private). It waits for the user.
- **The one check** and what it changed: [design-round/episodes-tab-check.md](design-round/episodes-tab-check.md). 26 of 40, no blocking problem, one batch.
  The production copy was looked at again after it (Episodes 8, 11 and 13), and the acceptance test run again over the changed screens: it all passes.
- **Decided on the way:**
  - A part's result is winning the part itself. Two people winning one thing on a finale are two rows with no order; any other night they share one.
  - A card's lines always come to its number, "For leaving" and "4 more" included. A card with a fix on it shows every line.
  - What's "usual" on a show is judged as of that episode, so everyone who has seen it sees the same page.
  - What one save changed is one entry in "Changes to this episode": how many, by whom, when, and its total.
  - `useFixing().openAdd(words, type)`: a gap's Add knows what's missing and asks only who.
- **`moments.ts` changed** (the stats lane has a copy as of 862e2704; ours wins): `eventOf`'s outcome and label ("Got no votes"), `usual` in `partsOf`, `chipOf`,
  `wonWord` new. `FixesRead` has `scoring`: your games that score by moments.
- **The long checks weren't run here** (the main session, 2026-12-22): they run once on the merge of this branch, episodes-round and release 2.1. season-forward.js
  and shadow-leagues.js already wait for the new page.

- **A cold read** of the finished screens, by a reader with no context: who left, who won, their team, being checked and Fixed were clear at once. Its wrong guesses were
  words, and are fixed: "Is this right for Kristin?" answers "It's right / It's wrong" (a "Yes" could mean either), "nobody has picked yet", "nobody had Kristin", and what
  Fix it in your games now does. Left: a place can move while your points go the other way (someone else moved further), and nothing says so.

### The old dev checks

Every one now waits for the new tab, and each one's Episodes part passes (run one at a time on a real-time server, 2026-12-22):
- **Whole:** check-new-community (92), check-new-settling (104), check-new-notify (185, with `opinion`; needs push keys), check-never-left (14), check-gif-reactions (79),
  check-new-ours (95), check-final-results (23), check-reveal-asks (60), check-show-words (34), check-show-back (18), check-waiver-weeks (20).
- **Their Episodes part passes; they still fail or stop on older redesigns of Tonight, Games, the hub or the game page** (not this job's: BACKLOG 665): check-new-show (46, 4 fail),
  check-new-streaming (52, stops), check-new-watching (72, stops), check-new-episode-games (118, 17 fail), check-tonight-up-next (16, stops), check-where-everyone (15, stops),
  check-drill-doors (32, 6 fail).
- **One real fault, left failing on purpose:** check-new-reveal (49, 1 fail), the reveal of early results reading as final. Fixed in release 3 (reveal-slides.tsx).
- **Brought up to date, not run:** season-forward, shadow-leagues, walkthrough, capture-show-overview, check-explorer-proof, check-fidelity-study, corrections.js (used by three above),
  shoot-finale-exits, story-writeup, story-tonight-first-view, story-numbers, redesign-map-walk.
- **They found two faults here, fixed:** Add couldn't record a finale's ways out ("Lost fire-making" was "No game scores that"), and that answer was a dead end. It reads every way
  out by its own words now, and "Pick from a list" has everything the show counts, ways out included.

## The swipe, as built (2026-12-23, branch episodes-swipe)

The user, 2026-12-22: "The Episodes tab, swiping left and right should navigate between episodes."

**Shape:** an episode is a photo in a roll. Its page, its title and the strip's lit box go together, under the thumb; the show's art holds still. 16 px of ground stands
between two nights, or their pictures and rows read as one. The next one is whole when it comes in, and nothing is drawn, asked for or laid out under a thumb.

- **What it does** (`ui/swipe-pages.tsx`, for pages as long as the screen scrolls; what a thumb means is `ui/page-turn.ts`, which SwipePager uses too):
  - A sideways swipe on the page or its title turns it. Let go, it goes where it was heading: far, or fast. The first and the last give a little and come back.
  - Which way a thumb is going is decided once, at the start. The strip, anything that scrolls sideways, a box being typed in, a sheet over the page and the 24 px at
    each side of the screen (the phone's own Back) keep their own.
  - It lands at the top of the new one, its title and picture in view. Swiped back to, the one you've just left is where you left it. From near the top the header stays
    while its title changes; from far down, the new one's header comes in with it.
  - Back is untouched: which episode is on was never in the history (`pick.ts`).
  - **At the foot of every episode, the ones either side by name** ("Episode 7", "Episode 9", 56 px): the way on for someone who'd never think to swipe, and what says
    there's more. A box on the strip beside the lit one slides too; one further off changes at once, as it did. On a computer the arrow keys, an episode a press.
  - One you haven't seen is a page like any other, by its number, and nothing is asked about it.
  - Less motion: nothing's drawn beside, and a swipe changes the page with a short fade. Whoever hears the page hears the new episode, and a focus that was in the page
    that left goes to the new title.
- **Fix stays on** from one episode to the next (it used to end with the episode), and goes with the tab. Add closes: it was opened on that episode. A fix being checked
  lands on its own episode, whichever you're on.
- **Never more than three drawn, a bit at a time, while the phone is quiet** (`record/beside.tsx`): the next one's first screen, the rest of it, then the one behind. A
  finger coming down calls off a drawing under way. A page keeps what it was drawn as when it comes on screen or leaves it.
- **What's asked for:** one episode's shapes once the tab is quiet (the one before your last; reading an older one, the one after). Once you've swiped, two at a time
  the way you're going, whenever fewer than two are in hand. A page you swipe to asks for its foot's four reads when you're on your way down there, or have stayed 2.5 s.

**What it costs the live server** (`episode-swipes.js --only=server`: Survivor 51, a player, a phone that has kept nothing; a trip 16 ms, processor x 3.2):

| | Before (a tap on the strip each time) | Now |
|---|---|---|
| Opening the tab | 8 calls | the same 8, and one episode's shapes: 8 queries, 3 trips in a row, 0.1 s |
| Five episodes back, one after another | 25 calls, 290 queries, about 135 in a row, 3.9 s | **3 calls, 36 queries, 9 in a row, 0.4 s** |
| Then staying on the last of them | (in the 25) | its foot: 4 calls, 54 queries, about 26 in a row, 0.8 s |

**What it costs the phone** (`--only=phone`: a processor 4 times slower, a real finger, the longest it's held in one go, the median and the worst of 8 turns):

| | By its own processor time | By the clock, on a busy PC |
|---|---|---|
| While a finger drags | **18 ms, 21** | 34, 46 |
| From letting go to being there (the slide itself is the browser's) | 56, 66 | 74, 86 |
| Drawing the next ones, in the quiet after | 36, 50 | 154, 172 |

A tap on the strip held the phone 440 to 610 ms by the clock, drawing the episode. What made the difference, each measured: a class, a variable or `inert` on a page's own
element works out all of its 575 elements' styles again, and so does putting a page in beside another (so: transforms only, and five places that are always there); a header
that grows a frame at a time is 30 to 47 ms each (so it lands at its new height, and the art eases after it).

- **Looked at** at 390 by 844 on the final build: Survivor (two out in one night), The Traitors, Below Deck, a player, a watcher, someone a night behind, one still to air. Before
  the check's fixes: a season of 30, 667 high, 320, 430, before the premiere, one episode of one, the finale. At a computer's width it's the same column.
- **Its one check** found the title and the lit box standing still when a tap or a key turned the page (only a thumb moved them). Put right with it: a longer title can't show
  beside the column on a computer, a key's press right after a swipe isn't lost, and a held arrow key turns one page, not every one it could ask for.
- **Checks:** `check-episodes-tab.js` (`--only=swipe` for these alone), `check-episodes-fix.js --only=swiped`, `tests/episode-turns.test.js`. A check that isn't about the swipe
  has the page to itself (browser.js `beside`, the `gys_beside=off` cookie).
- **Left alone:** in the emulated phone a sideways swipe over an open sheet is the browser's own Back, which closes the sheet and what was being typed in it, with this or
  without. Whether a real Android does it away from the sides of the screen wasn't tried. [whoever next works on sheets]
- **Not looked at:** a real phone, a real screen reader, the desk's read-only look.
- **For the user:** nothing shows the swipe itself the first time (the guide's days peek in once on each phone; this doesn't).

## For the merge with episodes-round and release 2.1

**Changed under src/new outside the tab's own files** (`show/record/` is all its own; nav.tsx is untouched here):

| File | What for |
|---|---|
| screens/show-space.tsx | A show's Episodes draws `EpisodesHeader` and `ShowEpisodes`; a sport keeps the bar and `Episodes`. The show's Lab is read on Episodes too, the compact progress line and the moves strip aren't on it, and its fallback is the page's own `Held` |
| data.ts | The record, an episode's shapes, the fixes and their writes (`useResultsRecord`, `useEpisodeShapes`, `useResultFixes`, `useFixOutcome`, `resultFixes`, `useAfterFix`) |
| show/tonight/strip.tsx | `SeasonStrip` takes `slim`: the same boxes, small, for this tab |
| show/tonight/words.ts | A strip box's spoken label says "went home", never "Other" |
| show/tonight.tsx, show/tonight/fixed-line.tsx (new) | "Episode 8 was fixed", one quiet line |
| show/episodes.tsx | Still a sport's tab, and the night over a castaway's sheet: there "Something wrong?" is a door to the fix; `GameLine` is exported |
| show/cast.tsx | A story's "Something wrong" and `?flag=N&who=` open the fix on that person |
| show/something-wrong.tsx | `CorrectionPlate` and `CorrectionsPlate` for the foot's changes; "Something wrong?" itself is a sport's only |
| show/show-change.tsx | Its "New?" tag is quiet, not yellow |
| show/waivers.tsx, show/card-words.ts | "You can still swap a player"; an episode's row says "Replace Kilby in Couch Cup"; a money game's winner keeps the $ |
| backstage/community.tsx | The couch's flags list shows its fixes |
| hub/notes.tsx | A fix's icon and a second opinion's, in the bell |
| ui/show-bar.tsx | A show's Episodes tab has a list for its icon (a sport's keeps the calendar) |

**The doors between Castaways and Episodes. Joined in release 3** (2026-12-22, branch `release-3`), walked both ways by `check-episode-doors.js`:
- *Into Episodes* (`paths.episode`): a stat's night opens `?page=ep8`; its Add, `&add=1`; Something wrong on someone's story, `&who=<full name>`.
- *Out of Episodes:* "Kristin's season", and a face on an episode still to air, open `paths.person` (before anything's counted, who they are); a moment's sheet has "Everyone, all
  season" (`paths.stat`, on them, that night marked).
- *Back* is named by `every/pieces.tsx nameOf` on both ("Votes survived", "Devin", "Episodes"), and says Home with nothing behind it. A link is followed once: Back to the page finds it as
  it was left (the episode turned to, no sheet up), and the same link opened again is a fresh one (`pick.ts`, by the history's own entry).

## Running it

The round's world and clock carry over: `node scripts/dev-test/episodes-lab-world.js up --stage=complete|after|traitors|below-deck|premiere`, the server on
its clock (tonight-lab-world.js's header, port 3031), `scripts/dev-test/episodes-tab-shots.js` for the real tab's frames beside the lab's. zt people
only; the frames show real show pictures, so they stay in .ui-atlas.
