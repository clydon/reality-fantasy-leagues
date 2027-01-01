"use client";

import { cameLate } from "@/lib/late-words";
import { called } from "@/lib/game/cast-name.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Eye, MoreHorizontal, Plus, UserRound, X as Cross, Zap } from "lucide-react";
import { scoreApi, showCallsApi, type CallsRead, type CallView, type ScoreAdd, type ScoreIt } from "../data";
import { toast } from "../ui/toast";
import { FitName } from "../ui/fit-line";
import { CallTally } from "../sports/call-card";
import { Avatar } from "../ui/bars";
import { FoldButton, JustNow } from "../ui/fold";
import { Sheet } from "../ui/sheet";
import { CastFace } from "./live-view";
import { Face } from "./parts";
import { MenuChips, MenuSquare, OwnSquare, SayIt, Slot } from "../couch/gallery-bold/menu";
import { Group, Opened, PartLabel, Row, Seg, SettleLine, Stepper } from "../couch/gallery-bold/setup";
import { FOCUS, PICKED, StartBar } from "../couch/gallery-bold/parts";
import { EVEN, MAX_OWN_CHOICES, OU_LINE, OWN_LINE, OWN_UNIT_LINE as UNIT_LINE, ouOptions, readOwn, shortGroupNames, type OwnUnit } from "@/lib/game/show-calls";
import { useSay } from "./say";

// Show calls' screens (docs/PLAN-show-calls.md step 5; the design: docs/design-round/night-game-journey.md, its mock
// .impeccable/mocks/night-game/): Make a game on the episode (since B4 of docs/PLAN-create-a-game.md, Start a game's grammar on its
// third door: say it, chips, squares drawn as the answer with Your own last, a setup of the shared parts, Start it), the call card (the sports call card's anatomy: whose call and the time left on one small line, the
// question, answer buttons, faces on the answers once it closes, "You called it, +1"), and Score it's Calls waiting. What's offered
// is the server's (show-calls.ts callOffers: the rulebook, the stage, your point): nothing here decides what a show can ask.

type Offer = CallsRead["offers"][number];
type Chip = "now" | "ou" | "calls" | "h2h";
// B4 (docs/PLAN-create-a-game.md decisions 1, 7 and 15; mock frames c-menu, c-ou): the sheet's chips, in the mock's order; Over/under
// and Head to head only where the rulebook offers one. Your own is no chip: it's the last square of every chip.
const CHIPS: { id: Chip; name: string }[] = [
  { id: "now", name: "For now" },
  { id: "ou", name: "Over/under" },
  { id: "calls", name: "Call it" },
  { id: "h2h", name: "Head to head" },
];
const chipOf = (o: Offer): Chip | null => (o.form === "own" ? null : o.form === "ou" ? "ou" : o.form === "h2h" ? "h2h" : "calls");
/** A chip's squares at first view: three and Your own, two by two (the busy test); the rest behind its All, as a list. */
const FIRST = 3;
const ALL_WORDS: Record<Chip, string> = { now: "All calls", calls: "All calls", ou: "All over/unders", h2h: "All head to heads" };
/** How often something happens, said plainly: "About 2 an episode" (a count is only offered from once an episode up). */
const usualWords = (n: number) => (n >= 0.75 ? `about ${Math.round(n)} an episode` : n >= 0.3 ? "about every other episode" : "now and then");
const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** An over/under's question without its line ("Votes against whoever's voted out: over or under 2.5?" → its subject). */
const subjectOf = (q: string) => q.replace(/:\s*over or under.*$/i, "");
const SPANS = [1, 2, 5];

