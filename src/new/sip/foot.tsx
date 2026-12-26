"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GlassWater, RotateCcw } from "lucide-react";
import { sawIt, takeIt } from "@/lib/game/sip/deal";
import { outbox } from "../outbox";
import { useMe } from "../session";
import { buzz } from "../show/buzz";
import { useLook } from "../show/people-look";
import { Avatar } from "../ui/bars";
import { secondTap } from "../ui/busy";
import { FitLine } from "../ui/fit-line";
import { sipApi, useSip, type SipPlace, type SipRead } from "./table";

// Take a sip at the foot of a watch along (docs/PLAN-show-calls.md, "Take a sip"; the drawing: story-games' sip.tsx): a tile a card, tapped when it happens, with how many times it's come; and over them
// whose sip it is, in their own colour, with who saw it, for as long as it takes to read. It's somebody's sip and never a count of theirs.

type Look = ReturnType<typeof useLook>;
type Card = SipRead["cards"][number];
/** What it says is up for this long. */
const SAID_MS = 7_000;
/** One that happened longer ago than this where you are is a count and no more: what's come while there was no signal, or before you jumped here. */
const NEWS_MS = 40_000;
/** Undo's for a slip of the thumb, not for a while ago. */
const UNDO_MS = 90_000;

/** A person's own colour, dark enough for white words. */
export const tintOf = (look: Look, card: Pick<Card, "who">, me: string, share = 34) => {
  if (card.who === "all") return share > 50 ? "var(--plate)" : "var(--secondary)";
  return `color-mix(in oklab, ${look.colour(card.who.includes(me) ? me : card.who[0])} ${share}%, #10141d)`;
};
/** Whose it is: their face, or the faces of those who share it. */
export function Whose({ who, people, size, most = 3 }: { who: string[]; people: SipRead["people"]; size: number; most?: number }) {
  const shown = who.length > most ? who.slice(0, most - 1) : who;
  return (
    <span aria-hidden className="flex flex-none items-center">
      {shown.map((id, i) => (
        <span key={id} className="rounded-[3px]" style={i ? { marginLeft: -size * 0.28 } : undefined}>
          <Avatar id={id} name={people.find((p) => p.id === id)?.name ?? ""} size={size} />
        </span>
      ))}
      {who.length > shown.length && (
        <b className="type-num relative grid place-items-center rounded-[3px] bg-background text-num-row" style={{ width: size, height: size, marginLeft: -size * 0.28 }}>
          +{who.length - shown.length}
        </b>
      )}
    </span>
  );
}

function Tile({ c, n, low, people, look, me, onTap }: { c: Card; n: number; /** One of so many that the talk needs the room. */ low: boolean; people: SipRead["people"]; look: Look; me: string; onTap: () => void }) {
  const whose = c.who === "all" ? "Everybody’s" : c.who.map((id) => (id === me ? "Yours" : `${people.find((p) => p.id === id)?.name ?? "Somebody"}’s`)).join(", ");
  return (
    <button
      type="button"
      data-sip-tile={c.id}
      onClick={onTap}
      aria-label={`${c.words}. ${whose}. ${n} so far`}
      className={`nd-press flex min-w-0 items-center gap-2.5 overflow-hidden rounded-[4px] px-2.5 text-left text-white transition-transform duration-100 active:scale-[0.97] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none max-[359px]:gap-1.5 max-[359px]:px-2 max-[359px]:py-1 ${low ? "min-h-[58px] py-1" : "min-h-[74px] [@media(max-height:700px)]:min-h-[62px]"}`}
      style={{ background: tintOf(look, c, me) }}
    >
      {c.who === "all" ? <GlassWater className="size-[26px] flex-none max-[359px]:size-5" aria-hidden /> : <span className="flex-none max-[359px]:[zoom:.8]"><Whose who={c.who} people={people} size={c.who.length > 1 ? 24 : 28} most={2} /></span>}
      <b className="min-w-0 flex-1 hyphens-auto text-body-small font-bold leading-[1.13] [overflow-wrap:break-word] max-[359px]:text-detail">{c.words}</b>
      <b key={n} data-sip-count={n} className={`type-num flex-none text-num-lead ${n ? "animate-in zoom-in-150 duration-300 motion-reduce:animate-none" : "text-white/50"} max-[359px]:text-num`}>
        {n}
      </b>
    </button>
  );
}

/** Whose sip it is, said to you: everybody's is yours, with nobody else on it. */
const whoseSip = (c: Card, sip: SipRead, me: string) => takeIt(c.who === "all" && sip.cards.every((x) => x.who === "all" || x.who.every((id) => id === me)) ? [me] : c.who, me, (id) => nameIn(sip.people, id));

type Said = { key: string; card: Card; by: string; name: string };
const nameIn = (people: SipRead["people"], id: string) => people.find((p) => p.id === id)?.name ?? "Somebody";

/** What's come since: whose sip the last of it is. What was there as it opened, and what's old where you are, was never news. */
function useSaid(sip: SipRead | null | undefined, at: number | "live", me: string) {
  const [said, setSaid] = useState<Said | null>(null);
  const seen = useRef<{ game: string; ids: Set<string> } | null>(null);
  const here = useRef(at);
  useEffect(() => {
    here.current = at;
  });
  const say = useCallback((x: Said) => setSaid(x), []);
  useEffect(() => {
    if (!sip) return;
    const had = seen.current?.game === sip.id ? seen.current.ids : null;
    const fresh = had ? sip.sips.filter((s) => !had.has(s.id) && s.who !== me && (here.current === "live" ? Date.now() : here.current) - s.at < NEWS_MS) : [];
    seen.current = { game: sip.id, ids: new Set([...(had ?? []), ...sip.sips.map((s) => s.id)]) };
    const last = fresh.at(-1);
    const card = last && sip.cards.find((c) => c.id === last.card);
    if (!last || !card || outbox.justBack()) return;
    say({ key: last.id, card, by: nameIn(sip.people, last.who), name: whoseSip(card, sip, me) });
    buzz(card.who === "all" || card.who.includes(me) ? "call" : "chat");
  }, [sip, me, say]);
  // (Taken back while it's up: it never happened.)
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(t);
  }, [said]);
  return { said, say, quiet: () => setSaid(null) };
}

