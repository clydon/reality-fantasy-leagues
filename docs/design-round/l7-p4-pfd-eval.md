## PFD evaluation: the watch along's chip, row and door (lane 7, part 4)

**Overall: 65/100.** Foundation 68, L1 62, L2 72, L3 55, L4 64. No caps applied.

This is Mode 1, a corpus-backed evaluation of real 390 px renders. I read the frames in `.ui-atlas/stories/game-types/l7p4-after/` (mid-alex, mid-riley, final-alex, before-alex) against `l7p4-before/mid-alex`, with the solve in `l7-p4-wa-pfd.md` (R1 to R5) as the bar. The `final-alex` frames were taken before the last source edits (05:52 to 05:57, against edits at 05:57, 06:00 and 06:04), so anything seen only there is marked "recheck".

Two steps of the skill's process were skipped. I did not rebuild the top three fixes as HTML, and I did not log insights to the plugin's corpus. This check was asked for exactly three files and no other writes. The fixes are written out in words below.

### Context discovery (step 0)
- **Audience:** friends on a couch watching a reality episode, with a phone in hand. Some are casual (the "grandma" first view), some love the data (one tap down). They already know their games; they don't know where they stand tonight.
- **Intent:** in one glance between beats of the episode, learn where one game stands in its own unit and what tonight means for it, then look back at the TV. The door is for the data lover's proof. Nothing is set here; the only decision is whether to look closer.
- **Positioning:** free, social, broadcast-flavoured ("Prime Time"). Trust here means "the numbers are right and say what they mean", not persuasion.
- **Business model:** none on this surface. "Conversion" means the glance was correct and quick.
- **Already working:** the row now speaks each game's unit ("3 episodes won · 1 episode behind Jordan", "Worth $106 · $74 behind Riley", "0.5 points ahead of Riley and Sam"). The door draws each game's measure: a W–L–T record ladder, "4 won", "$180", a team per row with stacked faces, a race's bars running to the finish, the Live Red cut rule. The door's scroll now lands the card under the overview. The screen has one yellow (Score it).
- **Meta-level:** the screen is the product's promise ("understand at a glance, then drill down"), so how correct it reads is the trust signal.

### Design system detection
- Framework: Tailwind (utility classes in `watch-overview.tsx` and `live-cards.tsx`), carrying the project's own token system (DESIGN.md "Prime Time": night-plate, chyron-yellow, live-red). Confidence 90.
- Notes: the general Tailwind profile adds nothing past the project's tokens, so fixes are written in DESIGN.md's terms.

### Heuristic rules (step 2), the ones that apply
- F-CL-004 (above-fold density): **fail, medium.** In a head-to-head door the season ladder fills the view and tonight starts below the fold (`mid-riley/door-W4`).
- L1-FI-003 (visual hierarchy clarity): **partial.** The row's fact leads well. The door's first strong mark is sometimes wrong (a full-looking bar at 0; a cut line above seats already out).
- L2-TC-002 (near-miss colour): **pass** on tokens. Neighbouring game swatches can share a colour (`mid-alex/door-W17`: Secret Roles and Guillotine both orange), which is a similarity collision rather than a near miss.
- L2-SP-001, L2-BT-001, L2-VS-001: **pass.** 44 px rows, 12 px card and 4 px plates are consistent.
- L4-CT-001 (one dominant action): **pass.** Score it is the only yellow and the door's chevron is the only path deeper.
- L4-CT-002 (label specificity): **minor fail.** "New draft" reads as a task; "EARLY" is never explained.
- L3-SP-001, L1-TS-001, F-CL-005, L4-NV-001, L4-EX-001: **n/a.** No conversion, no forms, no deep navigation.

