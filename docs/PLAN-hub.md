# Plan: Channels, the hub

> **Status (2026-12-22): the user said yes to the drawing ([design-round/hub-channels.md](design-round/hub-channels.md): the rules, the
> states, where today's things went). Slice 1 is built on branch `hub`, not released ("Slice 1, as built", below); slice 2 is next.** Its
> sibling, the place Games opens, is being built by another session; today's Games sheet stays behind the button until then.

One show fills the phone and a row of posters changes it: what's due, where everyone is and the newest thing anyone did, with no scroll.
It replaces Home's hero, On TV, the scores strip, Your shows and the feed (`src/new/screens/home.tsx`, `src/new/hub/*`).

## What holds for every slice

- **As fast as today, never blank.** The page paints from the kept home read. The fifth line and my place come with the couch read into
  room already held for them: nothing moves when they land. No read added in a row; none that isn't priced here first (PLAN-speed.md:
  trips in a row x 16 ms + CPU here x 3.2).
- **Spoilers as everywhere:** words and GIFs up to my mark; past it who and how many, never what; someone who hides where they are is on
  nothing; scores held unless asked for.
- **Behind a switch** (`user_settings.hub`, today's Home until it's on), so it can be lived with by the couch before anyone else, and put
  back in one step. The switch and today's Home go together, in the last slice.
