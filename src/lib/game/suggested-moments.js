// Moments to suggest, by the kind of show or sport (docs/PLAN-create-a-game.md decision 28, E5; BACKLOG 432): what its results never
// record. Start a game's "Your own moments" offers them as ideas (own-moments.tsx), and the desk's Setup rates a show's with our
// feasibility ask, keeping the ones research answers reliably as the season's suggested moments (suggested-moments.ts). One list,
// so the sheet and the desk never drift. CommonJS, like the engine.

/** Suggestions in each world's own oddities, by its flavor (a sport's league, or a show's kind: competition, series, story, talk). */
function suggestionsFor(flavor) {
  const f = String(flavor || '').toLowerCase();
  if (/mlb|baseball/.test(f)) return ['An ABS challenge overturns a call', 'A fan runs onto the field', 'A barehanded foul-ball catch in the stands', 'A position player pitches'];
  if (/nfl|football/.test(f)) return ['A fan runs onto the field', 'A trick play goes for a touchdown', 'A coach wins a challenge', 'A kicker makes a tackle'];
  if (/nba|wnba|basketball/.test(f)) return ['A fan runs onto the court', 'A half-court shot at the buzzer', 'A coach is thrown out', 'A player loses a shoe'];
  if (/nhl|hockey/.test(f)) return ['Hats on the ice', 'A goalie scores', 'A fight', 'A puck over the glass'];
  if (/soccer|mls|epl|football club/.test(f)) return ['A fan on the pitch', 'A goal from their own half', 'A goalkeeper scores', 'A manager sent off'];
  if (/sport/.test(f)) return ['A fan runs onto the field', 'A replay overturns a call', 'A coach is thrown out', 'A record falls'];
  if (/series|story|talk/.test(f)) return ['A big fight', 'Someone cries', 'A surprise return', 'A cliffhanger ending'];
  return ['Someone cries', 'A blindside', 'A secret alliance is named', 'Someone quits'];
}

module.exports = { suggestionsFor };
