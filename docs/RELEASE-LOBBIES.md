# The lobbies, live

*What it is: [PLAN-lobbies.md](PLAN-lobbies.md). gameyourshow.com for anybody who isn't signed in is the page that opens onto them (`lobbies.html`), and the one before it (`front.html`) goes in the same release, beside it.*

## Before it goes

```
node scripts/front/live.js check
node scripts/play/build.js
node --test tests/front-*.test.js tests/lobby-*.test.js tests/show-lobbies.test.js
BASE=http://localhost:<port> node scripts/dev-test/look-lobbies.js                the whole path, a stranger's
```

Migrations 0546 to 0554 go with it.

## To see it's right

Signed out: `curl -s https://www.gameyourshow.com/ | grep -c 'class="l-posters'` says 1 or more, and `curl -s -o /dev/null -w '%{http_code}' https://www.gameyourshow.com/api/lobbies?front=1` says 200.

## Yesterday's front page back

In a second, with no release, and nobody else noticing:

```
. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/lobbies.html /opt/gys/current/play/lobbies.off'
```

Signed out, gameyourshow.com is the page it was, from the next visit on, and `/front` goes there too. The lobbies' own pages stand, for whoever has a link. `mv` it back to bring it back. The next release brings the new one with it: to keep it away, do it again after, or take
the `lobbiesFrontPage()` line out of `src/app/(new)/welcome/route.ts`.

## The lobbies alone, shut

```
. scripts/server/target.sh; gys_ssh 'sudo touch /opt/gys/lobbies-off'        and to open them: sudo rm /opt/gys/lobbies-off
```

Join, and making a private one, say "Lobbies are shut for a moment. Try again soon." Everything else stands: the pages, the watch along, and whoever's in one already plays on. It's outside the release, so it stays as it is over the next one. Football's are rooms, with their own
switch (`/opt/gys/rooms-on`, [RELEASE-ROOMS.md](RELEASE-ROOMS.md)).

## The whole release

`bash scripts/server/rollback.sh`. What the migrations made stays, and nothing older minds it.
