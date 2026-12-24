# The ways in: a party, a game, a couch

> **Status (2026-12-24): drawn and planned, nothing built.** Branch `ways-in`. The story the user reads: **STORY_LINK** (private). Its source is
> [design-round/ways-in/](design-round/ways-in/): `draw.js` draws `screens.jsx`, and [design.md](design-round/ways-in/design.md) says why each screen is as it is.
> File and line are as of aa60ed8ef.

**The user, 2026-12-24,** after sending somebody a week of NFL picks: "did I accidentally invite this user to our couch or just the game?" It was both. Then: "We should default to just this game then have an explicit
"invite to couch too?" ... sometime you have a couch of friends, but you're like "oh hey my coworker loves survivor, should we invite him to our league" or "hey dad, you want to join us on our red Sox yankees regular series matchup
game?" ... So I guess there's: couch, a game you're invited to on a different couch (or no couch and someone's just hosting a game), then party game (one episode/game watch along with a lobby pickem or some sort of setup, then the
always on lobby realtimegames)". And: "Party games are always live."

**Nobody ever picks one of the three.** You invite from where you're standing: Invite on a game is to the game, on the couch it's to the couch, and in a watch along it's Throw a party.

## The three

| | **A party** | **A game** | **A couch** |
|---|---|---|---|
| Lasts | tonight | as long as it's played; a week's picks, week after week till they leave | for good |
| Gets in with | four letters and a name. No account | a link or six letters. The first pick, then a name | a link, a code, or a yes when somebody on it asks |
| Sees | tonight's game or episode, who's in the party, its talk | that game: who's in it, the table, its rules, their own moves. On the night, its watch along | everything on it: shows, games, Chat, where everybody is |
| Is seen as | an animal and a name, by whoever's in the party | a player in that game, by whoever's in it: picks, points, and how far they are in that game | themselves |
| Pace | one clock for everybody: as it airs, a game played back in 20 minutes, or an episode the host presses play on | the game's own: live, or each at their own pace | each at their own |
| Kept after | who came and who won, for the host's couch. Not the talk | the game, their record in it, an account of theirs | everything |
| Grows into | a game: the host offers one, and whoever says yes is in it | a seat on the couch, when somebody on it asks; or a couch of their own | |

- **A game with a couch behind it and one without are the same to whoever's invited.** Only the host's side differs, by one switch.
- **There's always a couch behind a game.** Somebody on none who starts one is given a couch of one without a word, as today (`hub/next-thing.tsx:127`). `leagues.solo` isn't this: 'own' refuses
  everybody else (`join-league.ts:61`), 'public' has nobody running it, and 'practice' is retired.
- **A guest is worked out, never written down:** somebody with a seat in a couch's game who isn't on that couch. Inviting them to the couch adds one row; "Just this game" takes one away. There's no flag to disagree with it.

## The six paths

1. **The coworker and the Survivor league.** Riley: the league, ⋯, Send it, the switch left off, Send it. Theo opens a page with the league's name, who's in it, and "How far are you in Survivor 51?", since the faces are a spoiler. Then his
   team, then his name. **Next visit:** his Home is Survivor 51, "Set your lineup, Episode 6". He goes at his own pace, and nothing past his episode shows. There's no Chat tab and no couch's name.
2. **Dad and the Red Sox series.** Riley starts "Red Sox at Yankees, this weekend" and sends it. Dad taps who wins tonight, says he's Dad, and he's in. On the night the game's page has Watch along with Riley and Jo in it, and he can go in while
   they are. **Next visit:** his Home is Saturday's game. On Monday Riley's asked, once, whether to invite him to the couch.
3. **A stranger with a party's code.** Riley's in a watch along with Jo and Sam: Throw a party, KQRM. Mo types it at gameyourshow.com/play with a name, picks three things in the lobby, and it starts. At the end he's 3rd of 8, and if Riley offers
   it, "Pick next week's games with them": that's a game, so now he has an account. **Next visit:** his game, or "That one's over" and something to play.
