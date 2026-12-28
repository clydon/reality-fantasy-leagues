-- Roughly where somebody is, and what they're on (src/lib/server/whereabouts.ts; the user, 2026-12-27: "As an admin I feel like I should know some demographics as well, their location, locale, etc."). For
-- site admins alone to read, and never to decide anything by: it's the phone's word. Said on /privacy, so what's here and how long is what's said there: change both.
--
-- user_about    the newest, one row an account, kept till the account's deleted. town, region, country (two letters): what Cloudflare makes of the connection (rooms/src/worker.ts GET /where), never the
--               address on the net, which isn't here nor anywhere beside it. locale: the language the phone's set to. device: "Android phone · Chrome"; app: the installed one. came_from: the site their
--               first page was opened from, its name alone ('' : none was said), for accounts made since this
-- visit_about   one a visit, thirty days (visits.ts pruneSteps). tz: the phone's own
--
-- It only adds, and the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS user_about (
  user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  town TEXT CHECK (length(town) <= 60),
  region TEXT CHECK (length(region) <= 60),
  country TEXT CHECK (country ~ '^[A-Z]{2}$'),
  locale TEXT CHECK (length(locale) <= 35),
  device TEXT CHECK (length(device) <= 60),
  app BOOLEAN NOT NULL DEFAULT false,
  came_from TEXT CHECK (length(came_from) <= 80)
);

CREATE TABLE IF NOT EXISTS visit_about (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  town TEXT CHECK (length(town) <= 60),
  region TEXT CHECK (length(region) <= 60),
  country TEXT CHECK (country ~ '^[A-Z]{2}$'),
  tz TEXT CHECK (length(tz) <= 64),
  locale TEXT CHECK (length(locale) <= 35),
  device TEXT CHECK (length(device) <= 60),
  app BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, at)
);
CREATE INDEX IF NOT EXISTS visit_about_at ON visit_about (at);
