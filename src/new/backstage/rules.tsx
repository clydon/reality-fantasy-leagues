"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, BookOpen, Check, Eye, ListChecks, Plus, Search, ShieldCheck, Trophy, Users, X } from "lucide-react";
import { backstage, ourRules, ourScores, useAfterResults, useOurScores, useScoringRules, type GameRules, type OurRules, type OurScores, type PreviewLine } from "../data";
import { AskAiPasteSheet } from "./ask-ai";
import { COUNTED } from "../couch/gallery-bold/own-moments";
import { gameColour } from "../games";
import type { ShowData } from "../screens/show-space";
import { HowItWorksPage } from "../show/how-it-works";
import { GuardSheet } from "../ui/guards";
import { usePushedPage } from "../ui/page";
import { Btn, CaptionPlate, EmptyState } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { useWakeLock } from "../ui/keep-awake";
import { Stepper } from "./waivers";

// This season's rules (Backstage › Scoring rules until settings Round 3a; the mock's backstage.js bsRules with rulebook.js's rbBsHead, docs/PLAN-new-design.md steps 6a
// and 6b part 3): which rulebook these games follow, or the couch's own copy (Customize the rulebook, Make it ours until settings Round 4: choose what counts, add moments
// of your own for our AI to look for, the show's changes asked first, Follow it again), How it works, and each game's points as it counts
// them, which a Commissioner can change (the season is scored again). Anything that can move standings is previewed
// first; every change has its Undo on the toast and in Recent changes.

type Ours = OurRules;
const pts = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;

