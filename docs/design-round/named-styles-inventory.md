# Named styles: the text roles, where each is set, and how often (2026-12-20)

The named-styles step (docs/PLAN-design-system.md steps 1 and 3, plus named roles; the user approved it 2026-12-20: "I'd take all
your recs"). The user's question that started it: "if we wanted to change the font of titles or subtitles it'd be easy, did you do
that?". Measured on `redesign` at 28913439 (the sports lane merged in), src/new, with `node scripts/design-system/type-census.js`
(every element whose class sets text, read as one signature: tag, size, weight, case, width, line height, tracking, muted) and
`node scripts/design-system/rename-tokens.js --count`.

## Where it stood

- **The face** was already one variable: `--font-sans` and `--font-heading` were both `var(--font-archivo)`.
- **Shared looks** existed for the caps (`type-caption`, 863 uses), the numbers (`type-num` 563, `type-score` 7) and, since the type
  pass, card titles (`type-head` 48), group labels (`type-label` 157) and kickers (`type-kicker` 5). None of them carried a size
  except type-head, type-label and type-kicker.
- **Sizes were hand-typed:** 5,297 `text-[Npx]` in src/new at 49 values (13px 1,404; 15px 955; 14px 820; 16px 323; 11px 238; 12px
  217; 17px 159; 12.5px 155; 13.5px 152; 22px 125 …). Five named steps existed in globals.css's @theme from the proof (badge 11,
  detail 13, body-small 14, row 15, body 16) and 59 places used them.
- **5,490 elements set text at 1,177 different combinations.** No subtitle style existed at all.

## One line to change

- **Every title's face** (every condensed cap: titles, section heads, tabs, kickers, numbers): `--font-display` in
  src/app/globals.css's `:root`, line 29. Only the page titles on art: `type-title`'s `font-family`, line 366.
- **Every subtitle's size:** `type-sub`'s `font-size: 13px`, line 426. The reading text's face: `--font-body`, line 30.

## The roles

