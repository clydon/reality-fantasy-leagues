# Plan: the watch along's talk, and the screen around it

> **Status (December 31, 2026):** live since 5.2, December 23; a tap with no signal since 5.20.
>
> *Before that:* **Status (2026-12-23): built, and the user said yes ("release the watch along")** to the film at
> https://claude.ai/artifact/3K3TLSeupxETJsrvYrBFxG. Branch `watch-along-build`, over release 5; it goes out in a release of its own once that's
> live: [RELEASE-WATCH-ALONG.md](RELEASE-WATCH-ALONG.md). The slices were built 1, 4, 2, 3, 5, 6, then the shelf (below). **Next: a tap made with
> no signal** (BACKLOG 723 to 725).

## Where the design is

- **The story:** https://claude.ai/artifact/DNhoUsp5U41Yg548u7SYB9 (the first sheet, A beside B: https://claude.ai/artifact/BLrxZzeCPa5j5jyam4NkuM).
- **The lab** (`?wa=new`) went as slice 1 was built; it's in the history at a4df16a78.
- **Why:** [intent.md](design-round/watch-along-2/intent.md) (what's there today, the flood's numbers),
  [pfd.md](design-round/watch-along-2/pfd.md) (R1 to R5), [check.md](design-round/watch-along-2/check.md) (the cold read, the critique
  and what was fixed).
