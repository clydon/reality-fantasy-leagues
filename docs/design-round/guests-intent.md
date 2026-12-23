# Guests: the page spec (Intent)

The frames, in order, with their words: https://claude.ai/artifact/5MT12aWQDdTxjaZFKYYcSX (source: `.ui-atlas/stories/guests/sheet/make.js`).
The ids below are that sheet's.

## Who, and what each has to be able to do

| Who | The job | It's failed if |
|---|---|---|
| Grandma, texted a link | Tap a face, put the phone down, find out on Thursday | she meets a word like "account", a menu, or a password |
| A coworker, ten seconds | Know whose it is and make one pick | anything stands between the link and the pick |
| A stream's crowd, 25 then 100 | A name, then in the room, playing | they wait with nothing to do, or can't find the thing they were just asked |
| Someone out to spoil it | nothing | another person's seat, name or night is touched |

## The rules every screen keeps

1. **The first move comes before any question.** (The user, 2026-12-22.)
2. **One page per link.** It changes with the night; it never becomes a menu. No tabs, bell, settings or couch switcher.
3. **A result is never on the way in.** The preview, the page and the email say which episode, never how it went. "Have you watched
   Wednesday's?" comes before every result (A7).
4. **A stranger sees how many, never who.** Names show once you're in.
5. **What's true is said.** "Not saved yet" when it isn't. A draft that turned someone down says "This draft has its people", which is true
   of a full one too.
6. **Never a dead end.** Full, late, turned down, finished and over the limit each have one main thing to do.
7. **One offer to stay, once,** at the end, with a way out as plain as the way in.

## Door A, a game's link

| Situation | In rank order | Left out, and why |
|---|---|---|
| A2 arriving | whose, the question, the faces, how many have picked | who has picked (rule 4), the standings (rule 3), how the game works (nothing needs it yet) |
| A3 picked | the face marked theirs, Save your pick: name, Google, email, Not now | "Create an account", a password, terms as a tick box |
| A4 the email | the pick, one button to our page, there the pick again and Yes, save it | saving on the link itself: an office's mail scanner opens links and would spend it |
| A5 saved | You're in, the face, when they'll know, who's playing | the standings, the next thing to do: there isn't one |
| A6 not now | the face, Not saved yet, Save it | a second ask, a countdown |
| A7 back after the show | have you watched, yes or not yet | the result, a hint of it |
| A8 how it went | right or not, the face, the table, next week's question | |
| A9 the season's over | their place, who won, the one offer | |

**A draft where nobody shares:** D1 seats and Ask to join; D2 the waiting room, where they put people in order (the app's draft already
drafts from a list when someone's away); D3 the organizer, told once; D4 in; D5 full or turned down, with their own team first, backing
one second, a seat if one opens last; D6 and D7 what those two become.

**Other first moves:** a lineup or a shared team saves after the whole set, not the first of three; bingo deals a card and saves when it's
kept; a week's Pick'em after the first game picked.

## Door B, a watch party's link

| Situation | In rank order | Left out, and why |
|---|---|---|
| B2 the name | what's on, whose party, how many are here, the name with its animal, Join | who's here: names aren't handed to strangers |
| B3 the lobby | how many, the animals arriving, the warm-up, who starts it | names in a crowd: a rude one would be on somebody's stream |
| B4 the start | the count, what the room said | |
| B5 play | the game, the call, the chips, their points and place, the talk | the host's tools, anything about the couch |
| B7 the table | the top five, you and the two around you, of how many | all hundred |
| B9 back | where the room is now, how many calls went by | any question |
| B11 full | that it's full, tonight's same calls alone, try again | |
| B12 the end | the top three on every phone at once, then C | |

**Who hosts** sees the same room with Start (H2), then two taps to anyone in it (H3): quiet them, take them out, and beside those lock the
door and end the party.

## Door C, the end

Their night, then one offer: a show they watch, their animal on it, empty seats, Start it. It's the hub's own page (Channels), so what they
say yes to is what they get.

## What could be known only by reading the code

- **The email's link must land on our page, not on Better Auth's.** Its `magic-link` verifies on a GET and spends the token on the first one
  (`plugins/magic-link/index.mjs`), and mail scanners fetch links. So the email opens our page, and its button does the verifying.
- **The pick can't live only on the phone.** The email may open in a different browser than the one the pick was made in (a link opened inside
  another app). It's kept on the server under the token, and dropped when the token is.
- **Google won't sign anyone in from inside another app's browser** (its policy since 2021: `disallowed_useragent`). There, the email is
  offered first. Which apps do this has to be tried on a phone: nobody's documented Discord's.
- **There's no edge in front of the site.** Cloudflare is DNS only (docs/DEPLOY.md), so one answer shared by a hundred phones has to be made and
  handed out by the app.
- **A call's read costs about 41 ms of the live server's processor, 4.6 times a minute a phone** (docs/HOSTING.md, 2026-12-22). Twenty-five
  phones are 79 ms a second of the 125 it has for good; a hundred are 314. So a hundred needs the shared answer, not a tuned read.
- **There's no check on names today,** no anonymous sign-in, no pass, and no QR drawn.

## Asked with the sheet (2 and 3 went ahead on the main session's yes; 1 is still the user's, and what changed since is in guests-shape.md)

1. A link made for one named person is enough by itself (A10 to A12). Recommended: yes.
2. The end is one offer, C2. Recommended: yes.
3. Football parties before show parties. Recommended: yes; a show's calls need the host to say what happened.
