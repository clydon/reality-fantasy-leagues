# Piece 3 brief: finding a game to join (2026-12-19)

The general redesign's third piece ([redesign-map.md](redesign-map.md), "The order of the pieces"), in Prime Time (DESIGN.md). The
user, 2026-12-18: "Someone who doesn't follow sports should be able to intuitively navigate to find games to join, make predictions,
etc." "Click/tap routes should be short. The UIUX should be airy and never wordy, too much words means the UI is not intuitive."
"Remember the persona: 'grandma who can't open a pdf' should be able to easy navigate." Then: "I like Prime Time best, especially when
we incorporate colors, show art, team logos, wherever we can. Keep going."

## The test
A non-fan in no sports game (casey: on the couch, plays Survivor, follows no team, sports scores held) finds a game and makes a first
prediction **from Home in a few taps, with no sentence of help**.

## What it covers (the map's scope)
1. **A first prediction from Home for someone in no game.** Today (walk b, casey): nothing on Home's first view leads to a sports game;
   the feed's "Riley is watching Eagles at Jets" opens the live matchup (nothing to pick, it's on); + (Start a game) offers her shows
   and "Leagues · NFL 2026 · 1 game already" (to start one, never to join one); Add a show or team → type Giants → the team: 2 taps and
   typing, then a row and a side.
2. **Start a game's join-before-start.** The + sheet (src/new/couch/start-game.tsx PickShowSheet: On now & soon, Every team, Your
   teams, Your shows, Leagues) only starts games. The couch's games open to join (useCouchGames: JoinGame rows: mode, players, faces,
   sport, kickoff, event, you.playing) are nowhere in it.
3. **The team page's offers in plain words.** src/new/screens/team-page.tsx `data-team-play`: "Play the Giants · Next game · vs
   Cowboys · Tue 11:34 AM · A draft, pick'em, squares or your own" and "Every Giants game left · 2 · Pick'em each game, or a draft each
   week": jargon, and only starting, never the couch's games already on that game (a Call it Sam and Jordan picked; Alex's Pick'em).
   The page also has two Follow buttons (the league's in the top bar, "Follow the Giants") and a team plate with no logo.
4. **The couch's open games on a matchup.** The matchup's "On this game" (src/new/sports/matchup/games.tsx): a game you're not in
   says "N in" with faces and Join (the Call it's carries your pick: "Join with the Giants"; others open the join sheet's words).
   The hero's first tap already joins the couch's Call it for someone in none ("Tap who wins · joins the couch's Call it · +1 if
   right").
5. **ESPN's autofill made visible.** The slate's "Fill the rest with favorites" (src/new/sports/slate.tsx `fill`): one quiet line;
   what it picks shows only after, as a toast ("Picked the favorite in 4 games · 2 toss-ups left to you").

## Situations (the full round covers each)
- in no game, and in some (alex: in everything; riley: some);
- a sport the couch follows (NFL: the couch's games), and one it doesn't (NBA: no couch game; a team found by search);
- game day (games on now and later today) and an off day (nothing today: the next games);
- a show-only couch member, who should see **no sports push** (Home's feed, notifications, Up next untouched).

## Rules that bind
- **The couch shielded from sports** (memory couch-shielded-from-sports): a sports surface or event never adds a row to the couch's
  feed or hub by default; presence ("Riley is watching ...") is the exception. Only the people who'd care see sports pushed. Shows
  keep their prominence and the app's focus. A sheet someone opens to find a game is pull, not push.
- **Organize by the game** (memory organize-by-the-game): a list of sports games groups by the matchup, kind second; a join offer sits
  on the matchup it's about.
- **One sheet, one move**; **human guards** (one tap shows at once, a mis-tap without a question has Undo; double taps do one thing);
  **grandma-clear** (a tick means one thing, no explaining: if it needs a sentence, redesign it).
- **Sports create like shows** (the same gallery and words where they can be); **join before start** (the map).
- **Prime Time** (DESIGN.md): team colour fields and the couch's team pictures as logos, show art behind a show, lit means yours, one
  yellow (the action), never a white block; real pictures in every frame (memory screenshots-real-pictures).
- **Home's structure is piece 4's** (shows keep the hero; a sports to-do never takes it; the strip's scope). This piece may add the
  door Home already has (+) and what it opens; it doesn't rebuild Home.

## Before frames
`.ui-atlas/stories/piece3/before/b-casey/` (walk b as casey, today's Prime Time on the real-pictures world): 01-home, 04-start,
06-presence, 09/10 Add a show or team, 11-add-team (the team page). `walk-b-casey.json` has each step's first-view words and taps.
