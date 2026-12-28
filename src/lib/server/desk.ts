import type { Pool, PoolClient } from "pg";
import { TIEBREAK_AFTER_MS, tiebreakOn } from "@db/bot-research.js";
import { askSwitch } from "./watch-ask";
import { isSuperAdminUser, requireAuth, type SessionUser } from "./auth-helpers";
import { confirmAt, settleEverything } from "./community-results";
import { pool, HttpError } from "./db";
import { isOut } from "../bot-door";
import { doorNow } from "./bot-door";
import { isSaving, SAVE_FROM } from "./bot-month";
import { BOT_PROVIDER_NAMES, BOT_PROVIDERS, botAllowance, botProvider, botRunProviders, type BotProvider, type BotRunKind, type RunProvider } from "./ask-bot";
import { changeRunProviders, runProviders } from "@/lib/bot-runs";
import { autopilotSeasons, nudgeBotClock, tiebreakReach } from "./desk-bot";
import { restoreFlag } from "./desk-rulebooks-flag";
import { signupMode, waitingCount } from "./way-in";
import { SIGNUP_MODES, type SignupMode } from "@/lib/signups";
import { previewSwitch, previewUsage, type PreviewMonth, type PreviewSwitch } from "./previews";
import { shareNow } from "./preview-allowance";
import { SEASON_NAME_SQL } from "@/lib/game/season-name.js";

// The admin's desk (docs/PLAN-new-design.md step 6b part 2; the mock's community.js admin): results settle by
// community, and the admin is the exception desk. Three tabs from the profile menu: Inbox (desk-inbox.ts: only what needs
// the admin, most urgent first, and the week), Find (one search over
// shows, seasons, castaways, couches, people and rulebooks; each has a page with Override, a Lock and its History) and
// Settings. Every change the desk makes is a row in admin_changes (0113), with its undo where it has one.

export type DeskEntity = "fact" | "castaway" | "season" | "rulebook" | "couch" | "settings" | "show" | "person" | "report" | "game";

/** Site admins only: 403 for anyone else (the desk's routes and screens). */
export async function requireDesk(req: Request): Promise<SessionUser> {
  const user = await requireAuth(req);
  if (!isSuperAdminUser(user)) throw new HttpError(403, "The desk is for site admins");
  return user;
}

type Db = Pool | PoolClient;

/** One line in an entity's History, with how to take it back (null: it can't be). */
export async function logDesk(
  db: Db,
  change: { entity: DeskEntity; entityId: string; action: string; text: string; before?: unknown; after?: unknown; undo?: Record<string, unknown> | null; userId: string | null }
): Promise<string> {
  const { rows } = await db.query(
    `INSERT INTO admin_changes (entity, entity_id, action, text, before, after, undo, user_id) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8) RETURNING id`,
    [
      change.entity,
      change.entityId,
      change.action,
      change.text,
      change.before === undefined ? null : JSON.stringify(change.before),
      change.after === undefined ? null : JSON.stringify(change.after),
      change.undo ? JSON.stringify(change.undo) : null,
      change.userId,
    ]
  );
  return rows[0].id;
}

export interface DeskLine {
  id: string | null;
  text: string;
  at: string;
  who: string | null;
  /** The desk's own change, still undoable. */
  undoable: boolean;
  undone: boolean;
}

/** The desk's own lines for an entity, newest first (each page adds what else its history holds). */
export async function deskLines(entity: DeskEntity, entityId: string): Promise<DeskLine[]> {
  const { rows } = await pool.query(
    `SELECT c.id, c.text, c.created_at, c.undo IS NOT NULL AND c.undone_at IS NULL AS undoable, c.undone_at IS NOT NULL AS undone, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM admin_changes c LEFT JOIN "user" u ON u.id = c.user_id
      WHERE c.entity = $1 AND c.entity_id = $2 ORDER BY c.created_at DESC LIMIT 40`,
    [entity, entityId]
  );
  return rows.map((r) => ({ id: r.id, text: r.text, at: r.created_at.toISOString(), who: r.who, undoable: r.undoable, undone: r.undone }));
}

