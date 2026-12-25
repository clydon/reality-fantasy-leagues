# Import a show: making one season's file, start to finish

For a fresh Claude session. Follow it for one season without asking anybody. It makes a file in `~/.gys/library/<name>/`, checked and ready;
putting it on the live site is the last section, and needs the user's word. Why it's built like this: [PLAN-show-library.md](PLAN-show-library.md).

**What you need:** this repo, Docker's local databases up, `TMDB_READ_TOKEN` in `.env.local`, web search. Nothing asks our bot or a paid key.
**What it takes:** see "Measured", at the end.

Four rules:

1. **Never put a season's file, or anything from one, in this repo.** It's public, and results are spoilers. That folder is private.
2. **The questions are the app's own.** The script writes them; give them to the readers as they are. Don't write your own.
3. **Two readers who haven't seen each other's answers,** for who's in it and for every episode. You settle nothing yourself.
4. **Not known is a good answer.** It's said in the file and left out of the results. A wrong yes is worse than a blank.

Say "they" of anyone whose pronouns the show doesn't state. A reader gives a gender only where the show's own billing says it.

## Which database

Commands take `--db=<name>`: a local one, best a restored copy of production, so a show the site already has is asked about the way the site plays it:

```
node scripts/restore-leagues.js <main folder>/backups/<newest prod-…> --into=restore_library
```

Nothing is written there but by `try --go`.

## 1. Begin

```
node scripts/library.js start --tv=<TVmaze show id> --season=<n> --db=restore_library
node scripts/library.js ask <name> --db=restore_library
```

`start` reads the listings and TMDB: dates, episodes, art. `ask` writes the next questions to `<folder>/ask/` and says which. Run it again after each answer.

- **Its wide picture:** look at `show.art.backdrop`. It has to belong to this season or to the show: the first TMDB gives can be years old, with a host or somebody in it who
  left. `art <name>` lists the others, `set <name> --backdrop=<address>` picks one (nothing after the `=`: none, and the page uses the poster).
- **"The Traitors 6" or "5"?** The number is TVmaze's. Where the show's own network calls the season something else, say so: `set <name> --called="5"`, or `--called="New Blood"`. That's
  what people read; the number stays what it's known by. `--show="Love Island USA"` does the same for a show people know by another name.
- **A show the site already has as a game** has no `rules` question: it plays as it does there. You start at the cast.

## 2. How it's played, what scores, who's in it

Use an agent for each reader (Opus for the rulebook, Sonnet for the rest). Two at once go in one message, each with `run_in_background: false`, so you're there when
they finish: a reader left in the background ends when you do. Tell it: the question's path, "read it whole and follow it exactly", where to write its JSON, to check it parses,
to touch no repository, and to finish with what it was unsure of.

| Question | Readers | Then |
| --- | --- | --- |
| `rules.txt` | one | `take <name> rules <folder>/answers/rules.json` |
| `scores.txt` | the same one, carried on | `take <name> scores <folder>/answers/scores.json` |
| `cast.txt` | two, apart | `take <name> cast <folder>/answers/cast-a.json <folder>/answers/cast-b.json` |

(`<folder>` is the season's own, `~/.gys/library/<name>`: a path is read from where you run the command.)

Take `scores` before anything about an episode: it adds moments to that question.

Add to the cast's readers: "photos must be https image
addresses you've checked answer with an image, all from one official set if you can, the largest clean portrait, with `photoFrom`: the page each is on."

`take` holds the two casts together. Different people: settle who's in it (a third reader, or the network's own announcement) and take it again. Anything only one of
them found, a nickname or an age, is left blank and said; a hometown or a job only one found is kept, and said.

**A scripted show:** its characters come from TMDB's credits for that season (whoever's in half its episodes or more), with nobody asked: `take <name> cast listing`, once the rules are in.

**People who arrive partway** (a finished season's, or one that's on): they belong in both readers' casts too, or nothing they do reaches a game. `read` names anybody the
episodes say came in who isn't there.

**Nobody announced yet:** leave the cast out and add a line to `unknown` in `season.json`: `"Who's in it hasn't been announced"`. The season goes in as a game with nobody in it.
Make the cast later and import the file again: it only adds what's missing.

## 3. What happened (a season that's aired)

