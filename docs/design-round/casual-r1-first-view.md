# Round 1, a sport is a show: first-view requirements

A Perception-First Design derivation (Mode 2) on [casual-r1-spec.md](casual-r1-spec.md), at 390 × 844.

## The problem

A casual fan opens the NFL's page between other things (the Drive-By), or after two weeks away (the Fan Who Forgets). They want
to know two things: is anything on for my team or my friends' teams, and is there something I should call. Today's page makes
them parse five tabs, three kinds of card (Your move, This week's rivalry, Also this week) and a standings table on another tab
before they can answer either, and nothing on it can be called in one tap.

## The layers, bottom-up

### L0, cognitive load
- **Constraint:** working memory holds three to five chunks, and visual noise spends it even when it's ignored.
- **Violation:** each kind of card is a new chunk to learn (a plate, a rivalry card with its own footer links, a pick-a-side
  card with "Add a margin"). Five tabs add five more labels before any content.
- **R1. The first view holds at most three kinds of thing:** the move (if one is due), game cards (one shape for every game,
  whoever's team), and the page's own header. Section labels are quiet type, never boxes. No footer links inside cards.
- **Citations:** Cowan (2001) for the 3-5 chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

### L1, first impression
- **Constraint:** the page is judged in about 50 ms, before reading. That judgment decides whether the rest is read.
- **Violation:** today's first view opens on a yellow plate and two dark boxes of equal weight. Nothing says "football, now".
- **R2. One dominant element in the first 50 ms, chosen by the situation:** a live game's score on game day, the move due
  midweek, your team's next game otherwise. It's the largest type on the screen and carries the team's colour; everything else
  steps down at least one size.
- **Citations:** Lindgaard et al. (2006) for the 50 ms judgment; Leder et al. (2004) for perception before classification.

### L2, processing fluency
- **Constraint:** what's easy to process feels true and trusted, and inconsistency erodes it.
- **Violation:** the same game appears in three forms (the rivalry card, the scores row, the team page's sheet), and calls are
  spelled four ways (No call, No call yet, Pick a side, Back or Fade).
- **R3. A game looks the same everywhere** (This week, Schedule, sheets, the calendar's day), and a call is one word in one place:
  the side's pill. The team's mark, record and time sit in the same positions on every card. Two type families, one accent
  (yellow, the chyron) for "your move" only.
- **Citations:** Reber & Schwarz (1999) for fluency read as truth; Spence (2011) for cross-element coherence.

### L3, perception bias
- **Constraint:** people act on autopilot and predict what's next; a matched prediction passes, a violated one grabs attention.
- **Violation:** a casual fan predicts a sports app to look like one (a team, a score, a time). A "rivalry" box with margins
  and "Other games on it" breaks the prediction, so it draws attention without being understood.
- **R4. The card matches the fan's prediction of a sports app** (two rows, the scoreboard order: away above home, the score at the
  right edge, the time on top), and the only surprise is the one that matters: the friends' faces and the pills. Calendars run
  Sunday to Saturday, as MLB.com's do. A series is drawn as a series, since a fan names it that way ("the Orioles series").
- **Citations:** Clark (2013) for prediction match and violation; Seckler et al. (2015) for trust from visual coherence.

### L4, decision architecture
- **Constraint:** the easiest path becomes the choice; decisions from description underweight what they can't feel.
- **Violation:** today a call takes a tap into a sheet, a choice of game kind and a Start. Short games aren't easier than long
  ones; they're simply listed.
- **R5. A call is one tap on the side you think wins, where you see the game**, with its result (your side filled, the couch's
  split) shown at once and undone with a second tap until kickoff. Start a game lists lengths shortest first with real dates and
  counts, and its first row is preselected; the longest type is reachable in the same number of taps, never pushed or
  discouraged.
- **Citations:** Hertwig & Erev (2009) for showing outcomes over describing them; Trope & Liberman (2010) for concrete words for
  a near-term act ("Steelers", not "Make a prediction").

## R1-R5, together

| # | Requirement |
| --- | --- |
| R1 | At most three kinds of thing in the first view; section labels as quiet type; no links inside cards. |
| R2 | One dominant element, chosen by the situation; the largest type, in the team's colour. |
| R3 | One game card everywhere; a call is only ever the side's pill; one accent for your move. |
| R4 | The scoreboard's order and a sports app's look; friends' faces and pills as the only surprise; Sun-Sat; a series drawn. |
| R5 | A call in one tap on the card, shown at once, undone in one; lengths shortest first with real dates; nothing discouraged. |

## The solution that meets all five

**This week's first view, per situation** (in the order the eye takes; the fold at 844 minus the tab bar is about 760 px):

| Situation | The eye's order | Must be in the first view | Must not be |
| --- | --- | --- | --- |
| **Game day** (Steelers live) | 1. the live card: PIT 17 DEN 10, Q3 6:41, the down; 2. your call on it (✓ so far) and the couch's split; 3. "Your games here" in one line; 4. the top of the couch's cards | the live score at the largest size, the clock, your call | the team list; Suggested (it waits until no game is live) |
| **Midweek** (a call due) | 1. Your move as the card itself (Eagles at Cowboys, two pills); 2. your teams' next card; 3. Suggested's one line | two pills you can tap without scrolling | a second plate or a sheet in between |
| **Scores hidden** | 1. the live card with "Started 3:00 PM" and the eye; 2. your call (calls aren't results) | no score anywhere, the eye as the only way to a score | records in the team list (one Show records, below the fold) |
| **Solo** | 1. your team's next card; 2. your games | the pills (your own calls) | nameplates, Suggested, the couch's section |
| **Nobody following** | 1. "Pick your team" with the first division's rows each with Follow | a way to follow in one tap | empty cards, an empty "Your teams" heading |

**Five-second test:** a viewer can say "the Steelers are up 17-10 and I called them" (game day), "I need to call Eagles at
Cowboys" (midweek), or "I haven't picked a team" (nobody following). If they name a third thing, the view is busy.

**The MLB team schedule's first view:** the team's head (mark, record) in one line, the month's name with its pager, and the
whole calendar (6 weeks × 7 days at about 50 px a row: 300 px). The series is the dominant element (R2): its band is the only
coloured shape spanning days; single games are marks. The list starts below the fold. Must not: filters open by default (a
chip row only), tickets, or text in the cells beyond the mark and the time.

**Start a game's lengths:** the first view is the ladder only (title, the lengths with dates and counts, the first preselected,
Next). Pool and type are filled and shown as one summary line ("Both teams · Pick'em · Change"), never as two more lists on the
same screen (R1).

## The motion variant: added requirements

The same R1-R5 hold. Motion is a sixth channel the eye reads before words, so it obeys the same ceiling.

- **M1 (L0). One moving thing per view at rest.** Motion is the strongest pre-attentive cue: two moving things split attention
  and cost a chunk each. At rest only the dominant element moves (the live game's pulse, or the series band's shimmer); entry
  animations finish within 600 ms and then stop. Citation: Hassin et al. (2009) for unattended processing costs.
- **M2 (L1). Motion carries data, never decoration.** The 50 ms judgment reads motion as meaning: a line that draws should be a
  real chance over time, a bar that fills should be a real split, a number that ticks should be a real score. Ambient motion
  (a drifting field) is allowed only behind the header, under 10% contrast. Citation: Lindgaard et al. (2006); Leder et al.
  (2004).
- **M3 (L2). One easing family and one duration scale**, so motion feels like one system (an ease-out-quint-like curve, 180 /
  320 / 600 ms). Nothing bounces or wobbles. Citation: Reber & Schwarz (1999) for fluency.
- **M4 (L3). The motion matches the sport's prediction:** a score changes like a scoreboard (a flip or a tick), a live dot
  pulses like a broadcast's. Avoid uncanny timing (linear, robotic loops). Citation: Mori (1970) for uncanny response; Clark (2013).
- **M5 (L4). A tap's result animates from where you tapped** (the pill fills and the split grows out of it), so the call's
  outcome is felt, not read. Reduced motion shows the end state at once with no loss of meaning. Citation: Hertwig & Erev (2009).

## Proposals tested

| Proposal | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| Today's page | ✗ five tabs, three card kinds | ✗ plate and two boxes equal | ✗ a game in three forms | ✗ rivalry box | ✗ a call is a sheet away | |
| The spec's page | ✓ | ✓ if the live card leads | ✓ one card | ✓ | ✓ one-tap pills | Holds only if Suggested stays a line, not a card. |
| MLB.com's phone list alone | ✓ | ✗ no series shape | ✓ | ✓ | ✗ no series start | The calendar earns its place by drawing the series. |
| Kalshi's card as-is | ✓ | ✓ | ✓ | ✗ % in the pill reads as odds/money | ✓ | Pills carry names; the chance lives in the underline. |

## The gap

No proposal yet satisfies R2 and R5 together on **game day**: the live score wants to dominate, and the calls want a tap.
Once kickoff passes, the pills become a read-out (your call and the split), so the live card's dominant element is the score,
and the call is its caption. The design needs both states of the card in the same frame, and its live sheet's chance line (a
Small add) is where the motion variant's one moving thing belongs.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
