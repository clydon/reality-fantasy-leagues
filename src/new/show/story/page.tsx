"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Check, ChevronRight, RefreshCw, X } from "lucide-react";
import { answersApi, useAfterStory, useStory, storyApi, type StoryPage, type StoryPageItem, type StoryPerson } from "../../data";
import { runClosed, runSaved } from "../moves-run-store";
import { dayOf, hourOf } from "../../clock";
import { dayOnly } from "@/lib/game/day-only";
import { Avatar } from "../../ui/bars";
import { BusyBits, useAction } from "../../ui/busy";
import { useWakeLock } from "../../ui/keep-awake";
import { MustPlate } from "../../ui/must-plate";
import { PushedPage, usePushedPage } from "../../ui/page";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { ShowArt } from "../../ui/show-bar";
import { toast } from "../../ui/toast";
import { BookTag } from "./book-tag";
import { GetAnswers } from "./get-answers";
import { doneGetting, isGetting, STORY_OWNS, STORY_PAGE } from "./open";
import { answerLine, listOf, namesOf, waitingLine } from "./words";

// "Will we see it?" (docs/PLAN-story-games.md; drawn in src/new/dev/scripted-lab/, the shape: docs/design-round/scripted-games-shape.md). One page an episode, pushed over whatever you're on:
//   before you watch   a card a question, then the five of them listed, yours to change till you do
//   once you've seen it   who said what, and one button: Get the answers. They land where they are. All of them in, and that's the page. Something still open has two ways at the top for
//                      everything that is (Ask ChatGPT again, Ask the couch), and a tap on one asks about that one alone, open or wrong
// Nothing here says what ChatGPT can or can't find. What it asks and how it's settled is the server's (lib/server/story.ts).

const isPerson = (p: StoryPerson | undefined): p is StoryPerson => !!p;
const Who = ({ p, size, dim }: { p: StoryPerson; size: number; dim?: boolean }) => (
  <span title={p.name} className={`relative flex-none ${dim ? "opacity-35 grayscale" : ""}`}>
    <Avatar id={p.userId ?? p.playerId} name={p.name} size={size} />
    <span className="sr-only">{p.name}</span>
  </span>
);
/** Whoever it's about, or either of two, side by side; nobody in particular, the show's own. */
const Picture = ({ item, art, className = "", zoom = 1 }: { item: Pick<StoryPageItem, "photo" | "other" | "id">; art: string | null; className?: string; zoom?: number }) =>
  item.photo ? (
    <span className={`flex gap-px overflow-hidden bg-secondary ${className}`}>
      {[item.photo, item.other].map(
        (src, i) =>
          src && (
            // eslint-disable-next-line @next/next/no-img-element -- the cast's own photo
            <img key={i} src={src} alt="" className="h-full min-w-0 flex-1 object-cover object-[50%_18%]" style={zoom === 1 ? undefined : { transform: `scale(${zoom})`, transformOrigin: "50% 20%" }} />
          )
      )}
    </span>
  ) : (
    <ShowArt seasonId={`story-${item.id}`} artUrl={art} name="" bare className={className} position="42% 30%" />
  );

// ---------- the page, from anywhere ----------

export function StoryHost() {
  const page = usePushedPage(STORY_PAGE, STORY_OWNS);
  const params = useSearchParams();
  const at = page.open ? { season: params.get("season"), game: params.get("game"), ep: Number(params.get("ep")) || null } : null;
  // What it was on stays drawn while it slides away.
  const [last, setLast] = useState(at);
  if (at && (at.season !== last?.season || at.game !== last?.game || at.ep !== last?.ep)) setLast(at);
  const close = () => {
    page.close();
    runClosed("questions");
  };
  if (!last?.season || !last.game) return null;
  return <StoryScreen key={`${last.game}:${last.ep ?? ""}`} seasonId={last.season} leagueId={last.game} episode={last.ep} open={page.open} onClose={close} />;
}