/** mm:ss of an episode moment. */
export const clockWords = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`;

/** A group's colour, from Score it's groups. */
const colourOf = (sc: ScoreIt | null, g: string) => sc?.groups.find((x) => x.name === g)?.color ?? "var(--color-edge)";

/** Faces on a square (B1's: round, overlapping, three at most), photos from Score it's cast. */
function SquareFaces({ people, sc, from = 0 }: { people: string[]; sc: ScoreIt; from?: number }) {
  const photo = (p: string) => sc.cast.find((c) => c.name === p)?.photo ?? null;
  const all = [...people].sort((a, b) => Number(!!photo(b)) - Number(!!photo(a)));
  const at = all.length ? (from * 3) % all.length : 0;
  const shown = [...all.slice(at), ...all.slice(0, at)].slice(0, 3);
  return (
    <span className="flex items-center" aria-hidden>
      {shown.map((p, i) => (
        <span key={p} className={`relative size-[38px] flex-none overflow-hidden rounded-full bg-foreground/[0.08] shadow-[0_0_0_2px_var(--color-secondary)] ${i ? "-ml-2" : ""}`}>
          <Face src={photo(p)} name={p} loading="lazy" className="size-full object-cover object-[50%_18%] text-detail" />
        </span>
      ))}
      {people.length > 3 && <span className="pl-1.5 text-body-small font-extrabold text-muted-foreground">+{people.length - 3}</span>}
    </span>
  );
}

const Blocks = ({ words }: { words: string[] }) => (
  <span className="flex gap-1.5" aria-hidden>
    {words.map((w) => (
      <b key={w} className="grid h-[34px] place-items-center rounded-[8px] bg-foreground/[0.08] px-2.5 text-[18px] font-extrabold [font-stretch:62%]">
        {w}
      </b>
    ))}
  </span>
);

/** A square's picture: the answers themselves (B1's grammar: an over/under's line as its slot ▾, faces, the groups' colours, the
 *  two to pick, Yes and No). */
function Art({ o, sc, people, from = 0 }: { o: Offer; sc: ScoreIt | null; people: string[]; from?: number }) {
  if (o.answers === "groups")
    return (
      <span className="flex gap-1.5" aria-hidden>
        {o.options.slice(0, 4).map((g) => (
          <i key={g} className="block h-[54px] w-[26px] rounded-[6px]" style={{ background: `linear-gradient(180deg, ${colourOf(sc, g)} 0 7px, color-mix(in srgb, ${colourOf(sc, g)} 30%, var(--color-secondary)) 7px)` }} />
        ))}
      </span>
    );
  if (o.form === "ou") return <Slot big>{o.line ?? o.options[0]?.replace(/^Under /, "") ?? ""}</Slot>;
  // Head to head: two empty face frames, "or" between them (the two are yours to pick in the setup; real faces here read as a pick).
  if (o.form === "h2h")
    return (
      <span className="flex items-center gap-2" aria-hidden>
        <span className="grid size-[38px] place-items-center rounded-full bg-foreground/[0.08] text-muted-foreground">
          <UserRound className="size-5" />
        </span>
        <span className="text-body-small font-bold text-muted-foreground">or</span>
        <span className="grid size-[38px] place-items-center rounded-full bg-foreground/[0.08] text-muted-foreground">
          <UserRound className="size-5" />
        </span>
      </span>
    );
  if (o.answers === "people" && sc) return <SquareFaces people={people} sc={sc} from={from} />;
  return <Blocks words={["YES", "NO"]} />;
}

/** A square's one line under its question: the segment (unless the question already names it), how often, or what settles it. */
const subOf = (o: Offer) =>
  o.form === "ou" && o.count
    ? o.count.sofar
      ? `${o.count.sofar} so far tonight`
      : o.count.usual != null
        ? upFirst(usualWords(o.count.usual))
        : "All episode, as it's scored"
    : o.form === "ou"
      ? "The couch says, research checks it"
      : o.form === "h2h"
        ? "Pick the two"
        : o.next
          ? "The next one, from your point"
          : o.segmentName && !o.question.includes(o.segmentName)
            ? o.segmentName
            : o.form === "anyone"
              ? "Any time tonight"
              : o.form === "quote"
                ? "The line the episode's named for"
                : null;

export interface MakeCallBody {
  offer: string;
  span: number;
  bots?: number;
  question?: string;
  choices?: string[];
  answer?: string | null;
  line?: number;
  pair?: string[];
  people?: boolean;
  /** Your own question as an over/under (B0): its line and unit (minutes, votes, times, or ""). */
  ou?: boolean;
  unit?: string;
}

/** Your own question's answers: yes or no, the maker's own words, the cast's faces, or (B4, c-own) an over/under on a line in a unit. */
type OwnKind = "yesNo" | "choices" | "people" | "ou";
type Unit = OwnUnit;
interface Kept { span: number; answer: string | null; question: string; own: OwnKind; choices: string[]; bots: number; line: number; pair: string[]; unit: Unit; more: boolean; said?: string | null }

const UNITS: [Unit, string][] = [
  ["minutes", "minutes"],
  ["votes", "votes"],
  ["times", "times"],
  ["", "no unit"],
];

/** Two things to ask, from this episode (c-menu's Try): a number about the next segment still to come, and a who. */
const triesOf = (offers: Offer[], story: boolean) => {
  // (Nobody's timed on a story.)
  if (story) return ["Does somebody cry?", "Who says sorry first?"];
  const seg = offers.find((o) => o.segmentName && o.form === "wins")?.segmentName ?? offers.find((o) => o.segmentName)?.segmentName ?? null;
  return [seg ? `The ${seg.toLowerCase()} lasts 45 min` : "The next challenge lasts 45 min", "Who cries first?"];
};

/**
 * Make a game on the episode (B4: the sheet's grammar on its third door; mock frames c-menu, c-ou, c-own): say it (Ask the couch
 * something), chips, squares drawn as their answer with Your own the last square of every chip (in Over/under, Your own number), then
 * Every kind of game. A square opens its setup (its answers, yours tapped in it or later on the card, how long answers stay open, who
 * settles it, More rules, the summary over Start it). Back goes from the setup to the menu, keeping what was set on that square.
 */
export function MakeCallSheet({ open, onClose, read, sc, episode, at, onStart, onEvery, top = null, solo = false, undone = 0 }: { /** Something else to start here, over the squares. */ top?: React.ReactNode; open: boolean; onClose: () => void; read: CallsRead | null; sc: ScoreIt | null; episode: number; at: number; onStart: (b: MakeCallBody) => Promise<boolean>; onEvery?: () => void; solo?: boolean; undone?: number }) {
  const say = useSay();
  const [chip, setChip] = useState<Chip>("now");
  // The square open: an offer's id, or your own ("own", "own-ou" from Over/under, "own-people" from Call it): each keeps its own setup.
  const [picked, setPicked] = useState<string | null>(null);
  // The square last made: a call's Undo (`undone` counts them) opens its setup again, as it was (the journey's path 6).
  const [made, setMade] = useState<string | null>(null);
  const [undoneSeen, setUndoneSeen] = useState(undone);
  if (undone !== undoneSeen) {
    setUndoneSeen(undone);
    if (made) setPicked(made);
  }
  // The chip's All list is open (Back from a setup picked there comes back to it).
  const [listing, setListing] = useState(false);
  const [typed, setTyped] = useState("");
  const field = useRef<HTMLInputElement | null>(null);
  const [kept, setKept] = useState<Record<string, Kept>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const offers = read?.offers ?? [];
  const people = read?.people ?? [];
  const out = new Set(read?.out ?? []);
  const calls = offers.filter((o) => o.form !== "own");
  const own = offers.find((o) => o.form === "own") ?? null;
  const chips = CHIPS.filter((c) => c.id === "now" || calls.some((o) => chipOf(o) === c.id));
  const at0 = chips.some((c) => c.id === chip) ? chip : "now";
  const list = at0 === "now" ? calls : calls.filter((o) => chipOf(o) === at0);
  // Three at first view, most frequent first (the server's order); the rest behind All; Your own always last.
  // For now: one of each kind first (the next call's faces or groups, the top line, a yes or no), as c-menu draws them, so the
  // squares tell kinds apart before they're read (both B4 checks); then the next most frequent.
  const kinds = [calls.find((x) => x.form !== "ou" && x.form !== "anyone" && x.form !== "h2h"), calls.find((x) => x.form === "ou"), calls.find((x) => x.form === "anyone" || x.answers === "yesNo")].filter((x): x is Offer => !!x);
  const mixed = [...new Set([...kinds, ...calls])].slice(0, FIRST);
  const shown = at0 === "now" ? mixed : list.slice(0, FIRST);
  const most = Math.max(1, ...list.map((x) => x.usual ?? 0));
  const ownPick = !!picked?.startsWith("own");
  const offer = ownPick ? own : (offers.find((o) => o.id === picked) ?? null);
  // The square chosen was scored at your point while the sheet was open: the next one instead, said once.
  const moved = picked && !offer && !ownPick ? (calls[0] ?? null) : null;
  const o = offer ?? moved;
  const key = ownPick ? picked! : (o?.id ?? "");
  // Computer players are optional (the user, 2026-12-02): off unless added; alone, offered at 2 from the start.
  const fresh = (): Kept => ({ span: 2, answer: null, question: "", own: picked === "own-ou" ? "ou" : picked === "own-people" ? "people" : "yesNo", choices: ["", ""], bots: solo ? 2 : 0, line: picked === "own-ou" ? UNIT_LINE.minutes : (o?.line ?? OU_LINE.def), pair: [], unit: picked === "own-ou" ? "minutes" : "", more: false });
  const k = o ? (kept[key] ?? fresh()) : null;
  const set = (patch: Partial<Kept>) => o && k && setKept((x) => ({ ...x, [key]: { ...k, ...patch } }));
  const line = k?.line ?? OU_LINE.def;
  // An over/under on a count starts above what's been counted at your point, and never under 1.5 (0.5 asks what Anyone asks).
  const floor = o?.count ? Math.max(OU_LINE.count, o.count.sofar + 0.5) : OU_LINE.min;
  const typedChoices = (k?.choices ?? []).map((c) => c.trim()).filter(Boolean);
  const ownOptions = k?.own === "people" ? people : k?.own === "choices" ? typedChoices : k?.own === "ou" ? ouOptions(k.line, k.unit) : ["Yes", "No"];
  const options = o ? (o.form === "own" ? ownOptions : o.form === "h2h" ? (k?.pair ?? []) : o.answers === "people" ? people : o.form === "ou" ? ouOptions(line) : o.options) : [];
  const ownReady = k?.own !== "choices" || (typedChoices.length >= 2 && new Set(typedChoices.map((c) => c.toLowerCase())).size === typedChoices.length);
  const closes = at + (k?.span ?? 2) * 60_000;
  const close = () => {
    setPicked(null);
    setListing(false);
    setFailed(false);
    onClose();
  };
  const start = async () => {
    if (!o || !k || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await onStart({
      offer: o.id,
      span: k.span,
      answer: options.includes(k.answer ?? "") ? k.answer : null,
      bots: k.bots,
      ...(o.form === "own" ? (k.own === "people" ? { question: k.question, people: true } : k.own === "ou" ? { question: k.question, ou: true, line: k.line, unit: k.unit } : { question: k.question, choices: k.own === "choices" ? typedChoices : ["Yes", "No"] }) : {}),
      ...(o.form === "ou" ? { line: k.line } : {}),
      ...(o.form === "h2h" ? { pair: k.pair } : {}),
    });
    setBusy(false);
    if (ok) {
      setMade(picked);
      setTyped("");
      close();
    } else setFailed(true);
  };
  const why = !o
    ? null
    : o.form === "own" && (k?.question.trim().length ?? 0) < 3
      ? "Ask your question in a few words first"
      : o.form === "own" && !ownReady
        ? "Two answers or more, each different"
        : o.form === "h2h" && k?.pair.length !== 2
          ? "Pick the two first"
          : null;
  // Who settles it, said before Start (decision 4; c-own): the couch's word on your own question and the vote's over/under; else
  // what's scored, research correcting it.
  const says = o?.form === "own" || (o?.form === "ou" && !o.count);
  const settle = !o
    ? null
    : says
      ? { by: "couch" as const, lead: solo ? "You say what happened." : "You and the couch say what happened.", rest: solo ? " Tap it on the card once answers close." : ` Whoever sees it taps it on the card once answers close; if two of you differ, the latest word counts.${o.form === "ou" ? " Research checks it after." : ""}` }
      : o.form === "ou"
        ? { by: "research" as const, lead: "Decided as it's scored:", rest: ` Over the moment the count passes ${line}, Under at the episode's end. Research corrects it if it's wrong.` }
        : o.form === "h2h" && o.versus?.by === "more"
          ? { by: "research" as const, lead: "Decided at the episode's end", rest: " from what's scored. Research corrects it if it's wrong." }
          : o.entry || o.form === "who" || o.form === "h2h"
            ? { by: "research" as const, lead: "Decided the moment someone scores it.", rest: " Research corrects it if it's wrong." }
            : { by: "research" as const, lead: "Research fills it in", rest: " with tomorrow's results." };
  const ownQuestion = (kk: Kept) => {
    const q = kk.question.trim().replace(/[\s?.!:]+$/, "");
    return kk.own === "ou" && !/over or under|over\/under/i.test(q) ? `${q}: over or under ${kk.line}${kk.unit ? ` ${kk.unit}` : ""}?` : `${q}?`;
  };
  const who = `${solo ? "You" : "Everyone"}${k?.bots ? ` and ${k.bots} ${k.bots === 1 ? "bot" : "bots"}` : ""}`;
  const many = solo || !!k?.bots;
  const summary = o && k ? `${who} ${o.form === "own" ? (many ? "answer" : "answers") : many ? "call" : "calls"}: ${o.form === "own" ? ownQuestion(k) : o.form === "ou" ? o.question.replace(/[\d.]+\?$/, `${line}?`) : o.question} Closes at ${clockWords(closes)} in the episode, for everyone at their own point.` : "";
  const ownSquare = (id: "own" | "own-ou" | "own-people") =>
    own && (
      <OwnSquare
        key={id}
        onOpen={() => setPicked(id)}
        name={id === "own-ou" ? "Your own number" : id === "own-people" && !calls.length ? "Your own: who?" : "Your own"}
        line={id === "own-ou" ? "How long, how many: anything" : id === "own-people" && !calls.length ? "Answered with a face" : "Ask the couch anything"}
        art={
          id === "own-ou" ? (
            <>
              <span className="inline-flex h-[52px] flex-none items-center gap-0.5 rounded-[8px] pl-3 pr-2 text-[30px] font-extrabold tabular-nums outline-[1.5px] -outline-offset-[1.5px] outline-edge [font-stretch:62%]">
                {(kept["own-ou"] ?? { line: UNIT_LINE.minutes }).line}
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
              </span>
              <span className="text-row font-bold text-muted-foreground">{UNIT_SHORT[(kept["own-ou"] ?? { unit: "minutes" as Unit }).unit]}</span>
            </>
          ) : id === "own-people" && !calls.length && sc ? (
            <SquareFaces people={people} sc={sc} />
          ) : undefined
        }
      />
    );
  const sayGo = () => {
    if (!own || typed.trim().length < 3) return;
    const r = readOwn(typed);
    setKept((x) => ({ ...x, own: { ...(x.own ?? { span: 2, answer: null, choices: ["", ""], bots: solo ? 2 : 0, pair: [], more: false }), ...r, answer: null, said: typed.trim() } }));
    setPicked("own");
  };
  return (
    <Sheet
      open={open}
      tall
      onOpenChange={(x) => !x && close()}
      title={o ? (o.form === "own" ? "Your own question" : o.form === "ou" ? subjectOf(o.question) : o.question) : listing ? ALL_WORDS[at0] : "Make a game"}
      subtitle={<span data-call-sub>{say.Ep(episode)} · at your {clockWords(at)}</span>}
      back={o ? { label: "Back", onClick: () => { setPicked(null); setFailed(false); } } : listing ? { label: "Back", onClick: () => setListing(false) } : undefined}
      foot={
        o && k ? (
          <div data-call-foot-setup>
            <StartBar
              line=""
              label={failed ? "Try again" : "Start it"}
              summary={summary}
              disabled={why}
              busy={busy}
              tells={`${says ? (solo ? "You settle it" : "The couch settles it") : "Research checks it"} · ${solo ? "just you" : "Undo for 10 s"}`}
              asked={null}
              onStart={() => void start()}
              warn={failed ? { text: "Didn't start. Your setup's kept.", fix: null } : null}
            />
          </div>
        ) : undefined
      }
    >
      {!o && listing ? (
        // All of a chip (the sports sheet's All stats, its twin): most likely first, how often each happens this season.
        <Group data="call-all">
          <ul data-call-all={at0}>
            {list.map((x) => (
              <li key={x.id} className="border-t border-border/70 first:border-t-0">
                <button type="button" data-call-row={x.id} onClick={() => setPicked(x.id)} className={`nd-press flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2.5 text-left ${FOCUS}`}>
                  <span className="min-w-0 flex-1">
                    <b className="block text-row font-bold leading-snug">{x.question}</b>
                    {x.usual != null && (
                      <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-background">
                        <span className="block h-1 rounded-full bg-muted-foreground" style={{ width: `${Math.max(3, Math.round((Math.log10(x.usual + 1) / Math.log10(most + 1)) * 100))}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="w-[92px] flex-none text-right text-detail leading-snug text-muted-foreground">{x.usual != null ? upFirst(usualWords(x.usual)) : subOf(x)}</span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Group>
      ) : !o ? (
        <div data-call-menu={at0} className="flex flex-col">
          {top && <div className="mb-3">{top}</div>}
          {own && <SayIt value={typed} onChange={setTyped} onGo={sayGo} tries={triesOf(calls, !!sc?.story)} fieldRef={field} placeholder="Ask the couch something" label="Ask the couch something: it becomes your own question" />}
          {chips.length > 1 && <MenuChips chips={chips.map((c) => ({ id: c.id, name: c.name, n: null }))} value={at0} onPick={(id) => setChip(id as Chip)} />}
          {!read ? (
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[164px] animate-pulse rounded-[4px] bg-secondary" />
              ))}
            </div>
          ) : (
            <div role="tabpanel" data-call-squares className="mt-3.5 grid min-h-[338px] grid-cols-2 content-start gap-2.5">
              {shown.map((x, i) => (
                <div key={x.id} data-call-square={x.id} className="grid">
                  <MenuSquare id={x.id} name={x.form === "ou" ? subjectOf(x.question) : x.question} d={{ art: <Art o={x} sc={sc} people={people.filter((p) => !out.has(p))} from={i} />, line: subOf(x), slots: [] }} onOpen={() => setPicked(x.id)} />
                </div>
              ))}
              {/* With nothing of the app's to offer (a night nobody can score yet: askable.ts), it's a friend's own words, each way there is of answering them. */}
              {calls.length ? ownSquare(at0 === "ou" ? "own-ou" : at0 === "calls" ? "own-people" : "own") : (["own", "own-people", "own-ou"] as const).map((id) => ownSquare(id))}
            </div>
          )}
          {read && at0 !== "now" && list.length > shown.length && (
            <button type="button" data-call-all-open={at0} onClick={() => setListing(true)} className={`nd-press mt-2.5 flex min-h-[52px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3.5 text-left ${FOCUS}`}>
              <span className="type-caption text-[24px] leading-none tabular-nums">{list.length}</span>
              <span className="flex-1 text-row font-bold">{ALL_WORDS[at0]}</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
          )}
          {onEvery && (
            <button type="button" data-call-every onClick={onEvery} className={`nd-press mt-1.5 flex min-h-[52px] w-full items-center justify-center gap-1 font-bold text-muted-foreground ${FOCUS}`}>
              Every kind of game <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      ) : (
        <div data-call-setup={o.id} className="flex flex-col pt-1">
          {moved && <p data-call-moved className="mb-3 text-body-small font-bold text-chyron-line">That&rsquo;s been scored at your point: {moved.question} instead</p>}
          {o.form === "own" && k && (
            <>
              <PartLabel>The question</PartLabel>
              <label className={`flex h-[52px] items-center rounded-[12px] px-3.5 outline-[1.5px] -outline-offset-[1.5px] ${k.question ? "outline-foreground" : "outline-edge/70 focus-within:outline-foreground"}`}>
                {/* The one thing to fill in: it takes the focus when it's empty (PFD's check). */}
                <input data-call-question autoFocus={!k.question} value={k.question} maxLength={120} onChange={(e) => set({ question: e.target.value })} placeholder={k.own === "ou" ? "The endurance challenge lasts" : k.own === "people" ? "Who cries first?" : "Does someone cry?"} aria-label="Your question" className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
              </label>
              {k.said && <span data-call-said className="mt-2 block text-detail font-medium leading-snug text-muted-foreground">From your words: &ldquo;{k.said}&rdquo;</span>}
              <div className="mt-[22px]">
                <PartLabel>Answered with</PartLabel>
                <Seg<OwnKind>
                  data="call-own-kind"
                  label="Answered with"
                  cols={2}
                  options={[
                    ["yesNo", "Yes or no"],
                    ["ou", "Over/under"],
                    ["choices", "Your answers"],
                    ["people", sc?.words.people ? upFirst(sc.words.people) : "The cast"],
                  ]}
                  value={k.own}
                  onPick={(v) => set({ own: v, answer: null })}
                />
                {k.own === "ou" && (
                  <Group data="call-own-line" className="mt-2.5">
                    <Row control data="call-own-line" label="The line" sub="A half, so nobody ties" value={<Stepper data="call-own-line" label="The line" value={k.line} step={k.unit === "minutes" ? 5 : 1} min={OWN_LINE.min} max={OWN_LINE.max} unit={UNIT_SHORT[k.unit]} onSet={(v) => set({ line: v, answer: null })} />} />
                    <Opened data="call-own-unit">
                      <Seg<Unit> data="call-own-unit" label="It counts in" options={UNITS} value={k.unit} onPick={(v) => set({ unit: v, answer: null, line: k.line === UNIT_LINE[k.unit] ? UNIT_LINE[v] : k.line })} />
                    </Opened>
                  </Group>
                )}
                {k.own === "choices" && (
                  <Group data="call-choices" className="mt-2.5">
                    {k.choices.map((c, i) => (
                      <div key={i} className="flex min-h-[50px] items-center gap-2 px-3.5">
                        <span className="type-label w-5 flex-none text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                        <input data-call-choice={i} value={c} maxLength={40} onChange={(e) => set({ choices: k.choices.map((x, j) => (j === i ? e.target.value : x)), answer: null })} placeholder={i === 0 ? "An answer" : i === 1 ? "Another" : "One more"} aria-label={`Answer ${i + 1}`} className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-muted-foreground" />
                        {i >= 2 && (
                          <button type="button" aria-label={`Take off answer ${i + 1}`} onClick={() => set({ choices: k.choices.filter((_, j) => j !== i), answer: null })} className={`grid size-9 flex-none place-items-center text-muted-foreground ${FOCUS}`}>
                            <Cross className="size-4" aria-hidden />
                          </button>
                        )}
                      </div>
                    ))}
                    {k.choices.length < MAX_OWN_CHOICES && (
                      <button type="button" data-call-add-choice onClick={() => set({ choices: [...k.choices, ""] })} className={`flex min-h-[50px] w-full items-center gap-2 px-3.5 text-left font-semibold text-muted-foreground ${FOCUS}`}>
                        <Plus className="size-4" aria-hidden /> Another answer <small className="font-medium">· up to {MAX_OWN_CHOICES}</small>
                      </button>
                    )}
                  </Group>
                )}
              </div>
            </>
          )}
          {o.form === "ou" && k && (
            <Group data="call-line">
              <Row
                control
                data="call-line"
                label="The line"
                sub={o.count ? [o.count.sofar ? `${o.count.sofar} so far, at your point` : "None yet, at your point", o.count.usual != null ? usualWords(o.count.usual) : null].filter(Boolean).join(" · ") : undefined}
                value={<Stepper data="call-line" label="The line" value={line} min={floor} max={OU_LINE.max} onSet={(v) => set({ line: v, answer: null })} />}
              />
            </Group>
          )}
          {o.form === "h2h" && k && (
            <>
              <PartLabel aside={k.pair.length === 2 ? "tap another to swap" : `tap ${2 - k.pair.length} more`}>The two</PartLabel>
              <PickTwo people={people.filter((p) => !out.has(p))} sc={sc} pair={k.pair} onPair={(pair) => set({ pair, answer: pair.includes(k.answer ?? "") ? k.answer : null })} />
            </>
          )}
          {(o.form !== "h2h" || (k?.pair.length ?? 0) === 2) && options.length > 0 && (
            <div className="mt-[22px] first:mt-0">
              <PartLabel aside={o.form === "who" && o.many ? "more than one can be right · tap one" : "now, or on the card"}>{o.form === "who" && o.many ? "Your call" : "Your answer"}</PartLabel>
              <Answers joined options={options} kind={o.form === "own" && k?.own === "people" ? "people" : o.form === "own" && k?.own === "choices" ? "choices" : o.answers} sc={sc} mine={k?.answer ?? null} onPick={(a) => set({ answer: k?.answer === a ? null : a })} />
            </div>
          )}
          <div className="mt-[22px]">
            <PartLabel>Answers close in</PartLabel>
            <Seg<number> data="call-span" label="Answers close in" options={SPANS.map((m) => [m, `${m} min`] as [number, string])} value={k?.span} onPick={(m) => set({ span: m })} />
          </div>
          {settle && (
            <div className="mt-[22px]">
              <SettleLine data="call" by={settle.by} lead={settle.lead} rest={settle.rest} />
            </div>
          )}
          {k && (
            // More rules (decision 6): what a call plays fine without, its value in its line.
            <Group data="call-more" className="mt-[22px]">
              <Row data="call-more" label="More rules" value={<span className="text-body-small font-semibold text-muted-foreground">{k.bots ? `${k.bots} ${k.bots === 1 ? "bot" : "bots"}` : "No bots"}</span>} open={k.more} onClick={() => set({ more: !k.more })} />
              {k.more && (
                <Row control data="call-bots" label="Bots" sub="Someone to beat" value={<Stepper data="call-bots" label="Bots" value={k.bots} step={1} min={0} max={5} onSet={(v) => set({ bots: Math.round(v) })} />} />
              )}
            </Group>
          )}
        </div>
      )}
    </Sheet>
  );
}

