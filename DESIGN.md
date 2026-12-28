---
name: Game Your Show
description: Games for any show or sport, set as a prime-time broadcast package; team colours blend where they meet, each team's logo half there at its edge, the score bug in wide italics.
colors:
  night-ground: "#0b0e15"
  night-rail: "#080a10"
  night-panel: "#131824"
  night-raised: "#1a2030"
  night-plate: "#1e2534"
  night-lift: "#222a3b"
  night-line: "#212839"
  night-field-line: "#2c3448"
  night-edge: "#6b778f"
  night-text: "#f3f6fb"
  night-muted: "#9aa4b8"
  night-plate-muted: "#aab3c6"
  night-backdrop: "#06080c"
  yours-white: "#ffffff"
  chyron-yellow: "#ffc531"
  chyron-ink: "#121018"
  live-red: "#ff4d5e"
  live-ink: "#2a060b"
  win-green: "#3fd69b"
  win-ink: "#04281a"
  gold-accent: "#e0b23a"
  field-rest-plain: "#1e2534"
  field-lit-plain: "#323c52"
  field-lost-plain: "#151a25"
  chart-ember: "#f2804b"
  chart-orchid: "#a76bb0"
  chart-lake: "#5089c9"
  people-rose: "#e86f9a"
  people-sage: "#8db85e"
  people-bone: "#cfc8bb"
  band-mint: "#8fe6d8"
typography:
  title-card: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "48px", fontWeight: 900, lineHeight: 0.86, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  score: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "42px", fontWeight: 900, lineHeight: 1, letterSpacing: "-0.02em", fontFeature: "'tnum' 1", fontVariation: "'wdth' 125" }
  team-name: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "30px", fontWeight: 800, lineHeight: 0.92, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  sheet-title: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "26px", fontWeight: 900, lineHeight: 1, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  section-heading: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "24px", fontWeight: 900, lineHeight: 1, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  bar-title: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "20px", fontWeight: 800, lineHeight: 1.05, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  caption-md: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "19px", fontWeight: 800, lineHeight: 1, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  tab: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "16px", fontWeight: 900, lineHeight: 1, letterSpacing: "0.01em", fontVariation: "'wdth' 62" }
  number: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "22px", fontWeight: 800, lineHeight: 1, fontFeature: "'tnum' 1", fontVariation: "'wdth' 62" }
  kicker: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "11px", fontWeight: 800, lineHeight: 1, letterSpacing: "0.08em", fontVariation: "'wdth' 62" }
  body: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "16px", fontWeight: 400, lineHeight: 1.45 }
  body-strong: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "16px", fontWeight: 600, lineHeight: 1.4 }
  row: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "15px", fontWeight: 600, lineHeight: 1.3 }
  body-small: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "14px", fontWeight: 400, lineHeight: 1.4 }
  detail: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "13px", fontWeight: 400, lineHeight: 1.35 }
  small-action: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "12.5px", fontWeight: 700, lineHeight: 1, letterSpacing: "0.03em" }
  tab-label: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "11px", fontWeight: 700, lineHeight: 1.6, letterSpacing: "0.08em" }
  badge: { fontFamily: "Archivo, system-ui, sans-serif", fontSize: "11px", fontWeight: 700, lineHeight: 1.2, letterSpacing: "0.025em" }
  mono: { fontFamily: "IBM Plex Mono, ui-monospace, monospace", fontSize: "13px", fontWeight: 400, lineHeight: 1.4 }
rounded: { mark: "2px", face: "3px", plate: "3px", button: "3px", panel: "4px", sheet: "14px", round: "9999px" }
spacing: { gutter: "16px", plate-x: "12px", plate-y: "8px", row-gap: "12px", section: "24px", section-wide: "32px" }
components:
  button-must: { backgroundColor: "{colors.chyron-yellow}", textColor: "{colors.chyron-ink}", typography: "{typography.row}", rounded: "{rounded.button}", padding: "0 16px", height: "52px" }
  button-optional: { backgroundColor: "{colors.night-panel}", textColor: "{colors.night-text}", typography: "{typography.row}", rounded: "{rounded.button}", padding: "0 16px", height: "52px" }
  button-ink: { backgroundColor: "{colors.night-text}", textColor: "{colors.night-ground}", typography: "{typography.row}", rounded: "{rounded.button}", padding: "0 16px", height: "52px" }
  button-danger: { backgroundColor: "{colors.live-red}", textColor: "{colors.live-ink}", typography: "{typography.row}", rounded: "{rounded.button}", padding: "0 16px", height: "52px" }
  small-action: { textColor: "{colors.night-text}", typography: "{typography.small-action}", rounded: "{rounded.mark}", padding: "0 10px", height: "32px" }
  watch-along: { backgroundColor: "{colors.chyron-yellow}", textColor: "{colors.chyron-ink}", typography: "{typography.caption-md}", padding: "8px 24px 8px 14px", height: "52px" }
  score-bug: { backgroundColor: "{colors.night-ground}", textColor: "{colors.night-text}", typography: "{typography.score}", padding: "8px 20px" }
  your-pick-tab: { backgroundColor: "{colors.night-ground}", textColor: "{colors.night-text}", typography: "{typography.tab-label}", padding: "0 8px", height: "18px" }
  answer-half: { backgroundColor: "{colors.night-panel}", textColor: "{colors.night-text}", typography: "{typography.caption-md}", height: "58px", padding: "10px 12px" }
  your-line: { backgroundColor: "{colors.night-panel}", textColor: "{colors.night-muted}", typography: "{typography.body-small}", rounded: "0px", padding: "10px 20px 10px 12px", height: "52px" }
  game-tab: { textColor: "{colors.night-muted}", typography: "{typography.tab}", rounded: "{rounded.mark}", padding: "0 10px", height: "36px" }
  plate: { backgroundColor: "{colors.night-plate}", textColor: "{colors.night-text}", typography: "{typography.caption-md}", rounded: "{rounded.plate}", padding: "8px 12px", height: "52px" }
  quiet-tag: { backgroundColor: "{colors.night-lift}", textColor: "{colors.night-text}", typography: "{typography.kicker}", rounded: "{rounded.mark}", padding: "2px 6px" }
  good-tag: { backgroundColor: "{colors.win-green}", textColor: "{colors.win-ink}", typography: "{typography.kicker}", padding: "0 16px 0 10px" }
  live-tag: { backgroundColor: "{colors.live-red}", textColor: "{colors.live-ink}", typography: "{typography.kicker}", padding: "0 16px 0 10px" }
  toast: { backgroundColor: "{colors.night-plate}", textColor: "{colors.night-text}", typography: "{typography.body-small}", rounded: "{rounded.plate}", width: "358px" }
  toast-undo: { backgroundColor: "{colors.night-text}", textColor: "{colors.night-plate}", rounded: "{rounded.plate}", padding: "0 10px", height: "28px" }
  bottom-sheet: { backgroundColor: "{colors.night-panel}", textColor: "{colors.night-text}", typography: "{typography.sheet-title}", rounded: "{rounded.sheet}" }
  input: { backgroundColor: "{colors.night-panel}", textColor: "{colors.night-text}", typography: "{typography.body}", rounded: "{rounded.panel}", padding: "7px 10px", height: "44px" }
  couch-face: { textColor: "{colors.chyron-ink}", typography: "{typography.number}", rounded: "{rounded.face}", size: "22px" }
