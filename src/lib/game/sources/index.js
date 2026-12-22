// A show's own sources (docs/PLAN-diy.md, decision 13; the user, 2026-12-14: "our end goal is always an abstracted way in
// which we can use gpt to get any kind of data from any show, BUT I'm certainly open to coding in exceptions for shows ... we
// will always fall back to just a chatgpt ask").
//
// Asking ChatGPT works for every show and is always there. Some shows also have something better kept by their fans: a data
// set, an API, a page written the same way after every episode. A source is how the app knows about one. It never replaces
// the ask: what a source says is one more answer for the episode, beside a couch's (the trust rule counts it as a voice), and
// a page is only somewhere ChatGPT is told to look first.
//
// One source (a file in this folder, listed in SOURCES below):
//
//   id        its name in code and in an answer's provenance: 'survivoR'
//   name      as a person would say it
//   credit    who makes it, and the terms it's read under (a licence, or "pointed at, never copied")
//   shows     which shows it covers: [{ name: /^survivor$/i, ...what the source calls that show }]
//   pages     optional: ({ show, season, episode }) => [{ url, what }]   pages ChatGPT reads first; nothing is fetched by us
//   feed      optional: data we read ourselves, with no AI:
//               tables   the files it needs: [{ name, url }], or (ask) => that list when the address depends on the season
//               read     (tables, ask) => answer      pure: no network, no clock
//
//   ask       { show, season, episode, people, called, checklist, episodeFields, exitMethods, hasMerge }
//             `people` are the app's own names for everyone still in, `called` what the show calls them (../formats/cast-listed.js); the checklist is the show's (formats/checklist.js)
//   answer    { found: false, through }                       the source doesn't have this episode yet (`through`: the last it has)
//             { found: true, through, people, episode, repeats, answered, unanswered, unmatched, sources }
//             people and episode are answers by checklist key, as formats/answer-codes.js readAnswer gives them, so
//             toPayload turns either into the research JSON. A source answers what it can and names the rest in
//             `unanswered`: those stay ChatGPT's.
//
// Adding a show's source is a file here and a line in SOURCES. Nothing else in the app names a show.
// Plain CommonJS, no dependencies.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats (db/ scripts and tests read it) */
const Wikis = require('./wiki-survivor.js');
const SOURCES = [require('./survivor-r.js'), Wikis.wikipedia, Wikis.fandom, require('./true-dork-times.js')];

/** What a source calls this show, or null when it doesn't cover it. `show` is { name } (the app's own). */
function covers(source, show) {
  const name = String((show && show.name) || '').trim();
  return source.shows.find((s) => s.name.test(name)) || null;
}

/** The sources that cover a show. */
function sourcesFor(show) {
  return SOURCES.filter((s) => covers(s, show));
}

/** The pages to point ChatGPT at first for an episode: [{ url, what, source }]. */
function pagesFor(show, { season, episode }) {
  return sourcesFor(show).flatMap((s) => (s.pages ? s.pages({ show: covers(s, show), season, episode }).map((p) => ({ ...p, source: s.id })) : []));
}

/** The sources that can be read by a program for a show: each with its feed. */
function feedsFor(show) {
  return sourcesFor(show).filter((s) => s.feed);
}

/** The files a source's feed needs for an ask: [{ name, url }]. */
function tablesOf(source, ask) {
  const t = source.feed && source.feed.tables;
  return typeof t === 'function' ? t(ask) : t || [];
}

module.exports = { SOURCES, covers, sourcesFor, pagesFor, feedsFor, tablesOf };
