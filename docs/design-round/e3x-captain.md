# Round e3x, part 3: a captain (BACKLOG 471)

The user, 2026-12-13, asked where the captain came from and whether it was optional, then said "Okay let's make it". It was my
suggestion from DraftKings' Showdown and FanDuel's single-game contests (their rules pages refuse automated reads, so they're
unverified here). It's optional and off by default.

## Intent

**Job:** the friend who wants one more decision gets one. Everyone else's game stays exactly as it was.

| Situation | What happens |
|---|---|
| Making the game | What scores ends with "A captain · Off, 1½×, 2×", set to Off. With it on: "Everyone's first pick, unless they name another before kickoff." The sheet's sentence adds "Your first pick is captain: 1½× points." |
| Before kickoff | Your team marks your captain with a C. Each other player has "Make captain" where their 0 would be: one tap, with Undo. |
| Under way and after | The C stays. The captain's points show as they count, with "1½× as captain" under them. Nothing can change once the game has started. |
| Forgot, or a computer player | Your first pick still on your team is captain: nobody misses it, and no move is needed. |

## PFD

- **The making sheet:** the choice sits inside What scores, one row with three short options, so it adds no section and no step.
- **The game page:** the choice sits where the attention already is (your three players). The tap replaces a 0 that says nothing
  before kickoff.

## Impeccable

- The existing Seg, Row and Group.
- The C uses the You badge's bone (never the chyron, which is the due move's).
- Make captain is the outlined small button the page's Show the score uses.
- No new colour.

## The rule (engine)

- `score.captain { times }` on a drafted team that all counts (`count { all: true }`, scored by a sport's stats).
- Stored per episode, like a lineup's captain.
- Named until the episode locks at its game's start.
- With nobody named, or the one named no longer on the team, it's your first pick still on the team, in draftLog's order.
- The captain's points are multiplied as a lineup captain's are (the scoring sequence's one multiplier piece).