---

# Design System: Game Your Show

<!-- Scope. Night (`:root, .dark` in src/app/globals.css) is Prime Time: the one look. Light mode ("Studio") was retired by the user on
     2026-12-23: dark only, never design or check in light. Component tokens above reference Night.
     Prime Time is the whole app (src/app/(new), src/new); the older design, which kept Lower Third's shapes, went on 2026-12-23. Chosen by the
     user on 2026-12-19
     (docs/design-round/decisions.md, "The look round"; the shape: docs/design-round/look-round-shape.md, A). -->

## Overview

**Creative North Star: "Prime Time"**

The app is set as the broadcast package of a big night. Its signature is the pre-game show's matchup graphic: each team owns its half of the screen as a field of its own colour, its logo large at the outer edge with half of it showing and fading into the colour, the two colours blending where they meet (the user, 2026-12-19: "half logo, half team color split by a gradient"), and the score bug sits on the meeting point in wide italic numerals (`src/new/sports/team-half.tsx`). A show gets the same treatment from its key art, which fills the field behind a game's title, and a castaway wears their tribe's colour along the foot of their photo. Colour comes from the content (teams, shows, tribes, the couch's people) and the chrome stays out of its way. The user, choosing it: "especially when we incorporate colors, show art, team logos, wherever we can."

The scene is a couch in a dark room, the TV the brightest thing in it, a phone glanced at between plays or scenes. So Night is home: a blue-cast black that lets a team field, a show's art or a face be the brightest thing on screen, with the chrome stepping up from it in one cool ramp. Type is one family, Archivo, used as a broadcast package uses one family: condensed caps for names and headings, its italic for every number, and its wide italic black for the one big number a screen leads with. Every cut leans forward, like the italic.

Two marks carry the meaning, and nothing else may borrow them. White is yours: a white rule along the top of what you picked, your face ringed in white, "Your pick" in white caps, the same mark from the pick to the final. Yellow is the move: the one thing to do now. The look lends type, colour and one signature move; each screen's layout and controls are its own (Operate: a pick, a read, a glance).

**Key Characteristics:**
- A blue-cast black ground; team colours, show art and faces are the brightest things on it.
- The team field: a team's colour as its half, its logo half there at the outer edge fading into it, deep at rest, lit only when it's yours, faded when it lost at the final.
- One forward slant on every cut: tags, the score bug, answer halves, split bars, the lower third's end (two teams' fields blend, they don't cut).
- Archivo only: condensed caps for names, italic for numbers, wide italic black for the score bug.
- Yours is white, the move is yellow, and nothing chosen is ever a white block.
- Phone first at 390px, 44px targets, motion in transform and opacity only, never a held score shown.

## Colors

A blue-cast night with one action yellow, one alarm red and one win green; every other colour is content.

