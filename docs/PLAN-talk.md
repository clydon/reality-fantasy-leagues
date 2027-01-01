# Plan: talk as one conversation

> **Status (December 31, 2026):** slices 1 to 4 are live (5.8, 5.13, and the one Chat in 5.21). Left: 5, answering, and 6, the notes (BACKLOG 850).
>
> *Before that:* **Status (2026-12-23, night): slices 1, 2 and 3 are written, on `talk-round` (folder rfl-release), joined with the old design's removal (a433e79ee), which goes live first.** Release 5.4, with its late-line fix, is joined in (00cbe463f).
> **The user said yes to the three together (2026-12-23, 10:45 PM), the news first and what was said under it; the main session releases them from the branch `talk-1` (42b555766).** Checked: "What's been checked", under the slices. BACKLOG 850 to 859, migration **0510**. They're live (5.8, and their second release in 5.13). **Slice 4, the one Chat, is built on 5.13 and waits for the user's look** ([RELEASE-TALK-4.md](RELEASE-TALK-4.md)).

**The user, 2026-12-23:** *"Chat; it feels disjointed. Discussions in watch alongs are lost."* Then, on the three ways: *"Chat Ill take your rec."*

**What they said yes to, in the words they read:**

1. **C. One Chat for the whole couch,** every show in it. Tapping a night opens the episode, with what you all said under the moment it was about. Each show keeps its Chat tab: the same Chat, on that show.
2. **A message to one friend is seen by the whole couch** once they've got to that point. Notes already sent stay private.
3. **"Casey watched Episode 12 and heard what you said",** once a night.
4. **"Riley revealed Episode 5" leaves the chat.**

**Where the design is:** the story https://claude.ai/artifact/GsW4rsVq15DZjX7eg3x97T, to tap through https://claude.ai/artifact/62eARju3tNoSvWzYBefJgb. [intent.md](design-round/talk/intent.md) (what's true, the rules, trying to spoil it),
[pfd.md](design-round/talk/pfd.md), [shape.md](design-round/talk/shape.md) (the parts, what cold readers changed). The lab, with no server: `node scripts/dev-test/talk-lab-shots.js stills --build`; the frames to
build to are its `c-*`, `live*`, `later*`, `push`, `answered`, `notes`, `tonight`, `behind-reads`. Compare each slice with them before showing it.

## The one guard

**Every word anybody typed leaves the server through one file, `src/lib/server/said.ts`, by one rule.** The rule is pure, `src/lib/game/said.ts` `mayRead(line, reader)`, and everything else (Chat, the episode's page, Home, the push, the bell,
the watch along, an emoji, an answer) asks it. (`src/lib/talk.ts` is the watch along's folding: a different thing, left alone.)

| The line | You may read it when |
| --- | --- |
| Yours | always |
| Said on an episode (`episode` ≥ 1) | you've seen that episode; **or** you're watching it along now and your clock is 30 seconds past its `at_ms` (no wait in a together session, as now) |
| Said to everybody, "Show it now" (`episode` = 0) | always |
| From before all this (`said_in` null) | today's rule says so (`chat-fold.ts` `isFolded`), **and** you've seen the episode worked out for it. The stricter of the two, for good |
| On a sport's game | you follow its team or league; and you aren't holding its score or behind it on your own clock (`push-events.ts` `notifyLeagueChat` has the whole rule today; Chat's page has only the phone's half) |
| Said in a watch along by somebody who doesn't share My watch along reactions | never, but in a together session with them, as now |
| By nobody on this couch, or you're a ghost there (`late-join.ts` `hiddenFromGroup`) | never |
| With no couch (watching alone) | only its writer |

- **An answer has the place of the line it answers,** copied as it's written, whoever wrote it and however far on they are. The box told them first.
- **What a line you may not read tells you: who said something on that episode, and nothing else.** Two names at most, "The couch" where there are more than five of you. Not how many, when, what kind, or that more has come. Its place in Chat is
  the episode's airing.
- **Today's leaks to close, by the same rule:** the watch along's `count` and "N more messages wait further on"; its `next`, and `callsRead`'s, which give the phone the minute of the next thing said (say it only when it's within 75 seconds: the phone looks by itself every 60, and one at the seam would come a tick late); Home's
  `waiting[].n` (`couch-talk.ts`); the unread badge, which counts folded lines.
