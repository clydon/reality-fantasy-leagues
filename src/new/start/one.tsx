"use client";

// The page of the one you tapped (docs/design-round/game-board-shape.md, "Start a game"): its cover for a head, its name with a pencil, how it goes in three, and the very block its settings
// are once it's going, so making a game and changing it are the same page. Where its whole first move is one tap, that's first (first-tap.tsx). It holds nothing: the game's its opener's.
import { useMemo, useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, Heart, Pencil, Play } from "lucide-react";
import { stepsOf } from "@/lib/game/game-steps";
import { KIND_LINES } from "@/lib/game/start-gallery/menu.js";
import { NIGHT, oftenOf, SPORT_LINES } from "@/lib/game/start-gallery/wall.js";
import { fantasyPoints } from "@/lib/sports/game-ways";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useQuery } from "@tanstack/react-query";
import { useWhatIfs } from "../data";
import { askWords, firstAsk } from "../couch/ready/ready";
import { epOf, say } from "../couch/gallery-bold/model";
import type { Mark } from "../couch/gallery-bold/sport";
import { whoseOf } from "../couch/gallery-bold/whose";
import { Cover, COVER_H } from "../covers/cover";
import { useCovers } from "../covers/parts";
import { MakeBoard } from "./board";
import { Steps } from "../manage/board/steps";
import { TopRow } from "../manage/board/view";
import { Frame, Label, Levers, Picks } from "../manage/board/controls";
import { Replay } from "../play/replay";
import { allowanceLine, tryPreview, type PreviewAllowance } from "../preview/ask";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { FirstTap, type TapAnswer } from "./first-tap";
import { StartIt } from "./foot";
import { StartFrame } from "./frame";
import { OwnMoments } from "./own-moments";
import { PickFrom, type PickTeam } from "./pick-from";
import { behindOf, boardOf, hears, isOne, nameSaid, offOf, shortOf, spanOf, startsOf, whenSaid, type On, type Setting } from "./setting";
import type { FirstTapped, Starting } from "./use-start";
import { WhatCounts } from "./what-counts";

/** Its head, the same while what's under it is still being read: its cover, the way back on it, and what it's called. */
export function OneHead({ kind, n, bots = 0, name, line, often, onBack, onName, children }: { kind: string; n?: number; bots?: number; name: string; line?: ReactNode; often?: ReactNode; onBack: () => void; onName?: () => void; /** At the cover's right: Preview. */ children?: ReactNode }) {
  const top = { top: "calc(10px + env(safe-area-inset-top, 0px))" };
  return (
    <header data-one={kind} className="relative overflow-hidden">
      <span className="relative block" style={{ height: `calc(${COVER_H.head}px + env(safe-area-inset-top, 0px))` }}>
        <Cover kind={kind} size="head" n={n} bots={bots} />
      </span>
      <button type="button" data-start-back onClick={onBack} className="nd-press absolute left-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/80 pl-2 pr-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground" style={top}>
        <ChevronLeft className="size-5" aria-hidden />
        All games
      </button>
      {children && <span className="absolute right-2.5" style={top}>{children}</span>}
      <div className="px-4 pb-3 pt-3.5">
        <span className="flex items-center gap-1">
          <Dialog.Title className="type-title min-w-0 text-balance [overflow-wrap:anywhere]" style={{ fontSize: 42, lineHeight: 0.86 }}>{name}</Dialog.Title>
          {onName && (
            <button type="button" data-one-name aria-label="Change its name" onClick={onName} className="nd-press -my-1 grid size-11 flex-none place-items-center text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground">
              <Pencil className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </span>
        {(line || often) && (
          <p className="mt-2 flex items-baseline justify-between gap-3 text-row font-semibold">
            <span className="min-w-0">{line}</span>
            {often && <span className="flex-none text-muted-foreground">{often}</span>}
          </p>
        )}
      </div>
    </header>
  );
}

/** Its name, before there's a game to rename. */
export function NameIt({ name: was, onName, onClose }: { name: string; onName: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(was);
  const clean = name.trim().replace(/\s+/g, " ");
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Its name">
      <form
        data-name-it
        className="flex items-center gap-2 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (clean) onName(clean);
          onClose();
        }}
      >
        <input aria-label="The game’s name" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} className="h-12 min-w-0 flex-1 rounded-[3px] bg-secondary px-3.5 text-body font-semibold outline-1 -outline-offset-1 outline-input focus-visible:outline-2 focus-visible:outline-foreground" />
        <Btn type="submit" tone="must" className="!h-12 flex-none" disabled={!clean}>Save</Btn>
      </form>
    </Sheet>
  );
}

