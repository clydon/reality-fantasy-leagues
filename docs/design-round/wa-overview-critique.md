# The watch along's overview: Impeccable critique (2026-12-19)

Method: dual-agent (A: a design-review sub-agent on the renders, the spec and DESIGN.md · B: a detector and code-evidence sub-agent),
kept apart, then synthesized once. The round: [wa-overview-intent.md](wa-overview-intent.md), [wa-overview-pfd.md](wa-overview-pfd.md),
[wa-overview-shape.md](wa-overview-shape.md). BACKLOG 572.

**The evidence.**
- **After:** `.ui-atlas/stories/wa-overview-after/l-alex/` 02 to 14 (one, three and six games, a pool's chip, the Calls chip, a game's
  door, Tonight, compact, a moment scored and landed, sports live, Plays, Stats), with `walk-l-alex.json`'s first-view words.
- **Today's split:** `.ui-atlas/stories/wa-overview-before/l-alex/` 02 to 09, and the layout round's run2 08 and 09 (sports with scores).
- **Walk artefacts, not findings:** alex's own call says "Answer" because the walk didn't record his answer; the white box at the seam
  in 09-compact is the focus ring the walk left.
- **The worlds differ.** The after world has two open calls; today's has none. Two call lines (about 127 px) in the after chat have no
  counterpart in today's frames.
- **The code moved after the renders.** The frames were taken at 22:11 to 22:12. Since then (22:14 to 22:24) the chip's tag, the sports
  kicker, the team row's words ("+6", "Out Ep 1"), Score it's badge (red to grey) and the call ring's colour changed. This critique scores
  the frames. Where the code already differs, it says so. Re-shoot before the story.
- **The detector** (`impeccable detect`) exit 0, 4 advisory findings, all false positives: `#000` alpha stops in mask fades
  (watch-overview.tsx twice, watch-yours.tsx, live-cast-card.tsx). It missed every real issue below. It also missed hard-coded colours
  (`#1c2731` and `#2a2219` in live-strip.tsx, `#121018` and `#0b0a10` in watch-along.tsx). The DESIGN.md checks were done by hand.
- **No browser overlay.** No dev server answered on 3000 to 3005, 3013 returned 500, and the watch along needs a signed-in zt user and a
  seeded night.
- **Not persisted** to `.impeccable/critique/`: the brief allowed this one file only.

## The scores

Scored as rendered.

| # | Heuristic | After | Today |
|---|---|---|---|
| 1 | Visibility of status | 3: all six places and Calls in view (04); a score shows on the chip, the row, the card and "Tonight 2" (11). But "+1.5" and the green rule last 8 s, and Calls shows a dash while two calls are open. | 2: at 6 games every place folds into "6 games · Couch Cup · Lineup League..." (04); "2 games moved" says neither which nor how much (07). |
| 2 | Match to the real world | 2: CC, LL, PP, BL, LO, FT and four identical "T1" (04); "Eric 6" has no unit; "Answer · Tribal Council" doesn't say the question (06). | 3: whole words ("Couch Cup · 2 of 4 still in · 1st 21.0"). |
| 3 | Control and freedom | 3: three stops, kept per person and kind; a door widens for one look and folds back (07, 08). The stops are found only by dragging. | 2: one free share, and every game you join costs chat. |
| 4 | Consistency | 3: one anatomy for shows and sports (04, 12); one lift, one white rule. But a call wears a yellow dot, yellow text and a ring, and a single game's chip is lifted with nothing to choose (02, 12). | 2: chips mix a place, a streak and a count; yours is yellow on the card and white elsewhere. |
| 5 | Error prevention | 3: Score it shows "WON REWARD Eric · 15:44" before the tap (10). | 3: the same preview. |
| 6 | Recognition over recall | 3: starters by name with tonight's points (02, 11); "NYJ to win · Down 4" (12). Other games' people take a tap each, and the codes must be learned. | 2: your people in words behind a fold; at 6 games the places must be recalled. |
| 7 | Flexibility and efficiency | 3: the stop kept per kind, the chip per season; the chips work as a keyboard tablist. | 2: one kept share, a fold per game. |
| 8 | Aesthetic and minimal | 3: three fixed bands, the chat the largest region. Noise: the call's yellow marks (04), an empty 14 px band under the rail's names, four identical "T1". | 2: the top takes 60% with about 100 px of empty ground under Tonight at 1 game (02); the chat gets 33%. |
| 9 | Error recovery | 3: the moment card opens Score it's edit (11), plus the Undo plate. | 2: a landed result is a one-line divider; Undo only while the plate shows. |
| 10 | Help | 2: no sentences, by design, but nothing teaches the codes, "T1" or the bare numbers. | 2: the same. |
| | **Total** | **28/40, Good (just)** | **22/40, Acceptable** |

