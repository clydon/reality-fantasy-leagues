// What a show is called when we ask an AI about it. A format sold round the world has one name everywhere: the TV listings call the
// American, British and Australian versions all "The Traitors", and say the country beside it. Asked by name alone, ChatGPT wrote up
// the American season for a couch watching the Australian one (the user, 2026-12-15). So every question says where it's from:
// "The Traitors (Australia, Network 10)". Our screens keep saying "The Traitors".
//
// CommonJS: the research jobs in db/ run on plain node.

const COUNTRY_WORDS = [
  ['us', 'US'], ['usa', 'US'], ['america', 'US'], ['american', 'US'], ['uk', 'GB'], ['britain', 'GB'], ['british', 'GB'],
  ['australia', 'AU'], ['australian', 'AU'], ['canada', 'CA'], ['nz', 'NZ'],
];

/** The country a word says ("usa" → "US"), or null. */
function countryWord(w) {
  const hit = COUNTRY_WORDS.find(([word]) => word === w);
  return hit ? hit[1] : null;
}

/** Whether a name says its country already: "The Traitors (US)", "Love Island USA", "MasterChef Australia". */
function saysCountry(name) {
  for (const m of name.matchAll(/\(([^)]*)\)/g)) if (m[1].toLowerCase().split(/[^a-z]+/).some(countryWord)) return true;
  const words = name.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/);
  return words.length > 1 && !!countryWord(words[words.length - 1].toLowerCase().replace(/[^a-z]/g, ''));
}

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function countryName(code) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) || null;
  } catch {
    return null;
  }
}

/**
 * A show's name for a question to an AI. `show`: its name and its TV listing (shows.listing: country, network). An American show
 * keeps its name as it is (what a bare name is taken to mean, as listing.ts sameShow has it), as does one that says its country.
 */
function askedAs(show) {
  const name = text(show && show.name) || '';
  const listing = (show && show.listing) || {};
  const code = text(listing.country);
  if (!name || code === 'US' || saysCountry(name)) return name;
  const where = [code ? countryName(code) : null, text(listing.network)].filter(Boolean).join(', ');
  return where ? `${name} (${where})` : name;
}

module.exports = { askedAs, countryWord, saysCountry };
