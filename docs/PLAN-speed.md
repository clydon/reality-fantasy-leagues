# Plan: Home, Tonight and Games well under 2 seconds on the live server, never blank

> **Status (2026-12-22): step 1 built on branch `speed` (cut from release 2, 01b19c93), wanted in the next release by itself.**

The user's standard (2026-12-13): "I don't think it's acceptable for the hub to take 5 seconds. Even 2 seconds feels long." "I much rather
a loading indicator than ever see a blank screen." "Our goal is not only faster, but cheap too." And on 2026-12-21, of a week's picks: "it
took awhile to load in."

**What a read costs live** (measured on the live server 2026-12-22, docs/HOSTING.md): about (trips in a row x 16 ms) + (CPU on this PC x
3.2). Every ranking here is by that, not by RELEASE-2.md's far times.

## Step 1: the database connections stay open (src/lib/server/pool.ts)

pg closes a connection after 10 quiet seconds; opening one is a TLS handshake and a sign-in, about 8 trips and real CPU. Live, a read's
sign-in step took 32 ms when the app was busy in the last 10 s, 144 ms after a quiet spell, and 227 ms (worst 2,040) when several reads
started at once.

Now an idle one is kept 4 minutes, with TCP keepalive after 30 quiet seconds.

| `check-pool.js`, four reads at once on a copy of production | Before | After |
|---|---|---|
| Connections opened, first visit | 10 | 10 |
| Again after a quiet minute | **10** | **0** |
| Every idle one killed (`pg_terminate_backend`), then the reads | 10 opened, every read answered | 10 opened, every read answered |

- **A network that forgets:** in a Linux container with its network cut, the idle connection was found and dropped between 30 and 40 s
  (`[db] an idle connection closed: read ETIMEDOUT`), and the server went on.
- **Stopping:** SIGTERM with an idle connection open: exit 143 in 0.9 s, as before.
- **Neon still suspends.** Its docs, "Compute lifecycle": "If there are no active queries for 5 minutes, which is the scale to zero
  setting in Neon, your compute is automatically placed into an idle state", and "It treats an 'idle-in-transaction' connection as active
  [...] Only the truly inactive connections are closed after the defined period of inactivity." Its "Cost optimization" page warns more
  loosely that "Applications that maintain long-lived connections [...] can prevent your compute from scaling to zero". Ours close at 4
  minutes, before the 5 are up, so nothing outlives a quiet spell either way. If the loose line were the true one, each quiet spell would
  cost up to 4 more minutes of compute: look at the compute's hours a day after the release.
- **Not covered:** a connection that dies in the up to 40 s before keepalive finds it, and is handed to a read in that time, waits on TCP
  as it did before this step.
