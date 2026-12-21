# Tonight · A 2.0: Perception-First Design, evaluate

Evaluated from the rendered frames only (`.ui-atlas/ti/a2/check/`, 390 px wide, 844 px first view), against `spec.md` and
`first-view.md` (R1 to R5). Seven situations: premiere, pre (Ep 4 tonight), after (a double boot), after-casey (a watcher with no
games), complete, traitors (two leave in one episode), below-deck (nobody ever leaves).

**Overall: 65/100.** The casual glance works: the next episode and when is first and largest in every situation, the couch line is
plain and honest, and nothing past your mark shows. The page loses points where it says the night's news twice in one view (four of
seven situations), calls one person by two names on one screen, and where the data lover's two in-place drill-downs open onto an
empty panel in every frame.

---

## Context discovery (step 0)

- **Audience:** members of a small friend group ("the couch") who watch the same reality show. They know the show and who the
  others on the couch are. Someone who is about to watch reads only the first view. Someone who has just watched scrolls. A watcher
  with no games (Casey) reads everything but the games. A data lover opens the box score, the trivia answers and the stats.
- **Intent:** to orient, not to convert. In a two-to-five-second glance at night, with the TV the brightest thing in the room, the
  page answers where you are, when the next episode is and whether the couch is with you, then offers one move. It should feel like
  company and anticipation, and never like a spoiler.
- **Positioning:** a free hobby app for a group of friends. It is accessible and casual-first, with depth on request.
- **Business model:** none on this screen. Here, "conversion" means the reader acts on their due decision or opens Watch along.
- **What's already working:**
  - A single answer line at title size over the show's own art.
  - A season strip that shows departures as faces, with the couch's faces standing on their episodes.
  - Future boxes are empty outlines, which keeps the page spoiler-safe.
  - A coherent broadcast language: plates, slanted tags, italic caps for display only, red for leaving and green for winning.
  - Progressive disclosure all the way down: Read it all, Box score, Last week's answers and All N stats.
- **Meta-level:** the page *is* the product's promise ("watch with friends without being spoiled"). Its execution of spoiler
  safety and couch presence is the trust signal. A single leak or a single confusing name costs more here than on a generic page.

## Design system detection

