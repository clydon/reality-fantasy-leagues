# The hub, round 3, pass B: three stagings of one order (2026-12-22, Impeccable alone)

The user, after round 2: "the hub still should be show-first/me-first … heavily use modern beautiful design, purposeful animation … It
should also feel alive." One order for all three (what's up for me, the shows, the page's life, a number and the rest), three ways of
staging it. First views of all three went to the user early; **they picked Channels the same morning**, and the work moved to
[hub-channels.md](hub-channels.md). This page is the record of the round itself.

| Direction | What it was | What became of it |
|---|---|---|
| **Big Screen** | The shows' own pictures edge to edge, one after another, each name standing behind the person in its picture; everyone's face on the season under each show | Stopped. Its name behind the person is in Channels |
| **Channels** | One show fills the phone; a row of posters changes it; everything I follow in one look without a scroll | **Picked** |
| **Full Colour** | Each show a field of its own colour with its poster on it; the headline is the thing to do; episodes as big numbers that faces step along | Stopped. The clearest about the task, the least like the rest of the app. Its stepping face is in Channels |

The code of the other two is in the branch's history (`c9ef08585`, `src/new/dev/hub-stage/screen.tsx` and `colour.tsx`).

**What the round found out, for whoever draws a screen here next:**
- A person cut out of a show's own backdrop, with the name between them and the picture, does more for "expensive" than any new graphic.
  It's one offline job a show (rembg's BiRefNet, `scripts/dev-test/hub-j-cutouts.py`), and it needs a rule for when it hides the name.
- News said on the show it's about beats a section of news.
- The same day's real schedule and real scores (ESPN's play log put back to a minute, `hub-j-sports.js`) made the sports states easy to
  judge, and found the day with exactly six other games on.
- Films taken at the page's own speed on a busy PC stutter. `hub-j-shots.js film` runs the page's clock four times slower, takes whole
  pictures at two pixels a point, and puts them back on their own time.
