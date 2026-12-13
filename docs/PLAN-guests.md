# Guests: playing and watching without an account (a draft)

**Status (2026-12-13): decided by the user (see Decided); nothing built yet.** The user, 2026-12-13, on a sports bar bet ("I bet you the Giants
aren't even going to score over 14"): the friend beside you should be able to take the bet; then "pause on the guest join and instead
create a draft of a feature: guests, joining a game anonymously, doing a watch along by qr, merging an anonymous guest into a registered
user (maybe it also asks the couch if you can join, got to figure out the right path for that)". The bar bet itself (BACKLOG 474) goes
ahead without guests: its friend joins as anyone joins a game today.

## Why

Every seat today belongs to an account (Better Auth, `src/lib/auth.ts`). Making one takes a minute: a username, a password, maybe the
early-access list. In a bar, on a couch at a party, at a friend's TV, the moment is gone before that minute is over. A guest is a person
who's in **one game or one watch along** from a QR code or a link, with a name and nothing else, and who can keep it all by making an
account later.

## Three ways in, one kind of guest

1. **A game** (the bar bet; a one-game draft at a party): your phone shows a QR; they scan, type a name, and they're in that game's
   seat (one-on-one: the other side of your bet).
2. **A watch along** (a game on the bar's TV, a finale party): a QR for the game's live view (its plays and its chat); a guest watches
   and talks, and can join the games on it that are open to them.
3. **Becoming a member**: a guest who makes an account keeps everything they did as a guest (their seats, picks, chat); no couch is
   offered (the person who brought them in can invite them).

A guest is the same thing in all three: an anonymous account that can see only what it was let into.

## Who a guest is (identity)

- **Better Auth's `anonymous` plugin** (in better-auth 1.7.5, `better-auth/plugins`): `signIn.anonymous()` makes a user with
  `isAnonymous: true` and a session cookie on that phone. We set its name from what they typed (`generateName` stays off: they choose
  it). No email, no password, no username until they register.
- **What a guest can do:** play the games they were let into (picks, a draft, a lineup, calls), talk in those games' and that watch
  along's chat, react, see those games' standings and results. Their own Home is just those games and a "Make it yours" offer.
- **What a guest can't do:** start games, see a couch's hub or feed, join other games on their own, follow teams or shows, use Ask AI or
  anything that spends a paid key (paid services contained), receive email. Web push only if they allow it on that phone.
- **How long:** the session lasts as a game does (a guest made for a one-game bet is done when it settles), kept 30 days after their
  last game ends, then the account and its seats are tidied (seats kept as "Guest · Sam" in the game's history, the account gone).
- **Names:** the seat shows the name they typed with a quiet "guest" tag; two Sams in a game get "Sam (guest)" and "Sam".

## The QR

- A short code like a couch invite (`couch_invites`'s six letters), its own table: `guest_passes (code, kind 'game'|'watch', league_id
  or event, made_by, made_at, expires_at, uses, max_uses)`. `/g/<code>` opens it; the QR encodes that URL.
- The maker shows it from the game's page (**Bring someone in**) or the watch along (**Share this watch along**): a full-screen QR at
  the brightness the phone allows (the screen kept on: `ui/keep-awake.ts`), the code under it in large letters for reading aloud, and
  a Share for a text.
- Scanning lands on one screen: what it is ("Conor's bet: Giants under 14.5 · Giants at Eagles, 1 PM"), a name field, **Join as a
  guest**, and a quieter **I have an account** (sign in, then the same join). Then the game's own page.
- A pass lasts until the watch along's game ends; at most N uses. Past the game's lock (its picks closed at kickoff, a draft done) it
  still opens: the guest joins the watch along and plays along there (its calls, Make a game on the rest of it), not the locked game.
- Drawing the QR needs a small library (none in package.json today): an SVG QR encoder, client-side only; a dependency choice for the
  build.

## Joining a game as a guest

- The pass names the game; joining seats them as any join does (`couch-joins.ts`'s join of a game), with `league_memberships.user_id`
  the guest's. One-on-one: the seat takes the open side (you said under, they get over). A seat the maker set aside (an invite to a
  seat, `league_invites.player_id`, migration 0042) is the precedent: a pass can name a seat too.
- **Where the game lives:** on the maker's couch, as today; the guest isn't a member of the couch. The game's page shows them; the
  couch's other pages don't (the couch shield, 2026-12-06, already keeps sports off the hub; a guest is kept off it entirely).
- **Spoilers:** a guest joining from a QR is watching live (the game's on the TV in front of them): their mark starts live, no hold.

## A watch along by QR

- The live view (plays over one chat: live-view split, 2026-11-29) opened for a guest: the plays, the game's chat, reactions.
- **Whose chat:** the watch along's own room for that pass (the people who scanned it and the maker), not the couch's chat. A couch's
  talk stays the couch's (decision for the user below).
- From it, the games on that matchup the maker's couch has open (a pick'em, squares) show a **Join** for the guest, each a guest seat.

## Becoming a member (the merge)

- **Make it yours**: on a guest's Home, after a game settles ("Sam, you won the bet. Keep your record?"), and in the game's page foot.
  It's the ordinary sign-up (username, password), or **I have an account** to sign in.
- Better Auth's `onLinkAccount({ anonymousUser, newUser })` runs our merge in one transaction: every `league_memberships` row moves to
  the new user (a game they're already in as themselves keeps the registered seat and the guest seat's picks are left as history, said
  to them once); chat messages, reactions, calls, `sports_shown` and watch marks move; the guest's typed name becomes the new account's
  display name if it has none. Then the anonymous user is deleted (the plugin's default).
- Tested as a pair of zt accounts: a zt guest that plays, then merges into a zt member, every moved row checked, `up`/`down` keyed on
  `zt-`.

## The couch question (settled: C, never offered; the ways weighed, kept for the reasoning)

When a guest becomes a member, do they join the couch whose game brought them in? Three ways:

- **A. Offered, the couch's own rule decides (recommended).** After signing up: "Join Conor's couch?" The couch's Who can join setting
  (couch-joins.ts) decides what happens: anyone with an invite → they're in, as if the maker had invited them (they did, with the QR);
  the owner approves → the owner gets "Sam (from the Giants bet) wants to join"; closed → not offered. Nothing new to learn: it's the
  invite the QR already was.
- **B. Always ask the couch.** Every member gets a vote or the owner a request, every time. Heavier; a couch of friends rarely says no.
- **C. Never.** A member with no couch, who starts their own. Simplest; loses the friend group.

A would have worked today's settings into it; the user chose C (2026-12-13): a guest is game only, and a member they become has no couch until someone invites them.

## Safety and tidiness

- Guest creation rate-limited per IP and per pass; a pass's max uses; the desk's People lists guests apart (and can end one).
- Guests never count in Couch points, the early-access list, or "who watches" lines; the desk's Act as them works on them as on anyone.
- The early-access gate (desk's Who gets in): a guest is let in by the pass alone (the maker vouches); registering afterwards goes
  through the gate as invites do. Decision below.
- No real names, emails or screenshots in the repo (public); guests' names are what they typed.

## Chunks, in order

1. The plugin and a guest session: `anonymous()` in auth.ts, `isAnonymous` on the user, a guest's Home (their games only), every
   route that assumes a member checked (a guest refused where it should be).
2. Passes and `/g/<code>`: the table, the join screen, the QR sheet (the library), a pass for a game.
3. One-on-one bets with a guest (the bar bet's friend), end to end on the tape, a zt guest.
4. The merge: `onLinkAccount`, the moves, Make it yours, tests.
5. (Settled: no couch offer.) Skips the early-access list for a pass's guest and their sign-up after.
6. A watch along by QR: its room, passes of kind `watch`, Join on its games.
7. Tidying: 30-day cleanup, the desk's view, rate limits.

## Decided

- **Game only (the user, 2026-12-13): "I basically want a guest to be game only, no couch access, just straight to a game or watch
  along."** A guest lands on the game (or the watch along) and stays there: no couch hub, feed, chat or members. So a watch along's chat
  is its own room for the people its QR brought in, never the couch's.
- **One QR, one door (the user, same day: "a single episode game can have the watch along so it's either just a watch along or 'the
  game with the watch along'").** A pass always opens a watch along (one game, one episode); when the maker has a game on it for the
  guest, the guest is seated in it too: the game with its watch along. Two kinds of pass become one, its game optional.
- **Live only (the user: "I'd almost think they have to be live").** A guest is watching with you, now: their seat follows the game
  as it plays, whatever the game's pace (in an own-pace game a guest's seat is locked in live, as Show the score locks a member in:
  GhostLogic.watchedLive). No marks, no catching up, no held results for a guest.

- **No couch offer (the user: "no couch offer").** A guest who makes an account is a member with no couch; whoever brought them in can
  invite them as anyone is invited. The couch question below is settled as way C.
- **A QR skips the early-access list ("QR skips the list"):** a pass lets a guest in, and their sign-up after it isn't held on the list.
- **30 days ("30 days is fine"):** a guest is tidied 30 days after their last game ends, the seat kept as "Guest · Sam".
- **Missed the lock? Play along (the user: "if they miss the lock out they can still technically play along in the watch along").**
  A pass scanned after the game's picks closed seats nobody in it: the guest is in the watch along, with its calls to play.
