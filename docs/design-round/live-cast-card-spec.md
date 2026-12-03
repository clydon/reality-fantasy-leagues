# The live view's cast card: page spec

The user, 2026-12-02 (Survivor 51 Ep 11, watching live): "It'd also be nice to have a cast face view as a card too. It's helpful
for people who are bad at names; they can just swipe over left (the games first shown, so the second card: cast, game 1, game 2,
and so on). They'd probably want to also tap on a cast member and see stats. There should also be a toggle to show people voted
out. Make sure it's adaptable for all shows, not just shoehorned for Survivor."

## The job

**"Who's that?" while it's on.** Someone hears a name (the host, a confessional, the couch, a result in the feed) and wants the
face, or sees a face and wants the name, in one glance and without leaving the episode. Second job: "what has this person done?",
one tap away, then straight back to the episode.

## Who and when

- **The casual watcher** (Joanna, Andrew): doesn't know the names, may not play a game. Glances at the grid, matches a face, goes
  back to the TV. Must work with **no games at all** (a watcher's live view has only this card).
- **The player**: also wants "which of these are mine?" while watching.
- **The sweat**: taps through for the season numbers (the cast sheet already serves them).
- **Phone, held in one hand during the episode, dark room.** Glances of a few seconds.

## Placement

A card in the live view's swipe row, **first in the row but not first shown**: the row opens on game 1, the cast card waits one
swipe to the left. A watcher with no games sees the cast card alone. The dots row says there's something to the left: the
first dot is a small people mark, and tapping any dot goes to its card.

## Content, in rank order

1. **Faces with names under them**, everyone still in, big enough to recognise at arm's length. The name always goes with the
   face (the rule "faces with names").
2. **Grouped by the show's groups** when it has them (tribes, houses, teams, crews), each group headed by its name in its colour,
   in the order the show lists them. No groups: one grid in the season's own order.
3. **Marks on a face, only when they are true** (round 2: no yours mark): tonight's last
   result you've revealed for them ("Immunity", "Reward"), so a name in the feed finds its face.
4. **The count and the toggle** in the card's header: "12 still in", and "Show who's out" when anyone is. On: the people who've
   left join the grid in their group, dimmed, with the episode they left ("Out Ep 7"). Off by default. The choice is remembered on
   this phone.

## Drill-down and return

- **Tap a face** → the cast sheet (the app's one cast drill, game-sheets.tsx DrillSheets, the same as the Cast tab's): who they
  are, their season up to the viewer's mark, by episode. It slides up over the live view; the clock and the episode keep going
  under it. Close or swipe down returns to the card where it was, the swipe position and the toggle unchanged.
- Deeper levels (a stat's board, compare with) are the sheet's own, with its crumb and Back.

## Spoilers

- "Still in" is as the episode began, as the live view's cast already is (score-it.ts). Who's out is only those who left
  before this episode.
- Tonight's exits show only once the viewer has revealed that result in the feed; then the face dims with "Out tonight".
- The cast sheet's numbers stop at the viewer's own mark (useSeasonStats does this already).

## Adapts to any show

- The show's own words for people and groups (ScoreIt.words): "castaways", "houseguests", "queens", "tribes", "houses".
- Groups or none; photos or none (the initial in a tile, as CastFace does); 5 to 30+ people (the grid wraps, the card grows;
  the page scrolls, the row doesn't); a show where nobody leaves (no toggle, no "still in" count, just the cast).
- A sports game's live view isn't this card: athletes have their own components.

## Left out, and why

- **Points per person tonight:** the game cards already carry each game's numbers, and a show-wide number would bring one game's
  scoring onto the show's surface ("a game's scoring lives inside the game").
- **Search or sort controls:** the grid is small enough to scan; a control is a decision during a glance.
- **Bios on the card:** the sheet has them; the card stays a face book.
- **Faces in the game cards opening the sheet:** natural next step, its own small change after this one is approved.

## Round 2 (the user, 2026-12-02, after the first story)

- **No player marks at all** ("don't mark players at all"): the yours mark is gone. The one mark left is what you've revealed
  someone doing tonight; a group's win sits on its heading.
- **Who's out keeps them in their group** ("they appear alongside their faction"), as built.
- **The card doesn't grow**: the faces scroll inside a window of at most 400px, each group's heading pinned as it scrolls, the
  foot fading while there's more. Turning Who's out on holds the window's height (measured: 456px card both ways).
- **A face on a game card opens it here** ("navigate to the cast card with the cast member's sheet opened, animate this"): the row
  slides to the cast card, the card scrolls to the face, the face presses in (a ring), then the sheet opens. Reduced motion: the
  sheet straight away. The lineup comparison's faces and a pool's picks are the taps.
- Story: https://claude.ai/artifact/DfM1N1cEPXcjz93YxMn2by (frames in .ui-atlas/stories/live-cast-card/, from
  `node scripts/dev-test/story-live-view.js <dir> --cast [--plain]`).
