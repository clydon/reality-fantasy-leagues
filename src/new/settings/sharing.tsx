"use client";

import { Plus } from "lucide-react";
import { SHARE_DEFAULT } from "@/lib/sharing";
import { FaceStack, openCouchSheet } from "../couch/couch-sheets";
import type { Home, HomeShow, Profile, profileApi } from "../data";
import { paths } from "../routes";
import { ShowArt } from "../ui/show-bar";
import { Door, Group, Override, Panel, SwitchRow } from "./controls";
import { plain } from "./keep-up";

// Your couch on Your settings (piece 5, docs/design-round/settings-intent.md; settings Round 1's Privacy before it): the one sharing
// switch, "Your couch sees how far you've watched" (Where I am, with When I'm watching merged into it), its line the outcome as one
// of your couch sees it ("Riley sees you've watched Ep 9 of Below Deck 13") in place of Round 1's preview panel; off, what still
// shows. Shows you've hidden from your couch sit under it, each opening the show. Then each couch, opening its sheet (its people,
// its code, its own chat, Leave). On no couch: one door, Start a couch or join one, and no switch. GIFs and your picks always show
// (posting is the choice; the games need picks): not settings, so not said. The server enforces it (guard.ts rule 3).

type Save = (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => Promise<void>;

/** The show someone on your couch would see you on: the newest show of yours you've started and haven't hidden. */
const seenOn = (shows: HomeShow[]) => shows.find((s) => s.show.kind !== "sport" && !s.private && s.following && (s.seenThrough ?? 0) > 0);

/** Who sees it, by name: "Casey", "Casey and Riley", "Casey, Riley and 3 more" (everyone on your couches but you). */
function whoSees(home: Home | undefined, me: string) {
  const names = [...new Map((home?.couches ?? []).flatMap((c) => c.members).filter((m) => m.userId !== me).map((m) => [m.userId, m.name])).values()];
  if (!names.length) return null;
  if (names.length === 1) return { who: names[0], verb: "sees" };
  if (names.length === 2) return { who: `${names[0]} and ${names[1]}`, verb: "see" };
  return { who: `${names[0]}, ${names[1]} and ${names.length - 2} more`, verb: "see" };
}

export function CouchGroup({ p, home, save, me }: { p: Profile | undefined; home: Home | undefined; save: Save; me: string }) {
  const couches = home?.couches ?? [];
  const many = couches.length > 1;
  const on = p?.sharing.on.where ?? SHARE_DEFAULT.where;
  const hidden = (home?.shows ?? []).filter((s) => s.following && s.private);
  if (home && !couches.length) {
    return (
      <Group id="privacy" title="Your couch">
        <Panel>
          <Door
            data="no-couch"
            lead={
              <span className="grid size-6 place-items-center rounded-[3px] bg-secondary">
                <Plus className="size-4" aria-hidden />
              </span>
            }
            title="Start a couch or join one"
            onClick={() => openCouchSheet({ kind: "switch" })}
          />
        </Panel>
      </Group>
    );
  }
  const show = seenOn(home?.shows ?? []);
  const named = whoSees(home, me);
  const who = named?.who ?? (many ? "Your couches" : "Your couch");
  const sees = named?.verb ?? (many ? "see" : "sees");
  const line = on
    ? show
      ? `${who} ${sees} you've watched Ep ${show.seenThrough} of ${plain(show)}`
      : `${who} ${sees} which episode you're up to`
    : "Hidden. They still see your picks";
  return (
    <Group id="privacy" title={many ? "Your couches" : "Your couch"}>
      <Panel data="settings-sharing">
        <SwitchRow
          data="share-where"
          on={on}
          disabled={!p}
          title="Share how far you've watched"
          line={line}
          onChange={(next) =>
            void save({ sharing: { where: next } }, next ? "Your couch sees how far you've watched" : "How far you've watched is hidden from your couch", { sharing: { where: !next } })
          }
        />
        {hidden.map((s) => (
          <Override
            key={s.seasonId}
            data={{ "data-hidden-show": s.seasonId }}
            lead={<ShowArt seasonId={s.seasonId} artUrl={s.show.artUrl} name={plain(s)} bare className="size-6 rounded-[3px]" />}
            name={plain(s)}
            state="Hidden from your couch"
            href={`${paths.show(s.seasonId)}?page=you`}
          />
        ))}
      </Panel>
      <Panel data="settings-couches">
        {couches.map((c) => (
          <Door
            key={c.id}
            data={`couch-${c.id}`}
            lead={<FaceStack people={c.members} size={22} />}
            title={
              <span data-yours-couch={c.name}>
                {c.name}
                {c.yourRole === "owner" && <span className="font-normal text-muted-foreground"> · You run it</span>}
              </span>
            }
            onClick={() => openCouchSheet({ kind: "details", couchId: c.id })}
          />
        ))}
      </Panel>
    </Group>
  );
}
