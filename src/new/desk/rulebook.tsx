"use client";

import { useMemo, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen, Check, ChevronRight, Clock, Gauge, ListChecks, Plus, Sparkles, X } from "lucide-react";
import { OPT, QUESTIONS, TWIST_FIELDS, blockLabel, blocksProblems, camelId, cap, dropMisfitRefinements, labelOf, optionsFor, type RulebookBlocks } from "@/lib/game/formats/rulebook-schema.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { MOMENT_POINTS } from "@/lib/game/moment-points.js";
import { pickScores } from "@/lib/game/formats/rulebook-scores.js";
import { diffBlocks, opLines } from "@/lib/game/formats/rulebook-patch.js";
import { airTime } from "../clock";
import { useNav } from "../nav";
import { paths } from "../routes";
import { AskAiPasteSheet, type AnswerCheck } from "../backstage/ask-ai";
import { HowItWorksBody } from "../show/how-it-works";
import { Btn, Chip } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { useWakeLock } from "../ui/keep-awake";
import { deskGet, deskSend, useAfterDesk, useDesk, type DeskRulebook, type ResearchKind, type RulebookAnswerCard, type ScoringPlay } from "./data";
import { Choice, DeskHeader, DeskRow, History, IconLead, LockRow, Multi, Section, Stepper, Tag, Text, agoOf } from "./parts";

// A rulebook on the desk, as its editor (docs/PLAN-new-design.md step 6b part 2; rulebooks phases 4-6; the mock's
// rulebook.js adminRulebook, with each part's Override made the part's own questions). The parts are listed as they
// read now; tapping one opens its editor (the schema's questions and choices: rulebook-schema.js, so the editor, the
// research prompt and the validator can't drift), changes collect as a draft with a live count of what changed, and
// Save asks what kind of change it is: Fix a mistake (every couch rescored from the start) or The show changed (from an
// episode on). Research (docs/PLAN-rulebook-research.md): Check for changes asks for the rulebook again, from this one, and
// What scores asks for every moment's rung on the ladder and what's missing; each is asked of our bot (Ask our bot: queued,
// the page polls while it asks) or pasted from Ask an AI, and the answer waits on its row as what it would change, to put
// in the draft or put away. Lock, the Timeline, History, and Save as a starting point. Step 10 part 3 adds Fits these games (rulebook-fits.js gamesFor, what
// each game needs), Take it over for a rulebook a player made, and a library rulebook's own controls (offered as a starting
// point or not, Delete while nothing's made from it). Server: src/lib/server/desk-rulebooks.ts and desk-library.ts.

type Obj = Record<string, unknown>;
type Block = "kind" | "cast" | "season" | "segments" | "waysOut" | "twists" | "points";
type Editing = { block: Block } | { block: "segment" | "wayOut" | "twist" | "phase" | "custom" | "finale"; id: string | null; type?: string };

const opts = (key: string, blocks?: RulebookBlocks) => (blocks ? optionsFor(key, blocks) : (OPT as Record<string, [string, string, string][]>)[key] ?? []) as [string, string, string][];
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const str = (v: unknown) => (typeof v === "string" ? v : "");
const lst = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** A new item's id from its name, unique in the rulebook. */
function newId(blocks: RulebookBlocks, name: string) {
  const used = new Set<string>([
    ...lst<Obj>(blocks.segments).map((x) => str(x.id)),
    ...lst<Obj>(blocks.waysOut).map((x) => str(x.id)),
    ...lst<Obj>(blocks.twists).map((x) => str(x.id)),
    ...lst<Obj>(blocks.customMoments).map((x) => str(x.id)),
    ...lst<Obj>(blocks.season?.phases).map((x) => str(x.id)),
  ]);
  const base = camelId(name || "item") || "item";
  let id = base;
  for (let i = 2; used.has(id); i++) id = `${base}${i}`;
  return id;
}

