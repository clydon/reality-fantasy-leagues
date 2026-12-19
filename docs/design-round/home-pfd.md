# Home's round (piece 4), step 2 (PFD): what comes first, 2026-12-19

`perception-first-design:solve` once on [home-intent.md](home-intent.md) (as revised 5:58 PM); Intent owns what's on Home, this what
comes first, the eye's order and how much at once. Today's 390 x 844 frames (`.ui-atlas/stories/home-before/`): bar to 60; Alex's hero
70-350, On TV 362-450, strip 458-546, Your shows' head 575, Below Deck 613-739, Survivor cut at 749; Casey's head 490, bands 518-779; a
sheet's title ends at 165. Whole pages: Alex 3.0 screens, Casey 2.7. Words as `redesign-map-walk.js` counts them (bar and ticks count).

**The problem.** People open Home between other things and want one answer: what does my show need from me next, and is the couch with
me? Alex's first view spends 84 words and never says which of three games the move is in ("EP 5 · Replace Carter"); it puts Ep 6 and EP 5
100 px apart, two times each with a countdown, a football week inside "2 more moves", and Survivor's dot again on its band.

## 1. The layers, bottom up (R1-R5 hold at once; a lower layer wins)
**L0 Cognitive load.** About four chunks, fewer with age; unattended noise spends them too. Today: five blocks under Alex's bar, eight
facts in the hero. **R1.** At most four blocks under the bar (hero; On TV; the strip for people with sports; Your shows, its last band
cut at the edge, never a clean gap). Under the show's name three units at most: when it airs, the plate, the more line. A fact once per
view: one "Ep N" in the hero, each time once in one form (no countdown beside a day and time), a show's name at most twice. No sentence
(six or more words with a verb). **Citations:** Cowan (2001) for about four chunks; Hassin et al. (2009) for unattended noise.
**L1 First impression.** The 50 ms read takes mass, saturation, motion and faces before words; today the strip's full team colours are
the most saturated thing under Alex's hero, so his second look lands on football. **R2.** Salience falls in the settled rank: the hero
the largest mass (30 to 35% of the view; 33% today), the view's one yellow fill and its first pictures; nothing under it outshines On TV
(the strip's fields at rest, none lit unless your pick, no taller than On TV, logos a step down). Nothing moves on first paint; on a
show's night only the hero's live dot. For someone with no sports, no team, logo, colour, league or score anywhere.
**Citations:** Lindgaard et al. (2006) for the 50 ms read; Hershler & Hochstein (2005) for faces popping out.
**L2 Processing fluency.** One form, one meaning, or the reader decodes. The spec gives three forms two meanings: the more line "+1 ·
Pool Party" (a move) is exactly Episodes' new "+1 · Lineup League" (a point); faces mean "made it" on a plate, "playing" on a join,
"watched to here" on a band; the needs-you dot sits on the hero's line and again on its show's band. **R3.** "+N" is points, only. Faces
that did something carry a mark each (the green tick); bare faces are a game's players; faces on a ruler are where people have watched.
A yellow dot is a move of yours due, on the thing that opens it, once per view. One action, one phrase across Home and its sheets (a
band's "Start one" and the sheet's "Make it a game" are one tap). A row counts its players once (never "+2" faces beside "4 playing").
**Citations:** Reber & Schwarz (1999) for fluent forms read as true; Wertheimer (1923) for similarity grouping.
**L3 Perception bias.** Conventions are predictions; a broken one costs attention every visit. The spec's lead tile opens a pick from
under "Scores"; "2 more moves" opens a show; the page reflows as the strip loads. **R4.** A target's label predicts what opens: the name
the show, the plate the move, the more line that move, "Scores" Scores, the due line under it (its own 44 px target) the picks. A right
chevron opens a page, a down chevron in place. A section's place holds a wordless plate of its height until its read is in, so Your
shows' head keeps one y at 1 s, 4 s and loaded. Targets 44 px, type 13 px or more.
**Citations:** Clark (2013) for conventions as predictions; Owsley (2011) for age-related visual decline.
**L4 Decision architecture.** The easiest path decides; showing beats describing. **R5.** The casual path is the hero: one tap to the
move's editor, none when the plate says "All set" with who's set and when it airs. The sweat's is the bar's Games: one tap to every
game's place, in white. A join shows its people, never a promise in words. The sheet's dots are exactly Home's due set (the hero's move,
its more line, the strip's lead). **Citations:** Pirolli & Card (1999) for scent; Hertwig & Erev (2009) for showing over describing.

## 2. Home's first views (R6-R10)
**R6 Alex, mid-week.** *In:* the hero whole (ZT Survivor's art and name, "Tue 8 PM", the plate "EP 5 · Replace Carter · Couch Cup · Mon
8 PM", no faces as the move is his alone, a more line naming Pool Party); On TV whole, without the hero's show; the strip (lead "Scores"
over "This week's picks" with the one dot under the hero, Eagles at Jets "Started", a tile cut at the right edge); Your shows' head at
y ≤ 600, Below Deck's band whole, Survivor's cut. *Out:* a sport in the hero or its more line; "2 more moves"; "in N days"; "Ep 6"
beside "EP 5"; a dot on Survivor's band; "3 games", "1 live"; "Where everyone is"; a second yellow fill. *Eye:* 1 the art and "ZT
Survivor"; 2 the yellow and "Replace Carter · Couch Cup"; 3 the lock and the more line. *Five seconds:* "Survivor's Tuesday; I replace
Carter in Couch Cup by Monday, Pool Party too; football's below." *Words* ≤ 65 (84 today).
**R7 Casey, shows only.** *In:* the hero (Survivor, "Tue 8 PM", the join plate "Join Lineup League" with bare faces and "4 playing",
yellow as her one thing to do, no lock unless joining closes); On TV; Your shows' head at y ≤ 500, both bands whole (Below Deck's "No
game yet" with a small Start one, not yellow), the next head cut. *Out:* any sports token; "Couch: 0 of 2 picked"; a dot or "due" on a
join; the dashed Add row. *Eye:* 1 Survivor's art; 2 the Join and its faces; 3 her bands. *Five seconds:* "Survivor's Tuesday and the
couch has a game I can join; my two shows are here." *Words* ≤ 55 (75 today).
**R8 A brand-new couch.** *In:* the hero (the soonest show's art, "Start a game" yellow); under it one quiet 44 px row, "Invite people"
with the couch's code; On TV; Your shows. Following no show: the hero keeps its mass and real pictures (shows from On TV's listings)
with "Add your shows" yellow, never an icon on an empty panel. *Out:* numbered steps, sentences, promises, power rankings of one. *Eye:*
1 the art; 2 Start a game; 3 Invite. *Five seconds:* "We play games on our shows; I start one and invite people." *Words* ≤ 35.
**R9 Episode night.** *In:* the hero (the show on air, its live tag, Watch along the one yellow with who's watching, earlier results a
quiet line); On TV starting after the hero's show; the strip's live rule still. *Out:* a passed lock, a countdown, a second yellow, a
pulse but the hero's live dot. *Eye:* 1 art and live tag; 2 Watch along and faces; 3 the results line. *Five seconds:* "Survivor's on
and the couch is watching; I tap Watch along." *Words* ≤ 55.
**R10 Results waiting.** *In:* the hero ("Results are in", the yellow reveal, "then 1 move" quiet). *Out:* any result before the tap
(the band keeps the place you last saw; no "+N", winner's face, tick, feed outcome or unseen final). *Eye:* 1 art; 2 Reveal; 3 then 1
move. *Five seconds:* "Survivor's results are in; I tap to see them." *Words* ≤ 50.

## 3. The Games sheet's first views (R11-R12)
**R11 Alex.** *In:* the title; Your games: Survivor under its art (a matchup row's 100 px at least, so the show outweighs the team fields
below, piece 3's R2), Couch Cup, Lineup League "T2", Pool Party, a due row with the dot, the move and its lock ("Replace Carter · Mon 8
PM"), any other the place in white (the spec's example gives Couch Cup "1st", but its move is due: dotted); NFL: This week's picks (dot,
record), Eagles at Jets (Started), Cowboys at Giants (Tue 5:40 PM); all those rows whole (bottom ≤ 844, about 810 by the frames), More
and Join in's head at or under the edge. *Out:* a yellow fill, a kind as a name, "15 games", a row per question, a held score, colour
bars. *Eye:* 1 Survivor's art; 2 the dots and white places; 3 the NFL rows. *Five seconds:* "Couch Cup and Pool Party need me by Monday,
tied 2nd in Lineup League, the picks are due." *Words* ≤ 48 (61 today, none about his games).
**R12 Casey.** *In:* the title; Join in: Survivor's art, then Couch Cup, Lineup League, Pool Party, each its name, a verb line of 5
words or fewer, bare faces with "4 playing" and "ask to join" where it asks (12 words a row at most); the closed Sports row (the word,
its players' faces, a down chevron, no team colour, logo or time); Start a new game's head and Below Deck's row, the next cut. *Out:*
kinds as names; a matchup or team; a dot; yellow. *Eye:* 1 Survivor's art; 2 the names and faces; 3 Start a new game. *Five seconds:*
"The couch plays three games on Survivor I can join; I could start one on Below Deck." *Words* ≤ 50 (46; verbs add 15, sports go: 12).

## 4. Where the spec's order fails perceptually, and the requirement instead (R13-R19)
- **R13** On TV never carries the hero's show (on a show's night its On now card is the hero again, 150 px lower). A band's time
  repeating On TV's is the one repeat R1 allows, so a band keeps one form in every state (L2).
- **R14** The more line names the next move's game, never in the "+N" form, "+2 · Tonight" included (R3).
- **R15** Faces on a plate for everyone's move, or on All set, are ticked; a join plate's faces are bare (R3).
- **R16** The strip's lead is two targets: its head opens Scores, its due line the picks (R4).
- **R17** A show whose move the hero names carries no dot on its band in that view (R3).
- **R18** The sheet's dotted rows equal Home's due set (R5): Couch Cup's row is dotted.
- **R19** The cold read: a fresh reader predicts the plate, the more line, ticked faces, "Scores", "Started 1:40 PM", "Best 1st", "T2",
  "Start one", "ask to join", "4 playing", the Sports row, "Invite people", "All set", "Results are in"; a wrong guess is a finding. The
  fixture's couch is named unlike any show (today "ZT Survivor 51" under the wordmark makes three Survivors and clouds the 5 s test).

## 5. Paths, solution, the spec tested, the gap
**Casual** (Joanna forgets, Andrew drives by): the move in the hero, one tap; nothing due, no tap; all below the hero skippable. **Sweat**
(Conor tinkers): each band's Best at a glance; one tap each to every game's place (Games), the scores, a matchup; no standings, records
or counts in Home's first view beyond a band's Best. **What meets R1-R5:** a hero that alone carries the yellow and names the game;
sections in falling salience, sports at rest; a token grammar of one meaning each (+N points, ticked faces made it, bare faces players, a
dot your due move once); placeholders holding height; a sheet that is the sweat's one-tap ledger. **Intent's spec** passes R2 and most of
R4 and R5; it fails R3 three times (+N, faces, a band's repeated dot), R1 twice (two Ep numbers; On TV repeating the hero), R4 once (the
lead tile), R5 once (Couch Cup undotted). **The gap:** nothing yet fixes what +N, faces and the dot each mean across Home, its sheets and
the show's screens; that is the non-obvious work, and the cold read its test.

## 6. Checks on the built page (step 4, once)
1. Words (the walker) as budgeted; whole page Alex ≤ 2.2 screens (3.0), Casey ≤ 1.9 (2.7). 2. One yellow fill per Home first view, none
   in the sheet; Home's yellow dots, Alex 1, Casey 0. 3. Alex's hero bottom ≤ 360, his Your shows' head ≤ 600, Casey's ≤ 500; a cut row
   at every first view's foot; Alex's last NFL sheet row ≤ 844. 4. Text: no sports token for Casey; one "Ep" in the hero; "+N" only for
   points; no "in N days"; a show's name twice at most. 5. `check-flashes.js --slow --frames`: Your shows' head at one y at 1, 4, 10 s
   and loaded. 6. Nothing outside the hero changes when results land (R10). 7. R19's cold read on the story's frames.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