function StoryScreen({ seasonId, leagueId, episode, open, onClose }: { seasonId: string; leagueId: string; episode: number | null; open: boolean; onClose: () => void }) {
  const read = useStory(seasonId, leagueId, episode, open);
  const d = read.data ?? null;
  const title = !d ? "" : d.moment === "after" ? "Did we see it?" : "Will we see it?";
  return (
    <PushedPage
      open={open}
      onClose={onClose}
      title={title}
      head={
        <header className="stp-top" data-story-top={d?.moment ?? "loading"}>
          <ShowArt seasonId={`story-${leagueId}`} artUrl={d?.still ?? d?.art ?? null} name={d?.show ?? ""} bare className="stp-art" position="46% 28%" />
          {d ? (
            <>
              {d.book && <BookTag className="mb-2.5" />}
              <p className="type-kicker text-detail">{kicker(d)}</p>
              <h1 tabIndex={-1} className="type-title mt-1.5 outline-none">{title}</h1>
            </>
          ) : (
            <h1 tabIndex={-1} className="sr-only outline-none">Loading</h1>
          )}
        </header>
      }
    >
      {d ? d.moment === "after" ? <After d={d} seasonId={seasonId} /> : <Before d={d} seasonId={seasonId} onClose={onClose} /> : read.error ? <Failed e={read.error} again={() => read.refetch()} /> : <Bars />}
    </PushedPage>
  );
}
/** The same inside a game's own page (league-page.tsx): the five you're up to, answered where they are, or how an episode's went. */
export function StoryInline({ seasonId, leagueId, episode = null }: { seasonId: string; leagueId: string; episode?: number | null }) {
  const read = useStory(seasonId, leagueId, episode);
  const d = read.data;
  return (
    <div className="stp-inline" data-story-inline={d?.moment ?? "loading"}>
      {d ? d.moment === "after" ? <After d={d} seasonId={seasonId} /> : <Before d={d} seasonId={seasonId} inline /> : read.error ? <Failed e={read.error} again={() => read.refetch()} /> : <Bars />}
    </div>
  );
}
const kicker = (d: StoryPage) => {
  const at = d.airAt ? Date.parse(d.airAt) : null;
  const when = d.moment === "after" ? d.title : at === null ? null : at <= Date.now() ? "Out now" : dayOnly(at) ? dayOf(at) : `${dayOf(at)} ${hourOf(at)}`;
  return `Episode ${d.episode}${when ? ` · ${when}` : ""}`;
};
const Failed = ({ e, again }: { e: Error; again: () => unknown }) => (
  <div className="px-4 pt-6">
    <p className="type-body text-muted-foreground">{e.message || "This didn’t load."}</p>
    <Btn className="mt-4" action={again}>
      Try again
    </Btn>
  </div>
);
/** The page's own shape while it comes. */
const Bars = () => (
  <div aria-busy className="flex flex-col gap-1.5 px-4 pt-3">
    {[56, 94, 94, 94, 94].map((h, i) => (
      <span key={i} className="block rounded-[4px] bg-card motion-safe:animate-pulse" style={{ height: h }} />
    ))}
  </div>
);

// ---------- one question, full screen: before you watch, and when the couch is asked ----------