export function RulebookPage({ id }: { id: string }) {
  // When its stages began and what changed, past the episode you're on too: they've asked for it here (Show it), till they leave the page.
  const [all, setAll] = useState(false);
  const path = `/rulebooks/${id}${all ? "?all=1" : ""}`;
  const q = useQuery({
    queryKey: ["new-design", "desk", path],
    queryFn: () => deskGet<DeskRulebook>(path),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    // While our bot answers research: its answer as it lands.
    refetchInterval: (x) => (x.state.data?.research.check.asking || x.state.data?.research.scores.asking ? 4000 : false),
    retry: (n, e) => (e as { status?: number }).status !== 403 && (e as { status?: number }).status !== 404 && n < 2,
  });
  const after = useAfterDesk();
  const nav = useNav();
  const [draft, setDraft] = useState<RulebookBlocks | null>(null);
  const [seenVersion, setSeenVersion] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  // Research open: which question, whether Ask an AI's paste sheet is up, and through which episode (null: the whole season).
  const [research, setResearch] = useState<{ kind: ResearchKind; paste: boolean; through: number | null } | null>(null);
  const [playing, setPlaying] = useState(false);
  const page = q.data;
  // A new version from the server (a save, an undo) starts the draft again.
  if (page && seenVersion !== page.version) {
    setSeenVersion(page.version);
    setDraft(clone(page.now));
  }
  const ops = useMemo(() => (page && draft ? diffBlocks(page.now, draft) : []), [page, draft]);
  const lines = useMemo(() => (page && draft ? opLines(ops, page.now, draft) : []), [ops, page, draft]);
  const problems = useMemo(() => (draft ? blocksProblems(draft) : []), [draft]);
  const backTo = page?.season
    ? { label: page.season.name, href: paths.deskItem("season", page.season.id) }
    : page?.ownerKind === "library"
      ? { label: "Library", href: paths.desk("library") }
      : { label: "Find", href: paths.desk("find") };
  if (q.error) return <><DeskHeader title="Rulebook" back={backTo} name={null} /><p className="px-4 pt-6 text-sm text-muted-foreground">{(q.error as Error).message}</p></>;
  if (!page || !draft) return <><DeskHeader title="Rulebook" back={backTo} name={null} /><div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" /></>;

  const post = async (body: Obj, done: string) => {
    try {
      const out = await deskSend<Obj>(`/rulebooks/${id}`, body);
      await after();
      toast(done);
      return out;
    } catch (e) {
      toast.quiet((e as Error).message);
      throw e;
    }
  };
  const parts = [
    { block: "kind" as const, label: "Kind", summary: `${labelOf("kind", draft.kind)}${draft.kind === "series" && draft.start ? ` · ${labelOf("start", draft.start)}` : ""}` },
    ...blockSummariesOf(draft).map((p) => ({ block: p.block as Block, label: p.label, summary: p.summary })),
  ];
  const live = !!page.season && (page.season.live || page.season.everywhere);

  return (
    <div className={`pb-16 ${ops.length ? "pb-44" : ""}`} data-desk-rulebook={page.version}>
      <DeskHeader title="Rulebook" back={backTo} name={page.season ? `${page.season.name}'s rulebook` : page.name} kind="Rulebook" />
      <Section>
        <div className="flex items-center gap-3">
          {page.season?.art ? (
            // eslint-disable-next-line @next/next/no-img-element -- a show's art from wherever it was imported
            <img src={page.season.art} alt="" className="size-[72px] flex-none rounded-[3px] object-cover" />
          ) : (
            <span className="grid size-[72px] flex-none place-items-center rounded-[3px] bg-card">
              <BookOpen className="size-7 text-muted-foreground" aria-hidden />
            </span>
          )}
          <span className="min-w-0">
            <b className="type-caption block text-[26px] leading-none">{page.season?.name ?? page.name}</b>
            <small className="block text-detail text-muted-foreground">
              {page.kindLabel} · version {page.version}
              {page.edited ? " · edited" : ""}
            </small>
          </span>
        </div>
        <p className="mt-2.5 text-detail leading-snug text-muted-foreground">{page.reach.line}</p>
        {page.lineage.length > 0 && (
          <p data-lineage className="mt-1 text-detail leading-snug text-muted-foreground">
            From {page.lineage.join(" › ")}
          </p>
        )}
        {page.made?.review === "reviewed" && <p className="mt-1 text-detail leading-snug text-muted-foreground">{page.made.line}</p>}
      </Section>

      {page.made && page.made.review !== "reviewed" && (
        <Section>
          <div data-made={page.made.review} className="rounded-[4px] bg-card p-3.5">
            <Tag tone={page.made.review === "checked" ? "good" : "must"}>{page.made.review === "checked" ? "Checked" : "New"}</Tag>
            <b className="mt-2 block text-body">A player made it</b>
            <small className="block text-detail leading-snug text-muted-foreground">
              {page.made.line}
              {page.made.couches.length ? ` (${page.made.couches.join(", ")})` : ""}. Every couch on the season plays by it. Take it over and it&apos;s the desk&apos;s: How it works stops calling it new. Whoever made it stays its first maker.
            </small>
            <Btn data-take-over tone="must" wide className="mt-2.5 h-11" onClick={() => post({ action: "takeOver" }, "Taken over: it's the desk's now")}>
              Take it over
            </Btn>
          </div>
        </Section>
      )}

      {page.library && (
        <Section title="In the library">
          <div data-library-controls>
            <button
              type="button"
              role="switch"
              aria-checked={page.library.template}
              data-template-switch={page.library.template ? "on" : "off"}
              onClick={() => post({ action: page.library!.template ? "untemplate" : "template" }, page.library!.template ? "No longer a starting point" : "Offered as a starting point")}
              className="nd-press flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card p-3.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <b className="block text-body">A starting point for new shows</b>
                <small className="block text-detail leading-snug text-muted-foreground">
                  {page.library.template
                    ? `Make it a game starts from it for ${page.library.shows.length ? `shows like ${page.library.shows.slice(0, 3).join(", ")}` : `a show called ${page.name}`}${page.kind === "series" || page.kind === "talk" ? `, and for any new ${page.kindLabel.replace(/^An? /, "").toLowerCase()} while it's the newest` : ""}. New show lists it.`
                    : "A draft: not offered to new shows yet."}
                </small>
              </span>
              <span className={`relative h-[30px] w-[52px] flex-none rounded-full ${page.library.template ? "bg-foreground" : "bg-secondary"}`}>
                <i className={`absolute top-[3px] size-6 rounded-full ${page.library.template ? "left-[25px] bg-background" : "left-[3px] bg-muted-foreground"}`} />
              </span>
            </button>
            <p className="mt-2 text-detail leading-snug text-muted-foreground">
              {page.library.shape ? `The ${page.library.shape} shape. ` : ""}
              {page.library.seasons ? `${page.library.seasons} ${page.library.seasons === 1 ? "rulebook was" : "rulebooks were"} made from it.` : "Nothing's been made from it yet."}
            </p>
            {page.library.deletable && (
              <button
                type="button"
                data-library-delete
                onClick={async () => {
                  await post({ action: "delete" }, `Deleted ${page.name} from the library`);
                  nav.push(paths.desk("library"));
                }}
                className="mt-2 flex min-h-11 items-center text-row font-semibold text-destructive"
              >
                Delete it from the library
              </button>
            )}
          </div>
        </Section>
      )}

      <Section title="Fits these games" aside={`${page.fits.filter((g) => g.fits).length} of ${page.fits.length}`}>
        <ul data-fits>
          {page.fits.map((g) => (
            <li key={g.key} data-fit={g.key} data-fits-it={g.fits ? (g.soon ? "soon" : "yes") : "no"} className="flex items-start gap-3 border-t border-border py-2.5 first:border-t-0">
              <span className={`mt-0.5 grid size-6 flex-none place-items-center rounded-full ${g.fits ? (g.soon ? "bg-secondary" : "bg-good/20 text-good") : "bg-secondary text-muted-foreground"}`}>
                {g.fits ? g.soon ? <Clock className="size-3.5" aria-hidden /> : <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <X className="size-3.5" strokeWidth={3} aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <b className={`block text-row ${g.fits ? "" : "text-muted-foreground"}`}>{g.name}</b>
                <small className="block text-detail leading-snug text-muted-foreground">
                  {g.fits ? (g.soon ? `Fits · comes with episode games (step ${g.soon})` : "Fits: Start a game offers it") : `Doesn't fit: needs ${g.needs}`}
                </small>
              </span>
            </li>
          ))}
        </ul>
        {page.shapes.length > 0 && page.ownerKind === "season" && <p data-shapes className="mt-2 text-detail leading-snug text-muted-foreground">Plays like the library&apos;s {page.shapes.join(", ")} shape.</p>}
      </Section>

      {page.season && (
        <Section>
          <button
            type="button"
            role="switch"
            aria-checked={live}
            data-live={live ? "on" : "off"}
            disabled={page.season.everywhere}
            onClick={() => post({ action: "live", live: !page.season!.live }, page.season!.live ? "Its leagues went back to the show's rules" : "Its leagues play by this rulebook now")}
            className="nd-press flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card p-3.5 text-left disabled:opacity-80"
          >
            <span className="min-w-0 flex-1">
              <b className="block text-body">Leagues play by it</b>
              <small className="block text-detail leading-snug text-muted-foreground">
                {page.season.everywhere
                  ? "Rulebooks are on for every season."
                  : live
                    ? "Its leagues score by this rulebook: every save reaches them."
                    : "Its leagues play by the show's rules for now. Switch them on, and they get this rulebook (an unedited one scores exactly the same)."}
              </small>
            </span>
            <span className={`relative h-[30px] w-[52px] flex-none rounded-full ${live ? "bg-foreground" : "bg-secondary"}`}>
              <i className={`absolute top-[3px] size-6 rounded-full ${live ? "left-[25px] bg-background" : "left-[3px] bg-muted-foreground"}`} />
            </span>
          </button>
        </Section>
      )}

      {page.phases
        .filter((p) => p.needs)
        .map((p) => (
          <Section key={p.id}>
            <div data-confirm-phase={p.id} className="rounded-[4px] bg-card p-3.5">
              <Tag tone="must">Confirm</Tag>
              <b className="mt-2 block text-body">When did {p.name} start?</b>
              <small className="block text-detail text-muted-foreground">Its segments wait until it&apos;s set. Never guessed: research flags it, you confirm it.</small>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {Array.from({ length: Math.max(1, page.season?.aired ?? 1) }, (_, i) => i + 1).map((n) => (
                  <Chip key={n} data-phase-episode={n} className="h-11" onClick={() => post({ action: "phase", phaseId: p.id, episode: n }, `${p.name} started in Episode ${n}`)}>
                    Episode {n}
                  </Chip>
                ))}
              </div>
            </div>
          </Section>
        ))}

      <Section title="The rulebook" aside={<button type="button" data-read-it onClick={() => setReading(true)} className="font-semibold text-foreground">Read it</button>}>
        {parts.map((p) => {
          const changed = lines.some((l) => partOfLine(l, p.block));
          return (
            <button key={p.block} type="button" data-part={p.block} onClick={() => setEditing({ block: p.block })} className="nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
              <span className="min-w-0 flex-1">
                <small className="block text-detail text-muted-foreground">{p.label}</small>
                <b className="block text-row font-semibold leading-snug">{p.summary}</b>
              </span>
              {changed && <i className="size-2.5 flex-none rounded-full bg-chyron-line" aria-label="Changed" />}
              <span className="text-body-small font-bold text-chyron-line">Edit</span>
            </button>
          );
        })}
      </Section>

      <Section title="Research">
        {(["check", "scores"] as const).map((k) => {
          const st = page.research[k];
          return (
            <DeskRow
              key={k}
              data={`research-${k}`}
              onClick={() => setResearch({ kind: k, paste: false, through: page.research.through.suggested })}
              lead={<IconLead icon={k === "check" ? Sparkles : ListChecks} />}
              title={RESEARCH[k].title}
              dot={st.answer ? "need" : undefined}
              line={st.asking ? `${st.asking} · its answer shows here` : st.answer ? `${st.answer.title} · ${fromWords(st.answer)}` : RESEARCH[k].line}
            />
          );
        })}
        {page.season && (
          <DeskRow data="research-play" onClick={() => setPlaying(true)} lead={<IconLead icon={Gauge} />} title="How the scoring is playing" line="Where the points come from so far. Read-only: nothing here moves a value" />
        )}
      </Section>

      {page.notices.length > 0 && (
        <Section title="Something new?" aside={page.notices.length}>
          {page.notices.map((n) => (
            <div key={n.id} data-notice={n.id} className="border-t border-border py-2.5 first:border-t-0">
              <b className="block text-row">&ldquo;{n.note}&rdquo;</b>
              <small className="block text-detail text-muted-foreground">
                Episode {n.episode} · {n.line ?? "The couches split"} · {n.yes} say it&apos;s new, {n.no} say it isn&apos;t
              </small>
              <p className="mt-1 text-detail leading-snug text-muted-foreground">Add it with an edit above (The show changed from Episode {n.episode}), or Check for changes; then mark it.</p>
              <div className="mt-2 flex gap-2">
                <Btn data-notice-added className="h-10 flex-1" onClick={() => post({ action: "notice", notice: n.id, status: "added" }, "Marked added")}>
                  It&apos;s in now
                </Btn>
                <Btn data-notice-not-new className="h-10 flex-1" onClick={() => post({ action: "notice", notice: n.id, status: "not_new" }, "Put away: not new")}>
                  Not new
                </Btn>
              </div>
            </div>
          ))}
        </Section>
      )}
      {page.suggestions.length > 0 && (
        <Section title="Suggested fixes" aside={page.suggestions.length}>
          {page.suggestions.map((s) => (
            <div key={s.id} data-suggestion={s.id} className="border-t border-border py-2.5 first:border-t-0">
              <b className="block text-row">&ldquo;{s.note}&rdquo;</b>
              <small className="block text-detail text-muted-foreground">
                {s.who} · {s.about} · {airTime(Date.parse(s.at))}
              </small>
              <div className="mt-2 flex gap-2">
                <Btn data-suggestion-done className="h-10 flex-1" onClick={() => post({ action: "suggestion", suggestion: s.id, status: "done" }, "Marked fixed")}>
                  Fixed it
                </Btn>
                <Btn className="h-10 flex-1" onClick={() => post({ action: "suggestion", suggestion: s.id, status: "dismissed" }, "Dismissed")}>
                  Dismiss
                </Btn>
              </div>
            </div>
          ))}
        </Section>
      )}

      <Section>
        <LockRow
          locked={!!page.locked}
          on="Locked: couches suggest fixes and say what's new, but only you change it"
          off="When couches agree an episode brought something new, it's added from that episode. Fixes are yours."
          onChange={(lock) => post({ action: "lock", lock }, lock ? "Locked" : "Unlocked")}
        />
      </Section>

      <Section title="Timeline" aside={!page.held ? "Not spoiler-safe" : page.held.changes && page.held.upTo ? `To Episode ${page.held.upTo}` : null}>
        <div data-timeline>
          <div className="border-t border-border py-2.5 first:border-t-0">
            <b className="block text-row">In force from the premiere</b>
            <small className="text-detail text-muted-foreground">{page.edits.some((e) => e.kind === "fix") ? "With every fix folded in" : "As it was made"}</small>
          </div>
          {page.edits
            .filter((e) => e.status === "in_force")
            .map((e) => (
              <div key={e.id} data-edit={e.fromEpisode} className="border-t border-border py-2.5">
                <b className="block text-row">Episode {e.fromEpisode} · The show changed</b>
                {e.summary && <small className="block text-detail">{e.summary}</small>}
                {e.lines.map((l) => (
                  <small key={l} className="block text-detail text-muted-foreground">
                    {l}
                  </small>
                ))}
                <small className="block text-detail text-muted-foreground">Only told to people who’ve seen Episode {e.fromEpisode}: anybody further back sees nothing of it</small>
              </div>
            ))}
          {page.held?.changes && <Held upTo={page.held.upTo} line="There’s more after that." onShow={() => setAll(true)} />}
        </div>
      </Section>
      <Section title="History">
        <History lines={page.history} />
      </Section>
      {page.ownerKind === "season" && (
        <Section>
          <Btn
            data-template
            wide
            onClick={async () => {
              const out = (await post({ action: "template" }, "Saved as a starting point: new shows like it can start from it")) as { id?: string };
              if (out?.id) nav.push(paths.deskItem("rulebook", out.id));
            }}
          >
            Save as a starting point for new shows
          </Btn>
        </Section>
      )}

      {ops.length > 0 && (
        <div data-unsaved={ops.length} className="nd-fixed-x fixed bottom-0 z-30 border-t border-border bg-background/96 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 backdrop-blur-md">
          <b className="block text-row">
            {ops.length} unsaved {ops.length === 1 ? "change" : "changes"}
          </b>
          <small className="block truncate text-detail text-muted-foreground">{lines.slice(0, 2).join(" · ")}</small>
          {problems.length > 0 && <small data-problems className="mt-0.5 block text-detail text-destructive">{problems[0].message}</small>}
          <div className="mt-2 flex gap-2">
            <Btn data-discard className="h-12 w-[34%]" onClick={() => setDraft(clone(page.now))}>
              Discard
            </Btn>
            <Btn data-save tone="must" className="h-12 flex-1" disabled={problems.length > 0} onClick={() => setSaving(true)}>
              Save
            </Btn>
          </div>
        </div>
      )}

      {editing && <PartEditor key={JSON.stringify(editing)} draft={draft} setDraft={setDraft} editing={editing} setEditing={setEditing} page={page} onShowHeld={() => setAll(true)} />}
      {saving && (
        <SaveSheet
          page={page}
          lines={lines}
          onClose={() => setSaving(false)}
          onSave={async (kind, fromEpisode, summary) => {
            const out = (await post({ action: "save", blocks: draft, kind, fromEpisode, summary }, kind === "fix" ? "Fixed: every couch rescored from the start" : `Saved: the show changed from Episode ${fromEpisode}`)) as {
              push: { written: number; stayed: string[] };
            };
            setSaving(false);
            if (out.push.stayed.length) toast(`${out.push.stayed.length} ${out.push.stayed.length === 1 ? "league stayed" : "leagues stayed"} on the show's rules`);
          }}
        />
      )}
      {reading && (
        <Sheet open onOpenChange={setReading} title="How it works" subtitle={`${page.season?.name ?? page.name}, as everyone reads it now`}>
          <div className="-mx-2">
            <HowItWorksBody page={{ how: page.how, cast: [] }} seasonId={page.season?.id ?? page.id} name={page.season?.name ?? page.name} seasonNumber={null} seasonCalled={null} artUrl={page.season?.art ?? null} />
          </div>
        </Sheet>
      )}
      {playing && <PlaySheet id={id} onClose={() => setPlaying(false)} />}
      {research && !research.paste && (
        <ResearchSheet
          page={page}
          kind={research.kind}
          through={research.through}
          onThrough={(through) => setResearch({ ...research, through })}
          onClose={() => setResearch(null)}
          onPaste={() => setResearch({ ...research, paste: true })}
          onAsk={async () => {
            const r = (await post({ action: "ask", kind: research.kind, through: research.kind === "check" ? research.through : null }, "")) as { text: string; waits: string | null };
            toast(r.waits ? `${r.text} · ${r.waits}` : r.text);
          }}
          onUse={async (a, blocks, picks) => {
            if (research.kind === "scores") {
              // Saved straight away: a fix, and a moment new to this season from its episode (never in the draft, so How it
              // works keeps it from anyone who hasn't reached it).
              const r = (await post({ action: "apply", answer: a.id, ids: picks.ids ?? [], declined: picks.declined ?? [] }, "")) as { fixed: number; fromEpisodes: number[]; declined: number };
              setResearch(null);
              const bits = [r.fixed ? `${r.fixed} saved as a fix` : "", r.fromEpisodes.length ? `${r.fromEpisodes.length} from ${r.fromEpisodes.length === 1 ? `Episode ${r.fromEpisodes[0]}` : "their episodes"}` : ""].filter(Boolean);
              toast(bits.length ? `Saved: ${bits.join(", ")}. Every couch is rescored.` : "Nothing to save");
              return;
            }
            setDraft(blocks);
            setResearch(null);
            await post({ action: "answer", answer: a.id, status: "used" }, "Its changes are in your draft: look them over, then save");
          }}
          onPutAway={(a, picks) => post({ action: "answer", answer: a.id, status: "dismissed", ...picks }, "Put away")}
        />
      )}
      {research && (
        <AskAiPasteSheet
          open={research.paste}
          onOpenChange={(o) => !o && setResearch({ ...research, paste: false })}
          title={RESEARCH[research.kind].title}
          subtitle="Ask an AI · about 2 minutes"
          what={RESEARCH[research.kind].what}
          check={RESEARCH[research.kind].check}
          tag={`rulebook-${research.kind}`}
          question={{ key: ["new-design", "desk-question", id, "rulebook", research.kind, research.kind === "check" ? research.through : null], load: () => deskGet<{ prompt: string | null; task: string }>(`${path}?prompt=${research.kind}${research.kind === "check" && research.through ? `&through=${research.through}` : ""}`) }}
          onUse={async (text) => {
            await post({ action: "paste", kind: research.kind, answer: text, through: research.kind === "check" ? research.through : null }, "Its answer is in: look it over");
            setResearch({ ...research, paste: false });
          }}
        />
      )}
    </div>
  );
}

// ---------- research: Check for changes, What scores ----------

/** A pasted answer looks whole: JSON with what each question asks for. */
const looksLike = (key: string): AnswerCheck => (text) =>
  text.includes("{") && text.includes(`"${key}"`) ? { ok: true, line: "Looks right" } : { ok: false, line: "That doesn't look like the whole answer. Copy all of it, from { to }." };

const RESEARCH: Record<ResearchKind, { title: string; line: string; what: string; check: AnswerCheck }> = {
  check: {
    title: "Check for changes",
    line: "Research describes the show again, starting from this rulebook",
    what: "Your AI searches the web for how the show works, starting from this rulebook, and answers in a form we read. Paste it back and see what it would change.",
    check: looksLike("segments"),
  },
  scores: {
    title: "What scores",
    line: "Every moment on one ladder, and what the show has that's missing",
    what: "Your AI puts every moment on our ladder (the same moment lands on the same rung every time) and lists what the show has that none of them cover. Paste it back and see what it would change.",
    check: looksLike("scores"),
  },
};

/** A rung's or a rarity's id in words: "wonAlone" -> "won alone", "onceOrTwice" -> "once or twice". */
const rungWords = (id: string) => id.replace(/([A-Z])/g, " $1").toLowerCase();
/** What scores' settlement: the rows accepted (`ids`) and declined, of what's shown; Check for changes settles whole. */
type Picks = { ids?: string[]; declined?: string[] };

const fromWords = (a: RulebookAnswerCard) => `${a.source === "bot" ? "from our bot" : `pasted${a.by ? ` by ${a.by}` : ""}`}${a.through ? ` · up to Episode ${a.through}` : ""} · ${agoOf(a.at)}`;

function ResearchSheet({
  page,
  kind,
  through,
  onThrough,
  onClose,
  onPaste,
  onAsk,
  onUse,
  onPutAway,
}: {
  page: DeskRulebook;
  kind: ResearchKind;
  /** Through which episode to ask (null: the whole season), so someone watching a season that's aired isn't told what's later. */
  through: number | null;
  onThrough: (through: number) => void;
  onClose: () => void;
  onPaste: () => void;
  onAsk: () => Promise<void>;
  /** Use: the answer, the rulebook with the changes picked from it, and which rows were picked (What scores settles by row). */
  onUse: (a: RulebookAnswerCard, blocks: RulebookBlocks, picks: Picks) => Promise<void>;
  onPutAway: (a: RulebookAnswerCard, picks: Picks) => Promise<unknown>;
}) {
  const st = page.research[kind];
  const a = st.answer;
  useWakeLock(!!st.asking);
  const [busy, setBusy] = useState(false);
  // What scores: the rows declined (by moment id), reset with each answer. Check for changes goes in whole.
  const [declined, setDeclined] = useState<{ answer: string; ids: string[] }>({ answer: "", ids: [] });
  const dropped = a && declined.answer === a.id ? declined.ids : [];
  const toggle = (id: string) => a && setDeclined({ answer: a.id, ids: dropped.includes(id) ? dropped.filter((x) => x !== id) : [...dropped, id] });
  const picked = a && a.blocks && kind === "scores" ? (a.rows ?? []).filter((r) => r.changed && !dropped.includes(r.id)).length + (a.added ?? []).filter((m) => !dropped.includes(m.id)).length : (a?.changes ?? 0);
  // What scores' rows that can be decided: the moments it changes and the moments it adds, as shown to this reader.
  const decidable = kind === "scores" && a ? [...(a.rows ?? []).filter((r) => r.changed).map((r) => r.id), ...(a.added ?? []).map((m) => m.id)] : [];
  const picksOf = (all: boolean): Picks => (kind === "scores" ? { ids: all ? decidable : decidable.filter((x) => !dropped.includes(x)), declined: all ? [] : dropped.filter((x) => decidable.includes(x)) } : {});
  const use = async () => {
    if (!a || !a.blocks) return;
    const blocks = kind === "scores" ? pickScores(page.now, { rows: a.rows ?? [], added: a.added ?? [], blocks: a.blocks }, dropped) : a.blocks;
    await onUse(a, blocks, picksOf(false));
  };
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await f();
    } catch {
      // said by the toast
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={RESEARCH[kind].title} subtitle={a ? `An answer ${fromWords(a)}` : RESEARCH[kind].line}>
      <div data-research-sheet={kind}>
        {a ? (
          <div data-research-answer={a.id} data-research-through={a.through ?? "all"} className="rounded-[4px] bg-background p-3">
            <b className="block text-body">{a.title}</b>
            {a.problems.map((m) => (
              <small key={m} className="block text-detail text-destructive">
                {m}
              </small>
            ))}
            {kind === "scores" ? (
              <ScoresPicks a={a} declined={dropped} onToggle={toggle} />
            ) : (
              a.lines.map((l) => (
                <small key={l} data-change-line className="block text-detail">
                  {l}
                </small>
              ))
            )}
            {a.warnings.length > 0 && (
              <small className="mt-1 block text-detail text-muted-foreground">
                {a.warnings.slice(0, 3).join(" · ")}
                {a.warnings.length > 3 ? ` · and ${a.warnings.length - 3} more` : ""}
              </small>
            )}
            {a.leftOut.length > 0 && <small className="mt-1 block text-detail text-muted-foreground">Didn&apos;t fit: {a.leftOut.join(" · ")}</small>}
            <div className="mt-3 flex gap-2">
              <Btn data-research-put-away className="w-[34%]" disabled={busy} onClick={() => void run(() => onPutAway(a, picksOf(true)))}>
                Put away
              </Btn>
              <Btn data-research-use tone="must" className="flex-1" disabled={busy || !a.blocks || !picked} onClick={() => void run(use)}>
                {kind === "scores" && a.blocks ? `Save ${picked} ${picked === 1 ? "change" : "changes"}` : "Use these changes"}
              </Btn>
            </div>
          </div>
        ) : st.asking ? (
          <div data-research-asking className="flex items-center gap-3 rounded-[4px] bg-background p-3" aria-live="polite">
            <span className="size-[26px] flex-none animate-spin rounded-full border-[3px] border-border border-t-foreground motion-reduce:animate-none" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-row">{st.asking}</b>
              <small className="block text-detail text-muted-foreground">You can close this: it carries on, and its answer shows here.</small>
            </span>
          </div>
        ) : (
          <>
            {kind === "check" && (
              <div className="mb-4 rounded-[4px] bg-background p-3">
                <Stepper data="through" label="Up to episode" value={through ?? page.research.through.max ?? 1} min={1} max={page.research.through.max ?? 99} onChange={onThrough} />
                <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">
                  {through && (!page.research.through.max || through < page.research.through.max)
                    ? `Research reads up to Episode ${through} only, so nothing later is given away.`
                    : "The whole season: anything that happens in it can be in the answer."}
                </small>
              </div>
            )}
            {page.research.bot ? (
              <>
                <Btn data-research-ask tone="must" wide disabled={busy} onClick={() => void run(onAsk)}>
                  Ask our bot
                </Btn>
                <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">ChatGPT searches the web and answers in a form we read. What it would change shows here first; nothing changes until you save.</small>
              </>
            ) : (
              <small className="block text-detail leading-snug text-muted-foreground">Our bot asks about a season&apos;s rulebook. For this one, ask an AI yourself and paste its answer.</small>
            )}
            <Btn data-research-paste wide className="mt-3" onClick={onPaste}>
              Paste it
            </Btn>
            <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">Ask an AI yourself, paste its answer, and look it over.</small>
          </>
        )}
        {kind === "scores" && (
          // The same line whatever is or isn't held, so its being here says nothing (docs/PLAN-rulebook-research.md, spoilers).
          <small data-research-held-line className="mt-4 block text-detail leading-snug text-muted-foreground">
            {page.research.mark
              ? `Research reads the whole season. Anything the show introduces after Episode ${page.research.mark}, where you are, shows up here as you get there.`
              : "Research reads the whole season, and you've no Where I am mark on it, so nothing is held back."}
          </small>
        )}
      </div>
    </Sheet>
  );
}

