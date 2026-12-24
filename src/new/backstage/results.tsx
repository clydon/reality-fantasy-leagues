"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CircleQuestionMark, ClipboardPaste, DoorOpen, ListChecks, Sparkles, type LucideIcon } from "lucide-react";
import { airTime, airedAt, timeOf } from "../clock";
import { backstage, useAfterResults, useBackstage, useWays, type Backstage, type BackstageEpisode, type Chosen, type PasteResult, type PreviewLine, type ResultRow, type Shown, type Ways } from "../data";
import type { ShowData } from "../screens/show-space";
import { DidntLoad, Said } from "../couch/people-table";
import { Choice, Choices } from "../manage/choice";
import { FactRow, RowBox, Rows, Under, ValueRow } from "../settings/rows";
import { Face } from "../show/parts";
import { GuardSheet } from "../ui/guards";
import { Btn, Chip, EmptyState } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { useWakeLock } from "../ui/keep-awake";
import { called } from "@/lib/game/cast-name.js";
import { AskAiSheet, BetaChip, checkFull, checkQuick, priceOf } from "./ask-ai";
import { CameFrom, Corrections, CouchFlags, QuestionCard, WhoFills } from "./community";
import { seasonTail } from "@/lib/game/season-name.js";

// Backstage › Results (the mock's backstage.js bsResults with refine.js's 5B and bot.js's ways, docs/PLAN-new-design.md
// step 5), for whoever runs a game here. Two passes over one episode, both through Ask an AI (copy and paste, free):
// Tonight: who went home (the quick check: Survival Pool and Outlast settle, the episode's early results) and Full scores
// (every moment: Weekly Lineup's points, final). What its sources agree on applies to every game here on its own and
// shows you nothing (option 5B), so you can still watch it fresh: Show me and Undo are there. What they disagree on waits
// for you to tick, then a preview of what changes (tier 2) before it applies. Results from everyone (step 6b): every
// answer is shared with every couch on the season, so the full scores say who filled them in and how far the sources
// agree; who can fill them in is the couch's (community.tsx), and so are the corrections the shared check made and any
// house ruling. How results get in (step 6c, bot.js): copy and paste, One tap (our bot asks ChatGPT; unlocked once for the
// whole couch) and Autopilot (coming soon), every price "Free during beta"; a quick check that couldn't be sure is kept on
// the server and waits here (its names behind Show me), whoever sent it, the bot's own scheduled check included.

type Ask = { kind: "quick" | "full"; episode: number } | null;
type Guard = { title: string; cta: string; items: Chosen[]; quick: boolean; episode: number; replace?: string | null; wait?: { id: string; right: boolean } };

