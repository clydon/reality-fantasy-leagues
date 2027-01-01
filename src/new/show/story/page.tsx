"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { answersApi, storyApi, useAfterStory, useStory, type StoryPage, type StoryPageItem, type StoryPerson } from "../../data";
import { runClosed, runSaved } from "../moves-run-store";
import { Avatar } from "../../ui/bars";
import { BusyBits, useAction } from "../../ui/busy";
import { MustPlate } from "../../ui/must-plate";
import { PushedPage, usePushedPage } from "../../ui/page";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { ShowArt } from "../../ui/show-bar";
import { toast } from "../../ui/toast";
import { BookTag } from "./book-tag";
import { Ask, Card, Going, Who } from "./card";
import { Choices, isWall, worth } from "./choices";
import { CouchCards } from "./couch-says";
import { GetAnswers } from "./get-answers";
import { doneGetting, isGetting, sayingFor, STORY_OWNS, STORY_PAGE } from "./open";
import { Guessed, guessesOf, Result } from "./result";
import { answerLine, calledAs, episodeWon, namesOf, waitingLine } from "./words";
import { useSay, type Say } from "../say";

// "What happens next?" (docs/PLAN-story-games.md; first drawn in src/new/dev/scripted-lab/, the shape: docs/design-round/scripted-games-shape.md). One page an episode, pushed over whatever you're on:
//   before you watch   "Your guesses for Episode 5": a card a question, then the five of them listed, yours to change till you do
//   once you've seen it   "What happened in Episode 4", who guessed it, and where something's still open one button: Get the answers. They land where they are. All of them in, and that's the page.
//                      Something still open after that has two ways at the top for everything that is (Ask ChatGPT again, Ask the couch), and a tap on one asks about that one alone
//
// THE TWO NEVER LOOK ALIKE. The user, 2026-12-26, of a guess drawn like an answer: "Are these spoilers for the next episode??" Before, a question's the big words with its choices under it, your face on
// yours and nothing greyed. After, what happened is the big words, with a face where it's somebody's, and whoever guessed it under that. Each says which it is at its head, and in the bar once that's
// scrolled away.
//
// Nothing here says what ChatGPT can or can't find. What it asks and how it's settled is the server's (lib/server/story.ts).

const isPerson = (p: StoryPerson | undefined): p is StoryPerson => !!p;
/** What the page is, at its head and in its bar. */
const headOf = (d: Pick<StoryPage, "moment" | "episode">, named: Say) => (d.moment === "after" ? `What happened in ${named.ep(d.episode)}` : `Your guesses for ${named.ep(d.episode)}`);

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
  const named = useSay();
  const read = useStory(seasonId, leagueId, episode, open);
  const d = read.data ?? null;
  const title = d ? headOf(d, named) : "";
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
              <h1 tabIndex={-1} className="type-title outline-none [text-wrap:balance]">{title}</h1>
              {d.title && <p className="mt-1.5 text-body font-semibold text-white/80">{d.title}</p>}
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
  const named = useSay();
  const read = useStory(seasonId, leagueId, episode);
  const d = read.data;
  return (
    <div className="stp-inline" data-story-inline={d?.moment ?? "loading"}>
      {/* (Which it is stays in sight as it's scrolled, under the game's own bar.) */}
      {d && d.items.length > 0 && (d.you || d.moment === "after") && <h2 className="type-section sticky top-14 z-[1] bg-background py-2">{headOf(d, named)}</h2>}
      {d ? d.moment === "after" ? <After d={d} seasonId={seasonId} /> : <Before d={d} seasonId={seasonId} inline /> : read.error ? <Failed e={read.error} again={() => read.refetch()} /> : <Bars />}
    </div>
  );
}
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

// ---------- before you watch ----------

