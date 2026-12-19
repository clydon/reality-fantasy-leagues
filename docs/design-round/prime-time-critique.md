# Prime Time as the whole Night look: Impeccable's critique (2026-12-19)

Session 5's build (b20e560c) judged once on real renders at 390 x 844: the matchup and the Lineup League's page
(`.ui-atlas/stories/prime-time/frames/prime-time/`, before in `look-round/frames/today/`) and the app-wide sweep
(`prime-time/after/s-alex/NN-*.png`, before in `prime-time/before/`). Judged against [the shape's A](look-round-shape.md) and
[the PFD check's A findings](look-round-pfd-eval.md), not DESIGN.md (still Lower Third). Fixture names, "ZT" marks and missing
headshots are not findings. Stills can't show motion: unjudged.

Method: A (design review) in this critique agent; B (the detector, 28 changed .tsx files) in a separate agent. B's report arrived
before the last six sweep frames were read. No browser overlay (judged from committed renders). Not persisted to
`.impeccable/critique/` and no questions asked: this ran as a sub-agent, and the batch is the user's pick.

## Verdict
Authored, not generic. The hero is the one signature move and it lands: two team fields on a slanted seam, the score bug in wide
italic black, "Your pick" out of the seam. PFD A1 (before kickoff) and A3 are fixed: answers sit neutral until someone answers,
MORE PICKS is italic text on its rule, the toast is dark. Two things hold it back: "yours" is said four different ways, and the
show side still marks you in the action yellow. Nielsen, look only: status 3, match 3, control 3, consistency 2, error prevention
3, recognition 3, flexibility 2, minimalist 3; error recovery and help n/a (no such states shown): **22/32 (69%, Acceptable)**.

**Working:** the hero (seen in a second, the score the biggest thing once it's on); the schedule card's picked row (white top rule
plus a filled radio, 16-league-down), the same code as the hero; Watch along the matchup's one yellow slab (live, 19); the game page's
italic tabs with a lift, the lower-third standing line and the slanted sparkline bars (show).

## Major (one batch)
1. **Yellow still means "you" on the show side** (show, standings, 03-games-tab, 02-show-down). Your face's ring, your standings
   row's tint, your bar segment, "You" in the sheet, "1 pt to catch jordan" and "2 pts ahead of jordan" are chyron yellow, while
   the matchup and Episodes ring you in white. Two codes for you, and yellow stops being the one action (the EP 5 strip on the same
   screens). Fix: you = the white ring, the lifted row with a white top rule, a white bar segment; the catch-up line in foreground
   bold. Sources: league-page.tsx:1188, 1750, 1877, 1907, 1916, 1922, and the face's you-ring.
2. **Your answer takes its team's colour, so colour reads as "picked"** (live, live-whole). YES you picked is a grey lift; EAGLES,
   WHITLOW and LINDQVIST you picked are teal fields: two "yours" treatments side by side, and the page becomes a column of teal
   under a teal hero (PFD A1 back, live only). "You" on the teal measures 2.6:1. Fix: one treatment for every answer of yours, the
   lift plus white rule (asks.tsx:222 stops passing the team colour); the team's colour as identity on both halves at rest, a 3 px
   edge on the outer side, never the fill.
3. **At the final the top rule changes meaning** (final). The right answer gets a green rule whether or not it's yours
   (asks.tsx:220), and your wrong answer keeps a dimmed one, so both halves carry a rule and the green reads as yours. Fix: the rule
   is only ever yours (white, green when yours came true, dimmed when it didn't); the right answer says so by its tick and result
   ("51 in all"), no rule.
4. **The hero's "yours" shrinks to a 3 px line once it's over or held** (final, 19-matchup-final). The tab goes (hero.tsx:276),
   your losing field greys, the winner's lit field takes the eye, and the lone rule at the top right reads as the header's
   underline. Fix: keep the "Your pick" tab in every state (lock live, a green tick when right, plain when wrong or held); grey the
   loser's field only when it isn't yours. The tab is the one deliberate white fill on the screen: keep it, and keep it the only one.
5. **White blocks left on main screens** (15-league, 16-league-down, 11-guide, 13-settings, 02-show-down). The league's chosen
   "Scores" and "All" are white pills; the Guide's TODAY tile is white (guide.tsx:431); "Turn on notifications" is a white slab while
   yellow sits on the THIS PHONE label; Tonight's last-watched "5" is a white tile; STAT OF THE WEEK is a white kicker tab. The
   detector adds the against-chip (team-page.tsx:830) and the 1st-place podium step (league-moments.tsx:411). Fix: chosen = the lift
   with a white top rule, as the game page's tabs; the notifications button in chyron, THIS PHONE an italic kicker; "5" outlined
   like "6"; the stat kicker italic text.

## Minor
6. **The chance bar's colours don't match the hero** (pre, pick): the Cowboys are navy in the hero, light blue in the bar. Fix: both
   take the stepped field from team-field.ts, one source.
7. **A zero shouts** (final): "0 pts" in wide italic grey at the question's size. Fix: the wide italic only for points earned
   (+1 pt green); a zero in muted body text.
8. **The kickoff time still outshouts the picks** (pre, pick; PFD A4 open): 8:32 AM is the seam's widest figure. Fix: condensed
   caps at the record's size until there's a score.
9. **Player halves misalign** (fold): STRAND centres when nobody took him, VASKO beside him sits at the top. Fix: top-align both.
10. **Two italics for one kind of title** (02-show-down): EPISODE 6 is italic, EPISODE 5 under it upright. Fix: italic both.
11. **Your own name dims to 2.95:1** under your wrong answer (final, opacity 55). Fix: dim the cell's fill, not your face and name.
12. **Words over words, from before this build** (03, 06, 08): a ghost ZT SURVIVOR behind ZT SURVIVOR · S51; the held card's
    nameplate cut to "ZT_ND_" with no ellipsis (16). Fix: hide the ghost once the compact title shows; ellipsis on nameplates.

## Half in the old look (for later pieces)
- **Tonight, the reveal, Start a game, Your couches, settings:** upright condensed titles, tracked-caps labels (UP NEXT, YOUR TEAMS,
  STARTING · 3 OF 3, BENCH, YOUR GAMES AFTER EP 5) beside the new italic kickers, rounded cards, outlined pill buttons. The
  reveal's "Last time on" is the peak moment and is flat black type.
- **Corner geometry:** the game page's header buttons, Presets and stats, the standings cards, the league's pills and the Games
  tab's cards are Lower Third's rounded shapes next to slanted lower thirds. One radius rule for Prime Time.
- **Show art:** the game page has a faint warm wash; the shape's art as the title's field, on the show and game pages and the
  reveal, isn't built. The user asked for show art wherever it fits.
- **DESIGN.md** still describes Lower Third, so the detector's 159 font-size advisories measure a dead ramp (false positives). Write
  Prime Time's steps there (type-score, the italic kicker, 17 and 12 px as named steps). Sub-11 px text: the captain tag
  (show/league-page.tsx:747, 10 px) and a 9.5 px badge (screens/league-page.tsx:208).
- **Studio (light):** not checked.

## The detector (B)
165 findings: 159 font-size advisories (stale ramp, above), 4 bounce easings (intended overshoots, motion-rich), 1 broken image
(tune-in.tsx:542, decorative alt="": false positive), 1 colour (#000 in a mask: false positive). It agrees with the review on the
white blocks (finding 5) and flagged hero.tsx:65's white tab, kept here on purpose (finding 4). No white surface fills in `.dark`.
