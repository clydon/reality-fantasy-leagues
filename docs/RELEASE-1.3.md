# Release 1.3: faces

The cut is `release-prep` at its last commit: release 1.2 as released (641675c3, with HOSTING 374a1845), then release prep's commits
below. The release itself is the main session's `bash scripts/server/release.sh` (docs/DEPLOY.md), on the user's word. Never on a
Wednesday, nor right before the couch's evening.

The story at 390, before and after on a slowed load: https://claude.ai/artifact/537ociq5M1Qr5Nz26tdD38 (private).

## What changes for people

- **A face never guesses on a cold load.** The user, 2026-12-21 9:40 AM, with a phone screenshot of Home's loading state: "issue with
  user faces on first load my face flashes as one of those generated faces, but I set mine to a picture."
  - Your own face comes with the page: the signed-in layout reads your colour, face and picture with your session
    (lib/server/own-face.ts), so the header's avatar is your picture, your animal or your initial from the first frame.
  - Anyone else's tile is a quiet block (the raised grey, nothing on it) until the home read says what they chose. Then their face takes
    its place in the same box. This covers Avatar, PersonTile, PersonFill and the profile sheet's big face.
  - Under a picture that's still downloading, the tile shows your colour alone, never a letter pretending to be the face.
  - The look was decided through impeccable (clarify). There's no fade on the swap, because a fade on every mount would flicker in long
    lists.
- **The faces are animals.** The user: "Also can we use a different profile picture provider, this one honestly is a little creepy",
  "I like non human options. The robot can get confused with the actual bot players. Any animals?", then "go with Fluent Flat animals.
  If there's only a set number of options make sure the UI doesn't repeat them".
  - 50 of Microsoft's Fluent Emoji Flat animals (MIT), each on the person's couch colour. They're bundled in
    public/art/faces/animals-v1 with the licence (docs/VISUAL-ASSETS.md) and kept by the browser for a year.
  - **One animal each on a couch** (lib/faces.ts resolveFaces):
    - A picked animal is its picker's.
    - Everyone else gets the animal their id picks, or the next free one where someone near them has it.
    - Once the animals run out, the initial.
    - The home read, your own face in the layout and the profile read all resolve the same people the same way, so a person is the
      same animal on every page.
  - **The picker lists every animal once**, in one grid: Original (your own animal), Initial, then the other 49. An animal someone else
    on your couches wears, picked or by default, is theirs: dimmed, their name on it, and a tap says whose. The save refuses it too.
    "More faces" and its paging are gone.
  - **Computer players wear Fluent's robot,** which no person can wear.
  - **An Open Peeps face someone picked before 1.3** now reads as their default animal (choiceOf). Nothing in the data changes, so
    there's no migration. Those people see their default animal and can pick again.
  - DiceBear is gone from the dependencies.

## Migrations

None. No file in db/migrations is new since release 1 (0487 is still the last), so the Neon rehearsal doesn't run again. The old
`openPeeps:` values stay in user_settings.face and are read as no choice.

## Checks

On `release-prep`, each once, after the last code commit of each slice. What the work noticed and left is BACKLOG 625.

| Check | Result |
|---|---|
| Unit suite | after the animals: 3,398 tests, 3,396 pass, 0 fail, 2 skipped (tests/faces.test.js rewritten for the animals: the set, old choices, the default, one each, more people than animals). After the first-paint slice: 3,394, 3,392 pass, 0 fail, 2 skipped |
| tsc | 0 errors |
| eslint, src and the changed files, with the style and waited-write ratchets | no ratchet rule fires; the changed files are clean; src's only two errors are 1.1's (use-sheet-swipe.ts, format-timeline.js, BACKLOG 623); the new scripts carry the repo's `require()` style |
| check-face-first-paint (new) | ALL PASS (24) on the animals: Home, Settings with the profile sheet, and a game page, cold, with the home and profile reads held 2.5 s, for a picture, a picked animal, an initial and a default. On 374a1845's code it fails 6: the id-made face at about 40 ms for all three, and a letter under a loading picture |
| check-double-taps, the profile's saves | ALL PASS after each slice: one PUT on a double tap of the name's Save and of Wear it (riley wore an animal), busy mid-wait |
| check-holder-moment (the NBA world, 401910158) | ALL PASS after the first-paint slice: nothing marks the game shown, the holder's clock kept, alex sees the draft's and Pick a few's points |
| `next build` (the dev server stopped) | compiled, 173 of 173 pages |
| golden, blind, season-forward | not run: 1.3 changes no scoring, rulebook, or result a game is scored from |

check-holder-moment ran on the first slice only. The animals slice changes which drawing a face tile shows, and nothing it checks.

### Release prep's commits

- **1f917a8a:** a face never guesses: own-face.ts, Me's face, useFacesRead, the quiet block in Avatar, PersonTile, PersonFill and the
  profile sheet; check-face-first-paint.js.
- **027d1ca5:** the animals: public/art/faces/animals-v1 and its licence, lib/faces.ts resolveFaces, the home read, own face and
  profile resolving alike, the picker, the robot, the cache header, DiceBear removed; tests/faces.test.js; the checks moved to animal
  choices.
- The commit with this file: docs (this file, VISUAL-ASSETS, BACKLOG 625) and scripts/dev-test/faces-couch-shots.js (the story's
  Home, matchup, live view and Squares frames).

## Rollback

`bash scripts/server/rollback.sh` goes back to the release before (docs/DEPLOY.md). With no migration, nothing is left behind except
data written while 1.3 ran:
- faces picked while it ran are `animal:<name>`, which 1.2's code doesn't know. 1.2 draws those people the face their id makes, as it
  does for any choice outside its bunch. Its picker would offer the Open Peeps again.

## Added by the main session: Home's hero during a live game week

Lane 7's 1f96e20d, applied here: a sport's week takes its first game's start as its air time, so once a Thursday game's slot ended, Home's Up next said "All set for Wk N" and named the next week while that week's Sunday game was live. The schedule now reads which weeks have a game in progress (schedule.ts onNow): Up next shows that week as on now, with no "All set". Home's hero and the show page's header use it; reminders, the desk and the watch along are unchanged. Unit cases: tests/on-now.test.js. Checks on the cut: tsc 0; the suite 3,400 of 3,402 pass, 0 fail, 2 skipped (one earlier run had one timing failure that didn't repeat: cards.test.js's known flake).
