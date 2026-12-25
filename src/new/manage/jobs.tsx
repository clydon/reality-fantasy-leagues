"use client";

import { ArrowLeftRight, CalendarClock, ChevronRight, UserPlus, UserRoundSearch, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { airTime, lockTime } from "../clock";
import { couches, useAfterCouch, useBackstage, type Need } from "../data";
import type { ShowData } from "../screens/show-space";
import { openCouchSheet } from "../couch/couch-sheets";
import { NoteLook } from "../hub/note-look";
import { Avatar } from "../ui/bars";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Btn, BtnLink } from "../ui/parts";
import { toast } from "../ui/toast";

// A runner's jobs (Backstage's Needs you until settings Round 3a; docs/design-round/settings-r3-spec.md, "Needs you"): someone
// asking to join (Let in, or decline quietly), a game with nobody to play against yet (your code for the couch), a draft to set
// up. Shown on Games you run, and over a game's own settings (settings.tsx), as the bell shows them: whose it is or what kind, what it is, and what to do on
// the row itself, the first in yellow. Results aren't a runner's job any more: the bot settles every season (C30), and a runner's fix lives on the
// episode's page.

/** The jobs a runner still does by hand: a game's setup, someone asking to join, (Settings Round 3b) a waiver window that's due,
 *  and (BACKLOG 248) someone the results never sent home once the winner's crowned. */
export const RUNNER_JOBS = new Set<Need["id"]>(["draft", "invite", "request", "waivers", "neverLeft"]);

/** Where a job is done: someone never sent home, on the crowning episode's page at Add, begun with them (the fix's own check settles it;
 *  asked only of a runner who's seen it); the rest in the game's settings. */
function jobHref(seasonId: string, need: Need): string {
  if (need.id !== "neverLeft") return manageHref(seasonId, need.leagueId!, need.id === "waivers" ? "waivers" : undefined);
  const who = need.neverLeft?.names?.[0];
  return who ? paths.episode(seasonId, need.episode, { who, add: true }) : `${paths.backstage(seasonId, "results")}?ep=${need.episode}`;
}

/** A game's settings over Games you run, opened at one of its lines (`line`: the job's). */
export const manageHref = (seasonId: string, leagueId: string, line?: string) =>
  `${paths.backstage(seasonId)}?page=game-settings&game=${leagueId}&from=games${line ? `&line=${line}` : ""}`;

/** "All 4 still have Carter to replace", "2 of 4 still have somebody to replace", or that everybody has; where it's only one of them, who. */
export function toReplace({ out, of, who, you, by }: { out: number; of: number; who: string | null; you?: boolean; by?: string | null }): string {
  const whom = who ?? "somebody";
  if (!out) return who ? `Everybody’s replaced ${who}` : "Everybody’s replaced theirs";
  if (out === 1 && you) return `You’ve ${whom} to replace`;
  if (out === 1 && by) return `${by} has ${whom} to replace`;
  return `${out === of && of > 1 ? `All ${of}` : `${out} of ${of}`} still ${out === 1 ? "has" : "have"} ${whom} to replace`;
}

/** A waiver job's words: "3 of 5 still have somebody to replace", "Lineup League, due Tue 7 PM"; or "2 teams are short · Open a waiver window". */
export function waiverJobWords(need: Need): { title: string; detail: string } {
  const w = need.waivers;
  if (!w) return { title: need.title, detail: need.detail };
  const game = need.title.replace(/^Waivers close in /, "");
  if (w.kind === "closing") return { title: toReplace({ out: w.of - w.picked, of: w.of, who: null }), detail: `${game}, due ${w.due ? airTime(Date.parse(w.due)) : "soon"}` };
  return { title: need.title, detail: need.detail };
}

/** `must`: the first of them, the page's one yellow. `here`: on that game's own page, where its name is said already. */
export function JobRow({ seasonId, couchId, need, must, here }: { seasonId: string; couchId: string | null; need: Need; must?: boolean; here?: boolean }) {
  const tone = must ? "must" : "optional";
  if (need.id === "request") return <RequestJob couchId={couchId} need={need} tone={tone} here={here} />;
  if (need.id === "invite")
    return (
      <Job id="invite" icon={UserPlus} title={need.title} line={need.detail}>
        <Btn small tone={tone} className={DO} onClick={() => couchId && openCouchSheet({ kind: "invite", couchId })}>
          Invite
        </Btn>
      </Job>
    );
  if (need.id === "waivers") {
    // A waiver window that's due (Settings Round 3b): it opens the game's own replacements in place, where the week is run.
    const w = waiverJobWords(need);
    return (
      <Job id="waivers" kind={need.waivers?.kind} icon={ArrowLeftRight} title={w.title} line={w.detail}>
        <BtnLink small tone={tone} className={DO} href={jobHref(seasonId, need)}>
          {need.waivers?.kind === "closing" ? "See who" : "Open"}
        </BtnLink>
      </Job>
    );
  }
  if (need.id === "neverLeft")
    // BACKLOG 248: the winner's crowned and the results never sent someone home: add when they went, on that episode.
    return (
      <Job id="neverLeft" icon={UserRoundSearch} title={need.title} line={need.detail}>
        <BtnLink small tone={tone} className={DO} href={jobHref(seasonId, need)}>
          Add
        </BtnLink>
      </Job>
    );
  // A draft to set up: its time, in the room (or the blind draft).
  return (
    <Job id="draft" icon={CalendarClock} title={need.title} line={need.detail}>
      <BtnLink small tone={tone} className={DO} href={`${paths.showPage(seasonId, need.draft === "blind" ? "blind" : "draft")}?game=${need.leagueId}`}>
        Start it
      </BtnLink>
    </Job>
  );
}

