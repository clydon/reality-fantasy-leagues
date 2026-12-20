# Lane 6 part 8: PFD evaluate (S3, a Season league's week while it's played)

Perception-First Design evaluate, 2026-12-20, from frames only (390 x 844, 2x). Frames under `.ui-atlas/stories/game-types-sports/`:
`p8-before/Tinkerer/{page-S3,matchup-S3}.png`; `p8-live1/Tinkerer/{page-S3,matchup-S3}.png`;
`p8-after-live/Tinkerer/{page-S3,page-S3-whole,matchup-S3,matchup-S3-whole}.png`; `p8-after-live/Fan/{page-S3,matchup-S3}.png`.
Judged against [l6-p6-s3-shape.md](l6-p6-s3-shape.md)'s R1-R5. Citations are the plugin corpus's only
(`mvs-psychology-reference.md`); rule ids are its `heuristics/universal/*.yaml`. The plugin's HTML rebuild and insight log were
skipped (no code edits asked). Part 7's frames scored **78** ([l6-p7-pfd-eval.md](l6-p7-pfd-eval.md)), a different state (before
kickoff and a played week), so the two scores aren't a strict before and after.

## Context (step 0)
- **Configuration:** head to head, 9 starters, Sleeper projections, each starter locks at his game's kickoff. Tinkerer vs Forgetter,
  Wk 10: Sunday night with one of Tinkerer's 9 (Jacobs) still to come (`p8-live1`), then Monday night's game on (`p8-after-live`).
  Fan vs Drive-by, Wk 10, under the spoiler shield ("scores hidden", Show all).
- **Audience:** grandma's first view (how it stands, is anyone still playing, is there anything to do) and the data lover one tap
  down (player by player against his projection).
- **Design system:** custom Prime Time tokens on Tailwind (condensed caps, `type-score`, the stadium plate); confidence 85, as part 7.
  Not a conversion page: L4 is "the next move", and in a live week often "nothing to do but watch".
- **Not scored:** the fixture's clock ("NEXT KICKOFF MON 2:32 AM"); the dot's pulse or the numbers ticking (stills). **Not checkable
  from stills:** whether Fan's "Change your lineup" is real (own pace) or stale; where the held sheet's pair chevrons lead.

## Before: what failed (scored for reference: about 67)
Tinkerer's Wk 10 was 8 of 9 played but held, and both surfaces drew it as before kickoff: "113.3 proj / 126.6 proj", "Each player's
projection", "You're set · projected to lose by 13.3", "Change your lineup". The sheet then contradicted the page in one line: its
subline said "1 of your 9 still to play" over a PROJECTED-only table. An expectation read as the current state (R4's first half, in
reverse), and the page's one action was mostly no longer possible (Clark 2013: the subline is a prediction error the rest of the
sheet never resolves). L3 about 40, L4 about 60.

## What's noticed first, and the load

| Frame | Noticed first | Load (chunks in the first view) |
|---|---|---|
| Page, shown, Sun night | "168.3 / 146.5" (`type-score`, the largest type under the title); then the 18 surnames | Tag, head, table, link, state line, action, last week: as part 7, the action ends near 712 px |
| Page, live | "185.5 / 146.5"; the "● LIVE" tag; much later the 6 px dot on Jacobs's face | One chunk fewer: the action is gone (all locked), the state line sits straight on last week's plate |
| Sheet, live | the two scores; "Change your lineup >"; the switch with Actual chosen | 3½ pairs in view; each row now four lines (name, two of stats, bar) |
| Sheet, live, whole | Achane's and Myers's **white** bars, the loudest marks on the sheet | 9 pairs + 6 bench rows a side; the bench still in projections |
| Page, Fan held | "107.0 proj / 119.8 proj", then the outlined "Show all" | Head, table, link, state line with Show all, lineup link, last week |
| Sheet, Fan held | "107.0 proj / 119.8 proj", "Change your lineup >", PROJECTED | As part 7's projected sheet; nothing says the week is held |

