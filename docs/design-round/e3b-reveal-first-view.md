# Round e3b, the reveal: first-view requirements (Perception-First Design, Mode 2)

**The problem.** A casual player behind at their own pace opens a game to do the next thing. The next thing depends on a fact only
they hold (have they started Ep 6?), and the screen's strongest signal today points at the action that is right only if the answer
is yes.

**Foundation (attention is captured before it is directed).** The yellow is the only saturated mark on the page; it is seen and
tapped before any text is read. Today it is the reveal. *Violation:* the most salient target is the irreversible one.
**R1. The most salient control is the reversible, still-timely one: the move. The reveal is present but quieter.**
Citations: Itti & Koch (2001) for salience driving first fixation; Norman (2013) for making the irreversible action the harder one.

**L1 (pre-attentive grouping).** The move and the reveal must read as two steps of one task, in order, not two separate offers.
*Violation:* today the reveal sits in its own bordered card above a separate panel of bets.
**R2. The move and the reveal sit in one group, move above reveal, nothing between them.**
Citations: Wertheimer (1923) for proximity and common region; Palmer (1992) for common region overriding proximity.

**L2 (working memory, load).** The player holds one question: "what do I do now?". Extra numbers (bonus bets, bank, odds) compete
for the same few slots before the choice is made.
**R3. The first view carries one decision: the move's label names the episode and the move; one quiet line says when it closes.
No bank, odds or counts in the card.**
Citations: Cowan (2001) for a working-memory span of about four chunks; Sweller (1988) for extraneous load.

**L3 (meaning, honest framing).** The fact only the player knows must be asked as a fact, not as a warning to override. "Reveal
anyway" frames revealing as a mistake; for the Forgetter it isn't one.
**R4. The ask is a factual question with two right answers, each answer the action it leads to (`Not yet · Place my bets`,
`Yes · Reveal Ep 6`); the cost of the second said once, plainly, without alarm.**
Citations: Tversky & Kahneman (1981) for framing effects; Nielsen (1994) for matching the user's own language.

**L4 (decision, habit).** Repeat visitors build a habit on the strongest target. If the move is primary every time it's undone and
the reveal is primary once it's done, the habit becomes "move, then reveal" with no thought.
**R5. The card's primary follows the state: the move while it is undone, the reveal once it is in (with `Your bets are in ·
Change`). The same rule on the game page and Tonight.**
Citations: Wood & Neal (2007) for context-cued habits; Fogg (2009) for prompts at the moment of ability.

## The eye's order (first view, 390)

`Ep 6 and 7 are out` → **Place your bets for Ep 6** (yellow) → `Open until you start watching` → `I've watched Ep 6 · Reveal`
(plain). Nothing else in the card.

## The spec tested

- **Move primary, reveal secondary (situation A):** R1, R2, R3, R5 met.
- **Move in, reveal primary with `Your bets are in · Change` (C):** R5 met; R3 met (one quiet line).
- **The ask (`Have you started Ep 6?`):** R4 met. One condition from R3: the betting pool's cost line is one sentence, no figures
  beyond the bonus bets lost.
- **Must not be there:** a second yellow for the same move. The move's button opens the sheet that sits right below it on the
  game page, so the card's button scrolls to and opens it rather than adding a second place to make the move.

**The gap.** None of the three screens today meets R1 or R5 for a game of questions, because `movedIn` can't see its move.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