4. **Somebody on the couch joins a game on it.** As now: Games, Join. No link, no switch, nothing changes.
5. **Somebody with no couch hosts one.** Kim starts a game from Home and sends it. There's no switch, since there's nobody on her couch to put them with. **At the end** she's asked "Start a couch with Dad and Theo?"
6. **A guest starts a couch.** Dad's Home has "Start a couch of your own" once nothing's due. He names it and sends its link. **Next visit:** his couch's name is at the top, and Riley's picks are still one of the things on his Home.

## What's true today

| What they'd see | What it asks | A guest |
|---|---|---|
| Home's people, where everyone is, the posters with faces | `me/home/route.ts:111`, `:360` | nothing |
| On the couch, rankings, By the numbers | `couch-hub.ts:323` | refused |
| A show's Chat; a league's Chat | `couch-chat.ts:64`; `league-chat.ts:39` | refused, and no tab (`show-space.tsx:177`) |
| A watch along with others in it; a live game's questions | `watch-along.ts:279`, `:581`; `midgame.ts:163`, `:230` | alone; refused |
| GIFs, polls, trivia's table, calls | `episode-gifs.ts:65`, `polls.ts:154`, `trivia.ts:228`, `calls.ts:186` | their own only |
| Somebody's sheet, their photo | `person-sheet.tsx:51`; `profile.ts:400` | neither |
| A league's Games tab: who picked whom | `couch-picks.ts:61`, `pick-record.ts:25` | not on it, and don't see it |
| The game: moves, table, reveal, rules | `league_memberships` | all of it |
| **Spoilers** | your mark on the show, by person (`guard.ts:105`) | held, couch or none |

**So a guest fails shut nearly everywhere. Where they wouldn't:**

- **They'd be put on the couch anyway.** `joinedLeague` (`couches.ts:82`) and then `healCouches` (`:116`), every time their Home or a show opens.
- **The couch's Chat would be pushed to them,** words and all: it goes to everybody with a seat in any of its games on that show (`push-events.ts:802`; `:813` on `talk-round`).
- **Their reveals would be written into the couch's Chat** (`reveal.ts:113`).
- **The link gives the couch away before anybody joins:** its name, six faces and every game, signed out (`couch-joins.ts:212`).

**And what would be missing:** the game itself, on a show's pages, for a guest who has a couch of their own (`show-space.ts:226` asks for that couch's games); Leave this game (`game-page.tsx:891`); everybody's right animal (`data.ts` `faceIn` knows only your couches).
**A game has no chat and no watch along of its own.** Both are the couch's, and since 0510 a line doesn't say which game it was typed in.

## The slices

Each can go live alone. 0513 to 0516 and 0520 are other branches'; these take 0517, 0518, 0519 and 0521.

### 1. Just this game

*The smallest thing that makes it true, and the way back from this afternoon.* Migration **0517**: `game_invites` (code, league_id, created_by, created_at, expires_at), `league_memberships.invited_by`.

**It can go up in two halves,** and that's safer: *first* the rows marked 1a, which change one thing anybody sees (Just this game) and shut every way a guest could be put back or told too much; *then* the link and the switch. Till 1a is up, a guest can't exist. After it, one can, and the
second half is only a new way to make one.

| What | Where |
|---|---|
| **1a.** Being in a game never puts anybody on a couch. Only the couch's own code does, or a yes | `couches.ts`: `joinedLeague` goes from `join-league.ts:84`, `:130`, `couch-joins.ts:746`, `:846` and `league-changes.ts:329`; `healCouches` only finds a couch for a game that has none. The desk's seat moves go on saying it themselves |
| **1b.** A game's own code, in a table of its own, so whatever doesn't know of it says "no such code" and never "welcome to the couch" | new `src/lib/server/game-invites.ts`; `/api/games/invite/[code]`, `/api/games/join`; made by anybody on the couch, checked against the couches' and the old games' codes |
| **1b.** The page it opens says the game, who's in it, and nothing of the couch | `app/(new)/join/[code]`, `welcome/game-invite.tsx`; `couch-joins.ts` `gameOnCouch` takes a couch or a code. For a game at your own pace, names and not how far each is (`joinOptions` sends that before you've joined) |
| **1b.** Send it: "Invite to the couch too?", off. On, it's today's link | `couch/ready/send-it.tsx` and its six callers. No switch where you're alone on the couch |
| **1a.** The couch's Chat goes to the couch | `push-events.ts:802`: only players who are on it |
| **1a.** A guest's reveals aren't written into it | `reveal.ts:113` |
| **1a.** The game's on their pages, they can leave it, and faces are right | `show-space.ts` `readGames`: with a couch, also "games of mine on a couch I'm not on"; `backstage-members.ts:54` takes a game with no couch; the game's read says each seat's animal and colour, **never a photo** |
| **1a. "Just this game" on somebody's sheet,** for the couch's owner | `person-sheet.tsx`, new `justThisGame` beside `leaveCouch` in `couch-joins.ts`: one row out of `couch_members`, their seats kept. It says what they keep and what they stop seeing first. No push, no line in Chat. Undo for ten seconds |
| **1a.** A guest can't bring anybody in | `leagues/[id]/invites` takes any member today: only people on the couch |

