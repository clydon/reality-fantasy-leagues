# Take a sip: one list on the table, drawn

**Yes, 2027-01-01, and built as drawn on `sip-build`** (docs/PLAN-show-calls.md, "Take a sip"). What follows is the drawing as it was shown. Note 1130: "Sips is a drinking game, but it strays from the ultra casual 'here's a
list of things, drink when it occurs if you remember'." Drawn 2026-12-31 on `games-draw`: Intent, then Perception-First Design, then Impeccable, once each, one
check, one batch of fixes.

- The drawing: `src/new/dev/sip-lab/` (`node scripts/dev-test/lab-static.js sip-lab`). Its pictures: `scripts/dev-test/games-shots-lab.js sip-lab`.
- Its lists come from the app's own bank. Survivor 51 Episode 8's is kept in `bank.json` (`cap-world.js list`); football and a drama are read from `src/lib/game/sip/lists.ts`.
- How a list's made: `src/lib/game/sip/list.ts`, tested in `tests/sip.test.js` over a hundred lists of each.

## 1. The idea

**One page, put down on the table.** Six things that happen a lot, under Take a sip. One that hardly ever does, under Finish it. No names, no numbers,
nothing to tap, nothing kept. If you remember, you sip.

| | It has to pass |
|---|---|
| R1 | Read from the far end of a couch: one size of letter, the largest the longest line allows, and bigger with the phone on its side |
| R2 | Nobody has to touch it. Locked, ignored or put down face up, it still works |
| R3 | The whole rule is the two headings |
| R4 | It's never over the talk |

## 2. The screens

**The list** (`?at=list`, `&on=sport`, `&on=story`). The show's or the sport's own picture goes dark at the top. The heading with a glass, six lines, and a lifted panel for
Finish it with an empty glass. At the foot: New list and Send it. The screen's kept lit while it's up (`useWakeLock`, as the watch along does). After New list,
Undo is where the show's name was; nothing else moves.

**On its side** (`sideways`). A line goes all the way across, in letters up to 48 px (about 33 stood up), with the two headings down the side.

**Changing a line** (`swap`, `write`). Tap it: five others about as common, or your own words. It changes on everybody's phone.

**Sent** (`picture`). Send it opens the phone's own share with the list as a picture, for a group chat or somebody with no app. No names in it.

**Its doors.** Before: a row on Tonight and on a sports game's page, and in Start a game (`door`). During: once there's a list, a button by the people who are here
(`watch`); before there is one, Make a game's row, as now. It opens over the watch along, and Back is the talk.

**Everybody has the same list.** One for each couch for each episode or game, from the first person to open it. Anybody can change it, and there's nothing to agree to.
It's on the page of somebody who's behind when they get there. There's nothing about the episode in it: it's made before, from what usually happens.

## 3. What goes on it

1. The bank as it is: the kind's list (`lists.ts`), what this show has (`WITH`), the show's own moments and how often they've come (`own.ts`).
2. The rare one is picked first: about once a night, something you see and not a word, the show's own if it has one. Nothing else on the list is about the same thing.
3. Six that come twice or more, two of the show's own first, at most two things people say, the most common at the top.
4. "Somebody says "honestly"" is "Honestly" in quote marks. Nobody needs telling.
5. 26 letters at most, so a line's one line. Longer ones stay in the bank and aren't drawn; most can be said shorter.
6. Nothing in the bank names or points at a person. What somebody types goes through the same word check as now.

## 4. What stays and what goes

| Stays | Goes |
|---|---|
| The bank, and how often each comes (now only the order) | A card each, and who has which |
| Words of your own | The tiles to tap, over the talk |
| One for each couch for each night | "Mo, take a sip", the strip that says whose |
| The picture behind it | The counts, and the page at the end |
| The door in Make a game and in Start a game | "About 5 times", "Anything in the glass. Cocoa counts.", "Sit this one out" |

Code: `deal-page.tsx`, `foot.tsx`, `end.tsx`, `host.tsx` and most of `table.ts` go (about 800 lines), and `deal.ts` becomes `list.ts`. `lists.ts`, `own.ts`, `shuffle.ts`, `ground.tsx` and `when.ts` stay.

## 5. What the engine has, and what it needs

Has: the bank by show and sport (`GET .../sip?bank=1`), a row for each couch and night (`sip_games`), writing your own, the wake lock.

Needs: `sip_games` keeps the list (seven lines) where it keeps the deal; the route takes `{ list: "new" }`, `{ line, words }` and `{ undo }`; the other phones get it the way they get a new deal now.
`sip_taps` isn't written any more, and is dropped in a later migration. A game that's on when it's released: its next read makes it a list. The picture is drawn on the phone to a canvas and given to
`navigator.share`; where a browser can't share, it's saved.

To watch for: the order of two lists from seeds that differ only in their last letter is nearly the same (`shuffle.ts` says so), so New list hashes the whole seed first. Football's
bank has only two rare ones and basketball's five: football wants three or four more.

## 6. What was tried and dropped

- **Two lists facing each way, for a phone flat between two couches.** Half the size, and one's always upside down.
- **Dots or a number for how many sips.** The two headings do it, and "no numbers" was the brief.
- **Eight lines.** The letters drop below what reads from a couch on a 360 phone.
- **A tick or a count, kept for whoever wants it.** Somebody then keeps the score, and the table waits for them.
- **A button to say it happened.** The fun is that whoever sees it says it.
- **A little card of it over the watch along.** That's the tiles again. It's a page you put down or a button.
