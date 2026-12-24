/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: people who have put the older Home back (user_settings.hub 'today'; docs/PLAN-hub.md, "Everybody's Home"), for the checks that walk it for as
// long as it's there. The fixtures' people have (new-fixture.js, solo-fixture.js), so every check built on them sees the Home it was written for; a check
// of the new one takes its own people off it: `newHome`, or 'channels' itself. This file goes with that Home, and so does each use of it.
//
//   const { olderHome, newHome } = require("./older-home");   await olderHome(pool, [userId, ...]);
const put = (pool, ids, hub) => pool.query("INSERT INTO user_settings (user_id, hub) SELECT unnest($1::text[]), $2 ON CONFLICT (user_id) DO UPDATE SET hub = EXCLUDED.hub", [ids, hub]);

module.exports = { olderHome: (pool, ids) => put(pool, ids, "today"), newHome: (pool, ids) => put(pool, ids, null) };
