-- Accounts as they're made, for the site's admins to be told of (src/lib/server/new-accounts.ts; the user, 2026-12-27: "admin needs emails and notifications when they create"): one account is one
-- notification and in one email, however often this server's started over in between.
--
-- way       password (a username and a password), google, letters (a name, at a couch's watch along) or party (a name, to keep a night from the party game)
-- code      the invite they made it on, as its page's address had it; whose it is and to what is read as it's said
-- told_at   when the notification went to be sent;  mailed_at: when the email they're in did, the same moment for everybody in it. Null: not yet
--
-- Accounts from before it have no row, and nobody's told of those again. It only adds, and the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS new_accounts (
  user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  way TEXT NOT NULL CHECK (way IN ('password', 'google', 'letters', 'party')),
  code TEXT CHECK (length(code) <= 12),
  told_at TIMESTAMPTZ,
  mailed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS new_accounts_mailed ON new_accounts (mailed_at);
