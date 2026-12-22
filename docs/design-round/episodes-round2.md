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
  the row stops at that square's red foot.
- **Kinds** (Immunity, Reward, Idols) swap the number for two marks: a full square for the bigger one (won it, played it), an outlined one for
  the smaller (won it together, got one), half and half for both. Both named in the key over the grid, in words.
- **The number is in every square,** so the grid is its own table; nothing depends on telling two greens apart.

The ramp, validated (`validate_palette.js --ordinal --mode dark --surface "#0b0e15"`, all four checks pass): #1d5a45, #237458, #2f9b75,
#39b98a, #4fdba6; light ink on the first two, dark on the rest.

## 7. The check, and its one batch

Three fresh agents, frames only, once each: [the critique](episodes2-critique.md) 25 of 40, [PFD](episodes2-pfd-eval.md) 68 of 100, [the cold
read](episodes2-cold-read.md). The scores are from before the batch. Then one batch and one confirming look.

| Found | Now |
| --- | --- |
| A card's lines didn't add up to its number (the vote lines were left out) | every line that scored is on the card, with its points |
| Nothing said you could fix anything | **Fix** beside the episode's date; the page then asks "Tap what's wrong" or takes what's missing. A person's night says "Not right? Tap it" |
| The outcome was titled with the wrong fact, and "nobody's points change" sat under a changed number | "Take this off Kristin?", "Devin, not Jelly?", "Kristin in Lineup League −1.5 → −2.5", "Nobody had Kristin in, so no game changes" |
| "Not Kristin or Cristian" read as leaving them out | their names, and the moment struck through |
| Nobody said who checks | the lower third names the pages it's reading |
| After the fix Cristian still "cancelled votes" with an idol he never played | the linked moment (its words begin with the one coming off) is offered once, never taken |
| Your team was under the first view | the winners became lower thirds (the scorecard's) under the one big plate |
| Dina's red panel by the red word | a tribe is a bar with its name on it; the big tribe plate (rundown) is the deep field with a lit top |
| Worth said three different things | always what it was worth; "+4 to you" under it |
| "Kept" | "No change · It was Jelly" |
| "Out" one episode late in the grid; ties called 2nd; the lit row marked as yours | the red foot under the right one; "Tied 1st with Mike"; a plain lift |
| The reel's marks read as weeks | "Moment 8 of 12" |
| The card's height jumped as a fix landed (seen on film) | it holds its height until the page changes |

**Which season view:** the critique picked the lines for points; PFD and the cold reader wanted the grid for comparing and the lines for one person. So the
recommendation is both in one: the grid, and a name opens that person's line with their episodes (`?tab=cast`; `&v=grid` and `&v=lines` are each alone).
The cold reader went to Castaways for Kilby, but would have found "By episode" only by luck, so his season's door opens it on him.

## 8. The recommended design (the remix, `?d=remix`)

The rundown's plate for who left · the scorecard's lower thirds for who won, and its faces for everyone's night · the reel's plain question on
whatever you open · the checker's lower third for the fix. In order: the episodes' rail, the title and Fix, who left, who won, gaps, your team,
everyone else, how they voted, Add.

**The story:** https://claude.ai/artifact/MDpbXbNi7GRDJQuArGCY5d (private). Waiting on the user: which Episodes design, and which season view.

## 9. Open, and for the build

- **The grid's squares are 20 px wide at 13 episodes** (44 tall; numbers 11 px). A miss lands on a neighbour, whose sheet steps. Past 13 it scrolls.
- **Stats' controls take half the first view.** They're today's own (Faces and Stats, chips, Who, When); folding them is its own step.
- **Points on Castaways** are your game's, named. The settled rule keeps a game's points inside the game; the user was asked in the story.
- **"Won Immunity" is +1 as a group and +4 alone**, by the game's own rules. The rulebook's words don't say which.
- Not drawn: two fixes on one moment, sending with no signal, the overrule's screen, a search in "What was it?".
- **A check found nothing wrong with "a majority of one"** (Ep 8): Devin's was the only vote left after the idol and the Shot.
- **Taken as is from round 1:** the build notes in episodes-shape.md (pricing as `tryResults` does, the route, its states) still hold. New for it: a fix
  carries whose moments come off and go in, so one ask can hold several, and a linked moment is found by its words.
- **Motion:** a name rising out of a mask must be watched by the mask, never itself (it starts outside it and never counts as in view).
- **Running it:** `node scripts/dev-test/episodes-lab-world.js up --stage=complete|traitors|below-deck`, the server on its clock
  (tonight-lab-world.js's header), `episodes-lab-shots.js --set=views|finale|pair|fixes|season|other|before`, `episodes-lab-film.js`, then
  `story-episodes.py` and `story-build.py`. Don't move the world while shots are running: the season's address changes with it.