/**
 * What scores' answer as a pick list: the moments it adds first (each with its proposed value), then every moment with its
 * value now and the proposed one; a row that changes something is accepted until tapped off. A row the answer leaves as it
 * is has nothing to pick.
 */
function ScoresPicks({ a, declined, onToggle }: { a: RulebookAnswerCard; declined: string[]; onToggle: (id: string) => void }) {
  const rows = a.rows ?? [];
  const added = a.added ?? [];
  const pick = (id: string, label: string) => {
    const on = !declined.includes(id);
    return (
      <button
        type="button"
        data-pick={id}
        data-on={on ? "" : undefined}
        role="checkbox"
        aria-checked={on}
        aria-label={`${on ? "Accept" : "Declined:"} ${label}`}
        onClick={() => onToggle(id)}
        className={`grid size-9 flex-none place-items-center rounded-[3px] ${on ? "bg-chyron text-chyron-foreground" : "bg-background text-muted-foreground outline-1 -outline-offset-1 outline-input"}`}
      >
        {on ? <Check className="size-5" strokeWidth={2.6} aria-hidden /> : <X className="size-4" aria-hidden />}
      </button>
    );
  };
  const head = (left: string) => (
    <div className="mt-2 flex items-center gap-2 text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground first:mt-0">
      <span className="min-w-0 flex-1">{left}</span>
      <span className="w-10 text-right">Now</span>
      <span className="w-10 text-right">New</span>
      <span className="w-9" />
    </div>
  );
  return (
    <div data-score-picks className="mt-2">
      {added.length > 0 && head("Added")}
      {added.map((m) => {
        const on = !declined.includes(m.id);
        return (
          <div key={m.id} data-score-added={m.id} data-declined={on ? undefined : ""} className={`flex min-h-11 items-center gap-2 border-t border-border py-1.5 ${on ? "" : "opacity-60"}`}>
            <span className="min-w-0 flex-1">
              <b className="block text-body-small leading-snug">{m.label}</b>
              <small className="block text-[12px] leading-snug text-muted-foreground">
                {rungWords(m.rung)}
                {m.rarity ? ` · ${rungWords(m.rarity)}` : ""}
                {m.pointsShared !== m.points ? ` · ${m.pointsShared} shared` : ""}
                {m.known === "thisSeason" && m.firstEpisode > 1 ? ` · new from Episode ${m.firstEpisode}` : ""}
                {m.why ? ` · ${m.why}` : ""}
              </small>
            </span>
            <span className="w-10 text-right text-detail text-muted-foreground">—</span>
            <b className="type-num w-10 text-right text-num-row">{m.points}</b>
            {pick(m.id, m.label)}
          </div>
        );
      })}
      {rows.length > 0 && head("Moments")}
      {rows.map((r) => {
        const on = !declined.includes(r.id);
        return (
          <div key={r.id} data-score-row={r.id} data-same={r.changed ? undefined : ""} data-declined={r.changed && !on ? "" : undefined} className={`flex min-h-11 items-center gap-2 border-t border-border py-1.5 ${r.changed && !on ? "opacity-60" : ""}`}>
            <span className="min-w-0 flex-1">
              <b className={`block text-body-small leading-snug ${r.changed ? "" : "font-normal text-muted-foreground"}`}>{r.label}</b>
              {r.changed && r.rung && (
                <small className="block text-[12px] leading-snug text-muted-foreground">
                  {r.drop ? "not about one person · drop it" : rungWords(r.rung)}
                  {!r.drop && r.rarity ? ` · ${rungWords(r.rarity)}` : ""}
                  {!r.drop && r.afterShared !== r.after ? ` · ${r.afterShared} shared` : ""}
                  {r.outcome !== undefined && r.includes ? ` · ${r.outcome} in all with ${r.includes.map((id) => rows.find((x) => x.id === id)?.label ?? id).join(", ")}` : ""}
                </small>
              )}
            </span>
            <span className="type-num w-10 text-right text-num-row text-muted-foreground" title={r.beforeWord}>
              {r.before}
            </span>
            <b data-drop={r.drop ? "" : undefined} className={`w-10 text-right ${r.drop ? "text-[12px] font-bold uppercase tracking-[0.04em]" : `type-num text-body ${r.changed ? "" : "font-normal text-muted-foreground"}`}`}>{r.drop ? "drop" : r.changed ? r.after : "·"}</b>
            {r.changed ? pick(r.id, r.label) : <span className="w-9" aria-hidden />}
          </div>
        );
      })}
      {(a.skipped ?? []).map((x) => (
        <small key={x.label} className="mt-1 block text-detail text-muted-foreground">
          Left out: {x.label} ({x.why})
        </small>
      ))}
    </div>
  );
}

