"use client";

import { ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { howMany, lobbyPaths, seasonLine, type FrontTile, type LobbyTile } from "@/lib/lobbies";
import type { MyLobby } from "@/lib/server/show-lobbies";
import type { Home } from "../data";
import { ShowArt } from "../ui/show-bar";
import { LobbyRow } from "./row";

// The way into the lobbies for somebody signed in (docs/PLAN-lobbies.md: "it's the same page, reached from Games"): the ones they're in, then one or two on the shows they watch, and the whole of it a tap away.
// It isn't about their couch: anybody might be in one, so it's under their own games and says so by its name. Nothing here says how far an episode's got, or which has aired: a row says its show and no more.

const ask = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`It didn’t answer (${r.status})`);
  return (await r.json()) as T;
};
/** A minute: the server keeps its own answer about as long. */
const FRESH = 60_000;
const ROWS = 3;

export function OpenLobbies({ home }: { home: Home }) {
  const mine = useQuery({ queryKey: ["lobbies", "mine"], queryFn: () => ask<{ lobbies: MyLobby[] }>("/api/lobbies?mine=1"), staleTime: FRESH, retry: 1 });
  const front = useQuery({ queryKey: ["lobbies", "front"], queryFn: () => ask<{ lobbies: FrontTile[] }>("/api/lobbies?front=1"), staleTime: FRESH, retry: 1 });
  const going = (mine.data?.lobbies ?? []).filter((l) => l.kind !== "watch" && l.at !== "done").slice(0, ROWS);
  const theirs = new Set(home.shows.map((s) => s.seasonId));
  const open = (front.data?.lobbies ?? []).filter((t) => t.lobby.open === true && t.lobby.kind !== "watch" && howMany(t.lobby) > 0 && !going.some((l) => l.season.id === t.season.id && l.kind === t.lobby.kind));
  const more = [...open.filter((t) => theirs.has(t.season.id)), ...open.filter((t) => !theirs.has(t.season.id))].slice(0, Math.max(1, ROWS - 1 - going.length));
  // Both answers together, so nothing under it moves twice; with none of either there's nothing to head.
  if (mine.isPending || front.isPending) return <div aria-busy className="mx-4 mb-7 h-[210px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  if (!going.length && !more.length) return null;
  const art = (s: FrontTile["season"]) => <ShowArt seasonId={`lobby-${s.id}`} artUrl={s.artUrl} name={s.name} bare className="absolute inset-0 size-full" position="50% 30%" />;
  return (
    <section data-open-lobbies className="mb-7">
      <div className="mb-2 flex items-center justify-between pl-4 pr-1">
        <h2 className="type-section leading-none">Open lobbies</h2>
        {/* (The front page is a file of its own: a whole load.) */}
        <a data-all-lobbies href={lobbyPaths.front} className="nd-press flex h-11 items-center gap-1 px-3 text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          All of them
          <ChevronRight className="size-4" strokeWidth={2.75} aria-hidden />
        </a>
      </div>
      <div className="grid gap-2 px-4">
        {going.map((l) => (
          <LobbyRow key={l.id} t={{ kind: l.kind, name: l.name, line: "", open: true, count: 0, yours: l.id } as LobbyTile} href={l.go} sub={`${seasonLine(l.season)}, ${l.season.words.episode} ${l.episode}`} cover={art(l.season)} />
        ))}
        {more.map((t) => (
          <LobbyRow key={t.season.id} t={t.lobby} href={lobbyPaths.show(t.season.id)} sub={seasonLine(t.season)} cover={art(t.season)} />
        ))}
      </div>
    </section>
  );
}