/** Lines merged from several sources, newest first. */
export const byNewest = (lines: DeskLine[]) => [...lines].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

// ---------- Settings ----------

export interface DeskSettings {
  /** How many sources it takes to confirm a fact. */
  confirmAt: number;
  /** Who can fill in results on a couch made from now on. */
  newCouchesAnyone: boolean;
  /** Whether a couch can ask each other what they watch (watch-ask.ts). */
  watchAsk: boolean;
  /** The rulebooks flag (every season's leagues play by its rulebook), the seasons switched on one by one (with how many games
   *  play by each one's rulebook), and how many leagues play by a rulebook now. */
  rulebooks: { everywhere: boolean; seasons: { id: string; name: string; games: number }[]; leagues: number };
  /** The tie-break run (step 6c part 2): on or off (off by default), and the airing seasons it would reach. */
  tiebreak: { on: boolean; hours: number; reach: string[] };
  /** Autopilot's trial: the seasons whose bot schedule is on, and what each checks (each season's page changes it). */
  autopilot: { id: string; name: string; line: string }[];
  /** Who gets in (step 9 part 2, src/lib/signups.ts), and how many new accounts are waiting to. */
  signups: { mode: SignupMode; waiting: number };
  /** Which AI our bot asks (part 7c: app_settings 'bot_ai', sent with each ask by askBot). */
  botAi: BotProvider;
  /** What the bot says is used of its allowance, in a hundred, when it starts again, and whether what's left is kept for people who are waiting (bot-month.ts); null when it hasn't said. */
  botLeft: { used: number; resetsAt: string | null; backup: boolean; saving: boolean; from: number } | null;
  /** Which way it's answering, ChatGPT's website or its backup, and since when, where that's known (bot-door.ts). */
  botWay: { out: boolean; since: string | null };
  /** The bot runs sent to an AI of their own instead (app_settings 'bot_ai_runs', src/lib/bot-runs.ts; none by default).
   *  Set with PUT `botAiRuns`; no screen yet. */
  botAiRuns: Partial<Record<BotRunKind, RunProvider>>;
  /** Game previews (docs/PLAN-preview-release.md, decision 3 and step 18): who they're open to (app_settings 'live_previews'), and
   *  this month's against the preview service's budget (null when the service doesn't answer). */
  previews: { who: PreviewSwitch; month: PreviewMonth | null; share: Awaited<ReturnType<typeof shareNow>> };
}

const PREVIEW_SWITCH: PreviewSwitch[] = ["off", "admins", "everyone"];
const PREVIEW_LINES: Record<PreviewSwitch, string> = {
  off: "Game previews: off",
  admins: "Game previews: site admins only",
  everyone: "Game previews: everyone, a weekly share each",
};

async function setting(key: string): Promise<unknown> {
  const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = $1", [key]);
  return rows[0]?.value;
}

/** Who can fill in results on a new couch: the desk's default (anyone, unless it says otherwise). */
export async function newCouchesAnyone(db: Db = pool): Promise<boolean> {
  const { rows } = await db.query("SELECT value FROM app_settings WHERE key = 'new_couch_fill'");
  return rows[0]?.value !== false;
}

export async function deskSettings(): Promise<DeskSettings> {
  const { rows: live } = await pool.query(
    `SELECT ss.id, ${SEASON_NAME_SQL} AS name,
            (SELECT count(*)::int FROM leagues l WHERE l.deleted_at IS NULL AND l.settings ? 'rulebook'
                AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) AS games
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE ss.rulebook_live ORDER BY s.name, ss.season_number`
  );
  const { rows: on } = await pool.query("SELECT count(*)::int AS n FROM leagues WHERE deleted_at IS NULL AND state->'settings' ? 'rulebook'");
  return {
    confirmAt: await confirmAt(),
    newCouchesAnyone: await newCouchesAnyone(),
    watchAsk: await askSwitch(),
    rulebooks: { everywhere: (await setting("rulebooks")) === true, seasons: live, leagues: on[0].n },
    tiebreak: { on: await tiebreakOn(pool), hours: TIEBREAK_AFTER_MS / 3600000, reach: await tiebreakReach() },
    autopilot: await autopilotSeasons(),
    signups: { mode: await signupMode(), waiting: await waitingCount() },
    botAi: await botProvider(),
    botLeft: await botAllowance().then((a) => a && { ...a, saving: isSaving(a), from: SAVE_FROM }),
    botWay: await doorNow().then((d) => ({ out: isOut(d), since: d ? new Date(isOut(d) ? d.since : d.back).toISOString() : null })),
    botAiRuns: await botRunProviders(),
    previews: await (async () => {
      const month = await previewUsage();
      return { who: await previewSwitch(), month, share: await shareNow(month) };
    })(),
  };
}

