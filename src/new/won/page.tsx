"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { seasonWords } from "@/lib/game/whos-won-words";
import { seasonIn, withOwn, type Won, type WonBand } from "@/lib/game/whos-won";
import { DidntLoad } from "../couch/people-table";
import { useCouchHub, useHome, type CouchHub } from "../data";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { PushedPage } from "../ui/page";
import { useMe } from "../session";
import { Everybody, Season, SeasonHead, Together, Yours } from "./people";
import { WonRead } from "./pieces";

// Who's won (docs/design-round/whos-won.md): one page, pushed over whichever screen its door is on, landing on what the door is for. Its addresses:
//
//   /home?page=won               everybody (?page=trophies, the Trophy shelf's, too)
//   /settings?page=record        your record
//   /show/<season>/games?page=archive    that season
//
// What's tapped from there stands over it, a level each, in `won=` (a person's account, `all`, a band as `in:<its id>`), so the phone's back takes one off.

type Level = { k: "all" } | { k: "person"; id: string } | { k: "band"; id: string } | { k: "season"; id: string };
const read = (s: string): Level => (s === "all" ? { k: "all" } : s.startsWith("in:") ? { k: "band", id: s.slice(3) } : { k: "person", id: s });
const write = (l: Level) => (l.k === "all" ? "all" : l.k === "person" ? l.id : `in:${l.id}`);
/** A door's own page, then you over everybody's, then somebody over you. */
const DEEPEST = 4;

type Browser = { navigation?: { canGoBack: boolean; currentEntry: { index: number } | null; entries(): { url: string | null }[] } };

function useLevels(pages: Record<string, Level>) {
  const params = useSearchParams();
  const base = pages[params.get("page") ?? ""];
  const more = base ? (params.get("won") ?? "").split(",").filter(Boolean).map(read) : [];
  const stack = base ? [base, ...more].slice(0, DEEPEST) : [];
  return {
    stack,
    open(l: Level) {
      const url = new URL(window.location.href);
      url.searchParams.set("won", [...more, l].map(write).join(","));
      window.history.pushState(null, "", url);
    },
    /** Back is the browser's, so it goes where you came from; with nothing behind it (a link, opened cold), one level off. */
    back() {
      const nav = (window as unknown as Browser).navigation;
      if (nav ? nav.canGoBack : window.history.length > 1) return window.history.back();
      const url = new URL(window.location.href);
      if (more.length > 1) url.searchParams.set("won", more.slice(0, -1).map(write).join(","));
      else url.searchParams.delete("won");
      if (!more.length) url.searchParams.delete("page");
      window.history.replaceState(null, "", url);
    },
  };
}
/** Whether what's behind this page is the screen it stands on, with nothing else open over it: only then is Back that screen's name. */
function onItsOwn(): boolean {
  const nav = typeof window === "undefined" ? undefined : (window as unknown as Browser).navigation;
  const was = nav?.currentEntry ? nav.entries()[nav.currentEntry.index - 1]?.url : null;
  return !was || (new URL(was).pathname === window.location.pathname && !new URL(was).searchParams.has("page"));
}

interface Props {
  /** Which of this screen's `?page=` open it, and on what. */
  pages: Record<string, Level>;
  won: Won | undefined;
  again: CouchHub["again"];
  couchId: string | null;
  me: string;
  /** The screen under it, as Back says it. */
  door: string;
  /** The couch's, and the reader's own games on this season that it hasn't got (withOwn): what the season's page itself is of. */
  here?: Won;
  /** A season's name and picture, where the screen under it has them already: they stand while the read's on its way. */
  early?: WonBand;
  /** It never came: ask again. */
  retry?: (() => unknown) | null;
}

