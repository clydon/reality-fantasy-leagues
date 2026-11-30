-- Calls in the chat (docs/PLAN-make-a-game.md step 5; BACKLOG 179): a call made on a game (Make a game's Call it) is a game of one
-- question on the couch; its line in the game's chat points at it, so the chat draws it as a card everyone answers in a tap. Posted
-- after Start's 10-second Undo, at the maker's moment (sports_moment). Nullable: every other line has none.
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS sports_call uuid;