### Foundation (L0): 68/100 (pass)
- **Reasoning:** the top pane holds about five blocks (slider, chips, row, cast rail, card), each chunked. The row is one claim over three faces. The load sits in two places: a record you have to decode, and a door that asks you to scroll to tonight.
- **Violations:**
  - **Major:** head to head's door shows the season first and tonight's matchup below the fold (`mid-riley/door-W4`: "TONIGHT · ADA" at the pane's edge). The glance has one fixation, so a scroll is a second one. Cowan (2010): about four chunks; the five-row ladder uses them on the wrong question.
  - **Minor:** "2–0–2" has to be recalled as W–L–T with no key on screen. Sweller (1988): extraneous load, a conversion the design could do.
- **Strengths:** each row is one claim. The ladder windows the table down to a few rows. Cut seats are faded, not removed.
- **Fixes:** in a head-to-head door, put the two lineups for tonight with their running scores first and the ladder under them. Put a "W–L–T" caption in the card head, where "First to 50" sits on the race.

### Layer 1, first impression (the glance): 62/100 (pass, weak)
- **Reasoning:** in 50 ms the eye takes colour, length and position. Three marks give a wrong reading before any word is read.
- **Violations:**
  - **Major:** the Knockouts cut line sits above seats already out. In `mid-riley/door-W17` the Live Red rule is the card's first mark, with Alex, "Out You" and "Out Sam" all beneath it and the safe seat windowed away. The pre-attentive reading is "three seats get cut tonight". Lindgaard (2006): the first impression forms before the "Out" words are read. Wertheimer (1923): proximity groups everything under the line as one fate.
  - **Major:** on the chosen row, an empty track looks like a full bar (`before-alex/door-W14`, `door-W17`): everyone has 0, but You's lifted row shows a solid grey bar while the others' tracks disappear. Length is read before the number. Practitioner observation backed by Wertheimer (1923) figure–ground: the track turns into a figure on the lift.
  - **Minor:** cut-off half-lines of the previous card show in a band about 12 px tall above the chips in every door frame ("nothing yet", "Your lineup · 0", "Cut & Redraft EARLY"). Kurosu & Kashimura (1995): a broken-looking edge lowers trust in everything near it.
- **Strengths:** the row's first words are now true in their unit (R1 met). The cut rule is a single Live Red line in caption caps (R2 met for the line itself). Team rows read as one row per team.
- **Fixes:** the cut line covers only seats still in, the window always keeps the last safe seat above it, and seats already cut go into a separate group under a plain hairline with "Out Ep 4". Draw tracks with one low-contrast token relative to the plate they sit on, and draw no bars until someone has a point. Give the chips' sticky top an opaque fill.

### Layer 2, processing fluency: 72/100 (pass)
- **Reasoning:** one type system (condensed italic ordinals, a sans for names), a coherent token palette, steady 44 px rows. Fluency breaks only where the same fact changes shape.
- **Violations (all minor):**
  - The record's format changes as the season goes: "0–0" on the first night (`before-alex/door-W4`), "2–0–2" mid-season. Reber & Schwarz (1999): the same fact in two shapes reads as two facts.
  - The same unit is drawn two ways: individual points ladders have bars, the couch-teams points ladder has none (`mid-alex/door-W20` against `door-W1`). Wertheimer (1923) similarity.
  - Neighbouring game swatches share a colour, and the colours change between runs.
  - One card holds two units without linking them: The Market ranks in dollars over a lineup that shows "0" in points (`mid-alex/door-W18`).
- **Strengths:** one yellow; the chosen lift ("lighter grey") is used the same way on the chip, the row and the compare; Live Red only for what can be lost (R2).
- **Fixes:** use "0–0–0" from the first night on. Draw the bar wherever points are the measure, team rows included, or nowhere in points games. Give swatches in chip order from a fixed sequence. In The Market, say the lineup's unit ("0 pts tonight").

### Layer 3, perception bias (meaning): 55/100 (fail)
- **Reasoning:** the row is now honest, and "1 point from safe" uses loss framing correctly for a cut (Kahneman & Tversky 1979: what can be lost gets the attention). The door, though, still says things that contradict themselves, and that is where trust goes.
- **Violations:**
  - **Major (experiential self-contradiction):** a record ladder whose order its own numbers seem to deny. In `final-alex/door-W4` (recheck) Jordan at 2–1–6 is 1st, above Riley at 3–2–4. Read as W–L–T, a worse record ranks higher; the ranking only works because a tie earns something, and nothing shows that. Clark (2013): a prediction error that costs attention and then belief.
  - **Major:** "Out" seats under the cut line contradict "1 point from safe" for the one seat actually at risk (above).
  - **Minor:** three readings of one head-to-head game don't line up: chip "LEVEL", ladder "1st", row "Playing Ada" (`mid-riley/door-W4`). The word "LEVEL" has nobody attached to it.
  - **Minor:** "New draft · 2.5 points behind Riley" (`mid-alex/chip-W17r`) frames the stage as a job to do, and the door doesn't name the stage over its 10/9.5/4.5/2 ladder.
- **Strengths:** the words match Home's and the reveal's (R4): "4 won", "$180", "2–0–2", "You and Jordan".
- **Fixes:** a "W–L–T" caption, plus (a product owner's choice) standings points beside the record so the order is provable. The row ties the chip's word to a name ("Level with Ada"). The stage's name goes in the card head as its pill.

### Layer 4, decision architecture: 64/100 (pass, weak)
- **Reasoning:** the one decision is "look closer". The chevron has strong scent, and compare is preset (R5's default).
- **Violations:**
  - **Major:** head to head's default view isn't tonight (R5: "the door answers tonight's question without a choice"). Thaler & Sunstein (2008): the default carries the decision, and here it shows the season.
  - **Minor:** the compare preset follows no one rule. It starts on a tied seat below you (`mid-alex/door-W14`, `door-W15`) or on the bottom seat on the first night (`before-alex/door-W14`, `door-W17`), when the shape says the seat above, else the one below. In `mid-alex/door-W17` there is a segmented control with a single segment. Hick (1952): a choice with one option still costs a read.
  - **Minor (recheck):** an ended game keeps "EARLY" and a live compare, and the race's winner isn't marked when two reach 50 (`final-alex/door-W14`).
- **Ethics:** Alignment, Sincerity and Golden Rule all pass. Nothing is pushed; covered results stay covered.
- **Fixes:** the head-to-head door opens on tonight. A product owner's choice for the preset rule (the seat above you, or your nearest rival with ties counted), then one rule for every door. With one option, show the two lineups and no chooser. When a game ends, drop the pill and mark the winner's row.

### Cross-layer patterns
- **One element, three layers:** the Knockouts cut line over seats already out fails L1 (a false first mark), L3 (it contradicts the row's "1 point from safe") and, from the cut seat's own view (`mid-riley`), the emotional floor: your own lifted row under a red rule, cut a second time.
- **The record:** it fails L0 (recall), L2 (two shapes) and L3 (an order it seems to contradict). Adding the caption and keeping one form fixes all three.
- **Backend mechanics surfaced (Learning #18):** the door windows the table around the person, a sensible engine choice, but in Knockouts the window decides what the line seems to say.

### Top 3 fixes (highest impact)
1. **The Knockouts door:** the cut line covers only seats still in, the last safe seat is always in the window, and seats already cut sit in their own group after a plain hairline with "Out Ep N". Affects L1 and L3: roughly +8 on L1 and +8 on L3, about +3 overall.
2. **The head-to-head door:** tonight's two lineups and running scores first, the record ladder below it with a "W–L–T" caption, one three-part form from the first night, and the row tying the chip's word to the rival ("Level with Ada"). Affects L0, L3 and L4: roughly +6, +10 and +8, about +5 overall.
3. **Bars and the top edge:** tracks drawn relative to their plate, no bars until someone has a point, and an opaque sticky top on the chips. Affects L1 and L2: roughly +8 and +3, about +2 overall.

### Dependency notes
No caps: Foundation 68 (≥40) and L1 62 (≥40). No Critical violations. The scores span 17 points (55 to 72), and the spread is real: the surface is fluent (L2) but still contradicts itself in meaning (L3). The closest anchor is "good" (70) on L2 and between "mediocre" and "good" on L3, so 65 overall is in line with the anchors.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
