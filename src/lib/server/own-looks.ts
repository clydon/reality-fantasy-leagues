import * as Words from "@/lib/game/game-words/index.js";
import { kindOf, type RulebookBlocks } from "@/lib/game/formats/rulebook-schema.js";
import type { CouchPick } from "@/lib/game/couch-answers";
import { aboutEpisode, ASK_MS, buildMomentsPrompt, parseMomentsAnswer } from "@db/moments-research.js";
import { sameTitle } from "@db/facts-research.js";
import { askBot, askBotStatus } from "./ask-bot";
import type { SessionUser } from "./auth-helpers";
import { pool, withLeagueLock } from "./db";
import { heldNow } from "./newcomers";
import { EVERYTHING, seenThrough } from "./guard";
import { applyOwnMoments, LOOK_TRIES, LOOKING_MS, lookedCopies, type OwnCopy, type OwnOn } from "./own-settled";
import { seasonSchedules } from "./schedule";

// A moment a couch adds is one our AI looks up (the user, 2026-12-23, of a moment typed into a game: "We add it and ai researches it").
// Start a game's "Your own moments" (own-moments.ts), a show's rules' Add a moment (ours.ts) and a typed game's new moment on a couch
// with its own copy (added-moments.ts) all put it on the couch's copy with `aiFrom`, the first episode it's looked for in. It stays the
// couch's own (answeredBy 'league'): nobody else's rules, season or stats have it, and a person's answer stands over what our AI found.
//
//   The check     as it's added, behind it: one short ask of whether recaps usually say such a thing (Words.ownMomentsPrompt), and the
//                 question to look for it by, kept beside the copy (couch_moment_checks). It refuses nothing.
//   The look      after each episode's full research (bot-research.js runJob, `send.own`), one ask for every couch's on the season together,
//                 the same question asked once; for an episode with no run of its own to come (a season that's over, one watched at your
//                 own pace), as someone gets to it (lookSoon) or on the bot's clock (runDueOwnLook). What it can't tell is asked of the couch
//                 on the episode's page (couch-answers.ts), and counts for nobody till someone says.
//   Not a sport's or a talk show's: no recap of one is read, so those stay the couch's word (lookFrom null).

type Ask = (prompt: string, o?: { budgetMs?: number; use?: Record<string, unknown> }) => Promise<{ answer: string }>;

/** Moments asked in one question, and the questions one run asks at most. */
const AT_ONCE = 12;
const ASKS = 4;
/** The most of a copy's moments our AI looks for; one more is the couch's word. */
export const MAX_LOOKED = 12;
const CHECK_MS = 150_000;
const CHECK_TRIES = 3;
/** A failed look, or check, is asked again after this. */
const AGAIN_MS = 30 * 60_000;
/** After an episode ends with no results in: the recaps are out (watched-results.ts MORNING_MS). */
const MORNING_MS = 12 * 3600_000;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** A moment nobody has turned into a question yet, in its own words. */
const asked = (label: string) => `Did this happen to anybody, and to whom: "${label.replace(/["\s]+/g, " ").trim()}"?`;

/** The first episode a moment added now is looked for in: the next to air; on a season that's all aired, the one after where they are.
 *  Null where our AI has nothing to read (a sport, a talk show) or nothing is left. */
export async function lookFrom(user: SessionUser, seasonId: string, blocks: RulebookBlocks, now = new Date()): Promise<number | null> {
  if (!(await canLook(seasonId, blocks))) return null;
  const schedule = (await seasonSchedules([seasonId], now)).get(seasonId);
  const next = schedule?.episodes.find((e) => e.airAt && Date.parse(e.airAt) > now.getTime());
  if (next) return next.number;
  const last = Math.max(schedule?.episodeCount ?? 0, ...(schedule?.episodes ?? []).map((e) => e.number));
  const mark = await seenThrough(user.id, seasonId);
  return mark !== EVERYTHING && mark < last ? mark + 1 : null;
}

