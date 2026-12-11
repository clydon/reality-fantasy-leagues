# Round e3m: shape (Impeccable)

Mode: **Operate** (a task with a deadline, on the phone). Refinement in the committed world (DESIGN.md, Lower Third): no new
component, colour or type step; each change rides on a part that already exists. From [e3m-spec.md](e3m-spec.md) (what and where)
and [e3m-first-view.md](e3m-first-view.md) (R1 to R5: first element, one yellow, want → when → cost, missed once, neutral).

| Surface | Part it rides on | The change | Tone |
|---|---|---|---|
| Tonight, behind | `SeenItCard` (seen-it.tsx) | a line a game with a week open: `Weekly Start/Bench · waivers run **Tue 8:00 PM** · 1 spot to fill so far`, under the question, `text-[13.5px]` muted, the time `font-bold text-foreground` | no colour; the card's buttons as they are |
| Tonight, caught up | `lineupStrip` / `waiverItems` | whenShort's move is `Fill N spots`; a missed week leads the line once: `Ep 11's waivers ran without you` | the strip's own `due` tone |
| Tonight, reminder row | `RemindRow` `slippedBy` | a missed waiver week counts: `Ep 11's waivers slipped by` | as is |
| Game page, behind | `WaiverMoment` box `calm` (league-moments.tsx) | headline `1 spot to fill so far`, line `Waivers run Tue 8:00 PM · watch Ep 12 first: who went home decides who's free`, an ink (`bg-secondary`) `Seen Ep 12` that opens the reveal | the calm grey lift; never a second yellow |
| Game page, caught up | the `owed` box | whenShort: `2 spots to fill` / `You're down to 1 of 3 starters`, the latest two out stacked; `Fill 2 spots`; the safety line ends `No claim by then? The spots stay empty.` when auto-fill is off | e3r's button rule |
| Game page, missed | the `owed` box | a first line `Ep 11's waivers ran without a claim from you · the spot stayed empty`, `text-[13.5px]` muted, above the headline | neutral, no red |
| Game page, lineup | the empty-row (`No one left to start`) | the row is a link to Waivers, its second line `Fill it in Waivers · by Tue 8:00 PM` | as is, with a chevron |
| Waivers, behind | the `revealFirst` wall (waivers.tsx) | two lines under the reason: `From what you've seen: **1 spot** of yours to fill.` and `Claims run **Tue 8:00 PM**. No claim by then? The spot stays empty.` | the Reveal stays the one yellow |
| Waivers, cards | the to-do cards | whenShort: `Fill Ana's spot` | as is |
| Waivers, missed | above the cards | `Ep 11's waivers ran without a claim from you · the spot stayed empty` | muted, an info glyph |

Data (one read for all three surfaces, `waiver-view.ts` `waiverWeek`): `closes` (the week's run time, said for a hidden week too:
the schedule's, not a result's), `soFar` (owed at the seat's own mark: the view is already the seat's), `spots` wording
(`rule === "whenShort"`), `missed` (the latest run you may see where a replacement of yours had no claim in, and it's still open).
Tonight's ask reads the same from the season's waiver read. Times in e3r's one form (`lockTime`/`when`: weekday and time within six
days).