/** Played before it's started: on a made-up season, where the desk has that open, and as it would have gone for the couch on the episodes they've seen. */
function usePreview(on: On, x: Setting) {
  const { input } = on;
  const { base } = x;
  const show = !on.sport;
  const allowed = useQuery({
    queryKey: ["new-design", "preview-allowance"],
    queryFn: async () => {
      const r = await fetch("/api/previews/allowance");
      return r.ok ? ((await r.json()) as PreviewAllowance) : null;
    },
    enabled: show,
    staleTime: 30_000,
  }).data;
  const played = useWhatIfs(show ? input.seasonId : null, input.couch.id).data?.kinds.some((k) => k.id === base.id) ?? false;
  const go = () => {
    const ask = { season: input.seasonId, couch: input.couch.id, game: { base: base.id, spec: x.g.spec as unknown as Record<string, unknown> }, name: nameSaid(x, input), back: window.location.pathname + window.location.search };
    if (!tryPreview(ask)) toast.quiet("This tab can’t keep it. Allow it to store things, then try again");
  };
  return { try: allowed?.open ? { go, left: allowanceLine(allowed) } : null, played };
}

const Row = ({ data, name, value, icon, onClick, pressed }: { data: string; name: string; value?: ReactNode; icon?: ReactNode; onClick: () => void; pressed?: boolean }) => (
  <button type="button" data-tail={data} aria-pressed={pressed} onClick={onClick} className="nd-press flex min-h-[54px] w-full items-center gap-3 border-t border-border px-3.5 py-1.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
    <b className="min-w-0 flex-1 text-row font-bold">{name}</b>
    {value && <span className="flex-none text-row font-semibold text-muted-foreground">{value}</span>}
    {icon ?? <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />}
  </button>
);

export interface OneProps {
  open: boolean;
  onBack: () => void;
  on: On;
  /** What the catalogue reads of the season (Start a game's `wizard.page`). */
  x: Setting;
  onChange: (x: Setting) => void;
  starting: Starting;
  /** What's asked of the season is on its way again. */
  waiting: boolean;
  /** Which start it's on, and another. */
  late: boolean;
  onStarts: (ask: { late: boolean; catchUp: number | "here" | null }) => void;
  /** Who there is to choose from, as far as they've seen (names as the season has them). */
  people: { name: string; first: string; photo: string | null; colour?: string | null }[];
  marks?: Map<string, Mark>;
  /** Over everything else on it: the question to write, the moment to choose; and what of it isn't done yet, in place of the game. */
  lead?: ReactNode;
  undone?: string | null;
  saved: boolean;
  onSave: () => void;
  onInvite?: () => void;
  /** What kind of show it is, for what tends to happen on one. */
  flavor: string;
  over?: ReactNode;
}