## Foundation (L0): 80
- Strengths: the page keeps four chunks in every state (head, the 9 pairs, the state line, the next move), and the live page drops
  the action when there is none rather than greying it (Cowan 2010; F-CL-004 passes). The switch is drawn only when both of its sides
  have content (not before kickoff, not held), so the held reader meets no dead control (Hick 1952).
- **Minor:** the Actual rows run four lines (name, two lines of stats, the bar), so the live sheet's first view holds 3½ of 9 pairs
  under a head, a link and a switch; the verdict a reader opened the sheet for ("who's carrying me") is below the fold for 5 of 9
  slots (Sweller 1988, extraneous load from scrolling to compare).
- **Minor:** Henry's 1.4 draws as a 6 px square detached from its tick, which reads as a stray glyph rather than a short bar.

## L1, first impression: 80
- Strengths: R1 met at last on the page: from the first kickoff the head's pair of numbers is the score in `type-score`, the
  projection demoted to a 12 px "of … proj" beneath; in the before frame the projection was the lead number (Lindgaard 2006: the gist
  now says "a game in progress" in the first glance). "● LIVE" in the tag row and the dot in place of "VS" agree (Fogg 2003, a
  prominent cue is the one interpreted).
- **Minor (carried, part 7 fix 4):** the verdict "You lead by 39 · 1 of your 9 still to play" is still 15 px muted grey under the
  table; the two scores carry the standing, so it's acceptable, but the "still to play" half (the reason to keep watching) gets no
  weight at all.
- **Minor:** the one live player is marked by a 6 px dot on the outer corner of a 24 px face at the screen's left edge; nothing on
  the page says who is playing or what he has so far (Green & Swets 1966: a low-d′ signal among 18 faces). The same dot alone between
  the squares, without a word, reads as a stray pixel until the "LIVE" tag is found.

## L2, processing fluency: 73
- Strengths: the Actual lens took part 7's craft list: one decimal on players' points ("15.0", "14.0", "13.1"), no "+" before a total,
  the same stat vocabulary on both halves; BYE is a quiet chip in the number's place, consistent across Pickens and J. Williams
  (Reber & Schwarz 1999).
- **Major:** the bars use one colour channel for two meanings. Spec: yours `--foreground`, theirs #8f8aa3. Rendered: your bar is white
  where you won the pair (Achane, Myers) and grey where you lost it (Allen, Diggs, Olave, Henry), theirs purple-grey either way; so
  the two whitest marks on the sheet group Achane with Myers for no reason a reader can name (Wertheimer 1923, similarity groups by
  colour before meaning), and yours vs theirs is carried by side alone.
- **Minor:** "of 113.3 proj" under "185.5": "of" is part-of-a-whole grammar, so a total far past its projection reads as "185 out of
  113" (Alter & Oppenheimer 2009: a disfluent phrase is read slower and trusted less). Jacobs's live cell repeats it ("17.2 of 15.3").
- **Minor:** precision mixes again on the page: "You lead by 39" beside "You lead by 21.8" a frame earlier (spec: one decimal, "39.0");
  last week's plate still "122.1-98".

## L3, perception bias: 71
- Strengths: **R4 met for the held week.** Fan's page and sheet draw no live dot, points, bar, tick or won/lost; the head stays "VS"
  and "proj"; the tag row has no LIVE although Monday's game is on; the switch isn't drawn. "All played · scores hidden" names the
  state without its outcome. And the before frame's core failure (a played week reading as unplayed) is gone for the shown viewer:
  "You lead by …" replaces "projected to lose by …" (Clark 2013: the page now predicts what the sheet shows).
- **Major:** the live sheet offers "Change your lineup >" while every starter is locked (Jacobs, the last, is live), and the page,
  correctly, has already dropped it. The sheet promises a move the app will refuse (Clark 2013: a prediction error at the moment of
  action; Kahneman & Tversky 1979: a lost chance read as a loss when the editor opens locked).
