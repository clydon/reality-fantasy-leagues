// The order a season's people are read in, wherever anybody sees it: BY WHAT THEY GO BY, for a show. Never as the rows were written: a list copied from somewhere can be in the order people left in, and one was
// (2026-12-28): a pick list, a cast page and a question's faces told whoever was behind who goes and when, with nobody's name on it. A sport's are its teams' own order, as the provider has them.
//
//   `SELECT ... FROM season_cast c ORDER BY ${castOrder("c")}`      `c`: the table's name in that query; none, where it's the only one
// scripts/dev-test/check-cast-order.js reads everything as somebody behind and finds one that isn't.
const castOrder = (c = "") => {
  const at = c ? `${c}.` : "";
  return `(CASE WHEN ${at}provider_ids IS NOT NULL THEN ${at}sort_order END), lower(COALESCE(${at}goes_by, ${at}name)), lower(${at}name)`;
};
/** The same of people already read, by the same words. `of`: their name, and what they go by. */
const byName = (list, of = (x) => x) =>
  list
    .map((x) => ({ x, k: ((p) => `${p.goesBy || p.name || ""}\u0000${p.name || ""}`.toLowerCase())(of(x)) }))
    .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0))
    .map((y) => y.x);
module.exports = { castOrder, byName };
