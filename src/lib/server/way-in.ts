import { dayPoint } from "@/lib/game/day-only";
import { personName } from "./person-name";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { inAppBrowser } from "@/lib/in-app-browser";
import { realEmail } from "@/lib/no-email";
import { signupModeOf, type SignupMode } from "@/lib/signups";
import { choiceOf } from "@/lib/faces";
import { isPaletteColour } from "@/lib/people";
import { frameFor, framedUrl, UNFRAMED } from "@/lib/art-frame";
import { isApprovedUser, isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { cardArtSql, framedHeader } from "./art-sql";
import { pool, HttpError } from "./db";
import { setFollow } from "./follows";
import { roomsAddress } from "./lobbies";
import { addShow } from "./add-show";
import { setLeagueFollow, setTeamFollow } from "./sports/team-follows";
import type { SportsProvider } from "./sports/types";
import { shelfOf, type Shelf } from "@/lib/shelf";
import { latestAired, seasonSchedules, upNext, type SeasonSchedule } from "./schedule";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";
import { settleFaces } from "./settle-faces";

// The way in (docs/PLAN-new-design.md step 9 part 2; the mock's landing.js): what the landing, first run, sign-in and a
// signed-out invite need from the server. The catalog first run picks from (open signed out: show and season names,
// art, how far each has aired, nothing about any episode), saving first run's shows for a new account, who gets in
// (src/lib/signups.ts), and whether Google sign-in and password emails are set up.

/** Who gets in, as the desk set it. */
export async function signupMode(): Promise<SignupMode> {
  const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = 'signups'");
  return signupModeOf(rows[0]?.value);
}

/** Google sign-in is on once its OAuth app's keys are set (auth.ts makes the provider from the same two). */
export const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/**
 * How a password reset reaches someone: emailed (Resend is set up), written to the server's console (local dev with no
 * key: auth.ts logs the link), or not at all (a deployment with no key).
 */
export function resetBy(): "email" | "console" | "off" {
  if (process.env.RESEND_API_KEY) return "email";
  return process.env.NODE_ENV === "production" ? "off" : "console";
}

export interface WayInMe {
  id: string;
  name: string;
  username: string | null;
  /** Their real email (never a username-only account's stand-in), for "Signed in with Google as ...". */
  email: string | null;
  /** Let in (early access); a site admin always is. */
  approved: boolean;
  /** Made in the last hour: back from Google, it's the account that has just been made there (welcome/you.tsx). */
  justMade: boolean;
}

export interface WayIn {
  me: WayInMe | null;
  google: boolean;
  reset: "email" | "console" | "off";
  signups: SignupMode;
  /** Where the rooms are, which say roughly where a phone is (lib/say-where.ts); null where there are none. */
  rooms: string | null;
}

export function wayInMe(user: SessionUser): WayInMe {
  const u = user as SessionUser & { username?: string | null };
  return {
    id: user.id,
    name: personName({ name: user.name, username: u.username }),
    username: u.username ?? null,
    email: realEmail(user.email),
    approved: isSuperAdminUser(user) || isApprovedUser(user),
    justMade: Date.now() - new Date(user.createdAt).getTime() < 3_600_000,
  };
}

/** For a way-in page's server render: who's here (if anyone), and how they can get in. */
export async function wayIn(): Promise<WayIn> {
  const from = await headers();
  const session = await auth.api.getSession({ headers: from }).catch(() => null);
  return { me: session ? wayInMe(session.user) : null, google: googleOn() && !inAppBrowser(from.get("user-agent")), reset: resetBy(), signups: await signupMode(), rooms: roomsAddress() };
}

// ---------- the catalog ----------

export interface CatalogSeason {
  seasonId: string;
  /** The show's name as people say it: "The Traitors" (a trailing "(US)" or "(US flagship)" dropped). */
  show: string;
  /** "Survivor 51". */
  label: string;
  /** "Season 51", or the season's own name. */
  season: string;
  /** Its number (Where are you's season picker starts from it); null for a season with none. */
  seasonNumber: number | null;
  /** What its network calls it, where that isn't its number (season-name.js). */
  seasonCalled: string | null;
  /** Its cards' art, carrying its framing (src/lib/art-frame.ts). */
  artUrl: string | null;
  /** Where the art's crop centres (its framing's point: shows.art_style), for a plain img. */
  artPosition: string;
  status: "upcoming" | "airing" | "completed";
  premiere: string | null;
  /** The latest episode that has aired (0 before the premiere); null for a finished season whose length isn't known. */
  aired: number | null;
  /** How many it has, when that's known; the next to come, and when the latest came out (Add to my shows says them). */
  total: number | null;
  next: { number: number; airAt: string | null } | null;
  lastAt: string | null;
  /** Its show's wide picture, as Home has it, carrying its framing. */
  wideUrl: string | null;
  /** The weekday it airs on next, in its own time zone ("Wed"). */
  airsOn: string | null;
  /** Which shelf it's offered on before anybody types (lib/shelf.ts): on now, starting soon, just finished. Null: found by searching. */
  shelf: Shelf | null;
  /** Set up as a game (step 10): false is "Not a game yet", a show someone added to follow. */
  ready: boolean;
  /** An admin set the show up (shows.created_by NULL), rather than someone adding it. */
  curated: boolean;
  /** Its TVmaze id, when it came from (or was matched to) the TV listings: Add a show leaves that listing out. */
  tvmazeId: number | null;
  /** Where it airs and from which country, from its listing: two shows with one name told apart. */
  network: string | null;
  country: string | null;
}

/** A show's name as people say it: a trailing parenthetical ("(US)", "(American edition)") dropped. */
export const plainShow = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;

/**
 * Every season someone can follow (first run, Add a show): every show's seasons, the curated ones (an admin set them up)
 * and those someone added (step 10: from the TV listings or by name, "Not a game yet" until someone makes them one). On
 * now or coming up first, then the rest newest first. Every one that's a game and is on
 * now, starting soon or just over is on a shelf (lib/shelf.ts), whoever added it: a curated show, or one the TV listings know.
 */
/** When its last episode aired, once its schedule says. */
const endedAt = (schedule: SeasonSchedule | undefined): string | null => {
  const at = (schedule?.episodes ?? []).map((e) => e.airAt).filter((a): a is string => !!a).sort();
  return at[at.length - 1] ?? null;
};

export async function catalog(now = new Date()): Promise<CatalogSeason[]> {
  const { rows } = await pool.query(
    `SELECT ss.id, ss.season_number, ss.called, ss.name, ss.status, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere, to_char(ss.finale_date, 'YYYY-MM-DD') AS finale, s.kind,
            s.name AS show_name, ${cardArtSql()} AS art_url, s.art_url AS own_art, s.art_style, CASE WHEN s.art_off THEN NULL ELSE s.backdrop_url END AS backdrop_url, s.backdrop_style, s.created_by IS NULL AS curated, s.set_up_at IS NOT NULL AS ready, s.tvmaze_id,
            s.listing->>'network' AS network, s.listing->>'country' AS country
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.archived = false`
  );
  const schedules = await seasonSchedules(rows.map((r) => r.id as string), now);
  const list: CatalogSeason[] = rows.map((r) => {
    const schedule = schedules.get(r.id);
    const show = plainShow(r.show_name);
    const done = r.status === "completed";
    const aired = latestAired(schedule, now);
    const next = done ? null : upNext(schedule, now);
    const coming = done ? undefined : schedule?.episodes.find((e) => e.airAt && Date.parse(e.airAt) > now.getTime());
    const framed = frameFor(r.art_style, r.art_url, r.own_art);
    const frame = framed ?? UNFRAMED.cards;
    return {
      seasonId: r.id,
      show,
      label: `${show}${seasonTail({ seasonNumber: r.season_number, seasonCalled: r.called })}`,
      season: r.called ? seasonWord({ seasonNumber: r.season_number, seasonCalled: r.called }) : r.name && !/^\s*$/.test(r.name) && !r.name.startsWith(r.show_name) ? r.name : `Season ${r.season_number}`,
      seasonNumber: r.season_number ?? null,
      seasonCalled: r.called ?? null,
      artUrl: framedUrl(r.art_url || null, framed),
      artPosition: `${frame.x}% ${frame.y}%`,
      status: r.status,
      premiere: r.premiere,
      aired: done ? (aired || schedule?.episodeCount || schedule?.episodes.length || null) : aired,
      total: schedule?.episodeCount ?? null,
      next: coming ? { number: coming.number, airAt: coming.airAt } : null,
      lastAt: schedule?.episodes.find((e) => e.number === aired)?.airAt ?? null,
      wideUrl: framedHeader(r.backdrop_url, r.backdrop_style),
      airsOn: next?.airAt && schedule ? new Date(dayPoint(Date.parse(next.airAt))).toLocaleDateString("en-US", { weekday: "short", timeZone: schedule.airTz }) : null,
      shelf: (r.curated || r.tvmaze_id != null) && r.ready && r.kind !== "sport" ? shelfOf({ status: r.status, premiere: r.premiere, ended: endedAt(schedule) ?? r.finale }, now.getTime()) : null,
      ready: r.ready,
      curated: r.curated,
      tvmazeId: r.tvmaze_id ?? null,
      network: r.network ?? null,
      country: r.country ?? null,
    };
  });
  const rank = (s: CatalogSeason) => (s.status === "airing" ? 0 : s.status === "upcoming" ? 1 : 2);
  return list.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 0 ? a.show.localeCompare(b.show) : rank(a) === 1 ? (a.premiere ?? "9").localeCompare(b.premiere ?? "9") : (b.premiere ?? "").localeCompare(a.premiere ?? "")) ||
      b.label.localeCompare(a.label)
  );
}

