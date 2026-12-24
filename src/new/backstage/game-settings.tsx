"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, BookOpen, CalendarRange, ClipboardList, History, Lock, PencilLine, Sparkles, Star, Timer, UserPlus, Users, type LucideIcon } from "lucide-react";
import { lockTime } from "../clock";
import { backstage, gameAdmin, gamesApi, useBackstage, useChanges, useGameSettings, useHome, useLeaguesNow, useMembers, useWaiversAdmin, type GameSettings, type WaiverAdminGame } from "../data";
import { DidntLoad } from "../couch/people-table";
import { JobRow, RUNNER_JOBS, toReplace } from "../manage/jobs";
import { WhoIsPlaying } from "../manage/people";
import { manageApi } from "../settings/api";
import { FactRow, RowBox, Rows, RowsHead, ToggleRow, Under, UnderRows, ValueRow } from "../settings/rows";
import { Stepper, WaiverJob, WaiverRule, waiverRuleShort, WaiverWeek } from "./waivers";
import { Choice, Choices } from "../manage/choice";
import { NewMoments, newMomentsValue } from "../manage/moments";
import { dayWord } from "./changes";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { PushedPage, usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { kindOf, spanName } from "@/lib/game/spans";
import { builtName, byMatchup, sportsTitle } from "@/lib/sports/game-title";
import { startWord } from "@/lib/sports/make-game";
import { AwayRows, HowLong, JoinControl, LineupControl, LockRow, SheetQuestions, useAfter, useServerUndo, useSettingsWrite } from "./settings";
import { seasonTail } from "@/lib/game/season-name.js";

// **Manage this game** (docs/design-round/look-couch-spec.md; settings Round 3a and Round 4 before it): the one page a game's runner reaches from
// the game itself, in your page's own rows: what needs you, this episode's lock, how it plays, who's playing, the rules it shares with the couch's
// other games here, its name, and away with it, last. Every rule is a row with how it's set at the right; it opens under itself, one at a time, and
// saves as it's tapped, with Undo. One that can't change says why. Pushed over the game (its ⋯ menu) or over Games you run (the list of the games
// you run here); a link opens it: ?page=game-settings&game=<league id>, and &line=<pace | lineup | questions | joining | length> with that open.

type Write = ReturnType<typeof useSettingsWrite>;
/** The page that holds one game's settings, pushed over wherever it's opened from (`?page=game-settings&game=<league id>`). */
export function useGameSettingsPage() {
  return usePushedPage("game-settings", ["game", "from", "line"]);
}

const joinWords = { open: "Anyone here", ask: "They ask first", locked: "Nobody new" } as const;
const oneEpisode = (g: GameSettings) => g.span.from !== null && g.span.to !== null && g.span.from === g.span.to;

/** A game's open window for replacements: when they go in, and who still has somebody to replace. */
interface DueWindow {
  due: string;
  owing: NonNullable<WaiverAdminGame["owing"]>;
}

/** What a game's next waiting on, who still has to, and when: a window for replacements before the episode's own moves, else that it's in, or how far it
 *  runs. */
function waitsOn(g: GameSettings, word: string, window: DueWindow | null): { value: string; what?: string } {
  if (g.span.over) return { value: "Over" };
  if (g.span.from === null) return { value: `Starts with ${g.span.phase?.name ?? "its phase"}` };
  const airs = g.lock && !g.lock.closed && g.lock.airsAt ? g.lock.airsAt : null;
  if (window && (!airs || Date.parse(window.due) <= Date.parse(airs))) return { value: `by ${lockTime(Date.parse(window.due))}`, what: toReplace(window.owing) };
  if (g.lock?.closed) return { value: `${word} ${g.lock.episode} is in` };
  // Whoever runs it is asked on their own pages, so it's the others: "The other 3 still to pick", "2 of the other 3 still to set a lineup".
  const n = g.missing?.people.length ?? 0;
  const who = g.missing && (n >= g.missing.of ? (n === 1 ? "The other one" : `The other ${n}`) : `${n} of the other ${g.missing.of}`);
  if (airs) return { value: `by ${lockTime(Date.parse(airs))}`, what: n ? `${who} still to ${g.missing!.kind === "lineup" ? "set a lineup" : "pick"}` : `${g.lock!.what === "picks" ? "Picks" : "Lineups"} due` };
  return { value: g.lock ? "Open" : g.draftStarted || !g.team ? "Nothing due" : "Not drafted yet" };
}

// ---------- the list ----------

function ListRow({ g, word, window, onOpen }: { g: GameSettings; word: string; window: DueWindow | null; onOpen: (id: string) => void }) {
  const waits = waitsOn(g, word, window);
  return (
    <RowBox data-settings-row={g.leagueId}>
      <ValueRow data={`game-${g.leagueId}`} title={g.name} line={waits.what} value={waits.value} onClick={() => onOpen(g.leagueId)} />
    </RowBox>
  );
}

/** Games you run: the ones running, a row each (what needs you is over the list, said once); a night's games by episode and the finished ones shut, each
 *  with how many are in it. */
export function SettingsList({ seasonId, couchId, games, show, needs, onOpen }: { seasonId: string; couchId: string; games: GameSettings[]; show: ShowData; /** The games something's waiting on you in. */ needs: Set<string>; onOpen: (id: string) => void }) {
  const E = show.words.episode;
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const after = useAfter();
  // An open window for replacements comes due before the episode does.
  const windows = new Map((useWaiversAdmin(seasonId, games.some((g) => g.waivers) ? couchId : null).data?.games ?? []).flatMap((w) => (w.period?.phase === "open" && w.period.due && w.owing ? [[w.leagueId, { due: w.period.due, owing: w.owing }] as const] : [])));
  const windowOf = (g: GameSettings) => windows.get(g.leagueId) ?? null;
  const running = games.filter((g) => !g.span.over && !oneEpisode(g));
  const nights = games.filter((g) => !g.span.over && oneEpisode(g));
  // Finished: newest first (by where each ended).
  const done = games.filter((g) => g.span.over).sort((a, b) => (b.span.to ?? Infinity) - (a.span.to ?? Infinity) || a.name.localeCompare(b.name));
  // The finished ones put away at once, one Undo for them all (the user's call on Round 4's story).
  const toArchive = done.filter((g) => g.commissioner);
  const archiveAll = async () => {
    const r = await gamesApi.archiveAll(seasonId, couchId, toArchive.map((g) => g.leagueId));
    await after();
    toast(`Put away ${r.archived} finished ${r.archived === 1 ? "game" : "games"}. They stay on the trophy shelf`, {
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
  };
  const eps = [...new Set(nights.map((g) => g.span.from as number))].sort((a, b) => a - b);
  const fold = (key: string, title: string, list: GameSettings[]) => {
    const on = opened.has(key);
    return (
      <RowBox key={key} data-settings-fold={key}>
        <ValueRow data={`fold-${key}`} title={title} value={`${list.length} ${list.length === 1 ? "game" : "games"}`} due={!on && list.some((g) => needs.has(g.leagueId))} unfolds={on} onClick={() => setOpened(new Set(on ? [...opened].filter((k) => k !== key) : [...opened, key]))} />
        {on && (
          <UnderRows>
            {list.map((g) => (
              <ListRow key={g.leagueId} g={g} word={show.words.ep} window={windowOf(g)} onOpen={onOpen} />
            ))}
            {key === "done" && toArchive.length > 1 && (
              <div className="p-3.5">
                <Btn wide small data-archive-all action={archiveAll}>
                  Put all {toArchive.length} away
                </Btn>
              </div>
            )}
          </UnderRows>
        )}
      </RowBox>
    );
  };
  return (
    <div data-settings-list className="flex flex-col gap-3.5">
      {running.length > 0 && (
        <Rows data="running">
          {running.map((g) => (
            <ListRow key={g.leagueId} g={g} word={show.words.ep} window={windowOf(g)} onOpen={onOpen} />
          ))}
        </Rows>
      )}
      {eps.length > 0 && <Rows data="nights">{eps.map((n) => fold(`ep-${n}`, `${E} ${n} only`, nights.filter((g) => g.span.from === n)))}</Rows>}
      {done.length > 0 && <Rows data="done">{fold("done", "Finished", done)}</Rows>}
    </div>
  );
}

// ---------- a game's settings ----------

/** A rule as a row: how it's set at the right, what changes it under it, one open at a time. One that can't change says why, and has nothing to tap. */
function SettingLine({
  id,
  icon,
  label,
  value,
  line,
  fixed,
  open,
  onToggle,
  href,
  children,
}: {
  id: string;
  icon: LucideIcon;
  label: string;
  value?: string | null;
  line?: ReactNode;
  /** Can't change: its reason, or `true` for somebody who only helps run it (said once, at the top). */
  fixed?: string | true | null;
  open?: boolean;
  onToggle?: () => void;
  href?: string;
  children?: ReactNode;
}) {
  return (
    <RowBox data-setting-line={id} data-setting-open={open ? "yes" : "no"}>
      {fixed ? (
        <FactRow icon={icon} title={label} value={value} line={typeof fixed === "string" ? fixed : line} />
      ) : (
        <ValueRow icon={icon} title={label} value={value} line={line} href={href} unfolds={href ? undefined : !!open} onClick={onToggle} />
      )}
      {open && !fixed && children && <Under data={id}>{children}</Under>}
    </RowBox>
  );
}

/** When moves lock, in a game played together: when you watch (or the next one airs; the recommended one), or for everybody when it airs. Whether it's
 *  played together at all is chosen when a game starts. */
function PaceCards({ seasonId, couchId, g, can, why, word }: { seasonId: string; couchId: string; g: GameSettings; can: boolean; why: string | null; word: string }) {
  const after = useAfter();
  const undo = useServerUndo(seasonId, couchId);
  const [busy, setBusy] = useState(false);
  const ep = word.toLowerCase();
  const own = g.pace.mode === "own";
  const set = async (mode: "live" | "strict") => {
    if (busy || !can || g.pace.mode === mode) return;
    setBusy(true);
    try {
      const r = await gameAdmin.pace(seasonId, couchId, g.leagueId, mode);
      await after();
      const said = mode === "live" ? "moves are due when you watch" : "moves are due when it airs";
      // Settings Round 3b: the server's Undo (rule 6), not the old value sent back.
      toast(`Saved: ${g.name || g.gameName} · ${said}`, undo(r.batch, `Back as it was: ${g.name || g.gameName}`));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (g.pace.of) return <p className="pb-2 type-body ">A stage follows its game: change it on {g.pace.of}.</p>;
  return (
    <div data-settings="pace" data-pace={g.pace.mode}>
      {!own && (
        <Choices data-settings="late" label="When moves are due">
          <Choice data="late-honour" title="When you watch" recommended line={`Nobody’s cut off for watching late: it’s open till you’ve watched the ${ep}, or the next one airs.`} chosen={g.pace.mode === "live"} why={can ? null : why} onPick={() => void set("live")} />
          <Choice data="late-none" title="When it airs" line="One deadline for everybody, watched or not." chosen={g.pace.mode === "strict"} why={can ? null : why} onPick={() => void set("strict")} />
        </Choices>
      )}
    </div>
  );
}

/** One game's settings, in your page's own rows. */
function GameSettingsBody({ seasonId, couchId, show, g, write, line, siblings }: { seasonId: string; couchId: string; show: ShowData; g: GameSettings; write: Write; line: string | null; siblings: string[] }) {
  const [open, setOpen] = useState<string | null>(line);
  const toggle = (id: string) => setOpen(open === id ? null : id);
  const row = (id: string) => ({ id, open: open === id, onToggle: () => toggle(id) });
  const can = g.commissioner && !g.lockedDown && !g.span.over;
  const E = show.words.episode;
  // A sport's game says a sport's words (lane 6 part 6, the check's P1: "goes home" in an NFL game's Settings).
  const sport = !!show.header?.sportsLeague;
  // Why a line can't change: for somebody who only helps, the top says it once; a Commissioner's say why.
  const why = g.lockedDown ? "Frozen for the season" : g.span.over ? "It’s over" : null;
  const frozen: string | true | null = !g.commissioner ? true : why;
  const sp = g.span;
  const part = { singular: E.toLowerCase(), plural: show.words.episodes.toLowerCase() };
  // Step 2.7: a sport's season that goes on into its playoffs: no end is through its final. A15: one that ends at a phase says so.
  const length = sp.from === null ? `From ${sp.phase?.name ?? "its phase"}` : sp.endPhase ? `Till ${sp.endPhase.name}` : sp.to === null ? (sp.playoffs ? `Through ${sp.playoffs.final}` : sport ? "All season" : "To the finale") : spanName(sp.from, sp.to, part);
  const L = g.lineup;
  const league = show.header?.sportsLeague ?? null;
  const leagueNow = useLeaguesNow(league ? [league] : [])[0]?.data;
  const leagueName = league ? (leagueNow?.leagueName ?? league.split("/").pop()!.toUpperCase()) : null;
  // One game of a sport is that game: no length to choose, and "Game 12" says nothing (lane 6 part 29).
  const oneGame = sport && oneEpisode(g);
  const members = useMembers(seasonId, couchId);
  const runner = members.data?.members.find((m) => m.roles[g.leagueId] === "commissioner")?.name ?? "whoever runs it";
  const changes = useChanges(seasonId, couchId).data?.lines[0];
  // Its jobs: someone asking to join, a draft to set up, nobody to play yet.
  const bs = useBackstage(seasonId, couchId, null);
  // An open window closing soon is the week's own job below (WaiverJob); a "teams are short" one is a job here (Settings Round 3b).
  const jobs = (bs.data?.needs ?? []).filter((n) => RUNNER_JOBS.has(n.id) && n.leagueId === g.leagueId && !(n.id === "waivers" && n.waivers?.kind === "closing"));
  const waivers = useWaiversAdmin(seasonId, g.waivers ? couchId : null).data?.games.find((x) => x.leagueId === g.leagueId) ?? null;
  const window_ = waivers?.period?.phase === "open" ? waivers.period : null;
  const on = g.questions?.list.filter((x) => x.on).length ?? 0;
  const me = useHome().data?.user.id;
  // One word for it everywhere on the page: the lineups, the picks.
  const dueLabel = `${g.lock?.what === "picks" ? "Picks" : g.lock ? "Lineups" : "Moves"} are due`;
  return (
    <div data-game-settings={g.leagueId} data-settings-game={g.gameName} data-settings-league={g.leagueId} className="flex flex-col gap-3.5 px-4 pb-16 pt-4">
      {/* What you do in it, before anything about it: whoever's handed this page may never have played it. */}
      {g.does && (
        <p data-manage-does className="type-body text-pretty">
          {(g.lineup ? g.does.replace(/^Start (\d+) (each \w+)/, (_, n: string, each: string) => `Play ${n} of your ${g.lineup!.starters + g.lineup!.bench} people ${each}`) : g.does)
            .split(" · ")
            .filter(Boolean)
            .map((x) => `${x[0].toUpperCase()}${x.slice(1)}.`)
            .join(" ")}
        </p>
      )}
      {!g.commissioner && !g.span.over && (
        <p data-manage-helper className="type-small px-1 text-muted-foreground">
          You help run it: who&rsquo;s let in, who gets replaced, and shutting an episode early. The rest is {runner}&rsquo;s to change.
        </p>
      )}
      {(jobs.length > 0 || (window_ && waivers?.owing)) && (
        <Rows data="needs">
          <div data-manage-jobs>
            {jobs.map((n, i) => (
              <JobRow key={`${n.id}-${n.request?.id ?? ""}`} seasonId={seasonId} couchId={couchId} need={n} must={i === 0} here />
            ))}
            {window_ && waivers?.owing && <WaiverJob seasonId={seasonId} couchId={couchId} g={waivers} must={!jobs.length} said={toReplace(waivers.owing)} />}
          </div>
        </Rows>
      )}
      <section>
        <RowsHead>{g.commissioner && !frozen ? "What you can change" : "How it plays"}</RowsHead>
        <Rows data="plays">
          {/* A sport's week by its whole word ("Week 9's lineups"), never a code ("Wk 9": lane 6 part 26); a show keeps its "Ep". */}
          {g.lock && !g.span.over && <LockRow seasonId={seasonId} couchId={couchId} g={g} lock={g.lock} word={sport ? show.words.episode : show.words.ep} sport={sport ? (league ?? true) : false} open={open === "lock"} onToggle={() => toggle("lock")} />}
          {/* Rule 2 (lane 6 parts 18 and 19): a sport's moves, lineups and picks, lock at kickoff for everyone at either pace, so there are
              no late moves to choose; the pace only says when you see results. */}
          {sport ? (
            <SettingLine id="pace" icon={Timer} label={dueLabel} value={`At ${startWord(league)}`} fixed={g.pace.mode === "own" ? "Results wait until you’ve caught up" : oneGame ? "Results show as the game goes" : "Results show as the games end"} />
          ) : (
            <SettingLine {...row("pace")} icon={Timer} label={dueLabel} value={g.pace.mode === "strict" ? "When it airs" : "Before you watch"} fixed={g.pace.mode === "own" ? "Each at your own pace, since it started" : frozen}>
              <PaceCards seasonId={seasonId} couchId={couchId} g={g} can={can} why={why} word={E} />
            </SettingLine>
          )}
          {L && (
            <SettingLine {...row("lineup")} icon={Users} label="In a lineup" value={`${L.starters} of your ${L.starters + L.bench}`} fixed={frozen}>
              {/* Release 1 (the user, 2026-12-20): a show's lineup is always full, so an empty slot filling from the bench is no setting
                  (Settings Round 3b's switch is gone); How it plays says the rule. */}
              <LineupControl g={g} can={can} write={write} compact word={E} />
              {/* Lane 6 part 5 (classic setup alone had it): the others see that you've set a lineup, not who, till it locks. */}
              {L.hide !== null && (
                <div data-hide-starters={L.hide ? "on" : "off"} className="-mx-3.5 mt-2 border-t border-border">
                  <ToggleRow
                    data="hide-starters"
                    on={L.hide}
                    disabled={!can}
                    waits
                    title={L.kickoff ? `Hide lineups until ${startWord(league)}` : "Hide lineups until it starts"}
                    line="Others see that you’ve set yours, not who’s in it"
                    onChange={(to) => write(g, { set: { hideStartersUntilLock: to }, text: to ? `Lineups hidden until ${L.kickoff ? startWord(league) : `each ${E.toLowerCase()} starts`}` : "Lineups shown as they're set" }, to ? "Saved: lineups hidden until it starts" : "Saved: lineups shown as they’re set")}
                  />
                </div>
              )}
            </SettingLine>
          )}
          {g.team && (
            <SettingLine {...row("team")} icon={Users} label="Team size" value={`${g.team.size} each`} fixed={g.draftStarted ? "Fixed: the draft has started" : frozen}>
              <TeamSize g={g} write={write} />
            </SettingLine>
          )}
          {g.questions && (
            <SettingLine {...row("questions")} icon={ClipboardList} label="Questions" value={`${on} on`} fixed={frozen ?? (g.questions.editable ? null : (g.questions.why ?? "Answers are in"))}>
              <SheetQuestions seasonId={seasonId} couchId={couchId} g={g} q={g.questions} />
            </SettingLine>
          )}
          {/* What everything's worth in this one, and changing it: its own Scoring page, the one place its points are changed. */}
          {g.scoring && <SettingLine id="scoring" icon={Star} label="Scoring" href={paths.scoring(seasonId, g.leagueId)} />}
          {oneGame ? (
            <SettingLine id="length" icon={CalendarRange} label="How long" value="One game" fixed={sp.over ? "It’s over" : "It ends at the final"} />
          ) : (
            <SettingLine {...row("length")} icon={CalendarRange} label="How long" value={length} line={sp.from !== null && !sp.over && sp.to === null && sp.from > 1 ? `From ${E} ${sp.from}` : undefined} fixed={sp.over ? "It’s over" : frozen}>
              <HowLong g={g} words={show.words} can={can} write={write} compact />
            </SettingLine>
          )}
          {/* One control for replacements (C32), opened in place (Round 3a, the user's pick): the week, then how it works. */}
          {g.waivers && (
            <SettingLine {...row("waivers")} icon={ArrowLeftRight} label="Replacements" value={waivers ? waiverRuleShort(waivers) : "…"}>
              {/* (A week open with nobody to replace is no job of anybody's: it's in here, with what runs it.) */}
            {waivers && window_ && !waivers.owing && <WaiverWeek seasonId={seasonId} couchId={couchId} g={waivers} />}
            {waivers ? <WaiverRule seasonId={seasonId} couchId={couchId} g={waivers} /> : <div aria-busy className="mb-2 h-24 animate-pulse rounded-[3px] bg-secondary" />}
            </SettingLine>
          )}
          {/* Settings Round 3b (A17): when the show adds a moment mid-season, and the moments this game has gained. */}
          {g.moments && (
            <SettingLine {...row("moments")} icon={Sparkles} label="When the show adds a twist" value={newMomentsValue(g.moments)}>
              <NewMoments seasonId={seasonId} couchId={couchId} g={g} ep={show.words.ep} names={show.words.names} />
            </SettingLine>
          )}
        </Rows>
      </section>

      <section>
        {/* Settings Round 3b (166): who hasn't set this episode's move, quiet (PFD R2: never colour); their sheet sets it. */}
        <RowsHead>
          Who&rsquo;s playing
          {g.missing && (
            <span data-missing-count className="font-normal">
              , {g.missing.people.length} {g.missing.people.length === 1 ? "hasn’t" : "haven’t"} set {g.missing.kind === "lineup" ? "a lineup" : "a pick"}
            </span>
          )}
        </RowsHead>
        <WhoIsPlaying
          seasonId={seasonId}
          couchId={couchId}
          leagueId={g.leagueId}
          gameName={g.name}
          commissioner={g.commissioner}
          waivers={waivers}
          missing={g.missing}
          ep={show.words.ep}
          names={show.words.names}
          joining={
            <SettingLine {...row("joining")} icon={UserPlus} label="Who can join" value={joinWords[g.joining.mode]} fixed={g.joining.fixed ? (g.joining.mode === "open" ? "Until the draft starts" : "Not after the draft: everyone keeps their own team") : frozen}>
              <JoinControl g={g} can={can} write={write} compact />
            </SettingLine>
          }
        />
      </section>

      <section>
        <RowsHead>
          {siblings.length > 1 ? (sport ? `For all ${siblings.length} of the couch’s ${leagueName ?? "league"} games` : `For all ${siblings.length} games on ${(show.header?.show.name ?? "this show").replace(/^The /, "")} here`) : "The rules"}
        </RowsHead>
        <Rows data="shared">
          {/* A show's: what counts, for every game here (each one's own points are its Scoring page's). A sport's: what each stat is worth. */}
          <SettingLine id="rulebook" icon={sport ? Star : BookOpen} label={sport ? "Scoring" : "This season’s rules"} href={paths.backstage(seasonId, "rules")} />
          <Freeze seasonId={seasonId} couchId={couchId} g={g} games={siblings} />
          <SettingLine id="changes" icon={History} label="Recent changes" value={changes ? [changes.who?.userId === me ? "You" : (changes.who?.name ?? null), dayWord(Date.parse(changes.at)).replace(/^(Today|Yesterday)$/, (d) => (changes.who ? d.toLowerCase() : d))].filter(Boolean).join(", ") : "None yet"} href={paths.backstage(seasonId, "history")} />
        </Rows>
        {/* Which they are (lane 6 part 29: a run of built names said the matchup four times): a sport's games grouped by the matchup they're on. */}
        {sport && siblings.length > 1 && (
          <div data-rules-shared className="type-small px-3.5 pt-2 text-muted-foreground">
            {byMatchup(siblings).map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        )}
      </section>

      {g.commissioner && (
        <>
          <Rename g={g} open={open === "rename"} onToggle={() => toggle("rename")} />
          {/* Away with it: last, after a gap; what can't be simply undone last of all, and red (Round 2's pick, 2026-11-21: the hold says the rest). */}
          <div className="mt-3">
            <AwayRows seasonId={seasonId} couchId={couchId} leagueId={g.leagueId} />
          </div>
        </>
      )}
    </div>
  );
}

function listOf(names: string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Team size, a real control until the draft starts (C40): the server takes it (settingsWrite's teamSize). */
function TeamSize({ g, write }: { g: GameSettings; write: Write }) {
  const t = g.team!;
  const step = (d: number) => {
    const n = Math.min(t.max, Math.max(1, t.size + d));
    if (n !== t.size) void write(g, { set: { teamSize: n } }, `Saved: ${g.name} · teams of ${n}`);
  };
  return (
    <div data-settings="team">
      <Stepper title="Each team" line={t.size === t.rec ? "Recommended" : `Recommended: ${t.rec}`} value={String(t.size)} onStep={step} atMin={t.size <= 1} atMax={t.size >= t.max} disabled={!g.commissioner} />
    </div>
  );
}

/** Freeze rules and joining (was Lock it down, C37): every game you run here, off by default. A Commissioner's, with Undo. */
function Freeze({ seasonId, couchId, g, games }: { seasonId: string; couchId: string; g: GameSettings; games: string[] }) {
  const after = useAfter();
  const undo = useServerUndo(seasonId, couchId);
  const [busy, setBusy] = useState(false);
  const set = async (to: boolean) => {
    if (!g.commissioner) return toast.quiet("Only a Commissioner changes this");
    setBusy(true);
    try {
      const r = await gameAdmin.lockDown(seasonId, couchId, to);
      await after();
      const which = games.length > 1 ? listOf(games) : g.name;
      // Settings Round 3b: the batch's own Undo (it was a second write the other way).
      toast(to ? `Frozen for the season: ${which}` : `Rules and joining open again: ${which}`, undo(r.batch, to ? "Unfrozen" : "Frozen again"));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // A Helper reads it as a value, with whose it is (PFD R2: no dimmed rows).
  if (!g.commissioner)
    return (
      <RowBox data-freeze={g.lockedDown ? "on" : "off"}>
        <FactRow icon={Lock} title="Freeze the rules" value={g.lockedDown ? "On" : "Off"} />
      </RowBox>
    );
  return (
    <RowBox data-freeze={g.lockedDown ? "on" : "off"}>
      <ToggleRow data="freeze" icon={Lock} on={g.lockedDown} disabled={busy} title="Freeze the rules" line="Nobody new, and nothing changes till the end" onChange={(to) => void set(to)} />
    </RowBox>
  );
}

/** Rename this game (A13): the Commissioner's; saved with Undo and a line in Recent changes. */
function Rename({ g, open, onToggle }: { g: GameSettings; open: boolean; onToggle: () => void }) {
  const after = useAfter();
  const [name, setName] = useState(g.name);
  const clean = name.trim().replace(/\s+/g, " ");
  const save = async (to: string, from: string, undoing = false) => {
    await manageApi.rename(g.leagueId, to);
    await after();
    if (open) onToggle();
    toast(undoing ? `Back to ${to}` : `Renamed ${to}`, undoing ? undefined : { undo: () => void save(from, to, true).catch((e) => toast.quiet((e as Error).message)) });
  };
  return (
    <Rows data="name">
      <SettingLine id="rename" icon={PencilLine} label="Name" value={g.name} open={open} onToggle={() => (onToggle(), setName(g.name))}>
        <form data-rename onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2">
          <input
            aria-label="The game's name"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-[3px] bg-secondary px-3 text-body outline-1 -outline-offset-1 outline-input focus-visible:outline-2 focus-visible:outline-ring"
          />
          <Btn small type="submit" tone="ink" className="!h-11" disabled={!clean || clean === g.name} action={() => save(clean, g.name)}>
            Save
          </Btn>
        </form>
      </SettingLine>
    </Rows>
  );
}

/** One game's settings as a page pushed over the game or Backstage. Its data is Backstage's settings read, asked once it opens. */
export function GameSettingsPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const page = useGameSettingsPage();
  const params = useSearchParams();
  const id = params.get("game");
  const couchId = show.couch?.id ?? null;
  const data = useGameSettings(seasonId, couchId, page.open);
  // Who's playing's people asked beside the settings, not after them (lane 6 part 28: they waited for the settings to come back,
  // so the list was still empty at three seconds); the same query its list reads.
  useMembers(seasonId, couchId, page.open);
  const write = useSettingsWrite(seasonId, couchId);
  const g = data.data?.games.find((x) => x.leagueId === id) ?? null;
  const from = params.get("from");
  // Back to the game says what its page is titled: a sport's built name is its kind ("A draft"; lane 6 part 29: the whole built
  // name crowded "Manage this game" to "MANAGE THI...").
  const back = from === "game" ? (g ? (show.header?.sportsLeague && builtName(g.name) ? kindOf(g.name) : g.name) : "Back") : from === "games" ? "Games you run" : (show.header?.show.name ?? "Back").replace(/^The /, "");
  // Titled over the show's picture as its Scoring page is (show/scoring-page.tsx), by the game's own name: which one you're changing is what matters here,
  // and the page's own name is under it. A sport's game goes by
  // what it's on ("A draft · Eagles at Jets, NFL Week 12"), never the team season it's filed under (lane 6 part 29).
  const h = show.header;
  const league = h?.sportsLeague ?? null;
  const showName = h ? `${h.show.name.replace(/^The /, "")}${seasonTail(h)}` : "";
  const titled = league && g && h ? sportsTitle({ name: g.name, from: g.span.from, to: g.span.to, names: h.gameNames ?? null, season: h.show.name, league: league.split("/").pop()!.toUpperCase(), ask: null }) : null;
  return (
    <PushedPage
      open={page.open}
      onClose={page.close}
      title="Manage this game"
      back={back}
      head={
        <header className="scp-top !min-h-[150px]">
          <ShowArt seasonId={`manage-${seasonId}`} artUrl={h?.show.backdropUrl ?? h?.show.artUrl ?? null} name={showName} bare className="scp-art" position="right 20%" />
          <h1 tabIndex={-1} className="type-title text-balance outline-none">
            {g ? (titled?.title ?? g.name) : "Manage this game"}
          </h1>
          <p className="scp-of">{g ? ["Manage this game", titled ? titled.kicker : showName].filter(Boolean).join(" · ") : "\u00a0"}</p>
        </header>
      }
    >
      {data.error && !data.data ? (
        <DidntLoad again={() => data.refetch()} />
      ) : !data.data || !couchId ? (
        <div aria-busy className="flex flex-col gap-3.5 px-4 pt-4">
          {[54, 270, 220].map((x) => (
            <div key={x} className="animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" style={{ height: x }} />
          ))}
        </div>
      ) : g ? (
        <GameSettingsBody
          key={`${g.leagueId}:${params.get("line") ?? ""}`}
          seasonId={seasonId}
          couchId={couchId}
          show={show}
          g={g}
          write={write}
          line={params.get("line")}
          siblings={(data.data?.games ?? []).filter((x) => !x.span.over && (g.commissioner ? x.commissioner : true)).map((x) => x.name)}
        />
      ) : (
        <p className="px-4 pt-6 text-row text-muted-foreground">Only whoever runs this game manages it.</p>
      )}
    </PushedPage>
  );
}
