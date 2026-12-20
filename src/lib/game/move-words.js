// A pick's move in the words of what the game asks (lane 4, l4-shape.md A1): one rule every view reads, the server's moves
// (action-items.js: the Games sheet, Tonight's card and strip, Home's plate, the bell and the push) and a game's own glance
// (glance.ts nowOf) alike. Plain CommonJS so the reminder job can require it under bare node, as action-items.js is.

/**
 * What a game asks of you for an episode's pick, from its spec's shape: several fresh picks ("Pick 2"), a pool's pick with a second
 * beside it ("Pick 2 who stay": both must stay; "Pick who stays and a second" cut on the Games row at 390), a pool's one ("Pick who
 * stays"), or a pick scored some other way ("Make your pick").
 * `each` the spec's get.each; `second` whether the pool has a second pick (get.second); `stays` whether a pick scores by staying in
 * (a pool: get.by "pick" not scored by moments).
 */
function pickAsk({ each = 1, second = false, stays = false } = {}) {
  if (each > 1) return `Pick ${each}`;
  if (second) return "Pick 2 who stay";
  return stays ? "Pick who stays" : "Make your pick";
}

/** A pick that's set, in names: "Your pick: Danny", "Your picks: Danny and Ori", "Your picks: Danny, Ori and Eric". */
function pickSet(names) {
  const xs = (names || []).filter(Boolean);
  if (!xs.length) return "";
  if (xs.length === 1) return `Your pick: ${xs[0]}`;
  return `Your picks: ${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** A league's pick ask, from its state's game spec (StateLogic.gameOf's shape). */
function pickAskOf(game) {
  const get = (game && game.get) || {};
  return pickAsk({ each: get.each || 1, second: !!get.second, stays: get.by === "pick" && !(game.score && game.score.by === "moments") });
}

module.exports = { pickAsk, pickSet, pickAskOf };
