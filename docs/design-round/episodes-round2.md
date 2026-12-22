# Episodes, the second mock round, with Castaways' season view

2026-12-21, evening. Round 1 is [episodes-shape.md](episodes-shape.md) and its papers. The user, after its story: "The grid is too similar to
the castaway tab isn't it", "Let's mock up again with our tools that have made the best uiux before." This page is the whole round: each
skill's part, in the order they ran, then the check and what came of it.

## 1. What lives where (Intent: organize)

Two tabs, two questions. A person never has to know which one holds a fact, because each opens the other at the right place.

| Tab | Its one question | Unit | Never holds |
| --- | --- | --- | --- |
| **Episodes** (second in the bar, a list icon) | What happened in this episode, and is it right? | a moment | a season table, a total across episodes |
| **Castaways › Faces** | Who's in it? | a person | numbers |
| **Castaways › Stats › Totals** | Who has the most of one thing? | a person's total | an episode |
| **Castaways › Stats › By episode** (new) | How did their season go? | a person's episode | what happened in words (that's the square, opened) |

**The doors, both ways:**
- A square (Kilby, Episode 8) → his moments that night, each a tap from its fix → "All of Episode 8" → Episodes on Ep 8.
- A person in an episode → their night → "Kilby's season" → Castaways, Stats, By episode, on his row.
- Tonight's boxes → Episodes on that episode.
- Back always goes where you came from.

**Labels.** "By episode" beside "Totals": both say what the numbers are cut by. Turned down: "Season" (Stats already says "Season so far" in
its span), "Grid" and "Race" (they name the drawing, not the answer).

**Whose points?** The show's tabs hold the show's facts, so the season view says whose points they are in words, as the season's stats
read already does (`pointsFrom`: "Points in Lineup League"). A watcher has no Points and starts on Immunity.

## 2. The structures (Intent: wireframe)

The same parts are in all three: which episode, the big moments, the small ones, your points, the fix on the thing itself, Add. What
differs is **what the page is made of**.

| | The rundown | The scorecard | The highlight reel |
| --- | --- | --- | --- |
| The page is | the show's parts as chapters, in the show's order | the result in lower thirds, then everyone at once | one moment at a time |
| You move by | scrolling | looking | swiping |
| Big moment | a full-width plate: the faces, their colour, the name | a lower third | a whole screen |
| Small moment | a quiet row in its chapter | a chip on the person's face | its own card, later |
| A mistake shows as | a part with nobody in it | two chips that can't both be true | a card you say "Not right?" to |
| Costs | long | the order is lost | slow to check a whole episode |

**Castaways › By episode**, two versions: **the grid** (look up any number: a person a row, an episode a column, the whole season on one
screen with no scroll) and **the lines** (see one person's season against everyone's: every season a line, theirs lit, then a small chart
a person).

**One screen changes in every direction:** votes. Round 1 squeezed four counts into one grey sentence. They're a board now: a line for each
way the vote went, with the faces in it.

## 3. What's seen first (Perception-First Design: solve)

**The problem:** someone wants to know what happened in an episode, see at once if it's wrong, and put it right. Round 1 stopped them
with a list where every line weighed the same.

- **Foundation, load.** *Constraint:* three to five things at once. *Violation:* Ep 8 was 17 rows of one size. **R1. One episode is at
  most five big things; everything else hangs on a person you already know.** **Citations:** Cowan (2010) for the limit; Miller (1956) for
  chunking small facts under one known thing.
- **L1, first impression.** *Constraint:* what a page is, is judged in a blink, from pictures. *Violation:* 44 px faces, all alike.
  **R2. The largest picture on the first view is the episode's biggest news, and who won and who left never look alike.** **Citations:**
  Lindgaard et al. (2006) for the 50 ms judgement; Treisman & Gelade (1980) for one feature that pops out.
- **L2, fluency.** *Constraint:* a sign that means two things is read as neither. *Violation:* red was "went home" and Dina.
  **R3. One sign, one meaning: leaving is a grey photo and a red word; a tribe is always its name; white is yours; green is right.**
  **Citations:** Reber & Schwarz (1999) for easy reading and felt truth; Alter & Oppenheimer (2009) for trust.
- **L3, what they'll do.** *Constraint:* people act on what they're looking at. *Violation:* "Is anything wrong?" at the foot. **R4. The wrong
  thing is the thing you tap, and contradictions sit side by side.** **Citations:** Nisbett & Wilson (1977) for action first; Clark (2013)
  for a mismatch drawing the eye.
