// A username as the app's sign-up has it (Better Auth's username plugin, auth.ts: 3 to 30 letters, numbers, underscores
// or dots, kept in lower case). Shared by Settings' rename (profile.ts) and the desk's Name and email, server and sheet.

export const USERNAME_RULE = "A name is 3 to 30 letters, numbers, underscores or dots.";

/** A name, already trimmed and lower-cased, that sign-up would take (taken or not). */
export const isUsername = (n: string) => /^[a-z0-9_.]{3,30}$/.test(n);

/** A username as they typed it: it's kept in lower case, and one that comes back to somebody in small letters isn't quite the one they chose. */
export const asTyped = (username: string, name: string | null | undefined): string => (name?.toLowerCase() === username.toLowerCase() ? name : username);

/** The least and the most a new one can be. The most is a name's (server/person-name.ts MAX_NAME), since it's the name friends see, too. */
export const USERNAME_SHORTEST = 3;
export const USERNAME_LONGEST = 15;

/** Letters that are two, or that don't come apart into a plain one and its mark. */
const PLAIN: Record<string, string> = { ß: "ss", æ: "ae", Æ: "Ae", œ: "oe", Œ: "Oe", ø: "o", Ø: "O", ł: "l", Ł: "L", đ: "d", Đ: "D", ð: "d", þ: "th", Þ: "Th", ı: "i" };

/**
 * What somebody typed as the username it can be, their capitals kept: "Theo B" is TheoB, José is Jose, @theo is theo, and an email the part before its @. Put right as they type, so
 * what's in the box is what they get, and the same as they sign in, so one typed with a space still finds them. `lost`: what couldn't be in one instead.
 */
export function usernameFrom(raw: string, most = USERNAME_LONGEST, lost = false): string {
  const plain = raw
    .trim()
    .replace(/^@+/, "")
    .replace(/@[^]*$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x00-\x7f]/g, (c) => PLAIN[c] ?? c);
  return plain.replace(lost ? /[\x00-\x7f]/g : /[^A-Za-z0-9_.]+/g, "").slice(0, most);
}

/** Others like it to try where somebody has it: Theo2 to Theo9, then a few further on. */
export function othersLike(name: string, any: () => number = Math.random): string[] {
  const own = name || "Player";
  const and = (n: number) => own.slice(0, USERNAME_LONGEST - String(n).length) + n;
  // (One letter wants two numbers after it.)
  const few = own.length < 2 ? [] : [2, 3, 4, 5, 6, 7, 8, 9];
  return [...few, ...Array.from({ length: 6 }, () => 10 + Math.floor(any() * 90)), 100 + Math.floor(any() * 900), 1000 + Math.floor(any() * 9000)].map(and);
}
