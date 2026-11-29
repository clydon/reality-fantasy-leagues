# Tonight, mock E (marked chapters): structure

## Anti-Pattern Verdict
Clean. Play it and Join are offers with no pressure or countdowns. The couch's games show only results up to the episode you've seen, so nothing spoils.

## Priority Issues

### Minor
**The season mark doesn't match anything on the timeline.** The dashed "1–5" square heads Stats, but the timeline has no dashed square; what it has is the solid run from 1 to the episode you've seen. So the page's claim, that every mark matches the timeline, breaks on the third mark, and a dashed square reads as empty or not yet. Heuristic: consistency and standards. Change: head Stats with a short solid bar, the timeline's own run, labelled 1–5.

**The marks look tappable but go nowhere.** The squares in the header and on each chapter look like controls. Tapping the filled 5 or the outlined 6 on the timeline does nothing. Heuristic: user control and freedom. Change: tapping a mark on the timeline scrolls to that chapter, and tapping a chapter's heading opens that episode's page, so the marks become the page's own way around.

**The same game appears twice for someone who watches while the couch plays.** The Survival pool is a Join row in the top part and a results row in the darker chapter. That's right under the rule (doing goes on top, looking back goes below), but nothing says it's the same game. Heuristic: recognition rather than recall. Change: the same colour dot and name in both places, as now, and the results row ends "· join from Ep 5" in muted text when you can still join.

**A red 4 on the timeline competes with an outlined 2 when you're behind.** For someone three behind, the timeline shows a filled 1, an outlined 2 and a red 4 (it's on now). The card's square is the 2, but the red is the loudest thing on the timeline. Heuristic: aesthetic and minimalist design. Change: keep the red 4 as a small dot under its number, not a ring, and keep the outlined square only on the episode you'll watch next.

### Cosmetic
**"Watch along at 8:00" when it's five days away.** The button gives no day; the kicker above it does. Heuristic: match between system and real world. Change: "Watch along Wed 8:00".

**For someone in games, the first view only shows the top part.** On air, Before you watch fills the rest of the first view, and the darker chapter starts a screen and a half down. Nothing breaks, since the mark line says "Through Ep 5", but the split is only seen when you scroll. Heuristic: visibility of system status. Change: let the darker chapter's edge show as a strip at the bottom of the first view when there's room, and otherwise rely on the pinned heading.

## Cognitive Walkthrough Results
| Task | Step | Motivation | Visibility | Understanding | Feedback | Finding |
| --- | --- | --- | --- | --- | --- | --- |
| Find what happened last time (in games, on air) | Scroll past Before you watch | Yes | No (below the first view) | Yes | Yes | For someone in games, the first view only shows the top part |
| Go back to the episode you're reading about | Tap the pinned heading | Yes | Yes | Yes | No (nothing happens) | The marks look tappable but go nowhere |

## Positive Findings
- One place to do things, one place to look back, in the same order every night: the job is met for all three people on all three nights.
- "Tonight" appears only when it's really tonight, and "Up next" otherwise, so the word never lies.
- The pinned "You last watched · Episode N" heading answers "which episode is this?" anywhere in the darker chapter.
- Someone who only watches gets a complete page with no empty headings.

## Recommended Actions
- The season mark doesn't match anything on the timeline
- The marks look tappable but go nowhere
- A red 4 on the timeline competes with an outlined 2 when you're behind
- The same game appears twice for someone who watches while the couch plays
- "Watch along at 8:00" when it's five days away
- For someone in games, the first view only shows the top part
