-- How many emails of each kind have gone out in a day (src/lib/server/sign-ups.ts): Resend gives a hundred a day, anybody can make an account since December 27, 2026, and "confirm your
-- email" goes to whatever address was typed. A kind with a share of the day stops at it, so a forgotten password always has room. day: Greenwich's. Nobody's address is here.
--
-- It only adds, and the release before this one never reads it. Safe to run twice.
CREATE TABLE IF NOT EXISTS letters_sent (
  day DATE NOT NULL,
  kind TEXT NOT NULL CHECK (length(kind) <= 20),
  n INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind)
);
