# Channels: the hub, picked (2026-12-22)

> **Status:** a mock on the app's real reads, for the user's yes. Nothing in the app has changed. The build plan is
> [../PLAN-hub.md](../PLAN-hub.md). The story: https://claude.ai/artifact/HwsmuzGHZWkhfdEzs5qixq (private).

The user: "I agree with channels being better. I did like Lit too but channels seems more complete." Their questions and the main
session's notes on both sheets are answered below. Impeccable: shape, bolder, animate, overdrive on the first views; clarify and layout
on the channel; one critique (two separate reviewers), one batch.

- **The lab:** `/home/hub-stage` (`src/new/dev/hub-stage/`): development and localhost only, 404 anywhere else. `?ch=` opens a channel by
  part of its name; `?art=none|nocut`, `?names=long`, `?scores=1`, `?idea=wait|recap`.
- **The world:** `hub-i-world.js up --stage=A3|B3|B4|C3|D3|E3|F3|F4|G3|L3|M3|N3|O3|R3|S3|T3|W3`; the real NFL week `hub-j-sports.js`;
  the cut-outs `hub-j-cutouts.py`; stills and films `hub-j-shots.js`. Frames and pictures stay in `.ui-atlas/hub-j` and `public/test-art`
  (both ignored).

## The page: five lines, always in the same place

1. **The name,** at the top, in the same place on every channel, and under it **the way in: "Go to show"** ("Go to Patriots", "Go to NFL"; the user,
   2026-12-24). The picture and a second tap on the lit poster go in too. The picture is set to the name, never it to the picture.
2. **What the show says** ("Episode 8, tomorrow at 8 PM", "Out since Thursday", "You're up to date"), and under it how I'm doing ("You're
   2nd, 7 points behind Riley"). Words, not a link.
3. **Where everyone is,** with no tap.
4. **One thing to do.**
5. **The newest thing** anyone did or said, with one way to answer.

Then the row of posters, and the league in a line. Under the first view: where everyone is on everything, the couch's talk, a number when
one surprises, and the rest of the hub's pages.

