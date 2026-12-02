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
