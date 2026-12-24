-- When somebody last looked at the couch's own Chat (docs/PLAN-talk.md slice 4; src/lib/server/one-chat.ts): what's said there on no show in
-- particular ("dinner at seven?") is new to them since then. A show's own talk goes by couch_chat_reads, a show each, as it did. Null: they
-- never have, and nothing's been said there from before it was.
ALTER TABLE couch_members ADD COLUMN IF NOT EXISTS chat_read_at timestamptz;
