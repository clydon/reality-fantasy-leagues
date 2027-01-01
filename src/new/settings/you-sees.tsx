"use client";

import { SHARE_DEFAULT } from "@/lib/sharing";
import SMALL from "@/lib/small-print.json";
import type { Home, Profile } from "../data";
import { useOneTap, useSaySees, useSeesOf } from "../couch-sees";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { plain } from "./keep-up";
import { EyeMark, Rows, RowsHead, ToggleRow } from "./rows";
import { useMine, YouPage, type Page, type Save } from "./you-page";

// Who sees what I watch, one row into your page (docs/design-round/settings-one-door.md): the people themselves, the one switch over
// all of it, then each show its own, so hiding one never means finding that show first (the cold walk: two answers in two places, and
// neither named the other). A sport has one switch a league, over every season of it you're on; off, the couch isn't told which of its teams
// you follow either. GIFs and picks always show (posting is the choice, and the games need picks). The server enforces it (guard.ts rule 3).

export function SeesPage({ page, p, home, me, save }: { page: Page; p: Profile | undefined; home: Home | undefined; me: string; save: Save }) {
  const saySees = useSaySees();
  const hidden = useSeesOf();
  const once = useOneTap();
  const on = p?.sharing.on.where ?? SHARE_DEFAULT.where;
  const people = [...new Map((home?.couches ?? []).flatMap((c) => c.members).filter((m) => m.userId !== me).map((m) => [m.userId, m])).values()];
  const { shows, leagues, count } = useMine(home);
  const names = people.map((m) => m.name);
  const who = names.length < 3 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  /** `of`: a show, or a league's seasons. Undo is the same one the other way, so it puts back just what it changed. It moves as it's tapped (couch-sees.ts). */
  const hide = async (name: string, priv: boolean, of: string | string[], undo = true): Promise<void> => {
    if (undo && !once()) return;
    try {
      await saySees(of, { following: true, private: priv });
      toast(priv ? `${name}: only you see it` : `${name}: your couch sees it`, undo ? { undo: () => void hide(name, !priv, of, false) } : {});
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <YouPage page={page} title="Who sees what I watch">
      {people.length > 0 && (
        <div className="flex items-center gap-3 px-1" data-sees-people>
          <span className="flex flex-none -space-x-2">
            {people.slice(0, 4).map((m) => (
              <span key={m.userId} className="rounded-[4px] ring-2 ring-background">
                <Avatar id={m.userId} name={m.name} size={44} />
              </span>
            ))}
          </span>
          <b className="min-w-0 text-body font-semibold leading-snug">{who}</b>
        </div>
      )}
      <Rows data="share">
        <ToggleRow
          data="share-where"
          mark={<EyeMark shut={!on} />}
          title={`${names.length === 1 ? `${names[0]} sees` : "They see"} what I've watched`}
          on={on}
          disabled={!p}
          onChange={(next) => void save({ sharing: { where: next } }, next ? "Your couch sees what you've watched" : "What you've watched is hidden", { sharing: { where: !next } })}
        />
      </Rows>
      {on && count > 0 && (
        <section>
          <RowsHead>Show by show</RowsHead>
          <Rows data="share-shows">
            {shows.map((s) => (
              <ToggleRow key={s.seasonId} data={`share-${s.seasonId}`} mark={<EyeMark shut={hidden(s)} />} title={plain(s)} on={!hidden(s)} onChange={(next) => void hide(plain(s), !next, s.seasonId)} />
            ))}
            {leagues.map(({ league, name, all }) => {
              // Seen while any season of it is. Off hides those that are, and nothing else; on, from all of them hidden, shows them all.
              const open = all.filter((s) => !hidden(s));
              const ids = (open.length ? open : all).map((s) => s.seasonId);
              return <ToggleRow key={league} data={`share-${league}`} mark={<EyeMark shut={!open.length} />} title={name} on={open.length > 0} onChange={(next) => void hide(name, !next, ids)} />;
            })}
          </Rows>
        </section>
      )}
      {/* And whoever runs the site, whatever these are set to (said here alone: of the same words on /about the user said, 2026-12-24, "We don't need this section"). */}
      <p data-sees-site className="px-3.5 text-detail leading-snug text-pretty text-muted-foreground">
        {SMALL.seen}
      </p>
    </YouPage>
  );
}