- **Minor:** the bench under the Actual lens stays "BENCH · PROJECTED" with italic projections. It is labelled honestly, but under a
  switch set to Actual it answers a question nobody is asking mid-week and hides the one they are ("would my bench have scored
  more?": spec's "BENCH · THIS WEEK").
- **Minor (noticed, possibly not part 8's):** the whole page's season table spreads the head's grammar where it doesn't belong:
  "8-1 / of 113.3", "1-8 / of 107" (a record "of" a points number, no "proj"), and Wk 10's column reads "SET" while the week is live;
  Your Team prints season totals "of" a single week's projection ("39.2 of 11.7 proj", "0 of 11 proj").

## L4, decision architecture: 73
- Strengths: R5 on the page: the action sits straight under the state line in the before-and-shown frames and disappears when
  nothing can be done; Fan's Show all sits on the state line it acts on ("All played · scores hidden · Show all"), the eye icon
  carrying part 5's ask (Thaler & Sunstein 2008: the default is to stay held; showing is one deliberate tap). "Each player's points"
  replaces "Each player's projection" once points exist, so the link's label predicts its sheet (Pirolli & Card 1999; L4-CT-002 passes).
- **Major:** Fan's held sheet has no Show and no word that it's held. Its subline says "final once the box scores are in" over a
  PROJECTED-only table: the reader learns the week is over and then sees only expectations, the before frame's contradiction in a
  new place (Pirolli & Card 1999: the scent ends at the subline). R5 asks the held sheet to carry Show once in the head; part 7's
  own-pace held sheet does.
- **Minor:** Fan's "All played · scores hidden" sits over "Change your lineup". If Fan plays at their own pace the move is real but
  nothing says why it's still open, or that Show all ends it; if not, it's stale. Either way the two lines read as a contradiction
  (unverified which).
- **Minor:** "1 of your 9 still to play" says the same thing on Sunday night (Jacobs not started) and Monday night (Jacobs live). The
  spec's live wording ("1 game on, 0 to come", or naming him) would tell grandma whether to turn the TV on.

## Cross-layer
- **One stale control, two layers:** the live sheet's "Change your lineup" is an L3 false claim and an L4 dead end from one element,
  and it disagrees with the page one tap behind it.
- **The before frame's contradiction moved, it didn't vanish:** a held week's sheet that says the week is ending ("final once the box
  scores are in") over projections only is the same expectation-as-state mismatch the part fixed for the shown viewer (Learning #15,
  experiential self-contradiction, in miniature).

## Requirements

| | Page (first view) | Sheet / whole |
|---|---|---|
| R1 one pair leads; projections muted, "proj" | Met: the score leads, "of … proj" under | Met; the bars' ink, not the numbers, now pulls first |
| R2 opponent, standing, action without scroll | Met (all three states) | n/a |
| R3 four chunks; ≤ 3 marks a side | Met | Met for the pairs; rows grew to four lines |
| R4 expectation ≠ result; held draws nothing post-kickoff | Met (shown and held) | Met for held; bench stays projected under Actual |
| R5 action under its state line; sheet opens on the right lens | Met: the action drops when locked | **Not met:** live sheet's stale "Change your lineup"; held sheet has no Show |

## Overall: 76/100
`(80 x 1.5 + 80 + 73 + 71 + 73) / 5.5 = 76.4`. The before frames come to about 67. Scores sit within 9 points (71-80): no layer fails
outright and no dependency caps apply; the spread is narrow because every finding is a sheet-level mismatch, not a structural one.
Closest anchor: "good" (65-75), at its top.

## Top fixes
1. The sheet's "Change your lineup" follows the page: gone once every starter is locked (L3, L4; R5): about +2.
2. Fan's held sheet: say it in the subline ("Wk 10's scores are hidden for you") and carry Show all once in the head, as the
   own-pace held sheet does; drop "final once the box scores are in" there (L4, L3; R4, R5): about +2.
3. Bars on one meaning: yours one ink, theirs the other, the tick the only accent; no white-for-won (L2): about +1.
4. Words of the live week: "185.5 · 113.3 proj" (no "of", also on the live cell), one decimal on the lead ("39.0"), "Jacobs playing
   now" or "1 game on" instead of "still to play"; on the page, the live starter's points beside his dot (L1, L2): about +1.
5. Under Actual, the bench in "BENCH · THIS WEEK"; and the season table's "of 113.3" and Wk 10 "SET" while live, if part 8 made them
   (L3): about +1.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
