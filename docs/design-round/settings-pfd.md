# Your settings, step 2 (PFD): what comes first, 2026-12-19

`perception-first-design:solve` once on [settings-intent.md](settings-intent.md); Intent owns what's on the page and where, this the
first view, the eye's order and how much at once. Today's 390 x 844 frames (`.ui-atlas/stories/settings-before/`): bar to 56, You row
77-129, the plate 145-322 (a 19-word sentence), five door rows from 354 each with a second line, "Account and help" at 710; first view
98 words (Alex), 94 (Casey), Notifications' 155 and 182. "≤ 300" is a y no lower than 300 (a block's bottom, a heading's top), CSS px;
words as `redesign-map-walk.js` counts them. Heights assume 44-56 px rows, 84 px choice rows, 48 px headings; step 4 measures them.

**The problem.** People bring one worry in their own words ("it keeps spoiling me", "the chat buzzes") and want to see it answered
or change it in one tap. Today's first view is a table of contents: each answer behind a door that explains itself in a second line,
98 words showing the state of nothing; Joanna's word, spoilers, isn't on it; Notifications' kinds are drawn off saying "Chosen".

## 1. The layers, bottom up (R1-R5 hold at once; where they conflict, the lower layer wins)
**L0 Cognitive load.** About four chunks, fewer with age; unattended text still spends them. Today: 11 text units before Account and
a sentence in the plate. Intent's plate says "Notifications" three times in 100 px and its iPhone plate adds a 10-word sentence.
**R1.** Each situation within its word budget (§2). At most four whole group headings in a first view, a fifth only cut at the
foot; at most four controls in a panel (override rows hold none). In a first view a row has a second line in three cases only:
Results' "Spoiler-free until you've watched", On this phone's "{Pixel 7} gets them", and the sharing switch's outcome, the one
sentence allowed (it shows an outcome, it doesn't explain). A plate's words outside its buttons: the state in ≤ 3, plus on an iPhone
outside the Home Screen the step in ≤ 7. No word more than twice in a group's first lines.
**Citations:** Cowan (2001) for about four chunks; Hassin et al. (2009) for unattended text's cost.
**L1 First impression.** The first 50 ms takes colour, mass and faces before words. Today's plate is rightly the one standout;
Intent's page brings rivals: couch faces, show art on overrides, team logos on held games, a white switch track. **R2.** With the
plate, its yellow button is the only saturated fill and largest target. The You face alone ≥ 40 px; couch faces, art and logos in a
first view ≤ 24 px. With no plate nothing is saturated: chosen states (grey lift, on switch) are the brightest marks after the face
and headings. No red at rest; nothing moves on first paint. **Citations:** Lindgaard et al. (2006) for the 50 ms judgement;
Hershler & Hochstein (2005) for faces standing out first.
**L2 Processing fluency.** One form, one meaning; nearness reads as belonging. Intent's kinds sit straight under On this phone, so
they read as its children: this phone off and a Pixel 7 getting them puts an off switch over three on ones, today's "Chosen · comes
once…" bug in a new place. "Results" (a notification) and "Episode results" share a word 200 px apart in Alex's first view.
**R3.** One form per kind: on/off a switch; a choice of two or three one connected panel, the chosen part a lighter grey lift and a
white label (two cues), the rest muted but ≥ 4.5:1, no label wrapping at 390; a door a row with a right chevron; an ask opens down,
in place. On this phone, the kinds and Couch chat are three panels; only a real child reads as one (an override: indented in its
control's panel, no control of its own). Headings one style: no chevron, no panel edge, never the bar title's size.
**Citations:** Wertheimer (1923) for grouping by nearness and likeness; Reber & Schwarz (1999) for easy forms read as true.
**L3 Perception bias.** Habits are predictions; each broken one costs attention every visit. Today: switches drawn off under
"Chosen", Appearance opening in place among lookalike rows that open pages, the sign-in name in caps, unlike the one you type.
**R4.** The page keeps its shape: skeleton at loaded heights, the Notifications state settled before first paint, every heading at
one y from first paint to loaded; a link paints at its target; a toast never covers the control it confirms; an ask never moves the
tapped control; Back returns to its scroll. The sign-in name as typed. Targets ≥ 44 px (Not now too), type ≥ 13 px.
**Citations:** Clark (2013) for habits as predictions; Owsley (2011) for ageing eyes.
**L4 Decision architecture.** The easiest path decides; showing beats describing. Today the protective defaults sit three taps out
of view, so Joanna can't see she's safe; Sports' Live switches without asking. **R5.** Presets decide and are seen: each control
shows its chosen state in place (casual path: zero taps, one when something's due). The plate is the only call to action. What Undo
can't take back (spoilers sooner, Live, Sign out) asks first in place: two equal buttons, keeping first, neither yellow. The
tinkerer's path is one scroll. **Citations:** Thaler & Sunstein (2008) for defaults; Hertwig & Erev (2009) for showing.

## 2. First views (R6-R11)
**R6 Alex, no phone gets notifications.** *In:* the bar; You (face, "zt_nd_alex" as typed, Edit) ≤ 136; Notifications' heading and
the plate (the state, yellow Turn on notifications, Not now) ≤ 300; Spoilers' heading ≤ 350, Episode results and Sports scores whole,
each with After you've watched lifted; the first held game (teams, "Started Sun 1:00 PM", no score); Appearance whole; Your
couches' heading; a row cut at the foot. *Out:* the kinds, Couch chat, "Chosen", "Recommended", an explaining sentence, a score, a
second yellow, red, couch faces > 24 px. *Eye:* 1 face and name ("mine"); 2 the yellow and its title (the one must); 3 the two
lifted After you've watched; 4 the headings as an index. *Five seconds:* "My phone gets nothing; the yellow turns it on. Results
and scores wait until I've watched." *Words* ≤ 65 (98 today).
**R7 Alex, notifications on.** *In:* You; On this phone, on, its own panel; Reminders, Results, New games, watch alongs and polls,
all on, a second panel, any show override indented under them; Couch chat's three-part panel on Skip spoilers, any couch override;
Spoilers' heading ≤ 620 with up to two overrides (≤ 510 with none), Episode results whole. Another phone only: On this phone off
with "Pixel 7 gets them", the kinds on in their own panel under a gap. *Out:* yellow; "Invites … always on"; the bell's 30 days;
Vibrate (Watch along's). *Eye:* 1 face; 2 On this phone; 3 the kinds' column of switches as one glance ("all on"); 4 chat's lifted
Skip spoilers; 5 Spoilers. *Five seconds:* "My phone gets reminders, results and couch news; the chat skips spoilers; results wait
until I've watched." *Words* ≤ 70 (155 on today's Notifications page).
**R8 Casey (one couch, two shows, no sports, plays nothing; notifications off).** *In:* You; the plate; Spoilers' heading ≤ 350,
Episode results only, its control ≤ 440; Appearance whole; Your couch, its switch and "{Riley} sees you've watched Ep 9 of Below
Deck 13"; the couch's row; the Your shows row (may be cut). *Out:* any sports token (Sports scores, held games, team, league,
"Live"). *Eye:* 1 face; 2 the yellow; 3 After you've watched; 4 Riley's name. *Five seconds:* "Nothing reaches my phone yet; the
yellow turns it on. Results wait until I've watched. Riley sees how far I've watched." *Words* ≤ 60 (94 today).
**R9 On no couch.** *In:* You; the plate or On this phone; Spoilers; Appearance; under Your couch one door, "Start a couch or join
one", not yellow. *Out:* New games, Couch chat, the sharing switch, couch faces, "0 couches". *Eye:* face, yellow, Spoilers, the
Start row. *Five seconds:* "…and I'm on no couch; I can start or join one here." *Words* ≤ 45.
**R10 iPhone in Safari, not on the Home Screen.** *In:* the plate with one yellow, Show me how, the action that works here; Turn on
notifications can't, so it isn't drawn (a button that fails breaks R4); Not now stays. The state ≤ 3 words and the step ≤ 7, the
plate ≤ 340, so Spoilers' heading ≤ 390 and Episode results whole. *Eye:* face, Show me how and its line, Spoilers. *Five
seconds:* "Notifications here need the app on my Home Screen; Show me how walks me through it." *Words* ≤ 65.
**R11 Arriving by a link.** The first paint has the target heading 0-16 px under the bar, Account and Help included (the page gets
end room to reach it); no scroll after paint, no flash: the heading is what the eye meets first, `?page=notifications` the plate or
On this phone under it. *Five seconds (from the bell):* "This is what reaches my phone; it's off; turn it on." Any view ≤ 70 words.

## 3. Where Intent's page fails perceptually, and the requirement instead (R12-R19)
- **R12** The plate's title says the state without "Notifications" (today's own "Off on this phone"), so the word sits only in the
  heading and the button (R1). Named choice: (a) that; (b) keep "Notifications are off" and make the button "Turn them on", which
  fails Andrew, who reads the button alone. Recommended: (a).
- **R13** On this phone, the kinds and Couch chat: three panels, gaps between (R3). The Pixel 7 variant is the cold read's first
  question. A kind on while its override says "Results off here" reads as an exception: indented, no switch.
- **R14** Override rows: name, state, chevron, art ≤ 24 px. Two keep Spoilers' heading ≤ 620 for Alex with notifications on; a third
  pushes Sports scores out of the first view, a fourth Episode results. Named choice: (a) accept (many overrides means a tinkerer;
  Joanna has none); (b) after two, one row "{3} more set their own way" opening Your shows. Recommended: (a), check 3 measures it.
- **R15** Held games: the spoiler shield holds a whole NFL week (about 14) for someone following the league; listed whole, they push
  Appearance and Your couch a screen down and make Spoilers the page. Named choice for Intent: two rows, then "{12} more held"
  opening the list (many games, held height). Recommended.
- **R16** A group of one door (Your shows) is that row, no heading over it (both would say "Your shows", and a heading over one row
  reads as its button). Appearance's panel doesn't repeat its heading.
- **R17** After Turn on notifications, On this phone's switch, on, draws in the plate's old box and the kinds and Couch chat unfold
  below; nothing above moves, so the eye finds the result where the button was (R4; R5, showing what came on). Not now leaves On
  this phone, off, in the same place.
- **R18** An ask (Straight away, Live, Sign out, Remove picture) opens under its control; the tapped control keeps its y; two equal
  buttons, the keeping one first; red only on Sign out's dangerous step. A toast's box never meets the control it confirms or an ask.
- **R19** Cold read: a fresh reader predicts Not now ("will it ask again?"), On this phone off with the kinds on, Results against
  Episode results, Skip spoilers, Straight away, Live, "Started Sun 1:00 PM" with I've watched it, the sharing line, Same as phone,
  an override row. A wrong guess is a finding; Results read as Episode results sends their words to Intent as a named choice.

## 4. Paths, solution, both pages tested, the gap
**Casual.** Andrew: the yellow is one tap; when all is set, the switches and lifts say so. Joanna: her word heads every first view,
After you've watched already lifted, zero taps to be sure; every way to see sooner asks first; nothing on the page or in its toasts
carries a result or score. **Tinkerer** (Conor): one scroll ≤ 3.0 screens (Alex on, two overrides, two held games; Casey ≤ 2.2),
every setting a heading away, overrides under what they override; today, seven pages. **What meets R1-R5:** a first view that is
the state of what people worry about, in place, the must its only colour, Spoilers always in it, the rest an index of headings.
**Intent's spec** passes R2, R5, most of R1 and R4; fails R1 twice (R12; the iPhone sentence), R3 once (R13), R4 once (R11's late
groups), and leaves two lists unbounded against the first view (R14, R15). **Today's page** fails all five. **The gap:** keeping
Spoilers in view as the lists grow (held games above all), and the master switch over on switches, the old bug's new home.

