# Generated visual asset library

> **Status (2026-11-19): Reference.** Still how generated assets are kept. One path moved: the gallery's stand-in icons are in src/new/couch/gallery-bold/icons.tsx.

Generated study images are saved as versioned project assets so implementation reuses the approved pixels. Do not regenerate an image simply to transfer a study into the app. A deliberate visual change should produce a new version while retaining the previous one.

| Asset | Purpose | Stable application URL |
| --- | --- | --- |
| [Island night](../public/art/generated/island-night-v1.png) | Original atmospheric alternative around the show's real data | `/art/generated/island-night-v1.png` |
| [Football night](../public/art/generated/football-night-v1.png) | Generic NFL/football viewing atmosphere; no claim about a specific venue | `/art/generated/football-night-v1.png` |
| [Event night](../public/art/generated/event-night-v1.png) | Neutral fallback without a sport-specific field or equipment | `/art/generated/event-night-v1.png` |
| [TV companion](../public/art/generated/tv-companion-v1.png) | Original decorative illustration for a future TV Guide treatment; saved pending page review | `/art/generated/tv-companion-v1.png` |

All four are 1024 × 1024 PNGs, generated through Nano Banana MCP using `gemini-2.5-flash-image` on 2026-11-10. They remain candidates until the user selects a direction; saving them does not approve every proposed layout. The first three images were copied byte for byte from the successful study generation, without another provider call or image transformation. The TV companion was generated separately for a distinct decorative role and saved directly into this library; it does not replace functional vector icons.

## What a link shows in a text (December 27, 2026)

Drawn by `node scripts/play/link-cards.js` from the app's own type, faces and chips: `src/play/link.jpg` (a link to /play) and `rooms/src/cards.bin` with `cards.json` (a link to a room: every team's band,
packed so the rooms' Worker can set any two together; [PLAN-guests.md](PLAN-guests.md), "The link's picture"). `--look=<dir>` draws a few of them, and how they come in a text, and writes neither. Team
names, letters and colours as ESPN has them (`scripts/play/teams.json`), never a league's logo; the faces are made up. Run it again after changing a chip, a face or the type, and put the Worker up.

## Everyone's faces: drawn in code (December 2026)

A person's face is no picture at all: `src/lib/face` draws it as an SVG from four words and a color, on the phone. Our own drawing, nobody's licence. To see every
part on every base after changing one: `node scripts/dev-test/faces-grid.js tops|eyes|mouths|dealt|robots|colors|cast` (seconds, no browser). The parts' names are kept with people's faces, so one is added and never renamed,
and `faces.ts` DEALT, what somebody who never made one can be dealt, is never changed at all: it would change their face.

## The animals before them: Fluent Emoji Flat (release 1.3, out of the app since)

Kept for pages still open on somebody's phone, and the design labs drawn with them; when they can go is in [DEAD-CODE.md](DEAD-CODE.md). People's default faces were 50 animals and a robot from Microsoft's
[Fluent Emoji](https://github.com/microsoft/fluentui-emoji), **Flat** style. They're **source assets, not generated**: each SVG is
the repo's `assets/<Name>/Flat/<name>_flat.svg` from its `main` branch, fetched 2026-12-21, with its bytes unchanged and only the file
renamed (`Dog face` is `dog.svg`, `Front-facing baby chick` is `chick.svg`, `Spouting whale` is `whale.svg`, `Tropical fish` is
`fish.svg`, `Lady beetle` is `ladybug.svg`, `Honeybee` is `bee.svg`, `Polar bear` is `polar-bear.svg`; the others keep their names).
- **Licence:** MIT, Copyright (c) Microsoft Corporation. The full text is beside them in
  [public/art/faces/animals-v1/LICENSE.txt](../public/art/faces/animals-v1/LICENSE.txt).
- **Where:** `public/art/faces/animals-v1/`, served with a year's immutable cache (next.config.ts). A new set is a new folder.
- **The robot** is a computer player's face only. No person can wear it.
- **Left out:** the side-on and thin ones that don't read at 30 px (lizard, swan, kangaroo, camel, deer, goat and the like). The user's
  words: "go with Fluent Flat animals. If there's only a set number of options make sure the UI doesn't repeat them".

## League art (band crops)

A league's band in Your shows and its page's bar wear a 16:9 crop of a generated photo (docs/design-round/league-art-spec.md;
`src/lib/sports/league-art.ts`): `public/art/generated/league/<id>-wide.webp`, made by `scripts/league-art-derive.js` (a 576-row strip
where the sport is, its exposure lifted so it reads under a band's dark fade, WebP; each a derived manifest entry, no provider
call). In use: Football night as "Under the lights" (football) and Event night as "Arena" (any league). Event night's source has
"#16141d" rendered into its bottom-left corner (a generation artifact), so its strip stays above it. The next sports' photos wait on
Gemini's billing (403, outstanding balance, 2026-11-23); their prompts are ready in `docs/design-round/league-art-photo-jobs.json`.

The [manifest](../public/art/generated/manifest.json) records full prompts, model/server provenance, dimensions, SHA-256 hashes and file sizes. It contains no credentials or private user data. These files are eligible for normal version control; unlike the ignored `captures/` directory, they travel with the project when committed.

Real show key art, cast photos and team logos are distinct source assets. Keep their source and attribution records separate from generated atmosphere; do not regenerate identities or factual graphics. The review's public source URLs remain in its local `media-sources.json`.

## Start a game's pictograms (pending)

Round 2 of the Start-a-game redo (2026-11-18) needs one solid pictogram per base (56 on a show, five a sport's own). nano-banana
couldn't generate them that day (the MCP server's key didn't expand, and the Gemini account's billing was paused), so the gallery draws
vector stand-ins in `src/new/couch/gallery/icons.tsx`. The user is making the sheets from the brief in that session (seven 3×3 sheets,
black on white, an id per cell); once they arrive, each cell is sliced, turned into a mask, and saved as
`public/art/generated/gallery-icons/v1/<id>.png` with an entry in the manifest (the prompt, the source, size and SHA-256).
**2026-12-07, the redesign through nano-banana (blocked twice over).** The user asked for the gallery's pictograms (the 62 in
[create-a-game-art.md](design-round/create-a-game-art.md)) redrawn through nano-banana after an SVG redraw elsewhere didn't land.
- The MCP server starts with the literal `${GEMINI_API_KEY}` (its status shows `${GEMI...KEY}`; Google answers API_KEY_INVALID): the key
  lives in `.claude/settings.local.json`'s env, which reaches tool shells but not the MCP launch. Fix: the key as a Windows user
  environment variable (never in the committed `.mcp.json`), then restart Claude Code.
- The key itself is valid (the models list answers), so `scripts/gen-icon-sheet.js` makes the server's same call from the shell.
- Every image model then answers 429 RESOURCE_EXHAUSTED (gemini-3.1-flash-image, gemini-3-pro-image, gemini-2.5-flash-image,
  gemini-3.1-flash-lite-image): the project has no image quota (billing). Nothing was generated or spent.
- Ready when billing is: a pilot 3x3 sheet of nine (`design-round/create-a-game-icon-pilot-prompt.txt`) on both flash and pro, for the
  user to pick a style; then six more sheets in that style; each cell sliced, made a mask, saved as
  `public/art/generated/gallery-icons/v1/<id>.png` with its manifest entry.

