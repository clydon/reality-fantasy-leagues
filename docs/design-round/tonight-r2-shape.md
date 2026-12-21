# Tonight, round 2: the look of four directions (Impeccable shape)

## Job and audience
A show's Tonight on a phone in a dark room, glanced at before or after an episode. Mode: Read (understand the night), with one
Operate moment (the due strip). The intent is tonight-r2-intent.md; the first view's five requirements are tonight-r2-pfd.md.

## The world
Prime Time as committed (DESIGN.md): Night ground, the show's art and the cast's photos as the brightest things on screen, Archivo
in three voices, yellow only for the one move, white only for yours, red only for leaving, forward-leaning cuts, no white blocks.
The world is settled, so no concept roll: the four directions are pinned by the round and differ in composition only. DESIGN.md's
kicker role stands where it names whose (the committed world wins over the skill's general ban on eyebrows).

## The four compositions

| | First viewport (390 × 844, mid-season) | Signature | Motion |
| --- | --- | --- | --- |
| **A Broadcast** | The show's art full bleed (about 300 px) under its wash; on its foot a lower third: a white tag "WATCHED EP 8" tucked into a plate whose headline is "EP 9 · WED 8 PM" and its small line "in 2 days · Watch along". The strip under it. The couch as a ticker row of faces, each with the episode they're on. Then the PREVIOUSLY tag starting the recap pager. | The lower third: the show's own broadcast graphic says where you are. | The lower third's tag slides in from its left edge once (260 ms). |
| **B Cover story** | A masthead line (the show, "Ep 9 Wed 8 PM", Watch along) over a cover: the leavers' photos side by side edge to edge, the headline set huge across their foot ("KRISTIN AND KILBY WERE VOTED OUT TOGETHER"), "Episode 8 · Wednesday" as its dateline. The lede (the write-up, whole) begins under it. | The cover: an episode told like a magazine story, its leavers as the cover photo. | Back issues slide sideways under the finger; nothing on load. |
| **C The board** | A compact header strip on the art (show, "Ep 8 watched · Ep 9 Wed"). The couch on one episode track 1 to 13, faces stacked on their marks. Then the last episode's box score: three tiles (who left, immunity, idols played) with faces, then the write-up in the pager. | The track and the box score: the night as numbers and faces in one grid. | Tiles count in once (opacity), never on revisit. |
| **D The season line** | The show's name and the rail: the season as 13 episode stops in a row, each with its leavers' faces, the couch's faces above their stops, the next airing marked; your stop chosen. Under it the chosen episode's recap card. | The rail is the pager: picking an episode on the season's line picks its recap. | The rail scrolls to your stop on load (no animation on first paint; it starts there). |

## States and ranges
- Leavers per episode: none (Below Deck, S51 Ep 12), one, two (Ep 5, 8, 10), five (the finale: four leave and one wins).
- Write-ups 250 to 420 characters; headlines 20 to 45 characters, two lines at most at the display sizes.
- Couch: 1 to 8 people; behind, caught up, on another season. The watcher's games line names what the couch plays.
- Before the premiere: no recap at all; the cast (21) is the content. After the finale: the winner is the hero.
- Results waiting or to reveal: the strip's Reveal or Get the results stands where the recap's newest card would be.

## Interaction
- The recap pager: scroll-snap cards at 334 px with the next card's edge (40 px) showing its episode tag; a count "Ep 8 of 8
  watched"; it starts on the newest and goes back; it ends at Ep 1, never shows an episode past the mark.
- Every face opens its person's sheet; the recap card's "Full recap" opens the episode page; Discuss opens Chat.
- The games line: one 56 px row, outcome first, chevron, opens Games.

## Constraints
- Built from the real components where they exist (the strip, the faces, the tab bar, GIF strip), in a dev-only route that no
  production screen links to: `src/app/(new)/(in)/show/[seasonId]/tonight-round/` and `src/new/dev/tonight-round/`.
- Phone first at 390; 44 px targets; text over art at 7:1; reduced motion shows each end state.

## Anti-goals
- A game's card, standing or lineup anywhere on Tonight.
- A dashboard of equal tiles; a decorative graph with no reading; show-specific motifs (torches, tiki).
- A second yellow; a white slab for "chosen"; a sentence in caps.
