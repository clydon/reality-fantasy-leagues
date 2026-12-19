# Home's round (piece 4), step 4: Impeccable's critique, 2026-12-19

Method: dual-agent (A: design review · B: detector), isolated, synthesized once, on the real 390 x 844 frames in
`.ui-atlas/stories/home-before/` and `home-after/` (Alex, Casey) and the slow filmstrip `home-slow/alex/`. Targets
`src/new/screens/home.tsx` (with `hub/sections.tsx`, `hub/bands.tsx`, `hub/scores-strip.tsx`) and the Games sheet
`src/new/couch/start-game.tsx`. No code edited. **The frames predate** 98559b14 (one Ep in the hero; up to five faces, so "+2 · 4
playing" goes) and edits uncommitted in the tree as this was read (the more line counted by game, "Locks Mon 8:00 PM", "tied 2nd", a
chevron on every sheet row, a Sports head, "Your 5 picks"). What those answer is marked *(in flight)*; re-shoot before the fix batch.
The story covers mid-week only: R8 (a new couch), R9 (episode night) and R10 (results waiting) are unrendered.

## Score: before 20/40 → after 26/40 (both Acceptable; after near Good)

| # | Heuristic | Before | After | Key issue (after) |
|---|---|---|---|---|
| 1 | Visibility of status | 2 | 3 | The plate names the game, the sheet a dot or place per game; Casey's own game is in the hero, not the sheet |
| 2 | Match with the real world | 2 | 3 | Own names, sports words; left: Join in's names say nothing, "T2", "Best 1st", "Who wins · 4 more", "Week 3" |
| 3 | User control | 3 | 3 | Every level is a sheet with Back, X and swipe; the old All games address opens the sheet |
| 4 | Consistency | 1 | 2 | Held games "Started" on the strip, "Under way" with a live dot in the sheet; one move phrased two ways |
| 5 | Error prevention | 2 | 2 | Naming the game stops a move in the wrong one; dropping "Due" makes the lock missable *(Locks in flight)* |
| 6 | Recognition over recall | 2 | 3 | Your games and places one tap away (before: two taps, 409 words, six rows for one matchup) |
| 7 | Flexibility and efficiency | 2 | 3 | The hero is the casual path, the bar's Games the sweat's ledger; no Games door while Home loads |
| 8 | Aesthetic and minimalism | 2 | 3 | 3.0 → 2.1 screens (Casey 2.7 → 1.85); first views as wordy as before (82 and 76 words) |
| 9 | Error recovery | 2 | 2 | "Couldn't load your couch / Try again" exists, unexercised; a slow load shows another page's skeleton |
| 10 | Help | 2 | 2 | Nothing contextual; the verb line meant to replace the kind's name in Join in was deferred |

**Specificity: authored.** The show's key art as the hero's field, the broadcast tags on the forward slant, faces riding each show's
viewing ruler, team fields on the strip: not category stock. Generic patches: three identical stadium photos on Your games' sports rows,
More on the couch's grey icon list, and a loading skeleton shaped like a page that no longer exists.

**Detector (B):** `impeccable detect` over home.tsx, start-game.tsx and the 18 hub and couch files they render: 0 anti-patterns, 1
advisory, a false positive (`hub/guide.tsx:542`, `#000` in a gradient used only as a mask). Browser overlay skipped: no dev server on
:3000. The detector reads no words, order or state, which is where every finding below lives.

