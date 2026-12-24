import { dueTitle } from "../game/due-words.js";
import { moveWords } from "./game-glance";

// What a due move in a sport's game is called, as the thing you do (docs/design-round/games-due-spec.md, "One answer, one wording"): the words its row,
// the strip and the button say. A question asked is what you do about it ("Who wins? (+1)" is "Pick who wins"), a turn in a draft is the pick. Pure.
export function dueVerb(text: string): string {
  const w = moveWords(text);
  // (moveWords keeps a count it doesn't know after a dot: that's the quiet line's.)
  const v = w.includes(" · ") ? dueTitle(text) : w;
  if (/^who wins\??$/i.test(v)) return "Pick who wins";
  if (/turn to draft$/i.test(v)) return "Make your draft pick";
  return v;
}
