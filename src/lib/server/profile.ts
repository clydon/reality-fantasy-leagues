import { isAPIError } from "better-auth/api";
import StateLogic from "@/lib/game/state-logic.js";
import { auth } from "@/lib/auth";
import { realEmail } from "@/lib/no-email";
import { isPaletteColour, paletteColour } from "@/lib/people";
import { choiceOf, isFaceChoice, resolveNear } from "@/lib/faces";
import { HOME_CHOICES, keptAs } from "@/lib/hub/whose";
import { sharingFrom, SHARE_SWITCHES, type ShareSwitch, type Sharing } from "@/lib/sharing";
import type { OwnSwitches } from "@/lib/sports/hide";
import { USERNAME_RULE } from "@/lib/usernames";
import { isName, NO_NAME, usernamesFor } from "@/new/way-in";
import { personName } from "./person-name";
import { isImpersonating, isSuperAdminUser, type Session, type SessionUser } from "./auth-helpers";
import { pool, HttpError, withLeagueLock } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { leagueStates } from "./league-states";
import { sharingOf } from "./guard";
import { inNight, quickOf } from "./said";
import { googleOn } from "./way-in";
import { facesNear } from "./own-face";
import { readNotify, saveNotify, type NotifySettings } from "./notify-prefs";
import { SEASON_TAIL_SQL, seasonTail } from "@/lib/game/season-name.js";
import { ownOf, ownSwitches } from "./sports/score-switch";

// Your profile and your account settings in the new design (docs/PLAN-new-design.md step 15 part 1; the mock's settings.js;
// settings Round 1): your name, colour and picture, When results show, and what your account signs in with; and What
// your couch sees (step 15 part 3: the four switches, src/lib/sharing.ts, and what they let out of you, in your own words).
// user_settings.theme (Appearance, part 4) is no longer read or written: everybody has Night (the user, 2026-12-23).
//
// One name: your username is the name your couch sees (the way in says so), and saving a new one renames your seat in every
// league you play (classic's tables and the new design's then agree) and signs your old messages with it. One face: your
// colour (src/lib/people.ts PALETTE) and your picture (user_pictures, migration 0135), which the couches' people carry on the
// home read; the picture itself is read only through GET /api/people/[id]/picture, by someone on a couch with you.

export interface Profile {
  /** The name you gave, whose first word everybody sees (person-name.ts); your username where there's none. */
  name: string;
  /** The colour you chose (a PALETTE hex), else null: your face's colour comes from your id. */
  colour: string | null;
  /** Your picture's version (when it was saved, ms), else null. */
  picture: number | null;
  /** Your face (src/lib/faces.ts, BACKLOG 600): null for your default animal, "initial", or one of the animals (a choice from
   *  before release 1.3 reads as null: choiceOf). */
  face: string | null;
  /** Your face as your couches see it (release 1.3): your default resolved to an animal, one each across your couches. */
  drawn: string;
  /** The animal your default would be (the picker's Original): your id's, or the next free one near you. */
  original: string;
  /** The animals someone else on one of your couches wears (picked or by default), with whose (the picker shows them taken). */
  taken: { face: string; userId: string; name: string }[];
  /** Results wait for you to reveal them (user_settings.show_results_immediately turned round). */
  hideScores: boolean;
  /** Sports scores too (user_settings.hide_sports_scores, U1's sports slice): a sports game that's begun says only when it started
   *  until you show it. On by default since 2026-12-07 (the spoiler shield, BACKLOG 427: held for everyone; Settings turns it off). */
  hideSportsScores: boolean;
  /** Your own switches on a league, a team's season or one game (a season's options, Scores), which go before it: hide.ts scoreWaits. */
  ownScores: OwnSwitches;
  /** Swearing in Reddit's comments shown as written (user_settings.reddit_swearing, 0463); false masks it, the default. */
  redditSwearing: boolean;
  /** Cast members' and players' names covered in Reddit's comments, a tap showing each (user_settings.reddit_names_hidden, 0485); off
   *  by default. */
  redditNamesHidden: boolean;
  /** "Survivor 49": the first season you played, for the me card's "since". */
  since: string | null;
  /** What we notify you about (step 15 part 2): each moment on or off, and Couch chat's choice. */
  notify: NotifySettings;
  /** What your couch sees (step 15 part 3): the four switches, and a line each on what one lets out ("alex is up to Episode 4 of
   *  Survivor 51"), from your own shows, episode GIFs and reactions where you have any (only shows you follow openly). */
  sharing: { on: Sharing; lines: Record<ShareSwitch, string> };
  account: {
    username: string | null;
    /** Your real email (never a username-only account's stand-in). */
    email: string | null;
    /** You sign in with a password (so Change password makes sense). */
    password: boolean;
    /** Google sign-in: whether it's set up here, and whether your account is linked to a Google one. */
    google: { available: boolean; linked: boolean };
  };
}

