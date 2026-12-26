"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Shuffle } from "lucide-react";
import { deal, often, shares, WORDS_MOST, wontDo, type Put } from "@/lib/game/sip/deal";
import { useMe } from "../session";
import { LookProvider, useLook, usePeopleLook } from "../show/people-look";
import { StartFrame } from "../start/frame";
import { Avatar } from "../ui/bars";
import { secondTap, useAction } from "../ui/busy";
import { MustPlate } from "../ui/must-plate";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { tintOf, Whose } from "./foot";
import { Ground, type SipGround } from "./ground";
import { latestSip, placeKey, sipApi, useSip, type SipBank, type SipPlace } from "./table";

// Take a sip's deal (docs/PLAN-show-calls.md, "Take a sip"; the drawing: story-games' sip.tsx): everybody's one card, and the one for everybody, each with about how often it comes. Before anybody's
// playing it's this phone's own, dealt as often as you like, and it's the couch's from Watch along on; once it's on the table, what's done here is done for everybody, with Undo.

interface Laid extends Put {
  n: number | null;
}

/** Last time's cards with this time's people: the last of them was everybody's. */
function again(words: string[], b: SipBank, people: string[]): Laid[] | null {
  const n = (w: string) => b.bank.find((c) => c.words === w)?.n ?? null;
  const groups = shares(people);
  if (words.length < groups.length + 1) return null;
  const next = [...groups.map((who, i): Laid => ({ words: words[i], who, n: n(words[i]) })), { words: words.at(-1)!, who: "all" as const, n: n(words.at(-1)!) }];
  return wontDo(next, b.bank) ? null : next;
}
const seedOf = () => Math.random().toString(36).slice(2);

interface DealProps {
  open: boolean;
  onClose: () => void;
  place: SipPlace;
  /** "Survivor", "Bengals at Colts", and which one: "Episode 8", "Today · 4:30 PM". */
  name: string;
  when: string;
  on: SipGround;
  /** Where you are in it, from inside its watch along; null anywhere else. */
  at?: () => number | null;
  /** Watch along: from inside it, back to it. */
  onWatch: () => void;
  over?: ReactNode;
}

/** The people's colours are the couch's own, wherever it's opened from. */
export function SipDeal(p: DealProps & { couch: { id: string; name: string }[] }) {
  const look = usePeopleLook(p.couch);
  return (
    <LookProvider look={look}>
      <Deal key={placeKey(p.place)} {...p} />
    </LookProvider>
  );
}