/** blockSummaries from rulebook-describe, kept here as plain words for the editor's list. */
function blockSummariesOf(b: RulebookBlocks) {
  const out: { block: string; label: string; summary: string }[] = [];
  const add = (block: Block, summary: string) => {
    const label = blockLabel(b, block === "kind" ? "cast" : block);
    if (label) out.push({ block, label, summary });
  };
  const props = lst<Obj>(b.cast?.properties).map((p) => str(p.name)).filter(Boolean);
  add("cast", `${b.cast?.usualSize ? `${b.cast.usualSize} ` : ""}${b.cast?.plural ?? "people"}${b.cast?.groups ? `, in ${b.cast.groups.singular}s` : ""}${props.length ? `, by ${props.join(" and ").toLowerCase()}` : ""}`);
  add("season", [...lst<Obj>(b.season?.phases).map((p) => str(p.name)), ...(b.season?.finale ? ["Finale"] : [])].join(" › ") || "One phase");
  add("segments", lst<Obj>(b.segments).map((s) => str(s.name)).join(", ") || "None");
  add("waysOut", lst<Obj>(b.waysOut).map((w) => str(w.name)).join(", ") || "None");
  add("twists", lst<Obj>(b.twists).map((t) => str(t.name)).join(", ") || "None");
  add("points", `${momentsFor(b).length} moments, suggested points`);
  return out;
}

/** Which part a change line is about, for the dot on its row. */
function partOfLine(line: string, block: Block) {
  if (block === "kind") return line.startsWith("~ The kind of show") || line.startsWith("~ Where the series starts");
  if (block === "cast") return line.startsWith("~ Who's playing");
  if (block === "season") return /phase|finale/i.test(line);
  if (block === "points") return /Suggested points|moment/i.test(line);
  if (block === "segments") return /segment/i.test(line) || (line.startsWith("~ ") && !/phase|finale|points|playing|kind/i.test(line));
  if (block === "waysOut") return /way out/i.test(line);
  return /advantage|role|comeback|side trip|twist/i.test(line);
}

// ---------- the part editors ----------

