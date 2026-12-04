# One player picker everywhere: first-view requirements (PFD Mode 2)

Step 2 of docs/DESIGN-PROCESS.md, on [player-picker-350-spec.md](player-picker-350-spec.md). 2026-12-04.

## The problem

Someone choosing or looking over sports players (drafting in turn with a clock, picking for a pool or a question, browsing who's
good) has to tell hundreds of near-identical names apart and judge who's better, on a phone. What gets in the way: lists that are
names alone (nothing to recognise, nothing to compare), numbers given as a line of text ("457 YDS · 9 TD · 36 REC") that has to be
read and compared in the head, and each screen drawing players its own way, so what's learned on one doesn't carry to the next.

## The derivation, bottom-up

**Foundation: recognition over recall.** The constraint: people recognise a face and a team colour far faster than they read a name,
and a fan knows players by face and team. The violation: name-only rows (the question's fallback, the game table) make every row
a reading task. **R1: every row carries the player's face plate and team mark, in the same place on every list; the name beside it.**
*Citations:* Bruce & Young (1986) for face recognition as a separate, faster route than name retrieval; Standing (1973) for picture
superiority in recognition memory.

**L1: preattentive comparison.** The constraint: length along a common baseline is judged before it's read. The violation: the draft
list's three stats as text, the Cast tab's line of words: a comparison needs reading every row. **R2: one number leads each row, right
aligned on a column the eye runs down, with a bar on a common baseline under the name; any other numbers wait in Stats or the sheet.**
*Citations:* Cleveland & McGill (1984) for position on a common scale as the most accurate judgement; Treisman & Gelade (1980) for
length and size read preattentively.

**L2: one shape, learned once.** The constraint: a pattern seen in one place is recognised in the next (consistency lowers the
cost of every later screen). The violation: four ways of drawing a player across the draft, pools, questions and tabs. **R3: the same
row anatomy everywhere (face, name over team and position, the number with its "N in G" under it, the bar); only the row's end changes
with the use (a ring to pick, a star to queue, a chevron to open).**
*Citations:* Nielsen (1994) for consistency and standards; Palmer (1992) for common region binding a row's parts into one object.

**L3: what's held in mind.** The constraint: working memory holds about four things; a choice between players is a comparison on
one dimension first. The violation: several stats per row splits the comparison; a list with no stated basis ("most first" of
what?) leaves the person guessing why the order is what it is. **R4: the list says once, above it, what the number is and over what
("Points a game · 2026, 3+ games, this game's scoring"), and the order follows it (or, in the draft, says it's the draft's own and
the number shows why).**
*Citations:* Cowan (2001) for about four chunks; Payne, Bettman & Johnson (1993) for adaptive decisions narrowing to one attribute first.

**L4: confidence to commit.** The constraint: a choice feels safe when its evidence is a tap away and the way back keeps the place.
The violation: opening a player loses the list's search and scroll (or isn't possible from the list at all). **R5: the name opens
the player's sheet with the action at its foot (Pick, Draft, Queue), and Back returns to the list exactly as it was.**
*Citations:* Kahneman & Tversky (1979) for regret aversion (a reversible look lowers the stakes); Shneiderman (1996) for overview first,
details on demand.

## R1 to R5

1. Face plate and team mark on every row, same place, name beside.
2. One right-aligned number leads each row, a bar under the name; the rest in Stats or the sheet.
3. One row anatomy everywhere; only its end changes (ring, star, chevron).
4. The list says once what the number is and over what; the order follows it.
5. The name opens the sheet with the action at its foot; Back keeps the place.

## First views at 390 × 844

**Pick (a question naming players, a pool):** the question or the pool's line; Pick · Stats; the number's line ("Touchdowns a
game · 2026, 3+ games · most first"); five or six rows. Out: a grid of faces without numbers; a second line of stats per row.
Eye: the question → the top rows' numbers → a ring.

**Draft:** the clock line (whose turn, the round), search, positions, the number's line ("Points a game in this game · the draft's
order"), five rows with star. Out: the text line of three stats. Eye: on the clock → position chip → the numbers down the column →
the name (to look) or the star.

**Browse (Cast/Players tab, Players by team, the game's table):** the tab's search and positions, the number's line, rows with a
chevron (the game's table: holders beside the number, as today). Eye: position → the numbers column → a name.

## Existing proposals tested

| Proposal | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Draft room as the player row with star | ✓ | ✓ | ✓ | ✓ if the line says the order is the draft's | ✓ | |
| Question/pool on SportPick | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Cast tab and Players by team as the row | ✓ | ✓ | ✓ | ✓ | ✓ | Needs the number's line above |
| Game table with faces | ✓ | ✓ (game points) | partly: its number column is a table's, keeps holders | ✓ | ✓ | A table, kept: its holders matter there |
| Lineup tiles kept | ✓ | ✗ (tile, not a row) | – | – | ✓ | Slot work: a different job, kept |
| Waivers kept | ✓ | ✓ | partly (its own row with week bars) | ✓ (Ranked by) | ✓ | Its weekly bars carry what the row doesn't |

## The gap

Waivers' row has week bars the shared row doesn't; the shared row may want a weekly spark for a pick where form matters, or
waivers keeps its own. Left as is this round (waivers kept).

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