## 5. Checks on the built page (step 4, once), and what to watch for
1. Words per situation (the walker) within §2's budgets; whole page Alex with notifications on ≤ 3.0 screens, Casey ≤ 2.2.
2. One yellow fill, only while the plate shows; none without it; no red at rest.
3. Geometry: You ≤ 136; plate ≤ 300 (iPhone 340); Spoilers' heading ≤ 350 with the plate, ≤ 620 for Alex on with two overrides;
   Episode results whole in every situation's first view; a row cut at every first view's foot, never a clean gap.
4. Text: no sports token for Casey; no score anywhere; "Notifications" ≤ 2 in its group's first lines; no second line in a first
   view but R1's three; no "Recommended", "Chosen", "always on".
5. Choice panels at 390: no wrapped label; chosen differs in fill and label; unchosen labels ≥ 4.5:1. Slow filmstrip (the
   `home-slow.js` pattern): headings at one y at 1 s, 4 s and loaded; the kinds never drawn, then removed.
6. Every `?page=` link: its heading 0-16 px under the bar on the first frame, Account and Help included; Back returns to the scroll.
   Straight away, Live, Sign out: the tapped control's y unchanged; the toast's box never meets the control or the ask.
7. R19's cold read on the story's frames.

**Watch for:** switches on and off at once (On this phone off over kinds on; an override read as a second switch); headings that
look like buttons (chevron, panel, underline, the bar title's size, a heading over one row); an on switch as a white track, a white
block in a column of five; Not now under 44 px; a full-width yellow read as a banner; the outlined Edit or couch faces outshining
the plate; a toast over Sign out's ask.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