const putSetting = (key: string, value: unknown) =>
  pool.query(`INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [
    key,
    JSON.stringify(value),
  ]);

/**
 * Settle again (docs/PLAN-results-settle.md A4): every episode the community still has a say in, settled again under today's
 * rules (settleEverything); what moves reaches every game, and after an episode's final results its players are told (as the
 * system's change, so the admin who asked hears about their own games too). Then every question still open (a split, a result
 * waiting for its second look) is asked of the bot once more however old (app_settings 'tiebreak_from', bot-research.js), and
 * its clock is told. Run once after the rules changed (2026-11-20); no screen of its own.
 */
export async function settleAgain(user: SessionUser): Promise<{ seasons: number; episodes: number; from: string }> {
  const settled = await settleEverything(null);
  const from = new Date().toISOString();
  await putSetting("tiebreak_from", from);
  await logDesk(pool, {
    entity: "settings",
    entityId: "tiebreak_from",
    action: "set",
    text: `Every episode settled again (${settled.episodes}), and our bot looks once more at what's still open`,
    after: from,
    userId: user.id,
  });
  nudgeBotClock();
  return { ...settled, from };
}

/** Changes one setting (with its undo in History); the Confirmed threshold settles every community fact again. */
export async function setDeskSetting(
  user: SessionUser,
  body: { confirmAt?: unknown; newCouchesAnyone?: unknown; watchAsk?: unknown; tiebreak?: unknown; signups?: unknown; botAi?: unknown; botAiRuns?: unknown; livePreviews?: unknown }
): Promise<DeskSettings & { changeIds: string[] }> {
  const was = await deskSettings();
  // The changes made, for the toast's Undo (each sheet changes one setting; a PUT may change several).
  const changeIds: string[] = [];
  if (body.confirmAt !== undefined) {
    const n = Number(body.confirmAt);
    if (!Number.isInteger(n) || n < 2 || n > 5) throw new HttpError(400, "Confirmed needs 2 to 5 sources");
    if (n !== was.confirmAt) {
      await putSetting("confirm_at", n);
      changeIds.push(await logDesk(pool, { entity: "settings", entityId: "confirm_at", action: "set", text: `Sources to confirm a result: ${n} that agree`, before: was.confirmAt, after: n, undo: { type: "setting", key: "confirm_at", value: was.confirmAt }, userId: user.id }));
      await settleEverything(user.id);
    }
  }
  if (body.newCouchesAnyone !== undefined) {
    if (typeof body.newCouchesAnyone !== "boolean") throw new HttpError(400, "newCouchesAnyone is true or false");
    if (body.newCouchesAnyone !== was.newCouchesAnyone) {
      await putSetting("new_couch_fill", body.newCouchesAnyone);
      changeIds.push(
        await logDesk(pool, {
        entity: "settings",
        entityId: "new_couch_fill",
        action: "set",
        text: body.newCouchesAnyone ? "New couches: anyone on the couch fills in results" : "New couches: only people who run games fill in results",
        before: was.newCouchesAnyone,
        after: body.newCouchesAnyone,
        undo: { type: "setting", key: "new_couch_fill", value: was.newCouchesAnyone },
        userId: user.id,
      })
      );
    }
  }
  // Whether friends can ask each other what they watch: off hides the asking and what's been asked.
  if (body.watchAsk !== undefined) {
    if (typeof body.watchAsk !== "boolean") throw new HttpError(400, "watchAsk is true or false");
    if (body.watchAsk !== was.watchAsk) {
      await putSetting("watch_ask", body.watchAsk);
      changeIds.push(
        await logDesk(pool, {
          entity: "settings",
          entityId: "watch_ask",
          action: "set",
          text: body.watchAsk ? "Friends can ask each other what they watch: on" : "Friends can ask each other what they watch: off",
          before: was.watchAsk,
          after: body.watchAsk,
          undo: { type: "setting", key: "watch_ask", value: was.watchAsk },
          userId: user.id,
        })
      );
    }
  }
  // The tie-break run: the bot asks a disputed episode once more after a day (db/bot-research.js), on every season.
  if (body.tiebreak !== undefined) {
    if (typeof body.tiebreak !== "boolean") throw new HttpError(400, "tiebreak is true or false");
    if (body.tiebreak !== was.tiebreak.on) {
      await putSetting("tiebreak", body.tiebreak);
      changeIds.push(
        await logDesk(pool, {
        entity: "settings",
        entityId: "tiebreak",
        action: "set",
        text: body.tiebreak ? "When answers disagree: our bot looks again an hour later" : "When answers disagree: it waits for you",
        before: was.tiebreak.on,
        after: body.tiebreak,
        undo: { type: "setting", key: "tiebreak", value: was.tiebreak.on },
        userId: user.id,
      })
      );
      nudgeBotClock();
    }
  }
  // Who gets in: an account made from now on waits for an admin, gets in with an invite, or gets in.
  if (body.signups !== undefined) {
    if (!SIGNUP_MODES.includes(body.signups as SignupMode)) throw new HttpError(400, "signups is approve, invites or open");
    const mode = body.signups as SignupMode;
    if (mode !== was.signups.mode) {
      await putSetting("signups", mode);
      changeIds.push(
        await logDesk(pool, {
        entity: "settings",
        entityId: "signups",
        action: "set",
        text: SIGNUP_LINES[mode],
        before: was.signups.mode,
        after: mode,
        undo: { type: "setting", key: "signups", value: was.signups.mode },
        userId: user.id,
      })
      );
    }
  }
  // Which AI our bot asks: sent with every ask from the next one (ask-bot.ts askBot reads it each time).
  if (body.botAi !== undefined) {
    if (!BOT_PROVIDERS.includes(body.botAi as BotProvider)) throw new HttpError(400, "botAi is chatgpt or claude");
    const ai = body.botAi as BotProvider;
    if (ai !== was.botAi) {
      await putSetting("bot_ai", ai);
      changeIds.push(
        await logDesk(pool, {
          entity: "settings",
          entityId: "bot_ai",
          action: "set",
          text: `Our bot asks ${BOT_PROVIDER_NAMES[ai]}`,
          before: was.botAi,
          after: ai,
          undo: { type: "setting", key: "bot_ai", value: was.botAi },
          userId: user.id,
        })
      );
    }
  }
  // The bot runs sent to an AI of their own ({ kind: AI }, or null to give one back): from each kind's next ask.
  if (body.botAiRuns !== undefined) {
    let change;
    try {
      change = changeRunProviders(was.botAiRuns, body.botAiRuns);
    } catch (e) {
      throw new HttpError(400, e instanceof Error ? e.message : "botAiRuns is { kind: AI, or null }");
    }
    if (change.line) {
      await putSetting("bot_ai_runs", change.runs);
      changeIds.push(
        await logDesk(pool, {
          entity: "settings",
          entityId: "bot_ai_runs",
          action: "set",
          text: change.line,
          before: was.botAiRuns,
          after: change.runs,
          undo: { type: "setting", key: "bot_ai_runs", value: was.botAiRuns },
          userId: user.id,
        })
      );
    }
  }
  // Who can preview a game: from the next Preview tapped (one being watched runs out on its own).
  if (body.livePreviews !== undefined) {
    if (!PREVIEW_SWITCH.includes(body.livePreviews as PreviewSwitch)) throw new HttpError(400, "livePreviews is off, admins or everyone");
    const who = body.livePreviews as PreviewSwitch;
    if (who !== was.previews.who) {
      await putSetting("live_previews", who);
      changeIds.push(
        await logDesk(pool, {
          entity: "settings",
          entityId: "live_previews",
          action: "set",
          text: PREVIEW_LINES[who],
          before: was.previews.who,
          after: who,
          undo: { type: "setting", key: "live_previews", value: was.previews.who },
          userId: user.id,
        })
      );
    }
  }
  return { ...(await deskSettings()), changeIds };
}

