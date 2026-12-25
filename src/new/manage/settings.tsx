"use client";

// What's on a game's settings page (settings-page.tsx): the game as board/view.tsx draws it, on the one read (use-board.ts), and what each tap does here. What's waiting on whoever runs it is
// over the block; what isn't what the game is (its name, its changes, putting it away) is under everything, quiet.
import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, BookOpen, CalendarClock, History, Layers, LogOut, PencilLine, Snowflake, Sparkles, UserPlus, UserRoundSearch } from "lucide-react";
import type { CellId } from "@/lib/game/game-board";
import { canChange, FROM_NEXT } from "@/lib/game/game-levers";
import { dayWord } from "../backstage/changes";
import { AwayRows } from "../backstage/settings";
import { WaiverRule, WaiverWeek } from "../backstage/waivers";
import { hourOf, lockTime } from "../clock";
import { DidntLoad } from "../couch/people-table";
import { couches, gameAdmin, useAfterCouch, useHome, type GameBoard, type Need } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { manageApi } from "../settings/api";
import { ActionRow, RowBox, Rows, ToggleRow, Under, ValueRow } from "../settings/rows";
import { Avatar } from "../ui/bars";
import { Btn, BtnLink } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { PartSheet } from "./board/part-sheet";
import { BoardView, FrozenRow, TopRow, Waiting } from "./board/view";
import { useGameSettingsPage } from "./settings-page";
import { toReplace } from "./jobs";
import { useLeave } from "./leave";
import { BotSheet, PersonSheet } from "./person";
import { NewMomentsSheet } from "./twists";
import { useBoard, type BoardOf } from "./use-board";

type Open = CellId | "people" | "week" | "twists" | null;
/** Where a link's `line` lands: the part it was about on the page before this one. */
const LINES: Record<string, Open> = { pace: "due", lock: "due", lineup: "team", team: "team", questions: "asks", joining: "people", length: "season", waivers: "week", moments: "twists" };

export function GameSettingsBody({ seasonId, couchId, leagueId, called, line, onInvite }: { seasonId: string; couchId: string; leagueId: string; /** The game's name, as its page says it. */ called: string; line: string | null; onInvite?: () => void }) {
  const board = useBoard(seasonId, couchId, leagueId);
  const { q, b: g, saver, failed, after, undo } = board;
  const nav = useNav();
  const [at, setAt] = useState<Open>((line && LINES[line]) || null);
  const [who, setWho] = useState<string | null>(null);
  // What changes a part comes now, so it's there by the time anybody taps one.
  useEffect(() => void PartSheet.bring(), []);
  if (!g) return q.error ? <DidntLoad again={() => q.refetch()} /> : <Waiting />;

  const runs = g.you === "runs";
  const shut = () => {
    saver.shut();
    setAt(null);
  };
  const open = (id: CellId | "people") => {
    // What everything's worth is its own page, where it's changed too; a sport's is what whoever runs it reads for all the couch's games on it. A place's points are only this game's.
    if (id === "points" && !g.facts.sport && g.facts.points) return nav.push(paths.scoring(seasonId, leagueId));
    if (id === "points" && g.facts.sport && g.you) return nav.push(paths.backstage(seasonId, "rules"));
    setAt(id);
  };
  const add = async () => {
    const r = await gameAdmin.bots(seasonId, couchId, leagueId, { action: "add", level: "normal" });
    await after();
    toast(`${r.names[0]} is in`, undo(r.batch));
  };
  const people = { seasonId, couchId, g, after, onClose: () => setWho(null) };
  const person = g.people.find((x) => x.id === who) ?? null;
  const part = at && at !== "week" && at !== "twists" ? at : null;
  const from = part && g.from && FROM_NEXT.includes(part) && canChange(part, g.open, g.spec) ? `From ${g.from}` : null;
  return (
    <BoardView
      b={g}
      se={g.season}
      facts={{ ...g.facts, strict: g.run.pace === "strict" }}
      pictures={g.pictures}
      open={g.open}
      at={part}
      onOpen={open}
      seats={g.people}
      onPerson={g.you && g.is !== "over" ? (s) => setWho(s.id) : undefined}
      onInvite={onInvite}
      extras={g.extras}
      onAdd={g.you ? add : undefined}
      top={<Tops seasonId={seasonId} couchId={couchId} g={g} board={board} onInvite={onInvite} onWeek={() => setAt("week")} />}
    >
      <Quiet seasonId={seasonId} couchId={couchId} g={g} called={called} board={board} onTwists={() => setAt("twists")} />
      {part && (
        <PartSheet
          id={part}
          b={g}
          se={g.season}
          facts={{ ...g.facts, strict: g.run.pace === "strict" }}
          page={g.page}
          open={g.open}
          airs={g.airsAt ? hourOf(Date.parse(g.airsAt)) : null}
          sub={failed ? <span role="alert" className="text-live">{failed === "Didn’t save" ? failed : `Didn’t save: ${failed}`}</span> : from}
          onTap={(t, to) => saver.tap({ t, to })}
          onClose={shut}
          also={
            part === "stages" ? <StageRows g={g} /> : part === "points" && g.facts.table ? <Table rows={g.facts.table} /> : part === "out" && g.waivers ? (
              <div className="mt-2 overflow-hidden rounded-[4px] bg-card">
                <ValueRow data="week" icon={ArrowLeftRight} title={`This ${g.season.part}`} value={g.waivers.period?.phase === "open" ? (g.waivers.period.due ? `by ${lockTime(Date.parse(g.waivers.period.due))}` : "Open") : "None open"} onClick={() => (saver.shut(), setAt("week"))} />
              </div>
            ) : null
          }
        />
      )}
      {at === "week" && g.waivers && (
        <Sheet open done onOpenChange={(o) => !o && setAt(null)} title={g.facts.sport ? "Waivers" : "Replacements"} subtitle={called}>
          {g.waivers.period?.phase === "open" && <WaiverWeek seasonId={seasonId} couchId={couchId} g={g.waivers} />}
          <WaiverRule seasonId={seasonId} couchId={couchId} g={g.waivers} />
        </Sheet>
      )}
      {at === "twists" && g.moments && <NewMomentsSheet seasonId={seasonId} couchId={couchId} leagueId={leagueId} m={g.moments} part={g.season.part} can={runs && !g.frozen && g.is !== "over"} after={after} undo={undo} onClose={() => setAt(null)} />}
      {person && (person.bot ? <BotSheet p={people} s={person} /> : <PersonSheet p={people} s={person} />)}
    </BoardView>
  );
}

