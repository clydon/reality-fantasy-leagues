# Tonight, round 2: the check (Impeccable critique)

DEGRADED: Assessment A (design review) ran in the reviewing agent's own context, from the screenshots only, as the round asked; Assessment B
(the detector) ran as a separate sub-agent on `src/new/dev/tonight-round/` and the route's `page.tsx`: exit 0, no findings, no ignores set
(its one blind spot: the purple check is off because DESIGN.md declares chart-orchid). The detector reads code, so every finding below
comes from the renders at 390 (`.ui-atlas/stories/tonight-round/`).

Scored against the Nielsen scale in `reference/critique.md`. Heuristic 9 (error recovery) is n/a for all four: no frame shows a waiting,
failed or results-not-in state, so each total is out of 36. Bands by percentage: 70%+ Good, 50%+ Acceptable.

## The scores

| # | Heuristic | A Broadcast | B Cover story | C The board | D The season line |
|---|---|---|---|---|---|
| 1 | Status | 3 | 3 | 3 | 4 |
| 2 | Real world | 3 | 4 | 2 | 3 |
| 3 | Control | 3 | 3 | 3 | 3 |
| 4 | Consistency | 2 | 3 | 2 | 2 |
| 5 | Error prevention | 3 | 3 | 2 | 3 |
| 6 | Recognition | 3 | 3 | 2 | 2 |
| 7 | Flexibility (the sweat's depth) | 2 | 2 | 4 | 2 |
| 8 | Aesthetic, minimal | 2 | 3 | 2 | 3 |
| 9 | Error recovery | n/a | n/a | n/a | n/a |
| 10 | Help | 2 | 2 | 2 | 2 |
| | **Total** | **23/36 (64%, Acceptable)** | **26/36 (72%, Good)** | **22/36 (61%, Acceptable)** | **24/36 (67%, Acceptable)** |

Today's Tonight, for reference, fails R1 to R5 as the PFD doc says; every direction beats it on the first view.

## A Broadcast: 23/36

The calmest and most complete page: a named couch row, a labelled pager, the season and the stat of the week all present. But the art and
the lower third spend the first view, and the episode the person just watched starts at the fold, cut mid-headline.

- **Grandma's first view.** Strength: "EP 9 · WED 8 PM" on the show's art with "WATCHED EP 8" tucked on it reads in one glance (R2 holds);
  the couch row with names and "Sam · Ep 6 · 2 behind" is the clearest couch in the round. Cost: about 300 px of art, then Watch along,
  the strip and the couch push the Ep 8 headline to the fold (mid-alex/a.png): who left is not in the first view (R1 chunk 4 fails).
- **The data lover one tap down.** Strength: the pager ("Ep 8 of 8 watched", "Ep 7 >"), Discuss, Full recap, the season's still-in and
  gone-in-order faces, the stat of the week. Cost: no way into All stats from Tonight; the season is faces with no numbers.

## B Cover story: 26/36

The strongest single image of the night: the leavers' faces as the cover, the headline across their foot, the lede whole. The cover wins
the 50 ms test at every stage (21-castaway mosaic before the premiere, Sharonda's portrait at the end, the captain on Below Deck), but the
couch sits under the whole recap and two of item 5's pieces are missing.

- **Grandma's first view.** Strength: the masthead line ("EP 9 · WED 8 PM", "Watched through Ep 8 · in 2 days", Watch along) then the
  episode she watched as a cover: the most legible "what happened" in the round, and the only direction that keeps a headline on Below
  Deck (mid-alex/bd-b.png). Cost: the couch is about 1,300 px down (mid-alex/b-whole.png); R1 chunk 3 fails.
- **The data lover one tap down.** Strength: Reward and Immunity as pull-quote rows with faces, back issues as a swipe of covers. Cost: no
  stat of the week, no GIF row, no All stats; the depth is narrative, not numbers.

## C The board: 22/36

The sweat's page: Watched / Next / Still in as three figures, a box score, top-three stat tables and "All 16 stats". It pays for that with
the most repetition and the most vertical waste, sports vocabulary on a show, and a broken cell on Below Deck.

- **Grandma's first view.** Strength: the three-cell header is a fast status read. Cost: the largest type on the screen is "THE COUCH" and
  "EP8 BOX SCORE", not the episode state (R2 fails); the couch track spends about 300 px on five nameless faces stacked in a column and
  needs a sentence to explain itself ("Ep 9 airs Wed 8 PM, outlined").
- **The data lover one tap down.** Strength: the best depth in the round: voted with / against the majority, 1st to 2nd, All 16 stats, the
  boot order numbered. Cost: the leavers and Reward/Immunity appear twice (box score and recap card); "Still in 0 of 0" on Below Deck.

## D The season line: 24/36

The only direction whose first view holds all four of R1's chunks with the state as the hero: the state on the art, the rail (where I am,
where the couch is, who left each week, the next airing), the due strip, then the Ep 8 headline, the leavers and the lede. It drops the
couch's names, the season block and the stats, and its rail's face rule breaks before the premiere.

- **Grandma's first view.** Strength: "EP 9 · WED 8 PM / You've watched through Ep 8 · in 2 days", then a rail where Ep 8 is lifted and
  Ep 9 is outlined "Wed": the streaming habit (R4 best in the round). Cost: the couch is faces without names on the rail, overlapped so
  only two of four at Ep 8 show; who is behind is a face at Ep 6 she must recognise.
- **The data lover one tap down.** Strength: the rail is the pager and the season's boot order at once (grey faces per stop). Cost: no
  still-in count, no stats, no All stats; the page ends after the stat of the week and the games line.

## Findings, ranked

1. **[P1] The last episode falls below the fold.** A, mid-alex/a.png (and mid-casey/a.png): the Ep 8 headline is cut by the tab bar, who
   left is off screen. Fix: art to about 200 px with the lower third on its foot; put "Watch along · opens Wed 8 PM" inside the lower third
   as its small line (the shape brief's own plan) so the recap's headline and faces land above the fold.
2. **[P1] The couch is far from the top.** B, mid-alex/b-whole.png, mid-casey/b.png: "On the couch" sits under the recap, Reward, Immunity
   and Discuss. Fix: the intent's byline row under the masthead: one row of 28 px faces with "Ep 8" under each and "2 behind" for Sam.
3. **[P1] Below Deck's recap loses its headline.** A, C and D, mid-alex/bd-a.png, bd-c.png, bd-d.png: the card opens straight on the
   write-up; B shows "MATT TOOK KAYLEE ON A DATE". Fix: every card leads with its headline on every show (R3); the guard that hides a recap
   with nobody leaving must not drop the headline.
4. **[P1] A wrong figure on a story show.** C, mid-alex/bd-c.png: "STILL IN 0 of 0". Fix: the third cell is the show's own fact: a story
   show shows the crew ("Crew 12") or "2 episodes left".
5. **[P1] The rail's face rule breaks before the premiere.** D, pre-alex/d.png: the couch's faces sit on stop 1 while the line says
   "nothing watched yet"; on every other stage a face on a stop means watched. Fix: a start cap left of stop 1 for "not started"; and name
   the couch: a named row under the rail (A's) or a "+3" count on an overlapped stack that opens Where everyone is.
6. **[P1] The couch track is tall, nameless and needs a legend.** C, mid-alex/c.png and end-alex/c.png: about 300 px for five faces, plus
   "Ep 9 airs Wed 8 PM, outlined" (DESIGN.md: No legends). Fix: A's named row, or one row of faces on the track with a count badge.
7. **[P2] The due move sits under Watch along.** A, C, D, mid-alex: the outlined Watch along comes before the yellow strip; the intent ranks
   what's due (item 2) above Watch along (item 3). Fix: the strip straight under the state; Watch along as the state's small line, or after
   the strip. When nothing is due (mid-casey, Below Deck) Watch along takes the yellow, which all four already do right.
8. **[P2] Long recap headlines are sentences in caps.** All four, every recap: "KRISTIN AND KILBY WERE VOTED OUT TOGETHER", "MIKE WAS
   VOTED OUT, JELLY LOST FIRE". DESIGN.md's Headline examples are two or three words and "a sentence is never set in caps". Fix: a named
   choice for the user: cap the written headline at about four words ("KILBY AND KRISTIN OUT") with the sentence in reading width under
   it, or allow the 20 to 45 character headline as the Headline role's exception.
9. **[P2] The finale's headline misses the winner.** D, end-alex/d.png (and A's and C's finale cards): the hero says "SHARONDA WON IT",
   the card below says "MIKE WAS VOTED OUT, JELLY LOST FIRE". Fix: the finale card's headline is the winner's; the four exits are its
   leaver rows (B already does this: "SHARONDA WON THE SEASON").
10. **[P2] The same facts twice.** C, mid-alex/c-whole.png: Left · 2 and Reward/Immunity in the box score, then again inside the Ep 8 card
    below. Fix: one home; the box score's tiles become the card's moments.
11. **[P2] Pager cards hold the tallest sibling's height.** A and C, mid-alex/a-whole.png, c-whole.png: about 150 px of empty card above
    Discuss and Full recap. Fix: each card sized to its content, the buttons straight after the moments.
12. **[P2] Item 5 is incomplete in B.** B, mid-alex/b-whole.png: no stat of the week, no GIF row. Fix: the stat of the week as a pull quote
    after Immunity, the GIF strip after Discuss.
13. **[P2] White episode tags on every card.** A, C, D: the "EP8", "EP7", "EP13" tags are white fills; white means yours. Fix: the quiet
    tag for an episode; white only on "WATCHED EP 8".
14. **[P2] A raw clock with no unit.** All, Below Deck on air night: "10:04:02" beside "Watched through Ep 9". Fix: "in 10 h"; a ticking
    clock only in the last hour, with "min".
15. **[P2] The Games tab after cuts a name and multiplies yellow.** mid-alex/games-whole.png: "Sharo..." in Best Ball Bash; yellow dots on
    four games; end-alex/games.png's "See the final" are white blocks. Fix: names wrap, never cut; the chyron dot only on the one due
    game; See the final as the optional Btn.
16. **[P3] Season grids leave orphans.** A, B, C mid-alex whole pages: still in 8 + 2 (B 9 + 1), gone 10 + 1. Fix: pick the column count
    from the count (5 across for 10, 6 for 11 or 12).
17. **[P3] Wraps that strand a separator.** A, C, D end-alex: "Lost the jury vote · / 3rd", A's "Sole Survivor · 13 / episodes"; C and A's
    narrow cards break "Danny / Kilby". Fix: no-break on each "· value" chunk; the leaver grid goes one column when a name would split.
18. **[P3] Back issues repeat the cover.** B, mid-alex/b-whole.png: the first back issue is Ep 8 again, in title case on its photo (a fourth
    voice), and "Ori Jean- / Charles" splits a name. Fix: start at Ep 7, set the tiles' titles in the headline voice, never hyphen a name.
19. **[P3] "Box score" is a sport's word.** C: on a show it reads as a sports page. Fix: "Ep 8 in numbers" or "Last episode".
20. **[P3] The whole-page captures paint the tab bar mid-page.** Every `-whole.png`: the fixed bar lands over the recap. Fix in
    `scripts/dev-test/tonight-round-shots.js`: hide the bar (or pin it to the foot) for whole-page shots.

## People

- **Grandma:** reads B and D in five seconds (state, then the episode she saw, faces first); A makes her scroll to learn who left; C asks
  her to decode a track and three figures before a story.
- **Andrew (drives by):** wants the strip first; A, C and D put Watch along above it (finding 7). B is his fastest: masthead, strip, done.
- **Conor (sweats):** only C gives him numbers and All stats; in A, B and D the depth stops at Reward/Immunity and the stat of the week.
- **casey (watcher):** every direction gives her the recap and the couch; Watch along turns yellow because nothing is due, and the games
  line reads "The couch plays 5 games · See them, or join one" in A. Nothing she can't act on is left on the page: the round's main goal holds.

## Recommendation

**D's top, A's couch, B's covers for the stage theses, C's season and stats below.** D is the only structure that puts the state, the
couch, what's due and the last episode's headline and leavers in one first view, and its rail is the pager the intent asked for; it needs a
named couch row (A's, compact), the strip above Watch along, and the premiere's start cap (findings 5, 7).

Then take from the others what D lacks: B's cover image for the two theses that have no last episode to lead with (the premiere's 21-face
mosaic, the winner's portrait after the finale) and B's rule that every card keeps a headline; C's season block for the sweat at the
foot (still in, gone in order numbered, the top-three stat tables and All stats) but not its box score or track. A alone is the safe
fallback if the rail fails a grandma read in testing: fix finding 1 and it holds R1 too.

Open for the user: finding 8 (a sentence-length recap headline in caps, or a four-word headline plus a sentence).