/** Your profile and settings (GET /api/me/profile). */
export async function readProfile(user: SessionUser): Promise<Profile> {
  const [{ rows }, { rows: first }, notify, near] = await Promise.all([
    pool.query(
      `SELECT u.username, u.name, u.email, s.colour, s.face, COALESCE(s.show_results_immediately, false) AS immediate, COALESCE(s.hide_sports_scores, true) AS sports_hidden, ${ownSwitches("u.id")} AS own_scores, COALESCE(s.reddit_swearing, false) AS reddit_swearing, COALESCE(s.reddit_names_hidden, false) AS reddit_names_hidden,
              (EXTRACT(EPOCH FROM p.updated_at) * 1000)::bigint AS picture,
              EXISTS (SELECT 1 FROM account a WHERE a."userId" = u.id AND a."providerId" = 'credential') AS password,
              EXISTS (SELECT 1 FROM account a WHERE a."userId" = u.id AND a."providerId" = 'google') AS google
         FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id LEFT JOIN user_pictures p ON p.user_id = u.id
        WHERE u.id = $1`,
      [user.id]
    ),
    pool.query(
      `SELECT s.name, ss.season_number, ss.called FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
        WHERE m.user_id = $1 AND l.solo IS NULL AND l.deleted_at IS NULL
        ORDER BY ss.premiere_date NULLS LAST, ss.season_number LIMIT 1`,
      [user.id]
    ),
    readNotify(user.id, isSuperAdminUser(user)),
    facesNear(user.id),
  ]);
  // Every animal someone else on your couches wears, picked or by default (one each: lib/faces.ts resolveNear; anybody only passing gives way to you).
  const taken = [...near.drawn].filter(([id, f]) => id !== user.id && f !== "initial" && !near.passing.has(id)).map(([id, face]) => ({ face, userId: id, name: near.names.get(id) ?? "" }));
  // As you'd be drawn if you'd never picked.
  const unpicked = (passing: boolean) => [...near.raw].filter(([id]) => near.passing.has(id) === passing).map(([id, face]) => ({ id, face: id === user.id ? null : face }));
  const r = rows[0];
  if (!r) throw new HttpError(404, "No such account");
  const name = (r.name as string | null)?.trim() || (r.username as string);
  return {
    name,
    colour: paletteColour(r.colour),
    picture: r.picture == null ? null : Number(r.picture),
    face: choiceOf(r.face),
    drawn: near.drawn.get(user.id) ?? "initial",
    original: resolveNear(unpicked(false), unpicked(true)).get(user.id) ?? "initial",
    taken,
    hideScores: !r.immediate,
    hideSportsScores: !!r.sports_hidden,
    ownScores: ownOf(r.own_scores),
    redditSwearing: !!r.reddit_swearing,
    redditNamesHidden: !!r.reddit_names_hidden,
    since: first[0] ? `${(first[0].name as string).replace(/^The /, "")}${seasonTail({ seasonNumber: first[0].season_number, seasonCalled: first[0].called })}` : null,
    notify,
    sharing: { on: (await sharingOf([user.id])).get(user.id)!, lines: await sharingLines(user.id, personName({ name })) },
    account: {
      username: (r.username as string | null) ?? null,
      email: realEmail(r.email as string) ?? null,
      password: !!r.password,
      google: { available: googleOn(), linked: !!r.google },
    },
  };
}