const lastWord = (name: string) => name.trim().split(/\s+/).pop() ?? name;
/** The words under its name: what they typed, else the kind's own. */
const lineOf = (on: On, x: Setting): ReactNode => (x.said ? `“${x.said}”` : say(SPORT_LINES[x.base.id] ?? KIND_LINES[x.base.id] ?? x.base.plain, on.input.nouns, true).replace(/'/g, "’").replace(/\.$/, ""));

/** How much of you it takes, said whole where there's room for it. */
function oftenSaid(on: On, x: Setting): string | null {
  if (x.said) return null;
  if (isOne(x.g.spec)) return Object.values(NIGHT as Record<string, Record<string, [string, string]>>).map((g) => g[x.base.id]?.[0]).find(Boolean) ?? null;
  const each = `Every ${on.input.ep.toLowerCase()}`;
  const often = oftenOf(x.base.effort, each);
  return often === "Once" ? "Pick once" : often;
}

export function One(p: OneProps) {
  const { on, x, starting } = p;
  const { gm, o, input, sport } = on;
  const [sheet, setSheet] = useState<"name" | "preview" | "own" | "rules" | null>(null);
  const close = () => setSheet(null);
  // A sport's players are the covers' own, tonight's or the league's best known: the server sends none with it.
  const { people: players } = useCovers();
  const board = useMemo(() => ({ ...boardOf(o), ...(sport ? { cast: players.map((c) => ({ id: c.name, name: c.name, photo: c.photo, colour: c.colour ?? null })) } : {}) }), [o, sport, players]);
  const { spec, bots } = x.g;
  const put = (s: typeof spec) => p.onChange({ ...x, g: { ...x.g, spec: s } });
  const one = isOne(spec);
  const short = shortOf(on, x);
  const off = p.undone ?? (short ? "Not enough players" : offOf(on, x, p.waiting));
  const behind = behindOf(on, x);
  const starts = startsOf(on, spec, { late: p.late });
  const preview = usePreview(on, x);
  const name = nameSaid(x, input);

  // Its whole first move, where one tap makes it.
  const ask = useMemo(() => (p.undone || sport ? null : firstAsk(gm, spec, p.people.length)), [p.undone, sport, gm, spec, p.people.length]);
  const single = ask && ((ask.kind === "pick" && ask.n === 1) || (ask.kind === "question" && !ask.more)) ? ask : null;
  const from = spanOf(spec).from;
  const tap = single && (single.kind === "question" && single.answer !== "person" ? false : !p.people.length) ? null : single;
  const answers: TapAnswer[] = !tap
    ? []
    : tap.kind === "question" && tap.answer !== "person"
      ? tap.answer === "yesNo" ? [{ id: "yes", says: "Yes" }, { id: "no", says: "No" }] : [{ id: "over", says: `Over ${tap.line}` }, { id: "under", says: `Under ${tap.line}` }]
      : p.people.map((c) => ({ id: c.name, says: c.first, photo: c.photo, colour: c.colour }));
  const tapped = (a: TapAnswer) => {
    if (!tap) return;
    const first: FirstTapped["first"] = tap.kind === "question" ? { answers: { [tap.id]: a.id } } : { people: [a.id] };
    void starting.start(on, x, { first, says: a.says }, { late: p.late });
  };

  // A sport's own two, in the parts they're of.
  const league = sport?.league ?? null;
  const whose = league ? whoseOf(o, spanOf(spec)) : null;
  const teams: PickTeam[] = (whose?.teams ?? []).map((t) => ((m) => ({ id: t.id, short: m?.short ?? t.short, abbr: m?.abbr ?? lastWord(t.name).slice(0, 3).toUpperCase(), color: m?.color ?? null, key: league ? teamKeyOf(league, t.id) : null }))(p.marks?.get(t.id)));
  const came = (x.came.score as { by?: string; points?: Record<string, number> } | undefined) ?? {};
  const also = (id: string): ReactNode =>
    !league ? null
    : (id === "team" || id === "pick") && whose ? <PickFrom spec={spec} teams={teams} held={whose.limit} onSpec={put} />
    : id === "points" ? <WhatCounts spec={spec} league={league} points={came.by === "stats" && came.points ? came.points : fantasyPoints(gm, spec, input.pg)} onSpec={put} />
    : null;

  // What scores on a show can have a thing of the couch's own in it.
  const ownPoints = !sport && !!input.couch.id && (gm.expand(spec).score as { by?: string } | undefined)?.by === "moments" && !Array.isArray(spec.stages);
  const rules = sheet === "rules" ? gm.check(spec, { ...input.pg, bots: bots?.n ?? 0 }) : null;

  return (
    <StartFrame
      open={p.open}
      onClose={p.onBack}
      data="one"
      foot={<StartIt when={whenSaid(on, spec)} hears={hears(on, spec)} off={off} busy={starting.busy} onStart={() => void starting.start(on, x, null, { late: p.late })} />}
      over={
        <>
          {p.over}
          {sheet === "name" && <NameIt name={name} onName={(to) => p.onChange({ ...x, name: to })} onClose={close} />}
          {sheet === "own" && <OwnMoments flavor={p.flavor} of={x.own} onChange={(own) => p.onChange({ ...x, own })} onClose={close} />}
          <Sheet open={sheet === "preview"} onOpenChange={(v) => !v && close()} title="Preview">
            <div data-one-preview className="flex flex-col gap-4 pb-2">
              {preview.played && input.couch.id && <Replay seasonId={input.seasonId} couchId={input.couch.id} kind={x.base.id} />}
              {preview.try && <Btn wide data-one-try onClick={preview.try.go}>Play it on a made-up season</Btn>}
              {preview.try && <p className="-mt-2 text-center text-body-small text-muted-foreground">{preview.try.left}</p>}
            </div>
          </Sheet>
          <Sheet open={sheet === "rules"} onOpenChange={(v) => !v && close()} title="Every rule">
            <div data-one-rules className="flex flex-col gap-3 pb-2 text-row leading-snug">
              {rules?.sentence && <p className="font-semibold">{rules.sentence}</p>}
              {(rules?.rules ?? []).map((r, i) => <p key={i} className="border-t border-border pt-3 text-muted-foreground">{r}</p>)}
            </div>
          </Sheet>
        </>
      }
    >
      {/* (With its question under it, what it asks is said there: once.) */}
      <OneHead kind={x.kind ?? x.base.id} n={numberOf(spec)} bots={bots?.n ?? 0} name={x.kind === "own" ? "Your own" : name} line={(tap && !x.said) || x.kind ? null : lineOf(on, x)} often={tap || x.kind ? null : oftenSaid(on, x)} onBack={p.onBack} onName={x.kind ? undefined : () => setSheet("name")}>
        {(preview.try || preview.played) && !p.undone && (
          <button type="button" data-one-preview-open onClick={() => (preview.played || !preview.try ? setSheet("preview") : preview.try.go())} className="nd-press flex h-11 items-center gap-1.5 rounded-[4px] bg-background/80 px-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
            <Play className="size-4 fill-current" aria-hidden />
            Preview
          </button>
        )}
      </OneHead>
      <div data-one-page={x.kind ?? x.base.id} className="px-4 pb-6">
        {x.cant?.map((c) => (
          <div key={c.what} data-one-cant className="mb-2 rounded-[4px] bg-card px-3.5 py-3">
            <b className="block text-row font-bold leading-tight">Not in it: {c.what}</b>
            <p className="mt-1 text-body-small leading-snug text-muted-foreground">{c.why}</p>
          </div>
        ))}
        {p.lead}
        {tap && answers.length > 0 && <FirstTap key={x.base.id} question={curly(say(askWords(tap, epOf(input, typeof from === "number" ? from : input.from, "long"), input.nouns.people, o.stillWord), input.nouns, true))} answers={answers} faces={tap.kind !== "question" || tap.answer === "person"} busy={starting.busy} off={!!off} onTap={tapped} />}
        {!p.undone && (
          <MakeBoard
            on={board}
            page={o.wizard!.page}
            g={x.g}
            came={x.came}
            onChange={(g) => p.onChange({ ...x, g })}
            without={one ? ["season"] : undefined}
            onInvite={p.onInvite}
            also={also}
            top={
              <>
                {short && (
                  <TopRow data="short" must mark={<b className="type-num text-num">!</b>} title={short.title} line={short.line}>
                    <Btn className="h-11 flex-none px-3.5" data-one-share onClick={() => p.onChange(short.share)}>Share them</Btn>
                  </TopRow>
                )}
                {behind && (
                  <TopRow data="behind" mark={<Avatar id={behind.userId} name={behind.name} size={40} />} title={`${behind.name} is ${behind.behind} behind`} line="They’d miss a turn">
                    {behind.waits && <Btn className="h-11 flex-none px-3.5" data-one-wait onClick={() => p.onChange({ ...x, g: { ...x.g, paced: true, run: { ...x.g.run, pace: "own" } } })}>Wait for them</Btn>}
                  </TopRow>
                )}
                {starts.length > 1 && (
                  <Levers className="mb-2">
                    <Frame tall data="starts">
                      <Label>Starts with</Label>
                      <div className="mt-2.5">
                        <Picks
                          name="Starts with"
                          on={starts.find((s) => s.on)?.id}
                          onPick={(id) => p.onStarts(starts.find((s) => s.id === id)!.ask)}
                          options={starts.map((s) => ({ v: s.id, data: s.id, says: <span className="flex flex-col items-center gap-0.5"><b className="text-balance text-row font-bold leading-tight">{curly(s.says)}</b><span className="text-detail font-semibold text-muted-foreground">{s.under}</span></span> }))}
                        />
                      </div>
                    </Frame>
                  </Levers>
                )}
                <Steps of={stepsOf(spec, { part: board.season.part, sport: league })} />
              </>
            }
          >
            <div className="mt-6 overflow-hidden rounded-[4px] bg-card">
              {ownPoints && <Row data="own" name="Your own points" value={x.own.length || undefined} onClick={() => setSheet("own")} />}
              <Row data="rules" name="Every rule" onClick={() => setSheet("rules")} />
              <Row data="save" name={p.saved ? "Saved" : "Save it for later"} pressed={p.saved} icon={<Heart className={`-mr-0.5 size-5 flex-none ${p.saved ? "fill-current" : ""}`} strokeWidth={2.25} aria-hidden />} onClick={p.onSave} />
            </div>
          </MakeBoard>
        )}
      </div>
    </StartFrame>
  );
}

const curly = (t: string) => t.replace(/'/g, "’");
/** The game's own number, where its cover has one. */
const numberOf = (s: Setting["g"]["spec"]): number | undefined => {
  const at = s as { score?: { bank?: { start?: number } }; rank?: { race?: { to?: number } } };
  return at.score?.bank?.start ?? at.rank?.race?.to ?? undefined;
};
