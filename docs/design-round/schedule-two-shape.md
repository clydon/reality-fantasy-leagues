# A league's Schedule: two across, your team in a section of its own

The user, 2026-12-26: "I think we can have a two column view, it's too much scrolling just to see schedule and your picks. Your team can have its own
section, we could probably have a two column layout for your teams as well with the right column showing useful stats for that upcoming game."

## The structure (Intent)

The page answers three questions, in this order: my team, what's on and when, who I picked. Before, one card a row said "You're playing Who wins", the time
and two teams in about 200 px, so a week of 16 was 3,400 px.

| What | Where now |
| --- | --- |
| Your team's game | A section over the days (`sports/team-game.tsx`), one a team followed. None followed, or a week off: no section, nothing asking for one |
| Every other game | A tile, two across, under its day (`sports/game-card.tsx`). The last of an odd day has the row, its two teams side by side, 78 px |
| Your picks | The lit side with the white line and your face. "Who wins" is no longer said over a game once your side is lit |
| A game played on one matchup (Squares), a pick due | A row under that tile, a link to it |
| Watch along and who's in, who's watching, a game to join, messages | A row each under the tile, inside it. A full row under a pair was turned down: nothing said which of the two it was about |
| Your team's win to react to | On that game; else under your team's next one (it was a card of its own over the page) |
| Filters | Behind the funnel, at the end of Scores · Standings · Playoffs, whether scores are held or not |

What's on with a lobby still leads the page (the user, 2026-12-25), unless your own team is what's on.

## What's seen first (Perception-First Design)

1. Your team's two rows, then one plain line beside them: "Jets favored by 3". One fact, no key to learn.
2. Each team's numbers stand on its own row, its own colour, so a number is over the one it's up against. The better one is white, the other dimmed.
3. In the list, only your side of each game is lit: the picks read as one column of lit names.
4. At most three numbers a team and two lines under them. The rest is the matchup's page, a tap away.

| Moment | The line | The numbers | Under them | Foot |
| --- | --- | --- | --- | --- |
| Going in | Jets favored by 3; no odds yet: Patriots won 3 of their last 5 | To win, Scores, Allows (no chance to say: Away/home) | Last 5, Out | Last time: Patriots won 26–19 |
| Going in, scores held | The odds, else "Going in" | To win, Projected | Out, Questionable | |
| On | Patriots up 4 | Football: Yards, Takeaways, 1st downs. Others: the score by quarter, inning or period | Who's throwing | Whose ball |
| Over | Patriots won by 7 | The same | The same | |
| On or over, held | | | | Watch along (yellow for your team's while it's on), and "Hold for the score" |

The numbers are the matchup page's own reads, so the two never disagree. Its height is the same before they're in.

## Craft (Impeccable)

- The look is the app's: `teamWash`, `HalfLogo`, `type-caption`, `type-num`, `bg-card`. No new colour.
- Names are whole at every width: they step down (`FitLine`), 19 px to 13 on a tile.
- Under 340 px one tile across, its teams side by side, 78 px each.
- A held tile keeps a 48 px cover over the score's place and Watch along as a 44 px row.
- Records: "11W 4D 1L" in soccer, whose records come as wins, draws, losses (they were read as losses, ties).

## Checks

`tests/team-game.test.js` (what the section says), `scripts/dev-test/schedule-copy.js` (pictures of 21 situations on a copy, with what a machine can see wrong),
`check-schedule-filter.js` (the funnel), `check-lobby-ways.js` (on now, first).
