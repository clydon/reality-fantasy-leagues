-- An award show's awards, and who's up for them (docs/PLAN-award-shows.md, section 3; src/lib/server/awards.ts). One night, a list of awards, somebody or something wins each: films, music, games and
-- the theater are all one thing here, and nothing below says which. Additive.
--
--   season_awards    a ceremony's awards, in the order people wait for them (1 is the one everybody waits for). `by`: who says it's given ('page', 'bot', 'paste', 'hand'). `on_tv`: null while
--                    nobody's said. 'void' is one that was dropped: a pick on it counts for nobody.
--   award_nominees   each one's nominees, anything with a name. `for_what`: what a person's nominated for, or a song's film. `who`: who made it. 'out' was withdrawn; 'ask' waits for a person, and is
--                    on no ballot. `likely` is out of 100 from what critics wrote before the night: what a right pick's worth is made from it, and it's never shown as itself. `scene` is a video that passed our check.
--                    `fact` is their own card, `work_fact` the film's, show's or song's they're up for: what makes "also up for" one tap.
--   award_facts      a card a person or a thing, for every award show they're ever in: picture, trailer, what you know them from, where to watch. Asked again before it's six months old, as TMDB says.
--   award_reads      who's been asked for a ceremony's list, and how it went: which page, when it's next looked at, the day the nominees are due.
CREATE TABLE season_awards (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  kind TEXT CHECK (kind IN ('person', 'film', 'show', 'song', 'album', 'game', 'podcast', 'play', 'other')),
  big BOOLEAN,
  on_tv BOOLEAN,
  link TEXT,
  said_by TEXT[] NOT NULL DEFAULT '{}',
  state TEXT NOT NULL DEFAULT 'in' CHECK (state IN ('in', 'void')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, key)
);

CREATE TABLE award_facts (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE award_nominees (
  season_id UUID NOT NULL,
  award_key TEXT NOT NULL,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  for_what TEXT NOT NULL DEFAULT '',
  who TEXT NOT NULL DEFAULT '',
  link TEXT,
  for_link TEXT,
  likely REAL CHECK (likely BETWEEN 0 AND 100),
  -- As it was given, and then (jsonb) once it's been looked at: { youtube, title, by }.
  scene_asked TEXT,
  scene JSONB,
  fact TEXT REFERENCES award_facts(key) ON DELETE SET NULL,
  work_fact TEXT REFERENCES award_facts(key) ON DELETE SET NULL,
  facts_at TIMESTAMPTZ,
  said_by TEXT[] NOT NULL DEFAULT '{}',
  state TEXT NOT NULL DEFAULT 'in' CHECK (state IN ('in', 'out', 'ask')),
  PRIMARY KEY (season_id, award_key, key),
  FOREIGN KEY (season_id, award_key) REFERENCES season_awards(season_id, key) ON DELETE CASCADE
);
CREATE INDEX award_nominees_fact ON award_nominees (fact) WHERE fact IS NOT NULL;
CREATE INDEX award_nominees_work ON award_nominees (work_fact) WHERE work_fact IS NOT NULL;

CREATE TABLE award_reads (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('page', 'bot', 'paste', 'hand')),
  page TEXT,
  revision BIGINT,
  awards INTEGER NOT NULL DEFAULT 0,
  -- The day the nominees are announced, as they said.
  due_on DATE,
  message TEXT,
  tried_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  worked_at TIMESTAMPTZ,
  -- A person ('hand') put the awards in order: nobody else does after.
  ordered BOOLEAN NOT NULL DEFAULT false,
  -- What ChatGPT answered, as it came: read again when a reading of it was wrong.
  answer TEXT,
  by_user TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  PRIMARY KEY (season_id, source)
);
