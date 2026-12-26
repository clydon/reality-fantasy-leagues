"use client";

import { useState, type ReactNode } from "react";
import { storyApi, useAfterStory, useStoryAsks, type StoryAsk, type StoryPageItem } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { Avatar } from "../../ui/bars";
import { BusyBits, useAction } from "../../ui/busy";
import { asksStory } from "./open";
import { answerLine } from "./words";

// "Rose is asking" (docs/PLAN-story-games.md; docs/design-round/scripted-games-shape.md, "Getting the answers" 5): somebody in your game wants to know what you saw, on Tonight, over what's
// yours to do. Yes, no or not sure, answered where it is with one tap, one at a time; what came of it takes the buttons' place, so nothing under it moves.

export function StoryAsks({ show }: { show: ShowData }) {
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
  const say = (v: "yes" | "no" | "unsure") => {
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
  const settled = told?.item?.answer ?? null;
  return (
    <section data-story-asked={ask.id} aria-label={`${ask.by?.name ?? "Somebody"} is asking about Episode ${ask.episode}`} className="stp-asked mx-4 mt-3 overflow-hidden rounded-[6px] bg-card">
      <div className="relative isolate flex min-h-[124px] flex-col justify-between gap-3 p-3.5">
        {ask.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- the cast's own photo
          <img src={ask.photo} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-[52%] object-cover object-[50%_18%] [mask-image:linear-gradient(90deg,transparent,#000_80%)]" />
        )}
        <span className="flex items-center gap-2">
          <Avatar id={ask.by?.id ?? ask.id} name={ask.by?.name ?? "Somebody"} size={26} />
          <b className="type-row">{ask.by?.name ?? "Somebody"} is asking</b>
          <span className="type-small text-white/80">Ep {ask.episode}</span>
        </span>
        <h2 className="max-w-[62%] text-num font-bold leading-[1.1] tracking-[-.01em] [text-wrap:balance]">{ask.past}</h2>
      </div>
      {told ? (
        <div className="flex min-h-[66px] items-center gap-3 px-3.5 pb-2.5" data-story-asked-told={settled ?? "waiting"}>
          <span className="min-w-0 flex-1 leading-snug">
            <b className="type-row block">{settled ? `It’s a ${settled}` : told.item?.none ? "Nobody’s" : "Got it"}</b>
            <span className="type-small block text-muted-foreground">{told.item ? answerLine(told.item, { accounts: told.accounts, got: true }) : null}</span>
          </span>
          <button type="button" data-story-asked-on onClick={() => setTold(null)} className="nd-press h-11 flex-none rounded-[3px] bg-white/[.13] px-5 text-row font-bold">
            {more ? "Next" : "Done"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 p-2.5 pt-0">
          {(
            [
              ["yes", "Yes"],
              ["no", "No"],
              ["unsure", "Not sure"],
            ] as const
          ).map(([v, words]) => (
            <Tap key={v} v={v} held={picked === v ? sent : null} onClick={() => say(v)}>
              {words}
            </Tap>
          ))}
        </div>
      )}
    </section>
  );
}
const Tap = ({ v, held, onClick, children }: { v: string; held: ReturnType<typeof useAction> | null; onClick: () => void; children: ReactNode }) => (
  <button type="button" data-say={v} aria-busy={held?.state === "busy" || undefined} onClick={onClick} className={`nd-press relative grid h-14 place-items-center overflow-hidden rounded-[4px] text-body font-extrabold ${held ? "chosen" : "bg-white/[.13]"}`}>
    {held && <BusyBits state={held.state} id={held.id} />}
    <span className="relative">{children}</span>
  </button>
);
