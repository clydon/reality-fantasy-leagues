# A show's own sources: how to find them, judge them and add them

Written 2026-12-14 from the Survivor work (docs/PLAN-diy.md, decisions 13 and 14), so the same research can be done for the
next show. Survivor is the proof of concept; the steps don't depend on it.

## The rule

- **Asking ChatGPT works for every show and is always there.** A source never replaces it.
- **A source is one more voice** for an episode, beside a couch's own answer. Several on purpose: one site's keeper going
  quiet must never leave a show without results. What they agree on counts, what one alone says is kept as one voice's, and
  only a direct conflict is worth asking again (`src/lib/game/sources/agree.js`).
- **Free to run.** No paid API, no browser to keep signed in. A source is read by a plain fetch on the hourly job.

A source is one of two things, or both:

| Kind | What it is | Example |
|---|---|---|
| **A page** | An address ChatGPT is told to read first. We fetch nothing. | True Dork Times' boxscore for the episode |
| **A feed** | Data a program reads into the show's checklist, with no AI. | survivoR's tables; a wiki's season page through its API |

## The steps

### 1. Collect the candidates

For the show, look for each of these (ten minutes of searching, and ask the couch: fans know their sites):

- **Its fan wiki** (`<show>.fandom.com`) and its **Wikipedia season page**. Nearly every competition show has both.
- **A fan-kept data set** (GitHub, a stats site). Rare, and the best when it exists (Survivor: survivoR).
- **A recap site that writes every episode the same way** (Survivor: True Dork Times' boxscores).
- Sites built on top of another source add nothing: find what they're built on (three of Survivor's seven were survivoR's).

### 2. Judge each one, with evidence, not impressions

| Question | How to find out |
|---|---|
| **What does it hold?** | Open it for an episode that has aired. Go down the show's checklist (`format.data.research.checklist`) and mark each question it settles. Note what it can't. |
| **Can a program read it?** | An API or data files beat pages. A MediaWiki site (Fandom, Wikipedia) has `…/api.php?action=parse&page=<title>&prop=text&format=json&formatversion=2`: the page's HTML with its templates filled in, even where the page itself answers a plain fetch 403. |
| **How soon after an episode?** | The source's own history, never a guess. A wiki: `…/api.php?action=query&prop=revisions&titles=<page>&rvprop=timestamp&rvlimit=10` (a table kept as a template has its own history: `Template:<name>`). A repository: its commit dates. A file: its `Last-Modified`. Compare with when the last few episodes ended. |
| **May we?** | Its licence or terms, and `robots.txt`. Where there's none stated, ask the keeper and write down the answer and the date. A wiki's text is CC BY-SA: reuse with credit. A site with no terms is a page to point at, not a feed to copy. |
| **Can ChatGPT read it?** | One ask through the PC's bot: "Open this page: … Using ONLY what it says, tell me …. If you cannot open it, reply CANNOT READ and why." (Fandom refuses ChatGPT; its API doesn't refuse us.) |
| **How does it name people?** | Full names, first names, nicknames, ids. A source's names are matched to the cast once, and anyone unmatched is said, never guessed. |
| **What could go wrong?** | One keeper; uneven lag; its own conventions; a layout that changes. |

Then give it a part: **a feed, a page, both, or nothing.** Fresh and readable by a program: a feed. Readable by ChatGPT and
written the same way each week: a page. Derived from another source, or stale all season: nothing.

### 3. Build it

A source is a file in `src/lib/game/sources/` and a line in `index.js`'s `SOURCES`:

```js
module.exports = {
  id: 'survivoR', name: 'survivoR',
  credit: 'who makes it and the terms it is read under',
  shows: [{ name: /^survivor$/i, /* what the source calls this show */ }],
  pages: ({ show, season, episode }) => [{ url, what }],          // optional
  feed: { tables: [{ name, url }] /* or (ask) => that list */, read(tables, ask) { /* pure */ } },   // optional
};
```

