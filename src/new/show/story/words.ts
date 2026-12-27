import type { StoryPage, StoryPageItem, StoryPerson } from "../../data";

// What "Did we see it?" says under a question, and who's next (docs/PLAN-story-games.md). Pure; tests/story-words.test.js. Never what ChatGPT can or can't find: one it couldn't say is "Still open".

/** "Rose", "Rose and Mo", "Rose, Mo and Lee", "Rose, Mo and 4 more". */
export function namesOf(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
/** The same of seats, yours first and as "you": "You and Mo". */
export const listOf = (people: Pick<StoryPerson, "name" | "you">[]): string => namesOf([...people].sort((a, b) => Number(b.you) - Number(a.you)).map((p, i) => (p.you ? (i ? "you" : "You") : p.name)));

const SAID = { yes: "You said yes", no: "You said no", unsure: "You weren’t sure" } as const;
/** Who hasn't said yet, of those who've seen it: "Rose or Mo next". */
const nextOf = (names: string[]) => (names.length > 2 ? `${names[0]}, ${names[1]} or somebody else next` : `${names.join(" or ")} next`);

/** What stands under a question: why it came out as it did, who settled it, or where it's got to. Null: nothing yet. */
export function answerLine(t: StoryPageItem, d: Pick<StoryPage, "accounts" | "got">): string | null {
  const name = (id: string) => d.accounts[id] ?? "Somebody";
  if (t.asking) return "Asking ChatGPT";
  if (t.answer) {
    if (t.why) return t.why;
    if (t.by === "couch") {
      const sides = t.asked?.sides?.[t.answer] ?? [];
      return sides.length ? `${namesOf(sides.map(name))} ${t.answer === "yes" ? "saw it" : "didn’t see it"}` : "The couch settled it";
    }
    if (t.by === "people") return t.asked?.others ? "Everybody else broke the tie" : "Everybody who’s seen it says so";
    // (Its own results said so, and there's nothing to add: the tick's enough.)
    if (t.by === "results" || t.by === "record") return null;
    return "From ChatGPT";
  }
  if (t.none) return t.asked?.sides && !t.asked.sides.yes.length && !t.asked.sides.no.length ? "Nobody was sure, so it counts for nobody" : "You didn’t agree, so it counts for nobody";
  if (t.asked?.you) return `${SAID[t.asked.you]}. ${t.asked.left.length ? nextOf(t.asked.left.map(name)) : "Waiting for the rest"}`;
  if (t.asked) return `${t.asked.by ? name(t.asked.by) : "Somebody"} is asking. Tap to say what you saw`;
  return d.got ? "Still open" : null;
}

/** Who's being waited for: about one, or about everything that's still open. */
export function waitingLine(d: Pick<StoryPage, "accounts" | "items" | "got">, t?: StoryPageItem): string {
  if (t) return answerLine(t, d) ?? "Still open";
  const left = [...new Set(d.items.filter((x) => !x.answer && !x.none).flatMap((x) => x.asked?.left ?? []))].map((id) => d.accounts[id] ?? "Somebody");
  return left.length ? `Waiting for ${namesOf(left)}` : "Waiting for the rest";
}
