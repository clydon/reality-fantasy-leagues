"use client";

// What pass A recommends: Who's where (2) leads, and What happened's covers (3) follow it (hub-r2-shape.md). The board answers where
// everyone is and what's next in one look; what I owe sits under it; then one thing to do with someone, and the stories, newest first,
// with anything I haven't seen closed among them. Dev only.
import { SectionHead } from "../../ui/parts";
import { useNow } from "../../ui/bars";
import { usePushedPage } from "../../ui/page";
import { ScoresStrip } from "../../hub/scores-strip";
import { bestStat, type HubModel } from "./data";
import { Board, Together, Under } from "./board";
import { StoryCard } from "./stories";
import { Bring, Closed, HowFar, OneNumber, SoFar, SportPresence } from "./parts";

export function PickDirection({ model }: { model: HubModel }) {
  const now = useNow(false);
  const guide = usePushedPage("guide", ["day"]);
  const stories = model.shows.filter((s) => s.story).sort((a, b) => (b.story!.at ?? 0) - (a.story!.at ?? 0));
  const closed = model.shows.filter((s) => s.ready && !model.fresh);
  // It ends: three stories and two closed episodes at most, however many shows (each show's own page has the rest).
  const told = stories.slice(0, 3);
  const shut = closed.slice(0, 2);
  const stat = bestStat(model.shows);
  return (
    <div data-lab-direction="pick">
      {model.fresh && <HowFar model={model} className="mb-6" />}
      <Board model={model} now={now} onGuide={() => guide.show()} under={<Under model={model} now={now} />} />
      <Together model={model} now={now} className="mt-1" />
      {model.home.sports ? <ScoresStrip home={model.home} couch={model.couch} /> : <SportPresence model={model} />}
      {(stories.length > 0 || closed.length > 0) && (
        <div className="mt-8">
          <SectionHead title="What happened" />
          <div className="flex flex-col gap-9">
            {!told.length && (
              <div className="flex flex-col gap-2.5 px-4">
                {shut.map((c) => (
                  <Closed key={c.seasonId} show={c} tall />
                ))}
              </div>
            )}
            {told.map((s, i) => (
              <div key={s.seasonId} className="contents">
                <StoryCard show={s} lead={!i} number={false} />
                {!i && stat && <OneNumber show={stat} className="mx-4 w-[calc(100%-32px)]" />}
                {!i && shut.length > 0 && (
                  <div className="flex flex-col gap-2.5 px-4" data-lab-ready={closed.length}>
                    {shut.map((c) => (
                      <Closed key={c.seasonId} show={c} tall />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <Bring model={model} />
      <SoFar model={model} />
    </div>
  );
}
