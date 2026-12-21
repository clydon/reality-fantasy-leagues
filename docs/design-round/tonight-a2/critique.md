# Tonight · A 2.0: the Impeccable critique

DEGRADED: single-context. This was an isolated assessment of 55 rendered frames only (`.ui-atlas/ti/a2/check/`, 390 px). The detector
(Assessment B) needs markup or a live page, and the brief ruled both out, so there is no deterministic scan and no overlay. The
`.impeccable/critique/` snapshot and its trend weren't written because the brief allowed only this file.

Mode: Operate (a glance and a move on a phone in a dark room). World: Prime Time (DESIGN.md).

---

## 1. Design health score (Nielsen)

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Visibility of system status | 2 | The answer line ("EP 9 · WED 8 PM", "In 6 days · Watched Ep 8") and the couch on the strip are excellent. But every open drill-down (Box score, Last week's answers) shows an empty panel, and the edge pill sits over the wrong episode. |
| 2 | Match between system and the real world | 3 | It uses the show's own words (Players, Cast, Round Table, Sole Survivor) and times in words. The standout boxes speak in stat-category language ("Was promoted or appointed to a leadership…"). |
| 3 | User control and freedom | 3 | Drill-downs open and close in place, the pager has arrows and numbers, "swipe back" is said, and the strip and pager move together. Nothing traps you. |
| 4 | Consistency and standards | 2 | One person has two names in one card (Danny/Kilby). The same two people finish in different places across viewers. A merged cast is shown in tribes for one viewer and as one wall for another. Tribe colours change between frames. The finale card has no Box score. |
| 5 | Error prevention (spoilers) | 3 | Boxes past your mark are empty outlines, friends ahead show as faces only, and trivia says "nothing past where you are". Strong. The pill showing a person whose episode is on screen is the one slip. |
| 6 | Recognition rather than recall | 3 | Dates sit under the boxes and names under every face. The edge pill's bare number ("8", "6") makes you recall what it counts. |
| 7 | Flexibility and efficiency | 3 | A casual reader finishes in the first view. The data lover has Box score, Stats, All N stats and trivia answers, and a tap on a box jumps to its card. |
| 8 | Aesthetic and minimalist design | 3 | The first view is focused and broadcast-grade. In four situations it states the departure twice, and the long tail has three kinds of bar colour with no key. |
| 9 | Error recovery | n/a | No failure state is drawn. |
| 10 | Help and documentation | 2 | Help is mostly not needed. Where it is (what the pill counts, what a bar's colour means, "Winner crowned below"), nothing explains it. |
| **Total** | | **24/36** | **67%: Acceptable, at the top of the band.** Most of the deductions are rendering and data defects, not structure. |

### Design specificity

This page is authored for this product, not interchangeable with any other app:
- The show's art carries the answer.
- The couch's own faces stand on the episodes they've reached.
- Departures stack by count (one face, two split, "3 out").
- Tribe colours run along the photo feet, and each show uses its own words.
- The crowned final order reads as a broadcast's end card.

The structure is the strongest yet for this tab. Its weaknesses are fidelity (empty drill-downs, data that disagrees with itself) and the strip's edge cases.

### Cognitive load

The first view holds the four chunks first-view.md budgets for (answer, strip, couch, move). Checklist failures:
- **One thing at a time:** the departure is said twice in one view.
- **Working memory:** the pill's bare number.

That is 2 failures of 8: moderate. Below the fold the page runs nine sections, but each one is a single chunk with its own head, so scrolling is easy.

### Emotional journey

- **Peak:** the finale (complete-first). "THE SEASON'S OVER" leads into the crowned "SHARONDA COX · Outlasted 20", and it lands.
- **Weak end:** the long tail closes on Stats and an "All N stats" button, with no closing beat.
- **Valley:** opening Box score or last week's answers and finding a blank panel. That is the data lover's reward, and it's empty.

---

## 2. Findings, by severity

### P0

**P0-1. Box score and Last week's answers open onto an empty panel.**
- **Frames:** pre-box, after-box, after-casey-box, traitors-box, below-deck-box; pre-trivia, after-trivia, after-casey-trivia, complete-trivia.
- **What's wrong:** In every frame the chevron turns, the panel grows by about 200 px, and nothing is drawn in it: no winners, no moments, no questions. For the data lover, these two drill-downs are the reason to scroll. If this is a capture-timing artifact (content fading in after the height animates), it still fails: the panel must never grow before its content exists.
- **Fix:**
  - Render the content with the expand, not after it. Animate the height from the measured content, with the rows visible from the first frame and their stagger at most 150 ms.
  - Draw a skeleton or a "Loading…" row while loading.
  - If an episode has no box score, say so in one line and don't grow the panel.
  - Re-capture all nine frames with the content showing.

### P1

**P1-1. One person, two names, in the same card.**
- **Frames:** after-first, after-whole-1, after-box, after-casey-first, after-casey-whole-1, after-casey-box.
- **What's wrong:** The strip says "Kristin & Danny", the headline "KRISTIN AND DANNY OUT", and the rows "Danny Kilby". The sentence directly under the headline says "Kristin and Kilby Were Voted Out Together". A reader who glances counts three people out.
- **Fix:** Take every name on Tonight from one display-name source: the first name in caps headlines and boxes, the full name in rows. Rewrite the episode's sentence through the same name map, or drop the sentence when it names someone by a different form.

**P1-2. The same episode gives two finishing orders.**
- **Frames:** after-whole-1 vs after-casey-whole-1; after-whole-2 vs after-casey-whole-2.
- **What's wrong:** As the player, Danny Kilby is 11th and Kristin Flickinger 12th. As the watcher, Kristin is 11th and Danny 12th, and Gone's order flips to match. A double boot's places come from one source of truth. Two viewers comparing screens on the couch will see different answers.
- **Fix:** Resolve places once per season, not per viewer. On a shared exit (a double boot on one vote), show the tie ("11th–12th") or order the rows by the source's order. Make both viewers read the same rows.

**P1-3. A merged cast is drawn in tribes.**
- **Frames:** after-casey-whole-2, after-casey-trivia.
- **What's wrong:** The watcher's "10 LEFT · After Ep 8" splits into TOKA 6 / SAVU 4, while the recap above says "The merged castaways competed in pairs". The player's frame for the same night (after-whole-2) shows one wall. Tribe colours also change between frames: Toka is yellow in pre-whole-2 and teal in after-casey-whole-2, and Savu is purple, then orange.
- **Fix:** Read the roster's grouping from the season's state at the viewer's mark, the same for players and watchers. After the merge, show one wall with the merged tribe's foot. Fix each tribe's colour to the tribe, not to the render.

**P1-4. The strip's edge pill cuts "Earlier" to "ier" and holds someone whose episode is on screen.**
- **Frames:** traitors-first, traitors-whole-1, below-deck-first, below-deck-whole-1.
- **What's wrong:** The left pill reads "‹ [face] ier": the "← Earlier" cue is clipped behind the pill, and there is no number. Jordan is on Ep 9 (Traitors) and Ep 4 (Below Deck), and both boxes are visible in the same view, yet Jordan's face is in the off-screen pill instead of standing on the box. It is wrong in the first view, the page's most-read place.
- **Fix:**
  - Draw a pill only for people whose episode's box is fully off screen. Anyone whose box is visible stands on it.
  - Never lay the pill over the "← Earlier" cue: either show the cue or show the pill, never both.
  - Give the pill text, not a bare count: "Ep 9 ›" beside the face.
  - Give it a 44 px tap height. Today it's about 26 px.

### P2

**P2-1. The departure is said twice in the first view.**
- **Frames:** pre-first, after-first, after-casey-first, traitors-first.
- **What's wrong:** The strip's focused box shows "Rob & Patt", "Kristin & Danny" or "Joe & Ben", and the card's caps headline ("ROB AND PATT OUT") sits in the same view. That breaks first-view.md's R5 ("the recap card starts below the fold, so the departure isn't said twice in one view"). Below Deck and complete get it right, by accident of height.
- **Fix:** Let only the "LAST TIME" head and the card's top edge show in the first view. Push the card down (more air under Watch along) or open the card at its meta line. Alternatively, collapse the headline in the first view and reveal it on scroll.

**P2-2. Standout boxes carry three lines of tiny text, cut with an ellipsis, in stat-label language.**
- **Frames:** below-deck-ep1, below-deck-first.
- **What's wrong:** "Rainbeau · Was promoted or appointed to a leadership…" and "Jessenia · Performed an entertainment act for charter…" are cut. "Kerry · Accompanied charter guests on an excursion" fills the box. The text is about 10 px on a photo scrim, hard to read in the dark, and it is the stat's name, not the moment. The spec's own example is "Fraser · Fired a deckhand".
- **Fix:** Give each moment a short form of three words at most in sentence case ("Promoted to lead", "Defended the crew"), at 12 px or more, on one line. If no short form exists, show the name alone and put the moment in the card.

**P2-3. The edge pill reads as an episode marker.**
- **Frames:** after-ep1, after-casey-ep1, complete-ep1, traitors-ep1, below-deck-ep1.
- **What's wrong:** Swiped back to Ep 1, the "8 [faces] ›" and "6 [face] ›" pills float directly above Ep 3's and Ep 4's boxes. Their position says "the couch is on Ep 3", and their text says 8.
- **Fix:** Dock the off-screen pills to the rail's right end, outside the box columns, with "Ep 8 ›" text (as in P1-4). Tapping one scrolls the strip there.

**P2-4. The Games tab breaks the One Big Number rule and mislabels a tie.**
- **Frames:** pre-games, pre-games-whole-1, after-games-whole-1, complete-games-whole-1.
- **What's wrong:**
  - Five cards each lead with a score-face line ("Tied 1st", "2nd · final"). Five lead numbers make none of them the lead.
  - Rivals reads "3rd · 18.5 points · 0 behind Jordan": no points behind, yet a place below. That is a tie, and it should say "Tied 2nd".
  - "tied with Riley and Jordan and Sam" should read "tied with Riley, Jordan and Sam".
- **Fix:**
  - Set each card's place in `type-num` (22 px), not `type-score`. Keep the score face for at most one line on the tab: the game where you lead, or none.
  - Compute "Tied" from equal points.
  - Join names as a list.

**P2-5. The watcher's Games tab points at a door that isn't there.**
- **Frames:** premiere-games, after-casey-games, traitors-games, below-deck-games.
- **What's wrong:** "Start one, or join the couch's." The couch's five games (listed for the player in after-games) aren't shown, so there is nothing to join.
- **Fix:** List the couch's open games under the line, one row each with a Join button. Or drop "or join the couch's" when none is joinable.

**P2-6. The trivia plate has two answer doors.**
- **Frames:** after-casey-whole-2, complete-whole-2, complete-trivia.
- **What's wrong:** Once played, the plate shows "Answers ›" (this week's) and the row "Last week's answers · You got 0 of 2". Two buttons labelled with the same word lead to different weeks.
- **Fix:** Rename the button "See this week's" or fold both into one row, "Answers: this week · last week". Keep one control per meaning.

**P2-7. Small muted labels on the dark ground.**
- **Frames:** after-whole-2, after-whole-3, traitors-whole-2, all Stats blocks.
- **What's wrong:** The Gone faces' "Ep 8" (about 10 px, italic, muted grey) and the Stats ranks "1st / 2nd" (about 10 px, italic) sit below the 13 px small-line floor and are likely under 4.5:1 for their size.
- **Fix:** Use `type-small` (13 px) in Night Muted (#9aa4b8) for the Ep label under Gone faces. Set the ranks at `text-num-row` 15 px.

### P3

- **Episode sentence casing varies.** Survivor and Below Deck sentences are Title Case ("Rob Quit, Patt Was Blindsided"; "Chef Moe Defended the Crew on Their Night Off"), while Traitors' is sentence case. spec.md asks for sentence case. Normalize it at display time. (pre-whole-1, after-whole-1, below-deck-whole-1, traitors-whole-1)
- **The finale card is missing pieces.** It has no Box score row and no sentence, unlike every other card. Give it the same anatomy, or say on purpose why not. (complete-whole-2)
- **The finale box reads as a placeholder.** "FINALE · Winner crowned below" is chosen to keep the winner to one appearance, which is right. A crown and "Finale" alone would say it without a sentence pointing down. (complete-first)
- **The premiere strip has no dates under EP2 to EP4, and its roster isn't grouped by tribe.** spec.md asks for the castaways by tribe before the premiere, and there are no tribe feet. (premiere-first, premiere-whole-1)
- **The recap pager's left peek shows fragments.** A red sliver, a stray "E", ellipses and a chevron of the previous card sit at the left edge. Fade the peek to the card's edge, or show a clean edge with no content. (every *-whole-1)
- **"Add your GIF" is a dashed box.** The user dislikes dashes. If the GIF slot needs to read as empty, use a quiet outlined row like "Talk about Episode N". (pre-whole-2, after-whole-2, complete-whole-2, traitors-whole-1, below-deck-whole-1)
- **Stat bars use mint, grey and ember with no key.** Best on the night uses grey. If colour encodes good, neutral and setback, say so once in the Stats head, or use one bar colour and let the stat's name carry the meaning. (all Stats blocks)
- **A meta line breaks a date in two.** "· Thu / Nov 12" splits across lines. Keep the date unbreakable. (traitors-first, traitors-box)
- **Traitors' stats columns misalign.** A three-line stat label pushes the left column's rows below the right's. Give both labels the same reserved height. (traitors-whole-2)
- **Labels are written two ways.** The strip says "EP1" and the page says "Ep 1"; the due strip says "8:00 PM" and the answer line "8 PM". Pick one form. (due strip: the app's own, spec "unchanged")
- **The due strip's second row is unclear.** "Waivers close Wed 6:29 PM" pairs with "See picks", and "· +1 MORE" hides what the other item is. This is the app's strip, so it's noted rather than scored. (pre-first)
- **Small tap targets.** The pager's page numbers sit about 36 px apart, and "Read it all" and "Watched Ep 8 ›" are about 20 px tall. Give them 44 px hit areas. (all *-whole-1)
- **The roster wall's faces aren't smaller than Gone's.** The spec says "small greyed faces" for Gone, but they're the same 66 px as the roster's. (after-whole-2)
- **Out of scope:** the reused Games-tab header contradicts Tonight on Below Deck. It says "You finished it · Season over" (below-deck-games) while Tonight says "EP 6 · MON 8 PM · Watched Ep 5".

### Persona red flags

- **Sam, two behind:** the strip's spoiler handling holds, with outlined future boxes and friends ahead as faces only. But the pill (P1-4, P2-3) puts faces in places that make Sam doubt which episode the couch is on.
- **Casey, the watcher:** gets tribes after the merge (P1-3), different places from the couch (P1-2), and a Games tab that says "join the couch's" with nothing to join (P2-5).
- **The data lover:** both drill-downs are empty (P0-1), and the stat bars' colours carry unexplained meaning.
- **A first-timer on Below Deck:** standout boxes are cut mid-phrase in tiny type (P2-2), and "ier" is the first word they meet on the strip (P1-4).

### What's working

- **The answer line.** "EP 9 · WED 8 PM" at title size, then "In 6 days · Watched Ep 8 ›", answers the glance in one fixation and never shows a bare clock on Tonight.
- **The strip's encoding.** One face, two split down the middle, a red foot for leaving, a lit next box with its day and time, and empty outlines past your mark. It reads as quantity at a glance and stays spoiler-safe.
- **The final order.** The crowned winner, finalists by place and everyone else greyed in order make a true end card. "You won 1 of your 5 games" closes the player's season in one line.

---

## 3. The defect check

| Defect | Present? | Where |
|---|---|---|
| "By -2.5 points" | No | Not in any frame |
| Finishing places in the wrong order (5th before 4th) | No | Every card and the final order run in ascending order (pre-whole-1: 18th, 19th; complete-whole-2: 4th, 5th; complete-whole-1: 4th … 21st). The *contradiction* between viewers is P1-2. |
| "The season so far" on a finished season | No | complete-whole-3 says "The whole season" |
| "No write-up for this one yet" | No | complete-whole-2's finale card simply has no write-up |
| Tribe groups beside a merged recap | **Yes** | after-casey-whole-2, after-casey-trivia (TOKA 6 / SAVU 4 under a recap saying "The merged castaways") |
| A person named differently across screens | **Yes** | after-first, after-whole-1, after-box, after-casey-first/whole-1/box: "Danny" (strip, headline, rows, Gone, Games) vs "Kilby" (the card's sentence) |
| A cut/truncated name ("Rainb…") | No (names) | Every name is whole ("Rainbeau" in below-deck-whole-2). Other text is cut, though: "ier" (traitors-first, below-deck-first) and ellipsised moments (below-deck-ep1). "Arisa & Le" in traitors-ep1 is the rail's peek, clipped by the screen edge, not an ellipsis. |
| The same game listed twice on the Games tab | No | Five distinct games in pre-, after- and complete-games-whole-1 |
| Text like "T +5 to +5 vs Sam" | No | Not in any frame |
| A bare countdown like "3:01:36" | **Yes, outside the redesign** | premiere-games and premiere-games-whole-1 ("Ep 1 · Wed 8:00 PM · 3:01:13"), pre-games and pre-games-whole-1 ("Ep 4 · Wed 8:00 PM · 3:01:02"). These are in the Games tab's reused production header row. Tonight itself says "in 3 hr 1 min". |
| "Watch along the premiere" | No | premiere-first reads "Watch along · Opens at 8 PM, with the couch" |
| A winner's card twice in one first view | No | In complete-first the strip's finale box shows no face ("Winner crowned below") and the final order's card appears once. "SHARONDA WINS" is below the fold (complete-whole-2). |

---

## 4. Top three fixes, in order

1. **Make the drill-downs show their content** (P0-1). Box score and last week's answers must render with their rows as they open, with a loading row or a one-line empty state, never a blank panel that grows. Re-capture the nine frames.
2. **One person, one name, one place, one roster for every viewer** (P1-1, P1-2, P1-3). Take every name from one display-name source, fix places once per season (tie a shared exit), read the roster's grouping from the season's state at the mark (one wall after the merge), and pin each tribe's colour.
3. **Rebuild the strip's edges** (P1-4, P2-3, P2-2):
   - Draw pills only for people whose box is off screen, docked at the rail's end with "Ep N ›" text and 44 px tall.
   - Never cover the "← Earlier" cue.
   - Cut standout moments to three words or fewer on one line at 12 px or more.

---

## Questions for the user

1. **Which comes first after the P0?** (a) The data agreeing with itself (names, places, the roster after the merge); (b) the strip's edges (the pill, "ier", the standout text); (c) both in one batch.
2. **Should the departure ever appear twice in the first view?** (a) Keep R5: the card starts below the fold; (b) allow the card's headline in the first view as a confirmation; (c) collapse the headline in the first view only.
3. **What should the Games tab lead with?** (a) Each card's place at row size, with no lead number on the tab; (b) one lead number, for the game where you're highest; (c) keep the score face on every card, as now.
