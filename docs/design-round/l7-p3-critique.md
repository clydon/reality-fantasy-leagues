## Method

Method: dual-agent (A: design review of the frames and source · B: the impeccable detector on sections.tsx and champion.tsx). No dev
server for this run: frames only, no browser overlay. Frames: before (HEAD) mid/final/end-alex; after mid, before, final, end-alex,
end-riley, at 390 px.

Score: 26/40

Acceptable band (20-27), a clear step up from HEAD (about 23 by the same yardstick): weaker before on status, error prevention and
recognition, stronger only on minimalism.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | System status | 3 | Set and your standing, in the plate; HEAD said only "4 of 4 lineups set" |
| 2 | Match real world | 3 | "Lost to Riley by 2 points" fixes a misread; "5 in a row" and "tied with 2 others" don't say what or who |
| 3 | User control | 3 | A row opens its game; the champion plate's close has Undo |
| 4 | Consistency | 2 | "and N more games" acts two ways; the champion lines all open one game; six chevrons in one hero |
| 5 | Error prevention | 3 | The unmakeable "Fill a spot" is no longer offered |
| 6 | Recognition over recall | 3 | Standings no longer a sheet away |
| 7 | Flexibility | 3 | Row to its game, count to the Games sheet |
| 8 | Aesthetic / minimalist | 2 | The hero grew; "ZT SURVIVOR" now sits on the host's face; the couch left the first view |
| 9 | Error recovery | 2 | If the hub's games fail, the plate falls back to "Ep 6 next" with no sign the standings are missing |
| 10 | Help | 2 | Nothing says what "5 in a row" counts or who "2 others" are |

## Design specificity

Authored for this product: each row speaks its game's own unit ("The couch has 1 life left", "1 point behind Jordan"), "All set for
the finale" never repeats "Finale next", danger-first comes from the game logic. The rows' form is generic (bold name, muted sentence,
chevron: a settings row), so on a poster-like hero they read as a menu inside a poster. The champion plate (winners' faces, yours
ringed) stays the most product-specific surface.

Detector: exit 0, no findings in either file, changed lines or old. Its purple/violet rule was off (DESIGN.md declares chart-orchid).
Static scanning can't see contrast over the photo, layout at 390 or the art's crop; those findings below come from the frames.

## What's working

1. The plate answers "how am I doing" in the bell's and the slide's words, so a fact reads the same everywhere.
2. Colour restraint: no yellow on a nothing-due plate; one red, first (final-alex), and it pops.
3. The champion plate went from three rows of thirteen faces (HEAD end-alex) to one row of four; lines wrap, the count says "games".

## Priority issues

1. **[P1] The champion plate names games by list order, so the winner's season shrinks.** Alex won 5 of 13 (HEAD's five ringed
   faces); after names Couch Cup and Pool Party and two losses ("Jordan won · you were 2nd" twice), and hides Guillotine, Cut & Redraft
   and Together in "and 9 more games". The end is the season's peak. **Fix:** order wins first, then your best places; say the tally
   in the title ("You won Couch Cup and 4 more" or "You won 5 of 13"). Command: /impeccable clarify.
2. **[P1] Every champion line opens the headline's game.** The whole plate is one NavLink: "Lineup League · Jordan won" (end-alex)
   opens Couch Cup; on end-riley every line opens The Market. Each line has its own game's scent. **Fix:** each line its own link to
   its game; the headline and faces to the headline's game; the count its own target. Command: /impeccable harden.
3. **[P1] The grown plate costs the art and the couch.** In mid, before and final, "ZT SURVIVOR" crosses the host's mouth and its
   chevron sits on his chin; the glass covers the landscape; at 844 tall only "ON THE COUCH" shows at the fold (HEAD showed Riley's
   and Jordan's items). **Fix:** when the plate has rows, re-anchor the photo so the subject sits above the title band; check at 844
   that one couch item stays in view, and if it can't, cap the rows at two plus the count. Command: /impeccable layout.
4. **[P2] A tick over a red row, and red on "might go" while "Out" is quiet.** final-alex: "All set for the finale" ticked, then
   "The couch has 1 life left" in Live Red with nothing to do about it; the red wins and the tick reads as a mistake. DESIGN.md's red
   is for leaving; the cast rail draws "OUT" red, this plate leaves Out quiet and last. **Fix:** a named choice for the user: (a)
   DESIGN.md says "about to go home" is red; or (b) the red goes on a short tag word ("Last life", "At risk") and the sentence stays
   muted. Either way Out matches the cast rail, and the danger has a word, not colour alone (WCAG 1.4.1). Command: /impeccable colorize.
5. **[P2] "and N more games" does two things.** Set plate: its own button with a chevron, opening the Games sheet. Champion plate:
   muted text inside the one link, no chevron (end-alex, end-riley). **Fix:** the champion's count gets the same chevron and target.
   Command: /impeccable polish.

## Persona red flags

- **Jordan (first-timer):** six chevrons in the hero; can't tell the "All set" head opens the show while rows open games.
- **Casey (one-handed, between things):** 44 px rows are fine; the couch chat, the reason to open Home between episodes, now needs a
  scroll.
- **Sam (accessibility):** danger is colour alone on "The couch has 1 life left" (no danger word read aloud). Live Red #ff4d5e on the
  78% glass over the sunset is about 4.6:1 at 14 px: AA, thin. Champion faces are aria-hidden, so the lines carry meaning: fine.
- **Grandma (three games):** her best case, three rows and no count, still reads as three sentences in three units with no figure
  or face to see; "1st" weighs the same as "2 points ahead of Jordan", so her places don't pop. Fails "seen, not read".

## Minor observations

- before-alex: "Starts Ep 6 · 4 playing" twice; the "13 games start Ep 6" collapse fails once one game (Together) has started.
  Collapse the matching ones: "Couch Cup, Lineup League and 9 more start Ep 6". "4 playing" is a count of others, ruled off the plate.
- "EP 6" in the tag and "Ep 6" in the title under "UP NEXT · Season 51": the title can be "All set".
- The tick renders on every set plate with rows, including "Nothing to set for Ep 6", where the copy deck has no tick.
- Two left edges in one box: the title starts at about 116 px, the rows at 42 px; the shape doc said rows under the title's text.
- A fourth game in danger hides in the count with no word: "and 10 more games · 1 at risk".
- Champion face labels carry coloured squares with no key on Home: four colours that mean nothing here.
- end-riley: the champion plate, then a second full "UP NEXT · ZT TRAITORS" hero with an empty dark middle: two heroes, no first stop.
- The new glance words (head to head, worth, Knockouts, co-op's end, couch teams' end) appear in none of the frames: unverified here.

## Questions to consider

- Should standings live in the hero at all, or in a compact "Your games" band under On TV, so the hero stays about tonight and the
  couch stays in view?
- If grandma must see rather than read, should a row lead with a figure (a big place numeral, the face you're chasing)?
- Is "about to go home" Live Red? Decide it once in DESIGN.md; the plate, the reveal and the cast rail answer it three ways today.

Questions skipped: this check runs for the main session, which carries the choices above (issue 4's a/b, the first two questions) to
the user. Snapshot not persisted to .impeccable/critique: this check may write only its three files.
