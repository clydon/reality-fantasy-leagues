"use client";

// What's on a game's settings page (settings-page.tsx): the game as board/view.tsx draws it, on the one read (use-board.ts), and what each tap does here. Over the block, only what's about the
// game itself: that it's frozen, whoever's asking to come in. What isn't what the game is (its changes, putting it away) is under everything, quiet.
import { useEffect, useState } from "react";
import { ArrowLeftRight, BookOpen, History, Layers, LogOut, Sparkles } from "lucide-react";
import type { CellId, Spec } from "@/lib/game/game-board";
import { canChange, FROM_NEXT } from "@/lib/game/game-levers";
import type { Tap } from "@/lib/game/game-taps";
import { countsAgain } from "@/lib/game/scoring-words";
import { dayWord } from "../backstage/changes";
import { freezePath } from "../backstage/freeze";
import { AwayRows } from "../backstage/settings";
import { WaiverRule, WaiverWeek } from "../backstage/waivers";
import { hourOf, lockTime } from "../clock";
import { DidntLoad } from "../couch/people-table";
import { couches, gameAdmin, useAfterCouch, useHome, type GameBoard, type Need } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useSay } from "../show/say";
import { ActionRow, RowBox, Rows, ValueRow } from "../settings/rows";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Advanced, PartSheet } from "./board/part-sheet";
import { Waiting } from "./board/head";
import { BoardView, FrozenRow, SetRow, TopRow } from "./board/view";
import { useGameSettingsPage } from "./settings-page";
import { useLeave } from "./leave";
import { NameSheet } from "./name";
import { actsOn, BotSheet, InviteSheet, PersonSheet } from "./person";
import { usePoints } from "./points";
import { SportWays, sportWaysIn } from "./sport-ways";
import { NewMomentsSheet } from "./twists";
import { useBoard, type BoardOf } from "./use-board";

type Open = CellId | "people" | "week" | "twists" | null;
/** Where one lands that's a row of Advanced: it's open there. */
const ROWS: Record<string, string> = { starts: "span.from" };
/** Where a link's `line` lands: the part it was about on the page before this one. */
const LINES: Record<string, Open> = { pace: "due", lock: "due", lineup: "team", team: "team", questions: "asks", joining: "people", length: "season", waivers: "week", moments: "twists" };
/** (A show's game has no week: its link lands on who's replaced.) */
const landOn = (line: Open, g: GameBoard | undefined): Open => (line === "week" && g?.waivers?.asYouGo ? "out" : line);

/** What the head opens: somebody asked in, or another name. */
export type HeadSheet = "invite" | "name" | null;

