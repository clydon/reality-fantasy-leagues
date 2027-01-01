# The ways in: a party, a game, a couch

> **Status (December 31, 2026):** slices 1a and 1b are live: a game you can be in by itself (5.20) and an invite that's only the game (5.21). Slice 2, a game's own link, was built on `ways-2` and never released.
>
> *Before that:* **Status (2026-12-24, evening): the user said yes, and slices 1a, 1b and 2 are being built,** a branch a slice, each on the one before (`ways-1a`, `ways-1b`, `ways-2`), from release 5.18 with the show pages joined (903c1971c). Nothing's live. The story the user reads: [A party, a game, a couch](https://claude.ai/artifact/V2UXRppd3bKd8GJWzJU38i) (private). Its source: [design-round/ways-in/](design-round/ways-in/) (`draw.js` draws `screens.jsx`;
> [design.md](design-round/ways-in/design.md) says why each screen is as it is). Files and lines are as of aa60ed8ef.

**The user, 2026-12-24,** having sent somebody a week of NFL picks: "did I accidentally invite this user to our couch or just the game?" It was both. "We should default to just this game then have an explicit "invite to couch too?" ... sometime you have a
couch of friends, but you're like "oh hey my coworker loves survivor, should we invite him to our league" or "hey dad, you want to join us on our red Sox yankees regular series matchup game?" ... So I guess there's: couch, a game you're invited to on a
different couch (or no couch and someone's just hosting a game), then party game (one episode/game watch along with a lobby pickem or some sort of setup, then the always on lobby realtimegames)". And: "Party games are always live."

**Nobody ever picks one of the three.** You invite from where you're standing. On a game it's to the game, on the couch it's to the couch, and in a watch along it's Throw a party.

## The three

| | **A party** | **A game** | **A couch** |
|---|---|---|---|
| Lasts | tonight | as long as it's played; a week's picks, week after week till they leave | for good |
| Gets in with | four letters and a name. No account | a link or six letters: the first pick, then a name | a link, a code, or a yes when somebody on it asks |
| Sees | tonight's game or episode, who's in the party, its talk | that game: who's in it, the table, its rules. On the night, its watch along | everything on it: shows, games, Chat, where everybody is |
| Is seen as | an animal and a name, by whoever's in it | a player, by whoever's in it: picks, points, how far they are in that game | themselves |
| Pace | one clock for everybody: as it airs, a game played back in 20 minutes, or an episode the host presses play on | the game's own: live, or each at their own | each at their own |
| Kept after | who came and who won, on the host's couch. Not the talk | the game, their record, an account of theirs | everything |
| Grows into | a game, for whoever says yes | a seat on the couch, when somebody on it asks; or a couch of their own | |

- **A game with a couch behind it and one without look the same to whoever's invited.** Only the host's side differs, by one switch.
- **There's always a couch behind a game.** Somebody on none who starts one is given a couch of one without a word, as today (`src/new/hub/next-thing.tsx:127`). `leagues.solo` isn't this: 'own' refuses everybody else (`join-league.ts:61`), nobody runs a
  'public' one, and 'practice' is retired.
- **A guest is worked out, never written down:** a seat in a couch's game, and no place on that couch. Inviting them adds one row to `couch_members`; "Just this game" takes one away. There's no flag to disagree with it.

## The six paths

1. **The coworker and the Survivor league.** Riley opens the league, Send it, leaves the switch off. Theo's link has the league's name, who's in it, and "How far are you in Survivor 51?", because the faces are a spoiler. Then his team, then his name.
   **Next visit:** his Home is Survivor 51, "Set your lineup, Episode 6". He goes at his own pace and nothing past it shows. No Chat tab, and no couch's name.
2. **Dad and the Red Sox series.** Riley starts "Red Sox at Yankees, this weekend" and sends it. Dad taps who wins tonight, says he's Dad, and he's in. On the night the game has Watch along, with Riley and Nell in it, and he can go in while they are.
   **Next visit:** his Home is Saturday's game. When the series is over Riley's asked, once, whether to invite him to the couch.
3. **A stranger with a party's letters.** Riley's watching along with Nell and Sam: Throw a party, KQRM. Mo types it at gameyourshow.com/play with a name, makes three picks in the lobby, and it starts. He ends 3rd of 8. If Riley offers it, "Pick next week's
   games with them": that's a game, so now he has an account. **Next visit:** his game, or "That one's over" and something to play.
4. **Somebody on the couch joins a game on it.** As now: Games, Join. No link, no switch.
5. **Somebody with no couch hosts one.** Kim starts a game from Home and sends it. No switch: there's nobody on her couch to put them with. **When it ends** she's asked "Start a couch with Dad and Theo?"
6. **A guest starts a couch.** Dad's Home says "Start a couch of your own" once nothing's due. He names it and sends its link. **Next visit:** his couch's name is at the top, and Riley's picks are still one of the things on his Home.

## What's true today

**A guest would fail shut nearly everywhere,** because nearly everything asks `couch_members`:

| They wouldn't get | It asks |
|---|---|
| Home's people, where everyone is, the posters' faces | `me/home/route.ts:111`, `:360` |
| On the couch, rankings, By the numbers | `couch-hub.ts:323` |
| A show's Chat, a league's | `couch-chat.ts:64`, `league-chat.ts:39`; no tab either (`show-space.tsx:177`) |
| A watch along with others in it; a live game's questions | `watch-along.ts:279`, `:581`; `midgame.ts:163`, `:230` |
| Others' GIFs, polls, trivia, calls; anybody's sheet or photo | `episode-gifs.ts:65`, `polls.ts:154`, `trivia.ts:228`, `calls.ts:186`; `person-sheet.tsx:51`, `profile.ts:400` |
| A league's Games tab: who picked whom, How we're doing | `couch-picks.ts:61`, `pick-record.ts:25` |

What they would get is the game, which asks `league_memberships`: moves, table, reveal, rules. **Spoilers hold for them** as for anybody: how far you are is kept by person and show, never by couch (`guard.ts:105`).

**Where it wouldn't hold:**

- **They'd be on the couch anyway.** `joinedLeague` puts them there (`couches.ts:82`), and `healCouches` again (`:116`) each time their Home or a show opens.
- **The couch's Chat would be pushed to them,** words and all: it goes to everybody with a seat in any of its games on that show (`push-events.ts:802`; `:813` on `talk-round`).
- **Their reveals would be written into the couch's Chat** (`reveal.ts:113`).
- **The link gives the couch away before anybody joins:** its name, six faces, every game it's playing, signed out (`couch-joins.ts:212`).

**What would be missing:** the game, on a show's pages, for a guest who has a couch of their own (`show-space.ts:226`); a way to leave it (`game-page.tsx:891`); the right animals (`data.ts` `faceIn` knows only your couches). **And a game has no chat or watch along of its
own:** both are the couch's, and since 0510 a line doesn't say which game it was typed in.

## The slices

Each can go live alone. 0513 to 0516 and 0520 are other branches'.

### 1. Just this game

**1a, the way back. No migration.** It shuts every way a guest could be put back or told too much, and changes one thing anybody sees. Till it's up a guest can't exist.

| What | Where |
|---|---|
| Being in a game never puts anybody on a couch. Only the couch's code does, or a yes | `couches.ts`: `joinedLeague` goes from `join-league.ts:84`, `:130`, `couch-joins.ts:746`, `:846`, `league-changes.ts:329`. `healCouches` only finds a couch for a game that has none. The desk's seat moves go on saying it themselves |
| The couch's Chat goes to the couch | `push-events.ts:802`: only players who are on it |
| A guest's reveals aren't written into it | `reveal.ts:113` |
| The game's on their pages, and they can leave it | `show-space.ts` `readGames`: with a couch asked for, also "games of mine whose couch I'm not on". `backstage-members.ts:54` takes a game with no couch |
| Everybody in a game has their right animal and colour, **and never a photo** | `me/home/route.ts` brings them for people in your games who are on none of your couches; `data.ts` `facesOf` reads them |
| A guest can't bring anybody in | `leagues/[id]/invites` takes any member today: only people on the couch |
| **"Just this game" on somebody's sheet,** for whoever owns the couch | `couch/just-this-game.tsx`, `server/just-this-game.ts`, `/api/couches/[id]/people/[userId]`: their row out of `couch_members`, their seats kept. It says first what they keep and what they stop seeing. No push, no line in Chat. Undo for ten seconds |

**Found while building it, and in it too:**

- **The couch's link is still in their messages,** and would have put them straight back. For them it's a way to their games now, and says nothing of the couch. The next one anybody on the couch sends is a new code, and that one brings them back.
- **Their own code for the couch** stops with them, and comes back with the Undo.
- **Their bell and their phone.** The couch's notices go from the bell, and the pages a phone kept are forgotten (0493), or Home would have come up with the couch on it once more.
- **A game they ran alone** goes to whoever started the couch, if they're in it, else to whoever's been in it longest.
- **The desk** named the couch to anybody with a seat as it deleted a game or a couch, or put somebody back.
- **Who plays with them** comes with Home (`mates`: a name, an animal, a colour, never a photo), so the table, the picks and "Alex and Riley have picked too" still say who.
- A read marks a game they're a guest in (`guest`), and gives no couch for it.
- **Home never says a couch is loading** to somebody on none, and a week's picks keeps its one name as somebody leaves it.
- **Somebody with only a sport got the older Home** for a whole visit when their first load was slow (it took "still loading" for "nothing's on"). It was live before any of this.
- **A name can be one letter.** Nobody called Mo or Jo could sign up. Mo's Mo to everybody, and signs in as mo1; Settings says the same.

**The count (restore_513, read only):** 68 seats in couches' games, and none whose person isn't on that couch. Nobody's put off a couch by 1a.

**If the release before 1a comes back:**

- **What happens to a guest:** they're on the couch again the next time they open Home, and going forward again doesn't take them off: Just this game has to be tapped once more.
- **How we'd know:** `scripts/dev-test/just-games-back.sql` finds anybody left with just their games who's on that couch with nobody having asked them back. While 1a or later is up it's empty.

**1b, the link. Migration 0517:** `game_invites` (code, league_id, created_by, created_at, expires_at), `league_memberships.invited_by`.

| What | Where |
|---|---|
| A game's own code, in a table of its own, so whatever doesn't know of it says "no such code" and never "welcome to the couch" | new `game-invites.ts`; `/api/games/invite/[code]`, `/api/games/join`. Anybody on the couch can make one. No code is ever also a couch's or an old game's |
| The page it opens says the game, who's in it, and nothing of the couch | `app/(new)/join/[code]`, `welcome/game-invite.tsx`; `couch-joins.ts` `gameOnCouch` takes a couch or a code. At your own pace, who's in it and not how far each is (`joinOptions` sends that before you've joined) |
| Send it: "Invite to the couch too?", off, and under it what they get instead ("No, just the weekly picks"; "just this week's" till slice 2 is live). On, it's today's link | `couch/ready/send-it.tsx`, for all six places that send. No switch where you're alone on the couch |

**Found while building it, and in it too:**

- **The link asks before anybody's in.** A team, where to start, or a yes from whoever runs it is asked on the link's own page, since the game's isn't theirs to open yet. Let in, their notice goes back to the link.
- **What the page doesn't say:** the couch, its photos (the animal each chose, instead), and in a game at your own pace how far each player is.
- **Whoever sent a week's link hears they're in,** and nobody else does. A game anybody joins still tells everybody in it.
- **Backstage says whose link they came by,** and that they're not on the couch.
- **Somebody alone on their couch sees people come in** (Arrivals), and can send from there and from Who's in.
- **A link to who wins one game** says the game, when it starts and "Tap who you think wins". Once it's started it says picks closed at kickoff, and offers See how it's going. Opened late on the night of December 24, it still said Play it, to somebody
  who then had nothing to pick.
- A link is as good as its sender's place on the couch: off it, theirs stop. Early access lets somebody in by one, as by a couch's code.

**If the release before 1b comes back:**

- **What happens to a guest:** they stay in their game, off the couch. A link nobody's opened yet says there's no such code, and works again once 1b is back. It never opens the couch.
- **How we'd know:** `game_invites` has a row for every link that's out, and `invited_by` on a seat says who came in by one.

**What could go wrong.** *Somebody sees more than they should:* a read that takes a seat for the couch. So neither half is done till `check-just-this-game.js` passes, made as `check-said-doors.js` is. A couch with a word found nowhere else in its name, its people, its Chat, its other
games and its shows. A guest. Every route asked as them, with the couch's id, without it, and with their own couch's; the link's page, signed out; the pushes; and the whole of each answer searched for any of those words. It must fail when a door's propped open.
*Somebody's put off a couch they were on:* before 1a, count the seats on production whose people aren't on the game's couch. It should be none. *Rolled back:* code from before 1a puts every guest on the couch again as soon as they look, so 1b can go back to 1a, and 1a is
only ever fixed forward.

### 2. Dad's Home, and the picks go on

**Migration 0518:** `picks_guests` (couch_id, league, user_id, invited_by, since). **Live within a week of 1b:** without it, somebody sent Week 16 has nothing on Tuesday.

- **A week's picks is a new game every week,** made by whoever picks first (`sports/week-picks.ts:234`, `:266`). Joining one as a guest writes the row, and the row lets them into the next. Leaving, being taken out, or a seat on the couch ends it.
- **A guest who picks first mustn't end up running the couch's game** (`start-spec.ts:318`, `:332`): it's made in the name of whoever invited them.
- **Home for somebody in one game is that game** (`hub/channels/`, `lib/hub/next-thing.ts`): its name, its next match-ups with their pick lit, one thing to do, who's in it, one poster and Add. No couch's name, no Games button, no public pool. With nothing due, the fifth
  line is "Start a couch of your own". The nearly empty app isn't empty: it's about one thing.
- *Wrong if* the couch stops picking and leaves them a Home that asks for nothing. Then it says how the last week ended.

### 3. The first pick, then a name

*Slice 4 of [PLAN-guests.md](PLAN-guests.md), cut to what Dad needs.* No migration. The link opens on the question, the tap's kept on the phone till there's an account, then one field: a name. A password's asked for another day, from Home: "Get in on another phone".

- **An account by a name alone is built** (2026-12-25, branch `one-room-2`), for a watch along's four letters: `src/lib/server/guest-account.ts` (made, signed in, no password; so many an hour from an address), the name's own rules (`letters.ts` nameFor), the row somebody types it in (`welcome/you.tsx` YouRow), and Settings, Account, Choose a password. A
  game's own link has only to use them.
- As decided there: the first move comes first; a link anybody could have keeps a show's faces down till "I've seen Episode 5"; no list of names to claim.
- *Wrong if* the phone's lost before there's a password. Whoever invited him can send him his seat again from his line in the game. That link is as good as he is, so it works once, and never for somebody with a password or a couch.

### 4. "Invite him to the couch?"

**Migration 0519:** `saved_seats` (couch_id, user_id, saved_by, said, at). One row a person a couch, so it's asked once.

- **Whoever invited them is asked, on the game's last page.** For a week's picks that's the first week they finished. A no is for good, so it
  says "Just the picks" and never "Not now"; their line in the game always has Invite to the couch.
- **They answer too:** who saved it, who's on it, what they watch and that they'd see his, "Join them" or "Just the picks, thanks". Nobody's put on a couch by somebody else's tap.
- Where the couch is one the host never named, it's "Start a couch with Dad and Theo?", and it asks for the name.

### 5. On the night, in the watch along

*The talk a game hasn't got.* No migration. A guest in a game that's on can go into the couch's watch along of it while it's on, and **hears what's said there while they're there:** nothing from before they came or after they left. "Dad's here" is said as he comes in, and he stays
in the row of faces. Whoever you can see can hear you.

- **The talk of a game's watch along is built that way** (branch `one-room-2`, migration 0522), for whoever has its four letters: one-room-shape.md, "3, the first piece, as built". What this asks for as well is the same way in for somebody with a seat in a game of the couch's, with no letters: a row in `watch_guests` as they come, by the same pass.
- One door, `nightAccess(user, couch, event or episode)`: on the couch, or a seat in a game of its that covers this one. Asked by `midgame.ts:163`, `:230`, `league-chat.ts:39` (that game's thread and no other), `watch-along.ts:279`. `lib/game/said.ts` has the rule already, for two
  people watching together (`Together`: who, since when).
- For a show it's one clock, so a guest comes in as a together session does. Behind it, they watch along alone, as today.
- *Wrong if* a guest hides when they're watching: they'd hear and not be seen (`sports/here.ts:57`). A guest is always seen, and it says so as they go in.

### 6. Throw a party

*After the rooms are live* (`rooms`, RELEASE-ROOMS.md: the user's Cloudflare sign-in is what's left). **Migration 0521:** `parties` (couch_id, league, event_id, code, started_by, came, won, ended_at).

A room and the couch's watch along ask the same questions, off the same plays, for the same 200 points, in football only. But a room is a page of files with its people at Cloudflare and nobody signed in, and the couch's is ours, in Postgres, behind `requireCouch`. So:

- **First, the watch along opens a room and everybody in it walks over.** `live-view.tsx`'s row of faces gets Throw a party. It asks for letters as `/play` does, and hands the page your name and animal (`gys-play:me`, the same address). The rest of the couch hears once.
- **In the lobby, three picks before kickoff** (the user's "lobby pickem"), paid into the same points: PLAN-guests' Three picks. Then its trivia, which is built.
- **Later, one screen:** the live view talks to the room, with your own games over it for you alone (slice 5b there). It wants slice 3's signed ticket.
- **Afterwards** the couch's Chat has one line: "Party, Broncos at Raiders. 8 came, Gran won." The party's talk isn't kept anywhere.
- *Wrong if* anything of the couch's reaches the room. Nothing does but a name and an animal. A show can't have a party till rooms have shows (slice 5 there).

### 7. From a party to a game

PLAN-guests has Make it a season turn a room into the host's *couch*. It should make a *game*, next week's picks or the next episode's, with whoever says yes. They're guests in it like anybody, and the couch is asked later, if at all.

### 8. A thread, for a game with somebody from outside in it

Last, only if it's missed, and after the couch's one Chat is live (PLAN-talk's slices 4 and 5). A few lines on the game's own page, seen by everybody in it; the couch finds it inside its Chat as a card, as it finds a night. A game with nobody from outside has none: its talk is the couch's.

## What doesn't change

A couch's own link and code. How a couch's people join its games. "Ask me first" and locked games: a link asks the same. Who sees what I watch: a guest sees none of it either way. Early access: a game's code lets somebody in as a couch's does (`lib/signups.ts`).

## Asked of the user, and answered

*Yes to all three, on December 24, with "just this game" as the usual choice and "Invite to the couch too?" asked for on its own.*

1. **Dad's name is enough to start,** with a password only when he wants another phone (slice 3).
2. **Dad can watch along with you while a game's on,** only while he's there, with his face showing (slice 5).
3. **A party's own page is enough for everybody at first,** the couch too, with your own games over it later (slice 6, after rooms).

## Noticed, and left

- An own-pace game tells everybody in it how far each of them is on that show, even somebody who hides it from the couch (`season-games.ts:110`). The game needs it; nothing says so where they hide it.
- An old game's own code still opens its couch (`couch-joins.ts:177`). Nobody's shown one any more.
- Leaving a couch takes you out of its games (`couch-joins.ts:274`). Once there are guests it could offer "Keep my games".
