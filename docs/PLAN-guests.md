# Guests: in by a link, no account

> **Status (2026-12-22): designed and drawn, nothing built. It waits on the user's yes.** The story: https://claude.ai/artifact/W5U9bgMypR5kZLkdvfC1jK
> (private). Every screen: `/welcome/guests-lab` (development only, 404 anywhere else), `scripts/dev-test/guests-lab-shots.js --list`. The
> design's papers: [guests-intent.md](design-round/guests-intent.md), [guests-first-view.md](design-round/guests-first-view.md),
> [guests-shape.md](design-round/guests-shape.md). What the user has said: [PLAN-walkthrough-games.md](PLAN-walkthrough-games.md), which wins.
> This replaces the plan of 2026-12-13; what still holds from it is under "Kept".

Two doors. **A game's link:** the first pick, then save it. **A watch party's link:** a name, and you're in for the night.

## What the user still has to say

1. **A link made for one named person is enough by itself,** no sign-up (recommended). Drawn both ways. Without it, slice 2 loses its anonymous
   account and its one-person links, and nothing else changes.
2. **The faces on a link to anyone stay turned over until "I've seen Episode 11"** (recommended): one tap before the pick, on public links
   only, because who's left is a spoiler. A link made for one person opens with them face up: whoever made it knows. Faces that turn over by
   themselves were drawn first; three separate checks said they'd spoil someone who was still reading.

## The slices, each a release

| | What ships | Needs |
|---|---|---|
| **1. The way in** | Google and an email link as the app's sign-in, for everyone. Names checked everywhere they're typed | `magicLink` (Better Auth), the user's Google keys (below), our own page for the email's link, the name check, the counters |
| **2. A game's link** | Ask someone (one person, or anyone), the link's own picture, the page, the pick, saving it, the same link on Thursday. First for who goes home, pools and shared teams | `guest_links`, `waiting_picks`; for one-person links, `anonymous` (Better Auth) and its fence |
| **3. A party for friends, football** | Making it, a long link, the name, the lobby, the start, the calls and chips, the table, who won, your night. 25 people | `parties`, `party_people`, the shared answer |
| **4. A party for anyone** | Four letters, the big card, quiet, take out, lock, end; sign in to talk; report. Still 25 | the code, the limits, a place on the desk for reports |
| **5. The offer** | The last screen, starting a show from it, and the night coming with them | the hub's slice 1 (PLAN-hub.md) |
| **6. Drafts** | Seats, asking without being on the couch, the waiting room, the organizer's one line; your own team beside theirs; whose team wins | `game_join_requests` opened to people off the couch; a shared-pick game made beside the draft from its rules |
| **7. A show's party** | The same party on a show | who says what happened, since a show's calls don't settle themselves |

1 and 2 are useful to every couch without the rest. 3 can go beside 2: a party needs none of 1.

## Who a guest is

- **In a party: not an account at all.** A row in the party and a random key in a cookie only our party routes read. So every other route
  already refuses them, there's nothing to fence, and a hundred of them are a hundred rows. When they sign in, the row gets their account.
- **On a link made for one person: an anonymous account** (`anonymous`), because a seat in a game belongs to a user. It can read and play that
  one game, and every route that takes a signed-in person has to refuse it unless it's on a list. A test walks all of them.
- **On a link to anyone: nobody, until they save.** The pick waits on the server under the email's token, or on the phone.

## A link that's previewed isn't a link that's used

Messages, WhatsApp, Slack and mail scanners open links before the person does. So nothing is ever spent by opening a page:

- **A one-person link binds on the first tap on a face** (a POST from the page). Opening it, any number of times, from anywhere, changes nothing.
- **The email's link opens our page,** with the pick on it and one button; the button spends the token. Better Auth's own link verifies on a
  GET and takes the first one (`plugins/magic-link/index.mjs`), and office mail scanners do fetch links.
