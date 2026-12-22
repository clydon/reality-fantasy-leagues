# The hub, round 3: closed (2026-12-22)

Pass A drew four stagings of one order (Premiere, Lit, Line-up, and Feature: Premiere's poster over Lit's room). The user picked pass B's
Channels, with Lit's light going into it ("I did like Lit too but channels seems more complete"). No further frames, critique or story here.

## What carries into Channels
- **The seasons' own art.** The database already keeps each season's poster (`show_seasons.art_url`) and each show's backdrop and title
  (`shows.backdrop_url`, `shows.logo_url`). Backdrops never carry a title, so they stand wherever the name is typed.
- **The light:** the lead's own picture, blurred, saturated and brightened behind it (`lit.tsx` RoomLight). Shade the top bar over it, or a
  bright poster drowns the bar. A team's colours need no boost, or green goes neon.
- **A game with no poster** (`teams.tsx`): both fields cut on the lean, lit from above, each wearing its mark as cloth; ESPN's dark-ground
  marks (`500-dark`), since the Jets' own is green on green; two navies, and the home side wears its second.
- **A season with no poster:** its name at size on a colour of its own.
- **Order:** a move due comes before an episode that's out, and a team's game two weeks off never sits near the top.
- **Three faces at a stop,** you and whoever moved always among them, then "+2"; two near numbers lean apart.

## Left open here, for whoever takes a part
- Feature's light meets the lead's foot in a visible line. Line-up says a show's name twice when its poster's title sits mid-picture.
- "14 times" runs off the number's card at two digits.