**What could go wrong.** *Somebody sees more than they should:* a read that takes a seat for the couch. So the slice isn't done till `check-just-this-game.js` passes, made as `check-said-doors.js` is: a couch with a word that appears nowhere else in its name, its people, its Chat, its other games
and its shows; a guest; every route asked as them, with the couch's id, without it, and with their own couch's; the link's page signed out; the pushes; and the whole answer searched for any of those words. It must fail when the door is propped open. *Somebody's put off a couch they were on:*
before the release, count the seats on production whose people aren't on the game's couch. It should be none, and if it isn't they're put on first. *The wrong person's taken off:* it says whose name, and Undo.
*Rolled back:* code from before 1a puts every guest on the couch again the next time they look. So 1b can be rolled back to 1a, and 1a is only ever fixed forward.

### 2. Dad's Home, and the picks go on

Migration **0518**: `picks_guests` (couch_id, league, user_id, invited_by, since).

- **A week's picks is a new game every week,** made by whoever picks first (`sports/week-picks.ts:234`, `:266`). Joining one as a guest writes the row, and it's what lets them into the next: `pickWinners` opens to somebody on the couch or with the row. Leaving, being taken out, or a seat on the couch ends it.
- **A guest who picks first mustn't end up running the couch's game** (`start-spec.ts:318`, `:332`): the sheet's made in the name of whoever invited them.
- **Home for somebody in one game** is that game: its name, its next match-ups with their own pick lit, one thing to do, who's in it, one poster and Add. No couch's name, no Games button, no public pool. With nothing due, the fifth line is "Start a couch of your own" (`hub/channels/`,
  `lib/hub/next-thing.ts`). *This is the answer to the nearly empty app: it isn't empty, it's about one thing.*
- *Wrong if* a guest's name turns up in "How we're doing" for a week they weren't in, or a couch that stops picking leaves them a Home that asks for nothing: then it says so and shows how the last one ended.

### 3. The first pick, then a name

*Slice 4 of [PLAN-guests.md](PLAN-guests.md), cut to what Dad needs.* No migration. The link opens on the question; the tap is kept on the phone till there's an account; then one field, a name. The password's asked for on his second day, from Home, as "Get in on another phone".

- Holds what's decided there: the first move comes first; a link anybody could have keeps a show's faces down till "I've seen Episode 5"; no list of names to claim.
- *Wrong if* the phone's lost before there's a password. Whoever invited him can send his seat again, once, from his line in the game. That link is as good as he is, so it dies when it's opened, and is never made for somebody who has a password or a couch.

### 4. "Invite him to the couch?"

Migration **0519**: `saved_seats` (couch_id, user_id, saved_by, said, at): asked and not now, saved, taken, or no thanks. One row a person a couch, so it's asked once.

- **Whoever invited them is asked, on the game's last page.** For a week's picks, that's the end of the first week they finished. A no is for good. Their line in the game always has Invite to the couch.
- **They answer too:** "Riley saved you a seat", who's on it, what they're watching, Join them, or "Just the picks, thanks". Nobody's put on a couch by somebody else's tap.
- *Wrong if* it's asked of somebody whose couch is one they never named: that's "Start a couch with Dad and Theo?", and it asks for its name.

### 5. On the night, in the watch along

