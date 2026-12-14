# Check the results: first-view requirements (Perception-First Design, Mode 2)

On [results-check-journey.md](results-check-journey.md), before building. Phone at 390 × 844, dark, the Lower Third world, one
yellow a screen. Readers: the site admin on the desk the morning after (watched it, wants it right and quiet), the same admin who
hasn't watched (names hidden, must learn nothing), and later a plain couch member who reads a headline and a button and no more.
A short derivation: one requirement a layer.

## The problem

Someone suspects an episode's results are off. They want to know whether they are, how, and to put them right once. What stops
them today is that the answer arrives as a sentence of four counts and then eight separate decisions, each of which tells every
player something changed.

## The layers, bottom up

**Foundation (how much can be held at once).** *Constraint:* about four things are held at a time, and marks nobody consciously
reads still use up that room. *Violation:* today's preview is four numbers in one line of text, then eight sheets. *Violation risk
in the spec:* eight rows that each carry a mark, a face, a name, a moment, a count, a source count, points and a tick is sixty
things, so nothing is read. **R1: When the check lands the sheet offers four things and no more: the tally, the list as one block,
Tell players, the button. A row is three things at one size: its mark, its moment (the count riding on the moment), its tick. A
face and a name appear once a person, never once a row. Source counts show only on a row that differs from the rest; points and
who said what are a level down. Nothing that's fine is listed.** *Citations:* Cowan (2001) for about four chunks held at once;
Hassin et al. (2009) for unattended visual detail still spending working memory.

**L1 (the first impression, here the moment the check lands).** *Constraint:* the verdict is taken in before a word is read, from
size, shape and the one hot colour; if that first read is wrong or empty, the rest isn't looked at. *Violation risk:* "7 missed, 1
wrong", "Nothing to fix" and "Couldn't check" as three titles in the same type over the same grey sheet read as the same thing.
**R2: The tally is the largest thing on the sheet and the outcomes differ in shape before words. Differences: two numbers, each
beside its mark, a list under them, and the yellow button. Nothing to fix: one large tick, no numbers, no list, no yellow anywhere.
Not there yet and Couldn't check: no tick, no numbers, an outlined button. Yellow appears only on Correct Episode 12, so its
presence alone says "there is something for you to do"; ticks, the switch and the marks are never yellow.** *Citations:* Lindgaard
et al. (2006) for judgements formed in the first 50 ms; Leder et al. (2004) for perception and classification coming before any
evaluation of content.

**L2 (fluency: one sign, one meaning).** *Constraint:* what's easy to process is believed; a sign that means two things makes
every use of it slower and less trusted. *Violation risk:* a small tick used for "this source answered", "this row is chosen" and
"this result is fine"; a row tick (include this change) and a person-level switch (this happened) looking alike; Missed and Wrong
told apart by a colour. **R3: Each sign has one meaning everywhere it appears (the title's tally, a row, a person's level, the
hidden counts, the check row on the Episode page). A small tick in a square means only "chosen". A switch means only "it
happened", and lives only on a person's level. Sources are names that light up, with no tick. Missed and Wrong differ in four ways
at once, none of them colour: the word, always written; the sign (a plus for Missed, a cross for Wrong); the fill (Missed is a
hollow tag, it isn't in the games yet; Wrong is a solid tag, it's in them now); and the place (Wrong is first under its person,
and a person with a Wrong is first in the list). The pair must still read with the screen in greyscale.** *Citations:* Reber &
Schwarz (1999) for ease of processing read as truth; Alter & Oppenheimer (2009) for fluency carrying over to confidence and trust.

