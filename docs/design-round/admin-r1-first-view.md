# Admin, Round 1: what's noticed first (Perception-First Design, Mode 2)

> **Status (2026-11-22): Round 1, step 2.** Derived from [admin-r1-spec.md](admin-r1-spec.md) (Intent's structure, which owns
> what's on each page) at 390 × 844. It replaces Round 0's R1–R5 ([desk-r0-first-view.md](desk-r0-first-view.md)), which were
> written for a wide screen. Where it disagrees with the spec, it says so as advice (§6).

## 1. The problem

The owner opens admin on a phone, often on an episode night and sometimes before watching, to learn one thing: does anything need
me? Most nights the true answer is no, and admin should say so in a way they believe and let them go. When something does need
them, they should see which thing, act on it in a tap or two, and get back to the couch. Today the answer hides in a sheet behind
their picture; the list it leads to is fifteen kinds of row, about 100 px each, in a fixed order; a quiet list can also mean the bot
is down; deciding a split takes two pages in two vocabularies and may show a name they haven't watched; and an admin page, the
maker's Manage this game and the player app look the same at a glance, so nothing tells them which hat they're wearing.

## 2. The layers, bottom-up

### Foundation (L0): cognitive load on a phone

- **Constraint.** Working memory holds about three to five chunks (Cowan, 2010). Choice time rises with the number of options
  (Hick, 1952). Clutter that isn't attended to still spends capacity (Hassin et al., 2009). A phone's first view holds about 700 px
  of content under the header: eight to ten rows.
- **Violation.** Today's Inbox spends its first view on rows that each need classifying ("mine? urgent?"), four counts in old words
  and three tabs. Research opens on six large Run now buttons above the run log; a season's first view holds only its next episode;
  the library is four screens tall with the rulebooks in use in the fourth.
- **R1.** Every admin first view **must** hold at most three groups, each already classified. Needs-you rows **must** stop at five
  before a fold, each one line of what, one line of why now and one action, about 64 px tall. Nothing in a first view may need
  decoding: no count without an action, no engine word. On a section or item page, what the owner came for (the list, the decision,
  the status) **must** start inside the first view, above any setting.
- **Citations:** Cowan (2010) for the three-to-five-chunk ceiling; Hick (1952) for choice time rising with options.

### Layer 1: first impression

- **Constraint.** The first glance judges in about 50 ms, on layout and contrast before words (Lindgaard et al., 2006). Perception
  classifies ("what kind of place is this?") before it evaluates (Leder et al., 2004).
- **Violation.** Admin, the player app and Manage this game share one look, so a glance can't tell them apart, and a screenshot of
  admin's game page could pass for the maker's sheet. Inside admin, an urgent split, a routine sign-up and a quiet list share one
  weight; a bot that has stopped looks like a calm night.
- **R2.** Every admin surface, and every bar admin lays over the app, **must** classify as admin before a word is read: one mark,
  in the same place (the top edge of the header or bar), never on a player's or maker's surface. The state **must** read before the
  words, top left of the content: a calm heading for nothing, the one yellow on the one thing to act on, an alarm that looks like
  neither for the bot down. No second accent competes with the state.
- **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classification before evaluation.

### Layer 2: processing fluency

- **Constraint.** What's easy to process feels true and is trusted (Reber & Schwarz, 1999); inconsistency erodes that signal
  (Alter & Oppenheimer, 2009).
- **Violation.** One action has four names (Run now, Ask our bot, Ask it now, Write trivia now); one decision has two vocabularies
  (Accept against "It happened"); one place has four names (Site admin, Admin, Inbox, Needs you); ten ways to save. The audit's
  rename "Manage season" would put the maker's verb on an admin page, so the one word that marks the boundary would mean two things.
- **R3.** One name per thing, everywhere in admin, and no word shared with the maker's tools for a different thing ("Manage" stays
  the maker's; "Admin" never appears in the maker's tools). One way to save per kind of change, looking the same wherever it
  appears. The visual system **must** be the player app's own (Archivo's condensed caps, the plates, the one yellow, the night
  ground), with admin's mark the only addition: the app's look is the trust the owner already holds.
- **Citations:** Reber & Schwarz (1999) for fluency felt as truth; Alter & Oppenheimer (2009) for inconsistency eroding trust.

### Layer 3: perception bias

- **Constraint.** People act on prediction and notice only what breaks it (Clark, 2013). Trust is an output of what's seen, not of
  what's argued (Seckler et al., 2015). An honest claim about a mechanism the reader can't see is specific, checkable and committed
  to (PFD learning l023, the falsifiability triad).
- **Violation.** A quiet admin predicts "all is well" and can be lying (the bot down, the hourly job stopped). Preview as a player
  hides every admin door with no bar, so the owner predicts they're in their own account when they aren't. A name in a to-do row
  spoils an episode before they've chosen to see it, a prediction error that can't be undone.