// ---------- what's waiting on whoever runs it ----------

/** The rows over the block: frozen, somebody asking to come in, a draft to start, a week of waivers that's open. The first that's theirs to do is the page's one yellow. */
function Tops({ seasonId, couchId, g, board, onInvite, onWeek }: { seasonId: string; couchId: string; g: GameBoard; board: BoardOf; onInvite?: () => void; onWeek: () => void }) {
  const freeze = useFreeze(seasonId, couchId, g, board);
  const answered = useAfterCouch();
  const [gone, setGone] = useState<string[]>([]);
  const week = g.waivers?.period?.phase === "open" && g.waivers.owing ? g.waivers : null;
  // (A week that's closing is said by how it stands, below, and once.)
  const jobs = g.jobs.filter((n) => !(n.id === "request" && gone.includes(n.request!.id)) && n.waivers?.kind !== "closing");
  const yours = !!week?.owing?.you;
  const answer = async (n: Need, letIn: boolean) => {
    await couches.answer(couchId, n.request!.id, letIn);
    setGone((x) => [...x, n.request!.id]);
    void answered();
    await board.after();
    toast(letIn ? `${n.request!.name} can join now` : "They aren’t told");
  };
  return (
    <>
      {g.frozen && g.is !== "over" && <FrozenRow onThaw={g.you === "runs" ? () => void freeze(false) : undefined} />}
      {jobs.map((n, i) => {
        const must = i === 0;
        const tone = must ? "must" : "optional";
        if (n.id === "request")
          return (
            <TopRow key={n.request!.id} data="request" must={must} mark={<Avatar id={n.request!.userId} name={n.request!.name} size={40} />} title={`${n.request!.name} wants in`} line={n.request!.from}>
              <Btn small className="flex-none" data-decline aria-label={`No: ${n.request!.name} isn’t told`} action={() => answer(n, false)}>No</Btn>
              <Btn small tone={tone} className="flex-none" data-let-in action={() => answer(n, true)}>Let in</Btn>
            </TopRow>
          );
        if (n.id === "draft")
          return (
            <TopRow key="draft" data="draft" must={must} mark={<CalendarClock className="size-5" aria-hidden />} title="The draft hasn’t started">
              <BtnLink small tone={tone} className="flex-none" href={`${paths.showPage(seasonId, n.draft === "blind" ? "blind" : "draft")}?game=${g.id}`}>Start it</BtnLink>
            </TopRow>
          );
        if (n.id === "invite")
          return (
            <TopRow key="invite" data="invite" must={must} mark={<UserPlus className="size-5" aria-hidden />} title="Nobody else is in">
              {onInvite && <Btn small tone={tone} className="flex-none" onClick={onInvite}>Invite</Btn>}
            </TopRow>
          );
        if (n.id === "waivers")
          return (
            <TopRow key="short" data="waivers" must={must} mark={<ArrowLeftRight className="size-5" aria-hidden />} title={`${n.waivers!.short} ${n.waivers!.short === 1 ? "team is" : "teams are"} short`}>
              <Btn small tone={tone} className="flex-none" onClick={onWeek}>Open</Btn>
            </TopRow>
          );
        if (n.id === "neverLeft")
          return (
            <TopRow key="never" data="neverLeft" must={must} mark={<UserRoundSearch className="size-5" aria-hidden />} title={n.title}>
              <BtnLink small tone={tone} className="flex-none" href={n.neverLeft?.names[0] ? paths.episode(seasonId, n.episode, { who: n.neverLeft.names[0], add: true }) : paths.backstage(seasonId, "results")}>Add</BtnLink>
            </TopRow>
          );
        return null;
      })}
      {/* Yours is said first, and it's yours to do; whoever's still left after that is theirs. */}
      {week && (
        <TopRow data="week" must={!jobs.length && yours} mark={<ArrowLeftRight className="size-5" aria-hidden />} title={yours ? toReplace({ out: 1, of: 1, who: week.owing!.yours, you: true }) : toReplace(week.owing!)} line={week.period!.due ? `by ${lockTime(Date.parse(week.period!.due))}` : null}>
          {yours ? (
            <BtnLink small tone={jobs.length ? "optional" : "must"} className="flex-none" href={paths.gamePage(seasonId, g.id)}>Choose</BtnLink>
          ) : (
            <Btn small className="flex-none" data-see-who onClick={onWeek}>See who</Btn>
          )}
        </TopRow>
      )}
    </>
  );
}