- **`author_seen` is written on every line from now on,** at least the line's own episode. If a release is ever rolled back, the old readers fold by it, so nothing gets out.

**Who may name the table.** 16 files do once the old design is out (39 places before it). `tests/said-one-reader.test.js`, as `episode-notes.test.js` does it: the list of files allowed to say `chat_messages`, each with why, and only `said.ts` may select
`text` or `gif`. The rest count, move or delete:

| File | What it does | After |
| --- | --- | --- |
| couch-chat.ts, league-chat.ts, couch-hub.ts `feedFor`, push-events.ts `notifyCouchChat` | reads words | asks said.ts |
| `/api/leagues/[id]/chat` and its three | **sends every word to any member, folded only on the old design's phone page** | goes with `old-design-out`. **Join that first.** If it hasn't landed, this door is closed in slice 1 |
| couch-hub.ts accolades, couch-points.ts, profile.ts, desk-visits.ts | counts, from both tables | counts by `said_in`, so a line moved over isn't counted twice nor its kind changed |
| end-game.ts | moves a game's lines as it ends | still needed for the old ones; new ones have no `league_id` |
| sports/calls.ts, laps.ts, couch-joins.ts, reveal.ts, profile.ts (a new name) | by id | left, on the list |

## The columns (0510, additive, safe to run twice)

As drawn; what was built differs where slice 2's entry says so.

```sql
ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS episode int CHECK (episode >= 0),              -- 0: said to everybody, waits for nobody
  ADD COLUMN IF NOT EXISTS at_ms int CHECK (at_ms BETWEEN 0 AND 21600000),
  ADD COLUMN IF NOT EXISTS answers uuid REFERENCES chat_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS to_user text REFERENCES "user"(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS said_in text CHECK (said_in IN ('watch','note','episode','show','couch'));  -- where it was typed; null: before this
```

- **A fifth column the drawing didn't have, `said_in`.** Without it nothing can tell an old line (which keeps its old lock) from a new one, a "Note it" from a message, or a line typed on an episode from one typed to everybody whose episode is
  the app's guess. A guess is held to but never shown: no "on Survivor, Ep 12" over "dinner at seven?".
- **`chat_messages_scope_check` is widened** for two that don't fit it: a line said watching alone (a season, no couch) and one said to everybody on a couch following nothing (a couch, no season).
- **New lines say their couch and season and never a game** (`league_id` null). Today's say only the game, so a couch's lines can't be found in one look, and `room_bump` never fires for them. The old ones get theirs filled in from their
  game; their `league_id` stays, since end-game.ts and a rollback read it.
- **Indexes:** `(couch_id, created_at DESC) WHERE sports_league IS NULL` for Chat; `(couch_id, season_id, episode, at_ms) WHERE episode > 0` for a night.
- **Brought in from `watch_reactions`:** `text`, `note` and `gif`, with the same id, minute, episode, couch and time, `author_seen` = the episode. **13 lines on the December 22 copy.** The other 4 of its 17 are quick reactions nobody's been shown
  since the split; they stay. `ON CONFLICT (id) DO NOTHING`, and run again by the next release, for anything written between. The table's left alone for two releases.
- **Old Chat lines** (42): the last episode that had aired when each was typed, `said_in` null, no minute.
- **An account deleted:** Chat keeps a line with its writer's name, the watch along dropped it. A line with no couch goes with its writer; the rest keep Chat's way.
- The backup's lists name the columns (`scripts/backup-common.js`), and HOSTING.md gets the counts.

## The slices

Each is a release that could go out alone, shown to the main session (and by them to the user) before it goes up, with its frames at 390 beside the drawing's.

**1. One reader. Written.** `src/lib/server/said.ts` is the only file that selects anybody's words, and hands on only what `mayRead` allows; `tests/said-one-reader.test.js` keeps the list of who may name the tables. No migration.
*Whole when* `check-said-doors.js` (below) passes (**it does: 97 checks**) and Chat, Home and a watch along are the same to the pixel for somebody who's caught up (**to look at once a server may run**).

What it does beyond the list above, and what was decided:

- **What waits isn't sent at all.** Chat's answer has no folded lines any more, only `fold: { who, others, couch }`; a league's room has `held`, whose and on which game. The row stands where the episode aired or the game began, never where the first line was.
- **The poll's version covers only what you may read,** so one more line that waits moves nothing. The check says fifty more lines and asks for the same answer to the letter.
- **Two leaks nobody had listed.** Home read the couch's newest 40 lines, so fifty that wait pushed older words off it: the 40 are counted past what waits now. And who waits came newest first, which says who spoke last: the couch's own order now.
- **A league's Chat is held on the server.** It was the phone's alone, and it went by "hidden and not shown": now it's the shield's whole rule (a game before the league's hold window counts as seen; behind on your own clock, up to the moment you've reached). A lap on a held game isn't sent either.
  Following the league decides who's told (the push), not who may open its Chat.
- **"Show them anyway" still works** (`unfold=`, on the reads and on an emoji, edit or delete of what it showed), never past the last episode out. It goes with slice 4.
- **A ghost** (`late-join.ts`) has no Chat, as today, and still hears a watch along as their own clock reaches it, as today: the table above says never, but nothing past their moment comes that way.
- **A call's question** (`callLines`) is the one thing that doesn't ask: it's its game's name, told wherever the game is. The line it left in the room is held as any other.
- **Words** (impeccable clarify, then polish on the page): "Riley and Casey talked after Ep 6 aired", "Opens once you've seen Ep 6", "Show it anyway (may spoil Ep 6)" (it said "Show them" when it counted messages); "Riley talked about Zetas at Omegas", "Since it started"; Home's "Riley said something" for one thing or ten; Watch from says who, not how many lines.
- **What it costs** is in HOSTING.md, by `scripts/dev-test/said-cost.js`.

**2. Every line knows its place. Written.** 0510; `writeLine(db, line)` in `src/lib/server/said-write.ts`, the only insert, used by `sayAt`, `postCouchChat` and `postRoom`; the watch along reading and writing `chat_messages`; the 13 and the 42 filled in.
**Chat leaves out `said_in` watch and note until slice 4,** or they'd turn up there by date with nothing said about what they're on. Nothing on a screen changes.
*Whole when* `check-new-watch-along.js`, `check-late-line.js`, `check-talk.js` and `check-here.js` pass on the new table (**to run**) and a copy of production has every count it had (points, accolades, badges, visits: **it does**).

What was built, and decided:

- **The proof on production's own** (`check-said-same.js`, a throwaway copy of December 22's backup): 1,381 answers asked of the code before and of this, compared whole: Chat, its badge, Tonight's card and the watch along for everybody on a couch
  at every episode they could be on, Home, the couch, profiles, the desk's visits, a league's Chat. All the same. `check-line-places.js` holds the migration to the app (its air times, 42 old lines, 13 copied) and runs it twice.
- **A line in a show's Chat is on the last episode out when it's typed,** which is just what its airtime lock said. On a season at its own pace, on how far its writer had seen; if they hide where they are, the last one out. A question asked from Home
  about an episode is *on* it, known (`said_in` episode), so slice 3 shows it there.
- **`author_seen` stays empty on a line in a show's Chat that goes by airtime.** The table above says every line; but Home, the push and the held row word themselves by it ("from further along"), and the old readers hold such a line by its airtime
  anyway. Lines *on* an episode always carry it.
- **An old line with its writer's mark** is on that episode, never past the last one out: the last one out alone would have closed lines that are open today.
- **An account deleted** takes what it said watching alone with it (`deleteAccount`); a line on a couch keeps its writer's name.
- **Taken back, a line goes from both tables,** or the copy would bring it back.
- **The night's index starts with the season** (season, episode, couch, minute), so a person's own lines on an episode are counted by it too.
- **Two checks in the database** beside the drawing's: a line in a watch along has a minute, and a line that says where it was typed says its episode (a sport's goes by its game). A mistake of ours is refused as it's written, not lost to everybody but
  its writer.
- **The quick reactions** are refused now: no screen has sent one since the split. The old ones still count, from their own table.
- **A backup from before 0510** has its lines filled in as it's restored (`backup-common.js` REFILLS). A `--group` backup takes lines said alone and lines on no show.