export function ResultsPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const couchId = show.couch?.id ?? null;
  const asked = Number(useSearchParams().get("ep")) || null;
  const [episode, setEpisode] = useState<number | null>(asked);
  const bs = useBackstage(seasonId, couchId, episode);
  const [looking, setLooking] = useState<number | null>(null);
  const n = bs.data?.episode?.number ?? null;
  const shown = useBackstage(seasonId, couchId, n, { show: true, enabled: looking != null && looking === n });
  const [ask, setAsk] = useState<Ask>(null);
  const [byHand, setByHand] = useState<{ episode: number; replace: string | null; wait: string | null } | null>(null);
  const [guard, setGuard] = useState<Guard | null>(null);
  // What's behind a row, one open at a time.
  const [opened, setOpened] = useState<string | null>(null);
  const fold = (id: string) => ({ open: opened === id, onToggle: () => setOpened(opened === id ? null : id) });
  const refresh = useAfterResults();
  const ways = useWays(seasonId, couchId);
  const seasonName = show.header ? `${show.header.show.name}${seasonTail(show.header)}` : "this season";
  // A One tap that finishes after its sheet was closed: when it leaves the running list, the results it sent are read.
  const runningIds = (ways.data?.running ?? []).map((r) => r.id).join();
  const wasRunning = useRef(runningIds);
  useEffect(() => {
    const before = wasRunning.current.split(",").filter(Boolean);
    wasRunning.current = runningIds;
    if (before.some((id) => !runningIds.split(",").includes(id))) void refresh();
  }, [runningIds, refresh]);

  if (bs.error && [403, 404].includes((bs.error as { status?: number }).status ?? 0)) return <EmptyState icon={CircleQuestionMark} title="Not yours to fill in" line={(bs.error as Error).message} />;
  if (bs.error && !bs.data) return <DidntLoad again={() => bs.refetch()} />;
  if (!bs.data || !couchId) return <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />;
  const data = bs.data;
  const ep = data.episode;
  const look = ep && looking === ep.number ? (shown.data?.shown ?? null) : null;
  const games = data.games.length;
  const allGames = `${games} ${games === 1 ? "game" : "games"}`;

  const undo = async (batch: string, what: string) => {
    try {
      await backstage.undo(seasonId, couchId, batch);
      setLooking(null);
      await refresh();
      toast(`Undone: ${what}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  // What an answer did, pasted or fetched by One tap: the same toasts, and nothing of it shown.
  const said = async (r: PasteResult) => {
    setAsk(null);
    await refresh();
    if (r.kind === "quick") {
      if (r.applied) {
        const batch = r.applied.batch;
        toast(`Applied to ${r.applied.games} ${r.applied.games === 1 ? "game" : "games"} · nothing shown to you`, { undo: () => void undo(batch, "who went home") });
      } else if (r.waiting?.doubt === "not-found") toast.quiet(r.waiting.line);
      else toast.quiet("It couldn't be sure · it waits for you here");
    } else {
      const batch = r.batch;
      const line = r.applied ? `${r.applied} ${r.applied === 1 ? "result" : "results"} applied to ${r.games} ${r.games === 1 ? "game" : "games"}` : "Nothing applied on its own";
      // What another answer disagrees with is our bot's to settle, not yours (docs/PLAN-results-settle.md).
      toast(`${line}${r.waiting ? ` · ${r.waiting} being settled` : ""}`, batch ? { undo: () => void undo(batch, "the full results") } : {});
    }
  };
  const onUse = async (answer: string, opts: { confirmed: boolean }) => {
    if (!ask) return;
    await said(await backstage.paste(seasonId, couchId, { episode: ask.episode, kind: ask.kind, answer, ...opts }));
  };
  // A One tap still going for a pass of this episode (the sheet can be closed while it asks).
  const asking = (kind: "quick" | "full") => (ep ? (ways.data?.running.find((r) => r.episode === ep.number && r.kind === kind) ?? null) : null);

  const words = standing(data, ep, ways.data?.autopilot.quick ?? false);
  return (
    <div data-results-page className="pb-14">
      <Said line={words.line} data={ep ? undefined : "none-aired"}>
        {words.said}
      </Said>
      <div className="flex flex-col gap-3.5 px-4">
        {data.open.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={show.words.episode}>
            {data.open.map((o) => (
              <Chip key={o.number} on={o.number === ep?.number} onClick={() => setEpisode(o.number)} className="h-10">
                {show.words.episode} {o.number}
              </Chip>
            ))}
          </div>
        )}
        {ep && (
          <Rows data="results">
            <WhoWentHome
              ep={ep}
              look={look}
              looking={looking === ep.number}
              asking={!!asking("quick")}
              onAsk={() => setAsk({ kind: "quick", episode: ep.number })}
              onShow={() => setLooking(ep.number)}
              onUndo={(batch) => undo(batch, "who went home")}
              onByHand={(replace, wait) => setByHand({ episode: ep.number, replace, wait })}
              onApplyWaiting={(items, wait) => setGuard({ title: `Apply who went home in Episode ${ep.number}?`, cta: `Apply to ${allGames}`, items, quick: true, episode: ep.number, wait: { id: wait, right: true } })}
            />
            <EverybodysPoints
              ep={ep}
              points={data.games.some((g) => g.gameName !== "Survival Pool" && g.gameName !== "Outlast")}
              look={look}
              looking={looking === ep.number}
              asking={!!asking("full")}
              onAsk={() => setAsk({ kind: "full", episode: ep.number })}
              onShow={() => setLooking(ep.number)}
              onUndo={(batch) => undo(batch, "the full results")}
            />
          </Rows>
        )}
        <Corrections seasonId={seasonId} couchId={couchId} corrections={data.corrections} />
        <Rows data="how">
          {ways.data && <HowTheyGetIn seasonId={seasonId} couchId={couchId} ways={ways.data} seasonName={seasonName} {...fold("ways")} />}
          <WhoFills seasonId={seasonId} couchId={couchId} data={data} {...fold("who")} />
          <CameFrom data={data} {...fold("from")} />
        </Rows>
        <CouchFlags flags={data.flags} />
        <p className="type-small px-3.5 text-muted-foreground">
          {/* In all of them already: the page's first line says so. */}
          {ep?.stage === "final" ? "" : `Counts in ${listed(data.games.map((g) => g.name))}.`}
          {ep?.later.length ? ` ${listed(ep.later)} ${ep.later.length === 1 ? "gets" : "get"} Episode ${ep.number} on catching up.` : ""}
          {data.resultsBy === "admin" ? " This season’s are checked by an admin too." : ""}
        </p>
      </div>

      {ask && (
        <AskAiSheet
          open
          onOpenChange={(o) => !o && setAsk(null)}
          title={ask.kind === "quick" ? `Who went home in Episode ${ask.episode}?` : `Fill in Episode ${ask.episode}`}
          what={
            ask.kind === "quick"
              ? `An AI searches tonight's recaps for who left ${show.header?.show.name ?? "the show"} in Episode ${ask.episode}, then answers in a format we can read.`
              : `An AI searches the web for everything that happened in Episode ${ask.episode}, then answers in a format we can read: every game here scores.`
          }
          spoiler="Its answer says who went home. If you haven't watched, copy it without reading: when its sources agree it applies on its own, and we show you nothing."
          seasonId={seasonId}
          couchId={couchId}
          episode={ask.episode}
          kind={ask.kind}
          check={ask.kind === "quick" ? checkQuick : checkFull}
          onUse={onUse}
          onTapped={said}
          seasonName={seasonName}
        />
      )}
      {byHand && (
        <ByHandSheet
          seasonId={seasonId}
          couchId={couchId}
          episode={byHand.episode}
          onClose={() => setByHand(null)}
          onNext={(items) => {
            const wait = byHand.wait ? { id: byHand.wait, right: false } : undefined;
            setGuard({ title: `Apply who went home in Episode ${byHand.episode}?`, cta: `Apply to ${allGames}`, items, quick: true, episode: byHand.episode, replace: byHand.replace, wait });
            setByHand(null);
          }}
        />
      )}
      {guard && (
        <ApplyGuard
          seasonId={seasonId}
          couchId={couchId}
          guard={guard}
          next={data.next}
          onClose={() => setGuard(null)}
          onDone={async (batch) => {
            setLooking(null);
            await refresh();
            toast(`Applied to ${allGames}`, { undo: () => void undo(batch, guard.quick ? "who went home" : "those results") });
          }}
        />
      )}
    </div>
  );
}

