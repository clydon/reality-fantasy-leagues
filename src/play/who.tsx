"use client";

// Who's going in, asked once, of somebody who's never said (2026-12-27: the door has its name's field only under a friend's letters, so a tap on Join or Start a private room took a stranger in as
// "Quick Rose", with a face they'd never seen). It's one step: the face they'd have, a name to type or not, and in. What they'd be called with none is on the button, so nobody's anybody by surprise.
// And over it, what they're going into (the user, the same day, of a link to a public room: "there's very little context what someone's joining"): whoever's only tapped a link in a text has to know
// which game it is and whether it's on, what there is to do, and who's there. Never the score: they may be saving it. A friends' room's own link is this page too, and says whose it is.
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import type { GameOn } from "../../rooms/src/protocol";
import { dealtFace } from "../lib/faces";
import { readHere } from "../lib/party";
import { winOf } from "../lib/sports/call-points";
import { teamKeyOf } from "../lib/sports/team-badge";
import { TeamMark } from "../new/sports/parts";
import { Table, type OnTable } from "../new/sports/midgame/table";
import { hourOf, type Card } from "./board";
import { TABLE } from "./computers";
import { readMe, readNamed, writeNamed, type Me } from "./keep";
import { calledOf, MeRow } from "./me";
import { useNowish, whenOf } from "./open-door";
import { Bar, Fields, Fit } from "./parts";
import { Face, FacesContext } from "./pet";
import { NFL } from "./sports";

/** Somebody with no name, who hasn't been asked for one. Signed in, they've the app's. */
export const nobodyYet = () => !readHere() && !readMe()?.name.trim() && !readNamed();

/** What they're on their way into, as far as it's known. */
export interface Into {
  /** ESPN's of it, which has how far on it is; null till it's here. */
  card: Card | null;
  /** The room's own word on it, where letters found one. */
  game?: GameOn | null;
  /** How many people, and a few of their faces; undefined till it's known. Nobody's name: that's for whoever's in it. */
  here?: number;
  faces?: [face: string, colour: string][];
  /** A friends' room: whose. */
  host?: { name: string; face: string; colour: string };
  /** There's no such game to join any more. */
  over?: boolean;
}

export function WhoGoes({ me, onMe, title, into, line, off, finding = false, letters, onGo, onBack, onOver }: { me: Me | null; onMe: (m: Me) => void; /** Null: a room that isn't one yet. */ into: Into | null; title: string; /** What Join comes to, where that isn't only who they'll be. */ line?: string; /** Nobody new's let in just now. */ off?: boolean; /** What some letters are is being asked: nothing's asked of them till it's known, and it may be a public room they go straight into. */ finding?: boolean; /** The friends' room it is, by its letters. */ letters?: string; onGo: () => void; onBack: () => void; /** To what there is instead. */ onOver?: () => void }) {
  // (In braces: a browser may hand back a promise for it, and an effect hands back only what undoes it.)
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  const go = () => {
    writeNamed();
    if (me) onMe(me);
    onGo();
  };
  const teams = into?.card?.teams.map((t): [string, string] => [t.name, t.color ?? ""]) ?? into?.game?.teams;
  const end = <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />;
  return (
    <main data-page="who" data-door={letters && "found"} data-found={letters} className="relative isolate min-h-[100svh] overflow-hidden px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[460px]">
        {teams && (
          <span className="gl-fade block">
            <Fields sides={teams.map((t) => ({ name: t[0], color: t[1] || null }))} lit="both" />
          </span>
        )}
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.2),#06080c)]" />
      </span>
      <div className="flex justify-end pt-[calc(12px+env(safe-area-inset-top,0px))]">
        <button type="button" data-back aria-label="Back" onClick={onBack} className="nd-press -mr-1.5 grid size-11 place-items-center rounded-full bg-black/40 focus-visible:outline-2 focus-visible:outline-white">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {into ? <Which into={into} teams={teams} finding={finding} /> : <h1 className="type-title gl-54 mb-5 mt-[7svh] leading-none">Who’s playing?</h1>}
      {into?.over ? (
        <div className="mt-6">
          <Bar data="over" title="See what’s on" line="And games to play back" onClick={onOver} end={end} />
        </div>
      ) : finding ? (
        <div className="mt-4 h-[134px]" />
      ) : (
        // (High on the page: the keyboard comes up under it.)
        <form
          className={into ? "mt-4" : ""}
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <MeRow me={me} onMe={onMe} />
          <div className="mt-2">
            <Bar type="submit" data={letters ? "join" : "who-go"} disabled={!me || off} tone={off ? "glass" : "must"} title={title} line={line ?? (me ? `As ${calledOf(me)}` : "\u00a0")} end={!off && end} />
          </div>
        </form>
      )}
      {into && <HowItGoes league={into.card?.league ?? into.game?.league ?? NFL} />}
    </main>
  );
}