export function RulesPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const couchId = show.couch?.id ?? null;
  const data = useScoringRules(seasonId, couchId);
  const how = usePushedPage("how-it-works");
  const after = useAfterResults();
  const [sheet, setSheet] = useState<"ours" | "follow" | "counts" | "add" | "scores" | "scoresPaste" | null>(null);
  // What scores on the couch's copy (stage two): research's answer, as far as you've seen; polls while our bot asks.
  const scores = useOurScores(seasonId, couchId, !!data.data?.ours.copy && data.data.ours.canChange && !frozenOf(data.data));
  if (data.error) return <EmptyState icon={Trophy} title="This season's rules aren't yours to see here" line={(data.error as Error).message} />;
  if (!data.data || !couchId) return <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />;
  const { rulebook, games, frozen } = data.data;
  // Frozen (Manage this game's Freeze rules and joining): the rules stay as they are for the season, so nothing here changes.
  const ours = frozen ? { ...data.data.ours, canChange: false } : data.data.ours;
  const copy = ours.copy;
  const may = (open: () => void) => () =>
    frozen ? toast.quiet("Frozen for the season: the rules don't change") : data.data.ours.canChange ? open() : toast.quiet("Only a Commissioner changes the rules");

  /** A change made: its toast, with Undo through Recent changes. */
  const done = async (batch: string | null | undefined, said: string) => {
    await after();
    if (!batch) return;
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
  };

  return (
    <div className="pb-12">
      {frozen && (
        <div className="mx-4 mt-6" data-rules-frozen>
          <CaptionPlate tag="Locked" tone="quiet" wrap title="Frozen for the season" subtitle="Freeze rules and joining is on, on Manage this game: nothing here changes until it's off." />
        </div>
      )}
      <section className="mt-6 px-4">
        <div data-rulebook data-ours={copy ? "yes" : "no"} className="flex items-start gap-3.5 rounded-[4px] bg-card p-3.5">
          <span className="grid size-11 flex-none place-items-center rounded-[3px] bg-foreground text-background">
            <BookOpen className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <b className="block text-[18px] leading-tight">{copy ? "Your couch's own rulebook" : `Following ${rulebook.season ? `${rulebook.name}'s` : `the ${rulebook.name}`} rulebook`}</b>
            <small className="mt-1 block text-detail leading-snug text-muted-foreground">
              {copy
                ? `Copied from ${copy.from}. You choose what counts. Fixes still reach you; when the show changes, you choose.`
                : `What can happen in the show, shared by every couch on it. Updates reach you on their own.${rulebook.following > 1 ? ` ${rulebook.following} games play by it.` : ""}`}
            </small>
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Btn data-rules-how onClick={() => how.show()}>
            <BookOpen className="size-[18px]" aria-hidden />
            How it works
          </Btn>
          {copy ? (
            <Btn data-follow-again onClick={may(() => setSheet("follow"))}>
              Follow it again
            </Btn>
          ) : (
            <Btn data-make-ours onClick={may(() => setSheet("ours"))}>
              Customize
            </Btn>
          )}
        </div>
        {ours.ownRules.length > 0 && (
          <p className="mt-2.5 text-detail leading-snug text-muted-foreground">
            {ours.ownRules.join(" and ")} {ours.ownRules.length === 1 ? "plays" : "play"} by rules of {ours.ownRules.length === 1 ? "its" : "their"} own from the classic app, so {ours.ownRules.length === 1 ? "it keeps" : "they keep"} them.
          </p>
        )}
        {copy && ours.updates.length > 0 && <Updates seasonId={seasonId} couchId={couchId} ours={ours} done={done} />}
      </section>

      {copy && (
        <section className="mt-7 px-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="type-caption text-[24px] leading-none">What counts</h2>
            <span className="text-detail text-muted-foreground">Your copy</span>
          </div>
          <button
            type="button"
            data-what-counts
            onClick={may(() => setSheet("counts"))}
            className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left"
          >
            <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-secondary">
              <Check className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row">
                {ours.moments.filter((m) => m.counts).length} of {ours.moments.length} moments count
              </b>
              <small className="text-detail text-muted-foreground">Turn any of them off</small>
            </span>
          </button>
          {ours.own.map((m) => (
            <OwnMoment key={m.id} seasonId={seasonId} couchId={couchId} m={m} canChange={ours.canChange} canLook={ours.canLook} done={done} />
          ))}
          {ours.canChange && (
            <button type="button" data-our-scores onClick={() => setSheet("scores")} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left">
              <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-secondary">
                <ListChecks className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-row">
                  What scores
                  {scores.data?.answer && <i data-scores-dot className="ml-2 inline-block size-2 rounded-full bg-chyron align-[2px]" aria-label="An answer waits" />}
                </b>
                <small className="block text-detail leading-snug text-muted-foreground">
                  {scores.data?.asking ? `${scores.data.asking} · its answer shows here` : scores.data?.answer ? `${scores.data.answer.title} · accept, adjust or decline each` : "Research puts every moment on one ladder and finds what's missing"}
                </small>
              </span>
            </button>
          )}
          {ours.canChange && (
            <button type="button" data-add-moment onClick={() => setSheet("add")} className="nd-press mt-3 flex w-full items-center gap-3 rounded-[3px] p-3 text-left outline-1 -outline-offset-1 outline-input">
              <Plus className="size-5 flex-none" aria-hidden />
              <span className="min-w-0">
                <b className="block text-row">Add a moment</b>
                <small className="block text-detail leading-snug text-muted-foreground">Something the show doesn&apos;t track. {ours.canLook ? "Our AI looks for it each episode." : "Say who did it on each episode's page."}</small>
              </span>
            </button>
          )}
        </section>
      )}

      <p className="mx-4 mt-6 flex items-start gap-2 text-detail leading-snug text-muted-foreground">
        <Trophy className="mt-0.5 size-4 flex-none" aria-hidden />
        {frozen ? "The points are frozen too, as they stand." : "Points are always the couch's to change, whichever rulebook you follow."}
      </p>
      {games.map((g) => (
        <GamePoints key={g.leagueId} g={g} seasonId={seasonId} couchId={couchId} canChange={ours.canChange} done={done} />
      ))}

      {sheet === "ours" && <OursSheet seasonId={seasonId} couchId={couchId} name={rulebook.name} onClose={() => setSheet(null)} done={done} />}
      {sheet === "follow" && copy && <FollowSheet seasonId={seasonId} couchId={couchId} from={copy.from} onClose={() => setSheet(null)} done={done} />}
      {sheet === "counts" && <CountsSheet seasonId={seasonId} couchId={couchId} ours={ours} onClose={() => setSheet(null)} done={done} />}
      {sheet === "add" && <AddMomentSheet seasonId={seasonId} couchId={couchId} looks={ours.canLook} onClose={() => setSheet(null)} done={done} />}
      {sheet === "scores" && scores.data && <OurScoresSheet seasonId={seasonId} couchId={couchId} state={scores.data} onClose={() => setSheet(null)} onPaste={() => setSheet("scoresPaste")} done={done} />}
      {(sheet === "scores" || sheet === "scoresPaste") && (
        <AskAiPasteSheet
          open={sheet === "scoresPaste"}
          onOpenChange={(o) => !o && setSheet("scores")}
          title="What scores"
          subtitle="Ask an AI · about 2 minutes"
          what="Your AI puts every moment on our ladder (the same moment lands on the same rung every time) and lists what the show has that none of them cover. Paste it back and say yes or no to each."
          check={(text) => (text.includes("{") && text.includes('"scores"') ? { ok: true, line: "Looks right" } : { ok: false, line: "That doesn't look like the whole answer. Copy all of it, from { to }." })}
          tag="our-scores"
          question={{ key: ["new-design", "our-scores-question", seasonId, couchId], load: () => ourScores.prompt(seasonId, couchId) }}
          onUse={async (text) => {
            await ourScores.paste(seasonId, couchId, text);
            await after();
            setSheet("scores");
            toast("Its answer is in: say yes or no to each");
          }}
        />
      )}
      {show.header && <HowItWorksPage seasonId={seasonId} couchId={couchId} name={show.header.show.name} seasonNumber={show.header.seasonNumber} artUrl={show.header.show.artUrl} />}
    </div>
  );
}