**Cognitive load:** before 6 of 8 checks fail (the move without its game; nine sections; games in two places; All games' 15 rows; two
buttons per card; "Replace Carter" in which game?). After 3: working memory ("EP 5" under "TUE 8:00 PM", an unnamed "1 more", three
opaque game names), hierarchy (the strip outshines On TV), grouping (sports rows under Survivor's art, *Sports head in flight*).

## What works
- **The cuts are the design.** Four sections and every explaining sentence gone; Below Deck one band, not three appearances; the 300 px
  "You all watch" card is a dark "+ Make it a game" on its band, one phrase with the sheet's; "+ Add" in the head, no dashed row.
- **The sheet is the ledger.** Alex's Survivor games under the show's art, each its own name, a dot with the move and lock or his place
  in white (04-games); six question rows on Eagles at Jets became one; Casey's sports fold into one closed row; the old address opens it.
- **Shows keep the hero, and it names the game** ("Replace Carter · Couch Cup"), no countdown, no second dot on Survivor's band (R17).

## Findings, ranked (one batch)

**[P1] Alex's hero pairs the airtime with the wrong episode and hides the lock** (h-alex/01-home; `sections.tsx` UpNext's season line
and plate line). With "Ep 6" off the season line (R1), "TUE 8:00 PM" sits straight over the yellow "EP 5", so the card reads "Ep 5 airs
Tuesday", and "Couch Cup · Mon 8:00 PM" without "Due" reads as another airing (Below Deck's is Mon 8 PM in the same view). Before said
"Due Mon 8:00 PM". The cold read (home-cold-read.md) found the same first. *Fix:* the head's time keeps its own episode, and the plate
says its lock as a lock (*in flight*); what the tag then says is choice 1.

**[P1] Casey's move is in a game the Games sheet never lists** (h-casey/01-home vs 04-games; `start-game.tsx` YourGames reads the
couch's games only). The hero sends her to "ZT Extra", a game of her own; her sheet has no Your games at all, so the "every game you
play, one tap" promise (R5) and R18 fail for the shows-only persona. "Couch: 0 of 2 picked" (on R7's Out list) survives on that plate,
reads two ways, and makes ZT Extra look like the couch's. *Fix:* Your games lists every game you play on your shows, dotted when due
(choice 2 for where); the plate's line is the game's name alone until ticked faces arrive (R15).

**[P1] Join in names three games and says nothing of any** (h-casey/04-games; JoinIn). The rename took away the only words saying what
each asks (Outlast, Weekly Lineup, Survival Pool), and the verb line Intent paired with it was deferred: three identical rows of faces
and "4 playing", "ask to join" on one only. A regression on exactly Casey's decision. *Fix:* ship the verb line now, the gallery tile's
own (five words or fewer, "Pick who stays each episode") under the name; each row says what its tap does. It is the name rule's other
half, not polish.

**[P1] Start a new game leads with sports and says held games are on** (h-alex/04-games-s1). On now & soon's full-colour logo cards with
red "Under way" dots, then Your teams ("Eagles at Jets · On now"), Your shows third. Intent puts shows first; the held rule says
"Started" and the kickoff, never on or over, and the strip says "Started 1:40 PM" for the same games. *Fix:* Your shows first (Below Deck
· Make it a game), sports after and at rest; a held game reads "Started 1:40 PM", no live dot; "A game on the rest of it" names its game.

**[P2] The first views are no quieter** (walk counts: Alex 82 words, budget 65, before 84; Casey 76, budget 55, before 75; Alex's
sheet 63, budget 48). The cuts were below the fold, and the shorter page lifts On the couch into Casey's view. The hero's show says
itself again on its band ("Ep 6 · Tue 8:00 PM"), and the fixture couch "ZT Survivor 51" makes a third Survivor. *Fix:* Casey's count
goes (above); the band is choice 4; rename the fixture's couch (R19) so the count is honest.

**[P2] The Scores strip outshines On TV** (h-alex/01-home; R2). Navy and red washes with full-strength logos between On TV's muted cards
and Your shows: Alex's second look lands on football. The shape kept the strip's look; PFD's R2 asks fields at rest and logos a step
down. *Fix:* rest-depth fields, logos at the step-down DESIGN gives a logo that isn't yours; only your pick lit (KC's white underline).

**[P2] A slow Home is another page** (home-slow/alex). For 15 s: "Loading your couch…", a 330 px block (the hero is 280) and two tall
posters; no On TV or strip; Your shows' head lands about 90 px lower when the read arrives (PFD check 5 fails); the bar has no Games
door or couch line until then. The Games sheet opens at half height with two slabs, then jumps about 400 px. *Fix:* a wordless skeleton
in Home's shape (hero 280, On TV, the strip's 88 only for people with sports, two band plates); the Games door from first paint; the
sheet at its final height with row placeholders, Your games' dots drawn at once from Home's moves.

