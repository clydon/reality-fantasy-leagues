# Round e3r: the Perception-First Design check

One pass (perception-first-design:evaluate) on the round's renders at 390 × 844, judged against e3r-first-view.md (R1–R5) and
e3r-spec.md. Items already fixed after the shots were left out. Paths are under .ui-atlas/e2e/play/.

| # | Finding | Screen | Layer | Severity | The change |
|---|---|---|---|---|---|
| 1 | Waivers says the replacement is "in for Ep 12" for castaways who went home in Ep 12. The game page's owed card says "in for Ep 13". One fact, two answers, and the one on the decision screen is wrong. | couch-own/moves/ep13-waivers | L3 (R4), L2 (R3) | major | Use the one claim rule on both screens: "plays from Ep 13". Keep the phrase together so " · in for Ep N" can't start a line on its own. |
| 2 | A seat two behind sees **Reveal Ep 6/12** as a big white button *above* the lineup move that revealing would lock. Next to it is **Watch along** for the episode on air, two ahead, which would spoil both. The easiest tap is the wrong one. | couch-own/mark-mid/behind-3-tonight, mark-end/behind-3-tonight | L4 (R5), L0 (R1) | major | For a seat behind: put the strip first. While a lineup is still open, make Reveal secondary, or ask "Set Ep 6 first?" before it starts. Take Watch along away until the seat has caught up. |
| 3 | The behind seat's strip reads "Set your lineup", which isn't one of the strip's forms. Every other seat gets the names or a count. It reads as "not set" whether it is or not. | same two shots | L3 (R4), L2 (R3) | major | Use the same forms: `Ep 6 · Emily, Chrissy, Ozzy start ✓` or `Ep 6 · 2 of 3 starting`. |
| 4 | Reveal lineup slide: "+9" starts a third of the way down. Roughly 40% of the slide is empty black (above the headline and below the rows), and each reason is cut at "…" (Joe's 0 loses its why). The space the clamp saves goes unused. | couch-own/mark-end/live-reveal-3-lineup (and mark-mid) | L1 (R2), L0 | major | Pin the headline to the top under SURVIVOR and let the rows fill the space below. Clamp a reason only when the rows would pass the fold. |
| 5 | Solo, after the finale: the card's headline is "YOU FINISHED IT", which repeats the ruler's line above it. The largest thing on the screen describes watching, not the result. The 90 pts / 67% line sits under it in small type. | solo-own/mark-end/live-3-tonight | L1 (R2), L0 | major | Make the headline the result: `90 pts` large, `67% of your best lineup` under it, label `Final · Fantasy league`. |
| 6 | Move sheet: Save has no running count, and the footer restates the lock ("Starting to watch it does") under the header's lock line. The title "Your moves" is plural for one move. | couch-own/mark-first + mark-mid/live-4-move-sheet | L4 (R5), L2 (R3) | major | Put the count on the bar: `3 of 3 starting · Save`. Drop the footer line. Title it with the episode: `Ep 8 lineup`. |
| 7 | Owes replacements and has 0 of 3 starting: the yellow primary is "Replace all 2". The bigger loss (no one scores Ep 13) is three separate secondary pills, Start Aubry / Joe / Tiffany. | couch-own/mark-eve/binge-1-game | L4 (R5) | major | Put the scoring loss first, as one tap: `Start Aubry, Joe, Tiffany`. Replace comes second. |
| 8 | Before any results, the sheet shows "0 pts this season" on all five rows, under "LAST 5 EPISODES". The game card already says "Plays Ep 1" there. | couch-own/mark-first/live-4-move-sheet | L3 (R4), L2 | minor | Same second line as the card (`Plays Ep 1`). Hide the "last 5" label and "Best lately" until something has scored. |
| 9 | Standings before results still has a PTS column of 0s. It's a number with nothing to compare against, and the heading leaves out the lock time. | couch-own/mark-first/live-2-standings | L3 (R4) | minor | Drop the PTS column until Ep 1 scores. Heading: `Scoring starts with Ep 1 · Wed 2:50 AM`. |
| 10 | Game page before results: the header says "4 of 4 in · Everyone's in", one fact twice, where the spec's line is the scoring start. | couch-own/mark-first/live-1-game | L0 (R1) | minor | `Scoring starts with Ep 1 · Wed 2:50 AM · 4 playing`. |
| 11 | Tonight, first mark: five chunks (ruler, episode card, strip, Watch it together, bingo), with the strip under the card. The spec's order is ruler → strip → card. | couch-own/mark-first/live-3-tonight | L0 (R1) | minor | Move the strip up under the ruler. Fold "Watch it together" into the episode card's Watch along. |
| 12 | Mixed plates. Waivers' two Swap buttons come in two styles (filled square, outlined square), while Swap is a grey pill everywhere else. Open spots use dashed boxes. The podium's 1st step is a white block. | ep13-waivers, binge-1-game, mark-end/live-1-game | L2 (R3) | minor | One Swap pill, with the yellow fill only on the first owed card. Open spots on the grey lift. The 1st step a lighter grey with the yellow edge. |
| 13 | Word drift. Tonight's card says "led since Episode 10" where the Final tab says "Ep 10". Waivers says "Forget, and whoever's free…" where the game page says "No claim by then? You get…". | mark-end/live-3-tonight vs live-1-game; ep13-waivers vs forgets-1-game | L2 (R3) | minor | Use one form for each: `Ep 10`, and the game page's sentence. |
| 14 | End standings grid: the column labels run together ("Ep 10Ep 11Ep 12…"), and "+10.5" overflows its cell. | couch-own/mark-end/live-2-standings | L2 | minor | Show fewer columns at 390 (the last five) or label columns by number only. Size the cells to fit "+10.5". |
| 15 | Out slide: all five cards say "On your team". When every card carries the tag, it no longer marks anything. Solo Final also gives "best night" twice (legend and row). | mark-end/live-reveal-2-out; solo-own/mark-end/live-1-game | L0 | minor | Tag only when the team is mixed, and otherwise put one line above the cards ("All five were yours"). Say best night once. |

## What works

- **The end.** Tonight's finished card is the clearest moment of the round. Strict reads `DRIVE-BY WON · By 1.5 pts · Finished 2nd · 1.5
  behind`, it comes first, and the week's controls are gone. Before the round there was a lock strip, Watch along and an empty bingo
  grid over "2ND OF 4".
- **Honest states.** There's no "Tied 1st" before any points, and the strip names starters or says what's short (`2 of 3 starting ·
  Replace Dee`). The owed card names everyone owed and the episode their replacement plays.
- **Solo has a yardstick.** Solo's Final makes `90 pts · 67% of your best lineup` the big number, with bars against the best lineup.
  The draft reveal ends on one yellow `Set your Ep 1 lineup`.

Not done in this pass: the skill's HTML rebuild of the top fixes and its insight log. The brief allowed this one file only.