const DO = "flex-none";

function Job({ id, kind, icon: Icon, title, line, children }: { id: string; kind?: string; icon: LucideIcon; title: string; line: string; children: ReactNode }) {
  return (
    <div data-job={id} data-waiver-job={kind} className="border-t border-border px-3.5 first:border-t-0">
      <NoteLook
        mark={
          <span className="grid size-10 place-items-center rounded-[3px] bg-secondary">
            <Icon className="size-5" aria-hidden />
          </span>
        }
        title={title}
        line={line}
        end={children}
      />
    </div>
  );
}

/** Someone asking to join a game you run (step 9): their face, what they asked, Let in or not, quietly. */
function RequestJob({ couchId, need, tone, here }: { couchId: string | null; need: Need; tone: "must" | "optional"; here?: boolean }) {
  const after = useAfterCouch();
  const [gone, setGone] = useState(false);
  const r = need.request!;
  const answer = async (letIn: boolean) => {
    if (!couchId) return;
    await couches.answer(couchId, r.id, letIn);
    setGone(true);
    await after();
    toast(letIn ? `${r.name} can join now. They\u2019ll pick where they start.` : "They aren\u2019t told");
  };
  if (gone) return null;
  return (
    <div data-job="request" data-request={r.name} className="border-t border-border px-3.5 first:border-t-0">
      <NoteLook
        mark={<Avatar id={r.userId} name={r.name} size={40} />}
        title={here ? `${r.name} asked to join` : need.title}
        line={need.detail}
        under={
          <span className="mt-2.5 flex gap-2">
            <Btn small tone={tone} className={`${DO} min-w-24`} data-let-in action={() => answer(true)}>
              Let in
            </Btn>
            <Btn small className={`${DO} min-w-24`} data-decline aria-label={`Not now: decline ${r.name} quietly`} action={() => answer(false)}>
              Not now
            </Btn>
          </span>
        }
      />
    </div>
  );
}

/**
 * A runner's job under the strip (Settings Round 3b, BACKLOG 157; PFD R2 and R5): one quiet line, never a second yellow, only while
 * a job is really theirs to do now (someone asking to join, a waiver window that's due; a draft to start is the strip's own move
 * already). It names the game, the job, and "+N more" past one; a tap opens that game's settings.
 */
export function RunnerLine({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? "";
  const runs = show.runs.length > 0 && !!show.couch;
  const bs = useBackstage(seasonId, show.couch?.id ?? null, null, { enabled: runs });
  if (!runs) return null;
  const jobs = (bs.data?.needs ?? []).filter((n) => (n.id === "request" || n.id === "waivers" || n.id === "neverLeft") && n.leagueId);
  if (!jobs.length) return null;
  const job = jobs[0];
  const game = show.games.find((g) => g.leagueId === job.leagueId);
  // The game is the caption's: the title is the job alone (the check's fix: one name for the game, never two).
  // On a show's strip the window is said by how many are still to choose (PLAN-tonight-a2 part 4); the game's settings say when they go in.
  const w = job.waivers;
  const plain = show.header?.show.kind !== "sport";
  const words = job.id === "waivers" && plain && w?.kind === "closing" ? { title: w.of > w.picked ? `${w.of - w.picked} ${w.of - w.picked === 1 ? "replacement" : "replacements"} due${w.due ? ` ${lockTime(Date.parse(w.due))}` : ""}` : "Every replacement is chosen" } : job.id === "waivers" ? waiverJobWords(job) : { title: job.request ? `${job.request.name} asked to join` : job.title, detail: job.detail };
  const more = jobs.length - 1;
  return (
    <section className="px-3 pt-1.5" data-runner-line={job.id}>
      <NavLink href={jobHref(seasonId, job)} className="nd-press flex min-h-12 items-center gap-2.5 rounded-[3px] bg-card px-3 py-1.5 outline-1 -outline-offset-1 outline-border">
        <span className="min-w-0 flex-1">
          <span className="type-caption block truncate text-[12px] tracking-[0.05em] text-muted-foreground">You run {game?.name ?? "this game"}{more > 0 ? (plain ? ` · ${more} more ${more === 1 ? "job" : "jobs"}` : ` · +${more} more`) : ""}</span>
          <b className="block text-pretty text-row font-semibold leading-snug">{game ? words.title.replace(` in ${game.name}`, "") : words.title}</b>
        </span>
        <span className="flex flex-none items-center gap-0.5 text-body-small font-bold">
          {job.id === "request" ? "Let in" : job.id === "neverLeft" ? "Add" : job.waivers?.kind === "closing" ? (plain ? "See who" : "See picks") : "Open"}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </NavLink>
    </section>
  );
}