Today's 22 matches the layout round's 22 on the same scale. The six points come from structure, not paint: places at 6 games,
your people by name, and the chat's share. B's code evidence (the load jump, the focus rings, the extra yellows) holds 4 and 1 at 3
rather than lower, but only just.

## What the frames measure

Heights are CSS px of 844. Shows: the seam at y 315 (after) and 500 (today), the foot at 779. Sports: the seam at 340.

| | After | Today |
|---|---|---|
| Chat height, 1, 3 and 6 games | 463 px each: 55% of the phone, 68% of bar to foot | 278 px each: 33%, 41% of bar to foot |
| Chat at compact, and with a door open | 516 px (61%), and 286 px (34%) | n/a |
| Sports chat | 438 px (52%) | 208 px (25%) with Plays, 261 px (31%) with Stats |
| Reddit lines in view, show default | none whole (one cut under the filter chip); 2 at compact | none |
| What the show chat holds instead | 3 couch lines (158 px); 2 call lines and a moment card (199 px) | 3 couch lines, 1 divider |
| Your places at 6 games | 6 of 6, and Calls | 0 of 6 |
| Cast quick reference | 5 named faces and part of a sixth, at every stop | 5 named faces at the default, scrolling with the top |
| Field (sports) | in all seven sports frames, the same y 264 to 329, Stats scrolled included | with Plays; gone with Stats open |
| Your standing on sports | "T1" and "NYJ to win · Down 4" | "You picked NYJ · 1st", on Plays only |
| Newest moment after a score | a 60 px card at the chat's foot with "LL +1.5 BL +1.5", green rules on both chips, "Eric +1.5" in the row | a divider, and the lineup card opens in the top with a yellow You row |

The overview never grows with the game count, and the split never cuts a row at the reference. Both were the round's promises.

## The user's four asks

1. **The field always shown (sports): met.** Pinned at every stop. It costs 124 px, so sports' chat is 52% to a show's 55%.
2. **A quick reference for picks, lineup and predictions: mostly met.** Every game's place, one game's people with tonight's points, a
   live Pick'em answer. Gaps: one game's people at a time; a pool's chip gives a place, not the pick; a prediction shows only once made;
   Calls shows a dash while two are open.
3. **The cast quick reference (shows): met.** Named faces, tribe edges, at every stop. The tonight tag truncates ("REW..." in 11).
4. **Overview with chat, the chat the main focus: partly met.** The structure is right: the chat is the largest region and doesn't
   shrink as games are added. At a glance it isn't yet: photos and 20 px italic numerals outrank 15 px chat text, and inside the chat
   the app's own cards take more room than the talk. The moment card naming the games it moved is the one place where the overview and
   the chat become one thing.

## Design specificity

**Authored in structure, half-authored in look.** The fixed overview with measured stops, a score landing in three places tied by the
game's tag, and sports' field pinned in the same anatomy belong to this product and no other. Prime Time shows in the italic numerals,
the game-hue tags, the chosen lift with its white rule, the score bug and the field strip. It doesn't show in the night's peak: the moment
card is a plain card, the same shape as a call line and a couch bubble. The chip strip reads as a generic segmented tab bar and the chat
as a generic dark messenger. The slant appears nowhere.