/**
 * What each switch of What your couch sees lets out of you, as someone on your couch would read it: from the show you follow openly
 * that you moved along most lately, your latest episode GIF and the show you reacted on most (only shows you follow openly: a show you
 * watch privately is never shared). Where you have none, what it would share.
 */
async function sharingLines(userId: string, name: string): Promise<Record<ShareSwitch, string>> {
  const { rows } = await pool.query(
    `WITH open AS (
       SELECT f.season_id, f.seen_through, f.updated_at, ss.episode_count,
              regexp_replace(regexp_replace(s.name, '^The ', ''), '\\s*\\([^)]*\\)\\s*$', '') || ${SEASON_TAIL_SQL} AS label
         FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
        WHERE f.user_id = $1 AND f.following AND NOT f.private
     )
     SELECT (SELECT row_to_json(x) FROM (SELECT label, seen_through AS seen, episode_count AS count FROM open WHERE seen_through > 0
               ORDER BY updated_at DESC LIMIT 1) x) AS "where",
            (SELECT label FROM open ORDER BY updated_at DESC LIMIT 1) AS now,
            (SELECT row_to_json(x) FROM (SELECT o.label, g.episode FROM episode_gifs g JOIN open o ON o.season_id = g.season_id
               WHERE g.user_id = $1 ORDER BY g.updated_at DESC LIMIT 1) x) AS gif,
            (SELECT row_to_json(x) FROM (SELECT o.label, count(*)::int AS n
               FROM (SELECT c.season_id FROM chat_messages c WHERE c.user_id = $1 AND ${inNight("c")}
                     UNION ALL SELECT q.season_id FROM watch_reactions q WHERE q.user_id = $1 AND ${quickOf("q")}) w
               JOIN open o ON o.season_id = w.season_id GROUP BY o.label ORDER BY n DESC, o.label LIMIT 1) x) AS reacted`,
    [userId]
  );
  const x = rows[0] ?? {};
  const where = x.where as { label: string; seen: number; count: number | null } | null;
  const gif = x.gif as { label: string; episode: number } | null;
  const reacted = x.reacted as { label: string; n: number } | null;
  const lines: Record<ShareSwitch, string> = {
    where: where
      ? where.count && where.seen >= where.count
        ? `${name} has watched all of ${where.label}`
        : `${name} has watched through Ep ${where.seen} of ${where.label}`
      : `What ${name} watches, and how far ${name} has watched`,
    now: x.now ? `${name} is watching ${x.now} now` : `When ${name} is watching along`,
    gifs: gif ? `${name}'s GIF for ${gif.label} Episode ${gif.episode}` : `${name}'s episode GIFs`,
    reactions: reacted ? `${name} left ${reacted.n} ${reacted.n === 1 ? "reaction" : "reactions"} on ${reacted.label}` : `${name}'s watch along reactions`,
  };
  return Object.fromEntries(SHARE_SWITCHES.map((k) => [k, lines[k]])) as Record<ShareSwitch, string>;
}

/** The site admin acting as you (the desk's Act as them), else null. */
function actingBy(session: Session): string | null {
  const by = (session.session as { impersonatedBy?: string | null }).impersonatedBy;
  return by ? String(by) : null;
}

/**
 * Someone viewing the app as you (a site admin's Act as them) can change what your couch sees of you: your name, face, colour and
 * picture (`couchSees`; the user, 2026-12-21: "I should be able to change Andrews photo"), each a line in your desk History as the
 * hour's start and end are. Your settings and notifications stay yours.
 */
function mayChange(session: Session, couchSees = false) {
  if (isImpersonating(session) && !couchSees) throw new HttpError(403, "You're viewing as someone. Their settings are theirs to change.");
}