- Framework: none of the corpus profiles (Tailwind, WordPress, Shopify) apply. The look is the app's own Prime Time system:
  - a night ground with plates;
  - display in condensed italic caps, body in a grotesque sans, numerals in italic;
  - one yellow (the due strip), red for leaving, green for winning;
  - per-show accent colours (tribe colours, Below Deck's orange bars).
- Confidence: no confident framework detection. Evaluated against general perception principles, with fixes stated in the
  page's own vocabulary.

---

## Heuristic rules (Tier 1)

| Rule | Result | Evidence |
|---|---|---|
| F-CL-001 Element count | pass | about 20 interactive targets in a first view (bar 3, door 1, strip 4 to 5, edge chip, due, Watch along, tab bar 5) |
| F-CL-002 Font families | pass | display condensed italic, body sans, italic numerals in the same display family |
| F-CL-003 Responsive | pass | every frame is built for 390, with no horizontal page scroll |
| F-CL-004 Above-fold density (mobile threshold 4) | **fail** in 6 of 7 | pre 7 blocks; after 6; after-casey, traitors and below-deck 5; premiere 5 (the castaways wall); complete 4 (pass) |
| F-PD-001 Progressive disclosure | pass | Read it all, Box score, Last week's answers, All N stats, the pager |
| L1-FI-001 Hero | pass | "EP 9 · WED 8 PM" at about 48 px over the show's art |
| L1-FI-002 Move above fold | pass | the due strip and/or Watch along sit inside the first view in every situation |
| L1-FI-003 Visual hierarchy | minor fail | complete: the winner's photo (the largest image) and "SHARONDA COX" compete with the title. Traitors: the cast photo in the art competes with the strip's faces |
| L1-FI-004 Image quality | pass | real cast photos, consistent crops |
| L2-TC-001 Palette size | pass with note | the reserved roles hold; per-show accents add 1 to 2 families |
| L2-TC-002 Near-miss colour | minor fail | the stats bars' mint and the finale box's teal sit next to the win green of "SOLE SURVIVOR" (a reserved meaning) |
| L2-BT-001 Button consistency | minor fail | pre: a second due item, outlined, with a different internal layout ("YOU RUN COUCH CUP · +1 MORE / … / See picks ›") |
| L3-SP-001 Social proof | pass | the couch line ("Riley, Jordan and Casey are with you on 8") is honest social presence (liking and social proof) |
| L3-FR-001 Urgency | pass | "In 6 days" and "Locks Wed 8:00 PM" are real deadlines |
| L4-CT-001 Dominant move | pass (minor in pre) | the yellow due strip has the highest d′ below the art. In pre, two due items plus Watch along split it |
| L4-CT-002 Label specificity | pass | "Couch Cup: replace Danny · 1 more", "Pool Party: pick who stays", "Talk about Episode 8" |

---

## Foundation (L0): 66/100 (fail)

**Reasoning.** The brief sets a four-chunk first view: the answer, the strip, the couch line and the move. The build reaches it
only in **complete**. Elsewhere the Last time section (its head, and in five situations its card headline and write-up) rises into
the first view, and in **pre** a second due item adds a seventh block. The page below the fold is well structured: strong section
heads, in-place disclosure and a predictable order. The trouble is that the first view, the one surface this reader actually reads,
is over budget.

**Violations**
- **[Major] V-F-001** (F-CL-004): the first view exceeds four chunks in six of seven situations. Pre has 7 (answer, strip, couch
  line, yellow due, outlined due, Watch along, Last time head and headline). After has 6. After-casey, traitors and below-deck have
  5, where the card's headline *and* three to four lines of write-up show (`after-casey-first`, `traitors-first`,
  `below-deck-first`). Premiere has 5, because the castaways wall of 15 colour faces occupies the lower half.
  - *Cowan 2010: working memory holds about 4 ± 1 chunks.* On a two-to-five-second glance, a fifth and sixth block are not "extra
    content". They compete with the answer for the same slots, and the reader satisfices on whichever is most salient.
- **[Minor] V-F-002:** the recap has three navigations for one thing: the strip's boxes, the pager's swipe, and the numbered row
  "‹ 1 … 6 7 8 ›" with "8 episodes · swipe back" above it (`after-whole-1`).
  - *Sweller 1988: redundant representations are extraneous load.* Each must be recognised as "the same control" before it can be
    ignored.
- **[Minor] V-F-003:** the pager's previous card peeks at the left edge with clipped words and a red tag fragment (`after-whole-1`,
  x 0 to 25). It is noise in the reader's peripheral vision. *Practitioner observation.*

**Strengths**
- The first view in complete is exactly four chunks (answer, strip, couch, the final order).
- Every deep layer is one tap and opens in place: Read it all, Box score, Last week's answers.
- Five tabs, a back to Home, and no nested navigation.

**Fixes**
- Make the first-view block (the bar through Watch along) at least one viewport tall (`min-height: 100svh`), with the moves
  anchored to its foot. Last time then starts below the fold in every situation, which is what the spec already intended. It also
  puts the move in the thumb's reach.
- Drop the numbered row under the pager. The strip already is the episode index; keep "swipe back" as the only hint.

## Layer 1, first impression: 76/100 (pass)

**Reasoning.** In 50 ms the page reads as a broadcast lower-third: dark art, one huge white italic caps line, a row of plates at
the art's foot. It is unmistakably "this show, next episode". The answer line is the largest and highest-contrast element in all
seven situations. Visual quality matches and exceeds a hobby app's expectation, and the real cast photos read as genuine.

**Violations**
- **[Major] V-L1-001:** in traitors and below-deck, the first view shows a broken label: the "← Earlier" edge hint is overlapped by
  the face of the person one episode behind (Jordan), leaving "**ier**" visible beside the face (`traitors-first`,
  `below-deck-first`, top-left of the strip).
  - *Lindgaard 2006 / Tractinsky 2006: the 50 ms impression is consistent across viewers.* Visible broken text in the hero zone
    reads as "unfinished" to most people, not some.
  - *Kurosu & Kashimura 1995:* that negative halo colours the rest of the page.