## Cognitive load

2 of 8 failed at 1 to 3 games (moderate): single focus (the call's signals compete with the chat) and hierarchy (the top's photos and
yellow marks outrank the chat). 5 of 8 at 6 games (high): add chunking and minimal choices (7 chips) and working memory (letter codes
mapped to games). More than 4 options at once: the chip strip at 6 games (7), the rail (5 faces, a part and the opener), a call's
answer card (7 names and "+6").

## Emotional journey

Opening is calm: everything in its place, nothing jumps as games are added. The valleys: four identical "T1" early in the night; the
pool's empty outlined square, "No pick this episode", with nowhere to go (05); the open calls' yellow, the ring and a red "2", which is
pressure where the PFD asked for calm. The peak (11) is real and cross-referenced, but short: the "+1.5" rise is under a second and the
green rule 8 s, so a glance 30 s later finds only the card. The commit (10) reassures: who, what and when before the tap.

## What's working

1. **The fixed overview with measured stops.** The chat went from 278 to 463 px at every game count, and all six places are in view
   where today shows none.
2. **A change in three places, tied by the game's tag (11).** The chip, the row and the chat card each say it in their own way.
3. **Sports' reference is live state.** The field pinned at every stop, and "NYJ to win · Down 4" in place of a sentence.

## Priority issues

