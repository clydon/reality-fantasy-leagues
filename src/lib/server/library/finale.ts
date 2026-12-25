import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { ensureSeasonRulebook } from "@db/rulebooks.js";
import type { SubmittedFact } from "../community-results";
import { logDesk } from "../desk";
import { undoOf, writeFix } from "../fix-write";
import type { ImportReport } from "./import";
import { inOneTx } from "./one-tx";

// What the people who lived through a finished season's last votes earned at them, for seasons that went in before the rule had it (scripts/finale-credits.js
// makes the file and holds it to two sources; scripts/server/library.sh --finale sends it). Written as a result put right by hand is (fix-write.ts), one
// season a transaction, with one line in the desk's History that takes it all back.
//
// It adds votes' own moments and nothing else, in the episode the season's won in and no other, for people who were there and whom the vote didn't send
// home. Never on a season somebody plays: a game there keeps every point it has.

/** What it says of a person: nobody voted for them, or somebody did and they stayed; they voted with who went, or not. */
const SAYS = { zero: "ZeroVotes", survived: "SurvivedVotes", with: "VotedWithMajority", against: "VotedAgainstMajority" } as const;
/** One of each pair is all anybody can have. */
const OTHER = { zero: "survived", survived: "zero", with: "against", against: "with" } as const;
type Says = keyof typeof SAYS;
export interface FinaleFile {
  finale: 1;
  name: string;
  show: string;
  season: number;
  episode: number;
  adds: { name: string; was: Says }[];
  pages?: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Try a file, or (`go`) put it in. */
export async function addFinale(raw: unknown, o: { go: boolean }): Promise<ImportReport> {
  const f = raw as FinaleFile;
  const report: ImportReport = { label: "This file", hash: "", kept: false, importId: null, seasonId: null, adds: [], leaves: [], differs: [], problems: [] };
  const refuse = (...problems: string[]) => ({ ...report, adds: [], problems });
  if (f?.finale !== 1 || typeof f.show !== "string" || !Number.isInteger(f.season) || !Number.isInteger(f.episode) || !Array.isArray(f.adds) || f.adds.some((a) => typeof a?.name !== "string" || !Object.hasOwn(SAYS, a.was)))
    return refuse("It isn't a finale's file");
  return inOneTx(
    async (db) => {
      const { rows } = await db.query(
        `SELECT ss.id, ss.status, s.slug, s.name, (SELECT max(d.episode_number) FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted' AND d.kind = 'elimination') AS last,
                (SELECT count(*)::int FROM leagues l WHERE l.deleted_at IS NULL AND ((l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) OR l.solo_season_id = ss.id)) AS games
           FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2 FOR NO KEY UPDATE OF ss`,
        [f.show, f.season]
      );
      const season = rows[0];
      if (!season) return refuse("That season isn't here");
      Object.assign(report, { label: `${season.name} ${f.season}, its last votes`, seasonId: season.id });
      if (season.games) return refuse(`${plural(season.games, "game")} on it: somebody plays it, so it's left as it is`);
      if (season.status !== "completed") return refuse("It isn't over yet");
      if (season.last !== f.episode) return refuse(`It's won in Episode ${season.last} here, and the file is about Episode ${f.episode}`);
      // Which vote is the cast's, and what its moments are stored as, by the season's own rules.
      const book = (await ensureSeasonRulebook(db, season.id))?.row;
      const blocks = book?.blocks as RulebookBlocks | undefined;
      const vote = blocks?.segments?.find((x) => x.decidedBy === "vote" && x.voters === "cast" && x.onTheLine === "goingHome");
      const names = (book?.aliases ?? {}) as { events?: Record<string, string>; exits?: Record<string, string> };
      if (!blocks || !vote) return refuse("Its rules have no vote by the cast");
      const type = (was: Says) => names.events?.[`${vote.id}${SAYS[was]}`] ?? `${vote.id}${SAYS[was]}`;
      const known = new Set((book!.compiled as { events?: { id: string }[] } | null)?.events?.map((e) => e.id));
      const byVote = new Set((blocks.waysOut ?? []).filter((w) => typeof w.cause === "object" && (w.cause as { segment?: string })?.segment === vote.id).map((w) => names.exits?.[w.id] ?? w.name));

      const { rows: there } = await db.query<{ kind: string; name: string; type: string; method: string; post: boolean | null }>(
        `SELECT kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type, '') AS type, COALESCE(applied->>'method', method, '') AS method, post_merge AS post
           FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted'`,
        [season.id, f.episode]
      );
      const has = (name: string, t: string) => there.some((d) => d.kind === "event" && d.name === name && d.type === t);
      const add: SubmittedFact[] = [];
      const problems: string[] = [];
      let already = 0;
      for (const { name, was } of f.adds) {
        const left = there.find((d) => d.kind === "elimination" && d.name === name);
        // (Everybody still in on the last night leaves it one way or another.)
        if (!left) problems.push("Somebody in the file wasn't there at the end here");
        else if (byVote.has(left.method)) problems.push("Somebody in the file was sent home by the vote here");
        else if (!known.has(type(was))) problems.push("Its rules don't count one of these");
        else if (has(name, type(was))) already++;
        else if (has(name, type(OTHER[was]))) problems.push("Somebody has the opposite down here");
        else add.push({ kind: "event", castawayName: name, eventType: type(was), method: null, postMerge: there.some((d) => d.post), confidence: "high" });
      }
      if (problems.length) return refuse(...new Set(problems));
      if (already) report.leaves.push(`${plural(already, "credit")} there already`);
      if (!add.length) return report;
      report.adds.push(`${plural(add.length, "credit")} for the last votes, Episode ${f.episode}`);
      const w = await writeFix(db, { seasonId: season.id, episode: f.episode, add, remove: [], change: [], by: null, sender: { userId: null, couchId: null }, provenance: { via: "library", finale: true }, pages: (f.pages ?? []).filter((p) => /^https?:/.test(p)) });
      await logDesk(db, {
        entity: "season",
        entityId: season.id,
        action: "episode",
        text: `Episode ${f.episode}: ${plural(add.length, "credit")} added for its last votes, for whoever lived through them · from the library, two sources each`,
        after: { episode: f.episode },
        undo: { ...undoOf(w), quiet: true, recap: null },
        userId: null,
      });
      report.kept = o.go;
      return report;
    },
    (r) => r.kept
  );
}
