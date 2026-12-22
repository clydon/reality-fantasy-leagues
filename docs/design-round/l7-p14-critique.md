## The bell: critique (lane 7, part 14; impeccable critique)

One fresh reviewer, by instruction (no live browser). The design detector found nothing in `notes.tsx`.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | System status | 3 | A lost lead goes unsaid |
| 2 | Real world | 2 | "bounty on Brady, −4", "waivers ran" |
| 3 | Control | 3 | A done job stays listed |
| 4 | Consistency | 2 | "went home" is good in one game, bad in the rest |
| 5 | Error prevention | n/a | A list to read |
| 6 | Recognition | 3 | Game first on most rows |
| 7 | Efficiency | 2 | Moved places sit under held ones |
| 8 | Minimalism | 2 | "Finale next" on nearly every row |
| 9 | Error recovery | 3 | "Couldn't load them. Try again" |
| 10 | Help | n/a | Not needed here |
| **Total** | | **20/32** | **Acceptable (63%)** |

### What works

- With four games (few, mid) all rows fit without scrolling, and the bold lines alone tell the night.
- "Nine Lives: you lost a life" / "Alexis went home · 2 lives and a buyback left": what, why, what's left.
- The end reads itself: wins, then 2nd, 3rd, 4th.

### P0

None.

### P1

**1. Good news in the words of a loss.** mid-riley, mid-alex, final: "Sure Thing: your 2nd went home". This game ranks who will leave, so it scored. Two rows down, "Couch Cup: Alexis went home" is a loss. The name and points are gone.
- "Sure Thing: +34 points" / "Alexis was your 1st to go · still 2nd" (34 is the whole night's, so don't credit it to one name)

**2. The bench line hides that you lost 1st.** few12-alex, final-alex: "Finale next in Lineup League" / "2nd · starting Mike would've passed Jordan". Jordan's row says "up to 1st", so Alex fell from 1st and isn't told. In `onEve`, `night.bench` replaces every title.
- "Lineup League: down to 2nd" / "Finale next · starting Mike would've kept 1st"

**3. "Your lives ran out", but you're still in.** mid-jordan, few-jordan, rules5-jordan: "Nine Lives: your lives ran out" / "Bought back in for 2 points · 1 life left". The bold line alone says it's over.
- "Nine Lives: you bought back in" / "It cost 2 points · 1 life left"

**4. The eve leaves out your last life.** few12-riley, final-riley: "Finale next · tied 2nd with Sam · 2 lives behind Alex". Home, behind the sheet, says "Last life" in red. It also wraps.
- Riley: "Finale next · your last life · tied 2nd"
- Alex, after "your mulligan saved you": "Finale next · 3 lives left · 1st"

**5. The bounty line can't be read.** rules7, all three: "Race to 85: bounty on Brady, −4". Whose bounty? Minus four what?
- "Race to 85: Brady's bounty won you 12"
- "Race to 85: Brady's bounty cost you 4"

**6. Waiver rows disagree, or ask twice.** claims12-alex: "The Market: waivers ran" / "your add/drop is good until Ep 13 airs" sits on "Fill 2 spots by 8:00 PM EST". Are they filled? Neither says. claims-jordan asks for one job twice: "pick a free agent before Ep 6 airs", then "Fill a spot by 8:00 PM EST".
- Drop a game's reminder once its waivers run. Its key only waits for the clock, so an early run leaves it.
- Still empty: "The Market: 2 spots still empty".
- Where one fills itself, the row that stays says so: "Pick someone, or the best one free comes in".

### P2

**7. Order.** mid-alex: "Best Ball Bash: down to tied 2nd" is 13th, under "Called It: 2 right" / "Still 1st". final-riley: "Alex won Guillotine", over tonight, is 21st of 23. Use: out or in danger; games that ended; won, lost, had leave; place moved; other news; place held.

**8. "Finale next" on nearly every row.** By R5, shared news is said once: keep it on the top row. That fixes most wraps, such as:
- "Finale next · 30.5 points to the finish · Jordan / needs 16.5" becomes "30.5 points to go · Jordan needs 16.5"

**9. The semifinal title wraps.** final, rules12: "Rivals: semifinal · you beat Riley by 7 / points" / "Final · Jordan next". Say "Rivals: you won your semifinal" / "Beat Riley by 7 points · Jordan in the final".

**10. Two "next"s.** final: "Finale next · 3rd · Sam next" (Duel Picks). Say "3rd · you play Sam in the finale".

**11. "With" means two things.** final: "2nd with Riley" is a teammate, "tied 2nd with Sam" a rival. Tribe Lineup: "Your team's 2nd · 13 points behind".

**12. One name five times.** rules7-alex: "Brady went home" is bold in five of the first seven rows. Name him once, at the top. Weeks Won must say who won Ep 7.

**13. Weekly Goals counts episodes won but never says who won this one.** "2 of 5 goals" / "Still 4th · 2 episodes won" becomes "Weekly Goals: Alex won Ep 5" / "You hit 2 of 5 goals · still 4th" (with the real winner).

**14. Places missing.** "Pool Party: Thien stayed" / "5 in a row": add "tied 1st". mid-riley, The Market: "Still 1st · worth $132".

**15. One run, three names.** "5 in a row", "12 episodes survived", "13 right in a row". Use "in a row".

**16. "+15 points, doubled"** (rules5-riley): 15 or 30? Say "+15 points on a double night".

**17. A tie title drops the game.** end-jordan: "You and Sam tied" / "For 1st in Secret Roles". Say "You and Sam tied in Secret Roles" / "For 1st".

**18. The show's name wraps waiver rows** ("... until Ep 13 / airs"). Reveal rows don't name it. Show it only to someone with two shows.

**19. "You didn't get Carter"** (claims-riley) lost its reason. Body: "Someone ahead of you did · pick a free agent".

### P3

- "You beat Riley by 2.5 points" / "You 10, Riley 7.5" says the margin twice.
- "Still tied 1st · level with Riley": "Still tied 1st with Riley".
- "44 points to go" and "52 points to the finish" in one game: use "to go".
- end-alex: "2nd by 0.5 · your bench would've won it" keeps the margin.
- "Your turn in the draft" / "pick 3 of 4": "Couch Cup: your turn to draft" / "Your 3rd pick of 4".
