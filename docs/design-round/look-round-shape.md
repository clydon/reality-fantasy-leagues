# The look round: three looks (Impeccable's shape and new-work, 2026-12-19)

Session 4 of the redesign lane. The user (2026-12-19): "The look however, if you think it can be improved I'm very open." Lower Third
(the 2026-11-14 "keep the look, reopen density") is tidy but flat on the matchup screen: plates that read as empty form fields, team
colours only in thin bars, one heading style, small initial squares for faces, no sense of occasion and no "informational dopamine".
Three replacement visual worlds, each a whole world (never polish on today's), built behind a dev-only switch on two screens, the
matchup (before kickoff, live, final, More ways to play open) and the Survivor Lineup League's game page, rendered at 390 on night.

**Why the Lineup League's page for the show screen, not Tonight:** it is a game display like the matchup (the three questions:
others, yours, insight), it is today's best (the redesign map's benchmark: faces, sparklines, standings bars), and Tonight is mid-build
in the tonight lane: a look must prove itself on a show's game, where cast photos, the couch and numbers meet.

**Discovery:** no question tool in the session loop, so the brief stands in for the interview (Impeccable's AUTONOMY check: disclosed).
Mode: Operate (the visitor completes a task: a pick, a read). Scene: on the couch at night, the TV the brightest thing in the room, a
phone in one hand, glanced at between plays or between scenes: night first, every colour judged against a dark room.

## The derivation (new-work §3)

**The mechanism:** a couch of friends calls what happens next on the thing they're watching, together, each pick a face on a side, and
the payoff lands when the show does. **The rut:** the sports app (near-black cards, logos, a neon accent) and its opposite (Apple
Sports' calm white). The brief's literal reading, TV graphics, spends one candidate. Seven, by resonance:

1. **The game-show set**: the board of lit tiles, the contestants' podiums with their names, the light coming on, the reveal. The app is
   called Game Your Show; a couch's picks revealed like a board's answers. Stage indigo, lit amber, extended caps. (set / place)
2. **The broadcast package, rebuilt**: the pre-game show's full-screen matchup graphic, two team colours wiped in to a slanted seam,
   wide italic numerals. (screen graphics: the literal reading)
3. **Trading cards and sticker albums**: team-colour borders, a face on each card, the numbers on the back. (printed artifact)
4. **The jersey**: team colour as the whole field, the number as the hero, athletic numerals. (apparel; leans sports-only)
5. **The matchday programme / fight-night poster**: the occasion as print, two names facing, the date set big. (print)
6. **The pool sheet**: the couch's pick sheet on the fridge, names in marker, picks circled, what came true highlighted, what didn't
   struck through, the tally in the margin. (a ritual and its artifact)
7. **The bar chalkboard**: the bar bet, chalk tallies on slate. (place)

**The roll** (concept-seed, key e05f273c, Operate): assigned **6, the pool sheet**. Challengers dealt, fused and judged on audience
identification and product clarity: a convention catalog (declined: not their world; kept: *marks are the state*), a dance score
(declined; kept: *the bilateral law*), a developer console (declined: a tool's costume), a botanical folio (declined; kept: *one
scale for every comparison*), a record-sleeve identity (declined; kept: *only the active decodes to full colour*), a darkroom exposure
record (declined: hatching is dashes, which the user dislikes; kept: *one tonal ramp*). Impeccable's pick is candidate 1 (the set);
the brief allows the broadcast idea rebuilt from scratch (candidate 2). The decision page is the story itself (the session loop can't
wait on an answer; the user's process ends every round with a story and a pick): A, B and C below are built, not comped. Code-led
(an Operate surface builds in code).

## A. Prime Time: the broadcast package, rebuilt

- **World:** the pre-game show's full-screen matchup graphic. Each team owns its half of the hero as a colour field (its colour,
  deepened toward the ground so white type holds on any team: yellow, white or navy), meeting on a slanted seam; everything else on a
  studio black with a blue cast (#0b0e15). One action colour: the chyron yellow, kept for Watch along only.
- **Type:** Archivo across its width axis, used as a broadcast package uses one family: names in the condensed caps (the brand's,
  kept), numbers in its *wide* italic black (wdth 125, 900, tabular): the score bug's numerals; section heads as italic kicker tabs.
- **A pick:** your team's field goes from rest (deepened) to full colour, a white rule along its top, "Your pick" a white tab out of
  the seam; the other side stays exactly at rest. **A face:** the couch's initials on a square in their people colour, ringed in the
  colour of the team they took, first name under. **A number:** wide italic black. **A bar:** two team colours meeting on the same
  slanted seam, the numbers at the ends in wide italic.
- **Motion:** the pick's field brightens (200 ms) and the tab slides out of the seam (260 ms); bars grow outward from the seam the first
  time they're in view (600 ms, 40 ms apart); a score's digits roll up through a mask; a fold drops its rows in, 30 ms apart.
- **The show page:** the show's art as the field behind the title, the cast's photos framed with a team-like colour edge (the
  castaway's tribe), the standings as broadcast lower thirds. **Studio:** the same fields on a pale set; team fields keep their
  colours (they're content), the chrome inverts.

## B. The Big Board: a game-show set

- **World:** the board, the podiums and the light coming on. A stage-indigo ground (#12113a) with a soft spotlight falloff; picks are
  lit tiles (10 px corners, a lit top edge); people stand at podiums: a face over a name plate. Full palette: stage indigo, marquee
  amber (#ffb547: lit, yours, the one action), mint (right), coral (out); the two teams' tiles in their own colours.
- **Type:** Anybody, extended (wdth 125, 800) caps for tiles, names and numbers: game-show lettering; Archivo for reading.
- **A pick:** the tile lights: an amber rim, its top edge brightening, a row of small bulbs along its foot lighting left to right.
  **A face:** a rounded square on a podium plate with the first name (the user's nameplates). **A number:** extended 800 in a dark
  inset well. **A bar:** each side's colour in a dark inset channel, a lit gap at the centre.
- **Motion:** the bulbs chase on (40 ms apart) as your face drops onto its podium; at the final the right answer's tile flips over
  (rotateX, 450 ms) to its lit side; a score flips like a scoreboard card; a fold opens as the board's rows turn on, one by one.
- **The show page:** the game as a board: standings as podiums with lit totals, the lineup as tiles of cast photos. **Studio:** the set
  by day: a pale lilac ground, the board's tiles stay indigo, so a "plate" never vanishes on white (the Studio complaint answered).

## C. The Pool Sheet: the couch's marked-up pick sheet (the roll's assignment, the real departure)

- **World:** the printed pick sheet everyone marks up. Translated to night (the brief pins night): the sheet is a blue-black
  (#101318), its print a cool white in a form's grotesk, its boxes hairline rules; the colour is the couch's own: **each person's
  marker colour** (people.ts: orchid, ember, lake, rose, sage, bone) marks only what they did. Restrained ground, committed marks.
- **Type:** Public Sans, the government form's face: 800 tracked small caps for the form's field labels ("Q2 · 1ST HALF"), 700 for
  names, tabular figures for every number. No handwriting font: the hand is in the drawn marks.
- **A pick:** a marker ring draws itself around your answer in your colour (an SVG stroke, 380 ms, overshooting its start as a hand
  does); a change: the old ring lifts, the new one draws. **A face:** the initial on a square in their marker colour, a marker
  underline, the first name. **A number:** tabular 800, set in the form's box. **A result:** what came true gets a highlighter swipe
  (a translucent band drawn left to right behind it); a pick that didn't, a marker strike drawn across.
- **Raises from the roll** (each from a declined challenger): *the bilateral law* (dance score): every pair mirrors across one centre
  line, the hero, the answers, the bars and the leaders, and the columns thin but never merge; *only the active decodes to full colour*
  (record sleeve): at rest the sheet is ink, colour appears only as a mark someone made or a result; *marks are the state* (convention
  catalog): ringed = yours, struck = didn't happen, highlighted = came true, nothing else styles state; *one scale for every
  comparison* (botanical folio); *one tonal ramp* (exposure record): the sheet's greys are one ramp's steps.
- **Motion:** the ring draws; the highlighter swipes; the strike draws; a fold unfolds from its crease (scaleY from the top, rows in).
- **The show page:** the season as the sheet it really is: names across the top, episodes down, each square marked; your lineup's
  cast photos with their points written in. **Studio:** native to it: copier-white paper, ink type, the same marker colours.

## What every look keeps (product truth, not look)

The layout and controls stay the matchup's and the game page's (Operate: the world lends type, palette, density and one signature move);
the One Action rule (one action colour a screen, each look its own); the No White Blocks rule's intent (a choice is a lift, never a
white slab); the couch shielded from sports; never spoil (held shows faces only); 44 px targets; transform and opacity only; every
motion off under reduced motion, its end state shown. Team logos stay the couch's own marks (never ESPN's).
