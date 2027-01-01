"use client";

// Who an episode you haven't seen is about (the main session, 2026-12-22: "an empty page isn't either"): everyone still in as far as you've
// seen, by the group they're in, yours first in each and marked as the night's cards mark them (white along the top). Nothing of the episode
// itself, and nothing to do: what's yours to set is Tonight's.
import { called } from "@/lib/game/cast-name.js";
import type { ShowData } from "../../screens/show-space";
import { arePairs } from "@/lib/game/pairs";
import { FitName } from "../../ui/fit-line";
import { PairTile } from "../pair-tile";
import { tribesOf, type Lab, type LabCast } from "../tonight/data";
import { Head, Photo } from "../tonight/parts";
import { useSay } from "../say";

/** Your team here and the game it's in: the first of yours scored by what people do (a lineup, best ball), whose team the night's cards mark; else
 *  the first with a team. */
export function teamOf(show: Pick<ShowData, "play">): { game: string; names: Set<string> } | null {
  const mine = (show.play ?? []).flatMap((g) => {
    const team = g.over || g.archived ? [] : (g.table.find((r) => r.you)?.team ?? []);
    return team.length && g.cast?.length ? [{ g, names: new Set(g.cast.filter((c) => team.includes(c.id)).map((c) => c.name)) }] : [];
  });
  const at = mine.find((x) => x.g.gameType === "active-roster") ?? mine[0];
  return at ? { game: at.g.name, names: at.names } : null;
}

export function StillIn({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const say = useSay();
  if (!lab.stillIn.length) return null;
  const team = lab.watcher ? null : teamOf(show);
  const yours = (c: LabCast) => !!team?.names.has(c.name);
  const groups = tribesOf(lab.stillIn);
  const grouped = groups.length > 1;
  const pairs = grouped && arePairs(groups, lab.phase?.groups?.type);
  const had = lab.stillIn.filter(yours).length;
  const word = show.words.people.toLowerCase();
  const left = lab.cast.length > lab.stillIn.length;
  return (
    <section data-still-in={lab.stillIn.length} className="px-4 pt-9">
      <Head aside={lab.mark ? `${lab.phase && !lab.phase.first ? `${lab.phase.name} · after` : "After"} ${say.ep(lab.mark, "short")}` : undefined}>{left ? `${lab.stillIn.length} still in` : `${lab.stillIn.length} ${word}`}</Head>
      {had > 0 && (
        <p data-still-yours className="type-row mt-1 font-normal text-muted-foreground">
          <b className="font-bold text-foreground">{had} yours</b> in {team!.game}
        </p>
      )}
      {pairs && (
        <div data-pairs={groups.length} className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
          {groups
            .slice()
            .sort((a, b) => Number(b.people.some(yours)) - Number(a.people.some(yours)))
            .map((t) => (
              <PairTile key={t.name} onOpen={open} pair={{ name: t.name, people: t.people.map((c) => ({ name: c.name, first: lab.short[c.name] ?? called(c.name), photo: c.photo, yours: yours(c) })) }} />
            ))}
        </div>
      )}
      {!pairs && <div className="mt-4 flex flex-col gap-6">
        {groups.map((t) => (
          <div key={t.name}>
            {grouped && (
              <h3 className="mb-2 flex items-center gap-2">
                <i aria-hidden className="h-[3px] w-5 rounded-[1px]" style={{ background: t.colour ?? "var(--edge)" }} />
                <b className="type-caption text-row tracking-[0.06em]">{t.name === "—" ? "No group yet" : t.name}</b>
                <span className="type-small text-muted-foreground">{t.people.length}</span>
              </h3>
            )}
            <div className="grid grid-cols-4 gap-x-2 gap-y-3">
              {t.people
                .slice()
                .sort((a, b) => Number(yours(b)) - Number(yours(a)))
                .map((c) => (
                  <button key={c.id} type="button" data-still={c.name} aria-label={`${c.name}${yours(c) ? ", yours" : ""}. Open their season`} onClick={() => open(c.name)} className="nd-press min-w-0 self-start text-left">
                    {/* No group's edge on a face here: a red one reads as someone gone. The heading says the group. */}
                    <Photo c={{ ...c, tribe: null }} className="aspect-square w-full" mark={yours(c) ? <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" /> : null} />
                    <span className="mt-1 block text-detail font-semibold leading-tight">
                      <FitName px={13}>{lab.short[c.name] ?? called(c.name)}</FitName>
                    </span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>}
    </section>
  );
}
