// Web Push sending, and the bell's list: the one sender every notification goes through, shared by the Next.js API routes and
// the hourly jobs (db/reminders.js, db/waivers.js). Plain CommonJS for the same reason state-logic.js is: the standalone scripts
// can require() it directly, and the Next side imports it through push-core.d.ts. Keep it free of Next.js imports.
//
// The one rule every caller relies on: sendPush NEVER throws. It's always called AFTER the real work (a pick, an elimination,
// a chat message) has been committed, fire-and-forget, the same way insertSystemMessage is -- a push service being down, a bad
// key, or a dead subscription must never turn a successful mutation into a failed request.
//
// Notifications by moment (docs/PLAN-new-design.md step 15 part 2): a push is worded per reader (`message` may be a function of
// the reader, which is where the spoiler guard decides what the words may say, and in whose time zone), and opens the page it's
// about (`next`). Everyone a notice is for gets it in the bell (the `notifications` table, read by Home), whatever their switches say; the push itself goes only where
// the reader's switches let it (moments.js: the type, its moment for this show) and to devices they've turned on.

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const webpush = require("web-push");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const http = require("http");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { chatMode, momentOf, mutedNow, pushAllowed } = require("../moments.js");

// Every notification type. Its name is what's stored in notification_prefs.disabled (db/migrations/0010): never rename one without
// migrating that. Each belongs to one of moments.js's moments, which is what Settings switches.
const TYPE_IDS = new Set([
  "draftTurn", // When the draft starts or reaches your pick.
  "waivers", // Who's in for somebody of yours, once it's settled. And a sport's waivers: who you got as they run, and when whoever runs the game opens a window.
  "waiverReminder", // A sport's: six hours before claims are due, if you haven't revealed the week's results yet.
  "reminder", // A day and two hours before an episode airs, if your lineup, pick or a prediction is still open. And when whoever runs your game sends one.
  "resultsDue", // Commissioners: the morning after an episode airs, if its results still aren't in.
  "episodeResults", // When who went home is in for your show.
  "finalScores", // When an episode's full results are in: at 12:00 noon the day after it airs (the show's own time).
  "newBet", // When someone proposes a prediction you can guess on.
  "betResult", // When your guess on a prediction is graded.
  "chat", // When someone posts in your league's chat.
  "invite", // When you're invited to join a league.
  "memberJoined", // When someone joins a league you're in.
  "couchJoined", // When someone joins a couch you're on.
  "gameStarted", // When someone on your couch starts a game, and when a game of yours is drafted.
  "planned", // When someone invites you to a watch along.
  "planOff", // When a watch along you were in on is called off.
  "poll", // When someone on your couch starts a poll.
  "opinion", // When someone on your couch asks what you saw in an episode, and when someone answers you.
  "liveCall", // When someone on your couch makes a call on a game or an episode you're watching and you're not in its watch along.
  "bingoLine", // When someone on your couch calls BINGO (on an older card, when a line of yours or theirs counts).
  "flagSettled", // How a result you flagged was settled.
  "resultsChanged", // When an episode's results change after its final results: what changed, and how your points moved.
  "researchDone", // As each episode's results come in, when you asked our bot to look them up.
  "arrival", // Site admins alone (visits.ts): when somebody opens the site after an hour or more away, makes an account (new-accounts.ts), or comes into the party game (party-came.ts). Never kept in the bell.
]);

let configured = null; // null = not tried yet, true/false = result
function ensureConfigured() {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) {
    // Not an error: a dev box or preview deploy without keys simply doesn't send pushes (the bell still keeps them).
    console.warn("[push] VAPID keys not set -- push notifications are disabled");
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, pub, priv);
    configured = true;
  } catch (e) {
    console.error("[push] invalid VAPID configuration:", e.message);
    configured = false;
  }
  return configured;
}

/**
 * The people a notice is for, with what decides their words and whether it's pushed: their time zone
 * (kept from their phone), their switches, Couch chat's choice (this couch's own, when `couchId` is the chat's couch and they've
 * set one: settings Round 1, A9), what they've turned off for this season's show, whether they've muted that show (A6), and whether
 * they've turned everything off until morning.
 */
