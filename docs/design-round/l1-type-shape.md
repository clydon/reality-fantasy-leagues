# Lane 1's cards, type roles: Impeccable (typeset, then critique), 2026-12-20: the build spec

From [l1-type-intent.md](l1-type-intent.md) (rank) and [l1-type-pfd.md](l1-type-pfd.md) (what's seen first). Operate mode, Prime Time,
390 first. One rule under all of it: **a part's type follows its rank. Caps are the chrome and the display; everything inside a card is
read in normal width.** A card's title is never set as a section heading. Archivo stays the one family; nothing new loads.

## (a) The roles

| Role | One setting | Utility | Where |
|---|---|---|---|
| Page title | condensed 900 italic caps, 36/32/28 measured, lh .86, word-spacing .14em | `type-caption font-black italic` | the game's name on its page (unchanged) |
| Kicker | condensed 800 caps 11 px, 0.08em, lh 1; the ink over art, muted on a slide | **`type-kicker`** (new) | over the page title; over a reveal slide's headline |
| Section head | condensed 900 italic caps 24 px (19 a sub-section) | `h2.type-caption` (new.css) | on the ground between cards only: Tonight's Stats; never inside a panel |
| Headline | condensed 800 **upright** caps, lh .95, balanced; 40 px on a full-screen slide (the winner's 48/40/34 measured), 30 px in a card (26 past 18 letters) | `type-caption` | one per card or slide, in its title's place, when its news is words: "UP TO 2ND", "JORDAN WON", "YOUR SEASON". Never italic: the slant is what keeps it apart from the title |
| Card title | normal width 700, 17 px, sentence case, lh 1.25; its aside 13 px 700 muted, baseline, at the right | **`type-head`** (new) | every panel's head (Before, Finale, MineHead, FinalePanel, waivers, the draft), end slides 2 and 3, Tonight's game card, the Games tab card |
| Row | title 16 px 600 ("You" 800); its line 13.5 px 400 muted | | the lineup, Who's in, the Games sheet, the reveal's Your season |
| Name under a face | 13 px 600 | | the Before card's faces, the podium, the reveal's chips |
| Table cell | the name 15 px 600 beside `type-num` cells, no second line | | the reveal's ladder, Tonight's opened standings |
| Label | normal width 800 caps 12 px, 0.06em, lh 1.2, muted | **`type-label`** (new) | names a group of rows inside a card: Starting, Bench, Went home, Standings after Episode 5, Not in yet |
| Tab | condensed 900 italic caps 16 px | `type-caption font-black italic` | the page's tab strip (unchanged) |
| Button | 15 px 700 sentence case | `Btn` | every button, `Btn` or hand-rolled |
| Small action | normal width 800 italic caps 12.5 px, 0.04em | | Swap, Start, Cancel (unchanged) |
| Number | `type-num`: 24 a game's place (`PlaceChip`), 17 a table cell; `type-score` the one big number | | unchanged |

What changes from DESIGN.md: two names for what was implicit (Card title, Label) and a Headline role for the reveal's caps lead;
the Tab label (11 px "Your pick") stays the tag on a field. The Three Voices Rule holds: caps say who and frame the page, italic says
how many (and, as DESIGN.md already has it, heads the page's sections and tabs), normal width says everything read in a card.

**Add to `src/app/globals.css`**, after `@utility type-caption`:

```css
/* Type roles (DESIGN.md, Typography): a card's title, read in normal width; never section-heading caps inside a panel. */
@utility type-head { font-size: 17px; font-weight: 700; line-height: 1.25; }
/* A group's name inside a card ("Starting", "Bench"): normal-width small caps; the caller sets the colour (muted). */
@utility type-label { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; line-height: 1.2; }
/* A kicker over a display line (the title card's, a reveal slide's): condensed small caps. */
@utility type-kicker { font-stretch: 62%; font-weight: 800; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; line-height: 1; }
```

## (b) The exact changes (find → replace)

**src/new/show/life-cards.tsx**
1. `const HEAD = "type-caption text-[19px] font-black italic uppercase leading-none tracking-[0.01em]";` → `const HEAD = "type-head";` (the Before and Finale cards' `<h2>`; with no `type-caption` new.css no longer italicises it).
2. Before's aside `"flex-none text-[13px] font-semibold text-muted-foreground"` → `"flex-none text-[13px] font-bold text-muted-foreground"`.
3. Finale's sentence `"mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[17px] font-semibold"` → `"mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[16px]"`; in `Inline`, `"inline-flex items-center gap-1.5 whitespace-nowrap align-middle"` → add ` font-semibold`.
4. WhoIsInTab: `` `block truncate text-[15px] ${you ? `` → `` `block truncate text-[16px] ${you ? ``; `"text-[12.5px] text-muted-foreground">Computer player` → `"block text-[13.5px] text-muted-foreground">Computer player`; `"mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground"` → `"type-label mb-2 mt-5 text-muted-foreground"`; `"truncate text-[15px]">{p.name}` → `"truncate text-[16px]">{p.name}`.
5. Before's move button `"... h-11 w-full rounded-[3px] bg-chyron px-4 text-[15px] font-extrabold ..."` → `font-bold`.

**src/new/show/league-page.tsx**
6. `MineHead`: `<b className="min-w-0 text-[17px]">` … `</b>` → `<h2 className="type-head min-w-0">` … `</h2>` (a card's title is a heading).
7. Panel titles, all 7: `<b className="block text-[17px]">` → `<b className="type-head block">`.
8. Labels, 6 (Starting, Bench, Went home, Your picks so far, Still standing, The couch's nights): `text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground` → `type-label text-muted-foreground` (keep each margin). Not the "Won" tag beside "You beat the bot": that is a badge.
9. The lineup row: `"block max-w-full truncate text-left text-[15.5px] font-bold"` → `text-[16px] font-semibold`; its line `<small className="text-[12.5px] text-muted-foreground">{c.left ?` → `text-[13.5px]`.
10. Buttons: edit and save lineup `text-[16px] font-extrabold` → `text-[15px] font-bold` (2).

**src/new/show/league-moments.tsx**
11. FinalePanel and the head at about line 1716: `<b className="min-w-0 text-[17px]">` → `<b className="type-head min-w-0">` (2). The draft tab: `<b className="min-w-0 text-[19px]">` → `<b className="type-head min-w-0">`.
12. YourSeason's head: `<b className="block text-[17px]">{b}</b>` → `<b className="type-head block">{b}</b>`. Waiver titles, all 5: `className="block text-[17px] leading-tight"` → `className="type-head block"`.
13. SeasonBest: `<p className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">The season&apos;s best</p>` → `<h3 className={inCard ? "type-head mb-2.5" : "type-label mb-2 text-muted-foreground"}>The season&apos;s best</h3>` (the end card's title; a label in the Final tab).
14. Labels, 5 more (Your season picks, Free agency since, Your team, the blind draft's, the slots): `text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground` → `type-label text-muted-foreground`; the h3 `"mb-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground"` → `"type-label mb-2 text-muted-foreground"`.
15. Buttons, 5 (waiver claim ×4, draft pick): `text-[17px] font-extrabold` → `text-[15px] font-bold`.

**src/new/show/board.tsx**
16. BoardCard's name `"type-caption min-w-0 flex-1 truncate text-[15.5px] leading-tight"` → `"type-head min-w-0 flex-1 truncate"`; GameCard's (the Games tab) `"type-caption min-w-0 truncate text-[22px] leading-tight"` → `"type-head min-w-0 truncate"`. (The fact line stays 13.5 px muted: a row's line.)
17. The opened card's headings, both: `text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground` → `type-label text-muted-foreground`.

**src/new/show/reveal-slides.tsx**
18. Kicker: `"mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground"` → `"type-kicker mb-3 flex items-center gap-2 text-muted-foreground"`.
19. YourSeasonSlide's kicker `"type-caption mb-3 block text-[15px] tracking-[0.06em] text-muted-foreground"` → `"type-kicker mb-3 block text-muted-foreground"`.
20. Headlines: GameSlide's `type-caption block text-[40px] leading-[0.95]` and YourSeasonSlide's `"type-caption block text-[40px] leading-[0.95]"` → add `[text-wrap:balance]`. WinnerSlide (the reveal's and `inCard`): no change; it is the Headline as specified.
21. GameSlide's chip names `"w-full truncate text-center text-[12.5px] font-semibold"` → `text-[13px]` (both).

**Elsewhere**
22. `src/new/show/game-title.tsx` kicker `"type-caption truncate text-[11px] tracking-[0.08em] text-foreground"` → `"type-kicker truncate text-foreground"` (no visual change).
23. `src/new/couch/start-game.tsx` `SectionHead`: `"mb-0.5 mt-4 text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground first:mt-1"` → `"type-label mb-0.5 mt-4 text-muted-foreground first:mt-1"`. YourGames rows: no change (16 px 600, 13.5 px line).
24. `src/new/show/night.tsx`, all 3 ("Your games after", "The couch's games after", the one under them): `text-[12px] font-bold uppercase tracking-[.08em] text-muted-foreground` → `type-label text-muted-foreground`.

24 changes in 9 files, about 50 class edits, about 20 of them swaps to the new utilities that change nothing on screen. Check at 390:
wip5 before, final, end, archived (both seats), wip mid-alex (Tonight closed, opened), wip4's reveal; tsc and eslint only.

## (c) Where the skills disagreed

- **Tonight's game name (caps, as l1-views-shape §1 set it, or the card title).** Impeccable's craft case for caps: condensed fits more
  of a long name, and caps scan as identity down a list. Intent owns rank: the game card is a card, and the Games sheet names the same
  game in sentence case a tap away. **Intent wins: the card title.** Impeccable keeps its part: the name cuts at its end with the place
  chip pinned, never wraps. It reverses an approved line, so it goes to the user on the renders.
- **One small-caps form or two.** PFD: two near-identical small caps read as a mistake. Intent: a kicker (inside a display lockup) and
  a label (inside a card) are different ranks. **Intent wins on rank; Impeccable on width:** the label is normal width (legible at 12 px
  in a card), the kicker condensed (it matches the display line it sits on). They never share a group, which answers PFD's concern.
- **The end card's first slide.** PFD: the faces lead a card and its title only names it. Intent: slide 1's news is words, so its
  headline is its title. PFD's own exception (unless it is the card's headline) settles it: **one headline, upright, 30 px.**
  Impeccable flagged 30 against the 36 px title as a near-miss; PFD owns what's noticed first, and the result should be noticed right
  after the name. Impeccable keeps the slant rule (never italic).
- **The finale's sentence.** PFD: smaller than its title so the title leads. Impeccable: not under the 16 px body floor. **16 px 400,
  names 600.**

## (d) For DESIGN.md's Typography section

> **Type roles (lane 1, 2026-12-20).** A part's type follows its rank, never its component. Caps are the chrome and the display: the
> title card, a section heading on the ground, the tabs, a small action, and one **Headline** a card or slide may lead with when its
> news is words ("UP TO 2ND", "JORDAN WON": `type-caption` upright, 40 px on a full-screen slide, 30 in a card, never italic).
> Everything inside a card reads in normal width: a **Card title** is `type-head` (17 px 700, sentence case, its aside 13 px 700 muted),
> never section-heading caps inside a panel; a row's title 16 px 600 over a 13.5 px muted line; a name under a face 13 px 600; a
> button 15 px 700. Small caps take the voice of what they head: a **Label** (`type-label`, 12 px 800, 0.06em, muted) names a group
> of rows in a card; a **Kicker** (`type-kicker`, condensed 11 px, 0.08em) sits over a display line.

## (e) The sports lane

Yes, the same rule applies: a grep of `src/new/sports/` finds 31 card heads in condensed caps at six sizes (15 to 22 px) and small
labels in eight settings (11 to 12.5 px, 0.04 to 0.12em). A team's name on its field stays Team name caps; the rest takes these roles
in the sports lane's own piece.

## Critique (Impeccable's lens on the system above)

⚠️ DEGRADED: single-context (a lens on a spec, no render of the proposal yet; no servers in this lane). Detector, `--scope type` on the
eight files: clean (it reads no arbitrary Tailwind sizes, so it can't see this drift: a floor, not proof).
- **Specificity:** still Prime Time: the title over the art, the italic tabs, the faces, the italic figures and the reveal's caps
  headlines carry the broadcast; the cards stop impersonating them. Consistency and standards 1 → 3 of 4; aesthetic and minimalist 2 → 3.
- **Holds:** adjacent roles differ on two axes (17/700 title, 16/600 row, 15/700 button inside a fill); the lineup's names at 15.5/700
  were the near-miss under a 17/700 title, now gone. Card titles become headings for a screen reader.
- **Check on the renders:** (1) a long game name at 28 px title over a 30 px end headline: the headline outranks the name, which is
  right at the end but must still look intended; (2) Tonight's board in sentence case beside the Up next card's caps "EPISODE 6": the
  game cards should read as content under it; (3) the Before card at 17 px may look quiet in Prime Time: its faces and three pictures
  must carry it, and if the user wants more, the answer is a Headline, not section caps.
- Questions skipped: 1 named choice (Tonight's game name) goes to the user through the main session with the renders.