const SIGNUP_LINES: Record<SignupMode, string> = {
  approve: "Who gets in: every new account waits for an admin",
  invites: "Who gets in: an invite lets people in, anyone else waits",
  open: "Who gets in: anyone who makes an account",
};

/** Puts a setting back (History's Undo). */
export async function restoreSetting(key: string, value: unknown, userId: string): Promise<void> {
  if (key === "confirm_at") {
    await putSetting("confirm_at", value);
    await settleEverything(userId);
  } else if (key === "new_couch_fill") await putSetting("new_couch_fill", value);
  else if (key === "watch_ask") await putSetting("watch_ask", value === true);
  else if (key === "tiebreak") {
    await putSetting("tiebreak", value === true);
    nudgeBotClock();
  } else if (key === "signups" && SIGNUP_MODES.includes(value as SignupMode)) await putSetting("signups", value);
  else if (key === "bot_ai" && BOT_PROVIDERS.includes(value as BotProvider)) await putSetting("bot_ai", value);
  else if (key === "bot_ai_runs") await putSetting("bot_ai_runs", runProviders(value));
  else if (key === "live_previews" && PREVIEW_SWITCH.includes(value as PreviewSwitch)) await putSetting("live_previews", value);
  else if (key === "rulebooks") await restoreFlag(value === true);
  else throw new HttpError(409, "That setting can't be put back here");
}