/** What's true of the episode, said first: in, half in, or what it needs. */
function standing(data: Backstage, ep: BackstageEpisode | null, bot: boolean): { said: string; line: string } {
  if (!ep) return { said: "Nothing’s aired yet", line: data.next?.airAt ? `Episode ${data.next.number} airs ${airTime(Date.parse(data.next.airAt))}. How it went goes in here.` : "Once an episode airs, how it went goes in here." };
  const n = data.games.length;
  if (ep.stage === "final") return { said: `Episode ${ep.number}’s results are in`, line: `In ${n === 1 ? "your game" : n === 2 ? "both your games" : `all ${n} of your games`}. Nothing for you to do.` };
  if (ep.stage === "early") return { said: "Who went home is in", line: "Everybody’s points come next." };
  if (ep.wait) return { said: `Episode ${ep.number} needs a look`, line: "What came back wasn’t certain." };
  return { said: `Episode ${ep.number}’s results aren’t in yet`, line: bot ? "Our bot is on it, and it goes in on its own." : "Ask an AI, or put it in yourself if you’ve watched." };
}

const listed = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** In is a tick, the one thing a tick says; anything else is what the row's about. */
function Mark({ done, icon: Icon }: { done: boolean; icon: LucideIcon }) {
  return done ? (
    <span data-in className="grid size-8 place-items-center rounded-[5px] bg-good/20 text-good">
      <Check className="size-[18px]" strokeWidth={2.8} />
    </span>
  ) : (
    <span className="grid size-8 place-items-center rounded-[5px] bg-secondary">
      <Icon className="size-[18px]" />
    </span>
  );
}