const UNIT_SHORT: Record<Unit, string | null> = { minutes: "min", votes: "votes", times: "times", "": null };

/**
 * A head to head's two, picked from the cast still in at your point: the answers' face grid, two can be on (a third tap swaps out the
 * one picked first; a tap on one picked takes it off).
 */
function PickTwo({ people, sc, pair, onPair }: { people: string[]; sc: ScoreIt | null; pair: string[]; onPair: (p: string[]) => void }) {
  return (
    <div role="group" aria-label="The two" data-call-pick-two className="grid grid-cols-4 gap-2">
      {people.map((p) => {
        const on = pair.includes(p);
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            data-call-pick={p}
            onClick={() => onPair(on ? pair.filter((x) => x !== p) : [...pair, p].slice(-2))}
            className={`nd-press relative flex flex-col items-center gap-1 rounded-[10px] px-1 py-1.5 text-center text-detail font-bold ${FOCUS} ${on ? PICKED : "outline-1 -outline-offset-1 outline-edge"}`}
          >
            {sc ? <CastFace name={p} sc={sc} size={50} /> : null}
            <span className="w-full">
              <FitName px={13}>{called(p)}</FitName>
            </span>
            {on && <Check className="absolute right-1 top-1 size-4 stroke-[3]" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A call's answers as buttons (the sports card's): groups with their colour, people as faces with their names (four across, the
 * rest behind "+N"), Yes / No or the maker's own. Faces of who called each once it's closed (`who`). A tap on yours takes it back.
 */
function Answers({ options, kind, sc, mine, onPick, who, right, disabled, unitOff = false, joined = false }: {
  options: string[];
  /** The setup's: one connected panel, the chosen one lifted (c-own); the card's stay separate tiles (c-card). */
  joined?: boolean;
  /** An over/under whose question says its unit: the buttons say "Under 45.5", not "Under 45.5 minutes" (c-card). */
  unitOff?: boolean;
  kind: CallView["answers"];
  sc: ScoreIt | null;
  mine: string | null;
  onPick?: (a: string) => void;
  who?: Map<string, { name: string; you: boolean; key: string; late?: true }[]>;
  /** What happened: the right answer (or answers, where several can be). */
  right?: string[] | null;
  disabled?: boolean;
}) {
  const [all, setAll] = useState(false);
  const two = kind === "two" && !!sc;
  const faces = (kind === "people" || kind === "two") && !!sc;
  const shown = faces && !all && options.length > 8 ? options.slice(0, 7) : options;
  const short = kind === "groups" ? shortGroupNames(options) : null;
  const label = (a: string) => short?.get(a) ?? (unitOff ? a.replace(/^((?:Under|Over) [\d.]+) .+$/, "$1") : a);
  // Three across leaves about 75 px for a name: a word longer than that ("Gladiators") stacks the three as rows instead.
  const across = options.length !== 3 || options.every((a) => label(a).split(/\s+/).every((w) => w.length <= 8));
  return (
    <div role="radiogroup" aria-label="Your answer" className={`grid ${joined ? "gap-[3px] rounded-[14px] bg-background p-[3px]" : "gap-2"} ${two ? "grid-cols-2" : faces ? "grid-cols-4" : !across ? "grid-cols-1" : options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {shown.map((a) => {
        const on = mine === a;
        const won = !!right?.includes(a);
        const lost = on && !!right && !won;
        const by = who?.get(a) ?? [];
        return (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={on}
            data-call-answer={a}
            disabled={disabled}
            aria-label={`${a}${on ? ". Your call. Double tap to take it back" : ""}`}
            onClick={() => onPick?.(a)}
            className={`nd-press relative flex disabled:opacity-100 ${faces ? "flex-col items-center gap-1 rounded-[10px] px-1 py-1.5 text-center" : "min-h-[52px] items-center gap-2 rounded-[10px] px-3 text-left"} text-row font-bold ${FOCUS} ${
              on ? PICKED : won ? "bg-secondary outline-[1.5px] -outline-offset-[1.5px] outline-good" : joined ? "text-foreground/85" : "outline-1 -outline-offset-1 outline-edge"
            }`}
          >
            {faces ? <CastFace name={a} sc={sc!} size={two ? 64 : 50} /> : kind === "groups" ? <i aria-hidden className="block h-[22px] w-3 flex-none rounded-[3px]" style={{ background: colourOf(sc, a) }} /> : null}
            {/* Faces carry first names, as Score it's do (the full name is the button's label). */}
            {/* Anything else wraps to a second line rather than cutting off ("Orange …"). */}
            <span className={faces ? "w-full text-detail" : "line-clamp-2 min-w-0 flex-1 break-words py-1 leading-tight"}>{faces ? <FitName px={13}>{called(a)}</FitName> : label(a)}</span>
            {won && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="What happened" />}
            {lost && <Cross className="size-4 flex-none stroke-[3]" aria-label="Not this time" />}
            {by.length > 0 && !won && !lost && (
              <span className="flex flex-none -space-x-1" aria-label={by.map((f) => (f.you ? "You" : f.late ? `${f.name}, late` : f.name)).join(", ")}>
                {by.slice(0, 3).map((f) => (
                  <Avatar key={f.key} id={f.key} name={f.name} size={16} />
                ))}
              </span>
            )}
          </button>
        );
      })}
      {shown.length < options.length && (
        <button type="button" data-call-more onClick={() => setAll(true)} aria-label={`${options.length - shown.length} more`} className="nd-press type-caption grid place-items-center rounded-[8px] text-[20px] text-muted-foreground outline-1 -outline-offset-1 outline-edge">
          +{options.length - shown.length}
        </button>
      )}
    </div>
  );
}

/** Score it's write for a call's answer, from the call itself (its shortcut, the card's What happened?); null when it can't be. */
export function scoreFor(v: CallView, answer: string): ScoreAdd | null {
  if (!v.entry) return null;
  if (v.form === "leaves") return { entry: v.entry, out: true, people: [answer], call: v.id, at: 0 };
  if (v.form === "who") return { entry: v.entry, moment: v.scoreMoment ?? undefined, people: [answer], call: v.id, at: 0 };
  if (v.form === "wins") return v.answers === "groups" ? { entry: v.entry, moment: v.scoreMoment ?? undefined, group: answer, call: v.id, at: 0 } : { entry: v.entry, moment: v.scoreMoment ?? undefined, people: [answer], call: v.id, at: 0 };
  return null;
}

/** Calls undecided at your point that Score it can settle (its Calls waiting). */
export const waitingOf = (calls: CallView[]) => calls.filter((v) => v.openness !== "notYet" && !v.decision && !v.letGo && !v.carriedTo && !!v.entry && v.form !== "own");

export interface CardActs {
  answer: (v: CallView, a: string | null) => void;
  score: (v: CallView, a: string) => void;
  say: (v: CallView, a: string) => void;
  end: (v: CallView) => void;
  /** Its maker deletes it while it's open (the live view's clock): gone for everyone. Absent where there's no clock. */
  remove?: (v: CallView) => void;
  carry: (v: CallView) => void;
  letGo: (v: CallView) => void;
}

/**
 * A call, as the sports call card draws one: whose call and the time left (or Closed, Decided), the question, its answers (buttons
 * while it's open, the same with everyone's faces once closed, the compact row once it's decided), the line under it, and the ways
 * to settle it: Score it or tomorrow's results, What happened? when nobody's scored it, the couch's say on its own question, Carry
 * it once research says it wasn't shown.
 */
export function ShowCallCard({ v, sc, at, acts, busy, unsent, fold }: { v: CallView; sc: ScoreIt | null; at: number | null; acts: CardActs; busy?: boolean; /** Your answer's still to send. */ unsent?: boolean; fold?: { onFold: () => void; just: boolean } }) {
  const [uncovered, setUncovered] = useState(false);
  const [ending, setEnding] = useState(false);
  // (It closes as your clock gets there, whether or not there's a signal to hear it by.)
  const left = at == null ? null : Math.max(0, v.closesAtMs - at);
  const open = v.openness === "open" && left !== 0;
  // While it's open on your clock you can still take it back entirely (the server says no once it's closed or decided).
  const canDelete = !!acts.remove && at != null;
  const d = v.decision;
  const decided = !!d?.answer && (!d.covered || uncovered);
  const covered = !!d?.covered && !uncovered;
  const who = new Map<string, { name: string; you: boolean; key: string; late?: true }[]>();
  for (const c of v.called ?? []) who.set(c.answer, [...(who.get(c.answer) ?? []), { name: c.name, you: c.you, key: c.who, late: c.late }]);
  const waiting = !open && !d && v.openness === "closed" && !v.letGo && !v.carriedTo;
  // The couch says what happened on its own question and the vote's over/under (research checks it after); the rest are scored.
  const says = v.says;
  const rights = d?.answers?.length ? d.answers : d?.answer && d.answer !== EVEN ? [d.answer] : [];
  const even = decided && d!.answer === EVEN;
  const when = open ? (left != null ? `${clockWords(left)} left` : "Open until you start") : decided ? "Decided" : v.carriedTo ? "Carried" : "Closed";
  // A table that moves by itself has a reason (docs/PLAN-lost-signal.md): whose answer came once the signal was back.
  const lateOnes = cameLate(v.called ?? []);
  const foot = decided
    ? even
      ? `${v.versus === "lasts" ? "Both still in" : "Level"} · no points either way`
      : v.yours && rights.includes(v.yours)
        ? `${d!.answer} · You called it, +1`
        : `${d!.answer}${v.yours ? ` · You had ${v.yours}` : ""}`
    : unsent
      ? "Waiting to send"
      : open
      ? // The couch's word (its own question, the vote's over/under): who settles it, said on the card (c-card).
        `${v.count} in · ${says ? "the couch settles it once it closes" : v.yours ? "change it until it closes" : "one tap"}`
      : v.carriedTo
        ? "Carried to the next episode · calls change until it starts"
        : v.letGo
          ? "Let go · no points either way"
          : `Closed · ${v.count} in`;
  return (
    <section data-show-call={v.id} data-call-state={decided ? "decided" : covered ? "covered" : open ? "open" : "closed"} aria-label={`${v.maker.you ? "Your" : `${v.maker.name}'s`} call: ${v.question}`} className="rounded-[12px] bg-card p-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold">
        <Avatar id={v.maker.userId} name={v.maker.name} size={20} />
        <span className="min-w-0 truncate">{v.maker.you ? "Your call" : `${v.maker.name}'s call`}</span>
        {fold?.just && <JustNow />}
        <span className="ml-auto flex-none font-semibold tabular-nums text-muted-foreground">{fold?.just ? "" : when}</span>
        {v.maker.you && open && !ending && (
          <button type="button" data-call-more-menu aria-label={canDelete ? "End or delete this call" : "End this call"} onClick={() => setEnding(true)} className="-my-1 -mr-1 grid size-8 place-items-center rounded-full text-muted-foreground">
            <MoreHorizontal className="size-4" />
          </button>
        )}
        {fold && <FoldButton onFold={fold.onFold} label={v.question} />}
      </div>
      <p className="type-caption text-[20px] leading-tight">{v.question}</p>
      {v.next && <p className="mt-1 text-detail text-muted-foreground">The next one after {clockWords(v.madeAtMs)} · not the one before it</p>}
      <div className="mt-2.5">
        {covered ? (
          <button type="button" data-call-uncover onClick={() => setUncovered(true)} className="nd-press flex h-14 w-full items-center justify-center gap-2 rounded-[8px] bg-secondary text-row font-extrabold">
            <Eye className="size-4" aria-hidden />
            Decided · tap to see
          </button>
        ) : (
          <Answers
            options={decided && v.answers !== "two" ? v.options.filter((a) => rights.includes(a) || a === v.yours || who.has(a)) : v.options}
            kind={v.answers}
            sc={sc}
            mine={v.yours}
            right={decided ? rights : null}
            who={open ? undefined : who}
            disabled={busy || (!open && !waiting) || (waiting && !says && !v.entry)}
            onPick={(a) => (open ? acts.answer(v, v.yours === a ? null : a) : waiting ? (says ? acts.say(v, a) : acts.score(v, a)) : undefined)}
            unitOff={v.answers === "choices" && /over or under [\d.]+ \S+\?$/i.test(v.question)}
          />
        )}
      </div>
      {decided && d!.split && !d!.corrected && <p className="mt-2 text-detail text-muted-foreground">Two answers came in: the most recent counts. Tap the right one to say so.</p>}
      {(waiting || (open && !says)) && !covered && (
        <p data-call-hint className="mt-2 flex items-start gap-2 text-detail leading-snug text-muted-foreground">
          <Zap className="mt-px size-3.5 flex-none" aria-hidden />
          {v.sofar != null && v.line != null ? (
            <span data-call-count>
              <b className="text-foreground">{v.sofar ? `${v.sofar} so far` : "None yet"}</b> · {waiting ? `Under at the end unless it passes ${v.line}` : `Over once it passes ${v.line}`}. Score each one in Score it.
            </span>
          ) : says ? (
            <span>{waiting ? <><b className="text-foreground">What happened?</b> Tap it when you see it.</> : "Say what happened on this card when you see it."}</span>
          ) : v.entry || v.form === "who" || v.form === "h2h" ? (
            <span>{waiting && v.entry ? <><b className="text-foreground">What happened?</b> Tap it to score it for the couch, or it&rsquo;s filled in with tomorrow&rsquo;s results.</> : <><b className="text-foreground">Score it</b> when it happens, or it&rsquo;s filled in with tomorrow&rsquo;s results.</>}</span>
          ) : (
            <span>It&rsquo;s filled in with tomorrow&rsquo;s results.</span>
          )}
        </p>
      )}
      {v.canCarry && (
        <div data-call-carry className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
          <p className="min-w-0 flex-[1_1_160px] text-detail text-muted-foreground">
            <b className="block text-row text-foreground">Not shown this episode</b>
            Carry it to the next one, everyone&rsquo;s calls kept?
          </p>
          <button type="button" data-call-letgo disabled={busy} onClick={() => acts.letGo(v)} className="nd-press h-10 rounded-full bg-secondary px-4 text-body-small font-bold">
            Let it go
          </button>
          <button type="button" data-call-carry-it disabled={busy} onClick={() => acts.carry(v)} className={`nd-press h-10 rounded-full px-4 text-body-small font-bold ${PICKED}`}>
            Carry it
          </button>
        </div>
      )}
      {ending ? (
        <div data-call-end-ask className="mt-2 flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-[1_1_100%] text-detail leading-snug">
            <b>{canDelete ? "End it or delete it?" : "End it?"}</b> {v.count > 1 ? `${v.count - 1} ${v.count === 2 ? "has" : "have"} answered.` : "Nobody else has answered."}
            {canDelete && <span className="text-muted-foreground"> Ending stops new answers and keeps these. Deleting takes it away for everyone.</span>}
          </span>
          <button type="button" onClick={() => setEnding(false)} className="nd-press ml-auto h-9 rounded-full bg-secondary px-3.5 text-body-small font-bold">
            Keep it
          </button>
          <button type="button" data-call-end onClick={() => { setEnding(false); acts.end(v); }} className={`nd-press h-9 rounded-full px-3.5 text-body-small font-bold ${PICKED}`}>
            End it
          </button>
          {canDelete && (
            <button type="button" data-call-delete onClick={() => { setEnding(false); acts.remove!(v); }} className="nd-press h-9 rounded-full bg-live px-3.5 text-body-small font-bold text-live-foreground">
              Delete
            </button>
          )}
        </div>
      ) : (
        <p data-call-foot aria-live="polite" className={`mt-2 text-detail ${decided && !!v.yours && rights.includes(v.yours) ? "font-bold text-good" : "text-muted-foreground"}`}>
          {foot}
          {lateOnes && !open && <span data-call-late className="font-normal text-muted-foreground"> · {lateOnes}</span>}
        </p>
      )}
    </section>
  );
}

/** Score it's Calls waiting: each call undecided at your point, its answers a tap from scoring what happened. */
export function CallsWaiting({ calls, sc, onScore }: { calls: CallView[]; sc: ScoreIt; onScore: (v: CallView, a: string) => void }) {
  if (!calls.length) return null;
  return (
    <div data-calls-waiting className="mb-4">
      <p className="mb-2 type-label text-muted-foreground">
        Calls waiting <small className="ml-1.5 text-detail font-semibold normal-case tracking-normal">tap what happened</small>
      </p>
      <div className="flex flex-col gap-2">
        {calls.map((v) => (
          <div key={v.id} data-call-waiting={v.id} className="rounded-[12px] bg-card p-3 outline-[1.5px] -outline-offset-[1.5px] outline-edge">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-muted-foreground">
              <Avatar id={v.maker.userId} name={v.maker.name} size={18} />
              {v.maker.you ? "Your call" : `${v.maker.name}'s call`} · {v.count} in
            </p>
            <p className="mt-1 text-body font-bold">{v.question}</p>
            <div className="mt-2">
              <Answers options={v.options} kind={v.answers} sc={sc} mine={null} onPick={(a) => onScore(v, a)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The game button at the thumb (the Games tab's own icon), wearing the ring of an open call's time left. */
export function GameButton({ onClick, left, of, bar = false }: { onClick: () => void; left: number | null; of: number; bar?: boolean }) {
  const say = useSay();
  // In the chat bar (W1) it's the sports bar's round 44 px button; the ring runs just inside its edge.
  const box = bar ? 44 : 56;
  const r = box / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" data-call-game onClick={onClick} aria-haspopup="dialog" aria-label={`${say.as("Make a game on this episode")}${left != null ? `. A call is open, ${Math.ceil(left / 1000)} seconds left` : ""}`} className={`nd-press relative grid flex-none place-items-center bg-card ${bar ? "size-11 rounded-full" : "h-14 rounded-[10px]"}`}>
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <line x1="6" x2="10" y1="11" y2="11" />
        <line x1="8" x2="8" y1="9" y2="13" />
        <line x1="15" x2="15.01" y1="12" y2="12" />
        <line x1="18" x2="18.01" y1="10" y2="10" />
        <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
      </svg>
      {left != null && (
        <svg viewBox={`0 0 ${box} ${box}`} className="pointer-events-none absolute inset-0 size-full -rotate-90 motion-reduce:hidden" aria-hidden>
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke="var(--color-muted-foreground)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, left / of))} />
        </svg>
      )}
    </button>
  );
}

/**
 * The couch's calls on an episode you haven't started (Tonight, behind; the journey's "Behind without the live view"): read with no
 * clock (open until you start watching), the ones still waiting on you counted for Tonight's row. `asked`: it has been answered, or won't be.
 */
export function useCallsBefore(seasonId: string | null, couchId: string | null, n: number | null) {
  const [read, setRead] = useState<CallsRead | null>(null);
  const [asked, setAsked] = useState(false);
  const [sc, setSc] = useState<ScoreIt | null>(null);
  const load = useCallback(async () => {
    if (!seasonId || !n) return;
    try {
      setRead(await showCallsApi.read(seasonId, couchId, n, null));
    } catch {
      setRead(null);
    }
  }, [seasonId, couchId, n]);
  useEffect(() => {
    if (!seasonId || !n) return;
    let on = true;
    showCallsApi.read(seasonId, couchId, n, null).then(
      (r) => on && (setRead(r), setAsked(true)),
      () => on && (setRead(null), setAsked(true))
    );
    return () => {
      on = false;
    };
  }, [seasonId, couchId, n]);
  useEffect(() => {
    if (!seasonId || !n || !read?.calls.length || sc) return;
    scoreApi.shapes(seasonId, couchId, n).then(setSc, () => {});
  }, [seasonId, couchId, n, read, sc]);
  const waiting = (read?.calls ?? []).filter((v) => v.openness === "open" && !v.yours && !v.maker.you);
  return { read, sc, waiting, load, asked };
}

/** The calls on an episode, answered before you start: each card, your call a tap (it closes for you once you start watching). */
export function CallsBeforeSheet({ open, onClose, seasonId, couchId, n, title, before }: { open: boolean; onClose: () => void; seasonId: string; couchId: string | null; n: number; title: string; before: ReturnType<typeof useCallsBefore> }) {
  const [busy, setBusy] = useState(false);
  const write = async (f: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
      await before.load();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const nothing = () => {};
  const acts: CardActs = {
    answer: (v, a) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { answer: a, before: true })),
    score: nothing,
    say: nothing,
    end: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { end: true })),
    carry: nothing,
    letGo: nothing,
  };
  const calls = (before.read?.calls ?? []).filter((v) => v.openness === "open");
  return (
    <Sheet open={open} onOpenChange={(x) => !x && onClose()} title="The couch's calls" subtitle={title}>
      <div data-calls-before className="flex flex-col gap-2">
        {calls.map((v) => (
          <ShowCallCard key={v.id} v={v} sc={before.sc} at={null} acts={acts} busy={busy} />
        ))}
        <p className="mt-1 text-detail leading-snug text-muted-foreground">
          Answer them now, before you start. Or start watching in the live view and each one meets you at its moment, with the same time
          everyone had. How each went stays covered until you reach it.
        </p>
      </div>
    </Sheet>
  );
}

/**
 * The calls on the episode you last watched (Tonight's You last watched chapter): the night's tally and each call as it went, the
 * couch's say on its own question still to give, and, the morning after, research's corrections and Carry it to the next episode
 * where research says it wasn't shown. Nothing when the episode had no calls. Watchers too: a call is anyone's on the couch.
 */
export function CallsAfter({ seasonId, couchId, n, title }: { seasonId: string; couchId: string | null; n: number; title: string }) {
  return <CallsOn seasonId={seasonId} couchId={couchId} n={n} title={title} calls={useCallsBefore(seasonId, couchId, n)} />;
}
/** The same, read by whoever draws it. */
export function CallsOn({ seasonId, couchId, n, title, calls }: { seasonId: string; couchId: string | null; n: number; title: string; calls: ReturnType<typeof useCallsBefore> }) {
  const [busy, setBusy] = useState(false);
  const list = calls.read?.calls ?? [];
  if (!list.length) return null;
  const write = async (f: () => Promise<unknown>, after?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
      await calls.load();
      if (after) toast(after);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const nothing = () => {};
  const acts: CardActs = {
    answer: nothing,
    score: nothing,
    end: nothing,
    say: (v, a) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { said: a, at: v.closesAtMs })),
    carry: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { carry: true }), "Carried to the next episode · the couch is told"),
    letGo: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { letGo: true })),
  };
  return (
    <section data-calls-after={n} className="mx-4 mt-[26px]">
      <p className="type-label pb-1.5 text-muted-foreground">Calls on {title}</p>
      {list.some((v) => v.decision?.answer) && <CallTally rows={calls.read!.tally} />}
      <div className="flex flex-col gap-2">
        {list.map((v) => (
          <ShowCallCard key={v.id} v={v} sc={calls.sc} at={null} acts={acts} busy={busy} />
        ))}
      </div>
    </section>
  );
}
