# Lane 6 part 5: Impeccable critique

2026-12-20. Lane 6's check, step 1 of 3, on part 5: one form of Show wherever a score is held, one "Show all N" per held
group, the live matchup's head carrying Show once, the Results list without eye-off marks, a flag for a game's end in the bell,
the shown live line ("You're winning · Eagles up 4"), and Hide starters until kickoff. Compared against part 4's
[l6-p4-critique.md](l6-p4-critique.md) (26/40); the look is DESIGN.md (Prime Time).

Frames (390 px, 2x), all under `.ui-atlas/stories/game-types-sports/`:
- Before (part 4's end): `p4-after/alex/home-sports.png`, `games.png`, `league.png`, `league-whole.png`.
- After, held (default shield): `p5-show/alex/home-sports.png`, `games.png`, `league.png`, `league-whole.png`, `bell.png`.
- After, Eagles at Jets shown live: `p5-live/alex/home-sports.png`, `league.png`, `league-whole.png`.
- After: `p5-hide/alex/settings.png` (a Season league's Settings, Who scores each week open).

Method: single context, frames only (no server or browser overlay, per the brief). Detector: `impeccable detect` on held.tsx,
shield.tsx, glance-words.tsx, your-sport-games.tsx, scores.tsx, league-scores.tsx, game-settings.tsx: 0 findings (it checks
source patterns, not copy, counts or consistency across screens). Not scored: the 4:48 AM kickoffs (fixture), display caps on
game names in lists (type pass, waiting on a merge), the Next dev badge and the fixed tab bar cutting the whole-page shots.

## Score: 29/40 (Good)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Status visible | 3 | Held and shown read plainly; but Home's head still says "scores hidden" over a row now reading "Eagles up 4", and four shown live rows say only "under way" |
| 2 | Real world | 3 | Results now name the matchup and say "Your pick:" (part 4's misinformation is gone); Settings says "Episode 12", "goes home" and "every episode" in an NFL league |
| 3 | Control | 3 | Asked first, then "Hide again" in the toast; once the toast goes, no shown screen offers a way back to held |
| 4 | Consistency | 3 | Eye + words everywhere but two places: the Scores strip's bare eye box (right above "Show all 3") and the bell's held lines, which have none |
| 5 | Error prevention | 3 | The ask still guards every Show; one tap can't spoil |
| 6 | Recognition | 3 | One head per group; but the Games sheet's "Show all 3" counts rows folded under "2 more" |
| 7 | Flexibility | 3 | Show all N is the batch the data lover wanted; shown rows give him no numbers to use it for |
| 8 | Minimalist | 3 | Home's three outlined buttons became one head (the right call); the league's live head is now full edge to edge |
| 9 | Recovery | 3 | Undo exists (toast); a lasting hide does not |
| 10 | Help | 2 | "+1", "under way" and "until kickoff" (whose kickoff?) each leave a question; the Hide starters subline is the model to copy |

Up 3 from part 4: the held state now speaks one language and the Results list tells the truth. What's left is mostly what the
words say after you show, and counts that don't say what they count.

## Design specificity

Authored for this product. "NFL · scores hidden · Show all 3" is a spoiler shield said as a broadcaster would, and "You're
winning · Eagles up 4" leads with your verdict, then the score: exactly the order a fan checks. The flag for "is over" is
neutral where the trophy promised a win. The weak spots are generic: "under way" could sit in any app, and the strip's icon-only
eye box is the one held control still borrowed from a media player rather than this product's own Show.

## What's working
- **One head instead of three buttons.** Home's sports card (`p5-show/home-sports.png`) reads games first, control second;
  rows keep their chevrons, so opening reads as opening and Show reads as showing (part 4's P1s 3 and 7 closed).
- **Results grouped under their matchup.** "Bills at Chiefs · Show score" over "Your pick: Chiefs" rows
  (`p5-show/league-whole.png`): nobody reads a pick as the result any more, and no eye-off marks repeat it (part 4's P1 1 closed).
- **The live head carries Show once** and the five rows lost five "game score hidden"s; the group reads in one pass.
- **The bell:** a flag for an ending, every held line "now" under NEW (part 4's P2s 5 and 6 closed).
- **Hide starters' subline states the current outcome** ("Others see your starters as soon as you set them"), not the rule.

## Priority issues

### P0
None.

### P1
1. **[P1] Shown live rows say "under way" and nothing else.** Frame: `p5-live/alex/league.png`. Alex asked to see the score;
   four of five rows answer "Your pick: Over 41.5 · under way", "Hurts · under way", "Smith · under way", "Eagles · under way".
   Grandma can't tell if she's winning those; the data lover gets no total, no yards. The first row proves the pattern works.
   Fix: every shown row in the "You're winning" form, verdict then the number: "Over 41.5 · 31 so far, 11 to go", "Hurts ·
   leads by 40 yds", "1st half · Eagles lead 14-10"; "under way" only when no stat exists yet. Command: clarify.
2. **[P1] Show words in an NFL league's Settings.** Frame: `p5-hide/alex/settings.png`. "Changes start with Episode 12" sits two
   lines above "Since Week 1"; "When a starter goes home"; "No replacements · a window every episode". Not part 5's change, but
   in its frame, and a sports fan reads it as broken. Fix: the sport's span word (Week) and its own exit word ("is out for the
   season", or "leaves your team") from the league's vocabulary. Command: clarify.

### P2
3. **[P2] "Show all 3" counts what you can't see.** Frame: `p5-show/alex/games.png`. The head sits over Season league (a draft)
   and Cowboys at Giants (a pick due), neither held; the one visible held row is Eagles at Jets; the other two hide under
   "2 more". Fix: held rows first, directly under the head; unheld rows (draft, pick due) above it with no head; or the head
   unfolds the group when tapped. Command: layout.
4. **[P2] One number, three units.** "Show all 3" on Home means 3 games; on the league's This week's picks it means "3 results
   hidden" (and its toast then says "3 games shown", held.tsx line 36); the strip says "3 games" for a different set. Fix: name
   the unit where it differs, "Show 3 games" / "Show 3 results", and the toast echoes the button. Command: clarify.
5. **[P2] Home's shown row says the score, not your standing, under a head that still says hidden.** Frame:
   `p5-live/alex/home-sports.png`: "NFL · scores hidden" over "5 picks · Eagles up 4". Andrew drives by Home, not the league.
   Fix: the row says the league's verdict, "5 picks · You're winning 1", and the head counts what's still held ("2 hidden ·
   Show all 2"). Command: clarify.
6. **[P2] Two held forms remain.** The Scores strip's bare eye box sits directly above "Show all 3" for the same Bills at Chiefs
   (`p5-show/home-sports.png`); the bell's "Your pick's result is waiting" has no Show at all (`bell.png`). Fix: the strip's box
   gets the compact form of the same control (eye + "Show", same ask); the bell's held line gets "Show score" on its right, as a
   row does. Command: polish.
7. **[P2] No way back to held once the toast is gone.** Frame: `p5-live/alex/league.png`: the shown head reads just "Live".
   Fix: a shown head keeps a quiet "Hide" in the Show's slot (text button, same 44 px target) until the game is final.
   Command: harden.
8. **[P2] "Until kickoff" is ambiguous in a week of many games.** Frame: `p5-hide/alex/settings.png`. Each starter's own
   kickoff, or the week's first? Fix: "Hide starters until their game starts"; the on-state subline says "Others see each
   starter when his game kicks off". Command: clarify.
9. **[P2] "Who wins? · +1" under WHO WINS.** Frame: `p5-show/alex/league.png`, Coming up. The title repeats and "+1" is
   opaque; the Games sheet shows the same game with a due dot and "locks Wed 4:48 AM", the league row with neither. Fix: "Your
   pick due · locks Wed 4:48 AM" with the due dot, as the sheet does. Command: clarify.

### P3
10. **[P3] The live head is full.** Logos, "Eagles at Jets", the live dot and a 150 px Show score fill 390 px; "Commanders at
    Buccaneers" will truncate. Fix: let the name wrap, or drop "Live" to the dot alone when Show is present. Command: harden.
11. **[P3] An outline flag reads as "report".** `bell.png`. A chequered flag says finish. Command: polish.
12. **[P3] On the bench's subline wraps three lines in a narrow column** (`settings.png`); give the text the stepper's width
    or shorten to "Backups score only once started". Command: layout.
13. **[P3] The on and off switches differ only by grey tone.** `settings.png`: on is a grey track with a white check, off a dark
    track. Give on the Prime Time white (yours) or the accent. Command: polish.
14. **[P3] The Scores strip leads with a final while a game is live.** `p5-live/home-sports.png`: "1 live", BUF/KC first;
    the live Eagles at Jets isn't in the first view. Verify the strip's order. Command: harden.

## Personas
- **Joanna (forgets):** comes back to the league days later and the Results list now tells her the truth: her picks, under the
  game, held. If she showed Eagles at Jets and the toast went, she can't put it back (issue 7).
- **Andrew (drives by):** Home is one line and one button, a real gain. Shown, he sees "Eagles up 4" and still doesn't know if
  he's winning (issue 5); "Show all 3" shows games he never saw listed (issue 3).
- **The data lover:** shows the live game and gets "under way" four times (issue 1); Settings calling NFL weeks episodes
  costs the app his trust (issue 2).

## Questions to consider
- Should "shown" have a look of its own (the score in `type-num`, a Hide in Show's slot), so the two states are a pair?
- If the held head counts games, should it list them on tap rather than show all at once?