export function GameSettingsBody({ seasonId, couchId, leagueId, called, line, sheet, onSheet, onInvite }: { seasonId: string; couchId: string; leagueId: string; /** The game's name, as its page says it. */ called: string; line: string | null; sheet: HeadSheet; onSheet: (s: HeadSheet) => void; onInvite?: () => void }) {
  const board = useBoard(seasonId, couchId, leagueId);
  const { q, b: g, saver, failed, after, undo } = board;
  const nav = useNav();
  const [to, setAt] = useState<Open>((line && LINES[line]) || null);
  const at = landOn(to, g);
  const [who, setWho] = useState<string | null>(null);
  // What changes a part comes now, so it's there by the time anybody taps one.
  useEffect(() => void PartSheet.bring(), []);
  const toScoring = () => nav.push(paths.scoring(seasonId, leagueId));
  const shut = () => {
    saver.shut();
    points.shut();
    setAt(null);
  };
  const points = usePoints(g, { after, onOwn: () => (shut(), toScoring()) });
  if (!g) return q.error ? <DidntLoad again={() => q.refetch()} /> : <Waiting />;

  const runs = g.you === "runs";
  // One nobody's moved in yet can still be put more in it; a bot's somebody who takes a seat.
  /** Something tapped that isn't one of a sheet's own controls: done to it as they are, by what comes with the sheets. */
  const made = async (t: Tap, o: { alone?: boolean } = {}) => {
    const { doneTo } = await import("./board/sheet");
    saver.tap({ t, to: doneTo(t, g.page, g.season, g.facts.sport ?? null, g.whose?.teams.map((x) => x.id)) }, o);
  };
  const add = async (id: string) => {
    if (id !== "bot") return made({ put: id }, { alone: true });
    const r = await gameAdmin.bots(seasonId, couchId, leagueId, { action: "add", level: "normal" });
    await after();
    toast(`${r.names[0]} is in`, undo(r.batch));
  };
  const people = { seasonId, couchId, g, after, onClose: () => setWho(null) };
  const person = g.people.find((x) => x.id === who) ?? null;
  const part = at && at !== "week" && at !== "twists" ? at : null;
  const facts = { ...points.facts!, strict: g.run.pace === "strict", own: g.run.pace === "own" };
  // From when what's changed here counts: the next one, but for a scoring, which counts every one there's been again.
  const from = !part || g.is !== "on" || !canChange(part, g.open, g.spec) ? null : part === "points" ? countsAgain(g.season.part) : g.from && FROM_NEXT.includes(part) ? `From ${g.from}` : null;
  return (
    <BoardView
      b={g}
      se={g.season}
      facts={facts}
      pictures={g.pictures}
      open={g.open}
      at={part}
      onOpen={setAt}
      seats={g.people}
      onPerson={g.you && g.is !== "over" ? (s) => setWho(s.id) : undefined}
      acts={(s) => actsOn(g, s)}
      onInvite={onInvite}
      extras={g.extras}
      onAdd={g.you ? add : undefined}
      advanced={<Advanced b={g} se={g.season} facts={facts} page={g.page} open={g.open} usual={g.usual} one={(line && ROWS[line]) || null} onTap={(taps) => taps.forEach((e) => saver.tap(e, { alone: true }))} />}
      top={<Tops seasonId={seasonId} couchId={couchId} g={g} board={board} />}
    >
      <Quiet seasonId={seasonId} couchId={couchId} g={g} called={called} board={board} onTwists={() => setAt("twists")} />
      {part && (
        <PartSheet
          id={part}
          b={g}
          se={g.season}
          facts={facts}
          page={g.page}
          sets={points.sets}
          came={g.usual.asks as Spec[] | undefined}
          onAllPoints={g.facts.points && !g.facts.sport ? () => (shut(), toScoring()) : undefined}
          open={g.open}
          airs={g.airsAt ? hourOf(Date.parse(g.airsAt)) : null}
          sub={failed ? <span role="alert" className="text-live">{failed}</span> : from}
          onTap={(t, to) => saver.tap({ t, to })}
          onClose={shut}
          also={
            part === "stages" ? <StageRows g={g} /> : sportWaysIn(part, g) ? <SportWays part={part} g={g} onTap={(x) => void made(x)} /> : part === "out" && g.waivers && !g.waivers.asYouGo ? (
              <div className="mt-2 overflow-hidden rounded-[4px] bg-card">
                <ValueRow data="week" icon={ArrowLeftRight} title={`This ${g.season.part}`} value={g.waivers.period?.phase === "open" ? (g.waivers.period.due ? `by ${lockTime(Date.parse(g.waivers.period.due))}` : "Open") : "None open"} onClick={() => (saver.shut(), setAt("week"))} />
              </div>
            ) : null
          }
        />
      )}
      {at === "week" && g.waivers && (
        <Sheet open done onOpenChange={(o) => !o && setAt(null)} title="Waivers" subtitle={called}>
          {g.waivers.period?.phase === "open" && <WaiverWeek seasonId={seasonId} couchId={couchId} g={g.waivers} />}
          <WaiverRule seasonId={seasonId} couchId={couchId} g={g.waivers} />
        </Sheet>
      )}
      {at === "twists" && g.moments && <NewMomentsSheet seasonId={seasonId} couchId={couchId} leagueId={leagueId} m={g.moments} part={g.season.part} can={runs && !g.frozen && g.is !== "over"} after={after} undo={undo} onClose={() => setAt(null)} />}
      {person && (person.bot ? <BotSheet p={people} s={person} /> : <PersonSheet p={people} s={person} />)}
      {sheet === "invite" && <InviteSheet couchId={couchId} leagueId={leagueId} name={called} onClose={() => onSheet(null)} />}
      {sheet === "name" && <NameSheet leagueId={g.id} name={g.name} after={after} onClose={() => onSheet(null)} />}
    </BoardView>
  );
}