async function readersOf(db, ids, seasonId, couchId) {
  const { rows } = await db.query(
    `SELECT u.id AS user_id, s.tz, p.disabled, p.chat,
            CASE WHEN $2::uuid IS NULL THEN NULL ELSE p.shows -> (SELECT show_id::text FROM show_seasons WHERE id = $2::uuid) END AS show_off,
            CASE WHEN $2::uuid IS NULL THEN NULL ELSE p.muted ->> (SELECT show_id::text FROM show_seasons WHERE id = $2::uuid) END AS muted,
            p.muted ->> 'all' AS paused,
            CASE WHEN $3::uuid IS NULL THEN NULL ELSE (SELECT cm.chat_notify FROM couch_members cm WHERE cm.couch_id = $3::uuid AND cm.user_id = u.id) END AS couch_chat
       FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id LEFT JOIN notification_prefs p ON p.user_id = u.id
      WHERE u.id = ANY($1::text[])`,
    [ids, seasonId || null, couchId || null]
  );
  const byId = new Map(rows.map((r) => [r.user_id, r]));
  return ids
    .filter((id) => byId.has(id))
    .map((id) => {
      const r = byId.get(id);
      return {
        userId: id,
        tz: r.tz || null,
        chat: r.couch_chat === "all" || r.couch_chat === "quiet" || r.couch_chat === "off" ? r.couch_chat : chatMode(r.disabled, r.chat),
        disabled: r.disabled || {},
        showOff: Array.isArray(r.show_off) ? r.show_off : [],
        muted: mutedNow(r.muted),
        paused: mutedNow(r.paused),
      };
    });
}

/**
 * Keeps a notice in the reader's bell. False when its key is there already (it was told before: nothing more to do, the push
 * included). Rows older than 30 days go in the same statement, so the list never needs a job to tidy it. `words.fold` (BACKLOG
 * 471): a notice that gathers (three friends joining one game): its key's row takes the new words and comes up as new, pushed
 * again under the same tag, so the phone and the bell keep one notice, never three.
 */
async function keep(db, userId, type, words, seasonId) {
  const { rows } = await db.query(
    `WITH gone AS (DELETE FROM notifications WHERE user_id = $1 AND created_at < now() - interval '30 days')
     INSERT INTO notifications (user_id, type, key, season_id, title, body, link, spoils, safe)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (user_id, key) WHERE key IS NOT NULL DO ${words.fold ? "UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, link = EXCLUDED.link, created_at = now()" : "NOTHING"} RETURNING id`,
    [
      userId,
      type,
      words.key || null,
      words.seasonId || seasonId || null,
      words.title,
      words.body,
      words.next || "/home",
      Number.isInteger(words.spoils) ? words.spoils : null,
      words.safe ? JSON.stringify(words.safe) : null,
    ]
  );
  return rows.length > 0;
}

// A loopback push service in development (scripts/dev-test/fake-push.js): web-push only speaks https, so a dev server sends
// the same encrypted, signed request over plain http to 127.0.0.1. Never in production.
function loopback(endpoint) {
  if (process.env.NODE_ENV === "production") return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
  } catch {
    return false;
  }
}

function postPlain(details) {
  return new Promise((resolve, reject) => {
    const u = new URL(details.endpoint);
    const req = http.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: details.method, headers: details.headers }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => (res.statusCode >= 200 && res.statusCode < 300 ? resolve() : reject(Object.assign(new Error(`push service ${res.statusCode}`), { statusCode: res.statusCode, body }))));
    });
    req.on("error", reject);
    req.end(details.body);
  });
}

// A push service's own words for "this sign-up was made with another key": Google's, Apple's, Mozilla's. It'll never take one of ours
// again, and the phone signs itself up anew when it's next opened (lib/push-client.ts).
const OTHER_KEY = /do not correspond to the credentials used to create the subscription|VapidPkHashMismatch|key.{0,20}mismatch|mismatch.{0,20}key/i;

/** Whether a refused send says the phone's sign-up is gone for good: 404 and 410 (the app's gone, permission taken back), and a 403
 *  for another key. Any other 403 (a token of ours it won't have) is ours to put right, and no phone is forgotten for it. */
function goneForGood(e) {
  if (!e) return false;
  return e.statusCode === 404 || e.statusCode === 410 || (e.statusCode === 403 && OTHER_KEY.test(String(e.body || "")));
}

