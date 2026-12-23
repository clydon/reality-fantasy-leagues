# Home, below its first screen

> **Status (2026-12-23): two ways drawn on the real page (`/home?below=1` and `?below=2`, Channels on), waiting for the user's pick.** The first
> screen is [hub-channels.md](hub-channels.md)'s. The user: "It feels like a dumping ground rather than a true extension. Adding a new show should
> be easy, and probably at the top of the page, maybe in the cards of what's on. [...] how do we discover what other people are watching?"

## What it's for (Intent)

The first screen answers "this show: what now?". It can't answer three things, and they're the page's whole job:
1. **What's on that I haven't got?** and take it up from there.
2. **What is each of my people on?** by person; the first screen has it by show.
3. **How do all my games stand together?**

Anything else is somewhere a person would look for it, and More is gone:

| Was here | Now |
|---|---|
| TV guide | the week's own "TV guide" |
| Add a show | beside the posters, never scrolled away; a + on every card that isn't mine |
| Your shows | behind my picture, and each show's ⋯ |
| Couch points, Trophies | the couch's name |
| Previously on | the show, offered to someone who's been away from it |
| By the numbers | the show's cast |
| Where everyone is, on every show | **gone** (not in the brief): each channel says it already, and a tap there has everyone. By person is what's missing |
| Two to ask, in On the couch | the person's own row |

**In order:** the week, the couch (each of us, then the GIFs and the words), my games, a number that surprises, the one next thing while it's filling up.
Nothing said with nothing to say; what the first screen's line has just said of someone isn't said again (their next thing is).

## What must be seen first (Perception-First Design)

1. **The next heading says what's down there** at the screen's foot ("Tonight"), in its own words, never a container's ("More").
2. **What I can add is one mark in one place:** a white + in the poster's bottom corner, on nothing that's mine.
3. **Time belongs to the row, not to each card:** the title is the day being looked at, and changes as the row is slid.
4. **Known by its poster,** the name and "8 PM on Bravo" under it.
5. **A person is a better reason than a crowd:** a friend's face on a card, and their row, before what's popular; popularity said only where it's true.

## The rules (`src/lib/hub/below.ts`)

- **A day:** mine, then ours, then the five of the rest worth most here (the most watched, a little more for a competition, a reality show or a season
  that starts). No sport, talk show, news or daily soap: the guide has them. A day with nothing isn't there.
- **Somebody's news:** started (taken up this week, three episodes in at most), finished, watched; else what they're on. One I haven't got first.
- **Somebody who keeps it to themselves** isn't there, and nothing counts who's missing.
- **Nobody has anything I haven't:** "What else do they watch?", Ask them: their own Home asks, once.
- **Reads:** the home read's own, plus the week's listings (`/api/listings/week`: the same for everybody, kept an hour at the edge), after the page is up.
  `members[].began` is new on the home read, from the follows it reads already: no query.

## Checks

`scripts/dev-test/below-shots.js` on `hub-i-world.js` H5 (three of us), Q5 (nobody's added anything), O5 (one show), S5 (alone), T5 (twelve).