`episodes.txt` asks the whole season at once. Two agents, apart, each writing `answers/a/e01.json` … and `answers/b/e01.json` …. Send them to different pages first: one starts
from the season's own page and tables, the other from week-by-week recaps. One of them also answers `recaps.txt` into `answers/recaps.json`.

More than about 14 episodes: give each reader a run of them at a time, in order.

A show that drops several at once is recapped a batch at a time: look first for pages that go episode by episode (the listing's own summaries, the fan wiki). What can't be placed in
one episode stays unsure. When a crowd leaves and no page names them all, say so in `unknown` yourself: two readers who both say "unsure" agree, and nothing asks again.

```
node scripts/library.js read <name> --db=restore_library
```

It reads both answers as the app would, episode by episode, and holds them together.

- **They agree:** the episodes go in the file.
- **They don't:** it writes `ask/third.txt`, only what they differ on, not saying who said what. A third agent answers it into `answers/c/`. Run `read` again. What the third
  couldn't tell either is taken out and said in `unknown`. Who left has to be settled.
- **`!` lines** are answers it can't read: a field that isn't one, somebody already gone. Send them back to that reader.

- **Somebody who comes back:** where the rulebook has a twist that brings back people who left, everybody's asked about to the end. Their return is said in its episode, by that
  twist's own moment ("Came back into the game"): a second exit with no return before it is sent back. On a show whose rulebook has no such twist, put one in it first.
- **"The readers split":** three answers, no two the same. Send it back to the reader whose own answers don't hold together from one episode to the next.

Run `read` only once a reader has finished: it reads whatever is there. Then `take <name> recaps <folder>/answers/recaps.json`.

## 4. Check it

```
node scripts/library.js check <name> --db=restore_library
```

It fails on anything missing, on dates that moved, and on anything the import would refuse; it tries the import for real and takes it back. `~` lines are worth a look:
nobody credited, photos missing. Read the write-ups yourself: nothing from a later episode in an earlier one.

Then `git add -A && git commit` in `~/.gys/library`.

## 5. Put it on the live site

**Ask the user first, each time.** Then, from this repo:

```
bash scripts/server/library.sh <name>          # a try: what it would add, and where the site says otherwise
bash scripts/server/library.sh --go <name>     # the same, kept; it prints the import's id
bash scripts/server/library.sh --back <id>     # taken back, while nobody's used it
```

Several names go one after another. Where the file and the site differ, it's a line in the desk's Inbox: nothing's overwritten.

## When a season changes after it's in

- **New episodes air:** nothing to do. Once somebody follows it, our bot looks each one up.
- **The cast is announced:** make the cast (section 2), import the file again.
- **It was wrong:** put it right on the desk, like anything else. The file never overwrites that.

## Measured (2026-12-23)

| Season | How deep | Took | Tokens |
| --- | --- | --- | --- |
| Bake Off 17 | 115 results, 10 episodes | 20 min | 1.3 million |
| Hell's Kitchen 25 | 384 results, 11 episodes | 29 min | 1.0 million |
| Canada's Drag Race 7 | 108 results, 5 episodes | 17 min | its owner's alone 0.2 million; its readers' weren't counted |
| A cast alone | 14 to 24 people, two readers | 2 min | 0.2 million |

What ran out first was web searches: about 200 a turn, shared by every agent in it. Have readers open the pages they know, and search only for what those don't have.

## A rule the show sprang halfway

A way back in nobody knew of, an early merge, a second exit in a night: said in `season.rules.later`, never in the rules told from Episode 1. Whoever hasn't seen its episode is told nothing of it, nor that
there's anything to tell; whoever gets there is told at that episode's reveal, and what it means for their games.

```json
"rules": {
  "blocks": { "...": "the season's rules as somebody could have told them before Episode 1" },
  "phaseStarts": { "merge": 7, "secondChances": 8 },
  "later": [
    {
      "from": 8,
      "says": "Everybody voted out has been waiting on the Edge, and one of them is coming back",
      "blocks": {
        "twists": [{ "id": "edge", "name": "The Edge", "type": "comeback", "who": "peopleWhoLeft", "how": "winHeadToHead", "place": "the Edge" }],
        "points": { "edgeCameBack": 4 }
      }
    }
  ]
}
```

`blocks` has only what's different from then on: an item with an id the rules have takes its place, any other is new, and `points` are added. `season.rules.blocks` can be left out where the season is
otherwise played as the show is. A twist the show announced before the season goes in the rules like any other.
