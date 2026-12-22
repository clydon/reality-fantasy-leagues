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

/** Why the top scorer's twist is theirs, from its rule (game-spec twistOf) and the episode that decided it: "You scored most in Ep 8",
 *  "You scored least in Ep 8", "You lead after Ep 8", "You're last after Ep 8"; someone else's by `name` ("Riley leads after Ep 8"). `tied`: level
 *  with someone on the episode, the standings chose them: "scored most" beside "+5.5 points · same as everyone" read as false. */
function twistWhy(cfg, n, name, tied) {
  const bottom = !!cfg && cfg.who === "bottom";
  if (tied) return `${name || "You"} tied for ${bottom ? "least" : "most"} in Ep ${n}, ${bottom ? "behind" : "ahead"} overall`;
  if (cfg && cfg.by === "total") return `${name ? `${name} ${bottom ? "is last" : "leads"}` : bottom ? "You're last" : "You lead"} after Ep ${n}`;
  return `${name || "You"} scored ${bottom ? "least" : "most"} in Ep ${n}`;
}

module.exports = { pickAsk, pickSet, pickAskOf, twistWhy };
