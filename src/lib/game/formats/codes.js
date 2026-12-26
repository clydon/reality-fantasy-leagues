// Short codes a question to ChatGPT carries, so its answer can ride home inside one link (answer-codes.js, story-codes.js). `rand` (0 to 1) is handed in: a server's own source, or a test's fixed one.

const LETTERS = 'BCDFGHJKMNPQRSTVWXZ'; // no vowels (no words), nothing that reads as a digit
const MIXED = 'BCDFGHJKMNPQRSTVWXZ23456789';

function pick(alphabet, n, rand) {
  let out = '';
  for (let i = 0; i < n; i++) out += alphabet[Math.floor(rand() * alphabet.length) % alphabet.length];
  return out;
}

/** `count` codes of `n` characters, no two the same, none in `taken`. */
function codes(alphabet, n, count, rand, taken = new Set()) {
  const out = [];
  let tries = 0;
  while (out.length < count) {
    if (++tries > count * 200 + 1000) throw new Error(`codes: no room for ${count} codes of ${n}`);
    const c = pick(alphabet, n, rand);
    if (taken.has(c)) continue;
    taken.add(c);
    out.push(c);
  }
  return out;
}

module.exports = { LETTERS, MIXED, pick, codes };