/** Whether our AI can read about this season's episodes. */
export async function canLook(seasonId: string, blocks: RulebookBlocks): Promise<boolean> {
  if (kindOf(blocks) === "talk") return false;
  const { rows } = await pool.query("SELECT s.kind FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  return !!rows[0] && rows[0].kind !== "sport";
}

// ---------- the check ----------

export interface OwnCheck {
  label: string;
  question: string | null;
  reliable: "high" | "medium" | "low" | null;
  about: "person" | "episode" | null;
  better: { label: string; question: string } | null;
  checked: boolean;
}

/** What the check said of a couch's moments, by id (one still being checked: `checked` false). */
export async function checksOf(couchId: string, seasonId: string): Promise<Map<string, OwnCheck>> {
  const { rows } = await pool.query("SELECT moment_id, label, question, reliable, about, better, checked_at FROM couch_moment_checks WHERE couch_id = $1 AND season_id = $2", [couchId, seasonId]);
  return new Map(rows.map((r) => [r.moment_id as string, { label: r.label, question: r.question, reliable: r.reliable, about: r.about, better: r.better, checked: !!r.checked_at }]));
}

/** A check already known (a typed game's moment was rated as it was offered; a wording our AI gave): kept without asking. */
export async function keepCheck(couchId: string, seasonId: string, id: string, c: { label: string; question: string; reliable: "high" | "medium" | "low" }) {
  await pool.query(
    `INSERT INTO couch_moment_checks (couch_id, season_id, moment_id, label, question, reliable, about, checked_at) VALUES ($1, $2, $3, $4, $5, $6, 'person', now())
     ON CONFLICT (couch_id, season_id, moment_id) DO UPDATE SET label = EXCLUDED.label, question = EXCLUDED.question, reliable = EXCLUDED.reliable, about = EXCLUDED.about, better = NULL, checked_at = now()`,
    [couchId, seasonId, id, c.label, c.question, c.reliable]
  );
}

/** Those of a copy's looked-for moments still to check: never checked, in other words since, or a check that failed a while ago. */
async function uncheckedOf(copy: OwnCopy, now: number): Promise<{ due: OwnOn[]; next: number | null }> {
  const { rows } = await pool.query("SELECT moment_id, label, tries, asked_at, checked_at FROM couch_moment_checks WHERE couch_id = $1 AND season_id = $2", [copy.couchId, copy.seasonId]);
  const was = new Map(rows.map((r) => [r.moment_id as string, r]));
  const due: OwnOn[] = [];
  let next: number | null = null;
  for (const m of copy.moments.filter((x) => x.aiFrom !== null)) {
    const w = was.get(m.id);
    if (!w || w.label !== m.label) due.push(m);
    else if (!w.checked_at && w.tries < CHECK_TRIES) {
      const at = new Date(w.asked_at).getTime() + AGAIN_MS;
      if (at <= now) due.push(m);
      else next = next === null ? at : Math.min(next, at);
    }
  }
  return { due, next };
}

/** The short check of a couch's moments that haven't had it, in one ask. Never throws: one that fails is asked again on the bot's clock. */
export async function checkOwn(user: Pick<SessionUser, "id">, couchId: string, seasonId: string, o: { bot?: string; trigger?: "person" | "schedule"; budgetMs?: number } = {}): Promise<number> {
  try {
    const copy = (await lookedCopies(pool, { couchId, seasonId }))[0];
    const { due } = copy ? await uncheckedOf(copy, Date.now()) : { due: [] };
    if (!due.length || !(await askBotStatus({ bot: o.bot })).available) return 0;
    const ask = due.slice(0, AT_ONCE);
    for (const m of ask)
      await pool.query(
        `INSERT INTO couch_moment_checks (couch_id, season_id, moment_id, label) VALUES ($1, $2, $3, $4)
         ON CONFLICT (couch_id, season_id, moment_id) DO UPDATE SET tries = CASE WHEN couch_moment_checks.label = EXCLUDED.label THEN couch_moment_checks.tries + 1 ELSE 1 END,
           label = EXCLUDED.label, question = NULL, reliable = NULL, about = NULL, better = NULL, asked_at = now(), checked_at = NULL`,
        [couchId, seasonId, m.id, m.label]
      );
    // Loaded here: it reaches the couch's copy (ours.ts), which adds the moments this checks.
    const { packFor } = await import("./game-words");
    const { pack } = await packFor(user as SessionUser, seasonId, couchId);
    const { answer } = await askBot(Words.ownMomentsPrompt({ pack, moments: ask.map((m) => m.label) }), {
      bot: o.bot,
      budgetMs: Math.min(o.budgetMs ?? CHECK_MS, CHECK_MS),
      search: false,
      use: { feature: "own-moments-check", seasonId, couchId, userId: user.id, trigger: o.trigger ?? "person" },
    });
    let checked = 0;
    const ratings = Words.readMoments(answer, ask.length);
    for (const [i, m] of ask.entries()) {
      const r = ratings[i];
      if (!r?.question.trim()) continue; // Not rated: asked again.
      const { rowCount } = await pool.query(
        "UPDATE couch_moment_checks SET question = $5, reliable = $6, about = $7, better = $8::jsonb, checked_at = now() WHERE couch_id = $1 AND season_id = $2 AND moment_id = $3 AND label = $4",
        [couchId, seasonId, m.id, m.label, r.question.replace(/\s+/g, " ").trim().slice(0, 300), r.reliable, r.about ?? "person", r.better ? JSON.stringify({ label: r.better.label.replace(/\s+/g, " ").slice(0, 80), question: r.better.question.replace(/\s+/g, " ").slice(0, 300) }) : null]
      );
      checked += rowCount ?? 0;
    }
    return checked;
  } catch (e) {
    console.error(`[own-looks] checking a couch's moments on ${seasonId}:`, e instanceof Error ? e.message : e);
    return 0;
  }
}

// ---------- the look ----------

interface Wanted {
  copy: OwnCopy;
  m: OwnOn;
  question: string;
}

/**
 * Our AI's look for every couch's own moments in one episode of a season (`couchId`: that couch's alone): those it hasn't answered, and with
 * `again` (a second full research) those it couldn't tell. The same question from two couches is asked once. What it finds is each couch's
 * alone, and goes into its games at once. Null when there's nothing to ask; never throws for the bot's answer.
 */
export async function lookFor(o: { seasonId: string; episode: number; couchId?: string | null; again?: boolean; ask: Ask }): Promise<{ asked: number; found: number; line: string } | null> {
  const n = o.episode;
  const wanted: Wanted[] = [];
  for (const copy of await lookedCopies(pool, { seasonId: o.seasonId, couchId: o.couchId })) {
    const checks = await checksOf(copy.couchId, copy.seasonId);
    for (const m of copy.moments) {
      if (m.aiFrom === null || n < m.aiFrom || wanted.length >= AT_ONCE * ASKS) continue;
      // Claimed as it's asked, so two looks at once never ask twice.
      const { rowCount } = await pool.query(
        `INSERT INTO couch_moment_looks AS l (couch_id, season_id, episode_number, moment_id) VALUES ($1, $2, $3, $4)
         ON CONFLICT (couch_id, season_id, episode_number, moment_id) DO UPDATE SET asked_at = now(), tries = l.tries + 1
          WHERE (l.happened IS NULL AND l.asked_at < now() - make_interval(secs => $5) AND (l.tries < $6 OR $7)) OR (l.happened = 'unknown' AND $7)`,
        [copy.couchId, copy.seasonId, n, m.id, LOOKING_MS / 1000, LOOK_TRIES, !!o.again]
      );
      if (!rowCount) continue;
      const c = checks.get(m.id);
      wanted.push({ copy, m, question: (c?.label === m.label && c.question) || m.question || asked(m.label) });
    }
  }
  if (!wanted.length) return null;
  const about = await aboutEpisode(pool, o.seasonId, n);
  // One question for each thing asked, whoever asks it, under an id of its own.
  const asks = new Map<string, { id: string; question: string; counted: OwnOn["counted"]; of: Wanted[] }>();
  for (const w of wanted) {
    const k = `${norm(w.question)}|${w.m.counted}`;
    const a = asks.get(k) ?? { id: [...asks.values()].some((x) => x.id === w.m.id) ? `${w.m.id}_${asks.size + 1}` : w.m.id, question: w.question, counted: w.m.counted, of: [] };
    a.of.push(w);
    asks.set(k, a);
  }
  const list = [...asks.values()];
  const touched = new Map<string, OwnCopy>();
  let found = 0;
  let unsure = 0;
  let failed = 0;
  for (let i = 0; i < list.length; i += AT_ONCE) {
    const some = list.slice(i, i + AT_ONCE);
    let parsed: ReturnType<typeof parseMomentsAnswer> | null = null;
    try {
      const { answer } = await o.ask(buildMomentsPrompt({ ...about, moments: some }), { budgetMs: ASK_MS, use: { feature: "own-moments" } });
      parsed = parseMomentsAnswer(answer, some.map((a) => a.id), about.cast, about.called);
      // An answer about another episode is none at all.
      if (!sameTitle(about.title, parsed.episodeTitle)) parsed = null;
    } catch (e) {
      console.error(`[own-looks] episode ${n} of ${o.seasonId}:`, e instanceof Error ? e.message : e);
    }
    for (const a of some) {
      const said = parsed?.moments?.[a.id];
      if (!said) {
        failed += a.of.length;
        continue;
      }
      // Only what it's sure of; a yes that names nobody on the list can't say who.
      const happened = said.sure !== "high" || said.happened === "unknown" || (said.happened === "yes" && !said.who.length) ? "unknown" : said.happened;
      const picks: CouchPick[] = happened === "yes" ? said.who.map((name) => ({ name, ...(a.counted === "eachTime" && said.times?.[name] ? { times: said.times[name] } : {}) })) : [];
      for (const w of a.of) {
        await pool.query(
          "UPDATE couch_moment_looks SET happened = $5, picks = $6::jsonb, source = $7, answered_at = now() WHERE couch_id = $1 AND season_id = $2 AND episode_number = $3 AND moment_id = $4",
          [w.copy.couchId, w.copy.seasonId, n, w.m.id, happened, JSON.stringify(picks), said.source?.slice(0, 500) ?? null]
        );
        touched.set(w.copy.copyId, w.copy);
        if (happened === "unknown") unsure++;
        else found++;
      }
    }
  }
  for (const c of touched.values()) await intoGames(c, n);
  return { asked: wanted.length, found, line: `Couches' own moments: ${[`${found} found`, unsure && `${unsure} it couldn't tell`, failed && `${failed} not answered`].filter(Boolean).join(", ")}` };
}

/** What our AI found in an episode, into each of the couch's games on the copy, with a line where it changed one. */
async function intoGames(copy: OwnCopy, episode: number): Promise<void> {
  const { rows } = await pool.query("SELECT id FROM leagues WHERE rulebook_id = $1 AND deleted_at IS NULL AND COALESCE(settings->>'archivedAt', '') = ''", [copy.copyId]);
  for (const { id } of rows) {
    let changed: { label: string }[] = [];
    await withLeagueLock(
      id,
      async (s, client) => {
        changed = await applyOwnMoments(client, id, s, { episode });
      },
      () => (changed.length ? { userId: null, kind: "results.couch", tier: 2, episode, text: `Episode ${episode}: our AI looked for your own ${changed.length === 1 ? "moment" : "moments"}`, detail: { looked: changed.length } } : null)
    ).catch((e) => console.error(`[own-looks] into game ${id}:`, e));
  }
}

// ---------- looks nobody's research brings ----------

interface Due {
  couchId: string;
  seasonId: string;
  episode: number;
}

/**
 * The looks due now (a season with no dates goes by its results): an episode a couch's moment is looked for in that somebody there has come to, or is about to, with its results in or
 * twelve hours gone since it aired; never looked for, or a look that failed a while ago. An episode at a time, where people are first.
 */
async function dueLooks(copies: OwnCopy[], now: number): Promise<{ due: Due[]; next: number | null }> {
  const due: Due[] = [];
  let next: number | null = null;
  const later = (at: number) => (next = next === null ? at : Math.min(next, at));
  if (!copies.length) return { due, next };
  const schedules = await seasonSchedules([...new Set(copies.map((c) => c.seasonId))], new Date(now));
  for (const c of copies) {
    const { rows } = await pool.query(
      `SELECT (SELECT max(GREATEST(COALESCE(f.seen_through, 0), COALESCE(m.results_seen_through, 0))) FROM leagues l JOIN league_memberships m ON m.league_id = l.id
                 LEFT JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2 WHERE l.rulebook_id = $1 AND l.deleted_at IS NULL)::int AS mark,
              ARRAY(SELECT DISTINCT episode_number FROM season_decisions WHERE season_id = $2 AND status = 'accepted') AS ins`,
      [c.copyId, c.seasonId]
    );
    const mark = (rows[0]?.mark as number | null) ?? 0;
    const ins = new Set((rows[0]?.ins ?? []) as number[]);
    const { rows: looks } = await pool.query("SELECT episode_number AS n, moment_id, happened, tries, asked_at FROM couch_moment_looks WHERE couch_id = $1 AND season_id = $2", [c.couchId, c.seasonId]);
    const looked = new Map(looks.map((r) => [`${r.n}|${r.moment_id}`, r]));
    for (const e of schedules.get(c.seasonId)?.episodes ?? []) {
      const airs = e.airAt ? Date.parse(e.airAt) : NaN;
      if (e.number > mark + 1 || !(airs <= now || ins.has(e.number))) continue;
      const open = c.moments.filter((m) => {
        if (m.aiFrom === null || e.number < m.aiFrom) return false;
        const l = looked.get(`${e.number}|${m.id}`);
        if (!l) return true;
        if (l.happened !== null || l.tries >= LOOK_TRIES) return false;
        const at = new Date(l.asked_at).getTime() + AGAIN_MS;
        if (at > now) later(at);
        return at <= now;
      });
      if (!open.length) continue;
      if (ins.has(e.number) || airs + MORNING_MS <= now) due.push({ couchId: c.couchId, seasonId: c.seasonId, episode: e.number });
      else later(airs + MORNING_MS);
    }
  }
  return { due: due.sort((a, b) => a.episode - b.episode), next };
}

const asker = (d: Due, o: { bot?: string; trigger: "person" | "schedule"; budgetMs?: number }): Ask => (prompt, x) =>
  askBot(prompt, { bot: o.bot, budgetMs: Math.min(x?.budgetMs ?? ASK_MS, o.budgetMs ?? Infinity), use: { ...x?.use, seasonId: d.seasonId, episode: d.episode, couchId: d.couchId, trigger: o.trigger } });

/** Someone got to an episode (its reveal, its page, a game started from it): the looks due there and on the one after, after the answer
 *  they're waiting for. Nothing for a couch with none, at the cost of one small read. Never throws. */
export async function lookSoon(couchId: string | null, seasonId: string, episode: number, bot?: string): Promise<void> {
  try {
    if (!couchId) return;
    const copies = await lookedCopies(pool, { couchId, seasonId });
    const { due } = await dueLooks(copies, Date.now());
    const soon = due.filter((d) => d.episode === episode || d.episode === episode + 1);
    if (!soon.length || !(await askBotStatus({ bot })).available) return;
    for (const d of soon) await lookFor({ ...d, ask: asker(d, { bot, trigger: "person" }) });
  } catch (e) {
    console.error(`[own-looks] episode ${episode} of ${seasonId}:`, e instanceof Error ? e.message : e);
  }
}

/** Every couch's that the clock may ask for: a new one's wait, once new people have had what they may today (newcomers.ts). */
const askable = async () => ((held) => lookedCopies(pool).then((all) => all.filter((c) => !held.couches.has(c.couchId))))(await heldNow());

/** The bot's clock's turn (cron/bot-research, after everything a person or a season waits on): one check that failed, else one look. */
export async function runDueOwnLook(o: { bot?: string; budgetMs: number }): Promise<{ season: string; episode: number | null; line: string } | null> {
  if (o.budgetMs < 100_000) return null;
  const copies = await askable();
  const now = Date.now();
  for (const c of copies) {
    if (!(await uncheckedOf(c, now)).due.length) continue;
    const { rows } = await pool.query("SELECT m.user_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE l.rulebook_id = $1 AND l.deleted_at IS NULL ORDER BY (m.role = 'commissioner') DESC, m.user_id LIMIT 1", [c.copyId]);
    if (rows[0]) return { season: c.seasonId, episode: null, line: `${await checkOwn({ id: rows[0].user_id }, c.couchId, c.seasonId, { bot: o.bot, trigger: "schedule", budgetMs: o.budgetMs })} of a couch's own moments checked` };
  }
  const { due } = await dueLooks(copies, now);
  if (!due.length || !(await askBotStatus({ bot: o.bot })).available) return null;
  const out = await lookFor({ ...due[0], ask: asker(due[0], { bot: o.bot, trigger: "schedule", budgetMs: o.budgetMs }) });
  return { season: due[0].seasonId, episode: due[0].episode, line: out?.line ?? "Nothing left to ask" };
}

/** When the clock next has one to do: now when it does, null with none to come. */
export async function ownLooksNextAt(now = new Date()): Promise<Date | null> {
  const copies = await askable();
  if (!copies.length) return null;
  const at: number[] = [];
  for (const c of copies) {
    const u = await uncheckedOf(c, now.getTime());
    if (u.due.length) return now;
    if (u.next !== null) at.push(u.next);
  }
  const l = await dueLooks(copies, now.getTime());
  if (l.due.length) return now;
  if (l.next !== null) at.push(l.next);
  return at.length ? new Date(Math.min(...at)) : null;
}