/** The desk's Settings lines, newest first. */
export const settingsLines = async () =>
  byNewest([
    ...(await deskLines("settings", "confirm_at")),
    ...(await deskLines("settings", "new_couch_fill")),
    ...(await deskLines("settings", "watch_ask")),
    ...(await deskLines("settings", "tiebreak")),
    ...(await deskLines("settings", "signups")),
    ...(await deskLines("settings", "bot_ai")),
    ...(await deskLines("settings", "bot_ai_runs")),
    ...(await deskLines("settings", "rulebooks")),
    ...(await deskLines("settings", "live_previews")),
  ]);

// ---------- shared by the Inbox (desk-inbox.ts) and Find ----------

/** A season's name, as SQL over `show_seasons ss` joined to `shows s`. */
export const SEASON_NAME = SEASON_NAME_SQL;
const seasonName = SEASON_NAME;
/** League `l` has people playing it and nobody running it (no Commissioner, no site admin among them). */
export const STRANDED = `EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id)
  AND NOT EXISTS (SELECT 1 FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = l.id AND (m.role = 'commissioner' OR u.role = 'admin'))`;
/** "rewardWin" -> "Reward win": a result's id, readable where the show's own label isn't to hand. */
export const readable = (id: string) => String(id || "").replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
/** "Brady · Found an idol", or "Nobody went home" (step 6c's fact about no one). */
export const factTitle = (f: { castaway_name: string; kind: string; method: string; event_type: string }) =>
  f.kind === "noexit" ? "Nobody went home" : `${f.castaway_name} · ${f.kind === "event" ? readable(f.event_type) : f.method || f.kind}`;

// ---------- Find ----------

/**
 * Browse's line for the Library (docs/PLAN-desk-parity.md step 1, Find › Browse): its starting points, the seasons'
 * rulebooks (as its In use lists them), and new ones nobody on another couch has checked (as the Inbox's).
 */
