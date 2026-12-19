# Prime Time: colour, show art and logos, held and carried (2026-12-19)

Session 5 of the redesign lane. The user (2026-12-19): "I like Prime Time best, especially when we incorporate colors, show art, team
logos, wherever we can." What the app already holds, what each main screen shows, and where the rest goes. Team logos stay the couch's
own marks (TeamMark: a couch's picture for a team, else the colour badge), never ESPN's or a league's.

## What the app holds
- **A show's art**: `show.artUrl` (the poster) and `backdropUrl` (the landscape), framing on the URL (`#frame=`, art-frame.ts), drawn
  by ShowArt (ui/show-bar.tsx) and a game page's Backdrop (show/game-page-parts.tsx). `shows.art_style` (colour amount) is read only by
  the front door's show roll.
- **A show's colour**: never stored; tune-in.tsx samples it from the art (`useShowColour`, cached per season, a palette colour without
  art). Used by the bumper, Getting it ready and a game page only.
- **Cast**: CastFace's photo and `tribe { name, colour }` (lib/game/game-view.ts). Tribe colour shows on the lineup (Prime Time's edge),
  the reveal's wedges, the dock, the draft and stats.
- **Teams**: `abbreviation` and `color` from the feed; TeamMark/TeamPlate (sports/parts.tsx), teamField/teamWash (sports/team-field.ts),
  the scorebug's TeamSlab. A couch's team pictures: read by useTeamPicture; set only by scripts/couch-team-pictures.js (no route, no UI).
- **People**: colour and picture on Home's user and the couch's members (lib/people.ts colourOf), drawn by Avatar and PersonTile.
- **Games**: GAME_STYLE's colour and line (new/games.ts). A network: text only (`show.network`, a game's `network`), no marks.

## Carried in session 5
The matchup's two team fields on the seam (team-field.ts) and its answers' team edges; Home's scoreboard rows and the league's schedule
cards as team washes, your pick's row lit; the split bars in the teams' lit colours; a game page's show art stronger behind its italic
title (the Night token `--art-opacity` 0.55 for every .show-art); tribe edges on the lineup's photos; a leader's headshot ringed in their
team's colour.

## Left, by screen (each with the piece it belongs to)
| Screen | Leaves out | The change | Size |
|---|---|---|---|
| Show bar (every show tab) | the show's colour | useShowColour on the header: a tag or a 3 px rule in it | small: BACKLOG 548 |
| Tonight, the strip | tribe edges on picks and tiles | the lineup's edge; strip-night.ts face() carries `tribe` | small: 549 |
| A show's Games tab | tribe edges on cast faces | the same edge | small: 549 |
| A game's page | the game's own colour | gameInk on the title card's kicker | small: show pieces |
| Episodes | tribe edges on boots; the show's colour | the edge; the colour on the up-next marker | small: 548, 549 |
| The reveal | the game's colour on its kickers; the show's colour after the opening | gameInk; useShowColour | small: 548 |
| Chat | names in each person's colour | inkOf(the person's colour) | small: show pieces |
| Home's show bands, the guide | the show's colour (the aired ruler, art-less cards); the network | useShowColour; the network needs plumbing | small/plumbing: 548 |
| Start a game | the show's art in its sheet; game colours; team picture keys | a ShowArt strip; a base-to-game map; `team=` keys | small/plumbing: 549 |
| Settings, couch switcher | game colour dots; show art per couch | gameColour; tiny ShowArt by season | small: later |
| A sports league, the matchup's live view | team picture keys on ~13 marks | `team={teamKeyOf(league, id)}` | small: 549, piece 2 |
| A team's page | its own mark and colour field | TeamMark in the header, a teamField wash | small: 549, piece 2 |

The biggest gap is a show's own colour (BACKLOG 548); the biggest plumbing, a way to set the couch's team pictures (549).
