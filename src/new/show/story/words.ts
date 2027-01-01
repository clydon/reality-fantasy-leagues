import type { StoryPage, StoryPageItem, StoryPerson } from "../../data";

// What "What happened in Episode 4" says under a question, and who's next (docs/PLAN-story-games.md). Pure; tests/story-words.test.js. Never what ChatGPT can or can't find: one it couldn't say is
// "Still open".

/** "Rose", "Rose and Mo", "Rose, Mo and Lee", "Rose, Mo and 4 more". */
export function namesOf(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
/** The same of seats, yours first and as "you": "You and Mo". */
export const listOf = (people: Pick<StoryPerson, "name" | "you">[]): string => namesOf([...people].sort((a, b) => Number(b.you) - Number(a.you)).map((p, i) => (p.you ? (i ? "you" : "You") : p.name)));

/** Choices by what they're called: "Kilby", "Kilby and Anna"; none of them, "Nobody". */
export const calledAs = (t: Pick<StoryPageItem, "choices">, keys: string[]): string => (keys.length ? namesOf(keys.map((k) => t.choices.find((c) => c.key === k)?.label ?? "Somebody")) : "Nobody");
/** What somebody said they saw, as it's kept (story-shapes.ts packed), in words. */
export const saidAs = (t: Pick<StoryPageItem, "choices">, says: string): string => (says === "unsure" ? "Not sure" : says === "0" ? "Nobody" : calledAs(t, says.split("+")));
/** Yes and no, and nothing else. */
const isYesNo = (t: Pick<StoryPageItem, "choices">) => t.choices[0]?.key === "yes";
/** What came of it, as somebody would've said it. */
export const rightSays = (t: Pick<StoryPageItem, "right">): string | null => (t.right ? (t.right.length ? t.right.join("+") : "0") : null);

const youSaid = (t: StoryPageItem, says: string) => (says === "unsure" ? "You weren’t sure" : `You said ${isYesNo(t) || says === "0" ? saidAs(t, says).toLowerCase() : saidAs(t, says)}`);
/** Who hasn't said yet, of those who've seen it: "Rose or Mo next". */
const nextOf = (names: string[]) => (names.length > 2 ? `${names[0]}, ${names[1]} or somebody else next` : `${names.join(" or ")} next`);

/** What stands under a question: why it came out as it did, who settled it, or where it's got to. Null: nothing yet. */
export function answerLine(t: StoryPageItem, d: Pick<StoryPage, "accounts" | "got">): string | null {
  const name = (id: string) => d.accounts[id] ?? "Somebody";
  if (t.asking) return "Asking ChatGPT";
  if (t.right) {
    if (t.why) return t.why;
    if (t.by === "couch") {
      const sides = t.asked?.sides?.[rightSays(t)!] ?? [];
      return sides.length ? `${namesOf(sides.map(name))} ${isYesNo(t) && t.right[0] === "no" ? "didn’t see it" : "saw it"}` : "The couch settled it";
    }
    if (t.by === "people") return t.asked?.others ? "Everybody else broke the tie" : "Everybody who’s seen it says so";
    if (t.by === "results") return null;
    return "From ChatGPT";
  }
  if (t.none) return t.asked?.sides && !Object.entries(t.asked.sides).some(([says, who]) => says !== "unsure" && who.length) ? "Nobody was sure, so it counts for nobody" : "You didn’t agree, so it counts for nobody";
  if (t.asked?.you) return `${youSaid(t, t.asked.you)}. ${t.asked.left.length ? nextOf(t.asked.left.map(name)) : "Waiting for the rest"}`;
  if (t.asked) return `${t.asked.by ? name(t.asked.by) : "Somebody"} is asking. Tap to say what you saw`;
  return d.got ? "Still open" : null;
}

/** Whose episode it was, each with what they got of what there was to get: "Rose won Episode 4", "You and Mo won Episode 4". Only once every question's been settled and nobody can still
 *  change theirs; till then, who's ahead. Everybody level (or nobody right) says that; alone, nothing: there's nobody to beat. */
export function episodeWon(people: { p: Pick<StoryPerson, "name" | "you">; n: number }[], ep: number, done: boolean): string | null {
  if (people.length < 2) return null;
  const most = Math.max(...people.map((x) => x.n));
  const top = people.filter((x) => x.n === most).map((x) => x.p);
  if (!most) return done ? `Nobody won Episode ${ep}` : null;
  if (top.length === people.length) return done ? `All level on Episode ${ep}` : "All level so far";
  return done ? `${listOf(top)} won Episode ${ep}` : `${listOf(top)}${top.length === 1 && top[0].you ? "’re" : top.length > 1 ? " are" : " is"} ahead`;
}

/** Who's being waited for: about one, or about everything that's still open. */
export function waitingLine(d: Pick<StoryPage, "accounts" | "items" | "got">, t?: StoryPageItem): string {
  if (t) return answerLine(t, d) ?? "Still open";
  const left = [...new Set(d.items.filter((x) => !x.right && !x.none).flatMap((x) => x.asked?.left ?? []))].map((id) => d.accounts[id] ?? "Somebody");
  return left.length ? `Waiting for ${namesOf(left)}` : "Waiting for the rest";
}
