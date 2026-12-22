"use client";

// Round 3: the foot of every staging: the number worth stopping for, at the size it deserves, then the rest of what today's hub has, as
// quiet lines (hub-r3-shape.md, "Where today's things go"). Dev only.
import { ChevronRight, Crown, Gamepad2, Plus, Tv } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "../../../nav";
import { paths } from "../../../routes";
import { usePushedPage } from "../../../ui/page";
import { useStatsPage } from "../../../show/stats";
import { openWatching } from "../../../watching/sheets";
import { bestStat } from "../data";
import { FaceDot, type R3 } from "./kit";

/** One number, one face: the figure as large as the face, the stat in its own words under it. */
export function BigNumber({ r, look }: { r: R3; look: "scene" | "screen" | "blade" }) {
  const show = bestStat(r.model.shows);
  const page = useStatsPage();
  const s = show?.stat;
  if (!show || !s) return null;
  // "5 times", when the stat is something done; "5", when it's something held.
  const times = /^(\w+ed|became|won|was|got|had|found|went)\b/i.test(s.name);
  const box = look === "screen" ? "mx-4 rounded-[4px] bg-card" : look === "blade" ? "[clip-path:polygon(0_30px,100%_0,100%_calc(100%_-_30px),0_100%)] bg-card" : "";
  return (
    <button type="button" onClick={() => page.openAt(s.key, show.seasonId)} data-r3-number={s.key} className={`dark nd-press relative mt-8 block h-[270px] overflow-hidden text-left text-white ${look === "screen" ? "w-[calc(100%-32px)]" : "w-full"} ${box}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photo */}
      {s.who.photo && <img src={s.who.photo} alt="" className="absolute right-0 top-0 h-full w-[66%] object-cover object-top [mask-image:linear-gradient(90deg,transparent,#000_46%),linear-gradient(180deg,#000_70%,transparent)] [mask-composite:intersect]" />}
      <span className="absolute inset-x-4 bottom-6">
        <b className="type-score block [text-shadow:0_8px_40px_rgba(0,0,0,.5)]" style={{ fontSize: 148, lineHeight: 0.82, marginLeft: -6 }}>
          {s.n}
          {times && <span style={{ fontSize: 30, letterSpacing: 0, marginLeft: 10 }}>times</span>}
        </b>
        <span className="mt-3 block max-w-[250px] type-row leading-tight">
          {s.who.short} <span className="font-normal text-white/85">{s.name}</span>
        </span>
        <span className="mt-0.5 block type-small text-white/75">{show.label}</span>
      </span>
    </button>
  );
}

function Line({ icon, children, end, onClick, href }: { icon: ReactNode; children: ReactNode; end?: ReactNode; onClick?: () => void; href?: string }) {
  const inside = (
    <>
      <span className="grid w-6 flex-none place-items-center text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1 type-row">{children}</span>
      {end}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </>
  );
  const cls = "nd-press flex min-h-[54px] w-full items-center gap-3 border-t border-border text-left first:border-t-0";
  return href ? (
    <NavLink href={href} className={cls}>
      {inside}
    </NavLink>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inside}
    </button>
  );
}

export function Tail({ r, look }: { r: R3; look: "scene" | "screen" | "blade" }) {
  const guide = usePushedPage("guide", ["day"]);
  const ranks = usePushedPage("rankings");
  const hub = r.model.hub;
  const games = (hub?.games ?? []).filter((g) => !g.archived && g.chip);
  const rows = hub?.rankings ? (hub.rankings.year ?? hub.rankings.all) : [];
  return (
    <>
      <BigNumber r={r} look={look} />
      <div className="mt-6 px-4" data-r3-tail>
        {games.length > 0 && !r.fresh && (
          <Line icon={<Gamepad2 className="size-5" aria-hidden />} href={paths.show(games[0].seasonId, "games")}>
            {games.slice(0, 2).map((g) => `${g.name} ${g.chip}`).join(" · ")}
          </Line>
        )}
        {rows.length > 1 && (
          <Line
            icon={<Crown className="size-5" aria-hidden />}
            onClick={ranks.show}
            end={
              <span className="flex items-center gap-3">
                {rows.slice(0, 3).map((x) => (
                  <span key={x.userId} className="flex items-center gap-1.5">
                    <FaceDot id={x.userId} name={x.name} size={22} />
                    <b className="type-num text-num-row">{x.total}</b>
                  </span>
                ))}
              </span>
            }
          >
            Couch
          </Line>
        )}
        <Line icon={<Tv className="size-5" aria-hidden />} onClick={() => guide.show()}>
          TV guide
        </Line>
        <Line icon={<Plus className="size-5" aria-hidden />} onClick={() => openWatching({ kind: "add" })}>
          Add a show or team
        </Line>
      </div>
    </>
  );
}