type Done = (batch: string | null | undefined, said: string) => Promise<void>;
/** Locked down for the season (Game settings' Lock it down): the rules are frozen, What scores too. */
const frozenOf = (d: { frozen: boolean }) => d.frozen;

function OursSheet({ seasonId, couchId, name, onClose, done }: { seasonId: string; couchId: string; name: string; onClose: () => void; done: Done }) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Customize the rulebook?" subtitle={`${name}'s rulebook, copied for this couch`}>
      <ul data-ours-sheet className="flex flex-col gap-3">
        {(
          [
            [Check, "Choose what counts", "Turn moments off, or add your own"],
            [ShieldCheck, "Fixes still reach you", "When a result or a rule is corrected, your copy gets it too"],
            [Bell, "Show changes ask first", "A new twist comes as a suggestion: add it or skip it"],
          ] as const
        ).map(([Icon, t, d]) => (
          <li key={t} className="flex items-start gap-3">
            <Icon className="mt-0.5 size-5 flex-none" aria-hidden />
            <span>
              <b className="block text-row">{t}</b>
              <small className="block text-detail leading-snug text-muted-foreground">{d}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-detail leading-snug text-muted-foreground">Points are already yours either way. Follow it again any time.</p>
      <Btn
        data-ours-confirm
        tone="must"
        wide
        className="mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await ourRules.make(seasonId, couchId);
            onClose();
            await done(r.batch, "The rulebook is your couch's now · undo from Recent changes");
          } catch (e) {
            toast.quiet((e as Error).message);
            setBusy(false);
          }
        }}
      >
        Customize the rulebook
      </Btn>
      {/* Every confirm's way out (settings Round 4, the guards' one pattern). */}
      <Btn wide className="mt-2" onClick={onClose}>
        Not now
      </Btn>
    </Sheet>
  );
}

function FollowSheet({ seasonId, couchId, from, onClose, done }: { seasonId: string; couchId: string; from: string; onClose: () => void; done: Done }) {
  const [p, setP] = useState<{ lines: PreviewLine[]; off: number; own: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    ourRules
      .followPreview(seasonId, couchId)
      .then((r) => live && setP(r))
      .catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
  }, [seasonId, couchId]);
  const row = (label: string, value: string) => (
    <div className="flex items-center justify-between gap-3 rounded-[3px] bg-background p-2.5 text-row">
      <span className="font-semibold">{label}</span>
      <span className="text-right text-detail font-bold text-muted-foreground">{value}</span>
    </div>
  );
  return (
    <GuardSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title="Follow it again?"
      subtitle={failed ?? `Your copy goes. ${from}'s rulebook comes back, with every update since.`}
      head={
        p && (
          <div data-follow-summary className="flex flex-col gap-1.5">
            {row("Moments you turned off", p.off ? `${p.off} count again` : "None")}
            {row("Your own moments", p.own ? `${p.own} removed` : "None")}
            {row("Points", "Stay as you set them")}
          </div>
        )
      }
      lines={failed ? [] : (p?.lines ?? null)}
      cta="Follow it again"
      undoNote="Undo from Recent changes."
      onConfirm={async () => {
        const r = await ourRules.follow(seasonId, couchId);
        await done(r.batch, "Following it again");
      }}
    />
  );
}

