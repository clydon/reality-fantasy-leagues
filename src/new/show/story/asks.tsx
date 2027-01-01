"use client";

import { useState, type ReactNode } from "react";
import { storyApi, useAfterStory, useStoryAsks, type StoryAsk, type StoryPageItem } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { Avatar } from "../../ui/bars";
import { BusyBits, useAction } from "../../ui/busy";
import { asksStory, openStory } from "./open";
import { answerLine, calledAs } from "./words";
import { useSay } from "../say";

// "Rose is asking" (docs/PLAN-story-games.md; docs/design-round/scripted-games-shape.md, "Getting the answers" 5): somebody in your game wants to know what you saw, on Tonight, over what's
// yours to do. One of its choices or not sure, answered where it is with one tap, one at a time; what came of it takes the buttons' place, so nothing under it moves. A wall of faces has a page for that.

export function StoryAsks({ show }: { show: ShowData }) {
  const named = useSay();
  const seasonId = show.header?.seasonId ?? null;
  const read = useStoryAsks(seasonId, !show.readOnly && (show.play ?? []).some((g) => g.you && asksStory(g)));
  /** The one just answered, and what came of it, till it's put away. */
  const [told, setTold] = useState<{ ask: StoryAsk; item: StoryPageItem | null; accounts: Record<string, string> } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const sent = useAction();
  const after = useAfterStory();
  const asks = read.data?.asks ?? [];
  const ask = told?.ask ?? asks[0];
  if (!seasonId || !ask) return null;
  const say = (v: string) => {
    setPicked(v);
    void sent
      .run(async () => {
        const page = await storyApi.say(seasonId, ask.leagueId, ask.episode, { [ask.id]: v });
        setTold({ ask, item: page.items.find((t) => t.id === ask.id) ?? null, accounts: page.accounts });
        after(seasonId, ask.leagueId, page);
      })
      .then(() => setPicked(null));
  };
  const more = asks.filter((a) => a.id !== ask.id).length;
  const right = told?.item?.right ?? null;
  const settled = told?.item && right ? calledAs(told.item, right) : null;
  // (Up to three of them, two words or so each, and not sure: any more, or anybody's face, wants the room.)
  const here = ask.choices.length <= 3 && !ask.choices.some((c) => c.person);
  return (
    <section data-story-asked={ask.id} aria-label={`${ask.by?.name ?? "Somebody"} is asking about ${named.ep(ask.episode)}`} className="stp-asked mx-4 mt-3 overflow-hidden rounded-[6px] bg-card">
      <div className="relative isolate flex min-h-[124px] flex-col justify-between gap-3 p-3.5">
        {ask.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- the cast's own photo
          <img src={ask.photo} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-[52%] object-cover object-[50%_18%] [mask-image:linear-gradient(90deg,transparent,#000_80%)]" />
        )}
        <span className="flex items-center gap-2">
          <Avatar id={ask.by?.id ?? ask.id} name={ask.by?.name ?? "Somebody"} size={26} />
          <b className="type-row">{ask.by?.name ?? "Somebody"} is asking</b>
          <span className="type-small text-white/80">{named.Ep(ask.episode, "short")}</span>
        </span>
        <h2 className="max-w-[62%] text-num font-bold leading-[1.1] tracking-[-.01em] [text-wrap:balance]">{ask.past}</h2>
      </div>
      {told ? (
        <div className="flex min-h-[66px] items-center gap-3 px-3.5 pb-2.5" data-story-asked-told={settled ?? "waiting"}>
          <span className="min-w-0 flex-1 leading-snug">
            <b className="type-row block">{settled ? (/^(Yes|No)$/.test(settled) ? `It’s a ${settled.toLowerCase()}` : settled) : told.item?.none ? "Nobody’s" : "Got it"}</b>
            <span className="type-small block text-muted-foreground">{told.item ? answerLine(told.item, { accounts: told.accounts, got: true }) : null}</span>
          </span>
          <button type="button" data-story-asked-on onClick={() => setTold(null)} className="nd-press h-11 flex-none rounded-[3px] bg-white/[.13] px-5 text-row font-bold">
            {more ? "Next" : "Done"}
          </button>
        </div>
      ) : (
        <div className={`grid gap-1.5 p-2.5 pt-0 ${here ? (ask.choices.length > 2 ? "grid-cols-2" : "grid-cols-3") : "grid-cols-2"}`}>
          {here ? (
            ask.choices.map((c) => (
              <Tap key={c.key} v={c.key} held={picked === c.key ? sent : null} onClick={() => say(c.key)}>
                {c.label}
              </Tap>
            ))
          ) : (
            <Tap v="open" held={null} onClick={() => openStory({ seasonId, leagueId: ask.leagueId, episode: ask.episode, say: ask.id })}>
              Say who
            </Tap>
          )}
          <Tap v="unsure" held={picked === "unsure" ? sent : null} onClick={() => say("unsure")}>
            Not sure
          </Tap>
        </div>
      )}
    </section>
  );
}
const Tap = ({ v, held, onClick, children }: { v: string; held: ReturnType<typeof useAction> | null; onClick: () => void; children: ReactNode }) => (
  <button type="button" data-say={v} aria-busy={held?.state === "busy" || undefined} onClick={onClick} className={`nd-press relative grid min-h-14 place-items-center overflow-hidden rounded-[4px] px-1.5 text-center text-body font-extrabold leading-tight ${held ? "chosen" : "bg-white/[.13]"}`}>
    {held && <BusyBits state={held.state} id={held.id} />}
    <span className="relative">{children}</span>
  </button>
);
