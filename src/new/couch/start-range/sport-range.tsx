"use client";

import { useState, type ReactNode } from "react";
import * as MG from "@/lib/sports/make-game";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import { Avatar } from "../../ui/bars";
import { useCurrentCouch, useHome } from "../../data";
import { Face } from "../../show/parts";
import { TeamMark } from "../../sports/parts";
import { useMakeModel, type Draft, type SquareData } from "../../sports/make-model";
import { startWord } from "@/lib/sports/make-game";
import { gameInput } from "../gallery-bold/menu";
import { matchName, type MatchGame } from "../gallery-bold/matchup";
import { Pictogram } from "../gallery-bold/icons";
import { FOCUS } from "../gallery-bold/parts";
import { Seg, Stepper } from "../gallery-bold/setup";
import { sportIcon, type Mark, type SportView } from "../gallery-bold/sport";
import type { Input } from "../gallery-bold/model";
import { ReadyCard, type Person } from "../ready/ready-card";
import { factArt, RangeFront, type RangeWay } from "./front";
import { factsOf, type Fact, type Turn } from "./glance";
import type { Kind, KindGroup } from "./parts";

// A sport's Start a game, the same way as a show's (docs/design-round/start-range-shape.md): tonight's game already asked, every kind there
// is by how long it runs (This game, This week, The season), the facts of the one that's up, and what it could become. This game's own
// kinds are the live engine's (sports/make-model.ts), the rest the sport's catalog, each set up where it always was.

type GM = typeof GalleryModule;

/** What a kind on this game could become: another of its kinds, or the team's whole season. */
const NEXT: Record<string, [string, string, string][]> = {
  winner: [
    ["sp-margin", "By how much", "The winner and the margin"],
    ["sp-props", "Three calls", "The winner, a top player, the total"],
    ["sp-bank", "With a bank", "Bet points on every call"],
    ["sp-game-draft", "A draft", "Three players each, tonight only"],
    ["season", "All season", "Pick every one of their games"],
  ],
};

