# The game-type pass: every game's screens against its own question

The user, 2026-12-02, after Outlast's Scores said "No lineup" and its Standings hid everyone's castaways: "do a full pass of all game
types and capabilities and check each tab in games (and the expanded view in Tonight) to make sure the user is getting what they
expect/need/and useful information", and "some game types/capabilities could have more than one component in the game's tabs if it
proves helpful and provides clarity".

## How Outlast slipped

The coverage audit ([game-page-coverage.md](game-page-coverage.md)) gave every dial a home on the page, and the 12 main kinds counted
as designed once their My tab was drawn. Their Scores and Standings fell through to the shared parts (the box score, the points ladder),
which assume a lineup. Every check after confirmed what the mock drew and that a page rendered; none asked whether a tab answered its
game's question.

## The pass

1. **Census** (`scripts/dev-test/game-census.js`): every game in every glance world, as the viewer and whoever the world is built to
   show (someone behind, a watcher), on every surface: each league tab, its Tonight row opened in place, its Games card. Worlds rebuilt
   first against today's clock (`glance-worlds.js`).
2. **Standing check** (`scripts/dev-test/census-check.js`): what's never right on any screen (broken values, a hyphen for a minus, the
   same words twice) and one kind's leftovers on another (a lineup's words on a game without lineups, moment points on a game scored by
   how long they last). It reads each page's own kind line. Exits 1 on any finding.
3. **Judging, by kind** (`scripts/dev-test/census-sheet.js`, the contact sheet): each game against its question below. Every tab shows
   what decides the game, everyone else's version of it, what the last episode did, and nothing of another kind. A verdict per surface:
   keep, repaint, restructure, new component.
4. **Design rounds** for what fails, grouped by kind, through Intent, Perception-First Design and Impeccable, each with its story.

**Components per tab.** A tab can hold more than one component when it adds clarity: one lead component that answers the game's
question in the first view, supporting ones below it (Outlast's Standings: the race, then the season grid). The tab names stay the
fantasy apps' familiar set.

## Each kind's question

| Kind (the page's kind line) | Its question | What decides it, to see on every surface |
| --- | --- | --- |
| Lineup · points | Did my starters outscore theirs, and who's ahead? | Starters and bench, theirs beside mine; the week's points; the season's |
| Draft · how far yours go (Outlast) | Whose castaways last? | Everyone's teams in or out; the boot; still in as the rate |
| Pool · longest streak | Who's still alive, and on what streak? | Each person's pick each week, right or wrong; who's left to pick from |
| Pool · last one standing (lives) | Who's still in, on how many lives? | Lives left; each pick; who's out |
| Picks · points | Whose picks scored most? | Each person's picks this week and what each scored |
| Picks · objectives | Who's ticking off the objectives? | Objectives met and left, everyone's |
| Picks · weeks won | Who won the week? | Weeks won; this week's leader |
| Lineup · race to a target | Who gets there first? | Distance to the target, everyone's; the rate |
| Lineup · the cut | Who's below the line? | The line; who's under it; who goes next |
| Lineup · head to head | Did I beat my opponent? | This week's matchup starter against starter; the record; the other matchups |
| Lineup · worth (stock market) | Whose team is worth most? | Worth, holdings, trades |
| Co-op | Is the couch still alive? | Lives left; who called it each week |
| Bingo card | Whose card is closest? | Squares marked, lines near |
| Questions | Who said what, and who was right? | Each question's answers by person; the right one |

The lifecycle states (a draft, waivers, the finale, Final), the dials (stages, bots, a captain, ×N, a twist, a bank, pair slots,
bounties, roles, a parlay, legs) and one-episode games are judged on their worlds the same way.

## Round 1, judged (2026-12-02): the 14 main kinds, as the viewer

Story https://claude.ai/artifact/VSePD7H3wwHWk1TJBCyM6s; verdicts per surface in [game-census-judged.json](game-census-judged.json)
(`census-sheet.js --judged=` puts them beside each frame). The standing check found "No lineup" on five game types (Outlast's Tonight row;
picks for points, objectives and weeks won, on Scores and Tonight; the bingo card's Scores): fixed and live (f6a4df29), the bingo card's
left for its design round. It now finds nothing across 35 game views.

- **Right as they are:** lineup, pool, three lives, picks, race to 40, the cut, head to head, questions' answers, co-op's lives, Outlast.
- **New component (a design round each):** objectives and weeks won (the episode's card of five objectives, never shown; My picks
  says "they score what they do"); the bingo card's Scores (each card's ticks and lines for the episode).
- **Restructure:** the stock market (ranks by worth, shows points: no prices, worth or trades).
- **Repaints:** weeks won's Scores never names the week's winner; questions games' Standings rows carry only a movement arrow; co-op
  never says who saved the couch; three lives says "3 lives left" twice; the pool's "streaks ended" sentence (fixed); "1 pts" (fixed).
- **Next:** the same pass as someone behind and as a watcher, and the lifecycle and dial worlds tab by tab (read once: they hold up);
  then the design rounds above, objectives first.

## Round 2, judged (2026-12-02): someone behind, a watcher, and the lifecycle and dial worlds

- **Someone behind (Sam, Ep 6 of 8; Morgan, Ep 10 of 12):** every game holds at their mark ("Ep 7 and 8 are out · Reveal", "This game
  holds at Ep 10 until you've watched"), their next move is their own next episode, and no screen says who went home after it (checked
  by name). Head to head doesn't hold Morgan back as the own-pace games do: it plays live, so that's its rule, not a gap.
- **A watcher (Casey):** Join first, then the same Scores and Standings as a player. Fixed: head to head's Matchup tab said "No matchup
  played yet, as far as you've watched" (it showed only your own pair; a watcher now gets the episode's matchups, all of them), and
  every Scores row said "vs you" to someone with no team.
- **The lifecycle and dial worlds:** they hold up (slices 4 to 6 drew them). Fixed: a game in stages' Games card read the parent
  ("questions · points", "Ep 8: 0 pts"; now the stage being played, its standing overall) and showed a lineup chip at a stage's draft
  (now its draft row); head to head's header repeated "3rd · 7–2–1"; "−1 pts"; a one-episode game's sentence ended "each episode, just.".
- **Open repaint:** at a stage's draft, Tonight's row still shows the finished stage ("3 of 4 still in") rather than the draft.
