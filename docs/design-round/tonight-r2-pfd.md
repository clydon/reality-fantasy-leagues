# Tonight, round 2: the first view (Perception-First Design, Mode 2)

## The problem

A person opens a show's Tonight to learn where they are in the season and what's next, and to relive the episode they just
watched. Today the first phone view spends itself on the show's art, the couch's progress control and the up-next card; the
episode they watched starts two screens down, under five game cards that each carry a place, faces and points. The page is read
as "my games", not "my show tonight".

## The layers

### L0, cognitive load
- **Constraint.** Working memory holds about 3 to 5 chunks; visual noise costs bandwidth even unattended.
- **Violation.** Today's first view at mid-season holds 7 chunks (show name and art, the couch's track, the up-next card, Watch
  along, the strip, Watch it together, the bingo card), and the page below adds 5 game cards of 3 faces and a total each.
- **R1.** The first view at 390 × 844 carries at most four chunks, in this order: (1) where I am and what's next, (2) what's due
  (only when something is), (3) the couch in one row, (4) the last episode's lead: its headline and who left. No game card,
  standing or lineup appears on Tonight; the games are one line, below the season.
- **Citations:** Cowan (2001) for the 3 to 5 chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

### L1, first impression
- **Constraint.** Appeal and meaning form in about 50 ms; the hero is the thesis.
- **Violation.** The hero today is the show's poster with a small "Through Ep 8"; the thesis (this is the night of Ep 8 and the
  wait for Ep 9) is not the largest thing.
- **R2.** The largest type in the first view states the episode state in the show's words: "Ep 9 · Wed 8 PM" with "Watched
  through Ep 8" beside it, or the stage's own thesis: "Premiere · Wed 8 PM" before the season, "Sharonda won" after the finale.
  The picture behind it is the show's own (its art, its cast's faces, the winner's face), never a generic surface.
- **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classification following perception.

### L2, processing fluency
- **Constraint.** What is easy to process feels true and trustworthy; inconsistency erodes it.
- **Violation.** Today one screen mixes display italic caps, sans bold and tracked small caps for parallel labels; a recap that
  names nobody who left is hidden (the write-up's guard), so Below Deck's Tonight shows "Nobody left in Ep 9" and no recap.
- **R3.** Every recap card has one grammar on every show and every episode: episode tag, headline, who left (a row of faces, or
  nothing when nobody did), the write-up, the moments. One type voice per role (DESIGN.md), one yellow per screen, full names
  never cut, no white blocks. The swipe is visible before it's tried: the next card peeks at least 24 px with its episode tag
  showing, and a pager says which of how many.
- **Citations:** Reber & Schwarz (1999) for fluency read as truth; Spence (2011) for cross-modal coherence.

### L3, perception bias
- **Constraint.** People act on prediction and autopilot; a match passes, a violation pulls attention.
- **Violation.** Streaming services teach "continue: next episode" at the top and "previously on" beside it; Tonight puts games
  between the two. Readers say they want stats and, in behaviour, read the headline and the faces.
- **R4.** The order matches the streaming habit: the next episode at the top, the last episode ("previously") directly under it,
  stats below the recap one tap from more. The recap pager moves back in time in one labelled direction and stops at my mark:
  nothing past it exists on the page.
- **Citations:** Clark (2013) for predictive processing; Nisbett & Wilson (1977) for stated versus actual behaviour.

### L4, decision architecture
- **Constraint.** The environment should make the right next step the easy one, without pressure.
- **Violation.** Today's first view offers Watch along, the strip, Watch it together, the bingo card and the progress control's
  door at once; lower down, every game card is a door.
- **R5.** One primary action per state, the screen's one yellow: the due move when one is due; otherwise Watch along before an
  airing, the reveal after one, nothing loud after the finale (the winner is the news). The games line states an outcome ("1st in
  3 of your 5 games"), not an ask, and opens Games. The sweat's depth is one tap: a moment opens the person, a stat opens All
  stats, the recap opens the episode.
- **Citations:** Thaler & Sunstein (2008) for choice architecture; Hertwig & Erev (2009) for showing over describing.

## R1 to R5

| | Requirement |
| --- | --- |
| R1 | Four chunks in the first view at most, in order; no game card on Tonight. |
| R2 | The episode state, or the stage's thesis, is the largest type, on the show's own picture. |
| R3 | One recap grammar for every show and episode; a visible, labelled swipe; one voice, one yellow, whole names. |
| R4 | Next episode first, last episode under it, stats after; the pager goes back in one labelled direction and stops at my mark. |
| R5 | One primary action by state; the games line is an outcome that opens Games; depth one tap down. |

## What satisfies all five

A page in three bands. The top band is the night: the episode state at hero size on the show's art, the strip under it when
something is due, the couch as one row of faces on their marks. The second band is the last episode, newest first, as a
swipeable card with its episode tag, headline, faces of who left and the write-up's first lines, the previous card peeking. The
third band is the season (who's left, stats) and the games line. Every direction draws those bands; they differ in what the
top band is made of and how the second band moves.

## The directions against R1 to R5

| | R1 | R2 | R3 | R4 | R5 | Risk to watch |
| --- | --- | --- | --- | --- | --- | --- |
| Today | fails: 7 chunks, game cards | fails: thesis small | fails: Below Deck loses its recap | fails: games between next and last | fails: 5 doors | |
| A Broadcast | holds if the segment tags are quiet | holds: the lower third is the thesis | holds | holds | holds | the tags add a chunk each; one tag style only |
| B Cover story | at risk: headline, lede and quotes compete | holds when the masthead line is large | holds | at risk: the cover is the past, the next episode is small | holds | keep "next" in the masthead at hero size |
| C Board | at risk: tiles multiply | at risk: the board is the hero, not the state | holds | holds | holds | cap the first view at three tiles |
| D Season line | holds: the rail is chunks 1 and 3 at once | holds | holds | best: the rail is the pager | holds | the rail must read without a legend |

## The gap

No direction meets R2 and R4 together unless the next episode and the last episode share the top of the page: the stage's thesis
says what's next, and the last episode's headline is the first thing under it, inside the first view. The cover and the board
both put the past first and must earn R4 by keeping the next airing in the masthead at hero size.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
