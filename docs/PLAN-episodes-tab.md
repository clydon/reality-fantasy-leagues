# The Episodes tab: the build

The user, 2026-12-21: "The most important thing is ease of viewing data and corrections (add, remove, modify, maybe even an ask for a second
opinion to change something)." The design is settled: the Episodes round's combined one ([design-round/episodes-round2.md](design-round/episodes-round2.md),
section 8; the lab `src/new/dev/episodes-lab`, `?d=remix`; its frames in C:\Users\conor\rfl-nba\.ui-atlas\episodes2\shots). This plan builds it
as a show's Episodes tab on branch `tonight-motion` (C:\Users\conor\rfl-reddit), part by part. It ships in release 2 with Tonight A 2.0;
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
4. Motion.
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
- Who's up to each episode, "You're here", who hasn't started, who isn't shown **→ Tonight's strip and Where everyone is** (the design's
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

## Part 2's rules (settled before it's built)

**What a fix is.** What comes out and what goes in, each a person and a moment (or a way out), on one episode; who sent it and from which couch.
It has one state: being checked, fixed, no change, taken back. It's a row of its own (`result_fixes`), and it never holds a score.

**What a fix writes.** The season's own results (`season_decisions`), the way the desk's Check the results does (`fixResults`): what goes in is
filed as an answer and decided, what comes out is decided out, then one season sync. So every game follows by the one path there is, each game's Recent changes has its
line (what changed, everyone's points), and Undo puts back exactly what was there. There is no second way to write a score.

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

## Running it

The round's world and clock carry over: `node scripts/dev-test/episodes-lab-world.js up --stage=complete|after|traitors|below-deck|premiere`, the server on
its clock (tonight-lab-world.js's header, port 3031), `scripts/dev-test/episodes-tab-shots.js` for the real tab's frames beside the lab's. zt people
only; the frames show real show pictures, so they stay in .ui-atlas.
