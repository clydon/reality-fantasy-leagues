# One show's pages, on every kind of show (Dec 24, 2026)

The user, approving the redrawn pages: "I am curious about the shows pages working for all different types of shows; traitors, amazing race, dancing with
stars, below deck, the challenge (the challenge can be difficult because there are stages of the show where they are teams, pairs, individual, then the
final also has stages). We don't want too much show specific code but we'll allow it if there's truthfully no other choice."

So the pages of [looks-show.md](looks-show.md) were walked on ten kinds of show, each as a whole made-up season with a couch at five points of it, and
mended. **No page asks which show it is, and nothing here is written for one show.** What a show can't say yet is in
[SHOW-GAPS.md](../SHOW-GAPS.md). The pictures come from `scripts/dev-test/every-show-world.js` (the seasons) and `every-show-look.js` (the pages); every
result in them is made up, except Survivor 51 and The Traitors: New Blood.

## What each show is, in its rulebook's words

| Show | Who competes | Does that change? | What an episode has | Who's in danger, and how somebody goes | How it ends |
| --- | --- | --- | --- | --- | --- |
| The Traitors | 22 players, some with a secret role | Somebody can be recruited | A mission all of them win; a vote; a murder | Everybody: banished by the cast's vote, murdered by the secret side | Whoever's left at the end, one or several |
| The Amazing Race | 13 teams of two | No | The order in at the Pit Stop | The last team in | The first over the line, of three |
| Dancing with the Stars | 16 people, each with a pro | No | A judges' score each | The lowest, by scores and viewers' votes together | The best total, of five |
| Below Deck | 10 crew, by department | People join and leave | Nothing to win: charters, tips, a debrief | Nobody most weeks: let go, or their own choice | It ends; nobody wins |
| The Challenge | 24 to 30 people | **Teams, then pairs, then each on their own, then a final of several days** | A daily challenge won by a team, a pair or a person; a vote that puts people up; an elimination | Whoever's put up: the loser goes, a pair together | The first over the last line; people are cut on the way |
| Big Brother | 16 people | No | Three episodes a week: who's in charge, who's up, the veto, the vote | Whoever's nominated: evicted by the vote | A jury votes between two |
| Hell's Kitchen | 18 chefs in two teams | Teams are remade, then end | A challenge and a dinner service, won by a team, later by one | Whoever's nominated: the chef decides | The chef picks one of two |
| The Great British Bake Off | 12 bakers | No | The technical, first to last; a star baker | Anybody: the judges decide | The judges pick one of three |
| RuPaul's Drag Race | 14 queens | A smackdown, then a finale | A mini and a maxi challenge, a best and a worst | The bottom two lip sync: the loser goes | The judges pick one |
| Survivor | 18 people in tribes | Tribes, then merged, then a jury | Reward, immunity, the vote | Whoever goes to Tribal Council: voted out | A jury votes between three |

## What was wrong, and what says it now

| # | It said | Now | From |
| --- | --- | --- | --- |
| 1 | The winner was out, "Winner" on the red tag | Somebody finished as their way out says: won, a finalist, or there when it ended | `waysOut[].means` |
| 2 | Below Deck's last night crowned somebody | Nobody wins it: "Finished the season", all of them together | the same |
| 3 | People cut partway through a final weren't on the final order | They're finalists, with the episode they were cut in | the same |
| 4 | "No winner recorded, Add" on parts that have none | A gap only where the part is won most weeks and this one has nobody | the part's own rules (`part-rules.ts`) |
| 5 | A night of scores, or an order in, was one winner | **The night's board:** everybody in order, on the episode; the average on Every stat; where they came, on their card | `decides: "score"`, `places` |
| 6 | Nobody said what anybody had been | Beside how they left, from the mark it's known by | the secret role, and `revealed` |
| 7 | Nine pairs were nine headings of two | **One tile a pair** | `cast.groups` and a phase's `groups` |
| 8 | A dancer alone | "With" their pro | `cast.partner` (new) |
| 9 | The season changed shape and no page said so | **The stage's own name on its night** ("Pairs", "Merged"), a line on what's different from there on, and its name over who's still in | `phases[].groups` (new), `changes` |
| 10 | The final order put anybody placed 4th or lower among those who left | By how they finished, however many made it | `means` |
| 11 | One winner of two | All of them | the results |
| 12 | A vote that only puts people up read as sending them home | "At risk", "voted for" | `onTheLine: "atRisk"` |
| 13 | "Won", "Picked", "First" on the season strip | "Won HOH", "At risk", "First, Technical", or whole phrases | `part-words.ts` |
| 14 | Leg and Episode on one page | An episode is what's watched, on any show that isn't a sport; a leg is what's raced | the kind of show |
| 15 | "Won Daily", "Won the Star Baker", "HEAD OF HO" | "Won the Daily Challenge", "Named Star Baker", HOH on a face or the whole of it in words | `part-words.ts` |
| 16 | "12 left" after a night nobody left | Who's still in | the results |
| 17 | "Voted right" for voting out one of your own side | "Voted with the majority" where sides are secret; nobody leads on none out of three | the secret role |
| 18 | "Still in 23" before a season starts | "In it" | the mark |

Found on the second look, in the reveal and a lineup, and mended the same way:

