# Plan: the watch along's talk, and the screen around it

> **Status (2026-12-22): drawn, not built.** The user picked A ("one conversation, and people always win") the same evening, and asked for
> a way to add a thread, to silence one of two, and to turn Reddit off altogether; all three are drawn. Waiting on the user's look at
> the whole story before anything in the app changes. Branch `watch-along`.

## Where the design is

- **The story:** https://claude.ai/artifact/DNhoUsp5U41Yg548u7SYB9 (the first sheet, A beside B: https://claude.ai/artifact/BLrxZzeCPa5j5jyam4NkuM).
- **The lab, on the real screen and the real reads:** `?wa=new` on any watch along, on a dev server only (`src/new/dev/watch-lab/`).
  `chat.tsx` is the talk, `reddit-panel.tsx` Reddit's panel. The app's two views carry a few hooks marked `lab` and `tidy`; the
  build replaces them. (The two rooms, B, weren't picked and are gone from the lab.)
- **Why:** [intent.md](design-round/watch-along-2/intent.md) (what's there today, the flood's numbers),
  [pfd.md](design-round/watch-along-2/pfd.md) (R1 to R5), [check.md](design-round/watch-along-2/check.md) (the cold read, the critique
  and what was fixed).
- **To see it at its loudest:** `watch-along-world.js` (a show: Episode 12's boot, the finale's reveal, a couch of 4 or 12),
  `watch-along-game.js` (Lions at Vikings around the pick-six, both teams' threads), `watch-along-look.js` (counts, a film),
  `watch-lab-shots.js` (what's under each tap). `thread-flood.js` reads and measures threads.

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

Today a pasted thread stands for everyone in the whole app, whoever pastes it (`reddit_picks`, keyed on the episode or game alone). The second row
is new here: without it, one person could swap the real thread for another of the same subreddit's for everyone.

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
- **To write:** the rules above as a pure function first (rows from lines: stretches, bursts, which comment), with its unit tests; then one browser check at
  844 and 667 on `watch-along-world.js`: after a loud minute every friend's last message is still on the screen; scrolled back, nothing moves in 20
  seconds (measured in the lab: 0 px); the foot never grows under a finger; Off is still off after a reload.

## Open

- **The game's clock button:** nobody reading cold could say what it does. A show's clock is its own button; a game's could be.
- **Votes live.** Reddit gives a comment's score only as it is; the newest-worth-reading rule is a stand-in for judgment. If it reads badly on a real
  night, the next thing to try is what many are saying at once.
- **The row's words "Still in"** under a face in colour say what the face does (PFD, R4). Your game's row belongs to the lanes that drew it: left alone here.
