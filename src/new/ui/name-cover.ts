// Covering names in Reddit's comments (the user, 2026-12-20: "a setting to blur player names and tap to reveal"; docs/design-round/
// reddit-chat-shape.md): which words of a comment name a cast member or a player, and Reddit's own spoiler tags (>!like this!<).
// Pure: the chat line (live-chat.tsx RedditBody) draws the covers.

/** Everyday words a name can also be: matched only written with a capital ("Will said" is a name, "I will" isn't), never as a near
 *  miss. */
const EVERYDAY = new Set(
  "will grace hope faith joy rich mark bill frank hunter chase rob may june art ash sky rock dawn sandy max pat guy ray sue jack king young brown white green black gay rose iris lily summer autumn amber crystal ruby pearl jade storm river brook bishop page cash miles drew dean rocky lane wade reed tucker cliff glen gene bobby penny ivy faye sunny star angel candy destiny harmony honey precious justice liberty major judge marshall noble price prince royal sterling".split(" ")
);

/** A name's words to look for: the whole name, each part (first name, surname), a nickname in quotes or brackets ("Jonathan 'JP'
 *  Hilsabeck", "Robert (Boston Rob)"). Parts of one or two letters are left out. */
export function nameWords(names: string[]): string[] {
  const out = new Set<string>();
  for (const raw of names) {
    const nick = [...raw.matchAll(/["“”'‘’(]([^"“”'‘’()]{2,})["“”'‘’)]/g)].map((m) => m[1].trim());
    const plain = raw.replace(/["“”(][^"“”()]*["“”)]/g, " ").replace(/\s+/g, " ").trim();
    for (const w of [...nick.flatMap((x) => x.split(" ")), ...plain.split(" ")]) {
      const word = w.replace(/[^\p{L}'’-]/gu, "");
      if (word.length > 2) out.add(word.toLowerCase());
    }
  }
  return [...out];
}

/** One letter off (a typo or a common misspelling: one changed, added, dropped or two swapped), for names of five letters or more. */
function nearMiss(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
  if (a.length === b.length) {
    const diff: number[] = [];
    for (let i = 0; i < a.length && diff.length < 3; i++) if (a[i] !== b[i]) diff.push(i);
    if (diff.length === 1) return true;
    return diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]];
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

export type NameCover = (word: string) => boolean;

/** Whether a word of a comment names someone: one of nameWords, its possessive ("Kirby's"), or one letter off a name of five letters or
 *  more; an everyday word only with a capital. */
export function nameCover(names: string[]): NameCover | null {
  const words = nameWords(names);
  if (!words.length) return null;
  const set = new Set(words);
  const long = words.filter((w) => w.length >= 5 && !EVERYDAY.has(w));
  return (raw) => {
    const w = raw.replace(/['’]s$/i, "");
    const low = w.toLowerCase();
    if (set.has(low)) return !EVERYDAY.has(low) || /^\p{Lu}/u.test(w);
    return low.length >= 4 && long.some((n) => nearMiss(low, n));
  };
}

export type Piece = { text: string; kind: "plain" | "spoiler" | "name" };

/** Reddit's spoiler tags (>!text!<, on one line or across a few), then (with `cover`) the names in what's left: the comment in
 *  pieces, each plain, a spoiler or a name. Names side by side ("Kirby Smith") are one piece. */
export function pieces(text: string, cover: NameCover | null): Piece[] {
  const out: Piece[] = [];
  const push = (p: Piece) => {
    const last = out[out.length - 1];
    if (last && last.kind === p.kind && p.kind !== "spoiler") last.text += p.text;
    else out.push(p);
  };
  for (const part of text.split(/(>![\s\S]+?!<)/)) {
    const tag = /^>!([\s\S]+?)!<$/.exec(part);
    if (tag) {
      out.push({ text: tag[1].trim(), kind: "spoiler" });
      continue;
    }
    if (!cover) {
      if (part) push({ text: part, kind: "plain" });
      continue;
    }
    // Words, and what's between them; a space between two names joins them into one cover.
    const bits = part.split(/([\p{L}][\p{L}'’-]*)/u);
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      if (!b) continue;
      const word = i % 2 === 1;
      if (word && cover(b)) {
        const last = out[out.length - 1];
        if (last?.kind === "name") last.text += b;
        else push({ text: b, kind: "name" });
      } else if (!word && b === " " && out[out.length - 1]?.kind === "name" && i + 1 < bits.length && cover(bits[i + 1])) {
        out[out.length - 1].text += b;
      } else push({ text: b, kind: "plain" });
    }
  }
  return out;
}
