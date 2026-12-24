// Types for db/season-rule-changes.js (plain CommonJS so the bare-node connectors can use it).
import type { Pool, PoolClient } from "pg";
import type { GameFormat, SeasonChange } from "@/lib/game/formats/index";

/** A pool, or a client inside a transaction (withLeagueLock hands one in). */
type Db = Pool | PoolClient;

/** The part of a league's settings these read and write. */
type ChangeSettings = { showId?: string | null; wikiSeason?: string | number | null; seasonRuleChanges?: SeasonChange[]; adoptedRuleChanges?: SeasonChange[] };

export function approvedChanges(db: Db, seasonId: string | null, opts?: { throughEpisode?: number | null }): Promise<SeasonChange[]>;
export function seasonIdFor(db: Db, showSlug: string | null | undefined, seasonNumber: string | number | null | undefined): Promise<string | null>;
export function seasonFormat(db: Db, seasonId: string, opts?: { formatId?: string | null; episode?: number | null }): Promise<GameFormat>;
export function syncLeagueChanges(db: Db, settings: ChangeSettings, opts?: { adoptAll?: boolean }): Promise<{ seasonId: string | null; offered: number }>;
