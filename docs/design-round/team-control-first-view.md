# Your team, as one control: first-view requirements (PFD Mode 2)

Step 2 of docs/DESIGN-PROCESS.md, on [team-control-spec.md](team-control-spec.md). 2026-12-05.

## The problem

Someone setting up a game for their couch (often the one who tinkers; sometimes someone who typed one sentence into Describe and
wants to get going) has to settle everyone's team: how many castaways each person ends up with, and which of them earn points each
week. They hold it as one thought ("draft 5, start 3"; "pick 3, they all count"; "six each, your best four count"), and they're
deciding it for people who aren't there: the friend who forgets to set a lineup, the one who's rarely on their phone. What gets in
the way: the thought is asked in pieces, each wanting a number or a word and none showing what it does; the count has no sense of
how many castaways there are to go round, so a team the cast can't fill looks as good as one it can, and the game is fitted to the
cast in a small note under its title or refused at Start; and two of the three ways to score read alike, though one hands everyone
a job before every episode and the other asks nothing. On Describe a piece can go unasked: one tap on "Your best count" makes the
team "best 4", a number that shows only on the Your team row further down ("Draft 5, best 4 count").

## The derivation, bottom-up

**Foundation: one thought, one place.** The constraint: working memory holds about four things, and whatever has to be joined in
the head from separate places spends some of them just being held while the next piece is read. A team is four things (how many
each, how they score, how many score, what the cast allows): at the ceiling before anything else on the screen counts. The
violation: three controls ("On a team" over "1 to 14", "Who scores each week", and "How many of them", which comes and goes with
the choice above it); on the setup screen's Your team they open under one tile of eight (How many, beside How the draft runs). The 5
is held from the first while the 3 is set in the third, and the team itself is put together only on the row behind the sheet. On
Describe it can take both of the group's two questions and still leave its third value unasked. **R1: the team is one question on
one object: how many each, the way they score and that way's number set in one place, with the whole team in view as it changes, so
nothing is carried from one control to the next; on Describe it counts as one question of the group.**
*Citations:* Sweller, van Merriënboer & Paas (1998) for split attention, the load of joining separate sources in the head; Cowan
(2001) for about four chunks.

**L1: seen before it's read.** The constraint: a picture is taken in at a glance, before any word; a few like things are seen as a
number without counting (up to about four), and things alike and close together are seen as one group. The first glance decides
whether a control reads as your team or as a form to fill. The violation: today's glance is a stepper, a three-way segment and
sometimes a second stepper, and the team's shape (five, three of them playing) is a sum to do; "We picked the usual" asks someone
to accept a usual they can't see without reading every control, and someone who won't read (the Picture-First Partner) gets nothing
from it. **R2: the control opens on the team drawn: a seat for each pick, the scoring ones lit and together, the rest apart, so the
shape is two groups seen without counting; the drawing is an answer, not a control (nothing on it looks tappable), and lit is a lift
in light that borrows none of the app's signals (yellow is your move; a dashed outline, a slot to fill).**
*Citations:* Wertheimer (1923) for things alike and close together seen as one group; Kaufman, Lord, Reese & Volkmann (1949) for a
few things numbered at a glance, without counting.

