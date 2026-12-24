# Talk's first part: what you said, on the episode you said it about

Branch `talk-1` ([PLAN-talk.md](PLAN-talk.md), slices 1 to 3), on release 5.5, the old design's removal, what's due said truly, and Scoring's first. **Migration 0510, in two files: one before the switch, one after it** (deploy.sh does both). No setting, no
DNS, no change to Caddy's file. The user's yes: 2026-12-23, 10:45 PM, the news first and what was said under it. The story they saw: https://claude.ai/artifact/GsW4rsVq15DZjX7eg3x97T.

## What changes

- **An episode's page has what you all said about it:** in its watch along, at the moment it was about, and since. A box at the foot asks how it was.
- **Tonight's couch is one card:** two lines that stand for the night, and the way to the rest.
- **What waits for you says who, and nothing else:** never how many, when, or that more has come. "N more messages wait further on" is gone.
- **Watching privately, or on a show that isn't on yours, what you say stays yours, for good.** It's written on no couch, so letting them see the show later tells them nothing you said before.

## The way back: not rollback.sh

**`bash scripts/server/talk-back.sh`.** The release before keeps what's said in a watch along in a table of its own, and would list these in the couch's Chat by their date. The script puts them back where that release looks, takes them out of Chat, switches,
and does it once more for anything said between. `rollback.sh` refuses, and says so, while the release live is this one and the one before isn't.

- **It goes to the newest release from before this one,** however many have gone out since; with none left on the server it stops before touching anything. `deploy.sh` won't put a package from before this one over it either.
- **Going up again is a deploy, never rollback.sh** (which says so), and needs nothing else: the next deploy runs 0510's two files again, which brings the lines back, gives what was typed in Chat meanwhile its episode, and leaves out any line taken back meanwhile.
- **If deploy.sh itself goes back** (the new release didn't answer): nothing's been written yet, and the second file hasn't run. Nothing to do.
- **By hand**, with the server's own settings: `node db/talk-back.js`, from this release's folder. Safe to run twice.
- **Tried** on a copy of December 22's backup (`scripts/dev-test/check-talk-back.js`): 5.5's code lists 15 of 15 without it and none with it, its watch along has them, and this code answers as it did once it's up again.

What was said watching privately since this release isn't in the release before's watch along for whoever said it, only when they watch on no couch. Nobody else sees it either way.

## What an outside reader found, before it went up (2026-12-23, night)

They went through the branch for leaks. The guard, kept answers, unmarking, own pace, sports, the migration, the hourly job, the backup and the writes were sound. Mended:

1. **Somebody watching privately was heard by the couch** from the episode's page, and their watch along lines carried the couch, only held back on reading. Now on no couch, and in the copy too. The box says "Watching privately: what you say stays yours".
2. **The box's warning counted only people on the episodes in between who share where they are.** Now everybody who could read it: somebody further back, or who hides where they are, is counted and never named ("Don't give away what comes next. Some of you may not have seen it").
3. **On a couch of one, "Note something" was read by whoever joined later.** It says so: "Just you on this couch so far: what you say waits for whoever joins".
4. **The way back**, above.
5. **With no signal the episode's page stayed grey though the phone had it.** It doesn't wait for what can't come, nor more than three seconds for what's slow.
6. **A line typed in Chat before the app knew a show's dates was open to everybody for good.** It's held by when it was typed, as well as by its episode.
7. **Words that weren't sent could be lost** by moving on before the send failed, and a draft for one couch showed in another's box. They're there on coming back, by couch.
8. **"Says the most: Riley, 34 messages this month" went up with lines past the reader.** No number, and neither it nor Couch points counts a line you may not read yet.

And: somebody who hides where they are is never named as having talked about an episode; and a line changed to say something new is held as one typed now would be.

They went through it again, and four more were mended before it went up:

- **A question typed in a watch along went out word for word,** to friends who hadn't started the episode, and was on Tonight before they did (live before this release). Now it's heard at its moment on their own clock, or once they've seen the episode; the push says who asked and on which episode. A ready question, which says nothing of what's happened, goes out as it did.
- **Watching privately, or on a show that isn't on yours, a question or a call went to the whole couch, with your name** (live before too). It's yours alone, on no couch.
- **Said while the talk was slow to come, or hadn't, your words didn't show,** so they were said twice. The talk's asked for again.
- **The scripts,** above; and one line kept to its writer here, though its old row says a couch, is kept to them going back.

## Its second release: the rest of what was found

Release 5.8 is live (2026-12-24, 1:08 AM). These follow it; no migration, nothing to run by hand, and `rollback.sh` is the way back.

- **An episode's watch along, seen again, warns as its page does:** over its bar, "Don't give away Episode 11", with who hasn't seen it.
- **No place waits long for what was said:** an episode you haven't seen and Tonight's card stop after three seconds, or at once with no signal, and it's there when it comes. Only the page of one you've seen did.
- **Home's counts go by the mark Home itself uses:** in a game at your own pace behind the show's mark, a line on a later episode no longer moves Couch points or By the numbers.
- **One of Home's ready questions, changed to say something else,** is held as a line typed now. It kept its episode, where anybody who'd seen that one read it. A line changed by somebody further on than its writer (an admin) is held to where they are.
- **A sport's game whose score you've shown counts its talk at once,** not eight days on.
- **A GIF says where it goes:** "only you see it while you watch privately", "it waits for whoever joins your couch". It said the couch, always.
- **The way back to a watch along left running stands on an episode's box.** It stood over it, so the box couldn't be tapped (found by this release's check; Chat's box too, and "Not sent" said over either).
- **Somebody watching privately who answers a call** has it alone. It put their name, or one more in the count, in front of the couch.

Checks: `check-said-counts.js` (new) and `check-own-questions.js` (its last part), each failing on 5.8's code; `talk-night.js check`, with a couch of one, a rewatch and a talk that's slow to come; `tests/told-night.test.js`.

## Checks

`check-said-doors.js` both ways (every door shut, and each letting its word out with the guard taken away), with somebody watching privately, somebody hidden, somebody far behind, and the whole of Home's answer compared before and after fifty more lines;
`check-own-questions.js`; `check-line-places.js`; `check-talk-back.js`; `check-back-scripts.sh` (which release each script would put live, in a container); the unit set. In a browser: PLAN-talk.md, "What's been checked".
