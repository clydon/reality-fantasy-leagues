# Home: PFD evaluation (Mode 1, step 4, once)

2026-12-19. One run of `perception-first-design:evaluate` on real 390 x 844 renders with real pictures: before
`.ui-atlas/stories/home-before/` (h-alex, h-casey, Alex's old All games page), after `home-after/`, the slow filmstrip
`home-slow/alex/`; first-view words from the walker's `walk-h-*.json`. Scored against [home-pfd.md](home-pfd.md)'s R1-R19 and its
checks 1-7. [home-shape.md](home-shape.md)'s deferrals (R15, R16, verb lines, a brand-new couch) count as unmet but known.
Read-only: the skill's HTML rebuild and insight log were skipped (this step writes only this file). **Frame timing:** the after
frames were shot 18:08-18:13, before 98559b14 (18:14: one Ep in the hero, no "+2" beside "4 playing"). Those two are scored as
seen and marked "fixed in code, re-shoot". Casey also plays ZT Extra (new-fixture.js: the ZT Extra couch, alex and casey).

## Score: 48 before, 64 after

| Layer | Before | After | The after in one line |
|---|---|---|---|
| L0 load | 50 | 66 | 4 blocks, 3 units under the name, 3.0 to 2.1 screens (Casey 2.7 to 1.8); but the words barely moved: 82/65 and 76/55 |
| L1 first impression | 62 | 72 | Key art is 33% of the view, one yellow fill, no band dot; the strip's team fields are still the loudest thing under the hero |
| L2 fluency | 45 | 64 | No "+N" more line, names not kinds, one phrase for Make it a game; "+2"/"+10" left on bands, "Mon 8:00 PM" has two meanings |
| L3 prediction | 42 | 55 | The plate names the game; but the slow load reflows (Your shows' head 508 to 587, the sheet's title 544 to 145) and the cold read guesses wrong |
| L4 decision | 40 | 62 | Games is now the sweat's ledger (T2 in white, dots); but its dots miss ZT Extra, so Home's due set and the sheet disagree |

Before = (50 x 1.5 + 62 + 45 + 42 + 40) / 5.5 = 48. After = (66 x 1.5 + 72 + 64 + 55 + 62) / 5.5 = 64. No caps: no layer is
under 40 and nothing is critical. The after sits between the mediocre (45-55) and good (65-75) anchors. If a re-shoot confirms
98559b14, L0 goes to 68 and L2 to 67, which puts the after at 66.

**Before, in brief.** Words: Alex 84, Casey 75. Alex's hero had two Ep numbers and two countdowns ("in 3 days", "in 2 days"), a dot
again on Survivor's band, and "2 more moves" counting football. The Games sheet had none of Alex's games (it opened on Start a new
game). Casey's sheet named kinds (Outlast, Weekly Lineup, Survival Pool) and showed a full team-colour Cowboys/Giants banner at 528-628.
The All games page had seven colour bars, an explaining sentence, "15 games", one row per question with held "–" scores, and a yellow
DUE MON fill. The lower half of its whole frame is a capture artifact (Home's page is stitched in).

## Context (Step 0)
- **Audience:** friends glancing between other things. Alex plays everything (a Couch Cup move due, NFL picks). Casey follows
  two shows and no sports. The bar: a grandma who can't open a PDF, no explaining sentences, shows first.
- **Intent:** one answer in five seconds (what my show needs next, and is the couch with me) and one tap to it. The sweat's
  ledger is one tap away.
- **Design system:** custom Tailwind tokens, Prime Time (key art; yellow means your move, white means yours). The Tailwind
  profile fits only loosely (about 60), so this is judged on general principles.
- **What works:** the hero is the thesis (art, name, airtime, plate). The cuts are real: You all watch's sentence card, The couch
  is watching, the dashed Add row, the foot and "Where everyone is" are gone. The Games sheet opens on Your games.

## Requirements: met, partly, unmet
| R | After | Evidence (frame, CSS y, words) |
|---|---|---|
| R1 | partly | Alex: 4 blocks (hero 70-350, On TV 362-450, strip 458-546, Your shows 587); plate and more line under the name; one Ep; no countdown; no sentence. Misses: words 82 (limit 65), Casey 76 (limit 55); "ZT Survivor" 3 times a view (couch line, hero, band); "Tue 8:00 PM" in the hero and on the band; Casey's "Ep 6" twice (fixed in code, re-shoot) |
| R2 | partly | The hero is 280 of 844 px (33%) and the EP tag is the one yellow fill in both views; no yellow in the sheets. Misses: the strip's BUF/KC fields are full blue and red at 458-546; Casey's "Open chat" is yellow text at ~828; Casey's page names "Eagles at Jets · Live" (On the couch, ~1240) |
| R3 | partly | The more line is not "+N"; dots: Alex 1 (on the more line), Casey 0; "Make it a game" reads the same on the band and in the sheet. Misses: band face counts "+2" (Survivor, both views) and "+10" (NFL); Casey's sheet "+2 · 4 playing" x3 (fixed in code); faces unticked (R15) |
| R4 | partly | The plate opens the move and Scores opens Scores (08-scores). Misses: the more line names Pool Party but opens Survivor's Tonight (sections.tsx:314); the plate's lock has no lock mark; the sheet's show rows have no chevron while its sports rows do; slow load: the hero placeholder is 126-456 (loaded 70-350), the Your shows head placeholder 496-520 (loaded 587), the Games door and couch line appear only when loaded, and the sheet opens at half height (title 544) then jumps to 145 |
| R5 | partly | The hero is one tap to the move; the sheet is one tap to T2. Misses: the sheet's dots {Couch Cup, Pool Party} against Home's {Couch Cup, Pool Party, ZT Extra} for Alex; {} against {ZT Extra} for Casey |
| R6 | partly | Everything "In" is there except the strip's "This week's picks" due line and dot (R16, known); everything "Out" is gone except "3 games" (kept at the user's own ask: an intentional deviation). Words 82 (limit 65) |
| R7 | partly | The hero shows a ZT Extra move, not the join, so the join plate is untested. "Couch: 0 of 2 picked" is shown (it's on the Out list). Head at 491, both bands whole, Make it a game a dark small action, no dashed row. Words 76 (limit 55) |
| R8 | unmet, known | No brand-new-couch frame; the Invite row and the Start a game plate are deferred |
| R9-R10 | untested | The story has no episode-night or results-waiting frame; check 6 was not run |
| R11 | partly | Your games comes first; Couch Cup and Pool Party are dotted with move and lock; Lineup League "T2" in white; rows whole (last at 655, limit 844); no yellow, no kinds, one row a matchup, no colour bars. Misses: the art is 64 px (a shape assumption; the limit was at least 100); the picks row has no dot or record; ZT Extra is absent; words 63 (limit 48) |
| R12 | partly | Join in names, art 100 px (263-363), "ask to join", Sports as one closed row with its count, no team colour, no dot; words 38 (limit 50). Misses: verb lines (known); "+2" beside "4 playing" (fixed in code); the Sports row has no faces |
| R13 | met | On TV shows Traitors and Below Deck in both views, never Survivor |
| R14 | met | "Also Pool Party and 1 more", no "+N". The "1 more" is ZT Extra, unnamed (finding 1) |
| R15, R16 | unmet, known | No ticked faces; the strip's lead is one target |
| R17 | met | No dot on Survivor's band (before: one at ~770 on Alex's, ~660 on Casey's) |
| R18 | partly | Couch Cup is dotted (the case R18 names); ZT Extra is missing for both people (finding 1) |
| R19 | unmet | home-cold-read.md, wrong or unsure guesses: "Mon 8 PM" as a deadline, "1 more", "Couch: 0 of 2 picked", "T2", "Best 1st", "Who wins · 4 more", "ask to join" on one row only, the couch line read as a show filter (the fixture's couch is still named "ZT Survivor 51") |

**Checks:** 1 words fail (Alex 82/65, Casey 76/55, Alex's sheet 63/48; Casey's sheet passes at 38/50); page heights pass (Alex 2.1 of 2.2,
Casey 1.8 of 1.9). 2 passes. 3 passes (hero bottom 350, heads 587 and 491, Alex's last sheet row 655). 4 partly: Casey's view has no
sports token but her page does, Casey's Ep appears twice, "+N" remains on the bands, the show name appears 3 times. 5 fails. 6 not
run. 7 done (findings).

## Findings by severity (each fix stated as a requirement)
**Major**
1. **Two couches, two due sets** (L4, L3; R5, R18). Casey's only move, "Pick who stays · ZT Extra", is a game her Games sheet never
   lists. Alex's "and 1 more" is the same ZT Extra pick, undotted, so his sheet shows two dots for three moves (cold read 2 and 6).
   *Requirement:* every move Home counts, on the plate or the more line, has a dotted row in the sheet's Your games, whichever couch
   it is on, with that couch named once. The dot count matches Home's due set in every state, couch switches included.
   *Why:* Pirolli & Card 1999, scent that ends nowhere; Thaler & Sunstein 2008, the easy path has to exist.
2. **The word budgets missed** (L0; R1, R6, R7, R11). The cuts took words off the page (2.1 and 1.8 screens) but not out of the
   view: Alex went from 84 to 82, Casey from 75 to 76. *Requirement:* Alex at most 65, Casey at most 55, Alex's sheet at most 48.
   The cut comes from repeats in one view: "Tue 8:00 PM" on the hero and band; "Mon 8:00 PM" twice; "ZT Survivor" 3 times; BUF and
   KC beside their own logos. *Why:* Cowan 2010; Sweller 1988 (repeats are extraneous load).
3. **The slow load reflows** (L3; R4, check 5). The 1, 4 and 10 s frames are one wordless layout whose geometry isn't the loaded
   one. Your shows' head moves 508 to 587, On TV and the strip appear between, the bar gains Games and the couch line, and the
   sheet's title jumps 544 to 145. *Requirement:* every placeholder has the size and y of what replaces it; the bar's Games door is
   there from first paint; the sheet opens at its loaded height. *Why:* Clark 2013, every jump is a prediction error.
4. **The plate's lock reads as an airtime** (L2, L3; R1, R6, R19). "Couch Cup · Mon 8:00 PM" sits under "TUE 8:00 PM" with no
   lock mark, and Below Deck's band uses the same "Mon 8:00 PM" for an airing (cold read 1, the reader's top finding).
   *Requirement:* a lock has one form of its own everywhere, never an airtime's form, so R6's third look ("the lock") has
   something to land on. *Why:* Reber & Schwarz 1999; Wertheimer 1923 (one look for two meanings groups them as one).

**Minor**
5. **The strip outshines On TV** (L1; R2). BUF and KC are at full team colour at rest. This is known: the brief left the strip's
   look untouched, so it carries into the next round as R2 written. (Lindgaard 2006)
6. **"+N" left on the bands** (L2; R3): Survivor's "+2" and the NFL's "+10" (cold read 14: "4+10 doesn't match 12 games").
   *Requirement:* an overflow is said in words or not at all.
7. **Casey's page names a sports game** (L1; R2): "Riley is watching Eagles at Jets · Live". This is an *unclear deviation*: the
   user's 2026-12-06 rule keeps "X is watching" presence on the hub. Whether that names the matchup for someone with no sports is
   a choice for the user.
8. **"Couch: 0 of 2 picked"** (L2; R7, R15) reads two ways (cold read 5). *Requirement:* who is done shows as ticked faces, or not
   at all.
9. **Jargon tokens** (L3; R19): "T2", "Best 1st", "Who wins · 4 more". *Requirement:* each one passes the cold read on its own.
10. **A second yellow in Casey's view** (L1; R2): "Open chat" at ~828. *Requirement:* yellow only on the view's one due thing.
11. **Chevrons are inconsistent** (L3; R4): the sheet's show rows have none and its sports rows do (cold read 15).
12. **Explaining lines low on the page** (L0, the user's bar): "Who leads every stat, up to where you are" and "The story so far, up
    to where you are". The feed also repeats "added Below Deck 13" 4 times, Alex's own included (joining them is deferred).

## Top 3 fixes
1. Finding 1 (L4 and L3): L4 about +10, L3 about +3.
2. Finding 3 (L3): L3 about +8.
3. Finding 2 with 4 (L0 and L2): L0 about +8, L2 about +4. Together they reach about 72, the good anchor.

## The five-second test, read off each after frame
- **Alex, Home:** "Survivor's Tuesday at 8. I replace Carter in Couch Cup, by Monday (?); Pool Party and one more thing too;
  football's below." The target, except the lock is a guess and "1 more" is unknown.
- **Alex, Games:** "Couch Cup and Pool Party need me, I'm T2 in Lineup League, and three football things, none flagged." The
  picks aren't due as far as it shows, and the third move isn't here.
- **Casey, Home:** "Survivor's Tuesday; I pick who stays in ZT Extra; 'Couch: 0 of 2' something; my two shows are here." Clear
  for a move, but ZT Extra can't be found again.
- **Casey, Games:** "Three Survivor games I can join (Couch Cup asks first), sports folded away, and I could start one on Below
  Deck." Met, apart from the verb lines.
- **Slow, 1-10 s:** "Loading your couch…" over grey blocks. It's calm, then the whole page reshuffles when it lands.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
