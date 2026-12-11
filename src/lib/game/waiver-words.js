// The line a waiver window is described by, with no names: the commissioner's sheet previews it
// ("Players get"), the open window's plate shows it, and the "Waiver window open" push
// (waiver-pushes.js) sends it, so all three say the same words. Plain CommonJS so the server's push
// code can require it beside state-logic.js; the rest of waivers' words are in
// src/components/waivers/waivers-words.ts. Types in waiver-words.d.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("./state-logic.js");

/** "1 add/drop" / "Up to 2 add/drops" / "Add/drop any": what a window allows, with no names ("" for none). */
function swapPhrase(n, roster) {
  return n <= 0 ? "" : n >= roster ? "Add/drop any" : n === 1 ? "1 add/drop" : `Up to ${n} add/drops`;
}

/** "Replace who's out · Up to 2 add/drops": what a waiver window allows, with no names. Under "Only when
 *  short", unless the window replaces everyone, only a team that's short replaces: "Replace who's out when your team is short" (Start a game's words, settings Rounds 3a and 4). */
function windowLine(state, period) {
  const W = StateLogic.WaiverLogic;
  const R = StateLogic.rosterSize(state);
  const replaces = W.windowReplaces(state, period);
  const capped = W.replaceRule(state) === "whenShort" && period.replace !== true;
  const replace = !replaces ? "" : capped ? "Replace who's out when your team is short" : "Replace who's out";
  return [replace, swapPhrase(period.swaps || 0, R)].filter(Boolean).join(" · ");
}

module.exports = { swapPhrase, windowLine };