function Pages({ pages, won, here, again, couchId, me, door, early, retry }: Props) {
  const { stack, open, back } = useLevels(pages);
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId);
  // One colour each, as Home and the games have them.
  const look = usePeopleLook(couch ? couch.members.map((m) => ({ id: m.userId, name: m.name })) : (won?.people ?? []).filter((p) => !p.gone).map((p) => ({ id: p.id, name: p.name })));
  const top = stack.length - 1;
  const nameOf = (l: Level): string =>
    l.k === "all" ? "Who’s won" : l.k === "person" ? (l.id === me ? "Your record" : (won?.people.find((p) => p.id === l.id)?.name ?? "")) : ((l.k === "band" ? won?.bands.find((b) => b.id === l.id)?.name : null) ?? "Games won");
  /** Everybody's is a row on a page a door landed on, never on one that's already over it. */
  const whole = (at: number) => (couchId && !stack.slice(0, at).some((l) => l.k === "all") ? () => open({ k: "all" }) : undefined);
  const person = (id: string) => open({ k: "person", id });
  return (
    <LookProvider look={look}>
      {Array.from({ length: DEEPEST }, (_, at) => {
        const l = stack[at];
        const under = stack[at - 1];
        const common = { open: !!l, onClose: at === top ? back : () => {}, back: under ? nameOf(under) : !at && l && onItsOwn() ? door : "Back" };
        const season = l?.k === "band" || l?.k === "season";
        const wait = retry ? <DidntLoad again={retry} /> : <Waiting season={season} />;
        const reading = (w: Won, body: ReactNode) => (
          <WonRead won={w} all={won} me={me} couchId={couchId} again={again}>
            {body}
          </WonRead>
        );
        if (!l)
          return (
            <PushedPage key={at} {...common} title="">
              {null}
            </PushedPage>
          );
        if (l.k === "band" || l.k === "season") {
          const w = !won ? null : l.k === "season" ? seasonIn(here ?? won, l.id) : { ...won, bands: won.bands.filter((b) => b.id === l.id), games: won.games.filter((g) => g.band === l.id), runs: won.runs.filter((r) => r.band === l.id), on: won.on.filter((g) => g.band === l.id) };
          const band: WonBand | undefined = w?.bands[0] ?? (l.k === "season" ? early : undefined);
          return (
            <PushedPage key={at} {...common} title={band?.name ?? "Games won"} head={band ? <SeasonHead band={band} line={w && seasonWords(w, w.people.findIndex((p) => p.id === me))} /> : undefined}>
              {w ? reading(w, <Season whole={whole(at)} />) : wait}
            </PushedPage>
          );
        }
        const them = l.k === "person" && l.id !== me ? (won?.people.findIndex((p) => p.id === l.id) ?? -1) : null;
        return (
          <PushedPage key={at} {...common} title={l.k === "all" ? "Who’s won" : l.id === me ? "Your record" : `You and ${nameOf(l)}`}>
            <div data-whos-won={l.k === "all" ? "all" : l.id === me ? "you" : "two"}>
              {!won ? wait : reading(won, l.k === "all" ? <Everybody onPerson={person} onSeason={(id) => open({ k: "band", id })} /> : l.id === me ? <Yours onPerson={person} whole={whole(at)} /> : them !== null && them >= 0 && won.people.some((p) => p.id === me) ? <Together them={them} /> : <NoGame name={nameOf(l)} />)}
            </div>
          </PushedPage>
        );
      })}
    </LookProvider>
  );
}

/** Till the read's here: a face and its sentence over the table, or a season's games, a card each. */
const Waiting = ({ season }: { season: boolean }) => (
  <div aria-busy role="status" aria-label="Loading" className={`animate-pulse px-4 motion-reduce:animate-none ${season ? "pt-2" : "pt-6"}`}>
    {season ? (
      <>
        <div className="h-[172px] rounded-[6px] bg-card" />
        <div className="mt-2.5 h-[172px] rounded-[6px] bg-card" />
      </>
    ) : (
      <>
        <div className="flex items-center gap-4">
          <span className="size-24 flex-none rounded-[3px] bg-card" />
          <span className="h-20 flex-1 rounded-[3px] bg-card" />
        </div>
        <div className="mt-8 h-[320px] rounded-[4px] bg-card" />
      </>
    )}
  </div>
);
const NoGame = ({ name }: { name: string }) => <p className="type-body px-4 pt-7 text-muted-foreground">{name ? `No finished game with ${name} yet.` : "They aren’t in any of these games."}</p>;

/** Over Home, and over your own page: the couch's read, which both have already. */
export function WhosWon({ hub, couchId, me, on }: { hub: CouchHub | undefined; couchId: string | null; me: string; on: "home" | "you" }) {
  // (The read the screen's already made: asking here is only for when it never came.)
  const q = useCouchHub(couchId);
  const { data: home } = useHome();
  // On no couch there's nobody's to show: a link to it opens the screen it stands on. (A game you're only in is on its own show's pages.)
  if (home && !home.couches.length) return null;
  return <Pages pages={on === "home" ? HOME : { record: { k: "person", id: me } }} won={hub?.won} again={hub?.again ?? []} couchId={couchId} me={me} door={on === "home" ? "Home" : "You"} retry={q.isError && !hub ? () => q.refetch() : null} />;
}
const HOME: Record<string, Level> = { won: { k: "all" }, trophies: { k: "all" } };

/** Over a show's Games tab: that season. The couch's own read, so its numbers are Who's won's, asked for once it's opened (its name and picture are the
 *  tab's, there already); on no couch, the tab's own. */
export function SeasonWon({ seasonId, couchId, own }: { seasonId: string; couchId: string | null; own: Won | undefined }) {
  const me = useMe();
  const open = useSearchParams().get("page") === "archive";
  const q = useCouchHub(open ? couchId : null);
  const told = couchId && !q.isError ? q.data?.won : undefined;
  const won = couchId && !q.isError ? told : own;
  // A game you're only in ("Just this game") is yours wherever you look at its season from, and the couch's read hasn't got it.
  const here = useMemo(() => (told && own ? withOwn(told, own, me.id) : undefined), [told, own, me.id]);
  return <Pages pages={{ archive: { k: "season", id: seasonId } }} won={won} here={here} again={q.data?.again ?? []} couchId={couchId && !q.isError ? couchId : null} me={me.id} door="Games" early={own && seasonIn(own, seasonId).bands[0]} />;
}
