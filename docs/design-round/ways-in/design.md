# The ways in: why each screen is as it is

> The plan is [../../PLAN-ways-in.md](../../PLAN-ways-in.md). Drawn 2026-12-24 with Intent (journey), then Perception-First (solve), then Impeccable (shape), once each and light. The screens are `screens.jsx`; `draw.js` draws them.

## Structure (Intent)

**The job:** somebody sends one thing to one person and knows, before they send it, what that person gets. The other person is doing it within a tap.

**One rule holds all of it: the invitation is to wherever you're standing.** There's no screen to choose a kind of invitation on, so there's nothing to teach.

| Screen | Its one job | First, then | Left out, and why |
|---|---|---|---|
| Send it | send it, knowing what they get | the game as they'll see it, with who's in it; the couch's switch, off; Send it; the letters | "They won't see your couch": the picture above it is of a game and nothing else |
| The link | the first pick | who's asking and for what; who's in it; tonight's two teams, a tap each | the couch, its name and its people; Play it (the pick is the way in); an account |
| Who are you? | a name | his animal and the field, his pick still lit behind | a password (his second day); how far he is in a sport; a list of names to claim |
| Home, first day | the next pick | what he's in; tonight's, his side lit; what's left; the yellow; who's in it | a couch's name; the Games button; the public pool; a promise of more |
| Home, the next Tuesday | this week's picks | how he did; the yellow; then one quiet door, "Start a couch of your own" | asking him to invite anybody to a couch that isn't his |
| Somebody's sheet | see them; the owner has one more row | what they share; Just this game | Remove. It isn't a punishment, and they keep what they came for |
| Just this game? | be sure | what they keep, what they stop seeing, two buttons of one weight | a yellow, a red, a hold: it can be put right by asking them back |
| The coworker's league | his next move | the move, then the table with him in it | a Chat tab with nothing behind it |
| What the couch sees of him | how he's doing in this | his points an episode, his five, Invite to the couch | anything he does outside the game, said or hinted at |
| Asked once | yes or not now | the seat that's empty, then the question, and who it's about | a reason to say yes |
| His answer | yes or no | who saved it, who's on it, what they watch | anything that makes a no feel bad: "Just the picks, thanks" |
| A watch along's faces | let more people in | who's here, then Throw a party beside them | a setup: the game's the one on the screen |
| The lobby | read the letters out | the letters; who's come; a pick to make while they do | the couch's name. It's Riley's party |
| The first question | answer it | the question | on Mo's phone, any sign that Jo has more than he does |

**Leaving halfway.** The tap on the link is kept on the phone: opened again it says his pick, and asks his name. A seat saved and not answered waits on his Home, quietly, and isn't asked again.

**The people it's for.** *Grandma:* the link is a question with two answers. *Joanna, who forgets:* nothing to send again next week. *Andrew, who drives by:* one tap in, and a no that's final. *Whoever loves the numbers:* records and chances on every row, and points an episode on anybody in the game.

## What's seen first (Perception-First)

| | The limit | So, on every screen |
|---|---|---|
| **R1** | About four things are held at once | One question a screen, and its answer under the thumb. *Citations:* Cowan (2001) for the four; Sweller (1988) for what's left for the task |
| **R2** | What's biggest and most coloured is taken for the point | Two teams' halves are the largest thing on the link. The couch's switch is quieter than Send it. *Citations:* Treisman & Gelade (1980) for what pops out; Wolfe (2020) for where the eye's sent |
| **R3** | What's easy to take in is believed; what's explained is doubted | Shown: a seat that's empty, a pick that's lit, a tick and a cross. A sentence only where a picture can't say it. *Citations:* Reber, Schwarz & Winkielman (2004) and Alter & Oppenheimer (2009) for ease |
| **R4** | One surprise after the tap undoes the trust before it | The link says who's in it and what's asked, and the next screen is that. "You'll join The Sunday Couch" in grey under a yellow button was the surprise. *Citations:* Fogg (2003) for credibility; Norman (2013) for what an action promises |
| **R5** | What's set already is mostly what's done | So what's set is the smaller thing, and the larger is asked for by a person, once. *Citations:* Johnson & Goldstein (2003) for defaults; Thaler & Sunstein (2008) for whose good they serve |

## Shape (Impeccable)

Prime Time as it stands: no new part, colour or type. One yellow a screen, none where nothing's due. What's new is small:

- **The empty seat.** The couch's faces with one place open, the same drawing for the question and for the answer. It's the only picture of a couch there is.
- **The pick is the door.** The matchup's own two halves (`matchup/hero.tsx`), on the link.
- **Keeps, and stops seeing.** Two short groups with a tick and crosses, in the settings' own panels. The two buttons weigh the same.
- **A party's letters stand where they do in a room.** Only what changes was drawn: the couch in it already, the three picks, and a member's own games in a row over the points.

*Assumed, with nobody to ask:* three picks and not five; the first full week as the moment it's asked; ten seconds of Undo.

## The check