type Said = Record<string, string>;
function Before({ d, seasonId, onClose = () => {}, inline = false }: { d: StoryPage; seasonId: string; onClose?: () => void; /** In a game's own page: listed from the start, with that page's own button over it. */ inline?: boolean }) {
  const named = useSay();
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
  const say = (id: string, v: string, on = false) => {
    const next = { ...latest.current, [id]: v };
    latest.current = next;
    setMine(next);
    void send();
    if (!on) return;
    // On to the next one that's open, a beat after your face lands on this one; the last of them, the list.
    const rest = d.items.findIndex((t, i) => i > (step ?? 0) && !next[t.id]);
    const to = rest >= 0 ? rest : firstOpen(next);
    setTimeout(() => setStep(to < 0 ? null : to), 320);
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
        These open once you’ve seen {named.ep(d.episode - 1)}.
      </p>
    );
  if (!d.items.length) return <p className="type-body px-4 pt-6 text-muted-foreground">{named.Ep(d.episode)}’s aren’t in yet.</p>;
  // On the couch and not in the game: whose are in, and what everybody said once it's been.
  if (!d.you)
    return (
      <div className="px-4 pt-4">
        {done.length > 0 && <InAlready done={done} />}
        <p className="type-body mt-3 text-muted-foreground">What everybody said shows once you’ve seen {named.ep(d.episode)}.</p>
      </div>
    );
  const me = d.people.find((p) => p.you) ?? null;
  const all = d.items.every((t) => mine[t.id]);
  const card = step === null ? null : d.items[step];
  return (
    <>
      <ul className="flex flex-col gap-1.5 px-4 pt-3" data-story-list>
        {d.items.map((t) => (
          <li key={t.id} className="rounded-[4px] bg-card p-3" data-story-guess={mine[t.id] ? "yours" : "open"} data-shape={t.shape ?? "before"}>
            {t.shape === "few" && <Hanging ep={named.ep(d.episode - 1)} />}
            <span className="flex items-baseline gap-3">
              <b className="min-w-0 flex-1 text-body font-semibold leading-snug [text-wrap:pretty]">{t.question}</b>
              <span className="flex-none text-body-small text-muted-foreground">{worth(t.points * d.points)}</span>
            </span>
            <div className="mt-2.5">
              <Choices seasonId={seasonId} item={t} on={mine[t.id] ? [mine[t.id]] : []} me={me} onPick={(k) => say(t.id, k)} />
            </div>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-8 pt-4">
        {inline ? (
          <p className="text-center text-body-small text-muted-foreground">Yours to change till you watch {named.ep(d.episode)}</p>
        ) : all ? (
          <>
            <Btn tone="ink" wide className="h-[52px]" data-story-done onClick={onClose}>
              Done
            </Btn>
            <p className="mt-2.5 text-center text-body-small text-muted-foreground">Yours to change till you watch {named.ep(d.episode)}</p>
          </>
        ) : (
          <MustPlate title={Object.keys(mine).length ? "Guess the rest" : "Make your guesses"} onClick={() => setStep(firstOpen(mine))} />
        )}
        {done.length > 0 && <InAlready done={done} className="mt-4 justify-center" />}
      </div>
      {card && (
        <Card item={card} art={d.art} at={step!} n={d.items.length} title="Your guesses" ep={d.episode} onClose={() => setStep(null)}>
          {d.book && <BookTag className="mb-3" />}
          {card.shape === "few" && <Hanging ep={named.ep(d.episode - 1)} />}
          <Ask>{card.question}</Ask>
          <p className="mt-1.5 text-row font-semibold text-white/80">{worth(card.points * d.points)}</p>
          <div className={isWall(card) ? "mt-4" : "mt-5"}>
            <Choices big seasonId={seasonId} item={card} on={mine[card.id] ? [mine[card.id]] : []} me={me} onPick={(k) => say(card.id, k, true)} />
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
/** Why it's only these few: the last episode ended on them. The one kind of question that isn't about everybody. */
const Hanging = ({ ep }: { ep: string }) => (
  <p data-story-hanging className="mb-1 text-body-small font-semibold text-white/80">
    Left hanging at the end of {ep}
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

function After({ d, seasonId }: { d: StoryPage; seasonId: string }) {
  const by = useMemo(() => new Map(d.people.map((p) => [p.playerId, p])), [d.people]);
  const who = (ids: string[]) => ids.map((x) => by.get(x)).filter(isPerson);
  const after = useAfterStory();
  /** The one tapped into. */
  const [one, setOne] = useState<string | null>(null);
  /** Opened to get them (the reveal's end, Tonight's row): asked for at once. */
  const [first] = useState(() => isGetting(d.leagueId, d.episode) && d.you && !d.got && !d.getting && d.items.some((t) => !t.right && !t.none));
  /** ChatGPT's sheet: everything open, or one alone. */
  const [get, setGet] = useState<{ one: string | null } | null>(() => (first && !d.bot ? { one: null } : null));
  /** The couch being asked: these, a card each. Opened from somebody's asking, that one. */
  const [asking, setAsking] = useState<string[] | null>(() => (d.you ? sayingFor(d.leagueId, d.episode) : null));
  const open = d.items.filter((t) => !t.right && !t.none);
  const others = Object.keys(d.accounts).length > 1;
  const toSay = open.filter((t) => !t.asked?.you);
  const tapped = d.items.find((t) => t.id === one) ?? null;
  const pays = (t: StoryPageItem) => t.points * d.points;
  const score = (p: StoryPerson) => d.items.reduce((n, t) => n + ((t.right ?? []).some((k) => t.picks[k]?.includes(p.playerId)) ? pays(t) : 0), 0);
  const of = d.items.reduce((n, t) => n + (t.right ? pays(t) : 0), 0);
  const people = d.people.map((p) => ({ p, n: score(p) })).sort((a, b) => Number(b.p.you) - Number(a.p.you) || b.n - a.n);
  const won = episodeWon(people, d.episode, !open.length && !!d.shut);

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
          <>
          {won && <p data-story-won={open.length || !d.shut ? "ahead" : "won"} className="mb-2 text-num-lead font-extrabold leading-tight tracking-[-.01em] [text-wrap:balance]">{won}</p>}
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
          </>
        )}
        {/* The two ways, only once something's still open; all of them in, only how to say one's wrong. */}
        {d.got && !d.getting && d.you && (
          <div className="mt-1.5 flex min-h-12 items-stretch gap-1.5">
            {open.length ? (
              <>
                <button type="button" data-story-again aria-busy={gpt.state === "busy" || undefined} onClick={() => askGpt(null)} className="nd-press relative min-h-12 flex-1 overflow-hidden rounded-[3px] bg-white/[.1] px-2 text-row font-bold">
                  <BusyBits state={gpt.state} id={gpt.id} />
                  Ask ChatGPT{d.asked ? " again" : ""}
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
        {d.items.map((t) => (
          <li key={t.id}>
            {/* Why, or where it's got to; that ChatGPT said it is the sheet's to say, not each row's. */}
            <Result t={t} line={(d.got || t.asked) && !(t.right && t.by === "gpt" && !t.why) ? answerLine(t, d) : null} who={who} pays={pays(t)} onOpen={() => setOne(t.id)} />
          </li>
        ))}
      </ul>
      <Sheet open={!!tapped && !asking && !get} onOpenChange={(o) => !o && setOne(null)} title={tapped?.past ?? ""}>
        {tapped && (
          <div className="pb-2" data-story-tapped={tapped.id}>
            {tapped.right && <p className="-mt-1 text-headline-card font-extrabold leading-[1.06] tracking-[-.015em]">{calledAs(tapped, tapped.right)}</p>}
            {answerLine(tapped, d) && <p className={`mt-1 text-body ${tapped.right ? "text-muted-foreground" : "font-semibold"}`}>{answerLine(tapped, d)}</p>}
            <div className="mt-3 flex flex-col gap-1.5">
              {guessesOf(tapped).map((k) => (
                <Guessed key={k} wide t={tapped} choice={k} who={who(tapped.picks[k])} pays={pays(tapped)} />
              ))}
            </div>
            <div className={`mt-4 flex flex-col gap-2 ${d.you ? "" : "hidden"}`}>
              {tapped.asking ? (
                <Going words="Asking ChatGPT" />
              ) : (
                <Btn wide className="h-[52px]" data-story-ask-one onClick={() => askGpt(tapped.id)}>
                  {tapped.right ? "Ask ChatGPT again" : "Ask ChatGPT just this one"}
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
                {tapped.asked?.you && !tapped.right ? "Change what you said" : others ? "Ask the couch" : tapped.right ? "I saw it differently" : "Settle it yourself"}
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
