-- Community scoring, slice 2 (docs/PLAN-community-scoring.md): the rest of Score it's entries, and research's results in the
-- feed. Additive, beside 0457's tables; nothing here is a final result.
--
-- What a result says beyond its moment and people (src/lib/game/live-results.ts):
--   group_name  a group's win: the group named (its people are its members at that episode, as the season's groups had them)
--   on_people   who then on whom: whom it was played on; on_moment, the moment it records for them (`people` played it)
--   member      a team's member, on a show of teams of two: which of its two did it, by first name (it scores nothing)
--   votes       votes, vote by vote: how many votes its one person got, as whoever tapped them counted (a split when two counts
--               differ; who's out is a result of its own, as in 0457)
ALTER TABLE live_results
  ADD COLUMN group_name TEXT CHECK (group_name IS NULL OR char_length(group_name) BETWEEN 1 AND 80),
  ADD COLUMN on_people TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN on_moment TEXT CHECK (on_moment IS NULL OR char_length(on_moment) BETWEEN 1 AND 80),
  ADD COLUMN member TEXT CHECK (member IS NULL OR char_length(member) BETWEEN 1 AND 40),
  ADD COLUMN votes INTEGER CHECK (votes IS NULL OR votes BETWEEN 1 AND 99);

-- Research's results nobody scored reach a later viewer in the feed, covered until opened as the couch's are: one person's
-- marks on one of them. `item` is its id in the read (live-results.ts researchItems: one a moment or way out an episode), never
-- naming what it is.
CREATE TABLE live_research_marks (
  season_id UUID NOT NULL REFERENCES show_seasons(id) ON DELETE CASCADE,
  episode INTEGER NOT NULL CHECK (episode > 0),
  item TEXT NOT NULL CHECK (char_length(item) BETWEEN 1 AND 40),
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  revealed_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  PRIMARY KEY (season_id, episode, item, user_id)
);
CREATE INDEX live_research_marks_user ON live_research_marks (user_id);