const NOWHERE = () => null;
function Deal({ open, onClose, place, name, when, on, at = NOWHERE, onWatch, over }: DealProps) {
  const me = useMe();
  const { sip } = useSip(place);
  const bank = useQuery({ queryKey: ["new-design", "sip-bank", placeKey(place)], queryFn: async () => (await Promise.all([sipApi.bank(place), sipApi.read(place, at())]))[0], enabled: open, staleTime: 0, gcTime: 60_000, refetchOnMount: "always" });

  // ---------- the cards: the table's, else this phone's own deal ----------
  const [mine, setMine] = useState<Laid[] | null>(null);
  const [seed] = useState(seedOf);
  const [round, setRound] = useState(1);
  const [been, setBeen] = useState<string[]>([]);
  const b = bank.data ?? null;
  const people = useMemo(() => sip?.people.map((p) => p.id) ?? b?.people.map((p) => p.id) ?? [me.id], [sip, b, me.id]);
  const players = useMemo(() => (sip ? [...new Set(sip.cards.flatMap((c) => (c.who === "all" ? [] : c.who)))] : people), [sip, people]);
  const names = sip?.people ?? b?.people ?? [{ id: me.id, name: me.name }];
  const first = useMemo<Laid[] | null>(() => {
    if (!b) return null;
    const who = b.people.map((p) => p.id);
    return (b.same && again(b.same, b, who)) ?? deal({ bank: b.bank, people: who, seed, not: b.not });
  }, [b, seed]);
  const [draft, setDraft] = useState<Laid[] | null>(null);
  const cards: Laid[] | null = sip ? (mine ?? [...sip.cards]) : sip === undefined ? null : (draft ?? first);
  const going = useAction();
  const playing = !!sip?.in;

  /** The table laid for everybody: here at once, and as it was should it be a no. */
  const lay = async (next: Laid[]): Promise<boolean> => {
    if (!sip) return false;
    setMine(next);
    try {
      await sipApi.act(place, { put: next.map(({ words, who }) => ({ words, who })), round: sip.round }, at());
      return true;
    } catch (e) {
      toast.quiet((e as Error).message || "That didn't go through");
      void sipApi.read(place, at()).catch(() => {});
      return false;
    } finally {
      setMine(null);
    }
  };
  const dealAgain = () => {
    if (!b || !cards || secondTap()) return;
    const out = [...been, ...(b.not ?? []), ...cards.map((c) => c.words)];
    setBeen(out);
    setRound((r) => r + 1);
    const who = sip ? [...new Set([...players, me.id])] : people;
    const next = deal({ bank: b.bank, people: who, seed, round: round + 1, not: out });
    if (!sip) return setDraft(next);
    const was = [...sip.cards];
    void lay(next).then((ok) => ok && toast("Dealt again", { undo: () => void sipApi.read(place, at()).then(() => putBack(was)) }));
  };
  const putBack = (was: Laid[]) => void sipApi.act(place, { put: was.map(({ words, who }) => ({ words, who })), round: latestSip(place)?.round ?? 0 }, at()).catch((e: Error) => toast.quiet(e.message));

  // ---------- one of your own ----------
  const [writing, setWriting] = useState(false);
  const write = async (i: number, words: string) => {
    if (!cards) return;
    const next = cards.map((c, k) => (k === i ? { ...c, words, n: null } : c));
    const why = wontDo(next, b?.bank ?? []);
    if (why) return void toast.quiet(why);
    if (!sip) setDraft(next);
    else if (!(await lay(next))) return;
    setWriting(false);
  };

  const go = () =>
    void going.run(async () => {
      if (sip === null && cards) await sipApi.act(place, { put: cards.map(({ words, who }) => ({ words, who })), round: 0 }, at()).catch(async (e: Error & { status?: number }) => {
        // Somebody on the couch dealt first: it's theirs you're in.
        if (e.status !== 409) throw e;
        await sipApi.act(place, { in: true }, at());
      });
      else if (sip && !sip.in) await sipApi.act(place, { in: true }, at());
      onWatch();
    });

  const own = (cards ?? []).filter((c) => c.who !== "all");
  const all = (cards ?? []).find((c) => c.who === "all") ?? null;
  return (
    <StartFrame
      open={open}
      onClose={onClose}
      data="sip"
      over={
        <>
          {over}
          {cards && <WriteOne open={writing} onClose={() => setWriting(false)} cards={cards} people={names} me={me.id} onWrite={write} />}
        </>
      }
    >
      <div data-sip-deal={sip ? "table" : "draft"} className="relative isolate flex min-h-full flex-col">
        <Ground on={on} height={410} />
        <div className="flex h-[60px] items-center px-2.5" style={{ marginTop: "env(safe-area-inset-top, 0px)" }}>
          <button type="button" data-sip-back onClick={onClose} className="nd-press flex h-11 items-center gap-0.5 rounded-[4px] bg-background/60 pl-1.5 pr-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
            <ChevronLeft className="size-5" aria-hidden />
            Back
          </button>
        </div>
        <div className={`mt-auto px-4 [@media(max-height:700px)]:pt-2 ${own.length > 3 ? "pt-3" : "pt-14"}`}>
          <p className="type-kicker text-detail">
            {name} · {when}
          </p>
          <h1 className="type-title mt-1.5" style={{ fontSize: "min(66px, 17.5vw)" }}>
            Take a sip
          </h1>
          <p className="mt-2.5 text-body font-semibold">When yours happens, you sip.</p>
        </div>
        {!cards ? (
          <Waiting failed={bank.isError} onAgain={() => void bank.refetch()} />
        ) : (
          <>
            <div data-sip-cards className="mt-5 grid grid-cols-6 gap-2 px-4 max-[359px]:gap-1.5 max-[359px]:px-3">
              {own.map((c, i) => (
                <CardFace key={`${c.words}:${(c.who as string[]).join()}`} c={c} i={i} of={own.length} people={names} me={me.id} />
              ))}
              {all && (
                <div key={all.words} data-sip-all className="col-span-6 flex min-h-[72px] items-center gap-3 rounded-[6px] bg-secondary px-3.5 py-3 duration-300 animate-in fade-in motion-reduce:animate-none">
                  <span className="flex-none max-[359px]:hidden">
                    <Whose who={players.length ? players : [me.id]} people={names} size={30} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body-small leading-tight text-muted-foreground">{players.length > 1 ? "Everybody" : "And this one"}</span>
                    <b className="mt-0.5 block type-head">{all.words}</b>
                  </span>
                  <span className="flex-none text-body-small text-muted-foreground">{often(all.n)}</span>
                </div>
              )}
            </div>
          </>
        )}
        <div className="sticky bottom-0 bg-background px-4 pt-2 max-[359px]:px-3" style={{ paddingBottom: "calc(14px + env(safe-area-inset-bottom, 0px))" }}>
          <div className="mb-4 grid grid-cols-2 gap-2 max-[359px]:mb-3">
            <Btn wide data-sip-again onClick={dealAgain} disabled={!b || !cards} className="h-[50px]">
              <Shuffle className="size-[18px]" aria-hidden />
              Deal again
            </Btn>
            <Btn wide data-sip-write disabled={!cards} onClick={() => setWriting(true)} className="h-[50px]">
              <Pencil className="size-[18px]" aria-hidden />
              Write one
            </Btn>
          </div>
          <Go ready={!!cards} held={going} onClick={go} label={sip?.out || sip?.quiet ? "Deal me in" : "Watch along"} />
          {playing && at !== NOWHERE ? (
            <Btn
              wide
              data-sip-out
              className="mt-1 h-11 !bg-transparent text-body-small !font-semibold text-muted-foreground !outline-0"
              action={async () => {
                await sipApi.act(place, { out: true }, at());
                toast("You’re sitting this one out", { undo: () => void sipApi.act(place, { in: true }, at()).catch(() => {}) });
                onWatch();
              }}
            >
              Sit this one out
            </Btn>
          ) : (
            <p className="mt-3 text-center text-body-small text-muted-foreground [@media(max-height:620px)]:hidden">Anything in the glass. Cocoa counts.</p>
          )}
        </div>
      </div>
    </StartFrame>
  );
}
function Go({ ready, held, onClick, label }: { ready: boolean; held: ReturnType<typeof useAction>; onClick: () => void; label: string }) {
  return (
    <span className="relative block">
      <MustPlate data-sip-go title={label} ready={ready} held={held} onClick={onClick} />
      <ChevronRight className={`pointer-events-none absolute right-6 top-1/2 size-6 -translate-y-1/2 ${ready ? "text-chyron-foreground" : "text-muted-foreground"}`} strokeWidth={2.75} aria-hidden />
    </span>
  );
}

