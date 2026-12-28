-- The address on the net each sign-in was made from, forgotten (the user's yes, 2026-12-27): nothing of ours ever read it, and a sign-in is written without it from this release on (src/lib/auth.ts, the
-- session's create hook). Better Auth still counts tries by it, in memory. The browser's name stays: Settings' phones are listed by it.
--
-- After the switch (deploy.sh; db/migrate.js): one made while the release before was still answering has its address too. Safe to run twice.
UPDATE session SET "ipAddress" = NULL WHERE "ipAddress" IS NOT NULL;