/** The show changed (from the desk): asked first, and only once you've seen its episode. */
function Updates({ seasonId, couchId, ours, done }: { seasonId: string; couchId: string; ours: Ours; done: Done }) {
  const [taking, setTaking] = useState<Ours["updates"][number] | null>(null);
  const hidden = ours.updates.filter((u) => u.status === "hidden");
  return (
    <div data-updates className="mt-3 flex flex-col gap-2">
      {ours.updates
        .filter((u) => u.status !== "hidden")
        .map((u) => (
          <div key={u.id} data-update={u.status} className="flex items-start gap-3 rounded-[4px] bg-card p-3.5">
            <span className="w-9 flex-none text-center">
              <small className="type-kicker block text-muted-foreground">Ep</small>
              <b className="type-num text-num-lead leading-none">{u.from}</b>
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row">The show changed</b>
              {u.lines.map((l) => (
                <small key={l} className="block text-detail leading-snug text-muted-foreground">
                  {l}
                </small>
              ))}
              <small className="mt-1 block text-detail font-semibold">
                {u.status === "ask" ? "Add it to your rulebook?" : u.status === "added" ? "Added to yours" : "Skipped. Your copy leaves it out"}
              </small>
              {u.status === "ask" && ours.canChange && (
                <span className="mt-2 flex gap-2">
                  <Btn data-update-take className="h-10 flex-1" onClick={() => setTaking(u)}>
                    Add it
                  </Btn>
                  <Btn
                    data-update-skip
                    className="h-10 flex-1"
                    onClick={async () => {
                      try {
                        const r = await ourRules.update(seasonId, couchId, u.id, false);
                        await done(r.batch, "Skipped · your copy leaves it out");
                      } catch (e) {
                        toast.quiet((e as Error).message);
                      }
                    }}
                  >
                    Skip
                  </Btn>
                </span>
              )}
            </span>
            {u.status === "ask" && <span className="type-caption flex-none rounded-[2px] bg-good px-2 py-0.5 text-[12px] text-good-foreground">New</span>}
          </div>
        ))}
      {hidden.length > 0 && (
        <div data-update-hidden className="flex items-start gap-3 rounded-[4px] bg-card p-3.5 text-muted-foreground">
          <Eye className="mt-0.5 size-5 flex-none" aria-hidden />
          <span>
            <b className="block text-row text-foreground">
              {hidden.length} {hidden.length === 1 ? "update" : "updates"} from Episode {Math.min(...hidden.map((u) => u.from))}
            </b>
            <small className="text-detail">It shows once you&apos;ve seen it</small>
          </span>
        </div>
      )}
      {taking && (
        <PreviewGuard
          title="Add it to your rulebook?"
          subtitle={`From Episode ${taking.from}. Earlier episodes keep their scores.`}
          load={() => ourRules.update(seasonId, couchId, taking.id, true, true)}
          cta="Add it"
          onClose={() => setTaking(null)}
          onConfirm={async () => {
            const r = await ourRules.update(seasonId, couchId, taking.id, true);
            await done(r.batch, "Added to your rulebook");
          }}
        />
      )}
    </div>
  );
}

/** A tier-2 guard whose moves come from the server's dry run. */
function PreviewGuard({ title, subtitle, load, cta, onClose, onConfirm }: { title: string; subtitle: string; load: () => Promise<{ lines: PreviewLine[] }>; cta: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [lines, setLines] = useState<PreviewLine[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    load()
      .then((r) => live && setLines(r.lines))
      .catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
    // The guard opens once per change; `load` is that change's dry run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <GuardSheet open onOpenChange={(o) => !o && onClose()} title={title} subtitle={failed ?? subtitle} lines={failed ? [] : lines} cta={cta} undoNote="Undo from Recent changes until the next episode airs." onConfirm={onConfirm} />
  );
}

/** What our AI does about one of the couch's own, as its check left it (own-looks.ts), or that the couch says it alone. */
const ownLine = (m: Ours["own"][number]) => {
  if (!m.ai) return "Say who did it on each episode's page";
  if (m.ai.check === "rare") return "Recaps rarely mention this. Keep it, and say so yourself when you see it";
  if (m.ai.check === "episode") return "This is about the episode, not a person, so nobody would score it";
  return "Our AI looks for it each episode";
};

function OwnMoment({ seasonId, couchId, m, canChange, canLook, done }: { seasonId: string; couchId: string; m: Ours["own"][number]; canChange: boolean; canLook: boolean; done: Done }) {
  const [removing, setRemoving] = useState(false);
  const better = m.ai?.better;
  return (
    <div data-own-moment={m.id} data-own-ai={m.ai?.check ?? "couch"} className="flex min-h-[60px] items-start gap-3 border-b border-border py-2">
      <span className="mt-1 grid size-9 flex-none place-items-center rounded-[3px] bg-secondary">
        {m.ai ? <Search className="size-[18px]" aria-hidden /> : <Users className="size-[18px]" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-row">{m.label}</b>
        <small data-own-line className="block text-detail leading-snug text-muted-foreground">
          {ownLine(m)}
        </small>
        <small className="block text-detail text-muted-foreground">
          {pts(m.points)} {m.counted === "eachTime" ? "every time it happens" : "once an episode"}
        </small>
        {canChange && better && (
          <Btn
            data-own-better
            className="mt-2 h-auto min-h-11 whitespace-normal px-3 py-2 text-left leading-snug"
            action={async () => done((await ourRules.better(seasonId, couchId, m.id)).batch, `Now it's “${better}”`)}
          >
            Make it &ldquo;{better}&rdquo;
          </Btn>
        )}
        {canChange && !m.ai && canLook && (
          <Btn data-own-look className="mt-2 h-11 px-3" action={async () => done((await ourRules.look(seasonId, couchId, m.id)).batch, "Our AI looks for it from the next episode")}>
            Let our AI look for it
          </Btn>
        )}
      </span>
      {canChange && (
        <button type="button" data-own-remove aria-label={`Take out ${m.label}`} onClick={() => setRemoving(true)} className="grid size-11 flex-none place-items-center rounded-[3px] text-muted-foreground">
          <X className="size-5" aria-hidden />
        </button>
      )}
      {removing && (
        <PreviewGuard
          title={`Take out ${m.label}?`}
          subtitle="Nobody looks for it any more, and it stops counting in every game."
          load={() => ourRules.remove(seasonId, couchId, m.id, true)}
          cta="Take it out"
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            const r = await ourRules.remove(seasonId, couchId, m.id);
            await done(r.batch, `${m.label} taken out`);
          }}
        />
      )}
    </div>
  );
}