/** "Riley put it in, Wed 9:14 PM", or with nobody's name on it "Came in by itself, Wed 9:14 PM": whose answer it was, and when. */
const cameIn = (b: { who: { name: string } | null; at: string }, it = "it") => `${b.who ? `${b.who.name} put ${it} in` : `Came in by ${it === "it" ? "itself" : "themselves"}`}, ${airedAt(Date.parse(b.at))}`;

/** Who went home, as a row: in (a tick, Show me, Undo while it can be), not yet (what to do about it, under it), or what came back unsure. */
function WhoWentHome({
  ep,
  look,
  looking,
  asking,
  onAsk,
  onShow,
  onUndo,
  onByHand,
  onApplyWaiting,
}: {
  ep: BackstageEpisode;
  look: Shown | null;
  looking: boolean;
  /** One tap is asking about it right now. */
  asking: boolean;
  onAsk: () => void;
  onShow: () => void;
  onUndo: (batch: string) => void;
  onByHand: (replace: string | null, wait: string | null) => void;
  onApplyWaiting: (items: Chosen[], wait: string) => void;
}) {
  const q = ep.quick && !ep.quick.undone ? ep.quick : null;
  const waiting = ep.stage === "none" ? ep.wait : null;
  if (waiting) {
    const names = looking ? (look?.wait ?? null) : null;
    const how = waiting.via === "tap" ? "asked" : "pasted";
    const from =
      waiting.via === "autopilot"
        ? "Our bot’s own check"
        : `${waiting.mine ? `You ${how}` : waiting.by ? `${waiting.by} ${how}` : how[0].toUpperCase() + how.slice(1)} ${timeOf(Date.parse(waiting.at))}`;
    return (
      <RowBox data-quick="waiting" data-wait={waiting.via}>
        <FactRow mark={<Mark done={false} icon={CircleQuestionMark} />} title="Who went home" value="Not sure" line={`${waiting.line.replace(/\.$/, "")}. ${from}, ${waiting.sources === 1 ? "one source" : `${waiting.sources} sources`}`} />
        <Under>
          {names && (
            <div data-wait-names className="mb-3">
              {names.length ? <Outs outs={names.map((o) => ({ ...o, method: o.matched ? o.method : "Not somebody in this cast" }))} /> : <p className="text-row font-semibold">It says nobody went home</p>}
            </div>
          )}
          {names ? (
            <div className="flex gap-2">
              <Btn
                data-wait-right
                tone="must"
                className="flex-1"
                disabled={names.length > 0 && !names.some((o) => o.matched)}
                onClick={() => onApplyWaiting(names.length ? names.filter((o) => o.matched).map((o) => ({ castawayName: o.name, method: o.method })) : [{ nobody: true }], waiting.id)}
              >
                It&rsquo;s right
              </Btn>
              <Btn data-wait-wrong className="flex-1" onClick={() => onByHand(null, waiting.id)}>
                Not right
              </Btn>
            </div>
          ) : (
            <div className="flex gap-2">
              <Btn data-show-me tone="must" className="flex-1" onClick={onShow}>
                Show me
              </Btn>
              <Btn className="flex-1" onClick={onAsk} disabled={asking}>
                {asking ? "Asking…" : "Ask again"}
              </Btn>
            </div>
          )}
        </Under>
      </RowBox>
    );
  }

  if (ep.stage === "none") {
    return (
      <RowBox data-quick="ask">
        <FactRow mark={<Mark done={false} icon={DoorOpen} />} title="Who went home" value={asking ? "Asking…" : "Not yet"} />
        <Under>
          {asking && <Asking />}
          <Btn data-ask="quick" tone="must" wide onClick={onAsk}>
            <Sparkles className="size-5" aria-hidden />
            {asking ? "See it asking" : "Ask an AI"}
          </Btn>
          <Btn data-by-hand wide className="mt-2" onClick={() => onByHand(null, null)}>
            I watched it: tap who went home
          </Btn>
        </Under>
      </RowBox>
    );
  }

  // In: who went home is in every game that can take it (on its own, entered, or as part of the full results).
  const outs = look?.out ?? null;
  const undoable = q?.undoable ? q : null;
  const alone = !looking && !undoable;
  return (
    <RowBox data-quick={q?.own ? "own" : "in"}>
      <FactRow
        mark={<Mark done icon={Check} />}
        title="Who went home"
        line={q ? cameIn(q) : "In every game here"}
        end={
          alone ? (
            <Btn small data-show-me className="flex-none" onClick={onShow}>
              Show me
            </Btn>
          ) : undefined
        }
      />
      {!alone && (
        <Under>
          {outs && <div className="mb-3">{outs.length ? <Outs outs={outs} /> : <p className="text-row font-semibold">Nobody went home</p>}</div>}
          <div className="flex gap-2">
            {!looking && (
              <Btn small data-show-me className="flex-1" onClick={onShow}>
                Show me
              </Btn>
            )}
            {looking && ep.stage === "early" && undoable && (
              <Btn small className="flex-1" onClick={() => onByHand(undoable.batch, null)}>
                Not right
              </Btn>
            )}
            {undoable && (
              <Btn small data-undo={undoable.batch} className="flex-1" onClick={() => onUndo(undoable.batch)}>
                Undo
              </Btn>
            )}
          </div>
          {undoable?.undoUntil && <UndoTill at={undoable.undoUntil} />}
        </Under>
      )}
    </RowBox>
  );
}

