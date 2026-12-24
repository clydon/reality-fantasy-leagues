# Plan: a cast of teams of two (The Amazing Race 39)

> **Status (2026-12-24):** written down, nothing done. BACKLOG 903. Asked for by the main session: the season is on the site as 26 people, its own rulebook says 13 teams of two (`cast.unit: "pairs"`), and the new
> card for a face ([one-face.md](design-round/one-face.md), on `one-face`) shows two people together.

## What's there

Read on a copy of the December 22 backup, by counts:

| | |
| --- | --- |
| Its cast | 26 people, each a row, each with a photo, approved; nobody has changed one since our bot brought them in on November 1 |
| Its rulebook | in force, reviewed: "teams", 13 of them, `unit: "pairs"` |
| Its episodes | 12, dated and titled. **No results and no write-ups** |
| Who follows it, and games on it | **Nobody, and none** |

So nothing anybody has scored, picked or marked moves, and the whole cast can simply be made again. **Ask that again on the live site just before:** the backup is two days old. If somebody has started to follow it, only their
place in it matters, and that stays; if somebody has started a game, stop, since its teams and picks are held by person.

## Why it happened

The question our bot asks for a cast (`buildCastPrompt`, src/lib/game/formats/cast-prompt.js) says "One row per person" on every show, a show of pairs too. The rulebook knew; nothing told the question. The next show of pairs would come
in the same way.

## What it takes

1. **The question asks for a team a row where the rulebook says pairs** (cast-prompt.js): the name as the show bills them, both ("Erin & Javi"), one photo of the two where there is one, and each of them by full name with a
   photo of their own. `parseCastImport` keeps the two as `bio.two` (`[{ name, photo }, { name, photo }]`), the shape `one-face` already reads (cast-props.ts there); a row that names one person, or an answer with twice as
   many rows as `usualSize`, is said as a problem and doesn't go in by itself. On a show of people nothing about the question changes: hold it to today's text in a test. Small.
2. **"Goes by" is both.** On `one-face`, cast-name.js never halves "Erin & Javi"; that branch goes first, or its few lines come with this.
3. **The season's cast made again.** The desk has no way to start a cast over: it can take a person out, one at a time (`removeCastaway`: refused where anything has them, and here nothing does), and add from an answer. Three ways:
   - by hand on the desk: 26 times "Remove", then the cast asked for again. Nothing new to build, a dull quarter of an hour;
   - **"Start its cast over" on the desk's cast page (recommended):** offered only while nobody plays the season and no result names anybody, two taps, a line in History that puts the old rows back. It's
     what any season brought in wrong needs, not this one alone. Small to medium;
   - a one-off on the server. Not this: nobody could see it or undo it.
4. **Its results, 12 episodes, by the library.** An import never replaces a cast: today a file with 13 teams would only say "13 only in the file, 26 only here" and leave everything. Once the cast is empty a file fills it, its 12
   episodes and their write-ups in one go. Two readers, the name asked for being the team's; the Roadblock's "which of them did it" is already a field of its own (`<segment>Member`). About what a season this long costs any reader.
   `cast_approved_at` stays set while the cast is empty, so check on a copy that the file's people still go in as approved.
5. **Look at it at 390:** the season's page, Players, the card, and Start a game's lineup and pick. A name as long as "Dafina & Saran Dunmore" is the one to look at; and that a team is said to be out, not "they are".

**The order:** `one-face` live, 1 on a branch of its own, 3, then 4 with the user's word like any season.

**Only this one:** no other season on the site has a rulebook of pairs (the same copy), and none of the library's files does.
