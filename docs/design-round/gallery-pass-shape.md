# The gallery pass and short games: the shape (Intent → PFD → Impeccable)

The redesign lane, session 46 (2026-12-21). The seed: .session-loop/inputs/seed-gallery.md; the verdicts the user took ("take them
all", 2026-12-20): https://claude.ai/artifact/2RMHbsCuq1E6kaFXNEQkUN. Prime Time, named styles only, 390 first. No human in the loop
this session (the session loop): assumptions are marked (A) and recorded in decisions.md.

## Intent (structure)

- **The job of the first view:** "what shall we play?" for someone who has never played fantasy anything. The answer is a short list
  of games described by what you do ("Pick a team", "Each episode"), not a catalog. The data lover's depth (the 35 options, every
  change) is one tap down, inside the tile.
- **G1. Fourteen tiles, three groups, no chips.** With 14 games the chips only hid tiles behind taps; the groups say the same thing
  in the scroll. The groups, in order of how often each is played:
  - *Pick a team:* Fantasy league, Head-to-head league, Outlast, Best ball, Salary cap, Out of a hat.
  - *Each episode:* Survival pool, Prediction sheet, Confidence picks, Betting pool, Rotating host.
  - *Other ways to play:* Season predictions, Together vs the show, Secret Traitors, then Your own (always last).
  A group never shows a tile that doesn't play here; a group with none is left out. Saved games (yours, the couch's) follow as one
  row when there are any (A: the Saved chip's job, without a chip).
- **G2. How long, up front.** One control between Say it and the tiles, preset to where the season is:
  - the options: Just the next episode · The next 3 · To the finale (said "The whole season" before the second episode, "The last N"
    from four left);
  - the preset: the whole run while more than four are left; the last N from four to two; just the finale in finale week;
  - "The next 3" is offered only while it differs from "To the finale"; on an own-pace show it counts from your own next episode.
  - Every tile opens on the chosen run; a tile that can't run on it says why, dashed (never hidden), and opens on its own length.
  The base screen's How long keeps its own choices (stages and all), with "The next 3" added.
- **G3. Ways to play it.** A tile's setup shows its folded types as a connected group, "Ways to play it", right under the sentence:
  the tile's own first (chosen), then each option with its one line ("Knockouts · Lowest score each week is out"). A tap swaps the
  game for that recipe (its spec exactly as its own tile made it), said with Undo; the row's check moves. Four show, "N more" opens
  the rest in place. Options that don't play on this season are left out; coming ones are not shown.
- **G4. Typing still makes any of them.** Find a game (the old Every kind of game, now the line under the tiles) searches the 14 and
  the 35: an option's result says its tile ("Knockouts · in Fantasy league") and opens its tile with it chosen. Say it (the AI)
  unchanged.
- **G5. What moved out.** Bingo, Live calls and Title quote live in the watch along; Trivia on Tonight; Bingo & trivia, Twist of the
  week and Me vs the bot are dropped. None is a tile or an option. Existing games of every type are untouched (their pages read
  their specs, not the gallery).
- **Sports are untouched** (their chips go by length already, and sports aren't shows to users).

## PFD (what's noticed first, load)

- R1 first fixation: the first group's heading and its first two tiles; Say it is a field, read as "or type it".
- R2 load: groups of 6, 5 and 4, each under the 7 limit; one control (How long) before them, a segment of at most three.
- R3 the default bias does the work: How long is preset so most never touch it; a tile's own way is chosen in Ways to play it.
- R4 one yellow: Start on the setup; nothing yellow on the first view but the chosen segment's lift (the app's PICKED).
- R5 no dead ends: a dashed tile or option says why, and opens on what it can do.

## Impeccable (craft)

- Group headings: the app's kicker (type-kicker, italic caps), the count right, muted.
- How long: the setup's Seg (radiogroup) on the card, its caption under it in the small grey line ("Ep 6 to the finale · 9
  episodes"). No new sizes: named styles (text-row, text-detail, text-body-small, type-kicker).
- Tiles keep MenuSquare (the game drawn as its answer: faces, slots, a card) at the same height, so the first group reads as a shelf.
- Ways to play it: the setup's Group and Row; the chosen row carries a check, never a second yellow.

## Part 4: Trivia on Tonight (session 48)

The seed: "it could be an always on 'game' on the tonight screen, and show last weeks answers". What exists: Tonight's one row in You
last watched (night.tsx EpisodeExtras), hidden unless someone had a bingo card or played; the round (trivia.ts) already spoiler-safe by
your mark. No human at the keyboard: assumptions marked (A).

**Intent.**
- T1. One row, never a second: it shows whenever the round has questions (or a bingo card, or a last round to read back), in You last
  watched, so only once you've watched an episode. Its title says what it holds: "Trivia", "Bingo", or "Bingo and trivia".
- T2. The move is on the row: Play, beside the toggle (siblings, never a button in a button), until you've played this week's round.
  Played, Play goes and the line says how you did. A row with nothing to open is one tap to the round.
- T3. One tap down, in order: Bingo (as built); This week's answers once you've played (as built); last round's answers ("Ep 5's
  answers" for a researched batch, else "Last week's answers"): each question, its right answer with a face, ✓ or "You said Di", and
  the couch who got it (never their wrong answers), the couch's scores under it; then the season tally ("Survivor 49 so far"): right
  answers per person, most first, you marked.
- T4. The server keeps no copy of a past round (A: no migration): a researched question reads back by its id, a facts' one from its id
  against today's facts through your mark (marks only move forward, so the answer is the one it was graded on).
- T5. The sheet's score adds the tally's line ("This season: you 7 right · Riley 8").

**PFD.** R1 first fixation: the row's title and its Play (the only control on the row). R2 load: the closed row is one name, one line,
one button; the counts and comparisons wait behind the toggle. R3 no yellow: Play is the outline button (Tonight's strip owns the
yellow). R4 recognition over recall: last week's answers show the right one with its face, yours beside only when it differs. R5 no
dead end: a round with nothing to ask hides; a past question that can't be read back is left out, the score still the stored one.

**Impeccable.** Named styles only (type-label kickers, text-row names, text-detail lines, text-num-row counts); the Avatar faces at 20;
✓ in good, a miss in muted words, never red (a quiz, not a failure). Play: `Btn` optional, h-10, beside the chevron.