- **To see it at its loudest:** `watch-along-world.js` (a show: Episode 12's boot, the finale's reveal, a couch of 4 or 12),
  `watch-along-game.js` (Lions at Vikings around the pick-six, both teams' threads), `watch-along-look.js` (counts, a film),
  `talk-shots.js` (what's under each tap). `thread-flood.js` reads and measures threads.

## The rules (what the build must keep)

1. **A person's message is never moved off by Reddit.** Only another person's message, or your own scrolling, moves the list.
2. **A stretch of Reddit between two people is one row:** one comment's words and "77 from Reddit". People within 20 seconds of each other are
   one burst: nothing comes between them. A tap opens the stretch in place: six of it, then all of it.
3. **Which comment stands for a stretch:** the most upvoted once there are votes. Live, nobody has voted (4 in 100 comments have three votes within a
   minute), so it's the newest with something to say: four to 22 words, no link. On a game, your own team's a little ahead. Never call it "best".
4. **What Reddit says now is the list's last row,** two lines tall while people talk: one comment, held 6 seconds (9 for a long one), then the
   newest worth reading, only from what came since someone last spoke (so never one that's already in a fold). A tap opens it whole and holds it. After 90 quiet
   seconds it takes 60% of the chat; with nobody there, all of it. It gives the room back the moment someone speaks.
5. **One list under a thumb.** Reddit's row scrolls away with the rest. The change of size is the only big movement: transforms, 220 ms, and never
   grows while a finger is down.
6. **At "All"** every comment comes, in Reddit's part: a third of the chat while people talk. Rule 1 still holds.
7. **Where friends and Reddit's row don't both fit** (under 190 px of chat), Reddit's row is what goes.
8. **Nothing past your moment,** as today: every rule about spoilers, covered results and the minute's delay stays. A folded row covers what the comment covers (a spoiler
   tag, a hidden name), and behind live no thread posted after your moment is offered: a title can spoil.
9. **People's words are always theirs,** one by one. No ready-made lines anywhere (the user, 2026-12-22).

## Who gets an added thread

| Added by | From | It's for |
| --- | --- | --- |
| Anyone on a couch | a subreddit the app reads for this show or team, where the finder found nothing | everyone watching |
| Anyone on a couch | the same, where there's already a thread | them and their couch, in its place |
| Anyone on a couch | any other subreddit | them and their couch |
| A room's host | any | the room |
| Anyone else in a public room | any | them alone |

The second row is new here: without it, one person could swap the real thread for another of the same subreddit's for everyone. The table is
`whoGets` (`src/lib/reddit-added.ts`), its test `tests/reddit-added.test.js`, and the same over the real routes `check-added-thread.js`. Four
things it didn't say, settled while building:

- **On no couch,** it's yours alone.
- **One posted days before** (a week's open thread) can be added, but only for you and your couch.
- **One added for everyone gives way to the finder's own** once that's posted: somebody quick, or wrong, at 7:45 doesn't keep the real thread
  from everyone at 8:00.
- **Taking one out:** everyone's by whoever added it, a couch's by anyone on it.

The two rows about a public room are in the function and its tests; the rooms are on branch `party`, and pass `room` when they merge.

## The slices (each can go out alone, in this order)

**1. The talk.** The list, its stretches and Reddit's last row, in both views, in place of `ChatPane`'s lines (`src/new/ui/live-chat.tsx`). Off, A few and All
as three words on the seam, remembered (this phone, then the account with Settings' other watch along choices). The sliders button and "Couch · r/survivor" go.
Swearing's switch stays in Settings, where it already is. "Calls during the game" and "Points on calls" move to the Calls card, whose
they are. No migration.
- The pacer brings every comment (`useRedditPacer` at "all") and the list chooses: the choosing leaves the pacer. The history does the same:
  today it's read at your pace, so a stretch would say 5 where there were 164. It needs each minute's count beside its top few (one column in
  `historyComments`), never all 13,000 of a finale.
- The kept lines are capped (200 on a show, 120 on a game): a count can't come from them. Count as they arrive.
- At more than 100 comments in 20 seconds a read can't hold them all (the finale's reveal). The count then says "300+ from Reddit".
- Everything else in today's chat keeps its place in the list, drawn as it is: GIFs, notes, scored moments, calls, the covered result's line and what it holds back, "4 more wait past
  your 45:00", the history still filling, taking back your own. (The lab draws all but the last three.)
- A game's watch along gives each person a colour of their own, as a show's does (`LookProvider`): two friends came up the same purple.
- The list isn't announced line by line to a screen reader: people's messages are, Reddit's aren't.

**2. Each thread's switch.** Reddit's panel under the word: how much, then the threads with their titles and counts. A switch is yours, by subreddit, wherever it
comes up. The last one off is Off; choosing A few or All brings back what you had. A game's dots are its teams' colours. No migration if kept on the
phone; the account's needs one column.

**3. Add a thread.** One box for words or a link; before you type, what people are commenting in now in those subreddits. What you're adding is shown first, with who
gets it. "No thread found · Add one" where Reddit's line would be. Needs a read of a subreddit's front page and its search (`reddit.ts` has both, kept a minute,
shared by everyone, asked only while the panel is open), and a migration: `reddit_picks` gains whose it is (everyone, a couch, a person). **The table above is the
check to write first.** Slice 3 waits for `reddit-threads` (rfl-r3: the finder's own faults) to be in.

**4. The screen around it.** One hold button (Ad break live, Pause on your own clock; the other in the clock's sheet), no bolt, no people's line, your game's row as tall as
what's in it, a cast member's word on their face in place of the empty strip under it, "Say something…" in place of a clock in the box, a game's foot
without the sliders. A show's chat goes from 47% of the phone to 52% at 844, and from 33% to 39% at 667, with four games on. While the first reads are out, each part
holds its place without a word: today Bingo stands alone where your games will be, and a sliders button where Score it will.

**5. Who's here.** Faces on the seam; a tap says who's with you, behind or ahead by how much, paused, in an ad break, or has lost their connection. In a couch of
four or so, the one who's paused or lost is said beside the faces.
- The server keeps `left_at` and `seen_at` already: someone whose last beat is older than 45 seconds and who never left has lost their connection. The read
  (`watchersOn`) drops them today; it would keep them for five minutes, marked. No new asks: it rides the poll that's there.
- A game has no such read: `sports_places` says who has it open, up to 20 minutes late. It needs the same beat on a poll that's already running (the room's
  chat, every 5 seconds). **This one costs a write per person every 15 seconds: put it in HOSTING.md when it's built.**
- A party's host actions (the vote, rfl-calls) go in this list.

**6. Clearing up.** The lab, `?wa=`, way B, the old pace row and filter panel, and the checks below moved to the new marks.

## The checks

- **They walk what's going:** check-show-reddit, check-reddit-pick, check-reddit-covers, check-live-split, check-sport-live, check-new-watch-along, check-watch-ads,
  check-strip-calls, check-call-prompts, check-midgame-people, story-live-view, walkthrough, watch-live.
- **Written:** `tests/talk.test.js` (the rules as a pure function), `tests/reddit-added.test.js` (who gets a thread; the switches),
  `check-talk.js` (a real loud minute at 844 and 667, live and behind, and `--game`), `check-added-thread.js`, `check-here.js` (`--game` too).
  The checks above walk the new marks.
- **Every spoiler rule, before and after:** [spoiler-rules.md](design-round/watch-along-2/spoiler-rules.md).

## As built

| Part | Where |
| --- | --- |
| The rules | `src/lib/talk.ts`: stretches, bursts, which comment, what Reddit says next, its room, the counts |
| The talk | `src/new/ui/talk.tsx`, both views' |
| Reddit coming in | `src/new/ui/reddit-pacer.ts`: every comment, counted; the words kept are the newest 750 or so and the best five of each minute before |
| Reddit's word, its panel, finding a thread | `src/new/ui/reddit-panel.tsx`, `reddit-find.tsx` |
| Who's here | `src/new/ui/here.tsx`; a show's on `watch-sessions.ts` `whoIsOn`, a game's on `sports/here.ts` |
| Whose threads | `src/lib/reddit-added.ts`, `src/lib/server/reddit-place.ts`, `/api/reddit/pick`, `/api/reddit/find` |

- **No migration.** A couch's thread is kept in `reddit_picks` under the couch's own key, and a game's people are kept in the app's memory (below), so
  0500 is free.
- **A stretch opened whole asks the server** for what the phone hasn't kept (`&whole=1`), a read's worth at a time; most are on the phone already.
- **"Dropped off", not "lost connection".** A phone that stops answering may have lost its signal, or its owner may have opened another app: we can't tell, so
  we don't say. "Riley dropped off"; the list says "last here 2 min ago". Somebody paused who goes quiet is still paused.
- **A game's people cost no write.** The plan expected one a person every 15 seconds. They ride the room's poll and are kept in memory: production is
  one process, and the next poll fills them in again after a restart. If the app ever runs as two, this needs a table.
- **Held a minute short of a moment you went back to:** a comment that had come while you were further on was shown up to your moment itself.
- **Behind live, a thread a friend added isn't named** ("Its title waits until you're live"): a title can tell what happens.

## The shelf (the user, 2026-12-23)

*"One thing I worry about with the scoring tiles that countdown is they need to be able to collapse when game tiles open and vise versa. Because I think the
user will still want to see part of the chat."* And: *"how does a user get to the cast view (who's in) for the watch along. It's very good for users who don't
know the entire cast at the moment"*. One answer to both, `src/new/ui/shelf.tsx`:

- **The chips are its doors:** your games, Tonight, Cast (a game: your games, Calls, Players, under the field, which always stays). A tap opens one and
  folds the other in the same movement; a tap on the open one closes it. What you're reading doesn't move.
- **The talk's share is a promise,** measured with the tallest one open: half of an 844 phone, 39% of a 667 (`check-talk.js --only=room`). A panel is 166 px
  at most (154 on a short phone), then it scrolls. A game's is tighter: 47% and 32%.
- **What opens first:** Tonight if something waits for an answer; else whatever was open last on this phone; else your first game; else the cast. Closed, it's closed
  for that night.
- **What's folded says its news on its chip** (the number rolls, a dot) and never opens itself.
- **Games fit whole or aren't there:** three by name on one line, then "+2 Games", which brings the next in.
- **A door's look** (a game's card, everything tonight, the cast's Stats) opens the top further, as before, with the shelf folded over it. The bar's own Tonight
  and the split's compact stop went: Tonight's a door, and compact is the shelf closed.
- **Tonight is a stand-in** (`TonightPanel`, watch-overview.tsx): your calls, what's happened, the bingo card. A show's night
  ([PLAN-show-night.md](PLAN-show-night.md), branch `guests`) takes its place, and whatever it is, it's one panel and one number on a door.
- **Nobody's marked on the cast's faces** (the user, 2026-12-02: "don't mark players at all").

## Open

- **The game's clock button:** nobody reading cold could say what it does. A show's clock is its own button; a game's could be.
- **How much of Reddit, and the threads you've switched off, are kept on the phone,** not the account: a new phone starts at A few. The account's needs one column
  (BACKLOG 720).
- **Votes live.** Reddit gives a comment's score only as it is; the newest-worth-reading rule is a stand-in for judgment. If it reads badly on a real
  night, the next thing to try is what many are saying at once.
- **The row's words "Still in"** under a face in colour say what the face does (PFD, R4). Your game's row belongs to the lanes that drew it: left alone here.
