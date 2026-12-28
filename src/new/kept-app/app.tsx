"use client";

import { Component, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { useQueryClient } from "@tanstack/react-query";
import { placeOf, type KeptMe } from "@/lib/kept-app";
import type { Me } from "../session";
import { useHome, type Home } from "../data";
import { goByItself } from "../nav";
import { tunedIn } from "../tune-in";
import { HomeScreen } from "../screens/home";
import { CouchChat } from "../screens/couch-chat";
import { GamesPage } from "../play/games-page";
import { SpaceFrame, TabScreen } from "../screens/show-space";
import { GamePageScreen } from "../show/game-page";
import type { ShowTab } from "../routes";
import { SignedIn } from "../signed-in";
import { startAway, useAway, watchAway } from "./away";
import { dropApp, keptMe, tellWorker } from "./me";
import { NothingKept, NotKept } from "./not-kept";

// The app with no signal (docs/RELEASE-OFFLINE.md): the page public/sw.js hands over when the one somebody asked for couldn't be had. It's one page for every address, with nothing in it from any
// server: who's signed in is what the phone wrote down (me.ts), the screens are the app's own, drawn from the reads it keeps (new/kept-reads.tsx), and moving between them is the address changing,
// nothing fetched. With the signal back the screen it's on is read again in place, what was tapped goes, and the next page somebody opens is the server's: this one is never in the way of a real one.

const never = () => () => {};
declare global {
  interface Window {
    /** Drawn: the page's own watch over its start (app/(new)/kept-app/page.tsx) stands down. */
    __gysApp?: boolean;
  }
}

export function KeptApp() {
  // Nothing of it before the page is the phone's: the server drew it for no address at all.
  const here = useSyncExternalStore(never, () => true, () => false);
  return here ? <Started /> : null;
}

function Started() {
  const [kept] = useState(() => (startAway(), keptMe()));
  useEffect(
    () =>
      watchAway(() => {
        // The switch (KEPT_APP=off on the server): this page and all its code go, and the real one's asked for.
        tellWorker("forget");
        void dropApp().then(() => window.location.reload());
      }),
    []
  );
  // It's drawn: two frames on, so it was.
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => ((window.__gysApp = true), tellWorker("started")))));
    return () => (cancelAnimationFrame(a), cancelAnimationFrame(b));
  }, []);
  if (!kept) return <NothingKept />;
  return <App kept={kept} />;
}

function App({ kept }: { kept: KeptMe<Me> }) {
  const path = usePathname();
  const place = placeOf(path);
  const to = "to" in place ? place.to : undefined;
  useLayoutEffect(() => {
    if (to) window.history.replaceState(null, "", to + window.location.search);
  }, [to]);
  return (
    <ByItself>
      <SignedIn me={kept.me} who={kept.who} hidden={kept.hidden}>
        <Whole path={path}>
          <Screen path={path} />
        </Whole>
      </SignedIn>
    </ByItself>
  );
}

/** Next's router, as the screens have it, going by itself (nav.tsx goByItself); and the address's own parts, for whoever reads them. */
function ByItself({ children }: { children: ReactNode }) {
  const real = useContext(AppRouterContext);
  const path = usePathname();
  const router = useMemo(() => real && { ...real, push: (href: string) => goByItself(href, false), replace: (href: string) => goByItself(href, true), prefetch: () => {}, refresh: () => {} }, [real]);
  const place = placeOf(path);
  const [seasonId, leagueId] = ["seasonId" in place ? place.seasonId : "", "leagueId" in place ? place.leagueId : ""];
  const params = useMemo(() => ({ ...(seasonId ? { seasonId } : {}), ...(leagueId ? { leagueId } : {}) }), [seasonId, leagueId]);
  return (
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={params}>{children}</PathParamsContext.Provider>
    </AppRouterContext.Provider>
  );
}

function Screen({ path }: { path: string }) {
  const place = placeOf(path);
  const { lost } = useAway();
  const home = useHome().data;
  if (place.page === "home") return home || !lost ? <HomeScreen /> : <NothingKept />;
  if (place.page === "chat") return <Here key="chat" has={() => !!home}>{<CouchChat />}</Here>;
  // How your games stand is Home's own reads; what's new to play there needs a signal, and says so.
  if (place.page === "games") return <Here key="games" has={() => !!home}>{<GamesPage />}</Here>;
  if (place.page === "tab")
    return (
      <Here key={place.seasonId} show={place.seasonId} home={home} reads={["space", "games", "episodes"]}>
        <SpaceFrame seasonId={place.seasonId}>
          <TabScreen seasonId={place.seasonId} tab={place.tab as ShowTab} />
        </SpaceFrame>
      </Here>
    );
  if (place.page === "game")
    return (
      <Here key={place.leagueId} show={place.seasonId} home={home} reads={["space", "games"]}>
        <GamePageScreen seasonId={place.seasonId} leagueId={place.leagueId} />
      </Here>
    );
  return <Here key={path} has={() => false}>{null}</Here>;
}

/** A page the phone has what it's drawn from; else what's said in its place, and the page itself as soon as there's a signal. */
function Here({ show, home, reads = [], has, children }: { show?: string; home?: Home; reads?: string[]; has?: () => boolean; children: ReactNode }) {
  const qc = useQueryClient();
  const { lost } = useAway();
  const all = useCallback(() => qc.getQueryCache().getAll(), [qc]);
  const [here] = useState(() => (has ? has() : reads.every((name) => all().some((q) => q.queryKey[0] === "new-design" && q.queryKey[1] === name && q.queryKey[2] === show && q.state.data !== undefined))));
  useEffect(() => {
    // The bumper that brought them here folds: there's no page coming for it to wait for.
    if (!here && show) tunedIn(show);
  }, [here, show]);
  useEffect(() => {
    if (!here && !lost) window.location.reload();
  }, [here, lost]);
  if (here) return children;
  const s = show ? (home?.shows.find((x) => x.seasonId === show) ?? home?.couchShows.find((x) => x.seasonId === show)) : null;
  return <NotKept name={s?.show.name ?? null} />;
}

/** A screen that can't be drawn at all, past what KeptReads' own boundary puts right (dropping what was kept): said as one that isn't here. Home's own is the app not starting, so it goes. */
class Whole extends Component<{ path: string; children: ReactNode }, { broke: boolean; on: string }> {
  state = { broke: false, on: this.props.path };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  /** Another page: tried as any is. */
  static getDerivedStateFromProps(p: { path: string }, s: { broke: boolean; on: string }) {
    return p.path === s.on ? null : { broke: false, on: p.path };
  }
  componentDidCatch(error: unknown) {
    console.error("[kept app]", error);
    if (this.props.path === "/home") window.dispatchEvent(new Event("gys-app-failed"));
  }
  render() {
    return this.state.broke ? <NotKept name={null} /> : this.props.children;
  }
}
