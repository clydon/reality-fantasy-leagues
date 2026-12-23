"use client";

import { profileApi, useAfterHub, useHome } from "../data";
import { toast } from "../ui/toast";
import { useMe } from "../session";
import { Group, Panel, SwitchRow } from "./controls";

// Channels, the new Home (docs/PLAN-hub.md): each person's own switch while it's being lived with; it goes with today's Home.

export function HomeGroup() {
  const home = useHome().data;
  const me = useMe();
  const channels = (home ? home.user.hub : me.hub) === "channels";
  const afterHub = useAfterHub();
  const pickHub = async (on: boolean, undo = true) => {
    const to = on ? ("channels" as const) : null;
    afterHub(to);
    try {
      await profileApi.save({ hub: to });
      // Again, once it's saved: a home read that was on its way when it was tapped has come back since with the one before.
      afterHub(to, true);
      toast(on ? "Home shows one show at a time" : "Home is back as it was", undo ? { undo: () => pickHub(!on, false) } : {});
    } catch (e) {
      afterHub(on ? null : "channels");
      toast.quiet((e as Error).message);
    }
  };

  return (
    <Group id="home" title="Home">
      <Panel data="hub">
        <SwitchRow on={channels} title="The new Home" line="One show at a time, on the whole screen. Switch back any time" data="hub" disabled={!home} onChange={(on) => void pickHub(on)} />
      </Panel>
    </Group>
  );
}