function CountsSheet({ seasonId, couchId, ours, onClose, done }: { seasonId: string; couchId: string; ours: Ours; onClose: () => void; done: Done }) {
  const [off, setOff] = useState(() => new Set(ours.moments.filter((m) => !m.counts).map((m) => m.id)));
  const [confirming, setConfirming] = useState(false);
  const groups = useMemo(() => {
    const out: { group: string; items: Ours["moments"] }[] = [];
    for (const m of ours.moments) {
      const g = out.find((x) => x.group === m.group) ?? (out.push({ group: m.group, items: [] }), out[out.length - 1]);
      g.items.push(m);
    }
    return out;
  }, [ours.moments]);
  const changed = ours.moments.some((m) => off.has(m.id) === m.counts);
  if (confirming)
    return (
      <PreviewGuard
        title="Change what counts?"
        subtitle="For the whole season: every episode is scored again."
        load={() => ourRules.counts(seasonId, couchId, [...off], true)}
        cta="Save what counts"
        onClose={onClose}
        onConfirm={async () => {
          const r = await ourRules.counts(seasonId, couchId, [...off]);
          await done(r.batch, "Saved what counts");
        }}
      />
    );
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="What counts" subtitle="Tap one to turn it off for this couch">
      <div data-counts-sheet>
        {groups.map((g) => (
          <div key={g.group} className="mb-2">
            <p className="type-label border-b border-border pb-1.5 pt-2 text-muted-foreground">{g.group}</p>
            {g.items.map((m) => {
              const counts = !off.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="switch"
                  aria-checked={counts}
                  data-moment={m.id}
                  onClick={() =>
                    setOff((s) => {
                      const n = new Set(s);
                      if (n.has(m.id)) n.delete(m.id);
                      else n.add(m.id);
                      return n;
                    })
                  }
                  className="flex min-h-12 w-full items-center gap-3 border-b border-border text-left"
                >
                  <span className={`min-w-0 flex-1 text-row ${counts ? "" : "text-muted-foreground line-through"}`}>{m.label}</span>
                  <span className={`grid size-7 flex-none place-items-center rounded-[3px] ${counts ? "bg-good text-background" : "bg-secondary text-muted-foreground"}`}>
                    {counts ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" aria-hidden />}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        <Btn data-counts-done tone="must" wide className="mt-3" onClick={() => (changed ? setConfirming(true) : onClose())}>
          {changed ? "Save" : "Done"}
        </Btn>
      </div>
    </Sheet>
  );
}

function AddMomentSheet({ seasonId, couchId, looks, onClose, done }: { seasonId: string; couchId: string; looks: boolean; onClose: () => void; done: Done }) {
  const [label, setLabel] = useState("");
  const [counted, setCounted] = useState<"yesNo" | "eachTime">("yesNo");
  const [points, setPoints] = useState(1);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Add a moment" subtitle="Something anyone watching could see happen">
      <div data-add-sheet>
        <label className="flex flex-col gap-1.5">
          <span className="type-label text-muted-foreground">What happens?</span>
          <input
            data-moment-label
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Cries at Tribal Council"
            className="h-12 rounded-[3px] bg-background px-3 text-base outline-1 -outline-offset-1 outline-input"
          />
        </label>
        <p className="type-label mb-1.5 mt-4 text-muted-foreground">It scores</p>
        <div className="grid grid-cols-2 gap-2">
          {COUNTED.map(([k, l]) => (
            <button
              key={k}
              type="button"
              data-counted={k}
              aria-pressed={counted === k}
              onClick={() => setCounted(k)}
              className={`nd-press min-h-12 rounded-[3px] px-3 text-body-small font-semibold ${counted === k ? "bg-foreground/[0.12] outline-[1.5px] -outline-offset-[1.5px] outline-foreground" : "bg-background text-muted-foreground"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="mt-4">
          <Stepper title="Points" line="Suggested: each game's points can differ" value={pts(points)} onStep={(d) => setPoints((p) => Math.max(-5, Math.min(5, p + d)) || (d > 0 ? 1 : -1))} />
        </div>
        <p className="mt-3 flex items-start gap-2 text-detail leading-snug text-muted-foreground">
          {looks ? <Search className="mt-0.5 size-4 flex-none" aria-hidden /> : <Users className="mt-0.5 size-4 flex-none" aria-hidden />}
          <span>
            {looks
              ? "From the next episode on, our AI reads the recaps and says who did it. If it's wrong, or can't tell, you say so on the episode's page."
              : "Say who did it on each episode's page once you've seen it."}{" "}
            Things you can see happen, not judgement calls like &ldquo;funniest moment&rdquo;.
          </span>
        </p>
        <Btn
          data-add-it
          tone="must"
          wide
          className="mt-3"
          disabled={!label.trim() || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await ourRules.add(seasonId, couchId, { label: label.trim(), counted, points });
              onClose();
              await done(r.batch, r.looks ? "Added · our AI looks for it from the next episode" : "Added · say who did it on the episode's page");
            } catch (e) {
              toast.quiet((e as Error).message);
              setBusy(false);
            }
          }}
        >
          Add it
        </Btn>
      </div>
    </Sheet>
  );
}

function GamePoints({ g, seasonId, couchId, canChange, done }: { g: GameRules; seasonId: string; couchId: string; canChange: boolean; done: Done }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [confirming, setConfirming] = useState(false);
  const items = (g.points ?? []).flatMap((grp) => grp.items.filter((i) => i.points !== undefined));
  const changed = Object.fromEntries(Object.entries(draft).filter(([id, v]) => items.find((i) => i.id === id)?.points !== v));
  const n = Object.keys(changed).length;
  return (
    <section data-points={g.gameName} className="mt-7 px-4">
      <div className="mb-3 flex items-center gap-3">
        <i className="h-8 w-1.5 flex-none rounded-[2px]" style={{ background: gameColour(g.gameName) }} aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="type-caption text-[24px] leading-none">{g.gameName}</h2>
          <small className="text-detail text-muted-foreground">{g.points ? `${g.name}'s points` : g.name}</small>
        </div>
      </div>
      {g.points ? (
        <>
          {g.points.map((grp) => (
            <div key={grp.id} className="mb-4">
              <span className="type-label block border-b border-border pb-1.5 text-muted-foreground">{grp.label}</span>
              {grp.items
                .filter((i) => i.points !== undefined)
                .map((i) => {
                  const v = draft[i.id] ?? i.points!;
                  return editing ? (
                    <div key={i.id} data-points-item={i.id} className="border-b border-border py-1.5">
                      <Stepper
                        title={i.label}
                        line={i.ai ? "Our AI looks for it" : i.league ? "Said on the episode's page" : changed[i.id] !== undefined ? `Was ${pts(i.points!)}` : undefined}
                        value={pts(v)}
                        onStep={(d) => setDraft((x) => ({ ...x, [i.id]: Math.max(-50, Math.min(50, v + d)) }))}
                      />
                    </div>
                  ) : (
                    <div key={i.id} data-points-item={i.id} className="flex min-h-[48px] items-center justify-between gap-3 border-b border-border py-1.5">
                      <span className="text-row font-semibold">
                        {i.label}
                        {i.league && <small className="ml-2 rounded-[2px] bg-secondary px-1.5 py-px text-badge font-bold text-muted-foreground">{i.ai ? "Our AI looks for it" : "Said on the episode's page"}</small>}
                      </span>
                      <b className={`type-num flex-none text-num ${i.points! < 0 ? "text-muted-foreground" : ""}`}>{pts(i.points!)}</b>
                    </div>
                  );
                })}
            </div>
          ))}
          {canChange && !editing && (
            <Btn data-change-points={g.leagueId} wide onClick={() => setEditing(true)}>
              Change the points
            </Btn>
          )}
          {editing && (
            <div data-points-bar className="nd-fixed-x fixed bottom-0 z-30 border-t border-border bg-background/96 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 backdrop-blur-md">
              <b className="block text-row">{n ? `${n} ${n === 1 ? "moment" : "moments"} changed` : "Tap − or + to change a moment's points"}</b>
              <small className="block text-detail text-muted-foreground">For the whole season: every episode is scored again.</small>
              <div className="mt-2 flex gap-2">
                <Btn
                  className="h-12 w-[34%]"
                  onClick={() => {
                    setDraft({});
                    setEditing(false);
                  }}
                >
                  Cancel
                </Btn>
                <Btn data-points-save tone="must" className="h-12 flex-1" disabled={!n} onClick={() => setConfirming(true)}>
                  Save points
                </Btn>
              </div>
            </div>
          )}
          {editing && <div className="h-36" aria-hidden />}
          {confirming && (
            <PreviewGuard
              title="Change the points?"
              subtitle={`${g.name || g.gameName}: every episode is scored again with the new points.`}
              load={() => ourRules.points(seasonId, couchId, g.leagueId, changed, true)}
              cta="Save points"
              onClose={() => setConfirming(false)}
              onConfirm={async () => {
                const r = await ourRules.points(seasonId, couchId, g.leagueId, changed);
                setDraft({});
                setEditing(false);
                await done(r.batch, "Points saved · the season is scored again");
              }}
            />
          )}
        </>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {g.lines.map((l) => (
            <li key={l} className="rounded-[3px] bg-card p-3 text-row leading-snug">
              {l}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- What scores on the couch's copy (stage two) ----------

const words = (id: string) => id.replace(/([A-Z])/g, " $1").toLowerCase();
type Choice = { kind: "accept" | "adjust" | "decline"; points: number };

/**
 * Research's answer for the commissioner: each moment it would change or add, with the ladder's value, and three buttons a
 * row (Accept, the default; Adjust, a stepper; Decline, left as it is). Save scores the games again (previewed first), one
 * batch with Undo. Before an answer: Ask our bot, or Paste it. A moment new to this season past where you are isn't here:
 * it shows up as you get there.
 */
function OurScoresSheet({ seasonId, couchId, state, onClose, onPaste, done }: { seasonId: string; couchId: string; state: OurScores; onClose: () => void; onPaste: () => void; done: Done }) {
  useWakeLock(!!state.asking);
  const a = state.answer;
  const after = useAfterResults();
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<{ answer: string; by: Record<string, Choice> }>({ answer: "", by: {} });
  const [confirming, setConfirming] = useState(false);
  const by = a && choices.answer === a.id ? choices.by : {};
  const rows = a ? (a.rows ?? []).filter((r) => r.changed) : [];
  const added = a?.added ?? [];
  const choiceOf = (id: string, value: number): Choice => by[id] ?? { kind: "accept", points: value };
  const set = (id: string, c: Choice) => a && setChoices({ answer: a.id, by: { ...by, [id]: c } });
  const accept: Record<string, number> = {};
  const declined: string[] = [];
  for (const r of rows) {
    const c = choiceOf(r.id, r.after);
    if (c.kind === "decline") declined.push(r.id);
    else accept[r.id] = c.points;
  }
  for (const m of added) {
    const c = choiceOf(m.id, m.points);
    if (c.kind === "decline") declined.push(m.id);
    else accept[m.id] = c.points;
  }
  const saving = Object.keys(accept).length;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    if (!a) return;
    const r = await ourScores.settle(seasonId, couchId, a.id, accept, declined);
    await done("batch" in r ? r.batch : null, saving ? `Saved: ${saving} ${saving === 1 ? "moment" : "moments"} scored your way` : "Put away");
    onClose();
  };
  if (confirming && a)
    return (
      <PreviewGuard
        title="Score it this way?"
        subtitle={`${saving} ${saving === 1 ? "moment" : "moments"} for the whole season: every episode is scored again.`}
        load={() => ourScores.settle(seasonId, couchId, a.id, accept, declined, true)}
        cta="Save"
        onClose={() => setConfirming(false)}
        onConfirm={save}
      />
    );
  /** A row's three buttons. */
  const three = (id: string, value: number, drop = false) => {
    const c = choiceOf(id, value);
    const btn = (kind: Choice["kind"], label: string) => (
      <button
        key={kind}
        type="button"
        data-choice={kind}
        aria-pressed={c.kind === kind}
        onClick={() => set(id, { kind, points: kind === "adjust" ? c.points : value })}
        className={`h-9 flex-1 rounded-[3px] text-detail font-bold ${c.kind === kind ? (kind === "decline" ? "bg-secondary text-foreground outline-1 -outline-offset-1 outline-foreground" : "bg-chyron text-chyron-foreground") : "bg-secondary text-muted-foreground"}`}
      >
        {label}
      </button>
    );
    return (
      <div className="mt-2">
        <div className="flex gap-1.5">{drop ? [btn("accept", "Drop it"), btn("decline", "Keep it")] : [btn("accept", "Accept"), btn("adjust", "Adjust"), btn("decline", "Decline")]}</div>
        {c.kind === "adjust" && (
          <div className="mt-2">
            <Stepper title="Points" line={`The ladder says ${pts(value)}`} value={pts(c.points)} onStep={(d) => set(id, { kind: "adjust", points: Math.max(-20, Math.min(20, c.points + d * 0.5)) })} />
          </div>
        )}
      </div>
    );
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="What scores" subtitle={a ? `An answer ${a.source === "bot" ? "from our bot" : "pasted"} · say yes or no to each` : "Every moment on one ladder, and what the show has that's missing"}>
      <div data-our-scores-sheet>
        {a ? (
          <div data-our-scores-answer={a.id}>
            <b className="block text-body">{a.title}</b>
            {a.problems.map((m) => (
              <small key={m} className="block text-detail text-destructive">
                {m}
              </small>
            ))}
            {added.map((m) => (
              <div key={m.id} data-our-added={m.id} data-choice-made={choiceOf(m.id, m.points).kind} className="border-t border-border py-2.5 first:border-t-0">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <b className="block text-body-small leading-snug">{m.label}</b>
                    <small className="block text-[12px] leading-snug text-muted-foreground">
                      New, one of your own · {words(m.rung)}
                      {m.rarity ? ` · ${words(m.rarity)}` : ""}
                      {m.pointsShared !== m.points ? ` · ${pts(m.pointsShared)} in a shared league` : ""}
                    </small>
                  </span>
                  <b className="type-num flex-none text-num-row">{pts(m.points)}</b>
                </div>
                {three(m.id, m.points)}
              </div>
            ))}
            {rows.map((r) => (
              <div key={r.id} data-our-row={r.id} data-choice-made={choiceOf(r.id, r.after).kind} className="border-t border-border py-2.5 first:border-t-0">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <b className="block text-body-small leading-snug">{r.label}</b>
                    <small className="block text-[12px] leading-snug text-muted-foreground">
                      {r.drop ? "Not about one person: drop it, so nobody is asked about it" : r.rung ? words(r.rung) : ""}
                      {!r.drop && r.rarity ? ` · ${words(r.rarity)}` : ""}
                      {!r.drop && r.afterShared !== r.after ? ` · ${pts(r.afterShared)} in a shared league` : ""}
                      {r.outcome !== undefined && r.includes ? ` · ${r.outcome} in all with ${r.includes.map((id) => (a.rows ?? []).find((x) => x.id === id)?.label ?? id).join(", ")}` : ""}
                    </small>
                  </span>
                  <span className="flex-none text-detail text-muted-foreground">{pts(r.before)}</span>
                  <span className="flex-none text-detail text-muted-foreground">→</span>
                  <b className={`flex-none ${r.drop ? "text-[12px] font-bold uppercase tracking-[0.04em]" : "type-num text-[18px]"}`}>{r.drop ? "drop" : pts(r.after)}</b>
                </div>
                {three(r.id, r.after, r.drop)}
              </div>
            ))}
            {(a.skipped ?? []).map((x) => (
              <small key={x.label} className="mt-1 block text-detail text-muted-foreground">
                Left out: {x.label} ({x.why})
              </small>
            ))}
            <div className="mt-3 flex gap-2">
              <Btn data-our-scores-put-away className="w-[34%]" disabled={busy} onClick={() => void run(async () => { await ourScores.putAway(seasonId, couchId, a.id); await after(); toast("Put away"); onClose(); })}>
                Put away
              </Btn>
              <Btn data-our-scores-save tone="must" className="flex-1" disabled={busy || !a.blocks || (!saving && !declined.length)} onClick={() => (saving ? setConfirming(true) : void run(save))}>
                {saving ? `Save ${saving}` : "Decline all"}
              </Btn>
            </div>
          </div>
        ) : state.asking ? (
          <div data-our-scores-asking className="flex items-center gap-3 rounded-[4px] bg-background p-3" aria-live="polite">
            <span className="size-[26px] flex-none animate-spin rounded-full border-[3px] border-border border-t-foreground motion-reduce:animate-none" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-row">{state.asking}</b>
              <small className="block text-detail text-muted-foreground">You can close this: it carries on, and its answer shows here.</small>
            </span>
          </div>
        ) : (
          <>
            <Btn data-our-scores-ask tone="must" wide disabled={busy} onClick={() => void run(async () => { const r = await ourScores.ask(seasonId, couchId); await after(); toast(r.waits ? `${r.text} · ${r.waits}` : r.text); })}>
              Ask our bot
            </Btn>
            <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">ChatGPT reads how the show is played and scores every moment on our ladder. Nothing changes until you say yes.</small>
            <Btn data-our-scores-paste wide className="mt-3" onClick={onPaste}>
              Paste it
            </Btn>
            <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">Ask an AI yourself, paste its answer, and say yes or no to each.</small>
          </>
        )}
        <small data-our-scores-held-line className="mt-4 block text-detail leading-snug text-muted-foreground">
          {state.mark
            ? `Research reads the whole season. Anything the show introduces after Episode ${state.mark}, where you are, shows up here as you get there.`
            : "Research reads the whole season, and you've no Where I am mark on it, so nothing is held back."}
        </small>
      </div>
    </Sheet>
  );
}
