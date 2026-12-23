"use client";

import { SHARE_DEFAULT } from "@/lib/sharing";
import SMALL from "@/lib/small-print.json";
import { useAfterWatching, watching, type Home, type Profile } from "../data";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { plain } from "./keep-up";
import { EyeMark, Rows, RowsHead, ToggleRow } from "./rows";
import { mineOf, YouPage, type Page, type Save } from "./you-page";

// Who sees what I watch, one row into your page (docs/design-round/settings-one-door.md): the people themselves, the one switch over
// all of it, then each show its own, so hiding one never means finding that show first (the cold walk: two answers in two places, and
// neither named the other). GIFs and picks always show (posting is the choice, and the games need picks). The server enforces it
// (guard.ts rule 3).

export function SeesPage({ page, p, home, me, save }: { page: Page; p: Profile | undefined; home: Home | undefined; me: string; save: Save }) {
  const after = useAfterWatching();
  const on = p?.sharing.on.where ?? SHARE_DEFAULT.where;
  const people = [...new Map((home?.couches ?? []).flatMap((c) => c.members).filter((m) => m.userId !== me).map((m) => [m.userId, m])).values()];
  const shows = home ? mineOf(home) : [];
  const names = people.map((m) => m.name);
  const who = names.length < 3 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const hide = async (s: (typeof shows)[number], priv: boolean, undo = true) => {
    try {
      await watching.follow(s.seasonId, { following: true, private: priv });
      await after();
      toast(priv ? `${plain(s)}: only you see it` : `${plain(s)}: your couch sees it`, undo ? { undo: () => hide(s, !priv, false) } : {});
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
      {on && shows.length > 0 && (
        <section>
          <RowsHead>Show by show</RowsHead>
          <Rows data="share-shows">
            {shows.map((s) => (
              <ToggleRow key={s.seasonId} data={`share-${s.seasonId}`} mark={<EyeMark shut={s.private} />} title={plain(s)} on={!s.private} onChange={(next) => void hide(s, !next)} />
            ))}
          </Rows>
        </section>
      )}
      {/* And whoever runs the site, whatever these are set to (the same words are on /about). */}
      <p data-sees-site className="px-3.5 text-detail leading-snug text-pretty text-muted-foreground">
        {SMALL.seen}
      </p>
    </YouPage>
  );
}