async function deliver(sub, payload, options) {
  const subscription = { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
  if (loopback(sub.endpoint)) return postPlain(webpush.generateRequestDetails(subscription, payload, options));
  return webpush.sendNotification(subscription, payload, options);
}

// Sends one notification of `type` to each of `userIds`: worded for each (`message`, or `message(reader)` -> words or null for
// nobody), kept in each one's bell, and pushed to every device of everyone whose switches let it through.
//
// Words: { title, body, next (the page it opens), tag (collapses repeats on a device: a second "your turn"
// replaces the first), key (once per person: a notice with a key someone already has is neither kept nor pushed again),
// seasonId, spoils + safe (the episode the words give away, and the words for someone not past it: the bell reads rows back
// through the guard), anyOf (any of these types on is enough to push) }.
//
// opts: { seasonId (whose show's switches apply), couchId (a chat's couch, whose own chat choice applies), bell: false (push
// only: chat), push: false (the bell only, no push: a quiet notice, like a show call research corrected), ignorePrefs (the "send test notification" button, which has to work even for someone who has switched every real
// type off; nothing kept) }.
//
// Every push carries `settings`, where its Notification settings button (public/sw.js, on phones that show buttons) opens: a
// show's push, that show's Notifications; anything else, Your settings' Notifications (settings Round 1).
//
// Resolves to { sent, removed, kept } for tests/logging; never rejects.
// An award show's one night is "the show" wherever an episode's named (show-words.ts nightLabel): with its capital where a title or a body opens on it.
const opened = (t) => (typeof t === 'string' ? t.replace(/(^|[.!?] |· )the show\b/g, '$1The show') : t);
const opensWell = (w) => ({ ...w, title: opened(w.title), body: opened(w.body), ...(w.safe ? { safe: { ...w.safe, title: opened(w.safe.title), body: opened(w.safe.body) } } : {}) });

/** Where a push's Notification settings button opens: the show's own Notifications, else Your settings' Notifications. */
function settingsFor(seasonId) {
  return seasonId ? `/show/${seasonId}/tonight?notify=1` : "/settings?page=notifications";
}

async function sendPush(pool, userIds, type, message, opts) {
  const o = opts || {};
  const result = { sent: 0, removed: 0, kept: 0 };
  try {
    if (!TYPE_IDS.has(type)) throw new Error(`unknown notification type "${type}"`);
    const ids = [...new Set((userIds || []).filter(Boolean))];
    if (!ids.length) return result;
    const readers = await readersOf(pool, ids, o.seasonId, o.couchId);
    const out = [];
    for (const reader of readers) {
      let words;
      try {
        words = typeof message === "function" ? await message(reader) : message;
      } catch (e) {
        console.error(`[push] ${type} words for ${process.env.GITHUB_ACTIONS ? "somebody" : reader.userId} failed:`, e && e.message);
        continue;
      }
      if (!words) continue;
      words = opensWell(words);
      if (!o.ignorePrefs && o.bell !== false && type !== "chat") {
        if (!(await keep(pool, reader.userId, type, words, o.seasonId))) continue;
        result.kept++;
      }
      if (o.push === false || words.bellOnly) continue;
      if (!o.ignorePrefs) {
        if (!pushAllowed(type, reader.disabled, reader.showOff, words.anyOf, { muted: reader.muted, paused: reader.paused, chat: type === "chat" ? reader.chat : null })) continue;
      }
      out.push({ reader, words });
    }
    if (!out.length || !ensureConfigured()) return result;

    const { rows } = await pool.query("SELECT id, user_id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ANY($1::text[])", [
      out.map((x) => x.reader.userId),
    ]);
    if (!rows.length) return result;
    const byUser = new Map(out.map((x) => [x.reader.userId, x]));

    await Promise.all(
      rows.map(async (sub) => {
        const { words } = byUser.get(sub.user_id);
        // `pushSafe` (a sports game's held result, sports/game-pushes.ts): the phone gets the safe words; the bell keeps both.
        // `push`: one line for several (sports/bell-fold.ts foldPushes), said and opened instead of its own.
        const said = words.push || (words.pushSafe && words.safe ? words.safe : words);
        const payload = JSON.stringify({
          title: said.title,
          body: said.body,
          url: (words.push && words.push.next) || words.next || "/home",
          tag: words.tag || type,
          // Takes the place of the one before it on the phone without buzzing again (public/sw.js): an alert that grew.
          ...(words.quiet ? { quiet: true } : {}),
          settings: settingsFor(words.seasonId || o.seasonId),
        });
        try {
          // A day is plenty: "it's your turn" delivered two days late is noise, not news. Somebody's here, an hour.
          await deliver(sub, payload, { TTL: type === "arrival" ? 60 * 60 : 60 * 60 * 24, urgency: type === "draftTurn" ? "high" : "normal" });
          result.sent++;
          await pool.query("UPDATE push_subscriptions SET last_success_at=now() WHERE id=$1", [sub.id]).catch(() => {});
        } catch (e) {
          // Gone for good (goneForGood): delete it so future pushes stop paying for a guaranteed failure. Anything else (5xx,
          // network) is transient -- keep the row and try again next time.
          if (goneForGood(e)) {
            await pool.query("DELETE FROM push_subscriptions WHERE id=$1", [sub.id]).catch(() => {});
            result.removed++;
          } else {
            console.warn(`[push] send failed (${e && e.statusCode}):`, e && e.message, String((e && e.body) || "").replace(/\s+/g, " ").slice(0, 200));
          }
        }
      })
    );
  } catch (e) {
    console.error("[push] sendPush failed:", e && e.message);
  }
  return result;
}

// Test hook: lets a unit test swap in a fake web-push and reset the configured-once flag.
function _setWebPushForTests(fake) {
  Object.assign(webpush, fake);
  configured = null;
}

module.exports = { sendPush, TYPE_IDS, momentOf, loopback, _setWebPushForTests };
