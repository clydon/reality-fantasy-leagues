# The watch along's spoiler rules, before the talk was built and after (2026-12-23)

Read from the code at a4df16a78, before a line of it changed; each proved again on the build. "talk" is `check-talk.js` (a real loud minute, at 844 and
667, live and 20 to 30 minutes behind; `--game` for a game).

| | The rule | Where it was | Proved after by |
| --- | --- | --- | --- |
| 1 | What a friend said shows once your clock is at its moment, never sooner; the server sends nothing nearer than 30 seconds and nothing past your next episode | watch-along.ts (server), `lines` | The server's part is as it was. `check-new-watch-along.js` (its API half, and Sam at 1:40), `check-night-asks.js --together` |
| 2 | On your own clock a comment comes a minute after its moment, at its place in your copy (ads or none). Live on a show, a minute. Live on a game, as it's posted | `useRedditPacer`, `redditDelay` | talk (live: the nearest 60 to 63 s; behind: 62 to 99 s; a game live: 13 s, the read alone); `check-watch-ads.js`; `tests/reddit-delay.test.js` |
| 3 | The thread before you came in stops a whole minute short of your moment | `histUpto` | talk, at 26:00 and at 16:00 |
| 4 | Gone back, everything past where you are now is out of sight, Reddit's and your friends' | `upTo`; `p.moment` | talk (26:00, then 16:00; a game live, then its start, then the third quarter) |
| 5 | A covered result holds everything from its moment on behind one line, but your own | `heldFrom` | `story-live-view.js --covered` ("Reddit after it: held") |
| 6 | Results only up to your clock; a call not yet asked isn't there | `shown`, `openness` | As it was; `story-live-view.js --covered` |
| 7 | Reddit's spoiler tags are covered till tapped; with Hide names on, so is every name | `RedditBody`, `pieces` | `check-reddit-covers.js` |
| 8 | Swearing is masked unless you've chosen to see it | `useRedditText` | `check-show-reddit.js`, `check-sport-live.js` |
| 9 | Paused, nothing new comes. In a live ad break the airing's comments still do | `held` | talk; `check-show-reddit.js` (paused 20 s, then on from there; an ad break) |
| 10 | On a game, a friend's words wait for your moment; yours are always yours | `LiveChat` items | talk `--game` ("PICK SIX" nowhere late in the third). **Changed:** yours wait too, as on a show. Said live, then gone back, they sat after everything here |
| 11 | While you're setting where you are in a game, the chat is out of sight (it could be ahead of your screen) | `ChatPane paused` | talk `--game` |
| 12 | Before you've said how you're watching, and while you choose how to come back, there's no chat | `clock && !away` | As it was: the talk is drawn in the same place |
| 13 | A comment voted to -3 or under never shows, nor a deleted one, and nobody's Reddit name does | the pacer, `trimmed` | `check-show-reddit.js`, `check-sport-live.js` (none buried, none deleted) |

New with the talk, and held to the same line:

| | The rule | Proved by |
| --- | --- | --- |
| 14 | A stretch's count counts only what's reached you: nothing past your moment, nothing a covered result holds | talk (at 26:00, 997 of the 1,246 up to there; at 16:00, 578 of 687: the rest are since a friend last spoke) |
| 15 | A folded row covers what the comment covers (a spoiler tag, a hidden name) and masks what it masks | talk (a tagged comment a minute, the most upvoted of each: its words in no row) |
| 16 | "See all" of a stretch gives that stretch and no more, even where the read behind it goes further | talk (as many as the thread has between those two messages, to the comment) |
| 17 | Behind live, no thread posted after your moment is offered (a title can spoil), nor by its link; a thread a friend added isn't named, and no count as of now is given | `check-added-thread.js` |
| 18 | What's read out to a screen reader is a friend's message that has reached you | talk |
| 19 | On your own clock, one that came while you were further on (or live) is held a minute short of where you went back to. Before, it showed up to the moment itself | talk `--game` (it found it: "the newest 2 s before") |
| 20 | Who's here is how far each clock is from yours, never what's happened there; only of those who share when they're watching | `check-here.js`, `--game` |
