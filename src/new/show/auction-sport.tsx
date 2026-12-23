"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, ChevronRight, Hand, Lock, Minus, Plus, Search, X } from "lucide-react";
import * as Team from "@/lib/game/auction-team.js";
import type { AuctionTable, SheetBid, SheetMoney } from "@/lib/game/auction-team.js";
import { andList } from "@/lib/game/modules";
import { sportOf } from "@/lib/sports";
import { backupsOf } from "@/lib/sports/leaders";
import { nameAnswers, playerMatches, shown as numberSaid, sortRows, type TableRow } from "@/lib/stats/table";
import { lockTime } from "../clock";
import type { DraftAction, DraftFace, DraftGame } from "../data";
import { Segmented } from "../settings/controls";
import { PlayerRow } from "../stats/pick-list";
import { headlinePoints, usePlayerNumbers, type PickCandidate } from "../stats/sport-pick";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { crowded, HelpSomeone, WaitingOn } from "./draft-people";
import { first } from "./moves";
import { Face } from "./parts";
import { slotWord } from "./slot-words";

// A sport's auction: a sheet of sealed bids for a whole team out of a league of players (lane 7 part 21; docs/design-round/
// l7-p21-sheet-shape.md B1 to B18). The lineup is the sheet: every bid is for a place on the team, so the places say what's short, filter
// the players and decide what a sheet costs, and a second bid at a place is a backup, in only if the one over it is lost. Two views of one
// sheet: Players (a place at a time, a price to tap) and Your team (the lineup, weighed). Its sums, prices and "Fill it for me" are
// lib/game/auction-team.js's, the rule the engine settles by. A show's auction is draft.tsx's AuctionRoom, whose waiting card, card and
// write come in as props.

const cash = (n: number) => `$${n.toLocaleString("en-US")}`;
const PAGE = 40;
/** A bid worth having someone behind. */
const DEAR = 10;
type SetRows = (next: SheetBid[]) => void;

/** A bid's down, price and up, or (with `onOut`) taken out at the lowest price. */
function Steps({ t, rows, r, who, m, step, set }: { t: AuctionTable; rows: SheetBid[]; r: SheetBid; who: string; m: SheetMoney; step: number; set: SetRows }) {
  const up = Team.moved(t, rows, r.castawayId, Team.stepUp(r.bid, step), m);
  const box = "grid size-9 place-items-center rounded-[2px] outline-1 -outline-offset-1 outline-edge";
  return (
    <span className="flex flex-none items-center">
      <button type="button" data-bid-down={who} aria-label={`${who} down $${step}`} disabled={r.bid <= m.floor} onClick={() => set(Team.moved(t, rows, r.castawayId, Team.stepDown(r.bid, step), m))} className="nd-press grid size-11 flex-none place-items-center disabled:opacity-35">
        <span className={box}>
          <Minus className="size-[18px]" aria-hidden />
        </span>
      </button>
      <b data-bid-price aria-live="polite" className="type-num w-12 flex-none text-center text-num">{cash(r.bid)}</b>
      <button type="button" data-bid-up={who} aria-label={`${who} up $${step}`} disabled={up === rows} onClick={() => set(up)} className="nd-press grid size-11 flex-none place-items-center disabled:opacity-35">
        <span className={box}>
          <Plus className="size-[18px]" aria-hidden />
        </span>
      </button>
    </span>
  );
}

/** The team as its lineup (B9 to B11): a row a place with whoever it's for, a backup under each, an empty place the way to find someone; the
 *  bench a second panel, its empty places one row. With no `set` it's read only. */
