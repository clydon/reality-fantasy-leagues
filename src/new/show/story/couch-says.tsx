"use client";

import { useState } from "react";
import { storyApi, useAfterStory, type StoryPage, type StoryPageItem } from "../../data";
import { Avatar } from "../../ui/bars";
import { useAction } from "../../ui/busy";
import { Btn } from "../../ui/parts";
import { Ask, Card, Say, Who } from "./card";
import { Choices } from "./choices";
import { answerLine, calledAs, listOf, namesOf, rightSays, saidAs, waitingLine } from "./words";

/** What you saw, one at a time: yes or no, or whoever it was (two of them, where two did), or not sure. It's settled there and then where that settles it; else whoever's next is asked. */
export function CouchCards({ d, seasonId, ids, onClose }: { d: StoryPage; seasonId: string; ids: string[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  /** What came of the one on screen, once you've said. */
  const [told, setTold] = useState<StoryPageItem | null>(null);
  /** The button tapped, while it's sent. */
  const [tapped, setTapped] = useState<string | null>(null);
  /** Whoever you've tapped so far, where it isn't yes or no. */
  const [saw, setSaw] = useState<string[]>([]);
  const sent = useAction();
  const after = useAfterStory();
  const item = told ?? d.items.find((t) => t.id === ids[at]) ?? null;
  if (!item) return null;
  const say = (as: string, v: string | string[]) => {
    setTapped(as);
    void sent
      .run(async () => {
        const page = await storyApi.say(seasonId, d.leagueId, d.episode, { [item.id]: v });
        after(seasonId, d.leagueId, page);
        setTold(page.items.find((t) => t.id === item.id) ?? null);
      })
      .then(() => setTapped(null));
  };
  const next = () => {
    if (at + 1 >= ids.length) return onClose();
    setTold(null);
    setSaw([]);
    setAt(at + 1);
  };
  const others = d.saw.map((id) => d.accounts[id]).filter(Boolean);
  const button = (as: string, words: string, v: string | string[], small = true) => (
    <Say data-say={as} small={small} held={tapped === as ? sent : undefined} onClick={() => say(as, v)}>
      {words}
    </Say>
  );
  return (
    <Card item={item} art={d.art} at={at} n={ids.length} title={Object.keys(d.accounts).length > 1 ? "Ask the couch" : "What did you see?"} ep={d.episode} onClose={onClose}>
      {told ? (
        <Outcome d={d} t={told} last={at + 1 >= ids.length} onNext={next} />
      ) : (
        <>
          <Ask>{item.past}</Ask>
          {item.choices[0]?.key === "yes" ? (
            <div className="mt-6 grid grid-cols-2 gap-2">
              {button("yes", "Yes", "yes", false)}
              {button("no", "No", "no", false)}
              <span className="col-span-2">{button("unsure", "Not sure", "unsure")}</span>
            </div>
          ) : (
            <>
              <div className="mt-4">
                <Choices big seasonId={seasonId} item={{ ...item, question: item.past }} on={saw} me={null} onPick={(k) => setSaw(saw.includes(k) ? saw.filter((x) => x !== k) : [...saw, k])} />
              </div>
              {/* (Always there, whatever a wall of faces has scrolled to.) */}
              <div className="sticky bottom-0 mt-3 grid grid-cols-2 gap-2 bg-background pt-1">
                {saw.length ? (
                  <span className="col-span-2">{button("these", calledAs(item, saw), saw)}</span>
                ) : (
                  <>
                    {button("0", "Nobody", [])}
                    {button("unsure", "Not sure", "unsure")}
                  </>
                )}
              </div>
            </>
          )}
          <div className="mt-3 flex min-h-8 items-center gap-2.5 text-body-small font-semibold text-white/80">
            {others.length ? (
              <>
                <span className="flex gap-1">
                  {d.saw.slice(0, 3).map((id) => (
                    <Avatar key={id} id={id} name={d.accounts[id] ?? ""} size={28} />
                  ))}
                </span>
                Then {namesOf(others)} {others.length > 1 ? "get" : "gets"} asked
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

/** Settled, or who's asked next. */
function Outcome({ d, t, last, onNext }: { d: StoryPage; t: StoryPageItem; last: boolean; onNext: () => void }) {
  const won = rightSays(t);
  const right = t.right ? d.people.filter((p) => t.right!.some((k) => t.picks[k]?.includes(p.playerId))) : [];
  const yesNo = t.choices[0]?.key === "yes";
  const said = t.asked?.sides ?? null;
  // (Yes, no and not sure all stand, said or not; of a wall of faces, only what somebody saw.)
  const sides = said ? (yesNo ? ["yes", "no", "unsure"] : Object.keys(said).sort((a, b) => Number(a === "unsure") - Number(b === "unsure"))) : [];
  const o = Object.entries(t.asked?.others ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  return (
    <div data-story-outcome={won ?? (t.none ? "none" : "waiting")}>
      <p className="text-num font-semibold leading-tight [text-wrap:balance]">{t.past}</p>
      {t.right ? (
        // eslint-disable-next-line design-system/no-hand-typed-size -- the one word this screen is for, set as a poster sets it
        <p className={yesNo ? "type-title mt-1 text-[104px] leading-[.86]" : "type-title mt-1.5 [text-wrap:balance]"}>{calledAs(t, t.right)}</p>
      ) : (
        <p className="mt-2 text-headline-card font-bold leading-[1.06] [text-wrap:balance]">{t.none ? answerLine(t, d) : waitingLine(d, t)}</p>
      )}
      {said && sides.length > 0 && Object.keys(d.accounts).length > 1 && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          {sides.map((v) => {
            const who = said[v] ?? [];
            return (
              <span key={v} className={`flex min-h-[92px] min-w-0 flex-col justify-between gap-2 rounded-[4px] p-2.5 ${won === v ? "chosen" : `bg-card/90 ${who.length ? "" : "text-muted-foreground"}`}`}>
                <b className="text-row font-bold leading-tight [overflow-wrap:anywhere]">{saidAs(t, v)}</b>
                <span className="flex flex-wrap gap-1.5">
                  {who.slice(0, 5).map((id) => (
                    <Avatar key={id} id={id} name={d.accounts[id] ?? ""} size={who.length > 2 ? 26 : 36} />
                  ))}
                </span>
              </span>
            );
          })}
        </div>
      )}
      {/* A tie among you, broken by everybody else who's seen it. */}
      {o.length > 0 && (
        <div className="mt-2.5 rounded-[4px] bg-card/90 p-3.5">
          <b className="text-row">Everybody else broke the tie</b>
          <span className="mt-3 flex h-3 gap-[3px]" aria-hidden>
            {o.map(([v, n], i) => (
              <i key={v} className={`rounded-[2px] ${i ? "bg-foreground/25" : "bg-foreground"}`} style={{ flex: n }} />
            ))}
          </span>
          <span className="mt-2 flex items-baseline justify-between gap-3 text-row">
            {o.map(([v, n]) => (
              <span key={v}>
                <b className="type-num text-num">{n}</b> say {yesNo ? v : saidAs(t, v)}
              </span>
            ))}
          </span>
        </div>
      )}
      {t.right && (
        <p className="mt-4 flex min-h-8 items-center gap-2.5 text-row font-semibold">
          {right.length ? (
            <>
              <span className="flex gap-1">
                {right.slice(0, 4).map((p) => (
                  <Who key={p.playerId} p={p} size={28} />
                ))}
              </span>
              {listOf(right)} guessed it
            </>
          ) : (
            "Nobody guessed it"
          )}
        </p>
      )}
      <Btn tone="ink" wide className="mt-4 h-[52px]" data-story-next onClick={onNext}>
        {last ? "Done" : "Next"}
      </Btn>
    </div>
  );
}
