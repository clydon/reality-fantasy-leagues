# Landing on a game (show games, the game page)

> **Status (2026-12-01): Superseded by [game-page-league.md](game-page-league.md)** (the user: stay with familiar fantasy navigation). The answer to question 3a after the user turned down the tabs
> combo. They worried tabs bury important information, like pills better, and asked what someone needs on landing. It replaces
> round 2's long page and the tabs. Story: https://claude.ai/artifact/X8QCAzQjnfSh6MQER3KhMs. Mock: `.impeccable/mocks/glance`
> (`page-<game>`; the older ones kept as `page-long-<game>` and `page-tabs-<game>`). Nothing built. BACKLOG 318.

## Who lands, and what they need first

| They come from | When | First they need |
|---|---|---|
| A reminder, a friend's nudge | Before the lock | The move, its lock, one tap to make it |
| Tonight, after an episode | Results in | How the night went for them, and who had it |
| The Games tab | Any time | Where they stand, the gap to the one ahead |
| A friend's message | After results | Everyone's plays |
| Watch along | Airing | "Locked", and when results come |
| Watching behind | Own pace | Nothing spoiled, their own next move |
| Watching, not playing | Any time | Who's winning, how to join |
| Anyone, now and then | Any time | What a moment is worth |

Three needs recur in every row, so they make up the first screen:

- **the moment**, which changes with the week;
- **the field**, which every visit wants;
- **the scoring**, which has to be findable.

## Perception-First Design, Mode 2 (the first screen)

- **R1 (perception):** the field is drawn on one scale with you marked by one feature, and the moment's item carries the screen's only
  accent. Both are seen without reading or tapping.
  *Citations:* Cleveland & McGill (1984); Treisman & Gelade (1980).
- **R2 (attention):** one fixed slot near the top holds the moment, its content following the state, never its position. The field
  comes next. Nothing someone came for sits behind an unselected control, and reference comes last.
  *Citations:* Mack & Rock (1998); Nielsen (2006).
- **R3 (load):** at most four chunks: which game, the moment, the field, how it scores in a line. Pills only change the view of the
  same field (the people stay put), at most three. Reference material sits behind doors, never pills.
  *Citations:* Cowan (2001); Chandler & Sweller (1991).
- **R4 (meaning):** every number opens its reason in one tap. The values that scored lately are printed inline in the game's words.
  Labels say content ("Jordan and Sam had the night"), not a container's name.
  *Citations:* Pirolli & Card (1999); Reber, Schwarz & Winkielman (2004).
- **R5 (motivation):** when a move is due, the moment carries that one prompt, its lock and a one-tap action. When the night is fresh,
  it carries your change and one social hook. The field names the nearest goal. Nothing nags past the lock.
  *Citations:* Fogg (2009); Loewenstein (1994).

Against them:

- **The long page** fails R2, R3 and R5.
- **The four tabs** fail R2 for the night, R3 (separate pages split attention) and R4 for scoring, which sits one tab down under weak
  scent.

## The page

1. **Which game:** its name, and the kind in two words with its one fact ("Lineup · points · start 3 of your 5").
2. **The moment slot.** It never moves. Its rows, by state:

   | State | Rows |
   |---|---|
   | Normal | **Next:** your move with its lock and **Do it** (yellow) or **Change**. **Last:** your result and movement, the headline for its kind, and **The night**, which switches the pill |
   | Airing | "On now · locked · results after the episode", Watch along |
   | Behind | "Ep 7 and 8 are out · this game holds at Ep 6", Watch Ep 7, and your own next move locking when you reveal it |
   | Watching | "Join from where you've watched", and who had the night |
   | Out | "Cut after Ep N · your points stand" |
   | Over | The final result |

   The last row's headline depends on the kind: "Jordan and Sam had the night, +2", "Jordan's streak ended", "Riley called it",
   "Nobody saw Aaliyah coming".
3. **The field,** with three pills: **Standings · Ep N · Season**. The same people every time; the pill changes only what each row
   says. Your row stays marked, and tapping anyone opens you and them (round 3). Switching pills adds no Back steps.

   | Pill | What each row shows |
   |---|---|
   | Standings | The nearest goal above it ("6th · 2 pts to catch Alex"), then the ladder: gaps between people, last episode lit on each bar, the spec's lines |
   | Ep N | Round 3's plays for the kind, under the night's stories |
   | Season | The last five episodes: points (each night's best bright), picks, or answers |

   Head to head adds this episode's pair above the records. Co-op shows the hearts and the couch's nights instead of a ladder.
4. **How it scores, in a line.**
   - A game scored by moments shows up to four of the values that happened in the last three episodes, biggest first (+4 Won
     immunity, −3 Voted out), then "All 19 moments and their points" as a sheet.
   - Every other kind shows its one rule (the game's sentence) and "The rules".
5. **The doors:** Waivers (the next window, where the game has them), How this game plays, How the show works.

At 390 the first screen holds 1 to 3, with all six people, and the page ends after the doors.

## Generated

- **The moment** comes from the game's phase, your move's state and lock, the results stage, your viewing mark, and whether you play
  (the glance's `now` and `last`). Its headline is round 3's award for that kind.
- **The pills** are the same three for every kind. Their content comes from round 3's `compare`.
- **How it scores** is chosen by `score.by`:
  - **moments:** the values from the game's own scoring (`castWeeks.moments`), ranked by what happened in the last three episodes.
  - **anything else:** the sentence (`describe.js`).

## The walk

`scripts/dev-test/walks/glance.js`, path "landing": the first screen (both moment rows, the three pills, all six people, the gap to
Alex) → The night → Season → All 19 moments (+4, −3) → Back (still on Season). 29 of 29 as expected.

## Open questions (moot: this page was superseded by the league page)

1. Is this the game page (it answers 3a)? Recommended: yes.
2. After a new episode, which pill does the page open on? Recommended: Standings every time. The moment slot carries the night's
   headline with a one-tap way in, and a page that always opens the same way is easier to read at a glance.
