# Lane 1's cards, type roles: Perception-First Design (evaluate), 2026-12-20

What's noticed first, and whether the type tells a page, a section, a card, a row and a control apart. Real renders at 390 by 844:
wip5 before-alex page-W1 (the one the user saw), final-alex page-W1, end-alex page-W1-whole; wip/mid-alex board; wip4 the reveal.
Scored on the type system only (not the page's layout or content); no framework profile applies (Tailwind v4 utilities over custom
tokens: evaluated against general perception principles).

**Context.** Audience: a couch of friends, grandma to data lover, glancing between scenes. Intent: know where the game is and what to
do, at a glance; feel one product. The game page is the product's most-visited screen, so its fluency is a trust signal for everything.

## What's seen first (before-alex page-W1, predicted scan)
1. **LINEUP LEAGUE** (italic black caps 36 over the art): right; identity anchors the page.
2. **STARTS EPISODE 6** (italic black caps 19): second, ahead of the faces. It shares the title's voice, so it reads as the title's
   subtitle (or another tab), not as the card's content.
3. The faces (You ringed), then the tab strip (MY TEAM lifted), then "Ep 6 · your lineup".

One view holds 15 type settings in six voices: condensed italic caps (title, card head, tabs), condensed upright caps (kicker), normal
bold (panel title, rows, buttons), normal regular (kind line, second lines), normal small caps (STARTING, BENCH), normal italic caps
(SWAP). Two of the six are doing one job (a card's title).

## Layers (type only)

**Foundation, 55.** One family (Archivo) used well; the load is in the settings. Six voices in a phone view exceed what a glance groups
without effort (Cowan 2010: 3 to 5 chunks; Sweller 1988: the extra voices are extraneous load, they carry no meaning the reader needs).
- [Major] Two settings for a card's title, three for the end card's slides, five for a label (11 to 12.5 px, 0.05 to 0.1em).

**L1 first view, 62.** The title wins, correctly. The card head takes second place by voice, not by job, and pulls the eye off the faces,
which are the card's news (who's in).
- [Major] "STARTS EPISODE 6" competes with the title as a second display line. Fix: the card's title in the body voice, so the faces
  lead the card.

**L2 fluency, 45.** Enclosure says the Before card and the lineup panel are the same kind of thing (same panel, ring, corners); type
says they're not. When the two cues disagree, similarity wins and the card groups with the title and tabs (Wertheimer 1923). The reader
can't name it, only feel it (Alter & Oppenheimer 2009): the user's "incohesive", almost word for word.
- [Major] Same container, different title voice (Before and Finale cards against MineHead panels).
- [Major] The end track's three slides, three heads: swiping reads as three different components.
- [Minor] Near-miss labels and rows (11 vs 12 vs 12.5 px; 15 vs 15.5 vs 16 px rows): small differences read as errors, not
  intent (Bujack et al. 2022, by analogy from colour, practitioner observation for type; Dyson & Haselgrove 2001 via rule L2 font
  consistency: inconsistency slows reading even when unnamed).
- [Minor] Two reveal kickers (normal 11 px on a game's slide, condensed 15 px on Your season) a swipe apart.

**L3 convention, 65.** Every panel on the page predicts its title's look; the first one breaks the prediction (Clark 2013).
- [Minor] Tonight's game names in caps, the Games sheet's in sentence case: the same game looks like two things a tap apart.

**L4 controls, 60.** Italic black caps is the tabs' voice. A non-control in that voice just above them lowers the tabs' contrast as
the control (Green & Swets 1966) and makes the card head look tappable.
- [Minor] Reserve italic black caps for the page title, section heads on the ground and the tabs.

Overall (Foundation × 1.5 + the rest, ÷ 5.5): **57**. No caps applied.

## What holds
- The end card's "JORDAN WON" (upright caps 30) reads as a statement, not as a second title: its upright slant separates it from the
  italic title. Keep it upright; italic would fuse it with the title.
- The reveal's headline over a muted line (40 px, then 17 px) is the right lead for a full screen with no title over it.
- Numbers already read as one voice (`type-num`, the place chip): the italic figures scan as a column.

## Top 3 fixes
1. **Every card's title in one body-voice setting** (17 px bold, sentence case): the Before and Finale cards, the end track's slides 2
   and 3, Tonight's game card. L2 (similarity restored), L1 (the faces lead the card), L4 (the tabs own their voice). Expected: L2 +15,
   L1 +8, L4 +6.
2. **One label, one kicker:** all small caps inside cards one setting; the reveal's kickers the title card's. L2 +6, Foundation +5.
3. **Display caps, at most three things a view:** the page title, one headline (a card's lead statement, upright), the tab strip.
   Foundation +8.

A rule PFD adds: **the faces, the podium or the number lead a card; its title names it.** A card's title should never be the loudest
thing in its own card unless it is the card's headline.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