| # | It said | Now |
| --- | --- | --- |
| 19 | A race's reveal, and a dance's, said nothing of the night but who left | "What happened" has whoever led it, three of them; after the winner on a finale |
| 20 | The reveal of the night a season changes shape didn't say so | 9's name and line, a slide of their own where it happened |
| 21 | "Nobody went home", a slide every week of Below Deck | Not on a show people hardly ever leave |
| 22 | "Each point at the Judges' Total +1.8", "Team Struggles to Complete a Detour" on a lineup | The episode's own words: "Scored 18", "4th in the Pit Stop", "Struggled to complete a detour" (`moment-names.ts` nightSays) |
| 23 | A box that stopped mid-phrase: "Got into", "Helped another" | It stops where a phrase does, or the write-up speaks |
| 24 | Every stat listed the final's days to somebody in Episode 3 | A later stage's parts once you've come to it (`part-rules.ts` partsToCome) |
| 25 | A finale's own parts weren't on its page, nor in Score it that night | They are, on the season's last episode |
| 26 | A crew's last night was "8 people" on a panel | Their faces, under "8 finished the season" |

And on the last pictures, once the made-up games played by their season's rulebook as every real one does:

| # | It said | Now |
| --- | --- | --- |
| 27 | How it works had a season's five stages side by side, a word a line, and said "24 challengers, in teams. Teams change at set points." | One under another, each you've come to with what's different in it; "24 challengers. In teams, then in pairs, then each on their own." |
| 28 | Whoever led the night, on its reveal, had a smaller name than whoever came second, and "The Final · 1st" beside it | The biggest name on the slide, a pair on two lines; the group's name only while there are several |
| 29 | "Won · Season Winner", "Katie & Charlotte wins", "Season Ends" among a lineup's reasons | "Won", "Katie & Charlotte win", "Finished the season" |
| 30 | "First in the Day One" | "First in Day One" (one of several by its number takes no "the") |
| 31 | A place was listed with points ("Place in the Pit Stop 0") on How it works and Scoring | It's recorded and never listed for points |
| 32 | A team of two had an empty picture on its card, unless each of them came with one | The one of them together |
| 33 | Nobody's card said they'd been promoted (a crew's deckhand made lead) | On the night it came, in their story: "Lead deckhand from here, was Deckhand" |

## What a rulebook can say now

Each is optional, and a rulebook without it reads as it did. Our bot's question about the rules asks them, an import carries them, the desk edits them.

| Field | What it says |
| --- | --- |
| `season.phases[].groups` | What everybody's in from this phase on: `{ type, singular, change }` as `cast.groups` has it (`type: "couples"` is pairs), or `null` for nobody |
| `segments[].takesPart: "drawn"` | Teams made up for this one contest |
| `segments[].from`, `until` | The phase a part of the show begins with, and the one it's over by |
| `segments[].cuts` | How many it sends home |
| `segments[].places: "place"` | It gives everybody a place, first to last |
| `cast.partner: { singular }` | Each of them has somebody with them all season ("pro"); who is `season_cast.bio.partner` |

## The four parts drawn new

**What each is for (Intent).** The page says what happened; a face, a row or a tile opens the person; Every stat has the season.

| Part | On the page | One tap deeper | Left out |
| --- | --- | --- | --- |
| The night's board | The part's name, then everybody in order: place, face, name, and a score with its bar | Their card at that night: where they came each week | What it's out of (no show says it yet), the judges one by one |
| A pair | One tile, two faces and the pair's name, wherever a cast is listed by its groups | Each face is its own person's card | A page for a pair |
| A stage that begins | On its night, before who left: its own name, one line on what's different from there on ("From here everybody's in a pair"), who's with whom. The same as a slide of the night's reveal, and a row on Tonight's card. Its name over who's still in | The people | The words "new stage", which nobody says; the stages to come; one nobody could say in a line (Below Deck's "Charter Season") |
| What they were, who they're with | The small line after how they left, or under the name | Their card | A colour for a side |

**What's seen first (Perception-First Design).**

| | Rule |
| --- | --- |
| R1 | Two rows on a board are different and only two: whoever led (first, larger) and whoever left (the red word). The rest are one quiet pattern. |
| R2 | A pair is one thing: one frame, nothing between its faces, its name once, and twice that room to the next pair. |
| R3 | Who left and the write-up stay first. The order comes after them, whole, a line a person, with nothing to learn. |
| R4 | A stage that begins is told before what depends on it: its name, one line, then who's with whom. A row on Tonight, never a second headline. |
| R5 | What somebody was, and who they're with, is said after their name, smaller, in no colour, and never before the mark it's known by. |

A place is a result to record and to draw, never one offered for points, a call or a goal (`momentsFor(blocks, { places: true })` is how it's asked for).

## Held by

- `scripts/dev-test/check-every-show.js`: eleven made-up or finished seasons, read through the server at every episode of each by somebody who only watches:
  nothing from ahead, a role only once it's told, who won crowned and nobody else, no half of a name on a box, a stage's slide on its night and no other.
  7,232 things held; the code before fails 66 of them on five shows.
- `scripts/dev-test/check-desk-stages.js`: the six fields on the desk, on a phone.
- `check-step-through.js`, `check-new-draft.js`, `check-whats-on.js` and `check-cast-props.js`, which nobody had run on these pages and which had gone out of
  date: brought up to what the pages say, and run on them joined to release 5.16.
- `tests/`: finish, part-rules, part-words, stage-line, pairs, moment-names, rulebook-stages, tonight-a2-words, tonight-moments, every-stat,
  episode-moments, cast-stats, face-card, game-week.
- `golden.js` on Survivor 49 and 50 and The Challenge 41: 74 games, 9,712 reads, every one the same. All 57 rulebooks on a copy of the site compile to the
  same moments, points and results as before (a race's questions to our bot say "this episode" for "this leg").
