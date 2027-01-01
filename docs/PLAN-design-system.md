# Design system: one place for every style, parts Claude can find, a structure that holds

> **Status (December 31, 2026):** the named sizes and the check that holds them are live with the redesign (release 1, December 21). Radius and control heights and steps 4 to 10 aren't begun.

*Before that:* **Status (2026-12-20):** steps 1 (text sizes) and 3 (the text-size ratchet) done on `redesign`, with named roles (the user approved
the named-styles step 2026-12-20: "I'd take all your recs"; docs/design-round/named-styles-inventory.md): every text role is one
class in globals.css carrying its whole look and its face through `--font-display` / `--font-body`; the shared components set their
titles, subtitles, card titles, rows and buttons with them; 3,694 hand-typed sizes renamed to their steps (5,297 → 1,558 in src/new),
pixel-identical; a new hand-typed size fails the lint. Step 2 (the scale) waits on the user with its specimen. Radius and control
heights (the rest of step 1) and steps 4 to 10 are still to do. Each step below is its own session-sized piece with its own commit;
nothing here is a rewrite.

## Why (the user, 2026-12-07)

"I'm starting to feel like our app is becoming a messy web of UIs where it's difficult for us to make a change in one place that
should actually have a style that reverberates to the entire style." The goals: easier UI/UX design and changes made through Claude,
an organization the AI can understand, free and open source, and long-term maintenance, testing and UI/UX updates. Features will go
through post-change requirements that include keeping the component workshop current (the user's own idea, step 4).

What the code shows (src/new, 232 screen files, measured 2026-12-07):

| What | Hand-typed | Distinct values |
|---|---|---|
| Text sizes (`text-[13px]`) | 4,698 uses | 49 (13px 1,331; 15px 857; 14px 760; 16px 269; 12px 200; 11px 179; 17px 142; 12.5px 128 …) |
| Corner radii (`rounded-[3px]`) | 1,934 uses | 21 (3px 819; 4px 499; 2px 222; 6px 91 …) |
| Heights (`h-[52px]`) | 593 uses | 75 |
| Spacing (`gap-[7px]`, `px-[22px]`) | 410 uses | 33 |
| Colours in classes (`bg-[#…]`) | 84 uses | |
| Buttons | 1,134 written by hand | against 419 uses of the shared `Btn` |

And the structure: `src/new/data.ts` is 2,953 lines with 314 exports, imported by 198 files (so every part reaches most of the
app: the game card's first Storybook load compiled most of it); screen files run to 1,500–2,234 lines (watch-along.tsx,
gallery-bold/bold-sheet.tsx, league-moments.tsx, draft.tsx, show/league-page.tsx), each mixing data, rules and layout.

## Decided

- **The stack stays** (Next.js, React, Tailwind v4, TanStack Query, Postgres). The mess is organization inside it, not the
  framework; a rewrite would risk the three real leagues and throw away 305 test files and the walkthroughs. Everything here is
  incremental and ships alongside features.
- **Tokens, a lint rule and fewer components fix the spread; Storybook shows and checks it.** Considered and set aside for this:
  Penpot, Figma and FigCraft (a canvas is a copy of the app, and changing it changes no code), Onlook (for editing by hand, which
  the user doesn't want), Chromatic (paid past a free tier; Playwright screenshots do the same check), Claude Design's sync
  (hosted, closed). A canvas may come back later for exploring ideas, fed from the same tokens.
- **Storybook is a catalogue of shared parts, not pages.** About 30–50 components (primitives and shared parts). Pages stay in the
  Atlas, the bench and the walkthroughs, with real data. Storybook is dev-only and free; an exit test (below) decides whether it
  stays.
- **Order: story before refactor, one component at a time.** Never "everything into Storybook first": stories of parts about to
  be merged are wasted, and stories of messy parts record the mess.
- **Real renders at 390 stay the final judge.** Storybook builds with Vite, the app with Turbopack; fonts load differently there
  and server components don't render. A story is the working view; the screenshot story's verdict frames are the app.
- **The rules hold:** no merges or deploys on a Wednesday; production data is never touched; every visible change reaches the
  user as a before/after screenshot story and waits for their look (docs/DESIGN-PROCESS.md); lossless steps need no story, only
  the pixel check.

## The shape we're moving to

Five layers, imports pointing one way (a light form of Feature-Sliced Design):

1. **Tokens** (`src/app/globals.css` `@theme`): named steps for type, radius, control heights, spacing and colour. Defined once.
2. **Primitives** (`src/new/ui/`): button, sheet, row, chip, toast, checkbox, the held cover's hatch. Take props, fetch nothing.
3. **Shared parts** (a feature's `parts/` folder, e.g. `src/new/sports/parts/`): game card, held cover, team mark, standings row,
   nameplate. Take plain props, fetch nothing, so a story and a test need no data layer.
4. **Features** (`src/new/<feature>/`: sports, show, couch, settings, desk …): own their data hooks
   (`src/new/<feature>/data.ts`, split out of today's `src/new/data.ts`) with types kept apart from fetching.
5. **Screens** (`src/new/screens/`, a feature's page files): thin. They fetch and assemble parts.

A part never imports a screen or a data hook; a primitive never imports a feature. The boundary lint rule (step 6) enforces it.

## The steps

Each: what it does, how it's checked, its size, and whether the user sees a change.

### 0. The proof (done 2026-12-07, branch `design-system-proof`)

Story: https://claude.ai/artifact/YbhmVSMTQNdv27wAF4vPYP. The type steps in `@theme` (`badge` 11, `detail` 13, `body-small` 14, `row`
15, `body` 16); `Btn`, `Sheet`, `toast`, `GameCard` and `ShowScore` moved onto them (same values); Storybook 10.6.6 with the MCP
add-on (`npm run storybook`, `scripts/storybook.js`); `.storybook/cjs-source.ts` (our CommonJS under src/, Storybook only);
direction B of the spoiler shield built as `src/new/sports/shield.tsx` and `GameCard`'s opt-in `shield` prop (on no page);
stories for the foundations, the game card and the shield; `scripts/dev-test/shoot-storybook.js` and `check-shield-stories.js`.
Proven: a token edit reaches every story at once; Claude reads components, props and stories over MCP. Found: the Windows drive
letter (fixed in the launcher), the 76 CommonJS files (the translator), a 2.5-minute first open (the data.ts tangle, step 5).

Committed on branch `design-system-proof` (2026-12-07, the user: "commit the plan and the story book baseline wherever it makes
sense for the time being"); the plan and the spoiler shield's docs also on master. Choose was dropped from the shield the same day.
**Next:** step 1, when the user picks this up; the branch rebased onto master first (its docs commit is already there, so the
rebase drops it), then merged (the real app is unchanged: same sizes, an unused prop).

### 1. Lossless rename: hand-typed values to named steps where the value is identical

A codemod (`scripts/design-system/rename-tokens.js`, reusable, dry-run by default) rewrites exact matches only: `text-[13px]` →
`text-detail`, and so on for the steps that exist. Then radius and control heights get their own named steps for the values that
dominate (radius 2/3/4/6 px; the 40/44/52 px control heights), and the same rename. Values without a step stay hand-typed for now.

- **Check:** pixel-identical. Every page the Atlas situations and the walkthrough worlds reach, shot before and after at 390 in
  Night and Studio, compared pixel by pixel (a small `scripts/dev-test/pixel-diff.js`); any difference is a bug in the codemod.
  Plus `tsc`, `eslint`, `npm test`.
- **User sees:** nothing on screen; a short note with the counts moved.
- **Size:** one session (type), one more (radius and heights). In slices by folder, each its own commit.
- **Done for type (2026-12-20):** `scripts/design-system/rename-tokens.js` (dry run by default; it also finds every element where
  two sizes meet and the rename would change which wins, since Tailwind emits every hand-typed size before every named one and the
  named ones by name: those stay hand-typed, 7 places, listed in the inventory). The shared components moved onto named roles first
  (the roles: DESIGN.md, Typography, "Named styles"). Checked with `scripts/dev-test/pixel-diff.js` on the game-types and
  redesign-map worlds' frames, before and after. Radius and heights not started.

### 2. Name the rest of the scale (a decision for the user, no code yet)

A table of every remaining hand-typed value with its proposed step (12.5px → 13 `detail`? 17px → 16 `body` or a new step?), drawn
from DESIGN.md's typography and what the screens use most, rendered as a type specimen in Storybook so the choice is seen, not read.
Includes whether `row` (15px, the second most-used size, missing from DESIGN.md) keeps its name. DESIGN.md is updated to match.

- **User sees:** the specimen and the table, and decides. **Size:** part of a session.

### 3. The lint rule: no new hand-typed styles (a ratchet)

An ESLint rule over `src/new` flags arbitrary text sizes, radii, heights, spacing and colours in class names, naming the nearest
step. It starts as a **ratchet**: today's count per file is the baseline (`scripts/design-system/style-baseline.json`), a file may
only go down, and a new file starts at zero. The gate fails when a count rises. Allowed with a reason in a comment where a value is
truly one-off (a chart's geometry).

- **Check:** the gate (`npm run lint`) on the branch; a deliberate violation in a scratch file fails it.
- **Size:** one session. **User sees:** nothing.
- **Done for text sizes (2026-12-20):** the rule is `design-system/no-hand-typed-size` (`scripts/design-system/eslint-plugin.mjs`,
  naming the step or role to use); the baseline is ESLint's own suppressions file, `scripts/design-system/style-baseline.json`, read
  by `npm run lint`. A file's count rising fails; a count going down fails too until `npm run lint:styles-prune` lowers the baseline
  (commit it with the change), so it only ever goes down. Radii, heights, spacing and colours are still to add.

### 4. Post-change requirements (the user's idea) and their check

Added to AGENTS.md beside "When the engine changes, review its screens", once the user approves the wording:

> **When a shared part changes:** its story is updated (or written, for a new shared part) for the states the change touches;
> every story is re-shot (`node scripts/dev-test/shoot-storybook.js`); the round's screenshot story carries the touched parts'
> before and after; the style ratchet passes.

Enforced by `scripts/dev-test/check-stories.js` in the gate: it **warns** when a file under `src/new/ui/` or a `parts/` folder
changed on the branch and its `*.stories.tsx` didn't, and **fails** when any story stops rendering (it shoots each and reads page
errors). A requirement nobody checks erodes; this one is checked.

- **Size:** one session. **User sees:** the AGENTS.md wording, to approve.

### 5. Split `src/new/data.ts` by feature

Moves only: each hook and type to its feature's `data.ts` (`src/new/sports/data.ts`, `src/new/show/data.ts`, …), types in a
`types.ts` beside it so a part can import a type without the fetching. `src/new/data.ts` stays as a re-export barrel while
importers move over a few at a time, then goes. No logic changes.

- **Check:** `tsc`, `eslint`, `npm test`, the walkthroughs' default worlds; Storybook's cold start timed before and after (it
  should drop well under the proof's 2.5 minutes).
- **Size:** two or three sessions. **User sees:** nothing.

### 6. The layers and the boundary rule

`eslint-plugin-boundaries` (MIT) with the five layers above; a `parts/` folder made in each feature that has shared parts. Starts as
warnings with a baseline (like step 3), so it records the current tangle without blocking work, and tightens per folder as areas
are cleaned.

- **Size:** one session to set up. **User sees:** nothing.

### 7. Shared parts, one at a time: story, then refactor

The main loop, run inside normal rounds or as its own sessions, most-used first: the button (the 1,134 hand-written ones onto
`Btn`, or a second primitive where `Btn` doesn't fit), rows, cards, sheet heads, chips and tags, team marks and nameplates, the
held cover. For each:

1. **Story first:** how it looks today, every state that matters (empty, long name, held, live, final, a 30-episode season), Night
   and Studio.
2. **Refactor:** onto the named steps; data out (props in); a near-twin merged into it, each pair shown to the user before merging
   (the near-twin scan's rule, BACKLOG's tabled pairs).
3. **Compare:** the story before and after, plus the pages that use it in the Atlas at 390; visible changes go in the round's
   screenshot story.

- **Size:** a few parts a session. **User sees:** each merge pair, and the before/after when something visibly changes.

### 8. The visible consolidation: 49 sizes to about 8

Applies step 2's table: the remaining hand-typed values become their chosen steps. This is the step that changes how screens look
(12.5px becomes 13px, and so on), so it runs in slices by area, each with its screenshot story and the user's look, never on a
Wednesday. Stories exist for the shared parts by now, so each slice shows every part it touched at once.

- **Size:** several sessions. **User sees:** every slice.

### 9. Big screens slimmed as they're touched

No screen is rewritten for its own sake. When a round works in one of the 1,500–2,234-line files, it leaves it smaller: its parts
pulled into `parts/` with stories, its data into the feature's hooks. The boundary rule's warnings for that file go down.

### 10. Storybook for Claude (waits on the user)

Storybook's MCP server added to the project's `.mcp.json`, so every session can look components up while Storybook runs. A standing
configuration change, so the user decides.

## Separately, later: the engine's old-style modules

The 76 CommonJS files under `src/lib` (the formats, `state-logic.js`, `moments.js`, `push-core.js` …) can become ES modules: Node 24
can require() them, so the hourly jobs and the 171 scripts that load them keep working if each keeps its export names. It's engine
work, not design work, and gets its own plan (`docs/PLAN-esm-engine.md`). Its known hurdles: circular requires among the formats
(Node refuses some cycles of ES modules loaded by require(), so they're untangled first), `state-logic.js`'s browser-and-node
hybrid, and the production VM's Node version (checked first; it must be 22.12 or newer). Small batches, the full test suite after
each. Until then `.storybook/cjs-source.ts` covers Storybook.

## The exit test for Storybook

After two or three design rounds with it: if stories aren't being kept current, Claude isn't looking components up in it, and the
user isn't tapping through stories in reviews, it's removed (dev-only: nothing ships with it). The tokens, the ratchet, the data
split and the layers stay regardless; they don't depend on it.

## Waiting on the user

1. When to pick this up, and merge the proof branch (step 0).
2. Approve the post-change requirement's wording for AGENTS.md (step 4).
3. Decide the remaining scale when its specimen is ready (step 2), including `row`.
4. Each near-twin merge pair (step 7) and each visible slice (step 8).
5. Whether Storybook's MCP goes into `.mcp.json` (step 10).
6. Separately: the spoiler shield's direction (A, B or C) and its four questions (BACKLOG 427). Direction B's parts exist from
   the proof either way; nothing is on a page until that's decided.
