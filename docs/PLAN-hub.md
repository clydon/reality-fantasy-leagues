# Plan: Channels, the hub

> **Status (2026-12-22): designed and drawn ([design-round/hub-channels.md](design-round/hub-channels.md): the rules, the states, where
> today's things went). Nothing built. It waits on the user's yes to the drawing.** Its sibling, the place Games opens, is being designed
> by another session; slice 1 leaves today's Games sheet behind the button until that's picked.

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

## Open, for the user

1. The drawing itself: yes, or what to change.
2. Either of the two later ideas, or neither.
3. Slice 3's question: from Home, does "I've seen it" on a show you play go straight to its reveal? (Recommended: yes.)