- **L4, deciding and trusting.** *Constraint:* a change nobody saw happen isn't believed. *Violation:* the total stood still after a fix.
  **R5. The fix is watched: the number that was wrong is the number that moves, in its own place, and it always equals its rows.**
  **Citations:** Hertwig & Erev (2009) for shown over described; Rensink et al. (1997) for changes missed without motion.

**The first view of each** (390x844; at 667 the first line of each still stands whole):

| Screen | First | Second | Third | Never in it |
| --- | --- | --- | --- | --- |
| Rundown | the episode's title over the show's art | the first chapter's winners | your points | a row of small things |
| Scorecard | who left, then who won, as lower thirds | the first row of faces | your points | the votes |
| Reel | one moment, whole | what it was | whose it was worth something to | any other moment |
| Grid | the colour of the whole season | the highest season (first row) | your lineup's squares | words in a square |
| Lines | one lit line | where it ends against the rest | the face at its end | twenty names |

## 4. The shape (Impeccable: shape, then bolder and delight)

Mode: Operate, in Prime Time (DESIGN.md), nothing new in the world. Nobody could be asked mid-session: the user's decisions above are the
answers, and their review is the confirmation.

- **Job:** on the sofa, the morning after. "What happened?", or "that's not right".
- **Focal moment:** a wrong number correcting itself.
- **Bolder, on one part: the plates.** The app's own signature (two halves in their colour, the picture at the outer edge fading into it)
  drawn for people: winners in the show's colour, a tribe in its own with its name as the picture, who left drained to grey. Everything
  else goes quiet to let them.
- **Delight, on one part: the checker's lower third.** Send a fix and a lower third rises over the tab bar, as a broadcast corrects itself:
  "Being checked", then "Fixed" with what moved. It's where Take it back lives. It replaces the toast.
- **Not doing:** a grid here, a legend sentence under anything, a tick for "sure", yellow at rest, a tribe's colour as a bare line.

| Round 1's fault | Now |
| --- | --- |
| The vote line in one grey block | the vote board |
| Red is leaving and Dina | R3: no tribe edge on a face in Episodes; a tribe is a field with its name on it |
| The total doesn't match its rows | the total is worked out from the rows shown, in every state |
| The sender's name changes | whoever sent it is on it through all three states |
| Two couch faces, one fox | the couch's faces come from the couch's own picker |

## 5. What moves (the motion-design skill)

One personality, the app's own (docs/design-round/tonight-motion/): Energetic held to no bounce; the house ease-out; 160, 280, 480 ms. Only
transform and opacity. Reduced motion: a short fade and the end state.

| Moment | Feeling | What moves |
| --- | --- | --- |
| A part comes into view (once) | an event | the plate's picture slides in from its outer edge (24 px), its name rises out of its baseline; the points last |
| Who left | weight | the photo drains to grey over 600 ms; the red word snaps in after |
| The faces | a board filling | they rise 8 px in a 30 ms cascade, only those on screen |
| **A fix lands** | **a scoreboard correcting itself** | 1. the wrong chip lifts out; 2. the number rolls, digit over digit, to the right one; 3. the lower third turns from Being checked to Fixed. In that order, 900 ms in all |
| Being checked | alive, not anxious | the app's band of light crosses the lower third, once every two seconds |
| The reel | following the finger | the platform's own scroll; the place marks fill |
| Another kind in the grid | same people, another question | squares fade between kinds in 160 ms; rows glide to their new place (420 ms, the app's restack) |
| Another person in the lines | one of many | the lit line draws from Episode 1 (480 ms); the old one falls back to grey |

## 6. The season as a picture (the dataviz skill)

- **Form.** Magnitude over two axes is a heatmap; one against many is emphasis (one lit, the rest grey). Never 21 colours.
- **Colour, the grid:** one hue, the app's green, in five steps by lightness, so it reads without colour vision. Validated with the skill's
  script as an ordered ramp on the night ground (below). A loss isn't green or red: the number, muted, on the ground. Nothing at all is
  a small dot.
- **A square says, at a glance:** how much (its step), the number itself, whether you had them in (a white top edge). Where someone left,
  the row stops at a red "Out".
- **Kinds** (Immunity, Reward, Idols) swap the number for two marks: a full square for the bigger one (won it, played it), an outlined one for
  the smaller (their tribe won, got one). Both named in the key over the grid, in words.
- **The number is in every square,** so the grid is its own table; nothing depends on telling two greens apart.
