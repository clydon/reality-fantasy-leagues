"use client";

import { ChevronRight } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { firstName, glanceOf, num, playsOf, plural, signed, versusOf } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { useGamePoints } from "../data";
import type { ShowData } from "../screens/show-space";
import { usePushedPage } from "../ui/page";
import { FitName } from "../ui/fit-line";
import { HowItPlaysPictures, threeBeats } from "./life-cards";
import { Face } from "./parts";
import { PersonTile, useLook } from "./people-look";

// The league page's two new sheets (docs/design-round/game-compare.md, "You and them"; game-page-league.md, Rules), levels of the
// page's one drill (game-sheets.tsx DrillSheets), so the crumb and Back work as every other sheet's do.

/** You and someone on the couch, side by side (the user, 2026-12-01: tapping anyone, anywhere, opens you and them, never their sheet
 *  alone): who leads and by how much; the season as a pair of bars an episode on a zero line (a bad night hangs below it), the episodes
 *  you won marked; the last episode starter against starter, the ones you both had marked "both"; a pool's two pick strips. Their own
 *  season is one tap inside. */
export function VersusBody({ g, show, playerId, onTheirs, onCast }: { g: GameView; show: ShowData; playerId: string; onTheirs: () => void; onCast: (id: string) => void }) {
  const gl = glanceOf(g);
  const look = useLook();
  const v = versusOf(gl, g, playerId);
  const you = v.you;
  const them = v.them;
  if (!you || !them) return <p className="pb-4 text-row text-muted-foreground">They aren&apos;t in this game as far as you&apos;ve seen.</p>;
  const gap = Math.abs(you.value - them.value);
  const lead = you.value > them.value ? "You lead" : you.value < them.value ? `${them.first} leads` : "Tied";
  const amount = (n: number) => (gl.design.value === "streak" ? num(n) : gl.amount(n));
  const valueOf = (p: typeof you) => (gl.design.value === "record" ? `${p.record?.wins ?? 0}–${p.record?.losses ?? 0}` : num(p.value));
  const maxAbs = Math.max(1, ...v.series.flatMap((x) => [Math.abs(x.a ?? 0), Math.abs(x.b ?? 0)]));
  const ep = gl.through;
  const rows = playsOf(gl, g, ep);
  const me = rows.find((r) => r.person.you);
  const th = rows.find((r) => r.person.playerId === playerId);
  const shared = new Set((me?.plays ?? []).map((x) => x.id).filter((id) => th?.plays.some((y) => y.id === id)));
  const castOf = (id: string) => g.cast.find((c) => c.id === id);
  const themColour = look.colour(them.userId ?? them.playerId);
  const pickStrip = (p: typeof you) => (
    <div className="mt-1.5 grid grid-cols-8 gap-1">
      {g.plays.episodes.map((e) => {
        const k = p.picks.find((x) => x.episode === e);
        const c = k?.castawayId ? castOf(k.castawayId) : null;
        return (
          <span key={e} className="relative grid justify-items-center">
            {c ? <Face src={c.photo} name={c.name} className="size-[26px] rounded-[6px] text-badge" /> : <span className="text-muted-foreground">–</span>}
            {k && k.correct !== null && <i className={`absolute -bottom-1 -right-0.5 grid size-3.5 place-items-center rounded-full text-[9px] font-black not-italic ${k.correct ? "bg-good text-good-foreground" : "bg-live text-white"}`}>{k.correct ? "✓" : "✕"}</i>}
          </span>
        );
      })}
    </div>
  );
  return (
    <div data-versus={playerId} className="pb-2">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center pb-3 pt-1 text-center">
        <span className="grid justify-items-center gap-1">
          <PersonTile id={you.userId ?? you.playerId} name={you.name} size={44} you />
          <b className="type-num text-[30px]">{valueOf(you)}</b>
          <small className="text-detail text-muted-foreground">You</small>
        </span>
        <span className="grid justify-items-center gap-0.5">
          <b className="text-body">{lead}</b>
          {gap > 0 && <small className="text-detail text-muted-foreground">by {amount(gap)}</small>}
        </span>
        <span className="grid justify-items-center gap-1">
          <PersonTile id={them.userId ?? them.playerId} name={them.name} size={44} bot={them.bot} />
          <b className="type-num text-[30px]">{valueOf(them)}</b>
          <small className="text-detail text-muted-foreground">{them.first}</small>
        </span>
      </div>
      {gl.design.value === "streak" ? (
        <>
          <p className="mb-1.5 mt-2 type-label text-muted-foreground">Every pick, episode by episode</p>
          <p className="mt-2 flex items-center gap-2 text-body-small font-bold"><PersonTile id={you.userId ?? you.playerId} name={you.name} size={22} you /> You · best streak {num(you.value)}</p>
          {pickStrip(you)}
          <p className="mt-4 flex items-center gap-2 text-body-small font-bold"><PersonTile id={them.userId ?? them.playerId} name={them.name} size={22} bot={them.bot} /> {them.first} · best streak {num(them.value)}</p>
          {pickStrip(them)}
        </>
      ) : (
        <>
          <p className="text-detail text-muted-foreground">
            <b className="text-foreground">{v.wins.them > v.wins.you ? `${them.first} outscored you in ${v.wins.them} of ${v.series.length}` : v.wins.you > v.wins.them ? `You outscored ${them.first} in ${v.wins.you} of ${v.series.length}` : "Even, episode for episode"}</b>
            {v.wins.tie ? ` · ${plural(v.wins.tie, "tie")}` : ""}
          </p>
          {/* Each episode a pair of bars on one zero line (yours in the chyron, theirs in their colour); the episodes you won lit. */}
          <div role="img" aria-label={`Each episode's points: ${v.series.map((x) => `${epName(show.words, x.ep, "short")} you ${x.a ?? "–"}, ${them.first} ${x.b ?? "–"}`).join("; ")}`} className="relative mt-3 grid h-[100px] auto-cols-[minmax(0,1fr)] grid-flow-col items-end gap-1.5 border-b border-border pb-[18px]">
            {v.series.map((x) => {
              const won = x.a != null && x.b != null ? (x.a > x.b ? "a" : x.b > x.a ? "b" : "") : "";
              const bar = (n: number | null, who: "a" | "b") =>
                n == null ? (
                  <i className={`absolute top-[49px] h-0.5 w-2.5 bg-edge ${who === "a" ? "left-px" : "right-px"}`} />
                ) : (
                  <i
                    className={`absolute w-2.5 ${who === "a" ? "left-px bg-chyron-line" : "right-px"} ${n < 0 ? "top-[50px] rounded-b-[2px] opacity-80" : "rounded-t-[2px]"}`}
                    style={{ height: Math.max(3, (Math.abs(n) / maxAbs) * (n < 0 ? 22 : 50)), ...(n < 0 ? {} : { bottom: 22 }), ...(who === "b" ? { background: themColour } : {}) }}
                  />
                );
              return (
                <span key={x.ep} className="relative grid h-full content-end justify-items-center">
                  <span className="relative block h-[72px] w-6 after:absolute after:-inset-x-[3px] after:top-[50px] after:h-px after:bg-edge">
                    {bar(x.a, "a")}
                    {bar(x.b, "b")}
                  </span>
                  <small className={`absolute -bottom-[17px] text-badge ${won === "a" ? "font-extrabold text-chyron-line" : won === "b" ? "font-extrabold text-foreground" : "text-muted-foreground"}`}>{x.ep}</small>
                </span>
              );
            })}
          </div>
          <p className="mt-[22px] flex items-center gap-1.5 text-detail text-muted-foreground">
            <i className="size-2.5 rounded-[2px] bg-chyron-line" /> You <i className="ml-2 size-2.5 rounded-[2px]" style={{ background: themColour }} /> {them.first}
          </p>
          {me && th && (me.played || th.played) && (
            <>
              <p className="mb-1.5 mt-4 type-label text-muted-foreground">{epName(show.words, ep, "short")}, side by side</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { r: me, who: "You" },
                  { r: th, who: them.first },
                ].map(({ r, who }) => (
                  <div key={who} data-versus-side={who}>
                    <p className="mb-1.5 flex items-baseline justify-between font-bold">
                      {who}
                      <b className="type-num text-num">{r.played ? signed(r.total) : "–"}</b>
                    </p>
                    {r.plays.map((x) => {
                      const c = castOf(x.id);
                      return (
                        <button key={x.id} type="button" onClick={() => onCast(x.id)} className="my-1 grid w-full grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-1.5 text-left text-[13.5px]">
                          <Face src={c?.photo ?? null} name={c?.name} className="size-[30px] rounded-[6px] text-[12px]" />
                          <span className="min-w-0">
                            <FitName px={13.5}>{firstName(c?.name)}</FitName>
                            {shared.has(x.id) && <em className="ml-1 text-[10.5px] font-extrabold uppercase not-italic tracking-[0.04em] text-muted-foreground">both</em>}
                          </span>
                          <b className={`type-num ${x.pts > 0 ? "text-good" : x.pts < 0 ? "text-muted-foreground" : "text-muted-foreground"}`}>{x.pts ? signed(x.pts) : "0"}</b>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <button type="button" data-versus-theirs onClick={onTheirs} className="nd-press mt-4 flex min-h-12 w-full items-center justify-between border-t border-border pt-1 text-left">
        <span>
          <b className="block text-row">{them.first}&apos;s season</b>
          <small className="text-detail text-muted-foreground">Every episode they&apos;ve played, as far as you&apos;ve seen</small>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </button>
    </div>
  );
}

/** Rules (the league page's header button, a league's settings): every moment the game scores and its points, grouped; waivers; how
 *  this game plays; how the show works. The points are the game's own table (GET /api/leagues/[id]/points), never only what's
 *  happened. */
export function LeagueRulesBody({ g, show, rules, waiverNote }: { g: GameView; show: ShowData; rules: string[]; waiverNote: string | null }) {
  const points = useGamePoints(g.leagueId, true);
  const how = usePushedPage("how-it-works");
  const groups = points.data?.groups ?? null;
  return (
    <div data-league-rules className="grid gap-3 pb-2">
      {/* How it plays first (part 6: the before-the-start card's pictures moved here), Start a game's own drawings. */}
      {threeBeats(g).length > 0 && (
        <section className="rounded-[14px] bg-background p-3.5">
          <h3 className="type-head">How it plays</h3>
          <HowItPlaysPictures wg={g} />
        </section>
      )}
      {(points.isPending || (groups && groups.length > 0)) && (
        <section className="rounded-[14px] bg-background p-3.5">
          <h3 className="type-head">How it scores</h3>
          <p className="mt-0.5 text-detail text-muted-foreground">{g.lineup ? "Your starters score what they do." : "Yours score what they do."} Every moment and its points:</p>
          {points.isPending ? (
            <div aria-busy className="mt-3 h-40 animate-pulse rounded-[6px] bg-secondary/60" />
          ) : (
            groups!.map((grp) => (
              <div key={grp.id} data-points-group={grp.label}>
                <p className="mb-1.5 mt-4 type-label text-muted-foreground">{grp.label}</p>
                {grp.items.map((x) => (
                  <p key={x.id} className="flex justify-between gap-3 border-t border-border py-[7px] text-[14.5px]">
                    <span>{x.label}</span>
                    <b className={`type-num flex-none ${(x.points ?? 0) > 0 ? "text-good" : "text-muted-foreground"}`}>{x.points ? signed(x.points) : "0"}</b>
                  </p>
                ))}
              </div>
            ))
          )}
        </section>
      )}
      {waiverNote && (
        <section className="rounded-[14px] bg-background p-3.5" data-rules-waivers>
          <h3 className="text-[17px] font-bold">Waivers</h3>
          <p className="mt-0.5 text-detail text-muted-foreground">{waiverNote}</p>
        </section>
      )}
      <section className="rounded-[14px] bg-background p-3.5" data-rules-plays>
        <h3 className="text-[17px] font-bold">How this game plays</h3>
        {g.sentence && <p className="mt-1 text-row">{g.sentence}</p>}
        <ol className="mt-1 list-decimal pl-[18px] text-body-small leading-[1.45] text-muted-foreground">
          {rules.map((r) => (
            <li key={r} className="mt-1.5 pl-1">
              {r}
            </li>
          ))}
        </ol>
        <button type="button" data-rules-show onClick={how.show} className="mt-2 inline-flex min-h-11 items-center gap-0.5 text-body-small font-bold">
          How {show.header?.show.name ?? "the show"} works
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </section>
    </div>
  );
}
