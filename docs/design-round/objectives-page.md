# Objectives and weeks won on the league page

## The job

Call who'll tick the card. Each episode has a card of objectives (five of the show's moments, drawn in turn from the game's list:
"Wins individual immunity", "Finds an idol", "Gets zero votes at Tribal"); you pick castaways before it airs, and each objective one of
your picks ticks scores its points (each objective once for you). Objectives ranks by points over the season; weeks won ranks by the
episodes whose card you ticked best.

The card is the game. Today it's never on the page: My picks ranks castaways by their points in every moment and says "They score what
they do in Ep 9", and Scores shows each pick's points without the objective behind them.

## The numbers the page draws

| Number | What it is | Where it comes from |
| --- | --- | --- |
| The card | The episode's objectives, each with its worth | the engine's own draw (`Spec.onlyAt`, `pointsFor` at that episode), new on the game's view: `card` |
| A castaway's record on this card | How many times so far they've done each of the card's moments | `castWeeks.moments` (every moment, per episode) |
| A pick's ticks | The card's objectives a pick did that episode | each pick's `why` (the moments that scored: only the card's do) |
| Your ticks | The card's objectives any of your picks ticked (each once) | the week's total over the worths |
| Won the week (weeks won) | Who ticked the card best that episode | the season grid's week; the night's top |

## The tabs (My picks · Scores · Standings · Castaways)

### My picks

1. The card for the episode you're picking for, first: its five objectives as a strip, each with its worth, and how many points the
   card holds in all.
2. The pick, ranked by the card: each castaway with how many of this card's objectives they've done so far this season (and which),
   most first, so the ranking answers "who's likely to tick these". Pick · Stats stays.
3. Last episode's line, opening Scores.

Words: "Pick 3 for Ep 9's card: each objective one of them ticks scores for you, once." Never "They score what they do".

### Scores (an episode)

1. That episode's card, each objective ticked or not, and by which castaways (their faces), so the card reads as the night's result.
2. Everyone's picks as rows: each pick's face with the objectives it ticked as small labels under it, their ticks and points for the
   night. Weeks won names the winner first: "Morgan won Ep 8: 2 of 5 ticked".
3. The night's awards stay (the lone call that paid).

### Standings

Keep: points (objectives) or weeks won (weeks won), the season grid. Weeks won's grid already marks the week's winner.

### Castaways

Keep the stats table; its Points are this game's (only the card's moments count, so most rows are small).

## Drill-downs and returns

| From | Opens | Returns to |
| --- | --- | --- |
| An objective on the card | Who's done it this season (the stats table on that moment) | the tab |
| A castaway's face | Their sheet (each objective they've ticked) | the tab |
| A person's row | You and them | the tab |

## Situations

- **Before the card's episode airs:** the card is known (drawn in turn); picks are private until it locks.
- **A card the bot chooses or a host writes:** the card shows once it's chosen; before that, "Ep 9's card shows when it's chosen".
- **Someone behind:** the card for their own next episode; nothing past their mark.
- **A watcher:** Scores and Standings, the card on Scores.

## Open questions

- Should My picks' ranking count a castaway's whole season on these moments, or the last few episodes?
