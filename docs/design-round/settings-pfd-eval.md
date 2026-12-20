# Your settings, step 4 check (PFD evaluate, Mode 1), 2026-12-19

`perception-first-design:evaluate` once, on real 390 x 844 renders (`.ui-atlas/stories/settings-before/`, `settings-after/`,
`settings-slow/alex/`), against [settings-pfd.md](settings-pfd.md)'s R1-R19. Words from the walker's JSON. y values are CSS px,
from the frames' pixels (2x shots halved). Perception only. The skill's HTML rebuild and insight log are skipped (one file, no code).
**Context.** Anyone on the app, on a phone, arriving with one worry (Joanna forgets, Andrew drives by, Conor tinkers). Success is
the answer seen in place and one tap to change it. The page's only must is turning notifications on. Look: Prime Time (DESIGN.md),
Tailwind v4 tokens (confidence 85, from package.json and the renders, not the HTML).

## Scores (layered; overall = (L0 x 1.5 + L1 + L2 + L3 + L4) / 5.5; no dependency caps fire, no Critical)
| Layer | Today | Built | What decides it |
|---|---|---|---|
| L0 load | 48 | 82 | Today: 98 / 94 words, a 19-word plate sentence, a second line on every door, seven pages (Notifications 155-182 words). Built: 57 / 59 words, four headings, states shown in place, one page at 2.0-2.5 screens |
| L1 first look | 60 | 76 | Both have one yellow. Today the caps name and the outlined Edit compete with it. Built: one 52 px face and calm panels, but the plate title (~28 px caps) is the page's largest type, and an ask's white button rivals the yellow |
| L2 fluency | 45 | 62 | Today: switches drawn off under "Chosen", and Appearance opens in place among page doors. Built: one form per kind, but the kinds sit 8 px under an off master, ask buttons are mismatched, and Your shows looks like a couch row |
| L3 habits | 42 | 68 | Today: the name in caps, and copy that contradicts the switches. Built: the name as typed, no "Chosen". Sign out's row vanishes into its ask. The skeleton is 14 px short |
| L4 decision | 45 | 74 | Today: the protective defaults are three taps out, and Live switches without asking. Built: presets seen at zero taps, three asks keep-first, the tinkerer's path is one scroll. With notifications on, Spoilers falls to 654 |
| **Overall** | **48** | **73** | Today is near the mediocre anchor (49). Built is near the good anchor (70) with three Majors; untested states could move it either way |

