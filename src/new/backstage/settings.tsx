"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, Check, Lock, LockOpen, RotateCcw, Trash2 } from "lucide-react";
import { lockTime } from "../clock";
import { backstage, gameAdmin, gamesApi, useEndGames, type DeletePreview, type EndGame, type GameSettings, type LockState } from "../data";
import { Choice, Choices } from "../manage/choice";
import { spanName } from "@/lib/game/spans";
import type { ShowData } from "../screens/show-space";
import { Ask } from "../settings/controls";
import { ActionRow, RowBox, Rows, Under, UnderRows, ValueRow } from "../settings/rows";
import { HoldSheet } from "../ui/guards";
import { toast } from "../ui/toast";
import { Stepper } from "./waivers";
import { startWord } from "@/lib/sports/make-game";

// Backstage › Game settings (the mock's settings.js bsSettings, docs/PLAN-new-design.md step 6a): organised by the question
// people have, in plain words, each choice saying what it does, Recommended marked, a dot on anything changed from it and
// "Reset to recommended" beside it. Every change saves at once with Undo on the toast (tier 1) and a line in Recent changes.
// What everyone drafted is fixed once the draft starts: a Weekly Lineup's team size (more starters come off the bench) and
// Outlast's team. Last: put a game away (it asks, and has Undo) or delete it (red; after a hold, restorable for 30 days from Recent
// changes: step 10 part 2b). A Commissioner changes these; a Game admin reads them. Competitive mode (step 15 part 4, the mock's Lock it down):
// one switch for every game you run here; while it's on, nobody new joins and the lineup sizes, Who can join and Scoring rules
// are frozen for the season. First in each game with lineups or picks, its lock (2026-10-27): the icon and label say whether
// this episode's are locked; Auto locks them at its start, Override (whoever runs the game: Commissioner or Game admin) does
// the opposite: open past the start (the honour system, for a couch that sat down late) or locked early. Results lock it for good.

export function useAfter() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["new-design"] });
}

/** The toast's Undo for a change the server logged with a typed undo (Settings Round 3b, rule 6): the same route as Recent changes'
 *  Undo, so it works after a reload too. Null batch: nothing changed, so no Undo. */
export function useServerUndo(seasonId: string, couchId: string | null) {
  const after = useAfter();
  return (batch: string | null | undefined, done = "Undone") =>
    batch && couchId
      ? {
          undo: async () => {
            try {
              await backstage.undo(seasonId, couchId, batch);
              await after();
              toast(done);
            } catch (e) {
              toast.quiet((e as Error).message);
            }
          },
        }
      : undefined;
}

/** A setting saved at once, with Undo on the toast (tier 1) and a line in Recent changes: Backstage's Game settings and a game's own
 *  (Round 4). Only a Commissioner changes these. */