function PartEditor({
  draft,
  setDraft,
  editing,
  setEditing,
  page,
  onShowHeld,
}: {
  draft: RulebookBlocks;
  setDraft: (b: RulebookBlocks) => void;
  editing: Editing;
  setEditing: (e: Editing | null) => void;
  page: DeskRulebook;
  onShowHeld: () => void;
}) {
  const close = () => setEditing(null);
  // A refinement the edit no longer fits (a group's win on a part nobody plays as a group) goes with it: the sheets don't
  // show them, and saving says what changed.
  const put = (b: RulebookBlocks) => {
    const next = clone(b);
    dropMisfitRefinements(next);
    setDraft(next);
  };
  const word = (block: string) => (blockLabel(draft, block as never) ?? block).toString();
  switch (editing.block) {
    case "kind":
      return <KindSheet draft={draft} onDone={(b) => { put(b); close(); }} onClose={close} />;
    case "cast":
      return <CastSheet draft={draft} title={word("cast")} onDone={(b) => { put(b); close(); }} onClose={close} />;
    case "season":
      return (
        <ListSheet
          title={word("season")}
          lede="A phase is a stretch of the season that plays differently, like the merge."
          items={lst<Obj>(draft.season?.phases).map((p) => ({ id: str(p.id), title: str(p.name), line: phaseLine(p, page) }))}
          extra={{ id: "finale", title: "Finale", line: draft.season?.finale ? labelOf("finale", draft.season.finale.decidedBy) : "None" }}
          foot={page.held && page.phases.some((p) => p.later) && <Held upTo={page.held.upTo} line="What began after that says so, not when." onShow={onShowHeld} />}
          addLabel="Add a phase"
          onOpen={(id) => setEditing(id === "finale" ? { block: "finale", id: null } : { block: "phase", id })}
          onAdd={() => setEditing({ block: "phase", id: null })}
          onClose={close}
        />
      );
    case "segments":
      return (
        <ListSheet
          title={word("segments")}
          lede="The regular parts of an episode. Each one's answers decide what scores, so there's nothing to write by hand."
          items={lst<Obj>(draft.segments).map((s) => ({ id: str(s.id), title: str(s.name), line: `${labelOf("decidedBy", s.decidedBy)} · ${labelOf("often", s.often)}${s.onTheLine ? ` · ${labelOf("onTheLine", s.onTheLine).toLowerCase()}` : ""}` }))}
          addLabel="Add a segment"
          onOpen={(id) => setEditing({ block: "segment", id })}
          onAdd={() => setEditing({ block: "segment", id: null })}
          onClose={close}
        />
      );
    case "waysOut":
      return (
        <ListSheet
          title={word("waysOut")}
          lede="Each one scores on its own when someone leaves or finishes that way."
          items={lst<Obj>(draft.waysOut).map((w) => ({ id: str(w.id), title: str(w.name), line: `${labelOf("means", w.means)}${w.cause ? ` · ${causeLabel(draft, w.cause)}` : ""}` }))}
          addLabel="Add a way out"
          onOpen={(id) => setEditing({ block: "wayOut", id })}
          onAdd={() => setEditing({ block: "wayOut", id: null })}
          onClose={close}
        />
      );
    case "twists":
      return (
        <ListSheet
          title={word("twists")}
          lede="Anything that bends the usual episode. Each twist makes its own moments."
          items={lst<Obj>(draft.twists).map((t) => ({ id: str(t.id), title: str(t.name), line: labelOf("twistType", t.type) }))}
          addLabel="Add a twist"
          onOpen={(id) => setEditing({ block: "twist", id })}
          onAdd={() => setEditing({ block: "twist", id: null })}
          onClose={close}
        />
      );
    case "points":
      return <PointsSheet draft={draft} title={word("points")} onDone={(b) => { put(b); close(); }} onCustom={(cid) => setEditing({ block: "custom", id: cid })} onClose={close} />;
    case "segment":
      return <SegmentSheet draft={draft} id={editing.id} onDone={(b) => { put(b); setEditing({ block: "segments" }); }} onClose={() => setEditing({ block: "segments" })} />;
    case "wayOut":
      return <WaySheet draft={draft} id={editing.id} onDone={(b) => { put(b); setEditing({ block: "waysOut" }); }} onClose={() => setEditing({ block: "waysOut" })} />;
    case "twist":
      return <TwistSheet draft={draft} id={editing.id} onDone={(b) => { put(b); setEditing({ block: "twists" }); }} onClose={() => setEditing({ block: "twists" })} />;
    case "phase":
      return <PhaseSheet draft={draft} id={editing.id} onDone={(b) => { put(b); setEditing({ block: "season" }); }} onClose={() => setEditing({ block: "season" })} />;
    case "finale":
      return <FinaleSheet draft={draft} onDone={(b) => { put(b); setEditing({ block: "season" }); }} onClose={() => setEditing({ block: "season" })} />;
    case "custom":
      return <CustomSheet draft={draft} id={editing.id} onDone={(b) => { put(b); setEditing({ block: "points" }); }} onClose={() => setEditing({ block: "points" })} />;
  }
}

/** What's past the episode you're on isn't here till you ask: whoever mends a rulebook may still be watching the season. */
const Held = ({ upTo, line, onShow }: { upTo: number; line: string; onShow: () => void }) => (
  <div data-held={upTo} className="flex min-h-[60px] items-center gap-3 border-t border-border py-2">
    <span className="min-w-0 flex-1 text-pretty text-detail leading-snug text-muted-foreground">{`${upTo ? `You’re on Episode ${upTo}.` : "You haven’t started it."} ${line}`}</span>
    <Btn data-show-held className="h-11 flex-none px-4" onClick={onShow}>
      Show it
    </Btn>
  </div>
);
const phaseLine = (p: Obj, page: DeskRulebook) => {
  const s = (p.starts ?? {}) as Obj;
  const { confirmed, later } = page.phases.find((x) => x.id === p.id) ?? {};
  const start = s.type === "episode" ? `From episode ${s.n}` : s.type === "remaining" ? `When ${s.n} are left` : "When the show says so";
  return `${start}${confirmed ? ` · started in Episode ${confirmed}` : later ? " · started" : ""}`;
};
const causeLabel = (b: RulebookBlocks, cause: unknown) => (cause && typeof cause === "object" ? lst<Obj>(b.segments).find((s) => s.id === (cause as Obj).segment)?.name ?? "a segment" : labelOf("cause", cause));

function Footer({ onClose, onDone, done = "Done", onRemove, disabled }: { onClose: () => void; onDone: () => void; done?: string; onRemove?: () => void; disabled?: boolean }) {
  return (
    <>
      {onRemove && (
        <button type="button" data-remove onClick={onRemove} className="mt-5 flex min-h-11 items-center text-row font-semibold text-destructive">
          ✕ Remove
        </button>
      )}
      <div className="mt-4 flex gap-2">
        <Btn className="w-[34%]" onClick={onClose}>
          Cancel
        </Btn>
        <Btn data-done tone="must" className="flex-1" disabled={disabled} onClick={onDone}>
          {done}
        </Btn>
      </div>
    </>
  );
}