- **It signs in only the browser that opens it.** The one that asked is never signed in from afar: that would let someone type your email and
  wait for you to press the button.
- **Google can't sign anyone in from inside another app's browser** (its rule since 2021). Where we can tell, only the email is offered; if Google
  refuses anyway, its error comes back to the email, with the pick still there. Try Discord, Instagram and Messages on a real phone in slice 1.

## The Google keys: what the user does, once

1. console.cloud.google.com: **New project**, "Game Your Show".
2. **Google Auth Platform › Get started:** the app's name, your email, **External**, your email again.
3. **Audience › Publish app.** It asks only for a name and an email, so there's no review.
4. **Clients › Create client › Web application.** Under Authorized redirect URIs: `https://gameyourshow.com/api/auth/callback/google`.
5. **Copy the client ID and the secret** into the server's settings as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (docs/DEPLOY.md, "The
   site's settings"). The button shows by itself once they're there.

## What someone could spoil, and the check for each

The names are the checks' (to be written with their slice; each one tries the attack and fails if it works).

| They try | What stops it | Check |
|---|---|---|
| Put something foul in the link's picture | It only says the show, the day and a checked first name | `preview-words`: a game and a host with foul names |
| Get spoiled, or spoil someone | The faces and results aren't in the page until the yes: not hidden, not sent | `no-faces-before-yes`: the page's bytes, as a stranger, for every cast name |
| Use up a one-person link by opening it | It binds on the first pick | `preview-spends-nothing`: twenty GETs and HEADs, then the pick, then a second phone |
| Use Grandma's link before she does | Conor sees the pick come in and can send a new link, which ends the old one | the same check, its last step |
| Take someone's seat, or their name | There's no list of names to tap; duplicates become "Priya 2"; the host's name and ours are refused, all in the same words | `names`: slurs in four alphabets, the host's name with look-alike letters, spacing, a duplicate |
| Learn who's here or who plays | Counts and animals until you're in. A public party shows no names but the table's and the talk's, and nobody's photo or Google name | `stranger-sees`: every public page's bytes for every name in the game |
| Email somebody else through us | The email has no typed words in it; one an address each ten minutes, three a phone a day; "Never email me again" sticks | `mail-limits` |
| Use up our 100 emails a day | At 70, Google only; 30 kept for people signing back in and password resets | `mail-limits`, its second half |
| Guess four-letter codes | Only public parties have one. Eighteen letters, none a vowel and never three the same: about 105,000. Five wrong tries and that connection waits a minute. A code ends with its night and isn't used again for 90 days | `codes` |
| Join a hundred times | Past four from one connection, the rest wait for the host's yes. The room stops at its limit | `burst` |
| Lose everything and come back new | Someone late starts with what last place has, once the first call has closed | `late-bank` |
| Answer once it's happened | The server's clock closes a call, never the phone's | `closed-is-closed`: an answer sent a second late, and one held back by no signal |
| Ruin the talk | It takes an account; it slows for everyone when it's fast; Hide and Report on every line; quiet covers reactions too, which are one every three seconds each and drawn as a total | `talk` |
| Come straight back after being taken out | The next new name from that connection waits for the host's yes, all night | `out-is-out` |
| Pretend to be the host's party | The host's username is on the page. A reported party can be closed from the desk | by hand |

