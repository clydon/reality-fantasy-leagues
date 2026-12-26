# Games for a show that's a story

Drawn 2026-12-26 (`src/new/dev/scripted-lab/`), nothing built. The story: https://claude.ai/artifact/GkD9Eq8s7tt42MhNKSLgxR. BACKLOG 1085 and 1086.

**The problem.** Everything a scripted show was offered was a competition's (a draft, an auction, "Who's still in?"). Nobody's voted off Harry Potter. The user: "Scripted show games are probably a lot of 'I think this'll
happen', very open ended"; it has to work on Scrubs and Stranger Things too, with no hindsight; there can be more than three; a game that asks about the book says so; nobody scores their own guess; somebody's own ChatGPT
has to be able to settle them, simply enough for grandma; and what it can't tell, "everyone answers yes no or not sure".

## The games: one table, small parts, ticked to suit the show

| Part | When | Who settles it |
|---|---|---|
| **Will we see it?** five yes or no's, two of them **yours to spot** | before | ChatGPT the big three, whoever watched the small two |
| **I think…** your own guess, any words; pays 1, 4 or 8 by how likely it is (3 flat with no AI to price it) | before | ChatGPT; what it can't tell, everybody but whoever guessed |
| **Every time** three things it always does, each pays when it happens | while | whoever sees it taps it |
| **The awards** hero, worst idea, best line; agreeing scores | after | nobody: the answers are theirs |
| **Season calls**, **Theories** the sooner, the more | all season | ChatGPT, a season at a time |

**Take a sip** is a game of its own, for any show or sport, with no points: below.

## Who settles what, and why

Tried for real first (`scripts/dev-test/story-ask-trial.js`, three episodes whose true answers could be read: Scrubs 3x06, Stranger Things 1x04, Harry Potter 1x02). On ChatGPT's own website, 104 answers in 13 asks of eight:

| | Right | Couldn't tell | Wrong |
|---|---|---|---|
| Big things (57) | 45 | 12 | 0 |
| Somebody's own guess (26) | 22, three of them only near | 3 | 1 |
| Small things (19) | 2 | 17 | 0 |
| Opinions (2) | | 1 | 1, made up |

Twenty to thirty seconds each. Twelve links of thirteen came whole; two left out the `EP_` our reader wants, so a claims answer drops it and is read either way. So:

- **Small things are the couch's from the start**, never sent to ChatGPT, and settled **the moment the episode ends**, while they remember. Big things and guesses are ChatGPT's.
- **What a question may be** (the writer's rules, and ChatGPT kept to them): one thing somebody could point at; never an opinion ("something kind"), two things at once, or a certainty; three a recap would mention, two small
  ones; eleven words; from what's been on screen, and the book only where the game wears the label.
- **The rule that stopped it guessing:** "n = it didn't, and you can say what happened INSTEAD; or it's so big that every full recap would have it, and you read two that don't. A thing no page mentions is u, not n." Before it,
  5 in 96 were wrong, most of them a no because nobody had written it up.
- **Never why, on a show with later episodes out.** One reply explained an answer with something from three episodes on. There the link brings yes or no and no words; a season that's on brings a few words of why (`&w=`), which
  every reply managed.
- **A link that breaks**: what arrived counts, and the rest is asked of the couch. No second go for grandma.

## The settle screen

The card they answered on, in the past tense: **Yes, No, Not sure**. One question at a time.

1. **Only whoever's seen the episode is asked.** Nobody's spoiled; nobody who's behind holds it up.
2. **What the others said shows once you've said.** Then the faces are on the side they took.
3. **Most of those who were sure settles it, as soon as it can't change.** Alone, it's your word. Whoever's seen it and hasn't said by a day later is left out of the count.
4. **A tie goes to everybody else who's seen it**, on any couch: the questions are one set a show and episode. With nobody else, or nobody sure, it counts for nobody. (The user's to pick; the other way is that whoever started
   the game decides.)
5. **Nobody has a say in their own guess.** It says so on the card.
6. **The more people watch, the less anybody's asked:** once enough have settled one, it's settled for the next couch before they get there. A couch can still say otherwise for its own game.
7. **ChatGPT's wrong?** Tap it, say what you saw, and it goes round the same way. One way to change an answer, not two.
8. Everything on it can be settled by hand with no AI at all.

Where it's met: as the episode ends (the watch along's end, or "I've seen it"), then one yellow bar on the answers and on the game's card. Nothing's sent; it's as easy to skip as anything else that's optional.

**For a stranger who'd spoil it:** a public answer counts only from an account that's marked that episode seen and answered the question before it; a tie-break needs five people and two thirds of them; a couch's own word wins in its own game.

## With only your own ChatGPT

- **It writes the five** (`story-write-trial.js`: four episodes, 25 seconds each, one whole link, nothing given away on shows it knows the end of). They land as a list with a swap each, and everybody on that show can use them.
- **It settles the big ones**: open it, send, tap the link. The address is the answer, as an episode's results are today (`answer-codes.js` makeClaims; `/r`).
- With neither, a standing list that fits any story ("Does somebody lie to a friend?") and the settle screen.

## Take a sip

"Perfect for all shows" (the user). Everybody's dealt one thing this show always does, and there's one for everybody; it happens, whoever sees it taps it, and the watch along says whose sip it is. Deal again; write your own;
people share cards past a handful. Cards come to ten sips each at the most, "anything in the glass", and the end counts what the show did, never what anybody drank. Nobody wins and nothing's looked up, so it needs no engine: the
cards are a list a kind of show, plus its own habits where an AI's written them.

## What building it takes

The engine gets one new kind of question, "did this happen?", settled by ChatGPT, by whoever watched, or by hand; and a person's own words as one. Locking before you watch, spoilers, your own pace, points, one table and the way
an answer comes home are there. Order: Will we see it?, settling and ChatGPT's part; Take a sip; then the rest one at a time. Nothing before the user's yes.
