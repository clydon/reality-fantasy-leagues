# Lane 6: the race graph (faded field lines behind yours), 2026-12-20

One round of DESIGN-PROCESS.md for one part: Intent (structure), Perception-First Design (`solve`), Impeccable (`shape`), once each.
The ask (the user, 2026-12-20): "having some faded lines of other players (or something similar) could help the user track there
strength and compare at the same time". Context: [l6-glance-spec.md](l6-glance-spec.md) (the held rule), `src/new/sports/slate.tsx`
(`Standings`), the show side's season graph (`YourSeason` in `src/new/show/league-moments.tsx`), DESIGN.md (Prime Time).

## The job and the first read

**Job:** how the race got here, and how far you are from the people round you. The rows say where everyone is now (they are the
table view); the graph says how it moved and how big the gaps are. Page size only (E): never on a glance, a card or Tonight.

**First read, in order (PFD):** (1) your white line and your face with your total at its end; (2) the face just above yours (the
gap you're chasing); (3) the leader's line, one step stronger than the field. Casual, in five seconds: "I'm the white line; Jordan's
face is one above mine." Data lover: taps rows to light each person's line against yours.

**Requirements it was built to (PFD R1 to R5):** R1 exactly one mark at full light (yours), the field at a third of it, the leader
the only middle step. R2 labels sit by their line ends, grouped where totals tie, never a legend. R3 at most four things emphasised
at once (yours, the leader, one lit, the field); past 8 people the field becomes a band. R4 the gap is read from two end labels, not
from slopes; the sentence is the accessible name. R5 drawn only from results you've seen, and whole: nothing partial, nothing held.

## Where it sits

- **The week's Pick'em page:** inside Standings, after the heading and the outlook line, before the rows. Above the rows because the
  thumb taps a row below and the lit line appears above it, never under the thumb.
- **A season league (Season league, Best Ball, head to head):** the game page's standings, same place: heading, the graph, the table.
- **Height: 156 px in all:** an 11 px caption (8 px gap under it), a 120 px plot (data drawn in its inner 104 px, 8 px kept top and
  bottom for nudged labels), 16 px of x labels. With rows at 44 px, Standings' first rows still start in the first 390 x 844 view
  mid-week (to confirm on the render: the head of the page decides it).
- **Folded:** no graph until the **2nd final** you've seen (Pick'em) or the **2nd week** (a season): one step is not a trend. A week
  of one game never has one. No toggle, no placeholder: it simply isn't there yet.

## The marks (358 px of content)