**[P1] A waiting call is announced in five places, in yellow.** The Calls chip's dot (sitting on the "S"), two "Answer" chat lines in
`text-chyron-line` (live-chat.tsx, the call line's status), the game button's countdown ring, and Score it's red "2" (04, 06). The
clock also turns `text-chyron` in its last seconds (watch-along.tsx, the clock's className) while Score it is on screen. It breaks the
One Move rule and R5's "nothing counts down". The "2" counts calls to score, a different job from Answer, so nobody can tell what it
counts. Since the frames, the code made the badge grey and the ring's stroke muted. **Fix:** Score it the only yellow; a waiting call is
the Calls dot (moved to the corner) and an outlined small action at its chat line's end, no yellow text, no ring; no yellow clock.
*quieter*

**[P1] The chat's room goes to the app's cards, not the talk (04).** Call lines (bold 14.5 px, full width, a face) and the moment card
take 199 px; the couch's bubbles 158; Reddit has no whole line at the default. Part of it is the fixture's two open calls, but the user
named the chat, Reddit in it, as the night's focus. **Fix:** a call line becomes one row about 40 px at talk's weight (the question
truncated, the action at its end); the moment card at about 56 px; system lines that follow each other share one time. *distill*

**[P1, to verify] A sports chip's place may spoil a held game.** The place hides only when this game's clock is synced
(watch-yours.tsx's `useYourMatchupGames` call in live-view.tsx). Before kickoff and when watching live, Pick'em's place comes from the
season's live table (data.ts), which can count other games of the week the spoiler shield holds. The matchup screen already hides week
points when held (matchup/games.tsx). **Fix:** the chip's place obeys the same shield, a muted dash when held. *harden*

**[P2] The chips need a code learned (04).** CC, LL, PP, BL, LO, FT on hues, four identical "T1", only the chosen game named. Hues come
from six marks (ui/fold.tsx), so past six games they repeat, and three are greens. **Fix:** the game's word in the ink at 11 px over the
place up to 6 games, letters only at 8 or more; a tie with everyone shown muted. *clarify*

**[P2] The row's number means different things in different games (04).** Couch Cup's "Eric 6" is the season; Lineup's "+1.5" is
tonight. "Ep 1" under a grey face doesn't say out. The code now writes "+6" and "Out Ep 1", which names the out but still doesn't say
tonight or season. **Fix:** tonight everywhere ("+0" muted), the season behind the door. *clarify*

**[P2] Both team marks wear the white "yours" underline (12).** The only game says "You picked NYJ". `pickedSides` (watch-yours.tsx)
reads every game in the model, not the chips shown. "Both mine" reads as "mine is unclear". **Fix:** underline from the games on the
chips only; when your games disagree, the row shows both answers. *harden*

**[P2] The split jumps as data arrives.** A show's overview has no placeholder: the Yours panel arrives after the measure and the chat
jumps about 107 px; a late Calls chip narrows every game chip. Sports' 101 px loading block collapses to nothing when there are no games,
and holds 101 px at compact. It breaks R4 ("nothing moves but a change for you"). **Fix:** reserve the panel and the Calls slot from the
first paint for anyone with games; size the loading block to what will come. *harden*

**[P2] Access and small type.** The Calls chip has `role="tab"` outside the tablist; the tabs have no `aria-controls`. Person, Answer,
the door, MomentCard, AnswerChip, the Tonight door and BarDoor have no focus style of their own, so focus falls back to the yellow ring
(DESIGN.md wants a 2 px outline in the ink), and the row's scroll clips it. Text under 12 px: the Calls label 10, the tag 10.5, Bench
10.5, the kicker 11 (it holds the row's one fact), the rail's tags 10.5 and "Ep 3" 11. The rail opener is 40 px wide; without its chip
the seam is a 25 px band (sports always). A sports chip's change is never shown or said (`fresh={NO_CHANGES}`, `said={null}`).
**Fix:** one pass: the Calls chip inside the tablist, ink focus outlines unclipped, 11 px floor for caps and 12 for facts, 44 px for
the opener and the seam, sports' changes said. *polish*

**[P3] Smaller.** The Calls dot covers the "S", and the dash reads as "no calls"; sports carries CALLS with none offered. A single game's
chip is lifted as chosen, a 300 px grey slab choosing nothing (02, 12). The rail's empty 14 px band (04). The chat's top line cut under
the filter chip (a short fade). "No calls yet" shows when calls exist but none are yours. Dragging can't reach the reference stop after
opening at compact. The bench uses the out tone, so a benched player looks eliminated. Your castaways lose the white rule once out
(DESIGN.md keeps yours to the final). Your square in the stack's cards is now a white fill with "Y" (live-cards.tsx), a white block.
"Barkley runs for 6 yards" (13) has no number. "Tap anyone to compare lineups" (07, 08) is an explaining sentence. *polish*

## Persona red flags

- **Casey (one thumb, dark room):** the Calls dot is top right, the farthest point; answering takes two reaches. The 10 to 11 px caps
  can't be read at arm's length, and the kicker holds the only "who you're tied with". The ring in the foot moves in the thumb zone. The
  8 s change is shorter than her glance.
- **Jordan (first-timer):** no key for the letter codes or "T1"; "6" against "+1.5"; "Answer · Tribal Council" without the question; the
  empty outlined square looks tappable; nothing says the seam drags.
- **Joanna forgets:** six chip taps to recall her people across six games; the pool chip gives "T1", not her pick, and doesn't show last
  week's; her own call shows only once answered, then as a white plate in the chat.

## Worth one batch now

All of the P1 and P2 fixes but the second, and the P3s: the call's yellows, the sports spoiler check, the chip words and the tie, tonight
in every row, the underline, the reserved heights, and the access and type pass. They are fixes inside the picked structure; none needs
the user. The chat's room (the second P1) is half in the batch (the call line to one row, the card shorter); whether the default should
give the talk more still is the user's call. Then re-shoot and re-score once.

## Questions for the user

1. **Where your places sit.** The thumb is at the foot and the eye at the chat. Keep the Yours panel on top (as built), or try it as a
   lower third just over the foot, with the cast or the field staying on top?
2. **What a chip says on a tied night.** Your place, as built (four "T1" early on), or tonight's change ("+1.5") kept until you've looked?
3. **The night's peak.** Keep the moment card plain, or make it Prime Time's one broadcast graphic in the chat (cut on the slant, the
   game tags tucked into it)?