- **[Minor] V-L1-002:** in below-deck, the standout boxes carry two to three lines of about 11 px text over a photo, truncated with
  ellipses ("Was promoted or appointed to a leadership…", `below-deck-ep1`). At a night glance the boxes register as four
  near-identical people on a beach, and the words don't register at all.
  - *Lindgaard 2006:* the 50 ms read processes density and image, not text. The standout's *meaning* is carried only by text the
    glance can't read.
- **[Minor] V-L1-003:** in complete, the winner's large colour portrait sits right under the strip and competes with "THE SEASON'S
  OVER" for first fixation (`complete-first`). In traitors, the show art is a cast photo of many faces behind the title, which
  competes with the strip's faces (`traitors-first`).
  - *Green & Swets 1966:* several face-shaped signals of similar strength lower the d′ of the intended one. *Practitioner
    observation:* faces outrank text for attention.

**Strengths**
- R1 holds everywhere: "EP 9 · WED 8 PM", "EP 4 TONIGHT", "PREMIERE TONIGHT", "THE SEASON'S OVER", "EP 11 · THU 8 PM",
  "EP 6 · MON 8 PM".
- The show's name moved to the bar, so the title is spent on the answer, not on what the reader already knows.
- The departure plates are greyed photos with a red foot: a "gone" signal that reads without words.

**Fixes**
- Hide the "Earlier" word whenever a couch face stands on the leftmost visible box (keep only the "‹" glyph), or lift the faces
  above the hint's row.
- Below Deck standouts: the person's first name and a two-to-four-word moment on one line ("Moe · praised"), with no third line.
- Traitors and any busy art: a heavier scrim on the art's upper right so the strip's faces are the only faces in focus.

## Layer 2, processing fluency: 64/100 (fail)

**Reasoning.** The system is coherent: one type pairing, one radius family, reserved colours mostly honoured, the same plate and
tag language from the strip down to Gone. The losses are in *content* fluency. The same person carries two names on one screen,
the same kind of fact (a time) appears in five formats, and one chart puts different denominators on one scale.

**Violations**
- **[Major] V-L2-001:** one person, two names, in one view. Across the after situations:
  - **"Danny"** in the strip box ("Kristin & Danny"), the card headline ("KRISTIN AND DANNY OUT"), the due strip ("replace Danny"),
    Gone, the stats and the Games tab;
  - **"Kilby"** in the sentence directly under that headline ("Kristin and Kilby Were Voted Out Together") and in the couch's
    chat ("Kristin AND Kilby on one vote").
  The README says the build would use "Kilby", the name the season's write-ups use; the build does the opposite in most places.
  - *Clark 2013:* the headline sets a prediction (two people, Kristin and Danny), and the next line breaks it with a third name.
    That is a prediction error a casual reader resolves only by knowing the cast.
  - *Reber & Schwarz 1999:* the disfluency lowers trust in the recap as a whole.
  - *Learning #16 (near-miss asymmetry), by analogy:* an almost-matching label costs more than a clearly different one.
- **[Minor] V-L2-002:** times in five formats in and near the first view:
  - "WED 8 PM" (title), "8 PM · in 3 hr 1 min" (pre, premiere);
  - "Locks Wed 8:00 PM" and "Waivers close Wed 6:29 PM" (the due strips, on the evening the title calls "TONIGHT");
  - "Wed 8:00 PM" (the Games tab).
  "Wed" on the day the title says "tonight" reads as a different day. *Alter & Oppenheimer 2009:* inconsistency is felt rather
  than noticed, as "something's off".
- **[Minor] V-L2-003:** the trivia bars draw raw right answers scaled to the leader while showing different denominators. "You
  1 of 2" and "Casey 1 of 4" are the same length (`after-whole-2`), yet one is 50% and the other 25%.
  - *Wertheimer 1923 (similarity):* equal lengths are read as equal performance.