**For the release:** 0510 and its code go up together, and **the copy runs after the switch** (`0510_watch_lines.after.sql`; db/migrate.js and deploy.sh learned `*.after.sql` for it, and everywhere but a deploy it runs in its order). The code before
would list the 13 watch along lines in Chat by their date, to people who've seen that episode (it folds them for anybody behind): so they aren't there till it's gone, and what's said in a watch along while it was still answering is copied with the
rest. For a second or two after the switch, a watch along opened doesn't have its old lines. If this release is put back, Chat there does list them, as above.

**3. The episode, with what you said. Written.** The first thing anybody sees. The episode's page tells the night with the talk in it, "How was it?" at its end holding the GIFs, and one box. "Talk about Episode N" goes. Tonight's "on the couch" becomes the one card (the structure audit
leaves that slot for it).
- The drawing had five moments; a real page has fifteen or more, in groups (Immunity, Tribal Council, Along the way). **Keep the page's groups and order.** A moment with talk becomes a plate where it stands. Talk away from any moment we know the
  minute of comes first, by its minute, as `plain` draws it.
- Minutes are known from `live_result_taps`, a call, and nothing else. Never guessed from a name in the words.
- `src/new/dev/talk-lab/rules.ts` (`tell`, `twoOf`, `threeOf`) is the start of the real thing; it moves to `src/lib/game/` with a test.

What was built, and decided:

- **The rules are `src/lib/game/told-night.ts`** (tests/told-night.test.js); the page's pieces `src/new/show/record/talk.tsx`; Tonight's card `src/new/show/tonight/couch.tsx`. The read and the write are `/api/seasons/[id]/talk/[n]` (`server/episode-talk.ts`), the words from
  `said.ts` `episodeLines` alone. One read an episode, asked for with the page's own and kept on the phone as they are; nothing polls (2 trips, 8 queries: HOSTING.md).
- **Where a line goes.** Who left and who won hold what was said as they did, in one piece with it. The rest comes straight under them, "Said while watching", by its minute, or under what happened then where the page has no row for that (it's on somebody's face).
  **Under the news and not over it,** where this plan had it first: with nothing scored, which is most nights, the page would open on grey cards and who left would be below them.
- **A busy night** stands three of those open, the ones with most in a line, over your team; "9 more" opens the rest. A moment shows three lines (who left and who won, two), one of yours that was answered always among them.
- **A line said up to half a minute before something was scored is about it:** people shout, then score.
- **A call says no minute of its own.** What decides it is the same tap that scores the moment.
- **Only what says it's on the episode is on its page.** What was typed in Chat is held to an episode we reckon, and the 42 old lines are too: they stay in Chat, by their date.
- **"How was it?"** has everyone's GIFs, yours first, and what's been said since; the foot's GIF row and "Talk about Episode N" are gone. A line said from the box lands there, and the page goes to it. A tap on your own offers "Take it back".
- **The box** is Chat's own, over the tab bar on every episode you've seen. It asks "How was Episode 11?", so it's plain that it lands under "How was it?" (a cold reader couldn't tell where it went); its GIF button is your GIF for the episode. On one a friend has got to and no further, it says "Don't give away Episode 11. Sam hasn't seen it": only of somebody who shares where they are. Words not sent are
  there on coming back. The bar for a fix stands on it; Fix takes its place.
