# Joining a show game: Impeccable's shape (BACKLOG 558, session 9, 2026-12-19)

The main session's direction (relayed): two short choices that say their outcome ("Start at Ep 6", "Catch up from Ep 1"), who's in
and the spoiler meaning carried by the timeline and faces, shown in place (Games' row or the game's page), no footnote; keep the
engine's join rules (couch-joins.ts joinGame: ask first, own pace, catching up, team picks); a mis-tap gets an Undo where nothing asks.
The interview is answered by that brief: the session loop can't ask mid-session, so the brief's words stand in for Phase 1.

**Today** (`.ui-atlas/stories/join-before/`, the walker's route j as casey): a Games row opens a sheet on top of the Games sheet (the
way back is lost); a sentence on each choice and a footnote on the honor system (68 to 80 words); the ask-first game's row opens the
same start choices, which fail with "Ask to join first"; the game's page for someone not in it has a Join tab with a sentence and a
yellow Join that opens the same sheet, and nothing under it.

## The brief

1. **Job and audience.** Someone on the couch who doesn't play a show game decides whether to join it and from where (Operate). Casey:
   watches Survivor, plays nothing, has seen through Ep 5 (or is behind, on Ep 2).
2. **Where.** The game's page is the one place to join a show game: its watcher tab (Join) holds the join itself, in place, above
   nothing else, so the game is seen (its title over the show's art, who leads) before joining. Games' Join in rows open the game's
   page, as its matchups open theirs (every row opens a page; no sheet on a sheet), and the ask-first game's row too (Ask lives there).
   The doors that aren't a sheet (Tonight's Join, the couch's page, the invite page, a league's games) keep the sheet, its body the same
   part, so the words are the same everywhere.
3. **The part (`JoinStart`, join-game.tsx), top to bottom:**
   - **Who's playing:** their faces with their first names, one line ("Alex · Riley · Jordan · Sam"), the couch's people colours.
   - **The ruler:** the season's episodes as one row of ticks to the next one out, each tick's meaning Tonight's (solid up to your
     face: watched; dotted from it: out, not watched; the next an outlined chip). Your face ringed in white over your mark; the
     players' faces over theirs (all at the next one in a game played together; each where they are at their own pace).
   - **The choices,** one connected group, each a big button whose words are its outcome: **Start at Ep 6** and **Catch up from Ep 1**.
     The likely one holds the yellow: Start when you've seen what's out, Catch up when you're behind. Behind, Start carries a quiet
     tag, **Spoils Ep 3–5** (the dotted stretch it jumps), because starting shows who's still in.
   - **Then your team** where the game has one: the cast still in (or the whole cast from Ep 1) as photo tiles, four across, the
     tribe's colour along each photo's foot, yours ringed in white with a white tick (yours is white, never green), "Pick 5" over
     them, Back to the choices, and the one button at the foot: "Pick 3 more", then "Join with these 5".
   - **Ask first:** "Ask Alex" (the yellow), then "Asked Alex" with Take back; let in, the choices. **Nobody new:** one short line.
     **Own pace:** one choice, Start at Ep N (where you are), the ruler showing where each player is. **Not started:** one choice, Join.
4. **After the tap.** A join with nothing left to pick happens at once (the label said the outcome) with a toast, "You're in · from
   Ep 6", and **Undo** for 10 s that takes the seat back out whole (a late joiner who hasn't played an episode goes whole on leaving,
   as a catching-up one already does: backstage-members.ts freeSeat; an ask-first game's let-in stands again). Joined live you stay
   on the game's page, now yours; catching up you go to Tonight, where the catch-up runs.
5. **Words.** No sentence anywhere in the part: who, the ruler's numbers, two outcomes, one tag. The game's own name (Pool Party), not
   its kind, wherever a game is named for joining.
6. **States and ranges.** 1 to 30 episodes on the ruler (ticks narrow, numbers only at the first, yours and the next); 1 to 12 players
   (names to "+n" past five); a cast of 4 to 24 tiles; seen nothing, behind, caught up; loading holds the part's height wordless.
7. **Anti-goals.** No explaining line, no footnote, no second sheet, nothing yellow but the one likely move, no green for "yours".