export async function libraryCounts(): Promise<{ templates: number; inUse: number; unchecked: number }> {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE r.owner_kind = 'library' AND r.is_template)::int AS templates,
            count(*) FILTER (WHERE r.owner_kind = 'season' AND s.archived = false)::int AS "inUse",
            count(*) FILTER (WHERE r.owner_kind = 'season' AND s.archived = false AND r.provenance->>'from' = 'made' AND r.review_status = 'unreviewed')::int AS unchecked
       FROM rulebooks r LEFT JOIN show_seasons ss ON ss.id = r.season_id LEFT JOIN shows s ON s.id = ss.show_id
      WHERE r.status <> 'archived'`
  );
  return rows[0];
}

export interface FoundItem {
  kind: "show" | "season" | "castaway" | "couch" | "person" | "rulebook" | "fact";
  title: string;
  line: string;
  href: string;
}

/**
 * One search over everything the desk can change but people, couches, games and reports (each its own: Find shows a few and
 * links the rest to its list, searched). An empty search lists what's airing.
 */
export async function find(q: string): Promise<FoundItem[]> {
  const term = q.trim();
  // Nothing typed is Browse's (Find › Shows has what's airing: part 7a).
  if (!term) return [];
  const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const out: FoundItem[] = [];
  // Shows are Find's own rows, a few and All N (desk-shows.ts findShows: docs/PLAN-desk-parity.md part 7a).
  // The library's rulebooks by name (step 10 part 3): its starting points and drafts.
  const { rows: library } = await pool.query(
    `SELECT id, name, is_template FROM rulebooks WHERE owner_kind = 'library' AND status <> 'archived' AND name ILIKE $1 ORDER BY is_template DESC, name LIMIT 6`,
    [like]
  );
  out.push(...library.map((r) => ({ kind: "rulebook" as const, title: r.name, line: r.is_template ? "Library · a starting point" : "Library · a draft", href: `/desk/rulebook/${r.id}` })));
  const { rows: seasons } = await pool.query(
    `SELECT ss.id, ${seasonName} AS name, ss.status, r.id AS rulebook FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       LEFT JOIN rulebooks r ON r.owner_kind = 'season' AND r.season_id = ss.id AND r.status <> 'archived'
      WHERE ${seasonName} ILIKE $1 OR (s.name || ' season ' || ss.season_number) ILIKE $1 ORDER BY s.name, ss.season_number DESC LIMIT 8`,
    [like]
  );
  for (const r of seasons) {
    out.push({ kind: "season", title: r.name, line: `Season · ${r.status ?? "upcoming"}`, href: `/desk/season/${r.id}` });
    if (r.rulebook) out.push({ kind: "rulebook", title: `${r.name} · rulebook`, line: "Rulebook", href: `/desk/rulebook/${r.rulebook}` });
  }
  const { rows: cast } = await pool.query(
    `SELECT sc.id, sc.season_id, sc.name, ${seasonName} AS season FROM season_cast sc JOIN show_seasons ss ON ss.id = sc.season_id JOIN shows s ON s.id = ss.show_id
      WHERE sc.name ILIKE $1 ORDER BY sc.name LIMIT 10`,
    [like]
  );
  out.push(...cast.map((r) => ({ kind: "castaway" as const, title: r.name, line: `Cast · ${r.season}`, href: `/desk/season/${r.season_id}/c/${r.id}` })));
  // Couches are Find's own rows, a few and All N (desk-couches.ts findCouches: docs/PLAN-desk-parity.md part 6d).
  const { rows: facts } = await pool.query(
    `SELECT d.id, d.castaway_name, d.kind, d.method, d.event_type, d.episode_number, d.fact_status, ${seasonName} AS season
       FROM season_decisions d JOIN show_seasons ss ON ss.id = d.season_id JOIN shows s ON s.id = ss.show_id
      WHERE d.castaway_name ILIKE $1 AND d.fact_status IN ('reported', 'confirmed', 'disputed') ORDER BY d.episode_number DESC LIMIT 8`,
    [like]
  );
  out.push(
    ...facts.map((r) => ({
      kind: "fact" as const,
      title: factTitle(r),
      line: `${r.season} · Episode ${r.episode_number} · ${r.fact_status}`,
      href: `/desk/fact/${r.id}`,
    }))
  );
  return out;
}
