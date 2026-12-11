# Round e3m: the check (step 4, once), the fixes (once), what's open

Built on branch e3-midseason from [e3m-spec.md](e3m-spec.md) (Intent), [e3m-first-view.md](e3m-first-view.md) (PFD) and
[e3m-shape.md](e3m-shape.md) (Impeccable). Read on two sets of real renders at 390: the couch's own Weekly Start/Bench on a restored
copy of production (`backups/prod-2026-12-10-group` into restore_midseason, each seat lent to a throwaway by
`scripts/dev-test/walks/midseason-moves.js`; shots outside the repo) and the E3 driver's new case (`e2e-play.js --waivers=noclaim`).

## What was built

| Surface | Before (production) | After |
|---|---|---|
| The waiver read (`waiver-view.ts`) | a week behind the seat's mark had no time and no count | `closes` (the schedule's, said to everyone), `soFar` (owed from the seat's own mark), `spotsRule`, `missed` |
| Tonight › Seen it (behind) | the ask alone | `Weekly Start/Bench · waivers run Tue 8:00 PM · 1 spot to fill so far` per game |
| Tonight › strip, push (caught up) | `Replace Ana and Danny` (Ana out in Ep 2) | `Fill 2 spots` (only when short; `WaiverLogic.fillsSpots`) |
| Tonight › reminder row | a missed lineup or pick | also `Ep 11's waivers slipped by · Want a nudge before claims run?` |
| Game page › card (behind) | none (a hidden week never reached the card) | `1 spot to fill so far · Waivers run Tue 8:00 PM · watch Ep 12 first` + ink `Seen Ep 12` + what no claim means |
| Game page › card (caught up) | `2 owed · Ana and Danny`; no-claim words only with auto-fill on | `2 spots to fill · You're down to 1 of 3 starters` (the latest faces), `Fill 2 spots`, `No claim by then? The spots stay empty.` |
| Game page › card (missed) | nothing | `Ep 11's waivers ran without a claim from you: no one came in`, above the open move |
| Game page › lineup's empty row | grey `Replace who went home in Waivers` | a link: `Fill it in Waivers · by Tue 8:00 PM` (behind: `after Ep 12`) |
| Waivers › wall (behind) | `Reveal Episode 12 first` + its reason | + `From what you've seen: 1 spot of yours to fill.` + `Claims run Tue 8:00 PM. No claim by then? The spot stays empty.` |
| Add/drop windows (the user's follow-up) | named only on the game page (caught up) and Waivers; no push; a window let pass never said | Tonight's row (caught up) or the Seen-it line (behind); the game page's window card (ink, optional); `Ep 10's add/drop window closed: you didn't use your 5 add/drops · next window after Ep 13`; a push before it closes, worded optional |
| Waivers › cards, missed, past | `Replace Ana`; nothing; `After Episode 9 · 1 move` | `Fill Ana's spot`; the missed line; `After Episode 11 · no claim from you` |

## The check

**PFD evaluate (R1 to R5 on the renders):** R1 met on every surface (the stake rides on the Seen-it card, the first card above the
lineup, the wall's block); R2 met (one yellow a screen: the lineup's Set or the card's Fill, never both; behind, the card's button is
ink); R3 met (want → when → cost on the card and the wall); R4 met on the game page and Waivers, not on the strip (listed); R5 met
(both answers equal; the missed line neutral; nothing past the mark: Andrew, three behind, sees the week's time and no card, his Ep 11
miss staying behind his reveal).

**Impeccable critique:** one fix: the missed line ran into the card's headline in the same grey; a hairline and space now separate
them. Kept, with the reason: Waivers names a spot after the oldest exit it pairs with (`Fill Ana's spot`, her face) while the game
page's card shows the two who left most recently: each is true to its own words, and the claim itself is paired with Ana.

## Confirmed

E3's case `e2e-play.js --waivers=noclaim`: 182/182 weekly checks at own pace and 197/197 strict over the whole season, every mark
passing; confirming runs after the add/drop rename (62/62 through Ep 6, own pace), no words over words. The Fantasy league replayed six
ways, every mark passing but one standings read whose tab tap was lost under load. Story: https://claude.ai/artifact/BUc43aJBXPwC6BtYdJKqfN.

**Approved by the user ("Looks good", 2026-12-10).**

## Open (BACKLOG 457)

Claiming without revealing (the user's call); the couch's Weekly Start/Bench has auto-fill off (the commissioner's call, production);
whether Joanna's and Andrew's phones get pushes; the strip doesn't lead with a missed week; lineup-sheet.tsx's lint error on master.