- **[Minor] V-L2-004:** the edge chip's number sits right next to a face ("‹ [Sam] 6"), so it reads as a count of people rather
  than "Sam is on Ep 6" (`after-first`). In the swiped strip, "8 [faces] ›" has the same problem (`after-ep1`).
  *Practitioner observation.*
- **[Minor] V-L2-005:** red appears outside a departure's foot in the first view: the Tonight tab's badge ("2" in after, "1" in
  pre). The brief allows "nothing else red in the first view". The stats bars' mint is a near-miss of the reserved win green
  (`complete-whole-3` beside the green "SOLE SURVIVOR" tag). *Learning #16 / Bujack 2022.*

**Strengths**
- The plate, tag and foot language runs unchanged from the strip to Gone to the final order.
- The display face is used only for display (heads, the answer, places), never for body.
- Section heads and their right-aligned qualifiers ("After Ep 8", "Up to Ep 8", "The whole season") are consistent.

**Fixes**
- One name per person across the page and the Games tab, from one source:
  - the season's chosen short name, so "KRISTIN AND KILBY OUT", "Kristin & Kilby" and "replace Kilby" match the write-up;
  - or, when the write-up's name differs, rewrite the headline from the same names the sentence uses.
- Times: words for today ("tonight 8 PM", "in 3 hours"), the day name only for other days, and ":00" never shown. This changes the
  app's due strip, so it is a named choice for the user: the spec says that strip is "unchanged".
- Trivia bars: draw the share right (right ÷ asked) on a 0 to 100% scale with the "x of y" kept as text, or drop the bars.
- Edge chip: "Ep 6" beside the face, not "6".

## Layer 3, perception bias: 60/100 (fail)

