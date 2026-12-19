# Piece 3, step 4: the check (2026-12-19)

Once each on the built frames at 390 x 844 (`.ui-atlas/stories/piece3/after/`, shot at 6191551c; before: `before/b-casey/`)
against [piece3-pfd.md](piece3-pfd.md) R1-R13 and §5, Intent, the shape, DESIGN.md and the grandma bar. Findings only. Since the
frames the tree has uncommitted edits (the door's word Games, "Pick who wins" over Join in's matchups, "ask to join", "Join with
the likely winners") and an untracked [cold read](piece3-cold-read.md): judged as shot, those edits marked *in progress*.

- **PFD evaluate: 69/100** (before, estimated: 50). L0 74, L1 66, L2 74, L3 60, L4 68; (74 x 1.5 + 66 + 74 + 60 + 68) / 5.5 = 69,
  no cap; spread 14, re-examined (the misses spread across layers). Before: L0 55, L1 55, L2 55, L3 45, L4 40.
- **Impeccable critique: 28/40, Good.** Method: DEGRADED: single-context (one check agent, the house's way for step 4); the review
  scored before the detector ran; detector clean (0 findings, the 10 UI files the piece changed); no overlay or snapshot (frames
  given, read-only scope). Status 3, real world 2, control 3, consistency 3, error prevention 2, recognition 3, flexibility 3,
  minimalist 3, recovery 3, help 3.

**In one line:** the finder exists and it's short (three taps, one matchup form, pane and search at half their words); what's left
is showing what a tap did (Fill), words a cold reader still guesses wrong, and one sheet nobody designed (a show game's join).
Keep: the one matchup form (`data-slate-row` in Play, pane, search); Join in above Start, show art first, chevrons, no yellow in
Play; a pick that lands at once with Take back; the plate, its logo, one Follow; "10 shows named Giants"; the one-row presence line.

## PFD, by layer

| Layer | Score | Why |
|---|---|---|
| L0 load | 74 | Play 44 words, pane 79 to 49, search 57 to 25. Against: Alex's Play about 60 (40 asked), the live matchup 53, a show game's join 70 in four sentences, "+2 · 4 playing" counts people twice. |
| L1 first impression | 66 | Show art leads Play; team fields and faces carry rows. Against: one stadium photo for four things, the Survivor head a torso cut at the chin, two broken pictures in Add, band faces at 18 px. |
| L2 fluency | 74 | One matchup form, "N playing" everywhere, faces mean playing. Against: Follow a round pill among 3 px buttons; "Start a new game" a 24 px heading in Play, a 13 px label on the pane; Take back, Put it back and Undo for one kind of act. |
| L3 bias | 60 | Labels mostly predict (Join in, Start a new game, Follow, Take back). Against: the cold read's 22 wrong or unsure guesses: Play, Who wins (three meanings), Their next game, Undo, the matchup row as a TV listing; the Fill unit moves 40 px under the finger. |
| L4 decisions | 68 | Three taps hold; the presence line lands on a live page whose first open row ends at 527. Against: Fill's result is only words; it joins a week she can't win and says so only after. |

## PFD §5 checks

1. Words: Play 44/50 pass; Alex about 60/40 **fail**; pane 49/50 pass; live matchup 53/45 **fail** (8 are Watch along's line);
   search 25/35, Fill's row 6/7, its toast 5 plus Undo/6, presence 7/8: pass.
2. Home's bar: the word Play, no +, no yellow, dot or count: pass (hit area 44 px, outline 36, 5 px from the wordmark).
3. Play: first matchup whole (bottom 607), a row cut at the edge, 0 yellow, faces on all five Join in rows and none on Start's,
   one component (`data-slate-row`) in Play, pane and search: pass.
4. Pane: one Follow, NFL once, head bottom 421 (430): pass. Live, in no game: first open row bottom 527 (600), none closed above:
   pass; On this game's heading at about 445, not ~410.
5. Fill: height 70 to 71 px pass; the unit moves 40 px (R4) **fail**; no picked row in view, so the lit cascade before the toast is
   never seen **fail**; no yellow once in pass. 6. Search: no ended show or spread above the fold pass; its row's bottom 450 (~420).
7. R13's cold read: **fail** on Play, Who wins, Pick the likely winners, Undo, Their next game, ask first, 4 playing ("me too?");
   pass on Join in, Start a new game, This week's picks, Follow, Take back.

## Findings, ranked

**P1**
1. **Fill's result is told, not shown** (f-casey/07). Neither picked game is in view (the Bills-Chiefs row in view is held) and the
   unit's marks dim; the proof is words ("You're in · 2 likely winners", "2 of 7 picked"). R5, R10. *Fix:* the unit is the proof:
   its marks take the yours mark (a white rule under each) where the finger is, kept until the next visit.
2. **She joins a week she can't win, told only after** (06 to 07). Before: "All level · 7 games to come", "2 games"; after: "You
   can't finish 1st. Best you can do is 3rd." beside "T1 YOU 0" (cold read: "scary and puzzling"). R5; PFD's Sincerity test.
   *Fix:* the unit says her reach before the tap ("2 of 7 left to pick"). The outlook line's words are piece 2's: elsewhere.
3. **A show game's join is a second sheet of sentences** (f-casey/10). Two handles and two X's (Intent 3a: in Play's place); 70
   words, four sentences ("Pick for each episode you've missed, then reveal it...", "Catching up runs on the honor system..."); the
   cold read: "reveal what?". *Fix:* it takes Play's place (Back to the row), two pictured choices of four words or fewer on the
   show's art ("From Ep 6", "Catch up from Ep 1"), no sentence.
4. **The door read as "play the episode"** (01, cold read; R6, R13). *In progress:* Games, also the league's and a show's tab (R3).
5. **Join in's matchup read as a TV listing, or Sam's bet with Jordan** (02, cold read; R3). *In progress:* "Pick who wins" over
   the matchups; check Play stays at four blocks (R1).
6. *Elsewhere (piece 1's hero):* "Tap who wins": the cold reader didn't see the team names as the buttons (03), the route's last tap.

**P2**
7. **The Fill unit moves under the finger** (06, 07, 08): its height holds, but Join's three lines become one, so its top goes 269
   to 229 and back on Undo. R4. *Fix:* "not playing" and "in" share one height.
8. **Undo doesn't say what it undoes** (07; "the picks? the joining? both?"). DESIGN.md's Toast: the button names the way back.
   *Fix:* a word for where it returns her (not playing), as "Put it back" does.
9. **"Saved in Who wins"** (04) reads as the question, not a game ("didn't know I'd joined anything"); Who wins is an ask, a place
   and a row (09). R3. *Fix:* after the pick, the game in its row form, its name over the faces with hers landing, Take back beside.
10. **"Their next game" under "Next game"** (11): one opens the matchup, the other starts a game on it ("start a game or just show
    games?"). R13's named gap. *Fix:* one "Start a new game" row opening the gallery set to the Giants; its pictures say the kinds.
11. **Two backs** (11): "< Home" over "< Every team". *Fix:* one back, to where she came from; Every team stays on the league page.
12. **One stadium photo for four things, and a season filed as a show** (02, 02-play-s1, 09-add, 11): the league head, This
    week's picks, "NFL 2026", the Jets' and Chiefs' seasons, and "Cowboys, 2026 season" under Your shows. R2, Intent §4. *Fix:* a
    week's game wears its teams' marks; a team's season its team field, under Sports.
13. **Pictures that fail** (02, b-casey/09): Join in's show head is a torso cut at the chin (the face, the eye's first stop, gone);
    Dancing with the Stars 34 and Survivor 50 show broken-image icons. R2. *Fix:* crop at the face (DESIGN.md: center 25%); the
    shape's no-art state (colour field and name).
14. **Faces under 22 px** (02, 10, 11): 18 in the matchup band, 20 in rows, against the hero's 22. R4. *Fix:* 22 px.
15. **Home's foot still says "+ Start a game"** (b-casey/02 whole) and opens the sheet titled Play: door word isn't the title (R3),
    + is add (R6); Intent 3a gives it the sheet's name. *Fix:* the bar's word, no +.
16. **Alex's Play, about 60 words** (f-alex/02): "A game on the rest of it" twice, "Every Eagles game left · 2" (§3's failing words;
    the pane says "Their 2 games left"), "Make it a game". R1, R7. *Fix:* On now's cards open without a line; the pane's words.
17. **Pick the likely winners didn't say it joins** (06, cold read). *In progress:* "Join with the likely winners" (7 words with
    "2 games": R10's cap).

**P3**
18. "+2 · 4 playing" counts people twice (02, 09, 11; R1): faces, then "4 playing". "ask first" (02): *in progress*, "ask to join".
19. Follow is a round pill (10, 11) among 3 px buttons (DESIGN.md: round is for dots, headshots, filter pills); "Start a new game"
    ranks two ways (a 24 px heading in Play, a 13 px label on the pane). *Fix:* 3 px corners; one rank.
20. Before kickoff, the Who wins row (03 whole) is full ink with faces, no chevron, and opens nothing: a dead tap. *Fix:* muted.
21. *Elsewhere:* the live matchup's extra words and late heading are Watch along's line (the next piece); "HELD 7:34 AM" (read as
    postponed), "T1" (read as table 1) and the standings' sentence are piece 2's slate; the league tab bar's yellow chosen tab
    (11) is league chrome; Home's "Couch: 0 of 2 picked" and its yellow controller dot are piece 4's.

## For the user
- **The door's word:** Play (read as "plays the episode") or Games (in progress; also two tabs' name). Neither rule settles it.
- **Search's row at 450, not ~420:** drop All, Shows and Sports while a team leads? (left open by the build)
