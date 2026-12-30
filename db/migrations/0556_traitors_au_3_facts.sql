-- The Traitors Australia, season 3: its results put right where two sources or more say they were wrong (BACKLOG 1134, 1155, 1161). Found by the show's
-- listing (its name and country), the season's number and the episode; a database without it is left alone. Safe to run twice: a result already so isn't
-- touched. It changes a result whoever decided it, a person or the machine.
--
-- Each change is decided the way the desk's are (canonical, locked), so no later answer brings the old one back. Nobody's notified. The games' points
-- follow by the app itself, which the table below asks: a migration can't count a game.
CREATE TABLE IF NOT EXISTS seasons_to_follow (
  season_id uuid PRIMARY KEY REFERENCES show_seasons(id) ON DELETE CASCADE,
  asked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TEMP TABLE fixing ON COMMIT DROP AS
SELECT ss.id AS season_id, ss.show_id, ss.season_number
  FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
 WHERE ss.season_number = 3 AND s.listing->>'country' = 'AU' AND s.listing->>'name' = 'The Traitors';

CREATE TEMP TABLE wrong (ep int, kind text, name text, event text) ON COMMIT DROP;
INSERT INTO wrong VALUES
  -- Episode 2: the vote as it was read out.
  (2, 'event', 'Lawson Mahoney', 'roundTableVotedWithMajority'),
  -- Episode 5: the $15,000 for a shield was Episode 6's mission.
  (5, 'event', 'Krissy Marsh', 'wonMissionMoney'),
  (5, 'holding', 'Krissy Marsh', 'shields:gave:shield'),
  -- Episode 6: Alvin went by one vote, 4 to 3, so Rhys's was AJ's; and four people with votes had been given none.
  (6, 'event', 'Rhys Nicholson', 'roundTableVotedWithMajority'),
  (6, 'event', 'Rhys Nicholson', 'traitorsAndFaithfulCaughtAtRoundTable'),
  (6, 'event', 'AJ Antonios', 'roundTableZeroVotes'),
  (6, 'event', 'Alex Nation', 'roundTableZeroVotes'),
  (6, 'event', 'Kirby Bentley', 'roundTableZeroVotes'),
  (6, 'event', 'Lawson Mahoney', 'roundTableZeroVotes'),
  -- Episode 8: Claudia voted for Rhys.
  (8, 'event', 'Rhys Nicholson', 'roundTableZeroVotes'),
  -- Episode 9: a night without a murder, won for everybody. Nobody got a shield.
  (9, 'event', 'Josh Packham', 'shieldsGot'),
  (9, 'event', 'Keira Maguire', 'shieldsGot'),
  (9, 'event', 'Kirby Bentley', 'shieldsGot'),
  (9, 'event', 'Krissy Marsh', 'shieldsGot'),
  (9, 'event', 'Lawson Mahoney', 'shieldsGot'),
  (9, 'event', 'Rhys Nicholson', 'shieldsGot'),
  (9, 'event', 'Tully Smyth', 'shieldsGot'),
  -- Episode 10: 5 to 2, and none for Josh. Rhys was recruited in Episode 8, once.
  (10, 'event', 'Josh Packham', 'roundTableSurvivedVotes'),
  (10, 'role', 'Rhys Nicholson', '');

CREATE TEMP TABLE facts (ep int, kind text, name text, method text, event text, units numeric) ON COMMIT DROP;
INSERT INTO facts VALUES
  (1, 'role', 'Kirby Bentley', 'Traitor', '', NULL),
  (1, 'event', 'Kirby Bentley', '', 'selectedAsInitialTraitor', NULL),
  (1, 'event', 'Josh Packham', '', 'shieldsGot', NULL),
  (1, 'event', 'Rachael Evren', '', 'shieldsGot', NULL),
  (1, 'event', 'Rob Farnham', '', 'shieldsGot', NULL),
  (1, 'holding', 'Josh Packham', '', 'shields:found:shield', NULL),
  (1, 'holding', 'Rachael Evren', '', 'shields:found:shield', NULL),
  (1, 'holding', 'Rob Farnham', '', 'shields:found:shield', NULL),
  (2, 'event', 'Keira Maguire', '', 'roundTableVotedWithMajority', NULL),
  (2, 'event', 'Lawson Mahoney', '', 'roundTableVotedAgainstMajority', NULL),
  (2, 'event', 'Rachael Evren', '', 'roundTableVotedAgainstMajority', NULL),
  (2, 'event', 'Keira Maguire', '', 'roundTableSurvivedVotes', NULL),
  (2, 'event', 'Rachael Evren', '', 'roundTableSurvivedVotes', NULL),
  (2, 'event', 'Luke Packham', '', 'roundTableSurvivedVotes', NULL),
  (2, 'event', 'Rhys Nicholson', '', 'roundTableSurvivedVotes', NULL),
  (6, 'event', 'Krissy Marsh', '', 'wonMissionMoney', 15000),
  (6, 'event', 'Rhys Nicholson', '', 'roundTableVotedAgainstMajority', NULL),
  (6, 'event', 'AJ Antonios', '', 'roundTableSurvivedVotes', NULL),
  (6, 'event', 'Alex Nation', '', 'roundTableSurvivedVotes', NULL),
  (6, 'event', 'Kirby Bentley', '', 'roundTableSurvivedVotes', NULL),
  (6, 'event', 'Lawson Mahoney', '', 'roundTableSurvivedVotes', NULL),
  (8, 'event', 'Rhys Nicholson', '', 'roundTableSurvivedVotes', NULL),
  (10, 'event', 'Josh Packham', '', 'roundTableZeroVotes', NULL),
  (10, 'event', 'Josh Packham', '', 'shieldsGot', NULL),
  (10, 'event', 'Lawson Mahoney', '', 'shieldsGot', NULL),
  (10, 'holding', 'Josh Packham', '', 'shields:won:shield', NULL),
  (10, 'holding', 'Lawson Mahoney', '', 'shields:won:shield', NULL);
INSERT INTO facts
SELECT 2, 'event', x, '', 'roundTableZeroVotes', NULL
  FROM unnest(ARRAY['AJ Antonios', 'Alex Nation', 'Alvin Quah', 'Claudia Bonifazio', 'Cosima De Vito', 'Gamble Breaux', 'Henry Nicholson', 'Ian "Dicko" Dickson', 'Josh Packham',
                    'Kirby Bentley', 'Krissy Marsh', 'Lawson Mahoney', 'Manaaki Hoepo', 'Rob Farnham', 'Tully Smyth']) AS x;

CREATE TEMP TABLE moved (season_id uuid) ON COMMIT DROP;

-- What was wrong comes out. Being chosen at the start happens once, in Episode 1: every later one said it again.
WITH out AS (
  UPDATE season_decisions d SET status = 'rejected', fact_status = 'removed', locked_at = now(), locked_by = NULL, decided_at = clock_timestamp(), decided_by = NULL
    FROM fixing f
   WHERE d.season_id = f.season_id AND d.status = 'accepted'
     AND (EXISTS (SELECT 1 FROM wrong w WHERE w.ep = d.episode_number AND w.kind = d.kind AND w.name = d.castaway_name AND w.event = d.event_type)
          OR (d.kind = 'event' AND d.event_type = 'selectedAsInitialTraitor' AND d.episode_number > 1))
  RETURNING d.season_id)
INSERT INTO moved SELECT season_id FROM out;

-- What happened goes in, for whoever's in the season's cast.
WITH put AS (
  INSERT INTO season_decisions AS d (season_id, episode_number, kind, castaway_name, method, event_type, units, confidence, from_research, status, fact_status, locked_at, decided_at)
  SELECT f.season_id, x.ep, x.kind, x.name, x.method, x.event, x.units, 'high', true, 'accepted', 'canonical', now(), clock_timestamp()
    FROM fixing f CROSS JOIN facts x
   WHERE EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = f.season_id AND c.name = x.name)
     -- (Only a season that's had these results: one still to be looked up is looked up.)
     AND EXISTS (SELECT 1 FROM season_decisions o WHERE o.season_id = f.season_id AND o.episode_number = x.ep AND o.status = 'accepted')
  ON CONFLICT (season_id, episode_number, kind, castaway_name, event_type) DO UPDATE
     SET status = 'accepted', fact_status = 'canonical', method = EXCLUDED.method, units = COALESCE(EXCLUDED.units, d.units), locked_at = now(), locked_by = NULL, decided_at = clock_timestamp(), decided_by = NULL
   WHERE d.status <> 'accepted'
  RETURNING d.season_id)
INSERT INTO moved SELECT season_id FROM put;

-- The answers these came from say the same, so the page of who voted for whom adds up and reading them again brings nothing back.
CREATE TEMP TABLE said (ep int, name text, field text, now jsonb) ON COMMIT DROP;
INSERT INTO said VALUES
  (2, 'Keira Maguire', 'roundTableVotedFor', '"Shane Gould"'), (2, 'Lawson Mahoney', 'roundTableVotedFor', '"Luke Packham"'), (2, 'Rachael Evren', 'roundTableVotedFor', '"Keira Maguire"'),
  (5, 'Krissy Marsh', 'wonMissionMoney', '0'), (6, 'Krissy Marsh', 'wonMissionMoney', '15000'),
  (6, 'Rhys Nicholson', 'roundTableVotedFor', '"AJ Antonios"'), (6, 'Alvin Quah', 'roundTableVotesReceived', '4'), (6, 'AJ Antonios', 'roundTableVotesReceived', '3'),
  (6, 'Kirby Bentley', 'roundTableVotesReceived', '2'), (6, 'Lawson Mahoney', 'roundTableVotesReceived', '2'), (6, 'Alex Nation', 'roundTableVotesReceived', '1'),
  (8, 'Rhys Nicholson', 'roundTableVotesReceived', '1'), (8, 'Claudia Bonifazio', 'roundTableVotesReceived', '10'),
  (10, 'Josh Packham', 'roundTableVotesReceived', '0'), (10, 'Lawson Mahoney', 'roundTableVotesReceived', '5'), (10, 'Josh Packham', 'shieldsGot', '"yes"'), (10, 'Lawson Mahoney', 'shieldsGot', '"yes"'),
  (10, 'Rhys Nicholson', 'recruitedAsTraitor', '"no"');
INSERT INTO said SELECT 2, x, 'roundTableVotesReceived', '0' FROM facts, LATERAL (SELECT name AS x) n WHERE ep = 2 AND event = 'roundTableZeroVotes';
INSERT INTO said VALUES (2, 'Shane Gould', 'roundTableVotesReceived', '14'), (2, 'Keira Maguire', 'roundTableVotesReceived', '2'), (2, 'Rachael Evren', 'roundTableVotesReceived', '2'),
  (2, 'Luke Packham', 'roundTableVotesReceived', '1'), (2, 'Rhys Nicholson', 'roundTableVotesReceived', '1');
INSERT INTO said SELECT ep, name, 'shieldsGot', '"no"' FROM wrong WHERE ep = 9 AND event = 'shieldsGot';

UPDATE episode_research r
   SET payload = jsonb_set(r.payload, '{castaways}', (
         SELECT jsonb_agg(CASE WHEN jsonb_typeof(c.v) = 'object' THEN c.v || COALESCE((SELECT jsonb_object_agg(s.field, s.now) FROM said s WHERE s.ep = r.episode_number AND s.name = c.v->>'name'), '{}'::jsonb) ELSE c.v END ORDER BY c.o)
           FROM jsonb_array_elements(r.payload->'castaways') WITH ORDINALITY AS c(v, o)))
  FROM fixing f
 WHERE r.show_id = f.show_id AND r.season_number = f.season_number AND r.episode_number IN (SELECT ep FROM said) AND r.source IN ('combined', 'autopilot')
   AND jsonb_typeof(r.payload->'castaways') = 'array' AND jsonb_array_length(r.payload->'castaways') > 0;

INSERT INTO seasons_to_follow (season_id) SELECT DISTINCT season_id FROM moved ON CONFLICT (season_id) DO UPDATE SET asked_at = now();
