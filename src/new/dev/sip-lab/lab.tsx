"use client";

// Take a sip as one list on the table (docs/design-round/take-a-sip-list-spec.md). Dev only, one still page with no server and no database:
// scripts/dev-test/lab-static.js sip-lab; every picture: scripts/dev-test/games-shots-lab.js sip-lab.
//
//   ?at=list|sideways|swap|picture|door|watch   &on=show|sport|story   &seed=3   &undo   &line=2 (which one's tapped)
import { bankOf, type SipCard } from "@/lib/game/sip/own";
import { PEOPLE, Peopled } from "../money-lab/people";
import { Door, ListPage, type Night, Picture, Sideways, SwapSheet, WatchTalk } from "./screens";
import { listOf, others } from "@/lib/game/sip/list";
import kept from "./bank.json";

export type Q = Record<string, string | undefined>;
/** The shows' own pictures, where the app has them from. */
const ART = { show: "https://image.tmdb.org/t/p/w1280/5tgxUQXBH8ambV5ky77oKtGqvWy.jpg", story: "https://image.tmdb.org/t/p/w1280/wqN3ZqCQfVYuLFowJ0vBFijcpQH.jpg" };
const ON: Record<string, { night: Night; bank: SipCard[]; seed: string }> = {
  show: { night: { name: "Survivor", when: "Episode 8", on: { seasonId: "survivor-51", art: ART.show, name: "Survivor" } }, bank: (kept as unknown as { bank: SipCard[] }).bank, seed: "11" },
  sport: { night: { name: "Bengals at Colts", when: "Sunday", on: { league: "football/nfl" } }, bank: bankOf({ kind: "football" }), seed: "26" },
  story: { night: { name: "Harry Potter", when: "Episode 3", on: { seasonId: "story", art: ART.story, name: "Harry Potter" } }, bank: bankOf({ kind: "story", runtimeMin: 50 }), seed: "3" },
};

export function Lab({ q }: { q: Q }) {
  const on = ON[q.on ?? "show"];
  const seed = q.seed ?? on.seed;
  const list = listOf(on.bank, { seed });
  const at = q.at ?? "list";
  const line = list[Number(q.line ?? 2)];
  return (
    <main data-lab={at} className="relative mx-auto min-h-screen w-full bg-background">
      {at === "list" && <ListPage night={on.night} list={list} undo={"undo" in q} />}
      {at === "sideways" && <Sideways list={list} />}
      {at === "picture" && <Picture night={on.night} list={list} />}
      {at === "watch" && <Peopled ids={PEOPLE.map(([id, name]) => ({ id, name }))}><WatchTalk /></Peopled>}
      {at === "door" && <div className="px-4 pt-6"><Door /></div>}
      {at === "swap" && (
        <div className="relative h-dvh overflow-hidden">
          <ListPage night={on.night} list={list} />
          <span aria-hidden className="absolute inset-0 bg-black/60" />
          <SwapSheet line={line} others={others(on.bank, list, line, seed, 5)} typed={q.typed} />
        </div>
      )}
    </main>
  );
}