/** A change made while acting as you, in your desk History (desk.ts logDesk: imported here only when someone acts). */
async function logActing(session: Session, action: string, text: string): Promise<void> {
  const by = actingBy(session);
  if (!by) return;
  const { logDesk } = await import("./desk");
  await logDesk(pool, { entity: "person", entityId: session.user.id, action, text: `${text} · while acting as them`, userId: by });
}

/**
 * Your colour, When results show, a notification moment or Privacy (PUT /api/me/profile). Only what's sent changes;
 * null colour goes back to the one your id picks. `sharing`: { where } (settings Round 1's one switch, which also sets When I'm
 * watching: C6), or classic's { preset } and switches. Your AI for results went in Round 1 (C8).
 */
export async function saveSettings(
  session: Session,
  body: { colour?: unknown; face?: unknown; hideScores?: unknown; hideSportsScores?: unknown; redditSwearing?: unknown; redditNamesHidden?: unknown; notify?: unknown; sharing?: unknown; hubCouch?: unknown }
): Promise<void> {
  mayChange(session, Object.keys(body).every((k) => k === "colour" || k === "face"));
  if (body.notify !== undefined) {
    if (!body.notify || typeof body.notify !== "object") throw new HttpError(400, "notify: { moment, on }, { chat } or { pause }");
    await saveNotify(session.user.id, body.notify as { moment?: unknown; on?: unknown; chat?: unknown; pause?: unknown }, isSuperAdminUser(session.user));
    if (Object.keys(body).length === 1) return;
  }
  const sets: string[] = [];
  const args: unknown[] = [session.user.id];
  if ("colour" in body) {
    if (body.colour !== null && !isPaletteColour(body.colour)) throw new HttpError(400, "Pick one of the colours");
    args.push(body.colour);
    sets.push(`colour = $${args.length}`);
  }
  if ("face" in body) {
    if (!isFaceChoice(body.face)) throw new HttpError(400, "Pick one of the faces, or your initial");
    // One animal each on a couch (BACKLOG 600; release 1.3): one someone else on one of your couches wears, picked or by default, is
    // theirs.
    if (typeof body.face === "string" && body.face !== "initial") {
      const near = await facesNear(session.user.id);
      const theirs = [...near.drawn].find(([id, f]) => id !== session.user.id && f === body.face && !near.passing.has(id));
      if (theirs) throw new HttpError(409, `${near.names.get(theirs[0]) ?? "Someone"} wears that face on your couch. Pick another.`);
    }
    args.push(body.face);
    sets.push(`face = $${args.length}`);
    // Your face is the one you picked: a picture you'd uploaded goes (the picker says so before you save).
    await pool.query("DELETE FROM user_pictures WHERE user_id = $1", [session.user.id]);
  }
  if ("hideScores" in body) {
    if (typeof body.hideScores !== "boolean") throw new HttpError(400, "hideScores must be true or false");
    args.push(!body.hideScores);
    sets.push(`show_results_immediately = $${args.length}`);
  }
  if ("hideSportsScores" in body) {
    if (typeof body.hideSportsScores !== "boolean") throw new HttpError(400, "hideSportsScores must be true or false");
    args.push(body.hideSportsScores);
    sets.push(`hide_sports_scores = $${args.length}`);
  }
  if ("redditSwearing" in body) {
    if (typeof body.redditSwearing !== "boolean") throw new HttpError(400, "redditSwearing must be true or false");
    args.push(body.redditSwearing);
    sets.push(`reddit_swearing = $${args.length}`);
  }
  if ("redditNamesHidden" in body) {
    if (typeof body.redditNamesHidden !== "boolean") throw new HttpError(400, "redditNamesHidden must be true or false");
    args.push(body.redditNamesHidden);
    sets.push(`reddit_names_hidden = $${args.length}`);
  }
  if ("hubCouch" in body) {
    // Which couch the hub shows (settings Round 2, C25): one you're on.
    const id = body.hubCouch;
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "hubCouch must be a couch");
    const { rows } = await pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [id, session.user.id]);
    if (!rows.length) throw new HttpError(403, "You're not on that couch");
    args.push(id);
    sets.push(`hub_couch = $${args.length}`);
  }
  if ("hub" in body) {
    // Which Home they've asked for (lib/hub/whose.ts). An app opened before everybody had the new one says off as null.
    if (body.hub !== null && !HOME_CHOICES.includes(body.hub as never)) throw new HttpError(400, "hub must be channels or today");
    args.push(body.hub ?? keptAs(false));
    sets.push(`hub = $${args.length}`);
  }
  if ("sharing" in body) {
    const next = sharingFrom(body.sharing, (await sharingOf([session.user.id])).get(session.user.id)!);
    if (!next) throw new HttpError(400, "sharing: { preset: all, games or min } or any of where, now, gifs, reactions as true or false");
    // One switch since Round 1 (C6): how far you've watched carries when you're watching with it.
    if ("where" in (body.sharing as object)) next.now = next.where;
    for (const k of SHARE_SWITCHES) {
      args.push(next[k]);
      sets.push(`share_${k} = $${args.length}`);
    }
  }
  if (!sets.length) throw new HttpError(400, "Nothing to change");
  // A first row gets the column defaults for whatever isn't sent (classic's /api/me/settings writes the same row).
  await pool.query("INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [session.user.id]);
  await pool.query(`UPDATE user_settings SET ${sets.join(", ")}, updated_at = now() WHERE user_id = $1`, args);
  if ("face" in body) await logActing(session, "face", "Changed their face");
  if ("colour" in body) await logActing(session, "colour", "Changed their colour");
}

