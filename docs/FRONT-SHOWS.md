# The front page's list of shows: shows.json

The signed-out page (branch `front-page-2`, `src/front2/yours`) knows no show by itself. It reads one file beside it, `shows.json`, and decides by today's date what to
lead with. The file is made from the show library (branch `show-library`) whenever the library changes, with no release. Until then `scripts/front/seed-shows.js`
makes it from TVmaze's dates and this branch's own words and pictures. `node scripts/front/seed-shows.js --check` says what the page would lead with on a day,
and fails when there'd be nothing on now or starting within a month.

```jsonc
{
  "v": 1,
  "made": "2026-12-23",
  "shows": [
    {
      // Needed. Everything under them may be left out, and the page still has a page for it.
      "key": "traitors",                 // a-z 0-9 -, its own for good
      "name": "The Traitors",
      "kind": "competition",             // competition | dating | baking | quiz | reality | drama | comedy | sport
      "seasons": [                       // only what's on, coming, or over within a year; oldest first
        { "n": 5, "from": "2026-09-17", "to": "2026-11-19" },   // over: "to" is its last regular episode, and only a season that's over has one
        { "n": 6, "from": "2027-01-14",                          // on or coming
          "dates": ["2027-01-14", "2027-01-21"],                 // every regular episode's date that's known; never a special's
          "cast": ["a/cast/traitors-6/0.webp"] }                 // twelve of who's in it, each photo as it is, about 210 by 248. Never how any of them did
      ],

      // Its picture, the best there is: a cut-out, else its poster stands in the person's place, else shapes in its colours.
      "art": {
        "poster": "a/traitors.poster.webp",  // about 240 wide, under 20 KB: the wall of posters, the shelf
        "near": "a/traitors.near.webp",      // the person alone, cut to their edges; 860 tall, under 90 KB
        "nearWide": "a/traitors.near2.webp", // the same, 1080 tall, for a computer
        "far": "a/traitors.far.webp",        // what's behind them, a phone's width of it, under 20 KB
        "wide": "a/traitors.wide.webp",      // all of what's behind them, 1080 tall
        "size": [1920, 1080],                // the whole picture both were cut from
        "at": [0.4688, 0.087, 0.4927, 0.913],// where the person is in it: left, top, width, height, as shares
        "over": 0                            // moved over by this share of the screen, when their face isn't in their middle
      },
      "look": { "c": "#b3202c", "deep": "#140607", "glow": "#e39a4a" }, // its light, off its own picture: main, darkest, brightest. White is read on c and deep; ink on glow
      "lines": ["The", "Traitors"],      // its name as set, one or two lines

      // Its words. Any left out are its kind's.
      "who": "players", "one": "player",
      "ask": "Who’s murdered tonight?",
      "gone": "Murdered",                // what's said of whoever goes, under 16 letters
      "score": [["+5", "Banishes a Traitor"], ["−6", "Murdered in plain sight"]], // five, under 24 letters each, a real minus
      "say": ["Two of us are secretly traitors…", "Secret Traitors", "Pick three · two of you are lying"], // a game as typed; its name; how it goes
      "chat": [["dev", 6, "count the chairs at breakfast"]], // six: maya, dev, riley, sam or r (Reddit); the minute; the words
      "turn": 3                          // always third, whatever's on: the first screen, the shelf, the wall. Only the big ones (seed-shows.js, TURN)
    }
  ]
}
```

**What the page does with the dates.** They're the regular episodes' own, never a season's end as a guide has it: TVmaze ends Bake Off 17 with a holiday special six weeks after its
final, and called Survivor 51 running a week after its own. *On now*: a season that isn't over, with an episode in the last eight days or the next. *Back January 7*: one that's
begun, and its next is further off than that. *Starting soon*: its first night is within ten weeks. *Just finished*: its last was less than sixty days ago. Anything else is a show
with no season said. Leading: on now and starting soon by turns, a show of another kind each time; one with no season every third. When nothing's on or coming, shows by name alone.
Before any of that come the big ones, in the user's order (2026-12-23: "I want more popular shows shown first"): Big Brother, The Amazing Race, Survivor, Dancing with the
Stars and The Challenge, with the sport in season second.

**Whose faces:** the latest season's that has twelve photos, by its dates, never an older one's: a season that's coming takes over the day its cast is in the file. A game that
needs people only ever has a show with some. A show with none is named, typed, on the wall, or leads a part that needs no faces; one nobody's told us about stands as its initials.

**What may not be in it:** a result, a winner, who's out, or anybody's fate on a season that's on or just finished. Chat is what always happens, never what did.
Friends' and Reddit's lines are made up, and the page says so.

**How many:** at least 8 with a cut-out and 36 with a poster, among them something on now, something coming within a month, two dramas, a dating show, a baking show and one
that's small and odd.