**[P2] On the couch says one thing four times** (both 01-home-whole): "Casey / Jordan / Riley / Alex added Below Deck 13", the viewer in
the third person, then "Show 2 more": now the page's largest block. *Fix:* join same-kind lines ("Jordan, Riley and you added..."),
yours as "you" or left out.

**[P2] The guide's week is wrong** (h-alex/06-guide): Bills at Chiefs "Week 3" beside Eagles at Jets "Week 12" on one day; a team
season's game number read as the week, wrong after any bye. *Fix:* the league's week from the event.

**[P3]** Your games' sports rows: three identical stadium photos (the two teams' marks instead); "T2", "Who wins · 4 more", missing
chevrons *(in flight)*. The more line names Pool Party but opens Survivor's Tonight (R4: open that move). "+2" on band rulers and "+10"
on the NFL band against R3 ("+N" is points); Faces counts players once only up to five (`ui/bars.tsx`: at six, "+2 · 6 playing" returns).
"Best 1st" on a band is jargon ("1st"). Pool Party's move is "Pick who stays" on Tonight, "Make your episode 6 pick" in the sheet; Tonight
and Episodes still say "Replace Carter · Pick who stays" with no game name (09-show, 12-episodes). "Zt Scf's whole schedule" re-cases a
name (08-scores). More on the couch's 7-word sublines explain ("You lead the couch" is the right kind). The band's gamepad is unlabelled.

## Persona red flags
- **Alex:** "and 1 more" names a move the sheet's two dots can't account for *(in flight)*; the more line opens Tonight, not Pool Party;
  Start a new game opens on football; on a slow phone no Games door for 15 s.
- **Casey:** her game is missing from Games; Join in offers three names she can't tell apart; "Riley is watching Eagles at Jets · Live"
  is sports and a live state in her Home (choice 3); she reads herself as "Casey added".
- **A grandma, first time:** "Season 51", "EP 5", "TUE 8:00 PM" and "Mon 8:00 PM" in one card; "T2", "Best 1st", "+2", the strip's eye,
  the gamepad; "ZT Survivor 51 ⌄" reads as a show filter, not the couch.

## Choices the rules don't settle
1. **The plate's tag when the move is an earlier episode's** (Ep 5's replacement, Ep 6 airing Tuesday). (a) The head keeps "Ep 6 · Tue
   8:00 PM", the tag says the lock's day ("Mon"): one Ep, the airing's, bending Intent's "the tag is the episode"; (b) the tag stays
   "EP 5" and the head drops the airtime while a move is due. Recommended: (a).
2. **A game outside the couch** (Casey's ZT Extra): (a) in Your games by show, marked "just you"; (b) a "Just you" group at the end of
   Your games; (c) the sheet stays the couch's, the hero and the show's Games tab its only doors. Recommended: (a).
3. **Sports presence for someone with no sports** (Intent's open question 1): (a) hide it (Intent, PFD R2 and check 4); (b) keep it as
   built (the user's 2026-12-06 shield kept presence as the way in); (c) "Riley is watching football", no matchup, no live state.
4. **The hero's show's own band in the same view** (R1 "a fact once per view" against R13 "a band keeps one form in every state"):
   (a) unchanged; (b) it drops its airtime line while that show is the hero; (c) it moves to the end of Your shows while it is.
5. **Yellow links** ("Open chat", a second yellow in Casey's first view): DESIGN lets chyron-line be a link, its One Move Rule says two
   yellow things mean one is wrong. (a) keep; (b) Home's links in the ink as small actions, the hero's tag the only yellow in any view.
6. **Your games' show head** (the shape's 64 px so Alex's rows fit, against R11's 100 px so the show outweighs the sports rows under it).