- **What's said from it is in the show's Chat too,** by its date, till slice 4, and tells the couch as Chat does.
- **One you haven't seen** says "Riley and Casey talked about Episode 11. It's here when you've seen it", or nothing.
- **Tonight's "Episode N on the couch" is one card:** two lines with who and how far in, whose moment it was, the GIFs, and the way in. It hasn't the drawing's picture along its top: Last time's card is right over it, with the same one.
- **On your own** the page keeps what you noted, and the box is the same.
- A sport keeps its page and its Discuss. The night a castaway's story opens over itself (game-sheets.tsx) has no talk on it.
- To look at it: `scripts/dev-test/talk-night.js` (a made-up couch on Survivor 51's Episode 11: few, busy, plain, empty; its pictures, and its check).

**4. One Chat.** `/chat`, the posters, a night as a card, a held night as a row; each show's Chat tab the same page on that show; a league's Chat still its own page, its games a card here for those who follow it. The box asks one thing, only when
somebody who shares where they are is behind you: wait until they have, or show it now. *Somebody who hides where they are is never named there, and the line's held for them all the same.* Home's fifth line and On the couch from the same read. "Revealed" lines aren't drawn.
"Show them anyway" goes: a held night opens its episode, where Watch and "I've seen it" are.

**Worked out before building (2026-12-23, 11 PM; from the code as it stands, nothing of it written yet).** Compare with the lab's `c-chat`, `c-show`, `c-behind`, `c-empty`, `c-few`, `c-twelve`, `c-sport`, `c-home`.

*The read.* `GET /api/couches/[couchId]/chat?season=` (one show, or the couch's all), with `v` and `before`; its lines put in order by something pure (`src/lib/game/one-chat.ts`, with a test), so the phone draws and never sorts out who may see what.

- **One room over many shows.** `said.ts`'s `Room` has one reader; a line here needs its own season's (its mark and its fold). Give `Room` a reader for a row, and `waits` in SQL from a small table of the seasons asked (`unnest` of season, mark, fold mark, fold from), so a poll stays 32 characters and
  one more line that waits moves nothing. Where: `couch_id = $1`, no sport, the seasons you follow or play and aren't a ghost on. A watch along's lines only from somebody still on the couch who shares them, left out of the whole read and not only of the words, as `episodeLines` does.
- **A night is a card** where a line says it's on the episode (`said_in` watch, note, episode). It stands at the last thing said on it that you may read (so it comes down when somebody adds to it); its lines aren't sent, only the two or three that stand for them (`twoOf`), the last answer to each, whose moment it was, who talked
  and how many more. Count those in one grouped query, since the newest 300 can cut a night in half; and paging back, leave out a night that's already been shown further down.
- **A held night is a row** at the episode's airing, never moving: who, by `heldNights`' rule (an old line with no episode is on the first you haven't seen). A season with no airing: at its drop.
- **Everything else is a loose line** at its time: `show`, `couch`, and the old ones. In the couch's Chat it says "on Survivor" and never an episode, which is a guess; one said to everybody says nothing.
- **"Revealed" lines aren't sent.** `reveal.ts` goes on writing them: Tonight's "who's revealed it" is read from them (`revealedIn`).
- **A league you follow** (`league_follows`): each game talked about is a card, held as `leagueRoom` holds it, opening its thread in the league's Chat; what's said there about no game is a loose line, "on the NFL".

*The box.* Said to the couch from `/chat`, a line is `said_in` couch; from a show's Chat, `show`, as now. **It's held to the last episode out (`placeOf`), never to how far its writer says they've seen:** half the old lines' writers hadn't marked the episode they were talking about.

- From `/chat` it's held to one show: of those you follow, the last to air where somebody's still behind; with nobody behind, the last to air. The server chooses, and says so in the read (`box: { season, episode, behind }`). It asks "Casey hasn't seen Survivor, Episode 12 · Wait until they have / Show it now" only where one of those behind shares where
  they are. "Show it now" writes episode 0.
- **Somebody who doesn't follow the show a `couch` line is held to must read it at once,** or "dinner at seven?" is lost to them for good: `seenThrough` gives them 0. That's the one new case for `mayRead`, its SQL and `check-said-doors.js`.
- What it can't do: hold one line for two shows. Somebody behind on both is held by the later. Picking the show's poster first is exact.

*The page.* `/chat`, in `NEW_DESIGN_PREFIXES`, and the show's Chat tab drawing the same thing with its poster on and the tab bar under it (`SpaceFrame`: no show bar, no progress control there). A poster moves to that show's tab, All to `/chat`. Night cards on `tonight/couch.tsx`'s two lines; the last two nights open, the ones before a row each. Loose lines are `chat.tsx`'s `Line`, with the
day in the time ("Thu 9:12 AM") and no day dividers. Nothing said on a show: the last episode you've seen, who else has seen it, and the way to its page. A solo couch has no Chat, as now.

- The tab's number becomes a dot, as the drawing's: a watch along is thirty lines. The same dot on Home's way in and on the posters. Reading marks `couch_chat_reads` for each show on screen.
- **Home:** a Chat button in Channels' `Top` with the dot; `placeOf` (channels/talk.tsx) opens the episode for a line that's on one; On the couch's own link goes to `/chat`; `couchLines` takes in what's said in a watch along (`inChat` goes), with the episode the line says. Joining `home-below` first saves doing it twice: it moves what's under Home's picture.
- "Show them anyway" and `unfold` go everywhere, with AskSheet's "until you ask to see it". Keep `/api/seasons/[id]/chat` and its three for one release: a phone with the page open goes on asking.
- An emoji, an edit and a delete by a line's id, for the couch: `/api/couches/[couchId]/chat/[messageId]` and `/react`, held as the season's are (a `couch` line has no season to ask by). `postToCouch` (Share this, Ask, the reveal) stays as it is.

**What was built, and decided (2026-12-24):**

- **The page says itself under its name:** "Every show, no spoilers"; on a show, "About Survivor". (The user, of the app: "all too often I try to show off this app and get lost or have trouble explaining.")
- **The box asks only once there's something in it.** Drawn, the question stood there always; at rest it asked about nothing. It goes when the box is empty.
- **It's put as a question, its answers saying what each does:** "Could it spoil Survivor, Episode 11? Sam hasn't seen it · Yes, Sam waits / No, everybody now". Drawn, it was "Sam hasn't seen Survivor, Episode 11 · Wait until they have / Show it now", and both cold readers said it never asks
  anything, and couldn't say who else gets it.
- **Two cold readers, from the pictures alone** (a grandmother 7, a data lover 6): both could say who can read "Who's bringing snacks tonight?" after it's sent, and that nothing had been given away to Sam. Mended after them, in one batch: the question; a held row says what a tap is for ("To read it, watch it or say you've seen it"); "3 more on
  Episode 11's page"; whose moment it was, by name; a game's lines in the order they were said; two people never the same colour; the empty page's words. **Left for the user:** both would have an ordinary line go to everybody unless you say it could spoil something. It waits, as drawn, because a spoiler can't be taken back.
- **A line of yours that waits says so under it:** "Sam sees this after Survivor, Episode 11", with Show it now on it. Not drawn, and without it nobody could tell afterwards. Its writer's alone to tap; it's held to nothing from then on (`said-write.ts` `openLine`).
- **Live's rules, joined in** (release 5.13): the old lock on what's typed in a show's Chat is in the one Chat's SQL too; an edit by it is held as a line typed now (`editOnChat`), one to the couch by the show it waits for; a watch along's lines said privately are on no couch.
- **A held row never names somebody who hides where they are, or watches that show privately,** and a show you watch privately is never the one your line waits for (the row and the push would name it). On such a show's Chat, the box says the couch sees what you say there.
- **A league's held row** names whoever talked, as the league's own Chat does.
- **The dots stay while the page is open,** saying what's new since last time, and are gone coming back.
- **A loose line on a league** can be changed and take an emoji from here; one on a game is its thread's.
- **Home's bar:** the wordmark is smaller on a phone, and gone at 339px and under on a couch, so Games, Chat, the bell and you have their room (`check-home-bar.js`). The older Home, which goes out with its switch, has no button: a show's Chat tab, then All.
- **Left out, not half drawn:** "Casey answered you", polls, six emoji over the box: slices 5 and 6.
- To look at it with no server and no build: `page-here.js` draws Home, `/chat` and a show's tabs now; `chat-world.js` puts the couch up.

*Checks.* `check-new-chat.js` is about the old page and is written again; `check-said-doors.js` gets the new read, its badge, its ids and `before`, with the fifty more lines; `said-cost.js` and HOSTING.md the numbers; `talk-night.js` a second show and somebody who follows only one.

**5. Answering, and being heard.** A tap on a line, everywhere; the emoji in the watch along; the answer's push and its row in the bell with the box; "Casey watched Episode 12 and heard what you said" (once a night, only if Casey shares where they are and there was something of yours they could
hear). An answer to a line that hasn't been sent yet: the lost signal's key stands for it.

**6. Notes, Ask and polls folded in.** "Leave a note" and "Ask riley" become a line with a name on it, seen by the couch as any other. **Notes already in `episode_notes` are never copied and stay between the two people;** the table's read until none waits. A poll becomes a line with answers to tap.

### What an outside reader found in 1 to 3, and what it changed (2026-12-23, night)

[RELEASE-TALK-1.md](RELEASE-TALK-1.md) has the eight. What stands from now on, over the table and the slices above:

- **A line that stays its writer's is written on no couch** (`guard.ts` `keepsTo`: watched privately, or not on their shows), in the watch along and on an episode's page, and given back to them there on any couch. Nothing's left to a check on reading.
- **`said_in` show keeps the old lock too,** by when it was typed: its episode is a guess, and 0 when the app didn't know the show's dates.
- **An edit that says something new** moves the line's episode up to where one typed now would go; one that says it's on an episode stays there. On a sport's game that's begun it takes the moment of the edit.
- **Nobody who hides where they are is named as having talked about an episode** (`nightHeld`).
- **A call's words go by the same rule** (`lib/game/show-calls.ts` `mayHear`): a question somebody typed is heard at its moment or once the episode's seen, and never pushed; a call made watching privately is on no couch.
- **What's counted for somebody** (By the numbers, Couch points) leaves out what they may not read yet: `said.ts` `LINES_COUNTED`, the only way to count a couch's lines. So two people's tables can differ by a few points till they've both seen it.
- **The box's warning** counts everybody it could reach (`told-night.ts` `behindYou`): the ones on the episodes between by name, anybody further back or hidden never.

### What's been checked of 1 and 2 (2026-12-23)

Types clean; eslint clean; the unit set whole but for one test, put right since (`kept-shapes`: what phones kept of Chat and the watch along's card had changed shape, so their numbers in `kept-pages.ts` moved to 2 and the old copies are let go).
With no server: `check-said-doors.js`, `check-line-places.js`, `check-backup-restore.js`, `check-room-versions.js`, `check-said-same.js` on production's copy.

On the built package (37b6402a6) with no dev server, `scripts/dev-test/serve-routes.js --pages=`: the routes from this checkout with their stand-ins, the pages as they're shipped. **All pass:** `check-late-line.js`, `check-here.js`, `check-talk.js`; the API
halves of `check-new-watch-along.js` and `check-new-sharing.js`, and the league room in `check-sports-couch.js`. Looked at, at 390: Chat for somebody caught up and somebody behind, a league's held row, Home's "said something" (Channels), Watch from.

**Run again on a package with slice 3 in it (65b45406e, 2026-12-23, from 9:20 PM):** `check-new-chat.js` and `check-night-asks.js` pass whole. `check-new-streaming.js` has one fail, the "Drops in 3 days" below, which isn't the talk's. `check-new-watch-along.js` passes whole on 1ae6528d2 (the app as it is at `talk-1`): 216 checks to the live airing, and 39 of watching together (`--together`), run at 10:45 PM on an evening with nothing on air, since Tonight draws no planned night while something is. Three people by one clock, a pause for everyone, a line heard at once and kept at the minute they were all at, somebody late.

- **A tap on Set just after starting a watch along can be lost for a person, in the first two or three seconds.** Not to the page's hold: no write holds it there. The sheet "Your clock" gets its question about ads once the episode's length has been read, and grows upward as it does, so Set moves from under the thumb. BACKLOG 859,
  the lost signal's file (watch-along.tsx).

**Fails that aren't the talk's,** seen on the way: `check-sports-couch.js` (the Eagles' schedule has 4 games for 7, meetings, Pick'em on the rest of a season, a computer player's pick, "sports live by default", and its browser half looks for a card Home hasn't had since the redesign);
`check-new-sharing.js`'s Settings row; `check-new-streaming.js`'s "Drops in 3 days", said as 4 in the evening.

## Agreed with the lost signal (branch `watch-along-build`, docs/PLAN-lost-signal.md)

Their yes, 2026-12-23, to who writes what for a line:

| | Whose |
| --- | --- |
| The queue on the phone, `sent_lines` (0508: user, key, line, at), the transaction round a send, "Waiting to send" | theirs |
| `writeLine(db, line)`, which takes the Pool or their client and **only inserts**. The push, the reads after and anything slow stay in `sayAt` and `postRoom`, after the transaction commits, so a second try pushes nothing | this plan's |

- **Whoever lands first:** if they do, their wrapper is round `sayAt`'s insert as it stands and slice 2 moves that one insert inside it. Nobody waits. They start on the queue on December 24, calls first and words last.
- **Ids stay** as lines are copied, so `sent_lines.line` is still right.
- **0510 copies `created_at` as it was, never now().** Their late-line fix asks for what's been written since the last read, whatever its minute: a fresh time would put a whole night's lines on every open phone at once. A watch along may be open as
  it runs, so the reads and writes switch in the same release as the copy.
- **Start slice 2 from a tree that has 2d7bbeb20** (the late-line fix, on `watch-along-build`; not in fc65a2379). It changes `watchRead`'s SQL, takes `heard` in and gives `asOf` back. The minute's test and the written-since test stay one OR inside the
  same scope, so nothing past somebody's moment comes in by it. `check-late-line.js` calls only the routes and should pass unchanged.
- **An answer to a line not sent yet** (slice 5, after their slice 3): the phone sends the key, the server finds it in `sent_lines` for that same person. If the line was taken back meanwhile, the answer goes in as a line of its own at its own
  minute, never lost.
- Nobody uses the "N messages wait further on" count but the words themselves.
- Since slice 2 only the counts read `watch_reactions`, for its quick reactions. The night's ask needs nothing: 0479's trigger already fires for a chat row with a season and a couch.

## The check that tries to get past it

`scripts/dev-test/check-said-doors.js` (it calls the routes in its own process, no server: `in-process.js`): a zt couch of four on a season (one caught up, one an episode behind, one watching that episode now at 20:00, one who hides where they are), a line of every kind on the next episode, each with a word that appears nowhere else. As the one behind, **every
door is asked and the whole answer searched for any of those words, for a count, and for a minute:**

- Chat: plain, `v=`, `since=` (and a made-up one), `before=`, `unfold=`; its unread count; its page
- a message by its id: edit, delete, an emoji on it, answering it (the refusal mustn't quote it, or say it exists: 404, as for one that isn't there)
- Home's read and its night; the couch's page; By the numbers; a profile
- the watch along at 0:00, on an episode further on than your next (refused whatever minute you say), with `open=1`, `since=-1`, `together=` a session that isn't yours, its night poll and its `next`
- the episode's page and every read under it (what was said on it: only whose, till it's seen; and what somebody says there); the GIFs; the polls
- the push, for "Skip possible spoilers" and for "Every message"; the bell
- a league's chat holding the scores, and behind on your own clock
- a line of every `said_in`, typed long before the episode aired; one on the episode after; one said to everybody, which is there; and what each way of saying something writes
- asked again after the one behind marks it seen, then **unmarks** it: gone again
- the row for a held night the same to the letter with one line in it and with fifty, a GIF among them

It must fail when `mayRead` is made to say yes, or it isn't looking: it asks every door again with `stand-ins/said-open.ts` in the rule's place, and each must let its word out. (The page itself, drawn on the server, isn't one of its doors yet: `check-couch-talk.js` reads Home's.) `talk-lab-shots.js held` is the same for the drawing.

## What must not break

- The rules in PLAN-watch-along-talk.md, "The rules": people always win, no ready-made lines.
- A push for what's said in a watch along: none, then only to whoever's answered.
- The live server: Chat opens in two trips; a night is one query beside the page's own. Say the measured numbers in HOSTING.md.
- "Waiting to send" is the lost signal's word, and the only one for it. The drawing's "Sending" is retired.

## Noticed on the way, and whose it is

- **The night's ask still moves the moment anything's written** (`room_versions`, 0479): somebody reading their own phone's traffic can tell that something was said, or scored, or called, just then; not what, whose, or at what minute. Left: it's what brings a line on time. BACKLOG 858.
- **"Show the score" on a held game you're watching as if live** does nothing in its league's Chat (true before this: the recording holds it, shown or not). BACKLOG 857.
- **Home still says how many notes wait** ("left you 2 notes"): they're between two people, and go with slice 6.

- **A link tapped within about half a second of a page loaded whole can go nowhere.** Seen on Tonight, two times in three: the next page is asked for (`_rsc`), comes back, and the app stays where it was; a second later the same tap works. The new card and the recap's own "Ep 11 in full" alike, so
  it's the app's, not the talk's, and only after a full load (a link from outside, the app opened cold), never moving about in it. BACKLOG 881.
- **The story counted 17 watch along lines; 13 were typed.** The other four are quick reactions. Told to the main session.
- `next` can't be exact and also say nothing. Seventy-five seconds is what's left of it: somebody reading their own phone's traffic can learn that a friend spoke in the next minute.
- Whoever has an episode as their next may open its watch along at any minute they like and read what's there. That's saying "I'm there", as "I've seen it" is, and it's theirs to say.
