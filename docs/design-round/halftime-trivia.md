# Trivia at half-time, in a party

> **Status (2026-12-25): built on branch `halftime`, for release 5.20.** The user, December 24, 11:25 PM: "Yes trivia halftime." Then: "Actually halftime trivia will be like the in game calls. But no
> points. Right?" Right. The rooms it's in: [PLAN-guests.md](../PLAN-guests.md), "2a to 2c as built"; the lobby's: the same page, "Trivia in the lobby".

**What for.** Half-time was the one dull stretch of the first real night: thirteen minutes with three settled questions on the screen and nothing to do. The point of half-time is the talk, so this gives it
something to be about and stays out of its way.

## What happens

| When | On the phone |
|---|---|
| The half ends | What was riding to it is settled, and half-time's own betting question comes, as before |
| Once that's shut on the phone that's furthest behind: 45 seconds to 2 minutes in | One card: "Trivia for the crown. Ten questions, no points. Most right wears it for the 2nd half", and whose the crown is now: "It's up for grabs again" |
| Ten times | A question, up to 15 seconds, less once everybody who's playing is in; who said what; which it was. Then nothing but the talk, till at least 20 seconds after it came up. About four minutes in all |
| Then | The crown changes heads on a card of its own. One line in the talk says so |
| Till the kick-off | A line under the field: "Mo has the crown", and "10 more questions". It takes two of you |
| The second half kicks off, on that phone | It's gone, whatever it was in the middle of. A phone that's behind has what was up told to it, and then the talk till its own kick-off |

## Decided, and why

- **The game's own card** (`Plate`, `Pair`), in its own place, out, shut and told in the same three beats. What's different is what isn't there: no chips, no chances, no prize. **A paper crown and the word
  Trivia stand where the two teams' marks do, and "No points" is said where the chips were,** which is where somebody who's been betting for an hour looks. Never the two players a question with points on it is
  between, half-time's own above all: a tick on one of them would read as how that one came out. (It comes up after the phones have said what they'd ask, so the room leaves those two out itself.)
- **Both numbers are the answer.** They come up under the two names, the right one green with a tick whoever said it, and under them who had it: "You had it, with Mo". The question stays over them.
- **"Who had more catches this season, before today?"** ESPN's numbers don't have the first half in them, so it's asked as that. It's about whoever's been in the game first, and never something the first half has
  turned round: "Smith had more" while Collins has caught him up is an argument, not trivia. Nobody's number twice: 61 on the screen is half the answer to the next one.
- **Everybody at once, not each in their own time.** Nothing's happening on anybody's television, so what's said about a question is said beside it. It waits for the furthest behind to have seen the half end,
  bet and shut; from then on it's the same moment on every phone.
- **What's typed comes at once too, to a phone that's behind,** for eleven minutes from the half's real end (ESPN's time for it): or the talk about a question reaches it fifty seconds late. Never before that
  phone's own half-time has come, since "WHAT A KICK" ten seconds in is the field goal its television hasn't shown. *Eleven:* the shortest half-time of 2025's 285 games ran 13 and a half minutes, the middle one 14 and a third.
- **The crown stays where it was till the round's over, then moves once.** Moving it as they went (the lobby's way) would be ten small things to notice; this is one. The quickest has it on a level, and it says so.
- **Ten more are on top of the ten there've been,** and every word of it says that: "10 more questions", "Ten more for the crown", "11 of 20", "13 of 15 right over both rounds". A fresh start would hand the crown to
  whoever had three right in the four there was time for.
- **It takes two of you to have more** (one in ten of a crowd). Whoever asks first is told so there and then: "You asked for 10 more. It takes one more of you"; everybody else sees who asked.
- **It goes on with whoever's there.** Two of you, and one locks their phone: what's up shuts once whoever's looking is in, and the next comes when it would have. Back, they're in from the next one, and waited for
  as somebody who's just come in is. **The crown needs two who've answered something,** or it stays where it was, and whoever's played alone is told so: "You had 9 right. It takes two to win the crown".