// ---------- saving first run ----------

const MAX_FOLLOWS = 40;

/**
 * First run's shows for a new account (POST /api/me/first-run): each followed openly with where you are. Open to an account
 * still waiting to get in (its own shows are all it saves). A season you already play keeps its mark (it moves with your games' reveals).
 */
/** First run's teams and leagues at most (docs/PLAN-sports-couch.md B3: first run finds teams too, BACKLOG 43). */
const MAX_TEAMS = 20;

export async function saveFirstRun(user: SessionUser, body: { follows?: unknown; teams?: unknown; face?: unknown; colour?: unknown }, listings?: string, sports: { providers?: SportsProvider[] } = {}): Promise<{ saved: number; /** Seasons that aren't a game yet, to be got ready as Add a show's are. */ fresh: string[] }> {
  const follows = Array.isArray(body.follows) ? body.follows : [];
  if (follows.length > MAX_FOLLOWS) throw new HttpError(400, `At most ${MAX_FOLLOWS} shows at once`);
  let saved = 0;
  const fresh: string[] = [];
  for (const f of follows as { seasonId?: unknown; listing?: unknown; name?: unknown; seenThrough?: unknown }[]) {
    const seen = Number.isInteger(f?.seenThrough) && (f.seenThrough as number) >= 0 ? (f.seenThrough as number) : 0;
    // A show first run found in the TV listings, or added by name (step 10): made if it has to be, then followed.
    // By name only once you're let in: a name nobody can check would be one more show in everyone's search.
    const byName = typeof f?.name === "string" && (isSuperAdminUser(user) || isApprovedUser(user));
    if (listings && (f?.listing !== undefined || byName)) {
      try {
        const added = await addShow(user.id, { listing: f.listing, name: f.listing === undefined ? f.name : undefined, seenThrough: seen }, listings);
        if (!added.ready) fresh.push(added.seasonId);
        saved++;
      } catch (e) {
        if (!(e instanceof HttpError)) throw e;
        console.error(`[first-run] ${user.id} couldn't add a show:`, e.message);
      }
      continue;
    }
    if (typeof f?.seasonId !== "string" || !isUuid(f.seasonId)) continue;
    try {
      await setFollow(user.id, f.seasonId, { following: true, seenThrough: seen });
      saved++;
    } catch (e) {
      // You play it (409), or the mark is past what's listed (400): follow it, and the mark stays as it is.
      if (!(e instanceof HttpError) || e.status === 404) continue;
      await setFollow(user.id, f.seasonId, { following: true });
      saved++;
    }
  }
  // Teams and leagues first run picked (B3): followed as Follow does (a team follows its league too). One that's refused is let go.
  const teams = Array.isArray(body.teams) ? body.teams.slice(0, MAX_TEAMS) : [];
  for (const t of teams as { league?: unknown; team?: unknown }[]) {
    try {
      if (t?.team === undefined) await setLeagueFollow(user.id, { league: t?.league, follow: true }, sports);
      else await setTeamFollow(user.id, { league: t?.league, team: t?.team, follow: true }, sports);
      saved++;
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      console.error(`[first-run] ${user.id} couldn't follow a team:`, e.message);
    }
  }
  // Their face and colour, as they made them before there was an account (a waiting account's profile is shut: this is its one way in). An animal, from a page left
  // open, is nobody's now: they're dealt one.
  if (body.face !== undefined && isPaletteColour(body.colour)) {
    await pool.query(
      `INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3, updated_at = now()`,
      [user.id, choiceOf(body.face), body.colour]
    );
    // On a couch by its link already: nobody there loses their face to them.
    await settleFaces(user.id);
  }
  return { saved, fresh };
}

