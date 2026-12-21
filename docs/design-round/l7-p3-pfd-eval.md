## Context discovery (step 0)

- **Audience:** a couch of friends and family between episodes, on a phone, every move made. Grandma plays three games; the data lover
  plays thirteen. Neither came to Home to do anything; they came to check.
- **Intent:** feel settled ("I'm set") and know, without reading much, how each game stands; the data lover taps into one game.
  Impression and reassurance, not conversion. At the season's end: a moment of pride (or a good loss), then the rest of the results.
- **Positioning / model:** a free social app; no purchase on this screen. L3 here is about honest framing of standings and danger,
  not social proof or pricing.
- **What's already working:** Prime Time's broadcast plate (Night glass, chyron tag, Archivo italics) reads as television; the head's
  tick and "All set for Ep 6" reads in one glance; the reveal slide's words reach Home unchanged.
- **Meta-level:** the plate is the app's promise in miniature ("understand at a glance, then drill down"); its execution is the proof.

**Design system:** Tailwind utilities with the project's own tokens (DESIGN.md, Prime Time); no corpus profile matches. Confidence 85
for Tailwind, but evaluated against general perception principles and DESIGN.md, not the corpus's Tailwind conventions.

**Frames:** after, 390 px: mid-alex (5 games), before-alex (13, before they start), final-alex (13, finale next), end-alex and end-riley
(champion plate). Compared with HEAD's mid-alex, final-alex and end-alex.

Score: 67/100

## Foundation (L0): 74/100, pass

- **Reasoning:** the set plate holds five chunks (head, three rows, the count), inside Cowan's 4 +/- 1 only because the count row is
  quiet. The cap of three with "and N more games" is real progressive disclosure: thirteen games cost the same as five. The champion
  plate dropped from three rows of thirteen faces (HEAD end-alex) to one row of four: the biggest load cut in the change.
- **Violations:**
  - V-F-001 (major). Rows carry up to four facts each: "2nd · 1 point behind Jordan · tied with 2 others", "1st · 5 in a row · tied
    with Riley and Sam". A row is meant to be one chunk; at three facts it becomes three (Cowan 2010: chunks, not lines, fill working
    memory). Fix: a row's glance is the place and one gap; a tie joins the place ("Tied 2nd") and drops its own clause.
  - V-F-002 (major). The champion plate encodes the same games three times: four faces with game names under them, three text lines
    naming three of those games again, and the headline naming the fourth (Sweller 1988: redundancy is extraneous load). Fix: the face
    row alone carries who won what (the label is the game, the face the winner); the lines say only "you were 2nd" beside each face,
    or the lines go and the faces stay.
  - V-F-003 (minor). The head says "EP 6" in the tag and "Ep 6" in the title: one fact, two reads. Fix: the title says "All set";
    the tag carries the episode (or the finale's "All set for the finale" keeps its word, the tag "EP 13").
- **Strengths:** the three-row cap with a counted remainder; the champion faces cut to the games named; full names wrap, never cut.

## Layer 1, first impression: 66/100, fail

- **Reasoning:** at 50 ms the eye takes the show's name, the photo's warmth and the plate's dark block (Lindgaard 2006). The plate grew
  by about 215 px (the hero by about 130) and now covers the lower half of the photo; the title "ZT SURVIVOR" moved up onto the host's face (mid, before,
  final). The tick and "All set" still read first inside the plate, and the one red row pops (final-alex) by a single feature.
- **Violations:**
  - V-L1-001 (major). The art is lost: the title sits over the host's face and the plate's glass covers the landscape, so the hero
    reads as a dark list on a brown wash, not a show. Kurosu & Kashimura 1995: the halo is the art's; losing it costs every row's
    perceived quality. Fix: anchor the photo's focal point above the title (object-position toward the top, the face clear of the
    title), or let the plate overlap the On TV row's space instead of the photo's.
  - V-L1-002 (major, end-riley). Two hero plates stack: the champion plate, then a second full "UP NEXT · ZT TRAITORS" plate with an
    empty dark middle. Two heroes, two titles at the same size; the eye has no first stop. Fix: when the champion plate shows, the next
    show's Up next drops to its compact row (or the champion plate takes the Up next slot only for its own show).
- **Strengths:** the danger row's red is the only colour in the plate (final-alex), so it pops; no yellow on a nothing-due screen.

## Layer 2, processing fluency: 64/100, fail

- **Reasoning:** one type family, the plate's rows match the Games sheet's, hairlines consistent. Two affordance mismatches between the
  set plate and the champion plate break Gestalt similarity (Wertheimer 1923).
