# Home's round (piece 4), step 2 (PFD): what comes first, 2026-12-19

`perception-first-design:solve` once on [home-intent.md](home-intent.md) (read as revised at 5:58 PM). Intent owns what's on Home and
where it lives; this owns what comes first, the eye's order and how much shows at once; anything else here is advice. Measured on today's
390 x 844 frames (`.ui-atlas/stories/home-before/`): the bar ends at 60. Alex: the hero 70-350, On TV 362-450, the strip 458-546, Your
shows' head 575, Below Deck's band 613-739, Survivor's band cut at 749. Casey: Your shows' head 490, two bands 518-779, the Add row cut.
A sheet's title ends at 165; a show row is 63 px apart, a matchup row 100 px. Whole pages: Alex 3.0 screens, Casey 2.7. Words are counted
as `scripts/dev-test/redesign-map-walk.js` counts them (the bar and a ruler's ticks count).

**The problem.** People open Home between other things, mostly paying attention elsewhere, and want one answer: what does my show need
from me next, and is the couch with me? Alex's first view spends 84 words and still doesn't say which game the move is in ("EP 5 ·
Replace Carter", with three games on the show). It shows two episode numbers 100 px apart (Ep 6 airing, EP 5 the move), gives each time
twice with a countdown, counts a football week in "2 more moves" and dots Survivor again on its band. His games are in two places;
Casey's sheet calls three games by their kinds.

## 1. The layers, bottom up (R1-R5 must hold together; when they conflict, the lower layer wins)

**L0 Cognitive load.** About four chunks, fewer with age; unattended noise uses them up too. Today: five blocks under Alex's bar, eight
facts in the hero. **R1.** At most four blocks under the bar (the hero; On TV; the strip, for people with sports; Your shows, its last
band cut at the edge, never a clean gap). Under the show's name, three units at most: when it airs, the plate, the more line. A fact
once per view: one "Ep N" in the hero, each time once in one form (no countdown beside a day and time), a show's name at most twice. No
sentence (six or more words with a verb). Words within §2-§3's budgets.
**Citations:** Cowan (2001) for about four chunks; Hassin et al. (2009) for unattended noise spending working memory.

**L1 First impression.** In the first 50 ms the eye takes mass, saturation, motion and faces before words. Today the strip's full team
colours are the most saturated thing under Alex's hero, so his second look lands on football on a page that is about shows. **R2.**
Salience falls in the settled rank. The hero is the largest mass (30 to 35% of the view; 33% today) with the view's one yellow fill and
its first pictures. Nothing under it outshines On TV: the strip's fields at rest (none lit unless it's your pick), no taller than On TV,
logos a step down. Nothing moves on first paint; on a show's night only the hero's live dot moves. No sports pixel at all for someone
with none: no team, logo, colour, league or score.
**Citations:** Lindgaard et al. (2006) for the 50 ms read; Hershler & Hochstein (2005) for faces popping out.

**L2 Processing fluency.** One form, one meaning, or the reader stops to decode. The spec gives three forms two meanings: the more line
"+1 · Pool Party" (a move) is exactly Episodes' new "+1 · Lineup League" (a point); faces mean "made it" on a plate, "playing" on a join,
"watched to here" on a band; the needs-you dot shows on the hero's line and again on its show's band. **R3.** "+N" is points and only
points. Faces that did something carry a mark each (the green tick); bare faces are a game's players; faces on a ruler are where people
have watched. A yellow dot means a move of yours is due, on the thing that opens it, once per view. One action, one phrase across Home
and its sheets (a band's "Start one" and the sheet's "Make it a game" are the same tap). A row counts its players once (never "+2"
faces beside "4 playing").
**Citations:** Reber & Schwarz (1999) for fluent forms read as true; Wertheimer (1923) for similarity grouping like with like.

**L3 Perception bias.** Conventions are predictions; a broken one costs attention every visit. "Scores" opens a sheet, but the spec's
lead tile opens a pick from under the same word; "2 more moves" opens a show; the page reflows as the strip loads. **R4.** Every
target's label predicts what opens: the name opens the show, the plate the move, the more line that move. "Scores" opens Scores; the
due line under it is its own 44 px target that opens the picks. A right chevron opens a page, a down chevron opens in place. Nothing
moves under the reader: a section's place holds a wordless plate of its height until its read is in, so Your shows' head keeps one y
at 1 s, 4 s and loaded. Targets 44 px, type 13 px or more.
**Citations:** Clark (2013) for conventions as predictions; Owsley (2011) for age-related visual decline.

**L4 Decision architecture.** The easiest path decides; showing beats describing. **R5.** The casual path is the hero: one tap from
opening to the move's editor, or none when the plate says "All set" with who's set and when it airs. The sweat's path is the bar's
Games: one tap to every game's place, each in white. A join shows its people (faces, "N playing") before the tap, never a promise in
words. The Games sheet's dots are exactly Home's due set (the hero's move, its more line, the strip's lead), no more, no fewer.
**Citations:** Pirolli & Card (1999) for scent predicting the next screen; Hertwig & Erev (2009) for showing over describing.

## 2. Home's first views (R6-R10)

**R6 Alex, mid-week.** *In:* the hero whole (ZT Survivor's art and name, "Tue 8 PM", the plate "EP 5 · Replace Carter · Couch Cup · Mon
8 PM", no faces since the move is his alone, a more line naming Pool Party); On TV whole, without the hero's show; the strip (lead "Scores"
over "This week's picks", the one dot under the hero; Eagles at Jets "Started"; a tile cut at the right edge); Your shows' head at y ≤ 600,
Below Deck's band whole, Survivor's cut at the edge. *Out:* a sport in the hero or its more line; "2 more moves"; "in N days"; "Ep 6"
beside "EP 5"; a dot on Survivor's band; "3 games", "1 live"; "Where everyone is"; a second yellow fill. *Eye:* 1 the art and "ZT
Survivor"; 2 the plate's yellow and "Replace Carter · Couch Cup"; 3 its lock and the more line, then down the page. *Five seconds:*
"Survivor's Tuesday; I replace Carter in Couch Cup by Monday, Pool Party wants me too; football's below." *Words* ≤ 65 (84 today).

**R7 Casey, shows only.** *In:* the hero (Survivor, "Tue 8 PM", the join plate "Join Lineup League" with its players' bare faces and "4
playing": yellow as her Home's one thing to do, no lock unless joining closes); On TV; Your shows' head at y ≤ 500, both bands whole
(Below Deck's "No game yet" and its small Start one, not yellow), the next head cut at the edge. *Out:* any sports token (R2); "Couch: 0
of 2 picked"; a dot or "due" on a join; the dashed Add row. *Eye:* 1 Survivor's art; 2 the yellow Join and its faces; 3 her two bands.
*Five seconds:* "Survivor's Tuesday and the couch has a game I can join; my two shows are here." *Words* ≤ 55 (75 today).

**R8 A brand-new couch.** *In:* the hero (the soonest show's art and name, "Start a game" in yellow); right under it one quiet 44 px
row, "Invite people" with the couch's code (ink or outline); On TV; Your shows. Following no show: the hero's place keeps its mass and
real pictures (shows from On TV's listings) with "Add your shows" in yellow, never an icon on an empty panel. *Out:* numbered steps,
any sentence, promises ("More shows up as..."), power rankings of one. *Eye:* 1 the art; 2 Start a game; 3 Invite and the code. *Five
seconds:* "We play games on our shows; I start one on Survivor and invite people." *Words* ≤ 35.

**R9 Episode night.** *In:* the hero (the show on air, its live tag, Watch along the one yellow with who's watching; an earlier
episode's results as one quiet line); On TV starting after the hero's show; the strip for people with sports, its live tiles' red rule
still. *Out:* a lock that has passed, a countdown, a second yellow (another show's move is the more line), a pulse anywhere but the
hero's live dot. *Eye:* 1 the art and live tag; 2 Watch along and its faces; 3 the results line. *Five seconds:* "Survivor's on now
and the couch is watching; I tap Watch along." *Words* ≤ 55.

**R10 Results waiting.** *In:* the hero ("Results are in", the yellow reveal plate, "then 1 move" quiet). *Out:* any result before the
tap: the band keeps the place you last saw ("Best 1st" as of your mark), no "+N", no winner's face or tick, no outcome in the feed, no
unseen final on the strip. Test: the first view before and after the results land differs only in the hero. *Eye:* 1 the art; 2
Reveal; 3 then 1 move. *Five seconds:* "Survivor's results are in; I tap to see them." *Words* ≤ 50.

## 3. The Games sheet's first views (R11-R12)

**R11 Alex.** *In:* the title; Your games: Survivor under its art (at least a matchup row's 100 px, so the show outweighs the team
fields below it, piece 3's R2): Couch Cup, Lineup League "T2" and Pool Party, a due row showing the dot, the move and its lock ("Replace
Carter · Mon 8 PM"), any other row the place in white (the spec's example gives Couch Cup "1st", but its move is due, so it gets the dot
too); NFL: This week's picks (dot, record), Eagles at Jets (Started), Cowboys at Giants (Tue 5:40 PM). Every one of these rows whole
(bottom ≤ 844, about 810 by the frames), with More and Join in's head at or under the edge. *Out:* a yellow fill, a kind as a name, "15
games", a row per question, a held score, colour bars. *Eye:* 1 Survivor's art; 2 the dots and white places down its rows; 3 the NFL
rows. *Five seconds:* "Couch Cup and Pool Party need me by Monday, I'm tied 2nd in Lineup League, the picks are due." *Words* ≤ 48 (61
today, none about his own games).

**R12 Casey.** *In:* the title; Join in: Survivor's art, then Couch Cup, Lineup League and Pool Party, each its name, a verb line of 5
words or fewer, bare faces with "4 playing" (one number) and "ask to join" where it asks, 12 words or fewer a row; the closed Sports row
(the word and its players' faces, a down chevron, no team colour, logo or time); Start a new game's head and Below Deck's row, the next
cut at the edge. *Out:* "Outlast", "Weekly Lineup", "Survival Pool" as names; "Pick who wins", a matchup, a team; a dot; yellow. *Eye:*
1 Survivor's art; 2 the three names and faces; 3 Start a new game. *Five seconds:* "The couch plays three games on Survivor I can join,
and I could start one on Below Deck." *Words* ≤ 50 (46 today; the verb lines add about 15, the sports rows lose about 12).

## 4. Where the spec's order fails perceptually, and the requirement instead (R13-R19)

- **R13** On TV never carries the hero's show (on a show's night its On now card would be the hero again, 150 px lower). A band's time
  repeating On TV's is the one repeat R1 allows, so a band keeps one form in every state (L2).
- **R14** The more line names the next move's game and never takes the "+N" form, "+2 · Tonight" included (R3).
- **R15** Faces on a plate for everyone's move, or on All set, are ticked; a join plate's faces are bare (R3).
- **R16** The strip's lead is two targets: its head opens Scores, its due line opens the picks (R4).
- **R17** A show whose move the hero names carries no dot on its band in that view (R3).
- **R18** The sheet's dotted rows equal Home's due set (R5), so Couch Cup's row is dotted.
- **R19** The cold read: with no sentence, a fresh reader predicts the plate, the more line, ticked faces, "Scores", "This week's
  picks", "Started 1:40 PM", "Best 1st", "T2", "No game yet · Start one", "ask to join", "4 playing", the closed Sports row, "Invite
  people", "All set" and "Results are in"; each wrong guess is a finding. The fixture's couch must not share a show's name (today "ZT
  Survivor 51" under the wordmark makes three Survivors in the view and clouds the five-second test).

## 5. The casual path and the sweat's

**Casual** (Joanna forgets, Andrew drives by): open, see the move in the hero, one tap to its editor; nothing due, no tap, since the
plate says who's set and when it airs. Everything under the hero can be skipped without missing a show move. **Sweat** (Conor
tinkers): each band's Best at a glance; one tap each to every game's place (Games), the scores (Scores' head), a matchup (a tile). The
sweat's data never crowds the casual path: no standings, records or counts in Home's first view beyond a band's Best.

## 6. Solution, the spec tested, the gap

**What meets R1-R5 together:** a hero that alone carries the yellow and names the game; sections under it in falling salience, sports
at rest; a token grammar of one meaning each (+N points, ticked faces made it, bare faces players, a dot your due move once); placeholders
holding each section's height; a Games sheet that is the sweat's one-tap ledger, its dots matching Home's due set. **Intent's spec**
passes R2 (shows keep the hero, sports never take it, the shield) and most of R4 and R5. It fails R3 three times (the +N form, the
faces, a band's repeated dot), R1 twice (two Ep numbers unless the season line drops its number; On TV repeating the hero), R4 once (the
lead tile) and R5 once (its Alex sheet without Couch Cup's dot). **The gap:** nothing yet fixes what +N, faces and the dot each mean
across Home, its sheets and the show's screens. That is the non-obvious work, and the cold read is its test.

## 7. Checks on the built page (step 4, once)

1. Words (the walker): Home, Alex 65, Casey 55, new couch 35, episode night 55, results 50; Games, Alex 48, Casey 50. Whole page: Alex
   2.2 screens or fewer (3.0), Casey 1.9 (2.7).
2. One yellow fill in each Home first view, none in the sheet; yellow dots in Home's first view, Alex 1 (the strip's lead), Casey 0.
3. Alex's hero bottom ≤ 360 and Your shows' head ≤ 600; Casey's head ≤ 500; a cut row at every first view's foot; Alex's sheet, the last
   NFL row's bottom ≤ 844.
4. Text: no sports token on Casey's Home or sheet; one "Ep" in the hero; "+" before a number only for points; no "in N days"; a show's
   name twice at most a view.
5. The slow filmstrip (`check-flashes.js --slow --frames`): Your shows' head at one y at 1, 4 and 10 s and loaded.
6. Results waiting: outside the hero, nothing in the first view changes when results land. 7. R19's cold read on the story's frames.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
