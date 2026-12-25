# Somebody's out, and a game's settings: the check

2026-12-25, branch `levers`. One cold read, one batch of fixes, as the brief had it. Everything here was a lab on made-up people (`src/new/dev/levers-lab/`, in this branch's history at `55bd2e334`).

**The user, Dec 25:** yes to the pick, no to the settings page ("The sentences does not mesh well with the app … I don't want to see that ever again"). **For good, on any screen: no control inside a sentence, no line with a blank to
fill in.** What's said below of the settings page and of "If Rose wants Kilby too, you get Linnea" is the record of a version that isn't being built.

## The cold read

Two readers who'd been told nothing, given the pictures and a task. They're AI, playing two people, so they find what's unclear and prove nothing about what anybody likes. They read the build **before** the fixes below; nobody new
has read it since.

| | **Somebody's grandmother**, 76, never played | **Fifteen years of fantasy**, runs it for friends |
|---|---|---|
| Say it back | "You press another face to have instead of them before the next episode, and if you forget, it puts one in for you." | "You lose 2 points and pick a replacement from whoever nobody's got, the lowest scorer gets first dibs if two of us want the same one, and if you forget, the app gives you the best scorer left." |
| The settings, three ways | B (pictures), A (sentences), C (list). "For reading out, the one with no boxes beats the lot" | A, C, B |
| Worst screen | Rose goes first: 4 out of 10 | Every setting: 6 to 7 |
| Taps | the pick, 1 | who goes first: 2, no wrong turn · swaps: 2, none · what's been changed: 1 · how somebody got somebody, and undoing it: 4, none · picking for a friend: 3, one wrong turn |

**What both tripped on:** no page said how you win; neither knew whether a new person's old points count.

## The one batch of fixes

| They said | Now |
|---|---|
| The boxes in the sentences look like buttons that do it; "pick someone new" reads as an order | Statements ("When somebody's out, you pick someone new"); the raised piece lost its outline; a page with nothing to change has no lines and no boxes |
| B is easier: you see it | Every sentence in A has its picture |
| How do you win? | A sentence of its own, and what the two best-known things are worth |
| Do their old points count? | "Kilby scores for you from Episode 8", and "A new person's points: from the next episode" |
| Rose goes first: am I allowed to pick? What happens to me? | "Pick anyway", then "If Rose wants Kilby too, you get Linnea", which you can change |
| Two runs of faces: which do I press? | "Your team" and "Pick one" over them |
| "Not the usual" sounds like something's wrong | "2 changed", and "usually …" under each |
| "Who came in" isn't a thing you'd look for | Replacements |
| Undo: what will it do? | It asks, and says: "Ori comes off Dev's team, and Dev picks again. Nobody's points change." |
| Every setting leaves out what the app decides | Those are rows too: forgetting, ties, five of you, trades, when a new person's points start |
| Compare is only numbers | Whoever's out is the first row, what earned the points, and Pick on each |

## What was run

- **The frames** (`levers-lab-shots.js`): 60 at 412 by 760, 50 at 320 by 640, all pass (nothing wider than the screen, no words over words, nothing cut, no small targets, no picture missing, one yellow at most, none of the words a show does without).
  With the phone's text at 130%, 9 frames, 2 with something to look at: the two-line headline wraps to three, and words pass behind the fixed foot while scrolling. At 200%, 4 frames: the page's own title is cut ("Manage this game", as it
  is in the app now).
- **Tapped through** (`levers-try-walk.js`): 14 checks, all pass. A pick from the results to the team and back, a rule changed in its sentence and found changed under Every setting, a friend helped, one undone.
- **Settling as you go** (`settle-as-you-go.js`, on the real engine): 2,000 made-up weeks; everybody has the same people as when the claims run together, 2,000 of 2,000. Of 4,539 picks, 64% were theirs the moment they made them.
- **Types**: clean on everything here (the one error in the folder is another lab's page, `league-games-lab`, already on `release-520`). **Lint**: clean. **Impeccable's detector**, once: nothing.
- **The story** (`story-levers.js`, `story-levers-look.js`): at 412 and 1280 wide, nothing too wide, no picture missing.
- Not run: the unit tests (nothing they cover was touched), the golden, blind and rehearsal checks.

## Found on the way

The weeks of a game with **shared** teams at your own pace run on the season as it stands (`syncWaivers` steps every week that's due; only one-of-a-kind teams wait, `draftsTogether`). In a game made on a season that's already aired
that's all of them, as the page is first read: in the user's own running league, nine weeks in the 37 minutes after it was made. The computer players chose, and the person was never asked. It'll be so for every such game
started from the library until slice 2 (`replacements-shape.md` §12). Read in the code and seen in the copy, not tried on a library season.

## Not done

- Nothing reads a server, so there's no slow filmstrip and no check with no signal. The spec says what each does.
- The game's own page is a stand-in: enough to show the gap and the way in.
- Home and the Games tab weren't redrawn. Their buttons already say "Replace …" (release 5.19) and only need to open this.
- No second cold read, and no real person has seen it.
