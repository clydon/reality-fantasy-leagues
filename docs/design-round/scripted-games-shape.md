# Games for a show that's a story

Drawn 2026-12-26 (`src/new/dev/scripted-lab/`; the third look), nothing built. The story: https://claude.ai/artifact/GkD9Eq8s7tt42MhNKSLgxR. BACKLOG 1085 and 1086.

**The problem.** Everything a scripted show was offered was a competition's (a draft, an auction, "Who's still in?"). Nobody's voted off Harry Potter. The user: "Scripted show games are probably a lot of 'I think this'll
happen', very open ended"; it has to work on Scrubs and Stranger Things too, with no hindsight; there can be more than three; a game that asks about the book says so; nobody scores their own guess; somebody's own ChatGPT
has to be able to settle them, simply enough for grandma; and what it can't tell, "everyone answers yes no or not sure".

## The games: one table, small parts, ticked to suit the show

| Part | When | Who settles it |
|---|---|---|
| **Will we see it?** five yes or no's | before | the answers, below |
| **I think…** your own guess, any words; pays 1, 4 or 8 by how likely it is (3 flat with no AI to price it) | before | the answers, below; whoever guessed is never asked |
| **Every time** three things it always does, each pays when it happens | while | whoever sees it taps it |
| **The awards** hero, worst idea, best line; agreeing scores | after | nobody: the answers are theirs |
| **Season calls**, **Theories** the sooner, the more | all season | ChatGPT, a season at a time |

**Take a sip** is a game of its own, for any show or sport, with no points: below.

## Getting the answers

**The user's word, December 26, on the second look** (which split them into "the big ones" and "yours to spot"): "We dont want reveal that we can't get everything. This is just a regular thing to retrieve answers. Then for things that
are not reliable we can one by one ask gpt or community settle." So no screen says what ChatGPT can or can't find, and no question's marked as somebody's to settle.

1. **One page from the episode's end on**, "Did we see it?": every question with who said yes and who said no. One yellow button, **Get the answers**, and nothing else to choose (the user, later that day: "the user won't
   see this at all if gpt answers all the questions, right?").
2. **The regular sheet**, the one that gets any episode's results (`get-results.tsx`: Get Episode 6's answers, Open ChatGPT, tap its link). All of it goes in one ask, guesses too. With the season paid for there's no sheet: they arrive.
3. **They land where they are.** The side it came out on is lifted and ticked, a few words of why, the button's place becomes the scores. Nothing moves. With all of them in, that's the end of it: nobody sees 4 or 5.
4. **Something still open:** two ways at the page's top for everything that is, **Ask ChatGPT again** and **Ask the couch**. No buttons in the rows. **Tap into a question** to ask about that one alone, open or wrong.
5. **Ask the couch:** yes, no or not sure, whoever asks first. It reaches everybody else on Tonight as "Rose is asking", answered where it is with one tap. Nobody sees what anybody said till they've said.

The rules under it: only whoever's seen the episode is asked; most of those who were sure settles it, as soon as it can't change; alone, it's your word; a tie goes to everybody else who's seen it, on any couch, and with nobody else it
counts for nobody (the user's to pick: or whoever started the game decides); nobody's asked about their own guess; whoever hasn't said by a day later isn't waited for. A public answer counts only from an account that had marked that
episode seen and answered before it, five of them and two thirds agreeing; a couch's own word wins in its own game.

## Why one ask, then one at a time

Tried for real on ChatGPT's own website (`scripts/dev-test/story-ask-trial.js`, `story-one-trial.js`; Scrubs 3x06, Stranger Things 1x04, Harry Potter 1x02, whose true answers could be read):

- **All together, asked plainly:** 104 answers in 13 asks of eight, 20 to 30 seconds each: 69 right or near, one wrong, 33 "couldn't tell", most of them small things (what somebody eats, a word somebody says). One was an opinion.
- **Alone, for its transcript:** everything it couldn't tell on the two older shows, 8 of 8 right in 15 to 25 seconds, down to a word nobody says. On an episode a day old, with no transcript yet, one of two: there the couch is the better way.
- **All together, for the transcript:** worse, 4 wrong in the first 16. So the first ask stays plain, and only what's open is dug for.
- The words that matter in the first: "n = it didn't, and you can say what happened INSTEAD ... A thing no page mentions is u, not n". Before them, 5 in 96 were wrong. In the second: a transcript can't show what's only seen.
- **Never why, on a show with later episodes out:** one reply explained an answer with something from three episodes on. There the link brings yes or no and no words; a season that's on brings its few words of why (`&w=`).
- Twelve links of thirteen came whole; two left out the `EP_` our reader wants, so a claims answer drops it and is read either way. What's missing from a broken one is just still open.
- **What a question may be:** one thing somebody could point at; never an opinion ("something kind"), two things at once, or a certainty; three a recap would mention and two small ones, because the small ones are the fun of watching;
  eleven words; from what's been on screen, and the book only where the game wears the label.

## With only your own ChatGPT

- **It writes the five** (`story-write-trial.js`: four episodes, 25 seconds each, one whole link, nothing given away on shows it knows the end of). They land as a list with a swap each, and everybody on that show can use them.
- **It gets the answers**, and any one alone: open it, send, tap the link. The address is the answer, as an episode's results are today (`answer-codes.js` makeClaims; `/r`).
- With neither, a standing list that fits any story ("Does somebody lie to a friend?") and Ask the couch.

## Take a sip

"Perfect for all shows" (the user). Everybody's dealt one thing this show always does, and there's one for everybody; it happens, whoever sees it taps it, and the watch along says whose sip it is. Deal again; write your own;
people share cards past a handful. Cards come to ten sips each at the most, "anything in the glass", and the end counts what the show did, never what anybody drank. Nobody wins and nothing's looked up, so it needs no engine: the
cards are a list a kind of show, plus its own habits where an AI's written them.

## What building it takes

The engine gets one new kind of question, "did this happen?", settled by the answers, by the couch, or by hand; and a person's own words as one. Locking before you watch, spoilers, your own pace, points, one table and the way
an answer comes home are there. Order: Will we see it?, with getting the answers and both ways of doing one at a time; Take a sip; then the rest one by one. Nothing before the user's yes.