**Reasoning.** The social presence is honest and the right size: the couch line names who is with you and who is behind, without
results. That is Cialdini's liking and social proof used for company, not pressure. Spoiler safety is kept everywhere in the frames
(empty outlined future boxes; the trivia's "nothing past where you are"). The losses are about the *beat*:
- the night's one emotional fact is stated twice inside the same view in four situations;
- Below Deck's standouts read like database rows and disagree with the card's own story.

**Violations**
- **[Major] V-L3-001** (R5): the departure is said twice in one view. The strip shows Kristin and Danny's faces with a red foot,
  and the card headline "KRISTIN AND DANNY OUT" sits about 300 px lower in the same first view (`after-first`,
  `after-casey-first`). The same happens with "ROB AND PATT OUT" (`pre-first`) and "JOE AND BEN OUT" (`traitors-first`).
  - *Kahneman & Tversky 1979 (reference points):* the second statement is compared against the first and lands as nothing new.
    The beat is flattened, not reinforced.
  - *Cowan 2010:* the repeat also spends a slot.
- **[Major] V-L3-002** (Learning #18, backend mechanics surfaced): Below Deck's standouts are stat definitions written as copy:
  - "Accompanied charter guests on an excursion";
  - "Was promoted or appointed to a leadership…";
  - "Performed an entertainment act for charter…" (`below-deck-ep1`).
  The stats section's heads use the same register ("WAS CRITICIZED BY A DEPARTMENT HEAD ABOUT THEIR WORK"). The Ep 5 box says
  Moe "Received praise from a charter guest", while the card for the same episode says "Chef Moe Defended the Crew on Their Night
  Off".
  - *Clark 2013:* two different "stories" for one episode create a prediction error.
  - *Learning #18:* the system's taxonomy reaches the user as prose and reads as generated, not as the night's moment.
- **[Minor] V-L3-003:** in complete, the finale box says "Winner crowned below" instead of showing the winner with a green foot, as
  the spec describes (`complete-first`). This is defensible under R5, since the winner then appears once, in the final order. But
  it turns a picture into an instruction to read on. *Practitioner observation.* It is a named choice (see the fixes).

**Strengths**
- "Riley, Jordan and Casey are with you on 8" and "Sam · Ep 6 · 2 behind" are concrete, true and warm. Construal level fits a
  glance.
- The card's caps headline plus the episode's own sentence is a strong pairing when it isn't a repeat. In traitors, "Joe was
  banished, Ben was murdered" says *how* in five words.
- The ethics tests pass: Alignment (the page serves the viewer's goal of not being spoiled), Sincerity (nothing promised that isn't
  delivered), Golden Rule.

**Fixes**
- Keep the card below the fold (the L0 fix), so the strip carries the beat in the first view and the card carries it in the next.
- Below Deck: write the standout from the episode's own write-up when there is one ("Moe · defended the crew"), falling back to
  the rarest stat only when there isn't. Always one line, in the person's voice, never the stat's definition.
- Complete: ask the user which they want. Option (a) keeps the pointer, so the winner appears once per view. Option (b) puts the
  winner's face in the box with a green foot, in which case the final order's portrait moves below the fold.

## Layer 4, decision architecture: 58/100 (fail)

**Reasoning.** For the casual reader the path is short and clean. The answer is followed by one yellow due strip with a specific
label and a chevron, then one Watch along row with "Opens at 8 PM, with the couch". In after-casey, with nothing due, Watch along
is the only move, and it reads as one.

The data lover's path breaks in two places. In every frame where they are opened (`after-box`, `pre-box`, `traitors-box`,
`below-deck-box`, `after-trivia`, `pre-trivia`, `complete-trivia`), **Box score** and **Last week's answers** turn their chevron
and open a tall, empty panel. Either the rows fail to render, or they start fully invisible under their entrance motion. The README
forbids the second ("everything is in place and tappable from the first frame: the boxes start at 35% opacity, never
invisible").

**Violations**
- **[Major] V-L4-001:** the in-place drill-downs open empty in every situation's frame: Box score and last week's trivia answers.
  - *Pirolli & Card 1999:* "Box score" carries strong scent, and an empty panel is a dead end at the end of a trail the user chose.
  - *Thaler & Sunstein 2008:* the action the data lover is invited to take returns nothing.
- **[Minor] V-L4-002:** in pre, the move is split. A yellow "EP 4 Pool Party: pick who stays" sits above a differently built
  outlined card, "YOU RUN COUCH CUP · +1 MORE / Waivers close Wed 6:29 PM / See picks ›" (`pre-first`). After already folds a
  second item into "· 1 more", so pre breaks the page's own pattern.
  - *Hick 1952:* two moves of different weight before Watch along add a choice the strip was built to remove.
- **[Minor] V-L4-003:** nothing on a strip box says it can be tapped (to open that episode's card). The white ring marks focus, not
  affordance. *Pirolli & Card 1999:* the scent is weak. This is acceptable for the casual reader, but the data lover's way into
  older episodes rests on discovery.

**Strengths**
- The due strip has the highest d′ below the art: the only yellow, full width, a day tag and a chevron (*Green & Swets 1966*).
- The labels predict outcomes: "replace Danny · 1 more", "pick who stays", "Opens at 8 PM, with the couch", "Talk about
  Episode 8", "All 16 stats".
- The door "Watched Ep 8 ›" is present but quiet, which is the right weight for a secondary path.
- The Games tab gives one card per game with the place in the score face and the gap in words ("1 behind Riley"). Casey's Games
  tab is a clear empty state with Start a game.

**Fixes**
- Box score and Last week's answers must show their rows on open. If an entrance motion causes this, start the rows at 35%
  opacity and in place (the README's rule), and re-capture at 600 ms after the tap to confirm.
- Pre: fold the second due item into the yellow strip as "· 1 more", the same as after.
- Give each seen box a quiet "›" in its date line, or have the ring's first appearance carry a one-time "Tap an episode" hint.

---

## Cross-layer patterns

- **Experiential self-contradiction, one beat a view (L0 + L3).** The design's thesis is that the strip *is* the night's news.
  The first view then repeats that news as a headline, so the experience says "this strip isn't enough". Fixing the fold restores
  the thesis and the chunk budget together.
- **One name, two people (L2 + L3 + L4).** "Danny" and "Kilby" appear on one screen. The label also flows into a decision ("replace
  Danny"), so a reader who knows him as Kilby must work out who they are replacing. A single element costs fluency, prediction and
  scent at once.
- **Backend vocabulary as the night's moment (L1 + L3, Learning #18).** Below Deck's standout text is the stat's definition. It is
  too long for the glance (L1) and reads as generated (L3).
- **Session continuity (Learning #9).** The page leans on "since your last look" (the motion plays only on news). That is a strength
  that PFD's layers don't score directly. It is noted here so it isn't lost in the fixes.

---

## Five-second test: what's noticed first, second, third

| Situation | First | Second | Third | Note |
|---|---|---|---|---|
| premiere (`premiere-first`) | "PREMIERE TONIGHT" | the lit "TONIGHT 8 PM" box | the castaways wall (15 colour faces) | the couch line and Watch along lose to the wall's colour; "SURVIVOR" from the art shows faintly behind the Ep labels |
| pre (`pre-first`) | "EP 4 TONIGHT" | the Rob & Patt box (white ring, red foot) | the yellow "EP 4 Pool Party" strip | then a second due card, Watch along and "ROB AND PATT OUT" at the fold: seven blocks |
| after (`after-first`) | "EP 9 · WED 8 PM" | the Kristin & Danny box | the yellow "TUE" due strip | "KRISTIN AND DANNY OUT" at about 670 px repeats the second |
| after-casey (`after-casey-first`) | "EP 9 · WED 8 PM" | the Kristin & Danny box | the card headline "KRISTIN AND DANNY OUT" | with no due strip, the card rises into third, with four lines of write-up |
| complete (`complete-first`) | "THE SEASON'S OVER" | Sharonda's portrait (largest image) | the teal finale box | the order is right, but the portrait nearly ties the title |
| traitors (`traitors-first`) | "EP 11 · THU 8 PM" | the cast faces in the art, then the Joe & Ben box | "JOE AND BEN OUT" | "ier" visible at the strip's left |
| below-deck (`below-deck-first`) | "EP 6 · MON 8 PM" | the Moe box (colour photo) | "KNOT SO INNOCENT" | the standout text is unreadable at a glance; "ier" visible at the strip's left |

---

## R1 to R5 by situation

| | premiere | pre | after | after-casey | complete | traitors | below-deck |
|---|---|---|---|---|---|---|---|
| **R1** next and when, largest, first | yes | yes | yes | yes | yes (the season's end stated instead) | yes | yes |
| **R2** departures by count, quiet not blank, red only at a foot | yes (future boxes outlined) | partly: red tab badge | partly: red tab badge | yes | partly: the finale box shows a crown and "Winner crowned below", not the winner | yes (two side by side); three or more not exercised in any frame | yes in structure; standout text weak (L3) |
| **R3** couch above, gone in or below, caption under, move after the art | yes | yes | yes | yes | yes | partly: the hint collides with Jordan's face ("ier") | partly: same collision |
| **R4** four chunks, couch once each way, time in words | partly: 5 chunks (castaways wall); "in 3 hr 1 min" | no: 7 chunks; "3 hr 1 min", "Wed 6:29 PM" | partly: 6 chunks; "In 6 days" ok | partly: 5 chunks | yes: 4 chunks | partly: 5 chunks | partly: 5 chunks |
| **R5** nothing past your mark, one beat a view | yes | no: "ROB AND PATT OUT" repeats the strip | no: "KRISTIN AND DANNY OUT" repeats the strip | no: the same, plus write-up | yes: the winner once (final order) | no: "JOE AND BEN OUT" repeats the strip | partly: two different Moe moments in one view |

Spoiler safety, the first half of R5, holds in every frame: future boxes are empty outlines, the next is lit with its day, and
the strip swiped back (`*-ep1`) shows only seen episodes. A behind reader's own page (Sam's) is not among the frames, so it is
not evaluated here.

---

## The casual reader's path and the data lover's

**Casual (works):** the answer, then the strip (left to right, ending on your box with the ring), then the couch line, then one
move. This takes about three seconds in every situation, and the reader can stop there. Its costs are the repeated headline
near the fold (four situations), the "ier" label (two), and the two names for one person (after).

**Data lover (breaks):**
1. The strip: tapping a box has no visible cue.
2. The card, then Read it all.
3. **Box score: an empty panel.**
4. Trivia: misleading bar lengths, then **Last week's answers: an empty panel.**
5. The roster and Gone: good, clear faces, "Ep 8" under each.
6. Best on the night: good.
7. Stats, two side by side with names whole, then All N stats: good.

Two of the three in-place drill-downs fail in every frame, and the chart between them misleads. The parts that work (the roster,
Gone, Best on the night, the stats) are the ones that don't animate in on open.

---

## Ranked fixes

1. **Hold the first view to its four chunks and one beat (L0 + L3; R4, R5).**
   - Make the block from the bar through Watch along at least one viewport tall (`min-height: 100svh`), with the due strip and
     Watch along anchored to its foot. Last time starts below the fold in every situation.
   - In the premiere, the castaways wall moves below as well.
   - Expected: L0 +8, L3 +7. R5 passes in pre, after, after-casey and traitors; R4 reaches 4 to 5 chunks everywhere.
2. **One name per person, everywhere (L2 + L3 + L4).**
   - Take every label from one name source: the season's chosen short name ("Kilby"), used by the strip, the card headline, Gone,
     the stats, the due strip and the Games tab.
   - Or, when the write-up's sentence uses another name, build the headline from the sentence's names.
   - Expected: L2 +5, L3 +4.
3. **Make the in-place drill-downs show their rows (L4).**
   - Box score and Last week's answers render their rows on open.
   - If the cause is the entrance motion, the rows start in place at 35% opacity (the README's own rule), never invisible.
   - Re-capture each at 600 ms after the tap.
   - Expected: L4 +10.
4. **Remove the edge hint's collision (L1).** Show only the "‹" glyph when a couch face stands on the leftmost visible box (traitors,
   below-deck), and write "Ep 6", not "6", beside a face in the edge chip.
5. **Fold pre's second due item into the yellow strip as "· 1 more" (L0 + L4)**, matching after.
6. **Time in words in the first view (L2; R4).** "In 3 hours", not "in 3 hr 1 min". "Tonight 8 PM" in the due strips on the
   episode's day, never ":00". The due strip is the app's shared component, so this goes to the user as a named choice.
7. **Below Deck standouts: one line in the episode's own terms (L1 + L3).** Use the write-up's moment ("Moe · defended the crew") over
   the stat's definition, capped at about 24 characters.
8. **Trivia bars as shares (L2).** Draw right ÷ asked on one 0 to 100% scale, keeping "1 of 2" as text.
9. **Red only at a departure's foot (L2; R2).** The Tonight tab's badge is red in the first view. Moving it to a neutral or yellow
   dot is an app-wide change, so it is a named choice for the user.
10. **Complete's finale box: a named choice (L3; R2 vs R5).** Keep "Winner crowned below" (the winner once per view), or show the
    winner with a green foot and move the final order's portrait below the fold.
11. **Smaller items.**
    - Drop the numbered pager row.
    - A heavier scrim on busy art (traitors).
    - The premiere's castaways by tribe, per the spec.
    - Give strip boxes a quiet tap cue.

## Dependency notes

There are no caps. Foundation is 66 (at least 40), L1 is 76 (at least 40), and no critical violation was found: the empty
drill-downs are major because they block the data lover's path, not the page's purpose. The scores span 58 to 76 (18 points).
L1 is genuinely the strongest layer, since the answer line and the art carry the glance. L4 is the weakest, because of the
drill-downs and pre's split move.

Overall = (66 × 1.5 + 76 + 64 + 60 + 58) / 5.5 = 357 / 5.5 = **65**. With fixes 1 to 3, the expected scores are about L0 74,
L1 76, L2 69, L3 71, L4 68, for an overall of about 72.

Calibration: this sits just under the "good" anchor (70). It has a stronger first impression than that anchor, but a first-view
budget breach on most situations and a broken secondary path keep it out of the 70s.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