export function SportRange({ way, gm, input, sport, bases, marks, game, tells, onOpen, onTeamGame, onTeamSeason, onSetup, onSay, onMade }: { way: RangeWay; gm: GM; input: Input; sport: SportView; bases: Base[]; marks: Map<string, Mark>; game: MatchGame; tells: string | null; onOpen: (b: Base, spec: Spec) => void; onTeamGame: (id: string) => void; onTeamSeason: () => void; onSetup: (d: Draft, title: string) => void; onSay: () => void; onMade: (r: { seasonId: string; leagueId: string }) => void }) {
  const league = sport.league;
  const couch = useCurrentCouch(useHome().data)?.members.map((m) => ({ id: m.userId, name: m.name })) ?? [];
  const [d, setD] = useState<Draft | null>(null);
  const [up, setUp] = useState<string>("winner");
  const first = useMakeModel(league, game.id!, d);
  const M = first;
  const find = (f: (s: SquareData) => boolean) => M.squares.find(f) ?? null;
  const lead = MG.amountsOf(league)[0]?.key;
  const face = (src: string | null | undefined, name: string | undefined, size = 40) => (
    <span className="block flex-none overflow-hidden rounded-[3px] bg-foreground/[0.1]" style={{ width: size, height: size }}>
      <Face src={src ?? null} name={name} loading="lazy" className="size-full object-cover object-[50%_18%]" />
    </span>
  );
  const teams = M.ordered.map((s) => <TeamMark key={s.id} abbr={s.abbr ?? s.short.slice(0, 3).toUpperCase()} color={s.color ?? null} size="sm" />);
  const num = (n: ReactNode) => <b className="type-num text-[26px] leading-none">{n}</b>;

  // This game's own kinds, each asked about somebody or something on tonight.
  const own: (Kind & { d: Draft })[] = [];
  const add = (s: SquareData | null, id: string, name: string, line: string, pic: ReactNode) => s && own.push({ id, name, line, pic, d: s.d });
  const total = find((s) => s.id === "ou-score");
  add(find((s) => s.id === "winner"), "winner", "Pick’em", "Who wins?", <span className="flex items-center gap-1.5">{teams[0]}<b className="type-caption text-[14px] text-foreground/60">or</b>{teams[1]}</span>);
  add(total, "ou-score", `Total ${MG.scoreWord(league)}`, "Over or under", total ? num(M.autoLine(total.d)) : null);
  const ou = lead ? find((s) => s.id === `ou-${lead}`) : null;
  const star = ou ? M.playerOf(ou.d.of) : null;
  add(ou, "ou-lead", star ? `${star.short}’s ${MG.amountsOf(league)[0].plural}` : "A player", "Over or under", <span className="flex items-center gap-1.5">{face(star?.headshot, star?.name)}{ou && num(M.autoLine(ou.d))}</span>);
  const pool = find((s) => s.id.startsWith("pool-") && s.chips.includes("now"));
  const counted = pool ? MG.countedOf(league, pool.d.stat) : null;
  const likely = M.players.filter((p) => p.headshot && p.injury !== "O").sort((a, b) => (b.avg[lead ?? ""] ?? 0) - (a.avg[lead ?? ""] ?? 0));
  add(pool, "pool", `${counted?.label ?? "Stat"} pool`, counted?.verb ? `Who’ll ${counted.verb}?` : "Pick your players", <span className="flex gap-1">{likely.slice(0, 2).map((p) => <span key={p.id}>{face(p.headshot, p.name, 38)}</span>)}</span>);
  const most = lead ? find((s) => s.id === `most-${lead}`) : null;
  add(most, "most", `Most ${MG.pluralOf(league, lead ?? "")}`, "Name one player", <span className="flex items-end gap-1">{likely.slice(2, 5).map((p, i) => <span key={p.id} className="flex flex-col items-center">{face(p.headshot, p.name, 20)}<i className={i === 1 ? "w-5 bg-foreground" : "w-5 bg-foreground/25"} style={{ height: [10, 28, 16][i] }} /></span>)}</span>);

  const state = (id: string) => sport.verdicts.get(id)?.state as Menu.GameState | undefined;
  const kindOf = (b: Base): Kind => ({ id: b.id, name: b.name, line: SHORT[b.id] ?? b.plain, icon: sportIcon(b.id) });
  const chip = (id: string) => Menu.chipBases(id, { bases, cats: sport.cats, state, sport: true });
  const here = bases.filter((b) => ["1 game", "Their games"].includes(b.len) && b.id !== "sp-pickem-team" && b.id !== "sp-ou" && (sport.away.has(b.id) || state(b.id) === "plays"));
  const h = game.sides.find((s) => s.home) ?? game.sides[1];
  const team = marks.get(h.id)?.short ?? h.name;
  const groups: KindGroup[] = [
    { id: "game", name: "This game", kinds: [...own, ...here.sort((a, b) => Number(b.id === "sp-game-draft") - Number(a.id === "sp-game-draft")).map(kindOf)] },
    { id: "week", name: "This week", kinds: chip("week").map(kindOf) },
    { id: "season", name: "The season", kinds: [{ id: "season", name: `Every ${team} game`, line: "Pick’em on each", pic: <TeamMark abbr={marks.get(h.id)?.abbr ?? team.slice(0, 3).toUpperCase()} color={marks.get(h.id)?.color ?? null} size="md" /> }, ...chip("season").filter((b) => !chip("week").includes(b)).map(kindOf)] },
  ].filter((g) => g.kinds.length);

  const mine = own.find((k) => k.id === up) ?? null;
  const base = mine ? null : (bases.find((b) => b.id === up) ?? null);
  const spec = base ? (sport.specs.get(base.id) ?? sport.away.get(base.id) ?? null) : null;
  const one = !!base && sport.away.has(base.id);
  const now = mine ? (d ?? mine.d) : null;
  const part = now ? M.pick(now.partId) : null;
  const words = now ? MG.makeWords(league, M.askOf(now)) : null;
  const when = game.at ? new Date(game.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "") : null;

  // ---- the facts ----
  const who = input.couch.members <= 1 ? "Just you" : input.couch.members === 2 ? "Both of you" : `All ${input.couch.members} of you`;
  const facts: Fact[] = now
    ? [
        { id: "who", label: "Who plays", value: who },
        ...(now.kind === "pool" ? [{ id: "count", label: "You pick", value: `${now.count} ${now.count === 1 ? "player" : "players"}` }] : now.kind === "ou" ? [{ id: "line", label: "The line", value: String(now.line ?? M.autoLine(now)) }] : [{ id: "ask", label: "You call", value: now.kind === "winner" ? "The winner" : "One player" }]),
        { id: "part", label: "Which part", value: part?.id === "whole" ? "The whole game" : (part?.label ?? "The whole game") },
        { id: "worth", label: "Right is worth", value: "1 point" },
        { id: "lock", label: "Picks lock", value: `At ${startWord(league)}` },
        { id: "settle", label: "Who settles it", value: "The box score" },
      ]
    : spec
      ? factsOf(gm, { spec, span: (spec.span as never) ?? { from: input.from, to: null }, bots: null }, one ? gameInput(input) : input, input.pg, input.ownPace)
      : [];
  const art = spec
    ? factArt(gm, { spec, span: (spec.span as never) ?? { from: input.from, to: null }, bots: null }, input, input.pg, input.ownPace)
    : {
        who: (
          <span className="flex gap-[2px]">
            {couch.slice(0, 3).map((m) => (
              <Avatar key={m.id} id={m.id} name={m.name} size={18} />
            ))}
          </span>
        ),
        count: <Pictogram id="team" className="size-[22px]" />,
        line: <Pictogram id="overunder" className="size-[22px]" />,
        ask: <Pictogram id="target" className="size-[22px]" />,
        part: (
          <span className="flex gap-[2px]">
            {M.choices.filter((c) => /^q\d|^p\d|^i\d/.test(c.id)).length >= 0 &&
              [0, 1, 2, 3].map((i) => <i key={i} className={`h-4 w-[9px] rounded-[1px] ${part?.id === "whole" || !part || (part.id === "h1" && i < 2) || part.id === `q${i + 1}` ? "bg-foreground" : "bg-foreground/25"}`} />)}
          </span>
        ),
        worth: <Pictogram id="star" className="size-[22px]" />,
        lock: <Pictogram id="clock" className="size-[22px]" />,
        settle: <Pictogram id="sheet" className="size-[22px]" />,
      };

  // ---- the game that's up ----
  const people: Person[] = likely.slice(0, 10).map((p) => ({ name: p.name, first: p.short, photo: p.headshot ?? null, colour: null, points: null }));
  const begin = () => now && void M.start(now, { onMade: (r) => onMade(r) });
  const card = !M.ready ? (
    <div aria-busy className="h-[150px] animate-pulse rounded-[4px] bg-secondary" />
  ) : mine && now?.kind === "winner" ? (
    <section data-ready="sport-winner" className="flex flex-col">
      <h3 className="text-[19px] font-extrabold leading-[1.15] tracking-[-0.01em]">
        Who wins {part?.id === "whole" ? "tonight" : part?.the}?
      </h3>
      <p className="mt-1 text-body-small font-bold leading-snug">
        Tap one and it’s started. {tells && <span className="font-medium text-muted-foreground">{tells} hear next.</span>}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {M.ordered.map((s) => (
          <button key={s.id} type="button" data-range-side={s.id} disabled={M.busy} onClick={begin} className={`nd-press flex h-[92px] flex-col items-center justify-center gap-2 rounded-[4px] bg-secondary ${FOCUS}`}>
            <TeamMark abbr={s.abbr ?? s.short.slice(0, 3).toUpperCase()} color={s.color ?? null} size="md" />
            <b className="text-body font-extrabold leading-none">{s.short}</b>
          </button>
        ))}
      </div>
    </section>
  ) : mine && now ? (
    <ReadyCard
      key={up}
      id={up}
      name={mine.name}
      line={words?.sentence ?? ""}
      tells={tells}
      ask={now.kind === "ou" ? { kind: "question", id: "q", ask: "", answer: "overUnder", line: now.line ?? M.autoLine(now), more: 0, once: true } : { kind: "pick", n: now.kind === "pool" ? now.count : 1, stays: false }}
      question={now.kind === "ou" ? (now.stat === "score" ? `Both teams’ ${MG.scoreWord(league)}, added up` : `${star?.name ?? "A player"}’s ${MG.pluralOf(league, now.stat)} tonight`) : now.kind === "pool" ? `Who’ll ${counted?.verb ?? "score"} tonight?` : `Who gets the most ${MG.pluralOf(league, now.stat)} tonight?`}
      people={people}
      busy={M.busy}
      onMove={begin}
      compact={way === "b" ? "row" : true}
    />
  ) : (
    <section data-ready={up} className="flex flex-col">
      <h3 className="text-[19px] font-extrabold leading-[1.15] tracking-[-0.01em]">{base?.name}</h3>
      <p className="mt-1 text-body-small leading-snug text-muted-foreground">{base?.plain}</p>
      <button type="button" data-range-setup onClick={() => base && (one ? onTeamGame(base.id) : spec && onOpen(base, spec))} className={`nd-press type-caption mt-3 grid h-[52px] place-items-center rounded-[3px] bg-chyron text-num text-chyron-foreground ${FOCUS}`}>
        Pick your players
      </button>
    </section>
  );

  const turns: Turn[] = (mine ? NEXT.winner : []).filter(([id]) => id === "season" || sport.away.has(id) || state(id) === "plays").map(([id, name, line]) => ({ id, name: id === "season" ? `Every ${team} game` : name, line, icon: id === "season" ? "calendar" : sportIcon(id), on: false }));
  const pick = (id: string) => {
    if (id === "season") return onTeamSeason();
    setD(own.find((k) => k.id === id)?.d ?? null);
    setUp(id);
  };
  const word = (id: string, text: string, after = "") => ({ id, text, after });
  const sentence = now
    ? [who, " call ", word(now.kind === "pool" ? "count" : now.kind === "ou" ? "line" : "ask", now.kind === "winner" ? "who wins" : now.kind === "ou" ? `over or under ${now.line ?? M.autoLine(now)}` : now.kind === "pool" ? `${now.count} ${now.count === 1 ? "player" : "players"}` : "one player"), " for ", word("part", part?.id === "whole" ? "the whole game" : (part?.the ?? "the whole game"), "."), " A right one’s ", word("worth", "1 point", "."), " Picks lock ", word("lock", `at ${startWord(league)}${when ? `, ${when}` : ""}`, ".")]
    : null;

  return (
    <RangeFront
      way={way}
      groups={groups}
      kind={up}
      onKind={pick}
      onOpenKind={(id) => {
        const k = own.find((x) => x.id === id);
        if (id === "season") return onTeamSeason();
        if (k) return onSetup(k.d, k.name);
        const b = bases.find((x) => x.id === id);
        if (!b) return;
        if (sport.away.has(id)) return onTeamGame(id);
        const s = sport.specs.get(id);
        if (s) onOpen(b, s);
      }}
      card={card}
      shape="questions"
      sentence={sentence}
      facts={facts}
      art={art}
      changed={new Set(now && mine && now.partId !== mine.d.partId ? ["part"] : [])}
      turns={turns}
      onTurn={pick}
      ep={input.ep}
      from={matchName(game, marks)}
      onSay={onSay}
      drawer={(id) => {
        if (!now) return <p className="text-body-small leading-snug text-muted-foreground">{base?.about}</p>;
        if (id === "part") return <Seg data="range-part" label="Which part" options={M.choices.slice(0, 3).map((c) => [c.id, c.label] as [string, string])} value={part?.id ?? null} onPick={(x) => setD({ ...now, partId: x, line: null })} />;
        if (id === "count") return <Stepper data="range-count" label="Players each" value={now.count} min={1} max={MG.MAX_EACH} onSet={(n) => setD({ ...now, count: n })} />;
        if (id === "line") return <Stepper data="range-line" label="The line" value={now.line ?? M.autoLine(now)} min={0.5} onSet={(n) => setD({ ...now, line: n })} />;
        const says: Record<string, string> = {
          who: "Everyone on the couch can call it until it starts.",
          ask: "One call each. A tie at the end goes to nobody.",
          worth: "A single game, so a right call is one point. With a bank, you choose what it’s worth.",
          lock: `Change your call until ${startWord(league)}${when ? `, ${when}` : ""}.`,
          settle: "The final score settles it, and everyone’s told.",
        };
        return <p className="text-body-small leading-snug">{says[id]}</p>;
      }}
    />
  );
}