**The calm rule** (the main session's): the first view holds one thing to do, one piece of news, and the row. With two moves due the bar
says "then 1 more" and Games wears a 2; the second move has no line of its own.

## The rules

- **Which channel it opens on: what can't wait.** A game that's on, then the soonest move due, then tonight's show, then an episode I
  haven't seen, then what starts next. A friend's news never takes the page; it's the fifth line on whichever opens. Back from a show
  lands on the channel I left.
- **The row's order:** what it opened on; then mine that have something for me; then mine that don't; then, past a gap, what only the
  others watch; then the shelf of finished ones. Inside each, always the order I took them up in, so a poster stays where I left it. The
  light says what's new, not the order.
- **Lit (pass A's):** the channel's colours fall down the page; in the row, what has something for me glows and the rest stands by, dim.
- **The due move is never out of sight.** On its own channel it's the yellow bar. On any other, Games' count turns yellow. When a live
  game takes the page, the fifth line is the move ("Set your lineup. Survivor, by 8 PM Wednesday"). One yellow a screen either way.
- **On the air** the bar turns yellow with nothing due here: Watch along, who's in, and their faces stand on the episode they're in.
- **Where everyone is:** up to five, each by name over their episode, the next one waiting at the end of the line. Six or more: who's
  behind, me with whoever's level, who's ahead; a group of one is a name. A tap has all of them, each with one thing to do: ask, or leave
  a note. Someone who hides where they are is on none of it.
- **I've seen it** is on the bar beside Watch: the hub lives on people moving their mark, and most episodes are watched on a TV.
- **Said once.** News that only repeats the bar ("Riley has seen it") gives its line to the note, or the last word about the show.
- **Episodes are said as episodes:** "8 of 13 episodes out", "all 13 episodes are out", never "13 of 13 out", which on Survivor is everybody gone
  home (2026-12-23; lib/hub/channels.ts outWords).
- **The fifth line, in order:** (a due move, when something live took the page); who's in it now; a note I've just reached; who just
  finished one; a note waiting further on; the last word or GIF, with its episode; the night it aired, for someone alone. News of another
  show wears that show's poster, and a tap goes to its channel. Play's what-if (being designed beside this) goes here when all of those
  are empty.
- **My place in the game** is the line under what the show says while something's asked of me, and a line of its own, with a tap to the
  game, when nothing is.
- **Scores are held** unless I've asked, live, final and in the league's line, as everywhere. What's never held: that it's on, who's in it
  and the way in. Before it starts, when it starts is the big number; the score takes its place.
- **The name stands behind the person** when it can be read there: one person, a one-line name, no more than a quarter of it covered, and
  their head crossing only the lower half of the letters. Otherwise it's in front, whole. No picture at all: a colour of the show's own,
  the same every time, on the page, its poster and its light. A cut-out that came out badly: one switch on the show's page on the desk,
  and the name is in front again.
- **A season from years ago:** its poster is its picture, no dates, how far I am, the pace I'm going at, and the talk from the night it
  aired.
- **A number that surprises, or none:** three or more, and it's someone on my team who leads it alone, or a thing only one person has done
  and just now, or a lead of twice the next. Otherwise the space goes.

## The states drawn

A move due; a new episode; tonight in 40 minutes with friends in; on the air; watched and waiting; a friend just caught up; a friend
starting one I finished; someone else's show; my team tomorrow, on now, after (held and told); a 2014 season alone; three weeks to a
premiere. Couches of one, two (new), three and twelve; a watcher with no games; someone who follows no sport beside a friend watching the
Patriots ("Riley is watching the Patriots", nothing else). 390 x 844 and 390 x 667 (all five lines, the row and the league fit both),
light mode (the first view stays Night, the page under it follows the theme), reduced motion, no picture, a cut-out taken off, and the
longest two teams there are.

## Motion

Everything moves by transform and opacity, under half a second a move; only what's on now, or in its last hour, loops.
- **A thumb along the row** moves the row and nothing else: slide to look, tap to go (the user, 2026-12-24). The lit edge belongs to the
  show you're on, and goes out of sight with its poster. When the show changes the row follows by itself, calmly, no further than it must.
- **From one show to the next** its picture comes in over the last, never through black; the person moves further than what's behind them.
- **Opening with news:** the friend's face lands on their show's poster; a new episode's poster flashes on.
- **A move done:** Home says "Your lineup is set", it leaves, and the next takes its place.
- **I've seen it:** my face steps along the line; the note that waited there opens.
- **My team scores:** the score rolls and the word crosses the page in their colour.
- **Into a show:** the app's own tune in, from this picture; back drops into it.
- **Reduced motion:** everything at its end; "done" crossfades.

## Where today's hub went

| Today | In Channels | |
|---|---|---|
| Couch switcher, bell | the same corner | kept |
| Games (Start a game) | the same button, wearing how many moves are due | kept; what it opens is being designed (pass A, Play) |
| Settings' gear | your face, top right: Your settings is already a row on that sheet | moved |
| Up next: the show, when, the due move | the channel it opens on | kept |
| "Also Pool Party" | "then 1 more" on the bar; Games' count | folded |
| Results to reveal, final results, a draft waiting, a game to join | the bar, as a move | kept, not drawn |
| A planned night and Join | "Watch along, Casey and Riley are in" | kept; the days before aren't drawn |
| The champion plate | the finished show's channel | not drawn |
| Rows of how each game stands | a line on each show's channel; all of them in Games | moved |
| On TV and the guide | every poster's word says when; the guide is under More | moved down |
| Scores strip | my team is a channel (built: slice 4); the league is one line, two rows taller while games are on (scores only if asked for) | replaced |
| Your games on a sport | the team's channel | not drawn past a match-up |
| Your shows (bands, the faces' ruler) | the row, and Where everyone is under it | replaced |
| Start a game on a show's band | Games | moved |
| League cards, their art | the league's line | dropped as a card |
| Finished fold | the shelf at the row's end | kept |
| Add a show | the row's last tile, and More | kept |
| The feed, Open chat | the fifth line, and On the couch | kept |
| "Joined", "added a show", "started a game", bingo lines | a face on the line, a poster past the gap, Games, the show | dropped as a log |
| Rankings, By the numbers, Previously on, trophies | More | kept |
| Get the couch going | Start here, for a new couch | kept |
| The tour; `?start=1`; `?page=` | the tour's steps need pointing at the new parts; addresses kept | to do |
| Solo hub | a couch of one is this same page; someone on no couch at all | to do |

## What it costs

By PLAN-speed.md's live price: trips in a row x 16 ms + CPU here x 3.2. Queries timed on the lab's couch of three (local, warm).

| Piece | Read | Added |
|---|---|---|
| The row, what each says, the line, where everyone is | the home read as today | nothing |
| Who just watched, when I started and finished | three columns on the follows the home read makes | nothing measurable. `updated_at` also moves on following or hiding: the mark needs a time of its own |
| Notes and the last word | the 40 rows the feed reads today | nothing; the count and the last one are kept from it |
| A GIF a show | one query beside the feed's (0.4 ms there, 0.3 ms of CPU) | about 1 ms, no trip in a row |
| My place in each game | the couch read's cards, as today | nothing |
| My team and the league | today's strip's reads | nothing |
| A number that surprises | the season's stats (200 to 490 ms a show here) | too dear on open: made with the season's card when results land, kept a mark |
| Cut-outs | two files a show, 60 to 280 KB together, made once | pictures: only the channel and the one either side load |

The page paints from the kept home read, as today; the fifth line and my place come with the couch read, in room already held for them.

## Two ideas of mine

1. **"Wait for me?"** When you and a friend are on the same episode and the next one's out, either can ask the other to wait. The channel
   says "Saved for you and Casey", and asks before you start it alone. It's the nicest thing people already do by text.
2. **"It's been three weeks. Remind me."** Coming back to a show after a while, one tap has where the last episode left everyone (Previously
   on, up to my episode), before I press Watch.

(The note left at an episode was the main session's, from the user's list.)

## The critique, and what was done

Design: 25/40 before the batch, "authored, not interchangeable"; its first three and most of the rest were taken.
- **Taken:** the due move out of sight off its channel (now Games' yellow count); a play triangle on something that doesn't play (now the
  faces of who's seen it); no way to say I'd seen one; the way into the show unmarked (a chevron, and the lit poster's second tap); one
  fact said three times; the twelve-person line putting "with you" ahead of you; on air looking like any night; my place vanishing when
  something's due; the letter his head hid; a team's channel with a hole in it; every show with no picture the same navy; words across an
  old poster's logo; small counts as big numbers; the row's order moving daily.
- **Taken from the technical pass:** header and picture contrast, focus rings a clip cut off, reduced motion for the inline moves, names for
  picture buttons, 44 px targets, tab order, a scoring flash unreadable on a light second colour.
- **Not taken:** the bar saying "Watch along, Episode 9" for an episode of my own to watch (Watch is what I'm doing; the talk is a bonus);
  "On Peacock" on it (the app doesn't always know where it streams).

## Left for the build, or for the user

- The two tab controls on a show's lineup sheet still have a white chosen block, against the No White Blocks rule. Seen while filming;
  not this branch's.
- `Cross-Origin` noise: the show's colour is read from a picture the hub may already hold without leave to read it, so it falls back to a
  stock colour (`tune-in.tsx colourOf`). Asking for the small file of the same picture fixes it; the lab does.
- The desk's switch for a bad cut-out, and who runs the job for a new show.
- Not checked: a real phone's smoothness, a phone narrower than 390, screen readers by ear.