function ListSheet({
  title,
  lede,
  items,
  extra,
  foot,
  addLabel,
  onOpen,
  onAdd,
  onClose,
}: {
  title: string;
  lede: string;
  items: { id: string; title: string; line: string }[];
  extra?: { id: string; title: string; line: string };
  /** Under them, over Add. */
  foot?: ReactNode;
  addLabel: string;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={title} subtitle={lede}>
      <div data-list-sheet={title}>
        {[...items, ...(extra ? [extra] : [])].map((i) => (
          <button key={i.id} type="button" data-item={i.id} onClick={() => onOpen(i.id)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
            <span className="min-w-0 flex-1">
              <b className="block text-row">{i.title}</b>
              <small className="block text-detail text-muted-foreground">{i.line}</small>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </button>
        ))}
        {foot}
        <Btn data-add wide className="mt-3" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          {addLabel}
        </Btn>
        <Btn wide className="mt-2" onClick={onClose}>
          Done
        </Btn>
      </div>
    </Sheet>
  );
}

function KindSheet({ draft, onDone, onClose }: { draft: RulebookBlocks; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const [kind, setKind] = useState(str(draft.kind));
  const [start, setStart] = useState(str(draft.start) || "reality");
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="What kind of show?" subtitle="It renames the rulebook's parts, hides the ones that don't apply, and decides which games fit">
      <Choice data="kind" label={QUESTIONS.kind.kind} value={kind} options={opts("kind")} onChange={setKind} />
      {kind === "series" && <Choice data="start" label={QUESTIONS.kind.start} value={start} options={opts("start")} onChange={setStart} />}
      <Footer
        onClose={onClose}
        onDone={() => {
          const b = clone(draft) as RulebookBlocks & Obj;
          b.kind = kind as RulebookBlocks["kind"];
          if (kind === "series") b.start = start as RulebookBlocks["start"];
          else delete b.start;
          onDone(b);
        }}
      />
    </Sheet>
  );
}

function CastSheet({ draft, title, onDone, onClose }: { draft: RulebookBlocks; title: string; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const c = (draft.cast ?? {}) as Obj;
  const g = (c.groups ?? null) as Obj | null;
  const [unit, setUnit] = useState(str(c.unit) || "people");
  const [singular, setSingular] = useState(str(c.singular));
  const [plural, setPlural] = useState(str(c.plural));
  const [size, setSize] = useState(Number(c.usualSize) || 0);
  const [groupType, setGroupType] = useState(g ? str(g.type) : "none");
  const [groupName, setGroupName] = useState(g ? str(g.singular) : "");
  const [groupChange, setGroupChange] = useState(g ? str(g.change) : "never");
  const [props, setProps] = useState<PropDraft[]>(() => lst<Obj>(c.properties).map(propDraftOf));
  // The one who's with each of them (a dancer's pro), by what the show calls them.
  const [partner, setPartner] = useState<string | null>(c.partner ? str((c.partner as Obj).singular) : null);
  const q = QUESTIONS.cast;
  const built = props.map(propOf);
  // The properties' own problems, as the validator says them (the rest of the rulebook is checked on Save).
  const propProblems = blocksProblems({ ...clone(draft), cast: { ...(draft.cast ?? {}), unit, singular: singular || "x", plural: plural || "x", groups: null, properties: built } })
    .filter((p) => p.at.startsWith("cast.properties"))
    .map((p) => p.message);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={title} subtitle="This season's How it works, stats and research questions. The show's Its words sets them for every season">
      <Choice data="unit" label={q.unit} value={unit} options={opts("unit")} onChange={setUnit} />
      <div className="grid grid-cols-2 gap-2">
        <Text data="singular" label={q.singular} value={singular} onChange={setSingular} placeholder="castaway" />
        <Text data="plural" label={q.plural} value={plural} onChange={setPlural} placeholder="castaways" />
      </div>
      <Stepper data="usualSize" label={q.usualSize} value={size} onChange={setSize} max={200} />
      {unit !== "pairs" && (
        <Choice data="partner" label={q.partner} value={partner === null ? "no" : "yes"} options={[["no", "No", ""], ["yes", "Yes", "A celebrity's pro. Each person's own is on their page under Cast."]]} onChange={(v) => setPartner(v === "yes" ? partner ?? "pro" : null)} />
      )}
      {unit !== "pairs" && partner !== null && <Text data="partnerSingular" label={q.partnerSingular} value={partner} onChange={setPartner} placeholder="pro" />}
      <Choice data="groups" label={q.groups} value={groupType} options={opts("groupType")} onChange={setGroupType} />
      {groupType !== "none" && (
        <>
          <Text data="groupSingular" label={q.groupSingular} value={groupName} onChange={setGroupName} placeholder="tribe" />
          <Choice data="groupChange" label={q.groupChange} value={groupChange} options={opts("groupChange")} onChange={setGroupChange} />
        </>
      )}
      <PropertiesEditor props={props} setProps={setProps} problems={propProblems} />
      <Footer
        onClose={onClose}
        disabled={!singular.trim() || !plural.trim() || (groupType !== "none" && !groupName.trim()) || (unit !== "pairs" && partner !== null && !partner.trim()) || propProblems.length > 0}
        onDone={() => {
          const b = clone(draft);
          b.cast = {
            ...(b.cast ?? {}),
            unit: unit as never,
            singular: singular.trim(),
            plural: plural.trim(),
            ...(size ? { usualSize: size } : {}),
            groups: groupType === "none" ? null : ({ type: groupType, singular: groupName.trim(), change: groupChange } as never),
            properties: built,
          } as never;
          if (unit !== "pairs" && partner?.trim()) (b.cast as Obj).partner = { singular: partner.trim() };
          else delete (b.cast as Obj).partner;
          if (!size) delete (b.cast as Obj).usualSize;
          if (!built.length) delete (b.cast as Obj).properties;
          onDone(b);
        }}
      />
    </Sheet>
  );
}

// A cast property as the sheet edits it (docs/PLAN-cast-properties.md): the values as one line, commas between.
type PropDraft = { key: string; name: string; plural: string; listed: boolean; values: string; changes: string; main: boolean; of: string };
const propDraftOf = (p: Obj): PropDraft => ({
  key: str(p.key),
  name: str(p.name),
  plural: str(p.plural),
  listed: Array.isArray(p.values),
  values: lst<string>(p.values).join(", "),
  changes: str(p.changes) || "never",
  main: p.main === true,
  of: str(p.of),
});
/** A property's key: the one it has, else made from its name (once, when it's first saved). */
const keyOfProp = (p: PropDraft) => p.key || camelId(p.name) || "property";
function propOf(p: PropDraft): Obj {
  const out: Obj = { key: keyOfProp(p), name: p.name.trim(), values: p.listed ? p.values.split(",").map((v) => v.trim()).filter(Boolean) : null, changes: p.changes };
  if (p.plural.trim()) out.plural = p.plural.trim();
  if (p.main) out.main = true;
  if (p.of) out.of = p.of;
  return out;
}

/** What else the show sorts its people by: each property's name, its values (or anything), whether it changes, which one shows
 *  under a name and what it sits inside. Its key is made once from the first name and kept on rename, like an item's id. */
function PropertiesEditor({ props, setProps, problems }: { props: PropDraft[]; setProps: (p: PropDraft[]) => void; problems: string[] }) {
  const q = QUESTIONS.cast;
  const set = (i: number, patch: Partial<PropDraft>) =>
    setProps(props.map((p, j) => (j === i ? { ...p, ...patch } : patch.main ? { ...p, main: false } : p)));
  return (
    <div data-question="properties" className="mt-6 border-t border-border pt-4">
      <b className="block text-row">{q.properties}</b>
      <small className="mt-1 block text-detail leading-snug text-muted-foreground">
        Only what the show itself bills or splits them by: a department and a job, veteran or rookie. Never ethnicity, religion, sexuality, health or age; a secret role is a twist.
      </small>
      {props.map((p, i) => {
        const parents = props.filter((x, j) => j !== i && x.listed && !x.of && x.name.trim());
        return (
          <div key={i} data-property={keyOfProp(p)} className="mt-3 rounded-[3px] bg-background p-3">
            <Text
              data="propertyName"
              label={q.propertyName}
              value={p.name}
              placeholder="Department"
              onChange={(v) => set(i, { name: v })}
            />
            <Choice
              data="propertyListed"
              label={q.propertyValues}
              value={p.listed ? "listed" : "free"}
              options={[["listed", "These values", ""], ["free", "Anything", q.propertyFree]]}
              onChange={(v) => set(i, { listed: v === "listed" })}
            />
            {p.listed && <Text data="propertyValues" label="Its values, commas between" value={p.values} placeholder="Interior, Deck, Galley, Bridge" onChange={(v) => set(i, { values: v })} />}
            <Choice data="propertyChanges" label={q.propertyChanges} value={p.changes} options={opts("propertyChanges")} onChange={(v) => set(i, { changes: v })} />
            {parents.length > 0 && (
              <Choice
                data="propertyOf"
                label={q.propertyOf}
                value={p.of || "none"}
                options={[["none", "Nothing", ""], ...parents.map((x) => [keyOfProp(x), x.name.trim(), ""] as [string, string, string])]}
                onChange={(v) => set(i, { of: v === "none" ? "" : v })}
              />
            )}
            <div className="mt-4 flex items-center gap-2">
              <Chip data-answer="main" on={p.main} onClick={() => set(i, { main: !p.main })} className="h-11">
                {p.main && <Check className="size-4" aria-hidden />}
                {q.propertyMain}
              </Chip>
              <button
                type="button"
                data-remove-property
                onClick={() => setProps(props.filter((_, j) => j !== i).map((x) => (x.of === keyOfProp(p) ? { ...x, of: "" } : x)))}
                className="ml-auto min-h-11 text-row font-semibold text-destructive"
              >
                ✕ Remove
              </button>
            </div>
          </div>
        );
      })}
      {problems.map((m) => (
        <small key={m} data-property-problem className="mt-2 block text-detail text-destructive">
          {m}
        </small>
      ))}
      <Btn data-add-property wide className="mt-3" onClick={() => setProps([...props, { key: "", name: "", plural: "", listed: true, values: "", changes: "never", main: !props.some((x) => x.main), of: "" }])}>
        <Plus className="size-4" aria-hidden />
        Add a property
      </Btn>
    </div>
  );
}

/** One list item's sheet: a local copy, Done writes it back (or adds it), Remove takes it out. */
function useItem(draft: RulebookBlocks, list: "segments" | "waysOut" | "twists" | "customMoments" | "phases", id: string | null, blank: () => Obj) {
  const items = list === "phases" ? lst<Obj>(draft.season?.phases) : lst<Obj>((draft as unknown as Obj)[list]);
  const [item, setItem] = useState<Obj>(() => clone(items.find((x) => x.id === id) ?? blank()));
  const set = (k: string, v: unknown) => setItem((x) => {
    const n = { ...x };
    if (v === undefined) delete n[k];
    else n[k] = v;
    return n;
  });
  const write = (fn: (list: Obj[]) => Obj[]) => {
    const b = clone(draft) as unknown as Obj;
    if (list === "phases") b.season = { ...((b.season as Obj) ?? {}), phases: fn(lst<Obj>((b.season as Obj)?.phases)) };
    else b[list] = fn(lst<Obj>(b[list]));
    return b as unknown as RulebookBlocks;
  };
  const save = () => {
    const name = str(item.name ?? item.label);
    const out = { ...item, id: id ?? newId(draft, name) };
    return write((l) => (id ? l.map((x) => (x.id === id ? out : x)) : [...l, out]));
  };
  const remove = () => write((l) => l.filter((x) => x.id !== id));
  return { item, set, save, remove, isNew: !id };
}

function SegmentSheet({ draft, id, onDone, onClose }: { draft: RulebookBlocks; id: string | null; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const { item, set, save, remove, isNew } = useItem(draft, "segments", id, () => ({ name: "", decidedBy: "result", takesPart: "everyone", decides: "winner", onTheLine: "nothing", often: "everyEpisode" }));
  const q = QUESTIONS.segment;
  const d = str(item.decidedBy);
  // Answers that only go with who decides it (blocksProblems refuses the rest).
  const pick = (decidedBy: string) => {
    set("decidedBy", decidedBy);
    set("voters", decidedBy === "vote" ? str(item.voters) || "cast" : undefined);
    set("pickers", decidedBy === "pick" ? str(item.pickers) || "onePerson" : undefined);
    if (decidedBy !== "pick") set("picked", undefined);
    const contest = ["result", "judges", "headToHead"].includes(decidedBy);
    set("decides", contest ? str(item.decides) || "winner" : undefined);
    if (!contest) set("places", undefined);
    set("takesPart", decidedBy === "nobody" ? undefined : item.takesPart === "drawn" && !contest ? "everyone" : str(item.takesPart) || "everyone");
  };
  // What being picked means only goes with a pick that sends someone home; picked to leave builds no moments, so none is off.
  const asksPicked = d === "pick" && item.onTheLine === "goingHome";
  const contest = ["result", "judges", "headToHead"].includes(d);
  const built = id ? momentsFor(draft, { includeOff: true }).filter((m) => m.from.segment === id && !m.custom) : [];
  const off = lst<string>(item.momentsOff);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={isNew ? "Add a segment" : str(item.name) || "Segment"} subtitle="The show's own name for it">
      <div data-segment-sheet={id ?? "new"}>
        <Text data="name" label={q.name} value={str(item.name)} onChange={(v) => set("name", v)} placeholder="Tribal Council, The weigh-in" />
        <Text data="summary" label={q.summary} value={str(item.summary)} onChange={(v) => set("summary", v || undefined)} multiline />
        <Choice data="decidedBy" label={q.decidedBy} value={d} options={opts("decidedBy")} onChange={pick} />
        {d === "vote" && <Choice data="voters" label={q.voters} value={str(item.voters)} options={opts("voters")} onChange={(v) => set("voters", v)} />}
        {d === "pick" && <Choice data="pickers" label={q.pickers} value={str(item.pickers)} options={opts("pickers")} onChange={(v) => set("pickers", v)} />}
        {d !== "nobody" && <Choice data="takesPart" label={q.takesPart} value={str(item.takesPart)} options={opts("takesPart").filter(([v]) => v !== "drawn" || contest)} onChange={(v) => set("takesPart", v)} />}
        {contest && <Choice data="decides" label={q.decides} value={str(item.decides)} options={opts("decides")} onChange={(v) => { set("decides", v); set("places", undefined); }} />}
        {contest && item.decides === "fullOrder" && (
          <Choice data="places" label="Is everybody's place known?" value={item.places === "place" ? "place" : "ends"} options={[["ends", "Only first and last", ""], ["place", "Everybody's", "Where each of them came, asked every time. It scores nothing of its own."]]} onChange={(v) => set("places", v === "place" ? v : undefined)} />
        )}
        {d !== "nobody" && <Choice data="onTheLine" label={q.onTheLine} value={str(item.onTheLine)} options={opts("onTheLine")} onChange={(v) => { set("onTheLine", v); if (v !== "goingHome") { set("picked", undefined); set("cuts", undefined); } }} />}
        {item.onTheLine === "goingHome" && <Stepper data="cuts" label={`${q.cuts} (0 where it varies)`} value={Number(item.cuts) || 0} min={0} max={50} onChange={(n) => set("cuts", n || undefined)} />}
        {asksPicked && <Choice data="picked" label={q.picked} value={str(item.picked)} options={opts("picked")} onChange={(v) => { set("picked", v); if (v === "leaves") set("momentsOff", undefined); }} />}
        <Choice data="often" label={q.often} value={str(item.often)} options={opts("often")} onChange={(v) => { set("often", v); set("phase", v === "onePhase" ? str(item.phase) || "finale" : undefined); if (v === "onePhase") { set("from", undefined); set("until", undefined); } }} />
        {item.often === "onePhase" && <Choice data="phase" label={q.phase} value={str(item.phase)} options={opts("phase", draft)} onChange={(v) => set("phase", v)} />}
        {item.often !== "onePhase" && opts("from", draft).length > 0 && (
          <>
            <Choice data="from" label={q.from} value={str(item.from) || "all"} options={[["all", "It's there from the start", ""], ...opts("from", draft)]} onChange={(v) => set("from", v === "all" ? undefined : v)} />
            <Choice data="until" label={q.until} value={str(item.until) || "all"} options={[["all", "It runs to the end", ""], ...opts("until", draft)]} onChange={(v) => set("until", v === "all" ? undefined : v)} />
          </>
        )}
        {built.length > 0 && (
          <div className="mt-4">
            <b className="block text-row">{q.moments}</b>
            <small className="block text-detail text-muted-foreground">Built from the answers above. Switch off anything this show doesn&apos;t do.</small>
            {built.map((m) => {
              const isOff = off.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="switch"
                  aria-checked={!isOff}
                  data-moment={m.id}
                  onClick={() => {
                    const next = isOff ? off.filter((x) => x !== m.id) : [...off, m.id];
                    set("momentsOff", next.length ? next : undefined);
                  }}
                  className="flex min-h-12 w-full items-center gap-3 border-t border-border text-left first:border-t-0"
                >
                  <span className={`min-w-0 flex-1 text-row ${isOff ? "text-muted-foreground line-through" : ""}`}>{m.label}</span>
                  <span className={`text-detail font-bold ${isOff ? "text-muted-foreground" : "text-good"}`}>{isOff ? "Off" : "On"}</span>
                </button>
              );
            })}
          </div>
        )}
        <Footer onClose={onClose} disabled={!str(item.name).trim()} onDone={() => onDone(save())} onRemove={isNew ? undefined : () => onDone(remove())} />
      </div>
    </Sheet>
  );
}