**L2: one sentence for one team.** The constraint: what's easy to process feels right and is trusted, and words met again in the
same form go down more easily each time; the same thing said two ways is processed twice and believed less. The violation: in one
sitting the same team is "How many castaways does everyone pick?", "On a team", "How many of them", "Your best count" with no
number, and on the row "Draft 5, best 4 count"; the ranges describe the engine, not the game ("1 to 14", and "1 to 8" whatever the
team's size); the three ways to score are squeezed into three narrow cells, two lines each, with their difference nowhere.
**R3: one sentence says the team in the words people decide it in ("5 each · you choose 3 to play each week"), the same sentence
wherever the team is said (the drawing's line, the Your team row, what Describe reads back); the drawing, the numbers and the
sentence change on the same tap; the three ways to score share one shape (who counts, then what it asks each week), in the order of
what they ask, so only the difference differs.**
*Citations:* Alter & Oppenheimer (2009) for fluency, in words and in looks, carried into confidence and trust; Dechêne et al.
(2010) for a statement met again processed more easily and believed more.

**L3: the consequence on the face.** The constraint: people choose by how options look and sound, quickly, and explain it after;
a preset is taken without being weighed; and a surprise later (a number that isn't the one they set, a weekly job nobody chose
knowingly) fires attention after the fact and costs trust in what the screen says next time. The violation: "You choose who plays"
and "Your best count" look and sound alike (you, your: some of them count), and the job one of them hands every player before every
episode, the friend who forgets included, is on neither; the count offers 14 to a couch the cast can give 3 each; and numbers change
out of sight: a base's team is fitted to the cast in a note away from the count, and switching between two ways resets the number
to one less than the team (the "best 4" above). **R4: every consequence is on the control before it bites, in the terms it'll be
felt: each way to score leads with what it asks everyone each week ("Your best 3 count: nothing to do" against "You choose 3 before
each episode"), and the count says what the cast allows this couch ("13 still in for 4 of you: up to 3 each"); a tap changes only
what it names, and a number on screen is the number the game starts with.**
*Citations:* Kahneman (2011) for System 1 choosing by look and sound; Clark (2013) for a mismatch with what was predicted firing
attention after the fact.

**L4: the trail runs inside the control.** The constraint: the default, the stops and the next step shape a choice more than its
options' details; a warning that's always there becomes wallpaper, and a signal is seen only by standing out from what's around it.
The violation: the cast's limit is met as Start refusing ("Can't start yet: 4 of you × 4 picks is more than the 13 who can be
drafted"), after the choice and away from the count that caused it, with the way past it (make it shared) said there, not at the
count; nothing on the count says it has reached what the cast allows. **R5: the likely team comes preset; the count stops where the
cast does, and the next tap past it says what would change and offers it there, never doing it on the tap ("4 each means two of you
can have the same castaway": Make it shared), so Start never refuses what the control allowed; the limit's line gains weight only
when it binds, and leads when it binds below the usual (late in a season); every tap applies at once, and Undo takes it back.**
*Citations:* Thaler & Sunstein (2008) for defaults and stops as choice architecture; Green & Swets (1966) for a signal detected only
by standing out from its background.

## R1 to R5

1. One question on one object: how many each, how they score and that way's number in one place, the whole team in view; one question on Describe.
2. The team drawn first: a seat a pick, the scoring ones lit and together, two groups seen without counting; an answer, not a control, lit in none of the app's signals.
3. One sentence for the team in people's words, the same wherever it's said; drawing, numbers and sentence change on one tap; the ways in one shape, in the order of what they ask.
4. Every consequence on the control before it bites: each way leads with its weekly ask, the count with what the cast allows; a tap changes only what it names; the number shown is the number that starts.
5. The likely team preset; the count stops at the cast, and the tap past it says what would change and offers it there; the limit's line gains weight only when it binds; a tap applies, Undo takes it back.

## First views at 390 × 844

On the setup screen the level's header takes about 230 px and Done about 85 px: about 530 px remain. On Describe the sheet's header
takes about 200 px and the Start bar about 125 px; the group is a short scroll down, with about 515 px between them. The team, from
its drawing to its third way to score, is about 420 px: whole in either window, though on Describe, with the group's heading and its
ask, it fills it, and a second question waits below.

**Your team on the setup screen:** the level's title; the team drawn with its line ("5 each · you choose 3 to play each week"); the
count (− 5 +) with the cast's line under it; the three ways as one connected group ("All of them count: nothing to do", "Your best
3 count: nothing to do", "You choose 3 before each episode"), the chosen one on the app's grey lift with its number in it; the row's
other settings (How the draft runs, prices, keepers and the rest) below, their heading at most peeking in. Out: the engine's ranges;
a second stepper under the ways; any of the row's other settings above or beside the team (today's grid puts it beside How the draft
runs); any yellow (Done is the level's foot; the sheet's one yellow is Start, on the game's screen); how fitting works. Eye: the
drawing → its line → the count's line, only when it binds → the chosen way's weekly ask → Done.

**On Describe's answer:** the group's heading ("One thing…" or "Two things your words left open": the team counts as one), "We
picked the usual…", then the team first in the group: its ask on one line, the drawing and its line, the count, the three ways;
another question under a hairline in the same group, below. Out: the same, and any other question above the team's. Eye: "left
open" → the drawing and its line (the usual, seen) → the chosen way's weekly ask → on down to the game, or a tap.

**A draft nobody shares (by turns):** the count's line names the cast for the couch ("13 still in for 4 of you: up to 3 each"); +
stops at 3, and the next tap says "4 each means two of you can have the same castaway" with Make it shared beside it. Eye: the
drawing → its line → the cast's line at the stop → +.

**A draft anyone can share (in private):** the count's line stays quiet ("anyone can be on several teams"); nothing stops the count
but the cast's own size. Eye: the drawing → its line → the ways.

**Late in a season, few still in:** the limit takes the line's place and leads ("6 still in for 4 of you: 1 each"), the drawing at
what the cast allows; Start's warning stays, for a couch that grows after. Eye: the limit → the drawing → the count.

**Everyone counts (an Outlast-style game):** every seat lit; when the game's own scoring needs it, who scores is one line ("They all
count: nothing to do"), not three ways, and the control is about half the height. Eye: the drawing, all lit → its line → the count.

**You choose who plays (a lineup):** the starters lit, the line "5 each · you choose 3 to play each week", the chosen way "You
choose 3 before each episode" with its number in it and, on that way only, what a missed week does (the gap). Eye: the drawing → its
line → the chosen way's weekly ask and its number.

A team past about eight seats, or a lit group past four or five, is read by its line; the seats still show how much of the team
scores.

## Existing proposals tested

| Proposal | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| (a) Today's three controls (On a team, Who scores each week, How many of them) | ✗ three; the team only on the row behind | ✗ fields, nothing to see | ✗ four wordings; the engine's ranges | ✗ no weekly ask; the cast in a note or a refusal at Start; a switch resets the number | partly: preset, applies at once, Undo on the row; no stop at the count | On Describe it can take both questions and leave the third value unasked |
| (b) The spec's one control | ✓ | ✓ to about eight seats; past that the line carries it | ✓ if the row and Describe say its line | ✓ but two things unsaid: a missed week's cost, and whether a switch keeps the number | ✓ | "Best 3" and "choose 3" draw alike (the gap) |
| (c) "Draft N, start M": a sentence with two inline number pickers | ✓ one object | ✗ words to read, no shape | partly: the row's own words for a lineup, none for the other ways | ✗ one way of three; best and all need a word picker; no weekly ask, no cast | partly: a picker can stop at the limit, but its reason and the way past have nowhere to go in a sentence | With a word picker for the way, it's today's three controls in one line |

## The gap

No proposal makes the weekly job visible at a glance: five seats with three lit is the same drawing for "your best 3 count" and "you
choose 3", so the two ways that read alike in words look alike in the picture too, and only the line tells them apart. A mark for
the job (the chosen seats as slots filled before each episode, the best ones lit by the scores) is Impeccable's to try; failing
that, the line carries it, first. None says what a missed week costs under "you choose" (the engine plays your last lineup again),
the fact that makes it kind or not for a couch with someone who forgets: R4 wants it, R1 wants the ways short, so it goes on the
chosen way only, one quiet line. And the cast's line counts who's still in, which is an exit count for a maker behind the latest
episode (the app keeps head counts out past where you are for that reason: the roll call's meter); the draft that follows shows the
cast anyway, but this would be the first place it shows, so it wants checking against the setup's spoiler rule.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
