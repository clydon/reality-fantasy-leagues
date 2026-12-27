// An email address with a slip in it (somebody typed theirs wrong in a hurry, no letter came, and they couldn't get back in, 2026-12-27). Only the everyday
// ones, and it only ever asks: an address that's odd and real goes through (welcome/email-field.tsx). Checked by tests/email-slip.test.js.

/** Who most people's email is with. */
const BIG = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "comcast.net", "msn.com", "aol.com", "live.com"];
/** Real ones a letter away from those: never asked about. */
const REAL = new Set(["ymail.com", "mail.com", "email.com", "gmx.com", "fmail.com", "hmail.com", "zmail.com", "aim.com", "ao.com", "aon.com", "love.com", "hotmail.co", "yahoo.co", "live.co", "olive.com", "msn.co", "man.com", "me.com", "mac.com"]);
/** ".com" with a finger in the wrong place. */
const NOT_COM = /\.(con|cmo|ocm|vom|xom|cim|cpm|comm|coom|ccom|cok|col|comn|copm|clm)$/;

/** Whether `a` is one letter off `b`: one more, one less, one other, or two the wrong way round. */
function oneOff(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Whether it has the shape of an address at all. */
export const isEmail = (email: string): boolean => /^[^@\s,]+@[^@\s,]+\.[^@\s,.]{2,}$/.test(email.trim());

/** What they'll have meant, or null where there's nothing to ask. */
export function emailSlip(email: string): string | null {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(email.trim());
  if (!m) return null;
  const typed = m[2].toLowerCase();
  let at = typed.replace(/,/g, ".").replace(/\.{2,}/g, ".").replace(/\.$/, "").replace(NOT_COM, ".com");
  // (gmailcom, and gmail on its own.)
  const bare = BIG.find((d) => at === d.replace(".", "") || at === d.split(".")[0]);
  if (bare) at = bare;
  else if (!BIG.includes(at) && !REAL.has(at)) at = BIG.find((d) => d.length > 8 && oneOff(at, d)) ?? at;
  return at === typed ? null : `${m[1]}@${at}`;
}
