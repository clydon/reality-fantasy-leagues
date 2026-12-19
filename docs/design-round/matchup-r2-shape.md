# The matchup screen, round 2: Impeccable's shape (step 3, 2026-12-19)

On Intent's delta ([matchup-r2-spec.md](matchup-r2-spec.md)) and PFD's R6-R10 ([matchup-r2-first-view.md](matchup-r2-first-view.md)), run
once: Operate, at 390, for a grandma who doesn't follow sports, airy and never wordy, in today's look (no new colour, type step or
surface: hero.tsx's parts). Settled: no tick on a pick; "Your pick" on the lifted team plate (the cold read tests it); no toast after a
first pick; one head; the fold holds only Start a game this round.

- **Thesis: one pick part at two sizes.** Team plates (196 px) and answer plates (56 px) are one part: resting `bg-foreground/[0.04]`
  on the `outline-edge` hairline; yours `bg-foreground/[0.1]` with the 2 px `outline-foreground`, your face first and ringed; the other
  side stays exactly at rest, so a tap there plainly moves the pick (R9); yours tapped again takes it back. On the pair only, "Your
  pick" in the You badge's form (`bg-foreground text-background`, 11 px caps) sits centred on the lifted plate's top edge, half over
  its outline, moving with a change, gone with a take-back or at the final; on an answer plate the ringed face says it.
- **Where it went** (replaces the pair's line once picked; `mt-3`, one 36 px line, never wraps). Left: each game's name, `text-body-small`
  semibold, after a 14 px stroke-3 Check in `text-foreground`, muted with its slot empty until its tick lands with its save; two names
  while they fit beside Take back (~250 px at 390), else "✓ 3 games"; via the couch, "✓ Call it". Right: **Take back**, one part
  everywhere: 32 px tall in a 44 px hit area, `px-3`, 4 px corners, `outline-1 -outline-offset-1 outline-edge`, semibold, no icon or arrow.
- **More picks** (`mt-8` under who's favoured, the page's gap): one connected panel in the page's list idiom, no outer box (the plates
  are outlined; a box would nest them), `border-border` hairlines under the head, between rows, around the fold. Head: "More picks",
  `type-caption` at On this game's head size; "+1 each if right", `text-body-small` muted, at its right end. At 390 x 844 (Alex before
  kickoff): pair 56-252, where it went 264-300, favoured ~324-374, head ~406, rows ~440-744, fold ~744-800, On this game below 844 (R6),
  the edge cutting the panel (R9); if short, only the rows' `pb` grows (to `pb-10`), never the plates, type or the page's gaps.
- **A question row.** `pt-7`; the question, `text-row` semibold, one line, 7 words or fewer, ending "?" ("Who scores more in the 1st
  half?", the longest, fits beside Take back at 390; longer shortens, never the type); 12 px; one connected pair, `grid-cols-2`, 56 px,
  one 4 px `outline-edge` box split by a 1 px hairline. Each half: its label centred at the top (`type-caption` 18 px: YES, NO, or a
  team's name alone, away left as in the pair, no mark or team colour); the couch's faces along the lower edge (`Avatar` 20 px,
  overlapping as `Faces` does, nameless, three then "+N", yours first and ringed; 20 px kept when empty). Take back at the question's
  right end once answered; no payoff or tick on a row (its face is its save); `pb-8`.
- **The fold row.** 56 px, "More ways to play" in `text-row` semibold (never the head's caps), a muted 20 px ChevronDown at the right;
  closed on arrival, open for the visit; opens in place onto today's `StartRow`, gone from the page's foot before kickoff.
- **Locked, live, held.** Rows stop being buttons; Take back, the head's payoff and the fold leave (Start a game back at the foot); the
  unpicked half loses its fill, yours keeps its lift. Live and shown, the question's right end, muted and tabular: "10 so far" on the
  total (`count-roll`); "10-7 at the half", in the pair's order, once the part is over. Held, live or final: every half flat (the
  hairline box alone), faces in answer order; no progress, lit answer, "+1" or "0".
- **Final (shown).** The right answer takes the hero's won lift and its faces the hero's `bg-good` tick; the other half at 50%, your
  wrong one a hairline; the right end, yours only, "+1" (`text-good`) or "0"; "No one" in an empty right slot; a tied part, "Tied".
- **Motion, only what carries a change.** A pick: the lift fades in 200 ms ease-out (the hero's transition), "Your pick" with it, the
  face `.roll-in` 300 ms; each tick `.chip-land` 240 ms as its save lands; a take-back fades the lift, the face goes at once; the fold's
  chevron turns 180° in 200 ms, its row `.chat-in`; the final's lift fades in 300 ms, its ticks land. Reduced motion: end states at once.
- **Must not.** Yellow or accent in the line or panel; a team colour or logo there; anything above the pair; a tick meaning "chosen";
  an arrow on Take back; a sheet for the fold; anything below the pair filled or outweighing it; names on a row's faces; betting words.