## R1-R19 on the built page
| R | Verdict | Evidence |
|---|---|---|
| R1 | met | Alex 57 (≤65), Casey 59 (≤60), with another phone 52 (≤70). Four whole headings per first view. Second lines only the allowed three. "Notifications" twice in its group. Panels ≤4 controls. ("Off on this phone" is 4 words: R12's own wording.) |
| R2 | met at rest; partly with an ask | One yellow, plate only. Face 52 px, couch faces 22 px, nothing red at rest. With Live's ask open (frame 14), the 52 px white "Keep them hidden" shares the screen with the yellow and is brighter |
| R3 | partly | Switches: two cues. Choices: connected, lift, 2 px rule and white label. Unchosen labels 6.5:1, none wrapped. Doors chevroned. Headings one style. Misses: the kinds' panel 8 px under On this phone (finding 1); Report's chips separate, with a white unchosen label; Phones' "SIGNED IN" upright caps |
| R4 | partly | Name as typed. No kinds drawn then removed. Skeleton: You 73-125 and Spoilers 312 hold, but the Spoilers block is 14 px short, so Appearance moves 557 to 572 at load. Edit and Not now's 44 px targets not measurable from the frames |
| R5 | partly | Every preset lifted in place, zero taps. The plate is the only call to action. Three asks, keeping first, none yellow, but the buttons aren't equal (finding 2). Tinkerer: 2.1 / 2.5 screens (Alex), 2.0 (Casey) |
| R6 | met (held game not shown) | You ≤125, plate ≤282, Spoilers 311, both controls whole (378-428, 481-530), Appearance whole, Your couches 678, ZT Extra row at the foot. Nothing from Out. The fixture holds no game |
| R7 | partly | Variant shown: another phone. Three panels; Couch chat on Skip possible spoilers; no yellow, no "always on", no 30 days. Spoilers' heading is 654, against ≤510; Episode results whole (720-769), Sports scores cut |
| R8 | met | Spoilers 312, control 378-428 (≤440), Appearance 471, the sharing line names Alex, couch rows shown, Your shows cut at the foot. No sports token |
| R9-R11 | not shown | No no-couch, iPhone Safari or `?page=` arrival frame (scrolled frames put a heading 9 px under the bar, consistent with R11) |
| R12 | met | "Off on this phone"; "Notifications" only in the heading and the button |
| R13 | partly | Three panels, but separated by 8 px, the same gap as rows of one group. See finding 1 |
| R14, R15 | not shown | No override and no held game in the fixture |
| R16 | partly | Your shows is a row, with no heading over it. Appearance doesn't repeat its heading. But by nearness the row joins Your couches (finding 5) |
| R17 | not shown | No Turn on or Not now after-state frame |
| R18 | partly | Straight away and Live open under their control; it keeps its y (397 and 500 in both wholes). Sign out's row is replaced by its ask. Buttons are 52 px white against a 44 px outline. Red only on the ask's Sign out. Toast not shown |
| R19 | partly (predicted) | Clean: Straight away, Live, Skip possible spoilers, Same as phone, the sharing line. Hesitates: On this phone off over three on switches ("A device" doesn't say which). Results (a notification) vs Episode results, 370 px apart: second line saves it |

## Five-second answers
- **Today, Alex or Casey:** "My notifications are off and the yellow turns them on; the rest is a list of places to go." (No "spoilers".)
- **Built, Alex:** "Off on this phone; the yellow turns it on. Results and sports wait until I've watched. Casey sees how far I am." (R6's.)
- **Built, Casey:** "Off on this phone; the yellow turns it on. Results wait until I've watched. Alex sees I've watched Ep 5." (R8's.)
- **Built, Alex, another phone:** "This phone's off, but reminders and results are on? ... oh, a device gets them." The pause is finding 1.
- **Built, an ask open:** "It asks before showing results; the white one keeps them hidden." Right, but white reads as the answer.

## Findings, worst first, each with its fix
1. **Major, L2/L3 (R13, R19). An off master over three on switches.** On this phone (off) and the kinds (on) are 8 px apart, the
   same gap used between rows of one group, so the kinds read as this phone's children: the old "Chosen" bug in its new home. Only
   the muted second line "A device gets them" reconciles them, and the generic device name weakens that. Wertheimer (1923):
   nearness reads as belonging. Clark (2013): on under off is a prediction error. *Fix:* put the group gap (≥24 px) between On this
   phone and the kinds. Lead the kinds' panel with whose they are, in ≤3 muted words ("{Pixel 7} gets:"), and drop the line from
   On this phone's row. Word budget allows it (52 of 70).
2. **Major, L1/L2/L4 (R18, R2, R5). The ask's buttons are unequal.** "Keep them hidden" and "Stay signed in" are 52 px white ink
   blocks; "Show them" and "Sign out" are 44 px outlines, and their labels sit about 4 px off each other's baseline. In Live's ask
   the white block and the plate's yellow are the two loudest marks on one screen, so the must's signal is split (Green & Swets
   1966). The near-miss heights read as a mistake (Bujack et al. 2022). R18 asked for equal buttons. *Fix:* both `optional` Btns
   at 52 px, keeping first, neither yellow nor white. If the user wants the protective nudge instead, that is a named choice:
   (a) equal, as R18 says; (b) ink keep, never on a screen with the plate.
3. **Major, L0/L4 (R7, R14). With notifications on, Spoilers falls to 654 px** (budget ≤510). The cause is Couch chat stacked as
   three rows (panel 188 px) plus two 8 px gaps. Episode results stays whole (720-769), so Joanna's answer survives. But R14's
   headroom is gone: one override row puts the control's foot at about 821 and two push it out (Cowan 2010: the answer leaves the
   first chunk). *Named choice:* (a) re-budget R7 to ≤660 and accept that overrides push Episode results down; (b) move Couch chat
   into Your couches (a couch's chat, whose overrides are couches), so Spoilers sits at about 466. PFD recommends (b); it is
   Intent's structure, so it goes to the user.
4. **Minor, L3 (R18). Sign out's ask replaces the tapped row.** Unlike Straight away and Live, the control vanishes. In the
   walker's frame the ask's buttons fall below the fold (818-870 against 844). *Fix:* keep the Sign out row, open the ask under
   it, and scroll by the ask's overflow only, so the row stays on screen.
5. **Minor, L2 (R16). Your shows sits 8 px under the couch rows, beneath the "Your couches" heading.** By nearness it is a couch,
   and a person scanning the headings finds no place for shows. *Fix:* give the door the group gap above it (the 28 px a heading
   gets), so it stands as its own one-row group.
6. **Minor, L3 (R4). The skeleton is not at loaded heights.** The Spoilers block is 14 px short and the plate block 10 px tall,
   so the Appearance heading moves 15 px when the page arrives (557 to 572). *Fix:* size the skeleton blocks from the loaded panels
   (plate 102, Spoilers 206) so every heading holds one y.
7. **Minor, L1. The plate title (~28 px condensed caps) outsizes both the bar title (~22) and its own heading (19).** At 50 ms,
   "OFF" outranks the yellow by size (Lindgaard et al. 2006). *Fix:* set the title at the row-title size (Archivo bold 20-22), so
   the yellow carries the plate.
8. **Minor, L2. Near-miss forms on the sub-surfaces.** Phones' "SIGNED IN" is upright caps where every other heading is italic.
   "Sign out everywhere else" is drawn as a plain row, with no action form. Report's two chips are separate, and the unchosen
   "An idea" keeps a white label (one cue, not two). *Fix:* use the italic heading; draw "Sign out everywhere else" as an
   `optional` Btn; use Segmented's connected panel with a muted unchosen label.
9. **Minor, L2. Line breaks and a garden path.** The sharing line splits the show's name ("ZT / Survivor 51", "Survivor / 51").
   Straight away's ask, "Who went home shows everywhere...", parses "shows" as a noun first, and its words are Survivor's alone.
   *Fix:* keep a show's name unbroken (no-break spaces). The ask's words go to Intent: say "Results" for every show, and give it
   one sentence.

## Not shown, needed before the gate
R6's held game ("Started Sun 1:00 PM"), R9 no couch, R10 iPhone Safari, R11 a `?page=` arrival for each group (Account and Help
included), R14 one and two overrides (measure Episode results' foot), R15 many held games, R17 Turn on and Not now's
after-states, a toast beside an ask, and the 44 px targets of Edit and Not now. The built scores assume these hold.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
