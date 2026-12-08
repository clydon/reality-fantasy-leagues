# e2r check (one look: perception and craft, then one batch of fixes)

On the built pages at 390, on the zt-e2e copy of Survivor 50 with real art (scripts/dev-test/test-art.js).

| Finding | Screen | Fixed |
|---|---|---|
| A pot's tokens joined by "+" read as a sum (3 + 6 + 9), not a pot growing | the game page, a rollover | drawn arrows between them |
| Bingo's panel said to tick squares twice, above and inside the empty card | the game page, bingo before its squares | the empty card says only where its squares come from |
| "Add a computer player" was a white plate (the design system rules out white plates) | the draft card that needs a second player | the screen's one yellow, its one action |
| "Can't start yet: the playoffs take the top 2, and there are 1 of you" with a computer player seated | Start a game, a game opened with computer players | the sheet's checks count computer players as players (start-gallery check: pg.bots) |

Open, listed and not chased:
- People show by username (the test accounts' zt_e2e_* names); a question for the user.
- The lives picture's panel is taller than its hearts need (the setup's Pic keeps a caption's height).
- Tribe names in a game's sentence come from the rulebook (Toka and Savu) where the cast list shows the season's (Vatu and Kalo).