- **No Skip.** It goes by itself and costs nothing.
- **Nothing piles up.** No line in the talk for a question, no count of what was missed. Three that nobody taps and it stops.
- **One thing asked at a time.** While a round's on, what the room asks that can wait does (how you're watching, whether your phone waits long enough). A vote or somebody at the door comes all the same, and on a phone
  without the height for both the trivia gives way.
- **The talk has the height.** What you've got riding is under the card while it's up. On a short phone, or with large text, the crown goes in with the small line. The last thing anybody said stays at the foot
  whatever slides out over it, which it didn't for a question with points on it either.
- **One switch,** "Trivia", for this and the lobby's: in the lobby, and on the night's sheet under Who's here, since half-time is when a host might want it off.

## Who says it's half-time

The room can't read a play. Each phone says so when its own plays get there, with what it would ask; the room starts a round when two people's phones have, on two connections (or the host's own Wi-Fi), one in
ten of a crowd. What most of them would ask is what's asked, as ids; each phone writes the words from its own numbers. **Two phones that lie start a round nobody else sees:** a phone shows
it only while its own plays are at half-time, and only a round called then counts. **A question counts for the crown if it opened before the kick-off, by ESPN's own time for it.** That's one time, the same on every
phone, so the one that was fifty seconds behind, somebody who came in halfway, one that lost its signal and one opened in the 4th quarter all end with the same crown. What opens after it isn't asked, not even on a phone
that's still at half-time: "You had it", and a count that didn't move.

`src/play/room/half.ts` is all of that; `half-card.tsx` draws it; the room's side is `halfTime`, `halfAt` and `callRound` in `rooms/src/room.ts`; the times are `HALF` in `protocol.ts`.

## Checked

| | |
|---|---|
| `tests/rooms.test.js` | The attacks: one phone, however often; two on one connection; junk, long and stale lists; when it may start; a round, a rest, a room gone quiet, a phone put down; another round; a hundred |
| `tests/half-time.test.js` | What's asked, and whose crown it is |
| `tests/rooms-night.test.js` | A real game's half-time, whole: one phone fifty seconds behind, one that comes in halfway, one whose signal goes, the kick-off cutting a question off: the same crown. Two phones that start one in the middle of a drive. Two of you, one with the page closed for a minute. What's typed as the half ends |
| `scripts/dev-test/check-half-time.js` | In the browser, from a room started a minute before half-time to the second half's kick-off: with two of you (`--closed=60`: one of them gone for a minute of it), five, and a hundred |

## The critique, and its one batch of fixes

A cold read of seventeen frames by somebody who'd been told nothing (as a grandmother who doesn't follow football, as a friend who wants to win, as a design director), then Impeccable's detector, which found nothing.

| Found | Now |
|---|---|
| At a glance the free card and the one that costs are the same card, once with the same two men on it. "No points" settled it in three seconds | "Trivia" is a tag, and it's never the two there are points on |
| A wrong answer of yours was the brightest thing on the card: "so Lemon won?" | Only the right one's lit, in green, whoever said it |
| "Another round" of what? And "13 of 15" after "9 of 10": it sounded like a fresh start | "10 more questions", counted on from the last |
| Never her own score, only the leader's | "Mo has 6 right, you have 4"; "You had 7, 2nd of 4" |
| Collins's catches asked twice in a round, his number known by the second | Nobody's number twice |
| "Has your phone known before your TV?" on top of "Sam wants another round" | It waits |
| Words cut through their middle at the top of the talk | They fade out |

**Left, and open.** *No way to sit a round out:* the reader wanted one; it goes by itself, and the talk's still there under it. *The field takes 140 of 760 px at half-time and has nothing to say:* folded to a line,
the talk would have it. *The two cards are still one shape,* which is what was asked for.
