# The Games tab's card, closed and opened: the critique (lane 7, part 16)

impeccable critique of the rendered frames and `cards.json`. One reviewer, no second blind pass; the app wasn't run. The detector found nothing in board.tsx or
card-open.tsx. Frames not in chk-* are under `.ui-atlas/stories/game-types/l7p16-d-*`.

| # | Heuristic | Score | Main issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | The foot can name the wrong episode |
| 2 | Real-world match | 3 | "survived", "1 more", "mulligan" |
| 3 | Control, freedom | 3 | Opens and closes in place |
| 4 | Consistency | 2 | The card disagrees with itself |
| 5 | Error prevention | 2 | A false way to win |
| 6 | Recognition | 3 | Answers lose their names |
| 7 | Efficiency | 3 | Move, night, door: a tap each |
| 8 | Minimal design | 3 | Finished cards repeat |
| 9 | Error recovery | 2 | Someone who's out is chased for a pick |
| 10 | Help | 3 | "What the game is" works |
| | **Total** | **27/40** | Good structure, unreliable sentences |

**Works:** each person's night on their one row; hearts, money and wins as the last column; Pick against Edit shows what's owed; no yellow on a card.

## P0: the card says something false

1. **"You win if" isn't enough to win.** final-alex/open-W18: "You win if you gain more than $45 on Jordan", with Riley also $16 above you. In end-alex/open-W18 you gained $49 on
   Jordan and finished 2nd to Riley. chk-F W1 is as loose: Sam, 1 behind you, goes unmentioned. *Both readers.* **Fix** (finale-need.ts, last return): name everyone who can
   still pass you, or say "You need to gain more than $45 on Jordan".
2. **How it was won contradicts the season.** *Data lover.*
   - end-alex/open-W14b: "took 1st in the finale", then "1st going into the finale · still 1st at the end".
   - chk-F W15: "led all season"; you were 2nd after Ep 5 (chk-D) and Ep 12.
   - end-alex W17r: Jordan "led all season"; chk-D has Sam 1st at Ep 5.

   **Fix:** take the lead from the places the standings showed, tiebreak included; count the role's +12 in the finale in both lines.
3. **The foot names the wrong person or episode.** *Grandma gets yes and no to "do I owe it?"*
   - chk-F W7: "you and Jordan haven't yet"; Jordan is "Out after Ep 8".
   - mid-held-alex/open-W7 (someone behind): "✓ Your Ep 5 pick: Jelly", then "Ep 6: … you … haven't yet".

   **Fix:** leave out anyone who's out; use the viewer's own next episode.

## P1

4. **"Level with Jordan for best" when all four scored +5.5** (chk-A W1, W17; also W14, W14b, W15). chk-H: "Ep 5 best: Jordan +5.5". Couch Cup's "the night's best" was Riley's too.
   *Both; the tab's most repeated line.* **Fix** (glance.ts keeps one best): "everyone got that"; "level with Riley for best".
5. **Places the numbers don't explain.** chk-D W15: Jordan 1st with 4, you 2nd with 4, and closed "4 episodes won · Riley has 3" hides who's ahead. chk-F W4: 2-2-5 and 1-1-6 rank
   above 3-2-4. *Both.* **Fix:** "4 episodes won · Jordan ahead on points"; a line under the finalists, "In the final".
6. **Couch Cup's Ep 5 is still two numbers** (the intent's finding 4). chk-B: +6, tied with Riley. end-alex/open-W3: "Best night Ep 5, +11", you above Riley. *Data lover.* **Fix:**
   one source for card and graph.
7. **"6 episodes survived" beside "11 of your 13 stayed"** (chk-G W2). *Grandma.* **Fix:** "Best run: 6 in a row".

## P2

8. **"Alexis and Linnea went home · off Riley's team"** (chk-B W3): only Alexis was. **Fix:** "Alexis (Riley's) and Linnea went home".
9. **Closed answers have no names** (chk-C W8): one woman twice, "No points" twice. **Fix:** name faces; leave out voided questions.
10. **"+1.5, 1 more"** (chk-B W1) reads as a number and wraps. **Fix:** the biggest reason only.
11. **Units slip at the end:** "20 right calls", then "20 points" (W10); lines, then points (W11). **Fix:** one unit.
12. **Finished cards repeat** (chk-G W1): lead and best night twice, every total twice. W20, which you lost, opens "Won by 14.5 points", nameless. **Fix:** cut that headline, or name the
    winner.
13. **Sitting out looks like playing** (chk-B W4): a tick and Edit for Ep 6. **Fix:** "You sit out Ep 6".
14. **Who missed it is nearly invisible** (chk-C): faces at 25%, reordered by row. **Fix:** 55%, standings order.
15. **Secret Roles reads as Lineup League** until it ends; R1 fails. **Fix:** say there's a Traitor.
16. **Duel Picks' foot omits who plays whom** (W21; A8). **Fix:** Rivals' line.
17. **chk-H: "You're watching: the same standings…"** explains the interface. **Fix:** cut it.

## P3

18. "2.75 points ahead", then "more than 2.8" (final W20): one rounding.
19. "Closest: Ep 4, by 0.5" above ten tied nights (chk-F W15): drop it.
20. Race to 50's empty track repeats its own line (chk-E): drop it.
21. The first view's two cards owe nothing while 11 moves wait (chk-A): consider owed first.

**Check, may be the fixture:** Weekly Goals gives Riley 5 wins after Ep 12, 3 at the end.