**L3 (prediction: what the eye and the thumb expect next).** *Constraint:* people run on prediction; a thing that isn't where it
was expected gets attention, and a thing that moves under a thumb gets tapped by accident. A change that happens away from where
the eye is resting is missed. *Violation risk:* the sheet growing when the list arrives; the button fading in under a resting
thumb; the confirmation appearing somewhere the person isn't looking; rows closing up when one is unticked. **R4: Nothing moves.
The sheet's height, the title's line, the sources line, the foot and the button's plate are in place from the first frame of
Checking; landing changes words and opacity only. The title changes in place, one line above the sources the eye was watching
light up. The button's plate is there, dimmed and wordless, while checking, and takes no tap for a third of a second after it
lights. After landing no row moves, folds or leaves; an unticked row dims where it is. After Correct, the confirmation is the
highest-contrast thing on the screen (the toast's white plate), and the row the person started from says it too.** *Citations:*
Clark (2013) for prediction as the default and violations as what draws attention; Kahneman (2011) for acting on autopilot
before checking.

**L4 (the decision: the right tap is the easy one, and its side effects are seen).** *Constraint:* a default is taken; a
consequence that's described far from the action isn't weighed; a take-back is used when it's with the thing it takes back and
feared when it looks like the main action. Someone who can't see the content trusts the source or nothing. *Violation:* today
there is no default (eight decisions) and no choice about telling players. *Violation risk:* Tell players read as a second
action, or not seen at all on the way to the button; Undo under the thumb that just tapped Correct. **R5: Everything two sources
agree on is ticked and Tell players is on, so the likely answer is one tap. Tell players is a switch in the foot directly above the
button, in the path the eye takes down to it, bone and never filled yellow, its state said by a word that changes (its line), not
by colour alone; its line is one line. Undo is never in the sheet: it's on the end of the toast at the top of the screen, the far
end from the button, so a second tap can't land on it, and it stays as a quiet text action on the check row. The sources are named
directly under the tally, because with names hidden they are the only reason to trust it.** *Citations:* Hertwig & Erev (2009) for
shown consequences weighing more than described ones; Trope & Liberman (2010) for concrete words on a near-term action; Seckler
et al. (2015) for trust read from what's visibly there.

## R1 to R5

1. Four things when it lands (tally, list, Tell players, button); a row is mark, moment, tick; a face once a person; nothing
   that's fine.
2. The tally the largest thing; found, nothing and couldn't told apart by shape; yellow only on Correct Episode 12.
3. One sign, one meaning; Missed and Wrong differ by word, sign, fill and place, and survive greyscale.
4. Nothing moves: every part in place from the first frame of Checking, the title changing where the eye is, rows fixed after
   landing, the button's place known before it's live.
5. The likely answer preset; Tell players above the button and unlike it; Undo at the far end on the toast and quiet on the check
   row; the sources named under the tally.

## The solution that meets all five

**What must be noticed first when the check lands:** the tally, in the title's place, the largest type on the sheet, each number
beside the mark its rows carry (so the title is the key to the list). Second, because it's the only solid tag among hollow ones,
the first Wrong.

**The first view at 390 × 844, differences found, top to bottom:**
- the title: `7 missed, 1 wrong`, the plus by the 7 and the cross by the 1; under it `Episode 12 · Survivor 51` (R2, R3);
- the sources line, one muted line of names (R5);
- the list's caption, small and muted: `Missed goes in. Wrong comes out.` (R1: the only sentence above the list);
- the list: Eric Macksoud's face and name, then his three rows with the Wrong on top; Mike Pinsky and his two; the next face
  showing. The marks sit in one column down the left edge, so the eye runs down the tags without reading the moments. The list's
  bottom edge cuts through a row, so it's seen to go on (R1, R3);
- the foot, on a raised panel that doesn't scroll: `Tell players` with its line and its switch, then **Correct Episode 12**, full
  width, yellow (R2, R5).

**What must never move (R4):** the sheet's top edge and height; the title's line; the sources line; the foot and the button; any
row after it has appeared; a person's place in the list; an added moment on a person's level (it stays where it was tapped).

**What's too heavy, and where it goes:**

| Too heavy for the first view | Where it goes |
|---|---|
| A source count on every row | Said by the sources line once. A row says it only when it differs (`2 of 3 sources`) |
| Points on a row | The person's level; `See what moves` if the user wants it |
| A face on every row | Once a person, 40 px, the name beside it |
| The people with nothing to fix | Behind `Change something yourself` |
| `Left alone` | Under the agreed list, muted, below the first view. It never looks like a job: hollow ticks, no marks at full strength |
| A count on the button | The title has it. The foot says `7 of 8 chosen` only after an untick |
| A legend as a full sentence at body size | One 13 px muted line, and the title's own marks |
| A tick on each source | The name lights. The tick is kept for "chosen" |
| A second filled button anywhere | Done, Check again and Try again are outlines; a person's Done is bone |
| A paragraph about what Tell players does | One line that changes with the switch |

**The order the eye takes, state by state:**

| State | First | Then | Then | Last |
|---|---|---|---|---|
| Checking | `Checking Episode 12` | The sources' names lighting, one at a time: the only thing moving | | The dimmed plate at the foot: where the button will be |
| Differences found | The tally, changed in place | The solid Wrong tag, the odd one out | Down the column of marks, faces as the breaks between people | Tell players, then the yellow button |
| Names hidden | The tally | Three count rows wearing the same marks, the numbers large | The sources' names: the reason to trust it | Tell players, the button |
| Nothing to fix | The large tick | `Nothing to fix` | The one line naming the sources | **Done**, outlined. No yellow on the screen |
| Not there yet · Couldn't check | The title, with no tick and no numbers | Its one line | | The outlined button |
| A person | The face and name | Their rows, the changed ones marked | `Add a moment` | **Done**, bone |
| Applied (the sheet has gone) | The toast's white plate at the top: `Episode 12 corrected` | `players hear in 10 seconds` | `Undo`, on the toast's end | The check row, where the person started: `Episode 12 corrected` |

**How much is read before the main button.** To tap it knowingly: the tally and the button's own words, seven words. On the way,
if they're read: the caption (six) and Tell players with its line (eleven). No more than about thirty words outside the list on the
first view, no sentence longer than one line, and no paragraph on any state. The list's rows are there to be glanced down, not read.

**Where Tell players sits.** In the foot, directly above the button, the full width, label on the left and switch on the right, on
the same raised panel as the button so the two read as one decision: this is what will happen, and this is whether people hear.
It can't be scrolled away, so it's seen on every path to the button. It doesn't compete: it's a switch and not a button, bone and
not yellow, and half the button's visual weight. Its state is said three ways: the knob's side, the fill, and the line under the
label (`Everyone who has seen Episode 12 gets one notice.` / `Nobody is told. Each game's History still shows it.`).

**Where Undo sits.** Not in the sheet: until the button is tapped there's nothing to undo, and every tap before it is undone by
the same tap. After it, on the toast's end at the top of the screen, as far from the button's place as the phone allows, for 10
seconds, with the words that say nobody has heard yet. After that, as a quiet text action on the check row, never filled, never
yellow.

**Missed against Wrong, without colour.**

| | Missed | Wrong |
|---|---|---|
| The word, always written, in the tag | `MISSED` | `WRONG` |
| The sign in the tag | a plus | a cross |
| The tag's fill | hollow, an outline: it isn't in the games yet | solid: it's in the games now |
| Its place | after any Wrong under the same person | first under its person, and its person first in the list |
| In the title | the plus by its number | the cross by its number |
| To a screen reader | `Missed … Goes in.` | `Wrong … Comes out.` |

If Impeccable adds a colour it's a fifth cue: only on Wrong, only if DESIGN.md's Red Is For Leaving reads as allowing it for a
result being taken out, and never yellow. The check is the greyscale shot.

**An unticked row:** its tick box is empty and the row is at about half strength. Two cues, neither a colour.

## Against the proposals

| | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Today: Paste an answer, the text preview, eight Disputed sheets | fails (four counts in a sentence, then eight screens) | fails (no verdict, only a sentence) | fails (no marks at all) | passes | fails (no default, no choice about telling, eight notices) |
| A fantasy app's stat-corrections table (player, stat, was, now, points) | fails at 390: five columns a row | fails (a table has no verdict) | partly (signs on the points only) | passes | passes for the default, has no telling switch |
| The journey as first written | partly (source counts and points on rows) | partly (people in cast order could put the one Wrong below the first view) | partly (a tick on each source) | partly (an empty foot while checking, the button arriving under the thumb) | passes |
| The journey as amended by this step | passes | passes | passes | passes | passes |

**What this step changed in the journey** (PFD decides what comes first and how much is at once; the journey is updated to match):
a person with a Wrong goes first; points come off the list's rows; sources light instead of ticking; the button's plate is in the
foot from the first frame and waits a third of a second before taking a tap; the legend is a small caption.

## The gap

Nothing today or in the familiar apps gives a verdict before a list (R2), or lets the person decide whether players hear (R5).
Those two are the new parts: the tally as the sheet's title, wearing the marks, and the foot that holds the switch and the button
together. The list between them is a familiar review-changes list with fewer things on a row.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