export function useSettingsWrite(seasonId: string, couchId: string | null) {
  const after = useAfter();
  return async (g: GameSettings, body: Parameters<typeof gameAdmin.settings>[3], said: string) => {
    if (!g.commissioner || !couchId) return toast.quiet("Only a Commissioner changes these");
    try {
      const r = await gameAdmin.settings(seasonId, couchId, g.leagueId, body);
      await after();
      if (!r.batch) return;
      const batch = r.batch;
      toast(said, {
        undo: async () => {
          try {
            await backstage.undo(seasonId, couchId, batch);
            await after();
            toast("Undone");
          } catch (e) {
            toast.quiet((e as Error).message);
          }
        },
      });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
}

/**
 * A Prediction Sheet's questions (step A4 part 2 of docs/PLAN-start-a-game-gpt.md): its own, then what else the show's moments can
 * ask, each with when it's asked and what it earns. A Commissioner switches them until the game starts (its first lock, when
 * answers are in), never while it's locked down; at least one stays on. Saved at once, with the server's Undo on the toast and in
 * Recent changes (Settings Round 3b: the list as it was, written back with the show's ctx).
 */
export function SheetQuestions({ seasonId, couchId, g, q }: { seasonId: string; couchId: string; g: GameSettings; q: NonNullable<GameSettings["questions"]> }) {
  const after = useAfter();
  const undo = useServerUndo(seasonId, couchId);
  const [busy, setBusy] = useState(false);
  const on = q.list.filter((x) => x.on).map((x) => x.id);
  const send = async (ids: string[], said: string) => {
    setBusy(true);
    try {
      const r = await gameAdmin.questions(seasonId, couchId, g.leagueId, ids);
      await after();
      toast(said, undo(r.batch));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-settings="questions">
      <p className="type-small mb-2 text-muted-foreground">{q.why ?? "Yours to change till the game starts: after that, answers are in."}</p>
      <div className="overflow-hidden rounded-[4px] bg-secondary">
      {q.list.map((x) => (
        <button
          key={x.id}
          type="button"
          role="checkbox"
          aria-checked={x.on}
          disabled={!q.editable || busy}
          data-settings-question={x.id}
          onClick={() => {
            if (x.on && on.length === 1) return toast.quiet("A Prediction Sheet asks at least one question");
            const ids = x.on ? on.filter((id) => id !== x.id) : [...on, x.id];
            void send(ids, x.on ? `Took off "${x.ask}"` : `Added "${x.ask}"`);
          }}
          className="nd-press flex min-h-[54px] w-full items-center gap-3 border-t border-border px-3 py-2 text-left first:border-t-0 disabled:cursor-default"
        >
          <span
            aria-hidden
            className={`grid size-6 flex-none place-items-center rounded-[3px] ${x.on ? (q.editable ? "bg-foreground text-background" : "bg-muted-foreground text-background") : "outline-[1.5px] -outline-offset-[1.5px] outline-edge"}`}
          >
            {x.on && <Check className="size-4" strokeWidth={3} />}
          </span>
          <span className="min-w-0 flex-1">
            <b className="type-row block">{x.ask}</b>
            <small className="type-small block text-muted-foreground">{x.line}</small>
          </span>
        </button>
      ))}
      </div>
    </div>
  );
}

/** How a Weekly Lineup works: who scores each week and the bench (its steppers), from the next episode on. Backstage's Game settings
 *  and a game's own settings (Round 4: game-settings.tsx). */
export function LineupControl({ g, can, write, compact, word = "Episode" }: { g: GameSettings; can: boolean; write: (g: GameSettings, body: Parameters<typeof gameAdmin.settings>[3], said: string) => Promise<void>; compact?: boolean; word?: string }) {
  const L = g.lineup!;
  const lineupChanged = L.starters !== L.rec.starters || (!g.draftStarted && L.bench !== L.rec.bench);
  const ep = word.toLowerCase();
  return (
    <div data-settings="lineup" data-compact={compact || undefined}>
      <div className="overflow-hidden rounded-[4px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border">
        <Stepper
          title={`Who scores each ${ep}`}
          line={g.lockedDown ? "Frozen for the season" : undefined}
          value={String(L.starters)}
          disabled={!can}
          atMin={L.starters <= 1}
          atMax={L.starters >= L.max.starters}
          onStep={(d) => write(g, { set: { activeSlots: L.starters + d }, text: `Changed who scores each week to ${L.starters + d}` }, `${L.starters + d} score each ${ep} from ${word} ${g.from ?? "next"}`)}
        />
        {g.draftStarted ? (
          <div className="flex min-h-[60px] items-center justify-between px-3 py-2">
            <span>
              <b className="type-row block">On the bench</b>
              <small className="type-small block text-muted-foreground">More who score come off the bench</small>
            </span>
            <b className="type-num w-11 text-center text-num">{L.bench}</b>
          </div>
        ) : (
          <Stepper
            title="On the bench"
            line={g.lockedDown ? "Frozen for the season" : "They don’t score till you start them"}
            value={String(L.bench)}
            disabled={!can}
            atMin={L.bench <= 0}
            atMax={L.bench >= L.max.bench}
            onStep={(d) => write(g, { set: { benchSlots: L.bench + d }, text: `Changed the bench to ${L.bench + d}` }, `${L.bench + d} on the bench`)}
          />
        )}
      </div>
      <p className="type-small mt-2 text-muted-foreground">
        {g.from ? `From ${word} ${g.from}.` : `From the next ${ep}.`} Nobody loses points they have.
      </p>
      {lineupChanged && can && (
        <button type="button" data-reset="lineup" onClick={() => write(g, { reset: "lineup" }, `Back to recommended: ${L.rec.starters} score each week`)} className="min-h-11 text-body-small font-semibold underline underline-offset-[3px]">
          Back to {L.rec.starters} and {L.rec.bench}, as it started
        </button>
      )}
    </div>
  );
}

/** Who can join: the choices, Recommended marked, or the game's own rule when it decides (Round 4 reuses it). */
export function JoinControl({ g, can, write }: { g: GameSettings; can: boolean; write: (g: GameSettings, body: Parameters<typeof gameAdmin.settings>[3], said: string) => Promise<void>; compact?: boolean }) {
  return (
    <div data-settings="joining">
      {g.joining.fixed && !g.lockedDown ? (
        // Its own teams at its own pace (BACKLOG 68): the game decides who joins, so it's said, not offered as a choice that does
        // nothing (StateLogic.GhostLogic.joinMode: anyone until its draft starts, nobody after).
        <p data-join-fixed={g.joining.mode} className="type-small text-muted-foreground">
          {g.joining.mode === "open" ? "Anyone on the couch, until the draft starts. After that everyone keeps their own team." : g.draftStarted ? "Nobody new since the draft started: everyone keeps their own team." : "Closed to new players."}
        </p>
      ) : (
        <Choices label="Who can join">
          {(
            [
              ["open", "Anyone here", "They join by themselves, and can catch up on what they missed", "Anyone on the couch can join"],
              ["ask", "They ask first", g.shared || g.questions || g.gameType === "pickem" ? "You say yes or no" : "Everyone’s teams are taken, so a new one needs your yes", "New players ask first"],
              ["locked", "Nobody new", "It’s full for the season", "Closed to new players"],
            ] as const
          )
            .filter(([mode]) => mode !== "open" || g.joining.rec === "open")
            .map(([mode, t, d, line]) => (
              <Choice
                key={mode}
                data={`join-${mode}`}
                dataset={{ "data-join": mode }}
                title={t}
                line={d}
                recommended={mode === g.joining.rec}
                chosen={g.joining.mode === mode}
                why={can ? null : "Frozen for the season"}
                onPick={() => g.joining.mode !== mode && void write(g, { set: { joinMode: mode }, text: line }, `Saved: ${g.name || g.gameName}, ${t.toLowerCase()}`)}
              />
            ))}
        </Choices>
      )}
    </div>
  );
}

/**
 * This episode's lineups or picks (Settings Round 3b, BACKLOG 157): a line, value first, whose value is the state by its effect,
 * opened in place to the states reachable now, each a chosen-with-a-tick card saying what it does to people. Before the episode airs:
 * open until it does (the game's rule) or locked early; after: the game's rule (open to whoever hasn't watched, where late moves are
 * on; locked at airtime where they aren't), open to everyone, or locked for everyone; once its results are in, locked for good, with
 * nothing to choose. Each saves at once, with the server's Undo (backstage-games.ts lockWrite). A state that isn't the game's own rule
 * carries a quiet "By hand" tag, so a normal night reads calm and nothing competes with the yellow (PFD R2).
 */
export function LockRow({ seasonId, couchId, g, lock, word, sport = false, open, onToggle }: { seasonId: string; couchId: string; g: GameSettings; lock: NonNullable<GameSettings["lock"]>; word: string; sport?: boolean | string; open: boolean; onToggle: () => void }) {
  const after = useAfter();
  const undo = useServerUndo(seasonId, couchId);
  const [busy, setBusy] = useState(false);
  const ep = `${word} ${lock.episode}`;
  const at = lock.airsAt ? lockTime(Date.parse(lock.airsAt)) : null;
  const final = lock.why === "results";
  const what = lock.what;
  const states = lockStates(lock, word, at, sport);
  const now = states.find((x) => x.state === lock.state) ?? states[0];
  const set = async (state: LockState) => {
    if (final || busy || state === lock.state) return;
    setBusy(true);
    try {
      const r = await gameAdmin.lock(seasonId, couchId, g.leagueId, state);
      await after();
      const said = states.find((x) => x.state === state)?.said ?? "saved";
      toast(`${ep}'s ${what}: ${said}`, undo(r.batch, `${ep}'s ${what}: back as they were`));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const unusual = !final && lock.state !== "auto";
  const title = `${ep}’s ${what}`;
  return (
    <RowBox data-settings-lock={lock.closed ? "locked" : "open"} data-lock-state={final ? "final" : lock.state}>
      <ValueRow
        data="lock"
        icon={lock.closed ? Lock : LockOpen}
        title={title}
        value={final ? "Shut" : now.value}
        line={final ? "Its results are in" : unusual ? <span data-lock-by-hand>Changed by hand</span> : undefined}
        unfolds={final ? undefined : open}
        onClick={final ? undefined : onToggle}
      />
      {open && !final && (
        <Under data="lock">
          <Choices data-lock-choices="" label={title}>
            {states.map((x) => (
              <Choice key={x.state} data={`lock-${x.state}`} title={x.title} line={x.line} tag={x.state === "auto" ? "The game’s own rule" : null} chosen={lock.state === x.state} onPick={() => void set(x.state)} />
            ))}
          </Choices>
        </Under>
      )}
    </RowBox>
  );
}

/** The states a lock can take now, by their effect (BACKLOG 157): two before airtime, three after (two where late moves are off). */
export function lockStates(lock: NonNullable<GameSettings["lock"]>, word: string, at: string | null, sport: boolean | string = false): { state: LockState; title: string; /** On its row, two or three words. */ value: string; line: string; short: string; said: string }[] {
  // A sport's week shuts at its start, not when it airs (lane 6 part 6: "Locks itself when it airs" on an NFL game's Settings), in
  // the sport's word (`sport` its league: "at tip-off" on the NBA, release 1.1).
  if (sport) {
    const w = startWord(typeof sport === "string" ? sport : null);
    const kick = (t: string) => t.replace(/\bwhen it starts\b/g, `at ${w}`).replace(/\bbefore it airs\b/g, `before ${w}`).replace(/\btill it airs\b/g, `till ${w}`).replace(/\bwhen it airs\b/g, `at ${w}`).replace(/\bwhen it aired\b/g, `at ${w}`).replace(/\bairtime\b/g, w).replace(/\bairs\b/g, "starts");
    // Rule 2: once it's kicked off nobody moves, watched or not, so there's no opening it again (no honor system).
    const states = lockStates(lock, word, at).filter((x) => !lock.aired || x.state !== "open");
    return states.map((x) => ({ ...x, title: kick(x.title), value: kick(x.value), line: kick(x.line), short: kick(x.short), said: kick(x.said) }));
  }
  const next = `the next ${word.toLowerCase() === "ep" ? "episode" : word.toLowerCase()}`;
  if (!lock.aired)
    return [
      // Where nobody's cut off for watching late, it's no deadline: a time here made the row under it false.
      lock.late
        ? { state: "auto", title: "Open till you watch", value: "Open", line: "Yours goes in as you start watching, or when the next one airs.", short: "Yours goes in when you watch", said: "open till you watch" }
        : { state: "auto", title: at ? `Open till ${at}` : "Open till it airs", value: at ? `Till ${at}` : "Till it airs", line: "Nobody has to do anything: they go in as it starts.", short: "They go in when it airs", said: "open till it airs" },
      { state: "locked", title: "Shut early", value: "Shut", line: "Everyone’s is set now. Open it again any time before it airs.", short: "Nobody can change theirs", said: "shut early" },
    ];
  const rule = lock.late
    ? { state: "auto" as const, title: "Open to whoever hasn't watched", value: "Till they watch", line: `Shut for anyone who’s watched. The rest have till they watch, or ${next} airs.`, short: "Shut for anyone who's watched", said: "open to whoever hasn't watched" }
    : { state: "auto" as const, title: "Shut when it aired", value: "Shut", line: "Everyone’s went in when it aired.", short: "Shut when it aired", said: "shut when it aired" };
  return [
    rule,
    { state: "open", title: "Open to everyone", value: "Open to all", line: "For a couch that sat down late: everyone can still change theirs, watched or not.", short: "Anyone can still change theirs", said: "open to everyone" },
    ...(lock.late ? [{ state: "locked" as const, title: "Shut for everyone", value: "Shut", line: "Nobody changes theirs now, watched or not.", short: "Nobody can change theirs", said: "shut for everyone" }] : []),
  ];
}

/**
 * How long it runs (step 6 of docs/PLAN-sports-data.md): to the season's end or through an episode, changed before its end is
 * reached, to one still to come; frozen once it's over, or while it's locked down. Where it starts (step A3 of
 * docs/PLAN-start-a-game-gpt.md): any episode still to come, up to its end, or when a phase of the season still to come starts,
 * until its first one airs. A game waiting for its phase says so ("Starts when Merged starts") and has no end to choose until
 * its start is settled; once it is, "Starts with Merged, at Episode 9". `compact`: Round 4's line above it says what it is.
 */
export function HowLong({
  g,
  words,
  can,
  write,
  compact,
}: {
  g: GameSettings;
  words: ShowData["words"];
  can: boolean;
  write: (g: GameSettings, body: Parameters<typeof gameAdmin.settings>[3], said: string) => Promise<void>;
  compact?: boolean;
}) {
  const part = { singular: words.episode.toLowerCase(), plural: words.episodes.toLowerCase() };
  const sp = g.span;
  // Step 2.7: a sport's season that goes on into its playoffs: no end is through its final, and its regular season's end says so.
  const po = sp.playoffs;
  const say = (to: number | null) => (to === null ? (po ? `through ${po.final}` : "to the season's end") : `through ${words.episode} ${to}${po && to === po.through ? ", the regular season" : ""}`);
  // Settings Round 3b (A15): an end at a phase reads as one ("until Merged starts"), its last episode once that's known.
  const until = sp.endPhase ? `until ${sp.endPhase.name} starts${sp.to !== null ? ` (through ${words.episode} ${sp.to})` : ""}` : null;
  const now =
    sp.from === null
      ? `When ${sp.phase?.name ?? "its phase"} starts, ${until ?? say(sp.to)}`
      : until
        ? `${words.episode} ${sp.from} ${until}`
        : sp.to === null
          ? po ? `${words.episode} ${sp.from} through ${po.final}` : `${words.episode} ${sp.from} to the season's end`
          : spanName(sp.from, sp.to, part);
  // A phase start (step A3), waiting or settled (its first episode still to come, or aired).
  const phaseLine = sp.phase ? (sp.from === null ? `Starts when ${sp.phase.name} starts` : `${sp.started ? "Started" : "Starts"} with ${sp.phase.name}, at ${words.episode} ${sp.from}`) : null;
  const open = can && !sp.over;
  // The phases it can start with: those still to come, and the one it starts with now.
  const phases = sp.phase && !sp.phases.some((p) => p.id === sp.phase?.id) ? [{ ...sp.phase, at: sp.from }, ...sp.phases] : sp.phases;
  // Its start moves until its first episode airs, to another still to come, or to a phase.
  const moveStart = open && !sp.started && (sp.starts.some((e) => e.number !== sp.from || !!sp.phase) || phases.some((p) => p.id !== sp.phase?.id));
  const startValue = sp.phase ? `phase:${sp.phase.id}` : String(sp.from);
  return (
    <div data-settings="span" data-compact={compact || undefined}>
      <div className="rounded-[4px] bg-secondary p-3">
        <b data-span-now className="type-row block">
          {sp.over ? `Final · ${now}` : now}
        </b>
        {phaseLine && sp.from !== null && (
          <small data-span-phase className="block text-detail leading-snug">
            {phaseLine}
          </small>
        )}
        <small className="block text-detail leading-snug text-muted-foreground">
          {sp.over
            ? sp.from === null
              ? "The season ended before its phase started."
              : "It's over: its last one is in, so its end stays."
            : g.lockedDown
              ? "Frozen for the season"
              : sp.from === null
                ? `It waits for ${sp.phase?.name ?? "its phase"} to start, then plays from the first ${part.singular} it can. Nothing before then counts; the draft can happen first.`
                : moveStart
                  ? `Move its start before ${words.episode} ${sp.from} airs, its end before it's reached. Only what's between them scores.`
                  : `Change its end before it's reached. Nothing after its last ${part.singular} scores.`}
        </small>
        {moveStart && (
          <label className="mt-2 flex min-h-11 items-center gap-2.5 border-t border-border pt-2">
            <span className="flex-none text-detail text-muted-foreground">Starts</span>
            <select
              data-span-start
              value={startValue}
              onChange={(e) => {
                const v = e.target.value;
                const p = v.startsWith("phase:") ? phases.find((x) => x.id === v.slice(6)) : undefined;
                if (p) {
                  void write(g, { set: { startPhase: p.id }, text: `Changed where ${g.gameName} starts: when ${p.name} starts` }, `${g.gameName} starts when ${p.name} starts`);
                  return;
                }
                const from = Number(v);
                void write(g, { set: { startEpisode: from }, text: `Changed where ${g.gameName} starts: ${words.episode} ${from}` }, `${g.gameName} starts with ${words.episode} ${from}`);
              }}
              className="h-11 min-w-0 flex-1 truncate rounded-[3px] bg-background px-2.5 text-row font-semibold"
            >
              {phases.map((p) => (
                <option key={`phase:${p.id}`} value={`phase:${p.id}`}>
                  When {p.name} starts{p.at !== null ? ` · ${words.episode} ${p.at}` : ""}
                </option>
              ))}
              {sp.starts.map((e) => (
                <option key={e.number} value={e.number}>
                  With {words.episode} {e.number}
                </option>
              ))}
            </select>
          </label>
        )}
        {open && sp.from !== null && (
          <label className="mt-2 flex min-h-11 items-center gap-2.5 border-t border-border pt-2">
            <span className="flex-none text-detail text-muted-foreground">Ends</span>
            <select
              data-span-end
              value={sp.endPhase ? `phase:${sp.endPhase.id}` : sp.to === null ? "" : String(sp.to)}
              onChange={(e) => {
                const v = e.target.value;
                const p = v.startsWith("phase:") ? [...(sp.endPhase ? [sp.endPhase] : []), ...sp.endPhases].find((x) => x.id === v.slice(6)) : undefined;
                if (p) {
                  void write(g, { set: { endPhase: p.id }, text: `Changed how long ${g.gameName} runs: until ${p.name} starts` }, `${g.gameName} runs until ${p.name} starts`);
                  return;
                }
                const to = v ? Number(v) : null;
                void write(g, { set: { endEpisode: to }, text: `Changed how long ${g.gameName} runs: ${say(to)}` }, `${g.gameName} runs ${say(to)}`);
              }}
              className="h-11 min-w-0 flex-1 truncate rounded-[3px] bg-background px-2.5 text-row font-semibold"
            >
              <option value="">{po ? `Through ${po.final}` : "At the season\u2019s end"}</option>
              {sp.endPhase && !sp.endPhases.some((p) => p.id === sp.endPhase?.id) && <option value={`phase:${sp.endPhase.id}`}>Until {sp.endPhase.name} starts</option>}
              {sp.endPhases.map((p) => (
                <option key={`phase:${p.id}`} value={`phase:${p.id}`}>
                  Until {p.name} starts{p.at !== null ? ` · after ${words.episode} ${p.at - 1}` : ""}
                </option>
              ))}
              {sp.ends.map((e) => (
                <option key={e.number} value={e.number}>
                  Through {words.episode} {e.number}
                  {po && e.number === po.through ? " · the regular season" : po && e.number === po.fantasy ? " · the fantasy season" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

// ---------- away with a game (step 10 part 2b) ----------

function useAway(seasonId: string, couchId: string) {
  const after = useAfter();
  return {
    archive: async (g: EndGame) => {
      const r = await gamesApi.archive(seasonId, couchId, g.leagueId);
      await after();
      toast(`${g.name || g.gameName} put away. It stays on the trophy shelf`, {
        undo: async () => {
          try {
            await backstage.undo(seasonId, couchId, r.batch);
            await after();
            toast("Undone");
          } catch (e) {
            toast.quiet((e as Error).message);
          }
        },
      });
    },
    unarchive: async (g: EndGame) => {
      try {
        await gamesApi.unarchive(seasonId, couchId, g.leagueId);
        await after();
        toast(`${g.name || g.gameName} is back: it scores again`);
      } catch (e) {
        toast.quiet((e as Error).message);
      }
    },
  };
}

/** A game's own way out, last on its page: put it away (it asks where it stands, and has Undo), then delete it, red, behind a hold. */
export function AwayRows({ seasonId, couchId, leagueId }: { seasonId: string; couchId: string; leagueId: string }) {
  const g = (useEndGames(seasonId, couchId).data?.games ?? []).find((x) => x.yours && x.leagueId === leagueId);
  const after = useAfter();
  const away = useAway(seasonId, couchId);
  const [asking, setAsking] = useState(false);
  const [hold, setHold] = useState<DeletePreview | null | false>(false);
  if (!g) return null;
  const name = g.name || g.gameName;
  const askDelete = async () => {
    setHold(null);
    try {
      setHold(await gamesApi.deletePreview(seasonId, couchId, g.leagueId));
    } catch (e) {
      setHold(false);
      toast.quiet((e as Error).message);
    }
  };
  return (
    <div data-end-games>
      <Rows data="away">
        <RowBox data-end="archive">
          {g.archived ? <ActionRow icon={RotateCcw} title="Bring it back" line="It scores again, with what came in meanwhile" action={() => away.unarchive(g)} /> : <ValueRow icon={Archive} title="Put it away" unfolds={asking} onClick={() => setAsking(!asking)} />}
          {asking && !g.archived && (
            <Under data="archive">
              <Ask
                data="archive"
                title={`Put ${name} away?`}
                line="It stops scoring. It stays on the trophy shelf, and you can bring it back."
                keep="Keep it going"
                go="Put it away"
                onKeep={() => setAsking(false)}
                action={async () => {
                  await away.archive(g);
                  setAsking(false);
                }}
              />
            </Under>
          )}
        </RowBox>
        <RowBox data-end="delete">
          <ActionRow leave icon={Trash2} title="Delete it for everybody" action={askDelete} />
        </RowBox>
      </Rows>
      <HoldSheet
        open={hold !== false}
        onOpenChange={(o) => !o && setHold(false)}
        title={`Delete ${name}?`}
        consequence={hold ? hold.consequence : null}
        cta="delete"
        alt={
          !g.archived
            ? {
                label: "Put it away instead",
                line: "It keeps everything on the trophy shelf, and just stops scoring.",
                onClick: () => {
                  setHold(false);
                  void away.archive(g).catch((e) => toast.quiet((e as Error).message));
                },
              }
            : undefined
        }
        onConfirm={async () => {
          if (!hold) return;
          await gamesApi.delete(seasonId, couchId, hold.leagueId);
          await after();
          toast("Deleted. You can restore it from Recent changes for 30 days");
        }}
      />
    </div>
  );
}

/** Games you run's last row: the ones you've put away, shut under how many, each a tap from coming back. */
export function PutAway({ seasonId, couchId }: { seasonId: string; couchId: string }) {
  const mine = (useEndGames(seasonId, couchId).data?.games ?? []).filter((g) => g.yours && g.archived);
  const away = useAway(seasonId, couchId);
  const [open, setOpen] = useState(false);
  if (!mine.length) return null;
  return (
    <Rows data="put-away">
      <RowBox data-end-games="">
        <ValueRow data="put-away" icon={Archive} title="Put away" value={`${mine.length} ${mine.length === 1 ? "game" : "games"}`} unfolds={open} onClick={() => setOpen(!open)} />
        {open && (
          <UnderRows>
            {mine.map((g) => (
              <RowBox key={g.leagueId} data-end-game={g.leagueId}>
                <ActionRow title={g.name || g.gameName} line={g.name && g.name !== g.gameName ? g.gameName : undefined} cta="Bring back" action={() => away.unarchive(g)} />
              </RowBox>
            ))}
          </UnderRows>
        )}
      </RowBox>
    </Rows>
  );
}