function WaySheet({ draft, id, onDone, onClose }: { draft: RulebookBlocks; id: string | null; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const { item, set, save, remove, isNew } = useItem(draft, "waysOut", id, () => ({ name: "", means: "out" }));
  const q = QUESTIONS.wayOut;
  const causeValue = item.cause && typeof item.cause === "object" ? str((item.cause as Obj).segment) : str(item.cause);
  const pointsKey = id ?? "";
  const current = Number(momentsFor(draft).find((m) => m.id === id)?.defaultPoints) || 0;
  const [points, setPoints] = useState(current);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={isNew ? "Add a way out" : str(item.name) || "Way out"} subtitle="Scores on its own when someone leaves or finishes that way">
      <div data-way-sheet={id ?? "new"}>
        <Text data="name" label={q.name} value={str(item.name)} onChange={(v) => set("name", v)} placeholder="Voted out, Fired, Tapped out" />
        <Choice data="means" label={q.means} value={str(item.means)} options={opts("means")} onChange={(v) => set("means", v)} />
        <Choice
          data="cause"
          label={q.cause}
          value={causeValue}
          options={opts("cause", draft)}
          onChange={(v) => set("cause", lst<Obj>(draft.segments).some((s) => s.id === v) ? { segment: v } : v)}
        />
        {!isNew && <Stepper data="points" label={q.points} value={points} onChange={setPoints} min={-MOMENT_POINTS.limit} max={MOMENT_POINTS.limit} step={MOMENT_POINTS.step} />}
        <Footer
          onClose={onClose}
          disabled={!str(item.name).trim()}
          onDone={() => {
            const b = save();
            if (!isNew && points !== current) b.points = { ...(b.points ?? {}), [pointsKey]: points };
            onDone(b);
          }}
          onRemove={isNew ? undefined : () => onDone(remove())}
        />
      </div>
    </Sheet>
  );
}

function TwistSheet({ draft, id, onDone, onClose }: { draft: RulebookBlocks; id: string | null; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const { item, set, save, remove, isNew } = useItem(draft, "twists", id, () => ({ name: "", type: "" }));
  const q = QUESTIONS.twist;
  const type = str(item.type);
  // A new twist's answers, once its kind is chosen: the first of each list, so it's usable straight away.
  const start = (t: string) => {
    set("type", t);
    const fields = TWIST_FIELDS[t as keyof typeof TWIST_FIELDS] as Record<string, string | string[]>;
    for (const [field, key] of Object.entries(fields)) {
      const k = Array.isArray(key) ? key[0] : key;
      set(field, Array.isArray(key) ? [opts(k)[0][0]] : opts(k)[0][0]);
    }
    if (t === "secretRole") set("roles", ["", ""]);
    if (t === "advantage" || t === "sideTrip") set("oneIsCalled", "");
  };
  const fields = (TWIST_FIELDS[type as keyof typeof TWIST_FIELDS] ?? {}) as Record<string, string | string[]>;
  const label = (k: string) => (q as Record<string, string>)[k] ?? k;
  const roles = lst<string>(item.roles);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={isNew ? "Add a twist" : str(item.name) || "Twist"} subtitle={type ? labelOf("twistType", type) : "What kind of twist?"}>
      <div data-twist-sheet={id ?? "new"}>
        {!type ? (
          <Choice data="type" label={q.type} value="" options={opts("twistType")} onChange={start} />
        ) : (
          <>
            <Text data="name" label={q.name} value={str(item.name)} onChange={(v) => set("name", v)} placeholder="Block a Vote, Exile Island" />
            <Text data="summary" label={q.summary} value={str(item.summary)} onChange={(v) => set("summary", v || undefined)} multiline />
            {type === "secretRole" && (
              <Text data="roles" label={q.roles} value={roles.join(", ")} onChange={(v) => set("roles", v.split(",").map((x) => x.trim()))} placeholder="Traitor, Faithful" />
            )}
            {(type === "advantage" || type === "sideTrip") && <Text data="oneIsCalled" label={q.oneIsCalled} value={str(item.oneIsCalled)} onChange={(v) => set("oneIsCalled", v)} placeholder="an idol, a journey" />}
            {type === "comeback" && item.who === "peopleWhoLeft" && <Text data="place" label={q.place} value={str(item.place)} onChange={(v) => set("place", v.slice(0, 24) || undefined)} placeholder="Redemption Island" />}
            {Object.entries(fields).map(([field, key]) =>
              Array.isArray(key) ? (
                <Multi key={field} data={field} label={label(key[0])} value={lst<string>(item[field])} options={opts(key[0])} onChange={(v) => set(field, v)} />
              ) : (
                <Choice key={field} data={field} label={label(key === "comebackWho" || key === "tripWho" ? key : key === "comebackHow" ? "comebackHow" : key)} value={str(item[field])} options={opts(key)} onChange={(v) => { set(field, v); if (type === "comeback" && field === "who" && v !== "peopleWhoLeft") set("place", undefined); if (field === "gotBy") set("wonAt", v === "wonAt" ? str(item.wonAt) || str(opts("wonAt", draft)[0]?.[0]) : undefined); }} />
              )
            )}
            {type === "advantage" && item.gotBy === "wonAt" && <Choice data="wonAt" label={q.wonAt} value={str(item.wonAt)} options={opts("wonAt", draft)} onChange={(v) => set("wonAt", v)} />}
            {type === "advantage" && <small className="mt-2 block text-detail text-muted-foreground">This only decides what&apos;s worth scoring. Nothing is simulated: research reports what actually happened.</small>}
          </>
        )}
        <Footer onClose={onClose} disabled={!type || !str(item.name).trim()} onDone={() => onDone(save())} onRemove={isNew ? undefined : () => onDone(remove())} />
      </div>
    </Sheet>
  );
}

function PhaseSheet({ draft, id, onDone, onClose }: { draft: RulebookBlocks; id: string | null; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const { item, set, save, remove, isNew } = useItem(draft, "phases", id, () => ({ name: "", starts: { type: "episode", n: 2 }, changes: [] }));
  const q = QUESTIONS.phase;
  const starts = (item.starts ?? { type: "episode" }) as Obj;
  // What everyone's in from it on, where that's its own.
  const groups = (item.groups ?? null) as Obj | null;
  const only = lst<Obj>(draft.season?.phases).length <= 1;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={isNew ? "Add a phase" : str(item.name) || "Phase"} subtitle="A stretch of the season that plays differently">
      <div data-phase-sheet={id ?? "new"}>
        <Text data="name" label={q.name} value={str(item.name)} onChange={(v) => set("name", v)} placeholder="Merged, Casa Amor, Live shows" />
        <Choice
          data="starts"
          label={q.starts}
          value={str(starts.type)}
          options={opts("startType")}
          onChange={(v) => set("starts", v === "announced" ? { type: v } : { type: v, n: Number(starts.n) || (v === "remaining" ? 12 : 2) })}
        />
        {starts.type !== "announced" && (
          <Stepper data="n" label={starts.type === "episode" ? q.episode : q.remaining} value={Number(starts.n) || 1} min={1} max={60} onChange={(n) => set("starts", { ...starts, n })} />
        )}
        <Multi data="changes" label={q.changes} value={lst<string>(item.changes)} options={opts("changes")} onChange={(v) => set("changes", v)} />
        <Choice
          data="groups"
          label={q.groups}
          value={item.groups === undefined ? "same" : groups ? str(groups.type) : "none"}
          options={[["same", "The same as before", ""], ["none", "Each on their own", "Nobody's in a group from then on."], ...opts("groupType").filter(([v]) => v !== "none").map(([v, l, h]): [string, string, string] => [v, cap(l.replace(/^Yes, into /, "")), h])]}
          onChange={(v) => set("groups", v === "same" ? undefined : v === "none" ? null : { type: v, singular: str(groups?.singular) || (v === "couples" ? "pair" : "team"), change: str(groups?.change) || "never" })}
        />
        {groups && (
          <>
            <Text data="groupSingular" label={q.groupSingular} value={str(groups.singular)} onChange={(v) => set("groups", { ...groups, singular: v })} placeholder="pair" />
            <Choice data="groupChange" label={QUESTIONS.cast.groupChange} value={str(groups.change)} options={opts("groupChange")} onChange={(v) => set("groups", { ...groups, change: v })} />
          </>
        )}
        <Text data="summary" label={q.summary} value={str(item.summary)} onChange={(v) => set("summary", v || undefined)} multiline />
        <Footer onClose={onClose} disabled={!str(item.name).trim() || (!!groups && !str(groups.singular).trim())} onDone={() => onDone(save())} onRemove={isNew || only ? undefined : () => onDone(remove())} />
      </div>
    </Sheet>
  );
}

