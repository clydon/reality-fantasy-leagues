"use client";

import { ChevronLeft, ChevronRight, MoreHorizontal, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DuePlate } from "../../couch/us/due-plate";
import { DrawnRules } from "../../manage/rules/drawn";
import { EverySetting } from "../../manage/rules/every";
import { Sentences } from "../../manage/rules/sentences";
import { FactRow, RowBox, Rows, RowsHead, Under, ValueRow } from "../../settings/rows";
import { GameTitleCard } from "../../show/game-title";
import { Face } from "../../show/parts";
import { WhoCameIn } from "../../show/replace/came-in";
import { Compare } from "../../show/replace/compare";
import { InFor, On, TeamLine } from "../../show/replace/faces";
import { BothHave, FreeFaces, GoesFirst, PickSheet, PickTitle } from "../../show/replace/pick-someone";
import { num, type Friend, type Place, type Someone } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import { PushedPage } from "../../ui/page";
import { Sheet } from "../../ui/sheet";
import { ShowArt } from "../../ui/show-bar";
import { castOf, COUCH, cupList, friend, type World } from "./couch";
import { useGame, type At, type GameKey } from "./games";
import { NflWaivers } from "./nfl";

export interface ViewProps {
  w: World;
  q: Record<string, string | undefined>;
  me: string;
}
const NAMES: Record<GameKey, string> = { league: "Fantasy league", cup: "Couch Cup", outlast: "Outlast" };

/** The page's top, the show's picture with the game's name on it: as Manage this game has it now. */
export function Top({ art, title, line }: { art: string; title: string; line: string }) {
  return (
    <header className="scp-top !min-h-[150px]">
      <ShowArt seasonId="lab" artUrl={art} name="Survivor" bare className="scp-art" position="50% 22%" />
      <h1 tabIndex={-1} className="type-title text-balance outline-none">
        {title}
      </h1>
      <p className="scp-of">{line}</p>
    </header>
  );
}

const RUNS: Record<string, string | null> = { sam: "Runs it", dev: "Helps run it" };

