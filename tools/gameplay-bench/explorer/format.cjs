// A world context's show format: a built-in one by its id, or the season's own rulebook as the server keeps it on a game
// (settings.rulebook { data, reader }: db/rulebooks.js syncLeagueRulebook), which wins, as it does in the engine (state-logic.js formatOf).
'use strict';
const F = require('../../../src/lib/game/formats');
const known = new WeakMap();
function formatOf(context) {
  const rb = context && context.rulebook;
  if (!rb || !rb.data) return F.formatFor(context.format.id);
  if (!known.has(rb.data)) known.set(rb.data, F.formatForRulebook(rb.data, rb.reader));
  return known.get(rb.data);
}
module.exports = { formatOf };