- **R4.** "Nothing needs you" **must** carry proof that is specific (a time and a count), checkable (a tap opens the runs) and
  committed (the next run's time). Anything that would make it false (the bot down, a job late) **must** replace it as the first
  thing on the screen, never sit under it. Any state that changes who the owner is (previewing, signed in as someone, admin inside a
  maker's tool) **must** be on every screen while it lasts, with its way out. No name, outcome or place from an episode the owner
  hasn't watched **may** appear anywhere in admin, pushes included, without one deliberate tap.
- **Citations:** Clark (2013) for attention firing on prediction error; Seckler et al. (2015) for trust as a perceptual output.

### Layer 4: decision architecture

- **Constraint.** The environment shapes the choice (Thaler & Sunstein, 2008). People underweight what they're only told and weigh
  what they're shown (Hertwig & Erev, 2009). Near actions want concrete words (Trope & Liberman, 2010). Undoing should take no more
  than doing (PFD learning l022, the symmetry threshold).
- **Violation.** A split takes seven taps over two pages. Settle again reaches every season with nothing shown first. Archive hides
  inside Delete; a season's Delete sits on five pages. Today's grey box made one answer's button the filled one, which would steer a
  factual decision.
- **R5.** Every needs-you row **must** open straight to its decision with the evidence beside it. A choice between two answers
  **must** be symmetric: the same size and weight side by side, neither preselected, neither yellow, with "neither, ask the bot again"
  as a quieter third. An action that reaches games **must** show what it would move, in numbers, before its hold; name its reach in
  its own label ("Hold to settle ZT Survivor 51 again"); say whether it can be undone; appear once, below the fold. Undo and every
  bar's exit **must** take one tap.
- **Citations:** Thaler & Sunstein (2008) for choice architecture; Hertwig & Erev (2009) for decisions from what's shown.

## 3. The requirements, together

| | Requirement (all non-negotiable) |
| --- | --- |
| **R1** | At most three classified groups per first view; five needs-you rows before a fold, each what · why now · one action; what you came for starts in the first view |
| **R2** | Admin's mark in one place on every admin surface and bar, never elsewhere; the state reads before the words (calm, the one yellow, an alarm unlike both) |
| **R3** | One name per thing and none shared with the maker's tools; one way to save per kind of change; the app's own visual system, plus the mark only |
| **R4** | Proof that's specific, checkable and committed; whatever would falsify it comes first; a changed identity shows on every screen; nothing unwatched without a tap |
| **R5** | Rows open their decision; two answers symmetric with a quiet "ask again"; reach shown in numbers before a hold, named in the label, once, low; one-tap Undo and exits |

## 4. What satisfies all five: the first views at 390

**Admin home, something needs you (an episode night).**
- **First view:** the header with admin's mark and Close; the search field, quiet (an outline and a muted placeholder, no
  accent); the heading "4 things need you", the largest type on the screen; the bot's proof as one muted line under it; the rows,
  most urgent first, the first row's action the screen's one yellow; then This week's first row.
- **Must not:** a second yellow (the other rows' actions outlined), counts without actions, the split's names, This week repeating
  the split (tonight's row says where the episode stands, not what's split).
- **Eye order:** the heading → the first row's action → the next rows → This week's tonight row.
- **Five-second test:** "How many things need me, and which first?"

**Admin home, nothing needs you.**
- **First view:** "Nothing needs you" as the heading, then its proof: "Research bot ran 12:02 PM · final results for Episode 10 in 3
  games · next run Wed 11 PM". Then This week, then the six sections, which start in the first screen (the home is about 1.2 screens).
- **Must not:** an empty-state illustration, a celebratory tone, any yellow (nothing is the owner's to do), the old counts.
- **Eye order:** the heading → the proof line → This week → the sections.
- **Five-second test:** "Is everything fine, and how do I know?" answered by two lines.

**Admin home, the bot down.**
- **First view:** the heading counts it; the first row is the bot, in the alarm look (unlike the yellow and unlike calm): "The
  research bot isn't answering · last answer 9:14 PM · Episode 10's results wait on it" with See the bot; the proof line is gone
  (it would be false); the rest of the rows below, their actions outlined.
- **Must not:** a quiet heading over a broken bot, the alarm and a yellow competing (the alarm row's action is the one loud
  thing), red used anywhere else on the screen.
- **Eye order:** the alarm row → its action → the rows under it.
- **Five-second test:** "What's broken, since when, and what's waiting on it?"

**A section page** (People and sign-ups, with a wave waiting).
- **First view:** the header (mark, Back to Admin, Close), the page's name, the waiting group first with **Approve all 2** and each
  row's Approve, the line naming the rule ("Sign-up approval: you OK each one · Change"), then the list's own search and filters.
- **Must not:** the full list above the waiting people; filters above the thing to act on.
- **Eye order:** the page name → Approve all → the waiting rows → the search.
- **Five-second test:** "Who's waiting, and can I let them all in?"

**An episode, deciding a split.**
- **First view:** the episode and its state ("aired Wed 8 PM · early results · final at noon"); while unwatched, the names line with
  Show names directly above the split; the split as the page's plate (what's in question, why it's here); the two answers side by
  side, the same size, each with who said it and when; the reach ("Out of 3 games until decided · 9 players"); Something else and
  Ask the bot again as quieter text actions.
- **Must not:** the episode's other results above the split; one answer louder, preselected or yellow; a name before Show names.
- **Eye order:** the split's plate → the two answers, left and right → the reach → the quieter choices.
- **Five-second test:** "What's disputed, what are the two answers, and what does my choice reach?"

**The Research bot page.**
- **First view:** each machine's status line (up or down, last answer, which AI), the next run, then the seasons it researches with
  their switches.
- **Must not:** Settle again or the catch-up in the first view (they're rare and reach every game); Which AI or the tie-break above
  the seasons (they're set once).
- **Eye order:** the status → the next run → the seasons.
- **Five-second test:** "Is the bot up, and when does it next run?"

**Settle again's sheet.**
- **First view:** what it reaches (every season, or the season chosen), what it would move in numbers ("2 results change in 3
  games · 9 players' totals move by up to 4 points · players are told"), "Can't be undone", and the hold, which names the season.
- **Must not:** the hold before the numbers are in (a spinner holds its place, the hold disabled); names from an unwatched episode.
- **Eye order:** the reach → the numbers → can't be undone → the hold.
- **Five-second test:** "What will this change, and can I take it back?"

**The bars admin lays over the app.**
- **Must:** one height and one place (the top, above the app's own header), admin's mark on it, who you are now in its first words
  ("Previewing as a player", "Signed in as jordan", "Admin · changing Lineup League"), the time left where it ends by itself, and
  its exit as one tap.
- **Must not:** the app's yellow (the app below keeps its own one yellow, so the preview is true to what a player sees); any look the
  player app uses.
- **Five-second test:** "Who am I right now, and how do I get back?"

**The admin push.**
- **Must:** "Admin" as its title (it classifies before it's read), the count and the kind, the season and episode; one push an hour
  at most.
- **Must not:** a cast member's name, an outcome or a place; urgency words beyond the facts.
- **Five-second test:** "Something on the site needs me, roughly what, and it's safe to open before I've watched."

**Admin beside Manage this game.**
- **Must:** the two read as different places at a glance: admin's mark and admin's frame (a full page, Back and Close) against the
  maker's sheet over the game (its bar and art behind it). When admin opens a game's Manage this game, the admin bar sits on top, so
  the borrowed tool carries the mark.
- **Must not:** the mark on the maker's sheet without the bar; "Manage" on an admin page.
- **Five-second test:** "Is this the site's admin or the game's maker?"

## 5. The proposals, tested (first-view fitness, 0–100)

| Proposal | R1 | R2 | R3 | R4 | R5 | Score | Why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Today's admin** at 390 | ✗ fifteen kinds, 100 px rows, four counts | ✗ no mark; urgent and routine alike | ✗ four names for one place, two vocabularies, ten saves | ✗ quiet can be lying; View as has no bar; names before watching | ✗ seven taps to a split; Delete ×5; no preview before Settle again | **24** | |
| **The audit's §6** (seven rows) | ◐ the home's four groups fit, but a seventh row and a repeated bot line add a fourth chunk to the first view's foot | ◐ no mark named | ◐ "Manage season" | ✓ the proof line | ✓ | **68** | the right skeleton; the boundary isn't drawn |
| **Intent's spec** (admin-r1-spec.md) | ✓ three groups; five rows; This week capped at three | ✓ the mark is required (form left open) | ✓ "Manage" kept for the maker; four ways to save | ✓ proof in both states; bot down replaces it; three bars; spoilers everywhere | ✓ rows open their decision; equal answers; reach before the hold | **84** | gaps in §6 below |

## 6. The gap, and advice to Intent

- **The gap: This week repeats the split** on the episode night (the spec's example "Ep 10 · aired 8 PM · 1 result split, the rest
  settled"). Say it once: tonight's row says where the episode stands ("aired 8 PM · early results · final at noon"); the split is
  the row above.
- **The gap: the mark's form isn't set.** R2 needs one position on every surface and bar. Impeccable owns the form; PFD's
  requirement is the top edge, the same on all of them, and never on a player's or maker's surface.
- **The gap: the bot down's look.** R2 asks for an alarm unlike the yellow and unlike calm. If it's red, red appears nowhere else on
  that screen.
- **Advice, the home's order:** Search above the answer is fine for the eye if the field is quiet and the heading is the largest type
  in the first view; the heading still takes the first fixation.
- **Advice, the split's choices:** four choices at one decision point is at Hick's edge. Keep two primary and symmetric (the
  answers) and two as text actions under them (Something else, Ask the bot again).
- **Agreement:** the spec's home, its six sections and its bars meet R1 to R5 at 390 once the three gaps are closed.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