/** The game, what there is to do, and who's there. Each has its place held till it's known. */
function Which({ into, teams, finding }: { finding: boolean; into: Into; teams?: [string, string][] }) {
  const { card, game, here, faces = [], host, over } = into;
  const now = useNowish();
  const starts = card?.starts ?? game?.starts;
  const live = card?.mode === "live" && !/^On now/.test(card.when) ? `On now${/^On /.test(card.when) ? "" : ","} ${card.when.replace(/^(Half|On )/, (x) => x.toLowerCase())}` : null;
  const when = over ? "It’s over" : (live ?? (card ? whenOf(card, now, true) : starts == null ? (finding ? "Finding it" : "") : game?.mode === "back" ? "Played back together" : starts <= now ? "On now" : `Starts at ${hourOf(starts)}`));
  const on = !over && (card ? card.mode === "live" : game?.mode === "live" && starts != null && starts <= now);
  if (over && !teams) return <h1 className="type-title gl-54 mt-[7svh] leading-none">That one’s over</h1>;
  const bots = host || here == null ? 0 : Math.max(0, TABLE - here);
  return (
    <div data-into={teams?.map((t) => t[0]).join(" at ") ?? ""} className="-mt-8">
      <h1 className="grid grid-cols-2 gap-5 text-center max-[359px]:gap-3 max-[359px]:pr-6" aria-label={teams?.map((t) => t[0]).join(" at ")}>
        {[0, 1].map((i) => {
          const t = card?.teams[i];
          return (
            <span key={i} className="flex h-[118px] min-w-0 flex-col items-center">
              <span className="grid size-16 place-items-center">{t?.abbr && <TeamMark abbr={t.abbr} color={t.color} alt={t.alt} size="lg" team={t.id ? teamKeyOf(card?.league ?? NFL, t.id) : null} />}</span>
              <b className="type-title mt-2 block w-full leading-none">{teams && <Fit max={40}>{teams[i][0]}</Fit>}</b>
            </span>
          );
        })}
      </h1>
      <p data-when className="flex h-7 items-center justify-center gap-2 text-row font-bold">
        {on && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
        {when}
      </p>
      {!over && (
        <>
          <p className="gl-20 mt-3 text-balance text-center font-semibold leading-snug">Call what happens next, with everybody else watching. Free, no account.</p>
          <div data-who-is-in={here ?? ""} className="mt-3 flex h-11 items-center justify-center gap-2.5 text-body font-bold leading-tight">
            {host ? (
              <>
                <Face face={host.face} colour={host.colour} size={36} />
                <span className="min-w-0 truncate">
                  {host.name}’s room{here ? `, ${here} here` : ""}
                </span>
              </>
            ) : (
              here != null && (
                <>
                  {faces.length > 0 && (
                    <span className="flex flex-none gap-1">
                      {faces.slice(-4).map(([face, colour], i) => (
                        <Face key={i} face={face} colour={colour} size={32} />
                      ))}
                    </span>
                  )}
                  <span className="min-w-0">{!here ? <span className="block text-balance text-center">Bots are keeping seats warm. Real people take their places as they come.</span> : `${here === 1 ? "1 person" : `${here} people`}${bots ? ` and ${bots === 1 ? "a bot" : `${bots} bots`}` : ""} in it`}</span>
                </>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** How a question goes, on the card everybody has it on (new/sports/midgame/table.tsx, which is on this page to play alone with): asked, everybody's chips down, and who was right. Nobody real, and
 *  said to be an example; the chips that are put down with yours are yours, in your own face. */
const FRIENDS: [who: string, name: string, colour: string][] = [["demo-dev", "Dev", "#5089c9"], ["demo-rose", "Rose", "#e86f9a"], ["demo-mo", "Mo", "#8db85e"]];
const DOWN: (OnTable & { at: number })[] = [
  { who: "demo-dev", name: "Dev", you: false, answer: "yes", bet: 20, at: 1_100 },
  { who: "demo-rose", name: "Rose", you: false, answer: "no", bet: 40, at: 1_900 },
  { who: "you", name: "You", you: true, answer: "yes", bet: 20, at: 2_900 },
  { who: "demo-mo", name: "Mo", you: false, answer: "no", bet: 10, at: 3_800 },
];
const [SHUTS, TOLD_AT, AGAIN] = [5_200, 6_800, 12_500];
function HowItGoes({ league }: { league: string }) {
  const demo = DEMO[league.split("/")[0]] ?? DEMO.football;
  const [still] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [run, setRun] = useState({ n: 0, step: still ? DOWN.length : 0 });
  useEffect(() => {
    if (still) return;
    const ts = [...DOWN.map((x) => x.at), SHUTS, TOLD_AT].map((ms, i) => window.setTimeout(() => setRun((r) => ({ ...r, step: i + 1 })), ms));
    ts.push(window.setTimeout(() => setRun((r) => ({ n: r.n + 1, step: 0 })), AGAIN));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [still, run.n]);
  const faces = useMemo(() => new Map(FRIENDS.map(([who, , colour]) => [who, { face: dealtFace(who), colour }])), []);
  const on = DOWN.slice(0, run.step);
  const [shut, told] = [run.step > DOWN.length, run.step > DOWN.length + 1];
  return (
    <section className="pt-6">
      <h2 className="type-head">A question every few minutes</h2>
      <div data-how-it-goes inert aria-hidden className="mt-2 h-[262px] overflow-hidden">
        <FacesContext value={faces}>
          <Table key={run.n} id={`demo${run.n}`} lead="Say, for example" ask={demo.ask} mark={null} league={league} answers={demo.answers} phase={told ? "told" : shut ? "closed" : on.some((x) => x.you) ? "mine" : "ask"} bet={20} left={200} on={on} told={told ? demo.told : null} />
        </FacesContext>
      </div>
    </section>
  );
}
/** One of each sport's own, at about the odds it's asked at, and Yes it was. */
const demoOf = (ask: string, pc: number, fact: string) => ({ ask, answers: [{ value: "yes", label: "Yes", pc }, { value: "no", label: "No", pc: 100 - pc }], told: { right: "yes", fact, points: winOf(20, pc) } });
const DEMO: Record<string, ReturnType<typeof demoOf>> = {
  football: demoOf("A touchdown on this drive?", 38, "Touchdown"),
  basketball: demoOf("Does the next trip down the floor score?", 47, "Three-pointer"),
  hockey: demoOf("Does anybody score in the next 5 minutes?", 39, "Goal"),
};
