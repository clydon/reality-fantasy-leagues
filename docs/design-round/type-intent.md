# The type system across the redesign: Intent (rank), 2026-12-20

Every screen the redesign branch touched, reviewed as one set at 390 on the renders of `.ui-atlas/stories/game-types/typebefore/`
(before, mid, final, end and held end; alex, casey, sam) and the walker's sweep and Score it routes (`.ui-atlas/stories/redesign-map/
typebefore-*`): Tonight (the Up next plate, the strip, the board, the opened card, Stats), Home and its Games sheet, the game pages
(every tab, the lifecycle cards, the move strip), the reveal, the watch along (the overview's chips, the door, the chat, Score it, the
stats panel), Settings, Score it and Start a game's gallery. Lane 1's analysis ([l1-type-intent.md](l1-type-intent.md)) is the start;
this widens it. The question owned here: each part's job, and so its rank. A part's type follows its rank, never its component.

## What the set says today

One family (Archivo) in three widths, and two settings for most jobs. Counted over the 88 files the branch touched (sports aside):
**about 400 condensed-caps settings at 28 sizes**, **group labels in 16 settings** across two widths (normal-width small caps 10.5 to
13 px at 0.04 to 0.1em, and condensed caps 12 to 15 px at 0.02 to 0.06em: 116 of them), card titles in caps on some cards and in
sentence case on their siblings, and buttons in three voices (Btn's 15 px bold sentence case, 20 px condensed caps on the yellow
fills of Score it, Start a game and the stat sheets, and 12.5 px italic caps for Swap and Start). The user saw it on one screen: "Starts
Episode 6 has a different font and feels a bit incohesive."

## The rank of each part, app-wide

Two layers carry every screen. **The broadcast layer** sits on a picture or on the ground between cards: it names and frames.
**The reading layer** sits inside a card, a sheet or a row: it says. And a sentence is never set in caps, except one headline.

| Part | Where | Job | Rank |
|---|---|---|---|
| A game's name over its art (`game-title.tsx`), a show's name on Home's hero and Your shows, the Up next plate's "EPISODE 6", a team on its field | on a picture | which one this is | **Title** (broadcast) |
| The kicker over a title or headline ("ZT SURVIVOR · SEASON 51", "UP NEXT · WED 8:00 PM") | on a picture | whose | **Kicker** (broadcast) |
| "Your shows", "On the couch", "Stats", "Your games" in the Games sheet | on the ground | names a stretch of the page | **Section** (broadcast) |
| The page's tabs | on the ground | switch | **Tab** (broadcast, a control) |
| "EP 5", "FINAL", "EARLY", "USED EP 4", "REPLACE" | on a plate or a photo | a mark | **Tag** (broadcast) |
| "JORDAN WON", "UP TO 2ND", "YOUR SEASON" | a reveal slide, the end card's first card | the one statement it leads with | **Headline** (broadcast, one a card) |
| A move plate's title ("Replace Carter · Pick who stays"), a lifecycle card's title, a panel's head, a game on Tonight's or the Games tab's card, a sheet's card, the read card in Score it | in a card | names the card | **Card title** (reading) |
| "Starting", "Bench", "Standings after Episode 5", "Voted with the majority", a Settings group's rows' heading | in a card | names a group of rows | **Label** (reading) |
| A castaway, a person, a game in a list | in a card | one item and its fact | **Row** (reading) |
| Every button, Swap and Start included | in a card | do something | **Button** (reading) |
| Places, totals, times | anywhere | how many | **Number** (italic, unchanged) |

## Priority Issues

### Major

**A card titled in the page's voice.** The lifecycle cards ("STARTS EPISODE 6", "FINALE · EPISODE 13") title themselves as a section
head, 19 px italic black caps inside a panel, while the panel under the tabs says "Ep 6 · your lineup" in 17 px bold. Same container,
two voices, and the card reads as chrome over the tabs rather than content. Consistency and standards. Change: every card's title in
the reading layer's one setting.

**One move, two voices.** "Replace Carter" is 17 px sentence case on Home's plate and Tonight's strip, and "REPLACE CARTER" in 22 px
condensed caps on the game page's move strip (`Plate`, game-page-parts.tsx); the strip's own "BEFORE YOU WATCH" is caps beside
sentence-case rows. A grandma meeting the same move in two dresses can't tell it's the same thing. Consistency and standards. Change:
a plate's title is a card title (a move is a sentence); its tag stays a tag.

**Group labels in sixteen settings, two widths.** "STARTING" (normal-width 12 px), "VOTED WITH THE MAJORITY" (condensed 13 px), "THE
QUESTIONS" (condensed 15 px), "TO DO" (normal 12 px), "YOUR GAMES AFTER EP 5" (normal 12 px at .08em) do one job a tap apart.
Consistency and standards; aesthetic and minimalist design. Change: one label setting, normal width, muted.

**Buttons in three voices.** Btn's 15 px bold sentence case ("Start Ori, bench Cristian"), 20 px condensed caps on a yellow fill
(Score it's, Start a game's "Start this game", the stat sheets' "Pick"), 12.5 px italic caps outlines (SWAP, START) in the same panel
as the sentence-case button. Consistency and standards. Change: every button in Btn's voice; an outline or a fill says it's a button,
not its letters.

### Minor

**A game's name, two ways at one job.** Condensed caps on Tonight's cards and the Games tab's cards; sentence case in the Games sheet,
the watch along's door and the reveal's Your season. Change: in a card, a game's name is the card's title.

**Three sibling slides, three heads.** The end card's track: 30 px upright caps, 17 px bold sentence, 12 px muted small caps used as a
title. Change: the first keeps its headline; the second and third take the card title.

**Kickers in three settings.** The title card's (condensed 11 px), a reveal game slide's (normal 11 px), Your season's (condensed 15 px).
Change: one kicker.

**Row titles drift.** 15/600, 15.5/700, 16/600; second lines 12.5 to 13.5 px. Change: one row setting.

### Cosmetic

**Card titles at three sizes** (17, 19 and 22 px). **The finale's sentence at its title's size** (17 px under a 17 px title).

## The before-the-start card (the user's question)

*"What are we calling this circled section, what is its purpose?"* It's **the before-the-start card** (`BeforeCard`, the game page's
lifecycle card for a game that hasn't started). Its purpose: in the place where a started game says where you stand, say that nothing
counts yet, when it starts and who's in. Part by part:

| Part | Earns its place? | Verdict |
|---|---|---|
| "STARTS EPISODE 6 · Wed 8:00 PM" | Yes: the one new fact before the start. But it reads as the episode airing ("starts" belongs to the episode), and it's set as a section head | **Keep the fact, lose the card:** the plate's line, where a started game says your place: "Starts with Ep 6 · Wed 8:00 PM" |
| Who's in: four faces with names, 72 px | Partly: who you're up against is worth a glance, but the Who's in tab beside it lists them | **One small row of faces** on that line, tapping to Who's in |
| How it plays: three pictures, 104 px | No: they repeat the line under the title ("Start 3 each episode · most points wins") | **To Rules**, at the top of the Rules sheet |
| The card itself, about 227 px | No: it pushes the move (your lineup) under the first view | **Gone**: the whole lineup in the first view |

So the main session's recommendation stands: fold it into the plate. Recognition rather than recall holds either way (the rules and the
people are a tap away); aesthetic and minimalist design is what the fold fixes.

## Heuristic Verdicts
- Consistency and standards: broken, decided by "A card titled in the page's voice".
- Aesthetic and minimalist design: strained, decided by "Group labels in sixteen settings, two widths".
- Recognition rather than recall: holds.

## Positive Findings
- The broadcast layer is Prime Time's character and reads unmistakably: the title over the art, the italic tabs, the Up next plate's
  "EPISODE 6", the section heads on the ground, the tags. Protect all of it.
- Numbers already speak one voice (`type-num`, `PlaceChip`, `type-score`).
- The Games sheet's rows, the watch along's door and the pool's pick panel already set their titles in the reading layer: the target.
- The reveal's headline ("UP TO 2ND" over a muted line) is the right weight for a full-screen moment.

## Recommended Actions
1. A card titled in the page's voice
2. One move, two voices
3. Group labels in sixteen settings, two widths
4. Buttons in three voices
5. A game's name, two ways at one job
6. Three sibling slides, three heads
7. Kickers in three settings
8. Row titles drift
9. Card titles at three sizes
10. The finale's sentence at its title's size