/** An account waiting to get in (early access): not let in, and not stopped from signing in. SQL over "user" aliased `u`. */
export const WAITING = "u.approved = false AND u.banned IS NOT TRUE";

/** Accounts waiting to get in (early access), for the desk's Who gets in. */
export async function waitingCount(): Promise<number> {
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM "user" u WHERE ${WAITING}`);
  return rows[0].n;
}

/** Whether they're on any couch. */
export const onACouch = async (userId: string) => !!(await pool.query("SELECT 1 FROM couch_members WHERE user_id = $1 LIMIT 1", [userId])).rowCount;

/** First run's next question for whoever's here (/start): 1 what they watch, 2 who they are, 3 who with; null when each has its answer. */
export async function nextQuestion(): Promise<1 | 2 | 3 | null> {
  const { me } = await wayIn();
  if (!me) return 1;
  if (!me.username) return 2;
  if (!me.approved) return 3;
  const { rows: [r] } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM show_follows WHERE user_id = $1 AND following) OR EXISTS (SELECT 1 FROM league_memberships WHERE user_id = $1) AS shows,
            EXISTS (SELECT 1 FROM couch_members WHERE user_id = $1) AS couch`,
    [me.id]
  );
  return !r.shows ? 1 : !r.couch ? 3 : null;
}