/** One person's card, or a few people's: on its own a wide one, two or four in twos, three in a row, five as three and two. */
function CardFace({ c, i, of, people, me }: { c: Laid; i: number; of: number; people: { id: string; name: string }[]; me: string }) {
  const look = useLook();
  const who = c.who as string[];
  const span = of === 1 ? "col-span-6" : of === 2 || of === 4 || (of === 5 && i > 2) ? "col-span-3" : "col-span-2";
  const narrow = span === "col-span-2";
  const tall = of === 1 ? "min-h-[128px]" : of <= 3 ? "min-h-[196px] [@media(max-height:700px)]:min-h-[150px]" : "min-h-[100px]";
  const nameOf = (id: string) => (id === me ? "You" : (people.find((p) => p.id === id)?.name ?? ""));
  return (
    <div data-sip-card={who.join()} className={`flex flex-col rounded-[6px] p-3 text-white duration-300 animate-in fade-in zoom-in-95 motion-reduce:animate-none max-[359px]:p-2.5 ${span} ${tall}`} style={{ background: tintOf(look, c, me) }}>
      <span className="flex min-w-0 items-center gap-2 max-[359px]:gap-1.5">
        {who.length > 1 ? <Whose who={who} people={people} size={narrow ? 30 : 36} most={narrow ? 2 : 3} /> : <span className={narrow ? "max-[359px]:[zoom:.75]" : ""}><Avatar id={who[0]} name={nameOf(who[0])} size={narrow ? 36 : 40} /></span>}
        {who.length < 3 && !(narrow && who.length > 1) && <span className="min-w-0 truncate text-body-small font-semibold text-white/85 max-[359px]:text-detail">{who.map(nameOf).join(", ")}</span>}
      </span>
      <b className={`${of > 3 ? "mt-2" : "mt-3"} flex-1 hyphens-auto font-bold leading-[1.16] [overflow-wrap:break-word] [text-wrap:pretty] ${of === 1 ? "text-num" : narrow && /\S{10,}/.test(c.words) ? "text-row" : "type-head"} ${narrow ? "max-[359px]:text-body-small" : "max-[359px]:text-row"}`}>{c.words}</b>
      <span className="mt-1.5 text-body-small text-white/75 max-[359px]:text-detail"><Often n={c.n} short={narrow} /></span>
    </div>
  );
}