/** Better Auth's words for a username it refuses, in ours (the way in's, welcome/account.tsx authError). */
function nameRefused(code: string | undefined, message: string | undefined): string {
  switch (code) {
    case "USERNAME_IS_ALREADY_TAKEN":
      return "That name's taken. Try another.";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "INVALID_USERNAME":
      return USERNAME_RULE;
    default:
      return message || "Couldn't save that name.";
  }
}

/**
 * Your new name (PUT /api/me/profile { name, username }), as short as you like: Mo's Mo, as sign-up has it. `username`: what you'd sign in with, made from it
 * and said on the button (way-in.ts usernamesFor), through Better Auth (its username plugin checks it as sign-up does: 3 to 30 letters, numbers, underscores
 * or dots, not taken: 409). Then your seat in every league you play is renamed to it (where no one else in that league has that name already) and your
 * messages signed with it. Answers the name as kept.
 */
export async function rename(req: Request, session: Session, raw: unknown, as?: unknown): Promise<string> {
  mayChange(session, true);
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, 30) : "";
  if (!name) throw new HttpError(400, "Your name can't be empty");
  if (!isName(name)) throw new HttpError(400, NO_NAME);
  // Acting as you, it's the desk's Name and email (checked as sign-up checks it, in your History with its Undo): the desk's rule for a
  // site admin renaming someone, the same from their page or from inside their hour.
  const by = actingBy(session);
  if (by) {
    const theirs = name.toLowerCase();
    if (theirs === (session.user as { username?: string | null }).username) return theirs;
    const { saveAccount } = await import("./desk-person-actions");
    return (await saveAccount({ id: by } as SessionUser, session.user.id, { name: theirs }, " · while acting as them")).name;
  }
  const user = session.user as SessionUser & { username?: string | null };
  const username = typeof as === "string" ? as.trim().toLowerCase() : usernamesFor(name, "owl")[0];
  if (username !== user.username || name !== user.name) {
    try {
      await auth.api.updateUser({ body: (username === user.username ? { name } : { username, displayUsername: username, name }) as Record<string, string>, headers: req.headers });
    } catch (e) {
      if (isAPIError(e)) {
        const b = e.body as { code?: string; message?: string } | undefined;
        throw new HttpError(b?.code === "USERNAME_IS_ALREADY_TAKEN" ? 409 : 400, nameRefused(b?.code, b?.message ?? e.message));
      }
      throw e;
    }
  }
  await renameEverywhere(user.id, personName({ name }));
  return name;
}