**Can't be stopped, and said so:** someone who's already seen the episode, or is at the game; one person playing both answers on two phones
(one loses what the other wins, and there's nothing to win but the table).

**Needs someone who knows the law before slice 4:** children. A public room asks for a name and offers an email. The page says a nickname's
fine; whether to ask an age before the email or the talk isn't ours to guess.

## A hundred phones on one small server

It has about 125 ms of processor a second for good, and can go well past that for a minute or two (docs/HOSTING.md). Live is about 3.2 times this PC.

**With today's reads it's the phones that cost.** A phone in a watch along takes about 300 ms of it a minute
(PLAN-walkthrough-games.md's estimate): 25 phones are all of it, 100 are four times it.

**The shared answer.** One party, one object in the app's memory: who's here, the call that's open, how the room has answered, the last one's
result, the first five. It's made at most once a second, only when something changed, and pushed down one open connection a phone (server-sent
events). What's yours (your bank, your place) is worked out on the phone from the night's answers, as now. The game's plays are read once for the
party, and go the same way.

| A second of a party | 25 phones | 100 phones | |
|---|---|---|---|
| Today's reads, each phone its own | 125 ms | 500 ms | estimate |
| Handing one answer to everyone | 6 to 15 ms | about 16 ms | measured: `scripts/dev-test/party-fanout-cost.js`, times 3.2 |
| The same by asking every 3 s | about 40 to 60 ms | 100 ms or so | measured the same way, without what Next and sign-in add |
| Making the answer, at its dearest | 41 ms | 41 ms | today's calls read; less once it's kept in memory |
| The game's plays, and Caddy passing it on | 20 to 30 ms | 25 to 40 ms | a guess, to be measured |
| **All of it** | **about 80 ms** | **about 95 ms** | |

The measuring was on a busy PC whose clock moves in steps of 16 ms, so read those as within a factor of two.

- **So nearly all of it is one party's fixed cost, not the hundredth phone.** What a hundred needs is the shared answer, which 25 needs too.
- **The promise: 25 to begin with.** It leaves the couch its share of the server. Then 60, then 100, each after a recorded game played through
  by that many phones on the live server on a quiet night (`party-load`, slice 3): the processor under 100 ms a second, and nobody's answer
  later than two seconds.
- **One public party at a time,** until that's been measured too. The next one hears "Another party's on tonight. Yours can start at 11."
- **Two bursts:** everyone answering at once (100 answers in 15 seconds) goes into memory and to the database in one write a second; everyone
  arriving at once (100 pages in a minute) is about 5 seconds of processor, which it can lend.
- **The app restarting** drops every connection: the phones come back by themselves over five seconds, not all at once, and the answers of
  the last second are the only ones that can be lost. A release isn't sent while a party's on.
- **The site has no edge in front of it** (Cloudflare is DNS only), so none of this counts on one.

## What it keeps

`guest_links` (what it opens, who made it, who it's for, its key hashed, the user it bound to and when, ended) · `waiting_picks` (the token
hashed, the link, the pick, the name, gone in 7 days) · `parties` (the game, the host, for whom, who talks, live or not, its room, its code, its
state) · `party_people` (a name, an animal and a colour, what they started with, quiet, out, their account once they have one) ·
`party_answers` (the call, who, what, how much) · `reports`. A party's people without an account go 30 days after it.

**Animals:** there are fifty, so in a party the fifty-first comes round again in another colour (three hundred in all). Elsewhere the app
falls back to an initial, as now.

## When something goes wrong

- **A poor connection:** the name page and the question are whole in the first answer from the server, with nothing to wait for; who's here comes
  after. Joining is a form: it works before the page's code has arrived. While it's sending, the button says "Getting you in".
- **No signal mid-call:** the dot goes grey, "No signal". The answer goes when it's back, if the call's still open, and is never counted late.
- **A locked phone, a call, a closed tab:** the same link on the same phone, back where the room is now. What went by cost nothing.
- **The host's phone dies:** football settles itself to the final. The host signs in on anything and it's theirs again.
- **The game's postponed, or ESPN stops answering:** no calls come; the lobby and the talk stay.

## Kept from the first plan (the user, 2026-12-13)

A guest never sees the couch: no hub, feed, chat or members. A guest who makes an account has no couch until someone invites them. A link skips
the early-access list, and so does the sign-up after it. A guest is tidied 30 days after their last game, their seat kept as "Guest · Sam".
Nothing a guest does can spend a paid key.

Changed since: a party's guests follow the host's rule on live or any time (it was live only); a public party's talk takes an account; an account
is asked for after the first pick in a game.