/** Whoever's in it: as it is now. */
function Playing({ me, can }: { me: string; can: boolean }) {
  return (
    <section>
      <RowsHead>Who’s playing</RowsHead>
      <Rows>
        {COUCH.map((id) => {
          const f = friend(id, me);
          const row = {
            mark: (
              <span className={`rounded-[3px] ${f.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                <Avatar id={id} name={f.name} size={28} />
              </span>
            ),
            title: f.you ? "You" : f.name,
            value: RUNS[id] ?? null,
          };
          return <RowBox key={id}>{can ? <ValueRow {...row} onClick={() => {}} /> : <FactRow {...row} />}</RowBox>;
        })}
      </Rows>
    </section>
  );
}

// ---------- a game's settings ----------

function RulesView({ w, q, me }: ViewProps) {
  const game = (q.g ?? "league") as GameKey;
  const at = (q.at ?? "mid") as At;
  const g = useGame(w, game, at, { ...(q.out ? { out: q.out as never } : {}), ...(game === "outlast" ? { out: "out" as const, people: 4 } : {}) });
  const [open, setOpen] = useState<string | null>(q.open ?? null);
  const every = g.groups.flatMap((x) => x.settings);
  const odd = every.filter((s) => s.usually).length;
  const door = <ValueRow title="Every setting" value={odd ? `${odd} not the usual` : String(every.length)} onClick={() => {}} />;
  const way = q.d ?? "words";
  return (
    <PushedPage open onClose={() => {}} title="Manage this game" back={q.back ?? NAMES[game]} head={<Top art={w.art} title={NAMES[game]} line="Manage this game · Survivor 51" />}>
      <div data-rules-page={way} className="flex flex-col gap-5 px-4 pb-16 pt-3">
        {way === "drawn" ? (
          <DrawnRules list={g.drawn} open={open} onOpen={setOpen} foot={door} />
        ) : way === "list" ? (
          <Rows data="list">
            {g.list.map((r) => (
              <RowBox key={r.id}>
                {r.change ? <ValueRow title={r.title} value={r.value} unfolds={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} /> : <FactRow title={r.title} value={r.value} />}
                {open === r.id && r.change && <Under>{r.change}</Under>}
              </RowBox>
            ))}
            <RowBox>
              <ValueRow title="What’s worth points" onClick={() => {}} />
            </RowBox>
            <RowBox>{door}</RowBox>
          </Rows>
        ) : (
          <Sentences rules={g.rules} open={open} onOpen={setOpen} foot={door} from={g.from} />
        )}
        <Playing me={me} can={me === "sam"} />
        {me === "sam" && (
          <Rows>
            <RowBox>
              <ValueRow title="Name" value={NAMES[game]} onClick={() => {}} />
            </RowBox>
            <RowBox>
              <ValueRow title="Changes so far" value="Yesterday" onClick={() => {}} />
            </RowBox>
          </Rows>
        )}
      </div>
    </PushedPage>
  );
}

function EveryView({ w, q }: ViewProps) {
  const game = (q.g ?? "league") as GameKey;
  const at = (q.at ?? "mid") as At;
  const g = useGame(w, game, at, q.out ? { out: q.out as never } : {});
  return (
    <PushedPage open onClose={() => {}} title="Every setting" back={NAMES[game]}>
      <div className="px-4 pb-16 pt-4">
        <EverySetting groups={g.groups} start={q.open ?? null} only={q.only != null} />
      </div>
    </PushedPage>
  );
}

/** The same rows, before there's a game: Start a game, on a couch that hasn't drafted. */
function MakeView({ w, q }: ViewProps) {
  const g = useGame(w, "league", "start", {});
  const [open, setOpen] = useState<string | null>(q.open ?? null);
  const every = g.groups.flatMap((x) => x.settings);
  return (
    <>
    <PushedPage open onClose={() => {}} title="Start a game" back="Games">
      <div className="flex flex-col gap-4 px-4 pb-28 pt-4">
        <div>
          <h2 className="type-title text-[40px]">Fantasy league</h2>
        </div>
        {q.every != null ? <EverySetting groups={g.groups} start={q.open ?? null} /> : <Sentences rules={g.rules} open={open} onOpen={setOpen} foot={<ValueRow title="Every setting" value={String(every.length)} onClick={() => {}} />} />}
      </div>
    </PushedPage>
      {createPortal(
        <div data-stuck className="nd-fixed-x fixed bottom-0 z-[72] border-t border-border bg-background px-4 pb-4 pt-3">
          <Btn tone="must" wide>
            Start it
          </Btn>
        </div>,
        document.body
      )}
    </>
  );
}

// ---------- somebody's out ----------

interface Case {
  game: string;
  me: string;
  /** The game's own name for it, and which episode's news. */
  ep: number;
  team: Someone[];
  outs: Someone[];
  free: Someone[];
  also?: Record<string, Friend[]>;
  first?: Friend[];
  whose?: string;
  till: string;
  sub?: string;
}

/** Each of the brief's cases, as whoever's looking has it. */
function caseOf(w: World, k: string): Case {
  const c = castOf(w);
  const at = (ep: number) => (x: string) => c.at(x, ep);
  if (k === "first" || k === "for") {
    const taken = ["Patt", "Sharonda", "Lewis", "Rob", "Jelly", "Devin", "Carter", "Eric", "Cristian", "Jenna", "Maggie", "Thien An", "Brady", "Alexis", "Kristin"];
    return k === "first"
      ? { game: "Couch Cup", me: "mo", ep: 3, team: ["Jelly", "Devin"].map(at(3)), outs: [c.at("Rob", 3)], free: c.free(3, taken), first: [friend("rose")], till: "Episode 4" }
      : { game: "Couch Cup", me: "sam", ep: 3, team: ["Sharonda", "Lewis"].map(at(3)), outs: [c.at("Patt", 3)], free: c.free(3, taken), whose: "Rose", till: "Episode 4" };
  }
  if (k === "rose") {
    const x = caseOf(w, "for");
    return { ...x, me: "rose", whose: undefined };
  }
  if (k === "own") {
    const taken = ["Alexis", "Maggie", "Thien An", "Linnea", "Jelly", "Devin", "Sharonda", "Lewis", "Carter", "Eric", "Cristian", "Brady", "Kristin"];
    return { game: "Couch Cup", me: "kim", ep: 5, team: ["Maggie", "Thien An"].map(at(5)), outs: [c.at("Alexis", 5)], free: c.free(5, taken), also: { [c.at("Kilby", 5).id]: [friend("mo")] }, till: "Episode 6" };
  }
  if (k === "merge") {
    const team = ["Maggie", "Devin", "Carter"];
    return { game: "Fantasy league", me: "kim", ep: 6, team: team.map(at(6)), outs: ["Patt", "Jenna"].map(at(6)), free: c.free(6, team), till: "Episode 7", sub: "Fantasy league · the merge" };
  }
  if (k === "none") return { game: "Couch Cup", me: "dev", ep: 7, team: ["Kristin", "Mike"].map(at(7)), outs: [c.at("Brady", 7)], free: [], till: "Episode 8" };
  return { game: "Fantasy league", me: "rose", ep: 7, team: ["Maggie", "Carter", "Sharonda", "Devin"].map(at(7)), outs: [c.at("Brady", 7)], free: c.free(7, ["Maggie", "Carter", "Sharonda", "Devin"]), till: "Episode 8" };
}

/** The case with taps: who's been picked, and by whom they could still be taken. */
function usePicked(w: World, q: ViewProps["q"]) {
  const x = caseOf(w, q.case ?? "shared");
  const byName = (n: string) => x.free.find((f) => f.name.toLowerCase() === n.toLowerCase()) ?? null;
  const [got, setGot] = useState<Someone[]>(() => (q.got ?? "").split(",").filter(Boolean).map((n) => byName(n)!).filter(Boolean));
  const settled = q.settled != null;
  const withOf = (f?: Someone) => (f && x.also?.[f.id] ? [friend(x.me, x.me), ...x.also[f.id]] : undefined);
  const places: Place[] = x.outs.map((out, i) => ({ out, now: got[i] ?? null, unless: got[i] && x.first?.length && !settled ? x.first[0] : null, with: withOf(got[i]) }));
  const onPick = (f: Someone) => setGot((g) => (g.some((y) => y.id === f.id) ? g.filter((y) => y.id !== f.id) : g.length < x.outs.length ? [...g, f] : [...g.slice(0, -1), f]));
  return { x, places, onPick, props: { team: x.team, places, free: x.free, also: x.also, first: settled ? [] : x.first, ifNot: x.outs.length === 1 ? (x.free[0] ?? null) : null, onPick, onCompare: () => {}, by: "Tuesday", till: x.till } };
}

/** What a sheet opens over: the game's page, as far as it shows. */
function Behind({ w, name, children }: { w: World; name: string; children?: ReactNode }) {
  return (
    <div className="relative">
      <div aria-hidden className="absolute inset-x-0 top-0 h-[230px] overflow-hidden">
        <ShowArt seasonId="lab" artUrl={w.art} name="Survivor" bare className="size-full" position="50% 25%" />
        <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.28),rgba(11,14,21,.58)_45%,rgba(11,14,21,.88)_78%,var(--background))]" />
      </div>
      <div className="relative">
        <div className="flex h-14 items-center justify-between px-2.5">
          <span className="flex h-11 items-center gap-0.5 rounded-[3px] bg-background/70 pl-1 pr-3 text-row font-semibold">
            <ChevronLeft className="size-5" aria-hidden />
            Games
          </span>
          <span className="grid size-11 place-items-center rounded-[3px] bg-background/70">
            <MoreHorizontal className="size-5" aria-hidden />
          </span>
        </div>
        <GameTitleCard kicker="Survivor 51" name={name} sentence={null} steps={[40]} />
        {children}
      </div>
    </div>
  );
}

/** Who has whom in Fantasy league, by the season's own ids. */
const HOLD: Record<string, Friend[]> = {
  "kristin-flickinger": [friend("sam"), friend("dev")],
  "mike-pinsky": [friend("mo"), friend("dev")],
  "danny-kilby": [friend("sam"), friend("kim")],
  "thien-an-nguyen": [friend("mo"), friend("dev")],
  "lewis-kelly": [friend("mo"), friend("dev")],
  "eric-macksoud": [friend("sam"), friend("kim")],
  "cristian-chavez": [friend("kim")],
  "jelly-loblack": [friend("sam"), friend("dev")],
};

function PickView({ w, q }: ViewProps) {
  const { x, places, props } = usePicked(w, q);
  if (q.compare != null)
    return (
      <>
        <Behind w={w} name={x.game} />
        <Sheet open onOpenChange={() => {}} title={`In for ${x.outs[0].name}?`} back={{ label: "Back to the faces", onClick: () => {} }}>
          <Compare free={x.free} also={HOLD} chosen={places.filter((p) => p.now).map((p) => p.now!.id)} episode={x.ep} onPick={props.onPick} />
        </Sheet>
      </>
    );
  return (
    <>
      <Behind w={w} name={x.game} />
      <PickSheet open onClose={() => {}} game={x.sub ?? x.game} whose={x.whose} {...props} />
    </>
  );
}

/** The reveal's own screen, its last slide of yours. */
function RevealView({ w, q }: ViewProps) {
  const { x, places, props } = usePicked(w, q);
  const done = places.every((p) => p.now);
  return (
    <div className="dark nd-fixed-x fixed inset-y-0 z-[60] flex flex-col bg-[#0b0a10] text-foreground">
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="type-label text-muted-foreground">Survivor 51 · Episode {x.ep}</span>
        <button type="button" aria-label="Close" className="-mr-2 grid size-11 place-items-center">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex gap-1 px-4" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={`h-[3px] flex-1 rounded-full ${i < 4 ? "bg-foreground/80" : "bg-foreground"}`} />
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 [scrollbar-width:none]">
        <span className="type-kicker mb-2 block text-muted-foreground">{x.game}</span>
        <h2 className="type-caption mb-4 text-balance italic leading-[.95]" style={{ fontSize: "min(40px, 10.2vw)" }}>
          <PickTitle places={places} whose={x.whose} />
        </h2>
        <div className="flex flex-col gap-4 [--card:#0b0a10]">
          <TeamLine team={x.team} places={places} />
          {places[0].with ? <BothHave who={places[0].with} one={places[0].now!} /> : <GoesFirst who={places[0].unless ? [places[0].unless] : done ? [] : (props.first ?? [])} picked={places[0].unless ? places[0].now : null} by="Tuesday" />}
          <FreeFaces free={x.free} also={x.also} chosen={places.filter((p) => p.now).map((p) => p.now!.id)} onPick={props.onPick} ground="#0b0a10" />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-4 pb-4 pt-3">
        {done ? (
          <>
            <span className="min-w-0 text-pretty text-detail text-muted-foreground">You can change it until {x.till}</span>
            <Btn small className="flex-none">
              Done
            </Btn>
          </>
        ) : (
          <>
            <span className="flex min-w-0 items-center gap-2 text-detail leading-tight text-muted-foreground">
              {props.ifNot && <Face src={props.ifNot.photo} name={props.ifNot.name} className="size-7 flex-none rounded-[2px]" />}
              {props.ifNot && `Don’t pick, and ${props.ifNot.name} comes in`}
            </span>
            <Btn small className="flex-none">
              Later
            </Btn>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- where it's said ----------

/** A game's own card on its page: your people, as the page has them, and what became of whoever's out. */
function TeamView({ w, q, me }: ViewProps) {
  const { x, places, props } = usePicked(w, q);
  void props;
  const pts = (n: number | undefined) => num(n ?? 0);
  return (
    <Behind w={w} name={x.game}>
      <section className="mx-4 mt-2 rounded-[4px] bg-card p-3.5">
        <div className="mb-3 flex items-baseline justify-between">
          <b className="type-head">Your team</b>
          <span className="text-detail text-muted-foreground">after Episode {x.ep}</span>
        </div>
        <TeamLine team={x.team} places={places} />
        {q.case === "none" ? (
          <p className="mt-3 border-t border-border pt-2.5 text-body-small text-muted-foreground">Nobody’s left to pick. You play on with {x.team.length}.</p>
        ) : q.case === "out" ? null : places[0].now ? (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-2.5">
            <span className="min-w-0 text-pretty text-body-small font-semibold">
              {places[0].now.name}’s in for {places[0].out.name}
              {places[0].unless && <span className="font-normal text-muted-foreground">, unless {places[0].unless.name} picks {places[0].now.name} first</span>}
            </span>
            <Btn small className="flex-none">
              Change
            </Btn>
          </div>
        ) : (
          <Btn tone="must" wide className="mt-3.5">
            Replace {x.outs[0].name}
          </Btn>
        )}
      </section>
      <section className="mx-4 mt-3 overflow-hidden rounded-[4px] bg-card">
        {[...x.team, ...(places[0].now ? [places[0].now] : [])].map((t) => (
          <div key={t.id} className="flex min-h-[52px] items-center gap-3 border-t border-border px-3.5 py-1.5 first:border-t-0">
            <Face src={t.photo} name={t.name} className="size-9 rounded-[3px]" />
            <b className="type-row flex-1">{t.name}</b>
            <b className="type-num text-num-row">{pts(t.points)}</b>
          </div>
        ))}
        <button type="button" className="nd-press flex min-h-12 w-full items-center justify-between border-t border-border px-3.5 text-left">
          <b className="type-row">Who came in</b>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      </section>
      <span hidden>{me}</span>
    </Behind>
  );
}

function CameView({ w, q, me }: ViewProps) {
  const stage = (q.stage ?? "later") as "waiting" | "picked" | "later";
  const list = cupList(w, me, stage).map((x) => (q.unseen && !x.now && x.whose.id === "rose" ? { ...x, unseen: true } : x));
  return (
    <PushedPage open onClose={() => {}} title="Who came in" back="Couch Cup">
      <div className="px-4 pb-16 pt-4">
        <WhoCameIn list={list} runs={me === "sam"} start={q.open ?? null} />
      </div>
    </PushedPage>
  );
}

/** What the show's Games tab says at its head, in each of the week's states. */
function GamesView({ w, q }: ViewProps) {
  const c = castOf(w);
  const k = q.case ?? "due";
  const tag = "Ep 8";
  const news = (who: ReactNode, words: ReactNode, end?: ReactNode) => (
    <div className="mt-3 flex min-h-[68px] items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5">
      {who}
      <span className="min-w-0 flex-1 text-pretty text-row leading-snug">{words}</span>
      {end}
    </div>
  );
  const duo = (now: Someone, on?: Friend) => (
    <span className="relative block flex-none">
      <Face src={now.photo} name={now.name} className="size-12 rounded-[3px]" />
      {on && <On who={[on]} size={20} />}
    </span>
  );
  const change = (
    <Btn small className="flex-none">
      Change
    </Btn>
  );
  return (
    <div className="px-4 pb-10 pt-5">
      <h1 className="type-section">Games</h1>
      {k === "due" && <DuePlate tag={tag} head="Fantasy league, before you watch, by Wednesday 8 PM" go={{ label: "Replace Brady", onGo: () => {} }} then="Then choose your three." />}
      {k === "in" && news(duo(c.at("Kilby", 7)), <><b className="font-semibold">Kilby’s in for Brady</b><small className="type-small block text-muted-foreground">Fantasy league</small></>, change)}
      {k === "bumped" && news(duo(c.at("Linnea", 3)), <><b className="font-semibold">Linnea’s in for Rob</b><small className="type-small block text-muted-foreground">Rose picked Kilby first</small></>, change)}
      {k === "app" && news(duo(c.at("Mike", 4)), <><b className="font-semibold">Mike’s in for Jenna</b><small className="type-small block text-muted-foreground">You hadn’t picked, so we did</small></>, change)}
      {k === "switch" && news(<InFor out={c.at("Brady", 7)} now={c.at("Kilby", 7)} />, <><b className="font-semibold">From Episode 8, whoever you pick is yours straight away</b><small className="type-small block text-muted-foreground">Everything you’ve played stays as it was</small></>)}
      {k === "shared" && news(duo(c.at("Kilby", 8), friend("mo")), <><b className="font-semibold">Mo picked Kilby too</b><small className="type-small block text-muted-foreground">Now you’ve both got Kilby</small></>)}
    </div>
  );
}

export const VIEWS: Record<string, (p: ViewProps) => ReactNode> = {
  rules: RulesView,
  every: EveryView,
  make: MakeView,
  pick: PickView,
  reveal: RevealView,
  team: TeamView,
  came: CameView,
  games: GamesView,
  nfl: NflWaivers,
};
