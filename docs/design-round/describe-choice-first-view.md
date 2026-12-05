# "Did you want this, or that?" on Describe: first-view requirements (PFD Mode 2)

Step 2 of docs/DESIGN-PROCESS.md, on [describe-choice-spec.md](describe-choice-spec.md). 2026-12-05.

## The problem

Someone who doesn't know the app's games typed a loose sentence about the game they want ("I want everyone to have something on
the line every episode, like a pile of chips they can lose"), waited, or left and came back, and our AI found the words fit more
than one game. Now they have to tell which they meant from names they've never seen (Betting pool, Double or nothing, Prop bets),
on a phone, without being handed the wrong one, and without reading three rulebooks to find the difference. What gets in the way:
names that carry no meaning for them yet; descriptions in the app's words (a bank, a ticket, a line) rather than theirs; options of
equal weight that make them do all the comparing; and, when the doubt is hidden, a wrong game that looks settled. The user's second
aim cuts the other way: an alternative has to be vivid enough to tempt ("hmmm, actually this other option sounds better").

When the game they mean isn't built yet, the same person needs to learn that fast, without feeling turned away, and see what
they can play tonight instead.

## The derivation, bottom-up

**Foundation: the capacity ceiling.** The constraint: working memory holds about four chunks, and every visible thing is paid for
whether it's read or not. An option carries a name, what you do in it, why it fits, and its rules: four chunks; three options in
full is twelve. The violation: listing each option's rules, a fourth or fifth option, marks across their words, "we filled in",
the examples. **R1: at most three options, each one name and one line, the lines built to be compared; only the selected option
opens to its rules; nothing else competes in the first view.**
*Citations:* Cowan (2001) for about four chunks; Sweller (1988) for cutting extraneous load to leave room for the task.

**L1: the first glance after a wait.** The constraint: the gist of a screen forms in a glance, before reading, and decides how
everything after is taken. After a 16-second wait, or on return from elsewhere, the glance must say "your answer, with one question
for you". The violation: three equal cards read as "it didn't understand me" (a failure); one game card with a quiet "or…" reads as
sure, and the doubt goes unseen. **R2: the first glance shows one group: a question for a heading, the closest game visibly
chosen, the others visibly there to choose in the same group; never three equal cards, never one card alone.**
*Citations:* Lindgaard et al. (2006) for the gist judged in about 50 ms; Wertheimer (1923) for grouping: one region, one control.

**L2: the same shape, so only the difference varies.** The constraint: what's easy to process feels true and trusted, and a
pattern seen before is processed for free. The violation: options described in different shapes (one by what you do, another by
a contrast, "without guaranteed variety"), the app's vocabulary for people who don't know it, and a choice drawn in a new visual
language rather than the gallery's tiles and the sure answer's card. **R3: every option has the same anatomy (the gallery's
icon and name, then one everyday line that starts with what you do), the lines parallel in shape and length, so the only thing
that differs between them is the game; the selected game uses the sure answer's own card and button.**
*Citations:* Reber & Schwarz (1999) for fluency read as truth; Alter & Oppenheimer (2009) for fluency carried into trust and liking.

**L3: recognised, not reasoned.** The constraint: people judge whether they were understood by recognising their own words, not
by reading explanations; a match runs on autopilot, a mismatch fires attention. Most will take a preset choice without weighing
it, so the preset must be the best guess, and a wrong preset must be caught by a visible mismatch. The violation: options told in
the AI's words leave nothing of theirs to recognise; a preset that looks decided gets started without a look. **R4: each option
shows the part of their words it answers (the closest quotes their own phrase; each other names the different thing it would
do, in their terms), and the preset reads as a suggestion ("closest to your words"), not a verdict.**
*Citations:* Seckler et al. (2015) for trust as a perceptual output; Clark (2013) for prediction error firing attention on a mismatch.

**L4: the trail to the right game.** The constraint: the default, the order and the wording of the button shape the choice more
than the options' details; a near, concrete step wants concrete words. The violation: a "Start it" that doesn't say which game; a
switch that costs another ask or another screen; a start that can't be taken back. **R5: the button names the game it starts and
changes the moment another is chosen; choosing is one tap with that game's rules shown at once (no wait); the next step's Back
returns to the choice with the selection kept.**
*Citations:* Thaler & Sunstein (2008) for defaults and choice architecture; Trope & Liberman (2010) for concrete words on a near action.

## R1 to R5

1. Three options at most, a name and one line each; only the selected one opens to its rules; nothing else in the first view.
2. One group at first glance: the question, the closest visibly chosen, the others visibly choosable; never equal cards, never one alone.
3. One anatomy for every option (icon, name, an everyday line that starts with what you do), parallel lines; the sure answer's card and button for the selected game.
4. Their own words on each option: the closest quotes their phrase, the others name their difference in their terms; the preset labelled as the closest, not the answer.
5. A button that names the game and follows the choice at once; a tap to switch, the rules at once; Back from the next step keeps the selection.

## First views at 390 × 844

The sheet's chrome takes about 120 px; about 690 px remain above the home bar.

**A choice:** the question as the heading ("Which did you mean?"), with their words under it on one quiet line (clamped, the rest a
tap away: context after a wait or a return); the group, the closest first and chosen: its icon and name, "closest to your words",
their phrase quoted, its rules sentence for this show and its length; then each other option as icon, name and one line; then Start
with the game's name, and Open it to change more. About 500 px: it fits with room for Change the words.
Out: the other options' rules, marks on their words, "we filled in", the examples, Closest by tapping.
Eye: the question → the chosen option's name and their own phrase → the other names and lines → Start [game].

**Not built yet:** the game they mean named, with their phrase quoted ("a fake friend to play against" → Me vs the bot) and one
line on what it waits on, in a calm look (not an error's); a game that needs a setup gets Set it up; then "Closest you can play
now" as the same group, preset to the first, with Start [game]; Change the words.
Out: the engine's reasons (stage systems, build codes), the struck paragraph of their words (below the fold, as today).
Eye: the named game and "isn't ready yet" → the closest options → Start [game].

## Existing proposals tested

| Proposal | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| The spec's: one control preset to the closest, the selected in full, Start naming it | ✓ | ✓ | ✓ if the lines are parallel | ✓ for the closest; partly for the others | ✓ | The others' lines come from the AI (the gap) |
| Today's "Which game?" with five preset names (Weekly lineup and the rest) | ✗ five | ✗ | ✗ names only, the app's | ✗ nothing of theirs | ✗ an answer asks the AI again | |
| Equal cards, each opening its own screen, nothing preset | ✓ | ✗ reads as not understood | ✓ | ✓ | ✗ two taps every time | Throws away a guess right 10 times in 11 |
| The sure answer's card with a quiet "Or did you mean…" row | ✓ | ✗ reads as sure | ✓ | partly | ✓ | Hides the doubt: the wrong-game risk the user wants gone |
| All three options with their rules | ✗ | ✓ | ✓ | ✓ | ✓ | Twelve chunks |

## The gap

R3 and R4 for the options other than the closest rest on the AI's line for each, and today's lines mix shapes and the app's words
("everyone drafts independently, without guaranteed variety"; "split the couch into teams instead of balancing castaway picks").
The small ask must ask for each alternative's line in everyday words, starting with what you do, about the same length, tied to
their words; the screen falls back to the catalog's own plain line when one is missing or off-shape. The same for not built
yet: the AI must name the game it means (today it sometimes names another base with only a can't line), or there's nothing to
name back to them. Beyond R1–R5: the selected game's rules are a description; a "how it plays" preview (PLAN-game-preview.md) would
let them try before choosing. It stays a tap away on the game's screen, not in the first view.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