/** Whose sip it is. */
function Strip({ said, look, me, people }: { said: Said; look: Look; me: string; people: SipRead["people"] }) {
  const all = said.card.who === "all";
  return (
    <div
      key={said.key}
      data-sip-strip
      role="status"
      className="pointer-events-none absolute inset-x-4 bottom-full z-10 mb-3 flex items-center gap-3.5 rounded-[6px] p-3.5 text-white shadow-[0_12px_30px_rgba(0,0,0,.5)] duration-300 animate-in fade-in slide-in-from-bottom-6 motion-reduce:animate-none max-[359px]:gap-2.5 max-[359px]:p-2.5"
      style={{ background: tintOf(look, said.card, me, 62) }}
    >
      {!all && (
        <span className={`flex-none ${(said.card.who as string[]).length > 1 ? "max-[359px]:[zoom:.7]" : ""}`}>
          <Whose who={said.card.who as string[]} people={people} size={(said.card.who as string[]).length > 1 ? 44 : 56} most={2} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="type-caption block text-headline-card">
          <FitLine two sizes={[30, 28, 26, 24, 22]} leading={0.98}>
            {said.name}
          </FitLine>
        </b>
        <span className="mt-1 block text-body-small font-semibold leading-tight text-white/85">{sawIt(said.card.words, said.by)}</span>
      </span>
      <GlassWater className={`flex-none ${all ? "size-11" : "size-9"} ${!all && (said.card.who as string[]).length > 1 ? "max-[359px]:hidden" : "max-[359px]:size-7"}`} strokeWidth={2} aria-hidden />
    </div>
  );
}

/**
 * The tiles, for everybody on it. `at`: where you are (ms; a real game's own time), or live in one. Somebody who opens the watch along while there's a game on is dealt in, but for whoever's said they'd
 * sit it out, or doesn't tell the couch when they're watching (they can ask for a card).
 */
export function SipFoot({ place, at, hidden = false, onUp }: { place: SipPlace; at: number | "live"; hidden?: boolean; /** It's just come up here: room's made for it. */ onUp?: () => void }) {
  const me = useMe().id;
  const look = useLook();
  const { sip, tap, undo } = useSip(place);
  // (Live, a tap's moment is when the thumb came down, which the outbox says.)
  const tapAt = at === "live" ? null : at;
  const { said, say, quiet } = useSaid(sip, at, me);
  const [now, setNow] = useState(() => Date.now());
  const outside = !!sip && !sip.in && !sip.out && !sip.quiet;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!outside || !sip || asked.current === sip.id) return;
    asked.current = sip.id;
    // (No signal: it's asked again in a while.)
    sipApi.act(place, { in: true }, tapAt ?? Date.now()).catch(() => setTimeout(() => (asked.current = null), 10_000));
  }, [outside, sip, place, tapAt]);
  const upOn = sip?.in ? sip.id : null;
  const made = useRef(onUp);
  useEffect(() => {
    made.current = onUp;
  });
  useEffect(() => {
    if (upOn) made.current?.();
  }, [upOn]);
  const last = sip?.yours.at(-1) ?? null;
  const can = !!last && now - last.wall < UNDO_MS;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, []);
  if (!sip || !sip.in || hidden) return null;
  const cards = [...sip.cards].sort((a, b) => Number(a.who === "all") - Number(b.who === "all"));
  return (
    <div data-sip-foot data-toast-floor className="relative z-20 flex-none border-t border-border bg-background px-4 pb-1 pt-3 max-[359px]:px-3">
      {said && <Strip said={said} look={look} me={me} people={sip.people} />}
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="type-section text-num">Tap it when it happens</h2>
        <button
          type="button"
          data-sip-undo
          disabled={!can}
          onClick={() => {
            if (!last) return;
            undo(last.key, tapAt ?? Date.now());
            quiet();
          }}
          className="nd-press relative flex h-8 flex-none items-center gap-1.5 text-body-small font-bold after:absolute after:-inset-2 disabled:opacity-35"
        >
          <RotateCcw className="size-4" aria-hidden />
          Undo
        </button>
      </div>
      {/* (On the shortest phones two rows at a time: what you say stays in reach under them.) */}
      <div className="grid grid-cols-2 gap-2 overflow-y-auto overscroll-contain [scrollbar-width:none] max-[359px]:gap-1.5 [@media(max-height:620px)]:max-h-[152px]">
        {cards.map((c, i) => (
          <div key={c.id} className={`grid min-w-0 ${c.who === "all" && i % 2 === 0 ? "col-span-2" : ""}`}>
            <Tile
              c={c}
              n={sip.counts[c.id] ?? 0}
              low={cards.length > 4}
              people={sip.people}
              look={look}
              me={me}
              onTap={() => {
                if (secondTap()) return;
                setNow(Date.now());
                tap(c.id, tapAt);
                say({ key: `${c.id}:${Date.now()}`, card: c, by: "You", name: whoseSip(c, sip, me) });
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