- **Width:** the plot 298 px plus a 56 px end-label gutter (Pick'em, totals to 2 digits); 290 px plus 64 px for points (4 digits).
  16 games: about 20 px a step; 18 weeks: about 17 px.
- **Lines:** straight segments between points (not steps: a step's plateau hides ties more, a slope shows each +1). No point dots
  except the end. Joins round.
- **Yours:** white #ffffff, 2.5 px, over a 5 px casing in the ground colour (so crossings read as yours on top), drawn last; a 5 px
  white dot at the end.
- **The field:** 2 px, a **solid** colour, the muted text mixed 32% into the ground (`color-mix(in oklab, var(--muted-foreground) 32%,
  var(--background))`, about #393e49). Solid, not an opacity: tied lines overlapping at 30% stack brighter and read as a leader.
- **The leader:** 2 px, Control Edge #6b778f (solid). Tied leaders all get it; if you lead, yours is the leader and no second line
  steps up. A watcher (casey) has no white line: the leader is the strongest mark.
- **Lit:** the person's own people colour (Orchid, Ember, Lake, Rose, Sage, Bone; `look.colour`), 2 px over a 4 px ground casing,
  drawn just under yours. While lit, the leader drops to the field and the field to a 20% mix (about #2a2f3a).
- **End labels:** a 20 px face (couch face: 3 px corners) then the total, 4 px apart. Yours: the face ringed in white (1.5 px, offset
  1), the total `type-num` 17 px white. Others: `type-num` 15 px in the muted text token; lit: the face ringed in their colour, the
  total in the foreground token. Text is never in a series colour.
- **Ties at the end:** one label a total: faces stacked 6 px apart (three at most, yours in front, then "+2" at 11 px), one number.
- **Nudging:** label groups sorted by value, each centred on its line's end, pushed apart to a 22 px pitch, kept inside the plot plus
  its 8 px margins. A label moved more than 3 px gets a 1 px leader from the line end in the line's colour. Groups that still don't
  fit drop in this order of keeping: yours, the leader, the lit, then by closeness to your total; a dropped one keeps its 4 px end dot.
- **Y axis, one, recessive:** two 1 px gridlines in Night Line #212839, at 0 and the top; their numbers 11 px muted, inside the plot at
  the left, sitting on the line. Top: Pick'em, the finals seen (so the top line is "every pick right"); points, the leader's total
  rounded up to a round step; wins, the weeks seen. No axis title: the caption above names the measure.
- **X labels, 11 px muted caps:** Pick'em over 2+ days: the day at the first final of each day ("THU", "SUN", "MON") with a 4 px tick;
  one day: "1" and the last final's number. A season: "WK 1", every 4th week, and the last week shown (one within 28 px of the last
  is skipped). Never team abbreviations: the x is the order games finished, and a team names a game, not a moment.
- **Motion:** on first draw the lines draw left to right in 400 ms (ease-out), yours 120 ms after, labels fade in at the end; a new
  final while open extends each line one segment in 250 ms and labels slide to their new places. Lighting cross-fades in 150 ms.
  Reduced motion: none, the graph is just there.

## Tap and undo

- Each standings row becomes a button (44 px tall, `aria-pressed`, named "Show Riley's line"). A tap lights that person's line, end
  label and row: the row gets a 3 px bar in their colour at its left edge and its points bar in their colour (never white, never
  yellow, never the chosen lift, which is yours).
- **Undo:** tap the lit row again, tap your own row, or tap the plot's empty space. One lit at a time: another row moves it. Tapping
  an end label does what its row does. Nothing is kept: leaving the page clears it.
- Where a season's standings row already opens the person, the lit row shows a 32 px "Open" small action at its end for that.

## States

- **None final yet / one final:** no graph (folded, above). **Before the start:** no Standings at all (today's rule).
- **Held (any result in it hidden):** no graph. Standings shows "Who's in" faces with "7 picked" each (l6-glance-spec). After Show,
  once nothing is held, the graph draws in whole with its first-draw motion. A season whose latest week holds anything: the same.
- **All tied the whole way** (everyone made the same picks): yours alone, one label with the stacked faces; caption adds "· everyone
  level". Tied only at the end: drawn as normal, one shared label.
- **8 or fewer people:** every line. **9 or more:** the field as a band (each step's lowest to highest of everyone else, filled with
  the muted text at 10%, no edge); lines only for yours, the leader (two at most; three or more tied leaders: the band's top edge in
  Control Edge) and the lit; end labels only for those. The rows' "top 5 and you" already cut there.
- **Alone (one player):** Pick'em, no graph (the slate's ticks are the same story); a season, yours alone, "Your points, week by week".
- **A watcher:** no white line, leader strongest, rows light as for a player.

## Head to head

Plots **running wins** (a tie is half), because wins decide its standings; the rows keep the record and the points tie-break.
Rejected: points (they don't decide the place, the user's 2026-12-11 rule: the graph shows what decides the winner); a rank-by-week
chart (hides the gaps, ties make its order arbitrary, places jump); games over .500 (a word a casual player doesn't use).

## Words

- **Caption (doubles as the y label), 11 px caps muted:** "RIGHT PICKS, GAME BY GAME" · "POINTS, WEEK BY WEEK" · "WINS, WEEK BY WEEK".
  No title: Standings is the section's.
- **Accessible name** (`role="img"` on the plot): "Right picks after each of 6 finals. You're 2nd with 4, 1 behind Jordan." Leading:
  "You lead with 5, 1 ahead of Riley." Tied: "You're tied 2nd with Riley on 4, 1 behind Jordan." Watcher: "Jordan leads with 5, 1
  ahead of Alex." Level: "Everyone's level on 3." Season: "Points after each of 9 weeks. You're 3rd with 1,104, 62 behind Sam."
  Lit adds: "Showing Riley's line: 4." The rows are the table.

## Decisions

- **Your line white, the field faded, faces at the ends.** Rejected: a colour a person at rest (the 2026-11-27 chart of the night
  read as spaghetti at 14); a legend (a lookup the faces make needless).
- **Above the rows, inside Standings.** Rejected: below them (the lit line falls under the thumb or off screen); its own tab (the
  comparison needs the rows and the lines together).
- **A solid mixed grey for the field, not an opacity.** Rejected: 30% opacity (overlapping ties brighten into a false leader).
- **Band from 9 people.** Rejected: every line at any size (spaghetti); a rank chart for big leagues (loses the gaps).
- **Starts at the 2nd final or week; nothing while anything is held.** Rejected: a one-segment graph; a graph of the seen games only
  (it rewrites itself on Show, the glance spec's rejected "place from the seen games").
- **Pick'em's top line is every pick right.** Rejected: the leader's total as the top (the leader would always touch the ceiling).
- **Yours white here, where the show side's `YourSeason` draws yours in your people colour 3 px and the field in Control Edge at 45%.**
  The Yours Is White Rule decides it for sports; bringing `YourSeason` into line is for the main session to raise.