- **Violations:**
  - V-L2-001 (major). The set plate's "and 2 more games ›" is a button with a chevron; the champion plate's "and 9 more games" is the
    same words, muted, no chevron, and not its own target. Same words, two behaviours (Clark 2013: a broken prediction costs
    attention). Fix: the champion's count row gets the chevron and opens the Games sheet, as the set plate's does.
  - V-L2-002 (minor). The champion's face labels carry small coloured squares (each game's colour) with no key on this screen: four
    colours that mean nothing here (Reber & Schwarz 1999: unexplained marks cost fluency). Fix: drop the squares on Home's plate.
  - V-L2-003 (minor). The tick renders on every set plate with rows, including "Nothing to set for Ep 6", where the copy deck says the
    tag is quiet with no tick. Fix: the tick only when a move existed and was made.
- **Strengths:** a row's name 15 px bold white over its glance in 14 px muted, the same in every row; the reveal slide's words reused.

## Layer 3, meaning and framing: 62/100, fail

- **Reasoning:** the words match the bell and the slide (R4 met: "Lost to Riley by 2 points", "Worth $106 · $74 behind Riley").
  The framing has two honest-but-confusing spots.
- **Violations:**
  - V-L3-001 (major, final-alex). A ticked "All set for the finale" sits directly over a red "The couch has 1 life left". The head says
    nothing's wrong, the first row says something is: loss looms larger (Kahneman & Tversky 1979), so the red wins and the tick reads
    as a mistake. There is nothing she can do about it, which makes red an alarm without an exit. Fix: keep the danger first, but the
    red carries the chip-word only ("1 life left") and the head's line names it ("All set · Together is on its last life"), or the
    danger row's red goes to its chip and the sentence stays muted.
  - V-L3-002 (minor, before-alex). "All set for Ep 6" over "Starts Ep 6 · 4 playing" twice: the rows repeat the head's episode and
    tell her a count of other people, which the intent ruled off this plate. Fix: before a game starts, the row says what you have
    ("Your 4 picked" or "Drafted"), or rows that only say "Starts Ep 6" collapse into one "and 10 more start Ep 6".
  - V-L3-003 (minor). "1st · 5 in a row" has no unit (5 what?); Pool Party's unit is a right pick. Fix: "5 right in a row".
- **Strengths:** honest standings in each game's own unit; out-of games last, not hidden.

## Layer 4, decision architecture: 58/100, fail

- **Reasoning:** each set-plate row opens its game (good scent, Pirolli & Card 1999); 44 px rows. The champion plate is one link.
- **Violations:**
  - V-L4-001 (major, end-alex/end-riley). The champion plate is a single NavLink to the headline game: tapping "Lineup League · Jordan
    won" opens Couch Cup. Each line has the scent of its own game and goes somewhere else. Fix: each line its own link to its game,
    the headline and faces to the headline's game, the count to the Games sheet.
  - V-L4-002 (minor). Five chevrons stack in the set plate at the same weight; the head's chevron opens the show, the rows' open games.
    Nothing says the head is different (Green & Swets 1966: no d-prime between them). Fix: the head drops its chevron (the show's
    title above already opens the show) or the head's chevron is the larger one with a visible label.
- **Strengths:** "and N more games" opens the whole list; the unmakeable "Fill a spot" (HEAD final-alex) is gone, an honest fix.

## Cross-layer patterns

- **The plate outgrew the hero** (L0, L1, L2): one decision, three rows inside the photo, costs the art, moves On the couch below the
  fold and stacks five equal chevrons. The fix that moves the rows' weight off the photo helps all three layers.
- **Same words, different behaviour** (L2, L4): "and N more games" and the game names act differently on the two plates.

## Overall: 67/100

(74 x 1.5 + 66 + 64 + 62 + 58) / 5.5 = 66.9. A clear step up from HEAD (a count of other people, thirteen faces before a word, an
unmakeable move): the plate now says where you stand. It loses points for burying the show's art, a tick over a red row, and a
champion plate whose lines don't go where they say.

## Top 3 fixes

1. Each champion line its own link, the count row a link with a chevron to the Games sheet (L2 + L4; L4 about +10).
2. Give the photo back: the title clear of the host's face, the rows' height not taken from the art; and one hero when the champion
   plate shows (L1 + L0; L1 about +10).
3. Reconcile the tick with danger: the red on the chip-word only, the head's line naming the game in danger; one fact per row, ties
   joined to the place (L3 + L0; L3 about +8, Foundation +4).

## Dependency notes

No caps applied: Foundation 74 and L1 66 are above 40; no critical violations. Spread 16 points (Foundation 74 to L4 58), re-examined
and kept: L4's champion links are a real scent failure, not noise. The corpus's HTML rebuild and insight log were not written: this
check may write only its three files.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