- **The model is pure** (`stageOf`, `channelsOf` in the lab's `model.ts`): it moves to `src/lib/hub/` with tests for the rules in
  hub-channels.md: what it opens on, the row's order, the fifth line's order, one yellow a screen, the groups at 3, 6 and 12.

## The slices, each its own release

| | What ships | What it needs from the server |
|---|---|---|
| **1. The page** | The row, the picture and the name (in front of it), what each show says, the one thing to do, where everyone is, its sheet, Where everyone is under the fold, More, the switch. Shows only; the scores strip stays under the row for now. Someone on no couch, and the tour's steps | The home read, plus when each mark last moved, and when mine started and finished. **`show_follows.seen_at`, a new column:** `updated_at` also moves when someone follows or hides. Backfilled from `updated_at` |
| **2. The living line** | Who just watched and Ask, the last word or GIF, who's in it now, My place in the game. The feed's page goes; On the couch takes its place | From the 40 rows the feed reads: the last one a show, up to my mark, and who has something waiting where. One query beside it for each show's GIFs. Ask posts to the show's chat with the episode on it, as the chat does |
| **3. I've seen it, from Home** | The bar's second part, my face stepping, Undo | The follows route as it is. **To settle first:** what a mark moved from Home does to a game I play there (its results are waiting: the reveal should be what follows, not a jump past it). A show I play on sends me to the reveal; one I only watch steps on the spot |
| **4. My team, and the league** | The team's channel before, during and after, held by default; the league's line, taller while games are on. The scores strip and league cards go | Today's strip's reads, asked only by someone who follows a sport; the live game's own light poll while it's the channel on screen |
| **5. Notes left at an episode** | Leaving one, the envelope on the line, finding one | **`chat_messages.for_user`, `opens_at`** (nullable). Who may read it: its writer, and the one it's for once their mark is there. Never in a push, a digest, the feed or the couch's chat before then. The likeliest place for a leak in the whole plan: its own test file, both people's reads, every route that returns messages |
| **6. The person in front of the name** | The cut-outs, near and far, and the row under a thumb at full polish | **`shows.cut`** (JSON: the two files, where the head is, a crowd or not, how much of the name it hides, on or off). Made on our machine when a show's art changes (`hub-j-cutouts.py`), kept with the art; the desk's Art and photos page shows it with one switch. The app's server never runs the model |
| **7. Finished, old and alone** | The shelf, a finished show coming back when a friend starts it, a season from years ago, a couch of one, a number that surprises | The number is made with the season's card when results land (settle once), one a season a mark. The night it aired is today's Reddit read. Then the switch and today's Home go |
| **Later, if the user wants them** | "Wait for me?", "It's been three weeks. Remind me" | A row each on the couch (who asked, which episode); the second is today's Previously on |

**Order:** 1 and 2 are the hub the user picked; 3 is small and changes how alive the rest feels. 4 can go beside 2. 5 is on its own because
of what it guards. 6 can go any time after 1: until then every name stands in front, which the drawing already covers.

## Checks

- Slice 1: the model's unit tests; `home-load.js` and `screen-cost.js` before and after (no more trips in a row, no more CPU);
  `check-tonight-homes.js`, `check-tune-in.js` (the art carries in and back), the tour; a phone narrower than 390; every state in
  hub-channels.md by `hub-j-shots.js`, turned on the real page.
- Slice 2 and 5: a reader past, at and behind each mark, someone hidden, someone off the couch, on every route that returns a word.
- Slice 4: held and told, live and final, on the hub, the poster's word and the league's line alike; nothing asked by someone with no sport.
- Slice 6: no picture, no person, a crowd, a wide figure, a two-line name, a cut-out switched off; a real phone's smoothness under a thumb.
- No long check in any slice: nothing here scores a game.

## Decided (the main session, 2026-12-22, unless the user says otherwise)

1. The drawing: yes, as it is.
2. "It's been three weeks, remind me" is in, a small slice of its own after 3. "Wait for me?" comes later.
3. "I've seen it" on a show you play goes straight to its reveal; on one you only watch it steps on the spot.

## Slice 1, as built (2026-12-22, branch `hub`)

`src/new/hub/channels/` draws it (channels.tsx the page, row.tsx the posters, stage.tsx the picture and its light, sheets.tsx, under.tsx,
parts.tsx, channels.css); `src/lib/hub/channels.ts` and `words.ts` say everything on it, pure (`tests/hub-channels.test.js`). `screens/home.tsx`
picks between it and today's Home. The lab (`/home/hub-stage`) stays as the reference until the last slice.

- **The switch:** `user_settings.hub` (migration 0497), a row in Settings, Appearance: "Channels on Home". The signed-in layout reads it with
  your face, so the first paint is of the right Home. `/home?hub=focus` still shows today's.
- **What it paints from:** the home read alone, kept on the phone as it was (no read's number moved: every new field is optional). The couch's
  read brings who's in something now and my place in a game into room held for them. The fifth line's room is always there, with
  something in it or not, so every line keeps its place from one channel to the next. What's under the first view waits for its own reads.
- **`show_follows.seen_at` (0497)** is set by a trigger, so every way a mark moves on counts, and never where nobody watched: a mark that
  keeps up by itself, a show put on a list "up to Episode 6" (its first ten minutes), a mark moved back. `check-seen-at.js`.
- **The home read says more:** `members[].moved` (this last week's), `latestAt`, `startedAt`, `movedAt`, `finishedAt`, `user.hub`. No query added.
- **The row holds still once touched:** untouched, the page is on what can't wait, wherever the server's answer puts that; from the first
  tap or slide, the channel and the order stay, through a show and back. Twenty minutes put away, it opens afresh.

Decided while building:
- **Results that are in for one I haven't seen** aren't a yellow Reveal (the check: the loudest thing on the page would spoil someone who
  hasn't watched). The bar is Watch, "Your results are in", with I've seen it beside it, which is the reveal (it asks first). So half of slice 3
  is here already: what's left is the spot step on shows I only watch.
- **On now is mine only where I'm up to it.** Six behind, the bar is my own next one.
- **A season I played and just finished** stays in the row two weeks, says "You won Lineup League" as a title, and its bar is See how it ended.
  That's today's champion plate; there's no close.
- **Someone who stopped partway doesn't hold a season in the row:** two months over with nobody moving in it, it's on the shelf.
- **A sport's due move** has no channel yet, so the first channel's fifth line says it. A planned night is on its show's fifth line, with I'm in.
- **A talk show** is only ever tonight's; someone with no spoiler protection is never behind.
- **Nobody here watches a show yet** (only sports, or nothing): today's Home, until slice 4 and 7.
- **On no couch:** the same page, the season in place of the faces, and today's solo ways under it.

Measured (2026-12-22, a production build on this PC, the database 28 ms away, alex of the lab's world; the PC was busy):

| | Today's Home | Channels |
|---|---|---|
| Queries · calls, a phone that's never been here | 98 · 6 | 98 · 6 |
| All of it there | 1.7 to 1.8 s | 1.7 s (its first view at 1.2 s, "Loading your couch" at 0.26 s) |
| Back again, every read held 3 s | from the phone | from the phone, 0.44 s; nothing in the first view moves when they answer |

- **A thumb on the row, the CPU slowed 4 times:** the row scrolls by itself (the browser's own thread), only transforms and opacity move, and a
  change of channel costs the page 60 to 100 ms of its own thread (it was up to 187: names are measured ahead, the phone's size asked once,
  the page under it left alone). Headless Chromium has no graphics card, so this says nothing of a phone's drawing: **not tried on a real phone.**
- **The check** (impeccable critique: a design reviewer and a browser one; 27/40 before the batch). Taken: no loud Reveal over one I haven't seen; a won
  season said as one; live rings and dots that don't fade to grey; the picture moving further than its words; the fifth line's room on every
  channel; the next heading showing at the screen's foot; twelve on a season's line as faces with counts, and how many episodes there are;
  short phones (the name ran under the head line at 390 x 664); contrast over a bright sky; focus rings; what a screen reader hears.
  Left, with why: text size on the phone is ignored (px sizes, the whole app's); "Finished" under a poster a friend just lit; the light
  theme's hard edge under the posters (the drawing's).
- `node scripts/dev-test/check-hub-channels.js` (every way in, out and back), `hub-shots.js` (a state beside the lab's), `check-seen-at.js`.

Not in it, by the plan: Ask, words and GIFs (2), the step from Home (3), the team's channel, so the scores strip, your sports games and the
league cards are under the row as they were (4), notes (5), the person in front of the name (6).
