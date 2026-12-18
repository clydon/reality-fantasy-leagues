import { pool } from "./pool";

// The way back for migration 0480 (docs/PLAN-settle-once.md step 3's Back out), with no migration and no release: CARDS_VERSIONS=off in
// /etc/gys/app.env and a restart (scripts/server/set-setting.ps1) turns its triggers off as the server starts, so a write costs what it
// did before 0480, whoever writes it: the app, the hourly job on GitHub (which never reads app.env: the switch is the database's own
// state, 0480's cards_versions, not a setting of the app's connections, which Neon's pooler wouldn't keep anyway). Unset or `on` turns
// them back on, and when any was off the database lets every kept card and mark go in the same transaction (no version moved while they
// were off), so each is made again at its next look.
//
// While they're off no card or kept mark is served, whatever CARDS_HOME says (cardsMode, cards.ts): a version that didn't move can't say
// a card is stale. That's read from the database itself, at most once a minute (versionsOn), so `SELECT cards_versions(false)` run by
// hand stops the cards within a minute too, and this server forgets the lists it remembers whenever the answer changes.

type Queryable = { query: typeof pool.query };

/** What CARDS_VERSIONS asks for: "off", or "on" (unset, or anything else: the triggers as 0480 makes them). */
export function versionsSetting(): "on" | "off" {
  return (process.env.CARDS_VERSIONS ?? "").trim().toLowerCase() === "off" ? "off" : "on";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Sets 0480's triggers as CARDS_VERSIONS says (or `setting`), as the server starts (instrumentation.ts). The database does nothing when
 * they already stand so; it takes every table at once or not at all, so a write in progress makes it try again shortly (`tries`, about
 * half a minute in all), never wait in line. Says what it did ("on", "off", "already on", "already off"), or null when it couldn't (logged;
 * never thrown: the server starts either way, and serves no card unless the database says the versions are on).
 */
export async function switchVersions(o: { db?: Queryable; setting?: "on" | "off"; tries?: number } = {}): Promise<string | null> {
  const db = o.db ?? pool;
  const setting = o.setting ?? versionsSetting();
  const tries = o.tries ?? 20;
  for (let i = 1; ; i++) {
    try {
      const { rows } = await db.query<{ did: string }>("SELECT cards_versions($1) AS did", [setting === "on"]);
      const did = rows[0].did;
      if (did === "on") console.log("[cards] versions turned on: every kept card and mark let go, each made again at its next look");
      else if (did === "off") console.log("[cards] versions turned off: no card is served till they're on again");
      checked = null;
      return did;
    } catch (e) {
      const code = (e as { code?: string }).code;
      // 0480 isn't in this database: nothing to switch (and no card is served: versionsOn reads false).
      if (code === "42883") return null;
      if (code !== "55P03" || i >= tries) {
        console.error(`[cards] versions not turned ${setting}:`, (e as Error).message);
        return null;
      }
      // 55P03: a write holds one of the tables. Shortly, then again.
      await sleep(Math.min(250 * i, 2000));
    }
  }
}

let checked: { on: boolean; at: number } | null = null;
let generation = 0;
const RECHECK = 60_000;

/**
 * Whether a card or kept mark may be served: CARDS_VERSIONS isn't off and every trigger of 0480 is on, read from the database at most once
 * a minute (`fresh`: now). Unknown (the read failed, 0480 not applied) is off. Each change of the answer moves `versionsGeneration`.
 */
export async function versionsOn(o: { db?: Queryable; fresh?: boolean } = {}): Promise<boolean> {
  const now = Date.now();
  let on: boolean;
  if (versionsSetting() === "off") on = false;
  else if (checked && !o.fresh && now - checked.at < RECHECK) return checked.on;
  else
    on = await (o.db ?? pool).query<{ on: boolean }>("SELECT cards_versions_on() AS on").then(
      (r) => r.rows[0]?.on === true,
      () => false
    );
  if (checked?.on !== on) generation++;
  checked = { on, at: now };
  return on;
}

/** Moves whenever versionsOn's answer changes: what a server remembers of cards from before is let go (cards.ts). */
export const versionsGeneration = () => generation;
