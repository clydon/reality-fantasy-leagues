// A friend's code, where somebody might have typed one that isn't a box for it (an address: welcome/not-here.tsx). Six letters and numbers as
// league-codes.ts makes them (no I, O, 0 or 1), and only what couldn't be a word: a number among the letters, no vowel at all, or all of it in
// capitals. "/drafts" is a page that's gone, not a friend.
const SIX = /^[A-HJ-NP-Z2-9]{6}$/;

export function friendCode(typed: string): string | null {
  const t = typed.trim();
  const code = t.toUpperCase();
  if (!SIX.test(code) || !/[A-Z]/.test(code)) return null;
  return /\d/.test(code) || !/[AEUY]/.test(code) || t === code ? code : null;
}
