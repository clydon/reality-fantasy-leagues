# The watch along's spoiler rules, as they hold today (listed 2026-12-23, before the talk was built)

Read from the code at a4df16a78, before a line of it changed. Each is proved again after the build; the last column says by what.

| | The rule | Where it was | Proved after by |
| --- | --- | --- | --- |
| 1 | What a friend said shows once your clock is at its moment, never sooner; the server sends nothing nearer than 30 seconds and nothing past your next episode | watch-along.ts (server), `lines` | |
| 2 | On your own clock a comment comes a minute after its moment, at its place in your copy (ads or none). Live on a show, a minute. Live on a game, as it's posted | `useRedditPacer`, `redditDelay` | |
| 3 | The thread before you came in stops a whole minute short of your moment | `histUpto` | |
| 4 | Gone back, everything past where you are now is out of sight, Reddit's and your friends' | `upTo`; `p.moment` | |
| 5 | A covered result holds everything from its moment on behind one line, but your own | `heldFrom` | |
| 6 | Results only up to your clock; a call not yet asked isn't there | `shown`, `openness` | |
| 7 | Reddit's spoiler tags are covered till tapped; with Hide names on, so is every name | `RedditBody`, `pieces` | |
| 8 | Swearing is masked unless you've chosen to see it | `useRedditText` | |
| 9 | Paused, nothing new comes. In a live ad break the airing's comments still do | `held` | |
| 10 | On a game, a friend's words wait for your moment; yours are always yours | `LiveChat` items | |
| 11 | While you're setting where you are in a game, the chat is out of sight (it could be ahead of your screen) | `ChatPane paused` | |
| 12 | Before you've said how you're watching, and while you choose how to come back, there's no chat | `clock && !away` | |
| 13 | A comment voted to -3 or under never shows, nor a deleted one, and nobody's Reddit name does | the pacer, `trimmed` | |

New with the talk, and held to the same line:

| | The rule | Proved by |
| --- | --- | --- |
| 14 | A stretch's count counts only what's reached you: nothing past your moment, nothing a covered result holds | |
| 15 | A folded row covers what the comment covers (a spoiler tag, a hidden name) and masks what it masks | |
| 16 | "See all" of a stretch gives that stretch and no more, even where the read behind it goes further | |
| 17 | Behind live, no thread posted after your moment is offered (a title can spoil), and no count as of now is given | |
| 18 | What's read out to a screen reader is a friend's message that has reached you | |