*The talk a game hasn't got.* No migration. A guest in a game that's on can go into the couch's watch along of it **while it's on, and hears what's said there while they're there.** Not a word from before they came, nor after they left. Everybody sees them come in ("Dad's here"), and they
stay in the row of faces: whoever you can see can hear you.

- One door, `nightAccess(user, couch, event or episode)`: on the couch, or with a seat in a game of its that covers this one. Asked by `midgame.ts:163`, `:230`, `league-chat.ts:39` (that game's thread and no other), `watch-along.ts:279`. `lib/game/said.ts` `mayRead` has the rule already for two people watching
  together (`Together`: who, since when).
- For a show it's one clock, so a guest comes in as `watch_sessions.together` does. Behind on their own, they watch along alone, as today.
- *Wrong if* somebody hides when they're watching and is a guest: they'd hear and not be seen (`sports/here.ts:57`). A guest is always seen, and is told so as they go in.

### 6. Throw a party

*After the rooms are live* ([RELEASE-ROOMS.md](RELEASE-ROOMS.md) on `rooms`: the user's Cloudflare sign-in is the one thing left). Migration **0521**: `parties` (couch_id, league, event_id, code, started_by, came, won, ended_at).

**A room and the couch's watch along are two pages.** They ask the same questions, off the same plays, for the same 200 points, in football only. A room is a page of files with its people at Cloudflare and nobody signed in. The couch's is ours, in Postgres, behind `requireCouch`. So:

- **First, the watch along opens a room and everybody in it walks over.** `live-view.tsx`'s row of faces gets Throw a party: it asks the room for letters as `/play` does, and hands the page your name and animal (`gys-play:me`, the same address). The rest of the couch hears once: "Riley's throwing a party".
- **In the lobby, three picks before kickoff** (the user's "lobby pickem"): who wins, and two more off the game, paid into the same points. PLAN-guests has it as Three picks. Then its trivia, which is built.
- **Later, one screen:** the couch's live view talks to the room, with your own games over it for you alone (slice 5b there). It wants the signed ticket of its slice 3.
- **Afterwards** the couch's Chat has one line: "Party, Broncos at Raiders. 8 came, Gran won." The party's talk isn't kept anywhere.
- *Wrong if* anything of the couch's goes to the room: nothing does but a name and an animal. A show can't have a party till rooms have shows (slice 5 there).

### 7. From a party to a game

PLAN-guests has **Make it a season** turn a room into the host's *couch*. It should make a *game*: next week's picks, or the next episode's, with whoever says yes. They're guests in it, as anybody is, and the couch is asked later, if at all.

### 8. A thread for a game with somebody from outside in it

Last, and only if it's missed. After one Chat for the couch (PLAN-talk's slices 4 and 5) is live. A game with a guest has a few lines of its own on its page, seen by everybody in it. The couch finds it inside its one Chat as a card, as it finds a night. A game with nobody from outside has none: its talk is the couch's Chat.

## What it doesn't change

A couch's own link and code. How a couch's people join its games. "Ask me first" and locked games: a link asks the same. `Who sees what I watch`: a guest sees none of it either way. Early access: a game's code lets somebody in as a couch's does (`signups.ts`).

## Asked of the user

1. **Is a name enough for Dad,** with a password only when he wants a second phone? *Yes.* (PLAN-guests asked it too, on December 22.)
2. **On the night, can somebody who's only in the game come into your watch along?** *Yes, while they're there, and you can see them.*
3. **Can a party open on its own page at first,** and move into the watch along later? *Yes: the letters matter more than which page.*

## Noticed, and left

- An own-pace game tells everybody in it how far each of them is on that show, even somebody who hides it from the couch (`season-games.ts:110`). The game needs it. Nothing says so where they hide it.
- `Arrivals` ("Dad's in") goes by whether you're alone on your couch, not by the game: a host with no couch wouldn't see anybody come (`league-page.tsx:210`). Slice 1 should ask the game.
- An old game's own code still opens its couch (`couch-joins.ts:177`). Nobody's shown one any more.
- Leaving a couch takes you out of its games (`couch-joins.ts:274`). Once there are guests it could offer "Keep my games".
