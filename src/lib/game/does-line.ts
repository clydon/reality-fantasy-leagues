// What a game has you do, for somebody who's never seen it (an invite's games): "Draft 5, start 3 each episode. Most points wins". The words are
// its spec's own, Start a game's beats (start-gallery/explain.js), so a game of any kind has its line and none is typed by hand. Pure.
import type { Glance } from "./start-gallery/explain";
import Explain from "./start-gallery/explain.js";

const WIN: Record<string, string> = { "Win weeks": "Win your week", "Win weeks, playoffs": "Win your week, then the playoffs", "Win together": "You all win or lose together", "Lowest is out": "The lowest is out each time" };

/** "Three calls" is Start a game's word: to somebody new they're questions. */
const plain = (w: string) => (w === "Your calls" ? "Your own guesses" : w.replace(/^([A-Z][a-z]*|[0-9]+) calls?$/, (_, n) => `${n} question${n === "One" ? "" : "s"}`));

/** `each`: what comes round ("episode"); null for a game that's one night, or a sport's. */
export function doesLine(spec: unknown, each: string | null = "episode"): string | null {
  let beats: Glance["beats"];
  try {
    beats = (Explain as unknown as { beatsOf(s: unknown): Glance["beats"] }).beatsOf(spec);
  } catch {
    return null;
  }
  const said = (when: string) => beats.filter((b) => b.when === when).map((b) => plain(b.words));
  const [start, every, [win]] = [said("start"), said("each"), said("win")];
  const does = [...start, ...every].map((w, i) => (i ? w[0].toLowerCase() + w.slice(1) : w)).join(", ");
  if (!does) return null;
  const end = !win ? null : (WIN[win] ?? `${win} wins`);
  return `${does}${every.length && each ? ` each ${each}` : ""}${end ? `. ${end}` : ""}`;
}