/** A new name reaching everything that carries it: their seat in each league they play, and the messages they wrote. */
export async function renameEverywhere(userId: string, name: string): Promise<void> {
  await renameSeats(userId, name);
  await pool.query("UPDATE chat_messages SET author_name = $2 WHERE user_id = $1 AND type = 'message' AND author_name IS DISTINCT FROM $2", [userId, name]);
}

/**
 * Your seat in each league you play takes your name: only where it differs, and not where someone else in that league already
 * goes by it (a seat whoever runs the game named, a computer player). Each is a league write like any (withLeagueLock); a
 * league that can't be written keeps the old name, said in the log. A team you share with someone (step A10 part 4b) keeps its
 * name: it's theirs too.
 */
export async function renameSeats(userId: string, name: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT m.league_id, m.player_id FROM league_memberships m
      WHERE m.user_id = $1 AND m.player_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM league_memberships o WHERE o.league_id = m.league_id AND o.player_id = m.player_id AND o.user_id <> m.user_id)`,
    [userId]
  );
  const states = await leagueStates(rows.map((r) => r.league_id as string));
  const same = (a: string | undefined) => (a ?? "").trim().toLowerCase() === name.toLowerCase();
  let renamed = 0;
  for (const r of rows) {
    const state = states.get(r.league_id);
    const seat = state?.players.find((p) => p.id === r.player_id);
    if (!state || !seat || seat.name === name || state.players.some((p) => p.id !== r.player_id && same(p.name))) continue;
    try {
      await withLeagueLock(r.league_id, (s) => {
        if (!s.players.some((p) => p.id !== r.player_id && same(p.name))) StateLogic.updatePlayer(s, r.player_id, "name", name);
      });
      renamed++;
    } catch (e) {
      console.error(`[profile] renaming a seat in league ${r.league_id}:`, e);
    }
  }
  return renamed;
}

const PICTURE_TYPES = ["image/jpeg", "image/webp", "image/png"];
export const PICTURE_MAX = 100 * 1024;

/** Your picture (PUT /api/me/picture, the image itself as the body): made small in the browser; refused over 100 KB. */
export async function savePicture(session: Session, type: string | null, bytes: ArrayBuffer): Promise<number> {
  mayChange(session, true);
  const kind = (type ?? "").split(";")[0].trim();
  if (!PICTURE_TYPES.includes(kind)) throw new HttpError(415, "A picture is a JPEG, WebP or PNG");
  if (!bytes.byteLength) throw new HttpError(400, "No picture came through");
  if (bytes.byteLength > PICTURE_MAX) throw new HttpError(413, "That picture is too big. Try another.");
  const { rows } = await pool.query(
    `INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (user_id) DO UPDATE SET picture = $2, type = $3, updated_at = now()
     RETURNING (EXTRACT(EPOCH FROM updated_at) * 1000)::bigint AS v`,
    [session.user.id, Buffer.from(bytes), kind]
  );
  await logActing(session, "picture", "Put up a picture for them");
  return Number(rows[0].v);
}

export async function removePicture(session: Session): Promise<void> {
  mayChange(session, true);
  const { rowCount } = await pool.query("DELETE FROM user_pictures WHERE user_id = $1", [session.user.id]);
  if (rowCount) await logActing(session, "picture", "Took their picture down");
}

/** Someone's picture, for a viewer on a couch with them (or themselves, or a site admin); null when there's none to show. */
export async function pictureOf(viewer: SessionUser, userId: string): Promise<{ bytes: Buffer; type: string } | null> {
  const { rows } = await pool.query(
    `SELECT p.picture, p.type FROM user_pictures p
      WHERE p.user_id = $1
        AND ($1 = $2 OR $3 OR EXISTS (SELECT 1 FROM couch_members a JOIN couch_members b ON b.couch_id = a.couch_id WHERE a.user_id = $2 AND b.user_id = $1))`,
    [userId, viewer.id, isSuperAdminUser(viewer)]
  );
  return rows[0] ? { bytes: rows[0].picture as Buffer, type: rows[0].type as string } : null;
}
