# The sports auction's sheet: the critique (lane 7, part 21)

DEGRADED: single-context (a sub-agent told not to delegate). impeccable critique on the 21 final frames in .ui-atlas/stories/draft-rooms/p21-check, auction-sport.tsx,
auction-opening.tsx and the sums in lib/game/auction-team.js. No browser, as asked. The detector found nothing in either file (it ran beside the review, not after it).

**27 of 40: the top of Acceptable.** No P0, three P1, seven P2, two P3.

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Visibility of status | 3 | Money, count and ticks move on every tap. Where a second bid went isn't said |
| 2 | Match with the real world | 3 | Plain sentences throughout. Place codes are never spelled out; "It airs" on a football week |
| 3 | Control and freedom | 3 | Undo, Cancel, Change and Take it back are all there. One Undo is dead (finding 1) |
| 4 | Consistency | 3 | One row, one button, one lift. PK in a row and K in the filter |
| 5 | Error prevention | 2 | A second quarterback is a bench bid without saying so; hopeless bids look like real ones |
| 6 | Recognition over recall | 2 | Backups can't be found without opening a bid; a changed bid loses the price it started from |
| 7 | Flexibility and efficiency | 3 | Fill, search, places, $5 or $1. Three taps and two screens for each backup |
| 8 | Aesthetic and minimal | 3 | Calm, one big number, yellow only once it's ready. The player's card opens on the wrong things |
| 9 | Recovery from errors | 3 | The short ask is clear. A dead plus gives no reason |
| 10 | Help | 2 | The rule is two good sentences; ties, the bench and what a price is based on aren't said, or are said wrong |

**Whose is it.** It belongs to this app: the lineup as the sheet and the opening on each person's colour couldn't be another product's.

**Working:** the need row (what's short, the filter and progress in one 48 px strip); the price as the button, turning into yours; Fill then Lock in, a real two-tap team.

**Grandma:** gets her team in two taps, but the first is the faintest button on the page, and an Undo that does nothing follows the second.
**The one who drafts every year:** gets three stars fast, then has to discover backups, and taps a second quarterback thinking he's one.

## P1

1. **An Undo that does nothing after Lock in** (four-11-in; code: `fill`, `lockIn`). Fill then Lock in within five seconds, the exact two-tap route, and "Bid at the other 12
   places · Undo" is still up over "You're in". It only sets the local rows, which this view doesn't read: the toast goes and nothing changes.
   *Fix:* `toast.dismiss()` as `lockIn` starts. The same for Take it back's toast.
2. **Nothing shows that a backup exists** (four-2-first, four-5-team). The only way in is to tap the name of someone you've already bid on, then the card's last button. Three
   stars are nine taps, each ending on the other tab. *Fix:* on Your team, a quiet 44 px "Add a backup" line where the backup would stand, under a place in the lineup bid over $10
   with none.
3. **A second bid at a place you've met doesn't say where it goes** (four-2-first, four-3-met). QB is ticked and the second quarterback still says "Bid $21": that's a bench place and $21 more,
   not a second name behind the first quarterback. The word only changes to Backup when places run out.
   *Fix:* the button's small word names the place when it isn't the one being looked at: "Bench $21", "W/R/T $67". It fits 68 px, as "Backup" does.

## P2

4. **Fill the rest hands you stars you can't win** (twelve-9-filled). After three dear bids, $21 covers twelve places: a star receiver at $6, another star receiver behind him at $5. another star receiver went for $55
   (twelve-15). The foot says "Every place has a bid" and turns yellow. *Fix:* under a bid less than half his price, his second line adds "priced at" and the price.
5. **Once it's filled, every plus is dead with no reason** (four-9-filled, twelve-9-filled). Fill spends it all, so the first thing someone wants, a little more on a star, is
   greyed on every row. *Fix:* with nothing spare the foot's line says "Every place has a bid. Lower one to raise another".
6. **"The price comes from it" isn't what the list shows** (four-4-all). 21.8 is $63, 14.7 is $35 and a 24.3 quarterback is $30. Everyone is also shown the same first price, so
   two people who tap once tie and it's drawn at random, unsaid. *Fix:* "Priced against others at his position. Everyone sees the same price", and in the rule "a tie is drawn".
7. **The card for weighing a bid opens on the wrong things** (four-6-card). "QB · the team" twice, "On nobody's team, 0", then white bars of old yards. The 24.3 a game his
   price rests on isn't in view, and the steps go by $5 unsaid. *Fix:* the foot's line: "24.3 a game · priced at $30 · $78 left". Leave out In your games until the auction's done.
8. **Grandma's button is the faintest on the page** (four-1-empty, twelve-1-empty). Six Bid buttons have the Control Edge outline; "Fill it for me" has the darker field line, and
   the rule never mentions it. *Fix:* the Control Edge outline on it while there are no bids, and end the rule with "Tap a price to bid, or have it filled for you."
9. **The places are only ever codes** (four-1-empty, four-5-team). Nowhere, screen readers included, says TE is a tight end or that W/R/T takes any of three. It opens on one of
   seven. *Fix:* the line over the list starts with the chosen place in words: "Quarterbacks", "Any receiver, running back or tight end"; the same words in the chip's label.
10. **The teams don't say who you won and who you were given** (four-15-teams, twelve-15-teams). Eleven or twelve faces at $1 look alike, bid for or not, and someone who bid on
    a star receiver has to work out where he went. *Fix:* "Given" in place of "$1" on a filled one (`lots.filled` is on the read).

## P3

11. **Three words** (twelve-15-teams, four-10-search, four-11-in). "It airs Wed" for a football week: "First game Wed". "PK · Bills" under a filter that says K.
    "Change them until everyone's in" has no "them" above it: "Change your bids until everyone's in".
12. **The steps' outlines nearly vanish** (four-5-team). Down and up are field line on the panel, about 1.4 to 1; DESIGN.md asks for Control Edge on a control's
    only edge. A live plus and a dead one are also close (four-9-filled). *Fix:* `outline-edge` on the live ones.

## Order

1, 5, 6, 8, 11 and 12 are a word or a line each. 3 then 2 do the most for the one who drafts every year. 4, 7, 9 and 10 use numbers already on the read.