/** A sport's kinds in a line that fits under a small picture. */
const SHORT: Record<string, string> = {
  "sp-game-draft": "3 players each",
  "sp-pick-a-few": "Pick 3 players",
  "sp-scorer-pool": "A point a score",
  "sp-props": "Three calls",
  "sp-margin": "Who, by how much",
  "sp-score": "Call the score",
  "sp-first-scorer": "Who’s first?",
  "sp-squares": "A grid on the score",
  "sp-bank": "Bet your points",
  "sp-parlay": "Both right: triple",
  "sp-cap": "Stay under a cap",
  "sp-week-draft": "Draft 3, this week",
  "sp-pickem": "Every game",
  "sp-confidence": "Surest first",
  "sp-league": "A friend each week",
  "sp-points": "Most points wins",
  "sp-bestball": "No lineups to set",
  "sp-cats": "Win more stats",
  "sp-roto": "Ranked in each stat",
  "sp-guillotine": "The lowest is out",
  "sp-auction": "Bid for your team",
  "sp-h2h-pickem": "You vs a friend",
  "sp-ats": "With the points",
  "sp-survivor": "One team, once",
  "sp-streak": "Keep it going",
  "sp-totals": "Every total",
  "sp-weeks": "Top score each week",
  "sp-live": "As it happens",
};