const Steps = ({ at, n }: { at: number; n: number }) => (
  <span className="flex gap-1" role="img" aria-label={`${at + 1} of ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={`h-1 flex-1 rounded-full ${i <= at ? "bg-foreground" : "bg-foreground/25"}`} />
    ))}
  </span>
);
function Card({ item, art, at, n, title, ep, onClose, children }: { item: StoryPageItem; art: string | null; at: number; n: number; title: string; ep: number; onClose: () => void; children: ReactNode }) {
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => top.current?.focus({ preventScroll: true }), [item.id]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-story-card={item.id} className="nd-fixed-x fixed inset-y-0 z-[72] isolate flex flex-col overflow-hidden bg-background">
      <div key={item.id} className="stp-behind" aria-hidden>
        <Picture item={item} art={art} className="absolute inset-x-0 top-0 h-[68%] w-full" zoom={1.06} />
      </div>
      <div className="px-4 pt-3">
        {n > 1 && <Steps at={at} n={n} />}
        <div ref={top} tabIndex={-1} className="mt-1 flex items-center justify-between outline-none">
          <span className="text-row font-bold">
            {title} <span className="font-normal text-white/75">Ep {ep}</span>
          </span>
          <button type="button" data-story-close onClick={onClose} aria-label="Close" className="nd-press -mr-2.5 grid size-11 place-items-center">
            <X className="size-6" aria-hidden />
          </button>
        </div>
      </div>
      <div key={`${item.id}-w`} className="stp-in mt-auto px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
const Ask = ({ children }: { children: ReactNode }) => <h2 className="text-headline-card font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{children}</h2>;
const Say = ({ children, on, small, held, ...b }: { children: ReactNode; on?: boolean; small?: boolean; /** The waited write this tap started. */ held?: ReturnType<typeof useAction>; onClick: () => void; "data-say": string }) => (
  <button type="button" {...b} aria-pressed={on} aria-busy={held?.state === "busy" || undefined} className={`nd-press relative grid w-full place-items-center overflow-hidden rounded-[4px] text-center font-extrabold leading-tight backdrop-blur-sm ${on ? "chosen" : "bg-white/[.13]"} ${small ? "h-[58px] text-num" : "h-[92px] text-headline-card"}`}>
    {held && <BusyBits state={held.state} id={held.id} />}
    <span className="relative">{children}</span>
  </button>
);

// ---------- before you watch ----------

type Said = Record<string, "yes" | "no">;
function Before({ d, seasonId, onClose = () => {}, inline = false }: { d: StoryPage; seasonId: string; onClose?: () => void; /** In a game's own page: listed from the start, with that page's own button over it. */ inline?: boolean }) {
  const [mine, setMine] = useState<Said>(() => Object.fromEntries(d.items.flatMap((t) => (t.mine ? [[t.id, t.mine]] : []))));
  const firstOpen = (m: Said) => d.items.findIndex((t) => !m[t.id]);
  /** The card it's on; null: the list. */
  const [step, setStep] = useState<number | null>(() => (inline || firstOpen(mine) < 0 ? null : firstOpen(mine)));
  const after = useAfterStory();
  // One send at a time, always of everything said so far: two quick taps never land the wrong way round.
  const latest = useRef(mine);
  const sending = useRef(false);
  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (let sent: Said | null = null; sent !== latest.current; ) {
        sent = latest.current;
        await answersApi.answer(seasonId, d.leagueId, d.episode, { see: sent });
      }
      after(seasonId, d.leagueId);
    } catch (e) {
      toast((e as Error).message || "That didn’t save. Try again");
    } finally {
      sending.current = false;
    }
  };
  const say = (id: string, v: "yes" | "no", on = false) => {
    const next = { ...latest.current, [id]: v };
    latest.current = next;
    setMine(next);
    void send();
    if (!on) return;
    // On to the next one that's open, a beat after the tap shows; the last of them, the list.
    const rest = d.items.findIndex((t, i) => i > (step ?? 0) && !next[t.id]);
    const to = rest >= 0 ? rest : firstOpen(next);
    setTimeout(() => setStep(to < 0 ? null : to), 170);
    if (to < 0) runSaved();
  };
  const swap = useAction();
  const swapIt = (id: string) => {
    void swap.run(() => storyApi.swap(seasonId, d.leagueId, d.episode, id).then((page) => after(seasonId, d.leagueId, page)));
  };
  const done = d.people.filter((p) => !p.you && d.done.includes(p.playerId));
  if (d.moment === "behind")
    return (
      <p className="type-body px-4 pt-6 text-muted-foreground">
        These open once you’ve seen Episode {d.episode - 1}.
      </p>
    );
  if (!d.items.length)
    return d.writing ? (
      <div className="px-4 pt-3" data-story-writing>
        <Going words={`Writing Episode ${d.episode}’s five`} />
      </div>
    ) : (
      <p className="type-body px-4 pt-6 text-muted-foreground">Episode {d.episode}’s aren’t in yet.</p>
    );
  // On the couch and not in the game: whose are in, and what everybody said once it's been.
  if (!d.you)
    return (
      <div className="px-4 pt-4">
        {done.length > 0 && <InAlready done={done} />}
        <p className="type-body mt-3 text-muted-foreground">What everybody said shows once you’ve seen Episode {d.episode}.</p>
      </div>
    );
  const all = d.items.every((t) => mine[t.id]);
  const card = step === null ? null : d.items[step];
  return (
    <>
      <ul className="flex flex-col gap-1.5 px-4 pt-3" data-story-list>
        {d.items.map((t) => (
          <li key={t.id} className="flex min-h-[78px] items-center gap-3 overflow-hidden rounded-[4px] bg-card pr-3">
            <Picture item={t} art={d.art} className="w-[62px] flex-none self-stretch" />
            <span className="min-w-0 flex-1 py-2">
              <b className="text-row block font-semibold leading-snug [text-wrap:pretty]">{t.question}</b>
            </span>
            <span className="flex flex-none gap-1.5" role="group" aria-label={t.question}>
              {(["yes", "no"] as const).map((v) => (
                <button key={v} type="button" data-say={v} aria-pressed={mine[t.id] === v} onClick={() => say(t.id, v)} className={`nd-press grid h-11 w-[52px] place-items-center rounded-[3px] text-row font-bold ${mine[t.id] === v ? "chosen" : `bg-secondary ${mine[t.id] ? "text-muted-foreground" : ""}`}`}>
                  {v === "yes" ? "Yes" : "No"}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-8 pt-4">
        {inline ? (
          <p className="text-center text-body-small text-muted-foreground">Yours to change till you watch Episode {d.episode}</p>
        ) : all ? (
          <>
            <Btn tone="ink" wide className="h-[52px]" data-story-done onClick={onClose}>
              Done
            </Btn>
            <p className="mt-2.5 text-center text-body-small text-muted-foreground">Yours to change till you watch Episode {d.episode}</p>
          </>
        ) : (
          <MustPlate title={Object.keys(mine).length ? "Answer the rest" : "Answer them"} onClick={() => setStep(firstOpen(mine))} />
        )}
        {done.length > 0 && <InAlready done={done} className="mt-4 justify-center" />}
      </div>
      {card && (
        <Card item={card} art={d.art} at={step!} n={d.items.length} title="Will we see it?" ep={d.episode} onClose={() => (Object.keys(mine).length ? setStep(null) : onClose())}>
          {d.book && <BookTag />}
          {card.from && <Since {...card.from} />}
          <div className={d.book ? "mt-3" : ""}>
            <Ask>{card.question}</Ask>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Say data-say="yes" on={mine[card.id] === "yes"} onClick={() => say(card.id, "yes", true)}>
              Yes
            </Say>
            <Say data-say="no" on={mine[card.id] === "no"} onClick={() => say(card.id, "no", true)}>
              No
            </Say>
          </div>
          <div className="mt-2 flex h-11 items-center justify-between text-row font-semibold">
            {done.length ? <InAlready done={done} /> : <span />}
            {/* Nobody in the game's answered any: one that's no good is swapped for another. */}
            {!done.length && !Object.keys(mine).length && (
              <button
                type="button"
                data-story-swap
                aria-busy={swap.state === "busy" || undefined}
                onClick={() => swapIt(card.id)}
                className="nd-press relative -mr-2 flex h-11 items-center gap-2 overflow-hidden rounded-[3px] px-2 text-white/80"
              >
                <BusyBits state={swap.state} id={swap.id} />
                <RefreshCw className="size-4" aria-hidden />
                Ask another
              </button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
/** What it's asked because of, as our own write-up of an episode you've seen has it: a reminder for whoever's forgotten. Over the question, small, and always with its episode: "Anna won the duel" by
 *  itself, over "Does Anna win the duel?", reads as the answer. Left out where it'd take more than two lines. */
const Since = ({ episode, words }: { episode: number; words: string }) =>
  words.length > 92 ? null : (
    <p data-story-since className="mb-2.5 text-row leading-snug text-white/80 [text-wrap:pretty]">
      <b className="font-bold text-foreground">Ep {episode}</b> {words}
    </p>
  );
/** "Rose and Mo’s are in": who's answered theirs, never what. */
const InAlready = ({ done, className = "" }: { done: StoryPerson[]; className?: string }) => (
  <span className={`flex items-center gap-2 text-body-small font-semibold text-white/80 ${className}`}>
    <span className="flex gap-1">
      {done.slice(0, 3).map((p) => (
        <Who key={p.playerId} p={p} size={24} />
      ))}
    </span>
    {namesOf(done.map((p) => p.name))}
    {/s$/.test(namesOf(done.map((p) => p.name))) ? "’" : "’s"} are in
  </span>
);

// ---------- once you've seen it ----------

/** Something we're waiting on, at the button's size: a light crossing under its words. */
export const Going = ({ words }: { words: string }) => {
  useWakeLock(true);
  return (
    <span role="status" className="relative flex h-[62px] items-center gap-3 overflow-hidden rounded-[3px] bg-card px-4 text-body font-bold">
      <i className="size-2.5 rounded-full bg-foreground motion-safe:animate-pulse" aria-hidden />
      {words}
      <i aria-hidden className="stp-light" />
    </span>
  );
};
/** Who said this side. It came out this way: lifted, and they're ticked. */
function Side({ v, who, out }: { v: "yes" | "no"; who: StoryPerson[]; out: "yes" | "no" | null }) {
  const [won, lost] = [out === v, out !== null && out !== v];
  const most = who.length > 5 ? 4 : 5;
  return (
    <span data-side={v} data-won={won || undefined} className={`flex h-[34px] min-w-0 items-center gap-2 overflow-hidden rounded-[3px] px-2.5 ${won ? "chosen" : "bg-white/[.05]"} ${lost ? "text-muted-foreground" : ""}`}>
      <b className={`text-row ${won ? "font-extrabold" : "font-semibold"}`}>{v === "yes" ? "Yes" : "No"}</b>
      <span className="flex gap-1.5">
        {who.slice(0, most).map((p) => (
          <span key={p.playerId} className="relative">
            <Who p={p} size={23} dim={lost} />
            {won && (
              <span className="absolute -bottom-1 -right-1 grid size-[13px] place-items-center rounded-full bg-good text-background">
                <Check className="size-[9px]" strokeWidth={4.5} aria-hidden />
              </span>
            )}
          </span>
        ))}
        {who.length > most && <span className="type-num self-center text-num-row text-muted-foreground">+{who.length - most}</span>}
      </span>
    </span>
  );
}

function After({ d, seasonId }: { d: StoryPage; seasonId: string }) {
  const by = useMemo(() => new Map(d.people.map((p) => [p.playerId, p])), [d.people]);
  const who = (ids: string[]) => ids.map((x) => by.get(x)).filter(isPerson);
  const after = useAfterStory();
  /** The one tapped into. */
  const [one, setOne] = useState<string | null>(null);
  /** Opened to get them (the reveal's end, Tonight's row): asked for at once. */
  const [first] = useState(() => isGetting(d.leagueId, d.episode) && d.you && !d.got && !d.getting && d.items.some((t) => !t.answer && !t.none));
  /** ChatGPT's sheet: everything open, or one alone. */
  const [get, setGet] = useState<{ one: string | null } | null>(() => (first && !d.bot ? { one: null } : null));
  /** The couch being asked: these, a card each. */
  const [asking, setAsking] = useState<string[] | null>(null);
  const open = d.items.filter((t) => !t.answer && !t.none);
  const others = Object.keys(d.accounts).length > 1;
  const toSay = open.filter((t) => !t.asked?.you);
  const tapped = d.items.find((t) => t.id === one) ?? null;
  const score = (p: StoryPerson) => d.items.filter((t) => (t.answer === "yes" ? t.yes : t.answer === "no" ? t.no : []).includes(p.playerId)).length;
  const of = d.items.filter((t) => t.answer).length;
  const people = d.people.map((p) => ({ p, n: score(p) })).sort((a, b) => Number(b.p.you) - Number(a.p.you) || b.n - a.n);

  const gpt = useAction();
  // Our bot's to ask where it can be; else yours, by its link.
  const askGpt = (id: string | null) => (d.bot ? void gpt.run(() => storyApi.get(seasonId, d.leagueId, d.episode, id ? { one: id } : {}).then(() => after(seasonId, d.leagueId))) : setGet({ one: id }));
  const waiting = open.length > 0 && !toSay.length;
  useEffect(() => {
    doneGetting();
    if (!first || !d.bot) return;
    const go = setTimeout(() => askGpt(null), 0);
    return () => clearTimeout(go);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as it opens
  }, []);
  return (
    <>
      <div className="px-4 pt-3" data-story-state={d.getting ? "getting" : !d.got ? "none" : open.length ? "open" : "done"}>
        {d.getting ? (
          <Going words="Getting the answers" />
        ) : !d.got && open.length ? (
          d.you && <MustPlate title="Get the answers" data-story-get held={gpt} onClick={() => askGpt(null)} />
        ) : (
          <div className={`flex gap-1.5 ${people.length > 4 ? "-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" : ""}`} data-story-scores>
            {people.map(({ p, n }) => (
              <span key={p.playerId} className={`flex h-[62px] items-center gap-2 rounded-[4px] bg-card px-2.5 ${people.length > 4 ? "w-[108px] flex-none" : "flex-1"}`}>
                <Who p={p} size={32} />
                <span className="leading-none">
                  <b className="type-num text-num-lead">{n}</b>
                  <span className="type-small text-muted-foreground"> of {of}</span>
                </span>
              </span>
            ))}
          </div>
        )}
        {/* The two ways, only once something's still open; all of them in, only how to say one's wrong. */}
        {d.got && !d.getting && d.you && (
          <div className="mt-1.5 flex min-h-12 items-stretch gap-1.5">
            {open.length ? (
              <>
                <button type="button" data-story-again aria-busy={gpt.state === "busy" || undefined} onClick={() => askGpt(null)} className="nd-press relative min-h-12 flex-1 overflow-hidden rounded-[3px] bg-white/[.1] px-2 text-row font-bold">
                  <BusyBits state={gpt.state} id={gpt.id} />
                  Ask ChatGPT again
                </button>
                {waiting ? (
                  <span className="flex flex-1 items-center justify-center px-2 text-center text-body-small font-semibold text-muted-foreground">{waitingLine(d)}</span>
                ) : (
                  <button type="button" data-story-couch onClick={() => setAsking(toSay.map((t) => t.id))} className="nd-press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[3px] bg-white/[.1] px-2 text-row font-bold">
                    {others ? "Ask the couch" : "Settle it yourself"}
                    {d.saw.length > 0 && (
                      <span className="flex gap-1">
                        {d.saw.slice(0, 2).map((id) => (
                          <Avatar key={id} id={id} name={d.accounts[id] ?? ""} size={20} />
                        ))}
                      </span>
                    )}
                  </button>
                )}
              </>
            ) : (
              <span className="grid w-full place-items-center text-body-small text-muted-foreground">Tap one that’s wrong</span>
            )}
          </div>
        )}
      </div>
      <ul className="mt-2 flex flex-col gap-1.5 px-4 pb-10" data-story-rows>
        {d.items.map((t) => {
          // Why, or where it's got to; that ChatGPT said it is the sheet's to say, not each row's.
          const line = (d.got || t.asked) && !(t.answer && t.by === "gpt" && !t.why) ? answerLine(t, d) : null;
          return (
            <li key={t.id}>
              <button type="button" data-story-one={t.id} data-answer={t.answer ?? (t.none ? "none" : "open")} onClick={() => setOne(t.id)} className="nd-press flex min-h-[94px] w-full overflow-hidden rounded-[4px] bg-card text-left">
                <Picture item={t} art={d.art} className="w-16 flex-none self-stretch" />
                <span className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-2">
                  <span className="flex items-start gap-1">
                    <b className="min-w-0 flex-1 text-body font-semibold leading-tight [text-wrap:pretty]">{t.past}</b>
                    <ChevronRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
                  </span>
                  {line && <span className={`type-small mt-0.5 block leading-snug ${t.answer ? "text-muted-foreground" : "font-semibold"}`}>{line}</span>}
                  <span className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <Side v="yes" who={who(t.yes)} out={t.answer} />
                    <Side v="no" who={who(t.no)} out={t.answer} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!tapped && !asking && !get} onOpenChange={(o) => !o && setOne(null)} title={tapped?.past ?? ""}>
        {tapped && (
          <div className="pb-2" data-story-tapped={tapped.id}>
            {answerLine(tapped, d) && <p className={`-mt-1 mb-3 text-body ${tapped.answer ? "text-muted-foreground" : "font-semibold"}`}>{answerLine(tapped, d)}</p>}
            <Picture item={tapped} art={d.art} className="mb-3 h-[168px] w-full rounded-[4px]" />
            <div className="grid grid-cols-2 gap-1.5">
              <Side v="yes" who={who(tapped.yes)} out={tapped.answer} />
              <Side v="no" who={who(tapped.no)} out={tapped.answer} />
            </div>
            <div className={`mt-4 flex flex-col gap-2 ${d.you ? "" : "hidden"}`}>
              {tapped.asking ? (
                <Going words="Asking ChatGPT" />
              ) : (
                <Btn wide className="h-[52px]" data-story-ask-one onClick={() => askGpt(tapped.id)}>
                  {tapped.answer ? "Ask ChatGPT again" : "Ask ChatGPT just this one"}
                </Btn>
              )}
              <Btn
                wide
                className="h-[52px]"
                data-story-couch-one
                onClick={() => {
                  setAsking([tapped.id]);
                }}
              >
                {tapped.asked?.you && !tapped.answer ? "Change what you said" : others ? "Ask the couch" : tapped.answer ? "I saw it differently" : "Settle it yourself"}
              </Btn>
            </div>
          </div>
        )}
      </Sheet>
      {get && <GetAnswers d={d} seasonId={seasonId} one={get.one ? (d.items.find((t) => t.id === get.one) ?? null) : null} onClose={() => (setGet(null), setOne(null))} />}
      {asking && (
        <CouchCards
          d={d}
          seasonId={seasonId}
          ids={asking}
          onClose={() => {
            setAsking(null);
            setOne(null);
          }}
        />
      )}
    </>
  );
}

// ---------- ask the couch ----------

/** What you saw, one at a time: yes, no, not sure. It's settled there and then where that settles it; else whoever's next is asked. */
function CouchCards({ d, seasonId, ids, onClose }: { d: StoryPage; seasonId: string; ids: string[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  /** What came of the one on screen, once you've said. */
  const [told, setTold] = useState<StoryPageItem | null>(null);
  /** The one tapped, while it's sent. */
  const [picked, setPicked] = useState<string | null>(null);
  const sent = useAction();
  const after = useAfterStory();
  const now = d.items.find((t) => t.id === ids[at]) ?? null;
  const item = told ?? now;
  if (!item) return null;
  const say = (v: "yes" | "no" | "unsure") => {
    setPicked(v);
    void sent
      .run(async () => {
        const page = await storyApi.say(seasonId, d.leagueId, d.episode, { [item.id]: v });
        after(seasonId, d.leagueId, page);
        setTold(page.items.find((t) => t.id === item.id) ?? null);
      })
      .then(() => setPicked(null));
  };
  const next = () => {
    if (at + 1 >= ids.length) return onClose();
    setTold(null);
    setAt(at + 1);
  };
  const saw = d.saw.map((id) => d.accounts[id]).filter(Boolean);
  return (
    <Card item={item} art={d.art} at={at} n={ids.length} title={Object.keys(d.accounts).length > 1 ? "Ask the couch" : "What did you see?"} ep={d.episode} onClose={onClose}>
      {told ? (
        <Outcome d={d} t={told} last={at + 1 >= ids.length} onNext={next} />
      ) : (
        <>
          <Ask>{item.past}</Ask>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Say data-say="yes" on={picked === "yes"} held={picked === "yes" ? sent : undefined} onClick={() => say("yes")}>
              Yes
            </Say>
            <Say data-say="no" on={picked === "no"} held={picked === "no" ? sent : undefined} onClick={() => say("no")}>
              No
            </Say>
            <span className="col-span-2">
              <Say small data-say="unsure" on={picked === "unsure"} held={picked === "unsure" ? sent : undefined} onClick={() => say("unsure")}>
                Not sure
              </Say>
            </span>
          </div>
          <div className="mt-3 flex min-h-8 items-center gap-2.5 text-body-small font-semibold text-white/80">
            {saw.length ? (
              <>
                <span className="flex gap-1">
                  {d.saw.slice(0, 3).map((id) => (
                    <Avatar key={id} id={id} name={d.accounts[id] ?? ""} size={28} />
                  ))}
                </span>
                Then {namesOf(saw)} {saw.length > 1 ? "get" : "gets"} asked
              </>
            ) : Object.keys(d.accounts).length > 1 ? (
              "Nobody else has seen it yet, so it’s your word"
            ) : null}
          </div>
        </>
      )}
    </Card>
  );
}
const SAID = [
  ["yes", "Yes"],
  ["no", "No"],
  ["unsure", "Not sure"],
] as const;
/** Settled, or who's asked next. */
function Outcome({ d, t, last, onNext }: { d: StoryPage; t: StoryPageItem; last: boolean; onNext: () => void }) {
  const right = t.answer ? d.people.filter((p) => (t.answer === "yes" ? t.yes : t.no).includes(p.playerId)) : [];
  const sides = t.asked?.sides ?? null;
  const o = t.asked?.others ?? null;
  return (
    <div data-story-outcome={t.answer ?? (t.none ? "none" : "waiting")}>
      <p className="text-num font-semibold leading-tight [text-wrap:balance]">{t.past}</p>
      {t.answer ? (
        // eslint-disable-next-line design-system/no-hand-typed-size -- the one word this screen is for, set as a poster sets it
        <p className="type-title mt-1 text-[104px] leading-[.86]">{t.answer === "yes" ? "Yes" : "No"}</p>
      ) : (
        <p className="mt-2 text-headline-card font-bold leading-[1.06] [text-wrap:balance]">{t.none ? answerLine(t, d) : waitingLine(d, t)}</p>
      )}
      {sides && Object.keys(d.accounts).length > 1 && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          {SAID.map(([v, words]) => (
            <span key={v} className={`flex min-h-[92px] flex-col justify-between gap-2 rounded-[4px] p-2.5 ${t.answer === v ? "chosen" : `bg-card/90 ${sides[v].length ? "" : "text-muted-foreground"}`}`}>
              <b className="text-row font-bold">{words}</b>
              <span className="flex flex-wrap gap-1.5">
                {sides[v].slice(0, 5).map((id) => (
                  <Avatar key={id} id={id} name={d.accounts[id] ?? ""} size={sides[v].length > 2 ? 26 : 36} />
                ))}
              </span>
            </span>
          ))}
        </div>
      )}
      {/* A tie among you, broken by everybody else who's seen it. */}
      {o && o.yes + o.no > 0 && (
        <div className="mt-2.5 rounded-[4px] bg-card/90 p-3.5">
          <b className="text-row">Everybody else broke the tie</b>
          <span className="mt-3 flex h-3 gap-[3px]" aria-hidden>
            <i className="rounded-[2px] bg-foreground" style={{ flex: Math.max(o.yes, 0.001) }} />
            <i className="rounded-[2px] bg-foreground/25" style={{ flex: Math.max(o.no, 0.001) }} />
          </span>
          <span className="mt-2 flex items-baseline justify-between text-row">
            <span>
              <b className="type-num text-num">{o.yes}</b> say yes
            </span>
            <span>
              <b className="type-num text-num">{o.no}</b> say no
            </span>
          </span>
        </div>
      )}
      {t.answer && (
        <p className="mt-4 flex min-h-8 items-center gap-2.5 text-row font-semibold">
          {right.length ? (
            <>
              <span className="flex gap-1">
                {right.slice(0, 4).map((p) => (
                  <Who key={p.playerId} p={p} size={28} />
                ))}
              </span>
              {listOf(right)} called it
            </>
          ) : (
            "Nobody called it"
          )}
        </p>
      )}
      <Btn tone="ink" wide className="mt-4 h-[52px]" data-story-next onClick={onNext}>
        {last ? "Done" : "Next"}
      </Btn>
    </div>
  );
}