/** Frozen for the season, or not any more: every game on the show they run, in one go, with its Undo. */
function useFreeze(seasonId: string, couchId: string, g: GameBoard, { after, undo }: BoardOf) {
  return async (on: boolean) => {
    try {
      const r = await gameAdmin.lockDown(seasonId, couchId, on);
      await after();
      const which = g.alike.length > 1 ? `all ${g.alike.length} of your games here` : g.name;
      toast(on ? `Frozen: ${which}` : `Open again: ${which}`, undo(r.batch));
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
}

/** Everything a sport's game pays for, read: whoever runs it has the page that changes it. */
const Table = ({ rows }: { rows: { n: string; says: string }[] }) => (
  <div data-points-table className="mt-2 overflow-hidden rounded-[4px] bg-background/45">
    {rows.map((r) => (
      <div key={r.says} className="flex min-h-12 items-center justify-between gap-3 border-t border-border px-3.5 first:border-t-0">
        <span className="min-w-0 text-row font-semibold">{r.says}</span>
        <b className="type-num" style={{ fontSize: 22 }}>{r.n}</b>
      </div>
    ))}
  </div>
);

// ---------- the stages of a game in stages ----------

/** Each stage is a game of its own to set: its own page, over this one. */
function StageRows({ g }: { g: GameBoard }) {
  const page = useGameSettingsPage();
  const stages = (g.spec.stages ?? []) as { id: string; name: string }[];
  return (
    <div className="mt-2 overflow-hidden rounded-[4px] bg-card">
      {stages.flatMap((s) => {
        const at = g.stages.find((x) => x.id === s.id);
        return at ? [<RowBox key={s.id} data-stage={s.id}><ValueRow icon={Layers} title={s.name} onClick={() => page.showWith({ game: at.leagueId, from: "stage" })} /></RowBox>] : [];
      })}
    </div>
  );
}

// ---------- under everything ----------

/** What isn't what the game is: its name, what's been changed in it, and away with it. Only whoever runs it has most of these. */
function Quiet({ seasonId, couchId, g, called, board, onTwists }: { seasonId: string; couchId: string; g: GameBoard; called: string; board: BoardOf; onTwists: () => void }) {
  const me = useHome().data?.user.id;
  const page = useGameSettingsPage();
  const runs = g.you === "runs";
  const freeze = useFreeze(seasonId, couchId, g, board);
  const leave = useLeave({ seasonId, couchId, leagueId: g.id, name: called, picks: g.spec.get?.by !== "draft", after: board.after });
  const last = g.changed;
  const when = last && dayWord(Date.parse(last.at));
  const said = last ? [last.who ? (last.who.userId === me ? "You" : last.who.name) : null, last.who && /^(Today|Yesterday)$/.test(when!) ? when!.toLowerCase() : when].filter(Boolean).join(", ") : "None yet";
  const pending = g.moments?.added.some((m) => !m.settled && m.rule === "vote");
  return (
    <div data-quiet className="mt-6 flex flex-col gap-3">
      <Rows data="about">
        {runs && <Name g={g} board={board} />}
        {g.stageOf && <RowBox data-stage-of={g.stageOf.leagueId}><ValueRow icon={Layers} title="A stage of" value={g.stageOf.name} onClick={() => page.showWith({ game: g.stageOf!.leagueId, from: "stage" })} /></RowBox>}
        <RowBox><ValueRow data="changes" icon={History} title="Recent changes" value={said} href={paths.backstage(seasonId, "history")} /></RowBox>
        {g.you && !g.facts.sport && <RowBox><ValueRow data="rulebook" icon={BookOpen} title="This season’s rules" href={paths.backstage(seasonId, "rules")} /></RowBox>}
        {g.moments && <RowBox><ValueRow data="twists" icon={Sparkles} title="New twists" value={pending ? "You’re voting" : { start: "From the start", next: "From then on", vote: "You all vote" }[g.moments.rule]} onClick={onTwists} /></RowBox>}
        {runs && !g.frozen && g.is !== "over" && !g.archived && <RowBox><ToggleRow data="freeze" icon={Snowflake} title="Freeze for the season" line={g.alike.length > 1 ? `All ${g.alike.length} of your games here` : undefined} on={false} waits onChange={freeze} /></RowBox>}
      </Rows>
      {runs && <AwayRows seasonId={seasonId} couchId={couchId} g={{ leagueId: g.id, name: g.name, archived: g.archived }} after={board.after} />}
      {g.plays && !g.archived && (
        <Rows data="leave">
          <RowBox data-leave-game><ActionRow leave data="leave-game" icon={LogOut} title="Leave this game" action={leave.ask} /></RowBox>
        </Rows>
      )}
      {leave.sheet}
    </div>
  );
}

/** What it's called: the row opens to the field, and back once it's saved. */
function Name({ g, board }: { g: GameBoard; board: BoardOf }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(g.name);
  const clean = useMemo(() => name.trim().replace(/\s+/g, " "), [name]);
  const save = async (to: string, from: string | null) => {
    await manageApi.rename(g.id, to);
    await board.after();
    setOpen(false);
    toast(from ? `It’s ${to} now` : `Back to ${to}`, from ? { undo: () => void save(from, null).catch((e) => toast.quiet((e as Error).message)) } : undefined);
  };
  return (
    <RowBox data-name={open ? "open" : "shut"}>
      <ValueRow data="name" icon={PencilLine} title="Name" value={g.name} unfolds={open} onClick={() => (setName(g.name), setOpen(!open))} />
      {open && (
        <Under data="name">
          <form data-rename onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2">
            <input aria-label="The game’s name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-11 min-w-0 flex-1 rounded-[3px] bg-secondary px-3 text-body outline-1 -outline-offset-1 outline-input focus-visible:outline-2 focus-visible:outline-ring" />
            <Btn small type="submit" tone="ink" className="!h-11" disabled={!clean || clean === g.name} action={() => save(clean, g.name)}>Save</Btn>
          </form>
        </Under>
      )}
    </RowBox>
  );
}
