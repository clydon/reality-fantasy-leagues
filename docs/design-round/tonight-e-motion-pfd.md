# Tonight, mock E: motion that tells the two episodes apart

## The problem
On Tonight, someone needs to know at a glance which episode the top part is about and which the darker part is about. E's marks already say it, but only when read: the link between a mark on the timeline and the same mark on a chapter is something you work out, not something you see. And the page is still, so it feels flat to people who pick motion when the choice is close.

## Requirements, bottom up

**R1 (cognitive load): at rest, at most one thing moves, and only while it means something live.** Motion starting in your side vision grabs attention whether you want it to or not, and a loop keeps costing attention even when you aren't looking at it. Today's mock has one loop, the red ring's pulse, right beside the main button. That's the only loop allowed, and only while the episode is on. Every other motion happens once, when something changes (the page arrives, you scroll across a chapter's edge, you tap), and finishes in about 700 ms.
**Citations:** Abrams & Christ (2003) for a motion's start grabbing attention; Cowan (2001) for the limit on what we hold at once.

**R2 (first impression): the first view's motion states the page's structure in one beat.** The first glance decides how the page feels. Moving the timeline's mark and the card's mark together ties them, because things that move together are seen as one. So the outlined mark comes down from the timeline into the card. The sequence lasts under 650 ms and ends on exactly the still design.
**Citations:** Lindgaard et al. (2006) for 50 ms first judgements; Wertheimer (1923) for things that move together being seen as one.

**R3 (fluency): each kind of mark has one motion, the same wherever it appears.** A motion that means one thing everywhere becomes a word you stop reading; one mark moving two ways looks like a mistake.
- Outlined (up next) arrives: it rises and grows into place.
- Red (on now) breathes: a ring grows outward and fades.
- Filled (you last watched) settles: it drops a little and lands.
- The season run fills: the bar grows from left to right, as the timeline's run does.

All of them use DESIGN.md's ease-out, `cubic-bezier(.16,1,.3,1)`.
**Citations:** Reber & Schwarz (1999) for easy-to-process looking true; Alter & Oppenheimer (2009) for the same effect on liking and trust.

**R4 (perception bias): the direction of motion says which way in time.** People place the future ahead and up, and the past behind and down, without being told. What's up next comes forward and up; what you last watched settles back and down as you enter its chapter. Never the reverse.
**Citations:** Boroditsky (2000) for time read as space; Clark (2013) for the brain predicting what comes next and noticing when it doesn't.

**R5 (decision): motion leads to the episode's own button and never moves the button.** The beat on arrival ends on Start watching or Catch up. The yellow never animates. Nothing in the darker chapter moves like a call to action (no pulsing Discuss or GIF).
**Citations:** Thaler & Sunstein (2008) for how the way choices are laid out steers them.

## What satisfies all five

**The page arriving (once, about 650 ms):**
- The timeline's solid run draws from 1 to your episode.
- The filled chip settles onto your episode.
- The outlined chip rises onto the next one.
- ~~A copy of the outlined chip travels from the timeline down into the card and becomes the card's mark.~~ Taken out on the user's word, 2026-11-29: the card's mark is simply there.
- The card's kicker and title come in under it.
- When you're behind, the episode dots (4 5 6) come in one after another, 60 ms apart.
- The button is already there, still.

**On air (the one loop):** the red ring breathes around the card's mark and the timeline's chip together, about every 2.4 s, drawn as a separate ring that grows and fades (never a shadow).

**Crossing into the darker chapter (once per crossing):**
- The heading's filled square settles (drops 6 px and lands, 260 ms) as it pins.
- The chapter's first plates rise 10 px and fade in, 50 ms apart.
- Scrolling back up out of it plays nothing.

**The season (once, when Stats comes into view):** its run bar fills from left to right, 500 ms.

**Tapping a mark on the timeline:**
- The page scrolls to that chapter.
- That chapter's mark sends out one ring (grows and fades, 600 ms) to say "here".

**Always still:**
- The yellow button and every other button.
- Before you watch's rows.
- Photos, names and numbers.
- The tab bar.
- The darker chapter's contents once they're in.

**With motion turned off:** the still design, the same as today's frames.

## Gap
None of the four earlier ways (A to D) linked the timeline to the page by motion; the travelling mark is new. The tap-a-mark way around comes from the structure check and only works if the marks become controls.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
