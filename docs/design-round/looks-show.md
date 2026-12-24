# The looks pass: one show's screens (Dec 24, 2026)

Eight screens with no design pass since Prime Time, done as one group on branch `look-show`: the same pages, behind the same doors, brought up to the
pages already redone. Bingo was the seventh and was left out on the night (the user: "Skip bingo for tonight"). Nothing moved to another page and
nothing anybody uses went. Intent gave each page its order, Perception-First what's seen first, Impeccable the finish.

## What every one of them keeps to

| | Rule |
|---|---|
| R1 | **One fact, one form, one place.** A place is a chip, points are a number with its word, a wait is a slate, a face is on its team's colour, on every screen. |
| R2 | **The answer is the biggest thing in the first view**, and no control is bigger than it. |
| R3 | **What belongs together touches:** whoever voted sits on whoever they voted for, a face on the episode they're up to, the leader beside the number. |
| R4 | **A row is one name, one number and one line.** The rest is folded, and a fold says how much is in it. |
| R5 | **A change says what it does before it's made,** and a wait says what's next and asks for nothing. |

## Said in one sentence

The user, the same night: "all too often I try to show off this app and get lost or have trouble explaining, it should be intuitive and easy to explain
too." So each page has the sentence its owner would say handing somebody the phone: under twelve words, none of them only ours. The first screen shows what
the sentence says, or the page's order changes until it does.

| Page | The sentence |
|---|---|
| Tonight | "What to watch next, and where my friends are up to." |
| An episode | "Everything that happened in one episode." |
| The cast | "Everyone on the show, and who's still in." |
| Their stats | "Who's done what on the show, and who's done it most." |
| Where everyone is | "How far along each of us is, so nobody spoils it." |
| A draft in turns | "We take turns picking, and it says whose turn it is." |
| Looking it up | "It's still looking this up, and you don't have to wait." |
| Finished games | "Who won each of our games, and by how much." |

"Episodes you've watched" and "Where everyone is" had one sentence between them, so they're one sheet with one name.

## The screens

**1. Tonight, partway, with a few games** (`show/strip.tsx` NightRow, `show/tonight/standing.ts`). A game's row is its name with your place and out of how
many, your picks' faces, then the move if one is due, else your points and the gap ("16.5 points · 3 behind Jordan"), with ▲ or ▼ and how many places your
last episode moved you. A later episode's lineup or pick, open while this one's is shut, is said in its own game's row and counted as due until it's in. With
nothing left to do it's "Your games", "Nothing to do" ("All set" where a later one is in and can still be changed), as of the episode you've seen; "Locked" is
gone.

**2. An episode's page** (`show/record/`). The title, then what happened in words (three lines, the rest where it stands), who left, then the vote: each
person who got votes with how many and the faces who cast them, whoever it sent home first (`votes.ts`, `who-voted.tsx`); votes that didn't count say why
beside them ("Jelly's idol cancelled 9 votes"). Where no page lists the ballots (Big Brother), the results settle it by the rulebook's own rule: voting with the majority is voting for who
went home (`lib/stats/vote-names.ts`). What each vote was worth is folded under it, saying how many people it scored. The row for it at the foot is gone.
Correcting it is Edit, then Done, as a phone's own lists have it.

**3. The cast, and every stat** (`cast-header.tsx`, `cast.tsx`, `every/home.tsx`, `lib/stats/plain.ts`). Tonight's own top saying what's under it: "10 of 21
still in", or "Who's done what". Faces and Stats, and one word for the filter ("Everyone"), whose chips open under it. Under each name is their points in a game
you play, in words ("14 points": a bare number over a photo was taken for an age), the most first in each group, yours marked as an episode's cards mark them and counted over
them ("4 of your 5 still in"). A
stat's row is the leader's face, the stat in plain words, their name lit,
the number big, whoever's next beside it. A rulebook's sentence becomes what a person says by rules about English, never about a show; the whole sentence is
on the stat's own page. What nobody has done yet is one line at the end that says how many.

**4. Where everybody is** (`watching/ladder.tsx`, `where-you-are.tsx`, `where-save.ts`, `where-words.ts`). One sheet for "Episodes you've watched", "Where
everyone is" and "Seen up to which?": the season strip stood up, an episode a row, the latest first, everybody's name and face on the one they're up to with how
many they've still to watch ("2 to watch", as the show's own top says it). An episode is "Ep 4", never a bare number (two rounds of cold readers took those for places in a league), and in a long season the runs
nobody's on are one row each; on a season you play, where there's no going back, one nobody's on isn't listed. A tap moves your face there and the foot says what that shows or hides before the button that saves it. On a season you play, going on is its reveal, and there's no going back.

**5. A draft in turns** (`draft-turn.tsx`, `draft.tsx`). Whose turn is the page's biggest thing ("Riley's turn"); under it how many picks until yours, as a number and as the
faces before you. Somebody who picks twice says why ("Riley went last, so picks twice"), and no timer is said. One number under each name: their points so far, or before a season
starts their age. A group says how many are left. "Queue" is "Starred".

**6. Getting ready, and what isn't in** (`coming.tsx`, `slate.tsx`, `getting-ready.tsx`, `recaps.tsx`). One look, the call sheet's slates (the user's own
pick), one name, "Looking up Episode 15", and one action, "Get it now", which nobody needs: a season just added, an episode's results or the rest of them, a
write-up. That nobody has to wait comes first, with when it's usually in ("by tonight"); then what's in is stamped, what's being got has its light, and how many of how many. While
our bot's away, looking it up with ChatGPT is the button instead.

**8. Finished games** (`finished.tsx`, `finished-words.ts`). How many you won leads, then who on the couch won the rest. A game that ran longer than an episode
is a card in its winner's colour: their face, "Riley won", by how much, your place and points, and Run it back where there's a next season or episodes left.
An episode's own game is a line. You against each of them, after the games, and the kinds are folded.

## Checks

`tests/episode-votes.test.js`, `where-words.test.js`, `finished-words.test.js`, `plain-stats.test.js`, `every-stat.test.js`, `season-fill.test.js`.
In a browser: `scripts/dev-test/looks-show-world.js up` makes the shows (Survivor through Ep 8, Below Deck, a race of pairs, a house of 36 episodes, one being
got ready), `check-looks-show.js --width=390|320|412` holds each page to its sentence and its fit, and
`episodes-lab-shots.js --set=looks-partway|looks-seen|looks-watch` takes the pictures (`looks-show-sets.js`).

## Joined onto release 5.12 (2026-12-24, branch `looks-live`)

What went live beside this and what was decided where they met:
- **A face on the cast's wall opens the one card** ([one-face.md](one-face.md)), before anything's counted and after. Points under each name, and yours marked, stay as here.
- **A cast too big for faces is names** (`crowd.tsx`): its points and "Yours" go in each one's line, since there's no photo to mark; in the draft room the star at a name's end is white like the rest, and yellow is only the Draft button's.
- **Adding a show asks how far you are in words** (`welcome/how-far.tsx`), as the first evening does; `watching/where.tsx` is only that now. Moving it later is the ladder here, so the old list of episodes is gone from both.
- **A season goes by what people call it** (`season-name.js`): under the draft's name, on Finished games, over the ladder.
- **The chip in a show's header while it's being looked up** says these words, on two lines where they don't fit one.
