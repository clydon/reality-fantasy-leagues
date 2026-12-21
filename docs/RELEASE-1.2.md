# Release 1.2: the user's fixes from production

The cut is `release-prep` at its last commit: release 1.1 as released (633fbab7, with HOSTING b91ceb3c), lane 6 part 43's jump-to-live
spoiler fix (b21f5739, checked before this step: the full suite and check-holder-moment), then release prep's commits below. The
release itself is the main session's `bash scripts/server/release.sh` (docs/DEPLOY.md), on the user's word. Never on a Wednesday, nor
right before the couch's evening.

The story at 390, before and after: https://claude.ai/artifact/3AHsezKBhuD2v3RDTtL3vL (private).

## What changes for people

The user, 2026-12-21, on production: "Before we release 1.2 there are some fixes and redesigns I think we need." Moving game cards from
Tonight to the Games tab is a separate design round on `redesign`, not in 1.2.

- **Home's sports card folds** ("an expander collapsed by default because it takes up too much vertical real estate").
  - Three rows or more fold to one line, closed by default. Whether it's open or closed is kept on that phone, per league.
  - The line gives the league, how many games, and what you've seen: "NFL · 5 games · 2 right · 6 wrong · 1 on now".
  - Someone holding scores sees "3 results hidden", with Show all beside it.
  - There's no outcome colour while folded.
  - Opening it shows the rows as they were, and held rows stay held.
  - One or two rows don't fold.
- **Reopening the app goes back to your last page within 20 minutes**, not six hours ("needs to be lowered to 20 minutes"). After that
  it opens Home.
- **A site admin acting as someone can change what their couch sees of them:** face, picture (pick, initial, upload, remove), colour
  and name ("I should be able to change Andrews photo").
  - Each change is a line in their desk History, by the admin: "Changed their face · while acting as them", "Put up a picture for
    them · …", "Took their picture down · …", "Changed their colour · …".
  - Their settings and notifications stay theirs, as before.
- **The name while acting follows the desk's rule.** The desk already lets a site admin rename someone (a person's Name and email,
  logged with an Undo), so a rename from inside their hour goes through that same route: "Renamed from x to y · while acting as them",
  with its Undo on their desk page.
- **The name field says what it is** ("it's not clear if 'your name' is also you sign in username, or if it's just display name").
  - The app has one name: the couch sees the username, and saving a new one renames the sign-in too. There is no separate display
    name.
  - So the field keeps "Your name", with one quiet line under it: "Your couch sees it, and you sign in with it."
  - The Save button already said "Save · you'll sign in as …".
  - A name the couch sees apart from the sign-in would be a data-model step (BACKLOG 624).
  - While acting, the sheet's subtitle says "Changes go in their desk History"; the Viewing as bar above says whose.
- **A finale's finalists and winner are places, never Out** (the main session's fourth fix; the user on Survivor 51's finale: "Devin,
  Eric, and Sharonda are never 'out'. They were final 3. Sharonda won.").
  - One rule, lib/game/exits.ts, from the format's end-of-game exits (the rulebook's waysOut `means`: finalist, winner, ending,
    through selectors.ts finishOf), never a show's words.
  - A boot is Out in red, a finalist shows their place on a quiet tag ("2nd", "3rd"), and the winner shows Won in the good colour.
  - Where it applies: Tonight's You last watched (where every exit read Out), an episode's page, the reveal's who left and its team
    slide, and the bell ("Sharonda won", where it said "5 people went home").
  - The Castaways tab and lineups already went by the same rule (finish.ts goneHome, game-view's `knocked`).
  - Survivor's fire-making loser stays Out, finishing 4th: its rulebook says `out` for it.
  - No game's scoring reads these labels. Scoring reads `exitMethod` through the format's rules, and scoring-shapes reads the same.

## Migrations

None. No file in db/migrations is new since release 1 (0487 is still the last), so the Neon rehearsal doesn't run again.

## Checks

On `release-prep`, each once, after the last code commit (c60d32cf; 0452b0d3 adds only check flows). What the work noticed and left is
BACKLOG 624.

| Check | Result |
|---|---|
| Unit suite | 3,394 tests: 3,392 pass, 0 fail, 2 skipped (new: tests/sports-fold-line.test.js, tests/exits.test.js; resume-page's window) |
| tsc | 0 errors |
| eslint, src and the changed files, with the style and waited-write ratchets | no ratchet rule fires; src's only two errors are 1.1's (use-sheet-swipe.ts, format-timeline.js, BACKLOG 623); the scripts and tests carry the repo's `require()` style |
| scoring-shapes `--diff --ref=b21f5739` | every read the same |
| check-acting-profile (new) | ALL PASS (26): acting, face, colour, picture up and down, and name save, each in History by the admin; settings and notifications refused; the sheet's words; a face worn from the sheet. On b21f5739's code it fails 17, at the user's refusal |
| check-double-taps, the profile's saves (new flows `profilename`, `profileface`) | ALL PASS: one PUT each on a double tap, busy mid-wait, the effect once |
| check-holder-moment (the NBA test's finished game, real-game-world) | ALL PASS on the new Home (its world's games may sit in fewer than three rows, so not necessarily folded; shoot-sports-fold covers a holder folded) |
| check-invite-join (TOR at WSH, still to come) | 21/21 |
| shoot-finale-exits (new) | ALL PASS: Tonight and the episode page tag three boots Out, two finalists 3rd and 2nd, the winner Won; the reveal's hero is the winner and the finalists are on the quiet tag. On b21f5739's code Tonight read all six OUT |
| shoot-sports-fold (new) | folded, open and kept after a reload, for one who shows scores and one who holds them; "1 on now" on redesign-map-world's new `--phase=live` |
| `next build` (the dev server stopped) | compiled, 173 of 173 pages |
| golden, blind, season-forward | not run: 1.2 changes no scoring, rulebook, or result a game is scored from (the finale fix is labels, and scoring-shapes reads the same) |

### Release prep's commits

- **90d7aa0d:** RESUME_WINDOW 20 minutes, with its unit cases and check-resume-page's seed.
- **43b475cf:** the profile while acting (profile.ts, desk-person-actions.ts saveAccount's note) and the name's line; check-acting-profile.js.
- **2f879270:** Home's sports card folds (hub/your-sport-games.tsx, lib/sports/fold-line.ts and its unit cases); shoot-sports-fold.js.
- **6ad91d8d, 2e0d7dbe, 0452b0d3:** checks: check-acting-profile runs on the code before it too; redesign-map-world `--phase=live`;
  check-double-taps' profile flows.
- **b3119481:** the finale's places (lib/game/exits.ts, show/exit-tag.tsx, Tonight, episodes, the reveal, the bell); tests/exits.test.js;
  new-fixture's `finalists`; shoot-finale-exits.js.
- **c60d32cf:** the finale reveal's team slide: a finalist of yours is their place (`final`), never Out, and isn't counted lost.

## Rollback

`bash scripts/server/rollback.sh` goes back to the release before (docs/DEPLOY.md). With no migration, nothing is left behind except
data written while 1.2 ran, all of it fine for 1.1's code:
- the desk History lines from changes made while acting;
- faces and pictures changed then;
- each phone's own fold state (a localStorage key 1.1 never reads).
