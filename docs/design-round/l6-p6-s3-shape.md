# Lane 6 part 6: S3, a Season league's week (the page's block and the matchup sheet), 2026-12-20

One round of DESIGN-PROCESS.md: Intent (journey), Perception-First Design (`solve`), Impeccable (`shape`), once each, at 390.
Before frames: `.ui-atlas/stories/game-types-sports/p6-before/{Tinkerer,Fan}/page-S3.png`, `matchup-S3.png`. Code today:
`WeekBlock`, `Starters`, `Side` and `PairRow` in `src/new/show/game-week.tsx`. The look: DESIGN.md (Prime Time). No human was asked
in shape's interview; the assumptions are marked (A).

## The job (Intent)

**The page's block:** who I play this week, how it stands, the one thing to do. **The sheet:** why it stands there, player by
player, against what each was expected to do (BACKLOG 472: "scroll thru projected individual stats, then toggle actual").
Drill tree: block (restructure: the two strips of 18 unnamed faces become one paired table) → sheet (new display: the Projected /
Actual switch, the projection tick on each bar) → a pair's compare (keep: already graphs both players week by week) → a player
(keep). Left out of the block: per-player numbers, stat lines, bench (all the sheet's).

**Before frames, what fails:** no names under the 18 faces (the surname-and-number rule); faces in two strips can't be read across
(QB against QB needs a count of positions); the sheet has nothing before kickoff but names; the sheet says "locked, results when
they're in" while the page offers "Change your lineup" (Tinkerer, Wk 10), and says it again for a week that is held, not pending
(Fan, Wk 9).

## First-view requirements (PFD)

- **R1, Foundation (pre-attention):** one pair of numbers leads per state (projected totals muted before, the score after); every
  projection is muted and worded "proj", never `type-score`. *Citations:* Treisman & Gelade (1980) for one feature popping out.
- **R2, L1 (attention):** the first 390 x 844 view answers opponent, standing and the action without a scroll: head, the 9 pairs, the
  state line, the action. *Citations:* Nielsen (2006) for the F-pattern on scan; Krug (2000) for no-scroll answers.
- **R3, L2 (working memory):** four chunks (head, lineup, state, action); a block row carries at most three marks a side (face,
  surname with number, slot shared). *Citations:* Cowan (2001) for about four chunks; Palmer (1992) for rows as common regions.
- **R4, L3 (meaning, trust):** an expectation never reads as a result, and a held week draws nothing made after kickoff (no live
  dot, points, bar, tick or won/lost). *Citations:* Tversky & Kahneman (1974) for projections anchoring; Reber et al. (2004) for fluency.
- **R5, L4 (decision):** the action sits straight under the state line that justifies it; the sheet opens on the lens that answers
  the moment's question (before: expected; after kickoff: actual). *Citations:* Hick (1952) for one default over a choice.

## A. The block (the page's first view)

Order: tag row (kept) → head → the 9 pairs → state line → action → last week's plate (kept). Measured at 1x: the action ends near
700 px, inside 844 less the tab bar.

- **Head** (`Side`, centred columns, max 340 px, `[1fr 44px 1fr]`): the person's square 44 px (was 56), name `type-caption` 22 px
  (was 26), record `type-num` 14 px muted ("8-1"). Under the record, the number line:
  - before kickoff: "118.4" `type-num` 20 px muted + " proj" 13 px muted;
  - from the first kickoff: points `type-score` 30 px (two numbers, one each side, the score bug's grammar) and under it "of 118.4
    proj" 12 px muted until that side's last starter is final;
  - final: the loser's number at 45% (as the score bug); the centre says "FINAL" 11 px caps; no green on the number (the state line
    and last week's plate say won).
  - Centre column: "VS" before; a 6 px live-red dot while any starter of either side is live; "FINAL" after.
- **The 9 pairs** (one button with the head: a tap anywhere opens the sheet). Grid `[1fr 44px 1fr]`, rows 32 px, Night Line
  hairlines at 60%. Left half right-aligned toward the slot, right half mirrored:
  - face 24 px round (athlete headshot, DESIGN.md), DEF the `TeamMark` 24 px;
  - surname `type-caption` 15 px via `castName` ("ALLEN", "J. WILLIAMS" where two clash, "BRONCOS D/ST"), then "#17" `type-num`
    12 px muted, 4 px after. The surname truncates, the number never (flex-none); full name in the row's accessible name;
  - slot in the middle, 12 px caps muted (QB WR WR RB RB TE W/R/T K DEF, `slotsFor`);
  - a 6 px live-red dot on the face's outer-top corner while his game is live (never in a held week). No per-player numbers (A).
- **Their starters hidden** ("Hide starters until kickoff"): each hidden right half is a 24 px `held-hatch` circle and a 56 x 10 px
  `held-hatch` bar, no name, no time (a kickoff time would name his team). A starter appears when his own game kicks off. The
  head's projected total for them reads "–".
- **Held at own pace (Wk 9 for Fan):** names and faces show (a lineup is not a result); head shows records through the last week
  seen and projected totals; no dots. Keeps today's reveal: state line, "Show Wk 9's results" (ink button, an action, not a block),
  the own-pace subline, "Not seen the scores yet? Change your lineup".

## B. The matchup sheet

Order: title row (kept: "WK 10", subline, week arrows, close) → head (as the block's, squares 48 px) → the switch → the 9 pairs →
Bench → compare hint.

- **The switch** (`Segmented` from `settings/controls.tsx`): "Projected | Actual", 36 px tall in a 44 px target, 220 px, centred,
  12 px under the head. Chosen = the `chosen` lift. Default: **Actual from the first kickoff on**, and after the final. Kept in
  memory across the week arrows, reset when the sheet closes. **Not drawn** before kickoff (Actual would be all dashes; the rows
  sit under an 11 px caps kicker "PROJECTED" instead) and **not drawn in a held week** (Actual is the spoiler; the kicker reads
  "PROJECTED" and the head carries Show once).
- **A pair row** (min 64 px, grid `[1fr 44px 1fr]`, each half 151 px), left half (right mirrors):
  - line 1: face 28 px round at the outer edge, surname caps 14 px + "#17" 12 px muted, the number at the slot side (`type-num`
    17 px, 36 px column, the higher of the pair in full ink, the lower muted, as today);
  - line 2: the stat line, 12 px muted, up to 2 lines (`line-clamp-2`), indented to the name: Projected lens "245 pass yds · 1.8
    pass TD · 22 rush yds" (no "proj" prefix: the switch says it); Actual lens "273 pass yds · 2 rush TD · 1 INT";
  - line 3 (Actual lens, once his game started): the bar, 6 px, from the slot outward, on one scale for all 18, yours `--foreground`,
    theirs #8f8aa3 (today's pair), **with a 2 px tick at his projection** on the same scale, 10 px tall. Short of it: tick in
    Control Edge. Passed it (final only): the tick turns win-green.
  - The number per lens and state: Projected: his projection (full ink). Actual, not started: his kickoff, "SUN" 11 px caps over
    "1:00" `type-num` 12 px, muted. Live: points so far + a 6 px live-red dot by the number, "of 23.7" 12 px muted under. Final:
    points; no sub (the tick says it).
  - A missing projection: "–" in Projected, no tick in Actual. No game this week: a quiet tag "BYE" in the number's place.
  - Hidden starter: the hatch circle and bar, both lenses, no tap.
- **Bench**, two columns as today, kicker by lens: "BENCH · PROJECTED" (each bench player's projection), "BENCH · THIS WEEK"
  (what he scored sitting: lit when it beat the starter he could have replaced, as `YourTeam` does). "Season pts" goes. Theirs
  hidden while their starters are.
- **Compare hint** stays ("Tap a pair to compare them week by week"), shown in every state now that rows carry numbers.

## Words

Subline under "WK 10" (sheet):
- before, lock per game: "You vs Forgetter · each starter locks at his game's kickoff"; lock for the week: "You vs Forgetter ·
  locks Thu 8:15 PM";
- live: "You vs Forgetter · 4 games on, 3 to come"; all played, box scores pending: "You vs Forgetter · final once the box scores
  are in"; final: "You vs Forgetter · final".
- held: "You vs Tinkerer · Wk 9's results are held for you", then the small action "Show" (eye + Show, part 5's ask).

State line (block, 15 px, under the pairs):
- before, set: "You're set · projected to win by 14.2" / "You're set · projected to lose by 6.1" / "You're set · projected even".
- before, a hole: "1 starter has no game this week · swap him before Thu 8:15 PM" (the move turns due: the one yellow).
- live: "You lead by 13.2 · 5 of your 9 still to play" / "Forgetter leads by 6.0 · 5 of your 9 still to play" / "Level · 5 of
  your 9 still to play".
- all played, early: "You're up 122.1 to 98.0 · final once the box scores are in".
- final: "You won 122.1 to 98.0 · you're 9-1" / "Forgetter won 110.4 to 98.2 · you're 8-2".
- hidden: a second line, 13 px muted, lock icon 14 px: "Forgetter's starters show as each one's game kicks off".
- held (kept): "You're up to Wk 8. Wk 9's results are waiting for you."
Tag row: before "FIRST KICKOFF THU 8:15 PM"; live "LIVE" with the dot; between games "NEXT KICKOFF SUN 1:00 PM"; after "FINAL".

## Decisions

- **The block becomes one paired table.** Rejected: names under the two strips (39 px a slot: "MCCAFFREY #23" needs about 60 px;
  18 faces x 3 labels fails the busy test); names only in the sheet (breaks the surname-and-number rule); the sheet's full rows on
  the page (R3).
- **The tick, not "+0.8 vs proj", in a pair row.** A 151 px half has no room for the words; the tick answers "did he reach it"
  without reading, and the Projected lens gives the exact number.
- **No switch before kickoff or in a held week.** A switch with a dead side is a control that only says no.
- **Their hidden starters show no time.** Rejected: "Thu 8:15" (names his team, which is what hiding protects).

**Open, for the user (A):** points on the block's rows once played. A (this shape): off, the head's totals and the live dots
carry it; B: `type-num` 15 px at each row's outer end, which makes the block nearly the sheet.

**Constraints:** the projection shown must be the one frozen at kickoff, or a held or live week leaks (an in-game injury cuts it).
Each side's projected total = the sum of the starters' frozen projections (a hidden starter's excluded from theirs: "–").

## Build list, in order

1. Data: per starter, the frozen projection and the projected stat line's top 3 parts; per side, the projected total; per starter
   his game's state (not started with kickoff, live, final) at the viewer's moment, held-aware.
2. `Side`: 44 px square, 22 px name, the number line per state; centre "VS" / live dot / "FINAL".
3. A `PairStrip` for the block (replaces the two `Starters` rows for a sport's lineup of 5 or more): 32 px rows, round faces,
   `castName` + "#n", slot middle, live dot, hidden hatch. Show lineups of 4 or fewer keep today's faces.
4. `WeekBlock`'s state line and tag words (above), the hidden second line.
5. Sheet: the switch (`Segmented`), its defaults and in-memory keep; `PairRow` rebuilt to the three lines, the projection tick,
   the kickoff / live / final number; held = Projected only, Show once in the head.
6. Bench kickers and numbers per lens; drop "season pts".
7. Sublines per state (fixes "locked, results when they're in").
8. Check: the bench's S3 situations (Tinkerer before, mid-week, final; Fan held; hidden on) at 390, the OVERLAP scan, the slow
   filmstrip, then the cold read.