// ---------- over the block ----------

/** That it's frozen, and whoever's asking to come in: what's about the game itself. (What's due in it is said where it's done: Tonight, its own page, and Games you run.) */
function Tops({ seasonId, couchId, g, board }: { seasonId: string; couchId: string; g: GameBoard; board: BoardOf }) {
  const nav = useNav();
  const answered = useAfterCouch();
  const [gone, setGone] = useState<string[]>([]);
  const answer = async (n: Need, letIn: boolean) => {
    await couches.answer(couchId, n.request!.id, letIn);
    setGone((x) => [...x, n.request!.id]);
    void answered();
    await board.after();
    toast(letIn ? `${n.request!.name} can join now` : "They aren’t told");
  };
  return (
    <>
      {g.frozen && g.is !== "over" && <FrozenRow onOpen={g.you === "runs" ? () => nav.push(freezePath(seasonId, !!g.facts.sport)) : undefined} />}
      {g.you === "runs" && g.is === "on" && !g.frozen && !g.archived && !g.facts.sport && !Object.keys(g.open).length && <SetRow />}
      {/* The first is the page's one yellow. */}
      {g.asking.filter((n) => !gone.includes(n.request!.id)).map((n, i) => (
        <TopRow key={n.request!.id} data="request" must={i === 0} mark={<Avatar id={n.request!.userId} name={n.request!.name} size={40} />} title={`${n.request!.name} wants in`} line={n.request!.from}>
          <Btn small className="flex-none" data-decline aria-label={`No: ${n.request!.name} isn’t told`} action={() => answer(n, false)}>No</Btn>
          <Btn small tone={i === 0 ? "must" : "optional"} className="flex-none" data-let-in action={() => answer(n, true)}>Let in</Btn>
        </TopRow>
      ))}
    </>
  );
}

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

/** What isn't what the game is: what's been changed in it, its season's rules, and away with it. Only whoever runs it has most of these. */
function Quiet({ seasonId, couchId, g, called, board, onTwists }: { seasonId: string; couchId: string; g: GameBoard; called: string; board: BoardOf; onTwists: () => void }) {
  const me = useHome().data?.user.id;
  const say = useSay(seasonId);
  const page = useGameSettingsPage();
  const runs = g.you === "runs";
  const leave = useLeave({ seasonId, couchId, leagueId: g.id, name: called, picks: g.spec.get?.by !== "draft", after: board.after });
  const last = g.changed;
  const when = last && dayWord(Date.parse(last.at));
  const said = last ? [last.who ? (last.who.userId === me ? "You" : last.who.name) : null, last.who && /^(Today|Yesterday)$/.test(when!) ? when!.toLowerCase() : when].filter(Boolean).join(", ") : "None yet";
  const pending = g.moments?.added.some((m) => !m.settled && m.rule === "vote");
  return (
    <div data-quiet className="mt-6 flex flex-col gap-3">
      <Rows data="about">
        {g.stageOf && <RowBox data-stage-of={g.stageOf.leagueId}><ValueRow icon={Layers} title="A stage of" value={g.stageOf.name} onClick={() => page.showWith({ game: g.stageOf!.leagueId, from: "stage" })} /></RowBox>}
        <RowBox><ValueRow data="changes" icon={History} title="Recent changes" value={said} href={paths.backstage(seasonId, "history")} /></RowBox>
        {g.you && !g.facts.sport && <RowBox><ValueRow data="rulebook" icon={BookOpen} title={say.one ? "This show’s rules" : "This season’s rules"} href={paths.backstage(seasonId, "rules")} /></RowBox>}
        {g.moments && <RowBox><ValueRow data="twists" icon={Sparkles} title="New twists" value={pending ? "You’re voting" : { start: "From the start", next: "From then on", vote: "You all vote" }[g.moments.rule]} onClick={onTwists} /></RowBox>}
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