### Primary
- **Chyron Yellow** (#ffc531, ink #121018): the move. A `must` button, Watch along while a game is on, the needs-you dot, text selection. Always a fill with Chyron Ink on it (`bg-chyron`, `bg-primary`).
- **Chyron Line** (`--chyron-line`): yellow as text, an outline or a dot (a link, a due panel's edge, the needs-you dot; a guide's Today label is its one standing bend). The same yellow today. Also `ring` and `accent-foreground`.
- **Yours White** (#ffffff, and `--foreground` where it must invert): a mark, never a surface. The 2 to 3px rule along the top of what's yours, the ring round your face, "You" and your place in the ink, your bar segment.

### Secondary
- **Live Red** (#ff4d5e, ink #2a060b): live (the pulsing dot by the clock), someone going home, deleting, errors, and a sport's loss on the field.
- **Win Green** (#3fd69b, ink #04281a): right, won, safe, saved. Yours' rule turns green once it came true; a tick on the right answer and the winners' faces; the toast's done tag. `--nd-good` is its small-text form on its own tint.

### Tertiary
- **The team field** (`src/new/sports/team-field.ts`): a team's own colour, computed in OKLCH so white type holds on any team (a yellow, a white or a navy). Rest: deepened (lightness 0.22 to 0.32). Lit: full (0.46 to 0.6, chroma at least 0.1). Lost: greyed down (0.17 to 0.21, chroma cut to 28%). When two teams' colours are close (two navies), the away side steps up 0.07. A team with no colour falls back to Field Rest (#1e2534), Field Lit (#323c52), Field Lost (#151a25). `teamWash` lays the field from a row's leading edge, fading out by 70% of the row.
- **Gold Accent** (#e0b23a): legacy secondary emphasis ("Low confidence", patchy reporting). Nothing new uses it.
- **People colours** (`src/lib/people.ts`): Orchid, Ember, Lake, Rose (#e86f9a), Sage (#8db85e), Bone (#cfc8bb): a couch member's square. No face is gold or green: those mean due and won.
- **Charts:** Ember (#f2804b), Win Green, Orchid (#a76bb0), Lake (#5089c9), Chyron. A castaway's moment bands: great Win Green, good Mint (#8fe6d8), neutral Control Edge, setback Ember, an amount Bone.

### Neutral (Night)
- **Night Ground** (#0b0e15): the page, and the score bug's plate.
- **Night Rail** (#080a10): tab bar, header and sidebar (`panel-menu`, `sidebar`), a step below the page.
- **Night Panel** (#131824): cards, sheets, popovers, fields, an answer at rest (`card`).
- **Night Raised** (#1a2030): secondary and muted fills (`secondary`, `muted`).
- **Night Plate** (#1e2534): a caption plate, the toast. A lifted studio surface, never white.
- **Night Lift** (#222a3b): hover (`accent`) and the quiet tag.
- **Night Line** (#212839) for hairlines; **Field Line** (#2c3448) for input borders; **Control Edge** (#6b778f) for a control's only edge, 3:1 on ground and panel (WCAG 1.4.11).
- **Night Text** (#f3f6fb), **Night Muted** (#9aa4b8), **Plate Muted** (#aab3c6).
- **Desktop Backdrop** (#06080c) round the phone column, with a Night Raised hairline either side.

### Named Rules
**The One Move Rule.** Yellow is the one thing to do now. If two things on a screen are yellow, one is wrong. Yellow never marks what's yours, a place, a leader, a chosen option or decoration.

**The Yours Is White Rule.** Yours is one mark in every moment: a white top rule (green once it came true), your face ringed in the ink, "Your pick" or "You" in white caps. It is kept from the pick to the final, so "mine" never moves. Never a fill, never yellow, never a team's colour.

**The Lit Means Yours Rule.** A lit team field means yours, only ever (the cold read: lit read as "mine" before the game and "the winner" after). The winner is said by the tick after its name, its faces' ticks and the score. At the final the loser fades, greyed and dimmed, its logo too (the user, 2026-12-19: "if someone wins, their team is faded"), yours as well: a pick that lost keeps its white rule and Your pick tab on the faded field. A logo that isn't yours sits a step down, so a picture's own bright plate never outshines the field that is.

**The Fill Not Line Rule.** `chyron` and `primary` are only ever a fill with Chyron Ink on it. Yellow as text, an outline, a border or a dot is `chyron-line`. They look the same today, so a mistake doesn't show: keep them apart all the same. The same split holds for `good` and `good-foreground`; never hard-code a tag's ink.

**The No White Blocks Rule** (the user, 2026-12-05; total on Night since Prime Time). Whatever is chosen (an option, a tab, a filter pill, a day, your row, the podium's top step) is a lift: the ink at 12 to 14% over its panel with the ink's 2px rule along its top (the `chosen` utility). Never a white plate or a bone fill: at night a white slab is the brightest thing on screen and reads as more than chosen. On Night not even a caption plate or the toast is white. An ink button (`Btn tone="ink"`) is an action, not a choice, and stays.

**The Field Belongs To The Team Rule.** A team's colour fills its half of a matchup, washes its row from the leading edge, colours its half of a split bar, and edges its answer (3px on the answer's outer side, on both answers alike, so it names the team and never reads as picked). A tribe's colour is an edge along a photo's foot. A team colour is never a page's background, a button, or the fill of your answer.

**The Red Is For Leaving Rule.** Live Red is live, going home, deleting and errors. Losing points is not leaving: say it in muted words or a lower bar. Sports are the exception (the user, 2026-12-06): a loss on the field (lost yards, a turnover) is red, a gain green.

**The Connected Group Rule** (the user, 2026-12-05). A set of options, answers or settings is one connected group: one panel with hairlines between its rows, never a stack of separate boxes.

## Typography

**Display Font:** Archivo at the condensed end (variable `wdth` 62%), 800 to 900, uppercase, upright for names and italic for headings
**Number Font:** Archivo italic: condensed for numbers in rows (`wdth` 62%), wide black for the score bug (`wdth` 125%, 900)
**Body Font:** Archivo at normal width, 400 to 700
**Label/Mono Font:** IBM Plex Mono, only for code-like content

**Character:** One family, as a broadcast package sets one family across a whole night. The condensed caps are loud and compact, so a long castaway's name or a team still fits half of a 390px screen; the italic figures lean with the seam; the normal width underneath is plain and easy to read. Archivo loads variable on weight and width, normal and italic (`next/font`, `--font-archivo`).

### Hierarchy
Two layers (the type pass, 2026-12-20; docs/design-round/type-intent.md, -pfd.md, -shape.md). **The broadcast layer names and frames:**
it sits on a picture or on the ground between cards, in the condensed caps. **The reading layer says:** everything inside a card, a
sheet's list or a row is normal width, and a sentence is never set in caps. A part's type follows its rank, never its component.

*The broadcast layer (condensed caps):*
- **Page title** (900 italic, condensed caps, 48px stepping to 40 then 34 by measured lines, never cut off; line-height .86; word-spacing .14em): a game's name over the show's art (`ui/title-card.ts`, `show/game-title.tsx`), under its **kicker**.
- **Kicker** (`type-kicker`: 800 condensed caps 11px, 0.08em): over a page title or a headline, naming whose ("ZT SURVIVOR · SEASON 51", a reveal slide's game and night). One setting everywhere; never over a card's title.
- **Name on a picture** (800 upright condensed caps): a show on Home's hero and Your shows, the Up next plate's EPISODE 6, a castaway on a photo, a **Team name** on its field (30px, line-height .92).
- **Section head** (900 italic condensed caps, 24px; 19px a sub-section; `type-section`, `h2.type-caption`): names a stretch of the page or a sheet, on the ground only ("Your shows", "Stats"); never inside a panel. A **Sheet title** (900 italic, 26px) and the **Top bar title** (800, 20px: the bar shares 56px with the show's line) are a sheet's and a bar's page title. A sheet's caps are italic like a page's (BACKLOG 601).
- **Tab** (900 italic condensed caps, 16px): the page's tab strip. The two controls named for a feature, **Watch along** (20px) and **Score it**, keep their caps as the tabs do.
- **Tag** (800 condensed caps, 11 to 14px, on a fill): a mark ("EP 5", "FINAL", "USED EP 4", a plate's tag). **Tab label** (11px, 700, uppercase, 0.08em): "Your pick".
- **Caps are for a short label only** (lane 7 part 5, the main session's note): a word or two that names a thing ("STANDINGS", "BENCH",
  "FINAL"). A line that says a fact or a sentence ("On your square · 4–7", "Tied 1st with Sam · 1 life ahead of Riley") is sentence
  case in the reading layer, as the watch along's row kicker is for shows and sports alike (13px, 500, muted).
- **Headline** (800 italic condensed caps, line-height .95, balanced; `text-headline` 40px on a full-screen slide, `text-headline-card` 30px in a card or for a long winner's title: two named steps since lane 5's C41, never a hand-typed size): the one statement a slide or a card leads with when its news is words ("UP TO 2ND", "JORDAN WON", "NOBODY WENT HOME", the reveal's "LAST TIME ON"). One a card. Italic like every other broadcast cap (the user, 2026-12-20: one caps style across the app; it was upright to stand apart from the title over it, and read as a second voice). A **name on a picture** stays upright: it's a name, not a statement.

*The reading layer (normal width):*
- **Card title** (`type-head`: 17px, 700, sentence case, line-height 1.25; its aside 13px 700 muted at the right): every panel's, plate's and card's head: a move ("Replace Carter"), a lifecycle card ("Finale · Episode 13"), "Ep 6 · your lineup", a game on Tonight's card and the Games tab's, the end card's second and third cards. Never section-head caps inside a panel.
- **Subtitle** (`type-sub`: 14px, line-height 1.3, muted): the one line under a title (the plate's "Start 3 each episode · most points wins", a sheet's subtitle, the title card's kind). One step above the small line, so the two read as different jobs.
- **Row** (`type-row`: 15px, 600, line-height 1.3; "You" 800; its line the small line). **The small line** (`type-small` / `text-detail`: 13px, line-height 1.35, muted): a row's second line, a stat's label, every muted line that isn't a subtitle. **Name under a face** (13px, 600), never cut: it steps down a size or two, then takes two lines ("Johnny Bananas"; `FitName`, `ui/fit-line.tsx`); in the condensed caps a name's words stand .14em apart, as a page title's do (`name-gap`); over a picture it wraps at the full size first (`two="first"`). **Table cell** (a name 15px 600 beside `type-num` cells).
- **Label** (`type-label`: 800 normal-width caps 12px, 0.06em, line-height 1.2, muted): names a group of rows inside a card ("Starting", "Bench", "Standings after Episode 5", "Voted with the majority"). One setting, one width.
- **Button** (`type-button`: 15px bold sentence case, `Btn`), a row's small outline button (Swap, Start, Cancel, Fix) too: the outline says button, not its letters; no small-button step.
- **Body** (`type-body`: 16px, 400, line-height 1.45): every sentence, the reading floor. **Badge** (11px, 700).

*Numbers:* **Number** (`type-num`: 800, condensed italic, tabular): every number in a row, a column or a grid square, at three steps by slot: `text-num-row` 15px in a row's line, `text-num` 22px in a column, `text-num-lead` 26px as a card's lead number (inside a small line a number takes the line's size). **Score** (`type-score`: 900, wide italic, tabular, -0.02em): the one big number a screen leads with (the score bug's 42px; the split bar's lead 22px; "+1 pt" 19px).

### Named Rules
**The Three Voices Rule.** Three voices a view: the broadcast caps (names and frames, on a picture or the ground), the reading width (everything inside a card; a sentence is never caps), the italic figures. Condensed caps say who (names, headings, tags), italic says how many (`type-num` in rows, `type-score` for the one lead number), normal width says everything you read. A fourth style is a mistake.

**The One Big Number Rule.** `type-score` is for the number a screen leads with. Never in a column or a grid's square: those are `type-num`.

**The 16px Field Rule.** On phones every text field is 16px, whatever its size class, so iOS never zooms on focus (global, unlayered in `globals.css`; never override it).

### Named styles (the roles in code)
Every role above is one class in `src/app/globals.css` (`@utility type-*`), carrying its whole look: size, weight, line height, case,
width and its face through a variable (the named-styles step, 2026-12-20; docs/design-round/named-styles-inventory.md). New text
uses a role, or a named size step (`text-badge` 11, `text-detail` 13, `text-body-small` 14, `text-row` 15, `text-body` 16; numbers `text-num-row` 15, `text-num` 22, `text-num-lead` 26) where no
role fits; a hand-typed `text-[Npx]` in src/new fails the lint unless the file already had it (the style ratchet,
scripts/design-system/style-baseline.json).

| Layer | Role | Class |
|---|---|---|
| Broadcast (`--font-display`) | Page title on art · Sheet title · Bar title · Section head · Tab · Kicker · Name or tag · Number · Score | `type-title` · `type-sheet-title` · `type-bar-title` · `type-section` · `type-tab` · `type-kicker` · `type-caption` · `type-num` · `type-score` |
| Reading (`--font-body`) | Card title · Subtitle · Row's name · The small line · Body · Group label · Button | `type-head` · `type-sub` · `type-row` · `type-small` · `type-body` · `type-label` · `type-button` |

- **Change a layer's face:** one line, `--font-display` or `--font-body` in globals.css's `:root` (both `var(--font-archivo)`; lines
  33 and 34 on 2026-12-20).
- **Change one role** (the titles' face, the subtitles' size): its own line in its `@utility` (`font-family` in `type-title`, line
  370; `font-size` in `type-sub`, line 428).
- **A utility beside a role wins over it** (a role sets several properties, so it's emitted first): write a size beside a role only
  where that place truly differs, and say why. The scale's twelve decisions are settled (BACKLOG 601, the user, 2026-12-20: "take
  your recommendations on all 12"; named-styles-inventory.md).
- The roles set no colour: a muted line takes its surface's muted colour beside it (`text-muted-foreground`, `text-plate-muted`).

## Layout

The page is as wide as the phone, whatever its width (`.nd`, `--nd-col`; the user, 2026-12-24: a 390px column on a 412px phone left a dark strip down each side). From 600px up it's a 390px column, centred on the Desktop Backdrop with a hairline either side (`--nd-edge`, from 760px). So nothing may count on 390: a block fills its room or says why not, and what works a width out before it's drawn asks `columnOf` (ui/column.ts). `check-phone-widths.js` finds what doesn't grow. Fixed pieces (the tab bar, sheets, toasts, pushed pages) stay inside it with `.nd-fixed-x` (`--nd-inset`); `--nd-glass` (the ground at .95) sits under what floats over a scrolling page. Designed and checked at 390 by 844 first.

A 16px gutter holds everywhere except where a field takes the screen: the matchup's two halves, a show's art behind a title and a row's wash run edge to edge on purpose. The top bar is 56px with a 44px back. Sections sit 24 to 32px apart; rows are at least 48px with hairlines between, not gaps. Classic screens keep the 880px `nav` breakpoint (a tab bar below it, a sidebar above).

## Elevation & Depth

Flat by default; depth is tone. Night steps up in one cool ramp: Rail (#080a10) below the Ground (#0b0e15), then Panel, Raised, Plate, Lift. Team fields are flat colour (a wash is their only gradient); type on a field gets a soft 1px shadow and nothing more. A show's art sits under a top-to-bottom wash of the ground (.28 to .58 to .88 to solid) so the title and lines over it hold. Shadows are tokens, only on things that float:

- **Plate** (`--plate-shadow`, Night `0 6px 18px rgba(0,0,0,0.35)`): caption plates.
- **Sheet** (`--sheet-shadow`, `0 -12px 30px rgba(0,0,0,0.5)`) and **bar** (`--bar-shadow`, `0 -10px 24px rgba(0,0,0,0.4)`): sheets rising from below, sticky action bars.
- **Score bug** (`0 8px 20px rgba(0,0,0,.45)`): it floats over the seam. **Toast** (`0 12px 30px rgba(0,0,0,.45)`).
- **Scrim** (`--scrim`, `rgba(4,6,10,0.62)`) behind sheets.

**The Only Floats Get Shadows Rule.** A plate, the score bug, a sheet, a bar, a toast or a popover may cast a shadow. A section, a row, a card or a field never does.

## Shapes

Broadcast graphics are hard-edged. Every cut leans forward like the italic (top edge further right than the bottom): the matchup's seam (16px over a 214px field), the score bug's parallelogram (10px each end), an answer's inner edge (8px), a split bar's halves (5px), the lower third's right end (14px), Watch along's right end (12px), the caption tag (`tag-cut`, 14px; 10px in the toast) with the next piece tucked under by exactly its slant (`tag-tuck`). A team's own mark cuts its bottom-right corner.

Corners: 2px on small parts (tabs, chips, small actions, the "Your pick" tab), 3px on plates, buttons and couch faces, 4px on panels and fields (`--radius`); the lower third and the hero's halves have none. Only the bottom sheet is soft: 14px top corners, a phone-native surface. Round is for dots, the live dot, an athlete's headshot and filter pills.

**The Forward Lean Rule.** A slant always leans the one way, and only where a graphic meets another or ends. Never a back-leaning cut, never a slanted body of text.

## Components

### The team field and the seam (signature)
The matchup's hero (`src/new/sports/matchup/hero.tsx`): two halves edge to edge, 214px tall, each its team's field, meeting on the forward slant with an 8px overlap. On each: the team's mark, its name in 30px caps in white, its record in words ("6W 4L 1T", `recordWords`) at 13px in white at 75%, and the couch on a dark band at the foot (black at 35%): 22px faces, yours ringed in white, first names under them ("You · Sam · riley +2"). Before kickoff each half is a button (`aria-pressed`); a tap is your pick in every game here that asks who wins. One line under the hero says the tap and its payoff ("Tap who wins · counts in this week's Pick'em · +1 if right"), then once picked "Saved in ..." with Take back.

### The score bug
On the seam, 100px down: a parallelogram of the ground with its own shadow. Before kickoff the day (11px caps, muted), the time (`type-num` 22px) and the network; live the two scores in `type-score` 42px with a short dash between, the clock in words ("4:12 left · 1st quarter") after a pulsing live dot; at the final "Final", the loser's number at 45%. Held: "Started" and its time in the kickoff's shape, never a clock or a count.

### Your pick
On your half: the field lit, a 3px white rule along its top (green once it came true), and "Your pick" sliding out of the seam as white 11px caps on the ground's dark step (a lock beside it while it's on, a green tick once right), never a white fill. All three stay through the final. On the score strip it is a 2px white underline under your team's letters; on a schedule card the team's lit wash with a 2px white top rule.

### Answer pairs (More picks)
`asks.tsx`: each question is a connected pair, two halves on the 8px slant with a 3px gap, at least 58px tall. At rest each is the panel with a hairline edge while it's open (so it reads as a button) and, for a team answer, the team's lit colour as a 3px edge on its outer side. Yours: the slate lift (the ink at 13% over the panel) with the white rule, green once right; never a team fill. A right answer that isn't yours shows only its tick; a wrong one fades to 55% unless it's yours. The couch's 20px faces sit beside a team or yes/no answer with names under; a leader's answer is their round headshot ringed in their team's colour, surname and number. The row's end says what it was worth to you: "+1 pt" in green `type-score`, "0 pts" quiet in muted 14px.

### Split bar
`split-bar.tsx`: a stat read across, each side's number at its end (`type-num` 18px in rows, `type-score` 22px as the lead), the stat's name between in 13px muted, then one bar (8px; 10px as the lead) split at each side's share with a 3px gap, its halves cut on a 5px slant and coloured with the teams' lit fields (the close-colour step on away). The better side's number in full ink, the other muted; even (chances, the couch's split) both full. Unknown: grey.

### Score strip and schedule cards
Home's scoreboard strip (`scorebug.tsx`, 72px: two 28px team rows and a status column) washes each team's row with its field, greyed for the loser at a final; live wears the live-red rule; a move due the chyron dot; held shows no numbers, only its eye. A league's schedule tiles (`game-card.tsx`, two across) wash each side the same, yours lit under a white top rule, records in words; your own team's game (`team-game.tsx`) runs each team's wash the whole width, its numbers standing on it.

### A sheet that's about one thing
`Sheet`'s `hero` (`ui/sheet.tsx`): its picture edge to edge, 196px (156px on a short phone) and as tall before the picture's come, the title over its foot under a kicker, Close and Back on dark discs. Its one move is `Go` (`ui/go.tsx`): the yellow cut on the slant, at least 58px, the move in 26px caps and what comes of it in 14px at the right ("Add it", "Next: Episode 5"). Add to my shows is the first (`watching/add-it.tsx`).

### Watch along
While a game is on, the screen's one yellow (`screen.tsx`): full width less the gutter, at least 52px, Chyron Yellow cut on a 12px slant at its right end, a play icon, "Watch along" in 20px caps, one line of what it is and who's in, and their faces on the yellow. Before kickoff and after the final it is a quiet row instead.

**The watch along itself** (docs/design-round/wa-overview-*.md; the user, 2026-12-19: "a quick reference up ... the cast quick reference component ... the field components are always shown"). The split stays: an overview pinned on top, the chat under the seam with its weight. **Its top is layout A** (the user, 2026-12-20: the chips over one row for the chosen game); the swipe pager (layout B, `?wa=swipe`) was tried and taken out.
- **The bar row** (32px): the bar (how far in, tonight's pins, your white tick), then its door: Tonight with its count (shows), or Plays and Stats (sports). A door opens its part in the top for one look; the same door again closes it.
- **Yours** (`src/new/show/watch-overview.tsx`; sports `src/new/sports/watch-yours.tsx`): one connected panel. Row 1, a chip a game (a tablist): the game's colour square and a word of its name over your place in `type-num` 20px; the chosen one the `chosen` lift; one game is one wide chip with its whole name. The Calls chip is pinned at the end (your right calls, the needs-you dot while one waits). Past what fits at 44px a chip, the games scroll and Calls stays. A change: the place rolls, "+1.5" rises out in green, a green rule along the chip's foot for 8s. Chips never move and nothing chooses for you (the choice is kept per season). Row 2 (52px), the chosen game: one short fact ("Level with Jordan", "5 in a row · Riley has 4", "2 of 4 still in"), then your people as 28px faces with a white top rule (yours), first names and tonight's points; a lineup's bench after a hairline, dimmed; a pool's pick "Your pick"; your calls ticked once right, faded once wrong; Answer leading while one waits. Sports: answer chips with how each stands at your moment ("Over 41.5 · 10 so far", "PHI 1st half · Up 4"). The door at the row's end opens the game's card in the top.
- **The reference**: the cast rail (46px photos at 2px corners, the tribe's colour along the foot, first names, one tonight line: a quiet tag for what they did, "OUT" in Live Red, "Ep 3"); the face book carries no game marks. Sports: the field (`SpotStrip`), never hidden, holding its height before the first play.
- **The split** (`useStops`, `useStopLayout` in `ui/live-chat.tsx`): it opens at the overview's own height, so the seam never cuts a row (at 390 by 844 the chat gets about two thirds of what's between the bar and the foot). Three stops: compact (the people row folds), the overview, open (the deeper parts scroll under the pinned overview). Kept per person and kind on the phone; a double tap puts it back.
- **The chat**: the couch's lines and Reddit's (each comment's upvote mark opens it on Reddit; the sub's tag once a run); a scored moment as a card at its time (the time and the stage, what happened, who scored it, each of your games it moved: the game's word and "+1.5" in green).

### A show's game page
`show/league-page.tsx`, `game-title.tsx`, `game-page-parts.tsx`:
- **Title over the art:** the show's art in full colour as the field behind the header (`Backdrop`, washed toward the ground, cropped at center 25%; without art a soft radial wash of the show's colour), dark glass buttons over it (the ground at .72), then the title card.
- **Your line:** a lower third: the panel, square, cut on a 14px slant at its right end, the ink's 3px rule along its top, your face, then your place and total in 15.5px and the rest of the line in 14.5px muted.
- **Tabs:** one connected strip on the panel (3px corners, 3px padding); each tab 16px italic black caps; the one you're on is the lift with the ink's 2px top rule (the `chosen` shape). A due move is a chyron-line dot.
- **Cast photos:** 44px squares at 2px corners with the tribe's colour as a 3px edge along the foot (gone once they've left; the photo greys instead).
- **Standings:** your row carries the ink's 2px top rule over a fading lift of the ink; your place number and your bar segment are white, everyone else's muted.
- **The game's own part** (`own-part.tsx`): one Night panel at 4px corners, a `type-head` title, first on Who's in, Standings and Final; it draws the rule that makes this kind of game different (a race's track, parts, teams, episodes won, goals, a night's stakes, worth, the couch's lives). One a game; what changed goes last. White and greys only: yellow is a move due, green a win or a right answer.
- **The graph steps back** (`scrub.tsx`): two 44px chevrons round "Now"; the lines' ends and the rows under it are the step's, with "Back to now".
- **Panels** (a due move, the draft): the card at 4px corners with a Control Edge ring; the button inside holds the yellow.
- **A pool's pick** (piece 6): everyone still in as faces, four across under their tribe (a 3px tribe edge along each photo's foot), in the cast's order so nothing jumps; a tap saves, Undo in the toast; used ones dimmed and grey in place with "Used Ep 3"; yours the `chosen` lift with "Your pick" in white caps, and the head names it.
- **A lineup's moves in place** (piece 6): Swap, Start, Bench and Cancel are small actions at a fixed 76px so the spark column never moves; a lifted row is the `chosen` lift, its button Cancel, the other side's ringed in the ink at 1.5px. Best lately's swap is one outlined button sized to its words, never yellow.
- **No legends:** a grid, a ladder or a table says nothing in a sentence under it; the plate is the one home for your place, and no tab repeats it.

### Scoring's bars
`show/scoring-page.tsx`, `scoring-page.css` (the front page's look; the user, 2026-12-23: "Scoring I pick Big Numbers"):
- **A bar a moment:** the Plate, 50px at least, cut on a 14px slant at its right end; its worth in `type-num` at 29px on a slanted block of its own, its name in sentence case beside it. Every bar is one length: the number says how much, never a bar's.
- **Colour is a step of worth:** three greens (3 or more, 1 or more, under 1) and one warm brown for what costs, never Live Red.
- **Steps, not headings:** 3px between bars of one worth, 10px where the number changes; what happens most comes first within a worth. The smallest fold together under their count and their names.
- **Yours:** the small face ringed in the ink at the bar's right end, three at most (or two and "3 more", in words: a "+3" there would read as points), for the episode the page is on; on a fold too, where one of yours is inside it, so the faces always come to the number. A bar opens where it is (a down chevron; a right one goes somewhere else), on who's done it.
- **Changing one** (`scoring-change.tsx`, whoever runs the game): a pencil where the chevron is, and "Tap one to change what it's worth" over the bars. Open, − and + are 60 by 56 either side of the number at 52px, and nothing is added above them while they're tapped. A bar keeps its place till it's saved. What's being tried says "Not saved yet"; what it would do is a box of everybody's places (`scp-effect`), and Save sits along the bottom with it in one line.

### What a rule changes, said once
A game's own rule is said where it changes what someone does or how they read a number, one mark a line (lane 7 part 17):
- **Before:** "Ep 6 counts double" first in the row's fact, "Finale counts double" on the eve; on Home beside the game's name under a due move. **During:** "Double points tonight". **After:** "+8 points, double night".
- **A captain:** the quiet "×2" inside the corner of their photo (`CaptainTag`), "×2" after the name where the face is 20 px; nobody chosen is a due move, "Pick a captain", asked in the lineup's panel with the starters as faces.
- **Who's just above:** a bare name is the leader; "Riley in 2nd" from further down; "2nd" where two are level (`lib/game/next-up.ts`). Never build that line by hand.

### The auction (sealed bids)
`draft.tsx` AuctionRoom, its sums in `lib/game/auction-sheet.ts` (lane 7 part 15). A row a bid in one connected panel: the face, the name, down, the
price (`type-num`), up, each a 36px outlined square in a 44px target; what's left is the page's one `type-score` number, at the foot beside Lock in. A price
you set arrives set. The price sits on the photo's corner and the face wears the white ring. The opening (`auction-opening.tsx`) is a castaway a beat: the
photo, the winner's band on their own colour with the price in `type-score`, the bids it beat under it, smaller and muted.

### More than five in a draft, more than four on an episode
`draft-people.tsx`, `lib/game/people-named.ts` (lane 7 part 20; l7-p18-twelve-shape.md T10 to T16). Up to four faces stand together, past it three and
"+3" in `type-num`; a face never lies over another person's. Past five people a waiting room names only whoever isn't in, and a board or everyone's teams
is a row a person: the face and whole name at the left, which stay as the rounds slide by, then their castaways. Yours is first and large. An outline on
the board is yellow only on your own turn. Past six people the palette repeats, so nobody is known by colour alone.

### Plates and tags
`CaptionPlate` (`src/new/ui/caption-plate.tsx`): a tag cut on the forward slant, then the plate. The plate is the lifted surface (#1e2534). Tags: chyron (now, yours to do), live (out), good (safe, won), quiet (informational, `bg-quiet-tag`). Plates are for single moments, never list items. Small caps chips (a game's twists) are the quiet tag at 2px corners.

### Switches, choices and asks
`src/new/settings/controls.tsx`, Your settings' grammar and every settings page's: a group is a 19px italic caps heading over one
connected panel (Night Panel, hairlines, no shadow), and a row in it is one of three forms. A **switch** (52 by 30): on, the knob at the
right with a tick in it, on a track of the ink at 40%; off, the knob at the left in muted on Night Raised with the Control Edge ring.
Never a white bar. A **choice** of two or three sits side by side on Night Raised, the chosen one the `chosen` lift (Segmented). A
**door** is a row with a right chevron. An override (a show or a couch set its own way) is a door indented under the control it
overrides, with no control of its own. What Undo can't take back **asks** in place under its control: the question, one line, two equal
outlined 44px buttons, the keeping one first, the other's words red only when it's leaving (Sign out); it scrolls into view and takes
focus.

### Start a game's tiles
A tile on the first view tells its game apart and nothing more: its drawing, its name, one plain whole line of what you do (start-gallery
menu.js `TILE_LINES`, written to fit one line at 390). No count chips and no quoted questions there (a sheet of questions is drawn); the
counts live in the tile's own screen. Tiles in a row are one height, and a group's odd last tile spans the row, drawn sideways. An option
chosen inside a tile names the game ("Knockouts"), so a person picks one name and gets that name everywhere (the gallery pass's check,
2026-12-21).

### Buttons
`Btn` (`src/new/ui/parts.tsx`), 52px, 3px corners, 15px bold, a 0.98 press: **must** (Chyron Yellow, the one yellow), **optional** (the panel with a Field Line outline), **ink** (a strong action that isn't a duty), **danger** (Live Red, only to clear something for good). **Small action**: 32px tall in a 44px target, 2px corners, a Control Edge outline, 14px bold sentence case ("Take back", "Swap").

**Busy buttons** (the user, 2026-12-20; `src/new/ui/busy.tsx`, docs/design-round/busy-buttons-shape.md): a waited write (a sheet's Save,
Place it, Lock in, Reveal's Yes, Join, Start it) is `<Btn action={…}>`, or `useAction`/`useHeld` with `BusyBits` on a raw button. The
tap answers at once (held at 0.98, a slight dim); after a 150 ms grace Reveal's band of light crosses it in the button's own ink; it
keeps its colour and its width (`busyLabel` swaps words in the same width) and never takes the disabled grey; the page is held (taps,
Enter, Escape and Back do nothing, and ping a ring out from the busy button) until it settles; a failure puts the button back and says
why in the toast, which rises above it (an action button is the toast's floor); 20 seconds with no answer lets go and says so. A
one-tap pick (a row's Yes, a face, a square) stays optimistic with Undo and never takes it. The lint's `design-system/waited-write`
holds the count of taps that write without it (the same baseline as the sizes): a file's count may only go down.

### Toast
`ui/toast.tsx`: a plate rising from the bottom above whatever holds the screen's foot, at most 358px wide, a tag cut on a 10px slant (green with a tick when done, the quiet tag for why-not, a spinner while working), the words, and Undo on the end in the plate's ink inverted. The button says where it goes back to ("Back to the Giants", "Put it back") and takes no tap for its first half second.

### Sheets
Bottom sheets on the panel with 14px top corners, a 26px caps title with one muted line, rising 380ms; they close with a swipe down. Destructive actions go last, in red text.

### Faces and marks
- **The couch:** a square at 3px in the person's colour wearing their face (Open Peeps, drawn from their id or the bunch face they chose: src/lib/faces.ts), their picture, or their initial (`type-num`) where they chose it or the tile is under 20px (`Avatar`, `PersonTile`, `PersonFill`), always beside their name; yours ringed in the ink. The colour shows around the head, so a 30px tile still says who it is.
- **Athletes:** a round headshot, surname and jersey number, never a first name.
- **Teams:** the couch's own picture for the team when there is one, wherever a team is drawn; else our mark: its letters in block lettering standing off its colour (the owner's pick, 2026-12-28). One part draws it for the app, the party, the front page and a link's picture: `src/lib/team-look` (`Letters`, `SportMark`, `Versus`, `GameCard`; `colours.ts` for what a team stands on and wears). In the app use `TeamMark` (a square, or bare on its own field with `on`), `HalfLogo` (a field's edge) and `TeamVersus` (a game as its two teams). Never a league's logo, a team's own lettering, or letters typed on a colour by hand.
- **Two teams facing:** `facing(away, home)` first, so two blues never meet as one: one side's two colours change places, and everything drawn of that game after says the same. A team in yellow or old gold stands on its other colour and wears the yellow (yellow is the button).
- **The sport's mark** sits on the split between two teams (a football, a basketball, a baseball, a puck and stick), white, smaller than the letters: the split runs down the ball's own seam. Once a card, and not in a list that's all one league's rows. A card with it doesn't say NFL, NBA, MLB or NHL as well; a college's or a women's league keeps its name (`markSays`).
- Look at a change to any of it with `node scripts/dev-test/marks-lab-shots.js --out=<folder>` (every team, no server), `team-look-shots.js` (real pages, before and after) and `team-look-cost.js` (what it costs a page).

### Held results
A result someone hasn't chosen to see never draws: a game says "Started" and its time; a covered score is a still hatch of Raised and Panel (`held-hatch`), never a shimmer. Never blur a real face or name.

### Open items (not yet in Prime Time)
- **You in yellow:** some show screens still mark you in `chyron-line` (the board's dot and your goal line, `show/board.tsx`; your place in two tables, `league-moments.tsx`). Convert each to the white mark as its piece comes up.
- **Older corners:** panels and sheets elsewhere in the new design still carry 12 to 14px corners; square them as their piece comes up.
- **Colour transitions:** the hero's field and an answer's lift transition their background colour; the game card's way (a lit layer fading in by opacity) is the rule's form.

## Motion

Motion explains a change you just made, never delays a tap, never blocks input. Only `transform` and `opacity` animate, 120 to 600ms, on the house ease-out `cubic-bezier(.16,1,.3,1)`; nothing plays on first paint, and everything is off under `prefers-reduced-motion` with its end state shown.
- **A pick:** "Your pick" slides up out of the seam (`pt-tab-out`, 260ms); faces arrive (`roll-in`, 300ms); the saved tick settles (`chip-land`, 240ms).
- **Numbers:** a score's new digits roll up into place (`count-roll`, 200ms); the card never moves round them.
- **Bars:** a split bar draws out from the seam the first time it's in view (`scaleX`, 600ms).
- **A fold** drops its rows in (fade, 200ms); its chevron turns.
- **Taps:** anything you tap presses to 0.98 (`nd-press`, 140ms).
- **A game page:** the title plate's tag slides in from its left edge (`gp-tag-in`, 260ms); the season grid restacks after a reveal (FLIP, 420ms).
- **Sheets** rise 380ms; pushed pages slide in from the right; the hub to a show is the Tune in bumper. No bounce, confetti or emoji, and yellow never animates for decoration. Checked by `scripts/dev-test/look-motion.js` and `check-motion.js`.

## Accessibility

- 44px targets everywhere (a smaller visible part, like Take back, gets a 44px hit area); rows at least 48px.
- White type holds on every team field: `teamField` clamps lightness so any team's colour works under it; bars clamp it so a navy still reads on Night.
- Text over a show's art is 7:1 or better, icons 3:1 (`scripts/dev-test/check-header-art.js`); a control's only edge is Control Edge, 3:1.
- Picks are buttons with `aria-pressed` and a label that says what a tap does ("Your pick: the Giants. Tap to take it back."); a face is hidden from screen readers and its name is always written beside it.
- Focus is a 2px outline in the ink on picks and answers; fields switch their border to `chyron-line` with a soft halo (`--focus-halo`).
- Reduced motion turns every animation off; the state it announced still shows. A loading wait keeps the screen awake.

## Do's and Don'ts

### Do:
- **Do** give a team its field wherever it can carry a screen: its half of a matchup, a wash under its row, its colour in a split bar, an edge on its answer.
- **Do** put the show's art behind a game's title in full colour, and a tribe's colour along the foot of a castaway's photo.
- **Do** mark yours one way: the white top rule, your face ringed in the ink, "Your pick" in white caps, kept to the final.
- **Do** mark what's chosen with the `chosen` lift, and what to do now with the one yellow.
- **Do** set names in `type-caption`, numbers in `type-num`, and the screen's one lead number in `type-score`.
- **Do** lean every cut forward, at the slant its part uses.
- **Do** design at 390px first with 44px targets.
- **Do** animate only `transform` and `opacity`, for a change the person just made, and show the end state under reduced motion.
- **Do** use the show's or sport's own words (castaways, tribes, quarters, innings); the graphics are TV's, the words are the show's.

### Don't:
- **Don't** light a team's field for anything but yours: the winner is its tick and the score.
- **Don't** fill your answer, your row or a chosen option with a team's colour or white.
- **Don't** use yellow for you, a leader, a place, a chosen option or decoration, or let two things on a screen be yellow.
- **Don't** use Live Red except for live, leaving, deleting, errors and a sport's loss on the field.
- **Don't** put `type-score` in a column or a grid's square.
- **Don't** round graphics past 4px, or give a tag or a seam a straight or back-leaning edge.
- **Don't** add shadows to sections, rows, cards or fields.
- **Don't** show a league's logo for a team: the couch's own picture or our mark.
- **Don't** reveal a held result anywhere: no score, clock, record, name or tick before someone chooses to see it.
- **Don't** use `text-chyron`, `border-chyron` or a small `bg-chyron` dot (those are `chyron-line`), or hard-code shadows, scrims or tag inks.
- **Don't** use show-specific motifs (torches, tiki, jungle, tribal patterns) in shared UI.