function TeamSheet({
  t,
  rows,
  m,
  step,
  set,
  faces,
  name,
  points,
  worth,
  onFace,
  onFind,
  onBackup,
}: {
  t: AuctionTable;
  rows: SheetBid[];
  m: SheetMoney;
  step: number;
  set?: SetRows;
  faces: Map<string, DraftFace>;
  name: (n: string) => string;
  points: (id: string) => string | null;
  /** What they're priced at, where a bid is under half of it: a bid that likely loses says so in place of the points. */
  worth: (r: SheetBid) => number | null;
  onFace: (c: DraftFace) => void;
  onFind?: (place: number | null) => void;
  /** Find a backup for someone; offered under a dear bid that has none. */
  onBackup?: (id: string) => void;
}) {
  const starts = t.labels.length;
  const at = new Map(Team.placesOf(rows).map((g) => [g[0].place, g]));
  const bench = [...at.keys()].filter((p) => p >= starts).sort((a, b) => a - b);
  const left = m.size - starts - bench.length;
  const place = (p: number, word: string) => {
    const g = at.get(p);
    const main = g?.[0];
    const c = main && faces.get(main.castawayId);
    if (!main || !c)
      return (
        <li key={p} className="border-t border-border first:border-t-0">
          <button type="button" data-find={word} disabled={!onFind} onClick={() => onFind?.(p)} className="nd-press flex min-h-14 w-full items-center gap-2.5 pl-3 pr-4 text-left">
            <b className="w-9 flex-none text-detail font-extrabold">{word}</b>
            <span aria-hidden className="size-9 flex-none rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] outline-edge" />
            <span className="type-row flex-1">{onFind ? "Find one" : "The best one left"}</span>
            {onFind && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
          </button>
        </li>
      );
    const who = name(c.name);
    return (
      <li key={p} data-place={word} data-bid={who} className="border-t border-border first:border-t-0">
        <div className="flex min-h-14 items-center gap-2.5 pl-3 pr-1">
          <span className="w-9 flex-none text-detail font-bold text-muted-foreground">{word}</span>
          <button type="button" onClick={() => onFace(c)} className="nd-press flex min-h-14 min-w-0 flex-1 items-center gap-2.5 text-left">
            <Face src={c.photo} name={c.name} className={`size-9 flex-none rounded-[3px] ${set ? "max-[359px]:hidden" : ""}`} />
            <span className="min-w-0">
              <span className="type-row block leading-tight">
                <FitName px={15}>{who}</FitName>
              </span>
              {(worth(main) !== null || points(c.id)) && <small className="block truncate text-detail leading-tight text-muted-foreground">{worth(main) !== null ? `priced at ${cash(worth(main)!)}` : points(c.id)}</small>}
            </span>
          </button>
          {set ? <Steps t={t} rows={rows} r={main} who={who} m={m} step={step} set={set} /> : <b data-bid-price className="type-num flex-none pr-3 text-num">{cash(main.bid)}</b>}
        </div>
        {onBackup && g!.length === 1 && p < starts && main.bid >= DEAR && (
          <button type="button" data-find-backup={who} onClick={() => onBackup(main.castawayId)} className="nd-press flex min-h-11 w-full items-center gap-2.5 pb-1.5 pl-[57px] pr-4 text-left text-body-small font-semibold text-muted-foreground">
            <Plus className="size-4 flex-none" aria-hidden />
            Add a backup
          </button>
        )}
        {g!.slice(1).map((r) => {
          const b = faces.get(r.castawayId);
          return (
            b && (
              <button key={r.castawayId} type="button" data-backup={name(b.name)} onClick={() => onFace(b)} className={`nd-press flex min-h-11 w-full items-center gap-2.5 pb-1.5 pl-[57px] text-left ${set ? "pr-1" : "pr-4"}`}>
                <Face src={b.photo} name={b.name} className="size-7 flex-none rounded-[3px]" />
                <span className="min-w-0 flex-1 text-body-small leading-tight">
                  {name(b.name)} <small className="whitespace-nowrap text-detail text-muted-foreground">if outbid</small>
                </span>
                <b className={`type-num flex-none text-num-row text-muted-foreground ${set ? "mr-11 w-12 text-center" : ""}`}>{cash(r.bid)}</b>
              </button>
            )
          );
        })}
      </li>
    );
  };
  return (
    <div data-team-sheet className="flex flex-col gap-3 px-4">
      <ul className="rounded-[4px] bg-card">{t.labels.map((l, i) => place(i, slotWord(l)))}</ul>
      {m.size > starts && (
        <ul data-bench className="rounded-[4px] bg-card">
          {bench.map((p) => place(p, "Bench"))}
          {left > 0 && (
            <li className="border-t border-border first:border-t-0">
              <button type="button" data-find="Bench" disabled={!onFind} onClick={() => onFind?.(null)} className="nd-press flex h-14 w-full items-center gap-2.5 pl-3 pr-4 text-left">
                <b className="flex-none text-detail font-extrabold">Bench</b>
                <span className="type-row flex-1 pl-2">{onFind ? `Find ${left === 1 ? "one more" : `${left}${bench.length ? " more" : ""}`}` : `The best ${left === 1 ? "one" : left} left`}</span>
                {onFind && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/** What would happen with the sheet as it stands, the foot's one line (B14). */
function sheetSays(rows: SheetBid[], m: SheetMoney, fill: boolean, lineupMet: boolean): string {
  const open = m.size - Team.placesOf(rows).length;
  if (open === m.size) return fill ? "With no bids you'd be given a team of whoever's left" : "With no bids you'd have no team";
  if (open > 0) {
    const where = lineupMet ? `${open === 1 ? "1 bench place has" : `${open} bench places have`}` : `${open === 1 ? "1 place has" : `${open} places have`}`;
    return `${where} no bid${fill ? ": you'd be given the best left" : " and would stay empty"}`;
  }
  return Team.spare(rows, m) > 0 ? "Every place has a bid. Money you don't bid goes unused" : "Every place has a bid. Lower one to raise another";
}

export function SportAuctionRoom({
  game,
  league,
  names,
  write,
  waiting,
  sheet,
}: {
  game: DraftGame;
  league: string | null;
  names: { name: (n: string | null | undefined) => string; role: (n: string | null | undefined) => string | null };
  write: (leagueId: string, body: DraftAction, said?: string) => Promise<boolean>;
  /** The room before it opens (draft.tsx WaitingCard). */
  waiting: ReactNode;
  /** A player's card over the room, with this foot (draft.tsx DraftFaceSheet). */
  sheet: (face: DraftFace | null, onClose: () => void, foot: ReactNode, line: string | null) => ReactNode;
}) {
  const a = game.auction!;
  const live = game.phase === "live";
  const youIn = !!game.you && game.locked.includes(game.you);
  const faces = useMemo(() => new Map(game.cast.map((c) => [c.id, c])), [game.cast]);
  const m: SheetMoney = useMemo(() => ({ size: game.size, total: a.total, floor: a.floor, max: a.total - a.floor * (game.size - 1), most: a.most }), [game.size, a.total, a.floor, a.most]);

  // The numbers beside every player (the draft list's own read), and from the same numbers what each is worth here and a price to start from.
  const cast = useMemo<PickCandidate[]>(() => game.cast.map((c) => ({ id: c.id, name: c.name, team: c.tribe?.name ?? null, position: slotWord((names.role(c.name) ?? "").toUpperCase()) || null, photo: c.photo })), [game.cast]); // eslint-disable-line react-hooks/exhaustive-deps
  const nums = usePlayerNumbers(league ?? "", cast, game.scoring ?? headlinePoints(league));
  const byRow = useMemo(() => new Map(nums.rows.map((r) => [r.id, r])), [nums.rows]);
  const values = useMemo(() => (nums.lead ? new Map(sortRows(nums.rows, null, nums.lead).map((x) => [x.row.id, x.value])) : new Map<string, number | null>()), [nums.rows, nums.lead]);
  const coming = !!league && !!nums.lead && !nums.table && !nums.q.isError;
  // A backup goalie or quarterback most likely sits (leaders.ts backupsOf): worth nothing here, as the engine has it (cast-values.ts), so he's
  // never priced as a starter for the few games he had, and the list has him after everyone else, as a draft's does (draft.tsx DraftList).
  const sitters = useMemo(() => backupsOf((league ? sportOf(league)?.oneStarts : null) ?? [], cast.map((c) => ({ id: c.id, team: c.team, position: c.position ?? null, games: byRow.get(c.id)?.games ?? 0 }))), [league, cast, byRow]);
  const t = useMemo(() => {
    const p = a.places ?? { labels: [], kinds: [], of: [] };
    const plays = Team.playsOf(nums.rows.map((r) => ({ pos: r.sub ?? "", games: r.games })));
    const worth = (id: string) => {
      const v = values.get(id);
      return v == null || sitters.has(id) ? null : v * (plays.get(byRow.get(id)?.sub ?? "") ?? 1);
    };
    return Team.auctionTable({
      labels: p.labels,
      seats: game.seats.length,
      free: game.cast.map((c, i) => ({ id: c.id, value: worth(c.id), pos: cast[i].position ?? "", kind: p.kinds[p.of[i]] ?? [] })),
    });
  }, [a.places, game.cast, game.seats.length, values, cast, nums.rows, byRow, sitters]);
  const prices = useMemo(() => Team.pricesOf(t, m), [t, m]);

  // Bids not locked in survive Back, a reload and a phone that drops the app; someone else's aren't kept.
  const keepKey = `gys.bids.${game.leagueId}.${game.you ?? ""}`;
  const kept = (): SheetBid[] => {
    try {
      const was = JSON.parse(localStorage.getItem(keepKey) ?? "[]");
      return Array.isArray(was) ? Team.arranged(t, was.filter((r) => typeof r?.castawayId === "string" && Number.isInteger(r?.bid) && faces.has(r.castawayId))) : [];
    } catch {
      return [];
    }
  };
  const [rows, setRows] = useState<SheetBid[]>(kept);
  const [view, setView] = useState<"players" | "team">("players");
  // The place looked at: a kind of place by its index in `types`, "all", or (null) the first that's short.
  const [at, setAt] = useState<number | "all" | null>(null);
  const [q, setQ] = useState("");
  const [many, setMany] = useState(PAGE);
  const [step, setStep] = useState<"5" | "1">("5");
  const [looking, setLooking] = useState<DraftFace | null>(null);
  const [under, setUnder] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const [changing, setChanging] = useState(false);
  const [picking, setForWho] = useState<string | null>(null);
  const forWho = picking && !game.locked.includes(picking) ? picking : null;
  useEffect(() => {
    if (forWho || !game.you) return;
    try {
      if (rows.length) localStorage.setItem(keepKey, JSON.stringify(rows));
      else localStorage.removeItem(keepKey);
    } catch {
      /* no storage: the bids live on the screen only */
    }
  }, [rows, forWho, keepKey, game.you]);

  const acting = forWho ?? game.you;
  const done = !forWho && youIn && !changing;
  const shownRows = useMemo(() => (done ? Team.arranged(t, (a.mine ?? []).filter((r) => faces.has(r.castawayId))) : rows), [done, a.mine, rows, t, faces]);
  const forName = forWho ? first(game.seats.find((s) => s.playerId === forWho)?.name ?? "someone") : null;
  const waitingOn = game.seats.filter((s) => !game.locked.includes(s.playerId));
  const away = waitingOn.filter((s) => !s.you);
  const closes = a.closesAt ? lockTime(Date.parse(a.closesAt)) : null;
  const groups = Team.placesOf(rows);
  const open = m.size - groups.length;
  const left = m.total - Team.costOf(shownRows);
  const bidOn = new Map(rows.map((r) => [r.castawayId, r]));
  const isBackup = (r: SheetBid) => groups.some((g) => g[0].castawayId !== r.castawayId && g.includes(r));
  const worthOf = (r: SheetBid) => {
    const p = prices?.get(r.castawayId) ?? 0;
    return p > DEAR / 2 && r.bid * 2 < p ? p : null;
  };
  const pointsOf = (id: string) => {
    const v = values.get(id);
    return nums.lead && v != null ? `${numberSaid(nums.lead, v)} a game` : null;
  };

  // What each kind of place has of what it takes, and the one being looked at.
  const taken = new Set(rows.map((r) => r.place));
  const needs = t.types.map((x) => ({ word: slotWord(x.label), n: x.at.length, have: x.at.filter((p) => taken.has(p)).length }));
  const short = needs.findIndex((x) => x.have < x.n);
  const [firstShort] = useState(short);
  const looked: number | "all" = at ?? (t.labels.some(Boolean) && firstShort >= 0 ? firstShort : "all");
  const underPlace = under ? (rows.find((r) => r.castawayId === under)?.place ?? null) : null;
  const term = q.trim();
  const list = useMemo(() => {
    const fits = (id: string) => {
      const kind = t.by.get(id)?.kind ?? [];
      if (underPlace !== null) return id !== under && (underPlace >= t.labels.length || kind.includes(underPlace));
      return looked === "all" || kind.includes(t.types[looked].at[0]);
    };
    const v = (id: string) => values.get(id) ?? -1;
    return game.cast
      .filter((c) => (term ? playerMatches(term, { name: c.name, number: c.number ?? byRow.get(c.id)?.number, teams: [c.tribe?.name] }) : fits(c.id)))
      .sort(
        (x, y) =>
          (term ? Number(!nameAnswers(term, x.name)) - Number(!nameAnswers(term, y.name)) : 0) ||
          (looked === "all" && prices ? (prices.get(y.id) ?? 0) - (prices.get(x.id) ?? 0) : 0) ||
          Number(sitters.has(x.id)) - Number(sitters.has(y.id)) ||
          v(y.id) - v(x.id) ||
          (x.rank ?? 1e9) - (y.rank ?? 1e9) ||
          x.name.localeCompare(y.name)
      );
  }, [game.cast, term, looked, under, underPlace, t, values, prices, byRow, sitters]);

  const go = (to: "players" | "team") => {
    setView(to);
    window.scrollTo(0, 0);
  };
  const find = (place: number | null) => {
    setAt(place === null ? "all" : t.types.findIndex((x) => x.at.includes(place)));
    setQ("");
    setMany(PAGE);
    go("players");
  };
  const backUp = (id: string) => {
    setUnder(id);
    setLooking(null);
    setQ("");
    setMany(PAGE);
    go("players");
  };
  const bid = (id: string) => {
    const offer = Team.offerFor(t, rows, id, m, prices, under);
    if (!offer) return;
    setRows(Team.withBid(t, rows, id, offer));
    if (under) {
      setUnder(null);
      go("team");
    }
  };
  const takeOut = (id: string) => {
    const was = rows;
    setRows(Team.without(t, rows, id));
    setLooking(null);
    toast(`Took ${names.name(faces.get(id)?.name)} out`, { undo: () => setRows(was) });
  };
  const fill = () => {
    const was = rows;
    setRows(Team.wholeSheet(t, { ...m, rows, prices, seat: Math.max(0, game.seats.findIndex((s) => s.playerId === acting)) }));
    setUnder(null);
    go("team");
    toast(was.length ? `${open} more bids made` : `${m.size} bids made: change any of them`, { undo: () => setRows(was) });
  };

  async function lockIn() {
    if (!acting) return;
    setAsk(false);
    // (An Undo still up from the sheet has nothing to undo once it's in.)
    toast.dismiss();
    const last = waitingOn.length === 1 && waitingOn[0].playerId === acting;
    const ok = await write(game.leagueId, { action: "bid", playerId: acting, bids: rows }, forName && !last ? `Locked in ${forName}'s bids` : undefined);
    if (ok) {
      setRows(forName ? kept() : []);
      setForWho(null);
      setChanging(false);
      window.scrollTo(0, 0);
    }
  }

  /** A row's end: the price, which is the button (B5). Before it opens, a plain figure. */
  const priceOf = (c: DraftFace) => {
    if (coming) return <span aria-hidden className="ml-2 h-11 w-[68px] flex-none animate-pulse rounded-[3px] bg-secondary" />;
    const mine = bidOn.get(c.id);
    const offer = mine ? null : Team.offerFor(t, rows, c.id, m, prices, under);
    const who = names.name(c.name);
    if (!live) return <b className="type-num ml-2 mr-1 w-12 flex-none text-right text-num-row">{offer ? cash(offer.bid) : ""}</b>;
    if (!mine && !offer) return <span className="w-[76px] flex-none" />;
    const backup = mine ? isBackup(mine) : offer!.backup;
    // Where a tap puts them, when it isn't the place being looked at: the flex, the bench, behind someone. And a price the money cut short.
    const to = offer && !offer.backup ? Team.withBid(t, rows, c.id, offer).find((r) => r.castawayId === c.id)!.place : null;
    const word = to === null ? null : to >= t.labels.length ? "Bench" : looked !== "all" && !term && t.labels[to] !== t.types[looked].label ? slotWord(t.labels[to]) : null;
    const say = mine ? (backup ? "Backup" : "Your bid") : backup ? "Backup" : offer!.cut ? "Your most" : (word ?? "Bid");
    return (
      <button
        type="button"
        data-bid-on={who}
        data-yours={mine ? (backup ? "backup" : "bid") : undefined}
        aria-pressed={!!mine}
        aria-label={mine ? `${who}: your ${backup ? "backup" : "bid"}, ${mine.bid} dollars. Change it` : `${backup ? "Backup" : "Bid"} ${offer!.bid} dollars on ${who}${word ? `, for ${word === "Bench" ? "the bench" : word}` : ""}${offer!.cut ? ", the most you can" : ""}`}
        onClick={() => (mine ? setLooking(c) : bid(c.id))}
        className={`nd-press ml-2 flex h-11 w-[68px] flex-none flex-col items-center justify-center rounded-[3px] leading-none ${mine ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}
      >
        <small className={`text-badge ${mine ? "" : "text-muted-foreground"}`}>{say}</small>
        <b className="type-num text-num">{cash(mine ? mine.bid : offer!.bid)}</b>
      </button>
    );
  };

  const lookedAt = looking ? bidOn.get(looking.id) : undefined;
  const lookedOffer = looking && !lookedAt ? Team.offerFor(t, rows, looking.id, m, prices, under) : null;
  const behindOf = (r: SheetBid) => groups.find((g) => g.includes(r))?.[0];
  const over = lookedAt && isBackup(lookedAt) ? behindOf(lookedAt) : null;
  const nameOf = (id: string | null | undefined) => names.name(id ? faces.get(id)?.name : null);
  const alone = lookedAt && !over && groups.find((g) => g.includes(lookedAt))?.length === 1;
  const foot = !looking ? null : !live || done ? (
    <p className="pt-1 text-detail text-muted-foreground">{done ? "Your bids are in. Change them to bid again." : "The bidding hasn't started"}</p>
  ) : (
    <div data-draft-sheet-foot className="flex flex-col gap-2 pt-1">
      <p className="text-detail text-muted-foreground">
        {over ? `Behind ${nameOf(over.castawayId)}: yours only if you're outbid there` : lookedAt ? `Your bid · ${cash(left)} left` : lookedOffer?.backup ? `Behind ${nameOf(lookedOffer.over)}: yours only if you're outbid there, and it costs nothing else` : lookedOffer ? `${cash(left)} left for ${open === 1 ? "1 more place" : `${open} more places`} · you can change it after` : "That's every bid you can make"}
      </p>
      <div className="flex items-center gap-2">
        {lookedAt ? (
          <>
            <Steps t={t} rows={rows} r={lookedAt} who={names.name(looking.name)} m={m} step={Number(step)} set={setRows} />
            <Btn data-sheet-pick="out" onClick={() => takeOut(looking.id)} className="h-12 flex-1">
              Take it back
            </Btn>
          </>
        ) : (
          <Btn
            data-sheet-pick="bid"
            tone="must"
            disabled={!lookedOffer}
            onClick={() => {
              bid(looking.id);
              setLooking(null);
            }}
            className="h-12 flex-1"
          >
            {lookedOffer ? `${lookedOffer.backup ? "Backup" : "Bid"} ${cash(lookedOffer.bid)}` : "No bids left to make"}
          </Btn>
        )}
      </div>
      {alone && rows.length < m.most && (
        <Btn
          data-add-backup
          wide
          onClick={() => backUp(looking.id)}
        >
          Add a backup, in case you&rsquo;re outbid
        </Btn>
      )}
    </div>
  );

  // A place more than one position fills says which, once it's looked at ("W/R/T takes a WR, RB or TE").
  const takes = (() => {
    if (looked === "all") return null;
    const x = t.types[looked];
    const of = [...new Set(cast.filter((c) => t.by.get(c.id)?.kind.includes(x.at[0])).map((c) => c.position).filter((p): p is string => !!p && p !== slotWord(x.label)))];
    return of.length > 1 ? `${slotWord(x.label)} takes ${of.slice(0, -1).join(", ")} or ${of[of.length - 1]}` : null;
  })();
  const lead = nums.lead;
  const heldLine = nums.table?.held?.line ?? null;
  return (
    <div data-sport-auction={view}>
      {!live && waiting}
      {live && !rows.length && !done && !forWho && !changing && (
        <p data-auction-rule className="mx-4 mt-3.5 text-row leading-snug">
          Win {m.size} players with {cash(m.total)} of play money. Bids are secret. The highest gets the player and pays it; a tie is drawn. Tap a price to bid it.
        </p>
      )}
      {live && done && <h1 className="type-section mx-4 mt-5">You&rsquo;re in</h1>}
      {live && (
        <p data-auction-when className={`mx-4 text-detail text-muted-foreground ${done ? "mt-1.5" : rows.length || forWho || changing ? "mt-3.5" : "mt-1.5"}`}>
          {done ? `Change your bids until everyone's in${closes ? `, or ${closes}` : ""}` : [closes ? `Closes ${closes}` : "Closes once everyone's in", game.seats.length > 1 ? `${game.locked.length} of ${game.seats.length} in` : null].filter(Boolean).join(" · ")}
        </p>
      )}
      {done && crowded(game) && <WaitingOn game={game} verb="bidding" />}
      {done && !crowded(game) && game.seats.length > 1 && (
        <div data-in-row className="flex justify-around px-4 pt-4">
          {game.seats.map((s) => {
            const isIn = game.locked.includes(s.playerId);
            return (
              <span key={s.playerId} data-in={isIn || undefined} className="flex flex-col items-center gap-1 text-detail">
                <span className={isIn ? "" : "opacity-60"}>
                  <Avatar id={s.userId ?? s.playerId} name={s.name} size={30} />
                </span>
                <b className="max-w-[80px] truncate font-semibold">{s.you ? "You" : first(s.name)}</b>
                <small className={isIn ? "font-bold text-good" : "text-muted-foreground"}>{isIn ? "Bids in" : "Not in yet"}</small>
              </span>
            );
          })}
        </div>
      )}
      {forWho && (
        <div data-for-bar className="mx-4 mt-3 flex items-center gap-2 rounded-[3px] bg-secondary px-3 py-2 text-detail">
          <Hand className="size-4 flex-none" aria-hidden />
          <span className="flex-1">
            Placing <b>{forName}</b>&rsquo;s bids for them. You won&rsquo;t see anything they bid themselves.
          </span>
          <button
            type="button"
            onClick={() => {
              setForWho(null);
              setUnder(null);
              setRows(kept());
            }}
            className="min-h-11 px-2 font-bold"
          >
            Cancel
          </button>
        </div>
      )}

      {live && !done && !under && (
        <div className="mx-4 mt-3">
          <Segmented
            label="Players or your bids"
            options={[
              { id: "players", title: "Players" },
              { id: "team", title: `${forName ? `${forName}'s` : "Your"} bids · ${groups.length} of ${m.size}` },
            ]}
            value={view}
            onPick={go}
            attrs={(id) => ({ "data-sheet-view": id })}
          />
        </div>
      )}

      {done || (live && view === "team" && !under) ? (
        <section data-your-bids className={done ? "mt-5" : "mt-1"}>
          {!done && (
            <div className="mb-1 flex min-h-[52px] items-center justify-end gap-2.5 px-4">
              <small className="text-detail text-muted-foreground">Each tap</small>
              <span className="w-[104px]">
                <Segmented label="How much each tap changes a bid" options={[{ id: "5", title: "$5" }, { id: "1", title: "$1" }]} value={step} onPick={setStep} attrs={(id) => ({ "data-bid-step": id })} />
              </span>
            </div>
          )}
          <TeamSheet t={t} rows={shownRows} m={m} step={Number(step)} set={done ? undefined : setRows} faces={faces} name={names.name} points={pointsOf} worth={worthOf} onBackup={done ? undefined : backUp} onFace={setLooking} onFind={done ? undefined : find} />
        </section>
      ) : (
        <section data-auction-players>
          {under ? (
            <div data-under-bar className="sticky top-14 z-10 mt-3 flex items-center gap-2 border-y border-border bg-background px-4 py-1.5">
              <span className="type-row min-w-0 flex-1">A backup for {nameOf(under)}</span>
              <button
                type="button"
                onClick={() => {
                  setUnder(null);
                  go("team");
                }}
                className="min-h-11 px-2 text-row font-bold"
              >
                Cancel
              </button>
            </div>
          ) : (
            t.labels.some(Boolean) && (
              <div data-need-row role="radiogroup" aria-label="Which place" className="sticky top-14 z-10 mt-2 flex gap-1 overflow-x-auto bg-background px-4 py-1.5 [scrollbar-width:none]">
                {[{ word: "All", n: 0, have: 0 }, ...needs].map((x, k) => {
                  const id = k === 0 ? ("all" as const) : k - 1;
                  const on = !term && looked === id;
                  const met = k > 0 && x.have >= x.n;
                  return (
                    <button
                      key={x.word}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-need={x.word}
                      data-met={met || undefined}
                      aria-label={k === 0 ? "Everyone" : `${x.word}: ${x.have} of ${x.n}`}
                      onClick={() => {
                        setAt(id);
                        setQ("");
                        setMany(PAGE);
                      }}
                      className={`nd-press flex h-12 min-w-[41px] flex-1 flex-col items-center justify-center rounded-[3px] px-0.5 ${on ? "chosen" : ""} ${met && !on ? "text-muted-foreground" : ""}`}
                    >
                      <b className="text-body-small font-extrabold leading-tight tracking-[-0.02em]">{x.word}</b>
                      {k > 0 && live && (met ? <Check className="mt-0.5 size-3.5" aria-hidden /> : <small className="whitespace-nowrap text-badge">{`${x.have} of ${x.n}`}</small>)}
                    </button>
                  );
                })}
              </div>
            )
          )}
          <label className="relative mx-4 mt-1.5 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              data-draft-search
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setMany(PAGE);
              }}
              placeholder="Find a player or team"
              aria-label="Find a player or team"
              className="h-11 w-full rounded-[4px] bg-card pl-9 pr-10 text-base outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground focus:outline-2 focus:outline-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {q && (
              <button type="button" aria-label="Clear the search" onClick={() => setQ("")} className="absolute right-0 top-0 grid size-11 place-items-center text-muted-foreground">
                <X className="size-4" aria-hidden />
              </button>
            )}
          </label>
          <p data-draft-lead className="mx-4 mb-1 mt-2.5 text-detail text-muted-foreground">
            {!term && !under && takes && <b className="block font-bold text-foreground">{takes}</b>}
            {coming ? " " : prices && lead ? <><b className="font-bold text-foreground">{lead.label}</b>. Priced against the rest at the position</> : heldLine ? `${heldLine} Each price is an even share of what's left` : "No numbers yet: each price is an even share of what's left"}
          </p>
          {!list.length && (
            <p className="px-4 py-6 text-center text-body-small text-muted-foreground">
              Nobody matches “{term}”
            </p>
          )}
          <ul>
            {list.slice(0, many).map((c) => {
              const got = byRow.get(c.id);
              const row = { ...(got ?? { id: c.id, name: c.name, short: c.name, photo: c.photo, tag: null, sub: null, team: null, games: 0, stats: {} }), sub: slotWord(got?.sub) || got?.sub || null, number: got?.number ?? c.number ?? null } as TableRow;
              return <PlayerRow key={c.id} row={row} col={coming ? null : lead} value={values.get(c.id) ?? null} yours={bidOn.has(c.id)} onOpen={() => setLooking(c)} data={{ "data-tile": c.id, "data-draft-row": c.id }} end={priceOf(c)} />;
            })}
          </ul>
          {list.length > many && (
            <div className="px-4">
              <button type="button" data-show-more onClick={() => setMany((n) => n + PAGE)} className="nd-press mt-3 h-11 w-full rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
                Show {Math.min(PAGE, list.length - many)} more
              </button>
            </div>
          )}
        </section>
      )}

      {sheet(looking, () => setLooking(null), foot, looking ? pointsOf(looking.id) : null)}

      {live && game.runs && away.length > 0 && !forWho && (done || view === "team") && (
        <div className="pt-4">
          <HelpSomeone
            seats={away}
            title="Bid for someone away"
            line="You won't see anything they bid themselves."
            onPick={(id) => {
              setForWho(id);
              setUnder(null);
              setRows([]);
              go("players");
            }}
          />
        </div>
      )}

      {live && <div aria-hidden className="h-16" />}
      {live && acting && (
        <div data-confirm className="nd-fixed-x nd-dock fixed bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-2.5 shadow-[0_-10px_24px_rgba(0,0,0,.35)]">
          {done ? (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <small className="block text-detail text-muted-foreground">
                  {game.locked.length} of {game.seats.length} in
                </small>
                <b className="type-head block">{waitingOn.length ? `Waiting for ${waitingOn.length > 2 && crowded(game) ? `${waitingOn.length} more` : andList(waitingOn.map((s) => first(s.name)))}` : "Opening…"}</b>
              </span>
              <Btn
                data-unbid
                onClick={() => {
                  setRows(shownRows);
                  setChanging(true);
                  go("team");
                }}
                className="h-12"
              >
                Change
              </Btn>
            </div>
          ) : (
            <>
              <span className="flex items-baseline justify-between gap-3 text-detail text-muted-foreground">
                <small data-bid-says>{under ? `Yours only if you're outbid on ${nameOf(under)}` : changing && !forWho ? "The bids you had stay in until you lock these in" : sheetSays(rows, m, a.fill, short < 0)}</small>
                {changing && !forWho && (
                  <button
                    type="button"
                    data-bid-keep
                    onClick={() => {
                      setRows([]);
                      setChanging(false);
                    }}
                    className="relative flex-none font-bold text-foreground before:absolute before:-inset-3 before:content-['']"
                  >
                    Cancel
                  </button>
                )}
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                  <b data-bid-left aria-live="polite" className="type-score text-headline-card">{cash(left)}</b>
                  <span className="text-row font-semibold max-[359px]:sr-only">left</span>
                </span>
                {open > 0 && !coming && !under && (
                  <Btn data-fill={open} onClick={fill} className="h-12 !outline-edge">
                    {rows.length ? "Fill the rest" : "Fill it for me"}
                  </Btn>
                )}
                {rows.length > 0 && !under &&
                  (open > 0 ? (
                    <Btn data-lock="short" onClick={() => setAsk(true)} className="h-12 !outline-edge">
                      Lock in
                    </Btn>
                  ) : (
                    <Btn tone="must" data-lock action={lockIn} className="h-12">
                      <Lock className="size-4" aria-hidden />
                      {forName ? `Lock in for ${forName}` : "Lock in"}
                    </Btn>
                  ))}
              </div>
            </>
          )}
        </div>
      )}
      <Sheet
        open={ask}
        onOpenChange={setAsk}
        title={`Lock in with ${open} ${open === 1 ? "place" : "places"} empty?`}
        subtitle={`${a.fill ? `${forName ? `${forName} would` : "You'd"} be given the best left for each, ${cash(m.floor)} a player.` : `${forName ? `${forName} would` : "You'd"} play with nobody there.`}${left > m.floor * open ? ` The other ${cash(left - (a.fill ? m.floor * open : 0))} goes unused.` : ""}`}
        foot={
          <div data-lock-ask className="flex gap-2">
            <Btn onClick={() => setAsk(false)} className="flex-1">
              Keep bidding
            </Btn>
            <Btn data-lock-anyway action={lockIn} className="flex-1">
              Lock in
            </Btn>
          </div>
        }
      >
        {null}
      </Sheet>
    </div>
  );
}