- `read` answers the checklist for one episode from the files handed to it. **Pure:** no network, no clock.
- It answers **only what the source settles** and names the rest (`unanswered`). A question it can't tell either way is
  left out for that person, never answered "no".
- It says when the episode **isn't there yet** (`{ found: false, through }`), from something that happened in the episode,
  not from a row that's there all season.
- A wiki's tables are read with `html-table.js` (`gridsIn`: every table as a grid with its spans spread out). Find a table by
  what its head says, a column by its heading, a row by its label: never by position.
- Tests go in `tests/show-sources.test.js` on **rows cut from the real thing**, with the source's credit in the fixture.

### 4. Score it before trusting it

- **Against an answer key, a whole season at a time.** For Survivor the key is survivoR; a wiki reader is run over every
  episode of several seasons and counted question by question. Fix the reader until what's left is the source's own quirks.
- **Against the other sources**, where there's no key: `agree` counts what's agreed, lone and in conflict.
- **Against what the season already holds:** `node db/show-sources.js <show_seasons.id> <episode> [--db=<name>]` fetches every
  feed, reads it, puts them side by side and compares with the held research. It writes nothing.

What Survivor's readers scored (2026-12-14, against survivoR, every answered question of every episode):

| Reader | Survivor 51 (12 episodes) | 49, 47, 45 | 50 (a returnee season, many twists) |
|---|---|---|---|
| Wikipedia | 3 differences in about 1,270 | 98 to 99% the same | 95% |
| Survivor Wiki | 3 in about 1,330 | 98.4 to 99.6% | 95% |

Who left was right in every episode of Survivor 51 on both. Where they differ from the key it's a definition (does a revote's
votes count twice), an exit the table doesn't word (a quit, an evacuation), or a finale's finalists.

### 5. Roll it out in two steps

1. **Look:** the source is read on the hour and what it says is shown beside what's in. It changes nobody's score.
2. **Count:** its answer is filed as a voice. A source's answer alone never goes into a game; agreed with another voice, it does.

### 6. Keep it free and polite

- The hourly job on GitHub (`.github/workflows/reminders-waivers.yml`) is free for this repository. A feed is fetched only for
  a season that's airing, from when an episode ends until that source has it, and at most once an hour.
- Say who's asking in the `User-Agent`, with the site's address. (Fandom's API wants it to begin `Mozilla/5.0 (compatible; …`.)
- No source needs a key, a sign-in or a paid plan. One that does isn't a source.

## Survivor, as worked out (2026-12-14)

| Source | Part | Has an episode | Answers |
|---|---|---|---|
| **Wikipedia**, the season page | Feed and page | Minutes after it ends | Who left and how, tribal, every vote, individual immunity and reward, who was chosen to come along |
| **Survivor Wiki** (Fandom), the season page | Feed (ChatGPT is refused) | Minutes after | The same |
| **survivoR** (GitHub, MIT) | Feed | 1 to 11 days after | Nearly the whole checklist: also sit-outs, places, advantages by name, journeys, exile, jury votes |
| survivorstatsdb.com (survivoR's keeper; permission given 2026-12-14) | Feed, not built yet | About a day after | survivoR's tables as a workbook; who left as JSON |
| **True Dork Times**, each episode's boxscore | Page | The day after | Read by ChatGPT, never copied (no terms stated) |
| survivor-reference.com, survivorelo.com, TDT's season totals | Nothing | | Built on survivoR, ratings only, or stale |

Nobody answers two questions: what someone privately learned, and anything else notable. Those stay ChatGPT's.

## The next shows (leads, not yet judged)

The user's, 2026-12-14. Each needs steps 1 to 4; `html-table.js` and the MediaWiki address above carry over, and what
differs is which page and which tables.

- **The Challenge:** thechallenge.fandom.com (a page a season, named by the season's title).
- **The Amazing Race:** amazingrace.fandom.com.
- **The Traitors (US):** thetraitors.fandom.com.
- Each has a Wikipedia season page with an elimination or progress table.
- No fan data set like survivoR turned up for any of them, or for Big Brother or Dancing with the Stars.