function FinaleSheet({ draft, onDone, onClose }: { draft: RulebookBlocks; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const f = (draft.season?.finale ?? { decidedBy: "juryVote" }) as Obj;
  const [decidedBy, setDecidedBy] = useState(str(f.decidedBy) || "juryVote");
  const [finalists, setFinalists] = useState(Number(f.finalists) || 0);
  const [summary, setSummary] = useState(str(f.summary));
  const q = QUESTIONS.finale;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="The finale" subtitle="How the season ends">
      <Choice data="finale" label={q.decidedBy} value={decidedBy} options={opts("finale")} onChange={setDecidedBy} />
      {!["nobody", "groupWins"].includes(decidedBy) && <Stepper data="finalists" label={q.finalists} value={finalists} min={0} max={20} onChange={setFinalists} />}
      <Text data="summary" label={q.summary} value={summary} onChange={setSummary} multiline />
      <Footer
        onClose={onClose}
        onDone={() => {
          const b = clone(draft);
          const finale: Obj = { ...f, decidedBy };
          if (finalists && !["nobody", "groupWins"].includes(decidedBy)) finale.finalists = finalists;
          else delete finale.finalists;
          if (summary.trim()) finale.summary = summary.trim();
          else delete finale.summary;
          b.season = { ...(b.season ?? { phases: [] }), finale: finale as never };
          onDone(b);
        }}
      />
    </Sheet>
  );
}

function PointsSheet({ draft, title, onDone, onCustom, onClose }: { draft: RulebookBlocks; title: string; onDone: (b: RulebookBlocks) => void; onCustom: (id: string | null) => void; onClose: () => void }) {
  const moments = momentsFor(draft);
  const [points, setPoints] = useState<Record<string, number | { exclusive: number; shared: number }>>(() => clone((draft.points ?? {}) as Record<string, number | { exclusive: number; shared: number }>));
  const valueOf = (id: string, d: unknown) => {
    const v = points[id] ?? d;
    return typeof v === "number" ? v : ((v as { shared?: number })?.shared ?? 0);
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={title} subtitle="Most of these are built from the other parts. Each game sets its own points; these are the suggestions.">
      <div data-points-sheet>
        <Btn data-add-moment wide onClick={() => onCustom(null)}>
          <Plus className="size-4" aria-hidden />
          Add a moment
        </Btn>
        <div className="mt-2">
          {moments.map((m) => (
            <div key={m.id} data-points-row={m.id} className="border-t border-border py-1 first:border-t-0">
              <Stepper
                data={`pts-${m.id}`}
                label={
                  m.custom ? (
                    <button type="button" data-edit-moment onClick={() => onCustom(m.id)} className="flex min-h-11 w-full flex-col items-start justify-center text-left">
                      <b className="text-row">{m.label}</b>
                      <span className="mt-0.5 flex items-center gap-0.5 text-[12px] font-bold text-muted-foreground">
                        added · edit
                        <ChevronRight className="size-3.5" aria-hidden />
                      </span>
                    </button>
                  ) : (
                    m.label
                  )
                }
                value={valueOf(m.id, m.defaultPoints)}
                min={-MOMENT_POINTS.limit}
                max={MOMENT_POINTS.limit}
                step={MOMENT_POINTS.step}
                onChange={(v) => setPoints((p) => ({ ...p, [m.id]: typeof m.defaultPoints === "number" ? v : { exclusive: v, shared: v } }))}
              />
            </div>
          ))}
        </div>
        <Footer
          onClose={onClose}
          onDone={() => {
            const b = clone(draft);
            const kept = Object.fromEntries(Object.entries(points).filter(([k]) => moments.some((m) => m.id === k)));
            if (Object.keys(kept).length) b.points = kept;
            else delete b.points;
            onDone(b);
          }}
        />
      </div>
    </Sheet>
  );
}

function CustomSheet({ draft, id, onDone, onClose }: { draft: RulebookBlocks; id: string | null; onDone: (b: RulebookBlocks) => void; onClose: () => void }) {
  const { item, set, save, remove, isNew } = useItem(draft, "customMoments", id, () => ({ label: "", counted: "yesNo", answeredBy: "research" }));
  const q = QUESTIONS.moment;
  const during = item.during && typeof item.during === "object" ? str((item.during as Obj).segment ?? (item.during as Obj).twist) : "anywhere";
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={isNew ? "Add a moment" : str(item.label) || "Moment"} subtitle="Something anyone watching could see happen">
      <div data-custom-sheet={id ?? "new"}>
        <Text data="label" label={q.label} value={str(item.label)} onChange={(v) => set("label", v)} placeholder="Got in a fight, Cried at Tribal Council" />
        <Choice
          data="during"
          label={q.during}
          value={during}
          options={opts("during", draft)}
          onChange={(v) =>
            set("during", v === "anywhere" ? undefined : lst<Obj>(draft.segments).some((s) => s.id === v) ? { segment: v } : { twist: v })
          }
        />
        <Choice data="counted" label={q.counted} value={str(item.counted)} options={opts("counted")} onChange={(v) => { set("counted", v); if (v !== "perUnit") set("per", undefined); }} />
        {item.counted === "perUnit" && <Choice data="per" label={q.per} value={String(item.per ?? 1)} options={opts("per")} onChange={(v) => set("per", Number(v) === 1 ? undefined : Number(v))} />}
        <Choice data="answeredBy" label={q.answeredBy} value={str(item.answeredBy)} options={opts("answeredBy")} onChange={(v) => { set("answeredBy", v); if (v === "league") set("reliability", undefined); }} />
        {item.answeredBy === "research" && <Choice data="reliability" label={q.reliability} value={str(item.reliability)} options={opts("reliability")} onChange={(v) => set("reliability", v)} />}
        <Footer onClose={onClose} disabled={!str(item.label).trim()} onDone={() => onDone(save())} onRemove={isNew ? undefined : () => onDone(remove())} />
      </div>
    </Sheet>
  );
}

// ---------- saving ----------

function SaveSheet({ page, lines, onClose, onSave }: { page: DeskRulebook; lines: string[]; onClose: () => void; onSave: (kind: "fix" | "show_changed", fromEpisode: number, summary: string) => Promise<void> }) {
  const earliest = Math.max(2, page.lastChange);
  const [kind, setKind] = useState<"fix" | "show_changed">("fix");
  const [from, setFrom] = useState(Math.max(earliest, (page.season?.aired ?? 0) + 1));
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const live = !!page.season && (page.season.live || page.season.everywhere);
  const reach = `${page.reach.following} ${page.reach.following === 1 ? "league follows" : "leagues follow"} it`;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="What kind of change?" subtitle={lines.slice(0, 3).join(" · ")}>
      <div data-save-sheet className="flex flex-col gap-2">
        {([
          ["fix", "Fix a mistake", "It was always like this. Every couch is rescored from the start; house rulings keep theirs."],
          ["show_changed", "The show changed", "From one episode on. Earlier episodes keep their scores."],
        ] as const).map(([k, t, d]) => (
          <button key={k} type="button" data-kind={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`nd-press rounded-[3px] p-3.5 text-left ${kind === k ? "outline-2 -outline-offset-2 outline-foreground" : "bg-background"}`}>
            <b className="block text-body">{t}</b>
            <small className="text-detail leading-snug text-muted-foreground">{d}</small>
          </button>
        ))}
      </div>
      {kind === "show_changed" && <Stepper data="from" label="From episode" value={from} min={earliest} max={page.season?.episodeCount ?? 99} onChange={setFrom} />}
      <Text data="summary" label="In a sentence · optional" value={summary} onChange={setSummary} placeholder="A new advantage, Block a Vote" />
      <p data-impact className="mt-3 rounded-[3px] bg-background p-3 text-body-small leading-snug">
        {live
          ? kind === "fix"
            ? `Reaches every league that follows it (${reach}), from the premiere: each one's scores are worked out again.`
            : `Reaches every league that follows it (${reach}) from Episode ${from}. Episodes before it keep their rules and scores, and only people who’ve seen Episode ${from} are told.`
          : `Saved to the rulebook. Its leagues still play by the show's rules: switch them on and they get it then.`}
      </p>
      <div className="mt-4 flex gap-2">
        <Btn className="w-[34%]" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          data-save-confirm
          tone="must"
          className="flex-1"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave(kind, from, summary);
            } catch {
              setBusy(false);
            }
          }}
        >
          {kind === "fix" ? "Save the fix" : "Save the change"}
        </Btn>
      </div>
    </Sheet>
  );
}

// ---------- how the scoring is playing (read-only) ----------

/** The season's results as this admin may see them: where the points come from, ties, what stands out. Never a control. */
function PlaySheet({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useDesk<ScoringPlay>(`/rulebooks/${id}?play=1`);
  const p = q.data;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="How the scoring is playing" subtitle={p ? (p.through ? `Up to Episode ${p.through} · ${p.people} people · read-only` : "Read-only") : "Reading the results…"}>
      <div data-play-sheet>
        {q.error && <p className="text-detail text-destructive">{(q.error as Error).message}</p>}
        {!p && !q.error && <div aria-busy className="h-32 animate-pulse rounded-[3px] bg-background" />}
        {p && (
          <>
            {p.notes.length > 0 && (
              <div data-play-notes className="mb-3 rounded-[4px] bg-background p-3">
                {p.notes.map((n) => (
                  <p key={n} className="text-body-small leading-snug [&+&]:mt-1.5">
                    {n}
                  </p>
                ))}
              </div>
            )}
            {p.ties && (
              <small className="mb-2 block text-detail text-muted-foreground">
                Each week about {Math.round(p.ties.tied)} of {Math.round(p.ties.people)} people share a total with someone.
              </small>
            )}
            {p.moments.length > 0 && (
              <div className="flex items-center gap-2 text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">
                <span className="min-w-0 flex-1">Moment</span>
                <span className="w-10 text-right">Times</span>
                <span className="w-12 text-right">Points</span>
                <span className="w-10 text-right">Share</span>
              </div>
            )}
            {p.moments.map((m) => (
              <div key={m.id} data-play-moment={m.id} className="flex min-h-9 items-center gap-2 border-t border-border py-1 text-body-small">
                <span className="min-w-0 flex-1 truncate">{m.label}</span>
                <span className="type-num w-10 text-right text-muted-foreground">{m.times}</span>
                <b className="type-num w-12 text-right">{m.points}</b>
                <span className="type-num w-10 text-right text-muted-foreground">{Math.round(m.share * 100)}%</span>
              </div>
            ))}
            <small className="mt-3 block text-detail leading-snug text-muted-foreground">What happened never moves a value in play. What stands out here is for next season&apos;s starting point, by hand.</small>
          </>
        )}
      </div>
    </Sheet>
  );
}