const UndoTill = ({ at }: { at: string }) => <p className="type-small mt-2 text-muted-foreground">Undo till {airTime(Date.parse(at))}, when the next one airs</p>;

/** Who it was: their face, their name, how. Only ever behind Show me. */
function Outs({ outs }: { outs: { name: string; photo: string | null; method: string | null }[] }) {
  return (
    <ul data-outs className="flex flex-col gap-2">
      {outs.map((o) => (
        <li key={o.name} className="flex items-center gap-3">
          <Face src={o.photo} name={o.name} className="size-14 flex-none rounded-[3px]" />
          <span className="min-w-0">
            <b className="type-row block">{o.name}</b>
            {o.method && <small className="type-small block text-muted-foreground">{o.method}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Everything else that happened, for the points: the same row. */
function EverybodysPoints({
  ep,
  points,
  look,
  looking,
  asking,
  onAsk,
  onShow,
  onUndo,
}: {
  ep: BackstageEpisode;
  /** Whether a game here counts points at all. */
  points: boolean;
  look: Shown | null;
  looking: boolean;
  asking: boolean;
  onAsk: () => void;
  onShow: () => void;
  onUndo: (batch: string) => void;
}) {
  const f = ep.full && !ep.full.undone ? ep.full : null;
  const title = points ? "Everybody’s points" : "What else happened";
  const rows = looking && look ? (ep.stage === "final" ? look.applied : look.applied.filter((r) => r.kind !== "elimination")) : null;
  const settling = ep.settling > 0 && <QuestionCard episode={ep.number} count={ep.settling} tiebreakAt={ep.tiebreakAt} />;

  if (ep.stage !== "final" && !f) {
    // Results waiting on their sources aren't the couch's to tick in any more: our bot settles them (docs/PLAN-results-settle.md).
    const checking = ep.waiting > 0;
    return (
      <RowBox data-full={ep.stage}>
        <FactRow mark={<Mark done={false} icon={ListChecks} />} title={title} value={asking ? "Asking…" : checking ? "Being checked" : "Not yet"} line={checking && !settling ? "Nothing for you to do" : undefined} />
        {settling}
        {!checking && (
          <Under>
            <div data-full-ask>
              {asking && <Asking />}
              <Btn data-ask="full" tone={ep.stage === "early" ? "must" : "optional"} wide onClick={onAsk}>
                <Sparkles className="size-5" aria-hidden />
                {asking ? "See it asking" : "Ask an AI"}
              </Btn>
            </div>
          </Under>
        )}
      </RowBox>
    );
  }
  const undoable = f?.undoable ? f : null;
  const alone = !looking && !undoable;
  return (
    <RowBox data-full={ep.stage}>
      <FactRow
        mark={<Mark done={ep.stage === "final"} icon={ListChecks} />}
        title={title}
        value={ep.stage === "final" ? null : "Some"}
        line={f ? `${f.count > 0 ? `${f.count} ${f.count === 1 ? "thing" : "things"} that happened. ` : ""}${cameIn(f, "them")}` : "In every game here"}
        end={
          alone ? (
            <Btn small data-show-me className="flex-none" onClick={onShow}>
              Show me
            </Btn>
          ) : undefined
        }
      />
      {settling}
      {!alone && (
        <Under>
          {rows && <AppliedList rows={rows} />}
          {(!looking || undoable) && (
            <div className="flex gap-2">
              {!looking && (
                <Btn small data-show-me className="flex-1" onClick={onShow}>
                  Show me
                </Btn>
              )}
              {undoable && (
                <Btn small data-undo={undoable.batch} className="flex-1" onClick={() => onUndo(undoable.batch)}>
                  Undo
                </Btn>
              )}
            </div>
          )}
          {undoable?.undoUntil && <UndoTill at={undoable.undoUntil} />}
        </Under>
      )}
    </RowBox>
  );
}

/** One tap is asking ChatGPT right now (the sheet was closed while it runs): a line on the card. */
function Asking() {
  useWakeLock(true);
  return (
    <p data-asking className="mb-3 flex items-center gap-2.5 text-detail font-semibold">
      <span className="size-4 flex-none animate-spin rounded-full border-2 border-border border-t-foreground motion-reduce:animate-none" aria-hidden />
      ChatGPT is looking it up, usually under 2 minutes
    </p>
  );
}

/**
 * How results get in (step 6c, the mock's bot.js), shut to its answer: copy and paste (free, always), One tap (unlocked once for the whole
 * couch) and Autopilot (coming soon; "on" while an admin runs the bot's schedule for this season), each with what it will cost after the beta.
 * Unlocking One tap is a sheet that says what it is, nothing charged.
 */
function HowTheyGetIn({ seasonId, couchId, ways, seasonName, open, onToggle }: { seasonId: string; couchId: string; ways: Ways; seasonName: string; open: boolean; onToggle: () => void }) {
  const [unlocking, setUnlocking] = useState(false);
  const refresh = useAfterResults();
  const auto = ways.autopilot.quick || ways.autopilot.full;
  const current = auto ? "autopilot" : ways.tap.unlocked ? "tap" : "paste";
  const unlock = async () => {
    await backstage.unlock(seasonId, couchId);
    setUnlocking(false);
    await refresh();
    toast(`One tap unlocked for ${seasonName} · free during beta`);
  };
  const tapWhy = !ways.tap.unlocked && !ways.canUnlock ? "Whoever runs the games here can unlock it" : null;
  return (
    <RowBox data-how-in={open ? "open" : "shut"}>
      <ValueRow data="how-in" icon={ClipboardPaste} title="How results get in" value={{ paste: "Copy and paste", tap: "One tap", autopilot: "Autopilot" }[current]} unfolds={open} onClick={onToggle} />
      {open && (
        <Under>
          <Choices data-ways={current} label="How results get in">
            <Choice
              data="way-paste"
              dataset={{ "data-way": "paste" }}
              title="Copy and paste"
              tag="Free"
              line="Our question into ChatGPT, its answer back here. About 2 minutes."
              chosen={current === "paste"}
              onPick={() => ways.tap.unlocked && toast.quiet("One tap stays unlocked this season. Copy and paste always works too")}
            />
            <Choice
              data="way-tap"
              dataset={{ "data-way": "tap" }}
              title="One tap"
              tag={`${priceOf(ways.prices.tap)} a season`}
              line={ways.tap.unlocked ? `Unlocked for this season${ways.tap.by ? ` by ${ways.tap.by}` : ""}.` : `Our bot asks and sends it in, for the whole couch.${ways.bot.available ? "" : " It isn’t answering right now."}`}
              chosen={current === "tap"}
              why={tapWhy}
              onPick={() => !ways.tap.unlocked && setUnlocking(true)}
            />
            <Choice
              data="way-autopilot"
              dataset={{ "data-way": "autopilot" }}
              title="Autopilot"
              tag={`${priceOf(ways.tap.unlocked ? ways.prices.autopilotAfterTap : ways.prices.autopilot)} a season`}
              line={auto ? `On for this season: ${[ways.autopilot.quick && "who went home within minutes", ways.autopilot.full && "every point within the hour"].filter(Boolean).join(", ")}.` : "Who went home within minutes, every point within the hour. Nobody taps anything."}
              chosen={current === "autopilot"}
              why={auto ? null : "Coming soon"}
            />
          </Choices>
          <p data-beta className="type-small mt-2.5 text-muted-foreground">Free during beta: nothing is charged now. Who went home always is.</p>
        </Under>
      )}
      <Sheet open={unlocking} onOpenChange={setUnlocking} title="Unlock One tap?" subtitle={`${seasonName}, for everyone on the couch`}>
        <div data-unlock-sheet className="flex items-center gap-3.5 rounded-[4px] bg-background p-3.5">
          <b className="type-num text-[44px] leading-none">{priceOf(ways.prices.tap)}</b>
          <span className="text-row font-semibold">
            for the whole season
            <small className="mt-1 block text-detail font-normal leading-snug text-muted-foreground">Every episode in one tap, for anyone here. Copy and paste still works too.</small>
          </span>
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-2 text-detail text-muted-foreground">
          <BetaChip />
          Nothing is charged during beta.
        </p>
        <Btn data-unlock tone="must" wide className="mt-3" action={unlock}>
          Unlock for {seasonName}
        </Btn>
      </Sheet>
    </RowBox>
  );
}

/** What happened, by person: a face, a name, and everything of theirs on one line. */
function AppliedList({ rows }: { rows: ResultRow[] }) {
  if (!rows.length) return null;
  const by = new Map<string, { photo: string | null; labels: Map<string, number> }>();
  for (const r of rows) {
    const at = by.get(r.name) ?? { photo: r.photo, labels: new Map<string, number>() };
    at.labels.set(r.label, (at.labels.get(r.label) ?? 0) + 1);
    by.set(r.name, at);
  }
  return (
    <ul data-applied={rows.length} className="mb-3 flex flex-col">
      {[...by].map(([name, { photo, labels }]) => (
        <li key={name} data-applied-to={name} className="flex min-h-[52px] items-center gap-3 border-t border-border py-1.5 first:border-t-0">
          <Face src={photo} name={name} className="size-9 flex-none rounded-[3px]" />
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">{name}</b>
            <small className="type-small block text-pretty text-muted-foreground">{[...labels].map(([l, n]) => (n > 1 ? `${l} ×${n}` : l)).join(", ")}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Entering who went home yourself: tap them, say how, then the preview. */
function ByHandSheet({ seasonId, couchId, episode, onClose, onNext }: { seasonId: string; couchId: string; episode: number; onClose: () => void; onNext: (items: Chosen[]) => void }) {
  const cast = useBackstage(seasonId, couchId, episode, { show: true });
  const shown = cast.data?.shown;
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  // Nobody went home (step 6c): the episode is marked like any other, with no one out. Tapping someone clears it.
  const [nobody, setNobody] = useState(false);
  const methods = (shown?.methods ?? []).filter((m) => m !== "Other");
  const first = methods[0] ?? "Other";
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={`Who went home in Episode ${episode}?`} subtitle="Tap who left, then how">
      {!shown ? (
        <div aria-busy className="h-48 animate-pulse rounded-[3px] bg-background" />
      ) : (
        <div data-by-hand-sheet>
          <div className="grid grid-cols-4 gap-2">
            {shown.cast.map((c) => {
              const on = picked.has(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={on}
                  data-out={c.name}
                  onClick={() => {
                    setNobody(false);
                    setPicked((p) => {
                      const next = new Map(p);
                      if (next.has(c.name)) next.delete(c.name);
                      else next.set(c.name, first);
                      return next;
                    });
                  }}
                  className={`nd-press flex flex-col items-center gap-1 rounded-[3px] p-1 text-center text-[12px] font-semibold ${on ? "chosen" : ""}`}
                >
                  <Face src={c.photo} name={c.name} className="aspect-square w-full rounded-[3px]" />
                  <span className="line-clamp-2 leading-tight">{called(c.name)}</span>
                </button>
              );
            })}
          </div>
          {[...picked].map(([name, method]) => (
            <div key={name} className="mt-3">
              <b className="block text-body-small">How {called(name)} left</b>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {methods.map((m) => (
                  <Chip key={m} className="h-10" on={m === method} onClick={() => setPicked((p) => new Map(p).set(name, m))}>
                    {m}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            data-nobody
            aria-pressed={nobody}
            onClick={() => {
              setNobody((v) => !v);
              setPicked(new Map());
            }}
            className={`nd-press mt-3 flex min-h-14 w-full flex-col justify-center rounded-[3px] px-3 text-left ${nobody ? "chosen" : "bg-background"}`}
          >
            <b className="text-row font-semibold">Nobody went home</b>
            <small className="text-detail text-muted-foreground">Everybody stays in</small>
          </button>
          <Btn
            tone="must"
            wide
            className="mt-4"
            disabled={!picked.size && !nobody}
            onClick={() => onNext(nobody ? [{ nobody: true }] : [...picked].map(([castawayName, method]) => ({ castawayName, method })))}
          >
            {picked.size || nobody ? "See what changes" : "Tap who went home"}
          </Btn>
        </div>
      )}
    </Sheet>
  );
}

/** Tier 2: the server's dry run of what these results do to every game here, then apply (one batch, with Undo). */
function ApplyGuard({
  seasonId,
  couchId,
  guard,
  next,
  onClose,
  onDone,
}: {
  seasonId: string;
  couchId: string;
  guard: Guard;
  next: Backstage["next"];
  onClose: () => void;
  onDone: (batch: string) => Promise<void>;
}) {
  const [lines, setLines] = useState<PreviewLine[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    backstage
      .preview(seasonId, couchId, { episode: guard.episode, items: guard.items, quick: guard.quick })
      .then((r) => live && setLines(r.lines))
      .catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
  }, [seasonId, couchId, guard]);
  return (
    <GuardSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={guard.title}
      subtitle={failed ?? "Here's what changes for the couch"}
      lines={failed ? [] : lines}
      cta={guard.cta}
      undoNote={next?.airAt ? `You can undo this from Recent changes until Episode ${next.number} airs.` : "You can undo this from Recent changes."}
      onConfirm={async () => {
        // Not right: what applied first comes off, then yours goes in.
        if (guard.replace) await backstage.undo(seasonId, couchId, guard.replace);
        const r = await backstage.apply(seasonId, couchId, { episode: guard.episode, items: guard.items, quick: guard.quick, wait: guard.wait });
        await onDone(r.batch);
      }}
    />
  );
}
