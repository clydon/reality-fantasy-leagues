# The show join: the cold read and its one batch (session 9, 2026-12-19)

A fresh reader shown only six frames (`.ui-atlas/stories/join-after/j-casey/`: the pool's Join tab, just joined, a lineup game's team,
the pool while behind, the ask-first game, Tonight's sheet), reading as a grandma who watches Survivor. Its findings, most serious first,
and what came of each.

| # | Finding | What came of it |
|---|---|---|
| 1 | The play triangle on Start at Ep 6 read as playing the episode | Fixed: no icons on the ways in; the words are the outcome |
| 2 | Catch up from Ep 1 didn't say what catching up is, and starts at 1 when she's seen 2 | Fixed: "Ep 1–5, one at a time" under it. Starting at the first episode is the engine's rule (startChoices), kept |
| 3 | The sheet's ruler and Tonight's disagreed about where a friend was | Fixed: the ruler's faces mean Tonight's (the last episode seen); in a game played together it holds your face alone |
| 4 | Her face sat left of the 5, read as partway through it | Fixed by 3: nothing pushes it off its tick now |
| 5 | Couldn't tell whether she'd joined before picking all 5 | Fixed: "Pick 5 more to join" |
| 6 | Ask Alex gave no reason or what happens next | Fixed: "Ask Alex to let you in"; asked, "Asked Alex" with Take back (it was already there) |
| 7 | The crossed-out eye on Spoils Ep 3–5 means hidden, the opposite | Fixed: an open eye |
| 8 | Afraid the Picks, Standings and Castaways tabs spoil Ep 3–5 | Not a defect: the page reads to her mark (the lower third said "on 2"); the census's game page row |
| 9 | Pool, longest streak, "on 5", Blind draft, Waivers, One owner each, "how far yours go", "13 left this time round" | The show game page's words: the census (docs/design-round/census.md) |
| 10 | "5th of 5 · best streak 0" the moment she joins | The game page's lower third for a new player: the census |
| 11 | The toast covers a photo; Undo near the photos | Open: the toast sits over the page's foot everywhere (ui/toast.tsx); listed in the census |
| 12 | Weekly Lineup (the sheet) and Lineup League (the page): one game, two names? | Fixed in the sheet (the game's own name); Games' rows still name a game by its kind (piece 3's choice, the user's to overturn): the census |
| 13 | The tribe stripes unexplained | Fixed: each tribe's name under the castaway's again |

The confirming look (route j again) showed every fix in place and Undo landing back on the Join tab. The slow filmstrip (the couch's game
reads held 15 s) PASS on the pool's and the lineup game's pages. Impeccable's detector: nothing.