/** About how often; on the narrowest phones, in a third of one, without the "About". */
const Often = ({ n, short }: { n: number | null; short: boolean }) => {
  const all = often(n);
  if (!short || !all.startsWith("About ")) return <>{all}</>;
  return (
    <>
      <span className="max-[359px]:hidden">About </span>
      {all.slice(6)}
    </>
  );
};

function Waiting({ failed, onAgain }: { failed: boolean; onAgain: () => void }) {
  return (
    <div className="mt-5 px-4 pb-2">
      {failed ? (
        <Btn wide onClick={onAgain}>
          No signal. Try again
        </Btn>
      ) : (
        <div aria-busy className="grid grid-cols-3 gap-2">
          <span className="col-span-3 h-[196px] animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />
          <span className="col-span-3 h-[72px] animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />
        </div>
      )}
    </div>
  );
}

/** Your own words, and whose card they take the place of: yours to begin with. */
function WriteOne({ open, onClose, cards, people, me, onWrite }: { open: boolean; onClose: () => void; cards: Laid[]; people: { id: string; name: string }[]; me: string; onWrite: (i: number, words: string) => Promise<void> }) {
  const yours = Math.max(0, cards.findIndex((c) => c.who !== "all" && c.who.includes(me)));
  const [at, setAt] = useState<number | null>(null);
  const [words, setWords] = useState("");
  const i = at !== null && at < cards.length ? at : yours;
  const said = words.trim().replace(/\s+/g, " ");
  const nameOf = (c: Laid) => (c.who === "all" ? "Everybody" : c.who.map((id) => (id === me ? "You" : (people.find((p) => p.id === id)?.name ?? ""))).join(", "));
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Write one"
      foot={
        <Btn
          tone="must"
          wide
          data-sip-write-save
          disabled={said.length < 2}
          action={async () => {
            await onWrite(i, said);
            setWords("");
            setAt(null);
          }}
        >
          Put it down
        </Btn>
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <label className="flex h-[52px] items-center rounded-[4px] bg-secondary px-3.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground">
          <input data-sip-words value={words} maxLength={WORDS_MOST} onChange={(e) => setWords(e.target.value)} placeholder={cards[i]?.words} aria-label="What happens" enterKeyHint="done" className="h-full min-w-0 flex-1 bg-transparent text-body font-semibold outline-none placeholder:text-muted-foreground" />
        </label>
        <div role="radiogroup" aria-label="Whose card" className="grid grid-cols-3 gap-1.5">
          {cards.map((c, k) => (
            <button key={k} type="button" role="radio" aria-checked={k === i} data-sip-whose={k} onClick={() => setAt(k)} className={`nd-press flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[4px] px-1.5 py-2 ${k === i ? "chosen" : "bg-secondary"}`}>
              <Whose who={c.who === "all" ? people.map((p) => p.id) : c.who} people={people} size={28} />
              <span className="w-full truncate text-center text-body-small font-semibold">{nameOf(c)}</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
