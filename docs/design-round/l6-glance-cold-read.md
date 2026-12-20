# Lane 6's glances: a cold read, 2026-12-20

Step 4's third look, once: each after frame read as someone with no context would, before knowing the spec. Each wrong guess is
a finding (F). With [l6-glance-critique.md](l6-glance-critique.md) and [l6-glance-pfd-eval.md](l6-glance-pfd-eval.md).

## alex, the league's Games tab (league.png, league-whole.png)

- **"YOUR GAMES HERE · LIVE NOW · Eagles at Jets · Live":** these are my games on the game that's on now. Right.
- **"CALL IT · Your pick: Eagles · score hidden":** "Call it" is a game where I called the winner; I said Eagles. "Score hidden":
  first guess, *my* score in this game is hidden; second, the game's score. **F1:** "score" on a pick row reads as my points.
- **Five rows each ending "· score hidden":** the same thing five times; I stop reading the right half of each row. **F2.**
- **Where do I show it?** Nothing on the row says. I'd tap the row and hope. **F3:** no Show, no eye on the new rows (the Results
  rows lower down have an eye, so the eye means "hidden" there but not here).
- **"MORE THAN 41 POINTS? · Your pick: Over 41.5":** is it 41 or 41.5? **F4.**
- **"PICK'EM · WEEK 12 · faces +1 · 3 results hidden":** "+1" beside results reads as "I got a point". **F5.** "3 results
  hidden" otherwise clear: three games finished that I haven't seen.
- **"SEASON LEAGUE · NFL 2026 · Start the draft · Tue 6:57 AM":** do I start it now, or does it start Tuesday? **F6.**
- **A tap** opens the game's page: the chevron says so. Right.

## alex, Home's Games sheet (games.png)

- **"SPORTS · This week's picks · 3 results hidden" with Jets and Giants logos:** a Jets–Giants game, three results hidden. Wrong:
  it's the whole Week 12 Pick'em. **F7.** And on the tab it was "Pick'em · Week 12": a different game? **F8.**
- **"Season league · ● Start the draft":** the yellow dot says it's mine to do. Right.
- **"Bills at Chiefs · 5 picks · results hidden":** five picks on that game; its results hidden. Right.
- **Where's Eagles at Jets, the game that's on?** Under "1 more". **F9:** the live game is the one I'd come for.

## alex, Home (home.png, home-whole.png)

- **Scores strip, then "Eagles at Jets · 5 picks · score hidden", "Bills at Chiefs · 5 picks · results hidden",
  "Pick'em · Week 12 · 3 results hidden":** my sports games. Why "score" on one and "results" on the other? I guess two kinds of
  hidden. **F10** (it's live vs over, and nothing says Eagles at Jets is live; the Scores strip's "Started yesterday" is another game).
- **No draft row:** the sheet said "Start the draft" was mine; Home doesn't. **F11.**
- **A tap** opens the game. Right. No logos here, though the sheet had them: same rows, different looks.

## casey (plays none of it)

- **league.png: "WITH THE COUCH · 6 to join · Cowboys at Giants · CALL IT · 2 playing · Join":** games my friends are in that I
  can join. Right. "2 playing" doesn't say who or what they picked. **F12.** "Playing alone · 1": am I playing alone? I play
  nothing. **F13.** The couch's Eagles at Jets games (live) aren't here at all; only "Make one on a live game". **F14.**
- **games.png: "Sports · 3", folded:** three sports games I'm not in. Right, and quiet. Good.
- **home.png: no sports rows:** right for someone who plays none; the couch feed's "Riley is watching Eagles at Jets" stays the
  only sports mention. Good.

## The two benchmarks

- **The grandma's first view:** no codes on the new rows (no "T1", no "Held", no "Live now"), places not shown while held,
  one yellow (Replace Carter on Home; the draft's dot on the sheet). Fails on F1, F5, F6 and the names (F8).
- **The data lover one tap down:** the page is there, but nothing on a row shows a score; Show lives a page away (F3).

## Findings, ranked
1. F2, F3: the head carries the eye and Show once; rows say the pick; Show in the slot where no head is above.
2. F7, F8: one name a game; a week's row gets the league's mark, not one game's logos.
3. F9, F10, F11: live first on the sheet; Home's rows are the sheet's row (logos, live marker, the draft row).
4. F1: "score hidden" read as my points (a choice for the user: keep, or name it "game score hidden").
5. F12-F14: casey's tab gets the spec's watcher lines and sees the couch's live games.
6. F4, F5, F6: one number in name and pick; "+1" in the face stack; the draft's time said as a start time.