Each row: the role, its class now (globals.css, `@utility type-*`), today's value (the dominant one, so nothing moved), where a
shared component sets it, and how many places set it by hand (ad hoc: the census's count of elements with that signature).

| Role | Class | Value (today's dominant) | Set in one shared place | Ad hoc |
|---|---|---|---|---|
| **Page title on art** | `type-title` | 900 italic condensed caps, 48px stepping to 40 and 34 by measured lines, line-height .86, word-spacing .14em | `show/game-title.tsx` GameTitleCard (the game page, Manage's game settings) | the gallery's title card (`couch/gallery-bold/parts.tsx`: the same steps but upright 800, see decision 6); 6 elements carry line-height .86 |
| **Sheet title** | `type-sheet-title` | 800 condensed caps 26px | `ui/sheet.tsx` (every sheet's `title`) | 27 more `type-caption text-[26px]` |
| **Bar title** | `type-bar-title` | 800 condensed caps 20px | `ui/bars.tsx` PageHeader; the game page's TopBar (`show/game-page-parts.tsx`, line-height 1.05 beside it) | 110 `type-caption` at 20 or 22px (bars, sub-sections, names) |
| **Section head** | `type-section` | 800 condensed caps 24px; on a page (inside `.nd`) italic 900 | `ui/parts.tsx` SectionHead (32 uses) | 22 more `h2 type-caption text-[24px]`; `.section-title` in new.css |
| **Card title** | `type-head` | 700, 17px, line-height 1.25, sentence case | the game page's Plate, PlayPlate (`sports/parts.tsx`), 45 elements in all | 30 more `17px bold/semibold` |
| **Subtitle** (the line under a title: "Start 3 each episode · most points wins") | `type-sub` | 13px, line-height 1.3 (the Plate's line) | the Plate's line; Sheet's `subtitle` (264 call sites pass one; 13px 500, line-height inherited beside it); the game title card's line (14.5px beside it); PlayPlate's line (600 beside it) | most lines under a title are written as "13px muted" by hand, indistinguishable from the small line below |
| **Row's name** | `type-row` | 600, 15px | `ui/parts.tsx` RowBody (Row, RowLink, RowButton: 78 call sites) | 221 more `15px semibold/bold` names; 77 `16px semibold/bold`; 28 at 15.5px |
| **Body** | `type-body` | 16px | none yet | 30 `16px <p>`; 199 `15px <p>` (most with `leading-snug`) |
| **The small muted line** | `type-small` | 13px (muted beside it) | RowBody's line | 1,028 elements at 13px muted; 388 at 14px muted; 109 at 13.5px; 102 at 12.5px |
| **Group label** | `type-label` | 800 normal-width caps 12px, .06em | (a class since the type pass) | 156 elements |
| **Kicker** | `type-kicker` | 800 condensed caps 11px, .08em | the game title card; reveal slides | 84 `type-caption text-[11px]` (most .06em); 26 normal-width 11px caps (the game bar's show line) |
| **Button** | `type-button` | 700, 15px, sentence case | `ui/parts.tsx` Btn and BtnLink (448 + 11 call sites) | 322 hand-made `<button>`s at 14 or 15px bold or semibold |
| **Tab** | `type-tab` | 900 italic condensed caps 16px | the game page's tab strip (`show/league-page.tsx`) | 2 more; Couch pages' and the gallery's tablists are pills in the reading layer |
| **Number in a column** | `type-num` | 800 condensed italic, tabular; **no size** (the column sets it) | (a class) | 473 elements, sized 15 to 26px (22 most) |
| **The big score** | `type-score` | 900 wide italic, tabular; no size | (a class) | 4 elements |
| **Name or tag on a picture or fill** | `type-caption` | 800 condensed caps; no size | (a class) | 863 uses at 11 to 30px |

Every role now carries its family through a variable: `--font-display` (the broadcast layer: type-title, -sheet-title, -bar-title,
-section, -tab, -kicker, -caption, -num, -score) or `--font-body` (the reading layer: type-head, -sub, -row, -small, -body, -button,
-label; and the page's default face, `font-sans`).

**How a role and a size beside it meet:** a role sets several properties, so Tailwind emits it before the single-property utilities;
a size or weight written beside a role wins. That is how a place that differs today keeps its look (the game title card's line:
`type-sub text-[14.5px]`), and those places are the scale's decisions below.

## What changed in code, and what didn't

- The shared components above moved onto their roles with today's values. Btn's own `text-[15px] font-bold` became `type-button`;
  38 callers passed `text-[14px]` or `text-[15px]` that never applied (Btn's own 15px always won the cascade), so they were taken
  out to keep Btn at 15px now that a size beside the role would win.
- **The pixel check's one catch:** five Btn callers passed Tailwind's own `text-sm` (14px and its line height). Btn's 15px used to
  win; on the role, `text-sm` won and the label shrank (the bell's "Turn on"). They now carry only the line height `text-sm` gave
  (`leading-[calc(1.25/0.875)]`), byte-identical to before. A role yields to any size beside it, Tailwind's named sizes included.
- **The lossless rename:** 3,694 hand-typed sizes became their named steps (13px → `text-detail`, 15px → `text-row`, 14px →
  `text-body-small`, 16px → `text-body`, 11px → `text-badge`), a folder per commit. 1,558 remain hand-typed at 47 values: the
  values with no step (12, 17, 12.5, 13.5, 22, 20, 14.5, 24 …), waiting on the scale's decision.
- **Left hand-typed on purpose (7):** where two sizes meet on one element and the rename would change which wins (Tailwind sorts
  every hand-typed size before every named one, and the named ones by name, not size):
  - `show/game-page-parts.tsx` 824, 826: a long number in the game table is meant to go "a step smaller to fit" (`text-[11px]`
    beside the square's `text-[12.5px]`), but the 12.5px has always won, so it never shrank. A bug, recorded; renaming would have
    fixed it silently.
  - ShowArt's fallback name (`ui/show-bar.tsx` 51, when a show has no art) is 30px, and five callers pass 11, 14 or 15px that never
    applied (`couch/person-sheet.tsx` 78, `couch/start-game.tsx` 761 and 804, `hub/streaming.tsx` 128, `welcome/first-run.tsx` 480).

## The scale's decisions (plan step 2, the user's)

Each role set at several sizes or settings today. The specimen shows one frame at 390 per option: see the report's link.

1. **The subtitle:** 13px (the Plate's line, a sheet's) or 14.5px (the game title card's line); one size for every line under a title.
2. **The small muted line:** 12.5, 13, 13.5 and 14px today (1,627 elements); one size, likely 13.
3. **A row's name:** 15px (RowBody, 221 by hand) or 16px (77 by hand); 15.5px (28) goes either way.
4. **The section head in a sheet:** upright 800 (a sheet is outside the page's `.nd`) or italic 900 like on a page (DESIGN.md says
   italic).
5. **The bar title:** 20px (both bars today) or DESIGN.md's 22px.
6. **The page title on art:** the game page's italic 900 or the gallery's upright 800 (same steps).
7. **The kicker:** one setting (11px .08em condensed, `type-kicker`) for the 84 condensed 11px caps at .06em and the game bar's
   normal-width line.
8. **Small buttons:** 38 desk, backstage and chat buttons asked for 14px and render 15px; keep 15 (and drop the ask) or make a
   small button step.
9. **Numbers in a column:** `type-num` at 15 to 26px; a small, middle and large step (say 15, 22, 26) or sized by its slot.
10. **Body:** 15px with `leading-snug` (199) against 16px (30); DESIGN.md says 16.
11. **Reading-layer line heights** the roles leave to the parent today (type-row, type-small, type-body): set them in the role
    (DESIGN.md's row 1.3, body 1.5), which moves the places that inherit something else.
12. **The game table's long number** (the bug above): let it shrink to 11px as intended.

**Settled (the user, 2026-12-20: "take your recommendations on all 12"; BACKLOG 601).** Applied in one commit (7e442cba): the roles'
values in globals.css, the hand-typed places moved by `scripts/design-system/apply-scale.js` (intrinsic elements only: 84 kickers, 287
numbers, 493 small lines, 133 row names, 87 body paragraphs), the ratchet pruned. Each, as done:

1. Subtitle 14px (`type-sub`); the title card's 14.5px override dropped. 2. The small line 13px (`type-small` line-height 1.35): muted
   12.5 and 13.5px lines to 13; a muted 14px line to 13 unless it sits right under a title (then it's a subtitle at 14). 3. A row's
   name 15px (`type-row` line-height 1.3): 15.5px names and 16px semibold or bold `<b>`/`<span>` names. 4. A sheet's caps italic:
   `type-sheet-title` and `type-section` 900 italic everywhere, `h2.type-caption` and `.section-title` no longer only inside `.nd`. 5.
   The bar title stays 20px; DESIGN.md corrected. 6. The gallery's title card is `type-title` (italic 900). 7. Every condensed 11px cap
   is `type-kicker` (.08em), the game bar's show line too. 8. Small buttons stay 15px (the asks were dropped in the rename). 9.
   Numbers by slot: `text-num-row` 15, `text-num` 22, `text-num-lead` 26 for `type-num` at 14 to 28px (12 and 13px follow their
   line; 30px up is a score). 10. Body 16px, line-height 1.45: a 15px `leading-snug` `<p>` is `type-body`. 11. Line heights in the
   roles (row 1.3, small 1.35, body 1.45). 12. The game table's long number shrinks to 11px (game-page-parts.tsx `fit`).

Left as they were: components' own sizes where a caller passes one (the rule skips them: a step beside a component's own size can
change which wins); ShowArt's fallback name (30px whatever the caller asks: the second bug, still open in BACKLOG 601).
